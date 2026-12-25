import { curve, drift, lerp, shot, smooth, smoother, span } from '../rig';
/** Eyelids part on a quilt and a dog. Somebody is calling; what she says is only a scrawl. */
export default shot({ id: 'test-waking', idea: 'I am small, I have just woken, and I understand nothing', seconds: 6, setting: { month: 3, weekday: 1, hour: 7.4, sky: 'clear', before: 2 }, play(s) {
  const R = s.within(s.sim.service('house').home), bed = R.find('bed_double'), { me } = s, mum = s.who('mother'); s.sunAt(() => 16.7);
  me.put({ ...R.put(4.953, 2.864, -Math.PI / 2) }).does('sleep', -1e9, bed.id).hide();
  s.dog.put({ ...R.put(4.22, 2.66, 1.35), y: R.floor + 0.56 }, 'lie'); s.dog.gaze(me); s.dog.joy = 1; s.dog.does('sit', 2.95); s.dog.does('tilt', 4.5);
  mum.put(R.put(4.62, 0.35, 0.12)).look(me); mum.feel({ smile: 0.8, joy: 0.3 });
  const l = mum.say('하루야, 일어나!', 'Haru, time to get up!', 1.25, { label: { size: 0.17 }, hold: 3 })!; l.scribble(); s.over(l, mum, { side: -0.62, up: -0.2, lag: 0.3 });
  const eye = R.at(5.5, 1.12, 2.92), pillow = R.at(5.6, 0.86, 3.02), dog = R.at(4.25, 0.86, 2.55), door = R.at(4.72, 1.3, 0.5), rise = (t: number) => smoother(2.4, 5.2, t);
  const open = curve([[0, 0], [0.55, 0.02], [0.95, 0.24], [1.3, 0.05], [1.5, 0], [1.95, 0.02], [2.5, 0.5], [2.8, 0.34], [3.7, 1.25], [6, 1.4]]), focus = curve([[0, 0.35], [2.2, 0.42], [3.3, 1.5], [3.9, 1.3], [6, 1.28]]);
  s.lids(open, { soft: 0.1, glow: 0.75, at: -0.03 }); s.gain = t => 1.1 * lerp(1.9, 1, smooth(0.6, 3.6, t));
  s.camera(t => { const k = rise(t), b = drift(t * 0.35, 4) * 0.012, look = smooth(1.1, 2.6, t) * (1 - smooth(2.9, 3.9, t)); return { eye: [lerp(pillow[0], eye[0], k), lerp(pillow[1], eye[1], k) + b, lerp(pillow[2], eye[2], k)], aim: [lerp(dog[0], door[0], look * 0.55), lerp(dog[1], door[1], look * 0.4), lerp(dog[2], door[2], look * 0.55)], roll: lerp(0.42, 0.02, k), mm: 24, f: 0.75, focus: focus(t), hand: 0.35 }; });
  void span;
} });
