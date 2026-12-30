import { runCloudAccountMutation } from './cloud-sync.mjs';
// Phase 4A + 4B + Friend Gear Gifting UI:
// Chat (World/Guild Realtime + Poll), Friends & Gear Gifting, Guilds, World Boss, Leaderboards, and Online GM Panel.
import { CLOUD_CONFIG } from './cloud-config.mjs';
import { loadCloudSession, resolveCloudConfig, saveCloudSession } from './cloud-sync-core.mjs';
import { QUALITIES, isLocalDeveloper } from './quality-of-life-core.mjs';
import { formatRewardSummary } from './festival-mail-core.mjs';
import { notifyPlazaRewardChange } from './festival-mail.mjs';
import {
  computeProfileSummary,
  createOnlineClient,
  giftableInventory,
  guildLevelInfo,
  prepareGearGift,
  simulateWorldBossAssault,
} from './online-core.mjs';

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function btn(text, onClick, className = 'ro-btn small') {
  const b = el('button', text, className);
  b.type = 'button';
  b.onclick = onClick;
  return b;
}

function fmtShortTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch {
    return '';
  }
}

function fmtDateTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  } catch {
    return '';
  }
}

// Lightweight native WebSocket subscriber for Supabase Realtime (Phoenix v1 JSON protocol, zero deps).
function connectChatRealtime({ supabaseUrl, anonKey, accessToken, onInsert }) {
  try {
    const wsUrl = supabaseUrl.replace(/^https:/i, 'wss:').replace(/^http:/i, 'ws:') +
      `/realtime/v1/websocket?apikey=${encodeURIComponent(anonKey)}&vsn=1.0.0`;
    const ws = new WebSocket(wsUrl);
    let ref = 1;
    let hbTimer = null;
    const send = payload => {
      if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(payload));
    };
    ws.onopen = () => {
      send({
        topic: 'realtime:public:chat_messages',
        event: 'phx_join',
        payload: {
          config: {
            broadcast: { self: false },
            presence: { key: '' },
            postgres_changes: [{ event: 'INSERT', schema: 'public', table: 'chat_messages' }],
          },
          access_token: accessToken,
        },
        ref: String(ref++),
      });
      hbTimer = setInterval(() => {
        send({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(ref++) });
      }, 25000);
    };
    ws.onmessage = event => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.event === 'postgres_changes' && msg.payload?.data?.type === 'INSERT') {
          const rec = msg.payload.data.record;
          if (rec) onInsert(rec);
        }
      } catch {}
    };
    return () => {
      clearInterval(hbTimer);
      try { ws.close(); } catch {}
    };
  } catch {
    return () => {};
  }
}

