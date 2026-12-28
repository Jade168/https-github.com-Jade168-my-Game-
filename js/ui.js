// js/ui.js — HUD 綁定：數值、星球列、助手對話、toast、選單
import { PLANETS, assistantFor, pickDialog } from "./data.js";
import { seasonForPlanet } from "./seasons.js";
import { state, saveState, resetState, currentPlanet, planetIndex, unlockNext, tryLevelUp, TEST_MODE } from "./state.js";

let onPlanetChange = null;

const $ = id => document.getElementById(id);

export function initUI(handlers) {
  onPlanetChange = handlers.onPlanetChange;

  $("loginBtn").addEventListener("click", () => handlers.onLogin($("playerName").value.trim()));
  $("playerName").addEventListener("keydown", e => { if (e.key === "Enter") handlers.onLogin($("playerName").value.trim()); });

  $("planetPrev").addEventListener("click", () => stepPlanet(-1));
  $("planetNext").addEventListener("click", () => stepPlanet(1));

  $("btnTalk").addEventListener("click", () => handlers.onAction("talk"));
  $("btnFeed").addEventListener("click", () => handlers.onAction("feed"));
  $("btnScan").addEventListener("click", () => handlers.onAction("scan"));

  document.querySelectorAll(".action").forEach(btn => {
    btn.addEventListener("click", () => handlers.onAction(btn.dataset.action));
  });

  $("btnMenu").addEventListener("click", () => $("menuPanel").classList.toggle("hidden"));
  $("btnClose").addEventListener("click", () => $("menuPanel").classList.add("hidden"));
  $("btnSave").addEventListener("click", () => { saveState(); toast("進度已儲存", "ok"); });
  $("btnReset").addEventListener("click", () => { if (confirm("確定重置所有進度？連AI API密鑰都會一齊清除。")) resetState(); });

  window.addEventListener("beforeunload", saveState);
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveState(); });
}

export function showGame() {
  $("loginScreen").classList.add("hidden");
  $("hud").classList.remove("hidden");
  renderPlanets();
}

export function hideLoading() {
  const el = $("loading");
  el.style.opacity = "0";
  setTimeout(() => el.remove(), 650);
}

export function renderPlanets() {
  const list = $("planetList");
  list.innerHTML = "";
  const testMode=TEST_MODE; // v55 公開網站 ?test=1 唔開
  (testMode?PLANETS:PLANETS.filter(p=>p.id===(state.boundPlanet||state.planetId))).forEach(p => {
    const locked = !testMode&&state.boundPlanet&&p.id!==state.boundPlanet;
    const chip = document.createElement("button");
    chip.className = "planet-chip" + (p.id === state.planetId ? " active" : "") + (locked ? " locked" : "");
    const season = seasonForPlanet(p); chip.innerHTML = `<span>${p.flag}</span>${locked ? "🔒 " + p.name : p.name} ${season.emoji}`; // 未解鎖顯示 🔒＋星球名（舊版「？？？」成排睇落似渲染甩漏）
    chip.title = locked ? "已綁定母星，唔可以跳星（機器人先去其他星）" : `${p.name} · ${p.language} · ${season.label}`;
    chip.addEventListener("click", () => {
      if (locked||(!testMode&&state.boundPlanet&&p.id!==state.boundPlanet)) { toast("已綁定母星，唔可以跳星；只有機器人去其他星", "warn"); return; }
      if (p.id === state.planetId) return;
      state.planetId = p.id;
      saveState();
      renderPlanets();
      onPlanetChange && onPlanetChange(p);
      refreshAssistant();
    });
    list.appendChild(chip);
  });
  const active = list.querySelector(".active");
  if (active) active.scrollIntoView({ inline: "center", block: "nearest" });
}

function stepPlanet(dir) { if(state.boundPlanet&&!TEST_MODE){toast("已綁定母星，唔可以跳星；只有機器人去其他星","warn");return;}
  const unlocked = PLANETS.filter(p => state.unlocked.includes(p.id));
  const i = unlocked.findIndex(p => p.id === state.planetId);
  const next = unlocked[(i + dir + unlocked.length) % unlocked.length];
  if (next && next.id !== state.planetId) {
    state.planetId = next.id;
    saveState();
    renderPlanets();
    onPlanetChange && onPlanetChange(next);
    refreshAssistant();
  }
}

export function refreshAssistant() {
  const { planet, assistant } = assistantFor(state.planetId);
  $("assistantName").textContent = assistant.name;
  $("assistantSpecies").textContent = assistant.species;
  window.dispatchEvent(new CustomEvent("aeno:assistant", { detail: assistant })); // v45 表情層跟星球助手換色/耳型
  setDialog(pickDialog("greet", planet, assistant));
  return { planet, assistant };
}

export function setDialog(text) { // v55 即時顯示，唔再慢一拍；長文可碌唔靜默截走
  const el = $("assistantDialog");
  el.style.opacity = "1"; el.textContent = text; el.title = text; el.scrollTop = 0;
}

export function refreshStats() {
  $("statAeno").textContent = Math.floor(state.testPts).toLocaleString();
  $("statCiv").textContent = "Lv." + state.civ;
  $("statPlanets").textContent = `${state.unlocked.length}/${PLANETS.length}`;
}

let toastTimer = null; const toastQueue55=[];
export function toast(msg, type = "") { // v55 排隊顯示，唔再後訊息靜默冚走前訊息；長訊息停耐啲
  if(/測試分/.test(msg)&&!/永不兌換/.test(msg)) msg+="（測試分無價值，永不兌換真AENO）";
  if(toastQueue55.length>=3) toastQueue55.shift();
  toastQueue55.push([msg,type]);
  if(toastTimer) return;
  const showNext=()=>{ const cur=toastQueue55.shift();
    if(!cur){ toastTimer=null; const el=$("toast"); if(el) el.className=""; return; }
    const el = $("toast"); if(!el){ toastTimer=null; return; }
    el.textContent = cur[0]; el.className = "show " + cur[1];
    toastTimer=setTimeout(showNext, Math.min(12000,Math.max(5000,Math.round((2000+[...cur[0]].length*220)*(cur[1]==="warn"?1.2:1))))); // v120大字停耐啲 };
  showNext();
}

export function showUnlock(planet) {
  toast(`🎉 解鎖新星球：${planet.name}（${planet.language}）`, "ok");
}
