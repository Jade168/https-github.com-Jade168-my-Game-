import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
const s=read("js/defense/live94.js");
test("v131狩獵用返主城Bob模型層",()=>{
 assert.match(s,/from "\.\.\/models83\.js"/);
 assert.match(s,/makeSkinned83\(species131/);
 assert.match(s,/landBeast131\(terrain,"wild"\)/);
 assert.match(s,/landBeast131\(adv\.dest\?\.id/);});
test("v131陸獸真模型海獸飛禽保留程序獸fallback",()=>{
 assert.match(s,/if\(kind==="land"\)\{ const ctl131=landBeast131/);
 assert.doesNotMatch(s,/landBeast131\([^)]*"(sea|bird)"/);
 assert.match(s,/beastFurMaterial\(kind,col\)/);});
test("v131 dispose唔誤殺shared83共用幾何材質",()=>{
 assert.match(s,/!o\.geometry\.userData\.shared83/);
 assert.match(s,/!m\.userData\.shared83&&!m\.userData\.sharedEnv&&m!==OUTLINE112/);
 assert.match(s,/dispose131\(wild104\.scene\)/);
 assert.match(s,/dispose131\(wild104\.beastMesh\)/);});
test("v131狩獵樹pine shrub instanced沙漠火山保留程序",()=>{
 // v141:狩獵改闊葉/椰子程序植物sway（AI Studio），Bob pine/shrub留主城/城外地標
 assert.match(s,/buildBroadleafTree137\(n\.terrain/);
 assert.match(s,/buildPalmTree137/);
 assert.match(s,/addSway137/);});
test("v131城外森林地標pine載完換上",()=>{
 assert.match(s,/whenModels83\(\["pine","shrub"\]/);
 assert.match(s,/g\.userData\.model131=true/);});
test("v131 mixer逐幀update唔靠300ms",()=>{
 assert.match(s,/ctl83\.update\(dt\)/);
 assert.match(s,/requestAnimationFrame\(tick131\)/);
 assert.match(s,/cancelAnimationFrame\(adv\.mesh\.userData\.raf131\)/);});
test("v131唔入Quaternius新資產",()=>{
 assert.doesNotMatch(s,/quaternius/i);});
test("v131版本",()=>{
 assert.match(read("index.html"),/>v148<\/span>/);
 assert.match(read("sw.js"),/aeno-v3-148-joy-camera-freeze/);});
