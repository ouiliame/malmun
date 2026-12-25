import { expect, test } from "bun:test";
import { DAY, EAR, SIGHT, World, type Happening, type Utterance, type Who } from "../src/sim/world";
import { WATERS, dist, land, route, step } from "../src/sim/island";
import { WATER, parse, parseSentence, plain, say as sayOne, type Clause, type Frame, type WaterId } from "../src/sim/language";

const DT = 1 / 20, SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const text = (fs: Frame[]) => fs.map((f) => JSON.stringify(f)).join();
const back = (r: string | undefined, u: Utterance) => (r === "me" ? u.who : r === "you" ? u.to : r?.startsWith("n:") ? "player" : r);
const QUESTIONS = ["Ketu anve yoko?", "Nu anke puako?", "An melina?", "Hesh anve yoko?", "Noana.", "Bashive boluna.", "Pim anve yoko?", "An Oreke tamoko?", "Tam anve yoko?", "Pisosuna.", "Mora anve yoko?", "Omana.", "An?", "Bua anve yoko?", "Kalave hashana.", "Nu anke hopuko?", "Bashive omana."];

/**
 * Runs ordinary days with a visitor who walks about and asks things, and checks every sentence at the moment it is said
 * against a separate record of where everyone was and what was done. Nothing is skipped: verbs, water, places, plans, negatives.
 */
