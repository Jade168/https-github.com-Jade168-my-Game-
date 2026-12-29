import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const s = read("js/defense/live94.js");

test("v139轉發v137函數齊全且真接駁狩獵場", () => {
  for (const fn of ["softShadowTex137","isSoftwareGl137","makeSkyEnv137","makeEnhancedSky137","makeTerrainGroundMat137","makeWaterMat137","buildSculptedHero137"]) {
    assert.match(s, new RegExp("function " + fn + "\\("), fn + "定義");
  }
  assert.match(s, /makeEnhancedSky137\(skyTop136\.getHex\(\),skyMid137\.getHex\(\),horizon136\.getHex\(\),SUN140,SUN_COL140\)/);
  assert.match(s, /makeSkyEnv137\(renderer,skyTop136\.getHex\(\)/);
  assert.match(s, /scene\.environment=env137\.texture/);
  assert.match(s, /makeTerrainGroundMat137\(n\.terrain,T\.ground/);
  assert.match(s, /const r0=\(baseHex>>16\)&255/);
  assert.match(s, /water137\(140,19,0,-3.5,true,0\.35\)/);
  assert.match(s, /water137\(160,84,0,-32,false\)/);
  assert.match(s, /const hero=buildSculptedHero137\(\)/);
});

test("v139軟件渲染降級唔誤判真機", () => {
  assert.match(s, /SwiftShader\|llvmpipe/);
  assert.match(s, /renderer\.setPixelRatio\(soft137\?1:Math\.min\(1\.25/);
  assert.doesNotMatch(s, /if\(soft137\)\{\s*scene\.add\(makeSkyColors136/);
  assert.doesNotMatch(s, /soft137\?toonMaterial\(T\.ground\)/);
});

test("v139天空水uTime每幀更新兼返程唔凍結", () => {
  const loopAt = s.indexOf("const loop=now=>");
  const fxAt = s.indexOf("wild104.fx137.skyMat.uniforms.uTime.value=t137", loopAt);
  const returningAt = s.indexOf("if(wild104.returning116)", loopAt);
  assert.ok(fxAt > loopAt && fxAt < returningAt, "uTime更新要喺返程提前render之前");
  assert.match(s, /for\(const wm137 of wild104\.fx137\.waterMats\) wm137\.uniforms\.uTime\.value=t137/);
});

test("v139海獸飛禽朝向修正同parts契約", () => {
  assert.match(s, /inner137\.rotation\.y=-Math\.PI\/2/);
  assert.match(s, /parts\.ripple=ripple/);
  assert.match(s, /p\.ripple\.material\.opacity/);
  assert.match(s, /new THREE\.MeshPhysicalMaterial\(\{color:baseC,roughness:0\.24/);
  assert.match(s, /new THREE\.LatheGeometry\(hullPts,22\)/);
  assert.match(s, /new THREE\.ExtrudeGeometry\(wShape/);
});

test("v139主角契約同柔影", () => {
  assert.match(s, /hero\.userData\.coat126=coat/);
  assert.match(s, /hero\.userData\.head112=head/);
  assert.match(s, /hero\.userData\.gun117=gun/);
  assert.match(s, /const gun=gun134\(1\.25\)/);
  assert.match(s, /function beastShadow131\(g\)\{\s*const sh131=new THREE\.Mesh\(new THREE\.PlaneGeometry\(2\.5,2\.5\)/);
  assert.match(s, /map:softShadowTex137\(\)/);
});

test("v139 dispose環境同地面貼圖唔誤殺共用", () => {
  assert.match(s, /wild104\.scene\.environment=null/);
  assert.match(s, /wild104\.fx137\.envRT\.dispose\(\)/);
  assert.match(s, /gm137\.map\.dispose\(\)/);
  assert.match(s, /gm137\.bumpMap\.dispose\(\)/);
  assert.match(s, /t\.userData\.shared83=true/);
});

test("v139新碼註解唔藏程式", () => {
  const start = s.indexOf("// v138 狩獵小遊戲視覺升級");
  const end = s.indexOf("function advBeastMesh(kind)");
  const block = s.slice(start, end);
  for (const line of block.split("\n")) {
    const at = line.indexOf("//");
    if (at > 0) assert.fail("行尾註解: " + line.trim());
  }
});

test("v139版本", () => {
  assert.match(read("index.html"), />v140<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-140-hunt-sunset/);
});
