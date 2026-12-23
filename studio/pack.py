"""Packs the sewn art smaller for phones.   python studio/pack.py [piece ...]
Run it after build.mjs or couple.py. The couple's photographs, the door and the small sprites are left as they are."""
import io, os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'card', 'art')
KEEP = {'hug', 'smile', 'lift', 'back', 'walk', 'door', 'lintel', 'post', 'step', 'ring', 'bits', 'patti', 'sui', 'hand', 'grain'}
def pack(n):
    p = os.path.join(ART, n + '.webp'); old = os.path.getsize(p); b = io.BytesIO()
    Image.open(p).convert('RGBA').save(b, 'WEBP', quality=80 if n.endswith('_t') else 76, method=6, alpha_quality=85)
    if b.tell() < old * .93: open(p, 'wb').write(b.getvalue()); return n, old, b.tell()
    return n, old, old
names = sys.argv[1:] or [f[:-5] for f in sorted(os.listdir(ART)) if f.endswith('.webp') and not f.endswith('_n.webp') and f[:-5] not in KEEP]
with ThreadPoolExecutor(4) as ex: done = list(ex.map(pack, names))
print(len(done), 'pieces', sum(d[1] for d in done) // 1024, 'KB ->', sum(d[2] for d in done) // 1024, 'KB')
