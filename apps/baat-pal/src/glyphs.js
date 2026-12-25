// Hangul drawn from straight strokes and true circles. Coordinates are stroke
// centrelines in a 100 x 100 block; every part of a block shares one weight.
(function (root) {
  const W = 8;
  const KIND = {}; // R vowel at right, B below, C both
  for (const v of ['a', 'ae', 'ya', 'eo', 'e', 'yeo', 'ye', 'i']) KIND[v] = 'R';
  for (const v of ['o', 'yo', 'u', 'yu', 'eu']) KIND[v] = 'B';
  for (const v of ['wa', 'wae', 'oe', 'wo', 'we', 'wi', 'ui']) KIND[v] = 'C';
  // start box, y range of the upright vowel, bar and stem of the lower vowel
  const LAY = {
    R1: { s: [10, 9, 48, 49], y: [6, 55], bar: 48, e: [20, 67, 84, 94] },
    R0: { s: [10, 20, 49, 78], y: [6, 94], bar: 82, e: [20, 67, 84, 94] },
    B1: { s: [23, 6, 77, 30], y: [6, 55], bar: 50, e: [20, 68, 80, 94] },
    B0: { s: [19, 10, 81, 48], y: [6, 94], bar: 84, e: [20, 68, 80, 94] },
    C1: { s: [10, 7, 48, 29], y: [6, 56], bar: 48, e: [20, 68, 84, 94] },
    C0: { s: [10, 12, 49, 50], y: [6, 94], bar: 80, e: [20, 68, 84, 94] },
  };
  const layout = (v, hasEnd) => (KIND[v] || 'R') + (hasEnd ? 1 : 0);
  const f = (n) => +n.toFixed(2);
  const L = (...p) => { let d = ''; for (let i = 0; i < p.length; i += 2) d += (i ? 'L' : 'M') + f(p[i]) + ' ' + f(p[i + 1]); return d; };
  const O = (x, y, r) => `M${f(x - r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(x + r)} ${f(y)}A${f(r)} ${f(r)} 0 1 1 ${f(x - r)} ${f(y)}Z`;

  function cons(c, [x0, y0, x1, y1]) {
    const w = x1 - x0, h = y1 - y0, X = (t) => x0 + w * t, Y = (t) => y0 + h * t, m = X(.5);
    const vee = (t, a = x0, b = x1) => { const c = (a + b) / 2, y = t, z = y1 - 1; return L(c, y, a, z) + L(c, y, b, z); };
    switch (c) {
      case 'g': return L(x0, y0, x1, y0, x1, y1);
      case 'k': return L(x0, y0, x1, y0, x1, y1) + L(x0, Y(.5), x1, Y(.5));
      case 'n': return L(x0, y0, x0, y1, x1, y1);
      case 'd': return L(x1, y0, x0, y0, x0, y1, x1, y1);
      case 't': return L(x1, y0, x0, y0, x0, y1, x1, y1) + L(x0, Y(.5), x1, Y(.5));
      case 'r': case 'l': return L(x0, y0, x1, y0, x1, Y(.5), x0, Y(.5), x0, y1, x1, y1);
      case 'm': return L(x0, y0, x1, y0, x1, y1, x0, y1) + 'Z';
      case 'b': return L(x0, y0, x0, y1, x1, y1, x1, y0) + L(x0, Y(.46), x1, Y(.46));
      case 'p': return L(x0, y0, x1, y0) + L(x0, y1, x1, y1) + L(X(.27), y0, X(.27), y1) + L(X(.73), y0, X(.73), y1);
      case 's': return L(x0, y1 - 1, m, y0 + 2, x1, y1 - 1);
      case 'ss': return L(x0 - 1, y1 - 1, X(.24), y0 + 2, X(.47), y1 - 1) + L(X(.53), y1 - 1, X(.76), y0 + 2, x1 + 1, y1 - 1);
      case 'j': return L(x0, y0, x1, y0) + vee(y0);
      case 'ch': { const b = y0 + Math.min(12, h * .3); return L(m, y0 - 1, m, b) + L(x0, b, x1, b) + vee(b); }
      case 'h': {
        const low = h < 30, top = low ? y0 - 4 : y0 - 2, b = top + (low ? 7 : 10), bot = low ? y1 + 4 : y1 + (h < 45 ? 3 : 0);
        const gap = low ? 9 : 10.5, r = Math.min((bot - b - gap) / 2, w * .44), cy = b + gap + r;
        return L(m, top, m, b) + L(x0, b, x1, b) + O(m, cy, r);
      }
      case '0': case 'ng': { const r = Math.min(w, h) / 2; return O(m, Y(.5), r); }
    }
    return '';
  }
  function vowel(v, lay) {
    const g = LAY[lay], k = KIND[v], [a, b] = g.y, H = b - a, end = lay[1] === '1';
    let d = '';
    const right = (n, low) => { // upright part
      const mid = a + H * .5, t1 = a + H * .34, t2 = a + H * .66;
      if (n === 'a') d += L(72, a, 72, b) + L(72, mid, 93, mid);
      if (n === 'ya') d += L(72, a, 72, b) + L(72, t1, 93, t1) + L(72, t2, 93, t2);
      if (n === 'eo') { const y = low || mid; d += L(86, a, 86, b) + L(66, y, 86, y); }
      if (n === 'yeo') d += L(86, a, 86, b) + L(65, t1, 86, t1) + L(65, t2, 86, t2);
      if (n === 'ae') d += L(68, a, 68, b) + L(90, a, 90, b) + L(68, mid, 90, mid);
      if (n === 'e') { const y = low || mid; d += L(76, a, 76, b) + L(92, a, 92, b) + L(low ? 65 : 62, y, 76, y); }
      if (n === 'ye') d += L(76, a, 76, b) + L(92, a, 92, b) + L(62, t1, 76, t1) + L(62, t2, 76, t2);
      if (n === 'i') d += L(82, a, 82, b);
    };
    if (k === 'R') { right(v); return d; }
    const x0 = 6, x1 = k === 'B' ? 94 : 57, y = g.bar, w = x1 - x0;
    const up = (t) => L(x0 + w * t, k === 'C' ? y - (end ? 7 : 16) : y - (end ? 7 : 20), x0 + w * t, y);
    const dn = (t, yy) => L(x0 + w * t, yy, x0 + w * t, k === 'C' ? (end ? 57 : 95) : (end ? 56.5 : 95));
    const uy = k === 'B' ? (end ? 45 : 66) : (end ? 44 : 68);
    const flat = k === 'B' ? (end ? 49 : 76) : (end ? 48 : 76);
    const lower = { o: 'o', yo: 'yo', u: 'u', yu: 'yu', eu: 'eu', wa: 'o', wae: 'o', oe: 'o', wo: 'u', we: 'u', wi: 'u', ui: 'eu' }[v];
    if (lower === 'o') d += L(x0, y, x1, y) + up(.5);
    if (lower === 'yo') d += L(x0, y, x1, y) + up(.32) + up(.68);
    if (lower === 'u') d += L(x0, uy, x1, uy) + dn(k === 'C' ? .45 : .5, uy);
    if (lower === 'yu') d += L(x0, uy, x1, uy) + dn(.32, uy) + dn(.68, uy);
    if (lower === 'eu') d += L(x0, flat, x1, flat);
    if (k === 'C') {
      const low = end ? 57 : 82;
      if (v === 'wa') { d += L(72, a, 72, b) + L(72, a + H * .42, 93, a + H * .42); }
      if (v === 'wae') right('ae');
      if (v === 'oe' || v === 'wi' || v === 'ui') right('i');
      if (v === 'wo') right('eo', low);
      if (v === 'we') right('e', low);
    }
    return d;
  }
  const cache = new Map();
  // slot 0 start, 1 vowel, 2 end; lay is the seat used by start and end
  function part(slot, val, lay) {
    if (val == null || (slot === 2 && val === '-')) return '';
    if (slot === 1) lay = KIND[val] + lay[1];
    const key = slot + val + lay;
    let d = cache.get(key);
    if (d == null) { d = slot === 1 ? vowel(val, lay) : cons(val, slot ? LAY[lay].e : LAY[lay].s); cache.set(key, d); }
    return d;
  }
  function block(s, v, e) { const l = layout(v, e !== '-'); return part(0, s, l) + part(1, v, l) + part(2, e, l); }
  // one part alone, for lists
  const alone = (slot, val) => slot === 1 ? vowel(val, KIND[val] + 0) : cons(val, [20, 22, 80, 78]);
  const api = { W, KIND, LAY, layout, part, block, alone, cons };
  if (typeof module !== 'undefined') module.exports = api; else root.Glyphs = api;
})(this);
