/* The letters, drawn as heavy even strokes with round dots. Units are one syllable box.
   Each syllable returns strokes, rings and one dot; p runs from 0 (light vowel) to 1 (dark). */
(function () {
  'use strict';
  const mix = (a, b, p) => a + (b - a) * p;
  const box = (x0, y0, x1, y1) => ({ X: k => x0 + (x1 - x0) * k, Y: k => y0 + (y1 - y0) * k });
  const LET = {
    'ㅍ': (b, S) => { S.push([b.X(0), b.Y(0), b.X(1), b.Y(0)], [b.X(.28), b.Y(0), b.X(.28), b.Y(1)], [b.X(.72), b.Y(0), b.X(.72), b.Y(1)], [b.X(0), b.Y(1), b.X(1), b.Y(1)]); },
    'ㄷ': (b, S) => { S.push([b.X(1), b.Y(0), b.X(0), b.Y(0), b.X(0), b.Y(1), b.X(1), b.Y(1)]); },
    'ㅈ': (b, S) => { S.push([b.X(.02), b.Y(0), b.X(.98), b.Y(0)], [b.X(.5), b.Y(0), b.X(.04), b.Y(1)], [b.X(.5), b.Y(0), b.X(.96), b.Y(1)]); },
    'ㄹ': (b, S) => { S.push([b.X(0), b.Y(0), b.X(1), b.Y(0), b.X(1), b.Y(.5), b.X(0), b.Y(.5), b.X(0), b.Y(1), b.X(1), b.Y(1)]); },
    'ㄱ': (b, S) => { S.push([b.X(0), b.Y(0), b.X(1), b.Y(0), b.X(1), b.Y(1)]); },
    'ㅂ': (b, S) => { S.push([b.X(0), b.Y(0), b.X(0), b.Y(1), b.X(1), b.Y(1), b.X(1), b.Y(0)], [b.X(0), b.Y(.5), b.X(1), b.Y(.5)]); },
  };
  /* y = 0 is the line of the vowel in 퐁 and the surface of the water for both halves of 퐁당. */
  function syllable(l, v, t, p) {
    const S = [], rings = []; let bar = null, dot = null;
    if (v === 'o' && t === 'ㅇ') {
      const d = .1 * p;
      LET[l](box(-.36, -.72 + d, .36, -.375 + d), S);
      bar = { x0: -.5, x1: .5, y: 0 }; dot = { x: 0, y: mix(-.18, .18, p), ax: 'y', s: [-.18, .18], line: 0 };
      rings.push([0, mix(.33, .47, p), .175]);
    } else if (v === 'a') {
      LET[l](box(-.42, -.66, mix(.06, -.06, p), -.2), S);
      const x = mix(.24, .4, p); S.push([x, -.76, x, -.08]);
      dot = { x: mix(.43, .19, p), y: -.43, ax: 'x', s: [.43, .19], line: x };
      rings.push([-.04, mix(.33, .47, p), .175]);
    } else if (v === 'eu') {
      LET[l](box(-.3, -.46, .3, -.17), S); bar = { x0: -.48, x1: .48, y: -.01 }; LET[t](box(-.3, .17, .3, .46), S);
    } else if (t) {
      LET[l](box(-.31, -.5, .31, -.2 - .02 * (1 - p)), S);
      const y = mix(.07, -.05, p); bar = { x0: -.48, x1: .48, y }; dot = { x: 0, y: mix(-.07, .1, p), ax: 'y', s: [-.07, .1], line: y };
      LET[t](box(-.28, mix(.23, .27, p), .28, .5), S);
    } else {
      LET[l](box(-.36, -.42, .36, mix(-.06, -.12, p)), S);
      const y = mix(.27, .1, p); bar = { x0: -.48, x1: .48, y }; dot = { x: 0, y: mix(.1, .28, p), ax: 'y', s: [.1, .28], line: y };
    }
    return { S, rings, bar, dot, r: t === 'ㅇ' ? .084 : .072 };
  }
  window.Glyphs = { syllable };
})();
