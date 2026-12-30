import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("v124 HUD內容冇變唔重建掣",()=>{
 const s=read("js/defense/live94.js");
 assert.match(s,/advHudHtml123/);
 assert.match(s,/if\(html===advHudHtml123\) return;/);
 assert.match(read("index.html"),/>v146<\/span>/);
 assert.match(read("sw.js"),/aeno-v3-146-undulating-tide3d/);});
test("v124狩獵掣脈衝唔縮放移位",()=>{
 const s=read("js/defense/live94.js");
 assert.doesNotMatch(s,/huntPulse113\{50%\{transform:scale/);
 assert.match(s,/huntPulse113\{50%\{box-shadow/);});
test("v124城防面板預設夠高見目的地",()=>{
 assert.match(read("js/defense/live94.js"),/#panel94\{[^}]*height:44dvh/);});
