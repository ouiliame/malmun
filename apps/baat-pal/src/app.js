(() => {
  const E = Engine, G = Glyphs, D = DATA, $ = (id) => document.getElementById(id);
  // The sheet runs in dictionary order (by radical), so sound is not given away by position.
  const rows = D.chars.slice().sort((a, b) => a[0].codePointAt(0) - b[0].codePointAt(0));
  const N = rows.length, at = new Map(rows.map((r, i) => [r[0], i]));
  const dark = matchMedia('(prefers-color-scheme:dark)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const PK = { s: 'S', v: 'V', e: 'E' }, zero = (x) => (x === '0' || x === '-' ? '∅' : x);
  const STARTS = ['b', 'p', 'm', 'f', 'd', 't', 'n', 'l', 'g', 'k', 'ng', 'gw', 'kw', 'w', 'h', 'z', 'c', 's', 'j', '0'];
  const ENDS = ['p', 't', 'k', 'm', 'n', 'ng', '-'];
  const PARTS = {
    S: ['g', 'n', 'd', 'r', 'm', 'b', 's', '0', 'j', 'ch', 'k', 't', 'p', 'h', 'ss'],
    V: ['a', 'ya', 'eo', 'yeo', 'o', 'yo', 'u', 'yu', 'eu', 'i', 'ae', 'e', 'ye', 'wa', 'wae', 'oe', 'wo', 'we', 'wi', 'ui'],
    E: ['g', 'n', 'l', 'm', 'b', 'ng', '-'],
  };
  const LJ = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', VJ = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
  const jamo = (slot, v) => slot === 'S' ? LJ[E.LS.indexOf(v)] : slot === 'V' ? VJ[E.VS.indexOf(v)] : { g: 'ㄱ', n: 'ㄴ', l: 'ㄹ', m: 'ㅁ', b: 'ㅂ', ng: 'ㅇ', '-': 'no ending' }[v];

  /* ---------- state ---------- */
  const KEY = 'baat-pal/1';
  let laws = [], opened = new Set(D.specimens), bench = at.get('八'), sel = {}, want = null, picked = null, pointed = null;
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s) {
      laws = s.laws.filter((l) => l && l.cond && E.size(l.cond) && PARTS[l.slot] && PARTS[l.slot].includes(l.val));
      s.opened.forEach((c) => at.has(c) && opened.add(c));
      if (at.has(s.bench)) bench = at.get(s.bench);
    }
  } catch { /* storage may be unavailable */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ laws, opened: [...opened], bench: bench == null ? '八' : rows[bench][0] })); } catch { /* same */ } };
  let pred = E.predict(rows, laws);
  // What is printed right now; animation moves these toward pred.
  const inkY = pred.slice(), inkB = pred.map((p) => p != null);

  /* ---------- sheet ---------- */
  const base = $('base'), veil = $('veil'), fly = $('fly');
  const bx = base.getContext('2d'), vx = veil.getContext('2d'), fx = fly.getContext('2d');
  let W, H, cols, rowsN, cw, ch, top0, dpr, phone, fits = false, cells = [], grid = new Map(), glyph, col;
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const paths = new Map(), path = (d) => { let p = paths.get(d); if (!p) paths.set(d, p = new Path2D(d)); return p; };

  function layoutSheet() {
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    phone = matchMedia('(max-width:760px),(max-height:620px)').matches;
    W = document.documentElement.clientWidth;
    col = { ground: css('--ground'), ink: css('--ink'), grey: dark.matches ? '#8a8a8a' : '#8c8c8c', y: css('--y'), b: css('--b'), blend: css('--blend') };
    let hole = null;
    const head = $('head'), ben = $('bench');
    if (phone) {
      for (const el of [head, ben]) el.removeAttribute('style');
      // The whole sheet sits above the bench, so a law is never applied out of sight. Very short screens scroll.
      top0 = head.offsetHeight + 2;
      const avail = innerHeight - ben.offsetHeight - $('foot').offsetHeight - top0 - 6;
      const min = avail > 200 ? 8 : 14;
      for (cols = 30; W / (cols + 1) >= min && Math.ceil(N / cols) * W / cols > avail; cols++);
      cw = W / cols; rowsN = Math.ceil(N / cols); fits = rowsN * cw <= avail; ch = fits ? Math.min(avail / rowsN, cw * 1.12) : cw;
      H = top0 + rowsN * ch + (fits ? 0 : 8); base.style.touchAction = fits ? 'pinch-zoom' : 'auto';
    } else {
      const avail = innerHeight - $('foot').offsetHeight - 2, bw = 632, bh = 530;
      let best;
      for (cols = 40; cols < 220; cols++) {
        cw = W / cols; rowsN = Math.floor(avail / cw); ch = avail / rowsN;
        const hc = Math.ceil((bw + 12) / cw), hr = Math.ceil((bh + 8) / ch);
        if (cols * rowsN - hc * hr >= N) { best = [hc, hr]; break; }
      }
      let [hc, hr] = best;
      const spare = cols * rowsN - hc * hr - N;
      for (let a = 5; a >= 0; a--) { const n = a * hr; if (n <= spare) { hc += a; break; } } // widen the window rather than leave a ragged tail
      hole = { c: Math.floor((cols - hc) / 2), r: Math.max(1, Math.floor((rowsN - hr) / 2)), hc, hr };
      top0 = 0; H = avail;
      const L = hole.c * cw + (hc * cw - bw) / 2, T = hole.r * ch + (hr * ch - bh) / 2;
      Object.assign(head.style, { left: L + 'px', top: T + 'px', width: bw + 'px', height: '74px' });
      Object.assign(ben.style, { left: L + 'px', top: T + 82 + 'px', width: bw + 'px', height: bh - 82 + 'px' });
    }
    cells = []; grid = new Map();
    for (let r = 0, i = 0; i < N; r++) for (let c = 0; c < cols && i < N; c++) {
      if (hole && c >= hole.c && c < hole.c + hole.hc && r >= hole.r && r < hole.r + hole.hr) continue;
      cells.push([c, r]); grid.set(r * 1000 + c, i++);
    }
    $('sheet').style.height = H + 'px'; $('sheet').style.width = W + 'px';
    document.body.style.minHeight = phone && !fits ? H + ben.offsetHeight + $('foot').offsetHeight + 8 + 'px' : '';
    for (const c of [base, veil, fly]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); c.style.width = W + 'px'; c.style.height = H + 'px'; }
    glyph = Math.floor((Math.min(cw, ch) - (phone ? 1.3 : 3.5)) * dpr) / dpr;
    for (const x of [bx, vx, fx]) x.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const X = (i) => cells[i][0] * cw, Y = (i) => top0 + cells[i][1] * ch;
  const seat = (i, vShown, eShown) => G.layout(vShown ? rows[i][7] : 'a', eShown ? rows[i][8] !== '-' : true);

  function hanja(x, i, a, color) {
    x.globalAlpha = a; x.fillStyle = color;
    x.fillText(rows[i][0], X(i) + cw / 2, Y(i) + ch / 2);
    x.globalAlpha = 1;
  }
  function setType(x) { x.font = `${glyph}px Hanja, serif`; x.textAlign = 'center'; x.textBaseline = 'ideographic'; x.textBaseline = 'middle'; }
  function strokeAt(x, i, d, color, off, grow = 1) {
    if (!d) return;
    x.save();
    const s = glyph / 100, ox = Math.round((X(i) + (cw - glyph) / 2) * dpr) / dpr, oy = Math.round((Y(i) + (ch - glyph) / 2) * dpr) / dpr;
    x.translate(ox + glyph / 2 + off, oy + glyph / 2 + off * .6); x.scale(s * grow, s * grow); x.translate(-50, -50);
    x.lineWidth = dpr < 1.5 ? 7.4 : 8; x.lineCap = 'square'; x.miterLimit = 3; x.strokeStyle = color; x.stroke(path(d)); x.restore();
  }
  const shift = () => (phone ? .12 : .45);
  function plate(i, blue) {
    const l = seat(i, inkB[i * 3 + 1], inkB[i * 3 + 2]); let d = '';
    for (let k = 0; k < 3; k++) if (blue ? inkB[i * 3 + k] : inkY[i * 3 + k] != null) d += G.part(k, blue ? rows[i][6 + k] : inkY[i * 3 + k], l);
    return d;
  }
  const count = (a, i) => (a[i * 3] != null) + (a[i * 3 + 1] != null) + (a[i * 3 + 2] != null);
  // While a character has one printed part, that part fills the cell. It moves to its seat when a second one arrives.
  // Drawn in device pixels, so straight strokes stay sharp on ordinary screens.
  function lone(x, i, k, v, color, blue, grow = 1) {
    const S = glyph * dpr, lw = Math.max(2, Math.round(S * .135)), half = Math.round(S * .37), o = blue ? Math.round(shift() * dpr) : 0, odd = lw % 2 / 2;
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0);
    x.translate(Math.round((X(i) + cw / 2) * dpr) + odd + o, Math.round((Y(i) + ch / 2) * dpr) + odd + Math.round(o * .6)); x.scale(grow, grow);
    x.lineCap = 'square'; x.miterLimit = 3; x.strokeStyle = color; x.lineWidth = lw;
    if (v === '-') { const w = Math.round(S * .3), y = Math.round(Math.min(ch * dpr / 2 - lw / 2 - odd, S / 2 + lw / 2)); x.beginPath(); x.moveTo(-w, y); x.lineTo(w, y); x.stroke(); }
    else if (k !== 1 && 'gndrlmbkt0ng'.includes(v)) x.stroke(path(G.cons(v, [-half, -half, half, half])));
    else { const z = S / 100 * (k === 1 ? 1 : 1.25); x.scale(z, z); x.translate(-50, -50); x.lineWidth = lw / z; x.stroke(path(G.alone(k, v))); }
    x.restore();
  }
  function cell(i) {
    bx.globalCompositeOperation = 'source-over'; bx.fillStyle = col.ground;
    bx.fillRect(X(i) - .5, Y(i) - .5, cw + 1, ch + 1);
    const n = count(inkY, i), k = n === 1 ? [0, 1, 2].find((q) => inkY[i * 3 + q] != null) : -1;
    const y = k < 0 ? null : inkY[i * 3 + k], t = k >= 0 && inkB[i * 3 + k] ? rows[i][6 + k] : null;
    // "No ending" is a short rule under the character; anything else replaces it.
    if (!n || (y === '-' && (t == null || t === '-'))) hanja(bx, i, 1, opened.has(rows[i][0]) ? col.ink : col.grey);
    bx.globalCompositeOperation = col.blend;
    if (k >= 0) { lone(bx, i, k, y, col.y, false); if (t != null) lone(bx, i, k, t, col.b, true); }
    else if (n) { strokeAt(bx, i, plate(i, false), col.y, 0); strokeAt(bx, i, plate(i, true), col.b, shift()); }
    bx.globalCompositeOperation = 'source-over';
  }
  function paint() { bx.fillStyle = col.ground; bx.fillRect(0, 0, W, H); setType(bx); for (let i = 0; i < N; i++) cell(i); }
  const governs = (l, i) => E.covers(l.cond, rows[i]) && E.winner(laws, rows[i], l.slot) === l;
  function drawVeil() {
    vx.clearRect(0, 0, W, H);
    const law = pointed || (E.size(sel) ? null : picked), cond = law ? law.cond : E.size(sel) ? sel : null;
    const c = $('count');
    if (!cond) { c.textContent = ''; return; }
    const lit = (i) => (law ? governs(law, i) : E.covers(cond, rows[i]));
    let n = 0; setType(vx);
    vx.fillStyle = col.ground; vx.globalAlpha = .86;
    for (let i = 0; i < N; i++) if (!lit(i)) vx.fillRect(X(i), Y(i), cw + .5, ch + .5); else n++;
    vx.globalAlpha = 1;
    for (let i = 0; i < N; i++) if (!count(inkY, i) && lit(i)) hanja(vx, i, 1, col.ink);
    c.textContent = n.toLocaleString('en') + (n === 1 ? ' character' : ' characters');
  }

  /* ---------- printing ---------- */
  let queue = [], raf = 0;
  const settle = (q) => { const n = q.i * 3 + q.k; if (q.plate) inkB[n] = q.on; else inkY[n] = q.val; };
  function flush() { cancelAnimationFrame(raf); raf = 0; const t = new Set(); for (const q of queue) { settle(q); t.add(q.i); } queue = []; t.forEach(cell); fx.clearRect(0, 0, W, H); }
  function print(ox, oy) {
    flush();
    const next = E.predict(rows, laws), ch = [];
    for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) if (next[i * 3 + k] !== pred[i * 3 + k]) ch.push([i, k]);
    const was = pred; pred = next;
    const far = Math.hypot(W, H) * .62;
    const t0 = performance.now();
    for (const [i, k] of ch) {
      const n = i * 3 + k, d = Math.min(1, Math.hypot(X(i) - ox, Y(i) - oy) / far) * 340;
      if (pred[n] == null) { queue.push({ i, k, t: t0 + d, plate: 1, on: false, d: 120 }, { i, k, t: t0 + d + 110, plate: 0, val: null, d: 120 }); }
      else {
        queue.push({ i, k, t: t0 + d, plate: 0, val: pred[n], d: 140 });
        if (was[n] == null) queue.push({ i, k, t: t0 + d + 480, plate: 1, on: true, d: 140 });
      }
    }
    if (calm.matches) flush(); else { queue.sort((a, b) => a.t - b.t); raf = requestAnimationFrame(step); }
  }
  function step() {
    const now = performance.now(), keep = [], hit = new Set();
    fx.clearRect(0, 0, W, H);
    for (const q of queue) {
      if (q.t > now) { keep.push(q); continue; }
      const p = (now - q.t) / q.d, lift = q.plate ? !q.on : q.val == null;
      if (p >= 1 || (lift && !q.off)) { if (!q.off) { q.off = true; settle(q); hit.add(q.i); } if (p >= 1) continue; }
      keep.push(q);
      const e = lift ? 1 - p : p * p, l = seat(q.i, pred[q.i * 3 + 1] != null, pred[q.i * 3 + 2] != null);
      const v = q.plate ? rows[q.i][6 + q.k] : q.val;
      if (v == null) continue;
      fx.globalAlpha = e;
      if (count(lift ? inkY : pred, q.i) === 1) lone(fx, q.i, q.k, v, q.plate ? col.b : col.y, q.plate, 1 + (1 - e) * .7);
      else strokeAt(fx, q.i, G.part(q.k, v, l), q.plate ? col.b : col.y, q.plate ? shift() : 0, 1 + (1 - e) * .7);
    }
    fx.globalAlpha = 1; hit.forEach(cell); queue = keep;
    raf = queue.length ? requestAnimationFrame(step) : 0;
    if (!raf) drawVeil();
  }

  /* ---------- bench ---------- */
  const NS = 'http://www.w3.org/2000/svg', pair = $('pair');
  const el = (n, a = {}, ...kids) => { const x = document.createElementNS(NS, n); for (const k in a) if (a[k] != null) x.setAttribute(k, a[k]); x.append(...kids); return x; };
  const svgOf = (d, cls = 'st') => { const s = el('svg', { viewBox: '-2 -2 104 104', 'aria-hidden': 'true' }); s.append(el('path', { d, class: cls })); return s; };
  let geo, dragTo = null, landed = 2, landTimer = 0, wordTimer = 0;
  const cur = () => (bench == null ? null : rows[bench]);
  // what the bench knows about each Korean part
  function known(k) {
    if (bench == null) return { open: false };
    const p = pred[bench * 3 + k], open = opened.has(rows[bench][0]);
    return { p, t: open || p != null ? rows[bench][6 + k] : null, open: open || p != null };
  }
  function renderBench(land) {
    const r = cur(), w = phone ? W - 28 : 632, B = phone ? 104 : 246, h = phone ? 122 : B + 8, M = phone ? h : B;
    const fs = phone ? 32 : 62, hz = phone ? 112 : 232, px = phone ? w * .47 : 322, bx0 = w - B - (phone ? 2 : 4);
    pair.setAttribute('viewBox', `0 0 ${w} ${h}`); pair.setAttribute('width', w); pair.setAttribute('height', h);
    pair.replaceChildren();
    const s = B / 100, ks = [0, 1, 2].map(known);
    const vis = r && ks[1].open ? r[7] : 'a', hasEnd = ks[2].open ? r[8] !== '-' : true;
    const lay = G.layout(vis, hasEnd), L = G.LAY[lay], kind = G.KIND[vis];
    if (r) pair.append(el('text', { x: hz / 2, y: M / 2 + hz * .02, 'font-size': hz, class: 'hz', 'text-anchor': 'middle', 'dominant-baseline': 'central' }, r[0]));
    else pair.append(el('rect', { x: hz * .06, y: B * .06, width: hz * .88, height: B * .88, class: 'outline' }));
    const pyc = phone ? [20, 61, 102] : [B * .17, B * .5, B * .83], vals = r ? [r[1], r[2], r[3]] : [sel.s, sel.v, sel.e];
    const boxes = [
      [L.s[0] - 5, L.s[1] - 5, L.s[2] + 5, L.s[3] + 5],
      kind === 'R' ? [57, 1, 98, L.y[1] + 5] : kind === 'B' ? [1, hasEnd ? 38 : 60, 99, hasEnd ? 61 : 99] : [57, 1, 98, L.y[1] + 4],
      hasEnd ? [15, 62, 89, 99] : phone ? [20, 86, 68, 129] : [30, 100, 70, 112],
    ];
    const anchor = [[L.s[0] - 8, (L.s[1] + L.s[3]) / 2], kind === 'R' ? [4, hasEnd ? 58.5 : 89] : [-1, L.bar], [hasEnd ? 13 : phone ? 36 : 40, hasEnd ? 81 : phone ? 108 : 97]];
    const pw = vals.map((v) => Math.max(phone ? 34 : 60, zero(v ?? '').length * fs * .6 + (phone ? 12 : 22)));
    const from = [0, 1, 2].map((k) => [px + pw[k] / 2 + 4, pyc[k]]), to = anchor.map(([a, b]) => [bx0 + a * s, b * s]);
    geo = { from, to, bx0, s };
    const wires = el('g'); pair.append(wires);
    const wire = (a, b, t, dot) => { const e = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; wires.append(el('path', { d: `M${a[0]} ${a[1]}L${e[0]} ${e[1]}` + (t === 1 && b === to[1] && kind === 'R' ? `H${bx0 + 63 * s}` : ''), class: 'wire' })); if (dot) wires.append(el('circle', { cx: e[0], cy: e[1], r: phone ? 2.2 : 3, class: 'tip' })); };
    const picks = E.C.map((c, k) => (sel[c] != null ? k : -1)).filter((k) => k >= 0);
    if (r) for (let k = 0; k < 3; k++) { const l = E.winner(laws, r, E.K[k]); if (l) E.C.forEach((c, j) => l.cond[c] != null && wire(from[j], to[k], 1)); }
    if (dragTo) for (const k of new Set([...picks, dragTo.k])) wires.append(el('path', { d: `M${from[k]}L${dragTo.x} ${dragTo.y}`, class: 'wire' }));
    else if (picks.length) picks.forEach((k) => wire(from[k], to[want ? E.K.indexOf(want) : k], .45, 1));
    else if (!laws.length && r) wire(from[2], to[2], .6, 1);
    // Cantonese pieces
    E.C.forEach((c, k) => {
      const on = sel[c] != null, g = el('g', { 'data-p': c, role: 'button', tabindex: vals[k] == null ? null : 0, 'aria-pressed': on, 'aria-label': `Cantonese ${['start', 'vowel', 'ending'][k]} ${zero(vals[k] ?? '')}`, class: on ? 'on' : null });
      const hh = phone ? 38 : 68;
      if (vals[k] == null) g.append(el('rect', { x: px - pw[k] / 2 + 6, y: pyc[k] - hh * .32, width: pw[k] - 12, height: hh * .64, class: 'outline' }));
      else g.append(el('rect', { x: px - pw[k] / 2, y: pyc[k] - hh / 2, width: pw[k], height: hh, class: 'hit' + (on ? ' sel' : '') }), el('text', { x: px, y: pyc[k] + fs * .33, 'font-size': fs, 'text-anchor': 'middle', class: 'pc' }, zero(vals[k])));
      pair.append(g);
    });
    // Korean parts, each a separate piece
    const block = el('g', { transform: `translate(${bx0} 0) scale(${s})` }); pair.append(block);
    const layers = [el('g'), el('g')], hits = el('g');
    E.K.forEach((K, k) => {
      const q = ks[k], g = el('g', { class: want === K ? 'want' : null });
      const [x0, y0, x1, y1] = boxes[k], O = (cls) => el('rect', { x: x0 + 2, y: y0 + 2, width: x1 - x0 - 4, height: y1 - y0 - 4, class: cls, 'vector-effect': 'non-scaling-stroke' });
      if (!q.open) g.append(O('outline'));
      else {
        const showY = q.p != null, showB = q.p != null && landed >= 2;
        const dt = G.part(k, q.t, lay), dp = showY ? G.part(k, q.p, lay) : '', mis = 2 / s, anim = (n) => (land && land.has(k) && landed === n ? ' land' : '');
        if (dt || dp) g.append(el('path', { d: showY ? dp + (showB ? dt : '') : dt, class: 'st halo' }));
        if (!showY) g.append(el('path', { d: dt, class: 'st ik' }));
        if (showY && dp) layers[0].append(el('path', { d: dp, class: 'st yy' + anim(1) }));
        if (showB && dt) layers[1].append(el('g', { transform: `translate(${mis} ${mis * .55})`, style: 'mix-blend-mode:var(--blend)' }, el('path', { d: dt, class: 'st bb' + anim(2) })));
        if (k === 2 && q.t === '-') g.append(el('text', { x: phone ? 47 : 50, y: hasEnd ? 85 : phone ? 113 : 107, 'font-size': phone ? 15 : 7, 'text-anchor': 'middle', class: 'sel' }, '∅'));
        if (want === K) g.append(O('outline'));
      }
      block.append(g);
      hits.append(el('g', { 'data-k': K, role: 'button', tabindex: 0, 'aria-label': `Korean ${['start', 'vowel', 'ending'][k]} ${q.open ? jamo(K, q.t) : 'not open'}` }, O('hit')));
    });
    block.append(...layers, hits);
    // the lower bar of a combined vowel is also part of the vowel's target
    if (kind === 'C') hits.children[1].append(el('rect', { x: 1, y: L.bar - (hasEnd ? 10 : 18), width: 60, height: hasEnd ? 20 : 34, class: 'hit' }));
    $('gloss').textContent = r ? D.gloss[r[0]] : '';
    $('open').hidden = !r || ks.every((q) => q.open);
    const cu = $('cursor');
    if (r) Object.assign(cu.style, { display: 'block', left: X(bench) - 1 + 'px', top: Y(bench) - 1 + 'px', width: cw + 2 + 'px', height: ch + 2 + 'px' }); else cu.style.display = 'none';
    for (const b of document.querySelectorAll('.case button')) b.setAttribute('aria-pressed', sel[b.dataset.c] === b.dataset.v);
  }

  /* ---------- lists ---------- */
  const lawText = (l) => [l.cond.s != null ? zero(l.cond.s) + '-' : null, l.cond.v, l.cond.e != null ? zero(l.cond.e) : null].filter((x) => x != null).join('·');
  function renderLaws() {
    const box = $('laws'), keep = box.contains(document.activeElement); box.replaceChildren();
    laws.forEach((l) => {
      const wrap = document.createElement('span'); wrap.className = 'lawbox';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'law'; b.setAttribute('aria-pressed', picked === l);
      if (!rows.some((_, i) => governs(l, i))) b.classList.add('idle');
      b.setAttribute('aria-label', `${lawText(l)} to ${jamo(l.slot, l.val)}`);
      b.append(lawText(l), ' → ');
      if (l.val === '-') b.append('∅'); else b.append(svgOf(G.alone(E.K.indexOf(l.slot), l.val)));
      if (l.slot === 'S') { b.lastChild.style.marginRight = '-6px'; b.append('-'); }
      b.onpointerenter = (e) => { if (e.pointerType === 'mouse') { pointed = l; drawVeil(); } };
      b.onpointerleave = () => { if (pointed) { pointed = null; drawVeil(); } };
      b.onclick = () => { picked = picked === l ? null : l; pointed = null; sel = {}; want = null; renderLaws(); renderWords(); renderBench(); drawVeil(); };
      wrap.append(b);
      if (picked === l) { const d = document.createElement('button'); d.type = 'button'; d.className = 'del'; d.textContent = '×'; d.setAttribute('aria-label', 'Delete law'); d.onclick = (e) => removeLaw(l, e); wrap.append(d); if (keep) setTimeout(() => b.focus({ preventScroll: true })); }
      box.append(wrap);
    });
    $('lawrow').style.visibility = laws.length ? '' : 'hidden'; $('lawall').textContent = `Laws ${laws.length}`;
    if (!laws.length) allLaws(false);
  }
  function allLaws(on) { $('lawrow').classList.toggle('all', on); $('lawall').setAttribute('aria-expanded', on); }
  $('lawall').onclick = () => allLaws(!$('lawrow').classList.contains('all'));
  const shownEn = new Set();
  function renderWords() {
    const box = $('words'); box.replaceChildren();
    for (const [h, k, en] of D.words) {
      if (![...h].every((c) => E.complete(rows, pred, at.get(c)))) continue;
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-expanded', shownEn.has(h)); b.setAttribute('aria-label', `${h} ${k}${shownEn.has(h) ? ' ' + en : ''}`);
      const g = document.createElement('span'); g.className = 'hg';
      for (const c of h) { const r = rows[at.get(c)]; g.append(svgOf(G.block(r[6], r[7], r[8]))); }
      b.append(h, g);
      if (shownEn.has(h)) { const s = document.createElement('span'); s.className = 'en'; s.textContent = en; b.append(s); }
      b.onclick = () => { shownEn.has(h) ? shownEn.delete(h) : shownEn.add(h); renderWords(); };
      box.append(b);
    }
    $('wordrow').classList.toggle('none', !box.children.length);
    const miss = misses(); $('unbtn').hidden = !miss.length; if (miss.length) $('unbtn').replaceChildren(over(miss[0]), 'Unmatched');
  }
  const misses = () => rows.map((_, i) => i).filter((i) => (picked ? governs(picked, i) && picked.val !== rows[i][6 + E.K.indexOf(picked.slot)] : E.differs(rows, pred, i)));
  function over(i) { // both plates of one character
    const r = rows[i], p = [0, 1, 2].map((k) => pred[i * 3 + k]), l = seat(i, p[1] != null, p[2] != null);
    const one = count(pred, i) === 1, piece = (k, v) => (v == null ? '' : !one ? G.part(k, v, l) : v === '-' ? 'M32 97L68 97' : G.alone(k, v));
    const y = p.map((v, k) => piece(k, v)).join(''), b = p.map((v, k) => (v == null ? '' : piece(k, r[6 + k]))).join('');
    const s = el('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
    if (y) s.append(el('path', { d: y, class: 'st yy' })); if (b) s.append(el('path', { d: b, class: 'st bb', transform: 'translate(1.6 .9)' }));
    return s;
  }
  function showUnmatched() {
    const g = $('ungrid'); g.replaceChildren(); const frag = document.createDocumentFragment();
    misses().forEach((i) => {
      const r = rows[i], s = over(i);
      const n = document.createElement('button'); n.type = 'button';
      const a = document.createElement('span'), c = document.createElement('span'); a.className = 'uh'; a.textContent = r[0]; c.className = 'ur'; c.textContent = [r[1], r[2], r[3]].filter((x) => x !== '0' && x !== '-').join('');
      n.append(s, a, c); n.onclick = () => { hideUnmatched(); pick(i, true); }; frag.append(n);
    });
    g.className = frag.childNodes.length < 13 ? 'few' : ''; g.append(frag); $('unmatched').hidden = false; $('unclose').focus();
  }
  const hideUnmatched = () => { $('unmatched').hidden = true; $('unbtn').focus(); };

  /* ---------- actions ---------- */
  const benchPoint = (k) => { const r = pair.getBoundingClientRect(), q = $('sheet').getBoundingClientRect(); return [r.left - q.left + geo.to[k][0], r.top - q.top + geo.to[k][1]]; };
  function applied(k, o) {
    clearTimeout(landTimer); save(); print(...o); renderLaws(); drawVeil();
    clearTimeout(wordTimer); if (calm.matches) renderWords(); else wordTimer = setTimeout(renderWords, 900); // after the blue plate
    if (calm.matches) { landed = 2; renderBench(); return; }
    landed = 1; renderBench(new Set([k]));
    landTimer = setTimeout(() => { landed = 2; renderBench(new Set([k])); }, 480);
  }
  function addLaw(cond, slot, val) {
    const l = { cond: { ...cond }, slot, val }, k = E.K.indexOf(slot);
    laws = laws.filter((x) => !E.sameLaw(x, l)); laws.push(l);
    sel = {}; want = null; picked = null; pointed = null; closeTray();
    if (bench == null) bench = last;
    const o = benchPoint(k); applied(k, o); $('laws').scrollTo(1e5, 1e5);
    $('live').textContent = `${lawText(l)} to ${jamo(slot, val)}`;
  }
  function removeLaw(l) {
    clearTimeout(wordTimer); const k = E.K.indexOf(l.slot); laws = laws.filter((x) => x !== l); picked = pointed = null;
    clearTimeout(landTimer); landed = 2; const o = benchPoint(k); save(); print(...o); renderLaws(); renderWords(); renderBench(); drawVeil(); base.focus({ preventScroll: true });
  }
  let last = bench;
  function pick(i, scroll) {
    bench = last = i; want = null; closeTray(); clearTimeout(landTimer); landed = 2;
    const c = E.canto(rows[i]); for (const k of E.C) if (sel[k] != null && sel[k] !== c[k]) delete sel[k];
    save(); renderBench(); drawVeil(); $('live').textContent = `${rows[i][0]} ${rows[i].slice(1, 4).filter((x) => x !== '0' && x !== '-').join('')}`;
    if (scroll && phone) { const y = Y(i), view = innerHeight - $('bench').offsetHeight - $('foot').offsetHeight; if (y < scrollY + 20 || y > scrollY + view - 30) scrollTo({ top: Math.max(0, y - view / 2) }); }
  }
  function togglePiece(c) {
    const r = cur(); if (!r && sel[c] == null) return;
    picked = null;
    if (want) { const cond = { ...sel, [c]: r ? E.canto(r)[c] : sel[c] }; const w = want; want = null; sel = cond; renderLaws(); return choose(w); }
    if (sel[c] != null) delete sel[c]; else sel[c] = E.canto(r)[c];
    if (!E.size(sel)) { closeTray(); if (bench == null) bench = last; }
    renderLaws(); renderBench(); drawVeil();
  }
  function indexPick(c, v) {
    picked = null; want = null; closeTray();
    if (sel[c] === v) delete sel[c]; else sel[c] = v;
    const r = rows[last], ok = E.covers(sel, r); bench = ok ? last : null;
    renderLaws(); renderBench(); drawVeil();
  }
  function choose(K) { // a Korean piece was touched
    const k = E.K.indexOf(K);
    if (!E.size(sel)) { want = want === K ? null : K; closeTray(); return renderBench(); }
    const q = known(k);
    if (q.open && q.t != null) return addLaw(sel, K, q.t);
    want = K; renderBench(); openTray(K);
  }
  function openTray(K) {
    const t = $('tray'); t.replaceChildren(); t.hidden = false;
    PARTS[K].forEach((v) => {
      const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', jamo(K, v));
      if (v === '-') b.textContent = '∅'; else b.append(svgOf(G.alone(E.K.indexOf(K), v)));
      b.onclick = () => addLaw(sel, K, v); t.append(b);
    });
    t.firstChild.focus({ preventScroll: true });
  }
  function closeTray() { $('tray').hidden = true; }

  /* ---------- input ---------- */
  function cellAt(x, y) {
    let c = Math.max(0, Math.min(cols - 1, Math.floor(x / cw))), r = Math.floor((y - top0) / ch);
    const i = grid.get(r * 1000 + c); return i == null ? -1 : i;
  }
  base.addEventListener('click', (e) => { const i = cellAt(e.offsetX, e.offsetY); if (i >= 0) pick(i); });
  base.addEventListener('pointermove', (e) => { const i = e.pointerType === 'mouse' ? cellAt(e.offsetX, e.offsetY) : -1, h = $('hover'); if (i < 0) h.style.display = 'none'; else Object.assign(h.style, { display: 'block', left: X(i) - 1 + 'px', top: Y(i) - 1 + 'px', width: cw + 2 + 'px', height: ch + 2 + 'px' }); });
  base.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || !fits || !e.isPrimary) return; const i = cellAt(e.offsetX, e.offsetY); if (i >= 0 && i !== bench) pick(i); });
  base.addEventListener('pointerleave', () => { $('hover').style.display = 'none'; });

  let drag = null;
  const target = (x, y) => { const t = document.elementFromPoint(x, y); const g = t && t.closest && t.closest('[data-p],[data-k]'); return g ? (g.dataset.p ? { p: g.dataset.p } : { k: g.dataset.k }) : null; };
  pair.addEventListener('pointerdown', (e) => { const t = target(e.clientX, e.clientY); if (t) { drag = { ...t, x: e.clientX, y: e.clientY, moved: false }; e.preventDefault(); } });
  addEventListener('pointermove', (e) => {
    if (!drag || !drag.p) { if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true; return; }
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    drag.moved = true; const r = pair.getBoundingClientRect(); dragTo = { k: E.C.indexOf(drag.p), x: e.clientX - r.left, y: e.clientY - r.top }; renderBench();
  });
  addEventListener('pointerup', (e) => {
    if (!drag) return; const d = drag, t = target(e.clientX, e.clientY); drag = null; dragTo = null;
    if (!d.moved) { if (d.p) togglePiece(d.p); else choose(d.k); return; }
    const p = d.p || (t && t.p), k = d.k || (t && t.k);
    if (p && k) { const r = cur(), v = r ? E.canto(r)[p] : sel[p]; if (v != null) { sel[p] = v; want = null; return choose(k); } }
    renderBench();
  });
  addEventListener('pointercancel', () => { drag = dragTo = null; renderBench(); });
  $('open').onclick = () => openChar();
  function openChar() { if (bench == null) return; opened.add(rows[bench][0]); cell(bench); save(); renderBench(); drawVeil(); }
  $('unbtn').onclick = showUnmatched; $('unclose').onclick = hideUnmatched;

  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key, a = document.activeElement;
    if (!$('unmatched').hidden) { if (k === 'Escape') hideUnmatched(); return; }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
    if (!$('tray').hidden && dir) {
      const b = [...$('tray').children], i = b.indexOf(a), per = Math.max(1, b.findIndex((x) => x.offsetTop > b[0].offsetTop)) || 1;
      const n = b[(i < 0 ? 0 : i) + dir[0] + dir[1] * per]; if (n) n.focus(); e.preventDefault(); return;
    }
    if (dir) {
      let [c, r] = cells[last]; e.preventDefault();
      for (let s = 0; s < 120; s++) { c += dir[0]; r += dir[1]; if (c < 0 || r < 0 || c >= cols || r >= rowsN) return; const i = grid.get(r * 1000 + c); if (i != null) { base.focus({ preventScroll: true }); return pick(i, true); } }
      return;
    }
    if ('123'.includes(k)) togglePiece(E.C[+k - 1]);
    else if ('qweQWE'.includes(k)) { choose(E.K['qwe'.indexOf(k.toLowerCase())]); e.preventDefault(); }
    else if (k === 'o' || k === 'O') openChar();
    else if (k === 'Backspace' || k === 'Delete') { if (picked) { removeLaw(picked); e.preventDefault(); } }
    else if (k === 'Escape') { sel = {}; want = null; picked = pointed = null; closeTray(); if (bench == null) bench = last; renderLaws(); renderBench(); drawVeil(); }
    else if ((k === 'Enter' || k === ' ') && a && a.dataset && (a.dataset.p || a.dataset.k)) {
      const p = a.dataset.p, q = a.dataset.k; e.preventDefault(); p ? togglePiece(p) : choose(q);
      if ($('tray').hidden) { const n = pair.querySelector(p ? `[data-p=${p}]` : `[data-k=${q}]`); n && n.focus({ preventScroll: true }); }
    }
  });

  function buildCase(id, c, list, name) {
    for (const v of list) { const b = document.createElement('button'); b.type = 'button'; b.dataset.c = c; b.dataset.v = v; b.textContent = zero(v); b.setAttribute('aria-label', `${name} ${v === '0' || v === '-' ? 'none' : v}`); b.onclick = () => indexPick(c, v); $(id).append(b); }
  }
  buildCase('starts', 's', STARTS, 'Start'); buildCase('ends', 'e', ENDS, 'Ending');
  $('colophon').textContent = D.source + '. Characters: Noto Serif CJK, SIL Open Font License.';

  function all() { queue.length && flush(); renderBench(); layoutSheet(); paint(); renderBench(); drawVeil(); }
  renderLaws(); renderWords();
  phone = matchMedia('(max-width:760px),(max-height:620px)').matches; W = document.documentElement.clientWidth; cells = rows.map(() => [0, 0]); cw = ch = top0 = 0;
  let size = '';
  const resize = () => { const s = phone ? innerWidth + '' : innerWidth + 'x' + innerHeight; if (s !== size) { size = s; all(); size = phone ? innerWidth + '' : innerWidth + 'x' + innerHeight; } };
  document.fonts.load('20px Hanja', '八').then(all, all);
  resize();
  addEventListener('resize', resize); dark.addEventListener('change', all);
  // read-only view for tests
  window.baatPal = { get laws() { return laws; }, get pred() { return pred; }, get busy() { return !!raf; }, rows, at, get bench() { return cur() && cur()[0]; }, xy: (c) => [X(at.get(c)) + cw / 2, Y(at.get(c)) + ch / 2], get glyph() { return glyph; }, get cols() { return cols; } };
})();
