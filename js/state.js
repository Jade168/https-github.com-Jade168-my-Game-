// js/state.js — 遊戲狀態與存檔
import { PLANETS } from "./data.js";

const KEY = "aeno_v3_save";
// v55 ?test=1 鎖：只限本機開發（localhost/file），公開網站帶參數都唔開測試鉤子/跳星
export const TEST_MODE = ["localhost","127.0.0.1","::1",""].includes(location.hostname)
  && new URLSearchParams(location.search).has("test");
// v55 測試分每日總上限：所有來源（tick/餵食/掃描/離線/廣告/發音/聽歌/碎片/獸潮）共用同一池
export const TEST_PTS_DAILY_CAP = 300;

export const SCHEMA_VERSION = 2;
// v64 AENO 發行定案（Peter 2026-12-24 O/P段，2026-12-25批准入模擬帳；真發行/登入/母鑰最後成套）
// 個人率定額（第1期）：聽歌0.05/分鐘上限3、廣告0.25/支上限2.5、發音0.05/題上限2.5、碎片0.1/個上限2、做滿10/日。
// v79射擊場（Peter 2026-12-26定要有AENO、每日上限10太多，後台其他AI計算）：唔另開第五路，
// 計入碎片路（20%池）內部重分配——普通擊倒0.0015 AENO=150,000微諾、精英0.015、獸王0.075（v80實測調整，見報告），
// 射擊場每日上限1.0（約兩章），同碎片兌換合計唔過碎片路上限2.0，每日總上限仍10，唔超發。
// 配額定額：第1期10M→第2期5M→第3期2.5M…總量上限20M（上限唔係承諾派晒）。
// 減半只喺該期配額派完先觸發（唔係每4年日曆減半）；派唔完剩額排隊尾、嗰期延長，唔入下一期。
// 記帳最小單位「微諾」：1 AENO=100,000,000微諾，整數記帳唔四捨五入食玩家嗰份。
export const AENO_MICRO=100000000;
export const AENO_ISSUANCE = { totalCap: 20000000, eraPools: [10000000, 5000000, 2500000],
  routes: { song: 0.30, ad: 0.25, pron: 0.25, fragment: 0.20 },
  personalRates: { song:{perUnit:0.05,unit:"分鐘",dailyCap:3,maxUnits:60},
    ad:{perUnit:0.25,unit:"支",dailyCap:2.5,maxUnits:10},
    pron:{perUnit:0.05,unit:"題",dailyCap:2.5,maxUnits:50},
    fragment:{perUnit:0.1,unit:"個",dailyCap:2,maxUnits:20},
    arena:{perUnit:0.0015,unit:"擊倒單位",dailyCap:1,maxUnits:667,parentRoute:"fragment"} },
  dailyTotalCap: 10, nominalEraDays: 1461,
  HALVING_BASIS: "quota-exhausted-only-remainder-queues-at-tail" };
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
let _loaded=false, _offlineGain=0;
export function loadState() {
  if(_loaded) return _offlineGain; // v53 冪等：main/core34邊個先叫都只結算一次，併分唔會被覆寫
  if(sessionStorage.getItem("aeno_resetting")&&!localStorage.getItem(KEY)) sessionStorage.removeItem("aeno_resetting");
  let parsed=null;
  try { const raw=localStorage.getItem(KEY); if(raw) parsed=JSON.parse(raw); }
  catch { try{localStorage.setItem(KEY+"_corrupt_"+Date.now(),localStorage.getItem(KEY)||"");}catch{} parsed=null; }
  if(parsed&&+parsed.schemaVersion>SCHEMA_VERSION){ state.readOnly=true; Object.assign(state,parsed); _loaded=true; return 0; } // 新版存檔唯讀，唔降版覆寫
  if(parsed&&typeof parsed==="object") Object.assign(state,parsed);
  // v39 統一存檔：舊假 AENO 一次過遷移做測試分，之後永不派真幣
  state.testPts=Math.max(0,num(state.testPts)+Math.max(0,num(state.aeno)));
  state.aeno=0;
  state.civ=Math.max(1,Math.min(99,Math.floor(num(state.civ,1))));
  if(!Array.isArray(state.unlocked)||!state.unlocked.length) state.unlocked=[PLANETS[0].id];
  if(!PLANETS.some(p=>p.id===state.planetId)) state.planetId=PLANETS[0].id;
  // v46 星球綁定遷移：舊檔以現星球為綁定星，唔刪 unlocked 功能（只限 ?test=1 測試切換）
  if(!PLANETS.some(p=>p.id===state.boundPlanet)) state.boundPlanet=state.player?state.planetId:null;
  if(state.boundPlanet && !TEST_MODE) state.planetId=state.boundPlanet;
  state.schemaVersion=SCHEMA_VERSION;
  // 離線冪等：以 lastSettledAt 為唯一結算點，先推進結算點並即時存檔，重載/多分頁唔重複領
  const now=Date.now();
  const from=num(state.lastSettledAt,num(state.lastTick,now));
  const rawElapsed=Math.max(0,now-from);
  const frozen=rawElapsed>14*24*3600*1000; // v46 離線>14日領土凍結：停產停更，回歸獎勵一次
  const elapsed=frozen?0:Math.min(rawElapsed,24*3600*1000);
  const gainedRaw=frozen?500*state.civ:(elapsed>60000?Math.floor((elapsed/1000)*0.02*state.civ):0);
  state.offlineFrozen=frozen; if(frozen) state.returnRewardAt=now;
  state.lastSettledAt=Math.max(from,now); state.lastTick=Math.max(num(state.lastTick,now),now); // 結算點只進唔退，撥鐘返轉頭唔重領
  state.settlementId=(state.settlementId||0)+1;
  _loaded=true;
  _offlineGain=addTestPts(gainedRaw,"offline"); // v55 離線都入每日300總上限，唔再1728一筆過
  saveState();
  return _offlineGain;
}

