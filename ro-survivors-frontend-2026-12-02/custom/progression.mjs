// Phase 2A UI: Card Recycling/Synthesis Workshop, Equipment Star Upgrade, and Affix Reroll.
import { QUALITIES } from './quality-of-life-core.mjs';
import {
  MAX_STARS,
  STAR_STEP_BONUS,
  CARD_RANK_LABEL,
  CARD_DUST_VALUE,
  CARD_CRAFT_COST,
  CARD_RANDOM_TIERS,
  clampStars,
  starMultiplier,
  starLabel,
  cardRank,
  duplicateCardCandidates,
  recycleCards,
  craftSpecificCard,
  synthesizeRandomCard,
  starUpgradePlan,
  starFodderCandidates,
  executeStarUpgrade,
  rerollCost,
  rollCandidateAffixes,
  payRerollCost,
} from './progression-core.mjs';
import {
  AFFIX_TARGETS,
  AUTO_REROLL_LIMITS,
  runTargetedAutoReroll,
} from './gear-sync-core.mjs';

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

const COMPOUND_LABELS = {
  weapon: '武器',
  armor: '鎧甲',
  shield: '盾牌',
  garment: '披肩',
  shoes: '鞋子',
  headgear: '頭飾',
  accessory: '飾品',
};

function makeCardPools(api) {
  const pools = { normal: [], mini: [], mvp: [] };
  const cards = api.cards();
  for (const idStr of Object.keys(cards)) {
    const id = Number(idStr);
    if (!Number.isInteger(id)) continue;
    const rank = cardRank(api.cardRank(id));
    pools[rank].push(id);
  }
  for (const list of Object.values(pools)) list.sort((a, b) => a - b);
  return pools;
}

