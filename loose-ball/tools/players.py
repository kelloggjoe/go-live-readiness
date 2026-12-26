"""python players.py <mpfb2 checkout> <work folder> <soccer|football> <out folder>
Builds the game's players: parts at three levels of detail, one texture atlas and bone weights."""
import sys, os, json, base64; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drape import *
from mathutils import kdtree, noise
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt

FACES = [ATHLETE,
  {'african-male-young': 1, 'universal-male-young-maxmuscle-averageweight': .6, 'universal-male-young-averagemuscle-minweight': .4, 'proportions/male-young-maxmuscle-minweight-idealproportions': .7},
  {'asian-male-young': .6, 'caucasian-male-young': .4, 'universal-male-young-averagemuscle-averageweight': .6, 'universal-male-young-maxmuscle-minweight': .4, 'proportions/male-young-averagemuscle-averageweight-idealproportions': .4}]
PARTS = ['skin', 'jersey', 'shorts', 'socks', 'boots', 'hair', 'eyes', 'helmet', 'gloves', 'mask', 'hat', 'band', 'sole']
BONES = ['hips', 'spine', 'chest', 'neck', 'head', 'shL', 'elL', 'wrL', 'shR', 'elR', 'wrR', 'hipL', 'knL', 'anL', 'hipR', 'knR', 'anR']
def bone_of(n):
    side = {'l': 0, 'r': 3}.get(n[-1], 0) if n[-2:-1] == '_' else 0
    for k, b in {'pelvis': 0, 'Root': 0, 'spine_01': 1, 'spine': 2, 'clavicle': 2, 'neck': 3, 'head': 4}.items():
        if n.startswith(k): return b
    if n.startswith('upperarm'): return 5 + side
    if n.startswith('lowerarm'): return 6 + side
    if n.startswith('thigh'): return 11 + side
    if n.startswith('calf'): return 12 + side
    if n.startswith(('foot', 'ball')): return 13 + side
    return 7 + side
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def fbm(P, scale, octaves=3):
    return np.array([noise.fractal(Vector(p) * scale, 1.0, 2.0, octaves) for p in P])

def curl(h, V, J):
    """Relaxed hands: bends each finger at its joints."""
    V = V.copy(); idx = {b: i for i, b in enumerate(h.bones)}
    for s in 'lr':
        across = J[f'{s}-finger-2-1'] - J[f'{s}-finger-5-1']; across /= np.linalg.norm(across)
        tip, root = J[f'{s}-finger-3-4'], J[f'{s}-finger-3-1']
        sg = min((1, -1), key=lambda q: (rot(across * q, .5) @ (tip - root))[1])
        for n, f in enumerate(['index', 'middle', 'ring', 'pinky']):
            M = np.eye(4); prev = None
            for k, a in ((1, .32 + n * .05), (2, .5), (3, .35)):
                p = J[f'{s}-finger-{n + 2}-{k}']; R = np.eye(4); r = rot(across * sg, a); R[:3, :3] = r; R[:3, 3] = p - r @ p; M = M @ R
                w = sum(h.W[:, idx[f'{f}_0{j}_{s}']] for j in range(k, k + 1))[:, None]
                V0 = V if prev is None else V; V = V0 * (1 - w) + ((h_src[s] @ M[:3, :3].T) + M[:3, 3]) * w if w.any() else V
    return V

def bodyshape(h, mix):
    global h_src
    V, J = h.shape(mix); h_src = {'l': V.copy(), 'r': V.copy()}
    return curl(h, V, J), J

def hairline(P, J):
    c = np.array([0, 0, .035]); az = np.abs(np.degrees(np.arctan2(P[:, 0], P[:, 2] - c[2]))); e = J['l-eye'][1]
    return P[:, 1] - np.interp(az, [0, 25, 48, 62, 80, 100, 125, 150, 180], e + np.array([.068, .07, .06, .034, .03, .012, -.03, -.075, -.082]))

class Part:
    """name, palette slot, dense mesh and target triangle counts."""
    def __init__(s, name, slot, V, F, tris, uv=None, scale=1.0, morph='body', fold=None):
        s.name, s.slot, s.V, s.F, s.tris, s.uv, s.scale, s.morph, s.fold = name, slot, np.asarray(V, float), [list(map(int, f)) for f in F], tris, uv, scale, morph, fold

def sub(V, F, keep):
    F = np.asarray(F)[keep]; u = np.unique(F); m = np.full(len(V), -1); m[u] = range(len(u)); return V[u], m[F]

def tube(path, r, seg=8, closed=False):
    path = np.asarray(path, float); n = len(path); V, F = [], []; up = np.array([0, 1, 0.01])
    for i in range(n):
        t = path[(i + 1) % n if closed else min(i + 1, n - 1)] - path[i - 1 if closed else max(i - 1, 0)]; t /= np.linalg.norm(t)
        a = np.cross(t, up); a = a / np.linalg.norm(a) if np.linalg.norm(a) > .05 else np.array([1., 0, 0]); b = np.cross(a, t)
        for k in range(seg): q = k / seg * 2 * np.pi; V.append(path[i] + (a * np.cos(q) + b * np.sin(q)) * r)
    for i in range(n if closed else n - 1):
        for k in range(seg): j = (i + 1) % n; F.append([i * seg + k, i * seg + (k + 1) % seg, j * seg + (k + 1) % seg, j * seg + k])
    return np.array(V), F
