"""The film as sound sees it: the edit list, what every shot says happened in it, and where things are in the picture."""
import json, os, pathlib, numpy as np
from dsp import *
ROOT = pathlib.Path(__file__).resolve().parent.parent; EDIT = pathlib.Path(os.environ.get('FILM_EDIT', ROOT.parent/'edit.json')); SHOTS = pathlib.Path(os.environ.get('FILM_OUT', ROOT/'out'))/'shots'; B = .6
BUSES = ['voices', 'murmur', 'score', 'foley', 'town']
class Film:
    def __init__(s, edit=EDIT):
        s.edit = json.loads(pathlib.Path(edit).read_text()); s.start, s.inn, s.len, s.log, s.marks, s.notes = {}, {}, {}, {}, {}, []; t = 0
        for x in s.edit:
            k = x['shot']; t -= x.get('over', 0)/60; s.start[k] = t; s.inn[k] = x.get('in', 0); s.len[k] = x['out']-s.inn[k]; t += s.len[k]; d = SHOTS/k
            s.log[k] = json.loads((d/'sounds.json').read_text()) if (d/'sounds.json').exists() else []; s.marks[k] = json.loads((d/'marks.json').read_text()) if (d/'marks.json').exists() else []
        for l in s.log.values():
            for x in l:
                if not isinstance(x.get('more'), dict): x['path'], x['more'] = x.get('more'), {}
        s.end = t; s.N = n(t)+n(.05); s.bus = {b: np.zeros((s.N, 2)) for b in BUSES}; s.send = np.zeros((s.N+n(5), 2)); s.brass = np.zeros((s.N, 2)); s.dips = []; s.cuts = []; s.quiet = []; s.heard = []; s.clear = []; s.sheet = []
    def has(s, k): return k in s.start
    def at(s, k, sec=0.0): return s.start[k]+sec-s.inn[k]
    def out(s, k): return s.start[k]+s.len[k]
    def ev(s, k, *ids, who=None, text=None, nth=0, default=None):
        """The second of the shot at which something was logged; default if the shot does not say."""
        q = [x['t'] for x in s.log.get(k, []) if (x['id'] in ids or any(i.endswith('*') and x['id'].startswith(i[:-1]) for i in ids)) and (who is None or who in str(x.get('who'))) and (text is None or text in str(x.get('text')))]; return q[nth] if len(q) > nth else default
    def frame(s, k, sec): m = s.marks.get(k) or []; return m[max(0, min(len(m)-1, int(round(sec*60))))] if m else None
    def where(s, k, sec, who=None, at=None, text=None):
        """(pan, metres): from the head in the picture, a label in the picture, or the place in the world."""
        f = s.frame(k, sec); p, d = None, None
        if not f: return 0.0, 3.0
        who = 'me' if who in ('me', 'child') else who; h = f['people'].get(who) if who else None
        if h and h['head']: p = h['head'][0]
        if p is None and text:
            for l in f['labels']:
                if l['text'] == text and l['at']: p = l['at'][0]; break
        if at: d = float(np.dist(at, f['eye'])) if hasattr(np, 'dist') else float(np.linalg.norm(np.array(at)-np.array(f['eye'])))
        elif h: d = float(np.clip(.95/max(h['h'], .05), .4, 60))
        return float(np.clip((p or 0)*.72, -.95, .95)), d if d is not None else 3.0
    def cut(s, t): s.cuts.append(t)
    def put(s, bus, t, x, gain=0.0, pan_=0.0, room_=None, wet_=.35, through=False, far=None, label=None):
        """Lays a sound down. Nothing that began before a silence is heard in it or after it. gain in dB. through: not cut by a silence."""
        x = np.asarray(x, float); y = pan(x, pan_) if x.ndim == 1 and np.ndim(pan_) == 0 else panmove(x, pan_) if x.ndim == 1 else x.copy(); y = y*db(gain)
        if far: y = lp(y, float(np.clip(15000/(1+far/14), 900, 15000)), 1)
        if room_: y = wet(y, room_, wet_)
        for a, z in s.quiet:
            if a-.004 <= t < z-.004 and not through: s.notes.append(f'{label or "a sound"} at {t:.2f} falls into a silence and is left out'); return
        i = n(t)
        if i < 0: y = y[-i:]; i = 0
        for c in sorted(s.cuts):
            if t < c-.001 and i+len(y) > n(c) and not through: y = y[:max(0, n(c)-i)]; y = fade(y, 0, .006); break
        y = y[:max(0, s.N-i)]; s.bus[bus][i:i+len(y)] += y
        if label: s.sheet.append((round(t, 3), bus, label))
