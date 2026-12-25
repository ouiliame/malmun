import * as THREE from 'three/webgpu';
import type { ViewContext } from '../../core';
import { MeshMaker } from '../../engine/mesh';
import { Atlas } from './atlas';
import { blocks128, quarters } from './block';
import { bakedMaterial, Kit } from './kit';
import type { Sign } from './signs';
import './read.css';

/** Hangs every sign, with the board, bracket or post it needs. */
export function boards(v: ViewContext): void {
  const { sim } = v, signs = sim.service('signs').all(), atlas = new Atlas(), body = bakedMaterial(), ko = sim.plan.lang === 'ko', squares = new Map<string, Sign[]>(); atlas.paint(signs.map(s => s.art)); for (const s of signs) { const k = `${Math.floor(s.at.x / 64)},${Math.floor(s.at.z / 64)}`, l = squares.get(k); if (l) l.push(s); else squares.set(k, [s]); }
  blocks128(v, 'signs', 5, c => { const list = quarters(c).flatMap(q => squares.get(`${q.cx},${q.cz}`) ?? []); return list.length ? hang(list) : null; });
  reader(v);
  function* hang(list: Sign[]): Generator<void, THREE.Object3D[]> {
    const m = new MeshMaker(), B = new Kit(); let n = 0;
    for (const s of list) { if (++n % 12 === 0) yield;
      const a = atlas.find(s.art.key), { x, y, z } = s.at, flick = ((x * 13.7 + z * 7.1) % 1 + 1) % 1;
      const face = (yaw: number) => { const cx = (Math.cos(yaw) * s.w) / 2, cz = (-Math.sin(yaw) * s.w) / 2, h = s.h / 2, ox = Math.sin(yaw) * 0.012, oz = Math.cos(yaw) * 0.012, P = (i: number, j: number) => [x + cx * i + ox, y + h * j, z + cz * i + oz]; m.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1), 0xffffff, a.uv, [s.shine, s.off, flick, a.page]); }; face(s.yaw); if (s.both) face(s.yaw + Math.PI);
      const back = (d: number, into: number, grow: number, k: number, dy = 0) => B.box(x - Math.sin(s.yaw) * into, y - s.h / 2 - grow + dy, z - Math.cos(s.yaw) * into, s.w + grow * 2, s.h + grow * 2, d, s.yaw, k, true), ink = new THREE.Color(s.art.back || '#ffffff').multiplyScalar(0.8).getHex();
      if (s.art.kind === 'fascia') { if (ko) back(0.25, 0.128, 0.02, s.art.look === 'box' ? 0xd5d3ca : ink); } else if (s.art.kind === 'landmark') back(0.14, 0.072, 0.04, ink);
      else if (s.art.kind === 'blade' && s.id.endsWith('1') && !s.id.endsWith('-1')) { back(0.18, 0.093, 0.02, 0xd5d3ca); const n = s.yaw - Math.PI / 2; for (const q of [-0.3, 0.3]) B.bar([x - Math.sin(n) * 0.3, y + q * s.h, z - Math.cos(n) * 0.3], [x - Math.sin(n) * 0.6, y + q * s.h, z - Math.cos(n) * 0.6], 0.02, 0x6b7072); }
      else if (s.art.kind === 'hanging' && s.id.endsWith('hang1')) { const n = s.yaw - Math.PI / 2; B.bar([x - Math.sin(n) * 0.62, y + s.h / 2 + 0.06, z - Math.cos(n) * 0.62], [x + Math.sin(n) * 0.36, y + s.h / 2 + 0.06, z + Math.cos(n) * 0.36], 0.016, 0x24312f); if (s.art.look === 'tabac' || s.art.look === 'cross') back(0.07, 0.045, -0.12, 0x24312f); }
      else if (s.art.kind === 'street' && ko) { const n = s.yaw; B.cyl(x + Math.cos(n) * 0.58, y - 2.72, z - Math.sin(n) * 0.58, 0.032, 0.032, 2.95, 6, 0x8a9294); }
      else if (s.art.kind === 'banner') { for (const q of [-1, 1]) { const px = x + Math.cos(s.yaw) * (s.w / 2 + 0.05) * q, pz = z - Math.sin(s.yaw) * (s.w / 2 + 0.05) * q, ex = x + Math.cos(s.yaw) * (s.w / 2 + 2.4) * q, ez = z - Math.sin(s.yaw) * (s.w / 2 + 2.4) * q; B.bar([px, y - 0.45, pz], [px, y + 0.45, pz], 0.014, 0xc7b48c); for (const h of [-0.38, 0.38]) B.bar([px, y + h, pz], [ex, y + h * 1.8 + 0.2, ez], 0.006, 0xe9e5da); } }
    }
    return [m.build(atlas.material, false), B.build(body)].filter(o => !!o);
  }
}

