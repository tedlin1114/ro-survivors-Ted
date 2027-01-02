// Only share the class, specializations and talent ranks. No character or inventory data.
export function skillSet(hero) {
  return {job:hero.job,spec:hero.spec??null,secondarySpec:hero.secondarySpec??null,
    talents:Object.fromEntries(Object.entries(hero.talents??{}).filter(([,rank])=>rank>0))};
}

const safeId=id=>typeof id==='string' && /^[a-zA-Z0-9_:.@-]{1,100}$/.test(id)
  && !['constructor','__proto__','prototype'].includes(id);
const branch=n=>n===null || [0,1,2].includes(n);
export function validSkillSet(set) {
  if (!set || !safeId(set.job) || !branch(set.spec) || !branch(set.secondarySpec)) return false;
  if (set.secondarySpec!==null && (set.spec===null || set.spec===set.secondarySpec)) return false;
  const ranks=set.talents;
  if (!ranks || typeof ranks!=='object' || Array.isArray(ranks)) return false;
  const entries=Object.entries(ranks);
  return entries.length<=180 && entries.every(([id,n])=>safeId(id)&&Number.isInteger(n)&&n>=1&&n<=100);
}

export function sameSkills(a,b) {
  return a.job===b.job && a.spec===b.spec && a.secondarySpec===b.secondarySpec &&
    Object.keys(a.talents).length===Object.keys(b.talents).length &&
    Object.entries(a.talents).every(([id,n])=>b.talents[id]===n);
}

// Reject the entire change if the native rules would silently discard any points.
export function checkSkills(hero,set,env) {
  if (!validSkillSet(set)) throw Error('技能組格式錯誤。');
  if (set.job!==hero.job) throw Error('職業不同，無法套用這個技能組。');
  if ((set.spec!==null && env.specLimit<1) || (set.secondarySpec!==null && env.specLimit<2))
    throw Error('尚未解鎖此專精，請確認轉職進度。');
  const chosen=[set.spec,set.secondarySpec].filter(n=>n!==null);
  const available=new Map(env.jobLine.flatMap(job=>env.talentsOf(job,chosen)).map(t=>[t.id,t]));
  const used=new Map();
  for (const [id,n] of Object.entries(set.talents)) {
    const def=available.get(id);
    if (!def || n>def.maxRank || (env.specLimit && def.job===hero.job&&!chosen.includes(def.branch)))
      throw Error('含有無法使用的天賦，請確認技能組與專精。');
    const total=(used.get(def.job)??0)+n;
    if (total>env.budgetOf(def.job)) throw Error('天賦點數不足，請提升 Job 等級。');
    used.set(def.job,total);
  }
  const ranks=env.validate(set.talents,set.spec??undefined,set.secondarySpec??undefined);
  if (!sameSkills(set,{...set,talents:ranks})) throw Error('配點未通過前置條件或互斥路線檢查。');
  return {...set,talents:ranks};
}

export function assignSkills(hero,set,remember=true) {
  const previous=skillSet(hero);
  if (remember && !sameSkills(previous,set)) hero.previousSkills=previous;
  for(const key of ['spec','secondarySpec']) {
    if(set[key]==null) delete hero[key]; else hero[key]=set[key];
  }
  hero.talents={...set.talents};
}