function watch(seed: number, days: number, stage: number) {
  const w = new World(seed), at: { t: number; p: Record<string, { x: number; z: number; up: boolean; loc?: string }>; fish: number }[] = [], done = new Map<string, Happening>(), said: Utterance[] = [], rained: { a: number; b: number }[] = [];
  const count: Record<string, number> = {}, bad: string[] = []; let wet = false, ask = 0, eating = 0;
  w.name = "Tester"; w.toStage(stage); w.actors.pim.steps = [];
  const place = (id: string, t: number) => at[Math.min(at.length - 1, Math.max(0, Math.round(t / (DT * 5)) - 1))].p[id];
  const check = (u: Utterance) => {
    const oops = (why: string) => bad.push(`${why}: ${u.who} said "${u.text}" at ${u.t.toFixed(1)}`);
    if (!parse(u.text, w.name).every((p) => !p.trouble)) oops("not grammatical");
    if (u.who === "player") return;
    if (text(parse(u.text, w.name).map((p) => p.frame!)) !== text(u.frames.map((f) => parseSentence(sayOne(f), w.name).frame!))) oops("reads back differently");
    const me = w.actors[u.who];
    for (const f of u.frames) {
      if (f.t !== "clause" || f.mood === "do" || f.mood === "ask") continue;
      const c = f as Clause, abs = back(c.abs, u), erg = back(c.erg, u), loc = back(c.loc, u), doer = erg ?? abs, kind = c.v in WATER ? "water" : c.v === "yo" ? "place" : c.neg ? "not" : c.asp === "will" ? "plan" : c.mood;
      count[kind] = (count[kind] ?? 0) + 1;
      if (c.v in WATER) {
        const spot = loc ? w.locate(loc, me) : undefined;
        if (c.v === "piso" && c.asp === "done") { if (!rained.some((r) => r.b < u.t) || w.rain > 0.5) oops("it has not finished raining"); }
        else if (c.asp !== "now") oops("nobody can know that");
        else if ((spot ? [spot] : [me, w.player]).some((q) => w.waterNow(c.v as WaterId, q)) === !!c.neg) oops("the water is not doing that");
        continue;
      }
      if (c.v === "yo") {
        const live = w.locate(abs!, me); if (!live) { oops("no such thing"); continue; }
        if (c.asp === "now" && loc && c.mood === "seen" && dist(live, me) < SIGHT && w.placeOf(live) !== loc) oops("it is not there");
        if (c.asp === "done" && loc && abs! in w.actors && !at.some((s) => s.p[abs!].loc === loc)) oops("it was never there");
        continue;
      }
      const same = [...done.values()].filter((h) => h.v === c.v && (!abs || h.abs === abs) && (!erg || h.erg === erg) && h.t0 <= u.t);
      if (c.asp === "will") { if (doer && doer in w.actors && !w.actors[doer as Who].soon) oops("no such plan"); continue; }
      if (c.neg) {
        if (c.v === "oki") { continue; } // "I did not see it" is checked by asking about things that were in plain sight, below
        if (c.asp === "now" && same.some((h) => (h.t1 ?? 1e9) > u.t)) oops("it is happening"); continue;
      }
      if (erg?.startsWith("w:")) continue;
      if (!same.length) { oops("false"); continue; }
      if (c.asp === "now" && !same.some((h) => (h.t1 ?? 1e9) > u.t - 1.2)) oops("no longer true");
      if (c.asp === "now" && c.v === "pua" && !w.items.some((i) => i.kind === abs && !i.gone && w.eater(i)?.id === erg)) oops("eating nothing");
      const could = doer === u.who || same.some((h) => { for (let t = h.t0; t <= Math.min(u.t, h.t1 ?? u.t); t += 0.25) { const m = place(u.who, t), it = place(doer!, t); if (m.up && dist(m, it) < SIGHT + 1.5) return true; } return false; });
      if (c.mood === "seen" && !could) oops("was not there to see it");
      if (c.mood === "told" && !said.some((o) => o.t < u.t && o.who !== u.who && o.frames.some((g) => g.t === "clause" && g.mood !== "guess" && g.v === c.v && back(g.abs, o) === abs && back(g.erg, o) === erg) && dist(place(o.who, o.t), place(u.who, o.t)) < EAR + 1)) oops("nobody told them");
      if (c.mood === "guess" && !(c.v === "pua" && erg === "bird") && !(c.v === "velu" && abs === "pole")) oops("no trace behind it");
    }
  };
  for (let i = 0; i < (days * DAY) / DT; i++) {
    w.update(DT);
    if (w.rain > 0.5 && !wet) { wet = true; rained.push({ a: w.t, b: 1e9 }); } if (w.rain < 0.12 && wet) { wet = false; rained[rained.length - 1].b = w.t; }
    if (i % 5 === 0) at.push({ t: w.t, p: Object.fromEntries(Object.values(w.actors).map((a) => [a.id, { x: a.x, z: a.z, up: a.pose !== "lie", loc: w.placeOf(a) }])), fish: 0 });
    for (const h of [...w.happenings, ...w.past.slice(-8)]) done.set(`${h.v}|${h.abs}|${h.erg}|${h.t0}`, h);
    eating = Math.max(eating, Object.values(w.actors).filter((a) => a.now?.v === "pua" && a.now.abs === "fish").length - w.items.filter((q) => q.kind === "fish" && !q.gone).length);
    const a = Math.floor(w.t / 40) * 2.4, r = 12 + 10 * Math.sin(w.t / 90), tx = Math.cos(a) * r, tz = Math.sin(a) * r;
    if (Math.hypot(tx - w.player.x, tz - w.player.z) > 1) w.movePlayer(tx - w.player.x, tz - w.player.z, DT); else w.movePlayer(0, 0, DT);
    if (i % 240 === 239) w.speak(QUESTIONS[ask++ % QUESTIONS.length]);
    for (const s of w.signals) if (s.k === "say") { check(s.u); said.push(s.u); }
    w.signals.length = 0;
  }
  const caught = [...done.values()].filter((h) => h.v === "hopu" && h.t1).length, eaten = [...done.values()].filter((h) => h.v === "pua" && h.abs === "fish" && h.t1 && h.t1 - h.t0 > 5.5).length;
  return { w, at, done: [...done.values()], said, count, bad, eating, caught, eaten };
}

for (const [seed, stage] of [[3, 3], [11, 2], [24, 4], [58, 3]]) test(`three days, seed ${seed}, story step ${stage}: every sentence is grammatical, true when said, and known the way its ending claims`, () => {
  const { said, count, bad, eating, caught, eaten } = watch(seed, 3, stage);
  expect(bad).toEqual([]);
  expect(said.length).toBeGreaterThan(150);
  for (const k of ["seen", "water", "place", "not"]) expect([k, (count[k] ?? 0) > 4]).toEqual([k, true]);
  if (stage > 2) { expect(count.told).toBeGreaterThan(3); expect(count.guess).toBeGreaterThan(0); }
  expect(eating).toBeLessThanOrEqual(0); // never more people eating fish than there are fish
  expect(eaten).toBeLessThanOrEqual(caught); expect(eaten).toBeGreaterThan(2);
}, 180000);

test("the shore moves with the tide and people keep out of deep water", () => {
  const { at } = watch(5, 1, 3);
  for (const s of at) for (const [id, p] of Object.entries(s.p)) if (id !== "player") expect(land(p.x, p.z)).toBeGreaterThan(-1.2);
});

