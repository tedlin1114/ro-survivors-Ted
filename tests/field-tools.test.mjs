import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import {resolveSet, splitLoot, sampleFrame, queueHit, flushHits, recordHit} from '../ro-survivors-frontend-2026-12-02/custom/field-tools.mjs';

test('loadouts reject missing or incompatible equipment without partial changes',()=>{
  const hero={equipped:{weapon:'old'}};
  const api={slots:['weapon','shield'],equip(d,id,slot){
    if(id==='gone')return false;
    d.equipped[slot]=id;
    if(slot==='shield')delete d.equipped.weapon;
    return true;
  }};
  assert.deepEqual(resolveSet(hero,{weapon:'new'},api),{weapon:'new'});
  assert.throws(()=>resolveSet(hero,{weapon:'new',shield:'x'},api));
  assert.throws(()=>resolveSet(hero,{weapon:'gone'},api));
  assert.deepEqual(hero.equipped,{weapon:'old'});
});

test('only plain new solo equipment is recycled with opt-in',()=>{
  const basic={id:1,quality:0,src:'mob'};
  const protectedItems=[{safe:true},{quality:1},{refine:1},{stars:1},{jewels:[1]},{cards:[2]},{unid:true},{affixes:[{}]},{src:null},{owner:'p'},{src:'boss'}].map(x=>({...basic,...x}));
  const game={runLoot:[basic,...protectedItems]};
  const eligible=i=>i.src==='mob';
  assert.equal(splitLoot(game,false,eligible),game.runLoot);
  for(const k of ['coop','serverLoot','serverDrops','isStory','seedChallenge'])
    assert.equal(splitLoot({...game,[k]:true},true,eligible),game.runLoot);
  assert.deepEqual(splitLoot(game,true,eligible),protectedItems);
  assert.equal(game.recycled,1);
});

test('low frame rate reduces effects and merges nearby numbers without merging incoming damage',()=>{
  const drawn=[],g={drawHit:(...args)=>drawn.push(args)};
  for(let i=0;i<40;i++)sampleFrame(g,38,'auto');
  assert.equal(g.liteFx,true);
  for(const n of [10,20])queueHit(g,[n,10,10,1,20]);
  assert.equal(queueHit(g,[5,10,10,1,16732240]),false);
  flushHits(g,100);assert.equal(drawn[0][0],30);
  for(let i=0;i<60;i++)sampleFrame(g,16,'auto');
  assert.equal(g.liteFx,false);
  assert.equal(sampleFrame(g,16,'eco'),true);
  assert.equal(sampleFrame(g,38,'normal'),false);
});

test('damage history is bounded and identifies the final blow',()=>{
  const g={time:0,hp:10};
  for(let i=0;i<9;i++)recordHit(g,'mob',1);
  g.hp=0;recordHit(g,'boss',10);
  assert.equal(g.recentHits.length,5);
  assert.equal(g.taken,19);
  assert.equal(g.lastFatal.name,'boss');
});

test('concurrent asset requests share a transfer and failed transfers can retry',async()=>{
  const source=readFileSync(new URL('../ro-survivors-frontend-2026-12-02/sw.js',import.meta.url),'utf8');
  let count=0;
  const ctx={URL,caches:{open:async()=>null},fetch:async()=>{if(++count===1)throw Error('offline');return new Response('ok')}};
  vm.runInNewContext(source.slice(source.indexOf('const openCache'),source.indexOf('async function networkFirst')),ctx);
  const get=()=>ctx.cacheFirst({url:'https://example.org/a'},'a','v1');
  await assert.rejects(get(),/offline/);
  const results=await Promise.all([get(),get(),get()]);
  assert.deepEqual(await Promise.all(results.map(r=>r.text())),['ok','ok','ok']);
  assert.equal(count,2);
});
