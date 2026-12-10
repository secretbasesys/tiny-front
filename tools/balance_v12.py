#!/usr/bin/env python3
"""v1.2 balance matrix, chunked: python3 balance_v12.py <ups> <stages> <n> [free]"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright

ups_label = sys.argv[1] if len(sys.argv) > 1 else 'none'
stages = [int(x) for x in (sys.argv[2] if len(sys.argv) > 2 else '1,2,3').split(',')]
N = int(sys.argv[3]) if len(sys.argv) > 3 else 3
do_free = len(sys.argv) > 4 and sys.argv[4] == 'free'
UPS = {"none": {}, "mid": {"grow": 3, "march": 2, "start": 2, "def": 2, "bomb": 2},
       "max": {"grow": 5, "march": 5, "start": 5, "def": 5, "bomb": 5}}
PATH = os.path.join(pw.ROOT, "balance_v12.json")
data = {}
if os.path.exists(PATH):
    data = json.load(open(PATH))
data.setdefault("campaign", {}).setdefault(ups_label, {})
with sync_playwright() as p:
    b, pg = pw.launch(p, 390, 844, 1)
    pw.open_game(pg)
    pg.wait_for_timeout(400)
    pg.evaluate(bot.BOT + bot.RUN + "; 0")
    pg.evaluate("c => TFUI.S.cmdr = c", 'leo')
    for sid in stages:
        runs = [pg.evaluate("([id,up]) => __run(id,up)", [sid, UPS[ups_label]]) for _ in range(N)]
        row = {"id": sid, "wins": sum(1 for r in runs if r["win"]), "n": N,
               "avg_t": round(sum(r["t"] for r in runs) / N, 1),
               "times": [round(r["t"]) for r in runs], "stars": [r["stars"] for r in runs]}
        data["campaign"][ups_label][str(sid)] = row
        print(ups_label, sid, f"{row['wins']}/{N}", row["times"], flush=True)
        json.dump(data, open(PATH, "w"), ensure_ascii=False, indent=1)
    if do_free:
        free = []
        for diff in ["easy", "normal", "hard"]:
            for three in [False, True]:
                for seed in [11, 22, 33]:
                    r = pg.evaluate("([s,t,d]) => __runFree(s,t,d)", [seed, three, diff])
                    r.update({"diff": diff, "three": three, "seed": seed})
                    free.append(r)
                    print("free", diff, "3way" if three else "1v1", seed, r["win"], r["t"], flush=True)
        data["free"] = free
        json.dump(data, open(PATH, "w"), ensure_ascii=False, indent=1)
    b.close()
