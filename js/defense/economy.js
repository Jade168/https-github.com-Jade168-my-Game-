// 純邏輯經濟:數字表凍結。持久化:呼叫方將 state 存入存檔 additive 欄 defenseEco;
// reload 後傳返同一 state,transaction/每日預算先防到重放(純邏輯本身唔存檔,唔冒認)。
export const ECO = Object.freeze({
  dailyMaterialCap: 120,       // 所有來源共用
  expeditionEntryFood: 10,
  minProgressPct: 30,          // 未達:保留0;達標輸/撤退:保留70%
  retainPct: 70,
  assistantDailyCap: 20,       // 普通礦,入共用池
  socketFee: 15, unsocketFee: 10,
  budgetMultiplierCap: 1.35,   // 鑲嵌+克制+共鳴乘算封頂
  counterBonus: 1.15, counterPenalty: 0.9,
});
export function newEcoState(dayKey){ return { dayKey:String(dayKey), earnedToday:0, assistantToday:0, txIds:[] }; }
// dayKey 由呼叫方用現有每日鍵(UTC+20h窗)傳入;改鐘回撥:dayKey變細唔重置
export function rollDay(state, dayKey){
  if (String(dayKey) > state.dayKey) return newEcoState(dayKey);
  return state;
}
export function grantMaterials(state, txId, amount, source="expedition"){
  if (typeof txId!=="string"||!txId) throw new TypeError("txId required");
  if (!Number.isInteger(amount)||amount<0) throw new RangeError("amount integer>=0");
  if (state.txIds.includes(txId)) return { state, granted:0, duplicate:true };
  let cap = ECO.dailyMaterialCap - state.earnedToday;
  if (source==="assistant") cap = Math.min(cap, ECO.assistantDailyCap - state.assistantToday);
  const granted = Math.max(0, Math.min(amount, cap));
  const next = { ...state, earnedToday: state.earnedToday+granted,
    assistantToday: state.assistantToday + (source==="assistant"?granted:0),
    txIds:[...state.txIds, txId].slice(-500) };
  return { state:next, granted, duplicate:false };
}
// 遠征結算:入場已扣糧(呼叫方扣,呢度驗),即入即退progress<30保留0
export function expeditionLoot(rawLoot, progressPct, won){
  if (!Number.isInteger(rawLoot)||rawLoot<0) throw new RangeError("rawLoot");
  if (progressPct < ECO.minProgressPct) return 0;
  return won ? rawLoot : Math.floor(rawLoot * ECO.retainPct / 100);
}
export function socketMultiplier(parts){ // parts: [鑲嵌,克制,共鳴...] 乘算封頂
  let m=1; for (const x of parts){ if(!Number.isFinite(x)||x<0) throw new RangeError("multiplier"); m*=x; }
  return Math.min(ECO.budgetMultiplierCap, Math.round(m*1000)/1000);
}
