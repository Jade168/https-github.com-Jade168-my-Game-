import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const core = fs.readFileSync("js/core34.js", "utf8");
const css = fs.readFileSync("style.css", "utf8");
const index = fs.readFileSync("index.html", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");

test("v169 buildTag and SW rev at least v169", () => {
  assert.match(index, />v(?:169|1[7-9]\d|[2-9]\d\d)</);
  assert.match(index, /core34\.js\?v=(?:169|1[7-9]\d|[2-9]\d\d)/);
  assert.match(index, /style\.css\?v=(?:169|1[7-9]\d|[2-9]\d\d)/);
  assert.match(sw, /SW_REV = "v(?:169|1[7-9]\d|[2-9]\d\d)-/);
});

test("v169 online processGoods67 no longer skipped by rawUse<3", () => {
  assert.doesNotMatch(core, /if\(rawUse<3\) continue;/);
  assert.match(core, /if\(rawUse<=0\) continue;/);
  assert.match(core, /if\(S\.overflow\[raw\]<=0\.001\) delete S\.overflow\[raw\];/);
});

test("v169 overflow claim count checks real warehouse room", () => {
  assert.match(core, /function claimableOverflow169/);
  assert.match(core, /if\(claimableOverflow169\(\)\)\{ n\+\+; items\.push\("滿倉溢出"\); \}/);
});

test("v169 removes floating mid-air Lv8/12 slabs over buildings and keeps skin trim visible", () => {
  assert.doesNotMatch(core, /bx\(g,plat\*0\.72,0\.5,plat\*0\.72,0xfff1d6,0,3\.05,0\)/);
  assert.doesNotMatch(core, /bx\(g,plat\+0\.3,0\.12,plat\+0\.3,0xf2c94c,0,3\.38,0\)/);
  assert.match(core, /const lpX=plat\*0\.44, lpZ=plat\*0\.44;/);
  assert.match(core, /const fpX=-plat\*0\.44, fpZ=plat\*0\.44;/);
  assert.match(core, /if\(sk169\.roof\)\{ bx\(g,plat\+0\.08,0\.09,plat\+0\.08,sk169\.roof,0,0\.28,0\); \}/);
});

test("v169 preserves era/story rewards via overflow and surfaces list badge", () => {
  assert.match(core, /function listBadge169/);
  assert.match(core, /tabBadge169/);
  assert.match(css, /\.tabBadge169\{/);
  assert.equal((core.match(/S\.overflow\[k\]=Math\.min\(Math\.max\(S\.overflow\[k\]\|\|0,c169\*0\.5\)/g) || []).length, 2);
});

test("v169 preserves time-flow cap, real AENO safety, and public sync", () => {
  assert.equal((core.match(/function security58/g) || []).length, 1);
  assert.match(core, /Math\.min\(2,\(1\+Math\.min\(0\.64,lab\*0\.08\)\)\*buildSpeedMul\(S\.workerAlloc\|\|\{\}\)\*eraResearchMul168\(\)\)/);
  assert.match(core, /const GAME_DAYS_PER_REAL_MIN=10\*365\/1440;/);
  assert.equal(fs.readFileSync("public/js/core34.js", "utf8"), core);
  assert.equal(fs.readFileSync("public/style.css", "utf8"), css);
  assert.equal(fs.readFileSync("public/sw.js", "utf8"), sw);
});
