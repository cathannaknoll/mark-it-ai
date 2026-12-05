"""Generate the mark-it ai brand asset files from the approved sources.

Approved sources (do not redraw):
  - The mark: two rounded bars and the four-point spark, geometry from the
    approved "Logo mark" design board.
  - The wordmark: "mark-it" in Poppins Bold, " ai" in Poppins Medium,
    letter-spacing -4.5%.
  - The tagline: "Make your mark." in Instrument Serif Regular, "mark." italic, -4.5% tracking.
  - Alfie: brand/source/alfie.svg, exported from the approved "Alfie · clean"
    design board.

Run:  python3 scripts/brand-assets.py
Needs: pip install fonttools brotli cairosvg   (and `npm install` for the fonts)
Writes: public/brand/*.svg, public/brand/*.png, public/favicon.svg, public/*.png
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
import cairosvg

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "brand"
OUT.mkdir(parents=True, exist_ok=True)
FONTS = ROOT / "node_modules" / "@fontsource"

DEEP_TEAL = "#0B4442"
LAVENDER = "#C59FF1"
TEAL = "#01A9A3"
AQUA = "#3EDBD0"
WHITE = "#FFFFFF"

# ---------------------------------------------------------------- the mark
# Native frame 626 x 682 (approved board). Cropped to the artwork below.
MARK_BODY = (
    '<rect x="133" y="225" width="116" height="395" rx="58" fill="{lav}" transform="rotate(-25 191 422.5)"/>'
    '<rect x="296" y="202" width="130" height="414" rx="65" fill="{teal}" transform="rotate(40 361 409)"/>'
    '<path d="M33 -4l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z" fill="{lav}" transform="translate(451 32) scale(10) translate(-28 4)"/>'
)
MARK_VB = (40, 30, 520, 610)  # x, y, w, h crop around the artwork


def mark_group(lav=LAVENDER, teal=TEAL):
    return MARK_BODY.format(lav=lav, teal=teal)


def mark_svg(size=None):
    x, y, w, h = MARK_VB
    dims = f' width="{size}" height="{round(size * h / w)}"' if size else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x} {y} {w} {h}"{dims} role="img" aria-label="mark-it ai">'
            f"{mark_group()}</svg>\n")


# ---------------------------------------------------------------- text to outlines
def font(path):
    return TTFont(str(path))


POP_B = font(FONTS / "poppins/files/poppins-latin-700-normal.woff2")
POP_M = font(FONTS / "poppins/files/poppins-latin-500-normal.woff2")
SERIF_I = font(FONTS / "instrument-serif/files/instrument-serif-latin-400-italic.woff2")
SERIF_R = font(FONTS / "instrument-serif/files/instrument-serif-latin-400-normal.woff2")


def text_path(f, text, size, x, y, tracking=0.0):
    """Return (svg path d, advance width) for text set at baseline (x, y)."""
    upm = f["head"].unitsPerEm
    cmap = f.getBestCmap()
    gs = f.getGlyphSet()
    hmtx = f["hmtx"]
    scale = size / upm
    pen_x = x
    d = []
    for ch in text:
        g = cmap.get(ord(ch))
        if g is None:
            continue
        sp = SVGPathPen(gs)
        tp = TransformPen(sp, (scale, 0, 0, -scale, pen_x, y))
        gs[g].draw(tp)
        d.append(sp.getCommands())
        pen_x += hmtx[g][0] * scale + tracking * size
    return " ".join(d), pen_x - x


def wordmark(size, x, y, base, ai):
    """'mark-it' bold + ' ai' medium, -4.5% tracking. Returns (svg, width)."""
    d1, w1 = text_path(POP_B, "mark-it", size, x, y, -0.045)
    d2, w2 = text_path(POP_M, " ai", size, x + w1, y, -0.045)
    return (f'<path d="{d1}" fill="{base}"/><path d="{d2}" fill="{ai}"/>', w1 + w2)


def tagline(size, x, y, color):
    """Instrument Serif regular; only "mark." italic; -0.045em tracking."""
    d1, w1 = text_path(SERIF_R, "Make your ", size, x, y, -0.045)
    d2, w2 = text_path(SERIF_I, "mark.", size, x + w1, y, -0.045)
    return f'<path d="{d1} {d2}" fill="{color}"/>', w1 + w2


# ---------------------------------------------------------------- lockups
def lockup(dark, with_tag=True, bg=None):
    base = WHITE if dark else DEEP_TEAL
    ai = AQUA if dark else TEAL
    S = 100  # wordmark size; the mark is 1.8x, the tagline 0.36x (brand rule)
    mx, my, mw, mh = MARK_VB
    mark_h = 1.8 * S
    sc = mark_h / mh
    mark_w = mw * sc
    gap = 0.2 * S
    wx = mark_w + gap
    base_y = 0.95 * S + (0.3 * S)
    wm, ww = wordmark(S, wx, base_y, base, ai)
    parts = [f'<g transform="translate({-mx * sc:.2f} {-my * sc:.2f}) scale({sc:.5f})">{mark_group()}</g>', wm]
    width = wx + ww
    height = mark_h
    if with_tag:
        tg, tw = tagline(0.36 * S * 1.25, wx + 2, base_y + 0.52 * S, base)
        parts.append(tg)
        width = max(width, wx + tw)
    pad = 0.3 * S
    W, H = width + 2 * pad, height + 2 * pad
    rect = f'<rect width="{W:.0f}" height="{H:.0f}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W:.0f} {H:.0f}" role="img" aria-label="mark-it ai, Make your mark.">'
            f'{rect}<g transform="translate({pad} {pad})">{"".join(parts)}</g></svg>\n')


def app_icon(size, bg=DEEP_TEAL, radius=0.22, pad=0.14, border=None):
    mx, my, mw, mh = MARK_VB
    inner = size * (1 - 2 * pad)
    sc = inner / max(mw, mh)
    ox = (size - mw * sc) / 2 - mx * sc
    oy = (size - mh * sc) / 2 - my * sc
    r = size * radius
    stroke = f' stroke="{border}" stroke-width="{size/64:.2f}"' if border else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">'
            f'<rect width="{size}" height="{size}" rx="{r:.1f}" fill="{bg}"{stroke}/>'
            f'<g transform="translate({ox:.2f} {oy:.2f}) scale({sc:.5f})">{mark_group()}</g></svg>\n')


def og_image():
    W, H = 1200, 630
    inner = lockup(True, True).split(">", 1)[1].rsplit("</svg>", 1)[0]
    vb = lockup(True, True).split('viewBox="0 0 ')[1].split('"')[0].split()
    lw, lh = float(vb[0]), float(vb[1])
    sc = 820 / lw
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">'
            f'<rect width="{W}" height="{H}" fill="{DEEP_TEAL}"/>'
            f'<g transform="translate({(W - lw * sc) / 2:.1f} {(H - lh * sc) / 2:.1f}) scale({sc:.4f})">{inner}</g></svg>\n')


def write(name, svg, png=None):
    (OUT / name).write_text(svg)
    if png:
        for out_name, width in png:
            cairosvg.svg2png(bytestring=svg.encode(), write_to=str(OUT / out_name), output_width=width)


write("mark.svg", mark_svg())
write("logo-on-light.svg", lockup(False), [("logo-on-light.png", 1200)])
write("logo-on-dark.svg", lockup(True, bg=DEEP_TEAL), [("logo-on-dark.png", 1200)])
write("logo-on-light-no-tagline.svg", lockup(False, with_tag=False))
write("logo-on-dark-no-tagline.svg", lockup(True, with_tag=False, bg=DEEP_TEAL))
write("app-icon.svg", app_icon(512), [("app-icon-512.png", 512), ("app-icon-192.png", 192), ("apple-touch-icon.png", 180)])
write("app-icon-light.svg", app_icon(512, bg=WHITE, border="#D6E9E6"))
write("og-image.svg", og_image(), [("og-image.png", 1200)])
alfie = (ROOT / "brand/source/alfie.svg").read_text()
write("alfie.svg", alfie, [("alfie-128.png", 128), ("alfie-256.png", 256), ("alfie-512.png", 512)])
(ROOT / "public/favicon.svg").write_text(app_icon(64))
for f in ["apple-touch-icon.png", "app-icon-192.png", "app-icon-512.png", "og-image.png"]:
    (ROOT / "public" / f).write_bytes((OUT / f).read_bytes())
print("brand assets written to", OUT)
