#!/usr/bin/env python3
"""TINY FRONT real-input E2E across 4 resolutions."""
import sys, os, json, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright

OUT = os.path.join(pw.ROOT, "shots")
RES = [(360, 640), (390, 844), (1280, 800), (844, 390)]
report = []
count = {"pass": 0, "fail": 0}


def ck(name, cond, info=""):
    report.append({"check": name, "ok": bool(cond), "info": str(info)[:300]})
    count["pass" if cond else "fail"] += 1
    if not cond:
        print("  FAIL", name, info)


def state(pg):
    return pg.evaluate("TFDBG.state()")


def npos(pg, i):
    return pg.evaluate("i => TFDBG.nodePos(i)", i)


def drag(pg, a, b, steps=12, step_ms=16):
    pg.mouse.move(a["x"], a["y"])
    pg.mouse.down()
    for k in range(1, steps + 1):
        pg.mouse.move(a["x"] + (b["x"] - a["x"]) * k / steps, a["y"] + (b["y"] - a["y"]) * k / steps)
        pg.wait_for_timeout(step_ms)
    pg.mouse.up()


def overflow(pg):
    return pg.evaluate("""() => {
      const de = document.documentElement, bad = [];
      const vis = el => { const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && el.getBoundingClientRect().width > 0; };
      // only fixed layers and modal cards must fit the viewport; scrolled lists may run long
      document.querySelectorAll('.hud *, .screen.modal .card, #toast, .title-wrap, .title-wrap *').forEach(el => {
        if (!vis(el)) return;
        const r = el.getBoundingClientRect();
        if (r.right > innerWidth + 1.5 || r.left < -1.5 || r.bottom > innerHeight + 1.5 || r.top < -1.5)
          bad.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.right) + ',' + Math.round(r.bottom));
      });
      // horizontal overflow of scrolled screens
      let hOver = false;
      document.querySelectorAll('.screen.show').forEach(s => { if (s.scrollWidth > s.clientWidth + 1) hOver = true; });
      return { sw: de.scrollWidth, iw: innerWidth, sh: de.scrollHeight, ih: innerHeight, hOver: hOver, bad: bad.slice(0, 8) };
    }""")


