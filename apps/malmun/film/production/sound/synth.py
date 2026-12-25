"""The instruments. Nothing here is a recording: plucked silk, struck brass, a toy's rods, bows, felt hammers, breath."""
import numpy as np, numba
from dsp import *
import functools, hashlib, inspect, os, pathlib
KEEP = pathlib.Path(os.environ.get('MALMUN_NOTES', pathlib.Path.home()/'.cache/malmun-notes')); KEEP.mkdir(parents=True, exist_ok=True)
def kept(fn):
    """A note once played is kept on disk, so that a new edit is only a new laying-out."""
    src = inspect.getsource(fn)
    @functools.wraps(fn)
    def g(*a, **k):
        h = KEEP/(hashlib.sha1(repr((fn.__name__, src, a, sorted(k.items()))).encode()).hexdigest()+'.npy')
        if h.exists(): return np.load(h).astype(float)
        y = fn(*a, **k); np.save(h, y.astype('f4')); return y
    return g
NAMES = {c: i for i, c in enumerate(['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'])}
def hz(p):
    """'B4' or a midi number."""
    m = p if not isinstance(p, str) else NAMES[p[:-1]]+12*(int(p[-1])+1); return 440*2**((m-69)/12)
def midi(p): return p if not isinstance(p, str) else NAMES[p[:-1]]+12*(int(p[-1])+1)

@numba.njit(cache=True)
def _string(exc, f, loss, bright, stiff, N, sr):
    """A string as a loop of delay: f and loss for every sample, so that it can be bent after it is plucked."""
    M = 8192; buf = np.zeros(M); y = np.zeros(N); w = 0; z = 0.0; a1 = 0.0; b1 = 0.0
    for i in range(N):
        D = sr/f[i]-0.5*(1-bright)/bright*0-0.5-(1-stiff)/(1+stiff); D = max(4.0, D-(1-bright)/bright); k = int(D); q = D-k
        # four-point interpolation
        p0 = buf[(w-k+1) % M]; p1 = buf[(w-k) % M]; p2 = buf[(w-k-1) % M]; p3 = buf[(w-k-2) % M]
        c0 = p1; c1 = .5*(p2-p0); c2 = p0-2.5*p1+2*p2-.5*p3; c3 = .5*(p3-p0)+1.5*(p1-p2); s = ((c3*q+c2)*q+c1)*q+c0
        z = z+bright*(s-z); v = z*loss[i]
        ap = stiff*v+a1-stiff*b1; a1 = v; b1 = ap
        o = exc[i]+ap if i < len(exc) else ap
        buf[w % M] = o; y[i] = o; w += 1
    return y
_body = {}
def body(kind, seed):
    """The wood: some sixty damped modes."""
    if kind not in _body:
        lo, hi, k, t60 = dict(zither=(95, 3200, 70, .16), cello=(65, 2600, 60, .12), viola=(190, 3800, 60, .09), toy=(380, 5000, 40, .05))[kind]; r = rng(seed); f = np.geomspace(lo, hi, k)*r.uniform(.95, 1.05, k); h = modes(.3, f, r.uniform(.3, 1, k)*(lo/f)**.35*r.choice([-1, 1], k), t60*(lo/f)**.4*r.uniform(.6, 1.3, k), seed); h[0] += h.std()*22; _body[kind] = h/np.sqrt((h**2).sum())
    return _body[kind]
@kept
def zither(p, vel=.6, sec=2.6, bend=None, vib=0.0, vib_at=.22, seed=0, soft=.5, damp=None):
    """Silk over paulownia. bend: [(second, semitones)], the left hand pressing behind the bridge; vib: depth in semitones of the slow shake that follows."""
    f0 = hz(p); N = n(sec); t = np.arange(N)/SR; r = rng(seed+int(f0)); s = np.zeros(N)
    if bend: s += np.interp(t, [b[0] for b in bend], [b[1] for b in bend])
    if vib: s += vib*np.clip((t-vib_at)/.18, 0, 1)*np.exp(-np.maximum(0, t-vib_at)/1.1)*np.sin(2*np.pi*(4.9*(t-vib_at)+.25*np.clip(t-vib_at, 0, 1)**2))
    s += .22*vel*np.exp(-t/.035)                                                       # a plucked string starts sharp
    f = f0*2**(s/12); L = int(SR/f0); e = r.standard_normal(L*2)*np.hanning(L*2)**.5; e = lp(e, 900+6500*vel**1.4*(1-soft*.6), 1); k = max(2, int(L*.13)); e = e-.92*np.concatenate([np.zeros(k), e[:-k]])
    t60 = 3.6*(220/f0)**.55; loss = np.full(N, 10**(-3/(t60*f0)))
    if damp is not None: loss[n(damp):] *= .93
    y = _string(np.concatenate([e, np.zeros(max(0, N-len(e)))])[:N], f, loss, float(np.clip(.60+.25*vel-(f0/4000), .35, .92)), .12, N, SR); y = hp(y, f0*.7, 1)
    nail = bp(r.standard_normal(n(.02)), 1200, 6000)*env(.02, .0006, .004)*.16*vel; y = y/np.abs(y).max(); y[:len(nail)] += nail; y = .62*y+.6*fftconvolve(y, body('zither', 5))[:N]; return fade(y/np.abs(y).max()*vel, 0, min(.12, sec*.3))
