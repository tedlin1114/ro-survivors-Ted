const storageKey = 'ro-survivors-ted.chat-position.v1';
const edge = 8;

export function mountFloatingChat(button) {
  let position, drag, skipClick = false;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) position = saved;
  } catch {}

  function move(x, y) {
    const width = button.offsetWidth || 44;
    const height = button.offsetHeight || 44;
    position = {
      x: Math.max(edge, Math.min(x, innerWidth - width - edge)),
      y: Math.max(edge, Math.min(y, innerHeight - height - edge)),
    };
    button.style.left = `${position.x}px`;
    button.style.top = `${position.y}px`;
  }

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(position)); } catch {}
  }

  button.setAttribute('aria-label', '聊天，可拖曳或按方向鍵移動');
  if (position) move(position.x, position.y);
  window.addEventListener('resize', () => {
    if (position) move(position.x, position.y);
  });

  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    const rect = button.getBoundingClientRect();
    skipClick = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, moved: false };
    button.setPointerCapture(event.pointerId);
  });

  button.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    button.classList.add('chat-dragging');
    move(drag.left + dx, drag.top + dy);
  });

  function finish(event) {
    if (drag?.id !== event.pointerId) return;
    if (drag.moved) {
      skipClick = true;
      save();
    }
    drag = undefined;
    button.classList.remove('chat-dragging');
  }

  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(event, finish);
  button.addEventListener('click', event => {
    if (!skipClick || event.detail === 0) return;
    skipClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);

  const directions = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] };
  button.addEventListener('keydown', event => {
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = button.getBoundingClientRect();
    move(rect.left + direction[0], rect.top + direction[1]);
    save();
  });
}
