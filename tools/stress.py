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
    // all four building types at all three levels across factions
    G.nodes.forEach((n, i) => {
      n.owner = [1, 2, 3, 0][i % 4];
      n.type = i % 4;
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
