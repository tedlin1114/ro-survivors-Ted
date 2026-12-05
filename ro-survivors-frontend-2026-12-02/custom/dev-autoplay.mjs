// Local development helper. Excluded from the GitHub Pages artifact.
import { isLocalDeveloper } from './quality-of-life-core.mjs';

function weaponProfile(game) {
  const weapons = Array.isArray(game.weapons) ? game.weapons : [];
  if (!weapons.length) return { engageDist: 240, melee: false, waiting: false };
  const reachMult = game.stats?.reachMult ?? 1;
  const areaMult = game.stats?.areaMult ?? 1;
  let minRange = Infinity, waitingRange = Infinity, meleeCount = 0, rangedCount = 0;
  for (const w of weapons) {
    let range = null;
    let isMelee = false;
    if (typeof w.reach === 'function') {
      try { range = w.reach(game); } catch {}
      isMelee = !(typeof w.shoots === 'function' && w.shoots(game));
    } else if (typeof w.cfg?.range === 'function') {
      try { range = w.cfg.range(w.level ?? 1) * reachMult + 30; } catch {}
      isMelee = true;
    } else if (typeof w.cfg?.range === 'number') {
      range = w.cfg.range;
    } else if (typeof w.cfg?.radius === 'number') {
      range = w.cfg.radius * areaMult;
    }
    if (Array.isArray(w.tags) && w.tags.includes('melee')) isMelee = true;
    if (!Number.isFinite(range) || range <= 0) range = isMelee ? 120 * reachMult : 360;
    if (isMelee) meleeCount++; else rangedCount++;
    if (range < minRange) minRange = range;
    if (w.waiting && range < waitingRange) waitingRange = range;
  }
  const melee = meleeCount > 0 && rangedCount === 0;
  const activeRange = Number.isFinite(waitingRange) ? waitingRange : minRange;
  // Stay comfortably inside skill trigger range while leaving room to dodge contact hits.
  const engageDist = melee
    ? Math.max(76, Math.min(activeRange * 0.82, 165))
    : Math.max(135, Math.min(activeRange * 0.72, 290));
  return { engageDist, melee, waiting: Number.isFinite(waitingRange) };
}

