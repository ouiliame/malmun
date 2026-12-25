import { dist, Rng, toWorld, type Building, type CityPlan, type LocalText, type PlaceId, type PlaceKind, type Sim, type Vec3 } from '../../core';
import { frontOf, spot, type Front } from './fronts';
import { dressingOf } from './sides';
import { ADS, BANNERS, FR, KO, POSTERS, ROMAN } from './words';

/** How a sign is painted. Two signs with the same key are the same painting. */
export interface Art { key: string; kind: 'fascia' | 'blade' | 'hanging' | 'glass' | 'poster' | 'menu' | 'street' | 'number' | 'banner' | 'landmark' | 'column'; lines: string[]; look: string; back: string; ink: string; px: [number, number] }
/** Anything written that a person in the street can read. */
export interface Sign { id: string; text: LocalText; place?: PlaceId; at: Vec3; /** Faces this way. */ yaw: number; w: number; h: number; art: Art; /** 0..1 at night. */ shine: number; /** Hour it goes dark, may pass 24. */ off: number; both?: boolean }

const pick = <T>(l: T[], n: number): T => l[Math.abs(n) % l.length];
const KO_FACE = [['#b8372b', '#fff6e2'], ['#f4efe0', '#2b3a44'], ['#23517c', '#fdf6e4'], ['#e9b93b', '#4b1d18'], ['#1f6b51', '#fbf3de'], ['#454b52', '#f6dfae'], ['#f4efe0', '#a52f25'], ['#5b3a29', '#f6e6c6']];
const FR_FACE = [['#22443c', '#e9d49a'], ['#6b2229', '#f0dcae'], ['#1f3550', '#efe4c8'], ['#eadfc6', '#3a2d24'], ['#3d4246', '#ecd49a'], ['#8a5a2b', '#fbf0d5'], ['#51677a', '#fbf6e8'], ['#7d8f6b', '#fdf8e8']];
export const faceOf = (plan: CityPlan, b: Building) => pick(plan.lang === 'ko' ? KO_FACE : FR_FACE, b.seed >> 3);
/** Pale boards need less light behind them than dark ones. */
const light = (hex: string) => (/^#[0-9a-f]{6}$/i.test(hex) ? (parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11) / 255 : 0);
const close = (p: { hours?: ([number, number] | null)[] }) => Math.max(18, ...(p.hours ?? []).map(h => h?.[1] ?? 0));

/** Every sign of the city. Pure: the same plan and goods give the same signs. */
const H = (b: Building) => b.floors * b.floorH;
export function makeSigns(sim: Sim): Sign[] {
  /** What the shop itself asks, so that the card in the window and the bill agree. */
  const asks = (type: string, id: PlaceId, base: number): number => { try { return (sim.service('lore' as never) as { price?(t: string, p: PlaceId): number }).price?.(type, id) || base; } catch { return base; } };
  let slabs = 0; const { plan } = sim, ko = plan.lang === 'ko', out: Sign[] = [], trades = ko ? KO : FR, R = Rng.of(`${plan.seed}/${plan.id}/signs`);
  const add = (b: Building, id: string, text: LocalText, x: number, y: number, z: number, turn: number, w: number, h: number, art: Omit<Art, 'key'>, more: Partial<Sign> = {}) => out.push({ id: `${b.id}/${id}`, text, at: spot(b, x, y, z), yaw: b.yaw + turn, w, h, art: { ...art, key: [art.kind, art.look, art.back, art.ink, art.px.join('x'), ...art.lines].join('|') }, off: 24, ...more, shine: (more.shine ?? 0) * (art.kind === 'glass' || art.kind === 'hanging' ? 1 : 1 - 0.5 * light(art.back)) });
  for (const b of plan.buildings.values()) {
    const f = frontOf(plan, b), { shop } = f, D = b.d / 2, H = b.floors * b.floorH;
    if (b.number) for (const [i, [x, w]] of f.doors.entries()) if (!i) add(b, 'no', { text: `${b.number}`, en: `number ${b.number}` }, x + w / 2 + 0.2, 1.72, D + 0.035, 0, ko ? 0.26 : 0.22, ko ? 0.3 : 0.17, { kind: 'number', lines: [`${b.number}`], look: ko ? 'ko' : 'fr', back: '#20569a', ink: '#ffffff', px: ko ? [64, 74] : [64, 50] });
    if (b.style === 'ko.apartment') { const n = 101 + (slabs++), t = { text: `${n}동`, en: `Building ${n}` }; for (const q of [1, -1]) add(b, `dong${q}`, t, q * (b.w / 2 + 0.03), H - 4.2, 0, (q * Math.PI) / 2, 5, 2.4, { kind: 'glass', lines: [t.text], look: 'ko', back: '', ink: '#4c6f7d', px: [320, 154] }); }
    for (const q of [1, -1] as const) if (dressingOf(plan, b, q) === 'ad') { const t = pick(ADS[plan.lang], (b.seed >> 7) + (q > 0 ? 0 : 3)), w = Math.min(b.d * 0.78, 8.4); add(b, `ad${q}`, { text: `${t.a.text} ${t.b.text}`, en: `${t.a.en}: ${t.b.en}` }, q * (b.w / 2 + 0.03), Math.max(w * 0.375 + 0.6, H * 0.56), 0, (q * Math.PI) / 2, w, w * 0.75, { kind: 'poster', lines: [t.a.text, t.b.text], look: `wall ${t.look}`, back: '', ink: '', px: [640, 480] }); }
    if (!f.open) { if (shop.name.text && !['home', 'wild', 'stairwell'].includes(shop.kind)) landmark(b, f); continue; }
    if (!b.number) { landmark(b, f); continue; }
    const [back, ink] = faceOf(plan, b), trade = trades[shop.kind as PlaceKind], wide = f.right - f.left, mid = (f.left + f.right) / 2, off = close(shop) + 0.4, s = b.seed, name = shop.name;
    const goods = shop.sells.map(g => sim.itemTypes.get(g)).filter(g => !!g);
    if (ko) {
      const look = b.style === 'ko.hanok' ? 'wood' : pick(['box', 'box', 'letters', 'paint'], s >> 5), h = b.style === 'ko.hanok' || b.style === 'ko.hillside' ? 0.5 : 0.78, dark = look === 'letters' ? ['#4a4d52', '#fbf1d8'] : look === 'wood' ? ['#6d4a31', '#f8ecd0'] : [back, ink];
      add(b, 'name', name, mid, 2.44 + h / 2, D + 0.27, 0, wide, h, { kind: 'fascia', lines: [name.text, look === 'wood' ? '' : trade?.sub.text ?? ''], look, back: dark[0], ink: dark[1], px: [Math.min(768, Math.round((wide / h) * 80 / 8) * 8), 80] }, { place: shop.id, shine: look === 'wood' ? 0.35 : look === 'letters' ? 0.8 : 1, off });
      // Tall signs climb the corner of the building: what is served, one word to a sign.
      if (b.floors > 1 && !['ko.hanok', 'ko.hillside'].includes(b.style) && trade) {
        const words = [...new Map([...trade.blades, ...goods.filter(g => [...g.name.text].length <= 4).map(g => g.name)].map(w => [w.text, w])).values()], n = Math.min(b.floors - 1, words.length, 1 + (s % 4));
        for (let i = 0; i < n; i++) { const w = words[(i + (i ? s >> 7 : 0)) % words.length], c = pick(KO_FACE, (s >> 4) + i * 3), len = [...w.text].length, hh = Math.min(b.floorH - 0.25, 0.62 * len + 0.35), y = 3.42 + i * b.floorH + hh / 2; if (i && w === words[0]) continue; for (const q of [1, -1]) add(b, `blade${i}${q}`, w, f.right - 0.12 + q * 0.095, y, D + 0.56, (q * Math.PI) / 2, 0.68, hh, { kind: 'blade', lines: [w.text], look: 'box', back: c[0], ink: c[1], px: [80, Math.round((hh / 0.68) * 80)] }, { place: shop.id, shine: 1, off: off + 0.6 }); }
      }
    } else {
      add(b, 'name', name, mid, 2.78, D + 0.135, 0, wide - 0.2, 0.46, { kind: 'fascia', lines: [name.text, wide > 6.5 ? trade?.sub.text ?? '' : ''], look: pick(['serif', 'sans', 'script'], s >> 5), back, ink, px: [Math.min(896, Math.round(((wide - 0.2) / 0.46) * 64 / 8) * 8), 64] }, { place: shop.id, shine: 0.42, off });
      const icon = trade?.icon; if (icon && (s >> 6) % 4) for (const q of [1, -1]) add(b, `hang${q}`, { text: trade.sub.text.split(' · ')[0], en: trade.sub.en.split(',')[0] }, f.left - 0.02 + q * 0.045, 3.32, D + 0.62, (q * Math.PI) / 2, icon === 'tabac' ? 0.46 : 0.66, icon === 'tabac' ? 0.9 : 0.66, { kind: 'hanging', lines: [], look: icon, back, ink, px: icon === 'tabac' ? [66, 128] : [112, 112] }, { place: shop.id, shine: icon === 'cross' || icon === 'tabac' ? 1.3 : 0.3, off });
    }
    // Letters on the glass
    const g = trade?.glass ?? []; f.windows.slice(0, g.length).forEach(([a, e], i) => { const w = Math.min(e - a - 0.3, 1.9), t = g[i]; if (w < 0.8) return; const ph = Math.round((0.26 / w) * 320); add(b, `glass${i}`, t, (a + e) / 2, ko ? 1.98 : 2.08, D + 0.028, 0, w, 0.26, { kind: 'glass', lines: [t.text], look: ko ? 'ko' : 'fr', back: '', ink: ko ? pick(['#ffffff', '#ffd84f', '#ff5a3c'], s >> 2) : '#f3e6c4', px: [320, Math.max(40, ph)] }, { place: shop.id, shine: 0.5, off }); });
    // What it costs, taken from the goods actually sold here
    if (goods.length && f.windows.length && ['restaurant', 'cafe', 'bar', 'bakery', 'market', 'grocer'].includes(shop.kind)) {
      /* Only those who cook have a 차림표. A greengrocer writes prices on card, for what lies in the crates, and never for a bottle. */ const grocer = shop.kind === 'grocer' || shop.kind === 'market', fresh = goods.filter(g => g.tags?.some(q => q === 'fruit' || q === 'vegetable') && !g.tags.includes('side')), list = (grocer && fresh.length > 2 ? [...fresh.filter(g => g.tags!.includes('fruit')), ...fresh.filter(g => !g.tags!.includes('fruit'))] : goods.filter(g => !grocer || !g.tags?.includes('alcohol'))).slice(0, 5).map(g => ({ name: g.name, price: asks(g.id, shop.id, g.price) })), title = ko ? (grocer ? '가격표' : shop.kind === 'restaurant' || shop.kind === 'bar' ? '차림표' : '메뉴') : grocer ? 'Prix du jour' : pick(['Ardoise', 'À la carte'], s), w = f.windows[f.windows.length - 1], money = (n: number) => (ko ? n.toLocaleString('ko-KR') : (n / 100).toFixed(2).replace('.', ',') + ' €');
      add(b, 'menu', { text: list.map(i => `${i.name.text} ${money(i.price)}`).join(', '), en: list.map(i => i.name.en).join(', ') }, w[1] - 0.42, 1.28, D + 0.05, 0, 0.62, 0.86, { kind: 'menu', lines: [title, ...list.flatMap(i => [i.name.text, money(i.price)])], look: ko ? 'ko' : 'slate', back: '', ink: '', px: [184, 256] }, { place: shop.id, shine: 0.35, off });
    }
  }
  function landmark(b: Building, f: Front): void {
    const n = f.shop.name, w = Math.min(b.w * 0.55, Math.max(4, [...n.text].length * (ko ? 0.95 : 0.52))), big = b.style.includes('station'), h = big ? 1.1 : 0.8, y = Math.min(b.floors * b.floorH - 0.75, b.floors > 1 ? b.floorH + 0.1 : 4.1); if (['fr.church', 'ko.temple', 'fr.ruin', 'ko.lighthouse'].includes(b.style)) return;
    const cut = (id: string, x: number, y: number, z: number, turn: number, h: number, ink: string) => { const w = [...n.text].length * h * (ko ? 0.98 : 0.6); add(b, id, n, x, y, z, turn, w, h, { kind: 'glass', lines: [n.text], look: 'ko', back: '', ink, px: [Math.min(1024, Math.round((w / h) * 160)), 160] }, { place: f.shop.id, shine: 1, off: 26 }); };
    if (b.style === 'ko.station') { cut('name', -0.6, 6.72, b.d / 2 + 0.17, 0, 1.35, '#f7f4ea'); cut('roof', 0, H(b) + 2.85, b.d / 2 + 8.26, 0, 2.1, '#f7f4ea'); return; } if (b.style === 'ko.markethall') { cut('name', 0, 5.5, b.d / 2 + 0.12, 0, 1.5, '#f7f4ea'); cut('back', -1, 5.2, -b.d / 2 - 0.12, Math.PI, 2, '#f7f4ea'); return; }
    if (b.style === 'fr.station' || b.style === 'fr.markethall') { add(b, 'name', n, 0, b.style === 'fr.station' ? 6.78 : 5.36, b.d / 2 + 0.3, 0, w, 0.72, { kind: 'landmark', lines: [n.text], look: 'fr', back: b.style === 'fr.station' ? '#e9dec4' : '#2c5148', ink: b.style === 'fr.station' ? '#3a332a' : '#f0dcae', px: [Math.min(896, Math.round((w / 0.72) * 88)), 88] }, { place: f.shop.id, shine: 0.7, off: 26 }); return; }
    add(b, 'name', n, 0, y, b.d / 2 + 0.16, 0, w, h, { kind: 'landmark', lines: [n.text], look: ko ? 'ko' : 'fr', back: ko ? '#f2efe6' : '#e9dec4', ink: ko ? '#1d4a63' : '#3a332a', px: [Math.min(896, Math.round((w / h) * 88)), 88] }, { place: f.shop.id, shine: 0.7, off: 26 });
  }
  // Names of streets, at corners
  const names = new Map(plan.brief.streets.map(s => [s.id, s.name])), by = new Map<string, Building[]>(); for (const b of plan.buildings.values()) { const l = by.get(b.street); if (l) l.push(b); else by.set(b.street, [b]); }
  const roman = (id: string, n: LocalText) => { if (ROMAN[id]) return ROMAN[id]; const base = Object.keys(ROMAN).find(k => names.get(k)?.text === n.text.split(' ')[0]); return `${base ? ROMAN[base] : ''} ${n.text.match(/\d+/)?.[0] ?? ''}beon-gil`.trim(); };
  for (const n of plan.nodes) {
    if (n.edges.length < 3) continue; const done = new Set<string>();
    for (const id of n.edges) {
      const e = plan.edges[id]; if (done.has(e.street) || e.kind === 'path') continue; done.add(e.street); const name = names.get(e.street); if (!name) continue;
      const near = (by.get(e.street) ?? []).map(b => ({ b, d: dist(b, n) })).filter(q => q.d < 30).sort((p, q) => p.d - q.d)[0]?.b; if (!near) continue;
      const side = dist(toWorld(near, 1, 0), n) < dist(toWorld(near, -1, 0), n) ? 1 : -1, w = ko ? 1.25 : 0.92, x = side * (near.w / 2 - w / 2 - 0.12); if (near.floors < 2 && !ko) continue;
      if (ko) add(near, `st${n.id}`, { ...name, say: roman(e.street, name) }, side * (near.w / 2 - 0.05), 2.72, near.d / 2 + 0.62, (side * Math.PI) / 2, 1.05, 0.27, { kind: 'street', lines: [name.text, roman(e.street, name)], look: 'ko', back: '#20569a', ink: '#ffffff', px: [312, 80] }, { shine: 0.25, off: 30, both: true });
      else add(near, `st${n.id}`, name, x, 3.42, near.d / 2 + 0.035, 0, w, 0.4, { kind: 'street', lines: [name.text], look: 'fr', back: '#1f4a86', ink: '#ffffff', px: [208, 90] }, { shine: 0.06, off: 30 });
    }
  }
  // Paper on blind walls beside doors
  for (const b of plan.buildings.values()) {
    if (!b.number || R.next() > (ko ? 0.3 : 0.24)) continue; const f = frontOf(plan, b), p = R.pick(POSTERS[plan.lang]), gap = freeWall(f, 0.66); if (gap === null) continue;
    const text = { text: p.b ? `${p.a.text} — ${p.b.text}` : p.a.text, en: p.b ? `${p.a.en} — ${p.b.en}` : p.a.en }, tall = p.look === 'ban' || p.look === 'stencil' ? 0.5 : 0.78;
    add(b, 'paper', text, gap, 1.62, b.d / 2 + 0.025, 0, tall === 0.5 ? 0.74 : 0.56, tall, { kind: 'poster', lines: [p.a.text, p.b?.text ?? ''], look: p.look, back: '', ink: '', px: tall === 0.5 ? [240, 160] : [184, 256] });
  }
  // Cloth across the road (Korea)
  if (ko) for (const e of plan.edges) { if (e.kind !== 'avenue' && e.kind !== 'street' && e.kind !== 'quay') continue; const a = plan.nodes[e.a], b = plan.nodes[e.b], l = dist(a, b); if (l < 40 || !R.chance(0.3)) continue; const t = R.pick(BANNERS.ko), k = 0.5, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, yaw = Math.atan2(b.x - a.x, b.z - a.z), back = R.pick(['#ffffff', '#f7d94c', '#2f66b0', '#ffffff']);
    out.push({ id: `banner${e.id}`, text: t, at: { x, z, y: plan.land(x, z) + 5.6 }, yaw, w: Math.min(7, e.width + 1), h: 0.8, art: { key: `banner|${back}|${t.text}`, kind: 'banner', lines: [t.text], look: 'cloth', back, ink: back === '#2f66b0' ? '#ffffff' : '#1f3f86', px: [768, 88] }, shine: 0, off: 24, both: true }); }
  return out;
}
/** Middle of the first stretch of bare wall at least this wide, or null. */
export function freeWall(f: Front, w: number): number | null {
  const busy = [...f.doors.map(([x, dw]) => [x - dw / 2 - 0.45, x + dw / 2 + 0.45]), ...f.windows.map(([a, e]) => [a - 0.12, e + 0.12]), ...f.sash.map(x => [x - 0.7, x + 0.7])].sort((p, q) => p[0] - q[0]); let x = -f.b.w / 2 + 0.2;
  for (const [a, e] of [...busy, [f.b.w / 2 - 0.2, 0]]) { if (a - x >= w) return x + (f.b.seed % 2 && a - x > w * 2 ? a - x - w / 2 : w / 2); x = Math.max(x, e); } return null;
}
