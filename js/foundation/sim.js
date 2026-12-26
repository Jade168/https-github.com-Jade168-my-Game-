// js/foundation/sim.js — pure sim 固定 tick（死碼，flag 預設關，唔入主迴圈）
// 純函數：唔 import DOM/THREE，唔用 Date/Math.random，唔改輸入 state（回新 state）。
// 固定 10Hz tick、整數座標/傷害：同種子+同輸入序列喺任何裝置逐 tick 一致，可重放驗證。
import { rngInt } from "./rng.js";

export const SIM_TICK_HZ = 10;
export const SIM_TICK_MS = 1000 / SIM_TICK_HZ;
export const ATTACK_COOLDOWN_TICKS = 10; // 語意凍結:攻擊後隔10 tick冷卻,第11 tick再攻(向量凍結,唔靜默改)

// 由經過毫秒換 tick 數，封頂防離線/卡頓一次過爆跑（封頂值由呼叫方定，預設 100 tick=10 秒）
export function ticksForElapsed(elapsedMs, capTicks = 100) {
  if (!Number.isFinite(elapsedMs) || elapsedMs <= 0) return 0;
  return Math.min(Math.floor(elapsedMs / SIM_TICK_MS), Math.max(0, Math.trunc(capTicks)));
}

// entity: {id, team, x, y, hp, maxHp, atk, range, cooldown} 全部整數
export function createSimState(seed, entities) {
  if (!Number.isFinite(seed)) throw new TypeError("seed must be finite");
  if (!Array.isArray(entities)) throw new TypeError("entities must be array");
  const ids = new Set();
  for (const e of entities) {
    if (!e || typeof e.id !== "string" || !e.id) throw new TypeError("entity id must be non-empty string");
    if (ids.has(e.id)) throw new RangeError(`duplicate entity id ${e.id}`);
    ids.add(e.id);
    for (const k of ["team","x","y","hp","atk","range"]) if (!Number.isFinite(e[k])) throw new TypeError(`entity ${e.id} ${k} must be finite`);
    if (e.hp < 0 || e.atk < 0 || e.range < 0) throw new RangeError(`entity ${e.id} negative stat`);
  }
  return { seed: Math.trunc(seed), tick: 0,
    entities: entities.map(e => ({ cooldown: 0, ...e, hp: Math.trunc(e.hp),
      x: Math.trunc(e.x), y: Math.trunc(e.y), atk: Math.trunc(e.atk), range: Math.trunc(e.range) })) };
}

// 一 tick：每個存活 entity 攻擊範圍內最近敵人（曼哈頓距離，平手揀 id 細者，確定性），
// 傷害 = atk + rngInt(0..atk/4) 整數；同 tick 傷害先收集後一次過扣，唔受迭代次序影響。
export function stepSim(state) {
  const tick = state.tick + 1;
  const ents = state.entities.map(e => ({ ...e }));
  const dmg = new Map();
  for (const e of ents) {
    if (e.hp <= 0) continue;
    if (e.cooldown > 0) { e.cooldown -= 1; continue; }
    let target = null, best = Infinity;
    for (const o of ents) {
      if (o.hp <= 0 || o.team === e.team) continue;
      const d = Math.abs(o.x - e.x) + Math.abs(o.y - e.y);
      if (d <= e.range && (d < best || (d === best && String(o.id) < String(target.id)))) {
        target = o; best = d;
      }
    }
    if (!target) continue;
    const spread = Math.max(0, Math.floor(e.atk / 4));
    const hit = e.atk + rngInt(state.seed, "sim-dmg", e.id, tick, 0, spread);
    dmg.set(target.id, (dmg.get(target.id) || 0) + hit);
    e.cooldown = ATTACK_COOLDOWN_TICKS;
  }
  for (const e of ents) if (dmg.has(e.id)) e.hp = Math.max(0, e.hp - dmg.get(e.id));
  return { seed: state.seed, tick, entities: ents };
}

export function runSim(state, ticks) {
  let s = state;
  for (let i = 0; i < Math.max(0, Math.trunc(ticks)); i++) s = stepSim(s);
  return s;
}
