import test from "node:test"; import assert from "node:assert"; import fs from "node:fs";
const core=fs.readFileSync("js/core34.js","utf8");
test("v166 identity cards",()=>{ assert.match(core,/IDENTITY166/); assert.match(core,/signature166/); assert.match(core,/靠山食山/); });
test("v166 lumber forest merged cap",()=>{ assert.match(core,/forestTile166/); assert.match(core,/森林\+15併入相鄰總封頂\+40/); assert.match(core,/Math\.min\(\.4,best\)/); });
test("v166 sawmill process cap",()=>{ assert.match(core,/sawProcessMul166/); assert.match(core,/Math\.min\(3,n\)\*\.08/); assert.match(core,/gk==="plank"\?sawProcessMul166/); });
test("v166 lab focus",()=>{ assert.match(core,/focus166Until/); assert.match(core,/專心採集\+20%/); assert.match(core,/focusMul166/); });
test("v166 barracks no double def",()=>{ assert.match(core,/唔疊第二套/); assert.equal((core.match(/function security58/g)||[]).length,1); });
test("v166 public synced",()=>{ assert.equal(fs.readFileSync("public/js/core34.js","utf8"),core); assert.equal(fs.readFileSync("public/style.css","utf8"),fs.readFileSync("style.css","utf8")); assert.equal(fs.readFileSync("public/sw.js","utf8"),fs.readFileSync("sw.js","utf8")); });
