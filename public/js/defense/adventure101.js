// v101 真城外冒險採集（Peter糾正：唔係撳格小遊戲，主角真去城外河/海/山/森林）
// 純邏輯：目的地、野獸、海獸、飛禽、走獸、槍擊、經驗、快慢採、負重、資源枯竭輪換。
// v103真城外靠野外保護圈(core34距目的地≤8唔佔領唔起樓)+冒險期間唔自動佔領;唔搬座標(領地上限44/島45只剩1單位,搬遠地貌出島)。
// 材料仍入共用每日120池（economy.js），唔改AENO，經驗只係冒險等級。
export const DESTS101 = Object.freeze([
  { id:"river",  label:"🌊河邊",   x:-30, z:-24, res:"河魚·蘆葦", base:8,  beastKinds:["land","bird"] },
  { id:"sea",    label:"🏖️海邊",   x:34,  z:-20, res:"海鹽·貝殼", base:9,  beastKinds:["sea","bird"] },
  { id:"mountain",label:"⛰️山礦",  x:-26, z:30,  res:"礦石",     base:12, beastKinds:["land","bird"], ore:true },
  { id:"forest", label:"🌲森林",   x:28,  z:28,  res:"木材·野果", base:10, beastKinds:["land","bird"] },
]);
export const BEASTS101 = Object.freeze({
  land:{ label:"🐺野獸", hp:30, xp:12, dmg:6 },
  sea:{ label:"🦈海獸", hp:42, xp:18, dmg:9 },
  bird:{ label:"🦅飛禽", hp:20, xp:10, dmg:4 },
});
export const GUN101 = Object.freeze({ dmg:12, cooldownMs:450 }); // 帶槍射擊
export function xpNeed101(lv){ return 40 + (Math.max(1,lv)-1)*30; }
export function gainXp101(st, amount){
  let lv = Math.max(1, Math.floor(st.advLv101)||1);
  let xp = Math.max(0, Math.floor(st.advXp101)||0) + Math.max(0, Math.floor(amount)||0);
  let ups = 0;
  while (xp >= xpNeed101(lv)) { xp -= xpNeed101(lv); lv++; ups++; }
  return { advLv101:lv, advXp101:xp, ups };
}
// 同一地點連續採收益遞減，迫輪換；換地點或隔日重置（呼叫方傳streak）
export function gatherYield101(dest, mode, streak, lv){
  const s = Math.max(0, Math.floor(streak)||0);
  const decay = Math.max(0.35, 1 - s*0.18);
  const modeMul = mode==="fast" ? 1.35 : 0.9;         // 快採多但嘈易引獸；慢採少但安全高品質
  const lvMul = 1 + Math.min(0.5, (Math.max(1,lv)-1)*0.03);
  return Math.max(1, Math.round(dest.base * decay * modeMul * lvMul));
}
export function encounterChance101(mode, streak){
  return Math.min(0.85, (mode==="fast"?0.55:0.22) + Math.max(0,streak)*0.06);
}
export function pickBeast101(dest, roll){ // roll 0..1
  const kinds = dest.beastKinds;
  const kind = kinds[Math.min(kinds.length-1, Math.floor(Math.max(0,Math.min(0.999,roll))*kinds.length))];
  return { kind, ...BEASTS101[kind] };
}
export function shoot101(beastHp, lv){
  const dmg = GUN101.dmg + Math.min(12, (Math.max(1,lv)-1)*1); // 等級升槍傷微升
  const hp = Math.max(0, beastHp - dmg);
  return { dmg, hp, dead: hp<=0 };
}
export const CARRY_CAP101 = 40; // 負重：採滿要返城交貨先再採，唔可以無限掛機
// 神秘人物：俘虜/招攬→認主→幫手跟住冒險，多個幫手各有專長
export const HELPER_KINDS101 = Object.freeze([
  { kind:"swordsman", label:"⚔️劍客", color:0x4a6fd5, shoot:4, gather:0.04 },
  { kind:"hunter",    label:"🏹獵人", color:0x3f9e4d, shoot:3, gather:0.08 },
  { kind:"miner",     label:"⛏️礦工", color:0xd58a3a, shoot:1, gather:0.14 },
  { kind:"healer",    label:"🌿藥師", color:0x53c8b0, shoot:1, gather:0.06, heal:3 },
]);
export const HELPER_NAMES101 = Object.freeze(["阿嵐","阿澈","阿玥","阿衡","阿蘅","阿曜","阿霽","阿澄"]);
export const HELPER_CAP101 = 10;
export function helperBonus101(helpers){
  const hs = Array.isArray(helpers)?helpers.slice(0,HELPER_CAP101):[];
  let shoot=0, gather=0, heal=0;
  for(const h of hs){ const k=HELPER_KINDS101.find(x=>x.kind===h.kind)||HELPER_KINDS101[0];
    const lvMul=1+Math.min(1.2,(Math.max(1,h.lv||1)-1)*0.15);
    shoot+=k.shoot*lvMul; gather+=k.gather*lvMul; heal+=(k.heal||0)*lvMul; }
  return { shoot:Math.round(shoot), gatherMul:1+Math.min(1.0,gather), heal:Math.round(heal), count:hs.length };
}
export function captureReady101(hp, maxHp){ return hp>0 && hp<=Math.max(10, Math.round(maxHp*0.35)); } // 打到殘血先俘虜認主，唔打死
// 玩家追殺只射傷唔打死：血跌到10%自動回城，100%復原先再出；勝者獎勵，傷者掉一件野外獵物
export const WOUND_RETURN_PCT101 = 10;
export function woundReturn101(hp, maxHp){ return hp <= Math.max(1, Math.round(maxHp*WOUND_RETURN_PCT101/100)); }
export function recoveryMs101(hp, maxHp, healerCount){ // 後台按傷勢判斷復原時間，藥師幫手加速
  const missing = Math.max(0, maxHp-hp);
  const perHp = 1200 / (1 + Math.min(4,Math.max(0,healerCount||0))*0.5);
  return Math.round(missing*perHp);
}
export function recoveryProgress115(fromHp, startAt, now, healerCount){ // v115逐格回血:時間戳結算,重載/離線都計,唔靠再撳
  const from=Math.max(1,Math.min(100,fromHp||100));
  if(from>=100) return {hp:100,waitS:0,done:true,until:0};
  const total=recoveryMs101(from,100,healerCount);
  const start=Math.min(now, startAt||now); // 撥鐘返轉頭唔卡死
  const until=start+total, elapsed=Math.max(0,now-start);
  if(elapsed>=total) return {hp:100,waitS:0,done:true,until};
  const hp=Math.min(99, Math.floor(from+(100-from)*elapsed/total));
  return {hp:Math.max(from,hp),waitS:Math.ceil((until-now)/1000),done:false,until};
}
export const PREY101 = Object.freeze({ land:"🐺獸皮", sea:"🦈海獸珠", bird:"🦅飛羽", mystery:"🎒神秘包袱", rival:"🏆獵物獎勵" });
// 礦石分級 + 主城煉石室提煉（越高級越難出、越難升）+ 保底微增 + DNA異變食礦加成
export const ORE_GRADES101 = Object.freeze([
  { id:"common", label:"🪨凡礦", refineTo:"spirit", need:3, chance:0.55 },
  { id:"spirit", label:"🔷靈礦", refineTo:"mystic", need:4, chance:0.32 },
  { id:"mystic", label:"🟣玄礦", refineTo:"heaven", need:5, chance:0.14 },
  { id:"heaven", label:"🌟天礦", refineTo:null, need:0, chance:0 },
]);
export function oreDrop101(roll, streak, hasMiner){ // 山礦採集掉礦等級（高階更稀有）
  const bonus=(hasMiner?0.03:0)+Math.min(0.06,Math.max(0,streak)*0.008);
  const r=Math.max(0,Math.min(0.999,roll));
  if(r<0.005+bonus*0.18) return "heaven";
  if(r<0.04+bonus*0.55) return "mystic";
  if(r<0.22+bonus) return "spirit";
  return "common";
}
export function refineOre101(ores, gradeId, roll, minerCount, pityCount=0){
  const g=ORE_GRADES101.find(x=>x.id===gradeId);
  if(!g||!g.refineTo) return { ok:false, reason:"呢級唔可以再提煉" };
  const have=Math.max(0,Math.floor(ores?.[gradeId])||0);
  if(have<g.need) return { ok:false, reason:`要${g.need}粒${g.label}先煉得` };
  const minerBonus=Math.min(0.10,Math.max(0,minerCount||0)*0.035);
  const pityBonus=Math.min(0.20,Math.max(0,Math.floor(pityCount)||0)*0.04);
  const chance=Math.min(0.85, g.chance+minerBonus+pityBonus);
  const next={...ores}; next[gradeId]=have-g.need;
  if(Math.max(0,Math.min(0.999,roll))<chance){ next[g.refineTo]=(next[g.refineTo]||0)+1;
    return { ok:true, success:true, ores:next, chance, to:g.refineTo, pityNext:0 }; }
  next[gradeId]+=1; // 失敗唔全清：退返1粒並累積保底
  return { ok:true, success:false, ores:next, chance, to:g.refineTo, pityNext:Math.min(5,(Math.floor(pityCount)||0)+1) };
}
export function bestOre101(ores){ for(let i=ORE_GRADES101.length-1;i>=0;i--)
  if((ores?.[ORE_GRADES101[i].id]||0)>0) return ORE_GRADES101[i].id; return null; }
