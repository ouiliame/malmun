/* The pond. No drawing and no sound in here: it runs the same in a page and in node.
   Lengths are metres, times are seconds, "volume" is area in the plane of the page (m2). */
(function (root) {
  'use strict';
  const N = 200, L = 8, dx = L / N, G = 9.81, dt = 1 / 480;
  const WEIR = 0.55, DRAFT = 0.10, BLEN = 0.45, BAR_X = 5.2, CREST = 0.92, BAR_W = 0.22;
  const WIND = .12;                     // a light night air, always toward the house
  const SETTLE = 0.6, START = 1.5, LAMP_X = 7.3;
  const EX = 1.5;                       // the page draws heights 1.5x; stones are oblate by the same amount
  const SMALL = 0, BIG = 1;
  const STONE = [0.008, 0.36];          // volume of 퐁당 and 풍덩
  const RAIN = [0.004, 0.11];           // volume per second of 조록조록 and 주룩주룩
  const DROPS = [26, 85];               // raindrops per second

  const ground = x => {
    let b;
    if (x < 1) b = 0.95 - 0.25 * x;
    else if (x < 2) b = 0.70 - 0.04 * (x - 1);
    else b = Math.max(0, 0.66 - 0.8 * (x - 2));
    return Math.max(b, CREST * Math.exp(-(((x - BAR_X) / BAR_W) ** 2)));
  };
  const stoneR = V => Math.sqrt(EX * V / Math.PI);   // half-width; half-height is this / EX
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

  /* A sound word. Only the vowel that has a dot can move; 글 has none. */
  const WORDS = {
    stone: { syl: [['ㅍ', 'o', 'ㅇ'], ['ㄷ', 'a', 'ㅇ']] },
    rain: { syl: [['ㅈ', 'o', ''], ['ㄹ', 'o', 'ㄱ'], ['ㅈ', 'o', ''], ['ㄹ', 'o', 'ㄱ']] },
    pot: { syl: [['ㅂ', 'o', ''], ['ㄱ', 'eu', 'ㄹ'], ['ㅂ', 'o', ''], ['ㄱ', 'eu', 'ㄹ']] },
  };
  const LEADS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', TAILS = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ'];
  const VOWEL = { o: [8, 13], a: [0, 4], eu: [18, 18] };       // unicode medial index, light and dark
  const spell = (kind, form) => WORDS[kind].syl.map(([l, v, t]) =>
    String.fromCharCode(0xAC00 + (LEADS.indexOf(l) * 21 + VOWEL[v][form]) * 28 + TAILS.indexOf(t))).join('');

  function create(seed = 7) {
    const base = Float64Array.from({ length: N }, (_, i) => ground((i + .5) * dx));
    const s = {
      t: 0, base, o: new Float64Array(N), h: base.map(b => Math.max(0, WEIR - b)), q: new Float64Array(N + 1),
      stones: [], drops: [], dark: [], boat: null, wait: 0, lamp: false, events: [],
      rain: { on: false, x: 3.9, form: SMALL, acc: 0 },
      vol: { rain: 0, over: 0, start: 0 },
      pot: { on: false, lit: false, form: BIG, water: 0.78, bubbles: [], spill: [], acc: 0, simmer: 0, relight: 0, done: false },
    };
    let a = seed >>> 0;
    s.rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    s.boat = newBoat(START);
    s.vol.start = waterVolume(s);
    return s;
  }
  const newBoat = x => ({ x, v: 0, z: 0, tilt: 0, lit: true, age: 0 });
  const waterVolume = s => { let v = 0; for (let i = 0; i < N; i++) v += s.h[i] * dx; for (const d of s.drops) if (!d.rain) v += d.vol; return v; };
  const bed = (s, x) => { const i = clamp(Math.floor(x / dx), 0, N - 1); return s.base[i] + s.o[i]; };
  const surf = (s, x) => {
    const f = clamp(x / dx - .5, 0, N - 1.001), i = Math.floor(f), k = f - i;
    return (s.base[i] + s.o[i] + s.h[i]) * (1 - k) + (s.base[i + 1] + s.o[i + 1] + s.h[i + 1]) * k;
  };
  const depth = (s, x) => s.h[clamp(Math.floor(x / dx), 0, N - 1)];

  function dropStone(s, x, V, z = 2.5, vx = 0, vz = 0) {
    const r = stoneR(V), chord = new Float64Array(N); let sum = 0;
    x = clamp(x, .1, L - .1);
    const st = { x, z, vx, vz, V, r, rz: r / EX, chord, imm: 0, k: 1, hit: false, rest: false, age: 0 };
    st.shape = () => {
      sum = 0;
      for (let i = 0; i < N; i++) { const d = ((i + .5) * dx - st.x) / r; chord[i] = Math.abs(d) < 1 ? Math.sqrt(1 - d * d) : 0; sum += chord[i] * dx; }
      for (let i = 0; i < N; i++) chord[i] *= V / sum;
    };
    s.stones.push(st);
    return st;
  }
  const say = (s, kind, form, x) => {
    if (kind === 'stone') return dropStone(s, x, STONE[form]);
    if (kind === 'rain') { s.rain.on = true; s.rain.x = x; s.rain.form = form; }
    if (kind === 'pot') s.pot.form = form;
  };

  function splash(s, st, v) {
    // How high the crown goes scales with the size of the stone, so a pebble's stays at its own feet.
    const H = 1.4 * st.r * clamp(v / 6, .4, 1.1), n = Math.round(7 + 230 * st.V), i0 = clamp(Math.floor(st.x / dx), 0, N - 1);
    const reach = Math.max(2, Math.ceil(st.r / dx)); let avail = 0;
    for (let i = Math.max(0, i0 - reach); i <= Math.min(N - 1, i0 + reach); i++) avail += s.h[i] * dx;
    const total = Math.min(.05 * st.V, .2 * avail); if (total <= 0) return;
    const f = 1 - total / avail;
    for (let i = Math.max(0, i0 - reach); i <= Math.min(N - 1, i0 + reach); i++) s.h[i] *= f;
    const w = Array.from({ length: n }, () => .3 + s.rnd()), W = w.reduce((a, b) => a + b);
    for (let k = 0; k < n; k++) {
      const side = k % 2 ? 1 : -1, el = (50 + 34 * s.rnd()) * Math.PI / 180, sp = Math.sqrt(2 * G * H * (.25 + .75 * s.rnd())), vol = total * w[k] / W;
      const x = clamp(st.x + side * st.r * (.6 + .5 * s.rnd()), .02, L - .02);
      s.drops.push({ x, z: surf(s, x) + .02, vx: side * sp * Math.cos(el), vz: sp * Math.sin(el), vol, r: clamp(Math.sqrt(vol / Math.PI) * .75, .005, .03), rain: false });
    }
  }

  /* A finger's push: water moved from the middle to the sides, none added. */
  function press(s, x, amt, w = .12) {
    let out = 0, W = 0;
    for (let i = 0; i < N; i++) { const r = ((i + .5) * dx - x) / w, m = Math.min(s.h[i] * .5, amt * Math.exp(-r * r)); s.h[i] -= m; out += m; }
    const g = i => { const r = (Math.abs((i + .5) * dx - x) - 2 * w) / (.6 * w); return s.h[i] > 0 ? Math.exp(-r * r) : 0; };
    for (let i = 0; i < N; i++) W += g(i);
    if (W > 0) for (let i = 0; i < N; i++) s.h[i] += out * g(i) / W; else return;
  }

  function flow(s) {
    const { h, q, base, o } = s;
    for (let i = 1; i < N; i++) {
      const bl = base[i - 1] + o[i - 1], br = base[i] + o[i], zl = bl + h[i - 1], zr = br + h[i], H = Math.max(zl, zr) - Math.max(bl, br);
      q[i] = H < 2e-3 ? 0 : (q[i] + dt * G * H * (zl - zr) / dx) / (1 + dt * (0.35 + 0.004 * Math.abs(q[i]) / (H ** (7 / 3))));
    }
    for (let i = 0; i < N; i++) {
      const out = (Math.max(0, q[i + 1]) + Math.max(0, -q[i])) * dt, v = h[i] * dx;
      if (out > v && out > 0) { const k = v / out; if (q[i + 1] > 0) q[i + 1] *= k; if (q[i] < 0) q[i] *= k; }
    }
    for (let i = 0; i < N; i++) h[i] = Math.max(0, h[i] + dt * (q[i] - q[i + 1]) / dx);
    const e = base[N - 1] + o[N - 1] + h[N - 1] - WEIR;
    if (e > 0) { const m = Math.min(h[N - 1], dt * 0.42 * e ** 1.5 / dx); h[N - 1] -= m; s.vol.over += m * dx; }
  }

  function float(s, b) {
    const { h, q, base, o } = s;
    const a = Math.max(0, Math.floor((b.x - BLEN / 2) / dx)), c = Math.min(N - 1, Math.floor((b.x + BLEN / 2) / dx));
    let mh = 9, u = 0, zs = 0, zb = 0;
    for (let i = a; i <= c; i++) { mh = Math.min(mh, h[i]); u += (q[i] + q[i + 1]) / 2 / Math.max(h[i], .03); zs += base[i] + o[i] + h[i]; zb = Math.max(zb, base[i] + o[i]); }
    const n = c - a + 1; u /= n; zs /= n;
    const sl = ((base[c] + o[c] + h[c]) - (base[a] + o[a] + h[a])) / ((c - a) * dx);
    if (mh < DRAFT) b.v /= 1 + 5 * dt; else b.v += dt * (-G * sl * .8 + (u - b.v) * 2.5 + WIND);
    b.x = clamp(b.x + b.v * dt, .3, L - .3); b.age += dt;
    const z = Math.max(zs, zb + DRAFT * .9), aground = mh < DRAFT;
    const tilt = aground ? Math.atan((ground(b.x + .2) - ground(b.x - .2)) / .4) * .7 : Math.atan(sl);
    b.z = b.z ? b.z + (z - b.z) * Math.min(1, 14 * dt) : z; b.tilt += (clamp(tilt, -.35, .35) - b.tilt) * Math.min(1, 9 * dt); b.aground = aground;
  }
  const flameAt = b => ({ x: b.x - Math.sin(b.tilt) * .24, z: b.z + .245 });
  const FLAME_R = .042;

  function step(s) {
    s.t += dt;
    // rain: every drop is a drop
    const R = s.rain;
    if (R.on) {
      R.acc += DROPS[R.form] * dt;
      while (R.acc > 1) {
        R.acc--; const vol = RAIN[R.form] / DROPS[R.form];
        s.drops.push({ x: clamp(R.x - .5 + s.rnd(), .01, L - .01), z: 2.75 + .3 * s.rnd(), vx: 0, vz: R.form ? -5.4 : -3.6, vol, r: R.form ? .012 : .005, rain: true });
      }
    }
    // stones
    for (const st of s.stones) {
      st.age += dt;
      if (!st.rest) {
        const zs = st.hit ? st.zs : surf(s, st.x), wet = st.z - st.rz < zs;
        if (!st.hit && wet) {
          st.hit = true; st.zs = zs; st.vimp = -st.vz; st.shape(); st.floor = bed(s, st.x);
          st.dry = depth(s, st.x) < .02;
          s.events.push({ type: 'stone', x: st.x, V: st.V, r: st.r, v: st.vimp, dry: st.dry });
          if (!st.dry) splash(s, st, st.vimp);
        }
        const sub = st.hit ? clamp((zs - (st.z - st.rz)) / (2 * st.rz), 0, 1) : 0;
        st.vz += dt * (-G * (1 - .4 * sub)); if (sub) { st.vz /= 1 + dt * sub * 1.1 / st.rz * Math.abs(st.vz) * .35; st.vx /= 1 + dt * 8 * sub; }
        if (!st.hit) st.x += st.vx * dt;
        st.z += st.vz * dt;
        const landed = st.hit && st.z <= st.floor + st.rz, imm = landed ? 1 : Math.max(st.imm, sub), d = imm - st.imm;
        if (d > 0) {
          // The stone takes up room in the column and throws the water beside it outward.
          for (let i = 0; i < N; i++) if (st.chord[i]) s.o[i] += st.chord[i] * d;
          const kick = .55 * st.V * st.vimp * d / (2 * st.r + .2);
          for (let i = 1; i < N; i++) { const r = (i * dx - st.x) / (st.r + .06); if (Math.abs(r) < 3) s.q[i] += kick * 2.3 * r * Math.exp(-r * r) * Math.min(1, s.h[i] / .1); }
          st.imm = imm;
        }
        if (landed) { st.rest = true; st.z = st.floor + st.rz; }
      }
    }
    // A stone on the floor of the pond stays for good. The mud is soft, though: a pile, or a boulder
    // on the shelf, goes down into it until its top is no higher than SETTLE, so no dam is permanent.
    if ((s.tick = (s.tick | 0) + 1) % 48 === 0) for (const st of s.stones) {
      if (!st.rest || st.k <= 0 || st.V < .05 && s.stones.length < 12) continue;
      if (bed(s, st.x) <= SETTLE) continue;
      const d = Math.min(.03, st.k); st.k -= d; for (let i = 0; i < N; i++) if (st.chord[i]) s.o[i] -= st.chord[i] * d;
      for (const u of s.stones) if (u.rest && u.k > 0 && Math.abs(u.x - st.x) < st.r) u.z -= 2 * st.rz * d;
      if (st.k <= 0) st.gone = true;
    }
    if (s.tick % 480 === 0) s.stones = s.stones.filter(k => !k.gone);
    flow(s);
    // drops in the air
    const b = s.boat, f = b && b.lit ? flameAt(b) : null;
    for (let k = s.drops.length - 1; k >= 0; k--) {
      const d = s.drops[k];
      if (!d.rain) d.vz -= G * dt;
      const x0 = d.x, z0 = d.z; d.x += d.vx * dt; d.z += d.vz * dt;
      if (d.x < 0 || d.x > L) { d.x = clamp(d.x, 0, L - 1e-6); d.vx = 0; }
      if (f && b.lit && Math.abs(d.x - f.x) < FLAME_R + d.r && Math.abs(d.z - f.z) < FLAME_R * 1.5 + d.r) { b.lit = false; s.events.push({ type: 'out', x: f.x, by: d.rain ? 'rain' : 'splash', d: Math.hypot(d.x - f.x, d.z - f.z) }); }
      if (d.vz < 0 && d.z <= surf(s, d.x)) {
        const i = clamp(Math.floor(d.x / dx), 0, N - 1);
        const a = Math.max(0, i - 1), c = Math.min(N - 1, i + 1); for (let j = a; j <= c; j++) s.h[j] += d.vol / ((c - a + 1) * dx);
        if (d.rain) s.vol.rain += d.vol;
        s.events.push({ type: 'plip', x: d.x, r: d.r, rain: d.rain, wet: s.h[i] > .02 });
        s.drops[k] = s.drops[s.drops.length - 1]; s.drops.pop();
      }
    }
    // boats
    if (b) {
      float(s, b);
      if (b.lit && !s.lamp && b.x > LAMP_X) { s.lamp = true; s.events.push({ type: 'lamp' }); }
      if (!b.lit) { s.dark.push(b); if (s.dark.length > 5) s.dark.shift(); s.boat = null; s.wait = 5; }
    } else if ((s.wait -= dt) <= 0) { s.boat = newBoat(START); s.events.push({ type: 'boat' }); }
    for (const k of s.dark) float(s, k);
    if (s.pot.on) boil(s);
  }

  /* The pot, in units of its own inside radius: x from -1 to 1, floor at 0, rim at 1.15. Bubbles
     grow on the floor, rise at their size's speed, and hold the water up while they are in it. */
  function boil(s) {
    const p = s.pot;
    if (!p.lit) {
      if ((p.relight -= dt) <= 0 && !p.done) { p.lit = true; p.water = .78; p.simmer = 0; s.events.push({ type: 'stove' }); }
    } else {
      p.acc += dt * (p.form ? 9 : 15);
      while (p.acc > 1) { p.acc--; const r = p.form ? .17 + .11 * s.rnd() : .045 + .03 * s.rnd(); p.bubbles.push({ x: (s.rnd() * 2 - 1) * (1 - r), z: r * .5, r: r * .5, R: r }); }
    }
    let gas = 0;                        // the pot is deeper than the slice we see, so a bubble lifts it by less than its full area
    for (const b of p.bubbles) { b.r = Math.min(b.R, b.r + dt * b.R * 3); b.z += dt * 1.5 * Math.sqrt(b.r); gas += .4 * Math.PI * b.r * b.r / 2; }
    p.level = p.water + gas;
    for (let k = p.bubbles.length - 1; k >= 0; k--) {
      const b = p.bubbles[k]; if (b.z + b.r * .3 < p.level) continue;
      p.bubbles.splice(k, 1); s.events.push({ type: 'bub', r: b.R });
      // A bursting film throws water as high as the bubble is big; over the rim is over the rim.
      if (p.level + b.R * 1.6 > 1.15) for (const side of [-1, 1]) { p.spill.push({ x: side * 1.02, z: 1.15, vx: side * (.1 + .5 * s.rnd()), vz: b.R * 2 }); p.water -= .0022; }
    }
    for (let k = p.spill.length - 1; k >= 0; k--) {
      const d = p.spill[k]; d.vz -= 9 * dt; d.x += d.vx * dt; d.z += d.vz * dt;
      if (d.z < -.35) { p.spill.splice(k, 1); if (p.lit && ++p.wet > 9) { p.lit = false; p.relight = 4.5; p.wet = 0; s.events.push({ type: 'hiss' }); } }
    }
    if (p.lit && !p.form) { p.simmer += dt; p.wet = 0; if (p.simmer > 9 && !p.done) { p.done = true; s.events.push({ type: 'window' }); } } else if (p.form) p.simmer = 0;
  }
  const startPot = s => { const p = s.pot; if (!p.on) { p.on = true; p.lit = false; p.relight = 1.2; p.wet = 0; p.level = p.water; } };

  root.Pond = { N, L, dx, dt, G, EX, WEIR, CREST, BAR_X, DRAFT, BLEN, START, LAMP_X, SMALL, BIG, STONE, RAIN, FLAME_R, WORDS, ground, stoneR, spell, create, step, say, dropStone, press, waterVolume, surf, bed, depth, flameAt, startPot, run(s, T) { for (let k = Math.round(T / dt); k > 0; k--) step(s); return s; } };
  if (typeof module !== 'undefined') module.exports = root.Pond;
})(typeof window !== 'undefined' ? window : globalThis);
