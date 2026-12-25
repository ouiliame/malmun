import { dateOf, dist, PLAYER, YEAR } from '../../core';
import { ID, type Answer, type Heard } from '../contract';
import { goal } from '../town/where';
import type { Home, Say } from './home';
import type { Kin } from './state';

export type Grown = Exclude<Kin, 'sibling'>;
const NAME: Record<Grown, [string, string]> = { mother: ['엄마', 'Mum'], father: ['아빠', 'Dad'], grandmother: ['할머니', 'Grandma'] };
/** Lines are written for the mother; the others say them of themselves. */
export const own = (who: Grown, l: Say): Say => (who === 'mother' ? l : [l[0].replace(/엄마/g, NAME[who][0]), l[1], l[2]]);
const ate = (w: string, a: string, b: string) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? a : b);
/** 네 시 이십 분: hours in Korean numbers, minutes in the other kind, to the nearest five. */
export function clock(hours: number): [string, string] { const m = Math.round((hours * 60) / 5) * 5, h = Math.floor(m / 60) % 24, n = m % 60, S = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'], t = Math.floor(n / 10), o = n % 10, H = ['열두', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한'][h % 12]; return [`${H} 시${n ? (n === 30 ? ' 반' : ` ${t > 1 ? S[t] : ''}${t ? '십' : ''}${S[o]} 분`) : ''}`, `${h % 12 || 12}${n ? `:${String(n).padStart(2, '0')}` : ' o’clock'}`]; }
const DAYS = ['월', '화', '수', '목', '금', '토', '일'], EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/** Real answers to what a child asks a grown-up about themselves, the day and the hour. The simulation knows them; nobody has to make anything up. */
export function facts(h: Home, who: Grown, t: string): Say[] | null {
  const [ko, en] = NAME[who], p = h.person(who), d = dateOf(h.sim.now), act = p.doing.act, me = (l: Say): Say[] => [own(who, l)], bare = t.replace(/[\s!?.,~]/g, ''), other = (['mother', 'father', 'grandmother'] as const).find(k => k !== who && t.includes(NAME[k][0])), own_ = !other;
  if (/몇\s?살|나이|how old/i.test(t)) return own_ && !/가온|콩이|지호|나\s?(는|몇)/.test(t) ? [{ mother: ['엄마? 서른네 살.', 'Me? Thirty-four.'], father: ['아빠? 서른일곱 살! 많지?', 'Me? Thirty-seven! That’s a lot, isn’t it?', { gesture: 'laugh' }], grandmother: ['할머니? 예순여덟. 엄청 많지?', 'Me? Sixty-eight. That’s ever so many, isn’t it?', { gesture: 'laugh' }] }[who] as Say, [`우리 ${h.soft}${/[가-힣]/.test(h.soft) ? (h.soft.charCodeAt(h.soft.length - 1) - 0xac00) % 28 ? '은' : '는' : '는'} 몇 살이지?`, 'And how old are you?']] : /가온/.test(t) ? [['가온이? 두 살. 아직 아기야.', 'Gaon? He’s two. Still a baby.']] : /콩이/.test(t) ? [['콩이도 두 살. 강아지는 빨리 커.', 'Kong’s two as well. Dogs grow up fast.']] : [[`너? ${['', '', '', '', '', '다섯', '여섯'][Math.floor((h.sim.now - h.me.born) / YEAR)] ?? '여섯'} 살이지!`, 'You? You know that!', { gesture: 'laugh' }]];
  if (/이름이?\s?(뭐|뭔|뭘)|이름은\?|your name/i.test(t)) return /콩이|강아지/.test(t) ? [['콩이지! 콩처럼 까매서 콩이.', 'He’s Kong, of course! “Kong” is a bean: he was as small as one.']] : [[`${ko} 이름? ${p.name.family}${p.name.given}. 너는 ${h.full}.`, `My name? ${p.name.latin}. And you’re ${h.en}.`]];
  if (/무슨\s?요일|며칠|what day/i.test(t)) return [[`오늘? ${DAYS[d.weekday]}요일이지. ${d.weekday < 5 ? '유치원 가는 날!' : '유치원 안 가는 날!'}`, `Today? ${EN[d.weekday]}. ${d.weekday < 5 ? 'A kindergarten day!' : 'No kindergarten!'}`]];
  if (/몇\s?시|what time/i.test(t)) { const [a, b] = clock(d.hours); return [[`어디 보자… ${a}이네.`.replace(/시이네/, '시네'), `Let’s see… it’s ${b}.`]]; }
  if (/언제\s?(와|오|들어)|when.*(home|back|come)/i.test(t)) { const k = other ?? (/동생|가온/.test(t) ? null : who); if (!k) return null; if (h.about(k)) return k === who ? me(['엄마 여기 있잖아! 어디 안 가.', 'But I’m right here! I’m not going anywhere.']) : [[`${NAME[k][0]}? 집에 ${k === 'grandmother' ? '계시잖아' : '있잖아'}!`, `${NAME[k][1]}? At home already!`]]; return [k === 'father' ? ['아빠? 저녁 먹을 때 와. 여섯 시 반쯤.', 'Dad? He comes at dinner time. About half past six.'] : [`${NAME[k][0]}? 금방 ${k === 'grandmother' ? '오셔' : '와'}.`, `${NAME[k][1]}? Any minute.`]]; }
  if (other) return null;
  if (/뭐\s?먹(어|고|냐)|what.*eating/i.test(t) && !/(먹을래|먹을까)/.test(t)) { const x = act === 'eat' && h.st.table?.dishes.filter(q => q.left > 0 && !q.veg)[0]; return x ? [[`${ate(x.text, '이랑', '랑')} 밥 먹지. 한입 줄까?`, `Rice and ${x.en}. Do you want a bite?`]] : me(['엄마? 아무것도 안 먹는데? 왜, 배고파?', 'Me? I’m not eating anything. Why, are you hungry?']); }
  if (/뭐\s?(해|하고\s?있|하는\s?거|하세요|해요)|뭐해|what.*doing/i.test(t)) { const D: Record<string, Say> = { cook: ['엄마? 밥하지. 냄새 좋지?', 'Me? Cooking. Doesn’t it smell good?'], chop: ['엄마? 콩나물 다듬지. 같이 할래?', 'Me? Trimming bean sprouts. Want to help?'], wash: who === 'father' ? ['아빠? 세수하지. 어푸어푸!', 'Me? Washing my face. Splish, splosh!'] : ['엄마? 빨래하지. 양말 짝 찾아 줄래?', 'Me? The washing. Will you find the pairs of socks?'], read: ['엄마? 책 보지. 너도 볼래?', 'Me? Reading. Want to look?'], eat: ['엄마? 밥 먹지. 너도 아, 해 봐.', 'Me? Eating. Open wide, you too.'], floorplay: ['가온이랑 놀지. 너도 이리 와!', 'Playing with Gaon. Come and join us!'], walk: ['엄마? 너 따라가지!', 'Me? I’m following you!'], run: ['엄마? 너 따라가지!', 'Me? I’m following you!'], squat: ['엄마? 너 보고 있지.', 'Me? Looking at you.'] }; return me(D[act] ?? ['엄마? 잠깐 쉬고 있어. 이리 와, 옆에 앉아.', 'Me? Having a little rest. Come and sit by me.']); }
  if (/^((엄마|아빠|할머니),?\s*)?(지금\s?)?어디\s?(가|가요|가세요|갔다\s?왔어)\s*[?!.~]*$/.test(t.trim())) return who === 'father' && h.days.scene().id === 'breakfast' && d.weekday < 5 ? [['아빠? 회사 가지. 배 고치러! 저녁에 올게.', 'Me? To work, to mend boats! I’ll be back this evening.']] : me(h.in ? ['엄마? 부엌에. 금방 와.', 'Me? To the kitchen. Back in a second.'] : ['엄마? 너랑 같이 가지.', 'Me? Wherever you’re going.']);
  if (/왜\s?울|why.*crying/i.test(t)) return me(['엄마? 안 울어. 하품했어.', 'Me? I’m not crying. I yawned.', { gesture: 'laugh' }]);
  if (/(여기|나\s?여기)|^(엄마|아빠|할머니)(는|은)?\??$/.test(bare) && /\?/.test(t)) return me(['엄마 여기 있지!', 'I’m right here!', { gesture: 'wave' }]);
  if (/왜/.test(t)) return why(who, t); return null;
}
function why(who: Grown, t: string): Say[] {
  if (/하늘/.test(t)) return [who === 'father' ? ['햇빛 속에 파란색이 숨어 있거든. 진짜야!', 'There’s blue hidden inside the sunlight. Honest!', { gesture: 'point' }] : ['하늘이 왜 파랄까? 우리 이따 아빠한테 물어보자. 아빠는 알걸?', 'Why is the sky blue? Let’s ask Dad later. I bet he knows.']]; if (/비\s?(와|오)|비가/.test(t)) return [['구름이 물을 많이 먹어서 무거워졌대. 그래서 쏴아!', 'The clouds drank so much water they got heavy. So, whoosh!']]; if (/밤|깜깜|어두/.test(t)) return [['해님도 코 자러 갔으니까.', 'Because the sun’s gone to bed too.']];
  if (/먹|밥|김치|시금치|당근|콩/.test(t)) return [['그래야 키가 쑥쑥 크지!', 'So that you’ll grow big and tall!']]; if (/자야|자\?|잠/.test(t)) return [['자는 동안 키가 크거든. 쑥쑥!', 'You grow while you’re asleep. Up and up!']]; if (/씻|목욕|치카|양치|이\s?닦/.test(t)) return [['세균이 싫어하거든. 뽀득뽀득!', 'Germs hate it. Squeaky clean!']]; if (/유치원/.test(t)) return [['친구들이 기다리니까. 지호도 있고.', 'Because your friends are waiting. Jiho’s there too.']];
  return [own(who, ['글쎄, 왜 그럴까? 너는 어떻게 생각해?', 'Well, why do you think?'])];
}

