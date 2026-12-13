#!/usr/bin/env python3
"""v1.5.0 screenshots: clash, capture, assault, result cards (landscape + portrait), battle."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw
from playwright.sync_api import sync_playwright

OUT = os.path.join(pw.ROOT, "shots")
os.makedirs(OUT, exist_ok=True)

CLASH = """() => {
  TFUI.startCampaign(1);
  const G = TF.raw();
  const mine = G.nodes[0], foe = G.nodes[G.nodes.length - 1];
  G.groups = [
    { owner: 1, n: 28, x: 0.38, y: 0.52, tx: 0.86, ty: 0.50, target: foe, horn: false, seed: 1, alive: true },
    { owner: 2, n: 24, x: 0.46, y: 0.48, tx: 0.14, ty: 0.50, target: mine, horn: false, seed: 2, alive: true }
  ];
  return true;
}"""

CAPTURE = """() => {
  TFUI.startCampaign(1);
  const G = TF.raw();
  const t = G.nodes[3];
  t.owner = 2; t.units = 1; t.type = 1; t.level = 2;
  G.nodes[0].units = 40;
  G.groups = [{ owner: 1, n: 14, x: t.x - 0.10, y: t.y + 0.02, tx: t.x, ty: t.y, target: t, horn: false, seed: 3, alive: true }];
  return true;
}"""

ASSAULT = """() => {
  TFUI.startCampaign(4);
  const G = TF.raw();
  const own = G.nodes.filter(n => n.owner === 1).slice(0, 3);
  own.forEach(n => { n.units = 48; n.level = 3; });
  const t = G.nodes.find(n => n.owner === 2);
  TF.dispatch(own, t, 0.5, true);
  return true;
}"""

with sync_playwright() as p:
    for W, H in [(390, 844), (844, 390), (1280, 800)]:
        b, pg = pw.launch(p, W, H, 2)
        pw.open_game(pg)
        pg.evaluate("localStorage.clear()")
        pg.reload()
        pg.wait_for_function("typeof TFDBG!=='undefined'")
        pg.wait_for_timeout(700)

        pg.evaluate(CLASH)
        pg.wait_for_timeout(420)
        pg.screenshot(path=f"{OUT}/v15b_{W}_clash1.png")
        pg.wait_for_timeout(420)
        pg.screenshot(path=f"{OUT}/v15b_{W}_clash2.png")

        pg.evaluate(CAPTURE)
        pg.wait_for_function("() => TF.raw().nodes.some(n => n.owner === 1 && n.plant > 0)", timeout=6000)
        pg.screenshot(path=f"{OUT}/v15b_{W}_capture.png")

        pg.evaluate("() => { TFUI.startCampaign(10); }")
        pg.wait_for_timeout(500)
        pg.screenshot(path=f"{OUT}/v15b_{W}_stage10.png")

        pg.evaluate(ASSAULT)
        pg.wait_for_timeout(300)
        pg.screenshot(path=f"{OUT}/v15b_{W}_assault.png")

        # result cards with the worst content they carry
        for name, js in [
            ("win", "() => { TFUI.S.ach = {}; TFUI.S.stats.wins = 0; TFUI.S.stats.fastWins = 0; TFUI.startCampaign(1); }"),
            ("threeway", "() => { TFUI.S.ach = {}; TFUI.S.stats.threeWayWins = 0; TFUI.startCampaign(11); }"),
            ("endless", "() => { TFUI.S.ach = {}; TFUI.S.endlessBest = 4; TFUI.S.runStreak = 3; TFUI.S.endlessStreakBest = 3; TFUI.startEndless(5, 24680); }"),
        ]:
            pg.evaluate(js)
            pg.wait_for_timeout(350)
            pg.evaluate("TF.finish(true)")
            pg.wait_for_timeout(650)
            pg.screenshot(path=f"{OUT}/v15b_{W}_res_{name}.png")
        b.close()
        print("shot", W, H, flush=True)