export const ORE_MUTATE_P101 = Object.freeze({ common:0.03, spirit:0.05, mystic:0.08, heaven:0.12 }); // 食礦異變翻位率，越高級越勁，power仍封頂

// v150 關卡制進度 + 多階段大佬（普通 / 精英 / 巨型大佬）
export function stageType150(stage){
  const s=Math.max(1,Math.floor(stage)||1);
  if(s%5===0) return "boss";
  if(s%3===0) return "elite";
  return "normal";
}
export function nextBossStage150(stage){
  const s=Math.max(1,Math.floor(stage)||1);
  return Math.ceil(s/5)*5;
}
export function stageReward150(stage, roll=0.5){
  const s=Math.max(1,Math.floor(stage)||1), type=stageType150(s);
  const carry=Math.min(28, (type==="boss"?14:type==="elite"?10:6) + Math.floor(s*1.2));
  const xp=(type==="boss"?45:type==="elite"?26:14) + s*4;
  const r=Math.max(0,Math.min(0.999,Number(roll)||0));
  let oreGrade="common", oreCount=1;
  if(type==="boss"){
    oreCount=s>=10?2:1;
    if(s>=10 && r<0.18) oreGrade="heaven";
    else if(r<0.42) oreGrade="mystic";
    else oreGrade="spirit";
  } else if(type==="elite"){
    if(s>=9 && r<0.22) oreGrade="mystic";
    else if(r<0.58) oreGrade="spirit";
    else oreGrade="common";
  } else {
    if(s>=8 && r<0.25) oreGrade="spirit";
    else oreGrade="common";
  }
  return { stage:s, type, carry, xp, oreGrade, oreCount };
}
export const GUN_RANGE_BASE151 = 11;
export const GUN_RANGE_MAX_LV151 = 8;
export const GUN_RANGE_COSTS151 = Object.freeze([
  { grade:"common", need:2, add:1.8 },
  { grade:"common", need:4, add:1.8 },
  { grade:"spirit", need:2, add:2.0 },
  { grade:"spirit", need:3, add:2.0 },
  { grade:"mystic", need:1, add:2.2 },
  { grade:"mystic", need:2, add:2.2 },
  { grade:"heaven", need:1, add:2.5 },
  { grade:"heaven", need:2, add:2.5 },
]);
export function gunRangeForLv151(lv){
  const n = Math.max(0, Math.min(GUN_RANGE_MAX_LV151, Math.floor(lv)||0));
  let r = GUN_RANGE_BASE151;
  for (let i = 0; i < n; i++) r += GUN_RANGE_COSTS151[i].add;
  return +r.toFixed(1);
}
export function upgradeGunRange151(ores, lv){
  const cur = Math.max(0, Math.floor(lv)||0);
  if (cur >= GUN_RANGE_MAX_LV151) return { ok:false, reason:"射程已升到頂級" };
  const cost = GUN_RANGE_COSTS151[cur];
  const have = Math.max(0, Math.floor(ores?.[cost.grade])||0);
  const label = ORE_GRADES101.find(x=>x.id===cost.grade)?.label || cost.grade;
  if (have < cost.need) return { ok:false, reason:`要${cost.need}粒${label}（現有${have}）`, cost };
  const next = { ...(ores||{}) };
  next[cost.grade] = have - cost.need;
  return { ok:true, ores:next, lv:cur+1, range:gunRangeForLv151(cur+1), cost };
}
export function stageBossProfile150(stage, baseKind, lv, tier){
  const s=Math.max(1,Math.floor(stage)||1), type=stageType150(s);
  const base=BEASTS101[baseKind]||BEASTS101.land;
  const rawHp=base.hp + Math.floor((Math.max(1,lv)-1)*3.5) + Math.max(0,Math.floor(tier)||0)*2.5 + (s-1)*6;
  if(type==="boss"){
    return {
      type:"boss",
      label:`👑第${s}關大佬·狂爪巨獸`,
      scale:1.95,
      hp:Math.round(rawHp*2.35),
      dmg:Math.max(5,Math.round((base.dmg+Math.floor(s*0.35))*1.1)),
      xp:42+s*6,
      shockwaveDmg:Math.max(6,7+Math.floor(s*0.45)),
      minions:s>=10?2:1,
      biteMs:2800
    };
  }
  if(type==="elite"){
    return {
      type:"elite",
      label:`⚡第${s}關精英·鐵甲守護獸`,
      scale:1.42,
      hp:Math.round(rawHp*1.55),
      dmg:Math.max(4,Math.round((base.dmg+Math.floor(s*0.25))*1.0)),
      xp:24+s*4,
      shockwaveDmg:Math.max(5,5+Math.floor(s*0.3)),
      minions:0,
      biteMs:2900
    };
  }
  return {
    type:"normal",
    label:base.label,
    scale:1.05,
    hp:Math.round(rawHp*1.0),
    dmg:Math.max(3,Math.round(base.dmg*0.8)+Math.floor((s-1)*0.15)),
    xp:base.xp+s*2,
    shockwaveDmg:0,
    minions:0,
    biteMs:3000
  };
}

