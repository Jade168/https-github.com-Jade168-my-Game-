// v94 正式啟用（Peter:唔使影子啟用,倉庫可還原,直接推上去睇bug;還原點v93 fc8596d）
// 城防/遠征/採集小遊戲/DNA精石入主迴圈。材料入共用每日上限120,唔改AENO上限,真AENO0。
// 存檔 additive 獨立 key,唔改舊 S 存檔結構;舊檔照用。
import { waveFor, COUNTER } from "./waves.js";
import { builtinCommander, validateOrders, CP_MAX, ORDER_COST } from "./commander.js";
import { newEcoState, grantMaterials, ECO } from "./economy.js";
import { expeditionMap, settleExpedition, socketBonus } from "./expedition.js";
import * as THREE from "three";
import { toonMaterial } from "../toon.js"; // v112野外同主場共用toon ramp
import { leafCardTexture, grassCardTexture, beastFurMaterial, painted } from "../paint.js"; // v125狩獵畫面手繪貼片
import { makeSkinned83, makeInstanced83, whenModels83, modelReady83 } from "../models83.js";
import { makeBeast28, makeBeastArch28, makeTree28, preloadBeast28, preloadPlant28, whenModels28 } from "../models28.js"; // v172八物種/植物成精，失敗跌返舊外觀
import { makeSkyColors136, PALETTE, SUN_DIR } from "../world3d.js"; // v136狩獵場接返主城光影 // v131狩獵用返主城Bob狼狐松樹
import { createPlayer } from "../player3d.js";
import { envPreset141, makeSkyDome141, applyRenderer141, makeSun141, isSoftwareGl141, markSharedEnv141, terrainHeight146, makeUndulatingGround146, makeRidge146 } from "../env.js"; // v146起伏地形 // v141共用明亮日間環境
import { DESTS101, BEASTS101, GUN101, xpNeed101, gainXp101, gatherYield101, encounterChance101, pickBeast101, shoot101, CARRY_CAP101, HELPER_KINDS101, HELPER_CAP101, helperBonus101, captureReady101, woundReturn101, recoveryMs101, recoveryProgress115, PREY101, ORE_GRADES101, oreDrop101, refineOre101, bestOre101, ORE_MUTATE_P101, stageType150, nextBossStage150, stageReward150, stageBossProfile150, GUN_RANGE_MAX_LV151, GUN_RANGE_COSTS151, gunRangeForLv151, upgradeGunRange151, woundDrops102, fleeDrop102, autoDeliverPlan110, WAREHOUSE_CAP110, MYSTERY_PERSON132, person132, inFrame132, dirHint132, clampHp132, CHAT134, chatDue134, pickChat134, BEAST_KING134, beastKingStage134, beastKingEligible134, beastKingStats134, kingRewardSplit134, recruitPay143, recruitLabel143, treeOccludes144 } from "./adventure101.js"; // v101真城外冒險
import { createGenome, decodeGenome, mutateGenome } from "../foundation/genome.js";
import { cleanEco98, rollEco98, mergeArena98, parseAiOrders98 } from "./shared98.js"; // v98單一材料池
import { wildNodes104, wildAction104, oreGrade104, wildSupply104, wildSupply123, supplySpend123, supplyCityRefill123, supplyMinutes123, SUPPLY123, huntQuest123, questAdvance123, questObjective123, treasureYield123, wildSlot104, WILD_VISIBLE104, WILD_TERRAINS104, rng104, huntPick108, huntSpawn108, HUNT109, HUNT137, nearestRoam137, stage3Staging137, chaseStep137, toastMs120, SUPPLY120 } from "../world/wild.js"; // v104隨機野外 v123劇情補給

const KEY = "aeno_defense94";
const dayKey = () => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
let st;
try { st = JSON.parse(localStorage.getItem(KEY)) || null; } catch { st = null; }
if (!st || typeof st !== "object") st = { eco: newEcoState(dayKey()), materials: 0, wave: 1, wins: 0, ore: null, gen: 0, socketed: false, expSeed: 1, gatherN: 0, lastMutateAt: 0 };
st.eco = cleanEco98(st.eco || newEcoState(dayKey()), dayKey());
const save94 = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
// v174 獸王隨從橋：野外認主寫入主存檔guardian171，主城core34跟身+野外跟隨共用同一隻
function guardian174(){ try{ const c=JSON.parse(localStorage.getItem("aeno_v3_core34")||"null"); if(c&&c.guardian171) return c.guardian171; }catch{} return st.guardian174||null; }
function setGuardian174(g){ st.guardian174=g; save94();
  try{ if(window.__aenoSetGuardian174) window.__aenoSetGuardian174(g);
    else { const c=JSON.parse(localStorage.getItem("aeno_v3_core34")||"null"); if(c&&typeof c==="object"){ if(c.guardian171) c.guardianGate171=c.guardian171; c.guardian171=g; c._rev=(+c._rev||0)+1; localStorage.setItem("aeno_v3_core34",JSON.stringify(c)); } } }catch{} }
// v98 grant前守衛:清洗+rollDay+20h(撥鐘切日唔重置)+舊射擊場got同日合併封頂120防重複
function preGrant98(){ let changed=false;
  const r=rollEco98(st.eco, dayKey(), Date.now(), st.ecoResetAt98||0);
  if(r.rolled){ st.eco=r.eco; st.ecoResetAt98=r.lastResetAt; changed=true; } else st.eco=r.eco;
  if(st.pendingArena98){ const m=mergeArena98(st.eco, st.pendingArena98.day, st.pendingArena98.got, st.arenaMerged98);
    if(m.merged||m.mergedDay!==st.arenaMerged98){ st.eco=m.eco; st.arenaMerged98=m.mergedDay; changed=true; }
    if(!m.pending) st.pendingArena98=null; }
  if(changed) save94(); return st.eco; }
{ // 舊檔遷移:讀主存檔射擊場舊got,同日併入共用池(唔追討唔重複)
  try{ const core=JSON.parse(localStorage.getItem("aeno_v3_core34")||"null"), a=core&&core.arena63;
    if(a&&a.day&&+a.got>0&&st.arenaMerged98!==a.day&&!st.pendingArena98){
      const m=mergeArena98(st.eco, a.day, +a.got, st.arenaMerged98);
      st.eco=m.eco; if(m.mergedDay) st.arenaMerged98=m.mergedDay; st.pendingArena98=m.pending; }
  }catch{} }
preGrant98(); save94();
// v98橋俾core34射擊場用:同一eco池,四來源合計120;橋未載入嗰邊fail-closed
window.__aenoMat98={ earnedToday:()=>preGrant98().earnedToday, dayKey:()=>st.eco.dayKey,
  grantArena:(amt)=>{ preGrant98(); st.arenaTx98=(Math.floor(+st.arenaTx98)||0)+1;
    const g=grantMaterials(st.eco, `arena98-${st.eco.dayKey}-${st.arenaTx98}`, Math.max(0,Math.floor(+amt)||0), "arena");
    st.eco=g.state; save94(); return g.granted; } };

const DIRS = ["北", "東", "南", "西"];
const TERRAIN = { mountain: "⛰️山", river: "🌊河", snowforest: "🌲雪林" };
let curWave = null, orders = [], expMap = st.expMap||null, expNode = (st.expNode??-1), expCarry = st.expCarry||0, expSeedLive = st.expSeedLive||0, expForced = !!st.expForced, gather = null, gatherScore = 0, gatherLeft = 0, gatherPicked = new Set();
const MUTATE_CD_MS = 2*86400000; // 測試階段:現代2日異變一次(Peter定2-3日),正式再校正;唔用每日上限
const cpUsed = () => orders.reduce((a,o)=>a+(ORDER_COST[o.type]||0),0);
const beastRow = d => `<canvas class="beast96" width="160" height="92" data-g="${d.ground}" data-s="${d.siege}" data-f="${d.flyer}" data-h="${d.healer}" data-threat="${d.threat}" aria-label="陸${d.ground}攻城${d.siege}飛行${d.flyer}治療${d.healer}"></canvas>`;
let raf96=0;
function drawBeasts96(t){ document.querySelectorAll(".beast96").forEach(cv=>{ const x=cv.getContext("2d"); if(!x)return;
  x.clearRect(0,0,160,92); x.fillStyle="#3a2b4d"; x.fillRect(146,18,10,66); // 城牆剪影
  const kinds=[["g","#8ecae6",62],["s","#ffb35c",66],["f","#e3c8ff",24],["h","#8affc1",62]];
  for(const [k,col,baseY] of kinds){ const n=Math.min(6,+cv.dataset[k]||0);
    for(let i=0;i<n;i++){ const bx=14+i*20+Math.sin(t/700+i)*3, by=baseY+Math.sin(t/300+i*1.7)*3;
      x.fillStyle=col; x.beginPath(); // 身+頭+耳/翼剪影,面向城牆
      x.ellipse(bx,by,k==="s"?11:8,k==="s"?8:6,0,0,7); x.arc(bx+9,by-5,4.5,0,7);
      x.moveTo(bx+6,by-9); x.lineTo(bx+9,by-15); x.lineTo(bx+12,by-9); x.fill();
      x.strokeStyle=col; x.lineWidth=2.5; x.beginPath();
      if(k==="f"){ const flap=Math.sin(t/160+i)*8; x.moveTo(bx-2,by); x.lineTo(bx-14,by-10-flap); x.moveTo(bx+2,by); x.lineTo(bx+14,by-10+flap); }
      else { const leg=Math.sin(t/220+i*2)*4; x.moveTo(bx-5,by+5); x.lineTo(bx-5+leg,by+13); x.moveTo(bx+5,by+5); x.lineTo(bx+5-leg,by+13); }
      x.stroke();
      if(k==="h"){ x.fillStyle="#fff"; x.fillRect(bx+7,by-20,3,9); x.fillRect(bx+4,by-17,9,3); }
      if(k==="s"){ x.strokeStyle="#fff"; x.beginPath(); x.moveTo(bx+12,by-2); x.lineTo(bx+17,by-7); x.stroke(); } } }
  if(+cv.dataset.threat>=8){ x.strokeStyle="rgba(255,70,70,.8)"; x.lineWidth=3; x.strokeRect(2,2,156,88); } });
  if(panel.style.display==="block"&&curWave&&!document.hidden) raf96=requestAnimationFrame(drawBeasts96); }
function startBeastAnim96(){ cancelAnimationFrame(raf96); if(matchMedia("(prefers-reduced-motion: reduce)").matches){ drawBeasts96(0); cancelAnimationFrame(raf96); return; } raf96=requestAnimationFrame(drawBeasts96); }

const css = document.createElement("style");
css.textContent = `#btnDefense94{position:fixed;right:10px;top:calc(372px + env(safe-area-inset-top,0px));/*v99 右邊掣柱（領取/語音/密鑰之下），唔遮左邊搖桿、唔撞中間黑影提示*/z-index:62;background:#1d2b53;color:#fff;border:2px solid #ffd166;border-radius:14px;padding:10px 12px;font-size:15px}
#panel94{position:fixed;inset:auto 6px 6px 6px;height:44dvh;max-height:92dvh;/*v123預設44%屏:目的地一開見到唔俾遮,仍可拖拉*/overflow:auto;z-index:61;background:rgba(10,16,36,.97);color:#eef;border:2px solid #ffd166;border-radius:16px;padding:10px 12px;font-size:16px;line-height:1.5;display:none;box-sizing:border-box}
#panel94 button{background:#2a3f7d;color:#fff;border:1px solid #7aa2ff;border-radius:10px;padding:10px 12px;margin:4px;min-height:48px;font-size:15px}
#panel94 .tabs94{position:sticky;top:-10px;background:rgba(10,16,36,.98);padding:6px 0;z-index:2}
#panel94 .tabs94 button.on94{background:#ffd166;color:#10240f;font-weight:800}
#panel94 input,#panel94 select{font-size:16px;padding:10px;border-radius:10px;margin:4px;max-width:92%}
#panel94 .beast96{width:100%;height:46px;display:block;background:#0d1738;border-radius:8px}
#panel94 .dir{display:inline-block;width:47%;vertical-align:top;background:#16224a;border-radius:10px;padding:6px;margin:2px;box-sizing:border-box}
#panel94 h3{margin:10px 0 4px;color:#ffd166}body.sheet-open #btnDefense94,body.placing59 #btnDefense94,body.arena-open82 #btnDefense94{visibility:hidden;pointer-events:none}
#btnHunt108{position:fixed;right:8px;top:calc(420px + env(safe-area-inset-top,0px));z-index:66;min-height:56px;background:#a83a12;color:#fff;border:3px solid #ffd166;border-radius:16px;padding:12px 14px;font-size:17px;font-weight:900;box-shadow:0 4px 18px rgba(160,70,20,.65);animation:huntPulse113 1.6s infinite}@keyframes huntPulse113{50%{box-shadow:0 4px 26px rgba(255,140,40,.95);filter:brightness(1.18)}}/*v123脈衝唔用transform縮放:掣郁緊撳唔中,改光暈*/
body.sheet-open #btnHunt108,body.placing59 #btnHunt108,body.arena-open82 #btnHunt108{visibility:hidden;pointer-events:none}
#btnByok99{position:fixed;right:10px;top:calc(316px + env(safe-area-inset-top,0px));z-index:62;min-height:48px;background:#3b2a63;color:#fff;border:2px solid #b9a7e6;border-radius:999px;padding:10px 14px;font-size:15px;font-weight:800;box-shadow:0 4px 16px rgba(90,60,180,.45)}
body.sheet-open #btnByok99,body.placing59 #btnByok99,body.arena-open82 #btnByok99{visibility:hidden;pointer-events:none}
#advHud101{position:fixed;left:50%;transform:translateX(-50%);top:calc(64px + env(safe-area-inset-top,0px));z-index:63;background:rgba(10,16,36,.92);color:#fff;border:2px solid #ffd166;border-radius:14px;padding:12px 14px;font-size:17px;line-height:1.55;text-align:center;max-width:94vw;display:none}
#advHud101 button{background:#b33a3a;color:#fff;border:1px solid #ffd166;border-radius:10px;padding:10px 14px;margin:4px;min-height:48px;font-size:clamp(18px,5vw,21px);line-height:1.55;font-weight:800;padding:14px 18px}
#advHud101 button.alt101{background:#2a3f7d}
@media (max-height:500px){#btnHunt108{left:122px;right:auto;top:auto;bottom:calc(200px + env(safe-area-inset-bottom,0px))}#btnDefense94{left:122px;right:auto;top:auto;bottom:calc(258px + env(safe-area-inset-bottom,0px))}#btnByok99{top:calc(150px + env(safe-area-inset-top,0px));right:132px}}/*v99 橫屏：城防掣258起唔遮搖桿；密鑰掣放領取掣左邊，唔撞右邊縮放掣*/`;
document.head.appendChild(css);
const btn = document.createElement("button");
btn.id = "btnDefense94"; btn.textContent = "🛡️城防·冒險";
const btnByok99 = document.createElement("button"); // v99 Peter搵唔到密鑰位：主畫面常駐明顯入口
btnByok99.id = "btnByok99"; btnByok99.textContent = "🔑AI API密鑰";
btnByok99.setAttribute("aria-label", "AI API密鑰設定（遮掩，只存本機）");
const btnHunt108 = document.createElement("button"); // v108狩獵場:主畫面一撳直入野外,唔使開面板揀地圖
btnHunt108.id = "btnHunt108"; btnHunt108.textContent = "🏹野外狩獵·💎晶石";
btnHunt108.setAttribute("aria-label","野外狩獵：揀河邊海邊山礦森林，或者隨機去一個");
const panel = document.createElement("div"); panel.id = "panel94";
document.body.append(btn, btnByok99, btnHunt108, panel);
btn.style.display = "none"; btnByok99.style.display = "none"; btnHunt108.style.display = "none";
setInterval(() => { const hud = document.getElementById("hud");
  btn.style.display = hud && !hud.classList.contains("hidden") ? "" : "none";
  btnByok99.style.display = btn.style.display; btnHunt108.style.display = btn.style.display;
  try { const has99 = Object.values(JSON.parse(localStorage.getItem("aeno_byok98") || "null")?.keys || {}).some(Boolean);
    btnByok99.textContent = has99 ? "🔑AI API密鑰✓" : "🔑AI API密鑰"; } catch {} // 只顯示有冇存，唔顯示密鑰內容
  if (panel.style.display === "block") { preGrant98(); const el = panel.querySelector("#matLine94");
    if (el) el.textContent = matLine98(); } }, 800); // v98面板材料即時同步共用池
addEventListener("storage", e => { if (e.key !== KEY || !e.newValue) return;
  try { const inc = JSON.parse(e.newValue); if (inc && typeof inc === "object") { const keep115={u:st.recoverUntil101,s:st.recoverStart115,f:st.recoverFrom115,h:st.advHp101}; st = inc; st.eco = cleanEco98(st.eco, dayKey());
    st.advHp101=clampHp132(st.advHp101);
    if(keep115.u && (!st.recoverStart115 || !st.recoverFrom115)){ st.recoverUntil101=keep115.u; st.recoverStart115=keep115.s; st.recoverFrom115=keep115.f; }
    if (panel.style.display === "block") render(); } } catch {} });
btn.onclick = () => { panel.style.display = panel.style.display === "block" ? "none" : "block"; if(panel.style.display==="block") render(); };
addEventListener("keydown",e=>{ if(e.key!=="Escape") return; // v116 Esc一次收最頂:揀目的地>panel,唔關野外/射擊進行中玩法
  const pick=document.getElementById("wildPick113"); if(pick){ pick.remove(); return; }
  if(panel.style.display==="block"){ panel.style.display="none"; cancelAnimationFrame(raf96); dispatchEvent(new Event("resize")); } });
setInterval(()=>{ if(panel.style.display==="block" && !panel.textContent.trim()){ panel.style.display="none"; } },1000); // v116黑空面板自動清理
// v99 密鑰入口統一開AI頁：主畫面掣/總控/助手設定都行呢度，唔使入城防逐頁搵
function openByok99() { tab94 = "ai"; panel.style.display = "block"; panel.scrollTop = 0; render(); } // v103面板1/4屏捲動,供應商/模型/密鑰排最前
window.__aenoOpenByok99 = openByok99;
btnByok99.onclick = openByok99;


// ===== v101 真城外冒險採集（Peter：主角真去河/海/山/森林，遇野獸海獸飛禽走獸帶槍射擊有經驗）=====
st.advLv101 = Math.max(1, Math.floor(st.advLv101)||1);
st.advXp101 = Math.max(0, Math.floor(st.advXp101)||0);
st.advCarry101 = Math.max(0, Math.floor(st.advCarry101)||0);
st.pendingCarry110 = Math.max(0, Math.floor(st.pendingCarry110)||0); // v110倉庫待交(池滿卸貨,明日自動入池)
if (!st.advStreak101 || typeof st.advStreak101!=="object") st.advStreak101 = { id:"", n:0, day:"" };
st.advHp101 = Math.max(1, Math.min(100, Math.floor(st.advHp101)||100));
st.recoverUntil101 = Math.max(0, Math.floor(st.recoverUntil101)||0);
st.recoverStart115 = Math.max(0, Math.floor(st.recoverStart115)||0);
st.recoverFrom115 = Math.max(0, Math.min(100, Math.floor(st.recoverFrom115)||0));
if (!Array.isArray(st.helpers101)) st.helpers101 = [];
if (!Array.isArray(st.prey101)) st.prey101 = [];
if (!st.ores101 || typeof st.ores101!=="object") st.ores101={common:0,spirit:0,mystic:0,heaven:0};
if (!st.story117 || typeof st.story117!=="object") st.story117={seen:{},day:"",counts:{}}; // v117劇情additive,舊檔當未睇
if (!st.story117.seen) st.story117.seen={}; if (!st.story117.counts) st.story117.counts={};
if (!st.story125 || typeof st.story125!=="object") st.story125={idx:{},lastDest:"",visitDay:"",visits:{}}; // v125對白輪換/上次目的地/今日次數 additive
if (!st.story134 || typeof st.story134!=="object") st.story134={seen:{}};
if (!st.story134.seen || typeof st.story134.seen!=="object") st.story134.seen={};
if (!st.beastKing134 || typeof st.beastKing134!=="object") st.beastKing134={seen6:false,seen10:false,summarySeen:false,defeated:false};
// v117台詞表:首次全對白,之後一句短句每日上限2次防洗版;唔派AENO,唔掂母鑰/流速
const STORY117={
 terrain:{forest:["🌲老獵人阿石：「入林先睇風向。獸聞到你，先過你見到佢。」","🌲阿石：「今日林入面靜得滯，小心。」"],
  river:["🌊漁夫阿潮：「河水退咗，灘邊多咗啲唔屬於呢度嘅嘢。」","🌊阿潮：「撈到古怪嘢，唔好自己開。」"],
  sea:["🏖️漁夫阿潮：「海獸唔係嚟食人，係守住潮退之後嘅嘢。」","🏖️阿潮：「漲潮之前，記得返岸。」"],
  mountain:["⛏️老礦工幽影：「呢種靈石，我生前都冇見過幾多次。」","⛏️老礦工：「挖到發光嘅，留返煉石，唔好亂食。」"],
  snow:["❄️採藥婆婆：「雪下面埋住舊人嘅骨，唔係藥。行路輕啲。」","❄️婆婆：「凍親就返去，唔好逞強。」"],
  desert:["🏜️駝隊嚮導：「沙入面嘅腳印，唔一定係獸留嘅。」","🏜️嚮導：「水唔夠就返，沙漠唔等你。」"],
  volcano:["🌋記錄員小文：「石刻寫住：火起之日，獸潮先到。」","🌋小文：「我又抄到一行新字……」"],
  grass:["🌾牧人阿青：「草原獸群飲水嗰陣最靜，亦最危險。」","🌾阿青：「聽到獸叫唔好跑，企定。」"]},
 event:{traveler:"🩹旅人：「後生仔，前面個方向，我見過有獸出沒，你自己睇住。」",
  merchant:"🧳商人：「後生仔，呢件換唔換？」",
  bandit:"🥷盜賊：「呢度係我哋地頭，留低啲嘢先可以過！」你繞路避開，跌咗少少。",
  chest:"🎁一個舊木箱，生晒銹，入面仲有嘢。",
  ruin:"🏛️斷牆上刻住睇唔明嘅符文，中央有粒發光嘅石。"},
 helper:{swordsman:"「跟你有仗打，夠爽快！」",hunter:"「森林邊個角落我都熟，包喺我身上。」",
  miner:"「識分礦石真假，跟我有著數。」",healer:"「醫得番你，先醫得番自己。」"},
 helperUp:{swordsman:"「我條劍，開始手順喇。」",hunter:"「我箭法，又準咗啲。」",
  miner:"「我對礦脈嘅觸覺，又敏銳咗。」",healer:"「我啲藥方，又多咗幾味。」"},
 mystery:["🥷神秘人物：「你唔係第一個嚟到呢度嘅人。」","🥷神秘人物：「獸唔係嚟食人嘅。佢哋係嚟……守住啲嘢。」","🥷神秘人物：「精石會揀人。你身邊嘅異變，唔係巧合。」"],
 milestone:{5:"🎉你已經唔係第一次出城嘅生手，城外四個方向嘅路，你都行熟咗。",10:"🎉聽講城主都知道你個名——話你係最勤力嘅拓荒者。",15:"🎉遠處嘅山頭，傳聞有更兇猛嘅嘢，你準備好未？",20:"🎉神秘人物：「你行得比前人遠。……希望你唔好行到同一個結局。」"}};
function storyLine117(key,pair){ if(!pair)return ""; const today=dayKey();
  if(st.story117.day!==today){st.story117.day=today;st.story117.counts={};}
  if(!st.story117.seen[key]){st.story117.seen[key]=1;save94();return pair[0];}
  if((st.story117.counts[key]||0)>=2)return ""; st.story117.counts[key]=(st.story117.counts[key]||0)+1;save94();return pair[1]||""; }

// v125 四目的地駐守人物對白（Peter轉發草稿照用）+神秘人物分地點身份
const DEST125={
 river:{resident:"老漁夫阿伯",first:"🌊老漁夫阿伯：「後生仔，呢條河我由細摸到大，依家魚少咗好多咯。」",
  lines:["🌊阿伯：「河魚肥嘅，蘆葦都要留返一半，唔好斬晒。」","🌊阿伯：「上游嗰邊，聽講最近成日有嘢拍水聲，你小心啲。」","🌊阿伯：「天氣轉嘅話，魚會匿埋，記得睇下雲。」"],
  warn:"🌊阿伯：「咦，水面有嘢郁緊，係咪水狼返嚟咗？」"},
 sea:{resident:"拾貝女阿珠",first:"🏖️拾貝女阿珠：「呢排沙灘，退潮先有靚貝殼，你遲咗少少。」",
  lines:["🏖️阿珠：「海鹽要曬夠日頭先靚，心急唔得。」","🏖️阿珠：「浪頭大嗰陣，貝殼會俾沖上嚟好多，不過都危險。」","🏖️阿珠：「聽講海嗰邊，有人見過一隻好大隻嘅海獸，你見到就快啲走。」"],
  warn:"🏖️阿珠：「浪頭唔對路，有嘢埋緊嚟！」"},
 mountain:{resident:"老礦工石伯",first:"⛰️老礦工石伯：「後生仔，入嚟揾礦？記住，越深嘅礦脈，獸越惡。」",
  lines:["⛰️石伯：「呢種凡礦，隨處都係，唔值錢。」","⛰️石伯：「挖礦唔好貪深，聽到石裂聲就走。」","⛰️石伯：「山入面嘅獸，鼻好靈。」"],
  warn:"⛰️石伯：「小心，前面個洞個口好窄，有嘢喺入面。」"},
 forest:{resident:"狐狸精阿狐",first:"🌲狐狸精阿狐：「哦？又有人類入嚟我片森林。放心，我唔食你，淨係食你啲野果。」",
  lines:["🌲阿狐：「呢棵樹，比你爺爺仲老。」","🌲阿狐：「森林深處，近排唔平靜，獸王好似醒咗。」","🌲阿狐：「你聞唔聞到？有股燒焦味，唔知邊度嚟。」"],
  warn:"🌲阿狐：「原來係你跟住嚟，嗰隻獸啱啱經過，再行快兩步就追到。」"}};
const MYSTERY125=Object.fromEntries(["forest","mountain","river","sea"].map(id132=>[id132,{who:MYSTERY_PERSON132[id132].title+"「"+MYSTERY_PERSON132[id132].name+"」",line:MYSTERY_PERSON132[id132].line}]));
function destLine125(id){ const d=DEST125[id]; if(!d) return "";
  const i=(st.story125.idx[id]||0); st.story125.idx[id]=i+1; save94();
  return i===0?d.first:d.lines[(i-1)%d.lines.length]; } // 初見全對白,之後輪換唔連續同句
function recordVisit125(id){ if(!DEST125[id]) return; const today=dayKey();
  if(st.story125.visitDay!==today){st.story125.visitDay=today;st.story125.visits={};}
  st.story125.visits[id]=(st.story125.visits[id]||0)+1; st.story125.lastDest=id; save94(); }
const CHAT_LINES134={
 river:["🌊阿伯：「水退嗰陣，魚會匿喺蘆葦根，唔好踩爛佢哋屋企。」","🌊阿伯：「見到河面起圈，唔一定係魚，有時係水底啲嘢翻身。」","🌊阿伯：「你支槍唔好成日指住水面，魚都驚。」"],
 sea:["🏖️阿珠：「貝殼靚唔靚，要睇退潮退到邊，唔係睇運氣。」","🏖️阿珠：「海風轉鹹嗰陣，浪會嚟得急，記得望住腳下。」","🏖️阿珠：「海獸唔追人上岸，你唔好自己行太出就得。」"],
 mountain:["⛰️石伯：「聽到山入面有回聲，唔好即刻敲石，先企定。」","⛰️石伯：「礦脈有時會呃人，發光嘅未必最值錢。」","⛰️石伯：「山獸怕火光，但唔怕你支槍聲，記住。」"],
 forest:["🌲阿狐：「森林唔係冇路，係路唔想畀心急嘅人睇到。」","🌲阿狐：「你行過嘅地方，野果會記得你手勢粗唔粗。」","🌲阿狐：「夜晚聽到狼叫唔使怕，怕係聽唔到嗰陣。」"],
 snow:["❄️婆婆：「雪地行路，腳印深嗰啲先係安全路。」","❄️婆婆：「凍到手指冇感覺，就唔好再揸槍，返嚟暖下。」","❄️婆婆：「雪下面有舊營火，灰仲係暖嘅話，附近有人。」"],
 desert:["🏜️嚮導：「沙丘背風嗰邊最易迷路，望住太陽行。」","🏜️嚮導：「綠洲水唔好飲晒，留返畀下一隊人。」","🏜️嚮導：「沙入面嘅獸唔怕熱，怕你企定唔郁。」"],
 volcano:["🌋小文：「石刻每一行都係警告，唔係寶藏地圖。」","🌋小文：「熔岩邊啲金屬碎，熱嗰陣唔好用手執。」","🌋小文：「火山靜嗰陣，先係最應該留神嗰陣。」"],
 grass:["🌾阿青：「草原獸群轉向之前，雀會先飛起。」","🌾阿青：「野麥壓低嗰條路，唔好跟太貼。」","🌾阿青：「聽到獸叫唔好跑，企定，佢哋唔係叫你。」"]};
function chatPool134(terrain){
  const base134=DEST125[terrain]?DEST125[terrain].lines:(STORY117.terrain[terrain]||[]);
  return [...base134,...(CHAT_LINES134[terrain]||[])];
}
function ensureChatSeen134(terrain){
  if(!Array.isArray(st.story134.seen[terrain])){
    const seen134=[];
    const idx134=st.story125.idx[terrain]||0;
    for(let i134=1;i134<idx134;i134++) seen134.push((i134-1)%3);
    st.story134.seen[terrain]=[...new Set(seen134)];
  }
  return st.story134.seen[terrain];
}
function beastKingStory134(){
  const stage134=beastKingStage134(st.advLv101,st.beastKing134);
  if(!stage134) return "";
  if(stage134==="lv6") st.beastKing134.seen6=true;
  if(stage134==="lv10"){ st.beastKing134.seen6=true; st.beastKing134.seen10=true; }
  if(stage134==="summary"){ st.beastKing134.seen6=true; st.beastKing134.seen10=true; st.beastKing134.summarySeen=true; }
  save94();
  const text134=BEAST_KING134.lines[stage134];
  try{
    if(typeof wild104!=="undefined"&&wild104.open){ setNpc133(text134,"story"); return ""; }
  }catch{}
  return text134;
}
function mysteryLine117(){ const n=Math.min(2,st.helpers101.length); return STORY117.mystery[n]; }
const advHud = document.createElement("div"); advHud.id="advHud101"; document.body.appendChild(advHud);
let adv = { phase:"idle", dest:null, beast:null, beastHp:0, beastMax:0, helperMeshes:[], lastShot:0, lastBite:0, person132:null,
  gatherUntil:0, gatherMode:"slow", stuckAt:0, lastX:0, lastZ:0, mesh:null, markers:null, msg:"", rivalPrey:0, stuckSide:1 };
Object.defineProperty(adv,"hp",{enumerable:true,
  get(){ return clampHp132(st.advHp101); },
  set(v132){ st.advHp101=clampHp132(v132); save94(); }});
const avatar101 = () => window.__aenoScene?.getAvatar?.() || null;
const dist101 = (a,b) => Math.hypot(a.x-b.x, a.z-b.z);

function frameCheck132(mesh132, camera132){
  if (!mesh132 || !camera132) return false;
  if (mesh132.visible === false) return false;
  const pos132 = new THREE.Vector3();
  mesh132.getWorldPosition(pos132);
  pos132.y += 1.0;
  const ndc132 = pos132.clone().project(camera132);
  if (!inFrame132(ndc132)) return false;
  const px132 = (ndc132.x * 0.5 + 0.5) * innerWidth;
  const py132 = (-ndc132.y * 0.5 + 0.5) * innerHeight;
  const blockers132 = ["wildHud104","wildActions112","wildJoy104","advHud101"];
  for (const id132 of blockers132){
    const el132 = document.getElementById(id132);
    if (!el132 || el132.style.display === "none") continue;
    const r132 = el132.getBoundingClientRect();
    if (r132.width && px132 >= r132.left && px132 <= r132.right && py132 >= r132.top && py132 <= r132.bottom) return false;
  }
  return true;
}
function frameHint132(hero132, target132, label132){
  if (!hero132 || !target132) return "👀目標未入鏡，行近啲先";
  const dx132 = target132.x - hero132.position.x;
  const dz132 = target132.z - hero132.position.z;
  return "👀" + label132 + "未入鏡，唔可以隔空打／招攬。跟方向行近：" + dirHint132(dx132, dz132);
}
function advXp(amount, why){ const before117=st.advLv101; const r=gainXp101(st, amount); st.advLv101=r.advLv101; st.advXp101=r.advXp101; save94();
  const ms117=[5,10,15,20].find(l=>before117<l&&st.advLv101>=l);
  const up125=r.ups&&st.helpers101.length?" "+(STORY117.helperUp[st.helpers101[0].kind]||""):"";
  const kingLine134=r.ups?beastKingStory134():"";
  return `經驗+${amount}（${why}）Lv.${st.advLv101} ${st.advXp101}/${xpNeed101(st.advLv101)}${r.ups?" 🎉升級！":""}${up125}${ms117?" "+STORY117.milestone[ms117]:""}${kingLine134?" "+kingLine134:""}`; }
function advGrant(amount, source){ preGrant98(); const g=grantMaterials(st.eco, `adv101-${st.eco.dayKey}-${Date.now()}-${Math.floor(Math.random()*1e6)}`, Math.max(0,Math.floor(amount)||0), source);
  st.eco=g.state; st.materials+=g.granted; save94(); return g.granted; }
function autoDeliver110(source="auto110"){ // v110撳狩獵/遠征/近郊/返城即自動交貨,唔再叫已喺城嘅玩家「先返城」
  preGrant98();
  const plan=autoDeliverPlan110(st.advCarry101, st.pendingCarry110, ECO.dailyMaterialCap-st.eco.earnedToday);
  const granted=plan.granted>0?advGrant(plan.granted,source):0;
  st.advCarry101=plan.carry;
  st.pendingCarry110=plan.pending+(plan.granted-granted); // 入池少咗嘅留返倉庫,唔消失
  save94();
  return { ...plan, granted, carry:st.advCarry101, pending:st.pendingCarry110 }; }
function flushPending110(){ // 開面板(喺城)即將倉庫待交入池,跨日自動到帳,唔使再撳交貨
  if(!(st.pendingCarry110>0)) return 0;
  preGrant98();
  const plan=autoDeliverPlan110(0, st.pendingCarry110, ECO.dailyMaterialCap-st.eco.earnedToday);
  const granted=plan.granted>0?advGrant(plan.granted,"warehouse110"):0;
  st.pendingCarry110=plan.pending+(plan.granted-granted); save94(); return granted; }
const deliverMsg110=r=>(r&&(r.granted>0||r.movedToWarehouse>0))
  ? `🏠已自動交貨材料+${r.granted}${r.movedToWarehouse>0?`，今日池滿，${r.movedToWarehouse}卸入倉庫待交（明日自動入池）`:""}。`
  : (r&&r.carry>0?`🎒今日材料池同倉庫待交都滿，負重${r.carry}保留唔消失，明日自動入池；照入狩獵打獸遇人，採集只入剩餘負重位。`:""); // v118雙滿要有解釋,唔好冇反應似入唔到
let advHudHtml123="";
function advHudRender(){
  if (adv.phase==="idle" && !adv.msg) { advHud.style.display="none"; advHudHtml123=""; return; }
  advHud.style.display="block";
  const av=avatar101(), d=adv.dest;
  const distTxt = av&&d ? ` 距離${Math.round(dist101(av.position,d))}` : "";
  let html = `<b>🧭城外冒險 Lv.${st.advLv101}</b> 經驗${st.advXp101}/${xpNeed101(st.advLv101)} ❤️${Math.max(0,Math.round(adv.hp))} 🎒負重${st.advCarry101}/${CARRY_CAP101}<br>`;
  if (adv.msg) html += `<span style="color:#ffd166">${adv.msg}</span><br>`;
  const arrow107=(()=>{ if(!av) return ""; const t=adv.phase==="return"?{x:0,z:7}:d; if(!t) return "";
    const a=Math.atan2(t.x-av.position.x,t.z-av.position.z)-av.rotation.y;
    return ["⬆️","↗️","➡️","↘️","⬇️","↙️","⬅️","↖️"][Math.round(((a%(Math.PI*2))+Math.PI*2)%(Math.PI*2)/(Math.PI/4))%8]; })();
  if (adv.phase==="going") html += `${arrow107} 用左下搖桿帶主角自己行去${d.label}採${d.res}${distTxt}，唔會自動行<br><button id="advHunt118">🏹直接去野外狩獵</button><button class="alt101" id="advCancel101">取消冒險</button>`; // v118近郊行路唔係狩獵場,俾一撳直入出口唔卡住
  else if (adv.phase==="return") html += `${arrow107} 用搖桿帶主角行返城交貨，距離${av?Math.round(dist101(av.position,{x:0,z:7})):""}<br><button id="advHunt118">🏹直接去野外狩獵</button><button class="alt101" id="advCancel101">停低唔交住</button>`;
  else if (adv.phase==="at") html += `${d.label}到咗！搖桿帶主角行去發光採集點，行到自動採${d.res}<br>
    <button id="advHunt118">🏹直接去野外狩獵</button><button class="alt101" id="advHome101">🏠行返城交貨</button>`;
  else if (adv.phase==="fight" && adv.beast) html += adv.beast.kind==="mystery"
    ? `🥷神秘人物出現！血${adv.beastHp}/${adv.beastMax}（射到殘血俘虜認主，唔打死）<br>
    <button id="advShoot101">🔫射傷制服</button><button class="alt101" id="advRecruit101">🍖請食${recruitLabel143(st.advCarry101,st.materials).slice(2)}</button><button class="alt101" id="advFlee101">放佢走</button>`
    : adv.beast.kind==="rival"
    ? `🎯其他玩家追殺你！只射傷唔打死，邊個血跌到10%自動回城。對手血${adv.beastHp}/${adv.beastMax}<br>
    <button id="advShoot101">🔫開槍還擊</button><button class="alt101" id="advFlee101">🏃逃走（跌一半負重）</button>`
    : `${adv.beast.label}出現！獸血${adv.beastHp}/${adv.beastMax} 佢會咬你${st.helpers101.length?`，${st.helpers101.length}個幫手幫拖`:""}<br>
    <button id="advShoot101">🔫開槍射擊</button><button class="alt101" id="advFeed101">🍖餵食（材料-3）</button><button class="alt101" id="advFlee101">🏃逃走（跌一半負重）</button>`;
  if(html===advHudHtml123) return; advHudHtml123=html; // v123內容冇變唔重建innerHTML:300ms tick重建令「直接去野外狩獵」掣不停換新元素,手指/點按落唔中
  advHud.innerHTML = html;
  const on=(id,fn)=>{ const e=advHud.querySelector(id); if(e) e.onclick=fn; };
  on("#advCancel101", ()=>{ window.__aenoNav74?.cancel(); adv.phase="idle"; /*旗留到返近城先清,防取消即佔城外格*/ adv.msg="冒險取消，採到嘅材料保留"; advHudRender(); setTimeout(()=>{adv.msg="";advHudRender();},3500); });

  on("#advHunt118", ()=>huntPick125()); // v125直接去狩獵都先揀目的地
  on("#advHome101", advReturn); on("#advShoot101", advShoot); on("#advFeed101", advFeed); on("#advFlee101", advFlee); on("#advRecruit101", advRecruit);
}
function syncAdvHudHp147(){ // v147 advHud顯示中但頂欄血同存檔唔同就強制重繪:tick早退分支(滿血/phase/wild/begin過期)唔再凍結舊血;已同步零重建唔阻撳掣
  if(advHud.style.display!=="block") return;
  const m147=advHud.textContent.match(/❤️(\d+)/);
  if(!m147 || +m147[1]!==Math.round(adv.hp)){ advHudHtml123=""; advHudRender(); } }
{ const boot111=autoDeliver110("boot111"); // v111舊存檔一入遊戲(喺城)即自動卸貨入倉庫,唔使撳狩獵先卸(Peter v110真機仍卡)
  const m111=deliverMsg110(boot111); if(m111){ adv.msg=m111; advHudRender(); setTimeout(()=>{ if(adv.phase==="idle"){adv.msg="";advHudRender();} },6000); } }
function advMarkers(){ // 城外四個地標：光柱+光圈，玩家遠遠見到河/海/山/森林方向
  const sc=window.__aenoScene; if(!sc||adv.markers) return;
  const w=sc.getWorld?.(); adv.markers=new THREE.Group();
  const colors={river:0x4db8ff,sea:0x2ee6c8,mountain:0xffb35c,forest:0x7ed957};
  for(const d of DESTS101){ const y=w?.heightAt?w.heightAt(d.x,d.z):0;
    const ring=new THREE.Mesh(new THREE.TorusGeometry(2.2,0.12,8,32), new THREE.MeshBasicMaterial({color:colors[d.id]}));
    ring.rotation.x=Math.PI/2; ring.position.set(d.x,y+0.25,d.z);
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.35,0.7,14,10,1,true),
      new THREE.MeshBasicMaterial({color:colors[d.id],transparent:true,opacity:0.35,side:THREE.DoubleSide,depthWrite:false}));
    beam.position.set(d.x,y+7,d.z); adv.markers.add(ring,beam); }
  // v102 真地貌:河水帶蘆葦/海灘水面貝殼/山礦石錐晶體/森林樹群,唔再淨光柱雪地
  const M=(c,o={})=>toonMaterial(c,o);
  for(const d of DESTS101){ const y=w?.heightAt?w.heightAt(d.x,d.z):0, g=new THREE.Group(); g.position.set(d.x,y,d.z);
    if(d.id==="river"){ const water=new THREE.Mesh(new THREE.BoxGeometry(16,0.18,4.5),M(0x2e9be6,{transparent:true,opacity:0.85}));
      water.position.y=0.12; water.rotation.y=0.6; g.add(water);
      for(let i=0;i<10;i++){ const reed=new THREE.Mesh(new THREE.ConeGeometry(0.16,1.6,5),M(0x4da653));
        reed.position.set(-6+i*1.3,0.8,(i%2?2.6:-2.6)); g.add(reed); } }
    else if(d.id==="sea"){ const sand=new THREE.Mesh(new THREE.CylinderGeometry(7,7.6,0.35,24),M(0xf2d492)); sand.position.y=0.1; g.add(sand);
      const sea=new THREE.Mesh(new THREE.CylinderGeometry(6,6,0.22,24),M(0x1fb6c9,{transparent:true,opacity:0.88}));
      sea.position.set(3.5,0.22,0); g.add(sea);
      for(let i=0;i<8;i++){ const shell=new THREE.Mesh(new THREE.SphereGeometry(0.32,8,6),M(0xfff2d9));
        shell.scale.y=0.45; shell.position.set(-4+i*1.1,0.4,(i%3-1)*2.2); g.add(shell); } }
    else if(d.id==="mountain"){ for(let i=0;i<5;i++){ const rock=new THREE.Mesh(new THREE.ConeGeometry(2.2-i*0.25,4.5-i*0.5,7),M(0x7d8590));
        rock.position.set(-4+i*2,1.8,(i%2?2:-2)); g.add(rock); }
      for(let i=0;i<7;i++){ const cry=new THREE.Mesh(new THREE.OctahedronGeometry(0.45),M(i%2?0xb07fe8:0x53c8e8));
        cry.position.set(-3+i,0.7,(i%3-1)*2.4); g.add(cry); } }
    else { const tf131=[]; for(let i=0;i<9;i++) tf131.push({x:-5+(i%3)*5,y:0,z:-4+Math.floor(i/3)*4,rot:i*0.7,s:4.4+(i%3)*0.5});
      const addPine131=()=>{ const pine131=makeInstanced83("pine",tf131); if(!pine131) return false;
        pine131.traverse(o=>{o.frustumCulled=false;}); g.add(pine131);
        const shrub131=makeInstanced83("shrub",tf131.slice(0,5).map(t=>({x:t.x+1.6,y:0,z:t.z+1.2,rot:t.rot,s:1.6})));
        if(shrub131) g.add(shrub131);
        return true; };
      if(!addPine131()){ for(let i=0;i<9;i++){ const trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.3,1.4,6),painted(0x7a4a2b,"trunk"));
          const tx=tf131[i].x, tz=tf131[i].z; trunk.position.set(tx,0.7,tz); g.add(trunk);
          for(const off of [0,Math.PI/2]){ const crown=new THREE.Mesh(new THREE.PlaneGeometry(3.4,3.4),
            new THREE.MeshBasicMaterial({map:leafCardTexture(0x2e7d46,i%3),alphaTest:0.42,side:THREE.DoubleSide,toneMapped:false}));
            crown.position.set(tx,3.1,tz); crown.rotation.y=off+i*0.4; g.add(crown); } }
        whenModels83(["pine","shrub"],()=>{ if(!g.parent||g.userData.model131) return;
          const kids131=[...g.children]; kids131.forEach(c=>g.remove(c));
          if(addPine131()){ g.userData.model131=true; kids131.forEach(c=>dispose131(c)); }
          else kids131.forEach(c=>g.add(c)); }); } }
    if(d.id==="forest"){ const addTree28=()=>{ const t28=makeTree28("tree_demon",{h:6.2}); if(!t28) return false;
        t28.position.set(7.5,0,-6.5); t28.rotation.y=0.6; g.add(t28); return true; };
      if(!addTree28()) whenModels28(["spirit:tree_demon"],()=>{ if(g.parent) addTree28(); }); } // v172預置樹妖古樹，載唔到唔影響松樹
    g.traverse(o=>{o.castShadow=true;o.receiveShadow=true;}); adv.markers.add(g); }
  sc.scene.add(adv.markers);
}
const OUTLINE112=new THREE.MeshBasicMaterial({color:0x1a1024,side:THREE.BackSide});
function outlined112(mesh,scale=1.08){ const o=new THREE.Mesh(mesh.geometry,OUTLINE112); o.scale.setScalar(scale); o.name="outline112"; mesh.add(o); return mesh; }
function dispose131(root){ if(!root) return;
  root.traverse(o=>{ if(o.userData?.sharedEnv) return; // v141 flora/env cache唔誤殺，二次入場照用
    if(o.userData?.ctl83) o.userData.ctl83.dispose();
    if(o.isInstancedMesh) o.dispose();
    if(o.geometry&&!o.geometry.userData.shared83&&!o.geometry.userData.shared28&&!o.geometry.userData.sharedEnv) o.geometry.dispose();
    const ms131=Array.isArray(o.material)?o.material:(o.material?[o.material]:[]);
    ms131.forEach(m=>{ if(m&&!m.userData.shared83&&!m.userData.shared28&&!m.userData.sharedEnv&&m!==OUTLINE112) m.dispose(); }); }); }
function landBeast131(terrain,ctx){ const species131=["forest","mountain","snow","volcano"].includes(terrain)?"wolf":"fox";
  const h131=species131==="wolf"?1.45:1.25;
  const ctl131=makeSkinned83(species131,ctx?{h:h131,ctx}:{h:h131});
  if(!ctl131) return null;
  if(ctx&&ctl131.material){ const tint131={forest:0x7a5230,mountain:0xb06a35,river:0x3f8f7a,sea:0x3a7bd5,desert:0xc9a15a,volcano:0x3a2f33,snow:0xe8f2ff,grass:0x8a6a3a}[terrain];
    if(tint131) ctl131.material.color.setHex(tint131).lerp(new THREE.Color(0xffffff),0.55); }
  ctl131.play("walk",0);
  return ctl131; }
// v159 小遊戲特效：選擇性光暈（sprite，唔經composer避真機全黑）+命中粒子，分檔跟AenoMiniFX
let _glowTex159=null;
function glowTex159(){
  if(!_glowTex159){ const c=document.createElement("canvas"); c.width=c.height=128;
    const x=c.getContext("2d"), g=x.createRadialGradient(64,64,2,64,64,64);
    g.addColorStop(0,"rgba(255,255,255,1)"); g.addColorStop(.35,"rgba(255,255,255,.55)"); g.addColorStop(1,"rgba(255,255,255,0)");
    x.fillStyle=g; x.fillRect(0,0,128,128);
    _glowTex159=new THREE.CanvasTexture(c); }
  return _glowTex159;
}
function glowSprite159(colorHex,scale=1,opacity=.85){
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex159(),color:colorHex,transparent:true,opacity,depthWrite:false,blending:THREE.AdditiveBlending}));
  sp.scale.setScalar(scale); sp.name="miniFxGlow159"; return sp;
}
function burst159(scene,pos,colorHex,n=14){
  const count=window.AenoMiniFX?window.AenoMiniFX.particleCount(n):Math.ceil(n/2);
  if(!scene||!pos||count<=0) return;
  const geo=new THREE.BufferGeometry(), arr=new Float32Array(count*3), vel=[];
  for(let i=0;i<count;i++){ arr.set([pos.x,pos.y,pos.z],i*3);
    const a=Math.random()*Math.PI*2, e=(Math.random()-.3)*2.4, s=1.7+Math.random()*3.0;
    vel.push([Math.cos(a)*s,e,Math.sin(a)*s]); }
  geo.setAttribute("position",new THREE.BufferAttribute(arr,3));
  const mat=new THREE.PointsMaterial({map:glowTex159(),color:colorHex,size:.42,transparent:true,opacity:.95,depthWrite:false,blending:THREE.AdditiveBlending});
  const pts=new THREE.Points(geo,mat); pts.name="miniFxBurst159"; pts.frustumCulled=false; scene.add(pts);
  const t0=performance.now();
  const tick=()=>{ const age=(performance.now()-t0)/1000;
    if(age>.55||!pts.parent){ pts.parent?.remove(pts); geo.dispose(); mat.dispose(); return; }
    for(let i=0;i<count;i++){ arr[i*3]=pos.x+vel[i][0]*age; arr[i*3+1]=pos.y+vel[i][1]*age-2.2*age*age; arr[i*3+2]=pos.z+vel[i][2]*age; }
    geo.attributes.position.needsUpdate=true; mat.opacity=.95*(1-age/.55); requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
function gun134(scale134=1){
  const root134=new THREE.Group();
  root134.name="gunRoot134";
  const dark134=toonMaterial(0x2e3448);
  const steel134=toonMaterial(0x596579);
  const wood134=toonMaterial(0x8a5a2b);
  const gold134=toonMaterial(0xffd166);
  const add134=(mesh134,x134,y134,z134)=>{ mesh134.position.set(x134,y134,z134); root134.add(mesh134); return mesh134; };
  add134(outlined112(new THREE.Mesh(new THREE.BoxGeometry(0.17,0.2,0.62),dark134),1.05),0,0,0.05);
  const barrel134=new THREE.Mesh(new THREE.CylinderGeometry(0.055,0.055,0.62,10),steel134);
  barrel134.rotation.x=Math.PI/2;
  add134(outlined112(barrel134,1.08),0,0.04,0.62);
  const muzzle134=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.08,0.16,10),dark134);
  muzzle134.rotation.x=Math.PI/2;
  add134(muzzle134,0,0.04,0.96);
  const stock134=add134(outlined112(new THREE.Mesh(new THREE.BoxGeometry(0.15,0.3,0.44),wood134),1.05),0,-0.07,-0.4);
  stock134.rotation.x=0.18;
  const grip134=add134(new THREE.Mesh(new THREE.BoxGeometry(0.13,0.36,0.16),wood134),0,-0.27,-0.13);
  grip134.rotation.x=-0.35;
  const mag134=add134(outlined112(new THREE.Mesh(new THREE.BoxGeometry(0.13,0.4,0.19),steel134),1.05),0,-0.28,0.18);
  mag134.rotation.x=0.22;
  add134(new THREE.Mesh(new THREE.BoxGeometry(0.05,0.14,0.05),gold134),0,0.16,0.42);
  const sight134=add134(new THREE.Mesh(new THREE.TorusGeometry(0.06,0.02,8,18),gold134),0,0.24,0.42);
  sight134.name="gunSight134";
  const flash134=new THREE.Mesh(new THREE.ConeGeometry(0.17,0.42,10),new THREE.MeshBasicMaterial({color:0xffb020,transparent:true,opacity:0.95}));
  flash134.rotation.x=Math.PI/2;
  flash134.position.set(0,0.04,1.22);
  flash134.name="muzzleFlash134";
  flash134.visible=false;
  const glow159=glowSprite159(0xffb020,1.8,.95); glow159.position.copy(flash134.position); glow159.visible=false;
  root134.add(glow159); root134.userData.glow159=glow159;
  root134.add(flash134);
  root134.userData.flash134=flash134;
  root134.userData.muzzle134=flash134;
  root134.scale.setScalar(scale134);
  return root134;
}
function flashGun134(root134){
  const flash134=root134?.userData?.flash134;
  if(!flash134) return;
  flash134.visible=true;
  const glow159=root134?.userData?.glow159;
  if(glow159) glow159.visible=window.AenoMiniFX?.tier()!=="off";
  setTimeout(()=>{ flash134.visible=false; if(glow159) glow159.visible=false; },90);
}
function tracer134(scene134,from134,to134){
  if(!scene134||!from134||!to134) return;
  const geo134=new THREE.BufferGeometry().setFromPoints([from134.clone(),to134.clone()]);
  const line134=new THREE.Line(geo134,new THREE.LineBasicMaterial({color:0xffd166,transparent:true,opacity:0.95}));
  line134.name="tracer134";
  scene134.add(line134);
  const spark134=new THREE.Mesh(new THREE.OctahedronGeometry(0.22),new THREE.MeshBasicMaterial({color:0xff8c42,transparent:true,opacity:0.95}));
  spark134.position.copy(to134);
  spark134.name="hitSpark134";
  scene134.add(spark134);
  const glow159=window.AenoMiniFX?.tier()==="off"?null:glowSprite159(0xff8c42,2.4,.9);
  if(glow159){ glow159.position.copy(to134); scene134.add(glow159); }
  burst159(scene134,to134,0xffb35c,26);
  setTimeout(()=>{
    line134.parent?.remove(line134);
    spark134.parent?.remove(spark134);
    if(glow159){ glow159.parent?.remove(glow159); glow159.material.dispose(); }
    geo134.dispose();
    line134.material.dispose();
    spark134.geometry.dispose();
    spark134.material.dispose();
  },140);
}
function helperBeam149(scene149,from149,to149,colorHex=0x6ed4ff){
  if(!scene149||!from149||!to149) return;
  const dir=new THREE.Vector3().subVectors(to149,from149);
  const len=Math.max(0.1,dir.length());
  const beamGeo=new THREE.CylinderGeometry(0.032,0.052,len,6,1,true);
  beamGeo.rotateX(Math.PI/2);
  const beamMat=new THREE.MeshBasicMaterial({color:colorHex,transparent:true,opacity:0.92,depthWrite:false});
  const beam=new THREE.Mesh(beamGeo,beamMat);
  beam.position.copy(from149).addScaledVector(dir,0.5);
  beam.lookAt(to149);
  scene149.add(beam);
  const coreGeo=new THREE.OctahedronGeometry(0.24);
  const coreMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.95,depthWrite:false});
  const spark=new THREE.Mesh(coreGeo,coreMat);
  spark.position.copy(to149);
  scene149.add(spark);
  const haloGeo=new THREE.RingGeometry(0.12,0.34,16);
  const haloMat=new THREE.MeshBasicMaterial({color:colorHex,transparent:true,opacity:0.85,side:THREE.DoubleSide,depthWrite:false});
  const halo=new THREE.Mesh(haloGeo,haloMat);
  halo.position.copy(to149);
  halo.lookAt(from149);
  scene149.add(halo);
  const glow159=window.AenoMiniFX?.tier()==="off"?null:glowSprite159(colorHex,2.0,.85);
  if(glow159){ glow159.position.copy(to149); scene149.add(glow159); }
  burst159(scene149,to149,colorHex,18);
  setTimeout(()=>{
    beam.parent?.remove(beam); spark.parent?.remove(spark); halo.parent?.remove(halo);
    if(glow159){ glow159.parent?.remove(glow159); glow159.material.dispose(); }
    beamGeo.dispose(); beamMat.dispose();
    coreGeo.dispose(); coreMat.dispose();
    haloGeo.dispose(); haloMat.dispose();
  },180);
}
function healPulse149(scene149,pos149){
  if(!scene149||!pos149) return;
  const geo=new THREE.RingGeometry(0.65,1.02,28);
  const mat=new THREE.MeshBasicMaterial({color:0x6bffc6,transparent:true,opacity:0.85,side:THREE.DoubleSide,depthWrite:false});
  const ring=new THREE.Mesh(geo,mat);
  ring.rotation.x=-Math.PI/2;
  ring.position.set(pos149.x,pos149.y+0.12,pos149.z);
  scene149.add(ring);
  const t0=performance.now();
  const step=now=>{
    const u=Math.min(1,(now-t0)/650);
    ring.scale.setScalar(0.85+u*1.75);
    ring.position.y=pos149.y+0.12+u*0.85;
    mat.opacity=(1-u)*0.85;
    if(u<1) requestAnimationFrame(step);
    else { ring.parent?.remove(ring); geo.dispose(); mat.dispose(); }
  };
  requestAnimationFrame(step);
}
function wildFloatText149(wrap,camera,worldPos,text,color="#ffe066"){
  if(!wrap||!camera||!worldPos) return;
  try{
    const p=worldPos.clone().project(camera);
    if(p.z<-1||p.z>1) return;
    const x=(p.x*0.5+0.5)*innerWidth;
    const y=(-p.y*0.5+0.5)*innerHeight;
    const el=document.createElement("div");
    el.textContent=text;
    el.style.cssText=`position:fixed;left:${x}px;top:${y}px;transform:translate(-50%,-50%);z-index:76;pointer-events:none;font:900 17px/1 sans-serif;color:${color};text-shadow:0 2px 6px rgba(0,0,0,.85),0 0 8px rgba(0,0,0,.5);transition:transform .68s ease-out,opacity .68s ease-out;opacity:1;white-space:nowrap`;
    wrap.appendChild(el);
    requestAnimationFrame(()=>{
      el.style.transform="translate(-50%,-185%) scale(1.08)";
      el.style.opacity="0";
    });
    setTimeout(()=>el.remove(),720);
  }catch{}
}
const _animeFaceCache149 = {};
function makeAnimeFaceTex149(kind, S){
  if(_animeFaceCache149[kind]) return _animeFaceCache149[kind];
  const c=document.createElement("canvas"); c.width=512; c.height=512;
  const ctx=c.getContext("2d");
  const skinHex="#"+new THREE.Color(S.skin).getHexString();
  const eyeHex="#"+new THREE.Color(S.eye).getHexString();
  const eyeDark="#"+new THREE.Color(S.eye).multiplyScalar(0.45).getHexString();
  const eyeLite="#"+new THREE.Color(S.eye).lerp(new THREE.Color(0xffffff),0.52).getHexString();
  const hairHex="#"+new THREE.Color(S.hair).getHexString();
  ctx.fillStyle=skinHex; ctx.fillRect(0,0,512,512);
  // Subtle cel neck/cheek shadow
  const vg=ctx.createLinearGradient(0,180,0,460);
  vg.addColorStop(0,"rgba(255,255,255,0.06)");
  vg.addColorStop(0.75,"rgba(0,0,0,0)");
  vg.addColorStop(1,"rgba(180,100,90,0.12)");
  ctx.fillStyle=vg; ctx.fillRect(0,0,512,512);
  // Center front U = 0.5 (x=256)
  for(const sd of [-1,1]){
    const ex=256+sd*48, ey=262;
    // Soft blush oval
    const bl=ctx.createRadialGradient(ex+sd*12,ey+44,4,ex+sd*12,ey+44,28);
    bl.addColorStop(0,"rgba(244,132,146,0.48)");
    bl.addColorStop(1,"rgba(244,132,146,0)");
    ctx.fillStyle=bl; ctx.beginPath(); ctx.ellipse(ex+sd*12,ey+44,30,14,0,0,Math.PI*2); ctx.fill();
    // Sclera
    ctx.fillStyle="#ffffff";
    ctx.beginPath(); ctx.ellipse(ex,ey,24,27,0,0,Math.PI*2); ctx.fill();
    // Iris gradient
    const ig=ctx.createLinearGradient(ex,ey-24,ex,ey+24);
    ig.addColorStop(0,eyeDark); ig.addColorStop(0.45,eyeHex); ig.addColorStop(1,eyeLite);
    ctx.fillStyle=ig;
    ctx.beginPath(); ctx.ellipse(ex,ey+2,17,22,0,0,Math.PI*2); ctx.fill();
    // Pupil
    ctx.fillStyle="#141828";
    ctx.beginPath(); ctx.ellipse(ex,ey+1,8,11,0,0,Math.PI*2); ctx.fill();
    // Dual catchlights
    ctx.fillStyle="#ffffff";
    ctx.beginPath(); ctx.ellipse(ex-6,ey-8,6,5.5,0.2,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(ex+7,ey+11,3.2,0,Math.PI*2); ctx.fill();
    // Crisp dark upper lash
    ctx.strokeStyle="#1b1c2a"; ctx.lineWidth=7.5; ctx.lineCap="round";
    ctx.beginPath();
    ctx.moveTo(ex-sd*26,ey-10);
    ctx.quadraticCurveTo(ex,ey-32,ex+sd*27,ey-14);
    ctx.stroke();
    // Subtle lower lash
    ctx.lineWidth=2.4; ctx.strokeStyle="rgba(40,34,46,0.55)";
    ctx.beginPath(); ctx.arc(ex,ey+6,20,Math.PI*0.2,Math.PI*0.8); ctx.stroke();
    // Expressive eyebrow
    ctx.strokeStyle=hairHex; ctx.lineWidth=4.8;
    ctx.beginPath();
    ctx.moveTo(ex-sd*22,ey-44);
    ctx.quadraticCurveTo(ex,ey-52,ex+sd*23,ey-42);
    ctx.stroke();
  }
  // Tiny delicate anime nose & smile
  ctx.fillStyle="rgba(166,104,92,0.55)";
  ctx.beginPath(); ctx.arc(256,304,2.4,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle="#b85b62"; ctx.lineWidth=3.6; ctx.lineCap="round";
  ctx.beginPath(); ctx.arc(256,326,15,Math.PI*0.18,Math.PI*0.82); ctx.stroke();
  const tex=new THREE.CanvasTexture(c);
  tex.colorSpace=THREE.SRGBColorSpace;
  _animeFaceCache149[kind]=tex;
  return tex;
}
const HELPER_STYLE149={
  swordsman:{coat:0x2b4e9c,trim:0x1b2f5c,accent:0xd43d4d,gold:0xf4c95d,hair:0x29324a,eye:0x3b78e8,pants:0x20283d,skin:0xffe2cb,tracer:0x76d6ff,fireMs:1600},
  hunter:{coat:0x2d854b,trim:0x1b4d2c,accent:0x9c6234,gold:0xf0c95c,hair:0x6b4126,eye:0x3d9950,pants:0x2f3325,skin:0xffdfc7,tracer:0xb6ff6e,fireMs:1400},
  miner:{coat:0xc97b2a,trim:0x543822,accent:0x4a5768,gold:0xffcf5c,hair:0x4d3424,eye:0xa66328,pants:0x2d333d,skin:0xfddbbf,tracer:0xffbe54,fireMs:2050},
  healer:{coat:0x3ab8a2,trim:0xf4faf8,accent:0x66e8c2,gold:0xf2cc63,hair:0xd1f2eb,eye:0x2ea89a,pants:0x2d424b,skin:0xffe8d6,tracer:0x6bffd2,fireMs:2250}
};
function buildHelper3D149(kind="swordsman",seed=0,ctx="mainhelper"){
  // 優先沿用倉庫現有輕量 GLB（bob83/worker.glb.b64，3192面、卡通Toon+外框、idle/walk骨骼），未載完退回程序人仔；動物唔用 Humanoit
  const S=HELPER_STYLE149[kind]||HELPER_STYLE149.swordsman;
  const g=new THREE.Group(); g.name="helper3d149_"+kind;
  const coatMat=toonMaterial(S.coat);
  const accentMat=toonMaterial(S.accent);
  const goldMat=toonMaterial(S.gold);
  const gun=gun134(0.42);
  gun.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
  const ctl83=modelReady83("worker")?makeSkinned83("worker",{h:1.45,ctx}):null;
  if(ctl83){
    if(ctl83.material?.color){
      ctl83.material.color.lerp(new THREE.Color(S.coat),0.45);
      ctl83.material.needsUpdate=true;
    }
    ctl83.play("idle",0);
    g.add(ctl83.object);
    const gunPivot=new THREE.Group(); gunPivot.position.set(0.28,0.88,0.08);
    gun.position.set(0,0.01,0.22);
    gunPivot.add(gun);
    g.add(gunPivot);
    let healGlow=null;
    if(kind==="healer"){
      const halo=new THREE.Group(); halo.position.set(0,1.76,0);
      const gem=new THREE.Mesh(new THREE.OctahedronGeometry(0.085),new THREE.MeshBasicMaterial({color:0x6bffd2}));
      const ring1=new THREE.Mesh(new THREE.TorusGeometry(0.16,0.015,6,18),goldMat);
      ring1.rotation.x=Math.PI/2;
      halo.add(gem,ring1); g.add(halo);
      healGlow=halo;
    }
    const roleRing=new THREE.Mesh(new THREE.RingGeometry(0.38,0.48,22),new THREE.MeshBasicMaterial({color:S.accent,transparent:true,opacity:0.72,side:THREE.DoubleSide,depthWrite:false}));
    roleRing.rotation.x=-Math.PI/2; roleRing.position.y=0.035; g.add(roleRing);
    const sh=new THREE.Mesh(new THREE.PlaneGeometry(1.15,1.15),new THREE.MeshBasicMaterial({map:softShadowTex137(),transparent:true,depthWrite:false,opacity:0.55}));
    sh.rotation.x=-Math.PI/2; sh.position.y=0.025; g.add(sh);
    g.userData={
      kind149:kind, body:ctl83.object, ctl83, gunPivot, gun117:gun, healGlow,
      tracerColor:S.tracer, fireMs:S.fireMs,
      nextFire149:Date.now()+900+seed*420,
      nextHeal149:Date.now()+2600+seed*600,
      recoilUntil149:0, phase149:seed*1.7, lastAnimMs157:Date.now()
    };
    return g;
  }
  const trimMat=toonMaterial(S.trim);
  const skinMat=toonMaterial(S.skin);
  const hairMat=toonMaterial(S.hair);
  const pantsMat=toonMaterial(S.pants);
  const bootMat=toonMaterial(0x2d2119);
  const faceMat=new THREE.MeshBasicMaterial({map:makeAnimeFaceTex149(kind,S)});
  const body=new THREE.Group(); g.add(body);
  // Slender legs + crisp boots
  const makeLeg=sx=>{
    const p=new THREE.Group(); p.position.set(sx*0.115,0.72,0);
    const leg=new THREE.Mesh(new THREE.CapsuleGeometry(0.068,0.46,5,10),pantsMat);
    leg.position.y=-0.31; leg.castShadow=true; p.add(outlined112(leg,1.05));
    const boot=new THREE.Mesh(new THREE.CapsuleGeometry(0.066,0.12,4,8),bootMat);
    boot.rotation.x=Math.PI/2; boot.position.set(0,-0.65,0.045); boot.castShadow=true; p.add(outlined112(boot,1.05));
    body.add(p); return p;
  };
  const legL=makeLeg(-1), legR=makeLeg(1);
  // Fitted A-line tunic/robe
  const skirtPts=kind==="healer"
    ? [new THREE.Vector2(0,0),new THREE.Vector2(0.36,0),new THREE.Vector2(0.31,0.16),new THREE.Vector2(0.22,0.46),new THREE.Vector2(0.16,0.62),new THREE.Vector2(0,0.62)]
    : [new THREE.Vector2(0,0),new THREE.Vector2(0.30,0),new THREE.Vector2(0.25,0.16),new THREE.Vector2(0.19,0.42),new THREE.Vector2(0.15,0.56),new THREE.Vector2(0,0.56)];
  const skirt=new THREE.Mesh(new THREE.LatheGeometry(skirtPts,16),kind==="healer"?trimMat:coatMat);
  skirt.position.y=0.42; skirt.castShadow=true; skirt.receiveShadow=true; body.add(outlined112(skirt,1.035));
  const hemRing=new THREE.Mesh(new THREE.TorusGeometry(kind==="healer"?0.34:0.28,0.018,6,18),kind==="healer"?coatMat:goldMat);
  hemRing.rotation.x=Math.PI/2; hemRing.position.y=0.47; body.add(hemRing);
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(0.155,0.34,6,12),coatMat);
  torso.position.y=1.08; torso.scale.set(1.06,1.0,0.74); torso.castShadow=true; body.add(outlined112(torso,1.04));
  const belt=new THREE.Mesh(new THREE.TorusGeometry(0.165,0.022,6,16),accentMat);
  belt.rotation.x=Math.PI/2; belt.scale.set(1.04,0.76,1); belt.position.y=0.92; body.add(belt);
  const buckle=new THREE.Mesh(new THREE.BoxGeometry(0.08,0.07,0.04),goldMat);
  buckle.position.set(0,0.92,0.145); body.add(buckle);
  const cape=new THREE.Mesh(new THREE.ConeGeometry(0.27,0.32,12),kind==="healer"?coatMat:trimMat);
  cape.position.set(0,1.22,-0.04); cape.scale.set(1.05,1.0,0.78); cape.castShadow=true; body.add(outlined112(cape,1.035));
  // Slender neck
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(0.048,0.056,0.12,8),skinMat);
  neck.position.y=1.34; body.add(neck);
  // Left arm (swings or carries healer crystal staff)
  const armL=new THREE.Group(); armL.position.set(-0.22,1.24,0);
  const alMesh=new THREE.Mesh(new THREE.CapsuleGeometry(0.052,0.36,5,10),coatMat);
  alMesh.position.set(0,-0.22,0.01); alMesh.castShadow=true; armL.add(outlined112(alMesh,1.05));
  const handL=new THREE.Mesh(new THREE.SphereGeometry(0.052,8,8),skinMat);
  handL.position.set(0,-0.44,0.02); armL.add(handL);
  body.add(armL);
  // Right weapon arm pivot with compact cel-shaded rifle (aims cleanly along +Z)
  const gunPivot=new THREE.Group(); gunPivot.position.set(0.23,1.16,0.04);
  const arMesh=new THREE.Mesh(new THREE.CapsuleGeometry(0.052,0.30,5,10),coatMat);
  arMesh.rotation.x=Math.PI/2; arMesh.position.set(0,0,0.13); arMesh.castShadow=true; gunPivot.add(outlined112(arMesh,1.05));
  const handR=new THREE.Mesh(new THREE.SphereGeometry(0.052,8,8),skinMat);
  handR.position.set(0,-0.01,0.29); gunPivot.add(handR);
  gun.position.set(0,0.015,0.36);
  gunPivot.add(gun);
  body.add(gunPivot);
  // Role-specific back & side gear
  let healGlow=null;
  if(kind==="swordsman"){
    const scabbard=new THREE.Mesh(new THREE.BoxGeometry(0.045,1.04,0.09),trimMat);
    scabbard.position.set(-0.06,1.10,-0.19); scabbard.rotation.z=0.52; scabbard.castShadow=true; body.add(outlined112(scabbard,1.05));
    const hilt=new THREE.Mesh(new THREE.CylinderGeometry(0.022,0.022,0.24,8),goldMat);
    hilt.position.set(0.25,1.56,-0.19); hilt.rotation.z=0.52; body.add(hilt);
  } else if(kind==="hunter"){
    const quiver=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.055,0.54,8),accentMat);
    quiver.position.set(-0.08,1.16,-0.19); quiver.rotation.z=-0.42; quiver.castShadow=true; body.add(outlined112(quiver,1.05));
    for(let a=0;a<3;a++){
      const fle=new THREE.Mesh(new THREE.ConeGeometry(0.025,0.10,6),goldMat);
      fle.position.set(-0.21+a*0.032,1.43+a*0.018,-0.19); fle.rotation.z=-0.42; body.add(fle);
    }
  } else if(kind==="miner"){
    const pack=new THREE.Mesh(new THREE.BoxGeometry(0.32,0.36,0.16),accentMat);
    pack.position.set(0,1.10,-0.19); pack.castShadow=true; body.add(outlined112(pack,1.04));
    const pick=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.02,0.68,6),toonMaterial(0x7a5230));
    pick.position.set(0.08,1.14,-0.28); pick.rotation.z=-0.58; body.add(pick);
  } else if(kind==="healer"){
    const staff=new THREE.Mesh(new THREE.CylinderGeometry(0.022,0.028,1.48,8),goldMat);
    staff.position.set(-0.06,-0.08,0.08); staff.rotation.x=0.18; armL.add(staff);
    const halo=new THREE.Group(); halo.position.set(-0.06,0.68,0.22);
    const gem=new THREE.Mesh(new THREE.OctahedronGeometry(0.095),new THREE.MeshBasicMaterial({color:0x6bffd2}));
    const ring1=new THREE.Mesh(new THREE.TorusGeometry(0.145,0.014,6,18),goldMat);
    const ring2=new THREE.Mesh(new THREE.TorusGeometry(0.185,0.011,6,18),new THREE.MeshBasicMaterial({color:0x9effea}));
    ring2.rotation.x=Math.PI/2.4;
    halo.add(gem,ring1,ring2); armL.add(halo);
    healGlow=halo;
  }
  // Anime head with painted face CanvasTexture oriented strictly toward +Z
  const head=new THREE.Group(); head.position.set(0,1.53,0);
  const skull=new THREE.Mesh(new THREE.SphereGeometry(0.185,20,16),faceMat);
  skull.scale.set(0.98,1.02,0.92);
  skull.rotation.y=-Math.PI/2;
  skull.castShadow=true; head.add(outlined112(skull,1.035));
  const hairCap=new THREE.Mesh(new THREE.SphereGeometry(0.215,18,14,0,Math.PI*2,0,Math.PI*0.66),hairMat);
  hairCap.scale.set(1.01,0.96,1.04); hairCap.position.set(0,0.04,-0.025); hairCap.castShadow=true; head.add(outlined112(hairCap,1.035));
  const backHair=new THREE.Mesh(new THREE.ConeGeometry(0.20,kind==="healer"?0.56:0.34,12),hairMat);
  backHair.scale.set(1.04,1.0,0.52); backHair.position.set(0,kind==="healer"?-0.21:-0.08,-0.15); backHair.rotation.x=Math.PI-0.14; backHair.castShadow=true; head.add(outlined112(backHair,1.035));
  for(const sx of [-1,1]){
    const sideLock=new THREE.Mesh(new THREE.ConeGeometry(0.052,kind==="healer"?0.38:0.27,8),hairMat);
    sideLock.scale.set(0.85,1.0,0.56); sideLock.position.set(sx*0.165,-0.06,0.055);
    sideLock.rotation.order="YXZ"; sideLock.rotation.set(Math.PI+0.04,sx*0.2,sx*0.09); head.add(outlined112(sideLock,1.03));
  }
  for(const [bx,by,bz,br,bh,brz,bry] of [[0,0.10,0.186,0.036,0.15,0.02,0],[-0.058,0.105,0.178,0.04,0.145,0.12,-0.22],[0.058,0.105,0.178,0.04,0.145,-0.12,0.22],[-0.115,0.082,0.152,0.042,0.17,0.18,-0.46],[0.115,0.082,0.152,0.042,0.17,-0.18,0.46]]){
    const bang=new THREE.Mesh(new THREE.ConeGeometry(br,bh,7),hairMat);
    bang.scale.set(1,1,0.40); bang.position.set(bx,by,bz);
    bang.rotation.order="YXZ"; bang.rotation.set(Math.PI+0.04,bry,brz); head.add(bang);
  }
  if(kind==="miner"){
    const helm=new THREE.Mesh(new THREE.SphereGeometry(0.228,16,12,0,Math.PI*2,0,Math.PI*0.58),goldMat);
    helm.position.set(0,0.08,0); head.add(outlined112(helm,1.035));
    const lamp=new THREE.Mesh(new THREE.CylinderGeometry(0.042,0.048,0.05,10),new THREE.MeshBasicMaterial({color:0xfff6b0}));
    lamp.rotation.x=Math.PI/2; lamp.position.set(0,0.155,0.225); head.add(lamp);
  } else if(kind==="hunter"){
    const beret=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.195,0.08,14),trimMat);
    beret.position.set(-0.015,0.215,-0.015); beret.rotation.z=0.14; head.add(outlined112(beret,1.035));
    const feather=new THREE.Mesh(new THREE.ConeGeometry(0.032,0.22,6),goldMat);
    feather.position.set(0.18,0.275,0.03); feather.rotation.z=-0.52; head.add(feather);
  } else if(kind==="healer"){
    const band=new THREE.Mesh(new THREE.TorusGeometry(0.205,0.02,6,18,Math.PI),goldMat);
    band.position.set(0,0.13,0.02); band.rotation.x=-0.35; head.add(band);
  } else if(kind==="swordsman"){
    const band=new THREE.Mesh(new THREE.TorusGeometry(0.212,0.02,6,18),accentMat);
    band.rotation.x=Math.PI/2+0.12; band.position.set(0,0.14,0); head.add(band);
  }
  body.add(head);
  const sh=new THREE.Mesh(new THREE.PlaneGeometry(1.3,1.3),new THREE.MeshBasicMaterial({map:softShadowTex137(),transparent:true,depthWrite:false,opacity:0.62}));
  sh.rotation.x=-Math.PI/2; sh.position.y=0.025; g.add(sh);
  g.userData={
    kind149:kind, body, head, cape, armL, legL, legR, gunPivot, gun117:gun, healGlow,
    tracerColor:S.tracer, fireMs:S.fireMs,
    nextFire149:Date.now()+900+seed*420,
    nextHeal149:Date.now()+2600+seed*600,
    recoilUntil149:0, phase149:seed*1.7
  };
  return g;
}
function animateHelper3D149(g,now,moving=false,combat=false){
  const u=g?.userData; if(!u?.body) return;
  const t=now/1000+u.phase149;
  if(u.ctl83){
    const dt=Math.min(0.05,Math.max(0.001,(now-(u.lastAnimMs157||now))/1000));
    u.lastAnimMs157=now;
    u.ctl83.play(moving?"walk":"idle");
    u.ctl83.update(dt);
  } else {
    u.body.position.y=moving?Math.abs(Math.sin(t*8.5))*0.065:Math.sin(t*2.4)*0.02;
    if(u.head) u.head.rotation.z=Math.sin(t*1.9)*0.035;
    if(u.legL&&u.legR){
      const sw=moving?Math.sin(t*8.5)*0.48:0;
      u.legL.rotation.x=sw; u.legR.rotation.x=-sw;
      u.armL.rotation.x=combat?-0.18:(-sw*0.75);
    }
  }
  if(u.gunPivot){
    const rec=u.recoilUntil149&&Date.now()<u.recoilUntil149?((u.recoilUntil149-Date.now())/180):0;
    if(combat){
      u.gunPivot.position.z=0.08-rec*0.14;
      u.gunPivot.rotation.x=-rec*0.16;
    } else {
      u.gunPivot.position.z=0.08;
      u.gunPivot.rotation.x=0.42+Math.sin(t*2.4)*0.03;
    }
  }
  if(u.healGlow){
    u.healGlow.rotation.y=t*2.2;
    u.healGlow.scale.setScalar(0.92+Math.sin(t*3.8)*0.12);
  }
}
const ARCH_LABEL176={predator:"🐺掠食獸",herbivore:"🦌草食獸",burrower:"🦡穴居獸",dragon:"🐉異龍",insect:"🪲異蟲",primate:"🦍猿獸",bird:"🦅飛禽",aquatic:"🦈海獸"};
function beastPlate131(g,kind,label134){ const cv131=document.createElement("canvas"); cv131.width=256; cv131.height=64;
  const cx131=cv131.getContext("2d"); cx131.fillStyle="rgba(10,16,36,.82)"; cx131.fillRect(28,8,200,44);
  cx131.strokeStyle="#ffd166"; cx131.lineWidth=4; cx131.strokeRect(28,8,200,44);
  cx131.fillStyle="#fff"; cx131.font="bold 30px sans-serif"; cx131.textAlign="center";
  cx131.fillText(label134||ARCH_LABEL176[kind]||(kind==="bird"?"🦅飛禽":kind==="sea"?"🦈海獸":"🐺走獸"),128,42);
  const plate131=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv131),transparent:true,depthTest:false}));
  plate131.scale.set(2.0,0.5,1); plate131.position.y=kind==="bird"?4.1:2.35; g.add(plate131); }
let _softShadowTex137 = null;
function softShadowTex137(){
  if(_softShadowTex137) return _softShadowTex137;
  const c=document.createElement("canvas"); c.width=c.height=128;
  const ctx=c.getContext("2d");
  const g=ctx.createRadialGradient(64,64,6,64,64,62);
  g.addColorStop(0,"rgba(12,18,32,0.52)");
  g.addColorStop(0.55,"rgba(12,18,32,0.22)");
  g.addColorStop(1,"rgba(12,18,32,0)");
  ctx.fillStyle=g; ctx.fillRect(0,0,128,128);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace;
  _softShadowTex137=t; return t;
}
function isSoftwareGl137(){
  try{
    const gl=document.createElement("canvas").getContext("webgl2");
    if(!gl) return true;
    const ext=gl.getExtension("WEBGL_debug_renderer_info");
    const gpu=String(gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||"");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }catch{ return false; }
}
function makeSkyEnv137(renderer,topHex,midHex,botHex,sunHex){
  try{
    const c=document.createElement("canvas"); c.width=256; c.height=128;
    const ctx=c.getContext("2d");
    const g=ctx.createLinearGradient(0,0,0,128);
    const tc="#"+new THREE.Color(topHex).getHexString();
    const mc="#"+new THREE.Color(midHex).getHexString();
    const bc="#"+new THREE.Color(botHex).getHexString();
    g.addColorStop(0,tc); g.addColorStop(0.45,mc); g.addColorStop(0.56,bc); g.addColorStop(1,"#423a33");
    ctx.fillStyle=g; ctx.fillRect(0,0,256,128);
    const sc=new THREE.Color(sunHex);
    const sg=ctx.createRadialGradient(184,38,2,184,38,38);
    sg.addColorStop(0,"rgba(255,252,240,0.95)");
    sg.addColorStop(0.35,`rgba(${Math.round(sc.r*255)},${Math.round(sc.g*255)},${Math.round(sc.b*255)},0.55)`);
    sg.addColorStop(1,"rgba(255,240,210,0)");
    ctx.fillStyle=sg; ctx.fillRect(0,0,256,128);
    const eq=new THREE.CanvasTexture(c);
    eq.mapping=THREE.EquirectangularReflectionMapping;
    eq.colorSpace=THREE.SRGBColorSpace;
    const pmrem=new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const rt=pmrem.fromEquirectangular(eq);
    eq.dispose(); pmrem.dispose();
    return rt.texture;
  }catch{ return null; }
}
function makeEnhancedSky137(topHex,midHex,horizonHex,sunDir,sunCol){
  const mat=new THREE.ShaderMaterial({
    uniforms:{
      uTop:{value:new THREE.Color(topHex)},
      uMid:{value:new THREE.Color(midHex)},
      uHorizon:{value:new THREE.Color(horizonHex)},
      uSunDir:{value:sunDir.clone().normalize()},
      uSunCol:{value:new THREE.Color(sunCol)},
      uTime:{value:0}
    },
    vertexShader:`varying vec3 vDir;
      void main(){
        vDir=normalize(position);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon;
      uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uTime;
      varying vec3 vDir;
      float h137(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123); }
      float n137(vec2 p){
        vec2 i=floor(p), f=fract(p);
        vec2 u=f*f*(3.0-2.0*f);
        return mix(mix(h137(i),h137(i+vec2(1.0,0.0)),u.x),mix(h137(i+vec2(0.0,1.0)),h137(i+vec2(1.0,1.0)),u.x),u.y);
      }
      float fbm137(vec2 p){
        float s=0.0, a=0.5;
        for(int i=0;i<4;i++){ s+=a*n137(p); p=p*2.04+vec2(1.7,9.2); a*=0.5; }
        return s;
      }
      void main(){
        vec3 d=normalize(vDir);
        float y=clamp(d.y,0.0,1.0);
        vec3 col=mix(uHorizon,uMid,smoothstep(0.0,0.14,y));
        col=mix(col,uTop,smoothstep(0.10,0.48,y));
        float sunDot=max(dot(d,normalize(uSunDir)),0.0);
        float halo=pow(sunDot,12.0)*0.28+pow(sunDot,72.0)*0.48;
        float disc=smoothstep(0.9962,0.9990,sunDot);
        col+=uSunCol*halo+vec3(1.15,1.12,1.02)*disc*1.1;
        if(d.y>0.015){
          vec2 cuv=d.xz/(d.y+0.24)*1.15+vec2(uTime*0.008,-uTime*0.003);
          float cl=fbm137(cuv);
          float clDetail=fbm137(cuv*2.35-vec2(uTime*0.012,1.7));
          float density=cl*0.72+clDetail*0.28;
          float horizonMask=smoothstep(0.015,0.095,y)*(1.0-smoothstep(0.58,0.92,y));
          float mask=smoothstep(0.47,0.63,density)*horizonMask;
          float puffTop=fbm137(cuv+vec2(0.06,0.08));
          float lit=smoothstep(-0.08,0.14,puffTop-cl+0.08);
          vec3 cloudShade=mix(vec3(0.74,0.88,1.02),uHorizon*1.02,0.28);
          vec3 cloudBright=mix(vec3(1.18,1.19,1.22),vec3(1.24,1.19,1.08),sunDot*0.35);
          vec3 cloudCol=mix(cloudShade,cloudBright,clamp(lit*0.75+0.25,0.0,1.0));
          col=mix(col,cloudCol,mask*0.9);
          float wisp=smoothstep(0.56,0.74,fbm137(cuv*0.75+vec2(3.1,-1.4)))*smoothstep(0.015,0.06,y)*(1.0-smoothstep(0.12,0.28,y));
          col=mix(col,vec3(1.06,1.1,1.16),wisp*0.36);
        }
        float band=1.0-smoothstep(0.0,0.075,abs(d.y));
        col=mix(col,uHorizon*1.06,band*0.52);
        gl_FragColor=vec4(col,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side:THREE.BackSide,
    depthWrite:false,
    fog:false
  });
  const dome=new THREE.Mesh(new THREE.SphereGeometry(240,36,24),mat);
  dome.renderOrder=-2; dome.frustumCulled=false; dome.name="skyDome137";
  return dome;
}
function makeTerrainGroundMat137(terrain,baseHex,maxAniso=4){
  const W=512, H=512;
  const ac=document.createElement("canvas"); ac.width=W; ac.height=H;
  const ax=ac.getContext("2d");
  const bc=document.createElement("canvas"); bc.width=W; bc.height=H;
  const bx=bc.getContext("2d");
  const base=new THREE.Color(baseHex);
  const r0=Math.round(base.r*255), g0=Math.round(base.g*255), b0=Math.round(base.b*255);
  const tint=(dr,dg,db,a=1)=>`rgba(${Math.max(0,Math.min(255,r0+dr))},${Math.max(0,Math.min(255,g0+dg))},${Math.max(0,Math.min(255,b0+db))},${a})`;
  ax.fillStyle=tint(0,0,0); ax.fillRect(0,0,W,H);
  bx.fillStyle="rgb(128,128,128)"; bx.fillRect(0,0,W,H);
  let seed=terrain.length*131+42;
  const rnd=()=>{ seed=(seed*16807)%2147483647; return seed/2147483647; };
  if(terrain==="sea"||terrain==="desert"){
    // Subtle multi-frequency wind ripples
    for(let y=0;y<H;y+=4){
      const wv=Math.sin(y/H*Math.PI*24)*9+Math.cos(y/H*Math.PI*12)*5;
      const shade=Math.round(wv);
      ax.fillStyle=tint(shade,Math.round(shade*0.88),Math.round(shade*0.58),0.28);
      ax.beginPath();
      for(let x=0;x<=W;x+=16){
        const wy=y+Math.sin(x/W*Math.PI*8+y*0.025)*2.6;
        if(x===0) ax.moveTo(x,wy); else ax.lineTo(x,wy);
      }
      ax.lineTo(W,y+4); ax.lineTo(0,y+4); ax.closePath(); ax.fill();
      bx.fillStyle=`rgb(${128+shade*2},${128+shade*2},${128+shade*2})`;
      bx.fillRect(0,y,W,2);
    }
    // Fine natural sand grains (no oversized dots)
    for(let i=0;i<5200;i++){
      const x=rnd()*W, y=rnd()*H, sz=rnd()>0.9?2:1, d=(rnd()-0.5)*28;
      ax.fillStyle=tint(d,Math.round(d*0.9),Math.round(d*0.72),0.36);
      ax.fillRect(x,y,sz,sz);
      const bv=Math.max(70,Math.min(185,128+d*1.4));
      bx.fillStyle=`rgb(${bv},${bv},${bv})`; bx.fillRect(x,y,sz,sz);
    }
    if(terrain==="sea"){
      for(let i=0;i<180;i++){
        const x=rnd()*W, y=rnd()*H;
        ax.fillStyle=rnd()>0.55?"rgba(255,250,235,0.42)":"rgba(176,154,122,0.34)";
        ax.fillRect(x,y,1.5,1.5);
      }
    }
  } else {
    for(let i=0;i<420;i++){
      const x=rnd()*W, y=rnd()*H, r=14+rnd()*38, d=(rnd()-0.48)*46; // v142地面色斑對比加強
      const gr=ax.createRadialGradient(x,y,2,x,y,r);
      gr.addColorStop(0,tint(d,Math.round(d*1.05),Math.round(d*0.75),0.44));
      gr.addColorStop(1,tint(0,0,0,0));
      ax.fillStyle=gr; ax.fillRect(x-r,y-r,r*2,r*2);
      const bv=Math.max(60,Math.min(200,128+d*1.4));
      bx.fillStyle=`rgba(${bv},${bv},${bv},0.2)`; bx.beginPath(); bx.arc(x,y,r*0.55,0,Math.PI*2); bx.fill();
    }
    for(let i=0;i<2800;i++){
      const x=rnd()*W, y=rnd()*H, len=3+rnd()*7, d=(rnd()-0.45)*36;
      ax.strokeStyle=tint(d,Math.round(d*1.12),Math.round(d*0.7),0.36);
      ax.lineWidth=1+rnd()*1.3;
      ax.beginPath(); ax.moveTo(x,y); ax.lineTo(x+(rnd()-0.5)*4,y-len); ax.stroke();
    }
  }
  const rep=terrain==="sea"||terrain==="desert"?24:20; // v142紋理格細啲，近景有變化
  const map=new THREE.CanvasTexture(ac);
  map.wrapS=map.wrapT=THREE.RepeatWrapping; map.repeat.set(rep,rep);
  map.colorSpace=THREE.SRGBColorSpace; map.anisotropy=maxAniso;
  const bump=new THREE.CanvasTexture(bc);
  bump.wrapS=bump.wrapT=THREE.RepeatWrapping; bump.repeat.set(rep,rep);
  bump.anisotropy=maxAniso;
  return new THREE.MeshStandardMaterial({
    map,
    bumpMap:bump,
    bumpScale:terrain==="sea"||terrain==="desert"?0.09:0.15,
    roughness:terrain==="snow"?0.72:terrain==="sea"?0.88:0.9,
    metalness:0.0,
    envMapIntensity:terrain==="snow"?0.8:0.38
  });
}
function makeWaterMat137(isRiver,horizonHex,sunDir,sunCol){
  return new THREE.ShaderMaterial({
    uniforms:{
      uTime:{value:0},
      uIsRiver:{value:isRiver?1.0:0.0},
      uShallow:{value:new THREE.Color(isRiver?0x49c6cf:0x39cbe0)},
      uDeep:{value:new THREE.Color(isRiver?0x1f7ca8:0x1162b0)},
      uSky:{value:new THREE.Color(horizonHex)},
      uSunDir:{value:sunDir.clone().normalize()},
      uSunCol:{value:new THREE.Color(sunCol)}
    },
    vertexShader:`uniform float uTime;
      varying vec2 vUv; varying vec3 vWorld;
      void main(){
        vUv=uv;
        vec3 p=position;
        p.z+=sin(p.x*0.35+uTime*1.35)*0.055+cos(p.y*0.55-uTime*1.05)*0.04;
        vec4 wp=modelMatrix*vec4(p,1.0);
        vWorld=wp.xyz;
        gl_Position=projectionMatrix*viewMatrix*wp;
      }`,
    fragmentShader:`uniform float uTime; uniform float uIsRiver; uniform vec3 uShallow; uniform vec3 uDeep;
      uniform vec3 uSky; uniform vec3 uSunDir; uniform vec3 uSunCol;
      varying vec2 vUv; varying vec3 vWorld;
      float hashW(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noiseW(vec2 p){
        vec2 i=floor(p), f=fract(p);
        vec2 u=f*f*(3.0-2.0*f);
        return mix(mix(hashW(i),hashW(i+vec2(1.0,0.0)),u.x),mix(hashW(i+vec2(0.0,1.0)),hashW(i+vec2(1.0,1.0)),u.x),u.y);
      }
      void main(){
        float shoreZ=max(0.0,4.0-vWorld.z);
        float depthRiver=clamp(vUv.y,0.0,1.0);
        float depthSea=clamp(shoreZ/52.0,0.0,1.0);
        float depthT=mix(depthSea,depthRiver,uIsRiver);
        vec2 wuv=vWorld.xz*0.18;
        float r1=noiseW(wuv*2.2+vec2(uTime*0.18,uTime*0.09));
        float r2=noiseW(wuv*3.8-vec2(uTime*0.14,-uTime*0.21));
        float rip=r1*0.55+r2*0.45;
        vec3 base=mix(uShallow,uDeep,smoothstep(0.06,0.72,depthT));
        base=mix(base,uShallow*1.2,smoothstep(0.58,0.88,rip)*0.22);
        vec3 n=normalize(vec3((r1-0.5)*0.22,1.0,(r2-0.5)*0.22));
        vec3 viewDir=normalize(cameraPosition-vWorld);
        float fres=pow(1.0-max(dot(viewDir,n),0.0),3.2);
        vec3 col=mix(base,uSky*1.02,clamp(fres*0.58,0.0,0.58));
        vec3 halfV=normalize(normalize(uSunDir)+viewDir);
        float spec=pow(max(dot(n,halfV),0.0),96.0);
        col+=uSunCol*spec*1.25;
        float shoreWave=sin(vWorld.x*0.22+uTime*1.2)*0.02+sin(vWorld.x*0.53-uTime*1.7)*0.012;
        float foamRiver=smoothstep(0.84,0.96,1.0-vUv.y+shoreWave);
        float foamSea=1.0-smoothstep(1.0,4.8,shoreZ+shoreWave*26.0);
        float foamBand=mix(foamSea,foamRiver,uIsRiver)*(0.55+0.45*noiseW(vec2(vWorld.x*0.55,uTime*0.6)));
        float crest=smoothstep(0.76,0.93,rip)*smoothstep(0.22,0.78,depthT)*0.24;
        col=mix(col,vec3(0.96,0.995,1.0),clamp(foamBand*0.84+crest,0.0,0.92));
        float distFadeRiver=1.0-smoothstep(28.0,78.0,length(vWorld.xz-cameraPosition.xz));
        float distFadeSea=1.0-smoothstep(46.0,126.0,shoreZ);
        float distFade=mix(distFadeSea,distFadeRiver,uIsRiver);
        col=mix(uSky*1.02,col,mix(0.18,1.0,distFade));
        float alphaRiver=clamp(mix(0.78,0.96,smoothstep(0.0,0.08,vUv.y)),0.0,0.98)*smoothstep(0.0,0.045,vUv.y);
        float alphaSea=clamp(mix(0.76,1.0,smoothstep(0.0,3.2,shoreZ)),0.0,1.0)*smoothstep(0.0,1.6,shoreZ);
        gl_FragColor=vec4(col,mix(alphaSea,alphaRiver,uIsRiver));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent:true,
    depthWrite:false,
    side:THREE.FrontSide
  });
}
function buildSculptedHero137(){
  const hero=new THREE.Group();
  const coatMat=new THREE.MeshPhysicalMaterial({color:0x8e1f35,roughness:0.58,metalness:0.04,sheen:0.42,sheenColor:new THREE.Color(0xff9eb0),sheenRoughness:0.65});
  const trimMat=new THREE.MeshStandardMaterial({color:0x4a0e1d,roughness:0.66,metalness:0.05});
  const goldMat=new THREE.MeshStandardMaterial({color:0xf4c95d,roughness:0.26,metalness:0.86});
  const skinMat=new THREE.MeshStandardMaterial({color:0xf6d5b8,roughness:0.62,metalness:0.0});
  const hairMat=new THREE.MeshPhysicalMaterial({color:0xf3f6ff,roughness:0.36,metalness:0.04,sheen:0.55,sheenColor:new THREE.Color(0xddeaff),sheenRoughness:0.45});
  const bootMat=new THREE.MeshStandardMaterial({color:0x2b1e1a,roughness:0.36,metalness:0.12});
  const thighMat=new THREE.MeshStandardMaterial({color:0x2a2f48,roughness:0.68,metalness:0.05});
  const eyeMat=new THREE.MeshStandardMaterial({color:0x2843a8,roughness:0.12,metalness:0.1});
  const whiteMat=new THREE.MeshBasicMaterial({color:0xffffff});
  const coatPts=[
    new THREE.Vector2(0.0,0.0),new THREE.Vector2(0.68,0.0),new THREE.Vector2(0.64,0.12),
    new THREE.Vector2(0.56,0.42),new THREE.Vector2(0.45,0.74),new THREE.Vector2(0.32,1.02),
    new THREE.Vector2(0.34,1.26),new THREE.Vector2(0.24,1.42),new THREE.Vector2(0.14,1.48),new THREE.Vector2(0.0,1.48)
  ];
  const coat=new THREE.Mesh(new THREE.LatheGeometry(coatPts,22),coatMat);
  coat.position.y=0.14; coat.castShadow=true; coat.receiveShadow=true;
  hero.add(coat); hero.userData.coat126=coat;
  const hem=new THREE.Mesh(new THREE.TorusGeometry(0.64,0.045,8,24),trimMat);
  hem.rotation.x=Math.PI/2; hem.position.y=0.22; hem.castShadow=true; hero.add(hem);
  const goldHem=new THREE.Mesh(new THREE.TorusGeometry(0.61,0.018,6,24),goldMat);
  goldHem.rotation.x=Math.PI/2; goldHem.position.y=0.31; hero.add(goldHem);
  const belt=new THREE.Mesh(new THREE.TorusGeometry(0.345,0.036,10,22),goldMat);
  belt.rotation.x=Math.PI/2; belt.position.y=1.16; hero.add(belt);
  const buckle=new THREE.Mesh(new THREE.BoxGeometry(0.14,0.12,0.06),goldMat);
  buckle.position.set(0,1.16,0.35); hero.add(buckle);
  const capelet=new THREE.Mesh(new THREE.ConeGeometry(0.42,0.36,18),trimMat);
  capelet.position.y=1.45; capelet.castShadow=true; hero.add(capelet);
  const collar=new THREE.Mesh(new THREE.TorusGeometry(0.18,0.045,8,16),goldMat);
  collar.rotation.x=Math.PI/2; collar.position.y=1.59; hero.add(collar);
  for(const sx of [-1,1]){
    const arm=new THREE.Mesh(new THREE.CapsuleGeometry(0.105,0.58,6,12),coatMat);
    arm.position.set(sx*0.44,1.25,0.06); arm.rotation.z=sx*0.42; arm.rotation.x=sx>0?-0.22:0;
    arm.castShadow=true; hero.add(arm);
    const cuff=new THREE.Mesh(new THREE.TorusGeometry(0.11,0.025,6,12),goldMat);
    cuff.position.set(sx*0.56,0.98,0.12); cuff.rotation.x=Math.PI/2; hero.add(cuff);
    const hand=new THREE.Mesh(new THREE.SphereGeometry(0.085,10,8),skinMat);
    hand.position.set(sx*0.58,0.91,0.14); hero.add(hand);
    const leg=new THREE.Mesh(new THREE.CapsuleGeometry(0.115,0.44,6,10),thighMat);
    leg.position.set(sx*0.18,0.34,0); leg.castShadow=true; hero.add(leg);
    const boot=new THREE.Mesh(new THREE.BoxGeometry(0.19,0.16,0.36),bootMat);
    boot.position.set(sx*0.18,0.08,0.07); boot.castShadow=true; hero.add(boot);
  }
  const shadow=new THREE.Mesh(new THREE.PlaneGeometry(2.1,2.1),new THREE.MeshBasicMaterial({map:softShadowTex137(),transparent:true,depthWrite:false,opacity:0.9}));
  shadow.rotation.x=-Math.PI/2; shadow.position.y=0.025; hero.add(shadow);
  const head=new THREE.Group(); head.position.set(0,1.86,0);
  const skull=new THREE.Mesh(new THREE.SphereGeometry(0.285,22,18),skinMat);
  skull.scale.set(1.0,0.96,0.94); skull.castShadow=true; head.add(skull);
  const lashMat=new THREE.MeshStandardMaterial({color:0x222036,roughness:0.42,metalness:0.04});
  const pupilMat=new THREE.MeshBasicMaterial({color:0x101c4a});
  const glSoftMat=new THREE.MeshBasicMaterial({color:0xaee4ff});
  const browMat=new THREE.MeshStandardMaterial({color:0x9aa4be,roughness:0.6,metalness:0.0});
  const blushMat=new THREE.MeshBasicMaterial({color:0xf2949c,transparent:true,opacity:0.42,depthWrite:false});
  const mouthMat=new THREE.MeshBasicMaterial({color:0xc9747a});
  for(const sx of [-1,1]){
    const sclera=new THREE.Mesh(new THREE.SphereGeometry(0.066,12,10),whiteMat);
    sclera.scale.set(0.95,1.12,0.36); sclera.position.set(sx*0.105,-0.024,0.240); sclera.rotation.y=sx*0.34; head.add(sclera);
    const iris=new THREE.Mesh(new THREE.SphereGeometry(0.048,12,10),eyeMat);
    iris.scale.set(0.88,1.08,0.38); iris.position.set(sx*0.107,-0.027,0.256); iris.rotation.y=sx*0.34; head.add(iris);
    const pupil=new THREE.Mesh(new THREE.SphereGeometry(0.024,10,8),pupilMat);
    pupil.scale.set(0.9,1.15,0.4); pupil.position.set(sx*0.108,-0.025,0.268); pupil.rotation.y=sx*0.34; head.add(pupil);
    const gl=new THREE.Mesh(new THREE.SphereGeometry(0.017,8,8),whiteMat);
    gl.position.set(sx*0.118,-0.002,0.276); head.add(gl);
    const gl2=new THREE.Mesh(new THREE.SphereGeometry(0.011,6,6),glSoftMat);
    gl2.position.set(sx*0.094,-0.048,0.274); head.add(gl2);
    const lash=new THREE.Mesh(new THREE.TorusGeometry(0.056,0.011,6,14,Math.PI*0.92),lashMat);
    lash.rotation.order='YXZ'; lash.position.set(sx*0.106,-0.016,0.262);
    lash.rotation.set(-0.1,sx*0.34,Math.PI*0.04+sx*0.08); head.add(lash);
    const brow=new THREE.Mesh(new THREE.BoxGeometry(0.068,0.011,0.012),browMat);
    brow.rotation.order='YXZ'; brow.position.set(sx*0.102,0.066,0.254);
    brow.rotation.set(0,sx*0.3,sx*-0.06); head.add(brow);
    const blush=new THREE.Mesh(new THREE.SphereGeometry(0.042,10,8),blushMat);
    blush.scale.set(1.18,0.56,0.14); blush.position.set(sx*0.155,-0.092,0.215);
    blush.rotation.y=sx*0.52; head.add(blush);
    const sideLock=new THREE.Mesh(new THREE.ConeGeometry(0.072,0.56,10),hairMat);
    sideLock.scale.set(0.95,1.0,0.68); sideLock.position.set(sx*0.245,-0.11,0.07);
    sideLock.rotation.order='YXZ'; sideLock.rotation.set(Math.PI+0.06,sx*0.25,sx*0.08);
    sideLock.castShadow=true; head.add(sideLock);
  }
  const mouth=new THREE.Mesh(new THREE.TorusGeometry(0.026,0.0065,6,12,Math.PI*0.72),mouthMat);
  mouth.position.set(0,-0.125,0.244); mouth.rotation.set(0.26,0,Math.PI*1.14); head.add(mouth);
  const cap=new THREE.Mesh(new THREE.SphereGeometry(0.322,22,16),hairMat);
  cap.scale.set(0.99,0.88,1.02); cap.position.set(0,0.10,-0.03); cap.castShadow=true; head.add(cap);
  const bangsSpec=[
    [0.0,0.135,0.286,0.052,0.23,0.04,0.0,0.05],
    [-0.082,0.142,0.276,0.056,0.22,0.10,-0.22,0.06],
    [0.082,0.142,0.276,0.056,0.22,-0.10,0.22,0.06],
    [-0.16,0.112,0.246,0.060,0.26,0.16,-0.46,0.06],
    [0.16,0.112,0.246,0.060,0.26,-0.16,0.46,0.06],
    [-0.22,0.062,0.195,0.062,0.30,0.20,-0.78,0.05],
    [0.22,0.062,0.195,0.062,0.30,-0.20,0.78,0.05]
  ];
  for(const [bx,by,bz,br,bh,brz,bry,btx] of bangsSpec){
    const bang=new THREE.Mesh(new THREE.ConeGeometry(br,bh,8),hairMat);
    bang.scale.set(1.0,1.0,0.42); bang.position.set(bx,by,bz);
    bang.rotation.order='YXZ'; bang.rotation.set(Math.PI+btx,bry,brz);
    bang.castShadow=true; head.add(bang);
  }
  const ahoge=new THREE.Mesh(new THREE.TorusGeometry(0.065,0.016,6,12,Math.PI*1.15),hairMat);
  ahoge.position.set(0.02,0.38,0.02); ahoge.rotation.set(0.18,-0.25,0.35); head.add(ahoge);
  const backHair=new THREE.Mesh(new THREE.LatheGeometry([
    new THREE.Vector2(0.0,0.0),new THREE.Vector2(0.32,0.12),new THREE.Vector2(0.36,0.45),
    new THREE.Vector2(0.33,0.78),new THREE.Vector2(0.27,1.04),new THREE.Vector2(0.16,1.18),new THREE.Vector2(0.0,1.2)
  ],16),hairMat);
  backHair.scale.set(1.05,1.0,0.58); backHair.position.set(0,-0.98,-0.22); backHair.castShadow=true; head.add(backHair);
  const bowGroup=new THREE.Group(); bowGroup.position.set(0,0.21,-0.27); bowGroup.rotation.x=0.22;
  const bowKnot=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8),coatMat);
  bowKnot.scale.set(1.0,0.88,0.75); bowGroup.add(bowKnot);
  for(const sx of [-1,1]){
    const loopMesh=new THREE.Mesh(new THREE.TorusGeometry(0.075,0.025,6,14),coatMat);
    loopMesh.scale.set(1.22,0.78,0.55); loopMesh.position.set(sx*0.09,0.015,0);
    loopMesh.rotation.z=sx*0.24; bowGroup.add(loopMesh);
    const tailMesh=new THREE.Mesh(new THREE.BoxGeometry(0.046,0.18,0.016),coatMat);
    tailMesh.position.set(sx*0.055,-0.10,-0.012); tailMesh.rotation.z=sx*-0.32; bowGroup.add(tailMesh);
  }
  head.add(bowGroup);
  const clip=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.04,0.04),goldMat);
  clip.position.set(0.22,0.2,0.17); clip.rotation.z=-0.45; head.add(clip);
  hero.add(head); hero.userData.head112=head;
  const gun=gun134(0.72); gun.position.set(0.44,1.18,0.20); // v141槍縮細貼身，唔再1.9單位浮前面
  gun.visible=false; // v144佔位公仔未有手臂,VRM換入先出槍,唔浮喺裙側;載入失敗會出返
  gun.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
  hero.add(gun); hero.userData.gun117=gun;
  return hero;
}
function beastShadow131(g){
  const sh131=new THREE.Mesh(new THREE.PlaneGeometry(2.5,2.5),new THREE.MeshBasicMaterial({map:softShadowTex137(),transparent:true,depthWrite:false,opacity:0.88}));
  sh131.rotation.x=-Math.PI/2; sh131.position.y=0.025; g.add(sh131);
}
function animateBeast112(g,now,phase=0,moving=true){ if(!g?.userData.parts112)return; const p=g.userData.parts112,t=now/1000+phase;
  if(g.userData.spawn117){ const e=(Date.now()-g.userData.spawn117)/380;
    if(e>=1){g.scale.setScalar(g.userData.baseScale117||g.scale.x);g.userData.spawn117=0;}
    else g.scale.setScalar((g.userData.baseScale117||1)*(0.55+0.45*e+Math.sin(e*Math.PI)*0.12)); }
  if(p.kind137==="sea"){
    if(p.body){ p.body.scale.y=p.baseY*(1+Math.sin(t*2.4)*0.028); p.body.rotation.z=Math.sin(t*2.6)*0.065; }
    if(p.tail){ p.tail.rotation.z=Math.sin(t*4.6)*0.28; p.tail.rotation.y=Math.sin(t*1.8)*0.07; }
    if(p.head) p.head.rotation.z=Math.sin(t*2.6+0.4)*0.04;
    (p.fins||[]).forEach((f,i)=>{ const sd=f.userData.side133||(i?1:-1); f.rotation.z=sd*-0.08+Math.sin(t*2.6+0.8)*0.12; });
    if(p.bobGroup) p.bobGroup.position.y=Math.sin(t*2.6)*0.09;
    if(p.ripple){ const cyc=(t*0.62)%1; p.ripple.scale.setScalar(1+cyc*0.72); p.ripple.material.opacity=Math.max(0,(1-cyc)*0.48); }
  } else {
    if(p.body) p.body.scale.y=p.baseY*(1+Math.sin(t*2.2)*0.032);
    if(p.bobGroup) p.bobGroup.position.y=Math.sin(t*4.2)*0.12;
    (p.legs||[]).forEach((leg,i)=>{leg.rotation.z=p.kind137==="bird"?0.82+Math.sin(t*2.1+i)*0.06:(moving?Math.sin(t*7+i*Math.PI)*0.45:0);});
    (p.wings||[]).forEach((w,i)=>{const sd=w.userData.side133||(i?1:-1);w.rotation.x=sd*(0.12+Math.sin(t*7.2)*0.56);});
    if(p.tail) p.tail.rotation.z=Math.sin(t*3.2)*0.12, p.tail.rotation.y=Math.sin(t*2.1)*0.16;
    if(p.head) p.head.rotation.z=Math.sin(t*2.0)*0.07;
    if(p.ripple){ const rs=1+((t*0.65)%1)*0.65; p.ripple.scale.setScalar(rs); p.ripple.material.opacity=Math.max(0,(1-((t*0.65)%1))*0.42); }
  } }

let _animalBump137={};
function animalBumpTex137(kind){
  if(_animalBump137[kind]) return _animalBump137[kind];
  const c=document.createElement("canvas"); c.width=128; c.height=128;
  const ctx=c.getContext("2d");
  ctx.fillStyle="#808080"; ctx.fillRect(0,0,128,128);
  if(kind==="sea"){
    for(let i=0;i<240;i++){
      const x=(i*53)%128, y=(i*97)%128, r=2+(i%5)*1.6;
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      const v=116+(i%3)*12;
      g.addColorStop(0,`rgba(${v},${v},${v},0.35)`);
      g.addColorStop(1,"rgba(128,128,128,0)");
      ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
    }
  } else {
    for(let row=0;row<16;row++){
      for(let col=0;col<12;col++){
        const x=col*12+(row%2)*6, y=row*8;
        ctx.strokeStyle="rgba(165,165,165,0.42)"; ctx.lineWidth=1.5;
        ctx.beginPath(); ctx.arc(x,y,6,0.15*Math.PI,0.85*Math.PI); ctx.stroke();
      }
    }
  }
  const tex=new THREE.CanvasTexture(c);
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.repeat.set(kind==="sea"?2:3,kind==="sea"?2:3);
  _animalBump137[kind]=tex;
  return tex;
}
function paintCountershade137(geo,topHex,midHex,botHex,midBias=0.05){
  const pos=geo.attributes.position;
  geo.computeBoundingBox();
  const bb=geo.boundingBox;
  const minY=bb.min.y, spanY=Math.max(0.001,bb.max.y-minY);
  const cTop=new THREE.Color(topHex), cMid=new THREE.Color(midHex), cBot=new THREE.Color(botHex), tmp=new THREE.Color();
  const cols=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++){
    const t=Math.max(0,Math.min(1,(pos.getY(i)-minY)/spanY));
    const u=Math.max(0,Math.min(1,t+midBias));
    if(u<0.44) tmp.lerpColors(cBot,cMid,u/0.44);
    else tmp.lerpColors(cMid,cTop,(u-0.44)/0.56);
    cols[i*3]=tmp.r; cols[i*3+1]=tmp.g; cols[i*3+2]=tmp.b;
  }
  geo.setAttribute("color",new THREE.BufferAttribute(cols,3));
  return geo;
}
function seaBird133(kind,col){
  const g=new THREE.Group();
  const bob=new THREE.Group(); g.add(bob);
  const baseC=new THREE.Color(col);
  const bump=animalBumpTex137(kind);
  const vMat=kind==="sea"
    ? new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:0.18,metalness:0.06,clearcoat:0.92,clearcoatRoughness:0.12,envMapIntensity:1.25,bumpMap:bump,bumpScale:0.012})
    : new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:0.42,metalness:0.03,sheen:0.55,sheenColor:baseC.clone().lerp(new THREE.Color(0xffffff),0.55),sheenRoughness:0.5,bumpMap:bump,bumpScale:0.025});
  const finMat=kind==="sea"
    ? new THREE.MeshPhysicalMaterial({color:0x1f5c9e,roughness:0.22,metalness:0.08,clearcoat:0.86,clearcoatRoughness:0.16,envMapIntensity:1.15})
    : new THREE.MeshStandardMaterial({color:0xf7b93c,roughness:0.32,metalness:0.18});
  const featherTipMat=new THREE.MeshPhysicalMaterial({color:0x52318c,roughness:0.46,metalness:0.06,sheen:0.42,sheenColor:new THREE.Color(0xd2b8ff)});
  const featherAccentMat=new THREE.MeshPhysicalMaterial({color:0xffcf6e,roughness:0.36,metalness:0.14,sheen:0.35,sheenColor:new THREE.Color(0xfff1c4)});
  const light=new THREE.MeshStandardMaterial({color:kind==="sea"?0xf0f9ff:0xfff9ec,roughness:0.62,metalness:0.0});
  const dark=new THREE.MeshStandardMaterial({color:0x141b29,roughness:0.1,metalness:0.18});
  const glint=new THREE.MeshBasicMaterial({color:0xffffff});
  const glSoft=new THREE.MeshBasicMaterial({color:kind==="sea"?0x8fe3ff:0xffe4f7});
  const parts={body:null,head:null,bobGroup:bob,kind137:kind,baseY:1.0,legs:[],wings:[],fins:[],tail:null,ripple:null};
  const add=(parent,mesh,x,y,z)=>{mesh.position.set(x,y,z);mesh.castShadow=true;parent.add(mesh);return mesh;};
  const eye=(parent,x,y,z,rad=0.105)=>{for(const sd of[-1,1]){
    const ring=new THREE.Mesh(new THREE.SphereGeometry(rad*1.08,10,8),dark);
    ring.scale.set(1.0,1.0,0.45); ring.position.set(x-0.01,y,sd*(z-0.012)); parent.add(ring);
    const w=new THREE.Mesh(new THREE.SphereGeometry(rad,12,10),light);
    add(parent,w,x,y,sd*z);
    const pu=new THREE.Mesh(new THREE.SphereGeometry(rad*0.62,10,8),dark);
    add(parent,pu,x+rad*0.52,y+rad*0.08,sd*(z+rad*0.42));
    const sp=new THREE.Mesh(new THREE.SphereGeometry(rad*0.24,6,6),glint);
    sp.position.set(x+rad*0.85,y+rad*0.38,sd*(z+rad*0.72)); parent.add(sp);
    const sp2=new THREE.Mesh(new THREE.SphereGeometry(rad*0.14,6,6),glSoft);
    sp2.position.set(x+rad*0.78,y-rad*0.24,sd*(z+rad*0.68)); parent.add(sp2);}};
  if(kind==="sea"){
    // Sleek continuous dolphin silhouette: tail peduncle -> arched back -> rounded melon -> tapered rostrum
    const hullPts=[
      new THREE.Vector2(0.0,-1.72),new THREE.Vector2(0.11,-1.48),new THREE.Vector2(0.20,-1.18),
      new THREE.Vector2(0.36,-0.74),new THREE.Vector2(0.58,-0.16),new THREE.Vector2(0.68,0.42),
      new THREE.Vector2(0.64,0.92),new THREE.Vector2(0.50,1.28),new THREE.Vector2(0.28,1.52),
      new THREE.Vector2(0.17,1.68),new THREE.Vector2(0.13,1.98),new THREE.Vector2(0.075,2.14),
      new THREE.Vector2(0.0,2.18)
    ];
    const bodyGeo=new THREE.LatheGeometry(hullPts,26);
    bodyGeo.rotateZ(-Math.PI/2);
    // Subtle natural dolphin arch & chin taper so silhouette feels fluid instead of a rigid cylinder
    const bp=bodyGeo.attributes.position;
    for(let i=0;i<bp.count;i++){
      const bx=bp.getX(i), by=bp.getY(i), bz=bp.getZ(i);
      const arch=Math.cos(Math.max(-1.6,Math.min(1.6,bx*0.78)))*0.14;
      const bellyFlat=by<0?0.78:1.0;
      const snoutPinch=bx>1.52?0.72:1.0;
      bp.setXYZ(i,bx,by*bellyFlat+arch-(bx>1.52?(bx-1.52)*0.12:0),bz*0.76*snoutPinch);
    }
    bodyGeo.computeVertexNormals();
    paintCountershade137(bodyGeo,0x1d5ca8,0x499be3,0xeef8ff,0.02);
    const body=new THREE.Mesh(bodyGeo,vMat);
    add(bob,body,0,0.94,0);
    parts.body=body; parts.baseY=1.0;
    // Soft smile seam & subtle brow highlight
    const smileMat=new THREE.MeshBasicMaterial({color:0x234c78});
    for(const sd of[-1,1]){
      const smile=new THREE.Mesh(new THREE.TorusGeometry(0.18,0.014,6,14,Math.PI*0.42),smileMat);
      smile.position.set(1.72,0.88,sd*0.10); smile.rotation.set(0.1,sd*0.35,-0.25);
      bob.add(smile);
    }
    eye(bob,1.18,1.08,0.34,0.095);
    // Swept falcate dorsal fin sunk deeply into back so there is zero seam gap
    const finShape=new THREE.Shape();
    finShape.moveTo(0.42,-0.16);
    finShape.quadraticCurveTo(0.14,0.62,-0.32,0.94);
    finShape.quadraticCurveTo(-0.26,0.38,-0.52,-0.16);
    finShape.closePath();
    const dGeo=new THREE.ExtrudeGeometry(finShape,{depth:0.06,bevelEnabled:true,bevelThickness:0.03,bevelSize:0.025,bevelSegments:3});
    dGeo.translate(0,0,-0.03);
    const dorsal=new THREE.Mesh(dGeo,finMat);
    add(bob,dorsal,-0.08,1.50,0);
    // Graceful swept pectoral flippers
    for(const sd of[-1,1]){
      const pfShape=new THREE.Shape();
      pfShape.moveTo(0.22,0.06);
      pfShape.quadraticCurveTo(0.18,-0.46,-0.36,-0.96);
      pfShape.quadraticCurveTo(-0.42,-0.42,-0.26,0.08);
      pfShape.closePath();
      const pfGeo=new THREE.ExtrudeGeometry(pfShape,{depth:0.045,bevelEnabled:true,bevelThickness:0.022,bevelSize:0.02,bevelSegments:2});
      pfGeo.translate(0,0,-0.0225);
      const fin=new THREE.Mesh(pfGeo,finMat);
      fin.rotation.set(sd*1.12,sd*-0.28,-0.08);
      fin.userData.side133=sd;
      add(bob,fin,0.52,0.68,sd*0.36);
      parts.fins.push(fin);
    }
    // Crescent dolphin flukes connected cleanly to tail peduncle
    const tailPivot=new THREE.Group(); tailPivot.position.set(-1.38,0.88,0); bob.add(tailPivot);
    const flukeShape=new THREE.Shape();
    flukeShape.moveTo(0.12,0);
    flukeShape.quadraticCurveTo(-0.18,0.72,-0.68,0.86);
    flukeShape.quadraticCurveTo(-0.36,0.28,-0.24,0);
    flukeShape.quadraticCurveTo(-0.36,-0.28,-0.68,-0.86);
    flukeShape.quadraticCurveTo(-0.18,-0.72,0.12,0);
    const flGeo=new THREE.ExtrudeGeometry(flukeShape,{depth:0.04,bevelEnabled:true,bevelThickness:0.022,bevelSize:0.018,bevelSegments:2});
    flGeo.translate(0,0,-0.02);
    flGeo.rotateX(Math.PI/2);
    const flukes=new THREE.Mesh(flGeo,finMat); flukes.castShadow=true; tailPivot.add(flukes);
    parts.tail=tailPivot;
    // Soft expanding surface ring + tiny inner foam halo
    const ripple=new THREE.Mesh(new THREE.RingGeometry(0.92,1.16,32),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.42,side:THREE.DoubleSide,depthWrite:false}));
    ripple.rotation.x=-Math.PI/2; ripple.position.y=0.06; g.add(ripple);
    parts.ripple=ripple;
  }else{
    // Graceful sculpted tropical seabird with seamless lilac-pearl plumage & tapered layered wings
    const bodyPts=[
      new THREE.Vector2(0.0,-0.98),new THREE.Vector2(0.28,-0.68),new THREE.Vector2(0.56,-0.18),
      new THREE.Vector2(0.64,0.28),new THREE.Vector2(0.50,0.68),new THREE.Vector2(0.24,0.96),new THREE.Vector2(0.0,1.02)
    ];
    const bodyGeo=new THREE.LatheGeometry(bodyPts,24); bodyGeo.rotateZ(-Math.PI/2);
    paintCountershade137(bodyGeo,0x7d45ba,0xb17de8,0xfff6fb,0.0);
    const body=new THREE.Mesh(bodyGeo,vMat);
    body.scale.set(1.16,0.88,0.84);
    add(bob,body,0,2.52,0);
    parts.body=body; parts.baseY=0.88;
    const headGeo=new THREE.SphereGeometry(0.42,20,16);
    paintCountershade137(headGeo,0x7d45ba,0xb17de8,0xfff6fb,0.08);
    const head=new THREE.Mesh(headGeo,vMat);
    add(bob,head,0.94,2.94,0);
    parts.head=head;
    eye(bob,1.16,3.04,0.28,0.095);
    // Sleek sculpted two-part beak
    const upperBeak=new THREE.Mesh(new THREE.ConeGeometry(0.14,0.72,10),finMat);
    upperBeak.scale.set(0.95,1,0.68); upperBeak.rotation.z=-Math.PI/2-0.12;
    add(bob,upperBeak,1.54,2.96,0);
    const lowerBeak=new THREE.Mesh(new THREE.ConeGeometry(0.095,0.52,8),finMat);
    lowerBeak.scale.set(0.9,1,0.62); lowerBeak.rotation.z=-Math.PI/2+0.06;
    add(bob,lowerBeak,1.44,2.85,0);
    // Curved crest plumes
    for(let i=0;i<3;i++){
      const cShape=new THREE.Shape();
      cShape.moveTo(0,0); cShape.quadraticCurveTo(0.08,0.28,-0.24,0.52-i*0.08);
      cShape.quadraticCurveTo(-0.18,0.18,-0.06,0); cShape.closePath();
      const cGeo=new THREE.ExtrudeGeometry(cShape,{depth:0.035,bevelEnabled:true,bevelThickness:0.014,bevelSize:0.012,bevelSegments:2});
      cGeo.translate(0,0,-0.0175);
      const crest=new THREE.Mesh(cGeo,i===1?featherAccentMat:featherTipMat);
      crest.rotation.z=0.18+i*0.24;
      add(bob,crest,0.78-i*0.12,3.26,0);
    }
    // Swept aerodynamic wings with individual tapered primary feathers (no flat boxes!)
    for(const sd of[-1,1]){
      const pivot=new THREE.Group();
      pivot.position.set(0.10,2.78,sd*0.34);
      pivot.userData.side133=sd;
      bob.add(pivot);
      const wShape=new THREE.Shape();
      wShape.moveTo(0.28,0);
      wShape.quadraticCurveTo(0.46,0.72,0.06,1.52);
      wShape.quadraticCurveTo(-0.28,1.58,-0.44,1.02);
      wShape.quadraticCurveTo(-0.46,0.42,-0.28,0);
      wShape.closePath();
      const wGeo=new THREE.ExtrudeGeometry(wShape,{depth:0.05,bevelEnabled:true,bevelThickness:0.024,bevelSize:0.02,bevelSegments:2});
      wGeo.translate(0,0,-0.025);
      wGeo.rotateX(sd*Math.PI/2);
      paintCountershade137(wGeo,0x8b52c9,0xb98ae8,0xfff2fb,0.1);
      const wingMain=new THREE.Mesh(wGeo,vMat); wingMain.castShadow=true; pivot.add(wingMain);
      // 4 sculpted primary feathers fanning cleanly at the wingtip
      for(let f=0;f<4;f++){
        const fShape=new THREE.Shape();
        fShape.moveTo(0.08,0); fShape.quadraticCurveTo(0.12,0.34,0.0,0.62-f*0.06);
        fShape.quadraticCurveTo(-0.10,0.32,-0.06,0); fShape.closePath();
        const fGeo=new THREE.ExtrudeGeometry(fShape,{depth:0.026,bevelEnabled:true,bevelThickness:0.01,bevelSize:0.01,bevelSegments:1});
        fGeo.translate(0,0,-0.013);
        fGeo.rotateX(sd*Math.PI/2);
        const pf=new THREE.Mesh(fGeo,f===0?featherAccentMat:featherTipMat);
        pf.position.set(0.06-f*0.14,0.01,sd*(1.32-f*0.10));
        pf.rotation.y=sd*(-0.18-f*0.20);
        pf.castShadow=true; pivot.add(pf);
      }
      parts.wings.push(pivot);
    }
    // Teardrop fanned tail feathers (no flat boxes!)
    const tailPivot=new THREE.Group(); tailPivot.position.set(-0.92,2.52,0); bob.add(tailPivot);
    const tfShape=new THREE.Shape();
    tfShape.moveTo(0,0); tfShape.quadraticCurveTo(-0.56,0.18,-1.18,0.05);
    tfShape.quadraticCurveTo(-1.26,0,-1.18,-0.05); tfShape.quadraticCurveTo(-0.56,-0.18,0,0);
    const tfGeo=new THREE.ExtrudeGeometry(tfShape,{depth:0.028,bevelEnabled:true,bevelThickness:0.012,bevelSize:0.01,bevelSegments:1});
    tfGeo.translate(0,0,-0.014); tfGeo.rotateX(Math.PI/2);
    paintCountershade137(tfGeo,0x8b52c9,0xb17de8,0xf2e4ff,0.2);
    for(let f=-2;f<=2;f++){
      const tf=new THREE.Mesh(tfGeo,f===0?featherAccentMat:(Math.abs(f)===2?featherTipMat:vMat));
      tf.rotation.y=f*0.22; tf.position.set(0.02,-Math.abs(f)*0.018,f*0.08);
      tf.scale.set(1.0-Math.abs(f)*0.08,1,1);
      tf.castShadow=true; tailPivot.add(tf);
    }
    parts.tail=tailPivot;
    // Tucked flying legs
    for(const sd of[-1,1]){
      const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.042,0.032,0.44,8),finMat);
      leg.rotation.z=0.82; add(bob,leg,-0.24,2.04,sd*0.20); parts.legs.push(leg);
    }
  }
  return {g,parts};
}
function advBeastMesh(kind){ // 真3D獸企喺主角面前：走獸/海獸/飛禽唔同形色
  advClearBeast();
  const sc=window.__aenoScene, av=avatar101(); if(!sc||!av) return;
  { const ctl28=makeBeast28(kind,adv.dest?.id||"forest",{ctx:null}); // v172新物種優先，未載完跌返舊外觀
    if(ctl28){ const g=new THREE.Group(); g.add(ctl28.object);
      if(kind==="sea"||kind==="bird"){ beastPlate131(g,kind);
        const plate28=g.children.find(x28=>x28.isSprite); if(plate28) plate28.position.y=ctl28.plateY; }
      beastShadow131(g);
      g.userData.ctl83=ctl28; g.userData.ctl28=ctl28;
      g.userData.parts112={body:null,head:null,baseY:0.85,legs:[],wings:[],tail:null};
      g.userData.baseScale117=1; g.userData.spawn117=Date.now();
      const a28=av.rotation.y, bx28=av.position.x+Math.sin(a28)*4.2, bz28=av.position.z+Math.cos(a28)*4.2;
      const w28=sc.getWorld?.(); g.position.set(bx28,(w28?.heightAt?w28.heightAt(bx28,bz28):av.position.y),bz28);
      g.lookAt(av.position.x,g.position.y,av.position.z);
      adv.mesh=g; sc.scene.add(g);
      let last28=performance.now();
      const tick28=now28=>{ if(adv.mesh!==g) return;
        ctl28.play(adv.phase==="fight"?"run":"walk");
        ctl28.update(Math.min(0.05,(now28-last28)/1000)); last28=now28;
        g.userData.raf131=requestAnimationFrame(tick28); };
      g.userData.raf131=requestAnimationFrame(tick28);
      return; } }
  if(kind==="land"){ const ctl131=landBeast131(adv.dest?.id||"forest",null);
    if(ctl131){ const g=new THREE.Group(); g.add(ctl131.object); beastShadow131(g);
      g.userData.ctl83=ctl131; g.userData.parts112={body:null,head:null,baseY:0.85,legs:[],wings:[],tail:null};
      g.userData.baseScale117=1; g.userData.spawn117=Date.now();
      const a131=av.rotation.y, bx131=av.position.x+Math.sin(a131)*4.2, bz131=av.position.z+Math.cos(a131)*4.2;
      const w131=sc.getWorld?.(); g.position.set(bx131,(w131?.heightAt?w131.heightAt(bx131,bz131):av.position.y),bz131);
      g.lookAt(av.position.x,g.position.y,av.position.z);
      adv.mesh=g; sc.scene.add(g);
      let last131=performance.now();
      const tick131=now131=>{ if(adv.mesh!==g) return;
        ctl131.play(adv.phase==="fight"?"run":"walk");
        ctl131.update(Math.min(0.05,(now131-last131)/1000)); last131=now131;
        g.userData.raf131=requestAnimationFrame(tick131); };
      g.userData.raf131=requestAnimationFrame(tick131);
      return; } }
  const col={land:0x8a5a3b,sea:0x3a7bd5,bird:0x9b59d0}[kind]||0x888888;
  if(kind==="sea"||kind==="bird"){
    const built133=seaBird133(kind,col);
    const g=built133.g;
    beastPlate131(g,kind); beastShadow131(g);
    g.scale.setScalar(kind==="bird"?0.62:0.95);
    g.userData.parts112=built133.parts;
    g.userData.baseScale117=g.scale.x; g.userData.spawn117=Date.now();
    const a133=av.rotation.y;
    const bx133=av.position.x+Math.sin(a133)*4.2, bz133=av.position.z+Math.cos(a133)*4.2;
    const w133=sc.getWorld?.(); g.position.set(bx133,(w133?.heightAt?w133.heightAt(bx133,bz133):av.position.y),bz133);
    g.lookAt(av.position.x,g.position.y,av.position.z); g.traverse(o=>{o.castShadow=true;});
    adv.mesh=g; sc.scene.add(g);
    return;
  }
  const g=new THREE.Group(), mat=beastFurMaterial(kind,col); // v125毛紋貼圖唔再淨色波波
  const body=new THREE.Mesh(new THREE.SphereGeometry(0.85,14,10),mat); body.scale.set(1.25,0.85,0.8); body.position.y=kind==="bird"?2.6:0.95; g.add(outlined112(body));
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.45,12,10),mat); head.position.set(1.05,body.position.y+0.35,0); g.add(outlined112(head));
  const eyeM=new THREE.MeshBasicMaterial({color:0xff2222});
  for(const zz of [-0.18,0.18]){ const eye=new THREE.Mesh(new THREE.SphereGeometry(0.07,8,8),eyeM); eye.position.set(1.42,head.position.y+0.1,zz); g.add(eye); }
  if(kind==="bird"){ for(const zz of [-1,1]){ const wing=new THREE.Mesh(new THREE.SphereGeometry(0.85,12,9),mat);
      wing.scale.set(0.95,0.42,1.35); wing.position.set(-0.2,2.85,zz*0.95); wing.rotation.x=zz*0.45; wing.name="wing101"; g.add(outlined112(wing,1.05)); }
    const beak=new THREE.Mesh(new THREE.ConeGeometry(0.16,0.6,6),toonMaterial(0xffb35c));
    beak.position.set(1.6,head.position.y,0); beak.rotation.z=-Math.PI/2; g.add(beak); }
  else if(kind==="sea"){ const fin=new THREE.Mesh(new THREE.ConeGeometry(0.4,1.1,6),mat); fin.position.set(-0.2,1.95,0); g.add(fin);
    const tail=new THREE.Mesh(new THREE.ConeGeometry(0.55,1.4,6),mat); tail.position.set(-1.35,1.0,0); tail.rotation.z=1.2; g.add(tail); }
  else { for(const zz of [-0.25,0.25]){ const ear=new THREE.Mesh(new THREE.ConeGeometry(0.16,0.5,6),mat);
      ear.position.set(0.95,head.position.y+0.5,zz); g.add(ear); }
    for(const xx of [-0.6,0.6]) for(const zz of [-0.4,0.4]){ const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.09,0.95,6),mat);
      leg.position.set(xx,0.45,zz); g.add(leg); } }
  const belly117=new THREE.Mesh(new THREE.SphereGeometry(0.55,12,8),toonMaterial(0xf2e3c8)); belly117.scale.set(1.1,0.6,0.7); belly117.position.set(0.15,body.position.y-0.35,0); g.add(belly117); // v117肚皮貼片感
  g.scale.setScalar(kind==="bird"?0.58:kind==="sea"?0.95:0.9); // v115比例對主角(高約2.2):飛獸唔大過主角
  g.userData.parts112={body,head,baseY:0.85,legs:[],wings:g.children.filter(o=>o.name==="wing101"),tail:null};
  g.userData.baseScale117=g.scale.x; g.userData.spawn117=Date.now();
  const a=av.rotation.y; // v117獸喺主角正前方4.2單位鏡頭內,唔再城外方向可能鏡頭後睇唔到;唔貼身
  const bx=av.position.x+Math.sin(a)*4.2, bz=av.position.z+Math.cos(a)*4.2;
  const w=sc.getWorld?.(); g.position.set(bx,(w?.heightAt?w.heightAt(bx,bz):av.position.y),bz);
  g.lookAt(av.position.x,g.position.y,av.position.z); g.traverse(o=>{o.castShadow=true;});
  adv.mesh=g; sc.scene.add(g);
}
function advClearBeast(){ if(adv.mesh){ if(adv.mesh.userData.raf131) cancelAnimationFrame(adv.mesh.userData.raf131); adv.mesh.parent?.remove(adv.mesh); dispose131(adv.mesh); adv.mesh=null; } }
const healers115=()=>(st.helpers101||[]).filter(h=>h.kind==="healer").length;
let recoverMem115=null; // v115計時放記憶體,存檔覆寫唔重置;重載由st還原
function advRecoverBegin115(){ // v115返城即起計,重複撳唔重置
  if(adv.hp>=100){ recoverMem115=null; st.recoverUntil101=0; st.recoverStart115=0; st.recoverFrom115=0; syncAdvHudHp147(); return; } // v147滿血路徑同步advHud
  const now=Date.now();
  if(recoverMem115) { st.recoverFrom115=recoverMem115.from; st.recoverStart115=recoverMem115.start; return; } // 已計緊,唔重置
  if(st.recoverStart115 && st.recoverFrom115>0 && st.recoverFrom115<100){
    recoverMem115={from:st.recoverFrom115,start:Math.min(now,st.recoverStart115)}; return; }
  if(st.recoverUntil101>now){ // 舊存檔得until:保留剩餘時間,起點血=而家血
    const from=Math.max(1,Math.round(adv.hp));
    recoverMem115={from,start:Math.min(now,st.recoverUntil101-recoveryMs101(from,100,healers115()))};
    st.recoverFrom115=from; st.recoverStart115=recoverMem115.start; save94(); return; }
  if(st.recoverUntil101>0 && st.recoverUntil101<=now && !st.recoverStart115){ // 舊存檔計時已過期:即刻滿血,唔重等
    adv.hp=100; st.advHp101=100; st.recoverUntil101=0; save94(); syncAdvHudHp147(); return; } // v147過期滿血同步advHud
  recoverMem115={from:Math.max(1,Math.round(adv.hp)),start:now};
  st.recoverFrom115=recoverMem115.from; st.recoverStart115=now;
  st.recoverUntil101=now+recoveryMs101(recoverMem115.from,100,healers115()); save94(); }
let recoverDoneMsgUntil115=0;
function advRecoverTick115(){ // 每0.5秒逐格回血+倒數,離線/重載靠時間戳,滿血自動解鎖
  const chip=document.getElementById("recoverChip115");
  if(st.advHp101<100 && st.recoverStart115 && (!recoverMem115 || st.recoverStart115>recoverMem115.start)){
    adv.hp=st.advHp101; recoverMem115={from:st.recoverFrom115||st.advHp101,start:st.recoverStart115}; } // 跨分頁新傷同步,唔俾舊血100放行
  if(window.__aenoWild104?.().open){ if(chip){ chip.style.display="none"; chip.textContent="🩹血"+Math.round(adv.hp)+"/100"; }
    btnHunt108.textContent=adv.hp<100?"🩹回血"+Math.round(adv.hp)+"/100":"🏹野外狩獵·💎晶石"; // v116野外入面HUD有血,主場先常駐chip
    syncAdvHudHp147(); // v147野外早退都同步advHud頂欄血
    if(adv.hp<100 && recoverMem115) return recoveryProgress115(recoverMem115.from,recoverMem115.start,Date.now(),healers115()).waitS;
    return adv.hp<100?Math.max(1,Math.ceil(recoveryMs101(adv.hp,100,healers115())/1000)):0; }
  if(adv.phase!=="idle" && adv.hp<100){ const wait116=Math.max(1,Math.ceil(recoveryMs101(adv.hp,100,healers115())/1000));
    if(chip){ chip.style.display="block"; chip.textContent=`🩹血${Math.round(adv.hp)}/100，返城後開始回血，約${wait116}秒滿血`; }
    btnHunt108.textContent=`🩹回血${Math.round(adv.hp)}/100·約${wait116}秒`; syncAdvHudHp147(); return wait116; } // v147
  if(adv.hp>=100){ btnHunt108.textContent="🏹野外狩獵·💎晶石";
    if(chip && Date.now()<recoverDoneMsgUntil115){ chip.style.display="block"; chip.textContent="✅血100/100，可以再出城"; }
    else if(chip) chip.style.display="none"; syncAdvHudHp147(); return 0; } // v147滿血早退同步advHud,唔停舊血
  advRecoverBegin115();
  if(adv.hp>=100 || !recoverMem115){ recoverDoneMsgUntil115=Date.now()+5000;
    if(chip){ chip.style.display="block"; chip.textContent="✅血100/100，可以再出城"; } syncAdvHudHp147(); return 0; } // v147
  const r=recoveryProgress115(recoverMem115.from, recoverMem115.start, Date.now(), healers115());
  st.recoverUntil101=r.until;
  if(r.done){ adv.hp=100; st.advHp101=100; recoverMem115=null; st.recoverUntil101=0; st.recoverStart115=0; st.recoverFrom115=0;
    recoverDoneMsgUntil115=Date.now()+5000; save94();
    if(chip){ chip.style.display="block"; chip.textContent="✅血100/100，可以再出城"; }
    if(panel.style.display==="block") render(); advHudRender(); return 0; } // v144滿血即同步advHud,唔好停喺舊血
  if(r.hp!==Math.round(adv.hp)){ adv.hp=r.hp; st.advHp101=r.hp; save94(); advHudRender(); } // v144 chip/toast更新嗰陣advHud一齊重繪,同一來源st.advHp101
  if(chip){ chip.style.display="block";
    chip.textContent=`🩹休息回血 ❤️${Math.round(adv.hp)}/100 · 仲要約${r.waitS}秒滿血先出城${healers115()?` · 🌿草藥師x${healers115()}加速中`:""}`; }
  btnHunt108.textContent=`🩹回血${Math.round(adv.hp)}/100·約${r.waitS}秒`;
  syncAdvHudHp147(); // v147回血中頂欄跟掣同步,唔靠hp變化先render
  return r.waitS; }
function advRecoverCheck(){ return advRecoverTick115(); }
{ const chip=document.createElement("div"); chip.id="recoverChip115";
  chip.style.cssText="position:fixed;right:10px;left:auto;transform:none;top:calc(114px + env(safe-area-inset-top,0px));z-index:75;background:rgba(10,16,36,.92);color:#ffd166;border:2px solid #ffd166;border-radius:14px;padding:6px 10px;font-size:13px;line-height:1.35;font-weight:800;text-align:center;max-width:min(62vw,250px);display:none;pointer-events:none";
  document.body.appendChild(chip);
  setInterval(advRecoverTick115,500); advRecoverTick115(); }
function advStart(destId){ const d=DESTS101.find(x=>x.id===destId); if(!d) return;
  const delivered110=autoDeliver110("adv110"); // v111受傷未復原都先卸貨,唔卡負重
  const waitS=advRecoverCheck();
  if (waitS>0 || adv.hp<100) { adv.phase="idle";
    adv.msg=`🩹受傷未100%復原（血${Math.round(adv.hp)}/100），仲要休息約${waitS}秒先可以再出城冒險`;
    advHudRender(); setTimeout(()=>{adv.msg="";advHudRender();},5000); return; }
  adv.dest=d; adv.phase="going"; recordVisit125(d.id); adv.msg=""; window.__aenoAdvOutside103=true; spawnHelpers101(); // v103冒險期間唔自動佔領城外格
  (d.beastKinds||[]).forEach(k28=>preloadBeast28(k28,d.id)); // v172預載物種模型
  adv.stuckAt=Date.now(); const av=avatar101(); if(av){adv.lastX=av.position.x;adv.lastZ=av.position.z;}
  panel.style.display="none"; advMarkers(); window.__aenoNav74?.cancel();
  adv.msg=deliverMsg110(delivered110)+(st.advCarry101>=CARRY_CAP101?"🎒倉庫同今日池都滿，今次採集唔入負重，打獸/遇人照玩。":"")+"🧭冒險開始：左下搖桿帶主角自己行，跟箭頭去目的地 "+destLine125(d.id); // v107 Peter:玩家帶主角到處去,唔自動導航唔數字面板
  advHudRender(); }
function advReturn(){ adv.phase="return"; advClearBeast(); adv.beast=null; advClearPoints107();
  window.__aenoNav74?.cancel(); adv.msg="🏠跟箭頭用搖桿帶主角行返城，行到自動交貨"; advHudRender(); }
let advPoints107=[];
function advClearPoints107(){ for(const pt of advPoints107){ pt.mesh.parent?.remove(pt.mesh); pt.beam.parent?.remove(pt.beam); } advPoints107=[]; }
function advSpawnPoints107(){ advClearPoints107(); const sc=window.__aenoScene,d=adv.dest; if(!sc||!d) return;
  const w=sc.getWorld?.();
  for(let i=0;i<5;i++){ const a=i/5*Math.PI*2+Math.random(), r=3.5+Math.random()*4;
    const x=d.x+Math.cos(a)*r, z=d.z+Math.sin(a)*r, y=w?.heightAt?w.heightAt(x,z):0;
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.4,0.1,8,28),new THREE.MeshBasicMaterial({color:0xffd166}));
    ring.rotation.x=Math.PI/2; ring.position.set(x,y+0.3,z);
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.25,0.5,9,10,1,true),
      new THREE.MeshBasicMaterial({color:0xffd166,transparent:true,opacity:0.35,side:THREE.DoubleSide,depthWrite:false}));
    beam.position.set(x,y+4.5,z); sc.scene.add(ring,beam); advPoints107.push({x,z,mesh:ring,beam,done:false}); } }
function advGather(mode){ if(adv.phase!=="at") return;
  if (st.advCarry101>=CARRY_CAP101) { adv.msg="🎒負重滿，返城交貨先"; advHudRender(); return; }
  adv.phase="gathering"; adv.gatherMode=mode; adv.gatherUntil=Date.now()+2500; advHudRender(); }
function advGatherDone(){ const d=adv.dest;
  const today=st.eco.dayKey;
  if (st.advStreak101.day!==today || st.advStreak101.id!==d.id) st.advStreak101={id:d.id,n:0,day:today};
  const y=Math.round(gatherYield101(d,adv.gatherMode,st.advStreak101.n,st.advLv101)*helperBonus101(st.helpers101).gatherMul);
  st.advStreak101.n++;
  const room=CARRY_CAP101-st.advCarry101, take=Math.min(y,room);
  st.advCarry101+=take; save94(); // v102採到入負重,返城交貨先入帳入120池,逃走跌負重真扣
  let msg=`${d.label}採到${d.res} 🎒負重+${take}（返城交貨先入材料） · ${advXp(4,"採集")} ${destLine125(d.id)}`;
  if (d.ore) { const og=oreDrop101(Math.random(),st.advStreak101.n,st.helpers101.some(h=>h.kind==="miner"));
    st.ores101[og]=(st.ores101[og]||0)+1; save94();
    msg+=` ${ORE_GRADES101.find(x=>x.id===og).label}+1（主城煉石室提煉/DNA異變用）`;
    msg+= og==="heaven"?" ⛰️石伯：「……呢個係天礦？我挖咗四十年都未見過一粒，你要收好佢。」":og==="common"?"":" ⛰️石伯：「吓，呢種石我都冇見過幾多次，你運氣唔錯喎。」";
    if (!st.ore && Math.random()<0.5) { st.ore=createGenome("ore"+Date.now(),"ore1",256); st.gen=0; save94(); msg+=" 💎挖到DNA精石！"; } }
  adv.msg=msg;
  const roll101=Math.random();
  if (st.helpers101.length<HELPER_CAP101 && roll101<0.16) { // 神秘人物：俘虜認主做幫手
    adv.person132=person132(d.id,st.helpers101.map(h=>h.name));
    adv.beast={kind:"mystery",label:"🥷"+adv.person132.who,hp:40,xp:15,dmg:5};
    adv.beastHp=adv.beastMax=40; adv.phase="fight"; adv.lastBite=Date.now()+2200; advPersonMesh101(0x333344,true);
    adv.msg=`${msg} ${mysteryLine117()} ${adv.person132.who}出現，入鏡先射到殘血俘虜認主，或者請食招攬做幫手`;
  } else if (roll101<0.30) { // 其他玩家追殺：只射傷，10%自動回城，勝者得獵物
    adv.beast={kind:"rival",label:"🎯其他玩家",hp:100,xp:20,dmg:7}; adv.rivalPrey=2+Math.floor(Math.random()*4); // 對手帶2-5份野外獎勵,每傷10%跌一份
    adv.beastHp=adv.beastMax=100; adv.phase="fight"; adv.lastBite=Date.now()+2000; advPersonMesh101(0xb33a3a,false);
    adv.msg=`${msg} 🎯有其他玩家追殺你！只射傷唔打死，邊個跌到10%血自動回城，每傷10%跌一份獎勵（對手帶${adv.rivalPrey}份），跌晒或血剩10%回城`;
  } else if (Math.random() < encounterChance101(adv.gatherMode,st.advStreak101.n)) {
    adv.beast=pickBeast101(d,Math.random()); adv.beastHp=adv.beastMax=adv.beast.hp+Math.floor((st.advLv101-1)*4);
    adv.phase="fight"; adv.lastBite=Date.now()+1800; advBeastMesh(adv.beast.kind);
    adv.msg=`${msg} ${DEST125[d.id]?.warn||""} ⚠️${adv.beast.label}嚟襲擊，帶槍射佢！`;
  } else adv.phase="at";
  advHudRender(); }
function advShoot(){ if(adv.phase!=="fight"||!adv.beast) return;
  if(!frameCheck132(adv.mesh,window.__aenoScene?.camera)){ adv.msg=frameHint132(avatar101(),adv.mesh?.position,adv.beast.label||"目標"); advHudRender(); return; }
  const now=Date.now(); if(now-adv.lastShot<GUN101.cooldownMs) return; adv.lastShot=now;
  const prevHp102=adv.beastHp; const r0=shoot101(adv.beastHp,st.advLv101);
  const r={...r0, dmg:r0.dmg+helperBonus101(st.helpers101).shoot};
  adv.beastHp=Math.max(0,adv.beastHp-r.dmg); r.hp=adv.beastHp; r.dead=adv.beastHp<=0;
  { const av134=avatar101(); const sc134=window.__aenoScene;
    if(av134&&adv.mesh&&sc134?.scene){
      const from134=av134.position.clone(); from134.y+=1.5;
      const to134=adv.mesh.position.clone(); to134.y+=1.1;
      tracer134(sc134.scene,from134,to134);
    } }
  if(adv.mesh){ adv.mesh.position.y+=0.18; setTimeout(()=>{ if(adv.mesh) adv.mesh.position.y-=0.18; },120); } // 中槍彈起
  if(adv.beast.kind==="mystery" && captureReady101(adv.beastHp,adv.beastMax)){ advCapture101("俘虜"); return; }
  if(adv.beast.kind==="rival"){ const drops=woundDrops102(prevHp102,adv.beastHp,adv.beastMax,adv.rivalPrey);
    for(let i=0;i<drops;i++){ st.prey101.push(PREY101.rival); adv.rivalPrey--; } save94();
    if(drops) adv.msg=`🎯對手每傷10%跌一份獎勵，你執到${drops}份${PREY101.rival}（對手剩${adv.rivalPrey}份）`;
    if(woundReturn101(adv.beastHp,adv.beastMax)){
    const room=Math.max(0,CARRY_CAP101-st.advCarry101), loot=Math.min(10,room); st.advCarry101+=loot; save94();
    adv.msg=`🏆你贏！對手跌到10%血自動回城復原，沿途跌嘅獎勵你執晒，勝者🎒負重+${loot}返城交貨 · ${advXp(20,"追殺勝出")}`;
    adv.beast=null; advClearBeast(); adv.phase="at"; advHudRender(); return; } }
  if(r.dead && adv.beast.kind!=="mystery" && adv.beast.kind!=="rival"){
    const loot=Math.min(3+Math.floor(Math.random()*4),Math.max(0,CARRY_CAP101-st.advCarry101)); st.advCarry101+=loot;
    const prey=PREY101[adv.beast.kind]||PREY101.land; st.prey101.push(prey); save94();
    adv.msg=`🔫擊倒${adv.beast.label}！🎒負重+${loot}返城交貨 獵物${prey} · ${advXp(adv.beast.xp,"射擊擊倒")}`;
    adv.beast=null; advClearBeast(); adv.phase="at";
  } else adv.msg=`🔫命中！-${r.dmg}血${st.helpers101.length?"（幫手幫拖）":""}，對方剩${adv.beastHp}`;
  advHudRender(); }
function advFeed(){ if(adv.phase!=="fight") return;
  if(!frameCheck132(adv.mesh,window.__aenoScene?.camera)){ adv.msg=frameHint132(avatar101(),adv.mesh?.position,adv.beast?.label||"目標"); advHudRender(); return; }
  if(st.materials<3){ adv.msg="材料唔夠餵食，開槍或者逃走"; advHudRender(); return; }
  st.materials-=3; save94(); adv.msg=`🍖餵食成功，${adv.beast.label}走咗 · ${advXp(3,"餵食退獸")}`;
  adv.beast=null; advClearBeast(); adv.phase="at"; advHudRender(); }
function advFlee(){ if(adv.phase!=="fight") return;
  if(adv.beast?.kind==="mystery"){ adv.msg="放咗"+(adv.person132?.who||"神秘人物")+"走，下次再遇"; adv.person132=null; adv.beast=null; advClearBeast(); adv.phase="at"; advHudRender(); return; }
  const drop=fleeDrop102(st.advCarry101); // v103修:v102註解食咗扣負重句,實際冇扣
  st.advCarry101-=drop; save94();
  adv.msg=`🏃逃走成功，跌咗負重${drop} · ${advXp(2,"逃生")}`;
  adv.beast=null; advClearBeast(); adv.phase="at"; advHudRender(); }

function advPersonMesh101(color,hooded){ advClearBeast(); const sc=window.__aenoScene, av=avatar101(); if(!sc||!av) return;
  const g=new THREE.Group(), mat=toonMaterial(color);
  const cloak=new THREE.Mesh(new THREE.ConeGeometry(0.62,1.7,10),mat); cloak.position.y=0.9; g.add(outlined112(cloak));
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.34,12,10),toonMaterial(0xf2c9a0));
  head.position.y=1.95; g.add(head);
  if(hooded){ const hood=new THREE.Mesh(new THREE.ConeGeometry(0.45,0.8,10),mat); hood.position.y=2.2; g.add(hood); }
  const gun=gun134(1);
  gun.position.set(0.58,1.32,0.24); g.add(gun);
  const a=av.rotation.y; // v117神秘人物主角正前方鏡頭內
  const bx=av.position.x+Math.sin(a)*4.2, bz=av.position.z+Math.cos(a)*4.2;
  const w=sc.getWorld?.(); g.position.set(bx,(w?.heightAt?w.heightAt(bx,bz):av.position.y),bz);
  g.lookAt(av.position.x,g.position.y,av.position.z); g.traverse(o=>{o.castShadow=true;});
  adv.mesh=g; sc.scene.add(g); }
function advCapture101(how,note143=""){ const kind=HELPER_KINDS101[Math.floor(Math.random()*HELPER_KINDS101.length)];
  const personNow132=adv.person132||person132(adv.dest?.id,st.helpers101.map(h=>h.name));
  const name=personNow132.name;
  st.helpers101.push({name,kind:kind.kind,lv:1,xp:0}); save94(); spawnHelpers101();
  adv.msg=`🤝${how}成功！${personNow132.who}（${kind.label}）認你做主人 ${personNow132.line} ${STORY117.helper[kind.kind]||""} 而家有${st.helpers101.length}個幫手${note143} · ${advXp(15,"神秘人物認主")}`;
  adv.person132=null; adv.beast=null; advClearBeast(); adv.phase="at"; advHudRender(); }
function advRecruit(){ if(adv.phase!=="fight"||adv.beast?.kind!=="mystery") return;
  if(!frameCheck132(adv.mesh,window.__aenoScene?.camera)){ adv.msg=frameHint132(avatar101(),adv.mesh?.position,adv.person132?.who||"神秘人物"); advHudRender(); return; }
  const pay143=recruitPay143(st.advCarry101,st.materials);
  if(!pay143.ok){ adv.msg=`🍖招攬要8份食物，而家🎒負重${st.advCarry101}+材料${st.materials}合計${pay143.total}，仲差${pay143.short}份——採多啲先，或者射到殘血俘虜`; advHudRender(); return; }
  st.advCarry101=pay143.carry; st.materials=pay143.materials; save94();
  const note143=`（請食扣🎒${pay143.fromCarry}${pay143.fromMaterials?"+材料"+pay143.fromMaterials:""}）`;
  if(Math.random()<0.75) advCapture101("招攬",note143);
  else { adv.msg=(adv.person132?.who||"神秘人物")+"：「……我仲未信你。下次帶啲誠意嚟。」食完走咗，冇認主"+note143; adv.person132=null; adv.beast=null; advClearBeast(); adv.phase="at"; advHudRender(); } }
let _helperGlbSwapped157=false;
function spawnHelpers101(){ const sc=window.__aenoScene; if(!sc) return;
  for(const m of adv.helperMeshes){ try{ m.userData?.ctl83?.dispose?.(); }catch{} m.parent?.remove(m); }
  const readyW=modelReady83("worker");
  if(readyW) _helperGlbSwapped157=true;
  adv.helperMeshes=st.helpers101.map((h,i)=>{
    const g=buildHelper3D149(h.kind,i,"mainhelper");
    sc.scene.add(g); return g; }); }
whenModels83(["worker"],()=>{ if(!_helperGlbSwapped157&&st.helpers101.length) try{ spawnHelpers101(); }catch{} });
function spawnHelpersTick101(){ const av=avatar101(); if(!av) return;
  if(adv.helperMeshes.length!==st.helpers101.length||(!_helperGlbSwapped157&&modelReady83("worker"))) spawnHelpers101();
  const sc=window.__aenoScene, w=sc?.getWorld?.(), now=Date.now();
  adv.helperMeshes.forEach((g,i)=>{ const a=av.rotation.y+Math.PI+(i-(adv.helperMeshes.length-1)/2)*0.68;
    const tx=av.position.x+Math.sin(a)*2.25, tz=av.position.z+Math.cos(a)*2.25;
    const dx=tx-g.position.x, dz=tz-g.position.z, dist=Math.hypot(dx,dz);
    g.position.x+=dx*0.09; g.position.z+=dz*0.09;
    g.position.y=w?.heightAt?w.heightAt(g.position.x,g.position.z):av.position.y;
    g.rotation.y=dist>0.35?Math.atan2(dx,dz):av.rotation.y;
    animateHelper3D149(g,now,dist>0.18,false); }); }
function advWoundedReturn101(foeLabel){ // v102血跌到10%自動回城;獎勵已按每10%逐份跌,唔再額外跌
  const dropped=null;
  const healers=st.helpers101.filter(h=>h.kind==="healer").length;
  recoverMem115=null; st.recoverUntil101=0; st.recoverStart115=0; st.recoverFrom115=0; advRecoverBegin115();
  st.advHp101=Math.max(1,Math.round(adv.hp)); save94();
  adv.msg=`🩹你跌到10%血自動回城，沿途每傷10%跌嘅獎勵俾${foeLabel}執咗。要100%復原先再出城，後台判斷休息約${Math.ceil(recoveryMs101(adv.hp,100,healers)/1000)}秒`;
  adv.beast=null; advClearBeast(); advReturn(); }
setInterval(()=>{ advMarkers(); spawnHelpersTick101(); if(adv.mesh)animateBeast112(adv.mesh,Date.now(),0,true);
  // 樹擋鏡頭：裝飾物太近鏡頭就隱藏，離遠先出返（遲滯防閃）
  try{ const sc=window.__aenoScene, w=sc?.getWorld?.();
    if(sc&&w?.decor){ const cp=sc.camera.position;
      for(const c of w.decor.children){ if(c.isInstancedMesh||!c.children||c.children.length<3) continue;
        const dd=Math.hypot(c.position.x-cp.x,c.position.z-cp.z);
        if(c.visible&&dd<5.0) c.visible=false; else if(!c.visible&&dd>8.0) c.visible=true; } }
  }catch{}
  const av=avatar101(); if(!av) return;
  if(window.__aenoAdvOutside103 && adv.phase==="idle" && Math.hypot(av.position.x,av.position.z)<16) window.__aenoAdvOutside103=false; // v103返近城先恢復企邊格佔邊格
  if(adv.phase==="going"&&adv.dest){
    if(dist101(av.position,adv.dest)<4.2){ adv.phase="at"; advSpawnPoints107();
      adv.msg=`到咗${adv.dest.label}！行去發光點自動採集 · ${advXp(2,"到達城外")}`; }
    advHudRender(); }
  else if(adv.phase==="at"&&adv.dest){
    const pt=advPoints107.find(p=>!p.done&&Math.hypot(p.x-av.position.x,p.z-av.position.z)<2.1);
    if(pt&&st.advCarry101<CARRY_CAP101){ pt.done=true; pt.mesh.visible=false; pt.beam.visible=false;
      adv.gatherMode="slow"; advGatherDone(); if(adv.phase==="at"&&advPoints107.every(p=>p.done)) advSpawnPoints107(); }
    else if(pt){ adv.msg="🎒負重滿，跟箭頭行返城交貨"; advHudRender(); } }
  else if(adv.phase==="return"){
    if(dist101(av.position,{x:0,z:7})<3.2){ const delivered110=autoDeliver110("adventure"); const granted102=delivered110.granted; // v110返城自動交貨,池滿卸倉庫待交唔再剩負重卡住
      if(adv.hp<100) advRecoverBegin115();
      adv.phase="idle"; window.__aenoAdvOutside103=false; adv.msg=adv.hp<100
        ? `🏠返到城交貨材料+${granted102}${st.advCarry101?`（今日池滿，${st.pendingCarry110}喺倉庫待交明日自動入池）`:""}，受傷休息復原中（血${Math.round(adv.hp)}/100，100%先再出城）`
        : `🏠返到城交貨材料+${granted102}${st.advCarry101?`（今日池滿，${st.pendingCarry110}喺倉庫待交明日自動入池）`:""} · ${advXp(6,"返城交貨")}`; advHudRender();
      setTimeout(()=>{adv.msg="";advHudRender();},5000); }
    else advHudRender(); }
  else if(adv.phase==="gathering"&&Date.now()>=adv.gatherUntil) advGatherDone();
  else if(adv.phase==="fight"&&adv.beast){
    if(adv.mesh){ const dx=av.position.x-adv.mesh.position.x, dz=av.position.z-adv.mesh.position.z, dd=Math.hypot(dx,dz);
      if(dd>14){ adv.msg="🏃你帶主角跑甩咗！跌一半負重"; const drop=fleeDrop102(st.advCarry101); st.advCarry101-=drop; save94();
        adv.beast=null; advClearBeast(); adv.phase="at"; advHudRender(); return; }
      if(dd>2.4){ const sp=adv.beast.kind==="bird"?3.4:2.6; adv.mesh.position.x+=dx/dd*sp*0.3; adv.mesh.position.z+=dz/dd*sp*0.3; }
      adv.mesh.lookAt(av.position.x,adv.mesh.position.y,av.position.z);
      if(!adv.mesh.userData.ctl83) adv.mesh.position.y+=Math.sin(Date.now()/280)*0.012;
      adv.mesh.children.forEach(c=>{ if(c.name==="wing101") c.rotation.x+=Math.sin(Date.now()/90)*0.02; }); }
    if(Date.now()>=adv.lastBite && adv.mesh && frameCheck132(adv.mesh,window.__aenoScene?.camera) && Math.hypot(av.position.x-adv.mesh.position.x,av.position.z-adv.mesh.position.z)<3.2){ adv.lastBite=Date.now()+2000;
      const heal=helperBonus101(st.helpers101).heal; const prevSelf102=adv.hp;
      adv.hp=Math.max(1,adv.hp-adv.beast.dmg+heal); st.advHp101=Math.round(adv.hp);
      let dropTxt102="";
      if(adv.beast.kind==="rival"){ let drops=woundDrops102(prevSelf102,adv.hp,100,st.prey101.length+Math.ceil(st.advCarry101/5));
        const lost=[]; while(drops-->0){ if(st.prey101.length) lost.push(st.prey101.pop());
          else if(st.advCarry101>0){ const c=Math.min(5,st.advCarry101); st.advCarry101-=c; lost.push("🎒負重"+c); } }
        if(lost.length) dropTxt102=`，每傷10%跌一份：${lost.join("、")}俾對手執咗`; }
      save94();
      if(woundReturn101(adv.hp,100)) advWoundedReturn101(adv.beast.label);
      else { adv.msg=`${adv.beast.label}${adv.beast.kind==="rival"?"射傷你":"咬你"}-${adv.beast.dmg}血${heal?`，藥師幫手回血+${heal}`:""}${dropTxt102}，開槍還擊！`; advHudRender(); } } }
},300);
window.__aenoAdv101=()=>({phase:adv.phase,dest:adv.dest?.id||null,lv:st.advLv101,xp:st.advXp101,carry:st.advCarry101,pending110:st.pendingCarry110,hp:adv.hp,beast:adv.beast?.kind||null,beastHp:adv.beastHp,helpers:st.helpers101.length,prey:st.prey101.length,recoverUntil:st.recoverUntil101});

// ===== v104 W1+W2 真正隨機野外：遠征地圖隨機節點(確定性種子)+實例化野外場景 =====
// 後台判斷：唔再喺家島搬位；舊4近郊保留。Firebase/即時多人唔做(靜態站零後端)。
// 野外場景係獨立overlay實例(半徑60,InstancedMesh),退出dispose釋放;獎勵入負重返城交貨入120池,唔派AENO。
st.wild104 = (st.wild104 && typeof st.wild104==="object") ? st.wild104 : { used:{}, scoutSlot:-1, supply:null };
if (!st.wild104.used || typeof st.wild104.used!=="object") st.wild104.used={};
if (!Number.isFinite(st.wild104.stage) || st.wild104.stage<1) st.wild104.stage=1;
if (!Number.isFinite(st.wild104.curStage) || st.wild104.curStage<1) st.wild104.curStage=st.wild104.stage;
if (!Number.isFinite(st.wild104.orePity) || st.wild104.orePity<0) st.wild104.orePity=0;
if (!Number.isFinite(st.wild104.gunRangeLv) || st.wild104.gunRangeLv<0) st.wild104.gunRangeLv=0;
// v174 修復舊檔：已過第10關獸王但冇隨從（舊版只計擊殺唔入檔），補認主跟身，唔重打
try{ const stages174=st.wild104.stages||{}; const max174=Math.max(1,...Object.values(stages174).map(r=>Math.floor(r&&r.max)||1),Math.floor(st.wild104.stage)||1);
  if(max174>10&&!guardian174()) setGuardian174({name:"獸王·灰毛大狼",hue:280,gen:0,rarity:"大佬獸王",at:Date.now(),blood171:0,mut171:0,mutStage171:0,flesh171:0}); }catch{}
function getTerrainStage150(terrain){
  const key = terrain || wild104.node?.terrain || st.story125?.lastDest || "forest";
  if (!st.wild104.stages || typeof st.wild104.stages !== "object") {
    const oldMax = Math.max(1, Math.floor(st.wild104.stage) || 1);
    const oldLast = st.story125?.lastDest || "forest";
    st.wild104.stages = {};
    for (const id of ["river", "sea", "mountain", "forest"]) {
      st.wild104.stages[id] = { max: id === oldLast ? oldMax : 1, cur: id === oldLast ? oldMax : 1 };
    }
  }
  if (!st.wild104.stages[key]) st.wild104.stages[key] = { max: 1, cur: 1 };
  const rec = st.wild104.stages[key];
  rec.max = Math.max(1, Math.floor(rec.max) || 1);
  rec.cur = Math.max(1, Math.min(rec.max, Math.floor(rec.cur) || 1));
  return rec;
}
function curGunRange151(){ return gunRangeForLv151(st.wild104?.gunRangeLv||0); }
function makeRecruitLabelSprite151(text="🥷 可招攬幫手"){
  const cv=document.createElement("canvas"); cv.width=256; cv.height=64;
  const x=cv.getContext("2d");
  x.fillStyle="rgba(10,32,26,.88)"; x.strokeStyle="#6bffc6"; x.lineWidth=4;
  x.beginPath(); x.roundRect(6,6,244,52,22); x.fill(); x.stroke();
  x.fillStyle="#7effc6"; x.font="bold 28px sans-serif"; x.textAlign="center"; x.textBaseline="middle";
  x.fillText(text,128,33);
  const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));
  sp.scale.set(2.8,0.7,1); sp.position.set(0,3.2,0); sp.renderOrder=6;
  return sp;
}
let wild104 = { open:false, node:null, renderer:null, scene:null, camera:null, raf:0, hero:null,
  points:[], beast:null, beastHp:0, beastMax:0, joy:{x:0,y:0}, keys:{}, lastShot:0, lastBite:0, msg:"", busy:false, npc133:"", npcKind133:"story", npcQueue133:[], npcUntil133:0, lastChat134:0, nextChat134:0, stage3EnterAt150:0, bonusMystery150:null, shock150:null, stageCleared150:false };
const wildNodesNow104 = () => wildNodes104("aeno-planet-1", dayKey(), wildSlot104(Date.now()));
const wildSupplyNow104 = () => { st.wild104.supply = wildSupply123(st.wild104.supply); return st.wild104.supply; }; // v123舊檔補滿100清明日鎖
function supplyRefillCity123(){ const r=supplyCityRefill123(st.wild104.supply); st.wild104.supply=r.supply; save94(); return r; }

// v133 對白獨立通道
// 任務訊息唔可以覆寫對白
function setNpc133(text,kind134="story"){
  if(!text) return;
  if(!wild104.npc133||Date.now()>=wild104.npcUntil133){
    wild104.npc133=text;
    wild104.npcKind133=kind134;
    wild104.npcUntil133=Date.now()+6000;
  }else if(wild104.npcQueue133.length<4){
    wild104.npcQueue133.push({text:text,kind134:kind134});
  }
}
function npcAdvance134(){
  const next134=wild104.npcQueue133.shift();
  wild104.npc133=next134?(typeof next134==="string"?next134:next134.text):"";
  wild104.npcKind133=next134&&typeof next134==="object"?next134.kind134:"story";
  wild104.npcUntil133=wild104.npc133?Date.now()+6000:0;
}
function npcTick133(){
  if(wild104.npc133&&Date.now()>=wild104.npcUntil133) npcAdvance134();
}
function npcNext133(){
  npcAdvance134();
  wildHud104();
}
function clearChat134(){
  wild104.npcQueue133=wild104.npcQueue133.filter(x134=>typeof x134==="object"&&x134.kind134!=="chat");
  if(wild104.npcKind133==="chat") npcAdvance134();
}
function maybeChat134(source134){
  if(!wild104.open||wild104.beast||wild104.returning116||!wild104.node) return false;
  const now134=Date.now();
  if(source134==="gather"&&Math.random()>=CHAT134.gatherChance) return false;
  const busy134=!!wild104.npc133&&now134<wild104.npcUntil133||wild104.npcQueue133.length>0;
  if(!chatDue134(now134,wild104.lastChat134,!!wild104.beast,busy134)) return false;
  const terrain134=wild104.node.terrain;
  let text134="";
  if(terrain134==="forest"&&st.advLv101>=6&&!st.beastKing134.defeated&&Math.random()<0.15){
    text134=BEAST_KING134.lines.ambient;
  }else{
    const pool134=chatPool134(terrain134);
    const seen134=ensureChatSeen134(terrain134);
    const picked134=pickChat134(pool134,seen134,Math.random());
    if(!picked134) return false;
    st.story134.seen[terrain134]=picked134.reset?[picked134.index]:[...new Set([...seen134,picked134.index])];
    text134=picked134.text;
  }
  wild104.lastChat134=now134;
  wild104.nextChat134=now134+CHAT134.ambientMs;
  save94();
  setNpc133(text134,"chat");
  wildHud104();
  return true;
}
function questStage123(){ return wild104.quest123?.stage||0; }
function questAdvanceLive123(event,msg){ if(!wild104.quest123) return; const before=wild104.quest123.stage;
  const nq=questAdvance123(wild104.quest123,event); wild104.quest123={...wild104.quest123,...nq};
  if(wild104.quest123.stage!==before){ try{window.AenoFX121?.pop(document.getElementById("wildHud104"));}catch{} }
  if(msg) wild104.msg=msg;
  refreshQuestPoints123();
  if(wild104.quest123.stage===3 && !spawnBeastKing134()) stageGuardian137(); // v141還原v137 staging
  wildHud104(); }
function spawnBossMinions150(count, around){
  if(!wild104.open||!wild104.scene||!around||count<=0) return;
  const keep=wild104.beastMesh;
  for(let i=0;i<count;i++){
    const ang=(i+0.5)*Math.PI+(Math.random()-0.5)*0.8;
    const mx=Math.max(-40,Math.min(40,around.x+Math.cos(ang)*5.5));
    const mz=Math.max(-44,Math.min(50,around.z+Math.sin(ang)*5.5));
    const mesh=wildBeastMesh104("land",{x:mx,z:mz});
    if(mesh) wild104.roam108.push({kind:"land",phase:Math.random()*6.28,mesh,x:mx,z:mz,minion150:true});
  }
  wild104.beastMesh=keep;
}
function triggerShockwave150(bossPos, radius=6.4, dmg=12){
  if(!wild104.open||!wild104.scene||!bossPos||wild104.shock150) return;
  const geo=new THREE.RingGeometry(0.8,radius,36);
  const mat=new THREE.MeshBasicMaterial({color:0xff3344,transparent:true,opacity:0.42,side:THREE.DoubleSide,depthWrite:false});
  const ring=new THREE.Mesh(geo,mat);
  ring.rotation.x=-Math.PI/2;
  const y=(wild104.h146?wild104.h146(bossPos.x,bossPos.z):0)+0.16;
  ring.position.set(bossPos.x,y,bossPos.z);
  wild104.scene.add(ring);
  const innerGeo=new THREE.CircleGeometry(0.5,28);
  const innerMat=new THREE.MeshBasicMaterial({color:0xff6644,transparent:true,opacity:0.35,side:THREE.DoubleSide,depthWrite:false});
  const inner=new THREE.Mesh(innerGeo,innerMat);
  inner.rotation.x=-Math.PI/2; inner.position.set(bossPos.x,y+0.02,bossPos.z);
  wild104.scene.add(inner);
  wild104.shock150={x:bossPos.x,z:bossPos.z,radius,dmg,startAt:Date.now(),durMs:1850,ring,inner,geo,mat,innerGeo,innerMat};
  wild104.msg="⚠️ 大佬震盪波！1.8秒內行開紅圈閃避！";
  wildHud104();
}
function clearShockwave150(){
  const sw=wild104.shock150; if(!sw) return;
  sw.ring?.parent?.remove(sw.ring); sw.inner?.parent?.remove(sw.inner);
  sw.geo?.dispose?.(); sw.mat?.dispose?.(); sw.innerGeo?.dispose?.(); sw.innerMat?.dispose?.();
  wild104.shock150=null;
}
function showStageClearCard150(stageNum, rew, nextStageNum, nextType){
  const wrap=wild104.wrap149; if(!wrap) return;
  wrap.querySelector("#wildStageClear150")?.remove();
  const oreLabel=ORE_GRADES101.find(x=>x.id===rew.oreGrade)?.label||"🪨凡礦";
  const nextTag=nextType==="boss"?`👑第${nextStageNum}關：巨型大佬戰！`:nextType==="elite"?`⚡第${nextStageNum}關：精英戰！`:`🚩第${nextStageNum}關：普通關`;
  const el=document.createElement("div"); el.id="wildStageClear150";
  el.style.cssText="position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:88;width:min(92vw,400px);background:rgba(10,16,38,.96);color:#fff;border:3px solid #ffd166;border-radius:18px;padding:18px 16px;text-align:center;box-shadow:0 18px 46px rgba(0,0,0,.65)";
  el.innerHTML=`<div style="font-size:24px;font-weight:900;color:#ffd166">🏆 第 ${stageNum} 關過關！</div>
    <div style="margin:10px 0;font-size:16px;line-height:1.6">
      <div>🎒 過關材料：<b>+${rew.carry}</b></div>
      <div>${oreLabel}：<b>+${rew.oreCount}</b></div>
      <div>✨ 經驗：<b>+${rew.xp}</b></div>
      <div style="margin-top:6px;color:#7ee8fa;font-weight:700">下一站 → ${nextTag}</div>
    </div>
    <div style="display:flex;gap:10px;justify-content:center;margin-top:12px">
      <button id="scNext150" style="flex:1;min-height:52px;border-radius:14px;border:none;background:linear-gradient(92deg,#46e6a0,#ffd76a);color:#10240f;font-size:18px;font-weight:900">下一關 ➡️</button>
      <button id="scHome150" style="flex:1;min-height:52px;border-radius:14px;border:2px solid #ffd166;background:#7a2f2f;color:#fff;font-size:17px;font-weight:800">🏠 返城結算</button>
    </div>`;
  wrap.appendChild(el);
  el.querySelector("#scNext150").onclick=()=>{
    el.remove();
    const curNodeIdx=wild104.node?.index??0;
    const tRec=getTerrainStage150(wild104.node?.terrain);
    tRec.cur=nextStageNum; if(nextStageNum>tRec.max) tRec.max=nextStageNum;
    st.wild104.curStage=tRec.cur; st.wild104.stage=tRec.max; save94();
    wildDispose104();
    wildStart104(curNodeIdx, true);
  };
  el.querySelector("#scHome150").onclick=()=>{ el.remove(); wildReturn104(); };
}
function spawnStageGuardianNow150(){
  if(!wild104.open||!wild104.hero||wild104.beast) return false;
  const curS=getTerrainStage150(wild104.node?.terrain).cur;
  const kinds=wild104.node?.beastKinds||["land"];
  const kind=stageType150(curS)==="normal"?kinds[0]:"land";
  const prof=stageBossProfile150(curS,kind,st.advLv101,wild104.node?.tier||1);
  const bx=wild104.hero.position.x-2.8, bz=wild104.hero.position.z-8.5;
  const mesh=wildBeastMesh104(kind,{x:bx,z:bz},{king134:prof.type==="boss",bossProfile150:prof});
  if(!mesh) return false;
  wild104.beast={kind,label:prof.label,hp:prof.hp,xp:prof.xp,dmg:prof.dmg,king134:prof.type==="boss",bossType150:prof.type,shockwaveDmg150:prof.shockwaveDmg,minions150:prof.minions,biteMs150:prof.biteMs,phase150:1,enraged134:false,nextShock150:Date.now()+8500};
  wild104.beastHp=wild104.beastMax=prof.hp;
  wild104.lastBite=Date.now()+2800;
  wild104.beastMesh=mesh;
  huntSafeUntil109Set137();
  if(prof.type==="boss"){
    setNpc133(`⚠️ 第${curS}關大佬降臨！佢會放紅圈震盪波同召喚小狼，記得拉扯走位！`,"story");
    wild104.msg=`${prof.label} 現身！血 ${prof.hp}`;
  } else if(prof.type==="elite"){
    setNpc133(`⚡ 第${curS}關精英守護獸出現！半血後會狂怒加速。`,"story");
    wild104.msg=`${prof.label} 現身！血 ${prof.hp}`;
  } else {
    wild104.msg=`🐺 守護獸喺你正前方，開槍打低佢！`;
  }
  wildHud104();
  return true;
}
function stageGuardian137(){
  if(!wild104.open||!wild104.hero||wild104.beast) return false;
  const curS=getTerrainStage150(wild104.node?.terrain).cur;
  // Elite & Boss stages always spawn the proper multi-phase stage guardian directly in view!
  if(stageType150(curS)!=="normal") return spawnStageGuardianNow150();
  const plan=stage3Staging137(wild104.hero.position, wild104.roam108||[]);
  if(!plan) return spawnStageGuardianNow150();
  const r137=plan.roam;
  if(plan.move){ r137.x=plan.x; r137.z=plan.z;
    if(r137.mesh) r137.mesh.position.set(r137.x, (wild104.h146?wild104.h146(r137.x,r137.z):0), r137.z); }
  huntSafeUntil109Set137();
  wild104.msg="🐺守護獸喺左前方，行近開槍或者跑甩！";
  return true;
}
function huntSafeUntil109Set137(){ const huntSafeUntil109=Date.now()+HUNT137.safeMs; wild104.huntSafeUntil109=huntSafeUntil109; }
function spawnBeastKing134(){
  if(!wild104.open||wild104.beast||!wild104.hero) return false;
  if(!beastKingEligible134(st.advLv101,wild104.node?.terrain,st.beastKing134)) return false;
  const stats134=beastKingStats134(st.advLv101,wild104.node.tier);
  clearChat134();
  wild104.beast={kind:"land",label:"👑獸王·灰毛大狼",hp:stats134.hp,xp:stats134.xp,dmg:stats134.dmg,king134:true,enraged134:false,bossType150:"boss",shockwaveDmg150:14,minions150:1,biteMs150:2400,phase150:1,nextShock150:Date.now()+6500};
  wild104.beastHp=wild104.beastMax=stats134.hp;
  wild104.lastBite=Date.now()+2500;
  wildBeastMesh104("land",{x:wild104.hero.position.x-4.2,z:wild104.hero.position.z-1.8},{king134:true});
  setNpc133(BEAST_KING134.lines.open,"story");
  wild104.msg="👑獸王落場！血"+stats134.hp+"，半血嘶吼加速。";
  return true;
}
function refreshQuestPoints123(){ const stg=questStage123();
  if(stg===3) wild104.stage3EnterAt150=Date.now();
  for(const pt of wild104.points||[]){ const show=(stg===0&&pt.kind==="clue1")||(stg===1&&pt.kind==="clue2")||
    (stg===2&&pt.kind==="res"&&!pt.done)||(stg===5&&pt.kind==="treasure")||(pt.kind==="camp"&&!pt.done);
    if(pt.mesh)pt.mesh.visible=show&&!pt.done; if(pt.beam)pt.beam.visible=show&&!pt.done; if(pt.crystals)pt.crystals.forEach(c=>c.visible=show); }
  if(stg===4&&!wild104.mystery108&&!wild104.beast&&wild104.scene){ // v123特別人物保證出現,直接企喺主角前方視野內
    wild104.person132=person132(wild104.node?.terrain,st.helpers101.map(h=>h.name));
    const px=Math.max(-36,Math.min(36,(wild104.hero?.position.x||0)+3.2));
    const pz=Math.max(-42,Math.min(44,(wild104.hero?.position.z||0)-8.5));
    const pm=wildPersonMesh108(px,pz);
    if(pm){
      const beacon=new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.48,8,8,1,true),new THREE.MeshBasicMaterial({color:0x7effc6,transparent:true,opacity:0.35,side:THREE.DoubleSide,depthWrite:false}));
      beacon.position.y=4; pm.add(beacon); pm.add(makeRecruitLabelSprite151("🥷 "+wild104.person132.who));
    }
    wild104.mystery108={mesh:pm,phase:1.7};
    wild104.msg=`🥷${wild104.person132.who}企喺你右前方發光位置，行近就俘虜／招攬！`; } }
function questTarget123(){ const stg=questStage123(), pts=wild104.quest123?.points||{};
  if(stg===0)return pts.clue1; if(stg===1)return pts.clue2;
  if(stg===2){ const open=(wild104.points||[]).filter(x=>x.kind==="res"&&!x.done);
    if(open.length&&wild104.hero) return open.sort((a,b)=>Math.hypot(a.x-wild104.hero.position.x,a.z-wild104.hero.position.z)-Math.hypot(b.x-wild104.hero.position.x,b.z-wild104.hero.position.z))[0]; return null; }
  if(stg===3){
    if(wild104.beastMesh) return {x:wild104.beastMesh.position.x,z:wild104.beastMesh.position.z};
    const r=(wild104.roam108||[]).filter(x=>x.mesh&&wild104.hero).sort((a,b)=>Math.hypot(a.x-wild104.hero.position.x,a.z-wild104.hero.position.z)-Math.hypot(b.x-wild104.hero.position.x,b.z-wild104.hero.position.z))[0];
    return r?{x:r.x,z:r.z}:(wild104.hero?{x:wild104.hero.position.x-2.8,z:wild104.hero.position.z-8.5}:null);
  }
  if(stg===4)return pts.person; if(stg===5)return pts.treasure; return null; }
function wildMapHtml104(){
  const nodes = wildNodesNow104(), slot = wildSlot104(Date.now());
  const revealed = st.wild104.scoutSlot===slot ? nodes.length : WILD_VISIBLE104;
  const sup = wildSupplyNow104();
  const btns = nodes.slice(0,revealed).map(n=>{
    const used = st.wild104.used[n.id]||0;
    return `<button data-wild104="${n.index}">${n.label} 距離${n.tier} 採${n.res}${n.ore?" 💎":""} ${{traveler:"🩹",merchant:"🧳",bandit:"🥷",chest:"🎁",ruin:"🏛️",none:""}[n.eventKind]||""} 風險${Math.round(n.risk*100)}% 入場唔限次${used?` 已採${used}次遞減`:""}</button>`;
  }).join("");
  const dots=nodes.map((n,i)=>{ const x=50+n.mapX/7, y=50+n.mapZ/7;
    return i<revealed?`<circle cx="${x}" cy="${y}" r="4.5" fill="#ffd166" stroke="#7a4a00"/><text x="${x}" y="${y+1.6}" font-size="5" text-anchor="middle" fill="#222">${n.tier}</text>`
      :`<circle cx="${x}" cy="${y}" r="4.5" fill="#334" stroke="#889"/><text x="${x}" y="${y+1.6}" font-size="5" text-anchor="middle" fill="#cde">?</text>`; }).join("");
  const mapSvg=`<svg viewBox="0 0 100 100" style="width:min(72vw,260px);height:auto;display:block;margin:6px auto;background:radial-gradient(circle,#1d3a2a 0 18%,#14243a 55%,#0a1024);border:2px solid #ffd166;border-radius:12px" role="img" aria-label="遠征地圖"><circle cx="50" cy="50" r="16" fill="none" stroke="#5f8" stroke-dasharray="2 2"/><circle cx="50" cy="50" r="32" fill="none" stroke="#468" stroke-dasharray="2 2"/><circle cx="50" cy="50" r="47" fill="none" stroke="#345" stroke-dasharray="2 2"/>${dots}<text x="50" y="52" font-size="7" text-anchor="middle">🏠</text><text x="50" y="8" font-size="6" text-anchor="middle" fill="#cde">北</text></svg>`;
  return `<h3>🗺️遠征地圖（隨機野外，每6小時刷新，唔係家附近）</h3>
  ${mapSvg}
  <div>🎒補給 ${sup.n}/${sup.max}份（乾糧+藥水+箭矢，城內即時補滿，約可留${supplyMinutes123(sup.n)}分鐘）· 圓圈數字=距離等級 · ? =未偵察 · 越遠礦越靚、風險越高</div>
  ${btns}${revealed<nodes.length?`<button id="wildScout104">🔭偵察揭開其餘節點（補給-5）</button>`:"<div>全部節點已揭開</div>"}`;
}
function wildFade104(text, sec, done){ // 路程/載入畫面淡入淡出
  let el=document.getElementById("wildFade104");
  if(!el){ el=document.createElement("div"); el.id="wildFade104";
    el.style.cssText="position:fixed;inset:0;z-index:80;background:linear-gradient(180deg,#7ec8e8 0%,#cfeef7 55%,#e8cf8a 100%);color:#14304a;display:flex;flex-direction:column;gap:16px;align-items:center;justify-content:center;font-size:22px;font-weight:800;text-align:center;padding:24px;transition:opacity .4s";
    document.body.appendChild(el); }
  el.innerHTML=`<div>${text}</div><div style="width:min(70vw,320px);height:14px;background:rgba(255,255,255,.65);border:2px solid #14304a;border-radius:99px;overflow:hidden"><div id="wildFadeBar115" style="height:100%;width:0;background:#ff8c42;transition:width ${Math.max(0.6,sec)}s linear"></div></div>`;
  el.style.display="flex"; el.style.opacity="1";
  requestAnimationFrame(()=>{ const b=document.getElementById("wildFadeBar115"); if(b)b.style.width="100%"; });
  setTimeout(()=>{ el.style.opacity="0"; setTimeout(()=>{ el.style.display="none"; done&&done(); },420); }, Math.max(600,sec*1000));
}
function wildDispose104(){ cancelAnimationFrame(wild104.raf);
  clearShockwave150();
  if(wild104.scene){ try{ wild104.scene.environment?.dispose?.(); wild104.scene.environment=null; }catch{} } // v141 dispose環境唔誤殺共用
  if(wild104.vrmCtl){ try{wild104.vrmCtl.dispose?.();}catch{} wild104.vrmCtl=null; }
  if(wild104.scene) dispose131(wild104.scene);
  if(wild104.renderer){ try{wild104.renderer.dispose(); wild104.renderer.forceContextLoss?.();}catch{} wild104.renderer.domElement.remove(); } dispatchEvent(new Event("resize"));
  document.getElementById("wildWrap104")?.remove();
  wild104={...wild104,open:false,vrmCtl:null,npc133:"",npcKind133:"story",npcQueue133:[],npcUntil133:0,lastChat134:0,nextChat134:0,node:null,renderer:null,scene:null,camera:null,hero:null,points:[],beast:null,beastMesh:null,roam108:[],mystery108:null,bonusMystery150:null,shock150:null,stageCleared150:false,busy:false,returning116:false,frozen148:false,err148:0};
  if(wild104.keyHandler){removeEventListener("keydown",wild104.keyHandler);removeEventListener("keyup",wild104.keyHandler);}
  if(wild104.resizeHandler)removeEventListener("resize",wild104.resizeHandler);
  window.__aenoAdvOutside103=false; }
function wildClearBeast105(){ clearShockwave150(); if(wild104.beastMesh){ wild104.beastMesh.parent?.remove(wild104.beastMesh); dispose131(wild104.beastMesh); wild104.beastMesh=null; } wild104.beast=null; wild104.person132=null; wild104.huntSafeUntil109=Date.now()+HUNT109.cooldownMs; } // v109戰後喘息,下一隻唔即刻接住咬
function wildHud104(){
  npcTick133();
  const el=document.getElementById("wildHud104"); if(!el||!wild104.node) return;
  const n=wild104.node, near=wild104.points.find(p=>!p.done && Math.hypot(p.x-wild104.hero.position.x,p.z-wild104.hero.position.z)<3.4);
  const curS150=getTerrainStage150(n.terrain).cur, stType150=stageType150(curS150);
  const stBadge150=stType150==="boss"?`👑第${curS150}關(大佬)`:stType150==="elite"?`⚡第${curS150}關(精英)`:`🚩第${curS150}關`;
  const rng151=curGunRange151();
  const state109=(wild104.beast?("beast:"+wild104.beast.kind+(wild104.beast.bossType150||"")):near?"near":"roam")+":"+questStage123()+":"+(wild104.quest123?.res||0)+":"+wildSupplyNow104().n+":"+(wild104.npc133?"npc":"")+":"+curS150+":"+rng151;
  const sup123=wildSupplyNow104(), tgt123=questTarget123();
  let dir123="守護獸喺附近"; if(tgt123&&wild104.hero){ const dx=tgt123[0]!==undefined?tgt123[0]-wild104.hero.position.x:tgt123.x-wild104.hero.position.x;
    const dz=tgt123[1]!==undefined?tgt123[1]-wild104.hero.position.z:tgt123.z-wild104.hero.position.z;
    const dirs=["北↑","東北↗","東→","東南↘","南↓","西南↙","西←","西北↖"];
    dir123=`${dirs[Math.round(((Math.atan2(dx,-dz)*180/Math.PI)+360)/45)%8]} ${Math.round(Math.hypot(dx,dz))}步`; }
  // v149近獸未入鏡主動方向 + bonus recruit NPC hint
  let nearHint149="";
  if(wild104.hero&&!wild104.beast){
    const roam149=(wild104.roam108||[]).filter(r=>r.mesh).map(r=>({r,d:Math.hypot(r.x-wild104.hero.position.x,r.z-wild104.hero.position.z)})).sort((a,b)=>a.d-b.d)[0];
    const anyInFrame151=(wild104.roam108||[]).some(r=>r.mesh&&frameCheck132(r.mesh,wild104.camera)); // v151有獸入鏡可打就唔再出另一隻未入鏡提示,同開槍掣同源
    if(roam149&&roam149.d<=16&&!anyInFrame151){
      if(frameCheck132(roam149.r.mesh,wild104.camera)){ if((wild104.msg||"").includes("未入鏡")) wild104.msg=""; }
      else nearHint149=` · 👀${BEASTS101[roam149.r.kind]?.label||"🐺野獸"}喺${dirHint132(roam149.r.x-wild104.hero.position.x,roam149.r.z-wild104.hero.position.z)}（未入鏡）`;
    } else if(wild104.bonusMystery150?.mesh){
      const bm=wild104.bonusMystery150.mesh;
      const bd=Math.round(Math.hypot(bm.position.x-wild104.hero.position.x,bm.position.z-wild104.hero.position.z));
      if(bd<=32) nearHint149=` · 🥷可招攬幫手喺${dirHint132(bm.position.x-wild104.hero.position.x,bm.position.z-wild104.hero.position.z)}`;
    }
  } else if(wild104.beast&&wild104.beastMesh&&frameCheck132(wild104.beastMesh,wild104.camera)&&(wild104.msg||"").includes("未入鏡")) wild104.msg="";
  const top109=`<div style="font-size:17px;font-weight:800;line-height:1.45">${stBadge150} <b>${n.label}</b> · 🤝${st.helpers101.length}/${HELPER_CAP101}<br>❤️${Math.max(0,Math.round(adv.hp))} · 🎒${st.advCarry101}/${CARRY_CAP101} · 🍖${sup123.n} · Lv.${st.advLv101} · 🎯射程${rng151}</div><div style="font-size:17.5px;font-weight:900;color:#ffe699;margin-top:3px">🎯${questObjective123(wild104.quest123)} · ${dir123}${nearHint149}</div>`;
  const bossPct=wild104.beast&&wild104.beastMax?Math.max(0,Math.min(100,Math.round(wild104.beastHp/wild104.beastMax*100))):0;
  const phaseTxt=wild104.beast?.phase150===3?"🔥狂暴！":wild104.beast?.phase150===2?"⚡震盪狂怒":"";
  const bossBarHtml=wild104.beast?`<div id="wildBossBar150" style="margin:4px 0"><div style="display:flex;justify-content:space-between;font-size:16.5px;font-weight:900"><span>${wild104.beast.label} ${phaseTxt}</span><span>${wild104.beastHp}/${wild104.beastMax}</span></div><div style="position:relative;height:13px;background:#261a22;border-radius:999px;overflow:hidden;border:1.5px solid #ffd166"><div id="wildBossFill150" style="height:100%;width:${bossPct}%;background:${wild104.beast.phase150===3?"linear-gradient(90deg,#ff1f4b,#ff7b00)":wild104.beast.bossType150==="boss"?"linear-gradient(90deg,#ff4d4d,#ffd166)":"#ff884d"};transition:width .18s"></div>${wild104.beast.bossType150==="boss"?`<span style="position:absolute;left:30%;top:0;bottom:0;width:2px;background:#fff"></span><span style="position:absolute;left:65%;top:0;bottom:0;width:2px;background:#fff"></span>`:""}</div></div>`:"";
  {const q=id=>document.getElementById(id),b=wild104.beast;
   const nearRoam129=wild104.hero?(wild104.roam108||[]).some(r=>r.mesh&&Math.hypot(r.x-wild104.hero.position.x,r.z-wild104.hero.position.z)<rng151&&frameCheck132(r.mesh,wild104.camera)):false;
   const beastInFrame132=b?frameCheck132(wild104.beastMesh,wild104.camera):false;
   if(q("wildActShoot112")){q("wildActShoot112").style.opacity=(beastInFrame132||nearRoam129)?"1":".45";q("wildActShoot112").textContent="🔫開槍";q("wildActShoot112").title=(beastInFrame132||nearRoam129)?"":"目標未入鏡，行近啲先開到槍";}
   if(q("wildActCapture112")){q("wildActCapture112").style.opacity=(b?.kind==="mystery"&&beastInFrame132)?"1":".45";q("wildActCapture112").textContent="🤝捕捉";q("wildActCapture112").title="神秘人物入鏡先捕捉到";}
   if(q("wildActRecruit112")){const person143=b?.kind==="mystery"||!!wild104.mystery108||!!wild104.bonusMystery150;
     const inFrame143=b?.kind==="mystery"?beastInFrame132:(wild104.mystery108?frameCheck132(wild104.mystery108.mesh,wild104.camera):(wild104.bonusMystery150?frameCheck132(wild104.bonusMystery150.mesh,wild104.camera):false));
     const pay143=recruitPay143(st.advCarry101,st.materials);
     q("wildActRecruit112").style.opacity=(person143&&inFrame143&&pay143.ok)?"1":".45";
     q("wildActRecruit112").textContent=recruitLabel143(st.advCarry101,st.materials);
     q("wildActRecruit112").title=!person143?"等特別人物出現":!inFrame143?"特別人物已出現，行近入鏡先招攬到":!pay143.ok?`食物唔夠，仲差${pay143.short}份`:"請食招攬，先扣負重";}}
  // v109開槍掣常駐DOM:咬傷/開槍只更新文字,唔成個HUD innerHTML重繪換走掣食撳
  if(el.dataset.state109===state109 && el.querySelector("#wildHudTop109")){
    el.querySelector("#wildHudTop109").innerHTML=top109;
    const m=el.querySelector("#wildHudMsg109"); if(m)m.textContent=wild104.msg||"";
    const npcEl133=el.querySelector("#wildNpc133"); if(npcEl133){npcEl133.textContent=wild104.npc133?wild104.npc133+"  ▶":"";npcEl133.style.display=wild104.npc133?"block":"none";}
    const bEl=el.querySelector("#wildHudBeast109"); if(bEl&&wild104.beast)bEl.textContent=`${wild104.beast.label}血${wild104.beastHp}/${wild104.beastMax} `;
    const fill=el.querySelector("#wildBossFill150"); if(fill&&wild104.beast){ fill.style.width=`${bossPct}%`; if(wild104.beast.phase150===3) fill.style.background="linear-gradient(90deg,#ff1f4b,#ff7b00)"; }
    return;
  }
  el.dataset.state109=state109;
  const summonBtn=questStage123()===3&&!wild104.beast?`<button id="wildSummonBoss150" style="background:#7a2e9e;font-size:16px;padding:8px 14px;min-height:42px;border-radius:12px;border:2px solid #ffd166;color:#fff;font-weight:900">⚔️ ${stType150==="boss"?"直衝大佬！":stType150==="elite"?"召喚精英獸！":"召喚守護獸！"}</button>`:"";
  el.innerHTML=`<span id="wildHudTop109">${top109}</span>`+
    `<div id="wildHudMsg109" style="color:#ffd166;font-size:16.5px;font-weight:700;margin-top:3px">${wild104.msg||""}</div>`+
    `<div id="wildNpc133" style="display:${wild104.npc133?"block":"none"};background:rgba(255,248,230,.96);color:#26324a;border:2px solid #ffd166;border-radius:12px;padding:8px 11px;margin:4px 0;font-size:17.5px;line-height:1.45;font-weight:700;text-align:left">${wild104.npc133?wild104.npc133+"  ▶":""}</div>`+
    (wild104.beast?`${bossBarHtml}<span id="wildHudBeast109" style="display:none">${wild104.beast.label}血${wild104.beastHp}/${wild104.beastMax} </span><button id="wildShoot104" style="display:none">🔫開槍</button>`+
      (wild104.beast.kind==="mystery"?`<button id="wildRecruit108">🍖請食${recruitLabel143(st.advCarry101,st.materials).slice(2)}</button><button id="wildFlee104">放佢走</button>`:`<button id="wildFlee104">🏃逃走(跌一半負重)</button>`)
      : (summonBtn || (near?`<div style="font-size:16px;color:#b8ffe0">行到目標點自動處理緊…</div>`:`<div style="font-size:15.5px;color:#d6e6ff">搖桿跟🎯行，隨時可返城</div>`)));
  const on=(id,fn)=>{const e=el.querySelector(id); if(e)e.onpointerdown=ev=>{ev.preventDefault();fn();};};
  on("#wildShoot104",wildShoot104);
  on("#wildSummonBoss150",()=>spawnStageGuardianNow150());
  on("#wildRecruit108",wildRecruit108);
  on("#wildFlee104",()=>{ if(wild104.beast?.kind==="mystery"){ const who144=wild104.person132?.who||"特別人物"; wildClearBeast105(); questAdvanceLive123("personRelease","放咗"+who144+"走，佢記住你冇落手，之後可能送情報。"); return; } // v144放走都帶名
    heroPose117("flee",420); const drop=fleeDrop102(st.advCarry101); st.advCarry101-=drop; save94();
    const wasKing134=!!wild104.beast?.king134;
    wildClearBeast105(); questAdvanceLive123("beastFlee",wasKing134?`🏃跑甩獸王，跌負重${drop}；未算擊敗，下次再戰。`:`🏃跑甩守護獸，跌負重${drop}，劇情照推進，唔使硬打。`); });
  on("#wildHome104",wildReturn104);
  on("#wildNpc133",npcNext133);
}
function wildGather104(ptKind){ const n=wild104.node; if(!n||wild104.beast) return;
  if(ptKind==="clue1"){ const seen134=ensureChatSeen134(n.terrain); if(!seen134.includes(0)){ seen134.push(0); save94(); } setNpc133(DEST125[n.terrain]?.lines?.[0]||""); questAdvanceLive123("clue1",`${wild104.quest123.clue1} 經驗+4（追蹤線索）Lv.${st.advLv101}｜目標：${questObjective123({stage:1,res:0})}`); advXp(4,"追蹤線索"); return; }
  if(ptKind==="clue2"){ setNpc133(DEST125[n.terrain]?.warn||""); questAdvanceLive123("clue2",`${wild104.quest123.clue2} 經驗+4（追蹤線索）｜🌿搵到資源唔好貪心，守護獸已經聞到你。`); advXp(4,"追蹤線索"); return; }
  if(ptKind==="camp"){ st.wild104.supply=wildSupply123(st.wild104.supply); st.wild104.supply.n=Math.min(SUPPLY123.max,st.wild104.supply.n+SUPPLY123.camp); save94();
    wild104.msg=`🔥營火休息，補給+${SUPPLY123.camp}（${st.wild104.supply.n}/100）`; wildHud104(); return; }
  if(ptKind==="treasure"){ const runs=st.wild104.treasureRuns123?.day===dayKey()?st.wild104.treasureRuns123.n:0;
    const y=treasureYield123(runs), take=Math.min(y,Math.max(0,CARRY_CAP101-st.advCarry101));
    st.advCarry101+=take; st.wild104.treasureRuns123={day:dayKey(),n:runs+1};
    const og=oreGrade104(n,Math.random()); st.ores101[og]=(st.ores101[og]||0)+1; save94();
    questAdvanceLive123("treasure",`💎深處寶藏到手 🎒+${take}${runs?"（今日重刷遞減）":""} ${ORE_GRADES101.find(x=>x.id===og).label}+1，返城結算啦。`); return; }
  st.wild104.supply=supplySpend123(st.wild104.supply,SUPPLY123.gather); save94(); // v123採集-1份
  if(st.advCarry101>=CARRY_CAP101&&questStage123()!==2){ wild104.msg="🎒負重滿，返程交貨"; wildHud104(); return; }
  const seq=st.wild104.used[n.id]||0; st.wild104.used[n.id]=seq+1; save94(); // 行動序號存檔,結果確定性防重擲
  const act=wildAction104(n,seq);
  const dest={...n}; const y=Math.round(gatherYield101(dest,"slow",seq,st.advLv101)*helperBonus101(st.helpers101).gatherMul*(0.8+act.gatherRoll*0.5));
  const take=Math.min(y,CARRY_CAP101-st.advCarry101); st.advCarry101+=take;
  let msg=`採到${n.res} 🎒+${take} · ${advXp(5,"遠征採集")}`;
  if(n.ore){ const og=oreGrade104(n,act.oreRoll); st.ores101[og]=(st.ores101[og]||0)+1;
    msg+=` ${ORE_GRADES101.find(x=>x.id===og).label}+1`; }
  const pt=wild104.points.find(p=>!p.done && Math.hypot(p.x-wild104.hero.position.x,p.z-wild104.hero.position.z)<3.4);
  if(pt){ pt.done=true; pt.mesh.visible=false; if(pt.beam)pt.beam.visible=false; }
  save94();
  if(!st.wild104.eventDone117)st.wild104.eventDone117={}; if(!st.wild104.eventPending117)st.wild104.eventPending117={};
  const eventEligible117=n.eventKind!=="none"&&!st.wild104.eventDone117[n.id]&&((seq===0&&act.eventRoll<0.35)||st.wild104.eventPending117[n.id]);
  const willEncounter117=false; // v123獸只喺守護獸章由遊走獸觸發,採集唔再隨機疊獸
  if(willEncounter117){ const b=pickBeast101(n,act.beastRoll); // v109場入面已有遊走獸,採集唔再額外刷一隻疊加
    if(eventEligible117){st.wild104.eventPending117[n.id]=1;save94();} // v117事件唔俾遇獸食咗,下次採集先觸發
    wild104.beast=b; wild104.beastHp=wild104.beastMax=b.hp+Math.floor((st.advLv101-1)*4)+n.tier*2;
    wild104.lastBite=Date.now()+2500; wildBeastMesh104(b.kind);
    msg+=` ⚠️${b.label}襲擊，帶槍射佢！`; }
  else if(eventEligible117){ // v117事件獨立觸發只領一次,先寫flag存檔再派獎防重領
    st.wild104.eventDone117[n.id]=1; delete st.wild104.eventPending117[n.id];
    const liveIds117=new Set(wildNodesNow104().map(x=>x.id));
    for(const k of Object.keys(st.wild104.eventDone117)) if(!liveIds117.has(k)) delete st.wild104.eventDone117[k];
    save94();
    const ev=STORY117.event[n.eventKind]||"🌿野外事件";
    if(n.eventKind==="chest"){ const c=Math.min(6,CARRY_CAP101-st.advCarry101); st.advCarry101+=c; msg+=` ${ev} 🎒+${c}`; }
    else if(n.eventKind==="merchant"){ st.prey101.push("🧳商人貨"); msg+=` ${ev}`; }
    else if(n.eventKind==="traveler"){ adv.hp=Math.min(100,adv.hp+15); st.advHp101=Math.round(adv.hp); msg+=` ${ev} ❤️+15 · ${advXp(4,"野外事件")}`; }
    else if(n.eventKind==="bandit"){ const drop=Math.min(3,st.advCarry101); st.advCarry101-=drop; msg+=` ${ev} 🎒-${drop}`; }
    else if(n.eventKind==="ruin"){ st.ores101.spirit=(st.ores101.spirit||0)+1; msg+=` ${ev} 💎靈石+1 · ${advXp(4,"野外事件")}`; }
    else msg+=` ${ev} · ${advXp(4,"野外事件")}`; save94(); }
  if(questStage123()===2){ questAdvanceLive123("res",msg+(questStage123()===3?"｜🐺守護獸出現！開槍、跑甩或者捱到佢退都得，唔使硬打。":""));
    if(questStage123()===2) maybeChat134("gather");
    return; }
  wild104.msg=msg; wildHud104(); maybeChat134("gather"); }
function applyWildStageVar156(g,terrain,mat){
  const curS=Math.max(1,(getTerrainStage150(terrain)?.cur)||1);
  const vars=[
    {kind:"base",tint:null,acc:0xffffff},
    {kind:"antler",tint:0x9ad8ff,acc:0xe6f8ff},
    {kind:"crystal",tint:0xff7b54,acc:0xffb84d},
    {kind:"venom",tint:0x66e095,acc:0xc9ff5e},
    {kind:"armor",tint:0xffd363,acc:0xfff3b0},
    {kind:"wings",tint:0xb889ff,acc:0x9beeff}];
  const v=vars[(curS-1)%vars.length];
  if(v.tint&&mat?.color) mat.color.lerp(new THREE.Color(v.tint),0.48);
  const am=toonMaterial(v.acc);
  if(v.kind==="antler"){
    for(const s of [-1,1]){ const h=new THREE.Mesh(new THREE.ConeGeometry(0.08,0.52,5),am); h.position.set(s*0.2,1.38,0.34); h.rotation.z=s*-0.42; h.rotation.x=0.25; g.add(h); }
  } else if(v.kind==="crystal"){
    for(let i=0;i<4;i++){ const sp=new THREE.Mesh(new THREE.ConeGeometry(0.09,0.42+(i%2)*0.12,5),i%2?am:toonMaterial(0xff3b2f)); sp.position.set(0,1.16+0.04*(i%2),-0.42+i*0.28); g.add(sp); }
  } else if(v.kind==="venom"){
    for(const s of [-1,1]){ const sac=new THREE.Mesh(new THREE.SphereGeometry(0.14,8,6),am); sac.position.set(s*0.36,0.88,0.05); g.add(sac); }
  } else if(v.kind==="armor"){
    for(const s of [-1,1]){ const pl=new THREE.Mesh(new THREE.BoxGeometry(0.2,0.16,0.46),am); pl.position.set(s*0.34,1.02,0.1); g.add(pl); }
  } else if(v.kind==="wings"){
    const wm=new THREE.MeshBasicMaterial({color:v.acc,transparent:true,opacity:0.72,side:THREE.DoubleSide});
    for(const s of [-1,1]){ const wg=new THREE.Mesh(new THREE.ConeGeometry(0.32,0.95,4),wm); wg.position.set(s*0.44,1.12,-0.02); wg.rotation.z=s*-1.1; g.add(wg); }
  }
}
function wildBeastMesh104(kind,at,opt134){ const sc=wild104.scene, hero=wild104.hero; if(!sc||!hero) return null;
  const terrain=wild104.node?.terrain||"forest";
  const tint={forest:0x7a5230,mountain:0xb06a35,river:0x3f8f7a,sea:0x3a7bd5,desert:0xc9a15a,volcano:0x3a2f33,snow:0xe8f2ff,grass:0x8a6a3a}[terrain];
  const col=kind==="sea"?0x3a7bd5:kind==="bird"?0x9b59d0:tint;
  { const king28=!!(opt134?.king134||opt134?.bossProfile150?.type==="boss");
    const ctl28=makeBeast28(kind,terrain,{ctx:"wild"}); // v172新物種優先，未載完跌返舊外觀
    if(ctl28){ const g=new THREE.Group(); g.add(ctl28.object);
      beastPlate131(g,ctl28.arch||kind,opt134?.king134?"👑獸王":null); beastShadow131(g);
      if(kind==="land") applyWildStageVar156(g,terrain,ctl28.material);
      if(opt134?.bossProfile150){
        g.scale.setScalar(opt134.bossProfile150.scale);
        if(opt134.bossProfile150.type==="boss") ctl28.material.color.setHex(0xc8cede);
        else if(opt134.bossProfile150.type==="elite") ctl28.material.color.setHex(0xd4c298);
      } else if(opt134?.king134){
        g.scale.setScalar(BEAST_KING134.scale);
        ctl28.material.color.setHex(0xcfd6e4);
      }
      const plate28=g.children.find(x28=>x28.isSprite);
      if(king28){ if(plate28){ plate28.position.y=1.55; plate28.scale.set(1.15,0.29,1); }
        { const crown135=new THREE.Group(); const gold135=toonMaterial(0xffd166);
          const band135=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.24,0.14,10,1,true),gold135); crown135.add(band135);
          for(let ci135=0;ci135<5;ci135++){ const spike135=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.22,6),gold135); const ang135=ci135/5*Math.PI*2; spike135.position.set(Math.cos(ang135)*0.2,0.16,Math.sin(ang135)*0.2); crown135.add(spike135); }
          crown135.scale.setScalar(0.55); crown135.position.set(0,ctl28.crownY,ctl28.crownZ); crown135.name="kingCrown135"; g.add(crown135); }
        const aura159=new THREE.Mesh(new THREE.RingGeometry(1.05,1.45,36),new THREE.MeshBasicMaterial({color:0xff5f7e,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));
        aura159.rotation.x=-Math.PI/2; aura159.position.y=0.06; aura159.name="kingAura159"; g.add(aura159);
        const auraGlow159=glowSprite159(0xff5f7e,3.8,.55); auraGlow159.position.y=1.0; auraGlow159.name="kingAuraGlow159"; g.add(auraGlow159);
      } else if(plate28) plate28.position.y=ctl28.plateY;
      g.userData.ctl83=ctl28; g.userData.ctl28=ctl28;
      g.userData.parts112={body:null,head:null,baseY:0.85,legs:[],wings:[],tail:null};
      g.userData.baseScale117=opt134?.bossProfile150?opt134.bossProfile150.scale:(opt134?.king134?BEAST_KING134.scale:1); g.userData.spawn117=Date.now();
      g.position.set(at?at.x:hero.position.x+2.5,(wild104.h146?wild104.h146(at?at.x:hero.position.x+2.5,at?at.z:hero.position.z-4.5):0),at?at.z:hero.position.z-4.5);
      g.name="wildBeast104"; sc.add(g); wild104.beastMesh=g; return g; } }
  if(kind==="land"){ const ctl131=landBeast131(terrain,"wild");
    if(ctl131){ const g=new THREE.Group(); g.add(ctl131.object);
      beastPlate131(g,kind,opt134?.king134?"👑獸王":null); beastShadow131(g);
      applyWildStageVar156(g,terrain,ctl131.material);
      if(opt134?.bossProfile150){
        g.scale.setScalar(opt134.bossProfile150.scale);
        if(opt134.bossProfile150.type==="boss"&&ctl131.material) ctl131.material.color.setHex(0xc8cede);
        else if(opt134.bossProfile150.type==="elite"&&ctl131.material) ctl131.material.color.setHex(0xd4c298);
      } else if(opt134?.king134){
        g.scale.setScalar(BEAST_KING134.scale);
        if(ctl131.material) ctl131.material.color.setHex(0xcfd6e4);
      }
      if(opt134?.king134||opt134?.bossProfile150?.type==="boss"){
        const plate134=g.children.find(x134=>x134.isSprite);
        if(plate134){ plate134.position.y=1.55; plate134.scale.set(1.15,0.29,1); }
      { const crown135=new THREE.Group(); const gold135=toonMaterial(0xffd166);
        const band135=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.24,0.14,10,1,true),gold135); crown135.add(band135);
        for(let ci135=0;ci135<5;ci135++){ const spike135=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.22,6),gold135); const ang135=ci135/5*Math.PI*2; spike135.position.set(Math.cos(ang135)*0.2,0.16,Math.sin(ang135)*0.2); crown135.add(spike135); }
        crown135.scale.setScalar(0.55); crown135.position.set(0,1.38,0.4); crown135.name="kingCrown135"; g.add(crown135); }
        const aura159=new THREE.Mesh(new THREE.RingGeometry(1.05,1.45,36),new THREE.MeshBasicMaterial({color:0xff5f7e,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));
        aura159.rotation.x=-Math.PI/2; aura159.position.y=0.06; aura159.name="kingAura159"; g.add(aura159);
        const auraGlow159=glowSprite159(0xff5f7e,3.8,.55); auraGlow159.position.y=1.0; auraGlow159.name="kingAuraGlow159"; g.add(auraGlow159);
      }
      g.userData.ctl83=ctl131; g.userData.parts112={body:null,head:null,baseY:0.85,legs:[],wings:[],tail:null};
      g.userData.baseScale117=opt134?.bossProfile150?opt134.bossProfile150.scale:(opt134?.king134?BEAST_KING134.scale:1); g.userData.spawn117=Date.now();
      g.position.set(at?at.x:hero.position.x+2.5,(wild104.h146?wild104.h146(at?at.x:hero.position.x+2.5,at?at.z:hero.position.z-4.5):0),at?at.z:hero.position.z-4.5);
      g.name="wildBeast104"; sc.add(g); wild104.beastMesh=g; return g; } }
  if(kind==="sea"||kind==="bird"){
    const built133=seaBird133(kind,col);
    const g=built133.g;
    beastPlate131(g,kind); beastShadow131(g);
    g.userData.parts112=built133.parts;
    g.scale.setScalar(kind==="bird"?0.62:0.95);
    g.userData.baseScale117=g.scale.x; g.userData.spawn117=Date.now();
    g.position.set(at?at.x:hero.position.x+2.5,(wild104.h146?wild104.h146(at?at.x:hero.position.x+2.5,at?at.z:hero.position.z-4.5):0),at?at.z:hero.position.z-4.5);
    g.name="wildBeast104"; sc.add(g); wild104.beastMesh=g; return g;
  }
  const g=new THREE.Group(), mat=beastFurMaterial(kind,col), dark=toonMaterial(0x2b2118); // v125毛紋/羽紋/鱗紋貼圖
  const body=new THREE.Mesh(new THREE.SphereGeometry(0.9,16,12),mat); body.scale.set(1.25,0.85,0.8);
  body.position.y=kind==="bird"?2.6:0.95; g.add(outlined112(body));
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.45,14,12),mat); head.position.set(1.05,body.position.y+0.35,0); g.add(outlined112(head));
  const eyeM=new THREE.MeshBasicMaterial({color:0xff2222});
  for(const zz of [-0.18,0.18]){const eye=new THREE.Mesh(new THREE.SphereGeometry(0.07,8,8),eyeM);eye.position.set(1.43,head.position.y+0.1,zz);g.add(eye);}
  const parts={body,head,baseY:0.85,legs:[],wings:[],tail:null};
  if(kind==="bird"){ for(const zz of [-1,1]){const wing=new THREE.Mesh(new THREE.SphereGeometry(0.85,12,9),mat);wing.scale.set(0.95,0.42,1.35);wing.position.set(-0.2,2.85,zz*0.95);wing.rotation.x=zz*0.45;g.add(outlined112(wing,1.05));parts.wings.push(wing);}
    const beak=new THREE.Mesh(new THREE.ConeGeometry(0.16,0.65,7),toonMaterial(0xffb35c));beak.position.set(1.62,head.position.y,0);beak.rotation.z=-Math.PI/2;g.add(beak); }
  else if(kind==="sea"){ const fin=new THREE.Mesh(new THREE.ConeGeometry(0.42,1.15,7),mat);fin.position.set(-0.2,1.95,0);g.add(outlined112(fin,1.05));
    const tail=new THREE.Mesh(new THREE.ConeGeometry(0.58,1.45,7),mat);tail.position.set(-1.38,1,0);tail.rotation.z=1.2;g.add(tail);parts.tail=tail; }
  else { for(const zz of [-0.25,0.25]){const ear=new THREE.Mesh(new THREE.ConeGeometry(terrain==="desert"?0.24:0.16,terrain==="desert"?0.85:0.55,7),mat);ear.position.set(0.95,head.position.y+0.52,zz);g.add(ear);}
    for(const xx of [-0.6,0.6])for(const zz of [-0.4,0.4]){const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.09,0.95,7),dark);leg.position.set(xx,0.45,zz);g.add(leg);parts.legs.push(leg);}
    const tail=new THREE.Mesh(new THREE.ConeGeometry(0.22,1,7),mat);tail.position.set(-1.25,1.05,0);tail.rotation.z=1.9;g.add(tail);parts.tail=tail;
    if(terrain==="forest"||terrain==="mountain")for(const zz of [-0.3,0.3]){const horn=new THREE.Mesh(new THREE.ConeGeometry(0.09,0.85,6),toonMaterial(0xe8dcc0));horn.position.set(0.9,head.position.y+0.72,zz);horn.rotation.z=-0.5;g.add(horn);}
    if(terrain==="volcano"){const belly=new THREE.Mesh(new THREE.SphereGeometry(0.55,12,8),toonMaterial(0xff6a22));belly.scale.set(1.1,0.55,0.65);belly.position.set(0.1,0.62,0);g.add(belly);}
    const belly117=new THREE.Mesh(new THREE.SphereGeometry(0.55,12,8),toonMaterial(terrain==="snow"?0xffffff:0xf2e3c8)); belly117.scale.set(1.1,0.55,0.68); belly117.position.set(0.12,0.6,0); g.add(belly117); // v117肚皮貼片
    if(terrain==="snow"){const mane=new THREE.Mesh(new THREE.TorusGeometry(0.52,0.22,8,16),toonMaterial(0xffffff));mane.position.set(0.72,1.3,0);mane.rotation.y=Math.PI/2;g.add(outlined112(mane,1.04));} // 雪原厚鬃
    if(terrain==="desert"||terrain==="grass")for(let i=0;i<4;i++){const spot=new THREE.Mesh(new THREE.SphereGeometry(0.14,8,6),dark);spot.position.set(-0.6+i*0.42,1.25,(i%2?0.62:-0.62));g.add(spot);} // 沙漠/草原斑紋
    if(terrain==="river"){const fin117=new THREE.Mesh(new THREE.ConeGeometry(0.3,0.8,6),toonMaterial(0x2ee6c8));fin117.position.set(-0.2,1.75,0);g.add(fin117);} }
  beastPlate131(g,kind,opt134?.king134?"👑獸王":null); beastShadow131(g);
  if(opt134?.king134){
    g.traverse(o134=>{
      if(o134.isMesh&&o134.material&&!o134.material.transparent){
        o134.material=o134.material.clone();
        if(o134.material.color) o134.material.color.setHex(0xcfd6e4);
      }
    });
    const plate134=g.children.find(x134=>x134.isSprite);
    if(plate134){ plate134.position.y=1.55; plate134.scale.set(1.15,0.29,1); }
      { const crown135=new THREE.Group(); const gold135=toonMaterial(0xffd166);
        const band135=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.24,0.14,10,1,true),gold135); crown135.add(band135);
        for(let ci135=0;ci135<5;ci135++){ const spike135=new THREE.Mesh(new THREE.ConeGeometry(0.07,0.22,6),gold135); const ang135=ci135/5*Math.PI*2; spike135.position.set(Math.cos(ang135)*0.2,0.16,Math.sin(ang135)*0.2); crown135.add(spike135); }
        crown135.scale.setScalar(0.55); crown135.position.set(0,1.38,0.4); crown135.name="kingCrown135"; g.add(crown135); }
  }
  g.userData.parts112=parts;
  g.scale.setScalar((kind==="bird"?0.58:kind==="sea"?0.95:0.9)*(opt134?.king134?BEAST_KING134.scale:1));
  g.userData.baseScale117=g.scale.x; g.userData.spawn117=Date.now();
  g.position.set(at?at.x:hero.position.x+2.5,(wild104.h146?wild104.h146(at?at.x:hero.position.x+2.5,at?at.z:hero.position.z-4.5):0),at?at.z:hero.position.z-4.5); // v117採集襲擊獸主角前方鏡頭內,距約5唔貼身
  g.name="wildBeast104"; sc.add(g); wild104.beastMesh=g; return g; }
function wildPersonMesh108(x,z){ const sc=wild104.scene; if(!sc) return null;
  const g=new THREE.Group(), mat=toonMaterial(0x333a55);
  const cloak=new THREE.Mesh(new THREE.ConeGeometry(0.62,1.7,10),mat); cloak.position.y=0.9; g.add(outlined112(cloak));
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.34,12,10),toonMaterial(0xf2c9a0)); head.position.y=1.95; g.add(head);
  const hood=new THREE.Mesh(new THREE.ConeGeometry(0.45,0.8,10),mat); hood.position.y=2.2; g.add(hood);
  const gun=gun134(1); gun.position.set(0.58,1.32,0.24); g.add(gun);
  g.position.set(x,(wild104.h146?wild104.h146(x,z):0),z); sc.add(g); return g; }
function wildCaptureBtn112(){ if(wild104.beast?.kind!=="mystery"){wild104.msg="冇特別人物可俘虜";wildHud104();return;}
  if(!frameCheck132(wild104.beastMesh,wild104.camera)){wild104.msg=frameHint132(wild104.hero,wild104.beastMesh?.position,wild104.person132?.who||"特別人物");wildHud104();return;}
  if(st.helpers101.length>=HELPER_CAP101){ wildClearBeast105(); questAdvanceLive123("personFull","幫手已滿，特別人物畀咗情報先走，劇情照完成唔卡死。"); return; }
  if(!captureReady101(wild104.beastHp,wild104.beastMax)){wild104.msg=`未到俘虜門檻：射到血≤${Math.max(10,Math.round(wild104.beastMax*0.35))}先撳捕捉（而家${wild104.beastHp}/${wild104.beastMax}）`;wildHud104();return;}
  wildCapture108("俘虜"); }
function heroPose117(type,ms){ if(wild104.hero)wild104.hero.userData.pose117={type,start117:Date.now(),until:Date.now()+ms}; } // v117主角姿態,到期回正唔累積
function resolveWildHit149(dmg,sourceLabel=""){
  if(!wild104.beast) return true;
  const b=wild104.beast;
  // Multi-phase Boss / Elite mechanics
  if(b.bossType150==="boss"||b.king134){
    const pct=wild104.beastHp/Math.max(1,wild104.beastMax);
    if(pct<=0.65 && (b.phase150||1)<2){
      b.phase150=2; b.enraged134=true;
      b.dmg+=1;
      if(wild104.beastMesh?.userData?.ctl83?.material) wild104.beastMesh.userData.ctl83.material.color.setHex(0xf2b89b);
      if(b.minions150>0 && wild104.beastMesh) spawnBossMinions150(b.minions150, wild104.beastMesh.position);
      if(wild104.beastMesh) triggerShockwave150(wild104.beastMesh.position, 5.8, b.shockwaveDmg150||8);
      setNpc133(`⚡ 大佬進入第2階段！召喚小狼並釋放震盪波，記得走位！`,"story");
    }
    if(pct<=0.30 && (b.phase150||1)<3){
      b.phase150=3; b.enraged134=true;
      b.dmg+=2; b.biteMs150=Math.max(2200,(b.biteMs150||2800)-400);
      if(wild104.beastMesh?.userData?.ctl83?.material) wild104.beastMesh.userData.ctl83.material.color.setHex(0xff5252);
      if(wild104.beastMesh) triggerShockwave150(wild104.beastMesh.position, 6.4, (b.shockwaveDmg150||8)+2);
      setNpc133(`🔥 大佬狂暴！攻擊同速度提升，快集火！`,"story");
    }
  } else if(b.bossType150==="elite" && wild104.beastHp>0 && wild104.beastHp<=wild104.beastMax/2 && !b.enraged134){
    b.enraged134=true; b.phase150=2; b.dmg+=1;
    if(wild104.beastMesh?.userData?.ctl83?.material) wild104.beastMesh.userData.ctl83.material.color.setHex(0xf0b27a);
    if(wild104.beastMesh) triggerShockwave150(wild104.beastMesh.position, 4.8, b.shockwaveDmg150||6);
    setNpc133(`⚡ 精英獸狂怒！半血後咬得更快！`,"story");
  }
  if(b.bossType150==="boss" && getTerrainStage150(wild104.node?.terrain).cur%10===0 && !b.tameOffered174 /* v175只有大佬獸王(每10關)先認主，普通關獸王唔認主 */ && wild104.beastHp>0 && wild104.beastHp<=wild104.beastMax*0.2){
    b.tameOffered174=true; wild104.beastHp=Math.max(1,Math.ceil(wild104.beastMax*0.2));
    let el=document.getElementById("tame174"); if(!el){ el=document.createElement("div"); el.id="tame174";
      el.style.cssText="position:fixed;left:50%;top:38%;transform:translate(-50%,-50%);z-index:95;width:min(92vw,420px);background:rgba(10,16,36,.97);color:#fff;border:3px solid #ffd166;border-radius:18px;padding:16px;text-align:center"; document.body.appendChild(el); }
    el.style.display="block";
    el.innerHTML=`<div style="font-size:23px;font-weight:900">👑 ${b.label} 瀕死認主</div><div style="margin:8px 0">認主後跟返主城、再入野外都跟住你，唔佔助手位。</div><button id="tameKeep174" style="min-height:56px;padding:12px 16px;border-radius:14px;border:2px solid #46e6a0;background:#173d2c;color:#fff;font-size:18px;font-weight:900;margin:6px">👑 認主跟身</button><button id="tameKill174" style="min-height:56px;padding:12px 16px;border-radius:14px;border:2px solid #ffd166;background:#2a1a4a;color:#fff;font-size:18px;font-weight:900;margin:6px">⚔️ 繼續擊殺</button>`;
    el.querySelector("#tameKeep174").onclick=()=>{ el.style.display="none";
      setGuardian174({name:b.label.replace(/^👑/,""),hue:280,gen:0,rarity:"大佬獸王",at:Date.now(),blood171:0,mut171:0,mutStage171:0,flesh171:0});
      wild104.msg=`👑 ${b.label} 認主！跟返主城，再入野外都跟住你`; wildClearBeast105(); questAdvanceLive123("beastKill",wild104.msg); };
    el.querySelector("#tameKill174").onclick=()=>{ el.style.display="none"; wild104.msg="⚔️ 繼續擊殺獸王"; wildHud104(); };
    wild104.msg=`👑 ${b.label} 瀕死！揀認主跟身定繼續擊殺`; wildHud104(); return true; }
  if(b.kind==="mystery" && captureReady101(wild104.beastHp,wild104.beastMax)){
    wildCapture108("俘虜"); return true;
  }
  if(wild104.beastHp<=0){
    const tRec150=getTerrainStage150(wild104.node?.terrain);
    const curS150=tRec150.cur;
    const isStoryGuardian=questStage123()===3 || !!b.bossType150;
    if(b.king134 && !b.bossType150){
      st.beastKing134.defeated=true;
      const split134=kingRewardSplit134(BEAST_KING134.reward,st.advCarry101,st.pendingCarry110);
      st.advCarry101+=split134.toCarry;
      st.pendingCarry110+=split134.toPending;
      st.prey101.push("👑獸王皮");
      save94();
      setNpc133(BEAST_KING134.lines.win,"story");
      const rewardTxt134=`🎒負重+${split134.toCarry}${split134.toPending?`，溢出${split134.toPending}入倉庫待交`:""}${split134.lost?`，負重同倉庫都滿，${split134.lost}份材料冇位拎`:""}`;
      const killMsg=`👑擊敗獸王！獸王皮+1 ${rewardTxt134}，返城入每日120池，唔派AENO · ${advXp(b.xp,"獸王甦醒")}`;
      wildClearBeast105(); questAdvanceLive123("beastKill",killMsg); return true;
    }
    const prey=PREY101[b.kind]||"獵物"; st.prey101.push(prey);
    const take=Math.min(4+wild104.node.tier,CARRY_CAP101-st.advCarry101); st.advCarry101+=take;
    let killMsg=`${sourceLabel?sourceLabel+"補刀":""}擊倒${b.label}！${prey}+1 🎒+${take} · ${advXp(b.xp+wild104.node.tier*2,"遠征狩獵")}`;
    // If stage guardian/elite/boss killed, award escalating stage reward & unlock next stage FOR THIS TERRAIN ONLY!
    if(isStoryGuardian && !wild104.stageCleared150){
      wild104.stageCleared150=true;
      const rew=stageReward150(curS150, Math.random());
      const addCarry=Math.min(rew.carry, Math.max(0, CARRY_CAP101-st.advCarry101));
      st.advCarry101+=addCarry;
      st.ores101[rew.oreGrade]=(st.ores101[rew.oreGrade]||0)+rew.oreCount;
      advXp(rew.xp,`第${curS150}關過關`);
      const nextS=curS150+1;
      tRec150.cur=nextS;
      if(nextS>tRec150.max) tRec150.max=nextS;
      st.wild104.stage=tRec150.max;
      st.wild104.curStage=tRec150.cur;
      save94();
      const oreLbl=ORE_GRADES101.find(x=>x.id===rew.oreGrade)?.label||"🪨凡礦";
      killMsg=`🏆${wild104.node?.label||""} 第${curS150}關過關！${oreLbl}+${rew.oreCount} 🎒+${addCarry} ✨經驗+${rew.xp}`;
      wildClearBeast105();
      questAdvanceLive123("beastKill",killMsg);
      showStageClearCard150(curS150, rew, nextS, stageType150(nextS));
      return true;
    }
    save94();
    wildClearBeast105(); questAdvanceLive123("beastKill",killMsg); return true;
  }
  wild104.msg=`${sourceLabel||"射中"}-${dmg}，獸血${wild104.beastHp}`;
  wildHud104();
  return false;
}
function wildShoot104(){ if(wild104.returning116){wild104.msg="🏠返程中，已脫離戰鬥";wildHud104();return;}
  if(!wild104.beast){
    const rng151=curGunRange151();
    const allRoam132=(wild104.roam108||[]).filter(r=>r.mesh&&wild104.hero).map(r=>({r,d:Math.hypot(r.x-wild104.hero.position.x,r.z-wild104.hero.position.z)})).sort((a,b)=>a.d-b.d);
    const cand129=allRoam132.find(c132=>c132.d<rng151&&frameCheck132(c132.r.mesh,wild104.camera));
    if(!cand129){ const near132=allRoam132[0];
      wild104.msg=near132&&near132.d<rng151?frameHint132(wild104.hero,near132.r.mesh.position,BEASTS101[near132.r.kind]?.label||"獸"):`🔫目標超出射程(${rng151}步)，行近啲或用晶石加長射程`;wildHud104();return;}
    const r129=cand129.r;
    wild104.beast={kind:r129.kind,...BEASTS101[r129.kind]};
    wild104.beastHp=wild104.beastMax=wild104.beast.hp+Math.floor((st.advLv101-1)*4)+(wild104.node?.tier||0)*2;
    wild104.beastMesh=r129.mesh;
    wild104.roam108=wild104.roam108.filter(x=>x!==r129);
    wild104.lastBite=Date.now()+2500;
    clearChat134();
  }
  if(!frameCheck132(wild104.beastMesh,wild104.camera)){wild104.msg=frameHint132(wild104.hero,wild104.beastMesh?.position,wild104.beast?.label||"目標");wildHud104();return;}
  if(Date.now()-wild104.lastShot<GUN101.cooldownMs) return;
  wild104.lastShot=Date.now();
  if(wild104.beastMesh&&wild104.hero) wild104.hero.rotation.y=Math.atan2(wild104.beastMesh.position.x-wild104.hero.position.x,wild104.beastMesh.position.z-wild104.hero.position.z);
  heroPose117("recoil",160);
  flashGun134(wild104.hero?.userData?.gun117);
  if(wild104.beastMesh&&wild104.hero){
    const from134=wild104.hero.userData.gun117?.userData?.muzzle134?wild104.hero.userData.gun117.userData.muzzle134.getWorldPosition(new THREE.Vector3()):wild104.hero.position.clone(); if(!wild104.hero.userData.gun117?.userData?.muzzle134) from134.y+=1.35;
    const to134=wild104.beastMesh.position.clone(); to134.y+=1.2;
    tracer134(wild104.scene,from134,to134);
  }
  const r=shoot101(wild104.beastHp,st.advLv101); wild104.beastHp=r.hp;
  const help=helperBonus101(st.helpers101).shoot; if(help) wild104.beastHp=Math.max(0,wild104.beastHp-help);
  if(wild104.beastMesh&&wild104.wrap149&&wild104.camera){
    const popPos=wild104.beastMesh.position.clone(); popPos.y+=2.1;
    wildFloatText149(wild104.wrap149,wild104.camera,popPos,`-${r.dmg+help}`,"#ffe066");
  }
  resolveWildHit149(r.dmg+help,""); }
function wildCapture108(how,note143=""){ const kind=HELPER_KINDS101[Math.floor(Math.random()*HELPER_KINDS101.length)];
  const personNow132=wild104.person132||person132(wild104.node?.terrain,st.helpers101.map(h=>h.name));
  const name=personNow132.name;
  st.helpers101.push({name,kind:kind.kind,lv:1,xp:0}); save94();
  const doneMsg=`🤝${how}成功！${personNow132.who}（${kind.label}）認你做主人 ${personNow132.line} ${STORY117.helper[kind.kind]||""} 而家${st.helpers101.length}個幫手${note143} · ${advXp(15,"神秘人物認主")}`;
  if(wild104.beastMesh&&wild104.scene){ const rp159=wild104.beastMesh.position.clone(); rp159.y+=1.3;
    burst159(wild104.scene,rp159,0xffd76a,40); burst159(wild104.scene,rp159,0x7effc6,26); }
  window.AenoMiniFX?.successFlash();
  wildClearBeast105(); questAdvanceLive123(how==="招攬"?"personRecruit":"personCapture",doneMsg); }
function wildRecruit108(){
  if(wild104.beast?.kind!=="mystery"){
    if(wild104.mystery108){ // v143人物已出現但未觸發戰鬥：俾方向，唔好誤導講「等出現」
      wild104.msg=frameHint132(wild104.hero,wild104.mystery108.mesh?.position,wild104.person132?.who||"特別人物");
    } else wild104.msg="🍖等特別人物出現先招攬到";
    wildHud104(); return; }
  if(!frameCheck132(wild104.beastMesh,wild104.camera)){wild104.msg=frameHint132(wild104.hero,wild104.beastMesh?.position,wild104.person132?.who||"特別人物");wildHud104();return;} if((st.helpers101||[]).length>=HELPER_CAP101){ wildClearBeast105(); questAdvanceLive123("personFull","幫手已滿，特別人物畀咗情報先走，劇情照完成唔卡死。"); return; }
  const pay143=recruitPay143(st.advCarry101,st.materials); // v143先扣負重唔夠先扣材料
  if(!pay143.ok){ wild104.msg=`🍖招攬要8份食物，而家🎒負重${st.advCarry101}+材料${st.materials}合計${pay143.total}，仲差${pay143.short}份——採多啲先，或者射到殘血俘虜`; wildHud104(); return; }
  st.advCarry101=pay143.carry; st.materials=pay143.materials; save94();
  const note143=`（請食扣🎒${pay143.fromCarry}${pay143.fromMaterials?"+材料"+pay143.fromMaterials:""}，🎒剩${st.advCarry101}）`;
  if(Math.random()<0.75) wildCapture108("招攬",note143);
  else { const who144=wild104.person132?.who||"特別人物"; wildClearBeast105(); questAdvanceLive123("personRelease",who144+"：「……我仲未信你。」佢留低深處記號先走，劇情照推進。"+note143); } } // v144拒絕帶返人名,同近郊版一致(clear前先拎who)
function wildReturn104(){ if(wild104.busy){ wild104.msg="🏠返程中，已脫離戰鬥，唔會再受傷"; wildHud104(); return; }
  wild104.busy=true; wild104.returning116=true; wildClearBeast105(); wild104.roam108=[]; wild104.mystery108=null; // v116撳返程即結束戰鬥,淡出期間唔再咬/觸發
  wild104.msg="🏠返程中，已脫離戰鬥，唔會再受傷"; wildHud104(); const n=wild104.node; const questDone123=questStage123()>=6;
  wildFade104(`🏠返程中…（距離${n.tier}，唔可以瞬間返家）`, Math.min(4,n.travelSec*0.7), ()=>{
    const delivered110=autoDeliver110("wild104"); const granted=delivered110.granted;
    wildDispose104(); panel.style.display="block"; tab94="adv"; advRecoverBegin115(); advRecoverTick115();
    render(`🏠狩獵返城結算：${questDone123?"完整劇情完成（線索→資源→守護獸→特別人物→寶藏）":"中途返城，進度唔懲罰"}，自動交貨材料+${granted}${delivered110.movedToWarehouse?`，今日池滿，${delivered110.movedToWarehouse}卸入倉庫待交（明日自動入池）`:""} · 補給返城即補滿100份 · ${advXp(6,"遠征返城")}`); }); }
function wildStart104(index, continueStage=false){ const n=wildNodesNow104()[index]; if(!n||wild104.open||wild104.busy) return; preloadBeast28("land",n.terrain); preloadBeast28("bird",n.terrain); preloadBeast28("sea",n.terrain); preloadPlant28(); // v174植物成精預載 // v173入場前預載，唔好第一隻永遠舊獸 recordVisit125(n.terrain); wild104.busy=true; // v119出發淡入都算忙,連撳唔扣兩次補給唔開兩個場
  const delivered110=autoDeliver110("wild110"); // v111受傷/補給唔夠都先卸貨
  if(continueStage){ adv.hp=100; st.advHp101=100; save94(); }
  const waitS=continueStage?0:advRecoverCheck();
  if(!continueStage && (waitS>0||adv.hp<100)){ wild104.busy=false; panel.style.display="block"; tab94="adv"; huntToast116(`🩹受傷回血中，仲要約${waitS}秒滿血先出城`);
    render(`🩹受傷未100%復原，休息約${waitS}秒先再遠征`); return; }
  const deliverNote110=deliverMsg110(delivered110)+(st.advCarry101>=CARRY_CAP101?"🎒倉庫同今日池都滿，今次採集唔入負重，打獸/遇人照玩。":"");
  if(deliverNote110) wild104.deliverMsg110=deliverNote110; // 撳狩獵已交貨嗰次訊息唔俾第二次空交貨覆蓋
  const refill123=supplyRefillCity123(); // v123入場唔收入場券唔限次,城內補滿100份
  if(refill123.granted>0) wild104.deliverMsg110=(wild104.deliverMsg110||"")+`🎒城內補給補滿100份（乾糧+藥水+箭矢，唔使等明日）。`;
  panel.style.display="none"; window.__aenoAdvOutside103=true;
  const tRec150=getTerrainStage150(n.terrain);
  const curS=tRec150.cur, nextB=nextBossStage150(curS);
  st.wild104.curStage=tRec150.cur; st.wild104.stage=tRec150.max; save94();
  wildFade104(`${n.label} 第${curS}關 出發（下個大佬：第${nextB}關）…`, continueStage?1.0:n.travelSec, ()=>{try{wildScene104(n);}catch(e){document.getElementById("wildWrap104")?.remove();wild104.open=false;wild104.busy=false;panel.style.display="block";render("⚠️野外載入失敗，已返主場景");}}); }
function wildHunt108(){ // v108一撳狩獵:系統隨機揀地點直接帶主角入場,唔使開地圖清單
  if(wild104.open) return;
  const huntDelivered110=autoDeliver110("hunt110"); // v111受傷都先卸貨入倉庫,唔卡負重
  const waitS109=advRecoverCheck(); // v109入唔到要即彈原因,唔好撳咗冇反應
  if(waitS109>0||adv.hp<100){ huntToast116(deliverMsg110(huntDelivered110)+`🩹受傷回血中，仲要約${waitS109}秒滿血先出城`); return; } // v119只彈提示唔彈面板
  wild104.deliverMsg110=deliverMsg110(huntDelivered110);
  const nodes=wildNodesNow104(), slot=wildSlot104(Date.now());
  const revealed=st.wild104.scoutSlot===slot?nodes.length:WILD_VISIBLE104;
  const sup=wildSupplyNow104();
  const pick=huntPick108(nodes,revealed,SUPPLY123.max,Math.random(),st.advLv101); // v123補給唔擋入場
  if(!pick){ huntToast116(deliverMsg110(huntDelivered110)+`🏹暫時搵唔到狩獵地點，補給${sup.n}/100，城內即補滿唔使等明日`); return; }
  wildStart104(pick.index); }
function huntToast116(msg){ let el=document.getElementById("huntToast116");
  if(!el){ el=document.createElement("div"); el.id="huntToast116";
    el.style.cssText="position:fixed;left:0;right:0;margin:0 auto;width:min(92vw,430px);box-sizing:border-box;top:calc(96px + env(safe-area-inset-top,0px));z-index:90;background:rgba(10,16,36,.95);color:#ffd166;border:2px solid #ffd166;border-radius:14px;padding:9px 14px;font-size:clamp(18px,5vw,21px);line-height:1.55;font-weight:800;padding:14px 18px;text-align:center;pointer-events:none"; // v130置中唔用transform:GSAP pop clearProps會清走translate,HUD/toast移出畫面
    document.body.appendChild(el); }
  el.textContent=msg; el.style.display="block"; clearTimeout(el._t116);
  try{window.AenoFX121?.pop(el);}catch{} // v121 GSAP彈入,冇GSAP自動no-op
  el._t116=setTimeout(()=>{el.style.display="none";},toastMs120(msg,true)); } // v120大字停5-12秒睇得切
function huntDirect119(){ // v119簡化:一撳系統隨機帶主角直入狩獵,唔彈揀目的地面板;想揀節點去遠征清單
  if(wild104.open||wild104.busy){ huntToast116("🏹野外進行中／返程中，等返到城先再出城"); return; }
  document.getElementById("wildPick113")?.remove();
  const wait119=advRecoverCheck();
  const nodes119=wildNodesNow104(), revealed119=st.wild104.scoutSlot===wildSlot104(Date.now())?nodes119.length:WILD_VISIBLE104;
  if(wait119>0||adv.hp<100||!huntPick108(nodes119,revealed119,SUPPLY123.max,0.5,st.advLv101)){
    wildHunt108(); return; } // v119未過關只toast+卸貨,唔清近郊進度唔閂面板
  if(adv.phase!=="idle"){ adv.phase="idle"; adv.beast=null; advClearBeast(); advClearPoints107(); adv.msg=""; advHudRender(); } // 成功先收近郊冒險唔疊狀態
  panel.style.display="none";
  wildHunt108(); }
function huntPick125(){ // v125 Peter:入小遊戲先揀去邊個,2x2四卡兩撳入場+隨機掣,唔彈確認唔來回
  if(wild104.open||wild104.busy){ huntToast116("🏹野外進行中／返程中，等返到城先再出城"); return; }
  const delivered125=autoDeliver110("pick125"); // v130撳狩獵即先卸貨,雙滿即解釋,唔等入場先講(舊存檔手撳實測冇toast)
  const deliverNote125=deliverMsg110(delivered125);
  if(deliverNote125) wild104.deliverMsg110=deliverNote125;
  const wait125=advRecoverCheck();
  if(wait125>0||adv.hp<100){ document.getElementById("wildPick113")?.remove();
    huntToast116(deliverNote125+`🩹受傷回血中 ❤️${Math.round(adv.hp)}/100，仲要約${wait125}秒滿血先出城`); return; } // 受傷只toast唔彈面板唔清進度
  document.getElementById("wildPick113")?.remove();
  const nodes=wildNodesNow104(), sup=wildSupplyNow104();
  const today=dayKey(); if(st.story125.visitDay!==today){st.story125.visitDay=today;st.story125.visits={};}
  const cards=[["river","🌊河邊"],["sea","🏖️海邊"],["mountain","⛰️山礦"],["forest","🌲森林"]];
  const gunLv151=Math.max(0,Math.floor(st.wild104?.gunRangeLv)||0);
  const gunRng151=gunRangeForLv151(gunLv151);
  const nextRngCost151=gunLv151<GUN_RANGE_MAX_LV151?GUN_RANGE_COSTS151[gunLv151]:null;
  const nextRngOreLbl151=nextRngCost151?(ORE_GRADES101.find(x=>x.id===nextRngCost151.grade)?.label||nextRngCost151.grade):"";
  const nextRngHave151=nextRngCost151?(st.ores101?.[nextRngCost151.grade]||0):0;
  const canUpRng151=!!(nextRngCost151&&nextRngHave151>=nextRngCost151.need);
  const el=document.createElement("div"); el.id="wildPick113";
  el.style.cssText="position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:80;width:min(94vw,440px);max-height:86dvh;overflow:auto;background:rgba(10,16,36,.97);color:#fff;border:3px solid #ffd166;border-radius:18px;padding:14px;text-align:center;box-sizing:border-box";
  el.innerHTML=`<h3 style="margin:4px;color:#ffd166;font-size:22px">🧭想去邊度狩獵？</h3>
   <div style="font-size:14px;margin:4px 0 8px;color:#cde8ff">每張圖獨立關卡 · 每3關精英 · 每5關巨型大佬 · 🤝幫手${st.helpers101.length}/${HELPER_CAP101} · 補給${sup.n}/100 · ❤️${Math.round(adv.hp)}/100</div>
   <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;background:rgba(126,232,250,.12);border:1.5px solid #7ee8fa;border-radius:12px;padding:7px 10px;margin-bottom:8px;font-size:14px">
     <span>🎯槍射程 <b>Lv.${gunLv151}/${GUN_RANGE_MAX_LV151}</b> (${gunRng151}步)</span>
     <button id="pickUpRange151" ${canUpRng151?"":"disabled"} style="min-height:36px;padding:5px 10px;border-radius:10px;border:none;background:${canUpRng151?"linear-gradient(92deg,#46e6a0,#ffd76a)":"rgba(255,255,255,.18)"};color:${canUpRng151?"#10240f":"#cbd5e1"};font-weight:800;font-size:13px">${nextRngCost151?`💎+射程(${nextRngOreLbl151}×${nextRngCost151.need})`:"已頂級"}</button>
   </div>
   ${deliverNote125?`<div style="font-size:15px;color:#ffd166;margin-bottom:8px">${deliverNote125}</div>`:""}
   <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px">`+
   cards.map(([id,label])=>{ const n=nodes.find(x=>x.terrain===id);
     const tRec=getTerrainStage150(id), tType=stageType150(tRec.cur);
     const sBadge=`${tType==="boss"?"👑":tType==="elite"?"⚡":"🚩"}第${tRec.cur}/${tRec.max}關`;
     const last=st.story125.lastDest===id;
     return `<div style="min-width:0;box-sizing:border-box;background:${last?"#7a3a12":"#4a2a1e"};border:${last?"3px":"2px"} solid #ffd166;border-radius:16px;padding:8px 6px;display:flex;flex-direction:column;gap:5px">
       <button data-dest125="${id}" style="min-width:0;width:100%;box-sizing:border-box;overflow-wrap:anywhere;min-height:92px;padding:8px 4px;font-size:15.5px;line-height:1.4;border-radius:12px;background:#a83a12;color:#fff;border:1.5px solid #ffd166;text-align:center">
         <b style="font-size:19px">${label}</b>${last?" ⭐":""}<br><span style="color:#ffe699;font-weight:900" data-sbadge150="${id}">${sBadge}</span><br>🎒${n?n.res:""}<br>🐾${(DESTS101.find(d=>d.id===id)?.beastKinds||[]).map(k=>BEASTS101[k].label).join("+")}
       </button>
       <div style="display:flex;align-items:center;justify-content:center;gap:6px">
         <button data-sprev150="${id}" style="min-width:36px;min-height:32px;border-radius:8px;background:#26324d;color:#fff;border:1px solid #ffd166;font-size:15px">◀</button>
         <span style="font-size:13px;color:#dbeafe" data-slbl150="${id}">關${tRec.cur}</span>
         <button data-snext150="${id}" style="min-width:36px;min-height:32px;border-radius:8px;background:#26324d;color:#fff;border:1px solid #ffd166;font-size:15px">▶</button>
       </div>
     </div>`; }).join("")+
   `</div>
   <button id="pickRandom125" style="display:block;width:100%;margin:12px 0 8px;padding:14px;font-size:18px;font-weight:800;border-radius:14px;background:#2a3f7d;color:#fff;border:2px solid #7aa2ff">🎲隨機去一個</button>
   <button id="pickCancel113" style="display:block;width:100%;margin:8px 0;padding:12px;font-size:16px;border-radius:14px">取消，留喺城</button>`;
  document.body.appendChild(el);
  const refreshCardStage=id=>{
    const r=getTerrainStage150(id), t=stageType150(r.cur);
    const bEl=el.querySelector(`[data-sbadge150="${id}"]`);
    if(bEl) bEl.textContent=`${t==="boss"?"👑":t==="elite"?"⚡":"🚩"}第${r.cur}/${r.max}關`;
    const lEl=el.querySelector(`[data-slbl150="${id}"]`);
    if(lEl) lEl.textContent=`關${r.cur}`;
  };
  el.querySelectorAll("[data-sprev150]").forEach(b=>b.onclick=()=>{ const id=b.dataset.sprev150, r=getTerrainStage150(id); if(r.cur>1){ r.cur--; save94(); refreshCardStage(id); } });
  el.querySelectorAll("[data-snext150]").forEach(b=>b.onclick=()=>{ const id=b.dataset.snext150, r=getTerrainStage150(id); if(r.cur<r.max){ r.cur++; save94(); refreshCardStage(id); } });
  el.querySelector("#pickUpRange151")?.addEventListener("click",()=>{
    const r=upgradeGunRange151(st.ores101,st.wild104.gunRangeLv||0);
    if(!r.ok){ huntToast116("💎"+r.reason); return; }
    st.ores101=r.ores; st.wild104.gunRangeLv=r.lv; save94();
    huntToast116(`🎯槍射程升到 Lv.${r.lv}（${r.range}步）！`);
    el.remove(); huntPick125();
  });
  el.querySelectorAll("[data-dest125]").forEach(b=>b.onclick=()=>{ const n=nodes.find(x=>x.terrain===b.dataset.dest125);
    el.remove(); if(!n){ huntToast116("🏹呢個地點暫時去唔到，揀第二個"); return; }
    if(adv.phase!=="idle"){ adv.phase="idle"; adv.beast=null; advClearBeast(); advClearPoints107(); adv.msg=""; advHudRender(); }
    panel.style.display="none"; wildStart104(n.index); }); // 撳卡即入所揀地點,冇確認掣
  el.querySelector("#pickRandom125").onclick=()=>{ el.remove(); huntDirect119(); };
  el.querySelector("#pickCancel113").onclick=()=>el.remove(); }
function wildPick113(){ huntPick125(); } // 舊入口名保留,統一四卡選擇
let _floraCache137=null;
function getFloraAssets137(){
  if(_floraCache137) return _floraCache137;
  // Palm bark ringed CanvasTexture
  const pb=document.createElement("canvas"); pb.width=128; pb.height=128;
  const pbx=pb.getContext("2d");
  pbx.fillStyle="#9b734c"; pbx.fillRect(0,0,128,128);
  for(let y=0;y<128;y+=8){
    pbx.fillStyle=(y/8)%2?"rgba(74,48,26,0.42)":"rgba(196,158,112,0.28)";
    pbx.fillRect(0,y,128,3);
    pbx.fillStyle="rgba(62,40,22,0.18)";
    pbx.fillRect(0,y+4,128,1);
  }
  const palmBarkTex=new THREE.CanvasTexture(pb);
  palmBarkTex.colorSpace=THREE.SRGBColorSpace;
  palmBarkTex.wrapS=palmBarkTex.wrapT=THREE.RepeatWrapping;
  palmBarkTex.repeat.set(1,5);
  // Palm frond feathered leaflet alpha CanvasTexture (y=256 base -> y=0 tip)
  const fc=document.createElement("canvas"); fc.width=256; fc.height=256;
  const fx=fc.getContext("2d");
  fx.clearRect(0,0,256,256);
  const pairs=18;
  for(let i=0;i<pairs;i++){
    const t=i/(pairs-1);
    const by=246-t*222;
    const len=(1-Math.pow(Math.abs(t-0.38)/0.68,1.5))*112;
    if(len<8) continue;
    const gCol=t<0.35?"#2a7a3e":t<0.7?"#3fa04d":"#68bc52";
    const gTip=t<0.35?"#489f4e":"#88cf5b";
    for(const sd of[-1,1]){
      const gr=fx.createLinearGradient(128,by,128+sd*len,by-26);
      gr.addColorStop(0,gCol); gr.addColorStop(1,gTip);
      fx.fillStyle=gr;
      fx.beginPath();
      fx.moveTo(128,by+4);
      fx.quadraticCurveTo(128+sd*len*0.52,by-10,128+sd*len,by-28+t*8);
      fx.quadraticCurveTo(128+sd*len*0.5,by+4,128,by-3);
      fx.closePath(); fx.fill();
    }
  }
  const ribGrad=fx.createLinearGradient(128,256,128,8);
  ribGrad.addColorStop(0,"#5f7f32"); ribGrad.addColorStop(1,"#96c852");
  fx.strokeStyle=ribGrad; fx.lineWidth=6;
  fx.beginPath(); fx.moveTo(128,256); fx.lineTo(128,12); fx.stroke();
  const palmFrondTex=new THREE.CanvasTexture(fc);
  palmFrondTex.colorSpace=THREE.SRGBColorSpace;
  // Curved arching frond geometry with natural V-crease along midrib
  const frondGeo=new THREE.PlaneGeometry(1.18,3.6,2,8);
  const fp=frondGeo.attributes.position;
  for(let i=0;i<fp.count;i++){
    const x=fp.getX(i), y=fp.getY(i)+1.8;
    const t=Math.max(0,Math.min(1,y/3.6));
    const z=t*3.35;
    const archY=Math.sin(t*Math.PI*0.72)*0.92-t*t*1.12-Math.abs(x)*0.24*(1-0.3*t);
    fp.setXYZ(i,x*(1-0.25*t*t),archY,z);
  }
  frondGeo.computeVertexNormals();
  // Organic vertex-shaded foliage puff geometry
  const makePuff=(topHex,botHex,r=1.0)=>{
    const geo=new THREE.IcosahedronGeometry(r,1);
    const p=geo.attributes.position;
    const cT=new THREE.Color(topHex), cB=new THREE.Color(botHex), tmp=new THREE.Color();
    const cols=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const vx=p.getX(i), vy=p.getY(i), vz=p.getZ(i);
      const bump=1+0.12*Math.sin(vx*3.7+vy*2.9)*Math.cos(vz*3.3);
      p.setXYZ(i,vx*bump,vy*bump*0.86,vz*bump);
      const u=Math.max(0,Math.min(1,(vy/r+0.85)/1.7));
      tmp.lerpColors(cB,cT,u);
      cols[i*3]=tmp.r; cols[i*3+1]=tmp.g; cols[i*3+2]=tmp.b;
    }
    geo.computeVertexNormals();
    geo.setAttribute("color",new THREE.BufferAttribute(cols,3));
    return geo;
  };
  // Curved tapering grass blade geometry
  const bladeGeo=new THREE.PlaneGeometry(0.16,1.15,1,5);
  const bp=bladeGeo.attributes.position;
  for(let i=0;i<bp.count;i++){
    const x=bp.getX(i), y=bp.getY(i)+0.575;
    const t=Math.max(0,Math.min(1,y/1.15));
    bp.setXYZ(i,x*(1-t*0.92),y,t*t*0.38);
  }
  bladeGeo.computeVertexNormals();
  _floraCache137={
    palmBarkMat:new THREE.MeshStandardMaterial({map:palmBarkTex,roughness:0.86,metalness:0.0}),
    woodBarkMat:new THREE.MeshStandardMaterial({color:0x6e4b30,roughness:0.9,metalness:0.0}),
    frondMat:new THREE.MeshStandardMaterial({map:palmFrondTex,alphaTest:0.32,side:THREE.DoubleSide,roughness:0.56,metalness:0.02}),
    coconutMat:new THREE.MeshStandardMaterial({color:0x5f3d20,roughness:0.62,metalness:0.04}),
    leafSeaMat:new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.68,metalness:0.0}),
    bladeSeaMat:new THREE.MeshStandardMaterial({color:0x4b9e56,side:THREE.DoubleSide,roughness:0.72,metalness:0.0}),
    bladeDryMat:new THREE.MeshStandardMaterial({color:0xc4ad63,side:THREE.DoubleSide,roughness:0.78,metalness:0.0}),
    bladeSnowMat:new THREE.MeshStandardMaterial({color:0xb5d6e8,side:THREE.DoubleSide,roughness:0.75,metalness:0.0}),
    flowerPinkMat:new THREE.MeshStandardMaterial({color:0xff718f,roughness:0.5,metalness:0.0}),
    flowerGoldMat:new THREE.MeshStandardMaterial({color:0xffe169,roughness:0.48,metalness:0.0}),
    frondGeo,
    bladeGeo,
    coconutGeo:new THREE.SphereGeometry(0.18,10,8),
    flowerGeo:new THREE.SphereGeometry(0.11,7,6),
    puffGreen:makePuff(0x74c652,0x1f6434,0.92),
    puffCoast:makePuff(0x69bf5b,0x1e5c3e,0.88),
    puffSnow:makePuff(0xeef7ff,0x8fb5cc,0.92)
  };
  for(const v of Object.values(_floraCache137)){ if(v&&v.userData) v.userData.sharedEnv=true; } // v141 cache標sharedEnv防dispose誤殺
  return _floraCache137;
}
function buildPalmTree137(scale,lean,leanAngle,seed){
  const A=getFloraAssets137();
  const g=new THREE.Group();
  const h=5.6*scale;
  const dx=Math.cos(leanAngle)*lean*scale, dz=Math.sin(leanAngle)*lean*scale;
  const curve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,-0.08,0),
    new THREE.Vector3(dx*0.22,h*0.34,dz*0.22),
    new THREE.Vector3(dx*0.62,h*0.68,dz*0.62),
    new THREE.Vector3(dx,h,dz)
  ]);
  const tGeo=new THREE.TubeGeometry(curve,12,0.22*scale,8,false);
  // Subtle flare at root base and slender neck toward crown
  const tp=tGeo.attributes.position;
  for(let i=0;i<tp.count;i++){
    const vy=tp.getY(i);
    const t=Math.max(0,Math.min(1,vy/h));
    const center=curve.getPoint(t);
    const k=1.42*(1-t)+0.66*t;
    tp.setXYZ(i,center.x+(tp.getX(i)-center.x)*k,vy,center.z+(tp.getZ(i)-center.z)*k);
  }
  tGeo.computeVertexNormals();
  const trunk=new THREE.Mesh(tGeo,A.palmBarkMat);
  trunk.castShadow=true; trunk.receiveShadow=true; g.add(trunk);
  const sh=new THREE.Mesh(new THREE.PlaneGeometry(3.2*scale,3.2*scale),new THREE.MeshBasicMaterial({map:softShadowTex137(),transparent:true,depthWrite:false,opacity:0.52}));
  sh.rotation.x=-Math.PI/2; sh.position.y=0.03; g.add(sh);
  const crown=new THREE.Group(); crown.position.set(dx,h-0.06*scale,dz); g.add(crown);
  for(let c=0;c<4;c++){
    const a=c*1.57+seed*0.7;
    const nut=new THREE.Mesh(A.coconutGeo,A.coconutMat);
    nut.scale.setScalar(scale*0.95);
    nut.position.set(Math.cos(a)*0.22*scale,-0.16*scale,Math.sin(a)*0.22*scale);
    nut.castShadow=true; crown.add(nut);
  }
  const nFronds=9;
  for(let i=0;i<nFronds;i++){
    const a=i/nFronds*Math.PI*2+seed*0.4;
    const tier=i%3===0?0.34:(i%3===1?0.06:-0.18);
    const f=new THREE.Mesh(A.frondGeo,A.frondMat);
    f.rotation.order="YXZ";
    f.rotation.set(-tier,a,((i%2)?1:-1)*0.08);
    f.scale.setScalar(scale*(0.82+(i%3)*0.12));
    f.castShadow=true; crown.add(f);
  }
  return {group:g,sway:crown,amp:0.055};
}
function buildBroadleafTree137(terrain,scale,seed){
  const A=getFloraAssets137();
  const g=new THREE.Group();
  const h=3.1*scale;
  const curve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,-0.06,0),
    new THREE.Vector3(Math.sin(seed)*0.18*scale,h*0.52,Math.cos(seed)*0.14*scale),
    new THREE.Vector3(Math.sin(seed)*0.28*scale,h,Math.cos(seed)*0.2*scale)
  ]);
  const trunk=new THREE.Mesh(new THREE.TubeGeometry(curve,8,0.24*scale,7,false),A.woodBarkMat);
  trunk.castShadow=true; trunk.receiveShadow=true; g.add(trunk);
  const sh=new THREE.Mesh(new THREE.PlaneGeometry(2.8*scale,2.8*scale),new THREE.MeshBasicMaterial({map:softShadowTex137(),transparent:true,depthWrite:false,opacity:0.5}));
  sh.rotation.x=-Math.PI/2; sh.position.y=0.03; g.add(sh);
  const crown=new THREE.Group(); crown.position.set(Math.sin(seed)*0.28*scale,h,Math.cos(seed)*0.2*scale); g.add(crown);
  const pg=terrain==="snow"?A.puffSnow:A.puffGreen;
  const offsets=[[0,0.45,0,1.25],[0.82,0.05,0.25,0.88],[-0.76,0.12,-0.22,0.92],[0.15,0.15,-0.78,0.85],[-0.22,-0.05,0.72,0.82],[0.08,1.02,0.06,0.78]];
  for(const [ox,oy,oz,os] of offsets){
    const puff=new THREE.Mesh(pg,A.leafSeaMat);
    puff.position.set(ox*scale,oy*scale,oz*scale);
    puff.scale.setScalar(os*scale);
    puff.rotation.set(seed*0.3+ox,seed+oz,0);
    puff.castShadow=true; puff.receiveShadow=true; crown.add(puff);
  }
  return {group:g,sway:crown,amp:0.032};
}
function buildCoastalBush137(terrain,scale,seed){
  const A=getFloraAssets137();
  const g=new THREE.Group();
  const sh=new THREE.Mesh(new THREE.PlaneGeometry(2.2*scale,2.2*scale),new THREE.MeshBasicMaterial({map:softShadowTex137(),transparent:true,depthWrite:false,opacity:0.46}));
  sh.rotation.x=-Math.PI/2; sh.position.y=0.028; g.add(sh);
  const bush=new THREE.Group(); g.add(bush);
  const pg=terrain==="snow"?A.puffSnow:A.puffCoast;
  const lobes=[[0,0.46,0,0.82],[0.58,0.34,0.18,0.58],[-0.55,0.32,-0.14,0.56],[0.12,0.36,-0.52,0.52],[-0.18,0.32,0.48,0.52]];
  for(const [ox,oy,oz,os] of lobes){
    const m=new THREE.Mesh(pg,A.leafSeaMat);
    m.position.set(ox*scale,oy*scale,oz*scale);
    m.scale.set(os*scale*1.08,os*scale*0.76,os*scale);
    m.rotation.y=seed+ox*2; m.castShadow=true; m.receiveShadow=true; bush.add(m);
  }
  if(terrain==="sea"||terrain==="grass"||terrain==="river"){
    const fMat=Math.floor(seed*10)%2?A.flowerPinkMat:A.flowerGoldMat;
    for(let f=0;f<5;f++){
      const fa=f*1.26+seed, fr=(0.35+(f%2)*0.28)*scale;
      const fl=new THREE.Mesh(A.flowerGeo,fMat);
      fl.position.set(Math.cos(fa)*fr,(0.62+(f%3)*0.12)*scale,Math.sin(fa)*fr);
      fl.scale.setScalar(scale*0.95); bush.add(fl);
    }
  }
  return {group:g,sway:bush,amp:0.022};
}
function buildGrassTuft137(terrain,scale,seed){
  const A=getFloraAssets137();
  const g=new THREE.Group();
  const mat=terrain==="snow"?A.bladeSnowMat:terrain==="desert"?A.bladeDryMat:A.bladeSeaMat;
  for(let i=0;i<6;i++){
    const a=i/6*Math.PI*2+seed;
    const b=new THREE.Mesh(A.bladeGeo,mat);
    b.rotation.order="YXZ";
    b.rotation.set(0.18+(i%2)*0.22,a,0);
    b.scale.setScalar(scale*(0.75+(i%3)*0.18));
    b.position.set(Math.cos(a)*0.08*scale,0,Math.sin(a)*0.08*scale);
    b.castShadow=true; g.add(b);
  }
  return {group:g,sway:g,amp:0.095};
}
btnHunt108.onclick=huntPick125; // v125撳狩獵先揀目的地四卡

// v142三層構圖：遠景剪影層（霧化）+ 地面色斑/小路/濕沙帶，程序生成零新資產
function farLayer142(scene,terrain,rnd){
  const g=new THREE.Group(); g.name="farLayer142";
  if(terrain==="sea"){
    for(const [ix,iz,iw,ih,id] of [[-46,-58,34,11,18],[44,-54,30,9,16],[8,-72,42,13,22]]){
      const isl=makeRidge146(iw,ih,id,Math.floor(rnd()*900)+1,false,{base:0xcbb481,mid:0x4b8f64,high:0x2e6b4f,band:0x6e8575,snow:0xffffff});
      isl.position.set(ix,ih*0.30-1.1,iz); isl.rotation.y=(rnd()-0.5)*0.5; g.add(isl);
      const foam=new THREE.Mesh(new THREE.RingGeometry(iw*0.42,iw*0.50,24),new THREE.MeshBasicMaterial({color:0xd8f6ff,transparent:true,opacity:0.42,side:THREE.DoubleSide,depthWrite:false}));
      foam.rotation.x=-Math.PI/2; foam.position.set(ix,0.12,iz); foam.scale.set(1,id/iw,1); g.add(foam);
    }
  } else if(terrain!=="mountain"&&terrain!=="volcano"){
    const palMap={
      forest:{base:0x1d5233,mid:0x2a6b42,high:0x3f8556,band:0x235c3b,snow:0xffffff},
      river:{base:0x2a6b4a,mid:0x3d8259,high:0x589a6e,band:0x769478,snow:0xffffff},
      snow:{base:0x5e7d9a,mid:0x86a3bf,high:0xb9cee3,band:0x738ea8,snow:0xf5f9ff},
      grass:{base:0x3a7d44,mid:0x529656,high:0x72b068,band:0x8fa864,snow:0xffffff},
      desert:{base:0xc9a15a,mid:0xdcb36a,high:0xe8c47a,band:0xb88f4c,snow:0xfff1d6}
    };
    const P=palMap[terrain]||palMap.forest;
    for(let i=0;i<5;i++){
      const w=34+rnd()*14, h=terrain==="desert"?7+rnd()*4:12+rnd()*7;
      const r=makeRidge146(w,h,16+rnd()*6,400+i*29,terrain==="snow",P);
      r.position.set(-56+i*28,h*0.28-1.4,-64-Math.abs(i-2)*7);
      r.rotation.y=(rnd()-0.5)*0.3; g.add(r);
    }
    if(terrain!=="desert"){
      const n=42, dummy=new THREE.Object3D();
      const inst=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),new THREE.MeshStandardMaterial({roughness:0.95}),n);
      for(let i=0;i<n;i++){
        const t=i/(n-1), x=-56+t*112+(rnd()-0.5)*3, z=-52-Math.abs(t-0.5)*14-rnd()*6;
        const sc=2.2+rnd()*2.2;
        dummy.position.set(x,sc*0.58,z); dummy.scale.set(sc*1.15,sc*0.92,sc); dummy.rotation.set(0,rnd()*6.28,0); dummy.updateMatrix();
        inst.setMatrixAt(i,dummy.matrix); inst.setColorAt(i,new THREE.Color(i%2?P.base:P.mid));
      }
      if(inst.instanceColor) inst.instanceColor.needsUpdate=true;
      g.add(inst);
    }
  }
  scene.add(g); return g;
}
function groundDetail142(scene,terrain,rnd,h146=null){
  const g=new THREE.Group(); g.name="groundDetail142";
  const pal={forest:[0x2e7d3e,0x57a34d,0x8a6a3a,0x1e5c33],river:[0x57a34d,0x8fce62,0xc9b078,0x3f8f5a],
    sea:[0xe8cf8a,0xd9b96e,0xf7e6b0,0xc9a96a],mountain:[0x6b8a6e,0x9aa88a,0x7d8590,0x8a6a4a],
    desert:[0xdcb36a,0xe8c47a,0xc9a15a,0xf2d492],volcano:[0x5a4a42,0x7a5a4a,0x3a3230,0x8a6a52],
    snow:[0xd6e6f5,0xbdd2e8,0xeaf4ff,0x9db9d9],grass:[0x6fbf52,0x8fce62,0xc9b078,0x4d8f44]}[terrain]||[0x57a34d,0x8fce62,0xc9b078,0x3f8f5a];
  const dummy=new THREE.Object3D();
  const patches=new THREE.InstancedMesh(new THREE.CircleGeometry(1,18),
    new THREE.MeshBasicMaterial({transparent:true,opacity:0.22,depthWrite:false}),84);
  for(let i=0;i<84;i++){ const a=rnd()*6.28, r=3+rnd()*34;
    let x=Math.cos(a)*r, z=6+Math.sin(a)*r*0.85;
    if(terrain==="sea") z=Math.max(5.6,z);
    if(terrain==="river") z=Math.max(2.2,z);
    dummy.position.set(x,(h146?h146(x,z):0)+0.03+(i%5)*0.004,z);
    dummy.rotation.set(-Math.PI/2,0,rnd()*6.28);
    dummy.scale.set(0.9+rnd()*2.2,0.6+rnd()*1.4,1);
    dummy.updateMatrix(); patches.setMatrixAt(i,dummy.matrix);
    patches.setColorAt(i,new THREE.Color(pal[i%4])); }
  if(patches.instanceColor) patches.instanceColor.needsUpdate=true;
  patches.renderOrder=1; g.add(patches);
  if(terrain==="sea"){
    const wet=new THREE.Mesh(new THREE.PlaneGeometry(150,3.6),
      new THREE.MeshBasicMaterial({color:0xb98d54,transparent:true,opacity:0.38,depthWrite:false}));
    wet.rotation.x=-Math.PI/2; wet.position.set(0,0.04,3.4); wet.renderOrder=1; g.add(wet);
    const shells=new THREE.InstancedMesh(new THREE.SphereGeometry(0.08,8,6),
      new THREE.MeshStandardMaterial({roughness:0.6}),36);
    for(let i=0;i<36;i++){ dummy.position.set((rnd()<0.5?-1:1)*(2.2+rnd()*11),0.04,5.2+rnd()*11);
      dummy.rotation.set(0,rnd()*6.28,0); dummy.scale.set(1,0.38,0.8);
      dummy.updateMatrix(); shells.setMatrixAt(i,dummy.matrix);
      shells.setColorAt(i,new THREE.Color(i%3?0xfff6e8:0xffc9d6)); }
    if(shells.instanceColor) shells.instanceColor.needsUpdate=true;
    g.add(shells);
  } else {
    const pathCol=terrain==="snow"?0xaec6de:terrain==="mountain"?0x9a8a72:0xc9a96a;
    const segs=40, pPos=[], pIdx=[], pUv=[];
    for(let i=0;i<=segs;i++){
      const t=i/segs, z=17-t*38, x=Math.sin(t*5.2+terrain.length)*2.6*(1-t*0.4);
      const tx=Math.cos(t*5.2+terrain.length)*5.2*2.6*(1-t*0.4), tz=-38;
      const len=Math.hypot(tx,tz)||1, nx=-tz/len, nz=tx/len;
      const hw=0.92-t*0.36;
      const xl=x-nx*hw, zl=z-nz*hw, xr=x+nx*hw, zr=z+nz*hw;
      pPos.push(xl,(h146?h146(xl,zl):0)+0.04,zl, xr,(h146?h146(xr,zr):0)+0.04,zr);
      pUv.push(0,t, 1,t);
      if(i<segs){ const b=i*2; pIdx.push(b,b+1,b+2, b+1,b+3,b+2); }
    }
    const pGeo=new THREE.BufferGeometry();
    pGeo.setAttribute("position",new THREE.Float32BufferAttribute(pPos,3));
    pGeo.setAttribute("uv",new THREE.Float32BufferAttribute(pUv,2));
    pGeo.setIndex(pIdx);
    const pCv=document.createElement("canvas"); pCv.width=64; pCv.height=4;
    const pCtx=pCv.getContext("2d");
    const pGrad=pCtx.createLinearGradient(0,0,64,0);
    const pHex="#"+pathCol.toString(16).padStart(6,"0");
    pGrad.addColorStop(0,"rgba(0,0,0,0)"); pGrad.addColorStop(0.28,pHex); pGrad.addColorStop(0.72,pHex); pGrad.addColorStop(1,"rgba(0,0,0,0)");
    pCtx.fillStyle=pGrad; pCtx.fillRect(0,0,64,4);
    const pTex=new THREE.CanvasTexture(pCv); pTex.colorSpace=THREE.SRGBColorSpace;
    const path=new THREE.Mesh(pGeo,new THREE.MeshBasicMaterial({map:pTex,transparent:true,opacity:0.32,depthWrite:false,side:THREE.DoubleSide}));
    path.renderOrder=1; g.add(path);
  }
  scene.add(g); return g;
}
function jitterCone142(geo,amt,rnd){
  const p=geo.attributes.position;
  for(let i=0;i<p.count;i++){ const y=p.getY(i);
    p.setX(i,p.getX(i)+(rnd()-0.5)*amt);
    p.setZ(i,p.getZ(i)+(rnd()-0.5)*amt); }
  geo.computeVertexNormals(); return geo;
}


// v148 狩獵凍結大字提示:返城重入/繼續,唔成版死
function wildFreeze148(wrap){
  wrap.querySelector(".freeze148")?.remove();
  const el=document.createElement("div"); el.className="freeze148";
  el.style.cssText="position:fixed;inset:0;z-index:99;background:rgba(8,14,30,.88);color:#fff;display:flex;flex-direction:column;gap:16px;align-items:center;justify-content:center;text-align:center;padding:24px";
  el.innerHTML=`<div style="font-size:26px;font-weight:900;line-height:1.4">⚠️ 狩獵畫面中斷咗</div><div style="font-size:17px;line-height:1.5">唔使重開成個遊戲，撳下面掣返城再入，或者試下繼續。</div>`;
  const row=document.createElement("div"); row.style.cssText="display:flex;gap:12px;flex-wrap:wrap;justify-content:center";
  const bExit=document.createElement("button"); bExit.textContent="🏠 返城重入";
  bExit.style.cssText="min-height:60px;padding:12px 22px;border-radius:16px;border:none;background:linear-gradient(92deg,#46e6a0,#ffd76a);color:#10240f;font-size:19px;font-weight:900";
  bExit.onclick=()=>{ el.remove(); wild104.frozen148=false; wild104.err148=0; wildReturn104(); };
  const bCont=document.createElement("button"); bCont.textContent="▶️ 繼續玩";
  bCont.style.cssText="min-height:60px;padding:12px 22px;border-radius:16px;border:2px solid #7ef0ff;background:rgba(10,16,34,.9);color:#fff;font-size:19px;font-weight:900";
  bCont.onclick=()=>{ el.remove(); wild104.frozen148=false; wild104.err148=0; };
  row.append(bExit,bCont); el.appendChild(row); wrap.appendChild(el);
}
function wildScene104(n){ // W2實例化野外場景:半徑60,InstancedMesh樹/石,地形配色分明
  const T=WILD_TERRAINS104[n.terrain];
  const wrap=document.createElement("div"); wrap.id="wildWrap104";
  wrap.style.cssText="position:fixed;inset:0;z-index:70;background:#000";
  wrap.innerHTML=`<div id="wildHud104" style="position:fixed;left:0;right:0;margin:0 auto;top:calc(8px + env(safe-area-inset-top,0px));z-index:72;background:rgba(10,16,36,.88);color:#fff;border:2px solid #ffd166;border-radius:16px;padding:9px 12px;font-size:15.5px;line-height:1.45;text-align:center;max-width:96vw;width:min(96vw,444px);max-height:36dvh;overflow:auto;box-sizing:border-box;box-shadow:0 8px 24px rgba(0,0,0,.45)"></div>
  <div id="wildJoy104" style="position:fixed;left:80px;bottom:calc(152px + env(safe-area-inset-bottom,0px));z-index:72;width:110px;height:110px;border-radius:50%;background:rgba(255,255,255,.16);border:2.5px solid rgba(255,255,255,.65);touch-action:none"><div id="wildKnob104" style="position:absolute;left:50%;top:50%;width:50px;height:50px;border-radius:50%;background:rgba(255,255,255,.72);transform:translate(-50%,-50%)"></div></div>
  <div id="wildActions112" style="position:fixed;right:10px;bottom:calc(18px + env(safe-area-inset-bottom,0px));z-index:73;display:grid;grid-template-columns:120px 120px;gap:8px">
  <button id="wildActShoot112">🔫開槍</button><button id="wildActCapture112">🤝捕捉</button>
  <button id="wildActRecruit112">🍖招攬</button><button id="wildActHome112">🏠返程</button>
  <button id="wildActFx159" style="grid-column:span 2;min-height:40px">✨特效：${window.AenoMiniFX?window.AenoMiniFX.label():"低"}</button></div>
  <style>#wildActions112 button{background:#b33a3a;color:#fff;border:2px solid #ffd166;border-radius:14px;box-sizing:border-box;width:100%;min-height:52px;font-size:17px;line-height:1.35;font-weight:800;padding:10px 4px;white-space:nowrap;overflow:hidden}#wildActRecruit112{font-size:15px;letter-spacing:-.5px}#wildActions112 button:disabled{opacity:.42;filter:grayscale(.6)}@media (max-height:500px){#wildJoy104{width:96px!important;height:96px!important;left:64px!important;bottom:52px!important}#wildActions112{bottom:36px!important}#wildActions112 button{min-height:44px;padding:6px 4px}}#wildHud104 button{background:#b33a3a;color:#fff;border:1px solid #ffd166;border-radius:10px;padding:10px 14px;margin:4px;min-height:46px;font-size:clamp(16px,4.5vw,19px);line-height:1.4;font-weight:800}</style>`;
  document.body.appendChild(wrap); // 搖桿移向中間(left:80px,bottom:152px)，避開底掣同側邊
  const softGl137=isSoftwareGl141(); // v141軟件降級：關影/pixel1，唔換走天空水面
  const env141=envPreset141(n.terrain); // v141逐地形明亮日間色板（forest/mountain/desert/volcano/snow/grass補齊）
  const renderer=new THREE.WebGLRenderer({antialias:!softGl137,powerPreference:"high-performance"});
  applyRenderer141(renderer,env141,softGl137); renderer.setSize(innerWidth,innerHeight);
  wrap.prepend(renderer.domElement);
  renderer.domElement.addEventListener("webglcontextlost",e=>{ e.preventDefault();
    if(!wild104.open||wild104.returning116) return;
    console.warn("[aeno] 狩獵 WebGL context lost");
    wildFreeze148(wrap); }); // v148 context lost唔好凍死畫面,出大字返城重入
  const vig136=document.createElement("div");
  vig136.style.cssText="position:fixed;inset:0;z-index:71;pointer-events:none;background:radial-gradient(ellipse at 50% 34%,transparent 66%,rgba(16,32,58,.12) 100%)"; // v141明亮日間減暗角
  wrap.appendChild(vig136);
  const scene=new THREE.Scene();
  const horizon136=new THREE.Color(env141.horizon);
  const skyTop136=new THREE.Color(env141.top);
  const skyMid137=new THREE.Color(env141.mid);
  scene.background=horizon136.clone();
  scene.fog=new THREE.FogExp2(env141.fog,env141.fogDensity); // v141霧減濁
  const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,0.1,300);
  const skyDome137=makeSkyDome141(env141,SUN_DIR,240); // v141深藍天空大白雲，穹頂<far
  scene.add(skyDome137);
  const envTex137=makeSkyEnv137(renderer,skyTop136.getHex(),skyMid137.getHex(),horizon136.getHex(),env141.sun);
  if(envTex137) scene.environment=envTex137; // PMREM只狩獵
  scene.add(new THREE.HemisphereLight(env141.hemiSky,env141.hemiGround,1.45));
  const sun=makeSun141(env141,SUN_DIR,softGl137,1024); // v141真影1024跟主角（loop更新）
  scene.add(sun); scene.add(sun.target);
  const rim136=new THREE.DirectionalLight(env141.rim, n.terrain==="forest"?0.95:PALETTE.rimIntensity*1.15); // v141森林綠獸rim對比
  rim136.position.set(-14,9,-12);
  scene.add(rim136);
  const maxAniso137=Math.min(8,renderer.capabilities.getMaxAnisotropy?.()||1);
  const groundMat137=makeTerrainGroundMat137(n.terrain,env141.ground,maxAniso137); // v141地面逐地形色板
  const seed146=(n.seed^0x146146)>>>0;
  const h146=(x,z)=>terrainHeight146(n.terrain,x,z,seed146); // v146一個高度來源:地面/道具/主角/獸全跟
  wild104.h146=h146;
  const ground=makeUndulatingGround146(n.terrain,groundMat137,seed146,150,72); // v146起伏地形唔再大平原
  scene.add(ground);
  farLayer142(scene,n.terrain,rng104(n.seed^0x51ab)); // v142遠景剪影層
  groundDetail142(scene,n.terrain,rng104(n.seed^0x77cd),h146); // v142地面色斑小路濕沙
  const rnd=rng104(n.seed^0x9e3779b9), dummy=new THREE.Object3D();
  // v105 地形真模型:每種地形道具唔同,數量按手機輕量(總instanced<=150)
  const TREE_N={forest:80,river:40,sea:26,desert:10,volcano:6,mountain:20,snow:48,grass:34}[n.terrain]??40;
  const ROCK_N={forest:20,river:22,sea:24,desert:22,volcano:44,mountain:48,snow:24,grass:16}[n.terrain]??20;
  const propCol={forest:0x1e5c33,mountain:0x5b7a5e,river:0x4da653,sea:0x2e9e6b,desert:0x3f9e4d,volcano:0x2b2b2b,snow:0xdff2ff,grass:0x5da244}[n.terrain];
  const swayProps137=[]; const trees144=[]; // v144鏡頭穿樹幹:收集高樹逐幀判遮擋
  const addSway137=(item,phase)=>{ item.sway.userData.bRz137=item.sway.rotation.z; item.sway.userData.bRx137=item.sway.rotation.x; swayProps137.push({obj:item.sway,phase,amp:item.amp}); };
  if(TREE_N>0){
    // v142三層佈置：前景框景(兩側大)、中景簇群(大小不一)、遠景細樹，中央通道留空唔遮主角
    const spots142=[];
    for(let i=0;i<4;i++){ const sd=i%2?1:-1;
      spots142.push({x:sd*(3.4+rnd()*1.3),z:9+rnd()*5,sc:1.02+rnd()*0.34}); }
    for(let i=0;i<13;i++){ const sd=rnd()<0.5?-1:1;
      spots142.push({x:sd*(3.8+rnd()*7.5),z:-8+rnd()*15,sc:0.62+rnd()*0.66}); }
    for(let i=0;i<15;i++){ const sd=rnd()<0.5?-1:1;
      spots142.push({x:sd*(4+rnd()*18),z:-15-rnd()*17,sc:0.52+rnd()*0.44}); }
    const treeCount137=n.terrain==="volcano"?8:spots142.length;
    for(let i=0;i<treeCount137;i++){
      let {x,z,sc}=spots142[i%spots142.length];
      if(n.terrain==="sea"||n.terrain==="desert"){
        const sd142=x<0?-1:1;
        if(i<4){ x=sd142*(2.7+rnd()*1.0); z=10+rnd()*3; }
        else if(i<17){ x=sd142*(3.2+rnd()*3.4); z=7+rnd()*4.5; }
        else { x=sd142*(5+rnd()*7); z=15+rnd()*7; }
        sc=Math.min(sc,1.0); }
      if(n.terrain==="river"&&z>-13) z=Math.max(z,5.5+Math.abs(x)*0.30);
      if(n.terrain==="mountain") sc*=0.82;
      if(n.terrain==="sea"||n.terrain==="desert"){
        const palm=buildPalmTree137(sc,0.8+rnd()*0.7,(x<0?Math.PI:0)+(rnd()-0.5)*0.7,rnd()*10); // v142椰子向外斜唔遮中央
        palm.group.position.set(x,h146(x,z)-0.06,z); scene.add(palm.group); trees144.push(palm.group); addSway137(palm,rnd()*6.28);
      } else {
        const tree=buildBroadleafTree137(n.terrain,sc,rnd()*10);
        tree.group.position.set(x,h146(x,z)-0.06,z); scene.add(tree.group); trees144.push(tree.group); addSway137(tree,rnd()*6.28);
      }
      if(["sea","grass","river","forest"].includes(n.terrain)&&i%2===0){
        const ba=rnd()*6.28, br=1.4+rnd()*1.6;
        const bush=buildCoastalBush137(n.terrain,0.85+rnd()*0.45,rnd()*10);
        bush.group.position.set(x+Math.cos(ba)*br,h146(x+Math.cos(ba)*br,Math.max(n.terrain==="sea"?6.2:-40,z+Math.sin(ba)*br))-0.05,Math.max(n.terrain==="sea"?6.2:-40,z+Math.sin(ba)*br));
        scene.add(bush.group); addSway137(bush,rnd()*6.28);
      }
    }
  }
  const rocks=new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.7),toonMaterial(0x8d99a6),ROCK_N); // v142石灰色，礦石另細粒嵌入
  for(let i=0;i<ROCK_N;i++){ const a=rnd()*Math.PI*2, r=10+rnd()*28;
    let rx=Math.cos(a)*r, rz=6+Math.sin(a)*r*0.8;
    if(n.terrain==="sea") rz=Math.max(6.6,rz);
    if(n.terrain==="river") rz=Math.max(2.4,rz);
    const rs=0.34+rnd()*(n.terrain==="mountain"?0.85:0.5);
    dummy.position.set(rx,h146(rx,rz)+rs*0.20,rz);
    dummy.scale.set(rs*(0.9+rnd()*0.7),rs*0.62,rs*(0.9+rnd()*0.6));
    dummy.rotation.set(rnd()*0.6,rnd()*6.28,rnd()*0.6);
    dummy.updateMatrix(); rocks.setMatrixAt(i,dummy.matrix); } // v142石沉入地面有接觸，唔浮
  rocks.castShadow=true; rocks.receiveShadow=true; scene.add(rocks);
  const flat=(geo,col,x,z,y=0.06)=>{ const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:0.88})); m.rotation.x=-Math.PI/2; m.position.set(x,y,z); scene.add(m); return m; };
  const waterMats137=[];
  if(n.terrain==="river"){
    const wm=makeWaterMat137(true,horizon136.getHex(),SUN_DIR,env141.sun);
    const w=new THREE.Mesh(new THREE.PlaneGeometry(140,11,56,14),wm);
    w.rotation.x=-Math.PI/2; w.rotation.z=0.35; w.position.set(0,0.09,-6);
    scene.add(w); waterMats137.push(wm);
  }
  if(n.terrain==="sea"){
    const wm=makeWaterMat137(false,horizon136.getHex(),SUN_DIR,env141.sun);
    const w=new THREE.Mesh(new THREE.PlaneGeometry(260,140,64,32),wm);
    w.rotation.x=-Math.PI/2; w.position.set(0,0.09,-66);
    scene.add(w); waterMats137.push(wm);
  }
  if(n.terrain==="desert"){ for(let i=0;i<14;i++){ const d=new THREE.Mesh(new THREE.SphereGeometry(4+rnd()*6,12,8),toonMaterial(0xdcb36a));
      d.scale.y=0.22; const a=rnd()*6.28,r=16+rnd()*38; d.position.set(Math.cos(a)*r,0,Math.sin(a)*r); scene.add(d); }
    flat(new THREE.CircleGeometry(6,24),0x2ec8d8,18,-14); }
  if(n.terrain==="volcano"){ for(let i=0;i<10;i++){ const a=rnd()*6.28,r=12+rnd()*40;
      flat(new THREE.CircleGeometry(1.6+rnd()*2.6,16),i%2?0xff5a1f:0xffb020,Math.cos(a)*r,Math.sin(a)*r,0.08); }
    const peak=makeRidge146(20,21,15,777,false); peak.position.set(-50,8.5,-60); scene.add(peak); // v143火山峰推遠，唔俾主角行入山體
    flat(new THREE.CircleGeometry(4,18),0xff6a22,-50,-60,20.05); }
  if(n.terrain==="mountain"){
    // v146山脊群：拉長抖動山脊+岩層帶+雪頂，唔再錐體；北面弧形高低錯落推遠
    for(let i=0;i<10;i++){ const t=i/9, px=-64+t*128+(rnd()-0.5)*6, pz=-68-Math.abs(t-0.5)*16-rnd()*8;
      const h=13+rnd()*8+(i%3===1?3.5:0), w=11+rnd()*7;
      const peak=makeRidge146(w,h,7+rnd()*4,100+i*17,true);
      peak.position.set(px,h/2-2.2,pz); peak.rotation.y=(rnd()-0.5)*0.7; scene.add(peak);
      const foot=makeRidge146(w*0.8,h*0.34,9+rnd()*4,300+i*13,false);
      foot.position.set(px+(rnd()-0.5)*8,h*0.17-1.4,pz+9+rnd()*4); foot.rotation.y=(rnd()-0.5)*0.9; scene.add(foot); }
    for(let i=0;i<26;i++){ const sd=i%2?1:-1;
      const cry=new THREE.Mesh(new THREE.OctahedronGeometry(0.16+rnd()*0.17),toonMaterial(0xb07fe8));
      cry.position.set(sd*(4.5+rnd()*15),0.14,-9+rnd()*20); cry.rotation.y=rnd()*3; scene.add(cry); } // v142紫礦細粒嵌入地面
    const cave126=new THREE.Mesh(new THREE.CircleGeometry(2.4,20),new THREE.MeshBasicMaterial({color:0x1b1614}));
    cave126.position.set(-46,2.1,-66); cave126.rotation.y=0.35; scene.add(cave126); // Move cave far to distant mountain landmark so it never blocks camera
    const arch126=new THREE.Mesh(new THREE.TorusGeometry(2.5,0.34,8,20,Math.PI),toonMaterial(0x6b6058));
    arch126.position.copy(cave126.position); arch126.rotation.y=0.35; scene.add(outlined112(arch126,1.03));
  }
  if(n.terrain==="snow"){ for(let i=0;i<18;i++){ const a=rnd()*6.28,r=10+rnd()*44;
      flat(new THREE.CircleGeometry(1+rnd()*2.4,14),0xbfe4ff,Math.cos(a)*r,Math.sin(a)*r,0.07); } }
  if(n.terrain==="forest"){ for(let i=0;i<16;i++){ const a=rnd()*Math.PI*2,r=9+rnd()*40;
      const bush=buildCoastalBush137(n.terrain,0.9+rnd()*0.6,rnd()*10);
      bush.group.position.set(Math.cos(a)*r,h146(Math.cos(a)*r,Math.sin(a)*r)-0.05,Math.sin(a)*r); scene.add(bush.group); addSway137(bush,rnd()*6.28); } }
  if(n.terrain==="river"){ for(let i=0;i<22;i++){ const x=(i%2?1:-1)*(3.5+rnd()*16); const z=Math.max(4.6+Math.abs(x)*0.37, 2+rnd()*14);
      const reed=buildGrassTuft137("river",1.25+rnd()*0.7,rnd()*10); reed.group.position.set(x,h146(x,z)-0.04,z); scene.add(reed.group); addSway137(reed,rnd()*6.28); } } // v141河灘蘆葦sway
  if(n.terrain==="mountain"){ for(let i=0;i<10;i++){ const a=rnd()*6.28,r=16+rnd()*24;
      const strata=new THREE.Mesh(new THREE.CylinderGeometry(1.6+rnd()*1.4,2.2+rnd()*1.6,0.55,7),toonMaterial(i%2?0xa8b8c4:0x8a9a8a));
      strata.position.set((Math.cos(a)<0?-1:1)*(5+rnd()*16),h146((Math.cos(a)<0?-1:1)*(5),Math.min(6,Math.sin(a)*r))+0.18,Math.min(6,Math.sin(a)*r)); strata.castShadow=true; strata.receiveShadow=true; scene.add(strata); } } // v141山地岩層
  // v113 近景保證入鏡:主角(0,14)望北,前方-14..12必有地貌/草/礁石/晶石
  const waves113=[];
  for(let i=0;i<18;i++){
    const x=(i%2?1:-1)*(4.2+rnd()*15);
    let z=-12+rnd()*23;
    if(n.terrain==="sea") z=5.0+rnd()*15; // Keep dune grass strictly on beach sand, never floating in ocean!
    if(n.terrain==="river") z=Math.max(z,5.2+Math.abs(x)*0.37);
    const tuft=buildGrassTuft137(n.terrain,0.75+rnd()*0.5,rnd()*10);
    tuft.group.position.set(x,h146(x,z)-0.03,z); scene.add(tuft.group); addSway137(tuft,rnd()*6.28);
  }
  for(let i=0;i<10;i++){ const x=(i%2?1:-1)*(5+rnd()*14); let z=-13+rnd()*22;
    if(n.terrain==="sea") z=Math.max(6.6,z);
    if(n.terrain==="river") z=Math.max(2.6,z);
    const reef=new THREE.Mesh(new THREE.OctahedronGeometry(0.42+rnd()*0.5),toonMaterial(n.terrain==="sea"?0xa89a82:0x8d99a6));
    reef.position.set(x,h146(x,z)+0.08,z); reef.scale.y=0.38; reef.rotation.set(rnd()*0.6,rnd()*6,rnd()*0.6);
    reef.castShadow=true; reef.receiveShadow=true; scene.add(reef); } // v142近石沉地唔浮水
  // v141白弧清除：水面shader泡沫代替
  for(let i=0;i<6;i++){
    const sd=i%2?1:-1;
    const x=sd*(4.6+rnd()*2.4); // v142近景樹兩側框景入鏡唔遮主角
    let z=n.terrain==="sea"?(7.2+rnd()*9.5):(-12+rnd()*20);
    if(n.terrain==="river") z=Math.max(z,5.4+Math.abs(x)*0.37);
    if(n.terrain==="sea"||n.terrain==="desert"){
      const palm=buildPalmTree137(0.72+rnd()*0.26,0.9+rnd()*0.5,sd>0?0.35:Math.PI-0.35,rnd()*10); // v142椰子細啲向外斜
      palm.group.position.set(x,h146(x,z)-0.06,z); scene.add(palm.group); trees144.push(palm.group); addSway137(palm,rnd()*6.28);
      const bush=buildCoastalBush137(n.terrain,0.82+rnd()*0.35,rnd()*10);
      bush.group.position.set(x-sd*1.15,h146(x-sd*1.15,z+0.8)-0.05,z+0.8); scene.add(bush.group); addSway137(bush,rnd()*6.28);
    } else {
      const tree=buildBroadleafTree137(n.terrain,0.78+rnd()*0.42,rnd()*10);
      tree.group.position.set(x,h146(x,z)-0.06,z); scene.add(tree.group); trees144.push(tree.group); addSway137(tree,rnd()*6.28);
    }
  }
  wild104.waves113=waves113;
  const hero=buildSculptedHero137();
  hero.position.set(0,h146(0,14),14); hero.rotation.y=0.35; scene.add(hero); // v141正面/三分面入場
  // v174 植物成精園：普通樹→靈樹→樹精→樹妖→化形→精靈＋花仙子，入場前方兩側真顯示，載完即換入
  { const grove174=[["tree_normal",-13,4,4.6],["tree_century",-9.5,1,5.2],["tree_spirit",-6,-2,5.6],["tree_demon",6,-2,6.2],["tree_transform",9.5,1,4.8],["tree_elf",13,4,4.6],["flower_fairy",-4.5,7,2.6],["flower_spirit",4.5,7,2.2]];
    for(const [stage174,x174,z0174,h174] of grove174){
      let z174=z0174;
      if(n.terrain==="sea") z174=stage174.startsWith("flower_")?Math.max(8.2,z0174+1.5):Math.max(7.2,z0174+9.2);
      else if(n.terrain==="river") z174=Math.max(z0174,4.5+Math.abs(x174)*0.28);
      const add174=()=>{ const t174=makeTree28(stage174,{h:h174}); if(!t174) return false;
        t174.position.set(x174,h146(x174,z174)-0.08,z174); t174.rotation.y=x174<0?0.5:-0.5; scene.add(t174); return true; };
      if(!add174()) whenModels28(["spirit:"+stage174],()=>{ if(wild104.open) add174(); }); } }
  // v174 獸王隨從野外跟隨（主城跟身喺core34，同一guardian171存檔）
  wild104.guardian174=null;
  if(guardian174()){ const addG174=()=>{ const ctl174=makeBeastArch28("dragon",{king:true}); if(!ctl174) return false;
      ctl174.object.scale.setScalar(0.8); ctl174.object.position.set(0,h146(0,10.6),10.6) /* v175入場企主角前面 */;
      ctl174.object.rotation.y=hero.rotation.y; scene.add(ctl174.object);
      wild104.guardian174=ctl174; return true; };
    if(!addG174()) whenModels28(["species:dragon"],()=>{ if(wild104.open&&!wild104.guardian174) addG174(); }); }
  // Step 2: 非同步換入真・雪凛 VRM（重用主城快取 buffer，零額外網絡請求）
  createPlayer().then(ctl=>{
    if(!wild104.open || wild104.hero!==hero){ ctl?.dispose?.(); return; }
    const vObj=ctl?.object; if(!vObj){ if(hero.userData.gun117) hero.userData.gun117.visible=true; return; } // v144冇VRM就出返槍
    const oldRing=vObj.getObjectByName("heroGoldRing84"); if(oldRing) oldRing.visible=false;
    vObj.rotation.y=0; vObj.scale.setScalar(1.0);
    // 隱藏佔位公仔身體，保留柔和接地陰影同武器
    hero.children.forEach(ch=>{
      if(ch===hero.userData.gun117) return;
      if(ch.isMesh && ch.material?.map===_softShadowTex137) return;
      ch.visible=false;
    });
    hero.userData.coat126=null; hero.userData.head112=null;
    hero.add(vObj);
    if(hero.userData.gun117){ const gun141=hero.userData.gun117; gun141.visible=true; // v144VRM到咗先出槍
      try{ const hand141=ctl.rightHand;
        if(hand141){ hand141.add(gun141); gun141.position.set(0,0.02,0.06); gun141.rotation.set(0,0,0);
          const ws141=new THREE.Vector3(); hand141.getWorldScale(ws141);
          const s141=0.55/Math.max(0.001,ws141.x); gun141.scale.setScalar(Math.min(2.5,Math.max(0.2,s141)));
          hero.userData.gunOnHand141=true; }
        else { gun141.position.set(0.42,1.15,0.18); gun141.scale.setScalar(0.55); }
      }catch{ gun141.position.set(0.42,1.15,0.18); gun141.scale.setScalar(0.55); } }
    wild104.vrmCtl=ctl;
  }).catch(()=>{ if(hero.userData.gun117) hero.userData.gun117.visible=true; }); // v144VRM載入失敗出返槍,唔好冇槍打
  const helpers=st.helpers101.map((h,i)=>{
    const g=buildHelper3D149(h.kind,i,"wild");
    const side=i%2?-1:1, rank=Math.floor(i/2);
    const hx=side*(1.7+rank*0.9), hz=11.0-rank*1.1; /* v175助手入場企主角前面 */
    g.position.set(hx,h146(hx,hz),hz);
    g.userData.helperData149=h;
    scene.add(g); return g; });
  wild104.wrap149=wrap;
  const points=[]; const quest123=huntQuest123(n);
  const questPts123=[["clue1",...quest123.points.clue1],["clue2",...quest123.points.clue2],
    ["res",...quest123.points.res1],["res",...quest123.points.res2],["res",...quest123.points.res3],
    ["camp",...quest123.points.camp],["treasure",...quest123.points.treasure]];
  for(let i=0;i<questPts123.length;i++){ const [kind123,x,z]=questPts123[i];
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.8,0.12,8,28),new THREE.MeshBasicMaterial({color:0xffd166}));
    ring.rotation.x=Math.PI/2; ring.position.set(x,h146(x,z)+0.3,z); scene.add(ring);
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.6,11,10,1,true),
      new THREE.MeshBasicMaterial({color:0xffd166,transparent:true,opacity:0.32,side:THREE.DoubleSide,depthWrite:false}));
    beam.position.set(x,h146(x,z)+5.5,z); scene.add(beam);
    const crystals123=[];
    for(let c=0;c<3;c++){ const cry=new THREE.Mesh(new THREE.OctahedronGeometry(0.55-c*0.1),toonMaterial(kind123==="camp"?0xff8c42:c?0x7ee8fa:0xb07fe8));
      cry.position.set(x-0.7+c*0.7,h146(x,z)+0.75,z+(c%2?0.45:-0.3)); cry.rotation.y=c; scene.add(outlined112(cry,1.07)); crystals123.push(cry); }
    points.push({x,z,kind:kind123,done:false,mesh:ring,beam,crystals:crystals123}); }
  const spawn108=huntSpawn108(n,st.wild104.used[n.id]||0);
  const frontBeast113=[[-3.5,-24],[4,-28],[-8,-30],[8,-26],[0,-33]]; // v123守護獸深處遊走,唔入場貼身
  const roam108=spawn108.beasts.map((b,i)=>({kind:b.kind,phase:b.phase,mesh:null,x:frontBeast113[i%5][0],z:frontBeast113[i%5][1]})); // v113獸入鏡行走(距主角11-17,>觸發8,安全期唔咬)
  // Spawn 1 wandering recruitable NPC DIRECTLY in the opening camera corridor so players always see and can recruit them!
  let bonusMystery150=null;
  if(st.helpers101.length<HELPER_CAP101){
    const bx=(rnd()<0.5?-3.2:3.2), bz=5.0-Math.round(rnd()*2.5);
    const bm=wildPersonMesh108(bx,bz);
    if(bm){
      const beacon=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.52,9,8,1,true),new THREE.MeshBasicMaterial({color:0x7effc6,transparent:true,opacity:0.38,side:THREE.DoubleSide,depthWrite:false}));
      beacon.position.y=4.5; bm.add(beacon);
      bm.add(makeRecruitLabelSprite151("🥷 可招攬幫手"));
      bonusMystery150={mesh:bm,phase:rnd()*6.28,x:bx,z:bz};
    }
  }
  const entryStage150=getTerrainStage150(n.terrain).cur;
  Object.assign(wild104,{open:true,node:n,renderer,scene,camera,hero,points,quest123,supplyTick123:Date.now(),beast:null,roam108,mystery108:null,bonusMystery150,shock150:null,stage3EnterAt150:0,stageCleared150:false,huntSafeUntil109:Date.now()+HUNT109.graceMs,msg:`${n.label} 第${entryStage150}關 · 前方發光係可招攬幫手！`,busy:false});
  refreshQuestPoints123();
  const joyEl=wrap.querySelector("#wildJoy104"), knob=wrap.querySelector("#wildKnob104");
  const setJoy=e=>{ const r=joyEl.getBoundingClientRect();
    let dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2); const m=r.width/2-8, L=Math.hypot(dx,dy);
    if(L>m){dx*=m/L;dy*=m/L;} wild104.joy={x:dx/m,y:dy/m};
    knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`; };
  joyEl.addEventListener("pointerdown",e=>{joyEl.setPointerCapture(e.pointerId);setJoy(e);});
  joyEl.addEventListener("pointermove",e=>{if(e.buttons)setJoy(e);});
  const joyEnd=()=>{wild104.joy={x:0,y:0};knob.style.transform="translate(-50%,-50%)";};
  joyEl.addEventListener("pointerup",joyEnd); joyEl.addEventListener("pointercancel",joyEnd);
  const act112=(id,fn)=>{const e=wrap.querySelector(id);if(e)e.onpointerdown=ev=>{ev.preventDefault();fn();};};
  act112("#wildActShoot112",wildShoot104); act112("#wildActCapture112",wildCaptureBtn112);
  act112("#wildActRecruit112",wildRecruit108); act112("#wildActHome112",wildReturn104);
  act112("#wildActFx159",()=>{ window.AenoMiniFX?.cycle(); const b=document.getElementById("wildActFx159"); if(b) b.textContent="✨特效："+(window.AenoMiniFX?window.AenoMiniFX.label():"低"); });
  wild104.keyHandler=e=>{ wild104.keys[e.code]=e.type==="keydown";
    if(e.type==="keydown"&&e.code==="Space"){e.preventDefault();wildShoot104();}
    if(e.type==="keydown"&&e.code==="KeyE")wildCaptureBtn112(); };
  addEventListener("keydown",wild104.keyHandler); addEventListener("keyup",wild104.keyHandler);
  wild104.resizeHandler=()=>{ if(!wild104.renderer)return; wild104.camera.aspect=innerWidth/innerHeight;
    wild104.camera.updateProjectionMatrix(); wild104.renderer.setSize(innerWidth,innerHeight); };
  addEventListener("resize",wild104.resizeHandler);
  const fadeTrees144=()=>{ for(const tr144 of trees144){ const hide144=treeOccludes144(camera.position,hero.position,tr144.position,!tr144.visible);
      if(tr144.visible===hide144) tr144.visible=!hide144; } }; // v144只隱藏遮鏡頭嗰棵,離開即出返,其他樹唔郁
  let last=performance.now();
  const loopBody148=now=>{
    const dt=Math.min(0.05,(now-last)/1000); last=now;
    const t137=now*0.001;
    if(skyDome137.material?.uniforms?.uTime) skyDome137.material.uniforms.uTime.value=t137;
    for(const wm of waterMats137) wm.uniforms.uTime.value=t137; // v141返程唔凍結天空水
    if(wild104.returning116){ camera.position.set(hero.position.x,hero.position.y+6.2,hero.position.z+12.5);
      camera.lookAt(hero.position.x,hero.position.y+1.2,hero.position.z-10); fadeTrees144(); renderer.render(scene,camera); return; } // v161返程鏡頭拉遠 // v116返程中只render,唔移動唔觸發唔咬
    let fx=wild104.joy.x, fz=wild104.joy.y;
    if(wild104.keys.KeyW||wild104.keys.ArrowUp)fz-=1; if(wild104.keys.KeyS||wild104.keys.ArrowDown)fz+=1;
    if(wild104.keys.KeyA||wild104.keys.ArrowLeft)fx-=1; if(wild104.keys.KeyD||wild104.keys.ArrowRight)fx+=1;
    const L=Math.hypot(fx,fz);
    if(L>0.08){ const sp=6.5*dt/Math.max(1,L);
      hero.position.x=Math.max(-44,Math.min(44,hero.position.x+fx*sp)); // v143活動界收窄：任務點最遠|x|=20/寶藏z=-45，界外只有遠景山群，行入去會成屏灰牆盲打
      hero.position.z=Math.max(-48,Math.min(56,hero.position.z+fz*sp));
      hero.rotation.y=Math.atan2(fx,fz);
      hero.position.y=h146(hero.position.x,hero.position.z)+(wild104.vrmCtl?0:Math.abs(Math.sin(now/140))*0.07); }
    if(L<=0.08) hero.position.y=h146(hero.position.x,hero.position.z);
    if(wild104.guardian174){ const go174=wild104.guardian174.object;
      // v175獸王行主角前面擋：戰鬥企主角同獸之間，非戰鬥行主角前方
      let f175x=Math.sin(hero.rotation.y), f175z=Math.cos(hero.rotation.y);
      if(wild104.beastMesh&&wild104.beastHp>0){ const dx175=wild104.beastMesh.position.x-hero.position.x, dz175=wild104.beastMesh.position.z-hero.position.z, d175=Math.hypot(dx175,dz175)||1; f175x=dx175/d175; f175z=dz175/d175; }
      go174.position.x+=(hero.position.x+f175x*3.4-go174.position.x)*0.07;
      go174.position.z+=(hero.position.z+f175z*3.4-go174.position.z)*0.07;
      go174.position.y=h146(go174.position.x,go174.position.z);
      go174.rotation.y=(wild104.beastMesh&&wild104.beastHp>0)
        ? Math.atan2(wild104.beastMesh.position.x-go174.position.x,wild104.beastMesh.position.z-go174.position.z)
        : hero.rotation.y;
      wild104.guardian174.play(L>0.08?"walk":"idle"); wild104.guardian174.update(dt); }
    if(wild104.vrmCtl){
      try{ wild104.vrmCtl.setLocomotion?.(L>0.08?0.9:0); wild104.vrmCtl.update?.(dt); }catch{}
    }
    const gxBase=0.44, gyBase=1.18, gzBase=0.20; const gunOnHand141=!!hero.userData.gunOnHand141;
    { const pose=hero.userData.pose117; // v117後座/受傷/逃走姿態,到期回正,受傷優先
      if(pose&&Date.now()<pose.until){ const k=(pose.until-Date.now())/Math.max(1,pose.until-(pose.start117||pose.until-160));
        hero.rotation.x=pose.type==="hurt"?-0.28*k:pose.type==="flee"?0.3*k:0;
        if(hero.userData.gun117&&!gunOnHand141)hero.userData.gun117.position.set(gxBase,gyBase+(pose.type==="recoil"?0.05*k:0),gzBase-(pose.type==="recoil"?0.2*k:0)); }
      else { hero.rotation.x=0; if(hero.userData.gun117&&!gunOnHand141)hero.userData.gun117.position.set(gxBase,gyBase,gzBase); hero.userData.pose117=null; } }
    if(hero.userData.gunOnHand141&&hero.userData.gun117&&hero.userData.gun117.parent){
      const pq141=new THREE.Quaternion(), hq141=new THREE.Quaternion();
      hero.userData.gun117.parent.getWorldQuaternion(pq141); hero.getWorldQuaternion(hq141);
      const tilt142=new THREE.Quaternion().setFromEuler(new THREE.Euler(wild104.beast?0:0.55,0,0));
      hero.userData.gun117.quaternion.copy(pq141.invert().multiply(hq141).multiply(tilt142)); } // v142閒置槍口垂低貼身，戰鬥先平舉
    if(hero.userData.coat126)hero.userData.coat126.scale.y=1+Math.sin(now/520)*0.025;
    if(hero.userData.head112)hero.userData.head112.position.y=1.86+Math.sin(now/520)*0.025;
    const inCombat149=!!(wild104.beast&&wild104.beastMesh&&wild104.beastHp>0);
    helpers.forEach((g,i)=>{
      const side=i%2?-1:1, rank=Math.floor(i/2);
      // v175助手行主角前面擋，唔跟尾：前方扇形，戰鬥向獸方向排
      let fx175=Math.sin(hero.rotation.y), fz175=Math.cos(hero.rotation.y);
      if(inCombat149){ const dx175=wild104.beastMesh.position.x-hero.position.x, dz175=wild104.beastMesh.position.z-hero.position.z, d175=Math.hypot(dx175,dz175)||1; fx175=dx175/d175; fz175=dz175/d175; }
      const px175=fz175, pz175=-fx175;
      const tx=hero.position.x+fx175*(2.4+rank*0.8)+px175*side*(1.25+rank*0.55);
      const tz=hero.position.z+fz175*(2.4+rank*0.8)+pz175*side*(1.25+rank*0.55);
      const dx=tx-g.position.x, dz=tz-g.position.z, dist=Math.hypot(dx,dz);
      g.position.x+=dx*0.07; g.position.z+=dz*0.07;
      g.position.y=h146(g.position.x,g.position.z);
      if(inCombat149){
        const bm=wild104.beastMesh;
        g.rotation.y=Math.atan2(bm.position.x-g.position.x,bm.position.z-g.position.z);
      } else {
        g.rotation.y=dist>0.25?Math.atan2(dx,dz):hero.rotation.y;
      }
      animateHelper3D149(g,now,dist>0.22,inCombat149);
    });
    if(now-(wild104.hudTick126||0)>=300){ wild104.hudTick126=now; wildHud104();
      if(Date.now()>=(wild104.nextChat134||0)&&!maybeChat134("ambient")) wild104.nextChat134=Date.now()+5000; } // 線索方向/步數即時更新:之前只跟補給10秒tick,行8秒HUD仲係舊方向,玩家照行 overshoot 步數不減反增
    if(Date.now()-(wild104.supplyTick123||0)>=SUPPLY123.stayMs){ wild104.supplyTick123=Date.now();
      st.wild104.supply=supplySpend123(st.wild104.supply,1); save94(); wildHud104(); } // v123野外停留每10秒-1,歸零唔即踢走
    if(!wild104.beast){ const nearPt=wild104.points.find(p=>!p.done&&p.mesh.visible&&Math.hypot(p.x-hero.position.x,p.z-hero.position.z)<2.4);
      if(nearPt && Date.now()-(wild104.lastGather107||0)>1200){ wild104.lastGather107=Date.now(); nearPt.done=true; refreshQuestPoints123(); wildGather104(nearPt.kind); } }
    for(const r of (wild104.roam108||[])){ if(!r.mesh||r.mesh===wild104.beastMesh) continue;
      if(r.homeX===undefined){ r.homeX=r.x; r.homeZ=r.z; r.tx=r.x; r.tz=r.z; r.waitUntil=0; r.lastAng=Math.random()*Math.PI*2; r.moveSpd=1.6+Math.random()*1.1; }
      const rd=Math.hypot(hero.position.x-r.x,hero.position.z-r.z);
      const safe109=Date.now()<(wild104.huntSafeUntil109||0);
      const chasing156=!wild104.beast && !safe109 && questStage123()===3 && rd<HUNT109.noticeR && rd>0.01;
      let moveVx=0, moveVz=0;
      if(chasing156){
        const ox=r.x, oz=r.z;
        const s137=chaseStep137(r,hero.position,dt); r.x=s137.x; r.z=s137.z; // v141還原v137追速2.6
        moveVx=r.x-ox; moveVz=r.z-oz;
      } else {
        const wdx=r.tx-r.x, wdz=r.tz-r.z, wd=Math.hypot(wdx,wdz);
        if(wd<0.8){
          if(!r.waitUntil) r.waitUntil=now+700+Math.random()*1600;
          if(now>=r.waitUntil){
            r.waitUntil=0;
            // 360度揀新巡邏點，避開純左右橫行（確保同上次方向角差明顯，兼夾有前後斜行）
            let ang=Math.random()*Math.PI*2;
            for(let t=0;t<4;t++){
              const cand=Math.random()*Math.PI*2;
              const diff=Math.abs(Math.atan2(Math.sin(cand-r.lastAng),Math.cos(cand-r.lastAng)));
              if(diff>0.75){ ang=cand; break; }
            }
            r.lastAng=ang;
            const dist=4.5+Math.random()*7.5;
            const minZ=n.terrain==="sea"?6.8:-36, maxZ=n.terrain==="sea"?34:-6;
            r.tx=Math.max(-26,Math.min(26,r.homeX+Math.cos(ang)*dist));
            r.tz=Math.max(minZ,Math.min(maxZ,r.homeZ+Math.sin(ang)*dist));
          }
        } else {
          const step=Math.min(wd,r.moveSpd*dt);
          moveVx=wdx/wd*step; moveVz=wdz/wd*step;
          r.x+=moveVx; r.z+=moveVz;
        }
      }
      if(rd<3.8&&rd>0.01){ r.x=hero.position.x+(r.x-hero.position.x)/rd*3.8; r.z=hero.position.z+(r.z-hero.position.z)/rd*3.8; }
      const moving156=Math.hypot(moveVx,moveVz)>0.002;
      r.mesh.position.set(r.x,h146(r.x,r.z)+(r.mesh.userData.ctl83?0:(moving156?Math.abs(Math.sin(now/240+r.phase))*0.15:0)),r.z);
      animateBeast112(r.mesh,now,r.phase,moving156);
      if(r.mesh.userData.ctl83){ r.mesh.userData.ctl83.play(chasing156?"run":moving156?"walk":"idle"); r.mesh.userData.ctl83.update(dt); }
      if(chasing156){ r.mesh.lookAt(hero.position.x,r.mesh.position.y,hero.position.z); }
      else if(moving156){ const wantY=Math.atan2(moveVx,moveVz); r.mesh.rotation.y+=Math.atan2(Math.sin(wantY-r.mesh.rotation.y),Math.cos(wantY-r.mesh.rotation.y))*Math.min(1,dt*6); }
      if(!wild104.beast && !safe109 && questStage123()===3 && rd<HUNT109.triggerR && frameCheck132(r.mesh,camera)){ const b={kind:r.kind,...BEASTS101[r.kind]};
        wild104.beast=b; wild104.beastHp=wild104.beastMax=b.hp+Math.floor((st.advLv101-1)*4)+n.tier*2;
        wild104.beastMesh=r.mesh; wild104.lastBite=Date.now()+2500;
        wild104.roam108=wild104.roam108.filter(x=>x!==r);
        clearChat134();
        wild104.msg=`⚠️${b.label}追住你，開槍射佢或者跑甩！`; wildHud104(); } }
    // Auto-stage/spawn guardian beast on stage 3 so player NEVER waits forever
    if(questStage123()===3 && !wild104.beast && !wild104.returning116 && Date.now()-(wild104.stage3EnterAt150||0)>1500){
      wild104.stage3EnterAt150=Date.now()+999999;
      stageGuardian137();
    }
    // Bonus wandering recruitable NPC interaction
    if(wild104.bonusMystery150 && !wild104.beast){
      const bmo=wild104.bonusMystery150, bm=bmo.mesh;
      if(bmo.homeX===undefined){ bmo.homeX=bm.position.x; bmo.homeZ=bm.position.z; bmo.tx=bmo.homeX; bmo.tz=bmo.homeZ; bmo.waitUntil=0; }
      const bdx=bmo.tx-bm.position.x, bdz=bmo.tz-bm.position.z, bd=Math.hypot(bdx,bdz);
      if(bd<0.6){ if(!bmo.waitUntil) bmo.waitUntil=now+1200+Math.random()*1800;
        if(now>=bmo.waitUntil){ bmo.waitUntil=0; const a=Math.random()*Math.PI*2, d=2+Math.random()*4;
          bmo.tx=bmo.homeX+Math.cos(a)*d; bmo.tz=Math.min(-5.5,bmo.homeZ+Math.sin(a)*d); } }
      else { const stp=Math.min(bd,0.95*dt); bm.position.x+=bdx/bd*stp; bm.position.z+=bdz/bd*stp; }
      bm.position.y=h146(bm.position.x,bm.position.z);
      const md=Math.hypot(hero.position.x-bm.position.x,hero.position.z-bm.position.z);
      bm.lookAt(hero.position.x,bm.position.y,hero.position.z);
      if(md<9.5 && (frameCheck132(bm,camera) || md<5.5)){
        wild104.person132=person132(n.terrain,st.helpers101.map(h=>h.name));
        wild104.beast={kind:"mystery",label:"🥷"+wild104.person132.who,hp:36,xp:18,dmg:4};
        wild104.beastHp=wild104.beastMax=36; wild104.beastMesh=bm; wild104.bonusMystery150=null;
        wild104.lastBite=Date.now()+3500;
        clearChat134();
        setNpc133(`🥷${wild104.person132.who}：「帶埋我一齊打大佬啦！」（射到殘血俘虜，或請食招攬）`,"story");
        wild104.msg=wild104.person132.who+"現身！可俘虜或招攬做幫手"; wildHud104();
      }
    }
    if(wild104.mystery108 && !wild104.beast){ const mmo=wild104.mystery108, mm=mmo.mesh;
      if(mmo.homeX===undefined){ mmo.homeX=mm.position.x; mmo.homeZ=mm.position.z; mmo.tx=mmo.homeX; mmo.tz=mmo.homeZ; mmo.waitUntil=0; }
      const mdx=mmo.tx-mm.position.x, mdz=mmo.tz-mm.position.z, mdd=Math.hypot(mdx,mdz);
      if(mdd<0.6){ if(!mmo.waitUntil) mmo.waitUntil=now+1200+Math.random()*1800;
        if(now>=mmo.waitUntil){ mmo.waitUntil=0; const a=Math.random()*Math.PI*2, d=2+Math.random()*4.5;
          mmo.tx=mmo.homeX+Math.cos(a)*d; mmo.tz=Math.min(-5.5,mmo.homeZ+Math.sin(a)*d); } }
      else { const stp=Math.min(mdd,1.0*dt); mm.position.x+=mdx/mdd*stp; mm.position.z+=mdz/mdd*stp; }
      mm.position.y=h146(mm.position.x,mm.position.z);
      const md=Math.hypot(hero.position.x-mm.position.x,hero.position.z-mm.position.z);
      mm.lookAt(hero.position.x,mm.position.y,hero.position.z);
      if(md<9.5 && (frameCheck132(mm,camera) || md<5.5)){
        if(!wild104.person132) wild104.person132=person132(n.terrain,st.helpers101.map(h=>h.name));
        wild104.beast={kind:"mystery",label:"🥷"+wild104.person132.who,hp:36,xp:15,dmg:4};
        wild104.beastHp=wild104.beastMax=36; wild104.beastMesh=mm; wild104.mystery108=null;
        wild104.lastBite=Date.now()+3200;
        clearChat134();
        setNpc133(mysteryLine117()); wild104.msg=wild104.person132.who+"入鏡出現，射到殘血俘虜認主，或者請食招攬做幫手"; wildHud104(); } }
    // Shockwave ring telegraph animation & resolution
    if(wild104.shock150){
      const sw=wild104.shock150;
      const u=Math.min(1,(Date.now()-sw.startAt)/sw.durMs);
      sw.inner.scale.setScalar(0.5+u*(sw.radius*2-0.5));
      sw.mat.opacity=0.35+Math.sin(u*Math.PI*6)*0.18;
      if(u>=1){
        const sd=Math.hypot(hero.position.x-sw.x,hero.position.z-sw.z);
        if(sd<=sw.radius){
          adv.hp=Math.max(1,adv.hp-sw.dmg); st.advHp101=Math.round(adv.hp); save94();
          heroPose117("hurt",320); window.AenoMiniFX?.hurtFlash();
          wildFloatText149(wrap,camera,hero.position.clone().add(new THREE.Vector3(0,2.2,0)),`震盪波 -${sw.dmg}`,"#ff5566");
          wild104.msg=`💥中咗震盪波 -${sw.dmg}血！`;
          if(woundReturn101(adv.hp,100)){
            clearShockwave150();
            recoverMem115=null; st.recoverUntil101=0; st.recoverStart115=0; st.recoverFrom115=0; advRecoverBegin115();
            wild104.msg="🩹跌到10%血自動回城，要100%復原"; wildClearBeast105(); wildHud104(); wildReturn104(); return;
          }
        } else {
          wildFloatText149(wrap,camera,hero.position.clone().add(new THREE.Vector3(0,2.2,0)),`✨閃避成功！`,"#7effc6");
        }
        clearShockwave150(); wildHud104();
      }
    }
    if(wild104.beast && wild104.beastMesh){ const bm=wild104.beastMesh;
      if(L<=0.08) hero.rotation.y=Math.atan2(bm.position.x-hero.position.x,bm.position.z-hero.position.z);
      const bdx=hero.position.x-bm.position.x, bdz=hero.position.z-bm.position.z, bd=Math.hypot(bdx,bdz);
      const leash151=Math.max(20,curGunRange151()+5);
      if(bd>leash151){ const isPerson123=wild104.beast.kind==="mystery"; const wasKing134=!!wild104.beast.king134; const drop=isPerson123?0:fleeDrop102(st.advCarry101); st.advCarry101-=drop; save94();
        wildClearBeast105(); questAdvanceLive123(isPerson123?"personRelease":"beastEscape",wasKing134?"🏃跑甩大佬，未算過關，可再挑戰！":drop?`🏃跑甩咗，跌負重${drop}，劇情照推進`:"🏃跑甩咗，劇情照推進"); }
      else { const tx117=hero.position.x-(wild104.beast.king134?4.2:2.0),tz117=hero.position.z-(wild104.beast.king134?1.8:3.4),td117=Math.hypot(tx117-bm.position.x,tz117-bm.position.z);
        if(wild104.beast.king134){ bm.position.x+=(tx117-bm.position.x)*0.12; bm.position.z+=(tz117-bm.position.z)*0.12; } else if(td117>0.35){ const speed134=wild104.beast.enraged134?3.6:2.8; bm.position.x+=(tx117-bm.position.x)/td117*speed134*dt; bm.position.z+=(tz117-bm.position.z)/td117*speed134*dt; } // v117戰鬥獸企主角左前方鏡頭內,唔俾主角身體遮住睇唔到
      bm.position.y=h146(bm.position.x,bm.position.z)+(bm.userData.ctl83?0:Math.abs(Math.sin(now/260+0))*0.15); bm.lookAt(hero.position.x,bm.position.y,hero.position.z); animateBeast112(bm,now,0,bd>2.4);
        if(bm.userData.ctl83){ bm.userData.ctl83.play(bd>2.4?"run":"idle"); bm.userData.ctl83.update(dt); }
      // Periodic Boss shockwave attacks
      if((wild104.beast.bossType150==="boss"||wild104.beast.king134) && !wild104.shock150 && Date.now()>=(wild104.beast.nextShock150||9e15)){
        wild104.beast.nextShock150=Date.now()+(wild104.beast.phase150===3?8000:10500);
        triggerShockwave150(bm.position, wild104.beast.phase150===3?6.4:5.6, wild104.beast.shockwaveDmg150||8);
      }
      if(Date.now()>=wild104.lastBite && bd<(wild104.beast.king134?6.0:5.4) && frameCheck132(bm,camera)){ wild104.lastBite=Date.now()+(wild104.beast.biteMs150||(wild104.beast.king134?(wild104.beast.enraged134?2400:3200):HUNT109.biteMs));
        const heal=helperBonus101(st.helpers101).heal;
        const netDmg=Math.max(1,wild104.beast.dmg-heal);
        adv.hp=Math.max(1,adv.hp-netDmg); st.advHp101=Math.round(adv.hp); save94();
        if(woundReturn101(adv.hp,100)){ const healers=st.helpers101.filter(h=>h.kind==="healer").length;
          recoverMem115=null; st.recoverUntil101=0; st.recoverStart115=0; st.recoverFrom115=0; advRecoverBegin115();
          wild104.msg="🩹跌到10%血自動回城，要100%復原"; wildClearBeast105(); wildHud104(); wildReturn104(); return; }
        heroPose117("hurt",260); window.AenoMiniFX?.hurtFlash(); wild104.msg=`${wild104.beast.label}咬你-${netDmg}血${heal?`（藥師減傷-${heal}）`:""}，開槍還擊！`; wildHud104(); }
      // v149 幫手自動瞄準射擊 + 藥師主動治療光環
      const nowMs149=Date.now();
      for(let hi=0;hi<helpers.length;hi++){
        if(!wild104.beast||!wild104.beastMesh||wild104.beastHp<=0) break;
        const hg=helpers[hi], hu=hg.userData, hData=hu.helperData149||st.helpers101[hi];
        if(!hData) continue;
        const hk=HELPER_KINDS101.find(x=>x.kind===hData.kind)||HELPER_KINDS101[0];
        const lvMul=1+Math.min(1,(Math.max(1,hData.lv||1)-1)*0.15);
        if(hData.kind==="healer"&&adv.hp<100&&nowMs149>=(hu.nextHeal149||0)){
          hu.nextHeal149=nowMs149+4000;
          const hAmt=Math.max(2,Math.round((hk.heal||3)*lvMul));
          adv.hp=Math.min(100,adv.hp+hAmt); st.advHp101=Math.round(adv.hp); save94();
          healPulse149(scene,hero.position);
          const hpPos=hero.position.clone(); hpPos.y+=2.3;
          wildFloatText149(wrap,camera,hpPos,`+${hAmt} 治療`,"#6bffc6");
          wildHud104();
        }
        if(nowMs149>=(hu.nextFire149||0)&&bd<Math.max(18,curGunRange151()+2)){
          const isMystery149=wild104.beast.kind==="mystery";
          const floorHp=isMystery149?Math.ceil(wild104.beastMax*0.38):0;
          if(isMystery149&&wild104.beastHp<=floorHp) continue;
          hu.nextFire149=nowMs149+hu.fireMs+Math.round(Math.random()*380);
          hu.recoilUntil149=nowMs149+180;
          flashGun134(hu.gun117);
          const fromP=hu.gun117?.userData?.muzzle134
            ? hu.gun117.userData.muzzle134.getWorldPosition(new THREE.Vector3())
            : hg.position.clone().add(new THREE.Vector3(0,1.2,0));
          const toP=bm.position.clone(); toP.y+=1.15;
          helperBeam149(scene,fromP,toP,hu.tracerColor);
          let hDmg=Math.max(1,Math.round((hk.shoot*1.15)*lvMul));
          if(isMystery149){
            hDmg=Math.min(hDmg,wild104.beastHp-floorHp);
            wild104.beastHp=Math.max(floorHp,wild104.beastHp-hDmg);
          } else {
            wild104.beastHp=Math.max(0,wild104.beastHp-hDmg);
          }
          if(hDmg>0){
            const popP=bm.position.clone(); popP.x+=(Math.random()-0.5)*0.9; popP.y+=1.9+Math.random()*0.4;
            wildFloatText149(wrap,camera,popP,`-${hDmg}`,"#"+new THREE.Color(hu.tracerColor).getHexString());
            if(resolveWildHit149(hDmg,hData.name||"幫手")) break;
          }
        }
      } } }
    if(wild104.beast?.king134){ camera.position.set(hero.position.x-1.6,hero.position.y+8.5,hero.position.z+15); camera.lookAt(hero.position.x-1.6,hero.position.y+1.2,hero.position.z-8); } // v161獸王戰鏡頭再拉遠
    else { camera.position.set(hero.position.x,hero.position.y+6.2,hero.position.z+12.5); camera.lookAt(hero.position.x,hero.position.y+1.2,hero.position.z-10); } // v161狩獵鏡頭拉遠睇更大地圖
    fadeTrees144(); // v144鏡頭定好先判邊棵樹遮主角
    for(let i=0;i<swayProps137.length;i++){
      const sp=swayProps137[i];
      sp.obj.rotation.z=sp.obj.userData.bRz137+Math.sin(t137*1.35+sp.phase)*sp.amp;
      sp.obj.rotation.x=sp.obj.userData.bRx137+Math.cos(t137*1.02+sp.phase*1.3)*sp.amp*0.52;
    }
    if(sun.castShadow){
      sun.target.position.set(hero.position.x,0,hero.position.z-4);
      sun.position.set(hero.position.x+SUN_DIR.x*34,SUN_DIR.y*34+8,hero.position.z-4+SUN_DIR.z*34);
    }
    (wild104.waves113||[]).forEach((w,i)=>{w.position.x+=Math.sin(now/900+i)*0.008; w.scale.setScalar(1+Math.sin(now/700+i*1.3)*0.08);});
    { const aura159=wild104.beastMesh?.getObjectByName?.("kingAura159"), ag159=wild104.beastMesh?.getObjectByName?.("kingAuraGlow159");
      const on159=window.AenoMiniFX?.tier()!=="off";
      if(aura159){ aura159.visible=on159; const p159=1.25+Math.sin(now/240)*.2; aura159.scale.set(p159,p159,1); aura159.material.opacity=.55+Math.sin(now/240)*.25; }
      if(ag159){ ag159.visible=on159; ag159.material.opacity=.38+Math.sin(now/300)*.16; } }
    renderer.render(scene,camera); };
  const loop=now=>{ if(!wild104.open) return; wild104.raf=requestAnimationFrame(loop);
    if(wild104.frozen148){ last=now; return; }
    try{ loopBody148(now); wild104.err148=0; }
    catch(e){ wild104.err148=(wild104.err148||0)+1; console.warn("[aeno] wild loop error",e);
      if(wild104.err148>=30){ wild104.frozen148=true; wildFreeze148(wrap); } } };
  wild104.raf=requestAnimationFrame(loop);
  for(const r of roam108){ const keep=wild104.beastMesh; r.mesh=wildBeastMesh104(r.kind,r); /*v115比例喺wildBeastMesh104按種類定*/ wild104.beastMesh=keep; }
  // v123特別人物唔再隨機55%:守護獸章完成後保證出現(refreshQuestPoints123)
  const npc117=DEST125[n.terrain]?destLine125(n.terrain):storyLine117("terrain:"+n.terrain,STORY117.terrain[n.terrain]); // v125四目的地駐守人物對白,其他地形沿用v117
  const hint117={traveler:"🩹前面有人求救",merchant:"🧳商人駝隊經過",bandit:"🥷強盜腳印未乾",chest:"🎁晶石旁有半埋寶箱",ruin:"🏛️古遺跡石門半開",none:"🌿獸群喺前面飲水"}[n.eventKind]||"🌿獸群喺前面";
  wild104.lastChat134=Date.now();
  wild104.nextChat134=Date.now()+CHAT134.firstAmbientMs;
  setNpc133(npc117);
  beastKingStory134();
  wild104.msg=(wild104.deliverMsg110||"")+hint117+`｜完整劇情：線索→3資源→守護獸→特別人物→寶藏，補給100份約16分鐘`;
  wild104.deliverMsg110=""; wildHud104();
  window.__aenoWild104=()=>({open:wild104.open,node:wild104.node?.id||null,terrain:wild104.node?.terrain||null,
    tier:wild104.node?.tier||0,quest123:wild104.quest123?{stage:wild104.quest123.stage,res:wild104.quest123.res}:null,supply123:wildSupplyNow104().n,carry:st.advCarry101,pending110:st.pendingCarry110,beast:wild104.beast?.kind||null,king134:!!wild104.beast?.king134,beastHp:wild104.beastHp,beastMax:wild104.beastMax,npc133:wild104.npc133,beastKing134:{...st.beastKing134},beastInFrame132:wild104.beastMesh?frameCheck132(wild104.beastMesh,wild104.camera):false,person132:wild104.person132?.name||null,helpers132:st.helpers101.map(h=>h.name),points:wild104.points.filter(p=>!p.done).length,roam:(wild104.roam108||[]).length,mystery:!!wild104.mystery108,hp:Math.round(adv.hp),safeMs:Math.max(0,(wild104.huntSafeUntil109||0)-Date.now()),hero:wild104.hero?[+wild104.hero.position.x.toFixed(1),+wild104.hero.position.z.toFixed(1)]:null,nearestRoam:(wild104.hero&&(wild104.roam108||[]).length)?+Math.min(...wild104.roam108.map(r=>Math.hypot(r.x-wild104.hero.position.x,r.z-wild104.hero.position.z))).toFixed(1):null,soft139:isSoftwareGl141(),hudH139:document.getElementById("wildHud104")?.offsetHeight||0,env141:wild104.node?.terrain||null,gun141:wild104.hero?.userData?.gunOnHand141||false});
}

let tab94 = "defense"; // v98分頁一頁一功能,面板≤1/4屏
let byokAskBusy103 = false; // v103 Ask進行中防重撳/切供應商重複計費
const BYOK_KEY98 = "aeno_byok98"; // 玩家自己金鑰只存本機獨立key,唔入st/匯出/同步/log
const BYOK_PRESETS98 = { // v100 Peter:供應商加齊大廠+中國,模型自動對應可揀;endpoint鎖官方hostname
  google:{label:"Google Gemini",endpoint:"https://generativelanguage.googleapis.com/v1beta/openai/chat/completions",models:["gemini-2.0-flash","gemini-2.5-flash","gemini-2.5-pro"]},
  openai:{label:"OpenAI",endpoint:"https://api.openai.com/v1/chat/completions",models:["gpt-4o-mini","gpt-4o","gpt-4.1-mini","gpt-4.1"]},
  anthropic:{label:"Anthropic Claude",endpoint:"https://api.anthropic.com/v1/messages",models:["claude-haiku-4-5","claude-sonnet-4-5","claude-opus-4-5"],native:"anthropic"},
  xai:{label:"xAI Grok",endpoint:"https://api.x.ai/v1/chat/completions",models:["grok-4.3","grok-4","grok-3-mini"]},
  deepseek:{label:"DeepSeek 深度求索",endpoint:"https://api.deepseek.com/chat/completions",models:["deepseek-chat","deepseek-reasoner"]},
  "qwen-cn":{label:"阿里通義千問 Qwen（中國北京）",endpoint:"https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions",models:["qwen-plus","qwen-max","qwen-turbo","qwen3-plus"]},
  "qwen-intl":{label:"阿里 Qwen（國際新加坡）",endpoint:"https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions",models:["qwen-plus","qwen-max","qwen-turbo","qwen3-plus"]},
  "kimi-cn":{label:"月之暗面 Kimi（中國）",endpoint:"https://api.moonshot.cn/v1/chat/completions",models:["kimi-k2.6","kimi-k2.7-code","moonshot-v1-8k"]},
  "kimi-intl":{label:"Moonshot Kimi（國際）",endpoint:"https://api.moonshot.ai/v1/chat/completions",models:["kimi-k2.6","kimi-k2.7-code","moonshot-v1-8k"]},
  glm:{label:"智譜 GLM",endpoint:"https://open.bigmodel.cn/api/paas/v4/chat/completions",models:["glm-4.7-flash","glm-4.7","glm-4.5-air"],extra:{thinking:{type:"disabled"}}},
  "minimax-cn":{label:"MiniMax（中國）",endpoint:"https://api.minimaxi.com/v1/chat/completions",models:["MiniMax-M3","MiniMax-M4","MiniMax-M3.1-Flash"]},
  "minimax-intl":{label:"MiniMax（國際）",endpoint:"https://api.minimax.io/v1/chat/completions",models:["MiniMax-M3","MiniMax-M4","MiniMax-M3.1-Flash"]},
  custom:{label:"自訂(OpenAI相容)",endpoint:"",models:[]}};
const esc100 = v => String(v??"").replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function byokUrlOk100(provider, endpoint){ let u; try{ u=new URL(endpoint); }catch{ return false; }
  if(u.username||u.password) return false;
  const pr=BYOK_PRESETS98[provider];
  if(provider!=="custom"&&pr) return u.protocol==="https:"&&u.hostname===new URL(pr.endpoint).hostname;
  return u.protocol==="https:"||(u.protocol==="http:"&&(u.hostname==="localhost"||u.hostname==="127.0.0.1")); }
const loadByok98 = () => { try { const raw=JSON.parse(localStorage.getItem(BYOK_KEY98))||null; if(!raw||typeof raw!=="object") return null;
  if(raw.key&&!raw.keys){ // 舊單一key遷移:只准provider+hostname吻合先入嗰槽,其餘唔複製
    const pr=BYOK_PRESETS98[raw.provider];
    raw.keys=(pr&&raw.provider!=="custom"&&byokUrlOk100(raw.provider,raw.endpoint||""))?{[raw.provider]:raw.key}:{};
    delete raw.key; try{localStorage.setItem(BYOK_KEY98,JSON.stringify(raw));}catch{} }
  if(!raw.keys||typeof raw.keys!=="object") raw.keys={};
  if(!raw.models||typeof raw.models!=="object") raw.models={}; // v103 model逐供應商分開存
  if(raw.model&&BYOK_PRESETS98[raw.provider]&&!raw.models[raw.provider]) raw.models[raw.provider]=raw.model; // 舊單一model只遷入當時供應商槽
  if(!raw.endpoints||typeof raw.endpoints!=="object") raw.endpoints={};
  if(raw.provider==="custom"&&raw.endpoint&&!raw.endpoints.custom) raw.endpoints.custom=raw.endpoint;
  return raw; } catch { return null; } };
const byokCur100 = () => { const b=loadByok98(); if(!b) return null;
  const provider=BYOK_PRESETS98[b.provider]?b.provider:"google", pr=BYOK_PRESETS98[provider];
  return { provider, endpoint:provider==="custom"?(b.endpoints?.custom||b.endpoint||""):pr.endpoint,
    model:(b.models&&b.models[provider])||(pr.models&&pr.models[0])||"", key:b.keys[provider]||"", keys:b.keys, models:b.models||{} }; };
const matLine98 = () => `材料 ${st.materials}（今日四來源共用池已賺 ${st.eco.earnedToday}/${ECO.dailyMaterialCap}${st.eco.earnedToday>=ECO.dailyMaterialCap?" ⚠️今日已撞頂，明日再賺":""}${st.pendingCarry110>0?` · 🏠倉庫待交${st.pendingCarry110}/${WAREHOUSE_CAP110}明日自動入池`:""}）· 城防勝 ${st.wins} · 下一波 ${st.wave}`;
function gemStatus94() {
  if (!st.ore) return { hasOre: false, socketed: false, orePower: 0, socketMul: 1 };
  const p = Math.min(100, Math.max(0, decodeGenome("ore", st.ore).power || 0));
  const mul = st.socketed ? socketBonus(p) : 1;
  return { hasOre: true, socketed: !!st.socketed, orePower: p, socketMul: +mul.toFixed(4) };
}
function oreInfo() {
  if (!st.ore) return "未有精石，去城外山礦冒險採集";
  const g = gemStatus94();
  return `精石 ${st.ore.bits}位 DNA 第${st.gen}代 power ${g.orePower}/100 鑲嵌倍率×${socketBonus(g.orePower).toFixed(2)}${g.socketed ? "（已鑲武器·城防＋射擊場傷害生效）" : "（未鑲武器）"}`;
}
function render(msg = "") {
  for(const id119 of ["tutorial47","offline47"]){ const el119=document.getElementById(id119);
    if(el119) el119.style.display="none"; } // v119教學/離線彈窗唔准遮住面板拖拉手柄同掣
  if(!panel.dataset.h119){ let saved119=0; try{saved119=+localStorage.getItem("aeno_sheet_h_panel94")||0;}catch{}
    const h119=Math.max(innerHeight*0.18,Math.min(innerHeight*0.92,saved119||innerHeight*0.25));
    panel.style.height=panel.style.maxHeight=h119+"px"; panel.dataset.h119="1"; } // v119預設1/4屏,拖拉高度記住,render唔再重置拉唔郁
  preGrant98(); if(adv.phase==="idle"&&!wild104.open) autoDeliver110("panel111"); else flushPending110(); const w = curWave; // v111開面板即自動卸背包入倉庫/入池,唔使撳狩獵
  const byok = byokCur100();
  panel.innerHTML = `<div id="panelDrag119" role="slider" aria-label="拖拉面板高度" style="position:sticky;top:-10px;z-index:3;background:rgba(10,16,36,.98);text-align:center;padding:6px 0 2px;cursor:ns-resize;touch-action:none;user-select:none"><span style="display:inline-block;width:64px;height:6px;border-radius:999px;background:#ffd76a"></span><small style="display:block;color:#9fb4d8;font-size:11px">上下拖拉長／拉短 · 雙擊切換</small></div><div class="tabs94"><b>🛡️城防</b> ${[["defense","城防"],["adv","🧭冒險採集"],["dna","💎晶石·煉石室"],["ai","🔑AI API密鑰"]].map(([id,label])=>`<button data-tab94="${id}" class="${tab94===id?"on94":""}">${label}</button>`).join("")}<button id="x94">關閉</button>
  <div id="matLine94">${matLine98()}</div></div>${msg ? `<div style="color:#ffd166">${msg}</div>` : ""}
  ${tab94==="defense" ? `<h3>城防（4方位，CP ${cpUsed()}/${CP_MAX}，剩${CP_MAX-cpUsed()}）</h3>` : ""}
  ${tab94!=="defense" ? "" : w ? w.dirs.map(d => `<span class="dir">${DIRS[d.dir]}<div style="font-size:20px;line-height:1.3">${beastRow(d)}</div>威脅${d.threat} 陸${d.ground} 攻城${d.siege} 飛行${d.flyer} 治療${d.healer}<br>
    <button data-ord="deploy" data-dir="${d.dir}" ${cpUsed()+2>CP_MAX?"disabled":""}>派守軍(2CP)</button><button data-ord="focus" data-dir="${d.dir}" ${cpUsed()+1>CP_MAX?"disabled":""}>集火(1CP)</button></span>`).join("")
    + `<div>已下命令 ${orders.length} 條（CP ${cpUsed()}/${CP_MAX}） <button id="clear94">清除命令</button><button id="builtin94">內置指揮官建議</button><button id="fight94">⚔️開打結算</button></div>`
    : `<button id="wave94">備戰：睇預警</button>`}
  ${tab94==="adv" ? `<h3>🧭城外冒險採集 Lv.${st.advLv101} 經驗${st.advXp101}/${xpNeed101(st.advLv101)} 🎒${st.advCarry101}/${CARRY_CAP101}</h3>
  <button id="wildHunt108" style="background:#a83a12;font-size:19px;font-weight:900">🏹出城狩獵·💎晶石（揀目的地）</button><button id="goDna113" style="background:#5b3a8c;font-size:17px;font-weight:800">💎晶石／煉石室</button><div>🧭近郊揀目的地做指南針，跟住用左下搖桿帶主角自己行出城到處去，行到發光點自動採集，獸會追住主角（可開槍或跑甩），負重滿行返城自動交貨；喺城撳狩獵/遠征亦會先自動交貨先入場，今日池滿就卸入倉庫待交明日自動入池，唔會卡住入口。唔自動行、唔撳數字採集。</div>
  ${DESTS101.map(d=>`<button data-adv101="${d.id}">${d.label} 採${d.res}${d.ore?" 💎精石":""}</button>`).join("")}
  <div>🏠近郊（Tier0，行路去）：上面4個</div>${wildMapHtml104()}
  <div>🤝幫手（${st.helpers101.length}/${HELPER_CAP101}）：${st.helpers101.length?st.helpers101.map(h=>{const k=HELPER_KINDS101.find(x=>x.kind===h.kind);return `${k?k.label:""}${h.name}Lv.${h.lv}`;}).join("、"):"未有，城外遇神秘人物俘虜/招攬認主"}<br>🎒獵物獎勵：${st.prey101.length?st.prey101.join("、"):"未有"}${adv.hp<100?`<br>🩹受傷血${Math.round(adv.hp)}/100，要100%復原先再出城`:""}</div>
  <div style="opacity:.75">獸：${[...new Set(DESTS101.flatMap(d=>d.beastKinds))].map(k=>BEASTS101[k].label+"經驗"+BEASTS101[k].xp).join("、")}；材料入共用每日120池，唔兌換AENO。</div>
  ` : ""}
  ${tab94==="dna" ? `<h3>🏯主城煉石室 · DNA精石</h3><div>${oreInfo()}</div>
  <div>礦石：${ORE_GRADES101.map(g=>`${g.label}×${st.ores101[g.id]||0}`).join(" ")}</div>
  <div>${ORE_GRADES101.filter(g=>g.refineTo).map(g=>`<button data-refine101="${g.id}" ${(st.ores101[g.id]||0)>=g.need?"":"disabled"}>🔥煉${g.label}×${g.need}→${ORE_GRADES101.find(x=>x.id===g.refineTo).label}（成功${Math.round(g.chance*100)}%${st.helpers101.some(h=>h.kind==="miner")?"+礦工幫手":""}，失敗退1粒）</button>`).join("")}</div>
  <div style="margin:6px 0">${(()=>{ const lv=Math.max(0,Math.floor(st.wild104?.gunRangeLv)||0), rng=gunRangeForLv151(lv), c=lv<GUN_RANGE_MAX_LV151?GUN_RANGE_COSTS151[lv]:null, cl=c?(ORE_GRADES101.find(x=>x.id===c.grade)?.label||c.grade):"", ok=c&&(st.ores101[c.grade]||0)>=c.need; return `<button id="upGunRange151" ${ok?"":"disabled"}>🎯晶石加長槍射程 Lv.${lv}/${GUN_RANGE_MAX_LV151}（${rng}步${c?` → ${+(rng+c.add).toFixed(1)}步 · 要${cl}×${c.need}`:" · 已頂級"}）</button>`; })()}</div>
  <button id="mutate94" ${st.ore && Date.now()-(st.lastMutateAt||0)>=MUTATE_CD_MS ? "" : "disabled"}>🧬異變一代（測試：現代2日一次${st.ore&&st.lastMutateAt?`，下次 ${new Date((st.lastMutateAt||0)+MUTATE_CD_MS).toLocaleDateString()}`:""}）</button>
  <button id="mutateOre101" ${st.ore && bestOre101(st.ores101) && Date.now()-(st.lastMutateAt||0)>=MUTATE_CD_MS ? "" : "disabled"}>🧬食礦異變（用最高級礦，翻位更多，power仍封頂）</button>
  <button id="socket94" ${st.ore ? "" : "disabled"}>${st.socketed ? "拆下精石" : "鑲入武器"}</button>
  <div style="opacity:.7">材料唔兌換 AENO；真 AENO 仍 0（安全套最後）。城防存檔同主存檔一齊重置。</div>
  <button id="export94">📋複製城防存檔(匯出備份，唔含AI金鑰)</button>` : ""}
  ${tab94==="ai" ? `<h3>🔑 AI API密鑰（面板1/4屏，向下捲）</h3>
  <label>供應商 <select id="byokProvider98">${Object.entries(BYOK_PRESETS98).map(([id,p])=>`<option value="${id}" ${byok?.provider===id?"selected":""}>${p.label}${loadByok98()?.keys?.[id]?" ✓":""}</option>`).join("")}</select></label><br>
  <label>模型 <select id="byokModelSel100">${(BYOK_PRESETS98[byok?.provider||"google"].models||[]).map(m=>`<option value="${esc100(m)}" ${byok?.model===m?"selected":""}>${esc100(m)}</option>`).join("")}<option value="__custom" ${byok&&!(BYOK_PRESETS98[byok.provider].models||[]).includes(byok.model)?"selected":""}>自訂模型名…</option></select></label>
  <input id="byokModel98" size="24" placeholder="自訂模型名" value="${esc100(byok?.model||"")}" style="display:${byok&&!(BYOK_PRESETS98[byok.provider].models||[]).includes(byok.model)?"inline-block":"none"}"><br>
  <label>AI API密鑰 <input id="byokKey98" type="password" autocomplete="off" placeholder="${byok?.key?"呢家已存 ••••"+esc100(byok.key.slice(-4))+"（遮掩，留空唔改）":"貼上呢家供應商嘅AI API密鑰"}"></label><br>
  <button id="byokSave98">💾儲存AI API密鑰（遮掩·只存本機）</button><button id="byokClear98">🗑️清除全部密鑰</button><br>
  <label>Endpoint <input id="byokEndpoint98" size="38" value="${esc100(byok?.endpoint||BYOK_PRESETS98.google.endpoint)}" ${byok?.provider!=="custom"?"readonly":""}></label>${byok?.provider!=="custom"?"（官方地址鎖定）":"（自訂要https）"}<br>
  <button id="byokAsk98" ${byok?.key&&!byokAskBusy103?"":"disabled"}>${byokAskBusy103?"⏳問緊你嘅AI…唔好重撳":"🤖用我嘅AI俾城防建議"}</button>
  <div style="opacity:.75">揀供應商→模型自動對應（逐家分開記住）→貼密鑰→儲存。每家密鑰分開存、遮掩、只存本機（唔係加密，建議受限密鑰），唔上傳/唔入匯出。地區密鑰唔互通。建議經驗證器先執行，AI改唔到存檔/AENO；直連未逐家實測，連唔到照直講；自訂端點儲存前二次確認網域。</div>` : ""}`;
  startBeastAnim96();
  panel.querySelector("#x94").onclick = () => { panel.style.display = "none"; cancelAnimationFrame(raf96); };
  { const hd=panel.querySelector("#panelDrag119"); let drag119=null; // v119城防面板同其他功能表一樣可拖拉
    const apply119=px=>{ const v=Math.max(innerHeight*0.18,Math.min(innerHeight*0.92,px));
      panel.style.height=panel.style.maxHeight=v+"px"; return v; };
    hd.addEventListener("pointerdown",e=>{ drag119={y:e.clientY,h:panel.getBoundingClientRect().height};
      try{hd.setPointerCapture(e.pointerId);}catch{} e.preventDefault(); });
    hd.addEventListener("pointermove",e=>{ if(drag119) apply119(drag119.h+(drag119.y-e.clientY)); });
    const end119=()=>{ if(!drag119)return; drag119=null;
      try{localStorage.setItem("aeno_sheet_h_panel94",Math.round(panel.getBoundingClientRect().height));}catch{} };
    hd.addEventListener("pointerup",end119); hd.addEventListener("pointercancel",end119);
    hd.addEventListener("dblclick",()=>{ const v=apply119(panel.getBoundingClientRect().height<innerHeight*0.5?innerHeight*0.85:innerHeight*0.25);
      try{localStorage.setItem("aeno_sheet_h_panel94",Math.round(v));}catch{} }); }
  const on = (id, fn) => { const e = panel.querySelector(id); if (e) e.onclick = fn; };
  panel.querySelectorAll("[data-tab94]").forEach(b => b.onclick = () => { tab94 = b.dataset.tab94; render(); }); const gd113=panel.querySelector("#goDna113"); if(gd113)gd113.onclick=()=>{tab94="dna";render();};
  { const prov = panel.querySelector("#byokProvider98");
    if (prov) prov.onchange = () => { if (byokAskBusy103) { prov.value = byokCur100()?.provider||"google"; return; } const pr = BYOK_PRESETS98[prov.value], saved = loadByok98() || {keys:{}};
      panel.querySelector("#byokKey98").value = ""; // 切換即清輸入框,防舊key入錯槽送去另一家
      const slotKey = saved.keys?.[prov.value] || "";
      panel.querySelector("#byokKey98").placeholder = slotKey ? "呢家已存 ••••"+slotKey.slice(-4)+"（遮掩，留空唔改）" : "貼上呢家供應商嘅AI API密鑰";
      const ep = panel.querySelector("#byokEndpoint98");
      ep.value = prov.value==="custom" ? (saved.endpoints?.custom||(saved.provider==="custom"?saved.endpoint||"":"")) : pr.endpoint;
      ep.readOnly = prov.value!=="custom";
      const sel = panel.querySelector("#byokModelSel100"), inp = panel.querySelector("#byokModel98");
      sel.innerHTML = (pr.models||[]).map(m=>`<option value="${esc100(m)}">${esc100(m)}</option>`).join("")+`<option value="__custom">自訂模型名…</option>`;
      const savedModel = saved.models?.[prov.value] || ""; // v103切返嚟用返呢家之前揀嘅model,唔重置第一個
      sel.value = (pr.models||[]).includes(savedModel) ? savedModel : savedModel ? "__custom" : (pr.models||[])[0] || "__custom";
      inp.value = sel.value==="__custom" ? savedModel : sel.value;
      inp.style.display = sel.value==="__custom"?"inline-block":"none";
      panel.querySelector("#byokAsk98").disabled = true; }; // v100切換供應商即停用Ask,儲存後先啟用,防畫面一家實際送另一家計費
    const msel = panel.querySelector("#byokModelSel100");
    if (msel) msel.onchange = () => { const inp = panel.querySelector("#byokModel98");
      if (msel.value==="__custom") { inp.style.display="inline-block"; inp.value=""; inp.focus(); }
      else { inp.style.display="none"; inp.value=msel.value; } }; }
  on("#byokSave98", () => { if (byokAskBusy103) return; const old = loadByok98() || {keys:{}};
    const provider = panel.querySelector("#byokProvider98").value;
    const entered = panel.querySelector("#byokKey98").value.trim();
    const key = entered || old.keys?.[provider] || ""; // 留空只保留同一供應商槽,唔跨家重用
    const endpoint = panel.querySelector("#byokEndpoint98").value.trim();
    const msel = panel.querySelector("#byokModelSel100");
    const model = (msel && msel.value!=="__custom" ? msel.value : panel.querySelector("#byokModel98").value.trim());
    if (!key) return render("未入呢家供應商密鑰，冇儲存");
    if (!model) return render("未揀/未填模型名，冇儲存");
    if (!byokUrlOk100(provider, endpoint))
      return render(provider==="custom"?"Endpoint要https://正式網址（唔好將金鑰送去唔加密/偽裝地址）":"Endpoint唔係呢家官方網域，冇儲存（防密鑰送錯去）");
    if (provider==="custom"){ let host=""; try{host=new URL(endpoint).hostname;}catch{} const oldHost=(()=>{try{return new URL(old.endpoint||"").hostname;}catch{return "";}})();
      if(host!==oldHost && !confirm(`⚠️自訂端點：你嘅AI API密鑰將送去 ${host}，確認係你信任嘅服務先好儲存。唔好貼陌生人俾嘅網址。`)) return render("已取消儲存自訂端點，密鑰冇送出"); }
    if (key.startsWith("sk-ant-") && provider!=="anthropic") return render("呢條似Anthropic密鑰，唔好存入其他供應商槽，冇儲存");
    const keys = {...(old.keys||{}), [provider]:key};
    const models = {...(old.models||{}), [provider]:model}; // v103逐家分存,切換唔互相覆蓋
    const endpoints = {...(old.endpoints||{}), ...(provider==="custom"?{custom:endpoint}:{})};
    try { localStorage.setItem(BYOK_KEY98, JSON.stringify({ provider, endpoint, model, models, endpoints, keys })); }
    catch { return render("儲存失敗：瀏覽器唔俾本機儲存"); }
    btnByok99.textContent = "🔑AI API密鑰✓"; render(BYOK_PRESETS98[provider].label+" 密鑰已存本機（遮掩顯示，唔入存檔匯出）"); });
  on("#byokClear98", () => { if (byokAskBusy103) return; try { localStorage.removeItem(BYOK_KEY98); } catch {} btnByok99.textContent = "🔑AI API密鑰"; render("全部供應商密鑰已清除"); });
  on("#byokAsk98", async () => { if (byokAskBusy103) return; // v103重撳直接擋,唔發第二個計費請求
    const cfg = byokCur100();
    if (!cfg?.key) return render("未存呢家金鑰，用內置指揮官照玩");
    if (!byokUrlOk100(cfg.provider, cfg.endpoint)) return render("Endpoint唔係官方網域，唔送密鑰；內置指揮官照用");
    if (!curWave) { tab94 = "defense"; return render("先喺城防頁撳「備戰：睇預警」，再用AI建議"); }
    byokAskBusy103 = true; render("問緊你嘅AI…（只送城防公開狀態：方位威脅/CP）唔好重撳/切供應商");
    const prompt = `城防公開狀態:${JSON.stringify({ dirs: curWave.dirs.map(d => ({ dir: d.dir, threat: d.threat, ground: d.ground, siege: d.siege, flyer: d.flyer, healer: d.healer })), cpMax: CP_MAX, costs: ORDER_COST })}。只回JSON:{"orders":[{"type":"deploy或focus","dir":0到3,"target":"any或siege或flyer或healer"}]}，總CP唔過${CP_MAX}。`;
    try { const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 30000);
      const pr = BYOK_PRESETS98[cfg.provider];
      const isAnt = pr.native==="anthropic";
      const resp = await fetch(cfg.endpoint, { method: "POST", signal: ctl.signal, redirect:"error", credentials:"omit", referrerPolicy:"no-referrer",
        headers: isAnt ? { "Content-Type":"application/json", "x-api-key":cfg.key, "anthropic-version":"2023-06-01", "anthropic-dangerous-direct-browser-access":"true" }
                       : { "Content-Type": "application/json", "Authorization": "Bearer " + cfg.key },
        body: JSON.stringify(isAnt ? { model: cfg.model, max_tokens: 1024, messages: [{ role: "user", content: prompt }] }
                                   : { model: cfg.model, messages: [{ role: "user", content: prompt }], ...(pr.extra||{}) }) });
      clearTimeout(to);
      if (!resp.ok) return render(`你嘅AI供應商回HTTP ${resp.status}（金鑰/模型/額度問題），內置指揮官照用`);
      const data = await resp.json();
      const text = isAnt ? (data?.content||[]).map(c=>c.text||"").join("")
        : (data?.choices?.[0]?.message?.content || data?.choices?.[0]?.message?.reasoning_content || "");
      const parsed = parseAiOrders98(text);
      if (!parsed) return render("AI回覆唔係合法JSON命令，冇執行；內置指揮官照用");
      const v = validateOrders({ cpLeft: CP_MAX, squads: [], txIds: [] }, parsed);
      if (!v.ok) return render(`AI建議俾驗證器擋住（${v.reason}），冇執行；內置指揮官照用`);
      orders = parsed; tab94 = "defense";
      render(`🤖你嘅AI建議已驗證：${orders.map(o=>DIRS[o.dir]+(o.type==="deploy"?"派守軍":"集火"+(o.target||""))).join("、")}（CP ${cpUsed()}/${CP_MAX}，可清除重排）`);
    } catch { render("連唔到你嘅AI endpoint（可能CORS唔通/網絡/供應商唔俾瀏覽器直連），冇假裝通；內置指揮官照用"); }
    finally { byokAskBusy103 = false; const ab=panel.querySelector("#byokAsk98"); if(ab&&byokCur100()?.key){ab.disabled=false;ab.textContent="🤖用我嘅AI俾城防建議";} } });
  on("#wave94", () => { curWave = waveFor("aeno94", st.wave); orders = []; render("預警到：邊方位威脅高就派守軍/集火"); });
  panel.querySelectorAll("[data-ord]").forEach(b => b.onclick = () => {
    const cost = ORDER_COST[b.dataset.ord]||0;
    if (cpUsed()+cost>CP_MAX) return render(`CP唔夠：已用${cpUsed()}/${CP_MAX}，撳「清除命令」重排`);
    orders.push({ type: b.dataset.ord, dir: +b.dataset.dir, target: "any", txId: `p-${Date.now()}-${orders.length}` });
    render(`已加命令：${DIRS[+b.dataset.dir]} ${b.dataset.ord === "deploy" ? "派守軍" : "集火"}（CP ${cpUsed()}/${CP_MAX}）`);
  });
  on("#clear94", () => { orders = []; render("命令已清除，CP 0/"+CP_MAX); });
  on("#builtin94", () => { const r = builtinCommander(curWave); orders = r.orders.map((o, i) => ({ ...o, txId: `b-${Date.now()}-${i}` }));
    render(`指揮官建議：${orders.map(o=>DIRS[o.dir]+(o.type==="deploy"?"派守軍":"集火"+(o.target||""))).join("、")}（CP ${cpUsed()}/${CP_MAX}，可清除重排）`); });
  on("#fight94", () => {
    const v = validateOrders({ cpLeft: CP_MAX, squads: [], txIds: [] }, orders);
    if (!v.ok) return render("命令唔合法：" + v.reason + "（撳「清除命令」重排）");
    let score = 0;
    for (const d of curWave.dirs) {
      const dep = orders.filter(o => o.dir === d.dir && o.type === "deploy").length;
      const foc = orders.filter(o => o.dir === d.dir && o.type === "focus").length;
      const power = 2 + dep * 3 + foc * 1.5 + (st.socketed && st.ore ? decodeGenome("ore", st.ore).power / 50 : 0);
      score += power - (d.threat + d.siege * 2 + d.flyer + d.healer);
    }
    const win = score >= 0, loot = win ? 10 + st.wave * 2 : 4;
    preGrant98(); const g = grantMaterials(st.eco, `defense-${dayKey()}-${st.wave}-${st.wins}`, loot, "defense");
    st.eco = g.state; st.materials += g.granted; if (win) { st.wins++; st.wave++; }
    curWave = null; orders = []; save94();
    render(win ? `🏆守住！材料+${g.granted}` : `獸潮攻破部分城牆，材料+${g.granted}，再備戰`);
  });
  on("#wildHunt108",huntPick125); // v125面板掣都揀目的地
  panel.querySelectorAll("[data-adv101]").forEach(b => b.onclick = () => advStart(b.dataset.adv101));
  panel.querySelectorAll("[data-wild104]").forEach(b => b.onclick = () => wildStart104(+b.dataset.wild104));
  on("#wildScout104", () => { if(adv.hp<100) return render(`🩹受傷回血中（血${Math.round(adv.hp)}/100），偵察唔扣補給，滿血先偵察`); // v117統一受傷閘
    const sup=wildSupplyNow104();
    if(sup.n<SUPPLY123.scout) return render("補給唔夠偵察（要5，返城即補滿）");
    st.wild104.supply=supplySpend123(sup,SUPPLY123.scout); st.wild104.scoutSlot=wildSlot104(Date.now()); save94(); render("🔭偵察完成，全部遠征節點揭開"); });
  on("#mutate94", () => { const wait=MUTATE_CD_MS-(Date.now()-(st.lastMutateAt||0));
    if (wait>0) return render(`異變冷卻中：測試階段現代2日一次，仲要等約${Math.ceil(wait/3600000)}小時`);
    const m = mutateGenome(st.ore, "mut94", "ore1", ++st.gen, 0.02); st.ore = m.genome; st.lastMutateAt=Date.now(); save94();
    render(`🧬異變第${st.gen}代，翻咗${m.flips}個位點（下次2日後）`); });
  panel.querySelectorAll("[data-refine101]").forEach(b => b.onclick = () => {
    const miners=st.helpers101.filter(h=>h.kind==="miner").length;
    const pity=st.wild104?.orePity||0;
    const r=refineOre101(st.ores101,b.dataset.refine101,Math.random(),miners,pity);
    if(!r.ok) return render(r.reason);
    st.ores101=r.ores; st.wild104.orePity=r.pityNext??0; save94();
    render(r.success?`🔥煉石成功！${ORE_GRADES101.find(x=>x.id===r.to).label}+1（成功率${Math.round(r.chance*100)}%，保底已重置）`
      :`💨煉石失敗，退返1粒（成功率${Math.round(r.chance*100)}%，保底累積+${Math.min(20,(r.pityNext||0)*4)}%）`); });
  on("#upGunRange151", () => {
    const r=upgradeGunRange151(st.ores101,st.wild104?.gunRangeLv||0);
    if(!r.ok) return render("💎"+r.reason);
    st.ores101=r.ores; st.wild104.gunRangeLv=r.lv; save94();
    render(`🎯晶石加長槍射程成功！現為 Lv.${r.lv}/${GUN_RANGE_MAX_LV151}（${r.range}步）`); });
  on("#mutateOre101", () => { const og=bestOre101(st.ores101);
    if(!og||!st.ore) return render("未有礦石，去城外山礦採集");
    const wait=MUTATE_CD_MS-(Date.now()-(st.lastMutateAt||0));
    if(wait>0) return render(`異變冷卻中，仲要等約${Math.ceil(wait/3600000)}小時`);
    st.ores101[og]--; const gen=++st.gen;
    const m1=mutateGenome(st.ore,"mut94","ore1",gen,ORE_MUTATE_P101[og]);
    const m2=mutateGenome(st.ore,"mut94ore","ore1",gen,ORE_MUTATE_P101[og]);
    const p1=decodeGenome("ore",m1.genome).power, p2=decodeGenome("ore",m2.genome).power;
    const best=p1>=p2?m1:m2; st.ore=best.genome; st.lastMutateAt=Date.now(); save94();
    render(`🧬食${ORE_GRADES101.find(x=>x.id===og).label}異變第${gen}代，兩次擇優 power ${Math.max(p1,p2)}/100（封頂不變，下次2日後）`); });
  on("#export94", async () => { try{ await navigator.clipboard.writeText(JSON.stringify(st)); render("城防存檔已複製，貼去安全地方備份"); }catch{ render("複製失敗：瀏覽器唔俾剪貼簿權限"); } });
  on("#socket94", () => { st.socketed = !st.socketed; save94(); const g = gemStatus94(); render(st.socketed ? `精石已鑲入武器，城防與射擊場傷害加成生效（×${g.socketMul.toFixed(2)}）` : "已拆下精石"); });
}
window.__aenoDefense94 = () => { const g = gemStatus94(); return { materials: st.materials, wave: st.wave, wins: st.wins, eco: st.eco, hasOre: g.hasOre, gen: st.gen, socketed: g.socketed, orePower: g.orePower, socketMul: g.socketMul, helpers: (st.helpers101 || []).map(h => ({ name: h.name, kind: h.kind, lv: h.lv || 1 })) }; };
