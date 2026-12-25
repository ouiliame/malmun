import * as THREE from 'three/webgpu';
import { clamp, dateOf, PLAYER, smooth, turn, type View } from '../core';
import { makeDress } from '../world/streets/dress';
import { air, beamAt, beamOn, BEAMS, CityLight, NEAR, nearAt, nearColor, UNDER, useField } from './air';
import { framing } from './camera';
import { makeFall } from './fall';
import { bake, lampsOf, sheltered, shinesOf, type Lamp } from './lamps';
import { makeLook } from './materials';
import { between, SKIES } from './palette';
import { makePress } from './post';
import { sunShade } from './shade';
import { makeSky } from './sky';
import { makeSound } from './sound/index';
import { darkness, moonAt, moonPhase, sunAt, yearDay } from './sun';

const ramp = (a: number, b: number, x: number) => clamp((x - a) / (b - a)), hump = (a: number, b: number, c: number, d: number, x: number) => Math.min(ramp(a, b, x), 1 - ramp(c, d, x));
/** From the middle of a vehicle to its lamps. */
const BONNET: Record<string, number> = { bus: 5.2, van: 2.3, scooter: 0.7 };
const view: View = { id: 'look', setup(v) {
  const { sim, scene, camera } = v, ko = sim.plan.lang === 'ko', climate = sim.service('weather'), ask = new URLSearchParams(location.search), lamps = lampsOf(makeDress(sim.plan).props), shines = shinesOf(sim.plan), field = bake(sim.plan, lamps, shines); useField(field);
  air.gloss.value = ko ? 1 : 0.55; const look = makeLook(ko); v.provide('look', look); const press = makePress(v.renderer, scene, camera), sound = makeSound(v, field); v.provide('sound', sound);
  v.paint(press.draw, press.warm);
  v.keys.on('KeyN', () => { const off = sound.muted(!sound.muted()); sim.bus.emit('notice', { tone: 'plain', text: off ? { text: ko ? '소리 끔' : 'Son coupé', en: 'Sound off' } : { text: ko ? '소리 켬' : 'Son rétabli', en: 'Sound on' } }); });
  // ?sky=rain, storm, snow, fog, overcast, clear or dust holds one kind of weather for pictures; ?quality=0..2 holds the drawing level.
  const held = ask.get('sky'), real = climate.now, fixed = ask.has('quality'); if (fixed) press.level = Number(ask.get('quality'));

  if (held) climate.now = () => ({ ...real(), thunder: 0, dust: 0, fog: 0.05, rain: 0, snow: 0, wind: 0.2, wet: 0, cover: 0, cloud: 0.15, ...({ rain: { cloud: 0.95, rain: 0.65, wet: 1, wind: 0.35, fog: 0.2 }, storm: { cloud: 1, rain: 1, wet: 1, wind: 0.8, thunder: 1, fog: 0.25 }, snow: { cloud: 0.9, snow: 0.7, cover: 0.85, wet: 0.2, fog: 0.2 }, after: { cloud: 0.3, wet: 0.9 }, fog: { fog: 1, cloud: 0.5 }, overcast: { cloud: 0.95 }, fair: { cloud: 0.36 }, dust: { dust: 0.8, cloud: 0.3 } } as Record<string, object>)[held] });

  const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05; sun.shadow.radius = 2.2; const shade = sunShade(sun, scene); scene.add(sun, sun.target, new CityLight());
  const dome = makeSky(), fog = new THREE.Fog(0xffffff, 80, 700); scene.add(dome); scene.fog = fog; const rain = makeFall('rain', 5200, ko), snow = makeFall('snow', 3600, ko), petal = makeFall('petal', 420, ko); snow.tint.value.setRGB(0.95, 0.97, 1); scene.add(rain.mesh, snow.mesh, petal.mesh);

  const A = new THREE.Color(), B = new THREE.Color(), set = (out: THREE.Color, a: number, b: number, k: number) => out.copy(A.setHex(a)).lerp(B.setHex(b), k), grey = new THREE.Color(), V3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  // Headlights: the nearest vehicles in motion or waiting with somebody at the wheel. Poses step twenty times a second, so the light glides after them.
  const lit = Array.from({ length: BEAMS }, () => ({ id: '', x: 0, z: 0, yaw: 0, on: 0 }));
  const beams = (f: { dt: number; focus: { x: number; y: number; z: number } }) => {
    const near = [...sim.vehicles.values()].filter(q => (q.driver || q.speed > 0.3) && q.kind !== 'boat' && q.kind !== 'metro' && q.kind !== 'bicycle' && Math.abs(q.pose.y - f.focus.y) < 30).map(q => ({ q, d: Math.hypot(q.pose.x - f.focus.x, q.pose.z - f.focus.z) })).filter(n => n.d < 60).sort((p, q) => p.d - q.d).slice(0, BEAMS);
    for (const b of lit) if (b.id && !near.some(n => n.q.id === b.id)) { b.on -= f.dt * 3; if (b.on <= 0) { b.id = ''; b.on = 0; } }
    for (const { q, d } of near) { let b = lit.find(x => x.id === q.id); if (!b) { b = lit.find(x => !x.id); if (!b) continue; Object.assign(b, { id: q.id, x: q.pose.x, z: q.pose.z, yaw: q.pose.yaw, on: 0 }); } const e = 1 - Math.exp(-f.dt * 14); b.x += (q.pose.x - b.x) * e; b.z += (q.pose.z - b.z) * e; b.yaw += turn(b.yaw, q.pose.yaw) * e; b.on += (clamp((60 - d) / 15) * (q.kind === 'scooter' ? 0.6 : 1) - b.on) * (1 - Math.exp(-f.dt * 4)); }
    lit.forEach((b, i) => { const l = BONNET[sim.vehicles.get(b.id as never)?.kind ?? ''] ?? 1.9; (beamAt[i].value as THREE.Vector4).set(b.x + Math.sin(b.yaw) * l, b.z + Math.cos(b.yaw) * l, Math.sin(b.yaw), Math.cos(b.yaw)); beamOn[i].value = b.on * 1.5; });
  };
  let wet = -1, cover = -1, flash = 0, nextFlash = 3, sinceNear = 9, slow = 0, seen = 0, talkCamera = framing(v);
  v.frame(f => talkCamera(f), 20);
  v.frame(f => {
    const w = climate.now();
    const t = sim.now, s = sunAt(sim.city, t), m = moonAt(sim.city, t), dark = darkness(s.alt), hour = dateOf(t).hours, keys = SKIES[sim.city][s.x > 0 ? 'morning' : 'evening'], [a, b, k] = between(keys, s.alt), veil = smooth(0.45, 1, w.cloud), month = (yearDay(t) / 365) * 12 + 1;
    air.dark.value = dark; air.lamps.value = clamp(Math.max(ramp(0.32, 0.62, dark), smooth(0.85, 1, w.cloud) * w.rain * 0.16)); air.cloud.value = w.cloud; air.rain.value = w.rain; air.haze.value = clamp(w.fog + w.dust * 0.6);
    // Windows: dinner, television, bed, and the early risers
    air.windows.value = Math.max(hump(17, 19.5, 21.8, 24.4, hour), hour < 1 ? 0.35 * (1 - hour) : 0, hump(4.6, 6.6, 8, 9.5, hour) * 0.55, 0.07);
    set(air.top.value as THREE.Color, a.top, b.top, k); set(air.mid.value as THREE.Color, a.mid, b.mid, k); set(air.low.value as THREE.Color, a.low, b.low, k); set(air.shade.value as THREE.Color, a.shade, b.shade, k); set(air.sunColor.value as THREE.Color, a.sun, b.sun, k);
    const top = air.top.value as THREE.Color, mid = air.mid.value as THREE.Color, low = air.low.value as THREE.Color, lum = mid.r * 0.3 + mid.g * 0.55 + mid.b * 0.15; grey.setRGB(lum * 0.9, lum * 0.98, lum * 1.04); top.lerp(grey, veil * 0.82).multiplyScalar(1 - veil * 0.12); mid.lerp(grey, veil * 0.78); low.lerp(grey.multiplyScalar(1.12), veil * 0.72);
    if (w.dust) { B.setRGB(0.62, 0.46, 0.22).multiplyScalar(1 - dark * 0.9); top.lerp(B, w.dust * 0.4); mid.lerp(B, w.dust * 0.6); low.lerp(B, w.dust * 0.7); }
    const power = 0.8 * (a.power + (b.power - a.power) * k) * (1 - veil * 0.9) * (1 - w.fog * 0.65), skyLight = (a.sky + (b.sky - a.sky) * k) * (1 - w.rain * 0.12), moonlit = m.alt > 0 ? (1 - Math.cos(moonPhase(t) * 2 * Math.PI)) / 2 * ramp(0, 12, m.alt) * dark * (1 - veil) : 0; air.sky.value = skyLight * (1 + 0.32 * ramp(4, 16, s.alt)) + moonlit * 0.12; air.night.value = dark * (ko ? 1.45 : 1.05) * (1 - moonlit * 0.3); air.sunUp.value = clamp(power / 3);
    const sh = air.shade.value as THREE.Color, bright = sh.r * 0.25 + sh.g * 0.6 + sh.b * 0.15; (air.ambient.value as THREE.Color).setRGB(sh.r / bright, sh.g / bright, sh.b / bright).lerp(B.setRGB(1, 1, 1), 0.4 - dark * 0.1 + veil * 0.42).multiplyScalar((air.sky.value as number) * 0.78);
    // The brighter of the two throws the shadows, and never from straight above
    const byMoon = s.alt < -1.5, l = byMoon ? m : s, y = Math.min(0.78, Math.max(0.13, l.y)), r = Math.sqrt(1 - y * y) / Math.max(0.001, Math.hypot(l.x, l.z)); if (byMoon) { sun.color.setHex(0xa9bde8); sun.intensity = moonlit * 0.85; } else { sun.color.copy(air.sunColor.value as THREE.Color); sun.intensity = power; }
    const towards = { x: l.x * r, y, z: l.z * r }; sun.target.position.set(f.focus.x, f.focus.y, f.focus.z); sun.position.set(f.focus.x + towards.x * 210, f.focus.y + y * 210, f.focus.z + towards.z * 210); shade.aim(f.focus, towards, f.time, sim.player.place);
    (air.sunDir.value as THREE.Vector3).set(s.x, s.y, s.z); (air.moonDir.value as THREE.Vector3).set(m.x, m.y, m.z); (air.moonSide.value as THREE.Vector3).crossVectors(V3.set(m.x, m.y, m.z), UP).normalize(); air.phase.value = moonPhase(t); dome.position.copy(camera.position);
    // Air: clear days see the hill from the harbour, fog closes the street
    const thin = 1 - clamp(w.fog + w.rain * 0.3 + w.snow * 0.55 + w.dust * 0.35); fog.near = 6 + 110 * thin * thin; fog.far = 60 + 1050 * thin * thin; fog.color.copy(low).lerp(mid, 0.25);
    const ease = 1 - Math.exp(-f.dt * 0.6); wet = wet < 0 ? w.wet : wet + (w.wet - wet) * ease; cover = cover < 0 ? w.cover : cover + (w.cover - cover) * ease; air.wet.value = wet; air.cover.value = cover;
    const gust = w.wind * (0.8 + 0.2 * Math.sin(f.time * 0.7) + 0.12 * Math.sin(f.time * 1.9)); (air.wind.value as THREE.Vector2).set(gust * 1.6, gust * 0.7); const dr = air.drift.value as THREE.Vector2; dr.x += f.dt * (0.0011 + w.wind * 0.004) * (sim.skipping ? 14 : 1); dr.y += f.dt * 0.0005;
    // The year on the trees: plum in March, cherry in April, colour in late October, bare by December
    air.autumn.value = hump(10.1, 10.9, 12.6, 12.9, month); air.bare.value = month > 6 ? ramp(11.2, 12, month) : 1 - ramp(2.8, 4.1, month); air.early.value = hump(2.7, 3.05, 3.8, 4.15, month); air.cherry.value = hump(3.95, 4.15, 4.5, 4.75, month); air.dry.value = Math.max(hump(10.6, 11.8, 14, 15, month), 1 - ramp(2.6, 3.7, month)) * 0.75;
    const roofed = f.focus.y > UNDER || sheltered(field, f.focus.x, f.focus.y + 1, f.focus.z); press.indoors.value += ((roofed ? 1 : 0) - press.indoors.value) * (1 - Math.exp(-f.dt * 3));
    const some = (p: typeof rain, n: number) => { p.amount.value = n; p.mesh.visible = n > 0.01; }; some(rain, w.rain ? 0.25 + w.rain * 0.75 : 0); some(snow, w.snow ? 0.3 + w.snow * 0.7 : 0); const petals = Math.max(air.early.value * 0.3, air.cherry.value), leaves = hump(10.7, 11.2, 11.6, 12, month) * 0.6; some(petal, w.rain > 0.4 ? 0 : Math.max(petals, leaves)); petal.tint.value.setHex(petals > leaves ? (ko ? 0xf7d3d8 : 0xf4e7e2) : ko ? 0xe2a52a : 0xb8752c);
    // Lightning, then the wait, then thunder
    flash = Math.max(0, flash - f.dt * 5) * (Math.random() > 0.25 ? 1 : 0.5); if (w.thunder && !sim.skipping && (nextFlash -= f.dt) < 0) { const far = 0.4 + Math.random() * 3.5; if (sim.settings.motion === 'full') flash = 1.1 - far * 0.2; sound.thunder(far); nextFlash = 5 + Math.random() * 16; } air.flash.value = flash * (0.3 + dark * 0.7) * 0.6;
    // The lamps that can smear in a puddle: near, and in front
    if ((sinceNear += f.dt) > 0.3) { sinceNear = 0; camera.getWorldDirection(V3); const cx = camera.position.x + V3.x * 11, cz = camera.position.z + V3.z * 11, near: { d: number; l: Lamp | null; i: number }[] = []; lamps.forEach((q, i) => { const d = Math.hypot(q.x - cx, q.z - cz); if (d < 48) near.push({ d, l: q, i }); }); shines.forEach((q, i) => { const d = Math.hypot(q.x - cx, q.z - cz); if (d < 34) near.push({ d: d * 1.1, l: null, i }); }); near.sort((p, q) => p.d - q.d); for (let i = 0; i < NEAR; i++) { const n = near[i], P = nearAt[i].value as THREE.Vector4, C = nearColor[i].value as THREE.Color; if (!n) { C.setRGB(0, 0, 0); continue; } const fade = 1 - n.d / 50; if (n.l) { P.set(n.l.x, n.l.ground + n.l.h, n.l.z, 0.2); C.setHex(n.l.color).multiplyScalar(fade * 0.9); } else { const q = shines[n.i]; P.set(q.x, q.y, q.z, Math.min(1.5, q.w * 0.35)); C.setHex(q.color).multiplyScalar(fade * 0.5 * q.power); } } }
    if (dark > 0.2) beams(f);
    sound.listen(f, w, dark, roofed);
    // A slow machine loses the bloom first, then pixels
    if (!fixed && press.level && document.visibilityState === 'visible') { seen += f.dt; if (seen > 9) { slow += (f.dt - slow) * 0.02; if (seen > 14 && slow > 1 / 42) { press.level--; seen = 4; slow = 0; shade.coarser(); v.renderer.setPixelRatio(press.level ? Math.min(devicePixelRatio, 1.25) : 1); } } }
    void PLAYER;
  }, 90);
} };
export default view;
