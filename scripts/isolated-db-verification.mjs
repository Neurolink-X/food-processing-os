import {spawn} from "node:child_process";
import {readFile,readdir,mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import assert from "node:assert/strict";

function localDatabase(value) {
 const url=new URL(value??"");
 if(!["postgres:","postgresql:"].includes(url.protocol)||!["127.0.0.1","localhost"].includes(url.hostname)||!/^\/[A-Za-z0-9_-]+$/.test(url.pathname)||url.search||url.hash)throw new Error("Only an explicit local disposable database URL is permitted");
 return url;
}
if(process.env.FOOD_OS_DISPOSABLE_DB!=="1")throw new Error("Requires a disposable, synthetic-only database with migrations already applied");
const source=localDatabase(process.env.FOOD_OS_TEST_DB_URL);
function run(command,args,sql,db=source){
 const env={...process.env,PGDATABASE:decodeURIComponent(db.pathname.slice(1)),PGHOST:db.hostname,PGPORT:db.port||"5432",PGUSER:decodeURIComponent(db.username),PGPASSWORD:decodeURIComponent(db.password),PGCONNECT_TIMEOUT:"5",PGOPTIONS:"-c statement_timeout=30000 -c lock_timeout=15000"};
 return new Promise((resolve,reject)=>{
  const child=spawn(command,args,{env,stdio:["pipe","pipe","pipe"]});let stdout="",stderr="";
  child.stdout.on("data",data=>stdout+=data);child.stderr.on("data",data=>stderr+=data);
  child.on("error",reject);child.on("close",code=>resolve({code,stdout,stderr}));
  child.stdin.on("error",()=>{});child.stdin.end(sql??"");
 });
}
const psql=(sql,db=source)=>run("psql",["-X","-qAt","-v","ON_ERROR_STOP=1","-v","VERBOSITY=verbose"],sql,db);
function passed(result,label){if(result.code!==0)throw new Error(label+" failed: "+result.stderr.slice(-1200));return result.stdout.trim();}

 // Verify actual public RPC names against the migrated disposable database across
 // pages, components and server actions, not just the route entry files.
 async function sourceFiles(dir){
  const entries=await readdir(dir,{withFileTypes:true});
  return (await Promise.all(entries.map(e=>e.isDirectory()?sourceFiles(join(dir,e.name)):[join(dir,e.name)]))).flat().filter(p=>/\.[tj]sx?$/.test(p));
 }
 const refs=new Map();
 for(const file of await sourceFiles("apps/web/src")){
  const body=await readFile(file,"utf8");
  for(const m of body.matchAll(/\.rpc\(\s*["']([a-z][a-z0-9_]*)["']/g)){
   if(!refs.has(m[1]))refs.set(m[1],[]);
   refs.get(m[1]).push(file);
  }
 }
 const actual=new Set(JSON.parse(passed(await psql("select coalesce(json_agg(distinct p.proname),'[]'::json) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and (has_function_privilege('authenticated',p.oid,'EXECUTE') or has_function_privilege('anon',p.oid,'EXECUTE'));"),"public RPC inventory")));
 const missing=[...refs.keys()].filter(name=>!actual.has(name));
 assert.deepEqual(missing.map(name=>({name,files:refs.get(name)})),[],"Literal RPC references missing or not executable");
 console.log("PASS source RPC existence and execution grants ("+refs.size+" unique literal RPC names; signatures and authorization require separate tests)");

const testDir="supabase/tests";
const files=(await readdir(testDir)).filter(file=>file.endsWith(".sql")).sort();
for(const file of files){
 const sql=await readFile(join(testDir,file),"utf8");
 if(file!=="release_security_gate.sql"&&(!/^\s*begin;/i.test(sql)||!/rollback;\s*$/i.test(sql)))throw new Error("Non-rollback regression: "+file);
 passed(await psql(sql),file);console.log("PASS "+file);
}
if(process.argv.includes("--concurrency")){
 // Use the real application RPCs and committed synthetic data, in this disposable database only.
 const sample=await readFile(join(testDir,"samples_and_stock.sql"),"utf8");
 const marker="select set_config('stock.key',gen_random_uuid()::text,true);";
 assert.equal(sample.split(marker).length,2);
 const setup=sample.split(marker)[0]+
 "select json_build_object('first',current_setting('stock.order1'),'second',current_setting('stock.order2'),'lot1',current_setting('stock.first'),'lot2',current_setting('stock.second')); commit;";
 const raw=passed(await psql(setup),"concurrency setup").split("\n");
 const fixture=JSON.parse(raw.findLast(line=>line.startsWith("{")));
 for(const id of Object.values(fixture))assert.match(id,/^[a-f0-9-]{36}$/);
 const attempt=id=>psql("begin; set local role authenticated; select set_config('request.jwt.claim.sub','c16f003e-70ea-4cad-ab67-27413a342112',true); select public.reserve_ingredient_stock('"+id+"'::uuid,true,gen_random_uuid()); select pg_sleep(0.2); commit;");
 const results=await Promise.all([attempt(fixture.first),attempt(fixture.second)]);
 assert.equal(results.filter(r=>r.code===0).length,1,"Exactly one reservation must succeed");
 assert.equal(results.filter(r=>r.code!==0&&r.stderr.includes("55000")).length,1,"Losing reservation must fail due to eligible stock");
 const check="select count(distinct r.order_id)||':'||coalesce(sum(a.quantity_kg),0)::text from public.ingredient_stock_reservations r join public.ingredient_stock_allocations a on a.reservation_id=r.id where r.released_at is null and r.order_id in ('"+fixture.first+"','"+fixture.second+"');";
 assert.match(passed(await psql(check),"allocation assertion"),/^1:10(?:\.0+)?$/);
 console.log("PASS concurrent inventory reservation (two independent sessions, 15 kg for two 10 kg orders)");
}
if(process.argv.includes("--restore")){
 // The target must be a distinct empty database on the same local cluster.
 const target=localDatabase(process.env.FOOD_OS_RESTORE_DB_URL);
 assert.equal(target.hostname,source.hostname);assert.equal(target.port,source.port);
 assert.notEqual(target.pathname,source.pathname);
 const empty=passed(await psql("select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relkind in ('r','p') and n.nspname not in ('pg_catalog','information_schema') and n.nspname not like 'pg_toast%';",target),"empty target check");
 assert.equal(empty,"0","Restore target is not empty");
 const temp=await mkdtemp(join(tmpdir(),"food-os-restore-"));
 try{
  const file=join(temp,"synthetic.dump"),start=Date.now();
  passed(await run("pg_dump",["--format=custom","--file",file]),"synthetic backup");
  passed(await run("pg_restore",["--exit-on-error","--no-owner","--dbname",decodeURIComponent(target.pathname.slice(1)),file],undefined,target),"restore");
  const security=await readFile(join(testDir,"release_security_gate.sql"),"utf8");
  passed(await psql(security,target),"restored RLS gate");
  const countSql="select json_build_array((select count(*) from public.organisations),(select count(*) from public.ingredient_purchase_orders),(select count(*) from public.ingredient_stock_lots),(select count(*) from public.ingredient_stock_allocations),(select md5(coalesce(string_agg(to_jsonb(a)::text,\'\' order by a.reservation_id,a.lot_id),\'\')) from public.ingredient_stock_allocations a));";
  assert.equal(passed(await psql(countSql),"source counts"),passed(await psql(countSql,target),"restored counts"));
  console.log(JSON.stringify({result:"PASS synthetic local logical restore",elapsedMs:Date.now()-start}));
 }finally{await rm(temp,{recursive:true,force:true});}
}
console.log("Completed requested isolated database checks. Dispose of the synthetic environment before another concurrency run.");
