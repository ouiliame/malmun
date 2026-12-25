import { describe, expect, it } from 'vitest';
import { brief, hits, lay, order, row, type Box, type Strip } from '../../src/ui/child/layout';
const box = (s: Strip, p: { x: number; y: number }): Box => ({ x0: p.x - s.w / 2, y0: p.y - s.h, x1: p.x + s.w / 2, y1: p.y }), S = (x: number, y: number, w = 260, h = 70, rank = 1, more: Partial<Strip> = {}): Strip => ({ x, y, w, h, rank, ...more });

describe('words over heads', () => {
  const clock: Box = { x0: 22, y0: 18, x1: 240, y1: 92 }, corner: Box = { x0: 1120, y0: 18, x1: 1260, y1: 110 };
  it('stay over their speaker when nothing is in the way', () => { expect(lay([S(640, 300)], [clock, corner], 1280, 720)[0]).toMatchObject({ x: 640, y: 300, dx: 0, dy: 0, hidden: false }); });
  it('never lie on one another, on the clock or on the buttons, however many speak at once and wherever they stand', () => {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 300; n++) { const l = Array.from({ length: 1 + Math.floor(rnd() * 4) }, () => S(rnd() * 1400 - 60, rnd() * 800 - 40, 140 + rnd() * 200, 40 + rnd() * 70, rnd())), at = lay(l, [clock, corner], 1280, 720), b = l.map((s, i) => box(s, at[i])); b.forEach((q, i) => { expect(q.x0).toBeGreaterThanOrEqual(0); expect(q.x1).toBeLessThanOrEqual(1280); expect(q.y0).toBeGreaterThanOrEqual(0); for (const k of [clock, corner]) expect(hits(q, k, 0)).toBe(false); for (let j = 0; j < i; j++) expect(hits(q, b[j], 0)).toBe(false); }); }
  });
  it('the one that matters most keeps its place', () => { const [a, b] = lay([S(640, 300, 260, 70, 1), S(660, 310, 260, 70, 5)], [], 1280, 720); expect(b).toMatchObject({ dx: 0, dy: 0 }); expect(Math.abs(a.dx) + Math.abs(a.dy)).toBeGreaterThan(20); });
  it('do not hop from side to side while heads sway', () => { const other = S(640, 300, 260, 70, 5); let dx: number | undefined, dy: number | undefined; const seen = new Set<string>(); for (let i = 0; i < 30; i++) { const p = lay([S(640 + (i % 2 ? 4 : -4), 305, 260, 70, 1, { dx, dy }), other], [], 1280, 720)[0]; dx = p.dx; dy = p.dy; seen.add(`${Math.sign(Math.round(p.dx / 20))}/${Math.sign(Math.round(p.dy / 20))}`); } expect(seen.size).toBe(1); });
  it('leave faces to be seen', () => { const face: Box = { x0: 600, y0: 230, x1: 680, y1: 310 }, s = S(700, 300), p = lay([s], [], 1280, 720, 560, [face])[0]; expect(hits(box(s, p), face, 0)).toBe(false); });
  it('an overheard line waits when a phone has no room for it', () => { const l = [S(195, 200, 360, 180, 9), S(195, 300, 360, 180, 8), S(195, 340, 360, 200, 1, { spare: true })]; expect(lay(l, [], 390, 500, 390).map(p => p.hidden)).toEqual([false, false, true]); });
});
describe('the row of buttons', () => {
  it('is in the middle, or beside the needs, or too wide', () => { expect(row(500, 1280, 60)).toBe(640); expect(row(900, 1280, 260)).toBe(710); expect(row(1100, 1280, 260)).toBeNull(); expect(row(300, 390, 200)).toBeNull(); });
  it('stays on the screen at every width', () => { for (const W of [390, 1280, 1920]) for (let left = 18; left < 300; left += 40) for (let w = 80; w < W; w += 60) { const c = row(w, W, left); if (c !== null) { expect(c - w / 2).toBeGreaterThanOrEqual(left); expect(c + w / 2).toBeLessThanOrEqual(W - 18); } } });
  it('names things in as few words as a child needs', () => { expect(brief('Eat: a loaf of soft white bread')).toBe('Eat: bread'); expect(brief('Take a bag of tangerines out of your pocket')).toBe('Take out: tangerines'); expect(brief('Open: the shoe cupboard')).toBe('Open: shoe cupboard'); expect(brief('Hug: Mum')).toBe('Hug: Mum'); expect(brief('Go into the kindergarten')).toBe('Go into the kindergarten'); });
  it('puts the pocket and throwing behind what is in front of you', () => { const w = (id: string, verb: string, text: string) => ({ id, verb, text }); expect(order([w('i', 'take', '주머니에서 귤 꺼내기'), w('b', 'throw', '식빵 던지기'), w('d', 'open', '문 열기'), w('m', 'hug', '엄마 안기')]).map(x => x.id)).toEqual(['d', 'm', 'b', 'i']); });
});
