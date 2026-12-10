import sys, os, json
sys.path.insert(0, '/workspace/work/tiny-front/tools')
import pw, bot
from playwright.sync_api import sync_playwright

stages = [int(x) for x in (sys.argv[1] if len(sys.argv) > 1 else '1,2,3,4,5,6,7,8,9,10,11,12').split(',')]
N = int(sys.argv[2]) if len(sys.argv) > 2 else 3
LEVELS = sys.argv[3].split(';') if len(sys.argv) > 3 else ['none']
UPS = {"none": {}, "mid": {"grow": 3, "march": 2, "start": 2, "def": 2, "bomb": 2}}
with sync_playwright() as p:
    b, pg = pw.launch(p, 390, 844, 1)
    pw.open_game(pg)
    pg.wait_for_timeout(400)
    pg.evaluate(bot.BOT + bot.RUN + "; 0")
    for lab in LEVELS:
        up = UPS[lab]
        row = []
        for sid in stages:
            runs = [pg.evaluate("([id,up]) => __run(id,up)", [sid, up]) for _ in range(N)]
            wins = sum(1 for r in runs if r['win'])
            row.append(f"{sid}:{wins}/{N}({sum(r['t'] for r in runs)/N:.0f}s)")
            print(lab, sid, f"{wins}/{N}", [round(r['t']) for r in runs], flush=True)
        print(lab, ' '.join(row))
    b.close()
