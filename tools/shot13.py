#!/usr/bin/env python3
"""Screenshot a few v1.3 states for visual review."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw
from playwright.sync_api import sync_playwright

OUT = os.path.join(pw.ROOT, "shots")
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 844)

with sync_playwright() as p:
    b, pg = pw.launch(p, W, H, 2)
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()")
    pg.reload(); pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.wait_for_timeout(500)

    # special radial menu (own a depot so the menu opens)
    pg.evaluate("TFUI.startCampaign(3)")
    pg.wait_for_timeout(400)
    idx = pg.evaluate("TFDBG.game().nodes.findIndex(n=>n.type===5)")
    pg.evaluate("i => { const n = TFDBG.game().nodes[i]; n.owner = 1; n.units = 70; n.level = 1; }", idx)
    pos = pg.evaluate("i => TFDBG.nodePos(i)", idx)
    pg.mouse.click(pos["x"], pos["y"])
    pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/v13_menu_{W}.png")

    # check the batch: gun battery firing with an enemy column in range
    pg.evaluate("TFUI.startCampaign(12)")
    pg.wait_for_timeout(400)
    pg.evaluate("""() => {
      const G = TF.raw();
      const gun = G.nodes.find(n => n.type === 4);
      gun.owner = 1;
      const near = G.nodes.find(n => n.owner === 2);
      G.groups.push({ owner: 2, n: 44, x: gun.x - 0.18, y: gun.y, tx: gun.x + 0.02, ty: gun.y, target: G.nodes[0], horn: false, seed: 2, alive: true });
      gun.gunT = 0;
      for (let k = 0; k < 16; k++) TF.update(0.05);
    }""")
    pg.wait_for_timeout(120)
    pg.screenshot(path=f"{OUT}/v13_gunfire_{W}.png")

    # capture moment: flag plant + shards on a fresh capture
    pg.evaluate("""() => {
      const G = TF.raw();
      const n = G.nodes.find(x => x.type === 4);
      n.owner = 1; n.plant = 0.5; n.hitT = 0.5;
      TF.fx('shards', n.x, n.y, 0.75, { r: 26, col: '#2f6feb', col2: '#9dc0ff' });
      TF.fx('text', n.x, n.y - 0.06, 1.0, { text: '점령', col: '#ffe1a0', size: 19 });
      TF.update(0.05);
    }""")
    pg.wait_for_timeout(30)
    pg.screenshot(path=f"{OUT}/v13_plant_{W}.png")
    pg.evaluate("() => { const G = TF.raw(); const n = G.nodes.find(x => x.type === 4); n.plant = 0.5; n.owner = 2; TF.update(0.05); }")
    pg.wait_for_timeout(240)
    pg.screenshot(path=f"{OUT}/v13_plant2_{W}.png")
    print("errs", pw.errs(pg)[:5])
    b.close()
