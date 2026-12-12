#!/usr/bin/env python3
"""Hub thumbnail for v1.4.0: a watchtower spotting enemy columns (blue bands, hourglass tags,
scan ring) on the snow board, with both armies on the move."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw
from playwright.sync_api import sync_playwright
from PIL import Image

OUT = os.path.join(pw.ROOT, "shots")
with sync_playwright() as p:
    b, pg = pw.launch(p, 1280, 800, 2, mobile=False)
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()")
    pg.reload(); pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.wait_for_timeout(600)
    pg.evaluate("TFUI.startCampaign(5)")
    pg.wait_for_timeout(400)
    pg.evaluate("""() => { const G = TF.raw();
      G.nodes.forEach(n => { if (n.owner === 0) { n.owner = 1; n.units = 22 + (n.id * 7) % 20; } });
      const w = G.nodes.find(n => n.type === 6); w.owner = 1; w.units = 44;
      const keep = G.nodes[6]; keep.owner = 2; keep.units = 34;
      G.nodes[1].owner = 2; G.nodes[1].units = 18;
      G.nodes[4].owner = 2; G.nodes[4].units = 12;
      G.groups.push({ owner: 2, n: 44, x: w.x - 0.10, y: w.y + 0.02, tx: w.x - 0.2, ty: w.y - 0.05,
        target: G.nodes[0], horn: false, seed: 1, alive: true });
      G.groups.push({ owner: 2, n: 26, x: w.x - 0.05, y: w.y - 0.07, tx: w.x - 0.15, ty: w.y - 0.12,
        target: G.nodes[0], horn: false, seed: 4, alive: true });
      G.groups.push({ owner: 1, n: 38, x: G.nodes[3].x + 0.05, y: G.nodes[3].y - 0.02, tx: w.x, ty: w.y,
        target: w, horn: false, seed: 7, alive: true });
      G.paused = true;
      document.getElementById('toast').classList.remove('on');
      document.getElementById('coach').classList.add('hidden'); }""")
    pg.wait_for_timeout(500)
    path = f"{OUT}/thumb14_src.png"
    pg.screenshot(path=path)
    print("errs", pw.errs(pg)[:3])
    b.close()

im = Image.open(path).convert("RGB")
w, h = im.size
target = int(w * 9 / 16)
top = int((h - target) * 0.5)
im = im.crop((0, top, w, top + target)).resize((960, 540), Image.LANCZOS)
dst = "/workspace/work/arcade-hub/thumbs/tiny-front.webp"
im.save(dst, "WEBP", quality=84, method=6)
print(dst, os.path.getsize(dst) // 1024, "KB")
