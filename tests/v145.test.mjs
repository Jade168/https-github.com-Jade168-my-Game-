import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("v146獸潮到期只待命,唔自動入射擊小遊戲", () => {
  const s = read("js/core34.js");
  const check = s.slice(s.indexOf("function checkTideCycle()"), s.indexOf("function startTidePractice()"));
  assert.doesNotMatch(check, /startTide\(/);
  assert.doesNotMatch(s, /自動來襲，上城牆射擊/);
  assert.match(s, /id="tideDue145"/);
  assert.match(s, /獸潮已到 · 撳迎戰（唔撳唔會自動入）/);
  assert.match(s, /b\.onclick=\(\)=>\{ b\.style\.display="none"; startTide\(false\); \}/);
});

test("v146待命掣只喺主城顯示,其他小遊戲唔疊", () => {
  const s = read("js/core34.js");
  assert.match(s, /login\?\.classList\.contains\("hidden"\)/);
  assert.match(s, /arenaWrap63.*wildWrap104.*battlePrep112.*tideWrap/s);
  assert.match(s, /而家玩緊其他小遊戲，獸潮喺主城待命/);
});

test("v146版本sw", () => {
  assert.match(read("index.html"), />v146<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-146-undulating-tide3d/);
});
