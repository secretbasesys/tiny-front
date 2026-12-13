#!/usr/bin/env python3
"""Hub thumbnail for v1.5.0: two columns locked at the front line, impact dust and
debris in the middle, several lanes of battle on the meadow board."""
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
    pg.evaluate("TFUI.startCampaign(4)")
    pg.wait_for_timeout(400)
    pg.evaluate("""() => { const G = TF.raw();
      G.nodes.forEach(n => { if (n.owner === 0) { n.owner = 1; n.units = 18 + (n.id * 7) % 16; } });
      const foe = G.nodes.find(n => n.owner === 2) || G.nodes[6];
      foe.units = 30;
      // three lanes: a big clash in the middle, a flank column, a column closing on a keep
      G.groups = [
        { owner: 1, n: 34, x: 0.425, y: 0.50, tx: 0.84, ty: 0.50, target: foe, horn: false, seed: 1, alive: true },
        { owner: 2, n: 30, x: 0.452, y: 0.474, tx: 0.12, ty: 0.52, target: G.nodes[0], horn: false, seed: 2, alive: true },
        { owner: 1, n: 22, x: 0.36, y: 0.26, tx: 0.70, ty: 0.22, target: G.nodes[3], horn: false, seed: 3, alive: true },
        { owner: 2, n: 24, x: 0.60, y: 0.76, tx: 0.30, ty: 0.82, target: G.nodes[2], horn: false, seed: 4, alive: true }
      ];
      G.groups.forEach(g => { g.engaged = g.n > 26; });
      TF.fx('flash', 0.4385, 0.487, 0.6, { r: 96, col: '#fff3d4' });
      TF.fx('impact', 0.4385, 0.487, 1.1, { r: 74, col: '#fff1cc', col2: '#2f6feb', size: 34 });
      TF.fx('spark', 0.4385, 0.487, 0.8, { r: 34, col: '#ffe9b8' });
      TF.fx('puff', 0.437, 0.50, 1.0, { r: 46, col: '#eadcc0' });
      TF.fx('shards', 0.4385, 0.490, 1.2, { r: 44, col: '#2f6feb', col2: '#ffa196' });
      TF.fx('ring', 0.4385, 0.490, 1.0, { r: 92, col: '#ffe6a3' });
      document.getElementById('toast').classList.remove('on');
      document.getElementById('coach').classList.add('hidden');
      G.paused = false; }""")
    pg.wait_for_timeout(60)
    print("fx", pg.evaluate("() => TF.raw().fx.map(f => f.type + ':' + Math.round(f.t * 100) / 100)"))
    pg.wait_for_timeout(160)
    path = f"{OUT}/thumb15_d.png"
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
