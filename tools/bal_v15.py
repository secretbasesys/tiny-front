#!/usr/bin/env python3
"""v1.5.0 balance probe: campaign 1-12 x upgrade tiers + free-play difficulties.

usage: python3 tools/bal_v15.py [N_EARLY] [N_LATE]
writes balance_v15.json
"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright

NE = int(sys.argv[1]) if len(sys.argv) > 1 else 3
NL = int(sys.argv[2]) if len(sys.argv) > 2 else 6
UPS = {
    "none": {},
    "mid": {"grow": 3, "march": 2, "start": 2, "def": 2, "bomb": 2},
}
OUT = os.path.join(pw.ROOT, "balance_v15.json")

with sync_playwright() as p:
    b, pg = pw.launch(p, 390, 844, 1)
    pw.open_game(pg)
    pg.wait_for_timeout(400)
    pg.evaluate(bot.BOT + bot.RUN + "; 0")
    out = {"when": "2026-12-13", "build": "v1.5.0", "campaign": {}, "free": {}}
    for label, up in UPS.items():
        rows = []
        for sid in range(1, 13):
            n = NE if sid <= 8 else NL
            runs = [pg.evaluate("([id,up]) => __run(id,up)", [sid, up]) for _ in range(n)]
            wins = sum(1 for r in runs if r["win"])
            avg = sum(r["t"] for r in runs) / len(runs)
            rows.append({"id": sid, "wins": wins, "n": n, "avg_t": round(avg, 1),
                         "stars": [r["stars"] for r in runs], "times": [round(r["t"], 1) for r in runs]})
            print(label, sid, f"{wins}/{n}", f"avg {avg:.1f}s", [round(r['t']) for r in runs], flush=True)
        out["campaign"][label] = rows
    for diff in ("easy", "normal", "hard"):
        runs = [pg.evaluate("([s,t,d]) => __runFree(s,t,d)", [4242 + k, False, diff]) for k in range(3)]
        runs += [pg.evaluate("([s,t,d]) => __runFree(s,t,d)", [777 + k, True, diff]) for k in range(3)]
        wins = sum(1 for r in runs if r["win"])
        out["free"][diff] = {"wins": wins, "n": len(runs),
                             "times": [round(r["t"], 1) for r in runs]}
        print("free", diff, f"{wins}/{len(runs)}", [round(r["t"]) for r in runs], flush=True)
    json.dump(out, open(OUT, "w"), ensure_ascii=False, indent=1)
    print("wrote", OUT)
    b.close()
