import { controls, lens } from '../../input';
import { RING, thumb } from '../../input/glass';
import { kidView } from '../../kid/contract';
import { makeMenu } from './menu';
import { bodyTalk } from './body';
import { makeReach } from './reach';
import { makeWheel } from './wheel';
import '../paper.css';
import './pad.css';

/** What the player's hands see of their own controls: choosing among things, the menu, the thumb's ring on a phone, and words large enough for the sofa. */
export default kidView({ id: 'pad', setup(v) {
  const { ui } = v, el = document.createElement('div'); el.className = 'kid pads'; el.innerHTML = '<div class="thumb"><i></i></div><button class="pads-menu" type="button" aria-label="Menu"><i></i><i></i><i></i></button><p class="pads-say" role="status" hidden></p>'; ui.append(el);
  const menu = makeMenu(v, el), wheel = makeWheel(v, el, 'body'), reach = makeReach(v, el, () => wheel.open(bodyTalk(v.sim))), ring = el.querySelector<HTMLElement>('.thumb')!, knob = ring.querySelector('i')!, say = el.querySelector<HTMLElement>('.pads-say')!; let gone = 0;
  const tell = (ko: string, en: string) => { say.innerHTML = `<b class="strip" lang="ko">${ko}</b> <span class="strip-en">${en}</span>`; say.hidden = false; gone = performance.now() + 3200; };
  el.querySelector<HTMLElement>('.pads-menu')!.onclick = () => menu.show(); controls.on('centre', d => { if (d) lens.centre = true; });
  // Nobody else may want it: then the view button opens the menu too.
  controls.fallback = (c, layer) => { if (!layer && c === 'day') menu.show(); };
  // The left stick pressed in, or B on the keys: the ring of gestures. Held, it speaks when let go; tapped, it stays.
  controls.on('body', d => { if (d) { if (v.sim.player.doing.act !== 'sleep') wheel.open(bodyTalk(v.sim), true); } else wheel.let(); }); controls.on('body', d => d && wheel.close(), 'body');
  // A pad that dies in the middle of the street stops the day, as a console does.
  let had = controls.device === 'pad'; controls.onDevice(d => { if (d === 'pad') had = true; });
  controls.onPad(on => { if (on) { tell('컨트롤러가 연결됐어요', 'Controller connected'); menu.note(null); had = true; } else if (had) { had = false; menu.show(['컨트롤러가 꺼졌어요', 'The controller has gone. Turn it on again, or carry on with keys or touch.']); } });
  // From the sofa everything is bigger. Zoom keeps every folder's own layout, and its pixels, in step.
  const size = () => { const k = controls.prefs.size * (controls.device === 'pad' ? Math.max(1.08, Math.min(3, innerHeight / 760)) : controls.device === 'keys' ? Math.max(1, Math.min(2.4, innerHeight / 1000)) : 1); ui.style.setProperty('zoom', String(Math.round(k * 100) / 100)); }; controls.onDevice(size); controls.onPrefs(size); addEventListener('resize', size);
  // After whoever places the camera: a pulled trigger narrows the picture on what is ahead.
  v.frame(() => { const z = 1 + 0.45 * lens.near; if (Math.abs(v.camera.zoom - z) > 0.002) { v.camera.zoom = z; v.camera.updateProjectionMatrix(); } }, 32);
  let shown = 0; v.frame(f => {
    lens.near += ((controls.layer() === 'menu' ? 0 : Math.max(controls.pull('whisper'), reach.isOpen() ? 0.3 : 0)) - lens.near) * Math.min(1, f.dt * 14); reach.frame(f.dt); wheel.frame(); if (!say.hidden && performance.now() > gone) say.hidden = true;
    const k = ui.clientWidth / Math.max(1, innerWidth); shown += ((thumb.on ? 1 : 0) - shown) * Math.min(1, f.dt * 16); ring.style.opacity = shown.toFixed(2); if (!thumb.on) { knob.style.transform = ''; return; } ring.toggleAttribute('data-run', thumb.run > 0.3); ring.style.transform = `translate(${thumb.x0 * k}px, ${thumb.y0 * k}px)`; ring.style.setProperty('--r', `${RING * k}px`); knob.style.transform = `translate(${(thumb.x - thumb.x0) * k}px, ${(thumb.y - thumb.y0) * k}px)`;
  }, 97);
} });
