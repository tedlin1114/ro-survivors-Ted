import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {winterRun,WINTER_STAGE,SNOW_MOBS,SNOW_GEAR,registerSnowCards,openGift,hats,giftCount} from '../ro-survivors-frontend-2026-12-02/standalone-winter.js';
const root=new URL('../ro-survivors-frontend-2026-12-02/assets/',import.meta.url);
const read=(p,base=root)=>readFileSync(new URL(p,base));
const manifest=JSON.parse(read('manifest.json'));
test('Winter festival normal and stocking routes are independent',()=>{
  const regular=winterRun(false),rare=winterRun(true);
  assert.equal(regular.bosses.length,6);
  assert.equal(rare.bosses.length,7);
  assert.equal(regular.bosses.at(-1).id,'snow_9');
  assert.equal(rare.bosses.at(-1).id,'snow_10');
  const kills=new Map(SNOW_MOBS.map(m=>[m.id,10]));
  assert.equal(giftCount(kills),7);
  assert.equal(giftCount(new Map([['snow_0',55]])),0);
});
test('Winter map, cards and sprites are present',()=>{
  const url=new URL(manifest.maps[WINTER_STAGE.map],root),map=JSON.parse(read(url));
  for(const k of ['atlas','light','models','heights','cells'])assert.ok(read(map[k],url).length);
  const [x,y]=WINTER_STAGE.start;
  assert.equal(read(map.collision.file,url)[y*map.collision.w+x],1);
  const cards=new Map();
  registerSnowCards((id,mob,slot,tier,bonuses)=>{
    assert.ok(slot&&tier===4&&bonuses[0]>0);
    assert.ok(read(manifest.cards[id].image).length);
    cards.set(mob,id);
  },Object.fromEntries('hp vit agi armor dex regen haste crit int str damage'.split(' ').map(k=>[k,v=>v])));
  for(const m of SNOW_MOBS){
    assert.ok(read(manifest.sprites[m.sprite]).length);
    assert.ok(cards.has(m.id)&&SNOW_GEAR[m.id].length);
  }
});
test('Gifts never duplicate cosmetics and do not consume gifts on empty or complete collections',()=>{
  const state={gifts:0,owned:[]};
  assert.equal(openGift(state),undefined);
  state.gifts=29;
  for(let i=0;i<29;i++)openGift(state,()=>.5);
  assert.equal(state.gifts,1);
  assert.equal(new Set(state.owned).size,28);
  for(const id of hats)for(const gender of ['m','f'])assert.ok(read(manifest.equipment.headgear[id][gender]).length);
});
