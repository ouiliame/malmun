// The island's language: lexicon, generator and parser. Nothing here knows about the world or the screen.
//
// Clause:  ABSOLUTIVE  ERGATIVE-ke  PLACE-ve  (ba)  verb-(aspect)-evidence
// The one who sleeps and the thing that is eaten are both bare; only the eater carries -ke.
// Every statement ends in how the speaker knows it. A verb with no ending of that kind is a request.
// There is no word for water. Water is only ever doing something: eight verbs, no subject.

export type VerbKind = "water" | "intr" | "tr";
export const WATER = {
  oma: "comes in from the sea",
  sela: "goes back out to sea",
  hasha: "breaks on rock",
  luru: "runs downhill",
  noa: "stands still",
  tiki: "drips",
  piso: "falls as rain",
  bolu: "boils",
} as const;
export type WaterId = keyof typeof WATER;

export const INTR = { ulu: "go", meli: "sleep", sahi: "sit", lila: "sing", kiki: "laugh", yo: "be somewhere" } as const;
export const TR = { pua: "eat", suli: "drink", velu: "carry", tamo: "mend", hopu: "catch", oki: "see", numa: "cook", toru: "wake" } as const;
export type VerbId = WaterId | keyof typeof INTR | keyof typeof TR;

/** Referents that are ordinary nouns: id -> form. */
export const NOUNS = {
  boat: "ketu", fish: "nu", rope: "mora", pole: "luma", bowl: "tobi", fire: "bashi", fruit: "peo",
  bird: "gugu", hut: "dama", hill: "kala", net: "ashi", stone: "dol", tree: "yomu", moon: "iru",
} as const;
export const PEOPLE = { pim: "Pim", ore: "Ore", tam: "Tam", hesh: "Hesh", iso: "Iso", bua: "Bua" } as const;
export type PersonId = keyof typeof PEOPLE;
const PRON = { me: "no", you: "si", what: "an", this: "ta" } as const;

/** 'boat', 'pim', 'me', 'what', 'w:oma' (water that is coming in), 'n:Mara' (a name the player gave). */
export type Ref = string;
export type Aspect = "now" | "done" | "will";
export type Mood = "seen" | "told" | "guess" | "ask" | "do";
export interface Clause { t: "clause"; v: VerbId; abs?: Ref; erg?: Ref; loc?: Ref; neg?: boolean; asp: Aspect; mood: Mood }
export type Frame =
  | Clause
  | { t: "is"; subj: Ref; pred: Ref; neg?: boolean }
  | { t: "bit"; ref: Ref; kase: "abs" | "erg" | "loc"; neg?: boolean }
  | { t: "yes" }
  | { t: "no" }
  | { t: "echo"; word: string };

const ASP: Record<Aspect, string> = { now: "", done: "su", will: "ri" };
const MOOD: Record<Mood, string> = { seen: "na", told: "lo", guess: "mi", ask: "ko", do: "" };
export const SUFFIXES = ["ke", "ve", "n", "su", "ri", "na", "lo", "mi", "ko"];

export const verbKind = (v: VerbId): VerbKind => (v in WATER ? "water" : v in INTR ? "intr" : "tr");
export const isWaterRef = (r?: Ref): r is `w:${WaterId}` => !!r && r.startsWith("w:");
export const isPerson = (r?: Ref) => !!r && (r in PEOPLE || r === "me" || r === "you" || r.startsWith("n:"));
export const isAnimate = (r?: Ref) => isPerson(r) || r === "bird" || r === "what";

export function refForm(r: Ref): string {
  if (r in NOUNS) return (NOUNS as Record<string, string>)[r];
  if (r in PEOPLE) return (PEOPLE as Record<string, string>)[r];
  if (r in PRON) return (PRON as Record<string, string>)[r];
  if (r.startsWith("w:")) return r.slice(2) + "n";
  if (r.startsWith("n:")) return r.slice(2);
  throw new Error("no form for " + r);
}

