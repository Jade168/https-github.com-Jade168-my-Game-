import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHAT134, chatDue134, pickChat134, BEAST_KING134, beastKingStage134, beastKingEligible134, beastKingStats134, kingRewardSplit134 } from "../js/defense/adventure101.js";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const s = read("js/defense/live94.js");
test("v134槍五處共用builder槍口向前", () => {
  assert.match(s, /function gun134\(scale134=1\)/);
  assert.equal((s.match(/gun134\(/g) || []).length, 5); // v149助手共用buildHelper3D149內置槍,五處
  assert.doesNotMatch(s, /BoxGeometry\(0\.85,0\.09,0\.09\)/);
  assert.doesNotMatch(s, /BoxGeometry\(0\.7,0\.08,0\.08\)/);
  assert.doesNotMatch(s, /BoxGeometry\(0\.75,0\.08,0\.08\)/);
  assert.match(s, /muzzleFlash134/);
  assert.match(s, /tracer134\(wild104\.scene/);
  assert.match(s, /gzBase-\(pose\.type==="recoil"\?0\.2\*k:0\)/); // v141槍貼身recoil
});
test("v134對白加密未見優先冷卻戰鬥停閒聊", () => {
  assert.equal(CHAT134.gatherChance, 0.25);
  assert.equal(chatDue134(20000, 0, false, false), true);
  assert.equal(chatDue134(5000, 0, false, false), false);
  assert.equal(chatDue134(20000, 0, true, false), false);
  assert.equal(chatDue134(20000, 0, false, true), false);
  assert.deepEqual(pickChat134(["a", "b", "c"], [0], 0), { text:"b", index:1, reset:false });
  assert.deepEqual(pickChat134(["a", "b"], [0, 1], 0.9), { text:"b", index:1, reset:true });
  assert.match(s, /maybeChat134\("gather"\)/);
  assert.match(s, /maybeChat134\("ambient"\)/);
  assert.match(s, /function clearChat134\(\)/);
  assert.match(s, /CHAT_LINES134/);
});
test("v134獸王階段旗分開舊檔只補播一次", () => {
  assert.equal(beastKingStage134(5, {}), null);
  assert.equal(beastKingStage134(6, {}), "lv6");
  assert.equal(beastKingStage134(10, { seen6:true }), "lv10");
  assert.equal(beastKingStage134(15, {}), "summary");
  assert.equal(beastKingStage134(20, { summarySeen:true }), null);
  assert.equal(beastKingStage134(20, { defeated:true }), null);
  assert.equal(beastKingEligible134(15, "forest", {}), true);
  assert.equal(beastKingEligible134(15, "sea", {}), false);
  assert.equal(beastKingEligible134(14, "forest", {}), false);
  assert.equal(beastKingEligible134(15, "forest", { defeated:true }), false);
  assert.match(s, /spawnBeastKing134\(\)/);
  assert.match(s, /st\.beastKing134\.defeated=true/);
  assert.match(s, /enraged134/);
});
test("v134獸王數值同獎勵溢出唔消失", () => {
  const stats = beastKingStats134(15, 3);
  assert.equal(stats.hp, 166);
  assert.equal(stats.dmg, 9);
  assert.equal(BEAST_KING134.scale, 1.7);
  assert.deepEqual(kingRewardSplit134(12, 35, 38), { toCarry:5, toPending:2, lost:5 });
  assert.deepEqual(kingRewardSplit134(12, 0, 0), { toCarry:12, toPending:0, lost:0 });
  assert.doesNotMatch(s, /quaternius/i);
});
test("v134註解唔藏程式碼", () => {
  for (const line of s.split("\n")) {
    if (line.includes("// v134")) assert.doesNotMatch(line, /\/\/ v134[^"]*[;{}]/, line);
  }
});
test("v134版本", () => {
  assert.match(read("index.html"), />v149<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-149-hint-cards/);
});