def merge(*ms):
    V, F = [], []; n = 0
    for v, f in ms: V.append(v); F += [[i + n for i in q] for q in f]; n += len(v)
    return np.concatenate(V), F

def lathe(profile, seg=40):
    V, F = [], []
    for r, y in profile:
        for k in range(seg): a = k / seg * 2 * np.pi; V.append([r * np.sin(a), y, r * np.cos(a)])
    for i in range(len(profile) - 1):
        for k in range(seg): F.append([i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k])
    return np.array(V), F

def boot(h, V, J):
    """A football boot shaped on the foot itself, with a stiff sole plate and studs."""
    o = mesh_obj('boot', V, h.F[h.FG == 'helper-tights']); cut(o, [((0, .098, 0), (0, 1, -.25)), ((0.02, 0, 0), (-1, 0, 0))], (.2, .03, .05))
    apply_mod(o, 'SUBSURF', levels=1, render_levels=1); P, N = verts(o), normals(o); P = P + N * .006
    P[:, 1] = np.where(P[:, 1] < .02, .004 + P[:, 1] * .4, P[:, 1]); set_verts(o, P); hem(o, .008, .003)
    F = [list(p.vertices) for p in o.data.polygons]; P = verts(o)
    c = np.array([J['l-ankle'][0], 0, 0]); ring = P[P[:, 1] < .03]; ctr = ring.mean(0); ang = np.arctan2(ring[:, 0] - ctr[0], ring[:, 2] - ctr[2]); out = []
    for a in np.linspace(-np.pi, np.pi, 28, endpoint=False):
        d = np.array([np.sin(a), 0, np.cos(a)]); k = np.abs(np.angle(np.exp(1j * (ang - a)))) < .3; r = ((ring - ctr) @ d)[k].max() if k.any() else .03; out.append(ctr + d * (r + .001))
    out = np.array(out); SV, SF = [], []
    for y, g in ((.014, 1), (.004, 1.01), (-.004, .97)): SV += [ctr * [1, 0, 1] + (p - ctr) * [g, 0, g] + [0, y, 0] for p in out]
    for i in range(2):
        for k in range(28): SF.append([i * 28 + k, (i + 1) * 28 + k, (i + 1) * 28 + (k + 1) % 28, i * 28 + (k + 1) % 28])
    SV.append(ctr * [1, 0, 1] + [0, -.004, 0]); SF += [[56 + k, 84, 56 + (k + 1) % 28] for k in range(28)]; ms = [(np.array(SV), SF)]
    z0, z1 = out[:, 2].min(), out[:, 2].max()
    for u, w in ((.12, .017), (.3, .014), (.62, .028), (.78, .03), (.93, .012)):
        for e in ((-1, 1) if w > .013 else (0,)):
            z = z0 + (z1 - z0) * u; k = np.abs(out[:, 2] - z) < .03; x = out[k, 0].mean() + e * w
            v, f = lathe([(.0085, -.003), (.0065, -.015), (.0001, -.016)], 8); ms.append((v + [x, 0, z], [q[::-1] for q in f]))
    return (P, F), merge(*ms)

def helmet(J):
    c = np.array([0, J['l-eye'][1] + .018, .022]); V, F, m = [], [], {}
    n, seg = 26, 48; R = np.array([.128, .143, .152])
    def inside(d):  # face opening and neck line
        x, y, z = d; return (z > .32 and y < .3 - .1 * abs(x) and abs(x) < .72 and y > -1) or y < -.62 - .14 * z
    for i in range(n + 1):
        for k in range(seg):
            a, b = i / n * np.pi * .86, k / seg * 2 * np.pi; d = np.array([np.sin(a) * np.sin(b), np.cos(a), np.sin(a) * np.cos(b)])
            r = R * (1 + .05 * step(.1, .7, -d[1]) * step(-.2, .5, d[2])); V.append(c + d * r); m[(i, k)] = d
    for i in range(n):
        for k in range(seg):
            q = [(i, k), (i + 1, k), (i + 1, (k + 1) % seg), (i, (k + 1) % seg)]
            if not inside(sum(m[x] for x in q) / 4): F.append([x[0] * seg + x[1] for x in q])
    V, F = sub(np.array(V), F, np.ones(len(F), bool)); o = mesh_obj('hel', V, F)
    apply_mod(o, 'SMOOTH', factor=.5, iterations=4); hem(o, .0, .012); V, F = verts(o), [list(p.vertices) for p in o.data.polygons]
    bars = []
    for y, zf, w, tilt in ((.012, .172, .118, 0), (-.03, .19, .12, 0), (-.075, .192, .108, 0), (-.105, .165, .11, .02)):
        t = np.linspace(-1, 1, 21); bars.append(tube([c + [np.sin(a * 1.45) * w * .99, y + tilt * abs(a), .02 + (zf - .02) * max(np.cos(a * 1.45), 0) ** .8] for a in t], .0048, 6))
    for x in (-.032, .032): bars.append(tube([c + [x, y, z] for y, z in ((.012, .166), (-.03, .183), (-.075, .185), (-.105, .158))], .0045, 6))
    strap = tube([c + [np.sin(a) * .1, -.098 - .02 * np.cos(a), .015 + np.cos(a) * .085] for a in np.linspace(-1.5, 1.5, 15)], .007, 6)
    return (V, F), merge(*bars), strap

