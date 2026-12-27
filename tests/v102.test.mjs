import test from "node:test"; import assert from "node:assert";
import { woundDrops102, fleeDrop102 } from "../js/defense/adventure101.js";
test("v102追殺每傷10%跌一份跌晒為止",()=>{ assert.equal(woundDrops102(100,89,100,4),1);
  assert.equal(woundDrops102(89,65,100,4),2); assert.equal(woundDrops102(100,10,100,4),4);
  assert.equal(woundDrops102(100,95,100,4),0); assert.equal(woundDrops102(50,10,100,0),0); });
test("v102逃走跌一半負重",()=>{ assert.equal(fleeDrop102(21),11); assert.equal(fleeDrop102(0),0); });