// v102 Peter追殺機制:每受傷10%跌一份獎勵,跌晒冇得跌,血剩10%回城
export function woundBands102(hp,maxHp){ const pct=Math.max(0,Math.min(100,hp/Math.max(1,maxHp)*100));
  return Math.min(9,Math.floor((100-pct)/10)); } // 90%->1 ... 10%->9
export function woundDrops102(prevHp,newHp,maxHp,have){
  const crossed=Math.max(0,woundBands102(newHp,maxHp)-woundBands102(prevHp,maxHp));
  return Math.min(crossed,Math.max(0,Math.floor(have)||0)); }
export function fleeDrop102(carry){ return Math.ceil(Math.max(0,Math.floor(carry)||0)/2); }

export const WILD_R103 = 8; // 野外保護圈半徑:覆蓋地貌伸展,圈內唔佔領唔建造
export function inWild103(x,z){ return DESTS101.some(d=>Math.hypot(x-d.x,z-d.z)<=WILD_R103); }

// v110 Peter真機:人已喺城入面撳狩獵,負重40/40+今日池120/120就跳「先返城交貨」卡死,冇交貨掣。
// 自動交貨計劃(純邏輯):倉庫待交先入池(FIFO),再交背包;池滿剩貨卸入倉庫待交(上限一背包40,唔繞過每日120池,明日自動入池)。
export const WAREHOUSE_CAP110 = 40;
export function autoDeliverPlan110(carry, pending, poolRoom){
  let c=Math.max(0,Math.floor(carry)||0), w=Math.max(0,Math.floor(pending)||0);
  let room=Math.max(0,Math.floor(poolRoom)||0);
  const grantedFromPending=Math.min(w,room); w-=grantedFromPending; room-=grantedFromPending;
  const grantedFromCarry=Math.min(c,room); c-=grantedFromCarry; room-=grantedFromCarry;
  const movedToWarehouse=Math.min(c,Math.max(0,WAREHOUSE_CAP110-w)); c-=movedToWarehouse; w+=movedToWarehouse;
  return { granted:grantedFromPending+grantedFromCarry, grantedFromPending, grantedFromCarry,
    movedToWarehouse, carry:c, pending:w };
}

