"""Carves the Templu's stone cats from smooth solids and writes assets/models/statues.glb.

  python3 tools/sculpt-statues.py [preview.png]

Two sculpts, one unit tall, facing +z: `sit`, the seated cat found on every floor, and `raise`, a door Guardian with one
paw raised, one eye open and one shut. Shapes are signed distances blended together, meshed, thinned, and given the
exact normals of the solid, so they stay smooth at a low triangle count. Needs numpy, scikit-image, fast-simplification.
"""
import json, struct, sys
from pathlib import Path
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification

OUT = Path(__file__).resolve().parent.parent / 'assets/models/statues.glb'
V = lambda *a: np.array(a, np.float32)

# ---------------------------------------------------------------- solids
def ball(p, c, r, tilt=0.0, turn=0.0):
    """Ellipsoid; tilt leans it about x, turn about y."""
    q = p - V(*c)
    if turn:
        s, k = np.sin(turn), np.cos(turn); q = np.stack([q[..., 0] * k - q[..., 2] * s, q[..., 1], q[..., 0] * s + q[..., 2] * k], -1)
    if tilt:
        s, k = np.sin(tilt), np.cos(tilt); q = np.stack([q[..., 0], q[..., 1] * k + q[..., 2] * s, q[..., 2] * k - q[..., 1] * s], -1)
    r = V(*r); a = np.linalg.norm(q / r, axis=-1); b = np.linalg.norm(q / (r * r), axis=-1)
    return a * (a - 1) / np.maximum(b, 1e-6)

def limb(p, a, b, ra, rb):
    """Capsule that tapers from ra to rb."""
    a, b = V(*a), V(*b); d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * d, axis=-1) - (ra + (rb - ra) * t)

def path(p, pts, r0, r1):
    """Tube along a line of points, its width easing from r0 to r1."""
    n = len(pts) - 1; d = np.full(p.shape[:-1], 9., np.float32); at = np.zeros_like(d)
    for i in range(n):
        a, b = V(*pts[i]), V(*pts[i + 1]); u = b - a; t = np.clip(((p - a) @ u) / (u @ u), 0, 1); e = np.linalg.norm(p - a - t[..., None] * u, axis=-1); near = e < d; d = np.where(near, e, d); at = np.where(near, (i + t) / n, at)
    return d - (r0 + (r1 - r0) * at)

def curve(ctrl, n=14):
    """Catmull-Rom through the points."""
    c = [V(*x) for x in ctrl]; c = [2 * c[0] - c[1], *c, 2 * c[-1] - c[-2]]; out = []
    for i in range(1, len(c) - 2):
        for t in np.linspace(0, 1, n, endpoint=False):
            a, b, d, e = c[i - 1:i + 3]; out.append(.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t ** 2 + (3 * b - a - 3 * d + e) * t ** 3))
    return [*out, c[-2]]

