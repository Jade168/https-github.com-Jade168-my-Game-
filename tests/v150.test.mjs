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
  assert.match(read("index.html"), />v150<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-150-loopguard/);
});
