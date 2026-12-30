import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
import {recoveryProgress115, recoveryMs101} from "../js/defense/adventure101.js";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
test("v115 hp92逐格回100,草藥師加速,離線結算",()=>{
 const t0=1_000_000;
 assert.equal(recoveryMs101(92,100,0),9600);
 assert.equal(recoveryProgress115(92,t0,t0,0).hp,92);
 assert.ok(recoveryProgress115(92,t0,t0+4800,0).hp>92);
 assert.equal(recoveryProgress115(92,t0,t0+9600,0).hp,100);
 assert.equal(recoveryProgress115(92,t0,t0+9600,0).done,true);
 assert.ok(recoveryProgress115(92,t0,t0+6400,1).done); // 1草藥師:9600/1.5=6400
 assert.equal(recoveryProgress115(92,t0,t0+999999,0).hp,100); // 離線耐都滿
 assert.ok(recoveryProgress115(92,t0+99999,t0,0).waitS<=10); // 撥鐘唔卡死
});
test("v115返程起計+倒數chip+唔重置",()=>{
 const s=read("js/defense/live94.js");
 assert.match(s,/recoverChip115/); assert.match(s,/setInterval\(advRecoverTick115,500\)/);
 assert.match(s,/wildDispose104\(\); panel\.style\.display="block"; tab94="adv"; advRecoverBegin115/);
 assert.match(s,/已計緊,唔重置/); assert.match(read("index.html"),/>v148</);
 assert.match(read("sw.js"),/aeno-v3-148/);
});
test("v115海樹唔入水+獸比例+過場唔黑",()=>{
 const s=read("js/defense/live94.js");
 assert.match(s,/if\(i<4\)\{ x=sd142\*\(2\.7/); assert.match(s,/else if\(i<17\)\{ x=sd142\*\(3\.2/); assert.match(s,/n\.terrain==="river"&&z>-13\) z=Math\.max\(z,5\.5/); // v141海樹唔入水河樹唔入河
 assert.match(s,/kind==="bird"\?0\.58/); assert.doesNotMatch(s,/scale\.setScalar\(1\.65\)/); assert.match(s,/wing\.scale\.set\(0\.95,0\.42,1\.35\)/);
 assert.match(s,/wildFadeBar115/); assert.doesNotMatch(s,/wildFade104[\s\S]{0,400}background:#0a1024/);
});
