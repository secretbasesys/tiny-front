#!/usr/bin/env python3
"""Quick visual pass: title, campaign, board, radial menu."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw
from playwright.sync_api import sync_playwright

ROOT = pw.ROOT
OUT = os.path.join(ROOT, "shots")
os.makedirs(OUT, exist_ok=True)
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 844)

with sync_playwright() as p:
    b, pg = pw.launch(p, W, H, 2)
    pw.open_game(pg)
    pg.wait_for_timeout(900)
    pg.screenshot(path=f"{OUT}/x_title_{W}.png")
    pg.click("#goCampaign")
    pg.wait_for_timeout(400)
    pg.screenshot(path=f"{OUT}/x_camp_{W}.png")
    pg.click('[data-stage="1"]')
    pg.wait_for_timeout(800)
    pg.screenshot(path=f"{OUT}/x_board_{W}.png")
    print("state", json.dumps(pg.evaluate("TFDBG.state()"))[:400])
    print("layout", pg.evaluate("TFDBG.layout()"))
    pos = pg.evaluate("TFDBG.nodePos(0)")
    pg.mouse.click(pos["x"], pos["y"])
    pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/x_menu_{W}.png")
    print("menu?", pg.evaluate("TFDBG.state().menu"))
    print("errors", pw.errs(pg)[:8])
    b.close()
