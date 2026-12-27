import test from "node:test"; import assert from "node:assert/strict";
import { ECO,newEcoState,rollDay,grantMaterials,expeditionLoot,socketMultiplier } from "../js/defense/economy.js";
import { validateOrders,builtinCommander,CP_MAX } from "../js/defense/commander.js";
import { waveFor,COUNTER } from "../js/defense/waves.js";
import { expeditionMap,settleExpedition,socketBonus } from "../js/defense/expedition.js";
import { settleGather } from "../js/defense/minigame.js";
import { createGenome,applyGenomeDelta,registerDecoder } from "../js/foundation/genome.js";
import { createSimState } from "../js/foundation/sim.js";

test("數字表凍結",()=>{ assert.equal(ECO.dailyMaterialCap,120); assert.equal(ECO.budgetMultiplierCap,1.35);
  assert.equal(CP_MAX,6); assert.equal(COUNTER.bow.flyer,1.15); assert.equal(socketBonus(100),1.25);
  assert.equal(socketMultiplier([1.25,1.15,1.15]),1.35); });
test("攻擊:reload重放+改鐘回撥唔重置",()=>{
  let s=newEcoState("2026-12-26"); let r=grantMaterials(s,"tx1",50); s=r.state; assert.equal(r.granted,50);
  s=JSON.parse(JSON.stringify(s)); // reload
  r=grantMaterials(s,"tx1",50); assert.equal(r.granted,0); assert.equal(r.duplicate,true);
  s=rollDay(s,"2026-12-25"); assert.equal(s.earnedToday,50); // 回撥唔重置
  s=rollDay(s,"2026-12-27"); assert.equal(s.earnedToday,0); });
test("攻擊:即入即退刷礦期望負",()=>{
  const map=expeditionMap(7,5); const early=settleExpedition(map,0,false);
  assert.ok(early.progressPct<30||early.loot<=Math.floor(early.raw*0.7));
  assert.equal(expeditionLoot(100,10,false),0); assert.equal(expeditionLoot(100,50,false),70);
  assert.equal(expeditionLoot(100,50,true),100); });
test("30日刷模擬唔超上限",()=>{
  for(let d=0;d<30;d++){ let s=newEcoState(`d${String(d).padStart(2,"0")}`);
    for(let i=0;i<50;i++){ const r=grantMaterials(s,`t${i}`,20,i%3?"expedition":"assistant"); s=r.state; }
    assert.ok(s.earnedToday<=120); assert.ok(s.assistantToday<=20); } });
test("驗證器亂命令+原子CP",()=>{
  const st={cpLeft:6,squads:[{id:"a",alive:true}],txIds:[]};
  assert.equal(validateOrders(st,[{type:"focus",dir:0,target:"siege",txId:"1"}]).ok,true);
  assert.equal(validateOrders(st,[{type:"focus",dir:9,txId:"1"}]).ok,false);
  assert.equal(validateOrders(st,[{type:"deploy",dir:0,squad:"a",txId:"1"},{type:"deploy",dir:1,squad:"a",txId:"2"},{type:"deploy",dir:2,squad:"a",txId:"3"},{type:"focus",dir:3,txId:"4"}]).ok,false); // CP超
  assert.equal(validateOrders(st,[{type:"focus",dir:0,txId:"1",evil:1}]).ok,false);
  const b=builtinCommander({dirs:[{threat:2,siege:1,flyer:0,healer:0},{threat:0,siege:0,flyer:0,healer:0},{threat:1,siege:0,flyer:2,healer:0},{threat:0,siege:0,flyer:0,healer:0}]});
  assert.ok(b.orders.length>=2);
  const early=builtinCommander({dirs:[{threat:1,siege:0,flyer:0,healer:0,ground:3},{threat:0,siege:0,flyer:0,healer:0,ground:0},{threat:0,siege:0,flyer:0,healer:0,ground:0},{threat:0,siege:0,flyer:0,healer:0,ground:0}]});
  assert.ok(early.orders.length>=1); // v95 前期冇特殊獸都有建議
  assert.equal(validateOrders(st,[{type:"constructor",dir:0,txId:"x"}]).ok,false);
  assert.equal(validateOrders({cpLeft:NaN,squads:[],txIds:[]},[]).ok,false); });
test("波次確定性4方位",()=>{ assert.deepEqual(waveFor(42,3),waveFor(42,3)); assert.equal(waveFor(42,1).dirs.length,4); });
test("小遊戲同種子唔重刷",()=>{ let s=newEcoState("2026-12-26");
  let r=settleGather(s,9,"r1",999); s=r.state; const first=r.granted;
  r=settleGather(s,9,"r1",999); assert.equal(r.granted,0); assert.ok(first<=18); });
