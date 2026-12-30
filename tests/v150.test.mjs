import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
test("v150 獸潮/射擊場loop結束null guard+打中回饋", () => {
  const core = read("js/core34.js");
  assert.match(core, /if\(tide\) tide\.err148=0/);
  assert.match(core, /catch\(e\)\{ if\(!tide\) return;/);
  assert.match(core, /if\(arena\) arena\.err148=0/);
  assert.match(core, /catch\(e\)\{ if\(!arena\) return;/);
  assert.match(core, /✅打中！繼續拖瞄獸身再射/);
  assert.match(read("index.html"), />v151<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-151-hintsrc/);
});
test("v151 有獸入鏡唔出另一隻未入鏡提示", () => {
  const wild = read("js/defense/live94.js");
  assert.match(wild, /anyInFrame151/);
  assert.match(wild, /roam149\.d<=14&&!anyInFrame151/);
  assert.match(read("index.html"), />v151<\/span>/);
});
