// js/workers.js — v45-live2d-blackhole-workers 工人分配純邏輯
// 大綱第12條：房屋提供人口上限，工人自動分配（伐木/採石採礦/農作/建築施工），玩家可調。
// 純函數，唔掂 DOM/存檔；core34 import 佢。總數守恆：分配總和永遠 ≤ 工人上限，餘下係待命。
export const JOBS = [
  ["wood", "伐木", "🪵"], ["stone", "採石", "🪨"], ["iron", "採礦", "⛏️"],
  ["food", "農作", "🌾"], ["gold", "市集稅收", "🪙"], ["build", "建築施工", "🏗️"],
  ["guard", "保安巡邏", "🛡️"], ["smith", "兵工鍛造", "⚒️"]
];
export const defaultAlloc = () => ({ wood: 1, stone: 1, iron: 0, food: 1, gold: 0, build: 1, guard: 0, smith: 0 });

export function sanitizeAlloc(raw, workers) {
  const cap = Math.max(0, Math.floor(+workers) || 0);
  const out = {};
  let total = 0;
  for (const [k] of JOBS) {
    out[k] = raw && Number.isFinite(+raw[k]) ? Math.max(0, Math.floor(+raw[k])) : 0;
    total += out[k];
  }
  if (total > cap) { // 超額按比例縮，唔俾第一個工種食晒（舊檔/改檔防刷）
    let used = 0;
    for (const [k] of JOBS) { out[k] = Math.floor(out[k] * cap / total); used += out[k]; }
    for (const [k] of JOBS) { if (used >= cap) break; if (raw && +raw[k] > out[k]) { out[k]++; used++; } }
  }
  return out;
}
export const allocUsed = a => JOBS.reduce((s, [k]) => s + (a[k] || 0), 0);
export const allocIdle = (a, workers) => Math.max(0, workers - allocUsed(a));

// 調一個工種 ±1：加要仲有待命工人，減唔可以低過 0；回傳新分配（唔改原物件）
export function adjustAlloc(a, workers, job, delta) {
  const next = sanitizeAlloc(a, workers);
  if (!JOBS.some(([k]) => k === job)) return next;
  if (delta > 0 && allocIdle(next, workers) > 0) next[job]++;
  if (delta < 0 && next[job] > 0) next[job]--;
  return next;
}
// 自動分配：按比例鋪滿（伐木/採石/農作優先，之後建築/稅收/採礦），玩家撳掣先用，唔覆寫手動
export function autoAlloc(workers) {
  const order = ["wood", "food", "stone", "build", "guard", "wood", "gold", "iron", "food", "smith", "stone", "build"];
  const out = sanitizeAlloc({}, workers);
  for (let i = 0; i < workers; i++) out[order[i % order.length]]++;
  return out;
}
// 每個工人直接採集/產出（每現實分鐘，唔乘時間流速）；建築工人加速研究同助手收集
export const GATHER = { wood: 2, stone: 1.6, iron: 0.8, food: 2, gold: 1 };
export const buildSpeedMul = a => 1 + Math.min(0.5, (a.build || 0) * 0.06);
