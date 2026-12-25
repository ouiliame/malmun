// The page: it runs the island, takes what the player does, and shows what is said. What anything means is never shown here.
import * as THREE from "three";
import { HUTS, PLACES, POOLS, TREES, WATERS, dist, land, streamDist, type V2 } from "./sim/island";
import type { Clause, Ref } from "./sim/language";
import { World, type Utterance, type Who } from "./sim/world";
import { Notebook, clean, type Line, type Store } from "./notebook";
import { BookView, h } from "./bookview";
import { Set3D, sandMarks } from "./view/build";
import { Rig, type Talk } from "./view/camera";
import { NOISE, Press, U, hour } from "./view/ink";
import { Snap, type Subject } from "./view/snap";
import { Sound } from "./view/audio";
import { bubble, settle, type Bubble, type Spot } from "./view/speech";
import { makeWater } from "./view/water";

const KEY = "omanke.v1", $ = <T extends HTMLElement>(s: string) => document.querySelector(s) as T;
const SKY = /* glsl */ `
  varying vec3 vD; uniform vec3 uTop,uLow,uSun,uMoon,uPaper,uLight; uniform float uTime,uNight,uRain; ${NOISE}
  void main(){ vec3 d=normalize(vD); float e=max(0.,d.y), az=atan(d.z,d.x); vec2 ring=normalize(d.xz+1e-5);
    float g=smoothstep(.0,.42,e+ (vn(ring*6.+vec2(0.,e*60.))-.5)*.025); vec3 c=mix(uLow,uTop,g); c=mix(c,uTop*.72,smoothstep(.5,1.,e)*.8);
    // sun and moon are plain discs
    float s=dot(d,uSun); vec3 red=mix(vec3(.93,.36,.22),vec3(1.,.86,.55),smoothstep(.15,.6,uSun.y)); c=mix(c,red,step(.9982,s)*(1.-uRain));
    float m=dot(d,uMoon); float md=step(.9972,m); c=mix(c,vec3(.98,.95,.83)-.07*step(.55,vn(d.xz*42.+d.y*30.)),md*uNight*(1.-uRain*.8)); c+=vec3(.09,.10,.09)*step(.993,m)*(1.-md)*uNight;
    vec2 q=vec2(az*34.,e*60.); vec2 qi=floor(q); float r=h21(qi); float st=step(.955,r)*(1.-smoothstep(.05,.13+.06*sin(uTime*2.+r*60.),length(fract(q)-.5))); c=mix(c,uPaper,st*uNight*smoothstep(.06,.25,e)*(1.-uRain));
    // mist cut in long flat bands with round ends
    for(int i=0;i<4;i++){float fi=float(i); float y=.055+fi*.052+.012*sin(az*2.+fi); vec2 x=ring*(2.6-fi*.3)+vec2(fi*9.3+uTime*.004*(1.+fi*.4),fi*4.1); float w=.017*smoothstep(.42,.64,vn(x)+.12*vn(x*5.)); float b=step(abs(e-y),w)*step(.004,w); c=mix(c,mix(uLow,uPaper,.55*(1.-uNight*.8)),b*.8);}
    gl_FragColor=vec4(c,1.); }`;

