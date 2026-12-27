// v94 正式啟用（Peter:唔使影子啟用,倉庫可還原,直接推上去睇bug;還原點v93 fc8596d）
// 城防/遠征/採集小遊戲/DNA精石入主迴圈。材料入共用每日上限120,唔改AENO上限,真AENO0。
// 存檔 additive 獨立 key,唔改舊 S 存檔結構;舊檔照用。
import { waveFor, COUNTER } from "./waves.js";
import { builtinCommander, validateOrders, CP_MAX, ORDER_COST } from "./commander.js";
import { newEcoState, grantMaterials, ECO } from "./economy.js";
import { expeditionMap, settleExpedition, socketBonus } from "./expedition.js";
import { gatherRound, settleGather } from "./minigame.js";
import { createGenome, decodeGenome, mutateGenome } from "../foundation/genome.js";
import { cleanEco98, rollEco98, mergeArena98, parseAiOrders98 } from "./shared98.js"; // v98單一材料池

const KEY = "aeno_defense94";
const dayKey = () => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
let st;
try { st = JSON.parse(localStorage.getItem(KEY)) || null; } catch { st = null; }
if (!st || typeof st !== "object") st = { eco: newEcoState(dayKey()), materials: 0, wave: 1, wins: 0, ore: null, gen: 0, socketed: false, expSeed: 1, gatherN: 0, lastMutateAt: 0 };
st.eco = cleanEco98(st.eco || newEcoState(dayKey()), dayKey());
const save94 = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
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
#panel94{position:fixed;inset:auto 6px 6px 6px;height:25dvh;max-height:25dvh;overflow:auto;z-index:61;background:rgba(10,16,36,.97);color:#eef;border:2px solid #ffd166;border-radius:16px;padding:10px 12px;font-size:16px;line-height:1.5;display:none;box-sizing:border-box}
#panel94 button{background:#2a3f7d;color:#fff;border:1px solid #7aa2ff;border-radius:10px;padding:10px 12px;margin:4px;min-height:48px;font-size:15px}
#panel94 .tabs94{position:sticky;top:-10px;background:rgba(10,16,36,.98);padding:6px 0;z-index:2}
#panel94 .tabs94 button.on94{background:#ffd166;color:#10240f;font-weight:800}
#panel94 input,#panel94 select{font-size:16px;padding:10px;border-radius:10px;margin:4px;max-width:92%}
#panel94 .beast96{width:100%;height:46px;display:block;background:#0d1738;border-radius:8px}
#panel94 .dir{display:inline-block;width:47%;vertical-align:top;background:#16224a;border-radius:10px;padding:6px;margin:2px;box-sizing:border-box}
#panel94 h3{margin:10px 0 4px;color:#ffd166}body.sheet-open #btnDefense94,body.placing59 #btnDefense94,body.arena-open82 #btnDefense94{visibility:hidden;pointer-events:none}
#btnByok99{position:fixed;right:10px;top:calc(316px + env(safe-area-inset-top,0px));z-index:62;min-height:48px;background:#3b2a63;color:#fff;border:2px solid #b9a7e6;border-radius:999px;padding:10px 14px;font-size:15px;font-weight:800;box-shadow:0 4px 16px rgba(90,60,180,.45)}
body.sheet-open #btnByok99,body.placing59 #btnByok99,body.arena-open82 #btnByok99{visibility:hidden;pointer-events:none}
@media (max-height:500px){#btnDefense94{left:10px;right:auto;top:auto;bottom:calc(258px + env(safe-area-inset-bottom,0px))}#btnByok99{top:calc(150px + env(safe-area-inset-top,0px));right:132px}}/*v99 橫屏：城防掣258起唔遮搖桿；密鑰掣放領取掣左邊，唔撞右邊縮放掣*/`;
document.head.appendChild(css);
const btn = document.createElement("button");
btn.id = "btnDefense94"; btn.textContent = "🛡️城防·遠征";
const btnByok99 = document.createElement("button"); // v99 Peter搵唔到密鑰位：主畫面常駐明顯入口
btnByok99.id = "btnByok99"; btnByok99.textContent = "🔑AI API密鑰";
btnByok99.setAttribute("aria-label", "AI API密鑰設定（遮掩，只存本機）");
const panel = document.createElement("div"); panel.id = "panel94";
document.body.append(btn, btnByok99, panel);
btn.style.display = "none"; btnByok99.style.display = "none";
setInterval(() => { const hud = document.getElementById("hud");
  btn.style.display = hud && !hud.classList.contains("hidden") ? "" : "none";
  btnByok99.style.display = btn.style.display;
  try { const has99 = Object.values(JSON.parse(localStorage.getItem("aeno_byok98") || "null")?.keys || {}).some(Boolean);
    btnByok99.textContent = has99 ? "🔑AI API密鑰✓" : "🔑AI API密鑰"; } catch {} // 只顯示有冇存，唔顯示密鑰內容
  if (panel.style.display === "block") { preGrant98(); const el = panel.querySelector("#matLine94");
    if (el) el.textContent = matLine98(); } }, 800); // v98面板材料即時同步共用池
addEventListener("storage", e => { if (e.key !== KEY || !e.newValue) return;
  try { const inc = JSON.parse(e.newValue); if (inc && typeof inc === "object") { st = inc; st.eco = cleanEco98(st.eco, dayKey());
    if (panel.style.display === "block") render(); } } catch {} });
btn.onclick = () => { panel.style.display = panel.style.display === "block" ? "none" : "block"; render(); };
// v99 密鑰入口統一開AI頁：主畫面掣/總控/助手設定都行呢度，唔使入城防逐頁搵
function openByok99() { tab94 = "ai"; panel.style.display = "block"; panel.scrollTop = 0; render(); } // 62dvh由頂顯示：供應商/Endpoint/Model/密鑰一次見晒
window.__aenoOpenByok99 = openByok99;
btnByok99.onclick = openByok99;

let tab94 = "defense"; // v98分頁一頁一功能,面板≤1/4屏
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
  return raw; } catch { return null; } };
