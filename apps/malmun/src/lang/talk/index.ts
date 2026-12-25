import './contract';
import { defineModule, dist, PLAYER, type LocalText, type Offer, type Person, type PersonId, type PlaceId } from '../../core';
import { makeBook } from './book';
import type { DialogueService } from './contract';
import { josa, roman } from '../ko/hangul';
import { makeIdeas } from './ideas';
import { makeLevel } from './level';
import { makeTalks, seconds } from './talks';
import { makeWords } from './words';

/** Conversations: turns, silence, misunderstanding and repair, words met, the phrasebook. Headless. */
export default defineModule({ id: 'talk', setup(reg) {
  const { sim } = reg, ko = () => sim.plan.lang === 'ko', words = makeWords(reg), level = makeLevel(reg), talks = makeTalks(reg, level), ideas = makeIdeas(reg, talks), book = makeBook(reg), named = new Set<PersonId>();
  let hail: { who: PersonId; at: number } | null = null;

  const called: DialogueService['called'] = id => {
    const p = sim.person(id), full = !ko() ? p.name.given : sim.service('family').age(id) < 14 ? p.name.given : `${p.name.family}${p.name.given}`; if (id === PLAYER) return { text: ko() ? '나' : 'moi', en: 'you', known: true };
    if (named.has(id) || sim.service('mind').opinion(PLAYER, id).known > 0.25) return { text: full, en: p.name.latin, known: true };
    const role = p.job && p.job.place === p.place ? sim.lang.words(p.job.role)[0] : undefined; if (role) return { text: role.lemma, en: `the ${role.en}`, known: false };
    const age = sim.service('family').age(id), f = p.sex === 'f';
    const t: [string, string, string] = age < 14 ? (f ? ['여자아이', 'une fillette', 'a girl'] : ['남자아이', 'un petit garçon', 'a boy']) : age > 67 ? (f ? ['할머니', 'une vieille dame', 'an old lady'] : ['할아버지', 'un vieux monsieur', 'an old man']) : age < 30 ? (f ? ['젊은 여자', 'une jeune femme', 'a young woman'] : ['젊은 남자', 'un jeune homme', 'a young man']) : f ? ['여자분', 'une dame', 'a woman'] : ['남자분', 'un monsieur', 'a man'];
    return { text: t[ko() ? 0 : 1], en: t[2], known: false };
  };
  const dialogue: DialogueService = { approach: talks.approach, leave: talks.leave, thinking: talks.thinking, point: talks.point, pointed: talks.pointed, hurry: talks.hurry, around: ideas.around, ideas: ideas.ideas, vary: ideas.vary, called, explained: l => talks.explained.has(l), seconds: (l, slow) => seconds(l.text, slow) };
  reg.service('talk', talks.talk); reg.service('words', words); reg.service('phrasebook', book); reg.service('dialogue', dialogue);

  // Speaking to someone who isn't in a talk yet starts one. Without words it only catches their eye.
  reg.action('say', (p, a, next) => {
    if (p.id !== PLAYER || !a.to.length || talks.talk.current(PLAYER)?.people.includes(a.to[0])) return !a.text && !a.meaning ? { ok: true } : next();
    if (!a.text && !a.meaning) return dialogue.approach(a.to[0]);
    if (a.to.every(q => sim.people.has(q) && dist(sim.person(q).pose, p.pose) < 4.5)) talks.talk.open([PLAYER, ...a.to]); return next();
  });
  reg.action('phone', (p, a) => (p.id === PLAYER ? talks.call(a.to, a.text) : { ok: false, why: 'not_yet' }));

  // Every word heard, overheard nearby or used leaves a trace.
  reg.on('talk.said', ({ talk, line }) => {
    const me = line.by === PLAYER, mine = me || line.to.includes(PLAYER); if (!mine && dist(sim.person(line.by).pose, sim.player.pose) > 8) return;
    const seen = new Set<string>(); for (const t of line.tokens) if (t.lemma && !seen.has(t.lemma)) { seen.add(t.lemma); if (!me || line.meaning.clarity >= 0.35) words.met(t.lemma, me ? 'said' : 'heard'); }
    // The name the player gives is their name from then on; giving it again puts it right.
    if (me) for (const a of line.meaning.acts) if (a.act === 'introduce' && a.who.ref === 'me' && a.name && a.name !== sim.player.name.given && !/^unknown$/i.test(a.name)) { const n = a.name.trim().slice(0, 40); if (!/\p{L}/u.test(n)) continue; sim.player.name.given = n; sim.player.name.latin = /[가-힣]/.test(n) ? roman(n).replace(/^./, c => c.toUpperCase()) : n; }
    if (!me && mine) { for (const a of line.meaning.acts) if ((a.act === 'introduce' && a.who.ref === 'me') || (a.act === 'tell' && a.prop.pred === 'person.name')) named.add(line.by); if (talk === null && /* 'Enjoy your meal' wants no answer. */ !line.meaning.acts.every(a => a.act === 'wish' || a.act === 'farewell')) hail = { who: line.by, at: sim.tick }; }
  });
  reg.system({ id: 'talk.names', order: 630, save: () => [...named], load(d) { named.clear(); for (const p of d as PersonId[]) named.add(p); hail = null; } });

  /** Can these two see each other to talk? In one room with nothing solid between, or through a door that stands open. */
  const outdoors = (id: PlaceId | null) => !id || !sim.plan.places.get(id)?.building;
  function facing(p: Person, q: Person, d: number): boolean {
    if (p.place !== q.place && !(outdoors(p.place) && outdoors(q.place))) { const side = (x: PlaceId | null) => (outdoors(x) ? null : x), a = side(p.place), b = side(q.place); if (!(sim.plan.places.get((a ?? b)!)?.doors ?? []).some(id => { const x = sim.plan.doors.get(id); return !!x && !!sim.doors.get(id)?.open && ((x.a === a && x.b === b) || (x.a === b && x.b === a)) && dist(x.at, p.pose) < 2.6; })) return false; }
    if (d < 0.5) return true; const dx = (q.pose.x - p.pose.x) / d, dz = (q.pose.z - p.pose.z) / d; return sim.service('ground').ray({ x: p.pose.x, y: p.pose.y + 1.5, z: p.pose.z }, { x: dx, y: 0, z: dz }, d) > d - 0.6;
  }
  reg.offers(p => {
    if (talks.talk.current(PLAYER)) return []; const out: Offer[] = [];
    for (const q of sim.people.values()) {
      if (q.id === PLAYER || q.died || q.doing.act === 'sleep' || (q.doing.vehicle && q.doing.vehicle !== p.doing.vehicle && !['bicycle', 'scooter'].includes(sim.vehicles.get(q.doing.vehicle)?.kind ?? ''))) continue; const d = dist(p.pose, q.pose), spoke = hail?.who === q.id && sim.tick - hail.at < 260; if (d > (spoke ? 4.4 : 2.7) || Math.abs(p.pose.y - q.pose.y) > 1.4 ) continue;
      const ahead = ((q.pose.x - p.pose.x) * Math.sin(p.pose.yaw) + (q.pose.z - p.pose.z) * Math.cos(p.pose.yaw)) / Math.max(d, 0.1); if (ahead < 0 && d > 1.1 && !spoke) continue; if (!facing(p, q, Math.hypot(q.pose.x - p.pose.x, q.pose.z - p.pose.z))) continue;
      const n = called(q.id), staff = !!q.job && q.job.place === q.place, young = sim.service('family').age(q.id) < 14, to = young ? `${josa(q.name.given, '이').replace(/(이|가)$/, x => (x === '이' ? '이' : ''))}에게` : `${n.text} 씨에게`, fr = n.known ? `à ${n.text}` : sim.service('family').age(q.id) < 14 ? (q.sex === 'f' ? 'à la petite' : 'au petit') : q.sex === 'f' ? 'à la dame' : 'au monsieur';
      const label: LocalText = ko() ? { text: spoke ? '대답하기' : n.known ? `${to} 말 걸기` : '말 걸기', en: `${spoke ? 'Answer' : 'Talk to'} ${n.en}` } : { text: `${spoke ? 'Répondre' : 'Parler'} ${fr}`, en: `${spoke ? 'Answer' : 'Talk to'} ${n.en}` };
      out.push({ id: `talk:${q.id}`, label, action: { do: 'say', text: '', to: [q.id] }, at: q.pose, rank: (spoke ? 12 : staff ? 8 : 5.5) - d * 0.5 + ahead * 0.4 });
    }
    return out;
  });
} });
