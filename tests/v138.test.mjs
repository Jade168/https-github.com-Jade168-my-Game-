import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const s = read("js/defense/live94.js"), env = read("js/env.js");
test("v139轉發v137函數齊全且真接駁狩獵場", () => {
  for (const fn of ["softShadowTex137","makeSkyEnv137","makeTerrainGroundMat137","makeWaterMat137","buildSculptedHero137"])
    assert.match(s, new RegExp("function " + fn + "\\("), fn);
  assert.match(s, /makeSkyDome141\(env141,SUN_DIR,240\)/);
  assert.match(s, /makeSkyEnv137\(renderer,skyTop136\.getHex\(\)/);
  assert.match(s, /scene\.environment=envTex137/);
  assert.match(s, /makeTerrainGroundMat137\(n\.terrain,env141\.ground/);
  assert.match(s, /const hero=buildSculptedHero137\(\)/);
  assert.match(s, /createPlayer\(\)\.then/); // 真VRM換入
});
test("v139軟件渲染降級唔誤判真機", () => {
  assert.match(env, /SwiftShader\|llvmpipe/);
  assert.match(env, /setPixelRatio\(soft\?1:Math\.min\(1\.25/);
  assert.doesNotMatch(s, /if\(softGl137\)\{\s*scene\.add\(makeSkyColors136/);
});
test("v139天空水uTime每幀更新兼返程唔凍結", () => {
  const loopAt = s.indexOf("const loopBody148=now=>");
  const fxAt = s.indexOf("skyDome137.material?.uniforms?.uTime", loopAt);
  const returningAt = s.indexOf("if(wild104.returning116)", loopAt);
  assert.ok(fxAt > loopAt && fxAt < returningAt, "uTime要喺返程render之前");
  assert.match(s, /for\(const wm of waterMats137\) wm\.uniforms\.uTime\.value=t137/);
});
test("v139海獸飛禽朝向修正同parts契約", () => {
  assert.match(s, /parts\.wings\.push\(wing\)/);
  assert.match(s, /wing\.scale\.set\(0\.95,0\.42,1\.35\)/);
  assert.match(s, /beastFurMaterial\(kind,col\)/);
});
test("v139主角契約同柔影", () => {
  assert.match(s, /hero\.userData\.coat126=coat/);
  assert.match(s, /hero\.userData\.gun117=gun/);
  assert.match(s, /const gun=gun134\(0\.72\)/); // v141槍縮細貼身
  assert.match(s, /map:softShadowTex137\(\)/);
  assert.match(s, /ctl\.rightHand/); // v141綁右手
});
test("v139 dispose環境同地面貼圖唔誤殺共用", () => {
  assert.match(s, /wild104\.scene\.environment=null/);
  assert.match(s, /sharedEnv/);
  assert.match(s, /dispose131\(wild104\.scene\)/);
});
test("v139版本", () => {
  assert.match(read("index.html"), />v148<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-148-joy-camera-freeze/);
});
