"""Leba's crown: the painter's camera never saw the back of her skull, so grey and white flecks were left in the black fur.
This finds that skin on the body model and settles it to the black around it. python3 tools/clean-crown.py [out.webp]"""
import os, sys, numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); from glb import G
g = G(f'{H}/../assets/models/four.glb'); print(g.j.get('extensionsUsed'), g.j['meshes'][0]['primitives'][0]['attributes'])
pr = g.j['meshes'][0]['primitives'][0]; P = g.acc(pr['attributes']['POSITION']).astype('f4'); U = g.acc(pr['attributes']['TEXCOORD_0']).astype('f4'); F = g.acc(pr['indices']).reshape(-1, 3).astype(int)
a = g.j['accessors'][pr['attributes']['TEXCOORD_0']];
if a['componentType'] == 5123: U /= 65535
print('bounds', P.min(0), P.max(0)); src = f'{H}/../assets/coats/four-leba.webp'; im = Image.open(src).convert('RGB'); W = im.size[0]
c = P[F].mean(1); print('top z', P[P[:, 1] > .5][:, 2].min(), P[P[:, 1] > .5][:, 2].max())
eye = float(sys.argv[2]) if len(sys.argv) > 2 else None
top = P[:, 1] > .5; z0, z1 = P[top][:, 2].min(), P[top][:, 2].max(); cut = z1 - .075 if eye is None else eye
sel = (c[:, 1] > .475) & (c[:, 2] < cut); print('faces', sel.sum())
m = Image.new('L', (W, W), 0); d = ImageDraw.Draw(m)
for t in F[sel]: d.polygon([tuple(U[i] * W) for i in t], fill=255)
A = np.asarray(im).astype('f4'); M = nd.binary_dilation(np.asarray(m) > 0, iterations=3); L = A.mean(2)
red = A[..., 0] - A[..., 2]; purple = (A[..., 2] - A[..., 1]) > 22  # robe
black = np.median(L[M & (L < 60)]); print('median black', black)
hot = M & (L > black + 20) & ~purple & (red < 38)  # leave the pink inside the ears
hot = nd.binary_dilation(hot, iterations=4) & M & ~purple; w = nd.gaussian_filter(hot.astype('f4'), 2.5)[..., None]; w = np.clip(w * 1.6, 0, 1)
det = L - nd.gaussian_filter(L, 6); tgt = np.stack([black + np.clip(det, -8, 8) + k for k in (0, -.5, 2)], 2)
out = np.clip(A * (1 - w) + tgt * w, 0, 255).astype('u1'); Image.fromarray(out).save(sys.argv[1] if len(sys.argv) > 1 else src, quality=88, method=6); print('settled', round(hot.mean() * 100, 2), '% of the coat')
