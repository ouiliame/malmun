// Where the picture is taken from. The visitor turns the view; the camera adds what a careful observer would do:
// keep the person speaking, the thing pointed at and the visitor all in sight, and never look through a rock.
import * as THREE from "three";
import { HUTS, ROCKS, TREES, WATERS, dist, land, type V2 } from "../sim/island";
import { turn, type World } from "../sim/world";

interface Block extends V2 { r: number; top: number; bottom: number }
const floor = land(WATERS.tiki.x, WATERS.tiki.z), solid = (x: number, z: number, r: number, h: number): Block => ({ x, z, r, top: land(x, z) + h, bottom: -9 });
const BLOCK: Block[] = [...ROCKS.map((r) => solid(r.x, r.z, r.r * 1.3, r.h)), ...HUTS.map((h) => solid(h.x, h.z, 2.6, 3.4)),
  ...TREES.map((t, i) => ({ x: t.x, z: t.z, r: (i ? 1.9 : 2) * t.s, top: land(t.x, t.z) + (i ? 5 : 3.6) * t.s, bottom: land(t.x, t.z) + (i ? 1.6 : 1) * t.s })),
  ...[[-4, -29.3, 5], [-6.6, -26.4, 3.6], [-0.8, -26, 4], [-3.8, -31.8, 3.4]].map(([x, z, r]) => ({ x, z, r, top: floor + 7.4, bottom: floor + 3.9 }))];
export interface Talk { id: number; who: V2; at?: V2 }
const V = new THREE.Vector3(), clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), ease = (x: number) => { const t = clampN(x, 0, 1); return t * t * (3 - 2 * t); };

export class Rig {
  yaw = 0.12; pitch = 0.34; zoom = 1; touched = -9;
  /** Which way is "up" on the stick. It keeps its meaning while a direction is held, even if the view cuts. */
  basis = 0.12;
  /** Set from outside to photograph the island from a chosen spot. */
  fix?: { eye: number[]; look: number[]; fov: number };
  look = new THREE.Vector3(); private lift = 0; private near = 9; private goal?: number; private wide = 1; private lean = 0; private talkId = -1; private toward = new THREE.Vector3();
  private inCave = false; private opened = 0; private side = 0; private fov = 38; private shiftX = 0; private shiftY = 0; private wasEnd = false; private started = false;
  private a = { eye: new THREE.Vector3(), look: new THREE.Vector3() }; private probe = new THREE.PerspectiveCamera();
  constructor(public cam: THREE.PerspectiveCamera, private still: boolean) {}

  /** Back to the first picture. */
  reset() { this.opened = 0; this.started = this.inCave = this.wasEnd = false; this.side = 0; this.lift = 0; this.wide = 1; this.lean = 0; this.goal = undefined; this.pitch = 0.34; this.zoom = 1; }

