// v104 W1隨機野外生成器測試：確定性、防重擲、分佈、礦級隨距離升
import test from "node:test";
import assert from "node:assert/strict";
import { wildNodes104, wildAction104, oreGrade104, wildStats104, wildSupply104, WILD_NODE_COUNT104 } from "../js/world/wild.js";

test("v104 同種子同節點（確定性）", () => {
  const a = wildNodes104("planet-1", "2026-12-27", 42);
  const b = wildNodes104("planet-1", "2026-12-27", 42);
  assert.deepEqual(a, b);
  assert.equal(a.length, WILD_NODE_COUNT104);
});
test("v104 換時段/日期節點唔同（真隨機刷新）", () => {
  const a = wildNodes104("planet-1", "2026-12-27", 42);
  const b = wildNodes104("planet-1", "2026-12-27", 43);
  const c = wildNodes104("planet-1", "2026-12-28", 42);
  assert.notDeepEqual(a.map(n => n.seed), b.map(n => n.seed));
  assert.notDeepEqual(a.map(n => n.seed), c.map(n => n.seed));
});
test("v104 節點欄位齊：地形/距離1-5/補給/路程/風險/事件", () => {
  for (const n of wildNodes104("p", "2026-12-27", 7)) {
    assert.ok(n.terrain && n.label && n.res);
    assert.ok(n.tier >= 1 && n.tier <= 5);
    assert.equal(n.supplyCost,[1,2,2,3,4][n.tier-1]); // v120壓平
    assert.ok(n.travelSec >= 3 && n.risk > 0 && n.risk <= 0.85);
    assert.ok(n.dist >= 100, "遠征節點唔喺家附近");
  }
});
test("v104 行動結果確定性：重載唔可以重擲", () => {
  const n = wildNodes104("p", "2026-12-27", 7)[0];
  assert.deepEqual(wildAction104(n, 3), wildAction104(n, 3));
  assert.notDeepEqual(wildAction104(n, 3), wildAction104(n, 4));
});
test("v104 模擬1000+節點：地形齊、距離越遠高階礦越多", () => {
  const s = wildStats104("planet-1", "2026-12-27", 130); // 130批×8=1040節點
  assert.ok(s.total >= 1000);
  assert.ok(Object.keys(s.byTerrain).length >= 6, JSON.stringify(s.byTerrain));
  assert.ok(s.highOreRateByTier[5] > s.highOreRateByTier[1],
    `tier5 ${s.highOreRateByTier[5]} 應高過 tier1 ${s.highOreRateByTier[1]}`);
  console.log("v104 stats", JSON.stringify(s));
});
test("v104 礦級roll邊界", () => {
  const far = { tier: 5, terrain: "mountain" }, near = { tier: 1, terrain: "forest" };
  assert.equal(oreGrade104(near, 0), "common");
  assert.ok(["mystic", "heaven"].includes(oreGrade104(far, 0.999)));
});
test("v104 補給池跨日重置、舊檔補現值", () => {
  assert.equal(wildSupply104(null, "2026-12-27").n, 24); // v120池24
  assert.equal(wildSupply104({ day: "2026-12-26", n: 0 }, "2026-12-27").n, 24);
  assert.equal(wildSupply104({ day: "2026-12-27", n: 7, lastAt: Date.now() }, "2026-12-27").n, 7);
});
