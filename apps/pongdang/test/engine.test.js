// node test/engine.test.js
const assert = require('assert'), P = require('../dist/engine.js');
const ok = (name, f) => { f(); console.log('ok  ' + name); };
const { SMALL, BIG } = P;

ok('water is conserved apart from rain, overflow and what stones displace', () => {
  const s = P.create(1); P.say(s, 'rain', BIG, .5); P.run(s, 12); P.say(s, 'stone', BIG, 3.2); P.run(s, 1); P.say(s, 'stone', SMALL, 4); P.press(s, 2.9, .05); P.run(s, 10);
  assert(s.vol.rain > 1 && s.vol.over > 0); assert(Math.abs(P.waterVolume(s) - (s.vol.start + s.vol.rain - s.vol.over)) < 1e-9);
  assert(Math.abs(s.o.reduce((a, b) => a + b) * P.dx - P.STONE[0] - P.STONE[1]) < 1e-9, 'stones take up exactly their own volume');
});
ok('still water stays still', () => { const s = P.create(1); P.run(s, 5); assert(Math.max(...s.q.map(Math.abs)) < 1e-9); assert(s.boat.x === P.START && s.boat.aground); });

const atBar = P.create(3); let secs = 0; P.say(atBar, 'rain', BIG, .5); while (atBar.boat && atBar.boat.x < 4.7 && secs < 120) { P.run(atBar, 1); secs++; } P.run(atBar, 8);
const from = seed => { const c = P.create(seed); c.h = atBar.h.slice(); c.q = atBar.q.slice(); Object.assign(c.boat, atBar.boat); Object.assign(c.rain, atBar.rain); return c; };
ok(`heavy rain behind it carries the boat to the bar (${secs} s) and no further`, () => { assert(secs < 60); assert(atBar.boat.lit && atBar.boat.x > 4.5 && atBar.boat.x < 5.2); });
ok('thirty pebbles never lift it over', () => { for (const [off, gap] of [[.5, 1.5], [.8, 3], [1.1, 2.2]]) { const c = from(2); for (let n = 0; n < 30; n++) { P.say(c, 'stone', SMALL, c.boat.x - off); P.run(c, gap); assert(c.boat && c.boat.x < 5.2); } } });
ok('two or three boulders do (now and then four), from anywhere between 1.1 and 2 m, flame alive, six seeds each', () => { let sum = 0, runs = 0; for (const d of [1.1, 1.25, 1.4, 1.6, 1.8, 2]) for (let seed = 1; seed < 7; seed++) { const c = from(seed); let n = 0; while (n < 4 && c.boat && c.boat.x < 5.6) { P.say(c, 'stone', BIG, c.boat.x - d); P.run(c, 3); n++; } assert(c.boat && c.boat.x > 5.6 && n >= 2, `${d} m, seed ${seed}: ${n}`); sum += n; runs++; if (seed === 1) { P.run(c, 60); assert(c.lamp, 'the lamp takes the flame'); } } console.log(`    ${(sum / runs).toFixed(1)} on average`); assert(sum / runs < 3); });
ok('heavy rain in the wrong place delays the boat but never strands it', () => { for (const x of [2.5, 3.5, 4.55]) { const s = P.create(3); P.say(s, 'rain', BIG, x); P.run(s, 20); s.rain.on = false; P.run(s, 90); assert(s.boat && s.boat.x > 4.5, `${x}: ${s.boat && s.boat.x}`); } });
ok('a boulder beside the boat drowns the flame; a pebble at the same place does not', () => { for (const [form, dies] of [[BIG, true], [SMALL, false]]) { const c = from(5); P.say(c, 'stone', form, c.boat.x - .62); P.run(c, 2); assert.strictEqual(!c.boat, dies); } });
ok('the flame only ever goes out where a drop touches it', () => {
  let outs = 0; for (let seed = 1; seed < 7; seed++) { const c = P.create(seed); P.say(c, seed % 2 ? 'rain' : 'stone', BIG, seed % 2 ? 1.7 : 2.3); for (let k = 0; k < 4 / P.dt; k++) { P.step(c); for (const e of c.events) if (e.type === 'out') { outs++; assert(e.d < P.FLAME_R * 1.5 + .06); } c.events.length = 0; } }
  assert(outs > 2); const dry = P.create(1); dry.rain.on = true; dry.rain.form = BIG; dry.rain.x = 4; P.run(dry, 6); assert(dry.boat.lit);
});
ok('no pile of boulders can dam the pond', () => { for (const x of [1.8, 2.2, 3.5]) { const c = P.create(4); for (let n = 0; n < 9; n++) { P.say(c, 'stone', BIG, x); P.run(c, 2); } P.run(c, 14); for (let i = 50; i < 125; i++) assert(c.base[i] + c.o[i] < .75, `${x}: ${(c.base[i] + c.o[i]).toFixed(2)} at ${i * P.dx}`); } });
ok('a dark boat stays, another is lit, and five dark ones are kept', () => { const s = P.create(1); for (let k = 0; k < 7; k++) { s.boat.lit = false; P.run(s, 5.2); assert(s.boat && s.boat.lit); } assert.strictEqual(s.dark.length, 5); });
ok('one vowel carries the other, twice returns, 글 never changes', () => {
  assert.strictEqual(P.spell('stone', 0), '퐁당'); assert.strictEqual(P.spell('stone', 1), '풍덩'); assert.strictEqual(P.spell('rain', 0), '조록조록'); assert.strictEqual(P.spell('rain', 1), '주룩주룩');
  assert.strictEqual(P.spell('pot', 1), '부글부글'); assert.strictEqual(P.spell('pot', 0), '보글보글'); assert.strictEqual(P.spell('stone', 1 ^ 1), '퐁당');
});
ok('the pot: big bubbles put the stove out, small ones simmer', () => {
  const s = P.create(1); P.startPot(s); let hiss = 0, done = 0; const go = T => { for (let k = 0; k < T / P.dt; k++) { P.step(s); for (const e of s.events) { hiss += e.type === 'hiss'; done += e.type === 'window'; } s.events.length = 0; } };
  go(40); assert(hiss >= 2 && !done, `hiss ${hiss}`); const h = hiss; s.pot.form = SMALL; go(25); assert(done === 1 && hiss === h, `then ${hiss - h}, done ${done}`);
});
