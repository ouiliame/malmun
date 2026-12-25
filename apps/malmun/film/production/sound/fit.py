#!/usr/bin/env python3
"""sound/fit: puts all sound on the current edit. Reads film/edit.json and out/shots/*/{sounds,marks}.json, writes out/sound/.
   ./fit                 stems, mix, and the mix laid under out/cut/animatic.mp4
   ./fit --video FILE    lays it under another cut
   ./fit --stems-only    no video"""
import argparse, json, re, subprocess, sys, numpy as np, soundfile as sf, pyloudnorm
from scipy.ndimage import uniform_filter1d
from film import *; import foley as F, voices as V, score as M; from shape import murk
ap = argparse.ArgumentParser(); ap.add_argument('--video', default=str(ROOT/'out/cut/animatic.mp4')); ap.add_argument('--stems-only', action='store_true'); arg = ap.parse_args(); OUT = ROOT/'out/sound'; OUT.mkdir(parents=True, exist_ok=True)
f = Film(); A = f.at
def syllables(k, ch): return [y[1] if y[1] < 60 else 0 for x in f.log.get(k, []) if x['id'] == 'voice' and ch in str(x.get('text')) for y in (x.get('more') or {}).get('syllables', [])] or None
f.syllables = syllables
ROOM = {'01': 'wall', '02': 'hall', '03': 'room', '04': 'room', '05': 'room', '06a': 'room', '06b': 'room', '06c': 'quilt', '06d': 'street', '07a': 'room', '07b': 'classroom', '07c': 'classroom', '08': 'classroom', '09': 'hall', '10': 'street', '11': 'street', '12a': 'street', '12b': 'street', '12c': 'room', '12d': 'stone', '12e': 'street', '12f': 'big', '12g': 'street', '13': 'room', '14': 'room', '15': 'room', '16': 'room'}
def rm(k): return ROOM.get(k.split('-')[0], 'room')

# ---------- the three silences: everything is cut in one frame, and nothing is laid into them ----------
SIL = []
def silence(k, start, end):
    if f.has(k): a, z = A(k, start), min(A(k, end), f.end); f.cut(a); f.quiet.append((a, z)); SIL.append((a, z, k))
hit = f.ev('08-no', 'letters.land', default=.45)
silence('03-point', f.ev('03-point', 'silence', 'everything stops', default=1.8), f.ev('03-point', 'breath*', default=max(0, f.len.get('03-point', 4.2)-.62)))
silence('08-no', f.ev('08-no', 'silence', default=hit+.35), f.ev('08-no', 'block.falls', default=hit+1.15))
w_ = f.ev('14-seat', 'voice', who='small', default=2.7); silence('14-seat', f.ev('14-seat', 'silence', 'everything stops', default=.6), min(f.ev('14-seat', 'breath*', default=2.32), w_-.36))
if f.has('16-title'): f.cut(f.end-.004)

# ---------- what was said ----------
def say(k, sec, who, text, x=None, gain=0.0, u=1.0, bus=None, wet_=None, pan_=None, far=None, clear=None, start=0.0):
    x = V.line(who, text) if x is None else x
    if x is None: f.notes.append(f'{k}: no voice yet for {who}: {text}'); return
    p, d = f.where(k, sec+.1, who); p = p if pan_ is None else pan_
    if np.ndim(u) or u < 1: x = V.level(murk(x, u), 20*np.log10(np.sqrt(np.mean(x[np.abs(x) > .01]**2))+1e-9)-2 if np.ndim(u) == 0 else -21)
    if start: x = fade(x[n(start):], .01, .02)
    isclear = (np.ndim(u) or u >= 1) if clear is None else clear; bus = bus or ('voices' if isclear else 'murmur'); t = A(k, sec); f.put(bus, t, x, gain, p, rm(k), wet_ if wet_ is not None else {'street': .10, 'classroom': .22, 'hall': .22, 'stone': .3, 'big': .25, 'quilt': .1}.get(rm(k), .16), far=far, label=f'{who}: {text}'+('' if isclear else ' (not understood)'))
    if isclear: f.clear.append((t, t+len(x)/SR, f'{who}: {text}'))
def breads(w): return [(0, .185), (w[8][1]-.02, w[8][1]+.5)]
def pause(k, who):
    """How long after 빵 먹고 싶어? the shot wants 자, 여기 빵, if it says so."""
    a, b = f.ev(k, 'voice', who=who, text='싶어'), f.ev(k, 'voice', who=who, text='자,'); return max(.86, b-a) if a is not None and b is not None and b > a+.05 else 1.205
f.when = {'05-answer': V.when(pause('05-answer', 'mother')), '15-words': V.when()}
def arrival(N):
    """Shot 05. 빵 is hers already; the rest is a tune until she gets to where the words meet, and then every consonant is there."""
    k = '05-answer'; v = f.ev(k, 'voice', who='mother', default=.1); a = min(f.ev(k, 'paper.slap', 'letters.meet', 'understands', default=1.82)-v, f.when[k][6][1]+.14); t = np.arange(N)/SR; return np.maximum(V.known(N, breads(f.when[k]), .05), np.interp(t, [a-.62, a-.30, a-.06], [.05, .32, 1]))
TALK = {}
if f.has('11-walk'):
    q = [x for x in f.log['11-walk'] if x['id'] == 'voice' and x.get('text')]
    for a, b in zip(q, q[1:]):
        if a.get('who') == 'me' or b.get('who') != 'me': continue
        L = len(V.line(a['who'], a['text']))/SR; over = a['t']+L*.93+.02-b['t']
        if over > 0: early = min(over, .13); TALK[a['t']] = early; late = min(over-early, .07); TALK[-b['t']] = late; f.notes.append(f"11-walk: {a['who']} needs {L*.93:.2f} s to ask and gets {b['t']-a['t']:.2f}: asked {early:.2f} s early, answered {late:.2f} s late") if over > .02 else None
