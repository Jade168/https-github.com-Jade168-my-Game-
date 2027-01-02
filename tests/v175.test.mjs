import test from "node:test"; import assert from "node:assert"; import fs from "node:fs";
const live=fs.readFileSync("js/defense/live94.js","utf8");
test("v175 only big boss tame, front formation",()=>{
 assert.match(live,/cur%10===0/); assert.match(live,/只有大佬獸王/);
 assert.match(live,/獸王行主角前面擋/); assert.match(live,/助手行主角前面擋/);
 assert.equal(fs.readFileSync("public/js/defense/live94.js","utf8"),live);
 assert.match(fs.readFileSync("index.html","utf8"),/v175/);
});
