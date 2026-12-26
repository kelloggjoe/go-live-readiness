"""python textures.py <out folder> [grass|rest]: makes the ground and concrete textures.
Every image tiles. *_color is what it says; *_normal holds the normal in red and green and height in blue."""
import sys, os
import numpy as np
from PIL import Image
rng = np.random.default_rng(4)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def noise(n, size, seed, power=1.6):
    """Tiling noise: random waves no longer than 1/size of the tile, scaled 0 to 1."""
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((n, n))); k = np.hypot(*np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n))
    a = np.fft.ifft2(f * np.where(k < size, 0, 1 / np.maximum(k, 1) ** power) * np.exp(-(k / (n * .35)) ** 2)).real; lo, hi = np.percentile(a, [1, 99]); return np.clip((a - lo) / (hi - lo), 0, 1)
def normal(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength; l = np.sqrt(dx * dx + dy * dy + 1)
    return np.stack([-dx / l * .5 + .5, dy / l * .5 + .5, h], -1)  # image rows run down, green points up
def save(a, path, q=86): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(path, quality=q, method=6); print(path, os.path.getsize(path) // 1024, 'KB')
def tint(h, *stops):
    xs = [s[0] for s in stops]; return np.stack([np.interp(h, xs, [int(s[1][i:i + 2], 16) / 255 for s in stops]) for i in (0, 2, 4)], -1)

def grass(out, n=1024, size=.7):
    """Looks straight down on real blades: 26,000 of them, wrapped so the picture tiles."""
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); V, F, C = [], [], []; N = 26000
    x, z = rng.random(N) * size, rng.random(N) * size; a = rng.random(N) * 2 * np.pi; lean = rng.uniform(.25, 1.25, N); L = rng.uniform(.022, .05, N); w = rng.uniform(.0011, .0021, N); g = rng.random(N); dry = rng.random(N) < .07
    for i in range(N):
        d = np.array([np.cos(a[i]), np.sin(a[i])]); s = np.array([-d[1], d[0]]) * w[i]; p = np.array([x[i], z[i]]); quad = []
        for t in (0, .4, .75, 1):
            r = L[i] * np.sin(lean[i] * t) ; h = L[i] * np.cos(lean[i] * t * .8) * t; c = p + d * r * t; k = 1 - t ** 2 * .92; quad.append(((*(c - s * k), h), (*(c + s * k), h)))
        col = np.array([.16, .34, .055]) * (.62 + .7 * g[i]) if not dry[i] else np.array([.42, .38, .16])
        col = col * [1 + .5 * (g[i] - .5), 1, 1]
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                if not (-.06 < x[i] + ox < size + .06 and -.06 < z[i] + oy < size + .06): continue
                b = len(V); V += [(q[0] + ox, q[1] + oy, q[2]) for e in quad for q in e]; F += [(b + j * 2, b + j * 2 + 1, b + j * 2 + 3, b + j * 2 + 2) for j in range(3)]; C += [col * (.35 + .65 * t) for t in (0, .4, .75, 1) for _ in (0, 1)]
    me = bpy.data.meshes.new('g'); me.from_pydata(V, [], F); at = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([np.array(C), np.ones((len(C), 1))], 1).astype(np.float32).ravel()); me.shade_smooth()
    o = bpy.data.objects.new('g', me); sc = bpy.context.scene; sc.collection.objects.link(o)
    soil = bpy.data.meshes.new('s'); soil.from_pydata([(-1, -1, 0), (2, -1, 0), (2, 2, 0), (-1, 2, 0)], [], [(0, 1, 2, 3)]); so = bpy.data.objects.new('s', soil); sc.collection.objects.link(so)
    def mat(kind):
        m = bpy.data.materials.new(kind); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o_ = t.nodes.new('ShaderNodeOutputMaterial'); link = t.links.new
        if kind in ('leaf', 'soil'):
            b = t.nodes.new('ShaderNodeBsdfDiffuse'); link(b.outputs[0], o_.inputs[0])
            if kind == 'leaf': c = t.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'c'; link(c.outputs[0], b.inputs[0])
            else: b.inputs[0].default_value = (.035, .03, .014, 1)
        else:
            e = t.nodes.new('ShaderNodeEmission'); link(e.outputs[0], o_.inputs[0]); q = t.nodes.new('ShaderNodeNewGeometry'); cx = t.nodes.new('ShaderNodeCombineXYZ'); 
            flip = t.nodes.new('ShaderNodeVectorMath'); flip.operation = 'SCALE'; bf = t.nodes.new('ShaderNodeMath'); bf.operation = 'MULTIPLY_ADD'; bf.inputs[1].default_value = -2; bf.inputs[2].default_value = 1; link(q.outputs['Backfacing'], bf.inputs[0]); link(q.outputs['Normal'], flip.inputs[0]); link(bf.outputs[0], flip.inputs['Scale'])
            s = t.nodes.new('ShaderNodeSeparateXYZ'); link(q.outputs['Normal'], s.inputs[0]); p = t.nodes.new('ShaderNodeSeparateXYZ'); link(q.outputs['Position'], p.inputs[0])
            for i in range(2): m_ = t.nodes.new('ShaderNodeMath'); m_.operation = 'MULTIPLY_ADD'; m_.inputs[1].default_value = m_.inputs[2].default_value = .5; link(s.outputs[i], m_.inputs[0]); link(m_.outputs[0], cx.inputs[i])
            d = t.nodes.new('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[1].default_value = .05; link(p.outputs[2], d.inputs[0]); link(d.outputs[0], cx.inputs[2]); link(cx.outputs[0], e.inputs[0])
        return m
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = size; cam.location = (size / 2, size / 2, 1); sc.collection.objects.link(cam); sc.camera = cam
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1)
    sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = False; sc.render.resolution_x = sc.render.resolution_y = n; sc.cycles.max_bounces = 3; sc.render.image_settings.file_format = 'PNG'
    def shoot(leaf, ground, path, samples, view):
        o.data.materials.clear(); o.data.materials.append(leaf); so.data.materials.clear(); so.data.materials.append(ground); sc.cycles.samples = samples; sc.view_settings.view_transform = view; sc.render.filepath = path; bpy.ops.render.render(write_still=True); return np.array(Image.open(path).convert('RGB')) / 255.
    tmp = out + '/_tmp.png'; col = shoot(mat('leaf'), mat('soil'), tmp, 24, 'Standard'); m = mat('nor'); nor = shoot(m, m, tmp, 4, 'Raw'); os.unlink(tmp)
    save(col, f'{out}/grass_color.webp', 84); save(nor, f'{out}/grass_normal.webp', 84); print('mean', col.mean((0, 1)), nor.mean((0, 1)))

