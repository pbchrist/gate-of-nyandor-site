"""Pulls the standing robes from plum to the same deep amethyst as the four-legged ones. Run once: python3 tools/match-amethyst.py"""
import glob, numpy as np
from PIL import Image
for f in sorted(glob.glob('assets/coats/stand-*.webp')):
    im = Image.open(f).convert('RGB'); h = np.asarray(im.convert('HSV')).astype('f4').copy(); H, S, V = h[..., 0] * 360 / 255, h[..., 1] / 255, h[..., 2] / 255
    k = np.clip((H - 262) / 10, 0, 1) * np.clip((318 - H) / 10, 0, 1) * np.clip((S - .28) / .12, 0, 1)
    if k.mean() < .1: print('skip', f); continue
    H = H - 19 * k; S = np.clip(S * (1 + .12 * k), 0, 1); V = np.clip(V * (1 + .1 * k), 0, 1)
    h[..., 0] = H * 255 / 360; h[..., 1] = S * 255; h[..., 2] = V * 255
    Image.fromarray(h.round().astype('u1'), 'HSV').convert('RGB').save(f, quality=90, method=4); print(f, round(float(k.mean()), 2))
