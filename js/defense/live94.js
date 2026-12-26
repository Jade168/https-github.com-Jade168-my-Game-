// v94 正式啟用（Peter:唔使影子啟用,倉庫可還原,直接推上去睇bug;還原點v93 fc8596d）
// 城防/遠征/採集小遊戲/DNA精石入主迴圈。材料入共用每日上限120,唔改AENO上限,真AENO0。
// 存檔 additive 獨立 key,唔改舊 S 存檔結構;舊檔照用。
import { waveFor, COUNTER } from "./waves.js";
import { builtinCommander, validateOrders, CP_MAX, ORDER_COST } from "./commander.js";
import { newEcoState, rollDay, grantMaterials, ECO } from "./economy.js";
import { expeditionMap, settleExpedition, socketBonus } from "./expedition.js";
import { gatherRound, settleGather } from "./minigame.js";
import { createGenome, decodeGenome, mutateGenome } from "../foundation/genome.js";

const KEY = "aeno_defense94";
const dayKey = () => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10);
let st;
try { st = JSON.parse(localStorage.getItem(KEY)) || null; } catch { st = null; }
if (!st || typeof st !== "object") st = { eco: newEcoState(dayKey()), materials: 0, wave: 1, wins: 0, ore: null, gen: 0, socketed: false, expSeed: 1, gatherN: 0, lastMutateAt: 0 };
st.eco = rollDay(st.eco || newEcoState(dayKey()), dayKey());
const save94 = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
save94();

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
css.textContent = `#btnDefense94{position:fixed;left:10px;bottom:110px;z-index:60;background:#1d2b53;color:#fff;border:2px solid #ffd166;border-radius:14px;padding:10px 12px;font-size:15px}
#panel94{position:fixed;inset:auto 6px 6px 6px;max-height:62dvh;overflow:auto;z-index:61;background:rgba(10,16,36,.97);color:#eef;border:2px solid #ffd166;border-radius:16px;padding:12px;font-size:14px;display:none}
#panel94 button{background:#2a3f7d;color:#fff;border:1px solid #7aa2ff;border-radius:10px;padding:7px 10px;margin:3px}
#panel94 .beast96{width:100%;height:46px;display:block;background:#0d1738;border-radius:8px}
#panel94 .dir{display:inline-block;width:23%;vertical-align:top;background:#16224a;border-radius:10px;padding:6px;margin:2px;box-sizing:border-box}
#panel94 h3{margin:10px 0 4px;color:#ffd166}`;
document.head.appendChild(css);
const btn = document.createElement("button");
btn.id = "btnDefense94"; btn.textContent = "🛡️城防·遠征";
const panel = document.createElement("div"); panel.id = "panel94";
document.body.append(btn, panel);
btn.style.display = "none";
setInterval(() => { const hud = document.getElementById("hud");
  btn.style.display = hud && !hud.classList.contains("hidden") ? "" : "none"; }, 800);
btn.onclick = () => { panel.style.display = panel.style.display === "block" ? "none" : "block"; render(); };