/** Look at a sign and its meaning stands under it, as much as the help setting allows. With hints, hold L. What has been read stays read: a small strip is left under it, so that a street fills up with words as you walk. */
const KEPT = 8;
function reader(v: ViewContext): void {
  const { sim, ui, camera } = v, el = document.createElement('div'), p = new THREE.Vector3(); el.className = 'read'; el.hidden = true; ui.append(el); let now: Sign | null = null, wait = 0, until = 0, since = 0; const known = new Set<Sign>(), strips = Array.from({ length: KEPT }, () => { const e = document.createElement('div'); e.className = 'read kept'; e.hidden = true; ui.append(e); return { e, s: null as Sign | null }; }); v.keys.on('KeyL', () => { until = performance.now() + 5000; });
  v.frame(f => {
    if ((wait -= f.dt) <= 0) {
      wait = 0.15; const help = sim.settings.help, show = help === 'full' || (help === 'hint' && performance.now() < until); let best: Sign | null = null, score = 0.42;
      if (show && !v.keys.held() && !sim.player.place) for (const s of sim.service('signs').near(sim.player.pose, 15)) { if (s.art.kind === 'number' || (/^(menu|poster|glass)$/.test(s.art.kind) && Math.hypot(s.at.x - sim.player.pose.x, s.at.z - sim.player.pose.z) > 4)) continue; const dx = camera.position.x - s.at.x, dz = camera.position.z - s.at.z, facing = Math.sin(s.yaw) * dx + Math.cos(s.yaw) * dz; if (facing < 0.6 && !s.both) continue; p.set(s.at.x, s.at.y, s.at.z).project(camera); if (p.z > 1 || Math.abs(p.x) > 0.8 || Math.abs(p.y) > 0.85) continue; const q = (s.art.kind === 'glass' || s.art.kind === 'poster' ? 0.1 : 0) + Math.hypot(p.x, p.y * 0.55) + Math.hypot(dx, dz) * 0.012 - (s === now ? 0.08 : 0); if (q < score) { score = q; best = s; } }
      if (now && best === now && (since += 0.15) >= 0.45) known.add(now);
      const kept = show && !v.keys.held() && !sim.player.place ? [...known].filter(s => s !== best && s.text.en).map(s => { const dx = camera.position.x - s.at.x, dz = camera.position.z - s.at.z; p.set(s.at.x, s.at.y - s.h / 2, s.at.z).project(camera); return { s, x: ((p.x + 1) / 2) * ui.clientWidth, y: ((1 - p.y) / 2) * ui.clientHeight + 12, d: Math.hypot(dx, dz), ok: (s.both || Math.sin(s.yaw) * dx + Math.cos(s.yaw) * dz > 0.6) && p.z < 1 && Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.9 }; }).filter(q => q.ok && q.d < 45).sort((a, b) => a.d - b.d) : [];
      /* None in front of another, and none in front of the one that is being read. */ const boxes: [number, number, number, number][] = []; if (best) { p.set(best.at.x, best.at.y - best.h / 2, best.at.z).project(camera); boxes.push([((p.x + 1) / 2) * ui.clientWidth, ((1 - p.y) / 2) * ui.clientHeight + 40, 110, 44]); } kept.splice(0, kept.length, ...kept.filter(k => { const w = k.s.text.en.length * 3.4 + 8; if (boxes.length > KEPT || boxes.some(o => Math.abs(o[0] - k.x) < o[2] + w && Math.abs(o[1] - k.y) < o[3] + 11)) return false; boxes.push([k.x, k.y, w, 11]); return true; }).slice(0, KEPT));
       strips.forEach((q, i) => { const k = kept[i]; if ((k?.s ?? null) !== q.s) { q.s = k?.s ?? null; q.e.textContent = q.s?.text.en ?? ''; } q.e.hidden = !k; if (k) q.e.style.opacity = String(Math.min(1, 1.25 - k.d / 45)); });
      if (best !== now) { now = best; since = 0; el.hidden = !now; if (now) { const say = now.text.say ?? sim.lang.tokens(now.text.text).map(t => t.say ?? (/\s/.test(t.text) ? ' ' : '')).join('').replace(/\s+/g, ' ').trim(); el.innerHTML = '<b></b><i></i><span></span>'; const [b, i, e] = el.children as unknown as HTMLElement[]; b.lang = sim.plan.lang; b.textContent = now.text.text; i.textContent = now.art.kind === 'menu' ? '' : say; e.textContent = now.text.en; } }
    }
    for (const { e, s } of strips) if (s) { p.set(s.at.x, s.at.y - s.h / 2, s.at.z).project(camera); if (p.z > 1) e.hidden = true; else e.style.transform = `translate(-50%, 3px) translate(${((p.x + 1) / 2) * ui.clientWidth}px, ${((1 - p.y) / 2) * ui.clientHeight}px)`; }
    if (now) { p.set(now.at.x, now.at.y - now.h / 2, now.at.z).project(camera); if (p.z > 1) { el.hidden = true; now = null; } else el.style.transform = `translate(-50%, 8px) translate(${((p.x + 1) / 2) * ui.clientWidth}px, ${Math.min(((1 - p.y) / 2) * ui.clientHeight, ui.clientHeight * 0.83 - 74 - el.offsetHeight)}px)`; }
  }, 96);
}
