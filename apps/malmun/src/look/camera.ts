import * as THREE from 'three/webgpu';
import { dist, PLAYER, turn, type Frame, type Person, type ViewContext } from '../core';
import { air } from './air';
import { choose, lens, pastBoxes, type Shot, type Sight } from './shot';

const BOX: Record<string, [w: number, h: number, l: number]> = { car: [1.8, 1.5, 4.4], taxi: [1.8, 1.6, 4.6], van: [2, 2.3, 5.2], bus: [2.5, 3.1, 10.8], scooter: [0.6, 1.2, 1.8] };
const SITTING = /sit|eat|watch|study|work|read|type|rest|drink/;
/** The walking camera belongs to the engine. When two people talk, this goes past your shoulder to a place from which the other face can be seen, and lets go afterwards. */
export function framing(v: ViewContext): (f: Frame) => void {
  const { sim, camera } = v, at = new THREE.Vector3(), eye = new THREE.Vector3(), aim = new THREE.Vector3(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0); let near = 0, who: Person | null = null, wide = camera.fov, shot: Shot | null = null, look = 0, zoom = 40, sheet = 0.3, fresh = true;
  /** The head as drawn, sitting or standing; a guess until the body has been drawn once. */
  const head = (p: Person, out: THREE.Vector3): THREE.Vector3 => { const o = v.service('people').object(p.id), h = o?.getObjectByName('head'); if (o && h && h.position.y > 0.1) { o.updateMatrixWorld(true); h.getWorldPosition(out); out.y += 0.08; return out; } const years = (sim.now - p.born) / (84 * 86400); return out.set(p.pose.x, p.pose.y + (years < 16 ? 0.75 + Math.max(0, years) * 0.052 : p.sex === 'm' ? 1.62 : 1.54), p.pose.z); };
  /** The last word belongs to the picture itself: one ray through what is drawn, asked again only when somebody has moved. */
  const ray = new THREE.Raycaster(), known = new Map<string, boolean>(); const drawnOpen = (face: THREE.Vector3) => (e: { x: number; y: number; z: number }): boolean => {
    const k = [face.x, face.y, face.z, e.x, e.y, e.z].map(n => Math.round(n * 8)).join(); let ok = known.get(k); if (ok !== undefined) return ok; const from = new THREE.Vector3(e.x, e.y, e.z), way = new THREE.Vector3().subVectors(face, from), far = way.length(); ray.set(from, way.normalize()); ray.near = 0.02; ray.far = far - 0.24; ray.camera = camera;
    const solid = v.scene.children.filter(o => o.visible && !o.name.startsWith('people') && o.name !== 'ground' && !(o as THREE.Light).isLight && !(o as THREE.Mesh).geometry?.getAttribute('seed')); ok = !ray.intersectObjects(solid, true).some(h => { const m = (h.object as THREE.Mesh).material as THREE.Material; return h.object.visible && !Array.isArray(m) && !m.transparent && (h.object as THREE.Mesh).isMesh; }); if (known.size > 200) known.clear(); known.set(k, ok); return ok;
  };
  const pick = (p: Person, face: THREE.Vector3, f: Frame) => {
    const cars = [...sim.vehicles.values()].filter(x => x.kind in BOX && Math.hypot(x.pose.x - face.x, x.pose.z - face.z) < 22).map(x => ({ ...x.pose, w: BOX[x.kind][0], h: BOX[x.kind][1], l: BOX[x.kind][2] })), ground = sim.service('ground'), sight: Sight = (a, d, m) => pastBoxes(cars, a, d, ground.ray(a, d, m));
    const toMe = Math.atan2(f.focus.x - face.x, f.focus.z - face.z), reach = p.doing.furniture && SITTING.test(p.doing.act) ? 1.5 : 4, gaze = p.pose.yaw + Math.max(-reach, Math.min(reach, turn(p.pose.yaw, toMe))), heads = [...sim.people.values()].filter(x => x.id !== p.id && x.id !== PLAYER && x.place === p.place && dist(x.pose, p.pose) < 4).map(x => { const y = SITTING.test(x.doing.act) && x.doing.furniture ? 1.15 : 1.5; return { x: x.pose.x, y: x.pose.y + y, z: x.pose.z }; });
    return choose({ face, me: p.id === PLAYER ? { x: face.x + Math.sin(p.pose.yaw) * 1.6, y: face.y, z: face.z + Math.cos(p.pose.yaw) * 1.6 } : { x: f.focus.x, y: f.focus.y + 1.55, z: f.focus.z }, gaze: p.id === PLAYER ? p.pose.yaw : gaze, heads }, sight, shot, drawnOpen(face));
  };
  return f => {
    const talk = sim.service('talk').current(PLAYER), gap = (id: string) => { const o = sim.people.get(id as Person['id']); return o ? dist(o.pose, f.focus) : 99; }, id = talk?.people.filter(p => p !== PLAYER).sort((a, b) => gap(a) - gap(b))[0], other = id ? sim.people.get(id) ?? null : null, meal = !talk && !sim.skipping && !!sim.player.doing.furniture && /^(eat|drink)$/.test(sim.player.doing.act), close = other && gap(other.id) < 5 ? other : meal ? sim.player : null;
    if (close && close !== who) { who = close; shot = null; look = 0; fresh = near < 0.05; }
    near += ((close ? 1 : 0) - near) * (1 - Math.exp(-f.dt * (sim.settings.motion === 'less' ? 30 : 3.6)));
    if (near < 0.002) { near = 0; who = null; (air.face.value as THREE.Vector4).w = 0; if (camera.fov !== wide && Math.abs(camera.fov - wide) < 14) { camera.fov = wide; camera.updateProjectionMatrix(); } wide = camera.fov; return; } if (!who) return;
    const face = head(who, new THREE.Vector3()); if (close && (look -= f.dt) < 0) { look = 0.45; shot = pick(who, face, f) ?? shot; const s = v.ui.querySelector<HTMLElement>('.tk-sheet'); if (s?.offsetHeight) sheet = Math.min(0.62, s.offsetHeight / Math.max(1, v.ui.clientHeight)); }
    const far = shot?.far ?? 1.1, round = shot?.round ?? Math.atan2(f.focus.x - face.x, f.focus.z - face.z) + 0.4, mine = who.id === PLAYER, to = mine ? Math.min(58, lens(far, camera.aspect) * 1.7) : lens(far, camera.aspect), half = Math.tan((zoom * Math.PI) / 360) * far;
    at.set(face.x + Math.sin(round) * far, face.y + 0.03 + far * 0.03, face.z + Math.cos(round) * far); if (sim.settings.motion === 'full') { at.x += Math.sin(f.time * 0.6) * 0.007; at.y += Math.sin(f.time * 0.83) * 0.005; }
    // The face sits in the upper half of what the words leave free.
    const s = fresh ? 1 : 1 - Math.exp(-f.dt * 5), up = mine ? 0.34 : 1 - 2 * 0.47 * (1 - sheet); if (mine) at.y += 0.24; fresh = false; eye.lerp(at, s); aim.lerp(at.set(face.x, face.y - half * up, face.z), s); zoom += (to - zoom) * s; M.lookAt(eye, aim, UP); q.setFromRotationMatrix(M);
    const k = near * near * (3 - 2 * near); (air.face.value as THREE.Vector4).set(face.x, face.y, face.z, k * (sim.plan.places.get(who.place ?? 'pl:none')?.building ? 0.06 : 0.3 + (air.dark.value as number) * 0.4)); camera.position.lerp(eye, k); camera.quaternion.slerp(q, k); camera.fov = wide + (zoom - wide) * k; camera.updateProjectionMatrix();
  };
}