for k in f.start:
    said = [dict(x) for x in f.log[k] if x['id'] == 'voice' and x.get('text')]
    if k == '03-point': said += [dict(t=t, who=w, text=x) for t, w, x in ((-.6, 'grandmother', '국 뜨거우니까 천천히 먹어'), (-.1, 'mother', '오늘 유치원 갈 거지?')) if not any(V.plain(q['text']) in V.plain(x) for q in said if q.get('who') == w)]
    if k == '14-seat': said += [dict(t=t, who=w, text=x) for t, w, x in ((-.8, 'mother', '천천히 먹어'), (-.42, 'sibling', '김치 안 먹어?')) if not any(V.plain(q['text']) in V.plain(x) for q in said if q.get('who') == w)]
    if k == '12g-bakery' and not said: said = [dict(t=.62, who='me', text='Bonjour !')]
    if k == '10-town': said += [dict(t=t, who=w, text=x, aside=1) for t, w, x in ((1.0, 'shop1', ''), (2.0, 'shop2', ''))]
    for x in said:
        t, who, text = x['t'], x.get('who'), x['text']; q = V.plain(text)
        if k == '11-walk': t = max(0, t-TALK.get(t, 0)) if who != 'me' else t+TALK.get(-t, 0)
        if t-f.inn[k] > f.len[k]: continue
        if x.get('aside'): y = V.level(V.load('l-shop.0' if who == 'shop1' else 'p-shop.0'), -27); say(k, t, who, 'street call', y, 0, np.linspace(.15, 1, len(y)) if who == 'shop1' else 1.0, 'town', .3, .75 if who == 'shop1' else -.7, 30, clear=False); continue
        if k == '01-waking': say(k, t, who, text, gain=-3, u=.05, wet_=.9, far=70); continue
        if k == '03-point': say(k, max(t, 0), who, text, gain=-5.5, u=.09, start=max(0, -t)); continue
        if k == '14-seat' and who in ('mother', 'sibling', 'father', 'grandmother'): say(k, max(t, 0), who, text, gain=-4, u=.12, start=max(0, -t)); continue
        if k in f.when and q == '자여기빵' and who in ('mother', 'me'): continue                # it is the second half of one breath
        if k == '05-answer' and who == 'mother': text = '빵 먹고 싶어? 자, 여기 빵.'; y = V.level(V.mother(pause(k, 'mother')), -19); say(k, t, who, text, y, 0, arrival(len(y))); continue
        if k == '15-words' and who == 'me': y = V.level(V.daughter(), -20); say(k, t, who, text, y); continue   # we are the one who speaks now: her mother's words, and every one of them is heard
        if k == '04-bread' and 'ㅂ' in q:
            late = sum(1 for z in said if 'ㅂ' in V.plain(z['text']) and z['t'] < t); at_ = [t] if len(q) == 1 else syllables(k, 'ㅂ') or [t, t+.45]
            for j, a in enumerate(at_): f.put('voices', A(k, a), V.level(V.stops()[min(1, j+late)], -24), 0, f.where(k, a, 'me')[0], 'room', .15, label='me: ㅂ…')
            continue
        if k == '04-bread' and who == 'grandmother' and t < 3: say(k, t, who, text, gain=-3, u=.2); continue      # she hears how pleased her grandmother is, and not what she says
        if q.startswith('아빠가맨날'):
            y, at = V.grown(); y = V.level(y, -17.5); f.ring = A(k, t)+at; p = f.where(k, t, who)[0]; m = np.interp(np.arange(len(y))/SR, [0, at-.3, at], [p, p*.8, 0]); f.put('voices', A(k, t), y, 0, m, 'street', .10, label=f'me: {text}'); f.clear.append((A(k, t), A(k, t)+len(y)/SR, f'me: {text}')); continue
        if k == '11-walk' and q == '오늘은같이가빵사러': t = max(t, f.ev(k, 'voice', who='me', text='몰래')+len(V.line('me', '아빠 몰래 따라오지 말고'))/SR+.10); f.ring = A(k, t)+V.dad(1)[1]
        if k == '11-walk' and who == 'me' and q == '빵': text = '빵!'
        say(k, t, who, text, V.throat(V.line(who, text), 1, 0, .93) if k == '11-walk' and who != 'me' else None, gain=6.5 if k == '04-bread' and q == '빵' else {'06c-hush': -3}.get(k, 0))

# ---------- what was touched. The shots' own words for it on the left; anything unknown is made from the sort of word it is ----------
def shoe(k, sec, x):
    on_ = (x.get('more') or {}).get('on')
    if k == '11-walk' and on_ in ('snow', 'leaves'): return on_
    if k == '11-walk' and on_: return 'heel' if x.get('who') == 'father' or ((x.get('more') or {}).get('age') or 5) > 22 else 'street'
    if 'bare' in x['id'] or 'feet' in x['id'] or (k[:2] in ('02', '14', '15')): return 'bare'
    if k == '11-walk': return 'snow' if 11.6*B < sec < 16.6*B else 'heel' if sec >= 16.6*B or x.get('who') == 'father' else 'street'
    return 'heel' if k[:2] == '12' or x.get('who') == 'father' else 'street'
