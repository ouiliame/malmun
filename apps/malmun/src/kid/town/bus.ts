import { dist, PLAYER, type PersonId, type Vehicle } from '../../core';
import { ID, roleOf, type Answer, type Heard, type Role } from '../contract';
import { idea, L, say, text, type Town } from './kit';
import { goal } from './where';

const MAN: PersonId = 'p:town.busman', GRAN: PersonId = 'p:town.busgran', COUNT = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'], NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** Under six rides free. There is a driver, an old lady who wants to know where you are going, and whoever was holding your hand gets on too. */
export function bus(t: Town): void {
  const { sim } = t, drive = () => sim.service('move').vehicleOf(PLAYER), T = () => sim.service('traffic'); let on: string | null = null, mate: PersonId | null = null, since = 0, asked = false, down: number | null = null, told = false;
  /** So many metres left of the middle, so many forward. The child has the window seat. */
  const seat = (v: Vehicle, who: PersonId, left: number, forward: number) => { const p = sim.person(who), s = Math.sin(v.pose.yaw), c = Math.cos(v.pose.yaw); Object.assign(p.pose, { x: v.pose.x + c * left + s * forward, z: v.pose.z - s * left + c * forward, y: v.pose.y + 0.75, yaw: v.pose.yaw }); p.place = null; p.floor = 0; if (p.doing.vehicle !== v.id) { sim.service('move').stop(who); p.doing = { act: 'sit', since: sim.now, vehicle: v.id }; } };
  const hold = (r: Role | null, yes: boolean) => { if (r) t.days.hold(r, 'town.bus', yes ? { act: 'stand' } : null, 90); };
  t.aboard = who => { const v = drive(); if (!v?.startsWith('v:bus')) return; mate = who; hold(roleOf(who), true); };
  const nearest = (what: string): number | null => { const g = goal(t, what), S = T().buses.stops; if (!g || !S.length) return null; let b = 0; S.forEach((s, i) => { if (dist(s.pose, g.at) < dist(S[b].pose, g.at)) b = i; }); return b; };
  const answer = (h: Heard): Answer | null => {
    const x = h.said.text, g = goal(t, x), i = g ? nearest(x) : null, a = on ? T().agents.of(on as Vehicle['id']) : null; if (g && i !== null && a) { const S = T().buses.stops, n = ((i - a.call + S.length) % S.length) + 1; down = i; told = false; return say(L(`${g.name.text}? ${n === 1 ? '바로 다음 정거장이야.' : `${COUNT[n] ?? n} 정거장만 가면 돼.`}`, `${g.name.en[0].toUpperCase()}${g.name.en.slice(1)}? ${n === 1 ? 'It’s the very next stop.' : `Just ${NUM[n] ?? n} stops.`}`, { gesture: 'point' }), L('내릴 때 할머니가 말해 줄게. 벨은 네가 눌러!', 'I’ll tell you when. You can press the bell!')); }
    if (/그냥|타고|버스|just|ride/i.test(x)) return say(L('그냥 타 보고 싶었어? 할머니도 버스 좋아해.', 'You just wanted a ride? I like buses too.', { gesture: 'laugh' }), L('저기 봐, 창문으로 다 보여!', 'Look, you can see everything from the window!', { gesture: 'point' })); if (/몰라|비밀|know|secret/i.test(x)) return say(L('몰라? 하하, 그것도 재밌지.', 'You don’t know? Ha ha, that’s fun too.', { gesture: 'laugh' })); return null;
  };
  t.reg.on('transit.said', e => { if (e.kind === 'bus' && on && !/삐|벨/.test(e.text.text)) t.speak(MAN, L(e.text.text, e.text.en)); });

  t.reg.system({ id: 'kid.town.bus', order: 513, step(k) {
    const id = drive(), v = id?.startsWith('v:bus') ? sim.vehicles.get(id) : undefined;
    if (!v) { if (on) { on = null; for (const p of [MAN, GRAN]) sim.person(p).doing = { act: 'gone', since: sim.now }; t.forget(GRAN); if (mate) { const p = sim.person(mate), q = t.before({ ...t.me.pose }, -0.5, 0.6); Object.assign(p.pose, q, { yaw: t.me.pose.yaw }); p.place = null; p.doing = { act: 'stand', since: sim.now }; hold(roleOf(mate), false); mate = null; } } return; }
    if (on !== v.id) { on = v.id; since = k.tick; asked = false; down = null; told = false; const w = t.st.walk, with_ = [t.st.led?.who, t.st.seek.how === 'together' && t.st.seek.who ? ID[t.st.seek.who] : null, w.leg !== 'no' ? ID[w.who] : null, ID.mother, ID.father, ID.grandmother].find(p => p && t.gap(p) < 14 && sim.person(p).doing.act !== 'gone' && !sim.person(p).place); if (with_) t.aboard!(with_); t.speak(MAN, L(mate ? '어서 오세요! 꽉 잡으세요. 출발합니다!' : '어서 와! 자리에 앉아서 꽉 잡아. 출발!', mate ? 'Good morning! Hold on, please. Off we go!' : 'Hello there! Sit down and hold on tight. Off we go!')); }
    /* The rows are those of src/kid/look/bus.ts. */ seat(v, MAN, 0.62, 3.5); seat(v, GRAN, -0.62, -1.9); if (mate) seat(v, mate, 0.62, -1.9);
    if (sim.skipping || k.tick % 20 || t.air.busy()) return; if (!asked && k.tick - since > 100) { asked = true; t.ask(GRAN, [L(mate ? '아이고, 귀여워라. 어디 가니?' : '아가, 혼자 탔어? 어디 가니?', mate ? 'Aren’t you sweet. Where are you off to?' : 'All by yourself, little one? Where are you off to?', { gesture: 'wave' })], [idea('바다 보러 가요!', 'I’m going to see the sea!', 'go', 1), idea('시장 가요', 'To the market', 'go', 0.99), idea('기차역이요', 'To the station', 'go', 0.98), idea('그냥 타고 싶었어요', 'I just wanted a ride', 'tell', 0.97)], answer, undefined, 40); return; }
    const a = T().agents.of(v.id); if (down !== null && a && a.call === down && !told && v.speed > 1) { told = true; t.speak(GRAN, L('다음이야, 다음! 벨 눌러 봐!', 'It’s the next one! Go on, press the bell!', { gesture: 'point' })); }
  } });
  /** What a child calls the buttons of a bus. */
  t.buses = { board: { climb: text('버스 타기', 'Get on the bus') }, bell: { push: text('벨 누르기', 'Press the bell') }, off: { use: text('버스에서 내리기', 'Get off the bus') }, stop: () => T().buses.stops.some(s => t.gap(s.pose) < 14) };
}
