#!/usr/bin/env python3
"""Real touch (CDP) test: tap radial menu, touch drag dispatch, skill buttons."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright

OUT = os.path.join(pw.ROOT, "shots")
res = []


def ck(name, cond, info=""):
    res.append({"check": name, "ok": bool(cond), "info": str(info)[:200]})
    print(("PASS " if cond else "FAIL ") + name, "" if cond else info)


def touch(pg, cdp, type_, pts):
    cdp.send("Input.dispatchTouchEvent", {"type": type_, "touchPoints": pts, "modifiers": 0})


def tap(pg, cdp, x, y):
    touch(pg, cdp, "touchStart", [{"x": x, "y": y, "id": 1, "radiusX": 6, "radiusY": 6, "force": 1}])
    pg.wait_for_timeout(60)
    touch(pg, cdp, "touchEnd", [])


def tdrag(pg, cdp, a, b, steps=14):
    touch(pg, cdp, "touchStart", [{"x": a["x"], "y": a["y"], "id": 1, "radiusX": 8, "radiusY": 8, "force": 1}])
    for k in range(1, steps + 1):
        x = a["x"] + (b["x"] - a["x"]) * k / steps
        y = a["y"] + (b["y"] - a["y"]) * k / steps
        touch(pg, cdp, "touchMove", [{"x": x, "y": y, "id": 1, "radiusX": 8, "radiusY": 8, "force": 1}])
        pg.wait_for_timeout(22)
    touch(pg, cdp, "touchEnd", [])


with sync_playwright() as p:
    b, pg = pw.launch(p, 390, 844, 2)
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()")
    pg.reload(); pg.wait_for_function("typeof TFDBG!=='undefined'")
    cdp = pg.context.new_cdp_session(pg)
    pg.wait_for_timeout(600)
    cdp.send("Page.enable", {})
    # touch click through CDP drives the campaign button too
    el = pg.eval_on_selector("#goCampaign", "e => { const r=e.getBoundingClientRect(); return {x:r.left+r.width/2, y:r.top+r.height/2}; }")
    tap(pg, cdp, el["x"], el["y"]); pg.wait_for_timeout(350)
    ck("touch tab campaign", pg.is_visible("#scr-campaign"))
    el = pg.eval_on_selector('[data-stage="1"]', "e => { const r=e.getBoundingClientRect(); return {x:r.left+r.width/2, y:r.top+r.height/2}; }")
    tap(pg, cdp, el["x"], el["y"]); pg.wait_for_timeout(700)
    ck("touch start stage", pg.evaluate("TFDBG.state().running"))

    # 1) tap own node -> radial menu stays open (no ghost-click close)
    pos = pg.evaluate("TFDBG.nodePos(0)")
    tap(pg, cdp, pos["x"], pos["y"]); pg.wait_for_timeout(420)
    ck("touch tap opens menu", pg.evaluate("TFDBG.state().menu") == 0, pg.evaluate("TFDBG.state().menu"))
    pg.screenshot(path=f"{OUT}/t_menu.png")
    tap(pg, cdp, pos["x"], pos["y"]); pg.wait_for_timeout(300)
    ck("menu toggles closed", pg.evaluate("TFDBG.state().menu") is None, pg.evaluate("TFDBG.state().menu"))

    # 2) touch drag dispatch 75%
    pg.click('#ratios .rt[data-r="0.75"]')
    a = pg.evaluate("TFDBG.nodePos(0)"); t3 = pg.evaluate("TFDBG.nodePos(3)")
    tdrag(pg, cdp, a, t3)
    pg.wait_for_timeout(200)
    st = pg.evaluate("TFDBG.state()")
    ck("touch drag dispatched", len(st["groups"]) >= 1 or st["nodes"][3]["owner"] == 1, st["groups"])
    pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/t_drag.png")

    # 3) upgrade via touch on a rich stage
    pg.evaluate("TFUI.startCampaign(12)")
    pg.wait_for_timeout(600)
    n0 = pg.evaluate("TFDBG.nodePos(0)")
    tap(pg, cdp, n0["x"], n0["y"]); pg.wait_for_timeout(300)
    lay = pg.evaluate("() => { const R=TFR,G=TFDBG.game(); return R.menuLayout(G.menu.node).items.map(i=>[i.item.k,i.x,i.y]); }")
    up = [i for i in lay if i[0] == 'up'][0]
    tap(pg, cdp, up[1], up[2]); pg.wait_for_timeout(300)
    ck("touch upgrade", pg.evaluate("TFDBG.state().nodes[0].level") == 2, pg.evaluate("TFDBG.state().nodes[0]"))

    # 4) skill buttons by touch
    hb = pg.eval_on_selector("#skHorn", "e => { const r=e.getBoundingClientRect(); return {x:r.left+r.width/2, y:r.top+r.height/2}; }")
    tap(pg, cdp, hb["x"], hb["y"]); pg.wait_for_timeout(300)
    ck("touch horn", pg.evaluate("TFDBG.state().skills.hornAct") > 0, pg.evaluate("TFDBG.state().skills"))
    bb = pg.eval_on_selector("#skBomb", "e => { const r=e.getBoundingClientRect(); return {x:r.left+r.width/2, y:r.top+r.height/2}; }")
    tap(pg, cdp, bb["x"], bb["y"]); pg.wait_for_timeout(250)
    ck("touch bomb armed", pg.evaluate("TFDBG.state().armed") is True)
    L = pg.evaluate("TFDBG.layout()")
    tap(pg, cdp, L["px"] + L["pw"] * 0.85, L["py"] + L["ph"] * 0.5); pg.wait_for_timeout(300)
    ck("touch bomb fired", pg.evaluate("TFDBG.state().skills.bomb") > 30)
    pg.screenshot(path=f"{OUT}/t_skills.png")

    # 5) two-finger? just verify hit radius: tap near-but-outside node does not open menu
    pg.evaluate("TFUI.startCampaign(1)"); pg.wait_for_timeout(500)
    p0 = pg.evaluate("TFDBG.nodePos(0)")
    tap(pg, cdp, p0["x"] + 60, p0["y"] + 50); pg.wait_for_timeout(250)
    ck("outside tap no menu", pg.evaluate("TFDBG.state().menu") is None)
    tap(pg, cdp, p0["x"] + 18, p0["y"] + 6); pg.wait_for_timeout(250)
    ck("edge tap opens menu (20px)", pg.evaluate("TFDBG.state().menu") == 0, pg.evaluate("TFDBG.state().menu"))

    ck("console errors 0", len(pw.errs(pg)) == 0, pw.errs(pg)[:3])
    json.dump(res, open(os.path.join(pw.ROOT, "touch_report.json"), "w"), ensure_ascii=False, indent=1)
    print("PASS", sum(1 for r in res if r["ok"]), "FAIL", sum(1 for r in res if not r["ok"]))
    b.close()
