import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = f => readFileSync(new URL("../" + f, import.meta.url), "utf8");
test("v106 viewport locks browser page zoom so menu cannot be pushed away", () => {
  const html = read("index.html");
  assert.match(html, /maximum-scale=1/);
  assert.match(html, /user-scalable=no/);
  assert.match(html, />v123</);
});
test("v106 touch-action none and hud always visible", () => {
  const css = read("style.css");
  assert.match(css, /html,body\{touch-action:none/);
  assert.match(css, /body:not\(\.arena-open82\) #actionBar\{display:flex!important\}/);
});
test("v106 gesture zoom prevented, cache bumped", () => {
  assert.match(read("js/main.js"), /gesturestart/);
  assert.match(read("sw.js"), /aeno-v3-123-hunt-story-supply/);
});
