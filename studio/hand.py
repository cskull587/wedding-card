"""Cuts the pointing hand off its green screen and makes the stop-motion strip for the scroll hint.
Four frames side by side: the same hand, cut out of paper again each time, with fresh grain.
   python studio/hand.py            writes card/art/hand.webp and card/art/grain.webp"""
import os
import cv2, numpy as np
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); ART = os.path.join(ROOT, 'card', 'art')
W, H, FRAMES, rng = 150, 320, 4, np.random.default_rng(12)

src = np.asarray(Image.open(os.path.join(ROOT, 'Assets', 'pointer hand.jpg')).convert('RGB')).astype(np.float32)
src = src[104:416, 330:480]; src = np.pad(src, ((0, H - src.shape[0]), (0, 0), (0, 0)), 'edge')
r, g, b = src[..., 0], src[..., 1], src[..., 2]; rest = np.maximum(r, b)
alpha = np.clip(1 - (g - rest - 12) / 70, 0, 1); src[..., 1] = np.minimum(g, rest)          # green gone from the outline and from its reflection on the skin
solid = (alpha > .5).astype(np.uint8); n, lab, st, _ = cv2.connectedComponentsWithStats(solid); hand = lab == 1 + np.argmax(st[1:, 4]); alpha *= cv2.dilate(hand.astype(np.uint8), np.ones((3, 3)))
away = cv2.distanceTransform(1 - hand.astype(np.uint8), cv2.DIST_L2, 5)

def frame():
    wob = cv2.GaussianBlur(rng.standard_normal((H, W)).astype(np.float32), (0, 0), 7); wob /= wob.std()
    paper = np.clip(5.2 + wob * 1.1 - away, 0, 1)                                              # the scissors never go round the same way twice
    shade = np.roll(cv2.GaussianBlur(paper, (0, 0), 3), (4, 2), (0, 1)) * .4; shade[:4] = 0       # roll brings the wrist round to the top
    grain = rng.standard_normal((H, W, 1)) * 13 + cv2.resize(rng.standard_normal((H // 2, W // 2)).astype(np.float32), (W, H))[..., None] * 7
    col = np.array([255, 243, 217.]) * (1 - alpha[..., None]) + src * (1 + rng.uniform(-.03, .03)) * alpha[..., None] + grain
    a = paper + shade * (1 - paper); rgb = np.array([20, 6, 24.]) * (1 - (paper / np.maximum(a, 1e-3))[..., None]) + col * (paper / np.maximum(a, 1e-3))[..., None]
    return np.dstack([rgb, a * 255]).clip(0, 255).astype(np.uint8)

def save(im, name): p = os.path.join(ART, name + '.webp'); Image.fromarray(im, 'RGBA').save(p, quality=78, method=6); print(name, im.shape[1::-1], os.path.getsize(p) // 1024, 'KB')
save(np.hstack([frame() for _ in range(FRAMES)]), 'hand')
n = rng.standard_normal((128, 128)); save(np.dstack([np.where(n > 0, 255, 0)] * 3 + [np.abs(n) * 34]).clip(0, 255).astype(np.uint8), 'grain')
