// The notebook's pictures. Each is taken by its own camera at the moment a sentence is heard, framed on the person speaking and
// the thing they mean, and printed in two inks: blue for everything, red for what was meant.
import * as THREE from "three";
import { WATERS, dist, land, type V2 } from "../sim/island";
import { hour, Press } from "./ink";
import type { Rig } from "./camera";
const W = 396, H = 264;
/** `up`: how high above the ground the thing is, if somebody is holding it. */
export interface Subject { who?: V2; at?: V2; size: number; up?: number }
export class Snap {
  private press = new Press(); private out = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }); private cam = new THREE.PerspectiveCamera(30, W / H, 0.4, 400); private px = new Uint8Array(W * H * 4); private c = document.createElement("canvas");
  constructor(private gl: THREE.WebGLRenderer, private scene: THREE.Scene, private rig: Rig) { this.press.size(W, H, 1.05); this.c.width = W; this.c.height = H; }
  take(s: Subject, sea: number, back: () => void): string | undefined {
    const pts = [s.who, s.at].filter((p): p is V2 => !!p).map((p) => new THREE.Vector3(p.x, Math.max(land(p.x, p.z), sea), p.z)); if (!pts.length) return;
    const apart = pts.length > 1 ? pts[0].distanceTo(pts[1]) : 0, mid = pts.reduce((a, b) => a.clone().add(b)).divideScalar(pts.length).clone(); mid.y += s.who ? 0.75 : Math.min(1.4, s.size * 0.6);
    const reach = Math.max(s.who ? 1.9 : 1.2, s.size * 1.15, apart * 0.5 + 1.15), D = reach / Math.tan((this.cam.fov * Math.PI) / 360) / 1.12, line = pts.length > 1 ? Math.atan2(pts[1].x - pts[0].x, pts[1].z - pts[0].z) : this.rig.yaw - 1.57;
    // stand to the side of the two of them, whichever side is open and nearer to where the visitor is looking from
    let yaw = this.rig.yaw, best = 1e9; if (!s.who && s.at && s.size > 2.5 && land(s.at.x, s.at.z) < -1) yaw = this.rig.yaw; else for (const o of [1.57, -1.57, 1.1, -1.1, 2, -2, 0.6, -0.6]) { const y = line + o, free = this.rig.free(mid, y, 0.3, D), c = (D - free) * 2 + Math.abs(Math.abs(o) - 1.57) * 1.5 + (1 - Math.cos(y - this.rig.yaw)) * 0.8; if (c < best) { best = c; yaw = y; } }
    const P = dist(mid, WATERS.tiki) < 4 ? 0.12 : 0.3, d = Math.max(2.4, Math.min(D, this.rig.free(mid, yaw, P, D))), cam = this.cam; cam.position.set(mid.x + Math.sin(yaw) * Math.cos(P) * d, mid.y + Math.sin(P) * d, mid.z + Math.cos(yaw) * Math.cos(P) * d); cam.position.y = Math.max(cam.position.y, land(cam.position.x, cam.position.z) + 0.7, sea + 0.5); cam.lookAt(mid); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const u = this.press.u, at = pts[1] ?? (s.who ? undefined : pts[0]); u.uTwo.value = 1; u.uTan.value = Math.tan((cam.fov * Math.PI) / 360); if (at && s.at) { const m = at.clone(); m.y += s.up ?? 0.06 + s.size * 0.5; m.applyMatrix4(cam.matrixWorldInverse); u.uMark.value.set(m.x, m.y, m.z, s.size); u.uUp.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse); u.uMark.value.w = s.size; } else u.uMark.value.set(0, 0, 0, 0);
    const auto = this.gl.shadowMap.autoUpdate; this.gl.shadowMap.autoUpdate = false; hour(0.46, 0); this.press.print(this.gl, this.scene, cam, this.out); this.gl.shadowMap.autoUpdate = auto; back();
    this.gl.readRenderTargetPixels(this.out, 0, 0, W, H, this.px); const g = this.c.getContext("2d")!, img = g.createImageData(W, H); for (let y = 0; y < H; y++) img.data.set(this.px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); g.putImageData(img, 0, 0);
    if (s.who) { const h = new THREE.Vector3(pts[0].x, pts[0].y + 1.62, pts[0].z).project(cam), x = (h.x * 0.5 + 0.5) * W, y = Math.max(26, (-h.y * 0.5 + 0.5) * H); g.fillStyle = "#f6edd8"; g.strokeStyle = "#182449"; g.lineWidth = 2.4; g.lineJoin = "round"; g.beginPath(); g.moveTo(x - 5, y - 9); g.lineTo(x, y + 1); g.lineTo(x + 6, y - 9); g.lineTo(x + 16, y - 9); g.lineTo(x + 16, y - 23); g.lineTo(x - 16, y - 23); g.lineTo(x - 16, y - 9); g.closePath(); g.fill(); g.stroke(); } // the one who spoke
    return this.c.toDataURL("image/webp", 0.72);
  }
}
