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

export function splitLoot(game, enabled, eligible) {
  if (!enabled || game.coop || game.serverLoot || game.serverDrops || game.isStory || game.seedChallenge) return game.runLoot;
  const kept = game.runLoot.filter(i => i.quality !== 0 || !i.src || i.unid || i.owner || i.safe ||
    i.refine || i.stars || i.cards?.some(Boolean) || i.jewels?.some(Boolean) || i.affixes?.length || !eligible(i));
  game.recycled = game.runLoot.length - kept.length;
  return kept;
}

export function sampleFrame(game, ms, mode) {
  if (mode !== 'auto') return game.liteFx = mode === 'eco';
  if (!(ms > 0 && ms < 250)) return game.liteFx;
  game.frameCost = (game.frameCost ?? 17) * .94 + ms * .06;
  if (game.frameCost > 29) game.liteFx = true;
  if (game.frameCost < 22) game.liteFx = false;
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
  const hits = game.recentHits ??= [];
  hits.push({name,amount,at:game.time});
  if (hits.length > 5) hits.shift();
  game.taken = (game.taken ?? 0) + amount;
  if (game.hp <= 0) game.lastFatal = hits.at(-1);
}

export function battleReport(game, win, parent) {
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
  if (game.recycled) title.textContent += ' · 分解 '+game.recycled+' 件，取得初階精煉礦 ×'+game.recycled;
  box.className = 'ted-battle-report';
  parent.prepend(box);
}