def hat(J):
    """A bent felt wizard hat: a real brim, a crease and a drooping tip."""
    y0 = J['l-eye'][1] + .062; prof = [(.108, 0), (.112, .012), (.2, .006), (.215, .012), (.212, .02), (.13, .03), (.116, .05), (.108, .09), (.09, .16), (.066, .24), (.043, .32), (.022, .39), (.004, .43)]
    V, F = lathe(prof, 36); t = np.clip(V[:, 1] / .43, 0, 1); a = np.arctan2(V[:, 0], V[:, 2]); r = np.hypot(V[:, 0], V[:, 2])
    V[:, 1] += (r > .15) * (.014 * np.cos(2 * a) - .012); bend = t ** 2.2; V[:, 2] -= bend * .14; V[:, 0] += bend * .05; V[:, 1] -= bend * .05
    V *= 1 + .02 * np.sin(V[:, 1:2] * 60) * (t[:, None] > .15); V[:, [0, 2]] *= [1, 1.14]; o = mesh_obj('hat', V + [0, y0, .02], F); set_verts(o, V + [0, y0, .02]); apply_mod(o, 'SUBSURF', levels=1, render_levels=1)
    b, bf = lathe([(.128, .026), (.132, .03), (.123, .062), (.118, .062)], 36); b[:, 2] *= 1.14
    return (verts(o), [list(p.vertices) for p in o.data.polygons]), (b + [0, y0, .02], bf)

