import type { Settings, ViewContext } from '../../core';
import { plainGl } from '../../engine/app';
import './menu.css';
/** Pause: how much English, what is heard, which key does what, and the way back to the station. */
export function makeMenu(v: ViewContext): { show(): void } {
  const { sim, ui } = v, ko = sim.plan.lang === 'ko', lang = sim.plan.lang, el = document.createElement('section'); el.className = 'menu'; el.dataset.city = sim.city; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Menu'); ui.append(el);
  const sound = () => v.service('sound') as unknown as { muted(on?: boolean): boolean }, name = sim.plan.brief.name;
  const HELP: [Settings['help'], string, string][] = [['full', 'Always', 'Every line and sign has its English beside it.'], ['hint', 'When I ask', 'Tap a word, or ask for the English of a line.'], ['none', 'Never', 'You are on your own.']];
  const KEYS: [string, string][] = [['WASD', 'walk'], ['Shift', 'run'], ['Drag, Q, R', 'look around'], ['E', 'do what the prompt says'], ['I', 'your bag'], ['M', 'the town map'], ['J', 'what you are about'], ['F', 'the people you know'], ['B', 'phrases you have used'], ['H', 'how your body feels'], ['G', 'make some harmless trouble'], ['Space, H', 'brake and horn, when driving'], ['N', 'sound off and on']];
  const draw = () => {
    const s = sim.settings, pick = <T extends string>(id: string, now: T, l: [T, string, string?][]) => `<div class="pick" role="radiogroup" aria-labelledby="m-${id}">${l.map(([k, t]) => `<button type="button" role="radio" aria-checked="${k === now}" data-set="${id}" data-to="${k}">${t}</button>`).join('')}</div>`;
    el.innerHTML = `<div class="menu-in"><h2 lang="${lang}">${name.text}</h2><button type="button" class="on" data-do="on"><span lang="${lang}">${ko ? '계속하기' : 'Reprendre'}</span><small>Go on</small></button>
      <div class="row"><h3 id="m-help">English help</h3>${pick('help', s.help, HELP)}<p>${HELP.find(x => x[0] === s.help)![2]}</p></div>
      <div class="row"><h3 id="m-sound">Sound</h3>${pick('sound', sound().muted() ? 'off' : 'on', [['on', 'On'], ['off', 'Off']])}</div>
      <div class="row"><h3 id="m-voice">Lines read aloud</h3>${pick('voice', s.voice ? 'on' : 'off', [['on', 'On'], ['off', 'Off']])}</div>
      <div class="row"><h3 id="m-motion">Camera movement</h3>${pick('motion', s.motion, [['full', 'Full'], ['less', 'Less']])}</div>
      ${'gpu' in navigator ? `<div class="row"><h3 id="m-gl">Drawing</h3>${pick('gl', plainGl() ? 'webgl' : 'auto', [['auto', 'WebGPU'], ['webgl', 'WebGL 2']])}<p>If the picture looks wrong, try the other one. The game restarts where you are.</p></div>` : ''}
      <dl>${KEYS.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl>
      <button type="button" class="leave" data-do="leave"><span lang="${lang}">${ko ? '저장하고 나가기' : 'Enregistrer et quitter'}</span><small>Save, and go back to the three towns</small></button></div>`;
  };
  let back: HTMLElement | null = null;
  const hide = () => { if (el.hidden) return; el.hidden = true; v.keys.release('menu'); back?.focus(); }, show = () => { if (v.keys.held()) return; back = document.activeElement as HTMLElement | null; draw(); el.hidden = false; v.keys.hold('menu'); el.querySelector<HTMLElement>('.on')!.focus(); };
  el.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('button'); if (!b) { if (e.target === el) hide(); return; } if (b.dataset.do === 'on') return hide(); if (b.dataset.do === 'leave') { b.setAttribute('aria-busy', 'true'); v.app.leave(); return; }
    const k = b.dataset.set, to = b.dataset.to!; if (k === 'help') sim.settings.help = to as Settings['help']; if (k === 'sound') sound().muted(to === 'off'); if (k === 'voice') sim.settings.voice = to === 'on'; if (k === 'motion') sim.settings.motion = to as Settings['motion']; if (k === 'gl') { plainGl(to === 'webgl'); v.app.restart(); return; } draw(); el.querySelector<HTMLElement>(`[data-set=${k}][data-to=${to}]`)!.focus();
  });
  v.keys.on('Escape', show); v.keys.on('Escape', hide, 'menu'); return { show };
}
