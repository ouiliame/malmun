import { dist, PLAYER, YEAR, type PersonId, type Registry } from '../core';
import { call, CAST, soft } from '../kid/cast';
import { ID, near, roleOf, type Answer, type Ear, type Heard, type Idea, type Line, type Role, type Said } from '../kid/contract';
import { dated, reported, told as clause, turned, youEn, type Told } from '../lang/ko/hearsay';
import type { Reply } from './contract';

/** One thing the child has told somebody. */
export interface Memory { said: number; day: number; text: string; /** As it was said, before anybody put it better. */ raw: string; en: string; ears: Ear[]; /** Who passed it on to whom. */ from: Record<string, Ear>; /** Whispered, or called a secret: it goes no further. */ secret: boolean; /** Who has come back to it, and the last day anybody did: once a day is enough. */ back: Ear[]; on: number; /** Somebody has told somebody else about it in the child's hearing. */ aired: boolean; /** Somebody did it to the child. */ sore?: boolean }
type L2 = [ko: string, en: string, gesture?: string];
type Kind = 'mother' | 'father' | 'gran' | 'teacher' | 'kid' | 'old' | 'shop';
type Mood = 'sad' | 'will' | 'no' | 'glad';

const SAD = /무서|무섭|울었|울어|아팠|아파|놀렸|놀려|뺏|때렸|때려|밀었|밀어서|속상|슬[프퍼]|넘어|잃어|혼났|미워|괴롭|안 놀아|안 끼워|쫓아|가져갔|망가|부서|부쉈|쏟았/, KINDLY: Record<Mood, Record<Kind, L2>> = {
  sad: { mother: ['이제 괜찮아?', 'Are you all right now?', 'comfort'], father: ['지금은 괜찮아, 대장?', 'Are you all right now, chief?', 'comfort'], gran: ['아이고, 이제 괜찮아?', 'Oh dear, are you all right now?', 'comfort'], teacher: ['이제 괜찮아요?', 'Are you all right now?', 'comfort'], kid: ['지금은 괜찮아?', 'You OK now?'], old: ['이제 좀 괜찮니?', 'Are you a bit better now?'], shop: ['이제 괜찮아?', 'Are you all right now?'] },
  will: { mother: ['진짜야? 엄마도 같이 할까?', 'Really? Shall I join in?'], father: ['진짜? 아빠도 끼워 줘!', 'Really? Count me in!', 'laugh'], gran: ['정말? 할머니도 데려가 줄 거야?', 'Really? Will you take me along?', 'laugh'], teacher: ['정말이에요? 선생님도 궁금해요.', 'Is that so? I’d love to know more.'], kid: ['진짜? 나도 나도!', 'Really? Me too, me too!', 'cheer'], old: ['허허, 정말이니?', 'Ho ho, is that so?', 'laugh'], shop: ['어머, 정말이야?', 'My, is that so?'] },
  no: { mother: ['아직도 그래?', 'Do you still feel that way?'], father: ['오늘도 그래?', 'Today too?'], gran: ['왜, 무슨 일 있었어?', 'Why, did something happen?'], teacher: ['오늘은 어때요?', 'How about today?'], kid: ['왜? 왜?', 'Why? Why?'], old: ['그래, 지금도 그러니?', 'And do you still think so?'], shop: ['호호, 아직도 그래?', 'Ho ho, still?', 'laugh'] },
  glad: { mother: ['재밌었어? 또 얘기해 줘.', 'Was it fun? Tell me more.'], father: ['우와, 재밌었어? 아빠도 부르지!', 'Wow, was it fun? You should have called me!', 'laugh'], gran: ['아이고, 재밌었겠네. 어땠어?', 'My, that must have been fun. How was it?', 'laugh'], teacher: ['재밌었어요? 더 얘기해 줄래요?', 'Was it fun? Will you tell me more?'], kid: ['재밌었어? 나도 할래!', 'Was it fun? I want to do it too!', 'cheer'], old: ['허허, 재미있었겠구나. 그래, 어땠니?', 'Ho ho, that sounds fun. And how was it?', 'laugh'], shop: ['어머, 좋았겠다! 재밌었어?', 'Oh, lucky you! Was it fun?'] },
};
const YES: Record<Kind, L2> = { mother: ['역시! 엄마가 다 기억하지.', 'I knew it! I remember everything.', 'pat'], father: ['그렇지! 우리 대장 멋지다.', 'That’s it! Well done, chief.', 'laugh'], gran: ['그랬구나. 말도 어쩜 이렇게 잘해.', 'So that’s how it was. How well you tell it.', 'pat'], teacher: ['그랬군요! 말해 줘서 고마워요.', 'I see! Thank you for telling me.', 'nod'], kid: ['우와, 진짜구나!', 'Wow, so it’s true!', 'cheer'], old: ['허허, 그랬구나.', 'Ho ho, so that’s how it was.', 'nod'], shop: ['그랬어? 호호, 우리 동네 소식은 내가 다 알지.', 'Did you? Ho ho, I know all the news round here.', 'laugh'] };
const NO: Record<Kind, L2> = { mother: ['어? 아니었어? 엄마가 잘못 들었나 보다.', 'Oh? It wasn’t like that? I must have got it wrong.'], father: ['아니야? 아빠 귀가 이상한가?', 'No? Is there something wrong with my ears?', 'laugh'], gran: ['아니야? 할머니가 잘못 들었네.', 'No? I got it wrong, then.'], teacher: ['아, 아니었어요? 알려 줘서 고마워요.', 'Oh, it wasn’t? Thank you for telling me.'], kid: ['에이, 아니야? 난 진짜인 줄 알았지!', 'Aw, no? I thought it was true!'], old: ['아니라고? 허허, 할아버지가 잘못 들었구나.', 'No? Ho ho, I misheard.', 'laugh'], shop: ['아니야? 어머, 내가 잘못 들었네.', 'No? My, I got that wrong.'] };
/** The one who is told says something to that. */
const WELL: Record<'father' | 'mother' | 'grandmother', Record<Mood, L2>> = {
  father: { sad: ['그랬어? 이따 꼭 안아 줘야겠다.', 'Really? I’ll have to give a big hug later.'], will: ['하하, 누구 닮았지?', 'Ha ha, who does that remind you of?', 'laugh'], no: ['하하, 나 어릴 때랑 똑같네.', 'Ha ha, just like me as a boy.', 'laugh'], glad: ['진짜? 대단한데!', 'Really? Impressive!', 'laugh'] },
  mother: { sad: ['어머, 그랬어? 몰랐네.', 'Oh, really? I didn’t know.'], will: ['정말? 귀여워라.', 'Really? How sweet.', 'laugh'], no: ['그래? 왜 그럴까?', 'Is that so? I wonder why.'], glad: ['정말? 재밌었겠다!', 'Really? That sounds fun!', 'laugh'] },
  grandmother: { sad: ['아이고, 저런. 많이 놀랐겠네.', 'Oh dear, oh dear. What a fright.'], will: ['아이고, 기특해라.', 'Bless the child.', 'laugh'], no: ['그럴 수도 있지, 애들은.', 'Well, children are like that.', 'nod'], glad: ['그랬대? 아이고, 귀여워라.', 'Is that so? How sweet.', 'laugh'] },
};
/** The same to somebody one says 요 to: a mother-in-law, one's own mother, the teacher. */
const WELL_YO: typeof WELL = {
  father: { sad: ['그랬어요? 이따 꼭 안아 줘야겠네요.', WELL.father.sad[1]], will: ['하하, 누구 닮았죠?', WELL.father.will[1], 'laugh'], no: ['하하, 저 어릴 때랑 똑같네요.', WELL.father.no[1], 'laugh'], glad: ['진짜요? 대단한데요!', WELL.father.glad[1], 'laugh'] },
  mother: { sad: ['어머, 그랬어요? 몰랐네요.', WELL.mother.sad[1]], will: ['정말요? 귀여워라.', WELL.mother.will[1], 'laugh'], no: ['그래요? 왜 그럴까요?', WELL.mother.no[1]], glad: ['정말요? 재밌었겠네요!', WELL.mother.glad[1], 'laugh'] },
  grandmother: { sad: ['아이고, 저런. 많이 놀랐겠네요.', WELL.grandmother.sad[1]], will: ['아이고, 기특해라.', WELL.grandmother.will[1], 'laugh'], no: ['애들이 그럴 수도 있죠.', WELL.grandmother.no[1], 'nod'], glad: ['그랬대요? 아이고, 귀여워라.', WELL.grandmother.glad[1], 'laugh'] },
};
const CALM = ['wake', 'breakfast', 'walk_there', 'play', 'lunch', 'outside', 'walk_home', 'free', 'dinner', 'bath'], TELLS = ['tell', 'feel', 'tattle', 'refuse', 'show', 'unclear', 'praise'];
const DULL = /^(나 |저 )?(몰라|괜찮|알았|그냥|비밀|없어|있어|좋아|싫어|아니|다 했|잘 잤|이따)|비밀|쉬|똥|오줌|방[귀구]|^.{1,4}$/;

