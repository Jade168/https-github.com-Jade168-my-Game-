import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("v149 近獸未入鏡主動方向+入鏡清舊訊息", () => {
  const wild = read("js/defense/live94.js");
  assert.match(wild, /nearHint149/);
  assert.match(wild, /roam149\.d<=14/);
  assert.match(wild, /dirHint132\(roam149\.r\.x-wild104\.hero\.position\.x/);
  assert.match(wild, /includes\("未入鏡"\)\) wild104\.msg=""/);
});

test("v149 目的地卡由beastKinds生成獸種(山礦有飛禽)", () => {
  const wild = read("js/defense/live94.js");
  assert.match(wild, /DESTS101\.find\(d=>d\.id===id\)\?\.beastKinds/);
  assert.match(wild, /BEASTS101\[k\]\.label/);
  const adv = read("js/defense/adventure101.js");
  assert.match(adv, /id:"mountain"[^}]*beastKinds:\["land","bird"\]/);
});

test("v149 獸潮瞄準提示+打唔中回饋", () => {
  const core = read("js/core34.js");
  assert.match(core, /tideHint149/);
  assert.match(core, /拖畫面瞄準獸身/);
  assert.match(core, /未打中：拖畫面將⊕對準獸身再射/);
  assert.match(read("index.html"), />v149<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-149-hint-cards/);
});
