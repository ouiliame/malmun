import { dateOf, HOUR, type Sim } from '../../core';
import { between, SKIES } from '../../look/palette';
import { sunAt } from '../../look/sun';
import type { Due } from './next';

const FROM = 5, TO = 25, mix = (a: number, b: number, k: number) => [16, 8, 0].map(s => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k));
/** Colour of the sky at a point of the day, light enough to be read as a strip. */
export function skyOf(sim: Sim, t: number): string { const s = sunAt(sim.city, t), [a, b, k] = between(SKIES[sim.city][s.x > 0 ? 'morning' : 'evening'], s.alt), low = mix(a.low, b.low, k), mid = mix(a.mid, b.mid, k), lift = s.alt < -4 ? 22 : 0; return `rgb(${low.map((c, i) => Math.min(255, Math.round((c + mid[i]) / 2 + lift))).join()})`; }
/** Today as a strip of its own sky, from five in the morning to one at night: how much light is left, where you are in it, and a mark for everything with an hour. */
export function makeDay(sim: Sim, el: HTMLCanvasElement): { draw(list: Due[]): void } {
  const W = 200, H = 14, r = Math.min(3, Math.max(1, Math.ceil(devicePixelRatio))), g = el.getContext('2d')!, sky = document.createElement('canvas'); el.width = W * r; el.height = H * r; sky.width = W; sky.height = 1; let made = -1, was = '';
  return { draw(list) {
    const at = dateOf(sim.now), night = at.hours < TO - 24, start = (at.day - (night ? 1 : 0)) * 24 * HOUR + FROM * HOUR, x = (t: number) => ((t - start) / ((TO - FROM) * HOUR)) * W, now = Math.max(1, Math.min(W - 1, x(sim.now))), marks = list.filter(d => d.kind !== 'bed' && x(d.at) > 1 && x(d.at) < W - 1), key = `${start}/${now.toFixed(1)}/${marks.map(m => m.at).join()}`; if (key === was) return; was = key;
    if (made !== start) { made = start; const s = sky.getContext('2d')!; for (let i = 0; i < W; i += 2) { s.fillStyle = skyOf(sim, start + ((i + 1) / W) * (TO - FROM) * HOUR); s.fillRect(i, 0, 2, 1); } }
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); g.save(); g.beginPath(); g.roundRect(0, 5, W, 5, 2.5); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(sky, 0, 5, W, 5); g.fillStyle = '#0f1a1fa8'; g.fillRect(0, 5, now, 5); g.restore();
    for (const m of marks) { const p = x(m.at); g.fillStyle = '#0f1a1f'; g.beginPath(); g.arc(p, 7.5, 5, 0, 7); g.fill(); g.fillStyle = '#ffb43d'; g.beginPath(); g.arc(p, 7.5, 3.4, 0, 7); g.fill(); }
    g.fillStyle = '#0f1a1f88'; g.fillRect(now - 2, 0, 4, H); g.fillStyle = '#fbf7ec'; g.fillRect(now - 1, 0.5, 2, H - 1);
  } };
}
