import { dist, PLAYER, type Item, type ItemId, type PersonId, type Pose, type Sim, type Vec3 } from '../../core';
import { call, soft } from '../cast';
import { ID, roleOf, type Answer, type Ear, type Line, type Role, type Said } from '../contract';
import { bare, DRINKS, eul, guna, ieyo, iga, iji, ijana, iya } from './things';
import type { Picture } from './types';

type Say = [text: string, en: string, gesture?: string];
type By = Partial<Record<Role | 'grown' | 'kid', Say[]>>;
const FRIENDS: readonly Role[] = ['jiho', 'seoa', 'yuna'];
/** People who see what small hands get up to, and say so. They are warm about it, and they lend a hand. */
export class Folk {
  private last = new Map<string, number>(); private spoke = new Map<Ear, number>(); private asked: { by: PersonId; id: string; at: number } | null = null; private due: { at: number; fn: () => void }[] = [];
  constructor(private sim: Sim, private pictures: Map<string, Picture>) { sim.bus.on('kid.said', s => { this.spoke.set(s.by, sim.tick); }); }
  me(): string { return this.sim.player.name.given; }
  /** What a little brother calls you. */
  private big(): string { return this.sim.player.sex === 'f' ? '누나' : '형아'; }
  private air() { return this.sim.service('hearing'); }
  soon(seconds: number, fn: () => void): void { this.due.push({ at: this.sim.tick + seconds * 20, fn }); }
  step(): void { for (let i = this.due.length - 1; i >= 0; i--) if (this.sim.tick >= this.due[i].at) this.due.splice(i, 1)[0].fn(); }

  /** Somebody awake who can see this spot, the closest first. */
  who(at: Vec3, m = 6, want?: (r: Role | null) => boolean): PersonId | null {
    let best: PersonId | null = null, top = m; for (const p of this.sim.people.values()) { if (p.id === PLAYER || ['sleep', 'gone'].includes(p.doing.act)) continue; const r = roleOf(p.id); if (!r || (want && !want(r)) || p.place !== this.sim.player.place || Math.abs(p.pose.y - at.y) > 2) continue; const d = dist(p.pose, at); if (d < top) { top = d; best = p.id; } } return best;
  }
  pick(by: By, who: PersonId): Say[] | null { const r = roleOf(who); if (!r) return null; return by[r] ?? (FRIENDS.includes(r) || r === 'doyun' || r === 'sibling' ? by.kid : by.grown) ?? null; }
  /** Says it a moment later, unless this person has found words of their own by then. */
  react(who: PersonId | null, by: By, key = '', every = 25, wait = 0.7, then?: () => void, stale?: () => boolean): boolean {
    if (!who) return false; const l = this.pick(by, who); if (!l?.length) return false; const { tick } = this.sim, k = `${who}/${key}`; if (key && tick < (this.last.get(k) ?? -1e9) + every * 20) return false; if (key) this.last.set(k, tick);
    const speak = (left: number) => { if (stale?.()) return; if (key === 'admire' && this.air().busy(who) && left > 0) { this.soon(0.6, () => speak(left - 1)); return; } if ((key !== 'admire' && (this.spoke.get(who) ?? -1) >= tick) || this.air().busy(who) || this.sim.skipping) { then?.(); return; } const lines: Line[] = l.map(([text, en, gesture]) => ({ text, en, to: PLAYER, ...(gesture && !this.sim.person(who).doing.furniture ? { gesture } : {}) })); const log = this.air().log(); this.air().answer(log[log.length - 1], who, { say: lines, ...(then ? { then } : {}) }); }; this.soon(wait, () => speak(16)); return true;
  }

