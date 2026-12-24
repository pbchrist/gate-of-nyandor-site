"""Mends the slit the tail comes through on the standing cat, so a stride does not shred the hem. python3 tools/mend-slit.py [model]"""
import sys, os, json, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import G, np
f = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '../assets/models/stand.glb')
g = G(f); j = g.j; p = j['meshes'][0]['primitives'][0]; a = p['attributes']
P = g.acc(a['POSITION']).astype(float); J = g.acc(a['JOINTS_0']); W = g.acc(a['WEIGHTS_0']).astype(float); W /= W.sum(1, keepdims=True); F = g.acc(p['indices']).reshape(-1, 3)
nm = [j['nodes'][x]['name'] for x in j['skins'][0]['joints']]; ix = {n: i for i, n in enumerate(nm)}; n = len(P)
D = np.zeros((n, len(nm))); np.add.at(D, (np.repeat(np.arange(n), 4), J.ravel()), W.ravel())
tail = D[:, ix['Tail1']] + D[:, ix['Tail2']] > .5; ss = lambda x, lo, hi: (lambda t: t * t * (3 - 2 * t))(np.clip((x - lo) / (hi - lo), 0, 1))
x, y, z = P.T; m = ss(-z, .0, .05) * ss(.15 - np.abs(x), 0, .08) * ss(y, .12, .24) * ss(.62 - y, 0, .12); m[tail] = 0; s = ss(x, -.09, .09)
R = np.zeros_like(D); R[:, ix['Hips']] = .6; R[:, ix['LeftUpLeg']] = .4 * s; R[:, ix['RightUpLeg']] = .4 * (1 - s); D = D * (1 - m[:, None]) + R * m[:, None]
o = np.argsort(-D, 1)[:, :4]; w = np.take_along_axis(D, o, 1); w = np.round(w / w.sum(1, keepdims=True) * 255).astype(int); w[:, 0] += 255 - w.sum(1)
tv = tail[F].sum(1); cut = (tv > 0) & (tv < 3) & (y[F].min(1) < .5); q = F.copy(); q[cut] = q[cut][:, :1]  # seams between tail and robe collapse to nothing
b = bytearray(open(f, 'rb').read()); base = 28 + struct.unpack('<I', b[12:16])[0]
def put(i, arr):
    A = j['accessors'][i]; v = j['bufferViews'][A['bufferView']]; at = base + v.get('byteOffset', 0) + A.get('byteOffset', 0); d = arr.astype({5121: 'u1', 5123: 'u2', 5125: 'u4'}[A['componentType']]).tobytes(); assert v.get('byteStride') in (None, len(d) // A['count']); b[at:at + len(d)] = d
put(a['JOINTS_0'], o); put(a['WEIGHTS_0'], w); put(p['indices'], q); open(f, 'wb').write(b); print('mended', int((m > .1).sum()), 'points,', int(cut.sum()), 'seams')
