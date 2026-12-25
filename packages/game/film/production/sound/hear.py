"""Listening by measurement: what a take says (Whisper large-v3, on this machine), how high it lies, how it moves, how long it is."""
import sys, os, glob, site, ctypes, numpy as np, soundfile as sf, parselmouth
def f0(x, sr, lo=90, hi=650):
    p = parselmouth.Sound(x, sr).to_pitch_ac(time_step=0.005, pitch_floor=lo, pitch_ceiling=hi); return p.xs(), p.selected_array['frequency']
def trim(x, sr, db=-42):
    n = int(sr*.01); e = np.sqrt(np.convolve(x**2, np.ones(n)/n, 'same')); w = np.flatnonzero(e > e.max()*10**(db/20)); return x[max(0, w[0]-int(.02*sr)):w[-1]+int(.06*sr)]
for q in ('nvidia/cublas/lib/libcublas.so.12', 'nvidia/cublas/lib/libcublasLt.so.12', 'nvidia/cudnn/lib/libcudnn.so.9'):
    for d in site.getsitepackages():
        try: ctypes.CDLL(os.path.join(d, q), ctypes.RTLD_GLOBAL)
        except OSError: pass
_m = None
def _16k(f):
    import librosa; x, sr = sf.read(f); x = x if x.ndim == 1 else x.mean(1); return librosa.resample(np.pad(x, sr//3).astype('f4'), orig_sr=sr, target_sr=16000)
def words(f):
    global _m
    if _m is None:
        from faster_whisper import WhisperModel
        try: _m = WhisperModel('large-v3', device='cuda', compute_type='int8_float16'); list(_m.transcribe(np.zeros(16000, 'f4'), language='ko')[0])
        except Exception as e: print('cpu:', str(e)[:90]); _m = WhisperModel('large-v3', device='cpu', compute_type='int8', cpu_threads=6)
    s, _ = _m.transcribe(_16k(f), language='fr' if 'fr' in os.path.basename(f) else 'ko', beam_size=5, condition_on_previous_text=False, temperature=0); s = list(s)
    return ' '.join(q.text.strip() for q in s), float(np.mean([q.avg_logprob for q in s])) if s else -9
if __name__ == '__main__':
    for pat in sys.argv[1:]:
        for f in sorted(glob.glob(pat)):
            x, sr = sf.read(f); x = x if x.ndim == 1 else x.mean(1); y = trim(x, sr); t, p = f0(y, sr); v = p[p > 0]; tx, lp = words(f)
            h = parselmouth.Sound(y, sr).to_harmonicity_cc(); hv = h.values[h.values > -100]
            fm = parselmouth.Sound(y, sr).to_formant_burg(maximum_formant=5800); fs = [np.nanmedian([fm.get_value_at_time(k, a) for a in t[p > 0]]) for k in (1, 2, 3, 4)] if len(v) else []
            sem = 12*np.log2(v/np.median(v)) if len(v) else [0]
            print(f"{os.path.basename(f):28s} {len(y)/sr:5.2f}s  f0 {np.median(v) if len(v) else 0:4.0f} [{np.percentile(v,5) if len(v) else 0:.0f}-{np.percentile(v,95) if len(v) else 0:.0f}] move {np.std(sem):.1f}st  hnr {np.mean(hv) if len(hv) else 0:4.1f}  F {' '.join(f'{q:.0f}' for q in fs)}  {lp:5.2f} {tx}", flush=True)
