"""The music. B major, because that is where the mother's voice lies when she says 빵 먹고 싶어? 자, 여기 빵; the tune is the one she says it to.
Its last three notes, D# F# B, are 여기 빵, and they are the three letters of the word. The brass bowl is the B.
Everything hangs on the shots, not on the clock: b is a beat, and each part begins where its shot begins."""
from dsp import *; from synth import *; from film import B
from voices import WHEN, TUNE
MOTIF = ['D#4', 'F#4', 'B4']
def up(p, k): return midi(p)+k
class Band:
    """Players round a room. Every note goes to the score and, a little of it, into the hall."""
    def __init__(s, film): s.f = film
    def play(s, t, y, gain, pan_=0.0, hall=.5):
        f = s.f; y = y if y.ndim == 2 else pan(y, pan_); y = y*db(gain); i = n(t)
        if i < 0: return
        k = max(0, min(len(y), f.N-i)); f.bus['score'][i:i+k] += y[:k]; k = max(0, min(len(y), len(f.send)-i)); f.send[i:i+k] += y[:k]*hall
    def z(s, t, p, v=.5, g=-14, sec=2.4, pn=-.18, hall=.5, **k): s.play(t, zither(p, v, sec, seed=int(t*97) % 991, **k), g, pn, hall)
    def toy(s, t, p, v=.5, g=-15, pn=.12, hall=.45, **k): s.play(t, toy(p, v, seed=int(t*61) % 911, **k), g, pn, hall)
    def pz(s, t, p, v=.6, g=-13, pn=.1, hall=.35): s.play(t, pizz(p, v, seed=int(t*31) % 901), g, pn, hall)
    def fp(s, t, p, v=.4, g=-15, sec=3.0, pn=.0, hall=.5): s.play(t, felt(p, v, sec), g, pn+np.clip((midi(p)-62)/60, -.3, .3), hall)
    def cl(s, t, p, sec, v=.5, g=-19, pn=.3, hall=.6, **k): s.play(t, reed(p, sec, v, seed=int(t*41) % 877, **k), g, pn, hall)
    def st(s, t, p, sec, v=.5, g=-16, hall=.7, **k): s.play(t, bow(p, sec, v, seed=int(t*53) % 887+int(midi(p)), kind='cello' if midi(p) < 50 else 'viola', **k), g, 0, hall)
    def chord(s, t, ps, sec, v=.5, g=-18, **k): [s.st(t, p, sec, v, g-(1.5 if midi(p) > 70 else 0), **k) for p in ps]
    def brass(s, t, y, g, pn=0):
        """The bowl goes round the desk's hand: a voice does not push it all the way down."""
        f = s.f; y = wet(pan(y, pn), 'music', .28)*db(g); i = n(t); k = min(len(y), f.N-i); f.brass[i:i+k] += y[:k]
    def bowl(s, t, v=.7, g=-7, sec=7.0, pn=0, p='B4'): s.brass(t, bowl(p, v, sec), g, pn)