export function say(f: Frame): string {
  let words: string[] = [];
  let end = ".";
  switch (f.t) {
    case "yes": words = ["e"]; break;
    case "no": words = ["ba"]; break;
    case "echo": words = [f.word, "an"]; end = "?"; break;
    case "is":
      words = [refForm(f.subj), refForm(f.pred)];
      if (f.neg) words.push("ba");
      if (f.pred === "what") end = "?";
      break;
    case "bit":
      words = [refForm(f.ref) + (f.kase === "erg" ? "ke" : f.kase === "loc" ? "ve" : "")];
      if (f.neg) words.push("ba");
      if (f.ref === "what") end = "?";
      break;
    case "clause":
      if (f.abs) words.push(refForm(f.abs));
      if (f.erg) words.push(refForm(f.erg) + "ke");
      if (f.loc) words.push(refForm(f.loc) + "ve");
      if (f.neg) words.push("ba");
      words.push(f.v + ASP[f.asp] + MOOD[f.mood]);
      end = f.mood === "ask" ? "?" : f.mood === "do" ? "!" : ".";
  }
  const s = words.join(" ");
  return s[0].toUpperCase() + s.slice(1) + end;
}
export const sayAll = (fs: Frame[]) => fs.map(say).join(" ");

// ---------------------------------------------------------------- parsing

type Token =
  | { k: "np"; ref: Ref; kase: "abs" | "erg" | "loc" }
  | { k: "verb"; v: VerbId; asp: Aspect; mood: Mood }
  | { k: "neg" } | { k: "yes" } | { k: "unknown"; word: string };

const nominals = new Map<string, Ref>();
for (const [id, w] of Object.entries(NOUNS)) nominals.set(w, id);
for (const [id, w] of Object.entries(PEOPLE)) nominals.set(w.toLowerCase(), id);
for (const [id, w] of Object.entries(PRON)) nominals.set(w, id);
for (const w of Object.keys(WATER)) nominals.set(w + "n", "w:" + w);
const verbs = new Map<string, Token>();
for (const v of [...Object.keys(WATER), ...Object.keys(INTR), ...Object.keys(TR)] as VerbId[])
  for (const asp of ["now", "done", "will"] as Aspect[])
    for (const mood of ["seen", "told", "guess", "ask", "do"] as Mood[]) {
      if (mood === "do" && asp !== "now") continue;
      verbs.set(v + ASP[asp] + MOOD[mood], { k: "verb", v, asp, mood });
    }
/** Every reading of one written word. The lexicon is built so that this never has two members; tests check it. */
export function readings(word: string, extra?: string): Token[] {
  const w = word.toLowerCase(), out: Token[] = [];
  if (w === "ba") out.push({ k: "neg" });
  if (w === "e") out.push({ k: "yes" });
  const v = verbs.get(w); if (v) out.push(v);
  const np = (stem: string): Ref | undefined => nominals.get(stem) ?? (extra && stem === plain(extra) ? "n:" + extra : undefined);
  const bare = np(w); if (bare) out.push({ k: "np", ref: bare, kase: "abs" });
  if (w.endsWith("ke")) { const r = extra && w.slice(0, -2) === plain(extra) ? "n:" + extra : np(w.slice(0, -2)); if (r) out.push({ k: "np", ref: r, kase: "erg" }); }
  if (w.endsWith("ve")) { const r = np(w.slice(0, -2)); if (r) out.push({ k: "np", ref: r, kase: "loc" }); }
  return out;
}

export type Trouble = "erg-on-intransitive" | "two-doers" | "two-verbs" | "too-many-nouns" | "unknown";
export interface Parse { frame?: Frame; trouble?: Trouble; words?: string[] }

/** Lower case, accents taken off, one space between words. Letters of other scripts stay, for the sake of names. */
export const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC").toLowerCase().replace(/[-'’]/g, "").replace(/[^\p{L}]+/gu, " ").trim();
export const isWord = (w: string) => readings(plain(w)).length > 0;

