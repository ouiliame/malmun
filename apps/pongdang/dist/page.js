(function () {
  'use strict';
  const P = window.Pond, { SMALL, BIG } = P, SPEED = 1.75, X0 = -.42, X1 = 9.12, PAD = 4;
  const PAPER = '#e9e4d6', INK = '#0c0c0b', FIRE = '#ffc61a';
  const cv = document.getElementById('pond'), c = cv.getContext('2d', { alpha: false });
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a + (b - a) * k;
  const seed = new URLSearchParams(location.search).get('seed') | 0 || 11;
  const pond = P.create(seed);
  let r0 = 5; const rnd = () => (r0 = (r0 * 48271) % 2147483647) / 2147483647;
  let W = 0, H = 0, D = 1, sx = 1, sy = 1, y0 = 0, cam = X0, view = 1, land = null, ink = null, wear = null, clock = 0, pale = 0, lampT = -1, lit = 0, windowT = -1, keys = false;
  const X = x => (x - cam) * sx, Y = z => y0 - z * sy, water = x => Y(P.surf(pond, x));

  /* ---------- words ---------- */
  const mk = (kind, x, form) => ({ kind, x, form, syl: P.WORDS[kind].syl.map(() => ({ p: form, v: 0, kick: 0, kv: 0, on: 0 })), born: -1, until: 0, held: false, push: 0, y: 0, yv: 0, beat: 0, slide: 0, sv: 0, dim: 1 });
  const words = { stone: mk('stone', 2.8, SMALL), rain: mk('rain', .5, SMALL), pot: mk('pot', 8.4, BIG) };
  const shown = () => Object.values(words).filter(w => w.born >= 0);
  let sel = words.stone; const ghosts = [];
  const size = w => w.kind === 'stone' ? Math.min(.2 * H, .25 * W) : w.kind === 'rain' ? Math.min(.12 * H, .19 * W) : Math.min(.108 * H, .25 * W);
  const place = (w, i) => {                                       // centre of syllable i on the screen
    const S = size(w);
    if (w.kind === 'stone') return [X(w.x) + (i - .5) * 1.07 * S + w.slide, w.y];   // the stone falls between the two
    if (w.kind === 'rain') return [clamp(X(w.x), 1.12 * S, W - 1.12 * S) + (i % 2 ? .54 : -.54) * S, .045 * H + S * (i < 2 ? .55 : 1.64)];
    return [Math.min(X(w.x), W - 1.14 * S) + (i % 2 ? .54 : -.54) * S, Y(2.06) - S * (i < 2 ? 1.66 : .56)];
  };
  const letters = (w, i) => { const [l, v, t] = P.WORDS[w.kind].syl[i]; return Glyphs.syllable(l, v, t, clamp(w.syl[i].p, -.15, 1.15)); };
  const bounds = w => {
    const S = size(w) / sx; if (w.kind === 'pot') return [w.x, w.x];
    return w.kind === 'stone' ? [Math.max(.15, cam + 1.1 * S), Math.min(7.6, cam + view - 1.1 * S)] : [Math.max(.5, cam + .15), Math.min(7.5, cam + view - .3)];
  };
  const say = w => {
    if (w.kind === 'stone') P.say(pond, 'stone', w.form, w.x);
    if (w.kind === 'rain') { w.until = pond.t + 9; P.say(pond, 'rain', w.form, w.x); }
    w.syl.forEach((s, i) => setTimeout(() => { s.kv += w.form ? 9 : 5; s.on = 1; }, i * 130));
    tell(P.spell(w.kind, w.form));
  };
  const flip = (w, form) => {
    if (w.form === form) return; w.form = form; w.push = 0;
    if (w.kind === 'stone') P.press(pond, clamp(cam + place(w, 0)[0] / sx, .1, 7.9), .05);
    if (w.kind === 'pot') pond.pot.form = form;
    label(); say(w);
  };

  /* ---------- controls for people who don't see the canvas ---------- */
  const box = document.getElementById('controls'), now = document.getElementById('now'), tell = t => { now.textContent = ''; now.textContent = t; };
  const label = () => {
    box.textContent = '';
    for (const w of shown()) for (const [name, act] of [['left', () => move(w, -.3)], ['right', () => move(w, .3)], [w.form ? 'dot up' : 'dot down', () => flip(w, w.form ^ 1)], ['say', () => { Sound.start(); say(w); }]]) {
      if (w.kind === 'pot' && (name === 'left' || name === 'right')) continue;
      const b = document.createElement('button'); b.tabIndex = -1; b.textContent = P.spell(w.kind, w.form) + ': ' + name; b.onclick = act; box.append(b);
    }
    cv.setAttribute('aria-label', P.spell(sel.kind, sel.form));
  };
  const move = (w, d) => { const [a, b] = bounds(w); w.x = clamp(w.x + d, a, b); if (w.kind === 'rain') pond.rain.x = w.x; };

  /* ---------- hands ---------- */
  let grab = null, zoom = 1;
  const EY = () => .03 * H, at = e => [W + (e.clientX - W) / zoom, EY() + (e.clientY - EY()) / zoom];
  const hit = (px, py) => {
    let best = null;
    for (const w of shown()) {
      const S = size(w);
      w.syl.forEach((s, i) => {
        const [x, y] = place(w, i), g = letters(w, i);
        if (g.dot) { const d = Math.hypot(px - x - g.dot.x * S, py - y - g.dot.y * S); if (d < Math.max(24, g.r * S * 1.7) && (!best || !best.dot || d < best.d)) best = { w, i, dot: g.dot, d }; }
        if (!best && Math.abs(px - x) < .56 * S && py > y - (w.kind === 'stone' ? .78 : .55) * S && py < y + (w.kind === 'stone' ? .7 : .55) * S) best = { w, i, dot: null, d: 0 };
      });
    }
    return best;
  };
  cv.addEventListener('pointerdown', e => {
    Sound.start(); keys = false; const [px, py] = at(e), h = hit(px, py); if (!h) { const x = cam + px / sx; if (Math.abs(py - water(clamp(x, 0, 7.9))) < 40 && x > 0 && x < 8) P.press(pond, x, .03); return; }
    if (grab) return; cv.setPointerCapture(e.pointerId); sel = h.w; label();
    grab = { ...h, id: e.pointerId, x: px, y: py, wx: h.w.x, cam, dx: 0, moved: false, t: clock, flipped: false }; h.w.held = !h.dot;
  });
  cv.addEventListener('pointermove', e => {
    const [px, py] = at(e); if (!grab) { const h = hit(px, py); cv.style.cursor = h ? h.dot ? h.dot.ax === 'y' ? 'ns-resize' : 'ew-resize' : 'grab' : 'default'; return; }
    if (e.pointerId !== grab.id) return; const w = grab.w, dx = px - grab.x, dy = py - grab.y; if (Math.hypot(dx, dy) > 7) grab.moved = true;
    if (grab.dot) {
      const s = grab.dot.s, want = w.form ? s[0] - s[1] : s[1] - s[0], f = (grab.dot.ax === 'y' ? dy : dx) / (want * size(w));
      if (f > .8) { flip(w, w.form ^ 1); grab.x = px; grab.y = py; grab.flipped = true; } else w.push = .36 * clamp(f / .8, -.15, 1);
    } else if (grab.moved) { const [a, b] = bounds(w); grab.dx = dx; w.x = clamp(grab.wx + dx / sx + cam - grab.cam, a, b); if (w.kind === 'rain') pond.rain.x = w.x; cv.style.cursor = 'grabbing'; }
  });
  const drop = e => { if (!grab || e.pointerId !== grab.id) return; const g = grab; grab = null; g.w.held = false; g.w.push = 0; if (!g.moved && !g.flipped && e.type === 'pointerup') say(g.w); };
  cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);
  const down = new Set(); let typed = '';
  // Letters on a two-set Korean keyboard, by where the key is.
  const SPELL = [['VHDEKD', 'stone', 0], ['VNDEJD', 'stone', 1], ['WHFHR', 'rain', 0], ['WNFNR', 'rain', 1], ['QHRMF', 'pot', 0], ['QNRMF', 'pot', 1]];
  addEventListener('keydown', e => {
    const k = e.key; if (e.ctrlKey || e.metaKey || e.altKey || (e.target !== cv && ['Tab', 'Enter', ' '].includes(k) && e.target.tagName === 'BUTTON')) return; Sound.start(); keys = true;
    if (k === 'Tab') { const l = shown(), i = l.indexOf(sel) + (e.shiftKey ? -1 : 1); if (l[i]) { sel = l[i]; label(); tell(P.spell(sel.kind, sel.form)); e.preventDefault(); } return; }
    if (k.startsWith('Arrow') || k === 'Enter' || k === ' ') e.preventDefault();
    if (k === 'ArrowLeft' || k === 'ArrowRight') down.add(k);
    if (sel.born < 0) return;
    if (k === 'ArrowDown' && !e.repeat) flip(sel, BIG); if (k === 'ArrowUp' && !e.repeat) flip(sel, SMALL);
    if (k === 'Enter' || k === ' ') { if (e.repeat) sel.held = true; else say(sel); }
    if (/^Key/.test(e.code) && !e.repeat) {
      typed = (typed + e.code[3]).slice(-6);
      for (const [q, kind, form] of SPELL) if (typed.endsWith(q)) { const w = words[kind]; if (w.born < 0) break; sel = w; typed = ''; if (w.form !== form) flip(w, form); else say(w); label(); break; }
    }
  });
  addEventListener('keyup', e => { down.delete(e.key); if (e.key === 'Enter' || e.key === ' ') sel.held = false; });
  addEventListener('blur', () => { down.clear(); for (const w of shown()) w.held = false; });
  const mute = document.getElementById('mute'); mute.onclick = e => { if (e.detail) cv.focus({ preventScroll: true }); const m = mute.getAttribute('aria-pressed') !== 'true'; mute.setAttribute('aria-pressed', m); Sound.start(); Sound.mute(m); };

  /* ---------- the stone, the ink and the paper ---------- */
  const canvas = (w, h) => { const k = document.createElement('canvas'); k.width = Math.ceil(w); k.height = Math.ceil(h); return k; };
  function makeInk() {
    r0 = 5; const T = 512, k = canvas(T, T), g = k.getContext('2d'), im = g.createImageData(T, T), d = im.data;
    const grid = n => { const a = Float32Array.from({ length: n * n }, rnd); return (x, y) => { x *= n / T; y *= n / T; const i = x | 0, j = y | 0, u = x - i, v = y - j, f = t => t * t * (3 - 2 * t), A = (p, q) => a[(q % n) * n + p % n]; return mix(mix(A(i, j), A(i + 1, j), f(u)), mix(A(i, j + 1), A(i + 1, j + 1), f(u)), f(v)); }; };
    const a = grid(9), b = grid(34), e = grid(128), wx = grid(170);
    const wk = canvas(T, T), wg = wk.getContext('2d'), wm = wg.createImageData(T, T);
    for (let y = 0, i = 0; y < T; y++) for (let x = 0; x < T; x++, i += 4) {
      const n = .45 * a(x, y) + .3 * b(x, y) + .25 * e(x, y), s = rnd(), pit = s > .9965 - .012 * Math.max(0, n - .55) ? 60 * rnd() + 25 : 0, v = 7 + 30 * Math.max(0, n - .3) + 5 * s + pit;
      d[i] = v * 1.02; d[i + 1] = v; d[i + 2] = v * .95; d[i + 3] = 255;
      const q = .55 * wx(x, y) + .3 * e(x, y) + .15 * b(x, y);
      wm.data[i] = wm.data[i + 1] = 11; wm.data[i + 2] = 10; wm.data[i + 3] = 255 * clamp((q - .69) * 7, 0, .92) + 20 * s;
    }
    g.putImageData(im, 0, 0); wg.putImageData(wm, 0, 0);
    // paper fibres, in both
    for (const [m, col, n] of [[g, 'rgba(233,228,214,', 90], [wg, 'rgba(12,12,11,', 130]]) for (let i = 0; i < n; i++) {
      const x = rnd() * T, y = rnd() * T, an = rnd() * 6.3, l = 8 + 30 * rnd(); m.strokeStyle = col + (m === wg ? .05 + .6 * rnd() : .02 + .07 * rnd()) + ')'; m.lineWidth = .5 + .5 * rnd();
      m.beginPath(); m.moveTo(x, y); m.quadraticCurveTo(x + l * Math.cos(an + .2) * .5, y + l * Math.sin(an + .2) * .5, x + l * Math.cos(an), y + l * Math.sin(an)); m.stroke();
    }
    return [k, wk];
  }
  function line(g, pts) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); }
  const soil = x => x < 0 ? .95 + .1 * -x : x > 8.02 ? Math.max(.2, .5 - .12 * (x - 8.02)) : x > 7.98 ? P.WEIR : P.ground(x);
  function carve() {                                              // everything that doesn't move, once
    const w = (X1 - X0 + 2 * PAD) * sx; land = canvas(w * D, H * D); ink = canvas(w * D, H * D);
    const [tile, worn] = carve.tex || (carve.tex = makeInk()); wear = c.createPattern(worn, 'repeat');
    const k = ink.getContext('2d'); k.fillStyle = k.createPattern(tile, 'repeat'); k.fillRect(0, 0, ink.width, ink.height);
    k.scale(D, D); r0 = 77;                                       // where the tapping pad landed
    for (let i = 0; i < w * H / 5200; i++) { const x = rnd() * w, y = rnd() * H, r = 26 + 50 * rnd(); k.fillStyle = rnd() < .6 ? 'rgba(0,0,0,.13)' : 'rgba(233,228,214,.017)'; k.beginPath(); k.ellipse(x, y, r, r * (.7 + .3 * rnd()), rnd() * 3, 0, 7); k.fill(); }
    const g = land.getContext('2d'); g.scale(D, D); const x = v => (v - X0 + PAD) * sx, u = sx / 151;
    g.strokeStyle = PAPER; g.fillStyle = PAPER; g.lineJoin = 'round'; g.lineCap = 'round';
    const top = []; for (let v = X0 - PAD; v < X1 + PAD; v += .02) top.push([v, soil(v)]);
    g.fillStyle = 'rgba(12,12,11,.86)'; line(g, top.map(([v, z]) => [x(v), Y(z)])); g.lineTo(w, H); g.lineTo(0, H); g.fill();
    // strata: the bed again and again, more broken the deeper it goes
    r0 = 31; for (let n = 0; n < 11; n++) {
      const off = n ? 7 * u + n * n * 1.25 * u + n * 6 * u : 0; g.lineWidth = Math.max(.7, (n ? 2.5 - n * .17 : 3.8) * u); let on = true, left = 40;
      g.beginPath();
      for (const [v, z] of top) {
        const px = x(v), py = Y(z * (1 - n * .055)) + off + Math.sin(v * 5 + n * 1.7) * n * .35 * u;
        if (n && --left < 0) { on = !on; left = on ? 6 + rnd() * (60 - n * 4) : 2 + rnd() * n * 7; }
        if (on) g.lineTo(px, py); else g.moveTo(px, py);
      }
      g.stroke();
    }
    // the ledge
    g.fillStyle = PAPER; const edge = [[-5, 1.62], [-.1, 1.5], [.3, 1.52], [.72, 1.44], [1.13, 1.4], [1.17, 1.345], [.98, 1.29], [.62, 1.27], [.5, 1.2], [.2, 1.17], [.06, 1.06], [-.18, .97], [-5, .9]];
    line(g, edge.map(([a, b]) => [x(a), Y(b)])); g.closePath(); g.fill();
    g.strokeStyle = INK; for (let n = 0; n < 7; n++) { g.lineWidth = (1.4 + rnd() * 1.6) * u; g.beginPath(); const z = 1.43 - n * .062, e = 1.02 - n * .13 - .1 * rnd(); for (let v = -.6; v < e; v += .05) { if (rnd() < .07) g.moveTo(x(v), Y(z + .012 * Math.sin(v * 9 + n))); else g.lineTo(x(v), Y(z + .012 * Math.sin(v * 9 + n) - .03 * v)); } g.stroke(); }
    house(g, x, u);
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = g.createPattern(worn, 'repeat'); g.setTransform(1, 0, 0, 1, 0, 0); g.fillRect(0, 0, land.width, land.height);
  }
  const HOB = 8.2, HOBZ = 1.2, PAN = .26, LAMP = [7.66, 1.3];
  function house(g, x, u) {
    const R = (a, b, p, q, f) => { g.fillStyle = f || PAPER; g.fillRect(x(a), Y(q), x(p) - x(a), Y(b) - Y(q)); };
    for (const v of [7.86, 8.52, 9.12]) R(v - .025, soil(v) - .01, v + .025, .97);
    R(7.72, .96, 9.3, 1.03); R(7.72, .985, 9.3, .993, INK);
    for (const v of [7.86, 8.52]) R(v - .02, 1.03, v + .02, 1.66);
    R(8.52, 1.03, 9.2, 1.66); for (const v of [8.56, 9.15]) R(v, 1.05, v + .012, 1.64, INK); R(8.54, 1.12, 9.2, 1.13, INK);
    R(8.7, 1.2, 9.03, 1.56, INK);
    // thatch
    g.fillStyle = PAPER; g.beginPath(); g.moveTo(x(7.56), Y(1.6)); g.quadraticCurveTo(x(7.72), Y(1.95), x(8.12), Y(1.99)); g.lineTo(x(8.8), Y(2)); g.quadraticCurveTo(x(9.25), Y(1.95), x(9.42), Y(1.58)); g.quadraticCurveTo(x(8.5), Y(1.68), x(7.56), Y(1.6)); g.fill();
    g.strokeStyle = INK; g.lineWidth = 1.3 * u; for (let n = 0; n < 25; n++) { const v = 7.66 + n * .072, t = clamp((v - 7.56) / .5, .12, 1), s = clamp((9.42 - v) / .5, .12, 1), h = 1.6 + .37 * Math.sin(Math.min(t, s) * 1.57); g.beginPath(); g.moveTo(x(v), Y(1.655)); g.quadraticCurveTo(x(v + (8.45 - v) * .05), Y(mix(1.65, h, .6)), x(v + (8.45 - v) * .15), Y(h - .02 - .05 * rnd())); g.stroke(); }
    g.lineWidth = 2 * u; g.beginPath(); g.moveTo(x(7.72), Y(1.79)); g.quadraticCurveTo(x(8.5), Y(1.87), x(9.3), Y(1.79)); g.stroke();
    // hearth
    R(HOB - .29, 1.03, HOB + .29, HOBZ - .015); g.fillStyle = INK; g.beginPath(); g.ellipse(x(HOB), Y(1.03), .11 * sx, .11 * sy, 0, Math.PI, 0); g.fill();
    // lamp bracket
    g.strokeStyle = PAPER; g.lineWidth = 1.8 * u; g.beginPath(); g.moveTo(x(LAMP[0]), Y(1.6)); g.lineTo(x(LAMP[0]), Y(1.42)); g.stroke();
  }
  function resize() {
    W = innerWidth; H = innerHeight; D = Math.min(devicePixelRatio || 1, 2); if (W * H * D * D > 3.4e6) D = Math.max(1, Math.sqrt(3.4e6 / W / H));
    D *= fine; cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    sx = clamp(W / (X1 - X0), .135 * H, .2 * H); sy = sx * P.EX; view = W / sx; y0 = Math.round(.8 * H - (W < 600 ? .03 * H : 0));
    const lim = X1 - view; if (view > X1 - X0) cam = (X0 + X1 - view) / 2; else cam = clamp(cam, X0, lim); carve();
  }

  /* ---------- time ---------- */
  const spring = (o, k, v, to, stiff, damp, dt) => { o[v] += ((to - o[k]) * stiff - o[v] * damp) * dt; o[k] += o[v] * dt; };
  let first = null;
  function tick(dt) {
    clock += dt;
    if (!first && clock > .75) { first = P.dropStone(pond, 1.12, P.STONE[SMALL], 1.49, 2.75, 1.5); }
    if (first && first.hit && words.stone.born < 0) { words.stone.x = clamp(first.x, ...bounds(words.stone)); words.stone.born = clock; words.stone.y = water(first.x); label(); }
    if (words.stone.born >= 0 && words.rain.born < 0 && clock > words.stone.born + 1.5) { const w = words.rain; w.x = clamp(w.x, ...bounds(w)); w.born = clock; w.until = 1e9; P.say(pond, 'rain', SMALL, w.x); label(); }
    if (pond.pot.on && words.pot.born < 0) { words.pot.born = clock; label(); }
    for (const k of down) move(sel, (k === 'ArrowLeft' ? -1 : 1) * 1.7 * dt);
    const w = words.rain; if (w.held) { if (pond.t > w.until - 8) w.until = Math.max(pond.t + 3, w.until === 1e9 ? 0 : w.until); if (w.until === 1e9) w.until = pond.t + 9; if (!pond.rain.on) P.say(pond, 'rain', w.form, w.x); }
    pond.rain.form = w.form; if (pond.rain.on && pond.t > w.until) pond.rain.on = false;
    for (let n = Math.min(80, Math.round(dt * SPEED / P.dt)); n > 0; n--) P.step(pond);
    for (const e of pond.events) {
      const pan = e.x == null ? 0 : clamp((X(e.x) / W) * 1.6 - .8, -.9, .9);
      if (e.type === 'stone') Sound.stone(e, pan); else if (e.type === 'plip') { Sound.plip(e, pan); if (marks.length < 160 && e.wet) marks.push({ x: e.x, r: e.r, t: 0 }); }
      else if (e.type === 'out') { Sound.out(); smoke.push({ x: e.x, t: 0 }); } else if (e.type === 'lamp') { lampT = clock; Sound.light(); } else if (e.type === 'bub') Sound.bub(e, .5); else if (e.type === 'hiss') Sound.hiss(); else if (e.type === 'window') { windowT = clock; Sound.light(); } else if (e.type === 'stove') Sound.light();
    }
    pond.events.length = 0;
    if (lampT >= 0 && clock > lampT + 3 && !pond.pot.on) P.startPot(pond);
    if (windowT >= 0) pale = Math.min(1, pale + dt / 5);
    // camera, on narrow screens
    if (view < X1 - X0) { const b = pond.boat, at = b ? b.x : P.START, k = clamp((at - 2) / 2, 0, 1);
      const to = pond.lamp ? X1 - view : clamp(at - mix(1.2, .83 * view, k), X0, X1 - view); cam += (to - cam) * Math.min(1, 1.5 * dt); if (grab && grab.moved && !grab.dot) { const [p, q] = bounds(grab.w); grab.w.x = clamp(grab.wx + grab.dx / sx + cam - grab.cam, p, q); if (grab.w.kind === 'rain') pond.rain.x = grab.w.x; } if (!grab) for (const k of [words.stone, words.rain]) if (k.born >= 0) move(k, 0); }
    // the boat reads first: the word on the water gives way to it, and pales where it can't
    {
      const w = words.stone, S = size(w), half = 1.12 * S, m = .36 * sx, b = pond.boat, d = b ? X(b.x) - X(w.x) : 1e9, need = half + m - Math.abs(d), room = d > 0 ? Math.max(0, X(w.x) - half - 4) : Math.max(0, W - X(w.x) - half - 4), far = Math.min(.75 * S, room);
      spring(w, 'slide', 'sv', need > 0 && need < 1.6 * S ? -Math.sign(d) * Math.min(need, far) : 0, 40, 12, dt);
      const over = b ? clamp((half + m * .8 - Math.abs(d - w.slide)) / (.3 * S), 0, 1) : 0, busy = lampT >= 0 && (windowT < 0 || clock < windowT + 5);
      for (const k of [w, words.rain]) k.dim += ((busy ? .16 : k === w ? 1 - .62 * over * (grab && grab.w === w ? .4 : 1) : 1) - k.dim) * Math.min(1, 3.5 * dt);
      if (busy && !grab && !down.size) { if (w.x > 3) w.x += (2.7 - w.x) * Math.min(1, 1.2 * dt); if (words.rain.until > pond.t + 1) words.rain.until = pond.t + 1; }
      const look = busy && clock > lampT + 1.6 && view >= X1 - X0 ? 1.3 : 1; zoom += (look - zoom) * (1 - Math.exp(-dt * .9)); if (Math.abs(zoom - look) < .002) zoom = look;
    }
    // letters have weight
    const st = words.stone, S = size(st); let mean = 0; for (let i = -2; i <= 2; i++) mean += water(clamp(st.x + i * .18 * S / sx, .02, 7.98)) / 5;
    spring(st, 'y', 'yv', mean, 60, 9, dt);
    for (const w of shown()) {
      w.syl.forEach((s, i) => { const near = w.form ? 1 - w.push : w.push, lag = i ? 150 : 260; spring(s, 'p', 'v', near, lag, 17, dt); spring(s, 'kick', 'kv', 0, 190, 13, dt); s.on = Math.max(0, s.on - dt * 2); });
      const going = w.kind === 'rain' ? pond.rain.on : w.kind === 'pot' ? pond.pot.lit : false;
      if (going && clock > w.born + 1.2 && (w.beat += dt * (w.form ? 5.2 : 4.2)) > 1) { w.beat -= 1; w.n = ((w.n | 0) + 1) % 4; w.syl[w.n].kv += w.form ? 2.6 : 1.2; if (w.kind === 'rain' && w.n === 3 && (w.held || w.form)) ghosts.push({ x: w.x, t: 0, form: w.form }); }
    }
    for (const l of [marks, smoke, ghosts]) for (let i = l.length - 1; i >= 0; i--) if ((l[i].t += dt) > (l === marks ? .5 : l === smoke ? 2.4 : 1.5)) l.splice(i, 1);
  }

  /* ---------- drawing ---------- */
  const marks = [], smoke = [], act = new Float32Array(P.N);
  function glyph(w, i, x, y, S, a, form) {
    const g = form == null ? letters(w, i) : Glyphs.syllable(...P.WORDS[w.kind].syl[i], form), T = S * (w.kind === 'stone' ? .092 : .098), riding = w.kind === 'stone' && form == null, s = w.syl[i], k = form == null ? s.kick * S * .05 : 0;
    c.globalAlpha = a; c.lineCap = 'butt'; c.lineJoin = 'miter'; c.fillStyle = PAPER; const halo = riding ? 9 : 5;
    const night = `rgb(${12 + 15 * pale | 0},${12 + 17 * pale | 0},${11 + 21 * pale | 0})`, cut = (w, under) => { c.lineCap = 'square'; c.strokeStyle = under ? INK : night; c.lineWidth = w + halo; c.stroke(); c.lineCap = 'butt'; c.strokeStyle = PAPER; c.lineWidth = w; c.stroke(); };
    c.beginPath(); for (const q of g.S) { const lift = riding ? -k : k; for (let j = 0; j < q.length; j += 2) c[j ? 'lineTo' : 'moveTo'](x + q[j] * S, y + q[j + 1] * S + lift); } cut(T);
    for (const q of g.rings) { c.beginPath(); c.ellipse(x + q[0] * S, y + q[1] * S + k * 1.5, q[2] * S * (1 + .02 * s.kick), q[2] * S * (1 - .02 * s.kick), 0, 0, 7); if (riding) { c.fillStyle = INK; c.fill(); c.fillStyle = PAPER; } cut(T, riding); }
    if (g.bar) {
      const dip = form == null ? S * .07 * Math.sin(clamp(w.form ? s.p * -1 + 1 : s.p, 0, 1) * Math.PI) * (w.form ? -1 : 1) : 0;
      const ys = Array.from({ length: 21 }, (_, j) => { const wx = cam + (x + mix(g.bar.x0, g.bar.x1, j / 20) * S) / sx; return riding ? wx > 0 && wx < 7.98 && P.depth(pond, wx) > .012 ? clamp(skin(wx), y - .2 * S, y + .2 * S) : y : y + g.bar.y * S + k * .5; });
      if (riding) for (let n = 0; n < 2; n++) for (let j = 0, was = ys[0]; j < 21; j++) { const v = ys[j]; ys[j] = (was + 2 * v + (j < 20 ? ys[j + 1] : v)) / 4; was = v; }
      c.beginPath(); for (let j = 0; j <= 20; j++) { const u = mix(g.bar.x0, g.bar.x1, j / 20); c.lineTo(x + u * S, ys[j] + dip * Math.exp(-((u / .16) ** 2))); } cut(T * 1.08);
    }
    if (g.dot) { const idle = form != null || calm.matches || w.form || grab ? 0 : Math.max(0, Math.sin(clock * 2.1)) ** 3 * .035 * S * (w.kind === 'pot' ? 0 : 1) * (i ? .3 : 1); c.beginPath(); c.arc(x + g.dot.x * S - (g.dot.ax === 'x' ? idle : 0), y + g.dot.y * S + (g.dot.ax === 'y' ? idle : 0) + k, g.r * S, 0, 7); c.strokeStyle = INK; c.lineWidth = halo; c.stroke(); c.fill(); }
    c.globalAlpha = 1;
  }
  function word(w) {
    const S = size(w), age = clock - w.born;
    w.syl.forEach((s, i) => {
      const a = clamp((age - i * (w.kind === 'stone' ? .16 : .13)) / .55, 0, 1); if (a <= 0) return; const e = 1 - (1 - a) ** 3, [x, y] = place(w, i);
      const off = w.kind === 'stone' ? (1 - e) * .55 * S : (1 - e) * -.2 * S; glyph(w, i, x, y + off, S * mix(w.kind === 'stone' ? .55 : 1, 1, e), (w.kind === 'stone' ? Math.min(1, a * 2) : a) * w.dim);
    });
    if (keys && w === sel && document.activeElement === cv) { const [x, y] = place(w, 0), [xl] = place(w, 1), t = w.kind === 'stone' ? y - .92 * S : 0; c.globalAlpha = w.dim; c.strokeStyle = PAPER; c.lineWidth = 2; const l = x - .62 * S - (w.kind === 'pot' ? 0 : 0), r = xl + .62 * S, ty = w.kind === 'stone' ? y - .84 * S : place(w, 0)[1] - .56 * S, by = w.kind === 'stone' ? y + .74 * S : place(w, 3)[1] + .6 * S; for (const [px, d] of [[l, 1], [r, -1]]) { c.beginPath(); c.moveTo(px + d * 9, ty); c.lineTo(px, ty); c.lineTo(px, by); c.lineTo(px + d * 9, by); c.stroke(); } c.globalAlpha = 1; }
  }
  function flame(x, y, h, seedy) {
    const t = clock * 9 + seedy, l = calm.matches ? 0 : (Math.sin(t) * .5 + Math.sin(t * 1.73) * .5) * h * .1, k = h * (calm.matches ? 1 : 1 + .07 * Math.sin(t * 1.31));
    c.beginPath(); c.moveTo(x + l, y - k * .72); c.bezierCurveTo(x + h * .1 + l * .4, y - k * .3, x + h * .33, y - h * .08, x + h * .27, y + h * .13); c.bezierCurveTo(x + h * .2, y + h * .34, x - h * .2, y + h * .34, x - h * .27, y + h * .13); c.bezierCurveTo(x - h * .33, y - h * .1, x - h * .08 + l * .4, y - k * .3, x + l, y - k * .72); c.closePath();
    c.strokeStyle = INK; c.lineWidth = 4; c.stroke(); c.fillStyle = FIRE; c.fill();
  }
  function boat(b) {
    const u = sx * .285, v = sy * .165; c.save(); c.translate(X(b.x), Y(b.z) - (calm.matches || b.aground ? 0 : Math.sin(clock * 1.7 + b.x) * 1.1)); c.rotate(-b.tilt); c.lineJoin = 'round';
    const hull = [[-1.1, -.42], [-.66, .5], [.66, .5], [1.1, -.42], [.42, -.2], [0, -1.05], [-.42, -.2]]; line(c, hull.map(p => [p[0] * u, p[1] * v])); c.closePath();
    c.strokeStyle = INK; c.lineWidth = 7; c.stroke();
    if (b.lit) { c.fillStyle = PAPER; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.5; } else { c.fillStyle = INK; c.fill(); c.strokeStyle = PAPER; c.lineWidth = 1.7; c.stroke(); c.lineWidth = 1; }
    line(c, [[-1.1 * u, -.42 * v], [-.42 * u, -.2 * v], [0, .06 * v], [.42 * u, -.2 * v], [1.1 * u, -.42 * v]]); c.stroke(); line(c, [[0, -1.05 * v], [0, .06 * v]]); c.stroke();
    c.restore();
  }
  function reeds() {
    r0 = 900; c.lineCap = 'round'; c.strokeStyle = PAPER;
    const clump = (at, n, tall, spread) => { for (let i = 0; i < n; i++) {
      const x = at + (rnd() - .5) * spread, h = tall * (.55 + .5 * rnd()), lean = (rnd() - .45) * .22, j = clamp(Math.floor(x / P.dx), 1, P.N - 2), sw = (calm.matches ? 0 : .02 * Math.sin(clock * .9 + x * 3 + i)) + clamp(act[j] * .5, -.12, .12), z = soil(x), tx = X(x + lean + sw), ty = Y(z + h);
      c.lineWidth = 1.2 + 1.4 * rnd(); c.beginPath(); c.moveTo(X(x), Y(z) + 2); c.quadraticCurveTo(X(x + lean * .15), Y(z + h * .6), tx, ty); c.stroke();
      if (rnd() < .42) { c.lineWidth = 5 * sx / 151; c.beginPath(); c.moveTo(mix(X(x + lean * .3), tx, .55), Y(z + h * .84)); c.lineTo(tx, ty); c.stroke(); }
    } };
    clump(.62, 9, .42, .5); clump(5.22, 8, .5, .26); clump(7.35, 6, .34, .28); clump(6.6, 3, .8, .2);
  }
  // The drawn line rounds off waves narrower than about seven cells; the pond itself is left alone.
  const smooth = new Float32Array(P.N), tmp = new Float32Array(P.N);
  function shape() {
    const { h, base, o } = pond, n = P.N, wet = i => i >= 0 && i < n && h[i] > .01;
    for (let i = 0; i < n; i++) smooth[i] = base[i] + o[i] + h[i];
    for (let k = 0; k < 6; k++) { tmp.set(smooth); for (let i = 0; i < n; i++) if (wet(i)) smooth[i] = ((wet(i - 1) ? tmp[i - 1] : tmp[i]) + 2 * tmp[i] + (wet(i + 1) ? tmp[i + 1] : tmp[i])) / 4; }
    for (let i = 0; i < n; i++) smooth[i] = h[i] > .01 ? Math.max(.004, smooth[i] - base[i] - o[i]) : h[i];
    return smooth;
  }
  const skin = x => { const f = clamp(x / P.dx - .5, 0, P.N - 1.001), i = f | 0, k = f - i, z = j => pond.base[j] + pond.o[j] + smooth[j]; return Y(z(i) * (1 - k) + z(i + 1) * k); };
  function draw() {
    const z = zoom * D, zx = D * W * (1 - zoom), zy = D * EY() * (1 - zoom), base0 = () => c.setTransform(z, 0, 0, z, zx, zy);
    base0(); const ox = (cam - X0 + PAD) * sx;
    c.drawImage(ink, -ox, 0, ink.width / D, ink.height / D);
    if (pale) { c.globalCompositeOperation = 'lighter'; c.fillStyle = `rgba(17,19,23,${pale})`; c.fillRect(0, 0, W, H); c.globalCompositeOperation = 'source-over'; }
    const { q, base, o } = pond, h = shape(), SX = i => X((i + .5) * P.dx);
    // where there is water, the black is a shade denser
    c.fillStyle = 'rgba(0,0,0,.56)'; c.beginPath(); c.moveTo(X(0), Y(base[0])); let last = 0;
    for (let i = 0; i < P.N; i++) c.lineTo(SX(i), Y(base[i] + o[i] + h[i])); c.lineTo(X(8), Y(base[199] + h[199])); for (let i = P.N - 1; i >= 0; i--) c.lineTo(SX(i), Y(base[i]) + 2); c.fill();
    // a stone going down into the mud goes out of sight at the old bed
    c.save(); c.beginPath(); c.moveTo(X(-1), -H); for (let i = 0; i < P.N; i++) c.lineTo(SX(i), Y(base[i]) + 2); c.lineTo(X(9), Y(base[199])); c.lineTo(X(9), -H); c.clip();
    for (const s of pond.stones) if (s.hit) stone(s); c.restore();
    c.drawImage(land, -ox, 0, land.width / D, land.height / D);
    for (let i = 0; i < P.N; i++) act[i] += ((q[i] + q[i + 1]) * .5 - act[i]) * .3;
    reeds();
    // moving water leaves lines below itself, as a carver would cut it
    c.lineCap = 'round'; c.strokeStyle = PAPER;
    for (let n = 1; n < 5; n++) { c.beginPath(); let pen = false; for (let i = 0; i < P.N; i++) { const m = Math.abs(act[i]) * 34 - n * .8 + .6 * Math.sin(i * .37 + n * 2.1), d = h[i] * sy; if (m > 0 && d > n * 11 + 5) { const y = mix(Y(base[i] + o[i] + h[i]), Y(P.WEIR), .1 * n) + n * 9.5; pen ? c.lineTo(SX(i), y) : c.moveTo(SX(i), y); pen = true; } else pen = false; } c.lineWidth = 2 - n * .3; c.stroke(); }
    // the surface
    c.lineWidth = Math.max(1.8, sx / 70); c.lineJoin = 'round'; c.beginPath(); let pen = false;
    for (let i = 0; i < P.N; i++) { if (h[i] > .006) { const y = Y(base[i] + o[i] + h[i]); pen ? c.lineTo(SX(i), y) : c.moveTo(SX(i), y); pen = true; } else pen = false; }
    if (pen) { const e = Y(base[199] + h[199]); c.lineTo(X(8), e); } c.stroke();
    if (pond.over !== pond.vol.over) { const d = (pond.vol.over - (pond.over || 0)); pond.over = pond.vol.over; pond.fall = mix(pond.fall || 0, d * 60, .1); } else pond.fall = (pond.fall || 0) * .96;
    if (pond.fall > .002) {                                       // over the lip and away under the house
      const top = base[199] + h[199], e = top - P.WEIR; c.lineCap = 'round';
      for (let n = 0; n < 5; n++) { const z = P.WEIR + e * (1 - n / 4.4), far = .1 + .5 * Math.sqrt(Math.max(0, z - .42)) * (.35 + e); if (n && e * sy < n * 9) break; c.lineWidth = n ? 1.5 : Math.max(1.8, sx / 70); if (n) { c.setLineDash([14, 9]); c.lineDashOffset = -clock * 120 + n * 7; } c.beginPath(); c.moveTo(X(7.99), Y(z)); c.bezierCurveTo(X(8 + far * .6), Y(z - .01), X(8 + far), Y(mix(z, .45, .5)), X(8.02 + far * 1.15), Y(soil(8.05 + far * 1.15))); c.stroke(); }
      c.setLineDash([]);
    }
    // rings where drops land
    for (const m of marks) { const k = m.t / .5, w = (4 + m.r * 900) * k, y = skin(m.x); c.globalAlpha = 1 - k; c.lineWidth = 1.4; c.beginPath(); c.ellipse(X(m.x), y + 3, w, w * .22, 0, 0, 7); c.stroke(); } c.globalAlpha = 1;
    for (const w of shown()) word(w);
    for (const g of ghosts) { const S = size(words.rain) * .44, yb = place(words.rain, 3)[1] + size(words.rain) * .95, ye = g.x < 1.4 ? Y(1.6) : skin(g.x), k = g.t / 1.5, y = mix(yb, ye, k * k); if (ye < yb + S || Math.abs(X(g.x) - X(words.stone.x) - words.stone.slide) < 1.2 * size(words.stone) + 1.1 * S) continue; for (let i = 0; i < 2; i++) glyph(words.rain, i, X(g.x) + (i ? .26 : -.26) * size(words.rain), y, S, .8 * Math.sin(Math.PI * Math.min(1, k * 1.05)) ** .6, g.form); }
    for (const s of pond.stones) if (!s.hit) stone(s);
    for (const b of pond.dark) boat(b); if (pond.boat) boat(pond.boat);
    // drops
    c.lineCap = 'round'; c.strokeStyle = c.fillStyle = PAPER; const eaves = .045 * H + 2.3 * size(words.rain);   // rain comes out from under its word
    for (const heavy of [0, 1]) { c.lineWidth = heavy ? 2.3 : 1.2; c.beginPath(); for (const d of pond.drops) if (d.rain && (d.r > .008) == heavy) { const x = X(d.x), y = Y(d.z); if (y < eaves) continue; c.moveTo(x, y); c.lineTo(x, Math.max(eaves, y - (heavy ? 25 : 11))); } c.stroke(); }
    for (const d of pond.drops) if (!d.rain) { const r = Math.max(1.4, d.r * sx * .9); c.beginPath(); c.ellipse(X(d.x), Y(d.z), r, r * 1.25, 0, 0, 7); c.fill(); }
    pot();
    lamp();
    c.fillStyle = wear; c.setTransform(zoom, 0, 0, zoom, Math.round(zx - cam * sx * z), Math.round(zy)); c.fillRect(Math.round(cam * sx * D), 0, cv.width, cv.height); base0();
    fires();
  }
  function stone(s) { const r = s.r * sx, x = X(s.x), y = Y(s.z); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = PAPER; c.fill(); c.strokeStyle = INK; c.lineWidth = Math.max(2, r * .09); c.stroke(); if (r > 20) { c.lineWidth = 1.6; c.beginPath(); c.arc(x + r * .1, y + r * .1, r * .72, .3, 1.7); c.stroke(); c.beginPath(); c.arc(x + r * .06, y + r * .06, r * .5, .5, 1.5); c.stroke(); } }
  function lamp() {
    const x = X(LAMP[0]), y = Y(LAMP[1]), w = .085 * sx, h = .1 * sy, on = lit; c.lineWidth = 2.2; c.strokeStyle = PAPER; c.fillStyle = INK;
    c.beginPath(); c.ellipse(x, y, w, h, 0, 0, 7); c.fill(); c.stroke(); for (const k of [-.5, .5]) { c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y, w * Math.abs(k), h, 0, 0, 7); c.stroke(); } c.lineWidth = 3; line(c, [[x - w * .55, y - h], [x + w * .55, y - h]]); c.stroke(); line(c, [[x - w * .55, y + h], [x + w * .55, y + h]]); c.stroke();
  }
  function pot() {
    const p = pond.pot, x = X(HOB), y = Y(HOBZ) - 5, u = PAN * sx; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = PAPER;
    c.lineWidth = Math.max(2.4, u * .1); c.fillStyle = INK; c.beginPath(); c.moveTo(x - u * 1.1, y - 1.17 * u); c.lineTo(x - u, y - 1.1 * u); c.bezierCurveTo(x - u * 1.12, y - .1 * u, x - u * .7, y, x, y); c.bezierCurveTo(x + u * .7, y, x + u * 1.12, y - .1 * u, x + u, y - 1.1 * u); c.lineTo(x + u * 1.1, y - 1.17 * u); c.fill(); c.stroke();
    const lv = p.level || p.water; c.lineWidth = 1.6; c.beginPath(); for (let i = -10; i <= 10; i++) { let z = lv; for (const b of p.bubbles) { const d = i / 10.6 - b.x; if (b.z + b.R > lv && Math.abs(d) < b.R * 1.3) z += b.R * .7; } c.lineTo(x + i / 10.6 * u, y - z * u); } c.stroke();
    for (const b of p.bubbles) { c.beginPath(); c.arc(x + b.x * u * .94, y - b.z * u, Math.max(1, b.r * u), 0, 7); c.stroke(); }
    c.fillStyle = PAPER; for (const d of p.spill) { c.beginPath(); c.arc(x + d.x * u * 1.06, y - d.z * u, 2.1, 0, 7); c.fill(); }
    if (p.done || (p.lit && !p.form && p.simmer > 2)) { const k = p.done ? 1 : (p.simmer - 2) / 7; c.lineWidth = 2; for (let n = 0; n < 3; n++) { c.globalAlpha = k * .9; c.beginPath(); for (let j = 0; j <= 12; j++) { const z = j / 12, w = calm.matches ? 0 : clock * 1.6; c.lineTo(x + (n - 1) * u * .55 + Math.sin(z * 6 - w + n) * u * .16 * z, y - 1.35 * u - z * u * (.75 + .2 * (n % 2))); } c.stroke(); } c.globalAlpha = 1; }
  }
  function fires() {                                              // yellow is only ever fire
    const b = pond.boat; if (b && b.lit) { const f = P.flameAt(b), x = X(f.x), y = Y(f.z); line(c, [[x, y + .06 * sy], [x, y + 2]]); c.strokeStyle = PAPER; c.lineWidth = 2; c.stroke(); flame(x, y, .23 * sx, 0); shine(b.x, .24); }
    const up = lampT < 0 ? 0 : clamp((clock - lampT) / .9, 0, 1), lx = X(LAMP[0]), ly = Y(LAMP[1]); lit = up;
    if (up > 0 && up < 1 && b) { const f = P.flameAt(b); flame(mix(X(f.x), lx, up), mix(Y(f.z), ly, up) - Math.sin(up * Math.PI) * 40, .17 * sx, 3); }
    if (up === 1) { flame(lx, ly + 2, .15 * sx, 5); shine(LAMP[0], .5); }
    if (pond.pot.lit) for (const [d, k] of [[-.4, .09], [0, .12], [.4, .09]]) flame(X(HOB) + d * PAN * sx, Y(HOBZ) + 2, k * sx, d * 9);
    if (windowT >= 0) { const k = clamp((clock - windowT) / 1.4, 0, 1), a = X(8.7), t = Y(1.56), w = .33 * sx, h = .36 * sy; c.globalAlpha = k; c.fillStyle = FIRE; c.fillRect(a, t, w, h); c.fillStyle = INK; for (let i = 1; i < 4; i++) c.fillRect(a + w * i / 4 - 1, t, 2, h); for (let i = 1; i < 4; i++) c.fillRect(a, t + h * i / 4 - 1, w, 2); c.globalAlpha = 1; }
    for (const s of smoke) { const k = s.t / 2.4; c.globalAlpha = (1 - k) * .8; c.strokeStyle = PAPER; c.lineWidth = 1.6; c.beginPath(); for (let j = 0; j < 14; j++) c.lineTo(X(s.x) + Math.sin(j * .6 - s.t * 3) * j * .7, water(s.x) - .27 * sy - j * 4 - k * 34); c.stroke(); c.globalAlpha = 1; }
  }
  function shine(at, w) { c.fillStyle = FIRE; for (let n = 0; n < 6; n++) { const x = clamp(at + Math.sin(n * 2.4 + clock * 1.1) * .03 * n, .02, 7.95), i = Math.floor(x / P.dx), d = pond.h[i] * sy; if (d < 26 + n * 9) break; const l = w * sx * (.5 - n * .06) * (.7 + .3 * Math.sin(clock * 2.3 + n * 1.9)); c.fillRect(X(x) - l / 2, water(x) + 17 + n * 9, l, 2.4 - n * .25); } }
  // A slow screen gets fewer pixels, twice at most, and keeps the pond at its proper speed.
  let prev = 0, slow = 0, seen = 0, fine = 1;
  const pace = ms => { if (window.__hold || ms > 400 || fine < .6) return; seen++; slow += ms; if (seen === 50) { if (slow / seen > 27) { fine *= .72; resize(); } seen = slow = 0; } };
  function frame(t) { const ms = t - prev, dt = Math.min(.09, ms / 1000 || 0); prev = t; pace(ms); if (!window.__hold) { tick(dt); draw(); } requestAnimationFrame(frame); }
  addEventListener('resize', resize); document.addEventListener('visibilitychange', () => prev = performance.now());
  resize(); cam = view < X1 - X0 ? clamp(P.START - 1.2, X0, X1 - view) : cam; label(); cv.focus({ preventScroll: true }); keys = false;
  // For the browser test: step the same clock by hand.
  window.pongdang = { pond, words, place, letters, size, advance(sec) { window.__hold = true; for (let k = Math.round(sec * 60); k > 0; k--) tick(1 / 60); draw(); }, get cam() { return cam; }, get sx() { return sx; }, get zoom() { return zoom; }, get ey() { return EY(); } };
  requestAnimationFrame(t => { prev = t; frame(t); });
})();
