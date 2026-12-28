import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
import {wildNodes104} from "../js/world/wild.js";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("v114 destinations dedup basic four",()=>{
 for(let slot=0;slot<40;slot++){ const n=wildNodes104("aeno-planet-1","2026-12-28",slot);
  assert.equal(n.length,8); assert.equal(new Set(n.map(x=>x.terrain)).size,8,"terrain dup slot "+slot);
  assert.deepEqual(new Set(n.slice(0,4).map(x=>x.terrain)),new Set(["sea","mountain","forest","river"]));
  assert.deepEqual(new Set(n.slice(4).map(x=>x.terrain)),new Set(["snow","desert","volcano","grass"])); }
});
test("v114 main direct render anti-black",()=>{
 assert.match(read("index.html"),/>v126</); assert.match(read("sw.js"),/aeno-v3-126-clue-live/);
 const fx=read("js/postfx.js"); assert.ok(fx.includes('localStorage.removeItem("aeno.fx")')); assert.ok(fx.includes('return "off"'));
 const main=read("js/main.js"); assert.ok(main.includes("blackWatch114")); assert.ok(main.includes('fx.setQuality("off",false)'));
 assert.ok(!main.includes('fx.setQuality("low"'));
});
