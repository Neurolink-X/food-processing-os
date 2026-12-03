// Run by an approved external scheduler; exits nonzero on unhealthy or slow service.
import {performance} from "node:perf_hooks";
const value=process.env.FOOD_OS_MONITOR_URL;
if(!value)throw new Error("Set the approved deployment origin");
const base=new URL(value);
if((base.protocol!=="https:"&&!(base.protocol==="http:"&&base.hostname==="127.0.0.1"))||base.pathname!=="/"||base.search||base.hash||base.username||base.password)throw new Error("Expected HTTPS deployment origin or local loopback");
const results=[];
for(const [path,expected] of [["/api/health","ok"],["/api/ready","ready"]]){
 const started=performance.now();let ok=false;let status=0;
 try{
  const response=await fetch(new URL(path,base),{redirect:"error",signal:AbortSignal.timeout(6000),headers:{"Accept":"application/json"}});
  status=response.status;
  const text=await response.text();
  ok=response.ok&&text.length<1024&&JSON.parse(text).status===expected;
 }catch{}
 results.push({path,status,ok,latencyMs:Math.round(performance.now()-started)});
}
console.log(JSON.stringify({checkedAt:new Date().toISOString(),results}));
if(results.some(r=>!r.ok||r.latencyMs>5000))process.exitCode=1;
