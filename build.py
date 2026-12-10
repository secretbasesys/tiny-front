#!/usr/bin/env python3
"""TINY FRONT single-file build: CSS · JS · images · subset font inlined."""
import base64, json, os, re, sys
from fontTools import subset as ftsubset

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1] if len(sys.argv) > 1 else "/workspace/downloads/tiny-front.html"
SRC = ["src/data.js", "src/audio.js", "src/render.js", "src/engine.js", "src/ui.js", "src/main.js"]

html = open(os.path.join(ROOT, "src/page.html"), encoding="utf-8").read()
css = open(os.path.join(ROOT, "src/style.css"), encoding="utf-8").read()
js = {p: open(os.path.join(ROOT, p), encoding="utf-8").read() for p in SRC}

# --- font subset ---
all_text = html + css + "".join(js.values())
chars = set(all_text) | set("0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
                            " .,:;·—–-+×%/()[]{}<>!?@#$&*=_'\"" + "★☆⏱●○■□▲▼←→↑↓…")
chars = {c for c in chars if ord(c) >= 32}


def subset_font(src, out, flavor="woff2"):
    opts = ftsubset.Options()
    opts.flavor = flavor
    opts.layout_features = ["*"]
    opts.name_IDs = ["*"]
    opts.notdef_outline = True
    opts.recalc_bounds = True
    opts.drop_tables += ["DSIG"]
    font = ftsubset.load_font(src, opts)
    s = ftsubset.Subsetter(options=opts)
    s.populate(text="".join(sorted(chars)))
    s.subset(font)
    font.save(out)
    return os.path.getsize(out)


fb = subset_font(os.path.join(ROOT, "src/fonts/bhs.ttf"), os.path.join(ROOT, "src/fonts/bhs.woff2"))
print("font bhs", fb // 1024, "KB ·", len(chars), "chars")
b64f = base64.b64encode(open(os.path.join(ROOT, "src/fonts/bhs.woff2"), "rb").read()).decode()
css = css.replace('url("fonts/bhs.woff2")', 'url("data:font/woff2;base64,' + b64f + '")')

html = html.replace('<link rel="stylesheet" href="src/style.css">', "<style>\n" + css + "\n</style>")

assets = {}
adir = os.path.join(ROOT, "assets")
for f in sorted(os.listdir(adir)):
    if f.endswith(".webp"):
        assets[f.rsplit(".", 1)[0]] = "data:image/webp;base64," + base64.b64encode(
            open(os.path.join(adir, f), "rb").read()).decode()

bundle = []
for s in SRC:
    bundle.append("/* ==== " + s + " ==== */\n" + js[s])
    html = html.replace('<script src="%s"></script>' % s, "")
html = html.replace("</body>", "<script>window.TF_ASSETS = " + json.dumps(assets, ensure_ascii=False) +
                   ";</script>\n<script>\n" + "\n".join(bundle) + "\n</script>\n</body>")

os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
open(OUT, "w", encoding="utf-8").write(html)
print("built", OUT, round(os.path.getsize(OUT) / 1024 / 1024, 2), "MB | assets", len(assets))
