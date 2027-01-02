import { normalizePickRule, nextPickRule, pickRuleMeta } from "./custom/farm-qol-core.mjs";

const SPEEDS = [1, 2, 3, 4, 5];
const COMPACT_KEY = "ro-survivors:battle-compact-drops";
const AUTO_OPEN_KEY = "ro-survivors:battle-auto-open";
const AUTO_CHOICES = ["autoPick", "autoChest", "autoDeity"];
const AUTO_CHOICE_PREFIX = "ro-survivors:battle-choice:";

export function getPickRulePreference(storage) {
  try {
    const value = (storage ?? globalThis.localStorage)?.getItem(AUTO_CHOICE_PREFIX + "pickRule");
    if (value) return normalizePickRule(value);
  } catch {}
  return "offense";
}

export function setBattlePickRule(game, rule, storage) {
  const next = normalizePickRule(rule);
  game.pickRule = next;
  try {
    (storage ?? globalThis.localStorage)?.setItem(AUTO_CHOICE_PREFIX + "pickRule", next);
  } catch { /* Session-only setting. */ }
  return next;
}

export function getDashPreference(storage) {
  try {
    const value = (storage ?? globalThis.localStorage)?.getItem(AUTO_CHOICE_PREFIX + "allowDash");
    if (value === "0") return false;
  } catch {}
  return true;
}

export function restoreBattleAutoChoices(game, storage) {
  try {
    const source = storage ?? globalThis.localStorage;
    for (const key of AUTO_CHOICES) {
      const value = source?.getItem(AUTO_CHOICE_PREFIX + key);
      if (value === "1" || value === "0") game[key] = value === "1";
    }
    const dash = source?.getItem(AUTO_CHOICE_PREFIX + "allowDash");
    if (dash === "1" || dash === "0") game.allowDash = dash === "1";
    const rule = source?.getItem(AUTO_CHOICE_PREFIX + "pickRule");
    if (rule) game.pickRule = normalizePickRule(rule);
  } catch { /* Session-only setting. */ }
}

export function setBattleAutoChoice(game, key, enabled, storage) {
  game[key] = enabled;
  try {
    (storage ?? globalThis.localStorage)?.setItem(AUTO_CHOICE_PREFIX + key, enabled ? "1" : "0");
  } catch { /* Session-only setting. */ }
}

const icon = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICONS = {
  compact: icon('<path d="m12 3 6 7-6 7-6-7Z"/><path d="M5 21h14M3 14l2 3m16-3-2 3"/>'),
  autoPick: icon('<rect x="8" y="3" width="12" height="17" rx="2"/><path d="M4 7v13a2 2 0 0 0 2 2m5-10 2 2 4-4"/>'),
  autoChest: icon('<path d="M3 11h18v9H3Zm0 0V8a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v3M8 3v8m8-8v8"/><rect x="10" y="10" width="4" height="5" rx="1"/>'),
  autoDeity: icon('<ellipse cx="12" cy="5" rx="6" ry="2"/><path d="m12 9 2.2 4.5 4.8.7-3.5 3.4.8 4.8-4.3-2.3-4.3 2.3.8-4.8-3.5-3.4 4.8-.7Z"/>'),
  allowDash: icon('<path d="M5 12h12m-4-5 5 5-5 5"/><path d="M3 7h4M3 17h4"/>'),
  pickRule: icon('<path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8Z"/>'),
  cleanMode: icon('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/>'),
  speed: icon('<path d="m3 5 9 7-9 7Zm9 0 9 7-9 7"/>'),
};

export function nextBattleSpeed(speed) {
  return SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length];
}

// Auto deity goes to the most-upgraded skill; among equals a marked skill
// wins, then a random one, like the auto card pick.
export function pickSkillDeity(game, skills, random = Math.random) {
  if (!skills?.length) return null;
  const rank = id => game.weapons?.find(weapon => weapon.id === id)?.rank ?? 0;
  const best = Math.max(...skills.map(rank));
  const top = skills.filter(id => rank(id) === best);
  return top.find(id => game.focused?.has(id)) ?? top[Math.floor(random() * top.length)];
}

// Auto deity is its own switch, like auto cards and auto chests.
export function wantsAutoDeity(game) {
  return !!game.autoDeity;
}

// Settle a missing deity: the open deity picker, or the slot's "!".
function resolveAutoDeity(game, adapters) {
  if (!wantsAutoDeity(game) || game.hand?.level?.length || game.hand?.chest?.length
      || !game.needsSkillDeity?.()) return false;
  if (game.state !== "levelup" && game.state !== "playing") return false;
  const choice = pickSkillDeity(game, game.skillDeitySkills());
  if (!choice) return false;
  if (game.state === "levelup") adapters.closePicker();
  game.chooseSkillDeity(choice);
  return true;
}