export function encodeSkills(set) {
  if (!validSkillSet(set)) throw Error('無法產生分享碼。');
  const data=[set.job,set.spec,set.secondarySpec,Object.entries(set.talents)];
  return 'RO1.'+btoa(JSON.stringify(data)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export function decodeSkills(text) {
  try {
    const code=text.trim();
    if(code.length>30000 || !/^RO1\.[\w-]+$/.test(code)) throw Error();
    const data=JSON.parse(atob(code.slice(4).replaceAll('-','+').replaceAll('_','/')));
    if(!Array.isArray(data)||data.length!==4)throw Error();
    const [job,spec,secondarySpec,entries]=data;
    if(!Array.isArray(entries)||!entries.every(e=>Array.isArray(e)&&e.length===2&&safeId(e[0])))throw Error();
    const set={job,spec,secondarySpec,talents:Object.fromEntries(entries)};
    if(!validSkillSet(set)||Object.keys(set.talents).length!==entries.length)throw Error();
    return set;
  }catch{throw Error('分享碼無效，請貼上完整的 RO1. 代碼。')}
}

export function describeSkills(set,env) {
  const names=env.branchesOf(set.job);
  const paths=[set.spec,set.secondarySpec].filter(i=>i!==null).map(i=>names[i]?.name).filter(Boolean);
  const skills=new Set();
  let points=0;
  for(const [id,n] of Object.entries(set.talents)){
    const t=env.talentById(id);
    const active=t?.learn??t?.start?.skill??(t?.advanced?t.mod?.skill:null);
    if(active)skills.add(env.skillName(active));
    points+=n;
  }
  return {title:paths.join(' ＋ ')||[...skills][0]||'未選專精',skills:[...skills],points};
}

export const TEST_SECONDS=30;
export function measurePractice(game,skills) {
  const seconds=Math.max(.01,game.time);
  const rows=Array.from(game.dmgLog,([id,log])=>({
    name:skills[id]?.name??id, damage:[...log.values()].reduce((a,b)=>a+b,0)
  })).sort((a,b)=>b.damage-a.damage);
  const total=rows.reduce((sum,r)=>sum+r.damage,0);
  return {rows,total,dps:Math.round(total/seconds),seconds};
}

export const TRIAL_LENGTHS=[15,TEST_SECONDS,60];
export const BOOK_LIMIT=12;
export function trialOptions(count,seconds){
  return {count:count===6?6:1,seconds:TRIAL_LENGTHS.includes(seconds)?seconds:TEST_SECONDS};
}

// Local notes stay outside the character and cloud backup formats.
export function skillBook(hero,kind,storage){
  if(!['favorites','reports'].includes(kind))throw Error('未知的技能紀錄。');
  const key='ted.skill-book.v1.'+JSON.stringify([hero.id,hero.job,kind]);
  const validSet=set=>validSkillSet(set)&&set.job===hero.job;
  const validNumber=n=>Number.isFinite(n)&&n>=0;
  const validRound=r=>r&&typeof r.title==='string'&&validNumber(r.total)&&validNumber(r.dps)
    &&Array.isArray(r.rows)&&r.rows.every(row=>row&&typeof row.name==='string'&&validNumber(row.damage));
  function valid(entry){
    if(!entry)return false;
    if(kind==='favorites')return typeof entry.name==='string'&&entry.name.trim()&&entry.name.length<=24&&validSet(entry.set);
    return validNumber(entry.at)&&[1,6].includes(entry.count)&&TRIAL_LENGTHS.includes(entry.seconds)
      &&Array.isArray(entry.sets)&&entry.sets.length===2&&entry.sets.every(validSet)
      &&Array.isArray(entry.rounds)&&entry.rounds.length===2&&entry.rounds.every(r=>validRound(r)&&r.seconds>=entry.seconds);
  }
  function read(){
    const raw=(storage??localStorage).getItem(key);
    if(!raw)return [];
    let data;
    try{data=JSON.parse(raw)}catch{return []}
    return Array.isArray(data)?data.filter(valid).slice(0,BOOK_LIMIT):[];
  }
  function write(items){
    if(!items.every(valid))throw Error('技能紀錄格式錯誤。');
    (storage??localStorage).setItem(key,JSON.stringify(items.slice(0,BOOK_LIMIT)));
    try{globalThis.window?.dispatchEvent?.(new Event('ro-save-replaced'));}catch{}
  }
  return {read,write};
}

export function saveFavorite(items,name,set,previous=null){
  name=name.trim();
  if(!name||name.length>24)throw Error('請輸入 1–24 字的收藏名稱。');
  if(items.some(item=>item.name===name&&item.name!==previous))throw Error('此名稱已使用，請換一個名稱。');
  if(previous===null&&items.length>=BOOK_LIMIT)throw Error('收藏已滿，請先移除一組。');
  return [{name,set:skillSet(set)},...items.filter(item=>item.name!==previous)];
}

// Group matching labels, including damage sources present in only one build.
export function damageComparison(rounds){
  const byName=new Map();
  rounds.forEach((round,i)=>{
    for(const {name,damage} of round.rows){
      if(!byName.has(name))byName.set(name,[0,0]);
      byName.get(name)[i]+=damage;
    }
  });
  return Array.from(byName,([name,damage])=>({
    name,damage,delta:damage[1]-damage[0],
    share:damage.map((n,i)=>rounds[i].total?n*100/rounds[i].total:0)
  })).sort((a,b)=>Math.max(...b.damage)-Math.max(...a.damage));
}
