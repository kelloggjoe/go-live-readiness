"""Cuts clothes from MakeHuman's body suit and drapes them with Blender's cloth solver."""
import bpy, bmesh, numpy as np
from mathutils import Vector

B = lambda p: Vector((p[0], -p[2], p[1]))          # game (y up) -> Blender (z up)
def game(co): co = np.asarray(co); return np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)

def mesh_obj(name, V, F):
    used = np.unique(np.concatenate([np.asarray(f) for f in F])); m = {int(u): i for i, u in enumerate(used)}
    me = bpy.data.meshes.new(name); me.from_pydata([B(V[u]) for u in used], [], [[m[int(i)] for i in f] for f in F]); me.shade_smooth()
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o['src'] = used.tolist(); return o

def verts(o, evaluated=False):
    if evaluated: o = o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return game(a.reshape(-1, 3))
def set_verts(o, P):
    a = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); o.data.vertices.foreach_set('co', a.ravel()); o.data.update()
def normals(o):
    a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('normal', a); return game(a.reshape(-1, 3))

def cut(o, planes, keep):
    """planes: (point, normal) in game space, geometry on the normal side goes.
    A third entry limits a cut to one side of the body. keep: a point; the piece nearest it stays."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    for p, n, *side in planes:
        p, n = Vector(B(p)), Vector(B(n)); s = side[0] if side else 0
        ok = lambda x: s == 0 or x * np.sign(s) > abs(s)
        fs = [f for f in bm.faces if ok(f.calc_center_median().x)]
        g = list({e for f in fs for e in f.edges}) + list({v for f in fs for v in f.verts}) + fs
        bmesh.ops.bisect_plane(bm, geom=g, plane_co=p, plane_no=n, dist=1e-5)
        dead = [f for f in bm.faces if ok(f.calc_center_median().x) and (f.calc_center_median() - p).dot(n) > 1e-5]
        bmesh.ops.delete(bm, geom=dead, context='FACES')
    bm.verts.ensure_lookup_table(); k = Vector(B(keep)); todo, best = set(bm.verts), None
    while todo:
        seed = todo.pop(); isle, front = {seed}, [seed]
        while front:
            v = front.pop()
            for e in v.link_edges:
                w = e.other_vert(v)
                if w not in isle: isle.add(w); front.append(w)
        todo -= isle; d = min((v.co - k).length for v in isle)
        if best is None or d < best[0]: best = (d, isle)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in best[1]], context='VERTS')
    bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); bm.to_mesh(o.data); bm.free(); o.data.shade_smooth()

def apply_mod(o, kind, **kw):
    m = o.modifiers.new(kind, kind)
    for k, v in kw.items(): setattr(m, k, v)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.modifier_apply(modifier=m.name)

def border(o):
    n = np.zeros(len(o.data.vertices), bool); c = {}
    for p in o.data.polygons:
        for e in p.edge_keys: c[e] = c.get(e, 0) + 1
    for (a, b), k in c.items():
        if k == 1: n[a] = n[b] = True
    return n

def even_edges(o, times=12):
    """Smooths open edges along their own length, so a cut line is clean and not a saw."""
    c, nb = {}, {}
    for p in o.data.polygons:
        for e in p.edge_keys: c[e] = c.get(e, 0) + 1
    for (a, b), k in c.items():
        if k == 1: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
    P = verts(o); ids = np.array([i for i, n in nb.items() if len(n) == 2]); L, R = np.array([nb[i][0] for i in ids]), np.array([nb[i][1] for i in ids])
    for _ in range(times): P[ids] = P[ids] * .5 + (P[L] + P[R]) * .25
    set_verts(o, P); return ids

def drape(o, pin, frames=40, shrink=0.0, bend=0.6, tension=18):
    """pin: 0..1 per vertex."""
    g = o.vertex_groups.new(name='pin')
    for i, w in enumerate(pin):
        if w > 0: g.add([i], float(w), 'REPLACE')
    c = o.modifiers.new('cloth', 'CLOTH'); s = c.settings
    s.quality = 7; s.mass = 0.18; s.tension_stiffness = s.compression_stiffness = tension; s.shear_stiffness = 6; s.bending_stiffness = bend; s.air_damping = 2
    s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.shrink_min = shrink
    k = c.collision_settings; k.distance_min = 0.004; k.collision_quality = 3; k.use_self_collision = False
    c.point_cache.frame_start = 1; c.point_cache.frame_end = frames
    sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    P = verts(o, True); o.modifiers.remove(c); set_verts(o, P); return o

def hem(o, depth=0.012, thick=0.003):
    """Turns every open edge inward, so cloth shows a real folded edge and not paper."""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
    for w, inset in ((0.0, thick), (depth, thick * 1.4)):
        eds = [e for e in bm.edges if e.is_boundary]
        r = bmesh.ops.extrude_edge_only(bm, edges=eds)['geom']; new = [v for v in r if isinstance(v, bmesh.types.BMVert)]
        mv = {}
        for v in new:
            old = next((e.other_vert(v) for e in v.link_edges if e.other_vert(v) not in new), None)
            nb = [e.other_vert(old) for e in old.link_edges if e.other_vert(old) not in new] if old else []
            inn = sum(((n.co - old.co) for n in nb), Vector()) if nb else Vector(); inn = inn.normalized() if inn.length else inn
            mv[v] = -old.normal * inset + inn * w
        for v, d in mv.items(): v.co += d
        bm.normal_update()
    bm.to_mesh(o.data); bm.free(); o.data.shade_smooth()
