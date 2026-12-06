"""Builds every Avanta logo SVG from one symbol geometry and Montserrat outlines.

Needs: pip install fonttools, and the Montserrat variable font (SIL OFL) in scripts/brand/fonts/:
  curl -fL -o scripts/brand/fonts/Montserrat.ttf "https://raw.githubusercontent.com/google/fonts/main/ofl/montserrat/Montserrat%5Bwght%5D.ttf"
Run: python3 scripts/brand/gen.py <out-dir>   then render PNGs with render.cjs (Playwright).
"""
import os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)

FOREST, LEAF, CREAM, GOLD, WHITE, BLACK = '#0F3D2E', '#6BAF6A', '#FAF7EE', '#D6A035', '#FFFFFF', '#000000'

# ---- symbol: one geometry, in symbol units ---------------------------------
LEAF_D = 'M60 70 C63 55 83 40.5 113 38 C111 56 95 68.5 66 69 Q62 69.3 60 70 Z'
RIB_D = 'M64 67.5 C74 62 85 57 97 54'
SYM_BOX = (10.5, 9.5, 113, 95.7)  # x0 y0 x1 y1

def symbol(uid, ink, leaf, rib=True):
    rib_mask = (f'<mask id="{uid}-rib" maskUnits="userSpaceOnUse" x="0" y="0" width="130" height="110">'
                f'<rect width="130" height="110" fill="#fff"/>'
                f'<path d="{RIB_D}" fill="none" stroke="#000" stroke-width="1.8" stroke-linecap="round"/></mask>') if rib else ''
    return (
        f'<mask id="{uid}-cut" maskUnits="userSpaceOnUse" x="0" y="0" width="130" height="110">'
        f'<rect width="130" height="110" fill="#fff"/>'
        f'<path d="{LEAF_D}" stroke="#000" stroke-width="5" stroke-linejoin="round"/></mask>{rib_mask}'
        f'<g mask="url(#{uid}-cut)" fill="none" stroke="{ink}" stroke-linecap="round" stroke-linejoin="round">'
        f'<path d="M35 76 L73.5 15.5 L102 81" stroke-width="11"/>'
        f'<path d="M33 77 H100" stroke-width="7.5"/>'
        f'<path d="M13.5 36 H25.5 L45 60" stroke-width="6"/>'
        f'<circle cx="43" cy="89.5" r="6.2" fill="{ink}" stroke="none"/>'
        f'<circle cx="92" cy="89.5" r="6.2" fill="{ink}" stroke="none"/></g>'
        f'<path d="{LEAF_D}" fill="{leaf}"' + (f' mask="url(#{uid}-rib)"' if rib else '') + '/>')

# ---- type ---------------------------------------------------------------------
def instance(wght):
    f = TTFont(os.path.join(HERE, 'fonts', 'Montserrat.ttf'))
    return instantiateVariableFont(f, {'wght': wght})
SEMIBOLD, MEDIUM = instance(600), instance(500)

def text(font, s, cap, tracking=0.0):
    """Outlines of s, cap height = cap units, origin at the left of the baseline. Returns (d, width)."""
    gs, cmap, hmtx = font.getGlyphSet(), font.getBestCmap(), font['hmtx']
    k = cap / font['OS/2'].sCapHeight
    x, parts, last_right = 0.0, [], 0.0
    for ch in s:
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs, ntos=lambda v: f'{v:.2f}'.rstrip('0').rstrip('.'))
        gs[g].draw(TransformPen(pen, (k, 0, 0, -k, x, 0)))
        if pen.getCommands(): parts.append(pen.getCommands())
        bp = BoundsPen(gs); gs[g].draw(bp)
        if bp.bounds: last_right = x + bp.bounds[2] * k
        x += hmtx[g][0] * k + tracking * cap
    return ' '.join(parts), last_right

WORD_CAP = 30
WORD, WORD_W = text(SEMIBOLD, 'AVANTA', WORD_CAP, tracking=0.12)
TAG_CAP = 10
TAG, TAG_W = text(MEDIUM, 'Spend smarter. Live better.', TAG_CAP)

def svg(w, h, body, bg=None, title='Avanta'):
    rect = f'<rect width="{w:.2f}" height="{h:.2f}" fill="{bg}"/>' if bg else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.2f} {h:.2f}" role="img" aria-label="{title}">'
            f'<title>{title}</title>{rect}{body}</svg>\n')

def place_symbol(uid, ink, leaf, x, y, scale=1.0, rib=True):
    x0, y0 = SYM_BOX[0], SYM_BOX[1]
    return f'<g transform="translate({x:.2f} {y:.2f}) scale({scale}) translate({-x0} {-y0})">{symbol(uid, ink, leaf, rib)}</g>'

SW, SH = SYM_BOX[2] - SYM_BOX[0], SYM_BOX[3] - SYM_BOX[1]

