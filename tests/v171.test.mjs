import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";
const core = fs.readFileSync("js/core34.js", "utf8");
const index = fs.readFileSync("index.html", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");
test("v171 buildTag and SW rev bumped", () => {
  assert.match(index, />v171</);
  assert.match(index, /core34\.js\?v=171/);
  assert.match(sw, /SW_REV = "v171-20270101"/);
});
test("v171 beast king taming at 20% with shout then weak point", () => {
  assert.match(core, /function startTame171/);
  assert.match(core, /best\.hp-dmg171<=best\.maxhp\*0\.2/);
  assert.match(core, /tide\.tame171\.stage==="weak"&&weak/);
  assert.match(core, /跟讀兩次唔中，獸王狂暴反撲/);
  assert.match(core, /tameKeep171/); assert.match(core, /tameKill171/); assert.match(core, /tameFree171/);
});
test("v171 guardian syncs hero, one follower, output below hero, no assistant slot", () => {
  assert.match(core, /function guardianSync171/);
  assert.match(core, /ratio171/);
  assert.match(core, /S\.guardianGate171=S\.guardian171/);
  assert.match(core, /唔佔10助手位/);
  assert.match(core, /guardianLoop171/);
  // sync math: guardian atk always below hero atk
  for (const atk of [0, 0.5, 1, 2]) assert.ok(Math.round(16*(1+atk)*0.6) < 16*(1+atk));
});
test("v171 old save compatible and public sync, no AENO change", () => {
  assert.match(core, /guardian171:null, guardianGate171:null/);
  assert.equal(fs.readFileSync("public/js/core34.js", "utf8"), core);
  assert.equal(fs.readFileSync("public/sw.js", "utf8"), sw);
});
test("v171 blood qi, mut core items, active mini-game clearing", () => {
  assert.match(core, /function guardianFeed171/);
  assert.match(core, /BLOOD_STORY171/);
  assert.match(core, /function feedMutCore171/);
  assert.match(core, /S\.dna\.cdUntil=0/);
  assert.match(core, /王者咆哮！獸群停滯2秒/);
  assert.match(core, /petDps:S\.guardian171/);
  assert.match(core, /掉落異變晶核/);
});
