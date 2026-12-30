import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("v107 adventure is player-led, no auto-nav no numeric gather buttons",()=>{
  const s=read("js/defense/live94.js");
  assert.doesNotMatch(s,/advFast101|advSlow101|wildGather104">/);
  assert.doesNotMatch(s,/goTo\(d\.x,d\.z,\{label:"adv101/);
  assert.match(s,/用左下搖桿帶主角自己行/);
  assert.match(s,/advSpawnPoints107/);
  assert.match(s,/行到目標點自動處理/);
  assert.match(read("index.html"),/>v148</);
  assert.match(read("sw.js"),/aeno-v3-148-joy-camera-freeze/);
});