def stacked(uid, ink, leaf, tag_ink=None, rule=GOLD, bg=None, tagline=False, pad=14):
    gap, tag_gap = 15, 13
    content_w = max(WORD_W, SW)
    h = SH + gap + WORD_CAP + ((tag_gap + TAG_CAP) if tagline else 0)
    if tagline:
        rule_len, rule_gap = 20, 7
        content_w = max(content_w, TAG_W + 2 * (rule_len + rule_gap))
    W, H = content_w + 2 * pad, h + 2 * pad
    cx = W / 2
    body = place_symbol(uid, ink, leaf, cx - SW / 2, pad)
    base = pad + SH + gap + WORD_CAP
    body += f'<path transform="translate({cx - WORD_W / 2:.2f} {base:.2f})" d="{WORD}" fill="{ink}"/>'
    if tagline:
        tb = base + tag_gap + TAG_CAP
        tx = cx - TAG_W / 2
        ry = tb - TAG_CAP * 0.36
        body += f'<path transform="translate({tx:.2f} {tb:.2f})" d="{TAG}" fill="{tag_ink or ink}"/>'
        body += (f'<path d="M{tx - rule_gap - rule_len:.2f} {ry:.2f} h{rule_len} M{tx + TAG_W + rule_gap:.2f} {ry:.2f} h{rule_len}" '
                 f'stroke="{rule}" stroke-width="1.6" stroke-linecap="round"/>')
    return svg(W, H, body, bg)

def horizontal(uid, ink, leaf, rule=GOLD, bg=None, pad=12):
    s = 0.62  # symbol scaled so its height sits around the caps
    sw, sh = SW * s, SH * s
    gap = 11
    W = pad + sw + gap + 1.4 + gap + WORD_W + pad
    H = sh + 2 * pad
    body = place_symbol(uid, ink, leaf, pad, pad, s)
    mid = pad + sh / 2
    lx = pad + sw + gap
    body += f'<path d="M{lx:.2f} {mid - 21:.2f} V{mid + 21:.2f}" stroke="{rule}" stroke-width="1.4" stroke-linecap="round"/>' if rule else ''
    body += f'<path transform="translate({lx + 1.4 + gap:.2f} {mid + WORD_CAP / 2:.2f})" d="{WORD}" fill="{ink}"/>'
    return svg(W, H, body, bg)

def symbol_only(uid, ink, leaf, bg=None, pad=6, rib=True):
    return svg(SW + 2 * pad, SH + 2 * pad, place_symbol(uid, ink, leaf, pad, pad, rib=rib), bg)

FILES = {
    'logo-primary.svg': stacked('p', CREAM, LEAF, bg=FOREST, pad=34),
    'logo-primary-tagline.svg': stacked('pt', CREAM, LEAF, tag_ink=CREAM, bg=FOREST, tagline=True, pad=34),
    'logo-light.svg': stacked('l', FOREST, LEAF, bg=CREAM, pad=34),
    'logo-light-tagline.svg': stacked('lt', FOREST, LEAF, tag_ink=FOREST, bg=CREAM, tagline=True, pad=34),
    'logo-stacked.svg': stacked('s', FOREST, LEAF),
    'logo-stacked-cream.svg': stacked('sc', CREAM, LEAF),
    'logo-tagline.svg': stacked('t', FOREST, LEAF, tagline=True),
    'logo-tagline-cream.svg': stacked('tc', CREAM, LEAF, tagline=True),
    'logo-horizontal.svg': horizontal('h', FOREST, LEAF),
    'logo-horizontal-cream.svg': horizontal('hc', CREAM, LEAF),
    'logo-symbol.svg': symbol_only('y', FOREST, LEAF),
    'logo-symbol-cream.svg': symbol_only('yc', CREAM, LEAF),
    'logo-mono-white.svg': stacked('mw', WHITE, WHITE, rule=WHITE),
    'logo-mono-black.svg': stacked('mb', BLACK, BLACK, rule=BLACK),
    'logo-mono-forest.svg': stacked('mf', FOREST, FOREST, rule=FOREST),
    'logo-symbol-mono-white.svg': symbol_only('ymw', WHITE, WHITE),
    'logo-symbol-mono-black.svg': symbol_only('ymb', BLACK, BLACK),
}
for name, content in FILES.items():
    open(os.path.join(OUT, name), 'w').write(content)
print('wrote', len(FILES), 'svgs; wordmark', round(WORD_W, 1), 'tag', round(TAG_W, 1))

# ---- square icon sources (rendered to PNG by render.cjs) ------------------------
def icon(uid, frac, ink, leaf, bg=None, radius=0, rib=True):
    """Square 1024 canvas, symbol width = frac of the side, centred on its box."""
    S = 1024
    s = frac * S / SW
    x, y = (S - SW * s) / 2, (S - SH * s) / 2 + S * 0.012  # the wheels read as weight: nudge down a hair
    rect = f'<rect width="{S}" height="{S}" rx="{radius}" fill="{bg}"/>' if bg else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {S} {S}">{rect}'
            f'{place_symbol(uid, ink, leaf, x, y, round(s, 4), rib)}</svg>\n')

ICONS = {
    'app-icon.svg': icon('ai', 0.66, CREAM, LEAF, bg=FOREST),
    'adaptive-foreground.svg': icon('af', 0.46, CREAM, LEAF),
    'adaptive-background.svg': f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="{FOREST}"/></svg>\n',
    'adaptive-monochrome.svg': icon('am', 0.46, WHITE, WHITE),
    'splash.svg': icon('sp', 0.9, CREAM, LEAF),
    'favicon.svg': icon('fv', 0.74, CREAM, LEAF, bg=FOREST, radius=220),
    'favicon-small.svg': icon('fs', 0.8, CREAM, LEAF, bg=FOREST, radius=200, rib=False),
    'social-square.svg': icon('so', 0.6, CREAM, LEAF, bg=FOREST),
}
os.makedirs(os.path.join(OUT, 'icons-src'), exist_ok=True)
for name, content in ICONS.items():
    open(os.path.join(OUT, 'icons-src', name), 'w').write(content)
