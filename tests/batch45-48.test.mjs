import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadTerrainTexture,resolveHdMapAsset} from '../ro-survivors-frontend-2026-12-02/custom/hd-graphics.mjs';
import {castStyle,castArt,paths,crests,mvpArt,watchMvp} from '../ro-survivors-frontend-2026-12-02/custom/battle-art.mjs';
import {foliage,updateLandscape,reflectScenery} from '../ro-survivors-frontend-2026-12-02/custom/landscape.mjs';

const root=new URL('../ro-survivors-frontend-2026-12-02/',import.meta.url);
const hd=new URL('assets/maps_hd/',root);
test('Every terrain atlas resolves on the first try at 4096, outside the shell cache',async()=>{
  const manifest=JSON.parse(readFileSync(new URL('manifest.json',hd)));
  const names=Object.keys(manifest.maps);
  assert.equal(names.length,27);
  const cached=readFileSync(new URL('sw.js',root),'utf8').match(/atob\('([^']+)'\)/)[1];
  const precache=JSON.parse(Buffer.from(cached,'base64')).map(([path])=>path);
  assert.ok(!precache.some(p=>p.includes('maps_hd/')));
  for(const path of ['custom/landscape.mjs','custom/battle-art.mjs'])assert.ok(precache.includes(path));
  for(const name of [...names,'lhz_dun01','tur_dun01','in_sphinx5','abyss_lake','abyss_lake_2','abyss_lake_3']){
    const url=resolveHdMapAsset(manifest,name,'atlas.png',true,hd.href);
    let requests=0;
    const {tex}=await loadTerrainTexture(path=>{requests++;return readFileSync(new URL(path))},'missing',url,'ultra');
    assert.equal(requests,1,name);
    assert.equal(tex.toString('ascii',12,16),'VP8 ');
    assert.equal(Math.max(tex.readUInt16LE(26)&16383,tex.readUInt16LE(28)&16383),4096,name);
  }
});
const settings={fxQuality:'high',weatherFx:true,fxOpacity:1};
test('Wind moves plants, leaves wooden structures still and respects adaptive quality',()=>{
  for(const name of ['나무02','갈대','나뭇잎01','페이욘버드나무'])assert.ok(foliage(name+'.rsm'));
  for(const name of ['나무기둥02','나무다리','나무상자01','나무받침'])assert.ok(!foliage(name+'.rsm'));
  let state;
  const game={sky:{phase:()=>.5},world3d:{atmos:{atmosTime:{value:12},landscape:{value:{set(...args){state=args}}}}}};
  updateLandscape(game,settings,false);assert.equal(state[3],1);
  game.sky.phase=()=>.95;
  updateLandscape(game,settings,false);assert.equal(state[3],0);
  for(const low of [{...settings,weatherFx:false},{...settings,fxQuality:'mid'}]){
    updateLandscape(game,low,false);assert.deepEqual(state,[0,0,0,0]);
  }
  game.liteFx=true;
  updateLandscape(game,settings,false);assert.deepEqual(state,[0,0,0,0]);
});
test('Reflection pass is skipped when water is hidden, or resolution drops',()=>{
  const hasReflection={value:1};
  const world={waterMaterial:{uniforms:{hasReflection}},waterMesh:{visible:false},atmos:{landscape:{value:{y:1}}}};
  reflectScenery(world);assert.equal(hasReflection.value,0);
  world.waterMesh.visible=true;world.renderScale=.7;
  reflectScenery(world);assert.equal(hasReflection.value,0);
});

class Pen {
  marks=0;
  clear(){this.marks=0}
  moveTo(){return this}
  lineTo(){return this}
  closePath(){return this}
  circle(){return this}
  ellipse(){return this}
  arc(){return this}
  stroke(){this.marks++;return this}
  fill(){this.marks++;return this}
}
function scene(){
  return {player:{x:1,y:1},time:10,fx:[],bosses:[],classDef:{id:'mage'},fxRoom:()=>true,
    elementFor:()=> 'fire',addFx(f,warning){assert.ok(!warning);this.fx.push(f)}};
}
test('All 23 job motifs draw, move with the caster, respect cooldowns and expire',()=>{
  assert.equal(new Set(Object.values(paths).map(p=>p[0])).size,23);
  assert.notEqual(castStyle('mage','fire').color,castStyle('mage','water').color);
  assert.equal(castStyle('mage','fire','high_wizard').shape,'prism');
  for(const id of Object.keys(paths)){
    const g=scene();g.classDef.id=id;
    const first=castArt(g,{id:'attack'},Pen,settings);
    castArt(g,{id:'attack'},Pen,settings);assert.equal(g.fx.length,1);
    g.player.x=90;assert.equal(first.update(120),false);assert.equal(first.anchor.x,90);
    assert.ok(first.view.marks>=4);assert.ok(first.update(520));
  }
});
test('All MVP crests enter once, transform once, then dissipate without touching HP or warnings',()=>{
  assert.equal(Object.keys(crests).length,30);
  for(const id of Object.keys(crests)){
    const g=scene(),boss={x:30,y:20,maxHp:100,hp:100,def:{boss:'mvp',id,flee:id==='goblin_king'}};
    g.bosses.push(boss);
    const intro=mvpArt(g,boss,'arrival',Pen,settings);
    assert.equal(intro.update(180),false);
    assert.ok(intro.view.marks>0);
    watchMvp(g,Pen,settings);assert.equal(g.fx.length,1);
    boss.hp=50;watchMvp(g,Pen,settings);watchMvp(g,Pen,settings);
    assert.equal(g.fx.length,2);assert.equal(boss.hp,50);assert.ok(intro.update(5));
    const phase=g.fx.at(-1);assert.equal(phase.update(1600),false);assert.ok(phase.view.marks>0);
    boss.dead=true;const end=mvpArt(g,boss,'defeat',Pen,settings);
    assert.ok(phase.update(1));assert.equal(end.art,boss.def.flee?'retreat':'defeat');
    boss.x=100;assert.equal(end.update(240),false);assert.equal(end.anchor.x,30);
    assert.ok(end.view.marks>0);assert.ok(end.update(1050));
    mvpArt(g,boss,'defeat',Pen,settings);assert.equal(g.fx.length,3);
  }
});
test('Low quality and spent FX budget suppress decorative combat effects',()=>{
  for(const g of [{...scene(),liteFx:true},{...scene(),fxRoom:()=>false}]){
    castArt(g,{id:'firebolt'},Pen,settings);
    mvpArt(g,{def:{boss:'mvp'}},'arrival',Pen,settings);
    assert.equal(g.fx.length,0);
  }
});
