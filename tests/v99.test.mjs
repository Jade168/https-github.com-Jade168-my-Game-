// v99 回歸：相機分模式/冬天影/雪地裝飾環/黑影跟主角/UI唔遮搖桿。源碼斷言+數值計算，唔改AENO上限。
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const main = read("js/main.js"), seasons = read("js/seasons.js"), world = read("js/world3d.js"),
  core = read("js/core34.js"), postfx = read("js/postfx.js"), css = read("style.css"),
  live94 = read("js/defense/live94.js"), index = read("index.html"), state = read("js/state.js");

test("v99 相機：跟隨polar50-75、總覽放開、直屏9.5、目標+1.0、minDistance5、重置掣", () => {
  assert.match(main, /followMin: 50, followMax: 75, overMin: 8, overMax: 88/);
  assert.match(main, /window\.innerHeight > window\.innerWidth \? 9\.5 : 8\.5/);
  assert.match(main, /targetOff: 1\.0/);
  assert.match(main, /controls\.minDistance = 5/);
  assert.match(main, /resetCamera99/);
  assert.match(index, /id="camReset99"/);
  assert.match(index, />v138</);
});

test("v99 冬天太陽仰角25°影長≤2.5倍、影盒±18跟主角", () => {
  const elev = +seasons.match(/winter:[\s\S]*?elev: (\d+)/)[1];
  assert.ok(elev >= 24 && elev <= 26, `elev=${elev}`);
  assert.ok(1 / Math.tan(elev * Math.PI / 180) <= 2.5, "影長倍數");
  assert.match(main, /key\.shadow\.camera\.left = -18/);
  assert.match(main, /key\.target\.position\.set\(sx/);
});

test("v99 雪地壓暗藍灰、裝飾環r24-42 instancing、bloom減", () => {
  assert.match(seasons, /ground: "#a9bed4"/);
  assert.match(world, /ring99\(36, 24, 42\)/);
  assert.match(world, /makeInstanced83\("pine", pines99\)/);
  assert.match(world, /v99_ring_rock/);
  assert.match(postfx, /UnrealBloomPass\([^)]*\),\.08,\.55,1\.0\)/);
});

test("v99 黑影：企邊格佔邊格取消r+4靜默限制、擴土重查、黑影≤0.35羽化金對比", () => {
  const claim = core.slice(core.indexOf("function claimAvatarTile98"), core.indexOf("function claimTile"));
  assert.doesNotMatch(claim, /territory\.r\+TILE74\) return/);
  assert.ok((core.match(/avatarTile98=""; claimAvatarTile98\(\)/g) || []).length >= 2, "兩條擴土路都重查");
  assert.match(core, /rgba\(8,12,28,0\.35\)/);
  assert.doesNotMatch(core, /rgba\(0,0,10,0\.55\)/);
  assert.match(core, /LinearFilter/);
  assert.match(core, /rgba\(255,190,60,0\.85\)/);
  // -3,6 中心距26.8，舊r=12時r+4=16會靜默唔佔；新版claim路徑冇半徑閘
  assert.ok(Math.hypot(-3 * 4, 6 * 4) > 16);
  assert.match(core, /S\.territory\.r=Math\.min\(44,S\.territory\.r\+2\); S\.territory\.expansions\+\+/); // 擴土註解食碼已修
});

test("v99 UI：城防掣唔遮搖桿、下一步/資源貼頂", () => {
  assert.match(live94, /#btnDefense94\{position:fixed;right:10px;top:calc\(372px/); // 右邊掣柱，左邊搖桿完全唔遮
  assert.doesNotMatch(live94, /#btnDefense94\{[^}]*bottom:calc\(198px/);
  assert.match(css, /#nextTask68\{top:calc\(54px/);
  assert.match(css, /#resBar68\{top:calc\(104px/);
});

test("v99 唔改AENO上限", () => {
  assert.match(state, /totalCap: 20000000/);
});

test("v99 AI API密鑰入口：主畫面常駐+總控+助手，遮掩只存本機", () => {
  assert.match(live94, /btnByok99\.textContent = "🔑AI API密鑰"/);
  assert.match(live94, /#btnByok99\{position:fixed;right:10px;top:calc\(316px/);
  assert.match(live94, /window\.__aenoOpenByok99 = openByok99/);
  assert.match(live94, /\["ai","🔑AI API密鑰"\]/);
  assert.match(live94, /id="byokKey98" type="password"/);
  assert.match(live94, /儲存AI API密鑰（遮掩·只存本機）/);
  assert.match(core, /assistByok99/);
  assert.match(core, /data-m74="byok">🔑 AI API密鑰設定/);
});

test("v99 audit: arena novice protection 60s + survival grade + simple settle", () => {
  assert.match(core, /novice99=\(st\.plays\|\|0\)<3/);
  assert.match(core, /arena\.novice99&&arena\.elapsed<60&&h\.hp-dmg<1/);
  assert.match(core, /Math\.floor\(survival99\/6\)/);
  assert.match(core, /存活 <b>/);
  assert.doesNotMatch(core, /arenaSettleSkills78/);
});
test("v99 audit: weekend action-based, anti build-demolish farm, palette unified", () => {
  assert.match(core, /timed99EventProg\(t\)<3/);
  assert.match(core, /built:S\.placed\.length/);
  assert.match(core, /cur:\(\)=>S\.placed\.length,need:1/);
  assert.match(core, /winter:\{sky:0x6f9fc8,fog:0xc9daec,ground:"#a9bed4"/);
});