def compose(f):
    q = Band(f); A = f.at; b = B
    # 04. Three letters, three notes, on a toy. The third is not a toy.
    k = '04-bread'
    if f.has(k):
        lock = f.ev(k, 'voice', text='빵', default=4*b); syl = f.syllables(k, 'ㅂ') or [.3, .75]; hin = f.ev(k, 'hinge*', 'letters.swing', default=1.32)
        q.toy(A(k, syl[0]), 'D#4', .38, -21); q.toy(A(k, syl[1]), 'D#4', .42, -20); q.toy(A(k, hin+.30), 'F#4', .45, -20); q.bowl(A(k, lock)+.09, .85, -14, 6.5, -.12); q.toy(A(k, lock)+.09, 'B4', .5, -17)   # her mouth first, then the bowl
    # 05. The tune, whole, by one plucked string under her voice; each note on its syllable.
    k = '05-answer'
    if f.has(k):
        t0 = A(k, f.ev(k, 'voice', who='mother', default=.1)); lastn = len(TUNE)-1
        for i, ((_, w), p) in enumerate(zip(f.when[k], TUNE)):
            if p: q.z(t0+w, p, .42 if i < lastn else .55, -17 if i < lastn else -15, 3.2 if i in (4, lastn) else 1.6, vib=.28 if i in (4, lastn) else 0, bend=[(0, -1.0), (.09, 0)] if i == 4 else None)
        q.st(t0+f.when[k][5][1], 'E3', .5, .22, -29, attack=.3); q.st(t0+f.when[k][7][1], 'F#3', .42, .24, -29, attack=.2); q.chord(t0+f.when[k][8][1], ['B2', 'F#3', 'D#4'], 1.1, .26, -29, attack=.35, release=.5)
    # 06. Four words, four notes of the bowl's chord, each on its hit.
    h = [('06a-sit', ['letters.land'], .45, 'B3'), ('06b-milk', ['milk.splash', 'letters.land'], .3, 'D#4'), ('06c-hush', ['voice'], .3, 'F#4'), ('06d-rain', ['letters.land', 'voice'], .12, 'B4')]
    for i, (k, ids, d, p) in enumerate(h):
        if not f.has(k): continue
        t = A(k, f.ev(k, *ids, default=d))
        if i == 0: q.pz(t, 'B2', .7, -8); q.z(t, p, .55, -11); q.toy(t, up(p, 12), .4, -17)
        if i == 1: q.pz(t, 'B2', .5, -11); q.z(t, p, .55, -11, bend=[(0, 0), (.12, 0), (.5, -1.2)]); q.toy(t+.02, up(p, 12), .45, -16)
        if i == 2: q.toy(t, up(p, 12), .2, -22, hall=.8); q.st(t-.05, p, .7, .12, -28, attack=.2)
        if i == 3: q.pz(t, 'B2', .5, -11); q.toy(t, up(p, 12), .55, -15); q.z(t, p, .5, -12)
    # 07. The three notes flat, polite, pleading.
    k = '07a-give'
    if f.has(k): t = A(k, f.ev(k, 'voice', default=.08)); [(q.toy(t+i*.085, up(p, 12), .55, -14), q.pz(t+i*.085, up(p, -12), .55, -13)) for i, p in enumerate(MOTIF)]
    k = '07b-please'
    if f.has(k): t = A(k, f.ev(k, 'voice', default=.08)); [(q.cl(t+i*.2, p, .19 if i < 2 else .42, .4, -17, slide=[(0, -.25), (.05, 0)]), q.toy(t+i*.2, up(p, 12), .28, -20)) for i, p in enumerate(MOTIF)]
    k = '07c-pretty'
    if f.has(k): t = A(k, f.ev(k, 'voice', default=.08)); [(q.toy(t+i*.085, p, .55, -14), q.pz(t+i*.085, up(p, -24), .6, -12)) for i, p in enumerate(MOTIF)]      # the three notes of 07a again, two octaves lower: it is a boy who asks
    # 08. No music: one blow, and all the strings of a piano saying it back until they are stopped.
    k = '08-no'
    if f.has(k): q.play(A(k, f.ev(k, 'letters.land', default=.45)), slam(1.0), -1.5, 0, .10)
    # 09. One held note over a shut hand. It is not finished.
    k = '09-coin'
    if f.has(k):
        s = f.ev(k, 'hand.shut*', 'fist*', default=.78); e = f.len[k]; q.z(A(k, f.ev(k, 'voice', text='빵', default=.55)), 'B3', .4, -20, 2.0); q.st(A(k, s), 'F#4', e-s+.05, .4, -20, attack=.5, release=.25, shape=[(0, .25), (.35, .4), (1, 1.25)]); q.st(A(k, s+.5), 'C#5', e-s-.45, .35, -23, attack=.5, release=.25, shape=[(0, .2), (1, 1.2)])
        for i, p in enumerate(['F#4', 'B4', 'C#5', 'D#5', 'F#5', 'G#5']): q.z(A(k, e)-.45+i*.075, p, .32+.06*i, -20, 1.2, pn=-.4+i*.15)
    # 10. The town. Quavers with her feet; her three letters climb on one another; when the lens stops, so does the running.
    k = '10-town'
    if f.has(k):
        # Four signs answer on beats 1, 1.5, 2 and 2.5; the lens goes over the edge of the roofs on beat 4, 빵 stands up, and there everybody arrives.
        t0 = f.start[k]; L = f.len[k]/b; top = 4; fig = {0: ['B3', 'F#4', 'C#5', 'F#4'], 1.5: ['G#3', 'F#4', 'B4', 'F#4'], 3: ['E3', 'B3', 'F#4', 'G#4'], 3.5: ['F#3', 'C#4', 'F#4', 'G#4']}
        for i in range(2*top): v = .42+.035*i; now = fig[max(c for c in fig if c <= i/2)]; q.z(t0+i*b/2, now[i % 4], min(.8, v), -15.5, 1.5, pn=-.25)
        for i, p in ((0, 'B2'), (1, 'B2'), (2, 'G#2'), (3, 'E2'), (3.5, 'F#2')): q.pz(t0+i*b, p, .7, -13)
        for i, p in enumerate(['D#5', 'F#5', 'B5', 'D#6']): q.toy(t0+(1+i*.5)*b, p, .6, -15, pn=(-.45, .4)[i % 2]); i and q.cl(t0+(1+i*.5)*b, up(p, -12), b*.5, .5, -19)
        for i, p in enumerate(['G#5', 'B5', 'F#6']): q.toy(t0+(3+i*.5)*b, p, .6, -16); q.cl(t0+(3+i*.5)*b, up(p, -12), b*(.5 if i < 2 else 1), .5, -18)
        q.st(t0+b, 'B2', 1.2*b, .4, -19, attack=.6); q.st(t0+1.5*b, 'G#3', 1.5*b, .4, -20, attack=.6)
        for p, a, z in [('B3', 1.5, 1.5), ('D#4', 1.5, 1.5), ('E3', 3, .5), ('B3', 3, 1), ('G#4', 3, .5), ('F#3', 3.5, .5), ('C#4', 3.5, .5), ('A#4', 3.5, .5)]: q.st(t0+a*b, p, z*b, .55, -20, attack=.3 if z > .5 else .12, shape=[(0, .6), (1, 1.15)])
        q.st(t0+1.5*b, 'F#5', 1.5*b, .5, -22, attack=.7, shape=[(0, .4), (1, 1)]); q.st(t0+3*b, 'G#5', b*.5, .6, -20, attack=.15); q.st(t0+3.5*b, 'A#5', b*.5, .65, -19.5, attack=.12)
        T = t0+top*b; rest = (L-top)*b
        for p, g in [('E1', -90), ('B1', -22), ('B2', -19), ('F#3', -18.5), ('D#4', -17.5), ('F#4', -18), ('C#5', -18.5), ('F#5', -17.5), ('B5', -18.5)]: q.st(T, p, rest+.1, .75, g-2, attack=.10, release=.6, shape=[(0, 1.3), (.18, 1.0), (.5, .42), (.8, .18), (1, .08)], width=.95) if g > -60 else None
        q.pz(T, 'B1', .9, -10); q.z(T, 'B3', .85, -11, 3.5, vib=.2); q.z(T+.02, 'F#4', .7, -14, 3.0); r = rng(10)
        for i in range(9): q.toy(T+.3+i*(rest-.4)/9+r.uniform(-.05, .05), str(r.choice(['F#5', 'B5', 'C#6', 'D#6', 'G#5', 'F#6'])), .3-.02*i, -22-i*.7, pn=float(r.uniform(-.8, .8)), hall=.9)
        # Last of all the bread comes up over the roofs, twice: its note is the bowl's.
        q.bowl(A(k, 4.57), .5, -17, 3.0, -.1); q.toy(A(k, 4.57), 'B5', .6, -14, pn=-.1); q.toy(A(k, 4.80), 'B6', .4, -19, pn=-.2)
    # 11. One question, five answers. The askers have the same three notes from the same pipe; 빵 is B every time; a player joins at each age.
    k = '11-walk'
    if f.has(k): walk(f, q, k)
    # 12. The bowl does not stop. The town under it changes key with every place, and for five seconds everybody plays.
    turn(f, q)
    # 14b. She has the choice now. A bar that waits: two chords that want to go home, a plucked note for every step of the tooth, and it stops with the button, so that her breath is heard.
    k = '14b-hers'
    if f.has(k):
        t0 = A(k, 0); say = f.ev(k, 'wheel.say', default=3*b); ticks = [x['t'] for x in f.log[k] if x['id'] == 'wheel.tick']
        q.chord(t0, ['E3', 'B3', 'D#4', 'G#4'], 2*b, .26, -25, attack=.35, release=.3, mute=.7); q.chord(t0+2*b, ['F#3', 'C#4', 'E4', 'A#4'], say+.12-2*b, .32, -24, attack=.2, release=.22, mute=.6, shape=[(0, .7), (1, 1.2)])
        for t, p in zip(ticks, ['G#4', 'B4', 'A#4', 'C#5', 'F#5']): q.toy(A(k, t), p, .38, -21, pn=.2); q.z(A(k, t), up(p, -12), .4, -19, 1.2)
        q.pz(A(k, say), 'F#2', .6, -13); q.toy(A(k, say), 'F#5', .5, -17)
    # 15. The tune, whole, for the second time: with her voice, and with everybody who is at the table.
    k = '15-words'
    if f.has(k):
        t0 = A(k, f.ev(k, 'voice', who='me', default=.08))
        for i, ((_, w), p) in enumerate(zip(WHEN, TUNE)):
            if p: v = .5 if i < 8 else .62; q.z(t0+w, p, v, -16.5, 3.4 if i in (4, 8) else 1.8, vib=.28 if i in (4, 8) else 0, bend=[(0, -1.0), (.09, 0)] if i == 4 else None); q.fp(t0+w, up(p, -12), .34, -20)
        for w, sec, ps, v in [(WHEN[0][1], .62, ['B2', 'F#3', 'D#4', 'F#4'], .3), (WHEN[4][1], .60, ['G#2', 'B3', 'D#4', 'F#4'], .34), (WHEN[5][1], .40, ['E2', 'G#3', 'B3', 'F#4'], .36), (WHEN[6][1], .56, ['F#2', 'A#3', 'C#4', 'E4'], .38), (WHEN[8][1], f.out(k)-t0-WHEN[8][1]+.55, ['B2', 'F#3', 'B3', 'D#4', 'C#5'], .42)]: q.chord(t0+w, ps, sec, v, -21.5, attack=.2, release=.45, mute=.75)
        q.bowl(A(k, f.ev(k, 'bowl.note', 'words.close', 'understands', 'letters.meet', 'paper.slap', default=2.75*b)), .5, -13, 3.5, -.05)
    # 16. The toy again, a note for each mouth of the word that opens; and the bowl, alone, until it is gone.
    k = '16-title'
    if f.has(k):
        shut = f.ev(k, 'lids.shut', 'lids*', default=2.4*b); full = f.ev(k, 'bowl.note', 'title*', 'letters.land', default=shut+1.12); g0, g1 = f.ev(k, 'gate*', default=full-.6), f.ev(k, 'gate*', nth=1, default=full-.3); q.toy(A(k, g0), 'D#4', .45, -17, pn=-.15, hall=.7); q.toy(A(k, g1), 'F#4', .45, -17, pn=.15, hall=.7); f.bell_end = A(k, f.ev(k, 'breath*', default=f.len[k]-.72)); y = bowl('B4', .8, 7.0); y = y*np.interp(np.arange(len(y))/SR, [0, f.bell_end-A(k, full)-1.0, f.bell_end-A(k, full)], [1, 1, 0]); q.brass(A(k, full), y, -9.5)

