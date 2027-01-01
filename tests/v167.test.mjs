import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const core = fs.readFileSync("js/core34.js", "utf8");
const index = fs.readFileSync("index.html", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");

test("v167 buildTag and SW rev at least v167", () => {
  assert.match(index, />v(?:16[7-9]|1[7-9]\d|[2-9]\d\d)</);
  assert.match(index, /core34\.js\?v=(?:16[7-9]|1[7-9]\d|[2-9]\d\d)/);
  assert.match(sw, /SW_REV = "v(?:16[7-9]|1[7-9]\d|[2-9]\d\d)-/);
});

test("v167 4-tier central hearth core", () => {
  assert.match(core, /CORE_TIERS167/);
  assert.match(core, /第一堆營火/);
  assert.match(core, /青銅燈塔/);
  assert.match(core, /工業光塔/);
  assert.match(core, /量子核心柱/);
  assert.match(core, /function buildCoreHearth167/);
  assert.match(core, /function pickCorePos167/);
});

test("v167 adjacency preview lines and chime", () => {
  assert.match(core, /function ghostSynergy167/);
  assert.match(core, /function updateGhostLinks167/);
  assert.match(core, /function playBuildChime167/);
  assert.match(core, /clearGhostLinks167\(\)/);
});

test("v167 worker warehouse carry, mood icons, and capped fly-to-warehouse", () => {
  assert.match(core, /function workerHome167/);
  assert.match(core, /carryBox167/);
  assert.match(core, /moodStarve167/);
  assert.match(core, /moodFull167/);
  assert.match(core, /function flyToWarehouse167/);
  assert.match(core, /\.slice\(0,6\)/);
});

test("v167 preserves real AENO safety and single security58", () => {
  assert.equal((core.match(/function security58/g) || []).length, 1);
  assert.doesNotMatch(core.slice(core.indexOf("CORE_TIERS167"), core.indexOf("CORE_TIERS167") + 5000), /issueSimAeno/);
});

test("v167 public synced", () => {
  assert.equal(fs.readFileSync("public/js/core34.js", "utf8"), core);
  assert.equal(fs.readFileSync("public/sw.js", "utf8"), sw);
  assert.equal(fs.readFileSync("public/style.css", "utf8"), fs.readFileSync("style.css", "utf8"));
});
