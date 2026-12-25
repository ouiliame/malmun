import { Sim, type CityId } from '../core';
import { startEngine } from '../engine/app';
import { modules } from '../modules';
import { chooseTown, type Choice } from '../places/gazetteer/choose';
import { TOWNS, type Town } from '../places/gazetteer/briefs';
import { controls } from '../input';
import { chooseStart, type Start } from '../ui/start';
import { childViews, views } from '../views';
import { keepLife, lifeOf, noteOf } from './saves';
import './app.css';

const root = document.getElementById('app')!, ask = new URLSearchParams(location.search), ORDER: Town[] = ['yunpo', 'clervanne', 'salvane'];
/** A page that hosts the game can fix the town and say where Leave goes: <html data-town="clervanne" data-home="/malmun">. With data-shared, English is on from the start and there is no microphone. */
const host = document.documentElement.dataset, oneTown = (ask.get('town') ?? host.town ?? null) as Town | null, home = () => location.assign(host.home ?? location.pathname);
/** Lets the browser draw what was just put on the page. */
const breath = () => new Promise<void>(r => requestAnimationFrame(() => setTimeout(r)));
async function pick(): Promise<Choice> {
  // One town and nothing else, as apps/clervanne and apps/port-salvane open it: the life kept there goes on, and &new begins another.
  const only = oneTown; if (only && TOWNS[only]) return { town: only, city: TOWNS[only].city, seed: TOWNS[only].seed('one'), again: !ask.has('new') && !!(await noteOf(only).catch(() => null)), say() {}, lift() {} };
  // For pictures and tests: ?city=yunpo skips the choice, ?at=20.5 sets the hour, ?webgl forces WebGL 2, ?seed=two lays out another city.
  const want = ask.get('city') as CityId | null, seed = ask.get('seed') ?? 'one';
  if (want === 'yunpo' || want === 'clervanne') return { town: seed.startsWith('salvane') ? 'salvane' : want, city: want, seed, again: false, say() {}, lift() {} };
  const back = sessionStorage.getItem('living-cities/back') as Town | null; if (back && TOWNS[back]) { sessionStorage.removeItem('living-cities/back'); return { town: back, city: TOWNS[back].city, seed: TOWNS[back].seed(seed), again: true, say() {}, lift() {} }; }
  const notes = new Map(await Promise.all(ORDER.map(async t => [t, await noteOf(t)] as const))), day = (now: number) => `day ${Math.max(1, Math.floor(now / 86400) - 14)}`;
  return chooseTown(root, seed, t => { const n = notes.get(t); return n ? day(n.now) : null; });
}
/** For pictures and tests: ?child begins at once, &name=, &sex=f. */
async function first(): Promise<Start> {
  if (ask.has('child')) return { kind: 'child', beginning: { how: 'child', name: ask.get('name') ?? '하루', sex: ask.get('sex') === 'f' ? 'f' : 'm' }, again: false, say() {}, lift() {} };
  if (ask.has('city') || oneTown || sessionStorage.getItem('living-cities/back')) return { kind: 'arrive' }; const n = await noteOf('child').catch(() => null); return chooseStart(root, n ? `day ${Math.max(1, Math.floor(n.now / 86400) - 14)}` : null);
}
async function grow(s: Extract<Start, { kind: 'child' }>) {
  document.documentElement.lang = 'ko'; s.say('Yunpo is waking up', 0.15); await breath(); const kept = s.again ? await lifeOf('child') : null, trial = ask.has('child') && !ask.has('keep'), sim = kept ? Sim.load(kept, modules) : new Sim('yunpo', 'one', modules, s.beginning); if (ask.has('at')) sim.now = Math.floor(sim.now / 86400) * 86400 + Number(ask.get('at')) * 3600;
  s.say('Your room, your street', 0.55); await breath(); const keep = async () => !trial && keepLife('child', sim.save(), { now: sim.now, money: 0, saved: Date.now() });
  const engine = await startEngine(sim, root, childViews, { keep, leave: () => void keep().then(home), restart: () => void keep().then(() => location.reload()), say: s.say }); Object.assign(window, { game: { sim, controls, ...engine } }); s.lift(); let last = sim.now;
  sim.bus.on('time.minute', ({ now }) => { if (now - last < 1800 || sim.skipping) return; last = now; void keep(); }); addEventListener('visibilitychange', () => { if (document.hidden) void keep(); });
}
async function main() {
  const s = await first(); if (s.kind === 'child') return grow(s); controls.letters = false;
  // The older screens know keys and clicks; the pad speaks to them in those.
  const PRESS: Record<string, string> = { act: 'KeyE', other: 'KeyI', speak: 'KeyB', back: 'Escape', menu: 'Escape', day: 'KeyJ', look: 'KeyM' }; controls.fallback = (c, layer) => { const g = (window as unknown as { game?: { view: { keys: { press(k: string): void } } } }).game; if (layer) { if (c === 'back' || c === 'menu') g?.view.keys.press('Escape'); return; } if (PRESS[c]) g?.view.keys.press(PRESS[c]); };
  const trial = ask.has('city') && !ask.has('keep'), choice = await pick(); document.documentElement.lang = choice.city === 'yunpo' ? 'ko' : 'fr';
  choice.say('Laying out the streets and waking the people', 0.15); await breath();
  const kept = choice.again ? await lifeOf(choice.town) : null, sim = kept ? Sim.load(kept, modules) : new Sim(choice.city, choice.seed, modules);
  if (ask.has('at')) sim.now = Math.floor(sim.now / 86400) * 86400 + Number(ask.get('at')) * 3600;
  choice.say('Painting the street outside the station', 0.55); await breath();
  const keep = async () => { if (trial) return false; return keepLife(choice.town, sim.save(), { now: sim.now, money: sim.player.money, saved: Date.now() }); };
  const engine = await startEngine(sim, root, views, { keep, leave: () => void keep().then(home), restart: () => void keep().then(ok => { if (ok) sessionStorage.setItem('living-cities/back', choice.town); location.reload(); }), say: choice.say }); Object.assign(window, { game: { sim, ...engine } });
  choice.lift(); let last = sim.now;
  // A life is kept when you wake, when you close the page, and otherwise every few hours, between two conversations.
  sim.bus.on('time.minute', ({ now }) => { if (now - last < 3 * 3600 || sim.skipping || sim.service('talk').current('p:player')) return; last = now; void keep(); }); addEventListener('visibilitychange', () => { if (document.hidden) void keep(); });
}
main().catch(e => { console.error(e); root.innerHTML = `<p class="failed">The city could not be drawn on this device. ${String(e instanceof Error ? e.message : e)}</p>`; });
