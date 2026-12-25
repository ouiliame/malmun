import { dist, toLocal, turn, type PlaceId, type Vec3 } from '../../core';
import { L, text, type Town } from './kit';
import { makeDress } from '../../world/streets/dress';
import type { Line } from '../contract';

export interface Goal { name: { text: string; en: string }; at: Vec3; to: PlaceId | Vec3 }
/** Where a small child may want to go, and how it asks. */
export function goal(t: Town, said: string): Goal | null {
  const h = t.house, on = (id: PlaceId | null | undefined, ko: string, en: string): Goal | null => (id ? { name: text(ko, en), at: t.door(id), to: id } : null), kind = (k: Parameters<Town['nearest']>[0], ko: string, en: string) => on(t.nearest(k)?.id, ko, en);
  if (/유치원|kindergarten|school/i.test(said)) return on(h.kindergarten, '유치원', 'the kindergarten'); if (/놀이터|playground/i.test(said)) return on(h.playground, '놀이터', 'the playground'); if (/가게|슈퍼|마트|shop|store/i.test(said)) return on(h.shop, '가게', 'the shop');
  if (/바다|바닷|sea\b|beach/i.test(said)) { const s = shore(t); return { name: text('바다', 'the sea'), at: s, to: s }; }
  if (/시장|market/i.test(said)) { const m = stalls(t)[0]; return m ? { name: text('시장', 'the market'), at: m, to: m } : kind('market', '시장', 'the market'); }
  if (/병원|소아과|의사|doctor|hospital|clinic/i.test(said)) return kind('clinic', '소아과', 'the children’s doctor'); if (/경찰|파출소|지구대|police/i.test(said)) return kind('police', '파출소', 'the police box'); if (/도서관|library/i.test(said)) return kind('library', '도서관', 'the library'); if (/빵집|bakery/i.test(said)) return kind('bakery', '빵집', 'the bakery'); if (/기차|역(?=\s|$|이|에|은|\?)|station|train/i.test(said)) return kind('station', '기차역', 'the station'); if (/공원|산(?=\s|$|에|이)|park/i.test(said)) return kind('park', '공원', 'the park');
  if (/버스|정류장|bus/i.test(said)) { const s = [...t.sim.service('traffic').buses.stops].sort((a, b) => dist(a.pose, t.me.pose) - dist(b.pose, t.me.pose))[0]; return s ? { name: text('버스 정류장', 'the bus stop'), at: s.pose, to: s.pose } : null; }
  if (/화장실|쉬|toilet/i.test(said)) { const near = [h.home, h.kindergarten, h.shop].sort((a, b) => dist(t.door(a), t.me.pose) - dist(t.door(b), t.me.pose))[0]; return on(near, '화장실', 'a toilet'); }
  if (/집|home|house/i.test(said)) return on(h.home, '집', 'home'); return null;
}
/** Dry sand and stone nearest the water by the market. */
export function shore(t: Town): Vec3 {
  const p = [...t.sim.plan.places.values()].find(x => x.id === 'pl:seawall') ?? t.nearest('park')!, d = t.door(p.id), h = (x: number, z: number) => t.sim.plan.heightAt(x, z), house = (x: number, z: number) => [...t.sim.plan.buildings.values()].some(b => { const l = toLocal(b, x, z); return Math.abs(l.x) < b.w / 2 + 1.5 && Math.abs(l.z) < b.d / 2 + 1.5; });
  for (let k = 0; k < 60; k++) { const x = d.x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 4; let z = d.z; while (z < d.z + 40 && Math.abs(h(x, z + 0.5) - h(x, z)) < 0.2) z += 0.5; if (z >= d.z + 40) continue; z -= 1.6; if ([-4, 0, 4, 8].every(o => [0, -4, -8].every(u => !house(x + o, z + u)))) return { x, y: h(x, z), z }; } return d;
}
/** The stalls of the market nearest the bus stop with room on both sides: `yaw` is the way their sellers look. */
export function stalls(t: Town): (Vec3 & { yaw: number })[] { const stop = t.sim.service('traffic').buses.stops.find(s => s.name.text === '나루시장')?.pose ?? t.door(t.house.home), open = (x: number, z: number) => ![...t.sim.plan.buildings.values()].some(b => { const l = toLocal(b, x, z); return Math.abs(l.x) < b.w / 2 + 0.25 && Math.abs(l.z) < b.d / 2 + 0.25; }); return makeDress(t.sim.plan).props.filter(p => p.kind === 'stallKo' && dist(p, stop) < 130).map(p => ({ x: p.x, y: p.y, z: p.z, yaw: p.yaw + Math.PI })).filter(p => [-0.85, 1.7].every(d => open(p.x + Math.sin(p.yaw) * d, p.z + Math.cos(p.yaw) * d))).sort((a, b) => dist(a, stop) - dist(b, stop)); }
/** Points the way in the words one uses to a five-year-old, and draws it on the ground in chalk. */
export function point(t: Town, g: Goal, polite = false): Line[] {
  const me = t.me.pose, away = dist(me, g.at), r = t.sim.service('streets').route(t.sim.plan, me, g.to, 'foot'), pts = r?.points ?? [me, g.at], y = polite ? '요' : '';
  if (away < 14) return [L(`${g.name.text}? 바로 저기${polite ? '예요' : '야'}!`, `${cap(g.name.en)}? It’s right there!`, { gesture: 'point' })];
  let gone = 0, look = pts[pts.length - 1], legs = 0, bend = 0; for (let i = 1; i < pts.length; i++) { const d = dist(pts[i - 1], pts[i]); if (gone < 14 && gone + d >= 14) look = pts[i]; gone += d; if (i > 1 && d > 8) { const a = Math.atan2(pts[i - 1].x - pts[i - 2].x, pts[i - 1].z - pts[i - 2].z), b = Math.atan2(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z), k = turn(a, b); if (Math.abs(k) > 0.7 && gone - d > 14) { legs++; if (!bend) bend = k; } } }
  t.st.way = { points: pts.map(p => ({ x: p.x, y: p.y, z: p.z })), to: g.name.text, until: t.sim.now + 2400 };
  const side = turn(me.yaw, Math.atan2(look.x - me.x, look.z - me.z)), where = Math.abs(side) < 0.6 ? ['이쪽으로 쭉', 'straight on this way'] : Math.abs(side) > 2.4 ? ['뒤로 돌아서 쭉', 'turn round and straight on'] : side > 0 ? ['왼쪽으로 쭉', 'left and straight on'] : ['오른쪽으로 쭉', 'right and straight on'];
  const bridge = across(t, pts), far = gone < 90 ? [`금방이${polite ? '에요' : '야'}.`, 'It’s very near.'] : gone < 260 ? [`조금만 걸어가면 돼${y}.`, 'It’s just a little walk.'] : gone < 520 ? [`좀 멀어${y}. 천천히 가${polite ? '세요' : ''}.`, 'It’s a bit far. Take your time.'] : [`많이 멀어${y}. 버스 타는 게 좋겠${polite ? '어요' : '다'}.`, 'It’s a long way. The bus would be better.'];
  return [L(`${g.name.text}? ${where[0]} 가면 돼${y}.`, `${cap(g.name.en)}? Go ${where[1]}.`, { gesture: 'point' }), L(`${bridge ? `다리 건너서, ` : legs ? `가다가 ${bend > 0 ? '왼쪽' : '오른쪽'}으로 돌아. ` : ''}${far[0]}`, `${bridge ? 'Over the bridge. ' : legs ? `Then turn ${bend > 0 ? 'left' : 'right'}. ` : ''}${far[1]}`)];
}
const across = (t: Town, pts: Vec3[]): boolean => { for (let i = 1; i < pts.length; i++) { const n = Math.max(1, Math.ceil(dist(pts[i], pts[i - 1]) / 5)); for (let k = 0; k < n; k++) if (t.sim.plan.waterAt(pts[i - 1].x + ((pts[i].x - pts[i - 1].x) * k) / n, pts[i - 1].z + ((pts[i].z - pts[i - 1].z) * k) / n)) return true; } return false; };
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
