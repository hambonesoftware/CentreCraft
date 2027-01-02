"""Paint the tileable surface textures used by realism.mjs.

Everything is generated here; no photographs or third-party textures are used.
Writes two strips of 512 px tiles, one tile per material, top to bottom:
  textures/surfaces.jpg  colour, where mid grey means "the building's own colour"
  textures/relief.jpg    red/green = surface slope, blue = 1 on brick, 0 on mortar
Run: python scripts/bake-materials.py
"""
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

N = 512
rng = np.random.default_rng(1819)          # the college's founding year
yy, xx = np.mgrid[0:N, 0:N] / N
clamp = lambda a, lo=0, hi=1: np.clip(a, lo, hi)
smooth = lambda a, lo, hi: (lambda t: t * t * (3 - 2 * t))(clamp((a - lo) / (hi - lo)))
blur = lambda a, s: nd.gaussian_filter(a, s, mode='wrap')


def cloud(scale, falloff=1.6, sx=1, sy=1):
    """Seamless noise with features down from 1/scale of the tile, mean 0, about +-1."""
    f = np.fft.fft2(rng.normal(size=(N, N)))
    k = np.hypot(np.fft.fftfreq(N)[:, None] * N * sy, np.fft.fftfreq(N)[None] * N * sx)
    a = np.fft.ifft2(f * np.where(k < scale * .5, 0, (np.maximum(k, scale) / scale) ** -falloff)).real
    return a / (a.std() * 2)


def pack(rgb, height, mask=None, bump=6.):
    """Mid-grey-centred colour plus slopes from a height map in pixels."""
    dx = (np.roll(height, 1, 1) - np.roll(height, -1, 1)) * bump
    dy = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) * bump
    l = np.sqrt(dx * dx + dy * dy + 1)
    relief = np.stack([dx / l * .5 + .5, dy / l * .5 + .5, np.ones((N, N)) if mask is None else mask], -1)
    if rgb.ndim == 2:
        rgb = np.repeat(rgb[..., None], 3, -1)
    return clamp(rgb), clamp(relief)


def units(rows, cols, joint, bond=.5, wobble=.006):
    """Running bond. Returns distance into each unit, its row and column ids."""
    w = cloud(10) * wobble
    v = (yy + w * .5) % 1 * rows
    r = np.floor(v).astype(int)
    u = (xx + cloud(8) * wobble * .5) % 1 * cols + (r % 2) * bond
    c = np.floor(u).astype(int) % cols
    a, b = u % 1, v % 1
    d = np.minimum(np.minimum(a, 1 - a) * N / cols, np.minimum(b, 1 - b) * N / rows)
    return d, r, c, a, b


def brick():
    d, r, c, a, b = units(18, 6, 0)
    grit, pits, body = cloud(90, .9), cloud(40, 1.2), cloud(14)
    edge = smooth(d + grit * .9 + pits * .5, 1.7, 3.5)
    tone, warm, fire = (rng.random((18, 6)) for _ in range(3))
    L = .40 + .20 * tone[r, c]
    L = np.where(fire[r, c] > .93, L * .62, np.where(fire[r, c] < .07, L * 1.22, L))
    L = L * (1 + body * .10 + grit * .10) * (1 - .30 * (pits < -.95))
    w = (warm[r, c] - .5)
    rgb = np.stack([L * (1 + .10 * w), L * (1 - .05 * w), L * (1 - .22 * w)], -1)
    mortar = (.50 + grit * .07 + body * .05)[..., None] * np.array([1, .985, .95])
    rgb = mortar * (1 - edge[..., None]) + rgb * edge[..., None]
    rgb *= (1 - .32 * np.exp(-((d - 1.2) / 1.5) ** 2))[..., None]        # shade under each arris
    h = edge * (1.5 + .5 * tone[r, c]) + grit * .16 + pits * .12
    return pack(rgb, blur(h, .55), edge, 1.0)


def stone():
    grit, body, vein = cloud(120, .8), cloud(6), cloud(9, 1.3, sx=3, sy=.6)
    L = .5 * (1 + grit * .035 + body * .045 - .05 * clamp(vein - .9))
    return pack(L, blur(grit, .6) * .28 + body * .2, None, 1.0)


