"""Things that touch things. All made here, but for four beds from ElevenLabs (a class, a breakfast, a noodle shop, clapping) and the chewing and breathing."""
import numpy as np, soundfile as sf
from scipy.signal import resample_poly, fftconvolve
from dsp import *
from tts import TAKES
def fx(name, a=0, b=None, mono=True):
    x, sr = sf.read(TAKES/f'fx-{name}.wav'); x = x[int(a*sr):int(b*sr) if b else None]; x = resample_poly(x, 160, 147, axis=0); return x.mean(1) if mono and x.ndim == 2 else x
def thump(f, sec=.2, t60=.09, seed=0, drop=.35): t = np.arange(n(sec))/SR; return np.sin(2*np.pi*np.cumsum(f*(1+drop*np.exp(-t/.018)))/SR)*np.exp(-6.9*t/t60)*np.minimum(1, t/.0012)
def grains(sec, rate, lo, hi, seed=0, size=.004, shape=None):
    """Many small clicks: paper, gravel, rain, frying."""
    r = rng(seed); y = np.zeros(n(sec)+n(size)*3); m = r.poisson(rate*sec)
    for u in r.uniform(0, 1, m):
        a = 1 if shape is None else np.interp(u, [q[0] for q in shape], [q[1] for q in shape])
        if a <= 0: continue
        s = size*r.uniform(.4, 1.8); f = np.exp(r.uniform(np.log(lo), np.log(hi))); L = n(s); t = np.arange(L)/SR; i = n(u*sec); g = np.sin(2*np.pi*f*t+r.uniform(0, 6.28))*np.exp(-t/(s*.25))*a*r.lognormal(0, .7); k = min(L, len(y)-i); y[i:i+k] += g[:k]
    return y

# ---------- feet: her weight is in the pitch of the thump ----------
def step(kind, age=5, run=False, seed=0, hard=.6):
    r = rng(seed); big = np.clip((age-4)/22, 0, 1); f = (150-82*big)*r.uniform(.94, 1.06); v = lambda: r.uniform(.8, 1.2)
    if kind == 'bare':                                                                  # a small sole on boards: slap, board, nothing sharp
        y = thump(f, .16, .06)*.8+modes(.16, [214*v(), 338*v(), 505*v(), 760*v()], [.45, .3, .2, .1], [.07, .05, .04, .03], seed); s = lp(noise(.05, seed), 1900)*env(.05, .0015, .009)*.9; y[:len(s)] += s; p = lp(hp(noise(.03, seed+3), 500), 2600)*env(.03, .004, .008)*.22; i = n(.045); y[i:i+len(p)] += p
    elif kind == 'snow':
        y = np.zeros(n(.32)); c = grains(.2, 700, 900, 5200, seed, .006, [(0, .2), (.2, 1), (.6, .8), (1, 0)])*.09; c2 = bp(noise(.2, seed), 350, 1500)*np.interp(np.arange(n(.2))/SR, [0, .03, .1, .2], [0, 1, .5, 0])*.3; y[:len(c)] += c[:len(y)]; y[:len(c2)] += c2; y += np.pad(thump(f*.8, .2, .05)*.35, (0, n(.32)-n(.2)))
    elif kind == 'leaves':
        y = step('street', age, run, seed, 1.0); y = np.pad(y, (0, max(0, n(.3)-len(y)))); c = grains(.24, 260, 1300, 6200, seed, .006, [(0, .6), (.25, 1), (1, 0)])*.16; y[:len(c)] += c[:len(y)]
    elif kind == 'heel':                                                                # leather: heel, then sole
        y = np.zeros(n(.3)); a = thump(f*1.25, .12, .05)*.55+modes(.12, [620*v(), 1130*v(), 1980*v()], [.5, .35, .16], [.03, .022, .015], seed); y[:len(a)] += a; b = lp(noise(.05, seed), 2400)*env(.05, .002, .012)*.32; i = n(.075 if not run else .04); y[i:i+len(b)] += b; g = grains(.1, 120, 2000, 7000, seed, .002)*.03; y[n(.06):n(.06)+len(g)] += g[:len(y)-n(.06)]
    else:                                                                               # rubber on paving, grit under it
        y = np.zeros(n(.26)); a = thump(f*1.1, .15, .05)*.75; y[:len(a)] += a; b = bp(noise(.07, seed), 260, 2300)*env(.07, .002, .014)*.6; y[:len(b)] += b; g = grains(.13, 190, 1800, 7500, seed, .0025, [(0, 1), (.4, .5), (1, 0)])*.05; y[n(.012):n(.012)+len(g)] += g[:len(y)-n(.012)]
        if run: t = lp(noise(.03, seed+1), 1500)*env(.03, .003, .007)*.35; i = n(.07); y[i:i+len(t)] += t
    return y*hard