def make(k, x):
    i, t = x['id'], x['t']; age = (x.get('more') or {}).get('age') or (5 if x.get('who') in (None, 'me') and k[:2] != '12' else 38); r = int(t*1000)+7; s = lambda y, g=0, bus='foley', w=.3: (y, g, bus, w)
    if i.startswith(('room.', 'lids', 'light')) or i in ('silence', 'everything stops', 'voice', 'understands', 'quilt.room', 'rain', 'wave', 'ship', 'giggle.held', 'words.close', 'laugh.silent', 'bowl.note', 'the note', 'black', 'turn.start', 'train.arrives', 'lamp.hum') or i.startswith('breath'): return None
    if i.startswith('step') or i == 'feet.land':
        kind = shoe(k, t, x); own = x.get('who') in (None, 'me', 'child'); g = (-4 if k[:2] in ('02', '10') else -5) if own else (-15 if x.get('who') == 'father' else -21); g += {'snow': 4}.get(kind, 0)-(5 if k == '10-town' else 0)
        if k == '10-town': g += np.interp(t, [0, 1.4, 2.6, 3.0], [1, 1, -14, -60])
        return s(F.step(kind, age, 'run' in i or k[:2] == '02', r, 1.15 if i == 'feet.land' else .85), g, 'foley', .22 if kind == 'bare' else .12) if g > -45 else None
    if i == 'claws': return s(F.claws(.06, 22, r), -17, w=.25)
    if i == 'cushion': return s(np.concatenate([F.thump(82, .2, .09)*.9+F.cloth(.2, 3)*.9, np.zeros(10)]), -9)
    if i == 'dog.sits': return s(F.thump(96, .2, .08)+np.pad(F.cloth(.12, 4)*.5, (0, n(.2)-n(.12))), -8)
    if 'roll' in i: return s(F.roll(x.get('seconds') or .96, [(0, 0), (.3, .62), (.6, 1.05), (.85, 1.27), (1, 1.36)]), -11)
    if i.startswith('ring'): return s(F.card(.14, r), -15)
    if i == 'cup.palm': return s(F.thump(190, .12, .03)*.5, -18, w=.2)
    if i == 'wheel.open': return s(F.flick(r, .9)*.7, -20, w=.2)
    if i == 'wheel.tick': return s(F.tap(r, 1250), -25, w=.15)
    if i == 'wheel.say': return s(np.pad(F.tap(3, 900), (0, n(.2)-n(.09)))+F.thump(150, .2, .05)*.5, -14, w=.15)
    if i == 'bowls.jump': return s(sum(np.pad(F.coin(q, .3, j)*.6, (n(a), n(.4)-n(a)-n(.3))) for j, (a, q) in enumerate(((0, 3100), (.03, 2600), (.055, 3600)))), -25)
    if i == 'clap':
        L_ = max(.1, min(x.get('seconds') or .2, f.len[k]-(t-f.inn[k]))); gap = .19 if x.get('who') == 'grandmother' else .155; y = np.zeros(n(L_+.1))
        for j in range(int(L_/gap)): c = bp(noise(.05, j+r), 700, 3800)*env(.05, .001, .009); y[n(j*gap):n(j*gap)+len(c)] += c
        return s(y, -13 if gap == .19 else -17)
    if i == 'years': L_ = (x.get('seconds') or .75)*1.35; return s(F.whoosh(L_, 300, 2200, r, .6), -19, w=0)
    if i == 'newspaper.fold': return s(flying(), -10, w=.1)      # 11: he lets go of it, and it comes past the lens
    if i == 'card.flops': y = F.card(.35, r)*.35; q = F.slap(r)*.8; y[:len(q)] += q; return s(y, -17)
    if i == 'sign.known': return s(F.coin(1975.5, .5)*.5, -22)      # the only sign that needs no strip answers with the note of its word
    if i == 'newspaper.rustle': return s(F.flick(r, .9)*.6, -21)
    if i.startswith('stone'): return s(F.tap(r, 1500 if 'kick' in i else 1900), -19 if 'kick' in i else -24)
    if i == 'stroke.land': return s(F.card(.10, r), -25+20*np.log10(max(.1, x.get('gain') or .4)/.4))
    if i == 'coat.lean': return s(F.cloth(.25, r), -22)
    if i in ('laugh', 'giggle'):
        L_ = x.get('seconds') or .7; w_o = x.get('who'); y = V.line('sibling', 'giggle') if i == 'giggle' else V.throat(V.line('father', 'laugh'), 1.1, 4.5) if w_o == 'jiho' else V.throat(V.line('father', 'laugh'), .97, -1) if w_o == 'neighbour' else V.line('father', 'laugh'); return s(fade(y[:n(L_)], .01, .12), -7 if i == 'laugh' else -3, w=.12)
    if i.startswith('pan'): return s(lp(F.pan_lid(r), 500), -20, w=.9)
    if i == 'chew': a = [.30, .70, .88, 1.85][r % 4]; y = F.fx('chew.1', a, a+.24); return s(fade(y/np.abs(y).max()*.35, .02, .06), -15, w=.1)
    if i == 'swallow': return s(lp(F.bubble(240, .12, -.3), 700)*.5, -19, w=.1)
    if i in ('bite', 'bun.leave'): return s(crust(), -14 if i == 'bite' else -21)
    if i == 'bowl.set': return s(np.pad(F.card(.16, r)*.5, (0, n(.5)-n(.4)))+F.coin(2350, .5)*.35, -15)
    if i == 'glass.set': return s(np.pad(F.tap(r, 640)*.8, (0, n(.5)-n(.09)))+F.coin(2790, .5)*.30, -13)
    if i == 'glass.lift': return s(F.coin(3300, .25)*.25, -26)
    if i == 'letters.stand': return s(F.whoosh(.16, 260, 1100, r, .7), -21, w=.15)
    if i == 'bun.lift': return s(F.cloth(.3, 3), -14)
    if i == 'bun.touch': return s(crust(), -17)
    if i == 'hands.mouth': return s(lp(F.cloth(.14, 6), 1800), -14, w=.1)
    if i == 'letters.wet': return s(np.pad(F.tap(3, 380)*.5, (0, n(.4)-n(.09)))+F.drop(987.8, 2), -9)
    if i == 'button.press': return s(np.pad(F.tap(r, 820), (0, n(.2)-n(.09)))+F.thump(140, .2, .05)*.6, -14, w=.15)
    if i == 'whoosh.up': return s(F.whoosh(x.get('seconds') or .2, 500, 3600, r, .8), -18, w=.1)
    if i == 'slide.ice': L_ = x.get('seconds') or .5; return s(bp(noise(L_, r), 1800, 6500)*np.interp(np.linspace(0, 1, n(L_)), [0, .12, .6, 1], [0, 1, .5, 0])**1.4*.35, -20, w=.1)
    if 'bell' in i: return s(F.shopbell() if 'shop' in i else F.jingle(.4, (0, .06, .13), r), -20 if 'shop' not in i else -13)
    if i == 'paper.unfold':
        g = -23+20*np.log10(max(.05, x.get('gain') or .5)*2); return s(F.flick(r, .4), g if k != '10-town' else g-np.interp(t, [0, 2, 3, 5], [0, 2, 7, 10]), w=.2)
    if i == 'paper.knock': return s(F.tap(r, 640), -31, w=.2)
    if i == 'paper.peg': return s(F.tap(r, 900)*.7+np.pad(F.flick(r, .2), (0, 9999))[:n(.09)]*.4, -29, w=.12)
    if 'slap' in i: return s(F.slap(r), -13)
    if i.startswith('letters.land') or i.startswith('letters.meet'):
        big = 1.0 if k == '08-no' and t < hit+.05 else .2 if '!' in str(x.get('text')) else .45; return s(F.card(big, r), -5 if big == 1.0 else -14 if big == .2 else -9)
    if i == 'letters.tap': return s(F.card(.14, r), -18)
    if 'carton' in i: return s(F.card(.2, r)+np.pad(F.tap(r, 300), (0, n(.4)-n(.09))), -12)
    if 'splash' in i: return s(F.splash(r), -14)
    if 'milk' in i or 'drip' in i: y = np.zeros(n(.9)); [y.__setitem__(slice(n(a), n(a)+n(.09)), F.bubble(q, .09, .5)*.6) for a, q in ((0, 700), (.09, 940), (.2, 620), (.34, 1100))]; return s(y, -15)
    if i == 'blocks.hop': y = np.zeros(n(.6)); [y.__setitem__(slice(n(a), n(a)+n(.09)), y[n(a):n(a)+n(.09)]+F.tap(j, 500+90*j)*c) for j, (a, c) in enumerate(((0, .7), (.04, .5), (.09, .8), (.15, .3), (.21, .4)))]; return s(y, -14)
    if 'flag' in i or 'cloth' in i: return s(F.cloth(.4, r), -14)
    if 'block' in i: y = np.zeros(n(.5)); y[:n(.09)] += F.tap(4, 520); y[n(.13):n(.22)] += F.tap(5, 610)*.45; y[n(.21):n(.30)] += F.tap(6, 580)*.2; return s(y, -13, w=.5)
    if 'car.' in i: return s(F.tap(9, 1150)*.8, -16, w=.4)
    if i == 'hand.wood': return s(F.thump(120, .14, .05)*.6+F.cloth(.14, 2), -13)
    if i == 'coin.edge': return s(F.coin(2020, .3), -20)
    if i == 'coin.spin': return s(F.coinspin(x.get('seconds') or .5), -16, w=.4)
    if i == 'coin.flat': return s(np.pad(F.tap(3, 480)*.8, (0, n(1.6)-n(.09)))+F.coin(1975.5, 1.6, 1)*.75, -12, w=.4)
    if 'coin' in i: return s(F.coin(1975.5, .16)*.35+F.thump(210, .16, .03)*.5, -14)
    if 'hinge' in i or 'swing' in i: return s(F.hinge(), -17)
    if 'latch' in i or 'door' in i: return s(F.latch(), -9)
    if 'roll' in i: return s(F.roll(x.get('seconds') or .96, [(0, 0), (.3, .62), (.6, 1.05), (.85, 1.27), (1, 1.36)]), -12)
    for word, y, g in (('.land', lambda: F.card(.35, r), -11), ('knuckle', lambda: F.knuckle(seed=r), -10), ('letters', lambda: F.flick(r, .7), -24), ('hand', lambda: F.cloth(.12, r), -19), ('paper', lambda: F.flick(r), -20), ('knock', lambda: F.tap(r), -15), ('tap', lambda: F.tap(r), -16), ('click', lambda: F.tap(r, 1100), -17), ('fall', lambda: F.card(.25, r), -14), ('drop', lambda: F.drop(seed=r), -15), ('clap', lambda: F.fx('claps.0', .02, .5), -16), ('glass', lambda: F.coin(2960, .5), -22), ('gull', lambda: F.gull(r), -24), ('crust', lambda: crust(), -17)):
        if word in i: return s(y(), g)
    f.notes.append(f'{k}: {i} at {t:.2f} has no sound of its own'); return None
