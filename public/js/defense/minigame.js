import { rngInt } from "../foundation/rng.js";
import { grantMaterials } from "./economy.js";
// 1個採集小遊戲純邏輯:獎勵入共用池,同種子txId防重刷
export function gatherRound(seed, roundId){
  const spots = Array.from({length:6},(_,i)=>rngInt(seed,"gather",roundId,i,0,3));
  return { roundId:String(roundId), spots, maxScore: spots.reduce((a,b)=>a+b,0) };
}
export function settleGather(ecoState, seed, roundId, score){
  const r=gatherRound(seed,roundId);
  const capped=Math.max(0,Math.min(Math.trunc(score)||0,r.maxScore));
  return grantMaterials(ecoState,`gather-${roundId}`,capped,"minigame");
}
