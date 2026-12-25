// The player's own notes: what was heard, where they cut it, and what they think it means. Never checked against anything.
import { plain } from "./sim/language";
export interface Store { get(key: string): string | null; set(key: string, value: string): boolean }
export interface Line { text: string; who: string; img?: string; mine: string; n: number }
export interface Saved { v: 1; words: Record<string, number>; lines: Line[]; gloss: Record<string, string>; cuts: string[]; name?: string; stage: number; tod?: number; mute?: boolean }
/** Keyed by words a player may type, so it must not inherit anything ("constructor" is a word too). */
const table = <T>(from: Record<string, T> = {}): Record<string, T> => Object.assign(Object.create(null) as Record<string, T>, from);
const blank = (): Saved => ({ v: 1, words: table(), lines: [], gloss: table(), cuts: [], stage: 0 });
export const clean = (s: string) => plain(s).split(" ").filter(Boolean);
export class Notebook {
  d: Saved = blank();
  clear() { this.d = { ...blank(), mute: this.d.mute }; }
  hear(text: string, who: string): { line: Line; first: boolean } {
    for (const w of clean(text)) this.d.words[w] = (this.d.words[w] ?? 0) + 1;
    let line = this.d.lines.find((l) => l.text === text); const first = !line;
    if (!line) { line = { text, who, mine: "", n: 0 }; this.d.lines.push(line); if (this.d.lines.length > 160) { const i = this.d.lines.findIndex((l, k) => k > 0 && !l.mine); this.d.lines.splice(i < 0 ? 1 : i, 1); } }
    line.n++; return { line, first };
  }
  /** Cut a word at the endings the player has marked. A one-letter ending only comes off a word already met without it. */
  split(word: string): string[] {
    const out: string[] = []; let w = word.toLowerCase();
    for (let k = 0; k < 4; k++) {
      const c = [...this.d.cuts].sort((a, b) => b.length - a.length).find((c) => w.endsWith(c) && w.length - c.length >= 2 && (c.length > 1 || w.slice(0, -c.length) in this.d.words || w.slice(0, -c.length) in this.d.gloss || this.stems().has(w.slice(0, -c.length))));
      if (!c) break; out.unshift(c); w = w.slice(0, -c.length);
    }
    return [w, ...out];
  }
  private stems() { const s = new Set<string>(); for (const w of Object.keys(this.d.words)) { let r = w; for (let k = 0; k < 4; k++) { const c = this.d.cuts.filter((c) => c.length > 1).find((c) => r.endsWith(c) && r.length - c.length >= 2); if (!c) break; r = r.slice(0, -c.length); s.add(r); } } return s; }
  /** Tapping the gap before letter `at`: opens a cut there, or closes the one that is there. */
  cut(word: string, at: number) {
    const w = word.toLowerCase(), marks = this.marks(w); if (at <= 0 || at >= w.length) return;
    const i = marks.indexOf(at), end = marks.find((m) => m > at) ?? w.length, piece = w.slice(at, end);
    if (i >= 0) this.d.cuts = this.d.cuts.filter((c) => c !== piece); else if (!this.d.cuts.includes(piece)) this.d.cuts.push(piece);
  }
  marks(word: string): number[] { const p = this.split(word), out: number[] = []; let k = 0; for (const s of p.slice(0, -1)) out.push((k += s.length)); return out; }
  /** Stems and endings, most heard first. Endings are written with a leading dot. */
  pieces(): { piece: string; n: number; forms: string[] }[] {
    const m = new Map<string, { piece: string; n: number; forms: string[] }>();
    for (const [w, n] of Object.entries(this.d.words)) this.split(w).forEach((p, i) => { const k = (i ? "." : "") + p, e = m.get(k) ?? { piece: k, n: 0, forms: [] }; e.n += n; e.forms.push(w); m.set(k, e); });
    return [...m.values()].sort((a, b) => b.n - a.n);
  }
  note(piece: string, s: string) { const t = s.trim().slice(0, 40); if (t) this.d.gloss[piece] = t; else delete this.d.gloss[piece]; }
  gloss(word: string): { piece: string; mine?: string }[] { const whole = word.toLowerCase(); if (this.d.gloss[whole]) return [{ piece: whole, mine: this.d.gloss[whole] }]; return this.split(whole).map((p, i) => ({ piece: p, mine: this.d.gloss[(i ? "." : "") + p] })); }
  load(s: string | null) { try { const d = JSON.parse(s ?? ""); if (d?.v === 1 && d.words && Array.isArray(d.lines)) { this.d = { ...blank(), ...d, words: table(d.words), gloss: table(d.gloss) }; return true; } } catch { /* an unreadable save is no save */ } return false; }
}
