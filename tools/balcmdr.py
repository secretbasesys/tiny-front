import sys, os, json
sys.path.insert(0, '/workspace/work/tiny-front/tools')
import pw, bot
from playwright.sync_api import sync_playwright
stages = [int(x) for x in (sys.argv[1] or '4,11').split(',')]
N = int(sys.argv[2]) if len(sys.argv) > 2 else 3
ups = {"none": {}, "mid": {"grow": 3, "march": 2, "start": 2, "def": 2, "bomb": 2},
       "max": {"grow": 5, "march": 5, "start": 5, "def": 5, "bomb": 5}}
with sync_playwright() as p:
    b, pg = pw.launch(p, 390, 844, 1)
    pw.open_game(pg)
    pg.wait_for_timeout(400)
    pg.evaluate(bot.BOT + bot.RUN + "; 0")
    for cm in ['leo', 'maya', 'bram']:
        for lab in ['none', 'max']:
            row = []
            for sid in stages:
                runs = []
                for _ in range(N):
                    pg.evaluate("c => TFUI.S.cmdr = c", cm)
                    runs.append(pg.evaluate("([id,up]) => __run(id,up)", [sid, ups[lab]]))
                wins = sum(1 for r in runs if r['win'])
                row.append(f"{sid}:{wins}/{N}({sum(r['t'] for r in runs)/N:.0f}s)")
            print(cm, lab, ' '.join(row), flush=True)
    b.close()
