import { expect, test } from "bun:test";
import { Notebook } from "../src/notebook";
test("a cut made in one word opens every word that ends the same way, and can be undone", () => {
  const n = new Notebook(); for (const s of ["Nu Buake puana.", "Ketu Oreke tamona.", "Tam melina.", "Noana.", "Ta noan."]) n.hear(s, "pim");
  n.cut("oreke", 3); expect(n.split("Buake")).toEqual(["bua", "ke"]);
  n.cut("puana", 3); expect(n.split("melina")).toEqual(["meli", "na"]); expect(n.split("tam")).toEqual(["tam"]);
  n.cut("noan", 3); expect(n.split("noan")).toEqual(["noa", "n"]);
  n.cut("melina", 4); expect(n.split("puana")).toEqual(["puana"]);
});
test("endings stack and guesses follow the pieces", () => {
  const n = new Notebook(); n.hear("Mora sike velusuna.", "ore"); n.cut("velusuna", 6); n.cut("velusuna", 4);
  expect(n.split("velusuna")).toEqual(["velu", "su", "na"]);
  n.note("velu", "bring?"); n.note(".na", "saw"); expect(n.gloss("veluna")).toEqual([{ piece: "velu", mine: "bring?" }, { piece: "na", mine: "saw" }]);
  expect(n.pieces().map((p) => p.piece)).toContain(".su");
});
test("hearing the same sentence twice keeps one line; a broken save is ignored", () => {
  const n = new Notebook(); expect(n.hear("Omana.", "ore").first).toBe(true); expect(n.hear("Omana.", "pim").first).toBe(false); expect(n.d.lines[0].n).toBe(2);
  expect(n.load("{oops")).toBe(false); const m = new Notebook(); expect(m.load(JSON.stringify(n.d))).toBe(true); expect(m.d.words.omana).toBe(2);
});
test("words that are also names inside JavaScript are only words", () => {
  const n = new Notebook(); expect(n.gloss("constructor")).toEqual([{ piece: "constructor", mine: undefined }]); n.hear("Constructor velu!", "ore"); expect((n.d.words as Record<string, unknown>)["constructor"] as number).toBe(1); n.note("toString", "x"); n.load(JSON.stringify(n.d)); expect((n.d.words as Record<string, unknown>)["constructor"] as number).toBe(1); expect(n.gloss("hasOwnProperty")[0].mine).toBeUndefined();
  n.clear(); expect(Object.keys(n.d.words)).toEqual([]);
});
