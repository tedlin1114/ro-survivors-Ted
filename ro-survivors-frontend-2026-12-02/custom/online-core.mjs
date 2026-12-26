// Phase 4A + 4B + Friend Gear Gifting: Pure rules & zero-dependency Supabase PostgREST/RPC client.
import { createCloudClient } from './cloud-sync-core.mjs';
import { ensureFestivalState, formatRewardSummary } from './festival-mail-core.mjs';

export const GUILD_LEVELS = [
  { level: 1, minPoints: 0, atkBonus: 0.02, kafraBonus: 0.05 },
  { level: 2, minPoints: 50, atkBonus: 0.04, kafraBonus: 0.10 },
  { level: 3, minPoints: 150, atkBonus: 0.06, kafraBonus: 0.15 },
  { level: 4, minPoints: 350, atkBonus: 0.09, kafraBonus: 0.20 },
  { level: 5, minPoints: 700, atkBonus: 0.12, kafraBonus: 0.25 },
  { level: 6, minPoints: 1550, atkBonus: 0.15, kafraBonus: 0.30 },
];

export function guildLevelInfo(points = 0) {
  const pts = Math.max(0, Math.floor(Number(points) || 0));
  let cur = GUILD_LEVELS[0];
  let next = null;
  for (let i = 0; i < GUILD_LEVELS.length; i++) {
    if (pts >= GUILD_LEVELS[i].minPoints) {
      cur = GUILD_LEVELS[i];
      next = GUILD_LEVELS[i + 1] ?? null;
    }
  }
  return {
    ...cur,
    points: pts,
    nextPoints: next ? next.minPoints : null,
    label: `Lv.${cur.level}（攻擊 +${Math.round(cur.atkBonus * 100)}% · 卡普拉點數 +${Math.round(cur.kafraBonus * 100)}%）`,
  };
}

export function computeProfileSummary(characters, account, scoreCharacter, displayName = '') {
  const list = Array.isArray(characters) ? characters : [];
  let best = null;
  let bestGs = 0;
  let totalWins = 0;
  for (const ch of list) {
    if (!ch) continue;
    totalWins += Math.max(0, Math.floor(Number(ch.record?.wins) || 0));
    let gs = 0;
    try {
      gs = Math.max(0, Math.round(Number(scoreCharacter?.(ch)) || 0));
    } catch {
      gs = (ch.level ?? 1) * 20;
    }
    if (!best || gs > bestGs || (gs === bestGs && (ch.level ?? 1) > (best.level ?? 1))) {
      best = ch;
      bestGs = gs;
    }
  }
  return {
    username: String(displayName || '').trim(),
    mainCharName: best?.name || '',
    mainJob: best?.job || '',
    mainLevel: Math.max(1, Math.floor(Number(best?.level) || 1)),
    bestGs,
    bestTower: Math.max(0, Math.floor(Number(account?.trialTower?.best) || 0)),
    bestNg: Math.min(5, Math.max(1, Math.floor(Number(account?.ngUnlocked) || 1))),
    totalWins,
  };
}

export function giftableInventory(account, equippedIds) {
  const eq = equippedIds instanceof Set ? equippedIds : new Set(equippedIds ?? []);
  return (account?.inventory ?? []).filter(item =>
    item &&
    typeof item.uid === 'string' &&
    Number.isInteger(item.itemId) &&
    !eq.has(item.uid) &&
    !item.safe && !item.legend
  );
}

export function prepareGearGift(account, equippedIds, itemUid) {
  const eq = equippedIds instanceof Set ? equippedIds : new Set(equippedIds ?? []);
  if (eq.has(itemUid)) throw new Error('穿著中的裝備無法贈送，請先卸下。');
  const item = (account?.inventory ?? []).find(i => i && i.uid === itemUid);
  if (!item) throw new Error('背包中找不到這件裝備。');
  if (item.legend) throw new Error('傳說專武已綁定角色。');
  if (item.safe) throw new Error('已上鎖的裝備無法贈送，請先解鎖。');
  const payload = structuredClone(item);
  delete payload.owner;
  delete payload.safe;
  return { item, payload };
}

export function removeGiftedGear(account, itemUid) {
  const list = account?.inventory;
  if (!Array.isArray(list)) throw new Error('背包資料無效。');
  const idx = list.findIndex(i => i && i.uid === itemUid);
  if (idx < 0) throw new Error('背包中找不到這件裝備。');
  const [removed] = list.splice(idx, 1);
  return removed;
}

