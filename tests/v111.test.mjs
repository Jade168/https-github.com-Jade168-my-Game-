import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { autoDeliverPlan110 } from "../js/defense/adventure101.js";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("v111 old save auto-unload on boot/panel, not only hunt press (Peter v110 still stuck)",()=>{
  const r=autoDeliverPlan110(40,0,0); assert.equal(r.carry,0); assert.equal(r.pending,40);
  const s=read("js/defense/live94.js");
  assert.match(s,/autoDeliver110\("boot111"\)/); // 一入遊戲即卸
  assert.match(s,/autoDeliver110\("panel111"\)/); // 開面板即卸
  // 受傷閘之前先卸貨:狩獵/近郊/遠征三入口
  for(const src of ["hunt110","adv110","wild110"]){
    const i=s.indexOf(`autoDeliver110("${src}")`);
    assert.ok(i>0,src);
  }
  assert.ok(s.indexOf('autoDeliver110("hunt110")') < s.indexOf("waitS109=advRecoverCheck"));
  assert.match(read("index.html"),/>v146</);
  assert.match(read("sw.js"),/aeno-v3-146-undulating-tide3d/);
});
