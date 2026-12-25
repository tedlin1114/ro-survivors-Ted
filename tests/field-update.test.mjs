import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { sampleFrame, recordHit } from '../ro-survivors-frontend-2026-12-02/custom/field-tools.mjs';
import { terrainEntries } from '../ro-survivors-frontend-2026-12-02/custom/terrain-cache.mjs';
import { catalog, filterCatalog, recordRun, previousRun, reports } from '../ro-survivors-frontend-2026-12-02/custom/journal.mjs';

test('every positional sound references a bundled sample with a valid emitter index',()=>{
  const maps=new URL('../ro-survivors-frontend-2026-12-02/assets/maps/',import.meta.url);
  const manifest=JSON.parse(readFileSync(new URL('../manifest.json',maps)));
  let count=0;
  for(const dir of readdirSync(maps)){
    const url=new URL(dir+'/ambient.json',maps);
    if(!existsSync(url))continue;
    const {files,emitters}=JSON.parse(readFileSync(url));count++;
    for(const file of files){
      const res=new URL(file,url);
      assert.ok(existsSync(res),res.href);
      assert.ok(Object.values(manifest.sounds).some(src=>new URL('../'+src,maps).href===res.href));
    }
    for(const emitter of emitters)assert.ok(files[emitter.s]&&emitter.cycle>0&&emitter.vol>=0);
  }
  assert.ok(count>=18);
});

test('cache management never targets base textures, other games, manifests or the shell',async()=>{
  const base='https://games.test/ro/', storage={
    keys:async()=>['ro-assets-a','ro-shell-b','test'],
    open:async name=>{assert.equal(name,'ro-assets-a');return {keys:async()=>[
      'assets/maps_hd/a/atlas-4k.webp','assets/maps_hd/a/models/t0.webp','assets/maps/a/atlas.png',
      '../other/assets/maps_hd/a/atlas.webp','assets/maps_hd/manifest.json'
    ].map(s=>({url:new URL(s,base).href}))}}
  };
  assert.equal((await terrainEntries(storage,base)).length,2);
});

test('adaptive world resolution is bounded, recovers slowly and respects deliberate FPS limits',()=>{
  const changes=[],scene={world3d:{setRenderScale(n){changes.push(n);this.renderScale=n}}};
  const run=(count,ms,mode='auto',limit=0)=>{for(let i=0;i<count;i++)sampleFrame(scene,ms,mode,limit)};
  run(240,33.3,'auto',30);assert.equal(scene.liteFx,false);
  run(1,140);run(100,16);assert.deepEqual(changes,[]);
  run(160,42);assert.deepEqual(changes,[.84,.7]);assert.equal(scene.liteFx,true);
  run(40,16);assert.equal(scene.world3d.renderScale,.7);
  run(800,16);assert.deepEqual(changes,[.84,.7,.84,1]);assert.equal(scene.liteFx,false);
  run(100,40);run(1,40,'normal');assert.equal(scene.world3d.renderScale,1);
  run(1,16,'eco');assert.equal(scene.liteFx,true);
});

test('bestiary indexes waves, bosses, deep lake floors, existing kills, gear and card IDs',()=>{
  const rows=catalog({monsters:{a:{name:'A',level:2},b:{name:'B',boss:'mvp'},c:{name:'C'}},traits:{},
    stages:[{id:'test',name:'城鎮',monsters:['a'],mvp:{id:'b'}}],scripts:{test:{waves:[{pool:['a']}] }},
    floors:[{pool:['a'],title:'洞穴',boss:'c'}],gear:{a:[{id:3,rate:10},{id:3,rate:20}]},cards:{a:4001},
    kills:{a:12},translate:n=>n,cardName:()=> '波利卡片',itemName:()=> '短劍'});
  assert.equal(filterCatalog(rows,'波利 城鎮','cards')[0].kills,12);
  assert.equal(filterCatalog(rows,'4001 短劍','all')[0].drops.length,1);
  assert.equal(filterCatalog(rows,'深淵湖','unseen')[0].id,'c');
  assert.equal(filterCatalog(rows,'','mvp')[0].id,'b');
  assert.deepEqual(rows.find(r=>r.id==='a').locations,['城鎮','深淵湖 · 洞穴']);
});

test('battle history stores each run once, groups incoming damage, compares matching runs and limits history',()=>{
  const db=new Map(),store={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  const fight=(stage,options={})=>{
    const g={time:30,hp:20,journalKey:'hero',dmgLog:new Map([['A',new Map([['hit',230],['dot',70]])]]),...options};
    recordHit(g,'怪物',10);g.hp=0;recordHit(g,'怪物',20);
    for(let j=0;j<2;j++)recordRun(g,false,id=>id,stage,store);
    return g;
  };
  fight('原野');fight('洞穴');fight('原野',{seedChallenge:true});fight('原野',{practice:true});fight('原野');
  const rows=reports(store,'hero');
  assert.equal(rows.length,4);assert.equal(rows[0].dps,10);
  assert.deepEqual(rows[0].sources,[['怪物',30]]);
  assert.equal(rows[0].fatal.amount,20);assert.equal(previousRun(rows,0),rows[3]);
  assert.equal(reports(store,'other').length,0);
  for(let n=0;n<25;n++)fight('原野');
  assert.equal(reports(store,'hero').length,20);
  db.set('hero','bad json');assert.deepEqual(reports(store,'hero'),[]);
  store.setItem=()=>{throw Error('quota')};
  assert.ok(fight('洞穴').reportUnsaved);
});
