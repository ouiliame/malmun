// Speech on the page: each bubble finds a place that hides no face and nothing that is being pointed at, and its tail reaches back to the speaker.
export interface Spot { x: number; y: number; r: number }
interface Rect { x: number; y: number; w: number; h: number }
const hit = (a: Rect, s: Spot) => { const x = Math.max(0, Math.min(a.x + a.w, s.x + s.r) - Math.max(a.x, s.x - s.r)), y = Math.max(0, Math.min(a.y + a.h, s.y + s.r) - Math.max(a.y, s.y - s.r)); return x * y; };
const over = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
export interface Bubble { el: HTMLElement; tail: SVGPathElement; x: number; y: number; gap: number; side: number; placed: boolean }
export function bubble(cls: string): Bubble {
  const el = document.createElement("div"); el.className = cls; const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), tail = document.createElementNS("http://www.w3.org/2000/svg", "path"); svg.setAttribute("class", "tail"); svg.setAttribute("aria-hidden", "true"); svg.append(tail); el.append(svg);
  return { el, tail, x: 0, y: 0, gap: 14, side: 0, placed: false };
}
/** `head` is the speaker's head on screen, `keep` everything that must stay visible, `taken` the bubbles already placed. Works out one bubble and moves it there. */
export function settle(b: Bubble, head: Spot & { on: boolean }, keep: Spot[], taken: Rect[], room: { w: number; top: number; bottom: number }, k: number): Rect {
  const w = b.el.offsetWidth, h = b.el.offsetHeight, fit = (gap: number, side: number): Rect => ({ x: Math.max(8, Math.min(room.w - w - 8, head.x - w / 2 + side * w)), y: Math.max(room.top, Math.min(room.bottom - h, head.y - head.r - gap - h)), w, h });
  const cost = (gap: number, side: number) => { const r = fit(gap, side); let c = gap * 9 + Math.abs(side) * 420; for (const s of keep) c += hit(r, s) * 5; c += hit(r, head) * 5; for (const t of taken) c += over({ ...r, y: r.y - 6, h: r.h + 12 }, t) * 6; return c; };
  let best = b.placed ? cost(b.gap, b.side) - 500 : 1e12; // stay put unless somewhere else is clearly better
  for (const gap of [14, 40, 72, 108, 150]) for (const side of [0, -0.3, 0.3, -0.46, 0.46]) { const c = cost(gap, side); if (c < best) { best = c; b.gap = gap; b.side = side; } }
  const r = fit(b.gap, b.side); b.x = b.placed ? b.x + (r.x - b.x) * k : r.x; b.y = b.placed ? b.y + (r.y - b.y) * k : r.y; b.placed = true; b.el.style.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px)`;
  const tx = head.x - b.x, ty = head.y - head.r * 0.9 - (b.y + h), root = Math.max(20, Math.min(w - 20, tx)), len = Math.min(ty, 150), slant = Math.abs(tx - root) > len * 2.4; b.tail.setAttribute("d", head.on && len > 3 && !slant ? `M${root - 8},-2 L${(root + (tx - root) * (len / Math.max(len, ty))).toFixed(1)},${len.toFixed(1)} L${root + 7},-2` : "");
  return { x: b.x, y: b.y, w, h };
}