test("life goes on after the boat is mended", () => {
  const w = new World(9); w.name = "Mara"; w.toStage(4); w.player.x = 20; w.player.z = 12; const did = new Set<string>(); let rain = 0;
  for (let i = 0; i < (3 * DAY) / DT; i++) { w.update(DT); for (const h of w.happenings) did.add(h.v); rain = Math.max(rain, w.rain); }
  for (const v of ["hopu", "numa", "pua", "velu", "meli", "suli", "sahi", "lila"]) expect([v, did.has(v)]).toEqual([v, true]);
  expect(rain).toBeGreaterThan(0.9); expect(w.stage).toBe(4);
});

// ---------------------------------------------------------------- the first minutes
test("the first morning waits for the rope, and Ore waits with it", () => {
  for (const seed of SEEDS) {
    const w = new World(seed); let gap = 0, last = 0, far = 0;
    for (let i = 0; i < (12 * 60) / DT; i++) { w.update(DT); for (const s of w.signals) if (s.k === "say" && s.u.near) { gap = Math.max(gap, w.t - last); last = w.t; } w.signals.length = 0; far = Math.max(far, dist(w.actors.ore, w.boat)); }
    expect([w.stage, w.night, w.awake(w.actors.ore)]).toEqual([1, false, true]); expect(far).toBeLessThan(6); expect(gap).toBeLessThan(25);
  }
});
test("in the first three minutes few words are used, often, and only about what can be seen", () => {
  for (const seed of SEEDS) {
    const w = new World(seed), all: string[] = [], n = new Map<string, number>();
    for (let i = 0; i < 180 / DT; i++) {
      w.update(DT);
      for (const s of w.signals) if (s.k === "say" && s.u.near) { all.push(s.u.text); for (const q of plain(s.u.text).split(" ")) n.set(q, (n.get(q) ?? 0) + 1); if (w.t > 12) for (const f of s.u.frames) if (f.t === "clause") expect([s.u.text, f.mood === "do" || (f.mood === "seen" && f.asp === "now")]).toEqual([s.u.text, true]); }
      w.signals.length = 0;
    }
    expect(new Set(all).size).toBeLessThan(19); expect(n.size).toBeLessThan(26);
    expect([...n.values()].filter((k) => k > 2).length).toBeGreaterThan(5); expect(n.get("ketu")!).toBeGreaterThan(1); expect(n.get("mora")!).toBeGreaterThan(3);
  }
});

test("nobody is cut off: each sentence near the visitor has at least a second and a half to itself", () => {
  for (const seed of SEEDS) { const w = new World(seed); w.name = "Mara"; let last = -9, gap = 99; for (let i = 0; i < 300 / DT; i++) { w.update(DT); for (const s of w.signals) if (s.k === "say" && s.u.near) { gap = Math.min(gap, w.t - last); last = w.t; } w.signals.length = 0; } expect(gap).toBeGreaterThan(1.5); }
});

// ---------------------------------------------------------------- names
const until = (w: World, f: () => boolean, max = 120) => { for (let i = 0; i < max / DT && !f(); i++) w.update(DT); return f(); };
test("a name can be given late, corrected, or be a word of the language already", () => {
  for (const t of [12, 45, 60, 150]) { const w = new World(5); until(w, () => w.t > t, 200); w.speak("No Mara"); expect([t, w.name]).toEqual([t, "Mara"]); }
  for (const [typed, name] of [["Mara", "Mara"], ["No Noa", "Noa"], ["No yona", "Yona"], ["Yona", "Yona"], ["My name is Mara", "Mara"], ["I'm Zed", "Zed"], ["José", "Jose"], ["No José", "Jose"], ["민수", "민수"]]) {
    const w = new World(5); until(w, () => w.wantsName); w.speak(typed); expect([typed, w.name]).toEqual([typed, name]); until(w, () => w.stage === 1); expect(w.stage).toBe(1);
  }
  for (const typed of ["hello", "what?", "Ketu", "An?", "No Pim", "ketu"]) if (typed !== "Ketu") { const w = new World(5); until(w, () => w.wantsName); w.speak(typed); expect([typed, w.name]).toEqual([typed, undefined]); }
  const w = new World(5); until(w, () => w.wantsName); w.speak("Blorp"); expect(w.name).toBe("Blorp"); w.speak("No Mara"); expect(w.name).toBe("Mara");
});

