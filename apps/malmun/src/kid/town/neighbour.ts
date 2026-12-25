import { dateOf, PLAYER, type PersonId, type Pose } from '../../core';
import { ID, type Answer, type Heard, type Idea } from '../contract';
import { FINDS } from './goods';
import { clock } from './common';
import { idea, L, say, after, type Town } from './kit';
import { goal, point } from './where';

const N = ID.neighbour, SCHOOL = (t: Town) => t.weekday() < 5 && t.hour() < 9.2;
/** The boards under the persimmon tree: where he sits when the sweeping is done. */
export const platform = (t: Town): Pose => { const d = t.door(t.house.next ?? t.house.home); return t.before(d, 0.72, 2.9); };
const yes = /^(응|네|예|어)(?![가-힣])|^(응응|네네|좋아|그래|할래|해\s?볼|알았|갈래|갖다)|할게|올게|\byes\b|\bok\b/i, no = /싫|안\s?(할|해|갈|돼|가|먹|맞)|아니|못|\bno\b/i;

/** Mr Choi next door, seventy-six, who has all the time in the world: sweeping, chequers, tangerines, an errand, and stone, paper, scissors. */
export function neighbour(t: Town): void {
  const front = (): Pose => t.before(t.door(t.house.home), 1.1, 3.3), seat = (): Pose => { const p = platform(t); return { ...p, y: p.y }; };
  t.days.plan('neighbour', h => (h > 6.8 && h < 11 ? { at: front(), act: 'sweep' } : h > 11 && h < 19 ? { at: seat(), act: 'sit' } : { place: t.house.next ?? t.house.home, act: 'gone' }));
  /** What there is to sweep depends on the time of year. */
  const litter = (): [string, string] => { const m = dateOf(t.sim.now).month; return m >= 9 && m <= 11 ? ['밤새 나뭇잎이 많이 떨어졌네.', 'A lot of leaves came down in the night.'] : m === 4 || m === 5 ? ['꽃잎이 눈처럼 쌓였네.', 'The petals are lying like snow.'] : m === 12 || m <= 2 ? ['길이 얼면 미끄러우니까.', 'It’s slippery when it freezes, you see.'] : ['밤새 먼지가 많이 쌓였네.', 'So much dust has settled in the night.']; };
  const sits = () => t.sim.person(N).doing.act !== 'sweep', M = (text: string, en: string, gesture?: string) => L(text, en, gesture ? { gesture } : {});

  // ---------- stone, paper, scissors ----------
  const HANDS: [RegExp, string, string][] = [[/가위|scissors/i, '가위', 'scissors'], [/바위|rock|stone/i, '바위', 'stone'], [/보(?!여|고|자)|paper/i, '보', 'paper']], CHOICE: Idea[] = [idea('가위!', 'Scissors!', 'play', 0.99), idea('바위!', 'Stone!', 'play', 0.98), idea('보!', 'Paper!', 'play', 0.97)];
  const round = (n = 0): Answer => ({ say: [M(n ? '한 번 더! 가위바위보!' : '좋지! 안 내면 진 거, 가위바위보!', n ? 'Again! Scissors, stone, paper!' : 'You’re on! Ready? Scissors, stone, paper!', 'cheer')], ...t.await(N, CHOICE, h => {
    const mine = HANDS.findIndex(x => x[0].test(h.said.text)); if (mine < 0) return null; const his = t.rng.int(0, 2), won = (mine - his + 3) % 3;
    if (won === 0) return { ...round(n + 1), say: [M(`할아버지도 ${HANDS[his][1]}! 비겼네.`, `I’ve got ${HANDS[his][2]} too! It’s a draw.`), ...round(n + 1).say!] };
    if (won === 1) { t.days.note('neighbour.won'); const treat = t.st.tastes['neighbour.sweet'] !== t.days.day(); return { say: [M(`할아버지는 ${HANDS[his][1]}! 아이고, 졌다, 졌어.`, `I’ve got ${HANDS[his][2]}! Oh dear, you’ve beaten me.`, 'laugh'), ...(treat ? [M('자, 이긴 사람한테 사탕 하나.', 'Here, a sweet for the winner.')] : [M(`우리 ${t.name}, 정말 잘하네!`, 'You really are good at this!')])], then: () => { if (treat) { t.st.tastes['neighbour.sweet'] = t.days.day(); t.hand(N, 'town.candy'); } } }; }
    return say(M(`할아버지는 ${HANDS[his][1]}! 하하, 할아버지가 이겼다.`, `I’ve got ${HANDS[his][2]}! Ha ha, I win.`, 'laugh'), M('한 번 더 할까?', 'Shall we go again?'));
  }) });

  // ---------- an errand ----------
  const want = '두부', accept = (): Answer => ({ say: [M('아이고, 고마워라. 자, 여기 이천 원.', 'Aren’t you kind. Here’s two thousand won.'), M('가게 가서 “두부 하나 주세요” 하면 돼.', 'Go to the shop and say, “One tofu, please.”')], then: () => { t.sim.act(N, { do: 'gesture', what: 'give', to: PLAYER }); t.coins(2000); t.st.errand = { state: 'go', what: 'town.tofu', day: t.days.day() }; t.days.note('errand.taken'); const g = goal(t, '가게'); if (g) point(t, g); } });
  const offer = (): Answer => { return t.seeds?.() ?? errand(); };
  const errand = (): Answer => { t.st.errand = { ...t.st.errand, state: 'asked', day: t.days.day() }; return { say: [M(`${t.called}, 할아버지 심부름 하나 해 줄래?`, `${t.en}, would you run an errand for me?`), M(`가게에서 ${want} 하나만 사다 줘.`, 'Just fetch me one tofu from the shop.')], ...t.await(N, [idea('네, 할래요!', 'Yes, I’ll do it!', 'yes', 0.99), idea('두부가 뭐예요?', 'What’s tofu?', 'ask_what', 0.8), idea('가게 어디예요?', 'Where’s the shop?', 'ask_where', 0.78), idea('싫어요', 'No, I don’t want to', 'refuse', 0.6)], (h: Heard) => {
    const x = h.said.text; if (/뭐|what/i.test(x)) { const a = errand(); return { say: [M('두부? 하얗고 말랑말랑한 거. 국에 넣어 먹지.', 'Tofu? It’s white and soft. You put it in soup.'), M('갔다 올래?', 'Will you go?')], ...(a.then ? { then: a.then } : {}) }; }
    if (h.said.gist.kind === 'ask_where') { const g = goal(t, '가게')!, a = accept(); return { say: [...point(t, g), ...a.say!], then: a.then! }; } if (no.test(x)) { t.st.errand.state = 'none'; return say(M('싫어? 그래, 그럼 다음에. 괜찮아.', 'No? All right, another time then. That’s fine.')); } return yes.test(x) || h.said.gist.kind === 'yes' ? accept() : null;
  }, () => { t.st.errand.state = 'none'; }) }; };
  const thanks = (): Answer => ({ say: [M(`${want} 사 왔어? 아이고, 우리 ${t.name} 다 컸네!`, `You’ve brought the tofu? My, ${t.en}, how grown-up you are!`, 'clap'), M('잔돈은 네가 가져. 맛있는 거 사 먹어.', 'You keep the change. Buy yourself something nice.')], then: () => { t.st.errand.state = 'done'; t.coins(500); t.days.note('errand.done'); t.days.grow('errand', 0.1); } });
  t.reg.on('kid.did', e => { if (e.verb !== 'give' || t.st.errand.state !== 'go') return; const i = t.sim.carried(N).find(x => x.type === t.st.errand.what); if (i) { t.sim.items.delete(i.id); t.air.answer(t.air.log()[0], N, thanks()); } });

  // ---------- anything else one says to him ----------
  t.air.listen({ id: 'neighbour', ears: [N], rank: 50, hear(h): Answer | null {
    if (h.said.by !== PLAYER || !(h.meant || h.gap < 3)) return null; if (h.said.gist.kind === 'need' && t.minded(5)) return null; /* That is for whoever has come out with you. */ const g = h.said.gist, x = h.said.text, busy = !sits(), free = !SCHOOL(t) && t.hour() < 18.2; if (h.clear < 0.35) return say(L('뭐라고? 할아버지 귀가 어두워. 가까이 와 봐.', 'What’s that? My ears aren’t what they were. Come closer.', { loud: 'shout' }));
    const tofu = t.has('town.tofu'); if (t.st.errand.state === 'go' && tofu && (/두부|여기|tofu|here/i.test(x) || ['give', 'show', 'greet', 'call'].includes(g.kind))) { t.sim.items.delete(tofu.id); return thanks(); }
    if (/가위\s?바위|가위바위보|rock/i.test(x)) return round();
    if (showing(h)) { const f = held(t); if (f) return { ...say(M(...f.old)), then: () => t.days.note(`shown.${f.id}`) }; }
    switch (g.kind) {
      case 'greet': { const k = 'neighbour.greeted', new_ = t.days.known(k)?.day !== t.days.day(); t.days.note(k); if (!new_) return free && t.st.errand.state === 'none' && t.st.errand.day !== t.days.day() ? offer() : say(M('허허, 또 왔어?', 'Ho ho, back again?', 'wave'));
        const a = [M(`아이고, 우리 ${t.name} 왔구나!`, `Well, if it isn’t our ${t.en}!`, 'wave'), SCHOOL(t) ? M('유치원 가는 길이야? 밥은 먹었어?', 'Off to kindergarten? Have you had breakfast?') : M('밥은 먹었어?', 'Have you eaten?')];
        return { say: a, ...t.await(N, [idea('네, 먹었어요', 'Yes, I’ve eaten', 'yes', 0.97), idea('배고파요', 'I’m hungry', 'need', 0.9), idea('할아버지는요?', 'Have you?', 'ask', 0.88)], q => { if (/배고|아니|안\s?먹|hungry|\bno\b/i.test(q.said.text)) return feed(); if (/할아버지|you/i.test(q.said.text)) return say(M('할아버지도 먹었지. 물어봐 줘서 고맙네.', 'I’ve eaten too. How kind of you to ask.', 'pat')); if (yes.test(q.said.text) || /먹었/.test(q.said.text)) return free && t.st.errand.day !== t.days.day() ? ((o => ({ ...o, say: [M('그래, 잘했다.', 'Good, well done.'), ...o.say!] }))(offer())) : say(M('그래, 잘했다. 차 조심해서 가.', 'Good for you. Mind the cars.', 'nod')); return null; }) }; }
      case 'ask_what': if (/두부/.test(x)) return say(M('두부는 하얗고 말랑말랑한 거야.', 'Tofu is that soft white thing.')); return busy ? say(M('나? 마당 쓸고 있지. 싹싹, 싹싹.', 'Me? I’m sweeping. Swish, swish.'), M(...litter())) : say(M('장기 두고 있지. 이건 말이고, 이건 코끼리야.', 'I’m playing janggi. This one’s a horse, and this one’s an elephant.', 'point'), M('나랑 가위바위보 할래?', 'Want to play stone, paper, scissors?'));
      case 'ask_where': { const q = goal(t, x); return q ? say(...point(t, q)) : say(M('어디? 뭘 찾는데?', 'Where’s what? What are you looking for?')); }
      case 'ask_who': return say(M('나? 옆집 할아버지지! 최만복 할아버지.', 'Me? I’m the grandfather from next door! Grandpa Choi Manbok.', 'laugh')); case 'ask_why': return say(M('글쎄다, 왜 그럴까? 할아버지도 궁금하네.', 'Well now, why might that be? I’d like to know too.')); case 'ask_when': { const [a, b] = clock(t.hour()); return say(M(`어디 보자… ${a}${/시$/.test(a) ? '네' : '이네'}.`, `Let me see… it’s ${b}.`)); }
      case 'play': return sits() ? round() : say(M('할아버지는 허리가 아파서 못 뛰어.', 'My back’s too sore for running about.'), M('대신 가위바위보 할까?', 'Shall we play stone, paper, scissors instead?'));
      case 'need': return need(g.thing ?? ''); case 'want': return /귤|사탕|먹|배고/.test(x) || /^food/.test(g.thing ?? '') ? feed(g.word?.text) : say(M(`${g.word ? `${g.word.text}? ` : ''}할아버지한테는 없는데 어쩌나.`, 'I’m afraid I haven’t got that.'));
      case 'help': return say(M('무슨 일이야? 할아버지 여기 있다.', 'What’s the matter? I’m right here.')); case 'thank': return say(M('허허, 별거 아니야.', 'Ho ho, it’s nothing.', 'pat')); case 'sorry': return say(M('괜찮아, 괜찮아. 그럴 수도 있지.', 'Never mind. It happens.', 'pat')); case 'praise': case 'love': return say(M('아이고, 할아버지 기분 좋네!', 'Oh, that’s made my day!', 'laugh'));
      case 'bye': case 'go': return say(M('그래, 차 조심하고. 이따 또 와.', 'Off you go, mind the cars. Come again later.', 'wave')); case 'give': { const f = t.sim.carried(PLAYER)[0]; return f ? say(M('할아버지 주는 거야? 너 먹어, 너.', 'For me? No, no, you have it.', 'laugh')) : say(M('마음만 받을게. 고맙다.', 'It’s the thought that counts. Thank you.')); }
      case 'tattle': return say(M('저런, 속상했겠다.', 'Oh dear, that must have hurt.'), M('그럴 땐 “하지 마!” 하고 크게 말해.', 'When that happens, say “Stop it!” nice and loud.')); case 'mean': return say(M('어이쿠, 할아버지 마음 아프다.', 'Ouch, that hurts an old man’s feelings.')); case 'refuse': case 'no': return say(M('싫으면 말고. 허허.', 'If you don’t want to, that’s fine. Ho ho.')); case 'call': return say(M('응, 왜 불러?', 'Yes? What is it?'));
      case 'yes': return free && t.st.errand.state === 'none' && t.st.errand.day !== t.days.day() ? offer() : say(M('그래, 그래.', 'That’s right.', 'nod')); default: return null;
    }
  } });
  const feed = (what?: string): Answer => (t.st.tastes['neighbour.tangerine'] === t.days.day() ? say(M('아까 준 귤 다 먹었어? 이제 밥 먹어야지.', 'Finished that tangerine already? It’s nearly time for a proper meal.')) : after(() => { t.st.tastes['neighbour.tangerine'] = t.days.day(); t.hand(N, 'tangerine'); }, M(what && what !== '귤' ? `${what}? 그건 없고, 귤은 있다.` : '배고파? 잠깐만 기다려 봐.', what && what !== '귤' ? 'I haven’t got that, but I’ve got tangerines.' : 'Hungry? Wait a moment.'), M('자, 여기 귤. 까서 먹어.', 'Here, a tangerine. Peel it first.')));
  const need = (n: string): Answer => { const k = n.slice(8); if (k === 'hungry') return feed(); if (k === 'thirsty') return after(() => t.hand(N, 'water'), M('목말라? 자, 물 마셔.', 'Thirsty? Here, have some water.')); if (k === 'toilet') return say(M('쉬 마려워? 얼른 집에 가. 바로 저기잖아.', 'Need the toilet? Run home quick, it’s just there.', 'point')); if (k === 'hurt') return after(() => t.sim.service('needs').ease('hurt', 0.6, 'neighbour'), M('아이고, 넘어졌어? 어디 보자.', 'Oh dear, did you fall? Let me see.'), M('호오. 이제 안 아프지?', 'There, I’ve blown on it. All better?', 'pat')); if (k === 'scared') return say(M('무서웠어? 할아버지 옆에 앉아 있어.', 'Were you frightened? Come and sit by me.')); if (k === 'cold') return say(M('춥지? 얼른 들어가. 감기 걸릴라.', 'Cold, isn’t it? Get indoors, or you’ll catch a chill.')); if (k === 'ill') return say(M('어디가 아파? 엄마한테 얼른 말해.', 'Where does it hurt? Go and tell your mum, quick.')); if (k === 'tired') return say(M('졸려? 이 평상에 좀 누워.', 'Sleepy? Lie down here on the platform a while.')); return say(M('심심해? 가위바위보 할까?', 'Bored? Shall we play stone, paper, scissors?')); };

  // What no line above fits. Only when there is no thinker to do better.
  const VAGUE: [string, string, string][] = [['허허, 그래? 할아버지한테 더 얘기해 봐.', 'Ho ho, is that so? Tell me more.', 'nod'], ['그랬어? 재밌네. 또 얘기해 줘.', 'Did you? That’s interesting. Tell me some more.', 'laugh'], ['응, 응. 그렇구나.', 'Yes, yes. I see.', 'nod'], ['아이고, 그랬구나. 할아버지는 몰랐네.', 'Goodness, is that so? I had no idea.', 'nod']];
  t.air.listen({ id: 'neighbour.vague', ears: [N], rank: 12, hear: h => (h.said.by === PLAYER && h.meant ? say(M(...t.rng.pick(VAGUE))) : null) });

  // ---------- he sees you first ----------
  let hailed = -1, stays = 0, spoken = -1e9; t.reg.on('kid.said', q => { if (q.by === N) spoken = t.sim.tick; }); t.reg.system({ id: 'kid.town.neighbour', order: 445, step(s) {
    // Nobody walks off in the middle of a talk with a child.
    if (s.tick % 10 === 0) { const p = t.sim.person(N), talk = p.doing.act !== 'gone' && t.gap(N) < 4 && (t.asked(N) || t.air.busy(N) || t.sim.tick < spoken + 400); if (talk) { if (!stays) t.days.hold('neighbour', 'town.talk', { at: { ...p.pose }, act: p.doing.act === 'sit' ? 'sit' : 'stand' }, 60); stays = s.tick + 60; } else if (stays && s.tick > stays) { stays = 0; t.days.hold('neighbour', 'town.talk', null); } }
    if (s.tick % 20 || t.sim.skipping || !t.outdoors || t.air.busy() || t.me.doing.act === 'sleep') return; const day = t.days.day(), p = t.sim.person(N); if (p.doing.act === 'gone' || t.gap(N) > 5.5) return;
    if (t.st.errand.state === 'go' && t.has('town.tofu') && !t.asked(N) && t.gap(N) < 4) { t.speak(N, M('오, 벌써 갔다 왔어?', 'Oh, back already?')); t.await(N, [idea('할아버지, 여기 두부요!', 'Grandpa, here’s the tofu!', 'give', 0.99)], () => { const i = t.has('town.tofu'); if (!i) return null; t.sim.items.delete(i.id); return thanks(); }, undefined, 40); return; }
    if (t.news?.() || t.asked(N)) return; if (hailed === day || t.days.known('neighbour.greeted')?.day === day) return; hailed = day; t.face(p); t.speak(N, M(`${t.called}! 어디 가?`, `${t.en}! Where are you off to?`, 'wave'));
    t.await(N, [idea('안녕하세요!', 'Hello!', 'greet', 0.99, { to: N }), idea(SCHOOL(t) ? '유치원 가요' : '놀러 가요', SCHOOL(t) ? 'I’m going to kindergarten' : 'I’m going out to play', 'go', 0.97), idea('할아버지, 뭐 해요?', 'What are you doing, Grandpa?', 'ask_what', 0.95)], h => (h.said.gist.kind === 'go' ? say(M(/유치원/.test(h.said.text) ? '유치원 가는구나! 친구들이랑 재밌게 놀아.' : '그래? 멀리 가지는 말고.', /유치원/.test(h.said.text) ? 'Off to kindergarten! Have fun with your friends.' : 'Are you? Don’t go too far, now.', 'wave')) : null));
  } });
  t.air.suggest('neighbour', () => (!t.outdoors || t.gap(N) > 6 || t.sim.person(N).doing.act === 'gone' || t.asked(N) ? [] : [idea('안녕하세요!', 'Hello!', 'greet', t.days.known('neighbour.greeted')?.day === t.days.day() ? 0.3 : 0.92, { to: N }), idea('할아버지, 뭐 해요?', 'What are you doing, Grandpa?', 'ask_what', 0.7, { to: N }), idea('가위바위보 하자!', 'Let’s play stone, paper, scissors!', 'play', 0.66, { to: N }), ...(held(t) ? [idea('이거 봐요!', 'Look at this!', 'show', 0.9, { to: N })] : [])]));
}
/** Holding something out: "이거 봐!", "이거 뭐예요?" */
export const showing = (h: Heard): boolean => h.said.gist.kind === 'show' || h.said.gist.kind === 'ask_what' || /(이거|이것|요거)\s?(좀\s?)?(봐|보세|보여)|look/i.test(h.said.text);
/** The treasure in the child's hand, if it is one. */
export function held(t: Town): ((typeof FINDS)[string] & { id: string }) | null { const i = t.sim.carried(PLAYER).filter(x => FINDS[x.type]).sort((a, b) => +!!(b.at as { hold?: boolean }).hold - +!!(a.at as { hold?: boolean }).hold)[0]; return i ? { ...FINDS[i.type], id: i.type } : null; }
export { yes as YES, no as NO }; export type Who = PersonId;
