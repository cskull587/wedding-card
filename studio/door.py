"""Carves the deodar temple door and casts its brass knockers.
Everything is modelled as a height map, so the card can light it live (diya flicker, finger light):
   door.webp / door_n.webp      one leaf (the other is its mirror): colour, and normals + metal mask
   lintel, post, step           carved surround and slate threshold
   ring                         the ring knocker, its own piece so that it can swing
   python studio/door.py <out folder> <folder holding lintel.png>
"""
import sys, math, os
import numpy as np, cv2
from PIL import Image
OUT, FONTS = sys.argv[1], sys.argv[2]
K = 2                                                    # supersample
rng = np.random.default_rng(4)


class Relief:
    def __init__(s, w, h):
        s.w, s.h = w, h; s.z = np.zeros((h * K, w * K), np.float32); s.metal = np.zeros_like(s.z)
        s.yy, s.xx = np.mgrid[0:h * K, 0:w * K].astype(np.float32) / K

    def mask(s, draw):
        m = np.zeros((s.h * K, s.w * K), np.uint8); draw(m); return m

    def bump(s, m, height, radius, round_=True, metal=False, mode='add'):
        d = cv2.distanceTransform((m > 127).astype(np.uint8), cv2.DIST_L2, 5) / K
        t = np.clip(d / radius, 0, 1); p = np.sqrt(1 - (1 - t) ** 2) if round_ else t
        if mode == 'add': s.z += p * height
        else: s.z = np.where(m > 127, np.maximum(s.z, height * p + mode), s.z)
        if metal: s.metal = np.maximum(s.metal, (m > 127).astype(np.float32))

    def poly(s, pts, *a, **k): s.bump(s.mask(lambda m: cv2.fillPoly(m, [np.round(np.array(pts) * K).astype(np.int32)], 255, cv2.LINE_AA)), *a, **k)
    def rect(s, x, y, w, h, *a, **k): s.poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], *a, **k)
    def disc(s, x, y, r, *a, **k): s.bump(s.mask(lambda m: cv2.circle(m, (round(x * K), round(y * K)), round(r * K), 255, -1, cv2.LINE_AA)), *a, **k)

    def beads(s, x0, y0, x1, y1, r, gap, height=6, metal=False):
        n = max(1, round(math.hypot(x1 - x0, y1 - y0) / gap)); m = s.mask(lambda m: [cv2.circle(m, (round((x0 + (x1 - x0) * i / n) * K), round((y0 + (y1 - y0) * i / n) * K)), round(r * K), 255, -1, cv2.LINE_AA) for i in range(n + 1)])
        s.bump(m, height, r, metal=metal)

    def rope(s, x0, y0, x1, y1, w, height=8, pitch=17):    # twisted moulding
        vert = abs(y1 - y0) > abs(x1 - x0); a, b = (s.yy, s.xx - x0) if vert else (s.xx, s.yy - y0)
        lo, hi = (min(y0, y1), max(y0, y1)) if vert else (min(x0, x1), max(x0, x1))
        on = (np.abs(b) < w / 2) & (a >= lo) & (a <= hi); prof = np.sqrt(np.clip(1 - (2 * b / w) ** 2, 0, 1))
        s.z += on * prof * height * (.62 + .38 * np.abs(np.sin((a + b * 1.1) * math.pi / pitch)))

    def petals(s, cx, cy, r0, r1, n, height, turn=0., fat=.5):
        def d(m):
            for i in range(n):
                a = turn + i / n * 2 * math.pi; L = r1 - r0; pts = []
                for k in range(25):
                    t = k / 24; w = math.sin(math.pi * t ** .8) * L * fat * .5; pts.append((r0 + t * L, w))
                pts += [(p, -q) for p, q in reversed(pts)]
                cv2.fillPoly(m, [np.round(np.array([(cx + p * math.cos(a) - q * math.sin(a), cy + p * math.sin(a) + q * math.cos(a)) for p, q in pts]) * K).astype(np.int32)], 255, cv2.LINE_AA)
        # drawn in two passes so neighbours stay separate
        s.bump(s.mask(d), height, (r1 - r0) * fat * .34)

    def text(s, png, height, r=3, metal=False):               # mask drawn by inscription.mjs
        s.bump(cv2.resize(cv2.imread(png, 0), (s.w * K, s.h * K), interpolation=cv2.INTER_AREA), height, r, metal=metal)


