import {test} from 'node:test';
import assert from 'node:assert/strict';
import {skillSet,validSkillSet,assignSkills,checkSkills,encodeSkills,decodeSkills,describeSkills,measurePractice} from '../ro-survivors-frontend-2026-12-02/custom/skill-kit-core.mjs';
import {captureProfile,applyProfile,validProfiles} from '../ro-survivors-frontend-2026-12-02/custom/experience-core.mjs';
import {validProgress} from '../ro-survivors-frontend-2026-12-02/custom/ascension-core.mjs';
import {SAVE_KEYS,validateBackup} from '../ro-survivors-frontend-2026-12-02/custom/quality-of-life-core.mjs';

const fire={job:'wizard',spec:0,secondarySpec:null,talents:{'mage.bolt':1,'wizard.fire':3}};
const frost={job:'wizard',spec:1,secondarySpec:2,talents:{'mage.bolt':1,'wizard.ice':3,'wizard.wind':2}};
const defs=[
  {job:'mage',id:'mage.bolt',branch:0,learn:'bolt',maxRank:1},
  ...['fire','ice','wind'].map((learn,branch)=>({id:'wizard.'+learn,job:'wizard',learn,branch,maxRank:3}))
];
const rules={jobLine:['mage','wizard'],specLimit:2,budgetOf:()=>5,talentsOf:j=>defs.filter(d=>d.job===j),
  talentById:id=>defs.find(d=>d.id===id),branchesOf:()=>['火','冰','雷'].map(name=>({name})),skillName:id=>id,
  validate:r=>({...r})};
const hero=()=>({...structuredClone(fire),id:'hero1',name:'User Name',equipped:{weapon:'rare'},level:60,jobLevel:50,look:{},record:{},stats:{}});
const account={inventory:[{uid:'rare',itemId:300,cards:[]}],cards:{},materials:{},unlocks:[],kafra:0};

test('69 profiles snapshot distinct skill ranks and preserve legacy configurations',()=>{
  const h=hero(),profile=captureProfile(h,account,'火');
  h.talents['wizard.fire']=1;
  assert.deepEqual(profile.skills,fire);
  assert.ok(validProfiles([profile]));
  assert.deepEqual(applyProfile(h,account,{},profile).skills,fire);
  delete profile.skills;
  assert.ok(validProfiles([profile]));
  assert.equal(applyProfile(h,account,{},profile).skills,undefined);
});
test('70 switching and restoring preserve actual ranks, no-op changes retain the undo slot',()=>{
  const h=hero();
  assignSkills(h,frost);
  assert.deepEqual(h.previousSkills,fire);
  assignSkills(h,frost);
  assert.deepEqual(h.previousSkills,fire);
  assignSkills(h,h.previousSkills);
  assert.deepEqual(skillSet(h),fire);
  assert.deepEqual(h.previousSkills,frost);
  assert.equal('secondarySpec' in h,false);
  assert.equal(h.equipped.weapon,'rare');
  assignSkills(h,frost,false);
  assert.deepEqual(h.previousSkills,frost);
});
test('69–70 save and restore round trip through old backup format; reject corrupt history and profiles',()=>{
  const h=hero();
  h.profiles=[captureProfile(h,account,'火')];assignSkills(h,frost);
  const backup=()=>JSON.stringify({format:'ro-survivors-ted-backup',version:1,entries:{
    [SAVE_KEYS[0]]:JSON.stringify([h]),[SAVE_KEYS[1]]:JSON.stringify(account)}});
  assert.ok(validProgress(account,[h]));
  const restored=JSON.parse(validateBackup(backup()).entries[SAVE_KEYS[0]])[0];
  assert.deepEqual(restored.previousSkills,fire);
  assert.deepEqual(restored.profiles[0].skills,fire);
  h.previousSkills.spec=9;assert.throws(()=>validateBackup(backup()));
  delete h.previousSkills;h.profiles[0].skills.talents['mage.bolt']=-2;assert.throws(()=>validateBackup(backup()));
});
test('71 portable codes contain no identity, inventory or undo history',()=>{
  const h=hero();assignSkills(h,frost);
  const code=encodeSkills(h);
  assert.match(code,/^RO1\.[a-zA-Z0-9_-]+$/);
  assert.deepEqual(decodeSkills(' '+code+'\n'),frost);
  assert.deepEqual(checkSkills(h,decodeSkills(code),rules),frost);
  assert.equal(describeSkills(frost,rules).title,'冰 ＋ 雷');
  assert.deepEqual(describeSkills(frost,rules).skills,['bolt','ice','wind']);
});
test('71 malformed codes, duplicate or unsafe ids, non-integer ranks and excessive lengths are rejected',()=>{
  const code=entries=>'RO1.'+btoa(JSON.stringify(['wizard',0,null,entries])).replaceAll('=','');
  for(const s of ['', 'RO2.x', 'RO1.'+'x'.repeat(31000),code([['__proto__',1]]),code([['a',1],['a',1]]),code([['a',1.5]]),code([['a',0]])]){
    assert.throws(()=>decodeSkills(s),/分享碼/);
  }
  assert.ok(!validSkillSet({...fire,secondarySpec:0}));
});
test('71 native talent validation is all-or-nothing for codes and profiles',()=>{
  const h=hero();
  for(const set of [{...fire,job:'knight'},{...fire,spec:2},{...fire,talents:{other:1}},{...fire,talents:{'wizard.fire':4}}])
    assert.throws(()=>checkSkills(h,set,rules));
  assert.throws(()=>checkSkills(h,frost,{...rules,specLimit:1}),/專精/);
  assert.throws(()=>checkSkills(h,frost,{...rules,budgetOf:()=>2}),/不足/);
  assert.throws(()=>checkSkills(h,frost,{...rules,validate:()=>({})}),/前置/);
  assert.deepEqual(skillSet(h),fire);
});
test('72 comparison measures real elapsed time and sorts damage sources without touching combat logs',()=>{
  const game={time:30,dmgLog:new Map([['wind',new Map([['hit',310],['tick',290]])],['ice',new Map([['hit',900]])]])};
  const report=measurePractice(game,{ice:{name:'冰箭'}});
  assert.equal(report.total,1500);assert.equal(report.dps,50);
  assert.deepEqual(report.rows,[{name:'冰箭',damage:900},{name:'wind',damage:600}]);
  assert.equal(game.dmgLog.size,2);
  assert.equal(measurePractice({time:0,dmgLog:new Map()},{}).dps,0);
});
