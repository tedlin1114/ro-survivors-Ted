import { runCloudAccountMutation } from './cloud-sync.mjs';
// Browser runtime bridge for standalone Lantern Festival gacha, unified (Online + Local GM) mailbox, and plaza marquee.
import { CLOUD_CONFIG } from './cloud-config.mjs';
import { loadCloudSession, resolveCloudConfig, saveCloudSession } from './cloud-sync-core.mjs';
import { isLocalDeveloper } from './quality-of-life-core.mjs';
import {
  LOCAL_BROWSER_ID_KEY,
  buildBroadcastMarquee,
  buildLocalMailbox,
  claimLocalMail,
  craftFestivalIncense,
  deleteLocalMail,
  getFestivalState,
  markLocalMailRead,
  rollFestivalOrbs,
} from './festival-mail-core.mjs';
import {
  buildOnlineMailItems,
  buildOnlineMarquee,
  createOnlineClient,
  mergeMailboxes,
} from './online-core.mjs';

const EMPTY_GM = Object.freeze({ events: { gacha: false, preview: false }, rewards: [] });
const EMPTY_ONLINE_MAIL = Object.freeze({ gmRewards: [], gifts: [], bossRewards: [] });

export function hasLocalGmServer() {
  return typeof document !== 'undefined' && !!document.getElementById('local-test-tools');
}