def folding(): y = np.zeros(n(.9)); [y.__setitem__(slice(n(a), n(a)+len(q)), q) for a, q in ((0, F.flick(61, 1)[:n(.16)]), (.2, F.flick(62, 1)[:n(.16)]), (.42, F.flick(63, 1)[:n(.16)]), (.62, F.slap(5)[:n(.15)]*.5))]; return y
def flying():
    """A newspaper that is let go: it opens with a clap, beats three times close by, and is gone."""
    y = np.zeros(n(.75)); g = F.whoosh(.55, 220, 2400, 77, .45)*1.1; y[:len(g)] += g[:n(.75)]
    for a, k, c in ((.03, 71, 1.0), (.13, 72, .8), (.21, 73, .9), (.31, 74, .45)): q = F.flick(k, 1)[:n(.16)]; y[n(a):n(a)+len(q)] += q*c
    return y
def crust(): return F.grains(.16, 330, 700, 5200, 6, .004, [(0, 1), (.4, .5), (1, 0)])*.35
for k in f.start:
    seen = 0
    for x in f.log[k]:
        if x['id'] == 'voice' or not -.02 <= x['t']-f.inn[k] < f.len[k]: continue
        q = make(k, x)
        if not q: continue
        y, g, bus, w = q; who = x.get('who'); p, d = f.where(k, x['t'], who, x.get('at'), x.get('text')); g -= np.clip(20*np.log10(max(d, 1.0)/3.5), 0, 22)*(.55 if x['id'].startswith(('paper', 'step')) else .2)
        if x['id'].startswith('claws'): p = .12
        f.put(bus, A(k, x['t']), y, g, p, rm(k), w, far=d if d > 9 else None, label=x['id'] if not x['id'].startswith(('paper.', 'step')) else None)
def on(k, d, *ids): return f.ev(k, *ids, default=d)
def cue(k, sec, y, g, p=0.0, bus='foley', w=.3, unless=(), room_=None, **o):
    """A sound the shot has not asked for by name yet. When the shot logs one of `unless`, the shot is believed instead."""
    if f.has(k) and f.ev(k, *unless) is None and -.05 <= sec-f.inn[k] < f.len[k]: f.put(bus, A(k, sec), y, g, p, room_ or (rm(k) if w else None), w, label=o.pop('label', None), **o)
def bed(k, y, g, a=0.0, z=None, fi=.02, fo=.02, bus='town', k2=None, **o):
    """A place that is heard for as long as it is seen."""
    if not f.has(k): return
    t0, t1 = A(k, f.inn[k]+a), (f.out(k2 or k) if z is None else A(k, f.inn[k]+z)); y = np.asarray(y(t1-t0) if callable(y) else stretch_to(y, t1-t0)); c = 5*np.sqrt((y**2).mean())+1e-9; y = c*np.tanh(y/c)   # no single spoon or drop jumps out of a place
    f.put(bus, t0, fade(stretch_to(y, t1-t0), fi, fo), g, 0.0, label=f'place: {k}', **o)
air = lambda seed, hi=700: (lambda s: np.stack([lp(noise(s, seed+c), hi, 1)*.05 for c in (0, 1)], 1))

