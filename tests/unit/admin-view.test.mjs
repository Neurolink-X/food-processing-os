import test from "node:test";
import assert from "node:assert/strict";
import {adminView,adminQueries} from "../../apps/web/src/lib/admin-view.ts";
const root={root:true,directory:true,overview:true};
test("admin tabs request only one authorized dataset",()=>{
 for(const v of ["overview","users","permissions","history"]){assert.equal(adminView(v,root),v);assert.equal(Object.values(adminQueries(v,root)).filter(Boolean).length,1);}
});
test("delegated tabs cannot load root-only datasets and legacy search still works",()=>{
 const delegated={root:false,directory:true,overview:false};assert.equal(adminView("permissions",delegated),"overview");assert.equal(adminView("history",delegated),"overview");assert.equal(adminView(undefined,delegated,true),"users");assert.equal(adminQueries("permissions",delegated).permissions,false);assert.equal(adminQueries("history",delegated).history,false);
});
