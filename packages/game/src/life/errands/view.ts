import { Group, type Mesh, Vector3, type Object3D } from 'three/webgpu';
import { MeshMaker } from '../../engine/mesh';
import { DAY, dist, PLAYER, type LocalText, type View, type ViewContext } from '../../core';
import { ahead, note } from '../../ui/hud/next';
import type { Sit } from './types';
import './errands.css';

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** What you are about, on the picture; a notebook on J; a mark over somebody who hopes you will stop; things lying in the street. */
const view: View = { id: 'errands', setup(v) {
  const { sim, ui } = v, ko = sim.plan.lang === 'ko', lang = sim.plan.lang, svc = sim.service('errands'), root = document.createElement('div'); root.className = 'er'; root.dataset.city = sim.city;
  root.innerHTML = `<button class="er-now" type="button" hidden aria-label="Open the notebook"></button><div class="er-marks" aria-hidden="true"></div><div class="er-pranks" role="menu" hidden></div><aside class="er-book" role="dialog" aria-label="Notebook" tabindex="-1" hidden></aside>`; ui.append(root);
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!, now = $<HTMLButtonElement>('.er-now'), marks = $('.er-marks'), book = $('.er-book'), menu = $('.er-pranks');
  const en = (t: LocalText, cls = 'en') => (sim.settings.help === 'full' && t.en !== t.text ? `<small class="${cls}">${esc(t.en)}</small>` : ''), tip = (t: LocalText) => (sim.settings.help === 'hint' ? ` title="${esc(t.en)}"` : '');
  const own = (t: LocalText, tag = 'span', cls = '') => `<${tag} lang="${lang}"${cls ? ` class="${cls}"` : ''}${tip(t)}>${esc(t.text)}</${tag}>`;

  // ---------- the notebook ----------
  const page = () => {
    const all = svc.all!().filter(s => s.shown), open = all.filter(s => s.state === 'open'), past = all.filter(s => s.end && s.state !== 'open').slice(-8).reverse(), focus = svc.focus()?.id, others = svc.list().filter(e => e.state === 'open' && !open.some(s => s.id === e.id) && !e.id.startsWith('family.')), soon = ahead(sim, 4 * DAY), low = svc.short!();
    // First what has an hour to it: whom you are meeting, when work starts, when the rent is due.
    const dated = soon.length ? `<section class="er-ahead"><h3>${ko ? '앞으로' : 'À venir'}${sim.settings.help === 'full' ? ' <small class="en">Coming up</small>' : ''}</h3>${soon.map(d => { const n = note(sim, d); return `<p>${own(d.title, 'b')}${en(d.title) ? ` ${en(d.title)}` : ''}<br>${own(n)}${en(n) ? `<br>${en(n)}` : ''}</p>`; }).join('')}</section>` : '', lacks = low.length ? `<section class="er-short"><h3>${ko ? '모자란 것' : 'Il manque'}${sim.settings.help === 'full' ? ' <small class="en">Running short</small>' : ''}</h3>${low.map(t => `<p>${own(t)}${en(t) ? `<br>${en(t)}` : ''}</p>`).join('')}</section>` : '';
    const left = (due?: number) => { if (!due) return ''; const d = Math.ceil((due - sim.now) / DAY); return `<p class="en">${esc(d <= 1 ? (ko ? '오늘까지' : 'dernier jour') : ko ? `${d}일 남음` : `encore ${d} jours`)}${sim.settings.help === 'full' ? ` · ${d <= 1 ? 'last day' : `${d} days left`}` : ''}</p>`; };
    book.innerHTML = `<h2><span lang="${lang}">${ko ? '할 일' : 'À faire'}</span><button type="button" class="shut">Close</button></h2>` + dated + [...open.map(s => ({ ...s, steps: s.steps })), ...others].map(s => `<section class="${s.id === focus ? 'on' : ''}"><h3><button type="button" data-pin="${esc(s.id)}">${own(s.title)}</button></h3>${left(s.due)}<ul>${s.steps.map(x => `<li class="${x.done ? 'done' : ''}">${own(x.text)}${en(x.text) ? `<br>${en(x.text)}` : ''}</li>`).join('')}</ul></section>`).join('') + lacks + (open.length + others.length + soon.length ? '' : `<p class="none">${ko ? '오늘은 아무 일도 없다.' : 'Rien de prévu.'}${sim.settings.help === 'full' ? ' Nothing in hand.' : ''}</p>`)
      + (past.length ? `<section class="past">${past.map((s: Sit) => `<p><i>${esc(sim.lang.date(s.stageAt).split(' ').slice(0, ko ? 2 : 3).join(' '))}</i>${own(s.end!)}${en(s.end!) ? `<br>${en(s.end!)}` : ''}</p>`).join('')}</section>` : '');
  };
  const shut = () => { if (book.hidden) return; book.hidden = true; v.keys.release('errands'); }, show = () => { if (!book.hidden) return shut(); hideMenu(); page(); book.hidden = false; v.keys.hold('errands'); book.focus(); };
  book.addEventListener('click', e => { const t = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!t) return; if (t.classList.contains('shut')) return shut(); if (t.dataset.pin) { svc.pin!(t.dataset.pin); page(); wait = 0; } });
  now.onclick = show; v.keys.on('KeyJ', show); v.keys.on('KeyJ', shut, 'errands'); v.keys.on('Escape', shut, 'errands');

  // ---------- harmless trouble ----------
  const hideMenu = () => { if (menu.hidden) return; menu.hidden = true; v.keys.release('pranks'); };
  const trouble = () => { if (!menu.hidden) return hideMenu(); const list = svc.pranks!(); menu.innerHTML = list.map(p => `<button type="button" role="menuitem" data-k="${p.key}"><span lang="${lang}">${esc(ko ? p.label.ko : p.label.fr)}</span>${sim.settings.help === 'full' ? `<small>${esc(p.label.en)}</small>` : ''}</button>`).join(''); menu.hidden = false; v.keys.hold('pranks'); menu.querySelector('button')?.focus(); };
  menu.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; hideMenu(); sim.act(PLAYER, { do: 'mischief', what: b.dataset.k! }); }); v.keys.on('KeyG', trouble); v.keys.on('KeyG', hideMenu, 'pranks'); v.keys.on('Escape', hideMenu, 'pranks');

  // ---------- on the picture ----------
  let wait = 0, shown = '', title = ''; const at = new Vector3(), bubbles = new Map<string, HTMLElement>(), ground = new Group(), lying = new Map<string, Object3D>(); v.scene.add(ground);
  v.frame(f => {
    // Marks follow the people under them every frame.
    const calls = svc.calls!(), w = ui.clientWidth, h = ui.clientHeight; for (const [id, e] of bubbles) if (!calls.includes(id as `p:${string}`)) { e.remove(); bubbles.delete(id); }
    for (const id of calls) { const p = sim.people.get(id); if (!p) continue; let e = bubbles.get(id); if (!e) { e = document.createElement('div'); e.className = 'er-mark'; e.innerHTML = '<svg viewBox="0 0 34 30"><path d="M7 2h20a5 5 0 0 1 5 5v9a5 5 0 0 1-5 5h-7l-4 6-3-6H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5z" fill="#fbf7ec"/><circle cx="10.500" cy="11.500" r="2.100" fill="#1c2a30"/><circle cx="17" cy="11.500" r="2.100" fill="#1c2a30"/><circle cx="23.500" cy="11.500" r="2.100" fill="#1c2a30"/></svg>'; marks.append(e); bubbles.set(id, e); }
      const d = dist(p.pose, f.focus), tall = sim.service('family').age(id) < 12 ? 1.45 : 2; at.set(p.pose.x, p.pose.y + tall, p.pose.z).project(v.camera); const on = d < 46 && at.z < 1 && Math.abs(at.x) < 1.05 && Math.abs(at.y) < 1.1; e.style.opacity = on ? String(Math.min(1, (46 - d) / 12)) : '0'; if (on) e.style.transform = `translate(${((at.x + 1) / 2) * w}px, ${((1 - at.y) / 2) * h}px) scale(${Math.max(0.6, Math.min(1, 9 / Math.max(d, 1)))})`; }
    const arrow = now.querySelector<SVGElement>('svg'); const to = svc.target!(); if (arrow && to) { const dx = to.x - f.focus.x, dz = to.z - f.focus.z, dir = v.camera.getWorldDirection(at); arrow.style.transform = `rotate(${Math.atan2(dir.x * dz - dir.z * dx, dir.x * dx + dir.z * dz)}rad)`; }
    if ((wait -= f.dt) > 0) return; wait = 0.25;
    const e = svc.focus(), step = e?.steps.find(x => !x.done) ?? null, far = to ? dist(to, f.focus) : 0, m = far > 95 ? Math.round(far / 10) * 10 : Math.round(far);
    const html = e && book.hidden ? `<b lang="${lang}"${tip(e.title)}>${esc(e.title.text)}</b>${step ? `${own(step.text, 'span', 'to')}${en(step.text, '')}` : ''}${to && far > 4 ? `<span class="way"><svg viewBox="-9 -9 18 18" aria-hidden="true"><path d="M0-8 6 7 0 3.500-6 7z" fill="currentColor"/></svg><span class="m"></span></span>` : ''}` : '';
    if (html !== shown) { shown = html; now.innerHTML = html; now.hidden = !html; if (e && e.id !== title) { title = e.id; now.classList.remove('fresh'); void now.offsetWidth; now.classList.add('fresh'); } } const mm = now.querySelector('.m'); if (mm && mm.textContent !== `${m} m`) mm.textContent = `${m} m`;
    // Lost things.
    const seen = new Set<string>(); for (const i of sim.items.values()) { if (i.at.in !== 'world' || !sim.itemTypes.get(i.type)?.tags.includes('errand')) continue; seen.add(i.id); if (lying.has(i.id)) continue; const o = thing(i.type, v); o.position.set(i.at.pose.x, i.at.pose.y + 0.015, i.at.pose.z); o.rotation.y = i.at.pose.yaw; ground.add(o); lying.set(i.id, o); }
    for (const [id, o] of lying) if (!seen.has(id)) { ground.remove(o); o.traverse(x => (x as Mesh).geometry?.dispose()); lying.delete(id); }
  }, 90);
} };
/** A few small things, big enough to notice on a pavement. */
function thing(type: string, v: ViewContext): Object3D {
  const m = new MeshMaker(), look = v.service('look');
  if (type === 'glove') { m.box(0, 0, 0, 0.13, 0.035, 0.12, 0, 0xc8352b).box(0, 0, 0.09, 0.14, 0.045, 0.06, 0, 0xf3e9d6).box(0.085, 0, -0.01, 0.045, 0.03, 0.09, 0.6, 0xc8352b); for (let i = 0; i < 4; i++) m.box(-0.05 + i * 0.033, 0, -0.095, 0.028, 0.03, i === 0 || i === 3 ? 0.075 : 0.1, 0, 0xc8352b); }
  else if (type === 'wallet') m.box(0, 0, 0, 0.13, 0.028, 0.1, 0, 0x5b3420).box(0, 0.028, 0, 0.128, 0.004, 0.098, 0, 0x7a4a2c).box(0.05, 0.006, 0, 0.035, 0.03, 0.03, 0, 0xd8b45a).box(-0.02, 0.012, -0.052, 0.09, 0.004, 0.02, 0, 0x8fae8b);
  else m.box(0, 0, 0, 0.36, 0.24, 0.28, 0, 0xc39a68).box(0, 0.24, 0, 0.06, 0.003, 0.28, 0, 0xe4d2ae).box(0.1, 0.241, 0.05, 0.11, 0.003, 0.08, 0.05, 0xf8f5ec);
  return m.build(look.material('cloth', { vertex: true })) ?? new Group();
}
export default view;