/** Something a child feels or tells, which is neither a wish nor a need: said back, and then seen to. */
export function felt(h: Home, who: Grown, e: Heard): Answer | null {
  const t = e.said.text, g = e.said.gist, A = (then: (() => void) | null, ...l: Say[]): Answer => ({ ...h.answer(...l.map(x => own(who, x))), ...(then ? { then } : {}) }), not = /안\s?[가-힣]|지\s?않/.test(t), ease = (n: 'scared' | 'hurt' | 'tired' | 'lonely', by: number) => () => h.sim.service('needs').ease(n, by, who);
  if (/괴물|귀신|유령|monster|ghost/i.test(t) && !/놀이|할래/.test(t)) return A(ease('scared', 0.7), ['괴물? 어디, 엄마가 볼게.', 'A monster? Where? Let me look.', { gesture: 'comfort' }], ['…아무도 없네! 콩이가 지켜 줄 거야.', '…Nobody there! Kong will keep you safe.', { gesture: 'pat' }]);
  if (/악몽|무서운\s?꿈|나쁜\s?꿈|nightmare|bad dream/i.test(t)) return A(ease('scared', 0.8), ['무서운 꿈 꿨어? 이리 와.', 'You had a bad dream? Come here.', { gesture: 'hug' }], ['꿈은 다 갔어. 엄마 여기 있어.', 'It’s gone now. I’m right here.']);
  if (/쏟|엎질|흘렸|spill/i.test(t)) return A(null, ['어머, 쏟았어? 괜찮아, 닦으면 돼.', 'Oops, it spilt? Never mind, we’ll wipe it up.', { gesture: 'pat' }], ['옷은 안 젖었어?', 'Your clothes aren’t wet?']);
  if (/배\s?불러|배부르|다\s?먹었|\bfull\b/i.test(t) && !not) return h.st.table ? A(() => h.days.grow('saying_enough', 0.01), ['배불러? 그럼 그만 먹어도 돼.', 'Full? You can stop, then.'], ['“잘 먹었습니다!” 하고 일어나자.', 'Say thank you for the food, and up you get.']) : A(null, ['배불러? 배가 볼록하네. 통통!', 'Full? Look at that round tummy. Tap, tap!', { gesture: 'laugh' }]);
  if (/눈.*(따가|매워|아파|들어갔)/.test(t)) return A(null, ['눈 따가워? 비비지 말고.', 'Do your eyes sting? Don’t rub them.', { gesture: 'comfort' }], ['자, 수건으로 톡톡. 이제 괜찮지?', 'Here, dab, dab with the towel. Better now?']);
  if (/뜨거|\bhot\b/i.test(t) && !not && g.thing !== 'feeling.hot') { const wet = /물/.test(t) || !!h.st.bath; return A(null, [wet ? '물이 뜨거워? 찬물 조금 넣자. 됐다!' : '뜨거워? 후후 불어 줄게. 후, 후.', wet ? 'The water’s hot? A little cold, then. There!' : 'Is it hot? I’ll blow on it. Foo, foo.'], [wet ? '이제 딱 좋지?' : '이제 먹어 봐. 천천히.', wet ? 'Just right now?' : 'Try it now. Slowly.']); }
  if (/매워|spicy/i.test(t) && !not) return A(() => h.hand(who, 'water'), ['매워? 자, 물! 꿀꺽꿀꺽.', 'Is it spicy? Here, water! Gulp, gulp.', { gesture: 'give' }]);
  if (/오\s?분만|5분|더\s?(잘래|자고|자면|잘\s?거)|조금만\s?더|이따가\s?일어|five more|sleep more/i.test(t) && ['wake', 'breakfast'].includes(h.days.scene().id)) return A(() => { h.st.next = h.sim.tick + 30 * 20; }, ['오 분만 더? 그래, 딱 오 분만이다.', 'Five more minutes? All right, five and no more.', { gesture: 'pat' }]);
  if (/무거워|heavy/i.test(t) && !not) return A(null, ['무거워? 같이 들자. 영차!', 'Is it heavy? Let’s carry it together. Heave-ho!']);
  if (/(신발|옷|바지|잠바|잠옷|양말).*(작아|커|크|꽉)|(작아|안\s?맞아)/.test(t)) return A(null, [/커|크/.test(t) ? '커? 금방 클 거야. 소매 접어 줄게.' : '작아? 벌써 이만큼 컸네! 새로 사러 가야겠다.', /커|크/.test(t) ? 'Too big? You’ll grow into it. I’ll turn the sleeves up.' : 'Too small? Look how you’ve grown! We’ll have to buy new ones.']);
  if (/손\s?(잡아|줘|잡고)|hold.*hand/i.test(t)) return A(() => { if (!h.in) h.stroll(who); }, ['손? 자, 꼭!', 'My hand? Here, tight!', { gesture: 'give' }]);
  if (/달리기|시합|race/i.test(t)) return h.in ? A(null, ['집에서는 살금살금! 밖에 나가면 하자.', 'Tiptoes in the house! We’ll race outside.']) : who === 'grandmother' ? A(null, ['할머니는 무릎이 아파서 못 뛰어. 네가 뛰어 봐, 내가 셀게! 하나, 둘, 셋!', 'My knees won’t let me. You run and I’ll count! One, two, three!', { gesture: 'clap' }]) : A(() => h.stroll(who, true), ['좋아! 엄마 잡아 봐라! 준비, 땅!', 'You’re on! Catch me if you can! Ready, go!', { gesture: 'cheer' }]);
  if (/유치원/.test(t) && /재미\s?없|싫|안\s?갈|가기/.test(t)) return A(null, ['유치원 가기 싫어? 무슨 일 있었어?', 'You don’t want to go to kindergarten? Did something happen?', { gesture: 'comfort' }], ['엄마한테 말해 줘. 다 들어 줄게.', 'Tell me. I’m listening.']);
  if (/내일.*안\s?가/.test(t)) return A(null, ['내일 안 가고 싶어? 왜, 무슨 일 있었어?', 'You don’t want to go tomorrow? Why, did something happen?', { gesture: 'comfort' }]);
  if (g.kind === 'praise' && !/엄마|아빠|할머니|맛있/.test(t) && (g.word || /꽃|하늘|구름|저거|이거|별|달/.test(t))) return A(null, [g.word ? `그러네, ${g.word.text} 진짜 예쁘다!` : '그러네, 진짜 예쁘다!', 'You’re right, it’s really pretty!']);
  const made = /(그림|집|로켓|탑|배|성)?[을를]?\s?(그렸|만들었|접었|쌓았)/.exec(t); if (made && !/줘/.test(t)) return A(null, [`우와, ${made[1] ? `${made[1]} ` : ''}${made[2]}어? 어디, 보여 줘!`.replace(/([렸들접쌓])(었?)어\?/, (_m, a: string, b: string) => `${a}${b}어?`), 'Wow, did you make that? Let me see!', { gesture: 'clap' }]);
  if (/^나?\s?.*(탔어|놀았어|먹었어|봤어|이겼어|찾았어)[!.~]*$/.test(t.trim()) && t.length < 24) { const w = t.trim().replace(/[!.~]+$/, '').replace(/^나(는|도)?\s/, ''); return A(null, [`${w}? 우와, 재밌었겠다!`, 'Did you? Wow, that sounds fun!', { gesture: 'laugh' }]); }
  return null;
}
/** The last word when nothing else fits: a piece of what was said, said back, never "tell me more" to somebody who has said it all. */
export function echo(h: Home, who: Grown, t: string): Say | null { const w = t.replace(/^(엄마|아빠|할머니|있잖아|나|근데)[,\s]+/g, '').replace(/[!?.~,…]+/g, ' ').trim().split(/\s+/).at(-1) ?? ''; if (!/^[가-힣]{2,7}$/.test(w) || /(요|습니다|엄마|아빠|할머니)$/.test(w)) return null; return h.pick(`echo.${who}`, [[`${w}? 그랬구나.`, 'Is that so? I see.', { gesture: 'nod' }], [`${w}? 정말?`, 'Really?'], [`음, ${w}. 알았어.`, 'Mm. All right.', { gesture: 'nod' }], [`${w}! 하하, 그래.`, 'Ha ha, right you are.', { gesture: 'laugh' }]] as Say[]); }

