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
let curWave = null, orders = [], expMap = null, expNode = -1, gather = null, gatherScore = 0, gatherLeft = 0, gatherPicked = new Set();
const MUTATE_CD_MS = 2*86400000; // 測試階段:現代2日異變一次(Peter定2-3日),正式再校正;唔用每日上限
const cpUsed = () => orders.reduce((a,o)=>a+(ORDER_COST[o.type]||0),0);
const beastRow = d => { const one=(icon,n)=>n?icon.repeat(Math.min(6,n))+(n>6?"×"+n:""):""; const r=[one("🐺",d.ground),one("🐗",d.siege),one("🦅",d.flyer),one("🦊",d.healer)].filter(Boolean).join(" "); return r||"🐺"; };

const css = document.createElement("style");
css.textContent = `#btnDefense94{position:fixed;left:10px;bottom:110px;z-index:60;background:#1d2b53;color:#fff;border:2px solid #ffd166;border-radius:14px;padding:10px 12px;font-size:15px}
#panel94{position:fixed;inset:auto 6px 6px 6px;max-height:62dvh;overflow:auto;z-index:61;background:rgba(10,16,36,.97);color:#eef;border:2px solid #ffd166;border-radius:16px;padding:12px;font-size:14px;display:none}
#panel94 button{background:#2a3f7d;color:#fff;border:1px solid #7aa2ff;border-radius:10px;padding:7px 10px;margin:3px}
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
  <div>材料 ${st.materials}（今日已賺 ${st.eco.earnedToday}/${ECO.dailyMaterialCap} 共用上限）· 城防勝 ${st.wins} · 下一波 ${st.wave}</div>
  <div>${oreInfo()}</div>${msg ? `<div style="color:#ffd166">${msg}</div>` : ""}
  <h3>城防（4方位，CP ${cpUsed()}/${CP_MAX}，剩${CP_MAX-cpUsed()}）</h3>
  ${w ? w.dirs.map(d => `<span class="dir">${DIRS[d.dir]}<div style="font-size:20px;line-height:1.3">${beastRow(d)}</div>威脅${d.threat} 陸${d.ground} 攻城${d.siege} 飛行${d.flyer} 治療${d.healer}<br>
    <button data-ord="deploy" data-dir="${d.dir}" ${cpUsed()+2>CP_MAX?"disabled":""}>派守軍(2CP)</button><button data-ord="focus" data-dir="${d.dir}" ${cpUsed()+1>CP_MAX?"disabled":""}>集火(1CP)</button></span>`).join("")
    + `<div>已下命令 ${orders.length} 條（CP ${cpUsed()}/${CP_MAX}） <button id="clear94">清除命令</button><button id="builtin94">內置指揮官建議</button><button id="fight94">⚔️開打結算</button></div>`
    : `<button id="wave94">備戰：睇預警</button>`}
  <h3>遠征採礦（山/河/雪林，入場扣材料${ECO.expeditionEntryFood}，現有${st.materials}，逐節點順序行）</h3>
  ${expMap ? expMap.map((n, i) => `<button data-node="${i}" ${i !== expNode+1 ? "disabled" : ""}>${TERRAIN[n.terrain]} 礦${n.ore} 獸${n.beast}${i <= expNode ? "✓" : i===expNode+1 ? "▶下一站" : "🔒"}</button>`).join("")
    + `<div><button id="retreat94">撤退結算（進度${expNode < 0 ? 0 : expMap[expNode].progressPct}%，${expNode>=0&&expMap[expNode].progressPct>=30?"達30%保留70%":"未達30%保留0"}）</button></div>`
    : `<button id="exp94" ${st.materials<ECO.expeditionEntryFood?"disabled":""}>出發遠征（扣材料${ECO.expeditionEntryFood}）</button>${st.materials<ECO.expeditionEntryFood?`<span>材料唔夠，先打城防/採集</span>`:""}`}
  <h3>採集小遊戲</h3>
  ${gather ? `<div>撳有礦嘅格（剩${gatherLeft}撳，得分${gatherScore}）</div>` +
      gather.spots.map((s, i) => `<button data-spot="${i}" ${gatherPicked.has(i)?"disabled":""}>${gatherPicked.has(i)?"⛏️"+s:"⛏️?"}</button>`).join("")
    : `<button id="gather94">開始採集</button>`}
  <h3>DNA 精石</h3>
  <button id="mutate94" ${st.ore && Date.now()-(st.lastMutateAt||0)>=MUTATE_CD_MS ? "" : "disabled"}>🧬異變一代（測試：現代2日一次${st.ore&&st.lastMutateAt?`，下次 ${new Date((st.lastMutateAt||0)+MUTATE_CD_MS).toLocaleDateString()}`:""}）</button>
  <button id="socket94" ${st.ore ? "" : "disabled"}>${st.socketed ? "拆下精石" : "鑲入武器"}</button>
  <div style="opacity:.7">材料唔兌換 AENO；真 AENO 仍 0（安全套最後）。</div>`;
  panel.querySelector("#x94").onclick = () => panel.style.display = "none";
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
    st.materials -= ECO.expeditionEntryFood; expMap = expeditionMap("exp" + (st.expSeed++), 5); expNode = -1; save94();
    render(`已扣入場材料${ECO.expeditionEntryFood}，剩${st.materials}。逐站順序行，唔可以跳最深`); });
  panel.querySelectorAll("[data-node]").forEach(b => b.onclick = () => { const i=+b.dataset.node;
    if (i!==expNode+1) return render("要逐站順序行，唔可以跳節點");
    expNode = i; render(`到達節點${expNode + 1}，進度${expMap[expNode].progressPct}%`); });
  on("#retreat94", () => {
    const s = settleExpedition(expMap, expNode, expNode >= 4);
    const g = grantMaterials(st.eco, `exp-${dayKey()}-${st.expSeed}`, s.loot, "expedition");
    st.eco = g.state; st.materials += g.granted;
    if (s.loot > 0 && !st.ore) { st.ore = createGenome("ore" + st.expSeed, "ore1", 256); st.gen = 0; }
    expMap = null; expNode = -1; save94();
    render(`遠征結算：礦料+${g.granted}（原始${s.raw} 進度${s.progressPct}%）${st.ore ? "，精石到手去DNA區異變/鑲嵌" : ""}`);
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
  on("#socket94", () => { st.socketed = !st.socketed; save94(); render(st.socketed ? "精石已鑲入武器，城防加成生效" : "已拆下精石"); });
}
window.__aenoDefense94 = () => ({ materials: st.materials, wave: st.wave, wins: st.wins, eco: st.eco, hasOre: !!st.ore, gen: st.gen });
