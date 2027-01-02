// js/core34.js — v47-playfix：實玩修A-F 邊緣探索/人口招募/城牆環/任務紅點/離線彈窗/一鍵收集（v46-audit-fix：DNA每日/星球綁定/離線14日凍結/獸潮周期（v45 工人/黑洞（表情層 js/live2d.js）（v44 大改：3D黑影/格仔佔領買地/助手探索/星球差異碎片/交易所模擬/廣告發音（v43 格仔探索/建築佔地/變異入戰鬥（v42 機器人抽20%成本修正（v41 地基：助手工作單／測試分隔離／離線冪等／存檔統一（v38 領地／放置核心／獸潮射擊＋真建造＋科技樹＋動物助手自動工作（大綱第6條）
// v38：助手永遠自動收資源、半自動建造/升級/研究；玩家唔使每分鐘上線，離線助手照做（上限24小時），返嚟有工作報告。
// v36：育成唔係亂建——45億年前原始荒野起步，科技樹前置＋時代清單先解鎖建築（參考人類黎明/Civilization/AoE）。
// v34 病根：舊「建造」掣只扣100 AENO出字、領地同建造冇接、建築只係數字唔入場景，玩家唔知建咩。
// 獨立存檔 aeno_v3_core34，唔郁舊存檔；AENO 真幣／登入／母鑰成套排最後，呢度只派測試分。
import * as THREE from "three";
import { JOBS, defaultAlloc, sanitizeAlloc, adjustAlloc, autoAlloc, allocIdle, GATHER, buildSpeedMul } from "./workers.js";
import { state as mainState, addTestPts, loadState, issueSimAeno, previewSimAeno, aenoLedgerSummary, testPtsDailySummary, TEST_MODE } from "./state.js";
import { toast as uiToast } from "./ui.js";
import { cleanTimedBase98, cleanTimedWin98, timedDelta98, timedClaimed98, timedCanClaim98 } from "./defense/shared98.js"; // v98
import { DESTS101, inWild103 } from "./defense/adventure101.js"; // v103野外保護圈
import { makeStatic83, makeInstanced83, makeSkinned83, whenModels83, modelReady83 } from "./models83.js";
import { makeBeastArch28, preloadAllBeast28, modelReady28 } from "./models28.js"; // v173小遊戲八物種，失敗跌返wolf83
import { envPreset141, makeSkyDome141, applyRenderer141, makeSun141, isSoftwareGl141, terrainHeight146, makeUndulatingGround146, makeRidge146 } from "./env.js"; // v146起伏+獸潮真場景
import { createPlayer } from "./player3d.js"; // v146獸潮真VRM企城牆 // v141射擊場明亮日間 // v83 Bob模型（載入失敗/未載完自動用返舊外觀） // v55 統一toast排隊，唔再互相冚走 // v53 測試分單一真相（同main同一module實例）
const KEY = "aeno_v3_core34";
const BUILDINGS = [
  { id:"house", name:"房屋·高樓", icon:"🏠", desc:"人口上限（升級向高樓發展）", tech:"fire", base:{wood:60,stone:40}, foot:0.8 }, // v61 屋唔使咁大：佔地1.6→1.0，版圖細都起到，靠升級向高樓要人口
  { id:"lumber", name:"伐木場", icon:"🪵", desc:"木材產出", tech:"stoneTools", base:{wood:40,stone:20}, foot:1.25 },
  { id:"quarry", name:"採石場", icon:"🪨", desc:"石材產出", tech:"stoneTools", base:{wood:60}, foot:1.25 },
  { id:"farm", name:"農田", icon:"🌾", desc:"糧食產出", tech:"agriculture", base:{wood:50}, foot:1.55 },
  { id:"warehouse", name:"倉庫", icon:"📦", desc:"儲存上限", tech:"pottery", base:{wood:70,stone:50}, foot:1.4 },
  { id:"wall", name:"城牆", icon:"🧱", desc:"完整度100%觸發獸潮", tech:"masonry", base:{stone:90,iron:20}, foot:1.0 },
  { id:"ironmine", name:"鐵礦場", icon:"⛏️", desc:"鐵產出", tech:"bronze", base:{wood:80,stone:60}, foot:1.4 },
  { id:"lab", name:"研究所", icon:"🔬", desc:"研究加速", tech:"writing", base:{wood:90,stone:70,iron:30}, foot:1.35 },
  { id:"market", name:"市集", icon:"🏪", desc:"金幣稅收", tech:"pottery", base:{wood:80,stone:40}, foot:1.35 },
  { id:"factory", name:"工廠", icon:"🏭", desc:"商品金幣產出（要工人開工）", tech:"engineering", base:{stone:120,iron:80}, foot:1.7 },
  { id:"barracks", name:"保安所·兵營", icon:"🛡️", desc:"保安駐守，獸潮減傷", tech:"masonry", base:{wood:90,stone:70}, foot:1.4 },
  { id:"arsenal", name:"兵工廠", icon:"⚒️", desc:"鍛造武器，獸潮增傷（要兵工）", tech:"bronze", base:{stone:100,iron:60}, foot:1.5 },
  { id:"watchtower", name:"瞭望塔", icon:"🗼", desc:"保安預警，擴土探索加速", tech:"masonry", base:{wood:70,stone:50}, foot:1.1 },
  { id:"sawmill", name:"鋸木廠", icon:"🪚", desc:"木材加工加成（近伐木場更勁）", tech:"engineering", base:{wood:100,iron:40}, foot:1.55 },
];
// v166 建築身份卡：每棟一句人話＋招牌加成（第一批真生效：伐木森林/鋸木加工/研究所專心；兵營減傷用返security58唔重複第二套）
const IDENTITY166={
 house:{flavor:"人住得好，先有人做嘢",synergy:"升級向高樓，人口上限大升"},
 lumber:{flavor:"靠山食山，近森林斬得快",synergy:"招牌：企森林格產量+15%（併入相鄰封頂+40%）"},
 quarry:{flavor:"石頭係文明地基",synergy:"近兵工廠/工廠相鄰加成"},
 farm:{flavor:"有糧先有人口",synergy:"近倉庫/市集相鄰加成"},
 warehouse:{flavor:"爆倉就係浪費",synergy:"倉容跟人口放大，加工訂單消化原料"},
 wall:{flavor:"牆滿，獸就嚟",synergy:"完整度100%觸發獸潮，保安駐守減傷"},
 ironmine:{flavor:"鐵係工業入場券",synergy:"近兵工廠/工廠相鄰加成"},
 lab:{flavor:"研究完嗰刻，全村專心",synergy:"招牌：研究完成工人專心採集+20%，5分鐘"},
 market:{flavor:"有人就有稅收",synergy:"近房屋/農田相鄰加成"},
 factory:{flavor:"加工先有金幣",synergy:"要工人開工，近市集/倉庫加成"},
 barracks:{flavor:"保安唔使自己做",synergy:"招牌：保安駐守獸潮減傷（現有減傷，唔疊第二套）"},
 arsenal:{flavor:"武器決定守唔守得住",synergy:"兵工駐守獸潮增傷"},
 watchtower:{flavor:"睇得遠，先避得開",synergy:"保安預警，擴土探索加速"},
 sawmill:{flavor:"原木變木板，先值錢",synergy:"招牌：每座相鄰伐木場加工速度+8%（上限+24%）"},
};
function forestTile166(x,z){ const gx=Math.round(x/4),gz=Math.round(z/4); return Math.abs(gx*7+gz*13)%4===0; } // 同exploreTile森林格公式，零效能負擔
function sawProcessMul166(){ const mills=S.placed.filter(p=>p.type==="sawmill"); if(!mills.length) return 1;
  let best=0; for(const m of mills){ const n=S.placed.filter(q=>q.type==="lumber"&&Math.hypot(m.x-q.x,m.z-q.z)<7).length; best=Math.max(best,Math.min(3,n)*.08); }
  return 1+best; } // v166 鋸木加工+8%/相鄰伐木，上限+24%，幫清木頭爆倉唔再生木產量
function focusMul166(){ return (S.focus166Until&&Date.now()<S.focus166Until)?1.2:1; } // v166 研究所專心採集+20%限時，唔係永久疊爆
function signature166(id){ const t=IDENTITY166[id]||{flavor:"",synergy:""}; let now="";
  if(id==="lumber"){ const n=S.placed.filter(p=>p.type==="lumber"&&forestTile166(p.x,p.z)).length; now=n?`而家${n}座喺森林格，+15%生效中（封頂+40%）`:"而家未有伐木場企森林格"; }
  else if(id==="sawmill"){ const m=sawProcessMul166(); now=m>1?`而家加工速度+${Math.round((m-1)*100)}%生效中`:"而家未有相鄰伐木場"; }
  else if(id==="lab"){ now=focusMul166()>1?`專心採集+20%生效中，剩${Math.ceil((S.focus166Until-Date.now())/1000)}秒`:"研究完成即觸發5分鐘專心"; }
  else if(id==="barracks"){ now=`而家減傷${Math.round(security58().def*100)}%（保安${security58().guards}人）`; }
  return {flavor:t.flavor,synergy:t.synergy,now}; }
// v74 格仔對齊（Peter真機：虛格同實格唔同、撳佔領對唔上）：全遊戲只用一套格座標。
// 一格=4單位，格(gx,gz)中心=(gx*4,gz*4)，邊界中心±2。黑影/探索閃格/佔領金框/選格/建造吸附全部跟呢套，唔再各計各。
const TILE74=4, TILE_MIN74=-11, TILE_MAX74=11;
const tileKey74=(gx,gz)=>gx+","+gz;
const tileCenter74=(gx,gz)=>({x:gx*TILE74,z:gz*TILE74});
const tileAt74=(x,z)=>({gx:Math.max(TILE_MIN74,Math.min(TILE_MAX74,Math.round(x/TILE74))),gz:Math.max(TILE_MIN74,Math.min(TILE_MAX74,Math.round(z/TILE74)))});
let tileSel74=null; // 玩家親手撳揀嗰格；探索/佔領掣只做呢格，唔偷偷做第二格
// 科技樹：前置未研究唔准跳級；兩條早期路線（生產 stoneTools / 糧食 agriculture）畀玩家揀
// v90 Peter糾正：科技8日完全開發唔合理。按遊戲幾十年拉長、越後越長——公開基準現實1日=遊戲10年，
// 全鏈約52.4現實日=約524遊戲年（機械5日=50年、機器人14日=140年、量子30日=300年）；研究所加速封頂快一倍，最快全鏈約26日。
// 真流速分段減速追2066、倍率保密唔估，呢度只係公開顯示換算。舊存檔已研究唔刪唔降，新玩家跟新時間。
const TECHS = [
  { id:"fire", name:"用火", icon:"🔥", req:[], secs:0, cost:{}, unlock:"茅屋·房屋", desc:"領袖帶住量子飾品喺45億年前荒野點起第一堆火" },
  { id:"stoneTools", name:"石器工具", icon:"🪓", req:["fire"], secs:600, cost:{wood:60,food:40}, unlock:"伐木場、採石場", desc:"打磨石斧石鎬，先可以穩定攞木同石" },
  { id:"agriculture", name:"原始農業", icon:"🌱", req:["fire"], secs:1800, cost:{food:80,wood:50}, unlock:"農田", desc:"由採集狩獵轉去種糧，人口先養得起" },
  { id:"pottery", name:"製陶儲糧", icon:"🏺", req:["agriculture"], secs:7200, cost:{stone:100,food:80}, unlock:"倉庫", desc:"陶罐存糧存水，物資唔再放天生天養" },
  { id:"masonry", name:"砌石工程", icon:"🧱", req:["stoneTools","pottery"], secs:21600, cost:{stone:250,wood:120}, unlock:"城牆、保安所·兵營、瞭望塔", desc:"砌石圍牆，獸潮嚟先有得上牆射擊" },
  { id:"bronze", name:"青銅冶煉", icon:"🥉", req:["masonry"], secs:86400, cost:{stone:600,food:400,gold:600}, unlock:"鐵礦場、兵工廠", desc:"冶煉金屬，開礦場攞鐵起高階建築" },
  { id:"writing", name:"文字記錄", icon:"📜", req:["pottery"], secs:172800, cost:{food:600,gold:800}, unlock:"研究所、市集", desc:"有文字先有研究同交易，文明成形" },
  { id:"engineering", name:"機械工程", icon:"⚙️", req:["bronze","writing"], secs:432000, cost:{iron:900,stone:1200,gold:3000}, unlock:"工廠、鋸木廠", desc:"機械生產，工廠出商品賺金幣" },
  { id:"robotics", name:"機器人科技", icon:"🤖", req:["engineering"], secs:1209600, cost:{iron:3000,gold:12000}, unlock:"機器人派遣強化（後續）", desc:"機器人代探索其他星球" },
  { id:"quantum", name:"量子科技", icon:"◈", req:["robotics"], secs:2592000, cost:{iron:6000,gold:30000}, unlock:"FTL／黑洞科技（後續）", desc:"追平2066前嘅終極科技，高階要用AENO（安全套最後）" },
  // v91 武器線（Peter補充：科技唔單止建築，仲有冷兵器熱兵器，越後越難）：可選支線，唔阻主線時代；
  // 每項增傷疊加落獸潮同射擊場，研發時間/成本/材料越後越長越貴（公開基準現實1日=遊戲10年）
  { id:"stoneSpear", name:"⚔️石矛（冷兵器）", icon:"🗡️", req:["stoneTools"], secs:1200, cost:{wood:80,stone:40}, atk:.05, unlock:"獸潮/射擊場傷害+5%", desc:"石矛狩獵守城，冷兵器起點" },
  { id:"bow", name:"⚔️弓箭（冷兵器）", icon:"🏹", req:["stoneSpear","agriculture"], secs:10800, cost:{wood:200,food:100}, atk:.08, unlock:"獸潮/射擊場傷害+8%", desc:"弓箭遠程，城牆上射得更遠" },
  { id:"bronzeBlade", name:"⚔️青銅劍（冷兵器）", icon:"⚔️", req:["bronze","bow"], secs:172800, cost:{iron:200,gold:500}, atk:.12, unlock:"獸潮/射擊場傷害+12%", desc:"兵工廠鍛青銅劍，保安換裝" },
  { id:"steelBlade", name:"⚔️鋼刀鍛造（冷兵器）", icon:"🗡️", req:["bronzeBlade","writing"], secs:345600, cost:{iron:600,gold:1500}, atk:.15, unlock:"獸潮/射擊場傷害+15%", desc:"鋼刀利過青銅，鍛造工藝成形" },
  { id:"gunpowder", name:"🔥火藥（熱兵器）", icon:"🧨", req:["engineering","steelBlade"], secs:604800, cost:{iron:1000,gold:4000}, atk:.20, unlock:"獸潮/射擊場傷害+20%", desc:"火藥出現，冷兵器時代開始過去" },
  { id:"firearms", name:"🔥火槍（熱兵器）", icon:"🔫", req:["gunpowder"], secs:1209600, cost:{iron:2000,gold:8000}, atk:.25, unlock:"獸潮/射擊場傷害+25%", desc:"火槍列裝，射擊場武器威力大升" },
  { id:"automatic", name:"🔥自動武器（熱兵器）", icon:"💥", req:["firearms"], secs:1814400, cost:{iron:4000,gold:16000}, atk:.30, unlock:"獸潮/射擊場傷害+30%", desc:"自動武器連射，獸潮火力壓制" },
  { id:"energyWeapon", name:"🔥能量武器（熱兵器）", icon:"🚀", req:["quantum","automatic"], secs:2592000, cost:{iron:8000,gold:40000}, atk:.40, unlock:"獸潮/射擊場傷害+40%", desc:"量子能量武器，追向2066嘅終極火力" },
];
const weaponAtk91=()=>TECHS.filter(t=>t.atk&&hasTech(t.id)).reduce((a,t)=>a+t.atk,0); // v91 武器線增傷疊加（全研發+155%）
// 時代清單：科技＋已起建築齊先升時代，唔可以直衝科技跳過成個時代
const ERAS = [
  { name:"原始荒野", age:"約45億年前起步", tech:[], build:{} },
  { name:"石器聚落", age:"遠古荒野", tech:["stoneTools"], build:{lumber:1} },
  { name:"農耕村落", age:"遠古荒野", tech:["agriculture","pottery"], build:{farm:1,warehouse:1} },
  { name:"青銅城邦", age:"文明萌芽", tech:["masonry","bronze"], build:{wall:1,ironmine:1} },
  { name:"文明市鎮", age:"文明成形", tech:["writing"], build:{lab:1,market:1} },
  { name:"工業城市", age:"工業時代", tech:["engineering"], build:{factory:1} },
  { name:"機器人時代", age:"未來科技", tech:["robotics"], build:{} },
  { name:"量子文明", age:"追向2066", tech:["quantum"], build:{} },
];
const RES = [["wood","木","🪵"],["stone","石","🪨"],["iron","鐵","🔩"],["food","糧","🌾"],["gold","金幣","🪙"]];
// v67 加工鏈（資源去處）：木→木板（鋸木廠）、石→石磚（工廠）、糧→乾糧（工廠）；高階升級要加工品，爆倉原料有出路
const GOODS67={plank:["木板","🪵‍⬛","wood","sawmill"],brick:["石磚","🧱","stone","factory"],ration:["乾糧","🍞","food","factory"]};
const costIcon67=k=>(RES.find(r=>r[0]===k)||[])[2]||(GOODS67[k]||[])[1]||k;
const spendable67=k=>GOODS67[k]?(S.goods?.[k]||0):(S.res[k]||0)+(k==="gold"?0:(S.overflow?.[k]||0)); // 溢出都係自己資源，升級可以直接用，唔俾倉容卡死無限升級
// v60 物種/材料前置：研究科技要真材料，工人去採集先有，唔係撳掣就有
const MATS60={flint:["燧石","🪨","stone","採石"],seed:["種子","🌱","food","農作"],clay:["黏土","🏺","stone","採石"],
 fiber:["植物纖維","🌿","food","農作"],copper:["銅礦","🟠","iron","採礦"],quartz:["石英","💎","stone","採石"]};
const TECH_MAT60={stoneTools:{flint:3},agriculture:{seed:3},pottery:{clay:8},masonry:{clay:20,flint:10},
 writing:{fiber:30},bronze:{copper:30},engineering:{copper:120,quartz:60},robotics:{copper:160,quartz:240},quantum:{quartz:600},
 stoneSpear:{flint:6},bow:{fiber:20},bronzeBlade:{copper:60},steelBlade:{copper:100},gunpowder:{quartz:80},firearms:{quartz:120},automatic:{quartz:240},energyWeapon:{quartz:800}}; // v90 材料成本跟時代升，後期科技要大量物種材料，唔再幾粒就研發成功
const matNeed60=id=>TECH_MAT60[id]||{};
const matText60=id=>Object.entries(matNeed60(id)).map(([k,v])=>`${MATS60[k][1]}${MATS60[k][0]} ${Math.floor(S.mats[k]||0)}/${v}（派${MATS60[k][3]}工人採集）`).join("、");
const matLack60=id=>Object.entries(matNeed60(id)).filter(([k,v])=>(S.mats[k]||0)<v)
  .map(([k,v])=>`${MATS60[k][1]}${MATS60[k][0]}缺${Math.ceil(v-(S.mats[k]||0))}，派${MATS60[k][3]}工人去採集`).join("；");
const BEASTS = [
  {name:"影狼", en:"Shadow Wolf", emoji:"🐺", hp:30, spd:14, dmg:4},
  {name:"岩豬", en:"Rock Boar", emoji:"🐗", hp:55, spd:9, dmg:7},
  {name:"疾風豹", en:"Gale Leopard", emoji:"🐆", hp:42, spd:20, dmg:5},
  {name:"甲蟲獸", en:"Beetle Beast", emoji:"🪲", hp:80, spd:7, dmg:9},
  {name:"獸王·夜魘", en:"Nightmare King", emoji:"👹", hp:260, spd:6, dmg:18, king:true},
];
let S = null;
// v75 每座建築獨立等級（Peter真機：工廠11級新起又11級係bug）：placed[].lv先係嗰座真等級，
// 新起一律Lv.1；S.lv[type]只保留做「同類最高Lv」摘要/舊存檔相容，唔再代表每一座。
function placedOf75(id){ return S.placed.filter(pl=>pl.type===id); }
function instLv75(pl){ return Math.max(1,Math.floor(+pl?.lv)||1); }
function maxLv75(id){ const ls=placedOf75(id).map(instLv75);
  if(id==="house") ls.push(Math.max(1,S.lv.house||2)); // 起始茅屋等級存喺S.lv.house
  return ls.length?Math.max(...ls):Math.max(0,S.lv[id]||0); }
function syncTypeLv75(id){ if(id!=="house") S.lv[id]=maxLv75(id); return maxLv75(id); }
function effLv75(id){ const ls=placedOf75(id).map(instLv75); // 同級n座=舊式sqrt(n)*lv^.65；新Lv1只加少少，唔食老本
  return ls.length?Math.sqrt(ls.reduce((a,lv)=>a+Math.pow(lv,1.3),0)):0; }
function lowestInst75(id){ const ls=placedOf75(id); return ls.length?ls.reduce((a,pl)=>instLv75(pl)<instLv75(a)?pl:a,ls[0]):null; }
function lvList75(id){ const ls=placedOf75(id).map(instLv75);
  if(id==="house") return `起始Lv.${Math.max(1,S.lv.house||2)}${ls.length?"＋新屋"+ls.map(l=>"Lv."+l).join("/"):""}`;
  return ls.length?ls.map(l=>"Lv."+l).join("/"):"未起"; }
function fresh(){ return {
  schemaVersion:3, settlementId:0, lastSettledAt:Date.now(), overflow:{},
  res:{wood:400,stone:300,iron:100,food:400,gold:600}, // v53 開局小調：800太富，改400/300/100/400/金600（舊存檔唔受影響）
  lv:{house:2,farm:0,lumber:0,quarry:0,ironmine:0,warehouse:0,wall:0,lab:0,market:0,factory:0,barracks:0,arsenal:0,watchtower:0,sawmill:0},
  tech:{fire:true}, research:null, // v36 科技樹：只有用火，建築要研究先解鎖
  workers:4, pop:{recruited:0,lastRecruitAt:0}, quests:{claimed:{}}, offline47:null, tutorialSeen:false, wallSegs:Array(16).fill(0), workerAlloc:defaultAlloc(), blackhole:{stage:0,helpers:0,migratedAt:0,appliedAt:0}, wallPct:0, testPts:0, tideWins:0, tideCooldownUntil:0, tideNextAt:Date.now()+72*3600000, tideCycleMs:72*3600000, frozenReturnAt:0,
  placed:[], built:0, territory:{r:12,expansions:0,owned:null, explored:["0,0","1,0","-1,0","0,1","0,-1","1,1","1,-1","-1,1","-1,-1","2,0","-2,0","0,2","0,-2","2,1","2,-1","-2,1","-2,-1","1,2","1,-2","-1,2","-1,-2","3,0","-3,0","0,3","0,-3"]}, dna:{points:0,gen:0,traits:[],seed:Math.floor(Math.random()*1e9),lastAt:Date.now()}, robots:{missions:{},daily:{day:"",got:0}}, // v35 玩家親手放嘅建築 [{type,x,z,rot,lv}]，重開照樣喺場景
  fragments:0, goods:{plank:0,brick:0,ration:0}, mats:{flint:2,seed:2,clay:0,fiber:0,copper:0,quartz:0}, market:{day:"",vol:0}, learn:{day:"",ad:0,pron:0,word:0,song:0,fragEx:0,pronCdUntil:0,lastPronFeedback:""}, assistant:{mode:"auto",autoDispatch:true,order:null,log:[],trips:0,built:0,upgraded:0,researched:0,collected:{},lastCollect:0,lastWork:0,report:"助手永遠自動收集；建造/升級等主人工作單"}, // v38 大綱第6條動物助手
  dailyGuard:null, tideDaily:null, guardian171:null, guardianGate171:null, // v171守護獸王認主(唔佔助手) placedArchive:[], lastTick:Date.now(), createdAt:Date.now()
};}
function load(){ let parsed=null;
  try{ const r=localStorage.getItem(KEY); if(r) parsed=JSON.parse(r); }
  catch{ try{localStorage.setItem(KEY+"_corrupt_"+Date.now(),localStorage.getItem(KEY)||"");}catch{} }
  if(parsed&&+parsed.schemaVersion>3){ S=Object.assign(fresh(),parsed); S.readOnly=true; return; }
  S=parsed?Object.assign(fresh(),parsed):fresh();
  S.res=Object.assign(fresh().res,S.res); S.lv=Object.assign(fresh().lv,S.lv);
  if(!Array.isArray(S.placed)) S.placed=[];
  { const valid=S.placed.filter(pl=>pl&&BUILDINGS.some(b=>b.id===pl.type)&&Number.isFinite(+pl.x)&&Number.isFinite(+pl.z))
      .map(pl=>({...pl,x:+pl.x,z:+pl.z,rot:Number.isFinite(+pl.rot)?+pl.rot:0,lv:Math.max(1,Math.min(10000,Math.floor(+pl.lv)||1))}));
    if(!Array.isArray(S.placedArchive)) S.placedArchive=[];
    if(valid.length>200){ S.placedArchive.push(...valid.slice(200)); // v53 超200唔靜默刪：入檔案庫保留紀錄，面板有數
      S.migrationNote=`建築${valid.length}座超上限200，${valid.length-200}座已入檔案庫保留（唔刪）`; }
    S.placed=valid.slice(0,200); }
  if(S.research&&(!TECHS.some(t=>t.id===S.research.id)||!Number.isFinite(+S.research.doneAt))) S.research=null; if(typeof S.built!=="number") S.built=S.placed.length;
  if(!S.tech||typeof S.tech!=="object") S.tech={fire:true}; S.tech.fire=true;
  if(!S.assistant||typeof S.assistant!=="object") S.assistant=fresh().assistant;
  S.assistant=Object.assign(fresh().assistant,S.assistant);
  if(!Array.isArray(S.assistant.log)) S.assistant.log=[];
  if(!S.assistant.collected||typeof S.assistant.collected!=="object") S.assistant.collected={};
  if(!("research" in S)) S.research=null;
  // 舊存檔遷移：已有建築自動補返對應科技，永不刪功能/建築
  for(const b of BUILDINGS){ if((S.lv[b.id]||0)>0||S.placed.some(p=>p.type===b.id)){
    let t=TECHS.find(x=>x.id===b.tech); const grant=x=>{ if(!x||S.tech[x.id])return; x.req.forEach(r=>grant(TECHS.find(y=>y.id===r))); S.tech[x.id]=true; }; grant(t); } }
  // v39 存檔消毒＋統一版本
  S.schemaVersion=3; if(!S.overflow||typeof S.overflow!=="object") S.overflow={};
  for(const k in S.res) S.res[k]=Number.isFinite(+S.res[k])?Math.max(0,+S.res[k]):0;
  for(const k in S.lv) S.lv[k]=Number.isFinite(+S.lv[k])?Math.max(0,Math.min(10000,Math.floor(+S.lv[k]))):0; // v67 無限升級（大綱第10條），唔再100封頂
  S.testPts=Number.isFinite(+S.testPts)?Math.max(0,+S.testPts):0;
  if(!S.testPtsMerged){ // v53 併分原子：經state唯一入口（先確保主檔已載入結算，唔會被覆寫沖走）
    loadState(); if(S.testPts>0) addTestPts(S.testPts,"migration"); // 舊分併入豁免每日上限
    S.testPts=0; S.testPtsMerged=true; }
  if(!S.pop||typeof S.pop!=="object") S.pop={recruited:Math.max(0,(4+Math.max(0,(S.lv.house||2)-2)*2)-4),lastRecruitAt:0}; // v47 舊工人全保留，房屋只加人口上限
  S.pop.recruited=Math.max(0,Math.floor(+S.pop.recruited)||0); S.pop.lastRecruitAt=Number.isFinite(+S.pop.lastRecruitAt)?+S.pop.lastRecruitAt:0;
  if(!S.quests||typeof S.quests!=="object"||!S.quests.claimed) S.quests={claimed:{}};
  if(!Array.isArray(S.wallSegs)||S.wallSegs.length!==16) S.wallSegs=Array(16).fill(Math.round(S.wallPct||0));
  S.wallSegs=S.wallSegs.map(v=>Math.max(0,Math.min(100,Math.round(+v)||0)));
  if(S.wallSegs.every(v=>v===0)&&(+S.wallPct||0)>0) S.wallSegs=Array(16).fill(Math.round(S.wallPct)); // 舊檔只有wallPct，遷移16段
  for(const b of BUILDINGS) syncTypeLv75(b.id); // v75 舊座保留原Lv，新座Lv1，S.lv只做最高摘要
  syncWorkers47();
  // v45 工人分配：舊檔冇就預設，總和 clamp ≤ 工人上限，唔清檔唔刪建築
  S.workerAlloc=sanitizeAlloc(S.workerAlloc&&typeof S.workerAlloc==="object"?S.workerAlloc:defaultAlloc(),S.workers);
  if(!S.blackhole||typeof S.blackhole!=="object") S.blackhole={stage:0,helpers:0,migratedAt:0,appliedAt:0};
  S.blackhole.stage=Math.max(0,Math.min(4,Math.floor(+S.blackhole.stage)||0));
  S.blackhole.helpers=S.blackhole.stage>=4?3:0;
  S.blackhole.migratedAt=Number.isFinite(+S.blackhole.migratedAt)?+S.blackhole.migratedAt:0;
  S.blackhole.appliedAt=Number.isFinite(+S.blackhole.appliedAt)?+S.blackhole.appliedAt:0;
  if(!S.mats||typeof S.mats!=="object") S.mats={flint:3,seed:3,clay:2,fiber:2,copper:0,quartz:0}; // v60 舊存檔補材料唔卡死
  for(const k of ["flint","seed","clay","fiber","copper","quartz"]) S.mats[k]=Number.isFinite(+S.mats[k])?Math.max(0,+S.mats[k]):0;
  if(S.assistant.autoDispatch===undefined) S.assistant.autoDispatch=true;
  if(!S.dispatch60){ S.dispatch60=true; if(S.assistant.mode==="stop"&&!S.assistant.order) S.assistant.mode="auto"; } // v60 助手自動派工建造，唔再等工作單先郁
  if(!S.assistant.order||typeof S.assistant.order!=="object") S.assistant.order=null;
  { const o=S.assistant.order;
    if(o&&(!Number.isFinite(+o.budget)||!Number.isFinite(+o.expiresAt))){ S.assistant.order=null; }
    else if(o){ o.budget=Math.max(0,Math.min(900,+o.budget)); o.spent=Math.max(0,Math.min(o.budget,+o.spent||0));
      o.createdAt=Number.isFinite(+o.createdAt)?+o.createdAt:Math.max(0,o.expiresAt-24*3600000); } }
  // v55 工作單喺離線期間到期都保留到離線結算完（按有效時段計），唔再一載入就全失；
  // 冇工作單先停建造，收集永遠自動
  if(!S.assistant.order&&S.assistant.mode!=="collect"&&!S.assistant.autoDispatch) S.assistant.mode="stop"; // v60 自動派工唔俾舊邏輯打返stop
  if(!S.territory||typeof S.territory!=="object") S.territory={r:12,expansions:0};
  S.territory.r=Math.max(12,Math.min(44,+S.territory.r||12)); // v48 領土上限44
  S.territory.expansions=Math.max(0,Math.floor(+S.territory.expansions||0));
  if(!Array.isArray(S.territory.explored)) S.territory.explored=["0,0","1,0","-1,0","0,1","0,-1","1,1","1,-1","-1,1","-1,-1","2,0","-2,0","0,2","0,-2","2,1","2,-1","-2,1","-2,-1","1,2","1,-2","-1,2","-1,-2","3,0","-3,0","0,3","0,-3"];
  S.territory.explored=[...new Set(S.territory.explored.filter(k=>/^-?\d+,-?\d+$/.test(k)))]; // v53 唔slice刪紀錄（全圖529格封頂）
  if(!S.territory.explored.includes("0,0")) S.territory.explored.push("0,0");
  if(!Array.isArray(S.territory.owned)) S.territory.owned=[...S.territory.explored]; // 舊檔已探索格視為已佔領，唔刪建築
  S.territory.owned=[...new Set(S.territory.owned.filter(k=>/^-?\d+,-?\d+$/.test(k)&&S.territory.explored.includes(k)))];
  if(!S.territory.owned.includes("0,0")) S.territory.owned.push("0,0");
  { const wildTile103=k=>{ const [gx,gz]=k.split(",").map(Number); return inWild103(gx*4,gz*4)
      && !S.placed.some(pl=>Math.hypot(pl.x-gx*4,pl.z-gz*4)<=8); }; // v103舊檔目的地格還原野外(有建築嗰格保留唔刪)
    S.territory.explored=S.territory.explored.filter(k=>k==="0,0"||!wildTile103(k));
    S.territory.owned=S.territory.owned.filter(k=>k==="0,0"||!wildTile103(k)); }
  S.fragments=Math.max(0,Math.floor(+S.fragments)||0);
  if(!S.market||typeof S.market!=="object") S.market={day:"",vol:0};
  if(!S.goods||typeof S.goods!=="object") S.goods={plank:0,brick:0,ration:0}; // v67 舊存檔補加工品，唔刪任何嘢
  for(const k in GOODS67) S.goods[k]=Number.isFinite(+S.goods[k])?Math.max(0,+S.goods[k]):0;
  if(!S.learn||typeof S.learn!=="object") S.learn={day:"",ad:0,pron:0,word:0,song:0,fragEx:0,pronCdUntil:0,lastPronFeedback:""};
  S.learn.song=Math.max(0,Math.floor(+S.learn.song)||0); S.learn.fragEx=Math.max(0,Math.floor(+S.learn.fragEx)||0);
  S.learn.pronCdUntil=Number.isFinite(+S.learn.pronCdUntil)?+S.learn.pronCdUntil:0;
  if(typeof S.learn.lastPronFeedback!=="string") S.learn.lastPronFeedback="";
  if(!S.assistant.collectDay||typeof S.assistant.collectDay!=="object") S.assistant.collectDay={day:"",total:0};
  if(!S.dna||typeof S.dna!=="object") S.dna={points:0,gen:0,traits:[],seed:Math.floor(Math.random()*1e9)};
  if(!Array.isArray(S.dna.traits)) S.dna.traits=[];
  S.dna.points=Math.max(0,Math.floor(+S.dna.points)||0); S.dna.gen=Math.max(0,Math.floor(+S.dna.gen)||0);
  S.dna.seed=Number.isFinite(+S.dna.seed)&&+S.dna.seed>0?Math.floor(+S.dna.seed)%2147483648:1234567;
  S.dna.lastAt=Number.isFinite(+S.dna.lastAt)&&+S.dna.lastAt>0?+S.dna.lastAt:Date.now(); // v53 只進唔退，撥鐘唔重領DNA
  S.dna.traits=S.dna.traits.filter(t=>t&&typeof t.trait==="string"); // v55 舊traits同程序生成紀錄都保留，唔刪存檔
  // v163 舊存檔冇pending當null；有就驗證候選形狀，壞檔唔入帳唔刪traits
  if(!S.dna.pending||!Array.isArray(S.dna.pending.options)||!S.dna.pending.options.length||!S.dna.pending.options.every(o=>o&&typeof o.trait==="string"&&o.genome&&o.params)) S.dna.pending=null;
  S.dna.hue=Number.isFinite(+S.dna.hue)?((+S.dna.hue)%360+360)%360:((S.dna.traits[S.dna.traits.length-1]||{}).hue||160);
  S.wallPct=Math.max(0,Math.min(100,+S.wallPct||0)); S.tideWins=Math.max(0,Math.floor(+S.tideWins)||0);
  S.tideCooldownUntil=Number.isFinite(+S.tideCooldownUntil)?+S.tideCooldownUntil:0;
  if(!S.robots||typeof S.robots!=="object") S.robots={missions:{},daily:{day:"",got:0}};
  if(!S.robots.missions) S.robots.missions={}; if(!S.robots.daily) S.robots.daily={day:"",got:0};
  for(const i in S.robots.missions){ const m=S.robots.missions[i];
    if(!m||!Number.isFinite(+m.doneAt)||!["wood","stone","iron","food"].includes(m.res)) delete S.robots.missions[i];
    else m.loot=Math.max(0,Math.min(400,Math.floor(+m.loot)||0)); }
  { const now0=Date.now(); // v53 createdAt消毒：NaN/未來/太舊一律重置做而家，eraBonus唔爆
    if(!Number.isFinite(+S.createdAt)||+S.createdAt>now0||+S.createdAt<1577836800000) S.createdAt=now0; }
  if(!S.dailyGuard||typeof S.dailyGuard!=="object") S.dailyGuard=null;
  if(!S.tideDaily||typeof S.tideDaily!=="object") S.tideDaily=null;
  // v171 舊存檔冇守護獸王當null；有就消毒，壞檔唔刪其他紀錄
  for(const k171 of ["guardian171","guardianGate171"]){ const g171=S[k171];
    S[k171]=(g171&&typeof g171==="object"&&typeof g171.name==="string")?{name:g171.name.slice(0,40),hue:Number.isFinite(+g171.hue)?((+g171.hue)%360+360)%360:280,gen:Math.max(0,Math.floor(+g171.gen)||0),rarity:typeof g171.rarity==="string"?g171.rarity.slice(0,8):"獸王",at:Number.isFinite(+g171.at)?+g171.at:Date.now(),blood171:Math.max(0,Math.floor(+g171.blood171)||0),mut171:Math.max(0,Math.min(99,Math.floor(+g171.mut171)||0)),mutStage171:Math.max(0,Math.floor(+g171.mutStage171)||0),flesh171:Math.max(0,Math.floor(+g171.flesh171)||0)}:null; }
  S.mutCore171=Math.max(0,Math.floor(+S.mutCore171)||0); // v171異變晶核(小遊戲特定物品)
  checkResearchSilent();
  // 離線冪等：lastSettledAt 唯一結算點，先推進＋存檔先派，reload/多分頁/改時間唔重複領；上限24小時
  const now=Date.now(), from=Number.isFinite(+S.lastSettledAt)?+S.lastSettledAt:(Number.isFinite(+S.lastTick)?+S.lastTick:now);
  if(!Number.isFinite(+S.tideNextAt)||+S.tideNextAt<=0) S.tideNextAt=now+72*3600000; // v46 獸潮周期遷移
  const frozen=(now-from)>14*86400000; // v46 離線>14日凍結：資源停更唔結算，回歸獎勵一次
  const mins=frozen?0:Math.max(0,Math.min((now-from)/60000,24*60));
  S.lastSettledAt=Math.max(from,now); S.settlementId=(S.settlementId||0)+1; S.lastTick=now;
  const _before47={res:{...S.res},built:S.assistant.built,up:S.assistant.upgraded,explored:(S.territory.explored||[]).length,owned:(S.territory.owned||[]).length};
  if(frozen){ S.frozenReturnAt=now; S.res.food=Math.min(cap(),S.res.food+200); S.res.gold+=300; S.assistant.report="離線超過14日領土已凍結保護，回歸獎勵糧+200金+300，資源重新開始"; }
  save();
  let _gross112={...S.res};
  if(mins>1){ produce(mins); _gross112={...S.res}; assistantOffline(mins); }
  if(mins>=10||frozen){ const gain={},gross112={},spent112={};
    for(const k in S.res){ const d=Math.floor(S.res[k]-(_before47.res[k]||0)); if(d) gain[k]=d;
      const g=Math.max(0,Math.floor(_gross112[k]-(_before47.res[k]||0))); if(g) gross112[k]=g;
      const sp=Math.max(0,Math.floor(_gross112[k]-S.res[k])); if(sp) spent112[k]=sp; }
    S.offline47={settlementId:S.settlementId,mins:Math.round(mins),frozen,gain,gross112,spent112,built:S.assistant.built-_before47.built,
      upgraded:S.assistant.upgraded-_before47.up,explored:(S.territory.explored||[]).length-_before47.explored,
      owned:(S.territory.owned||[]).length-_before47.owned,report:S.assistant.report||""}; }
  if(S.assistant.order&&Date.now()>=S.assistant.order.expiresAt) S.assistant.mode="stop"; // 到期保留已用紀錄，唔靠stop重置
  save(); }
function save(){ if(S.readOnly||sessionStorage.getItem("aeno_resetting")) return;
  // v55 多分頁防覆寫：寫入前對帳，防刷欄位只進唔退（每日上限/獸潮獎勵/學習次數/工作單已用）
  try{ const raw=localStorage.getItem(KEY), stored=raw?JSON.parse(raw):null;
    if(stored&&typeof stored==="object"&&(+stored._rev||0)>(+S._rev||0)){
      if(stored.dailyGuard&&S.dailyGuard&&(stored.dailyGuard.seq||0)>(S.dailyGuard.seq||0)) S.dailyGuard=stored.dailyGuard;
      if(stored.tideDaily&&S.tideDaily&&stored.tideDaily.day===S.tideDaily.day){
        for(const k of ["pts","gold","food","dna"]) S.tideDaily[k]=Math.max(+S.tideDaily[k]||0,+stored.tideDaily[k]||0);
        S.tideDaily.earlyX2Used=!!(S.tideDaily.earlyX2Used||stored.tideDaily.earlyX2Used); }
      if(stored.learn&&S.learn&&stored.learn.day===S.learn.day)
        for(const k of ["ad","pron","song","fragEx"]) S.learn[k]=Math.max(+S.learn[k]||0,+stored.learn[k]||0);
      const so=stored.assistant&&stored.assistant.order, mo=S.assistant&&S.assistant.order;
      if(so&&mo&&so.createdAt===mo.createdAt) mo.spent=Math.max(+mo.spent||0,+so.spent||0);
      if(stored.assistant&&stored.assistant.collectDay&&S.assistant.collectDay
        &&stored.assistant.collectDay.day===S.assistant.collectDay.day)
        S.assistant.collectDay.total=Math.max(+S.assistant.collectDay.total||0,+stored.assistant.collectDay.total||0);
      S.lastSettledAt=Math.max(+S.lastSettledAt||0,+stored.lastSettledAt||0);
      if(stored.guardian171&&!S.guardian171) S.guardian171=stored.guardian171; // v174野外認主唔俾主城save沖走
      if(stored.guardianGate171&&!S.guardianGate171) S.guardianGate171=stored.guardianGate171;
    }
    S._rev=Math.max(+S._rev||0,stored?(+stored._rev||0):0)+1;
  }catch{ S._rev=(+S._rev||0)+1; }
  try{localStorage.setItem(KEY,JSON.stringify(S));}catch{} }
// v55 storage同步：另一分頁存咗較新版，呢邊採用（放置/獸潮進行中唔打斷，靠save對帳兜底）
addEventListener("storage",e=>{ if(e.key!==KEY||!e.newValue||!S||S.readOnly||placing||tide) return;
  try{ const incoming=JSON.parse(e.newValue);
    if(incoming&&(+incoming._rev||0)>(+S._rev||0)){
      const placedSig=JSON.stringify(S.placed||[]);
      S=Object.assign(fresh(),incoming);
      if(panel&&panel.classList.contains("open")) render();
      if(JSON.stringify(S.placed||[])!==placedSig) rebuildPlaced();
      renderExpandBar(); }
  }catch{} });
// v62 資源同時間計清楚（Peter）：公開基準現實1日=遊戲10年（真流速母鑰機密，呢度只用公開基準顯示）
// 現實1分鐘=2.54遊戲日，現實1小時=152遊戲日≈0.42遊戲年，現實1日=10遊戲年，離線24小時上限=10遊戲年
const GAME_DAYS_PER_REAL_MIN=10*365/1440; // 2.535
const gameDaysOf=realMins=>realMins*GAME_DAYS_PER_REAL_MIN;
const gameTimeText62=realMins=>{ const d=gameDaysOf(realMins); return d>=365?`約${Math.round(d/365).toLocaleString("en-US")}遊戲年`:`約${Math.round(d)}遊戲日`; };
// 倉容跟人口走：每人250單位存糧存料（約夠全體食/用一段遊戲時間），倉庫等級再放大；舊式1000係4人份，人口上200倉容自動上50000，唔再爆倉假象
const cap=()=>{ const wl=effLv75("warehouse"), top=maxLv75("warehouse"), base=Math.max(1000,250*(S.workers||4));
  const oldCap=base*(1+wl)*Math.pow(1.06,Math.max(0,wl-20));
  const lvEff=Math.max(wl,top); // v170 單倉向高空擴容：用最高單倉真實等級計，1間升到Lv10勁過亂起4間（舊存檔只升唔跌）
  const vertCap=base*(1+lvEff)*Math.pow(1.18,Math.min(Math.max(0,lvEff-1),19))*Math.pow(1.08,Math.max(0,lvEff-20));
  return Math.round(Math.max(oldCap,vertCap)); }; // v75/v170 倉容隨單倉向高空大幅增加
// v53 拆Lv52倉容死結：Lv≤20同舊式一樣，之後倉容1.06倍/級快過升級成本1.10倍嘅底數增長起點，
// Lv52倉容約34萬>升級成本約5.7萬，Lv100倉容約1060萬>成本約554萬，唔再死結。
function claimOverflow(silent){ let got=0; if(!S.overflow) return 0;
  for(const k in S.overflow){ const lim=k==="gold"?999999:cap(), room=Math.max(0,lim-S.res[k]);
    const take=Math.min(room,Math.floor(S.overflow[k]||0)); if(take>0){ S.res[k]+=take; S.overflow[k]-=take; got+=take; }
    if(S.overflow[k]<=0) delete S.overflow[k]; }
  if(!silent){ if(got){ save(); render(); toast34(`📦 領回滿倉溢出 +${got}`); }
    else if(Object.keys(S.overflow||{}).length) toast34("📦 倉庫仲係滿，領唔回溢出：先用資源或升級倉庫擴容，溢出唔會消失");
    else toast34("📦 而家冇滿倉溢出可領"); }
  return got; }
// v47 人口：房屋=人口上限，招募先加工人（大綱第12條統一）
// v61 房屋向高樓發展（Peter）：一幢樓人口2/4→20→200都唔出奇。升級房屋=成批屋升一級形態，
// 佔地唔變（屋縮細咗），人口靠向上要，唔使版圖大先養到人。舊存檔人口上限只升唔跌（取舊式同新式大者）。
const HOUSE_TIERS61=[ // [最高Lv, 名, 每幢人口, 層數]
 [2,"茅屋",2,1],[5,"木屋",4,2],[9,"石屋",10,3],[14,"樓房",20,5],[24,"高樓",60,9],[100,"摩天大樓",200,16]];
function houseTier61(lv=S.lv.house||2){ return HOUSE_TIERS61.find(t=>lv<=t[0])||HOUSE_TIERS61.at(-1); }
function houseTierName61(){ const t=houseTier61(maxLv75("house")); return `最高${t[1]}（嗰幢住${t[2]}人·${t[3]}層）`; }
function popCap47(){ const lv=S.lv.house||2;
  const old=Math.max(4+Math.max(0,lv-2)*2, lv<=12?2*lv:24+4*(lv-12)) + builtCount("house")*2;
  const perHouse=START_HOUSES*houseTier61(lv)[2]+placedOf75("house").reduce((a,pl)=>a+houseTier61(instLv75(pl))[2],0);
  return Math.max(old, perHouse); } // v75 每幢屋按自己Lv住人：新屋Lv1茅屋2人，唔會新起即變摩天200人；舊上限只升唔跌
function syncWorkers47(){ if(!S.pop) S.pop={recruited:0,lastRecruitAt:0};
  S.workers=Math.min(popCap47(),4+S.pop.recruited);
  if(S.workerAlloc) S.workerAlloc=sanitizeAlloc(S.workerAlloc,S.workers); }
function recruitCost47(){ const n=S.pop?S.pop.recruited:0; return {food:40+20*n,gold:10+5*n}; } // v66 Widelands式：基本人口唔用稀缺金幣卡死
function recruitPop47(silent=false){ syncWorkers47();
  if(isStarving()){ if(!silent) toast34("🌾 饑荒中：糧食見底，唔招募新人；先起農田/分配農作工人"); return false; }
  if(S.workers>=popCap47()){ if(!silent) toast34(`👷 人口已滿 ${S.workers}/${popCap47()}，升級房屋向高樓發展加人口`); return false; }
  if(Date.now()-(S.pop.lastRecruitAt||0)<30000){ if(!silent) toast34("👷 招募冷卻中，30秒一個防刷"); return false; }
  const c=recruitCost47(); if(!canAfford(c)){ if(!silent) toast34("👷 招募要 "+costText(c)); return false; }
  pay(c); S.pop.recruited++; S.pop.lastRecruitAt=Date.now(); syncWorkers47(); save(); render();
  if(!silent) toast34(`👷 招募成功！人口 ${S.workers}/${popCap47()}，去工人分配分工`); return true; }
// v47 城牆段：16段沿領土邊界，每段血量，wallPct=平均（唯一真相同步）
let _wallPctSeen47=null;
function syncWallSegs47(){ if(!Array.isArray(S.wallSegs)||S.wallSegs.length!==16) S.wallSegs=Array(16).fill(Math.round(S.wallPct));
  const avg=S.wallSegs.reduce((a,b)=>a+b,0)/16;
  if(_wallPctSeen47!==null&&Math.abs(S.wallPct-_wallPctSeen47)>0.6&&Math.abs(avg-S.wallPct)>0.6){ // 外部改 wallPct（起牆/獸潮）→ 平均分佈到各段；修段改 avg 唔算
    let total=Math.round(S.wallPct*16); S.wallSegs=S.wallSegs.map(()=>{ const v=Math.max(0,Math.min(100,total)); total-=v; return v; });
    // 平均分佈唔好集中頭段：重排均勻
    const base=Math.floor(S.wallPct), rem=Math.round((S.wallPct-base)*16);
    S.wallSegs=Array.from({length:16},(_,i)=>Math.min(100,base+(i<rem?1:0))); }
  S.wallPct=Math.round(S.wallSegs.reduce((a,b)=>a+b,0)/16*10)/10; _wallPctSeen47=S.wallPct; }
function repairWall47(){ if(!hasTech("masonry")){ toast34("🔒 先研究砌石工程起城牆"); return false; }
  syncWallSegs47(); const i=S.wallSegs.indexOf(Math.min(...S.wallSegs));
  if(S.wallSegs[i]>=100){ toast34("🧱 城牆16段全部滿血"); return false; }
  if(S.res.stone<40){ toast34("🧱 修復最弱段要 🪨40"); return false; }
  S.res.stone-=40; S.wallSegs[i]=Math.min(100,S.wallSegs[i]+80); syncWallSegs47(); save(); render(); updateWallRing47();
  toast34(`🧱 修復城牆第${i+1}段到${S.wallSegs[i]}%，完整度${Math.floor(S.wallPct)}%`); return true; }
const eraBonus=()=>{ const days=Math.max(0,(Date.now()-(Number.isFinite(+S.createdAt)?+S.createdAt:Date.now()))/86400000); return Math.max(0,0.5-days*0.01); }; // 時代加成封頂+50%逐漸降至0
function bhMul(){ return S.blackhole&&S.blackhole.stage>=4?1.15:1; } // 黑洞移民後產出+15%（模擬，唔掂真AENO）
const FOOD_PER_WORKER=0.5; // 糧食消耗：0.5/人/現實分鐘 = 0.20/人/遊戲日 = 72/人/遊戲年（v62按遊戲時間講明）
function isStarving(){ // v55 糧食見底＋淨消耗＝饑荒：產出打七折、招募停、助手停收集（唔死人唔刪檔）
  return S.res.food<=0.5 && (8*(builtCount("farm")>0?Math.pow(effLv75("farm"),0.65):0)
    +GATHER.food*((S.workerAlloc||{}).food||0))*(1+eraBonus())*bhMul() < FOOD_PER_WORKER*S.workers; }
// v58 相鄰加成（P4）：建築擺位有決策，近啱鄰居產出加成，封頂+40%，永遠唔係前置唔死鎖
const ADJ58={lumber:{sawmill:.25,house:-.1},farm:{warehouse:.2,market:.15},quarry:{arsenal:.2,factory:.15},
 ironmine:{arsenal:.25,factory:.15},market:{house:.2,farm:.1,market:-.1},factory:{market:.15,warehouse:.15},
 barracks:{wall:.2,watchtower:.15},arsenal:{ironmine:.15,barracks:.15}};
function adjBonus58(id){ const mine=S.placed.filter(p=>p.type===id); if(!mine.length||!ADJ58[id]) return 0;
  let best=0; for(const p of mine){ let b=(id==="lumber"&&forestTile166(p.x,p.z))?.15:0; // v166 森林+15併入相鄰總封頂+40，唔另外乘爆
    for(const q of S.placed){ if(q===p) continue; const d=Math.hypot(p.x-q.x,p.z-q.z);
      if(d<7&&ADJ58[id][q.type]) b+=ADJ58[id][q.type]*(d<4.5?1:.5); }
    best=Math.max(best,b); }
  return Math.max(-.2,Math.min(.4,best)); }
// v58 資源綁工人勞動：建築冇工人開工就冇產出，唔係系統跌落嚟；每加1工人顯示產出
const JOB_OF58={lumber:"wood",quarry:"stone",farm:"food",ironmine:"iron",market:"gold",factory:"gold",sawmill:"wood"};
function laborMul58(id){ const job=JOB_OF58[id]; if(!job) return 1;
  const need=Math.max(1,builtCount(id)), have=(S.workerAlloc||{})[job]||0;
  return Math.min(1,have/need); }
function security58(){ const guards=(S.workerAlloc||{}).guard||0, smiths=(S.workerAlloc||{}).smith||0;
  const def=Math.min(.5, guards*.04 + builtCount("barracks")*.06*Math.min(1,guards/Math.max(1,builtCount("barracks"))) + builtCount("watchtower")*.03);
  const atk=Math.min(2.2, smiths*.05 + builtCount("arsenal")*.08*Math.min(1,smiths/Math.max(1,builtCount("arsenal"))) + weaponAtk91()); // v91 兵工增傷+武器線增傷疊加
  return {guards,smiths,def,atk}; }
function rates(){ const b=(1+eraBonus())*bhMul()*(isStarving()?0.7:1), a=S.workerAlloc||defaultAlloc();
  const half164=id=>S.placed.some(pl=>pl.type===id&&pl.upDoneAt&&upPct162(pl.upStartAt,pl.upDoneAt,pl.upFrom)>=50)?1.05:1; // v164升級50%半完成加成+5%，完成轉正
  const f166=focusMul166(); const g=id=>builtCount(id)>0?Math.pow(effLv75(id),0.65)*laborMul58(id)*(1+adjBonus58(id))*half164(id)*(id==="market"||id==="factory"?1:f166):0; // v166專心只加採集生產，唔加金幣 // v75 產出按每座Lv合計
  return { wood:(6*g("lumber")+3*g("sawmill")+f166*GATHER.wood*(a.wood||0))*b,
           stone:(5*g("quarry")+f166*GATHER.stone*(a.stone||0))*b,
           iron:(3*g("ironmine")+(hasTech("bronze")?f166*GATHER.iron*(a.iron||0):0))*b,
           food:(8*g("farm")+f166*GATHER.food*(a.food||0))*b-FOOD_PER_WORKER*S.workers,
           gold:(Math.sqrt(S.workers)*0.05*GAME_DAYS_PER_REAL_MIN*[0.5,0.75,1,1.25,1.5,2,2.5,3][Math.max(0,ERAS.indexOf(currentEra()))]*(isStarving()?0.5:1)+(4*g("market")+8*g("factory"))*b+GATHER.gold*(a.gold||0)) }; }
 // v66 借開源育成計法自己重寫，按Aeno流速換算（現實1日=遊戲10年，1現實分鐘=2.54遊戲日）：
 // 人口稅0.05/人/遊戲日（糧耗0.20/人/遊戲日嘅四分一，唔照搬人家月稅），按時代階段校準
 // （蠻荒0.5→石器0.75→農耕1→青銅1.25→市鎮1.5→工業2→機器人2.5→量子3；大綱幾十億年前分段減速追到2066，
 // 真倍率母鑰機密唔估，階段係公開時代進度唔係真流速），人口開方遞減防高樓200人爆發，
 // 饑荒減半；市集未起都有基本稅收。糧木石鐵照工人勞動產出，唔改原產出率。
function processGoods67(mins){ // v67 加工鏈食過剩原料：只加工貼近爆倉嗰部分，唔搶正常建設用料；要加工建築＋工人開工
  if(!S.goods) S.goods={plank:0,brick:0,ration:0};
  const c=cap();
  for(const [gk,[, ,raw,bld]] of Object.entries(GOODS67)){
    if(builtCount(bld)===0) continue;
    const labor=laborMul58(bld); if(labor<=0) continue;
    const excess=Math.max(0,(S.res[raw]||0)+(S.overflow?.[raw]||0)-c*0.55);
    if(excess<=0) continue;
    const rawUse=Math.min(excess, c*0.35, mins*(6+3*Math.sqrt(builtCount(bld)))*labor*(gk==="plank"?sawProcessMul166():1)); // v166鋸木相鄰加工加速 // 每分鐘加工量有限，離線一次最多食倉容35%
    if(rawUse<=0) continue; // v169 修：舊 rawUse<3 會跳過晒在線每秒tick（0.1~0.3<3），搞到在線完全唔自動加工
    let left=rawUse; const fromRes=Math.min(left,S.res[raw]||0); S.res[raw]-=fromRes; left-=fromRes;
    if(left>0&&S.overflow?.[raw]){ S.overflow[raw]=Math.max(0,S.overflow[raw]-left); if(S.overflow[raw]<=0.001) delete S.overflow[raw]; }
    S.goods[gk]+=rawUse/3; } } // 3原料→1加工品
function produce(mins){ claimOverflow(true); const r=rates(), c=cap(); processGoods67(mins);
  { const a=S.workerAlloc||{}; // v60 工人採集物種材料：採石出燧石黏土石英、農作出種子纖維、採礦出銅礦
    const add=(k,v)=>{ S.mats[k]=Math.min(999,(S.mats[k]||0)+v); };
    add("flint",(a.stone||0)*0.35*mins); add("clay",(a.stone||0)*0.3*mins); add("quartz",(a.stone||0)*0.12*mins);
    add("seed",(a.food||0)*0.35*mins); add("fiber",(a.food||0)*0.3*mins); add("copper",(a.iron||0)*0.35*mins+(a.stone||0)*0.08*mins); } // v71 銅礦採石副產，唔使等青銅先有銅研究青銅（死結） // 有位先領回溢出，唔靜默丟
  for(const k in r){ const lim=k==="gold"?999999:c;
    // v67 離線收益封頂倉容50%（金幣300）：離線唔再一次爆幾萬溢出；倉容增長慢過產出，玩家要作取捨（升級/加工/賣）
    const gain=mins>30?Math.min(r[k]*mins,k==="gold"?300:c*0.5):r[k]*mins;
    const raw=S.res[k]+gain;
    if(raw>lim) S.overflow[k]=Math.min(Math.max(S.overflow[k]||0,c*0.5),(S.overflow[k]||0)+(raw-lim)); // 新溢出封頂倉容50%，舊溢出紀錄保留唔刪
    S.res[k]=Math.max(0,Math.min(lim,raw)); } }
function costOf(b,fromLv){ const l=Math.max(1,fromLv??(lowestInst75(b.id)?instLv75(lowestInst75(b.id)):(b.id==="house"?Math.max(1,S.lv.house||2):1))); // v75 升級價按嗰座現Lv計，唔按同類最高Lv
  const m=Math.pow(1.35,Math.min(l-1,9))*Math.pow(1.18,Math.min(Math.max(0,l-10),20))*Math.pow(1.08,Math.max(0,l-30)), o={}; // v67 無限升級成本曲線每級×1.18，永遠差少少先買得起
  for(const k in b.base) o[k]=Math.ceil(b.base[k]*m); o.gold=Math.ceil(30*m); // 金幣做目標軸：升級金成本跟曲線升
  if(l>=8){ const g=Math.ceil((l-7)*3*Math.pow(1.12,Math.min(l-8,22))*Math.pow(1.05,Math.max(0,l-30))); // v67 高階升級要加工品，加工鏈先有意義
    if(["house","lumber","sawmill","farm"].includes(b.id)) o.plank=g;
    if(["house","warehouse","wall","barracks","watchtower","lab","market","factory","arsenal","ironmine","quarry"].includes(b.id)) o.brick=g;
    if(["farm","house","barracks"].includes(b.id)) o.ration=Math.ceil(g/2); }
  return o; }
// 起一座新建築價：同類起得越多越貴（唔同升級價撈亂，表上面寫明）
function newCost(b){ const n=S.placed.filter(p=>p.type===b.id).length, m=Math.pow(1.25,n), o={};
  for(const k in b.base) o[k]=Math.ceil(b.base[k]*m);
  if(!["house","farm","lumber","quarry","warehouse","market"].includes(b.id)) o.gold=Math.ceil(20*m);
  return o; } // v66 Widelands式：基本建築只收材料唔收金幣，起市集本身唔會俾金幣卡死；進階建築先收金幣
const costText=c=>Object.entries(c).map(([k,v])=>`${costIcon67(k)}${v}`).join(" ");
const canAfford=c=>Object.entries(c).every(([k,v])=>spendable67(k)>=v);
const lackText=c=>Object.entries(c).filter(([k,v])=>spendable67(k)<v).map(([k,v])=>costIcon67(k)+Math.ceil(v-spendable67(k))+(GOODS67[k]?`(${GOODS67[k][0]}，${GOODS67[k][3]==="sawmill"?"鋸木廠":"工廠"}加工)`:"")).join(" "); // v48 灰掣寫缺幾多，v67加工品寫明邊度加工
const lackSuffix=c=>canAfford(c)?"":"（缺 "+lackText(c)+"）";
let assistantActing=false;
function pay(c){ for(const k in c){ if(GOODS67[k]){ S.goods[k]=Math.max(0,(S.goods[k]||0)-c[k]); continue; }
    let left=c[k]; const fromRes=Math.min(left,S.res[k]||0); S.res[k]-=fromRes; left-=fromRes;
    if(left>0&&S.overflow?.[k]) S.overflow[k]=Math.max(0,S.overflow[k]-left); } // v67 先用倉內、再用溢出
  if(assistantActing&&S.assistant.order) S.assistant.order.spent=(S.assistant.order.spent||0)+Object.values(c).reduce((a,b)=>a+b,0); }
function orderActive(){ const o=S.assistant.order;
  return !!(o&&(Date.now()<o.expiresAt||_offlineOrderOverride)&&(o.spent||0)<o.budget&&assistMode()!=="stop"); }
const techOf=id=>TECHS.find(t=>t.id===id);
const hasTech=id=>!!(S.tech&&S.tech[id]);
const buildingUnlocked=b=>hasTech(b.tech);
const builtCount=id=>S.placed.filter(p=>p.type===id).length;
// v50 房屋一致性：起始營地有2座茅屋（畫面村屋），lv.house=2 對應呢2座；
// 玩家新起房屋先入 placed。顯示座數=起始2+新起，人口上限跟房屋等級，唔再出現「已起0座但滿人口」。
const START_HOUSES=2;
const houseCount=()=>START_HOUSES+builtCount("house");
function currentEra(){ let cur=ERAS[0];
  for(const e of ERAS){ if(e.tech.every(hasTech)&&Object.entries(e.build).every(([id,n])=>builtCount(id)>=n||maxLv75(id)>=n&&builtCount(id)>0)) cur=e; else if(e!==ERAS[0]) break; }
  return cur; }
function nextEraHint(){ const i=ERAS.indexOf(currentEra()); if(i>=ERAS.length-1) return "已到量子文明";
  const e=ERAS[i+1], miss=[];
  e.tech.forEach(t=>{ if(!hasTech(t)) miss.push("研究"+techOf(t).name); });
  Object.entries(e.build).forEach(([id,n])=>{ if(builtCount(id)<n) miss.push("起"+BUILDINGS.find(b=>b.id===id).name); });
  return `下一時代「${e.name}」：${miss.join("、")||"就快到"}`; }
// ---------- v168 時代里程碑皮膚＋開工禮＋研究加速（包入2×封頂，唔動真AENO，舊存檔懶初始化） ----------
const ERA_SKINS168=[
  {id:"auto",name:"跟隨時代",minEra:0,halo:null,roof:null},
  {id:"hearth",name:"原始火光",minEra:0,halo:0xff9a3c,roof:0xc2542b},
  {id:"bronze",name:"青銅曜金",minEra:2,halo:0xffcf5c,roof:0xb8862b},
  {id:"industrial",name:"工業琥珀",minEra:4,halo:0x66e0ff,roof:0x3f6e8a},
  {id:"quantum",name:"量子極光",minEra:6,halo:0x66ffe0,roof:0x2b8a82},
];
const ERA_GIFTS168=[
  {era:1,wood:80,stone:60,food:60,gold:80},
  {era:2,wood:140,stone:100,food:120,gold:150},
  {era:3,wood:220,stone:180,iron:80,gold:260},
  {era:4,wood:320,stone:260,iron:160,gold:420},
  {era:5,wood:480,stone:380,iron:280,gold:700},
  {era:6,wood:650,stone:520,iron:450,gold:1200},
  {era:7,wood:900,stone:750,iron:700,gold:2000},
];
function eraMilestoneEnsure168(){
  if(!S.eraMilestones168||typeof S.eraMilestones168!=="object") S.eraMilestones168={claimed:{},skin:"auto"};
  if(!S.eraMilestones168.claimed||typeof S.eraMilestones168.claimed!=="object") S.eraMilestones168.claimed={};
  if(!ERA_SKINS168.some(x=>x.id===S.eraMilestones168.skin)) S.eraMilestones168.skin="auto";
  return S.eraMilestones168;
}
function activeEraSkin168(){
  const m=eraMilestoneEnsure168(), eraIdx=Math.max(0,ERAS.indexOf(currentEra()));
  const chosen=ERA_SKINS168.find(x=>x.id===m.skin);
  if(chosen&&eraIdx>=chosen.minEra) return chosen;
  return ERA_SKINS168[0];
}
function setEraSkin168(id){
  const sk=ERA_SKINS168.find(x=>x.id===id), eraIdx=Math.max(0,ERAS.indexOf(currentEra()));
  if(!sk||eraIdx<sk.minEra){ toast34("🎨 未到呢個時代，未解鎖此皮膚"); return false; }
  eraMilestoneEnsure168().skin=id; save(); buildCoreHearth167(true); rebuildPlaced(); renderList72();
  toast34(`🎨 已套用時代皮膚：${sk.name}（純外觀，唔影響數值）`); return true;
}
function claimEraGift168(){
  const m=eraMilestoneEnsure168(), eraIdx=Math.max(0,ERAS.indexOf(currentEra()));
  let got=0; const sum={};
  for(const g of ERA_GIFTS168){
    if(g.era>eraIdx||m.claimed[g.era]) continue;
    m.claimed[g.era]=Date.now(); got++;
    for(const k of ["wood","stone","iron","food","gold"]) if(g[k]){
      const c169=cap(), lim=k==="gold"?999999:c169, raw=(S.res[k]||0)+g[k];
      if(raw>lim){ S.overflow[k]=Math.min(Math.max(S.overflow[k]||0,c169*0.5),(S.overflow[k]||0)+(raw-lim)); }
      S.res[k]=Math.min(lim,raw);
      sum[k]=(sum[k]||0)+g[k];
    }
  }
  if(!got){ toast34("🎁 目前時代開工禮已領晒，升下一時代再有新禮包"); return false; }
  save(); render(); renderList72();
  toast34(`🎁 領取時代開工禮（${got}檔）：${costText(sum)}（唔派AENO）`); flyReward57(`🎁 時代禮`); return true;
}
function eraResearchMul168(){ return Math.max(0,ERAS.indexOf(currentEra()))>=2?1.1:1; } // v168 研究時間-10%，嚴格包入2×總封頂入面
function researchSecs(t){ const lab=maxLv75("lab"); const div=Math.min(2,(1+Math.min(0.64,lab*0.08))*buildSpeedMul(S.workerAlloc||{})*eraResearchMul168()); return Math.max(60,Math.round(t.secs/div)); } // v88 研究所/工人/時代里程碑加速封頂最多快一倍，唔再Lv高就幾分鐘研發完量子科技
function researchDurText88(secs){ const real=secs>=365*86400?`約${(secs/(365*86400)).toFixed(1)}現實年`:secs>=86400?`約${(secs/86400).toFixed(secs%86400?1:0)}日`:secs>=3600?`約${(secs/3600).toFixed(secs%3600?1:0)}小時`:secs>=60?`約${Math.round(secs/60)}分鐘`:`約${secs}秒`;
  return `${real}（${gameTimeText62(secs/60)}）`; } // v88/v89 按遊戲時間顯示：公開基準現實1日=遊戲10年（真流速分段減速追2066、倍率保密，呢度只係公開換算）
// v89 建築升級計時（Peter糾正：唔係封頂7日，升得高時間越長；遊戲追到2066，高級升級要幾十年遊戲時間）：
// 時間比計清楚——公開基準現實1日=遊戲10年，所以現實2.8日=28遊戲年、5.7日=57遊戲年、12.2日=122遊戲年。
// 無封頂、每級必定耐過上一級；增長率分段放緩（Lv<30每級×1.30、30-39×1.15、40-59×1.08、60+×1.05），
// 唔用單一1.30衝到Lv50要266現實日嗰種失控數。例：Lv1→2約1分鐘、Lv20約2.4小時（約1遊戲年）、Lv30約1.4日（14遊戲年）、
// Lv35約2.8日（28遊戲年）、Lv40約5.7日（57遊戲年）、Lv50約12.2日（122遊戲年）、Lv60約26.4日（264遊戲年）、Lv100約186日（約1,858遊戲年）。
// 升級期間嗰座唔可以再升，夠鐘先真正升Lv；助手同手動同一套。
const upgradeSecs88=fromLv=>{ let secs=60; for(let lv=1;lv<Math.max(1,fromLv);lv++) secs*=lv<30?1.30:lv<40?1.15:lv<60?1.08:1.05; return Math.round(secs); };
const upgrading88=pl=>!!(pl&&pl.upDoneAt&&Date.now()<pl.upDoneAt);
function startUpgrade88(b,pl,from){ const secs=upgradeSecs88(from),doneAt=Date.now()+secs*1000;
  if(pl){ pl.upDoneAt=doneAt; pl.upTo=from+1; pl.upStartAt=Date.now(); pl.upFrom=from; } else S.houseUp88={doneAt,to:from+1,startAt:Date.now(),from};
  return secs; }
// v162 升級三拍：進度%＋換皮檔＋完成前後產量對比（唔動經濟公式，只顯示同外觀）
const upTier162=lv=>lv>=12?"高樓檔":lv>=8?"整齊檔":lv>=4?"進階檔":"粗陋檔";
function upPct162(startAt,doneAt,fromLv){ const total=startAt&&doneAt>startAt?doneAt-startAt:upgradeSecs88(fromLv||1)*1000;
  const start=startAt||(doneAt-total); return Math.max(0,Math.min(100,Math.round((Date.now()-start)/total*100))); }
function singleOut162(id,lv){ const prod={lumber:["🪵木",6],sawmill:["🪵木",3],quarry:["🪨石",5],farm:["🌾糧",8],ironmine:["🔩鐵",3],market:["🪙金幣",4],factory:["🪙金幣",8]}[id];
  if(!prod) return ""; const v=prod[1]*Math.pow(Math.max(1,lv),0.65)/GAME_DAYS_PER_REAL_MIN; return `${prod[0]}約${v.toFixed(1)}/遊戲日`; }
function checkUpgrades88(){ if(!S) return false; let changed=false;
  for(const pl of S.placed){ if(pl.upDoneAt&&!pl.half164&&upPct162(pl.upStartAt,pl.upDoneAt,pl.upFrom)>=50){ pl.half164=1; changed=true;
    const b=BUILDINGS.find(x=>x.id===pl.type); toast34(`⭐ 半完成加成已生效：${b?b.icon+b.name:pl.type} 升級過半，產出+5%（完成後轉正）`); } }
  if(S.houseUp88&&!S.houseUp88.half164&&upPct162(S.houseUp88.startAt,S.houseUp88.doneAt,S.houseUp88.from)>=50){ S.houseUp88.half164=1; changed=true; toast34("⭐ 半完成：🏠房屋升級過半，完成後人口上限即升"); }
  for(const pl of S.placed){ if(pl.upDoneAt&&Date.now()>=pl.upDoneAt){ const from162=pl.upFrom||instLv75(pl); pl.lv=pl.upTo||instLv75(pl)+1; delete pl.upDoneAt; delete pl.upTo; delete pl.upStartAt; delete pl.upFrom; delete pl.half164;
    syncTypeLv75(pl.type); if(pl.type==="house") syncWorkers47(); if(pl.type==="wall") S.wallPct=Math.min(100,S.wallPct+25); changed=true;
    const b=BUILDINGS.find(x=>x.id===pl.type), o1=singleOut162(pl.type,from162), o2=singleOut162(pl.type,pl.lv);
    toast34(`⬆️ 升級完成：${b?b.icon+b.name:pl.type} Lv.${from162}→${pl.lv}（${upTier162(pl.lv)}）${o1&&o2?`，產出 ${o1} → ${o2}`:""}`); } }
  if(S.houseUp88&&Date.now()>=S.houseUp88.doneAt){ const from162=S.houseUp88.from||S.lv.house, cap162=popCap47(); S.lv.house=S.houseUp88.to; delete S.houseUp88; syncWorkers47(); changed=true; toast34(`⬆️ 升級完成：🏠房屋·高樓 Lv.${from162}→${S.lv.house}（${upTier162(S.lv.house)}），人口上限 ${cap162} → ${popCap47()}`); }
  try{ if(syncHouseStories168()) changed=true; }catch(e){}
  if(changed){ save(); rebuildPlaced(); render(); }
  return changed; }
function checkResearch(){ if(S&&S.research&&Date.now()>=S.research.doneAt){ const t=techOf(S.research.id);
    S.tech[S.research.id]=true; S.research=null;
    if(builtCount("lab")>0) S.focus166Until=Date.now()+5*60000; // v166研究所招牌：專心採集+20%五分鐘
    save();
    toast34(`🔬 研究完成：${t.icon}${t.name}！解鎖 ${t.unlock}${builtCount("lab")>0?" · 🔬專心採集+20%（5分鐘）":""}`); render(); renderBuildSheet(); renderTechSheet(); } }
function startResearch(id){ const t=techOf(id); if(!t||hasTech(id)) return;
  if(S.research){ toast34("已經研究緊一樣，一次一項"); return; }
  const miss=t.req.filter(r=>!hasTech(r));
  if(miss.length){ toast34(`🔒 前置未研究：${miss.map(r=>techOf(r).name).join("、")}`); return; }
  if(!canAfford(t.cost)){ toast34(`資源唔夠研究${t.name}，要 ${costText(t.cost)}`); return; }
  if(matLack60(id)){ toast34(`🔬 研究${t.name}缺物種材料：${matLack60(id)}`); return; }
  pay(t.cost); for(const k in matNeed60(id)) S.mats[k]-=matNeed60(id)[k];
  const secs=researchSecs(t);
  S.research={id,doneAt:Date.now()+secs*1000,secs,mats:{...matNeed60(id)}}; save(); render(); renderTechSheet();
  toast34(`🔬 開始研究${t.icon}${t.name}，${researchDurText88(secs)}`); }
function cancelResearch(){ if(!S.research) return; const t=techOf(S.research.id);
  for(const k in t.cost) S.res[k]=Math.min(k==="gold"?999999:cap(),S.res[k]+Math.floor(t.cost[k]/2));
  for(const k in (S.research.mats||{})) S.mats[k]=(S.mats[k]||0)+Math.floor(S.research.mats[k]/2);
  S.research=null; save(); render(); renderTechSheet(); toast34("取消研究，退一半資源，進度唔保留"); }



// ---------- v38 動物助手自動工作（大綱第6條：永遠自動收資源、半自動建造/升級）----------
// 玩家唔係每分鐘上線：助手自己收資源、按科技樹/時代優先序建造、研究、升級；
// 離線期間照做（跟離線收益同一24小時上限），返嚟喺對話框+領地面板交工作報告。
// 唔會亂使錢：建造/升級保留底線資源，唔掂真AENO（安全套最後），只用金幣同普通資源。
const ASSIST_MODES=[["auto","🤖 全自動"],["collect","🧺 只收集"],["build","🏗️ 建造"],["upgrade","⬆️ 升級"],["patrol","🛡️ 巡邏"],["explore","🧭 探索"],["stop","⏸️ 停建造（照收集）"]];
const assistMode=()=>S.assistant.mode||"auto";
function assistLog(msg){ S.assistant.log.unshift(msg); S.assistant.log=S.assistant.log.slice(0,8);
  const d=document.getElementById("assistantDialog"); if(d) d.textContent="🐾 "+msg; }
function assistJob(x,z,label){ window.__aenoAssistantJob={x,z,label,until:Date.now()+30000}; }
function reserveOk(c){ if(!orderActive()){ if(!(S.assistant.autoDispatch&&["auto","build","upgrade"].includes(assistMode()))) return false;
    return Object.entries(c).every(([k,v])=>spendable67(k)-v>=(k==="gold"?200:GOODS67[k]?0:120)); } // v67 加工品唔留底線 // v60 無工作單都自動建造，保留底線唔亂使
  const total=Object.values(c).reduce((a,b)=>a+b,0);
  if((S.assistant.order.spent||0)+total>S.assistant.order.budget) return false;
  return Object.entries(c).every(([k,v])=>spendable67(k)-v>=(k==="gold"?200:GOODS67[k]?0:120)); } // v67 加工品唔留底線
const COLLECT_DAILY_CAP=240; // v55 收集每日上限（20小時窗），唔再免費水喉無限搬
function assistantCollect(scale=1){
  // 永遠自動收集（大綱第6條）但係搬運唔係創造：量跟產出率封頂、每趟食1糧、每日總量封頂
  if(isStarving()) return null;
  const day=dailyKey53();
  if(!S.assistant.collectDay||S.assistant.collectDay.day!==day) S.assistant.collectDay={day,total:0};
  if(S.assistant.collectDay.total>=COLLECT_DAILY_CAP) return null;
  const r=rates();
  const pool=["wood","stone","food"].filter(k=>r[k]>0); if(hasTech("bronze")&&r.iron>0) pool.push("iron");
  if(!pool.length) return null;
  const k=pool.sort((a,b)=>S.res[a]/cap()-S.res[b]/cap())[0];
  const amt=Math.min(cap()-S.res[k],COLLECT_DAILY_CAP-S.assistant.collectDay.total,
    Math.max(1,Math.round(Math.min(r[k],6)*0.6*scale))); // 最多搬產出率六成，初期唔再9倍
  if(amt<=0) return null;
  if(k!=="food"&&S.res.food<=10) return null; // 助手要食糧，糧太少停搬（搬糧本身唔扣）
  if(k!=="food") S.res.food=Math.max(0,S.res.food-1);
  S.assistant.collectDay.total+=amt;
  S.res[k]+=amt; S.assistant.trips++;
  S.assistant.collected[k]=(S.assistant.collected[k]||0)+amt;
  const ang=(S.assistant.trips*2.399)%(Math.PI*2);
  assistJob(Math.cos(ang)*11,Math.sin(ang)*11,"collect");
  const rn=RES.find(r=>r[0]===k);
  return `助手收集咗 ${rn[2]}${rn[1]} +${amt}`;
}
function findFreeSpot(type){ // v74 建造同探索/佔領同一套格：只搵格中心(gx*4,gz*4)，建築唔再坐喺格邊界
  // 分佈輕量版（借開源育成「分區+留空位」概念，自己寫）：住宅/市集/研究所近中心，
  // 農田/伐木/採石/鐵礦靠外圍，倉庫近生產，城牆/保安靠邊；同其他建築最少隔一格，
  // 唔再全部擠喺中心一堆，手機畫面分得清邊幢打邊幢。
  const zoneR={house:10,market:10,lab:13,warehouse:15,farm:20,lumber:20,quarry:20,ironmine:22,
    sawmill:18,factory:18,arsenal:17,barracks:17,watchtower:19,wall:23}[type]||14;
  const R=S.territory?S.territory.r:12, wantR=Math.min(zoneR,Math.max(8,R-4));
  const cand=[];
  for(let gx=TILE_MIN74;gx<=TILE_MAX74;gx++) for(let gz=TILE_MIN74;gz<=TILE_MAX74;gz++){
    const {x,z}=tileCenter74(gx,gz), d=Math.hypot(x,z);
    if(d<TILE74||validSpot(x,z,type)) continue;
    let near=99; for(const pl of S.placed) near=Math.min(near,Math.hypot(pl.x-x,pl.z-z));
    const gapPenalty=near<8?(8-near)*6:0; // 隔唔夠一格重罰，有位就唔擠
    cand.push([Math.abs(d-wantR)+gapPenalty,d,x,z]); }
  cand.sort((a,b)=>a[0]-b[0]);
  return cand.length?{x:cand[0][2],z:cand[0][3]}:null; }
function assistantBuildOne(b){
  if(S.placed.length>=200) return null; // v55 上限起時擋，唔載入先刪
  const c=newCost(b); if(!buildingUnlocked(b)||!canAfford(c)||!reserveOk(c)) return null;
  const spot=findFreeSpot(b.id); if(!spot) return null;
  pay(c); // v75 新座一律Lv.1獨立升級，唔繼承同類最高Lv
  if(b.id==="wall") S.wallPct=Math.min(100,S.wallPct+25);
  S.placed.push({type:b.id,x:spot.x,z:spot.z,rot:0,lv:1,by:"assistant"}); syncTypeLv75(b.id);
  if(b.id==="house") syncWorkers47();
  S.built++; S.assistant.built++; assistJob(spot.x,spot.z,"build");
  return `助手起咗新${b.icon}${b.name} Lv.1（共${builtCount(b.id)}座，各座等級${lvList75(b.id)}）`;
}
function assistantResearch(){
  if(S.research) return null;
  const order=["stoneTools","agriculture","pottery","masonry","writing","bronze","engineering","robotics","quantum","stoneSpear","bow","bronzeBlade","steelBlade","gunpowder","firearms","automatic","energyWeapon"]; // v91 助手主線優先，武器線排後唔阻時代，玩家可手動插隊研究武器
  for(const id of order){ const t=techOf(id);
    if(hasTech(id)||t.req.some(r=>!hasTech(r))) continue;
    if(matLack60(id)) continue; // v71 等材料唔可以當完成一步擋住起建築/研究其他科技
    if(!canAfford(t.cost)||!reserveOk(t.cost)) continue;
    pay(t.cost); for(const k in matNeed60(id)) S.mats[k]-=matNeed60(id)[k];
    const secs=researchSecs(t);
    S.research={id,doneAt:Date.now()+secs*1000,secs,mats:{...matNeed60(id)}}; S.assistant.researched++;
    return `助手開始研究 ${t.icon}${t.name}（${researchDurText88(secs)}，解鎖${t.unlock}）`; }
  return null;
}
function assistantUpgrade(){ // v170 集中向高空升級（加入倉庫、封頂提到Lv20），減少亂起重複建築佔地
  const pri={market:100,factory:95,lab:90,farm:80,lumber:75,quarry:75,ironmine:75,sawmill:70,warehouse:68,house:62,barracks:50,watchtower:45,arsenal:45,wall:40};
  const cands=BUILDINGS.filter(b=>pri[b.id]&&buildingUnlocked(b)&&lowestInst75(b.id)&&!upgrading88(lowestInst75(b.id))&&instLv75(lowestInst75(b.id))<20)
    .map(b=>({b,pl:lowestInst75(b.id),c:costOf(b,instLv75(lowestInst75(b.id)))}))
    .filter(x=>canAfford(x.c)&&reserveOk(x.c)&&(x.c.gold||0)<=Math.max(60,S.res.gold*0.2))
    .sort((a,b2)=>(pri[b2.b.id]-instLv75(b2.pl)*4)-(pri[a.b.id]-instLv75(a.pl)*4));
  if(!cands.length) return null;
  const {b,c,pl}=cands[0]; pay(c); const from88=instLv75(pl), secs88=startUpgrade88(b,pl,from88);
  S.assistant.upgraded++; assistJob(pl.x,pl.z,"upgrade");
  return `助手開始升級一座${b.icon}${b.name} Lv.${from88}→${from88+1}（${researchDurText88(secs88)}後完成，只升嗰座）`;
}
function assistantWork(){
  if(!orderActive()&&!(S.assistant.autoDispatch&&["auto","build","upgrade"].includes(assistMode()))) return null;
  assistantActing=true; try{ return assistantWorkInner(); } finally{ assistantActing=false; } }
// v61 助手識補卡位（觀測16個半鐘實證）：爆倉→起/升倉庫、金幣跌→起市集派稅收工、
// 人口滿/唔夠人→起屋/升屋向高樓+招募、領土冇擴→自動探索→佔領，擠迫先擴土。
function assistantUpgradeOne61(id){ const b=BUILDINGS.find(x=>x.id===id); if(!b||!buildingUnlocked(b)) return null;
  if(builtCount(id)===0&&id!=="house") return assistantBuildOne(b);
  const pl=lowestInst75(id);
  if(!pl){ if(id!=="house") return assistantBuildOne(b);
    if(S.houseUp88) return null;
    const c0=costOf(b,Math.max(1,S.lv.house||2)); if(!canAfford(c0)||!reserveOk(c0)) return null;
    pay(c0); const secs88=startUpgrade88(b,null,Math.max(1,S.lv.house||2)); S.assistant.upgraded++;
    return `助手開始升級起始房屋（${researchDurText88(secs88)}後完成，人口上限之後先加）`; }
  if(upgrading88(pl)) return null;
  const c=costOf(b,instLv75(pl));
  if(!canAfford(c)||!reserveOk(c)) return null;
  pay(c); const from88=instLv75(pl), secs88=startUpgrade88(b,pl,from88);
  S.assistant.upgraded++; assistJob(pl.x,pl.z,"upgrade");
  return `助手開始升級一座${b.icon}${b.name} Lv.${from88}→${from88+1}（${researchDurText88(secs88)}後完成，各座${lvList75(id)}）`; }
const marketCap71=()=>Math.max(500,Math.round(cap()*0.1)); // v71 成交上限跟倉容走，倉容幾萬時500根本清唔到爆倉
function assistantSellSurplus66(){ // v71 爆倉先加工/賣換金，唔係升倉庫：過85%即賣，批量跟盈餘走，價遞減防印錢
  if(Date.now()-(S.assistant.lastSell71||0)<600000) return null; // 賣一次唔好霸住助手，之後起建築升科技
  if(dailyKey53()!==S.market.day) S.market={day:dailyKey53(),vol:0};
  const cap71=marketCap71(); if(S.market.vol>=cap71) return null;
  const k=["wood","stone","food","iron"].filter(x=>(S.res[x]+(S.overflow?.[x]||0))>=cap()*0.85||(S.res.gold<1000&&(S.res[x]+(S.overflow?.[x]||0))>=cap()*0.7))
    .sort((a,b)=>(S.res[b]+(S.overflow?.[b]||0))-(S.res[a]+(S.overflow?.[a]||0)))[0];
  if(!k) return null;
  const excess=Math.floor((S.res[k]+(S.overflow?.[k]||0))-cap()*0.6);
  const qty=Math.min(500,excess,cap71-S.market.vol);
  if(qty<50) return null;
  const price=marketPrice(k), gross=qty*price, fee=Math.ceil(gross*0.05);
  let left=qty; const fromRes=Math.min(left,S.res[k]); S.res[k]-=fromRes; left-=fromRes;
  if(left>0&&S.overflow?.[k]) S.overflow[k]=Math.max(0,S.overflow[k]-left);
  S.res.gold+=gross-fee; S.market.vol+=qty; S.assistant.lastSell71=Date.now();
  return `助手賣爆倉盈餘 ${k} ${qty} 換金幣 +${gross-fee}（資源滿先變收入，唔升倉庫燒金）`; }

// v75 智能助手需求計算（Peter根源：助手唔會自己起新建築，只升級現有，資源唔配合）：
// 後台計最需要乜就起乜、冇乜先升乜、人手缺乜分配去做、建築均勻建。
// 舊邏輯每種最多1座（maxPlaced預設1），起齊就永遠升級，工廠11級就係咁嚟。
function desiredCounts75(){ const w=S.workers||4, era=ERAS.indexOf(currentEra());
  // v170 向高空發展原則：同類主力起1座集中升級，留空地畀日後中後期新建築（例如建築公司）；已建舊建築絕不刪除
  const core=w>=60?2:1;
  const stock=k=>(S.res[k]||0)+(S.overflow?.[k]||0), c=cap();
  return {
    farm:core, lumber:core, quarry:core,
    ironmine:hasTech("bronze")?1:0,
    market:1, factory:buildingUnlocked(BUILDINGS.find(b=>b.id==="factory"))?1:0,
    sawmill:stock("wood")>c*0.55||era>=5?1:0,
    warehouse:1, // v170 單倉向高空大幅擴容，唔再起第2/3間分倉佔地
    lab:1, house:S.workers>=popCap47()?Math.min(2,Math.max(builtCount("house"),1)+1):builtCount("house"),
    wall:hasTech("masonry")?Math.min(2,1+Math.floor(w/50)):0,
    barracks:hasTech("masonry")?1:0, watchtower:hasTech("masonry")?1:0,
    arsenal:hasTech("bronze")?1:0 };
}
function assistantPlan75(){ const want=desiredCounts75(), r=rates(), c=cap();
  const stock=k=>(S.res[k]||0)+(S.overflow?.[k]||0);
  const urgency={farm:(r.food<0?80:0)+(stock("food")<c*0.25?50:0),
    lumber:stock("wood")<c*0.25?55:0, quarry:stock("stone")<c*0.25?55:0,
    ironmine:stock("iron")<c*0.2?50:0, market:S.res.gold<800?90:35,
    factory:S.res.gold<800?70:30, sawmill:stock("wood")>c*0.7?75:20,
    warehouse:Object.keys(S.overflow||{}).length?45:15, lab:!S.research?40:10,
    house:S.workers>=popCap47()?35:0, wall:S.wallPct<100?45:10,
    barracks:30,watchtower:25,arsenal:30};
  return BUILDINGS.map(b=>{ const n=builtCount(b.id), missing=Math.max(0,(want[b.id]||0)-n);
    const cost=newCost(b), afford=canAfford(cost)&&reserveOk(cost);
    // 均勻建：同類座數越多分越低，缺座先起新，唔會一類狂起/一座狂升
    const score=missing*100+(urgency[b.id]||0)-n*30-(afford?0:45);
    return {b,n,want:want[b.id]||0,missing,score,afford,unlocked:buildingUnlocked(b),
      reason:missing?`缺${missing}座（現${n}/目標${want[b.id]}）`:"已夠座"}; })
    .sort((a,b)=>b.score-a.score); }
function assistantBuildNeeded75(){ const plan=assistantPlan75().filter(x=>x.missing>0);
  for(const x of plan){ if(!x.unlocked) continue;
    const done=assistantBuildOne(x.b);
    if(done) return done+`（需求計算：${x.reason}，先起新建築唔升級現有）`; }
  return null; }
function rebalanceWorkers75(){ if(!S.assistant.autoDispatch) return null;
  const w=S.workers, want={wood:0,stone:0,iron:0,food:0,gold:0,build:0,guard:0,smith:0};
  const r=rates();
  // 人手跟建築同瓶頸：每座生產建築至少1人開工，缺資源加採集，金幣缺加稅收，保安/兵工跟防禦建築
  want.food=Math.max(1,builtCount("farm"))+(r.food<0?1:0);
  want.wood=Math.max(1,builtCount("lumber")+builtCount("sawmill"));
  want.stone=Math.max(1,builtCount("quarry"));
  want.iron=builtCount("ironmine")||(hasTech("bronze")?1:0);
  want.gold=builtCount("market")+builtCount("factory")+(S.res.gold<300?1:0);
  want.guard=builtCount("barracks")+builtCount("watchtower");
  want.smith=builtCount("arsenal");
  want.build=1;
  // 總數守恆：唔夠人按優先序俾（糧→金→木→石→鐵→保安→兵工→建築），多人按需求比例加
  const pri=["food","gold","wood","stone","iron","guard","smith","build"];
  const out={wood:0,stone:0,iron:0,food:0,gold:0,build:0,guard:0,smith:0}; let left=w;
  for(const k of pri){ if(left&&want[k]>0){out[k]=1;left--;} } // 先每種工有人，唔俾稅收食晒人手
  for(const k of pri){ const give=Math.min(Math.max(0,want[k]-out[k]),left); out[k]+=give; left-=give; if(!left)break; }
  let i=0; while(left>0){ out[pri[i++%pri.length]]++; left--; } // 多人均勻分，唔堆一工種
  const changed=JOBS.some(([k])=>(S.workerAlloc[k]||0)!==out[k]);
  if(!changed) return null;
  S.workerAlloc=out;
  const desc=JOBS.filter(([k])=>out[k]>0).map(([k,name])=>`${name}${out[k]}`).join("、");
  assistLog(`助手按需求分配人手：${desc}（缺乜做乜，建築有人開工先有產出）`);
  save(); rebuildWorkerVisuals60(true); return desc; }
function assistantNeeds61(){
  const sold=assistantSellSurplus66(); if(sold) return sold;
  if(builtCount("market")===0&&buildingUnlocked(BUILDINGS.find(b=>b.id==="market"))){
    const done=assistantBuildOne(BUILDINGS.find(b=>b.id==="market"));
    if(done) return done+"（金幣收入優先：先起市集收稅，先過擴倉招募）"; }
  if(builtCount("warehouse")===0&&buildingUnlocked(BUILDINGS.find(b=>b.id==="warehouse"))){
    const done=assistantBuildOne(BUILDINGS.find(b=>b.id==="warehouse")); if(done) return done+"（起第一座倉庫）"; }
  // v71 爆倉唔再升倉庫：上面已賣盈餘換金，加工鏈食原料；倉庫升級排最後兼封頂
  if(S.workers<popCap47()&&S.res.food>150&&(builtCount("market")>0||S.res.gold-recruitCost47().gold>=120)&&recruitPop47(true)) // 有位有糧就招人，人口唔再停喺4
    return `助手招募工人，人口 ${S.workers}/${popCap47()}（${houseTierName61()}）`;
  // v75 人口滿起屋交需求計算均勻排，唔再連起8幢霸住助手，生產/市集/加工缺座先補
  if(builtCount("market")===0&&buildingUnlocked(BUILDINGS.find(b=>b.id==="market"))){ // 金幣只跌唔升：起市集收稅
    const done=assistantBuildOne(BUILDINGS.find(b=>b.id==="market"));
    if(done) return done+"（金幣要有收入，市集收稅）"; }
  return null; }
function assistantWorkInner(){
  const mode=assistMode(); if(mode==="stop"||mode==="collect") return null;
  if(mode==="patrol"){ if(hasTech("masonry")&&S.wallPct<100&&reserveOk({stone:40})){
      pay({stone:40}); S.wallPct=Math.min(100,S.wallPct+20);
      const pl=S.placed.find(pl=>pl.type==="wall"); if(pl) assistJob(pl.x,pl.z,"patrol");
      return `助手巡邏修復城牆到 ${Math.floor(S.wallPct)}%`; } return null; }
  if(mode==="upgrade") return assistantUpgrade();
  if(mode==="explore"){ // 全程 assistantActing=true（assistantWork 已 set），探索同佔領 pay() 都入工作單帳，唔可以中途熄
    if(exploreTile(true)) return "助手探索咗新格（工作單預算內，已計帳）";
    const claimed=claimTile(true);
    return claimed?claimed+"（助手，工作單預算內，已計帳）":null; }
  // v61 先補卡位：爆倉/金幣/人口/擴土，唔好發展到一半卡死
  const need61=assistantNeeds61(); if(need61) return need61;
  // v75 需求計算：最需要乜起乜（生產/市集/加工缺座優先），未解鎖先研究解鎖，
  // 全部夠座先升級最低嗰座。起唔起得起都唔會跳去升級現有燒資源，資源留返起新建築。
  const built75=assistantBuildNeeded75(); if(built75) return built75;
  const missing75=assistantPlan75().filter(x=>x.missing>0);
  if(missing75.length){ const res=assistantResearch(); if(res) return res;
    // 缺座但暫時起唔起（資源/保留底線）：等人手採集補資源，唔升級現有
    return null; }
  const res=assistantResearch(); if(res) return res;
  if(mode==="auto"){ const up=assistantUpgrade(); if(up) return up; }
  // 探索/擴土排最後，唔再每3分鐘擋住起建築升科技
  const now71=Date.now();
  if(_offlineOrderOverride||now71-(S.assistant.lastExplore61||0)>=600000){
    if(exploreTile(true)){ S.assistant.lastExplore61=now71; return "助手探索新格攞資源（起建築升科技之後先探索）"; }
    if(hasTech("masonry")&&S.territory.r<44&&!findFreeSpot("house")&&canAfford(expandCost())&&reserveOk(expandCost())){
      const oldR=S.territory.r; pay(expandCost()); S.territory.r=Math.min(44,S.territory.r+2);
      S.territory.expansions++; S.dna.points+=1; S.assistant.lastExplore61=now71; avatarTile98=""; claimAvatarTile98(); // v99 擴土後重查主角企緊嗰格，唔俾舊快取擋住
      updateShadow3D(); updateClaimPreview3D(); updateWallRing47();
      return `助手擴土 ${oldR}→${S.territory.r}（領地擠迫先擴）`; } }
  // 倉庫真係最後：溢出大、賣/加工都清唔到、Lv未到12先升，唔胡亂燒金
  const overflow71=Object.values(S.overflow||{}).reduce((a,b)=>a+b,0);
  if(overflow71>cap()*0.2&&lowestInst75("warehouse")&&instLv75(lowestInst75("warehouse"))<12){ const done=assistantUpgradeOne61("warehouse"); if(done) return done+"（溢出清唔到先擴倉）"; }
  return null;
}
let _offlineOrderOverride=false;
function assistantOffline(mins){
  if(mins<10) return; // 離線按窗口結算：收集用成個離線窗，建造只用工作單有效窗（到期都計有效段）
  const o=S.assistant.order, nowMs=Date.now(), fromMs=nowMs-mins*60000;
  const buildMins=o?Math.max(0,(Math.min(nowMs,o.expiresAt)-Math.max(fromMs,o.createdAt||fromMs))/60000)
    :(S.assistant.autoDispatch?mins:0); // v60 離線助手照派工建造
  const before={trips:S.assistant.trips,built:S.assistant.built,up:S.assistant.upgraded,
    explored:(S.territory.explored||[]).length,owned:(S.territory.owned||[]).length,
    col:{...S.assistant.collected}};
  const collectRounds=Math.min(48,Math.floor(mins/30));
  for(let i=0;i<collectRounds;i++) assistantCollect(2);
  let works=0; const maxWorks=buildMins>=10?Math.min(12,Math.max(1,Math.floor(buildMins/60))):0;
  _offlineOrderOverride=buildMins>=10&&((!!o&&(o.spent||0)<o.budget)||S.assistant.autoDispatch)&&assistMode()!=="stop";
  try{ for(let i=0;i<maxWorks;i++){ // 研究只喺真到期先完成，唔即時連跳科技
    checkResearchSilent();
    if(S.research) break;
    const done=assistantWork(); if(!done) break; works++; } }
  finally{ _offlineOrderOverride=false; }
  const got=Object.entries(S.assistant.collected)
    .map(([k,v])=>[k,v-(before.col[k]||0)]).filter(([,v])=>v>0)
    .map(([k,v])=>{ const rn=RES.find(r=>r[0]===k); return `${rn[2]}${rn[1]}+${v}`; }).join(" ");
  const parts=[];
  if(got) parts.push("收集 "+got);
  if(S.assistant.built>before.built) parts.push(`起咗${S.assistant.built-before.built}座建築`);
  if(S.assistant.upgraded>before.up) parts.push(`升級${S.assistant.upgraded-before.up}次`);
  if((S.territory.explored||[]).length>before.explored) parts.push(`探索${(S.territory.explored||[]).length-before.explored}格`);
  if((S.territory.owned||[]).length>before.owned) parts.push(`佔領${(S.territory.owned||[]).length-before.owned}格`);
  S.assistant.report=parts.length
    ?`你唔在線嗰陣助手冇停過：${parts.join("、")}。`
    :"你唔在線嗰陣助手巡邏緊領地，資源倉滿/未夠料起新嘢。";
  assistLog(S.assistant.report);
}
// v60 助手自動派工：待命工人即刻派去伐木/採石/農作/建造，唔使玩家逐個撳
function dispatchWorkers60(){ if(!S.assistant.autoDispatch) return null;
  const re75=rebalanceWorkers75(); if(re75) return [re75];
  let idle=allocIdle(S.workerAlloc,S.workers);
  if(idle<=0){ // v61 市集起好冇稅收工=金幣冇收入：由建造工調一個去收稅
    const a0=S.workerAlloc;
    if((builtCount("market")+builtCount("factory"))>0&&(a0.gold||0)===0&&(a0.build||0)>0){
      a0.build--; a0.gold=1; assistLog("助手派工：稅收（市集收稅，金幣有收入）"); save(); rebuildWorkerVisuals60(true); return ["稅收"]; }
    return null; }
  const need=[]; const a=S.workerAlloc;
  if(rates().food<0||builtCount("farm")>0&&(a.food||0)<builtCount("farm")) need.push("food");
  if((a.wood||0)<Math.max(1,builtCount("lumber"))) need.push("wood");
  if((a.stone||0)<Math.max(1,builtCount("quarry"))) need.push("stone");
  if(hasTech("bronze")&&(a.iron||0)<Math.max(1,builtCount("ironmine"))) need.push("iron");
  if(((builtCount("market")+builtCount("factory"))>0&&(a.gold||0)<builtCount("market")+builtCount("factory"))||(S.res.gold<200&&(a.gold||0)<1)) need.push("gold"); // v66 Freeciv稅收員式：金幣低派稅收工，市集未起都收得到稅
  need.push("food","wood","stone","build","guard","gold","smith","iron");
  const done=[];
  for(const job of need){ if(idle<=0) break; S.workerAlloc[job]=(S.workerAlloc[job]||0)+1; idle--;
    done.push(JOBS.find(j=>j[0]===job)[1]); }
  if(done.length){ assistLog(`助手派工：${done.join("、")}（工人已行去現場做嘢）`); save(); rebuildWorkerVisuals60(true); }
  return done.length?done:null; }
function assistantTick(){
  dispatchWorkers60();
  const now=Date.now(), mode=assistMode();
  let acted=null;
  if(now-(S.assistant.lastCollect||0)>=60000){ S.assistant.lastCollect=now; acted=assistantCollect(1); } // 永遠收集，唔理模式/工作單
  if(!placing&&(orderActive()||(S.assistant.autoDispatch&&["auto","build","upgrade"].includes(mode)))&&now-(S.assistant.lastWork||0)>=20000){ S.assistant.lastWork=now;
    const done=assistantWork(); if(done){ acted=done; rebuildPlaced(true); } }
  if(acted){ assistLog(acted); save(); if(panel&&panel.classList.contains("open")) render();
    /* v60 唔重建建造表DOM，否則卡片detach玩家撳唔到瞭望塔 */ }
}
function setAssistantMode(m){ const label=(ASSIST_MODES.find(x=>x[0]===m)||[])[1]||m;
  S.assistant.mode=m;
  // 主人工作單：目標模式＋24小時有效期＋總預算900＋保留底線；超出即停等主人。切模式唔重置冷卻、唔即刻觸發，防連撳刷
  const old=S.assistant.order;
  // v55 stop唔清工作單：預算/已用/到期全部保留，stop→再開唔重置900刷預算；到期先開新單
  if(m==="stop"){ if(old) S.assistant.order={...old,mode:"stop"}; }
  else S.assistant.order=(old&&Date.now()<old.expiresAt?{...old,mode:m}
    :{mode:m,budget:900,spent:0,createdAt:Date.now(),expiresAt:Date.now()+24*3600*1000});
  save();
  const o2=S.assistant.order;
  assistLog(m==="stop"?`助手停建造/升級（收集照舊；工作單保留已用${o2?Math.floor(o2.spent||0):0}/${o2?o2.budget:900}，再開唔重置）`
    :`主人工作單：${label}，預算${o2.budget}已用${Math.floor(o2.spent||0)}，到期${new Date(o2.expiresAt).toLocaleString()}，保留底線；收集永遠自動唔使單`);
  toast34(`🐾 工作單：${label}${o2?`（已用${Math.floor(o2.spent||0)}/${o2.budget}）`:""}`);
  // 即時更新模式掣高亮（領地面板＋講嘢指揮對話框同步），唔等面板重建
  document.querySelectorAll("[data-amode]").forEach(el=>el.classList.toggle("on",el.dataset.amode===m));
  refreshVoiceAssist170();
  render(); }

// ---------- v35 真建造：揀建築 → 撳地面放位 → 3D 即刻起 ----------
let placedGroup=null, ghost=null, ghostRing=null, ghostLinks167=null, placing=null, buildSheet=null, placeBar=null;
const anims=[];
const MATC={},GEOC82={},LABC82={};
const mat=c=>MATC[c]||(MATC[c]=new THREE.MeshLambertMaterial({color:c}));
const geo82=(k,f)=>GEOC82[k]||(GEOC82[k]=f()); // v82 幾何快取合併：同尺寸共用，減記憶體同建立開銷
function ao82(g,w,d,y=0.26,op=0.28){ const m=new THREE.Mesh(geo82("ao",()=>new THREE.CircleGeometry(0.5,20)),
  new THREE.MeshBasicMaterial({color:0x101820,transparent:true,opacity:op,depthWrite:false}));
  m.rotation.x=-Math.PI/2; m.scale.set(w,d,1); m.position.y=y; m.renderOrder=1; g.add(m); return m; } // v82 假陰影AO貼片，唔加點光/即時陰影
function bx(g,w,h,d,c,x=0,y=0,z=0,ry=0){ const m=new THREE.Mesh(geo82(`b${w},${h},${d}`,()=>new THREE.BoxGeometry(w,h,d)),mat(c));
  m.position.set(x,y,z); m.rotation.y=ry; m.castShadow=true; m.receiveShadow=true; g.add(m); return m; }
function cyl(g,rt,rb,h,c,x=0,y=0,z=0,seg=10){ const m=new THREE.Mesh(geo82(`c${rt},${rb},${h},${seg}`,()=>new THREE.CylinderGeometry(rt,rb,h,seg)),mat(c));
  m.position.set(x,y,z); m.castShadow=true; g.add(m); return m; }
function cone(g,r,h,c,x=0,y=0,z=0,seg=4){ const m=new THREE.Mesh(geo82(`k${r},${h},${seg}`,()=>new THREE.ConeGeometry(r,h,seg)),mat(c));
  m.position.set(x,y,z); m.rotation.y=Math.PI/4; m.castShadow=true; g.add(m); return m; }
function labelSprite(text){ if(LABC82[text]){ const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:LABC82[text],depthTest:true,transparent:true,opacity:0.94}));
    sp.scale.set(2.4,0.6,1); sp.renderOrder=4; return sp; } // v82 標籤貼圖圖集式快取，同字唔重畫
  const cv=document.createElement("canvas"); cv.width=256; cv.height=64;
  const x=cv.getContext("2d"); x.fillStyle="rgba(10,16,34,.82)"; x.beginPath(); x.roundRect(8,8,240,48,24); x.fill();
  x.fillStyle="#fff"; x.font="bold 26px sans-serif"; x.textAlign="center"; x.textBaseline="middle"; x.fillText(text,128,34);
  const tex=new THREE.CanvasTexture(cv); LABC82[text]=tex;
  const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:true,transparent:true,opacity:0.94}));
  sp.scale.set(2.4,0.6,1); sp.renderOrder=4; return sp; } // v74 標籤放大補返
// 每種建築唔同樣，玩家一眼知建咗咩
let farmSpots83=[]; // v83 農田作物instancing收集（rebuildPlaced一次過出）
function makeBuildingMesh(type,lv,forGhost83=false){
  const g=new THREE.Group();
  const plat=type==="house"?(modelReady83("cottage")?3.2:2.3):3.4;
  let bobH83=0;
  const bob83=(name,w)=>{ const m=makeStatic83(name,{w}); if(!m) return false;
    m.position.y=0.24; g.add(m); bobH83=0.24+m.userData.height83; return true; }; // v83 Bob建築，1 draw call
  const cat82={house:0xe4572e,farm:0x57c46a,lumber:0x8a5a3b,sawmill:0x8a5a3b,quarry:0x8d99ae,ironmine:0xd98a4a,warehouse:0x4a90d9,lab:0x4a6fd9,market:0xff8fa3,factory:0x5b6470,wall:0x7e8a9c,watchtower:0xe4572e,barracks:0xff5f7e,arsenal:0xff8c42}[type]||0x9a8f7a;
  bx(g,plat,0.24,plat,0x9a8f7a,0,0.12,0); ao82(g,plat*1.25,plat*1.25,0.255,0.22);
  bx(g,plat,0.1,0.34,cat82,0,0.29,plat/2-0.17); bx(g,0.34,0.1,plat,cat82,plat/2-0.17,0.29,0); // v82 地面分區邊線+功能色，屋頂/簷口同色系辨識
  if(type==="house"){ // v61 屋縮細佔地、向高樓發展：茅屋1層→摩天16層，底盤細、向上要人口
    const tier=houseTier61(lv||2), floors=tier[3], fh=floors<=2?1.35:0.92, W=floors<=2?1.9:1.65;
    if(floors<=3&&bob83("cottage",2.9)){
      const sk169=activeEraSkin168();
      if(sk169.roof){ bx(g,plat+0.08,0.09,plat+0.08,sk169.roof,0,0.28,0); } /* v169 時代皮膚亦會上到Bob小屋底框，主畫面一眼見變化 */
    }
    else {
    const wallC=[0xfff1d6,0xf3d9ae,0xd8cfc0,0xc9d6e8,0xaebfd8,0x8fa8c8][HOUSE_TIERS61.indexOf(tier)]||0xfff1d6;
    for(let f=0;f<floors;f++){ bx(g,W,fh,W*0.92,wallC,0,0.24+fh/2+f*fh,0);
      const cols=floors<=2?2:3;
      for(let i=0;i<cols;i++) bx(g,0.3,0.42,0.06,0xffdf8e,-W/2+W*(i+0.5)/cols,0.24+fh/2+f*fh,W*0.46+0.03); }
    const topY=0.24+floors*fh;
    if(floors<=3){ const sk168=activeEraSkin168(); const roof=cone(g,W*0.82,0.95,sk168.roof||0xe4572e,0,topY+0.45,0); // v70 屋頂材質/色跟DNA基因（只裝飾），v168 時代皮膚可覆寫
      if(S&&S.dna&&S.dna.gen>0&&!sk168.roof) roof.material=new THREE.MeshLambertMaterial({color:new THREE.Color(`hsl(${dnaGenomeCurrent70().building.roofHue},60%,48%)`)}); }
    else { bx(g,W+0.25,0.22,W*0.92+0.25,0x5b6470,0,topY+0.11,0);
      if(floors>=9) cyl(g,0.05,0.09,1.3,0xd7dde8,0,topY+0.85,0,6); } // 高樓天線
    bx(g,0.5,0.95,0.08,0x7a4a2b,0,0.72,W*0.46+0.04); } }
  else if(type==="farm"){ bx(g,3.1,0.3,3.1,0x6b4a2f,0,0.32,0);
    if(modelReady83("wheat")&&modelReady83("pumpkin")&&!forGhost83) farmSpots83.push(g); // v83 作物喺rebuildPlaced instanced一次過出
    else if(modelReady83("wheat")&&modelReady83("pumpkin")){ // 預覽ghost直接放作物
      for(const [nm,w,x,z,r] of [["wheat",1.9,-0.85,-0.75,0.4],["wheat",1.9,0.9,-0.85,2.2],["pumpkin",1.8,0.15,0.85,1.1]]){
        const m=makeStatic83(nm,{w}); m.position.set(x,0.45,z); m.rotation.y=r; g.add(m); } }
    else for(let i=0;i<4;i++){ bx(g,2.9,0.16,0.42,0x54381f,0,0.52,-1.15+i*0.76);
      for(let j=0;j<5;j++) cone(g,0.17,0.62,j%2?0xf2c94c:0x57c46a,-1.15+j*0.58,0.85,-1.15+i*0.76,6); } }
  else if(type==="lumber"){ bx(g,2.3,1.25,1.9,0xb08954,0,0.86,0); cone(g,1.95,0.95,0x6b4a2f,0,1.95,0);
    for(let i=0;i<3;i++){ const log=cyl(g,0.27,0.27,1.7,0x8a5a3b,-1.15,0.42+i*0.42,0.85,9); log.rotation.z=Math.PI/2; }
    const saw=cyl(g,0.52,0.52,0.08,0xd7dde8,1.25,0.85,0.8,20); saw.rotation.x=Math.PI/2; }
  else if(type==="quarry"){ for(const [x,z,s] of [[-0.8,-0.5,1.15],[0.75,-0.75,0.9],[0.15,0.75,0.75],[-0.95,0.8,0.6]]){
      const r=new THREE.Mesh(new THREE.DodecahedronGeometry(s,0),mat(0x8d99ae)); r.position.set(x,0.24+s*0.55,z);
      r.rotation.set(x,z,x+z); r.castShadow=true; g.add(r); }
    bx(g,0.16,2.3,0.16,0x6b4a2f,1.25,1.35,-0.9); bx(g,1.7,0.16,0.16,0x6b4a2f,0.55,2.45,-0.9); bx(g,0.5,0.5,0.5,0xaab6c6,0,1.75,-0.9); }
  else if(type==="ironmine"){ bx(g,2.7,2.0,0.7,0x5b6470,0,1.2,-0.9); bx(g,1.25,1.45,0.24,0x14181f,0,0.95,-0.5);
    bx(g,0.18,1.6,0.18,0x8a5a3b,-0.72,1.0,-0.42); bx(g,0.18,1.6,0.18,0x8a5a3b,0.72,1.0,-0.42); bx(g,1.65,0.2,0.18,0x8a5a3b,0,1.82,-0.42);
    bx(g,0.12,0.08,2.0,0x39404d,-0.35,0.3,0.75); bx(g,0.12,0.08,2.0,0x39404d,0.35,0.3,0.75);
    bx(g,0.95,0.55,0.8,0x7a4a2b,0,0.62,1.05); const ore=new THREE.Mesh(new THREE.DodecahedronGeometry(0.34,0),mat(0xd98a4a));
    ore.position.set(0,1.0,1.05); g.add(ore); }
  else if(type==="warehouse"){ if(!bob83("warehouse",3.3)){ bx(g,2.9,1.9,2.5,0xd9a05b,0,1.18,0); cone(g,2.45,1.05,0x4a90d9,0,2.65,0);
    bx(g,1.15,1.35,0.1,0x6b4a2f,0,0.92,1.28); bx(g,0.09,1.35,0.12,0x39404d,0,0.92,1.3);
    for(const [x,z] of [[-1.35,1.0],[1.35,1.0],[1.35,0.25]]) cyl(g,0.34,0.38,0.85,0xa9743f,x,0.66,z,10); } }
  else if(type==="wall"){ bx(g,3.5,1.9,0.85,0x9aa5b5,0,1.18,0);
    for(let i=0;i<5;i++) bx(g,0.5,0.55,0.9,0x7e8a9c,-1.45+i*0.72,2.4,0);
    bx(g,0.75,2.5,1.05,0x8d99ae,-1.85,1.45,0); bx(g,0.75,2.5,1.05,0x8d99ae,1.85,1.45,0);
    cone(g,0.62,0.6,0xe4572e,-1.85,3.0,0); cone(g,0.62,0.6,0xe4572e,1.85,3.0,0); }
  else if(type==="lab"){ if(!bob83("lab",3.3)){ bx(g,2.5,1.8,2.3,0xe8f4ff,0,1.15,0); cone(g,2.2,1.0,0x4a6fd9,0,2.55,0);
    bx(g,0.7,1.1,0.1,0x2b3a67,0,0.8,1.18); bx(g,0.9,0.6,0.08,0xbfeaff,0,1.65,1.18); }
    const orb=new THREE.Mesh(new THREE.SphereGeometry(0.24,16,12),mat(0x7ef0ff)); orb.position.set(0,Math.max(3.1,bobH83+0.3),0); orb.name="v87_lab_orb"; g.add(orb); } // v87 光球收細貼近屋頂
  else if(type==="market"){ bx(g,3.0,0.25,2.6,0x9a8f7a,0,0.35,0);
    for(const [x,z] of [[-1.3,-1],[1.3,-1],[-1.3,1],[1.3,1]]) bx(g,0.16,1.7,0.16,0x7a4a2b,x,1.2,z);
    const awn=bx(g,3.3,0.16,2.9,0xe4572e,0,2.15,0); awn.rotation.z=0.08;
    for(let i=0;i<4;i++) bx(g,0.55,0.55,0.55,[0xf2c94c,0x57c46a,0xff8fa3,0x7ef0ff][i],-1.05+i*0.7,0.78,0.55); }
  else if(type==="factory"){ bx(g,3.0,2.0,2.4,0xb8c4d4,0,1.25,0); bx(g,3.2,0.3,2.6,0x5b6470,0,2.4,0);
    cyl(g,0.34,0.42,2.2,0x8d99ae,-1.0,3.4,-0.6,12); cyl(g,0.26,0.34,1.7,0x8d99ae,-0.25,3.15,-0.6,12);
    bx(g,1.0,1.2,0.1,0x39404d,0.75,0.85,1.23);
    for(let i=0;i<3;i++) bx(g,0.5,0.5,0.08,0xffe9a8,-1.0+i*0.75,1.75,1.23); }
  else if(type==="watchtower"){ for(const [x,z] of [[-0.8,-0.8],[0.8,-0.8],[-0.8,0.8],[0.8,0.8]]) bx(g,0.28,3.6,0.28,0x7a4a2b,x,1.9,z);
    bx(g,2.3,0.3,2.3,0xb08954,0,3.75,0); bx(g,2.0,0.9,2.0,0xfff1d6,0,4.35,0); cone(g,1.9,1.1,0xe4572e,0,5.35,0);
    const lamp=new THREE.Mesh(new THREE.SphereGeometry(0.3,14,10),new THREE.MeshBasicMaterial({color:0xffd76a})); lamp.position.set(0,4.45,1.05); g.add(lamp); }
  else if(type==="barracks"){ bx(g,3.0,1.9,2.4,0xd9c9a8,0,1.15,0); cone(g,2.4,1.0,0x39404d,0,2.6,0);
    bx(g,0.8,1.3,0.1,0x14181f,0,0.85,1.23); bx(g,0.14,2.6,0.14,0x7a4a2b,1.35,2.2,0.9); bx(g,0.85,0.5,0.06,0xff5f7e,1.8,3.25,0.9); }
  else if(type==="arsenal"){ bx(g,2.9,1.8,2.4,0x8d99ae,0,1.1,0); bx(g,3.1,0.3,2.6,0x39404d,0,2.15,0);
    cyl(g,0.3,0.38,1.8,0x5b6470,-1.0,3.0,-0.6,12); const fire=new THREE.Mesh(new THREE.SphereGeometry(0.2,12,10),new THREE.MeshBasicMaterial({color:0xff8c42})); fire.position.set(0.7,0.62,1.25); g.add(fire); // v87
    bx(g,0.9,0.9,0.1,0x14181f,-0.7,0.75,1.23); }
  else if(type==="sawmill"){ bx(g,2.8,1.5,2.2,0xb08954,0,0.95,0); cone(g,2.2,0.9,0x6b4a2f,0,2.15,0);
    const blade=cyl(g,0.75,0.75,0.08,0xd7dde8,1.15,1.0,0.9,24); blade.rotation.x=Math.PI/2;
    for(let i=0;i<3;i++){ const log=cyl(g,0.24,0.24,1.6,0x8a5a3b,-1.15,0.38+i*0.4,0.85,9); log.rotation.z=Math.PI/2; } }
  // v169 修浮空白色方板：舊v162喺y=3.05硬加一塊大白方塊懸空冚住屋頂/農田；改為貼地角柱＋暖燈＋金邊旗杆（唔浮空）
  if((lv||1)>=4){ bx(g,plat+0.12,0.08,plat+0.12,cat82,0,0.25,0); }
  if((lv||1)>=8){
    const lpX=plat*0.44, lpZ=plat*0.44;
    bx(g,0.12,1.25,0.12,0x3f4754,lpX,0.86,lpZ);
    const lamp162=new THREE.Mesh(new THREE.SphereGeometry(0.18,12,10),new THREE.MeshBasicMaterial({color:0xffd76a}));
    lamp162.position.set(lpX,1.56,lpZ); g.add(lamp162);
  }
  if((lv||1)>=12){
    bx(g,plat+0.24,0.06,plat+0.24,0xf2c94c,0,0.3,0);
    const fpX=-plat*0.44, fpZ=plat*0.44;
    bx(g,0.09,1.85,0.09,0x7a4a2b,fpX,1.16,fpZ);
    bx(g,0.72,0.4,0.05,activeEraSkin168().roof||cat82,fpX+0.36,1.88,fpZ);
  }
  // v170 全建築向高空發展：除咗房屋變高樓，其餘建築每升3級喺貼地角落／中後位長高一層（零懸空、唔遮農田作物）
  const extra170=type!=="house"?Math.min(4,Math.floor((Math.max(1,lv||1)-1)/3)):0;
  let towerTop170=0;
  if(extra170>0){
    const skRoof170=activeEraSkin168().roof||cat82;
    if(type==="farm"){
      // 農田唔遮小麥南瓜，喺後角起一座貼地穀倉高塔，越高代表等級越高
      const sH=1.45+extra170*0.62, sx=-plat*0.34, sz=-plat*0.34;
      cyl(g,0.46,0.52,sH,0xe8dcc2,sx,0.24+sH/2,sz,10);
      cone(g,0.54,0.48,skRoof170,sx,0.24+sH+0.24,sz,10);
      towerTop170=0.24+sH+0.48;
    } else if(type==="wall"){
      const wH=2.1+extra170*0.48;
      bx(g,0.88,wH,0.92,0x7e8a9c,0,0.24+wH/2,0);
      cone(g,0.68,0.55,skRoof170,0,0.24+wH+0.27,0);
      towerTop170=0.24+wH+0.55;
    } else {
      // 倉庫／工廠／研究所／市集／兵營／鋸木等：貼地後角塔柱由地面0.24一路疊上去，每層有窗＋腰線
      const tx=type==="warehouse"?0:-plat*0.24, tz=type==="warehouse"?-plat*0.18:-plat*0.24;
      const baseW=type==="warehouse"?1.28:1.05, fh=0.72, startH=type==="warehouse"?1.55:1.45;
      bx(g,baseW,startH,baseW*0.92,type==="warehouse"?0xcfa063:0xd9dee8,tx,0.24+startH/2,tz);
      let yCur=0.24+startH;
      for(let i=0;i<extra170;i++){
        const fw=baseW*Math.pow(0.88,i+1);
        bx(g,fw+0.12,0.08,fw*0.92+0.12,skRoof170,tx,yCur+0.04,tz);
        bx(g,fw,fh,fw*0.92,i%2?0xd7e1ee:0xfff1d6,tx,yCur+0.08+fh/2,tz);
        bx(g,0.26,0.3,0.06,0xffdf8e,tx,yCur+0.08+fh/2,tz+fw*0.46+0.03);
        yCur+=0.08+fh;
      }
      cone(g,baseW*Math.pow(0.88,extra170)*0.68,0.55,skRoof170,tx,yCur+0.27,tz);
      towerTop170=yCur+0.55;
    }
  }
  const b=BUILDINGS.find(x=>x.id===type);
  const lab=labelSprite(`${b.icon} ${b.name} Lv.${lv}`); lab.name="bLabel68";
  lab.position.y=Math.max(bobH83?bobH83+0.45:type==="wall"||type==="factory"?3.0:type==="watchtower"?4.6:2.6, towerTop170?towerTop170+0.48:0); g.add(lab);
  // v87 清走浮動橙色光球：舊v55 DNA光球浮喺屋頂半空，同場景風格唔夾。
  // 變異色相仍然喺屋頂色/助手面板顯示，唔再用浮空圓點標記。
  const k=0.5*(1+Math.min(0.25,(lv-1)*0.02)); g.scale.setScalar(k); g.userData.baseScale=k; // v74 Peter真機：建築冇縮小主角好細。模型真縮至約五成（平台3.4→1.7闊，喺4單位格入面有空位），高樓靠層數向上唔靠底盤大
  return g;
}
const bridge=()=>window.__aenoScene||null;
const groundY=(x,z)=>{ const br=bridge(); const w=br&&br.getWorld(); return w&&w.heightAt?w.heightAt(x,z):0; };
function disposeObj(root,clonedMats=false){ if(!root) return;
  root.traverse(o=>{ if(o.geometry&&!o.geometry.userData.shared83&&!Object.values(GEOC82).includes(o.geometry)) o.geometry.dispose(); // v82/v83 共用幾何唔dispose
    if(o.isSprite&&o.material){ o.material.dispose(); } // v82 標籤貼圖快取共用唔dispose
    else if(clonedMats&&o.material) o.material.dispose(); }); }
function rebuildPlaced(animateLast=false){
  const br=bridge(); if(!br) return false;
  if(!placedGroup){ placedGroup=new THREE.Group(); placedGroup.name="playerBuildings"; br.scene.add(placedGroup); }
  while(placedGroup.children.length){ const old=placedGroup.children[0]; placedGroup.remove(old); disposeObj(old); } // 共用 MATC 材質唔 dispose，只放幾何同標籤貼圖
  farmSpots83=[];
  S.placed.forEach((p,i)=>{ const m=makeBuildingMesh(p.type,instLv75(p));
    m.position.set(p.x,groundY(p.x,p.z),p.z); m.rotation.y=p.rot||0; placedGroup.add(m);
    if(animateLast&&i===S.placed.length-1) anims.push({obj:m,t0:performance.now(),base:m.userData.baseScale}); });
  if(farmSpots83.length){ // v83 全部農田作物：小麥/南瓜各一個InstancedMesh（2 draw call，唔逐格clone）
    const wheatT=[],pumpT=[];
    for(const fg of farmSpots83){ const k=fg.scale.x,rot=fg.rotation.y,cs=Math.cos(rot),sn=Math.sin(rot);
      const put=(arr,ox,oz,h,r)=>arr.push({x:fg.position.x+(ox*cs+oz*sn)*k,y:fg.position.y+0.45*k,
        z:fg.position.z+(-ox*sn+oz*cs)*k,s:h*k,rot:rot+r});
      put(wheatT,-0.85,-0.75,1.13,0.4); put(wheatT,0.9,-0.85,1.13,2.2); put(pumpT,0.15,0.85,0.58,1.1); }
    for(const [nm,arr] of [["wheat",wheatT],["pumpkin",pumpT]]){
      const inst=makeInstanced83(nm,arr); if(inst) placedGroup.add(inst); } }
  updateLabels68(); window.__aenoColliders=S.placed.filter(p=>p.type!=="farm").map(p=>({x:p.x,z:p.z,r:((BUILDINGS.find(b=>b.id===p.type)||{}).foot||1.8)*0.85})); // v48 碰撞圈俾main推開主角/寵物
  try{ buildCoreHearth167(); }catch(e){} // v167 中央第一堆火→量子核心柱（4階，隨時代變形，舊存檔自動避開建築）
  return true;
}
// ---------- v167 中央核心（4階程序複合模型，零新GLB，唔用點光源保手機流暢） ----------
const CORE_TIERS167=[
  {tier:0,name:"第一堆營火",col:0xff9a3c,halo:0xffa94d,r:2.1},
  {tier:1,name:"青銅燈塔",col:0xffcf66,halo:0xffd27a,r:2.7},
  {tier:2,name:"工業光塔",col:0x7ef0ff,halo:0x66d9ff,r:3.2},
  {tier:3,name:"量子核心柱",col:0x66ffe0,halo:0x4ce8ff,r:3.9},
];
let coreHearth167=null, coreHearthTier167=-1, coreHearthSig167="", coreHearthPos167={x:0,z:0};
function coreTier167(){
  const eraIdx=Math.max(0,ERAS.indexOf(currentEra()));
  const tier=eraIdx>=6?3:eraIdx>=4?2:eraIdx>=2?1:0;
  return {tier,eraIdx,...CORE_TIERS167[tier],x:coreHearthPos167.x,z:coreHearthPos167.z};
}
function pickCorePos167(){
  const cands=[[0,0],[-1.8,2.6],[1.8,2.6],[0,3.8],[-3.0,0],[3.0,0]];
  for(const [cx,cz] of cands){
    if(!S.placed.some(p=>Math.hypot(p.x-cx,p.z-cz)<2.4)) return {x:cx,z:cz};
  }
  return {x:0,z:4.1};
}
function buildCoreHearth167(force=false){
  const br=bridge(); if(!br||!S) return false;
  const info=coreTier167(), pos=pickCorePos167(), sk168=activeEraSkin168();
  const haloCol168=sk168.halo||info.halo;
  const sig=info.tier+"|"+pos.x+","+pos.z+"|"+sk168.id;
  if(!force&&coreHearth167&&sig===coreHearthSig167) return true;
  if(coreHearth167){ br.scene.remove(coreHearth167); disposeObj(coreHearth167,true); coreHearth167=null; }
  coreHearthSig167=sig; coreHearthTier167=info.tier; coreHearthPos167=pos;
  const g=new THREE.Group(); g.name="coreHearth167";
  const animParts={flames:[],rings:[],orb:null,halo:null,tier:info.tier};
  const std=(c,r=0.75,m=0.08,e=0,ei=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,emissive:e,emissiveIntensity:ei});
  // 地面暖光圈＋輕量光柱（唔用PointLight，零額外光影負擔，一眼認出村中心主角）
  const haloMat=new THREE.MeshBasicMaterial({color:haloCol168,transparent:true,opacity:0.28,depthWrite:false,side:THREE.DoubleSide});
  const halo=new THREE.Mesh(new THREE.CircleGeometry(info.r*1.12,24),haloMat);
  halo.rotation.x=-Math.PI/2; halo.position.y=0.04; halo.renderOrder=1; g.add(halo);
  animParts.halo=halo;
  if(info.tier>=1){
    const beamH=3.4+info.tier*0.8;
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.42,beamH,12,1,true),
      new THREE.MeshBasicMaterial({color:haloCol168,transparent:true,opacity:0.13,depthWrite:false,side:THREE.DoubleSide}));
    beam.position.y=1.9+beamH/2; beam.renderOrder=2; g.add(beam);
  }
  if(info.tier===0){
    // Tier 0: 第一堆營火（7粒圍石＋交叉燒木＋雙層火焰錐）
    const stoneM=std(0x6f7785,0.92,0.04), logM=std(0x52341e,0.88,0.02);
    for(let i=0;i<7;i++){
      const a=i/7*Math.PI*2, rr=0.68;
      const st=new THREE.Mesh(new THREE.DodecahedronGeometry(0.18+(i%2)*0.04,0),stoneM);
      st.position.set(Math.cos(a)*rr,0.12,Math.sin(a)*rr); st.rotation.set(i*0.7,i*1.1,0); st.castShadow=true; g.add(st);
    }
    for(let i=0;i<3;i++){
      const lg=new THREE.Mesh(new THREE.CylinderGeometry(0.08,0.1,0.95,7),logM);
      lg.position.y=0.14; lg.rotation.z=Math.PI/2; lg.rotation.y=i*Math.PI/3; g.add(lg);
    }
    const fOut=new THREE.Mesh(new THREE.ConeGeometry(0.32,0.92,8),new THREE.MeshBasicMaterial({color:0xff7b29,transparent:true,opacity:0.9}));
    fOut.position.y=0.58; g.add(fOut); animParts.flames.push(fOut);
    const fIn=new THREE.Mesh(new THREE.ConeGeometry(0.19,0.62,7),new THREE.MeshBasicMaterial({color:0xffe066,transparent:true,opacity:0.95}));
    fIn.position.y=0.46; g.add(fIn); animParts.flames.push(fIn);
  } else if(info.tier===1){
    // Tier 1: 青銅燈塔（兩層石基＋青銅三腳火盆＋燈籠框＋琥珀晶體）
    const baseM=std(0x8a919e,0.86,0.08), bronzeM=std(0xb07c3e,0.38,0.68);
    const b1=new THREE.Mesh(new THREE.CylinderGeometry(0.92,1.08,0.28,8),baseM); b1.position.y=0.14; b1.castShadow=true; g.add(b1);
    const b2=new THREE.Mesh(new THREE.CylinderGeometry(0.62,0.78,0.24,8),baseM); b2.position.y=0.4; g.add(b2);
    const col=new THREE.Mesh(new THREE.CylinderGeometry(0.24,0.34,1.15,8),bronzeM); col.position.y=1.08; col.castShadow=true; g.add(col);
    for(let i=0;i<3;i++){
      const a=i/3*Math.PI*2;
      const strut=new THREE.Mesh(new THREE.BoxGeometry(0.08,0.78,0.08),bronzeM);
      strut.position.set(Math.cos(a)*0.34,1.98,Math.sin(a)*0.34); g.add(strut);
    }
    const cap=new THREE.Mesh(new THREE.ConeGeometry(0.56,0.38,8),bronzeM); cap.position.y=2.52; g.add(cap);
    const orb=new THREE.Mesh(new THREE.OctahedronGeometry(0.28,0),new THREE.MeshStandardMaterial({color:haloCol168,roughness:0.2,metalness:0.15,emissive:haloCol168,emissiveIntensity:0.95}));
    orb.position.y=1.98; g.add(orb); animParts.orb=orb;
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.52,0.045,8,20),bronzeM);
    ring.rotation.x=Math.PI/2; ring.position.y=1.66; g.add(ring); animParts.rings.push(ring);
  } else if(info.tier===2){
    // Tier 2: 工業光塔（鋼鐵底座＋支柱＋旋轉銅環＋玻璃燈罩＋能量頂錐）
    const steelM=std(0x4b5563,0.42,0.72), brassM=std(0xd4a34c,0.3,0.82);
    const plinth=new THREE.Mesh(new THREE.CylinderGeometry(1.02,1.2,0.32,8),steelM); plinth.position.y=0.16; plinth.castShadow=true; g.add(plinth);
    const core=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.42,1.6,10),steelM); core.position.y=1.12; core.castShadow=true; g.add(core);
    for(let i=0;i<4;i++){
      const a=i/4*Math.PI*2;
      const fin=new THREE.Mesh(new THREE.BoxGeometry(0.11,1.35,0.28),steelM);
      fin.position.set(Math.cos(a)*0.48,0.92,Math.sin(a)*0.48); fin.rotation.y=-a; g.add(fin);
    }
    const glass=new THREE.Mesh(new THREE.CylinderGeometry(0.36,0.36,0.85,12),new THREE.MeshBasicMaterial({color:haloCol168,transparent:true,opacity:0.28,depthWrite:false}));
    glass.position.y=2.2; g.add(glass);
    const orb=new THREE.Mesh(new THREE.SphereGeometry(0.25,12,10),new THREE.MeshBasicMaterial({color:haloCol168}));
    orb.position.y=2.2; g.add(orb); animParts.orb=orb;
    const ring=new THREE.Mesh(new THREE.TorusGeometry(0.68,0.06,8,24),brassM);
    ring.rotation.x=Math.PI/2; ring.position.y=1.82; g.add(ring); animParts.rings.push(ring);
    const tip=new THREE.Mesh(new THREE.ConeGeometry(0.22,0.48,8),brassM); tip.position.y=2.86; g.add(tip);
  } else {
    // Tier 3: 量子核心柱（暗合金底座＋雙反向旋轉環＋浮空量子晶核）
    const alloyM=std(0x1f2b40,0.28,0.86), trimM=std(haloCol168,0.22,0.5,haloCol168,0.7);
    const base=new THREE.Mesh(new THREE.CylinderGeometry(1.12,1.34,0.34,8),alloyM); base.position.y=0.17; base.castShadow=true; g.add(base);
    const collar=new THREE.Mesh(new THREE.CylinderGeometry(0.68,0.92,0.26,8),trimM); collar.position.y=0.45; g.add(collar);
    for(let i=0;i<3;i++){
      const a=i/3*Math.PI*2;
      const pil=new THREE.Mesh(new THREE.BoxGeometry(0.14,2.1,0.22),alloyM);
      pil.position.set(Math.cos(a)*0.68,1.52,Math.sin(a)*0.68); pil.rotation.y=-a; g.add(pil);
    }
    const r1=new THREE.Mesh(new THREE.TorusGeometry(0.76,0.055,8,28),trimM);
    r1.position.y=2.1; g.add(r1); animParts.rings.push(r1);
    const r2=new THREE.Mesh(new THREE.TorusGeometry(0.56,0.045,8,24),std(0xffd76a,0.2,0.85,0xffc145,0.45));
    r2.position.y=2.1; g.add(r2); animParts.rings.push(r2);
    const orb=new THREE.Mesh(new THREE.OctahedronGeometry(0.36,1),new THREE.MeshBasicMaterial({color:haloCol168}));
    orb.position.y=2.1; g.add(orb); animParts.orb=orb;
    const crown=new THREE.Mesh(new THREE.TorusGeometry(0.96,0.03,6,28),new THREE.MeshBasicMaterial({color:haloCol168,transparent:true,opacity:0.65}));
    crown.rotation.x=Math.PI/2; crown.position.y=0.62; g.add(crown); animParts.rings.push(crown);
  }
  const baseY=groundY(pos.x,pos.z);
  g.scale.setScalar(1.32); // v168 放大中央核心主角感，一眼認出村中心
  g.position.set(pos.x,baseY,pos.z);
  g.userData={animParts,clonedMats:true};
  br.scene.add(g); coreHearth167=g;
  return true;
}
(function hearthLoop167(){ requestAnimationFrame(hearthLoop167);
  if(!coreHearth167||document.getElementById("arenaWrap63")||document.getElementById("tideWrap")) return;
  if(matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
  const ap=coreHearth167.userData?.animParts; if(!ap) return;
  const t=performance.now()/1000;
  if(ap.flames.length){
    ap.flames.forEach((f,i)=>{
      const s=0.9+0.14*Math.sin(t*(7.5+i*2.1)+i);
      f.scale.set(0.94+0.07*Math.cos(t*9+i),s,0.94+0.07*Math.sin(t*8+i));
      f.rotation.y=t*(i?1.4:-0.9);
    });
  }
  if(ap.orb){
    ap.orb.position.y=(ap.tier===1?1.98:ap.tier===2?2.2:2.1)+Math.sin(t*2.4)*0.09;
    ap.orb.rotation.y=t*0.85;
  }
  if(ap.rings.length){
    ap.rings.forEach((rg,i)=>{
      if(ap.tier===3&&i<2){ rg.rotation.x=t*(i?0.9:-0.75)+i; rg.rotation.y=t*(i?-0.6:0.8); }
      else rg.rotation.z=t*(i%2?-0.5:0.45);
    });
  }
  if(ap.halo){ ap.halo.material.opacity=0.18+0.06*Math.sin(t*2.2); }
})();
function updateLabels68(){ if(!placedGroup) return; const br=bridge(), cam=br&&br.camera;
  try{ if(S&&coreHearth167&&coreTier167().tier!==coreHearthTier167) buildCoreHearth167(); }catch(e){}
  const av=br&&br.getAvatar?br.getAvatar():null;
  const items=placedGroup.children.map(g=>({g,lab:g.getObjectByName("bLabel68"),
    d:cam?Math.hypot(g.position.x-cam.position.x,g.position.z-cam.position.z):0})).filter(x=>x.lab);
  items.sort((a,b)=>a.d-b.d);
  items.forEach((x,i)=>{ let vis=i<2&&x.d<34;
    // v83 標籤/建築喺鏡頭同雪凛之間、或者貼近雪凛，就收起唔遮主角
    if(vis&&av&&cam){ const gx=x.g.position.x,gz=x.g.position.z;
      if(Math.hypot(gx-av.position.x,gz-av.position.z)<3.2) vis=false;
      else { const vx=av.position.x-cam.position.x,vz=av.position.z-cam.position.z;
        const wx=gx-cam.position.x,wz=gz-cam.position.z, L2=vx*vx+vz*vz||1;
        const t=(wx*vx+wz*vz)/L2;
        if(t>0.15&&t<0.92&&Math.hypot(wx-vx*t,wz-vz*t)<1.7) vis=false; } }
    x.lab.visible=vis; }); } // v73 標籤只顯示最近2個兼唔太遠，唔疊埋唔混亂
whenModels83(["cottage","warehouse","lab","wheat","pumpkin","worker","pine","shrub","wolf","fox"],
  ()=>{ if(S){ rebuildPlaced(); rebuildWorkerVisuals60(true); } }); // v83 模型載完換上Bob外觀，之前用舊外觀唔等
function waitBridge(){ if(rebuildPlaced()) return; let n=0;
  const iv=setInterval(()=>{ if(rebuildPlaced()||++n>60) clearInterval(iv); },250); }
// 起建築動畫：由地台彈起，唔係憑空閃出嚟
(function animLoop(){ requestAnimationFrame(animLoop); const now=performance.now();
  for(let i=anims.length-1;i>=0;i--){ const a=anims[i], t=Math.min(1,(now-a.t0)/850);
    const e=1-Math.pow(1-t,3), bounce=t<1?Math.sin(t*Math.PI)*0.08:0;
    a.obj.scale.set(a.base*(0.85+0.15*e),a.base*Math.max(0.04,e+bounce),a.base*(0.85+0.15*e));
    if(t>=1){ a.obj.scale.setScalar(a.base); anims.splice(i,1); } } })();

function openBuildSheet(){ renderBuildSheet(); closeAllSheets50(); buildSheet.classList.add("open"); buildSheet.scrollTop=0; updateShadow3D(); } // v87 建造模式先顯示格線
window.__aenoOpenBuild=openBuildSheet; // 底部建造掣同名同效（唔靠?test鉤子）
window.__aenoOpenCore=(sectionId)=>{ closeAllSheets50(); if(panel){ panel.classList.add("open"); render();
  const el=sectionId&&panel.querySelector("#"+sectionId);
  if(el) setTimeout(()=>{ panel.scrollTop=Math.max(0,el.offsetTop-70); el.style.outline="2px solid #ffd76a";
    setTimeout(()=>el.style.outline="",1600); },60); } };
function closeBuildSheet(){ if(buildSheet) buildSheet.classList.remove("open"); updateShadow3D(); } // v87 離開建造收起格線
function renderBuildSheet(){ if(!buildSheet) return; const _st59=buildSheet.scrollTop;
  const era=currentEra();
  buildSheet.querySelector("#buildRes").innerHTML=
    `<span>🌍 ${era.name} · ${era.age}</span><span>${nextEraHint()}</span>`+
    RES.map(([k,n,i])=>`<span>${i}${n} ${Math.floor(S.res[k])}</span>`).join("");
  buildSheet.querySelector("#buildGrid").innerHTML=BUILDINGS.map(b=>{ const c=newCost(b), ok=canAfford(c), un=buildingUnlocked(b);
    const n=S.placed.filter(p=>p.type===b.id).length, t=techOf(b.tech);
    if(!un) return `<button class="build-card locked" data-locked="${b.tech}">
      <span class="build-ico">🔒</span><b>${b.name}</b>
      <small>${b.desc} · 未解鎖</small>
      <small class="build-cost lack">先研究 ${t.icon}${t.name}（撳入科技樹）</small></button>`;
    return `<button class="build-card" data-build="${b.id}" ${ok?"":"disabled"}>
      <span class="build-ico">${b.icon}</span><b>${b.name}</b>
      <small>「${signature166(b.id).flavor}」${signature166(b.id).synergy}${signature166(b.id).now?` · ${signature166(b.id).now}`:""}</small>
      <small>${b.desc}${JOB_OF58[b.id]?` · 開工${Math.round(laborMul58(b.id)*100)}%`:""}${adjBonus58(b.id)?` · 相鄰${adjBonus58(b.id)>0?"+":""}${Math.round(adjBonus58(b.id)*100)}%`:""} · 已起${b.id==="house"?houseCount()+"座（起始"+START_HOUSES+"＋新起"+n+"）":n+"座"} · 各座${lvList75(b.id)}（新起Lv.1） · 佔地半徑${b.foot}</small>
      <small class="${ok?"build-cost":"build-cost lack"}">${ok?"起一座 ":"資源唔夠 "}${costText(c)}</small></button>`; }).join("");
  buildSheet.querySelectorAll("[data-build]").forEach(el=>el.onclick=()=>startPlacing(el.dataset.build));
  buildSheet.querySelectorAll("[data-locked]").forEach(el=>el.onclick=()=>openTechSheet(el.dataset.locked));
  if(_st59) buildSheet.scrollTop=_st59; // v59 重繪唔重置捲動，玩家捲到瞭望塔唔好彈返頂
}

// ---------- v72 建築清單面板（Peter真機：搵唔到手動升級、建咗乜要逐個圖畫搵） ----------
// 清單列晒每幢已建建築（等級/產出/位置），每幢有明顯大「⬆️手動升級」掣同「📍跳去」掣，唔使喺圖畫慢慢搵。
let listSheet72=null;
function outputText72(b){ const n=builtCount(b.id);
  const perDay=v=>(v/GAME_DAYS_PER_REAL_MIN).toFixed(1);
  const g=n>0?Math.pow(effLv75(b.id),0.65)*laborMul58(b.id)*(1+adjBonus58(b.id)):0;
  const base=(1+eraBonus())*bhMul()*(isStarving()?0.7:1);
  const prod={lumber:["🪵木",6],sawmill:["🪵木",3],quarry:["🪨石",5],farm:["🌾糧",8],ironmine:["🔩鐵",3],market:["🪙金幣",4],factory:["🪙金幣",8]}[b.id];
  if(prod) return `產出 ${prod[0]} 約${perDay(prod[1]*g*base)}/遊戲日（共${n}座合計）· 開工${Math.round(laborMul58(b.id)*100)}%${laborMul58(b.id)<1?" ⚠️唔夠工人開工，產出打折":""}${adjBonus58(b.id)?` · 相鄰${adjBonus58(b.id)>0?"+":""}${Math.round(adjBonus58(b.id)*100)}%`:""}`;
  if(b.id==="house") return `${houseTierName61()} · 共${houseCount()}幢 · 人口上限${popCap47()}（而家${S.workers}人）· 升級向高樓要人口`;
  if(b.id==="warehouse") return `倉容上限 ${cap()}（每人250×倉庫Lv放大）· 爆倉先賣盈餘/加工，唔好亂升`;
  if(b.id==="wall") return `城牆完整度 ${Math.floor(S.wallPct)}%（100%觸發獸潮）· 共${n}段`;
  if(b.id==="lab") return `研究加速（研究所越多越快）· 共${n}座 · ${signature166("lab").synergy} · ${signature166("lab").now}`;
  if(b.id==="barracks") return `保安駐守，獸潮減傷（而家減傷${Math.round(security58().def*100)}%）· 保安${security58().guards}人`;
  if(b.id==="arsenal") return `鍛造武器，獸潮增傷（而家增傷${Math.round(security58().atk*100)}%）· 兵工${security58().smiths}人`;
  if(b.id==="watchtower") return `保安預警，擴土探索加速 · 共${n}座`;
  return b.desc; }
function manualUpgrade72(id,placedIdx=null){ const b=BUILDINGS.find(x=>x.id===id); if(!b) return false;
  let pl=placedIdx!==null&&placedIdx!==undefined?S.placed[+placedIdx]:lowestInst75(id);
  if(pl&&pl.type!==id) pl=null;
  const startHouse=id==="house"&&!pl; // 冇新屋就升起始茅屋；有新屋Lv1就先升最低嗰座，獨立升級
  if(!pl&&!startHouse){ toast34(`🏗️ ${b.name}未起，先起一座Lv.1先升級得`); return false; }
  const from=startHouse?Math.max(1,S.lv.house||2):instLv75(pl), c=costOf(b,from);
  if(startHouse?S.houseUp88:upgrading88(pl)){ const left=Math.max(0,Math.ceil(((startHouse?S.houseUp88.doneAt:pl.upDoneAt)-Date.now())/1000));
    toast34(`⏳ 呢座${b.name}升級緊，剩${researchDurText88(left)}，完成先再升`); return false; }
  if(!canAfford(c)){ toast34(`⬆️ 升級呢座${b.name} Lv.${from}→${from+1}要 ${costText(c)}${lackSuffix(c)}`); return false; }
  pay(c); const secs88=startUpgrade88(b,startHouse?null:pl,from);
  save(); render(); renderList72();
  toast34(`⬆️ 開始升級一座${b.icon}${b.name} Lv.${from}→${from+1}，${researchDurText88(secs88)}後完成，其他座不變`);
  return true; }
function locate72(type,idx){ const list=S.placed.filter(pl=>pl.type===type); const pl=list[idx]||list[0];
  const b=BUILDINGS.find(x=>x.id===type);
  if(!pl){ toast34(b&&b.id==="house"?"🏠 起始營地茅屋喺領地中心附近":"📍 呢種建築未起，冇位置跳"); return; }
  closeAllSheets50(); const br=bridge();
  if(br){ const y=groundY(pl.x,pl.z); br.controls.target.set(pl.x,y+1.2,pl.z);
    const dir=new THREE.Vector3(); br.camera.getWorldDirection(dir);
    br.camera.position.set(pl.x-dir.x*11,y+6,pl.z-dir.z*11); }
  toast34(`📍 已跳去 ${b.icon}${b.name} 第${(idx||0)+1}座 Lv.${instLv75(pl)}（位置 ${Math.round(pl.x)},${Math.round(pl.z)}）`); }
// v162 爆倉／每日訂單：訂單交加工品換金幣（唔派AENO唔動發行），一鍵加工消化原料
const order162=()=>{ const day=new Date().toISOString().slice(0,10); if(!S.order162||S.order162.day!==day){ const keys=Object.keys(GOODS67);
  const k=keys[[...day].reduce((a,c)=>a+c.charCodeAt(0),0)%keys.length]; S.order162={day,good:k,need:20,gold:400,claimed:false}; } return S.order162; };
function claimOrder162(){ const o=order162(); if(o.claimed){ toast34("📦 今日訂單已交，聽日再有新訂單"); return false; }
  if((S.goods[o.good]||0)<o.need){ toast34(`📦 訂單要 ${GOODS67[o.good][0]}×${o.need}，而家得${Math.floor(S.goods[o.good]||0)}，撳一鍵加工消化原料`); return false; }
  S.goods[o.good]-=o.need; S.res.gold+=o.gold; o.claimed=true; save(); render(); renderList72();
  toast34(`📦 訂單完成：交${GOODS67[o.good][0]}×${o.need}，金幣+${o.gold}`); return true; }
function processNow162(){ let made=0; for(const [gk,[, ,raw,bld]] of Object.entries(GOODS67)){ if(!builtCount(bld)) continue;
    const use=Math.min(60,Math.floor(((S.res[raw]||0)+(S.overflow?.[raw]||0))/3)*3); if(use<3) continue;
    let left=use; const fromRes=Math.min(left,S.res[raw]||0); S.res[raw]-=fromRes; left-=fromRes;
    if(left>0&&S.overflow?.[raw]) S.overflow[raw]-=left; S.goods[gk]+=use/3; made+=use/3; }
  if(made){ save(); render(); renderList72(); toast34(`🏭 一鍵加工完成：加工品+${made}（3原料→1加工品）`); }
  else toast34("🏭 未有鋸木廠／工廠，或者原料唔夠加工"); return made; }
const overflow162=()=>Object.entries(S.overflow||{}).filter(([,v])=>v>=1);
// ---------- v168 房屋每5級居民故事（按歷史最高單屋Lv防拆屋重刷）＋農田滿倉祭品（封頂92%絕唔撞100%觸發獸潮） ----------
const HOUSE_STORIES168=[
  {lv:5,title:"木窗睇星",text:"阿伯喺二樓開咗村入面第一道木窗，全村第一次唔使吹風睇星星。",reward:{wood:40,gold:40}},
  {lv:10,title:"樓梯講古",text:"细路喺石屋樓梯口整咗個故事角，每晚輪流講祖輩點起第一堆火。",reward:{stone:50,gold:80}},
  {lv:15,title:"天台燈串",text:"高樓頂層掛起暖燈，夜間返工嘅工人遠遠就見到屋企方向。",reward:{food:60,gold:140}},
  {lv:20,title:"空中菜園",text:"頂樓居民喺陽台種起香草，成條村嘅乾糧都帶住淡淡香氣。",reward:{food:90,gold:200}},
  {lv:25,title:"雲端鐘樓",text:"摩天樓裝咗座小銅鐘，獸潮警戒前會輕敲提醒大家收好細軟。",reward:{iron:60,gold:300}},
  {lv:30,title:"星際家書",text:"居民將呢 300 遊戲年嘅回憶刻落金屬牌，準備第日帶去新星球。",reward:{iron:100,gold:420}},
];
function storiesEnsure168(){
  if(!S.stories168||typeof S.stories168!=="object") S.stories168={maxHouseLv:0,claimed:{}};
  if(!S.stories168.claimed||typeof S.stories168.claimed!=="object") S.stories168.claimed={};
  return S.stories168;
}
function syncHouseStories168(){
  const st=storiesEnsure168(), curMax=maxLv75("house");
  if(curMax>(st.maxHouseLv||0)){ st.maxHouseLv=curMax; return true; }
  return false;
}
function claimHouseStory168(lv){
  const st=storiesEnsure168(); syncHouseStories168();
  const s=HOUSE_STORIES168.find(x=>x.lv===lv);
  if(!s||st.claimed[lv]||st.maxHouseLv<lv){ toast34("📖 仲未解鎖呢段居民故事"); return false; }
  st.claimed[lv]=Date.now();
  for(const k in s.reward){ const c169=cap(), lim=k==="gold"?999999:c169, raw=(S.res[k]||0)+s.reward[k];
    if(raw>lim){ S.overflow[k]=Math.min(Math.max(S.overflow[k]||0,c169*0.5),(S.overflow[k]||0)+(raw-lim)); }
    S.res[k]=Math.min(lim,raw); }
  save(); render(); renderList72();
  toast34(`📖 故事「${s.title}」：${s.text}（謝禮 ${costText(s.reward)}）`); flyReward57(`📖 ${s.title}`); return true;
}
const FARM_OFFER_CAP168=92; // v168 嚴格封頂92%：絕唔會自動推上100%誤觸獸潮
function offeringEnsure168(){
  const day=dailyKey53();
  if(!S.offering168||typeof S.offering168!=="object") S.offering168={day,count:0,shield:0};
  if(S.offering168.day!==day){ S.offering168.day=day; S.offering168.count=0; }
  return S.offering168;
}
function offerFarm168(){
  const o=offeringEnsure168(), c=cap();
  const foodPool=(S.res.food||0)+(S.overflow?.food||0);
  if(o.count>=3){ toast34("🌾 今日農田祭品已滿 3/3，聽日再獻祭"); return false; }
  if(foodPool<c*0.8&&(S.overflow?.food||0)<1){ toast34("🌾 糧倉未滿 80%，留返糧食養工人先啦"); return false; }
  const cost=60; if(foodPool<cost){ toast34(`🌾 祭品需要 🌾${cost}`); return false; }
  let left=cost; const fromOv=Math.min(left,S.overflow?.food||0);
  if(fromOv>0){ S.overflow.food-=fromOv; if(S.overflow.food<=0) delete S.overflow.food; left-=fromOv; }
  if(left>0) S.res.food=Math.max(0,(S.res.food||0)-left);
  o.count++;
  let msg="";
  if(S.wallPct<FARM_OFFER_CAP168){
    const prev=Math.floor(S.wallPct); S.wallPct=Math.min(FARM_OFFER_CAP168,S.wallPct+6);
    msg=`🌾 農田滿倉祭品修牆：完整度 ${prev}% → ${Math.floor(S.wallPct)}%（封頂${FARM_OFFER_CAP168}%，唔會誤觸100%獸潮）`;
  } else {
    o.shield=Math.min(3,(o.shield||0)+1);
    msg=`🌾 城牆已近滿，祭品轉為臨時護盾（現有 ${o.shield}/3，唔會誤觸100%獸潮）`;
  }
  save(); render(); renderList72(); updateWallRing47();
  toast34(msg); flyReward57("🌾 祭品完成"); return true;
}
function renderList72(){ if(!listSheet72) return; const st=listSheet72.scrollTop;
  const built=BUILDINGS.filter(b=>builtCount(b.id)>0||b.id==="house");
  const unbuilt=BUILDINGS.filter(b=>!(builtCount(b.id)>0||b.id==="house"));
  const total=S.placed.length+START_HOUSES;
  let html=`<div class="list72-sum">共 ${total} 座建築（起始茅屋${START_HOUSES}＋自己起${S.placed.length}）· 人口 ${S.workers}/${popCap47()} · 🪙金幣 ${Math.floor(S.res.gold)}<br><small>⬆️每座獨立升級，新起一律Lv.1，唔會繼承同類高等級；📍跳去即刻飛去嗰幢，唔使喺圖畫搵。<br>⏱升級無封頂、越高等級越耐：公開基準現實1日=遊戲10年，Lv35約2.8日（28遊戲年）、Lv40約5.7日（57遊戲年）、Lv50約12.2日（122遊戲年）。</small></div>`;
  { const o=order162(), ov=overflow162(), off=offeringEnsure168(), c168=cap();
    const canOffer=off.count<3&&((S.res.food||0)+(S.overflow?.food||0)>=Math.max(60,c168*0.8)||(S.overflow?.food||0)>=1);
    html+=`<div class="list72-type"><b>📦 每日訂單：交 ${GOODS67[o.good][1]}${GOODS67[o.good][0]}×${o.need} 換 🪙${o.gold}</b><small>而家有${Math.floor(S.goods[o.good]||0)} · 木板${Math.floor(S.goods.plank||0)} 石磚${Math.floor(S.goods.brick||0)} 乾糧${Math.floor(S.goods.ration||0)}${ov.length?` · ⚠️爆倉溢出 ${ov.map(([k,v])=>k+Math.floor(v)).join(" ")}`:""}</small>
    <button class="list72-up" data-order162="1" ${o.claimed?"disabled":""}>${o.claimed?"✅ 今日訂單已交":"📦 交訂單"}</button>
    <button class="list72-up" data-process162="1">🏭 一鍵加工（原料→加工品）</button>
    <button class="list72-up" data-offer168="1" ${canOffer?"":"disabled"}>🌾 滿倉祭品修牆（${off.count}/3 · 封頂${FARM_OFFER_CAP168}% · 護盾${off.shield||0}/3）</button></div>`; }
  { const em=eraMilestoneEnsure168(), eraIdx=Math.max(0,ERAS.indexOf(currentEra()));
    const availGifts=ERA_GIFTS168.filter(g=>g.era<=eraIdx&&!em.claimed[g.era]).length;
    html+=`<div class="list72-type"><b>👑 時代里程碑與皮膚（${currentEra().name}${eraResearchMul168()>1?" · 研究時間-10%生效中（2×封頂內）":""}）</b><small>免費外觀皮膚只改屋頂／中央燈塔色系，唔派真 AENO</small>
    <button class="list72-up" data-eragift168="1" ${availGifts?"":"disabled"}>${availGifts?`🎁 領開工禮包（${availGifts}檔）`:"✅ 已領目前時代開工禮"}</button>
    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px">${ERA_SKINS168.map(sk=>{ const ok=eraIdx>=sk.minEra, on=em.skin===sk.id; return `<button class="list72-locate" data-skin168="${sk.id}" ${ok?"":"disabled"}>${on?"✨":""}${sk.name}${ok?"":"🔒"}</button>`; }).join("")}</div></div>`; }
  { const ss=storiesEnsure168(); syncHouseStories168();
    const rows=HOUSE_STORIES168.filter(x=>ss.maxHouseLv>=x.lv||x.lv===5||ss.claimed[x.lv]).slice(0,4);
    html+=`<div class="list72-type"><b>📖 居民故事（歷史最高單屋 Lv.${ss.maxHouseLv} · 每5級一段，拆屋唔重複）</b>
    ${rows.map(x=>{ const un=ss.maxHouseLv>=x.lv, cl=!!ss.claimed[x.lv]; return `<div class="list72-row"><span>Lv.${x.lv}「${x.title}」<small>${un?x.text:"升到單屋 Lv."+x.lv+" 解鎖"}</small></span><button class="list72-locate" data-story168="${x.lv}" ${!un||cl?"disabled":""}>${cl?"✅已讀":un?"🎁領謝禮":"🔒"}</button></div>`; }).join("")}</div>`; }
  html+=`<div class="list72-h">✅ 已建建築 ${built.length}類（撳大掣手動升級）</div>`;
  for(const b of built){ const low=lowestInst75(b.id), from=low?instLv75(low):Math.max(1,S.lv.house||2), c=costOf(b,from), ok=canAfford(c);
    const instances=b.id==="house"?[...Array.from({length:START_HOUSES},()=>({start:true,idx:-1})),
        ...S.placed.map((pl,gidx)=>({pl,gidx})).filter(x=>x.pl.type==="house").map((x,idx)=>({start:false,idx,gidx:x.gidx,pl:x.pl}))]
      :S.placed.map((pl,gidx)=>({pl,gidx,idx:S.placed.filter((q,j)=>q.type===b.id&&j<=gidx).length-1})).filter(x=>x.pl.type===b.id);
    html+=`<div class="list72-type"><b>${b.icon} ${b.name} · ${b.id==="house"?houseCount():builtCount(b.id)}座 · 各座${lvList75(b.id)}</b><small>${outputText72(b)}</small>
      <button class="list72-up" data-up72="${b.id}" ${ok?"":"disabled"}>⬆️ 升級最低嗰座 Lv.${from}→${from+1}：${costText(c)} · ⏱${researchDurText88(upgradeSecs88(from))}${lackSuffix(c)}</button></div>`;
    instances.forEach((inst,i)=>{ const ilv=inst.start?Math.max(1,S.lv.house||2):instLv75(inst.pl);
      const ic=costOf(b,ilv), iok=canAfford(ic);
      html+=`<div class="list72-row"><span>${b.icon} 第${i+1}座 Lv.${ilv}${inst.start?"（起始營地）":`（位置 ${Math.round(inst.pl.x)},${Math.round(inst.pl.z)}）`}</span>
      ${inst.start?"":`<button class="list72-locate" data-locate72="${b.id}:${inst.idx}">📍跳去</button>`}
      <button class="list72-up-sm" data-up72="${b.id}" data-up-inst75="${inst.start?"":inst.gidx}" ${iok?"":"disabled"}>${inst.start?(S.houseUp88?`⏳升級緊 ${upPct162(S.houseUp88.startAt,S.houseUp88.doneAt,ilv)}% 剩${researchDurText88(Math.max(0,Math.ceil((S.houseUp88.doneAt-Date.now())/1000)))}`:"⬆️升呢座→Lv."+(ilv+1)+" ⏱"+researchDurText88(upgradeSecs88(ilv))):(upgrading88(inst.pl)?`⏳升級緊 ${upPct162(inst.pl.upStartAt,inst.pl.upDoneAt,ilv)}% 剩${researchDurText88(Math.max(0,Math.ceil((inst.pl.upDoneAt-Date.now())/1000)))}`:"⬆️升呢座→Lv."+(ilv+1)+" ⏱"+researchDurText88(upgradeSecs88(ilv)))}</button>${(inst.start?S.houseUp88:upgrading88(inst.pl))?`<span class="upbar162"><i style="width:${inst.start?upPct162(S.houseUp88.startAt,S.houseUp88.doneAt,ilv):upPct162(inst.pl.upStartAt,inst.pl.upDoneAt,ilv)}%"></i></span>`:""}</div>`; }); }
  if(unbuilt.length){ html+=`<div class="list72-h">🏗️ 未起建築 ${unbuilt.length}類（起一座或者先研究科技）</div>`;
    for(const b of unbuilt){ const un=buildingUnlocked(b), t=techOf(b.tech), c=newCost(b);
      html+=`<div class="list72-row"><span>${un?b.icon:"🔒"} ${b.name}（未起）<small>${un?b.desc+" · 起一座 "+costText(c):"先研究 "+t.icon+t.name}</small></span>
        ${un?`<button class="list72-locate" data-new72="${b.id}" ${canAfford(c)?"":"disabled"}>🏗️起一座${lackSuffix(c)}</button>`
            :`<button class="list72-locate" data-tech72="${b.tech}">🔬科技樹</button>`}</div>`; } }
  listSheet72.querySelector("#list72Body").innerHTML=html;
  listSheet72.querySelectorAll("[data-order162]").forEach(el=>el.onclick=claimOrder162);
  listSheet72.querySelectorAll("[data-process162]").forEach(el=>el.onclick=processNow162);
  listSheet72.querySelectorAll("[data-offer168]").forEach(el=>el.onclick=offerFarm168);
  listSheet72.querySelectorAll("[data-eragift168]").forEach(el=>el.onclick=claimEraGift168);
  listSheet72.querySelectorAll("[data-skin168]").forEach(el=>el.onclick=()=>setEraSkin168(el.dataset.skin168));
  listSheet72.querySelectorAll("[data-story168]").forEach(el=>el.onclick=()=>claimHouseStory168(+el.dataset.story168));
  listSheet72.querySelectorAll("[data-up72]").forEach(el=>el.onclick=()=>manualUpgrade72(el.dataset.up72,el.dataset.upInst75===""||el.dataset.upInst75===undefined?null:+el.dataset.upInst75));
  listSheet72.querySelectorAll("[data-locate72]").forEach(el=>el.onclick=()=>{ const[t,i]=el.dataset.locate72.split(":"); locate72(t,+i); });
  listSheet72.querySelectorAll("[data-new72]").forEach(el=>el.onclick=()=>startPlacing(el.dataset.new72));
  listSheet72.querySelectorAll("[data-tech72]").forEach(el=>el.onclick=()=>openTechSheet(el.dataset.tech72));
  listSheet72.scrollTop=st; }
function openList72(){ if(!listSheet72) return; renderList72(); closeAllSheets50();
  listSheet72.classList.add("open"); listSheet72.scrollTop=0; }
window.__aenoOpenList72=openList72;
const footOf=id=>(BUILDINGS.find(b=>b.id===id)||{}).foot||1.8;
const tileKey=(x,z)=>{const t=tileAt74(x,z);return tileKey74(t.gx,t.gz);}; // v74 同一套格座標
function validSpot(x,z,type){ const foot=footOf(type);
  if(inWild103(x,z)) return "🌲城外野外（河/海/山/森林冒險點），唔可以起樓壓住"; // v103
  if(Math.hypot(x,z)+foot>(S.territory?S.territory.r:12)+0.5) return `建築佔地超出領地（半徑${S.territory.r}），先擴土開拓`;
  // v65 Peter手機實測：半徑已擴到44、畫面大把空地，卻因逐格未探索/未佔領話冇合法空位。
  // 擴土擴咗嘅地就係自己地：半徑內空地直接起得，探索/佔領只攞資源碎片，唔再三層卡死建造。
  // 合法判定只剩三樣：佔地唔出領地半徑、唔擋出生點、唔同已有建築重疊。
  if(Math.hypot(x,z-7)<3.4) return "唔好擋住出生點";
  const hit=S.placed.find(p=>Math.hypot(p.x-x,p.z-z)<foot+footOf(p.type)+0.4);
  if(hit) return "佔地重疊：太近"+(BUILDINGS.find(b=>b.id===hit.type)||{}).name;
  return ""; }
const SNAP59=TILE74; // v74 建造吸附=領土格：一格4單位，預覽中心永遠係格中心，同黑影/佔領格完全重疊
const snap59=v=>Math.round(v/SNAP59)*SNAP59;
function nearestValid59(x,z,type){ // 由手指位置向外螺旋搵最近可建大格
  const cx=snap59(x),cz=snap59(z);
  for(let r=0;r<=((S.territory?S.territory.r:12)*2+TILE74);r+=SNAP59) for(let dx=-r;dx<=r;dx+=SNAP59) for(let dz=-r;dz<=r;dz+=SNAP59){
    if(Math.max(Math.abs(dx),Math.abs(dz))!==r) continue;
    if(!validSpot(cx+dx,cz+dz,type)) return {x:cx+dx,z:cz+dz}; }
  return null; }
function startPlacing(type){ const b=BUILDINGS.find(x=>x.id===type), c=newCost(b);
  if(S.placed.length>=200){ toast34("🏗️ 建築已到上限200座，唔再起新座（舊建築保留唔刪）"); return; }
  if(!buildingUnlocked(b)){ const t=techOf(b.tech); toast34(`🔒 ${b.name}未解鎖，先研究${t.icon}${t.name}`); openTechSheet(b.tech); return; }
  if(!canAfford(c)){ toast34(`資源唔夠起${b.name}，要 ${costText(c)}`); return; }
  const br=bridge(); if(!br){ toast34("3D場景未載入完，等陣再撳建造"); return; }
  closeBuildSheet(); cancelPlacing(true);
  // 預設放位要喺鏡頭前方睇得到（舊版放主角右後方，預覽喺畫面外，玩家以為冇嘢發生）
  const fwd=new THREE.Vector3(); br.camera.getWorldDirection(fwd); fwd.y=0; fwd.normalize();
  const base=br.controls.target;
  let sx=base.x+fwd.x*4.2, sz=base.z+fwd.z*4.2;
  if(validSpot(sx,sz,type)){ sx=base.x+fwd.x*6; sz=base.z+fwd.z*6; }
  if(validSpot(sx,sz,type)){ sx=0; sz=2; }
  if(validSpot(sx,sz,type)){ const spot=findFreeSpot(type); // v55 全場搵合法位，唔好預設位唔合法就起唔到第一座
    if(spot){ sx=spot.x; sz=spot.z; }
    else { toast34("🏗️ 領地入面啲位俾建築佔滿/重疊，半徑內空地全部起得，移開啲或升級向高樓"); return; } }
  ghost=makeBuildingMesh(type,1,true); // v75 新建築預覽就係Lv.1樣，唔扮同類高等級
  // v74 虛實同大細：預覽唔再放大1.7倍，起好係幾大預覽就幾大；大格方框先係拖放提示
  ghost.traverse(o=>{ if(o.material){ o.material=o.material.clone(); o.material.transparent=true; o.material.opacity=o.isSprite?0.95:0.62; } o.castShadow=false; });
  ghost.userData.clonedMats=true;
  { const h=TILE74/2, pts=[[-h,-h],[h,-h],[h,h],[-h,h]].map(([px,pz])=>new THREE.Vector3(px,0,pz));
    ghostRing=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({color:0x46e6a0,transparent:true,opacity:0.95,depthTest:false})); }
  ghostRing.renderOrder=15;
  const near0=nearestValid59(sx,sz,type); if(near0){ sx=near0.x; sz=near0.z; }
  placing={type,x:sx,z:sz,rot:0,err:""};
  updateShadow3D(); // v87 放置模式顯示格線
  br.scene.add(ghost,ghostRing); br.controls.enabled=false;
  document.body.classList.add("placing59"); // 放置時收起擴土/動作列，唔遮預覽同大掣
  placeBar.classList.add("open"); moveGhost(sx,sz);
  toast34(`🏗️ 起${b.name}：手指拖地面，方框就係一格（同黑影/佔領格同大細），放手吸去最近可建格，再撳大「✓ 確認建造」`);
}
// ---------- v167 擺位鄰近連線預覽＋音階回饋（借 Dorfromantik 手感，零額外3D負載） ----------
function ghostSynergy167(type,x,z){
  const links=[], tags=[]; let sum=0;
  if(type==="lumber"&&forestTile166(x,z)){ sum+=0.15; tags.push("🌲森林+15%"); }
  const rules=ADJ58[type]||{};
  for(const q of S.placed){
    const d=Math.hypot(x-q.x,z-q.z); if(d>=7) continue;
    const w=d<4.5?1:0.5, qb=BUILDINGS.find(v=>v.id===q.type);
    if(rules[q.type]){
      const val=rules[q.type]*w; sum+=val;
      links.push({qx:q.x,qz:q.z,val,label:`${val>0?"+":""}${Math.round(val*100)}% ${qb?.name||q.type}`});
    } else if(type==="sawmill"&&q.type==="lumber"){
      links.push({qx:q.x,qz:q.z,val:0.08,label:`加工+8% ${qb?.name||"伐木"}`});
    } else if(ADJ58[q.type]?.[type]){
      const rv=ADJ58[q.type][type]*w;
      links.push({qx:q.x,qz:q.z,val:rv,label:`互助${rv>0?"+":""}${Math.round(rv*100)}% ${qb?.name||q.type}`});
    }
  }
  const sawN=type==="sawmill"?Math.min(3,S.placed.filter(q=>q.type==="lumber"&&Math.hypot(x-q.x,z-q.z)<7).length):0;
  if(sawN>0) tags.push(`🪚加工+${sawN*8}%`);
  const clamped=Math.max(-0.2,Math.min(0.4,sum));
  return {links,tags,sum:clamped,positiveCount:links.filter(l=>l.val>0).length+(type==="lumber"&&forestTile166(x,z)?1:0)};
}
function clearGhostLinks167(){
  const br=bridge();
  if(ghostLinks167&&br) br.scene.remove(ghostLinks167);
  if(ghostLinks167) disposeObj(ghostLinks167,true);
  ghostLinks167=null;
}
function updateGhostLinks167(){
  clearGhostLinks167();
  const br=bridge(); if(!br||!placing) return;
  const syn=ghostSynergy167(placing.type,placing.x,placing.z);
  if(!syn.links.length&&!(placing.type==="lumber"&&forestTile166(placing.x,placing.z))) return;
  const grp=new THREE.Group(); grp.name="ghostLinks167";
  const y0=groundY(placing.x,placing.z)+0.85;
  for(const lk of syn.links){
    const y1=groundY(lk.qx,lk.qz)+0.85;
    const midY=Math.max(y0,y1)+0.75;
    const pts=[
      new THREE.Vector3(placing.x,y0,placing.z),
      new THREE.Vector3((placing.x+lk.qx)/2,midY,(placing.z+lk.qz)/2),
      new THREE.Vector3(lk.qx,y1,lk.qz)
    ];
    const line=new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({color:lk.val>=0?0x46e6a0:0xff5f7e,transparent:true,opacity:0.9,depthTest:false})
    );
    line.renderOrder=16; grp.add(line);
  }
  if(placing.type==="lumber"&&forestTile166(placing.x,placing.z)){
    const fRing=new THREE.Mesh(
      new THREE.RingGeometry(1.75,2.08,24),
      new THREE.MeshBasicMaterial({color:0x66ff99,transparent:true,opacity:0.65,depthWrite:false,side:THREE.DoubleSide})
    );
    fRing.rotation.x=-Math.PI/2; fRing.position.set(placing.x,groundY(placing.x,placing.z)+0.34,placing.z);
    fRing.renderOrder=14; grp.add(fRing);
  }
  br.scene.add(grp); ghostLinks167=grp;
}
function playBuildChime167(synergyCount=0){
  try{
    if(matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
    const ac=flyReward57._ac||(flyReward57._ac=new AC());
    if(ac.state==="suspended") ac.resume().catch(()=>{});
    const pent=[523.25,587.33,659.25,783.99,880,1046.5];
    const notes=synergyCount>=2?[pent[0],pent[2],pent[4],pent[5]]:synergyCount===1?[pent[0],pent[2],pent[4]]:[pent[0],pent[2]];
    notes.forEach((f,i)=>{
      const o=ac.createOscillator(), g=ac.createGain();
      o.type="triangle"; o.frequency.value=f;
      const t0=ac.currentTime+i*0.07;
      g.gain.setValueAtTime(0.09,t0); g.gain.exponentialRampToValueAtTime(0.001,t0+0.26);
      o.connect(g).connect(ac.destination); o.start(t0); o.stop(t0+0.28);
    });
  }catch(e){}
}
function moveGhost(x,z){ if(!placing||!ghost) return; x=snap59(x); z=snap59(z); placing.x=x; placing.z=z; placing.err=validSpot(x,z,placing.type);
  const y=groundY(x,z); ghost.position.set(x,y,z); ghost.rotation.y=placing.rot;
  ghostRing.position.set(x,y+0.32,z); ghostRing.material.color.set(placing.err?0xff5f7e:0x46e6a0);
  updateGhostLinks167();
  const b=BUILDINGS.find(v=>v.id===placing.type), syn=ghostSynergy167(placing.type,x,z);
  const synBits=[...syn.tags,...syn.links.slice(0,2).map(l=>l.label)];
  const synHtml=synBits.length?`<br><span style="color:${syn.sum<0?"#ff8fa3":"#46e6a0"}">🔗 ${synBits.join(" · ")}${syn.sum?`（合計${syn.sum>0?"+":""}${Math.round(syn.sum*100)}%）`:""}</span>`:"";
  placeBar.querySelector("#placeInfo").innerHTML=placing.err
    ?`⚠️ 格 ${tileKey(x,z)}：${placing.err}（放手自動吸去最近可建格，或撳「🧲 自動搵位」）${synHtml}`:`${b.icon} <b>${b.name}</b> 起喺格 ${tileKey(x,z)}？成本 ${costText(newCost(b))}${synHtml}`;
  placeBar.querySelector("#placeOk").disabled=!!placing.err; }
function cancelPlacing(silent=false){ const br=bridge();
  clearGhostLinks167();
  if(ghost&&br) br.scene.remove(ghost); if(ghostRing&&br) br.scene.remove(ghostRing);
  disposeObj(ghost,true); disposeObj(ghostRing,true);
  ghost=ghostRing=null; placing=null; document.body.classList.remove("placing59"); if(placeBar) placeBar.classList.remove("open");
  updateShadow3D(); // v87 取消放置收起格線
  if(br) br.controls.enabled=true; if(!silent) toast34("取消建造，冇扣資源"); }
function confirmPlacing(){ if(!placing||placing.err) return false;
  if(S.placed.length>=200){ toast34("🏗️ 建築已到上限200座，唔再起新座（舊建築保留唔刪）"); cancelPlacing(true); return false; }
  const b=BUILDINGS.find(x=>x.id===placing.type), c=newCost(b);
  if(!canAfford(c)){ toast34("資源唔夠，冇扣資源"); cancelPlacing(true); openBuildSheet(); return false; }
  const syn167=ghostSynergy167(b.id,placing.x,placing.z);
  pay(c); // v75 新起一律Lv.1，獨立升級
  if(b.id==="wall") S.wallPct=Math.min(100,S.wallPct+25);
  S.placed.push({type:b.id,x:+placing.x.toFixed(2),z:+placing.z.toFixed(2),rot:placing.rot,lv:1}); syncTypeLv75(b.id);
  if(b.id==="house") syncWorkers47();
  S.built++; const bx2=placing.x,bz2=placing.z; save(); cancelPlacing(true); rebuildPlaced(true); render();
  playBuildChime167(syn167.positiveCount);
  if(syn167.positiveCount>0) flyReward57(`✨ ${syn167.tags[0]||syn167.links.find(l=>l.val>0)?.label||"相鄰加成"}`);
  // 鏡頭對住新建築，玩家即刻見到起好咗咩
  const br=bridge(); if(br){ const y=groundY(bx2,bz2);
    br.controls.target.set(bx2,y+1.2,bz2);
    const dir=new THREE.Vector3(); br.camera.getWorldDirection(dir);
    br.camera.position.set(bx2-dir.x*10,y+5.5,bz2-dir.z*10); }
  toast34(`🎉 新${b.icon}${b.name} Lv.1起好啦！共${builtCount(b.id)}座，各座${lvList75(b.id)}，已扣 ${costText(c)}`);
  return true; }
function groundPoint(e){ const br=bridge(); if(!br) return null;
  const r=br.renderer.domElement.getBoundingClientRect();
  const nd=new THREE.Vector2(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);
  const ray=new THREE.Raycaster(); ray.setFromCamera(nd,br.camera);
  let y=0.6,p=new THREE.Vector3();
  for(let i=0;i<3;i++){ const t=(y-ray.ray.origin.y)/ray.ray.direction.y; if(t<0) return null;
    p.copy(ray.ray.origin).addScaledVector(ray.ray.direction,t); y=groundY(p.x,p.z); }
  return p; }
let placementBound128=false;
function bindPlacementInput(){ if(placementBound128) return; const br=bridge(); if(!br){ setTimeout(bindPlacementInput,300); return; } placementBound128=true;
  const pt59=e=>groundPoint(e.pointerType==="touch"?{clientX:e.clientX,clientY:e.clientY-96}:e); // 預覽喺手指上方96px，唔俾手指遮
  br.renderer.domElement.addEventListener("pointerdown",e=>{ if(!placing) return;
    const p=pt59(e); if(p) moveGhost(p.x,p.z); });
  br.renderer.domElement.addEventListener("pointermove",e=>{ if(!placing||!e.buttons) return;
    const p=pt59(e); if(p) moveGhost(p.x,p.z); });
  br.renderer.domElement.addEventListener("pointerup",e=>{ if(!placing||!placing.err) return;
    const near=nearestValid59(placing.x,placing.z,placing.type);
    if(near){ moveGhost(near.x,near.z); toast34("🧲 已自動吸去最近可建格，撳「✓ 確認建造」就起"); } });
  // v74 撳格選格：短撳地面（唔係拖鏡頭）就揀中嗰格，方框同黑影格完全重疊；
  // 之後探索/佔領掣只做呢格。拖動超過12px或按住超過500ms當轉鏡頭，唔選格。
  let tap74=null;
  br.renderer.domElement.addEventListener("pointerdown",e=>{ tap74=placing?null:{x:e.clientX,y:e.clientY,t:performance.now()}; });
  br.renderer.domElement.addEventListener("pointerup",e=>{ if(!tap74||placing) return;
    const moved=Math.hypot(e.clientX-tap74.x,e.clientY-tap74.y), dt=performance.now()-tap74.t; tap74=null;
    if(moved>12||dt>500) return;
    const pt=groundPoint(e); if(!pt) return;
    const t=tileAt74(pt.x,pt.z); selectTile74(t.gx,t.gz); });
}


// ---------- v41 領土/變異/機器人 ----------
const expandCost=()=>{const n=S.territory.expansions,m=Math.pow(1.32,n); // v58 十六步慢慢擴到44，成本1.32倍遞增
 return{wood:Math.ceil(150*m),stone:Math.ceil(120*m),food:Math.ceil(100*m),gold:Math.ceil(40*m)};};
function exploreTile(silent,targetKey){
  if(!silent&&!targetKey&&tileSel74){ const st=tileState74(tileSel74.gx,tileSel74.gz);
    if(st.type!=="explore"){ toast34(`🧭 你揀咗格 ${tileSel74.key}（${st.label}），探索掣唔會偷偷探索第二格；撳一格黑影邊緣格再探索`); return false; }
    targetKey=tileSel74.key; }
  const seen=new Set(S.territory.explored||["0,0"]); const cand=[]; let beyond=0;
  const ringR=S.territory.r+4; // v55 探索只限領土+1環，唔再遠征淨賺
  for(const k of seen){ const [gx,gz]=k.split(",").map(Number);
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nx=gx+dx,nz=gz+dz,nk=nx+","+nz;
      if(seen.has(nk)||Math.abs(nx)>11||Math.abs(nz)>11) continue;
      if(Math.hypot(nx*4,nz*4)<=ringR) cand.push([Math.hypot(nx,nz),nk,nx,nz]); else beyond++; } }
  if(!cand.length){ if(!silent) toast34(beyond
      ?`🧭 領土+1環（半徑${ringR}）入面探索晒；再出要先擴土（下一步：${nextStep50()}）`
      :"🧭 附近格仔探索晒，先擴土開新地"); return false; }
  cand.sort((a,b)=>a[0]-b[0]);
  if(targetKey&&!cand.some(c=>c[1]===targetKey)){ if(!silent) toast34(`🧭 格 ${targetKey} 而家探索唔到（要貼住已探索格、喺領土+1環內），唔會改去探索第二格`); return false; }
  const pick=(targetKey&&cand.find(c=>c[1]===targetKey))||cand[0]; const [,nk,nx,nz]=pick;
  assistJob(nx*4,nz*4,"explore"); flashTile47(nx,nz,0x46e6a0); // 助手行去嗰格，格亮起
  const c={food:30}; // v66 探索基本行動唔收金幣，唔好探索食晒起市集嘅錢
  if(silent&&!reserveOk(c)) return false; // 助手：預算＋底線唔夠就唔探索，唔扣唔計帳
  if(!canAfford(c)){ if(!silent) toast34("探索要 "+costText(c)); return false; }
  pay(c); S.territory.explored.push(nk); if(tileSel74&&tileSel74.key===nk) tileSel74={gx:nx,gz:nz,key:nk};
  const kinds=[["🌲森林","wood",40],["⛰️山地","stone",40],["🌾平原","food",40],["💎礦脈","iron",25]];
  const kind=kinds[Math.abs(nx*7+nz*13)%4]; const lim=kind[1]==="gold"?999999:cap();
  const got=Math.min(kind[2],Math.max(0,lim-S.res[kind[1]])); S.res[kind[1]]+=got;
  if(got<kind[2]) S.overflow[kind[1]]=(S.overflow[kind[1]]||0)+(kind[2]-got);
  if(Math.abs(nx*31+nz*17)%7===0){ S.fragments++; }
  save(); render(); drawMap(); updateShadow3D(); updateClaimPreview3D();
  if(!silent) toast34(`🧭 探索格 ${nk}：${kind[0]}，資源+${got}，半徑內空地本身起得，佔領只係攞地獎勵唔卡建造${Math.abs(nx*31+nz*17)%7===0?"，執到碎片+1":""}`);
  return true; }
function expandTerritory(){ if(S.territory.r>=44){toast34("領土已到大城上限半徑44");return;}
  if(!hasTech("masonry")){toast34("🔒 擴土科技鏈：石器工具→原始農業→製陶儲糧→砌石工程，研究齊先擴得");openTechSheet(nextExpandTech()||"masonry");return;}
  const c=expandCost(); if(!canAfford(c)){toast34("擴土資源唔夠，要 "+costText(c));return;}
  const oldR=S.territory.r;
  pay(c); S.territory.r=Math.min(44,S.territory.r+2); S.territory.expansions++; S.dna.points+=1; save(); render(); drawMap(); // v99 修註解食碼：舊版expansions/dna/save/render俾//食咗，擴土成本永遠唔升（v58每次+2不變）
  avatarTile98=""; claimAvatarTile98(); // v99 擴土後重查主角格（唔俾avatarTile快取擋住）
  updateShadow3D(); updateClaimPreview3D(); updateWallRing47();
  const mult=((S.territory.r/12)**2).toFixed(1);
  toast34(`🗺️ 擴土成功！邊界 ${oldR}→${S.territory.r}，面積約起始村${mult}倍；新地半徑內空地即刻起得，探索佔領攞資源唔卡建造`); }
function claimCost(){ return {food:60,wood:50,gold:40}; }
// 佔領候選＋選格預覽：玩家撳之前睇到揀邊格、相鄰佔領定遠格買地、幾錢，3D金框跟地形標住嗰格；可換一格
let claimSelKey=null, claimMark=null, claimMarkKey=null, claimMarkWorld=null;
function claimCandidates(){ const seen=new Set(S.territory.explored||[]), owned=new Set(S.territory.owned||[]);
  return [...seen].filter(k=>!owned.has(k))
    .map(k=>{ const [gx,gz]=k.split(",").map(Number);
      const adj=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>owned.has((gx+dx)+","+(gz+dz)));
      return {k,gx,gz,far:!adj,cost:adj?claimCost():{gold:200+owned.size*15}}; })
    .filter(c=>Math.hypot(c.gx*4,c.gz*4)<=S.territory.r+4) // v50 探索完嘅格即刻佔得（邊緣格中心可超出半徑一格），唔再探索完冇得佔
    .sort((a,b)=>(a.far-b.far)||Math.hypot(a.gx,a.gz)-Math.hypot(b.gx,b.gz)); }
function claimPreview(){ const cand=claimCandidates();
  if(tileSel74){ const sel=cand.find(c=>c.k===tileSel74.key)||null; claimSelKey=sel?sel.k:null; return sel; } // v74 玩家揀邊格就預覽邊格，唔可佔領就唔顯示第二格金框
  if(!cand.length){ claimSelKey=null; return null; }
  const sel=cand.find(c=>c.k===claimSelKey)||cand[0]; claimSelKey=sel.k; return sel; }
function cycleClaim(){ const cand=claimCandidates(); if(cand.length<2) return;
  const i=cand.findIndex(c=>c.k===claimSelKey); const nxt=cand[(i+1)%cand.length];
  claimSelKey=nxt.k; tileSel74={gx:nxt.gx,gz:nxt.gz,key:nxt.k}; updateSelectMark74();
  updateClaimPreview3D(); render(); renderExpandBar(); }
function clearClaimMark(){ const br=bridge();
  if(claimMark&&br) br.scene.remove(claimMark); disposeObj(claimMark,true);
  claimMark=null; claimMarkKey=null; claimMarkWorld=null; }
function updateClaimPreview3D(){ const br=bridge(); if(!br) return;
  const sel=claimPreview(), world=br.getWorld();
  if(!sel){ clearClaimMark(); return; }
  if(claimMark&&claimMarkKey===sel.k&&claimMarkWorld===world) return; // 同格同星球唔重建，防每秒 render 漏資源
  clearClaimMark();
  const {x:cx,z:cz}=tileCenter74(sel.gx,sel.gz);
  const geo=new THREE.PlaneGeometry(TILE74,TILE74,8,8); geo.rotateX(-Math.PI/2); // v74 金框同黑影格同中心同大細
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++) pos.setY(i,groundY(cx+pos.getX(i),cz+pos.getZ(i))+0.22);
  geo.computeVertexNormals();
  const fill=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0xffd76a,transparent:true,opacity:0.32,depthWrite:false,side:THREE.DoubleSide}));
  fill.renderOrder=4;
  const pts=[], H=TILE74/2; for(let i=0;i<=16;i++){ const t=i/16, edge=[[-H+t*16,-H],[H,-H+(t-0.25)*16],[H-(t-0.5)*16,H],[-H,H-(t-0.75)*16]][Math.min(3,Math.floor(t*4))];
    pts.push(new THREE.Vector3(edge[0],groundY(cx+edge[0],cz+edge[1])+0.3,edge[1])); } // 邊界=中心±2，同黑影格邊完全重疊
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({color:0xffd76a,transparent:true,opacity:0.95,depthTest:false}));
  line.renderOrder=5;
  claimMark=new THREE.Group(); claimMark.add(fill,line); claimMark.position.set(cx,0,cz);
  claimMarkKey=sel.k; claimMarkWorld=world; br.scene.add(claimMark); }
let avatarTile98="";
function claimAvatarTile98(){ if(window.__aenoAdvOutside103) return null; // v103城外冒險唔佔領,目的地唔變領地;城內企邊格佔邊格不變
  const br=bridge(); const av=br&&br.getAvatar&&br.getAvatar(); if(!av||!S) return null;
  if(inWild103(av.position.x,av.position.z)) return null; // v103野外保護圈唔佔領,目的地保持城外
  const t=tileAt74(av.position.x,av.position.z), k=tileKey74(t.gx,t.gz);
  if(k===avatarTile98) return k; avatarTile98=k; // v98主角企邊格佔邊格,即時更新唔彈未佔領警告
  // v99 Peter原意：企邊格佔邊格跟主角，取消r+4靜默限制（例-3,6中心距26.8>r+4舊版企到都唔佔又唔講）。
  // 只受格仔地圖邊界±11約束（tileAt74已夾）；探索/佔領掣嘅經濟規則不變，唔俾掣遠程刷地。
  let changed=false;
  if(!S.territory.explored.includes(k)){ S.territory.explored.push(k); changed=true; }
  if(!S.territory.owned.includes(k)){ S.territory.owned.push(k); changed=true; }
  if(changed){ save(); updateShadow3D(); drawMap(); updateClaimPreview3D(); edgeHintKey=""; updateEdgeHint47(); }
  return k; }
function claimTile(silent){ const cand=claimCandidates();
  if(!silent&&tileSel74&&!cand.some(c=>c.k===tileSel74.key)){ const st=tileState74(tileSel74.gx,tileSel74.gz);
    toast34(`🚩 你揀咗格 ${tileSel74.key}（${st.label}），佔領掣唔會偷偷佔第二格；撳一格已探索未佔領格再佔領`); return null; }
  if(!cand.length){ if(!silent) toast34("領土半徑內冇可佔領格，先探索或擴土，唔會買到死地"); return null; }
  // 玩家佔領用預覽揀嗰格；助手(silent)用最平/最近第一格，唔搶玩家選格
  const sel=silent?cand[0]:(claimPreview()||cand[0]); const {far,k,cost:c}=sel;
  if(silent&&!reserveOk(c)) return null; // 助手：預算＋底線唔夠就停，唔扣唔計帳
  if(!canAfford(c)){ if(!silent) toast34((far?"買地":"佔領")+"格 "+k+" 要 "+costText(c)); return null; }
  pay(c); S.territory.owned.push(k); if(tileSel74&&tileSel74.key===k) tileSel74={gx:sel.gx,gz:sel.gz,key:k}; assistJob(sel.gx*TILE74,sel.gz*TILE74,"claim"); flashTile47(sel.gx,sel.gz,0xffd76a);
  if(claimSelKey===k) claimSelKey=null;
  save(); render(); drawMap(); updateShadow3D(); updateClaimPreview3D();
  const msg=`${far?"💰 買地":"🚩 佔領"}格 ${k} 成功（半徑內空地本身起得，佔領係額外獎勵）`; if(!silent) toast34(msg); return msg; }
// v74 格狀態同選格標記：同黑影/金框同一中心(gx*4,gz*4)同一大細(4x4)
function tileState74(gx,gz){ const k=tileKey74(gx,gz);
  const seen=new Set(S.territory.explored||[]), owned=new Set(S.territory.owned||[]);
  if(owned.has(k)) return {type:"owned",key:k,label:"已佔領"};
  if(seen.has(k)) return Math.hypot(gx*TILE74,gz*TILE74)<=S.territory.r+TILE74
    ?{type:"claim",key:k,label:"已探索格，企過去即自動佔領"}
    :{type:"far",key:k,label:"已探索格，企過去即自動佔領（跟主角）"}; // v99 取消r+4靜默限制
  const adj=[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dz])=>seen.has(tileKey74(gx+dx,gz+dz)));
  if(adj&&Math.hypot(gx*TILE74,gz*TILE74)<=S.territory.r+TILE74)
    return {type:"explore",key:k,label:"黑影格，撳探索就係呢格"};
  return {type:"dark",key:k,label:"未探索黑影，行過去企入格即自動佔領，或者撳探索"}; } // v99 跟主角
let selectMark74=null, selectMarkKey74=null, selectMarkWorld74=null;
function updateSelectMark74(){ const br=bridge(); if(!br) return;
  const world=br.getWorld();
  if(!tileSel74){ if(selectMark74){br.scene.remove(selectMark74);disposeObj(selectMark74,true);selectMark74=null;selectMarkKey74=null;} return; }
  if(selectMark74&&selectMarkKey74===tileSel74.key&&selectMarkWorld74===world) return;
  if(selectMark74){ br.scene.remove(selectMark74); disposeObj(selectMark74,true); selectMark74=null; }
  const {x:cx,z:cz}=tileCenter74(tileSel74.gx,tileSel74.gz), H=TILE74/2;
  const geo=new THREE.PlaneGeometry(TILE74,TILE74,8,8); geo.rotateX(-Math.PI/2);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++) pos.setY(i,groundY(cx+pos.getX(i),cz+pos.getZ(i))+0.36);
  const fill=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:0x4dd8ff,transparent:true,opacity:0.22,depthWrite:false,side:THREE.DoubleSide}));
  fill.renderOrder=7;
  const pts=[]; for(let i=0;i<=16;i++){ const t=i/16, edge=[[-H+t*16,-H],[H,-H+(t-0.25)*16],[H-(t-0.5)*16,H],[-H,H-(t-0.75)*16]][Math.min(3,Math.floor(t*4))];
    pts.push(new THREE.Vector3(edge[0],groundY(cx+edge[0],cz+edge[1])+0.42,edge[1])); }
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({color:0x4dd8ff,transparent:true,opacity:1,depthTest:false}));
  line.renderOrder=8;
  selectMark74=new THREE.Group(); selectMark74.add(fill,line); selectMark74.position.set(cx,0,cz);
  selectMarkKey74=tileSel74.key; selectMarkWorld74=world; br.scene.add(selectMark74); }
function selectTile74(gx,gz,announce=true){ gx=Math.max(TILE_MIN74,Math.min(TILE_MAX74,gx)); gz=Math.max(TILE_MIN74,Math.min(TILE_MAX74,gz));
  tileSel74={gx,gz,key:tileKey74(gx,gz)};
  const st=tileState74(gx,gz);
  claimSelKey=st.type==="claim"?tileSel74.key:null;
  updateSelectMark74(); updateClaimPreview3D();
  if(typeof renderExpandBar==="function") renderExpandBar();
  edgeHintKey=""; if(typeof updateEdgeHint47==="function") updateEdgeHint47();
  if(announce) toast34(`📍 揀咗格 ${tileSel74.key}：${st.label}`);
  return st; }
let shadow3D=null, shadowSig=null, shadowWorld=null, shadowDisposals=0;
function updateShadow3D(){ const br=bridge(); if(!br||!S) return;
  const world=br.getWorld();
  // v87 格線只喺建造/放置模式顯示，平時只留黑影明暗，地面唔再俾格線切碎
  const grid87=!!placing||!!(buildSheet&&buildSheet.classList.contains("open"));
  window.__aenoGridMode87=grid87?"build":"normal";
  const sig=S.territory.r+"|"+(grid87?"grid":"nogrid")+"|"+[...(S.territory.explored||[])].sort().join(";")+"|"+[...(S.territory.owned||[])].sort().join(";"); // v65 半徑變要重繪可建範圍
  if(shadow3D&&sig===shadowSig&&world===shadowWorld) return; // 冇變唔重建（15秒定時檢查唔漏資源）
  if(shadow3D){ br.scene.remove(shadow3D);
    if(shadow3D.material.map) shadow3D.material.map.dispose();
    shadow3D.material.dispose(); shadow3D.geometry.dispose(); shadowDisposals++; shadow3D=null; }
  const cv=document.createElement("canvas"); cv.width=cv.height=460; const x=cv.getContext("2d"); // v74 每格20px
  const seen=new Set(S.territory.explored||[]), owned=new Set(S.territory.owned||[]);
  for(let gx=-11;gx<=11;gx++) for(let gz=-11;gz<=11;gz++){ const k=gx+","+gz;
    // v73 Peter：雪地已佔領/未佔領要分清楚，未佔領黑色暗影、已佔領光亮，半徑內未佔領都照樣起得（v65唔卡建造）
    const inR=Math.hypot(gx*4,gz*4)<=S.territory.r;
    // v142 淡化領地陰影，唔再一格格深灰遮住雪地
    const cs=460/23, px=(gx+11)*cs, py=(gz+11)*cs;
    if(owned.has(k)){
      x.fillStyle="rgba(255,220,110,0.05)"; x.fillRect(px,py,cs,cs);
      x.strokeStyle="rgba(255,209,82,0.92)"; x.lineWidth=2.4;
      if(!owned.has((gx-1)+","+gz)){ x.beginPath(); x.moveTo(px+1,py); x.lineTo(px+1,py+cs); x.stroke(); }
      if(!owned.has((gx+1)+","+gz)){ x.beginPath(); x.moveTo(px+cs-1,py); x.lineTo(px+cs-1,py+cs); x.stroke(); }
      if(!owned.has(gx+","+(gz-1))){ x.beginPath(); x.moveTo(px,py+1); x.lineTo(px+cs,py+1); x.stroke(); }
      if(!owned.has(gx+","+(gz+1))){ x.beginPath(); x.moveTo(px,py+cs-1); x.lineTo(px+cs,py+cs-1); x.stroke(); }
    } else if(seen.has(k)){
      x.fillStyle="rgba(16,22,36,0.34)"; x.fillRect(px,py,cs,cs);
      x.fillStyle="rgba(16,22,36,0.44)"; x.fillRect(px+1.2,py+1.2,cs-2.4,cs-2.4);
    } else {
      const baseA=inR?0.60:0.72;
      x.fillStyle=`rgba(10,14,24,${(baseA*0.78).toFixed(3)})`; x.fillRect(px,py,cs,cs);
      x.fillStyle=`rgba(10,14,24,${baseA})`; x.fillRect(px+1.4,py+1.4,cs-2.8,cs-2.8);
    }
    if(grid87&&!owned.has(k)&&(seen.has(k)||inR)){ x.strokeStyle="rgba(255,235,160,0.45)"; x.lineWidth=1; x.strokeRect(px+0.5,py+0.5,cs-1,cs-1); } }
  const tex=new THREE.CanvasTexture(cv); tex.magFilter=THREE.LinearFilter; tex.minFilter=THREE.LinearMipmapLinearFilter; tex.generateMipmaps=true; // v99 線性濾波羽化黑影邊，唔再硬邊死黑格
  // 跟地形：平面切88x88格，每頂點貼 heightAt+0.18，唔再係 y=0.35 平面穿山/浮空
  const geo=new THREE.PlaneGeometry(TILE74*23,TILE74*23,92,92); geo.rotateX(-Math.PI/2); // 23格×4=92
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++) pos.setY(i,groundY(pos.getX(i),pos.getZ(i))+0.18);
  geo.computeVertexNormals(); geo.computeBoundingBox();
  shadow3D=new THREE.Mesh(geo,
    new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
  shadow3D.renderOrder=3; shadowSig=sig; shadowWorld=world;
  br.scene.add(shadow3D); }
const todayKey=()=>new Date().toISOString().slice(0,10);
// v53 防撥鐘刷每日上限：單調序號+累計時長判。日期撥返轉頭唔退；撥前但距上次重置<20小時唔重置。
// 即係每日上限變20小時滾動窗，跳日期刷唔到；正常隔日（≥20h）照重置。
function dailyKey53(){ const tk=todayKey(), now=Date.now();
  if(!S.dailyGuard) S.dailyGuard={day:tk,seq:1,lastResetAt:now,lastSeenAt:now};
  const g=S.dailyGuard;
  if(tk>g.day&&now-(g.lastResetAt||0)>=20*3600000){ g.day=tk; g.seq=(g.seq||1)+1; g.lastResetAt=now; }
  g.lastSeenAt=Math.max(g.lastSeenAt||0,now); return g.day; }
function marketPrice(k){ const seed=[...dailyKey53()+k].reduce((a,c)=>a+c.charCodeAt(0)*7,0);
  const base={wood:2,stone:2,iron:6,food:2}[k]||2;
  const vol=(S.market&&dailyKey53()===S.market.day)?(S.market.vol||0):0;
  return Math.max(1,Math.round(base*(0.8+(seed%50)/100)/(1+vol/2000))); } // v71 批量賣價遞減唔即刻跌到1 // v67 賣得越多價越跌（遞減匯率），唔變無限印錢
function tradeRes(k,sell){ if(dailyKey53()!==S.market.day){S.market={day:dailyKey53(),vol:0};}
  if(S.market.vol>=marketCap71()){toast34(`交易所模擬每日成交上限${marketCap71()}（跟倉容走），防刷`);return;}
  const qty=50, price=marketPrice(k), gross=qty*price, fee=Math.ceil(gross*0.05);
  if(sell){ if(S.res[k]<qty){toast34("資源唔夠賣");return;} S.res[k]-=qty; S.res.gold+=gross-fee; }
  else { if(S.res.gold<gross+fee){toast34("金幣唔夠買");return;}
    if(S.res[k]+qty>cap()){toast34("倉庫滿，買唔入");return;} S.res.gold-=gross+fee; S.res[k]+=qty; }
  S.market.vol+=qty; save(); render(); toast34(`📈 交易所模擬${sell?"賣":"買"}${k} ${qty}，價${price}，手續費${fee}（只金幣，唔兌測試分/AENO）`); }
const WORDS=[["apple","蘋果"],["river","河流"],["forest","森林"],["stone","石頭"],["planet","星球"],["robot","機器人"],["bridge","橋"],["garden","花園"]];
function learnReset(){ if(dailyKey53()!==S.learn.day) S.learn={day:dailyKey53(),ad:0,pron:0,song:0,fragEx:0,word:S.learn.word||0,pronCdUntil:0,lastPronFeedback:""}; }
let adRunning53=false; // v53 廣告計時器全域鎖，唔並行刷
// v56 廣告歌真播放（Peter指示：聽歌播廣告歌，俾廣告商入駐）：
// 廣告位由 ads.json 遠端更新（廣告商入駐改呢個檔就得，唔使改碼）；
// 有 audioUrl 就播真音檔，冇就用 WebAudio 即場合成原創廣告旋律，唔再佔位冇聲。
const AD_SLOTS_FALLBACK=[
 {advertiser:"AENO示範廣告位",title:"星球之歌（示範廣告歌）",lyric:"聽住歌，起文明，AENO陪你去2066",notes:[523,587,659,784,659,587,523,440,523,587,659,587,523,0,392,523]},
 {advertiser:"廣告位招租",title:"文明進行曲（示範廣告歌）",lyric:"呢個位等廣告商入駐，你嘅歌會喺度播",notes:[392,440,494,587,494,440,392,330,392,440,494,440,392,0,330,392]},
 {advertiser:"AENO示範廣告位",title:"獸潮戰吼（示範廣告歌）",lyric:"城牆起，獸潮嚟，唱住歌守住領地",notes:[440,440,523,440,587,523,440,392,440,440,523,659,587,523,440,0]}];
let adSlots56=null;
async function loadAdSlots56(){ if(adSlots56) return adSlots56;
  try{ const r=await fetch("ads.json",{cache:"no-cache"}); const j=await r.json();
    if(j&&Array.isArray(j.slots)&&j.slots.length) adSlots56=j.slots.map(s=>({...s,audioUrl:/^https:\/\//.test(s.audioUrl||"")?s.audioUrl:"",link:/^https:\/\//.test(s.link||"")?s.link:""})); // v102廣告只收https音檔/連結;真廣告SDK入駐要用sandbox iframe(唔加allow-same-origin)唔同源載入,防讀BYOK密鑰
  }catch{}
  if(!adSlots56) adSlots56=AD_SLOTS_FALLBACK; return adSlots56; }
let audioCtx56=null;
function playJingle56(slot,durSec){ // 回傳stop函數；真音檔優先，冇就合成旋律
  if(slot.audioUrl){ const a=new Audio(slot.audioUrl); a.play().catch(()=>{});
    return ()=>{ try{a.pause();}catch{} }; }
  try{ audioCtx56=audioCtx56||new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx56.state==="suspended") audioCtx56.resume();
    const ctx=audioCtx56, notes=slot.notes&&slot.notes.length?slot.notes:AD_SLOTS_FALLBACK[0].notes;
    const step=durSec/notes.length; let stopped=false; const oscs=[];
    notes.forEach((f,i)=>{ if(!f) return; const o=ctx.createOscillator(), g=ctx.createGain();
      o.type="triangle"; o.frequency.value=f;
      const t=ctx.currentTime+i*step;
      g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(0.18,t+0.05);
      g.gain.exponentialRampToValueAtTime(0.0001,t+step*0.95);
      o.connect(g).connect(ctx.destination); o.start(t); o.stop(t+step); oscs.push(o); });
    return ()=>{ if(stopped) return; stopped=true; oscs.forEach(o=>{try{o.stop();}catch{}}); };
  }catch{ return ()=>{}; } }
// v56 修廣告掣卡死：舊版倒數完冇還原掣文字/disabled，快掣列唔重建所以永久卡住。
// 而家完成/逾時都還原所有同名掣，另加看門狗逾時強制解鎖，timer死咗都唔卡。
function restoreBtn56(sel,label){ document.querySelectorAll(sel).forEach(b=>{ b.disabled=false; b.textContent=label; }); }
async function watchAdSim(btn){ learnReset();
  if(adRunning53){ toast34("📺 廣告歌播放中，唔可以並行"); return; }
  if(S.learn.ad>=10){toast34("廣告歌今日已聽10支上限（定案廣告路2.5/日）（20小時滾動窗，撥鐘唔重置）");return;}
  const slots=await loadAdSlots56(); const slot=slots[S.learn.ad%slots.length];
  adRunning53=true; const DUR=15; let n=DUR;
  document.querySelectorAll("#qAd,#coreAd").forEach(b=>{b.disabled=true;b.textContent=`📺${slot.title} ${n}s…`;});
  toast34(`📺 廣告歌播放中：《${slot.title}》— ${slot.advertiser}｜${slot.lyric||""}`);
  const stop=playJingle56(slot,DUR);
  const finish=()=>{ clearInterval(iv); clearTimeout(wd); stop(); adRunning53=false; learnReset(); S.learn.ad++;
    const _got=addMainTestPts(5,"ad"); const _led=issueSimAeno("ad",1); save(); render(); // v64 1支廣告×0.25
    restoreBtn56("#qAd","📺廣告"); restoreBtn56("#coreAd","睇廣告歌");
    toast34(`📺 廣告歌《${slot.title}》播完（${slot.advertiser}），測試分+${Math.floor(_got)}${_got<5?"（今日300上限截咗）":""}；發行帳睇廣告路入帳${_led.amount}，第${_led.era}期，今日已發${_led.dayIssued}/${_led.dayCap}，剩${_led.dayRemaining}`); };
  const endAt=Date.now()+DUR*1000; // v56 時間戳倒數：後台分頁timer節流都唔卡死，返嚟即結算
  const iv=setInterval(()=>{ n=Math.ceil((endAt-Date.now())/1000); if(n>0){ document.querySelectorAll("#qAd,#coreAd").forEach(b=>{if(document.body.contains(b))b.textContent=`📺${slot.title} ${n}s…`;}); return; } finish(); },500);
  const wd=setTimeout(()=>{ if(adRunning53) finish(); },(DUR+10)*1000); }
// v56 聽歌＝播廣告歌（廣告商入駐位）：揀歌輪播，每日3次，入測試分300總上限＋發行帳song路
let songRunning55=false;
async function listenSongSim(btn){ learnReset();
  if(songRunning55){ toast34("🎵 廣告歌播放中，唔可以並行"); return; }
  if((S.learn.song||0)>=60){ toast34("🎵 聽歌今日已60分鐘上限（定案聽歌路3.0/日）"); return; }
  const slots=await loadAdSlots56(); const slot=slots[(S.learn.song||0)%slots.length];
  songRunning55=true; const DUR=60; // v81一首計1分鐘，60首=60分鐘先到定案上限3.0
  let n=DUR;
  document.querySelectorAll("#coreSong").forEach(b=>{b.disabled=true;b.textContent=`🎵${slot.title} ${n}s…`;});
  toast34(`🎵 廣告歌播放中：《${slot.title}》— ${slot.advertiser}｜${slot.lyric||""}（廣告商入駐位）`);
  const stop=playJingle56(slot,DUR);
  const finish=()=>{ clearInterval(iv); clearTimeout(wd); stop(); songRunning55=false; learnReset(); S.learn.song=(S.learn.song||0)+1;
    const got=addMainTestPts(5,"song"); const led=issueSimAeno("song",DUR/60); save(); render(); // v64 聽歌15秒=0.25分鐘×0.05
    restoreBtn56("#coreSong","🎵聽廣告歌");
    toast34(`🎵 廣告歌《${slot.title}》聽完（${slot.advertiser}），測試分+${Math.floor(got)}${got<5?"（今日300上限截咗）":""}；發行帳聽歌路入帳${led.amount}，今日已發${led.dayIssued}/${led.dayCap}，剩${led.dayRemaining}`); };
  const endAt=Date.now()+DUR*1000;
  const iv=setInterval(()=>{ n=Math.ceil((endAt-Date.now())/1000); if(n>0){ document.querySelectorAll("#coreSong").forEach(b=>{if(document.body.contains(b))b.textContent=`🎵${slot.title} ${n}s…`;}); return; } finish(); },500);
  const wd=setTimeout(()=>{ if(songRunning55) finish(); },(DUR+10)*1000); }
// v55 碎片兌換實作：1碎片→5測試分，每日兌3次；上限滿唔扣碎片
function exchangeFragment(){ learnReset();
  if((S.learn.fragEx||0)>=20){ toast34("🧩 碎片兌換今日已20個上限（定案碎片路2.0/日）（20小時滾動窗）"); return; }
  if(S.fragments<1){ toast34("🧩 冇碎片：探索格/機器人/守城先有"); return; }
  if(testPtsDailySummary().remaining<5){ toast34("🧩 今日測試分已近300上限，唔扣碎片，聽日再兌"); return; }
  if(previewSimAeno("fragment",1)<=0){ toast34("🧩 AENO碎片路/每日總上限已滿，唔扣碎片，聽日再兌"); return; } // v112防靜默食碎片
  S.fragments--; S.learn.fragEx=(S.learn.fragEx||0)+1;
  const got=addMainTestPts(5,"fragment"); const led=issueSimAeno("fragment",1); save(); render(); // v64 1碎片×0.1
  toast34(`🧩 碎片兌換完成：-1碎片（剩${S.fragments}），測試分+${Math.floor(got)}；發行帳碎片路入帳${led.amount}，今日已發${led.dayIssued}/${led.dayCap}，剩${led.dayRemaining}`); }
function pronFeedback55(msg,ok){ S.learn.lastPronFeedback=msg;
  const fb=bodyEl&&bodyEl.querySelector("#pronFeedback");
  if(fb){ fb.textContent=msg; fb.style.color=ok?"#46e6a0":"#ff8fa3"; fb.style.fontWeight="800"; }
  const inp=bodyEl&&bodyEl.querySelector("#pronInput");
  if(inp){ inp.style.outline=ok?"2px solid #46e6a0":"2px solid #ff5f7e";
    if(!ok){ inp.classList.remove("shake55"); void inp.offsetWidth; inp.classList.add("shake55"); } } }
function pronounceCheck(){ learnReset();
  // 打字跟讀佔位模擬，唔冒充真發音評分（真STT留伺服器安全套）；答案唔同屏，錯答冷卻10秒＋即時回饋
  const cdLeft=Math.ceil(((S.learn.pronCdUntil||0)-Date.now())/1000);
  if(cdLeft>0){ pronFeedback55(`❌ 冷卻中，${cdLeft}秒後再試（撳🔊聽清楚先打）`,false);
    toast34(`🗣️ 錯答冷卻中，${cdLeft}秒後再試`); return; }
  if(S.learn.pron>=50){ pronFeedback55("今日50題上限已到，聽日再練",false);
    toast34("打字跟讀佔位模擬今日50題上限（20小時滾動窗）"); return; }
  const w=WORDS[(S.learn.word||0)%WORDS.length];
  const inp=bodyEl.querySelector("#pronInput"); const txt=(inp?inp.value:"").trim().toLowerCase();
  if(!txt){ pronFeedback55("❌ 未打字：撳🔊聽音，打英文答案再交",false); return; }
  if(txt!==w[0]){ S.learn.pronCdUntil=Date.now()+10000; save();
    pronFeedback55(`❌ 未中「${txt}」：意思係「${w[1]}」，撳🔊再聽，冷卻10秒，答案唔喺屏度抄`,false);
    toast34("🗣️ 未中（佔位模擬）：撳🔊聽音再打，冷卻10秒"); return; } // 唔render重建，保留輸入同回饋
  S.learn.pron++; S.learn.word=(S.learn.word||0)+1;
  const got=addMainTestPts(5,"pron"); const _led2=issueSimAeno("pron",1); save(); // v64 1題×0.05
  pronFeedback55(`✅ 正確！測試分+${Math.floor(got)}${got<5?"（今日300上限截咗）":""}，下一題意思：${WORDS[(S.learn.word||0)%WORDS.length][1]}`,true);
  toast34(`🗣️ 打字跟讀佔位模擬正確！測試分+${Math.floor(got)}；發行帳發音路入帳${_led2.amount}，第${_led2.era}期，今日已發${_led2.dayIssued}/${_led2.dayCap}，剩${_led2.dayRemaining}（唔係真發音評分）`);
  setTimeout(()=>render(),900); }
function speakWord(){ const w=WORDS[(S.learn.word||0)%WORDS.length];
  try{ const u=new SpeechSynthesisUtterance(w[0]); u.lang="en-US"; speechSynthesis.speak(u); }catch{} }
const DNA_TRAITS=[["厚甲","獸潮獸HP+15%"],["疾風","獸速+15%"],["利爪","獸傷+20%"],["再生","獸王HP+30%"],["夜眼","戰吼增傷改+65%"],["巨體","獸體型+20%"]];
function dnaRng(){ S.dna.seed=(S.dna.seed*1103515245+12345)%2147483648; return S.dna.seed/2147483648; }
// v54 真正DNA變異：人/動物/植物物種演化，唔只變色；成本3點+60秒冷卻，代數/物種/特徵/屬性/稀有度/時間全紀錄
const DNA_SPECIES={animal:["原始狼","影狼","岩甲狼","疾風豹","晶角獸","星魘獸"],
 plant:["原始蕨","棕櫚樹","闊葉喬木","櫻花古樹","晶葉樹","星光巨樹"],
 human:["原始人","部落人","農耕人","工匠人","學者人","星際人"]};
const DNA_RARITY=[[0.60,"普通"],[0.85,"稀有"],[0.96,"史詩"],[1.01,"傳說"]];
function dnaSpecies(gen){ const i=Math.min(5,Math.floor(Math.max(0,gen)/2));
 return {animal:DNA_SPECIES.animal[i],plant:DNA_SPECIES.plant[i],human:DNA_SPECIES.human[i],stage:i}; }
// v55 程序生成變異：參數隨機組合，唔再6固定特質抽完就算；舊traits紀錄保留兼容
const DNA_SYL_A=["影","岩","疾","甲","夜","晶","嵐","焰","霜","雷","霧","星","血","骨","羽","鱗","角","爪","瞳","鬃"];
const DNA_SYL_B=["牙","翼","尾","角","鱗","鬃","瞳","爪","骨","焰","霜","雷","霧","晶","影","風","岩","血","星","月"];
// v70 DNA基因參數驅動外形（唔只變色）：植物葉形/數量/樹冠/樹幹/花瓣/果實、動物體型/耳/尾/斑紋/角、
// 建築屋頂材質窗型（只裝飾）、人物髮/眼/飾品；基因參數存入每代紀錄，可重生圖鑑歷史
function dnaGenome70(rng){ const r=rng||dnaRng, pick=a=>a[Math.floor(r()*a.length)], n=(lo,hi)=>Math.round((lo+r()*(hi-lo))*100)/100;
  return { plant:{leafShape:pick(["圓葉","尖葉","針葉","掌葉"]),leafCount:Math.floor(n(5,16)),canopy:n(0.8,1.7),trunkH:n(0.8,1.9),trunkW:n(0.7,1.5),petals:Math.floor(n(0,9)),fruit:Math.floor(n(0,8)),hue:Math.floor(r()*360)},
    animal:{body:n(0.8,1.5),ear:n(0.5,1.8),tail:n(0.5,2),pattern:pick(["無紋","條紋","斑點","背甲"]),horn:Math.floor(n(0,3)),hue:Math.floor(r()*360)},
    building:{roofHue:Math.floor(r()*360),material:pick(["茅草","木板","石磚","琉璃瓦","晶石"]),window:pick(["方窗","圓窗","長窗","拱窗"])},
    human:{hairHue:Math.floor(r()*360),eyeHue:Math.floor(r()*360),accessory:pick(["羽飾","晶墜","花冠","耳環","頭巾"]) } }; }
function dnaGenomeCurrent70(){ if(!S.dna.genome){ let seed=(S.dna.seed||1234567)>>>0;
    const rng=()=>{ seed=(Math.imul(seed,1103515245)+12345)>>>0; return seed/4294967296; };
    S.dna.genome=dnaGenome70(rng); } return S.dna.genome; }
function dnaGenomeText70(g){ g=g||dnaGenomeCurrent70();
  return `🌳${g.plant.leafShape}×${g.plant.leafCount} 樹冠${g.plant.canopy} 幹高${g.plant.trunkH} 花瓣${g.plant.petals} 果${g.plant.fruit} · 🐺體型${g.animal.body} 耳${g.animal.ear} 尾${g.animal.tail} ${g.animal.pattern} 角${g.animal.horn} · 🏠${g.building.material}屋頂 ${g.building.window} · 👧髮色相${g.human.hairHue}° 眼${g.human.eyeHue}° ${g.human.accessory}`; }
let dnaProto70=null;
function rebuildDnaProto70(){ const br=bridge(); if(!br) return false; const g=dnaGenomeCurrent70();
  if(dnaProto70){ br.scene.remove(dnaProto70); disposeObj(dnaProto70,true); }
  const grp=new THREE.Group(); grp.name="dnaPrototype70";
  const col=h=>new THREE.Color(`hsl(${h},65%,45%)`), matH=h=>new THREE.MeshLambertMaterial({color:col(h)});
  // 同一棵樹：樹幹高/粗、樹冠大小、葉形數量、花瓣、果實全部跟基因
  const tree=new THREE.Group(); tree.position.set(-8,groundY(-8,-8),-8);
  const trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.22*g.plant.trunkW,0.34*g.plant.trunkW,2.4*g.plant.trunkH,8),
    new THREE.MeshLambertMaterial({color:0x6b4a2f})); trunk.position.y=1.2*g.plant.trunkH; trunk.castShadow=true; tree.add(trunk);
  const topY=2.4*g.plant.trunkH;
  for(let i=0;i<g.plant.leafCount;i++){ const a=i/g.plant.leafCount*Math.PI*2, rr=1.15*g.plant.canopy*(i%3?0.75:0.35);
    const geo=g.plant.leafShape==="針葉"?new THREE.ConeGeometry(0.55,1.5,7)
      :g.plant.leafShape==="尖葉"?new THREE.ConeGeometry(0.62,1.05,5)
      :g.plant.leafShape==="掌葉"?new THREE.SphereGeometry(0.62,7,5)
      :new THREE.SphereGeometry(0.66,10,8);
    const leaf=new THREE.Mesh(geo,matH((g.plant.hue+i*9)%360));
    leaf.position.set(Math.cos(a)*rr,topY+0.55*g.plant.canopy+((i*37)%10)/14,Math.sin(a)*rr);
    leaf.scale.setScalar(g.plant.canopy*(g.plant.leafShape==="掌葉"?1.25:1)); leaf.castShadow=true; tree.add(leaf); }
  for(let i=0;i<g.plant.petals;i++){ const a=i/Math.max(1,g.plant.petals)*Math.PI*2;
    const pet=new THREE.Mesh(new THREE.SphereGeometry(0.17,8,6),matH((g.plant.hue+140)%360));
    pet.position.set(Math.cos(a)*1.5*g.plant.canopy,topY+0.25,Math.sin(a)*1.5*g.plant.canopy); tree.add(pet); }
  for(let i=0;i<g.plant.fruit;i++){ const a=i*2.4;
    const fr=new THREE.Mesh(new THREE.SphereGeometry(0.16,8,6),matH((g.plant.hue+40)%360));
    fr.position.set(Math.cos(a)*1.25*g.plant.canopy,topY-0.15-(i%3)*0.28,Math.sin(a)*1.25*g.plant.canopy); tree.add(fr); }
  grp.add(tree);
  // 同一隻動物：體型、耳長、尾長、斑紋、角跟基因
  const an=new THREE.Group(); an.position.set(-5.2,groundY(-5.2,-8),-8); an.rotation.y=0.7;
  const body=new THREE.Mesh(new THREE.SphereGeometry(0.72,14,10),matH(g.animal.hue));
  body.scale.set(1.35*g.animal.body,0.85*g.animal.body,0.8*g.animal.body); body.position.y=0.78*g.animal.body; body.castShadow=true; an.add(body);
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.42*g.animal.body,12,9),matH((g.animal.hue+18)%360));
  head.position.set(1.05*g.animal.body,1.12*g.animal.body,0); an.add(head);
  for(const side of [-1,1]){ const ear=new THREE.Mesh(new THREE.ConeGeometry(0.15,0.62*g.animal.ear,6),matH(g.animal.hue));
    ear.position.set(0.95*g.animal.body,1.5*g.animal.body+0.2*g.animal.ear,side*0.24*g.animal.body); ear.rotation.x=side*0.25; an.add(ear);
    for(const lx of [-0.62,0.62]){ const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.11,0.09,0.72*g.animal.body,6),matH((g.animal.hue+30)%360));
      leg.position.set(lx*g.animal.body,0.36*g.animal.body,side*0.34*g.animal.body); an.add(leg); } }
  const tail=new THREE.Mesh(new THREE.CylinderGeometry(0.07,0.13,1.05*g.animal.tail,6),matH((g.animal.hue+50)%360));
  tail.position.set(-1.15*g.animal.body,0.95*g.animal.body,0); tail.rotation.z=1.05; an.add(tail);
  for(let i=0;i<g.animal.horn;i++){ const horn=new THREE.Mesh(new THREE.ConeGeometry(0.11,0.66,6),
      new THREE.MeshLambertMaterial({color:0xf5eeda}));
    horn.position.set(1.12*g.animal.body,1.62*g.animal.body,(i-(g.animal.horn-1)/2)*0.26); horn.rotation.z=-0.25; an.add(horn); }
  if(g.animal.pattern==="條紋") for(let i=0;i<4;i++){ const band=new THREE.Mesh(new THREE.TorusGeometry(0.62*g.animal.body,0.07,6,18),matH((g.animal.hue+180)%360));
      band.position.set((-0.55+i*0.38)*g.animal.body,0.78*g.animal.body,0); band.rotation.y=Math.PI/2; band.scale.y=0.82; an.add(band); }
  else if(g.animal.pattern==="斑點") for(let i=0;i<7;i++){ const spot=new THREE.Mesh(new THREE.SphereGeometry(0.14,7,5),matH((g.animal.hue+180)%360));
      spot.position.set(Math.cos(i*2.2)*0.72*g.animal.body,0.95*g.animal.body+(i%3)*0.18,Math.sin(i*2.2)*0.5*g.animal.body); an.add(spot); }
  else if(g.animal.pattern==="背甲"){ const shell=new THREE.Mesh(new THREE.SphereGeometry(0.78,12,7,0,Math.PI*2,0,Math.PI/2),matH((g.animal.hue+120)%360));
      shell.scale.set(1.3*g.animal.body,0.75*g.animal.body,0.85*g.animal.body); shell.position.y=0.82*g.animal.body; an.add(shell); }
  grp.add(an);
  const lab=labelSprite(`🧬DNA第${S.dna.gen}代原型`); lab.position.set(-6.6,4.6,-8); grp.add(lab);
  dnaProto70=grp; br.scene.add(grp); return true; }
// v163 DNA抽3留1：生成同入帳拆開，候選未揀唔入traits，pending入存檔重載照揀
const DNA_REWARD163={"普通":2,"稀有":6,"史詩":12,"傳說":20};
const DNA_RARITY_COLOR163={"普通":"#e8e8e8","稀有":"#4da3ff","史詩":"#b06bff","傳說":"#ffd166"};
function dnaRewardPct163(rec){ const r=rec||S.dna.traits[S.dna.traits.length-1]; return r?(DNA_REWARD163[r.rarity]||2):0; }
function dnaRecSummary163(rec){ const q=rec.params||{}, hard=[];
  if((q.hpMul||1)>1.05) hard.push("更硬"); if((q.spdMul||1)>1.05) hard.push("更快");
  if((q.dmgMul||1)>1.05) hard.push("更痛"); if((q.hpMul||1)<0.98) hard.push("稍脆");
  if((q.spdMul||1)<0.98) hard.push("稍慢");
  const g=rec.genome||{};
  return {title:`第${rec.gen}代 · ${rec.rarity} · ${rec.name}`,
    combatLine:hard.length?`獸潮：${hard.join("、")}（${rec.trait}）`:`獸潮：變化輕微（${rec.trait}）`,
    lookLine:`外觀：${g.plant?.leafShape||"?"} · ${g.animal?.pattern||"?"} · ${g.building?.material||"?"}屋頂`,
    rewardHint:`打贏獎勵 +${dnaRewardPct163(rec)}%（金幣/糧，每日上限內）`}; }
function dnaThreat163(){ const a=dnaParamsAgg(), pct=v=>`${v>=1?"+":""}${Math.round((v-1)*100)}%`;
  return `當前威脅 HP${pct(a.hpMul)} 速${pct(a.spdMul)} 傷${pct(a.dmgMul)} 體型${pct(a.sizeMul)} 再生${a.regen}/s · 打贏獎勵+${dnaRewardPct163()}%`; }
function rollDnaCandidate163(gen){ const t=DNA_TRAITS[Math.floor(dnaRng()*DNA_TRAITS.length)];
  const roll=dnaRng(), rarity=(DNA_RARITY.find(r=>roll<r[0])||DNA_RARITY[3])[1];
  const rareMul=rarity==="傳說"?1.5:rarity==="史詩"?1.3:rarity==="稀有"?1.15:1;
  const sp=dnaSpecies(gen);
  const name=DNA_SYL_A[Math.floor(dnaRng()*DNA_SYL_A.length)]+DNA_SYL_B[Math.floor(dnaRng()*DNA_SYL_B.length)]+sp.animal+"·第"+gen+"代";
  const rnd=(lo,hi)=>Math.round((lo+dnaRng()*(hi-lo))*100)/100;
  const params={hpMul:rnd(0.92,1.16*rareMul),spdMul:rnd(0.88,1.14*rareMul),dmgMul:rnd(0.92,1.15*rareMul),
    sizeMul:rnd(0.88,1.16*rareMul),regen:Math.floor(dnaRng()*4*rareMul),hue:Math.floor(dnaRng()*360)};
  const stats={hp:params.hpMul,speed:params.spdMul,attack:params.dmgMul,
    size:Math.round(Math.min(1.45,params.sizeMul*(1+gen*0.02))*100)/100};
  return {gen,name,trait:t[0],effect:t[1],rarity,species:sp,stats,params,genome:dnaGenome70(),hue:params.hue,at:Date.now()}; }
let dnaGenomeBackup163=null;
function previewDnaOption163(i){ const o=S.dna.pending?.options?.[i]; if(!o) return;
  if(!dnaGenomeBackup163) dnaGenomeBackup163=S.dna.genome;
  S.dna.genome=o.genome; rebuildDnaProto70(); }
function clearDnaPreview163(){ if(dnaGenomeBackup163){ S.dna.genome=dnaGenomeBackup163; dnaGenomeBackup163=null; rebuildDnaProto70(); } }
function commitDnaRec163(rec){ dnaGenomeBackup163=null;
  S.dna.gen=rec.gen; S.dna.traits.push(rec); S.dna.species=rec.species;
  S.dna.hue=rec.hue; S.dna.genome=rec.genome; S.dna.pending=null;
  S.dna.nextBeast164={gen:rec.gen,name:rec.name,rarity:rec.rarity,hue:rec.hue,trait:rec.trait}; // v164下局獸潮必見該代怪
  document.documentElement.style.setProperty("--dna-hue",rec.hue);
  save(); render(); rebuildPlaced(); rebuildDnaProto70();
  window.dispatchEvent(new CustomEvent("aeno:dna",{detail:rec}));
  window.dispatchEvent(new CustomEvent("aeno:expression",{detail:{name:"surprised",ms:3000}}));
  const sm=dnaRecSummary163(rec);
  toast34(`🧬 ${sm.title}｜${sm.combatLine}｜${sm.rewardHint}`); }
function closeDnaPick163(){ document.getElementById("dnaPick163")?.remove(); clearDnaPreview163(); }
function openDnaPick163(){ const p=S.dna.pending; if(!p?.options?.length) return;
  document.getElementById("dnaPick163")?.remove();
  const wrap=document.createElement("div"); wrap.id="dnaPick163";
  wrap.style.cssText="position:fixed;inset:0;z-index:9999;background:rgba(8,12,20,.82);display:flex;align-items:center;justify-content:center;padding:14px;box-sizing:border-box";
  const mins=Math.max(0,Math.ceil(((p.expiresAt||0)-Date.now())/60000));
  wrap.innerHTML=`<div style="width:min(430px,100%);max-height:92vh;overflow:auto;background:#16202e;color:#fff;border-radius:18px;padding:16px;box-sizing:border-box">
    <div style="font-size:21px;font-weight:900">🧬 生態 DNA · 抽3留1</div>
    <div style="font-size:14px;opacity:.92;margin:6px 0 4px">環境會變強，高稀有打贏多獎。揀一張先入帳，唔揀唔生效。${mins?`候選剩約${mins}分鐘，過期退2點。`:""}</div>
    <div style="font-size:13px;opacity:.85;margin-bottom:10px">${dnaThreat163()}</div>
    ${p.options.map((o,i)=>{ const sm=dnaRecSummary163(o), c=DNA_RARITY_COLOR163[o.rarity]||"#fff";
      return `<div style="border:2px solid ${c};border-radius:14px;padding:12px;margin:10px 0;background:rgba(255,255,255,.06)">
      <div style="font-size:18px;font-weight:900;color:${c}">${sm.title}</div>
      <div style="font-size:15px;margin-top:5px">${sm.combatLine}</div>
      <div style="font-size:15px">${sm.lookLine}</div>
      <div style="font-size:15px">${sm.rewardHint}</div>
      <div style="display:flex;gap:8px;margin-top:10px">
      <button data-dna-prev163="${i}" style="flex:1;min-height:48px;border-radius:12px;font-size:16px;font-weight:800">👁️預覽外觀</button>
      <button data-dna-choose163="${i}" style="flex:1;min-height:48px;border-radius:12px;border:2px solid ${c};background:#24405c;color:#fff;font-size:16px;font-weight:900">選定演化</button></div></div>`; }).join("")}
    <div style="display:flex;gap:8px;margin-top:12px">
      <button id="dnaReroll163" style="flex:1;min-height:48px;border-radius:12px;font-size:16px;font-weight:800">🎲重抽 −1點（有${S.dna.points}）</button>
      <button id="dnaClose163" style="flex:1;min-height:48px;border-radius:12px;font-size:16px;font-weight:800">稍後再揀</button></div></div>`;
  document.body.appendChild(wrap);
  wrap.querySelectorAll("[data-dna-prev163]").forEach(el=>el.onclick=()=>{ previewDnaOption163(+el.dataset.dnaPrev163); toast34("🧬 已預覽外觀，未入帳"); });
  wrap.querySelectorAll("[data-dna-choose163]").forEach(el=>el.onclick=()=>chooseDnaOption163(+el.dataset.dnaChoose163));
  wrap.querySelector("#dnaReroll163").onclick=rerollDnaPending163;
  wrap.querySelector("#dnaClose163").onclick=closeDnaPick163; }
function chooseDnaOption163(i){ const p=S.dna.pending, rec=p?.options?.[i];
  if(!rec){ toast34("🧬 冇得揀嘅候選"); return; }
  if(p.expiresAt&&Date.now()>p.expiresAt){ S.dna.points+=2; S.dna.pending=null; save(); closeDnaPick163(); render();
    toast34("🧬 候選已過期，退回2點"); return; }
  document.getElementById("dnaPick163")?.remove(); commitDnaRec163(rec); }
function rerollDnaPending163(){ const p=S.dna.pending; if(!p) return;
  if(S.dna.points<1){ toast34("🧬 重抽要1點"); return; }
  S.dna.points-=1; const gen=p.options[0].gen;
  p.options=[rollDnaCandidate163(gen),rollDnaCandidate163(gen),rollDnaCandidate163(gen)];
  p.expiresAt=Date.now()+5*60*1000; save(); clearDnaPreview163(); openDnaPick163(); render(); }
function mutateDNA(){ const now=Date.now();
  if(S.dna.pending?.options?.length){ openDnaPick163(); return; }
  if(now<(S.dna.cdUntil||0)){ toast34(`🧬 DNA冷卻中，${Math.ceil((S.dna.cdUntil-now)/1000)}秒後再試`); return; }
  if(S.dna.points<3){ toast34(`🧬 DNA點 ${S.dna.points}/3：守城勝/擴土/升時代先有`); return; }
  S.dna.points-=3; S.dna.cdUntil=now+60000;
  const gen=S.dna.gen+1;
  S.dna.pending={costPaid:true,options:[rollDnaCandidate163(gen),rollDnaCandidate163(gen),rollDnaCandidate163(gen)],expiresAt:now+5*60*1000};
  save(); render(); openDnaPick163(); }
// 聚合程序變異參數（封頂防爆）；舊紀錄冇params就用返舊trait計法，唔雙重計
function dnaParamsAgg(){ let hp=1,spd=1,dmg=1,size=1,regen=0;
  for(const t of S.dna.traits){ if(!t.params) continue;
    hp*=t.params.hpMul||1; spd*=t.params.spdMul||1; dmg*=t.params.dmgMul||1;
    size*=t.params.sizeMul||1; regen+=t.params.regen||0; }
  const capMul=(v,hi)=>Math.max(0.7,Math.min(hi,v));
  return {hpMul:capMul(hp,1.8),spdMul:capMul(spd,1.6),dmgMul:capMul(dmg,1.7),
    sizeMul:capMul(size,1.5),regen:Math.min(8,regen),hue:(+S.dna.hue||160)}; }
const legacyTraitN=n=>S.dna.traits.filter(t=>!t.params&&t.trait===n).length;
window.__aenoMutate=mutateDNA; // v54 底部DNA掣接通同一系統
const PLANETS20=Array.from({length:20},(_,i)=>({name:["春芽","夏海","秋楓","冬雪"][i%4]+"星"+(Math.floor(i/4)+1),
  season:["spring","summer","autumn","winter"][i%4],res:["wood","food","iron","stone"][i%4],
  bonus:1+((i*37)%5)*0.1,frag:0.15+((i*13)%4)*0.1}));
function robotDispatch(){ if(!hasTech("robotics")){toast34("🔒 先研究機器人科技");return;}
  if(Object.keys(S.robots.missions).length){toast34("機器人已派遣緊，一隊一次");return;}
  const cost={}; let total=0; for(const k of ["wood","stone","iron","food"]){cost[k]=Math.floor(S.res[k]*0.2);total+=cost[k];}
  if(total<100){toast34("抽取20%總量不足100，唔出發");return;}
  if(dailyKey53()!==S.robots.daily.day) S.robots.daily={day:dailyKey53(),got:0};
  if((S.robots.daily.got||0)>=400){toast34("機器人今日回報上限400已到，防刷");return;}
  const i=Math.floor(Math.random()*20), loot=Math.min(400-(S.robots.daily.got||0),Math.round(total*(0.45+Math.random()*0.35)*PLANETS20[i].bonus));
  pay(cost); S.robots.missions[i]={doneAt:Date.now()+10*60*1000,cost,loot,res:PLANETS20[i].res};
  save(); render(); toast34(`🤖 機器人去${PLANETS20[i].name}（${PLANETS20[i].season}，主資源${PLANETS20[i].res}，加成x${PLANETS20[i].bonus.toFixed(1)}），抽20%成本，10分鐘回報`); }
function robotCollect(){ const now=Date.now(); let got=0;
  for(const i in S.robots.missions){ const m=S.robots.missions[i]; if(now>=m.doneAt){
    const k=m.res||"wood", amt=m.loot||80, lim=cap();
    if(S.res[k]+amt>lim) S.overflow[k]=(S.overflow[k]||0)+(S.res[k]+amt-lim);
    S.res[k]=Math.min(lim,S.res[k]+amt); got+=amt; if(dailyKey53()!==S.robots.daily.day) S.robots.daily={day:dailyKey53(),got:0}; S.robots.daily.got=(S.robots.daily.got||0)+amt;
    const pl=PLANETS20[+i]; if(pl&&Math.random()<pl.frag){S.fragments++; toast34("🧩 機器人帶回碎片+1（總"+S.fragments+"）");}
    delete S.robots.missions[i]; } }
  if(got){save();render();toast34(`🤖 機器人回報資源 +${got}`);} return got; }

// ---------- v45 工人分配＋黑洞移民 ----------
// 工人分配（大綱第12條）：總數守恆，餘下待命；調配即刻影響產出/研究速度。
function setWorkerJob(job,delta){ S.workerAlloc=adjustAlloc(S.workerAlloc,S.workers,job,delta); save(); render(); }
function autoWorkers(){ S.workerAlloc=autoAlloc(S.workers); save(); render(); toast34("👷 工人已自動分配（伐木/農作/採石優先）"); }
// 黑洞移民（大綱第8/9條模擬版）：里程碑分四步——顯示面板→申請→名單→FTL移民。
// 真全球AENO流通量/真移民費/登入母鑰屬安全套最後，呢度只用金幣+碎片模擬，唔派真AENO。
// 每步一次性 flag（stage 只進唔退），連撳/重載唔重複扣；確認要撳兩次（防誤撳），取消唔扣。
const BH_STAGES=[
 {name:"顯示全球資訊面板", tech:"engineering", frag:2, cost:{gold:300}},
 {name:"接受移民申請", tech:"robotics", frag:5, cost:{gold:800,iron:200}},
 {name:"決定移民名單", tech:"quantum", frag:8, cost:{gold:2000}},
 {name:"FTL移民黑洞孤島", tech:"quantum", frag:12, tide:3, cost:{food:500}}, // 另收金幣1%手續費（最低1000，模擬）
];
let bhConfirmUntil=0;
function bhNext(){ return BH_STAGES[S.blackhole.stage]||null; }
function bhFee(){ return S.blackhole.stage===3?Math.max(1000,Math.ceil(S.res.gold*0.01)):0; }
function bhCost(){ const n=bhNext(); if(!n) return {}; const c={...n.cost}; if(bhFee()) c.gold=(c.gold||0)+bhFee(); return c; }
function bhBlocker(){ const n=bhNext(); if(!n) return "已移民黑洞孤島";
  if(!hasTech(n.tech)) return "先研究"+techOf(n.tech).name;
  if(S.fragments<n.frag) return `碎片 ${S.fragments}/${n.frag}（探索/機器人攞）`;
  if(n.tide&&S.tideWins<n.tide) return `守城勝 ${S.tideWins}/${n.tide}`;
  if(!canAfford(bhCost())) return "資源唔夠，要 "+costText(bhCost());
  return ""; }
function blackholeStep(){ const n=bhNext(); if(!n){ toast34("🕳️ 已移民黑洞孤島：自選地皮＋3隻AI助手＋產出+15%"); return; }
  const block=bhBlocker(); if(block){ toast34("🕳️ 黑洞移民未合資格："+block); return; }
  if(Date.now()>bhConfirmUntil){ bhConfirmUntil=Date.now()+10000; render();
    toast34(`🕳️ 再撳一次確認「${n.name}」，扣 ${costText(bhCost())}（10秒內，唔撳就取消唔扣）`); return; }
  bhConfirmUntil=0; pay(bhCost()); S.blackhole.stage++;
  if(S.blackhole.stage===1) S.blackhole.appliedAt=Date.now();
  if(S.blackhole.stage>=4){ S.blackhole.helpers=3; S.blackhole.migratedAt=Date.now();
    window.dispatchEvent(new CustomEvent("aeno:expression",{detail:{name:"happy",ms:4000}}));
    toast34("🕳️🎉 FTL移民成功！黑洞孤島自選地皮＋3隻AI動物助手，產出+15%（真AENO/登入安全套最後）"); }
  else toast34(`🕳️ 黑洞里程碑完成：${n.name}（${S.blackhole.stage}/4）`);
  save(); render(); }


// ---------- v47 A-F：任務/紅點/一鍵收集/邊緣提示/城牆環/離線彈窗/新手引導 ----------
const QUESTS47=[
 {id:"dispatch60",label:"派工人去伐木/採石/農作（助手自動派工都算）",test:()=>allocIdle(S.workerAlloc,S.workers)<S.workers,reward:{food:40}},
 {id:"farm60",label:"研究原始農業＋起農田＋派農作工人種田",test:()=>builtCount("farm")>=1&&(S.workerAlloc.food||0)>=1,reward:{food:80}},
 {id:"quarry60",label:"起採石場＋派採石工人採礦石材料",test:()=>builtCount("quarry")>=1&&(S.workerAlloc.stone||0)>=1,reward:{stone:80}},
 {id:"stoneTools",label:"研究石器工具",test:()=>hasTech("stoneTools"),reward:{wood:60}},
 {id:"lumber1",label:"起第一座伐木場",test:()=>builtCount("lumber")>=1,reward:{wood:80}},
 {id:"houseUp",label:"升級房屋加人口上限",test:()=>(S.lv.house||0)>2,reward:{food:60}},
 {id:"recruit1",label:"招募一個工人",test:()=>S.pop&&S.pop.recruited>=1,reward:{gold:60}},
 {id:"explore1",label:"探索新格（行去黑影邊緣）",test:()=>(S.territory.explored||[]).length>25,reward:{food:60}},
 {id:"masonry",label:"研究砌石工程（擴土＋城牆）",test:()=>hasTech("masonry"),reward:{stone:100}},
 {id:"wall100",label:"城牆修到100%",test:()=>S.wallPct>=100,reward:{stone:100,gold:50}},
 {id:"tide1",label:"守城成功一次",test:()=>S.tideWins>=1,reward:{gold:150,food:80}},
];
// 育成建築雙循環：A生產循環（工人採集→建築產出→升級房屋招募→再分工）
// B擴張循環（研究→探索/佔領→擴土→起牆圍地→守獸潮攞DNA/碎片→再研究升級時代）
// 兩循環互餵：A出資源餵B，B開新地/科技解鎖A新建築。面板顯示而家去到邊步、下一步做乜。
function dualCycle47(){
  const aSteps=[["工人採集分工",allocIdle(S.workerAlloc,S.workers)<S.workers],
    ["建築產出",BUILDINGS.some(b=>b.id!=="house"&&builtCount(b.id)>0)],
    ["升級房屋加人口上限",(S.lv.house||0)>2],["招募工人",S.pop&&S.pop.recruited>=1]];
  const bSteps=[["研究科技",Object.keys(S.tech||{}).length>1],
    ["探索/佔領格",(S.territory.owned||[]).length>25||(S.territory.explored||[]).length>25],
    ["擴土",(S.territory.expansions||0)>0],["起牆圍地",S.wallPct>0],["守獸潮攞DNA/碎片",S.tideWins>0]];
  const fmt=steps=>steps.map(([n,done])=>(done?"✅":"⬜")+n).join(" → ");
  const nextA=(aSteps.find(([,d])=>!d)||["循環完成，升級建築再招募"])[0];
  const nextB=(bSteps.find(([,d])=>!d)||["循環完成，研究下一時代"])[0];
  return {a:fmt(aSteps),b:fmt(bSteps),nextA,nextB}; }
function currentQuest47(){ return QUESTS47.find(q=>!(S.quests.claimed||{})[q.id])||null; }
function questReady47(){ const q=currentQuest47(); return !!(q&&q.test()); }
function claimQuest47(){ const q=currentQuest47(); if(!q||!q.test()) return false;
  S.quests.claimed[q.id]=Date.now();
  for(const k in q.reward){ const lim=k==="gold"?999999:cap(), raw=S.res[k]+q.reward[k];
    if(raw>lim) S.overflow[k]=(S.overflow[k]||0)+(raw-lim); S.res[k]=Math.max(0,Math.min(lim,raw)); }
  save(); render(); toast34(`🎯 任務完成「${q.label}」獎勵 ${costText(q.reward)}`); flyReward57("🎯 +"+costText(q.reward)); return true; }
function fmtCd47(ms){ const s=Math.max(0,Math.ceil(ms/1000)); return s>=3600?Math.floor(s/3600)+"小時"+Math.floor(s%3600/60)+"分":s>=60?Math.floor(s/60)+"分"+(s%60)+"秒":s+"秒"; }
function nextReady47(){ const items=[];
  if(S.research) items.push(["🔬研究"+techOf(S.research.id).name,S.research.doneAt]);
  for(const i in S.robots.missions) items.push(["🤖機器人回報",S.robots.missions[i].doneAt]);
  items.push(["🐺獸潮周期",S.tideNextAt||0]);
  return items.filter(([,t])=>t>Date.now()).sort((a,b)=>a[1]-b[1])[0]||null; }
function claimableOverflow169(){
  if(!S.overflow) return false;
  const c=cap();
  return Object.entries(S.overflow).some(([k,v])=>{
    if((+v||0)<1) return false;
    const lim=k==="gold"?999999:c;
    return Math.floor(Math.min(Math.max(0,lim-(S.res[k]||0)),+v||0))>=1;
  });
}
function listBadge169(){
  let n=0;
  try{
    const em=eraMilestoneEnsure168(), eraIdx=Math.max(0,ERAS.indexOf(currentEra()));
    n+=ERA_GIFTS168.filter(g=>g.era<=eraIdx&&!em.claimed[g.era]).length;
    const ss=storiesEnsure168(); syncHouseStories168();
    n+=HOUSE_STORIES168.filter(x=>ss.maxHouseLv>=x.lv&&!ss.claimed[x.lv]).length;
    const o=order162(); if(!o.claimed&&(S.goods[o.good]||0)>=o.need) n++;
  }catch(e){}
  return n;
}
function pendingClaims73(){ let n=0; const items=[];
  try{
    if(claimableOverflow169()){ n++; items.push("滿倉溢出"); }
    if(questReady47()){ n++; items.push("新手任務獎勵"); }
    const d=dailyEnsure57();
    for(const id of d.ids){ const q=DAILY57.find(x=>x.id===id);
      if(q&&!d.claimed[id]&&dailyProg57(q)>=q.need){ n++; items.push("每日契約"); } }
    if(!d.chest&&d.ids.length&&d.ids.every(id=>d.claimed[id])){ n++; items.push("每日寶箱"); }
    if(d.lastCheckin!==dailyKey53()){ n++; items.push("今日簽到"); }
    if(!S.ach58) S.ach58={claimed:{}};
    const ach=ACH58.filter(a=>a.cur()>=a.need&&!S.ach58.claimed[a.id]).length;
    if(ach){ n+=ach; items.push("成就×"+ach); }
    if(S.research&&Date.now()>=S.research.doneAt){ n++; items.push("研究完成"); }
    if(Object.values(S.robots.missions||{}).some(m=>Date.now()>=m.doneAt)){ n++; items.push("機器人回報"); }
    if(S.offline47){ n++; items.push("離線收益"); }
  }catch(e){}
  return {n,items}; }
// ---------- v167 一鍵領取飛倉動畫（限流≤6粒，投影去倉庫或中央營火核心） ----------
const _flyVec167=new THREE.Vector3();
function flyToWarehouse167(got=[]){
  try{
    if(matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    if(window.AenoMiniFX?.tier?.()==="off") return;
    const icoMap={"溢出":"📦","研究":"🔬","機器人":"🤖","任務":"📜","每日契約":"📋","寶箱":"🎁","簽到":"🗓️","成就":"🏆","離線":"⏳"};
    const items=([...new Set(got)].slice(0,6)).map(k=>icoMap[k]||"✨");
    if(!items.length) return;
    const btn=document.getElementById("claimAll73");
    const br0=btn?btn.getBoundingClientRect():{left:innerWidth*0.75,top:innerHeight*0.2,width:40,height:24};
    const sx=br0.left+br0.width/2, sy=br0.top+br0.height/2;
    let tx=innerWidth*0.5, ty=innerHeight*0.46;
    const br=bridge();
    if(br&&br.camera){
      const wh=S?.placed?.find(p=>p.type==="warehouse");
      const target=wh?{x:wh.x,z:wh.z}:coreHearthPos167;
      _flyVec167.set(target.x,groundY(target.x,target.z)+1.1,target.z).project(br.camera);
      if(_flyVec167.z<1){
        tx=Math.max(24,Math.min(innerWidth-24,(_flyVec167.x*0.5+0.5)*innerWidth));
        ty=Math.max(48,Math.min(innerHeight-48,(-_flyVec167.y*0.5+0.5)*innerHeight));
      }
    }
    items.forEach((ico,i)=>{
      const el=document.createElement("div");
      el.className="flyWare167";
      el.textContent=ico;
      el.style.cssText=`position:fixed;left:${sx}px;top:${sy}px;z-index:9998;font-size:22px;pointer-events:none;transform:translate(-50%,-50%) scale(1);transition:transform .58s cubic-bezier(.22,.8,.36,1),opacity .58s ease-out;filter:drop-shadow(0 2px 6px rgba(0,0,0,.65));`;
      document.body.appendChild(el);
      const dx=tx-sx, dy=ty-sy, arc=(i%2?-24:24);
      setTimeout(()=>{
        el.style.transform=`translate(calc(-50% + ${dx*0.5+arc}px), calc(-50% + ${dy*0.5-36}px)) scale(1.22)`;
      },i*55);
      setTimeout(()=>{
        el.style.transform=`translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.45)`;
        el.style.opacity="0";
      },i*55+220);
      setTimeout(()=>el.remove(),i*55+860);
    });
  }catch(e){}
}
function collectAll47(){ let n=0; const got=[];
  // v73 一鍵領取：未領獎勵一次過領晒（溢出/任務/每日契約/寶箱/簽到/成就/研究/機器人/離線）
  if(claimOverflow(true)>0){ n++; got.push("溢出"); }
  if(S.research&&Date.now()>=S.research.doneAt){ checkResearch(); n++; got.push("研究"); }
  if(robotCollect()){ n++; got.push("機器人"); }
  let guard=0; while(claimQuest47()&&++guard<20){ n++; got.push("任務"); }
  try{ const d=dailyEnsure57();
    for(const id of [...d.ids]){ const q=DAILY57.find(x=>x.id===id);
      if(q&&!d.claimed[id]&&dailyProg57(q)>=q.need){ claimDaily57(id); n++; got.push("每日契約"); } }
    if(!d.chest&&d.ids.length&&d.ids.every(id=>d.claimed[id])){ claimChest57(); n++; got.push("寶箱"); }
    if(d.lastCheckin!==dailyKey53()){ claimCheckin57(); n++; got.push("簽到"); }
    if(!S.ach58) S.ach58={claimed:{}};
    for(const a of ACH58) if(a.cur()>=a.need&&!S.ach58.claimed[a.id]){ claimAch58(a.id); n++; got.push("成就"); }
  }catch(e){}
  if(S.offline47){ S.offline47=null; n++; got.push("離線"); }
  const el=document.getElementById("offline47"); if(el) el.remove();
  save(); render(); updateEdgeHint47(); refreshClaimBtn73();
  if(n){ flyToWarehouse167(got); window.AenoFX121?.celebrate(document.getElementById("claimAll73")); }
  toast34(n?`🎁 一鍵領取完成（${n}項：${[...new Set(got)].join("、")}）`:"🎁 而家冇未領獎勵，做任務/每日契約先有得領"); return n; }
function refreshClaimBtn73(){ let b=document.getElementById("claimAll73");
  if(!b){ b=document.createElement("button"); b.id="claimAll73"; b.onclick=()=>collectAll47(); document.body.appendChild(b); }
  const p=pendingClaims73();
  b.textContent=p.n?`🎁 一鍵領取（${p.n}）`:"🎁 一鍵領取";
  b.classList.toggle("has73",p.n>0);
  b.title=p.n?("未領："+p.items.join("、")):"而家冇未領獎勵";
  const ls=document.getElementById("loginScreen"); b.style.display=(ls&&!ls.classList.contains("hidden"))?"none":""; }
let flash47=null;
function flashTile47(gx,gz,color){ const br=bridge(); if(!br) return;
  if(flash47){ br.scene.remove(flash47); disposeObj(flash47,true); }
  const geo=new THREE.PlaneGeometry(TILE74,TILE74,8,8); geo.rotateX(-Math.PI/2); // v74 閃格同黑影格同大細
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++) pos.setY(i,groundY(gx*TILE74+pos.getX(i),gz*TILE74+pos.getZ(i))+0.3);
  flash47=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.55,depthWrite:false,side:THREE.DoubleSide}));
  flash47.position.set(gx*TILE74,0,gz*TILE74); flash47.renderOrder=6; br.scene.add(flash47);
  setTimeout(()=>{ if(flash47){ const b2=bridge(); if(b2) b2.scene.remove(flash47); disposeObj(flash47,true); flash47=null; } },4000); }
let wallRing47=null, wallRingSig47="";
function updateWallRing47(){ const br=bridge(); if(!br) return; syncWallSegs47();
  const sig=S.wallSegs.join(",")+"|"+S.territory.r+"|"+(br.getWorld()&&br.getWorld().season?br.getWorld().season.id:"");
  if(wallRing47&&sig===wallRingSig47) return;
  if(wallRing47){ br.scene.remove(wallRing47); disposeObj(wallRing47); wallRing47=null; }
  wallRing47=new THREE.Group(); wallRing47.name="wallRing47";
  const R=Math.max(8,S.territory.r-1.2);
  for(let i=0;i<16;i++){ const hp=S.wallSegs[i]; if(hp<=0) continue; // 破段留缺口，玩家睇到邊段爛
    const a=i/16*Math.PI*2, x=Math.cos(a)*R, z=Math.sin(a)*R, h=0.6+1.6*hp/100;
    const seg=new THREE.Group();
    bx(seg,2*R*Math.sin(Math.PI/16)*0.96,h,0.7,hp<40?0x8a6a5a:0x9aa5b5,0,h/2,0);
    for(let j=-1;j<=1;j++) bx(seg,0.45,0.4,0.75,0x7e8a9c,j*R*Math.sin(Math.PI/16)*0.62,h+0.2,0);
    seg.position.set(x,groundY(x,z),z); seg.rotation.y=-a-Math.PI/2;
    wallRing47.add(seg); }
  wallRingSig47=sig; br.scene.add(wallRing47); }
let edgeHintEl=null, edgeHintKey="";
function nearestEdge47(){ const br=bridge(); const av=br&&br.getAvatar&&br.getAvatar(); if(!av) return null;
  if(tileSel74){ const st=tileState74(tileSel74.gx,tileSel74.gz);
    if(st.type==="explore") return {type:"explore",key:tileSel74.key,d:0,selected:true}; } // v98佔領跟主角自動,唔再彈未佔領提示
  const seen=new Set(S.territory.explored||[]), owned=new Set(S.territory.owned||[]);
  let best=null;
  for(const k of seen){ const [gx,gz]=k.split(",").map(Number);
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){ const nk=(gx+dx)+","+(gz+dz);
      if(seen.has(nk)||Math.abs(gx+dx)>11||Math.abs(gz+dz)>11) continue;
      if(Math.hypot((gx+dx)*4,(gz+dz)*4)>S.territory.r+4) continue; // 同探索規則：領土+1環
      const d=Math.hypot(av.position.x-(gx+dx)*4,av.position.z-(gz+dz)*4);
      if(d<7&&(!best||d<best.d)) best={type:"explore",key:nk,d}; } }
  return best; }
function updateEdgeHint47(){ if(!edgeHintEl) return;
  const ready=questReady47();
  const btn=document.getElementById("coreBtn");
  if(btn) btn.textContent=ready?"🏰 領地·建造 🔴":"🏰 領地·建造";
  if(placing||tide){ edgeHintEl.style.display="none"; edgeHintKey=""; return; }
  const hint=nearestEdge47();
  const key=hint?hint.type+hint.key:(ready?"quest":"");
  if(key===edgeHintKey) return; edgeHintKey=key;
  if(!hint&&!ready){ edgeHintEl.style.display="none"; return; }
  edgeHintEl.style.display="flex";
  if(hint&&hint.type==="explore") edgeHintEl.innerHTML=`<span>🧭 ${hint.selected?"揀咗黑影格":"黑影格"} ${hint.key}${hint.selected?"":" 喺前面"}</span><button id="edgeAct">探索呢格 🌾30</button>`;
  else if(hint) edgeHintEl.innerHTML=`<span>🚩 格 ${hint.key}</span><button id="edgeAct">佔領呢格</button>`;
  else edgeHintEl.innerHTML=`<span>🎯 任務完成：${currentQuest47().label}</span><button id="edgeAct">領獎勵</button>`;
  const b=edgeHintEl.querySelector("#edgeAct");
  if(b) b.onclick=()=>{ if(hint&&hint.type==="explore") exploreTile(false,hint.key);
    else if(hint){ claimSelKey=hint.key; claimTile(); } else claimQuest47();
    edgeHintKey=""; updateEdgeHint47(); }; }
function showOffline47(){ if(!S.offline47) return; const o=S.offline47;
  const el=document.createElement("div"); el.id="offline47";
  const fmt112=obj=>Object.entries(obj||{}).map(([k,v])=>`${(RES.find(r=>r[0]===k)||[])[2]||k}${v>0?"+":""}${v}`).join(" ")||"冇";
  el.innerHTML=`<b>${o.frozen?"🧊 離線超過14日，領土凍結保護":"🌙 離線收益已入帳"}（現實${o.mins}分鐘＝${gameTimeText62(o.mins)}）</b>
    <span>產出 ${fmt112(o.gross112||o.gain)}${o.spent112&&Object.keys(o.spent112).length?" · 助手離線使咗 "+fmt112(o.spent112):""} · 淨入帳 ${fmt112(o.gain)}${o.built?" · 起咗"+o.built+"座":""}${o.upgraded?" · 升級"+o.upgraded+"次":""}${o.explored?" · 探索"+o.explored+"格":""}${o.owned?" · 佔領"+o.owned+"格":""}</span>
    <span>${o.report||""}</span><button id="offlineOk">知道了（已入帳）</button>`;
  document.body.appendChild(el);
  el.querySelector("#offlineOk").onclick=()=>{ collectAll47(); el.remove(); }; }
function showTutorial47(){ if(S.tutorialSeen) return;
  const el=document.createElement("div"); el.id="tutorial47";
  el.innerHTML=`<b>👧🏻 雪凛文明點玩</b><span>1️⃣ 助手會自動派工人去伐木採石種田建造，你都可以自己調分配；研究科技要物種材料（燧石/種子/黏土等，工人採集）→ 研究石器工具 → 2️⃣ 起伐木場/房屋（房屋加人口上限，招募加工人）→ 3️⃣ 擴土科技鏈：原始農業→製陶儲糧→砌石工程 → 4️⃣ 主畫面擴土掣擴土，半徑內空地即刻起得（探索佔領攞資源唔卡建造），起城牆圍領地 → 5️⃣ 城牆100%守獸潮。搖桿行到半徑23，唔限領土入面。雙循環：A生產（採集→產出→升屋招募）餵B擴張（研究→探索佔領→擴土起牆→守獸潮），B再解鎖A新建築，輪住推。</span>
    <button id="tutorialOk">開始</button>`;
  document.body.appendChild(el);
  el.querySelector("#tutorialOk").onclick=()=>{ S.tutorialSeen=true; save(); el.remove(); }; }


// ---------- v50 擴土主畫面常駐＋單一下一步引導 ----------
const EXPAND_CHAIN=["stoneTools","agriculture","pottery","masonry"];
const nextExpandTech=()=>EXPAND_CHAIN.find(id=>!hasTech(id))||null;
const areaMult=()=>((S.territory.r/12)**2).toFixed(1);
function expandStatusText(){
  const nt=nextExpandTech();
  if(S.territory.r>=44) return `領土半徑44/44 大城，面積約起始村${areaMult()}倍（已封頂）· 半徑內空地全部起得，唔使逐格佔領`;
  if(nt){ const t=techOf(nt);
    return `擴土科技鏈：石器工具→原始農業→製陶儲糧→砌石工程；下一步研究${t.icon}${t.name}（${costText(t.cost)}，${researchDurText88(researchSecs(t))}），之後擴土要 ${costText(expandCost())}`; }
  return `領土半徑${S.territory.r}/44，面積約起始村${areaMult()}倍，半徑內空地全部起得；擴土到${Math.min(44,S.territory.r+2)}要 ${costText(expandCost())}${lackSuffix(expandCost())}`; }
// 單一下一步：任務、雙循環、擴土鏈全部收斂做一條，唔再互相打架
function nextStep50(){
  if(S.research) return `等研究「${techOf(S.research.id).name}」完成（剩${researchDurText88(Math.max(0,Math.ceil((S.research.doneAt-Date.now())/1000)))}）`;
  const q=currentQuest47();
  if(q&&q.test()) return `領任務獎勵「${q.label}」`;
  const nt=nextExpandTech();
  if(!hasTech("stoneTools")) return "研究石器工具（擴土科技鏈第1步，解鎖伐木場/採石場）";
  if(builtCount("lumber")<1) return "起第一座伐木場，派伐木工人真去斬木（助手會自動派工）";
  if(hasTech("agriculture")&&builtCount("farm")<1) return "起農田，派農作工人真去種田（助手會自動起同派工）";
  if(hasTech("stoneTools")&&builtCount("quarry")<1) return "起採石場，派採石工人採石同燧石黏土材料";
  if(nt) return `研究${techOf(nt).name}（擴土科技鏈：石器工具→原始農業→製陶儲糧→砌石工程）`;
  // v65 佔領唔再係建造前置，唔好叫玩家俾725佔一格先起得樓
  if(S.territory.r<44&&canAfford(expandCost())) return `擴土到半徑${Math.min(44,S.territory.r+4)}（要 ${costText(expandCost())}）`;
  if(S.territory.r<44) return `儲資源擴土（要 ${costText(expandCost())}，缺 ${lackText(expandCost())}）；期間半徑內空地照起建築，探索黑影格攞資源`;
  if(q) return q.label;
  return "升級建築、招募工人，守獸潮攞DNA";
}
let expandBar=null;
function buildExpandBar(){ if(expandBar&&document.body.contains(expandBar)){ renderExpandBar(); return; }
  expandBar=document.createElement("div"); expandBar.id="expandBar50";
  expandBar.innerHTML=`<div id="expandInfo50"></div><div class="expand-btns">
    <button id="expExplore">🧭探索 🌾30</button>
    <button id="expClaim">🚩佔領</button>
    <button id="expExpand">🗺️擴土</button>
    <button id="expCollapse" aria-label="收起擴土列">收起▾</button></div>`;
  document.body.appendChild(expandBar);
  expandBar.querySelector("#expExplore").onclick=()=>{ exploreTile(false); renderExpandBar(); };
  expandBar.querySelector("#expClaim").onclick=()=>{ claimTile(); renderExpandBar(); };
  expandBar.querySelector("#expExpand").onclick=()=>{ expandTerritory(); renderExpandBar(); };
  expandBar.querySelector("#expCollapse").onclick=()=>{ const c=expandBar.classList.toggle("collapsed");
    expandBar.querySelector("#expCollapse").textContent=c?"擴土列▴":"收起▾"; }; // v53 可收起唔遮雪凛
  renderExpandBar();
}
function renderExpandBar(){ if(!expandBar) return;
  const info=expandBar.querySelector("#expandInfo50");
  info.innerHTML=`<b>下一步：${nextStep50()}</b><small>${expandStatusText()}</small>`;
  const pv=claimPreview();
  expandBar.querySelector("#expExplore").textContent=tileSel74&&tileState74(tileSel74.gx,tileSel74.gz).type==="explore"
    ?`🧭探索呢格 ${tileSel74.key} 🌾30`:"🧭探索 🌾30";
  expandBar.querySelector("#expClaim").textContent=pv?`🚩佔領呢格 ${pv.k} ${costText(pv.cost)}`
    :tileSel74?`🚩格 ${tileSel74.key} 唔可佔領`:"🚩佔領攞獎（可選）"; // v74 掣寫明做邊格，唔好撳完先知做咗第二格
  expandBar.querySelector("#expExpand").textContent=S.territory.r>=44?"🗺️擴土（大城封頂）"
    :nextExpandTech()?`🗺️擴土（先研究${techOf(nextExpandTech()).name}）`:`🗺️擴土 ${costText(expandCost())}`;
}

// ---------- 面板（≤1/4畫面，可收起） ----------
let panel, bodyEl, resEl, mapCv, techSheet=null;
function buildUI(){
  const btn=document.createElement("button"); btn.id="coreBtn"; btn.textContent="🏰 領地·建造";
  btn.onclick=()=>{ const willOpen=!panel.classList.contains("open"); closeAllSheets50(); if(willOpen){panel.classList.add("open"); render();} };
  document.body.appendChild(btn);
  panel=document.createElement("section"); panel.id="corePanel";
  panel.innerHTML=`<div class="core-head"><b>🏰 領地 · 雪凛文明</b><span id="coreEra"></span>
    <button id="coreTide">🐺 獸潮</button><button id="coreClose">收起</button></div>
    <div id="coreQuick"><button id="qBuild">🏗️建造</button><button id="qList72">🏘️建築清單·⬆️升級</button><button id="qTech">🔬科技</button><button id="qTerritory68">🗺️領土</button><button id="qArena63">⚔️戰鬥</button><button id="qMore68">⋯更多</button></div>
    <div id="coreMore68" hidden><button id="qExplore">🧭探索</button><button id="qClaim">🚩佔領</button><button id="qAd">📺廣告</button><button id="qWorkers">👷工人</button><button id="qTidePractice">🐺練習獸潮</button><button id="qAdv68">📊進階數字</button></div>
    <div id="coreRes"></div><div id="coreAssist"></div><div class="core-row"><canvas id="coreMap" width="120" height="84"></canvas>
    <div id="coreBody"></div></div>`;
  document.body.appendChild(panel);
  bodyEl=panel.querySelector("#coreBody"); resEl=panel.querySelector("#coreRes"); mapCv=panel.querySelector("#coreMap");
  panel.addEventListener("pointerdown",()=>{window.__aenoLastInteract53=Date.now();});
  panel.querySelector("#coreClose").onclick=()=>panel.classList.remove("open");
  panel.querySelector("#coreTide").onclick=()=>{ // v55 灰掣改有解釋＋練習入口，新玩家接觸到獸潮
    if(S.wallPct<100){ toast34(`🐺 正式獸潮要城牆100%（而家${Math.floor(S.wallPct)}%）先觸發；撳「練習獸潮」即刻試玩，唔扣牆唔派獎`); return; }
    if(Date.now()<S.tideCooldownUntil){ toast34(`🐺 獸潮冷卻中，${Math.ceil((S.tideCooldownUntil-Date.now())/1000)}秒後再挑戰`); return; }
    startTide(false); };
  // v53 快掣列置頂sticky：面板25dvh內唔使碌就撳到探索/建造/廣告/工人
  panel.querySelector("#qExplore").onclick=()=>exploreTile(false);
  panel.querySelector("#qBuild").onclick=openBuildSheet;
  panel.querySelector("#qList72").onclick=openList72;
  panel.querySelector("#qClaim").onclick=()=>claimTile();
  panel.querySelector("#qAd").onclick=e=>watchAdSim(e.currentTarget);
  panel.querySelector("#qTech").onclick=()=>openTechSheet();
  panel.querySelector("#qTidePractice").onclick=()=>startTidePractice();
  panel.querySelector("#qArena63").onclick=()=>openBattlePrep112(); // v63 射擊場同獸潮分開，獸潮原玩法唔郁
  panel.querySelector("#qTerritory68").onclick=()=>toggleTerritory68();
  panel.querySelector("#qMore68").onclick=()=>{ const m=panel.querySelector("#coreMore68"); m.hidden=!m.hidden; };
  panel.querySelector("#qAdv68").onclick=()=>{ document.body.classList.toggle("show-adv68"); render(); };
  panel.querySelector("#qWorkers").onclick=()=>{ autoWorkers(); // v55 快掣真執行同名動作，唔淨係捲面板
    const el=panel.querySelector("#coreWorkers");
    if(el) panel.scrollTop=Math.max(0,el.offsetTop-70); };
  // 助手面板可收起唔遮雪凛
  { const ap=document.getElementById("assistantPanel");
    if(ap&&!document.getElementById("assistCollapse")){ const b=document.createElement("button");
      ap.classList.add("collapsed"); // v68 助手預設全自動，指令收入頭像，撳先展開
      b.id="assistCollapse"; b.textContent="助手▴"; b.setAttribute("aria-label","展開助手面板");
      const bk=document.createElement("button"); // v99/v168 助手收起條精簡密鑰入口（完整名喺右邊大掣，避免壓成直條）
      bk.id="assistByok99"; bk.textContent="🔑密鑰"; bk.setAttribute("aria-label","AI API密鑰設定");
      bk.style.cssText="min-height:30px;padding:4px 9px;border-radius:999px;border:1px solid #b9a7e6;background:rgba(90,60,180,.35);color:var(--txt);font:700 11px var(--font);white-space:nowrap;flex-shrink:0";
      bk.onclick=()=>{ if(window.__aenoOpenByok99) window.__aenoOpenByok99(); else toast34("🔑 密鑰設定載入中，撳主畫面右邊「AI API密鑰」掣"); };
      ap.querySelector(".assistant-head").append(bk, b);
      b.onclick=()=>{ const c=ap.classList.toggle("collapsed"); b.textContent=c?"助手▴":"收起▾"; }; } }
  // 開面板時收起底部擴土/動作列，面板25dvh真展開唔遮掣
  { const sync=()=>document.body.classList.toggle("sheet-open", // v98清單/總控都算sheet,城防掣一齊隱藏
      [panel,buildSheet,techSheet,listSheet72,master74].some(el=>el&&el.classList.contains("open")));
    window.__aenoSheetSync98=sync;
    new MutationObserver(sync).observe(panel,{attributes:true,attributeFilter:["class"]});
    setTimeout(()=>{ [buildSheet,techSheet,listSheet72].forEach(el=>el&&new MutationObserver(sync).observe(el,{attributes:true,attributeFilter:["class"]})); sync(); },0); }
  // v35 建造表：撳「建造」即刻揀建咩（大圖示＋成本＋已起幾多座），唔再係扣幣出字
  buildSheet=document.createElement("section"); buildSheet.id="buildSheet";
  buildSheet.innerHTML=`<div class="core-head"><b>🏗️ 建造 — 按科技樹解鎖</b>
    <button id="buildList72">🏘️ 建築清單·升級</button><button id="buildTech">🔬 科技樹</button><button id="buildClose">收起</button></div>
    <div id="buildRes"></div><div id="buildGrid"></div>
    <div class="build-hint">領地半徑內空地全部起得，唔使逐格佔領。揀完撳地面，綠圈＝可以起，紅圈＝重疊/出界；確認先扣資源。</div>`;
  document.body.appendChild(buildSheet);
  buildSheet.querySelector("#buildClose").onclick=closeBuildSheet;
  buildSheet.querySelector("#buildTech").onclick=()=>openTechSheet();
  buildSheet.querySelector("#buildList72").onclick=openList72;
  techSheet=document.createElement("section"); techSheet.id="techSheet";
  techSheet.innerHTML=`<div class="core-head"><b>🔬 科技樹 — 唔可以跳級</b>
    <button id="techClose">收起</button></div><div id="techEra"></div><div id="techList"></div>
    <div class="build-hint">研究一次一項，按時代分段：石器約10分鐘、農業約30分鐘、製陶約2小時、砌石約6小時、青銅約1日、文字約2日、機械約5日（50遊戲年）、機器人約14日（140遊戲年）、量子約30日（300遊戲年）；主線全鏈約52現實日＝約524遊戲年，研究所加速最多快一倍都要約26日；另有⚔️武器線石矛→弓箭→青銅劍→鋼刀→火藥→火槍→自動武器→能量武器，越後越難，全研發增傷+155%；要資源＋物種材料＋遊戲時間。真流速公式保密，呢度只顯示時代。</div>`;
  document.body.appendChild(techSheet);
  techSheet.querySelector("#techClose").onclick=()=>techSheet.classList.remove("open");
  listSheet72=document.createElement("section"); listSheet72.id="listSheet72";
  listSheet72.innerHTML=`<div class="core-head"><b>🏘️ 建築清單 — 手動升級</b>
    <button id="list72Build">🏗️ 起新建築</button><button id="list72Close">收起</button></div>
    <div id="list72Body"></div>
    <div class="build-hint">建咗乜、幾多級、產出幾多，一頁睇晒；每幢有⬆️升級同📍跳去，唔使逐個喺圖畫搵。助手升級唔夠，玩家隨時自己撳。</div>`;
  document.body.appendChild(listSheet72);
  listSheet72.querySelector("#list72Close").onclick=()=>listSheet72.classList.remove("open");
  listSheet72.querySelector("#list72Build").onclick=openBuildSheet;
  // v74 面板可拉長拉短：頂部手柄上下拖改高度，雙擊切換短/長，記住上次高度
  [panel,buildSheet,techSheet,listSheet72].forEach(makeSheetDrag74);
  buildVoice74(); // v74 語音指揮助手（輕量指令解析，唔裝大模型）
  buildMaster74();
  placeBar=document.createElement("div"); placeBar.id="placeBar";
  placeBar.innerHTML=`<span id="placeInfo"></span>
    <button id="placeAuto">🧲 自動搵位</button><button id="placeRot">↻ 轉向</button>
    <button id="placeCancel">✕ 取消</button><button id="placeOk">✓ 確認建造</button>`;
  document.body.appendChild(placeBar);
  placeBar.querySelector("#placeCancel").onclick=()=>cancelPlacing();
  placeBar.querySelector("#placeOk").onclick=confirmPlacing;
  placeBar.querySelector("#placeAuto").onclick=()=>{ if(!placing) return;
    const near=nearestValid59(placing.x,placing.z,placing.type)||findFreeSpot(placing.type);
    if(near){ moveGhost(near.x,near.z); toast34("🧲 已搵到最近可建格，撳「✓ 確認建造」就起"); }
    else toast34("🏗️ 領地啲位俾建築佔滿/重疊，半徑內空地全部起得，移開啲或升級向高樓"); };
  placeBar.querySelector("#placeRot").onclick=()=>{ if(placing){ placing.rot+=Math.PI/4; moveGhost(placing.x,placing.z); } };
  // 舊建造掣接管：clone 走舊 listener（舊邏輯只扣100 AENO，冇建築出嚟）
  edgeHintEl=document.createElement("div"); edgeHintEl.id="edgeHint47"; edgeHintEl.style.display="none";
  document.body.appendChild(edgeHintEl);
  { const waitLogin47=setInterval(()=>{ const ls=document.getElementById("loginScreen");
      if(!ls||ls.classList.contains("hidden")){ clearInterval(waitLogin47); showOffline47(); showTutorial47(); } },500); } // 登入畫面未走唔彈，唔擋登入
  buildExpandBar(); // v51 修根源：v50 只定義冇呼叫，主畫面三掣從未出現
  const oldBuild=document.querySelector('[data-action="build"]');
  if(oldBuild){ const nb=oldBuild.cloneNode(true); nb.innerHTML="<span>🏗️</span>建造";
    oldBuild.replaceWith(nb); nb.addEventListener("click",openBuildSheet); }
}
// v68 UI簡化：主畫面4底部圖示（建造/科技/領土或戰鬥/更多），城市佔主；新手只見建造科技領土，砌石後領土位變戰鬥
function toggleTerritory68(){ buildExpandBar(); const bar=document.getElementById("expandBar50");
  if(bar){ bar.classList.toggle("show68"); renderExpandBar(); } }
function refreshMainBar68(){ const bar=document.getElementById("actionBar"); if(!bar||!S) return;
  // v98戰鬥格常駐真入口:面板快掣/語音本來已可入射擊場,底部唔再用砌石門檻收起,領土格同時保留
  if(bar.dataset.v68==="v98") return; bar.dataset.v68="v98";
  bar.innerHTML=`<button class="action" id="mbBuild68"><span>🏗️</span>建造</button>
    <button class="action" id="mbList72"><span>🏘️</span>清單升級</button>
    <button class="action" id="mbTech68"><span>🔬</span>科技</button>
    <button class="action" id="mbTerr68"><span>🗺️</span>領土</button>
    <button class="action" id="mbBattle68"><span>⚔️</span>戰鬥</button>
    <button class="action" id="mbMore68"><span>🗂️</span>總控</button>`;
  bar.querySelector("#mbBuild68").onclick=openBuildSheet;
  bar.querySelector("#mbList72").onclick=openList72;
  bar.querySelector("#mbTech68").onclick=()=>openTechSheet();
  bar.querySelector("#mbBattle68").onclick=()=>openBattlePrep112();
  bar.querySelector("#mbTerr68").onclick=toggleTerritory68;
  bar.querySelector("#mbMore68").onclick=openMaster74; } // v74 總控收藏所有嘢，主畫面保持乾淨
function primaryAction164(){ // v164主畫面單一步：優先序寫死，一粒大掣執行
  if(S.research&&Date.now()>=S.research.doneAt) return {text:"🔬 下一步：領取研究完成",run:()=>checkResearch()};
  const q=currentQuest47(); if(q&&q.test()) return {text:`🎁 下一步：領任務「${q.label}」`,run:()=>{claimQuest47();render();}};
  const p=pendingClaims73(); if(p.n>0) return {text:`🎁 下一步：一鍵領取（${p.n}）`,run:()=>collectAll47()};
  if(S.wallPct>=100&&Date.now()>=(S.tideNextAt||0)&&Date.now()>=(S.tideCooldownUntil||0)&&hasTech("masonry"))
    return {text:"🐺 下一步：獸潮待命迎戰",run:()=>startTide(false)};
  const ov=overflow162(); if(ov.length) return {text:"📦 下一步：爆倉交訂單／一鍵加工",run:()=>openList72()};
  if(S.research) return {text:"👉 下一步："+nextStep50(),run:()=>openTechSheet(S.research.id)};
  return {text:"👉 下一步："+nextStep50(),run:()=>nextTaskGo68()}; }
function nextTaskGo68(){ const t=nextStep50();
  if(/研究|科技/.test(t)) return openTechSheet();
  if(/探索|擴土|佔領|領土/.test(t)) return toggleTerritory68();
  if(/獸潮|守城|城牆/.test(t)) return hasTech("masonry")?openBattlePrep112():openBuildSheet();
  if(/招募|工人|人口/.test(t)){ closeAllSheets50(); panel.classList.add("open"); render();
    const el=panel.querySelector("#coreWorkers"); if(el) panel.scrollTop=Math.max(0,el.offsetTop-70); return; }
  if(/領|獎勵/.test(t)){ collectAll47(); return; }
  return openBuildSheet(); }
function refreshTaskRes68(){ if(!S) return; refreshMainBar68();
  let tb=document.getElementById("nextTask68");
  if(!tb){ tb=document.createElement("button"); tb.id="nextTask68"; document.body.appendChild(tb); }
  const pa164=primaryAction164(); tb.textContent=pa164.text+" ›"; tb.onclick=()=>{ pa164.run(); refreshTaskRes68(); };
  tb.style.display=(arena||tide||document.getElementById("wildWrap104"))?"none":"";
  let rb=document.getElementById("resBar68");
  if(!rb){ rb=document.createElement("div"); rb.id="resBar68"; document.body.appendChild(rb); }
  rb.innerHTML=`<span>🌾${Math.floor(S.res.food)}</span><span>🪵${Math.floor(S.res.wood)}</span><span>🪙${Math.floor(S.res.gold)}</span>`;
  // v162 三個鬧鐘HUD：最多兩個倒數（研究完成＋獸潮將至）＋爆倉常駐提示，撳入對應面板
  let cd=document.getElementById("cdHud162");
  if(!cd){ cd=document.createElement("div"); cd.id="cdHud162"; document.body.appendChild(cd); }
  const tideMs=(S.tideNextAt||0)-Date.now(), resMs=S.research?S.research.doneAt-Date.now():0;
  cd.innerHTML=`${S.research?`<button id="cdRes162">🔬${techOf(S.research.id).name} ${resMs>0?fmtCd47(resMs):"完成!"}</button>`:""}<button id="cdTide162">🐺獸潮 ${tideMs>0?fmtCd47(tideMs):"待命迎戰"}</button>`;
  const cr=cd.querySelector("#cdRes162"); if(cr) cr.onclick=()=>openTechSheet();
  cd.querySelector("#cdTide162").onclick=()=>hasTech("masonry")?openBattlePrep112():openBuildSheet();
  let ovb=document.getElementById("overflow162");
  if(!ovb){ ovb=document.createElement("button"); ovb.id="overflow162"; ovb.onclick=openList72; document.body.appendChild(ovb); }
  const ov=overflow162(), nearFull=["wood","stone","food","iron"].filter(k=>(S.res[k]||0)>=cap()*0.95);
  if(ov.length||nearFull.length){ ovb.style.display=""; ovb.textContent=`📦 ${ov.length?"爆倉溢出":"就快爆倉"}，撳入交訂單／一鍵加工 ›`; }
  else ovb.style.display="none";
  const mbList=document.getElementById("mbList72");
  if(mbList){ const bn=listBadge169(); mbList.innerHTML=`<span>🏘️</span>清單升級${bn?`<em class="tabBadge169">${bn}</em>`:""}`; }
  refreshClaimBtn73(); } // 主畫面只顯示3樣，其餘入進階
function makeSheetDrag74(el){ if(!el||el.querySelector(".sheet-drag74")) return;
  const h=document.createElement("div"); h.className="sheet-drag74";
  h.innerHTML="<span></span><small>上下拖拉長／拉短 · 雙擊切換</small>";
  h.setAttribute("role","slider"); h.setAttribute("aria-label","拖拉面板高度");
  el.prepend(h);
  const key="aeno_sheet_h_"+el.id;
  const apply=px=>{ const v=Math.max(innerHeight*0.18,Math.min(innerHeight*0.92,px)); // v119還原拖拉:預設1/4屏,玩家拉長到92%拉短到18%
    el.style.height=v+"px"; el.style.maxHeight=v+"px"; return v; };
  try{ const saved=+localStorage.getItem(key); if(saved>0) apply(saved); }catch{}
  let drag=null;
  h.addEventListener("pointerdown",e=>{ drag={y:e.clientY,h:el.getBoundingClientRect().height};
    try{h.setPointerCapture(e.pointerId);}catch{} e.preventDefault(); });
  h.addEventListener("pointermove",e=>{ if(!drag) return;
    apply(drag.h+(drag.y-e.clientY)); }); // 向上拖拉長，向下拖拉短
  const end=()=>{ if(!drag) return; drag=null;
    try{localStorage.setItem(key,Math.round(el.getBoundingClientRect().height));}catch{} };
  h.addEventListener("pointerup",end); h.addEventListener("pointercancel",end);
  h.addEventListener("dblclick",()=>{ const cur=el.getBoundingClientRect().height;
    const v=apply(cur<innerHeight*0.5?innerHeight*0.85:innerHeight*0.25); // v119雙擊短(25%)/長(85%)切換
    try{localStorage.setItem(key,Math.round(v));}catch{} }); }
// ---------- v74 語音指揮助手（Peter例子：語音問「有咩建築幾多級」，對話即時彈出，唔使搵） ----------
// 輕量方案評估：唔內置大模型（whisper/Vosk細模型都要幾十MB下載+耗電，手機網頁唔輕量）。
// 用瀏覽器內置語音識別（webkitSpeechRecognition，零下載；Chrome可能用雲端識別，唔係全離線，
// 唔支援就打字）＋本地中文指令解析（關鍵詞配對，零流量）＋瀏覽器語音合成讀答案。
// 助手有名字（跟星球助手名，預設Lupus），答案即時喺對話框彈出，建築問題同時開清單面板。
let voiceBox74=null;
const assistantName74=()=>document.getElementById("assistantName")?.textContent?.trim()||"Lupus";
function refreshVoiceAssist170(){
  if(!voiceBox74) return;
  const bar=voiceBox74.querySelector("#voiceAssist170"); if(!bar) return;
  const m=assistMode(), o=S?.assistant?.order;
  const bud=o?`${o.mode==="stop"?"已暫停":"預算"+Math.floor(o.spent||0)+"/"+o.budget}`:"未開單（點下面即開）";
  const meta=bar.querySelector("#voiceBudget170"); if(meta) meta.textContent=`助手：${(ASSIST_MODES.find(x=>x[0]===m)||[])[1]||m} · ${bud}`;
  bar.querySelectorAll("[data-amode]").forEach(el=>el.classList.toggle("on",el.dataset.amode===m));
}
function voiceSay74(text,speak=true){ if(!voiceBox74) buildVoice74();
  voiceBox74.querySelector("#voiceWho74").textContent="🐺 "+assistantName74();
  voiceBox74.querySelector("#voiceText74").innerHTML=text;
  refreshVoiceAssist170();
  voiceBox74.classList.add("open");
  const dlg=document.getElementById("assistantDialog");
  if(dlg) dlg.textContent=text.replace(/<[^>]+>/g," ").slice(0,90);
  if(speak){ try{ speechSynthesis.cancel();
    const u=new SpeechSynthesisUtterance(text.replace(/<[^>]+>/g," ").replace(/\s+/g," ").slice(0,140));
    u.lang="zh-HK"; u.rate=1.05; speechSynthesis.speak(u); }catch{} } }
function buildingAlias74(txt){ const alias={house:["屋","房屋","高樓","住宅"],farm:["農田","田"],lumber:["伐木"],
  quarry:["採石","石場"],ironmine:["鐵礦","礦場"],warehouse:["倉庫"],wall:["城牆","牆"],lab:["研究所","研究"],
  market:["市集","市場"],factory:["工廠"],barracks:["保安","兵營"],arsenal:["兵工"],watchtower:["瞭望"],sawmill:["鋸木"]};
  for(const b of BUILDINGS){ if(txt.includes(b.name.split("·")[0])) return b;
    if((alias[b.id]||[]).some(a=>txt.includes(a))) return b; } return null; }
// v77 本地FAQ搜尋（助手係關鍵詞+預設答案，唔冒充開源細AI；答唔到就搜FAQ）
const FAQ77=[
 {k:["點玩","點開始","新手"],a:"先起房屋加人口、農田伐木採石派工人，助手會自動派工；跟住「下一步」任務做，唔使一次過學晒。"},
 {k:["擴土","領土","半徑"],a:"撳領地→擴土，半徑+2；半徑內空地全部起得，唔使逐格佔領先起。"},
 {k:["佔領","黑格","黑影"],a:"黑格未佔領、金邊已佔領；撳邊格選邊格，探索後佔領攞獎，唔影響建造。"},
 {k:["金幣","冇錢","賺錢"],a:"起市集收稅、賣爆倉盈餘換金；助手會優先起市集，唔好亂升級燒金。"},
 {k:["獸潮","守城"],a:"獸潮歸獸潮：城牆瞄準射擊加戰吼跟讀；平時去射擊場邊走邊射練功，兩樣唔撈亂。"},
 {k:["離線","唔玩"],a:"離線收益有上限，返嚟一鍵領取；太耐唔玩領地會凍結保護。"},
 {k:["dna","進化","變異"],a:"DNA變異唔只變色，植物動物外形跟基因參數真變，圖鑑睇返歷代。"},
 {k:["語音","助手","講嘢"],a:"撳🎤講或者⌨️打字都得；花資源指令會先問你確認，唔會聽錯就亂使。"}];
function faqSearch77(txt){ let best=null,bs=0;
  for(const f of FAQ77){ const sc=f.k.filter(k=>txt.toLowerCase().includes(k)).length;
    if(sc>bs){bs=sc;best=f;} } return bs?best.a:null; }
let pendingVoice77=null; // 花資源語音指令要確認先執行
function voiceCmd74(raw,viaVoice){ const txt=String(raw||"").trim(); if(!txt) return "";
  if(pendingVoice77&&/^(確認|係|好|執行|ok)/i.test(txt)){ const fn=pendingVoice77; pendingVoice77=null; fn(); return "confirmed"; }
  if(pendingVoice77&&/取消|唔好|算/.test(txt)){ pendingVoice77=null; voiceSay74("好，取消，冇使到資源。",false); return "cancelled"; }
  const needConfirm=(label,fn)=>{ if(!viaVoice){ fn(); return true; }
    pendingVoice77=fn; voiceSay74(`主人，你講「${txt}」，呢個會使資源（${label}）。講「確認」先執行，講「取消」就唔做。`,false); return false; };
  const who=assistantName74();
  const ask=(re)=>re.test(txt);
  // 問建築：即時對話框列已建等級座數＋未起，兼開清單面板，唔使玩家搵
  if(ask(/建築|起咗咩|建咗|幾多級/)&&!ask(/建造|升級|起一|起間|起座/)){
    const built=BUILDINGS.filter(b=>builtCount(b.id)>0||b.id==="house");
    const unbuilt=BUILDINGS.filter(b=>!(builtCount(b.id)>0||b.id==="house"));
    const lines=built.map(b=>`${b.icon}${b.name} ×${b.id==="house"?houseCount():builtCount(b.id)}座（各座${lvList75(b.id)}）`).join("<br>");
    const un=unbuilt.map(b=>b.icon+b.name).join("、")||"全部起晒";
    voiceSay74(`主人，起咗${built.length}類：<br>${lines}<br>未起：${un}。`); // v75 細面板直接答，唔再開大清單遮畫面
    return "buildings"; }
  if(ask(/aeno|阿羅|微諾/i)){ const L=aenoLedgerSummary(); const f=n=>+(+n).toFixed(6);
    const days=L.entries.length?Math.max(1,Math.round((Date.now()-new Date(L.entries[0].at))/86400000)+1):1;
    const avg=L.entries.length?(L.totalIssued/days):0;
    voiceSay74(`主人，講清楚：<b>真AENO而家0</b>，未開錢包未真發行，登入/母鑰/安全成套最後先做。<br>`+
      `模擬發行帳累計${f(L.totalIssued)} AENO，今日已賺${f(L.dayIssued)}/${L.dayCap}，今日仲可賺${f(L.dayRemaining)}。<br>`+
      `現實一日平均：做滿每日最多${L.dayCap} AENO（第${L.era}期，射擊場入碎片路每日上限1，唔係另加10）；你實際平均約${f(avg)}/現實日（計${days}日）。<br>`+
      L.routes.map(r=>`${r.name} ${r.perUnit}/${r.unit}，每日上限${r.cap}，今日${f(r.issued)}`).join("<br>")+
      `<br>總量上限20,000,000，第${L.era}期配額剩${Math.floor(L.eraQuotaRemaining).toLocaleString()}，配額派完先減半，唔係日曆減半。`);
    return "aeno"; }
  if(ask(/資源|幾多錢|金幣|糧|木|石|鐵/)&&ask(/幾多|有咩|睇|查|剩/)){
    voiceSay74(`主人，資源：🌾糧${Math.floor(S.res.food)} 🪵木${Math.floor(S.res.wood)} 🪨石${Math.floor(S.res.stone)} 🔩鐵${Math.floor(S.res.iron)} 🪙金幣${Math.floor(S.res.gold)}，倉容${cap()}。`);
    return "resources"; }
  if(ask(/人口|工人/)){ voiceSay74(`主人，工人${S.workers}人，人口上限${popCap47()}，房屋${houseCount()}幢${houseTierName61()}。升房屋向高樓就加人口。`); return "pop"; }
  if(ask(/下一步|點玩|做咩|瓶頸|卡/)){ const bs=bottlenecks63();
    voiceSay74(`主人，下一步：${nextStep50()}。<br>而家最卡：${bs.map(b=>b.title).join("、")}。`); return "next"; }
  if(ask(/科技/)&&ask(/睇|開|樹|有咩/)){ voiceSay74(`主人，科技樹開咗畀你，唔可以跳級，材料唔夠我會派工人採集。`); openTechSheet(); return "tech"; }
  if(ask(/打獵|狩獵|獵/)){ voiceSay74("好，帶主角去打獵，直接入領地射擊場邊走邊射。"); startArena63(); return "hunt"; }
  if(ask(/城牆|睇外面|外圍|巡城/)){ const br=bridge(),av=br&&br.getAvatar&&br.getAvatar();
    const a=av?Math.atan2(av.position.x,av.position.z):0, R=Math.max(8,S.territory.r-1.5);
    const x=Math.sin(a)*R,z=Math.cos(a)*R;
    if(window.__aenoNav74) window.__aenoNav74.goTo(x,z,{yOff:2.3,faceOut:true,label:"wall"});
    voiceSay74(`好，帶主角行去城牆，企上牆頂面向外面睇外圍。想自己行，郁圓圈搖桿即刻接管。`);
    return "wall"; }
  if(ask(/返中心|返屋企|返去|回家/)){ if(window.__aenoNav74)window.__aenoNav74.goTo(0,7,{label:"home"});
    voiceSay74("好，帶主角返領地中心。"); return "home"; }
  if(ask(/停低|停|唔好行/)){ if(window.__aenoNav74)window.__aenoNav74.cancel();
    voiceSay74("好，主角停低，搖桿交返畀你。"); return "stop"; }
  if(ask(/去|行去|帶我去/)){ const bb=buildingAlias74(txt);
    const pl=bb&&S.placed.find(p=>p.type===bb.id);
    if(pl){ if(window.__aenoNav74)window.__aenoNav74.goTo(pl.x,pl.z+2.6,{label:bb.id});
      voiceSay74(`好，帶主角行去${bb.icon}${bb.name}。`); return "goto"; }
    if(bb){ voiceSay74(`主人，未起${bb.name}，講「起${bb.name}」我就幫你開建造。`); return "goto-none"; } }
  const b=buildingAlias74(txt);
  if(b&&ask(/升級|升/)){ needConfirm("升級"+b.name,()=>{ const ok=manualUpgrade72(b.id);
    voiceSay74(ok?`好，升級咗一座${b.icon}${b.name}，各座${lvList75(b.id)}。`:`主人，${b.name}而家升唔到，睇下缺咩資源先。`); }); return "upgrade"; }
  if(b&&ask(/起|建造|建/)){ voiceSay74(`好，起${b.icon}${b.name}，方框就係一格，拖去想起嗰格再撳確認。`); startPlacing(b.id); return "build"; }
  if(ask(/探索/)){ needConfirm("探索",()=>{ const ok=exploreTile(false); voiceSay74(ok?"好，探索咗一格黑影，資源入咗倉。":"主人，而家探索唔到嗰格，撳一格貼住已探索嘅黑影格再叫我。"); }); return "explore"; }
  if(ask(/佔領|買地/)){ needConfirm("佔領",()=>{ const r=claimTile(); voiceSay74(r?("好，"+r):"主人，而家佔領唔到，撳一格已探索未佔領格再叫我佔領嗰格。"); }); return "claim"; }
  if(ask(/擴土|擴大|領土/)){ needConfirm("擴土",()=>{ expandTerritory(); voiceSay74(`主人，領土半徑而家${S.territory.r}，半徑內空地全部起得。`); }); return "expand"; }
  if(ask(/招募|請人|加人/)){ needConfirm("招募",()=>{ recruitPop47(); voiceSay74(`主人，而家工人${S.workers}人，上限${popCap47()}。`); }); return "recruit"; }
  if(ask(/一鍵領取|領獎|領取/)){ collectAll47(); voiceSay74("好，未領獎勵一鍵領晒啦。"); return "collect"; }
  if(ask(/全自動|自動建造|自動起/)){ setAssistantMode("auto"); voiceSay74("好，已開「🤖 全自動」，每20秒自動起新建築／向高空升級，跟住工作單預算行。"); return "assist-auto"; }
  if(ask(/自動升級|淨升級|只升級/)){ setAssistantMode("upgrade"); voiceSay74("好，已轉「⬆️ 升級」模式，集中向高空升級現有建築。"); return "assist-upgrade"; }
  if(ask(/只收集|淨收集/)){ setAssistantMode("collect"); voiceSay74("好，已轉「🧺 只收集」模式，只收資源唔使材料起嘢。"); return "assist-collect"; }
  if(ask(/停建造|暫停建造|唔好起|停自動/)){ setAssistantMode("stop"); voiceSay74("好，助手已暫停建造同升級，收集照舊，預算保留。"); return "assist-stop"; }
  if(ask(/射擊|射擊場/)){ voiceSay74("好，入領地射擊場，邊走邊射練功，獸潮歸獸潮唔撈亂。"); startArena63(); return "arena"; }
  if(ask(/清單/)){ openList72(); voiceSay74("建築清單開咗，已建未起一頁睇晒，面板可以上下拖拉長拉短。"); return "list"; }
  const faq=faqSearch77(txt); if(faq){ voiceSay74("主人，"+faq); return "faq"; }
  voiceSay74(`主人，我係${who}。你可以咁叫我：「有咩建築幾多級」「資源幾多」「升級市集」「起農田」「探索」「佔領」「擴土」「招募」「一鍵領取」「帶我去打獵」「去城牆睇外面」「去市集」「有幾多AENO」。`);
  return "help"; }
let voiceRec75=null,voiceListening75=false,voiceLangIdx75=0;
const VOICE_LANGS75=["zh-HK","yue-Hant-HK","zh-TW","zh-CN"]; // zh-HK兼容性最好行先；Edge等瀏覽器唔支援某語言碼會報network，自動換語言重試
function setVoiceBtn75(){ const btn=document.getElementById("voiceBtn74"); if(!btn)return;
  btn.textContent=voiceListening75?"🔴 聽緊…講啦（再撳停）":"🎤 講嘢指揮";
  btn.classList.toggle("listening75",voiceListening75); }
function stopVoice75(){ voiceListening75=false; setVoiceBtn75();
  try{ voiceRec75&&voiceRec75.stop(); }catch{} }
let voiceServiceFail77=0;
async function startVoice75(){ const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!voiceBox74) buildVoice74();
  voiceBox74.classList.remove("typing75"); voiceBox74.classList.add("open");
  if(voiceListening75){ stopVoice75(); voiceSay74("好，停低唔聽啦。再撳🎤就講。",false); return; }
  if(!window.isSecureContext){ voiceSay74("主人，語音識別要HTTPS安全網址先用得；撳⌨️打字一樣即時答。",false); return; }
  if(!SR){ voiceSay74("主人，呢部機瀏覽器冇內置語音識別。打字畀我，一樣即時答同指揮。",false);
    voiceBox74.classList.add("typing75"); return; }
  if(voiceServiceFail77&&Date.now()-voiceServiceFail77<600000){ // 唔反覆報網絡，直接打字
    voiceSay74("主人，呢個瀏覽器語音服務用唔到，唔再試啦，打字畀我一樣指揮。用Chrome開先再試語音。",false);
    voiceBox74.classList.add("typing75"); voiceBox74.querySelector("#voiceInput74")?.focus(); return; }
  try{ speechSynthesis.cancel(); }catch{} // 唔好助手把聲自己聽返自己
  const r=new SR(); voiceRec75=r;
  r.lang=VOICE_LANGS75[Math.min(voiceLangIdx75,VOICE_LANGS75.length-1)];
  // v77 processLocally優先：瀏覽器有本地模型就本地識別，唔經雲端唔報network
  try{ if(SR.available){ const av=await Promise.race([SR.available({langs:[r.lang],processLocally:true}),
      new Promise(res=>setTimeout(()=>res("unavailable"),1500))]);
    if(av==="available") r.processLocally=true; } }catch{}
  r.interimResults=true; r.continuous=false; r.maxAlternatives=3;
  let finalText="",heard="",done=false;
  const finish=()=>{ if(done)return; done=true; voiceListening75=false; setVoiceBtn75();
    const t=(finalText||heard).trim(); if(t) voiceCmd74(t,true); };
  r.onstart=()=>{ voiceListening75=true; setVoiceBtn75();
    voiceSay74("主人，我聽緊，講啦：例如「有咩建築幾多級」「升級市集」「帶我去打獵」。",false); };
  r.onresult=e=>{ let interim="";
    for(const res of e.results){ const t=res[0].transcript||"";
      if(res.isFinal) finalText+=t; else interim+=t; }
    heard=(finalText+interim).trim();
    if(heard) voiceBox74.querySelector("#voiceText74").textContent="🎤 你講：「"+heard+"」";
    if(finalText.trim()){ try{r.stop();}catch{} finish(); } };
  r.onerror=e=>{ const err=e.error||"unknown";
    // network唔等於玩家斷網：遊戲玩到即網絡正常，多數係瀏覽器語音服務（Edge常見）
    // 連唔到或唔支援呢個語言碼。自動換語言重試晒先講，唔誤報網絡唔通。
    if((err==="language-not-supported"||err==="service-not-allowed"||err==="network")
        &&voiceLangIdx75<VOICE_LANGS75.length-1){
      voiceLangIdx75++; voiceListening75=false; setVoiceBtn75();
      voiceBox74.querySelector("#voiceText74").textContent=
        "🎤 呢個語言設定唔得，自動換"+VOICE_LANGS75[voiceLangIdx75]+"再聽…";
      setTimeout(startVoice75,250); return; }
    done=true; voiceListening75=false; setVoiceBtn75();
    if(err==="network"||err==="service-not-allowed") voiceServiceFail77=Date.now();
    const online=navigator.onLine!==false;
    const msg={"not-allowed":"瀏覽器未俾咪高峰權限：撳網址列🔒/網站設定→咪高峰→允許，再撳🎤。",
      "service-not-allowed":"呢個瀏覽器語音服務唔俾用（Edge常見），用Chrome開遊戲講嘢，或者撳⌨️打字。",
      "no-speech":"冇聽到聲，近啲咪高峰再撳🎤講一次。",
      "audio-capture":"搵唔到咪高峰，檢查手機咪高峰權限。",
      "network":online
        ?"你網絡冇問題，遊戲都玩到；係呢個瀏覽器嘅語音服務連唔到（Edge常見），唔係聽唔到你把聲。用Chrome開遊戲再撳🎤，或者撳⌨️打字一樣指揮。"
        :"手機而家真係離線，連返網再撳🎤，或者撳⌨️打字。",
      "aborted":"語音停咗，再撳🎤講一次。"}[err]||("語音出錯（"+err+"），再撳🎤或者撳⌨️打字。");
    voiceSay74("主人，"+msg,false); };
  r.onend=()=>{ if(!done&&heard.trim()) finish(); else { voiceListening75=false; setVoiceBtn75(); } };
  try{ r.start(); }catch(err){ voiceListening75=false; setVoiceBtn75();
    voiceSay74("主人，語音開唔到（"+(err&&err.name||err)+"），等一秒再撳🎤，或者撳⌨️打字。",false); } }
function buildVoice74(){ if(voiceBox74) return;
  const btn=document.createElement("button"); btn.id="voiceBtn74"; btn.textContent="🎤 講嘢指揮";
  btn.setAttribute("aria-label","語音指揮助手");
  document.body.appendChild(btn);
  voiceBox74=document.createElement("div"); voiceBox74.id="voiceBox74";
  voiceBox74.innerHTML=`<div class="voice-head74"><b id="voiceWho74">🐺 Lupus</b>
    <span><button id="voiceMic75" aria-label="講嘢">🎤</button>
    <button id="voiceType75" aria-label="打字">⌨️</button>
    <button id="voiceClose74" aria-label="收起">✕</button></span></div>
    <div id="voiceText74">撳🎤直接講，或者撳⌨️打字：例如「全自動」「升級倉庫」「有咩建築幾多級」</div>
    <div id="voiceAssist170"><small id="voiceBudget170">助手模式</small>
      <div class="voice-modes170">${[["auto","🤖全自動"],["build","🏗️建造"],["upgrade","⬆️升級"],["collect","🧺只收集"],["stop","⏸️停建造"]].map(([m,l])=>`<button type="button" data-amode="${m}" class="${assistMode()===m?"on":""}">${l}</button>`).join("")}</div>
    </div>
    <div class="voice-row74"><input id="voiceInput74" placeholder="打字指揮助手…" autocomplete="off">
    <button id="voiceSend74">講</button></div>`;
  document.body.appendChild(voiceBox74);
  voiceBox74.querySelector("#voiceClose74").onclick=()=>{ stopVoice75(); voiceBox74.classList.remove("open","typing75"); };
  voiceBox74.querySelector("#voiceMic75").onclick=startVoice75;
  voiceBox74.querySelector("#voiceType75").onclick=()=>{ voiceBox74.classList.toggle("typing75");
    if(voiceBox74.classList.contains("typing75")) voiceBox74.querySelector("#voiceInput74").focus(); };
  voiceBox74.querySelectorAll("#voiceAssist170 [data-amode]").forEach(el=>el.onclick=()=>{ setAssistantMode(el.dataset.amode); refreshVoiceAssist170(); });
  refreshVoiceAssist170();
  const send=()=>{ const i=voiceBox74.querySelector("#voiceInput74");
    if(i.value.trim()){ voiceCmd74(i.value); i.value=""; } };
  voiceBox74.querySelector("#voiceSend74").onclick=send;
  voiceBox74.querySelector("#voiceInput74").addEventListener("keydown",e=>{ if(e.key==="Enter") send(); });
  btn.onclick=startVoice75; }
// ---------- v74 總控制面板：主畫面乾淨，建築/資源/AENO/科技/任務/領地全部收藏一處交代 ----------
let master74=null;
function renderMaster74(){ if(!master74) return; const L=aenoLedgerSummary(); const f=n=>+(+n).toFixed(6);
  const built=BUILDINGS.filter(b=>builtCount(b.id)>0||b.id==="house");
  const unbuilt=BUILDINGS.filter(b=>!(builtCount(b.id)>0||b.id==="house"));
  const techDone=TECHS.filter(t=>hasTech(t.id)).length;
  const q=currentQuest47(); const d=dailyEnsure57();
  const contracts=(d&&d.contracts)||[];
  master74.querySelector("#masterBody74").innerHTML=`
   <div class="master-sec74"><b>🏘️ 建築</b><span>已建${built.length}類 · 未起${unbuilt.length}類 · 共${S.placed.length}座</span>
     <div>${built.map(b=>`${b.icon}${b.name}×${b.id==="house"?houseCount():builtCount(b.id)}（${lvList75(b.id)}）`).join("　")||"未起"}</div>
     <div class="dim74">未起：${unbuilt.map(b=>b.icon+b.name).join("、")||"全部起晒"}</div>
     <button data-m74="list">🏘️ 清單·手動升級</button><button data-m74="build">🏗️ 起新建築</button></div>
   <div class="master-sec74"><b>📦 資源</b><span>🌾${Math.floor(S.res.food)} 🪵${Math.floor(S.res.wood)} 🪨${Math.floor(S.res.stone)} 🔩${Math.floor(S.res.iron)} 🪙${Math.floor(S.res.gold)} · 倉容${cap()}</span>
     <div>👥工人${S.workers}/${popCap47()} · 🏠房屋${houseCount()}幢${houseTierName61()} · 🧱城牆${Math.round(S.wallPct)}%</div></div>
   <div class="master-sec74"><b>◈ AENO</b><span>真AENO 0（未真發行）· 模擬帳累計${f(L.totalIssued)}/20,000,000 · 今日${f(L.dayIssued)}/${L.dayCap} 剩${f(L.dayRemaining)}</span>
     <div class="dim74">${L.routes.map(r=>`${r.parentRoute?"↳":""}${r.name}${r.perUnit}/${r.unit}上限${r.cap}${r.parentRoute?"（入碎片路，碎片+射擊合計≤"+(L.routes.find(x=>x.route==="fragment")?.cap??2)+"）":""}`).join(" · ")}</div>
     <div class="dim74">總量上限20,000,000 · 配額派完先減半（第1期10M→第2期5M→第3期2.5M…，派唔完剩額排隊尾）· 第${L.era}期配額剩${Math.floor(L.eraQuotaRemaining).toLocaleString()} · 射擊普通${(L.routes.find(x=>x.route==="arena")?.perUnit??0.0015)}/精英${((L.routes.find(x=>x.route==="arena")?.perUnit??0.0015)*10).toFixed(4)}/獸王${((L.routes.find(x=>x.route==="arena")?.perUnit??0.0015)*50).toFixed(4)}（自動走位減半，入碎片路）· 每日總上限${L.dayCap}，唔係11</div></div>
   <div class="master-sec74"><b>🔬 科技</b><span>已研究${techDone}/${TECHS.length}${S.research?" · 研究緊"+(TECHS.find(t=>t.id===S.research.id)?.name||""):""}</span>
     <button data-m74="tech">🔬 科技樹</button></div>
   <div class="master-sec74"><b>🎯 任務</b><span>下一步：${nextStep50()}</span>
     <div>${q?"新手任務："+q.label:"新手任務完成"} · 每日契約${contracts.filter(c=>c.done).length}/${contracts.length} · 未領獎勵${pendingClaims73().n}份${pendingClaims73().items.length?"（"+pendingClaims73().items.join("、")+"）":""}</div>
     <button data-m74="claim">🎁 一鍵領取</button></div>
   <div class="master-sec74"><b>🗺️ 領地</b><span>半徑${S.territory.r} · 已探索${S.territory.explored.length}格 · 已佔領${S.territory.owned.length}格</span>
     <div class="dim74">黑格未佔領、金邊已佔領；撳邊格選邊格，探索/佔領就係嗰格。</div>
     <button data-m74="terr">🗺️ 領土探索佔領擴土</button><button data-m74="arena">🎯 射擊場打獵</button></div>
   <div class="master-sec74"><b>🐺 助手 ${assistantName74()}</b><span>🎤語音/打字指揮 · 圓圈搖桿自己行，兩種並存</span>
     <div class="dim74">試講：「有咩建築幾多級」「有幾多AENO」「帶我去打獵」「去城牆睇外面」「升級市集」</div>
     <button data-m74="voice">🎤 講嘢指揮</button><button data-m74="more">⚙️ 進階設定</button></div>
   <div class="master-sec74"><b>🔑 AI API密鑰</b><span>用你自己嘅AI（Google/OpenAI/DeepSeek/自訂）</span>
     <div class="dim74">遮掩顯示、只存呢部機瀏覽器，唔上傳伺服器、唔入存檔匯出。主畫面右邊亦有「🔑AI API密鑰」掣。</div>
     <button data-m74="byok">🔑 AI API密鑰設定</button></div>`;
  master74.querySelectorAll("[data-m74]").forEach(el=>el.onclick=()=>{ const k=el.dataset.m74;
    master74.classList.remove("open");
    if(k==="list")openList72(); else if(k==="build")openBuildSheet();
    else if(k==="tech")openTechSheet(); else if(k==="claim")collectAll47();
    else if(k==="terr")toggleTerritory68(); else if(k==="arena")openBattlePrep112();
    else if(k==="voice")document.getElementById("voiceBtn74")?.click();
    else if(k==="byok"){ if(window.__aenoOpenByok99)window.__aenoOpenByok99(); } // v99 總控直達密鑰頁
    else { closeAllSheets50(); panel.classList.add("open"); render();
      const m=panel.querySelector("#coreMore68"); if(m)m.hidden=false; } }); }
function openMaster74(){ if(!master74){buildMaster74(); if(window.__aenoSheetSync98)new MutationObserver(window.__aenoSheetSync98).observe(master74,{attributes:true,attributeFilter:["class"]});} renderMaster74(); closeAllSheets50();
  master74.classList.add("open"); master74.scrollTop=0; }
function buildMaster74(){ if(master74) return;
  master74=document.createElement("section"); master74.id="master74";
  master74.innerHTML=`<div class="core-head"><b>🗂️ 總控制 — 全部收藏喺度</b>
    <button id="masterClose74">收起</button></div><div id="masterBody74"></div>
    <div class="build-hint">主畫面保持乾淨：城市＋搖桿＋🎤助手＋🎁領取＋底部5掣。其餘全部喺總控交代，面板可上下拖拉長拉短。</div>`;
  document.body.appendChild(master74);
  master74.querySelector("#masterClose74").onclick=()=>master74.classList.remove("open");
  makeSheetDrag74(master74); }
function closeAllSheets50(){ document.getElementById("battlePrep112")?.remove(); if(panel)panel.classList.remove("open"); if(buildSheet)buildSheet.classList.remove("open"); if(techSheet)techSheet.classList.remove("open"); if(listSheet72)listSheet72.classList.remove("open"); if(master74)master74.classList.remove("open"); document.body.classList.remove("sheet-open"); requestAnimationFrame(()=>dispatchEvent(new Event("resize"))); } // v95 閂面板觸發resize恢復3D全屏
function openTechSheet(focusId){ renderTechSheet(focusId); closeAllSheets50();
  if(techSheet){ techSheet.classList.add("open");
    if(!focusId) techSheet.scrollTop=0;
    else { const el=techSheet.querySelector("#tech-"+focusId);
      if(el) techSheet.scrollTop=Math.max(0,el.offsetTop-64); } } }
function renderTechSheet(focusId){ if(!techSheet) return; checkResearchSilent();
  const era=currentEra();
  techSheet.querySelector("#techEra").innerHTML=`🌍 <b>${era.name}</b> · ${era.age} · ${nextEraHint()}<br><small>⏱時間比：公開基準現實1日=遊戲10年（真流速分段減速追2066、倍率保密）；科技全鏈約52現實日＝約524遊戲年，量子一項30日＝300遊戲年、機器人14日＝140遊戲年，研究越後越長，研究所加速封頂最快全鏈約26日。</small>`+
    (S.research?` · 🔬研究中 ${techOf(S.research.id).name} 剩${researchDurText88(Math.max(0,Math.ceil((S.research.doneAt-Date.now())/1000)))} <button id="techCancel">取消(退半)</button>`:"");
  const cx=techSheet.querySelector("#techCancel"); if(cx) cx.onclick=cancelResearch;
  techSheet.querySelector("#techList").innerHTML=TECHS.map(t=>{
    const done=hasTech(t.id), miss=t.req.filter(r=>!hasTech(r)), doing=S.research&&S.research.id===t.id;
    const afford=canAfford(t.cost), can=!done&&!miss.length&&!S.research&&afford&&!matLack60(t.id);
    const status=done?"✅ 已研究":doing?`⏳ 研究中 剩${researchDurText88(Math.max(0,Math.ceil((S.research.doneAt-Date.now())/1000)))}`
      :miss.length?`🔒 前置：${miss.map(r=>techOf(r).name).join("、")}`
      :S.research?"⏸ 等研究完上一項":matLack60(t.id)?`缺物種材料：${matLack60(t.id)}`:!afford?`資源唔夠 ${costText(t.cost)}`:`研究 ${costText(t.cost)} · ${researchDurText88(researchSecs(t))}`;
    return `<div class="tech-node ${done?"done":miss.length?"locked":""} ${focusId===t.id?"focus":""}" id="tech-${t.id}">
      <span class="tech-ico">${done?t.icon:miss.length?"🔒":t.icon}</span>
      <span class="tech-main"><b>${t.name}</b><small>${t.desc}</small><small>解鎖：${t.unlock}${t.req.length?" · 前置 "+t.req.map(r=>techOf(r).name).join("＋"):""}${matText60(t.id)?" · 物種材料 "+matText60(t.id):""}</small></span>
      <button data-tech="${t.id}" ${can?"":"disabled"}>${done?"完成":doing?"研究中":"研究"}</button>
      <small class="tech-status">${status}</small></div>`; }).join("");
  techSheet.querySelectorAll("[data-tech]").forEach(el=>el.onclick=()=>startResearch(el.dataset.tech));
  /* focus捲動喺openTechSheet入面做，唔用scrollIntoView推郁成頁 */
}
function checkResearchSilent(){ if(S&&S.research&&Date.now()>=S.research.doneAt){ const doneAt=S.research.doneAt; S.tech[S.research.id]=true; S.research=null; if(builtCount("lab")>0) S.focus166Until=doneAt+5*60000; save(); } } // v166離線完成專心由完成時刻計，唔會返嚟先開始刷
function drawMap(){ if(!mapCv) return; const x=mapCv.getContext("2d"); // v67 離線結算喺buildUI之前，助手探索唔可以撞冇canvas
  x.fillStyle="#05070f"; x.fillRect(0,0,120,84);
  const seen=new Set(S.territory.explored||["0,0"]), ownedSet=new Set(S.territory.owned||[]);
  const sel=claimPreview();
  for(let gx=-11;gx<=11;gx++) for(let gz=-11;gz<=11;gz++){ const px=60+gx*5-2.5, py=42+gz*3.5-1.75, k=gx+","+gz;
    x.fillStyle=ownedSet.has(k)?"#35c759":seen.has(k)?"#0a0a12":"#000"; x.fillRect(px,py,5,3.5); // v74 小地圖格同場景格一對一，唔留偏邊空隙
    if(sel&&sel.k===k){ x.strokeStyle="#ffd76a"; x.lineWidth=2; x.strokeRect(px+1,py+1,3,1.5); }
    if(tileSel74&&tileSel74.key===k){ x.strokeStyle="#4dd8ff"; x.lineWidth=1.5; x.strokeRect(px+0.75,py+0.75,3.5,2); } }
  const rr=8+S.territory.r*1.05; x.strokeStyle="#ffd76a"; x.lineWidth=2; x.beginPath(); x.ellipse(60,42,rr,rr*0.7,0,0,7); x.stroke();
  x.font="14px sans-serif"; x.fillText("🏠",52,40); x.fillText("🧱",52,72); x.fillText("👧🏻",64,52);
  x.fillStyle="#fff"; x.font="9px sans-serif"; x.fillText(`城牆${Math.floor(S.wallPct)}%`,40,12); }
function render(){ if(!panel) return;
  const _pronOld=bodyEl?bodyEl.querySelector("#pronInput"):null;
  const _pronVal=_pronOld?_pronOld.value:"", _scrollOld=panel.scrollTop;
  panel.querySelector("#coreEra").textContent=`🌍${currentEra().name} · 工人${S.workers} · 測試分 ${Math.floor(mainState.testPts).toLocaleString()}（非真AENO）`; refreshTaskRes68();
  { const ov=Object.entries(S.overflow||{}).filter(([,v])=>v>=1);
    const tp=testPtsDailySummary();
    resEl.innerHTML=RES.map(([k,n,i])=>`<span>${i}${n} ${Math.floor(S.res[k])}${k!=="gold"?"/"+cap():""}</span>`).join("")
      +`<span>🪵‍⬛木板 ${Math.floor(S.goods?.plank||0)} 🧱石磚 ${Math.floor(S.goods?.brick||0)} 🍞乾糧 ${Math.floor(S.goods?.ration||0)}（加工品，高階升級用）</span>`+`<span>◈今日測試分 ${tp.earned}/${tp.cap}（唔係真AENO）</span>`
      +(isStarving()?`<span style="color:#ff8fa3;font-weight:800">🌾饑荒：產出x0.7，招募/助手收集停</span>`:"")
      +(ov.length?`<button id="resClaimOverflow" style="min-height:44px;padding:6px 12px;border-radius:10px;border:none;background:linear-gradient(92deg,#46e6a0,#ffd76a);color:#10240f;font:800 12px var(--font)">📦領回溢出 ${ov.map(([k,v])=>k+Math.floor(v)).join(" ")}</button>`:"");
    const oc=resEl.querySelector("#resClaimOverflow"); if(oc) oc.onclick=()=>claimOverflow(false); }
  const r=rates();
  // v53 面板主體唔好頻繁重建DOM（掣detach撳唔到）：15秒先重建一次，資源/頂欄照即時更新
  const _rebuild53=!panel.classList.contains("open")||!bodyEl.innerHTML||Date.now()-(window.__aenoBodyRender53||0)>15000;
  if(_rebuild53) window.__aenoBodyRender53=Date.now();
  const ab=panel.querySelector("#coreAssist");
  const _assistSig=[assistMode(),S.assistant.order?Math.floor(S.assistant.order.spent||0)+"/"+S.assistant.order.budget+":"+S.assistant.order.mode:"none",
    Object.keys(S.overflow||{}).join(","),(S.assistant.log||[])[0]||"",S.assistant.report||""].join("|");
  if(ab&&(_rebuild53||ab.dataset.sig55!==_assistSig)){ ab.dataset.sig55=_assistSig; ab.innerHTML=`<div class="assist-head">🐾 <b>動物助手</b> <span>${S.assistant.report||"永遠自動收資源，半自動建造/升級；你唔上線佢照做"}</span></div>
    <div class="assist-order">${S.assistant.order?`📋 工作單 ${S.assistant.order.mode==="stop"?"已暫停（預算保留，唔重置）":S.assistant.order.mode} · 已用${Math.floor(S.assistant.order.spent||0)}/${S.assistant.order.budget} · 到期${new Date(S.assistant.order.expiresAt).toLocaleString()} · 收集今日${S.assistant.collectDay?S.assistant.collectDay.total:0}/240`:"📋 未有工作單：助手照永遠收集；撳模式交工作單先建造/升級（預算900）"}${Object.keys(S.overflow||{}).length?` · ⚠️滿倉溢出 ${Object.entries(S.overflow).map(([k,v])=>k+Math.floor(v)).join(" ")} <button id="coreClaimOverflow">📦領回溢出</button>`:""}${S.migrationNote?` · ${S.migrationNote}`:""}${(S.placedArchive||[]).length?` · 檔案庫建築${S.placedArchive.length}座（保留唔刪）`:""}</div>
    <div class="assist-modes">${ASSIST_MODES.map(([m,l])=>`<button data-amode="${m}" class="${assistMode()===m?"on":""}">${l}</button>`).join("")}</div>
    <div class="assist-log">${(S.assistant.log||[]).slice(0,1).map(x=>`<div>• ${x}</div>`).join("")||"<div>• 助手準備開工</div>"}</div>`;
    ab.querySelectorAll("[data-amode]").forEach(el=>el.onclick=()=>setAssistantMode(el.dataset.amode));
    const co=ab.querySelector("#coreClaimOverflow"); if(co) co.onclick=()=>claimOverflow(false); }
  syncWorkers47(); syncWallSegs47();
  if(_rebuild53){
  const q47=currentQuest47(), nr47=nextReady47();
  const dc47=dualCycle47();
  renderExpandBar();
  bodyEl.innerHTML=`<div class="core-b"><span>🎯 下一步（唯一引導）：${nextStep50()}<small>${expandStatusText()}</small></span></div>`+
   `<div class="core-b adv68"><span>🔁 育成建築雙循環<small>A生產：${dc47.a}（下一步：${dc47.nextA}）</small><small>B擴張：${dc47.b}（下一步：${dc47.nextB}）</small><small>A出資源餵B擴張，B開地/科技解鎖A新建築，兩邊輪住推</small></span></div>`+
   (()=>{try{return bottleneckHtml63()}catch(e){return ""}})()+
   (()=>{try{return dailyHtml57()+achHtml58()}catch(e){return ""}})()+
   `<div class="core-b"><span>🎯 任務：${q47?q47.label+(q47.test()?" ✅可領獎勵 "+costText(q47.reward):"（未完成）"):"全部完成"}<small>⏳ ${nr47?nr47[0]+" 剩"+fmtCd47(nr47[1]-Date.now()):"冇倒數中"} · 人口 ${S.workers}/${popCap47()}（${houseTierName61()}共${houseCount()}幢（${lvList75("house")}），每幢獨立升級房屋向高樓發展：茅屋2人→木屋4→石屋10→樓房20→高樓60→摩天200/幢）</small></span>
    <button id="coreCollect">🎁一鍵領取全部獎勵</button><button id="coreRecruit" ${S.workers>=popCap47()||!canAfford(recruitCost47())?"disabled":""}>${S.workers>=popCap47()?"👷人口滿，升房屋":"👷招募 "+costText(recruitCost47())+lackSuffix(recruitCost47())}</button></div>`+
   `<div class="core-rates adv68">產出/遊戲日（公開基準現實1日=遊戲10年、1分鐘=2.54遊戲日；幾十億年前分段減速追到2066，真倍率保密唔顯示；工人勞動先有產出，冇工人開工建築產出0；糧扣0.20/人/遊戲日，倉容${cap()}跟人口走） 🪵${(r.wood/GAME_DAYS_PER_REAL_MIN).toFixed(1)} 🪨${(r.stone/GAME_DAYS_PER_REAL_MIN).toFixed(1)} 🔩${(r.iron/GAME_DAYS_PER_REAL_MIN).toFixed(1)} 🌾${(r.food/GAME_DAYS_PER_REAL_MIN).toFixed(1)} 🪙${(r.gold/GAME_DAYS_PER_REAL_MIN).toFixed(1)}（即每遊戲年×365）</div>`+
   BUILDINGS.map(b=>{ const c=costOf(b), max=false, un=buildingUnlocked(b), t=techOf(b.tech); // v67 無限升級冇滿級
     if(!un) return `<div class="core-b"><span>🔒${b.name}<small>先研究 ${t.icon}${t.name} 先解鎖</small></span>
     <button data-techgo="${b.tech}">🔬科技樹</button></div>`;
     return `<div class="core-b"><span>${b.icon}${b.name}（各座${lvList75(b.id)}）<small>「${signature166(b.id).flavor}」${signature166(b.id).synergy}${signature166(b.id).now?` · ${signature166(b.id).now}`:""}</small><small>${b.id==="house"?houseTierName61()+"，升級向高樓要人口":b.desc}${JOB_OF58[b.id]?` · 開工${Math.round(laborMul58(b.id)*100)}%`:""}${adjBonus58(b.id)?` · 相鄰${adjBonus58(b.id)>0?"+":""}${Math.round(adjBonus58(b.id)*100)}%`:""} · 已起${b.id==="house"?houseCount()+"座（起始營地"+START_HOUSES+"＋新起"+builtCount("house")+"）":builtCount(b.id)+"座"}</small></span>
     <button data-new="${b.id}">🏗️起一座</button>
     <button data-up="${b.id}" ${max||!canAfford(c)||(!lowestInst75(b.id)&&b.id!=="house")?"disabled":""}>${max?"滿級":(!lowestInst75(b.id)&&b.id!=="house")?"未起":"升級最低座 "+costText(c)+lackSuffix(c)}</button></div>`;}).join("")+
   `<div class="core-b"><span>🔧 修復城牆<small>${hasTech("masonry")?`完整度${Math.floor(S.wallPct)}%（16段血量 ${S.wallSegs.join("/")}，修最弱段）；獸潮將至剩${tideCountdownText()}，牆未滿會被搶資源`:"先研究砌石工程起城牆"}</small></span>
     <button id="coreRepair" ${!hasTech("masonry")||S.wallPct>=100||S.res.stone<40?"disabled":""}>修復 🪨40${S.res.stone<40?"（缺 🪨"+Math.ceil(40-S.res.stone)+"）":""}</button></div>`;
  bodyEl.innerHTML+=`<div class="core-b"><span>🗺️ 領土半徑${S.territory.r}/44（村12→鎮20→城32→大城44） · 已探索${(S.territory.explored||[]).length}格<small>半徑內空地全部起得，唔使逐格探索佔領；畫面黑色格＝未佔領、金邊光格＝已佔領；探索相鄰格攞資源碎片，擴土擴大可建範圍</small></span>
    <button id="coreExplore" ${canAfford({food:30})?"":"disabled"}>🧭探索 🌾30${lackSuffix({food:30})}</button>
    <button id="coreExpand" title="${S.territory.r>=44?"已到上限":!hasTech("masonry")?"先研究砌石工程":"資源唔夠"}" ${S.territory.r>=44||!hasTech("masonry")||!canAfford(expandCost())?"disabled":""}>擴土 ${hasTech("masonry")?costText(expandCost())+lackSuffix(expandCost()):"先研究砌石工程"}</button></div>
   <div class="core-b adv68"><span>◈ AENO發行帳（模擬帳目，唔係真AENO餘額）<small>${(()=>{const L=aenoLedgerSummary();const f=n=>+(+n).toFixed(6);return `總量上限20,000,000 · 配額派完先減半（第1期10M→第2期5M→第3期2.5M，派唔完剩額排隊尾嗰期延長，唔係每4年日曆減半）· 而家第${L.era}期配額剩${Math.floor(L.eraQuotaRemaining).toLocaleString()} · 今日個人已賺${f(L.dayIssued)}/${L.dayCap} 剩${f(L.dayRemaining)} · 累計已發${f(L.totalIssued)}/20,000,000<br>`+L.routes.map(r=>`${r.name}${r.perUnit}/${r.unit} 今日${f(r.issued)}/${r.cap}`).join(" · ")+`<br>最近入帳：`+(L.entries.slice(-3).reverse().map(e=>`${e.routeName}+${f(e.amount)}${e.legacy?"（舊計法）":""}（第${e.era}期，今日${f(e.dayIssued)}/${e.dayCap}剩${f(e.dayRemaining)}）`).join("；")||"未有")+` · 測試分同真AENO分開，真發行/母鑰/登入最後成套`;})()}</small></span></div>
   <div class="core-b"><span>🧬 生態 DNA · 環境會變強 第${S.dna.gen}代 · 點${S.dna.points}/3<small>抽3留1：環境變強，高稀有打贏多獎（金幣/糧，每日上限內，唔派AENO）<br>${dnaThreat163()}<br>${(()=>{const last=S.dna.traits[S.dna.traits.length-1];return last?dnaRecSummary163(last).title+"｜"+dnaRecSummary163(last).combatLine+"｜"+dnaRecSummary163(last).lookLine:"未變異過，儲3點抽3留1";})()}<br>最近5代：${S.dna.traits.slice(-5).map(t=>"第"+t.gen+"代【"+(t.rarity||"普通")+"】"+(t.name||t.trait)).join("；")||"未有"}${S.dna.pending?"<br>⏳有未揀候選，撳掣繼續揀":""}</small></span>
    <button id="coreMutate" ${!S.dna.pending&&S.dna.points<3?"disabled":""}>${S.dna.pending?"繼續揀變異":"抽3留1"+(S.dna.points<3?"（缺 "+(3-S.dna.points)+" 點）":"")}</button></div>
   <div class="core-b"><span>👑 守護獸王 · 認主跟身（唔佔10助手位）<small>${guardianText171()}</small></span><button id="coreFeedCore171" ${S.guardian171&&(S.mutCore171||0)>0?"":"disabled"}>💠餵異變晶核（有${S.mutCore171||0}）</button></div>
   <div class="core-b"><span>🚩 格仔佔領/買地 · 已佔${(S.territory.owned||[]).length}格 · 🧩碎片${S.fragments}<small>${(()=>{const pv=claimPreview();return pv?`預覽揀格 ${pv.k}（${pv.far?"遠格買地":"相鄰佔領"}，要 ${costText(pv.cost)}，只係額外獎勵，半徑內空地唔佔領都起得）`:"冇可佔領格都唔影響建造，半徑內空地起得";})()}</small></span>
    <button id="coreClaimCycle">換一格</button><button id="coreClaim">佔領/買地</button></div>
   <div class="core-b adv68"><span>📈 交易所模擬<small>只金幣買賣資源，手續費5%，每日成交上限跟倉容走，唔兌測試分/AENO</small></span>
    ${["wood","stone","iron","food"].map(k=>`<button data-trade="${k}:1">賣${k}50@${marketPrice(k)}</button><button data-trade="${k}:0">買</button>`).join("")}</div>
   <div class="core-b" id="coreLearnRow"><span>📺🗣️ 廣告歌/發音/聽歌（廣告商入駐）<small>廣告今日${(learnReset(),S.learn.ad)}/10 · 聽歌${S.learn.song||0}/60分鐘 · 打字跟讀${S.learn.pron}/50（唔係真發音評分，真STT留伺服器套）· 碎片兌換${S.learn.fragEx||0}/20（1碎片→5測試分）· 聽音打英文，意思：${WORDS[(S.learn.word||0)%WORDS.length][1]}（答案唔喺屏度）</small>
    <small id="pronFeedback" style="min-height:18px">${S.learn.lastPronFeedback||""}</small></span>
    <button id="coreAd">睇廣告歌</button><button id="coreSong">🎵聽廣告歌</button>
    <button id="coreFragEx" ${S.fragments<1?"disabled":""}>🧩碎片兌換（有${S.fragments}）</button>
    <button id="coreSpeak">🔊聽</button>
    <input id="pronInput" placeholder="聽音打英文" autocomplete="off" style="width:110px;min-height:44px"><button id="corePron">打字跟讀佔位模擬</button></div>
   <div class="core-b" id="coreWorkers"><span>👷 工人分配 ${S.workers-allocIdle(S.workerAlloc,S.workers)}/${S.workers} · 待命${allocIdle(S.workerAlloc,S.workers)}<small>助手自動派工${S.assistant.autoDispatch?"開（待命工人即派去現場）":"關"} · 物種材料 ${Object.entries(MATS60).map(([k,v])=>v[1]+v[0]+Math.floor(S.mats[k]||0)).join(" ")}（研究科技要用，工人採集）<br>工人勞動先有產出；保安${security58().guards}人減傷${Math.round(security58().def*100)}%、兵工${security58().smiths}人增傷${Math.round(security58().atk*100)}%（城市保安唔使自己做）；糧食消耗0.20/人/遊戲日（72/人/遊戲年）</small></span>
    <button id="coreAutoWorkers">自動分配</button><button id="coreDispatch60">${S.assistant.autoDispatch?"⏸️停自動派工":"▶️助手自動派工"}</button></div>
   <div class="core-b worker-jobs">${JOBS.map(([k,n,i])=>`<span class="worker-job">${i}${n} <b>${S.workerAlloc[k]||0}</b>
     <button data-job="${k}:-1" ${!(S.workerAlloc[k]>0)?"disabled":""}>−</button><button data-job="${k}:1" ${allocIdle(S.workerAlloc,S.workers)<=0?"disabled":""}>＋</button></span>`).join("")}</div>
   <div class="core-b"><span>🕳️ 黑洞移民 ${S.blackhole.stage}/4${S.blackhole.stage>=4?" · 已移民·助手+3·產出+15%":""}<small>${(()=>{const n=bhNext();return n?`下一步「${n.name}」：${bhBlocker()||"合資格，要 "+costText(bhCost())}（金幣模擬，唔掂真AENO）`:"黑洞孤島已定居";})()}</small></span>
    <button id="coreBlackhole" ${bhBlocker()&&S.blackhole.stage<4?"disabled":""}>${S.blackhole.stage>=4?"已移民":Date.now()<bhConfirmUntil?"再撳確認":"推進里程碑"}</button></div>
   <div class="core-b" id="coreRobotRow"><span>🤖 機器人派遣 ${Object.keys(S.robots.missions).length}/20星<small>${hasTech("robotics")?"抽領地資源20%作運作成本，帶回約45-80%×星球加成，每日上限400":"先研究機器人科技"}</small></span>
    <button id="coreRobot" ${!hasTech("robotics")?"disabled":""}>派遣下一星</button></div>`;
  const ex=bodyEl.querySelector("#coreExpand"); if(ex) ex.onclick=expandTerritory;
  const xp=bodyEl.querySelector("#coreExplore"); if(xp) xp.onclick=exploreTile;
  const mu=bodyEl.querySelector("#coreMutate"); if(mu) mu.onclick=mutateDNA;
  const fc171=bodyEl.querySelector("#coreFeedCore171"); if(fc171) fc171.onclick=feedMutCore171;
  const rb=bodyEl.querySelector("#coreRobot"); if(rb) rb.onclick=()=>{robotDispatch();};
  bodyEl.querySelectorAll("[data-job]").forEach(el=>el.onclick=()=>{const[k,d]=el.dataset.job.split(":");setWorkerJob(k,+d);});
  const aw=bodyEl.querySelector("#coreAutoWorkers"); if(aw) aw.onclick=autoWorkers;
  const dp60=bodyEl.querySelector("#coreDispatch60"); if(dp60) dp60.onclick=()=>{ S.assistant.autoDispatch=!S.assistant.autoDispatch;
    if(S.assistant.autoDispatch){ if(assistMode()==="stop") S.assistant.mode="auto"; dispatchWorkers60(); }
    save(); render(); toast34(S.assistant.autoDispatch?"🐾 助手自動派工開：工人行去伐木採礦種田建造":"🐾 助手自動派工停：工人分配由你話事"); };
  const bhb=bodyEl.querySelector("#coreBlackhole"); if(bhb) bhb.onclick=blackholeStep;
  const cl=bodyEl.querySelector("#coreClaim"); if(cl) cl.onclick=()=>claimTile();
  const cc=bodyEl.querySelector("#coreClaimCycle"); if(cc) cc.onclick=cycleClaim;
  updateClaimPreview3D();
  bodyEl.querySelectorAll("[data-trade]").forEach(el=>el.onclick=()=>{const[k,sell]=el.dataset.trade.split(":");tradeRes(k,sell==="1");});
  const ad=bodyEl.querySelector("#coreAd"); if(ad) ad.onclick=()=>watchAdSim(ad);
  const sg=bodyEl.querySelector("#coreSong"); if(sg) sg.onclick=()=>listenSongSim(sg);
  const fe=bodyEl.querySelector("#coreFragEx"); if(fe) fe.onclick=exchangeFragment;
  const sp=bodyEl.querySelector("#coreSpeak"); if(sp) sp.onclick=speakWord;
  const pr=bodyEl.querySelector("#corePron"); if(pr) pr.onclick=pronounceCheck;
  // v71 手動掣處理器要喺innerHTML+=之後先綁，否則後加內容洗走onclick，玩家手動升級撳咗冇反應
  bodyEl.querySelectorAll("[data-techgo]").forEach(el=>el.onclick=()=>openTechSheet(el.dataset.techgo));
  bodyEl.querySelectorAll("[data-new]").forEach(el=>el.onclick=()=>startPlacing(el.dataset.new));
  bodyEl.querySelectorAll("[data-up]").forEach(el=>el.onclick=()=>{ const b=BUILDINGS.find(x=>x.id===el.dataset.up), c=costOf(b);
    manualUpgrade72(b.id); }); // v75 只升最低嗰座，唔再成類一齊升
  const col47=bodyEl.querySelector("#coreCollect"); if(col47) col47.onclick=collectAll47;
  bodyEl.querySelectorAll("[data-ach58]").forEach(el=>el.onclick=()=>claimAch58(el.dataset.ach58));
  bodyEl.querySelectorAll("[data-daily57]").forEach(el=>el.onclick=()=>claimDaily57(el.dataset.daily57));
  const ck57=bodyEl.querySelector("#coreCheckin57"); if(ck57) ck57.onclick=claimCheckin57;
  const ar63=bodyEl.querySelector("#coreArena63"); if(ar63) ar63.onclick=()=>openBattlePrep112();
  const ch57=bodyEl.querySelector("#coreChest57"); if(ch57) ch57.onclick=claimChest57;
  bodyEl.querySelectorAll("[data-timed96]").forEach(b=>b.onclick=()=>claimTimed96(b.dataset.timed96));
  const rec47=bodyEl.querySelector("#coreRecruit"); if(rec47) rec47.onclick=recruitPop47;
  const rep=bodyEl.querySelector("#coreRepair");
  if(rep) rep.onclick=()=>{ repairWall47();
    if(S.wallPct>=100) toast34("🧱 城牆100%！獸潮將至，撳「獸潮」上城牆射擊！"); };
  } // end _rebuild53
  const tideBtn=panel.querySelector("#coreTide");
  const cd=Math.ceil((S.tideCooldownUntil-Date.now())/1000);
  tideBtn.disabled=false; // v55 撳落有解釋，唔再灰掣冇反應
  tideBtn.textContent=S.wallPct<100?`🐺 獸潮(牆${Math.floor(S.wallPct)}%，撳睇點開)` :cd>0?`🐺 冷卻${cd}s`:`🐺 提早挑戰${tideDaily53().earlyX2Used?"(x2今日已用)":"x2一次"}(${tideCountdownText()})`;
  if(_pronVal){ const pi=bodyEl.querySelector("#pronInput"); if(pi) pi.value=_pronVal; }
  if(panel.classList.contains("open")&&_scrollOld) panel.scrollTop=_scrollOld;
  drawMap();
}
function addMainTestPts(n,source="misc"){ return addTestPts(n,source); } // 統一經state入口＋每日300總上限，回傳實際入帳
function toast34(m){ uiToast(m,"ok"); } // v55 統一排隊，唔互相冚走

// ---------- 獸潮真射擊：上城牆第三身瞄準 ----------
let tide=null;
// ---------- v171 獸王認主：打大哥20%跟讀降伏，同步主角唔淘汰 ----------
// 普通異變獸唔收（助手上限10）；只有獸潮獸王級先認主，同時一隻跟身，舊嗰隻去城門守護。
function guardianSync171(){ if(!S.guardian171) return null;
  const eraIdx171=Math.max(0,ERAS.indexOf(currentEra()));
  const g171=S.guardian171;
  const bloodStage171=[100,60,30,10].filter(x=>(g171.blood171||0)>=x).length; // 血氣階段0-4
  const lv171=1+eraIdx171*3+(S.dna.gen||0)+Math.min(10,S.tideWins||0)+(g171.mutStage171||0)*2; // 同步時代+DNA+守城+異變階
  const heroAtk171=16*(1+security58().atk);
  const ratio171=Math.min(0.8,0.6+bloodStage171*0.05); // 食血肉增血氣，輸出封頂主角80%永遠低過主角
  return {lv:lv171,era:currentEra().name,atk:Math.max(1,Math.round(heroAtk171*ratio171)),heroAtk:Math.round(heroAtk171),
    def:Math.round(30+lv171*4),bloodStage:bloodStage171,ratio:ratio171}; }
function guardianText171(){ const g=S.guardian171, sy=guardianSync171();
  if(!g) return "未認主：獸潮打獸王到20%血，跟讀獸名成功再打中弱點降伏，可揀認主／擊殺／放走。認主後等級、時代外觀、DNA同步主角，永遠唔淘汰。";
  return `${g.name}（第${g.gen}代·${g.rarity}）同步Lv.${sy.lv} · ${sy.era} · 助戰攻擊${sy.atk}（主角${sy.heroAtk}嘅${Math.round(sy.ratio*100)}%，唔搶輸出）· 防禦${sy.def}<br>🩸血氣${g.blood171||0}（${BLOOD_STORY171[sy.bloodStage]}，食獸血肉增加）· 🧬異變進度${g.mut171||0}/100 第${g.mutStage171||0}階 · 💠異變晶核${S.mutCore171||0}（射擊場精英/獸王掉，餵食加快異變）${S.guardianGate171?` · 城門守護：${S.guardianGate171.name}`:""} · 主動助清獸潮/射擊場，唔佔助手位`; }
const BLOOD_STORY171=["沉睡王血","血氣覺醒：佢聞到獸群就眼發光","沸血：咆哮震到城牆都震","王血奔流：獸群聽到佢叫會停一停","返祖王血：佢記起祖先點統治獸群"];
function guardianFeed171(kind171){ const g=S.guardian171; if(!g) return; // 食血肉增血氣劇情
  const gain171=kind171==="king"?10:kind171==="elite"?3:1;
  const before171=[100,60,30,10].filter(x=>(g.blood171||0)>=x).length;
  g.blood171=(g.blood171||0)+gain171; g.flesh171=(g.flesh171||0)+1;
  g.mut171=Math.min(99,(g.mut171||0)+(kind171==="king"?10:kind171==="elite"?3:1)); // 血肉同時推異變進度
  const after171=[100,60,30,10].filter(x=>g.blood171>=x).length;
  if(after171>before171) toast34(`🩸 ${g.name} 食血肉血氣升階：${BLOOD_STORY171[after171]}（攻擊升到主角${Math.round(guardianSync171().ratio*100)}%）`);
  save(); }
function feedMutCore171(){ const g=S.guardian171; // 特定物品異變晶核：加快異變
  if(!g){ toast34("👑 未認主獸王，晶核留住先；獸潮打獸王到20%跟讀降伏"); return; }
  if(!(S.mutCore171>0)){ toast34("💠 冇異變晶核：射擊場打精英/獸王、獸潮擊殺獸王有機會掉"); return; }
  S.mutCore171--; g.mut171=(g.mut171||0)+25;
  if(g.mut171>=100){ g.mut171-=100; g.mutStage171=(g.mutStage171||0)+1; g.hue=((g.hue||280)+47)%360;
    S.dna.cdUntil=0; // 異變加快：DNA冷卻即清，可以即刻抽下一代
    toast34(`🧬 ${g.name} 異變進階第${g.mutStage171}階！外觀色相變，DNA冷卻清零可即刻抽3留1`); }
  else toast34(`💠 餵異變晶核：異變進度 ${g.mut171}/100，滿100進階加快DNA`);
  save(); render(); }
function tameSim171(a,b){ a=String(a||"").toLowerCase().replace(/[^a-z\u4e00-\u9fff]/g,"");
  b=String(b||"").toLowerCase().replace(/[^a-z\u4e00-\u9fff]/g,"");
  if(!a||!b) return 0; if(a.includes(b)||b.includes(a)) return 1;
  const dp=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){ let prev=dp[0]; dp[0]=i;
    for(let j=1;j<=b.length;j++){ const t=dp[j];
      dp[j]=Math.min(dp[j]+1,dp[j-1]+1,prev+(a[i-1]===b[j-1]?0:1)); prev=t; } }
  return Math.max(0,1-dp[b.length]/Math.max(a.length,b.length)); }
function tamePanel171(html171){ if(!tide) return;
  let el=document.getElementById("tame171");
  if(!el){ el=document.createElement("div"); el.id="tame171";
    el.style.cssText="position:absolute;left:12px;right:12px;bottom:calc(96px + env(safe-area-inset-bottom,0px));z-index:86;background:rgba(20,12,36,.97);color:#fff;border:3px solid #ffd166;border-radius:18px;padding:16px;text-align:center;box-shadow:0 10px 36px rgba(0,0,0,.55)";
    tide.wrap.appendChild(el); }
  el.innerHTML=html171; el.style.display=""; }
function hideTame171(){ const el=document.getElementById("tame171"); if(el) el.style.display="none"; }
const tameBtn171="min-height:56px;padding:12px 16px;border-radius:14px;border:2px solid #ffd166;background:#2a1a4a;color:#fff;font-size:18px;font-weight:900;margin:6px";
function startTame171(b){ if(!tide||tide.tame171) return;
  tide.tame171={stage:"shout",tries:0,beast:b}; b.tame171=true; b.regen=0;
  toast34("👑 獸王瀕死認主階段！跟讀獸名成功，再打中弱點降伏");
  tamePanel171(`<div style="font-size:24px;font-weight:900">👑 獸王·夜魘 瀕死認主</div>
    <div style="font-size:17px;line-height:1.5;margin:8px 0">佢停低望住你。跟讀獸名 <b>夜魘 Nightmare</b>，讀啱弱點會發光，再打中弱點降伏佢。</div>
    <input id="tameInput171" placeholder="打 夜魘 或 Nightmare" autocomplete="off" style="width:min(320px,80vw);min-height:52px;font-size:19px;border-radius:12px;padding:8px 12px;text-align:center">
    <div><button id="tameShout171" style="${tameBtn171}">📣 跟讀降伏</button><button id="tameMic171" style="${tameBtn171}">🎤 語音</button></div>
    <div id="tameMsg171" style="font-size:16px;color:#ffd76a;min-height:24px"></div>`);
  const shout171=txt=>{ if(!tide||!tide.tame171||tide.tame171.stage!=="shout") return;
    const sim=Math.max(tameSim171(txt,"夜魘"),tameSim171(txt,"Nightmare King"),tameSim171(txt,"Nightmare"));
    const msg=document.getElementById("tameMsg171");
    if(sim>=0.4){ tide.tame171.stage="weak"; hideTame171();
      const h=document.getElementById("tideHint149");
      if(h){ h.textContent="🎯 跟讀成功！打中獸王頭部弱點降伏佢"; h.style.color="#ffd76a"; }
      toast34(`📣 跟讀成功（相似度${Math.round(sim*100)}%）！弱點發光，打中頭部降伏`); return; }
    tide.tame171.tries++;
    if(tide.tame171.tries>=2){ // 兩次唔中：狂暴反撲，認主取消，獸王繼續打（之後再打到20%以下唔重觸發今局）
      const bb=tide.tame171.beast; bb.tame171=false; bb.tameDone171=true; tide.tame171=null; hideTame171();
      tide.wall=Math.max(0,tide.wall-5); toast34("👑 跟讀兩次唔中，獸王狂暴反撲城牆-5%，今局唔再認主"); return; }
    if(msg) msg.textContent=`未中（相似度${Math.round(sim*100)}%，40%合格），聽清尾音再試一次`; };
  document.getElementById("tameShout171").onclick=()=>shout171(document.getElementById("tameInput171").value.trim());
  document.getElementById("tameMic171").onclick=()=>{ const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){ toast34("呢部機唔支援語音跟讀，用打字啦"); return; }
    const r=new SR(); r.lang="en-US"; r.onresult=e=>shout171(e.results[0][0].transcript); r.start(); }; }
function tameChoice171(){ if(!tide||!tide.tame171) return; tide.tame171.stage="choice";
  tamePanel171(`<div style="font-size:24px;font-weight:900">👑 獸王降伏！你點揀？</div>
    <div style="font-size:17px;line-height:1.5;margin:8px 0">認主：跟主角同步成長、唔佔助手位、同時一隻跟身${S.guardian171?`（舊守護 ${S.guardian171.name} 去城門守護）`:""}。<br>擊殺：攞擊殺獎勵。放走：開探索線索。</div>
    <button id="tameKeep171" style="${tameBtn171};background:#173d2c;border-color:#46e6a0">👑 認主跟身</button>
    <button id="tameKill171" style="${tameBtn171}">⚔️ 擊殺攞獎</button>
    <button id="tameFree171" style="${tameBtn171}">🕊️ 放走</button>`);
  document.getElementById("tameKeep171").onclick=()=>resolveTame171("keep");
  document.getElementById("tameKill171").onclick=()=>resolveTame171("kill");
  document.getElementById("tameFree171").onclick=()=>resolveTame171("free"); }
function resolveTame171(act171){ if(!tide||!tide.tame171) return;
  const b=tide.tame171.beast, practice171=tide.practice;
  tide.beasts=tide.beasts.filter(x=>x!==b);
  if(b.mesh){ tide.scene146.scene.remove(b.mesh); b.mesh=null; }
  tide.tame171=null; hideTame171();
  if(act171==="keep"){ tide.kills++;
    if(practice171){ toast34("👑 練習認主成功！正式獸潮認主先入檔跟身"); return; }
    if(S.guardian171) S.guardianGate171=S.guardian171; // 舊守護去城門，唔無限疊
    const last171=S.dna.traits[S.dna.traits.length-1];
    S.guardian171={name:(last171&&last171.name?last171.name+"·":"")+"獸王·夜魘",hue:b.hue||280,
      gen:S.dna.gen||0,rarity:last171?(last171.rarity||"獸王"):"獸王",at:Date.now(),blood171:10,mut171:0,mutStage171:0,flesh171:0};
    save(); toast34(`👑 ${S.guardian171.name} 認主！以後跟住你同步成長，唔佔助手位`); }
  else if(act171==="kill"){ tide.kills++;
    if(!practice171){ S.mutCore171=(S.mutCore171||0)+1; save(); }
    const got=practice171?0:tideRewardPts(50);
    toast34(`👑 擊殺獸王！測試分+${got}（每日上限100，真AENO安全套完成先派）`); }
  else { toast34("🕊️ 放走獸王，佢留低新路線線索；下次獸潮可能再遇"); } }

function tideCountdownText(){ const ms=Math.max(0,(S.tideNextAt||0)-Date.now()); const h=Math.floor(ms/3600000),m=Math.floor(ms%3600000/60000); return h>0?`${h}小時${m}分`:`${m}分`; }
// v53 獸潮每日獎勵上限（20小時滾動窗）：測試分100/金300/糧180/DNA6，提早x2每日只一次
function tideDaily53(){ const d=dailyKey53();
  if(!S.tideDaily||S.tideDaily.day!==d) S.tideDaily={day:d,pts:0,gold:0,food:0,dna:0,earlyX2Used:false};
  return S.tideDaily; }
function tideRewardPts(n){ const td=tideDaily53();
  const room=Math.max(0,Math.min(n,100-td.pts));
  const got=addMainTestPts(room,"tide"); td.pts+=Math.floor(got); return Math.floor(got); } // 每日獸潮100＋總上限300雙封頂
let tideDueToast145=false;
function tideDue145(){ return !tide&&Date.now()>=(S.tideNextAt||Infinity)&&S.wallPct>=100; }
function refreshTideDue145(){
  let b=document.getElementById("tideDue145");
  const login=document.getElementById("loginScreen"), hud=document.getElementById("hud");
  const busy=!!document.getElementById("arenaWrap63")||!!document.getElementById("wildWrap104")||!!document.getElementById("battlePrep112")||!!document.getElementById("tideWrap");
  const show=tideDue145()&&login?.classList.contains("hidden")&&hud&&!hud.classList.contains("hidden")&&!busy;
  if(!show){ if(b) b.style.display="none"; if(!tideDue145()) tideDueToast145=false; return; }
  if(!b){ b=document.createElement("button"); b.id="tideDue145"; b.type="button";
    b.textContent="🐺 獸潮已到 · 撳迎戰（唔撳唔會自動入）";
    b.style.cssText="position:fixed;left:50%;top:112px;transform:translateX(-50%);z-index:65;min-height:48px;max-width:92vw;padding:10px 16px;border:2px solid #ffd166;border-radius:999px;background:rgba(90,18,28,.94);color:#fff;font:800 16px var(--font);box-shadow:0 6px 24px rgba(0,0,0,.45)";
    b.onclick=()=>{ b.style.display="none"; startTide(false); };
    document.body.appendChild(b); }
  b.style.display="";
  if(!tideDueToast145){ tideDueToast145=true; toast34("🐺 獸潮周期到，已喺主城待命；撳「迎戰」先上城牆射擊，唔會自動入。"); }
}
function checkTideCycle(){
  // v145 Peter真機：一入遊戲唔可以自動入射擊小遊戲。到期只待命，玩家手撳先開局。
  if(tide||Date.now()<(S.tideNextAt||Infinity)){ refreshTideDue145(); return; }
  if(S.wallPct>=100){ refreshTideDue145(); }
  else { S.tideNextAt=Date.now()+24*3600000; save(); render(); refreshTideDue145();
    toast34(`🐺 獸潮周期到但城牆未滿（${Math.floor(S.wallPct)}%）：跟大綱牆100%先觸發，唔搶資源，24小時後再查`); } }


// v148 小遊戲凍結看門狗:loop exception唔准永久死機,連續錯出大字提示重入/離開
function freezeOverlay148(wrap,label,onExit,onContinue){
  wrap.querySelector(".freeze148")?.remove();
  const el=document.createElement("div"); el.className="freeze148";
  el.style.cssText="position:fixed;inset:0;z-index:99;background:rgba(8,14,30,.88);color:#fff;display:flex;flex-direction:column;gap:16px;align-items:center;justify-content:center;text-align:center;padding:24px";
  el.innerHTML=`<div style="font-size:26px;font-weight:900;line-height:1.4">⚠️ ${label}畫面中斷咗</div><div style="font-size:17px;line-height:1.5">唔使重開成個遊戲，撳下面掣返主城再入，或者試下繼續。</div>`;
  const row=document.createElement("div"); row.style.cssText="display:flex;gap:12px;flex-wrap:wrap;justify-content:center";
  const bExit=document.createElement("button"); bExit.textContent="🏠 返主城重入";
  bExit.style.cssText="min-height:60px;padding:12px 22px;border-radius:16px;border:none;background:linear-gradient(92deg,#46e6a0,#ffd76a);color:#10240f;font-size:19px;font-weight:900";
  bExit.onclick=()=>{ el.remove(); onExit(); };
  const bCont=document.createElement("button"); bCont.textContent="▶️ 繼續玩";
  bCont.style.cssText="min-height:60px;padding:12px 22px;border-radius:16px;border:2px solid #7ef0ff;background:rgba(10,16,34,.9);color:#fff;font-size:19px;font-weight:900";
  bCont.onclick=()=>{ el.remove(); if(onContinue) onContinue(); };
  row.append(bExit,bCont); el.appendChild(row); wrap.appendChild(el);
  return el;
}
function ctxLostGuard148(renderer,wrap,label,isActive,onExit){
  renderer.domElement.addEventListener("webglcontextlost",e=>{ e.preventDefault();
    if(!isActive()) return;
    console.warn("[aeno] "+label+" WebGL context lost");
    freezeOverlay148(wrap,label,onExit,null); });
}

// v146 獸潮真3D場景：城牆前景+起伏荒野+遠山天空+獸群跑近，唔再2D圓圈emoji圖
function buildTideScene146(wrap){
  const soft=isSoftwareGl141(), env=envPreset141("forest");
  const renderer=new THREE.WebGLRenderer({canvas:wrap.querySelector("#tideCv"),antialias:!soft});
  applyRenderer141(renderer,env,soft); renderer.setSize(innerWidth,innerHeight);
  ctxLostGuard148(renderer,wrap,"獸潮",()=>!!tide&&!tide.over,()=>endTide(false,true));
  const scene=new THREE.Scene(); scene.background=new THREE.Color(env.horizon);
  scene.fog=new THREE.FogExp2(env.fog,0.0062);
  const camera=new THREE.PerspectiveCamera(58,innerWidth/innerHeight,0.1,320);
  camera.position.set(0,22,56); camera.lookAt(0,0,-16); // v161獸潮鏡頭再拉遠睇全圖
  const sky=makeSkyDome141(env,new THREE.Vector3(0.96,0.28,0),240); scene.add(sky);
  scene.add(new THREE.HemisphereLight(env.hemiSky,env.hemiGround,1.35));
  const sun=makeSun141(env,new THREE.Vector3(0.96,0.28,0),soft,1024);
  sun.position.set(26,17,10); sun.target.position.set(0,0,-8); scene.add(sun,sun.target);
  const h146=(x,z)=>terrainHeight146("tide",x,z,146146);
  const groundMat=new THREE.MeshStandardMaterial({color:0x5da244,roughness:0.95});
  scene.add(makeUndulatingGround146("tide",groundMat,146146,170,76));
  // 遠山脊群+兩側丘陵
  let seed146=146; const rnd146=()=>{ seed146=(seed146*16807)%2147483647; return seed146/2147483647; };
  for(let i=0;i<9;i++){ const t=i/8, px=-70+t*140+(rnd146()-0.5)*8, pz=-72-Math.abs(t-0.5)*14-rnd146()*8;
    const h=15+rnd146()*10, ridge=makeRidge146(15+rnd146()*9,h,10+rnd146()*5,500+i*23,true);
    ridge.position.set(px,h/2-2.5,pz); ridge.rotation.y=(rnd146()-0.5)*0.7; scene.add(ridge); }
  for(const sd of[-1,1]) for(let i=0;i<5;i++){ const hill=makeRidge146(13+rnd146()*8,5+rnd146()*4,11,700+i*7+sd,false);
    hill.position.set(sd*(30+rnd146()*14),0.6,-34+i*13); scene.add(hill); }
  // 荒野樹叢兩側，中央獸道留空
  const trunkMat=new THREE.MeshStandardMaterial({color:0x6b4a2f,roughness:1});
  const leafMats=[0x2e7d46,0x3f9e4d,0x57c46a].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:1,flatShading:true}));
  for(let i=0;i<42;i++){ const sd=i%2?1:-1, x=sd*(9+rnd146()*24), z=8-rnd146()*52, sc=0.8+rnd146()*1.1;
    const tree=new THREE.Group();
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(0.16*sc,0.26*sc,2.2*sc,7),trunkMat);
    trunk.position.y=1.1*sc; trunk.castShadow=true; tree.add(trunk);
    for(let j=0;j<3;j++){ const puff=new THREE.Mesh(new THREE.IcosahedronGeometry((1.25-j*0.24)*sc,1),leafMats[(i+j)%3]);
      puff.position.set((rnd146()-0.5)*0.8,(2.5+j*0.75)*sc,(rnd146()-0.5)*0.8); puff.castShadow=true; tree.add(puff); }
    tree.position.set(x,h146(x,z)-0.05,z); scene.add(tree); }
  // 城牆前景：牆身+垛口+雙塔，領地邊緣
  const wallMat=new THREE.MeshStandardMaterial({color:0x8d99a6,roughness:0.9,flatShading:true});
  const wallDark=new THREE.MeshStandardMaterial({color:0x5b6470,roughness:0.95,flatShading:true});
  const wall=new THREE.Group();
  const body=new THREE.Mesh(new THREE.BoxGeometry(46,3.4,3.2),wallMat);
  body.position.y=1.7; body.castShadow=true; body.receiveShadow=true; wall.add(body);
  for(let x=-22;x<=22;x+=2.75){ const merlon=new THREE.Mesh(new THREE.BoxGeometry(1.5,1.1,3.4),wallDark);
    merlon.position.set(x,3.95,0); merlon.castShadow=true; wall.add(merlon); }
  for(const sd of[-1,1]){ const tower=new THREE.Mesh(new THREE.CylinderGeometry(2.6,3.1,8.5,10),wallMat);
    tower.position.set(sd*15,4.25,0); tower.castShadow=true; wall.add(tower);
    const roof=new THREE.Mesh(new THREE.ConeGeometry(3.3,2.2,10),new THREE.MeshStandardMaterial({color:0xb33a3a,roughness:0.85,flatShading:true}));
    roof.position.set(sd*15,9.6,0); roof.castShadow=true; wall.add(roof); }
  wall.position.set(0,0,16.5); scene.add(wall);
  // 主角企城牆：先程序雪凛佔位，VRM載入後換入（背向鏡頭望荒野）
  const hero=buildHero78(); hero.rotation.y=Math.PI/2; hero.position.set(0,3.4,16.2); hero.scale.setScalar(1.25);
  hero.traverse(o=>{ if(o.isMesh) o.castShadow=true; }); scene.add(hero);
  if(S.guardian171){ try{ const g171=buildAnimal78("king",S.guardian171.hue,1);
    g171.scale.setScalar(0.85); g171.position.set(2.6,3.4,16.2); g171.rotation.y=Math.PI/2; scene.add(g171); }catch{} } // v171守護獸王企主角旁助戰
  const tideRef={hero,vrmCtl:null};
  createPlayer().then(ctl=>{ if(!tide||tide.scene146!==scene){ ctl?.dispose?.(); return; }
    const vObj=ctl?.object; if(!vObj) return;
    const ring=vObj.getObjectByName("heroGoldRing84"); if(ring) ring.visible=false;
    vObj.rotation.y=Math.PI; vObj.position.set(0,3.4,16.2); scene.add(vObj);
    hero.visible=false; tideRef.vrmCtl=ctl; tideRef.hero=vObj;
  }).catch(()=>{});
  // 塵土粒子
  const pCount=220, pPos=new Float32Array(pCount*3);
  for(let i=0;i<pCount;i++){ pPos[i*3]=(rnd146()-0.5)*52; pPos[i*3+1]=0.4+rnd146()*3.2; pPos[i*3+2]=12-rnd146()*54; }
  const pGeo=new THREE.BufferGeometry(); pGeo.setAttribute("position",new THREE.BufferAttribute(pPos,3));
  const dust=new THREE.Points(pGeo,new THREE.PointsMaterial({color:0xe8d9b0,size:0.22,transparent:true,opacity:0.55}));
  scene.add(dust);
  return {renderer,scene,camera,sky,sun,heroRef:tideRef,dust,h146};
}
function coachTips164(ctx){ const tips=[]; // v164結算返城推薦：打完一定推去改養成
  if(ctx.wallLow||ctx.dead) tips.push({label:"🛡️ 推薦：升城牆／保安所減傷",go:()=>openList72()});
  if(ctx.weakShots) tips.push({label:"🎯 推薦：研究弓箭加傷，多打弱點",go:()=>openTechSheet("bow")});
  const ov=overflow162(); if(ov.length) tips.push({label:"📦 爆倉：交訂單或升倉庫",go:()=>openList72()});
  if(tips.length<3) tips.push({label:"⚒️ 升級兵工廠／市集養下一局",go:()=>openList72()});
  if(tips.length<3) tips.push({label:"🔬 睇科技樹下一步",go:()=>openTechSheet()});
  return tips.slice(0,3); }
function showCoach164(title,sub,tips){ document.getElementById("coach164")?.remove();
  const el=document.createElement("div"); el.id="coach164";
  el.style.cssText="position:fixed;left:12px;right:12px;bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:90;background:rgba(10,16,36,.97);color:#fff;border:2px solid #ffd166;border-radius:16px;padding:14px;text-align:center";
  el.innerHTML=`<b style="font-size:18px">${title}</b><div style="margin:6px 0 10px;font-size:15px">${sub}</div><b>返城建議（撳直達）</b>`+
    tips.map((t,i)=>`<button data-coach164="${i}" style="display:block;width:100%;min-height:50px;margin-top:8px;border-radius:12px;border:${i===0?"2px solid #46e6a0":"1px solid #556"};background:${i===0?"#173d2c":"#1a2548"};color:#fff;font-size:16px;font-weight:800">${t.label}</button>`).join("")+
    `<button id="coachClose164" style="min-height:44px;margin-top:10px;padding:8px 18px;border-radius:12px;font-size:15px">稍後</button>`;
  document.body.appendChild(el);
  el.querySelectorAll("[data-coach164]").forEach(b=>b.onclick=()=>{ el.remove(); tips[+b.dataset.coach164].go(); });
  el.querySelector("#coachClose164").onclick=()=>el.remove(); }
function startTidePractice(){ if(tide) return; startTide(false,true); } // v55 新玩家提早入口：練習唔派獎唔損牆唔食周期
function startTide(auto,practice=false){ if(tide) return; preloadAllBeast28(); // v173獸潮預載
  if(document.getElementById("arenaWrap63")||document.getElementById("wildWrap104")||document.getElementById("battlePrep112")){ toast34("🐺 而家玩緊其他小遊戲，獸潮喺主城待命，返城先迎戰。"); return; }
  if(!practice&&(S.wallPct<100||Date.now()<S.tideCooldownUntil)) return;
  const early=!practice&&Date.now()<(S.tideNextAt||0);
  panel.classList.remove("open"); window.dispatchEvent(new CustomEvent("aeno:expression",{detail:{name:"battle",ms:6000}}));
  const wrap=document.createElement("div"); wrap.id="tideWrap";
  wrap.innerHTML=`<canvas id="tideCv"></canvas>
    <div id="tideHud"><span id="tideInfo"></span><button id="tideQuit">撤退</button></div>
    <div id="tideHint149" style="position:absolute;top:56px;left:50%;transform:translateX(-50%);z-index:82;background:rgba(10,16,36,.78);color:#ffd76a;border:2px solid #ffd166;border-radius:12px;padding:6px 12px;font-size:16px;font-weight:800;white-space:nowrap;pointer-events:none">👆拖畫面瞄準獸身，再撳🔫射擊</div>
    <div id="tideWarcry"></div><button id="tideFire">🔫 射擊</button>`;
  document.body.appendChild(wrap);
  const cv=wrap.querySelector("#tideCv");
  const scene146=buildTideScene146(wrap); // v146真3D場景
  const resize=()=>{ scene146.renderer.setSize(innerWidth,innerHeight);
    scene146.camera.aspect=innerWidth/innerHeight; scene146.camera.updateProjectionMatrix(); };
  addEventListener("resize",resize);
  tide={early,practice,wrap,cv,scene146,beasts:[],shots:[],aim:{x:innerWidth/2,y:innerHeight/3},wall:100,kills:0,
        wave:0,spawned:0,total:practice?6:14+Math.min(10,S.tideWins)*2,t0:Date.now(),last:performance.now(),dmgMul:1,over:false,resize,heat164:0,overheatUntil164:0,shots164:0,weak164:0};
  if(practice) toast34("🐺 練習獸潮：試射擊同戰吼，唔派獎、唔損城牆、唔食72小時周期");
  // 戰吼：跟讀獸名（打字或語音），啱就標記弱點+增傷
  const wc=wrap.querySelector("#tideWarcry");
  const beast=BEASTS[Math.floor(Math.random()*4)];
  wc.innerHTML=`📣 戰吼跟讀：<b>${beast.name} ${beast.en}</b>
    <input id="wcInput" placeholder="打獸名/英文" autocomplete="off"><button id="wcBtn">喊!</button>
    <button id="wcMic">🎤</button>`;
  const sim77=(a,b)=>{ a=String(a||"").toLowerCase().replace(/[^a-z\u4e00-\u9fff]/g,"");
    b=String(b||"").toLowerCase().replace(/[^a-z\u4e00-\u9fff]/g,"");
    if(!a||!b) return 0; if(a.includes(b)||b.includes(a)) return 1;
    const dp=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){ let prev=dp[0]; dp[0]=i;
      for(let j=1;j<=b.length;j++){ const t=dp[j];
        dp[j]=Math.min(dp[j]+1,dp[j-1]+1,prev+(a[i-1]===b[j-1]?0:1)); prev=t; } }
    return Math.max(0,1-dp[b.length]/Math.max(a.length,b.length)); };
  const shout=txt=>{ const sim=Math.max(sim77(txt,beast.name),sim77(txt,beast.en));
    const pct=Math.round(sim*100), ok=sim>=0.4; // 發音相似度40%合格（測試）
    if(ok){ tide.dmgMul=Math.min(1.95,1.5+0.15*traitN("夜眼"));
      wc.innerHTML=`📣 戰吼成功！發音相似度${pct}%（測試，40%合格）弱點標記，傷害+${Math.round((tide.dmgMul-1)*100)}%`; }
    else wc.innerHTML=`📣 戰吼未中，發音相似度${pct}%（測試，40%合格），照打都得`; };
  wc.querySelector("#wcBtn").onclick=()=>shout(wc.querySelector("#wcInput").value.trim());
  wc.querySelector("#wcMic").onclick=()=>{ const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){ toast34("呢部機唔支援語音跟讀，用打字啦"); return; }
    const r=new SR(); r.lang="en-US"; r.onresult=e=>shout(e.results[0][0].transcript); r.start(); };
  const aimAt=e=>{ const p=e.touches?e.touches[0]:e; tide.aim.x=p.clientX; tide.aim.y=p.clientY; };
  cv.addEventListener("pointermove",aimAt); cv.addEventListener("pointerdown",e=>{aimAt(e); fire();});
  wrap.querySelector("#tideFire").addEventListener("pointerdown",e=>{e.preventDefault(); fire();});
  wrap.querySelector("#tideQuit").onclick=()=>endTide(false,true);
  requestAnimationFrame(tideLoop);
}
function fire(){ if(!tide||tide.over) return; const now=Date.now();
  if(now<(tide.overheatUntil164||0)){ const h=document.getElementById("tideHint149"); if(h){h.textContent="🔥槍管過熱!等一等再射";h.style.color="#ff6b4a";} return; }
  if(now-(tide.lastShot||0)<220) return; tide.lastShot=now; tide.shots164++;
  tide.heat164=Math.min(1,(tide.heat164||0)+0.11); // v164約9發過熱，唔可以按住射到完
  if(tide.heat164>=1){ tide.overheatUntil164=now+900; tide.heat164=0; if(navigator.vibrate) navigator.vibrate([30,40,30]); }
  tide.shots.push({x:tide.aim.x,y:tide.aim.y,t:now});
  // 命中判定：準星最近嘅獸，距離內先中；弱點(頭部)增傷
  let best=null,bd=1e9;
  for(const b of tide.beasts){ const d=Math.hypot((b.sx??b.x)-tide.aim.x,(b.sy??b.y)-tide.aim.y); if(d<bd){bd=d;best=b;} }
  if(best&&bd<(best.sr||best.r)+26){ const weak=tide.aim.y<(best.sy??best.y)-(best.sr||best.r)*0.3;
    const dmg171=Math.round((weak?26:16)*tide.dmgMul*(1+security58().atk));
    if(best.king&&tide.tame171&&tide.tame171.stage==="weak"&&weak){ best.flash=now; best.hitAt=now; tide.weak164++;
      const hw171=document.getElementById("tideHint149"); if(hw171){hw171.textContent="👑 弱點降伏成功！揀認主／擊殺／放走";hw171.style.color="#ffd76a";}
      tameChoice171(); return; }
    if(best.king&&!tide.tame171&&!best.tameDone171&&best.hp-dmg171<=best.maxhp*0.2){
      best.hp=Math.max(1,Math.ceil(best.maxhp*0.2)); best.flash=now; best.hitAt=now; startTame171(best); return; } // v171打到20%唔即殺，入認主
    if(best.king&&tide.tame171){ best.hp=Math.max(1,best.hp-Math.min(dmg171,Math.max(0,best.hp-1))); best.flash=now; best.hitAt=now;
      const ht171=document.getElementById("tideHint149"); if(ht171){ht171.textContent=tide.tame171.stage==="shout"?"👑 先跟讀獸名降伏，射擊唔會殺佢":"🎯 打中獸王頭部弱點先降伏到";ht171.style.color="#ffd76a";} return; }
    best.hp-=dmg171; best.flash=now; best.hitAt=now;
    if(weak){ tide.weak164++; const hw=document.getElementById("tideHint149"); if(hw){hw.textContent="🎯弱點命中!傷害大升";hw.style.color="#ff8fa3";} if(navigator.vibrate) navigator.vibrate(22); } const h150=document.getElementById("tideHint149"); if(h150){ h150.textContent="✅打中！繼續拖瞄獸身再射"; h150.style.color="#8dff9a"; }
    if(best.hp<=0){ tide.kills++; guardianFeed171(best.king?"king":"normal"); tide.beasts=tide.beasts.filter(x=>x!==best); if(best.mesh){ tide.scene146.scene.remove(best.mesh); best.mesh=null; }
      if(best.king){ const got=tide.practice?0:tideRewardPts(50); toast34(`👑 擊殺獸王！測試分+${got}（每日上限100，真AENO安全套完成先派）`); } } }
  else { const h149=document.getElementById("tideHint149"); if(h149){ h149.textContent="❌未打中：拖畫面將⊕對準獸身再射"; h149.style.color="#ff9a9a"; } } // v149打唔中有回饋,唔再靜默0擊殺
}
const traitN=n=>S.dna.traits.filter(t=>t.trait===n).length;
function spawnBeast(){ const king=tide.spawned===tide.total-1;
  const t=king?BEASTS[4]:BEASTS[Math.floor(Math.random()*4)];
  const agg=dnaParamsAgg();
  const hpMul=(1+Math.min(10,S.tideWins)*0.15)*(1+Math.min(0.45,0.15*legacyTraitN("厚甲")))
    *(king?1+Math.min(0.6,0.3*legacyTraitN("再生")):1)*agg.hpMul;
  const spdMul=(1+Math.min(0.45,0.15*legacyTraitN("疾風")))*agg.spdMul;
  const dmgMul2=(1+Math.min(0.6,0.2*legacyTraitN("利爪")))*agg.dmgMul;
  const sizeMul=(1+Math.min(0.4,0.2*legacyTraitN("巨體")))*agg.sizeMul;
  const lastRec=S.dna.traits[S.dna.traits.length-1];
  const dnaBeast164=(tide.spawned===0&&S.dna.nextBeast164)?S.dna.nextBeast164:null; // v164下局必見
  if(dnaBeast164){ delete S.dna.nextBeast164; save(); setTimeout(()=>toast34(`🧬 你養大咗佢：第${dnaBeast164.gen}代 ${dnaBeast164.name}（${dnaBeast164.rarity}）嚟咗!`),300); }
  tide.beasts.push({...t,hp:Math.round(t.hp*hpMul),maxhp:Math.round(t.hp*hpMul),
    spd:t.spd*spdMul,dmg:Math.round(t.dmg*dmgMul2),
    regen:(king?Math.min(6,2*legacyTraitN("再生")):0)+(king?agg.regen:Math.floor(agg.regen/2)),
    hue:dnaBeast164?dnaBeast164.hue:(agg.hue+tide.spawned*47)%360, dnaBeast164:!!dnaBeast164,
    mutName:dnaBeast164?dnaBeast164.name:(lastRec&&S.dna.gen>0?lastRec.name:""),
    x:40+Math.random()*(innerWidth-80),y:-30,r:(king?44:30+Math.random()*10)*sizeMul,flash:0,mesh:null,sx:0,sy:-99,sr:30});
  const nb=tide.beasts[tide.beasts.length-1];
  nb.drift156=(Math.random()-0.5)*34; nb.weave156=14+Math.random()*26; nb.weaveSpd156=0.7+Math.random()*0.9;
  try{ nb.mesh=buildAnimal78(king?"king":(tide.spawned%5===4?"elite":"fast"),nb.hue,Math.max(1,tide.wave||1));
    nb.mesh.rotation.y=-Math.PI/2; // 面向城牆跑近
    if(nb.mesh.userData.label) nb.mesh.userData.label.scale.set(1.7,0.37,1);
    nb.mesh.scale.multiplyScalar((king?1.9:1.45)*sizeMul); // v146獸群遠處都要睇得清
    tide.scene146.scene.add(nb.mesh); }catch{ nb.mesh=null; }
  tide.spawned++; }
function tideLoop(now){ if(!tide||tide.over) return;
  tide.raf148=requestAnimationFrame(tideLoop);
  if(tide.frozen148) return;
  try{ tideLoopBody148(now); if(tide) tide.err148=0; } // v150超時結束tide已null唔再掂err148
  catch(e){ if(!tide) return; tide.err148=(tide.err148||0)+1; console.warn("[aeno] tideLoop error",e);
    if(tide.err148>=30&&tide){ tide.frozen148=true;
      freezeOverlay148(tide.wrap,"獸潮",()=>endTide(false,true),()=>{ if(tide){tide.frozen148=false;tide.err148=0;tide.last=performance.now();} }); } } }
function tideLoopBody148(now){ if(!tide) return; const dt=Math.min(0.05,(now-tide.last)/1000); tide.last=now;
  if(Date.now()>=(tide.overheatUntil164||0)&&Date.now()-(tide.lastShot||0)>180) tide.heat164=Math.max(0,(tide.heat164||0)-0.35*dt);
  const W=innerWidth,H=innerHeight, wallY=H*0.78, S146=tide.scene146;
  if(tide.spawned<tide.total && now-(tide.lastSpawn||0)>900 && tide.beasts.length<7){ spawnBeast(); tide.lastSpawn=now; }
  if(now>(tide.swap28At173||0)){ tide.swap28At173=now+1000; // v173獸潮載完換新獸
    for(const b of tide.beasts){ const u=b.mesh?.userData;
      if(u&&!u.ctl83?.arch&&modelReady28("species:"+u.arch173)){
        const ng=buildAnimal78(u.role159,b.hue,Math.max(1,tide.wave||1));
        ng.position.copy(b.mesh.position); ng.rotation.copy(b.mesh.rotation); ng.scale.copy(b.mesh.scale);
        if(ng.userData.label) ng.userData.label.scale.set(1.7,0.37,1);
        S146.scene.remove(b.mesh); u.ctl83?.dispose?.(); b.mesh=ng; S146.scene.add(ng); } } }
  // v171 守護獸王助戰：每2.5秒咬最近非獸王，輸出主角60%唔搶風頭
  if(S.guardian171&&!tide.tame171&&now-(tide.guardAt171||0)>2500){ const tgt171=tide.beasts.filter(b=>!b.king).sort((a,b)=>b.y-a.y)[0];
    if(tgt171){ tide.guardAt171=now; tgt171.hp-=guardianSync171().atk; tgt171.flash=Date.now();
      if(tgt171.hp<=0){ tide.kills++; guardianFeed171("normal"); tide.beasts=tide.beasts.filter(x=>x!==tgt171);
        if(tgt171.mesh){ S146.scene.remove(tgt171.mesh); tgt171.mesh=null; } } } }
  if(S.guardian171&&tide.beasts.length>2&&now-(tide.roarAt171||0)>20000){ tide.roarAt171=now; tide.roarUntil171=now+2000;
    toast34(`👑 ${S.guardian171.name} 王者咆哮！獸群停滯2秒，主動幫你清場`); } // 主動清除小遊戲
  for(const b of [...tide.beasts]){ if(b.tame171) continue; // v171認主階段獸王停低唔攻牆唔回血
    if(now<(tide.roarUntil171||0)&&!b.king) continue; // 咆哮停滯
    if(b.regen) b.hp=Math.min(b.maxhp,b.hp+b.regen*dt); b.y+=b.spd*dt*(H/700);
    b.x+=((b.drift156||0)+Math.sin(now/750*(b.weaveSpd156||1)+b.maxhp)*(b.weave156||18))*dt;
    b.x=Math.max(32,Math.min(W-32,b.x));
    if(b.y>wallY-10){ tide.wall-=b.dmg*(1-security58().def); b.y=wallY-40; b.hp-=999; tide.beasts=tide.beasts.filter(x=>x!==b);
      if(b.mesh){ S146.scene.remove(b.mesh); b.mesh=null; } } }
  // v146真3D：獸由遠山荒野跑近城牆，投影返屏幕座標畀瞄準判定（玩法數值唔改）
  const proj146=new THREE.Vector3();
  for(const b of tide.beasts){ if(!b.mesh) continue;
    const wx=(b.x/W-0.5)*18, wz=10-(Math.max(-30,b.y)/wallY)*34; // v146獸群收窄入直屏畫面
    const wy=S146.h146(wx,wz)+Math.abs(Math.sin(now/150+b.maxhp))*0.14;
    b.mesh.position.set(wx,wy,wz);
    b.mesh.rotation.y=-Math.PI/2+Math.sin(now/700+b.maxhp)*0.08;
    const u=b.mesh.userData;
    if(u.ctl83){ u.ctl83.play("run"); u.ctl83.update(dt); }
    if(u.legs) u.legs.forEach((leg,i)=>{ leg.rotation.x=Math.sin(now/110+i*Math.PI)*0.75; });
    if(u.bar){ u.bar.lookAt(S146.camera.position);
      const k=Math.max(0,b.hp/b.maxhp); u.fg.scale.x=Math.max(0.02,k); u.fg.position.x=-0.72*(1-k); }
    if(u.bodyMat&&Date.now()-b.flash<90) u.bodyMat.emissive?.setHex(0x661111);
    else if(u.bodyMat) u.bodyMat.emissive?.setHex(0x000000);
    proj146.set(wx,wy+1.1,wz).project(S146.camera);
    b.sx=(proj146.x*0.5+0.5)*W; b.sy=(-proj146.y*0.5+0.5)*H;
    b.sr=Math.max(16,900/Math.max(8,S146.camera.position.z-wz))*(b.king?1.5:1);
  }
  // 已死獸清 mesh
  if(S146.sky.material?.uniforms?.uTime) S146.sky.material.uniforms.uTime.value=now*0.001;
  if(S146.dust){ S146.dust.rotation.y=Math.sin(now/9000)*0.04; S146.dust.position.x=Math.sin(now/2600)*0.8; }
  if(S146.heroRef.vrmCtl){ try{ S146.heroRef.vrmCtl.update?.(dt); }catch{} }
  // 射擊拖尾：由城牆主角去準星方向嘅3D光線
  for(const sh of tide.shots){ if(sh.line) continue;
    const from=new THREE.Vector3(0.6,6.2,15.6);
    proj146.set((sh.x/W)*2-1,-(sh.y/H)*2+1,0.5).unproject(S146.camera);
    const dir=proj146.sub(S146.camera.position).normalize();
    const to=S146.camera.position.clone().add(dir.multiplyScalar(46));
    const geo=new THREE.BufferGeometry().setFromPoints([from,to]);
    sh.line=new THREE.Line(geo,new THREE.LineBasicMaterial({color:0xffe9a8,transparent:true,opacity:0.95}));
    S146.scene.add(sh.line); }
  tide.shots=tide.shots.filter(sh=>{ const alive=Date.now()-sh.t<140;
    if(!alive&&sh.line){ S146.scene.remove(sh.line); sh.line.geometry.dispose(); sh.line.material.dispose(); } return alive; });
  S146.renderer.render(S146.scene,S146.camera);
  // 準星 overlay（細，唔遮場景）
  let cross=document.getElementById("tideCross146");
  if(!cross){ cross=document.createElement("div"); cross.id="tideCross146";
    cross.textContent="⊕"; cross.style.cssText="position:fixed;z-index:82;pointer-events:none;color:#ffd76a;font-size:44px;font-weight:900;text-shadow:0 2px 8px #000;transform:translate(-50%,-50%)";
    tide.wrap.appendChild(cross); }
  cross.style.left=tide.aim.x+"px"; cross.style.top=tide.aim.y+"px";
  const secs=Math.floor((Date.now()-tide.t0)/1000);
  tide.wrap.querySelector("#tideInfo").textContent=
    `${tide.practice?"🐺練習 ":""}🧱城牆${Math.max(0,Math.round(tide.wall))}% · 擊殺${tide.kills}/${tide.total} · ${secs}s · 🔥熱度${Math.round((tide.heat164||0)*100)}% · 🎯弱點${tide.weak164||0} · 傷害x${tide.dmgMul.toFixed(2)}${S.dna.traits.length?" · 🧬"+[...new Set(S.dna.traits.map(t=>t.trait))].map(n=>n+"×"+traitN(n)).join(" "):""}`;
  if(tide.wall<=0) return endTide(false);
  if(tide.spawned>=tide.total && tide.beasts.length===0) return endTide(true);
  if(secs>300) return endTide(tide.wall>0); // 3-5分鐘上限
}
function endTide(win,quit){ if(!tide||tide.over) return; tide.over=true;
  const kills=tide.kills, early=tide.early, practice=tide.practice, tideWeak164=tide.weak164||0, tideShots164=tide.shots164||0;
  removeEventListener("resize",tide.resize);
  try{ tide.scene146?.heroRef?.vrmCtl?.dispose?.(); tide.scene146?.renderer?.dispose?.(); tide.scene146?.renderer?.forceContextLoss?.(); }catch{} // v148補forceContextLoss,重複打獸潮唔累積context
  tide.wrap.remove(); tide=null;
  if(practice){ toast34(win?`🐺 練習完成，擊殺${kills}隻！起牆到100%開正式獸潮攞獎`:"🐺 練習結束，唔損牆，隨時再練"); render(); return; }
  S.tideNextAt=Date.now()+(S.tideCycleMs||72*3600000);
  S.wallPct=win?70:35; S.tideCooldownUntil=Date.now()+120000; // 冷卻防刷
  if(win&&!quit){ const td=tideDaily53();
    const mul=(early&&!td.earlyX2Used)?2:1; if(mul===2) td.earlyX2Used=true; // 提早x2每日只一次，唔永遠x2
    S.tideWins++;
    const dnaGot=Math.max(0,Math.min(2*mul,6-td.dna)); td.dna+=dnaGot; S.dna.points+=dnaGot;
    const ptsGot=tideRewardPts((20+kills)*mul);
    const goldGot=Math.max(0,Math.min(Math.round(100*mul*(1+dnaRewardPct163()/100)),300-td.gold)); td.gold+=goldGot; S.res.gold+=goldGot;
    const foodGot=Math.max(0,Math.min(Math.round(60*mul*(1+dnaRewardPct163()/100)),180-td.food)); td.food+=foodGot;
    S.res.food=Math.min(cap(),S.res.food+foodGot);
    toast34(`🏆 守城成功${mul===2?"（提早挑戰x2，今日已用）":early?"（提早挑戰，x2今日已用過）":""}！測試分+${ptsGot} 金幣+${goldGot} 糧+${foodGot} DNA+${dnaGot}（每日上限：分100/金300/糧180/DNA6）`); }
  else toast34(quit?"撤退，城牆受損要修復":"💥 城牆失守，修復再戰");
  save(); render();
  showCoach164(win&&!quit?"🏆 獸潮結算":"🐺 獸潮結算",`擊殺${kills}隻 · 🎯弱點命中${tideWeak164}次`,
    coachTips164({wallLow:!win||quit,dead:!win,weakShots:tideShots164>0&&tideWeak164===0})); }


// ---------- v60 工人畫面真做嘢：行去現場、揮工具、進度條，唔係淨數字 ----------
let workersGroup60=null, workerFigs60=[], workerSig60="";
const JOB_SITE60={wood:["lumber","sawmill"],stone:["quarry"],iron:["ironmine","arsenal"],food:["farm"],
 gold:["market","factory"],build:[],guard:["barracks","watchtower"],smith:["arsenal"]};
const JOB_COLOR60={wood:0x57c46a,stone:0x8d99ae,iron:0xd98a4a,food:0xf2c94c,gold:0xffd76a,build:0xff8fa3,guard:0x4a90d9,smith:0xff8c42};
function jobSite60(job,i){
  if(job==="build"&&placing) return {x:placing.x+2.2,z:placing.z+1.5};
  for(const t of JOB_SITE60[job]||[]){ const pl=S.placed.filter(p=>p.type===t);
    if(pl.length){ const b=pl[i%pl.length]; return {x:b.x+2.1,z:b.z+1.6}; } }
  if(job==="build"&&S.placed.length){ const b=S.placed[S.placed.length-1]; return {x:b.x+2.1,z:b.z+1.6}; }
  const ang={wood:0.6,stone:2.2,iron:3.6,food:5.0,gold:1.4,build:4.4,guard:2.9,smith:5.8}[job]||0;
  const r=Math.min(9.5,(S.territory.r||12)-2.5);
  return {x:Math.cos(ang+i*0.35)*r,z:Math.sin(ang+i*0.35)*r}; }
function workerHome167(job,i,site){
  // v167 採集工人搬貨返最近倉庫；未起倉庫就返中央營火旁
  if(["wood","stone","iron","food","gold"].includes(job)){
    const whs=S.placed.filter(p=>p.type==="warehouse");
    if(whs.length){
      const near=whs.reduce((a,b)=>Math.hypot(a.x-site.x,a.z-site.z)<Math.hypot(b.x-site.x,b.z-site.z)?a:b);
      return {x:near.x+((i%2)?0.7:-0.7),z:near.z+1.35};
    }
    return {x:coreHearthPos167.x-1.2+i*0.65,z:coreHearthPos167.z+1.7};
  }
  return {x:-2+i*0.9,z:5.5+(job.length%3)};
}
function makeWorkerFig60(job){
  const g=new THREE.Group(), col=JOB_COLOR60[job]||0xffffff;
  const ctl83=makeSkinned83("worker",{h:0.45}) // v85 Peter：比例仲大，工人縮到屋高約三分一（建築成組0.5倍屋高約1.3），主角放大突出，建築唔放大; // v83 Bob工人骨骼（idle/walk/work clip）
  if(ctl83){ g.add(ctl83.object);
    const ring=new THREE.Mesh(geo82("wring85",()=>new THREE.RingGeometry(0.2,0.27,20)),
      new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:0.9,side:THREE.DoubleSide,depthWrite:false}));
    ring.rotation.x=-Math.PI/2; ring.position.y=0.05; g.add(ring); // 工種色腳圈，Bob工人本身橙色反光衣
    const carryBox167=bx(g,0.18,0.15,0.16,col,0,0.28,0.18); carryBox167.visible=false; carryBox167.name="carryBox167";
    const j2=JOBS.find(x=>x[0]===job);
    const lab2=labelSprite(`${j2[2]}${j2[1]}`); lab2.name="wLabel82"; lab2.scale.set(1.1,0.28,1);
    lab2.position.y=0.68; lab2.visible=false; g.add(lab2);
    const moodStarve167=labelSprite("😫"); moodStarve167.scale.set(0.32,0.32,1); moodStarve167.position.y=0.92; moodStarve167.visible=false; g.add(moodStarve167);
    const moodFull167=labelSprite("📦"); moodFull167.scale.set(0.32,0.32,1); moodFull167.position.y=0.92; moodFull167.visible=false; g.add(moodFull167);
    ao82(g,0.45,0.45,0.04,0.3); // v85 工人細，陰影同步縮
    const barBg2=bx(g,0.3,0.05,0.04,0x14181f,0,0.56,0);
    const bar2=bx(g,0.28,0.04,0.05,0x46e6a0,0,0.56,0.03);
    const dummy=new THREE.Group();
    g.userData={arm:dummy,legL:dummy,legR:dummy,bar:bar2,barBg:barBg2,barW:0.28,lab:lab2,ctl83,carryBox167,moodStarve167,moodFull167};
    return g; }
  bx(g,0.52,0.72,0.34,col,0,0.78,0); // 身（fallback舊工人）
  const head=new THREE.Mesh(new THREE.SphereGeometry(0.27,14,10),mat(0xffd9b3));
  head.position.y=1.42; head.castShadow=true; g.add(head);
  cone(g,0.34,0.3,col,0,1.72,0,10); // 工帽
  const arm=new THREE.Group(); arm.position.set(0.32,1.05,0); g.add(arm);
  bx(arm,0.16,0.55,0.16,0xffd9b3,0,-0.24,0);
  const tool=bx(arm,0.09,0.62,0.09,0x7a4a2b,0,-0.62,0.18); tool.rotation.x=0.7;
  bx(arm,0.34,0.12,0.12,0xd7dde8,0,-0.88,0.38);
  const legL=bx(g,0.18,0.5,0.2,0x39404d,-0.15,0.25,0), legR=bx(g,0.18,0.5,0.2,0x39404d,0.15,0.25,0);
  const carryBox167=bx(g,0.44,0.36,0.36,col,0,0.88,0.34); carryBox167.visible=false; carryBox167.name="carryBox167";
  const j=JOBS.find(x=>x[0]===job);
  const lab=labelSprite(`${j[2]}${j[1]}`); lab.name="wLabel82"; lab.scale.set(1.7,0.42,1); lab.position.y=2.25; lab.visible=false; g.add(lab);
  const moodStarve167=labelSprite("😫"); moodStarve167.scale.set(0.6,0.6,1); moodStarve167.position.y=2.72; moodStarve167.visible=false; g.add(moodStarve167);
  const moodFull167=labelSprite("📦"); moodFull167.scale.set(0.6,0.6,1); moodFull167.position.y=2.72; moodFull167.visible=false; g.add(moodFull167);
  ao82(g,0.8,0.8,0.04,0.3); g.scale.setScalar(0.28); // v85 fallback工人同步縮到屋高約三分一，名牌預設隱藏唔疊掣
  const barBg=bx(g,0.9,0.11,0.05,0x14181f,0,1.98,0);
  const bar=bx(g,0.86,0.08,0.06,0x46e6a0,-0.0,1.98,0.04);
  g.userData={arm,legL,legR,bar,barBg,barW:0.86,lab,carryBox167,moodStarve167,moodFull167};
  return g; }
function rebuildWorkerVisuals60(force=false){
  const br=bridge(); if(!br||!S) return false;
  const sig=JSON.stringify(S.workerAlloc)+"|"+S.placed.length+"|"+(placing?placing.type:"");
  if(!force&&sig===workerSig60&&workersGroup60) return true;
  workerSig60=sig;
  if(!workersGroup60){ workersGroup60=new THREE.Group(); workersGroup60.name="workers60"; br.scene.add(workersGroup60); }
  while(workersGroup60.children.length){ const o=workersGroup60.children[0]; workersGroup60.remove(o); disposeObj(o); }
  workerFigs60=[];
  for(const [job] of JOBS){ const n=Math.min(4,S.workerAlloc[job]||0); // 每工種最多畫4個，手機唔卡
    for(let i=0;i<n;i++){ const fig=makeWorkerFig60(job);
      const site=jobSite60(job,i), home=workerHome167(job,i,site);
      fig.position.set(home.x,groundY(home.x,home.z),home.z);
      workersGroup60.add(fig);
      workerFigs60.push({fig,job,site,home,phase:(workerFigs60.length*0.37)%1,...fig.userData}); } }
  return true; }
(function workerLoop60(){ requestAnimationFrame(workerLoop60);
  if(document.getElementById("arenaWrap63")||document.getElementById("tideWrap")) return; // v63 全屏戰鬥時停工人動畫省效能
  if(!S||!workerFigs60.length){ if(S) rebuildWorkerVisuals60(); return; }
  const t=performance.now()/1000;
  const dt83=Math.min(0.05,Math.max(0,t-(workerLoop60._t83||t))); workerLoop60._t83=t;
  if(!workerLoop60._lod82||t-workerLoop60._lod82>0.5){ workerLoop60._lod82=t; const br=bridge(),cam=br&&br.camera;
    const sorted=[...workerFigs60].sort((a,b)=>cam?(a.fig.position.distanceTo(cam.position)-b.fig.position.distanceTo(cam.position)):0);
    const starving167=isStarving(), c167=cap();
    sorted.forEach((w,i)=>{
      if(w.lab) w.lab.visible=i<2;
      const full167=!starving167&&["wood","stone","iron","food"].includes(w.job)&&(S.res[w.job]||0)>=c167*0.95;
      if(w.moodStarve167) w.moodStarve167.visible=starving167&&i<3;
      if(w.moodFull167) w.moodFull167.visible=full167&&i<3;
    }); } // v82 LOD：工人名牌只顯示最近2個，v167饑荒/爆倉狀態圖示最多3個唔疊畫面
  const br83=bridge(), av83=br83&&br83.getAvatar?br83.getAvatar():null, cam83=br83&&br83.camera;
  for(const w of workerFigs60){
    const cyc=((t/14)+w.phase)%1; // 14秒一趟：行去現場→做嘢→搬箱返倉庫
    let x,z,working=false,carrying=false,prog=0;
    if(cyc<0.3){ const k=cyc/0.3; x=w.home.x+(w.site.x-w.home.x)*k; z=w.home.z+(w.site.z-w.home.z)*k; }
    else if(cyc<0.75){ x=w.site.x; z=w.site.z; working=true; prog=(cyc-0.3)/0.45; }
    else { const k=(cyc-0.75)/0.25; x=w.site.x+(w.home.x-w.site.x)*k; z=w.site.z+(w.home.z-w.site.z)*k; carrying=true; prog=1; }
    const bob=working?Math.abs(Math.sin(t*7+w.phase*9))*0.06:Math.abs(Math.sin(t*9+w.phase*9))*0.09;
    w.fig.position.set(x,groundY(x,z)+bob,z);
    w.fig.rotation.y=working?Math.atan2(-w.site.x,-w.site.z):carrying?Math.atan2(w.home.x-w.site.x,w.home.z-w.site.z):Math.atan2(w.site.x-w.home.x,w.site.z-w.home.z);
    if(w.carryBox167) w.carryBox167.visible=carrying&&["wood","stone","iron","food","gold"].includes(w.job);
    if(w.ctl83){ w.ctl83.play(working?"work":"walk"); w.ctl83.update(dt83); } // v83 骨骼clip：行路walk、做嘢work鎚擊
    w.arm.rotation.x=working?Math.sin(t*7+w.phase*9)*0.9-0.4:carrying?-0.75:Math.sin(t*9+w.phase*9)*0.35;
    const swing=working?0:Math.sin(t*9+w.phase*9)*0.5;
    w.legL.rotation.x=swing; w.legR.rotation.x=-swing;
    const bw116=w.barW||0.86; w.bar.scale.x=Math.max(0.03,prog); w.bar.position.x=-(bw116/2)*(1-prog); // v116條闊跟各自模型,唔再黑長條
    if(w.barBg){ const show116=working&&prog>0&&prog<1; w.barBg.visible=show116; w.bar.visible=show116; }
    // v83 工人企喺鏡頭同雪凛之間遮主角嗰陣暫時隱藏（走開即刻返嚟），名牌同步收
    let hide83=false;
    if(av83&&cam83){ const vx=av83.position.x-cam83.position.x,vz=av83.position.z-cam83.position.z;
      const wx=w.fig.position.x-cam83.position.x,wz=w.fig.position.z-cam83.position.z,L2=vx*vx+vz*vz||1;
      const tt=(wx*vx+wz*vz)/L2;
      // 前景判定：喺鏡頭同雪凛之間（投影距離闊啲）或者貼近鏡頭又同雪凛同方向
      hide83=(tt>0.1&&tt<0.98&&Math.hypot(wx-vx*tt,wz-vz*tt)<2.4)
        ||(Math.hypot(wx,wz)<Math.sqrt(L2)*0.9&&tt>0.55); }
    w.fig.visible=!hide83;
  } })();

window.__aenoSetGuardian174=g174=>{ if(S.guardian171&&S.guardian171.name!==g174.name) S.guardianGate171=S.guardian171; S.guardian171=g174; save(); }; // v174野外認主橋
// v171 守護獸王主城跟身：跟主角同步行，唔佔助手位
let guardianFig171=null, guardianSig171="";
(function guardianLoop171(){ requestAnimationFrame(guardianLoop171);
  if(!S||document.getElementById("arenaWrap63")||document.getElementById("tideWrap")) return;
  const br171=bridge(); if(!br171||!br171.scene) return;
  const sig171=S.guardian171?S.guardian171.name+"|"+S.guardian171.hue+"|"+S.dna.gen:"";
  if(sig171!==guardianSig171){ guardianSig171=sig171;
    if(guardianFig171){ br171.scene.remove(guardianFig171); disposeObj(guardianFig171); guardianFig171=null; }
    if(S.guardian171){ try{ guardianFig171=buildAnimal78("king",S.guardian171.hue,1);
      guardianFig171.scale.setScalar(0.62); // 跟身細過獸潮獸王，唔遮主角
      const lab171=labelSprite("👑"+S.guardian171.name); lab171.scale.set(1.9,0.42,1); lab171.position.y=2.5; guardianFig171.add(lab171);
      br171.scene.add(guardianFig171); }catch{ guardianFig171=null; } } }
  if(!guardianFig171) return;
  const av171=br171.getAvatar&&br171.getAvatar(); if(!av171) return;
  const t171=performance.now()/1000;
  const f175x=Math.sin(av171.rotation.y), f175z=Math.cos(av171.rotation.y); const tx171=av171.position.x+f175x*2.6, tz171=av171.position.z+f175z*2.6; // v175全部認主單位前排擋，主城獸王行主角前面
  guardianFig171.position.x+=(tx171-guardianFig171.position.x)*0.06;
  guardianFig171.position.z+=(tz171-guardianFig171.position.z)*0.06;
  guardianFig171.position.y=groundY(guardianFig171.position.x,guardianFig171.position.z)+Math.abs(Math.sin(t171*5))*0.05;
  const dx171=tx171-guardianFig171.position.x, dz171=tz171-guardianFig171.position.z;
  guardianFig171.rotation.y=(Math.hypot(dx171,dz171)>0.25?Math.atan2(dx171,dz171):av171.rotation.y)-Math.PI/2;
  const u171=guardianFig171.userData; if(u171.ctl83){ u171.ctl83.play("walk"); u171.ctl83.update(0.016); }
})();

// ---------- v63/v78 領地射擊場：獸潮歸獸潮，冇獸潮時入領地射擊場練功（v78改3D同場景） ----------
// 同獸潮完全分開：獸潮保留原玩法（城牆100%觸發/上牆瞄準/獎勵上限唔郁）；
// 射擊場係領地入面圍住好多動物嘅森林迷宮，主角入去一直走一直射，現代手遊式：
// 左搖桿走位（唔郁就自動走位風箏）、自動瞄準最近動物邊走邊射、4類武器換住打、
// 動物分角色（快獸/坦克/疾風突進/甲獸/獸王）、回合升級三選一、掉落材料每日封頂，v79起射擊場有AENO微諾小數入碎片路。
const WEAPONS63=[
 {id:"assault",name:"突擊",icon:"🔫",dmg:16,rate:170,range:480,spd:760,pellets:1,spread:0.035,pierce:0,splash:0,desc:"平均連射"},
 {id:"shotgun",name:"霰彈",icon:"💥",dmg:10,rate:520,range:300,spd:680,pellets:6,spread:0.34,pierce:0,splash:0,desc:"近身群體"},
 {id:"sniper",name:"狙擊",icon:"🎯",dmg:58,rate:780,range:640,spd:1100,pellets:1,spread:0.004,pierce:2,splash:0,desc:"弱點暴擊穿透"},
 {id:"heavy",name:"重型",icon:"🚀",dmg:34,rate:620,range:460,spd:560,pellets:1,spread:0.02,pierce:0,splash:86,desc:"破甲爆炸"},
];
let arena=null;
function arenaEnsure63(){ if(!S.arena63||typeof S.arena63!=="object") S.arena63={day:"",got:0,kills:0,best:0,plays:0,stage:1,maxStage:1};
  const d=dailyKey53(); if(S.arena63.day!==d){S.arena63.day=d;S.arena63.got=0;}
  for(const k of ["got","kills","best","plays"]) S.arena63[k]=Math.max(0,Math.floor(+S.arena63[k])||0);
  S.arena63.maxStage=Math.max(1,Math.floor(+S.arena63.maxStage)||1);
  S.arena63.stage=Math.max(1,Math.min(S.arena63.maxStage,Math.floor(+S.arena63.stage)||1));
  const b98=window.__aenoMat98; if(b98) S.arena63.got=b98.earnedToday(); // v98 got只做共用池鏡像(城防/遠征/採集/射擊場合計120)
  return S.arena63; }
function arenaStageCfg152(stage){
  const s=Math.max(1,Math.floor(+stage)||1);
  const isBoss=s%3===0;
  const quota=Math.min(55,12+(s-1)*4);
  const eliteQuota=isBoss?Math.min(3,1+Math.floor(s/3)):(s>=2?(s>=5?2:1):1);
  const regularQuota=Math.max(8,quota-eliteQuota-(isBoss?1:0));
  const total=regularQuota+eliteQuota+(isBoss?1:0);
  return {stage:s,isBoss,quota:total,regularQuota,eliteQuota,
    aliveCap:Math.min(18,7+Math.floor(s*1.2)),
    hpScale:+(1+(s-1)*0.16).toFixed(2),
    dmgScale:+(1+(s-1)*0.07).toFixed(2)};
}
// 工作單3瓶頸診斷：入嚟先睇邊度卡，改一張工作單就知下一步（育成決定上限）
function bottlenecks63(){ const out=[], r=rates(), ov=Object.entries(S.overflow||{}).filter(([,v])=>v>=1);
  const add=(score,title,detail)=>out.push({score,title,detail});
  if(ov.length) add(100,"📦 倉庫爆倉",`溢出 ${ov.map(([k,v])=>k+Math.floor(v)).join(" ")} 領唔回——起/升倉庫或者先用資源，唔好俾產出浪費`);
  else if(["wood","stone","iron","food"].some(k=>S.res[k]>=cap()*0.92)) add(78,"📦 倉庫就滿","有資源貼近倉容——升倉庫/房屋向高樓（倉容跟人口走）或者開工用料");
  if(isStarving()) add(98,"🌾 糧食見底饑荒","產出打七折、招募停——派農作工人、起農田，糧耗0.20/人/遊戲日");
  else if(r.food<0) add(84,"🌾 糧食淨消耗",`糧產出扣消耗後 ${(r.food/GAME_DAYS_PER_REAL_MIN).toFixed(1)}/遊戲日——加農作工人或農田先養得起人口`);
  syncWorkers47();
  if(S.workers>=popCap47()) add(82,"👷 人口滿",`工人 ${S.workers}/${popCap47()}——升房屋向高樓（茅屋2人→摩天200人/幢）或者起多幢細屋`);
  const idle=allocIdle(S.workerAlloc,S.workers);
  if(idle>0) add(70,"👷 有工人待命",`待命 ${idle} 人冇開工建築產出0——撳自動分配工人，助手派去現場做嘢`);
  if(S.res.gold<200&&builtCount("market")<1&&builtCount("factory")<1) add(76,"🪙 金幣冇收入",`金幣 ${Math.floor(S.res.gold)} 只跌唔升——研究製陶起市集派稅收工、賣爆倉盈餘，人口稅本身有收入`);
  if(hasTech("masonry")&&S.wallPct<100) add(72,"🧱 城牆未滿",`完整度 ${Math.floor(S.wallPct)}%——修復最弱段到100%先開正式獸潮（獸潮同射擊場分開）`);
  if(!hasTech("masonry")){ const nt=nextExpandTech(); if(nt) add(66,"🔬 科技鏈未通",`下一步研究${techOf(nt).name}${matLack60(nt)?"；"+matLack60(nt):""}——通到砌石工程先擴土起牆`); }
  if(builtCount("arsenal")<1&&hasTech("bronze")) add(60,"⚒️ 未有兵工廠","獸潮增傷同武器鍛造要兵工——起兵工廠派兵工工人");
  const pv=claimPreview(); if(pv) add(58,"🚩 佔領跟主角",`企去格 ${pv.k} 即自動佔領，唔使撳掣`);
  if(!S.assistant.autoDispatch) add(64,"🐾 助手自動派工停咗","工人唔會自己去現場——開返自動派工，助手做事你解瓶頸");
  out.sort((a,b)=>b.score-a.score);
  const fill=[["🎯 下一步",nextStep50()],["📜 每日3契約","正常玩順手完成即自動領，唔使打卡"],
    ["🏹 射擊場練功","冇獸潮時入森林迷宮邊走邊射，練手感攞材料（每日封頂）"]];
  for(const f of fill){ if(out.length>=3) break; if(!out.some(o=>o.title===f[0])) out.push({score:0,title:f[0],detail:f[1]}); }
  return out.slice(0,3); }
function bottleneckHtml63(){ const bs=bottlenecks63();
  return `<div class="core-b"><span>🧭 工作單3瓶頸（先解呢3樣）<small>${bs.map((b,i)=>`${i+1}. ${b.title}：${b.detail}`).join("<br>")}</small></span>
    <button id="coreArena63">🏹射擊場</button></div>`; }
function autoClaimContracts63(){ const d=dailyEnsure57(); let got=[];
  for(const id of d.ids){ const q=DAILY57.find(x=>x.id===id);
    if(q&&!d.claimed[id]&&q.need>0&&dailyProg57(q)>=q.need){ d.claimed[id]=Date.now(); grantRes57(q.reward); got.push(q.label+" "+costText(q.reward)); } }
  if(got.length){ save(); toast34("📜 契約順手完成自動領："+got.join("；")); try{flyReward57("📜 "+got[0])}catch(e){}
    if(panel&&panel.classList.contains("open")) render(); }
  if(!d.chest&&d.ids.length&&d.ids.every(id=>d.claimed[id])) claimChest57(); }
// ---------- v78 射擊場3D化（Peter轉發分析）：唔再emoji 2D，同主遊戲同一3D世界 ----------
// Three.js固定斜50°俯視鏡頭跟主角；3D雪凛造型主角＋3D動物＋跟星球季節地形（冬季雪地結冰河雪松，
// 唔再棕櫚樹）＋3D石牆樹籬＋跑/射/受傷/死亡動畫粒子＋子彈發光拖尾。玩法：左搖桿走位、右閃避、
// 自動瞄準、潮水式敵人（衝刺/遠程吐毒/包圍/回血/甲獸）、三選一30技能可疊加進化、
// 精英/獸王紅圈預警階段變化、章節10分鐘（8–12分鐘範圍）結算評級。獸潮原玩法唔郁，
// v97每日材料封頂120同城防共用上限一致；v79射擊場AENO微諾入碎片路每日上限1.0；舊存檔S.arena63欄位照用只新增。
const ARENA_W63=1200, ARENA_H63=1600, ARENA_SC78=1/26, CHAPTER78=600; // 章節10分鐘
const MAZE63=[ // [x,y,w,h] 迷宮牆（邏輯座標同舊版，畫面改3D石牆樹籬）
 [0,0,1200,36],[0,1564,1200,36],[0,0,36,1600],[1164,0,36,1600],
 [180,240,520,34],[700,240,34,360],[180,240,34,360],[180,566,360,34],
 [500,430,34,330],[500,726,470,34],[936,430,34,330],
 [180,900,420,34],[566,760,34,330],[180,900,34,360],[180,1226,520,34],
 [830,900,34,360],[830,1226,334,34],[360,1060,300,34],[360,1060,34,300],
 [660,1360,340,34],[180,1400,300,34]];
const a3x78=x=>(x-ARENA_W63/2)*ARENA_SC78, a3z78=y=>(y-ARENA_H63/2)*ARENA_SC78;
function arenaSeason78(){ const q=new URLSearchParams(location.search).get("season");
  if(["winter","spring","summer","autumn"].includes(q)) return q;
  if(window.__aenoSeason) return window.__aenoSeason;
  return "winter"; } // 英國星球預設冬季，同主遊戲一致
const ARENA_PAL78={
 winter:{sky:0x6f9fc8,fog:0xc9daec,ground:"#a9bed4",patch:"#93a9c4",river:"#7fb2d9",tree:0x2f6b57,tree2:0x3d7d64,cap:0xd7e3f0,wall:0x71809a,hedge:0x2c5f4a,label:"❄️雪原"} /*v99配色同主場seasons.js統一藍灰雪，唔再一片白*/,
 spring:{sky:0x8fd0f2,fog:0xffe3ec,ground:"#58b368",patch:"#4da35e",river:"#7ec8e8",tree:0x57c46a,tree2:0xf2a7c3,cap:0xffd6e8,wall:0x9a8d7a,hedge:0x2f7a3f,label:"🌸草原"},
 summer:{sky:0x63b8ee,fog:0xffedbe,ground:"#3f9e4d",patch:"#379146",river:"#4db8e8",tree:0x2e7d46,tree2:0x57c46a,cap:0xbdf0a0,wall:0x9a8d7a,hedge:0x256b38,label:"☀️草原"},
 autumn:{sky:0xd9a06b,fog:0xf7d7ae,ground:"#b7793f",patch:"#a66a36",river:"#7ab8d8",tree:0xd98a3a,tree2:0xb85c2e,cap:0xffd9a0,wall:0x8d7a68,hedge:0x7a5a28,label:"🍂原野"}};
// 30技能三選一：武器/防禦/支援/動物助手四類，可疊加，配武器進化
const SKILLS78=[
 {id:"dmg",icon:"🔥",name:"火力強化",cat:"武器",max:5,desc:"傷害+18%",f:a=>a.dmgMul*=1.18},
 {id:"rate",icon:"⚡",name:"急速射擊",cat:"武器",max:5,desc:"射速+15%",f:a=>a.rateMul*=0.87},
 {id:"multi",icon:"🎆",name:"多重彈道",cat:"武器",max:3,desc:"子彈+1發",f:a=>a.extraPellets++},
 {id:"pierce",icon:"➹",name:"穿透彈頭",cat:"武器",max:3,desc:"穿透+1",f:a=>a.pierceBonus++},
 {id:"crit",icon:"💥",name:"弱點暴擊",cat:"武器",max:4,desc:"暴擊率+12%",f:a=>a.critBonus+=0.12},
 {id:"splash",icon:"🧨",name:"爆裂彈藥",cat:"武器",max:3,desc:"爆炸範圍+45",f:a=>a.splashBonus+=45},
 {id:"range",icon:"🔭",name:"遠程瞄準",cat:"武器",max:3,desc:"射程+18%",f:a=>a.rangeMul*=1.18},
 {id:"bspd",icon:"🚀",name:"高速彈丸",cat:"武器",max:3,desc:"彈速+25%",f:a=>a.bulletSpdMul*=1.25},
 {id:"slow",icon:"🧊",name:"寒冰子彈",cat:"武器",max:3,desc:"命中減速動物",f:a=>a.slow=Math.min(0.5,a.slow+0.15)},
 {id:"knock",icon:"🌪️",name:"擊退衝擊",cat:"武器",max:3,desc:"命中擊退動物",f:a=>a.knock+=90},
 {id:"hp",icon:"🛡️",name:"生命上限",cat:"防禦",max:5,desc:"血量上限+30並回復30",f:a=>{a.hero.maxhp+=30;a.hero.hp+=30;}},
 {id:"heal",icon:"❤️",name:"戰地回復",cat:"防禦",max:5,desc:"即時回復50血",f:a=>a.hero.hp=Math.min(a.hero.maxhp,a.hero.hp+50)},
 {id:"armor",icon:"🧥",name:"雪地護甲",cat:"防禦",max:4,desc:"受傷-12%",f:a=>a.defMul*=0.88},
 {id:"regen",icon:"🌿",name:"生命再生",cat:"防禦",max:4,desc:"每秒回復+0.8血",f:a=>a.regen+=0.8},
 {id:"dash",icon:"💨",name:"閃避精通",cat:"防禦",max:3,desc:"閃避冷卻-25%",f:a=>a.dashCdMul*=0.75},
 {id:"shield",icon:"🔷",name:"量子護盾",cat:"防禦",max:1,desc:"解鎖技能掣：護盾回復（E）",f:a=>a.unlockShield=true},
 {id:"thorns",icon:"🌵",name:"反傷荊棘",cat:"防禦",max:3,desc:"被咬反傷攻擊者",f:a=>a.thorns+=8},
 {id:"speed",icon:"👟",name:"疾風步法",cat:"支援",max:4,desc:"移速+11%",f:a=>a.hero.speed*=1.11},
 {id:"magnet",icon:"🧲",name:"磁吸範圍",cat:"支援",max:3,desc:"執材料範圍+70%",f:a=>a.magnetMul*=1.7},
 {id:"xp",icon:"📚",name:"經驗加成",cat:"支援",max:3,desc:"經驗+30%",f:a=>a.xpMul*=1.3},
 {id:"drop",icon:"🎁",name:"掉落加成",cat:"支援",max:3,desc:"材料掉落+35%",f:a=>a.dropMul*=1.35},
 {id:"lifesteal",icon:"🩸",name:"吸血彈頭",cat:"支援",max:3,desc:"擊殺回復2血",f:a=>a.lifesteal+=2},
 {id:"nova",icon:"☄️",name:"新星爆發",cat:"支援",max:1,desc:"解鎖技能掣：範圍新星（Q）",f:a=>a.unlockNova=true},
 {id:"combo",icon:"🔥",name:"連擊獎勵",cat:"支援",max:3,desc:"連擊傷害加成",f:a=>a.comboBonus+=0.02},
 {id:"wolf",icon:"🐺",name:"Lupus助戰",cat:"動物助手",max:3,desc:"助手自動咬最近動物",f:a=>a.petDps+=9},
 {id:"owl",icon:"🦉",name:"貓頭鷹標記",cat:"動物助手",max:3,desc:"標記動物受傷+15%",f:a=>a.markBonus+=0.15},
 {id:"fox",icon:"🦊",name:"狐狸拾取",cat:"動物助手",max:2,desc:"自動執遠處材料",f:a=>a.magnetMul*=2.2},
 {id:"bear",icon:"🐻",name:"熊之咆哮",cat:"動物助手",max:3,desc:"定期震退周圍動物",f:a=>a.roarLv++},
 {id:"deer",icon:"🦌",name:"鹿之祝福",cat:"動物助手",max:3,desc:"移速+6%再生+0.5",f:a=>{a.hero.speed*=1.06;a.regen+=0.5;}},
 {id:"eagle",icon:"🦅",name:"鷹眼弱點",cat:"動物助手",max:3,desc:"暴擊傷害+40%",f:a=>a.critDmgMul*=1.4},
];
function arenaCollide63(o){ o.x=Math.max(o.r,Math.min(ARENA_W63-o.r,o.x)); o.y=Math.max(o.r,Math.min(ARENA_H63-o.r,o.y));
  for(const [x,y,w,h] of MAZE63){ const cx=Math.max(x,Math.min(x+w,o.x)), cy=Math.max(y,Math.min(y+h,o.y));
    const dx=o.x-cx, dy=o.y-cy, d2=dx*dx+dy*dy;
    if(d2<o.r*o.r){ if(d2>0.01){ const d=Math.sqrt(d2); o.x=cx+dx/d*o.r; o.y=cy+dy/d*o.r; }
      else { const l=o.x-x,r2=x+w-o.x,t2=o.y-y,b2=y+h-o.y,m=Math.min(l,r2,t2,b2);
        if(m===l)o.x=x-o.r; else if(m===r2)o.x=x+w+o.r; else if(m===t2)o.y=y-o.r; else o.y=y+h+o.r; } } } }
function arenaLos63(x1,y1,x2,y2){ const steps=Math.max(4,Math.floor(Math.hypot(x2-x1,y2-y1)/26));
  for(let i=1;i<steps;i++){ const x=x1+(x2-x1)*i/steps, y=y1+(y2-y1)*i/steps;
    for(const [rx,ry,rw,rh] of MAZE63) if(x>rx&&x<rx+rw&&y>ry&&y<ry+rh) return false; } return true; }
// v83 獸繞牆：BFS flow-field（由主角格向外擴散距離場，0.5秒更新一次全獸共用），
// 唔再直線頂牆停滯。格40px，牆膨脹22px（獸半徑），8方向鄰格揀距離最細嗰格行。
const FLOW83={cell:40,cols:30,rows:40,dist:null,at:0,hx:-1,hy:-1};
const AUTO_FLOW158={cell:40,cols:30,rows:40,dist:null,at:0,hx:-1,hy:-1};
function arenaGemInfo158(){
  try{
    const d=window.__aenoDefense94?.();
    if(d&&typeof d.socketMul==="number"){
      const socketed=!!d.socketed&&!!d.hasOre;
      return {hasOre:!!d.hasOre,socketed,power:Math.max(0,Math.min(100,+d.orePower||0)),mul:socketed?Math.max(1,+d.socketMul||1):1};
    }
  }catch{}
  return {hasOre:false,socketed:false,power:0,mul:1};
}
function arenaSafeNearHero158(h,distMin=260,distMax=380,preferFront=false){
  for(const rad of [distMin,(distMin+distMax)/2,distMax,220]){
    for(let i=0;i<16;i++){
      const ang=preferFront?((h.face??-Math.PI/2)+(i%2?1:-1)*Math.floor((i+1)/2)*(Math.PI/8)):(i/16)*Math.PI*2;
      const x=Math.max(70,Math.min(ARENA_W63-70,h.x+Math.cos(ang)*rad));
      const y=Math.max(70,Math.min(ARENA_H63-70,h.y+Math.sin(ang)*rad));
      if(MAZE63.some(([rx,ry,rw,rh])=>x>rx-26&&x<rx+rw+26&&y>ry-26&&y<ry+rh+26)) continue;
      if(arenaLos63(x,y,h.x,h.y)) return {x,y,los:true};
    }
  }
  for(const rad of [distMin,distMax,220,420]){
    for(let i=0;i<16;i++){
      const ang=(i/16)*Math.PI*2;
      const x=Math.max(70,Math.min(ARENA_W63-70,h.x+Math.cos(ang)*rad));
      const y=Math.max(70,Math.min(ARENA_H63-70,h.y+Math.sin(ang)*rad));
      if(MAZE63.some(([rx,ry,rw,rh])=>x>rx-26&&x<rx+rw+26&&y>ry-26&&y<ry+rh+26)) continue;
      return {x,y,los:false};
    }
  }
  return null;
}
function arenaFlow83(h,now,cache=FLOW83){
  const {cell,cols,rows}=cache;
  const hcx=Math.max(0,Math.min(cols-1,Math.floor(h.x/cell))),hcy=Math.max(0,Math.min(rows-1,Math.floor(h.y/cell)));
  if(cache.dist&&now-cache.at<500&&hcx===cache.hx&&hcy===cache.hy) return cache.dist;
  const blocked=new Uint8Array(cols*rows);
  for(let gy=0;gy<rows;gy++) for(let gx=0;gx<cols;gx++){
    const cx=gx*cell+cell/2,cy=gy*cell+cell/2;
    for(const [rx,ry,rw,rh] of MAZE63)
      if(cx>rx-22&&cx<rx+rw+22&&cy>ry-22&&cy<ry+rh+22){ blocked[gy*cols+gx]=1; break; } }
  const dist=new Float32Array(cols*rows).fill(Infinity);
  let sx=hcx,sy=hcy;
  if(blocked[sy*cols+sx]){ outer: for(let r=1;r<6;r++)
    for(let dy=-r;dy<=r;dy++) for(let dx=-r;dx<=r;dx++){
      const x=sx+dx,y=sy+dy;
      if(x>=0&&y>=0&&x<cols&&y<rows&&!blocked[y*cols+x]){ sx=x;sy=y;break outer; } } }
  dist[sy*cols+sx]=0; const q=[[sx,sy]];
  for(let qi=0;qi<q.length;qi++){ const [x,y]=q[qi],d0=dist[y*cols+x];
    for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){ if(!dx&&!dy) continue;
      const nx=x+dx,ny=y+dy;
      if(nx<0||ny<0||nx>=cols||ny>=rows||blocked[ny*cols+nx]) continue;
      if(dx&&dy&&(blocked[y*cols+nx]||blocked[ny*cols+x])) continue; // 唔斜穿牆角
      const nd=d0+Math.hypot(dx,dy);
      if(nd<dist[ny*cols+nx]){ dist[ny*cols+nx]=nd; q.push([nx,ny]); } } }
  cache.dist=dist; cache.at=now; cache.hx=hcx; cache.hy=hcy;
  return dist; }
function arenaFlowDir83(a,h,now,cache=FLOW83){ // 回傳繞牆方向{tx,ty}，直線通就null（用返直線）
  if(arenaLos63(a.x,a.y,h.x,h.y)) return null;
  const dist=arenaFlow83(h,now,cache),{cell,cols,rows}=cache;
  const gx=Math.max(0,Math.min(cols-1,Math.floor(a.x/cell))),gy=Math.max(0,Math.min(rows-1,Math.floor(a.y/cell)));
  let best=null,bd=dist[gy*cols+gx];
  for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++){ if(!dx&&!dy) continue;
    const nx=gx+dx,ny=gy+dy;
    if(nx<0||ny<0||nx>=cols||ny>=rows) continue;
    const d=dist[ny*cols+nx];
    if(d<bd){ bd=d; best=[nx*cell+cell/2,ny*cell+cell/2]; } }
  if(!best){ // 自己格係牆膨脹區/死位：向最近有距離嘅鄰格走出嚟
    for(let dy=-2;dy<=2&&!best;dy++) for(let dx=-2;dx<=2;dx++){
      const nx=gx+dx,ny=gy+dy;
      if(nx<0||ny<0||nx>=cols||ny>=rows) continue;
      if(Number.isFinite(dist[ny*cols+nx])) best=[nx*cell+cell/2,ny*cell+cell/2]; } }
  if(!best) return null;
  const dx=best[0]-a.x,dy=best[1]-a.y,L=Math.hypot(dx,dy)||1;
  return {tx:dx/L,ty:dy/L}; }
// ---- 3D造型（程序建模，同主遊戲低多邊形卡通風；唔用emoji、唔入Quaternius GLB）----
const aMat78=(c,extra={})=>new THREE.MeshLambertMaterial({color:c,...extra});
function aBox78(g,w,h,d,c,x=0,y=0,z=0){ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),aMat78(c));
  m.position.set(x,y,z); g.add(m); return m; }
function aSph78(g,r,c,x=0,y=0,z=0,sx=1,sy=1,sz=1){ const m=new THREE.Mesh(new THREE.SphereGeometry(r,14,10),aMat78(c));
  m.position.set(x,y,z); m.scale.set(sx,sy,sz); g.add(m); return m; }
function aCone78(g,r,h,c,x=0,y=0,z=0,seg=8){ const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,seg),aMat78(c));
  m.position.set(x,y,z); g.add(m); return m; }
function aCyl78(g,rt,rb,h,c,x=0,y=0,z=0,seg=10){ const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg),aMat78(c));
  m.position.set(x,y,z); g.add(m); return m; }
function buildHero78(){ const g=new THREE.Group(); // 雪凛造型：白髮雙馬尾、紅裙、量子飾品、槍向+x
  const legL=new THREE.Group(), legR=new THREE.Group(); legL.position.set(0,0.78,0.16); legR.position.set(0,0.78,-0.16);
  for(const leg of [legL,legR]){ aCyl78(leg,0.11,0.09,0.72,0xf2c9a4,0,-0.36,0); aBox78(leg,0.34,0.14,0.2,0x5b3a6e,0.08,-0.74,0); g.add(leg); }
  aCone78(g,0.52,0.62,0xd94f6a,0,1.02,0,12); // 裙
  aCyl78(g,0.3,0.36,0.62,0xfff4f6,0,1.5,0,12); // 上身
  aSph78(g,0.16,0x7ef0ff,0.3,1.62,0); // 量子飾品發光
  const armL=new THREE.Group(), armR=new THREE.Group();
  armL.position.set(0,1.72,0.38); armR.position.set(0,1.72,-0.38);
  aCyl78(armL,0.09,0.08,0.58,0xf2c9a4,0,-0.28,0); aCyl78(armR,0.09,0.08,0.58,0xf2c9a4,0.2,-0.18,0);
  armR.rotation.z=-1.25; g.add(armL,armR);
  const gun=new THREE.Group(); gun.position.set(0.42,1.66,-0.38);
  aBox78(gun,0.72,0.16,0.16,0x3a4256,0.2,0,0); aCyl78(gun,0.05,0.05,0.5,0x22283a,0.72,0.03,0).rotation.z=Math.PI/2;
  aBox78(gun,0.14,0.3,0.13,0x8a5a2b,-0.05,-0.2,0); aSph78(gun,0.09,0xffd76a,0.95,0.03,0); g.add(gun);
  aSph78(g,0.42,0xffe3c8,0,2.18,0); // 頭
  const hair=aSph78(g,0.47,0xf4f7ff,-0.08,2.3,0,1,0.92,1); hair.scale.y=0.95;
  aSph78(g,0.4,0xffe3c8,0.16,2.14,0,0.82,0.9,0.9); // 臉（髮後露面）
  for(const s of [-1,1]){ const tail=aCone78(g,0.2,1.15,0xe8efff,-0.34,1.72,s*0.44,8); tail.rotation.x=s*0.35; tail.rotation.z=0.25;
    aSph78(g,0.13,0xff8fb8,-0.12,2.52,s*0.4); } // 雙馬尾＋髮飾
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(0.62,20),
    new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0.28,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2; shadow.position.y=0.03; g.add(shadow);
  g.userData={legL,legR,armL,armR,gun}; return g; }
function arenaReadHelpers154(){
  try{
    const live=window.__aenoDefense94?.()?.helpers;
    if(Array.isArray(live)&&live.length) return live.slice(0,8);
  }catch{}
  try{
    const raw=JSON.parse(localStorage.getItem("aeno_defense94")||"null");
    if(Array.isArray(raw?.helpers101)) return raw.helpers101.slice(0,8).map(h=>({name:h.name||"幫手",kind:h.kind||"hunter",lv:Math.max(1,Math.floor(+h.lv)||1)}));
  }catch{}
  return [];
}
function arenaSafeHelperPos155(h,idx,total){
  const base={x:h.x,y:h.y,r:h.r||22}; arenaCollide63(base);
  const spread=(idx-(total-1)/2)*0.68;
  const radii=[46,34,62];
  for(const rad of radii){
    for(const off of [0,0.5,-0.5,1.0,-1.0,Math.PI/2,-Math.PI/2,Math.PI]){
      const ang=(h.face??-Math.PI/2)+spread+off;
      const p={x:base.x+Math.cos(ang)*rad,y:base.y+Math.sin(ang)*rad,r:16};
      arenaCollide63(p);
      if(Math.hypot(p.x-base.x,p.y-base.y)<18) continue;
      if(arenaLos63(base.x,base.y,p.x,p.y)) return {x:p.x,y:p.y};
    }
  }
  return {x:base.x,y:base.y};
}
function buildArenaHelper154(hData,idx){
  const kindCol={hunter:0x3b82f6,fighter:0xef4444,healer:0x22c55e,miner:0xf59e0b,scout:0xa855f7,gather:0x14b8a6};
  const bodyCol=kindCol[hData.kind]||0x3b82f6;
  const g=new THREE.Group();
  const ctl83=modelReady83("worker")?makeSkinned83("worker",{h:1.55,ctx:"arena"}):null; // 沿用現有輕量 GLB（3192面、卡通Toon+外框），動物唔用 Humanoit
  let legL=null, legR=null;
  if(ctl83){
    ctl83.object.rotation.y=Math.PI/2; // GLB 面向 +Z，轉到射擊場面向 +X
    if(ctl83.material?.color) ctl83.material.color.lerp(new THREE.Color(bodyCol),0.32);
    ctl83.play("idle",0);
    g.add(ctl83.object);
  } else {
    legL=new THREE.Group(); legR=new THREE.Group(); legL.position.set(0,0.62,0.13); legR.position.set(0,0.62,-0.13);
    for(const leg of [legL,legR]){ aCyl78(leg,0.09,0.08,0.56,0x334155,0,-0.28,0); aBox78(leg,0.26,0.11,0.16,0x1e293b,0.06,-0.56,0); g.add(leg); }
    aCyl78(g,0.26,0.34,0.68,bodyCol,0,0.96,0,10);
    aSph78(g,0.33,0xf6d5b8,0,1.56,0);
    aSph78(g,0.35,idx%2?0x4b5563:0x7c4a2d,-0.05,1.66,0,1,0.88,1);
  }
  const gun=new THREE.Group(); gun.position.set(0.32,1.16,-0.26);
  aBox78(gun,0.54,0.12,0.12,0x334155,0.16,0,0); aCyl78(gun,0.04,0.04,0.38,0x0f172a,0.54,0.02,0).rotation.z=Math.PI/2;
  aSph78(g,0.07,0x46e6a0,0.96,1.18,-0.26); g.add(gun);
  const ring=new THREE.Mesh(new THREE.RingGeometry(0.46,0.58,20),new THREE.MeshBasicMaterial({color:bodyCol,transparent:true,opacity:0.65,side:THREE.DoubleSide,depthWrite:false}));
  ring.rotation.x=-Math.PI/2; ring.position.y=0.04; g.add(ring);
  const cv=document.createElement("canvas"); cv.width=192; cv.height=46;
  const ctx=cv.getContext("2d"); ctx.fillStyle="rgba(8,16,32,0.78)"; ctx.fillRect(4,4,184,38);
  ctx.font="bold 24px sans-serif"; ctx.fillStyle="#7ef0ff"; ctx.textAlign="center"; ctx.textBaseline="middle";
  ctx.fillText(`🤝${String(hData.name||"幫手").slice(0,4)}`,96,24);
  const tex=new THREE.CanvasTexture(cv);
  const label=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false}));
  label.scale.set(2.55,0.64,1); label.position.y=2.36; g.add(label);
  g.scale.setScalar(0.92);
  g.userData={legL,legR,gun,label,bodyCol,ctl83};
  return g;
}
const ANIMAL_STYLE78={ // 角色造型：體色/頭/耳角/甲/體型
 fast:{body:0x6b7c94,belly:0xdfe8f2,ear:"point",tail:1.1,scale:0.92},
 tank:{body:0x8a6a4a,belly:0xc9a87a,ear:"round",tail:0.4,scale:1.3,tusks:true},
 dash:{body:0xd9a441,belly:0xffe9b8,ear:"point",tail:1.4,scale:1,spots:true},
 armor:{body:0x4a6b5e,belly:0x9fc9b8,ear:"none",tail:0.3,scale:1.25,shell:true},
 healer:{body:0xf2f2f2,belly:0xffd6e8,ear:"long",tail:0.7,scale:0.9,halo:true},
 spitter:{body:0x5e8a3a,belly:0xd8e8a8,ear:"none",tail:1.2,scale:1,sac:true},
 elite:{body:0x7a4a8a,belly:0xd8b8e8,ear:"point",tail:1,scale:1.55,spikes:true},
 king:{body:0x3a3f5e,belly:0x8a94c9,ear:"point",tail:1.3,scale:2.15,spikes:true,crown:true}};
const STAGE_THEME156=[
 {prefix:"",tint:null,accent:0xffd76a,ring:0xffd76a,kind:"base"},
 {prefix:"冰霜",tint:0x88d4ff,accent:0xdff6ff,ring:0x7ef0ff,kind:"antler"},
 {prefix:"熔岩",tint:0xff6a45,accent:0xffae42,ring:0xff5f3d,kind:"crystal"},
 {prefix:"毒棘",tint:0x5ce08d,accent:0xc8ff57,ring:0x46e6a0,kind:"venom"},
 {prefix:"雷甲",tint:0xffcf59,accent:0xfff1a8,ring:0xffb830,kind:"armor"},
 {prefix:"星夜",tint:0xb282ff,accent:0x8ce8ff,ring:0xa855f7,kind:"wings"}];
// v173 role/波次(stage)/季節 -> 八物種；精英跟波次輪換包aquatic，獸王dragon大版靈光
function archForRole173(role,stage156=1){ const season=arenaSeason78();
  const base={fast:"predator",tank:"herbivore",dash:"primate",armor:"burrower",
    spitter:(season==="autumn"||season==="winter")?"aquatic":"insect",
    healer:(season==="spring"||season==="summer")?"bird":"aquatic"}[role];
  if(base) return base;
  if(role==="king") return "dragon";
  const rot=["dragon","predator","primate","aquatic","bird","insect","herbivore","burrower"];
  return rot[Math.max(0,(Math.floor(+stage156)||1)-1)%rot.length]; }
function buildAnimal78(role,hue,stage156=1){ const st=ANIMAL_STYLE78[role]||ANIMAL_STYLE78.fast, g=new THREE.Group();
  const th=STAGE_THEME156[Math.max(0,(Math.floor(+stage156)||1)-1)%STAGE_THEME156.length];
  const arch173=archForRole173(role,stage156);
  const ctl83=makeBeastArch28(arch173,{ctx:"arena",king:role==="king"})
    || (modelReady83("wolf")?makeSkinned83("wolf",{h:1.5,ctx:"arena"}):null); // v173新物種優先，未載完/失敗跌返wolf83，再唔得程序獸
  let legs83=[], bodyMat;
  if(ctl83){ ctl83.object.rotation.y=Math.PI/2; g.add(ctl83.object); // GLB面向+z，轉到舊動物面向+x
    ctl83.play(["fast","dash","elite","king"].includes(role)?"run":"walk",0);
    bodyMat=ctl83.material;
    if(th.tint) bodyMat.color.setHex(th.tint).lerp(new THREE.Color(st.body),role==="fast"?0.25:0.42);
    else if(role!=="fast") bodyMat.color.setHex(st.body).lerp(new THREE.Color(0xffffff),0.5); // 角色tint分工種，配件照舊疊
    if(S.dna.gen>0) bodyMat.color.offsetHSL(((hue%360)/360)*0.2,0.05,0);
  } else {
  bodyMat=aMat78(th.tint?th.tint:st.body); if(S.dna.gen>0) bodyMat.color.offsetHSL(((hue%360)/360)*0.35,0.08,0);
  const body=new THREE.Mesh(new THREE.SphereGeometry(0.72,16,12),bodyMat);
  body.scale.set(1.35,0.88,0.85); body.position.y=0.82; g.add(body);
  aSph78(g,0.55,th.tint?th.accent:st.belly,0.12,0.62,0,1.25,0.7,0.78);
  const head=aSph78(g,0.44,th.tint?th.tint:st.body,1.02,1.08,0); head.material=bodyMat;
  aCone78(g,0.24,0.62,th.tint?th.accent:st.belly,1.48,0.98,0,8).rotation.z=-Math.PI/2; // 口鼻
  aSph78(g,0.1,0x222222,1.78,1.02,0);
  for(const s of [-1,1]){ aSph78(g,0.09,0x1a1a2e,1.34,1.24,s*0.24); // 眼
    if(st.ear==="point") aCone78(g,0.16,0.55,th.tint?th.tint:st.body,0.88,1.58,s*0.26,6);
    else if(st.ear==="long"){ const e=aCone78(g,0.14,0.95,0xffffff,0.82,1.85,s*0.22,6); e.rotation.x=s*0.18; }
    else if(st.ear==="round") aSph78(g,0.17,th.tint?th.tint:st.body,0.86,1.46,s*0.3);
    if(st.tusks){ const t=aCone78(g,0.07,0.5,0xfff6dd,1.52,0.82,s*0.3,6); t.rotation.z=-0.7; } }
  for(const lx of [-0.58,0.58]) for(const s of [-1,1]){ const leg=new THREE.Group(); leg.position.set(lx,0.62,s*0.34);
    aCyl78(leg,0.11,0.09,0.62,th.tint?th.tint:st.body,0,-0.3,0); g.add(leg); legs83.push(leg); }
  const tail=aCyl78(g,0.06,0.13,1.0*st.tail,th.tint?th.tint:st.body,-1.12,1.0,0,6); tail.rotation.z=1.05; }
  // v156 每關唔同造型配件：鹿角/熔岩晶棘/毒囊背鰭/雷甲肩板/幻翼
  if(th.kind==="antler"){
    for(const s of [-1,1]){ const h1=aCone78(g,0.1,0.72,th.accent,0.82,1.62,s*0.26,6); h1.rotation.z=0.35; h1.rotation.x=s*0.42;
      const h2=aCone78(g,0.07,0.42,0xffffff,0.68,1.84,s*0.42,5); h2.rotation.x=s*0.8; }
  } else if(th.kind==="crystal"){
    for(let i=0;i<5;i++){ const c=aCone78(g,0.13,0.55+(i%2)*0.18,i%2?th.accent:0xff4422,-0.62+i*0.28,1.42,0,5); c.rotation.z=0.22; }
  } else if(th.kind==="venom"){
    for(const s of [-1,1]){ aSph78(g,0.2,th.accent,0.08,0.98,s*0.44,1.25,0.85,0.85); }
    for(let i=0;i<4;i++) aCone78(g,0.11,0.46,0x22c55e,-0.55+i*0.32,1.48,0,6);
  } else if(th.kind==="armor"){
    for(const s of [-1,1]){ aBox78(g,0.62,0.22,0.28,th.accent,0.18,1.22,s*0.42); }
    aCyl78(g,0.28,0.34,0.18,th.accent,0.78,1.52,0,6);
  } else if(th.kind==="wings"){
    const wm=new THREE.MeshBasicMaterial({color:th.accent,transparent:true,opacity:0.72,side:THREE.DoubleSide});
    for(const s of [-1,1]){ const wg=new THREE.Mesh(new THREE.ConeGeometry(0.46,1.35,4),wm); wg.position.set(-0.08,1.38,s*0.62); wg.rotation.x=s*1.08; wg.rotation.z=0.25; g.add(wg); }
  }
  if(st.shell){ const shell=aSph78(g,0.82,0x3d5a4c,-0.05,1.02,0,1.3,0.72,0.92);
    for(let i=0;i<5;i++) aCone78(g,0.13,0.34,0xd8e8dd,-0.55+i*0.28,1.62,0,5); }
  if(st.spots) for(let i=0;i<7;i++) aSph78(g,0.13,0x6b4a1e,Math.cos(i*2.2)*0.7,1.05+(i%3)*0.16,Math.sin(i*2.2)*0.5);
  if(st.sac) aSph78(g,0.34,0xa8e063,0.72,0.62,0); // 毒囊
  if(st.halo){ const ring=new THREE.Mesh(new THREE.TorusGeometry(0.5,0.06,8,24),
      new THREE.MeshBasicMaterial({color:0x7ee787})); ring.position.set(0.95,1.95,0); ring.rotation.x=Math.PI/2.4; g.add(ring); }
  if(st.spikes) for(let i=0;i<6;i++) aCone78(g,0.14,0.55,th.kind!=="base"?th.accent:0xc9d4ff,-0.75+i*0.3,1.58,0,5);
  if(st.crown){ aCyl78(g,0.34,0.4,0.26,0xffd76a,0.95,1.72,0,8);
    for(let i=0;i<5;i++){ const a=i/5*Math.PI*2; aCone78(g,0.09,0.34,0xffd76a,0.95+Math.cos(a)*0.3,1.98,Math.sin(a)*0.3,5); } }
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(0.95,20),
    new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0.26,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2; shadow.position.y=0.03; g.add(shadow);
  // 血條（細，唔疊名牌；只有精英/獸王出名牌）
  const bar=new THREE.Group(); bar.position.y=2.05;
  const bg=new THREE.Mesh(new THREE.PlaneGeometry(1.5,0.16),new THREE.MeshBasicMaterial({color:0x101828,transparent:true,opacity:0.75,depthTest:false}));
  const fg=new THREE.Mesh(new THREE.PlaneGeometry(1.44,0.11),new THREE.MeshBasicMaterial({color:role==="king"?0xff5f7e:role==="healer"?0x7ee787:0x46e6a0,depthTest:false}));
  fg.position.z=0.01; bar.add(bg,fg); bar.renderOrder=5; g.add(bar);
  let label=null;
  if(role==="elite"||role==="king"){ const cv=document.createElement("canvas"); cv.width=288; cv.height=62;
    const c=cv.getContext("2d"); c.font="bold 32px sans-serif"; c.textAlign="center";
    c.fillStyle="rgba(10,16,34,.82)"; c.beginPath(); c.roundRect(14,4,260,52,14); c.fill();
    c.fillStyle=role==="king"?"#ff8fa3":"#e3c8ff";
    const nm156=th.prefix?(role==="king"?`👑 ${th.prefix}·獸王`:`⭐ ${th.prefix}·精英`):(role==="king"?"👑 獸王·夜魘":"⭐ 精英獸");
    c.fillText(nm156,144,41);
    label=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),depthTest:false,transparent:true}));
    label.scale.set(3.6,0.78,1); label.position.y=2.75; label.renderOrder=6; g.add(label); }
  const ring82=new THREE.Mesh(new THREE.RingGeometry(0.62,0.78,24),new THREE.MeshBasicMaterial({color:role==="king"?0xff5f7e:th.ring,transparent:true,opacity:0.85,side:THREE.DoubleSide,depthWrite:false}));
  ring82.rotation.x=-Math.PI/2; ring82.position.y=0.05; g.add(ring82); ao82(g,1.7,1.7,0.04,0.14); // v141真影後假AO減淡
  g.scale.setScalar(st.scale); g.userData={legs:legs83,bodyMat,bar,fg,label,baseScale:st.scale,ctl83,ring159:ring82,role159:role,arch173,stage173:stage156,hue173:hue}; return g; }
function arenaGroundTex78(pal){ const cv=document.createElement("canvas"); cv.width=cv.height=1024;
  const c=cv.getContext("2d"); c.fillStyle=pal.ground; c.fillRect(0,0,1024,1024);
  let seed=78; const rnd=()=>((seed=(seed*1103515245+12345)>>>0)/4294967296);
  for(let i=0;i<420;i++){ c.fillStyle=pal.patch; c.globalAlpha=0.30+rnd()*0.45; // v142地面色斑加強
    c.beginPath(); c.ellipse(rnd()*1024,rnd()*1024,20+rnd()*90,12+rnd()*50,rnd()*3,0,7); c.fill(); }
  c.globalAlpha=0.85; c.strokeStyle=pal.river; c.lineWidth=54; c.lineCap="round"; // 結冰河斜穿場地
  c.beginPath(); c.moveTo(-40,760); c.bezierCurveTo(300,640,620,860,1064,700); c.stroke();
  c.strokeStyle="rgba(255,255,255,.75)"; c.lineWidth=3;
  for(let i=0;i<46;i++){ const x=rnd()*1024,y=rnd()*1024; c.globalAlpha=0.3+rnd()*0.5;
    c.beginPath(); c.moveTo(x,y); c.lineTo(x+(rnd()-0.5)*90,y+(rnd()-0.5)*36); c.stroke(); } // 冰裂/雪紋
  c.globalAlpha=1;
  const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace; return tex; }
function buildArenaScene78(wrap){ const season=arenaSeason78(), pal=ARENA_PAL78[season];
  const soft141=isSoftwareGl141(); const env141=envPreset141("arena");
  const renderer=new THREE.WebGLRenderer({canvas:wrap.querySelector("#arenaCv63"),antialias:!soft141});
  applyRenderer141(renderer,env141,soft141); // v141 ACES+pixel1.25+軟件降級關影
  ctxLostGuard148(renderer,wrap,"射擊場",()=>!!arena&&!arena.over,()=>endArena63(false,"freeze"));
  const scene=new THREE.Scene(); scene.background=new THREE.Color(env141.horizon);
  scene.fog=new THREE.Fog(pal.fog,55,135); // v161拉遠霧推後 // v141霧減濁
  const camera=new THREE.PerspectiveCamera(50,1,0.1,220);
  const sky141=makeSkyDome141(env141,new THREE.Vector3(0.96,0.28,0),180); scene.add(sky141); // v141明亮天空大白雲（俯視價值低但邊緣入畫）
  scene.add(new THREE.HemisphereLight(env141.hemiSky,env141.hemiGround,1.25));
  const sun=makeSun141(env141,new THREE.Vector3(0.96,0.28,0),soft141,1024); scene.add(sun); scene.add(sun.target); // v141真影1024跟主角
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(ARENA_W63*ARENA_SC78+16,ARENA_H63*ARENA_SC78+16),
    new THREE.MeshStandardMaterial({map:arenaGroundTex78(pal),color:0xffffff,roughness:0.92})); // v141地面受光受影，唔再降飽和灰
  ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; scene.add(ground);
  // 3D石牆＋樹籬＋雪頂（冬季）
  const wallMat=aMat78(pal.wall), hedgeMat=aMat78(pal.hedge), capMat=aMat78(pal.cap);
  for(const [x,y,w,h] of MAZE63){ const g=new THREE.Group();
    const ww=Math.max(w*ARENA_SC78,0.6), dd=Math.max(h*ARENA_SC78,0.6);
    const wall=new THREE.Mesh(new THREE.BoxGeometry(ww,0.9,dd),wallMat); wall.position.y=0.45; wall.castShadow=true; wall.receiveShadow=true; g.add(wall);
    const hedge=new THREE.Mesh(new THREE.BoxGeometry(ww*0.94,0.62,dd*0.94),hedgeMat); hedge.position.y=1.18; hedge.castShadow=true; hedge.receiveShadow=true; g.add(hedge);
    if(season==="winter"){ const cap=new THREE.Mesh(new THREE.BoxGeometry(ww*0.7,0.14,dd*0.7),capMat);
      cap.position.y=1.55; g.add(cap); }
    g.position.set(a3x78(x+w/2),0,a3z78(y+h/2)); scene.add(g); }
  // 季節樹：冬季雪松（唔再棕櫚），其他季節跟主遊戲色板
  let seed=63; const rnd=()=>((seed=(seed*1103515245+12345)>>>0)/4294967296);
  const trunkMat=aMat78(0x6b4a2f), leafMat=aMat78(pal.tree), leaf2Mat=aMat78(pal.tree2), capMat2=aMat78(pal.cap);
  const treePos82=[]; let tries=0;
  while(treePos82.length<52&&tries++<600){ const x=60+rnd()*1080,y=60+rnd()*1480;
    if(MAZE63.some(([rx,ry,rw,rh])=>x>rx-46&&x<rx+rw+46&&y>ry-46&&y<ry+rh+46)) continue;
    if(Math.hypot(x-600,y-820)<150) continue;
    treePos82.push({x:a3x78(x),z:a3z78(y),s:0.8+rnd()*0.75,r:rnd()*6.28,alt:treePos82.length%4===0}); }
  const pine83=makeInstanced83("pine",treePos82.map(t=>({x:t.x,y:0,z:t.z,rot:t.r,s:3.9*t.s})),{ctx:"arena"});
  if(pine83){ pine83.castShadow=true; pine83.receiveShadow=true; scene.add(pine83); } // v141樹真影，位置唔郁
  else { const dummy=new THREE.Object3D(), n=treePos82.length; // v82 實例化樹fallback：幹+3層葉+雪頂各一個draw call
    const trunkI=new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13,0.2,1.1,7),trunkMat,n);
    treePos82.forEach((t,i)=>{ dummy.position.set(t.x,0.55*t.s,t.z); dummy.rotation.set(0,t.r,0); dummy.scale.setScalar(t.s); dummy.updateMatrix(); trunkI.setMatrixAt(i,dummy.matrix); });
    scene.add(trunkI);
    for(let layer=0;layer<3;layer++){ const coneI=new THREE.InstancedMesh(new THREE.ConeGeometry(1.05-layer*0.26,1.5,8),leafMat,n);
      treePos82.forEach((t,i)=>{ dummy.position.set(t.x,(1.5+layer*0.78)*t.s,t.z); dummy.rotation.set(0,t.r,0); dummy.scale.setScalar(t.s); dummy.updateMatrix(); coneI.setMatrixAt(i,dummy.matrix);
        coneI.setColorAt(i,new THREE.Color(t.alt?pal.tree2:pal.tree)); });
      if(coneI.instanceColor) coneI.instanceColor.needsUpdate=true; scene.add(coneI); }
    if(season==="winter"){ const capI=new THREE.InstancedMesh(new THREE.ConeGeometry(0.42,0.7,8),capMat2,n);
      treePos82.forEach((t,i)=>{ dummy.position.set(t.x,3.35*t.s,t.z); dummy.rotation.set(0,t.r,0); dummy.scale.setScalar(t.s); dummy.updateMatrix(); capI.setMatrixAt(i,dummy.matrix); });
      scene.add(capI); } }
  // 雪/花瓣粒子（跟季節）
  const pCount=season==="winter"?260:160, pGeo=new THREE.BufferGeometry(), pPos=new Float32Array(pCount*3);
  for(let i=0;i<pCount;i++){ pPos[i*3]=(rnd()-0.5)*70; pPos[i*3+1]=rnd()*16; pPos[i*3+2]=(rnd()-0.5)*70; }
  pGeo.setAttribute("position",new THREE.BufferAttribute(pPos,3));
  const snow=new THREE.Points(pGeo,new THREE.PointsMaterial({color:season==="winter"?0xffffff:pal.cap,size:0.16,transparent:true,opacity:0.9}));
  scene.add(snow);
  // v142射擊場遠景層：場外一圈高低錯落樹線剪影加霧，唔再平地到天
  { const dummy142=new THREE.Object3D();
    const ring142=new THREE.InstancedMesh(new THREE.ConeGeometry(1,1,7),
      new THREE.MeshStandardMaterial({roughness:1}),72);
    for(let i=0;i<72;i++){ const a=i/72*Math.PI*2+rnd()*0.06, rr=42+rnd()*14;
      const h142=6+rnd()*8;
      dummy142.position.set(Math.cos(a)*rr,h142*0.36,Math.sin(a)*rr);
      dummy142.scale.set(2.4+rnd()*2.2,h142,2.4+rnd()*2.2);
      dummy142.rotation.set(0,rnd()*6.28,0); dummy142.updateMatrix();
      ring142.setMatrixAt(i,dummy142.matrix);
      ring142.setColorAt(i,new THREE.Color(i%3?pal.tree:pal.tree2)); }
    if(ring142.instanceColor) ring142.instanceColor.needsUpdate=true;
    scene.add(ring142); }
  // v146射擊場外圍丘陵山脊，唔再平地到天（場內玩法區保持平，判定唔郁）
  for(let i=0;i<10;i++){ const a=i/10*Math.PI*2+rnd()*0.3, rr=52+rnd()*16;
    const h146=8+rnd()*9, ridge146=makeRidge146(16+rnd()*10,h146,11+rnd()*5,900+i*19,season==="winter");
    ridge146.position.set(Math.cos(a)*rr,h146/2-2,Math.sin(a)*rr); ridge146.rotation.y=rnd()*3; scene.add(ridge146); }
  const heroObj=buildHero78(); heroObj.traverse(o=>{if(o.isMesh)o.castShadow=true;}); scene.add(heroObj);
  return {renderer,scene,camera,heroObj,snow,season,pal,sun,sky141,soft141}; }
function openBattlePrep112(){ if(arena||tide||document.getElementById("battlePrep112")) return; preloadAllBeast28(); // v173準備畫面先預載八物種
  const st=arenaEnsure63(); let pickStage=st.stage||1;
  const el=document.createElement("div"); el.id="battlePrep112";
  el.style.cssText="position:fixed;left:12px;right:12px;bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:80;background:rgba(10,16,36,.97);color:#fff;border:2px solid #ffd166;border-radius:16px;padding:14px;text-align:center";
  const renderPrep=()=>{ const cfg=arenaStageCfg152(pickStage), hCnt=arenaReadHelpers154().length, gem=arenaGemInfo158();
    el.innerHTML=`<b style="font-size:18px">⚔️ 射擊場 · 關卡準備</b>
    <div style="display:flex;align-items:center;justify-content:center;gap:12px;margin:10px 0 6px">
      <button id="arenaStagePrev152" style="min-width:42px;min-height:42px;border-radius:10px;border:1px solid #ffd166;background:#1a2548;color:#fff;font-size:18px"${pickStage<=1?" disabled":""}>◀</button>
      <div style="min-width:140px"><b style="font-size:20px;color:#ffd166">第 ${pickStage} 關${cfg.isBoss?" 👑":""}</b><br><small style="color:#bfe3ff">已解鎖 1–${st.maxStage} 關 · 目標 ${cfg.quota} 隻${cfg.isBoss?"（含獸王）":cfg.eliteQuota?`（含精英×${cfg.eliteQuota}）`:""}</small></div>
      <button id="arenaStageNext152" style="min-width:42px;min-height:42px;border-radius:10px;border:1px solid #ffd166;background:#1a2548;color:#fff;font-size:18px"${pickStage>=st.maxStage?" disabled":""}>▶</button>
    </div>
    <div style="margin:6px 0 10px;line-height:1.5;font-size:15px;color:#dce8ff">🤝 隨行幫手：<b>${hCnt}</b> 人${hCnt?"（會一齊入場自動開槍支援！）":"（去打獵招攬即可一齊入場）"}<br>💎 精石加成：${gem.socketed?`<b style="color:#7ef0ff">已鑲入 ×${gem.mul.toFixed(2)}（power ${gem.power}/100）</b>`:`<span style="color:#ffd166">未鑲入（去城防→晶石鑲武器可增傷）</span>`}<br>每關怪物數量有限兼有唔同造型，近距離先會發現你，清晒過關解鎖下一關！每第3關出獸王。材料入每日120共用池（今日 <b>${st.got}/120</b>），AENO模擬普通0.0015/精英0.015/獸王0.075（入碎片路）。${st.got>=120?`<br><span style="color:#ffd166;font-weight:700">⚠️ 今日四來源共用池已滿（120/120），本局仍照計 XP、過關解鎖同模擬 AENO；材料明日重置。</span>`:""}</div>
    <button id="battleStart112" style="min-height:52px;padding:10px 18px;border-radius:12px;border:none;background:linear-gradient(92deg,#46e6a0,#ffd76a);font:800 16px var(--font)">開始第 ${pickStage} 關</button>
    <button id="battleCancel112" style="min-height:52px;padding:10px 18px;border-radius:12px">取消</button>`;
    el.querySelector("#arenaStagePrev152").onclick=()=>{ if(pickStage>1){ pickStage--; renderPrep(); } };
    el.querySelector("#arenaStageNext152").onclick=()=>{ if(pickStage<st.maxStage){ pickStage++; renderPrep(); } };
    el.querySelector("#battleCancel112").onclick=()=>el.remove();
    el.querySelector("#battleStart112").onclick=()=>{ st.stage=pickStage; save(); el.remove(); startArena63(pickStage); }; };
  document.body.appendChild(el); renderPrep(); }
function startArena63(forceStage){ if(arena||tide) return; preloadAllBeast28(); // v173射擊場預載（直入都載） closeAllSheets50(); document.body.classList.add("arena-open82");
  document.getElementById("tutorial47")?.remove(); document.getElementById("offline47")?.remove(); // v82 入射擊關建造面板同彈窗，唔同HUD重疊
  const st=arenaEnsure63(); const novice99=(st.plays||0)<3; // v99新手保護:頭3局頭60秒唔死
  const stage=Math.max(1,Math.min(st.maxStage||1,Math.floor(forceStage||st.stage||1)));
  st.stage=stage; const cfg=arenaStageCfg152(stage);
  const wrap=document.createElement("div"); wrap.id="arenaWrap63";
  wrap.innerHTML=`<canvas id="arenaCv63"></canvas><div id="arenaFx78"></div>
    <div id="arenaHud63"><span id="arenaInfo63"></span>
      <span id="arenaDir96" style="position:absolute;left:50%;top:68px;transform:translateX(-50%);background:rgba(10,16,36,.84);color:#ffd166;border:1.5px solid #ffd166;border-radius:12px;padding:5px 12px;font-size:16.5px;font-weight:800;pointer-events:none"></span><span id="arenaHudBtns78"><button id="arenaAuto63" title="自動走位（材料同AENO微諾減半）">🤖</button>
      <button id="arenaFx159" title="小遊戲特效分檔">✨${window.AenoMiniFX?window.AenoMiniFX.label():"低"}</button>
      <button id="arenaQuit63">離開</button></span></div>
    <div id="arenaBar78"><div id="arenaHp78"></div><div id="arenaXp78"></div></div>
    <div id="arenaJoy63"><div id="arenaKnob63"></div></div>
    <div id="arenaBtns78">
      <button id="arenaNova78" class="arenaSkill78 hidden">☄️<small>新星</small></button>
      <button id="arenaShield78" class="arenaSkill78 hidden">🔷<small>護盾</small></button>
      <button id="arenaWep78" title="撳換武器（1-4）"></button>
      <button id="arenaDash63">💨<small>閃避</small></button></div>
    <div id="arenaChoice63" class="hidden"></div><div id="arenaSettle78" class="hidden"></div>`;
  document.body.appendChild(wrap);
  let view; try{ view=buildArenaScene78(wrap); }catch(e){ wrap.remove(); document.body.classList.remove("arena-open82"); toast34("⚠️射擊場載入失敗，已返主場景"); return; }
  st.plays=(st.plays||0)+1; save(); // v112建場成功先計局數
  const resize=()=>{ view.renderer.setSize(innerWidth,innerHeight);
    view.camera.aspect=innerWidth/innerHeight; view.camera.updateProjectionMatrix(); };
  resize(); addEventListener("resize",resize);
  const gem158=arenaGemInfo158();
  arena={wrap,resize,view,hero:{x:600,y:820,r:22,hp:160,maxhp:160,face:-Math.PI/2,speed:235},
    animals:[],bullets:[],eproj:[],drops:[],fx:[],stage,round:stage,kills:0,shots:0,queue:cfg.quota,spawnAt:0,last:performance.now(),
    weapon:0,lastShot:0,auto:false,autoStuckMs:0,autoDetourUntil:0,autoDetourSide:1,joy:{x:0,y:0,id:null},keys:{},moved:0,level:1,xp:0,xpNeed:6,
    dmgMul:1+weaponAtk91(),gemMul158:gem158.mul,gemPower158:gem158.power,gemSocketed158:gem158.socketed,
    rateMul:1,slow:0,pierceBonus:0,extraPellets:0,critBonus:0,critDmgMul:1.9,splashBonus:0, // v96修註解食初始化NaN
    rangeMul:1,bulletSpdMul:1,knock:0,defMul:1,regen:0,dashCdMul:1,thorns:0,magnetMul:1,xpMul:1,
    dropMul:1,lifesteal:0,comboBonus:0,petDps:S.guardian171?Math.max(4,Math.round(guardianSync171().atk*0.7)):0,markBonus:0,roarLv:0,skills:{},evolved:{}, // v173修v171註解食初始化（markBonus未定義令傷害NaN獸永遠唔死）
    unlockNova:false,unlockShield:false,novaCdUntil:0,shieldCdUntil:0,petAt:0,roarAt:0,
    particles:[],combo:0,comboAt:0,hitStopUntil:0,dashCdUntil:0,dashUntil:0,invulnUntil:0,heroFlashUntil:0,
    lastMoveAng:-Math.PI/2,paused:false,over:false,settled:false,t0:Date.now(),elapsed:0,clockMs98:0,shake:0,
    quota:cfg.quota,budget:cfg.quota,regularQuota:cfg.regularQuota,regularSpawned:0,eliteQuota:cfg.eliteQuota,elitesSpawned:0,
    isBossStage:cfg.isBoss,aliveCap:cfg.aliveCap,stageHpScale:cfg.hpScale,stageDmgScale:cfg.dmgScale,
    spawned:0,emptySince95:0,farSince95:0,eliteAt:[],kingSpawned:false,kingDead:false,clearAt153:0,matGot0:st.got,aenoUnits79:0,
    helpers:[],helperHealAt154:0,heat164:0,overheatUntil164:0,weak164:0,
    camX:600,camY:820,walkPhase:0,moving:false,novice99,grade99:"",survival99:0};
  { const rawH=arenaReadHelpers154();
    arena.helpers=rawH.map((hd,i)=>{
      const pos=arenaSafeHelperPos155(arena.hero,i,rawH.length);
      const mesh=buildArenaHelper154(hd,i);
      mesh.position.set(a3x78(pos.x),0,a3z78(pos.y));
      view.scene.add(mesh);
      return {name:hd.name||"幫手",kind:hd.kind||"hunter",lv:Math.max(1,Math.floor(+hd.lv)||1),
        x:pos.x,y:pos.y,r:16,face:-Math.PI/2,fireAt:performance.now()+400+i*180,lastShot:0,moving:false,walkPhase:i*1.1,stuckMs:0,mesh};
    });
  }
  const setWep=i=>{ arena.weapon=i;
    wrap.querySelector("#arenaWep78").innerHTML=`${WEAPONS63[i].icon}<small>${WEAPONS63[i].name}</small>`; };
  arena.setWep78=setWep; setWep(0);
  wrap.querySelector("#arenaWep78").onclick=()=>{ setWep((arena.weapon+1)%WEAPONS63.length);
    toast34(`${WEAPONS63[arena.weapon].icon} 換${WEAPONS63[arena.weapon].name}：${WEAPONS63[arena.weapon].desc}`); };
  wrap.querySelector("#arenaAuto63").onclick=e=>{ arena.auto=!arena.auto;
    e.currentTarget.classList.toggle("on",arena.auto);
    toast34(arena.auto?"🤖自動走位開（材料同AENO微諾減半）":"🤖自動走位關"); };
  const doDash69=()=>{ const now=performance.now(); if(!arena||arena.paused||now<arena.dashCdUntil) return;
    arena.dashCdUntil=now+4000*arena.dashCdMul; arena.dashUntil=now+190; arena.invulnUntil=now+360;
    burst78(arena.hero.x,arena.hero.y,0x7ef0ff,10,190); fxText78(arena.hero.x,arena.hero.y-56,"💨閃避!","#7ef0ff",17); };
  wrap.querySelector("#arenaDash63").onclick=doDash69; arena.doDash69=doDash69;
  wrap.querySelector("#arenaNova78").onclick=()=>castNova78();
  wrap.querySelector("#arenaShield78").onclick=()=>castShield78();
  wrap.querySelector("#arenaQuit63").onclick=()=>endArena63(false,"quit");
  wrap.querySelector("#arenaFx159").onclick=e=>{ window.AenoMiniFX?.cycle(); e.currentTarget.textContent="✨"+(window.AenoMiniFX?window.AenoMiniFX.label():"低"); };
  const joy=wrap.querySelector("#arenaJoy63"), knob=wrap.querySelector("#arenaKnob63");
  const joyMove=e=>{ if(arena.joy.id!==e.pointerId) return; const r=joy.getBoundingClientRect();
    let dx=e.clientX-(r.left+r.width/2), dy=e.clientY-(r.top+r.height/2);
    const d=Math.hypot(dx,dy), max=r.width/2-8; if(d>max){dx*=max/d;dy*=max/d;}
    arena.joy.x=dx/max; arena.joy.y=dy/max; knob.style.transform=`translate(${dx}px,${dy}px)`; };
  joy.addEventListener("pointerdown",e=>{ arena.joy.id=e.pointerId; try{joy.setPointerCapture(e.pointerId);}catch{} joyMove(e); e.preventDefault(); });
  joy.addEventListener("pointermove",joyMove);
  const joyEnd=e=>{ if(arena.joy.id===e.pointerId){ arena.joy={x:0,y:0,id:null}; knob.style.transform=""; } };
  joy.addEventListener("pointerup",joyEnd); joy.addEventListener("pointercancel",joyEnd);
  arena.keyDown=e=>{ arena.keys[e.key.toLowerCase()]=true;
    if(["1","2","3","4"].includes(e.key)) setWep(+e.key-1);
    if(e.key===" "||e.key==="Shift") arena.doDash69&&arena.doDash69();
    if(e.key.toLowerCase()==="q") castNova78();
    if(e.key.toLowerCase()==="e") castShield78();
    if(e.key==="Escape") endArena63(false,"quit"); };
  arena.keyUp=e=>{ arena.keys[e.key.toLowerCase()]=false; };
  addEventListener("keydown",arena.keyDown); addEventListener("keyup",arena.keyUp);
  const initCount=Math.min(4,cfg.regularQuota);
  for(let i=0;i<initCount;i++) spawnArenaAnimal63(null,false,i<2); // 開局2隻喺前方視線內，其餘自然巡邏
  toast34(`🏹 ${view.pal.label}射擊場 第${stage}關：共${cfg.quota}隻怪${cfg.isBoss?"（尾聲獸王降臨！）":""}${arena.helpers.length?` · 🤝${arena.helpers.length}位幫手一齊開槍支援！`:""}${novice99?" · 🛡️新手保護60秒唔死":""}`);
  requestAnimationFrame(arenaLoop63); }
function castNova78(){ if(!arena||arena.paused||!arena.unlockNova) return; const now=performance.now();
  if(now<arena.novaCdUntil) return; arena.novaCdUntil=now+12000;
  const h=arena.hero; burst78(h.x,h.y,0xffb35c,34,420); arena.shake=Math.max(arena.shake,8);
  fxText78(h.x,h.y-80,"☄️新星爆發!","#ffb35c",24);
  for(const a of [...arena.animals]){ const d=Math.hypot(a.x-h.x,a.y-h.y);
    if(d<300+a.r){ a.vx+=(a.x-h.x)/Math.max(1,d)*520; a.vy+=(a.y-h.y)/Math.max(1,d)*520;
      arenaDamage63(a,90*arena.dmgMul*(arena.gemMul158||1),"heavy",now); } }
  if(navigator.vibrate) navigator.vibrate(40); }
function castShield78(){ if(!arena||arena.paused||!arena.unlockShield) return; const now=performance.now();
  if(now<arena.shieldCdUntil) return; arena.shieldCdUntil=now+18000;
  arena.hero.hp=Math.min(arena.hero.maxhp,arena.hero.hp+45); arena.invulnUntil=now+2200;
  burst78(arena.hero.x,arena.hero.y,0x7ef0ff,22,260);
  fxText78(arena.hero.x,arena.hero.y-80,"🔷護盾+45","#7ef0ff",22); }
function burst78(x,y,color,n=12,spd=260){ if(!arena) return;
  n=window.AenoMiniFX?window.AenoMiniFX.particleCount(n):Math.ceil(n/2); // v159特效分檔:關0/低半/高全
  for(let i=0;i<n&&arena.particles.length<420;i++){ const a=Math.random()*Math.PI*2,v=spd*(0.35+Math.random()*0.85);
    arena.particles.push({x,y,z:0.8+Math.random()*0.9,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:1.6+Math.random()*2.6,
      t:performance.now(),life:420+Math.random()*320,color}); } }
function fxText78(x,y,txt,col="#fff",size=17){ if(!arena) return;
  arena.fx.push({x,y,t:performance.now(),txt,col,size}); if(arena.fx.length>26) arena.fx.shift(); }
function spawnArenaAnimal63(forceRole,isSummon,nearFront){
  const boss=forceRole==="king", elite=forceRole==="elite";
  if(!isSummon){
    if(boss){ if(arena.kingSpawned&&arena.spawned>=arena.quota+3) return null; }
    else if(elite){ if(arena.elitesSpawned>=arena.eliteQuota&&arena.spawned>=arena.quota+3) return null; }
    else if(arena.regularSpawned>=arena.regularQuota) return null;
  }
  const stg=arena.stage||1;
  const roll=Math.random();
  const role=forceRole||(stg===1?(roll<0.45?"fast":roll<0.78?"tank":"dash"):(roll<0.30?"fast":roll<0.48?"tank":roll<0.64?"dash":roll<0.78?"armor":roll<0.88?"spitter":"healer"));
  const base={fast:BEASTS[0],tank:BEASTS[1],dash:BEASTS[2],armor:BEASTS[3],healer:BEASTS[0],
    spitter:BEASTS[2],elite:BEASTS[3],king:BEASTS[4]}[role];
  const agg=dnaParamsAgg();
  const hpMul=(arena.stageHpScale||1)*agg.hpMul*(boss?1.8:elite?1.6:1.0); // v173獸王1544->617、精英241->148（第2/3關），唔再打唔死
  let x=600,y=200,tries=0,ok96=false;
  const front=nearFront||boss||isSummon;
  while(tries<40&&!ok96){
    const ang=front?-Math.PI/2+(Math.random()-0.5)*1.6:Math.random()*Math.PI*2;
    const dist=front?(230+Math.random()*110):(290+Math.random()*280);
    x=Math.max(70,Math.min(ARENA_W63-70,arena.hero.x+Math.cos(ang)*dist));
    y=Math.max(70,Math.min(ARENA_H63-70,arena.hero.y+Math.sin(ang)*dist)); tries++;
    ok96=Math.hypot(x-arena.hero.x,y-arena.hero.y)>=200&&(!front||arenaLos63(x,y,arena.hero.x,arena.hero.y))&&
      !MAZE63.some(([rx,ry,rw,rh])=>x>rx-26&&x<rx+rw+26&&y>ry-26&&y<ry+rh+26); }
  if(!ok96){
    const fb=arenaSafeNearHero158(arena.hero,240,380,front);
    if(!fb) return null;
    x=fb.x; y=fb.y; ok96=true;
  }
  const a={...base,role,x,y,r:(boss?52:elite?44:role==="tank"||role==="armor"?36:29)*agg.sizeMul,
    hp:Math.round(base.hp*(role==="healer"?0.8:role==="spitter"?0.9:1)*hpMul),
    spd:base.spd*9.5*agg.spdMul*(role==="fast"?1.28:elite?0.88:boss?0.9:1),
    dmg:Math.round(base.dmg*(arena.stageDmgScale||1)*agg.dmgMul*(boss?1.15:elite?1.15:1)),
    flash:0,atkAt:0,dashAt:0,healAt:0,spitAt:0,slamAt:0,unseenMs158:0,vx:0,vy:0,phase:Math.random()*6.28,
    alerted:!!isSummon||boss,lastSeenAt:isSummon||boss?performance.now():0,
    wanderAng:Math.random()*Math.PI*2,wanderUntil:performance.now()+1800+Math.random()*2200,
    orbit:(Math.random()<0.5?-1:1),hue:(agg.hue+arena.kills*47)%360,dead:false};
  a.maxhp=a.hp; a.obj=buildAnimal78(role,a.hue,stg);
  a.obj.position.set(a3x78(x),0,a3z78(y)); arena.view.scene.add(a.obj);
  arena.animals.push(a); arena.spawned++;
  if(isSummon){ arena.quota++; arena.budget=arena.quota; }
  else if(boss) arena.kingSpawned=true;
  else if(elite) arena.elitesSpawned++;
  else arena.regularSpawned++;
  arena.queue=Math.max(0,arena.quota-arena.spawned);
  if(elite) fxText78(x,y-90,"⭐精英獸出現!","#e3c8ff",24);
  if(boss) toast34(`👑 第${stg}關 獸王·夜魘降臨！睇地下紅圈預警，閃避躲大招`);
  return a; }
function arenaFire63(now){ const w=WEAPONS63[arena.weapon], h=arena.hero;
  if(now<(arena.overheatUntil164||0)){ if(!arena._ohToast164||now-arena._ohToast164>800){ arena._ohToast164=now; fxText78(h.x,h.y-70,"🔥過熱!","#ff6b4a",20); } return; }
  if(now-arena.lastShot<w.rate*arena.rateMul) return;
  let best=null,bd=1e18; const range=w.range*arena.rangeMul;
  for(const a of arena.animals){ const d=Math.hypot(a.x-h.x,a.y-h.y);
    if(d<range+a.r&&d<bd&&arenaLos63(h.x,h.y,a.x,a.y)){bd=d;best=a;} }
  if(!best) return; arena.lastShot=now; h.face=Math.atan2(best.y-h.y,best.x-h.x);
  arena.heat164=Math.min(1,(arena.heat164||0)+0.11); // v164約9發過熱鎖0.9秒，走位冷卻
  if(arena.heat164>=1){ arena.overheatUntil164=now+900; arena.heat164=0; fxText78(h.x,h.y-90,"🔥槍管過熱!","#ff5f7e",24); if(navigator.vibrate) navigator.vibrate([30,40,30]); }
  const pellets=w.pellets+arena.extraPellets+(arena.evolved.barrage&&w.id==="assault"?2:0);
  const gemMul=arena.gemMul158||1;
  for(let i=0;i<pellets;i++){ const ang=h.face+(Math.random()-0.5)*2*w.spread+(pellets>1?(i/(pellets-1)-0.5)*w.spread*1.7:0);
    const col={assault:0xffd76a,shotgun:0xff9a5c,sniper:0x7ef0ff,heavy:0xff5f7e}[w.id];
    const mesh=new THREE.Group();
    const core=new THREE.Mesh(new THREE.SphereGeometry(w.id==="heavy"?0.2:0.13,10,8),
      new THREE.MeshBasicMaterial({color:col})); mesh.add(core);
    const fxTier159=window.AenoMiniFX?window.AenoMiniFX.tier():"low";
    const trailLen159=fxTier159==="off"?0.6:fxTier159==="high"?3.0:2.0; // v160拖尾加大
    const trail=new THREE.Mesh(new THREE.BoxGeometry(trailLen159,0.11,0.11),
      new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:fxTier159==="off"?0.3:0.6}));
    trail.position.x=-(trailLen159/2+0.05); trail.name="bulletTrail159"; mesh.add(trail);
    if(fxTier159!=="off"){ const trail2=new THREE.Mesh(new THREE.BoxGeometry(trailLen159*0.7,0.26,0.26),
      new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:0.18,depthWrite:false}));
      trail2.position.x=-(trailLen159*0.32+0.05); mesh.add(trail2); }
    mesh.rotation.y=-ang;
    arena.view.scene.add(mesh);
    arena.bullets.push({x:h.x+Math.cos(ang)*30,y:h.y+Math.sin(ang)*30,
      vx:Math.cos(ang)*w.spd*arena.bulletSpdMul,vy:Math.sin(ang)*w.spd*arena.bulletSpdMul,
      dmg:w.dmg*arena.dmgMul*gemMul*(1+security58().atk)*(1+arena.combo*arena.comboBonus),
      pierce:w.pierce+arena.pierceBonus+(arena.evolved.pierceStar&&w.id==="sniper"?2:0),
      splash:w.splash+arena.splashBonus+(arena.evolved.shotBurst&&w.id==="shotgun"?70:0),
      weapon:w.id,life:range/(w.spd*arena.bulletSpdMul),hit:new Set(),mesh});
    arena.shots++; }
  burst78(h.x+Math.cos(h.face)*36,h.y+Math.sin(h.face)*36,0xffe9a8,12,230); // v160槍口加大
  burst78(h.x+Math.cos(h.face)*44,h.y+Math.sin(h.face)*44,0xffb020,8,160); }
function arenaDamage63(a,dmg,weapon,now,hitY164){ if(a.dead) return; let mul=1,crit=false;
  const weak164=hitY164!=null&&hitY164<a.y-a.r*0.25; // v164打中上半弱點帶
  if(weak164){ mul*=2.2; arena.weak164=(arena.weak164||0)+1; arena.hitStopUntil=Math.max(arena.hitStopUntil||0,now+70);
    arena.shake=Math.max(arena.shake||0,6); if(navigator.vibrate) navigator.vibrate(22); } // v173弱點字合併落下面傷害一行，唔再兩行疊字
  if(a.role==="armor"&&weapon!=="heavy"&&weapon!=="sniper") mul=0.6; // v173甲獸唔好得7傷
  const critCh=(weapon==="sniper"?0.35:0.08)+arena.critBonus+(weak164?0.15:0);
  if(Math.random()<critCh){ mul*=arena.critDmgMul*(arena.evolved.meteor&&weapon==="heavy"?1.6:1); crit=true; }
  if(weapon==="shotgun"&&Math.hypot(a.x-arena.hero.x,a.y-arena.hero.y)<160) mul*=1.35;
  mul*=1+(Number.isFinite(arena.markBonus)?arena.markBonus:0);
  if(!Number.isFinite(a.hp)) a.hp=a.maxhp||1; // v173 NaN守衛：舊局已污染嘅血量救返
  const real=Math.max(1,Math.round((Number.isFinite(dmg)?dmg:0)*(Number.isFinite(mul)?mul:1))); a.hp-=real; a.flash=now;
  // 被打中即警戒反擊，並驚動150像素內嘅同伴
  if(!a.alerted){ a.alerted=true; fxText78(a.x,a.y-a.r-24,"!","#ffd166",20); }
  a.lastSeenAt=now;
  if(arena){ for(const o of arena.animals){ if(o!==a&&!o.dead&&!o.alerted&&Math.hypot(o.x-a.x,o.y-a.y)<150){ o.alerted=true; o.lastSeenAt=now; } } }
  if(arena.knock){ const d=Math.max(1,Math.hypot(a.x-arena.hero.x,a.y-arena.hero.y));
    a.vx+=(a.x-arena.hero.x)/d*arena.knock; a.vy+=(a.y-arena.hero.y)/d*arena.knock; }
  fxText78(a.x,a.y-a.r-18,(weak164?"🎯弱點 ":"")+(crit?"暴擊 ":"")+real,weak164?"#ff4d6d":crit?"#ffd76a":"#ffffff",weak164?30:crit?26:16);
  if(a.role==="armor"&&mul<1) fxText78(a.x+16,a.y-12,"✦火花·換重型","#ffb35c",13);
  if(crit&&navigator.vibrate) navigator.vibrate(16);
  if(a.hp<=0&&!a.dead){ a.dead=true; arena.kills++;
    arena.aenoUnits79=(arena.aenoUnits79||0)+(a.role==="king"?50:a.role==="elite"?10:1)*(arena.auto?0.5:1); // v80普通0.0015/精英0.015/獸王0.075 AENO，微諾小數，自動走位減半
    arena.combo=(now-arena.comboAt<3000)?arena.combo+1:1; arena.comboAt=now;
    arena.hitStopUntil=now+(crit||a.role==="king"||a.role==="elite"?60:38);
    burst78(a.x,a.y,a.role==="king"?0xff5f7e:crit?0xffd76a:0x46e6a0,a.role==="king"?64:24,420); // v160爆炸加大
    burst78(a.x,a.y,0xffb35c,a.role==="king"?48:a.role==="elite"?30:14,560);
    burst78(a.x,a.y,0xffffff,a.role==="king"?26:10,300);
    if(a.role==="king"||a.role==="elite") arena.shake=Math.max(arena.shake,a.role==="king"?13:7);
    if(arena.lifesteal) arena.hero.hp=Math.min(arena.hero.maxhp,arena.hero.hp+arena.lifesteal);
    if(arena.combo>=5) fxText78(arena.hero.x,arena.hero.y-84,`🔥${arena.combo}連擊`,"#ffd76a",22);
    try{ const AC=window.__aenoAC69||(window.__aenoAC69=new (window.AudioContext||window.webkitAudioContext)());
      const o=AC.createOscillator(),g=AC.createGain(); o.frequency.value=520+Math.min(arena.combo,12)*45;
      g.gain.setValueAtTime(0.045,AC.currentTime); g.gain.exponentialRampToValueAtTime(0.001,AC.currentTime+0.09);
      o.connect(g).connect(AC.destination); o.start(); o.stop(AC.currentTime+0.1); }catch{}
    const xpAmt=(a.role==="king"?30:a.role==="elite"?14:1)*arena.xpMul;
    arena.drops.push({x:a.x,y:a.y,kind:"xp",amt:xpAmt,mesh:dropMesh78("xp")});
    const matAmt=Math.max(1,Math.round((a.role==="king"?34:a.role==="elite"?18:4+Math.floor(Math.random()*6))*
      arena.dropMul*(arena.auto?0.5:1)));
    const kind=["wood","stone","food","gold"][Math.floor(Math.random()*4)];
    arena.drops.push({x:a.x+18,y:a.y+10,kind,amt:matAmt,mesh:dropMesh78(kind)});
    guardianFeed171(a.role==="king"?"king":a.role==="elite"?"elite":"normal"); // 食血肉增血氣
    if(a.role==="king"||(a.role==="elite"&&Math.random()<0.3)){ S.mutCore171=(S.mutCore171||0)+1; save();
      toast34("💠 掉落異變晶核！餵守護獸王可加快異變"); }
    if(a.role==="king"){ arena.kingDead=true; toast34("👑 獸王倒下！清理餘怪即過關結算"); }
    if(a.role==="elite") toast34("⭐ 精英獸倒下！大量材料掉落"); } }
function dropMesh78(kind){ const col={wood:0xb07a45,stone:0x9fb4c9,food:0xffd76a,gold:0xffc93c,xp:0x46e6ff}[kind];
  const m=new THREE.Mesh(new THREE.OctahedronGeometry(kind==="xp"?0.2:0.34),
    new THREE.MeshBasicMaterial({color:col}));
  arena.view.scene.add(m); return m; }
function checkEvolve78(){ const s=arena.skills, ev=arena.evolved;
  const gain=(key,cond,txt)=>{ if(cond&&!ev[key]){ ev[key]=true; toast34("✨ 技能進化："+txt);
    fxText78(arena.hero.x,arena.hero.y-100,"✨進化 "+txt,"#ffd76a",24); burst78(arena.hero.x,arena.hero.y,0xffd76a,30,360); } };
  gain("barrage",(s.multi||0)>=2,"彈幕風暴（突擊+2發）");
  gain("shotBurst",(s.splash||0)>=2,"霰爆領域（霰彈爆炸擴大）");
  gain("pierceStar",(s.pierce||0)>=2,"貫星狙擊（狙擊穿透+2）");
  gain("meteor",(s.crit||0)>=2,"隕星重炮（重型暴擊更痛）");
  for(const cat of ["武器","防禦","支援","動物助手"]){ const n=SKILLS78.filter(k=>k.cat===cat)
      .reduce((sum,k)=>sum+(s[k.id]||0),0);
    gain("cat"+cat,n>=4,cat+"精通（全隊加成）");
    if(ev["cat"+cat]&&!ev["catApplied"+cat]){ ev["catApplied"+cat]=true;
      if(cat==="武器")arena.dmgMul*=1.12; else if(cat==="防禦")arena.defMul*=0.92;
      else if(cat==="支援")arena.hero.speed*=1.08; else arena.petDps+=6; } } }
function arenaChoice63(){ arena.paused=true; const box=arena.wrap.querySelector("#arenaChoice63");
  const pool=SKILLS78.filter(k=>(arena.skills[k.id]||0)<k.max);
  const picks=[]; while(picks.length<3&&pool.length){ const k=pool.splice(Math.floor(Math.random()*pool.length),1)[0]; picks.push(k); }
  box.innerHTML=`<b>⬆️ 升級 Lv.${arena.level} — 三選一技能</b><div class="arenaCards78">`+
    picks.map((k,i)=>`<button data-choice63="${i}"><span class="arenaCardIcon78">${k.icon}</span>
      <b>${k.name}</b><small>${k.cat} · 已有${arena.skills[k.id]||0}/${k.max}</small><small>${k.desc}</small></button>`).join("")+`</div>`;
  box.classList.remove("hidden"); window.AenoFX121?.celebrate(box); // v121 GSAP升級三選一彈入
  box.querySelectorAll("[data-choice63]").forEach(b=>b.onclick=()=>{ if(box.classList.contains("hidden")) return; const k=picks[+b.dataset.choice63];
    arena.skills[k.id]=(arena.skills[k.id]||0)+1; k.f(arena); checkEvolve78();
    arena.wrap.querySelector("#arenaNova78").classList.toggle("hidden",!arena.unlockNova);
    arena.wrap.querySelector("#arenaShield78").classList.toggle("hidden",!arena.unlockShield);
    box.classList.add("hidden"); arena.paused=false; arena.last=performance.now();
    fxText78(arena.hero.x,arena.hero.y-90,`${k.icon}${k.name}`,"#ffd76a",22); }); }
function arenaLoop63(now){ if(!arena||arena.over) return;
  arena.raf148=requestAnimationFrame(arenaLoop63);
  if(arena.frozen148) return;
  try{ arenaLoopBody148(now); if(arena) arena.err148=0; } // v150同獸潮null guard
  catch(e){ if(!arena) return; arena.err148=(arena.err148||0)+1; console.warn("[aeno] arenaLoop error",e);
    if(arena.err148>=30&&arena){ arena.frozen148=true;
      freezeOverlay148(arena.wrap,"射擊場",()=>endArena63(false,"freeze"),()=>{ if(arena){arena.frozen148=false;arena.err148=0;arena.last=performance.now();} }); } } }
function arenaLoopBody148(now){ if(!arena||arena.over) return;
  const rawDt98=Math.max(0,(now-arena.last)/1000); arena.last=now;
  let dt=Math.min(0.05,rawDt98);
  if(now<arena.hitStopUntil) dt*=0.12;
  const h=arena.hero, view=arena.view;
  if(!arena.paused){
    arena.clockMs98=(arena.clockMs98||0)+Math.min(rawDt98,1)*1000; // v98計時跟牆鐘唔跟clamp dt,低幀率唔慢;切後台>1秒唔跳
    arena.elapsed=arena.clockMs98/1000; arena.round=arena.stage;
    if(arena.regen) h.hp=Math.min(h.maxhp,h.hp+arena.regen*dt);
    let mx=arena.joy.x,my=arena.joy.y;
    if(arena.keys["a"]||arena.keys["arrowleft"])mx-=1; if(arena.keys["d"]||arena.keys["arrowright"])mx+=1;
    if(arena.keys["w"]||arena.keys["arrowup"])my-=1; if(arena.keys["s"]||arena.keys["arrowdown"])my+=1;
    const manual=Math.hypot(mx,my)>0.12;
    let autoActive158=false;
    if(!manual&&arena.auto){
      autoActive158=true;
      let nearLos=null,ndLos=1e18,nearAny=null,ndAny=1e18;
      for(const a of arena.animals){
        if(a.dead) continue;
        const d=Math.hypot(a.x-h.x,a.y-h.y);
        if(d<ndAny){ndAny=d;nearAny=a;}
        if(d<ndLos&&arenaLos63(h.x,h.y,a.x,a.y)){ndLos=d;nearLos=a;}
      }
      const near=nearLos||nearAny, nd=nearLos?ndLos:ndAny, hasLos=!!nearLos;
      const t=now/1000;
      if(now<(arena.autoDetourUntil||0)){
        const toCx=600-h.x, toCy=820-h.y, cL=Math.hypot(toCx,toCy)||1;
        const fd=arenaFlowDir83(h,{x:600,y:820},now,AUTO_FLOW158);
        if(fd){ mx=fd.tx; my=fd.ty; }
        else { mx=toCx/cL*0.6-toCy/cL*0.55*(arena.autoDetourSide||1); my=toCy/cL*0.6+toCx/cL*0.55*(arena.autoDetourSide||1); }
      } else if(near&&hasLos&&nd<260){
        const away=Math.atan2(h.y-near.y,h.x-near.x), orbit=away+Math.PI/2*(Math.sin(t*0.7)>0?1:-1);
        mx=Math.cos(away)*0.45+Math.cos(orbit)*0.9; my=Math.sin(away)*0.45+Math.sin(orbit)*0.9;
      } else if(near){
        const fd=arenaFlowDir83(h,near,now,AUTO_FLOW158);
        if(fd){ mx=fd.tx; my=fd.ty; }
        else { mx=(near.x-h.x)/nd; my=(near.y-h.y)/nd; }
      } else {
        mx=Math.cos(t*0.55); my=Math.sin(t*0.55)*0.8;
      }
      if(!near||hasLos){
        if(h.x<120)mx+=0.6; if(h.x>ARENA_W63-120)mx-=0.6; if(h.y<120)my+=0.6; if(h.y>ARENA_H63-120)my-=0.6;
      }
    }
    const ml=Math.hypot(mx,my); arena.moving=ml>0.05||now<arena.dashUntil;
    if(ml>0.05) arena.lastMoveAng=Math.atan2(my,mx);
    const prevHx158=h.x, prevHy158=h.y;
    if(now<arena.dashUntil){ const sp=h.speed*3.3; h.x+=Math.cos(arena.lastMoveAng)*sp*dt;
      h.y+=Math.sin(arena.lastMoveAng)*sp*dt; arena.moved+=sp*dt; }
    else if(ml>0.05){ const sp=h.speed*Math.min(1,ml); h.x+=mx/ml*sp*dt; h.y+=my/ml*sp*dt; arena.moved+=sp*dt;
      if(!arena.animals.length) h.face=Math.atan2(my,mx); }
    arenaCollide63(h);
    if(autoActive158&&ml>0.05){
      const netD=Math.hypot(h.x-prevHx158,h.y-prevHy158);
      if(netD<h.speed*Math.min(1,ml)*dt*0.25){
        arena.autoStuckMs=(arena.autoStuckMs||0)+dt*1000;
        if(arena.autoStuckMs>350){
          arena.autoDetourSide=-(arena.autoDetourSide||1);
          arena.autoDetourUntil=now+750;
          arena.autoStuckMs=0;
        }
      } else { arena.autoStuckMs=Math.max(0,(arena.autoStuckMs||0)-dt*1500); }
    } else { arena.autoStuckMs=0; }
    if(arena.moving) arena.walkPhase+=dt*11;
    // 有限關卡配額生成：普通怪 → 精英 → 獸王（每第3關），絕不無限重刷
    const aliveCap=arena.aliveCap||10;
    if(arena.elitesSpawned<arena.eliteQuota){
      const needKills=Math.max(1,Math.floor(arena.regularQuota*(0.45+0.35*arena.elitesSpawned)));
      if(arena.kills>=needKills||arena.regularSpawned>=arena.regularQuota) spawnArenaAnimal63("elite");
    }
    if(arena.isBossStage&&!arena.kingSpawned){
      if(arena.regularSpawned>=arena.regularQuota&&arena.elitesSpawned>=arena.eliteQuota&&arena.animals.length<=2) spawnArenaAnimal63("king");
    }
    arena.animals=arena.animals.filter(a=>Number.isFinite(a.x)&&Number.isFinite(a.y));
    if(now>(arena.swap28At173||0)){ arena.swap28At173=now+1000; // v173載完換返新獸，唔使等下一隻
      for(const a of arena.animals){ const u=a.obj?.userData;
        if(u&&!u.ctl83?.arch&&modelReady28("species:"+u.arch173)){
          const ng=buildAnimal78(a.role,a.hue,arena.stage); ng.position.copy(a.obj.position);
          ng.rotation.copy(a.obj.rotation); view.scene.remove(a.obj); u.ctl83?.dispose?.();
          a.obj=ng; view.scene.add(ng); } } }
    { if(arena.animals.length<3&&arena.regularSpawned<arena.regularQuota){ if(!arena.emptySince95)arena.emptySince95=now;
        if(now-arena.emptySince95>900){ for(let i=arena.animals.length;i<3&&arena.regularSpawned<arena.regularQuota;i++)spawnArenaAnimal63(); arena.emptySince95=0; } }
      else arena.emptySince95=0;
      const warpLimit=arena.auto?8000:14000;
      for(const a of arena.animals){ const d=Math.hypot(a.x-h.x,a.y-h.y);
        const vis=d<260||arenaLos63(a.x,a.y,h.x,h.y);
        if(vis) a.unseenMs158=0; else a.unseenMs158=(a.unseenMs158||0)+dt*1000;
        if(d>900){ // v173只救真係走失嘅獸，唔再未見14秒就傳送去主角前面追人
          const wp=arenaSafeNearHero158(h,340,460,true);
          if(wp){ a.x=wp.x; a.y=wp.y; a.vx=0; a.vy=0; a.alerted=false; a.unseenMs158=0; arenaCollide63(a); } } }
      }
    if(now>arena.spawnAt&&arena.animals.length<aliveCap&&arena.regularSpawned<arena.regularQuota){
      const burstN=arena.stage>=4?2:1;
      for(let i=0;i<burstN&&arena.animals.length<aliveCap&&arena.regularSpawned<arena.regularQuota;i++) spawnArenaAnimal63();
      arena.spawnAt=now+Math.max(550,1300-arena.stage*75); }
    if(now>=(arena.overheatUntil164||0)&&now-(arena.lastShot||0)>180) arena.heat164=Math.max(0,(arena.heat164||0)-0.35*dt);
    arenaFire63(now);
    // 隨行奴隸／幫手：自動跟隨主角走位＋開槍射怪＋治療幫手回血
    if(arena.helpers&&arena.helpers.length){
      const healers=arena.helpers.filter(hf=>hf.kind==="healer").length;
      if(healers>0&&now>(arena.helperHealAt154||0)&&h.hp<h.maxhp){
        arena.helperHealAt154=now+6000;
        const healAmt=healers*5;
        h.hp=Math.min(h.maxhp,h.hp+healAmt);
        fxText78(h.x,h.y-70,`💚+${healAmt}`,"#46e6a0",18);
      }
      // 前排護衛陣：面向最近威脅（冇怪就面向主角方向），幫主角企前面擋子彈
      let guardAng=h.face, threatD=460;
      for(const a of arena.animals){
        if(a.dead) continue;
        const ad=Math.hypot(a.x-h.x,a.y-h.y);
        if(ad<threatD&&arenaLos63(h.x,h.y,a.x,a.y)){ threatD=ad; guardAng=Math.atan2(a.y-h.y,a.x-h.x); }
      }
      for(let hi=0;hi<arena.helpers.length;hi++){
        const hf=arena.helpers[hi];
        const span=Math.min(0.56,1.7/Math.max(1,arena.helpers.length-1));
        const slotAng=guardAng+(hi-(arena.helpers.length-1)/2)*span;
        const slotR=54+Math.floor(hi/3)*24;
        let tx=h.x+Math.cos(slotAng)*slotR, ty=h.y+Math.sin(slotAng)*slotR;
        if(!arenaLos63(h.x,h.y,tx,ty)){
          const tx2=h.x+Math.cos(slotAng)*34, ty2=h.y+Math.sin(slotAng)*34;
          if(arenaLos63(h.x,h.y,tx2,ty2)){ tx=tx2; ty=ty2; } else { tx=h.x; ty=h.y; }
        }
        const dHero=Math.hypot(h.x-hf.x,h.y-hf.y);
        const losHero=arenaLos63(hf.x,hf.y,h.x,h.y);
        const hdx=tx-hf.x, hdy=ty-hf.y, hd=Math.hypot(hdx,hdy);
        let vx=0, vy=0;
        hf.moving=hd>14;
        if(hf.moving){
          if(!arenaLos63(hf.x,hf.y,tx,ty)){
            const fd=arenaFlowDir83(hf,h,now);
            if(fd){ vx=fd.tx; vy=fd.ty; }
            else { vx=hdx/hd; vy=hdy/hd; }
          } else { vx=hdx/hd; vy=hdy/hd; }
          for(let hj=0;hj<arena.helpers.length;hj++){
            if(hj===hi) continue;
            const oh=arena.helpers[hj], sx=hf.x-oh.x, sy=hf.y-oh.y, sd=Math.hypot(sx,sy);
            if(sd>0.1&&sd<28){ vx+=sx/sd*0.45; vy+=sy/sd*0.45; }
          }
          const vL=Math.hypot(vx,vy)||1;
          const hsp=Math.min(h.speed*1.12,Math.max(hd*4.2,dHero>110?h.speed*1.08:0));
          const px=hf.x, py=hf.y;
          hf.x+=vx/vL*hsp*dt; hf.y+=vy/vL*hsp*dt;
          arenaCollide63(hf);
          const movedD=Math.hypot(hf.x-px,hf.y-py);
          if(movedD<hsp*dt*0.25&&dHero>56) hf.stuckMs=(hf.stuckMs||0)+dt*1000;
          else hf.stuckMs=Math.max(0,(hf.stuckMs||0)-dt*2000);
          hf.walkPhase+=dt*10;
        } else {
          hf.stuckMs=0;
        }
        // 防止幫手被迷宮牆隔開或走失：自動繞牆唔得就傳送返主角身邊
        if(dHero>300||(!losHero&&dHero>165&&(hf.stuckMs||0)>800)||(hf.stuckMs||0)>1300){
          const rp=arenaSafeHelperPos155(h,hi,arena.helpers.length);
          hf.x=rp.x; hf.y=rp.y; hf.stuckMs=0;
          burst78(hf.x,hf.y,0x7ef0ff,6,110);
        }
        // 搵最近有視線目標開槍協助主角（唔好對牆亂射）
        let best=null, bd=390;
        for(const a of arena.animals){
          if(a.dead) continue;
          const ad=Math.hypot(a.x-hf.x,a.y-hf.y);
          if(ad<bd&&arenaLos63(hf.x,hf.y,a.x,a.y)){ bd=ad; best=a; }
        }
        if(best){
          hf.face=Math.atan2(best.y-hf.y,best.x-hf.x);
          if(now>=hf.fireAt){
            hf.fireAt=now+Math.max(580,980-(hf.lv-1)*55);
            hf.lastShot=now;
            const col=0x46e6a0;
            const mesh=new THREE.Group();
            const core=new THREE.Mesh(new THREE.SphereGeometry(0.11,8,6),new THREE.MeshBasicMaterial({color:col}));
            mesh.add(core);
            const trail=new THREE.Mesh(new THREE.BoxGeometry(0.75,0.06,0.06),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:0.6}));
            trail.position.x=-0.38; mesh.add(trail); mesh.rotation.y=-hf.face;
            view.scene.add(mesh);
            const hdmg=Math.round((8+(hf.lv-1)*3)*(hf.kind==="hunter"?1.3:hf.kind==="healer"?0.75:1)*(0.85+0.15*arena.dmgMul)*(arena.gemMul158||1));
            arena.bullets.push({x:hf.x+Math.cos(hf.face)*22,y:hf.y+Math.sin(hf.face)*22,
              vx:Math.cos(hf.face)*760,vy:Math.sin(hf.face)*760,
              dmg:hdmg,pierce:0,splash:0,weapon:"assault",life:0.65,hit:new Set(),mesh,fromHelper:true});
          }
        } else if(hf.moving&&(vx||vy)){
          hf.face=Math.atan2(vy,vx);
        }
      }
    }
    // 動物助手/咆哮
    if(arena.petDps&&now>arena.petAt&&arena.animals.length){ arena.petAt=now+700;
      let near=null,nd=1e18; for(const a of arena.animals){const d=Math.hypot(a.x-h.x,a.y-h.y); if(d<nd){nd=d;near=a;}}
      if(near&&nd<520){ fxText78(near.x,near.y-60,"🐺","#cfe8ff",22);
        arenaDamage63(near,arena.petDps*arena.dmgMul*(arena.gemMul158||1),"assault",now); } }
    if(arena.roarLv&&now>arena.roarAt){ arena.roarAt=now+9000;
      fxText78(h.x,h.y-90,"🐻咆哮!","#ffb35c",22); burst78(h.x,h.y,0xffb35c,18,320);
      for(const a of arena.animals){ const d=Math.max(1,Math.hypot(a.x-h.x,a.y-h.y));
        if(d<280){ a.vx+=(a.x-h.x)/d*460; a.vy+=(a.y-h.y)/d*460; } } }
    for(const b of arena.bullets){ b.x+=b.vx*dt; b.y+=b.vy*dt; b.life-=dt;
      if(MAZE63.some(([x,y,w2,h2])=>b.x>x&&b.x<x+w2&&b.y>y&&b.y<y+h2)){ b.life=0; burst78(b.x,b.y,0xffffff,3,140); }
      for(const a of arena.animals){ if(a.dead||b.hit.has(a)) continue;
        if(Math.hypot(a.x-b.x,a.y-b.y)<a.r+6){ b.hit.add(a); arenaDamage63(a,b.dmg,b.weapon,now,b.y);
          if(b.splash){ burst78(b.x,b.y,0xff9a5c,12,300);
            for(const o of arena.animals) if(o!==a&&!o.dead&&Math.hypot(o.x-b.x,o.y-b.y)<b.splash)
              arenaDamage63(o,b.dmg*0.55,b.weapon,now); }
          if(b.pierce>0)b.pierce--; else b.life=0; break; } } }
    for(const b of arena.bullets) if(b.life<=0&&b.mesh){ view.scene.remove(b.mesh); b.mesh.geometry?.dispose?.(); b.mesh.material?.dispose?.(); b.mesh=null; } // v148真dispose唔累積GPU
    arena.bullets=arena.bullets.filter(b=>b.life>0);
    // 敵人行為：近距離／視線內先會發現主角，遠處只會巡邏；發現後先追擊/衝刺/吐毒/大招
    for(const a of arena.animals){ if(a.dead) continue;
      const dx=h.x-a.x,dy=h.y-a.y,d=Math.max(1,Math.hypot(dx,dy));
      const sightR=a.role==="king"?380:a.role==="elite"?320:280;
      const hearR=a.role==="king"?250:a.role==="elite"?210:175;
      const loseR=a.role==="king"?560:480;
      const hasLos=(d<sightR&&arenaLos63(a.x,a.y,h.x,h.y))||d<hearR;
      if(hasLos){
        if(!a.alerted){ a.alerted=true; fxText78(a.x,a.y-a.r-24,"!","#ffd166",20); }
        a.lastSeenAt=now;
      } else if(a.alerted&&now-(a.lastSeenAt||0)>3500){ // v173睇唔到3.5秒就唔追，唔再隔牆追到底
        a.alerted=false;
        a.wanderAng=Math.random()*Math.PI*2;
        a.wanderUntil=now+2000;
      }
      if(!a.alerted){
        if(now>(a.wanderUntil||0)){ a.wanderAng=Math.random()*Math.PI*2; a.wanderUntil=now+1800+Math.random()*2400; }
        const wsp=a.spd*(1-arena.slow)*0.42;
        const wtx=Math.cos(a.wanderAng||0), wty=Math.sin(a.wanderAng||0);
        const px=a.x, py=a.y;
        a.vx=(a.vx||0)*0.82+wtx*wsp*0.18; a.vy=(a.vy||0)*0.82+wty*wsp*0.18;
        a.x+=a.vx*dt; a.y+=a.vy*dt; arenaCollide63(a);
        if(Math.hypot(a.x-px,a.y-py)<Math.abs(wsp)*dt*0.25){ a.wanderAng=(a.wanderAng||0)+Math.PI*0.7+(Math.random()-0.5)*0.8; a.wanderUntil=now+1400; }
        continue;
      }
      let sp=a.spd*(1-arena.slow), tx=dx/d, ty=dy/d;
      if(a.role==="fast"&&d>130){ const oa=Math.atan2(dy,dx)+a.orbit*0.55; tx=Math.cos(oa); ty=Math.sin(oa); } // 包圍繞側
      if(a.role==="dash"&&d<320&&d>130&&now>a.dashAt&&!a.teleUntil){ a.teleUntil=now+600; a.teleAng=Math.atan2(dy,dx); }
      if(a.teleUntil&&now>=a.teleUntil){ a.teleUntil=0; a.dashAt=now+2600;
        a.vx=Math.cos(a.teleAng)*460; a.vy=Math.sin(a.teleAng)*460; }
      if(a.role==="spitter"){ if(d<270){ tx=-dx/d; ty=-dy/d; } else if(d<380){ tx=-dy/d*a.orbit; ty=dx/d*a.orbit; }
        if(d<440&&now>a.spitAt&&arenaLos63(a.x,a.y,h.x,h.y)){ a.spitAt=now+2100;
          const mesh=new THREE.Mesh(new THREE.SphereGeometry(0.24,10,8),
            new THREE.MeshBasicMaterial({color:0xa8e063})); view.scene.add(mesh);
          arena.eproj.push({x:a.x,y:a.y,vx:dx/d*330,vy:dy/d*330,dmg:a.dmg,life:2.2,mesh}); } }
      if(a.role==="king"){ const ph=a.hp/a.maxhp;
        if((ph<0.66&&!a.ph1)||(ph<0.33&&!a.ph2)){ if(ph<0.33)a.ph2=1; else a.ph1=1; a.spd*=1.14;
          for(let i=0;i<2;i++) spawnArenaAnimal63("fast",true);
          fxText78(a.x,a.y-110,"👑獸王變招·召喚!","#ff5f7e",26); arena.shake=Math.max(arena.shake,9); }
        if(d<430&&now>a.slamAt&&!a.slamTeleUntil){ a.slamTeleUntil=now+900; a.slamX=h.x; a.slamY=h.y; }
        if(a.slamTeleUntil&&now>=a.slamTeleUntil){ a.slamTeleUntil=0; a.slamAt=now+5200;
          burst78(a.slamX,a.slamY,0xff5f7e,36,460); arena.shake=Math.max(arena.shake,12);
          if(Math.hypot(h.x-a.slamX,h.y-a.slamY)<190&&now>=arena.invulnUntil) hurtHero78(Math.round(18*(arena.stageDmgScale||1)),now);
          if(navigator.vibrate) navigator.vibrate(60); } }
      if(a.role==="elite"&&d<380&&now>a.slamAt&&!a.slamTeleUntil){ a.slamTeleUntil=now+800; a.slamX=h.x; a.slamY=h.y; }
      if(a.role==="elite"&&a.slamTeleUntil&&now>=a.slamTeleUntil){ a.slamTeleUntil=0; a.slamAt=now+6500;
        burst78(a.slamX,a.slamY,0xe3c8ff,28,420); arena.shake=Math.max(arena.shake,10);
        if(Math.hypot(h.x-a.slamX,h.y-a.slamY)<160&&now>=arena.invulnUntil) hurtHero78(Math.round(14*(arena.stageDmgScale||1)),now); }
      if(a.role==="healer"){ if(now>a.healAt){ a.healAt=now+1800;
          for(const o of arena.animals) if(o!==a&&!o.dead&&Math.hypot(o.x-a.x,o.y-a.y)<200)
            o.hp=Math.min(o.maxhp,o.hp+8); }
        if(d<240) sp*=-0.55; }
      // v83 繞牆：只喺警戒追擊時先繞牆搵主角
      if(a.role!=="spitter"&&a.role!=="healer"){
        const fd=arenaFlowDir83(a,h,now);
        if(fd){ tx=fd.tx; ty=fd.ty; } } // v173繞牆唔再加速12%
      a.vx=(a.vx||0)*0.82+tx*sp*0.18; a.vy=(a.vy||0)*0.82+ty*sp*0.18;
      // v83 防停滯：想行但實際郁得慢（頂牆/俾獸群擠），切線推一把+短暫加速
      const spdNow83=Math.hypot(a.vx,a.vy);
      if(d>90&&spdNow83<Math.abs(sp)*0.35&&now>(a.unstick83||0)){ a.unstick83=now+900;
        const side83=a.orbit||1;
        a.vx+=-ty*sp*0.8*side83; a.vy+=tx*sp*0.8*side83; }
      a.x+=a.vx*dt; a.y+=a.vy*dt; arenaCollide63(a);
      if(d<a.r+h.r+4&&now>a.atkAt&&now>=arena.invulnUntil){ a.atkAt=now+900;
        hurtHero78(a.dmg,now); h.x+=dx/d*24; h.y+=dy/d*24; arenaCollide63(h);
        if(arena.thorns) arenaDamage63(a,arena.thorns,"heavy",now); } }
    // 動物互相分離，潮水唔疊成一嚿
    for(let i=0;i<arena.animals.length;i++) for(let j=i+1;j<arena.animals.length;j++){
      const A=arena.animals[i],B=arena.animals[j]; if(A.dead||B.dead) continue;
      const dx=B.x-A.x,dy=B.y-A.y,d=Math.hypot(dx,dy),min=(A.r+B.r)*0.82;
      if(d>0.1&&d<min){ const push=(min-d)/d*0.32; A.x-=dx*push; A.y-=dy*push; B.x+=dx*push; B.y+=dy*push; } }
    for(const a of arena.animals) if(a.dead){ if(a.obj){ a.obj.userData.ctl83?.dispose(); view.scene.remove(a.obj); a.obj=null; } for(const mk of ["teleMesh","slamMesh"]) if(a[mk]){ view.scene.remove(a[mk]); a[mk].geometry?.dispose?.(); a[mk].material?.dispose?.(); a[mk]=null; } } // v148死獸連預警mesh一齊清
    arena.animals=arena.animals.filter(a=>!a.dead);
    for(const p of arena.eproj){ p.x+=p.vx*dt; p.y+=p.vy*dt; p.life-=dt;
      if(MAZE63.some(([x,y,w2,h2])=>p.x>x&&p.x<x+w2&&p.y>y&&p.y<y+h2)) p.life=0;
      if(p.life>0&&arena.helpers&&arena.helpers.length){
        for(const hf of arena.helpers){
          if(Math.hypot(hf.x-p.x,hf.y-p.y)<hf.r+14){
            p.life=0;
            burst78(p.x,p.y,0x7ef0ff,5,130);
            fxText78(hf.x,hf.y-42,"🛡️擋彈","#7ef0ff",15);
            break;
          }
        }
      }
      if(p.life>0&&Math.hypot(h.x-p.x,h.y-p.y)<h.r+10){ p.life=0;
        if(now>=arena.invulnUntil) hurtHero78(p.dmg,now); } }
    for(const p of arena.eproj) if(p.life<=0&&p.mesh){ view.scene.remove(p.mesh); p.mesh.geometry?.dispose?.(); p.mesh.material?.dispose?.(); p.mesh=null; }
    arena.eproj=arena.eproj.filter(p=>p.life>0);
    const st=arenaEnsure63(), magnetR=200*arena.magnetMul;
    for(const dr of arena.drops){ const d=Math.hypot(h.x-dr.x,h.y-dr.y);
      if(d<magnetR){ dr.x+=(h.x-dr.x)*dt*5.5; dr.y+=(h.y-dr.y)*dt*5.5; }
      if(d<42&&!dr.got){ dr.got=true;
        if(dr.kind==="xp"){ arena.xp+=dr.amt; }
        else { const b98=window.__aenoMat98; // v98單一池橋接,橋未載入fail-closed amt0唔另開120
          const curGot=b98?b98.earnedToday():0;
          if(b98) st.got=curGot;
          const amt=b98&&curGot<120?b98.grantArena(Math.round(dr.amt)):0;
          if(b98&&amt>0) st.got=b98.earnedToday();
          if(amt>0){ const lim=dr.kind==="gold"?999999:cap();
            const raw=S.res[dr.kind]+amt; if(raw>lim)S.overflow[dr.kind]=(S.overflow[dr.kind]||0)+(raw-lim);
            S.res[dr.kind]=Math.min(lim,raw); save(); }
          fxText78(h.x,h.y-58,amt>0?`+${amt} ${dr.kind}`:"材料池已滿(明日重置)",amt>0?"#46e6a0":"#ffd166",15); } } }
    for(const dr of arena.drops) if(dr.got&&dr.mesh){ view.scene.remove(dr.mesh); dr.mesh.geometry?.dispose?.(); dr.mesh.material?.dispose?.(); dr.mesh=null; }
    arena.drops=arena.drops.filter(d2=>!d2.got);
    if(arena.xp>=arena.xpNeed){ arena.xp-=arena.xpNeed; arena.level++;
      arena.xpNeed=Math.round(6+arena.level*4.5); arenaChoice63(); }
    if(h.hp<=0) return endArena63(true,"dead");
    const allSpawned152=arena.regularSpawned>=arena.regularQuota&&arena.elitesSpawned>=arena.eliteQuota&&(!arena.isBossStage||arena.kingSpawned);
    const stageCleared153=allSpawned152&&arena.animals.length===0&&(!arena.isBossStage||arena.kingDead);
    if(stageCleared153){
      // 先留0.75秒俾爆炸特效播放＋畫面清走大佬屍體＋HUD更新為「剩餘0隻」，唔再睇到隻大佬仲企喺度就彈過關
      if(!arena.clearAt153) arena.clearAt153=now;
      if(now-arena.clearAt153>=750&&!arena.paused) return endArena63(false,"clear");
    } else arena.clearAt153=0;
    if(arena.elapsed>=CHAPTER78) return endArena63(false,"clear");
  }
  renderArena78(now,dt);
  const st2=arenaEnsure63(), remain=Math.max(0,CHAPTER78-arena.elapsed);
  const mm=Math.floor(remain/60), ss=String(Math.floor(remain%60)).padStart(2,"0");
  const leftMonsters152=Math.max(0,arena.quota-arena.kills);
  arena.wrap.querySelector("#arenaInfo63").textContent=
    `${view.pal.label} 第${arena.stage}關${arena.isBossStage?"(大佬)":""} · 剩餘${leftMonsters152}隻 ⏱${mm}:${ss}${arena.novice99&&arena.elapsed<60?` 🛡️新手保護${Math.ceil(60-arena.elapsed)}秒`:""} 擊倒${arena.kills} 🔥${Math.round((arena.heat164||0)*100)}% 🎯${arena.weak164||0} ❤️${Math.max(0,Math.ceil(h.hp))}${arena.helpers?.length?` 🤝${arena.helpers.length}`:""}${arena.gemSocketed158?` 💎×${(arena.gemMul158||1).toFixed(2)}`:""} Lv.${arena.level} 材料${st2.got}/120${st2.got>=120?"(已滿)":""} ◈${previewSimAeno("arena",arena.aenoUnits79||0).toFixed(6)}`;
  { const el96=arena.wrap.querySelector("#arenaDir96"); let near96=null,nd96=1e18;
    for(const a of arena.animals){const d=Math.hypot(a.x-h.x,a.y-h.y);if(d<nd96){nd96=d;near96=a;}}
    if(el96){ if(near96){ const ang=Math.atan2(near96.y-h.y,near96.x-h.x);
      const arrow=["➡️","↘️","⬇️","↙️","⬅️","↖️","⬆️","↗️"][Math.round(((ang+Math.PI*2)%(Math.PI*2))/(Math.PI/4))%8];
      el96.textContent=`${arrow} ${near96.role==="king"?"👑獸王":near96.role==="elite"?"⭐精英":"最近獸"} ${Math.round(nd96/26)}米 · 場上${arena.animals.length}隻（餘${leftMonsters152}）`; }
      else el96.textContent=leftMonsters152===0?"✅ 全清！過關結算…":"🐺 剩餘獸群嚟緊…"; } }
  arena.wrap.querySelector("#arenaHp78").style.width=Math.max(0,h.hp/h.maxhp*100)+"%";
  arena.wrap.querySelector("#arenaXp78").style.width=Math.min(100,arena.xp/arena.xpNeed*100)+"%";
  const dashBtn=arena.wrap.querySelector("#arenaDash63");
  const dashLeft=Math.max(0,arena.dashCdUntil-now), dashTotal=4000*arena.dashCdMul;
  dashBtn.style.setProperty("--cd",dashLeft>0?String(100-dashLeft/dashTotal*100):"100");
  dashBtn.classList.toggle("cooling",dashLeft>0);
  for(const [id,until,total] of [["#arenaNova78",arena.novaCdUntil,12000],["#arenaShield78",arena.shieldCdUntil,18000]]){
    const b=arena.wrap.querySelector(id), left=Math.max(0,until-now);
    b.style.setProperty("--cd",left>0?String(100-left/total*100):"100"); b.classList.toggle("cooling",left>0); } }
function hurtHero78(rawDmg,now){ const h=arena.hero;
  let dmg=Math.max(1,Math.round(rawDmg*(1-security58().def)*arena.defMul));
  if(arena.novice99&&arena.elapsed<60&&h.hp-dmg<1){ dmg=Math.max(0,Math.ceil(h.hp)-1); // v99新手保護60秒:血唔跌穿1,唔死;獎勵封頂不變唔刷
    if(dmg<=0){ fxText78(h.x,h.y-48,"🛡️新手保護","#7ef0ff",17); return; } }
  h.hp-=dmg; arena.heroFlashUntil=now+170; arena.invulnUntil=Math.max(arena.invulnUntil||0,now+450); arena.shake=Math.max(arena.shake,7);
  fxText78(h.x,h.y-48,"-"+dmg,"#ff8fa3",18); burst78(h.x,h.y,0xff5f7e,8,220); window.AenoMiniFX?.hurtFlash();
  if(navigator.vibrate) navigator.vibrate(28); }
const _v78=new THREE.Vector3();
function renderArena78(now,dt){ const view=arena.view,h=arena.hero;
  // 固定斜50°俯視鏡頭平滑跟主角（等角感，唔轉方向唔暈）
  arena.camX+=(h.x-arena.camX)*Math.min(1,dt*7+0.08);
  arena.camY+=(h.y-arena.camY)*Math.min(1,dt*7+0.08);
  const cx=a3x78(arena.camX), cz=a3z78(arena.camY);
  arena.shake=Math.max(0,arena.shake-dt*30);
  const shx=arena.shake?(Math.random()-0.5)*arena.shake*0.03:0,
        shy=arena.shake?(Math.random()-0.5)*arena.shake*0.02:0;
  const dist=36, elev=52*Math.PI/180; // v161鏡頭拉遠睇更大地圖
  view.camera.position.set(cx+shx,Math.sin(elev)*dist,cz+Math.cos(elev)*dist+shy);
  view.camera.lookAt(cx,0,cz-1.2);
  // 主角動畫：跑步擺腿/擺臂、射擊槍口、受傷閃、閃避殘影感
  const ho=view.heroObj, bob=arena.moving?Math.abs(Math.sin(arena.walkPhase))*0.14:Math.sin(now/480)*0.03;
  ho.position.set(a3x78(h.x),bob,a3z78(h.y)); ho.rotation.y=-h.face;
  const sw=arena.moving?Math.sin(arena.walkPhase)*0.75:0, u=ho.userData;
  u.legL.rotation.z=sw; u.legR.rotation.z=-sw; u.armL.rotation.z=-sw*0.8;
  u.gun.position.x=0.42+(now-arena.lastShot<70?-0.09:0);
  ho.visible=!(now<arena.heroFlashUntil&&Math.floor(now/45)%2===0);
  ho.scale.setScalar(now<arena.dashUntil?1.06:1);
  if(arena.helpers) for(const hf of arena.helpers){ if(!hf.mesh) continue;
    const hu=hf.mesh.userData;
    const hbob=hu.ctl83?0:(hf.moving?Math.abs(Math.sin(hf.walkPhase))*0.1:Math.sin(now/520+hf.x)*0.02);
    hf.mesh.position.set(a3x78(hf.x),hbob,a3z78(hf.y)); hf.mesh.rotation.y=-hf.face;
    if(hu.ctl83){ hu.ctl83.play(hf.moving?"walk":"idle"); hu.ctl83.update(dt); }
    else if(hu.legL&&hu.legR){ const hsw=hf.moving?Math.sin(hf.walkPhase)*0.65:0; hu.legL.rotation.z=hsw; hu.legR.rotation.z=-hsw; }
    if(hu.gun) hu.gun.position.x=0.32+(now-hf.lastShot<70?-0.07:0);
    if(hu.label) hu.label.quaternion.copy(view.camera.quaternion); }
  for(const a of arena.animals){ if(!a.obj) continue;
    const spd=Math.hypot(a.vx,a.vy), ph=now/130+a.phase;
    a.obj.position.set(a3x78(a.x),Math.abs(Math.sin(ph))*Math.min(0.16,spd*0.001),a3z78(a.y));
    if(spd>8) a.obj.rotation.y=-Math.atan2(a.vy,a.vx);
    const legs=a.obj.userData.legs, lsw=Math.sin(ph)*Math.min(0.8,spd*0.006);
    legs.forEach((leg,i)=>leg.rotation.z=(i%2?lsw:-lsw));
    if(a.obj.userData.ctl83){ const c=a.obj.userData.ctl83; // v83 狼骨骼clip跟速度
      c.play(spd>55?"run":"walk"); c.update(dt); }
    const flash=now-a.flash<95;
    a.obj.userData.bodyMat.emissive?.setHex(flash?0xaa2233:0x000000);
    a.obj.scale.setScalar(a.obj.userData.baseScale*(flash?1.07:1));
    const bar=a.obj.userData.bar; bar.quaternion.copy(view.camera.quaternion);
    { const ring159=a.obj.userData.ring159;
      if(ring159&&(a.role==="king"||a.role==="elite")){ const on159=window.AenoMiniFX?.tier()!=="off";
        ring159.visible=on159; const p159=(a.role==="king"?2.1:1.65)+Math.sin(now/230)*.24; // v160光環加大
        ring159.scale.set(p159,p159,1); ring159.material.opacity=.55+Math.sin(now/230)*.3; } }
    const fg=a.obj.userData.fg, ratio=Math.max(0,a.hp/a.maxhp);
    fg.scale.x=Math.max(0.01,ratio); fg.position.x=-0.72*(1-ratio);
    bar.visible=ratio<0.999||a.role==="king"||a.role==="elite";
    // 預警：突進紅線＋精英/獸王紅圈
    if(!a.teleMesh){ a.teleMesh=new THREE.Mesh(new THREE.PlaneGeometry(12,0.5),
        new THREE.MeshBasicMaterial({color:0xff3c50,transparent:true,opacity:0.55,depthWrite:false}));
      a.teleMesh.rotation.x=-Math.PI/2; a.teleMesh.position.y=0.06; view.scene.add(a.teleMesh); }
    if(a.teleUntil){ a.teleMesh.visible=true;
      a.teleMesh.position.set(a3x78(a.x+Math.cos(a.teleAng)*160),0.06,a3z78(a.y+Math.sin(a.teleAng)*160));
      a.teleMesh.rotation.z=-a.teleAng; } else a.teleMesh.visible=false;
    if(!a.slamMesh){ a.slamMesh=new THREE.Mesh(new THREE.RingGeometry(0.82,1,40),
        new THREE.MeshBasicMaterial({color:0xff3c50,transparent:true,opacity:0.8,depthWrite:false,side:THREE.DoubleSide}));
      a.slamMesh.rotation.x=-Math.PI/2; a.slamMesh.position.y=0.07; view.scene.add(a.slamMesh); }
    if(a.slamTeleUntil){ const R=(a.role==="king"?190:160)*ARENA_SC78;
      a.slamMesh.visible=true; a.slamMesh.scale.setScalar(R*(0.75+0.25*Math.sin(now/70)));
      a.slamMesh.position.set(a3x78(a.slamX),0.07,a3z78(a.slamY)); } else a.slamMesh.visible=false; }
  for(const b of arena.bullets) if(b.mesh) b.mesh.position.set(a3x78(b.x),1.55,a3z78(b.y));
  for(const p of arena.eproj) if(p.mesh){ p.mesh.position.set(a3x78(p.x),1.1+Math.sin(now/90)*0.12,a3z78(p.y)); }
  for(const dr of arena.drops) if(dr.mesh){ dr.mesh.position.set(a3x78(dr.x),0.55+Math.sin(now/220+dr.x)*0.14,a3z78(dr.y));
    dr.mesh.rotation.y=now/260; }
  // 粒子爆開（死亡/命中/新星）
  arena.particles=arena.particles.filter(p=>now-p.t<p.life);
  if(!arena.pPoints){ arena.pGeo=new THREE.BufferGeometry();
    arena.pGeo.setAttribute("position",new THREE.BufferAttribute(new Float32Array(420*3),3));
    arena.pGeo.setAttribute("color",new THREE.BufferAttribute(new Float32Array(420*3),3));
    arena.pPoints=new THREE.Points(arena.pGeo,new THREE.PointsMaterial({size:0.36,vertexColors:true,transparent:true,opacity:0.95}));
    arena.pPoints.frustumCulled=false; view.scene.add(arena.pPoints); }
  { const pos=arena.pGeo.attributes.position.array,col=arena.pGeo.attributes.color.array,c=new THREE.Color();
    arena.particles.forEach((p,i)=>{ const age=(now-p.t)/1000;
      pos[i*3]=a3x78(p.x+p.vx*age); pos[i*3+1]=Math.max(0.15,p.z+p.vz*age-3.4*age*age); pos[i*3+2]=a3z78(p.y+p.vy*age);
      c.setHex(p.color); col[i*3]=c.r; col[i*3+1]=c.g; col[i*3+2]=c.b; });
    arena.pGeo.setDrawRange(0,arena.particles.length);
    arena.pGeo.attributes.position.needsUpdate=true; arena.pGeo.attributes.color.needsUpdate=true; }
  // 季節雪/花瓣跟鏡頭漂
  view.snow.position.set(cx,-((now/900)%16),cz);
  if(view.sun&&view.sun.castShadow){ view.sun.target.position.set(cx,0,cz); view.sun.position.set(cx+32,17,cz); }
  if(view.sky141){ view.sky141.position.set(cx,0,cz); if(view.sky141.material?.uniforms?.uTime) view.sky141.material.uniforms.uTime.value=now*0.001; } // v141影跟主角+雲郁
  view.renderer.render(view.scene,view.camera);
  // 傷害數字HTML投影（唔疊名牌）
  const fxBox=arena.wrap.querySelector("#arenaFx78");
  arena.fx=arena.fx.filter(f=>now-f.t<780);
  while(fxBox.children.length<arena.fx.length){ const d=document.createElement("div");
    d.className="arenaFxNum78"; fxBox.appendChild(d); }
  [...fxBox.children].forEach((el,i)=>{ const f=arena.fx[i];
    if(!f){ el.style.display="none"; return; }
    _v78.set(a3x78(f.x),2.3+(now-f.t)/420,a3z78(f.y)).project(view.camera);
    el.style.display="block";
    el.style.left=((_v78.x*0.5+0.5)*innerWidth)+"px";
    el.style.top=((-_v78.y*0.5+0.5)*innerHeight)+"px";
    el.style.color=f.col; el.style.fontSize=f.size+"px";
    el.style.opacity=String(1-(now-f.t)/780); el.textContent=f.txt; }); }
function endArena63(dead,reason){ if(!arena||arena.over) return; arena.over=true; arena.settled=true; arena.wrap.querySelector("#arenaChoice63")?.classList.add("hidden"); // v98結算唔疊面板:arena-open82留到cleanup先除
  // 立即同步HUD與最後一幀畫面，確保結算卡出現時唔再停喺舊血量/舊怪數/死前大佬影格
  try{
    const h=arena.hero, stHud=arenaEnsure63(), leftHud=Math.max(0,arena.quota-arena.kills);
    const remainHud=Math.max(0,CHAPTER78-arena.elapsed), mmHud=Math.floor(remainHud/60), ssHud=String(Math.floor(remainHud%60)).padStart(2,"0");
    const infoEl=arena.wrap.querySelector("#arenaInfo63");
    if(infoEl) infoEl.textContent=`${arena.view.pal.label} 第${arena.stage}關${arena.isBossStage?"(大佬)":""} · 剩餘${leftHud}隻 ⏱${mmHud}:${ssHud} 擊倒${arena.kills} ❤️${Math.max(0,Math.ceil(h.hp))} Lv.${arena.level} 材料${stHud.got}/120${stHud.got>=120?"(已滿)":""} ◈${previewSimAeno("arena",arena.aenoUnits79||0).toFixed(6)}`;
    const dirEl=arena.wrap.querySelector("#arenaDir96");
    if(dirEl) dirEl.textContent=reason==="clear"?"✅ 全清通關！":dead?"💀 挑戰失敗":"🏹 關卡結算";
    renderArena78(performance.now(),0.016);
  }catch{}
  const kills=arena.kills, stage=arena.stage||1, st=arenaEnsure63();
  const mins=Math.floor(arena.elapsed/60), secs=String(Math.floor(arena.elapsed%60)).padStart(2,"0");
  const matGain=Math.max(0,st.got-arena.matGot0);
  const survival99=Math.min(CHAPTER78,Math.floor(arena.elapsed)); arena.survival99=survival99;
  const score=kills+(reason==="clear"?160:0)+arena.level*8+Math.max(0,Math.round(arena.hero.hp))
    +Math.floor(survival99/6); // v99評級睇存活:存活每6秒+1分,捱足10分鐘+100,唔再淨靠擊倒
  const grade=reason==="clear"&&score>=260?"S":score>=220?"A":score>=160?"B":"C"; arena.grade99=grade;
  st.kills+=kills; st.best=Math.max(st.best,reason==="clear"?stage:Math.max(0,stage-1));
  if(reason==="clear"){ st.maxStage=Math.max(st.maxStage||1,stage+1); st.stage=stage+1; }
  st.bestGrade78=st.bestGrade78&&"SABC".indexOf(st.bestGrade78)<"SABC".indexOf(grade)?st.bestGrade78:grade;
  st.chapters78=(st.chapters78||0)+(reason==="clear"?1:0);
  const led79=issueSimAeno("arena",arena.aenoUnits79||0); // v79結算入模擬帳：每日射擊場上限1.0、入碎片路合計2.0、總上限10、配額派完先減半
  st.aenoToday79=led79.routeIssued; save();
  const box=arena.wrap.querySelector("#arenaSettle78"); // v99結算卡簡化:評級+存活/擊倒+材料/AENO三行,唔再長篇
  box.innerHTML=`<div class="arenaSettleCard78">
    <h2>${reason==="clear"?`🏆 第${stage}關通關`:dead?"💀 挑戰失敗":"🏹 關卡結算"} <span class="arenaGrade78">${grade}</span></h2>
    <p>存活 <b>${mins}:${secs}</b> · 擊倒 <b>${kills}/${arena.quota}</b> · 第${stage}關 · Lv.${arena.level}</p>
    <p>材料 +<b>${matGain}</b>（${matGain===0&&st.got>=120?"今日共用池 120/120 已滿，明日重置":`今日${st.got}/120`}）· ◈AENO模擬 +<b>${led79.amount.toFixed(6)}</b>（真AENO仍0）</p>
    <div style="margin:8px 0"><b>返城建議</b>${coachTips164({dead,wallLow:arena.hero.hp/arena.hero.maxhp<0.25,weakShots:arena.shots>8&&!(arena.weak164)}).map((t,i)=>`<button data-coach164="${i}" style="display:block;width:100%;min-height:48px;margin-top:6px;border-radius:12px;border:${i===0?"2px solid #46e6a0":"1px solid #556"};background:${i===0?"#173d2c":"#1a2548"};color:#fff;font-size:15px;font-weight:800">${t.label}</button>`).join("")}</div>
    <div class="arenaSettleBtns78">${reason==="clear"?`<button id="arenaNext152" style="background:linear-gradient(92deg,#46e6a0,#ffd76a);color:#091322;font-weight:800">➡️ 下一關（第${stage+1}關）</button>`:""}<button id="arenaAgain78">🔁 再玩第${stage}關</button>
    <button id="arenaLeave78">🏠 返領地</button></div></div>`;
  box.classList.remove("hidden"); window.AenoFX121?.celebrate(box.querySelector(".arenaSettleCard78")); window.AenoFX121?.pop(box.querySelector(".arenaGrade78"),1.25); // v121 GSAP結算卡彈入
  const cleanup=()=>{ document.body.classList.remove("arena-open82"); removeEventListener("resize",arena.resize);
    removeEventListener("keydown",arena.keyDown); removeEventListener("keyup",arena.keyUp);
    if(arena.helpers) for(const hf of arena.helpers) try{ hf.mesh?.userData?.ctl83?.dispose?.(); }catch{}
    try{ arena.view.renderer.dispose(); arena.view.renderer.forceContextLoss?.(); }catch{} dispatchEvent(new Event("resize"));
    arena.wrap.remove(); arena=null; render(); };
  { const tips164=coachTips164({dead,wallLow:arena.hero.hp/arena.hero.maxhp<0.25,weakShots:arena.shots>8&&!(arena.weak164)});
    box.querySelectorAll("[data-coach164]").forEach(b=>b.onclick=()=>{ cleanup(); tips164[+b.dataset.coach164].go(); }); }
  box.querySelector("#arenaLeave78").onclick=cleanup;
  box.querySelector("#arenaAgain78").onclick=()=>{ cleanup(); startArena63(stage); };
  const nextBtn=box.querySelector("#arenaNext152"); if(nextBtn) nextBtn.onclick=()=>{ cleanup(); startArena63(stage+1); }; }

load(); buildUI();
setInterval(()=>{ try{claimAvatarTile98()}catch(e){} },300);
// v126恢復v98被行尾註解吞走嘅開機串,逐件try唔好一件壞晒全場
try{rebuildWorkerVisuals60(true)}catch(e){console.warn(e)}
setInterval(()=>{try{rebuildWorkerVisuals60()}catch(e){}},3000);
setTimeout(()=>{try{render()}catch(e){console.warn(e)}},0);
try{waitBridge()}catch(e){console.warn(e)}
try{bindPlacementInput()}catch(e){console.warn(e)}
setTimeout(()=>{try{updateShadow3D()}catch(e){}},800);
setInterval(()=>{try{updateShadow3D()}catch(e){}},15000);
setInterval(()=>{try{updateLabels68()}catch(e){}},1000);
try{updateLabels68()}catch(e){}
{ let n70=0; const iv70=setInterval(()=>{ try{ if(rebuildDnaProto70()||++n70>40) clearInterval(iv70); }catch(e){clearInterval(iv70)} },500); }
setInterval(()=>{ try{autoClaimContracts63();refreshClaimBtn73();}catch(e){} // v63 每日3契約順手完成即自動領
  // 發音冷卻倒數即時顯示
  const _pf=bodyEl&&bodyEl.querySelector("#pronFeedback"), _cd=Math.ceil(((S.learn.pronCdUntil||0)-Date.now())/1000);
  if(_pf&&_cd>0) _pf.textContent=`❌ 冷卻中，${_cd}秒後再試（撳🔊聽清楚先打）`;
  updateEdgeHint47(); updateWallRing47(); produce(1/60); refreshTaskRes68(); S.lastSettledAt=Math.max(S.lastSettledAt||0,Date.now()); checkResearch(); checkUpgrades88(); robotCollect(); {const days=Math.floor((Date.now()-(S.dna.lastAt||Date.now()))/86400000); if(days>=1){const add=Math.min(days,14); S.dna.lastAt=(S.dna.lastAt||Date.now())+days*86400000; S.dna.points+=add; save(); toast34(`🧬 DNA周期到：+${add}點（100遊戲年=現實1日，每日一代）`);}} checkTideCycle(); assistantTick(); save();
  // v53 面板唔好每秒重建DOM（掣會detach撳唔到）：4秒一次＋啱啱撳過就等
  if(Date.now()-(window.__aenoLastInteract53||0)>3000&&Date.now()-(window.__aenoLastRender53||0)>4000){
    window.__aenoLastRender53=Date.now();
    if(panel.classList.contains("open")&&document.activeElement?.id!=="pronInput") render();
    if(techSheet&&techSheet.classList.contains("open")) renderTechSheet(); } },1000);
window.__aenoCore34=()=>({wallPct:S.wallPct,testPts:mainState.testPts,tideWins:S.tideWins,lv:{...S.lv},placed:S.placed.length,built:S.built,
  assistant:{mode:assistMode(),trips:S.assistant.trips,built:S.assistant.built,upgraded:S.assistant.upgraded,log:[...S.assistant.log]}});
// 驗收鉤子：自動化測試行完整建造流程（正常遊玩唔用）
// v55 ?test=1只限localhost，公開網站唔開
if(TEST_MODE) window.__aenoBuild35={open:openBuildSheet,choose:startPlacing,move:moveGhost,confirm:confirmPlacing,tech:openTechSheet,research:startResearch,era:()=>currentEra().name,assistantMode:setAssistantMode,assistantTick,assistantOffline,
  explore:exploreTile,tideCycle:checkTideCycle,startTide,arena63:startArena63,arenaState63:()=>arena?{stage:arena.stage,maxStage:(arenaEnsure63().maxStage||1),quota:arena.quota,remaining:Math.max(0,arena.quota-arena.kills),helpers:arena.helpers?.length||0,gemSocketed:!!arena.gemSocketed158,gemPower:arena.gemPower158||0,gemMul:arena.gemMul158||1,round:arena.round,kills:arena.kills,shots:arena.shots,hero:{x:Math.round(arena.hero.x),y:Math.round(arena.hero.y),hp:Math.round(arena.hero.hp),maxhp:arena.hero.maxhp},animals:arena.animals.length,queue:arena.queue,weapon:arena.weapon,moved:Math.round(arena.moved),auto:arena.auto,combo:arena.combo,dashCd:Math.max(0,arena.dashCdUntil-performance.now()),particles:arena.particles.length,over:arena.over,elapsed:Math.round(arena.elapsed),level:arena.level,skills:{...arena.skills},skillPool78:SKILLS78.length,season78:arena.view.season,objects78:arena.view.scene.children.length,drawCalls83:arena.view.renderer.info.render.calls,tris83:arena.view.renderer.info.render.triangles,wolf83:arena.animals.filter(a=>a.obj?.userData.ctl83).length,settled:arena.settled,heat164:arena.heat164||0,weak164:arena.weak164||0,novice99:arena.novice99,grade99:arena.grade99,survival99:arena.survival99}:null,arenaTest78:{gainXp:n=>{if(arena)arena.xp+=n;},setElapsed:n=>{if(arena){arena.elapsed=n;arena.clockMs98=n*1000;}},spawnKing:()=>arena&&spawnArenaAnimal63('king'),spawnElite:()=>arena&&spawnArenaAnimal63('elite'),hurt:n=>arena&&hurtHero78(n,performance.now())},bottlenecks63,contracts63:()=>{try{return dailyEnsure57()}catch(e){return null}},claim:claimTile,claimAvatar98:claimAvatarTile98,avatarTile98:()=>avatarTile98,selectTile74,tileState74,findFreeSpot,voiceCmd74,startVoice75,assistantPlan75,desiredCounts75,rebalanceWorkers75,assistantWork,manualUpgrade72,lvList75,openMaster74,tileAt74,tileSel74:()=>tileSel74,grid74:()=>({tile:TILE74,shadowSize:shadow3D?shadow3D.geometry.parameters.width:null,claimKey:claimMarkKey,claimPos:claimMark?[claimMark.position.x,claimMark.position.z]:null,selectKey:selectMarkKey74,selectPos:selectMark74?[selectMark74.position.x,selectMark74.position.z]:null}),setWorkerJob,autoWorkers,blackholeStep,bhBlocker,rates,signature166,sawProcessMul166,focusMul166,forestTile166,adjBonus58,claimPreview,cycleClaim,trade:tradeRes,valid:validSpot,shadow:()=>!!shadow3D,
  guardian171:()=>({guardian:S.guardian171,gate:S.guardianGate171,sync:guardianSync171(),tame:tide&&tide.tame171?tide.tame171.stage:null}),tide171:()=>tide?{kills:tide.kills,total:tide.total,spawned:tide.spawned,wall:tide.wall,beasts:tide.beasts.map(x=>({sx:x.sx,sy:x.sy,sr:x.sr,hp:Math.round(x.hp),maxhp:x.maxhp,king:!!x.king}))}:null,dna70:()=>({gen:S.dna.gen,genome:dnaGenomeCurrent70(),text:dnaGenomeText70(),history:S.dna.traits.map(t=>({gen:t.gen,genome:t.genome||null}))}),forceMutate70:()=>{S.dna.points+=3;S.dna.cdUntil=0;mutateDNA();return S.dna.pending?S.dna.pending.options.length:S.dna.gen;},ui68:()=>({mainBtns:[...document.querySelectorAll("#actionBar button")].map(b=>b.textContent.trim()),task:document.getElementById("nextTask68")?.textContent,res3:document.getElementById("resBar68")?.textContent,assistCollapsed:document.getElementById("assistantPanel")?.classList.contains("collapsed"),labelsVisible:placedGroup?placedGroup.children.filter(g=>g.getObjectByName("bLabel68")?.visible).length:null}),goods67:()=>({...S.goods}),costOf67:id=>costOf(BUILDINGS.find(b=>b.id===id)),produce67:produce,edge:nearestEdge47,dispatch60:dispatchWorkers60,workers60:()=>workerFigs60.length,coreTier167,ghostSynergy167,hearthPos167:()=>coreHearthPos167,mats60:()=>({...S.mats}),matLack60,nextStep:nextStep50,expandStatus:expandStatusText,houseCount,houseTier61:()=>({name:houseTier61()[1],perHouse:houseTier61()[2],floors:houseTier61()[3]}),expand:expandTerritory,recruit:recruitPop47,collectAll:collectAll47,pending73:pendingClaims73,claimBtn73:()=>document.getElementById("claimAll73")?.textContent||"",labels73:()=>placedGroup?placedGroup.children.map(g=>({scale:g.scale.x,label:g.getObjectByName("bLabel68")?.visible})):[] ,dualCycle:dualCycle47,quest:()=>currentQuest47()&&currentQuest47().id,claimQuest:claimQuest47,repairWall:repairWall47,wallRing:()=>wallRing47?wallRing47.children.length:0,avatarPos:()=>{const br=bridge(),av=br&&br.getAvatar&&br.getAvatar();return av?[av.position.x,av.position.z,Math.hypot(av.position.x,av.position.z)]:null;},shadowInfo:()=>shadow3D?{verts:shadow3D.geometry.attributes.position.count,
    yMin:shadow3D.geometry.boundingBox.min.y,yMax:shadow3D.geometry.boundingBox.max.y,disposals:shadowDisposals}:null,state:()=>({placing:placing?{type:placing.type,x:placing.x,z:placing.z,err:placing.err}:null,
    placed:S.placed.map(p=>({...p})),res:{...S.res},lv:{...S.lv},tech:{...S.tech},research:S.research,era:currentEra().name,
    inScene:placedGroup?placedGroup.children.length:0,territory:S.territory,dna:S.dna,robots:S.robots,
    order:S.assistant.order,assistantMode:assistMode(),learn:{...S.learn},tideDaily:S.tideDaily,dailyGuard:S.dailyGuard,overflow:{...S.overflow},cap:cap(),createdAt:S.createdAt,placedArchive:(S.placedArchive||[]).length,workerAlloc:{...S.workerAlloc},workers:S.workers,pop:{...S.pop},popCap:popCap47(),wallSegs:[...S.wallSegs],quests:S.quests,blackhole:{...S.blackhole},claimPreview:claimPreview()})};
setTimeout(()=>{ if(S.assistant.report) toast34("🐾 "+S.assistant.report);
  else toast34("🐾 助手永遠自動收集；建造/升級開領地面板交工作單"); },2500);

// ---------- v57 P1新手5分鐘回饋＋P2每日循環（只新增，唔改大綱唔刪功能，舊存檔照用） ----------
function flyReward57(text){ try{ const el=document.createElement("div"); el.className="fly57"; el.textContent=text;
  el.style.cssText="position:fixed;left:50%;top:38%;transform:translateX(-50%);z-index:9999;font-size:26px;font-weight:800;color:#ffd54a;text-shadow:0 2px 8px #000;pointer-events:none;transition:all 1.2s ease-out";
  document.body.appendChild(el); requestAnimationFrame(()=>{el.style.top="22%";el.style.opacity="0";});
  setTimeout(()=>el.remove(),1300);
  const AC=window.AudioContext||window.webkitAudioContext; if(AC){ const ac=flyReward57._ac||(flyReward57._ac=new AC());
    [880,1318].forEach((f,i)=>{ const o=ac.createOscillator(),g=ac.createGain(); o.frequency.value=f; o.type="sine";
      g.gain.setValueAtTime(.12,ac.currentTime+i*.12); g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+i*.12+.25);
      o.connect(g).connect(ac.destination); o.start(ac.currentTime+i*.12); o.stop(ac.currentTime+i*.12+.3); }); }
 }catch(e){} }
const DAILY57=[
 {id:"explore2",label:"探索2格黑影",w:10,route:"碎片路",cur:()=>(S.territory.explored||[]).length,need:2,reward:{food:40}},
 {id:"claim1",label:"佔領1格",w:8,route:"碎片路",cur:()=>(S.territory.owned||[]).length,need:1,reward:{gold:40}},
 {id:"tech1",label:"研究1項科技",w:8,route:"—",cur:()=>Object.keys(S.tech||{}).length,need:1,reward:{stone:50}},
 {id:"build1",label:"起建築1座（淨增）",w:10,route:"—",cur:()=>S.placed.length,need:1,reward:{wood:50}} /*v99淨增計,拆再起唔刷契約*/,
 {id:"song1",label:"聽廣告歌1首",w:10,route:"聽歌30%上限3.0",cur:()=>(learnReset(),S.learn.song||0),need:1,abs:true,reward:{gold:30}},
 {id:"ad1",label:"睇廣告歌1次",w:10,route:"廣告25%上限2.5",cur:()=>(learnReset(),S.learn.ad||0),need:1,abs:true,reward:{gold:30}},
 {id:"pron5",label:"發音跟讀5題",w:10,route:"發音25%上限2.5",cur:()=>(learnReset(),S.learn.pron||0),need:5,abs:true,reward:{food:40}},
 {id:"frag1",label:"碎片兌換1次",w:6,route:"碎片20%上限2.0",cur:()=>(learnReset(),S.learn.fragEx||0),need:1,abs:true,reward:{gold:25}},
 {id:"tide1d",label:"守獸潮勝1次",w:5,route:"碎片池",cur:()=>S.tideWins||0,need:1,reward:{gold:80,food:40}},
 {id:"recruit1d",label:"招募工人1個",w:6,route:"—",cur:()=>S.pop?S.pop.recruited:0,need:1,reward:{food:50}},
 {id:"wall1",label:"修復城牆1次(完整度升)",w:6,route:"—",cur:()=>Math.floor(S.wallPct||0),need:10,reward:{stone:50}},
 {id:"expand1",label:"擴土1次",w:4,route:"碎片路",cur:()=>S.territory.expansions||0,need:1,reward:{stone:80}},
 {id:"dna1",label:"DNA變異1代",w:4,route:"—",cur:()=>S.dna.gen||0,need:1,reward:{gold:60}},
 {id:"collect1",label:"一鍵收集(溢出領回)",w:8,route:"—",cur:()=>Object.keys(S.overflow||{}).length,need:1,abs:true,reward:{wood:30}},
 {id:"song3",label:"聽廣告歌3首",w:5,route:"聽歌30%上限3.0",cur:()=>(learnReset(),S.learn.song||0),need:3,abs:true,reward:{gold:60}},
];
function dailyEnsure57(){ const day=dailyKey53();
  if(!S.daily57||typeof S.daily57!=="object") S.daily57={day:"",ids:[],base:{},claimed:{},chest:false,streak:0,lastCheckin:""};
  const d=S.daily57;
  if(d.day!==day){ // 20小時滾動窗同其他每日一致，撥鐘唔刷
    let seed=0; for(const c of day) seed=(seed*31+c.charCodeAt(0))>>>0;
    const pool=[...DAILY57], ids=[];
    while(ids.length<3&&pool.length){ const tot=pool.reduce((a,x)=>a+x.w,0); let r=(seed=(seed*1103515245+12345)>>>0)%tot;
      const i=pool.findIndex(x=>(r-=x.w)<0); ids.push(pool.splice(Math.max(0,i),1)[0].id); }
    d.day=day; d.ids=ids; d.claimed={}; d.chest=false; d.base={};
    for(const id of ids){ const q=DAILY57.find(x=>x.id===id); d.base[id]=q.abs?0:q.cur(); }
    save(); }
  return d; }
function dailyProg57(q){ const d=dailyEnsure57();
  if(q.id==="build1"&&!d.builtNet99){ d.builtNet99=1; if(d.base.build1>S.placed.length)d.base.build1=S.placed.length; } /*v99舊base累計夾淨數一次*/ return Math.max(0,q.cur()-(q.abs?0:(d.base[q.id]||0))); }
function grantRes57(reward){ for(const k in reward){ const lim=k==="gold"?999999:cap(), raw=S.res[k]+reward[k];
  if(raw>lim) S.overflow[k]=(S.overflow[k]||0)+(raw-lim); S.res[k]=Math.max(0,Math.min(lim,raw)); } }
function claimDaily57(id){ const d=dailyEnsure57(), q=DAILY57.find(x=>x.id===id);
  if(!q||d.claimed[id]||dailyProg57(q)<q.need) return;
  d.claimed[id]=Date.now(); grantRes57(q.reward); save(); render();
  toast34(`📅 每日任務「${q.label}」獎勵 ${costText(q.reward)}（唔直接派AENO，保稀缺）`); flyReward57("📅 +"+costText(q.reward)); }
function claimChest57(){ const d=dailyEnsure57();
  if(d.chest||!d.ids.every(id=>d.claimed[id])) return;
  d.chest=true; S.fragments=(S.fragments||0)+1; grantRes57({gold:100}); save(); render();
  toast34("🎁 每日寶箱：碎片+1 金幣+100"); flyReward57("🎁 碎片+1 🪙+100"); }
function claimCheckin57(){ const d=dailyEnsure57(), day=dailyKey53();
  if(d.lastCheckin===day) return;
  const y=new Date(Date.now()-86400000).toISOString().slice(0,10);
  d.streak=(d.lastCheckin===y)?Math.min(7,(d.streak||0)+1):1; d.lastCheckin=day;
  const reward={gold:20*d.streak,food:10*d.streak}; grantRes57(reward); save(); render();
  toast34(`🗓️ 連續登入第${d.streak}日簽到 ${costText(reward)}`); flyReward57("🗓️ +"+costText(reward)); }

// ---------- v58 P3 成就同圖鑑（低成本高黏性，獎勵碎片金幣唔派AENO保稀缺） ----------
const ACH58=[
 {id:"build5",label:"建築群5座",cur:()=>S.placed.length,need:5,reward:{gold:80}},
 {id:"build15",label:"建築群15座",cur:()=>S.placed.length,need:15,reward:{gold:200}},
 {id:"pop8",label:"人口8人",cur:()=>S.workers,need:8,reward:{food:100}},
 {id:"pop16",label:"人口16人",cur:()=>S.workers,need:16,reward:{gold:250}},
 {id:"land20",label:"領土半徑20（鎮）",cur:()=>S.territory.r,need:20,reward:{stone:150}},
 {id:"land32",label:"領土半徑32（城）",cur:()=>S.territory.r,need:32,reward:{gold:400}},
 {id:"tide1",label:"守城首勝",cur:()=>S.tideWins,need:1,reward:{gold:100}},
 {id:"tide5",label:"守城5勝",cur:()=>S.tideWins,need:5,reward:{gold:300}},
 {id:"dna1",label:"DNA變異第1代",cur:()=>S.dna.gen,need:1,reward:{food:80}},
 {id:"dna3",label:"DNA變異第3代",cur:()=>S.dna.gen,need:3,reward:{gold:200}},
 {id:"guard1",label:"起保安所·兵營",cur:()=>builtCount("barracks"),need:1,reward:{stone:80}},
 {id:"arsenal1",label:"起兵工廠",cur:()=>builtCount("arsenal"),need:1,reward:{iron:60}},
 {id:"explore40",label:"探索40格",cur:()=>(S.territory.explored||[]).length,need:40,reward:{gold:150}},
 {id:"own40",label:"佔領40格",cur:()=>(S.territory.owned||[]).length,need:40,reward:{gold:250}},
];
function achHtml58(){ if(!S.ach58) S.ach58={claimed:{}};
  const done=ACH58.filter(a=>a.cur()>=a.need), claimed=Object.keys(S.ach58.claimed).length;
  const sp=S.dna.species||dnaSpecies(S.dna.gen);
  const codex=`獸種圖鑑：${BEASTS.map(b=>S.tideWins>0||b.name.includes("影狼")?b.emoji+b.name:"❓未遇").join(" ")}<br>物種圖鑑：動物${sp.animal} · 植物${sp.plant} · 人${sp.human}（DNA第${S.dna.gen}代）`;
  return `<div class="core-b"><span>🏆 成就 ${claimed}/${ACH58.length} 已領 · 可領${done.filter(a=>!S.ach58.claimed[a.id]).length}<small>${ACH58.map(a=>`${S.ach58.claimed[a.id]?"✅":a.cur()>=a.need?"🎁":"⬜"}${a.label} ${Math.min(a.cur(),a.need)}/${a.need}`).join(" · ")}<br>${codex}</small></span>`+
   ACH58.filter(a=>a.cur()>=a.need&&!S.ach58.claimed[a.id]).map(a=>`<button data-ach58="${a.id}">領${a.label} ${costText(a.reward)}</button>`).join("")+`</div>`; }
function claimAch58(id){ const a=ACH58.find(x=>x.id===id); if(!a||!S.ach58||S.ach58.claimed[id]||a.cur()<a.need) return;
  S.ach58.claimed[id]=Date.now(); for(const k in a.reward) S.res[k]=Math.min(k==="gold"?999999:cap(),S.res[k]+a.reward[k]);
  if(id.startsWith("tide")||id.startsWith("dna")) S.fragments++;
  save(); render(); toast34(`🏆 成就達成：${a.label}，獎勵 ${costText(a.reward)}`); }
// v97時間任務:真時段06-10/12-14/20-23,窗口前鎖/窗口內全獎/窗口後同日補領基本獎;本地日期key(唔改dailyKey53);行動條件快照;週任務行動型;境界逐階;唔派AENO唔改上限
const TIMED97_WINS=[["am","🌅晨間06-10",6,10],["pm","☀️午間12-14",12,14],["night","🌙夜戰20-23",20,23]];
function timed97LocalDay(d=new Date()){ return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
function timed97Counters(){ return {built:S.placed.length, /*v99防建造拆除刷:計淨企喺度建築數,拆咗再起淨數唔變唔當新行動(累計S.built只做紀錄)*/ explored:(S.territory?.explored||[]).length,tide:S.tideWins||0,gen:S.dna?.gen||0,arena:S.arena63?.plays||0}; }
function timed96Ensure(){ if(!S.timed96||typeof S.timed96!=="object") S.timed96={};
  const t=S.timed96; let day=timed97LocalDay();
  t.win=cleanTimedWin98(t.win); // v98清洗未知窗id
  // v97c防撥鐘:本地日單調守衛,撥返轉唔退/唔夠20小時唔重置,唔可以來回切日刷獎
  if(!/^\d{4}-\d{2}-\d{2}$/.test(t.day||"")){ t.day=day; t.lastResetAt=t.lastResetAt||Date.now(); } // v98舊檔冇day:保留已領win唔追討唔清
  else if(day<=t.day) day=t.day;
  else if(Date.now()-(t.lastResetAt||0)<20*3600000) day=t.day;
  if(t.day!==day){ t.day=day; t.win={}; t.base=timed97Counters(); t.lastResetAt=Date.now(); }
  t.base=cleanTimedBase98(t.base,timed97Counters()); // v98缺key補現值唔追討
  const wk=day.slice(0,4)+"-W"+Math.floor((Date.parse(day)-Date.parse(day.slice(0,4)+"-01-01"))/604800000);
  if(t.week&&wk<t.week){} else if(t.week!==wk){ t.week=wk; t.weekClaimed=false; t.weekBase=timed97Counters(); }
  t.weekBase=cleanTimedBase98(t.weekBase,timed97Counters());
  if(!t.builtNet99){ t.builtNet99=1; // v99舊檔base係累計built,一次性夾去淨建築數,唔追討唔送行動
    t.base.built=Math.min(t.base.built,S.placed.length); t.weekBase.built=Math.min(t.weekBase.built,S.placed.length); }
  t.breakClaimed=Math.max(0,Math.floor(+t.breakClaimed)||0);
  { const evId=t.week+"-wknd"; // v99週末活動行動型:入週末先影base,要做3次行動先領,唔再週末撳掣白領
    if([0,6].includes(new Date().getDay())&&t.eventBaseId!==evId){ t.eventBaseId=evId; t.eventBase=timed97Counters(); }
    t.eventBase=cleanTimedBase98(t.eventBase,timed97Counters()); }
  return t; }
function timed99EventProg(t){ return Math.min(3,timedDelta98(timed97Counters(),t.eventBase)); }
function timed97Acted(t){ return timedCanClaim98(timed97Counters(),t.base,t.win); } // v98消耗制:行動增量>已領窗數先開下一窗
function timed97WeekProg(t){ const c=timed97Counters(),b=t.weekBase||c;
  return Math.min(3,Math.max(0,c.tide-b.tide))+Math.min(2,Math.max(0,c.explored-b.explored))+Math.min(1,Math.max(0,c.gen-b.gen))+Math.min(2,Math.max(0,c.built-b.built)); }
function timed96Html(){ const t=timed96Ensure(),hr=new Date().getHours(),acted=timed97Acted(t),delta98=timedDelta98(timed97Counters(),t.base),claimed98=timedClaimed98(t.win);
  const wknd=[0,6].includes(new Date().getDay()), evId=t.week+"-wknd";
  const brk=Math.floor((S.dna.gen||0)/3), wp=timed97WeekProg(t);
  return `<div class="core-b"><span>⏰ 時間任務（真時段，缺席唔懲罰）<small>窗口內全獎 · 窗口後同日補領基本獎 · 每窗要一次新行動（建造/探索/守城/DNA/射擊）行動${delta98}/已領${claimed98}窗${acted?"✅可領下一窗":"⏳再做一次行動開下一窗"} · 週任務行動進度${wp}/5 · ${wknd?`🎉週末活動行動${timed99EventProg(t)}/3`:"限時活動週末開(做3次行動)"} · 境界DNA每3代一階逐階領（現${brk}階）· 獎勵唔派AENO</small></span>`+
   TIMED97_WINS.map(([id,label,a,b])=>{ const st=t.win[id]?"done":hr<a?"lock":hr<b?"full":"basic";
     return `<button data-timed96="${id}" ${st==="done"||st==="lock"||!acted?"disabled":""}>${st==="done"?"✅":st==="lock"?"🔒":st==="full"?"🎁":"🎁補領"}${label}</button>`; }).join("")+
   `<button data-timed96="week" ${t.weekClaimed||wp<5?"disabled":""}>${t.weekClaimed?"✅週任務已領":"🎁週任務(行動"+wp+"/5)"}</button>`+
   `<button data-timed96="event" ${!wknd||t.eventClaimed===evId||timed99EventProg(t)<3?"disabled":""}>${t.eventClaimed===evId?"✅活動已領":"🎉週末活動(行動"+timed99EventProg(t)+"/3)"}</button>`+
   `<button data-timed96="break" ${brk<=t.breakClaimed?"disabled":""}>⚡境界突破${brk>t.breakClaimed?"第"+(t.breakClaimed+1)+"階可領":"(DNA第"+(t.breakClaimed*3+3)+"代)"}</button></div>`; }
function claimTimed96(id){ const t=timed96Ensure(),hr=new Date().getHours(); let reward=null,label="";
  const win=TIMED97_WINS.find(w=>w[0]===id);
  if(win){ if(t.win[id]||hr<win[2]||!timed97Acted(t))return; const full=hr<win[3];
    t.win[id]=Date.now(); reward=full?{gold:30,food:15}:{gold:15,food:8}; label="時間窗口"+(full?"":"(補領基本獎)"); }
  else if(id==="week"){ if(t.weekClaimed||timed97WeekProg(t)<5)return; t.weekClaimed=true; reward={gold:200,food:80}; label="週任務"; }
  else if(id==="event"){ const evId=t.week+"-wknd"; if(t.eventClaimed===evId||![0,6].includes(new Date().getDay())||timed99EventProg(t)<3)return; /*v99要3次行動*/ t.eventClaimed=evId; reward={gold:150}; label="限時活動"; }
  else if(id==="break"){ const brk=Math.floor((S.dna.gen||0)/3); if(brk<=t.breakClaimed)return;
    t.breakClaimed+=1; reward={gold:100*t.breakClaimed,food:50*t.breakClaimed}; label="境界突破第"+t.breakClaimed+"階"; }
  if(!reward)return; grantRes57(reward); save(); render();
  toast34(`🎁 ${label}領獎儀式：${costText(reward)}（唔派AENO）`); flyReward57("🎁 "+label+" +"+costText(reward)); }
function dailyHtml57(){ const d=dailyEnsure57(), day=dailyKey53();
  const rows=d.ids.map(id=>{ const q=DAILY57.find(x=>x.id===id), pr=Math.min(q.need,dailyProg57(q)), done=!!d.claimed[id];
    return `<div class="core-b"><span>📜 契約 ${q.label} ${pr}/${q.need}<small>正常玩順手完成即自動領 · 對應${q.route} · 獎勵${costText(q.reward)}</small></span>
    <button data-daily57="${id}" ${done||pr<q.need?"disabled":""}>${done?"已自動領":pr>=q.need?"領獎勵":"未完成"}</button></div>`; }).join("");
  const allDone=d.ids.every(id=>d.claimed[id]);
  return timed96Html()+`<div class="core-b"><span>📜 每日3契約（明日返嚟有新3張）<small>連續登入${d.streak||0}/7日 · 正常玩順手完成即自動領，唔使打卡苦工 · 獎勵唔直接派AENO</small></span>
    <button id="coreCheckin57" ${d.lastCheckin===day?"disabled":""}>${d.lastCheckin===day?"今日已簽到":"🗓️簽到"}</button>
    <button id="coreChest57" ${!allDone||d.chest?"disabled":""}>${d.chest?"寶箱已開":"🎁每日寶箱(做晒3條)"}</button></div>`+rows; }
