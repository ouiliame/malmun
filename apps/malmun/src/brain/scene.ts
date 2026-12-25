import { dateOf, dist, PLAYER, turn, YEAR, type PersonId, type Sim } from '../core';
import { near, roleOf, type Ear, type Heard, type Role, type Said } from '../kid/contract';
import type { Ask, Voice } from './contract';
import { CAST } from '../kid/cast';
import { josa } from '../lang/ko/hangul';
import { PEOPLE, stranger } from './people';

const SEASON = ['겨울', '봄', '여름', '가을'], DAYS = ['월', '화', '수', '목', '금', '토', '일'], ACT: Record<string, string> = { stand: '서 있다', sit: '앉아 있다', cook: '음식을 하고 있다', wash: '씻고 있다', sweep: '빗자루로 쓸고 있다', sleep: '자고 있다', eat: '먹고 있다', drink: '마시고 있다', walk: '걷고 있다', floorplay: '바닥에서 놀고 있다', play: '놀고 있다', read: '책을 읽고 있다', counter: '가게를 보고 있다', phone: '전화하고 있다', work: '일하고 있다', watch: '텔레비전을 보고 있다', carry: '짐을 나르고 있다', cry: '울고 있다' };
const NEED: Record<string, string> = { hungry: '배가 고프다', thirsty: '목이 마르다', tired: '졸리다', toilet: '화장실에 가고 싶다', cold: '춥다', hot: '덥다', ill: '아프다', hurt: '다쳤다', lonely: '심심하다', dirty: '손이 더럽다', scared: '무섭다' };
const ROOM: Record<string, string> = { mine: '아이 방', kitchen: '부엌', living: '거실', bathroom: '화장실', 'bedroom:0': '엄마 아빠 방', 'bedroom:1': '할머니 방' };
const SKY: Record<string, string> = { clear: '맑음', fair: '맑음', overcast: '흐림', drizzle: '이슬비', rain: '비', storm: '천둥과 비', snow: '눈', fog: '안개', dust: '황사' };
export const hour = (h: number): string => { const a = Math.floor(h), m = Math.floor((h % 1) * 6) * 10; return `${a < 5 ? '새벽' : a < 12 ? '아침' : a < 18 ? '낮' : a < 21 ? '저녁' : '밤'} ${a % 12 || 12}시${m ? ` ${m}분` : ''}`; };

