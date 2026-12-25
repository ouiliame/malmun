import { Group, type PerspectiveCamera } from 'three/webgpu';
import { PLAYER, type ViewContext } from '../../core';
import { controls } from '../../input';
import { Kit } from '../../world/streets/kit';
import { wrap } from './shot';

const LEAF = 0x2f7a63, CREAM = 0xf2e7cf, SEAT = 0x2f6f9f, POLE = 0xe7b53c, FLOOR = 0x8d8a80, DARK = 0x3a4245, HALF = 1.2, LONG = 4.6, UP = 0.75;
/** Called twice a frame: before bodies are drawn, so that the child's own is among them, and after src/move has moved the camera behind the bus.
 *  The inside of the town bus, for somebody whose feet do not reach the floor: a seat by the window, the street going past behind it. */
export function busRide(v: ViewContext): { on(): boolean; frame(camera: PerspectiveCamera, dt: number, focus: { x: number; y: number; z: number }): void } {
  const { sim } = v; let room: Group | null = null, yaw = 0, look = 0, tilt = 0, sat = false;
  const vehicle = () => { const id = sim.service('move').vehicleOf(PLAYER), c = id ? sim.vehicles.get(id) : undefined; return c?.kind === 'bus' ? c : null; };
  const make = (): Group => {
    const k = new Kit(); k.box(0, UP - 0.05, 0, HALF * 2, 0.05, LONG * 2, 0, FLOOR).quad([-HALF, 2.74, -LONG], [HALF, 2.74, -LONG], [HALF, 2.74, LONG], [-HALF, 2.74, LONG], CREAM);
    for (const q of [1, -1]) {
      k.box(q * (HALF - 0.03), UP, 0, 0.05, 0.52, LONG * 2, 0, CREAM).box(q * (HALF - 0.05), 1.25, 0, 0.09, 0.035, LONG * 2, 0, DARK).box(q * (HALF - 0.05), 2.33, 0, 0.09, 0.46, LONG * 2, 0, LEAF); for (const z of [-4.55, -3.35, -2.1, -0.85, 0.4, 1.65, 2.9, 4.1, 4.55]) k.box(q * (HALF - 0.04), 1.27, z, 0.06, 1.08, 0.07, 0, DARK);
      // Rails along the ceiling, straps on them.
      k.bar([q * 0.42, 2.45, -LONG + 0.3], [q * 0.42, 2.45, LONG - 1.4], 0.016, POLE); for (let i = 0; i < 9; i++) k.box(q * 0.42, 2.26, -4 + i * 0.85, 0.012, 0.19, 0.028, 0, DARK).cyl(q * 0.42, 2.17, -4 + i * 0.85, 0.055, 0.055, 0.022, 10, 0xf7f1e2);
      for (let i = -3; i < 4; i++) { const z = -1.02 + i * 0.92; if (q < 0 ? z > -1.2 && z < 0.7 : i === 1) continue; /* Doors on one side; on the other nobody sits right in front of you. */ const near = !i && q > 0; k.box(q * 0.68, UP + 0.36, z, 0.84, 0.1, 0.42, 0, SEAT).box(q * 0.68, UP, z, 0.1, 0.36, 0.3, 0, DARK).box(q * 0.68, UP + 0.42, z - 0.24, 0.84, 0.56, 0.07, 0, SEAT).box(q * 0.68, UP + 0.94, z - 0.24, 0.84, 0.045, 0.085, 0, near ? POLE : CREAM); }
    }
    for (const [x, z] of [[-0.36, -0.95], [-0.36, 0.5], [0.3, 2.7], [-0.36, 2.75]]) k.bar([x, UP, z], [x, 2.78, z], 0.019, POLE);
    // The driver's place, the windscreen's frame, the back wall.
    k.box(0.62, UP, 3.05, 0.95, 0.75, 0.05, 0, LEAF).box(0.62, UP + 0.3, 3.5, 0.55, 0.14, 0.5, 0, DARK).box(0.62, UP + 0.44, 3.26, 0.55, 0.75, 0.1, 0, DARK).box(0, UP, 4.35, HALF * 2, 0.42, 0.4, 0, DARK).box(0, 2.42, LONG - 0.06, HALF * 1.9, 0.36, 0.05, 0, LEAF).box(0, UP, -LONG + 0.05, HALF * 2, 0.75, 0.06, 0, CREAM).box(0, 2.3, -LONG + 0.05, HALF * 2, 0.5, 0.06, 0, LEAF);
    k.box(0, 2.52, LONG - 0.12, 0.62, 0.17, 0.05, 0, DARK).box(0, 2.565, LONG - 0.15, 0.46, 0.08, 0.02, 0, POLE); const m = k.build(v.service('look').material('paint', { vertex: true })), g = new Group(); g.name = 'bus ride'; if (m) g.add(m); return g;
  };
  return {
    on: () => !!vehicle(),
    frame(camera, dt, focus) {
      const c = vehicle(); if (!c) { if (room) room.visible = false; sat = false; return; } if (!room) { room = make(); v.scene.add(room); }
      if (!sat) { sat = true; yaw = c.pose.yaw; look = 0; tilt = 0; } yaw += wrap(c.pose.yaw - yaw) * (1 - Math.exp(-dt * 9)); const s = Math.sin(yaw), k = Math.cos(yaw), at = (x: number, y: number, z: number) => ({ x: o.x + x * k + z * s, y: o.y + y, z: o.z - x * s + z * k }), o = { x: focus.x - (0.6 * k - s), y: focus.y - UP, z: focus.z - (-0.6 * s - k) };
      room.visible = true; room.position.set(o.x, o.y, o.z); room.rotation.y = yaw; room.updateMatrixWorld(true);
      // From the aisle, a little ahead: the child's face and the window. The stick turns it, right round to the windscreen.
      if (!controls.layer()) { look += controls.right.x * dt * 2.2; tilt = Math.max(-0.35, Math.min(0.6, tilt + controls.right.y * dt * 1.2)); } const a = -0.92 - look, far = 0.8 + 0.42 * Math.max(-0.4, Math.cos(a)), x = Math.max(-0.95, Math.min(0.98, 0.6 + Math.sin(a) * far)), z = -1 + Math.cos(a) * far, eye = at(x, 1.72 + tilt * 0.4, z), aim = at(0.6 - Math.sin(a) * 0.55, 1.6 - tilt * 0.7, -1 - Math.cos(a) * 0.55);
      camera.position.set(eye.x, eye.y, eye.z); camera.fov = camera.aspect < 0.8 ? 76 : 60; camera.updateProjectionMatrix(); camera.lookAt(aim.x, aim.y, aim.z); camera.updateMatrixWorld();
    },
  };
}
