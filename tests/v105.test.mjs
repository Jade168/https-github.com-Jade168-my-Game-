// v105 regression: beast mesh cleared on flee/kill, beam hidden, terrain props, map svg, sw precache
import test from "node:test"; import assert from "node:assert/strict"; import {readFileSync} from "node:fs";
const live=readFileSync(new URL("../js/defense/live94.js",import.meta.url),"utf8");
const sw=readFileSync(new URL("../sw.js",import.meta.url),"utf8");
const idx=readFileSync(new URL("../index.html",import.meta.url),"utf8");
test("v105 flee/kill/wound clear beast mesh",()=>{ assert.ok(live.includes("function wildClearBeast105")); assert.ok((live.match(/wildClearBeast105\(\)/g)||[]).length>=3); assert.ok(!live.includes("wild104.beast=null; wildHud104(); });")); });
test("v105 gather beam hidden",()=>{ assert.ok(live.includes("pt.beam.visible=false")); assert.ok(live.includes("mesh:ring,beam")); });
test("v105 terrain distinct + map",()=>{ for(const k of ["TREE_N","0x2e9be6","0xff5a1f","mapSvg","未偵察"]) assert.ok(live.includes(k),k); });
test("v105 sw precache wild + version",()=>{ assert.ok(sw.includes("./js/world/wild.js")); assert.ok(sw.includes("116")); assert.ok(idx.includes(">v116<")); });
