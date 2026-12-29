import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const s = read("js/defense/live94.js");

test("v139低鏡構圖天空入畫", () => {
  assert.match(s, /PerspectiveCamera\(58,/);
  assert.match(s, /function camera139\(/);
  assert.match(s, /king139\?6\.2:4\.6/);
  assert.match(s, /king139\?12\.8:9\.8/);
  assert.doesNotMatch(s, /camera\.position\.set\(hero\.position\.x,6\.4/);
  assert.match(s, /hero\.rotation\.y=Math\.PI; scene\.add\(hero\)/);
});

test("v139真陰影非軟件渲染先開", () => {
  assert.match(s, /if\(!soft137\)\{ renderer\.shadowMap\.enabled=true/);
  assert.match(s, /sun\.castShadow=true; sun\.shadow\.mapSize\.set\(1024,1024\)/);
  assert.match(s, /scene\.add\(sun\); scene\.add\(sun\.target\)/);
  assert.match(s, /sun139\.shadow\.dispose\(\)/);
  assert.match(s, /renderer\.compile\(scene,camera\)/);
});

test("v139 shader出色同防洗白", () => {
  assert.equal((s.match(/#include <tonemapping_fragment>/g) || []).length >= 2, true);
  assert.equal((s.match(/#include <colorspace_fragment>/g) || []).length >= 2, true);
  assert.match(s, /toneMappingExposure=0\.88/);
});

test("v139白弧清除水面加大地面對比", () => {
  assert.doesNotMatch(s, /TorusGeometry\(2\.2\+rnd\(\)\*2,0\.13/);
  assert.match(s, /water137\(120,17,0,-3\.5,true,0\.35\)/);
  assert.match(s, /water137\(120,58,0,-19,false\)/);
  assert.match(s, /map\.repeat\.set\(16,16\)/);
});

test("v139 HUD收細同診斷", () => {
  assert.match(s, /top:calc\(8px \+ env\(safe-area-inset-top/);
  assert.match(s, /soft139:isSoftwareGl137\(\)/);
  assert.match(s, /hudH139:/);
});

test("v139版本", () => {
  assert.match(read("index.html"), />v139<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-139-hunt-visual/);
});
