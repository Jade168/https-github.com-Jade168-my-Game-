import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const core = fs.readFileSync("js/core34.js", "utf8");
const css = fs.readFileSync("style.css", "utf8");
const index = fs.readFileSync("index.html", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");

test("v168 buildTag and SW rev at least v168", () => {
  assert.match(index, />v(?:16[89]|1[7-9]\d|[2-9]\d\d)</);
  assert.match(index, /core34\.js\?v=(?:16[89]|1[7-9]\d|[2-9]\d\d)/);
  assert.match(index, /style\.css\?v=(?:16[89]|1[7-9]\d|[2-9]\d\d)/);
  assert.match(sw, /SW_REV = "v(?:16[89]|1[7-9]\d|[2-9]\d\d)-/);
});

test("v168 HUD fix and larger central beacon", () => {
  assert.match(core, /bk\.textContent="🔑密鑰"/);
  assert.match(css, /#assistByok99,#assistCollapse\{white-space:nowrap!important/);
  assert.match(core, /g\.scale\.setScalar\(1\.32\)/);
  assert.match(core, /beamH=3\.4\+info\.tier\*0\.8/);
});

test("v168 era milestones, skins, and capped research -10%", () => {
  assert.match(core, /ERA_SKINS168/);
  assert.match(core, /ERA_GIFTS168/);
  assert.match(core, /function claimEraGift168/);
  assert.match(core, /function eraResearchMul168/);
  assert.match(core, /Math\.min\(2,\(1\+Math\.min\(0\.64,lab\*0\.08\)\)\*buildSpeedMul\(S\.workerAlloc\|\|\{\}\)\*eraResearchMul168\(\)\)/);
});

test("v168 house stories demolish-safe and farm offering capped below 100%", () => {
  assert.match(core, /HOUSE_STORIES168/);
  assert.match(core, /maxHouseLv/);
  assert.match(core, /function claimHouseStory168/);
  assert.match(core, /const FARM_OFFER_CAP168=92/);
  assert.match(core, /Math\.min\(FARM_OFFER_CAP168,S\.wallPct\+6\)/);
});

test("v168 preserves real AENO safety and public sync", () => {
  assert.equal((core.match(/function security58/g) || []).length, 1);
  assert.doesNotMatch(core.slice(core.indexOf("ERA_SKINS168"), core.indexOf("ERA_SKINS168") + 3200), /issueSimAeno/);
  assert.equal(fs.readFileSync("public/js/core34.js", "utf8"), core);
  assert.equal(fs.readFileSync("public/style.css", "utf8"), css);
  assert.equal(fs.readFileSync("public/sw.js", "utf8"), sw);
});
