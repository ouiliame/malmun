import { blowIn, fall, shed, shot, slide } from '../rig';
/** Everything a strip of paper can do, side by side. */
export default shot({ id: 'test-letters', idea: 'the whole of the lettering on one wall', seconds: 4, setting: { month: 4, weekday: 1, hour: 14.6, sky: 'clear', alone: true, before: 0.5 }, play(s) {
  const d = s.door(s.sim.service('house').home), c = d.out(5.2, 2.4), y = d.at.y, yaw = d.at.yaw, at = (x: number, h: number): [number, number, number] => { const p = d.out(1.1, x); return [p.x, y + h, p.z]; }, off = d.out(3, 14); s.me.put(off).hide(); 
  const P = (x: number, h: number, l: ReturnType<typeof s.label>) => s.stick(l, at(x, h), yaw);
  P(1.1, 2.15, s.label({ text: '빵 먹고 싶어?', size: 0.2 }).unfold(0.2).leave(3.2));
  P(3.3, 2.15, s.label({ text: '오늘 뭐 했어?', size: 0.2, pages: true }).page([0.2, 0.7, 1.2]).leave(3.2, 'blow', [1, 0.6, 0.4]));
  P(1.1, 1.65, s.label({ text: '일어나, 우리 강아지', size: 0.17 }).unfold(0).scribble(0.9, 0.9));
  P(3.3, 1.65, s.label({ text: 'I want to go home', size: 0.17, style: 'english' }).hang(0.6).leave(3.1, 'fall'));
  const b = s.label({ text: '빵', size: 0.42 }).show(); b.build(slide({ start: i => [0.3, 0.42, 0.9, 1.4][i], for: 0.36 }), [{ t: 0.66, part: 0 }, { t: 0.78, part: 1 }, { t: 1.26, part: 2 }, { t: 1.76, part: 3 }]); P(0.7, 0.95, b);
  const f = s.label({ text: '싫어!', size: 0.34, style: 'loud' }).show(); f.build(fall({ start: i => 0.4 + i * 0.22 }), f.pieces.map(p => ({ t: 0.82 + p.i * 0.22, part: p.i }))); P(1.9, 0.95, f);
  const w = s.label({ text: '바람', size: 0.34 }).show(); w.build(blowIn({ start: i => 0.3 + i * 0.13 })); P(3.05, 0.95, w);
  const g = s.label({ text: '낙엽', size: 0.34, style: 'mine' }).show(); g.build(shed({ start: i => 1.4 + i * 0.16 })); P(4.2, 0.95, g);
  s.camera(() => ({ eye: [c.x, y + 1.55, c.z], aim: at(2.4, 1.5), mm: 34, f: 2.8 }));
} });