export function getLocalBrowserId() {
  try {
    let id = localStorage.getItem(LOCAL_BROWSER_ID_KEY);
    if (!id) {
      const bytes = new Uint8Array(16);
      crypto.getRandomValues(bytes);
      id = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
      localStorage.setItem(LOCAL_BROWSER_ID_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

function getOnlineClientIfSignedIn() {
  try {
    const session = loadCloudSession(localStorage);
    if (!session) return null;
    const allowOverride = typeof location !== 'undefined' && isLocalDeveloper(location.hostname);
    const cfg = resolveCloudConfig(CLOUD_CONFIG, allowOverride ? localStorage : null);
    if (!cfg.configured) return null;
    return createOnlineClient(cfg, {
      getSession: () => loadCloudSession(localStorage),
      setSession: next => saveCloudSession(localStorage, next),
    });
  } catch {
    return null;
  }
}

export async function fetchLocalGmState() {
  if (!hasLocalGmServer()) return EMPTY_GM;
  try {
    const response = await fetch('/__offline__/gm', { cache: 'no-store' });
    if (!response.ok) return EMPTY_GM;
    const data = await response.json();
    return {
      events: { gacha: !!data?.events?.gacha, preview: !!data?.events?.preview },
      rewards: Array.isArray(data?.rewards) ? data.rewards : [],
    };
  } catch {
    return EMPTY_GM;
  }
}

export async function fetchOnlineMailboxState() {
  const client = getOnlineClientIfSignedIn();
  if (!client) return EMPTY_ONLINE_MAIL;
  try {
    const res = await client.fetchMailbox();
    return {
      gmRewards: Array.isArray(res?.gmRewards) ? res.gmRewards : [],
      gifts: Array.isArray(res?.gifts) ? res.gifts : [],
      bossRewards: Array.isArray(res?.bossRewards) ? res.bossRewards : [],
    };
  } catch {
    return EMPTY_ONLINE_MAIL;
  }
}

export function standaloneFestivalInfo(readAccount) {
  return getFestivalState(readAccount());
}

export function standaloneFestivalRoll({ readAccount, saveAccount, getOwnedCosmetics, unlockCosmetics, getBallCosmetics, ballIndex, count = 1 }) {
  const account = readAccount();
  const res = rollFestivalOrbs({
    account,
    ownedCosmetics: getOwnedCosmetics(),
    cosmeticPool: getBallCosmetics(ballIndex),
    ballIndex,
    count,
  });
  if (res.newCosmetics.length) {
    unlockCosmetics(res.newCosmetics);
  }
  saveAccount(account);
  return { balls: res.balls, frags: res.frags, got: res.got };
}

export function standaloneFestivalCraft({ readAccount, saveAccount, ballIndex, count = 1 }) {
  const account = readAccount();
  const res = craftFestivalIncense({ account, ballIndex, count });
  saveAccount(account);
  return res;
}

export async function standaloneFetchMailbox(readAccount, itemName = null) {
  const [gm, online] = await Promise.all([fetchLocalGmState(), fetchOnlineMailboxState()]);
  const localBox = buildLocalMailbox({
    account: readAccount(),
    rewards: gm.rewards,
    browserId: getLocalBrowserId(),
  });
  const onlineBox = buildOnlineMailItems({ ...online, itemName });
  return mergeMailboxes(onlineBox, localBox);
}

export async function standaloneMarkMailRead(readAccount, saveAccount) {
  const [gm, online] = await Promise.all([fetchLocalGmState(), fetchOnlineMailboxState()]);
  const account = readAccount();
  if (markLocalMailRead({ account, rewards: gm.rewards, browserId: getLocalBrowserId() })) {
    saveAccount(account);
  }
  const unreadOnlineIds = (online.gmRewards ?? []).filter(r => r && !r.read && !r.claimed).map(r => r.id);
  if (unreadOnlineIds.length) {
    const client = getOnlineClientIfSignedIn();
    if (client) {
      await client.markGmRewardsRead(unreadOnlineIds).catch(() => {});
    }
  }
}

export async function standaloneClaimMail(readAccount, saveAccount, mailId) {
  const id = String(mailId ?? '');
  if (id.startsWith('ogm:')) {
    const client = getOnlineClientIfSignedIn();
    if (!client) throw new Error('請先登入雲端帳號再領取線上獎勵。');
    return runCloudAccountMutation(() => client.claimGmReward(id.slice(4)));
  }
  if (id.startsWith('gift:')) {
    const client = getOnlineClientIfSignedIn();
    if (!client) throw new Error('請先登入雲端帳號再領取好友贈禮。');
    return runCloudAccountMutation(() => client.claimPlayerGift(id.slice(5)));
  }
  if (id.startsWith('wb:')) {
    const client = getOnlineClientIfSignedIn();
    if (!client) throw new Error('請先登入雲端帳號再領取世界王獎勵。');
    return runCloudAccountMutation(() => client.claimWorldBossReward(id.slice(3)));
  }
  const gm = await fetchLocalGmState();
  const account = readAccount();
  const reward = claimLocalMail({
    account,
    rewards: gm.rewards,
    browserId: getLocalBrowserId(),
    mailId: id,
  });
  saveAccount(account);
  return reward;
}

export async function standaloneDeleteMail(readAccount, saveAccount, mailId, itemName = null) {
  const id = String(mailId ?? '');
  if (id.startsWith('ogm:')) {
    const client = getOnlineClientIfSignedIn();
    if (client) await client.deleteGmClaim(id.slice(4));
    return standaloneFetchMailbox(readAccount, itemName);
  }
  if (id.startsWith('gift:')) {
    const client = getOnlineClientIfSignedIn();
    if (client) await client.deletePlayerGift(id.slice(5));
    return standaloneFetchMailbox(readAccount, itemName);
  }
  if (id.startsWith('wb:')) {
    const client = getOnlineClientIfSignedIn();
    if (client) await client.deleteWorldBossClaim(id.slice(3));
    return standaloneFetchMailbox(readAccount, itemName);
  }
  const account = readAccount();
  deleteLocalMail({ account, mailId: id });
  saveAccount(account);
  return standaloneFetchMailbox(readAccount, itemName);
}

let activeMarqueeRefresh = null;
let visibilityBound = false;

export function notifyPlazaRewardChange() {
  if (typeof activeMarqueeRefresh === 'function') {
    void activeMarqueeRefresh();
  }
}

export function mountPlazaMarquee({ readAccount, isInLobby, onOpenMailbox, onPostmanAlert, itemName = null }) {
  const host = document.getElementById('lobby-ui');
  if (!host) return () => {};

  let bar = document.getElementById('plaza-marquee');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'plaza-marquee';
    bar.className = 'hidden';
    bar.setAttribute('role', 'status');
    bar.setAttribute('aria-live', 'polite');
    bar.innerHTML =
      '<div class="plaza-marquee-track"><span class="plaza-marquee-text"></span></div>' +
      '<button type="button" class="plaza-marquee-btn">前往信箱 ✉</button>';
    host.appendChild(bar);
  }

  const textEl = bar.querySelector('.plaza-marquee-text');
  const openBtn = bar.querySelector('.plaza-marquee-btn');
  const openHandler = event => {
    event.stopPropagation();
    if (isInLobby()) onOpenMailbox();
  };
  openBtn.onclick = openHandler;
  bar.onclick = openHandler;

  let disposed = false;
  let lastText = '';

  const syncMarqueeTop = () => {
    if (disposed || bar.classList.contains('hidden')) return;
    const place = document.getElementById('lobby-place');
    if (!place) return;
    const rect = place.getBoundingClientRect();
    if (rect.height <= 0) return;
    // Centre below the compass, leaving the right-hand lobby controls clickable.
    const zoom = parseFloat(getComputedStyle(bar).zoom) || 1;
    const top = Math.ceil(rect.bottom + 8);
    let right = innerWidth - 12;
    for (const id of ['local-test-tools', 'lobby-actions']) {
      const box = document.getElementById(id)?.getBoundingClientRect();
      if (box?.width && box.top < top + bar.getBoundingClientRect().height && box.bottom > top) {
        right = Math.min(right, box.left - 8);
      }
    }
    const width = Math.min(620 * zoom, right - 12);
    bar.style.top = `${top / zoom}px`;
    bar.style.width = `${width / zoom}px`;
    bar.style.left = `${Math.min(innerWidth / 2, right - width / 2) / zoom}px`;
  };
  const onViewportChange = () => {
    syncMarqueeTop();
    setTimeout(syncMarqueeTop, 180);
  };
  window.addEventListener('resize', onViewportChange);
  window.addEventListener('orientationchange', onViewportChange);

  const refresh = async () => {
    if (disposed || !isInLobby()) {
      bar.classList.add('hidden');
      return;
    }
    const [gm, online] = await Promise.all([fetchLocalGmState(), fetchOnlineMailboxState()]);
    if (disposed || !isInLobby()) {
      bar.classList.add('hidden');
      return;
    }
    const account = readAccount();
    const browserId = getLocalBrowserId();
    const localBox = buildLocalMailbox({ account, rewards: gm.rewards, browserId });
    const onlineBox = buildOnlineMailItems({ ...online, itemName });
    const merged = mergeMailboxes(onlineBox, localBox);
    onPostmanAlert?.(merged.pending > 0);

    const localMarquee = buildBroadcastMarquee({ account, rewards: gm.rewards });
    const onlineMarquee = buildOnlineMarquee({ ...online, itemName });
    const combinedItems = [
      ...(onlineMarquee?.items ?? []),
      ...(localMarquee?.items ?? []),
    ];

    if (!combinedItems.length) {
      lastText = '';
      bar.classList.add('hidden');
      return;
    }
    const text = `📢 全服獎勵發放：${combinedItems.join('　｜　')} — 請至廣場「郵差」信箱區領取！`;
    if (text !== lastText) {
      lastText = text;
      textEl.textContent = text;
      const durationSec = Math.max(14, Math.min(44, Math.round(text.length * 0.32)));
      textEl.style.setProperty('--marquee-duration', `${durationSec}s`);
    }
    bar.classList.remove('hidden');
    requestAnimationFrame(syncMarqueeTop);
    setTimeout(syncMarqueeTop, 220);
  };

  activeMarqueeRefresh = refresh;
  void refresh();

  if (!visibilityBound) {
    visibilityBound = true;
    window.addEventListener('focus', () => notifyPlazaRewardChange());
    window.addEventListener('ro-cloud-auth-changed', () => notifyPlazaRewardChange());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) notifyPlazaRewardChange();
    });
  }

  return () => {
    disposed = true;
    window.removeEventListener('resize', onViewportChange);
    window.removeEventListener('orientationchange', onViewportChange);
    if (activeMarqueeRefresh === refresh) activeMarqueeRefresh = null;
    bar.classList.add('hidden');
  };
}
