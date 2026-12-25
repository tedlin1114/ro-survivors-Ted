// Per-browser only. This key stays out of character exports and cloud saves.
export const TOUCH_LAYOUT_KEY = 'ro-survivors-ted.touch-layout.v1';
const controls = {
  pause: { label: '暫停', minSize: 100, minOpacity: 70, opacity: 88 },
  battle: { label: '戰鬥快捷鍵', minSize: 100, minOpacity: 45 },
  map: { label: '小地圖', minSize: 75, minOpacity: 35 },
  stick: { label: '浮動搖桿', minSize: 75, minOpacity: 35 },
};
const ids = Object.keys(controls);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const percent = (value, min, max, fallback) => Number.isFinite(value) ? clamp(value, min, max) : fallback;

function settings(id, value) {
  const spec = controls[id];
  const item = {
    size: percent(value?.size, spec.minSize, 150, 100),
    opacity: percent(value?.opacity, spec.minOpacity, 100, spec.opacity ?? 100),
  };
  // The game anchors the joystick to the first finger and handles pinch and tap itself.
  if (id !== 'stick' && Number.isFinite(value?.x) && Number.isFinite(value?.y)) {
    item.x = clamp(value.x, 0, 1);
    item.y = clamp(value.y, 0, 1);
  }
  return item;
}

export function normalizeTouchLayout(value) {
  const layout = { portrait: {}, landscape: {}, compact: value?.compact === true };
  for (const orientation of ['portrait', 'landscape']) {
    for (const id of ids) {
      const item = value?.[orientation]?.[id];
      if (item && typeof item === 'object') layout[orientation][id] = settings(id, item);
    }
  }
  return layout;
}

function loadLayout() {
  try { return normalizeTouchLayout(JSON.parse(localStorage.getItem(TOUCH_LAYOUT_KEY))); }
  catch { return normalizeTouchLayout(); }
}

function viewport(element) {
  const style = getComputedStyle(element);
  const inset = edge => parseFloat(style['padding' + edge]) || 0;
  const left = inset('Left'), top = inset('Top');
  const width = document.documentElement.clientWidth, height = document.documentElement.clientHeight;
  return {
    left, top, width: Math.max(1, width - left - inset('Right')), height: Math.max(1, height - top - inset('Bottom')),
    orientation: width > height ? 'landscape' : 'portrait',
    small: width <= 720 || height <= 500, short: height <= 500,
  };
}

// Positions are fractions of the available travel, so either edge stays anchored on resize.
function nearest(box, area, reserved) {
  const { width, height, left, top } = box;
  const xs = [left], ys = [top];
  for (const rect of reserved) {
    xs.push(rect.left - width - 5, rect.left + rect.width + 5);
    ys.push(rect.top - height - 5, rect.top + rect.height + 5);
  }
  let best = Infinity;
  for (const x of xs) for (const y of ys) {
    const l = clamp(x, 0, area.width - width), t = clamp(y, 0, area.height - height);
    const distance = (l - left) ** 2 + (t - top) ** 2;
    if (distance >= best || reserved.some(r => l < r.left + r.width + 4 && l + width + 4 > r.left &&
      t < r.top + r.height + 4 && t + height + 4 > r.top)) continue;
    best = distance;
    box.left = l;
    box.top = t;
  }
  return box;
}

export function placeTouchControls(area, profile, measured = {}, reserved = []) {
  const mapWidth = area.short ? 92 : area.small ? 112 : 140;
  const portrait = area.orientation === 'portrait' && area.small;
  const defaults = {
    pause: [46, 46, area.width - mapWidth - 54, 0],
    battle: [56, 77, portrait ? 0 : area.width - mapWidth - 64, portrait ? 100 : 52],
    map: [mapWidth, mapWidth + 24, area.width - mapWidth, 0],
    stick: [116, 116, 24, area.height - 156],
  };
  const boxes = {}, occupied = [...reserved];
  for (const id of ids) {
    const item = settings(id, profile[id]);
    const [w, h, x, y] = defaults[id];
    const rawWidth = measured[id]?.width || w, rawHeight = measured[id]?.height || h;
    const scale = Math.min(item.size / 100, area.width / rawWidth, area.height / rawHeight);
    const width = rawWidth * scale, height = rawHeight * scale;
    const left = item.x == null ? clamp(x, 0, area.width - width) : item.x * (area.width - width);
    const top = item.y == null ? clamp(y, 0, area.height - height) : item.y * (area.height - height);
    const box = { left, top, width, height, scale, opacity: item.opacity / 100 };
    boxes[id] = nearest(box, area, occupied);
    if (measured[id]?.hidden !== true) occupied.push(box);
  }
  return boxes;
}

