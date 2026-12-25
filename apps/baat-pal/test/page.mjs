// Drives the built page. PLAYWRIGHT=.../playwright-core/index.mjs CHROME=/path/to/chrome-headless-shell node test/page.mjs
import assert from 'node:assert';
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright-core');
const url = new URL('../dist/index.html', import.meta.url).href, out = new URL('../shots/', import.meta.url).pathname;
const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const only = process.argv[2];
const idle = async (p) => { await p.waitForFunction(() => !baatPal.busy, null, { timeout: 60000 }); await p.waitForTimeout(700); };
const L = (e, slot, val, s, v) => ({ cond: { ...(s && { s }), ...(v && { v }), ...(e && { e }) }, slot, val });
const seven = [['t', 'l'], ['k', 'g'], ['p', 'b'], ['m', 'm'], ['n', 'n'], ['ng', 'ng'], ['-', '-']].map(([a, c]) => L(a, 'E', c));
const more = [L('', 'S', 'g', 'g'), L('', 'S', 'b', 'b'), L('', 'S', 'm', 'm'), L('', 'S', 's', 's'), L('', 'S', 'r', 'l'), L('', 'S', '0', 'j'), L('', 'S', 'j', 'z'), L('', 'S', 'ch', 'c'), L('', 'S', 'h', 'h'), L('', 'S', 'd', 'd'), L('', 'S', 'b', 'f'), L('', 'V', 'a', '', 'aa'), L('', 'V', 'i', '', 'a'), L('ng', 'V', 'yeo', '', 'i'), L('n', 'V', 'yeo', '', 'i'), L('ng', 'V', 'o', '', 'u'), L('ng', 'V', 'a', '', 'o'), L('-', 'V', 'i', '', 'i')];
const shot = (p, n) => p.screenshot({ path: out + n + '.png', timeout: 120000 });
for (const [name, w, h, touch] of [['d', 1440, 900, false], ['m', 390, 844, true]]) for (const scheme of ['light', 'dark']) {
  const id = name + '-' + scheme; if (only && only !== id) continue;
  const c = await b.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1, offline: true });
  const p = await c.newPage(); p.setDefaultTimeout(60000); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(url); await p.waitForTimeout(800); await shot(p, id + '-0');
  const mid = async (s) => { const r = await p.locator(s).last().boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  const P = await mid('#pair [data-p=e] .hit'), K = await mid('#pair [data-k=E] .hit');
  if (touch) { await p.touchscreen.tap(...P); assert.equal(await p.textContent('#count'), '92 characters'); await p.touchscreen.tap(...K); }
  else if (scheme === 'light') { await p.mouse.click(...P); assert.equal(await p.textContent('#count'), '92 characters'); await shot(p, id + '-sel'); await p.mouse.click(...K); }
  else { await p.mouse.move(...P); await p.mouse.down(); await p.mouse.move((P[0] + K[0]) / 2, P[1], { steps: 4 }); await p.mouse.move(...K, { steps: 4 }); await p.mouse.up(); }
  await idle(p);
  const st = await p.evaluate(() => { const r = baatPal.rows, q = baatPal.pred; let n = 0, m = 0; r.forEach((x, i) => { if (q[i * 3 + 2]) { n++; m += q[i * 3 + 2] === x[8]; } }); return [n, m, baatPal.laws.length, document.documentElement.scrollWidth, baatPal.glyph, baatPal.cols]; });
  console.log(id, st, errs); assert.deepEqual(st.slice(0, 3), [92, 87, 1]); assert.ok(st[3] <= w);
  await shot(p, id + '-1');
  if (touch) { // every character of the first law is visible above the bench
    assert.equal(await p.evaluate(() => { const y = document.getElementById('bench').getBoundingClientRect().top; return baatPal.rows.filter((r) => r[3] === 't' && baatPal.xy(r[0])[1] + baatPal.glyph / 2 < y - scrollY).length; }), 92);
    await p.evaluate((l) => { localStorage.setItem('baat-pal/1', JSON.stringify({ laws: [], opened: ['去'], bench: '去' })); }); await p.reload(); await p.waitForTimeout(800);
    const n = await p.locator('#pair [data-k=E] .hit').boundingBox(); console.log('no-ending target', n.width, n.height); assert.ok(n.height >= 40 && n.width >= 40);
    await p.touchscreen.tap(...await mid('#pair [data-p=e] .hit')); await p.touchscreen.tap(...await mid('#pair [data-k=E] .hit')); await idle(p);
    assert.equal(await p.evaluate(() => baatPal.pred.filter(Boolean).length), 769); await shot(p, id + '-none');
    await p.touchscreen.tap(...await p.evaluate(() => baatPal.xy('天'))); await p.touchscreen.tap(...await mid('#pair [data-p=v] .hit')); await p.touchscreen.tap(...await mid('#pair [data-k=V] .hit')); await p.waitForTimeout(200); await shot(p, id + '-tray');
    const last = await p.locator('#tray button').last().boundingBox(), foot = await p.locator('#foot').boundingBox(); assert.ok(last.y + last.height <= foot.y);
  }
  if (name === 'd' && scheme === 'light') {
    await p.click('#unbtn'); assert.equal(await p.locator('#ungrid button').count(), 5); await shot(p, id + '-un1'); await p.keyboard.press('Escape');
    await p.click('.law'); await p.keyboard.press('Backspace'); await idle(p); assert.equal(await p.evaluate(() => baatPal.laws.length + baatPal.pred.filter(Boolean).length), 0);
    // keyboard only, including the index and an unopened part
    await p.keyboard.press('3'); await p.keyboard.press('e'); await idle(p); assert.equal(await p.evaluate(() => baatPal.laws.length), 1);
    await p.click('#starts [data-v=f]'); await p.click('#ends [data-v=m]'); assert.equal(await p.textContent('#count'), '0 characters'); await shot(p, id + '-fm');
    await p.keyboard.press('Escape'); await p.mouse.click(...await p.evaluate(() => baatPal.xy('蜜'))); assert.equal(await p.evaluate(() => baatPal.bench), '蜜');
    await p.keyboard.press('1'); await p.keyboard.press('q'); await p.waitForTimeout(100); await shot(p, id + '-tray'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('Enter'); await idle(p);
    assert.deepEqual(await p.evaluate(() => baatPal.laws.at(-1)), { cond: { s: 'm' }, slot: 'S', val: 'n' });
  }
  for (const [n, l] of [['7', seven], ['25', [...seven, ...more]]]) {
    await p.evaluate((l) => localStorage.setItem('baat-pal/1', JSON.stringify({ laws: l, opened: [], bench: '法' })), l); await p.reload(); await p.waitForTimeout(800); await shot(p, id + '-' + n);
    if (n === '25' && touch) { await p.click('#lawall'); await shot(p, id + '-laws'); await p.click('#lawall'); }
    if (n === '25') { await p.click('#unbtn'); await shot(p, id + '-un25'); await p.click('#unclose'); }
  }
  { // a law that decides nothing is marked, lights nothing, and wakes when the newer law goes
    const two = [L('', 'S', 'm', 'f'), L('', 'S', 'b', 'f')];
    await p.evaluate((l) => localStorage.setItem('baat-pal/1', JSON.stringify({ laws: l, opened: [], bench: '法' })), two); await p.reload(); await p.waitForTimeout(500);
    assert.equal(await p.locator('.law.idle').count(), 1); await p.locator('.law').first().click(); assert.equal(await p.textContent('#count'), '0 characters'); await p.locator('.law').first().click();
    await p.locator('.law').last().click(); await p.locator('.del').click(); await idle(p); assert.equal(await p.locator('.law.idle').count(), 0);
  }
  assert.deepEqual(errs, []); await c.close();
}
if (only === 'gly') { const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); await p.goto(new URL('../shots/gly.html', import.meta.url).href); await shot(p, 'gly'); }
if (only === 'wave') { // frozen clock: the plates in flight
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); await p.clock.install({ time: 0 }); await p.goto(url); await p.waitForTimeout(500); await p.clock.pauseAt(600000);
  await p.click('#pair [data-p=e] .hit'); await p.clock.runFor(50); await p.click('#pair [data-k=E] .hit');
  for (const t of [230, 250, 160]) { await p.clock.runFor(t); await shot(p, 'wave-' + t + '-' + Math.round(await p.evaluate(() => performance.now()))); }
}
await b.close(); console.log('page ok');
