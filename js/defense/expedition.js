import { rngInt } from "../foundation/rng.js";
import { ECO, expeditionLoot } from "./economy.js";
// 節點圖:山/河/雪林三地形,越深礦越好獸越強,撤退按economy規則
export const TERRAINS = Object.freeze(["mountain","river","snowforest"]);
export function expeditionMap(seed, depth=5){
  return Array.from({length:depth},(_,i)=>({
    node:i, terrain:TERRAINS[rngInt(seed,"exp-terrain",`n${i}`,0,0,2)],
    ore: 5+i*5+rngInt(seed,"exp-ore",`n${i}`,0,0,5),
    beast: 1+i, progressPct: Math.round((i+1)/depth*100) }));
}
export function settleExpedition(map, reachedNode, won){
  const raw = map.slice(0,reachedNode+1).reduce((a,n)=>a+n.ore,0);
  const progress = reachedNode<0?0:map[reachedNode].progressPct;
  return { raw, progressPct:progress, loot: expeditionLoot(raw,progress,won), entryFood:ECO.expeditionEntryFood };
}
// 單槽鑲嵌:基因power(0..100封頂)映射倍率1..1.25,再入economy乘算封頂1.35
export function socketBonus(genomePower){
  if(!Number.isFinite(genomePower)||genomePower<0||genomePower>100) throw new RangeError("power 0..100");
  return Math.round((1+genomePower/100*0.25)*1000)/1000;
}
