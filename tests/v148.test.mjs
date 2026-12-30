import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("v148 搖桿向中向上:主城/狩獵/射擊場新位置零重疊幾何", () => {
  const css = read("style.css");
  assert.match(css, /#joy\{left:34px;bottom:calc\(222px/);
  assert.match(css, /#arenaJoy63\{left:36px;bottom:calc\(64px/);
  const wild = read("js/defense/live94.js");
  assert.match(wild, /left:24px;bottom:calc\(64px[^"]*width:100px;height:100px/);
  assert.match(wild, /grid-template-columns:120px 120px/);
  // 390寬:狩獵搖桿右緣146 < 行動掣左緣156
  assert.ok(24 + 100 + 8 <= 390 - 10 - (120 * 2 + 8));
});

test("v148 鏡頭唔穿地平線:overMax76+maxDistance78+唔pan+刪白色倒錐加海面", () => {
  const main = read("js/main.js");
  assert.match(main, /overMax: 76/);
  assert.match(main, /controls\.maxDistance = 78/);
  assert.match(main, /controls\.enablePan = false/);
  assert.match(main, /DOLLY_ROTATE/);
  const world = read("js/world3d.js");
  assert.doesNotMatch(world, /ConeGeometry\(44, 16/);
  assert.match(world, /sea148/);
});

test("v148 小遊戲凍結看門狗:raf先行+try/catch+contextlost+大字重入", () => {
  const core = read("js/core34.js");
  assert.match(core, /function freezeOverlay148/);
  assert.match(core, /tide\.raf148=requestAnimationFrame\(tideLoop\)/);
  assert.match(core, /arena\.raf148=requestAnimationFrame\(arenaLoop63\)/);
  assert.match(core, /ctxLostGuard148\(renderer,wrap,"獸潮"/);
  assert.match(core, /ctxLostGuard148\(renderer,wrap,"射擊場"/);
  assert.match(core, /forceContextLoss\?\.\(\); \}catch\{\} \/\/ v148補forceContextLoss/);
  const wild = read("js/defense/live94.js");
  assert.match(wild, /function wildFreeze148/);
  assert.match(wild, /webglcontextlost/);
  assert.match(wild, /wild104\.err148>=30/);
  assert.match(read("index.html"), />v148<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-148-joy-camera-freeze/);
});