function oreInfo() {
  if (!st.ore) return "未有精石，去遠征採礦";
  const d = decodeGenome("ore", st.ore);
  return `精石 ${st.ore.bits}位 DNA 第${st.gen}代 power ${d.power}/100 鑲嵌倍率×${socketBonus(Math.min(100, d.power))}${st.socketed ? "（已鑲武器）" : ""}`;
}
function render(msg = "") {
  const w = curWave;
  panel.innerHTML = `<b>🛡️ 城防 · ⛰️遠征 · 🧬DNA精石</b> <button id="x94">關閉</button>
  <div>材料 ${st.materials}（今日已賺 ${st.eco.earnedToday}/${ECO.dailyMaterialCap} 共用上限${st.eco.earnedToday>=ECO.dailyMaterialCap?" ⚠️今日已撞頂，明日再賺":""}）· 城防勝 ${st.wins} · 下一波 ${st.wave}</div>
  <div>${oreInfo()}</div>${msg ? `<div style="color:#ffd166">${msg}</div>` : ""}
  <h3>城防（4方位，CP ${cpUsed()}/${CP_MAX}，剩${CP_MAX-cpUsed()}）</h3>
  ${w ? w.dirs.map(d => `<span class="dir">${DIRS[d.dir]}<div style="font-size:20px;line-height:1.3">${beastRow(d)}</div>威脅${d.threat} 陸${d.ground} 攻城${d.siege} 飛行${d.flyer} 治療${d.healer}<br>
    <button data-ord="deploy" data-dir="${d.dir}" ${cpUsed()+2>CP_MAX?"disabled":""}>派守軍(2CP)</button><button data-ord="focus" data-dir="${d.dir}" ${cpUsed()+1>CP_MAX?"disabled":""}>集火(1CP)</button></span>`).join("")
    + `<div>已下命令 ${orders.length} 條（CP ${cpUsed()}/${CP_MAX}） <button id="clear94">清除命令</button><button id="builtin94">內置指揮官建議</button><button id="fight94">⚔️開打結算</button></div>`
    : `<button id="wave94">備戰：睇預警</button>`}
  <h3>遠征採礦（山/河/雪林，入場扣材料${ECO.expeditionEntryFood}，現有${st.materials}，逐節點順序行）</h3>
  ${expMap ? expMap.map((n, i) => `<button data-node="${i}" ${i !== expNode+1 || expForced ? "disabled" : ""}>${TERRAIN[n.terrain]} 礦${n.ore} 獸${n.beast}${i <= expNode ? "✓" : i===expNode+1 ? "▶下一站" : "🔒"}</button>`).join("")
    + `<div><button id="retreat94">撤退結算（進度${expNode < 0 ? 0 : expMap[expNode].progressPct}%，${expNode>=0&&expMap[expNode].progressPct>=30?"達30%保留70%":"未達30%保留0"}）</button></div>`
    : `<button id="exp94" ${st.materials<ECO.expeditionEntryFood?"disabled":""}>出發遠征（扣材料${ECO.expeditionEntryFood}）</button>${st.materials<ECO.expeditionEntryFood?`<span>材料唔夠，先打城防/採集</span>`:""}`}
  <h3>採集小遊戲</h3>
  ${gather ? `<div>撳有礦嘅格（剩${gatherLeft}撳，得分${gatherScore}）</div>` +
      gather.spots.map((s, i) => `<button data-spot="${i}" ${gatherPicked.has(i)?"disabled":""}>${gatherPicked.has(i)?"⛏️"+s:"⛏️?"}</button>`).join("")
    : `<button id="gather94">開始採集</button>`}
  <h3>DNA 精石</h3>
  <button id="mutate94" ${st.ore && Date.now()-(st.lastMutateAt||0)>=MUTATE_CD_MS ? "" : "disabled"}>🧬異變一代（測試：現代2日一次${st.ore&&st.lastMutateAt?`，下次 ${new Date((st.lastMutateAt||0)+MUTATE_CD_MS).toLocaleDateString()}`:""}）</button>
  <button id="socket94" ${st.ore ? "" : "disabled"}>${st.socketed ? "拆下精石" : "鑲入武器"}</button>
  <div style="opacity:.7">材料唔兌換 AENO；真 AENO 仍 0（安全套最後）。城防存檔同主存檔一齊重置。</div>
  <button id="export94">📋複製城防存檔(匯出備份)</button>`;
  startBeastAnim96();
  panel.querySelector("#x94").onclick = () => { panel.style.display = "none"; cancelAnimationFrame(raf96); };
  const on = (id, fn) => { const e = panel.querySelector(id); if (e) e.onclick = fn; };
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
    const g = grantMaterials(st.eco, `defense-${dayKey()}-${st.wave}-${st.wins}`, loot, "defense");
    st.eco = g.state; st.materials += g.granted; if (win) { st.wins++; st.wave++; }
    curWave = null; orders = []; save94();
    render(win ? `🏆守住！材料+${g.granted}` : `獸潮攻破部分城牆，材料+${g.granted}，再備戰`);
  });
  on("#exp94", () => { if (st.materials<ECO.expeditionEntryFood) return render(`材料唔夠入場糧${ECO.expeditionEntryFood}，現有${st.materials}`);
    st.materials -= ECO.expeditionEntryFood; expSeedLive=st.expSeed; expMap = expeditionMap("exp" + (st.expSeed++), 5); expNode = -1; expCarry=0;
    expForced=false; st.expMap=expMap; st.expNode=-1; st.expCarry=0; st.expForced=false; st.expSeedLive=expSeedLive; save94();
    render(`已扣入場材料${ECO.expeditionEntryFood}，剩${st.materials}。逐站順序行，唔可以跳最深`); });
  panel.querySelectorAll("[data-node]").forEach(b => b.onclick = () => { const i=+b.dataset.node;
    if (i!==expNode+1) return render("要逐站順序行，唔可以跳節點");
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
    const g = grantMaterials(st.eco, `exp-${dayKey()}-${st.expSeed}`, s.loot, "expedition");
    st.eco = g.state; st.materials += g.granted;
    if (s.loot > 0 && !st.ore) { st.ore = createGenome("ore" + st.expSeed, "ore1", 256); st.gen = 0; }
    expMap = null; expNode = -1; expCarry=0; expForced=false; st.expMap=null; st.expNode=-1; st.expCarry=0; st.expForced=false; save94();
    render(`遠征結算：礦料+${g.granted}（攜帶${s.raw} 進度${s.progressPct}% 保留${Math.round(retain*100)}%${g.granted<s.loot?"，撞每日120上限":""}）${st.ore ? "，精石到手去DNA區異變/鑲嵌" : ""}`);
  });
  on("#gather94", () => { gather = gatherRound("g94", "r" + (++st.gatherN)); gatherScore = 0; gatherLeft = 3; gatherPicked = new Set(); save94(); render("撳3格採集"); });
  panel.querySelectorAll("[data-spot]").forEach(b => b.onclick = () => {
    const i=+b.dataset.spot; if (gatherPicked.has(i)) return; gatherPicked.add(i);
    gatherScore += gather.spots[i];
    if (--gatherLeft <= 0) {
      const g = settleGather(st.eco, "g94", gather.roundId, gatherScore);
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
