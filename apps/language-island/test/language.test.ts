import { expect, test } from "bun:test";
import { INTR, NOUNS, PEOPLE, SUFFIXES, TR, WATER, allFrames, parse, parseSentence, readings, say } from "../src/sim/language";

test("every sentence the grammar can make is read back as the same meaning", () => {
  let n = 0;
  const seen = new Map<string, string>();
  for (const f of allFrames()) {
    const s = say(f), back = parseSentence(s);
    const a = JSON.stringify(f, Object.keys(f).sort()), b = back.frame && JSON.stringify(back.frame, Object.keys(back.frame).sort());
    if (a !== b || back.trouble) throw new Error(`${s}: ${a} came back as ${b} ${back.trouble ?? ""}`);
    const other = seen.get(s);
    if (other && other !== a) throw new Error(`${s} means two things`);
    if (n < 200000) seen.set(s, a);
    n++;
  }
  expect(n).toBeGreaterThan(100000);
}, 180000);

test("no word form is ambiguous", () => {
  const stems = [...Object.values(NOUNS), ...Object.values(PEOPLE), "no", "si", "an", "ta", ...Object.keys(WATER).map((w) => w + "n")];
  for (const s of stems) for (const e of ["", "ke", "ve"]) expect(readings(s + e).length).toBe(1);
  for (const v of [...Object.keys(WATER), ...Object.keys(INTR), ...Object.keys(TR)])
    for (const a of ["", "su", "ri"]) for (const m of ["na", "lo", "mi", "ko"]) expect(readings(v + a + m).length).toBe(1);
});

test("no bare stem looks as if it already had an ending, so a cut made in the notebook is safe", () => {
  for (const s of [...Object.values(NOUNS), ...Object.keys(WATER), ...Object.keys(INTR), ...Object.keys(TR)])
    for (const e of SUFFIXES.filter((x) => x.length > 1)) if (s.length > 3) expect([s, s.endsWith(e)]).toEqual([s, false]);
});

test("the ending, not the order, says who did it", () => {
  const a = parseSentence("Nu Buake puana").frame, b = parseSentence("Buake nu puana").frame, c = parseSentence("Bua nuke puana").frame;
  expect(a).toEqual(b!);
  expect(a).toMatchObject({ abs: "fish", erg: "bua" });
  expect(c).toMatchObject({ abs: "bua", erg: "fish" });
});

test("a doer ending on a sleeper is noticed and repaired", () => {
  const p = parseSentence("Pimke melina");
  expect(p.trouble).toBe("erg-on-intransitive");
  expect(say(p.frame!)).toBe("Pim melina.");
});

test("a new name can be given and then takes the language's endings", () => {
  expect(parseSentence("No Mara").frame).toEqual({ t: "is", subj: "me", pred: "n:mara" });
  expect(parseSentence("Mora Marake velusuna", "Mara").frame).toMatchObject({ abs: "rope", erg: "n:Mara", asp: "done" });
});

test("several sentences and unknown words", () => {
  const ps = parse("Ba. Ta blorp? Ketu anve yoko?");
  expect(ps[0].frame).toEqual({ t: "no" });
  expect(ps[1].words).toEqual(["blorp"]);
  expect(ps[2].frame).toMatchObject({ v: "yo", loc: "what", mood: "ask" });
});

test("a visitor whose name is already a word is told apart from the word", () => {
  expect(parseSentence("Si Yona", "Yona").frame).toEqual({ t: "is", subj: "you", pred: "n:Yona" });
  expect(parseSentence("Mora Yonake velusuna", "Yona").frame).toMatchObject({ abs: "rope", erg: "n:Yona" });
  expect(parseSentence("Yona melina", "Yona").frame).toMatchObject({ v: "meli", abs: "n:Yona" });
  expect(parseSentence("Mora damave yona", "Yona").frame).toMatchObject({ v: "yo", abs: "rope", loc: "hut" });
  expect(parseSentence("Si José", "Jose").frame).toEqual({ t: "is", subj: "you", pred: "n:Jose" });
});