export function saveState() {
  if(state.readOnly||sessionStorage.getItem("aeno_resetting")) return;
  const now=Date.now();
  state.lastTick = Math.max(num(state.lastTick,now),now);
  state.lastSettledAt = Math.max(num(state.lastSettledAt,now),now); // v53 只進唔退（統一core做法），撥鐘唔退結算點
  // v55 多分頁防覆寫：寫入前同已存版本對帳，防刷欄位（每日已賺/結算點/文明）只進唔退
  try { const raw=localStorage.getItem(KEY), stored=raw?JSON.parse(raw):null;
    if(stored&&typeof stored==="object"){
      if(num(stored._rev)>num(state._rev)){
        const sd=stored.testPtsDaily, md=state.testPtsDaily;
        if(sd&&md&&sd.day===md.day){ md.earned=Math.max(num(md.earned),num(sd.earned));
          md.bySource=md.bySource||{}; for(const k in (sd.bySource||{})) md.bySource[k]=Math.max(num(md.bySource[k]),num(sd.bySource[k])); }
        else if(sd&&(!md||String(sd.day)>String(md.day))) state.testPtsDaily=sd;
        state.testPts=Math.max(num(state.testPts),num(stored.testPts));
        state.civ=Math.max(num(state.civ,1),num(stored.civ,1));
        state.lastSettledAt=Math.max(state.lastSettledAt,num(stored.lastSettledAt));
        if(stored.aenoLedger&&state.aenoLedger) state.aenoLedger.totalIssued=Math.max(num(state.aenoLedger.totalIssued),num(stored.aenoLedger.totalIssued));
      }
      state._rev=Math.max(num(state._rev),num(stored._rev))+1;
    } else state._rev=num(state._rev)+1;
  } catch { state._rev=num(state._rev)+1; }
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* 私密模式可能失敗 */ }
}
// v55 多分頁同步：Web Lock 揀寫入領袖（攞唔到＝跟隨分頁），storage 事件即時採用較新版本，唔用舊上限覆寫
let _isLeader=false;
export const isSaveLeader=()=>_isLeader;
try{ if(navigator.locks&&navigator.locks.request)
  navigator.locks.request("aeno-v3-writer",{ifAvailable:true},async lock=>{
    _isLeader=!!lock; if(!lock) return;
    await new Promise(r=>addEventListener("pagehide",r,{once:true})); });
}catch{}
addEventListener("storage",e=>{ if(e.key!==KEY||!e.newValue||state.readOnly) return;
  try{ const incoming=JSON.parse(e.newValue);
    if(incoming&&num(incoming._rev)>num(state._rev)){ const keepRev=incoming._rev;
      Object.assign(state,incoming); state._rev=keepRev; state.aeno=0;
      const el=document.getElementById("statAeno"); if(el) el.textContent=Math.floor(state.testPts).toLocaleString();
      const cv=document.getElementById("statCiv"); if(cv) cv.textContent="Lv."+state.civ; }
  }catch{} });

