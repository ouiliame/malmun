/** Seeded random numbers. Never use Math.random or Date in the simulation.
 *  fork(name) gives an independent stream, so one module's draws never move another's. */
export class Rng {
  private constructor(private s: [number, number, number, number], readonly name: string) {}
  static of(seed: string): Rng {
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    const n = () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
    const r = new Rng([n(), n(), n(), n()], seed); for (let i = 0; i < 12; i++) r.next(); return r;
  }
  fork(name: string | number): Rng { return Rng.of(`${this.name}/${name}`); }
  /** 0 <= x < 1 */
  next(): number {
    const s = this.s; const t = (((s[0] + s[1]) | 0) + s[3]) | 0;
    s[3] = (s[3] + 1) | 0; s[0] = s[1] ^ (s[1] >>> 9); s[1] = (s[2] + (s[2] << 3)) | 0; s[2] = ((s[2] << 21) | (s[2] >>> 11)); s[2] = (s[2] + t) | 0;
    return (t >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  /** Whole number, both ends included. */
  int(a: number, b: number): number { return a + Math.floor(this.next() * (b - a + 1)); }
  chance(p: number): boolean { return this.next() < p; }
  pick<T>(list: readonly T[]): T { return list[Math.floor(this.next() * list.length)]; }
  weighted<T>(list: readonly T[], w: (t: T) => number): T { let r = this.next() * list.reduce((a, t) => a + w(t), 0); for (const t of list) if ((r -= w(t)) < 0) return t; return list[list.length - 1]; }
  shuffle<T>(list: T[]): T[] { for (let i = list.length - 1; i > 0; i--) { const j = this.int(0, i); [list[i], list[j]] = [list[j], list[i]]; } return list; }
  /** Bell curve, clipped at three deviations. */
  normal(mean = 0, dev = 1): number { let x = 0; for (let i = 0; i < 6; i++) x += this.next(); return mean + dev * Math.max(-3, Math.min(3, (x - 3) * Math.SQRT2)); }
  get state(): number[] { return [...this.s]; }
  set state(v: number[]) { this.s = [v[0], v[1], v[2], v[3]]; }
}
