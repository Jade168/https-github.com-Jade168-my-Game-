import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const live = fs.readFileSync("js/defense/live94.js", "utf8");
const core = fs.readFileSync("js/core34.js", "utf8");
const m83 = fs.readFileSync("js/models83.js", "utf8");
const idx = fs.readFileSync("index.html", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");

test("v176 buildTag, query strings, SW rev, and public parity", () => {
  assert.match(idx, />v176</);
  assert.match(idx, /core34\.js\?v=176/);
  assert.match(idx, /live94\.js\?v=176/);
  assert.match(sw, /SW_REV = "v176-/);
  assert.equal(fs.readFileSync("public/js/defense/live94.js", "utf8"), live);
  assert.equal(fs.readFileSync("public/js/core34.js", "utf8"), core);
  assert.equal(fs.readFileSync("public/js/models83.js", "utf8"), m83);
  assert.equal(fs.readFileSync("public/sw.js", "utf8"), sw);
});

test("v176 soft glowing hit sparks, real species nameplate, tighter formation, single visible shoot button", () => {
  assert.match(live, /function glowTex159\(\)/);
  assert.match(live, /PointsMaterial\(\{map:glowTex159\(\)/);
  assert.match(live, /ARCH_LABEL176/);
  assert.match(live, /beastPlate131\(g,ctl28\.arch\|\|kind/);
  assert.match(live, /id="wildShoot104" style="display:none"/);
  assert.match(live, /fx175\*\(2\.4\+rank\*0\.8\)/);
});

test("v176 seamless territory fog and slimmer pine outlines", () => {
  assert.match(core, /fillRect\(px,py,cs\+0\.6,cs\+0\.6\)/);
  assert.doesNotMatch(core, /fillRect\(px\+1\.4,py\+1\.4/);
  assert.match(m83, /0\.009\)/);
});
