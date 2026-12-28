import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { wildNodes104, huntPick108, huntSpawn108 } from "../js/world/wild.js";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("v108 hunting ground: one-tap random place, roaming beasts+mystery in scene",()=>{
  const nodes=wildNodes104("aeno-planet-1","2026-12-27",3);
  const pick=huntPick108(nodes,4,20,0.5);
  assert.ok(pick && pick.index<4 && pick.supplyCost<=20);
  assert.equal(huntPick108(nodes,4,0,0.5),null); // 補給唔夠唔亂入
  const sp=huntSpawn108(nodes[0],0);
  assert.ok(sp.beasts.length>=3 && sp.beasts.length<=5);
  assert.ok(sp.beasts.every(b=>nodes[0].beastKinds.includes(b.kind)));
  const s=read("js/defense/live94.js");
  assert.match(s,/btnHunt108.*🏹野外狩獵/);
  assert.match(s,/btnHunt108\.onclick=huntDirect119/); // v119一撳直入唔彈面板
  assert.match(s,/huntPick108\(nodes,revealed,SUPPLY123\.max,Math\.random\(\),st\.advLv101\)/);
  assert.match(s,/roam108/); assert.match(s,/mystery108/);
  assert.match(s,/wildCapture108/); assert.match(s,/wildRecruit108/);
  assert.doesNotMatch(s,/fleeDrop102\(st\.advCarry101\); st\.advCarry101=d\.carry/); // 逃走真扣負重
  assert.match(read("index.html"),/>v123</);
  assert.match(read("sw.js"),/aeno-v3-123-hunt-story-supply/);
});
