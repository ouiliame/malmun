// The notebook as the player sees it: words with room for a guess and places to cut, and sentences with the picture taken when they were heard.
import { Notebook, clean, type Line } from "./notebook";
export const h = (tag: string, cls = "", txt = "") => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
type WordEl = (raw: string, onclick: () => void) => HTMLElement;
export class BookView {
  private el = document.querySelector("#book") as HTMLElement; private page = document.querySelector("#page") as HTMLElement; private tab: "w" | "l" = "w"; private piece = ""; open = false; private away = 0;
  constructor(private book: Notebook, private word: WordEl, private save: () => void) {
    for (const [id, t] of [["#tw", "w"], ["#tl", "l"]] as const) (document.querySelector(id) as HTMLElement).onclick = () => { this.tab = t; this.draw(); };
    this.el.inert = true;
  }
  get width() { return this.el.offsetWidth; }
  show(word?: string) { if (word) { this.tab = "w"; this.piece = this.book.split(word)[0]; } clearTimeout(this.away); this.el.hidden = false; this.draw(); void this.el.offsetWidth; this.el.classList.add("open"); this.el.inert = false; this.open = true; if (word) this.reveal(); else (document.querySelector("#close") as HTMLElement).focus({ preventScroll: true }); }
  hide() { this.open = false; this.el.classList.remove("open"); this.el.inert = true; this.away = window.setTimeout(() => (this.el.hidden = true), 260); }
  private reveal() { this.page.querySelector(".more")?.previousElementSibling?.scrollIntoView({ block: "start" }); }
  private look(w: string) { this.tab = "w"; this.piece = this.book.split(clean(w)[0])[0]; this.draw(); this.reveal(); }
  private guess(v: string, on: (s: string) => void) { const i = h("input") as HTMLInputElement; i.value = v; i.placeholder = "Your guess"; i.maxLength = 60; i.setAttribute("aria-label", "Your guess"); i.oninput = () => { on(i.value); this.save(); }; i.onkeydown = (e) => { if (e.key === "Enter") i.blur(); }; return i; }
  /** A sentence. One with no picture is simply set across the whole width. */
  card(l: Line, go: (w: string) => void = (w) => this.look(w)) {
    const c = h("div", l.img ? "card" : "card bare"), r = h("div"), t = h("div", "t"); if (l.img) { const i = h("img") as HTMLImageElement; i.src = l.img; i.alt = ""; c.append(i); }
    for (const w of l.text.split(" ")) t.append(this.word(w, () => go(clean(w)[0]))); r.append(t, this.guess(l.mine, (s) => (l.mine = s))); c.append(r); return c;
  }
  private draw() {
    const { book, page } = this, d = book.d, y = page.scrollTop; for (const [id, t] of [["#tw", "w"], ["#tl", "l"]]) document.querySelector(id)!.setAttribute("aria-selected", String(this.tab === t)); page.replaceChildren();
    if (!d.lines.length) { page.append(h("p", "hint", "Nothing heard yet.")); return; }
    if (this.tab === "l") { for (const l of [...d.lines].reverse()) page.append(this.card(l)); return; }
    for (const p of book.pieces()) {
      const row = h("div", "row"), end = p.piece[0] === ".", open = this.piece === p.piece, b = h("button", end ? "end" : "", end ? "·" + p.piece.slice(1) : p.piece); b.setAttribute("aria-expanded", String(open)); b.onclick = () => { this.piece = open ? "" : p.piece; this.draw(); };
      row.append(b, this.guess(d.gloss[p.piece] ?? "", (s) => book.note(p.piece, s)), h("span", "", p.n + "×")); page.append(row); if (!open) continue;
      const m = h("div", "more"); if (p.forms.some((f) => f.length > 2)) m.append(h("p", "hint", "Tap between letters to cut a word."));
      for (const f of p.forms.slice(0, 7)) {
        if (f.length < 3) continue; const el = h("div", "form"), cuts = book.marks(f);
        [...f].forEach((ch, i) => { if (i) { const g = h("button", cuts.includes(i) ? "cut" : "") as HTMLButtonElement; g.setAttribute("aria-label", `${cuts.includes(i) ? "Join" : "Cut"} ${f.slice(0, i)} ${f.slice(i)}`); g.onclick = () => { book.cut(f, i); if (!book.pieces().some((q) => q.piece === this.piece)) this.piece = book.split(f)[0]; this.draw(); this.save(); }; el.append(g); } el.append(h("span", "", ch)); }); m.append(el);
      }
      for (const l of [...d.lines].reverse().filter((l) => clean(l.text).some((w) => p.forms.includes(w))).sort((a, b) => +!!b.img - +!!a.img).slice(0, 5)) m.append(this.card(l)); page.append(m);
    }
    page.scrollTop = y;
  }
}