def join(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25

def cut(a, b, k):
    return -join(-a, b, k)

def ring(p, c, R, r, tilt, flat=1.0):
    q = p - V(*c); s, k = np.sin(tilt), np.cos(tilt); y, z = q[..., 1] * k + q[..., 2] * s, q[..., 2] * k - q[..., 1] * s
    return np.hypot(np.hypot(q[..., 0], z) - R, y / flat) - r

# ---------------------------------------------------------------- the cat
def paw(p, x, z, y=.03, s=1.0):
    d = ball(p, (x, y, z), (.037 * s, .031 * s, .052 * s))
    for i in (-1.5, -.5, .5, 1.5):
        d = join(d, ball(p, (x + i * .0165 * s, y - .006 * s, z + (.043 - abs(i) * .006) * s), (.0115 * s, .021 * s, .022 * s)), .006)
    return d

def ear(p, s):
    a, b = V(s * .054, .826, .083), V(s * .086, .958, .072)
    d = b - a; L = np.linalg.norm(d); u = d / L; q = p - a; t = q @ u; w = q - t[..., None] * u
    side = np.cross(u, V(0, 0, 1)); side /= np.linalg.norm(side); side = side * .96 + V(0, 0, 1) * s * -.28; side /= np.linalg.norm(side); front = np.cross(side, u)
    k = np.clip(t / L, 0, 1); half = (.052 * (1 - k) ** .78 + .004) * (1 - .55 * np.clip(-(t - .02) / .06, 0, 1) ** 1.5)
    X, Z = w @ side, w @ front; Z = Z if front[2] > 0 else -Z
    shell = np.sqrt((X / half) ** 2 + (Z / (.02 * (1 - k * .6))) ** 2 + 1e-9); body = (shell - 1) * .02 * (1 - k * .6)
    body = np.maximum(body, np.maximum(t - L, -t - .045))
    inner = np.sqrt((X / (half * .66 + 1e-4)) ** 2 + ((Z - .02) / .02) ** 2 + 1e-9); hollow = np.maximum((inner - 1) * .013, np.maximum(t - L * .84, .012 - t))
    return cut(body, hollow, .006)

def head(p, open_eye):
    d = ball(p, (0, .772, .098), (.092, .08, .092))
    d = join(d, ball(p, (0, .80, .125), (.062, .046, .06)), .03)
    for s in (-1, 1):
        d = join(d, ball(p, (s * .052, .742, .118), (.044, .04, .052)), .03)
    d = join(d, limb(p, (0, .795, .165), (0, .757, .208), .021, .0165), .028)
    for s in (-1, 1):
        d = join(d, ball(p, (s * .0205, .732, .196), (.0262, .0225, .029)), .017)
        d = join(d, ear(p, s), .034)
    d = join(d, ball(p, (0, .709, .182), (.022, .016, .026)), .012)
    d = join(d, ball(p, (0, .7575, .2215), (.0145, .0085, .009)), .005)                                 # nose
    d = cut(d, limb(p, (0, .748, .234), (0, .728, .232), .0022, .0022), .004)                           # lip
    for s in (-1, 1):
        d = cut(d, path(p, curve([(0, .727, .231), (s * .016, .7155, .225), (s * .034, .718, .205), (s * .048, .729, .178)], 8), .0032, .002), .006)
        d = join(d, path(p, curve([(s * .013, .800, .183), (s * .038, .8215, .170), (s * .070, .818, .134)], 8), .0075, .004), .018)   # brow
        e, turn = V(s * .0455, .786, .163), s * .55; shut = open_eye is not None and s != open_eye
        inner, outer = (s * .0145, .7735, .190), (s * .078, .800, .136); high = [inner, (s * .031, .7995, .1895), (s * .053, .8065, .173), outer]; low = [inner, (s * .034, .7655, .1925), (s * .057, .7705, .1745), outer]
        if shut:                                                                                       # one full lid, closed on a single line
            d = join(d, ball(p, e + V(0, .003, .002), (.031, .0235, .019), 0, turn), .012)
            d = cut(d, path(p, curve([(s * .0135, .7765, .1935), (s * .034, .7685, .199), (s * .057, .773, .182), (s * .079, .793, .141)], 12), .0046, .003), .005)
            d = join(d, path(p, curve([(s * .015, .7685, .1895), (s * .034, .7605, .1935), (s * .058, .7645, .176), (s * .076, .782, .142)], 12), .0042, .002), .006)
        else:                                                                                          # a round eye set in a carved almond
            d = cut(d, ball(p, e + V(s * .001, 0, .011), (.034, .0205, .0165), 0, turn), .006)
            if open_eye is None: d = join(d, ball(p, e, (.0285, .0185, .018), 0, turn), .002)              # a Guardian's is set in the game, and burns
            for c in (high, low): d = join(d, path(p, curve(c, 12), .0052, .0034), .005)
    return d

def cat(p, raised):
    big = 1.07 if raised else 1.0
    d = limb(p, (0, .185, -.115), (0, .45, .03), .140 * big, .106 * big)                                  # back and belly
    d = join(d, ball(p, (0, .44, .068), (.104 * big, .15, .098), -.2), .09)                             # breast
    d = join(d, limb(p, (0, .53, .055), (0, .725, .085), .088 * big, .064), .09)                         # neck
    for s in (-1, 1):
        d = join(d, ball(p, (s * .082, .435, .045), (.05, .115, .078), .18), .035)                       # shoulder
        d = join(d, ball(p, (s * .108, .165, -.075), (.064, .142, .138), .22), .012)                     # haunch
        d = join(d, limb(p, (s * .118, .036, -.12), (s * .118, .033, .055), .036, .032), .02)
        d = join(d, paw(p, s * .121, .085, .029), .012)
        if raised and s == 1: continue
        d = join(d, path(p, curve([(s * .074, .42, .07), (s * .066, .27, .105), (s * .060, .15, .122), (s * .058, .045, .130)], 10), .053, .0285), .035)
        d = join(d, paw(p, s * .058, .152, .031, 1.05), .01)
    if raised:                                                                                          # one paw up, palm out
        d = join(d, path(p, curve([(.084, .435, .06), (.104, .375, .135), (.112, .372, .192), (.108, .43, .222), (.104, .51, .238)], 10), .052, .031), .035)
        c = V(.103, .548, .243); d = join(d, ball(p, c, (.044, .046, .029), .12), .012)
        for i in (-1.5, -.5, .5, 1.5):
            d = join(d, ball(p, c + V(i * .0205, .04 - abs(i) * .0075, .004), (.0135, .024, .02)), .005)
            d = join(d, ball(p, c + V(i * .0195, .037 - abs(i) * .0075, .0235), (.0085, .012, .006)), .002)
        d = join(d, ball(p, c + V(0, -.008, .0265), (.021, .017, .009)), .003)
    d = join(d, head(p, -1 if raised else None), .022)
    t = curve([(.0, .12, -.20), (-.045, .055, -.245), (-.13, .034, -.225), (-.19, .032, -.12), (-.202, .031, .0), (-.192, .030, .10), (-.158, .028, .185), (-.118, .027, .215)])
    d = join(d, path(p, t, .040, .017), .012)
    # collar: two cords and a hanging jewel
    for y, R, r in ((.614, .0905, .0075), (.592, .097, .0075)): d = np.minimum(d, ring(p, (0, y, .0715), R * big, r, .32))
    d = join(d, ring(p, (0, .603, .0705), .0905 * big, .011, .32, 1.6), .003)
    d = join(d, ball(p, (0, .543, .176 + .006 * (big > 1)), (.0205, .027, .013), -.25), .004); d = np.maximum(d, -p[..., 1])
    return d

# ---------------------------------------------------------------- mesh
def field(f, h, m=8):
    """Samples f on a grid, but only in the blocks its surface passes through."""
    lo, hi = V(-.24, -.012, -.30), V(.24, 1.0, .30); n = np.ceil((hi - lo) / h / m).astype(int) * m; ax = [lo[i] + np.arange(n[i], dtype=np.float32) * h for i in range(3)]
    b = n // m; mid = np.stack(np.meshgrid(*[lo[i] + (np.arange(b[i]) + .5) * m * h for i in range(3)], indexing='ij'), -1).astype(np.float32).reshape(-1, 3); near = f(mid)
    out = np.repeat(np.repeat(np.repeat(near.reshape(b), m, 0), m, 1), m, 2); todo = np.flatnonzero(np.abs(near) < m * h * 1.2)
    cell = np.stack(np.meshgrid(*[np.arange(m)] * 3, indexing='ij'), -1).reshape(-1, 3)
    for part in np.array_split(todo, max(1, len(todo) // 500)):
        at = np.stack(np.unravel_index(part, b), -1) * m; i = (at[:, None] + cell).reshape(-1, 3); out[i[:, 0], i[:, 1], i[:, 2]] = f(np.stack([ax[k][i[:, k]] for k in range(3)], -1))
    return out, lo

def sculpt(raised, h, faces, look):
    f = lambda p: cat(p, raised); g, lo = field(f, h); v, t, _, _ = marching_cubes(g, 0, spacing=(h, h, h)); v = (v + lo).astype(np.float32); t = t[:, ::-1]
    full = (v, t)
    if faces < len(t): v, t = fast_simplification.simplify(v, t.astype(np.int32), target_reduction=1 - faces / len(t), agg=4)
    return tuple(normals(f, *m) for m in ((v, t), full)[:1 + look])

def normals(f, v, t):
    e = .0018; n = np.stack([f(v + e * a) - f(v - e * a) for a in np.eye(3, dtype=np.float32)], -1); n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-9)
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
    if np.mean(np.sum(np.cross(b - a, c - a) * n[t[:, 0]], -1) > 0) < .5: t = t[:, ::-1]
    return v.astype(np.float32), n.astype(np.float32), t.astype(np.uint32)

def write(meshes):
    js = dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=list(range(len(meshes))))], nodes=[], meshes=[], accessors=[], bufferViews=[]); blob = b''
    def acc(a, kind, target, **k):
        nonlocal blob; js['bufferViews'].append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target, **({'byteStride': k.pop('stride')} if 'stride' in k else {}))); blob += a.tobytes(); blob += b'\0' * (-len(blob) % 4)
        js['accessors'].append(dict(bufferView=len(js['bufferViews']) - 1, type=kind, **k)); return len(js['accessors']) - 1
    for i, (name, (v, n, t)) in enumerate(meshes.items()):
        n8 = np.zeros((len(n), 4), np.int8); n8[:, :3] = np.round(n * 127)
        p = acc(v, 'VEC3', 34962, componentType=5126, count=len(v), min=v.min(0).tolist(), max=v.max(0).tolist()); q = acc(n8, 'VEC3', 34962, componentType=5120, normalized=True, count=len(v), stride=4)
        x = acc(t.astype(np.uint16).ravel(), 'SCALAR', 34963, componentType=5123, count=t.size); js['meshes'].append(dict(name=name, primitives=[dict(attributes=dict(POSITION=p, NORMAL=q), indices=x)])); js['nodes'].append(dict(name=name, mesh=i))
    js['buffers'] = [dict(byteLength=len(blob))]; j = json.dumps(js, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    OUT.write_bytes(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(blob)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(blob), 0x004E4942) + blob)

