import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { treeOccludes144, recruitLabel143 } from "../js/defense/adventure101.js";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");

test("v144搖桿同行動掣390寬零重疊、搖桿≥96", () => {
  const s = read("js/defense/live94.js");
  const joy = s.match(/id="wildJoy104" style="position:fixed;left:(\d+)px;[^"]*width:(\d+)px;height:(\d+)px/);
  const act = s.match(/id="wildActions112" style="position:fixed;right:(\d+)px;[^"]*grid-template-columns:(\d+)px (\d+)px;gap:(\d+)px/);
  assert.ok(joy && act, "搵唔到搖桿/行動掣幾何");
  const [joyLeft, joyW, joyH] = joy.slice(1).map(Number);
  const [actRight, col1, col2, gap] = act.slice(1).map(Number);
  assert.ok(joyW >= 96 && joyH >= 96, "搖桿太細");
  const joyRight = joyLeft + joyW;
  const actLeft390 = 390 - actRight - (col1 + col2 + gap);
  assert.ok(actLeft390 >= joyRight + 8, `390寬重疊: 搖桿右緣${joyRight} 行動掣左緣${actLeft390}`);
  // 橫屏844寬一樣唔重疊、唔爆版
  assert.ok(844 - actRight - (col1 + col2 + gap) > joyRight);
  assert.match(s, /@media \(max-height:500px\)\{#wildJoy104\{width:96px!important/);
  // 四掣文字全可見:固定欄寬+nowrap,招攬最長標籤都入欄
  assert.match(s, /#wildActions112 button\{[^}]*white-space:nowrap/);
  assert.ok(col1 >= 120, "欄太窄,招攬-8標籤會俾遮");
  assert.equal(recruitLabel143(40, 0), "🍖招攬-8🎒");
});

test("v144鏡頭穿樹幹:只隱藏遮鏡頭嗰棵", () => {
  const cam = { x: 0, z: 21.4 }, hero = { x: 0, z: 14 }; // 鏡頭喺主角南7.4望北
  assert.equal(treeOccludes144(cam, hero, { x: 0.2, z: 18 }), true); // 正中間遮主角
  assert.equal(treeOccludes144(cam, hero, { x: 0.5, z: 20.5 }), true); // 貼鏡頭
  assert.equal(treeOccludes144(cam, hero, { x: 4.5, z: 18 }), false); // 側邊框景唔隱藏
  assert.equal(treeOccludes144(cam, hero, { x: 0, z: 8 }), false); // 主角身後唔隱藏
  assert.equal(treeOccludes144(cam, hero, { x: -6, z: 24 }), false); // 鏡頭後唔隱藏
  // hysteresis:已隱藏嘅樹要離遠啲先出返,防閃爍
  assert.equal(treeOccludes144(cam, hero, { x: 1.7, z: 18 }, false), false);
  assert.equal(treeOccludes144(cam, hero, { x: 1.7, z: 18 }, true), true);
  assert.equal(treeOccludes144(cam, hero, { x: 2.4, z: 18 }, true), false);
  const s = read("js/defense/live94.js");
  assert.equal((s.match(/trees144\.push/g) || []).length, 4); // 主佈置+近景,椰子/闊葉都收集
  assert.match(s, /fadeTrees144\(\); \/\/ v144鏡頭定好先判/);
  assert.match(s, /tr144\.visible=!hide144/);
});

test("v144招攬拒絕帶人名,唔寫死", () => {
  const s = read("js/defense/live94.js");
  assert.match(s, /const who144=wild104\.person132\?\.who\|\|"特別人物"; wildClearBeast105\(\); questAdvanceLive123\("personRelease",who144\+"：「……我仲未信你。/);
  assert.doesNotMatch(s, /"特別人物：「……我仲未信你。"/);
  assert.doesNotMatch(s, /黑衣人：「……我仲未信你/);
});

test("v144advHud血量同chip同一來源同步重繪", () => {
  const s = read("js/defense/live94.js");
  // adv.hp 係 st.advHp101 嘅 getter,單一來源
  assert.match(s, /get\(\)\{ return clampHp132\(st\.advHp101\); \}/);
  // 回血 tick 改血/滿血後即重繪 advHud,唔再停喺種子值
  assert.match(s, /if\(r\.hp!==Math\.round\(adv\.hp\)\)\{ adv\.hp=r\.hp; st\.advHp101=r\.hp; save94\(\); advHudRender\(\); \}/);
  assert.match(s, /render\(\); advHudRender\(\); return 0; \} \/\/ v144滿血即同步advHud/);
  // advHud 顯示用 adv.hp(同一來源)
  assert.match(s, /❤️\$\{Math\.max\(0,Math\.round\(adv\.hp\)\)\}/);
});

test("v144佔位主角VRM未好唔出浮槍,失敗出返", () => {
  const s = read("js/defense/live94.js");
  assert.match(s, /gun\.visible=false; \/\/ v144佔位公仔/);
  assert.match(s, /gun141\.visible=true; \/\/ v144VRM到咗先出槍/);
  assert.match(s, /\.catch\(\(\)=>\{ if\(hero\.userData\.gun117\) hero\.userData\.gun117\.visible=true; \}\)/);
});

test("v144版本sw", () => {
  assert.match(read("index.html"), />v146<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-146-undulating-tide3d/);
});