def build(repo, work, kit, out):
    h = Human(repo); shapes = [bodyshape(h, f) for f in FACES]; V, J = shapes[0]; fb = kit == 'football'
    body = h.F[h.FG == 'body']; suit = h.F[h.FG == 'helper-tights']; Bt = h.FT[h.FG == 'body']; C = V[body].mean(1)
    arm, leg = J['l-elbow'] - J['l-shoulder'], J['l-knee'] - J['l-upper-leg']; along = lambda P, a, d: (P * [np.sign(1), 1, 1] - a) @ d / (d @ d)
    A = np.abs(C[:, 0]); M = C.copy(); M[:, 0] = A; at = along(M, J['l-shoulder'], arm); fore = along(M, J['l-elbow'], J['l-hand'] - J['l-elbow']); lt = along(M, J['l-upper-leg'], leg)
    is_arm = (at > .3) & (A > .22) & (C[:, 1] > .7); hand = is_arm & (fore > .97); head = (C[:, 1] > 1.485) & (A < .125)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.engine = 'CYCLES'; parts = []
    def skinpart(name, keep, tris, scale=1.):
        parts.append(Part(name, 'skin', *sub(V, body, keep), tris, scale=scale))
    skinpart('head', head, (3000, 850, 170), 2.7); skinpart('arms', is_arm & ~hand, (620, 200, 60), .9); skinpart('hands', hand, (1300, 260, 48), 1.0)
    skinpart('legs', (lt > (.75 if fb else .55)) & (C[:, 1] > .38) & (A < .3) & (C[:, 1] < .8), (640, 220, 60), .85)
    e = np.isin(h.FG, ['helper-l-eye', 'helper-r-eye']); parts.append(Part('eyes', 'eyes', *sub(V, h.F[e], V[h.F[e]].mean(1)[:, 2] > J['l-eye'][2] - .002), (150, 60, 16), scale=1.6))
    gV, gF = sub(V, body, is_arm & (fore > .86)); o = mesh_obj('g', gV, gF); set_verts(o, verts(o) + normals(o) * .007); hem(o, .01, .004); parts.append(Part('gloves', 'gloves', verts(o), [p.vertices for p in o.data.polygons], (1100, 260, 48)))
    d = np.load(f'{work}/jersey_{kit}.npz'); o = mesh_obj('j', d['V'], d['F']); rim = verts(o)[border(o)]; global RIM; RIM = rim[rim[:, 1] > 1.12]; parts.append(Part('jersey', 'jersey', verts(o), [p.vertices for p in o.data.polygons], (1900, 560, 130), scale=1.1, fold=(.012, .003)))
    if fb:
        o = mesh_obj('p', V, suit); ax = leg / np.linalg.norm(leg); q = J['l-upper-leg'] + leg * 1.06; cut(o, [((0, 1.06, 0), (0, 1, 0)), (q, ax, .001), (mir(q), mir(ax), -.001)], (0, .95, .1)); apply_mod(o, 'SUBSURF', levels=2, render_levels=2)
        P, N = verts(o), normals(o); Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); t = along(Q, J['l-upper-leg'], leg)
        pad = step(.3, .36, t) * step(.72, .66, t) * step(.2, .6, N[:, 2]) * .009 + step(.9, .94, t) * step(1.05, 1.02, t) * step(.2, .6, N[:, 2]) * .008
        crease = .0022 * np.sin(np.array([noise.noise(Vector(p * [14, 30, 14])) for p in P]) * 7) * step(1.0, .7, P[:, 1]); set_verts(o, P + N * (.006 + pad + crease)[:, None])
    else: d = np.load(f'{work}/shorts.npz'); o = mesh_obj('s', d['V'], d['F'])
    parts.append(Part('shorts', 'shorts', verts(o), [p.vertices for p in o.data.polygons], (900, 260, 80), fold=(.012, .003)))
    o = mesh_obj('k', V, suit); top = J['l-knee'] + (J['l-ankle'] - J['l-knee']) * (.02 if fb else .13); cut(o, [(top, (0, 1, 0)), ((0, .055, 0), (0, -1, 0)), ((0.02, 0, 0), (-1, 0, 0))], (.2, .3, 0)); apply_mod(o, 'SUBSURF', levels=2, render_levels=2)
    P, N = verts(o), normals(o); y = P[:, 1]; shin = step(.36, .33, y) * step(.14, .17, y) * step(.1, .6, N[:, 2]) * .006
    ruck = .0025 * np.sin(y * 260 + 4 * np.array([noise.noise(Vector(p * 18)) for p in P])) * step(.2, .1, y); set_verts(o, P + N * (.005 + shin + ruck + .002 * (y > top[1] - .035))[:, None])
    sv, sf = verts(o), [list(p.vertices) for p in o.data.polygons]; twin = lambda v, f: merge((v, f), (v * [-1, 1, 1], [q[::-1] for q in f]))
    parts.append(Part('socks', 'socks', *twin(sv, sf), (560, 170, 50), fold=(.008, .002))); up, sole = boot(h, V, J)
    parts.append(Part('boots', 'boots', *twin(*up), (1000, 260, 60), scale=1.15)); parts.append(Part('soles', 'sole', *twin(*sole), (700, 60, 0), scale=.6))
    # Hair: shells grown from the scalp, so they sit on the head.
    hl = hairline(C, J); scalp = (hl > -.004) & (C[:, 1] > 1.6) & (A < .11); ear = (np.abs(C[:, 1] - J['l-eye'][1] + .012) < .045) & (A > .069) & (np.abs(C[:, 2] - .02) < .04); scalp &= ~ear
    for style, thick in (('crop', .013), ('curls', .03), ('swept', .021)):
        o = mesh_obj(style, *[x for x in sub(V, body, scalp)]); apply_mod(o, 'SUBSURF', levels=2, render_levels=2); P, N = verts(o), normals(o); k = hairline(P, J); topw = step(1.72, 1.8, P[:, 1]); g = step(-.004, .034, k)
        if style == 'crop': d = .0006 + g * (.003 + thick * topw) + .003 * g * fbm(P, 60) * topw; D = N
        elif style == 'curls': d = .0008 + g * thick * (.45 + .55 * topw) * (1 + .35 * np.abs(fbm(P, 45, 2))) ; D = N
        else: d = .0006 + g * (.003 + thick * topw * (1 + .4 * np.sin(P[:, 0] * 260 + 5 * fbm(P, 25, 2)) * .5)); D = N + np.array([0, .5, -.45]) * topw[:, None]
        set_verts(o, P + D * d[:, None]); parts.append(Part('hair_' + style, 'hair', verts(o), [p.vertices for p in o.data.polygons], (900, 260, 50)))
    if fb: hm, bars, strap = helmet(J); parts += [Part('helmet', 'helmet', *hm, (1500, 420, 120), scale=1.0, morph='head'), Part('mask', 'mask', *bars, (1900, 420, 60), scale=.5, morph='head'), Part('strap', 'band', *strap, (160, 60, 0), scale=.5, morph='head')]
    else: (hv, hf), band = hat(J); parts += [Part('hat', 'hat', hv, hf, (900, 260, 70), morph='head'), Part('band', 'band', *band, (200, 80, 30), scale=.6, morph='head')]

    # Low meshes: decimate each part, then unwrap everything into one atlas.
    P0 = V[:13380]; tree = kdtree.KDTree(len(P0)); [tree.insert(p, i) for i, p in enumerate(P0)]; tree.balance()
    W = np.zeros((len(V), len(BONES)))
    for j, n in enumerate(h.bones): W[:, bone_of(n)] += h.W[:, j]
    lows, highs = [], []
    for p in parts:
        hi = mesh_obj('hi_' + p.name, p.V, p.F)
        if p.fold: hem(hi, *p.fold)
        if p.slot in ('skin', 'eyes'): apply_mod(hi, 'SUBSURF', levels=1, render_levels=1)
        for lod, n in enumerate(p.tris):
            if not n: continue
            o = mesh_obj(f'{p.name}_{lod}', p.V, p.F); apply_mod(o, 'TRIANGULATE'); c = len(o.data.polygons)
            
            if c > n: apply_mod(o, 'DECIMATE', ratio=n / c)
            if p.fold and lod < 2: even_edges(o, 1); hem(o, *p.fold); apply_mod(o, 'TRIANGULATE')
            lows.append((p, lod, o, hi))
    unwrap(lows); return bake_and_save(h, shapes, V, J, W, tree, lows, kit, out)

