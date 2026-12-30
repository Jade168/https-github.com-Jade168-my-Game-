import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("v126線索方向步數300ms即時更新",()=>{
 const s=read("js/defense/live94.js");
 assert.match(s,/hudTick126/); assert.match(s,/now-\(wild104\.hudTick126\|\|0\)>=300/);
 assert.match(read("index.html"),/>v146<\/span>/);
 assert.match(read("sw.js"),/aeno-v3-146-undulating-tide3d/);});
test("v126矮屏縮放掣唔俾右側掣柱遮",()=>{
 assert.match(read("style.css"),/@media \(max-height:800px\)\{#zoomBtns\{bottom:calc\(104px/);});
