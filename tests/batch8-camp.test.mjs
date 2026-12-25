import test from 'node:test';
import assert from 'node:assert/strict';
import {createCamp,defender,deploy,retreat,promote,volley,roster,step,award,dayKey} from '../ro-survivors-frontend-2026-12-02/custom/camp-core.mjs';
const hero={id:'mage1',job:'mage',name:'霜葉',level:80};
const squad=()=>roster([defender(hero)]);
test('Saved character stats, equipment and talents scale units without changing the save',()=>{
 const c={...hero,stats:{int:90},talents:{bolt:4},inventory:[{uid:'wand',refine:8,cards:[4379]}],equipped:{weapon:'wand'}};
 const before=structuredClone(c);
 assert.ok(defender(c,340).power>defender(hero).power);
 assert.deepEqual(c,before);
 assert.equal(squad().filter(u=>u.job==='mage').length,1);
 assert.equal(createCamp(squad()).team.length,8);
});
test('Deployment respects budget, occupancy, cooldown and upgrade limit',()=>{
 const g=createCamp(squad());
 assert.equal(deploy(g,hero.id,0,3),true);
 assert.equal(deploy(g,hero.id,1,3),false);
 assert.equal(deploy(g,g.team[1].id,0,3),false);
 const u=g.units[0];assert.ok(promote(g,u));assert.ok(!promote(g,u));
 g.energy=80;assert.ok(promote(g,u));assert.ok(!promote(g,u));
 retreat(g,u);assert.ok(!deploy(g,u.id,0,3));
 for(let i=0;i<90;i++)step(g,.05);
 assert.ok(deploy(g,u.id,0,3));
});
test('Both lanes attack and an undefended camp falls',()=>{
 const g=createCamp(squad());
 for(let i=0;i<200;i++)step(g,.05);
 assert.equal(new Set(g.enemies.map(e=>e.lane)).size,2);
 for(let i=0;i<3000;i++)step(g,.05);
 assert.equal(g.hp,0);assert.equal(g.stars,0);assert.ok(g.ended);
});
test('Five waves can be defended with deployments, promotions and arrow volleys',()=>{
 const g=createCamp(squad());
 for(let k=0;k<9000&&!g.ended;k++){
   [1,0,2,5,3,4,6,7].forEach((i,j)=>deploy(g,g.team[i].id,j%2,[3,3,4,4,5,5,2,2][j]));
   if(g.time>80)for(const u of g.units)promote(g,u);
   if(g.enemies.length>=5)volley(g);
   step(g,.05);
 }
 assert.equal(g.chief,5);assert.equal(g.stars,3);assert.ok(g.time>=300);assert.equal(g.kills,143);
});
test('First-clear reward resets at Taipei midnight, once per account',()=>{
 const a={materials:{25761:5}},t=Date.parse('2026-12-25T15:59:59Z');
 assert.equal(dayKey(t),'2026-12-25');
 assert.ok(award(a,dayKey(t)));assert.ok(!award(a,dayKey(t)));
 assert.ok(award(a,dayKey(t+1000)));assert.ok(!award(a,dayKey(t)));
 assert.equal(a.materials[25761],7);
});
