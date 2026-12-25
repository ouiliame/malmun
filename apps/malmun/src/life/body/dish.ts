import * as THREE from 'three/webgpu';
import { PLAYER, type ViewContext } from '../../core';

/** What stands in front of you while you eat: a stone bowl of soup, a plate, a cup. It follows what was really ordered or cooked. */
type Kind = 'soup' | 'rice' | 'plate' | 'cup' | 'glass' | 'pastry';
const LOOKS: [RegExp, Kind, number, number?][] = [
  [/coffee|espresso|latte|americano|noisette/, 'cup', 0x4a2f20], [/tea|tisane|chocolate_drink|hot_chocolate|sikhye/, 'cup', 0xa8703a], [/^drink\.(soju|water|beer|wine|red_wine|white_wine|cider|makgeolli|lemonade|juice|soda|cola)|^drink\./, 'glass', 0xe3c77a],
  [/croissant|bread|pastry|baguette|sandwich|brioche|toast|chocolate_pastry/, 'pastry', 0xd89a45], [/pork_soup|seolleongtang|gukbap|tteokguk|kalguksu|leek|knife_noodle/, 'soup', 0xe9dcc0, 0x5f8f4e], [/kimchi|spicy|tteokbokki|mulhoe|jjigae|yukgaejang/, 'soup', 0xc4442a, 0x5f8f4e], [/soup|stew|doenjang|miyeok|bourguignon|broth|noodle/, 'soup', 0xa8743f, 0x4f7f4a],
  [/rice|bibimbap/, 'rice', 0xf6f1e4, 0xd98a2f], [/pasta|tomato|ratatouille|pizza/, 'plate', 0xd65a34, 0x5f8f4e], [/omelette|egg|quiche|gratin|crepe|pancake/, 'plate', 0xe9b84a, 0x7fa25a], [/fish|sardine|mackerel/, 'plate', 0x8fa3ad, 0xe6c34c], [/salad|vegetable/, 'plate', 0x6f9a4c, 0xd65a34], [/gimbap/, 'plate', 0x26352c, 0xf3eee0], [/./, 'plate', 0xa9683c, 0x7fa25a],
];
export function dishes(v: ViewContext): () => void {
  const { sim, scene } = v, look = v.service('look'), ko = sim.plan.lang === 'ko', group = new THREE.Group(), made = new Map<string, THREE.Group>(); group.name = 'dish'; group.visible = false; scene.add(group); let what = '', since = -1;
  sim.bus.on('body.ate', e => { if (e.who === PLAYER) what = e.what; });
  const part = (to: THREE.Group, g: THREE.BufferGeometry, kind: 'paint' | 'food', color: number, y = 0, x = 0, z = 0) => { const m = new THREE.Mesh(g, look.material(kind, { color }) as THREE.Material); m.position.set(x, y, z); m.receiveShadow = m.castShadow = true; to.add(m); return m; };
  const turned = (p: [number, number][], n = 28) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n);
  const build = (concept: string): THREE.Group => {
    const [, kind, main, bits] = LOOKS.find(l => l[0].test(concept))!, g = new THREE.Group(), scatter = (n: number, r: number, y: number, size: number, color: number, flat = 0.5) => { for (let i = 0; i < n; i++) { const a = i * 2.4, d = r * Math.sqrt((i + 0.5) / n), m = part(g, new THREE.DodecahedronGeometry(size, 0), 'food', color, y, Math.cos(a) * d, Math.sin(a) * d); m.scale.y = flat; m.rotation.y = a; } };
    if (kind === 'soup') { const stone = ko ? 0x2d2724 : 0xf1ebdd; part(g, turned([[0, 0.004], [0.06, 0], [0.085, 0.03], [0.094, 0.07], [0.094, 0.078], [0.086, 0.078], [0.08, 0.05]]), 'paint', stone); part(g, new THREE.CylinderGeometry(0.086, 0.082, 0.004, 28), 'food', main, 0.064); if (bits) scatter(9, 0.055, 0.069, 0.009, bits, 0.35); scatter(5, 0.05, 0.068, 0.016, 0xb98a6a, 0.3); if (ko) { const b = part(g, turned([[0, 0.003], [0.03, 0], [0.05, 0.026], [0.056, 0.045], [0.051, 0.045], [0.045, 0.028]]), 'paint', 0xd8dcda, 0, 0.16, 0.02); void b; const r = part(g, new THREE.SphereGeometry(0.048, 16, 8, 0, 6.3, 0, 1.4), 'food', 0xf8f4ea, 0.022, 0.16, 0.02); r.scale.y = 0.62; } }
    else if (kind === 'rice') { part(g, turned([[0, 0.004], [0.05, 0], [0.09, 0.04], [0.1, 0.07], [0.094, 0.07], [0.082, 0.04]]), 'paint', 0xf3efe6); const r = part(g, new THREE.SphereGeometry(0.092, 20, 10, 0, 6.3, 0, 1.4), 'food', main, 0.04); r.scale.y = 0.42; [0xd98a2f, 0x5f8f4e, 0xc4442a, 0x8a5a3a, 0xf2d36a].forEach((c, i) => { const m = part(g, new THREE.SphereGeometry(0.024, 10, 6), 'food', c, 0.076, Math.cos(i * 1.257) * 0.045, Math.sin(i * 1.257) * 0.045); m.scale.y = 0.4; }); }
    else if (kind === 'plate' || kind === 'pastry') { part(g, turned([[0, 0.004], [0.07, 0], [0.085, 0.008], [0.125, 0.018], [0.125, 0.022], [0.085, 0.013], [0, 0.01]], 36), 'paint', 0xfaf8f2); const ring = part(g, new THREE.TorusGeometry(0.114, 0.0022, 4, 40), 'paint', ko ? 0x5f8a7a : 0x2f5a86, 0.0195); ring.rotation.x = Math.PI / 2;
      if (kind === 'pastry') { for (let i = -2; i <= 2; i++) { const m = part(g, new THREE.SphereGeometry(0.022 - Math.abs(i) * 0.004, 10, 8), 'food', i % 2 ? main : 0xc27f35, 0.026, i * 0.024, i * i * 0.0065 - 0.01); m.scale.set(0.85, 0.8, 1.15); m.rotation.y = -i * 0.35; } }
      else { const m = part(g, new THREE.SphereGeometry(0.075, 18, 8, 0, 6.3, 0, 1.5), 'food', main, 0.008); m.scale.y = 0.38; if (bits) scatter(8, 0.055, 0.036, 0.008, bits); } }
    else if (kind === 'cup') { part(g, turned([[0, 0.003], [0.05, 0.003], [0.068, 0.012], [0.066, 0.012], [0.05, 0.007]]), 'paint', 0xf6f3ea); part(g, turned([[0, 0.012], [0.024, 0.01], [0.036, 0.035], [0.038, 0.062], [0.034, 0.062], [0.03, 0.03]]), 'paint', 0xf6f3ea); part(g, new THREE.CylinderGeometry(0.034, 0.033, 0.003, 20), 'food', main, 0.056); const h = part(g, new THREE.TorusGeometry(0.014, 0.004, 6, 14), 'paint', 0xf6f3ea, 0.038, 0.046, 0); h.rotation.x = 0; }
    else { part(g, turned([[0, 0.004], [0.026, 0], [0.032, 0.09], [0.029, 0.09], [0.024, 0.01]]), 'paint', 0xdfe9ea); part(g, new THREE.CylinderGeometry(0.029, 0.026, 0.06, 18), 'food', main, 0.04); }
    return g;
  };
  /** First point ahead of you that lies on a table, a hand's breadth in from its edge. */
  const place = (): boolean => {
    const p = sim.player, at = p.place && sim.place(p.place), b = at && at.building ? sim.plan.buildings.get(at.building) : null, it = at && b ? sim.service('interiors').of(at.id) : null; if (!b || !it) return false; const s = Math.sin(b.yaw), c = Math.cos(b.yaw);
    for (let k = 0.3; k < 1; k += 0.05) { const x = p.pose.x + Math.sin(p.pose.yaw) * k, z = p.pose.z + Math.cos(p.pose.yaw) * k, dx = x - b.x, dz = z - b.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
      for (const f of it.furniture) { if (!f.uses.includes('table') && !f.uses.includes('counter')) continue; const fs = Math.sin(f.yaw), fc = Math.cos(f.yaw), ox = lx - f.x, oz = lz - f.z, u = ox * fc - oz * fs, w = ox * fs + oz * fc; if (Math.abs(u) > f.w / 2 - 0.15 || Math.abs(w) > f.d / 2 - 0.15) continue; group.position.set(x, it.floorY + f.y + f.h + 0.002, z); group.rotation.y = p.pose.yaw + Math.PI; return true; } }
    return false;
  };
  return () => {
    const d = sim.player.doing, on = !!d.furniture && /^(eat|drink)$/.test(d.act) && !!what; if (!on) { group.visible = false; since = -1; return; } if (since === d.since) return; since = d.since; let g = made.get(what); if (!g) made.set(what, (g = build(what))); group.clear(); group.add(g); group.visible = place();
  };
}