# 01. Heard through a wall, and through sleep.
bed('01-waking', air(1, 220), -16, fi=.8, fo=.01); cue('01-waking', .15, lp(F.fx('breath.0', 0, .55), 1400), -9, .05, w=.1); cue('01-waking', .5, lp(F.pan_lid(3), 520), -20, .5, w=.9, unless=('pan*',)); cue('01-waking', 1.55, lp(F.pan_lid(5), 480)*.8, -22, .5, w=.9, unless=('pan*',)); cue('01-waking', 1.35, lp(F.cloth(.6, 5), 1800), -8, -.2, w=.15, unless=('cloth*',))
sitd = f.ev('01-waking', 'dog.sits', default=1.95); cue('01-waking', sitd, F.jingle(.4, (0, .05, .13)), -19, -.1, w=.15, unless=('dog.bell',), room_='room'); cue('01-waking', 2.65, F.jingle(.3, (0, .09), 9), -21, .05, w=.15, unless=('dog.bell',), room_='room'); cue('01-waking', 3.25, F.cloth(.35, 8), -9, 0, w=.15, unless=('dog.jump*',), room_='room'); cue('01-waking', 3.38, F.jingle(.2, (0, .04, .07, .12), 4), -17, .05, w=.15, unless=('dog.jump*', 'dog.bell'), room_='room')
# 02. The house comes into focus on the first footfall.
bed('02-feet', lambda s: F.fx('table.0', .2, .2+s, False), -9, fi=.25, fo=.01); bed('02-feet', air(4, 1500), -11, fi=.01)
if f.has('02-feet'): f.put('murmur', A('02-feet', .15), V.level(murk(V.load('m-kinder.1'), .1), -34), 0, .5, 'hall', .8); cue('02-feet', .1, F.jingle(1.0, (0, .18, .33, .5, .68, .85)), -26, .1, unless=('dog.bell',))
# 03. Breakfast, until it stops. Then only her breath, at the very end.
if f.has('03-point'): bed('03-point', lambda s: F.fx('table.0', 0, 2.2, False), -4, z=SIL[0][0]-f.start['03-point'], fo=.004); bed('03-point', air(6, 1500), -13, z=SIL[0][0]-f.start['03-point'], fo=.004); cue('03-point', 1.02, F.belly(), -15, .15, w=.05)
def inhale(k, start, end, g, p, k_=1.0): y = V.size(F.fx('breath.2', .16, .78), k_)[-n(end-start):]; y = y*np.minimum(1, np.arange(len(y))/SR/(.4*(end-start))); f.put('voices', A(k, end)-len(y)/SR, fade(y, .02, .05), g, p, 'room', .08, label='a breath in')
if f.has('03-point'): inhale('03-point', SIL[0][1]-f.start['03-point']+f.inn['03-point'], f.inn['03-point']+f.len['03-point']-.03, 5, .14, 1.12)
# 04. Wood, a hinge, a coin that is a letter, brass.
K = '04-bread'
if f.has(K):
    lock = f.ev(K, 'voice', text='빵', default=2.4); b1 = syllables(K, 'ㅂ') or [.3, .75]; bed(K, air(6, 1500), -17); cue(K, b1[0], F.knuckle(311.1, 1), -10, -.18, unless=('knuckle*',)); cue(K, b1[1], F.knuckle(311.1, 2), -9, -.12, unless=('knuckle*',)); cue(K, 1.30, F.hinge(.42, 420, 740), -18, -.05, unless=('hinge*', 'letters.swing')); rl = lock-1.44; m = np.interp(np.linspace(0, 1, n(rl)), [0, 1], [-.75, -.12]); cue(K, 1.44, F.roll(rl, [(0, 0), (.3, .62), (.6, 1.05), (.85, 1.27), (1, 1.36)]), -11, m, unless=('coin.roll', 'ring*')); cue(K, lock, F.card(.36, 2), -8, -.12, unless=('letters.land',))
    for i, (a, q) in enumerate(((.02, 3100), (.05, 2600), (.075, 3600))): cue(K, lock+a, F.coin(q, .3, i)*.6, -25, (-.4, .2, .5)[i], unless=('bowls*',))
    cue(K, 2.0, make(K, dict(id='card.flops', t=2.0))[0], -17, -.2, unless=('card.flops',)); claps = lambda s, g, m: [cue(K, lock+.22+s*.1+i*g, bp(noise(.05, i+int(s*50)), 700, 3800)*env(.05, .001, .009), -13+m, (-.1, -.7)[int(s)], unless=('clap*',)) for i in range(int((f.len[K]-lock-.25)/g))]; claps(0, .19, 0); claps(1, .155, -5); lau = V.line('father', 'laugh'); f.ev(K, 'laugh*') is None and f.put('voices', A(K, lock+.17), lau, -4, -.6, 'room', .2, label='father laughs'); f.put('voices', A(K, lock+.42), V.line('sibling', 'giggle'), -1, -.75, 'room', .2, label='brother giggles')
# 05. Bread, and the paper that means: understood.
K = '05-answer'
if f.has(K):
    bed(K, air(6, 1500), -17); got = f.ev(K, 'letters.meet', 'paper.slap', default=1.82); cue(K, .32, F.cloth(.3, 3), -13, -.2, unless=('cloth*',)); cue(K, got-.01, crust(), -14, .1, unless=('crust*', 'bread.crust')); cue(K, got, F.slap(3), -12, .25, unless=('paper.slap',)); cue(K, got+.09, F.slap(8)*.8, -15, .25, unless=('paper.slap',))
bed('06a-sit', air(7, 1500), -17); bed('06b-milk', air(7, 1500), -17)
K = '06a-sit'; cue(K, .45, F.card(.45, 2), -9, .2, unless=('letters.land',)); K = '06b-milk'; cue(K, .3, F.splash(4), -11, .1, unless=('milk.splash',)); cue(K, .1, F.card(.2, 6), -13, .2, unless=('carton.knock',))
K = '06c-hush'; cue(K, .02, lp(F.cloth(.35, 7), 2500), -11, .2, w=.1); g_ = V.line('sibling', 'giggle'); f.has(K) and f.put('voices', A(K, on(K, .62, 'giggle*')), lp(g_, 1700), 2, .35, 'quilt', .2, label='brother, hand over his mouth')
bed('06d-rain', lambda s: F.rain(s, 3, 1.0), -2, fi=.005); cue('06d-rain', .12, F.drop(987.8, 2), -8, .3, unless=('drop*', 'letters.wet'))
# 07 and 08. Three rooms; then a room full of children, and then not a sound in it.
bed('07a-give', air(7, 1500), -17); cue('07a-give', .0, F.cloth(.2, 11), -14, -.1, w=.2)
if f.has('08-no'):
    kid = F.fx('kids.0', 0, 3, False); bed('07b-please', kid[n(1.1):], -26, fi=.005); bed('07c-pretty', kid[n(1.9):], -25, fi=.005, fo=.005); bed('08-no', kid[n(.1):], -21, z=max(.05, hit-.10)-f.inn['08-no'], fi=.005, fo=.09); f.put('town', A('07b-please', .1), lp(V.line('teacher', 'nice'), 1500), -9, .6, 'classroom', .9, label='a teacher, further off')
    cue('07c-pretty', .62, bp(noise(.22, 3), 900, 3000)*np.abs(np.sin(np.arange(n(.22))/SR*2*np.pi*31))*.3, -17, .15, w=.2, unless=('car*',)); y = V.size(F.fx('breath.2', .16, .62), 1.1); cue('08-no', max(0, f.ev('08-no', 'voice', default=.3)-.27), y, 2, -.3, 'voices', .1)
    cue('08-no', hit+.02, bp(noise(.7, 2), 100, 700)*env(.7, .01, .1)*.6, -15, unless=('dust*',)); cue('08-no', hit+1.15, F.tap(4, 520), -13, .5, unless=('block*',), w=.5)
