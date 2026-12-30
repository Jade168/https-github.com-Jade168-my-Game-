import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("v122 boot watchdog大字重試唔清存檔",()=>{
 const h=read("index.html");
 assert.match(h,/>v148<\/span>/);
 assert.match(h,/loadingHint122/); assert.match(h,/loadingRetry122/);
 assert.match(h,/唔好清網站資料，存檔喺度/);
 assert.match(h,/setTimeout\(function\(\)\{ if\(document\.getElementById\("loading"\)\) show\(\); \},12000\)/);
 assert.match(read("style.css"),/#loadingHint122 \{[^}]*font-size:19px/);
 assert.match(read("style.css"),/#loadingRetry122 \{[^}]*font-size:20px/);});
test("v122 GSAP defer唔阻塞boot",()=>{
 const h=read("index.html");
 assert.match(h,/<script defer src="\.\/vendor\/gsap\.min\.js"><\/script>/);
 assert.match(h,/<script defer src="\.\/js\/fx121\.js"><\/script>/);});
test("v122 SW network-first timeout用快取",()=>{
 const s=read("sw.js");
 assert.match(s,/aeno-v3-148-joy-camera-freeze/);
 assert.match(s,/Promise\.race/); assert.match(s,/4500/);
 assert.match(s,/Promise\.allSettled\(ASSETS\.map/);
 assert.match(s,/\.\/js\/postfx\.js/); assert.match(s,/\.\/js\/cinematic\.js/);});
test("v122 SW即刻註冊唔等load",()=>{
 const s=read("js/main.js");
 assert.match(s,/navigator\.serviceWorker\.register\("\.\/sw\.js"/);
 assert.doesNotMatch(s,/window\.addEventListener\("load", \(\) => \{\s*navigator\.serviceWorker\.register/);});
test("v122修v120註解吞括號語法錯",async()=>{
 const {execFileSync}=await import("node:child_process");
 for(const f of ["js/ui.js","js/defense/live94.js","js/main.js","js/core34.js","sw.js","js/fx121.js"])
   execFileSync(process.execPath,["--check",new URL("../"+f,import.meta.url).pathname]);
 assert.doesNotMatch(read("js/ui.js"),/\/\/ v120大字停耐啲 \};/);
 assert.doesNotMatch(read("js/defense/live94.js"),/\/\/ v120停5-12秒睇得切 \}/);});