// Use the same measured obstacles in a paused run and in its editor. From the
// title screen these nodes have no dimensions, so the preview uses phone defaults.
function hudBoxes(area, profile, nodes) {
  const measured = {};
  for (const [id, node] of Object.entries(nodes)) {
    if (node?.offsetWidth) measured[id] = { width: node.offsetWidth, height: node.offsetHeight };
    else if (node && !document.getElementById('hud').classList.contains('hidden')) measured[id] = { hidden: true };
  }
  const reserved = [...document.querySelectorAll('#timer-box, #runitems, #basic-info')]
    .filter(node => node.offsetWidth).map(node => {
      const r = node.getBoundingClientRect();
      return { left: r.left - area.left, top: r.top - area.top, width: r.width, height: r.height };
    });
  return placeTouchControls(area, profile, measured, reserved);
}

function installHud(getLayout) {
  const hud = document.getElementById('hud');
  const timer = document.getElementById('timer-box');
  const battle = document.getElementById('battle-controls');
  const map = document.getElementById('minimap');
  if (!hud || !timer || !battle || !map) return () => {};
  const toggle = document.createElement('button');
  toggle.className = 'ro-btn small ted-touch-toggle';
  toggle.type = 'button';
  toggle.hidden = true;
  toggle.setAttribute('aria-controls', 'minimap');
  timer.insertBefore(toggle, timer.querySelector('.ted-run-controls'));
  let root, folded = false;

  function apply() {
    const layout = getLayout();
    const active = root && !hud.classList.contains('hidden') && !document.body.classList.contains('in-lobby');
    const compact = !!active && layout.compact;
    toggle.hidden = !compact;
    hud.classList.toggle('ted-touch-folded', compact && folded);
    if (compact) {
      toggle.textContent = folded ? '展開資訊' : '收合資訊';
      toggle.setAttribute('aria-expanded', String(!folded));
    }
    const pause = root?.querySelector('.tc-pause'), stick = root?.querySelector('.joy-base');
    const area = root && viewport(root);
    const profile = active ? layout[area.orientation] : {};
    const nodes = { pause, battle, map };
    // Only opt into custom positioning for a customized orientation. Default and
    // desktop HUDs remain entirely under the game's responsive CSS and UI zoom.
    const custom = !!(profile.pause || profile.battle || profile.map);
    for (const node of Object.values(nodes)) node?.classList.toggle('ted-touch-position', custom);
    if (stick) {
      stick.style.setProperty('--tl-stick', profile.stick ? String(profile.stick.size / 100) : '');
      stick.style.opacity = profile.stick ? String(profile.stick.opacity / 100) : '';
    }
    if (!custom) return;
    const boxes = hudBoxes(area, profile, nodes);
    for (const [id, node] of Object.entries(nodes)) {
      if (!node) continue;
      const box = boxes[id];
      node.style.setProperty('--tl-x', area.left + box.left + 'px');
      node.style.setProperty('--tl-y', area.top + box.top + 'px');
      node.style.setProperty('--tl-scale', box.scale);
      node.style.setProperty('--tl-opacity', box.opacity);
    }
  }

  function reset() {
    folded = getLayout().compact;
    apply();
  }
  toggle.onclick = event => {
    event.stopPropagation();
    folded = !folded;
    apply();
  };
  function mount() {
    const next = document.getElementById('touch-ui');
    if (root === next) return;
    root = next;
    reset();
  }
  // The engine tears down the touch controller on every lobby / run transition.
  new MutationObserver(mount).observe(document.body, { childList: true });
  new MutationObserver(apply).observe(hud, { attributes: true, attributeFilter: ['class'] });
  const resize = new ResizeObserver(apply);
  for (const node of [hud, timer, map, battle, document.getElementById('runitems')]) {
    if (node) resize.observe(node);
  }
  window.addEventListener('resize', apply);
  mount();
  return reset;
}