test("地基修復:decoder freeze/delta驗證/sim驗證",()=>{
  assert.throws(()=>registerDecoder("animal",()=>{}),/frozen/);
  const g=createGenome(1,"x",128);
  assert.throws(()=>applyGenomeDelta(g,[999]),/out of range/);
  assert.throws(()=>applyGenomeDelta(g,[1,1]),/duplicated/);
  assert.throws(()=>createSimState(1,[{id:5,team:0,x:0,y:0,hp:1,atk:1,range:1}]),/string/);
  assert.throws(()=>createSimState(1,[{id:"a",team:0,x:0,y:0,hp:NaN,atk:1,range:1}]),/finite/); });

import { cleanTimedBase98, cleanTimedWin98, timedDelta98, timedCanClaim98, cleanEco98, rollEco98, mergeArena98 } from "../js/defense/shared98.js";
test("v98時間任務消耗制:一個行動唔領兩窗",()=>{
  const base={built:0,explored:25,tide:0,gen:0,arena:0};
  let c={...base,built:1}; // 一個行動
  assert.equal(timedDelta98(c,base),1);
  assert.equal(timedCanClaim98(c,base,{}),true);
  assert.equal(timedCanClaim98(c,base,{am:1}),false); // 領咗一窗,同一行動唔開第二窗
  c={...c,explored:26}; assert.equal(timedCanClaim98(c,base,{am:1}),true);
  assert.equal(timedCanClaim98(c,base,{am:1,pm:1}),false);
  // 舊檔缺key補現值唔追討;win清洗未知id
  const b2=cleanTimedBase98({built:3},{built:9,explored:40,tide:2,gen:1,arena:5});
  assert.deepEqual(b2,{built:3,explored:40,tide:2,gen:1,arena:5});
  assert.deepEqual(cleanTimedWin98({am:1,evil:1,pm:0,night:2}),{am:1,night:2});
  assert.deepEqual(cleanTimedBase98(null,c),c); });
test("v98材料四來源合計120+遷移合併防重複",()=>{
  let eco=newEcoState("2026-12-27");
  for(const [src,amt] of [["defense",50],["expedition",50],["minigame",50],["arena",50]]){
    const r=grantMaterials(eco,`tx-${src}`,amt,src); eco=r.state; }
  assert.equal(eco.earnedToday,120); // 四來源合計封頂,唔係240
  // 舊檔同日合併:eco已賺80+射擊場舊got80 -> 封頂120,重複合併唔再加
  let m=mergeArena98({...newEcoState("2026-12-27"),earnedToday:80},"2026-12-27",80,null);
  assert.equal(m.eco.earnedToday,120); assert.equal(m.merged,40);
  m=mergeArena98(m.eco,"2026-12-27",80,m.mergedDay); assert.equal(m.merged,0); assert.equal(m.eco.earnedToday,120);
  // 舊日got唔入今日池;未來日掛起
  assert.equal(mergeArena98(newEcoState("2026-12-27"),"2026-12-26",80,null).merged,0);
  assert.deepEqual(mergeArena98(newEcoState("2026-12-27"),"2026-12-28",30,null).pending,{day:"2026-12-28",got:30});
  // 清洗+20h守衛:唔夠20h唔重置,夠先重置,回撥唔退
  const dirty=cleanEco98({dayKey:"2026-12-27",earnedToday:999,assistantToday:99,txIds:["a",1]},"x");
  assert.equal(dirty.earnedToday,120); assert.equal(dirty.assistantToday,20); assert.deepEqual(dirty.txIds,["a"]);
  const now=Date.parse("2026-12-28T12:00:00Z");
  assert.equal(rollEco98(dirty,"2026-12-28",now,now-3600000).rolled,false);
  assert.equal(rollEco98(dirty,"2026-12-28",now,now-21*3600000).rolled,true);
  assert.equal(rollEco98(dirty,"2026-12-26",now,0).rolled,false); });

import { parseAiOrders98 } from "../js/defense/shared98.js";
test("v98 BYOK AI建議經驗證器:非法擋/額外欄剝走",()=>{
  const ok=parseAiOrders98('{"orders":[{"type":"deploy","dir":0,"target":"any","materials":9999,"aeno":100},{"type":"focus","dir":1,"target":"siege"}]}');
  assert.equal(ok.length,2); assert.equal("materials" in ok[0],false); assert.equal("aeno" in ok[0],false);
  assert.equal(validateOrders({cpLeft:6,squads:[],txIds:[]},ok).ok,true);
  for(const bad of ['{"orders":[{"type":"evil","dir":0}]}','{"orders":[{"type":"deploy","dir":9}]}',
    '{"orders":[{"type":"deploy","dir":0},{"type":"deploy","dir":1},{"type":"deploy","dir":2},{"type":"deploy","dir":3}]}',
    '唔係json','{"orders":"x"}']){
    const p=parseAiOrders98(bad);
    assert.ok(p===null||validateOrders({cpLeft:6,squads:[],txIds:[]},p).ok===false,bad); } });