export function openCardWorkshop(api, modal, notify, refresh) {
  const { dialog, body, actions } = modal('卡片工坊 · 回收與合成');
  dialog.classList.add('ted-prog-dialog');

  const getRank = id => cardRank(api.cardRank(id));
  const pools = makeCardPools(api);
  const allCardIds = [...pools.normal, ...pools.mini, ...pools.mvp];

  const headerBar = el('div', null, 'ted-prog-bar');
  const dustBadge = el('span', '', 'ted-pill dust');
  const pityBadge = el('span', '', 'ted-pill');
  headerBar.append(dustBadge, pityBadge);

  const tabs = el('div', null, 'ted-prog-tabs');
  const tabRecycle = btn('回收分解', () => switchTab('recycle'));
  const tabRandom = btn('隨機合成', () => switchTab('random'));
  const tabCraft = btn('卡粉指定兌換', () => switchTab('craft'));
  tabs.append(tabRecycle, tabRandom, tabCraft);

  const feedback = el('p', '', 'ted-prog-msg');
  feedback.setAttribute('role', 'status');
  const panel = el('div', null, 'ted-prog-panel');

  body.append(headerBar, tabs, feedback, panel);

  let activeTab = 'recycle';
  let includeBossDupes = false;
  let confirmDupes = false;
  let craftRankFilter = 'all';
  let craftSlotFilter = 'all';
  let craftUnownedOnly = false;
  let craftQuery = '';

  function updateHeader() {
    const acc = api.account();
    dustBadge.textContent = `卡片結晶（卡粉）：${acc.cardDust ?? 0}`;
    pityBadge.textContent = `隨機升階保底：${acc.cardSynthPity ?? 0} / 10`;
  }

  function setMsg(text, isError = false) {
    feedback.textContent = text;
    feedback.className = isError ? 'ted-prog-msg error' : 'ted-prog-msg ok';
  }

  function switchTab(next) {
    activeTab = next;
    confirmDupes = false;
    tabRecycle.classList.toggle('active', next === 'recycle');
    tabRandom.classList.toggle('active', next === 'random');
    tabCraft.classList.toggle('active', next === 'craft');
    render();
  }

  function renderRecycle() {
    const acc = api.account();
    const dupes = duplicateCardCandidates(acc.cards, getRank, includeBossDupes);
    const totalDupes = dupes.reduce((s, d) => s + d.recycleCount, 0);
    const totalDust = dupes.reduce((s, d) => s + d.dust, 0);

    const quickBox = el('div', null, 'ted-card-box');
    const quickTitle = el('div', '一鍵回收重複卡片（每種卡片至少保留 1 張）', 'ted-box-title');
    const bossCheck = el('input');
    bossCheck.type = 'checkbox';
    bossCheck.checked = includeBossDupes;
    bossCheck.onchange = () => {
      includeBossDupes = bossCheck.checked;
      confirmDupes = false;
      render();
    };
    const bossLabel = el('label', null, 'ted-inline-check');
    bossLabel.append(bossCheck, document.createTextNode('同時回收 Mini／MVP 重複卡'));

    const summary = el(
      'div',
      totalDupes
        ? `可回收 ${totalDupes} 張重複卡 → 獲得 ${totalDust} 卡粉`
        : '目前沒有符合條件的重複卡片。',
      'ted-muted'
    );

    const bulkBtn = btn(
      confirmDupes ? `確認回收 ${totalDupes} 張（+${totalDust} 卡粉）` : '預覽一鍵回收重複卡',
      () => {
        try {
          if (!totalDupes) return;
          if (!confirmDupes) {
            confirmDupes = true;
            render();
            return;
          }
          const latest = api.account();
          const freshDupes = duplicateCardCandidates(latest.cards, getRank, includeBossDupes);
          const entries = freshDupes.map(d => ({ id: d.id, qty: d.recycleCount }));
          const res = recycleCards(latest, entries, getRank);
          api.saveAccount(latest);
          confirmDupes = false;
          setMsg(`已回收 ${res.totalCount} 張重複卡片，獲得 ${res.totalDust} 卡粉！`);
          notify(`已回收 ${res.totalCount} 張卡片，獲得 ${res.totalDust} 卡粉。`);
          refresh();
          render();
        } catch (err) {
          setMsg(err.message, true);
        }
      },
      confirmDupes ? 'ro-btn primary small' : 'ro-btn small'
    );
    bulkBtn.disabled = !totalDupes;
    quickBox.append(quickTitle, bossLabel, summary, bulkBtn);
    panel.append(quickBox);

    // Individual owned cards list
    const owned = Object.entries(acc.cards ?? {})
      .map(([idStr, count]) => ({ id: Number(idStr), count: Math.floor(Number(count) || 0) }))
      .filter(c => Number.isInteger(c.id) && c.count > 0 && api.cards()[c.id])
      .sort((a, b) => b.count - a.count || a.id - b.id);

    const listTitle = el('div', `已擁有卡片（${owned.length} 種）· 可單張分解`, 'ted-section-title');
    const list = el('div', null, 'ted-prog-list');
    if (!owned.length) {
      list.append(el('p', '卡冊中尚無可分解的卡片。', 'ted-muted'));
    } else {
      for (const entry of owned) {
        const rank = getRank(entry.id);
        const cardDef = api.cards()[entry.id];
        const row = el('div', null, `ted-prog-row rank-${rank}`);
        const info = el('div', null, 'ted-prog-info');
        const head = el('div', `${api.cardName(entry.id)} ×${entry.count}`, 'ted-row-name');
        const meta = el(
          'div',
          `${CARD_RANK_LABEL[rank]} · ${COMPOUND_LABELS[cardDef.compound] ?? cardDef.compound} · 分解 +${CARD_DUST_VALUE[rank]} 粉`,
          'ted-row-meta'
        );
        const bonus = el('div', api.cardBonuses(entry.id).join(' / '), 'ted-row-bonus');
        info.append(head, meta, bonus);

        const rowBtns = el('div', null, 'ted-row-actions');
        const oneBtn = btn('分解 1 張', () => {
          try {
            const latest = api.account();
            const res = recycleCards(latest, [{ id: entry.id, qty: 1 }], getRank);
            api.saveAccount(latest);
            setMsg(`已分解 ${api.cardName(entry.id)} ×1，獲得 ${res.totalDust} 卡粉。`);
            refresh();
            render();
          } catch (err) {
            setMsg(err.message, true);
          }
        });
        rowBtns.append(oneBtn);
        if (entry.count > 1) {
          const extra = entry.count - 1;
          rowBtns.append(
            btn(`分解多餘(${extra})`, () => {
              try {
                const latest = api.account();
                const res = recycleCards(latest, [{ id: entry.id, qty: extra }], getRank);
                api.saveAccount(latest);
                setMsg(`已分解 ${api.cardName(entry.id)} ×${extra}，獲得 ${res.totalDust} 卡粉。`);
                refresh();
                render();
              } catch (err) {
                setMsg(err.message, true);
              }
            })
          );
        }
        row.append(info, rowBtns);
        list.append(row);
      }
    }
    panel.append(listTitle, list);
  }

  function renderRandom() {
    const acc = api.account();
    const dust = acc.cardDust ?? 0;
    const intro = el(
      'p',
      '便宜拚手氣！合成優先提高「未擁有卡片」權重（2 倍）；每滿 10 次未升階，下一次必觸發升階保底。',
      'ted-muted'
    );
    const grid = el('div', null, 'ted-tier-grid');

    for (const [tier, cfg] of Object.entries(CARD_RANDOM_TIERS)) {
      const box = el('div', null, `ted-card-box rank-${tier}`);
      box.append(
        el('div', cfg.label, 'ted-box-title'),
        el(
          'div',
          cfg.rates.map(r => `${CARD_RANK_LABEL[r.rank]} ${r.weight}%`).join(' / '),
          'ted-row-meta'
        ),
        el('div', `花費：${cfg.cost} 卡粉`, 'ted-cost-line')
      );
      const go = btn(
        `合成（${cfg.cost} 粉）`,
        () => {
          try {
            const latest = api.account();
            const hadBefore = (latest.cards?.[0], latest.cards);
            const beforeCounts = { ...hadBefore };
            const res = synthesizeRandomCard(latest, tier, pools);
            api.saveAccount(latest);
            const isNew = !(beforeCounts[res.cardId] > 0);
            const name = api.cardName(res.cardId);
            const bonuses = api.cardBonuses(res.cardId).join(' / ');
            const tag = res.hitPity ? '【保底升階】' : res.upgraded ? '【升階驚喜】' : '';
            setMsg(`${tag}獲得${isNew ? '【新卡】' : ''} ${name}（${CARD_RANK_LABEL[res.rank]}）· ${bonuses}`);
            notify(`合成卡片：${name}（${CARD_RANK_LABEL[res.rank]}）`, res.rank === 'mvp' || isNew);
            refresh();
            render();
          } catch (err) {
            setMsg(err.message, true);
          }
        },
        'ro-btn primary small'
      );
      go.disabled = dust < cfg.cost;
      box.append(go);
      grid.append(box);
    }

    panel.append(intro, grid);
  }

  function renderCraft() {
    const acc = api.account();
    const dust = acc.cardDust ?? 0;

    const filterRow = el('div', null, 'ted-filter-row');
    const rankSel = el('select', null, 'ted-select');
    for (const [val, label] of [['all', '全部階級'], ['normal', '普通卡 (60粉)'], ['mini', 'Mini 卡 (220粉)'], ['mvp', 'MVP 卡 (650粉)']]) {
      const opt = el('option', label);
      opt.value = val;
      if (val === craftRankFilter) opt.selected = true;
      rankSel.append(opt);
    }
    rankSel.onchange = () => { craftRankFilter = rankSel.value; render(); };

    const slotSel = el('select', null, 'ted-select');
    slotSel.append(Object.assign(el('option', '全部部位'), { value: 'all', selected: craftSlotFilter === 'all' }));
    for (const [val, label] of Object.entries(COMPOUND_LABELS)) {
      const opt = el('option', label);
      opt.value = val;
      if (val === craftSlotFilter) opt.selected = true;
      slotSel.append(opt);
    }
    slotSel.onchange = () => { craftSlotFilter = slotSel.value; render(); };

    const search = el('input', null, 'ted-input');
    search.type = 'search';
    search.placeholder = '搜尋卡名或效果…';
    search.value = craftQuery;
    search.oninput = () => { craftQuery = search.value.trim().toLowerCase(); renderListOnly(); };

    const unownedCheck = el('input');
    unownedCheck.type = 'checkbox';
    unownedCheck.checked = craftUnownedOnly;
    unownedCheck.onchange = () => { craftUnownedOnly = unownedCheck.checked; render(); };
    const unownedLabel = el('label', null, 'ted-inline-check');
    unownedLabel.append(unownedCheck, document.createTextNode('僅看未擁有'));

    filterRow.append(rankSel, slotSel, search, unownedLabel);
    const list = el('div', null, 'ted-prog-list');
    panel.append(filterRow, list);

    function renderListOnly() {
      const latestAcc = api.account();
      const curDust = latestAcc.cardDust ?? 0;
      const cardsMap = api.cards();
      const filtered = allCardIds.filter(id => {
        const rank = getRank(id);
        const def = cardsMap[id];
        if (!def) return false;
        if (craftRankFilter !== 'all' && rank !== craftRankFilter) return false;
        if (craftSlotFilter !== 'all' && def.compound !== craftSlotFilter) return false;
        if (craftUnownedOnly && (latestAcc.cards?.[id] ?? 0) > 0) return false;
        if (craftQuery) {
          const text = `${api.cardName(id)} ${api.cardBonuses(id).join(' ')}`.toLowerCase();
          if (!text.includes(craftQuery)) return false;
        }
        return true;
      });

      list.replaceChildren();
      if (!filtered.length) {
        list.append(el('p', '沒有符合篩選條件的卡片。', 'ted-muted'));
        return;
      }
      for (const id of filtered) {
        const rank = getRank(id);
        const cost = CARD_CRAFT_COST[rank];
        const owned = latestAcc.cards?.[id] ?? 0;
        const def = cardsMap[id];
        const row = el('div', null, `ted-prog-row rank-${rank}`);
        const info = el('div', null, 'ted-prog-info');
        info.append(
          el('div', `${api.cardName(id)}${owned ? `（已擁有 ×${owned}）` : '（未擁有）'}`, 'ted-row-name'),
          el('div', `${CARD_RANK_LABEL[rank]} · ${COMPOUND_LABELS[def.compound] ?? def.compound}`, 'ted-row-meta'),
          el('div', api.cardBonuses(id).join(' / '), 'ted-row-bonus')
        );
        const craftBtn = btn(
          `兌換 (${cost}粉)`,
          () => {
            try {
              const acc2 = api.account();
              craftSpecificCard(acc2, id, getRank);
              api.saveAccount(acc2);
              const name = api.cardName(id);
              setMsg(`已兌換指定卡片：${name}（花費 ${cost} 卡粉）！`);
              notify(`獲得卡片：${name}`, rank === 'mvp');
              refresh();
              updateHeader();
              renderListOnly();
            } catch (err) {
              setMsg(err.message, true);
            }
          },
          'ro-btn primary small'
        );
        craftBtn.disabled = curDust < cost;
        row.append(info, craftBtn);
        list.append(row);
      }
    }

    renderListOnly();
  }

  function render() {
    updateHeader();
    panel.replaceChildren();
    if (activeTab === 'recycle') renderRecycle();
    else if (activeTab === 'random') renderRandom();
    else renderCraft();
  }

  switchTab('recycle');
}

