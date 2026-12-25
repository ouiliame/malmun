import './extend';
import { defineModule, dateOf, dist, nextAt, PLAYER, toLocal, toWorld, type Building, type BuildingId, type Furniture, type Interior, type LocalText, type Offer, type PersonId, type Place, type PlaceId, type Pose, type Vec3 } from '../../core';
import { KINDS } from './catalog';
import type { Draft } from './draft';
import { makeInterior, solidsOf } from './make';

const CELL = 24, WORLD_Y = 0.6, SEATED = new Set(['sit', 'sleep', 'work', 'eat', 'drink', 'watch', 'study', 'read', 'pray', 'wash', 'toilet', 'rest', 'faint', 'play']);
/** Rooms behind every door: made when first asked for, the same every time, solid while the player is close. */
export default defineModule({ id: 'interiors', setup(reg) {
  const { sim } = reg, made = new Map<PlaceId, { interior: Interior; draft: Draft | null } | null>(), grid = new Map<string, Building[]>(), awake = new Set<PlaceId>(); let sorted = false;
  const get = (id: PlaceId) => { let m = made.get(id); if (m === undefined) made.set(id, (m = makeInterior(sim.plan, sim.place(id)))); return m; };
  const near = (x: number, z: number): Building[] => { if (!sorted) { sorted = true; for (const b of sim.plan.buildings.values()) { const r = Math.hypot(b.w, b.d) / 2; for (let i = Math.floor((b.x - r) / CELL); i <= Math.floor((b.x + r) / CELL); i++) for (let j = Math.floor((b.z - r) / CELL); j <= Math.floor((b.z + r) / CELL); j++) { const k = `${i},${j}`; const l = grid.get(k); if (l) l.push(b); else grid.set(k, [b]); } } } return grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []; };
  const house = (p: Place) => sim.plan.buildings.get(p.building!)!;
  const out = (p: Place, it: Interior, s: { x: number; z: number; yaw: number }): Pose => { const b = house(p), q = toWorld(b, s.x, s.z); return { x: q.x, z: q.z, y: it.floorY, yaw: b.yaw + s.yaw }; };

  reg.concepts(Object.values(KINDS).map(k => ({ id: k.concept, en: k.en, isA: 'item.furniture' })));
  reg.service('interiors', {
    of: id => get(id)?.interior ?? null,
    name(kind) { const k = KINDS[kind]; return { text: sim.plan.lang === 'ko' ? k.ko : k.fr, en: k.en }; },
    spot(id, use, who) {
      const it = get(id)?.interior; if (!it) return null; const p = sim.place(id), all: { f: Furniture; s: { x: number; z: number; yaw: number } }[] = [];
      for (const f of it.furniture) if (f.uses.includes(use) && f.spot) { if (use === 'work' && f.behind) all.push({ f, s: f.behind }); else if (f.seats && (use === 'sit' || use === 'sleep' || use === 'pray')) for (const s of f.seats) all.push({ f, s }); else all.push({ f, s: f.spot }); }
      if (!all.length) return null; let from = 0; if (who) for (let i = 0; i < who.length; i++) from = (from * 31 + who.charCodeAt(i)) >>> 0; const role = use === 'work' && who ? sim.people.get(who)?.job?.role ?? '' : '', hot = /cook|baker/.test(role); if (use === 'counter' || use === 'till' || use === 'work') from = 0; if (use === 'work') { const v = (f: Furniture) => (hot ? (f.uses.includes('cook') ? 3 : /prep|oven/.test(f.kind) ? 2 : f.behind ? 0 : 1) : f.behind ? 2 : f.uses.includes('cook') || f.kind === 'prep' ? 0 : 1); all.sort((a, b) => v(b.f) - v(a.f)); } // Somebody at the counter before anybody in the kitchen.
      if (use === 'sit' && who === PLAYER && sim.player.place === id) { const me = toLocal(house(p), sim.player.pose.x, sim.player.pose.z), far = (s: { x: number; z: number }) => Math.hypot(s.x - me.x, s.z - me.z); all.sort((a, b) => far(a.s) - far(b.s)); from = 0; } // you take the nearest chair
      // Someone already using a spot keeps it; the next person gets the next free one.
      const others = [...sim.people.values()].filter(q => q.place === id && q.id !== who && q.doing.furniture); let pick = all[from % all.length];
      for (let i = 0; i < all.length; i++) { const c = all[(from + i) % all.length], at = out(p, it, c.s); if (!others.some(q => q.doing.furniture === c.f.id && dist(q.pose, at) < 0.45)) { pick = c; break; } }
      return { furniture: pick.f.id, pose: out(p, it, pick.s) };
    },
    sees(id, a, b) { const m = get(id); if (!m) return true; const h = house(sim.place(id)); return open(m.interior, toLocal(h, a.x, a.z), toLocal(h, b.x, b.z)); },
    at(q) {
      for (const b of near(q.x, q.z)) { const l = toLocal(b, q.x, q.z); if (Math.abs(l.x) > b.w / 2 || Math.abs(l.z) > b.d / 2) continue; for (const id of b.places) { const p = sim.place(id), a = p.area; if (l.x < a.x0 || l.x > a.x1 || l.z < a.z0 || l.z > a.z1) continue; const y = b.baseY + p.floor * b.floorH; if (p.kind === 'stairwell' ? q.y > b.baseY - WORLD_Y && q.y < b.baseY + b.floors * b.floorH : q.y > y - WORLD_Y && q.y < y + b.floorH - WORLD_Y) return id; } }
      return null;
    },
    path(id, from, to) { const m = get(id); if (!m?.draft) return null; const b = house(sim.place(id)), l = m.draft.path(toLocal(b, from.x, from.z), toLocal(b, to.x, to.z)); return l && l.map(q => ({ ...toWorld(b, q.x, q.z), y: m.interior.floorY })); },
  });

  /** Whether nothing but open doorways lies between two points of one place (local frame). */
  const open = (it: Interior, a: { x: number; z: number }, b: { x: number; z: number }): boolean => { for (const w of it.walls) { const l = Math.hypot(w.x1 - w.x0, w.z1 - w.z0), ux = (w.x1 - w.x0) / l, uz = (w.z1 - w.z0) / l, rx = b.x - a.x, rz = b.z - a.z, k = rx * uz - rz * ux; if (Math.abs(k) < 1e-9) continue; const t = ((w.x0 - a.x) * uz - (w.z0 - a.z) * ux) / k, u = ((w.x0 - a.x) * rz - (w.z0 - a.z) * rx) / k; if (t <= 0 || t >= 1 || u < 0 || u > l) continue; if (!w.openings.some(o => Math.abs(o.at - u) < o.w / 2)) return false; } return true; };
  /** Clear floor beside a bed or a chair, on this side of every wall. */
  const beside = (id: PlaceId, at: { x: number; z: number }): { x: number; z: number } | null => { const m = get(id); if (!m?.draft) return null; return m.draft.standing(at.x, at.z, q => open(m.interior, at, q)); };
  /** Someone who gets up from solid furniture stands beside it before taking a step, so the floor never pushes them through a wall. */
  const rise = () => {
    const p = sim.player; if (!p.place || SEATED.has(p.doing.act) || sim.service('move').vehicleOf(PLAYER)) return; const it = get(p.place)?.interior; if (!it || !it.box) return; const b = house(sim.place(p.place)), l = toLocal(b, p.pose.x, p.pose.z); if (Math.abs(p.pose.y - it.floorY) > 1) return;
    for (const f of it.furniture) { if (!f.solid || f.y > 0.5 || Math.abs(f.x - l.x) > 3 || Math.abs(f.z - l.z) > 3) continue; const c = Math.cos(f.yaw), s = Math.sin(f.yaw), dx = l.x - f.x, dz = l.z - f.z; if (Math.abs(dx * c - dz * s) > f.w / 2 + 0.12 || Math.abs(dx * s + dz * c) > f.d / 2 + 0.12) continue; const q = beside(p.place, l); if (q) { const w = toWorld(b, q.x, q.z); p.pose.x = w.x; p.pose.z = w.z; p.pose.y = it.floorY; } return; }
  };
  /** Solid insides exist around the player only. Which ones follows from where the player is, so a loaded game agrees. */
  const settle = () => {
    const at = sim.player.pose, g = sim.service('ground'), want = new Set<PlaceId>(), seen = new Set<BuildingId>();
    for (const [i, j] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const b of near(at.x + i * 14, at.z + j * 14)) { if (seen.has(b.id)) continue; seen.add(b.id); const l = toLocal(b, at.x, at.z); if (Math.abs(l.x) > b.w / 2 + 9 || Math.abs(l.z) > b.d / 2 + 9) continue; const f = Math.round((at.y - b.baseY) / b.floorH); for (const id of b.places) { const p = sim.place(id); if (p.kind === 'stairwell' || Math.abs(p.floor - f) <= 1) want.add(id); } }
    for (const id of awake) if (!want.has(id)) { g.clear(`in:${id}`); awake.delete(id); } for (const id of want) if (!awake.has(id)) { const m = get(id); if (m) g.set(`in:${id}`, solidsOf(sim.plan, sim.place(id), m.interior)); awake.add(id); }
  };
  reg.system({ id: 'interiors', order: 20, init: settle, load: settle, save: () => null, step(s) { if (s.tick % 6 === 0) settle(); rise(); } });

  /** Within arm's length and not on the far side of a wall. */
  const reach = (p: Place, it: Interior, f: Furniture, from: Vec3): boolean => { const a = toLocal(house(p), from.x, from.z); return [f.spot, ...(f.seats ?? []), { x: f.x, z: f.z }].some(s => s && open(it, a, s)); };
  const WHERE = (p: Place, it: Interior, f: Furniture): Vec3 => ({ ...toWorld(house(p), f.x, f.z), y: it.floorY + Math.min(1.2, f.h) });
  /** Sitting, lying or standing at a thing puts the body where the thing is used. */
  reg.action('use', (p, a, next) => {
    const it = get(a.place)?.interior, f = it?.furniture.find(f => f.id === a.furniture); if (!it || !f) return next(); if (!f.uses.includes(a.use)) return { ok: false, why: 'no_use' }; const q = sim.place(a.place), at = WHERE(q, it, f);
    if (p.id === PLAYER && (p.place !== a.place || dist(p.pose, at) > 2.4 + Math.max(f.w, f.d) / 2 || !reach(q, it, f, p.pose))) return { ok: false, why: 'too_far' };
    if (p.id === PLAYER && a.use === 'read' && f.kind === 'menu_board') { const l = sim.service('lore').menu(q.id).filter(g => g.price > 0).slice(0, 12), text = { text: l.map(g => `${g.name.text} ${sim.lang.money(g.price)}`).join(' · '), en: l.map(g => `${g.name.en} ${sim.lang.money(g.price)}`).join(' · ') }; for (const w of sim.lang.tokens(text.text)) if (w.lemma) sim.service('words').met(w.lemma, 'read'); sim.bus.emit('town.read', { place: q.id, text }); return { ok: true, note: text }; }
    const spots = (f.seats && a.use !== 'wash' ? f.seats : a.use === 'work' && f.behind ? [f.behind] : f.spot ? [f.spot] : []).map(s => out(q, it, s)), taken = [...sim.people.values()].filter(o => o.id !== p.id && o.place === a.place && o.doing.furniture === f.id), free = spots.filter(s => !taken.some(o => dist(o.pose, s) < 0.4)).sort((m, n) => dist(m, p.pose) - dist(n, p.pose));
    // Two people of one household share a bed made for one, a little closer.
    if (spots.length && !free.length && a.use === 'sleep' && p.household && taken.some(o => o.household === p.household) && taken.length < spots.length * 2) { const s = spots[0], o = sim.person(taken[0].id).pose, k = (f.w * 0.27) * (Math.cos(s.yaw) * (o.x - s.x) - Math.sin(s.yaw) * (o.z - s.z) > 0.02 ? -1 : 1); free.push({ ...s, x: s.x + Math.cos(s.yaw) * k, z: s.z - Math.sin(s.yaw) * k }); }
    if (spots.length && !free.length) return { ok: false, why: 'taken' }; if (sim.service('move').isMoving(p.id) && p.id === PLAYER) sim.service('move').stop(p.id); const r = next(); if (r.ok && free[0]) { Object.assign(p.pose, free[0]); } return r;
  });

  const ko: Record<string, (n: string) => string> = { sit: n => `${n}에 앉기`, sleep: n => `${n}에서 자기`, cook: n => `${n}에서 요리하기`, wash: () => '씻기', toilet: () => '화장실 쓰기', watch: () => '텔레비전 보기', store: n => `${n} 열어 보기`, shelf: n => `${n} 살펴보기`, pray: () => '기도하기', play: () => '놀기', laundry: () => '빨래하기', drink: () => '물 마시기', read: () => '읽어 보기', exercise: () => '운동하기' };
  const fr: Record<string, (n: string) => string> = { sit: n => `S’asseoir ${n.includes('fauteuil') ? 'dans' : 'sur'} ${n}`, sleep: n => `Dormir ${n.includes('futon') ? 'sur' : 'dans'} ${n}`, cook: () => 'Faire la cuisine', wash: () => 'Se laver', toilet: () => 'Aller aux toilettes', watch: () => 'Regarder la télé', store: n => `Ouvrir ${n}`, shelf: n => `Regarder ${n}`, pray: () => 'Se recueillir', play: () => 'Jouer', laundry: () => 'Faire une lessive', drink: () => 'Boire un verre d’eau', read: () => 'Lire', exercise: () => 'Faire du sport' };
  const EN: Record<string, (n: string) => string> = { sit: n => `Sit: ${n}`, sleep: n => `Sleep: ${n}`, cook: () => 'Cook', wash: () => 'Wash', toilet: () => 'Use the toilet', watch: () => 'Watch television', store: n => `Open: ${n}`, shelf: n => `Look over: ${n}`, pray: () => 'Pray or reflect', play: () => 'Play', laundry: () => 'Do the laundry', drink: () => 'Drink some water', read: () => 'Read', exercise: () => 'Exercise' };
  const label = (use: string, f: Furniture): LocalText => { const k = KINDS[f.kind]; return sim.plan.lang === 'ko' ? { text: ko[use](k.ko), en: EN[use](k.en) } : { text: fr[use](k.fr), en: EN[use](k.en) }; }, RANK: Record<string, number> = { sleep: 3.6, toilet: 3.4, cook: 3.3, wash: 3.1, laundry: 3, play: 2.6, watch: 2.5, sit: 2.4, pray: 2.4, drink: 2.4, read: 2.2, store: 2, shelf: 2, exercise: 2.3 };
  const mine = (id: PlaceId, who: PersonId) => { const h = sim.person(who).household; return !!h && sim.households.get(h)?.home === id; };
  reg.offers(p => {
    if (!p.place || p.doing.furniture && ['sit', 'sleep', 'eat', 'drink'].includes(p.doing.act)) return []; const it = get(p.place)?.interior; if (!it) return []; const place = sim.place(p.place), b = house(place), l = toLocal(b, p.pose.x, p.pose.z), own = place.kind !== 'home' || mine(place.id, p.id), list: (Offer & { d: number })[] = [], h = dateOf(sim.now).hours;
    for (const f of it.furniture) {
      if (Math.abs(f.x - l.x) > 2.6 || Math.abs(f.z - l.z) > 2.6) continue; const c = Math.cos(f.yaw), s = Math.sin(f.yaw), dx = l.x - f.x, dz = l.z - f.z, d = Math.hypot(Math.max(0, Math.abs(dx * c - dz * s) - f.w / 2), Math.max(0, Math.abs(dx * s + dz * c) - f.d / 2)); if (d > 0.75 || !reach(place, it, f, p.pose)) continue; const away = Math.hypot(f.x - l.x, f.z - l.z), facing = away < 0.35 ? 1 : (Math.sin(p.pose.yaw - b.yaw) * (f.x - l.x) + Math.cos(p.pose.yaw - b.yaw) * (f.z - l.z)) / away;
      for (const use of f.uses) { if (!ko[use]) continue; if (!own && use !== 'sit' && use !== 'watch') continue; if (use === 'sleep' || (use === 'wash' && !/^(sink|basin)$/.test(f.kind) && place.kind === 'home')) continue; /* The body offers these itself, with the hour. */ if (use === 'cook' && place.kind !== 'home' ) continue; const until = use === 'sleep' ? (h >= 20 || h < 5 ? nextAt(sim.now, 7) : sim.now + 5400) : use === 'wash' ? sim.now + 900 : use === 'toilet' ? sim.now + 240 : use === 'watch' || use === 'play' || use === 'exercise' ? sim.now + 1800 : undefined; list.push({ id: `${place.id}/${f.id}/${use}`, label: label(use, f), action: { do: 'use', place: place.id, furniture: f.id, use, ...(until ? { until } : {}) }, at: WHERE(place, it, f), rank: RANK[use] - d * 0.4 + facing * 0.9, d: d - facing * 0.8 }); }
    }
    const got = new Set<string>(); return list.sort((a, b) => a.d - b.d).filter(o => { const u = o.id.split('/')[2]; if (got.has(u)) return false; got.add(u); return true; }).slice(0, 5).map(({ d: _d, ...o }) => o);
  });
} });
