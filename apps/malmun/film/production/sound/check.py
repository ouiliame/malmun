"""What a machine can say about the finished mix: is every clear line still the line, are the unclear ones unclear, are there clicks, does it hold in mono. A person has to do the rest."""
import json, re, numpy as np, soundfile as sf, librosa, difflib
from film import ROOT; import hear; O = ROOT/'out/sound'; R = json.loads((O/'report.json').read_text()); x, sr = sf.read(O/'mix.wav'); hear.words(str(next((ROOT/'sound/takes').glob('h-bread.0.wav')))); p = lambda s: re.sub(r'[^가-힣]', '', s)
def ask(a, z, src=x, lang='ko'):
    y = src[int(max(0, a-.15)*sr):int((z+.2)*sr)].mean(1); y = librosa.resample(np.pad(y, sr//3).astype('f4'), orig_sr=sr, target_sr=16000); s, _ = hear._m.transcribe(y/max(1e-3, np.abs(y).max())*.7, language=lang, beam_size=5, temperature=0, condition_on_previous_text=False); return ' '.join(q.text.strip() for q in s)
ok = 0; k = 0
for a, z, w, m, r in R['lines']:
    want = w.split(': ', 1)[1]; got = ask(a, z, lang='fr' if 'Bonjour' in want else 'ko'); q = difflib.SequenceMatcher(None, p(want) or want, p(got) or got).ratio(); ok += q; k += 1; print(f'{a:6.2f} {q:4.2f}  {want}  ->  {got}')
print(f'clear lines: {ok/k:.2f} alike on average'); mu, _ = sf.read(O/'stem-murmur.wav'); print('unclear, 0 to 6.6 s:', ask(0, 2.6, mu), '|', ask(4.8, 6.5, mu))
d = np.abs(np.diff(x, 2, axis=0)).max(1); hits = np.flatnonzero(d > .5); print('sharp edges (second difference over .5):', sorted({round(float(h)/sr, 2) for h in hits})[:30]); mono = x.mean(1); e = lambda y: 10*np.log10((y**2).mean()+1e-12); print('mono against stereo: %.1f dB' % (e(mono)-(e(x[:, 0])+e(x[:, 1]))/2))
import pyloudnorm; M = pyloudnorm.Meter(sr); st = np.array([M.integrated_loudness(x[int(i*sr):int((i+3)*sr)]) for i in np.arange(0, len(x)/sr-3, .5)]); print('three-second loudness, every two seconds:', [round(float(q), 0) for q in st[::4]])
