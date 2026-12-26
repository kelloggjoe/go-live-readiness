"""Reads the CC0 MakeHuman base mesh (from a checkout of makehumancommunity/mpfb2)
and shapes it into a footballer: metres, y up, facing +z, feet on y = 0."""
import gzip, json
import numpy as np

class Human:
    def __init__(self, repo):
        self.D = repo + '/src/mpfb/data/'
        V, T, F, FT, FG, g = [], [], [], [], [], None
        for line in open(self.D + '3dobjs/base.obj'):
            p = line.split()
            if not p: continue
            if p[0] == 'v': V.append([float(x) for x in p[1:4]])
            elif p[0] == 'vt': T.append([float(x) for x in p[1:3]])
            elif p[0] == 'g': g = p[1]
            elif p[0] == 'f':
                q = [x.split('/') for x in p[1:]]
                F.append([int(x[0]) - 1 for x in q]); FT.append([int(x[1]) - 1 for x in q]); FG.append(g)
        self.base, self.T, self.F, self.FT, self.FG = np.array(V), np.array(T), np.array(F), np.array(FT), np.array(FG)
        self.groups = json.load(open(self.D + 'mesh_metadata/basemesh_vertex_groups.json'))
        w = json.load(open(self.D + 'rigs/standard/weights.game_engine.json'))['weights']
        self.bones = list(w); W = np.zeros((len(V), len(w)))
        for j, k in enumerate(self.bones):
            for i, v in w[k]: W[i, j] = v
        self.W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)

    def target(self, name):
        d = np.zeros_like(self.base)
        for line in gzip.open(f'{self.D}targets/macrodetails/{name}.target.gz', 'rt'):
            p = line.split()
            if len(p) == 4 and p[0] != '#': d[int(p[0])] = [float(x) for x in p[1:]]
        return d

    def shape(self, mix, height=1.82):
        """mix: target name -> weight. Returns vertices and joint positions."""
        V = self.base + sum(self.target(k) * w for k, w in mix.items())
        body = V[:13380]; lo, hi = body[:, 1].min(), body[:, 1].max(); s = height / (hi - lo)
        V = V * s; V[:, 1] -= lo * s
        J = {k[6:]: V[r[0][0]:r[0][1] + 1].mean(0) for k, r in self.groups.items() if k.startswith('joint-')}
        return V, J

def rot(axis, a):
    x, y, z = np.asarray(axis, float) / np.linalg.norm(axis); c, s = np.cos(a), np.sin(a); C = 1 - c
    return np.array([[c + x*x*C, x*y*C - z*s, x*z*C + y*s], [y*x*C + z*s, c + y*y*C, y*z*C - x*s], [z*x*C - y*s, z*y*C + x*s, c + z*z*C]])
