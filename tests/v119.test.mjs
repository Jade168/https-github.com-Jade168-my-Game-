import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
const s=read("js/defense/live94.js");
test("v119三入口一撳直入隨機狩獵唔彈揀面板",()=>{
 assert.match(s,/btnHunt108\.onclick=huntDirect119/);
 assert.match(s,/on\("#advHunt118", \(\)=>huntDirect119\(\)\)/);
 assert.match(s,/on\("#wildHunt108",huntDirect119\)/);
 assert.doesNotMatch(s,/onclick=wildPick113|=>wildPick113\(\)|on\("#wildHunt108",wildPick113\)/);
 assert.match(s,/function huntDirect119[\s\S]*?wildHunt108\(\); \}/);});
test("v119受傷補給唔夠只toast唔彈面板",()=>{
 const seg=s.slice(s.indexOf("function wildHunt108"),s.indexOf("function huntToast116"));
 assert.match(seg,/huntToast116/); assert.doesNotMatch(seg,/panel\.style\.display="block"/);});
test("v119面板拖拉還原唔俾!important封死",()=>{
 const css=read("style.css"), core=read("js/core34.js");
 assert.doesNotMatch(css,/#corePanel,#buildSheet,#techSheet,#listSheet72,#master74\{height:25dvh!important/);
 assert.match(css,/#corePanel,#buildSheet,#techSheet,#listSheet72,#master74\{height:25dvh;max-height:92dvh/);
 assert.match(core,/Math\.min\(innerHeight\*0\.92,px\)/);
 assert.match(core,/cur<innerHeight\*0\.5\?innerHeight\*0\.85:innerHeight\*0\.25/);});
test("v119城防面板可拖拉render唔重置高度",()=>{
 assert.match(s,/panelDrag119/); assert.match(s,/aeno_sheet_h_panel94/);
 assert.doesNotMatch(s,/panel\.style\.height = panel\.style\.maxHeight = "min\(25dvh/);});
test("v119教學彈窗唔遮面板手柄",()=>{ assert.match(s,/tutorial47","offline47/); });
test("v119版本",()=>{ assert.match(read("index.html"),/>v123</);
 assert.match(read("sw.js"),/aeno-v3-123-hunt-story-supply/);});
