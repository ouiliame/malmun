/* Every sound is made from the size the water model reports. A splash rings because it traps
   a bubble of air, and a bubble of radius a (metres) rings at about 3.26 / a hertz. */
(function () {
  'use strict';
  let ac = null, out = null, noise = null, muted = false, last = 0, bed = null;
  const start = () => {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : .8;
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; out.connect(comp); comp.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); let s = 1;
      for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823 - 1; }
      // A little of the night's own echo off the bank.
      const dl = ac.createDelay(1), fb = ac.createGain(), lp = ac.createBiquadFilter(), wet = ac.createGain();
      dl.delayTime.value = .19; fb.gain.value = .34; lp.type = 'lowpass'; lp.frequency.value = 1500; wet.gain.value = .22;
      out.connect(dl); dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(comp);
    }
    if (ac.state !== 'running') ac.resume();
  };
  const ring = (a, when, gain, tail, pan) => {                     // one bubble, radius a
    const f = 3.26 / a, t = ac.currentTime + when, o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null;
    o.frequency.setValueAtTime(f * .92, t); o.frequency.exponentialRampToValueAtTime(f * 1.22, t + tail);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .004); g.gain.exponentialRampToValueAtTime(1e-4, t + tail);
    o.connect(g); if (p) { p.pan.value = pan || 0; g.connect(p); p.connect(out); } else g.connect(out);
    o.start(t); o.stop(t + tail + .02);
  };
  const hush = (when, gain, tail, freq, q) => {
    const t = ac.currentTime + when, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    n.buffer = noise; n.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q || .6;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .008); g.gain.exponentialRampToValueAtTime(1e-4, t + tail);
    n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random() * .5); n.stop(t + tail + .02);
  };
  const live = () => ac && ac.state === 'running' && !muted;
  window.Sound = {
    start,
    mute(m) { muted = m; if (out) out.gain.setTargetAtTime(m ? 0 : .8, ac.currentTime, .02); },
    get hz() { return last; },
    stone(e, pan) {
      const a = e.r * .062; last = 3.26 / a;                       // the trapped bubble grows with the stone
      if (!live()) return;
      const big = Math.min(1, e.r / .3);
      if (e.dry) return hush(0, .3, .09, 260);
      hush(0, .1 + .3 * big, .06 + .5 * big, 2400 - 1700 * big);
      ring(a, .035 + .07 * big, .5, .16 + .5 * big, pan);          // 퐁
      ring(a * .74, .17 + .2 * big, .34, .12 + .34 * big, pan);    // 당: the cavity closes and a smaller bubble follows
      if (big > .5) hush(.3, .12, .7, 1500);
    },
    plip(e, pan) {
      if (!live()) return; const t = ac.currentTime; if (t - (bed || 0) < .012) return; bed = t;
      if (!e.wet) return hush(0, .03, .03, 1800);
      const a = e.r * (e.rain ? .16 : .1) * (.8 + .5 * Math.random());
      ring(a, Math.random() * .02, .035 + 2.2 * e.r, .03 + e.r * 3, pan);
      if (e.r > .01) hush(0, .035, .05, 1100);
    },
    bub(e, pan) { if (live()) ring(e.r * .055, 0, .05 + e.r * .8, .05 + e.r * .5, pan); },
    out() { if (live()) hush(0, .12, .5, 4200, 1.2); },
    hiss() { if (live()) hush(0, .3, 1.6, 3600, .8); },
    light() { if (live()) hush(0, .1, .35, 700, .7); },
  };
})();