# 09. A coin, a fist, and all of outdoors.
K = '09-coin'
if f.has(K):
    go = f.ev(K, 'latch*', 'door*', default=1.13); bed(K, air(8, 900), -17, z=go+.1, fo=.1); cue(K, .2, F.coin(1975.5, .16)*.35+F.thump(210, .16, .03)*.5, -13, .05, unless=('coin*',)); [cue(K, .5+i*.07, F.cloth(.08, 20+i), -15, .05, w=.1, unless=('hand.shut*', 'fist*')) for i in range(4)]; cue(K, go, F.latch(), -9, 0, unless=('latch*', 'door*')); end = f.inn[K]+f.len[K]
    ou = lambda s: (F.wind(s, 3, 380)*1.2+F.waves(s, 5, .8)*.5)*np.linspace(0, 1, n(s))[:, None]**1.6; bed(K, ou, -9, a=go-f.inn[K], fi=.2, fo=.02); cue(K, go+.5, F.gull(3), -27, .5, 'town', .6, room_='street'); cue(K, go+.02, F.whoosh(end-go, 240, 2600, 4, .92), -14, 0, 'town', w=0); f.ev(K, 'step*') is None and [cue(K, end-.36+.3*i, F.step('street', 5, True, i), -8, 0) for i in (0, 1)]
# 10. A flock of paper takes off, overtakes her, and settles from near to far.
K = '10-town'
if f.has(K):
    Lx = f.len[K]; i0 = f.inn[K]; bed(K, lambda s: F.wind(s, 11, 420, .6)*np.interp(np.arange(n(s))/SR, [0, 1.5, 3.6, s], [.35, .7, 1.4, .9])[:, None], -10, fi=.01, fo=.5); y = F.grains(4.4, 420, 900, 6500, 21, .009, [(0, 0), (.12, .15), (.36, 1), (.55, .8), (.8, .25), (1, 0)])*.22; y2 = F.grains(4.4, 420, 900, 6500, 22, .009, [(0, 0), (.12, .15), (.36, 1), (.55, .8), (.8, .25), (1, 0)])*.22; e = .72+.28*np.sin(2*np.pi*np.cumsum(np.interp(np.arange(len(y))/SR, [0, 1.6, 4.4], [7, 11, 6]))/SR); wv = on(K, i0+1.25, 'wave*'); f.put('foley', A(K, wv-.75), np.stack([y*e, y2*e], 1), -13, room_='street', wet_=.35, label='the wave of paper'); f.put('foley', A(K, wv-.6), F.whoosh(1.9, 260, 3000, 9, .55), -13, np.interp(np.linspace(0, 1, n(1.9)), [0, .5, 1], [-.35, .1, .3]), label='it overtakes her')
    for t, g, p in ((.7, -27, .7), (2.7, -24, -.6), (3.6, -26, .5), (4.6, -29, -.3)): cue(K, i0+t, F.gull(int(t*10), 1150+120*t), g, p, 'town', .7, unless=('gull*',), room_='street', far=40)
    cue(K, on(K, i0+3.7, 'ship*'), F.horn(1.7, 123.47), -25, .55, 'town', .9, room_='street', far=120); cue(K, i0+.1, F.jingle(1.4, tuple(np.arange(0, 1.4, .15))), -29, .15, w=.1, unless=('dog.bell',)); [cue(K, i0+.02+j*.075, F.claws(.03, 40, j), -30, .15, w=.05, unless=('claws',)) for j in range(16)]
