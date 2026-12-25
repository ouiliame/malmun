const test = require('node:test'), assert = require('node:assert');
const E = require('../src/engine.js'), G = require('../src/glyphs.js'), D = require('../src/data.json');
const rows = D.chars;
const law = (cond, slot, val) => ({ cond, slot, val });
const tally = (laws, k) => { const p = E.predict(rows, laws); let c = 0, m = 0; rows.forEach((r, i) => { if (p[i * 3 + k] != null) { c++; if (p[i * 3 + k] === E.truth(r, k)) m++; } }); return [c, m]; };
const seven = [['t', 'l'], ['k', 'g'], ['p', 'b'], ['m', 'm'], ['n', 'n'], ['ng', 'ng'], ['-', '-']].map(([a, b]) => law({ e: a }, 'E', b));

test('t to l covers 92, matches 87, misses the known five', () => {
  assert.deepEqual(tally([seven[0]], 2), [92, 87]);
  const p = E.predict(rows, [seven[0]]);
  assert.deepEqual(rows.filter((r, i) => E.differs(rows, p, i)).map((r) => r[0]).sort(), [...'刷壓押法核'].sort());
});
test('seven ending laws match 1777 of 1799', () => assert.deepEqual(tally(seven, 2), [1799, 1777]));
test('no labial start with labial ending', () => {
  let n = 0; for (const s of 'bpmf') for (const e of 'mp') n += rows.filter((r) => E.covers({ s, e }, r)).length;
  assert.equal(n, 0);
  assert.ok([...'法犯範凡品'].every((c) => 'bpmf'.includes(rows.find((r) => r[0] === c)[1]) && 'mb'.includes(rows.find((r) => r[0] === c)[8])));
});
test('specific beats general whatever the order; newest beats equal; deletion restores', () => {
  const r = rows.find((x) => x[2] === 'i' && x[3] === 'ng');
  const gen = law({ e: 'ng' }, 'V', 'a'), spec = law({ v: 'i', e: 'ng' }, 'V', 'yeo'), eq = law({ v: 'i' }, 'V', 'i');
  assert.equal(E.winner([spec, gen], r, 'V'), spec); assert.equal(E.winner([gen, spec], r, 'V'), spec);
  assert.equal(E.winner([gen, eq], r, 'V'), eq); assert.equal(E.winner([eq, gen], r, 'V'), gen);
  assert.deepEqual(E.predict(rows, [...seven, spec].filter((l) => l !== spec)), E.predict(rows, seven));
  assert.equal(E.winner([gen], r, 'E'), null);
});
test('compose equals the listed hangul for every character', () => { for (const r of rows) assert.equal(E.compose(r[6], r[7], r[8]), r[5], r[0]); });
test('compounds are their characters joined', () => {
  const m = new Map(rows.map((r) => [r[0], r[5]]));
  assert.equal(D.words.length, 54);
  for (const [h, k] of D.words) assert.equal([...h].map((c) => m.get(c)).join(''), k, h);
});
test('every distinct syllable has its own drawing', () => {
  const seen = new Map();
  for (const r of rows) { const d = G.block(r[6], r[7], r[8]); assert.ok(d && !/NaN|undefined/.test(d), r[5]); if (seen.has(d)) assert.equal(seen.get(d), r[5]); seen.set(d, r[5]); }
});