def walk(f, q, k):
    A = f.at; b = B; t0 = f.start[k]; S = lambda x: t0+x*b; end = int(round(f.len[k]/b))
    asks = [x['t'] for x in f.log[k] if x['id'] == 'voice' and x.get('who') != 'me' and '어디' in str(x.get('text'))] or [.12, 2.58, 4.86, 7.14, 10.14]; me = [x['t'] for x in f.log[k] if x['id'] == 'voice' and x.get('who') == 'me'] or [.78, 3, 5.34, 7.8, 10.5]; asks = [A(k, t) for t in asks][:5]; me = [A(k, t) for t in me][:5]
    for t in asks: [q.cl(t+i*.17, p, .13 if i < 2 else .30, .5, -18.5, hall=.5) for i, p in enumerate(['E4', 'F#4', 'C#5'])]
    if len(me) < 5 or len(asks) < 5: f.notes.append('11-walk: fewer than five questions or answers in the log'); return
    # five
    for i in range(3): t = S(i); (q.pz(t, 'B2', .5, -15), q.toy(t+b/2, ['F#5', 'C#5', 'F#5'][i], .3, -23)) if t < me[0]+1.0 else None
    for i, p in enumerate(['D#4', 'F#4', 'B4']): q.toy(me[0]+(i-2)*.1, up(p, 12), .55, -17)
    q.z(me[0], 'B4', .6, -14, 2)
    def run(a, z, notes, v0, v1, ins='z', g=-17):
        for i, p in enumerate(notes): t = a+(z-a)*i/len(notes); v = v0+(v1-v0)*i/len(notes); q.z(t, p, v, g, .9, pn=-.5+i/len(notes)) if ins == 'z' else q.fp(t, p, v, g, 1.6)
    # eight: the first half of the tune, five notes, five syllables
    run(asks[1]-1.1, asks[1]-.08, ['B3', 'C#4', 'D#4', 'F#4', 'G#4', 'B4', 'C#5', 'D#5', 'F#5'], .3, .6); a = asks[1]
    for i, p in enumerate(['E2', 'E2', 'B2', 'B2']): q.pz(a+i*b, p, .55, -14); q.z(a+(i+.5)*b, ['G#4', 'B4', 'F#4', 'D#5'][i], .32, -21, 1.2)
    for i, (d, p) in enumerate(zip([0, .19, .36, .55, .72], ['B4', 'C#5', 'A#4', 'B4', 'D#5'])): q.z(me[1]+d, p, .5, -16.5, 2.0 if i == 4 else 1, vib=.3 if i == 4 else 0); q.cl(me[1]+d, up(p, -12), .17 if i < 4 else .55, .42, -21)
    # eleven: somebody else's sentence, and a cello under it
    run(asks[2]-1.0, asks[2]-.08, ['G#3', 'B3', 'D#4', 'E4', 'G#4', 'B4', 'D#5', 'G#5'], .3, .62); a = asks[2]
    for i, p in enumerate(['G#2', 'G#2', 'E2', 'F#2']): q.pz(a+i*b, p, .55, -14); q.z(a+(i+.5)*b, ['D#4', 'G#4', 'B4', 'A#4'][i], .32, -21, 1.2)
    q.st(a, 'G#3', 2*b, .4, -20, players=2, attack=.2); q.st(a+2*b, 'E3', b, .4, -20, players=2, attack=.15); q.st(a+3*b, 'F#3', b*1.2, .45, -20, players=2, attack=.15)
    for i, (d, p) in enumerate(zip([0, .18, .34, .66, .86, 1.0, 1.14, 1.32], ['E4', 'E4', 'D#4', 'B4', 'C#5', 'A#4', 'F#4', 'F#4'])): q.z(me[2]+d, p, .46, -17.5, 1.8 if i == 7 else .9); q.cl(me[2]+d, up(p, -12 if midi(p) > 64 else 0), .14 if i < 7 else .4, .36, -22)
    # fifteen: snow, felt, the relative minor, and she will not play the tune
    a = asks[3]; q.chord(a-1.1, ['G#3', 'B3', 'D#4'], 1.1, .3, -25, attack=.7, release=.5)
    for i, c in enumerate([['G#2', 'D#4', 'F#4', 'B4'], ['E2', 'B3', 'D#4', 'G#4'], ['C#3', 'B3', 'E4', 'G#4'], ['D#2', 'G#3', 'C#4', 'F#4']]): [q.fp(a+i*b*1.12+j*.012, p, .34, -18, 2.6) for j, p in enumerate(c)]
    for d, p in zip([0, .14, .28, .42, .56, .70], ['B4', 'C#5', 'A#4', 'G#4', 'G#4', 'G#4']): q.fp(me[3]+d, p, .3, -19, 1.4)
    # thirty-one: he folds the newspaper, and everybody comes in, one after another
    a = asks[4]; m = me[4]; Z = f.out(k); run(a-1.0, a-.1, ['D#4', 'F#4', 'G#4', 'B4', 'C#5', 'D#5', 'F#5', 'B5'], .25, .5); span = Z-m
    for u, w, ps, v in [(0, .27, ['B2', 'D#3', 'F#3', 'B3', 'D#4'], .42), (.27, .27, ['G#2', 'B2', 'F#3', 'B3', 'D#4'], .47), (.54, .24, ['E2', 'B2', 'G#3', 'B3', 'D#4', 'F#4'], .54), (.78, .22, ['F#2', 'C#3', 'F#3', 'B3', 'C#4', 'G#4'], .62)]: q.chord(m+u*span, ps, w*span, v, -17.5, attack=.3, release=.35, mute=.55, shape=[(0, .85), (1, 1.12)]); q.pz(m+u*span, ps[0], .6, -13); [q.fp(m+u*span+.01*j, p, .34, -19) for j, p in enumerate(ps[2:])]
    for x, p in [(0, 'B4'), (.13, 'C#5'), (.19, 'A#4'), (.25, 'B4'), (.32, 'D#5'), (.54, 'E5'), (.68, 'D#5'), (.76, 'F#5')]: q.z(m+x*span, p, .52, -15.5, 2.2, vib=.25); q.cl(m+x*span, p, .4 if x < .7 else span*.22, .42, -22); q.fp(m+x*span, up(p, 12), .24, -24)

