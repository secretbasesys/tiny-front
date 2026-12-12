#!/usr/bin/env python3
"""Focused balance probe for the v1.3.0 late stages."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright

STAGES = [int(x) for x in (sys.argv[1].split(",") if len(sys.argv) > 1 else "6,9,10,11,12".split(","))]
N = int(sys.argv[2]) if len(sys.argv) > 2 else 5
UPS = {
    "none": {},
    "mid": {"grow": 3, "march": 2, "start": 2, "def": 2, "bomb": 2},
    "max": {"grow": 5, "march": 5, "start": 5, "def": 5, "bomb": 5},
}
with sync_playwright() as p:
    b, pg = pw.launch(p, 390, 844, 1)
    pw.open_game(pg)
    pg.wait_for_timeout(500)
    pg.evaluate(bot.BOT + bot.RUN + "; 0")
    out = {}
    for label, up in UPS.items():
        for sid in STAGES:
            runs = [pg.evaluate("([id,up]) => __run(id,up)", [sid, up]) for _ in range(N)]
            wins = sum(1 for r in runs if r["win"])
            avg = sum(r["t"] for r in runs) / len(runs)
            print(label, sid, f"{wins}/{N}", f"avg {avg:.0f}s", [r["stars"] for r in runs], flush=True)
            out[f"{label}:{sid}"] = {"wins": wins, "n": N, "avg_t": round(avg, 1), "stars": [r["stars"] for r in runs]}
    json.dump(out, open(os.path.join(pw.ROOT, "balance_v13_probe.json"), "w"), ensure_ascii=False, indent=1)
    b.close()
