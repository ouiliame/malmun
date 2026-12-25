import * as THREE from 'three/webgpu';
import { PLAYER, type Person, type Pose } from '../../core';
import { controls } from '../../input';
import type { CitySound } from '../../look/sound';
import { figureOf, type HairId } from '../../people/bodies/figure';
import '../../ui/paper.css';
import { kidView } from '../contract';
import { learn } from './acts';
import { wallOf } from './birthday';
import type { Cake, Dream } from './contract';
import { hero, thing } from './cuts';
import { kinOf, TOPS } from './looks';
import { crowd } from '../look/people';
import './self.css';

const HAIR: Partial<Record<HairId, [string, string]>> = { fringe: ['앞머리', 'a fringe'], buzz: ['짧은 머리', 'short hair'], coils: ['뽀글뽀글 머리', 'curly hair'], bob: ['단발머리', 'a bob'], pigtails: ['양 갈래 머리', 'bunches'], pony: ['묶은 머리', 'a ponytail'], braids: ['땋은 머리', 'plaits'], long: ['긴 머리', 'long hair'] };
type Row = 'hair' | 'face' | 'glasses' | 'top';
/** The same cut has another name on a boy. */
const named = (h: HairId, girl: boolean): [string, string] => (h === 'bob' && !girl ? ['바가지 머리', 'a bowl cut'] : HAIR[h] ?? ['머리', 'hair']);
const ROWS: [Row, string, string][] = [['hair', '머리', 'Hair'], ['face', '얼굴', 'Face'], ['glasses', '안경', 'Glasses'], ['top', '옷', 'Clothes']];
const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
/** The tune everybody knows, in halves of a beat above middle C. */
const TUNE: [number, number][][] = [[[7, 1.5], [7, 0.5], [9, 2], [7, 2], [12, 2], [11, 4], [7, 1.5], [7, 0.5], [9, 2], [7, 2], [14, 2], [12, 4]], [[7, 1.5], [7, 0.5], [19, 2], [16, 2], [12, 2], [11, 2], [9, 4], [17, 1.5], [17, 0.5], [16, 2], [12, 2], [14, 2], [12, 4]]];