  spilled(what: string, at: Vec3, seen: string[], mine: boolean): PersonId | null {
    const who = this.who(at, 5.5, r => !!r && !seen.includes(r)); if (!who) return null; const w = DRINKS[what] ?? DRINKS.water, n = w.text, e = w.en, me = soft(this.me());
    const ok = this.react(who, {
      mother: [[`어머, ${n} 쏟았네. 괜찮아, 괜찮아.`, `Oh, the ${e}’s spilled. It’s all right.`], ['엄마랑 같이 닦자.', 'Let’s wipe it up together.']], father: [[`어이쿠, ${n} 쏟았네! 괜찮아. 아빠랑 닦자.`, `Oops, spilled the ${e}! No harm done. Let’s wipe it up.`]], grandmother: [[`아이고, ${iga(n)} 쏟아졌네. 옷은 안 젖었어?`, `Oh dear, the ${e}’s gone everywhere. Did your clothes get wet?`]],
      teacher: [[`어머, ${eul(n)} 쏟았구나. 괜찮아요.`, `Oh, you’ve spilled the ${e}. That’s all right.`], ['선생님이랑 같이 닦을까요?', 'Shall we wipe it up together?']], jiho: [[`선생님! 여기 ${n} 쏟았어요!`, `Miss! There’s ${e} spilled here!`]], doyun: [[`쏟았대요, 쏟았대요! ${me}가 쏟았대요!`, `Spilled it, spilled it! ${this.me()} spilled it!`]], sibling: [[`${n}! ${n}!`, `${e[0].toUpperCase()}${e.slice(1)}!`]], kid: [['어? 다 쏟았다. 내가 휴지 가져올게!', 'Huh? It’s all spilled. I’ll get some tissue!']], grown: [['아이고, 쏟았구나. 괜찮아, 닦으면 돼.', 'Oh, it’s spilled. It’s all right, we’ll wipe it.']],
    }, 'spill', 18, mine ? 0.7 : 1.4); return ok ? who : null;
  }
  wiped(at: Vec3): void { this.react(this.who(at, 6), { mother: [['우와, 혼자 닦았어? 고마워. 다 컸네!', 'Wow, you wiped it up yourself? Thank you, sweetheart.', 'pat']], father: [['오, 깨끗하네! 잘했어.', 'Oh, nice and clean! Well done.']], grandmother: [['아이고, 우리 강아지 다 컸네.', 'My, haven’t you grown up.']], teacher: [['스스로 닦았어요? 정말 멋져요.', 'You wiped it up yourself? That’s wonderful.', 'clap']], jiho: [['나도 닦을래!', 'I want to wipe too!']], grown: [['착하기도 하지. 고맙다.', 'Aren’t you good. Thank you.']] }, 'wiped', 10); }
  hit(who: PersonId, item: Item): void { const t = this.sim.itemTypes.get(item.type)!; if (t.tags.includes('round')) return; this.react(who, { mother: [['어이쿠! 던지면 안 돼. 누가 맞으면 아파.', 'Whoa! No throwing. It hurts if it hits somebody.']], father: [['어이쿠! 살살 던져야지.', 'Whoa! Gently does it.']], grandmother: [['아이고, 깜짝이야!', 'Goodness, you made me jump!']], sibling: [[`아야! ${this.big()} 미워!`, 'Ow! You’re mean!']], teacher: [['어머! 던지면 친구가 아파요. 살살 놀아요.', 'Oh! It hurts your friends if you throw things. Play gently.']], doyun: [['야! 왜 던져!', 'Hey! What did you throw that for!']], kid: [['아야! 하지 마!', 'Ow! Don’t!']], grown: [['어이쿠, 조심해야지.', 'Whoops, careful now.']] }, 'hit', 8, 0.35); }