/** Nouns may come in any order, because the endings say who did what. */
export function parseSentence(text: string, name?: string): Parse {
  const words = plain(text).split(" ").filter(Boolean);
  if (!words.length) return {};
  const toks = words.map((w) => readings(w, name)[0] ?? ({ k: "unknown", word: w } as Token));
  if (name) nameOverWord(words, toks, name);
  const unknown = toks.filter((t) => t.k === "unknown").map((t) => (t as { word: string }).word);
  if (unknown.length) return { trouble: "unknown", words: unknown, frame: unknownNaming(toks) };
  const nps = toks.filter((t) => t.k === "np"), vs = toks.filter((t) => t.k === "verb");
  const neg = toks.some((t) => t.k === "neg") || undefined;
  if (vs.length > 1) return { trouble: "two-verbs" };
  if (!vs.length) {
    if (!nps.length) return { frame: neg ? { t: "no" } : { t: "yes" } };
    if (nps.length === 1) return { frame: { t: "bit", ref: nps[0].ref, kase: nps[0].kase, ...(neg && { neg }) } };
    if (nps.length === 2 && nps.every((n) => n.kase === "abs")) return { frame: { t: "is", subj: nps[0].ref, pred: nps[1].ref, ...(neg && { neg }) } };
    return { trouble: "too-many-nouns" };
  }
  const v = vs[0];
  const f: Clause = { t: "clause", v: v.v, asp: v.asp, mood: v.mood, ...(neg && { neg }) };
  for (const n of nps) {
    if (f[n.kase]) return { trouble: n.kase === "erg" ? "two-doers" : "too-many-nouns", frame: f };
    f[n.kase] = n.ref;
  }
  if (verbKind(f.v) !== "tr" && f.erg) {
    const fixed: Clause = { ...f, abs: f.abs ?? f.erg }; delete fixed.erg;
    return { trouble: "erg-on-intransitive", frame: fixed };
  }
  return { frame: f };
}
/** A visitor may be called something that is already a word (Noa, Yona, Lila). It is the name when it stands alone,
 *  after "I", "you" or "this", or beside another verb. */
function nameOverWord(words: string[], toks: Token[], name: string) {
  const own = plain(name), t = toks[0];
  words.forEach((w, i) => {
    if (w !== own || (toks[i].k === "np" && (toks[i] as { ref: Ref }).ref.startsWith("n:"))) return;
    const naming = words.length === 1 || (words.length === 2 && i === 1 && t.k === "np" && ["me", "you", "this"].includes(t.ref));
    if (naming || toks.some((o, j) => j > i && o.k === "verb")) toks[i] = { k: "np", ref: "n:" + name, kase: "abs" };
  });
}
/** "No Mara" ("I [am] Mara") is a naming even though Mara is not a word of the language. */
function unknownNaming(toks: Token[]): Frame | undefined {
  const u = toks.find((t) => t.k === "unknown"), me = toks.find((t) => t.k === "np" && t.ref === "me");
  if (u?.k === "unknown" && (toks.length === 1 || (toks.length === 2 && me))) return { t: "is", subj: "me", pred: "n:" + u.word };
}
export function parse(text: string, name?: string): Parse[] {
  return text.split(/[.!?;,\n]+/).map((s) => parseSentence(s, name)).filter((p) => p.frame || p.trouble);
}

/** Every well-formed frame over the lexicon, used by the tests. */
export function* allFrames(): Generator<Frame> {
  const refs: Ref[] = [...Object.keys(NOUNS), ...Object.keys(PEOPLE), ...Object.keys(PRON), ...Object.keys(WATER).map((w) => "w:" + w)];
  const few = [undefined, "pim", "w:tiki"];
  for (const v of [...Object.keys(WATER), ...Object.keys(INTR), ...Object.keys(TR)] as VerbId[])
    for (const asp of ["now", "done", "will"] as Aspect[]) for (const mood of ["seen", "told", "guess", "ask", "do"] as Mood[]) {
      if (mood === "do" && asp !== "now") continue;
      for (const neg of [undefined, true]) for (const loc of few) {
        const base = { t: "clause" as const, v, asp, mood, ...(neg && { neg }), ...(loc && { loc }) };
        if (verbKind(v) === "water") { yield base; continue; }
        for (const abs of refs) for (const erg of verbKind(v) === "tr" ? refs : [undefined]) yield { ...base, abs, ...(erg && { erg }) };
      }
    }
  for (const a of refs) { for (const b of refs) yield { t: "is", subj: a, pred: b }; for (const kase of ["abs", "erg", "loc"] as const) yield { t: "bit", ref: a, kase }; }
  yield { t: "yes" }; yield { t: "no" };
}
