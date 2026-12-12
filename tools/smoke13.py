#!/usr/bin/env python3
"""v1.3.0 smoke: boot, special outposts on the board, capture, gun fire, assault."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright

OUT = os.path.join(pw.ROOT, "shots")
os.makedirs(OUT, exist_ok=True)
W, H = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (390, 844)

with sync_playwright() as p:
    b, pg = pw.launch(p, W, H, 2)
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()")
    pg.reload()
    pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.wait_for_timeout(600)
    print("errors boot", pw.errs(pg)[:6])
    pg.screenshot(path=f"{OUT}/s_title_{W}.png")

    # stage 4 has the siege battery in the middle
    pg.evaluate("TFUI.startCampaign(4)")
    pg.wait_for_timeout(700)
    st = pg.evaluate("TFDBG.state()")
    print("stage4 types", [(n["id"], n["type"], n["owner"], n["units"]) for n in st["nodes"]])
    print("persona", st["personas"])
    pg.screenshot(path=f"{OUT}/s_stage4_{W}.png")

    # run the battle a little with the bot to see gun shells and AI
    pg.evaluate(bot.BOT + "; 0")
    pg.evaluate("""() => { const G=TF.raw(); let acc=0;
      while(!G.over && G.t<40){ TF.update(0.05); acc+=0.05; if(acc>=0.5){acc=0;__bot();} } }""")
    pg.wait_for_timeout(400)
    st = pg.evaluate("TFDBG.state()")
    print("after 40s", [(n["id"], n["type"], n["owner"], n["units"]) for n in st["nodes"]])
    print("shells", pg.evaluate("TF.raw().shells.length"), "errors", pw.errs(pg)[:6])
    pg.screenshot(path=f"{OUT}/s_stage4_run_{W}.png")

    # stage 3 depot + radial menu on a special node
    pg.evaluate("TFUI.startCampaign(3)")
    pg.wait_for_timeout(500)
    idx = pg.evaluate("TFDBG.game().nodes.findIndex(n=>n.type>=4)")
    pg.evaluate("i => { const n=TFDBG.game().nodes[i]; n.owner=1; n.units=60; }", idx)
    pos = pg.evaluate("i => TFDBG.nodePos(i)", idx)
    pg.mouse.click(pos["x"], pos["y"])
    pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/s_menu_special_{W}.png")
    print("menu node", pg.evaluate("TFDBG.state().menu"), "type", pg.evaluate("i=>TFDBG.game().nodes[i].type", idx))
    lay = pg.evaluate("""() => { const R=TFR,G=TFDBG.game(); const L=R.menuLayout(G.menu.node); return L.items.map(i=>[i.item.k,i.x,i.y]); }""")
    bp = [i for i in lay if i[0] == 'b'][0]
    pg.mouse.click(bp[1], bp[2])
    pg.wait_for_timeout(250)
    print("type after tap build", pg.evaluate("i=>TFDBG.game().nodes[i].type", idx), "toast", pg.evaluate("document.getElementById('toast').textContent"))

    # capture a special node by hand and check the plant / shards (the tap above
    # demolished the only special site on stage 3 in v1.4, so put it back)
    pg.evaluate("""(i) => { const n=TFDBG.game().nodes[i]; n.type=5; n.owner=1; n.plant=0.5; TF.fx('shards', n.x, n.y, 0.75, {r:26, col:'#2f6feb', col2:'#9dc0ff'}); }""", idx)
    pg.wait_for_timeout(120)
    pg.screenshot(path=f"{OUT}/s_plant_{W}.png")

    # mass assault: sweep three of our nodes then drop on an enemy
    pg.evaluate("TFUI.startCampaign(12)")
    pg.wait_for_timeout(500)
    print("stage12", [(n["id"], n["type"], n["owner"]) for n in pg.evaluate("TFDBG.state()")["nodes"]])
    a = pg.evaluate("TFDBG.nodePos(1)")
    mid = pg.evaluate("TFDBG.nodePos(0)")
    tgt = pg.evaluate("TFDBG.nodePos(4)")
    pg.mouse.move(a["x"], a["y"]); pg.mouse.down()
    for k in range(1, 7):
        pg.mouse.move(a["x"] + (mid["x"] - a["x"]) * k / 6, a["y"] + (mid["y"] - a["y"]) * k / 6); pg.wait_for_timeout(18)
    pg.mouse.move(mid["x"], mid["y"]); pg.wait_for_timeout(30)
    pg.mouse.move(tgt["x"] - 2, tgt["y"]); pg.wait_for_timeout(60)
    pg.screenshot(path=f"{OUT}/s_assault_drag_{W}.png")
    sel = pg.evaluate("TFDBG.state().sel")
    pg.mouse.up()
    pg.wait_for_timeout(150)
    print("sel", sel, "groups", len(pg.evaluate("TFDBG.state().groups")), "assaults", pg.evaluate("TFUI.S.stats.assaults"))
    print("errors end", pw.errs(pg)[:8])
    b.close()
