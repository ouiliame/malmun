import { Group, type Mesh } from 'three/webgpu';
import { PLAYER, toLocal, toSegment, type LocalText, type Vec3, type View } from '../../core';
import { MeshMaker } from '../../engine/mesh';
import { SPOTS } from './lore';
import { drawMap, drawWay, offSheet, SHEET, type Pin } from './map';
import './index';
import './view.css';
/** The paper map (M), signs that can be read, and the lamps and flags of a festival. */
const view: View = { id: 'gazetteer', setup(v) {
  const { sim } = v, lore = sim.service('lore'), town = lore.id, ko = sim.plan.lang === 'ko', lang = sim.plan.lang, en = (t: LocalText) => (sim.settings.help === 'full' ? `<small lang="en">${t.en}</small>` : '');

  // ---------- Map ----------
  const full = () => sim.settings.help === 'full', duo = (text: string, english: string) => `${text}${full() ? ` <small lang="en">${english}</small>` : ''}`;
  const SHOPS: { id: string; text: string; en: string; kinds: string[] }[] = [{ id: 'eat', text: ko ? '먹을 곳' : 'manger', en: 'Food', kinds: ['restaurant', 'cafe', 'bar', 'bakery'] }, { id: 'buy', text: ko ? '장보기' : 'courses', en: 'Groceries', kinds: ['grocer', 'convenience', 'market', 'bakery'] }, { id: 'heal', text: ko ? '약국·병원' : 'santé', en: 'Medicine', kinds: ['pharmacy', 'clinic', 'hospital'] }, { id: 'room', text: ko ? '방 구하기' : 'logement', en: 'Housing agents', kinds: ['agency', 'hotel'] }];
  const el = document.createElement('div'); el.className = 'paper'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Map'); el.innerHTML = `<div class="sheet"><canvas></canvas><canvas></canvas><div class="way" aria-live="polite"></div><div class="tip" role="tooltip"></div></div><button class="shutmap" lang="${lang}"></button><div class="finds" role="group" aria-label="Show on the map"></div>`; v.ui.append(el);
  const [base, over] = el.querySelectorAll('canvas'), note = el.querySelector<HTMLElement>('.way')!, tip = el.querySelector<HTMLElement>('.tip')!, finds = el.querySelector<HTMLElement>('.finds')!, fold = el.querySelector<HTMLElement>('.shutmap')!, scale = Math.min(2, Math.max(1.4, devicePixelRatio)); let drawn = '', on = false, to: Vec3 | null = null, way: Vec3[] | null = null, wait = 0, shown = '';
  const at = (id: `pl:${string}`) => { const p = sim.place(id), b = p.building ? sim.plan.buildings.get(p.building)! : null; return b ? { x: b.x, y: 0, z: b.z } : { x: (p.area.x0 + p.area.x1) / 2, y: 0, z: (p.area.z0 + p.area.z1) / 2 }; }, gloss = (en: string) => (full() ? { en } : {});
  const pins = (): Pin[] => {
    const home = sim.households.get(sim.player.household!)?.home, job = sim.player.job?.place, goal = sim.service('errands').focus(), step = goal?.steps.find(s => !s.done), l: Pin[] = [], known = new Set(lore.known()); if (home) l.push({ kind: 'home', at: at(home), text: ko ? '우리 집' : 'chez moi', ...gloss('home') }); if (job) l.push({ kind: 'work', at: at(job), text: ko ? '일하는 곳' : 'travail', ...gloss('work') }); if (step?.place && step.place !== home && sim.plan.places.has(step.place)) l.push({ kind: 'goal', at: at(step.place), text: step.text.text, ...gloss(step.text.en) });
    const kinds = SHOPS.find(s => s.id === shown)?.kinds; for (const p of sim.plan.places.values()) { if (!p.building || p.id === job || !p.name.text || ['home', 'stairwell'].includes(p.kind)) continue; const been = known.has(p.id); if (kinds ? kinds.includes(p.kind) : been && p.sells.length > 0) l.push({ kind: 'shop', been, at: at(p.id), text: p.name.text, ...gloss(p.name.en) }); } return l;
  };
  const again = () => drawWay(over, town, scale, sim.player.pose, way, pins());
  /** What stands at a point of the sheet. */
  const what = (x: number, z: number): { text: LocalText; id: `pl:${string}` | null } | null => {
    const m = sim.plan.brief.transit.stations.find(s => Math.hypot(s.at.x - x, s.at.z - z) < 11); if (m) return { text: { text: ko ? `${m.name.text} 지하철역` : `métro ${m.name.text}`, en: `${m.name.en} metro` }, id: null };
    for (const b of sim.plan.buildings.values()) { const l = toLocal(b, x, z); if (Math.abs(l.x) > b.w / 2 + 2 || Math.abs(l.z) > b.d / 2 + 2) continue; const p = sim.place(b.places[0]), home = p.kind === 'home' || !p.name.text, name = home ? lore.address(p.id) : p.name; return { text: home ? { text: name.text, en: `${name.en}, homes` } : name, id: p.id }; }
    for (const p of sim.plan.places.values()) if (!p.building && p.kind !== 'metro' && x > p.area.x0 && x < p.area.x1 && z > p.area.z0 && z < p.area.z1) return { text: p.name, id: p.id }; let best = 9, name: LocalText | null = null; for (const e of sim.plan.edges) { const s = toSegment({ x, z }, sim.plan.nodes[e.a], sim.plan.nodes[e.b]); if (s.d < best) { best = s.d; name = lore.street(e.street); } } return name ? { text: name, id: null } : null;
  };
  const measure = () => { if (!to) { way = null; note.textContent = ''; return; } const found = sim.service('streets').route(sim.plan, sim.player.pose, to, 'foot'); way = found?.points ?? null; if (!found) { note.textContent = ''; return; } const w = what(to.x, to.z), m = Math.max(10, Math.round(found.length / 10) * 10), when = sim.now + sim.service('move').travel(sim.player.pose, to, 'foot'), c = sim.lang.clock(when), h = new Date((((when % 86400) + 86400) % 86400) * 1000).toISOString().slice(11, 16); note.lang = lang; note.innerHTML = `${w ? `<b>${w.text.text}</b>` : ''}${ko ? `${m} m, 걸어서 ${c}에 도착` : `${m} m, à pied vers ${c}`}${en({ text: '', en: `${w ? `${w.text.en}: ` : ''}${m} m on foot, there by ${h}` })}`; };
  const shut = () => { if (!on) return; on = false; el.classList.remove('on'); v.keys.release('map'); };
  const bar = () => { fold.innerHTML = duo(ko ? '접기' : 'Replier', 'Fold'); finds.innerHTML = SHOPS.map(s => `<button data-find="${s.id}" aria-pressed="${s.id === shown}" lang="${lang}">${duo(s.text, s.en)}</button>`).join(''); };
  const show = async () => { if (v.keys.held()) return; on = true; v.keys.hold('map'); el.classList.add('on'); bar(); const key = `${full()}`; if (drawn !== key) { drawn = key; await Promise.all([document.fonts.load(`20px "Hand ${lang}"`, sim.plan.brief.name.text), document.fonts.load('20px "Hand fr"', 'Map')]).catch(() => null); drawMap(base, sim.plan, town, scale, lore.street, full()); } measure(); again(); };
  v.keys.on('KeyM', () => void show()); v.keys.on('KeyM', shut, 'map'); v.keys.on('Escape', shut, 'map'); el.addEventListener('click', e => { const t = e.target as HTMLElement, f = t.closest<HTMLElement>('[data-find]'); if (f) { shown = shown === f.dataset.find ? '' : f.dataset.find!; bar(); again(); } else if (t === el || t.closest('.shutmap')) shut(); });
  const spot = (e: MouseEvent) => { const r = over.getBoundingClientRect(); return offSheet(((e.clientX - r.left) / r.width) * SHEET.w, ((e.clientY - r.top) / r.height) * SHEET.h); };
  over.addEventListener('click', e => { const p = spot(e), w = what(p.x, p.z), a = w?.id ? at(w.id) : p; to = { x: a.x, z: a.z, y: sim.plan.heightAt(a.x, a.z) }; if (w?.id && sim.place(w.id).doors[0]) { const d = sim.plan.doors.get(sim.place(w.id).doors[0])!.at; to = { x: d.x + Math.sin(d.yaw), z: d.z + Math.cos(d.yaw), y: d.y }; } measure(); again(); });
  // A name on hover, with its English unless help is off
  over.addEventListener('pointermove', e => { const p = spot(e), w = what(p.x, p.z); if (!w || e.pointerType === 'touch') { tip.classList.remove('on'); return; } const r = over.getBoundingClientRect(), h = w.id && sim.place(w.id).hours ? lore.hoursText(w.id) : null; tip.innerHTML = `<b lang="${lang}">${w.text.text}</b>${sim.settings.help !== 'none' && w.text.en !== w.text.text ? `<small lang="en">${w.text.en}</small>` : ''}${h?.text ? `<small lang="${lang}">${h.text}</small>` : ''}`; tip.style.left = `${((e.clientX - r.left) / r.width) * 100}%`; tip.style.top = `${((e.clientY - r.top) / r.height) * 100}%`; tip.classList.toggle('left', e.clientX - r.left > r.width * 0.7); tip.classList.add('on'); }); over.addEventListener('pointerleave', () => tip.classList.remove('on'));
  v.frame(f => { if (on && (wait -= f.dt) < 0) { wait = 0.5; again(); } });

  // ---------- Signs ----------
  const plaque = document.createElement('div'); plaque.className = 'plaque'; plaque.dataset.lang = lang; plaque.setAttribute('role', 'status'); v.ui.append(plaque); let read: Vec3 | null = null; const away = () => { read = null; plaque.classList.remove('on'); }; plaque.addEventListener('click', away);
  sim.bus.on('town.read', d => { const n = sim.place(d.place).name; plaque.innerHTML = `<b lang="${lang}">${n.text}</b><p lang="${lang}">${d.text.text}</p>${en(d.text)}`; plaque.classList.add('on'); read = { ...sim.player.pose }; });
  v.frame(() => { if (read && Math.hypot(sim.person(PLAYER).pose.x - read.x, sim.person(PLAYER).pose.z - read.z) > 2.5) away(); });
  const look = v.service('look'), post = (id: string) => { const a = sim.place(`pl:${id}`).area, x = a.x0 + 0.6, z = a.z1 - 0.4; return { x, z, y: sim.plan.heightAt(x, z) }; };
  v.chunks({ id: 'plaques', reach: 2, build(c) {
    const here = SPOTS[town].filter(s => { if (!s.sign) return false; const p = post(s.id); return p.x >= c.x0 && p.x < c.x0 + c.size && p.z >= c.z0 && p.z < c.z0 + c.size; }); if (!here.length) return null; const m = new MeshMaker();
    for (const s of here) { const p = post(s.id); if (ko) { m.box(p.x, p.y, p.z, 0.9, 0.18, 0.5, 0, 0x8b867b); m.box(p.x, p.y + 0.18, p.z, 0.66, 1.05, 0.2, 0, 0xa8a295); m.box(p.x, p.y + 0.42, p.z + 0.1, 0.5, 0.62, 0.02, 0, 0x5b574e); } else { m.box(p.x, p.y, p.z, 0.07, 1.25, 0.07, 0, 0x2b3a35); m.box(p.x, p.y + 0.95, p.z + 0.05, 0.78, 0.52, 0.03, 0, 0xf5f1e4); m.box(p.x, p.y + 0.985, p.z + 0.07, 0.7, 0.45, 0.02, 0, 0x1d4e79); } }
    return m.build(look.material('paint', { vertex: true }));
  } });

  // ---------- Festivals ----------
  const fair = new Map<string, Group>();
  const dress = (id: string, at: string | null) => {
    if (!at || fair.has(id)) return; const f = lore.today().festivals.find(f => f.id === id), a = sim.plan.places.get(`pl:${at}`)?.area; if (!f || !a) return; const g = new Group(), solid = new MeshMaker(), light = new MeshMaker(), cx = (a.x0 + a.x1) / 2, cz = (a.z0 + a.z1) / 2, rx = Math.max(4, (a.x1 - a.x0) / 2 - 0.5), rz = Math.max(4, (a.z1 - a.z0) / 2 - 0.5), n = 8, y = sim.plan.heightAt(cx, cz), top = y + 4.1;
    const COLORS = f.decor === 'flags' ? (ko ? [0xc8402f, 0x2b5f8f, 0xe7b53c, 0xf1eee4, 0x2c7a58] : [0x2b4f8f, 0xf5f1e8, 0xc8402f]) : [0xe0532f, 0xf0b63c, 0x3f9c8f, 0xf3ead4, 0xd2698a], P = (i: number) => ({ x: cx + Math.cos((i / n) * 6.2832) * rx, z: cz + Math.sin((i / n) * 6.2832) * rz });
    for (let i = 0; i < n; i++) { const p = P(i), q = P(i + 1), gy = sim.plan.heightAt(p.x, p.z), len = Math.hypot(q.x - p.x, q.z - p.z), turn = Math.atan2(q.x - p.x, q.z - p.z); solid.box(p.x, gy, p.z, 0.09, top - gy + 0.2, 0.09, 0, 0x5a4636); const k = Math.max(3, Math.round(len / 0.75)); for (let j = 1; j < k; j++) { const t = j / k, x = p.x + (q.x - p.x) * t, z = p.z + (q.z - p.z) * t, h = top - Math.sin(t * Math.PI) * 0.55, col = COLORS[(i * 3 + j) % COLORS.length]; if (f.decor === 'lanterns') { if (j % 2) light.box(x, h - 0.42, z, 0.3, 0.38, 0.3, turn, col); } else if (f.decor === 'garlands') light.box(x, h - 0.09, z, 0.09, 0.09, 0.09, turn, 0xffd98a); else solid.box(x, h - 0.34, z, 0.02, 0.34, 0.3, turn, col); } }
    for (let i = 0; i < Math.min(3, f.sells.length); i++) { const x = cx + (i - (Math.min(3, f.sells.length) - 1) / 2) * 3.2, z = cz - rz * 0.4, gy = sim.plan.heightAt(x, z); solid.box(x, gy, z, 2.2, 0.86, 0.8, 0, 0x8a6442); solid.box(x, gy + 2.15, z, 2.6, 0.07, 1.5, 0, COLORS[i % COLORS.length]); for (const s of [-1.15, 1.15]) solid.box(x + s, gy, z - 0.6, 0.06, 2.15, 0.06, 0, 0x5a4636); }
    for (const m of [solid.build(look.material('paint', { vertex: true })), light.build(look.material('lamp', { color: f.decor === 'lanterns' ? 0xf2803f : 0xffd98a }), false)]) if (m) g.add(m); v.scene.add(g); fair.set(id, g);
  };
  const strip = (id: string) => { const g = fair.get(id); if (!g) return; v.scene.remove(g); g.traverse(o => (o as Mesh).geometry?.dispose()); fair.delete(id); };
  sim.bus.on('festival.began', d => dress(d.id, d.at)); sim.bus.on('festival.ended', d => strip(d.id)); for (const f of lore.today().festivals) { const h = (sim.now % 86400) / 3600; if (h >= f.hours[0] && h < f.hours[1]) dress(f.id, f.at ?? null); }
} };
export default view;
