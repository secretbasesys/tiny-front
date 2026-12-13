#!/usr/bin/env python3
"""Stage 10 candidate sweep (python-defined stages, no rebuild)."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright

N = int(sys.argv[1]) if len(sys.argv) > 1 else 6


def nd(x, y, o, u, lv=1, ty=0, **kw):
    d = {"x": x, "y": y, "owner": o, "units": u, "level": lv, "type": ty}
    d.update(kw)
    return d


def stage(name, nodes, persona, ai="hard", s2=170, s3=5, ruin=None, runes=None):
    return {"id": 10, "name": name, "cont": 2, "board": "board_volcano", "nodes": nodes,
            "star2": {"type": "time", "v": s2}, "star3": {"type": "nodes", "v": s3},
            "ai": {"2": ai}, "p": {"2": persona}, "ruin": ruin or [], "runes": runes or []}


CAND = [
    stage("t14b14", [nd(.12, .46, 1, 40), nd(.20, .20, 1, 18), nd(.20, .74, 1, 18), nd(.30, .50, 1, 14),
                nd(.42, .30, 0, 16, 1, 1), nd(.42, .70, 0, 14, 1, 3), nd(.52, .50, 0, 22, 2, 2),
                nd(.64, .32, 2, 14, 1, 4), nd(.64, .70, 2, 16, 1, 1), nd(.80, .50, 2, 22, 1, 5), nd(.92, .50, 2, 38, 3)], "turtle"),
    stage("t16b16", [nd(.12, .46, 1, 40), nd(.20, .20, 1, 18), nd(.20, .74, 1, 18), nd(.30, .50, 1, 16),
                nd(.42, .30, 0, 16, 1, 1), nd(.42, .70, 0, 14, 1, 3), nd(.52, .50, 0, 22, 2, 2),
                nd(.64, .32, 2, 16, 1, 4), nd(.64, .70, 2, 16, 1, 1), nd(.80, .50, 2, 22, 1, 5), nd(.92, .50, 2, 38, 3)], "turtle"),
    stage("t16b14", [nd(.12, .46, 1, 40), nd(.20, .20, 1, 18), nd(.20, .74, 1, 18), nd(.30, .50, 1, 16),
                nd(.42, .30, 0, 16, 1, 1), nd(.42, .70, 0, 14, 1, 3), nd(.52, .50, 0, 22, 2, 2),
                nd(.64, .32, 2, 14, 1, 4), nd(.64, .70, 2, 16, 1, 1), nd(.80, .50, 2, 22, 1, 5), nd(.92, .50, 2, 38, 3)], "turtle"),
    stage("t16b14k36", [nd(.12, .46, 1, 40), nd(.20, .20, 1, 18), nd(.20, .74, 1, 18), nd(.30, .50, 1, 16),
                nd(.42, .30, 0, 16, 1, 1), nd(.42, .70, 0, 14, 1, 3), nd(.52, .50, 0, 22, 2, 2),
                nd(.64, .32, 2, 14, 1, 4), nd(.64, .70, 2, 16, 1, 1), nd(.80, .50, 2, 22, 1, 5), nd(.92, .50, 2, 36, 3)], "turtle"),
]

UPS = {"none": {}, "mid": {"grow": 3, "march": 2, "start": 2, "def": 2, "bomb": 2}}
RUNSTAGE = r"""
window.__runStage = function (stage, up, limit) {
  TFUI.S.up = up || {};
  TFUI.launch(stage, { mode: 'campaign', up: TFUI.S.up, stats: TFUI.S.stats });
  const G = TF.raw();
  let acc = 0, seen = { split: 0, fronts: 0, sp: 0 };
  G.onEvent = (n, d) => {
    if (n === 'aiSplit') seen.split++;
    if (n === 'capture' && d.node && d.node.type >= 4) seen.sp++;
  };
  while (!G.over && G.t < (limit || 300)) {
    TF.update(0.05); acc += 0.05;
    if (acc >= 0.5) { acc = 0; window.__bot(); }
    const st = TF.state();
    if (st.fronts && st.fronts[2] > seen.fronts) seen.fronts = st.fronts[2];
  }
  return { win: !!(G.over && G.over.win), t: Math.round(G.t * 10) / 10,
    stars: G.over ? G.over.stars : 0, captured: G.captured, lost: G.lost,
    myNodes: G.nodes.filter(n => n.owner === 1).length,
    split: seen.split, fronts: seen.fronts, sp: seen.sp };
};
"""
with sync_playwright() as p:
    b, pg = pw.launch(p, 390, 844, 1)
    pw.open_game(pg)
    pg.wait_for_timeout(300)
    pg.evaluate(bot.BOT + RUNSTAGE + "; 0")
    for si, st in enumerate(CAND):
        for label, up in UPS.items():
            runs = [pg.evaluate("([s,up]) => __runStage(s,up)", [st, up]) for _ in range(N)]
            wins = sum(1 for r in runs if r["win"])
            avg = sum(r["t"] for r in runs) / len(runs)
            print(si, st["name"], label, f"{wins}/{N}", f"avg {avg:.0f}s",
                  "t", [r["t"] for r in runs], "cap", [r["captured"] for r in runs],
                  "split", [r["split"] for r in runs], "fronts", [r["fronts"] for r in runs],
                  flush=True)
    b.close()