export function openStarUpgrade(api, charId, modal, notify, refresh) {
  const { dialog, body } = modal('鐵匠忽克連 · 裝備升星（不降星、含保底）');
  dialog.classList.add('ted-prog-dialog');

  const topBar = el('div', null, 'ted-prog-bar');
  const kafraBadge = el('span', '', 'ted-pill dust');
  topBar.append(kafraBadge);
  const feedback = el('p', '', 'ted-prog-msg');
  feedback.setAttribute('role', 'status');
  const layout = el('div', null, 'ted-split');
  const leftList = el('div', null, 'ted-prog-list');
  const rightDetail = el('div', null, 'ted-detail-box');
  layout.append(leftList, rightDetail);
  body.append(topBar, feedback, layout);

  let selectedUid = null;
  let mode = 'material'; // 'material' | 'fodder'
  let fodderUid = '';

  function setMsg(text, isError = false) {
    feedback.textContent = text;
    feedback.className = isError ? 'ted-prog-msg error' : 'ted-prog-msg ok';
  }

  function eligibleGear(acc, char) {
    const worn = new Set(Object.values(char?.equipped ?? {}).filter(Boolean));
    return acc.inventory
      .filter(i => {
        const def = api.definition(i.itemId);
        return def && !def.starter && (!i.owner || i.owner === charId);
      })
      .sort((a, b) => {
        const aw = worn.has(a.uid) ? 0 : 1;
        const bw = worn.has(b.uid) ? 0 : 1;
        return aw - bw || (b.stars ?? 0) - (a.stars ?? 0) || (b.quality ?? 0) - (a.quality ?? 0);
      });
  }

  function render() {
    const acc = api.account();
    const char = api.character(charId);
    const worn = new Set(Object.values(char?.equipped ?? {}).filter(Boolean));
    const equippedIds = api.equippedIds();
    kafraBadge.textContent = `卡普拉點數：${acc.kafra ?? 0}`;

    const gear = eligibleGear(acc, char);
    if (!gear.some(i => i.uid === selectedUid)) {
      selectedUid = gear[0]?.uid ?? null;
      fodderUid = '';
    }

    leftList.replaceChildren();
    if (!gear.length) {
      leftList.append(el('p', '沒有可升星的非新手裝備。', 'ted-muted'));
    } else {
      for (const item of gear) {
        const def = api.definition(item.itemId);
        const row = el('button', null, `ted-item-pick${item.uid === selectedUid ? ' sel' : ''}`);
        row.type = 'button';
        row.onclick = () => { selectedUid = item.uid; fodderUid = ''; render(); };
        row.append(
          el('div', api.itemName(item), 'ted-row-name'),
          el(
            'div',
            `${worn.has(item.uid) ? '【穿著中】' : ''}${api.slotLabel(def.slot)} · ${QUALITIES[item.quality ?? 0]} · ${clampStars(item.stars)}/${MAX_STARS}★`,
            'ted-row-meta'
          )
        );
        leftList.append(row);
      }
    }

    rightDetail.replaceChildren();
    const item = gear.find(i => i.uid === selectedUid);
    if (!item) {
      rightDetail.append(el('p', '請選擇一件裝備。', 'ted-muted'));
      return;
    }
    const def = api.definition(item.itemId);
    const stars = clampStars(item.stars);
    const curPct = Math.round((starMultiplier(stars) - 1) * 100);
    const nextPct = Math.round((starMultiplier(Math.min(MAX_STARS, stars + 1)) - 1) * 100);

    rightDetail.append(
      el('div', api.itemName(item), 'ted-box-title'),
      el('div', `目前星級：${stars}★（全裝備攻防與詞條 +${curPct}%）`, 'ted-row-meta')
    );

    if (stars >= MAX_STARS) {
      rightDetail.append(el('p', `此裝備已達最高 ${MAX_STARS}★（+${Math.round(MAX_STARS * STAR_STEP_BONUS * 100)}%）！`, 'ted-prog-msg ok'));
      return;
    }

    const modeBar = el('div', null, 'ted-prog-tabs');
    const matBtn = btn('方案 A：卡普拉＋礦石', () => { mode = 'material'; render(); });
    const fodBtn = btn('方案 B：吞噬裝備＋少量點數', () => { mode = 'fodder'; render(); });
    matBtn.classList.toggle('active', mode === 'material');
    fodBtn.classList.toggle('active', mode === 'fodder');
    modeBar.append(matBtn, fodBtn);
    rightDetail.append(modeBar);

    const fodders = starFodderCandidates(acc, item, def, equippedIds, id => api.definition(id), charId);
    let chosenFodder = null;
    if (mode === 'fodder') {
      if (!fodders.some(f => f.uid === fodderUid)) fodderUid = fodders[0]?.uid ?? '';
      chosenFodder = fodders.find(f => f.uid === fodderUid) ?? null;
      const sel = el('select', null, 'ted-select full');
      if (!fodders.length) {
        sel.append(el('option', '無可用祭品（需未穿著、未上鎖的同名或同部位優良+裝備）'));
        sel.disabled = true;
      } else {
        for (const f of fodders) {
          const same = f.itemId === item.itemId;
          const opt = el(
            'option',
            `${same ? '[同名 +15%機率] ' : '[同部位免礦] '}${api.itemName(f)} · ${QUALITIES[f.quality ?? 0]}`
          );
          opt.value = f.uid;
          if (f.uid === fodderUid) opt.selected = true;
          sel.append(opt);
        }
        sel.onchange = () => { fodderUid = sel.value; render(); };
      }
      rightDetail.append(
        el('div', '選擇升星祭品（祭品上已插卡片會自動退回卡冊）：', 'ted-row-meta'),
        sel
      );
    }

    const plan = mode === 'fodder'
      ? (chosenFodder ? starUpgradePlan(item, def, chosenFodder, api.definition(chosenFodder.itemId)) : { eligible: false, reason: '沒有可用的祭品裝備。' })
      : starUpgradePlan(item, def);

    if (!plan.eligible) {
      rightDetail.append(el('p', plan.reason, 'ted-muted'));
      return;
    }

    const infoBox = el('div', null, 'ted-card-box');
    const chanceText = plan.guaranteed
      ? '100%（本次祝福保底必成！）'
      : `${plan.chance}%${plan.sameItem ? '（含同名 +15% 加成）' : ''}`;
    infoBox.append(
      el('div', `升星目標：${plan.from}★ → ${plan.to}★（+${curPct}% → +${nextPct}%）`, 'ted-row-name'),
      el('div', `成功率：${chanceText}`, 'ted-row-meta'),
      el('div', `祝福保底：${plan.pity} / ${plan.pityMax - 1}（失敗不降星、不爆裝）`, 'ted-row-meta')
    );

    let canPay = (acc.kafra ?? 0) >= plan.kafra;
    if (plan.mode === 'material') {
      const haveOre = acc.materials?.[plan.oreId] ?? 0;
      canPay = canPay && haveOre >= plan.oreCount;
      infoBox.append(
        el('div', `消耗：${plan.kafra} 卡普拉點數 ＋ ${api.oreName(plan.oreId)} ×${plan.oreCount}（持有 ${haveOre}）`, 'ted-cost-line')
      );
    } else {
      infoBox.append(
        el('div', `消耗：${plan.kafra} 卡普拉點數 ＋ 祭品「${api.itemName(chosenFodder)}」（免耗礦石）`, 'ted-cost-line')
      );
    }

    const goBtn = btn(
      `執行升星（${plan.from}★ → ${plan.to}★）`,
      () => {
        try {
          const latest = api.account();
          const res = executeStarUpgrade(latest, item.uid, plan, api.equippedIds());
          api.saveAccount(latest);
          if (res.success) {
            const cardNote = res.returnedCards ? `，祭品卡片已退回 ${res.returnedCards} 張` : '';
            setMsg(`升星成功！裝備已達 ${res.stars}★${starLabel(res.stars)}${cardNote}。`);
            notify(`升星成功：${api.itemName(latest.inventory.find(i => i.uid === item.uid))}`, res.stars >= 4);
          } else {
            setMsg(`本次升星未成功（不降星、不爆裝），已累積祝福 ${res.pity} / ${res.pityMax - 1}！`);
          }
          fodderUid = '';
          refresh();
          render();
        } catch (err) {
          setMsg(err.message, true);
        }
      },
      'ro-btn primary'
    );
    goBtn.disabled = !canPay;
    rightDetail.append(infoBox, goBtn);
  }

  render();
}

