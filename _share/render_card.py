#!/usr/bin/env python3
"""Draw the lab's social-sharing card: the image a link preview shows when a
page of the site is pasted into LinkedIn, X, Facebook, Slack, Teams, iMessage
and the like.

The numbers come from the *built* site, not from this script: Jekyll renders
share-card.json with the same Liquid that fills the home page's stats banner
(_includes/lab-stats.html), so the card can never disagree with the site.

    bundle exec jekyll build
    python _share/render_card.py _site/share-card.json _site/images/share.png

CI does exactly that after every build, so the deployed card is always
current: jekyll.yml, which publishes the live site (on each push to main and
daily), plus build-site.yaml (the gh-pages branch) and build-preview.yaml.
The copy committed at images/share.png is only what a local build serves;
refresh it with

    python _share/render_card.py _site/share-card.json images/share.png

Needs Pillow. Fonts are the site's own, Orbitron and Exo 2 (SIL Open Font
License, see fonts/), vendored so the card renders the same everywhere.
"""

import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
FONTS = HERE / "fonts"
ICON = ROOT / "images" / "icon.png"

# 1200x630 is the 1.91:1 size every major platform renders without cropping.
W, H = 1200, 630
MARGIN = 72

# the site's default theme (_styles/-theme.scss)
BACKGROUND = (6, 13, 31)  # --background
BACKGROUND_ALT = (12, 26, 54)  # --background-alt
PRIMARY = (96, 165, 250)  # --primary
ACCENT = (34, 211, 238)  # --accent
TEXT = (224, 234, 252)  # --text
SOFT = (163, 196, 240)  # --dark-gray (light in this dark theme)
MUTED = (107, 143, 196)  # --gray


def font(name, size, weight):
    """A weight of one of the vendored variable fonts."""
    f = ImageFont.truetype(str(FONTS / f"{name}.ttf"), size)
    f.set_variation_by_axes([weight])
    return f


def text_width(draw, text, f, tracking=0):
    if not text:
        return 0
    if not tracking:
        return draw.textlength(text, font=f)
    return sum(draw.textlength(c, font=f) for c in text) + tracking * (len(text) - 1)


def draw_text(draw, xy, text, f, fill, tracking=0, anchor="ls"):
    """Draw text, optionally letter-spaced. anchor's first letter (l/m/r) is
    honoured for the line as a whole; its second is passed to Pillow."""
    x, y = xy
    width = text_width(draw, text, f, tracking)
    if anchor[0] == "m":
        x -= width / 2
    elif anchor[0] == "r":
        x -= width
    if not tracking:
        draw.text((x, y), text, font=f, fill=fill, anchor="l" + anchor[1])
        return
    for c in text:
        draw.text((x, y), c, font=f, fill=fill, anchor="l" + anchor[1])
        x += draw.textlength(c, font=f) + tracking


def horizontal_gradient(size, left, right):
    """An RGB image fading from one colour to another, left to right."""
    w, h = size
    # linear_gradient runs 0 (top) to 255 (bottom); a quarter turn
    # counter-clockwise puts the 0 end on the left
    ramp = Image.linear_gradient("L").rotate(90, expand=True).resize((w, h))
    return Image.composite(Image.new("RGB", size, right), Image.new("RGB", size, left), ramp)


def gradient_text(card, xy, text, f, left, right, anchor="ms"):
    """Text filled with a left-to-right gradient."""
    mask = Image.new("L", card.size, 0)
    md = ImageDraw.Draw(mask)
    md.text(xy, text, font=f, fill=255, anchor=anchor)
    box = mask.getbbox()
    if not box:
        return
    fill = Image.new("RGB", card.size, left)
    fill.paste(horizontal_gradient((box[2] - box[0], box[3] - box[1]), left, right), box[:2])
    card.paste(fill, (0, 0), mask)


def fit(draw, texts, name, weight, largest, smallest, width, tracking=0):
    """The largest size at which every one of texts fits in width, so a row of
    them can share one size."""
    for size in range(largest, smallest - 1, -1):
        f = font(name, size, weight)
        if all(text_width(draw, t, f, tracking) <= width for t in texts):
            return f
    return font(name, smallest, weight)


