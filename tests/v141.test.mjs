import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ENV141, envPreset141, mainExposure141 } from "../js/env.js";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
test("v141 env preset全地形明亮", () => {
  for (const k of ["sea","river","forest","mountain","desert","volcano","snow","grass","arena"]) {
    assert.ok(ENV141[k], k); assert.ok(ENV141[k].fogDensity < 0.0095, k+"霧減濁");
  }
  assert.equal(envPreset141("unknown"), ENV141.forest);
  assert.equal(ENV141.sea.top, 0x1c7be3);
});
test("v141主城曝光校準保留四季", () => {
  assert.equal(mainExposure141(0.66), 0.76);
  assert.equal(mainExposure141(0.74), 0.84);
  assert.match(read("js/main.js"), /mainExposure141\(L\.exposure\)/);
  assert.match(read("js/seasons.js"), /exposure: 0\.66/); // 四季表唔換
});
test("v141射擊場ACES真影MAZE唔郁", () => {
  const c = read("js/core34.js");
  assert.match(c, /applyRenderer141\(renderer,env141,soft141\)/);
  assert.match(c, /makeSun141\(env141/);
  assert.match(c, /view\.sun\.target\.position\.set\(cx,0,cz\)/);
  assert.match(c, /const MAZE63=\[/);
});
test("v141槍綁手縮細stage3還原", () => {
  const s = read("js/defense/live94.js");
  assert.match(s, /gun134\(0\.72\)|0\.55/);
  assert.match(s, /ctl\.rightHand/);
  assert.match(s, /stageGuardian137\(\)/);
  assert.match(s, /chaseStep137\(r,hero\.position,dt\)/);
  assert.doesNotMatch(s, /gun134\(1\.25\)/);
});
test("v141版本sw新檔", () => {
  assert.match(read("index.html"), />v14[12]<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-14[12]-/);
  assert.match(read("sw.js"), /\.\/js\/env\.js/);
});
