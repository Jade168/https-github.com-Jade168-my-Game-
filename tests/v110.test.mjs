import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { autoDeliverPlan110, WAREHOUSE_CAP110 } from "../js/defense/adventure101.js";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("v110 full carry auto-deliver: Peter case carry40 pool120/120 unloads to warehouse, backpack empty",()=>{
  const r=autoDeliverPlan110(40,0,0); // 負重40/40 + 今日池滿
  assert.equal(r.granted,0); assert.equal(r.carry,0); assert.equal(r.pending,40); assert.equal(r.movedToWarehouse,40);
  const r2=autoDeliverPlan110(40,0,100); // 池有位即入材料
  assert.equal(r2.granted,40); assert.equal(r2.carry,0); assert.equal(r2.pending,0);
  const r3=autoDeliverPlan110(40,40,30); // 倉庫待交FIFO先入池,再卸背包補位
  assert.equal(r3.granted,30); assert.equal(r3.grantedFromPending,30); assert.equal(r3.carry,10); assert.equal(r3.pending,WAREHOUSE_CAP110);
  const r4=autoDeliverPlan110(0,40,120); // 明日開面板倉庫待交自動入池
  assert.equal(r4.granted,40); assert.equal(r4.pending,0);
  const r5=autoDeliverPlan110(40,40,0); // 池+倉庫都滿:唔消失唔繞過120池
  assert.equal(r5.granted,0); assert.equal(r5.carry,40); assert.equal(r5.pending,40);
  assert.equal(autoDeliverPlan110(-5,undefined,NaN).carry,0);
  const s=read("js/defense/live94.js");
  assert.match(s,/autoDeliver110\("hunt110"\)/); // 撳狩獵即自動交貨
  assert.match(s,/autoDeliver110\("wild110"\)/); // 遠征地圖出發前
  assert.match(s,/autoDeliver110\("adv110"\)/); // 近郊出發前
  assert.match(s,/flushPending110\(\)/); // 開面板倉庫待交自動入池
  assert.doesNotMatch(s,/負重滿，先交貨先再去野外狩獵/); // 入口唔再跳出卡死
  assert.doesNotMatch(s,/負重滿，先返城交貨/);
  assert.match(read("index.html"),/>v148</);
  assert.match(read("sw.js"),/aeno-v3-148-joy-camera-freeze/);
});
