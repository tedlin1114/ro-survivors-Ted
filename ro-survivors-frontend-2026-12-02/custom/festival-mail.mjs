// Browser runtime bridge for standalone Lantern Festival gacha, GM mailbox, and plaza marquee.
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

const EMPTY_GM = Object.freeze({ events: { gacha: false, preview: false }, rewards: [] });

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

export async function standaloneFetchMailbox(readAccount) {
  const gm = await fetchLocalGmState();
  return buildLocalMailbox({
    account: readAccount(),
    rewards: gm.rewards,
    browserId: getLocalBrowserId(),
  });
}

export async function standaloneMarkMailRead(readAccount, saveAccount) {
  const gm = await fetchLocalGmState();
  const account = readAccount();
  if (markLocalMailRead({ account, rewards: gm.rewards, browserId: getLocalBrowserId() })) {
    saveAccount(account);
  }
}

export async function standaloneClaimMail(readAccount, saveAccount, mailId) {
  const gm = await fetchLocalGmState();
  const account = readAccount();
  const reward = claimLocalMail({
    account,
    rewards: gm.rewards,
    browserId: getLocalBrowserId(),
    mailId,
  });
  saveAccount(account);
  return reward;
}

export async function standaloneDeleteMail(readAccount, saveAccount, mailId) {
  const account = readAccount();
  deleteLocalMail({ account, mailId });
  saveAccount(account);
  return standaloneFetchMailbox(readAccount);
}

let activeMarqueeRefresh = null;
let visibilityBound = false;

export function notifyPlazaRewardChange() {
  if (typeof activeMarqueeRefresh === 'function') {
    void activeMarqueeRefresh();
  }
}

export function mountPlazaMarquee({ readAccount, isInLobby, onOpenMailbox, onPostmanAlert }) {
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

  const refresh = async () => {
    if (disposed || !isInLobby()) {
      bar.classList.add('hidden');
      return;
    }
    const gm = await fetchLocalGmState();
    if (disposed || !isInLobby()) {
      bar.classList.add('hidden');
      return;
    }
    const account = readAccount();
    const browserId = getLocalBrowserId();
    const box = buildLocalMailbox({ account, rewards: gm.rewards, browserId });
    onPostmanAlert?.(box.pending > 0);

    const marquee = buildBroadcastMarquee({ account, rewards: gm.rewards });
    if (!marquee) {
      lastText = '';
      bar.classList.add('hidden');
      return;
    }
    if (marquee.text !== lastText) {
      lastText = marquee.text;
      textEl.textContent = marquee.text;
      const durationSec = Math.max(14, Math.min(40, Math.round(marquee.text.length * 0.32)));
      textEl.style.setProperty('--marquee-duration', `${durationSec}s`);
    }
    bar.classList.remove('hidden');
  };

  activeMarqueeRefresh = refresh;
  void refresh();

  const onFocus = () => {
    if (!disposed && !document.hidden && isInLobby()) void refresh();
  };
  if (!visibilityBound) {
    visibilityBound = true;
    window.addEventListener('focus', () => notifyPlazaRewardChange());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) notifyPlazaRewardChange();
    });
  }

  return () => {
    disposed = true;
    if (activeMarqueeRefresh === refresh) activeMarqueeRefresh = null;
    bar.classList.add('hidden');
    void onFocus;
  };
}
