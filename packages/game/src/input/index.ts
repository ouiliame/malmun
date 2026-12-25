/** One set of commands for the pad, the keyboard and the thumb. Nothing else in the game reads a device.
 *  A view says controls.on('act', fn) and asks controls.glyph('act') for what to print beside the word. */
import { makeOf, pressed, readPad, stick, type Make, type Pad } from './pads';
import { keepPrefs, plain, readPrefs, rebind, type Prefs } from './prefs';
export { lens } from './steer';
export { around, toward } from './pads';
export type { Prefs } from './prefs';
export type Command = 'act' | 'other' | 'back' | 'speak' | 'yes' | 'no' | 'this' | 'mum' | 'english' | 'look' | 'day' | 'menu' | 'run' | 'centre' | 'body' | 'whisper' | 'shout' | 'left' | 'right' | 'up' | 'down';
export type Device = 'pad' | 'keys' | 'touch';
interface Sub { cmd: Command; fn: (down: boolean) => void; layer?: string }

/** In a layer (a ring, a menu) the cross moves instead of speaking, and these four never change places. */
const CROSS: Partial<Record<number, Command>> = { 12: 'up', 13: 'down', 14: 'left', 15: 'right' }, STEP: Command[] = ['up', 'down', 'left', 'right'];
const LAYER_KEYS: Record<string, Command> = { Enter: 'act', Space: 'act', Escape: 'back', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down' };
const PRINT: Record<Make, string[]> = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '▲', '▼', '◀', '▶'], other: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '▲', '▼', '◀', '▶'],
  playstation: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', '▲', '▼', '◀', '▶'],
};
/** Milliseconds after which a stick still pushed means walking after all. */
const LEAN = 900;
const keyName = (code: string) => ({ Escape: 'Esc', Enter: '↵', Tab: 'Tab', Space: 'Space', ArrowUp: '▲', ArrowDown: '▼', ArrowLeft: '◀', ArrowRight: '▶' })[code] ?? code.replace(/^(Key|Digit|Numpad)/, '');
const typing = (e: Event) => e.target instanceof HTMLInputElement && !['range', 'checkbox', 'button'].includes(e.target.type) || e.target instanceof HTMLTextAreaElement;