// Reuse the current offer, including rerolls, and leave incompatible chest
// replacements in the player's hands.
export function resolveBattleAutoChoice(game, kind, adapters) {
  if (kind === "autoDeity") return resolveAutoDeity(game, adapters);
  if (game.state !== "levelup") return false;
  if (kind === "autoPick" && game.autoPick && game.pendingLevelUps > 0 && game.hand?.level?.length) {
    const choice = adapters.pickLevel(game, game.hand.level);
    adapters.closePicker();
    game.choose(choice);
    return true;
  }
  if (kind === "autoChest" && game.autoChest && game.hand?.chest?.length) {
    const choices = game.hand.chest.filter(choice => {
      const current = game.runItems.slots.get(choice.slot);
      return !current || current.item === choice.item;
    });
    if (!choices.length) return false;
    const choice = adapters.pickChest(game, choices);
    adapters.closePicker();
    game.chooseChest(choice);
    return true;
  }
  return false;
}

export function canSimplifyBattleDrop(drop) {
  return ["gear", "card", "egg"].includes(drop.kind) && !drop.roll && !drop.result;
}

export function battleControlKeys(game) {
  return game.standaloneParty
    ? ["autoPick", "autoChest", "autoDeity", "pickRule", "allowDash", "cleanMode"]
    : ["speed", "compact", "autoPick", "autoChest", "autoDeity", "pickRule", "allowDash", "cleanMode"];
}

