#!/usr/bin/env python3
"""Draws syllables with their jamo in three colours, to check the cutting: letters_sheet.py OUT.png 빵먹고싶어..."""
import json, sys, os
from PIL import Image, ImageDraw
d = json.load(open(os.path.join(os.path.dirname(__file__), '../data/letters.json'))); t = sys.argv[2]; S = 90; C = 16
im = Image.new('RGB', (C * S, -(-len(t) // C) * S), '#fff6df'); g = ImageDraw.Draw(im)
for i, ch in enumerate(t):
    for p in d[ch][1]:
        f = lambda l: [(i % C * S + 8 + l[k] * .08, i // C * S + 74 - l[k+1] * .08) for k in range(0, len(l), 2)]
        g.polygon(f(p[1]), fill=['#17353a', '#cf4a22', '#2f7a63'][p[0]])
        for h in p[2:]: g.polygon(f(h), fill='#fff6df')
im.save(sys.argv[1])
