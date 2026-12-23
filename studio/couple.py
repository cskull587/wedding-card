"""Turns each couple photo into two matching pieces for the card:
     <name>.webp    the cut-out photo, edged like applique
     <name>_t.webp  the same picture rotoscoped into silk thread
   python studio/couple.py <photo folder with *_alpha.png> <out folder> [name ...]
"""
import sys, math, os
import numpy as np, cv2
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(OUT, exist_ok=True)
SH = 4; ONE = 1 << SH                          # sub-pixel precision for cv2.line

# crop = x0,y0,x1,y1 in the photo; scale = output size; bottom = picture is cut off below
PIECES = dict(
    hug=dict(photo=4, crop=(300, 325, 935, 1280), scale=1.36, bottom=True, faces=[(560, 455, 95), (690, 430, 95)]),
    smile=dict(photo=5, crop=(0, 165, 804, 748), scale=1.12, bottom=True, faces=[(255, 310, 130), (490, 345, 120)]),
    back=dict(photo=1, crop=(165, 395, 925, 1280), scale=1.12, bottom=True, faces=[(445, 505, 80)]),
    lift=dict(photo=3, crop=(120, 355, 600, 1090), scale=1.3, bottom=False, faces=[(430, 440, 60), (515, 500, 65)], gamma=.68, sat=.94, warm=1.07),
    walk=dict(photo=2, crop=(310, 725, 615, 1025), scale=2.2, bottom=False, faces=[(372, 758, 24), (552, 778, 24)], gamma=.8, sat=1.0, warm=1.05),
)

# leftover editing marks beside the groom's beard in the hugging photo; his own outline is the right-hand edge
SMUDGE = [(632, 448), (637, 452.5), (641.5, 454.2), (645, 458), (650, 459.8), (652.6, 462.5), (653.6, 467), (654.8, 472), (656.6, 479),
          (660, 485), (666, 489), (673, 490.5), (679, 488), (676, 494), (671, 501), (666, 509), (660, 513), (656, 508), (650, 499),
          (644, 490), (638, 484), (634.5, 474), (634, 462)]


def load(p):
    im = cv2.imread(f"{SRC}/photo{p['photo']}.jpg").astype(np.float32)
    al = cv2.imread(f"{SRC}/photo{p['photo']}_alpha.png", 0).astype(np.float32) / 255
    if p['photo'] == 4:
        k = 8; m = np.zeros((im.shape[0], im.shape[1]), np.uint8)
        x0, y0, x1, y1 = 620, 440, 690, 520
        big = np.zeros(((y1 - y0) * k, (x1 - x0) * k), np.uint8)
        cv2.fillPoly(big, [np.array([((x - x0) * k, (y - y0) * k) for x, y in SMUDGE], np.int32)], 255)
        m[y0:y1, x0:x1] = cv2.resize(big, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)
        al *= 1 - cv2.GaussianBlur(m, (0, 0), 0.6).astype(np.float32) / 255
    al = np.clip((al - 0.06) / 0.88, 0, 1)
    # pull clean subject colour outwards so no old background shows in the soft edge
    solid = (al > 0.93).astype(np.float32); acc = im * solid[..., None]; wt = solid.copy()
    fill, have = acc.copy(), wt.copy()
    for s in (1.5, 3, 6, 12):
        a = cv2.GaussianBlur(acc, (0, 0), s); w = cv2.GaussianBlur(wt, (0, 0), s)
        ok = (have < 0.5) & (w > 0.02); fill[ok] = (a / np.maximum(w, 1e-4)[..., None])[ok]; have[ok] = 1
    im = im * solid[..., None] + fill * (1 - solid[..., None])
    if 'gamma' in p:                              # ordinary exposure lift for the backlit photos
        im = 255 * (im.clip(0, 255) / 255) ** p['gamma']; im[..., 2] *= p['warm']; im[..., 0] /= p['warm']
        g = im.mean(2, keepdims=True); im = (g + (im - g) * p['sat']).clip(0, 255)
    x0, y0, x1, y1 = p['crop']; s = p['scale']
    im, al = im[y0:y1, x0:x1], al[y0:y1, x0:x1]
    W, H = round((x1 - x0) * s), round((y1 - y0) * s)
    im = cv2.resize(im, (W, H), interpolation=cv2.INTER_LANCZOS4).clip(0, 255)
    al = cv2.resize(al, (W, H), interpolation=cv2.INTER_CUBIC).clip(0, 1)
    pad = 22                                      # room for the sewn edge
    im = cv2.copyMakeBorder(im, pad, 0 if p['bottom'] else pad, pad, pad, cv2.BORDER_REPLICATE)
    al = cv2.copyMakeBorder(al, pad, 0 if p['bottom'] else pad, pad, pad, cv2.BORDER_CONSTANT, value=0)
    faces = [((fx - x0) * s + pad, (fy - y0) * s + pad, fr * s) for fx, fy, fr in p['faces']]
    return im, al, faces


