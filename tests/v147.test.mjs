import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("v147 advHud頂欄血同步:早退分支唔凍結舊血", () => {
  const s = read("js/defense/live94.js");
  assert.match(s, /function syncAdvHudHp147\(\)/);
  // 顯示文字同存檔血唔同先強制重繪,已同步零重建
  assert.match(s, /advHud\.textContent\.match\(\/❤️\(\\d\+\)\/\)/);
  assert.match(s, /advHudHtml123=""; advHudRender\(\);/);
  // tick各早退分支+begin滿血/過期路徑都有同步
  const tick = s.slice(s.indexOf("function advRecoverTick115"), s.indexOf("function advRecoverCheck"));
  assert.ok((tick.match(/syncAdvHudHp147\(\)/g) || []).length >= 5, "tick分支同步次數");
  const begin = s.slice(s.indexOf("function advRecoverBegin115"), s.indexOf("let recoverDoneMsgUntil115"));
  assert.ok((begin.match(/syncAdvHudHp147\(\)/g) || []).length >= 2, "begin同步次數");
  assert.match(read("index.html"), />v148<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-148-joy-camera-freeze/);
});
