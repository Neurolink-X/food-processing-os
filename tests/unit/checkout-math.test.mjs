
import test from "node:test";
import assert from "node:assert/strict";
import {checkoutCents,checkoutDecimal,toggleCheckoutQuote} from "../../apps/web/src/lib/checkout-math.ts";
import {siteOrigin} from "../../apps/web/src/lib/site-origin.ts";
test("checkout money uses exact minor units without floating point",()=>{
 assert.equal(checkoutCents("0.10")+checkoutCents("0.20"),30n);
 assert.equal(checkoutDecimal(30n),"0.30");
 assert.equal(checkoutCents("123456789012345678901234.99"),12345678901234567890123499n);
 for(const value of ["0","0.00","-1","1.001","1e3","Infinity"," 1","1.","1234567890123456789012345"])assert.equal(checkoutCents(value),null,value);
 assert.throws(()=>checkoutDecimal(-1n),RangeError);
});
test("selection is capped, repeat click removes and alternative replaces at cap",()=>{
 const q=Array.from({length:11},(_,i)=>({id:String(i),group_id:i===0||i===10?"g":null}));
 const ten=q.slice(0,10).map(v=>v.id);
 assert.deepEqual(toggleCheckoutQuote(ten,q[10],q),[...ten.slice(1),"10"]);
 assert.deepEqual(toggleCheckoutQuote(ten,{id:"extra",group_id:null},q),ten);
 assert.deepEqual(toggleCheckoutQuote(ten,q[0],q),ten.slice(1));
});
test("SEO origin is explicit and rejects credentials, insecure and nested origins",()=>{
 const original=process.env.NEXT_PUBLIC_SITE_URL;
 try {
  for(const value of ["http://example.invalid","https://user:secret@example.invalid","https://example.invalid/path","https://example.invalid/?x=1","not-a-url"]){
   process.env.NEXT_PUBLIC_SITE_URL=value;assert.equal(siteOrigin(),null);
  }
  process.env.NEXT_PUBLIC_SITE_URL="https://example.invalid/";assert.equal(siteOrigin(),"https://example.invalid");
 }finally{if(original===undefined)delete process.env.NEXT_PUBLIC_SITE_URL;else process.env.NEXT_PUBLIC_SITE_URL=original;}
});
