import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync,statSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("v121 GSAP core本地載入唔靠CDN",()=>{
 const h=read("index.html");
 assert.match(h,/>v146<\/span>/);
 assert.match(h,/vendor\/gsap\.min\.js/); assert.match(h,/js\/fx121\.js/);
 assert.doesNotMatch(h,/cdn.*gsap|gsap.*cdn/i);
 assert.ok(statSync(new URL("../vendor/gsap.min.js",import.meta.url)).size<80000);});
test("v121薄封裝reduced-motion同冇GSAP都no-op",()=>{
 const s=read("js/fx121.js");
 assert.match(s,/prefers-reduced-motion/); assert.match(s,/typeof window\.gsap/);
 assert.match(s,/back\.out/); assert.doesNotMatch(s,/ScrollTrigger|Draggable/);});
test("v121只接事件級彈跳唔改AENO",()=>{
 const s=read("js/core34.js");
 assert.match(s,/AenoFX121\?\.celebrate\(document\.getElementById\("claimAll73"\)\)/);
 assert.match(s,/AenoFX121\?\.celebrate\(box\.querySelector\("\.arenaSettleCard78"\)\)/);
 assert.match(s,/普通0\.0015\/精英0\.015\/獸王0\.075/);});
test("v121快取包含GSAP同封裝",()=>{
 const s=read("sw.js"); assert.match(s,/aeno-v3-146-undulating-tide3d/);
 assert.match(s,/vendor\/gsap\.min\.js/); assert.match(s,/js\/fx121\.js/);});
