import {performance} from "node:perf_hooks";
import {setTimeout as sleep} from "node:timers/promises";
const base=new URL(process.env.FOOD_OS_LOAD_URL??"http://127.0.0.1:3100");
if(base.protocol!=="http:"||base.hostname!=="127.0.0.1"||base.port!=="3100"||base.pathname!=="/"||base.username||base.password||base.search||base.hash)throw new Error("Load smoke is restricted to the local CI server");
const paths=["/api/health","/en","/hi"];
const workers=8,iterations=12,latencies=[];
let failed=0;
await Promise.all(Array.from({length:workers},async(_,worker)=>{
 for(let i=0;i<iterations;i++){
  const started=performance.now();
  try{
   const res=await fetch(new URL(paths[(i+worker)%paths.length],base),{signal:AbortSignal.timeout(10000),redirect:"error"});
   await res.arrayBuffer();
   if(!res.ok)failed++;
  }catch{failed++}
  latencies.push(performance.now()-started);
  await sleep(20);
 }
}));
latencies.sort((a,b)=>a-b);
const p95=latencies[Math.ceil(latencies.length*.95)-1];
console.log(JSON.stringify({scope:"local HTTP smoke",workers,requests:latencies.length,failed,p95Ms:Math.round(p95)}));
if(failed>0||p95>5000)process.exitCode=1;
