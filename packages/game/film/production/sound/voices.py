"""Who says what with which take. One voice plays her from five to thirty-one; only the head grows."""
import re, numpy as np, soundfile as sf
from scipy.signal import resample_poly
from dsp import *; from shape import *
from tune import syllables
HEAD = {3: 1.33, 5: 1.25, 8: 1.17, 11: 1.09, 15: 1.02}
def raw(name): x, sr = sf.read(TAKES/f'{name}.wav'); return hp(resample_poly(x if x.ndim == 1 else x.mean(1), 160, 147), 70)
def join(x, *spans, x_ms=14):
    """Pieces of a take with the pauses between them taken in."""
    k = n(x_ms/1000); out = x[n(spans[0][0]):n(spans[0][1])].copy(); w = np.sin(np.linspace(0, np.pi/2, k))**2
    for a, b in spans[1:]: p = x[n(a):n(b)].copy(); out[-k:] = out[-k:]*(1-w)+p[:k]*w; out = np.concatenate([out, p[k:]])
    return fade(out, .004, .05)

# ---------- the mother's sentence, which is the tune of the film ----------
T0 = .225                                   # where 빵 begins in the take
SYL = [('빵', .24), ('먹', .42), ('고', .50), ('싶', .68), ('어', .82), ('자', 1.76), ('여', 2.13), ('기', 2.27), ('빵', 2.70)]
def hold(ja=1.205):
    """Her pause, taken in so far that 자 comes ja seconds after the sentence began. A shot may say when."""
    a = 1.10 if ja > .92 else 1.03; return a, float(np.clip(a+1.76-T0-ja, a+.02, 1.745))
def when(ja=1.205): a, b = hold(ja); return [(c, round(t-T0-(b-a if t > b else 0), 3)) for c, t in SYL]      # seconds from the first sound of the sentence
WHEN = when()
TUNE = ['B4', 'C#5', 'A#4', None, 'D#5', 'E4', 'D#4', 'F#4', 'B4']      # what she sings when she says it, an octave up; 싶 is only breath
def mother(ja=1.205): x = raw('m-bread.3'); a, b = hold(ja); return join(x, (T0-.012, a), (b, 2.99))
def daughter():
    """Her own voice at thirty-one, with her mother's tune and time laid over it, syllable by syllable."""
    x = raw('h-mum.2'); mine = [.24, .36, .41, .64, .80, 1.40, 1.79, 1.89, 2.40]; mx = mother(); t, p = pitch(mx, SR, 90, 500); pts = [(0.0, 0.0, None)]
    for i, (a, (_, b)) in enumerate(zip(mine, WHEN)):
        a2 = (mine+[2.72])[i+1]; b2 = ([w for _, w in WHEN]+[WHEN[-1][1]+.30])[i+1]; a2 = min(a2, a+.32); b2 = min(b2, b+.32)
        for q in (.15, .5, .85):
            u = b+(b2-b)*q+.012; z = p[(np.abs(t-u) < .025) & (p > 0)]; pts.append((a+(a2-a)*q-.225, b+(b2-b)*q, 69+12*np.log2(np.median(z)/440) if len(z) else None))
    y = follow(x[n(.225):n(2.78)], [(max(0, a), b, m) for a, b, m in pts]+[(2.55, WHEN[-1][1]+.42, None)]); return fade(throat(y, .965), .004, .06)
def known(total, spans, base):
    """How much is understood over a sentence: base, but all of it inside the spans, because 빵 is hers already."""
    t = np.arange(total)/SR; u = np.full(total, float(base))
    for a, b in spans: u = np.maximum(u, np.interp(t, [a-.05, a-.015, b, b+.05], [0, 1, 1, 0]))
    return u
def grown():
    """The last answer, a little quicker in its pauses than it was said, so that 빵 is spoken when it hangs alone in the dusk. Returns the line and the second of its 빵."""
    x = raw('h-w31.3'); y = join(x, (.13, .44), (.60, 2.36), (2.53, 4.16)); k = .93; y = throat(y, .965, -2.6, k); return y, (3.43-.13-.16-.17)*k