function openEditor(layout, commit) {
  const dialog = document.createElement('dialog');
  dialog.id = 'ted-touch-editor';
  dialog.lang = 'zh-Hant';
  dialog.setAttribute('aria-labelledby', 'tl-title');
  dialog.innerHTML = `
    <header><strong id="tl-title">觸控配置</strong><span id="tl-direction"></span>
      <button class="ro-btn" id="tl-cancel">取消</button>
      <button class="ro-btn primary" id="tl-save">儲存</button>
    </header>
    <div class="tl-workspace">
      <div class="tl-frame">
        <div class="tl-stage" role="group" aria-label="戰鬥畫面預覽">
          <button data-control="pause">❚❚</button>
          <button data-control="battle">1×<br>自動⌄</button>
          <button data-control="map">小地圖</button>
          <button data-control="stick"><span></span></button>
        </div>
      </div>
      <section>
        <div class="tl-row">
          <select aria-label="選擇控制項">${ids.map(id => `<option value="${id}">${controls[id].label}</option>`).join('')}</select>
          <button class="ro-btn" id="tl-fold" aria-controls="tl-tools" aria-expanded="true">收合</button>
        </div>
        <div id="tl-tools">
          <p id="tl-hint"></p>
          <label>大小<input id="tl-size" type="range" max="150"><output for="tl-size"></output></label>
          <label>不透明度<input id="tl-opacity" type="range" max="100"><output for="tl-opacity"></output></label>
          <label><input id="tl-compact" type="checkbox">開戰時收合地圖與篩選</label>
          <div class="tl-row"><button class="ro-btn" id="tl-reset">全部還原預設</button><small>僅存於此裝置</small></div>
        </div>
        <div role="status"></div>
      </section>
    </div>`;
  const find = selector => dialog.querySelector(selector);
  const stage = find('.tl-stage'), frame = find('.tl-frame'), select = find('select');
  const size = find('#tl-size'), opacity = find('#tl-opacity'), compact = find('#tl-compact');
  const fold = find('#tl-fold'), tools = find('#tl-tools'), status = find('[role=status]');
  let draft = normalizeTouchLayout(layout), area, boxes, drag;
  const profile = () => draft[area.orientation];
  const selected = () => settings(select.value, profile()[select.value]);
  const buttons = [...stage.querySelectorAll('button')];

  function draw() {
    boxes = hudBoxes(area, profile(), {
      pause: document.querySelector('#touch-ui .tc-pause'),
      battle: document.getElementById('battle-controls'),
      map: document.getElementById('minimap'),
    });
    for (const button of buttons) {
      const id = button.dataset.control, box = boxes[id];
      button.setAttribute('aria-pressed', String(id === select.value));
      Object.assign(button.style, {
        left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px',
        opacity: box.opacity, fontSize: (id === 'pause' ? 18 : 14) * box.scale + 'px',
      });
    }
    const spec = controls[select.value], item = selected();
    size.min = spec.minSize;
    size.value = item.size;
    opacity.min = spec.minOpacity;
    opacity.value = item.opacity;
    for (const slider of [size, opacity]) slider.nextElementSibling.textContent = slider.value + '%';
    compact.checked = draft.compact;
    find('#tl-hint').textContent = select.value === 'stick'
      ? '搖桿會跟著手指起點出現，可調整外觀。'
      : '拖曳按鈕或點選空位移動，直橫向分開儲存。';
  }

  function resize() {
    drag = null;
    area = viewport(dialog);
    find('#tl-direction').textContent = area.orientation === 'portrait' ? '直向' : '橫向';
    const scale = Math.min(frame.clientWidth / area.width, frame.clientHeight / area.height);
    Object.assign(stage.style, {
      width: area.width + 'px', height: area.height + 'px',
      transform: `translate(-50%, -50%) scale(${scale})`,
    });
    draw();
  }

  function move(left, top) {
    const id = select.value, box = boxes[id];
    if (id === 'stick') return;
    profile()[id] = {
      ...selected(),
      x: clamp(left / Math.max(1, area.width - box.width), 0, 1),
      y: clamp(top / Math.max(1, area.height - box.height), 0, 1),
    };
    draw();
  }

  function point(event) {
    const rect = stage.getBoundingClientRect();
    return [(event.clientX - rect.left) * area.width / rect.width, (event.clientY - rect.top) * area.height / rect.height];
  }
  for (const button of buttons) {
    const id = button.dataset.control;
    button.setAttribute('aria-label', controls[id].label);
    button.onclick = () => { select.value = id; draw(); };
    button.onkeydown = event => {
      const delta = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, -5], ArrowDown: [0, 5] }[event.key];
      if (!delta) return;
      event.preventDefault();
      select.value = id;
      move(boxes[id].left + delta[0], boxes[id].top + delta[1]);
    };
  }
  stage.onpointerdown = event => {
    if (event.button !== 0 || drag) return;
    const button = event.target.closest('button');
    if (button) select.value = button.dataset.control;
    draw();
    if (select.value === 'stick') return;
    const [x, y] = point(event), box = boxes[select.value];
    drag = { id: event.pointerId, dx: button ? x - box.left : box.width / 2, dy: button ? y - box.top : box.height / 2 };
    stage.setPointerCapture(event.pointerId);
    if (!button) move(x - drag.dx, y - drag.dy);
  };
  stage.onpointermove = event => {
    if (drag?.id !== event.pointerId) return;
    const [x, y] = point(event);
    move(x - drag.dx, y - drag.dy);
  };
  stage.onpointerup = stage.onpointercancel = stage.onlostpointercapture = event => {
    if (drag?.id === event.pointerId) drag = null;
  };
  select.onchange = draw;
  size.oninput = opacity.oninput = () => {
    profile()[select.value] = { ...selected(), size: Number(size.value), opacity: Number(opacity.value) };
    draw();
  };
  compact.onchange = () => { draft.compact = compact.checked; };
  fold.onclick = () => {
    tools.hidden = !tools.hidden;
    fold.textContent = tools.hidden ? '展開' : '收合';
    fold.setAttribute('aria-expanded', String(!tools.hidden));
  };
  find('#tl-reset').onclick = () => {
    draft = normalizeTouchLayout();
    status.textContent = '直向與橫向已重設，儲存後生效。';
    draw();
  };
  find('#tl-cancel').onclick = () => dialog.close();
  find('#tl-save').onclick = () => {
    commit(draft);
    dialog.close();
  };
  // The game's Escape handler also closes Options. Keep that menu underneath us.
  dialog.onkeydown = event => event.stopPropagation();
  const resizeObserver = new ResizeObserver(resize);
  const options = document.getElementById('options');
  const watchOptions = new MutationObserver(() => {
    if (options.classList.contains('hidden')) dialog.close();
  });
  if (options) watchOptions.observe(options, { attributes: true, attributeFilter: ['class'] });
  dialog.onclose = () => {
    watchOptions.disconnect();
    resizeObserver.disconnect();
    window.removeEventListener('resize', resize);
    dialog.remove();
  };
  document.body.append(dialog);
  dialog.showModal();
  resizeObserver.observe(frame);
  window.addEventListener('resize', resize);
  resize();
}

