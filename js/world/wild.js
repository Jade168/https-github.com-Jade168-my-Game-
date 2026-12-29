// v104 W1 真正隨機野外生成器（Peter貼另一AI指令，後台判斷後做W1+W2）
// 純邏輯：唔碰DOM、唔用Math.random。節點種子=hash(planetSeed,日期,6小時時段,nodeIndex)，
// 行動結果=hash(nodeSeed,行動序號)：重載/改存檔都改變唔到結果，防save-scum重擲。
// 舊4近郊(Tier0)保留喺adventure101.js唔刪；呢度係遠征節點(Tier1-5)。
// 野外獎勵只係材料/礦石/經驗/獵物，唔派AENO，材料仍入共用每日120池。
export function hash104(str){ // FNV-1a 32bit，確定性
  let h = 0x811c9dc5;
  const s = String(str);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
export function rng104(seed){ // mulberry32，確定性串流
  let a = seed >>> 0;
  return function(){ a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const WILD_TERRAINS104 = Object.freeze({
  forest:   { label:"🌲原始森林", res:"木材·野果", base:11, beastKinds:["land","bird"], ground:0x2e6b3e, sky:0x9fd8b4, fog:0x6fae7e },
  mountain: { label:"⛰️礦脈山地", res:"礦石",     base:13, beastKinds:["land","bird"], ground:0x4e5d4a, sky:0xbcd3e8, fog:0x93a7ba, ore:true },
  river:    { label:"🌊野河灘",   res:"河魚·蘆葦", base:10, beastKinds:["land","bird"], ground:0x5f9e6e, sky:0xa8d8f0, fog:0x7fb8c9 },
  sea:      { label:"🏖️遠海灘",   res:"海鹽·貝殼", base:11, beastKinds:["sea","bird"],  ground:0xf2d492, sky:0x8fd8e8, fog:0x6fc3d4 },
  desert:   { label:"🏜️沙漠綠洲", res:"沙晶·椰棗", base:12, beastKinds:["land","bird"], ground:0xe8c47a, sky:0xf7d9a0, fog:0xe0b878 },
  volcano:  { label:"🌋火山岩原", res:"熔岩石·硫磺", base:15, beastKinds:["land","bird"], ground:0x4a3a3a, sky:0xd88a6a, fog:0x8a5a4a, ore:true },
  snow:     { label:"❄️雪原深處", res:"雪蓮·冰晶", base:12, beastKinds:["land","bird"], ground:0xeaf4ff, sky:0xcfe4ff, fog:0xaecdea },
  grass:    { label:"🌾遼闊草原", res:"野麥·獸皮", base:11, beastKinds:["land","bird"], ground:0x8fce62, sky:0xbfe8ff, fog:0xa8d8a0 },
});
const TERRAIN_KEYS104 = Object.keys(WILD_TERRAINS104);
// 礦級分佈：距離等級越高，高階礦越多（權重 凡/靈/玄/天）
export function oreWeights104(tier, terrain){
  const t = Math.max(1, Math.min(5, Math.floor(tier) || 1));
  const rich = terrain === "mountain" || terrain === "volcano" ? 1 : 0;
  return [Math.max(5, 70 - t * 11 - rich * 8), 18 + t * 4, 6 + t * 4 + rich * 4, Math.max(0, t - 2) * 3 + rich * 2];
}
export function oreGrade104(node, roll){ // roll 0..1 確定性入參
  const w = oreWeights104(node.tier, node.terrain), tot = w.reduce((a, b) => a + b, 0);
  let r = Math.max(0, Math.min(0.999, roll)) * tot;
  const ids = ["common", "spirit", "mystic", "heaven"];
  for (let i = 0; i < 4; i++) { if (r < w[i]) return ids[i]; r -= w[i]; }
  return "common";
}
export const WILD_NODE_COUNT104 = 8;      // 遠征地圖節點數
export const WILD_VISIBLE104 = 4;         // 未偵察先見4個，偵察揭開其餘
export const WILD_SLOT_MS104 = 6 * 3600e3; // 每6小時刷新一批節點
export function wildSlot104(now){ return Math.floor(now / WILD_SLOT_MS104); }
export function wildNodes104(planetSeed, dateKey, slot){
  // v114目的地去重:8節點8地形全唔同;頭4(未偵察可見)保證海邊/礦場山地/森林狩獵/河邊,
  // 偵察揭其餘4(雪原/沙漠/火山/草原)唔重複。次序按時段種子洗牌,唔係寫死順序。
  const shuffle114=(arr,seed)=>{ const a=[...arr],r=rng104(seed);
    for(let i=a.length-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };
  const terrains114=[...shuffle114(["sea","mountain","forest","river"],hash104(`${planetSeed}|${dateKey}|${slot}|basic114`)),
                     ...shuffle114(["snow","desert","volcano","grass"],hash104(`${planetSeed}|${dateKey}|${slot}|extra114`))];
  const nodes = [];
  for (let i = 0; i < WILD_NODE_COUNT104; i++) {
    const seed = hash104(`${planetSeed}|${dateKey}|${slot}|${i}`);
    const rnd = rng104(seed);
    const terrain = terrains114[i]; rnd(); // 消耗舊地形roll,保持tier/角度等後續串流穩定
    const tier = 1 + Math.floor(Math.pow(rnd(), 1.35) * 5); // 1-5，近多遠少
    const ang = rnd() * Math.PI * 2, dist = 60 + tier * 45 + Math.floor(rnd() * 30);
    const T = WILD_TERRAINS104[terrain];
    nodes.push(Object.freeze({
      id: `wild-${dateKey}-${slot}-${i}`, index: i, seed, terrain, tier,
      label: T.label, res: T.res, ore: !!T.ore, beastKinds: T.beastKinds,
      base: T.base + tier * 2, // 越遠採得越多，但路程/補給/風險都升
      mapX: Math.round(Math.cos(ang) * dist), mapZ: Math.round(Math.sin(ang) * dist), dist,
      supplyCost: [1,2,2,3,4][tier-1], // v120成本壓平,高tier靠風險分級唔靠貴到冇人敢試
      travelSec: 2 + tier,              // 路程時間（秒，淡入淡出載入畫面）
      risk: Math.min(0.85, 0.18 + tier * 0.11), // 遇獸/事件風險
      eventKind: ["none","traveler","merchant","bandit","chest","ruin"][Math.floor(rnd() * 6)],
    }));
  }
  return nodes;
}
// 行動結果確定性：同一節點第seq次行動永遠同一結果，重載唔可以重擲
export function wildAction104(node, seq){
  const rnd = rng104(hash104(`${node.seed}|act|${Math.max(0, Math.floor(seq) || 0)}`));
  return { gatherRoll: rnd(), encounterRoll: rnd(), beastRoll: rnd(), oreRoll: rnd(), eventRoll: rnd() };
}
export const SUPPLY120 = Object.freeze({ max:24, regenMs:3600e3, scoutCost:1 });
export function wildSupply104(saved, dateKey, now=Date.now()){ // v120池24+每小時回復1,耗盡唔再全日封死;材料120池先係防刷閘
  const MAX = SUPPLY120.max;
  if (!saved || saved.day !== dateKey) return { day: dateKey, n: MAX, max: MAX, lastAt: now, nextInMin: 0 };
  let n = Math.max(0, Math.min(MAX, Math.floor(saved.n) || 0));
  let lastAt = Number(saved.lastAt) || 0;
  if (!lastAt) { n = Math.min(MAX, n + 6); lastAt = now; } // 舊檔遷移補6點解封(Peter補給0全日入唔到),只此一次
  if (n < MAX && now > lastAt) { const gain = Math.floor((now - lastAt) / SUPPLY120.regenMs);
    if (gain > 0) { n = Math.min(MAX, n + gain); lastAt = n >= MAX ? now : lastAt + gain * SUPPLY120.regenMs; } }
  if (n >= MAX) lastAt = now;
  const nextInMin = n >= MAX ? 0 : Math.max(1, Math.ceil((lastAt + SUPPLY120.regenMs - now) / 60000));
  return { day: dateKey, n, max: MAX, lastAt, nextInMin };
}
export function toastMs120(msg, warn=false){ // v120彈窗停留:最少5秒按字數延長,警告再耐啲,封頂12秒
  const len = [...String(msg||"")].length;
  return Math.min(12000, Math.max(5000, Math.round((2000 + len * 220) * (warn ? 1.2 : 1))));
}
export function wildStats104(planetSeed, dateKey, slots){ // W1驗收：模擬多批節點分佈
  const byTerrain = {}, byTier = [0,0,0,0,0,0]; let oreHighByTier = [0,0,0,0,0,0], oreNByTier = [0,0,0,0,0,0], total = 0;
  for (let s = 0; s < slots; s++) for (const n of wildNodes104(planetSeed, dateKey, s)) {
    total++; byTerrain[n.terrain] = (byTerrain[n.terrain] || 0) + 1; byTier[n.tier]++;
    const rnd = rng104(hash104(n.seed + "|ore-stat"));
    for (let k = 0; k < 20; k++) { const g = oreGrade104(n, rnd()); oreNByTier[n.tier]++;
      if (g === "mystic" || g === "heaven") oreHighByTier[n.tier]++; }
  }
  return { total, byTerrain, byTier,
    highOreRateByTier: oreNByTier.map((c, t) => c ? +(oreHighByTier[t] / c).toFixed(3) : 0) };
}

// v108 狩獵場模式(Peter:撳野外系統直接帶主角去某地點探險狩獵,好似狩獵場)
// 一撳隨機揀一個負擔得起嘅已揭開節點直入,唔使開地圖清單逐個揀;地圖保留做自選。
export function huntPick108(nodes, revealed, supply, roll, lv){ // v109等級閘:Lv1-2只入tier1-2,唔一撳就入tier5送死
  const maxTier=Math.min(5,2+Math.floor((Math.max(1,lv||1)-1)/2));
  let pool=(nodes||[]).slice(0,Math.max(0,revealed||0)).filter(n=>n.supplyCost<=supply&&n.tier<=maxTier);
  if(!pool.length) pool=(nodes||[]).slice(0,Math.max(0,revealed||0)).filter(n=>n.supplyCost<=supply).sort((a,b)=>a.tier-b.tier).slice(0,1);
  if(!pool.length) return null;
  const r=Math.max(0,Math.min(0.999,roll||0));
  return pool[Math.floor(r*pool.length)];
}
// v109 後台試玩修復:獸生成離主角最少24,入場5秒安全,戰後6秒喘息,唔再連環圍咬(Peter:差不多都死了)
export const HUNT109 = Object.freeze({ spawnMinR:24, spawnSpanR:18, mysteryMinR:20, graceMs:5000, cooldownMs:6000, noticeR:12, triggerR:8, biteMs:2800 });
// v137 守護獸章 staging+引導+追速:低等級獸固定深處、stage3冇引導,玩家行極都唔入鏡觸發。
// 轉入stage3嗰刻將最近一隻現有roam獸搬到主角左前方鏡頭內(唔額外刷獸),HUD指住佢,短安全期後以較快追速埋身。
export const HUNT137 = Object.freeze({ stageR:14, dx:-3, dz:-9, safeMs:1500, chaseSpeed:2.6 });
export function nearestRoam137(hero, roams){
  if(!hero) return null;
  let best=null, bestD=Infinity;
  for(const r of roams||[]){ if(!r||!r.mesh) continue;
    const d=Math.hypot(r.x-hero.x, r.z-hero.z);
    if(d<bestD){ bestD=d; best=r; } }
  return best;
}
export function stage3Staging137(hero, roams){
  const r=nearestRoam137(hero, roams);
  if(!r) return null;
  const d=Math.hypot(r.x-hero.x, r.z-hero.z);
  const inCone137=(hero.z-r.z)>=4 && Math.abs(r.x-hero.x)<=6; // v137手撳實測:東/西面近獸直屏鏡頭外,企定60秒都唔入鏡觸發,要搬入北面錐形先算就位
  const move=d>HUNT137.stageR || !inCone137; // 太遠/身後/南面/東西方鏡頭外先搬,北面錐形近處唔搬唔伏擊
  return { roam:r, move, d, x:move?hero.x+HUNT137.dx:r.x, z:move?hero.z+HUNT137.dz:r.z };
}
export function chaseStep137(r, hero, dt, speed=HUNT137.chaseSpeed){
  const dx=hero.x-r.x, dz=hero.z-r.z, d=Math.hypot(dx,dz);
  if(d<=0.01) return { x:r.x, z:r.z, d };
  const step=Math.min(d, Math.max(0,speed)*Math.max(0,dt));
  return { x:r.x+dx/d*step, z:r.z+dz/d*step, d:d-step };
}
// 入場即有遊走獸(唔係採集先隨機彈出嚟):數量隨距離升,種類跟地形(海有海獸/飛禽)
export function huntSpawn108(node, seq){
  const rnd=rng104(hash104(`${node.seed}|hunt|${Math.max(0,Math.floor(seq)||0)}`));
  const count=2+Math.ceil(node.tier/2); // v109獸數3/3/4/4/5,唔再4-6隻圍
  const beasts=[];
  for(let i=0;i<count;i++){ const kinds=node.beastKinds||["land"];
    beasts.push({kind:kinds[Math.floor(rnd()*kinds.length)],ang:rnd()*Math.PI*2,r:HUNT109.spawnMinR+rnd()*HUNT109.spawnSpanR,phase:rnd()*6.28}); }
  return { beasts, mystery: rnd()<0.55, mysteryAng:rnd()*Math.PI*2, mysteryR:HUNT109.mysteryMinR+rnd()*16 };
}

// v123 完整狩獵劇情+補給改版(Peter:3-4次幾秒冇劇情、補給0等明日冇講清)
// 補給拆走入場券/每日上限:100份乾糧+藥水+箭矢,城內即補滿,入場唔限次;防刷交材料120池+寶藏遞減。
export const SUPPLY123 = Object.freeze({ max:100, stayMs:10000, gather:1, scout:5, camp:15 });
export function wildSupply123(saved){ // 舊檔(任何max!=100/補給0/明日鎖)首次入新版即補滿100清鎖
  if(!saved || saved.v!==123 || saved.max!==SUPPLY123.max) return { v:123, n:SUPPLY123.max, max:SUPPLY123.max };
  return { v:123, n:Math.max(0,Math.min(SUPPLY123.max,Math.floor(saved.n)||0)), max:SUPPLY123.max };
}
export function supplySpend123(sup,cost){ const s=wildSupply123(sup); s.n=Math.max(0,s.n-Math.max(0,Math.floor(cost)||0)); return s; }
export function supplyCityRefill123(sup){ const s=wildSupply123(sup); const granted=SUPPLY123.max-s.n; s.n=SUPPLY123.max; return { supply:s, granted }; }
export function supplyMinutes123(n){ return Math.floor(Math.max(0,n)/6); } // 每10秒-1 => 每分鐘-6
export const HUNT_QUEST123 = Object.freeze({ stages:["clue1","clue2","res","beast","person","treasure","return"], resNeed:3,
  points:Object.freeze({ clue1:[-13,-1], clue2:[15,-13], res1:[-19,-25], res2:[20,-31], res3:[-6,-38], camp:[10,-22], treasure:[0,-45], person:[14,-34] }) });
const QUEST_TEXT123 = {
  sea:{clue1:"👣沙上腳印同貝殼排成一線，唔似自然形成。",clue2:"🏖️礁石刻住潮汐記號，指向深處。",person:"潮汐守望者"},
  forest:{clue1:"👣泥地腳印未乾，旁邊有折斷樹枝。",clue2:"🌲樹幹爪痕新鮮，獸同人一齊往深處走。",person:"守林獵人"},
  mountain:{clue1:"⛏️碎石堆有新鑿痕，唔係山崩。",clue2:"🪨礦洞口有火光灰燼，有人啱啱離開。",person:"獨行礦工"},
  river:{clue1:"🌊河灘濕腳印沿水邊走，仲有魚骨。",clue2:"🎣蘆葦叢掛住布碎，指向下游深處。",person:"河邊漁者"},
  desert:{clue1:"🏜️沙上腳印俾風吹到一半，仲追得到。",clue2:"🌵仙人掌俾人切開取水，痕跡好新。",person:"綠洲嚮導"},
  volcano:{clue1:"🌋灰燼入面有腳印，熱氣未散。",clue2:"🔥熔岩邊有金屬碎片，有人嚟過採硫磺。",person:"熔岩採集者"},
  snow:{clue1:"❄️雪地腳印深淺不一，有人受傷咁行。",clue2:"🧣雪松枝掛住紅布碎，係求救記號。",person:"雪原信使"},
  grass:{clue1:"🌾野麥俾壓出一條路，唔係獸群咁簡單。",clue2:"🐾獸蹄印同人腳印並排，似追蹤又似同行。",person:"草原牧者"} };
export function huntQuest123(node){ const t=QUEST_TEXT123[node?.terrain]||QUEST_TEXT123.forest;
  return { stage:0, res:0, clue1:t.clue1, clue2:t.clue2, personName:t.person, points:HUNT_QUEST123.points }; }
export function questAdvance123(q,event){ const s={stage:q?.stage||0,res:q?.res||0};
  if(s.stage===0&&event==="clue1")s.stage=1;
  else if(s.stage===1&&event==="clue2")s.stage=2;
  else if(s.stage===2&&event==="res"){ s.res++; if(s.res>=HUNT_QUEST123.resNeed)s.stage=3; }
  else if(s.stage===3&&(event==="beastKill"||event==="beastFlee"||event==="beastEscape"))s.stage=4;
  else if(s.stage===4&&(event==="personCapture"||event==="personRecruit"||event==="personRelease"||event==="personFull"))s.stage=5;
  else if(s.stage===5&&event==="treasure")s.stage=6;
  return s; }
export function questObjective123(q){ const s=q?.stage||0,r=q?.res||0;
  return ["🔎搵第一條線索（0/1）","🔎追蹤痕跡搵第二條線索（0/1）",`🌿尋找資源點採集（${r}/3）`,
    "🐺追蹤並應付守護獸（0/1）","🥷遇特別人物：俘虜／招攬／放行（0/1）","💎去深處攞晶石寶藏（0/1）","🏠劇情完成，返城結算"][s]||""; }
export function treasureYield123(runsToday){ const r=Math.max(0,Math.floor(runsToday)||0); return r===0?12:r===1?6:3; } // 重刷遞減,唔封入場
