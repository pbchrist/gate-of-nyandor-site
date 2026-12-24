"""Vellum for the pages: one for this telling, one for the other. python3 tools/make-paper.py"""
import os, numpy as np
from PIL import Image
from scipy import ndimage as nd
H = os.path.dirname(os.path.abspath(__file__)); W, Ht = 1000, 760; rng = np.random.default_rng(7)
def cloud(s, seed): r = np.random.default_rng(seed).random((Ht, W)).astype('f4'); g = nd.gaussian_filter(r, s, mode='wrap'); return (g - g.min()) / (g.max() - g.min())
def make(name, lo, hi, burn, seed):
    y, x = np.mgrid[0:Ht, 0:W].astype('f4'); d = np.minimum.reduce([x, y, W - 1 - x, Ht - 1 - y])
    edge = 7 + 11 * cloud(16, seed) + 9 * cloud(4, seed + 1) - 5; a = np.clip((d - edge) / 1.6, 0, 1)
    t = .45 * cloud(70, seed + 2) + .3 * cloud(18, seed + 3) + .25 * cloud(2, seed + 4); fib = nd.gaussian_filter(rng.random((Ht, W)).astype('f4'), (.6, 9)); fib = (fib - fib.mean()) / fib.std()
    c = np.array(lo)[None, None] * (1 - t[..., None]) + np.array(hi)[None, None] * t[..., None]; c = c + fib[..., None] * .012
    b = np.clip(1 - (d - edge) / (46 + 50 * cloud(30, seed + 5)), 0, 1)[..., None] ** 1.7; c = c * (1 - b * .62) + np.array(burn)[None, None] * b * .62
    for _ in range(26):  # foxing
        px, py, r = rng.random() * W, rng.random() * Ht, 2 + rng.random() ** 3 * 9; c -= (np.exp(-((x - px) ** 2 + (y - py) ** 2) / (2 * r * r)) * .1)[..., None] * np.array([.5, .8, 1.])
    for fx, ax in ((W * .5, x), (Ht * .5, y)):  # it has been folded
        k = ax - fx - 2 * np.sin((y if ax is x else x) / 90); c += (np.exp(-(k - 1.5) ** 2 / 3) * .05 - np.exp(-(k + 1.5) ** 2 / 5) * .07)[..., None]
    Image.fromarray((np.clip(np.dstack([c, a]), 0, 1) * 255).astype('u1'), 'RGBA').save(f'{H}/../assets/tex/{name}.webp', quality=80)
make('page', (.86, .76, .57), (.96, .90, .76), (.45, .25, .09), 11)
make('page-other', (.86, .64, .47), (.97, .83, .69), (.45, .13, .05), 41)