export function initOnlineSocial(api, modal, notify, cloudSync) {
  const emblems = Array.from('🏰🐉🦁🦅🐺🐯🦊🐲🌙⭐🌸🔥💎👑🍀🐱🐻🐧🌊🌲');
  let cachedGmAdmin = false;
  let cachedGuildLevel = 0;
  let cachedGuildId = null;
  let presenceTimer = null;

  const allowLocalOverride = isLocalDeveloper(location.hostname);

  function getConfig() {
    return resolveCloudConfig(CLOUD_CONFIG, allowLocalOverride ? localStorage : null);
  }

  function getSession() {
    return loadCloudSession(localStorage);
  }

  function getClient() {
    const cfg = getConfig();
    if (!cfg.configured) throw new Error('尚未設定 Supabase 連線。');
    return createOnlineClient(cfg, {
      getSession: () => loadCloudSession(localStorage),
      setSession: next => saveCloudSession(localStorage, next),
    });
  }

  async function syncProfileAndBadges() {
    const session = getSession();
    const cfg = getConfig();
    const onBadge = document.getElementById('lobby-friends-on');
    const reqBadge = document.getElementById('lobby-friends-n');
    const chatToggle = document.getElementById('chat-toggle');

    if (!session || !cfg.configured) {
      cachedGmAdmin = false;
      cachedGuildLevel = 0;
      cachedGuildId = null;
      onBadge?.classList.add('hidden');
      reqBadge?.classList.add('hidden');
      return;
    }

    // Show the draggable floating chat toggle in lobby for logged-in cloud users
    if (chatToggle) {
      chatToggle.classList.remove('hidden');
      chatToggle.classList.remove('touch-only');
    }

    try {
      const client = getClient();
      const summary = computeProfileSummary(
        api.characters?.() ?? [],
        api.account?.() ?? {},
        api.scoreCharacter,
        session.displayName
      );
      await client.syncProfile(summary).catch(() => {});

      const [isAdmin, friendData, guildData, inbox] = await Promise.all([
        client.isGmAdmin().catch(() => false),
        client.listFriends().catch(() => null),
        client.getMyGuildMembership().catch(() => null),
        client.inbox().catch(() => []),
      ]);
      cachedGmAdmin = Boolean(isAdmin);
      cachedGuildId = guildData?.guild?.id ?? null;
      cachedGuildLevel = guildData?.guild ? guildLevelInfo(guildData.guild.points).level : 0;

      if (friendData) {
        const onlineCount = (friendData.friends ?? []).filter(f => f.online).length;
        const incomingCount = (friendData.incoming ?? []).length + inbox.filter(m => !m.mine && !m.seen).length;
        if (onBadge) {
          onBadge.textContent = String(onlineCount);
          onBadge.classList.toggle('hidden', onlineCount <= 0);
        }
        if (reqBadge) {
          reqBadge.textContent = String(incomingCount);
          reqBadge.classList.toggle('hidden', incomingCount <= 0);
        }
      }
    } catch {}
  }

  function startPresenceLoop() {
    clearInterval(presenceTimer);
    presenceTimer = setInterval(() => {
      if (document.hidden || !getSession() || !getConfig().configured) return;
      try {
        void getClient().heartbeat().catch(() => {});
      } catch {}
    }, 90_000);
  }

  function formatGearLabel(item) {
    if (!item) return '未知裝備';
    const base = api.itemName ? api.itemName(item) : `裝備 #${item.itemId}`;
    const q = QUALITIES[item.quality ?? 0] ?? '普通';
    const ref = item.refine > 0 ? `+${item.refine} ` : '';
    const stars = item.stars > 0 ? ` ★${item.stars}` : '';
    return `${ref}${base}${stars}（${q}）`;
  }

  async function trial(){
    const hero=api.character(api.currentCharId());
    if(!hero||api.game()||!api.offline())return notify('請先回到單人廣場。',true);
    try{
      const {openBossTrial}=await import('./boss-trial.mjs');
      if(api.currentCharId()!==hero.id||api.game())return;
      const sessionId=()=>getSession()?.userId,userId=sessionId();
      const client=userId&&getConfig().configured&&!hero.dev?getClient():null;
      openBossTrial({api,modal,hero,client,userId,sessionId,notify:notifyPlazaRewardChange});
    }catch{notify('無法開啟限時討伐，請重新整理後再試。',true)}
  }

  function openSocialHub(initialTab = 'friends') {
    const session = getSession();
    const cfg = getConfig();
    if (!cfg.configured) {
      notify('目前尚未設定 Supabase 連線。', true);
      return;
    }
    if (!session) {
      const { dialog, body, actions } = modal('線上社群與好友系統');
      body.append(
        el('p', '請先登入「☁️ 雲端帳號」，即可使用跨裝置即時聊天、加好友、互送裝備、公會、世界王與全服排行榜！')
      );
      actions.append(btn('前往登入／註冊雲端帳號', () => {
        dialog.close();
        cloudSync?.open('login');
      }, 'ro-btn primary small'));
      return;
    }

    const { dialog, body } = modal(`線上社群中心 · ${session.displayName}`);
    dialog.classList.add('ted-prog-dialog', 'ted-social-dialog');

    let activeTab = initialTab;
    let tabCleanup = null;
    const feedback = el('p', '', 'ted-prog-msg');
    feedback.setAttribute('role', 'status');
    const tabBar = el('div', null, 'ted-prog-tabs');
    const stage = el('div', null, 'ted-social-stage');
    body.append(tabBar, feedback, stage);

    dialog.addEventListener('close', () => {
      tabCleanup?.();
      tabCleanup = null;
    });

    function setMsg(text, isError = false) {
      feedback.textContent = text;
      feedback.className = isError ? 'ted-prog-msg error' : 'ted-prog-msg ok';
    }

    const tabs = [
      { id: 'friends', label: '👥 好友＆送裝' },
      { id: 'mail', label: '✉️ 通信與邀請' },
      { id: 'chat', label: '💬 聊天室' },
      { id: 'party', label: '⚔️ 組隊大廳' },
      { id: 'guild', label: '🏰 公會' },
      { id: 'boss', label: '🐉 世界王' },
      { id: 'rank', label: '🏆 排行榜' },
    ];
    if (cachedGmAdmin) {
      tabs.push({ id: 'gm', label: '🛡️ 線上 GM' });
    }

    function activeHero() {
      // The roster omits shared inventory. Resolve its ID before scoring equipment.
      const selected = api.character?.(api.currentCharId?.());
      if (selected) return selected;
      const first = api.characters?.()?.[0];
      return first && (api.character?.(first.id) || first);
    }

    function renderTabBar() {
      tabBar.replaceChildren(...tabs.map(t => {
        const b = btn(t.label, () => {
          activeTab = t.id;
          setMsg('');
          render();
        });
        b.classList.toggle('active', activeTab === t.id);
        return b;
      }));
    }

    // --------------------------------------------------------
    // Tab 1: Friends & Gear Gifting
    // --------------------------------------------------------
    async function perform(action, message, reload = true) {
      try {
        await action();
        setMsg(message);
        if (reload) await render();
      } catch (err) { setMsg(err.message, true); }
    }

    async function renderMail() {
      const client = getClient();
      stage.replaceChildren(el('p', '讀取通信中…'));
      let mails;
      try { mails = await client.inbox(); }
      catch (err) {
        if (activeTab === 'mail') stage.replaceChildren(el('p', /community_inbox|PGRST202/.test(err.message) ? '通信功能尚未開通，請由管理員更新資料庫。' : err.message));
        return;
      }
      if (activeTab !== 'mail' || !dialog.open) return;
      const compose = el('div', null, 'ted-card-box');
      const text = el('textarea', null, 'ted-input');
      text.maxLength = 500;
      text.placeholder = '寫給管理員（最多 500 字）';
      text.style.cssText = 'width:100%;box-sizing:border-box';
      compose.append(text, btn('寄給管理員', () => {
        if (text.value.trim()) perform(() => client.sendMail('support', null, text.value.trim()), '已寄出。');
      }), btn('重新整理', render));
      stage.replaceChildren(compose);
      const list = el('div');
      stage.append(list);
      function draw(items) {
        list.replaceChildren();
        if (!items.length) list.append(el('p', '目前沒有通信或邀請。'));
        for (const m of items) {
          const card = el('div', null, 'ted-card-box');
          const label = {support:'管理員通信',reply:'管理員回覆',guild:'公會邀請',dark:'黑暗之王',abyss:'深淵湖'}[m.kind];
          const title = m.mine ? '我寄出' : m.kind === 'reply' ? '管理員' : m.username || '玩家';
          card.append(el('b', (m.mine || m.seen ? '' : '● 未讀 · ') + label + ' · ' + title),
            el('div', fmtShortTime(m.sent), 'ted-row-meta'), el('p', m.message));
          card.style.overflowWrap = 'anywhere';
          if (!m.mine && !m.seen) card.append(btn('標為已讀', () => perform(async () => {
            await client.readMail(m.id);
            void syncProfileAndBadges();
          }, '已讀取。')));
          if (m.kind === 'support' && cachedGmAdmin) card.append(btn('回覆', () => {
            const reply = prompt('回覆給 ' + title + '（最多 500 字）')?.trim();
            if (reply) perform(() => client.sendMail('reply', m.sender, reply), '已回覆。');
          }));
          if (m.expires) card.append(el('small', ' 有效至 ' + new Date(m.expires).toLocaleString()));
          if (m.kind === 'guild') card.append(btn('加入公會', () => perform(async () => {
            if (Date.parse(m.expires) <= Date.now()) throw Error('邀請已過期');
            await client.joinGuild(m.guild_id);
            await client.readMail(m.id).catch(() => {});
            activeTab = 'guild';
          }, '已加入公會。')));
          if (['dark','abyss'].includes(m.kind)) card.append(btn('前往編隊', async () => {
            const hero = activeHero();
            if (!hero || (api.game?.() && api.game().state !== 'over')) return setMsg('請先回到廣場並選擇角色。', true);
            if (Date.parse(m.expires) <= Date.now()) return setMsg('邀請已過期。', true);
            try {
              const {openDarkRaid} = await import('./dark-raid.mjs');
              const abyss = m.kind === 'abyss';
              if (document.getElementById('dark-raid')) return;
              void client.readMail(m.id).catch(() => {});
              dialog.close();
              openDarkRaid(hero, api.scoreCharacter(hero), api.raidPortraits(abyss), abyss ? 1 : null, m.message);
            } catch (err) { notify(err.message, true); }
          }));
          list.append(card);
        }
      }
      draw(mails);
      const timer = setInterval(async () => {
        if (!dialog.open || !list.isConnected) return clearInterval(timer);
        if (document.hidden || list.contains(document.activeElement)) return;
        const next = await client.inbox().catch(() => null);
        if (next && JSON.stringify(next) !== JSON.stringify(mails)) draw(mails = next);
      }, 10000);
      tabCleanup = () => clearInterval(timer);
    }

    async function renderFriendsTab() {
      stage.replaceChildren(el('p', '讀取好友與贈禮紀錄中…', 'ted-muted'));
      const client = getClient();
      const [data, sentGifts, membership] = await Promise.all([
        client.listFriends(),
        client.listSentGifts().catch(() => []),
        client.getMyGuildMembership(true).catch(() => null),
      ]);
      if (activeTab !== 'friends') return;
      stage.replaceChildren();

      // Add friend form
      const addBox = el('form', null, 'ted-card-box ted-inline-form');
      const nameInput = el('input', null, 'ted-input');
      nameInput.placeholder = '輸入朋友的雲端帳號名稱（例：tedlin1114）';
      nameInput.maxLength = 32;
      const addBtn = el('button', '送出好友邀請', 'ro-btn primary small');
      addBtn.type = 'submit';
      addBox.append(nameInput, addBtn);
      addBox.onsubmit = async e => {
        e.preventDefault();
        const target = nameInput.value.trim();
        if (!target) return;
        addBtn.disabled = true;
        try {
          const res = await client.sendFriendRequest(target);
          nameInput.value = '';
          setMsg(res?.status === 'accepted' ? `已與「${res.username}」成為好友！` : `已送出好友邀請給「${res?.username || target}」。`);
          void syncProfileAndBadges();
          render();
        } catch (err) {
          setMsg(err.message, true);
        } finally {
          addBtn.disabled = false;
        }
      };
      stage.append(addBox);

      // Incoming requests
      const incoming = data?.incoming ?? [];
      if (incoming.length) {
        const box = el('div', null, 'ted-card-box highlight');
        box.append(el('div', `待確認的好友邀請（${incoming.length}）`, 'ted-box-title'));
        for (const req of incoming) {
          const row = el('div', null, 'ted-social-row');
          row.append(
            el('div', `${req.username}${req.mainCharName ? ` · ${req.mainCharName} Lv.${req.mainLevel}` : ''}`, 'ted-social-main'),
            btn('接受', async () => {
              try {
                await client.respondFriendRequest(req.friendshipId, true);
                setMsg(`已接受「${req.username}」的好友邀請！`);
                void syncProfileAndBadges();
                render();
              } catch (err) { setMsg(err.message, true); }
            }, 'ro-btn primary small'),
            btn('拒絕', async () => {
              try {
                await client.respondFriendRequest(req.friendshipId, false);
                setMsg('已拒絕邀請。');
                void syncProfileAndBadges();
                render();
              } catch (err) { setMsg(err.message, true); }
            })
          );
          box.append(row);
        }
        stage.append(box);
      }

      // Accepted friends list
      const friends = data?.friends ?? [];
      const listBox = el('div', null, 'ted-card-box');
      listBox.append(el('div', `我的好友（${friends.length}）`, 'ted-box-title'));
      if (!friends.length) {
        listBox.append(el('p', '還沒有好友。請朋友先登入「☁️ 雲端帳號」，再輸入對方帳號名稱加好友，就能互相贈送裝備！', 'ted-muted'));
      } else {
        for (const f of friends) {
          const row = el('div', null, 'ted-social-row');
          const info = el('div', null, 'ted-social-main');
          info.append(
            el('div', `${f.online ? '🟢' : '⚪'} ${f.username}${f.mainCharName ? `（${f.mainCharName} Lv.${f.mainLevel}）` : ''}`, 'ted-social-name'),
            el('div', `戰力 ${f.bestGs ?? 0} · 試煉塔 ${f.bestTower ?? 0} 層 · NG+${f.bestNg ?? 1}`, 'ted-row-meta')
          );
          const act = el('div', null, 'ted-social-acts');
          act.append(
            ...(membership && 'recruiter' in membership && (membership.role === 'leader' || membership.recruiter)
              ? [btn('邀入公會', () => perform(() => client.sendMail('guild', f.userId, ''), '已送出三天有效的公會邀請。', false))] : []),
            btn('🎁 送裝備', () => openGiftPicker(f), 'ro-btn primary small'),
            btn('移除', async () => {
              if (!confirm(`確定要移除好友「${f.username}」嗎？`)) return;
              try {
                await client.removeFriendship(f.friendshipId);
                setMsg(`已移除好友「${f.username}」。`);
                void syncProfileAndBadges();
                render();
              } catch (err) { setMsg(err.message, true); }
            })
          );
          row.append(info, act);
          listBox.append(row);
        }
      }
      stage.append(listBox);

      // Outgoing pending requests
      const outgoing = data?.outgoing ?? [];
      if (outgoing.length) {
        const outBox = el('div', null, 'ted-card-box');
        outBox.append(el('div', `已送出的邀請（${outgoing.length}）`, 'ted-box-title'));
        for (const req of outgoing) {
          const row = el('div', null, 'ted-social-row');
          row.append(
            el('div', `等待「${req.username}」確認`, 'ted-social-main'),
            btn('取消邀請', async () => {
              try {
                await client.removeFriendship(req.friendshipId);
                setMsg('已取消好友邀請。');
                render();
              } catch (err) { setMsg(err.message, true); }
            })
          );
          outBox.append(row);
        }
        stage.append(outBox);
      }

      // Sent gifts log (with cancel option if unclaimed)
      if (sentGifts.length) {
        const gBox = el('div', null, 'ted-card-box');
        gBox.append(el('div', '最近送出的裝備贈禮', 'ted-box-title'));
        for (const g of sentGifts.slice(0, 10)) {
          const row = el('div', null, 'ted-social-row');
          const statusLabel = g.claimed_at ? '✅ 對方已領取' : '⏳ 待對方至郵差信箱領取';
          const info = el('div', null, 'ted-social-main');
          info.append(
            el('div', `給「${g.recipient_name}」：${formatGearLabel(g.item_payload)}`, 'ted-social-name'),
            el('div', `${statusLabel} · ${fmtDateTime(g.created_at)}`, 'ted-row-meta')
          );
          row.append(info);
          if (!g.claimed_at) {
            row.append(btn('收回裝備', async () => {
              try {
                await runCloudAccountMutation(() => client.cancelPlayerGift(g.id));
                setMsg(`已收回送給「${g.recipient_name}」的裝備並放回背包。`);
                render();
              } catch (err) { setMsg(err.message, true); }
            }));
          }
          gBox.append(row);
        }
        stage.append(gBox);
      }
    }

    function openGiftPicker(friend) {
      if (api.game && api.game() && api.game().state !== 'over') {
        setMsg('請先結束戰鬥再贈送裝備。', true);
        return;
      }
      const account = api.account();
      const candidates = giftableInventory(account, api.equippedIds());
      const { dialog: gDialog, body: gBody } = modal(`🎁 送裝備給好友「${friend.username}」`);
      gDialog.classList.add('ted-prog-dialog');
      const gMsg = el('p', '', 'ted-prog-msg');
      gBody.append(
        gMsg,
        el('p', '只能贈送「未穿在任何角色身上」且「未上鎖」的裝備。送出後會從你的背包移出，並寄送到好友的「郵差信箱」；好友領取前你都可以隨時收回。', 'ted-muted')
      );
      if (!candidates.length) {
        gBody.append(el('p', '目前背包沒有可贈送的裝備（穿著中或已上鎖的裝備不會列出）。'));
        return;
      }

      const noteInput = el('input', null, 'ted-input ted-full');
      noteInput.placeholder = '給好友的留言（選填，最多 80 字）';
      noteInput.maxLength = 80;
      gBody.append(el('div', '附註留言：', 'ted-row-meta'), noteInput);

      const list = el('div', null, 'ted-gift-list');
      const sorted = candidates.slice().sort((a, b) => (b.quality ?? 0) - (a.quality ?? 0) || (b.refine ?? 0) - (a.refine ?? 0));
      for (const item of sorted) {
        const row = el('div', null, 'ted-social-row');
        const info = el('div', null, 'ted-social-main');
        const affixes = api.formatAffixes && item.affixes?.length ? api.formatAffixes(item.affixes, item).join(' · ') : '';
        info.append(
          el('div', formatGearLabel(item), 'ted-social-name'),
          el('div', affixes || '無額外詞條', 'ted-row-meta')
        );
        const sendBtn = btn('確認送出', async () => {
          sendBtn.disabled = true;
          try {
            const latestAccount = api.account();
            const { payload } = prepareGearGift(latestAccount, api.equippedIds(), item.uid);
            const client = getClient();
            await runCloudAccountMutation(() => client.sendGearGift({
              recipientId: friend.userId,
              itemUid: item.uid,
              itemPayload: payload,
              message: noteInput.value.trim(),
            }));
            gDialog.close();
            notify(`已將「${formatGearLabel(item)}」寄送給好友 ${friend.username} 的郵差信箱！`, true);
            setMsg(`已送出「${formatGearLabel(item)}」給 ${friend.username}！`);
            render();
          } catch (err) {
            gMsg.textContent = err.message;
            gMsg.className = 'ted-prog-msg error';
            sendBtn.disabled = false;
          }
        }, 'ro-btn primary small');
        row.append(info, sendBtn);
        list.append(row);
      }
      gBody.append(list);
    }

    // --------------------------------------------------------
    // Tab 2: Real-Time World & Guild Chat
    // --------------------------------------------------------
    async function renderChatTab() {
      let channel = 'world';
      const seenIds = new Set();
      let messages = [];

      stage.replaceChildren();
      const chBar = el('div', null, 'ted-prog-tabs');
      const bWorld = btn('🌏 世界頻道', () => switchChannel('world'));
      const bGuild = btn('🏰 公會頻道', () => switchChannel('guild'));
      chBar.append(bWorld, bGuild);

      const logBox = el('div', null, 'ted-chat-log');
      const form = el('form', null, 'ted-inline-form');
      const input = el('input', null, 'ted-input');
      input.placeholder = '輸入訊息（最多 200 字）…';
      input.maxLength = 200;
      const sendBtn = el('button', '發送', 'ro-btn primary small');
      sendBtn.type = 'submit';
      form.append(input, sendBtn);
      stage.append(chBar, logBox, form);

      const client = getClient();

      function paintMessages() {
        logBox.replaceChildren();
        if (!messages.length) {
          logBox.append(el('p', channel === 'guild' ? '公會頻道目前還沒有訊息，來打個招呼吧！' : '世界頻道目前還沒有訊息，來打個招呼吧！', 'ted-muted'));
          return;
        }
        for (const m of messages) {
          const line = el('div', null, m.user_id === session.userId ? 'ted-chat-item mine' : 'ted-chat-item');
          const head = el('span', `[${fmtShortTime(m.created_at)}] ${m.username}：`, 'ted-chat-author');
          const text = el('span', m.body, 'ted-chat-body');
          line.append(head, text);
          logBox.append(line);
        }
        logBox.scrollTop = logBox.scrollHeight;
      }

      let historyRequest = 0;
      async function loadHistory() {
        const request = ++historyRequest;
        const requestedChannel = channel;
        bWorld.classList.toggle('active', channel === 'world');
        bGuild.classList.toggle('active', channel === 'guild');
        if (channel === 'guild' && !cachedGuildId) {
          const g = await client.getMyGuildMembership().catch(() => null);
          cachedGuildId = g?.guild?.id ?? null;
        }
        if (request !== historyRequest || activeTab !== 'chat') return;
        if (channel === 'guild' && !cachedGuildId) {
          messages = [];
          logBox.replaceChildren(el('p', '請先在「🏰 公會」分頁建立或加入公會，才能使用公會頻道。', 'ted-muted'));
          return;
        }
        const rows = await client.fetchChatMessages(requestedChannel, cachedGuildId, 50);
        if (request !== historyRequest || activeTab !== 'chat') return;
        seenIds.clear();
        messages = [];
        for (const r of rows) {
          seenIds.add(r.id);
          messages.push(r);
        }
        paintMessages();
      }

      async function switchChannel(next) {
        channel = next;
        setMsg('');
        try {
          await loadHistory();
        } catch (err) {
          setMsg(err.message, true);
        }
      }

      form.onsubmit = async e => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        sendBtn.disabled = true;
        try {
          const postedChannel = channel;
          const posted = await client.postChatMessage(postedChannel, text);
          input.value = '';
          if (posted && postedChannel === channel && !seenIds.has(posted.id)) {
            seenIds.add(posted.id);
            messages.push(posted);
            paintMessages();
          }
        } catch (err) {
          setMsg(err.message, true);
        } finally {
          sendBtn.disabled = false;
          input.focus();
        }
      };

      await loadHistory();
      if (activeTab !== 'chat' || !dialog.open) return;

      // Realtime WebSocket + 4s gentle fallback poll while chat tab is open
      const cfg = getConfig();
      const disconnectWs = connectChatRealtime({
        supabaseUrl: cfg.supabaseUrl,
        anonKey: cfg.supabaseAnonKey,
        accessToken: session.accessToken,
        onInsert: rec => {
          if (rec.channel !== channel) return;
          if (channel === 'guild' && rec.guild_id !== cachedGuildId) return;
          if (seenIds.has(rec.id)) return;
          seenIds.add(rec.id);
          messages.push(rec);
          if (messages.length > 80) messages.shift();
          paintMessages();
        },
      });
      const pollTimer = setInterval(() => {
        if (activeTab === 'chat' && !document.hidden) {
          void loadHistory().catch(() => {});
        }
      }, 4500);
      tabCleanup = () => {
        disconnectWs();
        clearInterval(pollTimer);
      };
    }

    // --------------------------------------------------------
    // Tab 3: Guilds
    // --------------------------------------------------------
    async function expeditionBoard(container, guildTab) {
      const client = getClient();
      const board = el('div', null, 'ted-card-box');
      container.append(board);
      async function update(action = 'view') {
        try {
          const stats = await client.rpc('expedition_board', {p_action:action});
          if (!board.isConnected) return;
          if (action !== 'view') {
            setMsg(action === 'quest' ? '已領取 3 枚討伐代幣。' : '已兌換，請到郵差信箱領取。');
            notifyPlazaRewardChange();
          }
          board.replaceChildren();
          const number = n => Number(n).toLocaleString('zh-TW');
          const meter = el('progress');
          meter.max = guildTab ? 150000 : 120000;
          meter.value = guildTab ? stats.guild : stats.personal;
          meter.style.width = '100%';
          function purchase(label, key, disabled) {
            const button = btn(label, async () => {
              if (key !== 'quest' && !confirm('花費 3 枚代幣兌換？每天限購一項。')) return;
              board.querySelectorAll('button').forEach(b => b.disabled = true);
              await update(key);
            });
            button.disabled = disabled;
            board.append(button);
          }
          if (guildTab) {
            board.append(el('div','公會共同討伐 · 今日任務','ted-box-title'),
              el('p', '一般世界王出擊，全會今日合計 '+number(stats.guild)+' / 150,000 傷害。'),meter,
              el('p','個人貢獻 '+number(stats.mine)+' · 討伐代幣 '+stats.coins+' 枚。每次出擊 +1，達標後參戰會員可再領 3 枚。'));
            board.append(btn('前往世界王',()=>{activeTab='boss';render()}));
            purchase(stats.quest?'已領取':'領取 3 枚代幣','quest',stats.quest || !stats.mine || stats.guild < 150000);
            board.append(el('p','公會商店 · 每項 3 枚，每天限購一項'+(stats.bought?'（今日已兌換）':'')));
            purchase('節慶扭蛋 ×1','ball',stats.bought || stats.coins<3);
            purchase('卡塵 ×30','dust',stats.bought || stats.coins<3);
          } else {
            board.append(el('div','今日累積傷害 · '+number(stats.personal),'ted-box-title'),meter,
              el('p','一般世界王累計，達標自動寄至郵差信箱。'));
            for(const n of [20000,60000,120000]) {
              board.append(el('div',(stats.personal>=n?'✓ 達標 ':'○ ')+number(n)+' 傷害 · 卡普拉 ×'+n/400));
            }
          }
          board.append(el('p',(guildTab?'公會貢獻榜':'全服今日傷害榜 · 前 20 名')+'（台灣時間每日重置）'));
          const ranking = (guildTab?stats.members:stats.ranking) || [];
          if(!ranking.length) board.append(el('small','尚無出擊紀錄。'));
          ranking.forEach((entry,i)=>board.append(el('div','#'+(i+1)+' '+entry.name+' · '+number(entry.total))));
          board.append(btn('刷新貢獻榜',()=>update()));
        } catch(err) {
          board.replaceChildren(el('p',/expedition_board|PGRST202/.test(err.message)?'討伐任務尚未開通，原有世界王仍可挑戰。':err.message,'ted-row-meta'),btn('重試',()=>update()));
        }
      }
      await update();
    }

    async function renderGuildTab() {
      stage.replaceChildren(el('p', '讀取公會資訊中…', 'ted-muted'));
      const client = getClient();
      const myGuild = await client.getMyGuildMembership();
      if (activeTab !== 'guild') return;
      stage.replaceChildren();

      if (myGuild) {
        const { guild, membership, members } = myGuild;
        cachedGuildId = guild.id;
        const lvInfo = guildLevelInfo(guild.points);
        cachedGuildLevel = lvInfo.level;

        const header = el('div', null, 'ted-card-box highlight');
        header.append(
          el('div', `${emblems[guild.emblem] ?? ""} ${guild.tag ? `[${guild.tag}] ` : ''}${guild.name}`, 'ted-box-title'),
          el('p', `公會等級：${lvInfo.label}（公會點數 ${lvInfo.points}${lvInfo.nextPoints ? `／${lvInfo.nextPoints}` : ' · 已滿級'}）`, 'ted-row-meta'),
          el('p', guild.notice ? `公會公告：${guild.notice}` : '尚無公會公告。')
        );

        const acts = el('div', null, 'ted-prog-tabs');
        acts.append(
          btn(`✅ 每日公會簽到（+10 點 / +${50 + (guild.supplies || 0)*10} 卡普拉）`, async () => {
            try {
              const res = await runCloudAccountMutation(() => client.guildCheckin());
              setMsg(`簽到成功！獲得 ${res?.kafraBonus ?? 50} 卡普拉點數，公會點數提升至 ${res?.points}！`);
              render();
            } catch (err) { setMsg(err.message, true); }
          }, 'ro-btn primary small')
        );

        if (membership.role === 'leader') {
          acts.append(btn('修改公告', async () => {
            const next = prompt('輸入新的公會公告（最多 200 字）：', guild.notice ?? '');
            if (next === null) return;
            try {
              await client.updateGuildNotice(next);
              setMsg('公會公告已更新。');
              render();
            } catch (err) { setMsg(err.message, true); }
          }));
        }

        acts.append(btn('退出公會', async () => {
          if (!confirm(`確定要退出公會「${guild.name}」嗎？`)) return;
          try {
            await client.leaveGuild();
            cachedGuildId = null;
            cachedGuildLevel = 0;
            setMsg('已退出公會。');
            render();
          } catch (err) { setMsg(err.message, true); }
        }));

        const change = (action, value) => perform(() => client.guildAction(action, value), '公會已更新。');
        if ('battle' in guild) {
          const points = Math.max(0, lvInfo.level - 2 - guild.battle - guild.supplies);
          header.append(el('p', `研發剩餘 ${points} 點 · Lv.3 起每級 1 點，每項上限 2 級`),
            el('p', `社群世界王傷害 +${guild.battle * 5}% · 簽到額外 +${guild.supplies * 10} 卡普拉`));
          if (membership.role === 'leader') {
            const select = el('select');
            select.setAttribute('aria-label', '公會徽章');
            emblems.forEach((icon, i) => select.add(new Option(icon, i)));
            select.value = guild.emblem;
            acts.append(select, btn('更新會徽', () => change('emblem', select.value)), btn('改名', () => {
              const name = prompt('新公會名稱（2–20 字，五天內無法再次改名）')?.trim();
              if (name && name !== guild.name) change('rename', name);
            }));
            for (const [key, label] of [['battle','世界王 +5%'], ['supplies','簽到 +10']]) {
              if (points && guild[key] < 2) acts.append(btn(label, () => {
                if (confirm('消耗 1 點研發「' + label + '」？無法重置。')) change(key);
              }));
            }
          }
        }
        header.append(acts);
        stage.append(header);
        const campaign = el('div', '讀取公會週任務中…', 'ted-card-box ted-campaign');
        stage.append(campaign);
        void import('./campaign.mjs').then(m => {
          if (campaign.isConnected) void m.guildCampaign(campaign, client, () => {
            setMsg('已為全會領取公會點數。');
            return render();
          });
        });
        void expeditionBoard(stage, true);

        const mBox = el('div', null, 'ted-card-box');
        mBox.append(el('div', `公會成員（${members.length} / 30）`, 'ted-box-title'));
        for (const m of members) {
          const p = m.profile;
          const online = p?.last_seen_at && (Date.now() - new Date(p.last_seen_at).getTime() < 180_000);
          const row = el('div', null, 'ted-social-row');
          row.append(
            el('div', `${online ? '🟢' : '⚪'} ${m.role === 'leader' ? '👑 ' : ''}${p?.username ?? '成員'}${p?.main_char_name ? `（${p.main_char_name} Lv.${p.main_level}）` : ''}`, 'ted-social-main'),
            el('span', `貢獻 ${m.contribution ?? 0} · 戰力 ${p?.best_gs ?? 0}`, 'ted-row-meta')
          );
          if (m.recruiter) row.append(el('span', '招募員'));
          if ('recruiter' in m && membership.role === 'leader' && m.role === 'member')
            row.append(btn(m.recruiter ? '解除招募' : '任命招募員', () => change('recruiter', m.user_id)));
          mBox.append(row);
        }
        stage.append(mBox);
        return;
      }

      // Not in a guild: Create + Join list
      const createForm = el('form', null, 'ted-card-box');
      createForm.append(el('div', '建立新公會', 'ted-box-title'));
      const gName = el('input', null, 'ted-input ted-full');
      gName.placeholder = '公會名稱（2～20 字）';
      gName.maxLength = 20;
      const gTag = el('input', null, 'ted-input ted-full');
      gTag.placeholder = '簡稱標籤（選填，最多 6 字，例：ROTW）';
      gTag.maxLength = 6;
      const gNotice = el('input', null, 'ted-input ted-full');
      gNotice.placeholder = '公會公告（選填）';
      gNotice.maxLength = 200;
      const createBtn = el('button', '建立公會', 'ro-btn primary small');
      createBtn.type = 'submit';
      createForm.append(gName, gTag, gNotice, el('div', null, 'ted-actions'));
      createForm.lastChild.append(createBtn);
      createForm.onsubmit = async e => {
        e.preventDefault();
        createBtn.disabled = true;
        try {
          await client.createGuild(gName.value.trim(), gTag.value.trim(), gNotice.value.trim());
          setMsg('公會建立成功！');
          render();
        } catch (err) {
          setMsg(err.message, true);
        } finally {
          createBtn.disabled = false;
        }
      };
      stage.append(createForm);

      const allGuilds = await client.listGuilds(30);
      const joinBox = el('div', null, 'ted-card-box');
      joinBox.append(el('div', `現有公會列表（${allGuilds.length}）`, 'ted-box-title'));
      if (!allGuilds.length) {
        joinBox.append(el('p', '目前還沒有任何公會，快建立全服第一個公會吧！', 'ted-muted'));
      } else {
        const search = el('input', null, 'ted-input');
        search.placeholder = '搜尋公會名稱或標籤';
        search.oninput = () => joinBox.querySelectorAll('.ted-social-row').forEach(row => {
          row.style.display = row.textContent.toLowerCase().includes(search.value.trim().toLowerCase()) ? '' : 'none';
        });
        joinBox.append(search);
        for (const g of allGuilds) {
          const lv = guildLevelInfo(g.points);
          const row = el('div', null, 'ted-social-row');
          const info = el('div', null, 'ted-social-main');
          info.append(
            el('div', `${emblems[g.emblem] ?? ""} ${g.tag ? `[${g.tag}] ` : ''}${g.name} · Lv.${lv.level}`, 'ted-social-name'),
            el('div', `${g.notice || '歡迎加入！'}（點數 ${g.points}）`, 'ted-row-meta')
          );
          row.append(info, btn('加入', async () => {
            try {
              await client.joinGuild(g.id);
              setMsg(`已加入公會「${g.name}」！`);
              render();
            } catch (err) { setMsg(err.message, true); }
          }, 'ro-btn primary small'));
          joinBox.append(row);
        }
      }
      stage.append(joinBox);
    }

    // --------------------------------------------------------
    // Public co-op rooms
    // --------------------------------------------------------
    async function renderPartyTab() {
      stage.replaceChildren();
      const {partyBrowser} = await import('./party.mjs');
      if (activeTab !== 'party') return;
      partyBrowser(stage, getClient(), async (difficulty, code, join) => {
        const hero = activeHero();
        if (!hero || (api.game?.() && api.game().state !== 'over')) return setMsg('請先回到廣場並選擇角色。', true);
        try {
          const {openDarkRaid} = await import('./dark-raid.mjs');
          if (!dialog.open || activeTab !== 'party' || document.getElementById('dark-raid')) return;
          const abyss = difficulty >= 0;
          const portrait = api.raidPortraits(abyss);
          const gear = api.scoreCharacter(hero);
          dialog.close();
          openDarkRaid(hero, gear, portrait, abyss ? difficulty : null, code, join);
        } catch (err) { notify(err.message, true); }
      });
    }

    async function renderWorldBossTab() {
      stage.replaceChildren(el('p', '讀取全服世界王狀態中…', 'ted-muted'));
      const client = getClient();
      const [state, current] = await Promise.all([client.getWorldBossState(), client.getMyGuildMembership().catch(() => null)]);
      if (activeTab !== 'boss') return;
      stage.replaceChildren();

      const rally = el('div', '讀取限時討伐中…', 'ted-card-box ted-campaign');
      stage.append(rally);
      void import('./campaign.mjs').then(m => {
        if (rally.isConnected && dialog.open) tabCleanup = m.worldRally(rally, client, notifyPlazaRewardChange);
      });
      const boss = state?.boss;
      if (!boss) {
        stage.append(el('p', '目前沒有活動中的世界王。', 'ted-muted'));
        return;
      }

      const pct = boss.max_hp > 0 ? Math.max(0, Math.min(100, (boss.current_hp / boss.max_hp) * 100)) : 0;
      const rewardPreview = formatRewardSummary({
        festivalBall: boss.reward_festival_ball,
        whiteLadyBall: boss.reward_white_lady_ball,
        snakeLordBall: boss.reward_snake_lord_ball,
        kafra: boss.reward_kafra,
        dust: boss.reward_dust,
      });

      const bossCard = el('div', null, 'ted-card-box highlight');
      bossCard.append(
        el('div', `🐉 ${boss.title}`, 'ted-box-title'),
        el('div', `全服剩餘血量：${Number(boss.current_hp).toLocaleString('zh-TW')} / ${Number(boss.max_hp).toLocaleString('zh-TW')}（${pct.toFixed(1)}%）`, 'ted-row-meta')
      );
      const hpBar = el('div', null, 'ted-boss-bar');
      const hpFill = el('div', null, 'ted-boss-fill');
      hpFill.style.width = `${pct}%`;
      hpBar.append(hpFill);
      bossCard.append(
        hpBar,
        el('p', `討伐成功全服參與者獎勵：${rewardPreview}（擊破後送至郵差信箱）`, 'ted-row-meta'),
        el('p', `今日已挑戰：${state.attemptsUsed ?? 0} / ${state.maxAttempts ?? 3} 次`, 'ted-row-meta')
      );

      const curChar = activeHero();
      const remain = Math.max(0, (state.maxAttempts ?? 3) - (state.attemptsUsed ?? 0));

      const fightBtn = btn(
        remain > 0 ? `⚔️ 派出「${curChar?.name ?? '角色'}」出擊（剩 ${remain} 次）` : '今日挑戰次數已用完',
        async () => {
          if (!curChar) { setMsg('請先建立一位角色再挑戰世界王。', true); return; }
          fightBtn.disabled = true;
          try {
            const acc = api.account?.() ?? {};
            const sim = simulateWorldBossAssault(curChar, api.scoreCharacter, {
              ngCycle: acc.ngUnlocked ?? 1,
              guildLevel: current ? guildLevelInfo(current.guild.points).level : 0,
              battle: current?.guild.battle ?? 0,
            });
            const res = await client.submitWorldBossDamage({
              bossId: boss.id,
              damage: sim.damage,
              charName: curChar.name,
              charJob: curChar.job,
            });
            notifyPlazaRewardChange();
            const critText = sim.crit ? '（觸發致命爆發！）' : '';
            if (res?.defeated) {
              setMsg(`🎉 最後一擊！對 ${boss.title} 造成 ${sim.damage.toLocaleString('zh-TW')} 傷害${critText}，世界王已被全服擊破！請至郵差信箱領取討伐獎勵！`);
              notifyPlazaRewardChange();
            } else {
              setMsg(`⚔️ 出擊完成！造成 ${sim.damage.toLocaleString('zh-TW')} 傷害${critText}（普攻 ${sim.basicDamage.toLocaleString('zh-TW')}＋技能 ${sim.skillDamage.toLocaleString('zh-TW')}）。`);
            }
            render();
          } catch (err) {
            setMsg(err.message, true);
            fightBtn.disabled = false;
          }
        },
        'ro-btn primary'
      );
      fightBtn.disabled = remain <= 0 || !curChar;
      bossCard.append(el('div', null, 'ted-actions'));
      bossCard.lastChild.append(btn('限時世界王',()=>{dialog.close();void trial()}),fightBtn);
      stage.append(bossCard);
      void expeditionBoard(stage, false);

      // Unclaimed defeated boss rewards shortcut
      const unclaimedBoss = (state.defeatedRewards ?? []).filter(b => !b.claimed);
      if (unclaimedBoss.length) {
        const uBox = el('div', null, 'ted-card-box');
        uBox.append(el('div', `🎁 有 ${unclaimedBoss.length} 份世界王討伐獎勵尚未領取！`, 'ted-box-title'));
        uBox.append(btn('前往郵差信箱領取 ✉', () => {
          dialog.close();
          api.openMailbox?.();
        }, 'ro-btn primary small'));
        stage.append(uBox);
      }

      // Contribution ranking
      const rankBox = el('div', null, 'ted-card-box');
      rankBox.append(el('div', '本期世界王傷害貢獻榜', 'ted-box-title'));
      const ranking = state.ranking ?? [];
      if (!ranking.length) {
        rankBox.append(el('p', '還沒有人出擊，搶先成為第一個挑戰者吧！', 'ted-muted'));
      } else {
        ranking.forEach((r, idx) => {
          const row = el('div', null, 'ted-social-row');
          row.append(
            el('div', `#${idx + 1} ${r.username}`, 'ted-social-main'),
            el('span', `${Number(r.damage).toLocaleString('zh-TW')} 傷害（${r.hits} 次）`, 'ted-row-meta')
          );
          rankBox.append(row);
        });
      }
      stage.append(rankBox);
    }

    // --------------------------------------------------------
    // Tab 5: Leaderboards (4A)
    // --------------------------------------------------------
    async function renderLeaderboardTab() {
      let metric = 'best_tower';
      stage.replaceChildren();
      const subBar = el('div', null, 'ted-prog-tabs');
      const listWrap = el('div', null, 'ted-card-box');
      stage.append(subBar, listWrap);

      const metrics = [
        { id: 'best_tower', label: '🗼 試煉塔' },
        { id: 'best_gs', label: '⚔️ 戰力' },
        { id: 'best_ng', label: '🔥 多周目' },
        { id: 'total_wins', label: '🏅 總勝場' },
      ];

      async function loadBoard() {
        subBar.replaceChildren(...metrics.map(m => {
          const b = btn(m.label, () => { metric = m.id; void loadBoard(); });
          b.classList.toggle('active', metric === m.id);
          return b;
        }));
        listWrap.replaceChildren(el('p', '讀取排行榜中…', 'ted-muted'));
        try {
          const rows = await getClient().fetchLeaderboard(metric, 25);
          listWrap.replaceChildren();
          if (!rows?.length) {
            listWrap.append(el('p', '尚無排行資料。', 'ted-muted'));
            return;
          }
          rows.forEach((p, idx) => {
            const val = metric === 'best_tower' ? `第 ${p.best_tower} 層`
              : metric === 'best_gs' ? `戰力 ${p.best_gs}`
              : metric === 'best_ng' ? `NG+ 周目 ${p.best_ng}`
              : `${p.total_wins} 勝`;
            const row = el('div', null, p.user_id === session.userId ? 'ted-social-row mine' : 'ted-social-row');
            const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
            row.append(
              el('div', `${medal} ${p.username}${p.main_char_name ? `（${p.main_char_name} Lv.${p.main_level}）` : ''}`, 'ted-social-main'),
              el('strong', val)
            );
            listWrap.append(row);
          });
        } catch (err) {
          listWrap.replaceChildren(el('p', err.message, 'ted-prog-msg error'));
        }
      }
      await loadBoard();
    }

    // --------------------------------------------------------
    // Tab 6: Online GM Panel (4A — Only visible to gm_admins!)
    // --------------------------------------------------------
    async function renderOnlineGmTab() {
      stage.replaceChildren(el('p', '讀取線上 GM 權限中…', 'ted-muted'));
      const client = getClient();
      const [isAdmin, history] = await Promise.all([
        client.isGmAdmin(),
        client.listRecentGmRewards(20).catch(() => []),
      ]);
      if (activeTab !== 'gm') return;
      stage.replaceChildren();
      if (!isAdmin) {
        stage.append(el('p', '此帳號沒有線上 GM 管理權限。', 'ted-prog-msg error'));
        return;
      }

      const form = el('form', null, 'ted-card-box');
      form.append(
        el('div', '🛡️ 正式線上發放獎勵（直達全服郵差信箱＋廣場跑馬燈）', 'ted-box-title'),
        el('p', '全服發放後，所有登入雲端帳號的玩家進入廣場即會顯示跑馬燈提醒，並可在郵差信箱領取節慶扭蛋與點數。', 'ted-muted')
      );

      const audience = el('select', null, 'ted-input ted-full');
      audience.add(new Option('全服發放（廣場跑馬燈＋郵差信箱）', 'all'));
      audience.add(new Option('指定單一玩家帳號（郵差信箱）', 'user'));

      const targetWrap = el('div');
      targetWrap.hidden = true;
      const targetUser = el('input', null, 'ted-input ted-full');
      targetUser.placeholder = '輸入玩家帳號名稱（例：friend01）';
      targetWrap.append(el('div', '目標玩家帳號：', 'ted-row-meta'), targetUser);
      audience.onchange = () => { targetWrap.hidden = audience.value !== 'user'; };

      const titleInp = el('input', null, 'ted-input ted-full');
      titleInp.value = '全服節慶賀禮';
      titleInp.maxLength = 60;
      const bodyInp = el('input', null, 'ted-input ted-full');
      bodyInp.placeholder = '補充說明／公告內容（選填）';
      bodyInp.maxLength = 300;

      const numField = (labelText, def = 0) => {
        const wrap = el('div');
        const inp = el('input', null, 'ted-input ted-full');
        inp.type = 'number';
        inp.min = '0';
        inp.max = '1000000';
        inp.step = '1';
        inp.value = String(def);
        wrap.append(el('div', labelText, 'ted-row-meta'), inp);
        return { wrap, inp };
      };
      const grid = el('div', null, 'ted-gm-grid');
      const fBall = numField('節慶扭蛋', 3);
      const wBall = numField('白素貞扭蛋', 1);
      const sBall = numField('蛇王扭蛋', 1);
      const kafra = numField('卡普拉點數', 200);
      const dust = numField('卡塵', 20);
      grid.append(fBall.wrap, wBall.wrap, sBall.wrap, kafra.wrap, dust.wrap);

      const submitBtn = el('button', '發放線上獎勵', 'ro-btn primary');
      submitBtn.type = 'submit';
      form.append(
        el('div', '發放範圍：', 'ted-row-meta'), audience,
        targetWrap,
        el('div', '獎勵標題：', 'ted-row-meta'), titleInp,
        el('div', '公告訊息（選填）：', 'ted-row-meta'), bodyInp,
        grid,
        el('div', null, 'ted-actions')
      );
      form.lastChild.append(submitBtn);

      form.onsubmit = async e => {
        e.preventDefault();
        submitBtn.disabled = true;
        try {
          await client.issueGmReward({
            title: titleInp.value.trim(),
            audienceType: audience.value,
            targetUsername: targetUser.value.trim(),
            festivalBall: Number(fBall.inp.value) || 0,
            whiteLadyBall: Number(wBall.inp.value) || 0,
            snakeLordBall: Number(sBall.inp.value) || 0,
            kafra: Number(kafra.inp.value) || 0,
            dust: Number(dust.inp.value) || 0,
            body: bodyInp.value.trim(),
          });
          setMsg('✅ 已發放線上獎勵！全服玩家進入廣場即會看到跑馬燈並可至郵差信箱領取。');
          notifyPlazaRewardChange();
          render();
        } catch (err) {
          setMsg(err.message, true);
        } finally {
          submitBtn.disabled = false;
        }
      };
      stage.append(form);

      if (history.length) {
        const hBox = el('div', null, 'ted-card-box');
        hBox.append(el('div', '最近發放紀錄', 'ted-box-title'));
        for (const r of history) {
          const sum = formatRewardSummary({
            festivalBall: r.festival_ball,
            whiteLadyBall: r.white_lady_ball,
            snakeLordBall: r.snake_lord_ball,
            kafra: r.kafra,
            dust: r.dust,
          });
          const row = el('div', null, 'ted-social-row');
          row.append(
            el('div', `${r.title}（${r.audience_type === 'all' ? '全服' : '指定玩家'}）· ${sum}`, 'ted-social-main'),
            el('span', fmtDateTime(r.created_at), 'ted-row-meta')
          );
          hBox.append(row);
        }
        stage.append(hBox);
      }
    }

    async function render() {
      tabCleanup?.();
      tabCleanup = null;
      renderTabBar();
      try {
        if (activeTab === 'friends') await renderFriendsTab();
        else if (activeTab === 'mail') await renderMail();
        else if (activeTab === 'chat') await renderChatTab();
        else if (activeTab === 'party') await renderPartyTab();
        else if (activeTab === 'guild') await renderGuildTab();
        else if (activeTab === 'boss') await renderWorldBossTab();
        else if (activeTab === 'rank') await renderLeaderboardTab();
        else if (activeTab === 'gm') await renderOnlineGmTab();
      } catch (err) {
        stage.replaceChildren(el('p', err.message, 'ted-prog-msg error'));
      }
    }

    void render();
  }

  // Intercept existing Plaza "好友" button & floating Chat button in standalone mode
  const friendsBtn = document.getElementById('lobby-friends');
  if (friendsBtn) {
    friendsBtn.addEventListener('click', e => {
      if (!api?.offline?.()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      openSocialHub('friends');
    }, true);
  }
  const chatToggle = document.getElementById('chat-toggle');
  if (chatToggle) {
    chatToggle.addEventListener('click', e => {
      if (!api?.offline?.()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      openSocialHub('chat');
    }, true);
  }

  // Mount quick "社群／世界王" button? No need to bloat #lobby-actions since #lobby-friends ("好友") already opens the full Social Hub!
  // Let's also sync profile & badges whenever auth changes or save syncs!
  window.addEventListener('ro-cloud-auth-changed', () => {
    void syncProfileAndBadges();
  });
  window.addEventListener('ro-cloud-synced', () => {
    void syncProfileAndBadges();
  });

  startPresenceLoop();
  void syncProfileAndBadges();

  return {
    open: openSocialHub,trial,
    refresh: syncProfileAndBadges,
    guildLevel: () => cachedGuildLevel,
  };
}
