import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const s = read("js/defense/live94.js");

test("v140太陽入畫統一方向", () => {
  assert.match(s, /const SUN140=new THREE\.Vector3\(0\.172,0\.122,-0\.978\)/);
  assert.match(s, /makeEnhancedSky137\(skyTop136\.getHex\(\),skyMid137\.getHex\(\),horizon136\.getHex\(\),SUN140,SUN_COL140\)/);
  assert.match(s, /makeWaterMat137\(isRiver137,horizon136\.getHex\(\),SUN140,SUN_COL140\)/);
  assert.match(s, /sun\.position\.set\(SUN140\.x\*40,SUN140\.y\*40,SUN140\.z\*40\)/);
  assert.match(s, /hero\.position\.x\+SUN140\.x\*40/);
  assert.doesNotMatch(s, /SUN_DIR\.x\*40/);
});

test("v140夕陽色板遠山雲", () => {
  assert.match(s, /sea:\{top:0x16306e,mid:0xd94f63,horizon:0xffb36b/);
  assert.match(s, /ridgeFar140/);
  assert.match(s, /ridgeNear140/);
  assert.match(s, /disc=smoothstep\(0\.9982,0\.9993,sunDot\)/);
  assert.match(s, /scene\.fog=new THREE\.Fog\(env140\.fog,38,110\)/);
});

test("v140水面反光路濕沙石坐實", () => {
  assert.match(s, /pow\(glint140,180\.0\)\*3\.2\+pow\(glint140,24\.0\)\*0\.22/);
  assert.match(s, /water137\(160,84,0,-32,false\)/);
  assert.match(s, /const wet140=new THREE\.Mesh/);
  assert.match(s, /rocks\.castShadow=true; rocks\.receiveShadow=true/);
  assert.match(s, /foam140/);
});

test("v140軟件渲染唔再換走天空水面", () => {
  assert.doesNotMatch(s, /if\(soft137\)\{\s*scene\.add\(makeSkyColors136/);
  assert.doesNotMatch(s, /if\(soft137\)\{ const m137=flat/);
  assert.match(s, /toneMappingExposure=1\.0/);
  assert.match(s, /HemisphereLight\(0x8fa3d8,0x6a4a3a,0\.78\)/);
});

test("v140版本", () => {
  assert.match(read("index.html"), />v140<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-140-hunt-sunset/);
});