export function resetState() {
  sessionStorage.setItem("aeno_resetting","1"); state.readOnly=true;
  localStorage.removeItem(KEY);
  localStorage.removeItem("aeno_v3_core34"); localStorage.removeItem("aeno_defense94"); localStorage.removeItem("aeno_byok98"); // v102統一重置連AI密鑰一齊清,共用裝置唔留憑證
  location.reload();
}

// v53 測試分單一真相唯一入口：改 state＋即時存檔＋更新頂欄，原子完成。
// core34 唔准再自己寫 localStorage（舊版被3秒tick沖走）。
// v64 AENO發行帳（模擬帳目，唔係真AENO餘額；真發行/母鑰/登入最後成套）
// 照Peter定案：個人率定額＋每路每日上限＋每日總上限10（第1期，之後每期減半）；
// 配額10M→5M→2.5M派完先減半入下一期，派唔完剩額排隊尾嗰期延長（唔入下一期、唔按日曆跳期）。
// 全服每日結算預算（第1期約6,845/日＝10M÷1461日）係伺服器多人超額按比例分配用，
// 單機模擬帳只計呢位玩家個人率，唔再用全服池做個人封頂（舊計法每樣入5已廢，舊紀錄保留標舊計法）。
export const AENO_ROUTE_NAMES={song:"聽歌",ad:"睇廣告",pron:"發音學習",fragment:"碎片",arena:"射擊場（碎片路）"};
const eraFactor=era=>Math.pow(2,Math.max(1,Math.floor(era)||1)-1);
export function aenoPersonalRate(route,era){ const r=AENO_ISSUANCE.personalRates[route];
 return r?{perUnit:r.perUnit/eraFactor(era),unit:r.unit,dailyCap:r.dailyCap/eraFactor(era),maxUnits:r.maxUnits,parentRoute:r.parentRoute||null}:null; }
export function aenoEraPool(era){ return AENO_ISSUANCE.totalCap/eraFactor(era)/2; } // 第1期10M、第2期5M…
export function aenoEraQuotaRemaining(L){ // 呢期配額剩幾多（派唔完排隊尾，唔消失唔入下期）
 const before=AENO_ISSUANCE.totalCap-aenoEraPool(L.era)*2; // 入呢期前累計上限（第1期0、第2期10M…）
 return Math.max(0,before+aenoEraPool(L.era)-(L.totalIssued||0)); }
function ensureLedger(){ if(!state.aenoLedger||typeof state.aenoLedger!=="object")
  state.aenoLedger={era:1,day:new Date().toISOString().slice(0,10),issuedToday:{song:0,ad:0,pron:0,fragment:0,arena:0},totalIssued:0,entries:[]};
 const L=state.aenoLedger; L.era=Math.max(1,Math.floor(+L.era)||1);
 L.issuedToday=L.issuedToday||{}; for(const k in AENO_ISSUANCE.personalRates) L.issuedToday[k]=Math.max(0,+L.issuedToday[k]||0);
 L.totalIssued=Math.max(0,+L.totalIssued||0); if(!Array.isArray(L.entries)) L.entries=[];
 // v64 舊紀錄保留唔刪：舊計法（每樣入5/全服池封頂）入帳標明，唔同新個人率撈埋計今日上限
 if(!L.schemeV64){ L.schemeV64=true; L.legacyTotal=L.totalIssued;
   for(const e of L.entries){ if(!e.scheme){ e.scheme="舊計法（每樣入5/全服池封頂）"; e.legacy=true; } }
   L.issuedToday={song:0,ad:0,pron:0,fragment:0,arena:0}; } // 今日個人率由零計，舊5唔食新上限
 const today=new Date().toISOString().slice(0,10), nowMs=Date.now();
 if(!Number.isFinite(+L.lastResetAt)) L.lastResetAt=L.day<today?nowMs-20*3600000:nowMs; // 舊檔遷移唔卡死隔日重置
 if(today>L.day&&nowMs-L.lastResetAt>=20*3600000){ L.day=today; L.issuedToday={song:0,ad:0,pron:0,fragment:0,arena:0}; L.lastResetAt=nowMs; } // 20小時滾動窗，撥鐘唔重置刷額度
 return L; }
