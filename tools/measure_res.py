#!/usr/bin/env python3
"""measure the result card: does it fit one screen (no scroll) at each resolution?"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else pw.URL
with sync_playwright() as p:
    for W, H in [(844, 390), (667, 375), (740, 360), (390, 844), (360, 640), (1280, 800), (320, 568), (412, 915)]:
        b, pg = pw.launch(p, W, H, 2)
        pw.open_game(pg, URL)
        pg.evaluate("localStorage.clear()")
        pg.reload()
        pg.wait_for_function("typeof TFDBG!=='undefined'")
        pg.evaluate("TFDBG.start(1)")
        pg.wait_for_timeout(400)
        pg.evaluate("TF.finish(true)")
        pg.wait_for_timeout(500)
        m = pg.evaluate("""() => {
          const card = document.querySelector('#scr-result .card');
          const r = card.getBoundingClientRect();
          const out = {card:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],
            scrollH: card.scrollHeight, clientH: card.clientHeight, over: card.scrollHeight - card.clientHeight,
            iw: innerWidth, ih: innerHeight, kids: []};
          card.querySelectorAll(':scope > *').forEach(el=>{const q=el.getBoundingClientRect();
            if(getComputedStyle(el).display!=='none') out.kids.push([el.id||el.className,Math.round(q.y),Math.round(q.height), Math.round(q.bottom)]);});
          return out;
        }""")
        print(W, H, json.dumps(m, ensure_ascii=False), flush=True)
        b.close()
