import type { LocalText, ViewContext } from '../../core';
import { around, controls } from '../../input';

export interface Slice extends LocalText { run(): void }
/** A ring of up to twelve things, the first at the top. Hold a button, push either stick, let go. Also opened to stay, with the cross, the arrow keys or a finger.
 *  Anybody may use it: const w = makeWheel(v, root, 'body'); w.open(slices). */
export function makeWheel(v: ViewContext, root: HTMLElement, layer: string): { open(l: Slice[], held?: boolean): void; /** What letting go of the button does. */ let(): void; close(): void; isOpen(): boolean; frame(): void } {
  const el = document.createElement('div'); el.className = 'wheel'; el.hidden = true; el.innerHTML = '<div class="wheel-in" role="listbox"><p class="wheel-mid" aria-live="polite"></p></div>'; root.append(el); const inner = el.querySelector<HTMLElement>('.wheel-in')!, mid = el.querySelector<HTMLElement>('.wheel-mid')!; let list: Slice[] = [], at = -1, open = false, stay = false, began = 0, home = [true, true], all: HTMLElement[] = [];
  const mark = (i: number) => { if (i === at) return; at = i; all.forEach((b, k) => b.setAttribute('aria-selected', String(k === i))); const s = list[i]; mid.innerHTML = s && v.sim.settings.help === 'full' ? `<small>${s.en}</small>` : ''; if (i >= 0) controls.rumble(0, 0.18, 25); };
  const close = () => { if (!open) return; open = false; el.hidden = true; v.keys.release(layer); }, go = (i = at) => { const s = list[i]; close(); if (s) { controls.rumble(0.08, 0.35, 70); s.run(); } };
  const turn = (d: number) => mark(at < 0 ? 0 : (at + d + list.length) % list.length), pushed = () => Math.max(Math.hypot(controls.left.x, controls.left.y), Math.hypot(controls.right.x, controls.right.y)) > 0.3;
  for (const [c, d] of [['right', 1], ['down', 1], ['left', -1], ['up', -1]] as const) controls.on(c, on => on && !pushed() && turn(d), layer); controls.on('act', d => d && go(), layer); controls.on('back', d => d && close(), layer); controls.on('english', d => { if (d) { controls.pass('english'); const i = at; at = -1; mark(i); } }, layer);
  el.onclick = e => { /* The click that follows the very tap that opened it is no answer. */ if (performance.now() - began > 350 && (e.target === el || e.target === inner)) close(); };
  return {
    open(l, held = false) { if (open || controls.layer()) return; list = l; at = -1; open = true; home = [false, false]; /* A stick still pushed from walking chooses nothing until it has been let go. */ stay = !held; began = performance.now(); el.hidden = false; mid.innerHTML = ''; for (const b of all) b.remove(); all = l.map((s, i) => { const b = document.createElement('button'), a = (i / l.length) * Math.PI * 2; b.type = 'button'; b.lang = 'ko'; b.setAttribute('role', 'option'); b.textContent = s.text; b.style.setProperty('--x', Math.sin(a).toFixed(3)); b.style.setProperty('--y', (-Math.cos(a)).toFixed(3)); b.onclick = () => go(i); inner.append(b); return b; }); v.keys.hold(layer); if (stay && controls.device !== 'touch') mark(0); },
    let() { if (!open || stay) return; if (at < 0) { stay = true; mark(0); return; } go(); }, close, isOpen: () => open,
    frame() { if (!open || controls.device !== 'pad') return; const { left, right } = controls, [a, b] = [left, right].map((s, i) => { home[i] ||= Math.hypot(s.x, s.y) < 0.3; return home[i] ? s : { x: 0, y: 0 }; }), s = Math.hypot(a.x, a.y) >= Math.hypot(b.x, b.y) ? a : b; inner.style.setProperty('--sx', s.x.toFixed(2)); inner.style.setProperty('--sy', (-s.y).toFixed(2)); mark(around(s.x, s.y, list.length, at)); },
  };
}