  /** Something was put into their hands. */
  given(who: PersonId, item: Item, name: string, en: string, kind: 'food' | 'toy' | 'flower' | 'picture' | 'thing'): void {
    const e = bare(en); if (kind === 'picture') { this.admire(who, item.id); return; }
    const all: Record<string, By> = {
      flower: { mother: [['엄마 주는 거야? 우와, 예쁘다!', 'Is this for me? Oh, how pretty!', 'hug'], ['고마워. 물에 꽂아 놓을게.', 'Thank you. I’ll put it in some water.']], father: [['아빠 주는 거야? 고마워!', 'For Dad? Thank you!']], grandmother: [['할머니 주려고 따 왔어? 아이고, 고마워라.', 'You picked this for Grandma? Aren’t you sweet.', 'pat']], teacher: [['선생님 주는 거예요? 고마워요. 정말 예뻐요.', 'Is this for me? Thank you. It’s so pretty.']], neighbour: [['허허, 할아버지 주는 거야? 고맙다, 고마워.', 'Ho ho, for Grandpa? Thank you, thank you.', 'laugh']], yuna: [['나 주는 거야? ...고마워.', 'For me? …Thank you.']], doyun: [['꽃? ...치. 예쁘긴 하네.', 'A flower? …Tch. It is pretty, though.']], kid: [['우와, 꽃이다! 고마워!', 'Wow, a flower! Thanks!']], grown: [['어머, 나 주는 거야? 고마워라.', 'Oh, is this for me? How kind.']] },
      food: { mother: [[`엄마도 먹으라고? 고마워. 음, 맛있다!`, 'Some for me too? Thank you. Mm, tasty!']], father: [['아빠 한 입 먹으라고? 고마워. 냠냠!', 'A bite for Dad? Thank you. Yum!']], grandmother: [['할머니 먹으라고? 아이고, 우리 강아지가 최고다.', 'For Grandma to eat? You’re the best there is.', 'pat']], sibling: [['맘마! 냠냠.', 'Yum-yum!']], teacher: [['선생님 주는 거예요? 고마워요. 잘 먹을게요.', 'Is this for me? Thank you. I’ll enjoy it.']], doyun: [[`...나 주는 거야? 어... 고마워.`, '…For me? Um… thanks.']], kid: [['나 먹어도 돼? 고마워! 같이 먹자.', 'Can I have it? Thanks! Let’s share.']], neighbour: [['할아버지 주는 거야? 네가 먹어야지, 허허. 고맙다.', 'For Grandpa? You should be eating it, ho ho. Thank you.']], grown: [['나 주는 거야? 고마워라.', 'For me? How kind.']] },
      toy: { sibling: [[`우아! ${name}!`, `Ooh! ${e[0].toUpperCase()}${e.slice(1)}!`]], mother: [[`${name} 엄마 주는 거야? 같이 놀까?`, `Is the ${e} for me? Shall we play together?`]], father: [[`오, ${iya(name)}? 아빠랑 놀자!`, `Oh, a ${e}? Let’s play!`]], grandmother: [[`할머니랑 놀고 싶어? 그래, 그래.`, 'You want to play with Grandma? All right, all right.']], teacher: [[`${name} 빌려주는 거예요? 고마워요.`, `Are you lending me the ${e}? Thank you.`]], doyun: [['...진짜 나 해도 돼? 이따가 줄게.', '…Can I really have a go? I’ll give it back later.']], kid: [[`${name}! 같이 갖고 놀자!`, `The ${e}! Let’s play with it together!`]], grown: [[`${iya(name)}? 고마워라.`, `A ${e}? Thank you.`]] },
      thing: { sibling: [['이거 뭐야?', 'What’s this?']], teacher: [[`${name}, 고마워요.`, `The ${e}, thank you.`]], kid: [['어, 고마워!', 'Oh, thanks!']], grown: [[`${name} 주는 거야? 고마워.`, `You’re giving me the ${e}? Thank you.`]] },
    }; this.react(who, all[kind], 'given', 2, 0.6);
  }
  /** "우와, 이게 뭐야?" and then the child says what it is. */
  admire(who: PersonId, id: string): void {
    const p = this.pictures.get(id); if (!p) return; const what = p.of?.text; if (what) { this.react(who, { teacher: [[`${ieyo(what)}? 정말 잘 그렸어요!`, `Is it ${p.of!.en}? You’ve drawn it so well!`, 'clap']], doyun: [[`${iga(what)} 뭐 이렇게 생겼냐?`, `What sort of ${bare(p.of!.en)} looks like that?`]], kid: [[`우와, ${iya(what)}? 나도 그려 줘!`, `Wow, ${p.of!.en}? Draw me one too!`]], grown: [[`${iya(what)}? 우와, 진짜 잘 그렸다!`, `Is it ${p.of!.en}? Wow, that’s really good!`, 'clap']] }, 'admire', 6); return; }
    this.react(who, { teacher: [['우와, 그림 그렸어요? 이건 뭐예요?', 'Oh, did you draw this? What is it?']], grandmother: [['아이고, 우리 강아지가 그렸어? 이건 뭐야?', 'Did my little one draw this? What is it?']], sibling: [['우아! 뭐야?', 'Ooh! What?']], kid: [['네가 그렸어? 이거 뭐야?', 'Did you draw it? What is it?']], grown: [['우와, 이거 네가 그렸어? 이게 뭐야?', 'Wow, did you draw this? What is it?']] }, 'admire', 3, 0.6, () => { if (this.asked?.id === id) this.asked.at = this.sim.tick; }, () => !!p.of); this.asked = { by: who, id, at: this.sim.tick }; // One may say it before being asked.
  }
  threwBack(who: PersonId): void { this.react(who, { mother: [['자, 간다! 받아!', 'Here it comes! Catch!']], father: [['오, 잘 던지네! 자, 받아라!', 'Oh, good throw! Here, catch!']], grandmother: [['아이고, 할머니한테 왔네. 자, 굴러간다!', 'Oh, it’s come to Grandma. Here, it’s rolling!']], sibling: [['공! 공!', 'Ball! Ball!']], teacher: [['자, 선생님이 던져요. 받아요!', 'Ready? I’m throwing it. Catch!']], doyun: [['이것도 못 받지? 받아 봐!', 'Bet you can’t catch this! Go on!']], neighbour: [['허허, 이리 왔네. 자, 간다!', 'Ho ho, it came to me. Here it comes!']], kid: [['간다! 받아!', 'Here it comes! Catch!']] }, 'back', 5, 0.25); }
  bounce(at: Vec3): void { this.react(this.who(at, 9), { mother: [['뛰면 안 돼! 넘어질라.', 'No jumping! You’ll fall.']], father: [['하하, 재밌어? 살살 뛰어.', 'Haha, is it fun? Gently, now.', 'laugh']], grandmother: [['아이고, 떨어질라. 살살, 살살.', 'Oh, you’ll fall off. Gently, gently.']], sibling: [['나도! 나도!', 'Me too! Me too!', 'cheer']], teacher: [['위에서 뛰면 위험해요. 내려와서 뛰어요.', 'It’s dangerous to jump up there. Come down and jump.']], kid: [['나도 뛸래!', 'I want to jump too!']] }, 'bounce', 22, 1.2); }
  left(id: string, name: string, at: Vec3): void { this.react(this.who(at, 5, r => r !== 'sibling'), { grown: [[`${name} 문 열려 있네. 닫아 줄래?`, `The ${id} door’s open. Will you shut it?`]], teacher: [['문이 열려 있네요. 닫아 줄래요?', 'The door’s open. Will you shut it?']], kid: [] }, 'left', 40); }
  shut(at: Vec3): void { this.react(this.who(at, 5, r => r !== 'sibling'), { grown: [['잘 닫았네. 고마워.', 'Nicely shut. Thank you.']], teacher: [['고마워요!', 'Thank you!']], kid: [] }, 'shut', 40); }
  wall(at: Vec3): void { this.react(this.who(at, 9), { mother: [['어머, 벽에 그렸어?', 'Oh no, did you draw on the wall?', 'facepalm'], ['벽 말고 종이에 그리자. ...잘 그리긴 했네.', 'Paper, not walls, all right? …It is good, though.']], father: [['하하! 엄마가 보기 전에 닦자.', 'Haha! Let’s wipe it off before Mum sees.', 'laugh']], grandmother: [['아이고, 벽에 그렸네. 우리 집에 화가가 났어.', 'Goodness, on the wall. We have a painter in the family.']], teacher: [['벽이 놀랐겠어요. 다음에는 종이에 그려요.', 'The wall must be surprised. Next time let’s use paper.']], kid: [['와, 벽에 그렸다! 혼나는 거 아니야?', 'Whoa, you drew on the wall! Won’t you get told off?']] }, 'wall', 30); }
  /** The box that wasn't there before. */
  box(moved: boolean, at: Vec3): void { const n = this.me(); this.react(this.who(at, 6), moved ? { sibling: [['상자! 상자 간다!', 'Box! Box is walking!']], grandmother: [['아이고, 깜짝이야! 상자가 걸어가네!', 'Goodness, you made me jump! That box is walking!']], teacher: [['어? 상자에 발이 달렸네요!', 'Oh? That box has feet!']], kid: [['상자가 움직인다! 으악!', 'The box is moving! Aaah!']], grown: [['어? 상자가 걸어간다!', 'Huh? The box is walking!', 'laugh']] } : { sibling: [[`없다! ${this.big()} 없다!`, 'Gone! All gone!']], teacher: [[`${iga(n)} 어디 갔을까요? 아무 데도 없네요.`, `Where can ${n} be? Nowhere at all.`]], kid: [[`${soft(n)} 어디 숨었지?`, `Where’s ${n} hiding?`]], grown: [[`어? ${soft(n)} 어디 갔지? 아무 데도 없네.`, `Oh? Where’s ${n} gone? Nowhere to be seen.`]] }, moved ? 'boxwalk' : 'boxstill', 26, 0.6); }
  found(at: Vec3): void { const n = this.me(); this.react(this.who(at, 6), { sibling: [['까꿍!', 'Peekaboo!', 'cheer']], teacher: [[`찾았다! ${iga(n)} 여기 있었네요!`, `Found you! ${n} was here all along!`, 'clap']], kid: [['찾았다! 이번엔 내가 숨을래.', 'Found you! My turn to hide.', 'point']], grown: [['찾았다! 여기 있었구나!', 'Found you! There you are!', 'laugh']] }, 'found', 6, 0.3); }
  kite(at: Vec3): void { this.react(this.who(at, 16), { kid: [['우와, 떴다! 연이 날아간다!', 'Wow, it’s up! The kite’s flying!', 'cheer']], grown: [['떴다, 떴다! 줄을 꼭 잡아.', 'It’s up, it’s up! Hold the string tight.', 'point']], teacher: [['우와, 높이 떴네요! 줄 꼭 잡아요.', 'Wow, so high! Hold the string tight.']] }, 'kite', 40); }