def line(c, x0, y0, x1, y1, col, w):
    cv2.line(c, (int(x0 * ONE), int(y0 * ONE)), (int(x1 * ONE), int(y1 * ONE)), col, max(1, int(round(w))), cv2.LINE_AA, SH)


def stitch(c, x, y, a, l, col, w, k, sh=.6):
    u, v = math.cos(a) * l / 2, math.sin(a) * l / 2
    b, g, r = (float(q) * k for q in col)
    line(c, x - u + .5, y - v + w * .34, x + u + .5, y + v + w * .34, (b * sh, g * sh, r * sh, 255), w)
    line(c, x - u, y - v, x + u, y + v, (min(b, 255), min(g, 255), min(r, 255), 255), w)
    if w >= 2:
        h = [min(255, q * k + (255 - q * k) * .26) for q in map(float, col)]
        line(c, x - u * .62, y - v * .62 - w * .2, x + u * .62, y + v * .62 - w * .2, (*h, 255), 1)


def edge(al, bottom, seed=3):
    """gold satin edge that holds the cut-out to the cloth"""
    H, W = al.shape; rng = np.random.default_rng(seed)
    m = cv2.GaussianBlur((al > .45).astype(np.float32), (0, 0), 2.6)
    m = (m > .42).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    n, lab, st, _ = cv2.connectedComponentsWithStats(m)
    for i in range(1, n):
        if st[i, cv2.CC_STAT_AREA] < 900: m[lab == i] = 0
    if bottom: m = cv2.copyMakeBorder(m, 0, 30, 0, 0, cv2.BORDER_REPLICATE)
    c = np.zeros((H, W, 4), np.float32)
    cs, _ = cv2.findContours(m, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    dist = cv2.distanceTransform(1 - m, cv2.DIST_L2, 5)
    gx, gy = cv2.Sobel(dist, cv2.CV_32F, 1, 0, ksize=5), cv2.Sobel(dist, cv2.CV_32F, 0, 1, ksize=5)
    gx, gy = cv2.GaussianBlur(gx, (0, 0), 2.5), cv2.GaussianBlur(gy, (0, 0), 2.5)
    for ct in cs:
        p = ct[:, 0, :].astype(np.float32)
        if len(p) < 60: continue
        L = 0; q = p[0]
        for r in p[1:]:
            L += float(np.hypot(*(r - q))); q = r
            if L < 2.1: continue
            L = 0; x, y = float(r[0]), float(r[1])
            if y > H - 3: continue
            nx, ny = float(gx[int(y), int(x)]), float(gy[int(y), int(x)]); d = math.hypot(nx, ny) or 1
            a = math.atan2(ny / d, nx / d) + .32
            t = .5 + .5 * math.cos(2 * (a + .6))
            col = np.array([72, 168, 232]) * (1 - t) + np.array([150, 222, 255]) * t
            stitch(c, x + nx / d * 2.4, y + ny / d * 2.4, a, 11.5, col, 3, .93 + rng.random() * .12)
    return c


def over(top, base):                              # both premultiplied, 0..255
    return top + base * (1 - top[..., 3:4] / 255)


def thread(im, al, faces, seed=1):
    """long-and-short stitch: coarse layers first, then finer thread wherever detail is still missing"""
    H, W = al.shape; rng = np.random.default_rng(seed)
    hsv = cv2.cvtColor(im.astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
    hsv[..., 1] = (hsv[..., 1] * 1.16).clip(0, 255); hsv[..., 2] = (hsv[..., 2] * 1.05 + 4).clip(0, 255)
    src = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32)
    L = cv2.cvtColor(im.astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
    face = np.zeros((H, W), np.float32); yy, xx = np.mgrid[0:H, 0:W]
    for fx, fy, fr in faces: face = np.maximum(face, np.clip(1.35 - np.hypot(xx - fx, yy - fy) / fr, 0, 1))

    def field(s1, s2):
        g = cv2.GaussianBlur(L, (0, 0), s1); ix, iy = cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1)
        a, b, c = (cv2.GaussianBlur(q, (0, 0), s2) for q in (ix * ix, iy * iy, ix * iy))
        coh = np.sqrt((a - b) ** 2 + 4 * c * c) / (a + b + 60)
        th = .5 * np.arctan2(2 * c, a - b) + np.pi / 2          # along the edge, not across it
        base = 1.25 + .25 * np.sin(xx * .008)                     # quiet areas fall like cloth
        k = np.clip(coh * 1.8, 0, 1)
        return .5 * np.arctan2(np.sin(2 * th) * k + np.sin(2 * base) * (1 - k), np.cos(2 * th) * k + np.cos(2 * base) * (1 - k))

    out = np.zeros((H, W, 4), np.float32)
    layers = [(4, 22, 3.4, 9, None), (3, 15, 2.1, 6, 11), (2, 9, 1.0, 3.5, 13), (1, 5.5, .5, 2.2, 15)]
    for w, ln, blur, integ, need in layers:
        ref = cv2.GaussianBlur(src, (0, 0), blur) if blur else src
        th = field(max(1, blur), integ); sx, sy = ln * .42, w * .92
        gy, gx = np.meshgrid(np.arange(0, H, sy), np.arange(0, W, sx), indexing='ij')
        px, py = (gx + rng.random(gx.shape) * sx).ravel(), (gy + rng.random(gy.shape) * sy).ravel()
        ix, iy = np.clip(px.astype(int), 0, W - 1), np.clip(py.astype(int), 0, H - 1)
        keep = al[iy, ix] > .5
        if need is not None:
            cur = cv2.GaussianBlur(out[..., :3], (0, 0), 1.2); err = np.abs(cur - ref).mean(2); err = cv2.GaussianBlur(err, (0, 0), 1.2)
            lim = need * (1 - .72 * face); keep &= err[iy, ix] > lim[iy, ix]
            if w == 1: keep &= (face[iy, ix] > .02) | (err[iy, ix] > 24)
        idx = np.nonzero(keep)[0]; rng.shuffle(idx)
        for i in idx:
            x, y = px[i], py[i]; X, Y = ix[i], iy[i]; a = float(th[Y, X]) + (rng.random() - .5) * .22
            l = ln * (.65 + rng.random() * .6)
            while l > 3:                              # keep each stitch inside the figure
                u, v = math.cos(a) * l / 2, math.sin(a) * l / 2
                if all(0 <= int(q) < W and 0 <= int(s) < H and al[int(s), int(q)] > .4 for q, s in ((x - u, y - v), (x + u, y + v))): break
                l *= .7
            f = face[Y, X]; amp = .11 * (1 - .75 * f)
            stitch(out, x, y, a, l, ref[Y, X], w, (1 + amp * math.cos(2 * (a + .6))) * (1 + (rng.random() - .5) * .12 * (1 - .7 * f)), .66 + .28 * f + .08 * float(L[Y, X]) / 255)
    return out


def save(c, name):
    a = c[..., 3:4].clip(0, 255); rgb = np.where(a > 0, c[..., :3] * 255 / np.maximum(a, 1), 0).clip(0, 255)
    im = Image.fromarray(np.dstack([rgb[..., ::-1], a]).round().astype(np.uint8), 'RGBA')
    im.save(f"{OUT}/{name}.webp", quality=84, method=6, alpha_quality=90)
    print(name.ljust(8), im.size, os.path.getsize(f"{OUT}/{name}.webp") // 1024, 'KB', flush=True)


for n in (sys.argv[3:] or PIECES):
    p = PIECES[n]; im, al, faces = load(p)
    e = edge(al, p['bottom'])
    photo = np.dstack([im * al[..., None], al * 255])
    save(over(photo, e), n)
    save(over(thread(im, al, faces), e), n + '_t')
