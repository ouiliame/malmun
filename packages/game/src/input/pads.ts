/** What a controller says, made the same for every make and browser. No DOM here, so all of it is tested without one. */
export interface Raw { id: string; index: number; connected: boolean; mapping: string; axes: readonly number[]; buttons: readonly { pressed: boolean; value: number }[] }
export interface Pad { lx: number; ly: number; rx: number; ry: number; /** 0..1 in the order of the standard mapping: A B X Y LB RB LT RT View Menu L3 R3 ▲ ▼ ◀ ▶. */ b: number[] }
export type Make = 'xbox' | 'playstation' | 'other';
export const makeOf = (id: string): Make => (/xbox|xinput|045e|microsoft/i.test(id) ? 'xbox' : /054c|playstation|dualshock|dualsense|^wireless controller/i.test(id) ? 'playstation' : 'other');

const N = 16, no = () => Array<number>(N).fill(0);
/** Null for things that are no controller: a pedal, a receiver with nothing on it, a keyboard that calls itself a joystick. */
export function readPad(g: Raw | null | undefined): Pad | null {
  if (!g?.connected || g.axes.length < 4 || g.buttons.length < 10) return null; const a = (i: number) => { const v = g.axes[i]; return Number.isFinite(v) ? v : 0; }, v = (i: number) => { const x = g.buttons[i]; return x ? Math.max(x.value || 0, x.pressed ? 1 : 0) : 0; }, b = no();
  if (g.mapping === 'standard' || g.axes.length < 8) { for (let i = 0; i < N; i++) b[i] = v(i); return { lx: a(0), ly: a(1), rx: a(2), ry: a(3), b }; }
  // Firefox on Linux hands the driver's own order through: triggers are axes that rest at -1 (or at 0 until first touched), the cross is a pair of axes.
  const t = (i: number) => (a(i) === 0 ? 0 : (a(i) + 1) / 2); [0, 1, 2, 3, 4, 5].forEach(i => (b[i] = v(i))); b[6] = t(2); b[7] = t(5); b[8] = v(6); b[9] = v(7); b[10] = v(9); b[11] = v(10); b[12] = a(7) < -0.5 ? 1 : 0; b[13] = a(7) > 0.5 ? 1 : 0; b[14] = a(6) < -0.5 ? 1 : 0; b[15] = a(6) > 0.5 ? 1 : 0;
  return { lx: a(0), ly: a(1), rx: a(3), ry: a(4), b };
}
/** Round dead zone, full before the rim (worn sticks never reach it), and a curve between: small pushes stay small. y comes out pointing up. */
export function stick(x: number, y: number, dead = 0.16, curve = 1.4): { x: number; y: number } { const l = Math.hypot(x, y); if (l <= dead) return { x: 0, y: 0 }; const k = Math.min(1, (l - dead) / Math.max(0.1, 0.95 - dead)) ** curve / l; return { x: x * k, y: -y * k }; }
/** Down at half, up again only below a third: a finger resting on a trigger does not stutter. */
export const pressed = (value: number, was: boolean): boolean => (was ? value > 0.32 : value >= 0.5);

/** Which of n places round a ring a stick points at; the first is at the top and they go clockwise. Keeps the last choice near a border and when let go. */
export function around(x: number, y: number, n: number, was: number): number { if (n < 1) return -1; if (Math.hypot(x, y) < 0.42) return was; const each = (Math.PI * 2) / n, a = Math.atan2(x, y), off = (i: number) => Math.abs(Math.atan2(Math.sin(a - i * each), Math.cos(a - i * each))), i = ((Math.round(a / each) % n) + n) % n; return was >= 0 && was < n && off(was) < each * 0.62 ? was : i; }
/** The nearest of these boxes that way; -1 when there is none. dx, dy: one step on the screen, y down. */
export function toward(at: { x: number; y: number }, all: { x: number; y: number }[], dx: number, dy: number, skip = -1): number { let best = -1, top = 1e9; all.forEach((b, i) => { if (i === skip) return; const along = (b.x - at.x) * dx + (b.y - at.y) * dy, off = Math.abs((b.x - at.x) * dy) + Math.abs((b.y - at.y) * dx); if (along < 4) return; const d = along + off * 2.4; if (d < top) { top = d; best = i; } }); return best; }
