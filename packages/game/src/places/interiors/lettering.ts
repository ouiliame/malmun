import * as THREE from 'three/webgpu';
import { DAY, HOUR, isOpen, MINUTE, toLocal, toWorld, type Building, type Furniture, type Interior, type Place, type Sim } from '../../core';
import { MODEL } from './board';

const SANS = '"Noto Sans CJK KR","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif', BRUSH = '"Noto Serif CJK KR","Noto Serif KR","AppleMyungjo",Batang,serif', CHALK = '"Playfair Display","Hoefler Text",Didot,"Noto Serif",Georgia,serif', PLAIN = '"Gill Sans","Futura","Avenir Next","Noto Sans",sans-serif';
type X = CanvasRenderingContext2D;
/** Towns elsewhere, as a departure board names them, and where the line ends. */
const TRAINS: Record<string, [string, string, number, number][]> = { ko: [['서울', 'Seoul', 5.6, 60], ['부산', 'Busan', 5.9, 90], ['대전', 'Daejeon', 6.2, 120], ['순천', 'Suncheon', 7.1, 180]], fr: [['Paris', 'Paris', 5.6, 60], ['Lyon', 'Lyon', 6.1, 90], ['Dijon', 'Dijon', 6.4, 120], ['Nevers', 'Nevers', 7.2, 180]] };
export interface Departure { at: number; to: string; en: string; platform: number; late: number }
/** The next trains out, always the same for the same day. */
export function departures(lang: 'ko' | 'fr', now: number, count = 5): Departure[] {
  const day = Math.floor(now / DAY), out: Departure[] = []; for (const d of [day, day + 1]) TRAINS[lang].forEach(([to, en, first, every], i) => { for (let t = first * HOUR; t < 23.5 * HOUR; t += every * MINUTE) { const at = d * DAY + Math.round(t / 300) * 300; if (at < now - 60) continue; const h = Math.imul((at / 60) | 0, 2654435761) >>> 0; out.push({ at, to, en, platform: (i % 2) + 1, late: lang === 'fr' && h % 7 === 0 ? 10 : h % 23 === 0 ? 5 : 0 }); } });
  return out.sort((a, b) => a.at - b.at).slice(0, count);
}
const put = (x: X, s: string, cx: number, cy: number, size: number, max: number, font: string, weight: number, align: CanvasTextAlign) => { x.textAlign = align; x.textBaseline = 'middle'; x.font = `${weight} ${size}px ${font}`; const w = x.measureText(s).width; if (w > max) x.font = `${weight} ${Math.max(8, (size * max) / w)}px ${font}`; x.fillText(s, cx, cy); };

