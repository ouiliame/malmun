/** Where the paper lies. Strips of speech never cover one another, the clock, the buttons or the needs; the row of buttons never leaves the screen. Numbers only. */
export interface Box { x0: number; y0: number; x1: number; y1: number }
export interface Strip { /** Middle of its foot, where the speaker's head is. */ x: number; y: number; w: number; h: number; /** Bigger is laid first and gives way last. */ rank: number; /** How far it was pushed a moment ago, so that it does not jump about. */ dx?: number; dy?: number; /** May be left out when there is no room. */ spare?: boolean }
export interface Laid { x: number; y: number; dx: number; dy: number; hidden: boolean }
const GAP = 6;
export const hits = (a: Box, b: Box, gap = GAP): boolean => a.x0 < b.x1 + gap && a.x1 > b.x0 - gap && a.y0 < b.y1 + gap && a.y1 > b.y0 - gap;
const over = (a: Box, b: Box): number => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));
/** Lays every strip as near as may be to its speaker. `keep` is what must stay free; a face is covered only when there is no other way. */
export function lay(strips: Strip[], keep: Box[], W: number, H: number, floor = H * 0.78, faces: Box[] = []): Laid[] {
  const done: Box[] = [], out: Laid[] = strips.map(s => ({ x: s.x, y: s.y, dx: 0, dy: 0, hidden: false }));
  for (const i of strips.map((_, i) => i).sort((a, b) => strips[b].rank - strips[a].rank)) {
    const s = strips[i], fit = (x: number, y: number) => ({ x: Math.max(s.w / 2 + 10, Math.min(W - s.w / 2 - 10, x)), y: Math.max(s.h + 10, Math.min(Math.max(floor, s.h + 10), y)) }), box = (p: { x: number; y: number }): Box => ({ x0: p.x - s.w / 2, y0: p.y - s.h, x1: p.x + s.w / 2, y1: p.y }), base = fit(s.x, s.y), taken = [...keep, ...done];
    let best = base, cost = Infinity, clear = false; const tryAt = (x: number, y: number) => { const p = fit(x, y), b = box(p), hit = taken.filter(t => hits(b, t)), bad = hit.reduce((n, t) => n + over(b, t) + 400, 0), far = Math.hypot(p.x - base.x, (p.y - base.y) * 1.15) - (s.dx !== undefined && Math.hypot(p.x - base.x - s.dx, p.y - base.y - (s.dy ?? 0)) < 5 ? 26 : 0), c = bad * 10 + far + faces.reduce((n, t) => n + over(b, t), 0) / 9; if (c < cost) { cost = c; best = p; clear = !hit.length; } };
    tryAt(base.x, base.y); if (s.dx !== undefined) tryAt(base.x + s.dx, base.y + (s.dy ?? 0));
    // Up against each thing in the way, on each of its sides, and in the corners between them.
    if (cost > 1) { const xs = [base.x], ys = [base.y]; for (const t of [...taken, ...faces]) { xs.push(t.x0 - GAP - s.w / 2 - 1, t.x1 + GAP + s.w / 2 + 1); ys.push(t.y0 - GAP - 1, t.y1 + GAP + s.h + 1); } for (const x of xs) for (const y of ys) tryAt(x, y); }
    out[i] = { ...best, dx: best.x - base.x, dy: best.y - base.y, hidden: !clear && !!s.spare }; if (!out[i].hidden) done.push(box(best));
  }
  return out;
}
/** The middle of a row of buttons `w` wide: the middle of the screen where it fits, moved clear of the needs at the left where it does not. Null when it cannot fit at all. */
export function row(w: number, W: number, left: number, right = 18): number | null { if (w > W - left - right) return null; return Math.max(left + w / 2, Math.min(W - right - w / 2, W / 2)); }

/** "a loaf of soft white bread" is bread, on a button. */
export function brief(en: string): string {
  const [head, tail] = /^(.*?: )(.*)$/.exec(en)?.slice(1) ?? ['', en], out = /^Take (.+) out of your pocket$/.exec(tail);
  const noun = (t: string) => { const of = /^(?:an?|the|some) (?:big |small |little )?(?:loaf|bag|cup|bowl|glass|piece|slice|sheet|bottle|carton|packet|pack|box|plate|bunch|stick|pair|handful) of (.+)$/.exec(t)?.[1], n = of ?? t.replace(/^(?:an?|the|some) /, ''), l = n.split(' '); return of && l.length > 2 ? l.slice(-1)[0] : n; };
  return out ? `Take out: ${noun(out[1])}` : `${head}${head ? noun(tail) : tail}`;
}

/** What belongs on A and on X. Whatever is only in the pocket or could be thrown waits behind what is in front of the child. */
export interface Way0 { id: string; verb: string; text: string }
export function order<T extends Way0>(l: T[]): T[] { const last = (x: T) => (x.verb === 'throw' ? 2 : /주머니/.test(x.text) ? 3 : x.verb === 'put' ? 1 : 0); return l.map((x, i) => ({ x, i })).sort((a, b) => last(a.x) - last(b.x) || a.i - b.i).map(q => q.x); }
