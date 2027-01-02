import test from "node:test";
import assert from "node:assert";
import fs from "node:fs";

const core = fs.readFileSync("js/core34.js", "utf8");
const css = fs.readFileSync("style.css", "utf8");
const index = fs.readFileSync("index.html", "utf8");
const sw = fs.readFileSync("sw.js", "utf8");

test("v170 buildTag and SW rev at least v170", () => {
  assert.match(index, />v1[7-9]\d|v[2-9]\d\d</);
  assert.match(index, /core34\.js\?v=(?:1[7-9]\d|[2-9]\d\d)/);
  assert.match(index, /style\.css\?v=(?:1[7-9]\d|[2-9]\d\d)/);
  assert.match(sw, /SW_REV = "v(?:1[7-9]\d|[2-9]\d\d)-/);
});

test("v170 assistant mode quick controls live inside voice conversation box", () => {
  assert.match(core, /function refreshVoiceAssist170/);
  assert.match(core, /id="voiceAssist170"/);
  assert.match(core, /id="voiceBudget170"/);
  assert.match(core, /全自動\|自動建造\|自動起/);
  assert.match(core, /停建造\|暫停建造\|唔好起\|停自動/);
  assert.match(css, /\.voice-modes170 button\.on\{/);
});

test("v170 vertical warehouse capacity scaling never drops below old cap", () => {
  assert.match(core, /const lvEff=Math\.max\(wl,top\);/);
  assert.match(core, /Math\.max\(oldCap,vertCap\)/);
  assert.match(core, /warehouse:68/);
  assert.match(core, /instLv75\(lowestInst75\(b\.id\)\)<20/);
  // Sanity-check math: 1 warehouse Lv10 >> old linear cap
  const base = 10000;
  const oldCap = (wl) => base * (1 + wl) * Math.pow(1.06, Math.max(0, wl - 20));
  const vertCap = (lv) => base * (1 + lv) * Math.pow(1.18, Math.min(Math.max(0, lv - 1), 19)) * Math.pow(1.08, Math.max(0, lv - 20));
  assert.ok(vertCap(10) > oldCap(10) * 4);
  assert.ok(vertCap(1) === oldCap(1));
  assert.ok(vertCap(0) === oldCap(0));
});

test("v170 desiredCounts75 limits duplicates and non-house buildings grow vertically grounded", () => {
  assert.match(core, /const core=w>=60\?2:1;/);
  assert.match(core, /warehouse:1,/);
  assert.match(core, /const extra170=type!=="house"\?Math\.min\(4,Math\.floor\(\(Math\.max\(1,lv\|\|1\)-1\)\/3\)\):0;/);
  assert.match(core, /towerTop170/);
  assert.doesNotMatch(core, /bx\(g,plat\*0\.72,0\.5,plat\*0\.72,0xfff1d6,0,3\.05,0\)/);
});

test("v170 preserves time-flow cap, real AENO safety, and public sync", () => {
  assert.equal((core.match(/function security58/g) || []).length, 1);
  assert.match(core, /Math\.min\(2,\(1\+Math\.min\(0\.64,lab\*0\.08\)\)\*buildSpeedMul\(S\.workerAlloc\|\|\{\}\)\*eraResearchMul168\(\)\)/);
  assert.equal(fs.readFileSync("public/js/core34.js", "utf8"), core);
  assert.equal(fs.readFileSync("public/style.css", "utf8"), css);
  assert.equal(fs.readFileSync("public/sw.js", "utf8"), sw);
});
