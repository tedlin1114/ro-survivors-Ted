const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const root = 'ro-survivors-frontend-2026-12-02/';
const source = fs.readFileSync(root + 'build/main-B5fPZH1M.js', 'utf8');

test('fixed-step simulation achieves 1–5x at different display frame rates', () => {
  const method = source.match(/advance\(e,speed=1\)\{.*?\}(?=tick\(e\))/)[0];
  for (const fps of [30, 60, 144]) {
    for (const speed of [1, 2, 3, 4, 5]) {
      const game = vm.runInNewContext('new class {stepAcc=0;time=0;' + method +
        'tick(dt){this.time+=dt}}', { Co: { STEP: 1 / 60 } });
      for (let i = 0; i < fps * 10; i++) game.advance(1 / fps, speed);
      assert.ok(Math.abs(game.time - 10 * speed) < 1 / 60);
      game.advance(30, speed); // Returning from a stalled tab stays bounded.
      assert.ok(game.time <= 10 * speed + 5 * speed / 60 + 0.001);
    }
  }
});

test('speed button cycles, resets and refuses changes after game over or in co-op', () => {
  const elements = new Map();
  const element = id => {
    if (!elements.has(id)) elements.set(id, {
      hidden: true, attrs: {}, textContent: '',
      classList: {
        add() { element(id).hidden = true; },
        remove() { element(id).hidden = false; },
      },
      setAttribute(key, value) { this.attrs[key] = value; },
    });
    return elements.get(id);
  };
  const context = vm.createContext({
    document: { getElementById: element }, hg() {}, d: s => s,
    W: { state: 'playing', coop: false }, hh: [1, 2, 3, 4, 5],
  });
  vm.runInContext(source.slice(source.indexOf('let qc=1;'), source.indexOf('const Bm=')), context);
  vm.runInContext('oW(1)', context);
  const button = element('speed-btn');
  assert.equal(button.hidden, false);
  for (const speed of [2, 3, 4, 5, 1]) {
    button.onclick();
    assert.equal(element('speed-label').textContent, 'x' + speed);
  }
  context.W.state = 'over';
  button.onclick();
  assert.equal(element('speed-label').textContent, 'x1');
  context.W.state = 'playing';
  context.W.coop = true;
  button.onclick();
  assert.equal(element('speed-label').textContent, 'x1');
  vm.runInContext('W1()', context);
  assert.equal(button.hidden, true);
  assert.equal(button.onclick, null);
  vm.runInContext('oW(99)', context);
  assert.equal(element('speed-label').textContent, 'x1');
});

test('all three extra jobs unlock in standalone with existing saves untouched', () => {
  const fn = source.match(/function dC\(a\)\{[^}]+\}/)[0];
  const save = { unlocks: ['existing'] };
  for (const standalone of [true, false]) {
    const unlocked = vm.runInNewContext(fn + ';dC', {
      isStandaloneGame: () => standalone, Pt: () => save,
    });
    for (const job of ['taekwon', 'ninja', 'gunslinger']) assert.equal(unlocked(job), standalone);
    assert.equal(unlocked('existing'), true);
    assert.equal(unlocked('unknown'), false);
  }
  assert.deepEqual(save.unlocks, ['existing']);
});

test('homepage footer has no social links and speed control is a native button', () => {
  const html = fs.readFileSync(root + 'index.html', 'utf8');
  const footer = html.slice(html.indexOf('<div class="sp-foot">'), html.indexOf('<div class="sp-top"'));
  assert.doesNotMatch(footer, /class="sp-links"|https:\/\/x\.com|class="discord"/);
  assert.match(html, /<button[^>]+id="speed-btn"[^>]+type="button"/);
});