const byokCur100 = () => { const b=loadByok98(); if(!b) return null;
  const provider=BYOK_PRESETS98[b.provider]?b.provider:"google", pr=BYOK_PRESETS98[provider];
  return { provider, endpoint:provider==="custom"?(b.endpoint||""):pr.endpoint,
    model:b.model||(pr.models&&pr.models[0])||"", key:b.keys[provider]||"", keys:b.keys }; };
const matLine98 = () => `材料 ${st.materials}（今日四來源共用池已賺 ${st.eco.earnedToday}/${ECO.dailyMaterialCap}${st.eco.earnedToday>=ECO.dailyMaterialCap?" ⚠️今日已撞頂，明日再賺":""}）· 城防勝 ${st.wins} · 下一波 ${st.wave}`;
function oreInfo() {
  if (!st.ore) return "未有精石，去遠征採礦";
  const d = decodeGenome("ore", st.ore);
  return `精石 ${st.ore.bits}位 DNA 第${st.gen}代 power ${d.power}/100 鑲嵌倍率×${socketBonus(Math.min(100, d.power))}${st.socketed ? "（已鑲武器）" : ""}`;
}
function render(msg = "") {
  panel.style.height = panel.style.maxHeight = tab94 === "ai" ? "62dvh" : "25dvh"; // v99 密鑰頁拉高，輸入框即刻見到唔使碌住搵
  preGrant98(); const w = curWave;
  const byok = byokCur100();
  panel.innerHTML = `<div class="tabs94"><b>🛡️城防</b> ${[["defense","城防"],["exp","遠征"],["gather","採集"],["dna","DNA"],["ai","🔑AI API密鑰"]].map(([id,label])=>`<button data-tab94="${id}" class="${tab94===id?"on94":""}">${label}</button>`).join("")}<button id="x94">關閉</button>
  <div id="matLine94">${matLine98()}</div></div>${msg ? `<div style="color:#ffd166">${msg}</div>` : ""}
  ${tab94==="defense" ? `<h3>城防（4方位，CP ${cpUsed()}/${CP_MAX}，剩${CP_MAX-cpUsed()}）</h3>` : ""}
  ${tab94!=="defense" ? "" : w ? w.dirs.map(d => `<span class="dir">${DIRS[d.dir]}<div style="font-size:20px;line-height:1.3">${beastRow(d)}</div>威脅${d.threat} 陸${d.ground} 攻城${d.siege} 飛行${d.flyer} 治療${d.healer}<br>
    <button data-ord="deploy" data-dir="${d.dir}" ${cpUsed()+2>CP_MAX?"disabled":""}>派守軍(2CP)</button><button data-ord="focus" data-dir="${d.dir}" ${cpUsed()+1>CP_MAX?"disabled":""}>集火(1CP)</button></span>`).join("")
    + `<div>已下命令 ${orders.length} 條（CP ${cpUsed()}/${CP_MAX}） <button id="clear94">清除命令</button><button id="builtin94">內置指揮官建議</button><button id="fight94">⚔️開打結算</button></div>`
    : `<button id="wave94">備戰：睇預警</button>`}
  ${tab94==="exp" ? `<h3>遠征採礦（山/河/雪林，入場扣材料${ECO.expeditionEntryFood}，現有${st.materials}，逐節點順序行）</h3>
  ${expMap ? expMap.map((n, i) => `<button data-node="${i}" ${i !== expNode+1 || expForced || (st.expFree98 && i>1) ? "disabled" : ""}>${TERRAIN[n.terrain]} 礦${n.ore} 獸${n.beast}${i <= expNode ? "✓" : i===expNode+1 ? "▶下一站" : "🔒"}</button>`).join("")
    + `<div><button id="retreat94">撤退結算（進度${expNode < 0 ? 0 : expMap[expNode].progressPct}%，${expNode>=0&&expMap[expNode].progressPct>=30?"達30%保留70%":"未達30%保留0"}）</button></div>`
    : st.materials>=ECO.expeditionEntryFood ? `<button id="exp94">出發遠征（扣材料${ECO.expeditionEntryFood}）</button>`
      : `<button id="exp94">🆓保底遠征（材料${st.materials}唔夠入場費，免費行最淺2節點，礦入共用120池）</button>`}
  ` : ""}
  ${tab94==="gather" ? `<h3>採集小遊戲</h3>
  ${gather ? `<div>撳有礦嘅格（剩${gatherLeft}撳，得分${gatherScore}）</div>` +
      gather.spots.map((s, i) => `<button data-spot="${i}" ${gatherPicked.has(i)?"disabled":""}>${gatherPicked.has(i)?"⛏️"+s:"⛏️?"}</button>`).join("")
    : `<button id="gather94">開始採集</button>`}
  ` : ""}
  ${tab94==="dna" ? `<h3>DNA 精石</h3><div>${oreInfo()}</div>
  <button id="mutate94" ${st.ore && Date.now()-(st.lastMutateAt||0)>=MUTATE_CD_MS ? "" : "disabled"}>🧬異變一代（測試：現代2日一次${st.ore&&st.lastMutateAt?`，下次 ${new Date((st.lastMutateAt||0)+MUTATE_CD_MS).toLocaleDateString()}`:""}）</button>
  <button id="socket94" ${st.ore ? "" : "disabled"}>${st.socketed ? "拆下精石" : "鑲入武器"}</button>
  <div style="opacity:.7">材料唔兌換 AENO；真 AENO 仍 0（安全套最後）。城防存檔同主存檔一齊重置。</div>
  <button id="export94">📋複製城防存檔(匯出備份，唔含AI金鑰)</button>` : ""}
  ${tab94==="ai" ? `<h3>🔑 AI API密鑰（用你自己嘅AI做指揮官）</h3>
  <div>揀供應商→模型自動對應→貼該供應商密鑰→撳儲存。每家密鑰分開存、遮掩顯示、只存本機（本機儲存唔係加密，建議用有額度上限嘅受限密鑰），唔上傳/唔入存檔匯出。地區供應商密鑰唔互通，揀啱地區。</div>
  <label>供應商 <select id="byokProvider98">${Object.entries(BYOK_PRESETS98).map(([id,p])=>`<option value="${id}" ${byok?.provider===id?"selected":""}>${p.label}${loadByok98()?.keys?.[id]?" ✓":""}</option>`).join("")}</select></label><br>
  <label>模型 <select id="byokModelSel100">${(BYOK_PRESETS98[byok?.provider||"google"].models||[]).map(m=>`<option value="${esc100(m)}" ${byok?.model===m?"selected":""}>${esc100(m)}</option>`).join("")}<option value="__custom" ${byok&&!(BYOK_PRESETS98[byok.provider].models||[]).includes(byok.model)?"selected":""}>自訂模型名…</option></select></label>
  <input id="byokModel98" size="24" placeholder="自訂模型名" value="${esc100(byok?.model||"")}" style="display:${byok&&!(BYOK_PRESETS98[byok.provider].models||[]).includes(byok.model)?"inline-block":"none"}"><br>
  <label>AI API密鑰 <input id="byokKey98" type="password" autocomplete="off" placeholder="${byok?.key?"呢家已存 ••••"+esc100(byok.key.slice(-4))+"（遮掩，留空唔改）":"貼上呢家供應商嘅AI API密鑰"}"></label><br>
  <button id="byokSave98">💾儲存AI API密鑰（遮掩·只存本機）</button><button id="byokClear98">🗑️清除全部密鑰</button><br>
  <label>Endpoint <input id="byokEndpoint98" size="38" value="${esc100(byok?.endpoint||BYOK_PRESETS98.google.endpoint)}" ${byok?.provider!=="custom"?"readonly":""}></label>${byok?.provider!=="custom"?"（官方地址鎖定）":"（自訂要https）"}<br>
  <button id="byokAsk98" ${byok?.key?"":"disabled"}>🤖用我嘅AI俾城防建議</button>
  <div style="opacity:.75">建議經命令驗證器（CP上限/合法命令）先執行，AI改唔到存檔/AENO；冇密鑰用內置指揮官照玩。部分供應商可能唔俾瀏覽器直連（CORS），連唔到會照直講。</div>` : ""}`;
  startBeastAnim96();
  panel.querySelector("#x94").onclick = () => { panel.style.display = "none"; cancelAnimationFrame(raf96); };
  const on = (id, fn) => { const e = panel.querySelector(id); if (e) e.onclick = fn; };
  panel.querySelectorAll("[data-tab94]").forEach(b => b.onclick = () => { tab94 = b.dataset.tab94; render(); });
  { const prov = panel.querySelector("#byokProvider98");
    if (prov) prov.onchange = () => { const pr = BYOK_PRESETS98[prov.value], saved = loadByok98() || {keys:{}};
      panel.querySelector("#byokKey98").value = ""; // 切換即清輸入框,防舊key入錯槽送去另一家
      const slotKey = saved.keys?.[prov.value] || "";
      panel.querySelector("#byokKey98").placeholder = slotKey ? "呢家已存 ••••"+slotKey.slice(-4)+"（遮掩，留空唔改）" : "貼上呢家供應商嘅AI API密鑰";
      const ep = panel.querySelector("#byokEndpoint98");
      ep.value = prov.value==="custom" ? (saved.provider==="custom"?saved.endpoint||"":"") : pr.endpoint;
      ep.readOnly = prov.value!=="custom";
      const sel = panel.querySelector("#byokModelSel100"), inp = panel.querySelector("#byokModel98");
      sel.innerHTML = (pr.models||[]).map(m=>`<option value="${esc100(m)}">${esc100(m)}</option>`).join("")+`<option value="__custom">自訂模型名…</option>`;
      sel.value = (pr.models||[])[0] || "__custom"; inp.value = sel.value==="__custom"?"":sel.value;
      inp.style.display = sel.value==="__custom"?"inline-block":"none";
      panel.querySelector("#byokAsk98").disabled = true; }; // v100切換供應商即停用Ask,儲存後先啟用,防畫面一家實際送另一家計費
    const msel = panel.querySelector("#byokModelSel100");
    if (msel) msel.onchange = () => { const inp = panel.querySelector("#byokModel98");
      if (msel.value==="__custom") { inp.style.display="inline-block"; inp.value=""; inp.focus(); }
      else { inp.style.display="none"; inp.value=msel.value; } }; }
  on("#byokSave98", () => { const old = loadByok98() || {keys:{}};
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
    if (key.startsWith("sk-ant-") && provider!=="anthropic") return render("呢條似Anthropic密鑰，唔好存入其他供應商槽，冇儲存");
    const keys = {...(old.keys||{}), [provider]:key};
    try { localStorage.setItem(BYOK_KEY98, JSON.stringify({ provider, endpoint, model, keys })); }
    catch { return render("儲存失敗：瀏覽器唔俾本機儲存"); }
    btnByok99.textContent = "🔑AI API密鑰✓"; render(BYOK_PRESETS98[provider].label+" 密鑰已存本機（遮掩顯示，唔入存檔匯出）"); });
  on("#byokClear98", () => { try { localStorage.removeItem(BYOK_KEY98); } catch {} btnByok99.textContent = "🔑AI API密鑰"; render("全部供應商密鑰已清除"); });
  on("#byokAsk98", async () => { const cfg = byokCur100();
    if (!cfg?.key) return render("未存呢家金鑰，用內置指揮官照玩");
    if (!byokUrlOk100(cfg.provider, cfg.endpoint)) return render("Endpoint唔係官方網域，唔送密鑰；內置指揮官照用");
    if (!curWave) { tab94 = "defense"; return render("先喺城防頁撳「備戰：睇預警」，再用AI建議"); }
    render("問緊你嘅AI…（只送城防公開狀態：方位威脅/CP）");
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
    } catch { render("連唔到你嘅AI endpoint（可能CORS唔通/網絡/供應商唔俾瀏覽器直連），冇假裝通；內置指揮官照用"); } });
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
  on("#exp94", () => { const free98 = st.materials < ECO.expeditionEntryFood; // v98保底:材料唔夠免費行最淺2節點,唔死循環;礦入共用120池防刷
    if (!free98) st.materials -= ECO.expeditionEntryFood;
    st.expFree98 = free98; expSeedLive=st.expSeed; expMap = expeditionMap("exp" + (st.expSeed++), 5); expNode = -1; expCarry=0;
    expForced=false; st.expMap=expMap; st.expNode=-1; st.expCarry=0; st.expForced=false; st.expSeedLive=expSeedLive; save94();
    render(free98 ? "🆓保底遠征免費入場，只行最淺2節點之後撤退結算" : `已扣入場材料${ECO.expeditionEntryFood}，剩${st.materials}。逐站順序行，唔可以跳最深`); });
  panel.querySelectorAll("[data-node]").forEach(b => b.onclick = () => { const i=+b.dataset.node;
    if (i!==expNode+1) return render("要逐站順序行，唔可以跳節點");
    if (st.expFree98 && i>1) return render("保底遠征只行最淺2節點，撳撤退結算");
    expNode = i; const n=expMap[i]; expCarry += n.ore;
    // v96每站風險骰(seed預擲入expSeedLive+站號,reload唔重擲):遇獸/塌方/糧耗,越深越險
    let h=(expSeedLive*2654435761 + i*40503)>>>0; h=(h^(h>>13))*1274126177>>>0; const roll=(h%1000)/10;
    const beastP=8+i*4+(n.terrain==="snowforest"?8:n.terrain==="mountain"?-4:0);
    const caveP=4+i*2+(n.terrain==="mountain"?8:n.terrain==="snowforest"?-4:0);
    const foodP=12+(n.terrain==="river"?8:0);
    let ev=`到達節點${i+1}（${TERRAIN[n.terrain]}）礦+${n.ore}，攜帶${expCarry}，進度${n.progressPct}%`;
    if(roll<beastP){ const loss=Math.ceil(expCarry*0.25); expCarry-=loss; expForced=true;
      st.expMap=expMap; st.expNode=expNode; st.expCarry=expCarry; st.expForced=true; save94();
      return render(`🐺遇獸襲擊！攜帶礦-${loss}（剩${expCarry}），被迫撤退——撳撤退結算（保留率再減10%）`); }
    if(roll<beastP+caveP){ const loss=n.ore+Math.ceil((expCarry-n.ore)*0.10); expCarry-=loss; ev=`⛰️塌方！本站礦全失+攜帶損，-${loss}（剩${expCarry}），可續行或撤退`; }
    else if(roll<beastP+caveP+foodP){ const pay=Math.min(5,st.materials), rest=5-pay;
      st.materials-=pay; expCarry=Math.max(0,expCarry-rest); ev=`🍞糧耗額外扣材料${pay}${rest?`+攜帶礦${rest}`:""}（攜帶剩${expCarry}）`; }
    st.expMap=expMap; st.expNode=expNode; st.expCarry=expCarry; save94(); render(ev); });
  on("#retreat94", () => {
    const s0 = settleExpedition(expMap, expNode, expNode >= 4);
    const retain = Math.max(0,(s0.progressPct<30?0:s0.progressPct>=100?1:s0.progressPct>=80?0.9:s0.progressPct>=60?0.8:0.7)-(expForced?0.1:0));
    const s = { ...s0, raw: expCarry, loot: Math.floor(expCarry*retain) };
    preGrant98(); const g = grantMaterials(st.eco, `exp-${dayKey()}-${st.expSeed}`, s.loot, "expedition");
    st.eco = g.state; st.materials += g.granted;
    if (s.loot > 0 && !st.ore) { st.ore = createGenome("ore" + st.expSeed, "ore1", 256); st.gen = 0; }
    expMap = null; expNode = -1; expCarry=0; expForced=false; st.expFree98=false; st.expMap=null; st.expNode=-1; st.expCarry=0; st.expForced=false; save94();
    render(`遠征結算：礦料+${g.granted}（攜帶${s.raw} 進度${s.progressPct}% 保留${Math.round(retain*100)}%${g.granted<s.loot?"，撞每日120上限":""}）${st.ore ? "，精石到手去DNA區異變/鑲嵌" : ""}`);
  });
  on("#gather94", () => { gather = gatherRound("g94", "r" + (++st.gatherN)); gatherScore = 0; gatherLeft = 3; gatherPicked = new Set(); save94(); render("撳3格採集"); });
  panel.querySelectorAll("[data-spot]").forEach(b => b.onclick = () => {
    const i=+b.dataset.spot; if (gatherPicked.has(i)) return; gatherPicked.add(i);
    gatherScore += gather.spots[i];
    if (--gatherLeft <= 0) {
      preGrant98(); const g = settleGather(st.eco, "g94", gather.roundId, gatherScore);
      st.eco = g.state; st.materials += g.granted; gather = null; save94();
      render(`採集完：得分${gatherScore} 材料+${g.granted}`);
    } else render(`得分${gatherScore}，剩${gatherLeft}撳`);
  });
  on("#mutate94", () => { const wait=MUTATE_CD_MS-(Date.now()-(st.lastMutateAt||0));
    if (wait>0) return render(`異變冷卻中：測試階段現代2日一次，仲要等約${Math.ceil(wait/3600000)}小時`);
    const m = mutateGenome(st.ore, "mut94", "ore1", ++st.gen, 0.02); st.ore = m.genome; st.lastMutateAt=Date.now(); save94();
    render(`🧬異變第${st.gen}代，翻咗${m.flips}個位點（下次2日後）`); });
  on("#export94", async () => { try{ await navigator.clipboard.writeText(JSON.stringify(st)); render("城防存檔已複製，貼去安全地方備份"); }catch{ render("複製失敗：瀏覽器唔俾剪貼簿權限"); } });
  on("#socket94", () => { st.socketed = !st.socketed; save94(); render(st.socketed ? "精石已鑲入武器，城防加成生效" : "已拆下精石"); });
}
window.__aenoDefense94 = () => ({ materials: st.materials, wave: st.wave, wins: st.wins, eco: st.eco, hasOre: !!st.ore, gen: st.gen });