# 11. One street, one year: birds, cicadas, leaves, snow, evening.
K = '11-walk'
if f.has(K):
    s = f.len[K]; T = lambda b: b*B; sh = lambda *p: np.interp(np.arange(n(s))/SR, [T(a) for a, _ in p], [b for _, b in p])[:, None]; f.put('town', f.start[K], F.wind(s, 17, 300, .4)*sh((0, .5), (7, .6), (11, 1.1), (12, .55), (16, .5), (17.5, .5), (22, .4)), -14, label='street air')
    for t in (.3, 1.25, 1.7, 10.9, 11.7): cue(K, t, F.bird(int(t*9)), -31, (.6, -.5, .3)[int(t*3) % 3], 'town', .5, room_='street')
    tt = np.arange(n(s))/SR; cic = bp(noise(s, 31), 4200, 7200)*(.45+.55*np.abs(np.sin(2*np.pi*31*tt)))*(.6+.4*np.sin(2*np.pi*.8*tt)); f.put('town', f.start[K], np.stack([cic, np.roll(cic, 700)], 1)*sh((0, 0), (3.2, 0), (4.4, 1), (6.2, 1), (7.2, 0)), -30, label='August'); lv = np.stack([F.grains(s, 60, 1500, 6000, 41+c, .007)*.12 for c in (0, 1)], 1); lv = stretch_to(lv, s); f.put('town', f.start[K], lv*sh((0, 0), (7.2, 0), (8, 1), (10.4, 1), (11.3, 0)), -17, label='ginkgo leaves')
    if f.ev(K, 'step*', who='me') is None:                                              # FILM.md, Tempo: 24, 27, 30, 36 and 36 frames, 18 when the years run
        f.notes.append('11-walk: no steps in the log yet; her feet are laid from the table in FILM.md'); q = 0.0; j = 0
        while q < s:
            b_ = q/B; run = any(a <= b_ < z for a, z in ((2.5, 4), (6.5, 8), (10.5, 12), (16, 17))); age = 5 if b_ < 3.2 else 8 if b_ < 7.2 else 11 if b_ < 11.2 else 15 if b_ < 16.5 else 31; kd = shoe(K, q, dict(id='step', who='me')); pn_ = f.where(K, q, 'me')[0]
            y = F.step(kd, age, run, j*13+5, .9)
            if age == 15 and not run: d_ = bp(noise(.22, j), 400, 2200)*np.sin(np.pi*np.linspace(0, 1, n(.22)))**2*.12; y = np.pad(y, (0, max(0, n(.32)-len(y)))); y[:len(d_)] += d_
            f.put('foley', f.start[K]+q, y, (-4 if kd == 'snow' else -7), pn_+(-.05, .05)[j % 2], 'street', .12)
            if age == 31 and not run: f.put('foley', f.start[K]+q+.012, F.step('heel', 60, False, j*17), -14, pn_-.2, 'street', .12)
            q += (.3 if run else {5: .4, 8: .45, 11: .5, 15: .6, 31: .6}[age]); j += 1
    for a, z in ((2.5, 4.1), (6.4, 7.9), (10.4, 11.8), (16, 17.4)): L_ = T(z-a); cue(K, T(a), F.whoosh(L_, 300, 2200, int(a*7), .6), -19, 0, w=0, unless=('years*',))
    cue(K, .05, F.flick(3, .9)*.6, -20, -.6, unless=('news*',)); cue(K, T(16.4), folding(), -15, -.35, unless=('news*',)); y = np.zeros(n(.8)); [y.__setitem__(slice(n(a), n(a)+n(.09)), F.tap(j+40, 1500+160*j)*c) for j, (a, c) in enumerate(((0, 1), (.12, .5), (.22, .4), (.31, .3), (.39, .22), (.46, .15), (.52, .1)))]; cue(K, T(15.1), y, -18, np.interp(np.linspace(0, 1, len(y)), [0, 1], [.35, .85]), unless=('stone*',))
# 12. The town changes on every cut; the bowl does not.
bed('12a-turn', lambda s: F.wind(s, 5, 300)*1.0+np.stack([lp(noise(s, 8+c), 260)*.35 for c in (0, 1)], 1), -15, fi=.15, fo=.012); bed('12b-night', lambda s: F.rain(s, 9, 1.0)*1.1+np.stack([F.train(s, 3)*.5]*2, 1), -7, fi=.008, fo=.012); bed('12c-soup', lambda s: F.fx('noodle.0', .45, .45+s, False), -13, fi=.008, fo=.012); bed('12d-ward', lambda s: air(3, 400)(s)+np.stack([np.sin(2*np.pi*120*np.arange(n(s))/SR)*.004]*2, 1), -14, fi=.008, fo=.012); bed('12e-sea', lambda s: F.waves(s, 8, .55), -10, fi=.008, fo=.012); bed('12f-yard', lambda s: F.fx('table.0', .4, .4+s, False), -9, fi=.004, fo=.012); bed('12g-bakery', lambda s: F.wind(s, 6, 420)*.8, -19, fi=.008, fo=.05)
for t in (.12, .46): cue('12d-ward', t, F.step('heel', 34, False, int(t*90)), -13, .1, w=.9, unless=('step*',))
cue('12e-sea', .2, F.gull(5, 1050), -26, -.5, 'town', .5, unless=('gull*',)); cue('12f-yard', .08, F.coin(2960, .5, 3), -24, .45, unless=('glass*',)); cue('12g-bakery', .25, F.bird(4), -30, .5, 'town', .4)
if f.has('12g-bakery'): cue('12g-bakery', f.len['12g-bakery']-.12, F.shopbell(), -21, .05, unless=('shop.bell', 'shopbell*'))
# 13. The errand is over.
bed('13-counter', air(9, 1200), -17); cue('13-counter', .15, F.cloth(.3, 4), -16, .3, w=.2)
# 14 to 16. Home.
if f.has('14-seat'):
    a = SIL[-1][0]-f.start['14-seat']; bed('14-seat', lambda s: F.fx('table.0', .2, 2.2, False), -3, z=a, fi=.004, fo=.004); bed('14-seat', air(6, 1500), -13, z=a, fi=.004, fo=.004); inhale('14-seat', SIL[-1][1]-f.start['14-seat']+f.inn['14-seat'], w_-.05, 2, .15, 1.25)
if f.has('14-seat'): bed('14-seat', air(6, 1500), -14, a=w_+.04, fi=.45); cue('14-seat', w_+.72, F.coin(2350, .3)*.5, -27, -.3); cue('14-seat', w_+.5, F.cloth(.35, 9), -22, .3)      # the room comes back on her word: only one silence here
bed('14b-hers', air(6, 1500), -16, fi=.004); say_ = f.ev('14b-hers', 'wheel.say', default=1.8); f.has('14b-hers') and inhale('14b-hers', say_+.08, f.len['14b-hers']-.06, 3, .0, 1.0); bed('15b-mother', air(6, 1500), -17, fi=.05); inhale('15b-mother', .3, .7, 9, .3, .9)
bed('15-words', air(6, 1500), -17, fi=.3); cue('15-words', .28, F.cloth(.3, 3), -14, .2, unless=('cloth*', 'bun.lift')); cue('15-words', f.ev('15-words', 'words.close', 'letters.meet', 'paper.slap', default=1.65), lp(F.slap(3), 2600)*.6, -19, -.1, unless=('paper.slap',)); cue('15-words', 1.7, crust(), -17, 0, unless=('crust*', 'bun.touch'))
K = '16-title'
if f.has(K):
    last = f.inn[K]+f.len[K]; br = f.ev(K, 'breath*', default=last-.12) if f.ev(K, 'breath*') is None else f.ev(K, 'breath*')+.5; shut = f.ev(K, 'lids*', default=1.44); dark = f.ev(K, 'black', default=f.len[K]); bed(K, air(6, 1500), -15, z=min(dark, f.len[K])-.02, fi=.05, fo=.01); cue(K, .25, crust(), -16, 0, unless=('crust*', 'bite')); y = F.fx('chew.1', .2, 2.5); cue(K, shut-.35, fade(y/np.abs(y).max()*.3, .05, .3), -13, .3, w=.1, unless=('chew*',)); inhale(K, min(br, last-.03)-.52, min(br, last-.03), 5, .3, 1.1)

