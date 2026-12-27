// v98 共用純邏輯:時間任務消耗制 + 材料單一池(城防/遠征/採集/射擊場合計120)
// 唔改AENO率/上限20,000,000,真AENO0。舊檔additive:缺key補現值唔追討,清洗唔刪進度。
export const TIMED_KEYS98 = ["built", "explored", "tide", "gen", "arena"];
const int0 = v => Math.max(0, Math.floor(+v) || 0);
// base缺key補「而家」計數(唔補0,否則舊檔一開就當做咗好多行動追討領獎);有key清洗做非負整數
export function cleanTimedBase98(base, counters) {
  const out = {};
  for (const k of TIMED_KEYS98)
    out[k] = base && typeof base === "object" && k in base ? int0(base[k]) : int0(counters?.[k]);
  return out;
}
// win只留三窗已知id,未知/假值清走
export function cleanTimedWin98(win) {
  const out = {};
  if (win && typeof win === "object")
    for (const id of ["am", "pm", "night"]) if (win[id]) out[id] = win[id];
  return out;
}
export function timedDelta98(counters, base) {
  let n = 0;
  for (const k of TIMED_KEYS98) n += Math.max(0, int0(counters?.[k]) - int0(base?.[k]));
  return n;
}
export const timedClaimed98 = win => Object.keys(cleanTimedWin98(win)).length;
// 消耗制:行動增量要大過已領窗數,一個行動只開一窗
export const timedCanClaim98 = (counters, base, win) =>
  timedDelta98(counters, base) > timedClaimed98(win);

// 材料池清洗:earnedToday封頂120,txIds只留字串
export function cleanEco98(eco, fallbackDay) {
  const e = eco && typeof eco === "object" ? eco : {};
  return {
    dayKey: typeof e.dayKey === "string" && e.dayKey ? e.dayKey : String(fallbackDay || ""),
    earnedToday: Math.min(120, int0(e.earnedToday)),
    assistantToday: Math.min(20, int0(e.assistantToday)),
    txIds: Array.isArray(e.txIds) ? e.txIds.filter(x => typeof x === "string").slice(-500) : [],
  };
}
// rollDay+20h守衛:日界向前但距上次重置<20h唔重置(防撥鐘切日刷),回撥唔退
export function rollEco98(eco, candidateDay, now, lastResetAt) {
  const e = cleanEco98(eco, candidateDay);
  if (String(candidateDay) > e.dayKey && now - (int0(lastResetAt) || 0) >= 20 * 3600000)
    return { eco: { dayKey: String(candidateDay), earnedToday: 0, assistantToday: 0, txIds: [] },
             lastResetAt: now, rolled: true };
  return { eco: e, lastResetAt: int0(lastResetAt), rolled: false };
}
// 舊檔遷移:射擊場舊got同日併入共用池封頂120,mergedDay記低防重複合併
export function mergeArena98(eco, arenaDay, arenaGot, mergedDay) {
  const e = cleanEco98(eco, arenaDay);
  if (!arenaDay || mergedDay === arenaDay) return { eco: e, mergedDay, merged: 0, pending: null };
  if (arenaDay < e.dayKey) return { eco: e, mergedDay: arenaDay, merged: 0, pending: null }; // 舊日got唔入今日池
  if (arenaDay > e.dayKey) // 池日界未追上,先掛起唔好唔見,追上先併
    return { eco: e, mergedDay, merged: 0, pending: { day: arenaDay, got: int0(arenaGot) } };
  const merged = Math.min(int0(arenaGot), 120 - e.earnedToday);
  return { eco: { ...e, earnedToday: e.earnedToday + merged }, mergedDay: arenaDay, merged, pending: null };
}

// v98 BYOK AI建議解析:只抽type/dir/target,其他欄位(改存檔/AENO等)一律剝走;再經validateOrders先執行
export function parseAiOrders98(text, txPrefix="byok") {
  if (typeof text !== "string") return null;
  const m = text.match(/\{[\s\S]*\}/); if (!m) return null;
  let obj; try { obj = JSON.parse(m[0]); } catch { return null; }
  if (!obj || !Array.isArray(obj.orders)) return null;
  return obj.orders.slice(0, 12).map((o, i) => {
    const out = { type: o?.type, dir: o?.dir, txId: `${txPrefix}-${Date.now()}-${i}` };
    if (o?.target !== undefined) out.target = o.target;
    return out;
  });
}
