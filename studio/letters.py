"""Draws the card's English words from a display font and saves them as plain shapes,
so the font file itself is never published with the card.

  python studio/letters.py <font.otf> card/letters.js

Each word becomes a headline (one thread bar) and letters that hang from it.
Change WORDS when a name or heading changes, then run this again.
"""
import json, sys
import pathops, uharfbuzz as hb
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

WORDS = ['MADHUP', 'TAMANNA', 'PALAMPUR', 'SANGEET', 'HALDI', 'BARAAT', 'PHERE', 'RECEPTION']
DIGITS = '0123456789'
CAP, BAR = 700, 60                      # Nistha: the headline sits between 640 and 700

src, out = sys.argv[1:3]
font = TTFont(src); glyphs = font.getGlyphSet(); order = font.getGlyphOrder()
shaper = hb.Font(hb.Face(hb.Blob.from_file_path(src)))


def rect(x0, y0, x1, y1, lean=0):
    p = pathops.Path(); q = p.getPen()
    q.moveTo((x0, y0)); q.lineTo((x1, y0)); q.lineTo((x1 + lean, y1)); q.lineTo((x0 + lean, y1)); q.closePath()
    return p


def op(a, b, kind):
    return pathops.op(a, b, kind)


def shape(word):
    b = hb.Buffer(); b.add_str(word); b.guess_segment_properties(); hb.shape(shaper, b)
    x = 0
    for i, p in zip(b.glyph_infos, b.glyph_positions):
        yield word[i.cluster], order[i.codepoint], x + p.x_offset
        x += p.x_advance


def svg(path):
    d = []
    f = lambda pts: ' '.join(f'{round(x)} {round(CAP - y)}' for x, y in pts)
    for verb, pts in path.segments:
        d.append({'moveTo': 'M', 'lineTo': 'L', 'curveTo': 'C', 'qCurveTo': 'Q', 'closePath': 'Z'}[verb] + f(pts))
    return ''.join(d)


def draw(word):
    bar, letters = pathops.Path(), []
    for ch, name, x in shape(word):
        if ch == ' ': continue
        g = pathops.Path(); glyphs[name].draw(TransformPen(g.getPen(glyphSet=glyphs), (1, 0, 0, 1, x, 0)))
        g.convertConicsToQuads(); g.simplify(fix_winding=True)
        if ch == 'L':                   # its headline reached so far right that L read as C
            g = op(g, rect(x + 285, CAP - BAR - 4, x + 700, CAP + 5, 32), pathops.PathOp.DIFFERENCE)
        band = rect(x - 60, CAP - BAR, x + 900, CAP + 2)
        bar = op(bar, op(g, band, pathops.PathOp.INTERSECTION), pathops.PathOp.UNION)
        body = op(g, rect(x - 60, CAP - BAR + 12, x + 900, CAP + 2), pathops.PathOp.DIFFERENCE)
        x0, y0, x1, y1 = body.bounds
        letters.append({'c': ch, 'd': svg(body), 'b': [round(x0), round(CAP - y1), round(x1), round(CAP - y0)]})
    b = bar.bounds
    return {'w': round(b[2]), 'bar': svg(bar), 'l': letters}


data = {w: draw(w) for w in WORDS}
data.update({d: draw(d) for d in DIGITS})
with open(out, 'w', encoding='utf8') as f:
    f.write('/* The English words of the card as drawn shapes, made by studio/letters.py. y = 0 is the top of the headline, 700 the foot. */\nwindow.WORDS = ')
    json.dump(data, f, separators=(',', ':')); f.write(';\n')
print({k: v['w'] for k, v in data.items()})
