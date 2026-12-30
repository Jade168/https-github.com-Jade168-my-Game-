import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HUNT109, HUNT137, nearestRoam137, stage3Staging137, chaseStep137, questAdvance123 } from "../js/world/wild.js";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const hero = { x: -6, z: -38 }; // res3附近,低等級玩家採完第三份資源嗰刻
const roam = (x, z, mesh = true) => ({ kind: "land", x, z, mesh });

test("v137 staging:深處遠獸搬到左前方鏡頭內,唔貼身唔即觸發", () => {
  const far = roam(0, -33), plan = stage3Staging137(hero, [far, roam(8, -26)]);
  assert.equal(plan.roam, far); // 最近嗰隻,唔額外刷獸
  assert.equal(plan.move, true);
  assert.deepEqual([plan.x, plan.z], [hero.x - 3, hero.z - 9]);
  const d = Math.hypot(plan.x - hero.x, plan.z - hero.z);
  assert.ok(d > HUNT109.triggerR && d < HUNT109.noticeR, `staging距離${d}要喺觸發同察覺之間`);
});

test("v137 staging:身後南面獸要搬,北面近處唔搬", () => {
  assert.equal(stage3Staging137(hero, [roam(hero.x, hero.z + 5)]).move, true);
  assert.equal(stage3Staging137(hero, [roam(hero.x + 8.7, hero.z - 2.5)]).move, true); // 東面鏡頭外近獸都要搬
  assert.equal(stage3Staging137(hero, [roam(hero.x - 8.7, hero.z - 2.5)]).move, true);
  const near = stage3Staging137(hero, [roam(hero.x - 2, hero.z - 8)]);
  assert.equal(near.move, false);
  assert.deepEqual([near.x, near.z], [hero.x - 2, hero.z - 8]);
});

test("v137引導:最近有mesh獸先係目標,冇mesh/冇獸回null唔假指", () => {
  assert.equal(nearestRoam137(hero, [roam(hero.x, hero.z - 3, null), roam(hero.x, hero.z - 20)]).z, hero.z - 20);
  assert.equal(nearestRoam137(hero, []), null);
  assert.equal(stage3Staging137(hero, []), null);
});

test("v137追速:staging後企定唔行,安全期後1秒內入觸發圈", () => {
  assert.ok(HUNT137.chaseSpeed >= 2.2 && HUNT137.chaseSpeed <= 3.0);
  let r = { x: hero.x + HUNT137.dx, z: hero.z + HUNT137.dz }, t = 0;
  while (Math.hypot(r.x - hero.x, r.z - hero.z) >= HUNT109.triggerR && t < 5) {
    const s = chaseStep137(r, hero, 1 / 60); r = { x: s.x, z: s.z }; t += 1 / 60;
  }
  assert.ok(t < 1, `入觸發圈用咗${t}秒`);
  assert.equal(HUNT109.noticeR, 12); assert.equal(HUNT109.triggerR, 8); // 察覺/觸發圈不變
});

test("v137接線:stage2採滿先入stage3,獸王唔出場先staging,追速用真helper", () => {
  assert.equal(questAdvance123({ stage: 2, res: 2 }, "res").stage, 3);
  const s = read("js/defense/live94.js");
  assert.match(s, /stage===3 && !spawnBeastKing134\(\)\) stageGuardian137\(\)/);
  assert.match(s, /r137\.mesh\.position\.set\(r137\.x/);
  assert.match(s, /huntSafeUntil109=Date\.now\(\)\+HUNT137\.safeMs/);
  assert.match(s, /chaseStep137\(r,hero\.position,dt\)/);
  assert.doesNotMatch(s, /\*1\.6\*dt/);
});

test("v137版本", () => {
  assert.match(read("index.html"), />v148<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-148-joy-camera-freeze/);
});