export function start(store: Store, ready: () => void) {
  const canvas = $<HTMLCanvasElement>("#view"), bubbles = $("#bubbles"), touch = matchMedia("(hover:none)").matches, still = matchMedia("(prefers-reduced-motion:reduce)").matches;
  const book = new Notebook(), sound = new Sound(); let world = new World(Math.floor(Math.random() * 1e6)); book.load(store.get(KEY));

  // ------------------------------------------------------------------ scene
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  gl.debug.checkShaderErrors = location.hash === "#debug"; gl.outputColorSpace = THREE.LinearSRGBColorSpace; gl.toneMapping = THREE.NoToneMapping; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.4, 400), press = new Press(), rig = new Rig(cam, still), snap = new Snap(gl, scene, rig);
  const sun = new THREE.DirectionalLight("#ffffff", Math.PI), size = touch ? 1024 : 2048; sun.castShadow = true; sun.shadow.mapSize.set(size, size); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 120 }); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.13; scene.add(sun, sun.target);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: "varying vec3 vD; void main(){vD=position; gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position.z=gl_Position.w*.99999;}", fragmentShader: SKY })); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
  const set = new Set3D(scene), water = makeWater(scene), marks = sandMarks(scene, touch);
  let ratio = Math.min(devicePixelRatio || 1, touch ? 1.6 : 2), top = ratio, stale = false; // changing size wipes the canvas, so it is only done just before printing
  function resize() { const w = innerWidth, hh = innerHeight; gl.setPixelRatio(1); gl.setSize(Math.round(w * ratio), Math.round(hh * ratio), false); press.size(Math.round(w * ratio), Math.round(hh * ratio), ratio); cam.aspect = w / hh; cam.updateProjectionMatrix(); }
  addEventListener("resize", () => { ratio = top = Math.min(devicePixelRatio || 1, touch ? 1.6 : 2); resize(); }); resize();

  // ------------------------------------------------------------------ controls
  let clock = 0, moved = 0, walking = false, mouse = { x: -1, y: -1 }, hover: Target | undefined; const keys = new Set<string>(), stick = { x: 0, y: 0, id: -1, ox: 0, oy: 0, far: 0 }, orbit = { id: -1, x: 0, y: 0, sx: 0, sy: 0, far: 0 };
  const line = $<HTMLInputElement>("#line"), tray = $("#words"), say = $("#say"), useB = $<HTMLButtonElement>("#use"), endEl = $("#end"), dock = $("#dock"), rub = $("#rub");
  const typing = () => document.activeElement instanceof HTMLInputElement, wake = () => sound.start(), WALK = ["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "shift"];
  window.addEventListener("keydown", (e) => {
    wake(); if (e.key === "Escape") { if (view.open) closeBook(); else closeTray(); return; } if (typing() || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase(), free = document.activeElement === canvas || document.activeElement === document.body;
    if (WALK.includes(k)) { if (!view.open) { keys.add(k); if (k !== "shift") e.preventDefault(); } }
    else if (k === "n") { e.preventDefault(); view.open ? closeBook() : openBook(); }
    else if (view.open) return;
    else if (k === "e" || (k === " " && free)) { e.preventDefault(); use(); }
    else if (k === "enter" && free) { e.preventDefault(); if (!dock.hidden) line.focus(); }
    else if (k === "q" || k === "r") { rig.basis = rig.yaw += k === "q" ? 0.35 : -0.35; rig.touched = clock; }
  });
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase())); addEventListener("blur", () => keys.clear());
  canvas.addEventListener("pointerdown", (e) => {
    wake(); canvas.focus(); if (!line.value) closeTray(); canvas.setPointerCapture(e.pointerId);
    if (e.pointerType !== "mouse" && e.clientX < innerWidth * 0.5 && stick.id < 0) Object.assign(stick, { x: 0, y: 0, id: e.pointerId, ox: e.clientX, oy: e.clientY, far: 0 });
    else Object.assign(orbit, { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, far: 0 });
  });
  canvas.addEventListener("pointermove", (e) => {
    mouse = { x: e.clientX, y: e.clientY };
    if (e.pointerId === stick.id) {
      const dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, m = Math.hypot(dx, dy), k = Math.min(1, m / 46); stick.far = Math.max(stick.far, m);
      if (stick.far > 9) { stick.x = (dx / (m || 1)) * k; stick.y = (dy / (m || 1)) * k; const s = $("#stick"); s.classList.add("on"); s.style.left = stick.ox + "px"; s.style.top = stick.oy + "px"; (s.firstElementChild as HTMLElement).style.transform = `translate(${stick.x * 40}px,${stick.y * 40}px)`; }
    } else if (e.pointerId === orbit.id) {
      const dx = e.clientX - orbit.x, dy = e.clientY - orbit.y; orbit.far = Math.max(orbit.far, Math.hypot(e.clientX - orbit.sx, e.clientY - orbit.sy)); orbit.x = e.clientX; orbit.y = e.clientY;
      if (orbit.far > 6) { rig.basis = rig.yaw -= dx * 0.0052; rig.pitch = Math.max(0.1, Math.min(1.15, rig.pitch + dy * 0.0042)); rig.touched = clock; }
    }
  });
  const up = (e: PointerEvent) => {
    if (e.pointerId === stick.id) { if (stick.far < 9 && e.type === "pointerup") tap(e.clientX, e.clientY); stick.id = -1; stick.x = stick.y = 0; $("#stick").classList.remove("on"); }
    else if (e.pointerId === orbit.id) { if (orbit.far < 7 && e.type === "pointerup") tap(e.clientX, e.clientY); orbit.id = -1; }
  };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); canvas.addEventListener("pointerleave", () => (mouse = { x: -1, y: -1 }));
  canvas.addEventListener("wheel", (e) => { rig.zoom = Math.max(0.55, Math.min(1.7, rig.zoom * Math.exp(e.deltaY * 0.0011))); }, { passive: true });
  const rise = () => { if (world.player.pose === "lie") world.player.pose = "stand"; };
  function use() { wake(); rise(); world.use(); canvas.focus(); }
  useB.onclick = use;

  // ------------------------------------------------------------------ pointing
  interface Target { ref: Ref; p: THREE.Vector3; r: number }
  const V = new THREE.Vector3(), ray = new THREE.Raycaster(); let mark: { p: THREE.Vector3; r: number; until: number } | undefined;
  function targets(): Target[] {
    const o: Target[] = [], add = (ref: Ref, x: number, y: number, z: number, r: number) => o.push({ ref, p: new THREE.Vector3(x, y, z), r });
    for (const a of world.folk) if (!a.hidden) add(a.id, a.x, set.dolls[a.id as "pim"].y + (a.pose === "lie" ? 0.25 : 0.75), a.z, 0.75);
    const b = world.actors.bird; add("bird", b.x, land(b.x, b.z) + 0.6, b.z, 0.65);
    for (const i of world.items) if (!i.gone && i.kind !== "bones") add(i.kind, i.x, land(i.x, i.z) + (i.by ? 0.7 : i.kind === "net" ? 0.8 : 0.2), i.z, i.kind === "net" ? 0.9 : i.kind === "pole" ? 1.2 : 0.5);
    if (!world.boat.away) add("boat", world.boat.x, set.boat.position.y + 0.7, world.boat.z, 2.1);
    add("fire", PLACES.fire.x, land(0, 5) + 0.6, PLACES.fire.z, 1); for (const q of HUTS) add("hut", q.x, land(q.x, q.z) + 1.7, q.z, 2.2); for (const t of TREES) add("tree", t.x, land(t.x, t.z) + 2.6 * t.s, t.z, 1.5 * t.s);
    return o;
  }
  function scr(p: THREE.Vector3) { V.copy(p).project(cam); return { x: (V.x * 0.5 + 0.5) * innerWidth, y: (-V.y * 0.5 + 0.5) * innerHeight, on: V.z < 1 && Math.abs(V.x) < 1.05 && Math.abs(V.y) < 1.05 }; }
  const px = (p: THREE.Vector3, r: number) => (r / (p.distanceTo(cam.position) * Math.tan((cam.fov * Math.PI) / 360))) * innerHeight * 0.5;
  function pick(x: number, y: number): Target | undefined {
    let best: Target | undefined, bs = 1;
    for (const t of targets()) { const s = scr(t.p); if (!s.on) continue; const r = Math.max(touch ? 30 : 20, px(t.p, t.r)), k = Math.hypot(s.x - x, s.y - y) / r + (t.r > 1 ? 0.35 : 0) + t.p.distanceTo(cam.position) * 0.004; if (k < bs) { bs = k; best = t; } }
    if (best) return best;
    ray.setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1), cam); const d = ray.ray.direction, o = ray.ray.origin;
    if (d.angleTo(U.uMoon.value) < 0.09 && U.uNight.value > 0.6) return { ref: "moon", p: o.clone().addScaledVector(d, 200), r: 14 };
    for (let k = 1; k < 90; k += 0.3) {
      const q = o.clone().addScaledVector(d, k), g = land(q.x, q.z);
      if (q.y < g) { const w = POOLS.some((p) => dist(p, q) < p.r * 1.1) ? "noa" : dist(q, WATERS.tiki) < 2 ? "tiki" : streamDist(q.x, q.z) < 1.6 && g > world.sea ? "luru" : ""; return w ? { ref: "w:" + w, p: q, r: 1.3 } : g > 6.5 ? { ref: "hill", p: new THREE.Vector3(PLACES.hill.x, 9.5, PLACES.hill.z), r: 5 } : undefined; }
      if (q.y < world.sea) return { ref: dist(q, { x: 28, z: -23 }) < 7 ? "w:hasha" : world.rising ? "w:oma" : "w:sela", p: q, r: 1.6 };
    }
  }
  function tap(x: number, y: number) { const t = pick(x, y); if (!t) return; rise(); world.point(t.ref, { x: t.p.x, z: t.p.z }); mark = { p: t.p, r: t.r, until: clock + 1.6 }; sound.cue("note"); }

  // ------------------------------------------------------------------ speech
  let bubs: { u: Utterance; b: Bubble; until: number }[] = [], spoken = 0; const pictures: { line: Line; u: Utterance; t: number }[] = [];
  /** A word as the player has cut it, with their own guess under it. Never anything but their own guess. */
  function wordEl(raw: string, onclick: () => void) {
    const el = h("button", "w") as HTMLButtonElement, m = raw.match(/^([^\p{L}]*)(\p{L}+)(.*)$/u), w = m ? m[2] : raw, head = h("b"); let k = 0;
    book.split(w).forEach((p, i) => { if (i) head.append(h("i", "", "·")); head.append(w.slice(k, k + p.length)); k += p.length; }); if (m) head.append(m[3]);
    const g = book.gloss(w); el.append(head, h("small", "", g.some((x) => x.mine) ? g.map((x) => x.mine ?? "–").join(" · ") : "")); el.type = "button"; el.dataset.w = w.toLowerCase(); el.onclick = onclick; return el;
  }
  const fill = (b: Bubble, text: string) => { for (const w of [...b.el.querySelectorAll(".w")]) w.remove(); b.el.append(...text.split(" ").map((w) => wordEl(w, () => openBook(clean(w)[0])))); };
  const BIG: Record<string, number> = { boat: 2.3, hut: 2.5, tree: 2, hill: 5, fire: 0.8, net: 1, pole: 1.4, bird: 0.6 };
  /** What a sentence is about, for its picture: the thing pointed at, or whoever is said to be doing it. */
  function about(u: Utterance): Subject {
    const a = world.actors[u.who], real = (r?: Ref) => (r === "me" ? u.who : r === "you" ? "player" : r?.startsWith("n:") ? "player" : r), c = u.frames.find((f): f is Clause => f.t === "clause"), is = u.frames.find((f) => f.t === "is") as { subj: Ref; pred: Ref } | undefined;
    const ref = is ? real(is.subj === "this" ? is.pred : is.subj) : c ? real(c.mood === "do" ? c.abs ?? c.loc : c.erg?.startsWith("w:") ? c.abs : c.erg ?? c.abs ?? "w:" + c.v) : undefined, held = ref && world.items.find((i) => i.kind === ref && i.by && !i.gone);
    let at: V2 | undefined = held ? world.actors[held.by!] : ref && ref in world.actors ? world.actors[ref as Who] : u.at ?? (ref ? world.locate(ref, a) : undefined); if (at && (dist(at, a) > 24 || (ref! in world.actors && world.actors[ref as Who].hidden))) at = undefined;
    if (ref === "player" && world.stage === 6) return { at: world.player, size: 2.6, up: 1.6 };
    const s: Subject = { who: a, at, size: ref ? BIG[ref] ?? (ref in world.actors ? 0.78 : ref.startsWith("w:") ? 2.1 : 0.55) : 0.6 }; if (held) { s.up = 0.62; s.size = 0.42; } if (at && dist(at, a) > 7) delete s.who; return s;
  }
  function hear(u: Utterance) {
    if (!u.near) return; const a = world.actors[u.who], d = dist(a, world.player); spoken++;
    if (u.who !== "player" && !u.frames.some((f) => f.t === "echo")) { const { line: l, first } = book.hear(u.text, u.who); if (first || !l.img) pictures.push({ line: l, u, t: clock + 0.55 }); $("#open").classList.add("new"); }
    for (const b of bubs) if (b.u.who === u.who || (u.who !== "player" && b.u.who !== "player")) b.until = Math.min(b.until, clock + 0.12);
    const b = bubble("b" + (u.who === "player" ? " me" : "")); fill(b, u.text); bubbles.append(b.el); requestAnimationFrame(() => b.el.classList.add("on")); bubs.push({ u, b, until: clock + u.ttl + 1.2 });
    if (u.at && dist(u.at, a) < 24 && world.stage < 6) { const r = u.at; mark = { p: new THREE.Vector3(r.x, Math.max(land(r.x, r.z), world.sea) + 0.6, r.z), r: dist(r, world.boat) < 1 ? 2.2 : 0.8, until: clock + 2.6 }; }
    set.dolls[u.who as "pim"].talk = Math.min(3, u.text.length * 0.11); sound.say(u.text, u.who, a, world.stage === 6 ? 5 : d); if (!tray.hidden) drawTray(); save();
  }
  const head = (w: Who) => { const d = set.dolls[w as "pim"], a = world.actors[w], p = new THREE.Vector3(d.root.position.x, d.root.position.y + (a.pose === "lie" ? 0.45 : a.pose === "sit" || a.pose === "ride" ? 1.0 : 1.1) * d.root.scale.y, d.root.position.z); if (a.pose === "lie") { p.x -= Math.sin(a.dir) * 0.9; p.z -= Math.cos(a.dir) * 0.9; } return { ...scr(p), r: Math.max(9, px(p, 0.42 * d.root.scale.y)) }; };
  function place(dt: number) {
    bubs = bubs.filter((b) => { if (clock < b.until) return true; b.b.el.remove(); return false; });
    const ring = $("#ring"), m = mark && clock < mark.until ? mark : hover && !touch ? hover : undefined; let hole: Spot | undefined;
    ring.classList.toggle("on", !!m && !view.open); if (m) { const s = scr(m.p), r = Math.max(18, px(m.p, m.r)) * (1 + (still ? 0 : Math.sin(clock * 5) * 0.03)); if (s.on) hole = { x: s.x, y: s.y, r: Math.min(r * 1.1, 150) }; ring.style.width = ring.style.height = r * 2.2 + "px"; ring.style.margin = `${-r * 1.1}px 0 0 ${-r * 1.1}px`; ring.style.transform = `translate(${s.x}px,${s.y}px)`; if (!s.on) ring.classList.remove("on"); }
    if (!bubs.length) return;
    const faces = [...world.folk.filter((a) => !a.hidden).map((a) => a.id), "player" as Who].map((id) => ({ id, ...head(id) })).filter((f) => f.on), room = { w: innerWidth - (view.open && innerWidth > 700 ? view.width : 0), top: 12, bottom: dock.hidden || !dock.classList.contains("on") ? innerHeight - 12 : dock.offsetTop - 8 }, taken: { x: number; y: number; w: number; h: number }[] = [];
    for (const { u, b } of bubs) taken.push(settle(b, faces.find((f) => f.id === u.who) ?? { ...head(u.who), on: false }, [...faces.filter((f) => f.id !== u.who), ...(hole ? [hole] : [])], taken, room, still ? 1 : 1 - Math.exp(-dt * 13)));
  }
  function speak(t: string) { t = t.trim(); line.value = ""; rub.hidden = true; if (t) { rise(); world.speak(t); drawTray(); } }
  // sending gives the keys back to walking; Enter starts the next sentence
  say.addEventListener("submit", (e) => { e.preventDefault(); wake(); speak(line.value); closeTray(); line.blur(); canvas.focus(); });
  line.addEventListener("focus", () => { keys.clear(); openTray(); }); line.addEventListener("input", () => (rub.hidden = !line.value));
  let letters = false; const kb = $("#keys"); kb.hidden = !touch;
  kb.onclick = () => { letters = true; line.inputMode = "text"; line.blur(); line.focus(); }; line.addEventListener("blur", () => (letters = false));
  rub.onclick = () => { line.value = line.value.trimEnd().replace(/\S+$/, ""); rub.hidden = !line.value; };
  function openTray() { drawTray(); tray.hidden = false; } function closeTray() { tray.hidden = true; if (document.activeElement === line) canvas.focus(); }
  function drawTray() {
    const ps = book.pieces().slice(0, 90); tray.replaceChildren(); if (!ps.length) tray.append(h("p", "", "Words you hear will be here."));
    for (const p of ps) {
      const end = p.piece[0] === ".", w = end ? p.piece.slice(1) : p.piece, el = h("button", "w" + (end ? " end" : "")) as HTMLButtonElement; el.type = "button"; el.append(h("b", "", (end ? "·" : "") + w), h("small", "", book.d.gloss[p.piece] ?? "")); el.onpointerdown = (e) => e.preventDefault();
      el.onclick = () => { wake(); line.value = end ? line.value.trimEnd() + w + " " : (line.value && !line.value.endsWith(" ") ? line.value + " " : line.value) + w + " "; rub.hidden = false; sound.cue("note"); }; tray.append(el);
    }
  }

  // ------------------------------------------------------------------ notebook and saving
  const view = new BookView(book, wordEl, () => save());
  function openBook(word?: string) { wake(); closeTray(); keys.clear(); $("#open").classList.remove("new"); view.show(word); sound.hush(true); }
  function closeBook() { view.hide(); for (const b of bubs) fill(b.b, b.u.text); save(); canvas.focus(); sound.hush(document.hidden); }
  $("#open").onclick = () => openBook(); $("#close").onclick = closeBook;
  let saveAt = 0; function save() { saveAt = clock + 0.8; }
  function reallySave() { book.d.name = world.name; book.d.stage = Math.min(4, world.stage); book.d.tod = world.stage < 5 ? world.tod : 0.3; book.d.mute = sound.muted; if (!store.set(KEY, JSON.stringify(book.d))) for (const l of book.d.lines.slice(0, 60)) if (!l.mine) delete l.img; }
  $("#sound").onclick = () => { wake(); sound.mute(!sound.muted); $("#sound").setAttribute("aria-pressed", String(!sound.muted)); save(); };
  sound.muted = !!book.d.mute; $("#sound").setAttribute("aria-pressed", String(!sound.muted));
  function resume() { // pick up where the last visit stopped
    const s = book.d.stage, b = world.boat; world.name = book.d.name; if (s < 1) { world.player.pose = "lie"; return; }
    Object.assign(world.player, { x: 0.5, z: 23, dir: 0 }); world.forgetCues(); if (book.d.tod) world.tod = book.d.tod;
    if (s >= 2) { b.rope = true; world.item("rope")!.gone = true; } if (s >= 3) b.sealed = true; if (s >= 4) { b.mast = true; world.item("pole")!.gone = true; } world.toStage(s);
  }
  resume();
  function restart(fresh: boolean) {
    endEl.classList.remove("on"); endEl.hidden = true; ended = false; bubs.forEach((b) => b.b.el.remove()); bubs = []; pictures.length = 0; for (const g of set.items.values()) scene.remove(g); set.items.clear(); world = new World(Math.floor(Math.random() * 1e6)); moved = 0; spoken = fresh ? 0 : 1;
    if (fresh) book.clear(); else { book.d.stage = 4; book.d.tod = 0.3; } resume(); sound.hush(false); dock.hidden = false; rig.reset(); rig.yaw = 0.12; save(); api.world = world;
  }
  let ended = false;
  /** The first sentence heard and the last, side by side, with room for what they mean now. */
  function finish() {
    if (ended) return; ended = true; closeTray(); endEl.replaceChildren(); const find = (t: string, who: string) => book.d.lines.find((l) => l.text === t) ?? book.hear(t, who).line;
    for (const l of [find("Si omanke velusumi.", "pim"), find("Si selanke veluna.", "hesh")]) endEl.append(view.card(l, openBook));
    const go = h("div", "go"), a = h("button", "key", "Stay on the island"), b = h("button", "key", "Start over"); a.onclick = () => restart(false); b.onclick = () => restart(true); go.append(a, b); endEl.append(go); endEl.hidden = false; requestAnimationFrame(() => requestAnimationFrame(() => endEl.classList.add("on")));
  }

  // ------------------------------------------------------------------ frame
  let prev = performance.now(), slow = 0.016, judge = 4, before = 0, frames = 0; const LABEL: Record<string, string> = { pick: "Pick up", put: "Put down", fill: "Fill bowl", sit: "Sit", stand: "Stand up" };
  function heavens() {
    const a = (world.tod - 0.25) * Math.PI * 2; U.uSun.value.set(Math.cos(a) * 0.86, Math.sin(a) * 0.9 + 0.02, 0.42).normalize();
    if (world.stage >= 5) { const c = -1.2 - world.dark * 0.5; U.uMoon.value.set(Math.cos(c), 0.42, Math.sin(c)).normalize(); } else { const b = (world.tod + 0.25) * Math.PI * 2; U.uMoon.value.set(Math.cos(b) * 0.8, Math.max(0.14, Math.sin(b) * 0.75), -0.55).normalize(); }
  }
  function step(dt: number) {
    const p = world.player; let x = stick.x, y = stick.y;
    if (keys.has("a") || keys.has("arrowleft")) x -= 1; if (keys.has("d") || keys.has("arrowright")) x += 1; if (keys.has("w") || keys.has("arrowup")) y -= 1; if (keys.has("s") || keys.has("arrowdown")) y += 1;
    const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; } walking = m > 0.1 && world.stage < 6;
    if (p.pose === "lie") { if (walking || world.t > 5.4) rise(); }
    else if (world.fade < 0.6) { const c = Math.cos(rig.basis), s = Math.sin(rig.basis); world.movePlayer(x * c + y * s, -x * s + y * c, dt, keys.has("shift")); if (walking) { moved += dt; if (clock - rig.touched > 1.2 && !still && Math.abs(rig.basis - rig.yaw) < 0.5) { rig.yaw -= x * dt * 0.75; rig.basis -= x * dt * 0.75; } } }
    else world.movePlayer(0, 0, dt);
    const was = world.stage; world.update(dt); if (world.stage === 6 && was < 6) { closeTray(); dock.hidden = true; }
    for (const s of world.signals) if (s.k === "say") hear(s.u); else { sound.cue(s.k); if (s.k === "missed") rig.yaw = 0.12; if (s.k === "lamp") rig.turnTo(p, world.boat); } world.signals.length = 0;
  }
  const paper = new THREE.Color("#f3e8cf"), dark = new THREE.Color("#0d1533"), away = new THREE.Vector3();
  function frame(now: number) {
    requestAnimationFrame(frame); const raw = Math.max(0, now - prev) / 1000; prev = now; if (document.hidden) return; if (stale) { stale = false; resize(); } const dt = Math.min(0.5, raw); clock += dt; // a slow machine sees fewer pictures of the same hour
    const on = !view.open && !ended; if (on) for (let left = dt; left > 1e-4; left -= 0.025) step(Math.min(0.025, left));
    const t = still ? world.t * 0.5 : world.t, live = on ? dt : 0; U.uTime.value = world.t; U.uSea.value = world.sea; U.uTide.value = world.rising ? 1 : -1; hour(world.tod, world.rain); heavens();
    set.update(world, live, t, cam.position); const said = [...bubs].reverse().find((b) => b.u.who !== "player" && b.until > clock + 0.3), talk: Talk | undefined = said && { id: said.u.id, who: world.actors[said.u.who], at: said.u.at };
    rig.update(world, dt, { talk, walking, clock, py: set.dolls.player.root.position.y, book: view.open && innerWidth > 700 ? view.width : 0, card: ended || world.after > 8 ? 1 : 0 }); water.update(t, world.sea, rig.look, world.rain);
    const l = U.uSun.value.y > 0.06 ? U.uSun.value : U.uMoon.value; sun.position.copy(rig.look).addScaledVector(V.copy(l).setY(Math.max(0.42, l.y)).normalize(), 60); sun.target.position.copy(rig.look); sky.position.copy(cam.position);
    away.copy(sun.position).sub(rig.look).transformDirection(cam.matrixWorldInverse); press.u.uAway.value.set(-away.x, -away.y); if (press.u.uAway.value.lengthSq() > 1e-4) press.u.uAway.value.normalize();
    const mm = marks.material as THREE.MeshBasicMaterial; mm.opacity = Math.max(0, Math.min(1, 1.6 - moved * 0.1)); marks.visible = mm.opacity > 0 && world.stage < 2;
    press.u.uBlank.value.copy(paper).lerp(dark, U.uNight.value); press.u.uFade.value = Math.min(1, Math.max(world.fade, world.t < 0.7 && book.d.stage < 1 ? 1 - world.t / 0.7 : 0));
    const q = pictures[0]; if (q && clock > q.t && world.fade < 0.05) { pictures.shift(); q.line.img = snap.take(about(q.u), world.sea, () => hour(world.tod, world.rain)); save(); } // before the main print, so that it is never seen
    press.print(gl, scene, cam); if (++frames === 2) ready(); place(dt);
    hover = mouse.x >= 0 && !touch && orbit.id < 0 && !view.open && world.stage < 6 ? pick(mouse.x, mouse.y) : undefined; canvas.classList.toggle("hit", !!hover);
    const u = on ? world.usable() : undefined; useB.hidden = !u; if (u && useB.dataset.k !== u) { useB.dataset.k = u; useB.firstElementChild!.textContent = LABEL[u]; } say.classList.toggle("ask", world.wantsName); if (touch) line.inputMode = letters || world.wantsName ? "text" : "none";
    dock.classList.toggle("on", !view.open && !ended && (spoken > 0 || moved > 0.2 || world.stage > 0)); $("#name").classList.toggle("on", (world.stage === 0 && world.t > 0.4 && world.t < 8) || (world.after > 2.5 && !ended)); sound.update(world, live, cam);
    if (world.done && !view.open) finish(); if (saveAt && clock > saveAt) { saveAt = 0; reallySave(); }
    // If frames are late, print smaller. If that did not help, the printing was not what was slow, so go back.
    if (raw < 0.2) {
      slow = slow * 0.96 + raw * 0.04; judge -= raw;
      if (judge < 0) {
        if (before && slow > before * 0.88) { ratio = top; before = 0; judge = 25; stale = true; }
        else if (slow > 0.0205 && ratio > top * 0.55) { before = slow; ratio *= 0.8; judge = 2.5; stale = true; }
        else { before = 0; judge = 6; if (slow < 0.0172 && ratio < top) { ratio = Math.min(top, ratio * 1.12); judge = 10; stale = true; } }
      }
    }
  }
  document.addEventListener("visibilitychange", () => { sound.hush(document.hidden || view.open); if (document.hidden) reallySave(); keys.clear(); });
  const api = { world, book, sound, rig, view: { spot: (ref: string) => scr(targets().filter((t) => t.ref === ref)[0].p), get yaw() { return rig.yaw; }, set yaw(v: number) { rig.yaw = rig.basis = v; rig.touched = clock; }, set pitch(v: number) { rig.pitch = v; }, set zoom(v: number) { rig.zoom = v; }, get ratio() { return ratio; }, get slow() { return slow; }, info: gl.info } };
  (window as unknown as { omanke: unknown }).omanke = api;
  canvas.focus({ preventScroll: true }); requestAnimationFrame(frame);
}