  /** How far one can stand back from `from` in this direction before something solid is in the way. */
  free(from: THREE.Vector3, yaw: number, pitch: number, D: number): number {
    const sx = Math.sin(yaw) * Math.cos(pitch), sz = Math.cos(yaw) * Math.cos(pitch), sy = Math.sin(pitch), f = Math.hypot(sx, sz); let best = D;
    for (const b of BLOCK) { const ox = b.x - from.x, oz = b.z - from.z, u = (ox * sx + oz * sz) / (f * f), off = Math.hypot(ox - sx * u, oz - sz * u); if (u < 0 || off > b.r) continue; const at = u - Math.sqrt(b.r * b.r - off * off) / f, y = from.y + sy * at; if (at > 0.5 && at < best && y < b.top && y > b.bottom) best = at; }
    return best;
  }
  /** Try a few places to stand and take the one from which everyone concerned can be seen. */
  private compose(p: V2, py: number, t: Talk, D: number, turnable: boolean) {
    const narrow = this.cam.aspect < 1, pts = [V.set(p.x, py + 0.9, p.z).clone(), new THREE.Vector3(t.who.x, land(t.who.x, t.who.z) + 0.95, t.who.z)], c = this.probe;
    if (t.at && dist(t.at, t.who) > 0.6 && dist(t.at, p) > 0.6 && dist(t.at, p) < 19) pts.push(new THREE.Vector3(t.at.x, Math.max(0, land(t.at.x, t.at.z)) + 0.5, t.at.z));
    const mid = pts.slice(1).reduce((s, q) => s.add(q), new THREE.Vector3()).divideScalar(pts.length - 1).sub(pts[0]); let best = 1e9;
    c.fov = this.cam.fov; c.aspect = this.cam.aspect; c.near = 0.5; c.far = 400; c.updateProjectionMatrix();
    for (const o of turnable ? [0, 0.22, -0.22, 0.45, -0.45, 0.62, -0.62, ...(narrow ? [0.85, -0.85] : [])] : [0]) for (const m of narrow ? [1, 1.25, 1.55, 1.9] : [1, 1.2, 1.45, 1.7]) for (const q of [0.2, 0.45, 0.62]) {
      const y = this.yaw + o, look = pts[0].clone().addScaledVector(mid, q), far = Math.min(D * m, this.free(look, y, this.pitch, D * m)); c.position.set(look.x + Math.sin(y) * Math.cos(this.pitch) * far, look.y + Math.sin(this.pitch) * far, look.z + Math.cos(y) * Math.cos(this.pitch) * far); c.lookAt(look); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
      const s = pts.map((r) => { const depth = r.distanceTo(c.position), n = V.copy(r).project(c); return { x: n.x, y: n.y, depth }; });
      let cost = Math.abs(o) * 0.9 + (m - 1) * 0.9 + (D * m - far) * 0.4;
      s.forEach((n, i) => { cost += (Math.max(0, Math.abs(n.x) - (narrow ? 0.72 : 0.78)) + Math.max(0, n.y - 0.62) + Math.max(0, -0.52 - n.y)) * (i ? 9 : 5); });
      for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) { const gap = Math.hypot((s[i].x - s[j].x) * c.aspect, (s[i].y - s[j].y) * 0.8), need = 3.6 / Math.min(s[i].depth, s[j].depth); if (gap < need) cost += (1 - gap / need) * (i === 0 ? 4 : 2); }
      pts.forEach((r, i) => { const d = V.copy(c.position).sub(r), D2 = d.length(), room = this.free(r, Math.atan2(d.x, d.z), Math.asin(d.y / D2), D2); if (room < D2 - 0.5) cost += i ? 4 : 2; });
      if (cost < best) { best = cost; this.goal = o ? y : undefined; this.wide = m; this.lean = q; }
    }
    this.toward.copy(mid);
  }

  update(w: World, dt: number, o: { talk?: Talk; walking: boolean; clock: number; py: number; book: number; card: number }) {
    const p = w.player, cam = this.cam, narrow = cam.aspect < 1, k = this.still ? 1 : 1 - Math.exp(-dt * 5), base = narrow ? 52 : 38; if (!o.walking) this.basis = this.yaw;
    let eye = V.clone(), look = new THREE.Vector3(), cut = !this.started; this.started = true;
    if (w.stage === 6) { this.departure(w, dt, eye, look, narrow); cut ||= !this.wasEnd; this.wasEnd = true; this.fov += (base - this.fov) * 0.5; }
    else {
      this.wasEnd = false;
      let D = (narrow ? 11 : 9.6) * this.zoom; const quiet = o.clock - this.touched > 2.5;
      if (o.talk && o.talk.id !== this.talkId) { this.talkId = o.talk.id; this.compose(p, o.py, o.talk, D, quiet && !o.walking); }
      if (!o.talk) { this.wide += (1 - this.wide) * Math.min(1, dt * 0.7); this.lean += (0 - this.lean) * Math.min(1, dt * 0.9); }
      if (o.walking || !quiet) { this.goal = undefined; this.lean += (0.12 - this.lean) * Math.min(1, dt * 2); }
      if (this.goal !== undefined) { this.yaw = this.still ? this.goal : turn(this.yaw, this.goal, 1 - Math.exp(-dt * 2.6)); if (Math.abs(Math.sin((this.goal - this.yaw) / 2)) < 0.004) this.goal = undefined; }
      look.set(p.x, o.py + 0.95, p.z).addScaledVector(this.toward, o.talk || this.lean > 0.02 ? this.lean : 0); this.look.lerp(look, cut ? 1 : 1 - Math.exp(-dt * (o.walking ? 7 : 3.6))); look.copy(this.look);
      const want = D * this.wide, room = this.free(look, this.yaw, this.pitch, want); this.near += (Math.max(3.4, Math.min(want, room - 0.35)) - this.near) * (cut ? 1 : 1 - Math.exp(-dt * (room < this.near ? 9 : 2.2))); D = this.near;
      eye.set(look.x + Math.sin(this.yaw) * Math.cos(this.pitch) * D, look.y + Math.sin(this.pitch) * D, look.z + Math.cos(this.yaw) * Math.cos(this.pitch) * D);
      let up = 0; for (let i = 3; i <= 10; i++) { const u = i / 10, x = look.x + (eye.x - look.x) * u, z = look.z + (eye.z - look.z) * u, y = look.y + (eye.y - look.y) * u; up = Math.max(up, (land(x, z) + 1.1 - y) / u); } up = Math.max(up, w.sea + 0.8 - eye.y); this.lift += (Math.max(0, up) - this.lift) * (cut ? 1 : 1 - Math.exp(-dt * 5)); eye.y += this.lift;
      // the cave: from the back wall, looking out past the drip to the light
      const c = dist(p, WATERS.tiki), was = this.inCave; this.inCave = w.stage > 0 && p.z > -33.5 && (was ? c < 5.4 : c < 4.3); let fov = base;
      if (this.inCave) { const sway = this.still ? 0 : (p.x - WATERS.tiki.x) * 0.16; eye.set(-2.3 + sway, floor + 2.3, -25.0); look.set(-4.5 + (p.x - WATERS.tiki.x) * 0.45, floor + 0.95, -31 + (p.z - WATERS.tiki.z) * 0.2); fov = narrow ? 76 : 58; }
      if (was !== this.inCave) { cut = true; if (this.inCave) this.yaw = 0.36; }
      this.fov = cut ? fov : this.fov + (fov - this.fov) * k;
      // the first picture: low over the shallows, the sleeper, the boat and the hill; then up to where one can walk from
      const first = w.stage === 0 && !this.opened ? 1 : 0; if (first && (o.walking || w.t > 4.6 || !quiet)) this.opened = w.t + 1e-6; if (w.stage > 0 && !this.opened) this.opened = -99;
      const open = !this.opened ? 1 : this.still ? 0 : 1 - ease((w.t - this.opened) / 2.6);
      if (open > 0) { const s = this.still ? 0 : Math.min(6, w.t) * 0.12; this.a.eye.set(narrow ? -1.8 : 4 - s * 0.4, w.sea + 1.15 + s * 0.2, narrow ? 45 - s : 42.6 - s); if (narrow) this.a.look.set(-3.7, 3.7, 20); else this.a.look.set(-3.2, 2.9, 15); eye.lerp(this.a.eye, open); look.lerp(this.a.look, open); this.fov = base + ((narrow ? 46 : 36) - base) * open; }
    }
    if (this.fix) { eye.fromArray(this.fix.eye); look.fromArray(this.fix.look); this.fov = this.fix.fov; }
    cam.position.copy(eye); cam.lookAt(look); cam.fov = this.fov;
    // make room for the notebook, and for the two sentences at the end
    const sx = o.book * 0.5 + (narrow ? 0 : o.card * innerWidth * 0.17), sy = narrow ? o.card * innerHeight * 0.17 : 0; this.shiftX += (sx - this.shiftX) * (this.still ? 1 : 1 - Math.exp(-dt * (o.card ? 1.4 : 11))); this.shiftY += (sy - this.shiftY) * (this.still ? 1 : 1 - Math.exp(-dt * 1.4));
    if (Math.abs(this.shiftX) + Math.abs(this.shiftY) > 0.5) cam.setViewOffset(innerWidth, innerHeight, this.shiftX, this.shiftY, innerWidth, innerHeight); else if (cam.view) cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    return cut;
  }
  /** Leaving: from out at sea, so that there is open water between, with the people on the shore behind the boat. */
  private departure(w: World, dt: number, eye: THREE.Vector3, look: THREE.Vector3, narrow: boolean) {
    const p = w.player, out = Math.atan2(p.x, p.z), y = w.sea + 0.9, from = new THREE.Vector3(p.x, y + 0.4, p.z);
    if (w.endT < dt * 1.5 || !this.side) { let best = -1; for (const s of narrow ? [0.4, -0.4, 0.7, -0.7] : [0.62, -0.62, 0.9, -0.9]) { const f = this.free(from, out + s, 0.18, 16) + (s > 0 ? 0.1 : 0); if (f > best + 0.05) { best = f; this.side = s; } } this.yaw = out + this.side; }
    const late = w.after < 0 ? 0 : ease(w.after / 9), away = ease(w.endT / 24); this.yaw = turn(this.yaw, out + this.side * (1 - away * 0.55), Math.min(1, dt * 0.5));
    const D = Math.min(this.free(from, this.yaw, 0.18, 60) - 0.5, (narrow ? 14 : 10.5) + away * 4 + late * 17), P = 0.17 + late * 0.05, shore = w.actors.bua, q = 0.3 * (1 - away * 0.75);
    look.set(p.x + (shore.x - p.x) * q, y + 0.9 + late * 1.6, p.z + (shore.z - p.z) * q); eye.set(p.x + Math.sin(this.yaw) * Math.cos(P) * D, Math.max(w.sea + 1.1, y + Math.sin(P) * D), p.z + Math.cos(this.yaw) * Math.cos(P) * D); this.look.copy(look);
  }
  /** Swing round, unhurried, to look past the visitor at something out there. */
  turnTo(p: V2, at: V2) { this.goal = Math.atan2(p.x - at.x, p.z - at.z) + 0.3; }
}
