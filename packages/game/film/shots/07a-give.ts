import { P, smooth, spring } from '../rig';
import { ask, PALM } from './_ask';
import { beats, HOUSE_SUN, MORNING, MORNINGS } from './_film';
import { sunOn } from './_little';
/** Her mother has the milk. One hand, fingers opening and shutting; the word is tossed up out of it. */
export default ask('07a-give', { text: '줘', seconds: beats(1), setting: { ...MORNING, ticks: 48 }, size: 0.29, x: 0.16, y: 0.5, blinks: [[], [0.3]],
  cast: s => { const R = s.within(s.sim.service('house').home); s.sunAt(() => HOUSE_SUN); const day = sunOn(s, s.sim.service('house').home, [-1.7, 0.6, 1.7], { aside: -0.35, up: 0.75, half: 0.42, tall: 1.5, n: 2, gap: 0.12, sun: 1.7, shade: 0.76 }); void day; { /* The lamp stands near her head. Her hair is the brown of the breakfast table. */ const g = s.who('mother').h.grown!; s.who('mother').ages(() => 34).h.grown = a => ({ ...g(a), hair: 0x2c1a18 }); } return { me: R.put(-2.2, 1.7, Math.PI / 2), other: s.who('mother').put(R.put(-1.16, 1.6, -Math.PI / 2 + 0.55)).does('squat').wears(MORNINGS.mother) }; },
  word: (p, t) => { const q = t - 0.08; if (q < 0) return null; const k = spring(q, 2.1, 0.42); return { y: (1 - k) * -0.36 - 0.1 * (1 - smooth(0, 0.3, q)), size: Math.min(1, 0.25 + q * 6), roll: (1 - k) * -2.4, x: (1 - k) * -0.03 }; },
  play: ({ s, me, other, mine, theirs, P: at, dir }) => {
    mine.R.curl = (i, t) => (i ? 0.1 + 0.62 * Math.max(0, Math.sin((t - 0.02) * 21 - i * 0.35)) * smooth(0.02, 0.1, t) * (1 - smooth(0.28, 0.4, t)) + 0.3 * smooth(0.42, 0.5, t) : 0.12); me.feel({ smile: 0.15, lift: 0.5 }).feel({ smile: 1, joy: 0.6, lift: 0.6 }, 0.36, 9).bend((p, t) => { p[P.spine] += 0.05 + 0.05 * spring(t - 0.05, 3, 0.3); p[P.head] -= 0.08; });
    /* A mother gives at once. */ const milk = s.thing('banana_milk', 1.25), far = at(0.84, 0.32, 0.7), back = at(PALM[0] + 0.045, PALM[1] + 0.03, PALM[2] + 0.085); other.reach('L', () => { const k = spring(s.t - 0.2, 2.1, 0.12); return [0, 1, 2].map(i => far[i] + (back[i] - far[i]) * k) as never; }, -1, 0.2, 99, 0.6); theirs.L.face = () => ({ fingers: dir(-0.7, 0.35, 0.5), palm: dir(-0.3, 0.3, -0.75) }); theirs.L.curl = i => (i ? 0.55 : 0.4); milk.move(() => { const q = theirs.L.palm(0.03); return { p: [q[0], q[1] - 0.05, q[2]], yaw: 0.4 }; });
    s.sound(0.42, 'cup.palm', { at: at(...PALM), gain: 0.4 }); s.sound(0.08, 'letters.toss', { from: () => mine.R.palm(), gain: 0.35, text: '줘' }); other.feel({ smile: 0.35, lift: 0.1 }).feel({ lift: 1, smile: 0.75, joy: 0.25 }, 0.18, 9).bend((p, t) => { p[P.head + 2] += 0.16 * spring(t - 0.18, 1.8, 0.3); p[P.head + 1] += 0.2; }); 
  } });
