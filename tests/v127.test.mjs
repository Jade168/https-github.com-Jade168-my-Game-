import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
const s=read("js/defense/live94.js"), core=read("js/core34.js"), wild=read("js/world/wild.js");
test("v127註解吞碼掃描零容忍",()=>{
 for(const src of [s,core]){ assert.doesNotMatch(src,/\/\/[^\n"]*;[ \t]*[A-Za-z_$][A-Za-z0-9_$]*(\.|\()/); assert.doesNotMatch(src,/\/\/[^\n"]*\b(if|for)\s*\([^)]*\)\s*[A-Za-z_$]/); }
 assert.match(s,/coat\.position\.y=0\.14; coat\.castShadow=true/); assert.match(s,/hero\.add\(coat\); hero\.userData\.coat126=coat/);
 assert.match(core,/try\{rebuildWorkerVisuals60\(true\)\}/);
 assert.match(core,/try\{bindPlacementInput\(\)\}/);});
test("v127主角完整身手腳髮接地影鏡頭拉近",()=>{
 for(const t of ["coat126","const arm=","const leg=","const boot=","softShadowTex137","backHair","sideLock"]) assert.ok(s.includes(t),t);
 assert.match(s,/camera\.position\.set\(hero\.position\.x,hero\.position\.y\+3\.4,hero\.position\.z\+7\.4\)/);});
test("v127山雪帽岩層礦洞地面獸對比名牌",()=>{
 assert.match(wild,/mountain:.*ground:0x4e5d4a/);
 for(const t of ["makeRidge146","cave126","plate131"]) assert.ok(s.includes(t),t);
 assert.match(s,/mountain:0xb06a35/); assert.match(s,/FogExp2\(env141\.fog,env141\.fogDensity\)/);});
test("v127 HUD瘦身掣短名版本",()=>{
 assert.doesNotMatch(s,/開槍\(行近獸\)|捕捉\(等神秘人\)|招攬\(等神秘人\)/);
 assert.match(read("index.html"),/>v146<\/span>/);
 assert.match(read("sw.js"),/aeno-v3-146-undulating-tide3d/);});

test("v128 placement只綁一次render延後常數後",()=>{ assert.match(core,/placementBound128/); assert.match(core,/setTimeout\(\(\)=>\{try\{render\(\)\}/); assert.match(read("index.html"),/>v146<\/span>/); });
