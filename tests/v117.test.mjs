import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
const s=read("js/defense/live94.js");
test("v117劇情台詞表首次全之後一句防洗版",()=>{
 assert.match(s,/STORY117/); assert.match(s,/老獵人阿石/); assert.match(s,/老礦工幽影/);
 assert.match(s,/storyLine117/); assert.match(s,/counts\[key\]\|\|0\)>=2/);
 assert.match(s,/STORY117\.helper\[kind\.kind\]/); assert.match(s,/mysteryLine117/);
 assert.match(s,/milestone/); assert.doesNotMatch(s,/story113/);});
test("v117敵人主角前方鏡頭內+出場彈跳",()=>{
 assert.match(s,/av\.rotation\.y; \/\/ v117獸喺主角正前方4\.2/);
 assert.match(s,/hero\.position\.z-4\.5/); assert.match(s,/spawn117/); assert.match(s,/baseScale117/);});
test("v117主角姿態後座受傷逃走到期回正",()=>{
 assert.match(s,/heroPose117\("recoil",160\)/); assert.match(s,/heroPose117\("hurt",260\)/);
 assert.match(s,/heroPose117\("flee",420\)/); assert.match(s,/hero\.rotation\.x=0/);});
test("v117獸地形配件肚皮雪鬃斑紋河鰭",()=>{
 assert.match(s,/雪原厚鬃/); assert.match(s,/沙漠\/草原斑紋/); assert.match(s,/肚皮貼片/);});
test("v117事件獨立觸發只領一次唔俾遇獸食",()=>{
 assert.match(s,/eventPending117/); assert.match(s,/eventDone117\[n\.id\]=1/);
 assert.match(s,/事件唔俾遇獸食咗/); assert.doesNotMatch(s,/seq===0 && act\.eventRoll<0\.35\)\{ \/\/ v112/);});
test("v117偵察受傷閘唔扣補給+版本",()=>{
 assert.match(s,/偵察唔扣補給/); assert.match(read("index.html"),/>v148</);
 assert.match(read("sw.js"),/aeno-v3-148-joy-camera-freeze/);});
test("v117戰鬥獸左前方唔俾主角遮",()=>{assert.match(s,/tx117=hero\.position\.x-\(wild104\.beast\.king134\?4.2:2.0\)/);assert.match(s,/唔俾主角身體遮住/);});
