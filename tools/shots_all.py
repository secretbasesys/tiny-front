#!/usr/bin/env python3
"""Screenshot sweep of every screen at one resolution."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright

OUT = os.path.join(pw.ROOT, "shots")
os.makedirs(OUT, exist_ok=True)
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 844)
TAG = f"{W}x{H}"

with sync_playwright() as p:
    b, pg = pw.launch(p, W, H, 2)
    pw.open_game(pg)
    pg.evaluate(bot.BOT + bot.RUN + "; 0")
    pg.wait_for_timeout(800)
    pg.screenshot(path=f"{OUT}/s_{TAG}_title.png")
    pg.click("#goCampaign"); pg.wait_for_timeout(350)
    pg.screenshot(path=f"{OUT}/s_{TAG}_campaign.png")
    pg.click('#scr-campaign .back'); pg.wait_for_timeout(250)
    pg.click("#goHQ"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/s_{TAG}_hq.png")
    pg.click('#scr-hq .back'); pg.wait_for_timeout(250)
    pg.click("#goCodex"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/s_{TAG}_codex.png")
    pg.click('.tab[data-tab="ach"]'); pg.wait_for_timeout(250)
    pg.screenshot(path=f"{OUT}/s_{TAG}_ach.png")
    pg.click('#scr-codex .back'); pg.wait_for_timeout(250)
    pg.click("#goSkirmish"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/s_{TAG}_skirmish.png")
    pg.click('#scr-skirmish .back'); pg.wait_for_timeout(200)
    pg.click("#goDaily"); pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/s_{TAG}_daily.png")
    pg.click('#scr-daily .back'); pg.wait_for_timeout(200)

    # battle: stage 5 (snow, runes, turret)
    pg.evaluate("TFUI.startCampaign(5)")
    pg.wait_for_timeout(600)
    pg.screenshot(path=f"{OUT}/s_{TAG}_board.png")
    # let the bot play a while so units are marching
    pg.evaluate("""() => { const G=TF.raw(); let acc=0; let i=0;
      while(!G.over && G.t<12){ TF.update(0.05); acc+=0.05; if(acc>=0.5){acc=0; __bot();} } }""")
    pg.wait_for_timeout(120)
    pg.screenshot(path=f"{OUT}/s_{TAG}_battle.png")
    # radial menu
    st = pg.evaluate("TFDBG.state()")
    own = [n for n in st["nodes"] if n["owner"] == 1]
    if own:
        pos = pg.evaluate("i => TFDBG.nodePos(i)", own[0]["id"])
        pg.mouse.click(pos["x"], pos["y"]); pg.wait_for_timeout(250)
        pg.screenshot(path=f"{OUT}/s_{TAG}_menu.png")
    # run to the end for the result card
    pg.evaluate("""() => { const G=TF.raw(); let acc=0;
      while(!G.over && G.t<300){ TF.update(0.05); acc+=0.05; if(acc>=0.5){acc=0; __bot();} } }""")
    pg.wait_for_timeout(500)
    pg.screenshot(path=f"{OUT}/s_{TAG}_result.png")
    print(TAG, "errors", pw.errs(pg)[:5])
    b.close()