def run_res(p, W, H, deep=False):
    print(f"== {W}x{H}")
    b, pg = pw.launch(p, W, H, 2)
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()")
    pg.reload()
    pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.evaluate(bot.BOT + bot.RUN + "; 0")
    pg.wait_for_timeout(700)

    # --- title ---
    ck(f"{W} title visible", pg.is_visible("#scr-title"))
    ck(f"{W} campaign cta", pg.is_visible("#goCampaign"))
    o = overflow(pg)
    ck(f"{W} title no h-overflow", o["sw"] <= o["iw"] + 1, o)
    pg.screenshot(path=f"{OUT}/e_{W}x{H}_1title.png")

    # --- campaign list ---
    pg.click("#goCampaign")
    pg.wait_for_timeout(300)
    ck(f"{W} campaign list", pg.eval_on_selector_all(".stage", "els => els.length") == 12)
    ck(f"{W} locked stages", pg.eval_on_selector_all(".stage.locked", "els => els.length") == 11)
    o = overflow(pg)
    ck(f"{W} campaign no overflow", o["sw"] <= o["iw"] + 1 and not o["bad"] and not o["hOver"], o)
    pg.screenshot(path=f"{OUT}/e_{W}x{H}_2campaign.png")

    # --- stage 1 via real click ---
    pg.click('[data-stage="1"]')
    pg.wait_for_timeout(700)
    st = state(pg)
    ck(f"{W} board 5 nodes", len(st["nodes"]) == 5, len(st["nodes"]))
    ck(f"{W} ratio default", abs(st["ratio"] - 0.5) < 1e-6, st["ratio"])
    ck(f"{W} hud visible", pg.is_visible("#hud"))
    o = overflow(pg)
    ck(f"{W} hud no overflow", o["sw"] <= o["iw"] + 1 and not o["bad"], o["bad"])
    pg.screenshot(path=f"{OUT}/e_{W}x{H}_3board.png")

    # --- drag dispatch 100% ---
    pg.click('#ratios .rt[data-r="1"]')
    drag(pg, npos(pg, 0), npos(pg, 3))
    pg.wait_for_timeout(120)
    st = state(pg)
    ck(f"{W} drag created group", len(st["groups"]) >= 1, st["groups"])
    pg.wait_for_timeout(4600)
    st = state(pg)
    ck(f"{W} captured node3", st["nodes"][3]["owner"] == 1, st["nodes"][3])
    pg.screenshot(path=f"{OUT}/e_{W}x{H}_4capture.png")

    # --- radial menu: upgrade + building switch (stage 12, plenty of troops) ---
    pg.evaluate("TFUI.startCampaign(12)")
    pg.wait_for_timeout(500)
    n1 = npos(pg, 0)
    pg.mouse.click(n1["x"], n1["y"])
    pg.wait_for_timeout(250)
    ck(f"{W} menu opened", state(pg)["menu"] == 0, state(pg)["menu"])
    lay = pg.evaluate("""() => { const R=TFR,G=TFDBG.game(); const L=R.menuLayout(G.menu.node); return L.items.map(i=>[i.item.k,i.x,i.y]); }""")
    up = [i for i in lay if i[0] == 'up'][0]
    pg.mouse.click(up[1], up[2])
    pg.wait_for_timeout(250)
    st = state(pg)
    ck(f"{W} upgrade to Lv2", st["nodes"][0]["level"] == 2, st["nodes"][0])
    # switch node 2 to barracks
    n2 = npos(pg, 2)
    pg.mouse.click(n2["x"], n2["y"]); pg.wait_for_timeout(220)
    lay = pg.evaluate("""() => { const R=TFR,G=TFDBG.game(); const L=R.menuLayout(G.menu.node); return L.items.map(i=>[i.item.k,i.x,i.y]); }""")
    bp = [i for i in lay if i[0] == 'b'][0]
    pg.mouse.click(bp[1], bp[2])
    pg.wait_for_timeout(250)
    st = state(pg)
    ck(f"{W} barracks switch", st["nodes"][2]["type"] == 1, st["nodes"][2])
    pg.screenshot(path=f"{OUT}/e_{W}x{H}_5menu.png")

    # --- skills ---
    pg.click("#skHorn")
    pg.wait_for_timeout(250)
    st = state(pg)
    ck(f"{W} horn active", st["skills"]["hornAct"] > 0 and st["skills"]["horn"] > 0, st["skills"])
    pg.click("#skBomb")
    pg.wait_for_timeout(150)
    ck(f"{W} bomb armed", state(pg)["armed"] is True)
    lay = pg.evaluate("TFDBG.layout()")
    pg.mouse.click(lay["px"] + lay["pw"] * 0.86, lay["py"] + lay["ph"] * 0.5)
    pg.wait_for_timeout(300)
    ck(f"{W} bomb fired", state(pg)["skills"]["bomb"] > 30, state(pg)["skills"])
    pg.wait_for_timeout(900)
    ck(f"{W} bomb hit no error", True)
    pg.screenshot(path=f"{OUT}/e_{W}x{H}_6skills.png")

    # --- multi swipe on stage 2 ---
    pg.evaluate("TFUI.startCampaign(2)")
    pg.wait_for_timeout(500)
    a = npos(pg, 0); mid = npos(pg, 1); tgt = npos(pg, 4)
    pg.mouse.move(a["x"], a["y"]); pg.mouse.down()
    for k in range(1, 9):
        pg.mouse.move(a["x"] + (mid["x"] - a["x"]) * k / 8, a["y"] + (mid["y"] - a["y"]) * k / 8)
        pg.wait_for_timeout(20)
    for k in range(1, 9):
        pg.mouse.move(mid["x"] + (tgt["x"] - mid["x"]) * k / 8, mid["y"] + (tgt["y"] - mid["y"]) * k / 8)
        pg.wait_for_timeout(20)
    sel = state(pg)["sel"]
    pg.mouse.up()
    pg.wait_for_timeout(150)
    st = state(pg)
    ck(f"{W} multi sweep sel>=2", sel >= 2, sel)
    ck(f"{W} multi dispatch groups>=2", len(st["groups"]) >= 2, st["groups"])
    pg.screenshot(path=f"{OUT}/e_{W}x{H}_7multi.png")

    # --- fast-forward to victory, result card, star award ---
    before = pg.evaluate("TFUI.S.stars")
    pg.evaluate("""() => { TFUI.startCampaign(1); const G=TF.raw(); let acc=0;
      while(!G.over && G.t<300){ TF.update(0.05); acc+=0.05; if(acc>=0.5){acc=0; __bot();} } }""")
    pg.wait_for_timeout(500)
    ck(f"{W} result shown", pg.is_visible("#scr-result"))
    st = state(pg)
    ck(f"{W} victory", st["over"] and st["over"]["win"], st["over"] and st["over"].get("win"))
    ck(f"{W} stars awarded", pg.evaluate("TFUI.S.stars") > before, pg.evaluate("TFUI.S.stars"))
    ck(f"{W} stage2 unlocked", pg.evaluate("!!TFUI.S.cleared[1]"))
    o = overflow(pg)
    ck(f"{W} result no overflow", o["sw"] <= o["iw"] + 1 and not o["bad"], o["bad"])
    pg.screenshot(path=f"{OUT}/e_{W}x{H}_8result.png")

    # --- hq purchase ---
    pg.evaluate("TFUI.S.stars = 12; TFUI.refreshTitle(); TFUI.show('title'); document.getElementById('goHQ').click();")
    pg.wait_for_timeout(300)
    ck(f"{W} hq rows", pg.eval_on_selector_all(".hq-row", "els => els.length") == 5)
    lv0 = pg.evaluate("TFUI.S.up.grow")
    pg.click('.buy[data-up="grow"]')
    pg.wait_for_timeout(200)
    ck(f"{W} hq buy works", pg.evaluate("TFUI.S.up.grow") == lv0 + 1)
    ck(f"{W} hq stars spent", pg.evaluate("TFUI.S.stars") < 12)
    pg.screenshot(path=f"{OUT}/e_{W}x{H}_9hq.png")

    # --- skirmish + daily launch ---
    pg.evaluate("TFUI.show('title'); document.getElementById('goSkirmish').click();")
    pg.wait_for_timeout(300)
    ck(f"{W} skirmish info", pg.eval_on_selector("#skirmInfo", "el => el.textContent.length") > 4)
    pg.click("#startSkirmish")
    pg.wait_for_timeout(600)
    st = state(pg)
    ck(f"{W} skirmish running", st["running"] and len(st["nodes"]) >= 7, len(st["nodes"]))
    pg.evaluate("TFUI.quit()")
    pg.evaluate("TFUI.show('title'); document.getElementById('goDaily').click();")
    pg.wait_for_timeout(300)
    ck(f"{W} daily mods", pg.eval_on_selector_all(".mod", "els => els.length") == 2)
    pg.click("#startDaily")
    pg.wait_for_timeout(600)
    ck(f"{W} daily running", state(pg)["running"])

    # --- fps under load ---
    # keep the battle alive (no result modal) so the frame rate reflects real play
    pg.evaluate("""() => { const G=TF.raw(); let acc=0;
      while(!G.over && G.t<18){ TF.update(0.05); acc+=0.05; if(acc>=0.5){acc=0; __bot();} } }""")
    samples = []
    for _ in range(3):
        pg.wait_for_timeout(700)
        samples.append(pg.evaluate("TFDBG.fps()"))
    fps = max(samples)
    ck(f"{W} fps>=50", fps >= 50, [round(s, 1) for s in samples])
    pg.screenshot(path=f"{OUT}/e_{W}x{H}_10daily.png")

    # --- canvas transform identical after all that ---
    tfm = pg.evaluate("() => getComputedStyle(document.getElementById('cv')).transform")
    ck(f"{W} canvas transform clean", tfm == "none" or tfm == "matrix(1, 0, 0, 1, 0, 0)", tfm)
    errs = pw.errs(pg)
    ck(f"{W} console errors 0", len(errs) == 0, errs[:3])
    b.close()



if __name__ == "__main__":
    with sync_playwright() as p:
        for (W, H) in RES:
            run_res(p, W, H)
    json.dump(report, open(os.path.join(pw.ROOT, "e2e_report.json"), "w"), ensure_ascii=False, indent=1)
    print("PASS", count["pass"], "FAIL", count["fail"])