@kept
def pizz(p, vel=.6, sec=1.4, seed=0):
    f0 = hz(p); N = n(sec); r = rng(seed+int(f0*3)); L = int(SR/f0); e = lp(r.standard_normal(L*2)*np.hanning(L*2), 500+1500*vel, 1); k = max(2, int(L*.27)); e = e-.8*np.concatenate([np.zeros(k), e[:-k]]); t60 = 1.0*(110/f0)**.4
    y = _string(np.concatenate([e, np.zeros(N)])[:N], f0*2**(.12*np.exp(-np.arange(N)/SR/.03)/12), np.full(N, 10**(-3/(t60*f0))), .42, .05, N, SR); y = hp(y, f0*.6, 1); y = .5*y/np.abs(y).max()+.8*fftconvolve(y/np.abs(y).max(), body('cello', 9))[:N]; return fade(y/np.abs(y).max()*vel, 0, .1)
def bowl(p='B4', vel=.7, sec=7.0, seed=3, hard=.5):
    """The brass rice bowl. Its upper notes are the fifth and the third of its own chord, and every note is two that beat slowly."""
    f0 = hz(p); rat = [1, 1.0031, 2.996, 3.004, 5.042, 5.058, 8.02, 11.3, 14.9]; amp = np.array([1, .55, .42, .3, .2, .16, .1*hard*2, .07*hard*2, .04*hard*2]); t60 = np.array([6.5, 5.8, 3.6, 3.2, 1.9, 1.7, .8, .45, .25]); y = modes(sec, [f0*r for r in rat], amp*np.array([1]*4+[vel**.4]*2+[vel**.8]*3), t60, seed); k = bp(noise(.03, seed), 2500, 9000)*env(.03, .0004, .005)*.35*hard; y[:len(k)] += k; y *= np.minimum(1, np.arange(len(y))/SR/.0012); return fade(y/np.abs(y).max()*vel, 0, .4)
def bowed_bowl(p, sec, seed=8):
    """The same bowl, sung by a stick going round its rim: it never stops."""
    f0 = hz(p); t = np.arange(n(sec))/SR; y = sum(a*np.sin(2*np.pi*f0*r*t+i) for i, (r, a) in enumerate([(1, 1), (1.0028, .7), (2.996, .16), (3.004, .12), (5.05, .05)])); return y*(1+.12*np.sin(2*np.pi*.9*t))/2.2+bp(noise(sec, seed), f0*.9, f0*1.15)*.012
def toy(p, vel=.6, sec=1.6, seed=1):
    """A toy piano: steel rods, a plastic hammer, a box."""
    f0 = hz(p); r = rng(seed+int(f0)); y = modes(sec, [f0, f0*2.003, f0*3.98, f0*6.27, f0*9.1, f0*13.4], [1, .28, .2, .34*vel, .16*vel, .1*vel], [1.5*(500/f0)**.3, .9, .4, .22, .12, .06], seed); k = bp(r.standard_normal(n(.05)), 700, 5200)*env(.05, .0005, .006)*.30; y[:len(k)] += k; y[:n(.09)] += modes(.09, [310, 522, 890], [.12, .1, .07], [.07, .06, .04], 4)*vel; return fade(y/np.abs(y).max()*vel, 0, .1)
@kept
def felt(p, vel=.5, sec=3.0, seed=2):
    """A felted upright: soft hammers, a little of the hammer's own thud."""
    f0 = hz(p); r = rng(seed+int(f0)); K = int(min(26, 9000/f0)); t = np.arange(n(sec))/SR; y = np.zeros(len(t)); B = .00035*(f0/260)**1.3; cut = 520+2600*vel**1.5
    for k in range(1, K+1):
        f = k*f0*np.sqrt(1+B*k*k); a = np.sin(np.pi*k*.12)/k**.6*np.exp(-f/cut)
        for d in (-.0004, .0005): y += a*(.72*np.exp(-t/(1.1*(220/f0)**.5/(1+.16*k)))+.28*np.exp(-t/(3.6*(220/f0)**.5/(1+.1*k))))*np.sin(2*np.pi*f*(1+d)*t+r.uniform(0, 6.28))
    y /= np.abs(y).max(); y *= np.minimum(1, t/.003); k = lp(r.standard_normal(n(.12)), 240, 2)*env(.12, .002, .02); y[:len(k)] += k/np.abs(k).max()*.12; return fade(y*vel, 0, .25)