def shingle():
    rows, d = 14, np.zeros((N, N))
    v = yy * rows; r = np.floor(v).astype(int); b = v % 1
    tab = np.zeros((N, N)); edge = np.ones((N, N)); lift = np.zeros((N, N))
    for i in range(rows):
        cuts = np.sort((np.arange(9) + rng.random(9) * .72) / 9 * N)
        x = np.arange(N)
        k = np.searchsorted(cuts, x) % 9
        tones, thick = rng.random(9), rng.random(9)
        m = r == i
        near = np.min(np.abs(((x[:, None] - cuts[None]) + N / 2) % N - N / 2), 1)
        tab[m] = np.broadcast_to(tones[k], (N, N))[m]
        lift[m] = np.broadcast_to(thick[k], (N, N))[m]
        edge[m] = np.broadcast_to(smooth(near, .3, 1.8), (N, N))[m]
    grit, body = cloud(150, .5), cloud(5)
    # The butt of each course throws a thin shadow on the one below it.
    butt = smooth(1 - b, .0, .10 + .07 * lift.mean())
    L = (.36 + .26 * tab) * (1 + grit * .17 + body * .10) * (.55 + .45 * edge) * (.42 + .58 * butt)
    h = ((1 - b) * 1.9 + lift * .8) * edge + grit * .28      # thickest at the butt
    return pack(np.stack([L * 1.01, L, L * .985], -1), blur(h, .5), None, .9)


def concrete():
    grit, body, stain = cloud(130, .5), cloud(5), cloud(11, 1.5)
    agg = blur((rng.random((N, N)) > .985).astype(float), .8) * 3
    L = .5 * (1 + grit * .09 + body * .07 - .13 * clamp(stain - .6)) + agg * .05 - .10 * (cloud(60, .8) < -1.3)
    return pack(np.stack([L, L * .992, L * .97], -1), blur(grit, .6) * .5 + agg * .4, None, .8)


def asphalt():
    grit, body, patch = cloud(170, .25), cloud(5), cloud(3)
    agg = blur((rng.random((N, N)) > .955).astype(float), .65)
    crack = np.exp(-(np.abs(cloud(7, 1.35)) / .012) ** 2) * (cloud(4) > .45)
    L = .46 * (1 + grit * .24 + body * .08 + patch * .06) + agg * .34 - blur(crack, .5) * .16
    return pack(L, grit * .8 + agg * 1.2 - crack, None, .7)


def strokes(count, draw, size=N * 2):
    """Draw overlapping blades or leaves from dark and deep to light and high."""
    img = Image.new('RGB', (size, size), (0, 0, 0)); dep = Image.new('L', (size, size), 0)
    a, b = ImageDraw.Draw(img), ImageDraw.Draw(dep)
    for i in range(count):
        x, y = rng.random(2) * size
        pts, col = draw(i / count)
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                q = [(x + px + ox, y + py + oy) for px, py in pts]
                if max(p[0] for p in q) < 0 or min(p[0] for p in q) > size or max(p[1] for p in q) < 0 or min(p[1] for p in q) > size:
                    continue
                a.polygon(q, fill=tuple(int(clamp(c, 0, 1) * 255) for c in col)); b.polygon(q, fill=int(40 + 215 * i / count))
    img = np.asarray(img.resize((N, N), Image.LANCZOS)) / 255
    return img, np.asarray(dep.resize((N, N), Image.LANCZOS)) / 255


