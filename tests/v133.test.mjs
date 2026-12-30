import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const read=f=>readFileSync(new URL("../"+f,import.meta.url),"utf8");
const s=read("js/defense/live94.js");
test("v133對白獨立通道唔俾任務訊息覆寫",()=>{
 assert.match(s,/npc133:"", npcKind133:"story", npcQueue133:\[\]/);
 assert.match(s,/function setNpc133\(text,kind134="story"\)/);
 assert.match(s,/id="wildNpc133"/);
 assert.match(s,/setNpc133\(npc117\)/);
 assert.doesNotMatch(s,/wild104\.msg=\(wild104\.deliverMsg110\|\|""\)\+\(npc117/);
 assert.match(s,/setNpc133\(DEST125\[n\.terrain\]\?\.warn/);
 assert.match(s,/on\("#wildNpc133",npcNext133\)/);});
test("v133海獸飛禽程序重塑零新資產",()=>{
 assert.match(s,/function seaBird133\(kind,col\)/);
 assert.equal((s.match(/seaBird133\(kind,col\)/g)||[]).length,3);
 assert.match(s,/side133/);
 assert.doesNotMatch(s,/quaternius/i);});
test("v133註解唔藏程式碼",()=>{
 for(const line of s.split("\n")){
  if(line.includes("// v133")) assert.doesNotMatch(line,/\/\/ v133[^"]*[;{}]/,line);
 }});
test("v133版本",()=>{
 assert.match(read("index.html"),/>v148<\/span>/);
 assert.match(read("sw.js"),/aeno-v3-148-joy-camera-freeze/);});
