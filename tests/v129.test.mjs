import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
const s=read("js/defense/live94.js");
test("v129撳開槍鎖最近遊走獸即射",()=>{
 assert.match(s,/cand129\.d>=11/);
 assert.match(s,/wild104\.beastMesh=r129\.mesh/);
 assert.match(s,/nearRoam129/);});
test("v129獸唔貼身遮主角",()=>{
 assert.match(s,/if\(rd<3\.8&&rd>0\.01\)/);
 assert.match(s,/hero\.position\.x-3\.9,tz117=hero\.position\.z-2\.5/);
 assert.match(s,/plate126\.scale\.set\(2\.0,0\.5,1\)/);});
test("v129版本",()=>{
 assert.match(read("index.html"),/>v129<\/span>/);
 assert.match(read("sw.js"),/aeno-v3-129-shoot-engage/);});
