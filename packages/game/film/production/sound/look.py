"""The mix as a picture: each stem's loudness and the whole spectrum, with the shots marked. look.py [from] [to]"""
import json, sys, numpy as np, soundfile as sf, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
from film import ROOT, BUSES; O = ROOT/'out/sound'; a, z = (float(q) for q in (sys.argv[1:3] if len(sys.argv) > 2 else (0, 1e9))); R = json.loads((O/'report.json').read_text()); x, sr = sf.read(O/'mix.wav'); z = min(z, len(x)/sr); W = max(18, min(60, (z-a)*1.1)) if z-a < 30 else 40
fig, ax = plt.subplots(2, 1, figsize=(W, 11), sharex=True, gridspec_kw=dict(height_ratios=[1, 1.4])); c = dict(voices='#cf4a22', murmur='#e0a080', score='#2b5fd9', foley='#222222', town='#4a9a6a')
for b in BUSES:
    y, _ = sf.read(O/f'stem-{b}.wav'); y = y[int(a*sr):int(z*sr)]; h = 960; m = len(y)//h; e = 10*np.log10((y[:m*h]**2).reshape(m, h, 2).mean((1, 2))+1e-9); ax[0].plot(a+np.arange(m)*h/sr, e, color=c[b], lw=1.4, label=b)
ax[0].set_ylim(-75, -5); ax[0].legend(loc='lower left', ncol=5); ax[0].grid(alpha=.3); m = x[int(a*sr):int(z*sr)].mean(1); ax[1].specgram(m+1e-7*np.random.randn(len(m)), NFFT=4096, Fs=sr, noverlap=3072, xextent=(a, z), vmin=-135, vmax=-35, cmap='magma'); ax[1].set_yscale('log'); ax[1].set_ylim(60, 14000)
for k, (t, l) in R['shots'].items():
    if a <= t <= z: [q.axvline(t, color='#888', lw=.8) for q in ax]; ax[0].text(t+.02, -8, k, fontsize=8)
for i, (t, _, w, *_) in enumerate(R['lines']):
    if a <= t <= z: ax[0].text(t, -70+(i % 3)*3, w.split(':')[0], fontsize=7, color='#cf4a22')
plt.tight_layout(); plt.savefig(O/'look.png', dpi=70)
