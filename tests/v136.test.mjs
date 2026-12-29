import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const s = read("js/defense/live94.js");
const w = read("js/world3d.js");
test("v136狩獵場接返主城光影:ACES+暖斜陽+rim", () => {
  assert.match(s, /renderer\.toneMapping=THREE\.ACESFilmicToneMapping/);
  assert.match(s, /renderer\.outputColorSpace=THREE\.SRGBColorSpace/);
  assert.match(s, /new THREE\.DirectionalLight\(SUN_COL140,3\.2\)/);
  assert.match(s, /SUN140\.x\*40,SUN140\.y\*40/);
  assert.match(s, /rim136=new THREE\.DirectionalLight\(0xffd9b8,0\.35\)/);
  assert.doesNotMatch(s, /sun\.position\.set\(30,45,20\)/);
});
test("v136霧拉近生效+地平線色+天空穹頂+暗角", () => {
  assert.match(s, /new THREE\.Fog\(env140\.fog,38,110\)/);
  assert.doesNotMatch(s, /new THREE\.Fog\(T\.fog,58,150\)/);
  assert.match(s, /makeEnhancedSky137\(skyTop136\.getHex\(\),skyMid137\.getHex\(\),horizon136\.getHex\(\),SUN140,SUN_COL140\)/);
  assert.match(w, /export function makeSkyColors136/);
  assert.match(s, /radial-gradient\(ellipse at 50% 42%/);
  assert.match(s, /pointer-events:none;background:radial-gradient/);
});
test("v136版本", () => {
  assert.match(read("index.html"), />v140<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-140-hunt-sunset/);
});