// v143 招攬費用：先扣負重🎒(advCarry101)，唔夠先扣已入帳材料(st.materials)，合計>=8先招到。
// 新玩家首獵 materials=0 但負重40/40，舊版只扣材料令招攬永遠灰住兼被咬。扣負重只係少交8份貨，
// 唔派材料、唔入120池、pending唔郁，autoDeliverPlan110照舊封頂，唔會超發。
export const RECRUIT_COST143 = 8;
export function recruitPay143(carry, materials, cost=RECRUIT_COST143){
  const c=Math.max(0,Math.floor(carry)||0), m=Math.max(0,Math.floor(materials)||0);
  const need=Math.max(0,Math.floor(cost)||0);
  const fromCarry=Math.min(c,need), fromMaterials=Math.min(m,need-fromCarry);
  const paid=fromCarry+fromMaterials;
  return { ok:paid>=need, cost:need, fromCarry, fromMaterials, short:need-paid,
    carry:c-fromCarry, materials:m-fromMaterials, total:c+m };
}
export function recruitLabel143(carry, materials){
  const p=recruitPay143(carry,materials);
  if(p.fromMaterials===0) return "🍖招攬-8🎒";
  if(p.fromCarry===0) return "🍖招攬-8材料";
  return `🍖招攬-8🎒${p.fromCarry}+材料${p.fromMaterials}`;
}

