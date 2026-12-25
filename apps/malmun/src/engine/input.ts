import type { ViewContext } from '../core';
import { controls } from '../input';
import { makeGlass, thumb } from '../input/glass';
/** Keys by position, so WASD is ZQSD on a French keyboard. Mouse drag or one finger on the right turns the view; a finger on the left walks. */
export function makeInput(canvas: HTMLElement) {
  const down = new Set<string>(), layers: string[] = [], subs: { key: string; layer?: string; fn: () => void }[] = [], glass = makeGlass(canvas);
  const typing = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
  const press = (code: string): boolean => { const layer = layers.at(-1), l = subs.filter(s => s.key === code && s.layer === layer); for (const s of l) s.fn(); return !!l.length; };
  const kd = (e: KeyboardEvent) => { if (typing(e) && e.code !== 'Escape') return; if (/^Arrow|Space/.test(e.code) && !layers.length) e.preventDefault(); if (!e.repeat && press(e.code)) e.preventDefault(); down.add(e.code); };
  const ku = (e: KeyboardEvent) => down.delete(e.code), blur = () => { down.clear(); glass.letGo(); };
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur);
  const has = (...k: string[]) => (k.some(c => down.has(c)) ? 1 : 0);
  const keys: ViewContext['keys'] = { hold: l => { if (!layers.includes(l)) layers.push(l); controls.hold(l); down.clear(); }, release: l => { const i = layers.indexOf(l); if (i >= 0) layers.splice(i, 1); controls.release(l); }, held: () => layers.at(-1) ?? null, on: (key, fn, layer) => void subs.push({ key, fn, layer }), press: k => void press(k) };
  return {
    keys, /** Radians since the last frame. A layer stops the feet; the eyes may still look round under 'reach'. */
    look(dt: number) { const g = glass.look(), free = !layers.length || layers.at(-1) === 'reach', p = controls.prefs; if (!free) return { x: 0, y: 0 }; const f = p.flip ? -1 : 1, slow = 1 - 0.45 * controls.pull('whisper'), r = controls.right; return { x: (g.x + (r.x * 2.9 * slow - (has('KeyQ') - has('KeyR')) * 1.9) * dt) * p.speed, y: (g.y - r.y * 1.8 * slow * dt) * p.speed * f }; },
    move() {
      if (layers.length) return { x: 0, y: 0, run: 0, soft: 0 }; const x = has('KeyD', 'ArrowRight') - has('KeyA', 'ArrowLeft') + thumb.dx + controls.left.x, y = has('KeyW', 'ArrowUp') - has('KeyS', 'ArrowDown') + thumb.dy + controls.left.y, l = Math.hypot(x, y);
      return { x: l > 1 ? x / l : x, y: l > 1 ? y / l : y, run: Math.max(thumb.run, controls.pull('run')), soft: controls.pull('whisper') };
    },
    stop() { removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); glass.stop(); },
  };
}
