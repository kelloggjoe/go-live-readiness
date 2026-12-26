"""python drape.py <mpfb2 checkout> <work folder> <garment>: simulates one garment and saves it."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mh import *; from kit import *
ATHLETE = {'caucasian-male-young': 1, 'universal-male-young-maxmuscle-averageweight': .5, 'universal-male-young-averagemuscle-averageweight': .25, 'universal-male-young-averagemuscle-minweight': .25, 'proportions/male-young-averagemuscle-averageweight-idealproportions': .6}

def pads(P, N):
    """Shoulder pads under a football jersey."""
    P = P.copy()
    for s in (-1, 1):
        d = np.linalg.norm((P - [s * .2, 1.49, 0]) * [1, 1.2, .85], axis=1); k = np.clip(1 - d / .2, 0, 1); k = k * k * (3 - 2 * k)
        P += N * (k * .046)[:, None]; P[:, 1] += k * .022
    k = np.clip(1 - np.abs(P[:, 1] - 1.4) / .16, 0, 1) * (np.abs(P[:, 0]) < .2); return P + N * (k * .02)[:, None]
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mir = lambda v: np.array([-v[0], v[1], v[2]])

if __name__ == '__main__':
    repo, work, what = sys.argv[1:4]
    h = Human(repo); V, J = h.shape(ATHLETE); suit = h.F[h.FG == 'helper-tights']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if what.startswith('jersey'):
        fb = what == 'jersey_football'
        body = mesh_obj('body', V, h.F[h.FG == 'body'])
        arm = J['l-elbow'] - J['l-shoulder']; ax = arm / np.linalg.norm(arm); q = J['l-shoulder'] + arm * (.52 if fb else .68)
        o = mesh_obj(what, V, suit)
        # The neck opening is lower at the front; sleeves are cut square across the arm.
        cut(o, [((0, 1.0, 0), (0, -1, 0)), ((0, 1.562, 0), (0, 1, .55)), (q, ax, .24), (mir(q), mir(ax), -.24)], (0, 1.3, .1))
        apply_mod(o, 'SUBSURF', levels=2, render_levels=2); even_edges(o); P, N = verts(o), normals(o)
        low = step(1.4, 1.12, P[:, 1]) * step(1.062, 1.12, P[:, 1]); sleeve = np.clip((np.abs(P[:, 0]) - .2) / .1, 0, 1) * (P[:, 1] > 1.1); neck = np.clip((1.53 - P[:, 1]) / .06, .3, 1)
        tucked = step(1.075, 1.06, P[:, 1])  # held flat inside the waistband, with slack above to spill over it
        P = P + N * ((.009 * neck) * (1 - tucked) + .0025 * tucked + (.018 if fb else .032) * low + .015 * sleeve)[:, None]; P[:, 0] *= 1 + .05 * low * (np.abs(P[:, 0]) < .25)
        if fb: P = pads(P, N); set_verts(body, pads(verts(body), normals(body)))
        body.modifiers.new('col', 'COLLISION'); body.collision.thickness_outer = .003; body.collision.cloth_friction = 8
        set_verts(o, P); r = np.linalg.norm(P[:, [0, 2]], axis=1); pin = np.clip((P[:, 1] - 1.5) / .025, 0, 1) * (r < .115)
        pin = np.maximum(pin, tucked)
        if fb: pin = np.maximum(pin, (P[:, 1] > 1.35) * 1.0)
        drape(o, pin, 32, shrink=-.05 if fb else -.075)
    else:
        body = mesh_obj('body', V, h.F[h.FG == 'body']); body.modifiers.new('col', 'COLLISION'); body.collision.thickness_outer = .003; body.collision.cloth_friction = 8
        o = mesh_obj(what, V, suit); leg = J['l-knee'] - J['l-upper-leg']; ax = leg / np.linalg.norm(leg); q = J['l-upper-leg'] + leg * .66
        cut(o, [((0, 1.06, 0), (0, 1, 0)), (q, ax, .001), (mir(q), mir(ax), -.001)], (0, .95, .1)); apply_mod(o, 'SUBSURF', levels=2, render_levels=2); even_edges(o)
        P, N = verts(o), normals(o); low = np.clip((1.0 - P[:, 1]) / .32, 0, 1); out = np.clip(np.sign(P[:, 0]) * N[:, 0], 0, 1)
        P = P + N * (.007 + .022 * low)[:, None]; P[:, 0] += np.sign(P[:, 0]) * out * .03 * low; P[:, 2] += N[:, 2] * .012 * low; set_verts(o, P)
        drape(o, np.clip((P[:, 1] - 1.02) / .02, 0, 1), 34)
    even_edges(o, 6); F = []; [F.extend([[p.vertices[0], p.vertices[i], p.vertices[i + 1]] for i in range(1, len(p.vertices) - 1)]) for p in o.data.polygons]
    np.savez(f'{work}/{what}.npz', V=verts(o), F=np.array(F)); print(what, len(F))