// v132 單一來源：神秘人物身份喺初遇定死，劇情/招攬/幫手清單共用同一個名，稱號唔取代人名
export const MYSTERY_PERSON132 = Object.freeze({
  forest:{ name:"黑衣人", title:"逃犯", line:"「……多謝唔殺之恩，我識開鎖，日後幫得上手。」" },
  mountain:{ name:"老何", title:"尋寶客", line:"「好嘢，跟你有肉食，我識睇礦脈，帶埋我啦。」" },
  river:{ name:"水客", title:"走私客", line:"「算你贏，我識游水摸魚，日後聽你支笛。」" },
  sea:{ name:"阿水", title:"遇難水手", line:"「多謝救命之恩！我識睇風向，跟你出海冇有怕。」" },
  desert:{ name:"阿沙", title:"綠洲嚮導", line:"「多謝你，我識搵水源，沙漠入面跟住我。」" },
  volcano:{ name:"阿燼", title:"熔岩採集者", line:"「多謝你，我識睇熔岩流向，唔會帶錯路。」" },
  snow:{ name:"阿雪", title:"雪原信使", line:"「多謝你，我識雪原小路，送信搵人包喺我身上。」" },
  grass:{ name:"阿青", title:"草原牧者", line:"「多謝你，我識睇獸群腳印，草原邊度安全我最熟。」" },
});
export function person132(terrain, usedNames){
  const base = MYSTERY_PERSON132[terrain] || MYSTERY_PERSON132.forest;
  const used = new Set(Array.isArray(usedNames) ? usedNames : []);
  let name = base.name;
  const suffix132 = ["二","三","四","五","六","七"];
  for (let i = 0; used.has(name) && i < suffix132.length; i++) name = base.name + suffix132[i];
  return Object.freeze({ name, title:base.title, line:base.line, who:base.title + "「" + name + "」" });
}
// v132 入鏡判定純邏輯：NDC 喺安全範圍內先算入鏡，距離夠但鏡頭外唔算
export function inFrame132(ndc){
  if (!ndc || !Number.isFinite(ndc.x) || !Number.isFinite(ndc.y) || !Number.isFinite(ndc.z)) return false;
  return ndc.z > -1 && ndc.z < 1 && Math.abs(ndc.x) <= 0.88 && ndc.y >= -0.66 && ndc.y <= 0.62;
}
export function dirHint132(dx, dz){
  const dirs132 = ["北↑","東北↗","東→","東南↘","南↓","西南↙","西←","西北↖"];
  const dist132 = Math.round(Math.hypot(dx, dz));
  const dir132 = dirs132[Math.round(((Math.atan2(dx, -dz) * 180 / Math.PI) + 360) / 45) % 8];
  return dir132 + " 約" + dist132 + "步";
}
// v132 HP 單一來源純邏輯：所有顯示同存檔都經呢個夾值，唔再各計各
export function clampHp132(v){
  const n132 = Math.round(Number(v));
  if (!Number.isFinite(n132)) return 100;
  return Math.max(1, Math.min(100, n132));
}