// units＝做咗幾多單位（聽歌分鐘/廣告支/發音題/碎片個），入帳＝單位×個人率，受每路上限同每日總上限10封頂
export function issueSimAeno(route,units){ if(!_loaded) loadState(); const L=ensureLedger();
 const rate=aenoPersonalRate(route,L.era); const u=Math.max(0,+units||0);
 const dayIssuedBefore=Object.values(L.issuedToday).reduce((a,b)=>a+b,0);
 const dayCap=AENO_ISSUANCE.dailyTotalCap/eraFactor(L.era);
 let granted=0;
 if(rate&&u>0){ const wantMicro=Math.round(Math.min(u,rate.maxUnits)*rate.perUnit*AENO_MICRO);
   const fragRate=aenoPersonalRate("fragment",L.era);
   const sharedRoom=(route==="arena"||route==="fragment")?fragRate.dailyCap-(L.issuedToday.fragment||0)-(L.issuedToday.arena||0):Infinity; // v79射擊場入碎片池，合計唔過碎片路上限
   const roomMicro=Math.round(Math.min(rate.dailyCap-(L.issuedToday[route]||0),sharedRoom,dayCap-dayIssuedBefore,
     aenoEraQuotaRemaining(L),AENO_ISSUANCE.totalCap-L.totalIssued)*AENO_MICRO);
   granted=Math.max(0,Math.min(wantMicro,roomMicro))/AENO_MICRO; }
 L.issuedToday[route]=(L.issuedToday[route]||0)+granted; L.totalIssued+=granted;
 const dayIssued=Object.values(L.issuedToday).reduce((a,b)=>a+b,0);
 const entry={at:new Date().toISOString(),route,routeName:AENO_ROUTE_NAMES[route]||route,units:u,
   rate:rate?rate.perUnit:0,amount:granted,amountMicro:Math.round(granted*AENO_MICRO),parentRoute:rate?.parentRoute||null,era:L.era,scheme:route==="arena"?"射擊場微諾小數（v79，入碎片路）":"個人率定額（v64）",
   dayIssued,dayCap,dayRemaining:Math.max(0,dayCap-dayIssued),
   routeIssued:L.issuedToday[route],routeCap:rate?rate.dailyCap:0,
   eraPool:aenoEraPool(L.era),eraQuotaRemaining:aenoEraQuotaRemaining(L),
   totalIssued:L.totalIssued,totalCap:AENO_ISSUANCE.totalCap,simulated:true};
 L.entries.push(entry); if(L.entries.length>500) L.entries=L.entries.slice(-500);
 // 配額派完先減半入下一期；未派完就留喺呢期，剩額排隊尾嗰期延長
 if(aenoEraQuotaRemaining(L)<=0&&L.totalIssued<AENO_ISSUANCE.totalCap) L.era+=1;
 saveState(); return entry; }
// v98預覽同issueSimAeno同一公式(率/每路上限/碎片共享/日上限/配額/總上限20,000,000),唔入帳;HUD顯示同結算一致
export function previewSimAeno(route,units){ if(!_loaded) loadState(); const L=ensureLedger();
 const rate=aenoPersonalRate(route,L.era); const u=Math.max(0,+units||0); if(!rate||u<=0) return 0;
 const dayIssuedBefore=Object.values(L.issuedToday).reduce((a,b)=>a+b,0);
 const dayCap=AENO_ISSUANCE.dailyTotalCap/eraFactor(L.era);
 const wantMicro=Math.round(Math.min(u,rate.maxUnits)*rate.perUnit*AENO_MICRO);
 const fragRate=aenoPersonalRate("fragment",L.era);
 const sharedRoom=(route==="arena"||route==="fragment")?fragRate.dailyCap-(L.issuedToday.fragment||0)-(L.issuedToday.arena||0):Infinity;
 const roomMicro=Math.round(Math.min(rate.dailyCap-(L.issuedToday[route]||0),sharedRoom,dayCap-dayIssuedBefore,
   aenoEraQuotaRemaining(L),AENO_ISSUANCE.totalCap-L.totalIssued)*AENO_MICRO);
 return Math.max(0,Math.min(wantMicro,roomMicro))/AENO_MICRO; }
