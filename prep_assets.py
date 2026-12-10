#!/usr/bin/env python3
"""Raw PNG -> trimmed transparent WebP (chroma key #FF00FF)."""
import os, sys
from PIL import Image, ImageFilter

ROOT = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(ROOT, "assets_raw")
OUT = os.path.join(ROOT, "assets")

SIZES = {"title": 1400, "board_meadow": 1100, "board_snow": 1100, "board_volcano": 1100,
         "unit_inf": 190, "unit_banner": 190,
         "cap_blue": 420, "cap_red": 420, "cap_purple": 420,
         "prop_tree": 260, "prop_rocks": 240, "prop_bush": 240, "prop_dice": 220,
         "icon_horn": 200, "icon_bomb": 200, "icon_star": 200, "icon_rune": 200, "ruin": 320}
DEFAULT = 440
NO_KEY = {"title", "board_meadow", "board_snow", "board_volcano"}


def chroma(img):
    """alpha = distance from magenta; despill edges."""
    img = img.convert("RGBA")
    px = img.load()
    w, h = img.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            m = min(r, b) - g  # high on magenta
            if m > 90:
                px[x, y] = (r, g, b, 0)
            elif m > 30:
                # semi transparent fringe, pull green up to kill magenta spill
                na = int(255 * (1 - (m - 30) / 60.0))
                ng = max(g, int((r + b) / 2 * 0.92))
                px[x, y] = (r, ng, b, min(a, max(0, na)))
    return img


def trim(img, pad=4):
    bbox = img.split()[-1].getbbox()
    if not bbox:
        return img
    x0, y0, x1, y1 = bbox
    x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
    x1, y1 = min(img.width, x1 + pad), min(img.height, y1 + pad)
    return img.crop((x0, y0, x1, y1))


def main(names):
    for n in names:
        src = os.path.join(RAW, n + ".png")
        if not os.path.exists(src):
            print("missing", n)
            continue
        img = Image.open(src)
        if n not in NO_KEY:
            img = trim(chroma(img))
        else:
            img = img.convert("RGB")
        mx = SIZES.get(n, DEFAULT)
        if max(img.size) > mx:
            sc = mx / max(img.size)
            img = img.resize((max(1, int(img.width * sc)), max(1, int(img.height * sc))), Image.LANCZOS)
        dst = os.path.join(OUT, n + ".webp")
        img.save(dst, "WEBP", quality=86, method=6)
        print(n, img.size, os.path.getsize(dst) // 1024, "KB")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        main(sys.argv[1:])
    else:
        main([f.rsplit(".", 1)[0] for f in sorted(os.listdir(RAW)) if f.endswith(".png")])