// v134 對白加密純邏輯
// 採集閒聊機會同全域冷卻分開計
export const CHAT134 = Object.freeze({ gatherChance:0.25, cooldownMs:10000, firstAmbientMs:12000, ambientMs:28000 });
export function chatDue134(now, lastAt, inCombat, npcBusy){
  if (inCombat || npcBusy) return false;
  return Number(now) - Number(lastAt || 0) >= CHAT134.cooldownMs;
}
export function pickChat134(lines, seen, roll){
  const pool = Array.isArray(lines) ? lines.filter(Boolean) : [];
  if (!pool.length) return null;
  const seenSet = new Set(Array.isArray(seen) ? seen : []);
  let fresh = pool.map((text, index) => ({ text, index })).filter(x => !seenSet.has(x.index));
  const reset = fresh.length === 0;
  if (reset) fresh = pool.map((text, index) => ({ text, index }));
  const r = Math.max(0, Math.min(0.999, Number(roll) || 0));
  const picked = fresh[Math.floor(r * fresh.length)];
  return { text:picked.text, index:picked.index, reset };
}
// v134 獸王純邏輯
// 擊敗旗同補播旗分開
export const BEAST_KING134 = Object.freeze({
  scale:1.7, hpMul:1.8, dmgMul:1.5, reward:12, xp:60,
  lines:Object.freeze({
    lv6:"🌲阿狐：「你聽唔聽到？今日啲雀仔走得特別急，成個森林靜晒，呢種靜，我見過一次，嗰次之後死咗三隻老虎。」",
    lv10:"🌲阿狐：「尋日我見到佢喇——隻灰毛嘅大狼，企喺崖頂望住成個森林，眼神好似唔止係隻獸噉簡單。佢未落嚟搵食，仲未到時候。」",
    summary:"🌲阿狐：「森林深處嗰隻灰毛獸王已經甦醒。去原始森林追到守護獸嗰章，佢會親自落嚟——唔好當普通走獸打。」",
    open:"🌲阿狐：「嚟喇。佢落返嚟喇。呢次唔係望，佢係嚟揀食物——你同我，都係佢眼入面嘅食物。」",
    enrage:"👑獸王嘶吼，灰毛炸起，半血後咬得更快更狠！",
    win:"🌲阿狐：「……呢隻森林，終於可以再瞓返個安樂覺。」",
    ambient:"🌲樹梢頂，風聲好似有獸嘶吼，又好似冇。"
  })
});
export function beastKingStage134(lv, flags){
  const level = Math.max(1, Math.floor(lv) || 1);
  const f = flags && typeof flags === "object" ? flags : {};
  if (f.defeated) return null;
  if (level >= 15) return f.summarySeen ? null : "summary";
  if (level >= 10) return f.seen10 ? null : "lv10";
  if (level >= 6) return f.seen6 ? null : "lv6";
  return null;
}
export function beastKingEligible134(lv, terrain, flags){
  return Math.max(1, Math.floor(lv) || 1) >= 15 && terrain === "forest" && !(flags && flags.defeated);
}
export function beastKingStats134(lv, tier){
  const baseHp = BEASTS101.land.hp + Math.floor((Math.max(1, lv) - 1) * 4) + Math.max(0, Math.floor(tier) || 0) * 2;
  return {
    hp:Math.round(baseHp * BEAST_KING134.hpMul),
    dmg:Math.round(BEASTS101.land.dmg * BEAST_KING134.dmgMul),
    xp:BEAST_KING134.xp,
    reward:BEAST_KING134.reward
  };
}
export function kingRewardSplit134(reward, carry, pending){
  const total = Math.max(0, Math.floor(reward) || 0);
  const carryRoom = Math.max(0, CARRY_CAP101 - Math.max(0, Math.floor(carry) || 0));
  const pendingRoom = Math.max(0, WAREHOUSE_CAP110 - Math.max(0, Math.floor(pending) || 0));
  const toCarry = Math.min(total, carryRoom);
  const toPending = Math.min(total - toCarry, pendingRoom);
  return { toCarry, toPending, lost:total - toCarry - toPending };
}

// v144 鏡頭穿樹幹：樹喺鏡頭同主角之間（投影 t 0.05..1.02、垂距細）或貼鏡頭先隱藏嗰棵，
// 唔郁其他樹；wasHidden 闊啲門檻做 hysteresis，防邊界閃爍。純幾何，xz 平面。
export function treeOccludes144(cam, hero, tree, wasHidden=false){
  if(!cam||!hero||!tree) return false;
  const dx=hero.x-cam.x, dz=hero.z-cam.z, len2=dx*dx+dz*dz;
  const camDist=Math.hypot(tree.x-cam.x, tree.z-cam.z);
  if(camDist < (wasHidden?3.2:2.6)) return true; // 鏡頭入咗樹幹/樹冠，成屏紋理
  if(len2<0.01) return false;
  const t=((tree.x-cam.x)*dx+(tree.z-cam.z)*dz)/len2;
  if(t<=0.05||t>=1.02) return false; // 主角身後嘅樹係框景，唔隱藏
  const perp=Math.abs((tree.x-cam.x)*dz-(tree.z-cam.z)*dx)/Math.sqrt(len2);
  return perp < (wasHidden?1.95:1.45);
}
