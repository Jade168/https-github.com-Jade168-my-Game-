import test from "node:test"; import assert from "node:assert"; import fs from "node:fs";
const core=fs.readFileSync(new URL("../js/core34.js",import.meta.url),"utf8");
const m28=fs.readFileSync(new URL("../js/models28.js",import.meta.url),"utf8");
const live=fs.readFileSync(new URL("../js/defense/live94.js",import.meta.url),"utf8");
test("v173 arena/tide eight species + fallback",()=>{
 for(const s of ["predator","herbivore","primate","burrower","insect","bird","aquatic","dragon"]) assert.ok(core.includes(`"${s}"`),s);
 assert.match(core,/makeBeastArch28\(arch173/); assert.match(core,/makeSkinned83\("wolf"/);
 assert.match(core,/preloadAllBeast28\(\)/); assert.match(m28,/export function makeBeastArch28/);
 assert.match(live,/preloadBeast28\("land",n\.terrain\)/);});
test("v173 hp/chase tuning, save/AENO untouched",()=>{
 assert.match(core,/boss\?1\.8:elite\?1\.6/); assert.doesNotMatch(core,/boss\?4\.5:elite\?2\.6/);
 assert.match(core,/睇唔到3\.5秒就唔追/); assert.doesNotMatch(core,/unseenMs158\|\|0\)>warpLimit/);});
test("v173 NaN root fix: init not eaten by comment",()=>{
 assert.match(core,/markBonus:0,roarLv:0,skills:\{\},evolved:\{\}/);
 assert.doesNotMatch(core,/助清射擊場markBonus/);
 assert.match(core,/Number\.isFinite\(arena\.markBonus\)/);
 assert.match(core,/Number\.isFinite\(a\.hp\)/);
 assert.doesNotMatch(core,/🎯弱點!"/);});
