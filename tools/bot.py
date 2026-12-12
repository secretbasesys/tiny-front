#!/usr/bin/env python3
"""AI bot simulation across the 12 campaign stages (logic level, no rendering)."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw
from playwright.sync_api import sync_playwright

BOT = r"""
window.__bot = function () {
  const D = TFDATA, G = TF.raw();
  if (!G || !G.running) return;
  const own = G.nodes.filter(n => n.owner === 1);
  const targets = G.nodes.filter(n => n.owner !== 1);
  if (!own.length) return;
  const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 0.8);
  const enemyDist = n => G.nodes.reduce((d, e) => (e.owner !== 1 && e.owner !== 0) ? Math.min(d, dist(e, n)) : d, 9);

  // 1) defend a node that is about to fall
  for (const g of G.groups) {
    if (g.owner === 1 || !g.target || g.target.owner !== 1) continue;
    const t = g.target;
    if (g.n <= t.units * 1.15) continue;
    let donor = null, dd = 9;
    for (const o of own) {
      if (o === t || o.units < 12) continue;
      const d = dist(o, t);
      if (d < dd) { dd = d; donor = o; }
    }
    if (donor) TF.dispatch([donor], t, 0.5, false);
  }

  // 2) build
  const byUnits = own.slice().sort((a, b) => b.units - a.units);
  for (const n of byUnits) {
    if (n.level < 3 && n.units >= D.UPCOST[n.level] + 16) { TF.upgrade(n); break; }
  }
  const back = own.slice().sort((a, b) => a.x - b.x)[0];
  if (back && own.length >= 2 && back.type === 0 && back.units >= D.TYPECOST + 38) {
    const threat = G.groups.some(g => g.owner !== 1 && g.target === back);
    if (!threat) TF.setType(back, 1);
  }

  // 3) mass push: combined force must break the defence
  const availOf = new Map();
  for (const n of own) {
    const frontier = enemyDist(n) < 0.3;
    const reserve = own.length === 1 ? Math.ceil(n.units * 0.55)
      : frontier ? Math.ceil(n.units * 0.4) : Math.max(10, Math.ceil(n.units * 0.3));
    availOf.set(n, Math.max(0, n.units - reserve));
  }
  const total = [...availOf.values()].reduce((a, b) => a + b, 0);
  if (total >= 10) {
    const cx = own.reduce((a, n) => a + n.x, 0) / own.length;
    const cy = own.reduce((a, n) => a + n.y, 0) / own.length;
    let best = null, bs = -1e9;
    for (const t of targets) {
      if (total <= t.units * 1.05 + 2) continue;
      const d = Math.hypot(t.x - cx, (t.y - cy) * 0.8);
      const s = 25 - d * 24 - t.units * 0.6 + (t.owner === 0 ? 12 : 0)
        + (t.type === 1 ? 10 : 0) + (t.type === 3 ? 8 : 0) + (t.type >= 4 ? 12 : 0) + (t.ruin ? 8 : 0);
      if (s > bs) { bs = s; best = t; }
    }
    if (best) {
      const need = Math.ceil(best.units * 1.12) + 3;
      const donors = own.slice().sort((a, b) => availOf.get(b) - availOf.get(a));
      let launched = 0;
      for (const src of donors) {
        if (launched >= need) break;
        const avail = availOf.get(src);
        if (avail < 5) continue;
        const send = Math.min(avail, need - launched);
        const ratio = send / src.units;
        if (ratio < 0.2) continue;
        const got = TF.dispatch([src], best, ratio, false);
        launched += got;
      }
    }
  }

  // 4) skills
  if (G.skills.horn.cd <= 0 && G.groups.filter(g => g.owner === 1).length >= 2 && Math.random() < 0.08) TF.useHorn();
  if (G.skills.bomb.cd <= 0) {
    const foes = G.groups.filter(g => g.owner !== 1 && g.n >= 10);
    if (foes.length && Math.random() < 0.3) { G.armed = true; TF.fireBomb(foes[0].x, foes[0].y); }
  }
};
"""

RUN = r"""
window.__run = function (id, up, limit) {
  TFUI.S.up = up || { grow: 0, march: 0, start: 0, def: 0, bomb: 0 };
  TFUI.startCampaign(id);
  const G = TF.raw();
  let acc = 0, step = 0.05;
  while (!G.over && G.t < (limit || 300)) {
    TF.update(step); acc += step;
    if (acc >= 0.5) { acc = 0; window.__bot(); }
  }
  return {
    id: id, win: !!(G.over && G.over.win), t: Math.round(G.t * 10) / 10,
    stars: G.over ? G.over.stars : 0, captured: G.captured, lost: G.lost,
    myNodes: G.nodes.filter(n => n.owner === 1).length, kills: G.kills,
    enemies: G.nodes.filter(n => n.owner !== 0 && n.owner !== 1).map(n => n.owner + ':' + Math.round(n.units))
  };
};
window.__runFree = function (seed, three, diff, limit) {
  TFUI.S.up = { grow: 0, march: 0, start: 0, def: 0, bomb: 0 };
  TFUI.startFree(TFDATA.skirmishMap(seed, three, diff), 'skirmish');
  const G = TF.raw();
  let acc = 0;
  while (!G.over && G.t < (limit || 300)) {
    TF.update(0.05); acc += 0.05;
    if (acc >= 0.5) { acc = 0; window.__bot(); }
  }
  return { win: !!(G.over && G.over.win), t: Math.round(G.t), stars: G.over ? G.over.stars : 0 };
};
"""


def main():
    import os
    url = os.environ.get("TF_URL") or pw.URL
    outname = os.environ.get("TF_OUT") or "balance_report.json"
    with sync_playwright() as p:
        b, pg = pw.launch(p, 390, 844, 1)
        pw.open_game(pg, url)
        pg.wait_for_timeout(500)
        pg.evaluate(BOT + RUN + "; 0")
        ups = {"none": {}, "mid": {"grow": 3, "march": 2, "start": 2, "def": 2, "bomb": 2}}
        report = {}
        N = 3
        for label, up in ups.items():
            rows = []
            for sid in range(1, 13):
                runs = []
                for k in range(N):
                    runs.append(pg.evaluate("([id,up]) => __run(id,up)", [sid, up]))
                wins = sum(1 for r in runs if r["win"])
                avg = sum(r["t"] for r in runs) / len(runs)
                rows.append({"id": sid, "wins": wins, "n": N, "avg_t": round(avg, 1),
                             "stars": [r["stars"] for r in runs], "runs": runs})
                print(label, sid, f"{wins}/{N}", f"avg {avg:.1f}s", [r["stars"] for r in runs], flush=True)
            report[label] = rows
        free = []
        for diff in ["easy", "normal", "hard"]:
            for three in [False, True]:
                for seed in [11, 22, 33]:
                    r = pg.evaluate("([s,t,d]) => __runFree(s,t,d)", [seed, three, diff])
                    r.update({"diff": diff, "three": three, "seed": seed})
                    free.append(r)
                    print("free", diff, "3way" if three else "1v1", seed, r["win"], r["t"], flush=True)
        json.dump({"campaign": report, "free": free}, open(os.path.join(pw.ROOT, outname), "w"), ensure_ascii=False, indent=1)
        b.close()


if __name__ == "__main__":
    main()
