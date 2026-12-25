#!/usr/bin/env python3
"""Cuts the game's typeface into letters: every syllable as the outlines of its jamo, exactly where the font puts them.
Run once (needs fonttools and shapely): python3 tools/letters.py > data/letters.json
Noto Sans CJK KR Bold, SIL Open Font Licence. Units: a thousandth of the type size, y up from the baseline."""
import json, sys
from fontTools.ttLib import TTCollection
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import LineString, Polygon, box as rect

SRC = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
font = next(f for f in TTCollection(SRC).fonts if 'KR' in f['name'].getDebugName(1) and 'Mono' not in f['name'].getDebugName(1))
cmap, glyphs, hmtx = font.getBestCmap(), font.getGlyphSet(), font['hmtx']
V = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
UP, FLAT, BOTH = set('ㅏㅐㅑㅒㅓㅔㅕㅖㅣ'), set('ㅗㅛㅜㅠㅡ'), set('ㅘㅙㅚㅝㅞㅟㅢ')

def loops(name):
    pen = DecomposingRecordingPen(glyphs); glyphs[name].draw(pen); out, cur = [], []
    def flat(p0, p1, p2, p3):
        n = max(3, min(12, int((abs(p3[0]-p0[0]) + abs(p3[1]-p0[1])) / 26) + 3))
        for i in range(1, n + 1):
            t = i / n; u = 1 - t; yield tuple(u*u*u*a + 3*u*u*t*b + 3*u*t*t*c + t*t*t*d for a, b, c, d in zip(p0, p1, p2, p3))
    for op, a in pen.value:
        if op == 'moveTo': cur = [a[0]]
        elif op == 'lineTo': cur.append(a[0])
        elif op == 'curveTo': cur += list(flat(cur[-1], *a))
        elif op in ('closePath', 'endPath'):
            q = [(round(x), round(y)) for x, y in cur]; q = [p for i, p in enumerate(q) if p != q[i-1]]
            if len(q) > 2: out.append(q)
    return out

area = lambda l: sum(l[i-1][0]*l[i][1] - l[i][0]*l[i-1][1] for i in range(len(l))) / 2
box = lambda l: (min(p[0] for p in l), min(p[1] for p in l), max(p[0] for p in l), max(p[1] for p in l))
def inside(p, l):
    x, y = p; c = False
    for i in range(len(l)):
        (x1, y1), (x2, y2) = l[i-1], l[i]
        if (y1 > y) != (y2 > y) and x < (x2-x1)*(y-y1)/(y2-y1)+x1: c = not c
    return c

def islands(ls):
    """Outer outlines with their holes."""
    solid = [l for l in ls if area(l) * area(max(ls, key=lambda q: abs(area(q)))) > 0]; out = [[l] for l in solid]
    for h in ls:
        if any(h is l for l in solid): continue
        host = min((o for o in out if inside(h[0], o[0])), key=lambda o: abs(area(o[0])), default=None)
        if host: host.append(h)
    return out

def polys(ls):
    out = []
    for i in islands(ls): p = Polygon(i[0], [h for h in i[1:]]); out.append(p if p.is_valid else p.buffer(0))
    return out
def ink(p, x=None, y=None):
    """How much of the piece a straight line crosses."""
    return p.intersection(LineString([(x, -400), (x, 1300)]) if x is not None else LineString([(-300, y), (1300, y)])).length
def split(p, x=None, y=None):
    q = [p.intersection(rect(-900, -900, x, 1900)), p.intersection(rect(x, -900, 1900, 1900))] if x is not None else [p.intersection(rect(-900, -900, 1900, y)), p.intersection(rect(-900, y, 1900, 1900))]
    return [g for h in q for g in (h.geoms if hasattr(h, 'geoms') else [h]) if g.geom_type == 'Polygon' and g.area > 300]
def neck(p, lo, hi, axis, end):
    """Where two strokes only just touch: the stretch the line crosses least, entered from one end."""
    f = lambda k: ink(p, **{axis: k}); ks = range(lo, hi, 3); w = [(f(k), k) for k in ks]; thin = min(x for x, _ in w if x > 0) if any(x > 0 for x, _ in w) else None
    if thin is None: return None
    ok = [k for x, k in w if x <= thin + 6]; run = [ok[0]]
    for k in ok[1:]:
        if k - run[-1] <= 6: run.append(k)
        elif end == 'high': run = [k]
        else: break
    return run[-1] - 1 if end == 'high' else run[0] + 1

