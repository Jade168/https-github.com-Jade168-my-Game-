// tests/foundation.test.mjs — 地基死碼確定性測試（node --test tests/foundation.test.mjs）
// 向量凍結：改 RNG/基因算法令向量變 = 必須升 rngVersion/genomeVersion，唔准靜默改。
import { test } from "node:test";
import assert from "node:assert/strict";
import { FOUNDATION_FLAGS } from "../js/foundation/flags.js";
import { RNG_VERSION, rngU32, rngInt, rngFloat } from "../js/foundation/rng.js";
import { createSimState, stepSim, runSim, ticksForElapsed } from "../js/foundation/sim.js";
import { GENOME_VERSION, GENOME_DOMAINS, BUDGET_CAP, createGenome, decodeGenome,
  mutateGenome, recombineGenome, genomeDelta, applyGenomeDelta, validateGenome } from "../js/foundation/genome.js";
import { validateSave, validateCoreSave, migrationDryRun } from "../js/foundation/save-validator.js";

test("flags v94正式啟用全開", () => {
  assert.deepEqual({ ...FOUNDATION_FLAGS },
    { counterRng: true, pureSim: true, genomeEngine: true, saveValidator: true });
});

test("RNG 確定性向量 rngVersion=1", () => {
  assert.equal(RNG_VERSION, 1);
  assert.deepEqual([0, 1, 2, 3].map(t => rngU32(12345, "sim-dmg", "wolf-1", t)),
    [1667339390, 1008378951, 847034058, 3930628379]);
  assert.equal(rngU32(0, "", 0, 0), 2192480346);
  assert.equal(rngInt(999, "loot", "ore-7", 42, 1, 6), 5);
  // 分流：唔同 stream/entity/tick 唔同值；同輸入重覆呼叫同值（唔靠次序）
  assert.notEqual(rngU32(1, "a", "e", 0), rngU32(1, "b", "e", 0));
  assert.equal(rngU32(7, "x", "y", 9), rngU32(7, "x", "y", 9));
  for (let t = 0; t < 1000; t++) { const f = rngFloat(3, "s", "e", t); assert.ok(f >= 0 && f < 1); }
});

test("pure sim 固定 tick 向量 + 唔改輸入", () => {
  const st = createSimState(42, [
    { id: "a", team: 0, x: 0, y: 0, hp: 100, maxHp: 100, atk: 10, range: 2 },
    { id: "b", team: 1, x: 1, y: 0, hp: 100, maxHp: 100, atk: 8, range: 2 }]);
  const before = JSON.stringify(st);
  const end = runSim(st, 100);
  assert.equal(JSON.stringify(st), before); // pure：輸入唔變
  assert.equal(end.tick, 100);
  assert.deepEqual(end.entities.map(e => [e.id, e.hp]), [["a", 7], ["b", 0]]);
  assert.deepEqual(runSim(st, 100), end); // 重放一致
  assert.equal(stepSim(st).tick, 1);
  assert.equal(ticksForElapsed(1000), 10);
  assert.equal(ticksForElapsed(999999), 100); // 封頂
  assert.equal(ticksForElapsed(-5), 0);
});

