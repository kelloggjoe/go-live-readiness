"""Makes the small files the game loads first. Run after tools/players.py or tools/textures.py, or after swapping a texture.

    python3 tools/pack.py            needs numpy and Pillow

models/<kit>.json  ->  models/<kit>.bin       the same model at under half the download, see unpack() in src/people.js
textures, models   ->  <folder>/first/*.webp  half-size pictures, shown until the full ones are here
"""
import base64, glob, gzip, json, os, struct, sys
import numpy as np
from PIL import Image

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
raw = lambda s, t: np.frombuffer(base64.b64decode(s), t)
STEP = 4  # positions are kept to a quarter of a millimetre


def zigzag(v):
    v = v.astype(np.int64); return np.where(v < 0, -2 * v - 1, 2 * v).astype(np.uint32)


def column(v):  # each value as its difference from the last one, low bytes together and then high bytes
    z = zigzag(np.diff(v.astype(np.int64), prepend=0)); assert z.max() < 65536; return (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()


def pack(kit):
    d = json.load(open(f'models/{kit}.json')); n = d['count']; out = []
    index = raw(d['index'], '<u4' if d['wide'] else '<u2'); out.append(column(index.astype(np.int64)) if not d['wide'] else column(index & 0xffff) + column(index >> 16))
    uv = raw(d['uv'], '<u2').reshape(n, 2); out += [wrapped(uv[:, k]) for k in range(2)]
    out.append(raw(d['part'], 'u1').tobytes()); skin, weight = raw(d['skin'], 'u1').reshape(n, 4), raw(d['weight'], 'u1').reshape(n, 4)
    out += [skin[:, k].tobytes() for k in range(4)] + [weight[:, k].tobytes() for k in range(4)]
    first = None
    for f in d['faces']:
        p = np.round(raw(f['position'], '<i2').reshape(n, 4)[:, :3] / STEP).astype(int); q = raw(f['normal'], 'i1').reshape(n, 4)[:, :3].astype(int)
        for k in range(3): out.append(column(p[:, k] - (0 if first is None else first[0][:, k])))
        for k in range(3): out.append(((q[:, k] - (0 if first is None else first[1][:, k])) & 255).astype(np.uint8).tobytes())
        first = first or (p, q)
    head = {k: d[k] for k in ('parts', 'bones', 'scale', 'count', 'pieces', 'wide')} | {'step': STEP, 'corners': len(index), 'faces': [{'joints': f['joints']} for f in d['faces']]}
    h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4)
    body = gzip.compress(struct.pack('<I', len(h)) + h + b''.join(out), 9, mtime=0); open(f'models/{kit}.bin', 'wb').write(body); print(kit, len(body) // 1024, 'KB')


def wrapped(v):  # differences that go round past 65535, which 16-bit sums undo by themselves
    z = zigzag(np.diff(v.astype(np.int64), prepend=0).astype(np.int16)); return (z & 255).astype(np.uint8).tobytes() + (z >> 8).astype(np.uint8).tobytes()


def first(path, quality):
    folder, name = os.path.split(path); os.makedirs(f'{folder}/first', exist_ok=True); im = Image.open(path)
    im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(f'{folder}/first/{name}', quality=quality, method=6); print(f'{folder}/first/{name}', os.path.getsize(f'{folder}/first/{name}') // 1024, 'KB')


for kit in ('soccer', 'football'): pack(kit)
for f in sorted(glob.glob('textures/*.webp') + glob.glob('models/*.webp')):
    if 'soil' not in f: first(f, 72 if 'normal' in f else 76)