/** Children of the class who joined later have no page of their own in people.ts: their temper says how they talk. */
const known = (r: Role): (typeof PEOPLE)[Role] | null => { if (PEOPLE[r]) return PEOPLE[r]; const c = CAST[r]; if (!c || c.age > 12) return null; const t = c.temper, how = [(t.curious ?? 0) > 0.5 ? '궁금한 게 많아 자꾸 묻는다' : '', (t.proud ?? 0) > 0.4 ? '자랑을 잘한다' : '', (t.calm ?? 0) < -0.4 ? '들떠서 빨리 말한다' : (t.calm ?? 0) > 0.5 ? '차분하고 느릿하다' : '', (t.warm ?? 0) > 0.5 ? '친구를 잘 챙긴다' : ''].filter(Boolean).join('. '); return { name: c.given, level: 'banmal', manner: `유치원 친구, ${Math.floor(c.age)}살 ${c.sex === 'f' ? '여자' : '남자'}아이. ${how || '수더분하다'}. 아이들 반말로 짧게.` }; };
/** 우리 아들, 우리 딸: what a mother says a hundred times a day. */
const dress = <T extends { manner: string }>(sim: Sim, p: T): T => ({ ...p, manner: p.manner.replace('{아이}', sim.player.sex === 'f' ? '딸' : '아들') });
/** Everything true and worth knowing about this moment, in Korean, for a model. Nothing in it is made up. */
export function askOf(sim: Sim, h: Heard, all: { ear: Ear; gap: number }[], deeds: (e: Ear) => string[], knows: (e: Ear) => string[], memory: (e: Ear[]) => string[]): Ask {
  const me = sim.player, days = sim.service('days'), house = sim.service('house'), d = dateOf(sim.now), sky = SKY[sim.service('weather').now().sky] ?? '', used = new Set<string>(), room = me.place === house.home ? ROOM[house.roomAt(me.pose) ?? ''] : '';
  const where = me.place === house.home ? `집 ${room ?? ''}` : me.place ? `${sim.place(me.place).name.text} 안` : '길 위'; const things = sim.service('hands').near().filter(t => !t.id.startsWith('p:')).slice(0, 5).map(t => t.name.text), held = sim.carried(PLAYER).map(i => sim.itemTypes.get(i.type)?.name.text).filter(Boolean);
  const nameOf = (e: Ear): string => { const r = roleOf(e), k = r && known(r); if (k) return k.name; const p = sim.people.get(e as PersonId); if (!p) return '콩이'; const y = (sim.now - p.born) / YEAR; return y < 13 ? '동네 아이' : p.sex === 'f' ? (y >= 62 ? '동네 할머니' : '동네 아줌마') : y >= 62 ? '동네 할아버지' : '동네 아저씨'; };
  const voices = all.slice(0, 4).map(({ ear, gap }): Voice => { const p = sim.people.get(ear as PersonId)!, r = roleOf(ear), years = (sim.now - p.born) / YEAR; let name = nameOf(ear); for (let i = 2; used.has(name); i++) name = `${nameOf(ear)} ${i}`; used.add(name); return { id: ear, ...dress(sim, (r && known(r)) || stranger(p.sex, years, p.job ? sim.lang.words(p.job.role)[0]?.lemma ?? '' : '')), name, years, gap, meant: ear === h.ear && h.meant, doing: ACT[p.doing.act] ?? '서 있다', deeds: deeds(ear), facts: knows(ear) }; });
  const line = (s: Said) => `${s.by === PLAYER ? me.name.given : nameOf(s.by)}: ${s.text}`;
  const seen = sees(sim, new Set(all.slice(0, 4).map(x => x.ear)), nameOf), asked = pending(sim, h.before, all.map(x => x.ear));
  return {
    child: { name: me.name.given, age: days.age(), sex: me.sex }, scene: [`${where}. ${d.month}월, ${SEASON[Math.floor((d.month % 12) / 3)]}. ${DAYS[d.weekday]}요일 ${hour(d.hours)}, ${sky}. ${days.scene().name.text}.`, ...(seen ? [`아이가 보는 쪽에 ${seen}${josa(seen, '이').slice(seen.length)} 있다.`] : []), ...(things.length ? [`아이 손이 닿는 곳에 ${[...new Set(things)].join(', ')}.`] : []), ...(held.length ? [`아이가 ${held.join(', ')} 들고 있다.`] : [])],
    voices, ...(asked ? { asked: line(asked) } : {}), talk: h.before.filter(s => sim.now - s.at < 1200).slice(-5).map(line), text: h.said.text, loud: h.said.loud, memory: memory(all.map(x => x.ear)), needs: sim.service('needs').all().filter(n => n.level >= 0.5).sort((a, b) => b.level - a.level).slice(0, 2).map(n => NEED[n.id]),
  };
}
/** Somebody further off whom the child is looking at: 저 사람 누구야? */
function sees(sim: Sim, known: Set<Ear>, nameOf: (e: Ear) => string): string { const me = sim.player, l = [...sim.people.values()].filter(p => p.id !== PLAYER && !known.has(p.id) && p.died === undefined && p.doing.act !== 'gone' && p.place === me.place && Math.abs(p.pose.x - me.pose.x) < 25 && Math.abs(turn(me.pose.yaw, Math.atan2(p.pose.x - me.pose.x, p.pose.z - me.pose.z))) < 0.6).map(p => ({ p, d: dist(p.pose, me.pose) })).filter(x => x.d < 25).sort((a, b) => a.d - b.d); return l[0] ? nameOf(l[0].p.id) : ''; }
/** The question to the child that is still open: the last thing asked of it by somebody still there, unless it has answered since. About twenty seconds. */
export function pending(sim: Sim, before: Said[], here: Ear[]): Said | null { for (let i = before.length - 1; i >= 0; i--) { const s = before[i]; if (sim.now - s.at > 220 || s.by === PLAYER) return null; if (s.to === PLAYER && /\?/.test(s.text)) return here.includes(s.by) ? s : null; } return null; }
export const around = (sim: Sim, reach: number, first?: Ear) => [...sim.people.values()].filter(p => p.id !== PLAYER && p.died === undefined && !['gone', 'sleep'].includes(p.doing.act) && p.place === sim.player.place && near(p.pose, sim.player.pose) < reach).map(p => ({ ear: p.id as Ear, gap: dist(p.pose, sim.player.pose) })).sort((a, b) => Number(b.ear === first) - Number(a.ear === first) || a.gap - b.gap);
