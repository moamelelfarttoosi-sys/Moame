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
  p.on('console', m => ['error', 'warning'].includes(m.type()) && problems.push(m.text()));
  p.on('pageerror', e => problems.push(e.stack));
  await p.goto(URL_);
  if (save) {
    await p.evaluate(s => localStorage.setItem('brickmania.save', s), JSON.stringify(save));
    await p.reload();
  }
  await p.waitForFunction(() => window.brickmania?.title?.w);
  return p;
}
const RICH = { unlocked: 40, bosses: { mason: 1, rime: 1, lodestar: 1, watch: 1, kiln: 1 }, done: { 'm-sweep': 1, 'm-hands': 1, 'm-thrift': 1, 'm-streak': 1, 'm-glint': 1, 'm-narrow': 1 }, shards: 5000 };
const A = (p, fn, arg) => p.evaluate(fn, arg);
const state = p => A(p, () => ({ state: brickmania.state, screen: brickmania.screen, spec: brickmania.session?.spec }));
const click = async (p, sel) => { await p.locator(sel).first().click(); await p.waitForTimeout(40); };

async function pool(n, items, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: n }, async () => { while (queue.length) await work(queue.shift()); }));
}

const tests = {
  async 'every menu button does something'() {
    const p = await open(1100, 800, {}, RICH);
    let pressed = 0;
    for (const screen of ['home', 'modes', 'stages', 'missions', 'bosses', 'lab', 'daily', 'achievements', 'workshop', 'stats', 'settings', 'guide']) {
      await A(p, s => brickmania.go(s), screen);
      const n = await p.locator('#screen button').count();
      for (let i = 0; i < n; i++) {
        const b = p.locator('#screen button').nth(i);
        if (await b.isDisabled()) continue;
        const label = `${screen}: ${await b.evaluate(e => e.ariaLabel || e.textContent)}`;
        if (label.includes('Reset')) continue; // has its own test
        const before = await A(p, () => brickmania.screen + brickmania.state + document.getElementById('screen').innerHTML + !!document.fullscreenElement);
        await b.click();
        await p.waitForTimeout(label.includes('Toggle') ? 250 : 15);
        const after = await A(p, () => brickmania.screen + brickmania.state + document.getElementById('screen').innerHTML + !!document.fullscreenElement + document.getElementById('toasts').childElementCount);
        assert.notEqual(after.slice(0, -1), label.includes('Toggle') ? '' : before, `no effect: ${label}`);
        pressed++;
        await A(p, s => { if (document.fullscreenElement) document.exitFullscreen(); if (brickmania.session) brickmania.quit(); if (brickmania.screen !== s) brickmania.go(s); }, screen);
      }
    }
    assert.ok(pressed > 90, `only ${pressed} buttons`);
    return `${pressed} buttons`;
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
    await click(p, '[data-go=settings]');
    assert.equal(await p.locator('[data-act=reset]').count(), 0);
    await click(p, '.top .icon');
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
    await p.locator('#pause').tap();
    assert.equal((await state(p)).state, 'pause');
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
    assert.match(await p.locator('.play small').textContent(), /Stage 2/);
  },

  async 'workshop, settings and reset persist'() {
    const p = await open(900, 700, {}, RICH);
    await click(p, '[data-go=workshop]');
    await click(p, '[data-buy="paddle:cobalt"]');
    assert.deepEqual(await A(p, () => [brickmania.save.data.paddle, brickmania.save.data.shards, brickmania.renderer.skin.id]), ['cobalt', 4880, 'cobalt']);
    await A(p, () => brickmania.go('settings'));
    await p.locator('#music').fill('0.2');
    await click(p, '#shake');
    await p.reload();
    await p.waitForFunction(() => window.brickmania);
    assert.deepEqual(await A(p, () => { const d = brickmania.save.data; return [d.paddle, d.settings.music, d.settings.shake, brickmania.audio.vol.music, brickmania.renderer.shakeOn]; }), ['cobalt', 0.2, false, 0.2, false]);
    await click(p, '[data-go=settings]');
    await click(p, '[data-act=reset]');
    assert.equal(await A(p, () => brickmania.save.data.shards), 4880, 'one press only asks');
    await click(p, '[data-act=reset]');
    assert.deepEqual(await A(p, () => [brickmania.save.data.shards, brickmania.save.data.unlocked, brickmania.save.data.settings.music]), [0, 1, 0.2]);
  },

  async 'no overlap or overflow at any size'() {
    const all = [];
    const sizes = [[320, 568], [360, 740], [390, 844], [768, 1024], [1024, 768], [844, 390], [667, 375], [1280, 720], [1920, 1080], [720, 900]];
    await pool(2, sizes, async ([w, h]) => {
      const p = await open(w, h, {}, RICH);
      for (const s of ['home', 'modes', 'stages', 'missions', 'bosses', 'lab', 'daily', 'achievements', 'workshop', 'stats', 'settings', 'guide']) {
        await A(p, n => brickmania.go(n), s);
        const bad = await A(p, () => {
          const root = document.getElementById('screen');
          const out = root.scrollWidth > root.clientWidth ? ['screen scrolls sideways'] : [];
          for (const e of root.querySelectorAll('button, h2, h3, b, p')) if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(`${e.tagName} "${e.textContent.slice(0, 30)}"`);
          return out;
        });
        all.push(...bad.map(b => `${w}x${h} ${s}: ${b}`));
      }
      for (const spec of [{ mode: 'classic', level: 30 }, { mode: 'challenge', id: 'glint' }, { mode: 'boss', id: 'gauntlet' }]) {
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

  async 'all 40 stages and every mode render while playing'() {
    const p = await open(900, 700, {}, RICH);
    const n = await A(p, async () => {
      const specs = [...Array(40)].map((_, level) => ({ mode: 'classic', level }));
      for (const id of ['sweep', 'hands', 'glint', 'blackout', 'sky', 'mania']) specs.push({ mode: 'challenge', id });
      for (const id of ['moon', 'hole', 'decks', 'swarm', 'wheel', 'loop']) specs.push({ mode: 'lab', id });
      for (const id of ['mason', 'rime', 'lodestar', 'watch', 'kiln', 'gauntlet']) specs.push({ mode: 'boss', id });
      specs.push({ mode: 'endless' }, { mode: 'time' }, { mode: 'daily', key: '2027-01-05' });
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
    return `heap ${a.toFixed(1)} to ${b.toFixed(1)} MB, 24-ball frame ${ms.toFixed(1)} ms`;
  },

  async 'sound starts on a gesture and volumes apply'() {
    const p = await open(900, 700);
    assert.equal(await A(p, () => brickmania.audio.ctx), null);
    await click(p, '.play');
    await p.waitForFunction(() => brickmania.audio.ctx?.state === 'running');
    const errors = await A(p, async () => {
      const bad = [];
      const names = ['wall', 'paddle', 'grip', 'launch', 'hit', 'break', 'clink', 'explode', 'fuse', 'power', 'bad', 'expire', 'shard', 'combo', 'ready', 'mania', 'maniaEnd', 'laser', 'shield', 'bumper', 'portal', 'hoop', 'hoopGet', 'secret', 'life', 'regrow', 'strike', 'crack', 'heal', 'shatter', 'shotDown', 'shoot', 'lay', 'flip', 'gust', 'beamWarn', 'beam', 'bossHit', 'bossPhase', 'bossDown', 'breach', 'lose', 'won', 'lost', 'star', 'board', 'click', 'back', 'buy', 'deny', 'time'];
      for (const n of names) { const v = brickmania.audio.voices; brickmania.audio.voices = 0; brickmania.audio.sound(n, {}); if (!brickmania.audio.voices) bad.push(n); brickmania.audio.voices += v; }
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