def jamo(ch, ls):
    """[(0 first letter | 1 vowel | 2 last letter, piece)]"""
    P = polys(ls); c = ord(ch) - 0xAC00
    if not 0 <= c < 11172: return [(0, p) for p in P]
    v, t = V[c % 588 // 28], c % 28; r = {}
    def sort(P):
        out = []; B = [p.bounds for p in P]; left = list(range(len(P)))
        def put(i, k): out.append((k, P[i])); left.remove(i)
        stem = 300 if t else 560
        if v not in FLAT:
            for i in list(left):
                x0, y0, x1, y1 = B[i]
                if (x0 > 440 or (v in 'ㅔㅖㅞ' and x0 > 330 and x1 > 560)) and y1 > 700 and y1 - y0 > stem * 0.8: put(i, 1)
        if t:
            for i in list(left):
                x0, y0, x1, y1 = B[i]
                if y1 < 385 and (y0 + y1) / 2 < 250 and (v not in FLAT or i == min(left, key=lambda j: (B[j][1] + B[j][3])) or y1 < 300): put(i, 2)
        if v not in UP:
            lying = [i for i in left if B[i][2] - B[i][0] > 400 and B[i][0] < 260]
            if len(lying) > 1 or (lying and len(left) > 1): put(min(lying, key=lambda i: B[i][1] + B[i][3]), 1)
        out += [(0, P[i]) for i in left]; return out
    def bar(p):
        """Top edge of the long lying stroke of ㅜ ㅠ ㅡ, or of ㅗ ㅛ."""
        ks = [k for k in range(-40, 560, 3) if ink(p, y=k) >= 740]; return ks[-1] + 3 if ks else None
    whole = lambda d: want <= {k for k, _ in d} and (v not in 'ㅔㅖㅞ' or sum(k == 1 for k, _ in d) >= (3 if v == 'ㅞ' else 2) or len(P) > 5)
    want = {0, 1} | ({2} if t else set()); done = sort(P); have = {k for k, _ in done}
    for _ in range(4):
        if whole(done): break
        big = sorted(P, key=lambda p: -p.area); cut = None
        # A last letter that touches what is above it.
        if 2 in want and 2 not in have:
            p = min(P, key=lambda p: p.bounds[1]); y = neck(p, 200, 400, 'y', 'low'); cut = (p, dict(y=y)) if y else None
        elif v in BOTH and 1 in have and 0 not in have or v not in FLAT:
            # The short bar of ㅓ or ㅔ runs into the letter before it.
            p = max(P, key=lambda p: (p.bounds[2] - p.bounds[0]) if p.bounds[3] > 700 else 0); lo, hi = 330, int(p.bounds[2]) - 190; x = neck(p, lo, max(lo + 9, hi), 'x', 'low'); cut = (p, dict(x=x)) if x else None
        else:
            p = max(P, key=lambda p: p.bounds[2] - p.bounds[0] if p.bounds[3] > 560 else 0); y = bar(p)
            if y and v in 'ㅗㅛ':
                w = ink(p, y=y + 9); k = y + 9
                while k < 700 and abs(ink(p, y=k) - w) < 14: k += 3
                y = k - 3
            cut = (p, dict(y=y)) if y else None
        if not cut: break
        P = [q for q in P if q is not cut[0]] + split(cut[0], **cut[1]); done = sort(P); have = {k for k, _ in done}
    return done
def ring(l): q = [(round(x), round(y)) for x, y in list(l.coords)[:-1]]; return [p for i, p in enumerate(q) if p != q[i-1]]
def lines(p):
    from shapely.geometry.polygon import orient
    p = orient(p, 1); return [l for l in [ring(p.exterior), *[ring(h) for h in p.interiors]] if len(l) > 2]

chars = [chr(c) for c in range(0xAC00, 0xAC00 + 11172) if chr(c).encode('cp949', 'ignore') and len(chr(c).encode('euc-kr', 'ignore')) == 2 and chr(c).encode('euc-kr', 'ignore')[0] < 0xC9]
chars += [chr(c) for c in range(0x3131, 0x3164)] + [chr(c) for c in range(0x20, 0x7F)] + [chr(c) for c in range(0xA1, 0x180)] + list('‘’“”…–—·！？，。、￥₩€←→♪')
out = {}
for ch in chars:
    g = cmap.get(ord(ch))
    if not g: continue
    ls = loops(g); out[ch] = [hmtx[g][0], [[r, *[[n for p in l for n in p] for l in lines(q)]] for r, q in sorted(jamo(ch, ls), key=lambda x: x[0])] if ls else []]
json.dump(out, sys.stdout, ensure_ascii=False, separators=(',', ':'))
bad = [c for c in chars if 0xAC00 <= ord(c) < 0xD7A4 and (lambda have, t: not {0, 1} <= have or (t and 2 not in have))({p[0] for p in out[c][1]}, (ord(c)-0xAC00) % 28)]
print(len(out), 'letters;', len(bad), 'not fully cut:', ''.join(bad[:200]), file=sys.stderr)
