import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { wildSupply104, wildNodes104, toastMs120, SUPPLY120 } from "../js/world/wild.js";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("v120 toast大字停耐啲",()=>{ assert.ok(toastMs120("短")>=5000); assert.ok(toastMs120("x".repeat(30))>8000); assert.equal(toastMs120("x".repeat(200),true),12000);
  assert.match(read("style.css"),/#toast \{[^}]*font-size: clamp\(17px/); assert.match(read("js/defense/live94.js"),/toastMs120\(msg,true\)/); });
test("v120補給池24每小時回復唔封死",()=>{ const now=Date.parse("2026-12-28T08:00:00Z");
  assert.equal(wildSupply104(null,"2026-12-28",now).n,24);
  assert.equal(wildSupply104({day:"2026-12-28",n:0},"2026-12-28",now).n,6); // 舊檔遷移解封
  const s=wildSupply104({day:"2026-12-28",n:0,lastAt:now-3*3600e3},"2026-12-28",now); assert.equal(s.n,3); assert.ok(s.nextInMin<=60);
  assert.equal(wildSupply104({day:"2026-12-28",n:23,lastAt:now-9*3600e3},"2026-12-28",now).n,24); });
test("v120入場成本壓平偵察1點",()=>{ for(const n of wildNodes104("aeno-planet-1","2026-12-28",1)) assert.equal(n.supplyCost,[1,2,2,3,4][n.tier-1]);
  assert.equal(SUPPLY120.scoutCost,1); assert.doesNotMatch(read("js/defense/live94.js"),/補給-2|明日重置/); });
