import { controls, lens } from '../../input';
import { kidView } from '../contract';
import { draw, lengthOf, Wax, type Stroke } from './crayon';
import type { Page } from './diary';
import { strokes } from './hand';
import './days.css';

const COLS = 10, ROWS = 5, SKIES = ['sun', 'cloud', 'rain', 'dust'] as const;
/** 그림일기. It lies on the bedside at night and draws the day while you sleep; View opens it at any time. */
export default kidView({ id: 'kid.days', setup(v) {
  const { sim, ui } = v, el = document.createElement('div'); el.className = 'kid diary'; el.hidden = true;
  el.innerHTML = '<div class="d-book"><section class="d-left"><header><canvas class="d-date"></canvas><span class="d-en strip-en"></span></header><canvas class="d-pic" role="img"></canvas></section><section class="d-right"><canvas class="d-text"></canvas><p class="d-en d-say"></p><canvas class="d-next"></canvas><p class="d-en d-hope"></p></section></div><nav><button type="button" data-go="left" aria-label="The day before"><kbd class="key">◀</kbd></button><span class="strip" lang="ko"></span><button type="button" data-go="right" aria-label="The day after"><kbd class="key">▶</kbd></button><button type="button" data-go="act" class="d-done"><kbd class="key" data-c="act"></kbd><span class="strip" lang="ko"></span></button></nav>';
  const tab = document.createElement('div'); tab.className = 'kid'; tab.innerHTML = '<button type="button" class="d-tab"><kbd class="key" data-c="day"></kbd><span class="strip" lang="ko">그림일기</span></button>'; ui.append(tab, el);
  const $ = <T extends HTMLElement>(s: string) => el.querySelector<T>(s)!, pic = $<HTMLCanvasElement>('.d-pic'), text = $<HTMLCanvasElement>('.d-text'), date = $<HTMLCanvasElement>('.d-date'), next = $<HTMLCanvasElement>('.d-next'), opener = tab.querySelector<HTMLButtonElement>('.d-tab')!, english = () => sim.settings.help === 'full', diary = () => sim.service('diary');
  let open = false, night = false, at = 0, pages: Page[] = [], jobs: { s: Stroke; wax: Wax; len: number; done: number }[] = [], fast = false, over = 0, shown: string[] = [];
  const size = (c: HTMLCanvasElement) => { const k = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d')!; g.clearRect(0, 0, c.width, c.height); return { g, w: c.width, h: c.height }; };
  const put = (l: Stroke[], wax: Wax) => { for (const s of l) jobs.push({ s, wax, len: lengthOf(s), done: 0 }); };
  /** Handwriting along a line; returns how wide it came out. */
  const write = (t: string, x: number, y: number, s: number, color: string, w: number, seed: number): Stroke[] => { let X = x; const l: Stroke[] = []; [...t].forEach((c, i) => { if (c === ' ') { X += s * 0.5; return; } const tilt = Math.sin(seed + i * 2.3) * 0.05, up = Math.sin(seed * 3 + i * 1.7) * s * 0.05; for (const p of strokes(c)) l.push({ pts: p.map(([a, b]) => [X + (a - (b - 0.5) * tilt) * s, y + (b + (a - 0.5) * tilt) * s + up]), color, w, as: 'pencil' }); X += s * (/[.,!?]/.test(c) ? 0.7 : 1.08); }); return l; };

  function show(p: Page, slow: boolean): void {
    jobs = []; over = 0; fast = !slow; const me = sim.player, hand = { gap: p.gap, age: p.age, girl: me.sex === 'f', seed: `${sim.seed}/${p.day}/${p.pic.who.join()}` };
    // Day of the week, and the weather with a ring round the right one.
    { const { g, h, w } = size(date), wax = new Wax(g, h / 14); put(write(p.date.text, 1.5, 3, 8, '#17353a', 1.05, p.day), wax); const x0 = (w / h) * 14 - 50; SKIES.forEach((k, i) => { const x = x0 + 6 + i * 12.6, y = 7, c = k === p.sky ? { sun: '#ee6b2f', cloud: '#5f7682', rain: '#3f7fb3', dust: '#c79a2c' }[k] : '#b9b39c', L = (...q: [number, number][]) => put([{ pts: q, color: c, w: 0.95 }], wax), O = (cx: number, cy: number, r: number, ry = r) => L(...Array.from({ length: 15 }, (_, n): [number, number] => [cx + Math.cos((n / 14) * 6.4) * r, cy + Math.sin((n / 14) * 6.4) * ry]));
      if (k === 'sun') { O(x, y, 2); for (let n = 0; n < 8; n++) { const a = n * 0.785; L([x + Math.cos(a) * 2.9, y + Math.sin(a) * 2.9], [x + Math.cos(a) * 4, y + Math.sin(a) * 4]); } } if (k === 'cloud') { L([x - 3.6, y + 2], [x - 3.8, y], [x - 2, y - 0.6], [x - 1, y - 2.4], [x + 1.2, y - 2.2], [x + 1.9, y - 0.5], [x + 3.7, y], [x + 3.5, y + 2], [x - 3.6, y + 2]); } if (k === 'rain') { L([x - 3.6, y], [x - 2.4, y - 2.6], [x, y - 3.5], [x + 2.4, y - 2.6], [x + 3.6, y], [x - 3.6, y]); L([x, y], [x, y + 3], [x - 1.3, y + 3.2]); } if (k === 'dust') for (const d of [-1.8, 0, 1.8]) L([x - 3.4, y + d], [x - 1.2, y + d - 0.8], [x + 1.2, y + d + 0.8], [x + 3.4, y + d]); if (k === p.sky) put([{ pts: Array.from({ length: 19 }, (_, n): [number, number] => [x + Math.cos(-1.4 + (n / 18) * 6.8) * 5.6, y + Math.sin(-1.4 + (n / 18) * 6.8) * 5.4]), color: '#cf4a22', w: 0.9 }], wax); }); }
    { const { g, w } = size(pic); put(draw(p.pic, hand), new Wax(g, w / 120)); pic.setAttribute('aria-label', p.lines[0].en); }
    // Squared paper: a letter to a square, a square for a space and one for a full stop.
    { const { g, w } = size(text), c = w / COLS, wax = new Wax(g, c / 10); g.strokeStyle = '#7fb39a'; g.lineWidth = Math.max(1, w / 520); for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) g.strokeRect(x * c + 1, y * c * 1.14 + 1, c - (x === COLS - 1 ? 2 : 0), c); // No line begins with a space or a full stop: the space is dropped, the stop squeezes in beside the last letter.
      shown = []; let cells: [string, number, number][] = [], n = 0; for (const l of p.lines) { const more: typeof cells = []; let m = n; for (const ch of (m ? ' ' : '') + l.text) { if (m % COLS === 0 && ch === ' ') continue; if (m && m % COLS === 0 && /[.,!?]/.test(ch)) { more.push([ch, m - 1, 5.2]); continue; } more.push([ch, m++, 0]); } if (m > COLS * ROWS) break; n = m; shown.push(l.en); cells = [...cells, ...more]; }
      cells.forEach(([ch, i, dx], q) => put(write(ch, (i % COLS) * 10 + 1.4 + dx, Math.floor(i / COLS) * 11.4 + 1.5, 7.2, '#17353a', p.age > 5 ? 0.85 : 1.0, p.day * 7 + q), wax)); }
    { const { g, h } = size(next); if (p.next) put(write(p.next.text, 1, 2, 6.6, '#7c8483', 0.6, p.day + 3), new Wax(g, h / 11)); }
    const say = (s: string, t: string) => { const e = $(s); e.textContent = t; e.hidden = !english(); }; say('header .d-en', p.date.en); say('.d-say', shown.join(' ')); say('.d-hope', p.next?.en ?? '');
    $('nav > .strip').textContent = `${p.day}일째`; for (const [s, on] of [['left', at > 0], ['right', at < pages.length - 1]] as const) el.querySelector<HTMLElement>(`[data-go=${s}]`)!.style.visibility = !night && on ? '' : 'hidden'; $('.d-done .strip').textContent = night ? '아침이다!' : '덮기'; $('.d-done .key').textContent = controls.glyph('act');
    // A page looked at again is simply there.
    if (!slow) { for (const j of jobs) j.wax.pull(j.s, 0, 1e9); jobs = []; }
  }
  const layer = (l: 'menu' | 'sleep' | null) => { v.keys.release('menu'); v.keys.release('sleep'); if (l) v.keys.hold(l); };
  function start(asleep: boolean): void { if (open || (!asleep && controls.layer())) return; open = true; night = asleep; pages = diary().pages(); if (asleep) pages = pages.filter(p => !p.open); at = pages.length - 1; if (at < 0) { open = false; return; } el.hidden = false; el.dataset.night = asleep ? '1' : ''; layer(asleep ? 'sleep' : 'menu'); show(pages[at], asleep || pages[at].open); }
  function shut(): void { if (!open) return; open = false; el.hidden = true; jobs = []; layer(null); }
  const flip = (d: number) => { if (!open || night) return; const n = Math.max(0, Math.min(pages.length - 1, at + d)); if (n === at) return; at = n; const b = $('.d-book'); b.classList.remove('flip'); void b.offsetWidth; b.dataset.dir = d > 0 ? 'on' : 'back'; b.classList.add('flip'); controls.rumble(0, 0.12, 40); show(pages[at], false); };
  /** At night the first press finishes the drawing and the next one shuts the book; by day it simply shuts. */
  const go = () => { if (!open) return; if (night && jobs.length) { fast = true; return; } if (!night || !sim.skipping) shut(); };
  for (const l of ['menu', 'sleep']) { controls.on('act', d => d && go(), l); controls.on('back', d => d && go(), l); controls.on('day', d => { if (d && open && !night) shut(); }, l); controls.on('left', d => d && flip(-1), l); controls.on('right', d => d && flip(1), l); controls.on('english', d => { if (d && open) { sim.settings.help = english() ? 'none' : 'full'; for (const e of el.querySelectorAll<HTMLElement>('.d-en')) e.hidden = !english(); } }, l); }
  controls.on('day', d => { if (d) start(false); }); opener.onclick = () => start(false); controls.onDevice(() => { opener.querySelector('.key')!.textContent = controls.glyph('day'); }); for (const b of el.querySelectorAll<HTMLElement>('[data-go]')) b.onclick = () => (b.dataset.go === 'act' ? go() : flip(b.dataset.go === 'left' ? -1 : 1));
  // Arrived at the water: the picture comes round behind the child, so that the sea is what one sees.
  let sea = 0; sim.bus.on('kid.note', e => { if (e.key === 'sea.look') sea = 16; });
  v.frame(f => { if (sea <= 0 || controls.layer()) return; sea -= f.dt; const m = sim.player, on = sea > 0 && !m.place && (sea > 14.5 || (!sim.service('move').isMoving(m.id) && Math.hypot(sim.intent.x, sim.intent.z) < 0.1)); if (!on) { sea = 0; lens.at = null; return; } lens.at = { x: m.pose.x + Math.sin(m.pose.yaw) * 40, y: 0, z: m.pose.z + Math.cos(m.pose.yaw) * 40 }; }, 98);
  sim.bus.on('kid.scene', e => { if (e.scene === 'night') asleep = 0.1; }); let asleep = 0;
  v.frame(f => {
    if (sim.skipping && !open && asleep > 0 && sim.player.doing.act === 'sleep') { asleep = 0; start(true); } opener.hidden = open || sim.player.doing.act === 'sleep' || !!controls.layer(); if (!open) return;
    if (night && !sim.skipping && controls.layer() === 'sleep') layer('menu'); // Morning waits until the book is shut.
    let ink = f.dt * (fast ? 5200 : 640); while (jobs.length && ink > 0) { const j = jobs[0], n = Math.min(j.len, j.done + ink * (j.s.soft ? 1.6 : 1)); j.wax.pull(j.s, j.done, n === j.len ? 1e9 : n); ink -= (n - j.done) / (j.s.soft ? 1.6 : 1) + 1.2; j.done = n; if (n >= j.len) jobs.shift(); }
    if (!jobs.length) { over += f.dt; if (night && !sim.skipping && over > 9) shut(); } el.dataset.ready = jobs.length || (night && sim.skipping) ? '' : '1';
  }, 97);
} });