/** How it was for the child: nobody says "was it fun?" to a car that was taken away. */
export const moodOf = (m: Pick<Memory, 'text' | 'sore'>, q: Told): Mood => (m.sore || SAD.test(m.text) ? 'sad' : q.will ? 'will' : /싫/.test(m.text) || /없|안 /.test(q.quote) ? 'no' : 'glad');
/** What a child says travels. The mother tells the father at dinner, within hearing: 하루가 오늘 지호랑 집 만들었대. Next morning he asks: 어제 지호랑 집 만들었다며?
 *  It is the child's own sentence each time, turned as Korean turns it; a secret stays where it was told. */
export function news(reg: Registry, all: () => Memory[], think: (e: Ear, after: string) => Promise<Reply | null> | null, fit: (r: Reply, a: Ear) => Line | null) {
  const { sim } = reg, air = () => sim.service('hearing'), days = () => sim.service('days'), today = () => days().day(), me = () => sim.player; let quiet = 0, next = 0, count = { day: 0, asks: 0, tells: 0, who: [] as Ear[] }, open: { ear: Ear; until: number; m: Memory; mood: Mood } | null = null;
  const kindOf = (e: Ear): Kind | null => { const r = roleOf(e), p = sim.people.get(e as PersonId); if (!p) return null; const y = (sim.now - p.born) / YEAR; return r === 'mother' || r === 'father' || r === 'teacher' ? r : r === 'grandmother' ? 'gran' : r === 'neighbour' ? 'old' : r === 'shopkeeper' ? 'shop' : r && y > 4 && y < 13 ? 'kid' : null; };
  const good = (m: Memory) => (DULL.test(m.text) ? null : clause(m.text));
  const here = (e: Ear, m: number) => { const p = sim.people.get(e as PersonId); return !!p && !['gone', 'sleep'].includes(p.doing.act) && p.place === me().place && near(p.pose, me().pose) < m; }, name = () => soft(me().name.given), en = () => me().name.given;
  const lower = (t: string) => t.replace(/^(The|There|It|A|An|My|Your|He|She|We|They|You|This|That|Today|Yesterday|Our)\b/, x => x.toLowerCase());
  /** What this one says when it comes back to it. */
  function recall(e: Ear, m: Memory): { head: Line; tail: L2; mood: Mood } | null {
    const k = kindOf(e), q = good(m); /* Nobody has to be told what they were there for. */ const self = { mother: '엄마', father: '아빠', gran: '할머니', teacher: '선생님', kid: '', old: '할아버지', shop: '' }[k ?? 'kid']; if (!k || !q || (self && m.text.includes(self))) return null; const ago = today() - m.day, yo = k === 'teacher', by = m.from[e], who = by && roleOf(by), body = `${dated(turned(q.head, yo ? name() : '너'), ago, by ? q.past : true)}${q.quote}`, src = who ? `${CAST[who].call[0]}한테 들었어${yo ? '요' : ''}. ` : `${call(me().name.given)}, `, y = m.en && lower(youEn(ago ? m.en.replace(/\b(earlier )?today\b/gi, ago === 1 ? 'yesterday' : 'the other day') : m.en)), mood = moodOf(m, q);
    const text = src + body + (by ? (yo ? '면서요?' : '며?') : yo ? '고 했죠?' : '고 했지?'), said = who ? `${CAST[who].call[1][0].toUpperCase()}${CAST[who].call[1].slice(1)} told me. ` : `${en()}, `;
    return { head: { text, en: y ? (who ? `${said}I hear ${y}, is that right?` : `${said}you told me ${y}, didn’t you?`) : who ? `${said}Is it true?` : `${said}you told me about that, didn’t you?`, to: PLAYER, gesture: 'nod' }, tail: KINDLY[mood][k], mood };
  }
  function ask(e: Ear, m: Memory): boolean {
    const r = recall(e, m); if (!r) return false; const p = sim.person(e as PersonId); p.pose.yaw = Math.atan2(me().pose.x - p.pose.x, me().pose.z - p.pose.z); m.back.push(e); m.on = today(); count.asks++; count.who.push(e); next = sim.tick + 100 * 20; const s = air().say(e, r.head), from = sim.tick, wait = () => { open = { ear: e, until: sim.tick + 24 * 20, m, mood: r.mood }; }, done = (l: Line) => { if (heardChild > from) return; air().answer(s, e, { say: [l], then: wait }); wait(); }, own = { text: r.tail[0], en: r.tail[1], to: PLAYER, wait: 0.15, ...(r.tail[2] ? { gesture: r.tail[2] } : {}) };
    const t = think(e, r.head.text); if (t) void t.catch(() => null).then(a => done((a && fit(a, e)) ?? own)); else done(own); return true;
  }
  const HOW: Record<string, [string, string, polite: boolean]> = { 'mother/father': ['여보', 'Darling', false], 'father/mother': ['여보', 'Darling', false], 'mother/grandmother': ['어머니', 'Mother', true], 'father/grandmother': ['엄마', 'Mum', true], 'grandmother/mother': ['얘', 'Dear', false], 'grandmother/father': ['얘', 'Son', false], 'teacher/mother': ['어머니', 'Mrs Seo', true], 'teacher/grandmother': ['할머니', 'Grandmother', true] };
  /** Told to somebody else in the child's hearing. */
  function tell(m: Memory, by: Role, to: 'mother' | 'father' | 'grandmother'): boolean {
    const q = good(m), h = HOW[`${by}/${to}`]; if (!q || !h || /엄마|아빠|할머니|선생님/.test(m.text)) return false; const mood = moodOf(m, q), text = `${h[0]}, ${reported(q, name(), today() - m.day)}${h[2] ? '요' : ''}.`, w = (by === 'teacher' || by === 'grandmother' ? WELL_YO : WELL)[to][mood]; m.aired = true; count.tells++; next = sim.tick + 60 * 20;
    m.ears.push(ID[to]); m.from[ID[to]] = ID[by]; const said = air().say(ID[by], { text, en: m.en ? `${h[1]}, ${en()} says: “${m.en.replace(/[.!]+$/, '')}.”` : `${h[1]}, ${en()} told me something.`, to: ID[to] }); air().answer(said, ID[to], { say: [{ text: w[0], en: w[1], to: ID[by], ...(w[2] ? { gesture: w[2] } : {}) }] }); return true;
  }
  let heardChild = 0; reg.on('kid.said', s => { quiet = sim.tick; if (s.by === PLAYER) heardChild = sim.tick; });
  return {
    /** Whoever was told, or was told by somebody who was. */ knows: (e: Ear, text: string): boolean => { const n = (t: string) => t.replace(/[^가-힣]/g, '').replace(/요$/, ''), t = n(text); return t.length > 3 && all().some(m => m.day >= today() - 1 && m.ears.includes(e) && (n(m.text) === t || n(m.raw) === t)); },
    /** For the tests, and for whoever writes a scene. */ recall, tell, ask,
    pass(from: Ear, to: Ear[]): void { for (const m of all()) if (m.day === today() && !m.secret && m.ears.includes(from)) for (const e of to) if (!m.ears.includes(e)) { m.ears.push(e); m.from[e] = from; } },
    hear(h: Heard): Answer | null {
      if (!open || open.ear !== h.ear || h.said.by !== PLAYER || sim.tick > open.until || h.clear < 0.4) return null; const o = open, k = kindOf(o.ear)!, t = h.said.text, g = h.said.gist.kind, L = (l: L2): Answer => ({ say: [{ text: l[0], en: l[1], to: PLAYER, ...(l[2] ? { gesture: l[2] } : {}) }] }), by = o.m.from[o.ear], who = by && roleOf(by);
      if (/누가/.test(t) || /who (told|said)/i.test(t)) { open = null; const yo = k === 'teacher'; return L(who ? [`${CAST[who].call[0]}${/[가-힣]$/.test(CAST[who].call[0]) && (CAST[who].call[0].charCodeAt(CAST[who].call[0].length - 1) - 0xac00) % 28 ? '이' : '가'} 그랬${yo ? '죠' : '지'}!`, `${CAST[who].call[1]} did!`, 'laugh'] : [yo ? '하루가 말해 줬잖아요!'.replace('하루', name()) : '네가 그랬잖아!', 'You did!', 'laugh']); }
      if (g === 'yes') { open = null; days().grow('telling', 0.01); return L(YES[k]); } if (g === 'no' && /^(아니|no)/i.test(t.trim()) && t.length < 8) { open = null; return L(NO[k]); } if (['tell', 'feel', 'praise', 'show'].includes(g)) { open = null; days().grow('telling', 0.02); } return null;
    },
    ideas(): Idea[] { if (!open || sim.tick > open.until || !here(open.ear, 8)) return []; const yo = kindOf(open.ear) === 'teacher' || kindOf(open.ear) === 'old' || kindOf(open.ear) === 'shop', to = { to: open.ear }, y = yo ? '요' : ''; return [{ text: yo ? '네, 맞아요!' : '응, 맞아!', en: 'Yes, that’s right!', kind: 'yes', weight: 0.97, ...to }, open.mood === 'sad' ? { text: `이제 괜찮아${y}`, en: 'I’m all right now', kind: 'feel', weight: 0.965, ...to } : open.mood === 'no' ? { text: `아직 싫어${y}`, en: 'I still don’t like it', kind: 'refuse', weight: 0.95, ...to } : { text: `또 하고 싶어${y}`, en: 'I want to do it again', kind: 'want', weight: 0.965, ...to }, { text: `누가 그래${y}?`, en: 'Who told you that?', kind: 'ask_who', weight: 0.96, ...to }]; },
    /** So that a life goes on the same after it is loaded. */ save: () => ({ quiet, next, count, heardChild, open: open && { ear: open.ear, until: open.until, said: open.m.said, mood: open.mood } }),
    load(d: { quiet?: number; next?: number; count?: typeof count; heardChild?: number; open?: { ear: Ear; until: number; said: number; mood: Mood } | null } | undefined): void { quiet = d?.quiet ?? sim.tick; next = d?.next ?? 0; heardChild = d?.heardChild ?? 0; count = d?.count ?? count; const m = d?.open && all().find(x => x.said === d.open!.said); open = m ? { ear: d!.open!.ear, until: d!.open!.until, mood: d!.open!.mood, m } : null; },
    step(): void {
      if (sim.skipping) { quiet = sim.tick; return; } if (open && sim.tick > open.until) open = null; if (sim.tick % 20 || sim.tick < next || sim.tick - quiet < 5 * 20 || sim.rate < 5 || me().doing.act === 'sleep' || open) return; const scene = days().scene().id; if (!CALM.includes(scene) || air().busy()) return;
      if (count.day !== today()) count = { day: today(), asks: 0, tells: 0, who: [] }; const l = all().filter(m => m.day >= today() - 2 && !DULL.test(m.text)).reverse(); if (!l.length || air().ideas(5).some(i => i.weight >= 0.95 && i.kind !== 'need')) return;
      // First what the grown-ups say to each other, for it is how the news gets about.
      if (count.tells < 3) for (const m of l) if (!m.secret && !m.aired && m.day >= today() - 1) for (const by of ['mother', 'father', 'grandmother', 'teacher'] as const) if (m.ears.includes(ID[by]) && !m.from[ID[by]] && here(ID[by], 6)) for (const to of ['father', 'mother', 'grandmother'] as const) if (to !== by && !m.ears.includes(ID[to]) && here(ID[to], 7) && dist(sim.person(ID[by]).pose, sim.person(ID[to]).pose) < 6 && tell(m, by, to)) return;
      if (count.asks < 4) for (const m of l) for (const e of m.ears) if (m.on !== today() && !m.back.includes(e) && m.back.length < 2 && !count.who.includes(e) && (m.day < today() || m.from[e]) && here(e, 4) && ask(e, m)) return;
    },
  };
}
export const keepable = (s: Said): boolean => (TELLS.includes(s.gist.kind) || (s.gist.kind === 'need' && !!clause(s.text)?.past)) && s.text.replace(/\s/g, '').length > 3;