# ---------- her last answer, until it is recorded ----------
# 아빠, 몰래 따라오지 말고, / 오늘은 같이 가. 빵 사러. was written after the takes were bought. This is cut together from takes of her own voice: the first half from the old sentence and, for 지 말고, from four pieces of others.
# A stand-in. python lines.py buys h-dad; then look at the take (hear.py), put its two halves in DAD and these pieces are not used any more.
DAD = None                                  # ('h-dad.0', (start, end) of the first half, (start, end) of the second, second of 빵 in the take)
def _piece(nm, a, b, k): x = raw(nm)[n(a):n(b)]; return x*k/np.sqrt((x**2).mean())
def _glue(*parts):
    out = parts[0][0].copy()
    for p, ms in parts[1:]:
        if not ms: out = np.concatenate([fade(out, 0, .004), fade(p, .003, 0)]); continue
        k = n(ms/1000); w = np.sin(np.linspace(0, np.pi/2, k))**2; out[-k:] = out[-k:]*(1-w)+p[:k]*w; out = np.concatenate([out, p[k:]])
    return out
def dad(half, k=.94):
    '''Half 0 or 1 of it, and the second of 빵 in half 1.'''
    if DAD: nm, *spans, bread = DAD; return fade(throat(raw(nm)[n(spans[half][0]):n(spans[half][1])], .965, -2.6, 1.0), .004, .05), bread-spans[1][0]
    T = 'h-w31.3'; b = np.sqrt((raw(T)[n(1.17):n(1.45)]**2).mean()); of_ = lambda a, z, g=1.0: raw(T)[n(a):n(z)]*g; gap = lambda s: np.zeros(n(s))
    if half == 0: y = _glue((of_(.075, .335), 0), (gap(.04), 0), (of_(.84, 1.085, 1.15), 0), (of_(1.10, 1.475), 6), (_piece('h-w31.0', 3.945, 4.05, b*.55), 12), (raw('h-w11.1')[n(.20):n(.32)]*b*.95/np.sqrt((raw('h-w11.1')[n(.25):n(.32)]**2).mean()), 14), (_piece(T, .93, 1.008, b*.9), 22), (np.concatenate([gap(.02), _piece('h-mum.2', .472, .575, b*1.1)]), 3)); at = 0
    else: y = _glue((of_(2.565, 3.232), 0), (fade(_piece('h-w11.2', .44, .64, b*.75), .004, .05), 0), (gap(.09), 0), (of_(3.27, 3.745), 0)); at = .667+.2+.09
    return fade(throat(y, .965, -2.6, k), .003, .04), at*k

KNOW = (.035, .40, .62, 1.2)   # 빵 | 알지?
# ---------- the cast ----------
def of(name, k=1.0, st=0.0, f=1.0, slow=1.0):
    x = load(name)
    if st or f != 1 or slow != 1: x = throat(x, f, st, slow)
    return size(x, k)
def stops():
    """ㅂ… ㅂ… : the lips of her own 빵, twice, without the word."""
    x = of('h-bread.4', HEAD[5]); a = fade(x[:n(.085)], .002, .05); b = fade(x[:n(.105)], .002, .06); return a, size(b, .97)