def unwrap(lows):
    """Cuts each part along hidden lines (sides, undersides), then packs all islands together."""
    for p, lod, o, hi in lows:
        me = o.data; me.uv_layers.new(name='UV'); C = np.array([game([f.center])[0] for f in me.polygons]); N = np.array([game([f.normal])[0] for f in me.polygons])
        front = N[:, 2] > 0; s = np.sign(C[:, 0]); x = np.abs(C[:, 0])
        if p.name == 'head': cls = np.where((C[:, 2] > .02) | (x < 0), 1, 0)
        elif p.name == 'eyes': cls = s
        elif p.name in ('jersey',): sl = (x > .235) & (C[:, 1] > 1.15); cls = np.where(sl, s * 10, 0) + np.where(sl, N[:, 1] > 0, front)
        elif p.name == 'soles': cls = s * 10 + (N[:, 1] < -.5)
        elif p.name in ('hands', 'gloves'): cls = s * 10 + ((N * np.stack([s * .6, np.full(len(s), .5), np.full(len(s), .2)], 1)).sum(1) > 0)
        elif p.name == 'boots': cls = s * 10 + (N[:, 0] * s > 0)
        elif p.name.startswith('hair') or p.name in ('helmet',): cls = np.where(N[:, 1] > .75, 2, front * 1)
        elif p.name == 'hat': cls = np.where((N[:, 1] < -.3), 2, front * 1)
        else: cls = s * 10 + front if p.name != 'mask' else front * 1
        # Majority vote smooths ragged cut lines.
        ek = {}; [ek.setdefault(k, []).append(f.index) for f in me.polygons for k in f.edge_keys]; nb = [[] for _ in cls]
        for q in ek.values():
            if len(q) == 2: nb[q[0]].append(q[1]); nb[q[1]].append(q[0])
        cls = cls.astype(int)
        for _ in range(4): cls = np.array([cls[i] if len(n) < 3 or sum(cls[j] == cls[i] for j in n) > 0 else cls[n[0]] for i, n in enumerate(nb)])
        for ed in me.edges: q = ek.get(ed.key, []); ed.use_seam = bool(len(q) != 2 or cls[q[0]] != cls[q[1]])
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='CONFORMAL' if p.name in ('mask', 'band', 'strap') else 'ANGLE_BASED', margin=.0)
        bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
        # Real size in metres, times the part's share of texture detail. Far levels need less.
        me = o.data; lay = me.uv_layers['UV']; uv = np.empty(len(me.loops) * 2); lay.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); co = verts(o); T = np.array([list(f.vertices) for f in me.polygons]); L = np.array([list(f.loop_indices) for f in me.polygons])
        a3 = np.linalg.norm(np.cross(co[T[:, 1]] - co[T[:, 0]], co[T[:, 2]] - co[T[:, 0]]), axis=1).sum(); e1, e2 = uv[L[:, 1]] - uv[L[:, 0]], uv[L[:, 2]] - uv[L[:, 0]]; a2 = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum()
        uv *= np.sqrt(a3 / max(a2, 1e-12)) * p.scale * (1, .3, .12)[lod]; lay.data.foreach_set('uv', uv.ravel())
    bpy.ops.object.select_all(action='DESELECT')
    for _, _, o, _ in lows: o.select_set(True)
    bpy.context.view_layer.objects.active = lows[0][2]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(margin=.003, margin_method='FRACTION', rotate=True, scale=True); bpy.ops.object.mode_set(mode='OBJECT')

def raster(uv, attrs, size):
    """Interpolates per-corner attributes over the atlas. uv: (tri,3,2), attrs: (tri,3,k)."""
    img = np.zeros((size, size, attrs.shape[2]), np.float32); hit = np.zeros((size, size), bool)
    for t, a in zip(uv * size - .5, attrs):
        x0, y0 = np.maximum(np.floor(t.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(t.max(0)).astype(int) + 2, size)
        if x1 <= x0 or y1 <= y0: continue
        (ax, ay), (bx, by), (cx, cy) = t; den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
        if abs(den) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); u = ((by - cy) * (X - cx) + (cx - bx) * (Y - cy)) / den; v = ((cy - ay) * (X - cx) + (ax - cx) * (Y - cy)) / den; w = 1 - u - v
        k = (u >= -.02) & (v >= -.02) & (w >= -.02); img[Y[k], X[k]] = u[k][:, None] * a[0] + v[k][:, None] * a[1] + w[k][:, None] * a[2]; hit[Y[k], X[k]] = True
    return img, hit
def bleed(img, hit, n=6):
    img, hit = img.copy(), hit.copy()
    for _ in range(n):
        acc = np.zeros_like(img); c = np.zeros(hit.shape)
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0)): acc += np.roll(img * hit[..., None], (dy, dx), (0, 1)); c += np.roll(hit, (dy, dx), (0, 1))
        k = ~hit & (c > 0); img[k] = acc[k] / c[k][:, None]; hit |= k
    return img

def vnoise(P, scale, seed=0):
    """Fast smooth noise for whole images of positions."""
    q = P * scale + seed * 17.3; i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f); out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                n = (i[..., 0] + dx) * 73856093 ^ (i[..., 1] + dy) * 19349663 ^ (i[..., 2] + dz) * 83492791; n = (n ^ (n >> 13)) * 1274126177 & 0x7fffffff
                out = out + (n % 65536) / 65535 * np.where(dx, f[..., 0], 1 - f[..., 0]) * np.where(dy, f[..., 1], 1 - f[..., 1]) * np.where(dz, f[..., 2], 1 - f[..., 2])
    return out

