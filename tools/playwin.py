#!/usr/bin/env python3
"""Real-input victory: human-like drags only (no engine calls except reading state)."""
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw
from playwright.sync_api import sync_playwright

OUT = os.path.join(pw.ROOT, "shots")


def drag(pg, a, b, steps=10):
    pg.mouse.move(a["x"], a["y"])
    pg.mouse.down()
    for k in range(1, steps + 1):
        pg.mouse.move(a["x"] + (b["x"] - a["x"]) * k / steps, a["y"] + (b["y"] - a["y"]) * k / steps)
        pg.wait_for_timeout(12)
    pg.mouse.up()


def play(pg, stage, seconds=150, shot=None):
    pg.evaluate("id => TFUI.startCampaign(id)", stage)
    pg.wait_for_timeout(500)
    pg.click('#ratios .rt[data-r="0.75"]')
    lay = pg.evaluate("TFDBG.layout()")
    t0 = pg.evaluate("TFDBG.state().t")
    actions = 0
    while True:
        st = pg.evaluate("TFDBG.state()")
        if st["over"]:
            break
        if st["t"] > seconds:
            break
        own = [n for n in st["nodes"] if n["owner"] == 1]
        tgt = [n for n in st["nodes"] if n["owner"] != 1]
        if not own or not tgt:
            pg.wait_for_timeout(300); continue
        # pick the weakest enemy/neutral node, then hit it with everything nearby
        best = min(tgt, key=lambda t: (t["units"] + (6 if t["owner"] else 0)))
        pushed = 0
        for src in sorted(own, key=lambda n: -n["units"]):
            if src["units"] < 9:
                continue
            a = pg.evaluate("i => TFDBG.nodePos(i)", src["id"])
            b = pg.evaluate("i => TFDBG.nodePos(i)", best["id"])
            drag(pg, a, b)
            actions += 1; pushed += 1
            st2 = pg.evaluate("TFDBG.state()")
            if st2["over"]:
                break
            if pushed >= 3:
                break
        if pushed == 0:
            # nothing can move: top up the ratio to 100% and try the richest node
            pg.click('#ratios .rt[data-r="1"]')
        # bombard clusters now and then
        if st["skills"]["bomb"] <= 0 and actions % 7 == 0:
            foes = [g for g in st["groups"] if g["owner"] != 1 and g["n"] >= 8]
            if foes:
                pg.click("#skBomb")
                g = foes[0]
                pg.mouse.click(lay["px"] + g["x"] * lay["pw"], lay["py"] + g["y"] * lay["ph"])
        if actions % 9 == 0:
            pg.click("#skHorn")
        pg.wait_for_timeout(450)
    st = pg.evaluate("TFDBG.state()")
    if shot:
        pg.screenshot(path=f"{OUT}/{shot}")
    return st, actions


with sync_playwright() as p:
    b, pg = pw.launch(p, 390, 844, 2)
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()")
    pg.reload(); pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.wait_for_timeout(600)

    st, acts = play(pg, 1, 120, "r_win_stage1.png")
    print("stage1", "win" if st["over"] and st["over"]["win"] else "no", st["t"], "actions", acts,
          "stars", st["over"] and st["over"]["stars"])
    pg.wait_for_timeout(600)
    pg.screenshot(path=f"{OUT}/r_win_result1.png")
    print("result visible", pg.is_visible("#scr-result"))

    # next stage button uses the real flow
    pg.click("#btnNext"); pg.wait_for_timeout(600)
    print("advanced to", pg.evaluate("TFDBG.state().stage"), "running", pg.evaluate("TFDBG.state().running"))

    st2, acts2 = play(pg, 6, 150, "r_win_stage6.png")
    print("stage6", "win" if st2["over"] and st2["over"]["win"] else "no", st2["t"], "actions", acts2,
          "stars", st2["over"] and st2["over"]["stars"])
    print("errors", pw.errs(pg)[:5])
    json.dump({"stage1": st["over"], "stage6": st2["over"]}, open(os.path.join(pw.ROOT, "playwin_report.json"), "w"),
              ensure_ascii=False, indent=1)
    b.close()
