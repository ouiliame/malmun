"""Voices: how big the head is, how old the throat, and how much of a sentence can be understood."""
import numpy as np, soundfile as sf, parselmouth
from parselmouth.praat import call
from scipy.signal import resample_poly, stft, istft
from scipy.ndimage import uniform_filter1d, gaussian_filter1d
from fractions import Fraction
from dsp import *
from hear import f0 as pitch
from tts import TAKES
def load(name, a=None, b=None):
    """A take at 48 kHz without the silence round it; a and b cut it in seconds of the raw take."""
    x, sr = sf.read(TAKES/f'{name}.wav'); x = x if x.ndim == 1 else x.mean(1); x = x[int((a or 0)*sr):int(b*sr) if b else None]; x = resample_poly(x, 160, 147); x = hp(x, 70); m = np.sqrt(uniform_filter1d(x**2, n(.012))); w = np.flatnonzero(m > m.max()*db(-38)); return fade(x[max(0, w[0]-n(.012)):w[-1]+n(.05)], .003, .03)
def size(x, k):
    """A smaller head by k: pitch and formants go up together, as when a child says it. No vocoder is in the way."""
    if abs(k-1) < .002: return x
    q = Fraction(1/k).limit_denominator(200); return resample_poly(x, q.numerator, q.denominator)
def throat(x, formants=1.0, semitones=0.0, length=1.0, spread=1.0):
    s = parselmouth.Sound(x, SR); _, p = pitch(x, SR, 70, 700); v = p[p > 0]
    if not len(v): return size(x, 1/length) if length != 1 else x
    return call(s, 'Change gender', 70, 700, formants, float(np.median(v)*2**(semitones/12)), spread, length).values[0]
def length(x, k): return x if abs(k-1) < .01 else throat(x, 1.0, 0.0, k)
def follow(x, points):
    """Gives a line another line's tune: points = [(second in x, new second, midi)]. Used once: she says it as her mother did."""
    s = parselmouth.Sound(x, SR); m = call(s, 'To Manipulation', .005, 75, 600); P = call('Create PitchTier', 'p', 0, s.duration); D = call('Create DurationTier', 'd', 0, s.duration)
    for a, _, q in points:
        if q: call(P, 'Add point', a, 440*2**((q-69)/12))
    for (a, u, _), (b, v, _) in zip(points, points[1:]): k = float(np.clip((v-u)/(b-a), .4, 2.4)); call(D, 'Add point', a+.0005, k); call(D, 'Add point', b-.0005, k)
    call([m, P], 'Replace pitch tier'); call([m, D], 'Replace duration tier'); return call(m, 'Get resynthesis (overlap-add)').values[0]
def murk(x, u, body=620.0, seed=0):
    """What a small child hears. u is 0 (tune and loudness, exactly those of the line, and nothing else) to 1 (the line itself), one number or one for every sample.
    The shape of the mouth is flattened frame by frame until only the pitch is left; hiss and clicks go; then they come back in the order in which a child gets them: vowels, then the soft consonants, then the sharp ones."""
    u = np.full(len(x), float(u)) if np.ndim(u) == 0 else np.interp(np.linspace(0, 1, len(x)), np.linspace(0, 1, len(u)), u); X = np.concatenate([x, np.zeros(2048)]); W, H = 1536, 192; f, tt, Z = stft(X, SR, nperseg=W, noverlap=W-H, nfft=4096); M = np.abs(Z)+1e-7; U = np.interp(tt*SR, np.arange(len(u)), u)
    C = np.fft.irfft(np.log(M), axis=0); q = int(.0017*SR); w = np.zeros(C.shape[0]); w[:q] = 1; w[-q+1:] = 1; w[:q] *= .5+.5*np.cos(np.pi*np.arange(q)/q); w[-q+1:] = w[1:q][::-1]; E = np.fft.rfft(C*w[:, None], axis=0).real
    t, p = pitch(x, SR, 70, 700); on = np.interp(tt, t, gaussian_filter1d((p > 0).astype(float), 2)) if len(t) else np.zeros(len(tt)); loud = np.log(np.sqrt((M**2).sum(0))+1e-6); tone = -np.log(1+(f/body)**2.6)[:, None]*1.0; tone = tone-np.log(np.sqrt((np.exp(2*tone)).sum(0)))
    ref = loud-np.log(1); plain = tone+gaussian_filter1d(ref, 5)[None, :]+np.log(np.clip(on, .03, 1))[None, :]*1.6
    vow = np.clip((U-.12)/.5, 0, 1); con = np.clip((U-.35)/.65, 0, 1); high = np.clip((f-1800)/2500, 0, 1)[:, None]; mix = vow[None, :]*(1-high)+con[None, :]*high; mix = mix*on[None, :]+con[None, :]*(1-on[None, :]); G = np.exp(np.clip((1-mix)*(plain-E), -9, 3.0)); _, y = istft(Z*G, SR, nperseg=W, noverlap=W-H, nfft=4096); y = y[:len(x)]; full = np.clip((u-.97)/.03, 0, 1)
    # Below a fifth of understanding it is not even a mouth any more: a hum with the pitch and the swell of the line, made from nothing else.
    hum = tune_only(x, t, p, body); a = np.clip((u-.03)/.24, 0, 1); a = a*a*(3-2*a); return (y*(1-full)+x*full)*np.sqrt(a)+hum*np.sqrt(1-a)
def tune_only(x, t, p, body=620.0):
    T = np.arange(len(x))/SR; v = p > 0
    if v.sum() < 4: return lp(x, 300, 4)*.5
    c = np.interp(T, t[v], gaussian_filter1d(np.log2(p[v]), 1.5)); f0 = 2**c; on = np.clip(blur(np.interp(T, t, v.astype(float)), n(.014)), 0, 1); e = np.sqrt(np.maximum(0, blur(lp(x, 2500)**2, n(.022)))); ph = 2*np.pi*np.cumsum(f0)/SR
    y = sum(np.sin(k*ph+.7*k)/(1+(k*f0/(body*.72))**2.4)*(1 if k > 1 else .9) for k in range(1, 9)); return y/np.sqrt((y**2).mean())*e*on**1.5
def level(x, target=-20.0):
    """To one loudness, by its louder half."""
    e = uniform_filter1d(x**2, n(.05)); g = e > np.percentile(e, 60); r = np.sqrt(e[g].mean()); return x*db(target)/max(r, 1e-6)