def paint(pos, slot, J, fb):
    """shade, hair or trim mask, redness, all worked out from where each texel sits on the body."""
    x, y, z = pos[..., 0], pos[..., 1], pos[..., 2]; ax = np.abs(x); S = {k: slot == i for i, k in enumerate(PARTS)}
    n1, n2, n3 = vnoise(pos, 40), vnoise(pos, 170, 1), vnoise(pos, 600, 2); e = J['l-eye']; shade = np.full(x.shape, .8); trim = np.zeros(x.shape); red = np.zeros(x.shape)
    k = S['skin']; sk = .8 + .05 * (n1 - .5) + .07 * (n2 - .5) + .06 * (n3 - .5); blob = lambda c, r: np.exp(-(((pos - c) / r) ** 2).sum(-1))
    sx = np.stack([ax, y, z], -1); B = lambda c, r: np.exp(-(((sx - np.array(c)) / np.array(r)) ** 2).sum(-1)); front = z > .06
    m = J['mouth']; lips = B([.0, m[1] , m[2] + .02], [.024, .0075, .03]) * front; lips = step(.25, .6, lips)
    r = .55 * B([.045, e[1] - .035, .12], [.024, .02, .05]) + .6 * B([0, e[1] - .035, .17], [.014, .014, .03]) + .5 * B([.085, e[1] - .012, .02], [.015, .035, .03]) + .25 * B([.03, e[1] - .012, .13], [.02, .008, .03])
    r = r + .25 * step(.7, .0, np.abs(y - J['l-knee'][1]) / .08) * (y < .8); red = np.where(k, np.clip(r + lips * .9, 0, 1), red)
    sk = sk * (1 - .16 * lips) * (1 - .2 * B([.03, e[1], .14], [.021, .011, .02])) * (1 - .1 * step(.3, 1, B([.0, m[1] - .012, .15], [.02, .004, .03])))
    scalp = step(-.006, .006, hairline(pos.reshape(-1, 3), J).reshape(x.shape) + .006 * (n2 - .5)) * (y > 1.6) * (ax < .1); ear = (np.abs(y - e[1] + .014) < .042) & (ax > .071) & (np.abs(z - .015) < .035); scalp = np.where(ear, 0, scalp)
    t = np.clip((ax - .013) / .038, 0, 1); by = e[1] + .0195 + .0085 * np.sin(t * 2.3) - .004 * t; bw = .0048 * (1 - .65 * t); brow = step(1.25, .5, np.abs(y - by) / bw) * (ax > .011) * (ax < .054) * front * (.75 + .25 * n3)
    lash = step(1.3, .5, np.abs(y - e[1] - .0055 + .16 * (ax - e[0]) ** 2 * 60) / .0022) * (np.abs(ax - e[0]) < .017) * front * .9
    beard = step(e[1] - .055, e[1] - .08, y + .35 * np.maximum(0, .06 - ax) * 0) * step(1.565, 1.6, y) * (z > -.0) * (1 - lips) * (.18 + .3 * n3) * step(.075, .045, np.abs(y - (e[1] - .1)) * 1.0)
    trim = np.where(k, np.clip(np.maximum.reduce([scalp * (.62 + .5 * n3), brow, lash, beard]), 0, 1), trim); shade = np.where(k, sk, shade)
    f = (x + y * 0) * 0 + 1; weave = .82 + .05 * (n3 - .5) + .04 * (n1 - .5)
    k = S['jersey']; arm = J['l-elbow'] - J['l-shoulder']; at = ((sx - J['l-shoulder']) @ arm) / (arm @ arm); cut_ = .52 if fb else .68
    edge = np.full(x.shape, 9.); edge[k] = cKDTree(RIM).query(pos[k])[0]; cuff = step(.0175, .0165, edge); neck = 0 * x
    stripes = (step(cut_ - .3, cut_ - .29, at) * step(cut_ - .12, cut_ - .13, at) * (np.sin(at * 75) > 0) * (ax > .24)) if fb else step(.03, .026, np.abs(z - .0)) * (ax > .13) * (at < .3) * (y < 1.3)
    shade = np.where(k, weave, shade); trim = np.where(k, np.maximum.reduce([cuff, neck, stripes * 1.0]), trim)
    k = S['shorts']; stripe = step(.022, .019, np.abs(z)) * (ax > .12); shade = np.where(k, weave, shade); trim = np.where(k, stripe, trim)
    k = S['socks']; rib = 1 - .1 * (np.sin(np.arctan2(ax - J['l-ankle'][0] + .01, z) * 46) > .2) * 1.0; shade = np.where(k, weave * rib, shade); trim = np.where(k, ((np.abs(y - .425) < .009) | (np.abs(y - .395) < .009)) * 1.0, trim)
    k = S['boots']; cx = J['l-ankle'][0] + .004; lace = (np.abs(ax - cx) < .02) * (z > .05) * (z < .13) * (y > .035); shade = np.where(k, .8 + .08 * (n2 - .5) - .35 * lace * (np.sin(z * 520) > -.2), shade)
    trim = np.where(k, np.maximum(lace * (np.sin(z * 520) > .1), step(.004, .0025, np.abs(((z - .02) * .8 + (y - .05)) % .024 - .012)) * (z > -.03) * (z < .055) * (y < .07) * (y > .02)), trim)
    k = S['hair']; strand = vnoise(pos * [1, .12, .3], 900, 3); shade = np.where(k, .5 + .6 * strand * (.6 + .4 * n2), shade)
    k = S['helmet']; shade = np.where(k, .85 + .05 * (n1 - .5), shade); trim = np.where(k, step(.022, .0205, ax) * (y > e[1]) + 0., trim)
    shade = np.where(S['gloves'], .8 + .1 * (n2 - .5) , shade); trim = np.where(S['gloves'], step(.45, .55, vnoise(pos, 25, 5)) * 0, trim)
    k = S['eyes']; d = np.hypot(ax - e[0] , (y - e[1])); iris = step(.0066, .0058, d); shade = np.where(k, .86 - .1 * step(.006, .013, d), shade); shade = np.where(k & (d < .0066), .2 + .25 * vnoise(np.stack([np.arctan2(x, y - e[1]) * 3, d * 200, z * 0], -1), 3), shade); shade = np.where(k & (d < .0027), .015, shade); shade = np.where(k & (d > .0057) & (d < .0069), .1, shade)
    felt = .75 + .2 * (n2 - .5) + .15 * (n1 - .5); shade = np.where(S['hat'], felt, shade)
    return np.stack([shade, trim, red], -1)

