import { clamp, dateOf, HOUR, lerp, smooth, type GameTime, type Sim } from '../../core';

/** The night outside the window: the real roofs around you, the moon going over, and the words you have met lit up as stars. */
interface Roof { x: number; w: number; h: number; pitch: number; near: number; panes: { x: number; y: number; off: number; on: number }[] }
interface Star { x: number; y: number; r: number; word?: { text: string; en: string }; at: number }
const mix = (a: number, b: number, t: number) => { const c = (s: number) => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t)); return `rgb(${c(16)},${c(8)},${c(0)})`; };
/** Sky by hour: top, bottom. */
const SKY: [number, number, number][] = [[0, 0x0d1524, 0x1d2a40], [4.5, 0x111b2d, 0x2c3a52], [5.8, 0x2e4260, 0xc9806a], [7, 0x7fa9bd, 0xf2d9b0], [9, 0x8fc0cf, 0xe4eadb], [17, 0x86b5c8, 0xe9e2c8], [19, 0x344766, 0xd9805f], [20.5, 0x172238, 0x3c4460], [24, 0x0d1524, 0x1d2a40]];
export class Night {
  private roofs: Roof[] = []; private stars: Star[] = []; private moon = 0.4;
  constructor(private sim: Sim, private cv: HTMLCanvasElement) {}
  begin(words: { text: string; en: string }[], seed: number): void {
    let s = seed >>> 0 || 1; const r = () => (((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6d2b79f5) >>> 0) / 4294967296); const p = this.sim.player.pose; this.roofs = []; this.stars = [];
    for (const b of this.sim.plan.buildings.values()) { const dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, -dz); if (d < 24 || d > 260 || Math.abs(a) > 0.75) continue; const w = b.w / d / 1.3, h = (b.floors * b.floorH + 2 + (b.baseY - p.y) * 0.6) / d, panes: Roof['panes'] = []; for (let i = 0; i < b.floors && d < 190; i++) for (let j = 0; j < 5; j++) if (r() < 0.42) panes.push({ x: (j + 0.5) / 5, y: (i + 0.45) / b.floors, off: r() < 0.1 ? 26 + r() * 3 : 21.5 + r() * 4.5, on: 5.2 + r() * 2.6 }); this.roofs.push({ x: 0.5 + a / 1.5, w, h, pitch: /apartment|modern/.test(b.style) ? 0 : 0.35, near: 1 - d / 260, panes }); }
    this.roofs.sort((a, b) => a.near - b.near);
    for (let i = 0; i < 90; i++) this.stars.push({ x: r(), y: r() * 0.62, r: 0.5 + r() * 0.9, at: r() * 0.2 }); const n = Math.min(words.length, 9);
    for (let i = 0; i < n; i++) { const row = Math.floor(i / 3), col = row % 2 ? 2 - (i % 3) : i % 3; this.stars.push({ x: 0.2 + col * 0.29 + (r() - 0.5) * 0.09 + (row % 2) * 0.03, y: 0.13 + row * 0.12 + (r() - 0.5) * 0.045, r: 2.2, word: words[i], at: 0.06 + (i / n) * 0.68 }); }
    try { this.moon = (this.sim.service('weather' as never) as { moon(): number }).moon(); } catch { this.moon = 0.4; }
  }
  draw(t: GameTime, part: number, help: boolean, font: string): string {
    const cv = this.cv, k = Math.min(devicePixelRatio, 2), W = cv.clientWidth, H = cv.clientHeight; if (cv.width !== Math.round(W * k) || cv.height !== Math.round(H * k)) { cv.width = Math.round(W * k); cv.height = Math.round(H * k); } const g = cv.getContext('2d')!; g.setTransform(k, 0, 0, k, 0, 0);
    const h = dateOf(t).hours, i = Math.max(1, SKY.findIndex(x => x[0] >= h)), [a, b] = [SKY[i - 1], SKY[i]], u = clamp((h - a[0]) / (b[0] - a[0])), dark = 1 - smooth(5, 6.6, h) + smooth(18.6, 20.4, h);
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, mix(a[1], b[1], u)); sky.addColorStop(0.86, mix(a[2], b[2], u)); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    const narrow = W < 560, words = this.stars.filter(s => s.word); g.fillStyle = '#f6f0df';
    for (const s of this.stars) if (!s.word) { g.globalAlpha = clamp(dark) * 0.55; g.beginPath(); g.arc(s.x * W, s.y * H, s.r, 0, 7); g.fill(); }
    // The moon follows the hours from left to right.
    const m = (((h + 24 - 18.5) % 24) / 13), mx = W * (0.06 + 0.88 * m), my = H * (0.6 - 0.12 * Math.sin(Math.PI * clamp(m))), R = narrow ? 19 : 27; if (m < 1) { g.globalAlpha = clamp(dark + 0.15); g.fillStyle = '#f4e7bd'; const c = Math.cos(this.moon * 2 * Math.PI), wax = this.moon < 0.5 ? 1 : -1; g.beginPath(); g.arc(mx, my, R, -Math.PI / 2, Math.PI / 2, wax < 0); g.ellipse(mx, my, R * Math.abs(c), R, 0, Math.PI / 2, -Math.PI / 2, (c > 0 ? 1 : -1) * wax > 0); g.fill(); }
    // Words met lately, joined like a constellation as the night goes on.
    g.strokeStyle = '#f6f0df'; g.lineWidth = 1; for (let j = 1; j < words.length; j++) { const p = words[j - 1], q = words[j], on = smooth(q.at, q.at + 0.1, part); if (on <= 0) continue; g.globalAlpha = 0.22 * on; g.beginPath(); g.moveTo(p.x * W, p.y * H); g.lineTo(lerp(p.x, q.x, on) * W, lerp(p.y, q.y, on) * H); g.stroke(); }
    g.textAlign = 'center'; for (const s of words) { const on = smooth(s.at, s.at + 0.08, part); if (!on) continue; const x = clamp(s.x * W, 56, W - 56), y = s.y * H; g.globalAlpha = on; g.fillStyle = dark < 0.3 ? '#1b2b3c' : '#f6f0df'; g.beginPath(); g.arc(s.x * W, y, s.r, 0, 7); g.fill(); g.font = `600 ${narrow ? 17 : 23}px ${font}`; g.fillText(s.word!.text, x, y + (narrow ? 23 : 30)); if (help) { g.globalAlpha = on * 0.75; g.font = `400 ${narrow ? 12 : 14}px ${font}`; g.fillText(s.word!.en, x, y + (narrow ? 38 : 50)); } }
    // Your neighbours: lamps go out one by one, and on again before dawn.
    g.globalAlpha = 1; const base = H * 1.01, scale = H * 0.86; for (const f of this.roofs) { const w = f.w * W * (narrow ? 2 : 1), x = f.x * W - w / 2, top = base - H * 0.05 - Math.min(H * 0.46, Math.max(0.02, f.h) * scale), tone = mix(mix2(0x2a3850, 0x0a101b, f.near), 0x6f7f86, 0.75 * (1 - clamp(dark))); g.fillStyle = tone; g.beginPath(); g.moveTo(x, base); g.lineTo(x, top); if (f.pitch) g.lineTo(x + w / 2, top - w * f.pitch * 0.6); g.lineTo(x + w, top); g.lineTo(x + w, base); g.fill(); const ph = clamp(w * 0.062, 1.5, 15); g.fillStyle = '#f3c670'; for (const q of f.panes) { const hh = h < 12 ? h + 24 : h; if (hh < q.off || (hh > q.on + 24 && hh < 31.5)) { g.globalAlpha = clamp(dark + 0.1); g.fillRect(x + q.x * w - ph / 2, lerp(base - H * 0.05, top, q.y), ph, ph * 1.25); } } g.globalAlpha = 1; }
    return dark < 0.45 ? '#1b2b3c' : '#f6f0df';
  }
}
const mix2 = (a: number, b: number, t: number) => [16, 8, 0].reduce((v, s) => v | (Math.round(lerp((a >> s) & 255, (b >> s) & 255, t)) << s), 0);
export const span = (from: GameTime, to: GameTime) => clamp(2.6 + ((to - from) / HOUR) * 0.42, 3, 6.5);
