/** How finely the picture is drawn, for a machine that cannot keep up. Only numbers go in and out.
 *  Fed the length of every frame, it answers with a share of the full resolution when that should change. It goes down by steps, gives back what did not help, and leaves a steady machine alone. */
export interface Sharp { frame(dt: number): number | null; /** Another window, another screen: begin again. */ again(): void; share: number }
const LOOK = 100, SLOW = 1 / 53, LEAST = 0.55;
export function makeSharp(): Sharp {
  let seen: number[] = [], settle = 240, was = 0, last = 1, poor = 0; const median = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1];
  const self: Sharp = { share: 1,
    again() { self.share = last = 1; seen = []; settle = 120; was = poor = 0; },
    frame(dt) {
      if (dt <= 0 || dt > 0.25) return null; if (settle > 0) { settle--; return null; } seen.push(dt); if (seen.length < LOOK) return null; const m = median(seen); seen = [];
      // Fewer dots and no quicker: something else is slow, and the dots come back.
      if (was && m > was * 0.94) { was = 0; poor++; settle = 120; const back = self.share !== last; self.share = last; return back ? self.share : null; }
      was = 0; if (m < SLOW || poor > 1 || self.share <= LEAST) return null; was = m; last = self.share; self.share = Math.max(LEAST, Math.round(self.share * Math.min(0.9, Math.max(0.72, Math.sqrt(SLOW / m))) * 100) / 100); settle = 40; return self.share;
    } };
  return self;
}
