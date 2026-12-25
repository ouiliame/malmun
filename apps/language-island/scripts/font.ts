// Cuts the island's alphabet. Each letter is a path followed by a flat chisel held at 22 degrees; what the chisel sweeps is the letter.
// `letters()` returns a TrueType file, which the build puts into the page.
type P = [number, number];
const b = 42, x = 430, A = 690, d = -165;
const bowlB: P[] = [[80, 300], [165, x], [290, x - 12], [362, 300], [350, 150], [260, b], [150, b + 4], [80, 110]];
const bowlD: P[] = [[348, x - 60], [240, x], [128, x - 34], [72, 232], [108, 92], [208, b], [348, 140]];
const arch = (X: number, W: number): P[] => [[X, 300], [X + W * 0.38, x - 6], [X + W * 0.8, x - 18], [X + W, 330], [X + W, b]];
const O: P[] = [[260, A], [122, 600], [72, 365], [126, 112], [260, b], [400, 122], [452, 370], [394, 610], [260, A]];
const bowlP: P[] = [[85, A], [290, A - 12], [388, 550], [350, 385], [240, 322], [85, 312]];
const GLYPHS: Record<string, P[][]> = {
  a: [[...bowlD], [[348, x], [348, 100], [410, b]]], b: [[[80, A], [80, 70]], bowlB], c: [[[362, 352], [280, x], [168, x - 14], [78, 310], [78, 172], [160, b + 8], [270, b], [366, 122]]],
  d: [bowlD, [[348, A], [348, 100], [410, b]]], e: [[[84, 226], [352, 268], [336, 372], [236, x], [128, x - 34], [72, 240], [110, 92], [220, b], [356, 106]]],
  f: [[[334, 660], [252, A + 4], [170, 630], [162, b]], [[58, x - 12], [304, x]]], g: [bowlD, [[348, x], [348, -80], [268, d], [150, d + 6], [72, -104]]], h: [[[80, A], [80, b]], arch(80, 268)],
  i: [[[88, x], [88, 100], [146, b]], [[78, 592], [102, 626]]], j: [[[140, x], [140, -84], [58, d]], [[130, 592], [154, 626]]], k: [[[80, A], [80, b]], [[330, x], [96, 214]], [[168, 268], [356, b]]],
  l: [[[88, A], [88, 100], [152, b]]], m: [[[75, x], [75, b]], arch(75, 212), arch(287, 212)], n: [[[80, x], [80, b]], arch(80, 262)],
  o: [[[212, x], [104, x - 64], [68, 236], [108, 94], [212, b], [320, 102], [358, 242], [314, 370], [212, x]]], p: [[[80, x], [80, d]], bowlB], q: [bowlD, [[348, x], [348, d]]],
  r: [[[80, x], [80, b]], [[80, 296], [168, 404], [286, x]]], s: [[[326, 366], [232, x], [120, x - 32], [96, 330], [172, 254], [282, 212], [328, 142], [258, b + 8], [148, b], [56, 104]]],
  t: [[[160, 604], [150, 112], [204, b], [304, 76]], [[52, x], [296, x]]], u: [[[80, x], [80, 134], [142, b], [250, b + 12], [342, 152]], [[342, x], [342, 100], [404, b]]],
  v: [[[52, x], [206, b], [360, x]]], w: [[[48, x], [160, b], [272, 336], [384, b], [496, x]]], x: [[[62, x], [354, b]], [[348, x], [56, b]]], y: [[[58, x], [208, 76]], [[364, x], [200, 10], [130, d + 12], [52, d]]], z: [[[68, x], [344, x], [62, b], [356, b]]],
  A: [[[40, b], [242, A], [452, b]], [[116, 226], [380, 238]]], B: [[[85, A], [85, b]], [[85, A], [280, A - 12], [344, 560], [276, 402], [100, 380]], [[270, 392], [384, 300], [376, 140], [280, b], [85, b]]],
  C: [[[440, 588], [340, A], [190, A - 22], [82, 500], [76, 252], [170, 82], [310, b], [452, 142]]], D: [[[85, A], [85, b]], [[85, A], [280, A - 22], [420, 520], [430, 270], [330, 92], [85, b]]],
  E: [[[372, A], [85, A], [85, b], [392, b]], [[85, 376], [322, 386]]], F: [[[372, A], [85, A], [85, b]], [[85, 376], [322, 386]]], G: [[[440, 588], [340, A], [190, A - 22], [82, 500], [76, 252], [170, 82], [310, b], [452, 142], [452, 330], [300, 330]]],
  H: [[[85, A], [85, b]], [[424, A], [424, b]], [[85, 366], [424, 376]]], I: [[[88, A], [88, b]]], J: [[[260, A], [260, 164], [180, b], [56, 92]]], K: [[[85, A], [85, b]], [[404, A], [98, 326]], [[186, 400], [438, b]]],
  L: [[[85, A], [85, b], [374, b]]], M: [[[66, b], [92, A], [282, 250], [474, A], [498, b]]], N: [[[80, b], [80, A], [424, b], [424, A]]], O: [O], P: [[[85, A], [85, b]], bowlP], Q: [O, [[300, 184], [474, -16]]], R: [[[85, A], [85, b]], bowlP, [[226, 322], [428, b]]],
  S: [[[382, 588], [270, A], [130, A - 32], [86, 540], [160, 420], [312, 340], [398, 210], [322, 72], [190, b], [56, 132]]], T: [[[28, A], [424, A]], [[226, A], [226, b]]], U: [[[80, A], [80, 172], [170, b], [320, b + 12], [412, 172], [412, A]]],
  V: [[[38, A], [232, b], [424, A]]], W: [[[38, A], [170, b], [302, 480], [434, b], [566, A]]], X: [[[52, A], [424, b]], [[416, A], [44, b]]], Y: [[[38, A], [230, 350], [424, A]], [[230, 350], [230, b]]], Z: [[[62, A], [414, A], [52, b], [430, b]]],
  "0": [[[212, A], [104, 600], [70, 365], [108, 112], [212, b], [320, 122], [358, 370], [314, 610], [212, A]]], "1": [[[62, 560], [188, A], [188, b]]], "2": [[[78, 580], [170, A], [310, 650], [340, 510], [230, 300], [66, b], [366, b]]], "3": [[[78, 640], [220, A], [340, 580], [270, 410], [170, 376]], [[250, 396], [360, 260], [300, 80], [160, b], [58, 110]]],
  "4": [[[270, A], [58, 230], [386, 230]], [[290, 420], [290, b]]], "5": [[[340, A], [110, A], [92, 400], [230, 420], [346, 300], [310, 100], [170, b], [58, 100]]], "6": [[[320, 650], [180, 560], [84, 330], [96, 120], [210, b], [330, 120], [340, 270], [230, 370], [92, 270]]], "7": [[[56, A], [364, A], [170, b]]],
  "8": [[[212, A], [104, 600], [120, 460], [300, 320], [354, 180], [290, 64], [212, b], [120, 70], [70, 190], [120, 320], [310, 470], [322, 610], [212, A]]], "9": [[[336, 440], [210, 340], [92, 430], [96, 600], [210, A], [330, 600], [336, 400], [250, 170], [110, 70]]],
  ".": [[[60, b - 6], [80, b + 28]]], ",": [[[84, b + 22], [44, -76]]], "?": [[[62, 590], [160, A], [300, 640], [316, 500], [190, 370], [184, 220]], [[174, b - 6], [196, b + 26]]], "!": [[[86, A], [80, 220]], [[72, b - 6], [92, b + 26]]], "'": [[[70, A], [60, 540]]], "’": [[[80, A], [50, 540]]], "-": [[[56, 236], [230, 244]]], "–": [[[56, 236], [380, 246]]], "·": [[[60, 232], [80, 268]]], ":": [[[60, b - 6], [80, b + 28]], [[60, 324], [80, 356]]], "…": [[[60, b - 6], [80, b + 28]], [[230, b - 6], [250, b + 28]], [[400, b - 6], [420, b + 28]]], "/": [[[40, -60], [260, A]]], "(": [[[190, A + 40], [70, 420], [80, 180], [200, -80]]], ")": [[[60, A + 40], [180, 420], [170, 180], [50, -80]]],
};
const hull = (pts: P[]): P[] => {
  const p = [...pts].sort((a, c) => a[0] - c[0] || a[1] - c[1]), cross = (o: P, a: P, c: P) => (a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0]), half = (l: P[]) => { const h: P[] = []; for (const q of l) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(p), ...half([...p].reverse())].reverse(); // clockwise, as TrueType fills
};
/** The chisel at one end of a cut: it is pressed a little harder at the start than at the end. */
function chisel([cx, cy]: P, press: number): P[] { const a = (22 * Math.PI) / 180, w = 55 * press, t = 24 * press, c = Math.cos(a), s = Math.sin(a); return ([[-w, -t], [w, -t], [w * 0.92, t], [-w * 0.96, t]] as P[]).map(([u, v]) => [Math.round(cx + u * c - v * s), Math.round(cy + u * s + v * c)]); }
const contours = (g: P[][]): P[][] => { const out = g.flatMap((l) => l.slice(1).map((q, i) => hull([...chisel(l[i], i ? 1 : 1.12), ...chisel(q, i + 2 === l.length ? 0.94 : 1)]))), left = Math.min(...out.flat().map((p) => p[0])); return out.map((c) => c.map(([X, Y]) => [X - left + 26, Y])); };

