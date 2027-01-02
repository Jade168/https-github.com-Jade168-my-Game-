import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
const live = fs.readFileSync("js/defense/live94.js", "utf8");
const m28 = fs.readFileSync("js/models28.js", "utf8");
const index = fs.readFileSync("index.html", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");
test("v173 buildTag, live94 query and SW rev bumped", () => {
  assert.match(index, />v173</);
  assert.match(index, /live94\.js\?v=173/);
  assert.match(sw, /SW_REV = "v173-/);
  assert.match(sw, /models28\.js/);
  assert.doesNotMatch(sw, /species28|spirit28/);
});
test("v172 archetype mapping and tree stages", () => {
  for (const s of ['forest: "primate"', 'mountain: "dragon"', 'river: "herbivore"',
    'desert: "burrower"', 'volcano: "predator"', 'grass: "insect"',
    'kind === "bird") return "bird"', 'kind === "sea") return "aquatic"',
    '"tree_spirit"', '"tree_demon"', '"tree_transform"', '"tree_elf"'])
    assert.ok(m28.includes(s), s);
});
test("v172 lazy load, off switch, draco reject, fallback retained", () => {
  assert.match(m28, /models28"\) === "off"/);
  assert.match(m28, /KHR_draco_mesh_compression/);
  assert.match(live, /makeBeast28\(kind,terrain,\{ctx:"wild"\}\)/);
  assert.match(live, /landBeast131\(terrain,"wild"\)/);
  assert.match(live, /seaBird133\(kind,col\)/);
  assert.match(live, /makeTree28\("tree_demon"/);
});
test("v172 king crown/aura, ctl83 slot, shared28 dispose guard", () => {
  assert.match(live, /g\.userData\.ctl83=ctl28/);
  assert.match(live, /kingCrown135/); assert.match(live, /kingAura159/);
  assert.match(live, /shared28/);
});
test("v172 public sync and assets present", () => {
  assert.equal(fs.readFileSync("public/js/models28.js", "utf8"), m28);
  assert.equal(fs.readFileSync("public/js/defense/live94.js", "utf8"), live);
  assert.equal(fs.readFileSync("public/sw.js", "utf8"), sw);
  for (const a of ["predator","herbivore","bird","aquatic","burrower","insect","dragon","primate"]) {
    assert.ok(fs.existsSync(`assets/models/species28/${a}.glb.b64`), a);
    assert.ok(fs.existsSync(`public/assets/models/species28/${a}.glb.b64`), a);
  }
  for (const a of ["tree_spirit","tree_demon","tree_transform","tree_elf"]) {
    assert.ok(fs.existsSync(`assets/models/spirit28/${a}.glb.b64`), a);
    assert.ok(fs.existsSync(`public/assets/models/spirit28/${a}.glb.b64`), a);
  }
});