def claws(sec, rate=13, seed=0):
    r = rng(seed); y = np.zeros(n(sec)+n(.05)); t = 0
    while t < sec: c = modes(.03, [2300*r.uniform(.85, 1.2), 3900*r.uniform(.9, 1.15)], [.6, .35], [.012, .008], int(t*999))+thump(230, .03, .02)*.35; i = n(t); y[i:i+len(c)] += c*r.uniform(.4, 1); t += (1/rate)*r.choice([.7, 1.3, 1.0, 1.0])
    return y
def jingle(sec=.5, times=(0, .07, .16), seed=2, f=3150):
    y = np.zeros(n(sec+.6)); r = rng(seed)
    for q in times: c = modes(.55, [f*r.uniform(.995, 1.005), f*1.51, f*2.27, f*2.9], [1, .5, .3, .15], [.42, .3, .18, .1], int(q*999)+seed); i = n(q); y[i:i+len(c)] += c[:len(y)-i]*r.uniform(.4, 1)
    return y

# ---------- paper, card, wood ----------
def flick(seed=0, big=.5):
    """A strip lets itself down on its hinge."""
    r = rng(seed); L = r.uniform(.05, .1); f = 1100*r.uniform(.7, 1.7)*(1.3-big*.7); y = bp(noise(L+.08, seed), f*.6, f*4.5)*np.interp(np.arange(n(L+.08))/SR, [0, L*.7, L, L+.08], [0, .5, 1, 0])**1.8; g = grains(L+.06, 260, 1500, 8000, seed, .002)*.10; m = min(len(y), len(g)); y[:m] += g[:m]; return y
def tap(seed=0, f=420): r = rng(seed); return modes(.09, [f*r.uniform(.85, 1.2), f*2.3, f*3.9], [.8, .4, .2], [.035, .02, .012], seed)+lp(noise(.09, seed), 3200)*env(.09, .0006, .005)*.5
def slap(seed=0): y = bp(noise(.16, seed), 500, 6500)*env(.16, .001, .013)*1.0; y += np.pad(thump(170, .1, .04)*.5, (0, n(.16)-n(.1))); g = grains(.1, 260, 2000, 9000, seed, .002, [(0, 1), (1, 0)])*.09; y[:len(g)] += g[:len(y)]; return y
def card(size=.4, seed=0):
    """A letter of thick card lands on wood. size in metres."""
    f = 78/size**.62; return modes(.4, [f, f*1.62, f*2.31, f*3.6, f*5.1], [1, .7, .5, .28, .14], [.13, .1, .07, .05, .03], seed)*np.minimum(1, np.arange(n(.4))/SR/.001)+np.pad(lp(noise(.04, seed), 2600)*env(.04, .0006, .006)*1.1, (0, n(.4)-n(.04)))
def knuckle(p=311.1, seed=0): return modes(.22, [p, p*2.42, p*3.9, p*.5], [1, .42, .18, .4], [.09, .05, .025, .07], seed)*np.minimum(1, np.arange(n(.22))/SR/.0008)+np.pad(lp(noise(.02, seed), 3000)*env(.02, .0005, .004)*.8, (0, n(.22)-n(.02)))
def hinge(sec=.55, f0=370, f1=740, seed=0):
    """Stick and slip, on its way up to a note."""
    t = np.arange(n(sec))/SR; r = rng(seed); f = np.interp(t, [0, sec*.55, sec], [f0, f1*.98, f1])*(1+.012*(lambda a: np.interp(t, a, r.normal(0, 1, len(a))))(np.arange(0, sec+.05, .02))); ph = np.cumsum(f)/SR; saw = 2*(ph % 1)-1; slow = np.clip(np.sin(2*np.pi*np.cumsum(np.interp(t, [0, sec], [46, 17]))/SR), 0, 1)**3; y = fftconvolve(bp(saw*(slow*.75+.25), 300, 5200), modes(.08, [740, 1480, 2210, 3050], [1, .7, .5, .3], [.05, .04, .03, .02]))[:len(t)]; return y/np.abs(y).max()*np.interp(t, [0, .05, sec*.8, sec], [0, 1, .7, 0])
