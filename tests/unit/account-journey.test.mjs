import test from "node:test";
import assert from "node:assert/strict";
import {safeQuoteReturn} from "../../apps/web/src/lib/quote-return.ts";
const id="a04f003e-70ea-4cad-ab67-27413a342111";
test("direct checkout and all existing commercial destinations remain allowlisted",()=>{
 for(const path of ["rfqs?listing=","direct?offer=","manufacturing?maker=","services?offer=","sourcing?offer="]){
  const destination="/en/account/"+path+id;
  assert.equal(safeQuoteReturn("en",destination),destination);
 }
 const hindi="/hi/account/direct?offer="+id;
 assert.equal(safeQuoteReturn("hi",hindi),hindi);
});
test("unsafe checkout continuation destinations are rejected",()=>{
 for(const path of ["https://example.invalid","//example.invalid","/hi/account/direct?offer="+id,"/en/account/control","/en/account/direct?offer=bad","/en/account/direct?offer="+id+"&kind=contract","/en/account/direct?offer="+id+"&next=https://example.invalid"])assert.equal(safeQuoteReturn("en",path),"",path);
});
