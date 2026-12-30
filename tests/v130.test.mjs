import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
const s=read("js/defense/live94.js");
test("v130狩獵HUD置中唔用transform(GSAP pop清唔走)",()=>{
 assert.match(s,/id="wildHud104" style="position:fixed;left:0;right:0;margin:0 auto;/);
 assert.doesNotMatch(s,/id="wildHud104" style="position:fixed;left:50%;transform/);});
test("v130狩獵toast置中唔用transform",()=>{
 assert.match(s,/huntToast116[\s\S]{0,400}left:0;right:0;margin:0 auto;width:min\(92vw,430px\)/);});
test("v130 pop還原原有transform",()=>{
 assert.match(read("js/fx121.js"),/prevTransform130/);});
test("v130撳狩獵先卸貨雙滿即解釋",()=>{
 assert.match(s,/autoDeliver110\("pick125"\)/);
 assert.match(s,/deliverNote125\?`<div/);});
test("v130版本",()=>{
 assert.match(read("index.html"),/>v146<\/span>/);
 assert.match(read("sw.js"),/aeno-v3-146-undulating-tide3d/);});