test("基因組向量 128/256/1024 + 五域解碼 + budget 封頂", () => {
  assert.equal(GENOME_VERSION, 1);
  const g = createGenome(777, "animal-1", 256);
  assert.equal(g.hex, "950ba00fd6c3323ed34d92f45c0dfc8668f7e82015496f7b0a686ba836a14838");
  assert.equal(createGenome(1, "x", 128).hex.length, 32);
  assert.equal(createGenome(1, "x", 1024).hex.length, 256); // 1024位=128B
  assert.throws(() => createGenome(1, "x", 64), RangeError); // 64位太少唔支援
  assert.equal(decodeGenome("animal", g).power, 57.09);
  assert.equal(decodeGenome("ore", createGenome(777, "ore-1", 128)).power, 82.01);
  for (const d of GENOME_DOMAINS) {
    const dec = decodeGenome(d, g);
    assert.ok(dec.power <= BUDGET_CAP && dec.cost >= 0 && dec.cost <= 1);
    assert.ok(Object.values(dec.traits).every(v => v >= 0 && v <= 1));
  }
  // Monte Carlo：2000 基因組 × 五域，power 永不超封頂
  for (let i = 0; i < 2000; i++) {
    const gg = createGenome(i * 31 + 7, `e-${i}`, [128, 256, 1024][i % 3]);
    for (const d of GENOME_DOMAINS) assert.ok(decodeGenome(d, gg).power <= BUDGET_CAP);
  }
  assert.deepEqual(validateGenome(g), []);
  assert.ok(validateGenome({ bits: 256, hex: "zz", genomeVersion: 1 }).length > 0);
});

test("突變/重組/delta 確定性同往返無損", () => {
  const g = createGenome(777, "animal-1", 256);
  const m = mutateGenome(g, 777, "animal-1", 1, 0.05);
  assert.equal(m.flips, 17);
  assert.equal(m.genome.hex.slice(0, 32), "950ba00fd6c3707ed34d92f55c1dfc86");
  assert.deepEqual(mutateGenome(g, 777, "animal-1", 1, 0.05), m); // 重放一致
  assert.equal(mutateGenome(g, 1, "e", 1, 0).flips, 0);
  const child = recombineGenome(g, createGenome(888, "animal-2", 256), 5, "kid", 1);
  assert.deepEqual(validateGenome(child), []);
  assert.deepEqual(recombineGenome(g, createGenome(888, "animal-2", 256), 5, "kid", 1), child);
  const diff = genomeDelta(g, m.genome);
  assert.equal(diff.length, m.flips);
  assert.deepEqual(applyGenomeDelta(g, diff), m.genome); // delta 往返無損
});

test("舊存檔 roundtrip + validator + dry-run 唔改原檔", () => {
  // 舊檔 fixture：跟 v91 state.js schema2 形狀（含未知欄，證明保留唔刪）
  const oldSave = { schemaVersion: 2, player: "Peter", testPts: 1234, aeno: 0, civ: 5,
    planetId: "p1", boundPlanet: "p1", unlocked: ["p1"], lastTick: 1766790000000,
    lastSettledAt: 1766790000000, settlementId: 9, _rev: 42, unknownFutureField: { keep: true } };
  assert.deepEqual(JSON.parse(JSON.stringify(oldSave)), oldSave); // roundtrip 無損
  assert.equal(validateSave(oldSave).ok, true);
  const snapshot = JSON.stringify(oldSave);
  const dry = migrationDryRun(oldSave);
  assert.equal(dry.ok, true);
  assert.equal(JSON.stringify(oldSave), snapshot); // dry-run 零寫入原物件
  assert.equal(dry.preview.schemaVersion, 2); // additive，schema 唔升
  assert.deepEqual(dry.preview.unknownFutureField, { keep: true });
  assert.deepEqual(dry.preview.foundation.flags, { ...FOUNDATION_FLAGS });
  assert.equal(dry.preview.foundation.rngVersion, RNG_VERSION);
  const dry2 = migrationDryRun(dry.preview); // 冪等
  assert.deepEqual(dry2.preview, dry.preview);
  // 未來版存檔拒絕降版遷移；壞型別拒絕
  assert.equal(validateSave({ schemaVersion: 99 }).ok, false);
  assert.equal(migrationDryRun({ schemaVersion: 99 }).ok, false);
  assert.equal(validateSave({ schemaVersion: 2, testPts: "x" }).ok, false);
  assert.ok(validateSave({ schemaVersion: 2, aeno: 5 }).warnings.length > 0); // 真AENO唔准郁，只警告
  assert.equal(validateCoreSave({ lv: 3, built: {}, placed: [] }).ok, true);
  assert.equal(validateCoreSave({ placed: "x" }).ok, false);
});