export function mountBattleControls({ game, enabled, text, getSpeed, setSpeed,
  pickLevel, pickChest, closePicker, checkpoint, dropName, toast,
  getCleanLabel, cycleCleanMode,
  root = document.getElementById("battle-controls"), storage }) {
  if (!root || !enabled || game.endless || game.isStory || game.coop && !game.standaloneParty) return null;
  // The auto group starts open on desktop and collapsed on phones (touch or narrow screens),
  // where it would cover the battle; the player's last choice is remembered either way.
  let compact = false, settingsStorage;
  let autoOpen = !globalThis.matchMedia?.("(pointer: coarse), (max-width: 720px)").matches;
  try {
    settingsStorage = storage ?? globalThis.localStorage;
    compact = !game.standaloneParty && settingsStorage?.getItem(COMPACT_KEY) === "1";
    const saved = settingsStorage?.getItem(AUTO_OPEN_KEY);
    if (saved === "1" || saved === "0") autoOpen = saved === "1";
  } catch { /* Session-only setting. */ }
  const labels = {
    compact: () => text("Omitir presentación del botín", "Skip drop display", "略過掉落展示", "Pular exibição dos drops", "ドロップ表示を省略"),
    autoPick: () => text("Auto habilidades", "Auto skills", "自動選取卡片", "Habilidades auto", "スキル自動"),
    autoChest: () => text("Auto cofres", "Auto chests", "自動選取寶箱", "Baús auto", "宝箱自動"),
    autoDeity: () => text("Auto Deity", "Auto deity", "自動選取神祇", "Deity auto", "神格自動"),
    allowDash: () => text("Habilidades de desplazamiento", "Movement skills", "位移技能自動施放", "Skills de avanço", "移動スキル自動"),
    pickRule: () => text("Regla auto", "Auto strategy", "自動選技策略", "Estratégia auto", "自動選択方針"),
    cleanMode: () => text("Modo limpio", "Clean visuals", "戰鬥清爽畫面", "Visual limpo", "スッキリ表示"),
    speed: () => text("Velocidad", "Battle speed", "戰鬥加速", "Velocidade", "戦闘速度"),
  };
  const shortLabels = {
    compact: () => text("Omitir", "Skip", "略過展示", "Pular", "表示省略"),
    autoPick: () => text("Cartas", "Cards", "選取卡片", "Cartas", "スキル"),
    autoChest: () => text("Cofre", "Chest", "選取寶箱", "Baú", "宝箱"),
    autoDeity: () => text("Deity", "Deity", "選取神祇", "Deity", "神格"),
    allowDash: () => text("Avance", "Dash", "位移技能", "Avanço", "移動技"),
    pickRule: () => `策略:${pickRuleMeta(game.pickRule).short}`,
    cleanMode: () => `畫面:${getCleanLabel ? getCleanLabel() : "標準"}`,
    speed: () => `${getSpeed()}×`,
  };
  const hints = {
    compact: text("Omite la presentación del botín; conserva los premios.", "Show drops as brief notices; keep every reward.", "略過掉落展示，改用簡短提示；獎勵照常取得。", "Mostra drops em avisos curtos; mantém os prêmios.", "報酬をそのまま獲得し、表示を短い通知にします。"),
    autoPick: text("Prioriza las habilidades enfocadas; las demás se eligen al azar.", "Prefer focused skills; otherwise choose at random.", "優先選擇已標記的技能，其餘依所選「自動選技策略」決定。", "Prioriza habilidades marcadas; senão escolhe ao acaso.", "指定したスキルを優先し、それ以外は選択方針で決めます。"),
    autoChest: text("Elige premios compatibles; los reemplazos se eligen a mano.", "Choose compatible rewards; select replacements by hand.", "自動選擇相容獎勵；需要替換現有物品時仍手動選擇。", "Escolhe prêmios compatíveis; trocas são manuais.", "適合する報酬を自動選択し、装備交換は手動で選びます。"),
    autoDeity: text("En Nv 20 la Deity va a la skill con más mejoras; en empate, a la enfocada.", "At Lv 20 the deity goes to your most-upgraded skill; a focused one wins a tie.", "Lv 20 時神祇自動放到升級次數最多的技能；同分時優先已標記的技能。", "No Nv 20 a Deity vai para a skill mais melhorada; no empate, a marcada.", "Lv 20 で神格を最も強化したスキルに付けます。同数なら指定したスキルを優先します。"),
    allowDash: text("Desactívalo para pausar cargas, saltos y teletransportes automáticos.", "Turn off to pause auto-casting dashes, charges and blinks into crowds.", "關閉時暫停自動施放衝鋒、瞬移與後跳等位移技能，避免誤衝進怪群或首領預警區。", "Desative para pausar avanços e saltos automáticos.", "オフにすると突進・瞬間移動などの自動発動を止めます。"),
    pickRule: text("Cambia la prioridad de auto habilidades y cofres.", "Cycle smart auto-pick priority.", "點擊循環切換：輸出優先 → 升滿主技 → 優先新技 → 生存優先 → 隨機預設。", "Alterna prioridade de escolha automática.", "自動選択の優先方針を切り替えます。"),
    cleanMode: text("Reduce números y efectos sin ocultar avisos de jefes.", "Reduce clutter without dimming boss warnings.", "點擊切換「標準 → 清爽 → 極簡」：精簡小字傷害並降低特效濃度，保留首領預警與自身受擊提示。", "Reduz poluição visual mantendo avisos de chefes.", "ボス警告を保ったままダメージ表示とエフェクト濃度を調整します。"),
    speed: text("Cambiar 1× → 2× → 3× → 4× → 5× → 1×", "Cycle 1× → 2× → 3× → 4× → 5× → 1×", "點擊切換 1× → 2× → 3× → 4× → 5× → 1×", "Alternar 1× → 2× → 3× → 4× → 5× → 1×", "1× → 2× → 3× → 4× → 5× → 1× の順に切り替え"),
  };
  const buttons = new Map();
  const hud = root.closest("#hud");
  hud?.classList.add("has-battle-controls");
  root.replaceChildren();
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", text("Opciones de combate", "Battle controls", "戰鬥快捷設定", "Opções de combate", "戦闘設定"));
  const autoGroup = document.createElement("div");
  autoGroup.className = "battle-auto-controls";
  autoGroup.setAttribute("role", "group");
  autoGroup.setAttribute("aria-labelledby", "battle-auto-title");
  const autoTitle = document.createElement("button");
  autoTitle.type = "button";
  autoTitle.id = "battle-auto-title";
  autoTitle.className = "battle-controls-title";
  autoTitle.setAttribute("aria-controls", "battle-auto-list");
  autoTitle.innerHTML = `<span class="battle-auto-title-label"></span><span class="battle-auto-chevron">${icon('<path d="m6 9 6 6 6-6"/>')}</span>`;
  const autoList = document.createElement("div");
  autoList.id = "battle-auto-list";
  autoList.className = "battle-auto-list";
  autoGroup.append(autoTitle, autoList);
  autoTitle.addEventListener("click", event => {
    event.stopPropagation();
    autoOpen = !autoOpen;
    try { settingsStorage?.setItem(AUTO_OPEN_KEY, autoOpen ? "1" : "0"); } catch { /* Session-only setting. */ }
    update();
  });
  for (const event of ["pointerdown", "pointerup", "dblclick"]) {
    autoTitle.addEventListener(event, e => e.stopPropagation());
  }
  autoTitle.addEventListener("keydown", event => {
    if ([" ", "Enter"].includes(event.key)) event.stopPropagation();
  });
  for (const key of battleControlKeys(game)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "battle-control";
    button.dataset.battleControl = key;
    button.title = hints[key];
    button.innerHTML = `<span class="battle-control-icon">${ICONS[key]}</span><span class="battle-control-label"></span><span class="battle-control-check" aria-hidden="true">${icon('<path d="m5 12 4 4L19 6"/>')}</span>`;
    button.addEventListener("click", event => {
      event.stopPropagation();
      if (game.state === "over" || game.player.dead) return;
      if (key === "speed") setSpeed(nextBattleSpeed(getSpeed()));
      else if (key === "compact") {
        compact = !compact;
        try { settingsStorage?.setItem(COMPACT_KEY, compact ? "1" : "0"); } catch { /* Session-only setting. */ }
      } else if (key === "allowDash") {
        setBattleAutoChoice(game, "allowDash", game.allowDash === false, settingsStorage);
      } else if (key === "pickRule") {
        const next = setBattlePickRule(game, nextPickRule(game.pickRule), settingsStorage);
        toast?.(`自動選技策略：${pickRuleMeta(next).label}`);
      } else if (key === "cleanMode") {
        cycleCleanMode?.();
      } else {
        setBattleAutoChoice(game, key, !game[key], settingsStorage);
        resolveBattleAutoChoice(game, key, { pickLevel, pickChest, closePicker });
      }
      checkpoint();
      update();
    });
    // Battle movement also listens on the page: keep control gestures local.
    for (const event of ["pointerdown", "pointerup", "dblclick"]) {
      button.addEventListener(event, e => e.stopPropagation());
    }
    button.addEventListener("keydown", event => {
      if ([" ", "Enter"].includes(event.key)) event.stopPropagation();
    });
    (key === "speed" ? root : autoList).append(button);
    buttons.set(key, button);
  }
  root.append(autoGroup);
  let signature = "";
  function update() {
    root.hidden = game.state === "over";
    const cleanLabel = getCleanLabel ? getCleanLabel() : "標準";
    const state = [compact, autoOpen, game.autoPick, game.autoChest, game.autoDeity, game.allowDash !== false, game.pickRule ?? "offense", cleanLabel, getSpeed(), game.player.dead, labels.speed()];
    const next = JSON.stringify(state);
    if (signature === next) return;
    signature = next;
    autoTitle.querySelector(".battle-auto-title-label").textContent = text("Auto", "Auto", "自動", "Auto", "自動");
    autoTitle.setAttribute("aria-expanded", String(autoOpen));
    autoTitle.title = autoOpen ? text("Ocultar opciones auto", "Hide auto options", "收合自動設定", "Ocultar opções auto", "自動設定を閉じる")
      : text("Mostrar opciones auto", "Show auto options", "展開自動設定", "Mostrar opções auto", "自動設定を開く");
    autoList.hidden = !autoOpen;
    const on = text("Sí", "On", "開", "Ligado", "オン");
    const off = text("No", "Off", "關", "Desligado", "オフ");
    for (const [key, button] of buttons) {
      const active = key === "compact" ? compact
        : key === "speed" ? getSpeed() > 1
        : key === "allowDash" ? game.allowDash !== false
        : key === "pickRule" ? normalizePickRule(game.pickRule) !== "random"
        : key === "cleanMode" ? cleanLabel !== "標準"
        : !!game[key];
      const suffix = key === "speed" ? ` ${getSpeed()}×`
        : key === "pickRule" ? `：${pickRuleMeta(game.pickRule).label}`
        : key === "cleanMode" ? `：${cleanLabel}`
        : `${text(": ", ": ", "：", ": ", "：")}${active ? on : off}`;
      const fullLabel = labels[key]() + suffix;
      button.querySelector(".battle-control-label").textContent = shortLabels[key]();
      // The speed button shows only "2×"; its accessible name still says what it is.
      button.setAttribute("aria-label", key === "speed" ? fullLabel : shortLabels[key]() + suffix);
      button.title = `${fullLabel}\n${hints[key]}`;
      button.classList.toggle("active", active);
      button.disabled = game.player.dead;
      if (key !== "speed" && key !== "pickRule" && key !== "cleanMode") button.setAttribute("aria-pressed", String(active));
    }
  }
  update();
  // Portrait phones stack the strip under the buff icons, which wrap onto more rows as buffs
  // accumulate; follow their bottom edge so the strip never covers them.
  const buffs = hud?.querySelector("#buffs");
  const clearBuffs = () => {
    if (!buffs || !hud) return;
    const hudTop = hud.getBoundingClientRect().top, rect = buffs.getBoundingClientRect();
    root.style.setProperty("--battle-controls-top", rect.height > 0 ? `${Math.ceil(rect.bottom - hudTop + 6)}px` : "0px");
  };
  let buffWatch = null;
  if (buffs && typeof ResizeObserver === "function") {
    buffWatch = new ResizeObserver(clearBuffs);
    buffWatch.observe(buffs);
    clearBuffs();
  }
  return {
    update,
    reveal(drop, done) {
      if (!compact || !canSimplifyBattleDrop(drop)) return false;
      toast(dropName(drop), drop.quality);
      drop.closed?.();
      done();
      return true;
    },
    destroy() { buffWatch?.disconnect(); root.style.removeProperty("--battle-controls-top"); root.hidden = true; root.replaceChildren(); hud?.classList.remove("has-battle-controls"); },
  };
}
