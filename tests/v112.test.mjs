import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("v114 audit batch",()=>{
 assert.match(read("index.html"),/>v126</); assert.match(read("sw.js"),/aeno-v3-126-clue-live/);
 const live=read("js/defense/live94.js"),core=read("js/core34.js"),main=read("js/main.js"),css=read("style.css");
 assert.match(live,/from "\.\.\/world\/wild\.js"/); assert.match(live,/outlined112/); assert.match(live,/animateBeast112/);
 assert.match(live,/wildActShoot112/); assert.match(live,/wildActCapture112/); assert.match(live,/wildActRecruit112/);
 assert.match(live,/forceContextLoss/); assert.match(main,/wildWrap104/); assert.match(main,/webglcontextrestored/);
 assert.match(core,/openBattlePrep112/); assert.match(core,/gross112/); assert.match(core,/已入帳/);
 assert.match(core,/20,000,000/); assert.match(core,/精英0\.015\/獸王0\.075/); assert.match(core,/previewSimAeno\("fragment",1\)<=0/);
 assert.match(css,/#corePanel,#buildSheet,#techSheet,#listSheet72,#master74[^\n]*25dvh/);
 assert.doesNotMatch(read("js/state.js"),/roomMicro=Math\.round/);
});
