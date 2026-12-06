// Loaded by the local game only. The GM write API is restricted to Mac loopback and Tailscale.
import {
  FESTIVAL_ORB_NAMES,
  buildLocalMailbox,
  claimLocalMail,
  getFestivalState,
} from './festival-mail-core.mjs';
import { getLocalBrowserId, notifyPlazaRewardChange } from './festival-mail.mjs';

const escape = text => String(text).replace(/[&<>]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[char]));

export async function readEvents() {
  const response = await fetch('/__offline__/gm', { cache: 'no-store' });
  if (!response.ok) throw new Error('無法讀取測試活動。');
  return response.json();
}

export function claimLocalRewards(account, data, browserId) {
  const box = buildLocalMailbox({ account, rewards: data?.rewards ?? [], browserId });
  const claimed = [];
  for (const mail of box.mail) {
    if (!mail.attach || mail.claimed) continue;
    claimed.push(claimLocalMail({ account, rewards: data?.rewards ?? [], browserId, mailId: mail.id }));
  }
  return claimed;
}

export function mountTestEvents({ readAccount, saveAccount, dialog, idle, openMailbox, openFestival }) {
  const button = document.getElementById('local-test-events');
  if (!button) return;

  async function open() {
    try {
      const data = await readEvents();
      if (!idle()) return;
      const account = readAccount();
      const browserId = getLocalBrowserId();
      const box = buildLocalMailbox({ account, rewards: data.rewards, browserId });
      const festival = getFestivalState(account);
      const orbSummary = festival.balls.map((count, idx) => `${FESTIVAL_ORB_NAMES[idx]} ×${count}`).join(' · ');
      const pendingText = box.pending > 0
        ? `郵差信箱有 <b>${box.pending}</b> 封未領取獎勵信件！`
        : '目前郵差信箱沒有未領取的獎勵信件。';
      const buttons = [{ label: '返回' }];
      if (typeof openMailbox === 'function') {
        buttons.push({ label: box.pending > 0 ? `前往郵差信箱（${box.pending}）` : '前往郵差信箱', primary: box.pending > 0, run: () => openMailbox() });
      }
      if (typeof openFestival === 'function') {
        buttons.push({ label: '打開燈籠節扭蛋', primary: box.pending === 0 && festival.balls.some(n => n > 0), run: () => openFestival() });
      }
      dialog(
        '測試活動與節慶扭蛋',
        `<p>${pendingText}</p><p>目前持有：${escape(orbSummary)}</p><p><small>透過 GM 後台發放的獎勵會送至「郵差」信箱；領取後的節慶扭蛋可直接在「燈籠節」打開。</small></p>`,
        buttons,
      );
      notifyPlazaRewardChange();
    } catch (error) {
      if (idle()) dialog('測試活動', escape(error.message), [{ label: '返回' }]);
    }
  }
  button.onclick = () => void open();
}
