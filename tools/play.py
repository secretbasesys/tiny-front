#!/usr/bin/env python3
"""Gameplay pass: drag dispatch, multi-swipe, capture, upgrade, skills."""
import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw
from playwright.sync_api import sync_playwright

OUT = os.path.join(pw.ROOT, "shots")
os.makedirs(OUT, exist_ok=True)
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 844)


def npos(pg, i):
    return pg.evaluate("i => TFDBG.nodePos(i)", i)


def drag(pg, a, b, steps=14, hold=0.02):
    pg.mouse.move(a["x"], a["y"])
    pg.mouse.down()
    for k in range(1, steps + 1):
        pg.mouse.move(a["x"] + (b["x"] - a["x"]) * k / steps, a["y"] + (b["y"] - a["y"]) * k / steps)
        pg.wait_for_timeout(int(hold * 1000))
    pg.mouse.up()


with sync_playwright() as p:
    b, pg = pw.launch(p, W, H, 2)
    pw.open_game(pg)
    pg.wait_for_timeout(700)
    pg.click("#goCampaign"); pg.wait_for_timeout(200)
    pg.click('[data-stage="1"]'); pg.wait_for_timeout(900)
    pg.click('#ratios .rt[data-r="1"]')
    s0 = pg.evaluate("TFDBG.state()")
    # drag from player keep to neutral node 3
    drag(pg, npos(pg, 0), npos(pg, 3))
    pg.wait_for_timeout(250)
    pg.screenshot(path=f"{OUT}/y_march_{W}.png")
    pg.wait_for_timeout(1500)
    pg.screenshot(path=f"{OUT}/y_after_{W}.png")
    s1 = pg.evaluate("TFDBG.state()")
    print("node0", s0["nodes"][0]["units"], "->", s1["nodes"][0]["units"])
    print("node3", s0["nodes"][3]["owner"], s0["nodes"][3]["units"], "->", s1["nodes"][3]["owner"], s1["nodes"][3]["units"])
    # wait for growth, then upgrade node3 via radial menu
    pg.wait_for_timeout(4000)
    n3 = pg.evaluate("TFDBG.nodePos(3)")
    pg.mouse.click(n3["x"], n3["y"]); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/y_menu2_{W}.png")
    print("menu node", pg.evaluate("TFDBG.state().menu"))
    # click the up button centre from layout
    up = pg.evaluate("""() => { const R=TFR, G=TFDBG.game(); const L=R.menuLayout(G.menu.node); return L.items[0]; }""")
    pg.mouse.click(up["x"], up["y"]); pg.wait_for_timeout(400)
    s2 = pg.evaluate("TFDBG.state()")
    print("after up: level", s2["nodes"][3]["level"], "units", s2["nodes"][3]["units"])
    pg.screenshot(path=f"{OUT}/y_up_{W}.png")
    # horn
    pg.click("#skHorn"); pg.wait_for_timeout(300)
    print("horn cd", pg.evaluate("TFDBG.state().skills"))
    # bombard arm + tap empty board
    pg.click("#skBomb"); pg.wait_for_timeout(200)
    lay = pg.evaluate("TFDBG.layout()")
    pg.mouse.click(lay["px"] + lay["pw"] * 0.62, lay["py"] + lay["ph"] * 0.5)
    pg.wait_for_timeout(250)
    pg.screenshot(path=f"{OUT}/y_bomb_{W}.png")
    pg.wait_for_timeout(1200)
    print("bomb cd", pg.evaluate("TFDBG.state().skills.bomb"))
    print("errors", pw.errs(pg)[:6])
    print("fps", pg.evaluate("TFDBG.fps()"))
    b.close()
