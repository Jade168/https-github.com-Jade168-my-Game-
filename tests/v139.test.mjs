import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const s = read("js/defense/live94.js"), env = read("js/env.js");
test("v139低鏡構圖天空入畫", () => {
  assert.match(s, /PerspectiveCamera\(62,/);
  assert.match(s, /camera\.position\.set\(hero\.position\.x,hero\.position\.y\+3\.4,hero\.position\.z\+7\.4\)/);
  assert.match(s, /hero\.rotation\.y=0\.35/); // 正面/三分面
  assert.doesNotMatch(s, /camera\.position\.set\(hero\.position\.x,6\.4/);
});
test("v139真陰影非軟件渲染先開", () => {
  assert.match(env, /shadowMap\.enabled=!soft/);
  assert.match(env, /sun\.castShadow=true; sun\.shadow\.mapSize\.set\(shadowSize,shadowSize\)/);
  assert.match(s, /scene\.add\(sun\); scene\.add\(sun\.target\)/);
});
test("v139 shader出色同防洗白", () => {
  assert.ok((s.match(/#include <tonemapping_fragment>/g) || []).length >= 2);
  assert.ok((s.match(/#include <colorspace_fragment>/g) || []).length >= 2);
  assert.match(env, /ACESFilmicToneMapping/);
});
test("v139白弧清除水面加大地面對比", () => {
  assert.doesNotMatch(s, /TorusGeometry\(2\.2\+rnd\(\)\*2,0\.13/);
  assert.match(s, /PlaneGeometry\(260,140/);
  assert.match(s, /makeWaterMat137/);
});
test("v139 HUD收細同診斷", () => {
  assert.match(s, /top:calc\(8px \+ env\(safe-area-inset-top/);
  assert.match(s, /soft139:isSoftwareGl141\(\)/);
  assert.match(s, /hudH139:/);
});
test("v139版本", () => {
  assert.match(read("index.html"), />v146<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-146-undulating-tide3d/);
});