export function installTouchLayout() {
  const body = document.getElementById('opt-body');
  if (!body || body.dataset.touchLayout) return;
  body.dataset.touchLayout = 'installed';
  let layout = loadLayout();
  const reset = installHud(() => layout);
  const launch = document.createElement('button');
  launch.type = 'button';
  launch.id = 'ted-touch-layout';
  launch.className = 'ro-btn primary';
  launch.lang = 'zh-Hant';
  launch.textContent = '編輯觸控按鈕配置';
  launch.setAttribute('aria-haspopup', 'dialog');
  launch.onclick = () => openEditor(layout, draft => {
    layout = normalizeTouchLayout(draft);
    reset();
    try {
      localStorage.setItem(TOUCH_LAYOUT_KEY, JSON.stringify(layout));
      launch.textContent = '編輯觸控按鈕配置';
    } catch {
      launch.textContent = '編輯觸控按鈕配置（無法儲存，僅本次生效）';
    }
  });
  // Options replaces its contents on tab changes, language changes and reset.
  function syncTab() {
    if (document.querySelector('#opt-tabs [data-opt-tab="controls"].active')) {
      if (!body.contains(launch)) body.prepend(launch);
    } else launch.remove();
  }
  new MutationObserver(syncTab).observe(body, { childList: true });
  syncTab();
}
