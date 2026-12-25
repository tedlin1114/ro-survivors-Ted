import test from 'node:test';
import assert from 'node:assert/strict';
import {roundAt,start,target,step,settle} from '../ro-survivors-frontend-2026-12-02/custom/maya-core.mjs';
const hero={id:'mage',name:'雨'};
function run(slot,avoid=true,power=100){
 const g=start(roundAt(slot*1800000),power);
 for(let i=0;i<300;i++){
   g.lane=(target(g)+Number(avoid))%3;
   step(g);
 }
 return g;
}
test('Maya splits half-hour windows and caps damage on defeat',()=>{
 assert.equal(roundAt(1799999).world,false);
 assert.equal(roundAt(1800000).world,true);
 assert.equal(run(0).damage,18000);
 assert.equal(run(1).ticks,300);
 assert.equal(run(1,false).hp,0);
});
test('Rewards once per account per round and best per hero',()=>{
 const a={materials:{25761:5}};
 assert.equal(settle(a,run(0,false),hero),false);
 assert.equal(settle(a,run(0),hero),true);
 assert.equal(settle(a,run(0),{...hero,id:'alt'}),false);
 assert.equal(settle(a,run(1),hero),true);
 assert.equal(settle(a,run(1,false),hero),false);
 assert.equal(a.maya.world.best[0].damage,run(1).damage);
 assert.equal(a.materials[25761],8);
 assert.equal(settle(a,run(2),hero),true);
 assert.equal(settle(a,run(0),hero),false);
 assert.equal(a.materials[25761],9);
});