def wood(R, vertical=True, seed=1):
    """growth rings, pores and tool marks that follow the plank"""
    r = np.random.default_rng(seed); H, W = R.z.shape
    def noise(sx, sy):
        n = cv2.GaussianBlur(r.standard_normal((H, W)).astype(np.float32), (0, 0), sx, None, sy); return n / (n.std() + 1e-6)
    a, b = (R.yy, R.xx) if vertical else (R.xx, R.yy)
    S = (lambda q, w: noise(q, w)) if vertical else (lambda q, w: noise(w, q))
    warp = S(14 * K, 90 * K) * 7 + S(5 * K, 40 * K) * 1.6
    ring = (b + warp) / 7.5; ph = ring - np.floor(ring); late = np.clip((ph - .55) / .38, 0, 1) * (1 - np.clip((ph - .95) / .05, 0, 1))
    fibre = S(.6 * K, 16 * K); pore = np.clip(S(.5 * K, 7 * K) - 1.35, 0, 1)
    tone = .46 + .3 * late + .07 * fibre + .5 * pore + .07 * S(40 * K, 120 * K)
    return tone.astype(np.float32), late * .5 - pore * 1.2 + fibre * .16


def finish(R, name, vertical=True, seed=1, q=84, grain=None):
    tone, fine = wood(R, vertical, seed)
    z = cv2.GaussianBlur(R.z, (0, 0), 1.1 * K) + cv2.GaussianBlur(fine, (0, 0), .5 * K) * .55 * (1 - R.metal)
    gx, gy = cv2.Sobel(z, cv2.CV_32F, 1, 0, ksize=3) * K / 8, cv2.Sobel(z, cv2.CV_32F, 0, 1, ksize=3) * K / 8
    n = np.dstack([-gx, gy, np.full_like(gx, 1.0)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    # hollows hold soot and oil, ridges are worn pale
    hol = np.clip((cv2.GaussianBlur(R.z, (0, 0), 7 * K) - R.z) / 9, -1, 1) + .6 * np.clip((cv2.GaussianBlur(R.z, (0, 0), 2.4 * K) - R.z) / 4, -1, 1)
    pale, dark = np.array([172, 104, 58.]), np.array([62, 29, 15.])
    col = pale + (dark - pale) * np.clip(tone, 0, 1)[..., None]
    col *= (1 - .62 * np.clip(hol, 0, 1.2))[..., None]; col += np.clip(-hol, 0, 1)[..., None] * np.array([44, 30, 18.])
    br = np.array([214, 158, 66.]) * (1 - .5 * np.clip(hol, 0, 1))[..., None]; m = cv2.GaussianBlur(R.metal, (0, 0), .5 * K)[..., None]
    col = col * (1 - m) + br * m
    size = (R.w, R.h); sm = lambda im: cv2.resize(im.astype(np.float32), size, interpolation=cv2.INTER_AREA)
    Image.fromarray(sm(col).clip(0, 255).astype(np.uint8)).save(f'{OUT}/{name}.webp', quality=q, method=6)
    nn = sm(n); nm = np.dstack([nn[..., 0] * .5 + .5, nn[..., 1] * .5 + .5, sm(R.metal)])
    Image.fromarray((nm * 255).clip(0, 255).astype(np.uint8)).save(f'{OUT}/{name}_n.webp', quality=88, method=6)
    print(name, size, os.path.getsize(f'{OUT}/{name}.webp') // 1024, '+', os.path.getsize(f'{OUT}/{name}_n.webp') // 1024, 'KB')


def leaf():
    W, H = 460, 1380; R = Relief(W, H)
    R.rect(0, 0, W, H, 10, 8)
    # border: rope, beads, lotus-petal frieze
    for x in (16, W - 16): R.rope(x, 0, x, H, 15)
    for x in (34, W - 34): R.beads(x, 12, x, H - 12, 4.2, 12.5, 5)
    px0, px1 = 52, W - 52; panels = [(40, 392), (432, 800), (990, 1340), (840, 950)]
    for y in (20, 412, 820, 970, H - 20): R.rope(px0 - 8, y, px1 + 8, y, 13)
    for y0, y1 in panels:                                    # sunk panels with a stepped edge
        for i, d in enumerate((0, 9, 18)): R.rect(px0 + d, y0 + d, px1 - px0 - 2 * d, y1 - y0 - 2 * d, -7, 4)
    cx = W / 2
    # upper panel: cusped arch over a latticed window
    y0, y1 = panels[0]; ax0, ax1, base, spring = px0 + 34, px1 - 34, y1 - 30, y0 + 150
    pts = [(ax0, base), (ax0, spring)]; n = 7
    for i in range(n):
        for k in range(1, 13):
            t = (i + k / 12) / n; a = math.pi * (1 - t); rx, ry = (ax1 - ax0) / 2, 118; c = abs(math.sin(math.pi * k / 12)) * 11
            pts.append((cx + math.cos(a) * (rx - c), spring - math.sin(a) ** .82 * (ry - c)))
    pts += [(ax1, spring), (ax1, base)]
    out = [(cx + (x - cx) * 1.13, base + 10 + (y - base) * 1.1) for x, y in pts]; R.poly(out, 13, 9); R.poly(pts, -17, 5)
    inner = R.mask(lambda m: cv2.fillPoly(m, [np.round(np.array(pts) * K).astype(np.int32)], 255)) > 127
    g = 31; u, v = (R.xx - cx + R.yy - base) / g, (R.xx - cx - R.yy + base) / g
    lat = np.minimum(np.abs(u - np.round(u)), np.abs(v - np.round(v))) * g; R.z += inner * np.clip(1 - (lat / 5.2) ** 2, 0, 1) ** .5 * 12
    for i in range(-8, 9):
        for j in range(-12, 13):
            x, y = cx + (i + j) * g / 2, base + (i - j) * g / 2
            if 0 < x < W and 0 < y < H and inner[int(y * K), int(x * K)]: R.disc(x, y, 5.4, 6, 5)
    # middle panel: the great lotus
    y0, y1 = panels[1]; cy = (y0 + y1) / 2
    R.disc(cx, cy, 146, 6, 12); R.petals(cx, cy, 84, 143, 20, 13, 0, .42); R.petals(cx, cy, 50, 98, 14, 14, .22, .5); R.petals(cx, cy, 20, 60, 9, 13, 0, .62)
    R.disc(cx, cy, 22, 9, 10); R.beads(cx - 146, cy, cx - 146, cy, 1, 1)
    for i in range(44): a = i / 44 * 2 * math.pi; R.disc(cx + math.cos(a) * 152, cy + math.sin(a) * 152, 4, 5, 4)
    R.disc(cx, cy, 13, 15, 12, metal=True)
    for sx in (-1, 1):
        for sy in (-1, 1): R.petals(cx + sx * 138, cy + sy * 146, 0, 36, 8, 9, .2, .5); R.disc(cx + sx * 138, cy + sy * 146, 8, 8, 7)
    # lower panel: diamond and leaves, the pattern of the Kullu shawl
    y0, y1 = panels[2]; cy = (y0 + y1) / 2; dw, dh = 138, 132
    for k, (q, z) in enumerate(((1, 12), (.8, -9), (.62, 11), (.42, -9), (.26, 14))): R.poly([(cx, cy - dh * q), (cx + dw * q, cy), (cx, cy + dh * q), (cx - dw * q, cy)], z, 6)
    for sx in (-1, 1):
        for sy in (-1, 1):
            for j in range(4):
                a = math.atan2(sy, sx) + (j - 1.5) * .34; x, y = cx + sx * 160, cy + sy * 142
                R.petals(x, y, 6, 64 - abs(j - 1.5) * 9, 1, 11, a + math.pi, .36)
    for i in range(4): x = px0 + 56 + i * (px1 - px0 - 112) / 3; R.petals(x, 895, 7, 36, 10, 12, 0, .5); R.disc(x, 895, 9, 10, 8)          # frieze of small lotuses
    for i in range(3): x = px0 + 56 + (i + .5) * (px1 - px0 - 112) / 3; R.poly([(x, 870), (x + 11, 895), (x, 920), (x - 11, 895)], 10, 6)
    for y in (412, 820, 970): R.beads(px0 + 10, y - 13, px1 - 10, y - 13, 3.4, 11, 4); R.beads(px0 + 10, y + 13, px1 - 10, y + 13, 3.4, 11, 4)
    # brass studs and a ring pull on the meeting edge (x = W side is the centre of the doorway)
    for y in (20, 412, 820, 970, H - 20):
        for x in (34, cx, W - 34): R.disc(x, y, 11, 13, 10, metal=True)
    hx, hy = 394, 566; R.petals(hx, hy, 8, 36, 8, 9, .39, .6); R.disc(hx, hy, 19, 12, 12, metal=True)      # the plate: app.js hangs the ring here
    finish(R, 'door', True, 7)


def lintel():
    W, H = 1000, 420; R = Relief(W, H); R.rect(0, -30, W, H + 60, 8, 10)
    R.rope(0, 18, W, 18, 18, 9, 20); R.rope(0, 250, W, 250, 18, 9, 20)
    R.rect(118, 44, W - 236, 188, -9, 6); R.rect(130, 56, W - 260, 164, -7, 5)
    R.text(f'{FONTS}/lintel.png', 15, 5)
    for x in (62, W - 62): R.petals(x, 138, 22, 50, 12, 12, 0, .45); R.petals(x, 138, 6, 28, 8, 11, .3, .55); R.disc(x, 138, 9, 12, 8, metal=True)
    for i in range(11):
        x = W / 2 + (i - 5) * 92; R.petals(x, 304, 8, 38, 10, 12, .3 * (i % 2), .5); R.disc(x, 304, 9, 10, 8)
        if i < 10: R.poly([(x + 46, 280), (x + 60, 304), (x + 46, 328), (x + 32, 304)], 10, 7); R.poly([(x + 46, 292), (x + 53, 304), (x + 46, 316), (x + 39, 304)], -7, 4)
    R.beads(12, 352, W - 12, 352, 5, 15, 6)
    for i in range(26): x = i * 40; R.petals(x, 366, 0, 34, 1, 13, math.pi / 2, .92); R.petals(x + 20, 366, 0, 22, 1, 9, math.pi / 2, .8)
    R.rope(0, 409, W, 409, 18, 10, 20)
    finish(R, 'lintel', False, 21, 82)


def post():
    W, H = 100, 1400; R = Relief(W, H); R.rect(0, -20, W, H + 40, 8, 8); m = W / 2; n = 12
    for q in (11, W - 11): R.rope(q, 0, q, H, 15, 9)
    for i in range(n):
        y = 46 + i * (H - 92) / (n - 1); R.petals(m, y, 5, 33, 8, 12, .39 * (i % 2), .55); R.disc(m, y, 7, 9, 7)
        if i < n - 1: yy = y + (H - 92) / (n - 1) / 2; R.poly([(m, yy - 20), (m + 19, yy), (m, yy + 20), (m - 19, yy)], 10, 7); R.poly([(m, yy - 10), (m + 9, yy), (m, yy + 10), (m - 9, yy)], -7, 4)
    finish(R, 'post', True, 33, 82)


def step():
    """worn slate threshold"""
    W, H = 1000, 260; R = Relief(W, H); r = np.random.default_rng(9)
    for y, h, z in ((0, 74, 20), (80, 82, 13), (168, 100, 6)):
        x = -r.integers(0, 90)
        while x < W: w = int(r.integers(210, 380)); R.rect(x + 3, y + 3, w - 6, h - 5, z, 9); x += w
    def noise(q): n = cv2.GaussianBlur(r.standard_normal(R.z.shape).astype(np.float32), (0, 0), q * K); return n / n.std()
    R.z += noise(9) * 1.3 + noise(3) * .5 + noise(1) * .22; tone = noise(26) * .06 + noise(5) * .05 + noise(1.2) * .05
    z = cv2.GaussianBlur(R.z, (0, 0), .9 * K); gx, gy = cv2.Sobel(z, cv2.CV_32F, 1, 0) * K / 8, cv2.Sobel(z, cv2.CV_32F, 0, 1) * K / 8
    n = np.dstack([-gx, gy, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    hol = np.clip((cv2.GaussianBlur(R.z, (0, 0), 8 * K) - R.z) / 9, 0, 1); col = np.array([112, 116, 130.]) * (1 + tone - .6 * hol)[..., None]
    sm = lambda im: cv2.resize(im.astype(np.float32), (W, H), interpolation=cv2.INTER_AREA); nn = sm(n)
    Image.fromarray(sm(col).clip(0, 255).astype(np.uint8)).save(f'{OUT}/step.webp', quality=80, method=6)
    Image.fromarray((np.dstack([nn[..., 0] * .5 + .5, nn[..., 1] * .5 + .5, np.zeros((H, W))]) * 255).clip(0, 255).astype(np.uint8)).save(f'{OUT}/step_n.webp', quality=86, method=6); print('step')

def ring():
    """hangs from its top: the hinge is 16 down from the edge"""
    R = Relief(120, 120); R.bump(R.mask(lambda m: cv2.circle(m, (60 * K, 62 * K), 45 * K, 255, 11 * K, cv2.LINE_AA)), 14, 5.5, metal=True)
    R.disc(60, 16, 10, 12, 9, metal=True); R.disc(60, 106, 10, 9, 8, metal=True)
    finish(R, 'ring', True, 5)


for f in (sys.argv[3:] or ['leaf', 'lintel', 'post', 'step', 'ring']): globals()[f]()