class Controls {
  private subs: Sub[] = []; private layers: string[] = []; private keys = new Set<string>(); private last: Device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'; private changed: ((d: Device) => void)[] = [];
  /** What each button started, so letting go ends the same thing even if a layer opened in between. */ private going = new Map<string, { cmd: Command; to: Sub[] }>(); private was = new Map<number, boolean[]>(); private active = -1; private make: Make = 'xbox'; private held: { cmd: Command; next: number } | null = null; private stickDir: Command | null = null; private rested = true; /** Since when the walking stick has been pushed without having come home from a choice in a layer; null once it has. The thumb that picked a sentence is not a step. */ private leaning: number | null = null;
  private plugged: ((on: boolean, make: Make) => void)[] = []; private catching: ((button: number | string) => void) | null = null;
  /** Sticks as of this frame, -1..1, y up. */ left = { x: 0, y: 0 }; right = { x: 0, y: 0 }; private lt = 0; private rt = 0;
  /** The thumb on the glass, written by src/ui/pad. */ thumb = { x: 0, y: 0, run: 0 };
  /** What to do with a command nobody here asked for: the older screens put a key or a click in its place. */ fallback: (cmd: Command, layer: string | null) => void = () => {};
  /** The childhood reads its keys here; a life from the station keeps its own key table. */ letters = true;
  prefs: Prefs = readPrefs(); private told: (() => void)[] = [];
  constructor() {
    document.documentElement.dataset.device = this.last;
    addEventListener('keydown', e => {
      this.keys.add(e.code); if (e.repeat && !this.layers.length) { if (e.code === 'Tab' && this.letters) e.preventDefault(); return; } if (!/^(Control|Shift|Alt|Meta)/.test(e.code)) this.use('keys');
      if (this.catching && this.letters) { e.preventDefault(); if (!e.repeat) this.caught(e.code); return; }
      if (!this.letters || typing(e) || e.isComposing || e.metaKey || e.altKey) return; const c = this.keyed(e.code); if (!c || (e.repeat && !STEP.includes(c))) return; if (this.fire(c, true, e.repeat ? undefined : `k${e.code}`)) e.preventDefault();
    });
    addEventListener('keyup', e => { this.keys.delete(e.code); this.end(`k${e.code}`); }); addEventListener('blur', () => { this.keys.clear(); for (const k of [...this.going.keys()]) this.end(k); });
    addEventListener('pointerdown', e => this.use(e.pointerType === 'touch' ? 'touch' : 'keys'), true);
    addEventListener('gamepadconnected', e => { this.make = makeOf(e.gamepad.id); for (const f of this.plugged) f(true, this.make); });
    addEventListener('gamepaddisconnected', e => this.gone(e.gamepad.index));
    const loop = () => { this.poll(performance.now()); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }
  private keyed(code: string): Command | undefined { return (this.layers.length && LAYER_KEYS[code]) || this.prefs.keys[code]; }
  private use(d: Device): void { if (d === this.last) return; this.last = d; document.documentElement.dataset.device = d; for (const f of this.changed) f(d); }
  /** The device touched last. Prompts follow it at once. */ get device(): Device { return this.last; }
  onDevice(fn: (d: Device) => void): void { this.changed.push(fn); fn(this.last); }
  /** A controller came or went; hot plugging in the middle of a sentence is fine. */ onPad(fn: (on: boolean, make: Make) => void): void { this.plugged.push(fn); }
  /** What is printed on the button that does this now, on the device in hand. Empty on glass. */
  glyph(c: Command): string {
    if (this.last === 'touch') return ''; if (this.last === 'pad') { const at = STEP.indexOf(c); if (at >= 0) return PRINT[this.make][12 + at]; const b = Object.keys(this.prefs.pad).find(k => this.prefs.pad[+k] === (c === 'run' ? 'shout' : c)); return b === undefined ? '' : PRINT[this.make][+b]; }
    if (c === 'whisper') return 'Ctrl'; if (c === 'shout' || c === 'run') return 'Shift'; const step = Object.keys(LAYER_KEYS).find(k => LAYER_KEYS[k] === c && STEP.includes(c)), k = step ?? Object.keys(this.prefs.keys).find(k => this.prefs.keys[k] === c); return k ? keyName(k) : '';
  }
  name(button: number | string): string { return typeof button === 'number' ? PRINT[this.make][button] ?? '' : keyName(button); }

  // While a layer holds the controls, the child stands still and only that layer hears.
  hold(l: string): void { if (!this.layers.includes(l)) this.layers.push(l); this.held = null; this.rested = false; } release(l: string): void { const had = this.layers.length; this.layers = this.layers.filter(x => x !== l); this.rested = false; if (had && !this.layers.length) { this.leaning = performance.now(); this.left = { x: 0, y: 0 }; } } layer(): string | null { return this.layers.at(-1) ?? null; }
  on(cmd: Command, fn: (down: boolean) => void, layer?: string): () => void { const s = { cmd, fn, layer }; this.subs.push(s); return () => { this.subs = this.subs.filter(x => x !== s); }; }
  /** For buttons on the glass. */ press(cmd: Command): void { this.fire(cmd, true, 'press'); this.end('press'); }
  /** Hands a command heard in a layer on to whoever wants it outside: the English button works everywhere. */ pass(cmd: Command): void { for (const s of this.subs.filter(s => s.cmd === cmd && !s.layer)) { s.fn(true); s.fn(false); } }
  private fire(cmd: Command, down: boolean, by?: string): boolean { const top = this.layer(), l = this.subs.filter(s => s.cmd === cmd && (s.layer ?? null) === top); if (by && down) this.going.set(by, { cmd, to: l }); for (const s of l) s.fn(down); if (!l.length && down) this.fallback(cmd, top); return !!l.length; }
  private end(by: string): void { const g = this.going.get(by); if (!g) return; this.going.delete(by); for (const s of g.to) if (this.subs.includes(s)) s.fn(false); }

  /** 0..1: how far a trigger is pulled, or its key held. */
  pull(cmd: 'whisper' | 'shout' | 'run'): number { const k = (...c: string[]) => (c.some(x => this.keys.has(x)) ? 1 : 0); return cmd === 'whisper' ? Math.max(this.lt, k('ControlLeft', 'ControlRight')) : Math.max(this.rt, k('ShiftLeft', 'ShiftRight')); }
  rumble(strong: number, weak: number, ms: number): void { if (!this.prefs.rumble) return; if (this.last === 'touch') { if (weak + strong > 0.2) navigator.vibrate?.(Math.min(40, ms / 3)); return; } if (this.last !== 'pad') return; const p = navigator.getGamepads()[this.active]; void p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => null); }

  // ---------- settings ----------
  set(p: Partial<Prefs>): void { Object.assign(this.prefs, p); keepPrefs(this.prefs); for (const f of this.told) f(); }
  onPrefs(fn: () => void): void { this.told.push(fn); fn(); }
  reset(): void { this.set({ pad: plain().pad, keys: plain().keys }); }
  /** The next button or key pressed is handed over instead of being obeyed. Null when it was called off. */
  catch(): Promise<number | string | null> { return new Promise(done => { this.catching = done as never; }); }
  catchOff(): void { const f = this.catching; this.catching = null; (f as ((b: null) => void) | null)?.(null); }
  private caught(b: number | string): void { const f = this.catching; this.catching = null; f?.(b); }
  bind(cmd: Command, to: number | string): void { if (typeof to === 'number') this.set({ pad: rebind<number>(this.prefs.pad, to, cmd) }); else this.set({ keys: rebind<string>(this.prefs.keys, to, cmd) as Prefs['keys'] }); }

