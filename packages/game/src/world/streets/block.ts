import * as THREE from 'three/webgpu';
import type { ViewContext } from '../../core';
/** The engine streams the city by squares of 64 m. What never moves is drawn four squares to a mesh, so a street is a few dozen draws and not a few hundred.
 *  A provider answers for the square whose numbers are both even, and builds its three neighbours with it. */
export const BLOCK = 128;
export const heads = (c: { cx: number; cz: number }): boolean => !(c.cx & 1) && !(c.cz & 1);
export const quarters = (c: { cx: number; cz: number; x0: number; z0: number }) => [0, 1].flatMap(i => [0, 1].map(j => ({ cx: c.cx + i, cz: c.cz + j, x0: c.x0 + i * 64, z0: c.z0 + j * 64 })));

type Cell = { cx: number; cz: number; x0: number; z0: number; size: number };
interface Job { g: THREE.Group; work: Generator<void, THREE.Object3D[]>; x: number; z: number }
const jobs = new WeakMap<ViewContext, Job[]>();
/** Streams blocks without a pause in the picture: while the city loads each is made at once; later the work is cut into slices of a few milliseconds, nearest block first. */
export function blocks128(v: ViewContext, id: string, reach: number, make: (c: Cell) => Generator<void, THREE.Object3D[]> | null): void {
  let list = jobs.get(v)!; if (!list) {
    jobs.set(v, (list = [])); let frames = 0;
    v.frame(f => {
      if (frames++ < 3) { for (const j of list.splice(0)) run(j, Infinity); return; } if (!list.length) return; for (let i = list.length - 1; i >= 0; i--) if (!list[i].g.parent) list.splice(i, 1);
      list.sort((a, b) => Math.hypot(a.x - f.focus.x, a.z - f.focus.z) - Math.hypot(b.x - f.focus.x, b.z - f.focus.z)); const near = list[0] && Math.max(Math.abs(list[0].x - f.focus.x), Math.abs(list[0].z - f.focus.z)) < 110, end = performance.now() + (near ? 24 : 3); while (list.length && performance.now() < end) if (run(list[0], end)) list.shift();
    }, 4);
  }
  v.chunks({ id, reach, build(c) { if (!heads(c)) return null; const work = make(c); if (!work) return null; const g = new THREE.Group(); list.push({ g, work, x: c.x0 + 64, z: c.z0 + 64 }); return g; } });
}
function run(j: Job, end: number): boolean { for (;;) { const r = j.work.next(); if (r.done) { for (const o of r.value) { o.traverse(m => { m.matrixAutoUpdate = false; m.updateMatrix(); }); j.g.add(o); o.updateMatrixWorld(true); } return true; } if (performance.now() > end) return false; } }
