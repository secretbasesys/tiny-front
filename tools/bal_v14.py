#!/usr/bin/env python3
"""v1.4.0 balance probe: more samples per stage (seed spread) for the late gates.

usage: python3 tools/bal_v14.py STAGES N [UPS]
  STAGES  comma list, e.g. 9,11,12
  N       runs per stage per upgrade tier
  UPS     comma list of none,mid,max (default none,mid)
Writes tools/../balance_v14_<stages>.json
"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright

STAGES = [int(x) for x in (sys.argv[1].split(",") if len(sys.argv) > 1 else "9,11,12".split(","))]
N = int(sys.argv[2]) if len(sys.argv) > 2 else 6
TIERS = (sys.argv[3].split(",") if len(sys.argv) > 3 else ["none", "mid"])
UPS = {
    "none": {},
    "mid": {"grow": 3, "march": 2, "start": 2, "def": 2, "bomb": 2},
    "max": {"grow": 5, "march": 5, "start": 5, "def": 5, "bomb": 5},
    "high": {"grow": 5, "march": 4, "start": 4, "def": 3, "bomb": 3},
}
OUT = os.path.join(pw.ROOT, "balance_v14_%s.json" % "-".join(str(s) for s in STAGES))
with sync_playwright() as p:
    b, pg = pw.launch(p, 390, 844, 1)
    pw.open_game(pg)
    pg.wait_for_timeout(500)
    pg.evaluate(bot.BOT + bot.RUN + "; 0")
    out = {}
    for label in TIERS:
        up = UPS[label]
        for sid in STAGES:
            runs = [pg.evaluate("([id,up]) => __run(id,up)", [sid, up]) for _ in range(N)]
            wins = sum(1 for r in runs if r["win"])
            avg = sum(r["t"] for r in runs) / len(runs)
            print(label, sid, f"{wins}/{N}", f"avg {avg:.0f}s", [r["stars"] for r in runs],
                  [round(r["t"]) for r in runs], flush=True)
            out[f"{label}:{sid}"] = {"wins": wins, "n": N, "avg_t": round(avg, 1),
                                     "stars": [r["stars"] for r in runs],
                                     "times": [round(r["t"], 1) for r in runs]}
    json.dump(out, open(OUT, "w"), ensure_ascii=False, indent=1)
    print("wrote", OUT)
    b.close()
