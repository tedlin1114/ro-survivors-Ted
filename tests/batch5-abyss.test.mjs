import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ABYSS_STAGE, FLOORS, DRAGONS, ABYSS_GEAR, newAbyssRun, beginFloor, updateAbyss, registerDragonCards, dragonBlock, updateDragonShield, absorbDragonHit } from '../ro-survivors-frontend-2026-12-02/standalone-abyss.js';
const assets=new URL('../ro-survivors-frontend-2026-12-02/assets/',import.meta.url);
const read=(file,base=assets)=>readFileSync(new URL(file,base));
const manifest=JSON.parse(read('manifest.json'));
test('Abyss assets cover every floor, creature and card',()=>{
  const ids=new Set();
  for(const f of FLOORS){
    const url=new URL(manifest.maps[f.map],assets);
    const map=JSON.parse(read(url));
    assert.equal(map.name,f.map);
    for(const key of ['light','shadow','atlas','models','heights','cells'])assert.ok(read(map[key],url).length);
    // Flat maps have an empty wall buffer, still fetched by the renderer.
    assert.equal(read(map.walls,url).length%4,0);
    const [x,y]=map.start;
    assert.equal(read(map.collision.file,url)[y*map.collision.w+x],1);
    for(const id of [...f.pool,f.boss])ids.add(id);
  }
  assert.equal(ids.size,9);
  const stat=v=>v,cards=new Map();
  registerDragonCards((id,mob,slot,tier,bonuses)=>{
    assert.ok(read(manifest.cards[id].image).length);
    assert.ok(slot&&tier===4&&bonuses.every(v=>v>0));
    cards.set(mob,id);
  },{hp:stat,vit:stat,haste:stat,flat:stat,regen:stat,extra:()=>stat});
  assert.equal(cards.size,9);
  for(const m of DRAGONS){
    assert.ok(ids.has(m.id)&&cards.has(m.id)&&ABYSS_GEAR[m.id].length);
    assert.ok(read(manifest.sprites[m.sprite]).length);
  }
});
test('Boss duration does not shorten next floor, loot collected once and final exit stays in game',()=>{
  let loot=0,transitions=0;
  const g={script:newAbyssRun(),time:0,nextBoss:0,closeAt:-1,bosses:[],events:{onAnnounce(){}},clearMobs(){this.bossArena=true},vacuum(){loot++}};
  const change=(game,i)=>{transitions++;beginFloor(game,i);game.abyssLoading=false};
  for(let i=0;i<3;i++){
    const t=g.time;
    assert.equal(g.script.bosses[i].t,t+180);
    assert.equal(updateAbyss(g,change),true);
    g.time+=180;g.nextBoss++;g.bosses=[{}];
    assert.equal(updateAbyss(g,change),false);
    assert.equal(g.mvpUntil,t+480);
    g.time+=70;g.bosses=[];updateAbyss(g,change);
    g.time+=7;updateAbyss(g,change);assert.equal(transitions,i);
    g.time+=1;updateAbyss(g,change);assert.equal(loot,i+1);
  }
  assert.equal(transitions,2);
  assert.equal(ABYSS_STAGE.bosses[1].t,360);
});
test('Dragon shield breaks, stuns, renews and punishes a missed window',()=>{
  let hits=0;
  const g={time:0,events:{onAnnounce(){}},hurtPlayer(){hits++}},b={maxHp:1000,damage:50};
  for(const t of [0,25]){g.time=t;updateDragonShield(g,b)}
  assert.equal(b.abyssShield,40);
  assert.equal(absorbDragonHit(g,b,60),20);
  assert.equal(b.stunUntil,30);
  for(const t of [70,80,81]){g.time=t;updateDragonShield(g,b)}
  assert.equal(hits,1);
});
test('Magic immunity covers triggering hit and expires at two seconds',()=>{
  const g={time:5,stats:{ext:{dragonImmune:.05}}};
  assert.equal(dragonBlock(g,true,()=>0),true);
  assert.equal(dragonBlock(g,false,()=>0),false);
  g.time=6;assert.equal(dragonBlock(g,true,()=>1),true);
  g.time=7;assert.equal(dragonBlock(g,true,()=>1),false);
});
