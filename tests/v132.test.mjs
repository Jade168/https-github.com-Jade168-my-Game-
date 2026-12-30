import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
import {person132,inFrame132,dirHint132,clampHp132,MYSTERY_PERSON132} from "../js/defense/adventure101.js";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
const s=read("js/defense/live94.js");
test("v132人名單一來源海邊阿水全程同名",()=>{
 const p=person132("sea",[]);
 assert.equal(p.name,"阿水"); assert.equal(p.who,"遇難水手「阿水」");
 assert.equal(person132("sea",["阿水"]).name,"阿水二");
 assert.equal(MYSTERY_PERSON132.sea.name,"阿水");
 assert.doesNotMatch(s,/HELPER_NAMES101/);
 assert.match(s,/const name=personNow132\.name/);
 assert.match(s,/wild104\.person132=person132\(wild104\.node\?\.terrain/);
 assert.match(s,/adv\.person132=person132\(d\.id/);});
test("v132入鏡判定唔係距離判定",()=>{
 assert.equal(inFrame132({x:0,y:0,z:0}),true);
 assert.equal(inFrame132({x:1.4,y:0,z:0}),false);
 assert.equal(inFrame132({x:0,y:0.9,z:0}),false);
 assert.equal(inFrame132({x:0,y:-0.9,z:0}),false);
 assert.equal(inFrame132(null),false);
 assert.match(dirHint132(0,-20),/北↑ 約20步/);
 assert.match(s,/frameCheck132\(c132\.r\.mesh,wild104\.camera\)/);
 assert.match(s,/frameCheck132\(wild104\.beastMesh,wild104\.camera\)/);
 assert.match(s,/frameCheck132\(adv\.mesh,window\.__aenoScene\?\.camera\)/);
 assert.match(s,/未入鏡，唔可以隔空打／招攬/);});
test("v132觸發同咬人都要入鏡",()=>{
 assert.match(s,/rd<HUNT109\.triggerR && frameCheck132\(r\.mesh,camera\)/);
 assert.match(s,/md<7 && Date\.now\(\)>=\(wild104\.huntSafeUntil109\|\|0\) && frameCheck132\(mm,camera\)/);
 assert.match(s,/bd<\(wild104\.beast\.king134\?6\.0:5\.4\) && frameCheck132\(bm,camera\)/);
 assert.doesNotMatch(s,/!adv\.mesh \|\| Math\.hypot\(av\.position\.x-adv\.mesh/);});
test("v132 HP單一來源adv.hp即存檔值",()=>{
 assert.equal(clampHp132(0),1); assert.equal(clampHp132(137),100); assert.equal(clampHp132("x"),100);
 assert.match(s,/Object\.defineProperty\(adv,"hp"/);
 assert.match(s,/get\(\)\{ return clampHp132\(st\.advHp101\); \}/);
 assert.match(s,/set\(v132\)\{ st\.advHp101=clampHp132\(v132\); save94\(\); \}/);
 assert.match(s,/st\.advHp101=clampHp132\(st\.advHp101\);/);});
test("v132註解唔藏程式碼",()=>{
 for(const line of s.split("\n")){
  if(line.includes("// v132")) assert.doesNotMatch(line,/\/\/ v132[^"]*[;{}]/,line);
 }});
test("v132版本",()=>{
 assert.match(read("index.html"),/>v146<\/span>/);
 assert.match(read("sw.js"),/aeno-v3-146-undulating-tide3d/);});
