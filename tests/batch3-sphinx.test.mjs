import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {SPHINX_STAGE as stage,SPHINX_MONSTERS as mobs,SPHINX_GEAR,registerSphinxCards,sphinxAttack,sphinxDefense,solarRays} from "../ro-survivors-frontend-2026-12-02/standalone-sphinx.js";
import {pyramidChargeDistance} from "../ro-survivors-frontend-2026-12-02/standalone-pyramid.js";
const assets=new URL("../ro-survivors-frontend-2026-12-02/assets/",import.meta.url);
const read=(path,base=assets)=>readFileSync(new URL(path,base));
const manifest=JSON.parse(read("manifest.json"));
test("Sphinx encounter schedule and assets",()=>{
  assert.deepEqual(stage.bosses.map(b=>[b.t,b.id]),[[180,"minorous"],[360,"anubis"],[540,"pharaoh"]]);
  const ids=new Set([...stage.waves.flatMap(w=>w.pool),...stage.bosses.map(b=>b.id)]);
  assert.deepEqual(ids,new Set(mobs.map(m=>m.id)));
  for(const m of mobs){
    assert.ok(SPHINX_GEAR[m.id].length);
    assert.ok(read(manifest.sprites[m.sprite]).length);
  }
  const url=new URL(manifest.maps[stage.map],assets),map=JSON.parse(read(url));
  const walk=read(map.collision.file,url);
  for(const [x,y] of [stage.start,stage.mvpAt])assert.equal(walk[y*map.collision.w+x],1);
  for(const file of ["atlas","light","shadow","cells","walls","heights","models"])assert.ok(read(map[file],url).length);
});
test("Sphinx seven cards and physical/fire filtering",()=>{
  const cards=new Map(),stat=x=>x;
  registerSphinxCards((id,m)=>cards.set(m,id),{str:stat,dex:stat,vit:stat,armor:stat,haste:stat,reduction:stat,extra:()=>stat});
  assert.equal(cards.size,7);
  for(const m of mobs)assert.ok(read(manifest.cards[cards.get(m.id)].image).length);
  const ext={sphinxPhysical:.06,sphinxLarge:.15,sphinxGuard:.1,sphinxFire:.2};
  assert.equal(sphinxAttack(ext,false,true),1);
  assert.equal(sphinxAttack(ext,true,true),1.21);
  assert.equal(sphinxAttack(ext,true,false),1.06);
  assert.equal(sphinxDefense(ext,true,true),.8);
  assert.ok(Math.abs(sphinxDefense(ext,false,true)-.72)<1e-8);
});
test("Sun rays alternate and stop at walls",()=>{
  const [first,second]=solarRays(.33);
  assert.equal(first.length,8);
  first.forEach((a,i)=>assert.ok(Math.abs(second[i]-a-Math.PI/8)<1e-8));
  assert.equal(pyramidChargeDistance({script:stage,walk:{walkable:x=>x<100}},0,0,0,690),96);
});