def bake_and_save(h, shapes, V, J, W, tree, lows, kit, out):
    size = 2048; sc = bpy.context.scene; sc.cycles.device = 'CPU'; img = bpy.data.images.new('n', size, size, float_buffer=True); img.colorspace_settings.name = 'Non-Color'; aoimg = bpy.data.images.new('a', size // 2, size // 2, float_buffer=True); aoimg.colorspace_settings.name = 'Non-Color'
    mat = bpy.data.materials.new('b'); mat.use_nodes = True; nt = mat.node_tree; tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img; nt.nodes.active = tex
    for _, _, o, _ in lows: o.data.materials.clear(); o.data.materials.append(mat)
    everything = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in everything: o.hide_render = True
    sc.render.bake.use_clear = False; sc.render.bake.margin = 0; sc.cycles.samples = 1
    img.pixels.foreach_set(np.tile([.5, .5, 1, 1], size * size).astype(np.float32))
    for p, lod, o, hi in lows:
        bpy.ops.object.select_all(action='DESELECT'); o.hide_render = hi.hide_render = False; hi.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active = o
        d = {'head': .006, 'hands': .006, 'eyes': .002}.get(p.name, .012) * (1, 1.6, 2.5)[lod]
        bpy.ops.object.bake(type='NORMAL', use_selected_to_active=True, cage_extrusion=d, max_ray_distance=d * 2.2, margin=0, use_clear=False); o.hide_render = hi.hide_render = True
    # Occlusion: near-detail parts together in the scene, without extras that some players do not wear.
    tex.image = aoimg; sc.cycles.samples = 24; aoimg.pixels.foreach_set(np.ones(size * size, np.float32)); sc.world = bpy.data.worlds.new('w'); sc.world.light_settings.distance = .22
    skip = ('gloves', 'hat', 'band', 'helmet', 'mask', 'strap', 'hair_curls', 'hair_swept')
    for lod in range(3):
        core = [o for p, l, o, _ in lows if l == lod and p.name not in skip]; bpy.ops.object.select_all(action='DESELECT')
        for o in core: o.hide_render = False; o.select_set(True)
        bpy.context.view_layer.objects.active = core[0]; bpy.ops.object.bake(type='AO', margin=0, use_clear=False)
        for o in core: o.hide_render = True
    get = lambda im, s: (lambda a: (im.pixels.foreach_get(a), a.reshape(s, s, 4))[1])(np.empty(s * s * 4, np.float32)); nor = get(img, size); ao = get(aoimg, size // 2)[..., 0]

    R = {'pos': [], 'nor': [], 'uv': [], 'part': [], 'si': [], 'sw': []}; morphs = [[] for _ in shapes[1:]]; meta = []; index = []; base = 0; ruv, rat = [], []
    for p, lod, o, hi in lows:
        me = o.data; me.calc_loop_triangles(); co, no = verts(o), normals(o); uv = np.empty(len(me.loops) * 2); me.uv_layers['UV'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2)
        L = np.array([t.loops for t in me.loop_triangles]); vi = np.array([l.vertex_index for l in me.loops]); keys = {}; idx = []
        for l in L.ravel(): k = (int(vi[l]), round(float(uv[l, 0]), 5), round(float(uv[l, 1]), 5)); idx.append(keys.setdefault(k, len(keys)))
        K = np.array([k[0] for k in keys]); near = [tree.find_n(Vector(c), 6) for c in co]; w = np.zeros((len(co), len(BONES))); D = np.zeros((len(shapes) - 1, len(co), 3))
        hv = [i for i in range(13380) if False]
        for i, q in enumerate(near):
            ww = np.array([1 / (t[2] + .004) ** 2 for t in q]); ww /= ww.sum(); ii = [t[1] for t in q]; w[i] = ww @ W[ii]
            for m, (sv, _) in enumerate(shapes[1:]): D[m, i] = ww @ (sv[ii] - V[ii])
        nbr = [[] for _ in co]; [(nbr[a].append(b), nbr[b].append(a)) for a, b in (e.vertices for e in me.edges)]; soft = p.slot in ('jersey', 'shorts')
        for _ in range(7 if soft else 1 if p.slot == 'socks' else 0): w = np.array([(w[i] + w[n].mean(0)) / 2 if n else w[i] for i, n in enumerate(nbr)])
        for _ in range(3 if p.slot not in ('skin', 'eyes') else 0): D = np.stack([np.array([(d[i] + d[n].mean(0)) / 2 if n else d[i] for i, n in enumerate(nbr)]) for d in D])
        if p.morph == 'head': # rigid: move and scale with the head as a whole
            w[:] = 0; w[:, 4] = 1; H = (V[:13380, 1] > J['l-eye'][1] - .02)
            for m, (sv, _) in enumerate(shapes[1:]): D[m] = (sv[:13380][H] - V[:13380][H]).mean(0)
        if p.slot in ('boots', 'sole'): w[:] = 0; w[co[:, 0] > 0, 13] = 1; w[co[:, 0] < 0, 16] = 1; hi_ = np.clip((co[:, 1] - .07) / .04, 0, .5)[:, None]; kn = np.zeros_like(w); kn[co[:, 0] > 0, 12] = 1; kn[co[:, 0] < 0, 15] = 1; w = w * (1 - hi_) + kn * hi_
        if p.name == 'eyes': w[:] = 0; w[:, 4] = 1
        top = np.argsort(-w, 1)[:, :4]; tw = np.take_along_axis(w, top, 1); tw = tw / tw.sum(1, keepdims=True); q = np.round(tw * 255); q[:, 0] += 255 - q.sum(1)
        R['pos'].append(co[K]); R['nor'].append(no[K]); R['uv'].append(np.array([[k[1], k[2]] for k in keys])); R['part'].append(np.full(len(K), PARTS.index(p.slot))); R['si'].append(top[K]); R['sw'].append(q[K])
        for m, d in enumerate(D):
            me2 = me.copy(); v2 = co + d; me2.vertices.foreach_set('co', np.stack([v2[:, 0], -v2[:, 2], v2[:, 1]], 1).ravel()); me2.update(); a = np.empty(len(co) * 3); me2.vertices.foreach_get('normal', a); morphs[m].append((v2[K], game(a.reshape(-1, 3))[K]))
        meta.append({'name': p.name, 'lod': lod, 'start': sum(map(len, index)), 'count': len(idx)}); index.append(np.array(idx) + base); base += len(K)
        ruv.append(uv[L]); rat.append(np.concatenate([co[vi[L]], np.full((*L.shape, 1), PARTS.index(p.slot))], 2))
    img3, hit = raster(np.concatenate(ruv), np.concatenate(rat).astype(np.float32), size); col = np.zeros((size, size, 3), np.float32); slot = np.round(img3[..., 3]).astype(int); slot[~hit] = -1
    col[hit] = paint(img3[hit][None, :, :3], slot[hit][None], J, kit == 'football')[0]
    aoL = bleed(ao[..., None], hit[::2, ::2] & hit[1::2, 1::2], 4); aoB = np.array(Image.fromarray((np.clip(aoL[..., 0], 0, 1) * 255).astype(np.uint8)).resize((size, size), Image.BICUBIC)) / 255.
    n = np.concatenate([nor[..., :2], aoB[..., None]], 2); # Where cloth folds under itself the rays hit the wrong layer: use a flat surface in soft shade there.
    good = step(.05, .35, n[..., 2])[..., None]; n[..., :2] = .5 + (n[..., :2] - .5) * good; n[..., 2] = .4 + .6 * n[..., 2]
    fill = distance_transform_edt(~hit, return_distances=False, return_indices=True); col, n = col[tuple(fill)], n[tuple(fill)] # carry colour across the gaps, so nothing dark creeps in from a distance
    save = lambda a, f, q: Image.fromarray((np.clip(a[::-1], 0, 1) * 255 + .5).astype(np.uint8)).save(f, quality=q, method=6)
    os.makedirs(out, exist_ok=True); save(col, f'{out}/{kit}_color.webp', 88); save(n, f'{out}/{kit}_normal.webp', 92)
    cat = lambda k: np.concatenate(R[k]); b64 = lambda a: base64.b64encode(a.tobytes()).decode(); S16 = lambda a: np.round(a / 2.2 * 32767).astype('<i2'); N8 = lambda a: np.pad(np.round(a * 127).astype('i1'), ((0, 0), (0, 1)))
    P16 = lambda a: np.pad(S16(a), ((0, 0), (0, 1))); uv = cat('uv')
    joints = lambda J: {'hips': J['pelvis'], 'spine': J['spine-4'], 'chest': J['spine-2'], 'neck': J['neck'], 'head': J['head'], 'eye': J['l-eye'], **{f'{a}{s.upper()}': J[f'{s}-{b}'] for s in 'lr' for a, b in (('sh', 'shoulder'), ('el', 'elbow'), ('wr', 'hand'), ('hip', 'upper-leg'), ('kn', 'knee'), ('an', 'ankle'))}}
    data = {'about': 'Made by tools/players.py from the CC0 MakeHuman base mesh', 'parts': PARTS, 'bones': BONES, 'scale': 2.2, 'count': base, 'pieces': meta,
            'index': b64(np.concatenate(index).astype('<u2' if base < 65536 else '<u4')), 'wide': base >= 65536, 'uv': b64(np.round(np.clip(uv, 0, 1) * 65535).astype('<u2')), 'part': b64(cat('part').astype('u1')), 'skin': b64(cat('si').astype('u1')), 'weight': b64(cat('sw').astype('u1')),
            'faces': [{'joints': {k: [round(float(x), 4) for x in v] for k, v in joints(shapes[f][1]).items()}, 'position': b64(P16(cat('pos') if f == 0 else np.concatenate([m[0] for m in morphs[f - 1]]))), 'normal': b64(N8(cat('nor') if f == 0 else np.concatenate([m[1] for m in morphs[f - 1]])))} for f in range(len(shapes))]}
    json.dump(data, open(f'{out}/{kit}.json', 'w'), separators=(',', ':')); print(kit, 'verts', base, 'tris', {l: sum(m['count'] for m in meta if m['lod'] == l) // 3 for l in range(3)}, os.path.getsize(f'{out}/{kit}.json') // 1024, 'KB')
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(out) if False else '/tmp', f'{kit}.blend')) if os.environ.get('SAVE') else None

if __name__ == '__main__': build(*sys.argv[1:4], sys.argv[4])