class Out { b: number[] = []; u8(v: number) { this.b.push(v & 255); return this; } u16(v: number) { return this.u8(v >> 8).u8(v); } u32(v: number) { return this.u16(Math.floor(v / 65536)).u16(v & 65535); } tag(s: string) { for (const c of s) this.u8(c.charCodeAt(0)); return this; } pad() { while (this.b.length % 4) this.b.push(0); return this; } }
export function letters(): Uint8Array {
  const chars = Object.keys(GLYPHS).sort((p, q) => p.charCodeAt(0) - q.charCodeAt(0)), glyphs: { c: P[][]; adv: number }[] = [{ c: [], adv: 400 }, { c: [], adv: 250 }];
  for (const ch of chars) { const c = contours(GLYPHS[ch]); glyphs.push({ c, adv: Math.max(...c.flat().map((p) => p[0])) + 28 }); }
  const codes = [32, 160, ...chars.map((c) => c.charCodeAt(0))].map((c, i) => [c, i < 2 ? 1 : i] as const).sort((p, q) => p[0] - q[0]);
  const glyf = new Out(), loca = new Out(), hmtx = new Out(); let maxP = 0, maxC = 0; const all = glyphs.flatMap((g) => g.c.flat()), box = (l: P[]) => [Math.min(...l.map((p) => p[0])), Math.min(...l.map((p) => p[1])), Math.max(...l.map((p) => p[0])), Math.max(...l.map((p) => p[1]))];
  for (const g of glyphs) {
    loca.u32(glyf.b.length); const pts = g.c.flat(), bx = pts.length ? box(pts) : [0, 0, 0, 0]; hmtx.u16(g.adv).u16(bx[0]); if (!pts.length) continue; maxP = Math.max(maxP, pts.length); maxC = Math.max(maxC, g.c.length);
    glyf.u16(g.c.length); bx.forEach((v) => glyf.u16(v)); let e = -1; for (const c of g.c) glyf.u16((e += c.length)); glyf.u16(0); pts.forEach((_, i) => glyf.u8(i ? 1 : 0x41)); // the first flag says that contours overlap
    for (const k of [0, 1]) { let was = 0; for (const p of pts) { glyf.u16(p[k] - was); was = p[k]; } } glyf.pad();
  }
  loca.u32(glyf.b.length);
  const n = glyphs.length, B = box(all), segs = [...codes.map(([c, g]) => [c, c, (g - c) & 65535]), [65535, 65535, 1]], sc = segs.length, lg = Math.floor(Math.log2(sc));
  const cmap = new Out().u16(0).u16(1).u16(3).u16(1).u32(12).u16(4).u16(16 + sc * 8).u16(0).u16(sc * 2).u16(2 ** lg * 2).u16(lg).u16(sc * 2 - 2 ** lg * 2); segs.forEach((s) => cmap.u16(s[1])); cmap.u16(0); segs.forEach((s) => cmap.u16(s[0])); segs.forEach((s) => cmap.u16(s[2])); segs.forEach(() => cmap.u16(0));
  const head = new Out().u32(0x10000).u32(0x10000).u32(0).u32(0x5f0f3cf5).u16(3).u16(1000).u32(0).u32(0x7c000000).u32(0).u32(0x7c000000); B.forEach((v) => head.u16(v)); head.u16(0).u16(8).u16(2).u16(1).u16(0);
  const up = 800, down = -240, hhea = new Out().u32(0x10000).u16(up).u16(down).u16(0).u16(Math.max(...glyphs.map((g) => g.adv))).u16(0).u16(0).u16(B[2]).u16(1).u16(0).u16(0).u32(0).u32(0).u16(0).u16(n);
  const maxp = new Out().u32(0x10000).u16(n).u16(maxP).u16(maxC).u16(0).u16(0).u16(2); for (let i = 0; i < 8; i++) maxp.u16(0);
  const strs: [number, string][] = [[1, "Omanke Cut"], [2, "Regular"], [3, "Omanke Cut 1"], [4, "Omanke Cut"], [5, "Version 1.0"], [6, "OmankeCut"]], name = new Out().u16(0).u16(strs.length).u16(6 + strs.length * 12); let off = 0; for (const [id, s] of strs) { name.u16(3).u16(1).u16(0x409).u16(id).u16(s.length * 2).u16(off); off += s.length * 2; } for (const [, s] of strs) for (const c of s) name.u16(c.charCodeAt(0));
  const os2 = new Out().u16(4).u16(420).u16(700).u16(5).u16(0); for (const v of [650, 600, 0, 75, 650, 600, 0, 350, 50, 300, 0]) os2.u16(v); for (let i = 0; i < 10; i++) os2.u8(0); os2.u32(1).u32(0).u32(0).u32(0).tag("CUT ").u16(0x40).u16(32).u16(0x2026).u16(up).u16(down).u16(0).u16(up).u16(-down).u32(1).u32(0).u16(480).u16(740).u16(0).u16(32).u16(1);
  const post = new Out().u32(0x30000).u32(0).u16(-100).u16(50).u32(0).u32(0).u32(0).u32(0).u32(0);
  const tables = Object.entries({ "OS/2": os2, cmap, glyf, head, hhea, hmtx, loca, maxp, name, post }).map(([t, o]) => ({ t, len: o.b.length, b: o.pad().b })), T = tables.length, tl = Math.floor(Math.log2(T)), file = new Out().u32(0x10000).u16(T).u16(2 ** tl * 16).u16(tl).u16(T * 16 - 2 ** tl * 16);
  const sum = (l: number[]) => { let s = 0; for (let i = 0; i < l.length; i += 4) s = (s + l[i] * 16777216 + (l[i + 1] << 16) + (l[i + 2] << 8) + l[i + 3]) % 4294967296; return s; }; let at = 12 + T * 16;
  for (const q of tables) { file.tag(q.t).u32(sum(q.b)).u32(at).u32(q.len); at += q.b.length; } const h = 12 + T * 16 + tables.slice(0, 3).reduce((s, q) => s + q.b.length, 0); for (const q of tables) for (const v of q.b) file.b.push(v); // tables hold up to tens of thousands of bytes
  const adj = (0xb1b0afba - sum(file.b) + 4294967296) % 4294967296; [adj >>> 24, (adj >>> 16) & 255, (adj >>> 8) & 255, adj & 255].forEach((v, i) => (file.b[h + 8 + i] = v));
  return Uint8Array.from(file.b);
}
