import test from "node:test"; import assert from "node:assert"; import { readFileSync } from "node:fs";
import { DESTS101, inWild103, fleeDrop102 } from "../js/defense/adventure101.js";
const live=readFileSync(new URL("../js/defense/live94.js",import.meta.url),"utf8");
const core=readFileSync(new URL("../js/core34.js",import.meta.url),"utf8");
test("v103逃走真扣負重唔俾註解食",()=>{ assert.equal(fleeDrop102(39),20);
  assert.match(live,/st\.advCarry101-=drop; save94\(\);/);
  assert.doesNotMatch(live,/\/\/[^\n]*st\.advCarry101-=drop/); });
test("v103目的地野外保護圈唔佔領唔起樓",()=>{ for(const d of DESTS101) assert.ok(inWild103(d.x,d.z),d.id);
  assert.ok(!inWild103(0,7)); assert.match(core,/inWild103\(av\.position\.x,av\.position\.z\)\) return null/);
  assert.match(core,/if\(inWild103\(x,z\)\) return "🌲城外野外/);
  assert.match(live,/__aenoAdvOutside103=true/); });
test("v103密鑰面板1/4屏",()=>{ assert.doesNotMatch(live,/62dvh/);
  assert.match(live,/panelDrag119/); }); // v119面板可拖拉,render唔重置高度
test("v103受傷重載補復原計時唔鎖死",()=>{ assert.match(live,/advRecoverBegin115/); assert.match(live,/recoveryProgress115/); });
test("v103 Ask防重撳切供應商",()=>{ assert.match(live,/byokAskBusy103/);
  assert.match(live,/if \(byokAskBusy103\) return;/); assert.match(live,/finally \{ byokAskBusy103 = false;/); });
test("v103 model逐供應商分存遷移",()=>{ assert.match(live,/raw\.models\[raw\.provider\]=raw\.model/);
  assert.match(live,/const models = \{\.\.\.\(old\.models\|\|\{\}\), \[provider\]:model\}/);
  assert.match(live,/saved\.models\?\.\[prov\.value\]/); });