def lawn():
    def blade(t):
        a, l, w = rng.random() * 6.283, 13 + rng.random() * 30, 1.4 + rng.random() * 1.5
        bend = (rng.random() - .5) * l * .5
        c, s = np.cos(a), np.sin(a)
        L = (.13 + .44 * t ** 1.3) * (.72 + .56 * rng.random())
        dry = rng.random() > .955
        col = (L * 1.34, L * 1.13, L * .62) if dry else (L * (.88 + .22 * rng.random()), L * 1.18, L * (.46 + .2 * rng.random()))
        return [(-s * w, c * w), (c * l * .6 - s * (w * .8 + bend * .4), s * l * .6 + c * (w * .8 + bend * .4)),
                (c * l - s * bend, s * l + c * bend), (c * l * .6 - s * (-w * .8 + bend * .4), s * l * .6 + c * (-w * .8 + bend * .4)), (s * w, -c * w)], col
    rgb, d = strokes(15000, blade)
    rgb = rgb / rgb.mean((0, 1)).max() * .47
    return pack(rgb * (1 + cloud(4)[..., None] * .10), blur(d, .5) * 3.4, None, .7)


def paver():
    # Herringbone: an 8 x 8 cell of 1 x 2 units repeated, 45 degrees to the joint grid.
    M = 16
    gx, gy = np.floor(xx * M).astype(int), np.floor(yy * M).astype(int)
    fx, fy = xx * M % 1, yy * M % 1
    k = (gx - gy) % 4
    horizontal = k < 2
    ix = np.where(horizontal, (gx - (k == 1)) % M, gx); iy = np.where(horizontal, gy, (gy - (k == 2)) % M)
    a = np.where(horizontal, (fx + (k == 1)) / 2, fx); b = np.where(horizontal, fy, (fy + (k == 2)) / 2)
    sx, sy = np.where(horizontal, 2, 1), np.where(horizontal, 1, 2)
    d = np.minimum(np.minimum(a, 1 - a) * sx, np.minimum(b, 1 - b) * sy) * N / M
    grit, body = cloud(100, .8), cloud(12)
    edge = smooth(d + grit * .6, .7, 2.3); tone, warm = rng.random((M, M)), rng.random((M, M)) - .5
    L = (.40 + .19 * tone[iy, ix]) * (1 + grit * .10 + body * .10) * (.42 + .58 * edge)
    w = warm[iy, ix]
    return pack(np.stack([L * (1 + .09 * w), L, L * (1 - .16 * w)], -1), blur(edge * 1.5 + grit * .2, .5), None, .9)


def bark():
    ridge = np.abs(cloud(9, 1.1, sx=1, sy=5)); fine = cloud(50, .8, sx=1, sy=3)
    h = smooth(ridge, .04, .55)
    L = (.20 + .38 * h) * (1 + fine * .22 + cloud(5) * .12)
    return pack(np.stack([L * 1.03, L, L * .95], -1), blur(h * 3 + fine * .6, .5), None, 1.)


def hedge():
    def leaf(t):
        a, l, w = rng.random() * 6.283, 17 + rng.random() * 12, 6.5 + rng.random() * 4
        c, s = np.cos(a), np.sin(a)
        L = (.05 + .55 * t ** 1.6) * (.7 + .6 * rng.random())
        o = [(0, 0), (.25, .8), (.55, 1), (.85, .55), (1, 0), (.85, -.55), (.55, -1), (.25, -.8)]
        return [(c * p * l - s * q * w, s * p * l + c * q * w) for p, q in o], (L * (.74 + .2 * rng.random()), L * 1.18, L * .46)
    rgb, d = strokes(6200, leaf)
    rgb = rgb / rgb.mean((0, 1)).max() * .47
    return pack(rgb, blur(d, .6) * 5, None, .8)


def noise():
    """Three scales of slow variation for weathering, read at low frequency."""
    a = np.stack([cloud(3), cloud(7), cloud(4, 1.2, sx=1, sy=.12)], -1)
    return clamp(a * .25 + .5), np.full((N, N, 3), .5)


LAYERS = [brick, stone, shingle, concrete, asphalt, lawn, paver, bark, hedge, noise]
if __name__ == '__main__':
    made = [f() for f in LAYERS]
    for i, name, q in ((0, 'surfaces', 88), (1, 'relief', 90)):
        strip = np.concatenate([m[i] for m in made]) * 255
        Image.fromarray(strip.round().astype(np.uint8)).save(f'textures/{name}.jpg', quality=q, subsampling=0, optimize=True)
    print([f.__name__ for f in LAYERS])
