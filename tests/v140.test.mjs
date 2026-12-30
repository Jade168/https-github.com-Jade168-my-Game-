import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const s = read("js/defense/live94.js"), env = read("js/env.js");
// v141取代v140紫粉夕陽：明亮日間深藍天空大白雲（Peter 2026-12-29）
test("v141明亮日間唔係夕陽", () => {
  assert.doesNotMatch(s+env, /0xd94f63|SUN140|ridgeFar140/);
  assert.match(env, /sea:\s+\{ top:0x1c7be3, mid:0x5cb8fa, horizon:0xd6f0ff/);
  assert.match(s, /makeSkyDome141\(env141,SUN_DIR,240\)/);
  assert.match(s, /makeSun141\(env141,SUN_DIR,softGl137,1024\)/);
});
test("v141全地形preset霧減濁", () => {
  for (const k of ["sea","river","forest","mountain","desert","volcano","snow","grass","arena"])
    assert.match(env, new RegExp(k+":\\s*\\{ top:0x"), k);
  assert.match(s, /scene\.fog=new THREE\.FogExp2\(env141\.fog,env141\.fogDensity\)/);
  assert.doesNotMatch(env, /fogDensity:0\.0095/);
});
test("v141水面真影石坐實", () => {
  assert.match(s, /makeWaterMat137\(false,horizon136\.getHex\(\),SUN_DIR,env141\.sun\)|makeWaterMat137\(true,horizon136\.getHex\(\),SUN_DIR,env141\.sun\)/);
  assert.match(s, /rocks\.castShadow=true; rocks\.receiveShadow=true/);
});
test("v141軟件渲染唔換走天空水面", () => {
  assert.doesNotMatch(s, /if\(softGl137\)\{\s*scene\.add\(makeSkyColors136/);
  assert.match(env, /toneMappingExposure=\(preset&&preset\.exposure\)\|\|1\.08/);
  assert.match(env, /shadowMap\.enabled=!soft/);
});
test("v141版本", () => {
  assert.match(read("index.html"), />v146<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-146-undulating-tide3d/);
  assert.match(read("sw.js"), /\.\/js\/env\.js/);
});
