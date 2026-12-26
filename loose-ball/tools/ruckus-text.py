"""Draws Ruckus Text, the light cut of Ruckus, for words too small for the fat one.

    python tools/ruckus-text.py fonts/ruckus-text.woff2

Every letter is a round-ended stroke along a path with rounded corners, with the
ball ends of the fat cut on its open curves. Needs shapely, fonttools and brotli.
The two fat cuts come from _tools/ruckus-font.py in joe-ferber-portfolio.
"""
import math, sys
from shapely.affinity import rotate, translate
from shapely.geometry import LineString, Point
from shapely.ops import unary_union
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

HALF, BALL, SIDE, T, B, M = 56, 71, 34, 644, 56, 352

def path(pts, r=0, closed=False):
    """A line through pts with each corner rounded by its radius, or as much of it as fits."""
    n = len(pts); r = [r] * n if isinstance(r, (int, float)) else r; out = []; end = lambda i: not closed and i in (0, n - 1)
    for i, p in enumerate(pts):
        if end(i): out.append(p); continue
        a, c = pts[i - 1], pts[(i + 1) % n]; da, dc = math.dist(p, a), math.dist(p, c); ua, uc = [(a[k] - p[k]) / da for k in (0, 1)], [(c[k] - p[k]) / dc for k in (0, 1)]
        half = math.acos(max(-1, min(1, ua[0] * uc[0] + ua[1] * uc[1]))) / 2; room = min(da * (1 if end(i - 1) else .5), dc * (1 if end((i + 1) % n) else .5)); q = min(r[i] / math.tan(half), room) if r[i] else 0
        if q < 1: out.append(p); continue
        s, e, k = [p[j] + ua[j] * q for j in (0, 1)], [p[j] + uc[j] * q for j in (0, 1)], 4 / 3 * math.tan((math.pi - 2 * half) / 4) * math.tan(half)
        c1, c2 = [s[j] - ua[j] * q * k for j in (0, 1)], [e[j] - uc[j] * q * k for j in (0, 1)]
        out += [tuple((1 - t) ** 3 * s[j] + 3 * (1 - t) ** 2 * t * c1[j] + 3 * (1 - t) * t * t * c2[j] + t ** 3 * e[j] for j in (0, 1)) for t in [u / 14 for u in range(15)]]
    return LineString(out + out[:1] if closed else out)

ink = lambda *lines: unary_union([l.buffer(HALF, 12) for l in lines])
line = lambda *p: LineString(p)
ends = lambda *p: unary_union([Point(q).buffer(BALL, 16) for q in p])
dot = lambda x, y, r=72: Point(x, y).buffer(r, 16)
stem = line((0, B), (0, T)); G = {}
G['A'] = ink(path([(0, B), (135, T), (255, T), (390, B)], 60), line((55, 215), (335, 215)))
G['B'] = ink(stem, path([(0, T), (300, T), (300, 365), (0, 365)], 140), path([(0, 365), (335, 365), (335, B), (0, B)], 150))
G['C'] = ink(path([(335, 500), (335, T), (0, T), (0, B), (335, B), (335, 200)], 165)) | ends((335, 500), (335, 200))
G['D'] = ink(path([(0, B), (0, T), (350, T), (350, B)], [12, 12, 185, 185], True))
G['E'] = ink(path([(300, T), (0, T), (0, B), (300, B)], 60), line((0, M), (255, M)))
G['F'] = ink(path([(300, T), (0, T), (0, B)], 60), line((0, 335), (245, 335)))
G['G'] = ink(path([(340, 510), (340, T), (0, T), (0, B), (340, B), (340, 325), (215, 325)], [0, 165, 165, 165, 165, 12, 0])) | ends((340, 510))
G['H'] = ink(stem, line((345, B), (345, T)), line((0, M), (345, M)))
G['I'] = ink(stem)
G['J'] = ink(path([(265, T), (265, B), (0, B), (0, 215)], 135)) | ends((0, 215))
G['K'] = ink(stem, line((325, T), (20, 320)), line((110, 415), (335, B)))
G['L'] = ink(path([(0, T), (0, B), (285, B)], 50))
G['M'] = ink(path([(0, B), (0, T), (225, 290), (450, T), (450, B)], 18))
G['N'] = ink(path([(0, B), (0, T), (360, B), (360, T)], 14))
G['O'] = ink(path([(0, B), (0, T), (375, T), (375, B)], 190, True))
G['P'] = ink(stem, path([(0, T), (330, T), (330, 285), (0, 285)], 165))
G['Q'] = G['O'] | ink(line((235, 205), (385, 40)))
G['R'] = G['P'] | ink(line((165, 285), (335, B)))
G['S'] = ink(path([(320, 530), (320, T), (0, T), (0, M), (320, M), (320, B), (0, B), (0, 170)], 140)) | ends((320, 530), (0, 170))
G['T'] = ink(line((0, T), (350, T)), line((175, T), (175, B)))
G['U'] = ink(path([(0, T), (0, B), (350, B), (350, T)], 175))
G['V'] = ink(path([(0, T), (190, B), (380, T)], 24))
G['W'] = ink(path([(0, T), (125, B), (275, 500), (425, B), (550, T)], 20))
G['X'] = ink(line((0, T), (345, B)), line((345, T), (0, B)))
G['Y'] = ink(path([(0, T), (180, 320), (360, T)], 12), line((180, 320), (180, B)))
G['Z'] = ink(path([(0, T), (325, T), (0, B), (325, B)], 20))
G['0'] = ink(path([(0, B), (0, T), (320, T), (320, B)], 160, True))
G['1'] = ink(path([(0, 520), (150, T), (150, B)], 14), line((10, B), (290, B)))
G['2'] = ink(path([(0, 515), (0, T), (315, T), (315, 370), (0, B), (320, B)], [0, 150, 150, 110, 14, 0])) | ends((0, 515))
G['3'] = ink(path([(0, 530), (0, T), (305, T), (305, 358), (125, 358)], 140), path([(125, 358), (320, 358), (320, B), (0, B), (0, 170)], 145)) | ends((0, 530), (0, 170))
G['4'] = ink(path([(250, B), (250, T), (0, 200), (340, 200)], 12))
G['5'] = ink(path([(300, T), (15, T), (15, 400), (320, 400), (320, B), (0, B), (0, 165)], [0, 20, 20, 160, 160, 110, 0])) | ends((0, 165))
G['6'] = ink(path([(300, 560), (300, T), (0, T), (0, B), (320, B), (320, 385), (0, 385)], [0, 85, 160, 160, 160, 160, 0])) | ends((300, 556))
G['9'] = rotate(G['6'], 180, origin=(160, 350))
G['7'] = ink(path([(0, T), (320, T), (115, B)], 24))
G['8'] = ink(path([(15, 365), (15, T), (305, T), (305, 365)], 140, True), path([(0, 365), (0, B), (320, B), (320, 365)], 150, True))
G['.'] = dot(0, 72); G[','] = dot(0, 72) | ink(line((12, 60), (-28, -62))).buffer(-14); G[':'] = dot(0, 72) | dot(0, 440); G[';'] = G[','] | dot(0, 440)
G['!'] = dot(0, 72) | ink(line((0, 290), (0, T))); G['?'] = ink(path([(0, 520), (0, T), (300, T), (300, 385), (145, 385), (145, 270)], [0, 145, 145, 130, 60, 0])) | dot(145, 72) | ends((0, 520))
G["'"] = ink(line((0, 520), (0, T))); G['"'] = G["'"] | translate(G["'"], 160); G['-'] = ink(line((0, 330), (190, 330))); G['+'] = ink(line((0, 330), (300, 330)), line((150, 180), (150, 480)))
G['/'] = ink(line((0, 20), (230, 690))); G['('] = ink(path([(130, 740), (0, 560), (0, 140), (130, -40)], 190)); G[')'] = rotate(G['('], 180, origin=(65, 350))
G['%'] = ink(line((60, B), (400, T))) | (dot(70, 540, 125).difference(dot(70, 540, 42))) | (dot(390, 160, 125).difference(dot(390, 160, 42)))
G['&'] = ink(path([(360, B), (60, 480), (60, T), (270, T), (270, 460), (0, 290), (0, B), (260, B), (370, 270)], [0, 60, 100, 100, 90, 110, 130, 130, 0]))