def roll(sec, turns, seed=0):
    """An oval letter rolling on wood, with its limp, slower and slower. turns: [(share, turns so far)]."""
    t = np.arange(n(sec))/SR; a = np.interp(t/sec, [q[0] for q in turns], [q[1] for q in turns]); v = np.gradient(a, 1/SR); v = v/max(v.max(), 1e-9); limp = .30+.7*np.clip(np.cos(4*np.pi*a), 0, 1)**4; w = noise(sec, seed); y = (bp(w, 130, 520)*.9+bp(w, 520, 1700)*.35*v)*limp*(v**.7+.05); r = rng(seed); k = 0
    for i in np.flatnonzero(np.diff(np.floor(2*a)) > 0): c = card(.12, k)[:n(.12)]*.55*(.35+.65*v[i]); y[i:i+len(c)] += c[:len(y)-i]; k += 1
    return y*np.interp(t, [0, .04, sec-.01, sec], [0, 1, 1, .7])

# ---------- metal ----------
def coin(p=1975.5, sec=.9, seed=0, hard=.6): return modes(sec, [p, p*1.004, p*2.33, p*3.71, p*5.2], [1, .6, .5*hard, .35*hard, .2*hard], [.7, .6, .35, .2, .1], seed)*np.minimum(1, np.arange(n(sec))/SR/.0006)
def coinspin(sec, p=1975.5, sharp=.55, seed=0, more=.1):
    """A coin on its edge: a hum that falls to its note while the rim strikes faster and faster, then flat."""
    N = n(sec+more); t = np.arange(N)/SR; g = np.clip(t/sec, 0, 1); rate = 15+46*g**3.2; s = p*2**(sharp*(1-g**1.5)/12); ph = 2*np.pi*np.cumsum(s)/SR; amp = np.interp(g, [0, .06, .55, .94, 1], [0, .55, .8, .62, 0])*(t < sec+.002); hit = (np.sin(np.pi*np.cumsum(rate)/SR)**2)**7; y = (np.sin(ph)+.5*np.sin(2.33*ph)+.32*np.sin(3.71*ph)+.12*np.sin(5.2*ph))*(hit*.85+.15)*amp; y += bp(noise(sec+more, seed), 2500, 9000)*hit*amp*.10; return y
def pan_lid(seed=0): return modes(.7, [412, 655, 1080, 1730, 2600], [1, .7, .5, .3, .15], [.5, .35, .25, .15, .1], seed)
def latch(seed=0): a = modes(.12, [820, 1900, 3300], [.8, .6, .3], [.04, .03, .02], seed)+lp(noise(.12, seed), 4000)*env(.12, .0005, .004); y = np.zeros(n(.3)); y[:len(a)] += a*.6; y[n(.085):n(.085)+len(a)] += a; return y
def shopbell(p=1975.5, sec=1.6): y = np.zeros(n(sec+.3)); [(lambda i, c: y.__setitem__(slice(i, i+len(c)), y[i:i+len(c)]+c[:len(y)-i]))(n(q), modes(sec, [p, p*1.007, p*2.41, p*3.87], [1, .7, .4, .2], [1.2, 1.0, .5, .3], k)*a) for k, (q, a) in enumerate([(0, 1), (.13, .55), (.24, .7), (.41, .3)])]; return y

# ---------- water, air, cloth ----------
def bubble(f, sec=.09, up=.5): t = np.arange(n(sec))/SR; return np.sin(2*np.pi*np.cumsum(f*(1+up*t/sec))/SR)*np.exp(-t/(sec*.3))*np.minimum(1, t/.001)
def splash(seed=0, big=1.0):
    r = rng(seed); y = np.zeros(n(1.1)); w = bp(noise(.5, seed), 500, 6500)*env(.5, .006, .07)*.7; y[:len(w)] += w
    for q in np.sort(r.exponential(.16, int(34*big))):
        if q < 1.0: b = bubble(np.exp(r.uniform(np.log(420), np.log(2400))), r.uniform(.02, .09), r.uniform(.1, .7))*r.uniform(.1, .5); i = n(q+.02); y[i:i+len(b)] += b[:len(y)-i]
    return y
