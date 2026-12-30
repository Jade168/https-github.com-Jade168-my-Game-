import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { recruitPay143, recruitLabel143, autoDeliverPlan110 } from "../js/defense/adventure101.js";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("v143招攬先扣負重唔夠先扣材料", () => {
  // 新玩家首獵：materials=0、負重40/40，舊版招唔到，v143扣負重8
  assert.deepEqual(recruitPay143(40, 0), { ok:true, cost:8, fromCarry:8, fromMaterials:0, short:0, carry:32, materials:0, total:40 });
  const mix = recruitPay143(5, 10);
  assert.equal(mix.ok, true); assert.equal(mix.fromCarry, 5); assert.equal(mix.fromMaterials, 3);
  assert.equal(mix.carry, 0); assert.equal(mix.materials, 7);
  const short = recruitPay143(3, 2);
  assert.equal(short.ok, false); assert.equal(short.short, 3); assert.equal(short.total, 5);
  assert.equal(recruitLabel143(40, 0), "🍖招攬-8🎒");
  assert.equal(recruitLabel143(0, 9), "🍖招攬-8材料");
});

test("v143扣負重唔繞120池唔郁pending", () => {
  // 扣負重後交貨：granted只會少唔會多，池房間封頂照舊，pending唔受招攬影響
  const pay = recruitPay143(40, 0);
  const plan = autoDeliverPlan110(pay.carry, 40, 0); // 今日池滿、倉庫滿
  assert.equal(plan.granted, 0); assert.equal(plan.pending, 40); assert.equal(plan.carry, 32);
  const plan2 = autoDeliverPlan110(pay.carry, 0, 10);
  assert.equal(plan2.granted, 10); assert.ok(plan2.granted <= 10);
});

test("v143人物已出現未觸發俾方向唔講等出現", () => {
  const s = read("js/defense/live94.js");
  assert.match(s, /if\(wild104\.mystery108\)\{ \/\/ v143人物已出現/);
  assert.match(s, /frameHint132\(wild104\.hero,wild104\.mystery108\.mesh/);
  assert.match(s, /recruitPay143\(st\.advCarry101,st\.materials\)/);
  assert.doesNotMatch(s, /st\.materials<8/);
  assert.match(s, /recruitLabel143\(st\.advCarry101,st\.materials\)/);
});

test("v143系統面板開時收浮掣", () => {
  const css = read("style.css");
  assert.match(css, /body:has\(#menuPanel:not\(\.hidden\)\) #btnHunt108/);
  assert.match(css, /body:has\(#menuPanel:not\(\.hidden\)\) #claimAll73/);
  assert.match(css, /body:has\(#menuPanel:not\(\.hidden\)\) #zoomBtns/);
});

test("v143山群推遠主角界收窄入唔到山體", () => {
  const s = read("js/defense/live94.js");
  assert.match(s, /pz=-68-Math\.abs\(t-0\.5\)\*16-rnd\(\)\*8/);
  assert.match(s, /hero\.position\.z=Math\.max\(-48/);
  assert.match(s, /hero\.position\.x=Math\.max\(-44,Math\.min\(44/);
  assert.doesNotMatch(s, /pz=-50-Math\.abs/);
});

test("v143版本sw", () => {
  assert.match(read("index.html"), />v148<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-148-joy-camera-freeze/);
});
