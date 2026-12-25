import type { Vec3, ViewContext } from '../../core';
import { WORDS } from './foley';
import './voice.css';
/** Sounds written into the picture where they happen, as Korean picture books do: 보글보글 over the pot, 꼬르륵 at your own belly. */
export type Words = ReturnType<typeof makeWords>;
export function makeWords(v: ViewContext) {
  const { sim, ui } = v, root = document.createElement('div'); root.className = 'sounds'; ui.prepend(root); const KEY = 'growing-up/sounds'; let shown = ((): boolean => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();
  const live: { el: HTMLElement; at: () => Vec3 | null; until: number; id: string; edge: boolean }[] = [], last = new Map<string, number>(), P = v.camera.position.clone(), esc = (t: string) => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
  const lay = (id: string, html: string, at: () => Vec3 | null, seconds: number, cls: string, edge: boolean) => { const el = document.createElement('div'); el.className = `snd ${cls}`; el.innerHTML = `<div>${html}</div>`; root.append(el); const w = { el, at, until: performance.now() + seconds * 1000, id, edge }; live.push(w); place(w); return el; };
  const place = (w: (typeof live)[number]) => { const at = w.at(); if (!at) return; const W = ui.clientWidth, H = ui.clientHeight; P.set(at.x, at.y, at.z).project(v.camera); let x = ((P.x + 1) / 2) * W, y = ((1 - P.y) / 2) * H; const behind = P.z > 1; if (behind) { x = W - x; y = H * 0.45; } const m = w.el.firstElementChild as HTMLElement, hw = m.offsetWidth / 2 + 16, hh = m.offsetHeight / 2 + 12, out = behind || x < hw || x > W - hw || y < 90 || y > H - 130; w.el.hidden = out && !w.edge; x = Math.max(hw, Math.min(W - hw, x)); y = Math.max((x > W - 300 || x < 300 ? 150 : 96) + hh, Math.min(H * 0.7 - hh, y)); w.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
  v.frame(() => { const now = performance.now(); for (let i = live.length - 1; i >= 0; i--) { const w = live[i]; if (now > w.until) { w.el.remove(); live.splice(i, 1); } else place(w); } }, 94);
  return {
    on(x?: boolean) { if (x !== undefined) { shown = x; root.hidden = !x; try { localStorage.setItem(KEY, x ? 'on' : 'off'); } catch { /* Forgotten next time. */ } } return shown; },
    /** size 0.6 faint .. 1.6 loud. Two at once at most, and no word over and over. */
    show(id: string, at: () => Vec3 | null, size = 1, far = false): boolean {
      const w = WORDS[id]; if (!w || !shown || sim.skipping) return false; const now = performance.now(), rest = (w.rest ?? 45) * 1000; if (now - (last.get(id) ?? -1e9) < rest || live.filter(l => !l.id.startsWith('song')).length >= 2) return false; const p = at(); if (!p) return false;
      last.set(id, now); const n = [...w.text].length, help = sim.settings.help === 'full'; const letters = [...w.text].map((c, i) => `<i style="--i:${i};--r:${((i * 37 + n * 11) % 13) - 6}deg;--y:${((i * 29 + n) % 7) - 3}px">${esc(c)}</i>`).join(''); const el = lay(id, `<b lang="ko">${letters}</b>${help ? `<small>${esc(w.en)}</small>` : ''}`, at, 1.5 + n * 0.16, far ? 'far' : '', id === 'tummy'); el.style.setProperty('--size', `${Math.round(30 * Math.min(1.6, Math.max(0.62, size)))}px`); return true;
    },
    /** One line of a song over the singer's head, its letters lighting as they are sung. */
    song(text: string, en: string, at: () => Vec3 | null, seconds: number, marks: { t: number; at: number }[], edge = true) {
      for (const l of live) if (l.id === 'song') l.until = 0; const el = lay('song', `<b lang="ko"><em>♪</em>${[...text].map((c, i) => `<i data-n="${i}">${c === ' ' ? '&nbsp;' : esc(c)}</i>`).join('')}</b>${en && sim.settings.help === 'full' ? `<small>${esc(en)}</small>` : ''}`, at, seconds + 0.5, 'song', edge); for (const m of marks) setTimeout(() => el.querySelector(`[data-n="${m.at}"]`)?.classList.add('now'), m.t * 1000);
    },
    clear() { for (const l of live) l.until = 0; },
  };
}