def draw(shape):
    pen = TTGlyphPen(None)
    for poly in (shape.geoms if hasattr(shape, 'geoms') else [shape]) if shape else []:
        for k, ring in enumerate([poly.exterior, *poly.interiors]):
            c = list(ring.coords)[:-1]; c = c[::-1] if ring.is_ccw == (k == 0) else c
            pen.moveTo(tuple(map(round, c[0]))); [pen.lineTo(tuple(map(round, q))) for q in c[1:]]; pen.closePath()
    return pen.glyph()

names, glyphs, widths = {32: 'space', 160: 'space'}, {'.notdef': draw(G['O']), 'space': draw(None)}, {'.notdef': (500, 0), 'space': (215, 0)}
digit = max(G[c].bounds[2] - G[c].bounds[0] for c in '0123456789') + 2 * SIDE # every digit is as wide as the others, so clocks do not jitter
for ch, shape in G.items():
    x0, _, x1, _ = shape.bounds; full = digit if ch.isdigit() else x1 - x0 + 2 * SIDE; left = (full - (x1 - x0)) / 2; n = 'u%04X' % ord(ch)
    glyphs[n] = draw(translate(shape, left - x0).simplify(1)); widths[n] = (round(full), round(left)); names[ord(ch)] = n
    if ch.isalpha(): names[ord(ch.lower())] = n
names[0x2019] = names[ord("'")]; names[0x2013] = names[ord('-')]
f = FontBuilder(1000, isTTF=True); f.setupGlyphOrder(list(glyphs)); f.setupCharacterMap(names); f.setupGlyf(glyphs); f.setupHorizontalMetrics(widths); f.setupHorizontalHeader(ascent=800, descent=-160)
f.setupNameTable(dict(familyName='Ruckus Text', styleName='Regular', uniqueFontIdentifier='Ruckus Text 1', fullName='Ruckus Text', version='Version 1.0', psName='RuckusText-Regular')); f.setupOS2(sTypoAscender=800, sTypoDescender=-160, sTypoLineGap=0, usWinAscent=800, usWinDescent=160, sCapHeight=700, sxHeight=700); f.setupPost()
pair = lambda a, b, v: f'pos {names[ord(a)]} {names[ord(b)]} {v};'
f.addOpenTypeFeatures('feature kern {' + ''.join(pair(*k) for k in [('L', 'T', -80), ('L', 'Y', -80), ('L', 'V', -60), ('T', 'A', -55), ('A', 'T', -55), ('A', 'Y', -45), ('A', 'V', -45), ('V', 'A', -45), ('Y', 'A', -50), ('P', 'A', -45), ('F', 'A', -45), ('T', 'O', -25), ('Y', 'O', -25), ('P', '.', -90), ('T', '.', -90), ('Y', '.', -80), ('F', '.', -90), ('7', '.', -50)]) + '} kern;')
f.font.flavor = 'woff2'; f.save(sys.argv[1])
