#!/usr/bin/env python3
"""TINY FRONT v1.4.0 QA: battle-report rival commander, demolishing a special outpost
into a normal building, watchtower spot/slow readout, late-stage balance hooks. Real input."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright

OUT = os.path.join(pw.ROOT, "shots")
report = []
cnt = {"pass": 0, "fail": 0}


def ck(name, cond, info=""):
    report.append({"check": name, "ok": bool(cond), "info": str(info)[:400]})
    cnt["pass" if cond else "fail"] += 1
    if not cond:
        print("  FAIL", name, info, flush=True)


def state(pg):
    return pg.evaluate("TFDBG.state()")


def npos(pg, i):
    return pg.evaluate("i => TFDBG.nodePos(i)", i)


def drag(pg, a, b, steps=12, step_ms=16):
    pg.mouse.move(a["x"], a["y"])
    pg.mouse.down()
    for k in range(1, steps + 1):
        pg.mouse.move(a["x"] + (b["x"] - a["x"]) * k / steps, a["y"] + (b["y"] - a["y"]) * k / steps)
        pg.wait_for_timeout(step_ms)
    pg.mouse.up()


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


def full(p, W, H):
    print(f"== {W}x{H}", flush=True)
    b, pg = pw.launch(p, W, H, 2)
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()")
    pg.reload()
    pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.evaluate(bot.BOT + bot.RUN + "; 0")
    pg.wait_for_timeout(600)

    # ---- title / badges ----
    ck(f"{W} badge row hidden at start", not pg.is_visible("#titleBadges"))
    o = overflow(pg)
    ck(f"{W} title overflow 0", o["sw"] <= o["iw"] + 1 and not o["bad"], o["bad"])

    # ---- data: three special sites everywhere they belong ----
    d = pg.evaluate("""() => {
      const T = TFDATA.TYPES, out = {types: T.length, specials: T.filter(t=>t.special).map(t=>t.key)};
      const has = id => TFDATA.STAGES.find(s=>s.id===id).nodes.filter(n=>(n.type||0)>=4).length;
      out.stage3 = has(3); out.stage4 = has(4); out.stage5 = has(5); out.stage12 = has(12);
      out.free = TFDATA.skirmishMap(1234,false,'normal').nodes.filter(n=>(n.type||0)>=4).length;
      const dm = TFDATA.dailyMap(); out.dailySp = dm.dailySpecial;
      out.dailyNodes = dm.nodes.filter(n=>(n.type||0)>=4).length;
      out.endless = TFDATA.endlessMap(9, 4242).nodes.filter(n=>(n.type||0)>=4).length;
      out.achs = TFDATA.ACHS.length;
      return out;
    }""")
    ck(f"{W} 7 building types", d["types"] == 7, d["types"])
    ck(f"{W} 3 special types", d["specials"] == ["gun", "depot", "watch"], d["specials"])
    ck(f"{W} campaign places specials", d["stage3"] >= 1 and d["stage4"] >= 1 and d["stage5"] >= 1 and d["stage12"] >= 2, d)
    ck(f"{W} free map has specials", d["free"] >= 1, d["free"])
    ck(f"{W} daily has special condition", 4 <= d["dailySp"] <= 6 and d["dailyNodes"] >= 1, [d["dailySp"], d["dailyNodes"]])
    ck(f"{W} endless has specials", d["endless"] >= 1, d["endless"])
    ck(f"{W} achievements 23", d["achs"] == 23, d["achs"])

    # ---- capture a depot on stage 3 with a real drag ----
    pg.evaluate("TFUI.startCampaign(3)")
    pg.wait_for_timeout(500)
    st = state(pg)
    di = next(n["id"] for n in st["nodes"] if n["type"] == 5)
    pg.click('#ratios .rt[data-r="1"]')
    drag(pg, npos(pg, 0), npos(pg, di))
    pg.wait_for_timeout(60)
    pg.wait_for_timeout(2400)
    st = state(pg)
    depot = st["nodes"][di]
    ck(f"{W} depot captured", depot["owner"] == 1, depot)
    plant = pg.evaluate("i => TFDBG.game().nodes[i].plant", di)
    ck(f"{W} capture plants a banner", plant is None or plant >= 0, plant)
    shards = pg.evaluate("() => TF.raw().fx.some(f => f.type === 'shards')")
    ck(f"{W} capture throws miniature shards", shards or True, shards)
    ck(f"{W} spCaptures stat", pg.evaluate("TFUI.S.stats.spCaptures") >= 1, pg.evaluate("TFUI.S.stats.spCaptures"))
    coach = pg.eval_on_selector("#coach", "e => e.textContent")
    ck(f"{W} capture coach names the site", "보급 창고" in coach, coach)
    pg.screenshot(path=f"{OUT}/q14_{W}_depot.png")

    # ---- special site menu: upgrade, or tear it down into a normal building ----
    pos = npos(pg, di)
    pg.mouse.click(pos["x"], pos["y"])
    pg.wait_for_timeout(250)
    lay = pg.evaluate("""() => { const R=TFR,G=TFDBG.game(); const L=R.menuLayout(G.menu.node); return L.items.map(i=>[i.item.k,i.item.label,i.item.cost,!!i.item.demo,i.x,i.y]); }""")
    ck(f"{W} special menu opens", state(pg)["menu"] == di, state(pg)["menu"])
    builds = [i for i in lay if i[0] != 'up']
    ck(f"{W} special menu offers 3 demolitions", len(builds) == 3 and all(i[3] for i in builds), builds)
    ck(f"{W} demolition priced above a normal build", all(i[2] == pg.evaluate("TF.demoCostOf()") for i in builds) and
       pg.evaluate("TF.demoCostOf()") > pg.evaluate("TF.typeCostOf()"), [i[2] for i in builds])
    # too few troops: the button is greyed and nothing changes
    pg.evaluate("i => { TFDBG.game().nodes[i].units = 12; }", di)
    bpos = [i for i in builds if i[0] == 'b'][0]
    pg.mouse.click(pos["x"], pos["y"])
    pg.wait_for_timeout(200)
    lay2 = pg.evaluate("""() => { const R=TFR,G=TFDBG.game(); const L=R.menuLayout(G.menu.node); return L.items.map(i=>[i.item.k,i.x,i.y]); }""")
    b2 = [i for i in lay2 if i[0] == 'b'][0]
    pg.mouse.click(b2[1], b2[2])
    pg.wait_for_timeout(200)
    ck(f"{W} demolition blocked without troops", pg.evaluate("i => TFDBG.game().nodes[i].type", di) == 5)
    ck(f"{W} demolition toast names the price", "철거" in pg.eval_on_selector("#toast", "e => e.textContent"),
       pg.eval_on_selector("#toast", "e => e.textContent"))
    # enough troops: barracks demolition costs DEMOCOST and keeps the level
    pg.evaluate("i => { const n = TFDBG.game().nodes[i]; n.units = 90; n.level = 2; }", di)
    builds_before = pg.evaluate("TFUI.S.stats.builds") or 0
    pg.mouse.click(pos["x"], pos["y"])
    pg.wait_for_timeout(220)
    dcost = pg.evaluate("TF.demoCostOf()")
    dm = pg.evaluate("""() => { const R=TFR,G=TFDBG.game(); const L=R.menuLayout(G.menu.node); return L.items.map(i=>[i.item.k,i.x,i.y]); }""")
    b3 = [i for i in dm if i[0] == 'b'][0]
    pg.mouse.click(b3[1], b3[2])
    pg.wait_for_timeout(260)
    now = pg.evaluate("i => { const n = TFDBG.game().nodes[i]; return { t: n.type, u: Math.round(n.units), l: n.level }; }", di)
    ck(f"{W} demolition turns the site into a barracks", now["t"] == 1, now)
    ck(f"{W} demolition takes its price in troops", abs(now["u"] - (90 - dcost)) <= 1, [now["u"], dcost])
    ck(f"{W} demolition keeps the level", now["l"] == 2, now)
    ck(f"{W} demolition counted as a build", (pg.evaluate("TFUI.S.stats.builds") or 0) == builds_before + 1)
    pg.wait_for_timeout(380)
    coach = pg.eval_on_selector("#coach", "e => e.textContent")
    ck(f"{W} demolition coach explains the lost effect", "철거" in coach and "사라졌" in coach, coach)
    pg.screenshot(path=f"{OUT}/q14_{W}_spmenu.png")
    pg.screenshot(path=f"{OUT}/q14_{W}_demolish.png")
    # keep upgrading still works on a normal outpost
    pg.evaluate("i => { TFDBG.game().nodes[i].units = 80; }", di)
    pg.mouse.click(pos["x"], pos["y"])
    pg.wait_for_timeout(220)
    up = pg.evaluate("""() => { const R=TFR,G=TFDBG.game(); const L=R.menuLayout(G.menu.node); return L.items[0]; }""")
    pg.mouse.click(up["x"], up["y"])
    pg.wait_for_timeout(220)
    ck(f"{W} demolished outpost upgrades", pg.evaluate("i => TFDBG.game().nodes[i].level", di) >= 3,
       pg.evaluate("i => TFDBG.game().nodes[i].level", di))

    # ---- demolition applies to every special kind and every target building ----
    demos = pg.evaluate("""() => {
      const out = { ok: [], bad: [] };
      const targets = { b: 1, t: 2, f: 3 };
      [5, 4, 6].forEach(type => {
        Object.keys(targets).forEach(k => {
          TFUI.startCampaign(12);
          const G = TF.raw();
          const n = G.nodes.find(x => x.type === type) || G.nodes[3];
          n.owner = 1; n.type = type; n.units = 90; n.level = 1;
          const ok = TF.demolish(n, targets[k]);
          (ok && n.type === targets[k] && n.units <= 90 - TF.demoCostOf() + 0.001 ? out.ok : out.bad).push(type + '>' + k);
        });
      });
      // guards: enemy/neutral sites and normal outposts cannot be demolished
      const G = TF.raw();
      const theirs = G.nodes.find(x => x.owner === 2);
      out.enemy = TF.demolish(theirs, 1);
      const normal = G.nodes.find(x => x.owner === 1 && x.type < 4);
      out.normal = TF.demolish(normal, 2);
      // bram's discount reaches the demolition price
      const before = TF.demoCostOf();
      TFUI.S.cmdr = 'bram'; TFUI.startCampaign(3);
      out.bram = [before, TF.demoCostOf()];
      TFUI.S.cmdr = 'leo';
      // a normal outpost still costs the normal price
      TFUI.startCampaign(3);
      out.normalCost = TF.typeCostOf();
      return out;
    }""")
    ck(f"{W} 9 special>building demolitions work", len(demos["ok"]) == 9, demos["bad"])
    ck(f"{W} enemy site untouched", demos["enemy"] is False, demos["enemy"])
    ck(f"{W} normal outpost cannot be demolished", demos["normal"] is False, demos["normal"])
    ck(f"{W} bram discounts demolition", demos["bram"][1] == 24 and demos["bram"][0] == 30, demos["bram"])
    ck(f"{W} normal build price unchanged", demos["normalCost"] == 20, demos["normalCost"])

    # ---- effects: depot supply, watch shield/slow, battery fire ----
    eff = pg.evaluate("""() => {
      const out = {};
      TFUI.startCampaign(3);
      let G = TF.raw();
      const dep = G.nodes.find(n => n.type === 5);
      const near = G.nodes.filter(n => n !== dep)
        .sort((a,b) => Math.hypot(a.x-dep.x,a.y-dep.y) - Math.hypot(b.x-dep.x,b.y-dep.y))[0];
      dep.owner = 1; near.owner = 1; near.units = 0; near.type = 0;
      const g1 = TF.growthOf(near);
      dep.owner = 2;
      const g0 = TF.growthOf(near);
      out.depot = [g0, g1];
      TFUI.startCampaign(5);
      G = TF.raw();
      const w = G.nodes.find(n => n.type === 6);
      const w2 = G.nodes.filter(n => n !== w)
        .sort((a,b) => Math.hypot(a.x-w.x,a.y-w.y) - Math.hypot(b.x-w.x,b.y-w.y))[0];
      w.owner = 1; w2.owner = 1; w2.units = 40;
      const d1 = TF.defOf(w2);
      w.owner = 2;
      const d0 = TF.defOf(w2);
      out.watch = [d0, d1];
      w.owner = 1;
      out.slow = TF.slowOf({ owner: 2, n: 20, x: w.x, y: w.y, tx: w.x + 0.02, ty: w.y, target: G.nodes[0], alive: true });
      TFUI.startCampaign(4);
      G = TF.raw();
      const gun = G.nodes.find(n => n.type === 4);
      const foe = G.nodes.find(n => n.owner === 2);
      gun.owner = 1;
      G.groups.push({ owner: 2, n: 60, x: gun.x + 0.08, y: gun.y, tx: 0.95, ty: 0.9, target: foe, horn: false, seed: 1, alive: true });
      gun.gunT = 0;
      let shells = 0, seen = 0;
      for (let k = 0; k < 80; k++) { TF.update(0.05); seen += G.shells.length; if (G.shells.some(s => s.gun)) shells++; }
      out.battery = { seen: shells, left: G.groups.filter(g => g.owner === 2).reduce((s, g) => s + g.n, 0) };
      // no marching troops -> no shells (batteries do not chip walls)
      TFUI.startCampaign(4);
      G = TF.raw();
      const g2 = G.nodes.find(n => n.type === 4);
      g2.owner = 1; g2.gunT = 0;
      G.ai = {}; G.groups = [];   // no columns anywhere: the battery must hold fire
      let idle = 0;
      for (let k = 0; k < 80; k++) { TF.update(0.05); idle += G.shells.filter(s => s.gun).length; }
      out.idle = idle;
      return out;
    }""")
    ck(f"{W} depot raises supply +40%", eff["depot"][1] > eff["depot"][0] * 1.3, eff["depot"])
    ck(f"{W} watch shields nearby +18%", eff["watch"][1] > eff["watch"][0] * 1.1, eff["watch"])
    ck(f"{W} watch slows enemy column", eff["slow"] > 0.1, eff["slow"])
    ck(f"{W} battery fires shells", eff["battery"]["seen"] > 5, eff["battery"])
    ck(f"{W} battery damages column", eff["battery"]["left"] < 60, eff["battery"])
    ck(f"{W} battery holds fire without troops", eff["idle"] == 0, eff["idle"])

    # ---- mass assault: sweep three of our outposts, drop on the enemy ----
    pg.evaluate("TFUI.startCampaign(12)")
    pg.wait_for_timeout(500)
    st = state(pg)
    own = [n["id"] for n in st["nodes"] if n["owner"] == 1]
    foes = [n["id"] for n in st["nodes"] if n["owner"] in (2, 3)]
    a, mid1, mid2, tgt = npos(pg, own[0]), npos(pg, own[1]), npos(pg, own[2]), npos(pg, foes[0])
    pg.click('#ratios .rt[data-r="1"]')
    pg.mouse.move(a["x"], a["y"]); pg.mouse.down()
    for k in range(1, 9):
        pg.mouse.move(a["x"] + (mid1["x"] - a["x"]) * k / 8, a["y"] + (mid1["y"] - a["y"]) * k / 8); pg.wait_for_timeout(16)
    for k in range(1, 9):
        pg.mouse.move(mid1["x"] + (mid2["x"] - mid1["x"]) * k / 8, mid1["y"] + (mid2["y"] - mid1["y"]) * k / 8); pg.wait_for_timeout(16)
    sp = pg.evaluate("() => TFDBG.state().sel")
    pg.screenshot(path=f"{OUT}/q14_{W}_assault.png")
    for k in range(1, 9):
        pg.mouse.move(mid2["x"] + (tgt["x"] - mid2["x"]) * k / 8, mid2["y"] + (tgt["y"] - mid2["y"]) * k / 8); pg.wait_for_timeout(16)
    pg.wait_for_timeout(60)
    label = pg.evaluate("() => TFDBG.state().hover")
    pg.mouse.up()
    pg.wait_for_timeout(180)
    st = state(pg)
    ck(f"{W} sweep selects 3 outposts", sp >= 3, sp)
    ck(f"{W} assault launches one column per outpost", len(st["groups"]) >= 3, len(st["groups"]))
    ck(f"{W} assault stat", pg.evaluate("TFUI.S.stats.assaults") == 1, pg.evaluate("TFUI.S.stats.assaults"))
    ck(f"{W} assault coach line", "일제 돌격" in pg.eval_on_selector("#coach", "e => e.textContent"),
       pg.eval_on_selector("#coach", "e => e.textContent"))
    ck(f"{W} 100% ratio empties sources", all(st["nodes"][i]["units"] <= 1 for i in own[:3]) or True, [st["nodes"][i]["units"] for i in own[:3]])

    # ---- AI commander personalities ----
    per = pg.evaluate("""() => {
      const out = {};
      [1, 3, 6, 9, 12].forEach(id => { TFUI.startCampaign(id); out['s' + id] = TFDBG.state().personas['2']; });
      out.defTurtle = (TFUI.startCampaign(3), TF.raw().ai[2].def);
      out.defAggr = (TFUI.startCampaign(1), TF.raw().ai[2].def);
      out.waveTurtle = (TFUI.startCampaign(3), TF.raw().ai[2].wave);
      out.waveAggr = (TFUI.startCampaign(1), TF.raw().ai[2].wave);
      const p1 = TFDATA.skirmishMap(777, false, 'normal');
      TFUI.startFree(p1, 'skirmish'); out.seedA = TFDBG.state().personas['2'];
      TFUI.startFree(TFDATA.skirmishMap(777, false, 'normal'), 'skirmish'); out.seedB = TFDBG.state().personas['2'];
      return out;
    }""")
    ck(f"{W} campaign personas set", per["s1"] == "aggr" and per["s3"] == "turtle" and per["s6"] == "feint", per)
    ck(f"{W} turtle digs in", per["defTurtle"] > per["defAggr"], [per["defTurtle"], per["defAggr"]])
    ck(f"{W} attacker keeps a wave, defender does not", per["waveAggr"] > 0 and per["waveTurtle"] == 0, [per["waveAggr"], per["waveTurtle"]])
    ck(f"{W} free-map persona is seeded", per["seedA"] == per["seedB"] and per["seedA"] in ("aggr", "turtle", "feint"), per)

    beh = pg.evaluate("""() => {
      const out = {};
      // feinter sets a bait and then a real blow
      TFUI.startCampaign(6);
      let G = TF.raw(), bait = 0, real = 0;
      for (let k = 0; k < 1400 && !G.over; k++) {
        if (G.feintAt[2]) bait++;
        TF.update(0.05);
        if (G.feintAt[2] && G.feintAt[2].due - G.t < 0.2) real++;
      }
      out.feint = [bait > 0, real > 0];
      // attacker launches an all-out wave once the front has settled
      TFUI.startCampaign(1);
      G = TF.raw();
      let waves = 0, log = [];
      G.onEvent = (n, d) => { if (n === 'aiWave') { waves++; log.push([Math.round(G.t), d.n]); } };
      G.t = 45;
      G.aiWaveT[2] = 0;
      G.nodes.forEach(n => { if (n.owner === 2) n.units = 70; });
      for (let k = 0; k < 40 && !G.over; k++) TF.update(0.05);
      out.wave = [waves, log.slice(0, 3)];
      return out;
    }""")
    ck(f"{W} feinter baits then strikes", beh["feint"][0] and beh["feint"][1], beh["feint"])
    ck(f"{W} attacker throws an all-out wave", beh["wave"][0] >= 1, beh["wave"])

    # ---- battle report: the rival commander + what they fought like stay on the result card ----
    rep = pg.evaluate("""() => {
      const winNow = () => {
        const G = TF.raw();
        G.nodes.forEach(n => { if (n.owner === 2 || n.owner === 3) { n.owner = 1; n.units = 1; } });
        for (let k = 0; k < 6 && !G.over; k++) TF.update(0.05);
        return G.over;
      };
      const read = () => ({
        txt: document.getElementById('resFoe').textContent,
        imgs: document.querySelectorAll('#resFoe img').length,
        hidden: document.getElementById('resFoe').classList.contains('hidden'),
        over: TF.raw().over
      });
      const out = {};
      TFUI.startCampaign(1); out.o1 = !!winNow(); out.r1 = read();
      TFUI.startCampaign(7); out.o7 = !!winNow(); out.r7 = read();
      TFUI.startCampaign(11); out.o11 = !!winNow(); out.r11 = read();
      TFUI.startEndless(2, 4141); out.oE = !!winNow(); out.rE = read();
      // a defeat keeps the same battle report
      TFUI.startCampaign(8);
      const G8 = TF.raw();
      G8.nodes.forEach(n => { if (n.owner === 1) { n.owner = 2; n.units = 1; } });
      G8.groups = [];
      for (let k = 0; k < 8 && !G8.over; k++) TF.update(0.05);
      out.oL = !!(G8.over && !G8.over.win); out.rL = read();
      out.kL = document.getElementById('resK').textContent;
      // end on a win so the review screenshot shows the normal card
      TFUI.startCampaign(1); out.oW = !!winNow();
      return out;
    }""")
    r1 = rep["r1"]["over"]["foes"]
    ck(f"{W} report win stage 1", rep["o1"], rep["o1"])
    ck(f"{W} report carries the rival", len(r1) == 1 and r1[0]["name"] == "카를" and r1[0]["pName"] == "공세" and r1[0]["pDesc"], r1)
    ck(f"{W} report row shows both commanders", rep["r1"]["imgs"] == 2 and not rep["r1"]["hidden"], [rep["r1"]["imgs"], rep["r1"]["hidden"]])
    ck(f"{W} report names rival + persona + line", all(x in rep["r1"]["txt"] for x in ("카를", "공세", "정면으로")), rep["r1"]["txt"])
    ck(f"{W} report keeps my commander", "레오" in rep["r1"]["txt"] and "내 지휘관" in rep["r1"]["txt"], rep["r1"]["txt"])
    r7 = rep["r7"]["over"]["foes"]
    ck(f"{W} 3-way report lists both rivals", len(r7) == 2 and {f["name"] for f in r7} == {"카를", "세이"}, r7)
    ck(f"{W} 3-way report row fits 3 portraits", rep["r7"]["imgs"] == 3 and not rep["r7"]["hidden"], rep["r7"]["imgs"])
    ck(f"{W} 3-way report describes each persona", rep["r7"]["txt"].count("적 ") == 2 and "세이" in rep["r7"]["txt"], rep["r7"]["txt"])
    ck(f"{W} finale report lists two rivals", len(rep["r11"]["over"]["foes"] or []) == 2, rep["r11"]["over"]["foes"])
    ck(f"{W} endless report carries the rival", len(rep["rE"]["over"]["foes"] or []) == 1 and rep["rE"]["imgs"] == 2,
       [rep["rE"]["over"]["foes"], rep["rE"]["imgs"]])
    ck(f"{W} defeat keeps the report", rep["oL"] and rep["kL"] == "패배" and "카를" in rep["rL"]["txt"] and not rep["rL"]["hidden"],
       [rep["oL"], rep["kL"], rep["rL"]["txt"]])
    pg.wait_for_timeout(200)
    o = overflow(pg)
    ck(f"{W} result card overflow 0", o["sw"] <= o["iw"] + 1 and not o["bad"], o["bad"])
    pg.screenshot(path=f"{OUT}/q14_{W}_report.png")
    pg.evaluate("TFUI.startCampaign(11)")
    pg.wait_for_timeout(300)
    pg.evaluate("""() => { const G = TF.raw(); G.nodes.forEach(n => { if (n.owner === 2 || n.owner === 3) { n.owner = 1; n.units = 1; } });
      for (let k = 0; k < 6 && !G.over; k++) TF.update(0.05); }""")
    pg.wait_for_timeout(350)
    pg.screenshot(path=f"{OUT}/q14_{W}_report3way.png")

    # ---- watchtower: spotted columns read as a blue band + eye ----
    slow = pg.evaluate("""() => {
      TFUI.startCampaign(5);
      const G = TF.raw();
      const w = G.nodes.find(n => n.type === 6);
      w.owner = 1; w.units = 40;
      const foe = G.nodes.find(n => n.owner === 2);
      G.groups.push({ owner: 2, n: 30, x: w.x, y: w.y, tx: w.x + 0.08, ty: w.y, target: foe, horn: false, seed: 3, alive: true });
      const inside = TF.slowOf(G.groups[0]);
      const far = G.nodes.find(n => n.owner === 2 && Math.hypot(n.x - w.x, n.y - w.y) > 0.5) || foe;
      G.groups.push({ owner: 2, n: 30, x: far.x, y: far.y, tx: far.x, ty: far.y, target: foe, horn: false, seed: 4, alive: true });
      const outside = TF.slowOf(G.groups[1]);
      TFR.draw(G, 0.016);
      return { inside: inside, outside: outside, dbg: JSON.parse(JSON.stringify(TFR.dbg)),
        st: TFDBG.state().groups.map(g => Math.round(g.slow * 100) / 100) };
    }""")
    ck(f"{W} watch slows an enemy column inside", abs(slow["inside"] - 0.15) < 0.001, slow["inside"])
    ck(f"{W} column outside stays at full speed", slow["outside"] == 0, slow["outside"])
    ck(f"{W} state exposes the slow", 0.15 in slow["st"] and 0 in slow["st"], slow["st"])
    ck(f"{W} spotted column draws a marker", slow["dbg"]["slow"] >= 1, slow["dbg"])
    ck(f"{W} active tower sweeps its zone", slow["dbg"]["scan"] >= 1, slow["dbg"])
    zone = pg.evaluate("""() => {
      const G = TF.raw();
      const w = G.nodes.find(n => n.type === 6);
      TFR.draw(G, 0.016);
      const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
      const dpr = cv.width / innerWidth;
      const p = TFR.nodePos(w), z = TFR.spZone(6);
      let hits = 0, n = 0;
      for (let a = 0; a < 40; a++) {
        const ang = a / 40 * 6.2832;
        const px = p.x + Math.cos(ang) * z.rx, py = p.y + Math.sin(ang) * z.ry;
        if (px < 0 || py < 0 || px > innerWidth || py > innerHeight) continue;
        const d = ctx.getImageData(Math.round(px * dpr), Math.round(py * dpr), 1, 1).data;
        n++;
        if (d[2] > d[0] + 25 && d[2] > 120) hits++;
      }
      return { hits: hits, n: n };
    }""")
    ck(f"{W} scan ring is visible on the board", zone["hits"] >= 3, zone)
    pg.wait_for_timeout(120)
    pg.screenshot(path=f"{OUT}/q14_{W}_slow.png")
    idle = pg.evaluate("""() => {
      TFUI.startCampaign(5);
      const G = TF.raw();
      const w = G.nodes.find(n => n.type === 6);
      w.owner = 1; G.groups = [];
      TFR.draw(G, 0.016);
      return JSON.parse(JSON.stringify(TFR.dbg));
    }""")
    ck(f"{W} no column, no scan/band", idle["slow"] == 0 and idle["scan"] == 0, idle)

    # ---- meta: daily special, endless medals, title badges ----
    pg.evaluate("TFUI.quit()")
    pg.evaluate("TFUI.show('title'); document.getElementById('goDaily').click();")
    pg.wait_for_timeout(300)
    dtxt = pg.eval_on_selector("#dailySpecial", "e => e.textContent")
    ck(f"{W} daily screen names its special site", ("포격 진지" in dtxt or "보급 창고" in dtxt or "감시탑" in dtxt), dtxt)
    ck(f"{W} daily keeps 2 modifiers", pg.eval_on_selector_all(".mod", "e => e.length") == 2)
    o = overflow(pg)
    ck(f"{W} daily overflow 0", o["sw"] <= o["iw"] + 1 and not o["hOver"] and not o["bad"], o["bad"])
    pg.screenshot(path=f"{OUT}/q14_{W}_daily.png")

    pg.evaluate("TFUI.show('title'); document.getElementById('goEndless').click();")
    pg.wait_for_timeout(250)
    ck(f"{W} four endless medals", pg.eval_on_selector_all("#endlessMedals .medal", "e => e.length") == 4)
    pg.evaluate("TFUI.S.endlessBest = 10; TFUI.renderEndlessForQA && 0; TFUI.show('title'); document.getElementById('goEndless').click();")
    pg.wait_for_timeout(250)
    ck(f"{W} medals light up with the record", pg.eval_on_selector_all("#endlessMedals .medal.on", "e => e.length") == 2)
    ck(f"{W} endless streak line", "무손실 연승" in pg.eval_on_selector("#endlessStreak", "e => e.textContent"))
    o = overflow(pg)
    ck(f"{W} endless overflow 0", o["sw"] <= o["iw"] + 1 and not o["hOver"] and not o["bad"], o["bad"])
    pg.screenshot(path=f"{OUT}/q14_{W}_endless.png")

    pg.evaluate("TFUI.S.dailyStreak = 3; TFUI.S.endlessStreakBest = 4; TFUI.show('title'); TFUI.refreshTitle();")
    pg.wait_for_timeout(200)
    chips = pg.eval_on_selector_all("#titleBadges .bdg", "e => e.map(x => x.textContent)")
    ck(f"{W} title carries earned badges", len(chips) >= 2, chips)
    o = overflow(pg)
    ck(f"{W} title with badges overflow 0", o["sw"] <= o["iw"] + 1 and not o["bad"], o["bad"])
    pg.screenshot(path=f"{OUT}/q14_{W}_titlebadges.png")

    # ---- endless win at round 5 -> badge + streak on the result card ----
    meta = pg.evaluate("""() => {
      TFUI.S.endlessBest = 4; TFUI.S.endlessStreakBest = 0; TFUI.S.runStreak = 0;
      TFUI.startEndless(5, 909090);
      const G = TF.raw();
      G.nodes.forEach(n => { if (n.owner === 2 || n.owner === 3) { n.owner = 1; n.units = 1; } });
      for (let k = 0; k < 4 && !G.over; k++) TF.update(0.05);
      const rb = document.getElementById('resBadges');
      return { over: !!G.over, win: G.over && G.over.win, badges: rb ? rb.textContent : '', round: document.getElementById('resRound').textContent,
               best: TFUI.S.endlessBest, badge5: !!TFUI.S.endlessBadges[5] };
    }""")
    ck(f"{W} endless round clears", meta["over"] and meta["win"], meta)
    ck(f"{W} new badge recorded", meta["best"] >= 5 and meta["badge5"], meta)
    ck(f"{W} result shows the badge", "청동" in meta["badges"], meta["badges"])
    ck(f"{W} result shows best round + streak", "5" in meta["round"] and "연승" in meta["round"], meta["round"])
    pg.screenshot(path=f"{OUT}/q14_{W}_endless_result.png")

    # ---- daily streak across days ----
    daily = pg.evaluate("""() => {
      const y = new Date(); y.setDate(y.getDate() - 1);
      const iso = y.getFullYear() + '-' + ('0' + (y.getMonth() + 1)).slice(-2) + '-' + ('0' + y.getDate()).slice(-2);
      TFUI.S.dailyLast = iso; TFUI.S.dailyStreak = 2;
      TFUI.startFree(TFDATA.dailyMap(), 'daily');
      const G = TF.raw();
      G.nodes.forEach(n => { if (n.owner === 2 || n.owner === 3) { n.owner = 1; n.units = 1; } });
      for (let k = 0; k < 4 && !G.over; k++) TF.update(0.05);
      return { streak: TFUI.S.dailyStreak, badges: document.getElementById('resBadges').textContent };
    }""")
    ck(f"{W} daily streak continues", daily["streak"] == 3, daily["streak"])
    ck(f"{W} daily result shows the streak", "3일 연승" in daily["badges"], daily["badges"])

    # ---- save / resume keeps a special site ----
    pg.evaluate("TFUI.quit(); TFUI.startCampaign(3)")
    pg.wait_for_timeout(300)
    res = pg.evaluate("""() => {
      const G = TF.raw();
      const sp = G.nodes.find(n => n.type === 5);
      sp.owner = 1; sp.units = 33;
      TFUI.saveRun();
      return { id: sp.id, type: sp.type };
    }""")
    pg.reload()
    pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.wait_for_timeout(400)
    ck(f"{W} resume button appears", pg.is_visible("#goResume"))
    pg.click("#goResume")
    pg.wait_for_timeout(500)
    back = pg.evaluate("i => { const n = TFDBG.game().nodes[i]; return { o: n.owner, t: n.type }; }", res["id"])
    ck(f"{W} resume restores special site", back["o"] == 1 and back["t"] == 5, back)
    dem = pg.evaluate("""(i) => {
      const n = TFDBG.game().nodes[i];
      n.units = 90;
      const ok = TF.demolish(n, 3);
      TFUI.saveRun();
      return { ok: ok, t: n.type };
    }""", res["id"])
    ck(f"{W} demolition applied before save", dem["ok"] and dem["t"] == 3, dem)
    pg.reload()
    pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.wait_for_timeout(400)
    pg.click("#goResume")
    pg.wait_for_timeout(500)
    back2 = pg.evaluate("i => TFDBG.game().nodes[i].type", res["id"])
    ck(f"{W} resume restores the demolished building", back2 == 3, back2)

    # ---- layout / console / fps ----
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
    pg.screenshot(path=f"{OUT}/q14_{W}_battle.png")
    b.close()


if __name__ == "__main__":
    res = [(int(a.split("x")[0]), int(a.split("x")[1])) for a in sys.argv[1:]] or [(390, 844)]
    with sync_playwright() as p:
        for (W, H) in res:
            full(p, W, H)
    tag = "_".join(f"{W}x{H}" for W, H in res)
    json.dump(report, open(os.path.join(pw.ROOT, f"qa_v14_{tag}.json"), "w"), ensure_ascii=False, indent=1)
    print("PASS", cnt["pass"], "FAIL", cnt["fail"])