def background():
    """Dark navy, lifted toward the bottom right, with a faint circuit grid and
    an accent glow behind the header."""
    ramp = Image.linear_gradient("L").resize((W, H))
    diagonal = Image.linear_gradient("L").rotate(90).resize((W, H))
    blend = Image.blend(ramp, diagonal.transpose(Image.Transpose.FLIP_LEFT_RIGHT), 0.5)
    card = Image.composite(Image.new("RGB", (W, H), BACKGROUND_ALT), Image.new("RGB", (W, H), BACKGROUND), blend)

    grid = Image.new("L", (W, H), 0)
    gd = ImageDraw.Draw(grid)
    step = 42
    for x in range(0, W, step):
        gd.line([(x, 0), (x, H)], fill=18)
    for y in range(0, H, step):
        gd.line([(0, y), (W, y)], fill=18)
    # a few "traces" along the grid, brighter, for a circuit-board feel
    for (x0, y0), (x1, y1), (x2, y2) in [
        ((W - 7 * step, 0), (W - 7 * step, 3 * step), (W, 3 * step)),
        ((W - 3 * step, 0), (W - 3 * step, step * 1), (W - step, step)),
        ((0, H - 2 * step), (4 * step, H - 2 * step), (4 * step, H)),
    ]:
        gd.line([(x0, y0), (x1, y1), (x2, y2)], fill=60, width=2)
        gd.ellipse([x2 - 5, y2 - 5, x2 + 5, y2 + 5], fill=90)
    # fade the grid out toward the middle so it never fights the numbers
    vignette = Image.new("L", (W, H), 0)
    vd = ImageDraw.Draw(vignette)
    vd.ellipse([-W * 0.15, -H * 0.1, W * 1.15, H * 1.1], fill=255)
    vignette = vignette.filter(ImageFilter.GaussianBlur(120))
    grid = Image.composite(Image.new("L", (W, H), 0), grid, vignette.point(lambda v: min(255, int(v * 0.85))))
    card = Image.composite(Image.new("RGB", (W, H), PRIMARY), card, grid)

    glow = Image.new("L", (W, H), 0)
    ImageDraw.Draw(glow).ellipse([-160, -220, 520, 330], fill=70)
    glow = glow.filter(ImageFilter.GaussianBlur(90))
    card = Image.composite(Image.new("RGB", (W, H), ACCENT), card, glow)
    return card


def render(stats, out):
    card = background()
    draw = ImageDraw.Draw(card)

    # header: the dragon, the lab's name, what it stands for
    icon_size = 118
    icon = Image.open(ICON).convert("RGBA")
    icon.thumbnail((icon_size, icon_size), Image.Resampling.LANCZOS)
    card.paste(icon, (MARGIN - 8, 52), icon)

    title_x = MARGIN + icon_size + 14
    draw_text(draw, (title_x, 112), stats.get("title", "DRACO").upper() + " LAB", font("Orbitron", 62, 800), TEXT, tracking=4)
    subtitle = stats.get("subtitle", "Design of Resilient Architectures for Computing")
    draw_text(draw, (title_x + 2, 154), subtitle, font("Exo2", 27, 500), SOFT)

    rule_y = 210
    rule = horizontal_gradient((W - 2 * MARGIN, 2), ACCENT, BACKGROUND)
    card.paste(rule, (MARGIN, rule_y))
    draw = ImageDraw.Draw(card)

    # the three numbers
    columns = [
        (str(stats["students"]), "STUDENT RESEARCHERS", "current and alumni"),
        (str(stats["publications"]), "PUBLICATIONS", "journals, proceedings & more"),
        (stats["funding"], "RESEARCH FUNDING", "awarded to date"),
    ]
    col_w = (W - 2 * MARGIN) / len(columns)
    number_base = 388
    label_base = 436
    note_base = 474
    # each row shares one size: the largest at which its widest entry fits
    number_font = fit(draw, [n for n, _, _ in columns], "Orbitron", 900, 132, 72, col_w - 40)
    label_font = fit(draw, [l for _, l, _ in columns], "Exo2", 700, 25, 18, col_w - 48, tracking=3)
    note_font = fit(draw, [n for _, _, n in columns], "Exo2", 400, 23, 16, col_w - 40)
    for i, (number, label, note) in enumerate(columns):
        cx = MARGIN + col_w * (i + 0.5)
        gradient_text(card, (cx, number_base), number, number_font, PRIMARY, ACCENT)
        draw_text(draw, (cx, label_base), label, label_font, TEXT, tracking=3, anchor="ms")
        draw_text(draw, (cx, note_base), note, note_font, MUTED, anchor="ms")
        if i:
            x = MARGIN + col_w * i
            draw.line([(x, number_base - 96), (x, note_base)], fill=(30, 58, 95), width=2)

    # footer
    foot_y = 566
    draw.line([(MARGIN, foot_y - 48), (W - MARGIN, foot_y - 48)], fill=(30, 58, 95), width=1)
    draw_text(draw, (MARGIN, foot_y), stats.get("tagline", ""), font("Exo2", 28, 600), SOFT)
    draw_text(draw, (W - MARGIN, foot_y), stats.get("host", "thedracolab.com"), font("Orbitron", 24, 600), PRIMARY, tracking=1, anchor="rs")

    out.parent.mkdir(parents=True, exist_ok=True)
    card.save(out, "PNG", optimize=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("stats", type=Path, help="share-card.json from the built site")
    parser.add_argument("out", type=Path, help="where to write the PNG")
    args = parser.parse_args()
    stats = json.loads(args.stats.read_text())
    render(stats, args.out)
    print(
        f"{args.out}: {stats['students']} student researchers, "
        f"{stats['publications']} publications, {stats['funding']} funding (v{stats.get('version', '?')})"
    )


if __name__ == "__main__":
    main()
