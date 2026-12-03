import assert from "node:assert/strict";
import test from "node:test";
import {defaultMode,publicDisplayCapabilities} from "../../apps/web/src/lib/business-modes.ts";

test("public homepage restores all default discovery capabilities during mode lookup failure",()=>{
 assert.deepEqual(publicDisplayCapabilities(null),defaultMode.capabilities);
 assert.equal(publicDisplayCapabilities(null).length,9);
});
test("public menu preserves actual single-sector configuration when backend is available",()=>{
 const restricted={mode:"ingredients",revision:5,capabilities:["ingredient_rfq"]};
 assert.deepEqual(publicDisplayCapabilities(restricted),["ingredient_rfq"]);
});
test("an explicitly empty capability set is not treated as an outage",()=>{
 assert.deepEqual(publicDisplayCapabilities({mode:"multipurpose",revision:6,capabilities:[]}),[]);
});
