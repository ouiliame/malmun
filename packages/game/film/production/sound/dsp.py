"""Tools: filters, envelopes, rooms, a limiter. 48 kHz throughout."""
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, resample_poly
SR = 48000
def n(s): return int(round(s*SR))
def db(x): return 10**(x/20)
def rng(seed): return np.random.default_rng(seed)
def lp(x, f, o=2): return sosfilt(butter(o, min(f, SR*.49), 'low', fs=SR, output='sos'), x, axis=0)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x, axis=0)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, min(b, SR*.49)], 'band', fs=SR, output='sos'), x, axis=0)
def noise(sec, seed=0): return rng(seed).standard_normal(n(sec))
def ramp(sec, pts, shape=1.0):
    """Straight lines through [(second, value), ...]."""
    t = np.arange(n(sec))/SR; return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])**shape
def env(sec, a, d, s=0.0):
    """Fast rise a, then exponential fall with time constant d."""
    t = np.arange(n(sec))/SR; return np.minimum(1, t/max(a, 1e-5))*(s+(1-s)*np.exp(-np.maximum(0, t-a)/d))
def blur(x, k):
    """A soft average, k samples to one standard deviation: three boxes, which is quick at any width."""
    from scipy.ndimage import uniform_filter1d
    w = max(1, int(round(np.sqrt(4*k*k+1))))
    for _ in range(3): x = uniform_filter1d(x, w)
    return x
def fade(x, a=.004, b=.02):
    x = x.copy(); i, j = min(len(x), n(a)), min(len(x), n(b)); w = (lambda k: np.sin(np.linspace(0, np.pi/2, k))**2)
    if i: x[:i] = (x[:i].T*w(i)).T
    if j: x[-j:] = (x[-j:].T*w(j)[::-1]).T
    return x
def pan(x, p, width=0.0):
    """Mono to stereo at p, -1 left to 1 right, equal power, with the few samples by which one ear is later."""
    p = float(np.clip(p, -1, 1)); a = (p+1)*np.pi/4; d = int(round(abs(p)*.00028*SR)); L, R = x*np.cos(a), x*np.sin(a)
    if d: L, R = (np.concatenate([np.zeros(d), L])[:len(x)], R) if p > 0 else (L, np.concatenate([np.zeros(d), R])[:len(x)])
    return np.stack([L, R], 1)*1.189
def panmove(x, p):
    """The same with a place for every sample."""
    a = (np.clip(p, -1, 1)+1)*np.pi/4; return np.stack([x*np.cos(a), x*np.sin(a)], 1)*1.189
def modes(sec, fs, amps, t60s, seed=0, phase=True):
    t = np.arange(n(sec))/SR; r = rng(seed); y = np.zeros(len(t))
    for f, a, d in zip(fs, amps, t60s):
        if f < SR*.45: y += a*np.exp(-6.908*t/d)*np.sin(2*np.pi*f*t+(r.uniform(0, 6.28) if phase else 0))
    return y
_rooms = {}
def room(kind):
    """Impulse responses made from noise: first echoes, then a tail whose high notes die sooner."""
    if kind in _rooms: return _rooms[kind]
    t60, pre, bright, early, seed, damp = dict(room=(.32, .002, 6500, 14, 1, .5), hall=(.62, .004, 5200, 10, 2, .55), wall=(.45, .001, 900, 6, 3, .8), street=(.75, .012, 4200, 7, 4, .35), quilt=(.09, .0005, 2600, 5, 5, .4), classroom=(.55, .005, 6000, 12, 6, .5), music=(2.3, .018, 6200, 18, 7, .55), big=(3.4, .03, 5200, 16, 8, .5), stone=(2.6, .02, 4500, 9, 9, .4))[kind]
    N = n(t60*1.25+pre); r = rng(seed*77); t = np.arange(N)/SR; out = np.zeros((N, 2)); bands = [(60, 250, 1.12), (250, 1000, 1.0), (1000, 3000, .86), (3000, 8000, damp+.15), (8000, 16000, damp*.6)]
    for c in range(2):
        w = r.standard_normal(N)
        for a, b, k in bands: out[:, c] += bp(w, a, b)*np.exp(-6.908*t/(t60*k))*(1 if a < bright else .25)
        out[:, c] *= np.clip((t-pre)/(.012+pre*.5), 0, 1)
        for _ in range(early): i = n(pre+r.uniform(.001, .035+t60*.03)); out[i, c] += r.choice([-1, 1])*r.uniform(.5, 1.6)*np.exp(-i/SR*18)*3
    out = lp(out, bright, 1); out /= np.sqrt((out**2).sum(0).mean()); _rooms[kind] = out; return out
def wet(x, kind, amount, tail=True):
    """Adds a room: amount is the level of the room against the thing itself."""
    y = x if x.ndim == 2 else np.stack([x, x], 1); h = room(kind); m = y.mean(1)*.5; W = np.stack([fftconvolve(y[:, c]*.6+m, h[:, c]) for c in range(2)], 1)*amount*.7
    if not tail: W = W[:len(y)]
    W[:len(y)] += y; return W
def stretch_to(x, sec): return x[:n(sec)] if len(x) >= n(sec) else np.concatenate([x, np.zeros((n(sec)-len(x),)+x.shape[1:])])
def limit(x, ceiling=-1.2, look=.004, release=.09, over=4):
    """Look-ahead limiter on the true (four times oversampled) peak."""
    up = np.abs(resample_poly(x, over, 1, axis=0)).max(1); m = len(up)//over; pk = up[:m*over].reshape(m, over).max(1); c = db(ceiling); need = np.minimum(1, c/np.maximum(pk, 1e-9)); L = n(look)
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    g = minimum_filter1d(need, 2*L+1); k = np.exp(-1/(release*SR)); g = _rel(g, k); g = uniform_filter1d(g, L); return x[:m]*g[:, None], g
import numba
@numba.njit(cache=True)
def _rel(g, k):
    o = np.empty_like(g); s = 1.0
    for i in range(len(g)): s = g[i] if g[i] < s else g[i]+(s-g[i])*k; o[i] = s
    return o