export default kidView({ id: 'kid.self', setup(v) {
  learn(); const { sim, ui } = v, me = sim.service('self'), english = () => sim.settings.help === 'full', layer = 'menu', trial = new URLSearchParams(location.search);
  const div = (c: string, html = '') => { const e = document.createElement('div'); e.className = c; e.hidden = true; e.innerHTML = html; ui.append(e); return e; };
  /** Bodies keep the figure they were first given; this one is drawn anew at once. */
  const again = () => { const a = crowd()?.actors.get(PLAYER) as (ReturnType<NonNullable<ReturnType<typeof crowd>>['actors']['get']> & { checked?: number }) | undefined, p = sim.player; if (!a) return; a.fig = figureOf(p, sim.city, sim.now, kinOf(sim, p)); a.dressed = ''; a.checked = -9; };

  // ---------- the mirror ----------
  /** A hand mirror held up to the real child in the real room: everything round the glass is ink, and the lens stands where the mirror would. */
  const glass = div('self-mirror', '<div class="sm-glass"><i></i></div><div class="sm-list"></div>'); let row = 0, looking = false, was: { pose: Pose; doing: Person['doing']; top: string; color?: number; bottom: string; bcolor?: number } | null = null, spot: Pose | null = null, close = 0;
  /** The clothes one is choosing, from the first look on; what was worn before comes back when the mirror is put down. */
  const wear = () => { const w = sim.service('wardrobe'); w.put(PLAYER, 'top', 'hoodie', me.made().top); w.put(PLAYER, 'bottom', 'jeans', 0x4a6584); again(); };
  const list = () => {
    const m = me.made(), el = glass.querySelector('.sm-list')!; const small = (t: string) => (english() ? `<small>${t}</small>` : ''), dots = (n: number, at: number) => Array.from({ length: n }, (_, i) => `<i${i === at ? ' data-on' : ''}></i>`).join(''), inks = (l: number[], at: number) => l.map(c => `<i style="--c:${css(c)}"${c === at ? ' data-on' : ''}></i>`).join('');
    const value: Record<Row, string> = { hair: `<b lang="ko">${named(m.hair, sim.player.sex === 'f')[0]}${small(named(m.hair, sim.player.sex === 'f')[1])}</b>`, face: dots(me.faces, m.face), glasses: `<b lang="ko">${m.glasses ? '썼어' : '안 썼어'}${small(m.glasses ? 'on' : 'off')}</b>`, top: inks(TOPS, m.top) };
    el.innerHTML = `<h2><span class="strip" lang="ko">거울 속에 누구야?</span>${english() ? '<br><span class="strip-en">Who’s that in the mirror?</span>' : ''}</h2>${ROWS.map(([id, ko, en], i) => `<div class="sm-row" data-i="${i}"${i === row ? ' data-on' : ''}><b lang="ko">${ko}${small(en)}</b><button type="button" data-d="-1" tabindex="-1" aria-label="${en}: the one before">◀</button><span>${value[id]}</span><button type="button" data-d="1" tabindex="-1" aria-label="${en}: the next one">▶</button></div>`).join('')}<button class="sm-done" type="button"><kbd class="key" data-c="act">${controls.glyph('act')}</kbd><span lang="ko">나야!</span>${english() ? '<small>That’s me!</small>' : ''}</button>`;
    for (const r of el.querySelectorAll<HTMLElement>('.sm-row')) for (const b of r.querySelectorAll<HTMLElement>('button')) b.onclick = () => { pick(+r.dataset.i! - row); turn(+b.dataset.d!); }; el.querySelector<HTMLElement>('.sm-done')!.onclick = shut;
  };
  const react = (a: string) => crowd()?.gesture(PLAYER, a);
  const pick = (d: number) => { if (!d) return; row = (row + d + ROWS.length) % ROWS.length; wear(); list(); };
  const turn = (d: number) => { const m = me.made(), round = <T,>(l: readonly T[], at: T): T => l[(l.indexOf(at) + d + l.length) % l.length]; const r = ROWS[row][0]; me.make(r === 'hair' ? { hair: round(me.hairs(), m.hair) } : r === 'face' ? { face: (m.face + d + me.faces) % me.faces } : r === 'glasses' ? { glasses: !m.glasses } : { top: round(TOPS, m.top) }); wear(); list(); react(r === 'hair' ? 'headshake' : r === 'top' ? 'kid_hop' : 'nod'); crowd()?.feel(PLAYER, { smile: 1, joy: r === 'face' ? 0 : 0.5, lift: 0.5 }, 1.6); const g = glass.querySelector<HTMLElement>('.sm-glass')!; g.classList.remove('look'); void g.offsetWidth; g.classList.add('look'); controls.rumble(0, 0.2, 30); };
  function gaze(): void {
    if (looking || controls.layer()) return; const p = sim.player, r = sim.service('house').room('mine'), w = sim.service('wardrobe').worn(PLAYER); looking = true; row = 0; close = 0; was = { pose: { ...p.pose }, doing: p.doing, top: w?.top?.piece ?? 'pyjama', bottom: w?.bottom?.piece ?? 'wide', ...(w?.top?.color !== undefined ? { color: w.top.color } : {}), ...(w?.bottom?.color !== undefined ? { bcolor: w.bottom.color } : {}) };
    // Beside the bed when one has just woken, otherwise where one stands.
    if (p.doing.act === 'sleep' && r) { /* On the floor, with the bed and the window behind. */ const b = sim.service('kidhome').home.bedside(), a = Math.atan2(b.x - p.pose.x, b.z - p.pose.z); Object.assign(p.pose, { x: b.x, y: b.y, z: b.z, yaw: a }); } p.doing = { act: 'stand', since: sim.now }; spot = { ...p.pose }; v.keys.hold(layer); glass.hidden = false; wear(); list(); react('wave');
  }
  function shut(): void { if (!looking || !was) return; looking = false; const w = sim.service('wardrobe'), m = me.made(), night = was.top === 'pyjama'; w.put(PLAYER, 'top', was.top as 'pyjama', night ? me.pyjama() : m.top); w.put(PLAYER, 'bottom', was.bottom as 'wide', night ? me.pyjama() : was.bcolor); Object.assign(sim.player.pose, was.pose); sim.player.doing = was.doing; sim.service('days').note('self.mirror'); again(); glass.hidden = true; v.camera.clearViewOffset(); v.keys.release(layer); }
  /** The face in the middle of the glass, wherever the glass is on the screen. */
  const mirror = (dt: number) => {
    if (!spot) return; const g = glass.querySelector<HTMLElement>('.sm-glass')!.getBoundingClientRect(), W = ui.clientWidth, H = ui.clientHeight, a = crowd()?.actors.get(PLAYER), head = a ? a.y + a.solved.joint[4 * 3 + 1] + 0.05 : spot.y + 0.95; close += (1 - close) * (1 - Math.exp(-dt * 3)); const half = Math.tan((v.camera.fov * Math.PI) / 360), far = Math.max(0.55, (0.33 * H) / (g.height * half)) * (1.25 - 0.25 * close), c = v.camera; if (a) a.shown = true;
    c.position.set(spot.x + Math.sin(spot.yaw) * far, head + 0.02, spot.z + Math.cos(spot.yaw) * far); c.lookAt(spot.x, head - 0.03, spot.z); c.setViewOffset(W, H, W / 2 - (g.left + g.width / 2), H / 2 - (g.top + g.height / 2), W, H);
  };
  // The world stands still under a menu, so whoever draws the child has to be told where it stands now.
  v.frame(f => { if (looking && spot) Object.assign(f.focus, { x: spot.x, y: spot.y, z: spot.z }); }, 0); sim.bus.on('kid.mirror', gaze);

  // ---------- the dream ----------
  const night = div('self-dream', '<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true"></svg><div class="sd-say" role="status"></div><button class="sd-go" type="button" aria-label="Go on"><kbd class="key" data-c="act"></kbd></button>'); let at = -1, dream: Dream | null = null, clock = 0, shown = 0;
  const cut = (x: number, y: number, s: number, inner: string, cls = '', style = '') => `<g transform="translate(${x} ${y}) scale(${s})"><g class="${cls}"${style ? ` style="${style}"` : ''}>${inner}</g></g>`;
  function part(i: number): void {
    const d = dream!, p = d.parts[i], svg = night.querySelector('svg')!, half = Math.min(800, 450 * (ui.clientWidth / Math.max(1, ui.clientHeight))), side = Math.min(half * 0.62, 480), up = d.parts[0].line.text.includes('하늘에 갔'); at = i; clock = 0; let g = '';
    if (i === 0) { let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; svg.innerHTML = `<rect width="1600" height="900" fill="#12263f"/>${Array.from({ length: 34 }, () => `<circle class="sd-twinkle" style="animation-delay:${(-rnd() * 3).toFixed(1)}s" cx="${Math.round(rnd() * 1600)}" cy="${Math.round(rnd() * 520)}" r="${(1.6 + rnd() * 3).toFixed(1)}" fill="#ffe9a8"/>`).join('')}<circle class="sd-cut" cx="${800 + side * 0.72}" cy="190" r="98" fill="#fff0c2"/><circle cx="${800 + side * 0.72 - 30}" cy="164" r="15" fill="#f0d998"/><circle cx="${800 + side * 0.72 + 34}" cy="218" r="22" fill="#f0d998"/><path class="sd-cut" d="M-40 690C180 560 330 640 520 600S900 520 1100 610 1440 560 1640 640V940H-40z" fill="${up ? '#2c4a72' : '#1b3a5c'}"/><g class="sd-back"></g><path class="sd-cut sd-wave" d="${wave(up ? 716 : 690, up)}" fill="${up ? '#5f83a6' : '#24587a'}"/><g class="sd-mid"></g><path class="sd-cut sd-wave b" d="${wave(up ? 790 : 760, up)}" fill="${up ? '#9dbccb' : '#2f7690'}"/><g class="sd-front"></g><path class="sd-cut sd-wave" d="${wave(up ? 868 : 836, up)}" fill="${up ? '#e4ece2' : '#7fb6b8'}"/>`; }
    if (p.how === 'ride') g = cut(800, 560, 1, `<g class="sd-rise sd-cut"><g transform="translate(0 40) scale(3.7)">${thing(p.is)}</g><g transform="translate(-6 -128) scale(1.75)">${hero(p.who, p.pet)}</g></g>`, 'sd-bob');
    if (p.how === 'giant') g = cut(800 - side, 640, 1, `<g class="sd-rise sd-cut"><g transform="scale(3)">${thing(p.is)}</g><g transform="translate(150 80) scale(.7)">${hero(p.who, p.pet)}</g></g>`, 'sd-bob', 'animation-delay:-2s');
    if (p.how === 'said') g = cut(800 + side, 660, 1, `<g class="sd-rise sd-cut" transform="scale(2.5)">${hero(p.who)}</g>`, 'sd-bob', 'animation-delay:-3s');
    if (p.how === 'rain') g = Array.from({ length: 13 }, (_, k) => cut(800 - half + ((k * 0.618) % 1) * half * 2, 430, 0.62 + (k % 3) * 0.2, thing(p.is), 'sd-rain', `animation-duration:${4.2 + (k % 4) * 0.8}s;animation-delay:${-(k * 1.37) % 5}s`)).join('');
    svg.querySelector(p.how === 'rain' ? '.sd-back' : p.how === 'ride' ? '.sd-mid' : '.sd-front')!.insertAdjacentHTML('beforeend', g); night.querySelector('.sd-say')!.innerHTML = `<p><span class="strip" lang="ko"></span>${english() ? '<br><span class="strip-en"></span>' : ''}</p>`; night.querySelector('.sd-say .strip')!.textContent = p.line.text; const e = night.querySelector('.sd-say .strip-en'); if (e) e.textContent = p.line.en;
  }
  /** Water, or in the sky a row of clouds. */
  const wave = (y: number, cloud = false) => { let d = `M-120 ${y}`; for (let x = -120; x < 1720; x += 184) d += cloud ? 'a58 52 0 0 1 104 0a44 34 0 0 1 80 0' : 'q46-34 92 0t92 0'; return `${d}V960H-120z`; };
  function sleepOn(d: Dream): void { dream = d; shown = d.day; v.keys.hold(layer); night.hidden = false; void night.offsetWidth; night.classList.add('on'); night.querySelector('.key')!.textContent = controls.glyph('act'); part(0); }
  function wakeUp(): void { if (!dream) return; dream = null; at = -1; night.classList.remove('on'); me.endDream(); v.keys.release(layer); setTimeout(() => { if (!dream) night.hidden = true; }, 900); }
  const on = () => { if (!dream || clock < 0.35) return; if (at + 1 < dream.parts.length) part(at + 1); else wakeUp(); }; night.querySelector<HTMLElement>('.sd-go')!.onclick = on; night.onclick = e => { if (!(e.target as HTMLElement).closest('.sd-go')) on(); };
  controls.on('act', d => { if (d) { if (looking) shut(); else on(); } }, layer); controls.on('back', d => { if (d) { if (looking) shut(); else if (dream) wakeUp(); } }, layer); for (const [c, x, y] of [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]] as const) controls.on(c, d => { if (d && looking) { if (x) turn(x); else pick(y); } }, layer); controls.onDevice(() => { if (looking) list(); });
  controls.on('english', d => { if (!d || (!looking && !dream)) return; sim.settings.help = english() ? 'none' : 'full'; if (looking) list(); else { const i = at, c = clock; night.querySelector('.sd-say')!.innerHTML = `<p><span class="strip" lang="ko">${dream!.parts[i].line.text}</span>${english() ? `<br><span class="strip-en">${dream!.parts[i].line.en}</span>` : ''}</p>`; clock = c; } }, layer);

  // ---------- the dark ----------
  const dark = div('self-dark', '<p></p>'); let lift = 0; sim.bus.on('kid.dark', ({ words }) => { dark.hidden = false; dark.querySelector('p')!.innerHTML = `<span class="strip" lang="ko">${words.text}</span>${english() ? `<br><span class="strip-en">${words.en}</span>` : ''}`; dark.style.transition = 'none'; dark.classList.add('on'); void dark.offsetWidth; dark.style.transition = ''; lift = 2; });

  // ---------- jumping and sitting ----------
  /** X hops when there is nothing else for it to do, B sits down when the hands are empty; on glass there is a button. */
  const hands = sim.service('hands'), spare = () => hands.near().slice(0, 4).flatMap(t => t.verbs.filter(x => x !== 'look')).length < 2; const hop = () => { if (me.jump()) controls.rumble(0, 0.25, 50); };
  controls.on('other', d => { if (d && spare()) hop(); }); v.keys.on('Space', hop); controls.on('back', d => { if (d && !hands.holding()) { if (me.riding()) me.ride(null); else if (!me.held()) me.sit(); } }); const leap = document.createElement('button'); leap.type = 'button'; leap.className = 'self-hop'; leap.lang = 'ko'; leap.textContent = '폴짝'; leap.onclick = hop; ui.append(leap); sim.bus.on('kid.fell', () => controls.rumble(0.7, 0.4, 220));

  // ---------- the cake and the wall ----------
  const look = v.service('look'), group = new THREE.Group(), flames: THREE.Mesh[] = []; group.name = 'people cake'; group.scale.setScalar(1.15); group.visible = false; v.scene.add(group); let made = '', smoke: { m: THREE.Mesh; t: number }[] = []; const FLAME = new THREE.MeshBasicMaterial({ color: 0xffc65c }), WISP = new THREE.MeshBasicMaterial({ color: 0xe8e4da, transparent: true, opacity: 0.55, depthWrite: false });
  const bake = (k: Cake) => {
    group.clear(); flames.length = 0; const C = { strawberry: [0xfbf1e2, 0xcf3d2b], chocolate: [0x6b4029, 0xf2e7cf], sweet_potato: [0xe3a93c, 0x8a4a78] }[k.flavour], M = (c: number) => look.material('food', { color: c }), add = (g: THREE.BufferGeometry, c: number, x: number, y: number, z: number) => { const m = new THREE.Mesh(g, M(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
    add(new THREE.CylinderGeometry(0.15, 0.15, 0.008, 40), 0xf3f0e4, 0, 0.062, 0); add(new THREE.CylinderGeometry(0.03, 0.06, 0.06, 24), 0xf3f0e4, 0, 0.03, 0); add(new THREE.CylinderGeometry(0.115, 0.115, 0.085, 40), C[0], 0, 0.108, 0); add(new THREE.TorusGeometry(0.113, 0.009, 10, 40), k.flavour === 'chocolate' ? 0x4a2c1d : 0xfff8ea, 0, 0.15, 0).rotation.x = Math.PI / 2; add(new THREE.CylinderGeometry(0.1165, 0.1165, 0.014, 40), C[1], 0, 0.1, 0);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; add(k.flavour === 'chocolate' ? new THREE.BoxGeometry(0.02, 0.016, 0.02) : new THREE.SphereGeometry(0.0135, 12, 9), C[1], Math.sin(a) * 0.088, 0.16, Math.cos(a) * 0.088); }
    for (let i = 0; i < k.candles; i++) { const a = (i / k.candles) * 6.283 + 0.3, x = Math.sin(a) * 0.052, z = Math.cos(a) * 0.052; add(new THREE.CylinderGeometry(0.0042, 0.0042, 0.06, 8), [0x4f8fb0, 0xe7b53c, 0xcf4a22][i % 3], x, 0.18, z); const f = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 8), FLAME); f.scale.set(0.8, 1.9, 0.8); f.position.set(x, 0.226, z); group.add(f); flames.push(f); }
  };
  let strip: THREE.Mesh | null = null, drawn = -1; const measure = () => {
    const marks = me.marks(); if (drawn === marks.length || !marks.length) return; const w = wallOf(sim); if (!w) { drawn = marks.length; return; } drawn = marks.length; const c = document.createElement('canvas'), H = 1280, W = 256, g = c.getContext('2d')!, Y = (cm: number) => H - ((cm - 40) / 100) * H; c.width = W; c.height = H; g.fillStyle = '#f2e2bd'; g.fillRect(0, 0, W, H); g.strokeStyle = '#17353a'; g.fillStyle = '#17353a'; g.lineCap = 'round';
    for (let cm = 40; cm < 140; cm += 2) { g.lineWidth = cm % 10 ? 2 : 4; g.beginPath(); g.moveTo(0, Y(cm)); g.lineTo(cm % 10 ? 22 : 44, Y(cm)); g.stroke(); if (cm % 10 === 0) { g.font = '600 22px sans-serif'; g.fillText(String(cm), 50, Y(cm) + 8); } } const ink = ['#7c8483', '#2f7a63', '#cf4a22', '#2f6f9f'], ages = ['', '', '', '', '네 살', '다섯 살', '여섯 살', '일곱 살', '여덟 살']; marks.forEach((m, i) => { g.strokeStyle = g.fillStyle = ink[i % 4]; g.lineWidth = 8; g.beginPath(); g.moveTo(96, Y(m.cm) + 3); g.quadraticCurveTo(170, Y(m.cm) - 5, 246, Y(m.cm) + 2); g.stroke(); g.font = '800 34px "Pretendard", "Noto Sans KR", sans-serif'; g.fillText(ages[m.age] ?? String(m.age), 112, Y(m.cm) - 14); });
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; if (strip) { v.scene.remove(strip); strip.geometry.dispose(); } strip = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1), new THREE.MeshStandardMaterial({ map, roughness: 1 })); strip.position.set(w.x, w.y + 0.9, w.z); strip.rotation.y = w.yaw; strip.receiveShadow = true; strip.name = 'heights'; v.scene.add(strip);
  };
  let ctx: AudioContext | null = null; sim.bus.on('kid.song', ({ line }) => { const s = v.service('sound') as CitySound; if (s.muted?.()) return; try { ctx ??= new AudioContext(); void ctx.resume(); const t0 = ctx.currentTime + 0.05, out = ctx.createGain(); out.gain.value = 0.1 * (s.volume?.() ?? 0.8); out.connect(ctx.destination); let t = t0; for (const [n, d] of TUNE[line ? 1 : 0]) { for (const [k, a] of [[1, 1], [3.01, 0.22], [6.02, 0.06]]) { const o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.value = 523.25 * 2 ** (n / 12) * k; e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a, t + 0.006); e.gain.exponentialRampToValueAtTime(0.0008, t + 1.3 / k ** 0.5); o.connect(e).connect(out); o.start(t); o.stop(t + 1.4); } t += d * 0.235; } } catch { /* Silent, then. */ } });

  /** While the candles burn the lens leans in to the cake, with the family behind it, as a child's eyes do. */
  let lean = 0, sung = false; const eye = new THREE.Vector3(), turnTo = new THREE.Quaternion(), M4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), aim = new THREE.Vector3(); sim.bus.on('kid.song', () => { sung = true; });
  const toCake = (dt: number, k: Cake | null) => {
    const p = sim.player.pose, gap = k ? Math.hypot(k.at.x - p.x, k.at.z - p.z) : 9, on = !!k && k.lit > 0 && sung && gap < 2.4 && gap > 0.2 && !controls.layer(); if (!k) sung = false; lean += ((on ? 1 : 0) - lean) * (1 - Math.exp(-dt * 2.6)); if (lean < 0.004) { lean = 0; return; }
    if (k) { const dx = (p.x - k.at.x) / gap, dz = (p.z - k.at.z) / gap; eye.set(k.at.x + dx * 0.86, k.at.y + 0.52, k.at.z + dz * 0.86); aim.set(k.at.x - dx * 0.25, k.at.y + 0.3, k.at.z - dz * 0.25); M4.lookAt(eye, aim, UP); turnTo.setFromRotationMatrix(M4); } const e = lean * lean * (3 - 2 * lean); v.camera.position.lerp(eye, e); v.camera.quaternion.slerp(turnTo, e);
  };
  // The very first frame is drawn behind the first screen, to mix the colours; the mirror waits for one that is seen.
  let first = true, drawn0 = 0; v.frame(f => {
    if (first && f.dt > 0 && ++drawn0 > 1) { first = false; const d = sim.service('days'); if (!d.known('self.mirror') && d.day() === 1 && d.scene().id === 'wake' && (!trial.has('child') || trial.has('mirror'))) gaze(); }
    if (looking) mirror(f.dt); if (dream) { clock += f.dt; if (clock > (at === dream.parts.length - 1 ? 4.2 : 3.6)) on(); } else if (me.dreaming() && !sim.skipping && !controls.layer()) { const d = me.dream(); if (d && d.day !== shown) sleepOn(d); }
    if (lift > 0 && (lift -= f.dt) <= 0) { dark.classList.remove('on'); setTimeout(() => { if (lift <= 0) dark.hidden = true; }, 500); } measure();
    const k = me.cake(); toCake(f.dt, k); group.visible = !!k; if (k) { const key = `${k.flavour}/${k.candles}`; if (key !== made) { made = key; bake(k); } group.position.set(k.at.x, k.at.y, k.at.z); flames.forEach((m, i) => { const lit = i < k.lit; if (m.visible && !lit) { const w = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), WISP); w.position.copy(m.position); group.add(w); smoke.push({ m: w, t: 0 }); } m.visible = lit; m.scale.y = 1.9 + Math.sin(f.time * 17 + i * 2) * 0.25; m.position.x += (Math.sin(f.time * 9 + i) * 0.0006); }); smoke = smoke.filter(s => { s.t += f.dt; s.m.position.y += f.dt * 0.12; s.m.scale.setScalar(1 + s.t * 2.4); if (s.t < 1.3) return true; group.remove(s.m); return false; }); }
  }, 99);
} });