// ---------------------------------------------------------------- answers
function ready(seed = 4) {
  const w = new World(seed); w.name = "Mara"; w.toStage(3);
  const f = w.actors, near = (id: Who, x: number, z: number) => { f[id].x = x; f[id].z = z; f[id].steps = []; };
  near("player", 2, 9); near("pim", 3, 9.8); near("bua", 0.5, 7.4); near("tam", 20, 20); near("iso", -20, 3); near("ore", 30, -8); near("hesh", -20, -20);
  const fish = w.add("fish", 0.6, 7);
  f.bua.steps = [{ act: { v: "pua", abs: "fish", erg: "bua" }, secs: 400, pose: "eat", need: fish }];
  f.pim.steps = [{ act: { v: "sahi", abs: "pim" }, secs: 400, pose: "sit" }];
  for (let i = 0; i < 60; i++) w.update(DT);
  return w;
}
const reply = (w: World, s: string) => w.respond(w.actors.pim, parse(s, w.name)[0]).map(sayOne).join(" ");

test("people answer what was said, not what was meant", () => {
  const w = ready();
  expect(reply(w, "Pimke sahina")).toBe("No. E. No sahina."); // recast without the doer ending
  expect(reply(w, "Nu Buake puana")).toBe("E. Nu Buake puana.");
  expect(reply(w, "Bua nuke puana")).toBe("Nuke ba. Nu Buake puana.");      // the fish is not eating Bua
  expect(reply(w, "Nu Pimke puana")).toBe("Ba. Noke ba. Nu Buake puana.");  // told to Pim, about Pim
  expect(reply(w, "Nu anke puako")).toBe("Nu Buake puana.");
  expect(reply(w, "An Buake puako")).toBe("Nu Buake puana.");
  expect(reply(w, "Nu Buake puako")).toBe("E. Nu Buake puana.");
  expect(reply(w, "Nu Buake blarna")).toBe("Blarna an?");
  expect(reply(w, "Si an")).toBe("No Pim.");
  expect(reply(w, "No an")).toBe("Si Mara.");
  expect(reply(w, "Dol pua")).toBe("Dol ba.");
  expect(reply(w, "Tam melina")).toContain("ba okisuna");
});
test("a wrong claim about water at a named place is refused, and a right one confirmed", () => {
  const w = ready();
  for (const [s, a] of [["Bashive omana", "Ba."], ["Kalave hashana", "Ba."], ["Damave tikina", "Ba."], ["Tikinve tikina", "E. Tikinve tikina."], ["Hashanve hashana", "E. Hashanve hashana."], ["Noanve luruna", "Ba. Noanve noana."], ["Damave ba tikina", "E. Damave ba tikina."], ["Tikinve ba tikina", "Ba. Tikinve tikina."]]) expect([s, reply(w, s).startsWith(a)]).toEqual([s, true]);
});
test("nobody confirms or denies what they had no way to know", () => {
  const w = ready(), unseen = "Noke ba okisuna."; w.actors.pim.know.clear();
  expect(reply(w, "Nu Tamke ba puasuna")).toBe(unseen); expect(reply(w, "Hesh ba melina")).toBe(unseen); expect(reply(w, "Hesh melina")).toBe(unseen);
  expect(reply(w, "Bua ba melina")).toBe("E. Bua ba melina."); // in plain view, awake
  expect(reply(w, "Bua melina")).toBe("Ba. Nu Buake puana.");
  expect(reply(w, "Nu Buake ba puana")).toBe("Ba. Nu Buake puana.");
});
test("claiming to have seen what you could not have seen is caught", () => {
  const w = ready(); w.player.know.clear();
  w.actors.pim.know.set("x", { v: "tamo", abs: "net", erg: "iso", asp: "done", mood: "seen", t: w.t });
  expect(reply(w, "Ashi Isoke tamosuna")).toBe("Sike ba okisuna.");
  expect(reply(w, "Ashi Isoke tamosulo")).toBe("E. Ashi Isoke tamosuna.");
});
test("a request changes the world", () => {
  const w = ready(); w.speak("Lila!"); // to Pim, who is nearest
  for (let i = 0; i < 40; i++) w.update(DT);
  expect(w.happenings.some((h) => h.v === "lila" && h.abs === "pim")).toBe(true);
});
test("sleepers are silent, and wake when called or touched", () => {
  for (const wake of ["call", "point"]) {
    const w = new World(3); w.name = "Mara"; w.toStage(2); w.tod = 0.9; w.actors.pim.steps = []; until(w, () => w.actors.ore.pose === "lie" && w.actors.pim.pose === "lie", 200);
    const o = w.actors.ore; w.player.x = o.x + 1.2; w.player.z = o.z; w.signals.length = 0; const n = w.utterances.length; for (let i = 0; i < 400; i++) { w.update(DT); if (w.actors.ore.pose !== "lie") break; }
    for (const u of w.utterances.slice(n)) expect([u.who, w.actors[u.who].pose]).not.toEqual([u.who, "lie"]);
    if (wake === "call") w.speak("Ore!"); else { for (const a of w.folk) if (a !== o && a.pose !== "lie") { a.x = -25; a.z = 5; } w.point("ore", o); }
    expect(o.pose).toBe("stand"); expect(until(w, () => w.utterances.slice(-1)[0].who === "ore", 4)).toBe(true);
  }
});

