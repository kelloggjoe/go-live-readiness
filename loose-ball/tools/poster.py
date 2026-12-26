"""Turns a cut-out of a player into the title poster: flat inks, halftone dots and a ring.

    python3 tools/poster.py cutout.png images/poster.webp

cutout.png is a square render of one player on transparency. Needs numpy, scipy and Pillow.
"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

RED, BLUE, JET, NAVY, WHITE = [np.array(c, float) for c in ((245, 34, 50), (23, 92, 255), (9, 11, 16), (16, 29, 69), (255, 255, 255))]
S = 2200                                  # drawn at twice the size it is saved at
CX, CY, R = 1180, 1270, 850               # the disc
src = Image.open(sys.argv[1]).convert('RGBA')
box = src.getbbox(); src = src.crop(box)
scale = 1990 / src.height if len(sys.argv) < 4 else float(sys.argv[3]) / src.height
src = src.resize((round(src.width * scale), round(src.height * scale)), Image.LANCZOS)
a = np.zeros((S, S, 4)); im = np.asarray(src, float) / 255
x0, y0 = CX - src.width // 2 + 10, S - 18 - src.height
sx, ex, sy = max(0, x0), min(S, x0 + src.width), max(0, y0)
a[sy:S - 18, sx:ex] = im[sy - y0:, sx - x0:ex - x0]
rgb, A = a[..., :3], a[..., 3] > .5
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
lum = nd.gaussian_filter(r * .35 + g * .5 + b * .15, 1.5)
red = nd.gaussian_filter(((r > 2.7 * g) & (r > 2.2 * b) & (r > .16) & A).astype(float), 3) > .5
pale = nd.gaussian_filter(((np.minimum(np.minimum(r, g), b) > .42) & A).astype(float), 3) > .5
skin = A & ~red & ~pale


def level(mask, lo=4, hi=96):             # spread one part's own tones over the full range
    l, h = np.percentile(lum[mask], [lo, hi]); return np.clip((lum - l) / (h - l), 0, 1)


def dots(tone, pitch, angle=0.0):          # True where a dot of this darkness (0 to 1) covers the paper
    y, x = np.mgrid[0:S, 0:S].astype(float); c, s = np.cos(angle), np.sin(angle); u, v = (x * c + y * s) / pitch, (y * c - x * s) / pitch
    u = u + .5 * (np.floor(v) % 2); du, dv = u % 1 - .5, v % 1 - .5
    return np.hypot(du, dv) < .62 * np.sqrt(np.clip(tone, 0, 1))


out = np.zeros((S, S, 4)); yy, xx = np.mgrid[0:S, 0:S].astype(float); d = np.hypot(xx - CX, yy - CY)


def ink(mask, colour): out[mask, :3] = colour; out[mask, 3] = 255


ink((d < R + 62) & (d > R + 28), WHITE); disc = d < R; ink(disc, BLUE)
ink(disc & dots(np.clip((yy - CY + 290) / 1500, 0, .72), 33), NAVY)
line = 11; ink(nd.distance_transform_edt(~A) < line, JET)
P = 22
face = skin & (yy < y0 + src.height * .16) & (np.abs(xx - np.median(xx[A & (yy < y0 + src.height * .08)])) < src.height * .07)  # its own tones and finer dots
t = level(face, 6, 92); ink(face, BLUE); ink(face & dots((.4 - t) * 2.6, 15), JET); ink(face & (t < .2), JET); ink(face & dots((t - .5) * 3.4, 15, .4), WHITE); ink(face & (t > .72), WHITE)
skin &= ~face
t = level(skin, 3, 97); ink(skin, BLUE); ink(skin & dots((.36 - t) * 3.2, P), JET); ink(skin & (t < .1), JET); ink(skin & dots((t - .56) * 3.4, P, .4), WHITE); ink(skin & (t > .83), WHITE)
t = level(red, 2, 98); ink(red, RED); ink(red & dots((.4 - t) * 2.6, P), JET); ink(red & (t < .1), JET)
t = level(pale, 3, 90); ink(pale & A, WHITE); ink(pale & A & dots((.5 - t) * 2.4, P), BLUE); ink(pale & A & (t < .08), JET)
# Ink lines wherever a dark crease or the edge between two parts runs.
fine = nd.gaussian_filter(lum, 3) - nd.gaussian_filter(lum, 9); ink(A & (fine < np.where(skin | face, -.016, -.034)), JET)
parts = red * 1 + pale * 2; edge = np.hypot(nd.sobel(parts.astype(float), 0), nd.sobel(parts.astype(float), 1)) > 0; ink(A & nd.binary_dilation(edge, iterations=3), JET)
img = Image.fromarray(out.astype('uint8')); w = np.asarray(img, float); w[..., :3] *= w[..., 3:] / 255
half = w.reshape(S // 2, 2, S // 2, 2, 4).mean((1, 3)); half[..., :3] /= np.maximum(half[..., 3:] / 255, 1e-6)
Image.fromarray(np.clip(half, 0, 255).astype('uint8')).save(sys.argv[2], quality=88, method=6)
