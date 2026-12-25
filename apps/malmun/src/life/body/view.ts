import * as THREE from 'three/webgpu';
import { clamp, dist, PLAYER, type GameTime, type LocalText, type View } from '../../core';
import './body.css';
import { dishes } from './dish';
import { Night, span } from './night';

/** How a body feels from inside: the edges of sight, heavy eyelids, breath in cold air, the night going by, and what you would say about it. */
const view: View = { id: 'body', setup(v) {
  const { sim, ui } = v, health = sim.service('health'), lang = sim.plan.lang, ko = lang === 'ko', add = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, to: HTMLElement = ui) => { const e = document.createElement(tag); e.className = cls; to.append(e); return e; };
  const served = dishes(v); v.frame(() => served(), 60);
  const root = add('div', 'body-root'), cold = add('div', 'body-edge cold', root), fever = add('div', 'body-edge fever', root), faint = add('div', 'body-edge faint', root); add('div', 'body-lid up', root); add('div', 'body-lid down', root);
  const dip = add('div', 'body-dip'), night = add('div', 'body-night'), canvas = add('canvas', '', night), clock = add('time', '', night), words = add('p', '', night), drawn = new Night(sim, canvas), calm = () => sim.settings.motion === 'less' || matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- the state of things, in words you can use ----------
  const says = add('ul', 'body-says'), ask = add('button', 'body-ask'); ask.setAttribute('aria-label', ko ? '몸 상태 (H)' : 'Comment je me sens (H)'); ask.setAttribute('aria-expanded', 'false'); let open = false, until = 0;
  const safe = (t: string) => t.replace(/[&<>]/g, c => `&#${c.charCodeAt(0)};`), english = () => sim.settings.help === 'full';
  const fill = () => { says.innerHTML = health.feelings(PLAYER).slice(0, 4).map(f => `<li><b lang="${lang}">${safe(f.aloud.text)}</b>${english() ? `<span>${safe(f.aloud.en)}</span><span>${safe(f.why)}</span>` : ''}</li>`).join(''); };
  const toggle = (on = !open) => { open = on; if (on) { fill(); until = performance.now() + 9000; } says.classList.toggle('on', on); ask.setAttribute('aria-expanded', `${on}`); }; ask.onclick = () => toggle(); v.keys.on('KeyH', () => toggle()); v.keys.on('Escape', () => open && toggle(false));

  // ---------- until when? ----------
  /** Lying down and waiting both ask the same question. The answer is an hour, said the way the city says it. */
  const menu = add('div', 'body-until'); menu.hidden = true; menu.setAttribute('role', 'dialog'); health.asks = true; let back: HTMLElement | null = null;
  const dismiss = () => { if (menu.hidden) return; menu.hidden = true; v.keys.release('until'); back?.focus(); back = null; };
  const choose = (d: { kind: 'sleep' | 'wait'; place: `pl:${string}` | null; furniture?: string }) => {
    const l = health.until(d.kind, d.place, d.furniture); if (!l.length) return; toggle(false); back = document.activeElement as HTMLElement | null; const bed = d.kind === 'sleep', title = bed ? (ko ? '몇 시까지 잘까?' : 'Dormir jusqu’à quand ?') : ko ? '언제까지 있을까?' : 'Attendre jusqu’à quand ?', shown = sim.settings.help === 'full';
    menu.setAttribute('aria-label', bed ? 'Sleep until when?' : 'Wait until when?'); menu.innerHTML = `<h2 lang="${lang}">${title}${shown ? `<small>${bed ? 'Sleep until when?' : 'Wait until when?'}</small>` : ''}</h2>${l.map((o, i) => `<button type="button" data-i="${i}"><span lang="${lang}">${safe(o.label.text)}</span>${shown ? `<small>${safe(o.label.en)}</small>` : ''}</button>`).join('')}<button type="button" class="no"><span lang="${lang}">${ko ? '그만두기' : 'Laisser'}</span>${shown ? '<small>Never mind</small>' : ''}</button>`;
    menu.hidden = false; v.keys.hold('until'); menu.querySelector('button')?.focus();
    menu.onclick = e => { const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) return; const o = l[+(b.dataset.i ?? -1)]; dismiss(); if (!o) return; const r = sim.act(PLAYER, bed ? { do: 'use', place: d.place!, furniture: d.furniture ?? '', use: 'sleep', until: o.at } : { do: 'wait', until: o.at }); if (!r.ok && r.note) sim.bus.emit('notice', { text: r.note, tone: 'bad' }); };
  };
  menu.addEventListener('keydown', e => { const all = [...menu.querySelectorAll('button')], i = all.indexOf(document.activeElement as HTMLButtonElement), to = e.key === 'ArrowDown' ? i + 1 : e.key === 'ArrowUp' ? i - 1 : -1; if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return; e.preventDefault(); all[(to + all.length) % all.length]?.focus(); });
  sim.bus.on('body.choose', choose); v.keys.on('Escape', dismiss, 'until'); v.keys.on('KeyT', () => void sim.act(PLAYER, { do: 'gesture', what: 'pass_time' })); v.keys.on('KeyT', dismiss, 'until');

  // ---------- breath in cold air ----------
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; const g = dot.getContext('2d')!, soft = g.createRadialGradient(32, 32, 4, 32, 32, 31); soft.addColorStop(0, '#ffffffd0'); soft.addColorStop(0.55, '#ffffff60'); soft.addColorStop(1, '#ffffff00'); g.fillStyle = soft; g.fillRect(0, 0, 64, 64); const map = new THREE.CanvasTexture(dot);
  const puffs = Array.from({ length: 14 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, opacity: 0, color: 0xf2f5f4 })); s.visible = false; v.scene.add(s); return { s, age: 9, dx: 0, dz: 0 }; }); let breathe = 0, nextPuff = 0, close: { x: number; y: number; z: number; yaw: number }[] = [];
  const breath = (dt: number, focus: { x: number; z: number }) => {
    const a = health.air(), chilly = a.temp < 7 && !sim.skipping; if ((breathe -= dt) <= 0) { breathe = 3.1; close = chilly ? [...sim.people.values()].filter(p => !p.place && p.died === undefined && dist(p.pose, focus) < 14).sort((p, q) => dist(p.pose, focus) - dist(q.pose, focus)).slice(0, 7).map(p => p.pose) : []; }
    if (close.length && (nextPuff -= dt) <= 0) { nextPuff = 3.1 / close.length; const q = close.shift()!; close.push(q); const f = puffs.find(x => x.age > 1.7); if (f) { f.age = 0; f.dx = Math.sin(q.yaw); f.dz = Math.cos(q.yaw); f.s.position.set(q.x + f.dx * 0.2, q.y + 1.5, q.z + f.dz * 0.2); f.s.visible = true; } }
    for (const f of puffs) { if (!f.s.visible) continue; f.age += dt; const u = f.age / 1.7; if (u >= 1) { f.s.visible = false; continue; } const e = 1 - (1 - u) ** 2; f.s.position.x += f.dx * dt * 0.3 * (1 - u); f.s.position.z += f.dz * dt * 0.3 * (1 - u); f.s.position.y += dt * 0.1; f.s.scale.setScalar(0.07 + e * 0.32); (f.s.material as THREE.SpriteMaterial).opacity = 0.34 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.06)) * clamp((9 - a.temp) / 7); }
  };

  // ---------- the night ----------
  let show: { from: GameTime; to: GameTime; ward: boolean; t: number; len: number; font: string } | null = null, dipTo = false, slept: GameTime | null = null;
  const CALL: LocalText = ko ? { text: '119입니다. 환자분, 제 말 들리세요?', en: 'Ambulance service. Can you hear me?' } : { text: 'C’est le SAMU. Vous m’entendez ?', en: 'Ambulance service. Can you hear me?' };
  const dream = (): { text: string; en: string }[] => { const w = sim.service('words'), out: { text: string; en: string }[] = [], seen = new Set<string>(); for (const l of w.due(24)) { if (l.length > 14 || seen.has(l)) continue; const en = sim.lang.tokens(l).find(t => t.en)?.en ?? ''; seen.add(l); out.push({ text: l, en: en.split(/[;,(]/)[0].trim().slice(0, 22) }); if (out.length > 8) break; } return out; };
  const end = () => { if (!show) return; show = null; night.classList.remove('on'); v.keys.release('sleep'); }; night.onclick = () => { if (show && !sim.skipping) end(); }; for (const k of ['Escape', 'Space', 'Enter', 'KeyE']) v.keys.on(k, () => { if (show && !sim.skipping) end(); }, 'sleep');
  let blink = 0, lids = false, look = 0, roll = 0;
  v.frame(f => {
    const s = health.sleeping(), p = sim.player, n = p.needs;
    if (s && !show && slept !== s.from) { slept = s.from; toggle(false); const rough = s.until - s.from; show = { from: s.from, to: s.until, ward: s.ward, t: 0, len: s.ward ? 5 : span(s.from, s.from + rough), font: getComputedStyle(document.body).fontFamily }; drawn.begin(s.ward ? [] : dream(), Math.floor(s.from)); words.innerHTML = s.ward ? `<span lang="${lang}">${CALL.text}</span>${english() ? `<small>${CALL.en}</small>` : ''}` : ''; canvas.style.visibility = s.ward ? 'hidden' : ''; clock.style.color = ''; night.classList.add('on'); v.keys.hold('sleep'); }
    if (show) { show.t += f.dt; if (!s) show.to = Math.min(show.to, Math.max(sim.now, show.from + 60)); const u = clamp(show.t / show.len), e = u * u * (3 - 2 * u), at = Math.min(show.from + (show.to - show.from) * e, Math.max(show.from, s ? sim.now : show.to)); clock.textContent = sim.lang.clock(at); if (!show.ward) clock.style.color = drawn.draw(at, e, english(), show.font); if (u >= 1 && !sim.skipping) end(); return; }
    const own = sim.skipping && ['wash', 'toilet', 'cook', 'watch', 'play', 'pray'].includes(p.doing.act); if (own !== dipTo) { dipTo = own; dip.classList.toggle('on', own); }
    if ((look -= f.dt) <= 0) {
      look = 0.4; const b = health.state(PLAYER), ill = health.severity(PLAYER), hot = b.ills.some(i => i.what === 'body.flu' || i.what === 'body.heatstroke') ? ill : 0; cold.style.opacity = `${clamp((0.42 - n.warmth) * 1.4, 0, 0.42)}`; fever.style.opacity = `${clamp(Math.max(hot * 0.42, b.heat > 0.6 ? (b.heat - 0.6) * 0.8 : 0))}`; faint.style.opacity = `${clamp((b.strain - 0.45) * 1.7, 0, 0.92)}`;
      if (open) { if (performance.now() > until) toggle(false); else fill(); }
    }
    // Eyes that will not stay open.
    if (n.rested < 0.1 && !v.keys.held() && !calm()) { blink -= f.dt; if (blink <= 0) { lids = !lids; root.classList.toggle('shut', lids); blink = lids ? 0.16 + (0.1 - n.rested) * 3.5 : 7 + n.rested * 90; } } else if (lids) { lids = false; root.classList.remove('shut'); }
    const b = health.state(PLAYER), want = calm() ? 0 : Math.sin(f.time * 0.8) * clamp(b.drunk * 0.075 + Math.max(0, b.strain - 0.5) * 0.09, 0, 0.08); roll += (want - roll) * (1 - Math.exp(-f.dt * 3)); if (Math.abs(roll) > 0.0004) v.camera.rotateZ(roll);
    breath(f.dt, f.focus);
  }, 60);
} };
export default view;