// ---------------------------------------------------------------- the last night
const nightOf = (seed: number) => { const w = new World(seed); w.name = "Mara"; w.toStage(4); (w as unknown as { cues: unknown[] }).cues = []; w.tod = 0.77; w.player.x = 0; w.player.z = 8; for (let i = 0; i < 40; i++) w.update(DT); w.use(); until(w, () => w.stage === 5, 60); return w; };
test("all through the last night the right shore is the only one anyone says they were told of", () => {
  for (let seed = 1; seed <= 40; seed++) {
    const w = nightOf(seed); expect(w.stage).toBe(5); const told = new Set<string>(), guessed = new Set<string>(); let n = 0;
    for (let i = 0; i < 160 / DT && w.stage === 5; i++) { w.update(DT); if (i % 200 === 100) w.speak(i % 400 === 100 ? "Ketu anve yoko?" : "Hesh! Ketu anve yoko?"); for (const s of w.signals) if (s.k === "say" && s.u.who !== "player") for (const f of s.u.frames) if (f.t === "clause" && f.abs === "boat" && f.asp === "will") { n++; (f.mood === "told" ? told : guessed).add(f.loc!); if (f.mood !== "told") expect(f.mood).toBe("guess"); } w.signals.length = 0; }
    expect([...told]).toEqual(["w:" + w.target]); expect([...guessed]).toEqual(["w:" + w.wrong]); expect(n).toBeGreaterThan(8);
  }
}, 60000);
test("the boat reaches the right shore within twenty seconds of the visitor, and every farewell is heard", () => {
  for (const seed of SEEDS) {
    const w = nightOf(seed); for (let i = 0; i < 400; i++) w.update(DT); const q = WATERS[w.target]; w.player.x = q.x; w.player.z = q.z; const t = w.t; w.signals.length = 0;
    expect(until(w, () => !w.boat.away && w.boat.lamp, 5)).toBe(true); expect(until(w, () => w.stage === 6, 30)).toBe(true); expect(w.t - t).toBeLessThan(16);
    const lines: string[] = []; let hop = 0, bx = w.boat.x, bz = w.boat.z; for (let i = 0; i < 90 / DT && !w.done; i++) { w.update(DT); hop = Math.max(hop, Math.hypot(w.boat.x - bx, w.boat.z - bz)); bx = w.boat.x; bz = w.boat.z; for (const s of w.signals) if (s.k === "say") { expect(s.u.near).toBe(true); lines.push(s.u.text); } w.signals.length = 0; }
    expect(w.done).toBe(true); expect(lines.length).toBe(5); expect(lines[4]).toBe("Si selanke veluna."); expect(hop).toBeLessThan(0.2);
  }
});
test("after the wrong shore it is soon morning, the boat is on the beach, and last night's place is over", () => {
  for (const seed of [2, 5, 8, 13, 21]) {
    const w = nightOf(seed), old = w.target, q = WATERS[w.wrong]; w.player.x = q.x; w.player.z = q.z; const t = w.t; expect(until(w, () => w.tries === 1, 30)).toBe(true); expect(w.t - t).toBeLessThan(18);
    const u = w.utterances.length; for (let i = 0; i < 25 / DT; i++) w.update(DT); const heard = w.utterances.slice(u).map((x) => x.text); expect(heard).toContain(`Ketu noke ${old}nve velusuna.`); expect(w.target).not.toBe(old);
    for (const a of [w.actors.hesh, w.actors.pim]) { const said = w.respond(a, parse("Ketu anve yoko?")[0]).map(sayOne).join(" "); expect(said).not.toContain("velu"); expect(w.boat.away).toBe(false); }
  }
});

