#!/usr/bin/env python3
"""Live site check on GitHub Pages."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw
from playwright.sync_api import sync_playwright

URL = "https://secretbasesys.github.io/tiny-front/"
OUT = os.path.join(pw.ROOT, "shots")
res = []


def ck(n, c, i=""):
    res.append({"check": n, "ok": bool(c), "info": str(i)[:160]})
    print(("PASS " if c else "FAIL ") + n, "" if c else i)


def drag(pg, a, b, steps=12):
    pg.mouse.move(a["x"], a["y"]); pg.mouse.down()
    for k in range(1, steps + 1):
        pg.mouse.move(a["x"] + (b["x"] - a["x"]) * k / steps, a["y"] + (b["y"] - a["y"]) * k / steps)
        pg.wait_for_timeout(16)
    pg.mouse.up()


with sync_playwright() as p:
    b, pg = pw.launch(p, 390, 844, 2)
    t0 = __import__("time").time()
    pg.goto(URL, wait_until="commit", timeout=45000)
    pg.wait_for_function("typeof TFDBG!=='undefined'", timeout=45000)
    load_ms = (__import__("time").time() - t0) * 1000
    pg.wait_for_timeout(800)
    ck("live load < 6s", load_ms < 6000, round(load_ms))
    ck("live title", pg.is_visible("#scr-title"))
    ck("live assets loaded", pg.evaluate("TFDBG.ready()") >= 30, pg.evaluate("TFDBG.ready()"))
    pg.screenshot(path=f"{OUT}/live_title.png")
    pg.click("#goCampaign"); pg.wait_for_timeout(300)
    pg.click('[data-stage="1"]'); pg.wait_for_timeout(800)
    ck("live board", pg.evaluate("TFDBG.state().nodes.length") == 5)
    pg.click('#ratios .rt[data-r="1"]')
    a = pg.evaluate("TFDBG.nodePos(0)"); t = pg.evaluate("TFDBG.nodePos(3)")
    drag(pg, a, t)
    pg.wait_for_timeout(4600)
    ck("live capture", pg.evaluate("TFDBG.state().nodes[3].owner") == 1, pg.evaluate("TFDBG.state().nodes[3]"))
    pg.screenshot(path=f"{OUT}/live_play.png")
    pg.wait_for_timeout(1500)
    ck("live fps>=50", pg.evaluate("TFDBG.fps()") >= 50, round(pg.evaluate("TFDBG.fps()"), 1))
    ck("live console 0", len(pw.errs(pg)) == 0, pw.errs(pg)[:3])
    json.dump({"load_ms": round(load_ms), "checks": res}, open(os.path.join(pw.ROOT, "live_report.json"), "w"),
              ensure_ascii=False, indent=1)
    print("PASS", sum(1 for r in res if r["ok"]), "FAIL", sum(1 for r in res if not r["ok"]))
    b.close()
