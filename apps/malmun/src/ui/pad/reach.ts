import { dist, PLAYER, type LocalText, type Vec3, type ViewContext } from '../../core';
import { controls, lens, toward, type Command } from '../../input';
import type { Facing } from '../../input/steer';
import { onTap } from '../../input/glass';
import { CAST } from '../../kid/cast';
import { roleOf, type Thing, type Verb } from '../../kid/contract';
import { VERBS } from '../child';
import { brief } from '../child/layout';

export interface Mark { id: string; name: LocalText; at: Vec3; verbs: Verb[]; /** Its own words for a verb. */ as?: Thing['as']; /** Somebody or something with ears. */ ears: boolean; far: boolean }
/** Buttons the verbs of the chosen thing lie on, the likeliest first. */
export const ON: Command[] = ['act', 'other', 'shout', 'whisper'];
const ASK: LocalText = { text: '이거 뭐야?', en: 'What’s this?' }, GO: LocalText = { text: '가기', en: 'Go there' }, TALK: LocalText = { text: '말하기', en: 'Talk' };

/** Everything the child could touch or call from here: hands first, then people and pets across the room. */
export function marks(v: Pick<ViewContext, 'sim'>): Mark[] {
  const { sim } = v, me = sim.player, own = new Set(sim.carried(PLAYER).map(i => i.id as string)), out: Mark[] = sim.service('hands').near().slice(0, 9).map(t => ({ id: t.id, name: t.name, at: own.has(t.id) ? { ...t.at } : t.at, verbs: t.verbs.filter(x => x !== 'look'), as: t.as, ears: /^(p|pet):/.test(t.id), far: false })), seen = new Set(out.map(m => m.id));
  const add = (id: string, name: LocalText, p: { pose: Vec3; place: unknown }, tall: number) => { const d = dist(p.pose, me.pose); if (seen.has(id) || d > (p.place ? 11 : 16) || p.place !== me.place || Math.abs(p.pose.y - me.pose.y) > 2) return; out.push({ id, name, at: { ...p.pose, y: p.pose.y + tall }, verbs: [], ears: true, far: true }); };
  for (const p of [...sim.people.values()].filter(p => p.id !== PLAYER && roleOf(p.id) && p.doing.act !== 'gone')) { const c = CAST[roleOf(p.id)!].call; add(p.id, { text: c[0], en: c[1] }, p, 0.95); } for (const p of sim.service('pets').all()) add(p.id, p.name, p, 0.35);
  return out;
}

