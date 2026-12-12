#!/usr/bin/env python3
"""Screenshot codex (special sites), achievements and the persona intro line."""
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
    pg.evaluate("document.getElementById('goCodex').click()")
    pg.wait_for_timeout(400)
    pg.screenshot(path=f"{OUT}/v13_codex_{W}.png")
    body = pg.eval_on_selector("#codexBody", "e => e.textContent")
    print("codex has specials:", "포격 진지" in body, "보급 창고" in body, "감시탑" in body)
    print("codex imgs missing:", pg.evaluate("""() => [...document.querySelectorAll('#codexBody img')].filter(i => !i.complete || !i.naturalWidth).length"""))
    pg.evaluate("document.querySelector('.tab[data-tab=\"ach\"]').click()")
    pg.wait_for_timeout(300)
    pg.screenshot(path=f"{OUT}/v13_ach_{W}.png")
    print("ach rows:", pg.eval_on_selector_all(".ach", "e => e.length"))
    # persona line at battle start
    pg.evaluate("TFUI.show('title'); TFUI.startCampaign(6)")
    pg.wait_for_timeout(900)
    print("coach:", pg.eval_on_selector("#coach", "e => e.textContent"))
    pg.wait_for_timeout(5200)
    print("coach later:", pg.eval_on_selector("#coach", "e => e.textContent"))
    pg.screenshot(path=f"{OUT}/v13_persona_{W}.png")
    print("errs", pw.errs(pg)[:5])
    b.close()