  /** Listening for the two things only this folder knows about: what a thing is called, and what a drawing shows. */
  ears(pointing: () => { name: { text: string; en: string } } | null): void {
    const air = this.air(), S = (text: string, en: string, gesture?: string): Answer => ({ say: [{ text, en, to: PLAYER, ...(gesture ? { gesture } : {}) }] });
    air.listen({ id: 'touch.name', ears: 'anyone', rank: 62, hear: h => {
      if (h.said.by !== PLAYER || h.clear < 0.5 || h.said.gist.kind !== 'ask_what' || !/이거|이게|이건|저거|그거|이름|what/i.test(h.said.text) || h.gap > 5) return null; const t = pointing(); if (!t) return null; const n = t.name.text, e = t.name.en, r = roleOf(h.ear), years = (this.sim.now - this.sim.person(h.ear as PersonId).born) / (84 * 86400), en = `This? It’s ${one(e)}.`;
      this.sim.service('days').note(`named.${n}`); this.sim.service('days').grow('asked', 0.01);
      if (r === 'sibling' || years < 3.5) return S(`${n}!`, `${bare(e)}!`, 'point'); if (r === 'doyun') return S(`${ijana(n)}. 그것도 몰라?`, `It’s ${one(e)}. Don’t you know that?`); if (r === 'grandmother' || r === 'neighbour') return S(`이거? ${iji(n)}, ${n}.`, `${en}`, 'nod'); if (r === 'teacher') return S(`이거요? 이건 ${ieyo(n)}.`, en, 'point'); if (years < 13) return S(`이거? ${ijana(n)}!`, `This? It’s ${one(e)}!`, 'point'); return S(`이거? 이건 ${iya(n)}.`, en, 'point');
    } });
    const told = (h: { ear: Ear; said: Said }): Answer | null => {
      const a = this.asked; if (!a || h.ear !== a.by || h.said.by !== PLAYER || this.sim.tick > a.at + 20 * 25) return null; const g = h.said.gist; if (['need', 'bye', 'stop', 'tattle', 'ask_what', 'ask_where'].includes(g.kind)) return null; const p = this.pictures.get(a.id); if (!p) return null;
      const r = roleOf(h.ear), w = g.word ?? (g.who && roleOf(g.who) ? { text: { mother: '엄마', father: '아빠', grandmother: '할머니', teacher: '선생님' }[roleOf(g.who) as string] ?? soft(this.sim.person(g.who as PersonId).name.given), en: { mother: 'Mum', father: 'Dad', grandmother: 'Grandma', teacher: 'your teacher' }[roleOf(g.who) as string] ?? this.sim.person(g.who as PersonId).name.latin } : g.who ? { text: '콩이', en: 'Kong' } : noun(h.said.text)); if (!w) return null; this.asked = null; p.of = { text: w.text, en: w.en }; this.sim.service('days').note(`drew.${w.text}`); this.sim.service('days').grow('told about a drawing', 0.03);
      if (r === 'mother' || r === 'father' || r === 'grandmother') { const self = { mother: '엄마', father: '아빠', grandmother: '할머니' }[r]; if (w.text === self) return S(`${iya(self)}? 우와, 똑같다! 사랑해.`, `It’s me? Wow, it looks just like me! I love you.`, 'hug'); return { say: [{ text: `아, ${guna(w.text)}! 정말 잘 그렸네.`, en: `Ah, it’s ${w.en}! That’s really good.`, to: PLAYER, gesture: 'clap' }, { text: '냉장고에 붙여 놓자.', en: 'Let’s put it up on the fridge.', to: PLAYER }] }; } if (r === 'teacher') return S(`아, ${guna(w.text)}! 정말 멋져요. 다 같이 볼까요?`, `Ah, it’s ${w.en}! Wonderful. Shall we show everyone?`, 'clap'); if (r === 'doyun') return S(`${iya(w.text)}? ...좀 잘 그렸네.`, `${w.en}? …It’s all right, I suppose.`); if (r === 'sibling') return S(`${w.text}! 우아!`, `${w.en}! Ooh!`); return S(`아, ${guna(w.text)}! 잘 그렸다.`, `Ah, it’s ${w.en}! That’s good.`, 'nod');
    };
    air.listen({ id: 'touch.picture', ears: 'anyone', rank: 88, hear: told });
    // "콩이야!" calls the dog, and he comes; whoever asked about the drawing has their answer all the same.
    this.sim.bus.on('kid.said', s => { const a = this.asked; if (!a || s.by !== PLAYER || s.gist.kind !== 'call') return; this.soon(0.1, () => { const w = this.sim.people.get(a.by); if (this.asked !== a || !w || dist(w.pose, this.sim.player.pose) > 6) return; const r = told({ ear: a.by, said: s }); if (r) { air.hush(a.by); air.answer(s, a.by, r); } }); });
  }
  save() { return { asked: this.asked, last: [...this.last] }; } load(d: { asked: { by: PersonId; id: string; at: number } | null; last: [string, number][] }) { this.asked = d.asked; this.last = new Map(d.last); this.due = []; }
}
/** the ball -> a ball, the milk -> milk. */
const one = (en: string) => (/^the /.test(en) && !/milk|water|crayons|sand|rice|bread|clothes|floor|jeans|sneakers/.test(en) ? en.replace(/^the /, /^the [aeiou]/.test(en) ? 'an ' : 'a ') : en.replace(/^the /, ''));
/** "공룡이야!", "음, 로봇": the noun a child holds a drawing up with. */
function noun(text: string): { text: string; en: string } | null { const w = text.replace(/[!?.~,…]/g, ' ').trim().split(/\s+/).filter(x => !/^(이거|이건|이게|음|어|응|그거|내가|그린|제가|네)$/.test(x)).pop()?.replace(/(이에요|예요|이야|야|이요|요|입니다)$/, ''); return w && /^[가-힣]{1,6}$/.test(w) ? { text: w, en: `‘${w}’` } : null; }
export type { Pose, ItemId }; export { ID };