def preview(meshes, to, size=620):
    """Splats the dense meshes from a few sides, lit like the hall, to judge a sculpt without opening the game."""
    from PIL import Image
    rows = []
    for v, n, t in meshes:
        row = []
        for yaw, crop in ((0, 0), (.7, 0), (1.57, 0), (2.7, 0), (.25, 1)):
            c, s = np.cos(yaw), np.sin(yaw); R = np.array([[c, 0, -s], [0, 1, 0], [s, 0, c]]); P, N = v @ R.T, n @ R.T
            scale, cy, cx = (size * 2.6, .79, 0) if crop else (size * .96, .5, 0); x = ((P[:, 0] - cx) * scale + size * .32).astype(int); y = ((cy - P[:, 1]) * scale + size / 2).astype(int); W = int(size * .64)
            ok = (x >= 1) & (x < W - 1) & (y >= 1) & (y < size - 1) & (N[:, 2] > 0); o = np.argsort(P[ok, 2]); L = np.array([-.5, .65, .6]); L = L / np.linalg.norm(L); H = L + [0, 0, 1]; H /= np.linalg.norm(H)
            sh = .16 + .72 * np.clip(N[ok] @ L, 0, 1) + .12 * N[ok][:, 1] + .35 * np.clip(N[ok] @ H, 0, 1) ** 30; im = np.full((size, W, 3), 28, np.uint8); col = np.clip(sh[:, None] * [235, 190, 110], 0, 255).astype(np.uint8)
            z = np.full((size, W), -9.); r = 3 if crop else 2
            for dx in range(-r + 1, r + 1):
                for dy in range(-r + 1, r + 1):
                    X, Y = np.clip(x[ok] + dx, 0, W - 1), np.clip(y[ok] + dy, 0, size - 1); np.maximum.at(z, (Y, X), P[ok, 2]); hit = P[ok, 2] >= z[Y, X] - .004; im[Y[hit], X[hit]] = col[hit]
            row.append(im)
        rows.append(np.concatenate(row, 1))
    Image.fromarray(np.concatenate(rows, 0)).save(to)

if __name__ == '__main__':
    from multiprocessing import Pool
    with Pool(2) as pool: (sit, *a), (up, *b) = pool.starmap(sculpt, [(False, .004, 7000, len(sys.argv) > 1), (True, .0026, 30000, len(sys.argv) > 1)])
    write(dict(sit=sit, raised=up)); print({k: (len(m[0]), len(m[2]), m[0].min(0).round(3).tolist(), m[0].max(0).round(3).tolist()) for k, m in dict(sit=sit, raised=up).items()}, OUT.stat().st_size)
    if a: preview([*a, *b], sys.argv[1])