export function aenoLedgerSummary(){ const L=ensureLedger();
 const dayIssued=Object.values(L.issuedToday).reduce((a,b)=>a+b,0);
 const dayCap=AENO_ISSUANCE.dailyTotalCap/eraFactor(L.era);
 return {...L,dayIssued,dayCap,dayRemaining:Math.max(0,dayCap-dayIssued),
  eraPool:aenoEraPool(L.era),eraQuotaRemaining:aenoEraQuotaRemaining(L),
  routes:Object.keys(AENO_ISSUANCE.personalRates).map(k=>{const r=aenoPersonalRate(k,L.era);
   return {route:k,name:AENO_ROUTE_NAMES[k],share:AENO_ISSUANCE.routes[k]||0,parentRoute:r.parentRoute||null,perUnit:r.perUnit,unit:r.unit,
   issued:L.issuedToday[k]||0,cap:r.dailyCap};})}; }
function ensureTestPtsDaily(){ const today=new Date().toISOString().slice(0,10), nowMs=Date.now();
  if(!state.testPtsDaily||typeof state.testPtsDaily!=="object")
    state.testPtsDaily={day:today,earned:0,bySource:{},lastResetAt:nowMs};
  const d=state.testPtsDaily;
  if(!Number.isFinite(+d.lastResetAt)) d.lastResetAt=d.day<today?nowMs-20*3600000:nowMs;
  if(today>d.day&&nowMs-d.lastResetAt>=20*3600000){ d.day=today; d.earned=0; d.bySource={}; d.lastResetAt=nowMs; } // 撥鐘唔重置
  d.earned=Math.max(0,num(d.earned)); d.bySource=d.bySource&&typeof d.bySource==="object"?d.bySource:{};
  return d; }
export function testPtsDailySummary(){ const d=ensureTestPtsDaily();
  return {day:d.day,earned:Math.floor(d.earned),cap:TEST_PTS_DAILY_CAP,
    remaining:Math.max(0,Math.floor(TEST_PTS_DAILY_CAP-d.earned)),bySource:{...d.bySource}}; }
// v55 唯一入口＋每日總上限300（所有來源共用）；回傳實際入帳數，呼叫方要用回傳值顯示，唔好假設全數到帳。
// migration（舊檔併分）豁免上限，唔可以因為上限食咗玩家舊分。
export function addTestPts(n, source="misc") {
  if(!_loaded) loadState();
  const want=Number.isFinite(n)?n:0;
  if(want<=0){ state.testPts=Math.max(0,num(state.testPts)+want); saveState(); return want; }
  const d=ensureTestPtsDaily();
  const granted=source==="migration"?want:Math.max(0,Math.min(want,TEST_PTS_DAILY_CAP-d.earned));
  if(granted>0){ d.earned+=granted; d.bySource[source]=num(d.bySource[source])+granted;
    state.testPts=Math.max(0,num(state.testPts)+granted); }
  saveState();
  const el=document.getElementById("statAeno");
  if(el) el.textContent=Math.floor(state.testPts).toLocaleString();
  return granted;
}

export function currentPlanet() {
  return PLANETS.find(p => p.id === state.planetId) || PLANETS[0];
}

export function planetIndex() {
  return PLANETS.findIndex(p => p.id === state.planetId);
}

export function bindPlanet(id){ if(!state.boundPlanet&&PLANETS.some(p=>p.id===id)){state.boundPlanet=id;state.planetId=id;saveState();} return state.boundPlanet; }
export function unlockNext() { if(state.boundPlanet&&!TEST_MODE) return null; // 綁定後玩家唔跳星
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
