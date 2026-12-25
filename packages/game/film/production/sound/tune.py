"""The tune of a spoken line: one pitch for every syllable, from the take and its alignment."""
import json, sys, numpy as np, soundfile as sf
from hear import f0
from tts import ledger, TAKES
def syllables(name, take):
    e = [x for x in ledger() if x['name'] == name and x['take'] == take][0]; a = e['align']; x, sr = sf.read(TAKES/f'{name}.{take}.wav'); t, p = f0(x, sr); out = []; depth = 0
    for c, s, q in zip(a['characters'], a['character_start_times_seconds'], a['character_end_times_seconds']):
        if c == '[': depth = 1
        if not depth and '가' <= c <= '힣': m = (t >= s) & (t < q) & (p > 0); v = p[m]; out.append((c, round(s, 3), round(q, 3), [round(69+12*np.log2(np.median(z)/440), 1) if len(z) else None for z in np.array_split(v, 3)] if len(v) > 2 else None))
        if c == ']': depth = 0
    return out
if __name__ == '__main__':
    for a in sys.argv[1:]:
        n, k = a.rsplit('.', 1); print(a, *[f'{c} {s:.2f}-{q:.2f} {v}' for c, s, q, v in syllables(n, int(k))], sep='\n  ')