export function openAffixReroll(api, charId, modal, notify, refresh) {
  const { dialog, body } = modal('鐵匠忽克連 · 詞條洗鍊（可鎖 1 條、結果二選一）');
  dialog.classList.add('ted-prog-dialog');

  const topBar = el('div', null, 'ted-prog-bar');
  const kafraBadge = el('span', '', 'ted-pill dust');
  topBar.append(kafraBadge);
  const feedback = el('p', '', 'ted-prog-msg');
  feedback.setAttribute('role', 'status');
  const layout = el('div', null, 'ted-split');
  const leftList = el('div', null, 'ted-prog-list');
  const rightDetail = el('div', null, 'ted-detail-box');
  layout.append(leftList, rightDetail);
  body.append(topBar, feedback, layout);

  let selectedUid = null;
  let lockIndex = -1;
  let payMode = 'ore'; // 'ore' | 'kafra'
  let pending = null; // { uid, oldAffixes, newAffixes, autoNote? }
  const autoTargets = new Set(['score_up']);
  let autoLimit = 5;

  function setMsg(text, isError = false) {
    feedback.textContent = text;
    feedback.className = isError ? 'ted-prog-msg error' : 'ted-prog-msg ok';
  }

  function eligibleGear(acc, char) {
    const worn = new Set(Object.values(char?.equipped ?? {}).filter(Boolean));
    return acc.inventory
      .filter(i => {
        const def = api.definition(i.itemId);
        return def && !def.starter && (i.quality ?? 0) >= 1 && (!i.owner || i.owner === charId);
      })
      .sort((a, b) => {
        const aw = worn.has(a.uid) ? 0 : 1;
        const bw = worn.has(b.uid) ? 0 : 1;
        return aw - bw || (b.quality ?? 0) - (a.quality ?? 0) || (b.stars ?? 0) - (a.stars ?? 0);
      });
  }

  function render() {
    const acc = api.account();
    const char = api.character(charId);
    const job = char?.job ?? 'swordsman';
    const worn = new Set(Object.values(char?.equipped ?? {}).filter(Boolean));
    kafraBadge.textContent = `卡普拉點數：${acc.kafra ?? 0}`;

    const gear = eligibleGear(acc, char);
    if (!gear.some(i => i.uid === selectedUid)) {
      selectedUid = gear[0]?.uid ?? null;
      lockIndex = -1;
      pending = null;
    }

    leftList.replaceChildren();
    if (!gear.length) {
      leftList.append(el('p', '目前沒有「優良」以上可洗鍊的裝備。', 'ted-muted'));
    } else {
      for (const item of gear) {
        const def = api.definition(item.itemId);
        const row = el('button', null, `ted-item-pick${item.uid === selectedUid ? ' sel' : ''}`);
        row.type = 'button';
        row.disabled = !!pending && pending.uid !== item.uid;
        row.onclick = () => {
          if (pending) return;
          selectedUid = item.uid;
          lockIndex = -1;
          render();
        };
        row.append(
          el('div', api.itemName(item), 'ted-row-name'),
          el(
            'div',
            `${worn.has(item.uid) ? '【穿著中】' : ''}${api.slotLabel(def.slot)} · ${QUALITIES[item.quality ?? 0]} · ${(item.affixes ?? []).length} 條詞條`,
            'ted-row-meta'
          )
        );
        leftList.append(row);
      }
    }

    rightDetail.replaceChildren();
    const item = gear.find(i => i.uid === selectedUid);
    if (!item) {
      rightDetail.append(el('p', '請選擇一件「優良」以上的裝備。', 'ted-muted'));
      return;
    }
    const def = api.definition(item.itemId);
    const affixes = Array.isArray(item.affixes) ? item.affixes : [];
    if (lockIndex >= affixes.length) lockIndex = -1;

    rightDetail.append(
      el('div', `${api.itemName(item)}（${QUALITIES[item.quality ?? 0]}）`, 'ted-box-title')
    );

    // If there is a pending reroll result, show side-by-side comparison and Keep/Apply choice!
    if (pending && pending.uid === item.uid) {
      const oldTexts = api.formatAffixes(pending.oldAffixes, item);
      const newTexts = api.formatAffixes(pending.newAffixes, item);
      const oldScore = api.scoreItem({ ...item, affixes: pending.oldAffixes }, job);
      const newScore = api.scoreItem({ ...item, affixes: pending.newAffixes }, job);

      const compare = el('div', null, 'ted-compare');
      const oldCol = el('div', null, 'ted-card-box');
      oldCol.append(el('div', `原詞條（戰力 ${oldScore}）`, 'ted-box-title'));
      const oldUl = el('ul');
      for (const t of oldTexts) oldUl.append(el('li', t));
      if (!oldTexts.length) oldUl.append(el('li', '（無詞條）'));
      oldCol.append(oldUl);

      const newCol = el('div', null, 'ted-card-box highlight');
      newCol.append(el('div', `新詞條（戰力 ${newScore}）`, 'ted-box-title'));
      const newUl = el('ul');
      for (const t of newTexts) newUl.append(el('li', t));
      newCol.append(newUl);

      compare.append(oldCol, newCol);
      if (pending.autoNote) {
        rightDetail.append(el('p', pending.autoNote, 'ted-row-meta'));
      }
      const choiceRow = el('div', null, 'ted-actions');
      const keepBtn = btn('保留原詞條', () => {
        pending = null;
        setMsg('已保留原本的詞條。');
        render();
      });
      const applyBtn = btn(
        '套用新詞條',
        () => {
          try {
            const latest = api.account();
            const target = latest.inventory.find(i => i.uid === item.uid);
            if (!target) throw new Error('找不到目標裝備。');
            target.affixes = structuredClone(pending.newAffixes);
            api.saveAccount(latest);
            pending = null;
            setMsg(`已套用新詞條（裝備戰力 ${oldScore} → ${newScore}）！`);
            notify(`詞條洗鍊已套用：${api.itemName(target)}`);
            refresh();
            render();
          } catch (err) {
            setMsg(err.message, true);
          }
        },
        'ro-btn primary'
      );
      choiceRow.append(keepBtn, applyBtn);
      rightDetail.append(compare, choiceRow);
      return;
    }

    const affixBox = el('div', null, 'ted-card-box');
    affixBox.append(
      el(
        'div',
        affixes.length >= 2 ? '目前詞條（可勾選鎖定其中 1 條）：' : '目前詞條：',
        'ted-row-meta'
      )
    );
    const formatted = api.formatAffixes(affixes, item);
    if (!formatted.length) {
      affixBox.append(el('p', '目前尚無詞條（洗鍊後會自動產生對應品質詞條）。', 'ted-muted'));
    } else {
      formatted.forEach((text, idx) => {
        const line = el('label', null, 'ted-affix-line');
        if (affixes.length >= 2) {
          const chk = el('input');
          chk.type = 'checkbox';
          chk.checked = lockIndex === idx;
          chk.onchange = () => {
            lockIndex = chk.checked ? idx : -1;
            render();
          };
          line.append(chk);
        }
        line.append(document.createTextNode(lockIndex === idx ? `🔒 ${text}` : text));
        affixBox.append(line);
      });
    }
    rightDetail.append(affixBox);

    const cost = rerollCost(item, def, lockIndex);
    if (!cost.eligible) {
      rightDetail.append(el('p', cost.reason, 'ted-muted'));
      return;
    }

    const haveOre = acc.materials?.[cost.oreId] ?? 0;
    const payTabs = el('div', null, 'ted-prog-tabs');
    const oreBtn = btn(`點數＋礦石（${cost.kafraWithOre} 點＋${api.oreName(cost.oreId)}×${cost.oreCount}）`, () => { payMode = 'ore'; render(); });
    const kafraBtn = btn(`純點數免礦（${cost.kafraOnly} 點）`, () => { payMode = 'kafra'; render(); });
    oreBtn.classList.toggle('active', payMode === 'ore');
    kafraBtn.classList.toggle('active', payMode === 'kafra');
    payTabs.append(oreBtn, kafraBtn);
    rightDetail.append(payTabs);

    const useOre = payMode === 'ore';
    const canPay = useOre
      ? (acc.kafra ?? 0) >= cost.kafraWithOre && haveOre >= cost.oreCount
      : (acc.kafra ?? 0) >= cost.kafraOnly;
    if (useOre) {
      rightDetail.append(el('div', `目前持有 ${api.oreName(cost.oreId)}：${haveOre} 個`, 'ted-row-meta'));
    }

    const rollBtn = btn(
      cost.hasLock ? '鎖定 1 條並洗鍊' : '開始洗鍊詞條',
      () => {
        try {
          const latest = api.account();
          const target = latest.inventory.find(i => i.uid === item.uid);
          if (!target) throw new Error('找不到目標裝備。');
          const oldAffixes = structuredClone(target.affixes ?? []);
          const newAffixes = rollCandidateAffixes(target, () => api.rollAffixes(target, job), lockIndex);
          payRerollCost(latest, cost, useOre);
          api.saveAccount(latest);
          pending = { uid: item.uid, oldAffixes, newAffixes };
          setMsg('新詞條已產生！請比較後選擇「套用新詞條」或「保留原詞條」。');
          refresh();
          render();
        } catch (err) {
          setMsg(err.message, true);
        }
      },
      'ro-btn primary'
    );
    rollBtn.disabled = !canPay;
    rightDetail.append(rollBtn);

    // Batch 85: Targeted Auto-Reroll panel
    const autoBox = el('div', null, 'ted-card-box ted-auto-reroll');
    autoBox.append(el('div', '目標自動洗鍊（命中任一勾選目標立即停手，不覆蓋原詞條）：', 'ted-box-title'));
    const targetWrap = el('div', null, 'ted-target-grid');
    for (const t of AFFIX_TARGETS) {
      const lbl = el('label', null, 'ted-affix-line');
      const chk = el('input');
      chk.type = 'checkbox';
      chk.dataset.autoTarget = t.id;
      chk.checked = autoTargets.has(t.id);
      chk.onchange = () => {
        if (chk.checked) autoTargets.add(t.id);
        else autoTargets.delete(t.id);
        autoRunBtn.disabled = !canPay || autoTargets.size === 0;
      };
      lbl.append(chk, document.createTextNode(t.label));
      targetWrap.append(lbl);
    }
    const autoRow = el('div', null, 'ted-skill-controls');
    const limitLbl = el('label', null, 'ted-skill-opt');
    limitLbl.append(document.createTextNode('上限次數：'));
    const limitSel = el('select', null, 'ted-select');
    limitSel.id = 'ted-auto-reroll-limit';
    for (const n of AUTO_REROLL_LIMITS) {
      const opt = el('option', `最多 ${n} 次`);
      opt.value = String(n);
      if (n === autoLimit) opt.selected = true;
      limitSel.append(opt);
    }
    limitSel.onchange = () => { autoLimit = Number(limitSel.value) || 5; };
    limitLbl.append(limitSel);

    const autoRunBtn = btn('目標自動洗鍊', () => {
      try {
        if (!autoTargets.size) throw new Error('請至少勾選 1 個目標條件。');
        const latest = api.account();
        const target = latest.inventory.find(i => i.uid === item.uid);
        if (!target) throw new Error('找不到目標裝備。');
        const res = runTargetedAutoReroll({
          account: latest,
          target,
          cost,
          useOre,
          maxAttempts: autoLimit,
          selectedTargets: [...autoTargets],
          lockIndex,
          job,
          rollCandidate: rollCandidateAffixes,
          rollAffixes: (it, j) => api.rollAffixes(it, j),
          payCost: payRerollCost,
          formatAffixes: (aff, it) => api.formatAffixes(aff, it),
          scoreItem: (it, j) => api.scoreItem(it, j),
        });
        api.saveAccount(latest);
        const note = res.matched
          ? `自動洗鍊第 ${res.attempts} 次命中目標【${res.matchedLabels.join('、')}】，已自動停手！請確認是否套用。`
          : `自動洗鍊 ${res.attempts} 次${res.stoppedReason === 'funds' ? '（資源用盡）' : ''}未命中指定目標，已保留其中最高戰力結果供比較。`;
        pending = { uid: item.uid, oldAffixes: res.oldAffixes, newAffixes: res.newAffixes, autoNote: note };
        setMsg(note);
        refresh();
        render();
      } catch (err) {
        setMsg(err.message, true);
      }
    }, 'ro-btn primary small');
    autoRunBtn.id = 'ted-auto-reroll-go';
    autoRunBtn.disabled = !canPay || autoTargets.size === 0;
    autoRow.append(limitLbl, autoRunBtn);
    autoBox.append(targetWrap, autoRow);
    rightDetail.append(autoBox);
  }

  render();
}
