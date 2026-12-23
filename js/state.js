// js/state.js — 遊戲狀態與存檔
import { PLANETS } from "./data.js";

const KEY = "aeno_v3_save";

export const SCHEMA_VERSION = 2;
export const state = {
  schemaVersion: SCHEMA_VERSION,
  player: "",
  testPts: 0, // 測試分（無價值，永不兌換真 AENO；真幣安全套最後）
  aeno: 0, // 舊欄位遷移用，載入後清零
  civ: 1,
  planetId: PLANETS[0].id,
  boundPlanet: null, // v46 註冊首次揀定鎖死；只有機器人去其他星
  unlocked: [PLANETS[0].id],
  lastTick: Date.now()
};

const num=(v,d=0)=>Number.isFinite(+v)?+v:d;
export function loadState() {
  if(sessionStorage.getItem("aeno_resetting")&&!localStorage.getItem(KEY)) sessionStorage.removeItem("aeno_resetting");
  let parsed=null;
  try { const raw=localStorage.getItem(KEY); if(raw) parsed=JSON.parse(raw); }
  catch { try{localStorage.setItem(KEY+"_corrupt_"+Date.now(),localStorage.getItem(KEY)||"");}catch{} parsed=null; }
  if(parsed&&+parsed.schemaVersion>SCHEMA_VERSION){ state.readOnly=true; Object.assign(state,parsed); return 0; } // 新版存檔唯讀，唔降版覆寫
  if(parsed&&typeof parsed==="object") Object.assign(state,parsed);
  // v39 統一存檔：舊假 AENO 一次過遷移做測試分，之後永不派真幣
  state.testPts=Math.max(0,num(state.testPts)+Math.max(0,num(state.aeno)));
  state.aeno=0;
  state.civ=Math.max(1,Math.min(99,Math.floor(num(state.civ,1))));
  if(!Array.isArray(state.unlocked)||!state.unlocked.length) state.unlocked=[PLANETS[0].id];
  if(!PLANETS.some(p=>p.id===state.planetId)) state.planetId=PLANETS[0].id;
  // v46 星球綁定遷移：舊檔以現星球為綁定星，唔刪 unlocked 功能（只限 ?test=1 測試切換）
  if(!PLANETS.some(p=>p.id===state.boundPlanet)) state.boundPlanet=state.player?state.planetId:null;
  if(state.boundPlanet && !new URLSearchParams(location.search).has("test")) state.planetId=state.boundPlanet;
  state.schemaVersion=SCHEMA_VERSION;
  // 離線冪等：以 lastSettledAt 為唯一結算點，先推進結算點並即時存檔，重載/多分頁唔重複領
  const now=Date.now();
  const from=num(state.lastSettledAt,num(state.lastTick,now));
  const rawElapsed=Math.max(0,now-from);
  const frozen=rawElapsed>14*24*3600*1000; // v46 離線>14日領土凍結：停產停更，回歸獎勵一次
  const elapsed=frozen?0:Math.min(rawElapsed,24*3600*1000);
  const gained=frozen?500*state.civ:(elapsed>60000?Math.floor((elapsed/1000)*0.02*state.civ):0);
  state.offlineFrozen=frozen; if(frozen) state.returnRewardAt=now;
  state.testPts+=gained;
  state.lastSettledAt=Math.max(from,now); state.lastTick=now;
  state.settlementId=(state.settlementId||0)+1;
  saveState();
  return gained;
}

export function saveState() {
  if(state.readOnly||sessionStorage.getItem("aeno_resetting")) return;
  state.lastTick = Date.now(); state.lastSettledAt = state.lastTick;
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 私密模式可能失敗 */ }
}

export function resetState() {
  sessionStorage.setItem("aeno_resetting","1"); state.readOnly=true;
  localStorage.removeItem(KEY);
  localStorage.removeItem("aeno_v3_core34"); // 統一重置，唔留半套舊進度
  location.reload();
}

export function addTestPts(n) {
  state.testPts = Math.max(0, (Number.isFinite(state.testPts)?state.testPts:0) + (Number.isFinite(n)?n:0));
}

export function currentPlanet() {
  return PLANETS.find(p => p.id === state.planetId) || PLANETS[0];
}

export function planetIndex() {
  return PLANETS.findIndex(p => p.id === state.planetId);
}

export function bindPlanet(id){ if(!state.boundPlanet&&PLANETS.some(p=>p.id===id)){state.boundPlanet=id;state.planetId=id;saveState();} return state.boundPlanet; }
export function unlockNext() { if(state.boundPlanet&&!new URLSearchParams(location.search).has("test")) return null; // 綁定後玩家唔跳星
  const i = planetIndex();
  const next = PLANETS[i + 1];
  if (next && !state.unlocked.includes(next.id)) {
    state.unlocked.push(next.id);
    return next;
  }
  return null;
}

// 文明升級門檻（每級需要 aeno * 遞增）
export function civThreshold(level) {
  return Math.floor(500 * Math.pow(1.7, level - 1));
}

export function tryLevelUp() {
  const cost=civThreshold(state.civ);
  if (state.testPts >= cost) {
    state.testPts -= cost; // 升級真扣分，唔可以同一筆分無限升
    state.civ += 1;
    return true;
  }
  return false;
}
