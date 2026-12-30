import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
const s=read("js/defense/live94.js")+read("js/defense/adventure101.js"), paint=read("js/paint.js");
test("v125撳狩獵先揀目的地四卡兩撳入場",()=>{
 assert.match(s,/btnHunt108\.onclick=huntPick125/);
 assert.match(s,/on\("#advHunt118", \(\)=>huntPick125\(\)\)/);
 assert.match(s,/on\("#wildHunt108",huntPick125\)/);
 assert.match(s,/grid-template-columns:120px 120px/);
 for(const id of ["river","sea","mountain","forest"]) assert.match(s,new RegExp(`\\["${id}"`));
 assert.match(s,/pickRandom125/); assert.match(s,/今日去過/); assert.match(s,/⭐上次/);
 assert.match(s,/data-dest125[\s\S]*?wildStart104\(n\.index\)/);});
test("v125受傷只toast唔彈卡唔清進度",()=>{
 const seg=s.slice(s.indexOf("function huntPick125"),s.indexOf("function wildPick113"));
 assert.match(seg,/huntToast116\(deliverNote125\+`🩹受傷回血中/);
 assert.ok(seg.indexOf("huntToast116")<seg.indexOf("data-dest125"));});
test("v125駐守人物對白照用輪換",()=>{
 for(const t of ["老漁夫阿伯","拾貝女阿珠","老礦工石伯","狐狸精阿狐","呢條河我由細摸到大","退潮先有靚貝殼","越深嘅礦脈，獸越惡","我唔食你，淨係食你啲野果","天礦？我挖咗四十年"])
  assert.ok(s.includes(t),t);
 assert.match(s,/function destLine125/); assert.match(s,/destLine125\(n\.terrain\)/);});
test("v125神秘人物分地點身份幫手台詞事件里程碑",()=>{
 for(const t of ["逃犯","黑衣人","尋寶客","老何","走私客","水客","遇難水手","阿水","跟你有仗打，夠爽快","我條劍，開始手順喇","前面個方向，我見過有獸出沒","呢度係我哋地頭","城外四個方向嘅路，你都行熟咗"])
  assert.ok(s.includes(t),t);
 assert.match(s,/\[5,10,15,20\]/);});
test("v125 paint貼片獸毛紋樹冠草叢",()=>{
 assert.match(paint,/export function beastFurTexture/);
 assert.match(paint,/export function beastFurMaterial/);
 assert.match(s,/beastFurMaterial\(kind,col\)/);
 assert.match(s,/leafCardTexture\(0x2e7d46,i%3\)/);
 assert.match(s,/grassCardTexture/);
 assert.doesNotMatch(s,/crownGeo=n\.terrain==="desert"\?new THREE\.CylinderGeometry\(0\.22,0\.3,2\.4,7\):new THREE\.ConeGeometry/);});
test("v125版本AENO唔改",()=>{
 assert.match(read("index.html"),/>v148<\/span>/);
 assert.match(read("sw.js"),/aeno-v3-148-/);
 assert.doesNotMatch(s,/0\.0015|arenaAeno|dailyCap.*10/);});