LINES = {  # (who, what) in the logs: how to make it, how loud
 ('mother', '하루야일어나'): (lambda: of('m-wake.0', slow=.72), -20), ('father', '간장좀줘요'): (lambda: of('f-soy.1'), -19), ('sibling', '할머니이거봐'): (lambda: of('b-look.0', 1.2), -20), ('grandmother', '아이고내새끼'): (lambda: of('g-aigo.0'), -19),
 ('grandmother', '국뜨거우니까천천히먹어'): (lambda: of('g-soup.1'), -19), ('mother', '오늘유치원갈거지'): (lambda: of('m-kinder.1'), -20), ('mother', '유치원갈거지'): (lambda: join(raw('m-kinder.1'), (.42, 1.62)), -20), ('mother', '빵알지'): (lambda: throat(join(raw('m-know.2'), (KNOW[0], KNOW[1]), (KNOW[2], KNOW[3])), 1, 0, .97), -18),
 ('me', '빵'): (lambda: of('h-bread.4', HEAD[5], slow=1.25), -18), ('me', '앉아'): (lambda: of('h-sit.0', HEAD[5], slow=.8), -18), ('grandmother', '아이고말문트였네'): (lambda: join(raw('g-aigo.1'), (.05, .82)), -17),   # only 아이고, until g-malmun is recorded: python lines.py buys it
 ('me', '우유?'): (lambda: of('h-milk.2', HEAD[5], slow=.6), -19), ('doyun', '줘'): (lambda: of('h-give.3', 1.08, st=-3.5, slow=.8), -18), ('me', '우유'): (lambda: of('h-milk.1', HEAD[5], slow=.8), -18), ('me', '쉿'): (lambda: size(load('h-hush.1', 0, .42), 1.12), -25), ('me', '비'): (lambda: size(join(raw('h-rain2.1'), (.71, 1.30)), HEAD[5]), -18),
 ('me', '줘'): (lambda: of('h-give.1', HEAD[5], slow=.72), -18), ('me', '주세요'): (lambda: of('h-please.1', HEAD[5], slow=.82), -18), ('me', '좀주라'): (lambda: of('h-pretty.3', HEAD[5], slow=.74), -18), ('me', '싫어'): (lambda: of('h-no.1', HEAD[5], slow=.9), -13),
 ('neighbour', '어디가'): (lambda: of('p-where.1'), -18), ('shopkeeper', '어디가'): (lambda: of('l-where.1'), -18), ('grandmother', '어디가'): (lambda: of('g-where.2'), -18), ('jiho', '어디가'): (lambda: of('j-where.0', f=1.08, st=3.5), -18), ('father', '어디가'): (lambda: of('f-where.3', st=-.8), -17.5),
 ('me', '빵!'): (lambda: of('h-w5.0', HEAD[5]), -17), ('me', '빵사러가요'): (lambda: of('h-w8.0', HEAD[8], slow=.88), -18), ('me', '엄마가빵사오래요'): (lambda: of('h-w11.1', HEAD[11], slow=.95), -18), ('me', '빵사러가는거아니거든'): (lambda: of('h-w15.1', HEAD[15]), -18), ('me', '아빠가맨날몰래따라오던그빵집에오늘은같이빵사러가지'): (lambda: grown()[0], -18),
 ('me', '아빠몰래따라오지말고'): (lambda: dad(0)[0], -18), ('me', '오늘은같이가빵사러'): (lambda: dad(1)[0], -17.5),
 ('me', '빵하나주세요'): (lambda: throat(join(raw('h-one.0'), (.215, 1.36)), .965, -2.8, 1.0), -18.5), ('small', '빵'): (lambda: of('s-bread.0', 1.28), -20), ('me', 'Bonjour'): (lambda: throat(load('h-fr.1'), .965, -2.5), -18),
 ('mother', '천천히먹어'): (lambda: of('m-old-slow.1', st=-1.5), -19), ('sibling', '김치안먹어'): (lambda: of('b-old-kimchi.0'), -19), ('father', 'laugh'): (lambda: load('f-laugh.1'), -21), ('sibling', 'giggle'): (lambda: size(load('b-giggle.1'), 1.2), -26), ('teacher', 'nice'): (lambda: load('t-nice.0'), -28),
}
def plain(s): return re.sub(r'[^가-힣ㄱ-ㅎA-Za-z]', '', s)
_made = {}
def line(who, text):
    k = plain(text); who = who or ''; who = 'small' if 'small' in who else who
    for q in ((who, text.strip()), (who, k)):
        if q in LINES:
            if q not in _made: f, l = LINES[q]; _made[q] = level(f(), l)
            return _made[q]
    for (w, t) in LINES:                                                               # a shot has shortened or lengthened a line: the nearest one that holds it, or that it holds
        if w == who and len(k) > 1 and len(t) > 1 and (k in t or t in k): return line(w, t)
    return None
