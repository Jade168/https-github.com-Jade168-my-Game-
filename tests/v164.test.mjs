import test from "node:test"; import assert from "node:assert"; import fs from "node:fs";
const core=fs.readFileSync("js/core34.js","utf8");
test("v164 weakpoint+overheat",()=>{ assert.match(core,/weak164/); assert.match(core,/overheatUntil164/); assert.match(core,/槍管過熱/); });
test("v164 primary CTA",()=>{ assert.match(core,/primaryAction164/); assert.match(core,/一鍵領取/); });
test("v164 coach tips",()=>{ assert.match(core,/coachTips164/); assert.match(core,/showCoach164/); });
test("v164 dna next beast",()=>{ assert.match(core,/nextBeast164/); assert.match(core,/你養大咗佢/); });
test("v164 half upgrade",()=>{ assert.match(core,/half164/); assert.match(core,/半完成加成已生效/); });
