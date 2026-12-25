import { dist } from '../../core';
import { ID, type Role } from '../contract';
import { crew, field, minded, there, to } from './outing';
import { has, idea, kind, no, type Drama, type Stage } from './story';

const RUN: Role[] = ['doyun', 'jiho', 'seoa', 'yuna'], A = -8.500, B = 8.500, X = (i: number) => -4.500 + i * 2.300, dry = (s: Stage, days: number) => [9.5, 12].every(h => s.sim.service('weather').at((Math.floor(s.sim.now / 86400) + days) * 86400 + h * 3600).rain < 0.05);
const line = (s: Stage) => dist(s.me.pose, { ...field(s, 5, A) });
/** 운동회: blue against white, a race on real legs, a rope that is pulled with the voice. Will Dad come? That depends on whether he was asked. */
export const sports: Drama = {
  id: 'sports', wants: s => (s.today >= 9 && s.weekday < 4 && dry(s, 1) ? 1.3 : 0),
  step(s) {
    if (!s.awake) return; const day = s.today > s.run.day; if (['walk', 'line', 'race', 'rest', 'rope'].includes(s.beat)) minded(s, s.hour < 14.6);
    if (s.beat === 'start' && !day && s.hour > 18.4 && s.near('father', 6) && !s.air.busy()) { s.to('eve'); s.tell('father', [['내일 운동회라며? 청군이야, 백군이야?', 'Sports day tomorrow, I hear? Are you Blue or White?', 'cheer'], ['아빠는… 회사에 일이 좀 있는데.', 'I’ve… got rather a lot on at work, though.', 'shrug']]); s.page(0.6, '내일은 운동회다. 아빠가 올까?', 'Tomorrow is sports day. Will Dad come?', { sky: 'moon', who: ['me', 'father'], what: ['flag'] }, 'sports.eve'); }
    if (day && (s.beat === 'start' || s.beat === 'eve') && s.hour > 9.9) { if (s.today > s.run.day + 1) return s.end('missed'); s.to('walk'); s.days.note('outing', s.today); crew(s).forEach((r, i) => to(s, r, i ? X(i - 1) : 7, A - (i ? 0 : 1.5), 'stand', false, 0)); if (s.near('teacher', 16)) s.tell('teacher', [['오늘은 운동회 날! 다 같이 놀이터로 가요!', 'It’s sports day! Everyone to the playground!', 'cheer', { loud: 'shout' }]]); }
    if (s.beat === 'walk' && there(s, 13) && s.near('teacher', 18) && s.near('doyun', 20)) { s.to('line'); if (s.data.dad) s.hold('father', { at: field(s, -8, 2, Math.PI / 2), act: 'stand' }, 84); s.tell('teacher', [['달리기 할 사람은 하얀 줄에 서요!', 'Runners, come and stand on the white line!', 'point', { loud: 'shout' }]]); s.tell('doyun', [['내가 일 등 할 거야. 나 진짜 빨라.', 'I’m going to win. I’m really fast.']]); }
    if (s.beat === 'line' && line(s) < 2.6 && !s.telling && !s.air.busy()) { if (s.once('ready')) s.tell('teacher', [['준비…', 'Ready…', 'point', { loud: 'shout' }], ['땅!', 'Go!', 'cheer', { loud: 'shout', wait: 1.1 }]], () => { s.to('race'); s.data.t0 = s.sim.tick; RUN.forEach((r, i) => to(s, r, X(i), r === 'yuna' ? 0 : B, 'stand', r !== 'yuna', 0)); }); }
    if (s.beat === 'race') { const t = s.sim.tick - Number(s.data.t0), z = field(s, 0, B).z;
      if (t > 60 && s.once('fall')) { to(s, 'yuna', X(3), -2, 'floorplay', true); s.tell('yuna', [['아야!', 'Ow!', 'cry', { loud: 'shout' }]]); if (s.data.dad) s.tell('father', [[`${s.s} 이겨라! 이겨라!`, `Go, ${s.given}! Go!`, 'cheer', { loud: 'shout' }]]); }
      if (!s.data.helped && s.near('yuna', 1.6) && t > 80 && t < 1400 && s.once('stop')) s.tell('yuna', [['…먼저 가. 난 못 뛰겠어.', '…You go on. I can’t run.', 'cry']]);
      if (s.data.helped) s.hold('yuna', { follow: 'player', act: 'stand', run: true }, 86);
      if (z - s.me.pose.z < 1.2 && Math.abs(s.me.pose.x - field(s, 0, 0).x) < 12) { const ahead = RUN.filter(r => r !== 'yuna' && field(s, 0, B).z - s.sim.person(ID[r]).pose.z < 1).length; finish(s, s.data.helped ? 'together' : ahead === 0 ? 'first' : 'ran', ahead + 1); } else if (t > 1800) finish(s, 'walked', 5); }
    if (s.beat === 'rest' && s.mins > 12 && !s.telling && there(s, 16)) { s.to('rope'); s.data.pull = 0; s.data.t0 = s.sim.tick; const l = crew(s).slice(1); l.forEach((r, i) => to(s, r, (i % 2 ? 1 : -1) * (2.500 + i * 0.700), 0, 'stand', false, i % 2 ? -Math.PI / 2 : Math.PI / 2)); s.tell('teacher', [['이번엔 줄다리기! “영차, 영차!” 크게 외쳐요!', 'Now for the tug of war! Shout “Heave! Heave!” as loud as you can!', 'cheer', { loud: 'shout' }]]); s.tell('jiho', [['우리 팀이다! 영차!', 'You’re on our team! Heave!', 'cheer', { loud: 'shout' }]]); }
    if (s.beat === 'rope') { const p = (s.data.pull = Number(s.data.pull) - 0.012); if (p > 1 || s.sim.tick - Number(s.data.t0) > 1300) { const won = p > 0.45; s.tell('teacher', [[won ? '청군이 이겼어요! 만세!' : '백군이 이겼어요! 청군도 정말 잘했어요!', won ? 'Blue wins! Hurray!' : 'White wins! And well pulled, Blue!', 'cheer', { loud: 'shout' }]]); s.page(won ? 0.88 : 0.7, won ? '줄다리기에서 이겼다! 목이 아프다. 영차!' : '줄다리기에서 졌다. 손이 빨갛다.', won ? 'We won the tug of war! My throat hurts. Heave!' : 'We lost the tug of war. My hands are red.', { sky: 'sun', who: ['me', 'jiho', 'doyun'], what: ['rope'], mood: won ? 'proud' : 'glad' }, 'sports.rope'); s.grow(0.06); s.end(String(s.data.how ?? 'pulled')); } }
    if (day && s.hour > 14.9) s.end(String(s.data.how ?? 'missed'));
  },
  hear(h, who, s) {
    if (s.beat === 'eve' && who === 'father' && !s.data.dad) { if (has(h, /와\b|와요|올\s?거|꼭|보고|come/i) || kind(h, 'want', 'command', 'love', 'permission')) return s.answer([['…알았어. 꼭 갈게. 새끼손가락 걸고 약속!', '…All right. I’ll be there. Pinky promise!', 'nod'], [`대신 ${s.s}도 끝까지 뛰기다?`, `And you’ll run right to the end, won’t you?`]], () => { s.data.dad = 1; s.days.note('father.promised_sports'); }); if (kind(h, 'yes') || has(h, /청군|백군/)) return s.answer([['청군? 청군이 최고지!', 'Blue? Blue’s the best!', 'cheer']]); if (no(h)) return s.answer([['그래, 다음엔 꼭 갈게.', 'All right. Next time for sure.', 'pat']]); }
    if (s.beat === 'rope' && has(h, /영차|이겨|힘|당겨|heave|pull/i)) { if (s.data.heave !== h.said.id) { s.data.heave = h.said.id; s.data.pull = Number(s.data.pull) + (h.said.loud === 'shout' ? 0.34 : 0.2); } return who === 'jiho' || who === 'teacher' ? s.answer([['영차!', 'Heave!', 'cheer', { loud: 'shout' }]]) : null; }
    if (s.beat === 'race' && who === 'yuna' && s.data.fall && !s.data.helped) return s.answer([['…같이? 응. 같이 가.', '…Together? Yes. Let’s go together.', 'nod']], () => { s.data.helped = 1; s.grow(0.1); }); return null;
  },
  waits: s => (s.beat === 'eve' && !s.data.dad ? 'father' : null),
  did(e, s) { if (s.beat === 'race' && /yuna/.test(e.thing) && s.data.fall) s.data.helped = 1; },
  ideas(s) { if (s.beat === 'eve' && s.near('father', 6) && !s.data.dad) return [idea('아빠, 꼭 와!', 'Please come, Dad!', 1, 'want', 'father'), idea('나 청군이야!', 'I’m on the Blue team!', 0.94, 'tell', 'father')]; if (s.beat === 'race' && s.data.fall && !s.data.helped && s.near('yuna', 4)) return [idea('괜찮아? 같이 뛰자', 'Are you OK? Let’s run together', 1.02, 'help', 'yuna')]; if (s.beat === 'rope') return [{ ...idea('영차! 영차!', 'Heave! Heave!', 1.05, 'sound'), loud: 'shout' as const }, { ...idea('청군 이겨라!', 'Go, Blue!', 1.04, 'sound'), loud: 'shout' as const }]; return []; },
  hope: s => (s.beat === 'eve' || s.beat === 'start' ? { text: s.data.dad ? '내일 운동회! 아빠도 온다!' : '내일은 운동회다!', en: s.data.dad ? 'Sports day tomorrow, and Dad’s coming!' : 'Tomorrow is sports day!' } : null),
  after(s) { if (s.beat !== 'together' || !s.near('doyun', 5) || s.air.busy()) return s.beat !== 'together'; s.tell('doyun', [['야. 어제 유나 도와준 거, 좀 멋있었어.', 'Hey. Helping Yuna yesterday. That was kind of cool.', 'shrug']]); return true; },
};
function finish(s: Stage, how: 'together' | 'first' | 'ran' | 'walked', place: number): void {
  s.data.how = how; s.to('rest'); s.free('yuna'); to(s, 'yuna', X(3), B, 'stand'); s.grow(0.1); const P = { sky: 'sun' as const, what: ['flag' as const], mood: 'proud' as const };
  if (how === 'together') { s.tell('teacher', [['둘이 같이 들어왔어요! 모두 박수!', 'They’ve come in together! A big hand for both of them!', 'clap', { loud: 'shout' }]]); s.page(1, '유나가 넘어졌다. 손잡고 같이 뛰었다. 꼴찌인데 박수를 제일 많이 받았다.', 'Yuna fell down. We held hands and ran together. We came last and got the most claps.', { ...P, who: ['me', 'yuna', ...(s.data.dad ? ['father' as const] : [])] }, 'sports'); }
  else if (how === 'first') { s.tell('doyun', [['…졌다. 너 왜 이렇게 빨라?', '…You beat me. How are you so fast?']]); s.page(1, '달리기에서 일 등 했다! 바람 소리가 났다.', 'I came first in the race! I could hear the wind.', { ...P, who: ['me', 'doyun', ...(s.data.dad ? ['father' as const] : [])] }, 'sports'); }
  else { s.tell('jiho', [['끝까지 뛰었다! 하이파이브!', 'You ran all the way! High five!', 'cheer']]); s.page(0.9, `달리기에서 ${['', '일', '이', '삼', '사', '오'][place]} 등 했다. 숨이 찼다. 재미있었다.`, `I came number ${place} in the race. I was out of breath. It was fun.`, { ...P, who: ['me', 'jiho', ...(s.data.dad ? ['father' as const] : [])] }, 'sports'); }
  if (s.data.dad) s.tell('father', [[`우리 ${s.s} 최고! 아빠가 다 봤어!`, `That’s my ${s.given}! I saw the whole thing!`, 'cheer', { loud: 'shout' }]]);
}
