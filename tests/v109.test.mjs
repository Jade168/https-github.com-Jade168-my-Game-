import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { wildNodes104, huntSpawn108, huntPick108, HUNT109 } from "../js/world/wild.js";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("v109 hunt safe: spawn far, grace+cooldown, no chain surround",()=>{
  assert.ok(HUNT109.spawnMinR>=24 && HUNT109.graceMs>=5000 && HUNT109.cooldownMs>=6000);
  assert.ok(HUNT109.triggerR<9 && HUNT109.biteMs>2000);
  for(let slot=0;slot<50;slot++) for(const node of wildNodes104("aeno-planet-1","2026-12-27",slot)){
    const sp=huntSpawn108(node,0);
    assert.ok(sp.beasts.every(b=>b.r>=HUNT109.spawnMinR)); // 離主角出生點最少24,唔一入場貼身
    assert.ok(sp.mysteryR>=HUNT109.mysteryMinR);
  }
  const s=read("js/defense/live94.js");
  assert.match(s,/huntSafeUntil109:Date\.now\(\)\+HUNT109\.graceMs/); // 入場安全期
  assert.match(s,/huntSafeUntil109=Date\.now\(\)\+HUNT109\.cooldownMs/); // 戰後喘息
  assert.match(s,/!wild104\.beast && !safe109 && rd<HUNT109\.noticeR/); // 打緊一隻其他獸唔圍埋嚟
  assert.match(s,/!\(wild104\.roam108\|\|\[\]\)\.length/); // 採集唔再額外刷獸疊加
  assert.doesNotMatch(s,/\/\/[^\n]*const b=pickBeast101/); // 註解唔准食code(v96/v102同類bug)
  assert.match(s,/受傷未100%復原，休息約\$\{waitS109\}秒先再去野外狩獵/); // 撳狩獵入唔到即彈原因
  for(let slot=0;slot<100;slot++){ const nodes=wildNodes104("aeno-planet-1","2026-12-27",slot);
    const pick=huntPick108(nodes,8,20,0.9,1); if(pick) assert.ok(pick.tier<=2||nodes.every(n=>n.tier>2)); } // Lv1唔入tier3+
  assert.ok(huntSpawn108(wildNodes104("aeno-planet-1","2026-12-27",0)[0],0).beasts.length<=5);
  assert.match(s,/wildHudTop109/); assert.match(s,/onpointerdown/); // 開槍掣常駐唔俾重繪食撳
  assert.match(read("index.html"),/>v115</);
  assert.match(read("sw.js"),/aeno-v3-115-recovery-visible/);
});