@kept
def bow(p, sec, vel=.5, players=5, seed=0, attack=.25, release=.4, shape=None, kind='viola', mute=.6, slide=None, width=.7):
    """A few players on one note, each with a hand, a pitch and a vibrato of their own. Returns stereo. shape: [(share of the length, level)]."""
    f0 = hz(p); N = n(sec+release); t = np.arange(N)/SR; r = rng(seed+int(f0*7)); out = np.zeros((N, 2)); amp = np.interp(t, [0, attack, sec, sec+release], [0, 1, 1, 0]); amp = np.sin(amp*np.pi/2)**1.4
    if shape: amp *= np.interp(t/sec, [a for a, _ in shape], [b for _, b in shape])
    for q in range(players):
        wob = lambda step, k: (lambda a: np.interp(t, a, r.normal(0, k, len(a))))(np.arange(0, sec+release+.2, step)); jit = wob(.11, 3.2); rate = r.uniform(4.9, 6.1); dep = r.uniform(8, 17)*np.clip((t-r.uniform(.12, .35))/.4, 0, 1); c = r.normal(0, 5)+jit+dep*np.sin(2*np.pi*rate*t+r.uniform(0, 6.28))
        if slide: c = c+100*np.interp(t, [a for a, _ in slide], [b for _, b in slide])
        ph = 2*np.pi*np.cumsum(f0*2**(c/1200))/SR+r.uniform(0, 6.28); y = np.zeros(N); K = int(min(30, 11000/f0)); lev = amp*(1+wob(.07, .08))
        cut = (700+3400*vel)*(1-.55*mute)
        for k in range(1, K+1): y += (1/k)*np.exp(-k*f0/(cut*2.2))*np.sin(k*ph)*lev**(1+.05*k)
        y += bp(r.standard_normal(N), 700, 5200)*.018*lev*(1+.5*np.sin(ph)); y = .45*y+.85*fftconvolve(y, body(kind, 11+(kind == 'cello')))[:N]; d = r.integers(0, n(.012)); y = np.roll(y, d); y[:d] = 0
        out += pan(y, (q/(max(1, players-1))-.5)*2*width+r.uniform(-.08, .08) if players > 1 else 0)
    out = hp(out, f0*.7, 1); return out/np.sqrt((out**2).mean()+1e-12)*.16*vel*1.4
@kept
def reed(p, sec, vel=.5, seed=0, breath=.25, kind='clarinet', vib=.12, slide=None):
    """A wooden pipe: odd harmonics for a clarinet, all of them and more air for a bamboo flute."""
    f0 = hz(p); N = n(sec+.12); t = np.arange(N)/SR; r = rng(seed+int(f0)); a = np.interp(t, [0, .045, sec*.5, sec, sec+.12], [0, .9, 1, .85, 0]); c = vib*np.clip((t-.25)/.3, 0, 1)*np.sin(2*np.pi*5.1*t)-.35*np.exp(-t/.03)
    if slide: c = c+np.interp(t, [q[0] for q in slide], [q[1] for q in slide])
    ph = 2*np.pi*np.cumsum(f0*2**(c/12))/SR; h = [(1, 1), (2, .04), (3, .42), (4, .03), (5, .18), (7, .08), (9, .03)] if kind == 'clarinet' else [(1, 1), (2, .38), (3, .16), (4, .08), (5, .05), (6, .03)]
    y = sum(b*np.sin(k*ph)*a**(1+.35*(k-1)) for k, b in h if k*f0 < 12000); w = r.standard_normal(N); y += (bp(w, f0*.8, f0*1.3)*.5+bp(w, 1800, 7000)*.16)*breath*a*(1+2*np.exp(-t/.05)); return fade(y/np.abs(y).max()*vel, .002, .03)
def musette(p, sec, vel=.4, seed=0):
    f0 = hz(p); t = np.arange(n(sec+.08))/SR; a = np.interp(t, [0, .05, sec, sec+.08], [0, 1, .9, 0]); return sum(sum(np.sin(2*np.pi*k*f0*2**(c/1200)*t+k*i)/k**1.15 for k in range(1, 12) if k*f0 < 9000) for i, c in enumerate((-9, 0, 8)))*a/6*vel
@kept
def slam(sec=1.2, seed=5):
    """A piano lid, and every string in the piano answering."""
    t = np.arange(n(sec))/SR; r = rng(seed); w = modes(sec, [54, 83, 121, 176, 243, 391, 610], [1, .9, .8, .6, .5, .3, .2], [.32, .26, .2, .16, .12, .08, .05], seed)+lp(r.standard_normal(len(t)), 900)*env(sec, .0008, .018)*1.8+bp(r.standard_normal(len(t)), 900, 5000)*env(sec, .0004, .006)*.9
    s = sum(modes(sec, [hz(m)*k*r.uniform(.999, 1.001) for k in (1, 2, 3)], [1, .5, .3], [1.6, 1.0, .7], m) for m in range(23, 72))*.012; return fade(w/np.abs(w).max()+s*np.minimum(1, t/.02), 0, .2)
