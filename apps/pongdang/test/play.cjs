// PW=<path to playwright> CHROME=<chromium binary> node test/play.cjs <out dir> [phone]
// Plays the whole crossing through the page: with keys on a desktop, with touches on a phone.
const { chromium } = require(process.env.PW || 'playwright'), path = require('path'), assert = require('assert');
const out = process.argv[2] || '.', phone = process.argv[3] === 'phone';
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME }), errs = [];
  const p = await b.newPage(phone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true } : { viewport: { width: 1440, height: 900 } });
  p.on('pageerror', e => errs.push(e.message)); p.on('request', r => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) errs.push('network: ' + r.url()); });
  await p.goto('file://' + path.resolve(__dirname, '../dist/index.html'));
  const adv = s => p.evaluate(s => pongdang.advance(s), s), shot = k => p.screenshot({ path: `${out}/${phone ? 'p' : 'd'}-${k}.png` });
  const st = () => p.evaluate(() => { const { pond: q, words: w } = pongdang; return { x: q.boat && q.boat.x, lamp: q.lamp, stone: w.stone.x, rain: w.rain.x, forms: [w.stone.form, w.rain.form, w.pot.form], on: q.rain.on, done: q.pot.done, dark: q.dark.length, pot: q.pot.lit, n: q.stones.length }; });
  const at = (kind, i, dot) => p.evaluate(([k, i, dot]) => { const w = pongdang.words[k], [x, y] = pongdang.place(w, i), g = pongdang.letters(w, i), S = pongdang.size(w); return dot ? [x + g.dot.x * S, y + g.dot.y * S, S] : [x - .4 * S, y - .3 * S, S]; }, [kind, i, dot]);
  const cdp = phone && await p.context().newCDPSession(p), T = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const drag = async (x, y, dx, dy, hold) => { await T('touchStart', x, y); for (let k = 1; k <= 8; k++) await T('touchMove', x + dx * k / 8, y + dy * k / 8); await p.waitForTimeout(60); if (hold) await adv(hold); await T('touchEnd'); };
  let sel = 'stone';
  const pick = async kind => { if (phone) return; const order = ['stone', 'rain', 'pot']; while (sel !== kind) { const d = order.indexOf(kind) - order.indexOf(sel); await p.keyboard.press(d > 0 ? 'Tab' : 'Shift+Tab'); sel = order[order.indexOf(sel) + Math.sign(d)]; } };
  const flip = async (kind, i, dir) => { if (phone) { const [x, y, S] = await at(kind, i, true); await drag(x, y, 0, dir * S * .36); } else { await pick(kind); await p.keyboard.press(dir > 0 ? 'ArrowDown' : 'ArrowUp'); } };
  const say = async kind => { if (phone) { const [x, y] = await at(kind, 0); await T('touchStart', x, y); await T('touchEnd'); } else { await pick(kind); await p.keyboard.press('Enter'); } };
  const go = async (kind, to) => {
    // On a phone the pond is wider than the screen: a word pushed at the edge makes room, so push until it is there.
    if (phone) { for (let k = 0; k < 4; k++) { const [x, y] = await at(kind, 0), s = await st(), sx = await p.evaluate(() => pongdang.sx); if (Math.abs(to - s[kind]) < .2) return; const px = Math.max(6, x + (to - s[kind]) * sx); await drag(x, y, px - x, 0, px === 6 ? 1.2 : 0); await adv(.1); } return; }
    await pick(kind); const s = await st(), k = to < s[kind] ? 'ArrowLeft' : 'ArrowRight', t = Math.abs(to - s[kind]) / 1.7; if (t < .02) return; await p.keyboard.down(k); await adv(t); await p.keyboard.up(k);
  };
  await adv(.6); await shot('1-first-second'); await adv(4.2); await shot('2-pongdang');
  await flip('stone', 0, 1); await adv(.5); await shot('3a'); await adv(.12); await shot('3-pungdeong'); await adv(3);
  assert.deepStrictEqual((await st()).forms, [1, 0, 1], 'dot went down, second vowel followed');
  if (!phone) { await p.click('#mute'); await p.keyboard.press('ArrowUp'); await adv(.2); assert.strictEqual((await st()).forms[0], 0, 'keys still work after mute'); await p.keyboard.press('ArrowDown'); await adv(3); }
  assert((await st()).rain < 1, 'the rain is given behind the boat'); await flip('rain', 0, 1); await adv(.3); assert.strictEqual((await st()).forms[1], 1);
  let s = await st(), t = 0; while (t < 60 && !(s.x > 4.6)) { await say('rain'); await adv(2); t += 2; s = await st(); if (t === 8) await shot('4a-rain'); }
  console.log('at the bar after', t, 's', s); await shot('4-bar-in-rain');
  let n = 0, tries = 0; while (tries++ < 40 && !(s = await st()).lamp) {
    if (s.x == null || s.x < 4.4) { await say('rain'); await adv(2); continue; }
    if (s.x < 5.45) { await go('stone', s.x - 1.35); await say('rain'); await say('stone'); n++; await adv(1.7); if (n === 2) await shot('4b'); } else { await adv(1.5); if (tries % 3 === 0) { await go('stone', s.x - 1.35); await say('stone'); } }
  }
  s = await st(); console.log('boulders', n, s); assert(s.lamp, 'lamp lit'); await adv(1.4); await shot('5-lamp');
  await adv(6); await shot('6-pot'); console.log(await st());
  if ((await st()).pot || true) { await flip('pot', 0, -1); await adv(1); assert.strictEqual((await st()).forms[2], 0, 'pot dot went up'); await adv(14); await shot('7-end'); assert((await st()).done, 'window lit'); }
  await b.close(); assert.deepStrictEqual(errs, []); console.log('played through', phone ? 'by touch at 390px' : 'by keyboard');
})().catch(e => { console.error(e); process.exit(1); });
