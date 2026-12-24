// js/state.js — 遊戲狀態與存檔
import { PLANETS } from "./data.js";

const KEY = "aeno_v3_save";
// v55 ?test=1 鎖：只限本機開發（localhost/file），公開網站帶參數都唔開測試鉤子/跳星
export const TEST_MODE = ["localhost","127.0.0.1","::1",""].includes(location.hostname)
  && new URLSearchParams(location.search).has("test");
// v55 測試分每日總上限：所有來源（tick/餵食/掃描/離線/廣告/發音/聽歌/碎片/獸潮）共用同一池
export const TEST_PTS_DAILY_CAP = 300;

export const SCHEMA_VERSION = 2;
// v53 AENO 發行規格（只係規格常數，今批唔入真 AENO；真發行/登入/母鑰最後成套）
// 總量 20,000,000 幾何減半：10M/5M/2.5M/1.25M…累計 ≤20M。
// 四路：聽歌30/廣告25/發音25/碎片20；獸潮直掉 ≤ 碎片池10%（即總池2%）。
// 每日池第1期 ≈6,845/日（10M ÷ 現實4年1461日，現實4年案）。
// ⚠️ HALVING 待 Peter 拍板：現實4年定遊戲4年未定，推薦現實4年，唔可冒充已定。
export const AENO_ISSUANCE = { totalCap: 20000000, eraPools: [10000000, 5000000, 2500000],
  routes: { song: 0.30, ad: 0.25, pron: 0.25, fragment: 0.20 },
  tideDirectMaxOfFragmentPool: 0.10, dailyPoolEra1Approx: 6845,
  HALVING_PERIOD_YEARS: null, // 待Peter拍板（推薦現實4年）；null=未定，唔准當已定用
  HALVING_BASIS: "pending-peter-decision-recommend-real-4y" };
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
  localStorage.removeItem("aeno_v3_core34"); // 統一重置，唔留半套舊進度
  location.reload();
}

// v53 測試分單一真相唯一入口：改 state＋即時存檔＋更新頂欄，原子完成。
// core34 唔准再自己寫 localStorage（舊版被3秒tick沖走）。
// v54 AENO發行帳（模擬帳目，唔係真AENO餘額；真發行/母鑰/登入最後成套）
// 總量20,000,000，每4年減半：第1期10M→第2期5M→第3期2.5M…第1期每日池6,845
// 分項封頂：廣告歌30%=2,054/日、睇廣告25%=1,711、發音25%=1,711、碎片20%=1,369（合計6,845）
export const AENO_DAILY_CAPS={song:2054,ad:1711,pron:1711,fragment:1369};
export const AENO_ROUTE_NAMES={song:"廣告歌",ad:"睇廣告",pron:"發音學習",fragment:"碎片"};
function ensureLedger(){ if(!state.aenoLedger||typeof state.aenoLedger!=="object")
  state.aenoLedger={era:1,day:new Date().toISOString().slice(0,10),issuedToday:{song:0,ad:0,pron:0,fragment:0},totalIssued:0,entries:[]};
 const L=state.aenoLedger; L.era=Math.max(1,Math.floor(+L.era)||1);
 L.issuedToday=L.issuedToday||{}; for(const k in AENO_DAILY_CAPS) L.issuedToday[k]=Math.max(0,+L.issuedToday[k]||0);
 L.totalIssued=Math.max(0,+L.totalIssued||0); if(!Array.isArray(L.entries)) L.entries=[];
 const today=new Date().toISOString().slice(0,10), nowMs=Date.now();
 if(!Number.isFinite(+L.lastResetAt)) L.lastResetAt=L.day<today?nowMs-20*3600000:nowMs; // 舊檔遷移唔卡死隔日重置
 if(today>L.day&&nowMs-L.lastResetAt>=20*3600000){ L.day=today; L.issuedToday={song:0,ad:0,pron:0,fragment:0}; L.lastResetAt=nowMs; } // v55 20小時滾動窗，撥鐘向前唔即刻重置刷額度
 return L; }
export function aenoDailyCap(route,era){ const base=AENO_DAILY_CAPS[route]||0;
 return Math.floor(base/Math.pow(2,Math.max(1,era||1)-1)); } // 減半：每期每日池減半
export function issueSimAeno(route,amount){ if(!_loaded) loadState(); const L=ensureLedger();
 const cap=aenoDailyCap(route,L.era), eraPool=AENO_ISSUANCE.totalCap/Math.pow(2,L.era);
 const granted=Math.max(0,Math.min(Math.floor(amount)||0,cap-(L.issuedToday[route]||0),eraPool-L.totalIssued,AENO_ISSUANCE.totalCap-L.totalIssued));
 L.issuedToday[route]=(L.issuedToday[route]||0)+granted; L.totalIssued+=granted;
 const entry={at:new Date().toISOString(),route,routeName:AENO_ROUTE_NAMES[route]||route,amount:granted,era:L.era,
   dayIssued:Object.values(L.issuedToday).reduce((a,b)=>a+b,0),dayCap:Object.keys(AENO_DAILY_CAPS).reduce((a,k)=>a+aenoDailyCap(k,L.era),0),
   routeIssued:L.issuedToday[route],routeCap:cap,totalIssued:L.totalIssued,totalCap:AENO_ISSUANCE.totalCap,simulated:true};
 entry.dayRemaining=entry.dayCap-entry.dayIssued;
 L.entries.push(entry); if(L.entries.length>500) L.entries=L.entries.slice(-500);
 saveState(); return entry; }
export function aenoLedgerSummary(){ const L=ensureLedger();
 const dayIssued=Object.values(L.issuedToday).reduce((a,b)=>a+b,0);
 const dayCap=Object.keys(AENO_DAILY_CAPS).reduce((a,k)=>a+aenoDailyCap(k,L.era),0);
 return {...L,dayIssued,dayCap,dayRemaining:dayCap-dayIssued,
  routes:Object.keys(AENO_DAILY_CAPS).map(k=>({route:k,name:AENO_ROUTE_NAMES[k],share:AENO_ISSUANCE.routes[k],
   issued:L.issuedToday[k]||0,cap:aenoDailyCap(k,L.era)}))}; }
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
