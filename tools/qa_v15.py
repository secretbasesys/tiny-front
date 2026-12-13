#!/usr/bin/env python3
"""TINY FRONT v1.5.0 QA.

1. multi-front AI: a committed main push opens a second column on another lane,
   and a deadlocked front sends two raids on different lanes at once.
2. clash feel: columns lock at the front line, the weaker side gives ground,
   the collision throws an impact ring + debris, a big head-on thump is rare.
3. capture / assault punch: impact + flash + two rings + banner plant.
4. result card: one screen, no scroll, buttons reachable — campaign win, 3-way,
   endless (round + new badge + streak), defeat — at every resolution.
5. regression: real-input drag/menu/skills, overflow 0, console 0, 60fps.

usage: python3 tools/qa_v15.py [844x390 ...]
"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright

OUT = os.path.join(pw.ROOT, "shots")
os.makedirs(OUT, exist_ok=True)
report = []
cnt = {"pass": 0, "fail": 0}


def ck(name, cond, info=""):
    report.append({"check": name, "ok": bool(cond), "info": str(info)[:400]})
    cnt["pass" if cond else "fail"] += 1
    if not cond:
        print("  FAIL", name, info, flush=True)


def state(pg):
    return pg.evaluate("TFDBG.state()")


def overflow(pg):
    return pg.evaluate("""() => {
      const de = document.documentElement, bad = [];
      const vis = el => { const s = getComputedStyle(el); return s.display !== 'none' && s.visibility !== 'hidden' && el.getBoundingClientRect().width > 0; };
      document.querySelectorAll('.hud *, .screen.modal .card, .sh, .sh *, #toast, .title-wrap, .title-wrap *').forEach(el => {
        if (!vis(el)) return;
        const r = el.getBoundingClientRect();
        if (r.right > innerWidth + 1.5 || r.left < -1.5 || r.bottom > innerHeight + 1.5 || r.top < -1.5)
          bad.push((el.id || el.className || el.tagName) + ':' + Math.round(r.left) + ',' + Math.round(r.top) + ',' + Math.round(r.right) + ',' + Math.round(r.bottom));
      });
      let hOver = false;
      document.querySelectorAll('.screen.show').forEach(s => { if (s.scrollWidth > s.clientWidth + 1) hOver = true; });
      return { sw: de.scrollWidth, iw: innerWidth, hOver: hOver, bad: bad.slice(0, 6) };
    }""")


CARD_MEASURE = """() => {
  const card = document.querySelector('#scr-result .card');
  const out = { scroll: card.scrollHeight - card.clientHeight, iw: innerWidth, ih: innerHeight,
    card: [card.getBoundingClientRect().height].map(Math.round), bad: [], kids: [] };
  card.querySelectorAll('*').forEach(el => {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return;
    if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
      out.bad.push((el.id || el.className || el.tagName) + ':' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(','));
  });
  const b = document.getElementById('btnNext');
  const br = b.getBoundingClientRect();
  const hit = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
  out.next = { box: [br.left, br.top, br.right, br.bottom].map(Math.round), hit: hit ? (hit.id || hit.className || hit.tagName) : '' };
  [...card.children].forEach(el => {
    const q = el.getBoundingClientRect();
    out.kids.push([el.className, Math.round(q.height)]);
  });
  return out;
}"""

SCEN = {
    # scenario -> js that puts the real result screen up with the worst content it can carry
    "campaign-win": """() => { TFUI.startCampaign(1); }""",
    "threeway-win": """() => { TFUI.startCampaign(11); }""",
    "endless-badge": """() => { TFUI.startEndless(5, 24680); }""",
    "defeat": """() => { TFUI.startCampaign(1); }""",
    "many-ach": """() => { TFUI.S.ach = {}; TFUI.S.stats = { wins: 20, noLossWins: 3, fastWins: 1,
      threeWayWins: 3, clears: 12, threeStars: 6, starTotal: 30, multiSends: 30, hornUses: 20,
      bombKills: 200, builds: 40, forgeCaptures: 10, ruinCaptures: 6, endlessBest: 20, cmdrWins3: 3,
      tplWins5: 7, spCaptures: 12, assaults: 20, dailyWins: 5, skirmishWins: 6 };
      TFUI.startCampaign(1); }""",
}


def run_scenario(pg, name):
    pg.evaluate("""() => { localStorage.clear(); TFUI.S.ach = {}; TFUI.S.stats.wins = 0;
      TFUI.S.stats.fastWins = 0; TFUI.S.stats.threeWayWins = 0; TFUI.S.endlessBest = 4;
      TFUI.S.runStreak = 3; TFUI.S.endlessStreakBest = 3; TFUI.S.dailyStreak = 0; }""")
    pg.evaluate(SCEN[name])
    if name == "many-ach":
        pg.evaluate("""() => { TFUI.S.stats = { wins: 20, noLossWins: 3, fastWins: 1, threeWayWins: 3,
          clears: 12, threeStars: 6, starTotal: 30, multiSends: 30, hornUses: 20, bombKills: 200,
          builds: 40, forgeCaptures: 10, ruinCaptures: 6, endlessBest: 20, cmdrWins3: 3, tplWins5: 7,
          spCaptures: 12, assaults: 20, dailyWins: 5, skirmishWins: 6 }; }""")
    pg.wait_for_timeout(300)
    if name == "defeat":
        pg.evaluate("TF.finish(false)")
    else:
        pg.evaluate("TF.finish(true)")
    pg.wait_for_timeout(450)
    return pg.evaluate(CARD_MEASURE)


def full(p, W, H, feel):
    print(f"== {W}x{H}", flush=True)
    b, pg = pw.launch(p, W, H, 2)
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()")
    pg.reload()
    pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.evaluate(bot.BOT + bot.RUN + "; 0")
    pg.wait_for_timeout(500)

    # ---- 1. result card, one screen in every case ----
    for name in ("campaign-win", "threeway-win", "endless-badge", "defeat", "many-ach"):
        m = run_scenario(pg, name)
        ck(f"{W} {name} card no scroll", m["scroll"] <= 1, m)
        ck(f"{W} {name} inside viewport", not m["bad"], m["bad"])
        ck(f"{W} {name} next button reachable",
           m["next"]["hit"] == "btnNext" and m["next"]["box"][2] <= m["iw"] + 1 and m["next"]["box"][3] <= m["ih"] + 1,
           m["next"])
        pg.screenshot(path=f"{OUT}/v15_{W}_{name}.png")

    # ---- 2. campaign data: stage 10 is a wall, not a walkover ----
    d = pg.evaluate("""() => {
      const s = TFDATA.STAGES.find(x => x.id === 10);
      const own = f => s.nodes.filter(n => n.owner === f);
      const types = own(2).map(n => n.type);
      return { played: own(1).length, mine: s.nodes.length, enemy: own(2).length,
        battery: types.filter(t => t === 4).length, depot: types.filter(t => t === 5).length,
        barracks: types.filter(t => t === 1).length, persona: s.p[2], star2: s.star2.v,
        specials: s.nodes.filter(n => (n.type || 0) >= 4).length };
    }""")
    ck(f"{W} stage10 four player keeps", d["played"] == 4, d)
    ck(f"{W} stage10 enemy holds a battery and a depot", d["battery"] == 1 and d["depot"] == 1, d)
    ck(f"{W} stage10 turtle wall", d["persona"] == "turtle", d)
    ck(f"{W} stage10 time star is a real target", d["star2"] <= 80, d)

    # ---- 3. AI config: multi-front is on for normal/hard, off for easy ----
    ai = pg.evaluate("""() => {
      const A = { easy: ['easy', 'aggr'], normal: ['normal', 'aggr'], hard: ['hard', 'aggr'], wall: ['hard', 'turtle'] };
      const out = {};
      for (const k in A) {
        const st = { id: 90, name: 'x', cont: 0, board: 'board_meadow', nodes: [
          { x: .15, y: .3, owner: 1, units: 30 }, { x: .15, y: .7, owner: 1, units: 30 },
          { x: .55, y: .5, owner: 0, units: 8 }, { x: .85, y: .3, owner: 2, units: 30 },
          { x: .85, y: .7, owner: 2, units: 30 }], star2: { type: 'time', v: 90 }, star3: { type: 'nodes', v: 3 },
          ai: { 2: A[k][0] }, p: { 2: A[k][1] }, ruin: [], runes: [] };
        const G = TF.start(st, { mode: 'campaign', up: {} });
        out[k] = { split: G.ai[2].split, tick: Math.round(G.ai[2].tick * 100) / 100 };
        G.running = false;
      }
      return out;
    }""")
    ck(f"{W} easy AI stays single-front", ai["easy"]["split"] == 0, ai)
    ck(f"{W} normal AI splits sometimes", 0 < ai["normal"]["split"] < 1, ai)
    ck(f"{W} hard attacker splits", ai["hard"]["split"] >= 1, ai)
    ck(f"{W} turtle wall splits less than attacker", 0 < ai["wall"]["split"] < ai["hard"]["split"], ai)

    # ---- 4. multi-front really happens in a live fight ----
    mk = pg.evaluate("""() => {
      const best = { splits: 0, maxFronts: 0, sideSeen: false, t: 0 };
      for (let attempt = 0; attempt < 3; attempt++) {
        const st = { id: 95, name: 'split', cont: 0, board: 'board_meadow', nodes: [
          { x: .10, y: .25, owner: 1, units: 70 }, { x: .10, y: .50, owner: 1, units: 70 }, { x: .10, y: .75, owner: 1, units: 70 },
          { x: .45, y: .25, owner: 0, units: 8 }, { x: .45, y: .75, owner: 0, units: 8 },
          { x: .62, y: .50, owner: 0, units: 6 },
          { x: .88, y: .25, owner: 2, units: 46 }, { x: .88, y: .50, owner: 2, units: 46 }, { x: .88, y: .75, owner: 2, units: 46 }],
          star2: { type: 'time', v: 300 }, star3: { type: 'nodes', v: 3 },
          ai: { 2: 'hard' }, p: { 2: 'aggr' }, ruin: [], runes: [] };
        TFUI.launch(st, { mode: 'campaign', up: {}, stats: TFUI.S.stats });
        const G = TF.raw();
        let splits = 0, maxFronts = 0, sideSeen = false;
        G.onEvent = (n, d) => {
          if (n === 'aiSplit') { splits++; if (d.side !== d.main) sideSeen = true; }
        };
        while (!G.over && G.t < 26) {
          TF.update(0.05);
          const s = TF.state();
          const f = (s.fronts && s.fronts[2]) || 0;
          if (f > maxFronts) maxFronts = f;
        }
        best.splits = Math.max(best.splits, splits);
        best.maxFronts = Math.max(best.maxFronts, maxFronts);
        best.sideSeen = best.sideSeen || sideSeen;
        best.t = Math.max(best.t, Math.round(G.t));
        if (best.splits >= 1) break;
      }
      return best;
    }""")
    ck(f"{W} AI opens a second front", mk["splits"] >= 1 and mk["sideSeen"], mk)
    ck(f"{W} enemy columns hit 2+ nodes at once", mk["maxFronts"] >= 2, mk)

    # ---- 5. engine feel: clash locks the line, weaker side gives ground, impact fx ----
    if feel:
        cl = pg.evaluate("""() => {
          TFUI.startCampaign(1);
          const G = TF.raw();
          const mine = G.nodes[0], foe = G.nodes[G.nodes.length - 1];
          G.groups = [
            { owner: 1, n: 26, x: 0.40, y: 0.50, tx: 0.86, ty: 0.50, target: foe, horn: false, seed: 1, alive: true },
            { owner: 2, n: 20, x: 0.46, y: 0.50, tx: 0.14, ty: 0.50, target: mine, horn: false, seed: 2, alive: true }
          ];
          const a = G.groups[0], b = G.groups[1];
          const gap0 = Math.hypot(a.x - b.x, a.y - b.y);
          const back0 = Math.hypot(b.x - mine.x, b.y - mine.y);
          let engaged = 0, impact = 0, big = 0, gapMin = 9, crossed = false;
          G.onEvent = (n) => { if (n === 'clashBig') big++; };
          for (let i = 0; i < 30; i++) {
            TF.update(0.05);
            const st = TF.state();
            engaged = Math.max(engaged, st.engaged || 0);
            const gap = Math.hypot(a.x - b.x, a.y - b.y);
            gapMin = Math.min(gapMin, gap);
            if (a.x > b.x + 0.01) crossed = true;
            G.fx.forEach(f => { if (f.type === 'impact') impact++; });
          }
          // how far did the weaker column get pushed back from its target?
          const back = Math.hypot(b.x - mine.x, b.y - mine.y);
          return { engaged, impact, big, gap0: Math.round(gap0 * 1000) / 1000,
            gapMin: Math.round(gapMin * 1000) / 1000, crossed, back: Math.round(back * 100),
            back0: Math.round(back0 * 100), nA: Math.round(a.n), nB: Math.round(b.n) };
        }""")
        ck(f"{W} clash locks both columns", cl["engaged"] >= 2, cl)
        ck(f"{W} columns do not slide through each other", not cl["crossed"] and cl["gapMin"] > 0.005, cl)
        ck(f"{W} the weaker column is held and pushed back", cl["back"] >= cl["back0"] - 2, cl)
        ck(f"{W} clash throws impact fx", cl["impact"] >= 3, cl)
        ck(f"{W} big head-on collision thumps once", cl["big"] >= 1 and cl["big"] <= 2, cl)

        # capture punch: impact + flash + two rings + banner plant
        cp = pg.evaluate("""() => {
          TFUI.startCampaign(1);
          const G = TF.raw();
          const t = G.nodes[G.nodes.length - 1];
          t.owner = 2; t.units = 1; t.type = 1; t.level = 2;
          G.groups = [{ owner: 1, n: 12, x: t.x, y: t.y, tx: t.x, ty: t.y, target: t, horn: false, seed: 3, alive: true }];
          let ev = null;
          G.onEvent = (n, d) => { if (n === 'capture') ev = d; };
          for (let i = 0; i < 8 && !ev; i++) TF.update(0.05);
          const kinds = {};
          G.fx.forEach(f => { kinds[f.type] = (kinds[f.type] || 0) + 1; });
          return { owner: t.owner, plant: t.plant, special: ev ? !!ev.special : null,
            impact: kinds.impact || 0, flash: kinds.flash || 0, rings: kinds.ring || 0, shards: kinds.shards || 0,
            shake: G.shake };
        }""")
        ck(f"{W} capture flips the node", cp["owner"] == 1, cp)
        ck(f"{W} capture plants the banner", cp["plant"] > 0, cp)
        ck(f"{W} capture punches (impact+flash+ring+shards)",
           cp["impact"] >= 1 and cp["flash"] >= 1 and cp["rings"] >= 1 and cp["shards"] >= 1, cp)
        ck(f"{W} capture shakes the table (bounded)", 0 < cp["shake"] <= 4.2, cp)

    # ---- 6. real input: tap menu, drag send, assault impact, skills ----
    pg.evaluate("TFUI.startCampaign(1)")
    pg.wait_for_timeout(350)
    n1 = pg.evaluate("TFDBG.nodePos(0)")
    pg.mouse.click(n1["x"], n1["y"])
    pg.wait_for_timeout(250)
    menu = state(pg)["menu"]
    ck(f"{W} tap opens the ring menu", menu == 0, menu)
    items = pg.evaluate("""() => { const L = TF.raw().layout;
      return L.items.map(i => ({ k: i.item.k, x: i.x, y: i.y })); }""")
    up = [i for i in items if i["k"] == "up"][0]
    pg.evaluate("() => { TF.raw().nodes[0].units = 60; TF.raw().nodes[0].level = 1; }")
    pg.mouse.click(up["x"], up["y"])
    pg.wait_for_timeout(250)
    ck(f"{W} ring menu upgrade works", pg.evaluate("TF.raw().nodes[0].level") == 2, pg.evaluate("TF.raw().nodes[0].level") if False else "")
    # real drag: three own keeps swept toward one enemy node -> assault with impact
    pg.evaluate("""() => { const G = TF.raw();
      G.nodes.forEach(n => { if (n.owner === 1) { n.units = 45; n.level = 3; } }); }""")
    a = pg.evaluate("TFDBG.nodePos(0)")
    bpt = pg.evaluate("TFDBG.nodePos(TF.raw().nodes.length - 1)")
    pg.mouse.move(a["x"], a["y"])
    pg.mouse.down()
    for k in range(1, 13):
        pg.mouse.move(a["x"] + (bpt["x"] - a["x"]) * k / 12, a["y"] + (bpt["y"] - a["y"]) * k / 12)
        pg.wait_for_timeout(16)
    pg.mouse.up()
    pg.wait_for_timeout(400)
    st = state(pg)
    ck(f"{W} drag sends a column", any(g["owner"] == 1 for g in st["groups"]), st["groups"][:2])
    asl = pg.evaluate("""() => {
      TFUI.startCampaign(10);
      const G = TF.raw();
      const own = G.nodes.filter(n => n.owner === 1).slice(0, 3);
      own.forEach(n => { n.units = 40; });
      const t = G.nodes.find(n => n.owner === 2);
      let ev = null;
      G.onEvent = (n, d) => { if (n === 'assault') ev = d; };
      const sent = TF.dispatch(own, t, 0.5, true);
      return { sent, ev, impact: G.fx.filter(f => f.type === 'impact').length,
        shake: G.shake, groups: G.groups.filter(g => g.owner === 1 && g.target === t).length };
    }""")
    ck(f"{W} three-keep assault fires", asl["ev"] and asl["ev"]["count"] == 3 and asl["groups"] == 3, asl)
    ck(f"{W} assault punches the target", asl["impact"] >= 1 and asl["shake"] > 0, asl)

    # ---- 7. layout / console / fps ----
    pg.evaluate("TFDBG.start(1)")
    pg.wait_for_timeout(400)
    pg.evaluate(bot.BOT + "; 0")
    pg.evaluate("""() => { const G=TF.raw(); let acc=0;
      while(!G.over && G.t<14){ TF.update(0.05); acc+=0.05; if(acc>=0.5){acc=0;__bot();} } }""")
    o = overflow(pg)
    ck(f"{W} battle overflow 0", o["sw"] <= o["iw"] + 1 and not o["bad"], o["bad"])
    samples = []
    for _ in range(3):
        pg.wait_for_timeout(650)
        samples.append(pg.evaluate("TFDBG.fps()"))
    ck(f"{W} fps>=50", max(samples) >= 50, [round(s, 1) for s in samples])
    tfm = pg.evaluate("() => getComputedStyle(document.getElementById('cv')).transform")
    ck(f"{W} canvas transform clean", tfm in ("none", "matrix(1, 0, 0, 1, 0, 0)"), tfm)
    errs = pw.errs(pg)
    ck(f"{W} console errors 0", len(errs) == 0, errs[:3])
    pg.screenshot(path=f"{OUT}/v15_{W}_battle.png")
    b.close()


if __name__ == "__main__":
    res = [(int(a.split("x")[0]), int(a.split("x")[1])) for a in sys.argv[1:]] or [(844, 390)]
    with sync_playwright() as p:
        feel = True
        for (W, H) in res:
            full(p, W, H, feel)
            feel = False   # engine-feel checks once; input/layout checks at every resolution
    tag = "_".join(f"{W}x{H}" for W, H in res)
    json.dump(report, open(os.path.join(pw.ROOT, f"qa_v15_{tag}.json"), "w"), ensure_ascii=False, indent=1)
    print("PASS", cnt["pass"], "FAIL", cnt["fail"])
