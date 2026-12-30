// Browser tests. Needs Playwright with Chromium available to require().
//   npm run e2e            against the source files
//   npm run e2e -- dist    against dist/brickmania.html, opened from disk
//   npm run e2e -- overlap runs only the tests whose name contains the word
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { serve } from '../tools/serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const dist = process.argv.includes('dist');
const server = dist ? null : await serve(0);
const URL_ = dist ? `file://${fileURLToPath(new URL('../dist/brickmania.html', import.meta.url))}` : `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const problems = [];

async function open(w, h, opts = {}, save) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...opts });
  const p = await ctx.newPage();
  p.setDefaultTimeout(8000);
  // The driver's own note that a screenshot reads pixels back is not the page's doing.
  p.on('console', m => ['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver Message') && problems.push(m.text()));
  p.on('pageerror', e => problems.push(e.stack));
  await p.goto(URL_);
  if (save) {
    await p.evaluate(s => localStorage.setItem('brickmania.save', s), JSON.stringify(save));
    await p.reload();
  }
  await p.waitForFunction(() => window.brickmania?.title?.w);
  return p;
}
const SCREENS = ['home', 'modes', 'stages', 'chaos', 'missions', 'bosses', 'lab', 'daily', 'events', 'ranks', 'duels', 'records', 'profile', 'achievements', 'collection', 'stats', 'settings', 'guide'];
// Everything open and something to claim everywhere.
const RICH = {
  v: 2, xp: 9000, name: 'Wide Name Fourt', stats: { secrets: 9, bricks: 4000, runs: 40, bestScore: 1234567 }, secrets: { potter: 1, kiln: 1 }, tele: { runs: { classic: 9, c4: 4 }, wins: { classic: 5, c4: 1 }, time: { classic: 900 }, score: { classic: 90000 }, powers: { split: 5 } },
  events: Object.fromEntries(['frost', 'neon', 'hunt', 'cosmic', 'cup'].map(id => [id, { xp: 1500, p: { win: 9, relic: 20 }, stages: { 0: 3, 1: 2, 2: 1, 3: 1 } }])),
 unlocked: 40, bosses: { mason: 1, rime: 1, lodestar: 1, watch: 1, kiln: 1 },
  done: { 'm-sweep': 1, 'm-hands': 1, 'm-thrift': 1, 'm-streak': 1, 'm-glint': 1, 'm-narrow': 1 }, shards: 5000,
};
const A = (p, fn, arg) => p.evaluate(fn, arg);
const state = p => A(p, () => ({ state: brickmania.state, screen: brickmania.screen, spec: brickmania.session?.spec }));
const click = async (p, sel) => { await p.locator(sel).first().click(); await p.waitForTimeout(40); };

async function pool(n, items, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: n }, async () => { while (queue.length) await work(queue.shift()); }));
}

const tests = {
  async 'the tower gilds a brick for every star and answers to the player'() {
    const p = await open(390, 844, { hasTouch: true });
    assert.equal(await A(p, () => brickmania.title.earned), 0);
    await A(p, () => { Object.assign(brickmania.save.data.stars, { 0: 3, 1: 1, 8: 2 }); brickmania.go('home'); });
    const gilt = await A(p, () => brickmania.title.bricks.filter(b => b.want).map(b => [b.tier, b.stage, b.star].join()));
    assert.deepEqual(gilt.sort(), ['0,0,0', '0,0,1', '0,0,2', '0,1,0', '1,0,0', '1,0,1']);
    assert.match(await p.locator('.gilded').textContent(), /6 of 120/);
    assert.equal(await A(p, () => brickmania.title.bricks.length), 120);
    await p.waitForTimeout(2600); // the entrance
    // Tap where a brick is drawn: the ball goes to that spot and knocks it out.
    const at = await A(p, () => { const t = brickmania.title; const { vp } = t.camera(); return t.bricks.map(b => t.project(vp, t.spot(b))).filter(q => q[1] > 260 && q[1] < 500).sort((a, b) => a[2] - b[2])[0]; });
    await p.touchscreen.tap(at[0], at[1]);
    assert.equal(await A(p, () => brickmania.title.rally), 1);
    await p.waitForFunction(() => brickmania.title.bricks.some(b => b.out > 0.1));
    // Nothing in the distance may ever stand between the camera and the tower.
    assert.ok(await A(p, () => ['home', 'modes', 'events', 'ranks', 'profile'].every(n => { const t = brickmania.title; t.go(n); const { dist } = t.goal(); t.go('home'); return t.far.every(m => Math.hypot(m.x, m.z) - m.w > dist + 5); })));
    // A tap beside the tower ends the rally. A drag turns it and strikes nothing.
    await p.touchscreen.tap(12, at[1]);
    assert.equal(await A(p, () => brickmania.title.rally), 0);
    const from = await A(p, () => brickmania.title.drag);
    await p.mouse.move(100, 400);
    await p.mouse.down();
    await p.mouse.move(220, 400, { steps: 4 });
    await p.mouse.up();
    assert.ok(Math.abs(await A(p, () => brickmania.title.drag) - from) > 0.5);
    assert.equal(await A(p, () => brickmania.title.rally), 0);
  },

  async 'the menus stand without WebGL'() {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage();
    p.on('pageerror', e => problems.push(e.stack));
    await p.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return kind === 'webgl2' ? null : get.call(this, kind, ...a); }; });
    await p.goto(URL_);
    await p.waitForFunction(() => window.brickmania?.title?.age > 2.4);
    const seen = await A(p, () => { const c = document.getElementById('monument'); const d = c.getContext('2d').getImageData(0, c.height * 0.45, c.width, 1).data; return new Set(Array.from({ length: c.width }, (_, i) => d.slice(i * 4, i * 4 + 3).join())).size; });
    assert.ok(seen > 5, `only ${seen} colours across the tower`);
    await click(p, '.play');
    assert.equal((await state(p)).state, 'play');
  },

  async 'no page uses red as an interface colour'() {
    const p = await open(1100, 800, {}, RICH);
    for (const s of SCREENS) {
      const red = await A(p, s => {
        brickmania.go(s);
        const bad = [];
        for (const e of document.querySelectorAll('#screen *, #head *')) {
          const c = getComputedStyle(e);
          for (const [m, r, g, b, a = 1] of [c.color, c.backgroundColor, c.backgroundImage, c.boxShadow].join().matchAll(/rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/g)) if (+a > 0.2 && r > 110 && g < r * 0.5 && b < r * 0.55) bad.push(`${e.tagName}.${e.className} ${m}`);
        }
        return bad;
      }, s);
      assert.deepEqual(red, [], s);
    }
  },

  async 'every menu button does something'() {
    const p = await open(1100, 800, { reducedMotion: 'reduce' }, RICH); // or every press waits for a page to settle
    await A(p, () => { brickmania.title.draw = () => {}; }); // drawn in software here, which only slows this long walk
    let pressed = 0;
    const look = () => A(p, () => ['screen', 'head', 'dialog', 'toasts'].map(id => document.getElementById(id).innerHTML).join() + brickmania.screen + brickmania.state + !!document.fullscreenElement + document.getElementById('dialog').open + document.getElementById('screen').scrollTop);
    const press = async (within, i, where) => {
      const b = p.locator(`${within} button`).nth(i);
      if (await b.evaluate(e => e.disabled || e.matches('[aria-selected=true], [aria-pressed=true], [aria-current]'))) return;
      const label = `${where}: ${await b.evaluate(e => e.ariaLabel || e.textContent)}`;
      const scrolls = await b.getAttribute('data-scroll');
      const before = await look();
      await b.click();
      await p.waitForTimeout(scrolls ? 900 : label.includes('Toggle') ? 250 : 15);
      // Copying and full screen answer when the browser does.
      for (let i = 0; i < 20 && await look() === before; i++) await p.waitForTimeout(25);
      assert.notEqual(await look(), before, `no effect: ${label}`);
      pressed++;
    };
    const back = (s, extra) => A(p, ([n, x]) => {
      if (document.fullscreenElement) document.exitFullscreen();
      if (brickmania.state !== 'menu') brickmania.quit();
      document.getElementById('toasts').innerHTML = '';
      brickmania.go(n, x);
    }, [s, extra]);
    for (const screen of SCREENS) {
      await back(screen);
      const n = await p.locator('#screen button').count();
      for (let i = 0; i < n && i < await p.locator('#screen button').count(); i++) {
        await press('#screen', i, screen);
        await back(screen);
      }
    }
    for (let i = 0; i < await p.locator('#head button').count(); i++) { await press('#head', i, 'header'); await back('guide'); }
    const dialogs = [['alerts', () => brickmania.acts.alerts.call(brickmania)], ['rename', () => brickmania.open('rename')], ['reset', () => brickmania.open('reset')], ['backup', () => brickmania.acts.backup.call(brickmania)], ['item', () => brickmania.open('item', { id: 'e-dust' })], ['duel', () => brickmania.open('duel', { duel: { mode: 'duel', base: { mode: 'time', seed: 4 }, score: 900, name: 'Ada' }, title: 'Time attack' })]];
    for (const [name, show] of dialogs) {
      await back('home');
      await A(p, show);
      const n = await p.locator('#dialog button').count();
      for (let i = 0; i < n; i++) {
        if (!await p.locator('#dialog[open]').count()) await A(p, show);
        if (i < await p.locator('#dialog button').count()) await press('#dialog', i, name);
        await back('home');
        await A(p, show);
      }
    }
    assert.ok(pressed > 150, `only ${pressed} buttons`);
    return `${pressed} buttons`;
  },

  async 'claims: task, shelf, mission, track and tier each pay once'() {
    const p = await open(1000, 800, {}, RICH);
    await A(p, () => { const { list } = brickmania.save.quests(); for (const q of list) brickmania.save.data.quests.p[q.id] = q.n; brickmania.go('home'); });
    const d = () => A(p, () => ({ shards: brickmania.save.data.shards, shown: +document.querySelector('.head-side .purse').textContent.replace(/\D/g, '') }));
    let last = (await d()).shards;
    const step = async (sel, pays = true) => {
      await click(p, sel);
      const now = await d();
      assert.equal(now.shown, now.shards, 'the header shows the new total');
      if (pays) assert.ok(now.shards > last, sel);
      last = now.shards;
      if (await p.locator('#dialog[open]').count()) await click(p, '#dialog [data-act=close]');
      assert.equal(await p.locator(sel).count(), 0, `${sel} is gone`);
    };
    for (const q of await A(p, () => brickmania.save.quests().list.map(x => x.id))) await step(`[data-claim="quest:${q}"]`);
    await step('[data-claim="quest:all"]');
    await step('[data-claim=day]');
    await click(p, '#head [data-go=events]');
    await step('[data-claim="mission:win"]', false);
    await step('[data-claim="track:0"]');
    await step('[data-claim="track:7"]', false);
    await A(p, () => { const s = brickmania.save; const w = Math.floor((Date.now() - new Date(2026, 0, 5)) / 6048e5); s.data.weeks[w] = 5; brickmania.go('ranks'); });
    await p.waitForSelector('[data-claim="tier:enter"]');
    await step('[data-claim="tier:enter"]');
    await p.reload();
    await p.waitForFunction(() => window.brickmania?.title?.w);
    assert.equal((await d()).shards, last, 'claims are saved');
  },

  async 'competition: bots post scores, then your run is ranked'() {
    const p = await open(1000, 800);
    await click(p, '#head [data-go=ranks]');
    await p.waitForFunction(() => document.querySelectorAll('.board li').length >= 5 && !document.querySelector('.board .bone'), null, { timeout: 60000 });
    await click(p, '#screen .go');
    assert.equal((await state(p)).spec.mode, 'weekly');
    await A(p, () => { brickmania.act(); const m = brickmania.sim; m.stats.bricks = 999; m.stats.maxCombo = 999; m.lives = 1; m.state = 'lost'; });
    await p.waitForSelector('.result', { timeout: 6000 });
    await click(p, '[data-act=quit]');
    assert.equal((await state(p)).screen, 'ranks', 'leaving returns to where the run began');
  },

  async 'duel: a shared code gives the same wall and names the winner'() {
    const p = await open(1000, 800);
    await A(p, () => { brickmania.save.data.name = 'Ada'; brickmania.start({ mode: 'time' }); brickmania.act(); brickmania.sim.score = 1500; brickmania.sim.timeLeft = 0.01; });
    const wall = () => A(p, () => brickmania.sim.bricks.map(b => b.type + b.x + b.y).join());
    const first = await A(p, () => brickmania.session.cfg.seed);
    const bricks = await wall();
    await p.waitForSelector('.result', { timeout: 6000 });
    await click(p, '[data-act=share]');
    const code = await p.locator('#s-code').inputValue();
    assert.ok(await p.locator('#dialog img').evaluate(i => i.naturalWidth === 1200 && i.src.length > 20000), 'the picture is drawn');
    const [file] = await Promise.all([p.waitForEvent('download'), click(p, '[data-act=save]')]);
    assert.equal(file.suggestedFilename(), 'brickmania.png');
    // The same button inside a Claude artifact, where only its own save call works.
    const kept = await A(p, async () => {
      const got = [];
      window.claude = { use: async () => null };
      await brickmania.acts.save.call(brickmania);
      got.push(document.querySelector('.toast.bad') !== null);
      brickmania.saver = { save: async r => { got.push(r.filename, r.data.size > 20000); } };
      await brickmania.acts.save.call(brickmania);
      delete window.claude;
      return got;
    });
    assert.deepEqual(kept, [true, 'brickmania.png', true]);
    await click(p, '#dialog [data-act=close]');
    await click(p, '[data-act=quit]');
    await click(p, '#head [data-go=ranks]');
    await click(p, '[data-go=duels]');
    await p.locator('form[data-form=duel] input').fill('BM-nope');
    await p.keyboard.press('Enter');
    assert.match(await p.locator('#code-note').textContent(), /does not work/);
    await p.locator('form[data-form=duel] input').fill(code);
    await p.keyboard.press('Enter');
    await click(p, '#dialog .go');
    assert.equal(await A(p, () => brickmania.session.cfg.seed), first);
    assert.equal(await wall(), bricks);
    await A(p, () => { brickmania.act(); brickmania.sim.score = 9000; brickmania.sim.timeLeft = 0.01; });
    await p.waitForSelector('text=Duel won', { timeout: 6000 });
  },

  async 'secrets, dialogs and the keyboard'() {
    const p = await open(1000, 800);
    for (const k of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight']) await p.keyboard.press(k);
    await p.waitForSelector('#dialog[open]');
    assert.ok(await A(p, () => brickmania.save.data.owned['t-ghost']));
    await p.keyboard.press('Escape');
    assert.deepEqual([await p.locator('#dialog[open]').count(), (await state(p)).screen], [0, 'home'], 'Escape closes only the dialog');
    await A(p, () => brickmania.title.onRally(10));
    assert.ok(await A(p, () => brickmania.save.data.secrets.kiln && document.getElementById('dialog').open));
    await p.mouse.click(4, 400);
    assert.equal(await p.locator('#dialog[open]').count(), 0, 'a click outside closes it');
    await click(p, '.plate');
    await click(p, '[data-act=rename]');
    await p.keyboard.type('Pa <i>p');
    await p.keyboard.press('Enter');
    assert.equal(await A(p, () => brickmania.save.data.name), 'Pa ip');
    assert.match(await p.locator('.plate').textContent(), /Pa ip/);
    await p.keyboard.press('Escape');
    assert.equal((await state(p)).screen, 'home');
    // Every control on each page can be reached and shows where the focus is.
    for (const s of ['home', 'collection', 'settings']) {
      await A(p, n => brickmania.go(n), s);
      await p.waitForTimeout(90);
      const want = await p.locator('button:visible:enabled, input:visible').count();
      const seen = new Set();
      for (let i = 0; i < want + 8; i++) {
        await p.keyboard.press('Tab');
        const [id, ring] = await A(p, () => { const e = document.activeElement; const all = [...document.querySelectorAll('button, input')]; return [all.indexOf(e), getComputedStyle(e).outlineStyle]; });
        if (id >= 0) { seen.add(id); assert.equal(ring, 'solid', `${s} focus ring`); }
      }
      assert.equal(seen.size, want, `${s}: reachable by Tab`);
    }
  },

  async 'text is readable and touch targets are large enough'() {
    const p = await open(390, 844, { hasTouch: true }, RICH);
    const bad = [];
    for (const s of SCREENS) {
      await A(p, n => brickmania.go(n), s);
      bad.push(...(await A(p, () => {
        const out = [];
        const rgb = c => (c.match(/[\d.]+/g) ?? [0, 0, 0, 0]).map(Number);
        const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const behind = e => { // solid colour under an element, blending see-through layers
          const layers = [];
          for (let n = e; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); const a = c[3] ?? 1; if (a > 0) layers.push([c, a]); if (a >= 1) break; }
          let base = [42, 9, 20];
          for (const [c, a] of layers.reverse()) base = base.map((v, i) => v * (1 - a) + c[i] * a);
          return base;
        };
        for (const e of document.querySelectorAll('#screen *, #head *')) {
          if (!e.checkVisibility()) continue;
          const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
          const cs = getComputedStyle(e);
          if (own && !e.closest(':disabled, .banner, .event-head, .sr')) {
            const a = lum(rgb(cs.color)); const b = lum(behind(e));
            const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.6 && +cs.fontWeight >= 700);
            if (r < (big ? 3 : 4.5)) out.push(`contrast ${r.toFixed(1)}: "${e.textContent.slice(0, 24)}"`);
            if (parseFloat(cs.fontSize) < 13) out.push(`small text: "${e.textContent.slice(0, 24)}"`);
          }
          if (e.matches('button, input')) {
            const q = e.getBoundingClientRect();
            if (q.height < 43.5 || q.width < 40) out.push(`small target ${Math.round(q.width)}x${Math.round(q.height)}: ${e.ariaLabel || e.textContent.slice(0, 20)}`);
            if (!e.textContent.trim() && !e.ariaLabel && !e.getAttribute('aria-labelledby') && !e.labels?.length) out.push(`no name: ${e.outerHTML.slice(0, 60)}`);
          }
        }
        return [...new Set(out)];
      })).map(b => `${s}: ${b}`));
    }
    assert.deepEqual(bad, []);
  },

  async 'mouse, keyboard, pause and restart'() {
    const p = await open(1200, 800);
    await click(p, '.play');
    const box = await p.locator('#field').boundingBox();
    await p.mouse.move(box.x + box.width * 0.25, box.y + 500);
    await p.waitForTimeout(250);
    assert.ok(Math.abs(await A(p, () => brickmania.sim.paddle.x) - 180) < 6, 'paddle follows the mouse');
    assert.ok(await p.locator('#intro').isVisible());
    await p.mouse.down(); await p.mouse.up();
    assert.ok(await A(p, () => brickmania.sim.started && document.getElementById('intro').hidden), 'click launches');
    await p.keyboard.down('ArrowRight');
    await p.waitForFunction(() => brickmania.sim.paddle.x > 400, null, { timeout: 8000 });
    await p.keyboard.up('ArrowRight');
    await p.keyboard.press('Escape');
    const t = await A(p, () => brickmania.sim.clock);
    await p.waitForTimeout(250);
    assert.equal(await A(p, () => brickmania.sim.clock), t, 'time stops while paused');
    await click(p, '#screen [data-go=settings]');
    assert.equal(await p.locator('[data-act=ask-reset]').count(), 0);
    await click(p, '[data-back]');
    assert.equal((await state(p)).screen, 'pause');
    await click(p, '[data-act=resume]');
    await p.waitForTimeout(120);
    assert.ok(await A(p, () => brickmania.sim.clock) > t, 'time resumes');
    await A(p, () => { const s = brickmania.sim; s.score = 777; s.heat = 100; s.power('shield'); s.power('shield'); if (s.balls[0].stuck) brickmania.act(); });
    await p.locator('#heat').click({ force: true }); // it pulses when full
    assert.ok(await A(p, () => brickmania.sim.mania > 0), 'heat button triggers Mania');
    await click(p, '#pause');
    await click(p, '[data-act=restart]');
    assert.deepEqual(await A(p, () => { const s = brickmania.sim; return [s.score, s.heat, s.mania, s.started, s.lives, s.balls.length, brickmania.state]; }), [0, 0, 0, false, 3, 1, 'play']);
    await A(p, () => window.dispatchEvent(new Event('blur')));
    assert.equal((await state(p)).state, 'pause', 'losing focus pauses');
    await click(p, '[data-act=quit]');
    assert.deepEqual([(await state(p)).screen, await p.locator('#stage').isVisible()], ['home', false]);
  },

  async 'touch: drag moves, tap launches'() {
    const p = await open(390, 844, { hasTouch: true, isMobile: true });
    await p.locator('.play').tap();
    await p.waitForTimeout(80);
    const cdp = await p.context().newCDPSession(p);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const x0 = await A(p, () => brickmania.sim.paddle.x);
    await touch('touchStart', 200, 740);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', 200 + i * 8, 740); await p.waitForTimeout(16); }
    await p.waitForTimeout(300);
    await touch('touchEnd');
    assert.ok(await A(p, () => brickmania.sim.paddle.x) > x0 + 80, 'drag moves the paddle');
    assert.equal(await A(p, () => brickmania.sim.started), false, 'a drag does not launch');
    await p.touchscreen.tap(200, 740);
    assert.equal(await A(p, () => brickmania.sim.started), true, 'a tap launches');
    // Swings: a second finger acts on contact, a flick up does the same for one thumb.
    const swings = () => A(p, () => brickmania.sim.stats.swings);
    const rest = () => A(p, () => { const s = brickmania.sim; s.balls[0].y = 500; s.paddle.swingT = s.paddle.whiffT = 0; });
    const fingers = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
    await rest();
    await fingers('touchStart', [200, 740]);
    await fingers('touchStart', [200, 740], [300, 700]);
    assert.equal(await swings(), 1, 'a second finger swings while the first still holds');
    await fingers('touchEnd');
    await rest();
    await fingers('touchStart', [200, 740]);
    for (const y of [728, 712, 698]) await fingers('touchMove', [200, y]);
    assert.equal(await swings(), 2, 'a flick up swings once');
    await fingers('touchEnd');
    assert.equal(await swings(), 2, 'and letting go does not swing again');
    await p.locator('#pause').tap();
    assert.equal((await state(p)).state, 'pause');
  },

  async 'a Strike timed with the real key lands, and the results say so'() {
    const p = await open(1000, 760);
    await A(p, () => brickmania.start({ mode: 'classic', level: 1 }));
    await p.keyboard.press('Space');
    // Press Space for real, at the moment the page says the rim is lit.
    await A(p, () => { const s = brickmania.sim; Object.assign(s.balls[0], { x: 366, y: 560, vx: 0, vy: 480 }); s.target = s.paddle.x = 360; });
    await p.waitForFunction(() => { const s = brickmania.sim; const b = s.balls[0]; return b.vy > 0 && (866 - b.y) / b.vy < 0.13; }, null, { polling: 'raf' });
    await p.keyboard.press('Space');
    await p.waitForFunction(() => brickmania.sim.stats.touches === 1);
    await p.waitForTimeout(100);
    assert.deepEqual(await A(p, () => { const { strikes, perfects } = brickmania.sim.stats; return [strikes, perfects]; }), [1, 1]);
    await p.waitForFunction(() => brickmania.sim.stats.bestRun >= 6, null, { timeout: 5000 });
    await A(p, () => { const s = brickmania.sim; for (let i = 0; i < 9 && s.state === 'play'; i++) for (const b of s.bricks) if (b.alive) s.damage(b, 9, 'laser'); });
    await p.waitForSelector('.medals', { timeout: 6000 });
    assert.ok(await p.locator('.coach').textContent());
    for (const [w, h] of [[1000, 760], [390, 844], [320, 568]]) {
      await p.setViewportSize({ width: w, height: h });
      const box = await p.locator('text=Next stage').boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= h, `the next step is on screen at ${w}×${h}`);
    }
  },

  async 'win, next stage, lose, retry, saved progress'() {
    const p = await open(1000, 760);
    await click(p, '.play');
    await A(p, () => { const s = brickmania.sim; brickmania.act(); for (const b of s.bricks) if (b.alive) s.damage(b, 9, 'laser'); });
    await p.waitForSelector('.medals', { timeout: 6000 });
    await p.waitForTimeout(1100);
    const shown = await p.locator('#r-score').textContent();
    assert.equal(shown, await A(p, () => brickmania.save.data.best.c0.toLocaleString('en')), 'final score matches the save');
    await click(p, 'text=Next stage');
    assert.deepEqual((await state(p)).spec, { mode: 'classic', level: 1 });
    await A(p, () => { brickmania.act(); brickmania.sim.lives = 1; brickmania.sim.balls[0].y = 2000; });
    await p.waitForSelector('text=Game over', { timeout: 6000 });
    await click(p, '[data-act=restart]');
    assert.deepEqual(await A(p, () => [brickmania.sim.lives, brickmania.sim.state]), [3, 'play']);
    await p.reload();
    await p.waitForFunction(() => window.brickmania?.title?.w);
    await A(p, () => brickmania.go('stages'));
    assert.match(await p.locator('.land .now').getAttribute('aria-label'), /^Stage 2,/);
  },

  async 'collection, settings and reset persist'() {
    const p = await open(900, 700, {}, RICH);
    const loaded = () => p.waitForFunction(() => window.brickmania?.title?.w);
    await click(p, '#head [data-go=profile]');
    await click(p, '[data-go=collection]');
    await click(p, '[data-act=item][data-arg=cobalt]');
    await p.waitForTimeout(300);
    await A(p, () => brickmania.save.grant()); // settle what the seeded save had already earned
    const had = await A(p, () => brickmania.save.data.shards);
    assert.ok(await p.locator('#preview').evaluate(c => c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some(v => v)), 'the preview is drawn before buying');
    await click(p, '#dialog [data-act=buy]');
    await click(p, '#dialog [data-act=wear]');
    assert.deepEqual(await A(p, () => [brickmania.save.data.look.paddle, brickmania.renderer.skin.id]), ['cobalt', 'cobalt']);
    const left = await A(p, () => brickmania.save.data.shards);
    assert.equal(left, had - 120);
    await click(p, '[aria-label=Settings]');
    await p.locator('#music').fill('0.2');
    await click(p, '#shake');
    await p.reload();
    await loaded();
    assert.deepEqual(await A(p, () => { const d = brickmania.save.data; return [d.look.paddle, d.settings.music, d.settings.shake, brickmania.audio.vol.music, brickmania.renderer.shakeOn]; }), ['cobalt', 0.2, false, 0.2, false]);
    await click(p, '[aria-label=Settings]');
    await click(p, '[data-act=ask-reset]');
    assert.equal(await A(p, () => brickmania.save.data.shards), left, 'one press only asks');
    await click(p, '#dialog [data-act=reset]');
    assert.deepEqual(await A(p, () => [brickmania.save.data.shards, brickmania.save.data.unlocked, brickmania.save.data.settings.music]), [0, 1, 0.2]);
  },

  async 'a damaged save starts fresh and says so'() {
    const p = await open(900, 700);
    await A(p, () => localStorage.setItem('brickmania.save', '{"v":2,"xp":'));
    await p.reload();
    await p.waitForSelector('.toast.bad');
    assert.equal(await A(p, () => localStorage.getItem('brickmania.save.unreadable')), '{"v":2,"xp":');
    await click(p, '.play');
    assert.equal((await state(p)).state, 'play');
  },

  async 'no overlap or overflow at any size'() {
    const all = [];
    const sizes = [[320, 568], [360, 740], [390, 844], [768, 1024], [1024, 768], [844, 390], [667, 375], [1280, 720], [1920, 1080], [720, 900]];
    await pool(2, sizes, async ([w, h]) => {
      const p = await open(w, h, {}, RICH);
      const DIALOGS = ['alerts', 'rename', 'reset', 'backup', 'item', 'reveal'];
      for (const s of [...SCREENS, ...DIALOGS]) {
        await A(p, ([n, isDialog]) => {
          if (!isDialog) return brickmania.go(n);
          const save = brickmania.save;
          brickmania.open(n, { alerts: brickmania.alerts, code: save.exportCode(), id: 'a-moss', title: 'New piece', got: { ...save.grant({ item: 'gold' }), items: ['gold', 'f-week', 'a-moss'].map(id => ({ id, kind: 'paddle', name: 'A fairly long name', rarity: 'legend' })) } });
        }, [s, DIALOGS.includes(s)]);
        const bad = await A(p, () => {
          const root = document.getElementById(document.getElementById('dialog').open ? 'dialog' : 'screen');
          const out = root.scrollWidth > root.clientWidth ? ['screen scrolls sideways'] : [];
          // In the wide gallery only one window is open; its words must fit it.
          const opened = root.querySelector('.portals .portal');
          if (opened && opened.querySelector('.in').offsetWidth > opened.offsetWidth) out.push('the open window clips its words');
          for (const e of [...root.querySelectorAll('button, h2, h3, b, p, small, li, input'), ...document.querySelectorAll('#head button, #head b')]) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline' && !e.closest('.plate, .sr, #head .icon') && !(innerWidth >= 960 && e.matches('.portals .portal'))) out.push(`${e.tagName} "${e.textContent.slice(0, 30)}"`);
          return out;
        });
        all.push(...bad.map(b => `${w}x${h} ${s}: ${b}`));
      }
      for (const spec of [{ mode: 'classic', level: 30 }, { mode: 'challenge', id: 'glint' }, { mode: 'boss', id: 'gauntlet' }, { mode: 'event', id: 'cup', stage: 4 }, { mode: 'weekly', week: 51 }]) {
        await A(p, s => { brickmania.start(s); const m = brickmania.sim; m.score = 1234567; m.combo = 60; m.lives = 5; for (const k of ['wide', 'laser', 'grip', 'slow', 'shield']) m.power(k); }, spec);
        await p.waitForTimeout(150);
        const bad = await A(p, () => {
          const r = id => document.getElementById(id).getBoundingClientRect();
          const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          const ids = ['h-title', 'h-score', 'h-progress', 'h-lives', 'h-extra', 'pause', 'heat', 'h-fx'];
          const out = [];
          const f = r('field');
          ids.forEach((a, i) => {
            const x = r(a);
            if (!x.width) return;
            if (hit(x, f)) out.push(`${a} over field`);
            if (x.left < -1 || x.right > innerWidth + 1 || x.top < -1 || x.bottom > innerHeight + 1) out.push(`${a} off screen`);
            for (const b of ids.slice(i + 1)) if (r(b).width && hit(x, r(b))) out.push(`${a} over ${b}`);
          });
          if (f.left < 0 || f.right > innerWidth || f.bottom > innerHeight) out.push('field off screen');
          return out;
        });
        all.push(...bad.map(b => `${w}x${h} ${spec.mode}: ${b}`));
      }
      await p.context().close();
    });
    assert.deepEqual(all, []);
    return `${sizes.length} sizes`;
  },

  async 'every stage and mode render while playing'() {
    const p = await open(900, 700, {}, RICH);
    const n = await A(p, async () => {
      const specs = [...Array(40)].map((_, level) => ({ mode: 'classic', level }));
      for (const id of ['sweep', 'hands', 'glint', 'blackout', 'sky', 'mania']) specs.push({ mode: 'challenge', id });
      for (const id of ['moon', 'hole', 'decks', 'swarm', 'wheel', 'loop']) specs.push({ mode: 'lab', id });
      for (const id of ['mason', 'rime', 'lodestar', 'watch', 'kiln', 'gauntlet']) specs.push({ mode: 'boss', id });
      for (const id of ['frost', 'neon', 'hunt', 'cosmic', 'cup']) for (let stage = 0; stage < 5; stage++) specs.push({ mode: 'event', id, stage });
      for (let week = 51; week < 56; week++) specs.push({ mode: 'weekly', week });
      specs.push({ mode: 'secret', id: 'kiln' }, { mode: 'boss', id: 'potter' }, { mode: 'duel', base: { mode: 'classic', level: 3 }, score: 500, name: 'Ada' });
      specs.push({ mode: 'endless' }, { mode: 'time' }, { mode: 'daily', key: '2027-01-05' }, { mode: 'chaos', seed: 4 });
      for (let d = 1; d < 8; d++) specs.push({ mode: 'mystery', key: `2027-01-0${d}` });
      for (const s of specs) {
        brickmania.start(s);
        const m = brickmania.sim;
        brickmania.act();
        for (const k of ['split', 'laser', 'giant', 'blast', 'magnet']) m.power(k);
        m.heat = 100;
        for (let i = 0; i < 360; i++) {
          m.setTarget(m.balls[0]?.x ?? 360);
          if (i === 200) brickmania.act();
          m.update(1 / 120);
          brickmania.drain(m);
          brickmania.renderer.update(1 / 120);
          if (i % 12 === 0) brickmania.renderer.draw(m, 0.004);
        }
        await new Promise(requestAnimationFrame);
      }
      brickmania.quit();
      return specs.length;
    });
    return `${n} runs`;
  },

  async 'every place is painted by the graphics chip, and by hand without one'() {
    const p = await open(360, 640, {}, RICH);
    const bad = await A(p, async () => {
      const { living } = brickmania;
      const { vista } = living;
      const copy = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      const look = () => { const { width: w, height: h } = living.canvas; copy.canvas.width = w; copy.canvas.height = h; copy.drawImage(living.canvas, 0, 0); const d = copy.getImageData(0, 0, w, h).data; let sum = 0; const seen = new Set(); for (let i = 0; i < d.length; i += 4 * 97) { sum += d[i] + d[i + 1] + d[i + 2]; seen.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4)); } return { mean: sum / (d.length / (4 * 97)) / 3, colors: seen.size }; };
      const out = [];
      living.resize(240, 420, 1);
      for (const on of [true, false]) for (const [id, n] of [['town', 10], ['ascent', 1], ['clockwork', 1], ['carnival', 1], ['theatre', 1], ['office', 1], ['phosphor', 1], ['glasshouse', 1], ['tent', 1]]) for (let world = 0; world < n; world++) {
        vista.on = on;
        living.set(id, world, 3);
        living.draw();
        const { mean, colors } = look();
        // Dark enough to play in front of, and never empty.
        if (vista.on !== on || colors < 16 || (on && (mean < 8 || mean > 125))) out.push([on, id, world, Math.round(mean), colors, vista.on]);
        if (vista.gl.getError()) out.push(['gl error', id, world]);
      }
      vista.on = true;
      while (vista.ease());
      if (vista.level !== 2) out.push('levels');
      vista.on = false;
      return out;
    });
    assert.deepEqual(bad, []);
  },

  async 'the paddle stays under the finger in slow motion and while the picture is held'() {
    const p = await open(390, 844, { hasTouch: true });
    const bad = await A(p, async () => {
      brickmania.start({ mode: 'classic', level: 2 });
      brickmania.act();
      const { sim, renderer, layout } = brickmania;
      const frame = () => new Promise(requestAnimationFrame);
      const send = (type, x) => window.document.getElementById('stage').dispatchEvent(new PointerEvent(type, { pointerId: 7, pointerType: 'touch', clientX: x, clientY: 600, bubbles: true }));
      const out = [];
      await frame();
      send('pointerdown', 200);
      let at = 200;
      for (const [slow, stop] of [[0, 0], [9, 0], [0, 9]]) for (const x of [240, 180, 215, 200]) {
        Object.assign(renderer, { slow, stop });
        const from = sim.paddle.x;
        const want = Math.max(sim.paddle.w / 2, Math.min(720 - sim.paddle.w / 2, from + ((x - at) / layout.fw) * 720 * brickmania.save.data.settings.sens));
        send('pointermove', x);
        at = x;
        await frame();
        await frame();
        if (Math.abs(sim.paddle.x - want) > 1) out.push([slow, stop, x, sim.paddle.x, want]);
      }
      Object.assign(renderer, { slow: 0, stop: 0 });
      send('pointerup', 200);
      return out;
    });
    assert.deepEqual(bad, []);
  },

  async 'Chaos Run: choose, leave, carry on, and meet the boss'() {
    const p = await open(1000, 760);
    await A(p, () => { brickmania.go('chaos'); });
    await click(p, '#screen .btn.go');
    const clear = () => A(p, () => { brickmania.act(); const m = brickmania.sim; for (const b of m.bricks) if (b.type !== 'steel') b.alive = false; m.remaining = 0; });
    await clear();
    await p.waitForSelector('.draft');
    assert.equal(await p.locator('.perk').count(), 3);
    await click(p, '.perk');
    assert.deepEqual(await A(p, () => [brickmania.state, brickmania.sim.boardIndex, Object.keys(brickmania.sim.perks).length]), ['play', 1, 1]);
    await clear();
    await p.waitForSelector('.draft');
    await click(p, '[data-act=quit]');
    assert.equal((await state(p)).screen, 'chaos');
    await p.reload();
    await p.waitForFunction(() => window.brickmania?.title?.w);
    await A(p, () => { brickmania.go('chaos'); });
    await click(p, '[data-act=resume-run]');
    await p.waitForSelector('.draft');
    await click(p, '.perk');
    assert.equal(await A(p, () => brickmania.sim.boss?.id), 'fortress');
    await p.waitForFunction(() => document.getElementById('h-label').textContent.includes('Stage 3 of 12'));
    await A(p, () => { brickmania.sim.lives = 1; brickmania.sim.lose?.('x'); brickmania.sim.state = 'lost'; });
    await p.waitForFunction(() => brickmania.state === 'result');
    assert.match(await p.locator('#screen h2').textContent(), /Stage 3 of 12/);
    assert.equal(await A(p, () => brickmania.save.data.run), '');
    await p.context().close();
  },

  async 'mystery: hints appear one at a time, and finding it says so'() {
    const p = await open(1000, 760);
    await A(p, () => { brickmania.go('daily'); });
    await click(p, '[data-act=hint]');
    assert.equal(await p.locator('.hints p').count(), 1);
    await click(p, '#screen .btn.teal');
    await A(p, () => { brickmania.act(); brickmania.sim.solve(); });
    await p.waitForFunction(() => /You found it/.test(document.getElementById('toasts').textContent));
    await A(p, () => { brickmania.sim.state = 'won'; });
    await p.waitForSelector('.result .answer');
    await A(p, () => { brickmania.quit(); });
    assert.match(await p.locator('#screen').textContent(), /Solved with 1 hint/);
    await p.context().close();
  },

  async 'places: every mode has its own scenery, bricks, sound and curtain, which never blocks'() {
    const p = await open(1000, 760, {}, RICH);
    const specs = [{ mode: 'classic', level: 3 }, { mode: 'endless', seed: 2 }, { mode: 'time', seed: 2 }, { mode: 'chaos', seed: 2 }, { mode: 'boss', id: 'rime' }, { mode: 'challenge', id: 'sweep' }, { mode: 'lab', id: 'hole', seed: 2 }, { mode: 'daily', key: '2027-01-05' }, { mode: 'mystery', key: '2027-01-05' }];
    const seen = [];
    for (const spec of specs) {
      seen.push(await A(p, async s => {
        brickmania.quit();
        brickmania.start(s);
        const a = brickmania;
        const top = document.elementFromPoint(500, 380); // what a tap would reach, with the curtain still drawn
        const c = document.getElementById('scene');
        const look = () => c.toDataURL('image/jpeg', 0.5);
        const one = look();
        a.act();
        for (let i = 0; i < 8; i++) { a.living.s.t += 0.4; a.living.draw(); }
        return { place: document.body.dataset.place, brick: a.renderer.uni.brick, voice: a.audio.voice, track: a.audio.track, wipe: document.getElementById('wipe').className, moves: look() !== one, free: !top.closest('#wipe'), started: a.sim.started };
      }, spec));
    }
    for (const k of ['place', 'brick', 'voice', 'wipe']) assert.equal(new Set(seen.map(x => x[k])).size, specs.length, k);
    for (const x of seen) assert.ok(x.moves && x.free && x.started, JSON.stringify(x));
    await A(p, () => { brickmania.quit(); brickmania.go('modes'); });
    assert.equal(await p.locator('[data-live]').count(), 8, 'every mode card is a window onto its place');
    await p.context().close();
  },

  async 'surprises are announced, bosses arrive, suffer and fall, and reduced motion is kept'() {
    const p = await open(1000, 760);
    const said = await A(p, async () => {
      const a = brickmania;
      a.pause = () => {};
      const out = {};
      for (const [spec, ids] of [[{ mode: 'classic', level: 4 }, ['golden', 'cat']], [{ mode: 'endless', seed: 3 }, ['meteors', 'balloon']], [{ mode: 'time', seed: 5 }, ['freeze', 'hour', 'cuckoo']], [{ mode: 'chaos', seed: 9 }, ['mono', 'wild', 'troupe', 'moon']], [{ mode: 'boss', id: 'mason' }, ['roses', 'spotlight']], [{ mode: 'challenge', id: 'sweep' }, ['draft']], [{ mode: 'lab', id: 'hole', seed: 1 }, ['surge', 'slowlight']]]) {
        a.start(spec);
        const m = a.sim;
        a.act();
        if (m.timeLeft !== null) m.timeLeft = 80;
        for (const id of ids) {
          Object.assign(m.balls[0], { x: 360, y: 700, vx: 60, vy: -200 });
          Object.assign(m.surprise, { pool: [id], last: '', t: 0 });
          m.guests.length = 0;
          a.renderer.banner = null;
          m.update(1 / 120);
          a.drain(m);
          out[id] = a.renderer.banner?.text;
          for (let i = 0; i < 90; i++) { m.update(1 / 120); a.drain(m); a.renderer.update(1 / 120); if (i % 9 === 0) a.renderer.draw(m, 0); }
        }
      }
      return out;
    });
    assert.equal(Object.values(said).filter(Boolean).length, 16, JSON.stringify(said));
    await A(p, () => { brickmania.start({ mode: 'boss', id: 'mason' }); brickmania.act(); });
    await p.waitForFunction(() => /faster/.test(brickmania.renderer.speech?.line ?? ''));
    await A(p, () => { const b = brickmania.sim.boss; b.hurt(10, b.x, b.y); });
    await p.waitForFunction(() => /mortar/.test(brickmania.renderer.speech?.line ?? ''));
    await A(p, () => { const b = brickmania.sim.boss; b.hurt(99, b.x, b.y); });
    await p.waitForFunction(() => document.getElementById('stage').dataset.end === 'won' && brickmania.renderer.banner?.tier === 3);
    await p.waitForSelector('.result', { timeout: 6000 });
    await p.context().close();

    const q = await open(390, 844, { reducedMotion: 'reduce', hasTouch: true });
    await A(q, () => { brickmania.start({ mode: 'time', seed: 2 }); });
    assert.deepEqual(await A(q, () => {
      const a = brickmania;
      a.living.wave(10, 10);
      a.renderer.say('Test', '#fff', 60, 3);
      return [document.getAnimations().length, getComputedStyle(document.getElementById('wipe')).visibility, a.living.calm, a.living.s.waves.length, a.renderer.slow, a.renderer.shakeOn];
    }), [0, 'hidden', true, 0, 0, false]);
    await q.context().close();
  },

  async 'Android app: Back, saving, sharing and copying go through the phone'() {
    const p = await open(412, 918, { hasTouch: true, isMobile: true });
    await A(p, () => {
      window.calls = [];
      window.BrickApp = { leave: () => calls.push('leave'), save: s => calls.push(`save ${atob(s).slice(1, 4)}`), share: (t, s) => calls.push(`share ${/duel code/.test(t)} ${atob(s).slice(1, 4)}`), copy: t => calls.push(`copy ${t.length > 5}`) };
    });
    const back = () => A(p, () => { brickmania.back(); return [brickmania.state, brickmania.screen, document.getElementById('dialog').open]; });
    await A(p, () => brickmania.go('settings'));
    assert.equal(await p.locator('[data-act=fullscreen]').count(), 0, 'the app is always full screen');
    assert.deepEqual((await back()).slice(0, 2), ['menu', 'home']);
    await A(p, () => { brickmania.start({ mode: 'classic', level: 0 }); brickmania.act(); });
    assert.deepEqual((await back()).slice(0, 2), ['pause', 'pause']);
    assert.equal((await back())[0], 'play');
    await A(p, () => { const s = brickmania.sim; for (const b of s.bricks) if (b.alive) s.damage(b, 9, 'laser'); });
    await p.waitForSelector('.medals', { timeout: 6000 });
    await A(p, () => { brickmania.shut(); });
    await click(p, '[data-act=share]');
    for (const act of ['save', 'send', 'copy']) await click(p, `#dialog [data-act=${act}]`);
    assert.equal((await back())[2], false, 'Back closes a dialog first');
    assert.equal((await back())[0], 'menu');
    while ((await state(p)).screen !== 'home') await back();
    assert.deepEqual(await A(p, () => calls), ['save PNG', 'share true PNG', 'copy true'], 'nothing left the app early');
    await back();
    assert.equal(await A(p, () => calls.at(-1)), 'leave');
    await p.context().close();
  },

  async 'rewards open in their own ways'() {
    const p = await open(900, 700, {}, RICH);
    const kind = () => A(p, () => document.querySelector('#dialog .show')?.className.match(/s-(\w+)/)?.[1]);
    await click(p, '[data-claim=day]');
    assert.equal(await kind(), 'pot');
    await A(p, () => { brickmania.shut(); brickmania.discover('code'); });
    assert.equal(await kind(), 'secret');
    await A(p, () => { const a = brickmania; a.shut(); a.award({ shards: 5, xp: 0, items: [], levels: [4], unlocked: [], to: { level: 4 } }, 'Up'); });
    assert.equal(await kind(), 'level');
    await A(p, () => { const a = brickmania; a.shut(); a.save.data.owned = new Proxy({}, { get: () => 1 }); a.award({ shards: 0, xp: 0, items: [{ id: 'gold', kind: 'paddle', name: 'Gold', rarity: 'legend' }], levels: [], unlocked: [] }, 'x', { kind: 'chest' }); });
    assert.deepEqual([await kind(), await p.locator('#dialog h2').textContent()], ['set', 'Set complete']);
    await p.context().close();
  },

  async 'heavy frames are cheap and memory is stable'() {
    const p = await open(1280, 800, {}, RICH);
    const cdp = await p.context().newCDPSession(p);
    const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1e6; };
    const cycle = n => A(p, async n => {
      for (let i = 0; i < n; i++) {
        brickmania.start({ mode: 'classic', level: i % 40 });
        brickmania.act();
        for (let k = 0; k < 240; k++) { brickmania.sim.update(1 / 120); brickmania.drain(brickmania.sim); }
        await new Promise(requestAnimationFrame);
        brickmania.quit();
      }
    }, n);
    await cycle(40);
    const a = await heap();
    await cycle(80);
    const b = await heap();
    assert.ok(b - a < 4, `heap grew from ${a.toFixed(1)} to ${b.toFixed(1)} MB`);
    const ms = await A(p, () => {
      brickmania.start({ mode: 'classic', level: 14 });
      const m = brickmania.sim;
      brickmania.act();
      m.lives = 99;
      for (let i = 0; i < 4; i++) m.power('split');
      const t = [];
      for (let i = 0; i < 240; i++) {
        const t0 = performance.now();
        m.update(1 / 120); m.update(1 / 120);
        brickmania.drain(m);
        brickmania.renderer.update(1 / 60);
        brickmania.renderer.draw(m, 0);
        t.push(performance.now() - t0);
      }
      return t.sort((x, y) => x - y)[Math.floor(t.length * 0.95)];
    });
    assert.ok(ms < 12, `95th percentile frame took ${ms.toFixed(1)} ms`);
    // Scenery, at the size of a desktop window.
    const scenes = await A(p, async () => {
      const out = {};
      const probe = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
      const settle = () => { probe.drawImage(brickmania.living.canvas, 0, 0, 1, 1); probe.getImageData(0, 0, 1, 1); }; // waits until it is really painted
      for (const [n, spec] of Object.entries({ town: { mode: 'classic', level: 3 }, ascent: { mode: 'endless', seed: 2 }, clockwork: { mode: 'time', seed: 2 }, carnival: { mode: 'chaos', seed: 2 }, theatre: { mode: 'boss', id: 'rime' }, office: { mode: 'challenge', id: 'sweep' }, phosphor: { mode: 'lab', id: 'hole' }, glasshouse: { mode: 'daily', key: '2027-01-05' }, tent: { mode: 'mystery', key: '2027-01-05' } })) {
        brickmania.start(spec);
        brickmania.living.draw();
        settle();
        const t0 = performance.now();
        for (let i = 0; i < 12; i++) { brickmania.living.s.t += 0.03; brickmania.living.draw(); }
        settle();
        out[n] = (performance.now() - t0) / 12;
      }
      return out;
    });
    for (const [n, t] of Object.entries(scenes)) assert.ok(t < 16, `${n} scenery took ${t.toFixed(1)} ms`);
    return `scenery ${Object.values(scenes).map(t => t.toFixed(1)).join(' ')} ms, heap ${a.toFixed(1)} to ${b.toFixed(1)} MB, 24-ball frame ${ms.toFixed(1)} ms`;
  },

  async 'sound starts on a gesture and volumes apply'() {
    const p = await open(900, 700);
    assert.equal(await A(p, () => brickmania.audio.ctx), null);
    await click(p, '.play');
    await p.waitForFunction(() => brickmania.audio.ctx?.state === 'running');
    const errors = await A(p, async () => {
      const bad = [];
      const names = ['surprise', 'treat', 'borrow', 'met', 'corners', 'cannon', 'lit', 'epic', 'legendary', 'bossIn', 'wall', 'paddle', 'grip', 'launch', 'hit', 'break', 'clink', 'explode', 'fuse', 'power', 'bad', 'expire', 'shard', 'combo', 'ready', 'mania', 'maniaEnd', 'laser', 'shield', 'bumper', 'portal', 'hoop', 'hoopGet', 'secret', 'life', 'regrow', 'strike', 'crack', 'heal', 'shatter', 'shotDown', 'shoot', 'lay', 'flip', 'gust', 'beamWarn', 'beam', 'bossHit', 'bossPhase', 'bossDown', 'breach', 'lose', 'won', 'lost', 'star', 'board', 'click', 'back', 'buy', 'deny', 'time', 'pure', 'crit', 'arc', 'relic', 'milestone', 'snap', 'claim', 'reveal', 'level', 'swing', 'struck', 'echo', 'run', 'edge', 'collapse', 'catch', 'prism', 'gild', 'switch', 'flight', 'chain'];
      for (const n of names) { const v = brickmania.audio.voices; brickmania.audio.voices = 0; brickmania.audio.sound(n, { n: 8 }); if (!brickmania.audio.voices) bad.push(n); brickmania.audio.voices += v; }
      for (const v of ['glaze', 'stone', 'brass', 'paper', 'onyx', 'pencil', 'blip', 'glass', 'harp']) { const a = brickmania.audio; a.voice = v; a.last = {}; a.voices = 0; a.sound('break', { combo: 1 }); if (!a.voices) bad.push(v); }
      for (const [k, name] of ['ascent', 'clockwork', 'carnival', 'office', 'phosphor', 'glasshouse', 'tent'].entries()) { brickmania.audio.play(name); brickmania.audio.voices = 0; for (let s = 0; s < 32; s++) brickmania.audio.playStep.call(brickmania.audio, { bpm: 100, root: 50, scale: 'dorian', chords: [0], swing: 0, lead: ['flute', 'chime', 'organ', 'pluck', 'square', 'harp', ''][k] }, s, 0, 0.05); if (!brickmania.audio.voices) bad.push(name); }
      brickmania.audio.voices = 0;
      return bad;
    });
    assert.deepEqual(errors, [], 'effects that made no sound');
    await p.waitForTimeout(2500);
    assert.ok(await A(p, () => brickmania.audio.voices) < 40, 'voices are released');
    await A(p, () => brickmania.audio.setVolume({ sfx: 0, music: 0.5 }));
    // Chrome does not refresh .value on an idle gain node, so check behaviour.
    const [added, music] = await A(p, () => { const a = brickmania.audio; const v = a.voices; a.sound('explode'); return [a.voices - v, a.music.gain.value]; });
    assert.ok(added === 0 && music > 0.1, 'effects off, music still on');
  },
};

let failed = 0;
const results = [];
// The timing test runs alone so the others cannot distort it.
const words = process.argv.slice(2).filter(a => a !== 'dist');
const names = Object.keys(tests).filter(n => !words.length || words.some(w => n.includes(w)));
const solo = names.filter(n => n.startsWith('heavy'));
const run = async name => {
  try {
    const note = await tests[name]();
    results.push(`ok   ${name}${note ? ` (${note})` : ''}`);
  } catch (e) {
    failed++;
    results.push(`FAIL ${name}\n     ${e.message.split('\n').slice(0, 14).join('\n     ')}`);
  }
};
await pool(3, names.filter(n => !solo.includes(n)), run);
for (const n of solo) await run(n);
console.log(results.join('\n'));
if (problems.length) {
  failed++;
  console.log(`FAIL console\n${[...new Set(problems)].slice(0, 12).join('\n')}`);
} else console.log('ok   no console errors or warnings');
await browser.close();
server?.close();
process.exit(failed ? 1 : 0);
