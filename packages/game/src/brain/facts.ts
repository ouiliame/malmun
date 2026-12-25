import { dateOf, YEAR, type PersonId, type PlaceId, type Sim } from '../core';
import { ID, near, roleOf, type Ear, type Role } from '../kid/contract';
import { nameOf } from '../kid/kindergarten/people';
import { point, goal } from '../kid/town/where';

const CALL: Partial<Record<Role, string>> = { mother: '엄마', father: '아빠', grandmother: '할머니', sibling: '동생 가온이', teacher: '선생님' }, ROOM: Record<string, string> = { mine: '아이 방', kitchen: '부엌', living: '거실', bathroom: '화장실', 'bedroom:0': '안방', 'bedroom:1': '할머니 방' };
/** 네 시 이십 분: the clock as it is spoken, to ten minutes. */
export const clock = (h: number): string => { const n = Math.floor(h), m = Math.floor((h % 1) * 6) * 10; return `${['열두', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한'][n % 12]} 시${m ? ` ${['십', '이십', '삼십', '사십', '오십'][m / 10 - 1]} 분` : ''}`; };
/** The way to the few places a child asks for, worked out from where it stands. Nobody has to make up a blue house at the end of the lane. */
const known = new WeakMap<Sim, { at: string; is: string[] }>();
function ways(sim: Sim): string[] { if (sim.player.place) return []; const q = sim.player.pose, here = `${Math.round(q.x / 6)}/${Math.round(q.z / 6)}/${Math.round(q.yaw)}`, had = known.get(sim); if (had?.at === here) return had.is; const is = routes(sim); known.set(sim, { at: here, is }); return is; }
function routes(sim: Sim): string[] { const t = sim.service('outside').town, keep = t.st.way, out = ['집', '유치원', '화장실', '바다'].flatMap(w => { const g = goal(t, w); return g ? [point(t, g).map(x => x.text).join(' ')] : []; }); t.st.way = keep; return out.length ? [`길: ${out.join(' / ')}`] : []; }
/** Where the child's mother is, for whoever else is asked. */
function news(sim: Sim, role: Role): string[] { const m = sim.people.get(ID.mother); if (!m || ['mother', 'father', 'grandmother'].includes(role)) return []; const h = sim.service('house'); return [`아이 엄마는 ${m.place === h.home ? '집에 있다' : near(m.pose, sim.player.pose) < 12 && m.place === sim.player.place ? '바로 옆에 있다' : '밖에 나가 있다'}.`]; }
/** Things this person would know if the child asked. All of it is read from the town as it is now, so nobody has to invent an answer. */
export function factsOf(sim: Sim, who: Ear): string[] {
  const role = roleOf(who), house = sim.service('house'), p = sim.people.get(who as PersonId), l: string[] = []; if (!p) return l; const kin = p.household === sim.player.household, d0 = dateOf(sim.now), age = Math.floor((sim.now - p.born) / YEAR);
  if (age > 3) l.push(`이름은 ${p.name.family}${p.name.given}, ${age}살. 오늘은 ${'월화수목금토일'[d0.weekday]}요일, 지금은 ${clock(d0.hours)}.`);
  if (role === 'father') l.push('아빠는 조선소에서 배를 고친다. 저녁 6시 반쯤 집에 온다.'); if (role && age > 12) l.push(...news(sim, role));
  if (kin && role !== 'sibling') {
    l.push(`식구들: ${(['mother', 'father', 'grandmother', 'sibling'] as const).filter(r => ID[r] !== who).map(r => { const q = sim.person(ID[r]); return `${CALL[r]} ${q.doing.act === 'gone' ? (r === 'father' ? '일하러 갔다' : '밖에 나갔다') : q.doing.act === 'sleep' ? '자고 있다' : q.place === house.home ? `${ROOM[house.roomAt(q.pose) ?? ''] ?? '집'}에 있다` : q.place === house.kindergarten ? '유치원에 있다' : '밖에 있다'}`; }).join(', ')}.`);
    const d = sim.service('pets').get('pet:kong'); if (d) l.push(`강아지 ${d.name.text}${d.act === 'sleep' ? '는 자고 있다' : d.act === 'eat' ? '는 밥을 먹고 있다' : d.place === house.home ? '는 집에 있다' : '는 밖에 있다'}.`); l.push(dateOf(sim.now).weekday >= 5 ? '오늘은 유치원에 안 가는 날.' : '유치원은 9시에 시작해서 3시에 끝난다. 저녁밥은 6시 반.');
  }
  if (role === 'teacher') l.push(`지금 와 있는 아이들: ${[...sim.service('acorns').class.s.here].filter(w => w !== 'teacher').map(w => nameOf(w)).join(', ') || '아직 아무도 없다'}.`,'12시에 점심, 그다음 낮잠, 2시에 마당에서 놀고, 3시에 집에서 데리러 온다.');
  if (role === 'neighbour') l.push('아이네 집은 바로 옆집이다.'); if (!kin && age > 15 && role !== 'teacher') l.push(...ways(sim));
  // Prices as they are on the shelf.
  const shop = (role === 'shopkeeper' ? house.shop : p.job?.place === p.place ? p.place : null) as PlaceId | null; if (shop) { const goods = sim.place(shop).sells.map(t => sim.itemTypes.get(t)).filter(t => !!t).slice(0, 8); if (goods.length) l.push(`파는 것: ${goods.map(t => `${t.name.text} ${t.price}원`).join(', ')}.`); if (sim.player.money < 500) l.push('아이는 돈이 없다.'); }
  if (!kin && !role && p.job) l.push(`${sim.place(p.job.place).name.text}에서 일한다.`); return l;
}