export function chooseDestination(game, previous = null) {
  const p = game.player;
  const profile = weaponProfile(game);
  const lowHp = game.hp > 0 && game.stats?.maxHp > 0 && game.hp < game.stats.maxHp * 0.55;
  const orbitDir = previous?.orbitDir === -1 ? -1 : 1;

  // Scan nearby threats for dodging AND prioritize alive bosses (or nearest mob) as combat anchor.
  const nearby = [];
  let nearestMob = null, nearestMobD2 = Infinity;
  let nearestBoss = null, nearestBossD2 = Infinity;
  for (const e of game.enemies) {
    if (e.dead || (e.hiddenUntil != null && game.time != null && e.hiddenUntil > game.time)) continue;
    const dx = e.x - p.x, dy = e.y - p.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < nearestMobD2) { nearestMobD2 = d2; nearestMob = e; }
    if (e.def?.boss && d2 < nearestBossD2) { nearestBossD2 = d2; nearestBoss = e; }
    if (d2 < 750 * 750) nearby.push({ e, d2 });
  }
  nearby.sort((a, b) => a.d2 - b.d2);
  const enemies = nearby.slice(0, 48).map(x => x.e);
  const anchor = nearestBoss && nearestBossD2 < 1600 * 1600 ? nearestBoss : nearestMob;
  const anchorDist = anchor ? Math.sqrt(anchor === nearestBoss ? nearestBossD2 : nearestMobD2) : Infinity;

  const lootPriority = item => {
    if (item.kind === 'card' || item.kind === 'egg' || item.kind === 'loot' || item.kind === 'chest') return 0.42;
    if (item.kind === 'meat') return lowHp ? 0.6 : 0.04;
    return 0.14;
  };
  let bestLoot = null, bestLootScore = Infinity;
  for (const item of game.pickups) {
    if (item.dead || item.kind === 'mystery') continue;
    const d = Math.hypot(item.x - p.x, item.y - p.y);
    if (d >= 520) continue;
    const s = d / lootPriority(item);
    if (s < bestLootScore) { bestLootScore = s; bestLoot = item; }
  }

  const safetyPad = (profile.melee ? (profile.waiting ? 26 : 36) : 64) + (lowHp ? 32 : 0);
  const danger = (x, y) => {
    let sum = 0;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      const bossExtra = e.def?.boss === 'mvp' ? (profile.melee ? 45 : 105) : e.def?.boss ? (profile.melee ? 25 : 55) : 0;
      const radius = (e.radius ?? e.def?.radius ?? 20) + safetyPad + bossExtra;
      const dist = Math.hypot(x - e.x, y - e.y) - radius;
      if (dist < 0) sum += (e.def?.boss ? 4800 : 3200) - dist * 65;
      else sum += (profile.melee ? 750 : 2200) / (dist + 26);
    }
    return sum;
  };

  const wallPenalty = (x, y) => {
    if (!game.bounds) return 0;
    const margin = 160;
    let pen = 0;
    if (x - game.bounds.x0 < margin) pen += (margin - (x - game.bounds.x0)) * 0.12;
    if (game.bounds.x1 - x < margin) pen += (margin - (game.bounds.x1 - x)) * 0.12;
    if (y - game.bounds.y0 < margin) pen += (margin - (y - game.bounds.y0)) * 0.12;
    if (game.bounds.y1 - y < margin) pen += (margin - (game.bounds.y1 - y)) * 0.12;
    return pen;
  };

  const stepR = profile.melee ? 95 : 120;
  const candidates = [{ x: p.x, y: p.y, straight: true }];
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    candidates.push({ x: p.x + Math.cos(a) * stepR, y: p.y + Math.sin(a) * stepR, straight: true });
  }
  if (profile.melee) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      candidates.push({ x: p.x + Math.cos(a) * 55, y: p.y + Math.sin(a) * 55, straight: true });
    }
  }

  // Tangent vector around anchor monster for smooth circling/kiting.
  let tanX = 0, tanY = 0;
  if (anchor && anchorDist > 1) {
    const rx = (p.x - anchor.x) / anchorDist;
    const ry = (p.y - anchor.y) / anchorDist;
    tanX = -ry * orbitDir;
    tanY = rx * orbitDir;
  }
  const idealDist = anchor
    ? Math.max((anchor.radius ?? anchor.def?.radius ?? 20) + safetyPad + 8, profile.engageDist)
    : profile.engageDist;

  const prevDx = previous ? (previous.dx ?? (previous.x - p.x)) : 0;
  const prevDy = previous ? (previous.dy ?? (previous.y - p.y)) : 0;
  const prevLen = Math.hypot(prevDx, prevDy);

  let best = null, bestScore = Infinity, bestWalkable = false;
  for (const cand of candidates) {
    const px = cand.x, py = cand.y;
    if (game.bounds && (px < game.bounds.x0 + 20 || px > game.bounds.x1 - 20 || py < game.bounds.y0 + 20 || py > game.bounds.y1 - 20)) continue;
    // Use O(1) lineClear/walkable checks instead of running expensive BFS pathTo 17 times per tick.
    if (game.walk) {
      if (typeof game.walk.walkable === 'function' && typeof game.walk.lineClear === 'function') {
        if (!game.walk.walkable(px, py) || !game.walk.lineClear(p.x, p.y, px, py)) continue;
      } else {
        const [wx, wy] = game.walk.nearestWalkable(px, py);
        if (Math.hypot(wx - px, wy - py) > 35) continue;
        const path = game.walk.pathTo(p.x, p.y, wx, wy);
        if (!path?.length) continue;
      }
    }
    bestWalkable = true;

    // Equal-horizon path danger sampling (mid-step + destination).
    let pathSum = 0, maxStep = 0;
    for (let t = 0.25; t <= 1; t += 0.25) {
      const d = danger(p.x + (px - p.x) * t, p.y + (py - p.y) * t);
      pathSum += d;
      if (d > maxStep) maxStep = d;
    }
    const endDanger = danger(px, py);
    let cost = endDanger * 1.45 + (pathSum * 0.25) * 0.75 + (maxStep > 2400 ? maxStep * 0.6 : 0) + wallPenalty(px, py);

    const mdx = px - p.x, mdy = py - p.y, mLen = Math.hypot(mdx, mdy);

    // Orbit around the target monster/boss at effective weapon/skill range so skills fire continuously.
    if (anchor) {
      const dTarget = Math.hypot(px - anchor.x, py - anchor.y);
      const bossBoost = anchor.def?.boss ? 1.4 : 1;
      const engageWeight = (profile.waiting ? (profile.melee ? 1.15 : 0.75) : (profile.melee ? 0.65 : 0.45)) * bossBoost;
      if (dTarget > idealDist) {
        cost += (dTarget - idealDist) * engageWeight;
      } else {
        cost += (idealDist - dTarget) * 0.35;
      }
      // Encourage smooth circular orbiting around nearby enemies instead of standing still.
      if (anchorDist < idealDist + 240 && mLen > 10) {
        const orbitAlign = (mdx * tanX + mdy * tanY) / mLen;
        cost -= orbitAlign * (profile.melee ? 26 : 32);
      }
    }

    if (bestLoot) {
      const lootWeight = bestLoot.kind === 'meat' && lowHp ? 0.55 : (anchor && anchorDist > idealDist + 160 ? 0.08 : lootPriority(bestLoot));
      cost += Math.hypot(px - bestLoot.x, py - bestLoot.y) * lootWeight;
    } else if (!anchor) {
      cost += mLen * 0.2;
    }

    if (prevLen > 10 && mLen > 10) {
      const dot = (mdx * prevDx + mdy * prevDy) / (mLen * prevLen);
      cost += (1 - dot) * 4;
    }

    if (cost < bestScore) {
      bestScore = cost;
      best = { x: px, y: py, straight: true, dx: mdx, dy: mdy, orbitDir };
    }
  }

  // If completely boxed against an obstacle with no straight-line candidate, fall back once to nearestWalkable.
  if (!bestWalkable && game.walk && anchor && typeof game.walk.walkable === 'function') {
    const [wx, wy] = game.walk.nearestWalkable(anchor.x, anchor.y);
    if (Math.hypot(wx - p.x, wy - p.y) > 10) return { x: wx, y: wy, straight: false, dx: wx - p.x, dy: wy - p.y, orbitDir: -orbitDir };
  }

  // Flip orbit direction smoothly if the best move ended up countering the preferred tangent (e.g. hit a wall or dense pack).
  if (best && anchor && (best.dx * tanX + best.dy * tanY) < -25) {
    best.orbitDir = -orbitDir;
  }
  return best;
}

