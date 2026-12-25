import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { selectSpriteScale, resolveHdMapAsset, loadTerrainTexture, terrainTier,
  setHdMode, setHdMapsEnabled } from '../ro-survivors-frontend-2026-12-02/custom/hd-graphics.mjs';
import { presetOptions, presets, graphicsPanel, setScenery, scenePhase, scenery,
  motionAllowed, addSigil, drawSnow } from '../ro-survivors-frontend-2026-12-02/custom/scene-graphics.mjs';

const hd = new URL('../ro-survivors-frontend-2026-12-02/assets/maps_hd/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('manifest.json', hd)));

test('four presets select terrain, cap eco FPS, and keep weather optional', () => {
  for (const [id,preset] of Object.entries(presets)) {
    setHdMapsEnabled(preset.maps);
    setHdMode(preset.mode);
    assert.equal(terrainTier(), {eco:'original',standard:'original',high:'hd',ultra:'ultra'}[id]);
    const opts=presetOptions(id);
    const html=graphicsPanel(preset.mode,preset.maps,opts);
    assert.ok(html.includes(`data-preset="${id}" aria-pressed="true"`));
    assert.equal(opts.weatherFx,id!=='eco');
    assert.equal(opts.fpsCap,id==='eco');
    assert.equal(motionAllowed(opts,true),false);
  }
  assert.equal(presetOptions('eco').fpsLimit,30);
});

test('all ten maps resolve to 4096 terrain, including three deep lake aliases', async () => {
  const names=['prontera','prontera_plaza','prontera_field','prt_fild08','gl_prison1','gl_knt01','gl_chyard','abyss_lake','abyss_lake_2','abyss_lake_3'];
  for(const name of names){
    const path=resolveHdMapAsset(manifest,name,'atlas.png',true,hd.href);
    const {tex,url}=await loadTerrainTexture(url=>readFileSync(new URL(url)),'missing',path,'ultra');
    assert.equal(tex.toString('ascii',12,16),'VP8 ');
    assert.equal(Math.max(tex.readUInt16LE(26)&16383,tex.readUInt16LE(28)&16383),4096);
    assert.equal(url.endsWith('atlas-4k.webp'),!['gl_knt01','gl_chyard'].includes(name));
  }
});

test('selective download, sequential fallback and original failure propagation', async () => {
  const attempts=[];
  const load=url=>{attempts.push(url);if(url!=='atlas.png')throw Error('offline');return 'base'};
  const hd='assets/maps_hd/prontera/atlas.webp';
  const ultra='assets/maps_hd/prontera/atlas-4k.webp';
  for(const [tier,expected] of [['original',[]],['hd',[hd]],['ultra',[ultra,hd]]]){
    attempts.length=0;
    assert.equal((await loadTerrainTexture(load,'atlas.png',hd,tier)).tex,'base');
    assert.deepEqual(attempts,[...expected,'atlas.png']);
  }
  assert.equal((await loadTerrainTexture(url=>url,'a','maps_hd/prontera/models/t0.webp','ultra')).url,'maps_hd/prontera/models/t0.webp');
  await assert.rejects(loadTerrainTexture(load,'missing',null,'hd'),/offline/);
});

test('3x sprite upgrades respect both texture dimensions and pixel budget',()=>{
  assert.equal(selectSpriteScale(400,500,3,4096,true),3);
  assert.equal(selectSpriteScale(600,600,3,4096,true),2);
  assert.equal(selectSpriteScale(1030,300,3,4096,true),1);
  assert.equal(selectSpriteScale(1024,1024,3,4096,false),3);
  assert.equal(selectSpriteScale(900,320,3,1024,false),1);
});

class Graphics {
  dots=0;
  clear(){this.dots=0;return this}
  circle(){this.dots++;return this}
  fill(){return this}
  moveTo(){return this}
  lineTo(){return this}
  closePath(){return this}
  stroke(){return this}
}

test('weather choices validate, fixed light is stable and snowfall stays bounded',()=>{
  setScenery('phase','night',false);
  assert.equal(scenePhase(.2),.95);
  setScenery('phase','auto',false);
  assert.equal(scenePhase(.2),.2);
  setScenery('weather','snow',false);
  setScenery('weather','bad',false);
  assert.equal(scenery.weather,'snow');
  const view=new Graphics();
  drawSnow(view,1,3840,2160,'high');
  assert.equal(view.dots,150);
  drawSnow(view,2,3840,2160,'mid');
  assert.equal(view.dots,70);
});

test('sigils have a cooldown, never consume warning slots, expire and skip low quality',()=>{
  const fx=[],game={time:2,fxRoom:()=>true,addFx:(f,warn)=>{assert.ok(!warn);fx.push(f)}};
  const actor={x:43,y:21};
  const options={fxOpacity:1,fxQuality:'high'};
  const spawn=kind=>addSigil(game,actor,kind,Graphics,options);
  for(const kind of ['spell','spell','boss','ward','strike'])spawn(kind);
  assert.equal(fx.length,4);
  for(const f of fx){
    assert.deepEqual(f.anchor,actor);
    assert.equal(f.update(100),false);
    assert.ok(f.view.dots>2);
    assert.equal(f.update(1600),true);
  }
  options.fxQuality='low';spawn('boss');
  options.fxQuality='high';game.liteFx=true;spawn('boss');
  game.liteFx=false;game.fxRoom=()=>false;spawn('boss');
  assert.equal(fx.length,4);
});
