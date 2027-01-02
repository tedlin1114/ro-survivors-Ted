import {drawDamage} from './journal.mjs';
import {normalizeRecycleLevel, recycleOreYield, shouldRecycleLootItem} from './farm-qol-core.mjs';
// Loadouts are validated on a draft before a single equipment write.
export function resolveSet(hero, set, api) {
  const draft = {...hero, equipped:{}};
  const slots = Object.keys(set).filter(slot => set[slot] != null);
  for (const slot of slots.sort((a,b) => Number(b==='weapon')-Number(a==='weapon'))) {
    if (!api.slots.includes(slot) || !api.equip(draft, set[slot], slot))
      throw Error('裝備已移除、由其他角色穿著或無法使用，已保留原配置。');
  }
  if (!slots.length || slots.some(slot => draft.equipped[slot] !== set[slot]))
    throw Error('欄位衝突或配置為空，已保留原配置。');
  return draft.equipped;
}

export function splitLoot(game, levelOrEnabled, eligible, isWished) {
  const maxLevel = normalizeRecycleLevel(levelOrEnabled);
  if (maxLevel < 0 || game.coop || game.serverLoot || game.serverDrops || game.isStory || game.seedChallenge) return game.runLoot;
  const kept = [];
  let recycledCount = 0;
  let recycledOres = 0;
  for (const item of game.runLoot) {
    if (shouldRecycleLootItem(item, maxLevel, eligible, isWished)) {
      recycledCount += 1;
      recycledOres += recycleOreYield(Number(item.quality ?? 0));
    } else {
      kept.push(item);
    }
  }
  game.recycledCount = recycledCount;
  game.recycled = recycledOres;
  return kept;
}

// Only scale the 3D surface. The HUD, target indicators and hit tests use CSS pixels.
export function sampleFrame(game, ms, mode, fpsCap=0) {
  const target = fpsCap > 0 ? Math.max(1000/fpsCap, 1000/60) : 1000/60;
  if (game.frameMode !== mode || target !== game.frameTarget) {
    game.frameMode=mode;
    game.frameTarget=target;
    game.frameCost=target;
    game.slowMs=game.fastMs=0;
    game.liteFx=mode==='eco';
    game.qualityStep=0;
  }
  if (mode==='auto' && ms>0 && ms<250) {
    game.frameCost = game.frameCost*.94 + ms*.06;
    const slow = game.frameCost > Math.max(29,target*1.25);
    const fast = game.frameCost < Math.max(22,target*1.07);
    if(slow) game.liteFx=true;
    if(fast && !game.qualityStep) game.liteFx=false;
    game.slowMs=slow ? game.slowMs+ms : 0;
    game.fastMs=fast ? game.fastMs+ms : 0;
    // Require sustained overload and a longer recovery to avoid thrashing.
    if(game.slowMs>=1800 || game.fastMs>=6000){
      game.qualityStep=Math.max(0,Math.min(2,game.qualityStep+(slow?1:-1)));
      game.slowMs=game.fastMs=0;
    }
  }
  const scale=[1,.84,.70][game.qualityStep];
  if (game.world3d?.setRenderScale && (game.world3d.renderScale??1)!==scale)
    game.world3d.setRenderScale(scale);
  return game.liteFx;
}

export function queueHit(game, args) {
  const [value,x,y,,color] = args;
  if (!game.liteFx || typeof value !== 'number' || color === 16732240 || value <= 0) return false;
  const key = [Math.floor(x/75), Math.floor(y/75), color].join('/');
  const batch = game.hitBatch ??= new Map();
  const old = batch.get(key);
  if (old) old[0] += value;
  else if (batch.size < 25) batch.set(key,args);
  return true;
}

export function flushHits(game, now) {
  if (!game.hitBatch?.size || now < game.nextHitFlush) return;
  game.nextHitFlush = now + 125;
  for (const args of game.hitBatch.values()) game.drawHit(...args);
  game.hitBatch.clear();
}

export function recordHit(game, source, amount) {
  const name = source || '持續傷害或場地效果';
  const incoming=game.incoming??=Object.create(null);
  incoming[name]=(Number(incoming[name])||0)+amount;
  const hits = game.recentHits ??= [];
  hits.push({name,amount,at:game.time});
  if (hits.length > 5) hits.shift();
  game.taken = (game.taken ?? 0) + amount;
  if (game.hp <= 0) game.lastFatal = hits.at(-1);
}

export function battleReport(game, win, parent, openHistory) {
  const box = document.createElement('details');
  const title = document.createElement('summary');
  const fmt = n => Math.round(n).toLocaleString('zh-TW');
  let total = 0;
  for (const skills of game.dmgLog.values()) for (const n of skills.values()) total += n;
  const fatal = game.lastFatal;
  const reason = !win && game.hp <= 0 && fatal && game.time-fatal.at < 2 ? '致命一擊：'+fatal.name+' −'+fmt(fatal.amount) : '戰鬥分析';
  title.textContent = reason + ' · 承傷 ' + fmt(game.taken || 0);
  box.append(title);
  const line = text => {const row=document.createElement('div');row.textContent=text;box.append(row)};
  line('總輸出 '+fmt(total)+' · 每秒 '+fmt(total/Math.max(1,game.time)));
  for (const hit of (game.recentHits ?? []).slice().reverse()) line(hit.at.toFixed(1)+' 秒 · '+hit.name+' −'+fmt(hit.amount));
  if (game.recycled) {
    const cnt = game.recycledCount ?? game.recycled;
    title.textContent += ` · 分解 ${cnt} 件，取得初階精煉礦 ×${game.recycled}`;
  }
  box.className = 'ted-battle-report';
  if(game.reportRow){
    drawDamage(box,game.reportRow);
    if(game.reportUnsaved)line('裝置空間不足，本場戰報未儲存。');
    if(openHistory){
      const history=document.createElement('button');
      history.className='ro-btn small';history.textContent='歷史戰報與比較';
      history.onclick=openHistory;box.append(history);
    }
  }
  parent.prepend(box);
}
