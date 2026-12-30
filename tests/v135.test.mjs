import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const s = read("js/defense/live94.js");
test("v135獸王企左前方唔再偏南俾主角遮", () => {
  assert.match(s, /hero\.position\.x-4\.2,z:wild104\.hero\.position\.z-1\.8/);
  assert.match(s, /king134\?4.2:2.0\),tz117=hero\.position\.z-\(wild104\.beast\.king134\?1.8:3.4\)/);
  assert.doesNotMatch(s, /king134\?-0\.5/);
  assert.match(s, /kingCrown135/);
  assert.match(s, /kingCrown135/);
});
test("v135戰鬥瞄準鎖槍口彈道", () => {
  assert.doesNotMatch(s, /gun\.rotation\.y=-0\.3/);
  assert.match(s, /if\(L<=0\.08\) hero\.rotation\.y=Math\.atan2\(bm\.position\.x-hero\.position\.x/);
  assert.match(s, /muzzle134\.getWorldPosition/);
});
test("v135版本", () => {
  assert.match(read("index.html"), />v146<\/span>/);
  assert.match(read("sw.js"), /aeno-v3-146-undulating-tide3d/);
});