/** Look round: hold the button and the names of things appear; push towards one and its verbs lie on the buttons. A tap on the picture does the same on a phone. */
export function makeReach(v: ViewContext, root: HTMLElement, self: () => void): { open(id?: string, stay?: boolean): void; close(): void; isOpen(): boolean; frame(dt: number): void } {
  const { sim, ui } = v, el = document.createElement('div'); el.className = 'reach'; el.hidden = true; el.innerHTML = '<div class="reach-all"></div><div class="reach-do"></div>'; root.append(el);
  const names = el.querySelector<HTMLElement>('.reach-all')!, doing = el.querySelector<HTMLElement>('.reach-do')!, P = v.camera.position.clone(); let list: Mark[] = [], at = 0, open = false, stay = false, since = 0, wait = 0, drawn = '';
  const tags = new Map<string, HTMLElement>(), english = () => sim.settings.help === 'full';
  /** Where it is on the screen; what is behind you lies past the edge on its own side. */
  const seen = (m: Mark) => { P.set(m.at.x, m.at.y, m.at.z).project(v.camera); const W = ui.clientWidth, H = ui.clientHeight, back = P.z > 1; return { x: back ? (P.x > 0 ? -W * 0.4 : W * 1.4) : ((P.x + 1) / 2) * W, y: back ? H * 0.5 : ((1 - P.y) / 2) * H, back }; };
  const now = (): Mark | undefined => list[at];
  const aim = () => { const m = now(), me = sim.player.pose, s = m && seen(m), W = ui.clientWidth, out = !!s && (s.back || s.x < W * 0.1 || s.x > W * 0.9); /* Only somebody across the room, and out of the picture, turns the view; for things at hand the child turns. */ lens.at = m && out && m.far ? m.at : null; (sim.intent as Facing).face = m && Math.hypot(m.at.x - me.x, m.at.z - me.z) > 0.25 ? Math.atan2(m.at.x - me.x, m.at.z - me.z) : undefined; };
  function rows(m: Mark): { c: Command; t: LocalText; run: () => void }[] {
    const hands = sim.service('hands'), out: { c: Command; t: LocalText; run: () => void }[] = m.far ? [{ c: 'act', t: GO, run: () => { const me = sim.player.pose, d = Math.max(0.01, dist(m.at, me)), k = Math.max(0, d - 1) / d; sim.act(PLAYER, { do: 'go', to: { x: me.x + (m.at.x - me.x) * k, y: me.y, z: me.z + (m.at.z - me.z) * k } }); } }] : m.verbs.slice(0, 4).map((x, i) => ({ c: ON[i], t: m.as?.[x] ?? VERBS[x], run: () => { if (hands.do(x, m.id)) controls.rumble(0.08, 0.3, 70); } }));
    return [...out, m.ears ? { c: 'speak', t: TALK, run: () => v.service('speaking').open() } : { c: 'speak', t: ASK, run: () => void sim.service('hearing').say(PLAYER, { ...ASK }) }];
  }
  function draw(): void {
    const m = now(), key = JSON.stringify([m?.id, m?.verbs, m?.far, controls.device, english(), list.length]); if (key === drawn) return; drawn = key; if (!m) { doing.innerHTML = ''; return; }
    doing.replaceChildren(...rows(m).map(r => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `<kbd class="key" data-c="${r.c}">${controls.glyph(r.c)}</kbd><span class="w"><span class="strip" lang="ko">${r.t.text}</span>${english() ? `<small class="strip-en">${brief(r.t.en)}</small>` : ''}</span>`; b.onclick = () => pick(r.c); return b; }));
  }
  const pick = (c: Command) => { const m = now(); if (!m) return; const r = rows(m).find(x => x.c === c); if (!r) return; close(); r.run(); };
  function fresh(): void { const was = now()?.id; list = marks(v); const i = list.findIndex(m => m.id === was); at = i >= 0 ? i : 0; }
  function show(id?: string, keep = false): void { if (open || controls.layer() || sim.player.doing.act === 'sleep') return; list = marks(v); if (!list.length) return; const i = list.findIndex(m => m.id === id); at = Math.max(0, i); open = true; stay = keep; since = performance.now(); drawn = ''; el.hidden = false; v.keys.hold('reach'); sim.pace('reach', 2); controls.rumble(0, 0.15, 30); draw(); }
  function close(): void { if (!open) return; open = false; el.hidden = true; lens.at = null; v.keys.release('reach'); sim.pace('reach', null); for (const t of tags.values()) t.remove(); tags.clear(); setTimeout(() => { if (!open) (sim.intent as Facing).face = undefined; }, 700); }
  const step = (dx: number, dy: number) => { const p = list.map(seen), n = p.length ? toward(p[at], p, dx, dy, at) : -1; if (n >= 0) { at = n; controls.rumble(0, 0.15, 30); draw(); } else if (dx && list.length > 1) { at = (at + dx + list.length) % list.length; draw(); } };
  // A short press leaves it open for hands that tire; held, it closes when you let go.
  controls.on('look', d => { if (d) show(); else if (open && !stay) { if (performance.now() - since < 260) stay = true; else close(); } }); controls.on('look', d => d && close(), 'reach'); controls.on('back', d => d && close(), 'reach');
  for (const [c, x, y] of [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]] as const) controls.on(c, d => d && step(x, y), 'reach'); for (const c of [...ON, 'speak'] as Command[]) controls.on(c, d => d && pick(c), 'reach'); controls.on('english', d => { if (d) { controls.pass('english'); drawn = ''; draw(); } }, 'reach'); controls.on('menu', d => d && close(), 'reach');
  onTap((x, y) => { if (open) { close(); return; } if (controls.layer()) return; const r = ui.getBoundingClientRect(), k = ui.clientWidth / Math.max(1, r.width), px = (x - r.left) * k, py = (y - r.top) * k; let best: Mark | null = null, top = 74 * k; for (const m of marks(v)) { const s = seen(m); if (s.back) continue; const d = Math.hypot(s.x - px, s.y - py) + (m.far ? 14 : 0); if (d < top) { top = d; best = m; } } const c = sim.player.pose, on = (up: number) => { P.set(c.x, c.y + up, c.z).project(v.camera); return { x: ((P.x + 1) / 2) * ui.clientWidth, y: ((1 - P.y) / 2) * ui.clientHeight }; }, a = on(0.1), b = on(0.95), wide = Math.max(20 * k, (a.y - b.y) * 0.2); if (py > b.y - 8 * k && py < a.y && Math.abs(px - (a.x + b.x) / 2) < wide && top > 10 * k) self(); else if (best) show(best.id, true); });
  return {
    open: show, close, isOpen: () => open,
    frame(dt) {
      if (!open) return; if (controls.layer() !== 'reach') return; if ((wait -= dt) < 0) { wait = 0.25; fresh(); if (!list.length) { close(); return; } } aim(); draw(); const W = ui.clientWidth, H = ui.clientHeight, used: { x: number; y: number; w: number }[] = [], order = list.map((m, i) => ({ m, i })).sort((a, b) => Number(b.i === at) - Number(a.i === at)), live = new Set<string>();
      for (const { m, i } of order) {
        live.add(m.id); let t = tags.get(m.id); if (!t) { t = document.createElement('div'); t.className = 'tag'; t.innerHTML = '<i></i><span class="strip" lang="ko"></span><small class="strip-en"></small>'; t.querySelector('span')!.textContent = m.name.text; t.querySelector('small')!.textContent = m.name.en; names.append(t); tags.set(m.id, t); }
        const s = seen(m), on = i === at, w = on ? 170 : 92, x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, s.x)), y = Math.max(110, Math.min(H * 0.74, s.y)); t.toggleAttribute('data-on', on); t.toggleAttribute('data-far', m.far); t.querySelector('small')!.hidden = !(on && english()); const clash = !on && used.some(u => Math.abs(u.x - x) < (u.w + w) / 2 && Math.abs(u.y - y) < 40); t.toggleAttribute('data-dot', clash); t.hidden = s.back && !on; if (!clash) used.push({ x, y, w }); t.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      }
      for (const [id, t] of tags) if (!live.has(id)) { t.remove(); tags.delete(id); }
    },
  };
}
