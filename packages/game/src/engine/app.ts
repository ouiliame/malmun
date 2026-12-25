import * as THREE from 'three/webgpu';
import { clamp, PLAYER, RATE, STEP_DT, type AppControls, type ChunkProvider, type Frame, type Sim, type View, type ViewContext, type ViewServices } from '../core';
import { controls, lens } from '../input';
import { crowd, makeRig, pace, roomier, swing } from '../input/steer';
import padView from '../ui/pad';
import { makeInput } from './input';

const SIZE = 64;
/** WebGPU where the browser has it, unless the address or the menu asks for WebGL 2. */
export function plainGl(to?: boolean): boolean { try { if (to !== undefined) localStorage.setItem('living-cities/1/webgl', to ? '1' : ''); return new URLSearchParams(location.search).has('webgl') || !!localStorage.getItem('living-cities/1/webgl'); } catch { return new URLSearchParams(location.search).has('webgl'); } }
/** Runs the simulation at its own rate and draws it. Returns once the ground under the player exists. */
export async function startEngine(sim: Sim, root: HTMLElement, views: View[], app: AppControls = { keep: async () => false, leave() {}, restart() {}, say() {} }): Promise<{ stop(): void; view: ViewContext; stats: { fps: number; frames: number; chunks: number; backend: string } }> {
  const t0 = performance.now(), mark = (s: string) => performance.mark(`city: ${s} ${Math.round(performance.now() - t0)} ms`);
  const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: plainGl() }); renderer.onDeviceLost = () => { if (plainGl()) return; plainGl(true); app.restart(); }; // A lost WebGPU device cannot come back; WebGL 2 takes over from the saved life.
  await renderer.init(); renderer.getMaxAnisotropy(); /* Asked for now: later the answer would wait for every shader in the queue. */ mark('renderer'); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.92;
  const canvas = renderer.domElement, ui = document.createElement('div'); canvas.className = 'world'; canvas.tabIndex = 0; ui.className = 'ui'; root.append(canvas, ui);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.12, 1800), services = new Map<string, unknown>(), frames: { fn: (f: Frame) => void; order: number }[] = [], providers: ChunkProvider[] = [];
  const input = makeInput(canvas), stats = { fps: 0, frames: 0, chunks: 0, backend: (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL 2' };
  let paint = () => renderer.render(scene, camera), warm = (): Promise<unknown> => renderer.compileAsync(scene, camera);
  const view: ViewContext = {
    sim, scene, camera, renderer, ui, app, keys: input.keys, paint: (fn, prepare) => { paint = fn; if (prepare) warm = prepare; },
    service: n => { const s = services.get(n); if (!s) throw new Error(`No view service '${n}'`); return s as never; }, provide: <K extends keyof ViewServices>(n: K, i: ViewServices[K]) => void services.set(n, i),
    frame: (fn, order = 50) => { frames.push({ fn, order }); frames.sort((a, b) => a.order - b.order); }, chunks: p => void providers.push(p),
  };
  view.provide('sound', { play() {} }); view.provide('people', { object: () => null, portrait: () => document.createElement('canvas') });
  for (const x of sim.child ? [padView, ...views] : views) { await x.setup(view); mark(`view ${x.id}`); } mark('views');

  // Squares of city, nearest first, one built per frame.
  const alive = new Map<string, THREE.Object3D | null>();
  const stream = (x: number, z: number, budget: number) => {
    const cx = Math.floor(x / SIZE), cz = Math.floor(z / SIZE); let best: { p: ChunkProvider; i: number; j: number; k: string; d: number } | null = null;
    for (const p of providers) for (let i = cx - p.reach; i <= cx + p.reach; i++) for (let j = cz - p.reach; j <= cz + p.reach; j++) { const k = `${p.id}/${i}/${j}`; if (alive.has(k)) continue; const d = Math.hypot((i + 0.5) * SIZE - x, (j + 0.5) * SIZE - z); if (!best || d < best.d) best = { p, i, j, k, d }; }
    if (best) { const o = best.p.build({ cx: best.i, cz: best.j, x0: best.i * SIZE, z0: best.j * SIZE, size: SIZE }); if (o) { o.name ||= best.p.id; o.traverse(m => { m.matrixAutoUpdate = false; m.updateMatrix(); }); scene.add(o); } alive.set(best.k, o); if (budget > 1) stream(x, z, budget - 1); }
  };
  const prune = (x: number, z: number) => { for (const [k, o] of alive) { const [id, i, j] = k.split('/'), p = providers.find(p => p.id === id)!; if (Math.max(Math.abs(+i - Math.floor(x / SIZE)), Math.abs(+j - Math.floor(z / SIZE))) <= p.reach + 1) continue; if (o) { scene.remove(o); o.traverse(m => (m as THREE.Mesh).geometry?.dispose()); } alive.delete(k); } };

  const last = { ...sim.player.pose }, focus = { x: last.x, y: last.y, z: last.z }; const rig = makeRig(sim.player.pose.yaw + Math.PI, 0.16); let reach = 4.4, side = 0, shown = 9, lag = 0, before = performance.now(), running = true, count = 0;
  const resize = () => { const w = root.clientWidth, h = root.clientHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(w, h); camera.aspect = w / h; camera.fov = w < h ? 68 : 58; camera.updateProjectionMatrix(); }; resize(); addEventListener('resize', resize);
  let night = 0;
  /** A window lets a look through, but the camera stays in the house. */
  const indoors = (eye: { x: number; y: number; z: number }, dir: { x: number; y: number; z: number }, far: number): number => { const at = sim.player.place; if (!at || !sim.child || !sim.place(at).building) return far; const I = sim.service('interiors'); let t = 0.3; while (t < far && I.at({ x: eye.x + dir.x * (t + 0.3), y: sim.player.pose.y + 0.2, z: eye.z + dir.z * (t + 0.3) }) === at) t += 0.1; return Math.min(far, t); };
  // You wake with the most room behind you.
  if (sim.child) { let best = -1; for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, eye = { x: focus.x, y: focus.y + sim.build.eye, z: focus.z }, dir = { x: Math.sin(a), y: 0.25, z: Math.cos(a) }, far = indoors(eye, dir, sim.service('ground').ray(eye, dir, 3)); if (far > best) { best = far; rig.yaw = a; } } rig.pitch = 0.34; }
  const tick = (ms: number, show = true) => {
    if (!running) return; const dt = Math.max(0, Math.min(0.1, (ms - before) / 1000)); before = ms; lag += dt; if (dt > 0) stats.fps += (1 / dt - stats.fps) * 0.05;
    const m = pace(input.move(), sim.build), inside = !!sim.player.place, me = sim.player;
    swing(rig, { look: input.look(dt), dt, going: sim.service('move').isMoving(me.id) ? 0.8 : Math.hypot(m.x, m.y) * (m.run ? sim.build.run / sim.build.walk : 1), facing: me.pose.yaw, me: focus, follow: !!sim.child && controls.prefs.follow, inside, rest: sim.child ? (inside ? 0.27 : 0.2) : 0.16 });
    // Somebody between you and the lens: the view goes round them, and meanwhile comes closer.
    const block = sim.child && !sim.skipping ? crowd(focus, rig.yaw, reach, [...sim.people.values()].filter(p => p.id !== me.id && p.place === me.place && p.doing.act !== 'gone' && Math.abs(p.pose.x - focus.x) < 3.5 && Math.abs(p.pose.z - focus.z) < 3.5 && Math.abs(p.pose.y - focus.y) < 1.5).map(p => p.pose)) : null; if (block?.side && rig.idle > 0.35 && lens.yaw === null) rig.yaw += block.side * dt * 1.5;
    else if (sim.child && !sim.skipping && rig.idle > 0.35 && !lens.at && lens.yaw === null) { /* Measured as src/kid/look/lens.ts measures: a little to one side, at eye height, over the edge of a table. */ const e = { x: focus.x, y: focus.y + sim.build.eye * 0.94 - 0.1, z: focus.z }, up = rig.pitch - 0.13, room = (a: number) => { const d = { x: Math.sin(a) * Math.cos(up), y: Math.sin(up), z: Math.cos(a) * Math.cos(up) }; let far = 9; for (const o of [0, 0.38]) { const q = { x: e.x + Math.cos(a) * o, y: e.y, z: e.z - Math.sin(a) * o }; far = Math.min(far, indoors(q, d, sim.service('ground').ray(q, d, sim.build.near) - 0.2)); } return far; }; side += (roomier(rig.yaw, shown, room) - side) * (1 - Math.exp(-dt * 6)); rig.yaw += side * dt * 1.7; }
    const { yaw, pitch } = rig, sy = Math.sin(yaw), cy = Math.cos(yaw); sim.intent.x = -sy * m.y + cy * m.x; sim.intent.z = -cy * m.y - sy * m.x; sim.intent.run = m.run;
    // The menu stops the world; reading a sheet of paper slows it to the pace of talk.
    const layer = input.keys.held(); sim.pace('reading', layer && !['menu', 'sleep', 'work', 'talk'].includes(layer) ? RATE.talk : null); if (layer === 'menu') lag = 0;
    if (layer === 'menu') { /* nothing moves */ } else if (sim.skipping) { const end = performance.now() + (layer === 'sleep' ? 32 : 12); while (sim.skipping && performance.now() < end) sim.step(); Object.assign(last, sim.player.pose); lag = 0; }
    else for (let n = 0; lag >= STEP_DT && n < 4; n++) { Object.assign(last, sim.player.pose); sim.step(); lag -= STEP_DT; }
    lag = Math.min(lag, STEP_DT); const alpha = lag / STEP_DT, p = sim.player.pose, far = Math.hypot(p.x - last.x, p.z - last.z) > 5; if (far) Object.assign(last, p);
    focus.x = last.x + (p.x - last.x) * alpha; focus.z = last.z + (p.z - last.z) * alpha; focus.y += (p.y - focus.y) * (far ? 1 : 1 - Math.exp(-dt * 14));
    // The camera walks behind, slides along walls and comes close indoors.
    const eye = { x: focus.x, y: focus.y + sim.build.eye, z: focus.z }, dir = { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) }, want = (sim.player.place ? sim.build.near : sim.build.far), free = Math.max(0.5, Math.min(block?.side ? Math.max(0.75, block.free) : 99, indoors(eye, dir, sim.service('ground').ray(eye, dir, want) - 0.25)));
    reach = free < reach ? free : reach + (free - reach) * (1 - Math.exp(-dt * 5)); camera.position.set(eye.x + dir.x * reach, eye.y + dir.y * reach, eye.z + dir.z * reach); camera.lookAt(eye.x - sy * 0.6, eye.y + 0.12, eye.z - cy * 0.6);
    stream(focus.x, focus.z, dt > 0.06 ? 4 : 1); if (++count % 60 === 0) prune(focus.x, focus.z); stats.chunks = alive.size;
    if (sim.child) { const home = sim.player.place && sim.place(sim.player.place).building ? 1.32 : 0.98; renderer.toneMappingExposure += (home - renderer.toneMappingExposure) * (1 - Math.exp(-dt * 2)); }
    const f: Frame = { dt, time: ms / 1000, alpha, focus }; for (const x of frames) x.fn(f); shown = Math.hypot(camera.position.x - focus.x, camera.position.z - focus.z); /* As far off as the lens really came to stand. */ if (!show) return; night = layer === 'sleep' && sim.skipping ? night + 1 : 0; if (night < 30) paint(); /* Under the night sky the city lives on undrawn, and faster. */ stats.frames = count; if (count < 3) mark(`frame ${count}`);
  };
  stream(focus.x, focus.z, 24); mark('first squares');
  // One frame nobody sees puts everything in its place; its shaders are then built side by side while the page stays alive.
  app.say('Mixing the light', 0.8); tick(before + 1, false); await new Promise(r => setTimeout(r)); await warm().catch(e => console.warn('Shaders will be built as they are needed.', e)); mark('shaders'); before = performance.now(); renderer.setAnimationLoop(ms => tick(ms)); canvas.focus();
  return { view, stats, stop() { running = false; renderer.setAnimationLoop(null); removeEventListener('resize', resize); input.stop(); canvas.remove(); ui.remove(); renderer.dispose(); } };
}
export const isPlayer = (id: string) => id === PLAYER;
