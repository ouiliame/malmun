import { lerp, shot, slide, smooth, smoother } from '../rig';
/** A hand, a word that comes together out of three letters, and bread. */
export default shot({ id: 'test-bread', idea: 'saying it gets it', seconds: 6, setting: { month: 3, weekday: 1, hour: 7.8, sky: 'clear', before: 1.5 }, play(s) {
  const R = s.within(s.sim.service('house').home), T = R.find('low_table'), { me } = s, mum = s.who('mother'), top = T.h; s.sunAt(() => 16.4);
  me.put(R.put(T.x + 0.12, T.z + 0.72, Math.PI)).does('sit').wears({ pieces: ['hoodie', 'jeans', 'socks'], top: 0xe7b53c, bottom: 0x4a6584, shoes: 0xeee9dd });
  mum.put(R.put(T.x - 0.1, T.z - 0.85, 0)).does('sit').look(me); const bread = R.at(T.x - 0.18, top, T.z - 0.12), b = s.thing('bread_ko', 1.1).at(bread, 0.4);
  me.look(bread, -5).look(mum, 1.1).look(() => b.group.position.toArray() as [number, number, number], 2.8).reach('R', () => [bread[0], bread[1] + 0.12, bread[2]], 0.3, 0.6, 1.5, 0.05);
  const l = s.label({ text: '빵', size: 0.15, style: 'mine' }).unfold(1.35).leave(5.4); l.build(slide({ start: i => [1.55, 1.7, 2.0, 2.3][i], for: 0.26 }), [{ t: 1.81, part: 0 }, { t: 1.96, part: 1 }, { t: 2.26, part: 2 }, { t: 2.56, part: 3 }]); s.over(l, me, { up: 0.1 }); me.say('빵', 'Bread!', 1.95, { label: false, seconds: 0.55, to: mum });
  for (const who of [mum, me]) who.feel({ smile: 1, joy: 0.8, lift: 0.5, open: who === mum ? 0.35 : 0 }, 2.75, 2.6);
  // Mother picks it up and holds it out; the child takes it.
  const give = R.at(T.x + 0.0, top + 0.2, T.z + 0.02); mum.reach('R', () => { const k = smoother(3.1, 3.8, s.t); return [0, 1, 2].map(i => lerp(bread[i] + (i === 1 ? 0.09 : 0), give[i], k)) as [number, number, number]; }, 2.7, 0.4, 4.4, 0.7); me.reach('L', () => { const k = smooth(4.4, 5.2, s.t), own = R.at(T.x - 0.12, top + 0.12, T.z + 0.42); return [0, 1, 2].map(i => lerp(give[i], own[i], k)) as [number, number, number]; }, 3.5, 0.6, 9, 0.6);
  b.from(3.1, 0.12, t => { const h = t < 4.25 ? mum.hand('R') : me.hand('L'); return { p: [h[0], h[1] - 0.05, h[2]], yaw: R.yaw(0.3) }; });
  const e = R.at(T.x - 1.75, 0.92, T.z + 1.05), a = R.at(T.x + 0.05, 0.66, T.z + 0.12); s.camera(t => { const k = smooth(0.8, 5, t); return { eye: [lerp(e[0], e[0] + (a[0] - e[0]) * 0.13, k), e[1], lerp(e[2], e[2] + (a[2] - e[2]) * 0.13, k)], aim: [a[0], a[1] + 0.06 * k, a[2]], mm: 38, f: 1.6, focus: me.eyes, hand: 0.3 }; });
} });