def drop(p=987.8, seed=0): b = bubble(p*.86, .16, .32); y = np.zeros(n(.4)); y[n(.012):n(.012)+len(b)] += b; y[:n(.012)] += bp(noise(.012, seed), 1500, 8000)*env(.012, .0005, .003)*.4; return y
def rain(sec, seed=0, heavy=.6, stereo=True):
    def one(s): return bp(noise(sec, s), 900, 9500)*.045*heavy+lp(noise(sec, s+1), 500)*.02*heavy+stretch_to(grains(sec, 340*heavy, 900, 7000, s, .004), sec)*.05
    return np.stack([one(seed), one(seed+50)], 1)
def wind(sec, seed=0, f=420, gust=.5):
    t = np.arange(n(sec))/SR; r = rng(seed); a_ = np.arange(0, sec+.6, .5); m = np.interp(t, a_, 1+gust*r.normal(0, .5, len(a_))); return np.stack([bp(noise(sec, seed+c), 90, f*2)*m*.5+bp(noise(sec, seed+c+9), f, f*6)*m**2*.08 for c in (0, 1)], 1)
def waves(sec, seed=0, at=.35): t = np.arange(n(sec))/SR; e = .25+.75*np.exp(-((t-sec*at)/(.33*sec))**2); return np.stack([(bp(noise(sec, seed+c), 200, 1800)*.5+hp(noise(sec, seed+c+5), 2500)*.10*e)*e for c in (0, 1)], 1)
def cloth(sec=.35, seed=0): t = np.arange(n(sec))/SR; return bp(noise(sec, seed), 500, 4200)*np.sin(np.pi*t/sec)**1.5*(.7+.3*np.sin(2*np.pi*9*t+seed))*.35
def whoosh(sec, lo=300, hi=3200, seed=0, peak=.7):
    t = np.arange(n(sec))/SR/sec; w = noise(sec, seed); e = np.interp(t, [0, peak, 1], [0, 1, 0])**2.2; return (bp(w, lo, lo*3)*.7+bp(w, hi*.4, hi*1.6)*e*.5)*e
def gull(seed=0, f=1250):
    r = rng(seed); y = np.zeros(n(1.5)); q = 0
    for k in range(r.integers(2, 5)): L = r.uniform(.16, .3); t = np.arange(n(L))/SR; g = f*r.uniform(.93, 1.05)*(1+.35*np.sin(np.pi*t/L)**.7-.15*t/L); ph = 2*np.pi*np.cumsum(g)/SR; c = (np.sin(ph)+.6*np.sin(2*ph)+.4*np.sin(3*ph))*np.sin(np.pi*t/L)**.8*(1-.1*k); i = n(q); y[i:i+len(c)] += c[:len(y)-i]*.3; q += L+r.uniform(.03, .1)
    return y
def horn(sec=2.4, p=123.5): t = np.arange(n(sec))/SR; return sum(np.sin(2*np.pi*p*k*t*(1+.002*np.sin(2*np.pi*.7*t))+k)/k**1.2 for k in range(1, 9))*np.interp(t, [0, .3, sec-.7, sec], [0, 1, .9, 0])*.3
def bird(seed=0): r = rng(seed); y = np.zeros(n(.8)); [(lambda i, c: y.__setitem__(slice(i, i+len(c)), y[i:i+len(c)]+c))(n(k*.11+r.uniform(0, .02)), np.sin(2*np.pi*np.cumsum(np.linspace(a, b, n(.06)))/SR)*np.hanning(n(.06))*.3) for k, (a, b) in enumerate(r.uniform(3200, 5600, (5, 2)))]; return y
def train(sec, seed=0): t = np.arange(n(sec))/SR; return lp(noise(sec, seed), 180)*.9*(1+.4*np.sin(2*np.pi*7.2*t))+bp(noise(sec, seed+1), 1500, 2600)*.03
def belly(seed=0): t = np.arange(n(.55))/SR; f = 95+45*np.sin(2*np.pi*3.1*t)+20*np.sin(2*np.pi*7.7*t+1); return lp(np.sin(2*np.pi*np.cumsum(f)/SR)*(.5+.5*np.sin(2*np.pi*23*t)**2), 420)*np.sin(np.pi*t/.55)
def lungs(sec=.42, seed=0, f=1500): """Air going into a small chest."""; t = np.arange(n(sec))/SR/sec; w = noise(sec, seed); return (bp(w, f*.7, f*1.5)*.6+bp(w, f*2, f*3.2)*.35+bp(w, f*4, f*6)*.12)*np.interp(t, [0, .55, .9, 1], [0, 1, .5, 0])**1.3