export function applyReceivedGearGift(account, itemPayload, uidGenerator = null) {
  if (!itemPayload || itemPayload.legend || typeof itemPayload !== 'object' || !Number.isInteger(itemPayload.itemId)) {
    throw new Error('收到的裝備資料格式不正確。');
  }
  account.inventory ??= [];
  const existing = new Set(account.inventory.map(i => i?.uid));
  const nextUid = () => {
    if (typeof uidGenerator === 'function') return uidGenerator();
    return 'gift_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  };
  let uid = nextUid();
  while (existing.has(uid)) uid = nextUid();
  const received = {
    ...structuredClone(itemPayload),
    uid,
    cards: Array.isArray(itemPayload.cards) ? [...itemPayload.cards] : [],
  };
  delete received.owner;
  delete received.safe;
  account.inventory.push(received);
  return received;
}

export function creditRewardPayload(account, reward) {
  const kafra = Math.max(0, Math.floor(Number(reward?.kafra) || 0));
  const dust = Math.max(0, Math.floor(Number(reward?.dust) || 0));
  const balls = [
    Math.max(0, Math.floor(Number(reward?.festivalBall ?? reward?.festival_ball) || 0)),
    Math.max(0, Math.floor(Number(reward?.whiteLadyBall ?? reward?.white_lady_ball) || 0)),
    Math.max(0, Math.floor(Number(reward?.snakeLordBall ?? reward?.snake_lord_ball) || 0)),
  ];
  account.kafra = Math.max(0, Math.floor(Number(account.kafra) || 0)) + kafra;
  if (dust > 0) {
    account.cardDust = Math.max(0, Math.floor(Number(account.cardDust) || 0)) + dust;
  }
  if (balls.some(n => n > 0)) {
    const fest = ensureFestivalState(account);
    for (let i = 0; i < 3; i++) fest.balls[i] += balls[i];
  }
  return { kafra, dust, balls };
}

export function simulateWorldBossAssault(character, scoreCharacter, { ngCycle = 1, guildLevel = 0, battle = 0, rng = Math.random } = {}) {
  const gs = Math.max(20, Math.round(Number(scoreCharacter?.(character)) || 0));
  const lv = Math.max(1, Math.floor(Number(character?.level) || 1));
  const ngMult = 1 + Math.max(0, Math.min(4, (Number(ngCycle) || 1) - 1)) * 0.18;
  const guildMult = 1 + Math.max(0, Math.min(6, Number(guildLevel) || 0)) * 0.03 + Math.max(0, Math.min(2, Number(battle) || 0)) * 0.05;
  const basePower = (gs * 14 + lv * 180) * ngMult * guildMult;
  const variance = 0.88 + rng() * 0.28;
  const critRoll = rng() < 0.28;
  const critMult = critRoll ? 1.35 : 1.0;
  const totalDamage = Math.min(50_000_000, Math.max(250, Math.round(basePower * variance * critMult)));
  const skillDamage = Math.round(totalDamage * 0.58);
  const basicDamage = totalDamage - skillDamage;
  return {
    damage: totalDamage,
    skillDamage,
    basicDamage,
    crit: critRoll,
    gs,
    level: lv,
  };
}

export function buildOnlineMailItems({ gmRewards = [], gifts = [], bossRewards = [], itemName = null } = {}) {
  const mail = [];

  for (const r of gmRewards) {
    if (!r || !r.id) continue;
    const summary = formatRewardSummary(r);
    const prefix = r.audience === 'all' ? '全服線上獎勵' : '專屬線上獎勵';
    const extra = r.body ? `${r.body}\n\n` : '';
    const body = `${extra}${prefix}！\n獎勵內容：${summary}\n\n領取後，節慶扭蛋會存入「燈籠節」介面，點數與卡塵會存入你的雲端帳號。`;
    const balls = [r.festivalBall ?? 0, r.whiteLadyBall ?? 0, r.snakeLordBall ?? 0];
    const attach = {};
    if ((r.kafra ?? 0) > 0) attach.kafra = r.kafra;
    if ((r.dust ?? 0) > 0) attach.dust = r.dust;
    if (balls.some(n => n > 0)) attach.balls = balls;
    mail.push({
      id: `ogm:${r.id}`,
      source: 'online-gm',
      rawId: r.id,
      kind: 'gift',
      audience: r.audience,
      title: { es: r.title, en: r.title, zh: r.title },
      body: { es: body, en: body, zh: body },
      at: Number(r.at) || Date.now(),
      read: Boolean(r.read || r.claimed),
      claimed: Boolean(r.claimed),
      attach: Object.keys(attach).length ? attach : null,
    });
  }

  for (const g of gifts) {
    if (!g || !g.id || !g.item) continue;
    const gearLabel = typeof itemName === 'function' ? itemName(g.item) : `裝備 #${g.item.itemId}`;
    const title = `好友「${g.senderName || '冒險者'}」送來裝備`;
    const note = g.message ? `好友留言：${g.message}\n\n` : '';
    const body = `${note}好友「${g.senderName || '冒險者'}」寄給你一件裝備：【${gearLabel}】。\n領取後會直接放入你的背包並自動同步雲端存檔。`;
    mail.push({
      id: `gift:${g.id}`,
      source: 'friend-gift',
      rawId: g.id,
      kind: 'gift',
      audience: 'user',
      title: { es: title, en: title, zh: title },
      body: { es: body, en: body, zh: body },
      at: Number(g.at) || Date.now(),
      read: Boolean(g.claimed),
      claimed: Boolean(g.claimed),
      attach: { gear: [g.item] },
    });
  }

  for (const b of bossRewards) {
    if (!b || !b.id) continue;
    const summary = formatRewardSummary(b);
    const title = `世界王討伐獎勵：${b.title}`;
    const body = `全服協力擊破【${b.title}】！\n感謝你的討伐貢獻，以下是你的戰利品：\n${summary}`;
    const balls = [b.festivalBall ?? 0, b.whiteLadyBall ?? 0, b.snakeLordBall ?? 0];
    const attach = {};
    if ((b.kafra ?? 0) > 0) attach.kafra = b.kafra;
    if ((b.dust ?? 0) > 0) attach.dust = b.dust;
    if (balls.some(n => n > 0)) attach.balls = balls;
    mail.push({
      id: `wb:${b.id}`,
      source: 'world-boss',
      rawId: b.id,
      kind: 'loot',
      audience: 'all',
      title: { es: title, en: title, zh: title },
      body: { es: body, en: body, zh: body },
      at: Number(b.at) || Date.now(),
      read: Boolean(b.claimed),
      claimed: Boolean(b.claimed),
      attach: Object.keys(attach).length ? attach : null,
    });
  }

  mail.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  const pending = mail.filter(m => m.attach && !m.claimed).length;
  return { mail, pending };
}

export function mergeMailboxes(...boxes) {
  const mail = [];
  for (const box of boxes) {
    if (Array.isArray(box?.mail)) mail.push(...box.mail);
  }
  mail.sort((a, b) => (b.at ?? 0) - (a.at ?? 0));
  const pending = mail.filter(m => m.attach && !m.claimed).length;
  return { mail, pending };
}

export function buildOnlineMarquee({ gmRewards = [], gifts = [], bossRewards = [], itemName = null } = {}) {
  const items = [];
  for (const r of gmRewards) {
    if (r && r.audience === 'all' && !r.claimed) {
      items.push(`【${r.title}】${formatRewardSummary(r)}`);
    }
  }
  for (const g of gifts) {
    if (g && !g.claimed && g.item) {
      const name = typeof itemName === 'function' ? itemName(g.item) : `裝備 #${g.item.itemId}`;
      items.push(`🎁 好友「${g.senderName || '冒險者'}」送來裝備【${name}】`);
    }
  }
  for (const b of bossRewards) {
    if (b && !b.claimed) {
      items.push(`🐉 世界王「${b.title}」已討伐：${formatRewardSummary(b)}`);
    }
  }
  if (!items.length) return null;
  return {
    count: items.length,
    items,
    text: `📢 全服／信箱獎勵通知：${items.join('　｜　')} — 請至廣場「郵差」信箱區領取！`,
  };
}

async function parsePostgrestError(res) {
  let body = null;
  try { body = await res.json(); } catch {}
  const msg = body?.message || body?.error_description || body?.hint || body?.details || `HTTP ${res.status}`;
  if (res.status === 404 || /Could not find the function|relation .* does not exist/i.test(msg)) {
    return '尚未在 Supabase 執行 Phase 4 資料表 SQL（請至 Supabase SQL Editor 執行 supabase/schema-phase4.sql）。';
  }
  if (/permission denied/i.test(msg)) {
    return '權限不足，請確認已執行完整的 supabase/schema-phase4.sql 並重新登入雲端帳號。';
  }
  if (/duplicate key value violates unique constraint.*player_gifts/i.test(msg)) {
    return '這件裝備已經送出過了，請勿重複寄送。';
  }
  return msg;
}

export function createOnlineClient(config, sessionHooks, fetchImpl = globalThis.fetch.bind(globalThis)) {
  const cloud = createCloudClient(config, fetchImpl);
  const base = config.supabaseUrl;
  const key = config.supabaseAnonKey;

  async function authedSession() {
    const cur = sessionHooks.getSession();
    if (!cur) throw new Error('請先登入「☁️ 雲端帳號」以使用線上功能。');
    const fresh = await cloud.ensureFreshSession(cur);
    if (fresh !== cur) sessionHooks.setSession(fresh);
    return fresh;
  }

  function headersFor(token) {
    return {
      apikey: key,
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }

  async function rpc(fnName, params = {}) {
    const session = await authedSession();
    const res = await fetchImpl(`${base}/rest/v1/rpc/${encodeURIComponent(fnName)}`, {
      method: 'POST',
      headers: headersFor(session.accessToken),
      body: JSON.stringify(params),
    });
    if (!res.ok) throw new Error(await parsePostgrestError(res));
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  async function select(table, query = '') {
    const session = await authedSession();
    const q = query ? `?${query}` : '';
    const res = await fetchImpl(`${base}/rest/v1/${encodeURIComponent(table)}${q}`, {
      method: 'GET',
      headers: headersFor(session.accessToken),
    });
    if (!res.ok) throw new Error(await parsePostgrestError(res));
    return res.json();
  }

  return {
    rpc,
    select,

    // Profile & Leaderboards (4A)
    syncProfile: summary => rpc('upsert_player_profile', {
      p_username: summary.username,
      p_main_char_name: summary.mainCharName,
      p_main_job: summary.mainJob,
      p_main_level: summary.mainLevel,
      p_best_gs: summary.bestGs,
      p_best_tower: summary.bestTower,
      p_best_ng: summary.bestNg,
      p_total_wins: summary.totalWins,
    }),
    heartbeat: () => rpc('heartbeat_presence'),
    fetchLeaderboard: (metric = 'best_tower', limit = 25) => {
      const col = ['best_tower', 'best_gs', 'best_ng', 'total_wins'].includes(metric) ? metric : 'best_tower';
      return select(
        'player_profiles',
        `select=user_id,username,main_char_name,main_job,main_level,best_gs,best_tower,best_ng,total_wins,last_seen_at&order=${col}.desc,best_gs.desc&limit=${limit}`
      );
    },

    // Online GM & Mailbox (4A)
    isGmAdmin: () => rpc('is_gm_admin'),
    issueGmReward: ({ title, audienceType = 'all', targetUsername = '', kafra = 0, dust = 0, festivalBall = 0, whiteLadyBall = 0, snakeLordBall = 0, body = '' }) =>
      rpc('issue_gm_reward', {
        p_title: title,
        p_audience_type: audienceType,
        p_target_username: targetUsername,
        p_kafra: kafra,
        p_dust: dust,
        p_festival_ball: festivalBall,
        p_white_lady_ball: whiteLadyBall,
        p_snake_lord_ball: snakeLordBall,
        p_body: body,
      }),
    listRecentGmRewards: (limit = 25) =>
      select('gm_rewards', `select=id,title,audience_type,kafra,dust,festival_ball,white_lady_ball,snake_lord_ball,created_at&order=created_at.desc&limit=${limit}`),
    fetchMailbox: () => rpc('fetch_online_mailbox'),
    claimGmReward: rewardId => rpc('claim_gm_reward', { p_reward_id: rewardId }),
    markGmRewardsRead: rewardIds => rpc('mark_gm_rewards_read', { p_reward_ids: rewardIds }),
    deleteGmClaim: rewardId => rpc('delete_gm_claim', { p_reward_id: rewardId }),

    // Friends & Gear Gifting (4B)
    listFriends: () => rpc('list_friends'),
    sendFriendRequest: username => rpc('send_friend_request', { p_username: username }),
    respondFriendRequest: (friendshipId, accept) => rpc('respond_friend_request', { p_friendship_id: friendshipId, p_accept: Boolean(accept) }),
    removeFriendship: friendshipId => rpc('remove_friendship', { p_friendship_id: friendshipId }),
    sendGearGift: ({ recipientId, itemUid, itemPayload, message = '' }) =>
      rpc('send_gear_gift', {
        p_recipient_id: recipientId,
        p_item_uid: itemUid,
        p_item_payload: itemPayload,
        p_message: message,
      }),
    claimPlayerGift: giftId => rpc('claim_player_gift', { p_gift_id: giftId }),
    cancelPlayerGift: giftId => rpc('cancel_player_gift', { p_gift_id: giftId }),
    deletePlayerGift: giftId => rpc('delete_player_gift', { p_gift_id: giftId }),
    listSentGifts: async () => {
      const session = await authedSession();
      return select(
        'player_gifts',
        `select=id,recipient_id,recipient_name,item_uid,item_payload,message,created_at,claimed_at,cancelled_at&sender_id=eq.${encodeURIComponent(session.userId)}&cancelled_at=is.null&order=created_at.desc&limit=30`
      );
    },

    // Guilds (4B)
    listGuilds: (limit = 30) =>
      select('guilds', `select=*&order=points.desc,created_at.asc&limit=${limit}`),
    getMyGuildMembership: async (onlyMembership = false) => {
      const session = await authedSession();
      const rows = await select('guild_members', `select=*&user_id=eq.${encodeURIComponent(session.userId)}`);
      if (!rows?.[0]) return null;
      const membership = rows[0];
      if (onlyMembership) return membership;
      const [guildRows, members] = await Promise.all([
        select('guilds', `select=*&id=eq.${encodeURIComponent(membership.guild_id)}`),
        select('guild_members', `select=*&guild_id=eq.${encodeURIComponent(membership.guild_id)}&order=role.asc,contribution.desc`),
      ]);
      const guild = guildRows?.[0] ?? null;
      if (!guild) return null;
      const ids = members.map(m => m.user_id);
      const profiles = ids.length
        ? await select('player_profiles', `select=user_id,username,main_char_name,main_level,best_gs,last_seen_at&user_id=in.(${ids.join(',')})`)
        : [];
      const byId = new Map(profiles.map(p => [p.user_id, p]));
      return {
        guild,
        membership,
        members: members.map(m => ({ ...m, profile: byId.get(m.user_id) ?? null })),
      };
    },
    createGuild: (name, tag = '', notice = '') => rpc('create_guild', { p_name: name, p_tag: tag, p_notice: notice }),
    joinGuild: guildId => rpc('join_guild', { p_guild_id: guildId }),
    leaveGuild: () => rpc('leave_guild'),
    updateGuildNotice: notice => rpc('update_guild_notice', { p_notice: notice }),
    inbox: () => rpc('community_inbox'),
    readMail: id => rpc('community_read', { p_id: id }),
    sendMail: (kind, target, message) => rpc('community_send', { p_kind: kind, p_target: target, p_message: message }),
    guildAction: (action, value) => rpc('community_guild', { p_action: action, p_value: String(value ?? '') }),
    guildCheckin: () => rpc('guild_checkin'),

    // World Boss (4B)
    getWorldBossState: () => rpc('get_world_boss_state'),
    submitWorldBossDamage: ({ bossId, damage, charName = '', charJob = '' }) =>
      rpc('submit_world_boss_damage', {
        p_boss_id: bossId,
        p_damage: damage,
        p_char_name: charName,
        p_char_job: charJob,
      }),
    claimWorldBossReward: bossId => rpc('claim_world_boss_reward', { p_boss_id: bossId }),
    deleteWorldBossClaim: bossId => rpc('delete_world_boss_claim', { p_boss_id: bossId }),

    // Real-Time Chat (4B)
    fetchChatMessages: (channel = 'world', guildId = null, limit = 50) => {
      if (channel === 'guild' && guildId) {
        return select(
          'chat_messages',
          `select=id,channel,guild_id,user_id,username,body,created_at&channel=eq.guild&guild_id=eq.${encodeURIComponent(guildId)}&order=id.desc&limit=${limit}`
        ).then(rows => rows.reverse());
      }
      return select(
        'chat_messages',
        `select=id,channel,guild_id,user_id,username,body,created_at&channel=eq.world&order=id.desc&limit=${limit}`
      ).then(rows => rows.reverse());
    },
    postChatMessage: (channel, body) => rpc('post_chat_message', { p_channel: channel, p_body: body }),
  };
}