PLACES = {'12a-turn': (['B1', 'B2', 'F#3', 'D#4', 'F#4', 'B4'], 'D#5'), '12f-yard': (['A1', 'A2', 'E3', 'C#4', 'E4', 'B4'], 'A5'), '12d-ward': (['G#3', 'B3', 'D#4'], 'B4'), '12e-sea': (['E1', 'E2', 'B2', 'G#3', 'D#4', 'F#4', 'B4'], 'G#5'), '12g-bakery': (['C2', 'G2', 'E3', 'G3', 'B3', 'D4'], 'B4')}
def turn(f, q):
    ks = [k for k in PLACES if f.has(k)]
    if not ks: return
    a, z = f.start[ks[0]], f.out(ks[-1]); r_ = f.ev(ks[0], 'bowl.note'); t = a+r_-f.inn[ks[0]] if r_ is not None else getattr(f, 'ring', None) or a+.45; q.bowl(t, .7, -16.5, 7, 0); y = bowed_bowl('B4', z-t+.25)*np.interp(np.arange(n(z-t+.25))/SR, [0, 1.6, z-t-.1, z-t+.25], [0, .8, 1, 0]); q.brass(t, y, -21)
    f.dips.append((a, z, -2))                      # everybody plays: loud enough without leaning on the limiter
    for i, k in enumerate(ks):
        s, L = f.start[k], f.len[k]; ps, hi = PLACES[k]; ward = k.startswith('12d'); ward and f.dips.append((s, f.out(k), -13)); fr = k.startswith('12g'); v = .5+.05*i; s = max(s, t) if i == 0 else s; L = f.out(k)-s
        swell = {'12a-turn': .5, '12f-yard': .85, '12d-ward': 1, '12e-sea': 1.1, '12g-bakery': .85}.get(k, 1); dn = 20*np.log10(swell); q.chord(s, [p for p in ps if midi(p) > 30], L, .25 if ward else v, -27 if ward else -24+20*np.log10(swell), attack=.05 if i else .3, release=.12, shape=[(0, 1.2), (.35, .8), (1, .7)], mute=.7 if ward else .2, width=.95, players=5); q.st(s, hi, L, .3 if ward else v+.05, -25 if ward else -20+20*np.log10(swell), attack=.05, release=.15, mute=.2)
        if not ward: [q.fp(s+.008*j, p, .6, -17.5+dn, 2.0) for j, p in enumerate(ps[1:])]; q.pz(s, ps[0] if midi(ps[0]) > 27 else ps[1], .85, -14+dn); q.z(s, up(hi, 0), .7, -15+dn, 1.6)
        m = max(1, int(round(L/(B/2))))
        for j in range(m):
            if ward or j == 0: continue
            q.z(s+j*L/m, ps[3+(j % 3)] if len(ps) > 5 else ps[-1], .55, -17+dn, .9, pn=(-.5, .5)[j % 2])
        if fr:
            q.play(s, musette('G4', L*.45, .45)+0, -18, .4, .4); q.play(s+L*.42, musette('E4', L*.2, .45), -18, .4, .4); q.play(s+L*.6, musette('F#4', L*.4, .45), -18, .4, .4); q.play(s+L*.6, musette('C#5', L*.4, .35), -20, .4, .4)
