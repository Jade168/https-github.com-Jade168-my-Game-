import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("v146起伏地形一個高度來源", () => {
  const env = read("js/env.js"), live = read("js/defense/live94.js");
  assert.match(env, /export function terrainHeight146/);
  assert.match(env, /export function makeUndulatingGround146/);
  assert.match(env, /export function makeRidge146/);
  assert.match(live, /makeUndulatingGround146\(n\.terrain/);
  assert.match(live, /hero\.position\.y=h146\(hero\.position\.x,hero\.position\.z\)/);
  assert.doesNotMatch(live, /new THREE\.CircleGeometry\(68,56\)/);
});

test("v146山係山脊唔係錐體", () => {
  const live = read("js/defense/live94.js");
  assert.match(live, /makeRidge146\(w,h/);
  assert.doesNotMatch(live, /jitterCone142\(new THREE\.ConeGeometry\(w,h,8\)/);
});

test("v146獸潮真3D場景唔再2D圓圈emoji", () => {
  const s = read("js/core34.js");
  assert.match(s, /function buildTideScene146/);
  assert.match(s, /makeUndulatingGround146\("tide"/);
  assert.match(s, /createPlayer\(\)\.then/);
  const tide = s.slice(s.indexOf("function buildTideScene146"), s.indexOf("function endTide"));
  assert.doesNotMatch(tide, /fillText\("👧🏻"/);
  assert.doesNotMatch(tide, /ctx\.arc\(b\.x/);
});

test("v146主城起伏加大pad保建造", () => {
  const t = read("js/terrain.js");
  assert.match(t, /HILL_AMP = 3\.1/);
  assert.match(t, /flatten pad|pad 內完全平/);
});
