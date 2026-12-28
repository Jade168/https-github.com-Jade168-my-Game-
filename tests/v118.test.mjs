import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
const s=read("js/defense/live94.js");
test("v118近郊HUD一撳直入野外狩獵唔卡行路",()=>{
 assert.match(s,/advHunt118/); assert.match(s,/直接去野外狩獵/);
 assert.match(s,/on\("#advHunt118", \(\)=>huntDirect119\(\)\)/);}); // v119真直入唔彈揀面板
test("v118入狩獵先收近郊冒險唔疊狀態",()=>{
 assert.match(s,/adv\.phase!=="idle"\)\{ adv\.phase="idle"; adv\.beast=null; advClearBeast\(\); advClearPoints107\(\);/);});
test("v118雙滿負重有解釋照入狩獵+版本",()=>{
 assert.match(s,/今日材料池同倉庫待交都滿/); assert.match(s,/照入狩獵打獸遇人/);
 assert.match(read("index.html"),/>v123</); assert.match(read("sw.js"),/aeno-v3-123-hunt-story-supply/);});