/** Taken there by the hand, wherever one is; and where there is no toilet, there is a tree. */
export function toilet(h: Home, who: Grown): Answer {
  const { sim } = h, S = sim.service('house'), done = () => sim.bus.emit('kid.did', { verb: 'toilet', thing: 'led' }); if (h.in) { const at = S.spot('toilet', 'bathroom')?.pose ?? S.room('bathroom'); return { ...h.answer(own(who, ['쉬 마려워? 얼른 가자, 얼른!', 'You need a wee? Quick, quick!', { gesture: 'point' }])), then: () => { if (at) h.toToilet(); else done(); } }; }
  const town = sim.service('outside').town, g = goal(town, '화장실'); if (g && dist(g.at, h.me.pose) < 90) return { ...h.answer(own(who, [`쉬 마려워? 저기 가자. 조금만 참아!`, 'You need a wee? Let’s go in there. Hold on!', { gesture: 'point' }])), then: () => { town.brought.set('family.toilet', done); town.take(ID[who], g.to, 'family.toilet'); } };
  return { ...h.answer(own(who, ['쉬 마려워? 급해? 저기 나무 뒤에서 하자.', 'You need a wee? Now? Let’s go behind that tree.', { gesture: 'point' }]), own(who, ['괜찮아, 아무도 안 봐. 엄마가 가려 줄게.', 'It’s all right, nobody’s looking. I’ll stand in the way.'])), then: done };
}
/** Going somewhere, on the way out of the door or already in the street: not only agreed to. */
export function outing(h: Home, who: Grown, e: Heard): Answer {
  const { sim } = h, town = sim.service('outside').town, t = e.said.text, g = goal(town, t), d = dateOf(sim.now), pj = h.in && (sim.service('wardrobe').worn(PLAYER)?.top?.piece ?? 'pyjama') === 'pyjama', ko = g?.name.text, en = g?.name.en, A = (then: (() => void) | null, ...l: Say[]): Answer => ({ ...h.answer(...l.map(x => own(who, x))), ...(then ? { then } : {}) }), kg = ko === '유치원';
  if (/잠옷|pyjama/i.test(t) || (pj && h.in)) return A(null, [/잠옷/.test(t) ? '잠옷 입고 갈래? 하하, 친구들이 깜짝 놀라겠다!' : ko ? `${ko} 가고 싶어? 옷부터 입고 가자.` : '나가고 싶어? 옷부터 입자.', /잠옷/.test(t) ? 'In your pyjamas? Ha ha, what a surprise for your friends!' : `You want to go ${en ? `to ${en}` : 'out'}? Clothes first.`]);
  if (d.weekday < 5 && d.hours < 9.1 && town.st.excused !== h.days.day()) return kg ? A(null, ['유치원 가고 싶어? 좋아, 신발 신고 가자!', 'You want to go to kindergarten? Good, shoes on and off we go!']) : A(() => { if (ko) town.st.promise = { what: ko, day: h.days.day() }; }, [ko ? `${ko} 가고 싶어?` : '나가고 싶어?', `You want to go ${en ? `to ${en}` : 'out'}?`], ['그럼 유치원 끝나고 가자. 약속!', 'After kindergarten, then. Promise!', { gesture: 'nod' }]);
  if (d.hours > 18.6 || d.hours < 6.5) return A(null, [ko ? `${ko}? 지금은 깜깜해.` : '지금? 밖에 깜깜해.', 'Now? It’s dark out.'], ['내일 해 뜨면 가자.', 'Let’s go when the sun’s up.']);
  if (h.in) return A(() => { h.st.out = { who, until: sim.tick + 6 * 60 * 20 }; h.hold(who, 'out', { follow: 'player', act: 'stand' }, 62); if (g && !kg) town.st.promise = { what: ko!, day: h.days.day() }; }, [ko ? `${ko} 가고 싶어? 그래, 같이 가자.` : '나가고 싶어? 그래, 같이 나가자.', `You want to go ${en ? `to ${en}` : 'out'}? All right, let’s go together.`], ['신발 신고!', 'Shoes on!']);
  if (g) return A(() => town.take(ID[who], g.to, 'family.out'), [`${ko}? 좋아, 가자! 손!`, `${en![0].toUpperCase()}${en!.slice(1)}? All right, let’s go! Hand!`, { gesture: 'give' }]);
  return A(() => h.stroll(who), ['어디로 갈까? 네가 앞장서!', 'Where shall we go? You lead the way!', { gesture: 'point' }]);
}
