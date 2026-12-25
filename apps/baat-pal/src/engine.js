// Sound-law engine. No DOM. Works in Node and in the page.
(function (root) {
  const C = ['s', 'v', 'e'], K = ['S', 'V', 'E'];
  // rows: [char, start, vowel, end, tone, hangul, kStart, kVowel, kEnd, gloss]
  const canto = (r) => ({ s: r[1], v: r[2], e: r[3] });
  const korean = (r) => ({ S: r[6], V: r[7], E: r[8] });
  const size = (cond) => C.reduce((n, k) => n + (cond[k] != null), 0);
  const covers = (cond, r) =>
    (cond.s == null || cond.s === r[1]) && (cond.v == null || cond.v === r[2]) && (cond.e == null || cond.e === r[3]);
  const sameLaw = (a, b) => a.slot === b.slot && a.val === b.val && C.every((k) => (a.cond[k] ?? null) === (b.cond[k] ?? null));

  // Most conditions wins; between equals the later law in the list wins.
  function winner(laws, r, slot) {
    let best = null, n = 0;
    for (const l of laws) {
      if (l.slot !== slot) continue;
      const z = size(l.cond);
      if (z && z >= n && covers(l.cond, r)) { best = l; n = z; }
    }
    return best;
  }
  // -> array (3 per row) of predicted part or null
  function predict(rows, laws) {
    const out = new Array(rows.length * 3).fill(null);
    for (let i = 0; i < rows.length; i++)
      for (let k = 0; k < 3; k++) { const w = winner(laws, rows[i], K[k]); if (w) out[i * 3 + k] = w.val; }
    return out;
  }
  const truth = (r, k) => r[6 + k];
  const complete = (rows, pred, i) => [0, 1, 2].every((k) => pred[i * 3 + k] === truth(rows[i], k));
  const differs = (rows, pred, i) => [0, 1, 2].some((k) => pred[i * 3 + k] != null && pred[i * 3 + k] !== truth(rows[i], k));

  const LS = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '0', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
  const VS = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
  const TS = { '-': 0, g: 1, n: 4, l: 8, m: 16, b: 17, ng: 21 };
  const compose = (s, v, e) => String.fromCharCode(0xac00 + (LS.indexOf(s) * 21 + VS.indexOf(v)) * 28 + TS[e]);

  const api = { C, K, canto, korean, size, covers, sameLaw, winner, predict, truth, complete, differs, compose, LS, VS, TS };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
