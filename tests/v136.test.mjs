import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const s = read("js/defense/live94.js"), env = read("js/env.js"), w = read("js/world3d.js");
test("v136狩獵場接返主城光影:ACES+暖斜陽+rim", () => {
  assert.match(env, /toneMapping=THREE\.ACESFilmicToneMapping/);
  assert.match(env, /outputColorSpace=THREE\.SRGBColorSpace/);
  assert.match(s, /makeSun141\(env141,SUN_DIR,softGl137,1024\)/);
  assert.match(s, /rim136=new THREE\.DirectionalLight\(env141\.rim/);
  assert.doesNotMatch(s, /sun\.position\.set\(30,45,20\)/);
});
test("v136霧減濁+地平線色+天空穹頂+暗角", () => {
  assert.match(s, /new THREE\.FogExp2\(env141\.fog,env141\.fogDensity\)/);
  assert.doesNotMatch(s, /0\.0095/);
  assert.match(s, /makeSkyDome141\(env141,SUN_DIR,240\)/);
  assert.match(w, /export function makeSkyColors136/);
  assert.match(s, /pointer-events:none;background:radial-gradient/);
});
test("v136版本", () => {
  assert.match(read("index.html"), />v148<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-148-joy-camera-freeze/);
});
