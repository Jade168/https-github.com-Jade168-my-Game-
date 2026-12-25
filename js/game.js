// js/game.js — 遊戲邏輯：動作處理、經濟結算
import { assistantFor, pickDialog } from "./data.js";
import { state, addTestPts, issueSimAeno, saveState, currentPlanet, unlockNext, bindPlanet, tryLevelUp, civThreshold } from "./state.js";
import { refreshStats, setDialog, toast, showUnlock, renderPlanets } from "./ui.js";

export const handlers = {
  onAction,
  onLogin,
  onPlanetChange: null   // 由 main.js 注入（切換 3D 世界）
};

function onLogin(name) {
  if (!name) { toast("請輸入代號", "warn"); return; }
  state.player = name; bindPlanet(state.planetId); // v46 註冊首次綁定母星鎖死
  saveState();
  import("./ui.js").then(ui => { ui.showGame(); });
  refreshStats();
  refreshAssistantDialog();
  toast(`歡迎，${name}！`, "ok");
  window.dispatchEvent(new CustomEvent("aeno:login"));
}

export function refreshAssistantDialog() {
  const { planet, assistant } = assistantFor(state.planetId);
  setDialog(pickDialog("greet", planet, assistant));
}

const ACTION_CD={feed:60000,scan:120000,robot:300000,study:60000};
function onAction(action) {
  const cd=ACTION_CD[action]||0, now=Date.now();
  state.cooldownUntil=state.cooldownUntil||{};
  if(cd&&now-(state.cooldownUntil[action]||0)<cd){ toast(`冷卻中，${Math.ceil(((state.cooldownUntil[action]||0)-now)/1000)}秒後再試（防刷測試分）`,"warn"); return; }
  if(cd){ state.cooldownUntil[action]=now+cd; saveState(); }
  const { planet, assistant } = assistantFor(state.planetId);
  switch (action) {
    case "talk":
      setDialog(pickDialog("idle", planet, assistant));
      break;
    case "feed": {
      const got=addTestPts(12 * state.civ,"feed");
      setDialog(got>0?`${assistant.name} 食飽飽，開心咁叫咗一聲 ${assistant.emoji}（+${Math.floor(got)} 測試分，今日上限300）`
        :`${assistant.name} 食飽飽 ${assistant.emoji}（今日測試分已到300上限，唔再派；測試分唔係真AENO）`);
      toast(got>0?`+${Math.floor(got)} 測試分`:"今日測試分已到300上限", got>0?"ok":"warn");
      break;
    }
    case "scan": {
      const gain = (20 + Math.floor(Math.random() * 40)) * state.civ;
      const got=addTestPts(gain,"scan"); // v55 入每日300總上限，顯示實際入帳
      const led=issueSimAeno("fragment",1); // v64 掃描搵到1碎片單位×0.1，唔再用測試分數當AENO
      setDialog(`掃描 ${planet.name} 完成，測試分 +${Math.floor(got)}${got<gain?"（今日300上限截咗）":""}（發行帳碎片路入帳${led.amount}，第${led.era}期，今日已發${led.dayIssued}/${led.dayCap}，剩${led.dayRemaining}）`);
      toast(got>0?`掃描 +${Math.floor(got)} 測試分`:"今日測試分已到300上限", got>0?"ok":"warn");
      break;
    }
    case "build":
      // v35：建造交 core34 建造表（揀建築→放位→3D起），唔再扣100 測試分扮起好
      if (window.__aenoOpenBuild) window.__aenoOpenBuild();
      else toast("建造系統載入中，等陣再撳", "warn");
      break;
    case "robot": // v55 同名同效：直接開領地面板去到機器人行，唔淨係出字叫玩家自己搵
      setDialog("🤖 機器人派遣：研究機器人科技後抽資源20%作成本先出發。");
      if(window.__aenoOpenCore) window.__aenoOpenCore("coreRobotRow");
      else toast("領地系統載入中，等陣再撳", "warn");
      break;
    case "study": // v55 直接開去廣告/發音/聽歌行
      setDialog(pickDialog("study", planet, assistant));
      if(window.__aenoOpenCore) window.__aenoOpenCore("coreLearnRow");
      else toast("領地系統載入中，等陣再撳", "warn");
      break;
    case "mutate": // v54 底部掣接通領地DNA點系統，唔再只變色/免費連撳
      if (window.__aenoMutate) window.__aenoMutate();
      else setDialog(pickDialog("mutate", planet, assistant));
      break;
  }
  afterAction();
}

function afterAction() {
  if (tryLevelUp()) {
    toast(`✨ 文明升級！Lv.${state.civ}`, "ok");
    window.dispatchEvent(new CustomEvent("aeno:shot", { detail: "levelUp" }));
    const next = unlockNext();
    if (next) { renderPlanets(); showUnlock(next); }
    setDialog(`文明升到 Lv.${state.civ}！${next ? "新星球已解鎖！" : ""}`);
  }
  refreshStats();
  saveState();
}

// 每 3 秒自動結算（在線收益）
let tickTimer = null;
export function startTicking() {
  clearInterval(tickTimer);
  tickTimer = setInterval(() => {
    addTestPts(0.05 * state.civ * 3,"tick"); // 入每日300總上限
    afterAction();
  }, 3000);
}

export { civThreshold };