export function createAutoplay(api, controls, notify) {
  if (!isLocalDeveloper(location.hostname)) return { tick() {}, active() { return false; }, stop() {} };
  const button = document.createElement('button');
  button.id = 'ted-dev-auto';
  button.type = 'button';
  button.className = 'ro-btn small';
  button.textContent = '本機測試掛機：關';
  button.setAttribute('aria-pressed', 'false');
  controls.append(button);
  let current = null, prior = null, nextRealMs = 0, nextGameTime = 0, state = null;
  const eligible = g => !!g && !g.coop && !g.serverDrops && !g.endless && !g.isStory && !g.replayMoves && !g.player.dead;
  function stop() {
    if (current) {
      current.autoPick = prior.autoPick;
      current.autoChest = prior.autoChest;
      current.movePath = null;
    }
    current = null;
    prior = null;
    state = null;
    nextRealMs = 0;
    nextGameTime = 0;
    button.textContent = '本機測試掛機：關';
    button.setAttribute('aria-pressed', 'false');
  }
  button.onclick = () => {
    if (current) { stop(); return; }
    const game = api.game();
    if (!eligible(game) || game.state !== 'playing') {
      notify('請在單人一般關卡、未暫停且完成當前選擇時啟用掛機。');
      return;
    }
    current = game;
    prior = { autoPick: game.autoPick, autoChest: game.autoChest };
    game.autoPick = true;
    game.autoChest = true;
    state = { x: game.player.x, y: game.player.y, dx: 0, dy: 0, orbitDir: 1 };
    button.textContent = '本機測試掛機：開';
    button.setAttribute('aria-pressed', 'true');
    notify('掛機已開：自動繞怪攻擊、閃避怪物、撿取掉落並選技能。手動移動、點擊戰場或暫停即關閉。');
  };
  window.addEventListener('keydown', e => {
    if (current && ['w', 'a', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright', 'escape'].includes(e.key.toLowerCase())) stop();
  }, true);
  document.getElementById('stage').addEventListener('pointerdown', () => {
    if (current) stop();
  }, true);
  return {
    stop,
    active: g => current === g && eligible(g),
    tick(g) {
      button.hidden = !eligible(g);
      if (!current) return;
      if (g !== current || !eligible(g) || ['over', 'paused', 'cutscene'].includes(g.state)) { stop(); return; }
      if (g.touchMove?.x || g.touchMove?.y || api.padMoving()) { stop(); return; }
      if (g.state !== 'playing') return;
      const now = performance.now();
      if (now < nextRealMs && g.time < nextGameTime) return;
      nextRealMs = now + 110;
      nextGameTime = g.time + 0.28;
      if (g.bankCount > 0 && g.banking) { g.pressBank(); return; }
      const target = chooseDestination(g, state);
      if (target) {
        state = target;
        if (target.straight) g.movePath = [{ x: target.x, y: target.y }];
        else g.moveTo(target.x, target.y);
      }
    }
  };
}
