import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LAB_MOBS, LAB_STAGE, LAB_GEAR, LAB_TRAITS, registerLabCards } from "../ro-survivors-frontend-2026-12-02/standalone-biolab.js";
import { usesSweptMovement } from "../ro-survivors-frontend-2026-12-02/standalone-pyramid.js";
const base = new URL("../ro-survivors-frontend-2026-12-02/assets/",import.meta.url);
const read = (path,root=base)=>readFileSync(new URL(path,root));
const manifest = JSON.parse(read("manifest.json"));

test("Lab pairs share a milestone and only the leader triggers supplies",()=>{
  assert.deepEqual(LAB_STAGE.bosses.map(b=>[b.t,b.partner]),[180,360,540].flatMap(t=>[[t,false],[t,true]]));
  assert.equal(LAB_STAGE.bosses.at(-1).id,"lab_hunter");
  const ids = new Set([...LAB_STAGE.waves.flatMap(w=>w.pool),...LAB_STAGE.bosses.map(b=>b.id)]);
  assert.equal(ids.size,12);
  for(const m of LAB_MOBS){
    assert.ok(ids.has(m.id) && LAB_GEAR[m.id].length && LAB_TRAITS[m.id]);
    assert.ok(read(manifest.sprites[m.sprite]).length);
  }
});

test("Lab battle and pair positions are walkable",()=>{
  assert.ok(usesSweptMovement({script:LAB_STAGE}));
  const url=new URL(manifest.maps[LAB_STAGE.map],base), map=JSON.parse(read(url));
  const walk=read(map.collision.file,url);
  const [x,y]=LAB_STAGE.mvpAt;
  for(const [col,row] of [LAB_STAGE.start,[x,y],[x+5,y]])assert.equal(walk[row*map.collision.w+col],1);
  assert.ok(read(map.light,url).length);
  assert.ok(read("stages/biolab_b1.jpg").length);
});

test("Lab cards have unique IDs, art and equipment bonuses",()=>{
  const cards=new Map();
  const stats=Object.fromEntries("str dex vit agi int luk crit haste armor regen damage reach".split(" ").map(key=>[key,value=>({key,value})]));
  registerLabCards((id,mob,slot,tier,bonuses)=>{
    assert.equal(tier,4);
    assert.ok(slot && bonuses.every(b=>b.value>0));
    assert.ok(read(manifest.cards[id].image).length);
    cards.set(id,mob);
  },stats);
  assert.equal(cards.size,12);
  assert.deepEqual([...cards.values()],LAB_MOBS.map(m=>m.id));
});