# ---------- the music ----------
M.compose(f)

# ---------- the desk ----------
from scipy.signal import fftconvolve
hall = np.stack([fftconvolve(hp(f.send[:, c], 160), room('music')[:, c])[:f.N] for c in (0, 1)], 1); mask = np.ones(f.N)
rests = [(a, f.out(k), k) for a, _, k in SIL]
if f.has('13-counter') and f.has('14-seat'): rests.append((f.start['14-seat'], f.start['14-seat'], ''))
for a, z, _ in rests: mask[n(a):n(z)] = 0; i = n(a); mask[max(0, i-n(.006)):i] = np.linspace(1, 0, i-max(0, i-n(.006))); 
def stopped(x): 
    """What rang before a silence does not ring after it."""
    y = x.copy()
    for a, z, _ in rests: y[n(a):n(z)] = 0
    return y*mask[:, None] if y.ndim == 2 else y*mask
f.bus['score'] = stopped(f.bus['score']+hall*.42)
for a, z, g_ in f.dips: q = np.interp(np.arange(f.N)/SR, [a-.004, a+.05, z-.012, z], [0, 1, 1, 0]); f.bus['score'] *= db(g_*q)[:, None]
def env_(x, s=.05): return np.sqrt(uniform_filter1d((x**2).sum(1), n(s))+1e-12)
v = env_(f.bus['voices'], .12); talk = np.zeros(f.N)
for a, z, _ in f.clear: talk[n(a-.02):n(z-.02)] = 1
# The first word and the bowl are struck together. The word is heard, and the note opens behind it.
for a, z, w in f.clear:
    if f.has('04-bread') and f.start['04-bread'] <= a < f.out('04-bread') and w.endswith('빵'): f.brass *= db(np.interp(np.arange(f.N)/SR, [a-.002, a+.004, a+.05, z-.08, z+.35], [0, 0, -9, -9, 0]))[:, None]
# Under every clear line the music is brought to 12 dB below it, by as much as that takes and no more.
s_ = env_(f.bus['score'], .12); vv = np.maximum(uniform_filter1d(v, n(.5)), 1e-6); under = np.full(f.N, -11.8)
for a, z, w in f.clear:                                                                # her last answer: the music comes up under her as he catches up
    if '아빠' in w or '오늘은 같이' in w: i, j = n(a), min(f.N, n(z)+n(.1)); under[i:j] = np.interp(np.linspace(0, 1, j-i), [0, .5, 1], [-11.8, -11, -10] if '아빠' in w else [-10, -9.5, -7])
need = np.where(talk > 0, np.minimum(1, vv*10**(under/20)/np.maximum(uniform_filter1d(s_, n(.3)), 1e-9)), 1); from scipy.ndimage import minimum_filter1d; duck = np.exp(blur(np.log(minimum_filter1d(np.clip(need, .06, 1), n(.22))), n(.07))); f.bus['score'] = f.bus['score']*duck[:, None]+stopped(f.brass)*np.maximum(duck, .30)[:, None]
e_ = env_(f.bus['town']+f.bus['foley'], .12); need = np.where(talk > 0, np.minimum(1, vv*db(-9)/np.maximum(uniform_filter1d(e_, n(.3)), 1e-9)), 1); d2 = np.exp(blur(np.log(np.clip(need, .3, 1)), n(.05))); f.bus['town'] *= d2[:, None]
G = dict(voices=0.0, murmur=-1.0, score=3.0, foley=-1.0, town=0.0)
bus = {b: f.bus[b]*db(G[b]) for b in BUSES}; mix = sum(bus.values()); N = n(f.end); meter = pyloudnorm.Meter(SR); g = 0.0
for _ in range(8):
    y, red = limit(mix*db(g), -1.35); l = meter.integrated_loudness(y[:N])
    if abs(l+14) < .05: break
    g += -14-l
y = y[:N].copy()
for a, z, _ in SIL: y[n(a):n(z)-n(.002)] *= (np.abs(y[n(a):n(z)-n(.002)]) > 1e-4)
stem_gain = db(g)*np.concatenate([red, np.ones(max(0, f.N-len(red)))])[:N]
sf.write(OUT/'mix.wav', y, SR, subtype='PCM_24')
for b in BUSES: sf.write(OUT/f'stem-{b}.wav', (bus[b][:N].T*stem_gain).T, SR, subtype='PCM_24')

# ---------- the report ----------
from scipy.signal import resample_poly
tp = 20*np.log10(max(np.abs(resample_poly(y[:, c], 4, 1)).max() for c in (0, 1))); rep = dict(seconds=round(f.end, 3), lufs=round(float(meter.integrated_loudness(y)), 2), true_peak_db=round(float(tp), 2), limiter_most_db=round(float(20*np.log10(red.min())), 1), limiter_share=round(float((red < .97).mean()), 3)); rows = []
for a, z, w in f.clear:
    i, j = n(a), min(N, n(z)); loud = v[i:j] > np.percentile(v[i:j], 40); q = lambda b: float(10*np.log10((bus[b][i:j][loud]**2).mean()+1e-14)); rows.append((round(a, 2), round(z, 2), w, round(q('voices')-q('score'), 1), round(q('voices')-float(10*np.log10(((bus['town']+bus['foley'])[i:j][loud]**2).mean()+1e-14)), 1)))
rep['silences'] = [(round(a, 2), round(z, 2), k, 'peak %.1f dB' % (20*np.log10(np.abs(y[n(a)+n(.01):n(z)-n(.01)]).max()+1e-9))) for a, z, k in SIL]; rep['lines'] = rows; rep['notes'] = f.notes; rep['shots'] = {k: [round(f.start[k], 3), round(f.len[k], 3)] for k in f.start}; rep['laid'] = sorted(f.sheet)
(OUT/'report.json').write_text(json.dumps(rep, ensure_ascii=False, indent=1))
print({k: rep[k] for k in ('seconds', 'lufs', 'true_peak_db', 'limiter_most_db', 'limiter_share')}); [print('  silence', *q) for q in rep['silences']]; [print('  %6.2f %6.2f  music %5.1f  rest %5.1f  %s' % (a, z, m, r, w)) for a, z, w, m, r in rows]; [print('  !', q) for q in f.notes]
if not arg.stems_only: subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', arg.video, '-i', str(OUT/'mix.wav'), '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-movflags', '+faststart', str(OUT/'with-sound.mp4')], check=True); print(OUT/'with-sound.mp4')
