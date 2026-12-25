import { dist, PLAYER, turn, type Json, type Meaning, type PersonId, type PlaceId, type Pose } from '../../core';
import { ID, kidModule, REACH, type Answer, type Ear, type HearingService, type Heard, type Idea, type Line, type Listener, type Said } from '../contract';
import { read } from './read';
import { roman } from '../../lang/ko/hangul';

/** Speech in the air. Whoever is near enough hears it; the likeliest listener answers, one voice at a time. */
export default kidModule({ id: 'kid.hearing', setup(reg) {
  const { sim } = reg, listeners: Listener[] = [], ideas = new Map<string, () => Idea[]>(); let ids = 0, all: Said[] = [], floor: { by: Ear; until: number } | null = null, queue: { ear: Ear; line: Line; at: number; then?: () => void }[] = [];
  const person = (e: Ear) => (e.startsWith('p:') ? sim.people.get(e as PersonId) : undefined), where = (e: Ear): { pose: Pose; place: PlaceId | null } | null => person(e) ?? sim.service('pets').get(e as `pet:${string}`) ?? null;
  const nothing: Meaning = { acts: [], manner: { level: 'unmarked', courtesy: 0, warmth: 0 }, clarity: 0, slips: [], lost: [] }, dog = () => { const d = sim.service('pets').all()[0]; return d ? { id: d.id, name: d.name.text } : null; };
  const parse = (text: string, by: Ear): Meaning => { const p = person(by); if (!p) return nothing; const pl = p.place ? sim.place(p.place) : null; return sim.lang.parse(text, { speaker: p, listener: null, place: pl, before: [], now: sim.now, near: [] }); };
  /** How much of it arrives, 0..1; and from how far. */
  const reach = (s: Said, e: Ear) => { const w = where(e); if (!w) return { gap: 99, clear: 0 }; const gap = Math.hypot(dist(s.pose, w.pose), (s.pose.y - w.pose.y) * 2), r = REACH[s.loud], wall = s.place === w.place ? 1 : 0.5; return { gap, clear: gap <= r.clear * wall ? 1 : Math.max(0, 1 - (gap - r.clear * wall) / ((r.faint - r.clear) * wall)) }; };
  /** Real seconds the line takes. A grown-up speaks slowly to a five-year-old. */
  const seconds = (text: string) => Math.max(0.9, 0.5 + text.replace(/\s/g, '').length * 0.15);
  const ears = (): Ear[] => [...[...sim.people.values()].filter(p => p.id !== PLAYER && p.died === undefined && p.doing.act !== 'gone' && Math.abs(p.pose.x - sim.player.pose.x) < 60 && Math.abs(p.pose.z - sim.player.pose.z) < 60).map(p => p.id as Ear), ...sim.service('pets').all().map(p => p.id)];

  /** A name keeps its sound in the English. */ const inEnglish = (en: string): string => { const n = sim.player.name.given; if (!/[가-힣]/.test(n) || !en.includes(n)) return en; const r = roman(n); return en.replaceAll(n, r[0].toUpperCase() + r.slice(1)); };
  function say(by: Ear, line: Line): Said {
    const w = where(by) ?? sim.player, meaning = parse(line.text, by), r = read(line.text, meaning, dog()), s: Said = { id: ++ids, at: sim.now, by, text: line.text, en: inEnglish(line.en), loud: line.loud ?? 'talk', pose: { x: w.pose.x, y: w.pose.y, z: w.pose.z }, place: w.place, ...(line.to ? { to: line.to } : {}), gist: r.gist, meaning, ...(r.right ? { right: r.right } : {}) };
    if (reach(s, PLAYER).clear > 0) { all.push(s); if (all.length > 60) all = all.slice(-60); }
    const p = person(by), secs = seconds(line.text); if (p) { const to = line.to && where(line.to); if (by !== PLAYER && to) p.pose.yaw = Math.atan2(to.pose.x - p.pose.x, to.pose.z - p.pose.z); if (line.gesture) sim.act(p.id, { do: 'gesture', what: line.gesture, ...(line.to?.startsWith('p:') ? { to: line.to as PersonId } : {}) }); sim.bus.emit('talk.turn', { talk: 0, by: p.id, line: s.id, seconds: secs, slow: false }); }
    if (by !== PLAYER) floor = { by, until: sim.tick + secs * 20 };
    sim.bus.emit('kid.said', s); offer(s); return s;
  }
  /** Asks the listeners in turn: whoever is meant first, then rank, then nearness. */
  function offer(s: Said): void {
    if (s.by !== PLAYER && !s.to) return; const me = where(s.by); if (!me) return; const face = me.pose.yaw;
    const everybody = (s.by === PLAYER ? ears() : s.to ? [s.to] : []).filter(e => e !== s.by && e !== PLAYER).map(ear => { const r = reach(s, ear), at = where(ear)!.pose, seen = r.gap < 3.2 && Math.abs(turn(face, Math.atan2(at.x - me.pose.x, at.z - me.pose.z))) < 0.8; return { ear, ...r, seen, named: s.to === ear || s.gist.who === ear }; }).filter(x => x.clear > 0).sort((a, b) => a.gap - b.gap);
    // News, needs and questions are for somebody who can do something about them: not for a baby, while there is anybody else.
    const baby = (e: Ear) => { const p = person(e); return !!p && sim.now - p.born < 3.5 * 84 * 86400; }, around = s.by === PLAYER && /^(tell|tattle|feel|need|help|want|ask|show)/.test(s.gist.kind) && !/까꿍|아가야/.test(s.text) && everybody.some(x => x.ear.startsWith('p:') && x.gap < 4.5 && !baby(x.ear)) ? everybody.filter(x => x.named || !baby(x.ear)) : everybody;
    /* An answer goes to whoever has just spoken to you, unless you call somebody else. */ const spoke = s.by === PLAYER && !s.gist.who && !s.to && !/^(play|greet|bye|ask|call|command|show|give|help)/.test(s.gist.kind) ? all.findLast(q => q.id !== s.id && q.to === PLAYER && q.by.startsWith('p:') && q.by !== PLAYER) : undefined, back = spoke && s.at - spoke.at < 220 ? around.find(x => x.ear === spoke.by)?.ear : undefined;
    const lone = around.filter(x => x.gap < 3).length === 1, asleep = (e: Ear) => person(e)?.doing.act === 'sleep' && s.loud === 'whisper', faced = around.find(x => x.seen);
    const tries = around.filter(x => !asleep(x.ear)).flatMap(x => { const h: Heard = { said: s, ear: x.ear, gap: x.gap, clear: x.clear, meant: x.named || x.ear === back || x === faced || (lone && x.gap < 3), before: all.filter(q => q.id !== s.id).slice(-12) }; return listeners.filter(l => l.ears === 'anyone' ? x.ear.startsWith('p:') : l.ears.includes(x.ear)).map(l => ({ l, h, weight: l.rank + (x.named ? 60 : x.ear === back ? 45 : h.meant ? 25 : 0) - x.gap * 0.8 })); }).sort((a, b) => b.weight - a.weight);
    if (s.by === PLAYER) for (const x of around) if (x.ear !== PLAYER) hush(x.ear); // People stop to listen to a child.
    for (const { l, h } of tries) { if (l.rank <= 20 && api.thinker && h.meant && s.by === PLAYER && api.thinker(h)) return; const a = l.hear(h); if (!a) continue; answer(s, h.ear, a); if (!a.more) return; }
  }
  function answer(_to: Said, ear: Ear, a: Answer): void { const l = a.say ?? []; if (!l.length) { a.then?.(); return; } let at = sim.tick; l.forEach((line, i) => queue.push({ ear, line, at: (at += Math.round((line.wait ?? (i ? 0.25 : 0.55)) * 20)), ...(i === l.length - 1 && a.then ? { then: a.then } : {}) })); }
  /** What was still going to be said is dropped; what was going to be done still happens. */
  function hush(e: Ear): void { const mine = queue.filter(q => q.ear === e); queue = queue.filter(q => q.ear !== e); if (floor?.by === e) floor = null; for (const q of mine) q.then?.(); }

  const api: HearingService = {
    say, answer, hush, thinker: null, listen: l => void listeners.push(l), suggest: (id, fn) => void ideas.set(id, fn), log: () => all, read: t => read(t, parse(t, PLAYER), dog()), busy: who => (who ? floor?.by === who || queue.some(q => q.ear === who) : !!floor || queue.length > 0),
    ideas(limit = 8) { const seen = new Set<string>(), /** "안아 줘" and "엄마, 안아 줘!" are one wish. */ bare = (t: string) => t.replace(/^(엄마|아빠|할머니),\s*/, '').replace(/[\s.!~]/g, ''); return [...ideas.values()].flatMap(f => f()).sort((a, b) => b.weight - a.weight).filter(i => !seen.has(bare(i.text)) && seen.add(bare(i.text))).slice(0, limit); },
  };
  reg.service('hearing', api);
  // The last resort, for anybody at all: kind, short, and it never asks for a better sentence.
  api.listen({ id: 'anyone', ears: 'anyone', rank: 0, hear: h => {
    if (!h.meant || h.said.by !== PLAYER) return null; const p = person(h.ear)!, years = (sim.now - p.born) / (84 * 86400), g = h.said.gist.kind, kid = years < 13, L = (text: string, en: string, gesture = 'nod'): Answer => ({ say: [{ text, en, to: PLAYER, gesture }] });
    if (years < 3.5) return L('으응!', 'Uh-huh!'); if (g === 'greet') return kid ? L('안녕!', 'Hi!', 'wave') : L('어, 안녕? 아이고, 인사도 잘하네.', 'Oh, hello! What nice manners.', 'wave'); if (g === 'bye') return kid ? L('안녕! 또 봐!', 'Bye! See you!', 'wave') : L('그래, 조심해서 가.', 'All right, mind how you go.', 'wave');
    if (g === 'thank') return L(kid ? '응!' : '아이고, 예뻐라.', kid ? 'Sure!' : 'Aren’t you sweet.'); return kid ? L('응? 뭐라고?', 'Huh? What?') : L('응, 그랬어? 엄마는 어디 계셔?', 'Is that so? And where’s your mum?');
  } });
  reg.system({ id: 'kid.hearing', order: 620,
    step() { if (floor && sim.tick >= floor.until) { floor = null; } if (floor || !queue.length || sim.skipping) return; const i = queue.findIndex(q => sim.tick >= q.at); if (i < 0) return; const [q] = queue.splice(i, 1); for (const r of queue) r.at = Math.max(r.at, sim.tick + 5); say(q.ear, q.line); if (q.then) { const f = floor as { until: number } | null, done = q.then; pending.push({ at: f ? f.until - 8 : sim.tick, done }); } },
    save: () => ({ ids, all }) as unknown as Json, load(d) { const s = d as unknown as { ids: number; all: Said[] }; ids = s.ids; all = s.all; queue = []; floor = null; },
  });
  const pending: { at: number; done: () => void }[] = []; reg.system({ id: 'kid.hearing.after', order: 621, step() { for (let i = pending.length - 1; i >= 0; i--) if (sim.tick >= pending[i].at) pending.splice(i, 1)[0].done(); } });
  void ID;
} });