def rest(out, n=1024):
    y, x = np.mgrid[0:n, 0:n] / n; a, b, c = noise(n, 2, 1), noise(n, 12, 2), noise(n, 60, 3, 1.0)
    # Concrete, 3 m: board marks from the formwork, tie holes, water stains, small pits.
    board = (x * 6) % 1; seam = step(.012, .0, np.minimum(board, 1 - board)); lift = step(.004, .0, np.minimum(y, 1 - y)); pits = step(.93, .99, c) ; tie = sum(step(.012, .008, np.hypot((x - cx + .5) % 1 - .5, (y - cy + .5) % 1 - .5)) for cx in (.25, .75) for cy in (.2, .7))
    h = .6 + .1 * a + .1 * b + .06 * c - .35 * seam - .3 * lift - .3 * pits - .5 * tie; streak = noise(n, 20, 7)[0:1].repeat(n, 0) * step(0, .7, y) ; tone = .52 + .16 * (a - .5) + .1 * (b - .5) + .05 * (c - .5) - .12 * seam - .1 * lift - .2 * pits - .25 * tie - .12 * streak * a
    save(np.stack([tone * 1.0, tone * .985, tone * .95], -1), f'{out}/concrete_color.webp', 80); save(normal(np.clip(h, 0, 1), 5), f'{out}/concrete_normal.webp', 82)
    # Paving, 2.4 m: slabs laid in a running bond on a sand bed, each a little different, edges chipped.
    rows, cols = 6, 4; r = np.floor(y * rows).astype(int); fx = x * cols + (r % 2) * .5; k = np.floor(fx).astype(int) % cols; id_ = r * cols + k; ex, ey = np.minimum(fx % 1, 1 - fx % 1) / cols, np.minimum(y * rows % 1, 1 - y * rows % 1) / rows
    chip = (b - .5) * .007 + step(.75, 1, a) * step(.02, .0, np.maximum(ex, ey)) * .01; edge = np.minimum(ex, ey) - chip; slab = step(.0025, .009, edge); rr = np.random.default_rng(9); lvl = rr.uniform(-.1, .1, 64)[id_]; tx, ty = rr.uniform(-.1, .1, 64)[id_], rr.uniform(-.1, .1, 64)[id_]
    h = slab * (.6 + lvl * .6 + tx * (fx % 1 - .5) + ty * (y * rows % 1 - .5) + .05 * c + .08 * (b - .5)) + (1 - slab) * (.12 + .1 * c); tone = slab * (.5 + lvl * .7 + .1 * (a - .5) + .09 * (c - .5)) + (1 - slab) * (.2 + .1 * c)
    save(np.stack([tone * 1.03, tone, tone * .93], -1), f'{out}/paving_color.webp', 80); save(normal(np.clip(h, 0, 1), 7), f'{out}/paving_normal.webp', 82)
    # Earth, 1.5 m: crumbs, buried stones, fine roots.
    pts = rr.random((70, 2)); rad = rr.uniform(.006, .034, 70); st = np.zeros((n, n)); sid = np.zeros((n, n))
    for (px, py), q in zip(pts, rad): d = np.hypot((x - px + .5) % 1 - .5, ((y - py + .5) % 1 - .5) * 1.35) / (q * (1 + .5 * (b - .5))); t = np.sqrt(np.clip(1 - d * d, 0, 1)); sid = np.where(t > st, q * 30, sid); st = np.maximum(st, t)
    crumb = noise(n, 30, 11, 1.1); h = np.clip(.3 + .3 * crumb + .15 * b + st * .35, 0, 1); soil = tint(.25 + .55 * crumb + .2 * a, (0, '1d120a'), (.5, '4a3220'), (1, '7a583a')); stone = tint(.3 + .4 * c + .3 * (sid % 1), (0, '6d645a'), (1, 'a89c8c')); m = step(.05, .3, st)[..., None]
    save(soil * (1 - m) + stone * m, f'{out}/soil_color.webp', 82); save(normal(h, 6), f'{out}/soil_normal.webp', 82)

if __name__ == '__main__':
    os.makedirs(sys.argv[1], exist_ok=True)
    for f in sys.argv[2:] or ['grass', 'rest']: globals()[f](sys.argv[1])