  // ---------- the pad ----------
  private gone(i: number): void { this.was.delete(i); for (const k of [...this.going.keys()]) if (k.startsWith(`b${i}/`)) this.end(k); if (this.active !== i) return; this.active = -1; this.rest(); const was = this.last === 'pad'; if (was) this.use(matchMedia('(pointer: coarse)').matches ? 'touch' : 'keys'); for (const f of this.plugged) f(false, this.make); }
  private rest(): void { this.left = { x: 0, y: 0 }; this.right = { x: 0, y: 0 }; this.lt = this.rt = 0; this.stickDir = null; this.held = null; }
  private poll(now: number): void {
    const found: { i: number; p: Pad; id: string }[] = []; for (const g of navigator.getGamepads?.() ?? []) { const p = readPad(g); if (g && p) found.push({ i: g.index, p, id: g.id }); }
    if (this.active >= 0 && !found.some(f => f.i === this.active)) this.gone(this.active);
    // Whichever pad was touched last is the one in your hands.
    for (const f of found) { const w = this.was.get(f.i); if (!w) this.was.set(f.i, f.p.b.map(v => v > 0.5)); else if (f.i !== this.active) f.p.b.forEach((v, k) => { if (w[k] && v < 0.32) w[k] = false; }); // A button already down when a pad appears does nothing.
      const busy = f.p.b.some((v, k) => pressed(v, false) && !this.was.get(f.i)?.[k]) || Math.hypot(f.p.lx, f.p.ly) > 0.5 || Math.hypot(f.p.rx, f.p.ry) > 0.5; if (this.active < 0 || (busy && f.i !== this.active && Math.hypot(this.left.x, this.left.y) < 0.1)) { if (this.active >= 0) for (const k of [...this.going.keys()]) if (k.startsWith('b')) this.end(k); this.active = f.i; this.make = makeOf(f.id); } }
    const now1 = found.find(f => f.i === this.active); if (!now1) { if (this.lt || this.rt || this.left.x || this.left.y) this.rest(); return; } const { p, i } = now1, { dead, swap } = this.prefs, a = stick(p.lx, p.ly, dead), b = stick(p.rx, p.ry, dead); [this.left, this.right] = swap ? [b, a] : [a, b];
    if (!this.layers.length && this.leaning !== null) { if (Math.hypot(this.left.x, this.left.y) < 0.2 || now - this.leaning > LEAN) this.leaning = null; else this.left = { x: 0, y: 0 }; }
    const at = (c: Command) => { let v = 0; for (const [k, x] of Object.entries(this.prefs.pad)) if (x === c) v = Math.max(v, p.b[+k] ?? 0); return v < 0.06 ? 0 : v; }; this.lt = at('whisper'); this.rt = at('shout');
    if (Math.hypot(a.x, a.y) > 0.25 || Math.hypot(b.x, b.y) > 0.25) this.use('pad');
    const was = this.was.get(i)!;
    p.b.forEach((v, k) => {
      const on = pressed(v, !!was[k]); if (on === was[k]) return; was[k] = on; const by = `b${i}/${k}`; if (!on) { this.end(by); if (CROSS[k] === this.held?.cmd) this.held = null; return; }
      this.use('pad'); if (this.catching) { this.caught(k); return; } const step = this.layers.length ? CROSS[k] : undefined, c = step ?? this.prefs.pad[k]; if (!c) return; if (step) this.held = { cmd: step, next: now + 380 }; this.fire(c, true, by);
    });
    // In a layer the left stick steps like the cross, and both repeat while held. A stick still pushed from walking has to come home first.
    if (!this.layers.length) { this.stickDir = null; this.held = null; return; } const { x, y } = this.left, far = Math.max(Math.abs(x), Math.abs(y)); if (far < 0.3) { this.rested = true; if (this.stickDir) { this.stickDir = null; this.held = null; } }
    else if (this.rested && far > 0.45) { const d: Command = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'up' : 'down'; if (d !== this.stickDir) { this.stickDir = d; this.held = { cmd: d, next: now + 380 }; this.fire(d, true); } }
    if (this.held && now >= this.held.next) { this.held.next = now + 120; this.fire(this.held.cmd, true); }
  }
}
export type { Controls };
export const controls = new Controls();
