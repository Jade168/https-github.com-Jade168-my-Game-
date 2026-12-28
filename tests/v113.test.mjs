import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("v114 wild visible",()=>{ const s=read("js/defense/live94.js");
 assert.match(read("index.html"),/>v126</); assert.match(read("sw.js"),/aeno-v3-126-clue-live/);
 assert.ok(s.includes("野外狩獵·💎晶石")); assert.ok(s.includes("frontBeast113")); assert.ok(s.includes("questPts123"));
 assert.ok(s.includes("waves113")); assert.ok(s.includes("npc117")); assert.ok(s.includes("goDna113"));
 assert.ok(s.includes("wildActShoot112")); }); // v112四掣保留
