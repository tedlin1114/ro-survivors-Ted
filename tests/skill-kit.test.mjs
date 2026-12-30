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

import {skillBook,saveFavorite,BOOK_LIMIT,trialOptions,damageComparison} from '../ro-survivors-frontend-2026-12-02/custom/skill-kit-core.mjs';

function memoryStorage(){
  const store=new Map();
  return {getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
}
test('73 favorites are named snapshots isolated by character and job, outside cloud save keys',()=>{
  const storage=memoryStorage(),h=hero();
  const book=skillBook(h,'favorites',storage);
  book.write(saveFavorite([],' 火法 ',h));
  h.talents['wizard.fire']=2;
  assert.deepEqual(skillBook(h,'favorites',storage).read(),[{name:'火法',set:fire}]);
  assert.deepEqual(skillBook({...h,id:'other'},'favorites',storage).read(),[]);
  assert.deepEqual(skillBook({...h,job:'mage'},'favorites',storage).read(),[]);
  assert.ok(SAVE_KEYS.every(k=>!storage.getItem(k)));
  assert.deepEqual(saveFavorite(book.read(),'烈焰',fire,'火法'),[{name:'烈焰',set:fire}]);
  book.write([]);
  assert.deepEqual(book.read(),[]);
});
test('73 favorites reject duplicate names, invalid sets and overflow without discarding older entries',()=>{
  const items=Array.from({length:BOOK_LIMIT},(_,i)=>({name:String(i),set:fire}));
  assert.throws(()=>saveFavorite(items,'  ',fire));
  assert.throws(()=>saveFavorite(items,' 0 ',frost,'1'),/已使用/);
  assert.throws(()=>saveFavorite(items,'extra',frost),/已滿/);
  assert.equal(saveFavorite(items,'new',fire,'0').length,BOOK_LIMIT);
  const book=skillBook(hero(),'favorites',memoryStorage());
  book.write(items);
  assert.throws(()=>book.write([{name:'x',set:{...fire,job:'mage'}}]));
  assert.deepEqual(book.read(),items);
});
test('74 supported trial timings apply to both target modes and invalid options revert to defaults',()=>{
  for(const count of [1,6])for(const seconds of [15,30,60])assert.deepEqual(trialOptions(count,seconds),{count,seconds});
  for(const args of [[],[0,-10],[300,Infinity],['6','60']])assert.deepEqual(trialOptions(...args),{count:1,seconds:30});
});
test('75 source comparison combines duplicate labels, handles absent skills, zero damage and signed differences',()=>{
  const a={total:100,rows:[{name:'火',damage:20},{name:'火',damage:60},{name:'杖',damage:20}]};
  const b={total:200,rows:[{name:'雷',damage:150},{name:'杖',damage:50}]};
  const empty={total:0,rows:[]};
  assert.deepEqual(damageComparison([a,b]),[
    {name:'雷',damage:[0,150],share:[0,75],delta:150},
    {name:'火',damage:[80,0],share:[80,0],delta:-80},
    {name:'杖',damage:[20,50],share:[20,25],delta:30}
  ]);
  assert.deepEqual(damageComparison([empty,a])[0].share,[0,80]);
  assert.deepEqual(damageComparison([empty,empty]),[]);
});
test('76 only two completed rounds are retained, bounded by recency, with both builds and trial options',()=>{
  const storage=memoryStorage(),book=skillBook(hero(),'reports',storage);
  const round={title:'火',total:30,dps:1,seconds:30,rows:[{name:'火箭',damage:30}]};
  const entry={at:1,count:6,seconds:30,sets:[fire,frost],rounds:[round,round]};
  for(let at=1;at<=BOOK_LIMIT+1;at++)book.write([{...entry,at},...book.read()]);
  assert.equal(book.read().length,BOOK_LIMIT);
  assert.deepEqual(book.read()[0],{...entry,at:BOOK_LIMIT+1});
  assert.equal(book.read().at(-1).at,2);
  for(const rounds of [[round],[round,{...round,seconds:29}],[round,{...round,dps:NaN}]]){
    assert.throws(()=>book.write([{...entry,rounds}]));
  }
  assert.equal(book.read().length,BOOK_LIMIT);
  assert.deepEqual(skillBook(hero(),'favorites',storage).read(),[]);
  assert.deepEqual(skillBook({...hero(),id:'other'},'reports',storage).read(),[]);
});
test('76 malformed browser storage is ignored without reading or writing save data',()=>{
  for(const raw of ['not json','{}','[{},null,{"at":1}]']){
    for(const kind of ['favorites','reports']){
      assert.deepEqual(skillBook(hero(),kind,{getItem:()=>raw}).read(),[]);
    }
  }
});
