import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
test("v142三層構圖遠景地面", () => {
  const s = read("js/defense/live94.js");
  assert.match(s, /farLayer142\(scene,n\.terrain/);
  assert.match(s, /groundDetail142\(scene,n\.terrain/);
  assert.match(s, /spots142/);
  assert.match(s, /jitterCone142/);
});
test("v142雲細石沉槍貼手", () => {
  assert.match(read("js/env.js"), /smoothstep\(0\.54,0\.70,density\)/);
  const s = read("js/defense/live94.js");
  assert.match(s, /rs\*0\.20/);
  assert.match(s, /0\.55\/Math\.max/);
  assert.match(s, /tilt142/);
  assert.doesNotMatch(s, /toonMaterial\(n\.ore\?0xb07fe8/);
});
test("v142主畫面雪修復雲收細", () => {
  const t = read("js/terrain.js");
  assert.match(t, /x\.fillRect\(0, 0, S, S\); \/\/ v142/);
  assert.match(read("js/clouds.js"), /CLOUD_COUNT_MOBILE = 26/);
});
test("v142版本sw", () => {
  assert.match(read("index.html"), />v148<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-148-joy-camera-freeze/);
});