export interface Page { mesh: THREE.Mesh; f: Furniture; stamp: string }
/** Real words on the boards indoors: what the place sells and for how much, which train leaves when, whose turn it is. */
export function makeLettering(sim: Sim) {
  const ko = sim.plan.lang === 'ko', lore = sim.service('lore'), light = new THREE.Color(), pages = new Map<string, Page[]>();
  const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d')!; };
  const menu = (x: X, W: number, H: number, p: Place) => {
    const full = sim.settings.help === 'full', list = lore.menu(p.id).filter(g => g.price > 0), n = Math.min(12, list.length), cols = W / H > 1.4 && n > 5 ? 2 : 1, rows = Math.ceil(n / cols) || 1; x.fillStyle = ko ? '#f4e8ca' : '#28312e'; x.fillRect(0, 0, W, H);
    if (ko) { x.strokeStyle = '#a5402e'; x.lineWidth = H * 0.012; x.strokeRect(H * 0.03, H * 0.03, W - H * 0.06, H - H * 0.06); } else { let s = 5; for (let i = 0; i < 240; i++) { s = (s * 7919 + 31) % 100003; x.globalAlpha = 0.025; x.fillStyle = '#fff'; x.fillRect(s % W, (s * 13) % H, 60 + (s % 200), 1 + (s % 5)); } x.globalAlpha = 1; }
    x.fillStyle = ko ? '#a5402e' : '#f1e7cf'; put(x, ko ? '차 림 표' : p.kind === 'restaurant' ? 'Aujourd’hui' : 'La maison propose', W / 2, H * 0.11, H * 0.1, W * 0.7, ko ? BRUSH : CHALK, 800, 'center'); if (!ko) { x.strokeStyle = '#e4bd62'; x.lineWidth = 3; x.beginPath(); x.moveTo(W * 0.36, H * 0.18); x.quadraticCurveTo(W / 2, H * 0.2, W * 0.64, H * 0.175); x.stroke(); }
    const top = H * 0.22, step = (H * 0.74) / rows, size = Math.min(step * (full ? 0.5 : 0.62), H * 0.105); for (let i = 0; i < n; i++) { const c = Math.floor(i / rows), y = top + ((i % rows) + 0.5) * step, x0 = (W * c) / cols + H * 0.08, x1 = (W * (c + 1)) / cols - H * 0.08, g = list[i]; x.fillStyle = ko ? '#2f2722' : '#f3ecd9'; put(x, g.name.text, x0, full ? y - step * 0.14 : y, size, (x1 - x0) * 0.66, ko ? BRUSH : CHALK, ko ? 800 : 600, 'left'); if (full) { x.globalAlpha = 0.72; put(x, g.name.en, x0, y + step * 0.27, size * 0.5, (x1 - x0) * 0.66, PLAIN, 500, 'left'); x.globalAlpha = 1; } x.fillStyle = ko ? '#a5402e' : '#eec462'; put(x, sim.lang.money(g.price), x1, full ? y - step * 0.1 : y, size * 0.92, (x1 - x0) * 0.32, ko ? SANS : CHALK, 700, 'right'); }
  };
  const trains = (x: X, W: number, H: number) => {
    const full = sim.settings.help === 'full', l = departures(ko ? 'ko' : 'fr', sim.now), row = H / (l.length + 1); x.fillStyle = '#12191d'; x.fillRect(0, 0, W, H); x.fillStyle = '#7fb8c8'; const col = [0.03, 0.2, 0.64, 0.97], head = ko ? ['출발', '행선지', '타는 곳', '비고'] : ['Départ', 'Destination', 'Voie', ''], en = ['Leaves', 'To', 'Platform', '']; head.forEach((s, i) => put(x, full && en[i] ? `${s}  ${en[i]}` : s, W * col[i], row * 0.52, row * 0.34, W * [0.155, 0.36, 0.2, 0.2][i], ko ? SANS : PLAIN, 600, i === 3 ? 'right' : i === 2 ? 'center' : 'left'));
    l.forEach((d, i) => { const y = row * (i + 1.5), t = new Date((((d.at % DAY) + DAY) % DAY) * 1000), hh = t.getUTCHours(), mm = String(t.getUTCMinutes()).padStart(2, '0'); x.fillStyle = i % 2 ? '#182126' : '#1d282e'; x.fillRect(0, row * (i + 1), W, row - 2); x.fillStyle = '#f3b94b'; put(x, ko ? `${String(hh).padStart(2, '0')}:${mm}` : `${hh} h ${mm}`, W * col[0], y, row * 0.6, W * 0.16, PLAIN, 700, 'left'); x.fillStyle = '#f5efdd'; put(x, d.to, W * col[1], y, row * 0.62, W * 0.36, ko ? SANS : PLAIN, 700, 'left'); x.fillStyle = '#f3b94b'; put(x, String(d.platform), W * col[2], y, row * 0.6, W * 0.1, PLAIN, 700, 'center'); x.fillStyle = d.late ? '#ef7350' : '#86c9a4'; put(x, d.late ? (ko ? `${d.late}분 늦음` : `retard ${d.late} min`) : i === 0 && d.at - sim.now < 15 * MINUTE ? (ko ? '타는 중' : 'à quai') : ko ? '정시' : 'à l’heure', W * col[3], y, row * 0.42, W * 0.26, ko ? SANS : PLAIN, 600, 'right'); });
  };
  const turn = (x: X, W: number, H: number, p: Place) => { const open = isOpen(p.hours, sim.now), n = 100 + (Math.floor(sim.now / 420) % 400); x.fillStyle = '#12191d'; x.fillRect(0, 0, W, H); x.fillStyle = '#86c9a4'; put(x, ko ? (p.kind === 'hospital' ? '접수·수납' : '민원 창구') : p.kind === 'hospital' ? 'Accueil' : 'Guichets', W / 2, H * 0.2, H * 0.17, W * 0.8, ko ? SANS : PLAIN, 600, 'center'); x.fillStyle = '#f3b94b'; put(x, open || p.kind === 'hospital' ? String(n) : '– – –', W / 2, H * 0.56, H * 0.46, W * 0.7, PLAIN, 700, 'center'); x.fillStyle = '#f5efdd'; put(x, ko ? '번호표를 뽑아 주세요' : 'Prenez un ticket', W / 2, H * 0.88, H * 0.13, W * 0.86, ko ? SANS : PLAIN, 500, 'center'); };
  const kindOf = (f: Furniture, p: Place) => (f.kind === 'menu_board' ? 'menu' : f.kind === 'board' ? (p.kind === 'station' || p.kind === 'metro' ? 'trains' : 'turn') : null);
  const stamp = (k: string) => `${sim.settings.help}/${k === 'trains' ? Math.floor(sim.now / 300) : k === 'turn' ? Math.floor(sim.now / 420) : Math.floor(sim.now / 1800)}`;
  const paint = (g: X, k: string, p: Place) => { const { width: W, height: H } = g.canvas; if (k === 'menu') menu(g, W, H, p); else if (k === 'trains') trains(g, W, H); else turn(g, W, H, p); };
  return {
    /** Sheets for one place, hung in front of its boards. */
    add(b: Building, p: Place, it: Interior, group: THREE.Group): void {
      const l: Page[] = []; for (const f of it.furniture) { const k = kindOf(f, p); if (!k) continue; const w = f.w - 0.08, h = f.h - 0.08, g = canvas(Math.min(1536, Math.round((w / h) * 640)), 640); paint(g, k, p); const t = new THREE.CanvasTexture(g.canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshBasicNodeMaterial({ map: t, fog: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m), o = f.d / 2 + 0.024; mesh.position.set(f.x + Math.sin(f.yaw) * o, 0.022 + f.y + f.h / 2, f.z + Math.cos(f.yaw) * o); mesh.rotation.y = f.yaw; mesh.layers.enable(MODEL); mesh.userData.shine = k !== 'menu'; group.add(mesh); l.push({ mesh, f, stamp: stamp(k) }); } if (l.length) pages.set(p.id, l); void b; void toLocal; void toWorld;
    },
    of: (id: string): Page[] => pages.get(id) ?? [],
    drop(id: string): void { for (const q of pages.get(id) ?? []) { const m = q.mesh.material as THREE.MeshBasicNodeMaterial; m.map?.dispose(); m.dispose(); q.mesh.geometry.dispose(); } pages.delete(id); },
    /** Dims with the room; writes a board again when what it says has changed. */
    tick(id: string, bright: number): void { const p = sim.place(id as Place['id']); for (const q of pages.get(id) ?? []) { const k = kindOf(q.f, p)!, m = q.mesh.material as THREE.MeshBasicNodeMaterial, s = stamp(k); m.color.copy(light.setScalar(q.mesh.userData.shine ? 1 : bright)); if (s !== q.stamp) { q.stamp = s; const t = m.map as THREE.CanvasTexture; paint((t.image as HTMLCanvasElement).getContext('2d')!, k, p); t.needsUpdate = true; } } },
  };
}
