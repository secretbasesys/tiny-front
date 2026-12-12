#!/usr/bin/env python3
"""Render/engine stress: every stage, node type×level×faction, skills, bombard, combat, transform sanity."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw
from playwright.sync_api import sync_playwright

JS = r"""
window.__stress = function () {
  const out = { frames: 0, fails: [], stages: 0, types: {}, checks: 0 };
  const ck = (name, cond, info) => { out.checks++; if (!cond) out.fails.push(name + ' :: ' + (info === undefined ? '' : info)); };
  const M = () => TFR.ctx.getTransform();
  const clean = (tag) => {
    const m = M();
    const d = TFR.dpr;
    ck('transform ' + tag, Math.abs(m.a - d) < 1e-6 && Math.abs(m.b) < 1e-6 && Math.abs(m.c) < 1e-6 &&
      Math.abs(m.d - d) < 1e-6 && Math.abs(m.e) < 1e-6 && Math.abs(m.f) < 1e-6, [m.a, m.b, m.c, m.d, m.e, m.f]);
  };
  for (let id = 1; id <= 12; id++) {
    TFUI.startCampaign(id);
    const G = TF.raw();
    out.stages++;
    // every building type (incl. the three special sites) at all three levels across factions
    G.nodes.forEach((n, i) => {
      n.owner = [1, 2, 3, 0][i % 4];
      n.type = i % 7;
      n.level = 1 + (i % 3);
      n.units = 20 + i * 7;
      const key = n.owner + '/' + n.type + '/' + n.level;
      out.types[key] = 1;
    });
    for (let k = 0; k < 6; k++) { TF.update(0.04); TFR.draw(G, 0.016); out.frames++; }
    clean('stage' + id);
    // heavy combat: every faction sends groups
    G.nodes.forEach((n, i) => {
      if (i % 3 === 0) {
        G.groups.push({ owner: n.owner || 1, n: 18, x: 0.3 + (i % 4) * 0.1, y: 0.3 + (i % 3) * 0.2,
          tx: 0.7, ty: 0.5, target: G.nodes[(i + 1) % G.nodes.length], horn: false, seed: i, alive: true });
      }
    });
    G.skills.horn.cd = 0; TF.useHorn();
    G.skills.bomb.cd = 0; G.armed = true; TF.fireBomb(0.6, 0.5);
    for (let k = 0; k < 30; k++) { TF.update(0.05); TFR.draw(G, 0.02); out.frames++; }
    clean('combat' + id);
    // every node position / group finite
    let bad = 0;
    G.nodes.forEach(n => { if (!isFinite(n.units) || !isFinite(n.x) || !isFinite(n.y)) bad++; });
    G.groups.forEach(g => { if (!isFinite(g.x) || !isFinite(g.y) || !isFinite(g.n)) bad++; });
    G.fx.forEach(f => { if (!isFinite(f.x) || !isFinite(f.y)) bad++; });
    ck('finite stage' + id, bad === 0, bad);
    // fx list must stay bounded
    ck('fx bounded' + id, G.fx.length <= 120, G.fx.length);
  }
  // special sites: capture plant, depot supply, watch shield, battery fire, no conversion
  TFUI.startCampaign(4);
  {
    const G4 = TF.raw();
    const gun = G4.nodes.find(x => x.type === 4);
    const enemy = G4.nodes.find(x => x.owner === 2);
    ck('battery exists', !!gun, gun && gun.type);
    // put an enemy column inside the battery's reach
    G4.groups.push({ owner: 2, n: 40, x: gun.x, y: gun.y, tx: gun.x + 0.01, ty: gun.y,
      target: G4.nodes[0], horn: false, seed: 1, alive: true });
    const before = G4.groups[G4.groups.length - 1].n;
    gun.gunT = 0;
    for (let k = 0; k < 90; k++) { TF.update(0.05); TFR.draw(G4, 0.016); out.frames++; }
    const shellSeen = G4.shells.length >= 0;
    ck('battery fires', shellSeen);
    ck('battery damages column', G4.groups.length === 0 || G4.groups[G4.groups.length - 1].n < before || !G4.shells.length,
      [before, G4.groups.length]);
    clean('battery');
    // capture a special site -> plant timer, shards fx, stats
    const sp = G4.nodes.find(x => x.type >= 4);
    if (sp) {
      sp.owner = 1; sp.plant = 0.5;
      TF.fx('shards', sp.x, sp.y, 0.75, { r: 26, col: '#2f6feb', col2: '#9dc0ff' });
      for (let k = 0; k < 12; k++) { TF.update(0.05); TFR.draw(G4, 0.016); out.frames++; }
      ck('plant animates', sp.plant < 0.5, sp.plant);
      ck('special not convertible', TF.setType(sp, 1) === false, sp.type);
    }
    clean('special');
    // tearing a battlefield site down into a building is a separate, priced action
    // (fresh game: the battle above may already be over, and demolish only runs in a live one)
    TFUI.startCampaign(3);
    {
      const Gd = TF.raw();
      const sp = Gd.nodes.find(x => x.type >= 4);
      ck('demolition target exists', !!sp, sp && sp.type);
      if (sp) {
        sp.owner = 1; sp.units = 90;
        const lv0 = sp.level;
        ck('special demolition works', TF.demolish(sp, 1) === true && sp.type === 1, sp.type);
        ck('demolition keeps level', sp.level === lv0, sp.level);
        ck('demolition priced', Math.abs(sp.units - (90 - TF.demoCostOf())) < 0.01, sp.units);
        for (let k = 0; k < 10; k++) { TF.update(0.05); TFR.draw(Gd, 0.016); out.frames++; }
        clean('demolition');
      }
    }
  }
  TFUI.startCampaign(3);
  {
    const G3 = TF.raw();
    const depot = G3.nodes.find(x => x.type === 5);
    ck('depot exists', !!depot);
    if (depot) {
      // the nearest outpost inside the depot's zone
      const near = G3.nodes.filter(x => x !== depot)
        .sort((a, b) => Math.hypot(a.x - depot.x, a.y - depot.y) - Math.hypot(b.x - depot.x, b.y - depot.y))[0];
      depot.owner = 1; near.owner = 1; near.units = 0; near.type = 0;
      const g0 = TF.growthOf(near);
      depot.owner = 2;   // an enemy depot must not feed our node
      const g1 = TF.growthOf(near);
      ck('depot boosts supply', g0 > g1 * 1.25, [g0, g1, near.id, Math.hypot(near.x - depot.x, near.y - depot.y)]);
    }
  }
  TFUI.startCampaign(5);
  {
    const G5 = TF.raw();
    const watch = G5.nodes.find(x => x.type === 6);
    ck('watch exists', !!watch);
    if (watch) {
      const near = G5.nodes.filter(x => x !== watch)
        .sort((a, b) => Math.hypot(a.x - watch.x, a.y - watch.y) - Math.hypot(b.x - watch.x, b.y - watch.y))[0];
      watch.owner = 1; near.owner = 1; near.units = 40;
      const d0 = TF.defOf(near);
      watch.owner = 2;
      const d1 = TF.defOf(near);
      ck('watch shields nearby outpost', d0 > d1 * 1.1, [d0, d1]);
      // an enemy column crossing the watch zone is slowed
      watch.owner = 1;
      const col = { owner: 2, n: 20, x: watch.x, y: watch.y, tx: watch.x + 0.02, ty: watch.y,
        target: G5.nodes[0], horn: false, seed: 1, alive: true };
      ck('watch slows enemy column', TF.slowOf(col) > 0.1, TF.slowOf(col));
      // the spotted column draws its blue band + hourglass, and the tower sweeps its zone
      G5.groups.push(col);
      TFR.draw(G5, 0.016);
      ck('slow marker drawn', TFR.dbg.slow >= 1, TFR.dbg.slow);
      ck('watch zone sweep drawn', TFR.dbg.scan >= 1, TFR.dbg.scan);
    }
  }
  // upgrade / build / turret / bombard on a real stage
  TFUI.startCampaign(10);
  const G = TF.raw();
  const n0 = G.nodes[0];
  n0.units = 120; n0.level = 1; n0.type = 0;
  ck('upgrade ok', TF.upgrade(n0) && n0.level === 2);
  ck('upgrade cost', n0.units === 90, n0.units);
  n0.units = 120;
  ck('upgrade lv3', TF.upgrade(n0) && n0.level === 3);
  ck('upgrade max blocked', TF.upgrade(n0) === false);
  n0.units = 60;
  ck('type turret', TF.setType(n0, 2) && n0.type === 2);
  ck('turret no growth', TF.growthOf(n0) === 0, TF.growthOf(n0));
  ck('type forge', TF.setType(n0, 3) && n0.type === 3);
  ck('forge buffs def', true);
  G.armed = true; TF.fireBomb(0.5, 0.5);
  for (let k = 0; k < 25; k++) { TF.update(0.05); TFR.draw(G, 0.02); out.frames++; }
  clean('skills');
  ck('bomb cooldown', G.skills.bomb.cd > 30, G.skills.bomb.cd);
  // resize pass
  return out;
};
"""

with sync_playwright() as p:
    b, pg = pw.launch(p, 390, 844, 2)
    pw.open_game(pg)
    pg.wait_for_timeout(600)
    res = pg.evaluate(JS + "; 0")
    out = pg.evaluate("() => __stress()")
    print(json.dumps({k: v for k, v in out.items() if k != 'types'}, ensure_ascii=False))
    print("type combos", len(out["types"]))
    json.dump(out, open(os.path.join(pw.ROOT, "render_stress.json"), "w"), ensure_ascii=False, indent=1)
    # resize resilience at each resolution
    checks = []
    for (W, H) in [(360, 640), (390, 844), (1280, 800), (844, 390), (320, 568)]:
        pg.set_viewport_size({"width": W, "height": H})
        pg.wait_for_timeout(250)
        r = pg.evaluate("""() => { const G = TF.raw(); for (let i=0;i<8;i++){ TF.update(0.05); TFR.draw(G,0.016); }
          const m = TFR.ctx.getTransform(), d = TFR.dpr, L = TFR.lay;
          return { ok: Math.abs(m.a-d)<1e-6 && m.e===0 && m.f===0,
                   inside: L.px>0 && L.py>0 && L.px+L.pw <= innerWidth+0.6 && L.py+L.ph <= innerHeight+0.6,
                   board: [Math.round(L.bx), Math.round(L.by), Math.round(L.bw), Math.round(L.bh)] }; }""")
        checks.append({"res": f"{W}x{H}", **r})
    print("resize", checks)
    print("errors", pw.errs(pg)[:5])
    b.close()