// ---------------------------------------------------------------- whole games
/** A player who knows the language and nothing else: it reads each sentence with the parser and does what it says. */
function play(seed: number, believe: "told" | "guess") {
  const w = new World(seed), p = w.player; let goal: { x: number; z: number } | undefined, arrive: (() => void) | undefined, path: { x: number; z: number }[] = [], last = 1e9, heard = "", wait = 0;
  const to = (g: { x: number; z: number }, near: number, f: () => void) => { goal = g; path = route(p, g); last = near; arrive = f; };
  const ore = () => to(w.actors.ore, 3, () => {});
  const endings = new Map<string, Set<string>>(); // what was done, and every way of knowing it that was heard before the last night
  for (let i = 0; i < (60 * 22) / DT; i++) {
    w.update(DT); wait -= DT;
    for (const s of w.signals) if (s.k === "say" && s.u.near && w.stage < 5) for (const f of s.u.frames) if (f.t === "clause" && f.asp === "done") { const k = `${f.v}|${f.abs}`; endings.set(k, (endings.get(k) ?? new Set()).add(f.mood)); }
    for (const s of w.signals) if (s.k === "say" && s.u.near && s.u.who !== "player") for (const { frame: f } of parse(s.u.text, w.name)) {
      if (!f) continue;
      const k = s.u.who + s.u.text;
      if (f.t === "is" && f.subj === "you" && f.pred === "what") w.speak("No Mara");
      if (f.t !== "clause") continue;
      if (f.mood === "do" && f.v === "ulu" && s.u.who === "pim" && w.stage === 1) ore();
      if (f.mood === "do" && f.v === "velu" && k !== heard) {
        heard = k;
        if (f.erg === "tam") to(w.actors.tam, 3, () => { w.speak("Tam toru!"); w.speak("Luma velu!"); });
        else if (f.abs === "rope") to(w.item("rope")!, 1.2, () => { w.use(); ore(); });
        else if (f.abs === "w:tiki") to(w.item("bowl")!, 1.2, () => { w.use(); to(WATERS.tiki, 2, () => { w.use(); ore(); }); });
      }
      if (f.mood === "do" && f.loc === "fire" && w.stage === 4 && p.pose !== "sit") to({ x: 0, z: 8 }, 0.8, () => { if (p.pose !== "sit") w.use(); });
      if (f.v === "velu" && f.abs === "boat" && f.asp === "will" && f.mood === believe) to(WATERS[f.loc!.slice(2) as "noa"], 3, () => {});
    }
    w.signals.length = 0;
    if (w.stage === 4 && !goal && wait < 0 && p.pose !== "sit") { wait = 6; to({ x: 0, z: 8 }, 0.8, () => { if (p.pose !== "sit") w.use(); }); }
    if (goal) {
      const d = Math.hypot(goal.x - p.x, goal.z - p.z);
      if (d < last) { goal = undefined; const f = arrive!; f(); }
      else { if (path.length > 1 && dist(p, path[0]) < 0.5) path.shift(); const q = path.length > 1 ? path[0] : goal; w.movePlayer(q.x - p.x, q.z - p.z, DT); }
    } else w.movePlayer(0, 0, DT);
    if (w.done || w.tries > 0) break;
  }
  return Object.assign(w, { endings });
}
for (const seed of SEEDS) test(`someone who understands the language reaches the end, seed ${seed}`, () => {
  const w = play(seed, "told"); expect([w.stage, w.tries, w.done, w.name]).toEqual([6, 0, true, "Mara"]);
  expect([...w.endings.values()].some((m) => m.has("seen") && m.has("told") && m.has("guess"))).toBe(true); // the same news with all three endings, before it matters
}, 180000);
test("someone who believes the guess is on the wrong shore", () => {
  const w = play(2, "guess"); expect([w.stage, w.tries]).toEqual([4, 1]);
}, 180000);
test("every landing place can be walked to", () => {
  for (const q of Object.values(WATERS)) {
    let p = { x: 0, z: 8 }; const path = route(p, q);
    for (let i = 0; i < 1600 && dist(p, q) > 3; i++) { if (path.length > 1 && dist(p, path[0]) < 0.4) path.shift(); const g = path[0], d = dist(p, g) || 1; p = step(p, ((g.x - p.x) / d) * 0.2, ((g.z - p.z) / d) * 0.2, 0.3); }
    expect(dist(p, q)).toBeLessThan(3.1);
  }
});
