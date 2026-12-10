#!/usr/bin/env python3
"""TINY FRONT v1.2.0 QA: commanders, endless front, auto-save/resume, snow contrast,
HQ toast placement, radial-menu contrast, AI reinforce/harass. Real input on 4 resolutions."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pw, bot
from playwright.sync_api import sync_playwright

OUT = os.path.join(pw.ROOT, "shots")
RES = [(360, 640), (390, 844), (1280, 800), (844, 390)]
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


SNOW_JS = """() => {
  const G = TF.raw(), R = TFR, L = R.lay, ctx = R.ctx, dpr = R.dpr;
  const lum = (r,g,b) => { const f = v => { v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
  const node = G.nodes.find(n => n.owner === 1);
  const p = R.nodePos(node), r = p.r;
  const img = ctx.getImageData(0,0,R.cv.width,R.cv.height);
  const px = (x,y) => { const i = ((y*dpr)|0)*img.width*4 + ((x*dpr)|0)*4; return [img.data[i],img.data[i+1],img.data[i+2]]; };
  const y = p.y + r*0.68, ringPx = [];
  for (let x = p.x - r*1.15; x <= p.x + r*1.15; x += 0.5) ringPx.push(px(x,y));
  ringPx.sort((a,b)=>lum(a[0],a[1],a[2])-lum(b[0],b[1],b[2]));
  const dark = ringPx[Math.floor(ringPx.length*0.05)];
  // local edge contrast: the ring core against its brightest neighbours on the same scan line
  const bright = ringPx.slice(-Math.max(6, Math.floor(ringPx.length*0.06)));
  const feltPx = [];
  const inset = 12;
  for (let x = L.px + inset; x < L.px + L.pw - inset; x += 6) {
    for (let y = L.py + inset; y < L.py + L.ph - inset; y += 6) {
      let ok = true;
      for (const n of G.nodes) { const q = R.nodePos(n); if (Math.hypot(x-q.x, y-q.y) < q.r*2.2) { ok=false; break; } }
      if (ok) feltPx.push(px(x,y));
    }
  }
  feltPx.sort((a,b)=>lum(a[0],a[1],a[2])-lum(b[0],b[1],b[2]));
  const felt = feltPx[Math.floor(feltPx.length*0.5)];
  const lr = lum(...dark), lf = lum(...felt);
  const ratio = (Math.max(lr,lf)+0.05)/(Math.min(lr,lf)+0.05);
  const lb = lum(...bright[bright.length >> 1]);
  const localRatio = (Math.max(lr,lb)+0.05)/(Math.min(lr,lb)+0.05);
  const oldC = [47,111,235];
  const ro = (Math.max(lf, lum(...oldC))+0.05)/(Math.min(lf, lum(...oldC))+0.05);
  return { dark, felt, ratio:+ratio.toFixed(2), localRatio:+localRatio.toFixed(2), oldRatio:+ro.toFixed(2), board: G.board,
           snowTint: Object.keys(R.tint).filter(k => k.indexOf(':snow') >= 0) };
}"""

MENU_JS = """() => {
  const S = TFR.menuStyle, R = TFR, ctx = R.ctx, dpr = R.dpr;
  const lum = (r,g,b) => { const f = v => { v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4); }; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
  const hex = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
  const cr = (a,b) => { const la = lum(...hex(a)), lb = lum(...hex(b)); return +((Math.max(la,lb)+0.05)/(Math.min(la,lb)+0.05)).toFixed(2); };
  const G = TF.raw();
  const L = R.menuLayout(G.menu.node);
  const it = L.items[0];
  const img = ctx.getImageData(0,0,R.cv.width,R.cv.height);
  const px = (x,y) => { const i = ((y*dpr)|0)*img.width*4 + ((x*dpr)|0)*4; return [img.data[i],img.data[i+1],img.data[i+2]]; };
  const c = px(it.x, it.y);          // button fill (avoid the text line)
  const ringY = px(it.x, it.y - it.r - 2); // dark outer ring
  const board = px(it.x, it.y - it.r * 3.4); // felt behind
  return { onText: cr(S.fill, S.ink), offText: cr(S.offFill, S.offInk),
           fill: cr(S.fill, '#6f8f4f'), ringPx: ringY, boardPx: board, center: c,
           radius: it.r };
}"""

CMDR_JS = """(key) => {
  const out = {};
  TFUI.S.cmdr = key;
  const D = TFDATA;
  out.upCost = [], out.typeCost = 0, out.growth = 0, out.hornDur = 0, out.shotDmg = 0,
  out.bombKill = 0, out.leftAfter = 0, out.march = 0, out.turretFar = 0;
  // --- costs + growth
  TFUI.startCampaign(3);
  let G = TF.raw();
  let n = G.nodes[0];
  n.level = 1; n.units = 100;
  out.upCost.push(TF.upCostOf(n));
  n.level = 2; out.upCost.push(TF.upCostOf(n));
  out.typeCost = TF.typeCostOf();
  out.growth = +TF.growthOf(G.nodes[0]).toFixed(3);
  // --- horn duration
  G.skills.horn.cd = 0; TF.useHorn();
  out.hornDur = +G.skills.horn.act.toFixed(2);
  // --- march speed
  TFUI.startCampaign(1);
  G = TF.raw();
  G.nodes[0].units = 80;
  TF.dispatch([G.nodes[0]], G.nodes[3], 1, true);
  const g = G.groups[G.groups.length - 1], x0 = g.x, y0 = g.y;
  TF.update(0.2);
  out.march = +Math.hypot(g.x - x0, g.y - y0).toFixed(4);
  // --- turret damage + reach
  TFUI.startCampaign(5);
  G = TF.raw();
  const tn = G.nodes.find(o => o.owner === 1);
  tn.type = 2; tn.level = 1; tn.units = 30; tn.turretT = 0;
  const L = TFR.lay;
  const p = TFR.nodePos(tn);
  const put = (dist) => {
    G.groups.length = 0;
    G.groups.push({ owner: 2, n: 40, x: tn.x + dist / L.pw, y: tn.y, tx: tn.x + dist / L.pw, ty: tn.y,
      target: G.nodes[G.nodes.length - 1], horn: false, seed: 1, alive: true });
  };
  put(Math.round(L.turretRange * 1.12));
  tn.turretT = 0; G.shots.length = 0;
  TF.update(0.03);
  out.turretFar = G.shots.length;
  put(Math.round(L.turretRange * 0.5));
  tn.turretT = 0; G.shots.length = 0;
  TF.update(0.03);
  out.shotDmg = G.shots.length ? +G.shots[0].dmg.toFixed(2) : 0;
  // --- bomb damage on a neutral node (neutral nodes never grow, so the delta is pure damage)
  G.groups.length = 0;
  const neutral = G.nodes.find(o => o.owner === 0);
  neutral.units = 60; neutral.level = 1;
  G.skills.bomb.cd = 0; G.armed = true;
  TF.fireBomb(neutral.x, neutral.y);
  for (let i = 0; i < 45; i++) TF.update(0.04);
  out.bombKill = 60 - Math.round(neutral.units);
  // --- defender buff: 20 defenders vs 30 attackers, how many attackers survive the capture
  TFUI.startCampaign(3);
  G = TF.raw();
  const def = G.nodes[0];
  def.units = 20; def.level = 1; def.type = 0;
  G.groups.length = 0;
  G.groups.push({ owner: 2, n: 30, x: def.x - 0.001, y: def.y, tx: def.x, ty: def.y, target: def, horn: false, seed: 3, alive: true });
  for (let i = 0; i < 6; i++) TF.update(0.05);
  out.leftAfter = Math.round(def.units);
  out.owner = def.owner;
  return out;
}"""


def run_res(p, W, H):
    print(f"== {W}x{H}", flush=True)
    b, pg = pw.launch(p, W, H, 2)
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()")
    pg.reload()
    pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.wait_for_timeout(500)
    pg.evaluate(bot.BOT + "; 0")

    # --- title
    ck(f"{W} title", pg.is_visible("#scr-title"))
    o = overflow(pg)
    ck(f"{W} title overflow 0", o["sw"] <= o["iw"] + 1 and not o["bad"], o)
    kayf = "키보드"
    # --- commander screen (real clicks)
    pg.click("#goCmdr")
    pg.wait_for_timeout(350)
    ck(f"{W} cmdr cards 3", pg.eval_on_selector_all(".cmdr-card", "e => e.length") == 3)
    pg.click('[data-pick="maya"]')
    pg.wait_for_timeout(250)
    ck(f"{W} cmdr saved", pg.evaluate("TFUI.S.cmdr") == "maya", pg.evaluate("TFUI.S.cmdr"))
    ck(f"{W} cmdr marked", pg.eval_on_selector_all(".cmdr-card.on", "e => e.length") == 1)
    ck(f"{W} title cmdr sub", "마야" in pg.evaluate("document.getElementById('cmdrSub').textContent"),
       pg.evaluate("document.getElementById('cmdrSub').textContent"))
    pg.screenshot(path=f"{OUT}/v12_{W}x{H}_cmdr.png")
    pg.click("#scr-cmdr .back")
    pg.wait_for_timeout(250)

    # --- battle HUD shows portrait + trait chip
    pg.evaluate("TFUI.startCampaign(3)")
    pg.wait_for_timeout(700)
    face = pg.evaluate("""() => { const i = document.getElementById('cmdrImg');
      const r = document.getElementById('cmdrFace').getBoundingClientRect();
      return { src: i.src.length, nat: i.naturalWidth, w: Math.round(r.width), h: Math.round(r.height) }; }""")
    ck(f"{W} hud portrait drawn", face["src"] > 500 and face["nat"] > 0, face)
    chips = pg.evaluate("document.getElementById('objChips').textContent")
    ck(f"{W} hud cmdr chips", "마야" in chips and "포탑 사거리 +22%" in chips and "포격 +30%" in chips, chips)
    geo = pg.evaluate("""() => { const tb = document.querySelector('#hud .tb').getBoundingClientRect();
      const L = TFR.lay; return { tbBottom: tb.bottom, boardTop: L.by, tbH: tb.height }; }""")
    ck(f"{W} hud does not cover board", geo["tbBottom"] <= geo["boardTop"] - 2, geo)
    o = overflow(pg)
    ck(f"{W} hud overflow 0", o["sw"] <= o["iw"] + 1 and not o["bad"], o["bad"])
    pg.screenshot(path=f"{OUT}/v12_{W}x{H}_hud.png")

    # --- radial menu contrast
    npos = pg.evaluate("TFDBG.nodePos(0)")
    pg.mouse.click(npos["x"], npos["y"])
    pg.wait_for_timeout(300)
    m = pg.evaluate(MENU_JS)
    ck(f"{W} menu text contrast>=7", m["onText"] >= 7, m["onText"])
    ck(f"{W} menu disabled contrast>=4.5", m["offText"] >= 4.5, m["offText"])
    ck(f"{W} menu button bright vs board", sum(m["center"]) > 700 and sum(m["boardPx"]) < sum(m["center"]) - 120,
       [m["center"], m["boardPx"]])
    pg.screenshot(path=f"{OUT}/v12_{W}x{H}_menu.png")
    pg.keyboard.press("Escape")
    pg.wait_for_timeout(200)
    if pg.is_visible("#scr-pause"):
        pg.click("#btnQuit")
        pg.wait_for_timeout(250)

    # --- snow contrast
    pg.evaluate("TFUI.startCampaign(5)")
    pg.wait_for_timeout(900)
    snow = pg.evaluate(SNOW_JS)
    ck(f"{W} snow board", snow["board"] == "board_snow", snow["board"])
    ck(f"{W} snow ring is deep blue", snow["dark"][2] >= 70 and snow["dark"][2] > snow["dark"][0] + 30, snow["dark"])
    ck(f"{W} snow ring edge contrast>=4", snow["localRatio"] >= 4.0, snow)
    ck(f"{W} snow contrast beats old colour", snow["ratio"] >= snow["oldRatio"] * 1.1,
       [snow["ratio"], snow["oldRatio"]])
    tint = pg.evaluate("""() => { const G = TF.raw();
      const n = G.nodes.filter(x => x.owner === 1)[0];
      G.groups.push({ owner: 1, n: 12, x: n.x, y: n.y, tx: n.x + 0.1, ty: n.y, target: n, horn: false, seed: 4, alive: true });
      TFR.draw(G, 0.016);
      return { keys: Object.keys(TFR.tint).filter(k => k.indexOf(':snow') >= 0),
               col: TFR.fcolOf(G, 1).main, meadowCol: TFR.fcolOf({ board: 'board_meadow' }, 1).main }; }""")
    ck(f"{W} snow unit tint cached", any(":snow" in k for k in tint["keys"]), tint)
    ck(f"{W} snow palette differs", tint["col"] != tint["meadowCol"], tint)
    pg.screenshot(path=f"{OUT}/v12_{W}x{H}_snow.png")

    # --- HQ achievement toast must not cover the header or rows
    pg.evaluate("""() => { TFUI.game = null; TFUI.show('title'); TFUI.S.stats.starTotal = 10;
      TFUI.S.ach = {}; localStorage.removeItem('tinyfront_save_v1'); TFUI.checkAch(); TFUI.refreshTitle();
      document.getElementById('goHQ').click(); }""")
    pg.wait_for_timeout(400)
    pg.evaluate("TFUI.toast('업적 — 별의 수집가', 4000)")
    pg.wait_for_timeout(350)
    hit = pg.evaluate("""() => {
      const t = document.getElementById('toast').getBoundingClientRect();
      const sh = document.querySelector('#scr-hq .sh').getBoundingClientRect();
      const rows = [...document.querySelectorAll('#hqList .hq-row')].map(e => e.getBoundingClientRect());
      const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
                               Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      return { open: document.getElementById('toast').classList.contains('on'),
               t: [Math.round(t.left), Math.round(t.top), Math.round(t.right), Math.round(t.bottom)],
               inView: t.left >= 0 && t.right <= innerWidth + 1 && t.top >= 0 && t.bottom <= innerHeight + 1,
               head: inter(t, sh), rows: rows.map(r => inter(t, r)).reduce((a, b) => a + b, 0),
               low: document.getElementById('toast').classList.contains('low') };
    }""")
    ck(f"{W} hq toast stays inside", hit["open"] and hit["inView"], hit)
    ck(f"{W} hq toast clears header", hit["head"] == 0, hit)
    ck(f"{W} hq toast clears rows", hit["rows"] == 0, hit)
    pg.screenshot(path=f"{OUT}/v12_{W}x{H}_hqtoast.png")

    # --- endless: entry + round 1
    pg.evaluate("TFUI.show('title'); document.getElementById('goEndless').click();")
    pg.wait_for_timeout(350)
    ck(f"{W} endless info", "1라운드" in pg.evaluate("document.getElementById('endlessInfo').textContent"),
       pg.evaluate("document.getElementById('endlessInfo').textContent"))
    o = overflow(pg)
    ck(f"{W} endless overflow 0", o["sw"] <= o["iw"] + 1 and not o["bad"], o["bad"])
    pg.screenshot(path=f"{OUT}/v12_{W}x{H}_endless.png")
    pg.click("#startEndless")
    pg.wait_for_timeout(800)
    st = state(pg)
    ck(f"{W} endless running", st["mode"] == "endless" and st["round"] == 1, [st["mode"], st["round"]])
    ck(f"{W} endless board", len(st["nodes"]) >= 7, len(st["nodes"]))
    ck(f"{W} endless hud label", "끝없는" in pg.evaluate("document.getElementById('hudStage').textContent"),
       pg.evaluate("document.getElementById('hudStage').textContent"))
    ck(f"{W} endless hud chip", "적 " in pg.evaluate("document.getElementById('objChips').textContent"),
       pg.evaluate("document.getElementById('objChips').textContent"))
    pg.screenshot(path=f"{OUT}/v12_{W}x{H}_endless_play.png")

    # --- auto save + resume
    pg.wait_for_timeout(6400)
    run = pg.evaluate("TFDBG.runSave()")
    ck(f"{W} autosave after 6s", bool(run) and run.get("t", 0) >= 5, run and run.get("t"))
    before = {"t": run.get("t", 0), "owners": ''.join(str(n["o"]) for n in run["nodes"])}
    pg.reload()
    pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.wait_for_timeout(700)
    ck(f"{W} resume offered", pg.is_visible("#goResume"), pg.evaluate("TFDBG.hasRun()"))
    ck(f"{W} resume label", "끝없는" in pg.evaluate("document.getElementById('resumeSub').textContent"),
       pg.evaluate("document.getElementById('resumeSub').textContent"))
    pg.screenshot(path=f"{OUT}/v12_{W}x{H}_resume.png")
    pg.click("#goResume")
    pg.wait_for_timeout(700)
    after = pg.evaluate("""() => { const ok = TFDBG.resume(); const s = TFDBG.state(); return { t: +s.t.toFixed(1), ok: ok,
      owners: s.nodes.map(n => n.owner).join(''), units: s.nodes.map(n => Math.round(n.units)).join(','),
      round: s.round, mode: s.mode }; }""")
    ck(f"{W} resume same mode/round", after["mode"] == "endless" and after["round"] == 1, [after["mode"], after["round"]])
    ck(f"{W} resume same ownership", after["owners"] == before["owners"], [before["owners"], after["owners"]])
    ck(f"{W} resume same time", abs(after["t"] - before["t"]) < 2.5, [before["t"], after["t"]])
    # quit clears the run
    pg.evaluate("TFUI.quit()")
    pg.wait_for_timeout(350)
    ck(f"{W} quit clears run", not pg.evaluate("TFDBG.hasRun()"))
    ck(f"{W} endless screen after quit", pg.is_visible("#scr-endless"))

    # --- endless win -> next round, best record
    pg.evaluate("TFDBG.endless(1, 424242)")
    pg.wait_for_timeout(700)
    pg.evaluate("TF.finish(true)")
    pg.wait_for_timeout(600)
    best = pg.evaluate("TFUI.S.endlessBest")
    ck(f"{W} endless best 1", best == 1, best)
    ck(f"{W} endless next label", pg.evaluate("document.getElementById('btnNext').textContent") == "다음 라운드",
       pg.evaluate("document.getElementById('btnNext').textContent"))
    ck(f"{W} endless round line", "라운드" in pg.evaluate("document.getElementById('resRound').textContent"),
       pg.evaluate("document.getElementById('resRound').textContent"))
    pg.screenshot(path=f"{OUT}/v12_{W}x{H}_endless_result.png")
    pg.click("#btnNext")
    pg.wait_for_timeout(800)
    st = state(pg)
    ck(f"{W} endless round 2", st["round"] == 2 and st["running"], [st["round"], st["running"]])

    errs = pw.errs(pg)
    ck(f"{W} console 0", len(errs) == 0, errs[:3])
    b.close()


def logic_checks(p):
    print("== logic", flush=True)
    b, pg = pw.launch(p, 390, 844, 2)
    pw.open_game(pg)
    pg.evaluate("localStorage.clear()")
    pg.reload()
    pg.wait_for_function("typeof TFDBG!=='undefined'")
    pg.wait_for_timeout(500)
    pg.evaluate(bot.BOT + "; 0")

    leo = pg.evaluate(CMDR_JS, "leo")
    maya = pg.evaluate(CMDR_JS, "maya")
    bram = pg.evaluate(CMDR_JS, "bram")
    print("leo", leo, "maya", maya, "bram", bram, flush=True)
    ck("leo horn 8s", abs(leo["hornDur"] - 8) < 0.01, leo["hornDur"])
    ck("leo march faster", leo["march"] > bram["march"] * 1.08, [leo["march"], bram["march"]])
    ck("maya turret damage +30%", abs(maya["shotDmg"] - leo["shotDmg"] * 1.3) < 0.3, [maya["shotDmg"], leo["shotDmg"]])
    ck("maya turret range +22%", maya["turretFar"] == 1 and leo["turretFar"] == 0, [maya["turretFar"], leo["turretFar"]])
    ck("leo bomb damage 42", abs(leo["bombKill"] - 42) <= 2, leo["bombKill"])
    ck("maya bomb damage +30%", abs(maya["bombKill"] - leo["bombKill"] * 1.3) <= 3, [maya["bombKill"], leo["bombKill"]])
    ck("bram upgrade cost 24/44", bram["upCost"] == [24, 44], bram["upCost"])
    ck("leo upgrade cost 30/55", leo["upCost"] == [30, 55], leo["upCost"])
    ck("bram build cost 16", bram["typeCost"] == 16, bram["typeCost"])
    ck("bram growth +12%", abs(bram["growth"] - leo["growth"] * 1.12) < 0.02, [bram["growth"], leo["growth"]])
    ck("bram defense keeps more", bram["leftAfter"] < leo["leftAfter"], [bram["leftAfter"], leo["leftAfter"]])
    ck("capture outcome same", bram["owner"] == leo["owner"], [bram["owner"], leo["owner"]])

    # --- AI: reinforce a threatened node
    ai = pg.evaluate("""() => {
      TFUI.startFree(TFDATA.skirmishMap(4242, false, 'hard'), 'skirmish');
      const G = TF.raw();
      const foe = G.nodes.filter(n => n.owner === 2);
      const weak = foe[0], donor = foe[foe.length - 1] === weak ? foe[0] : foe[foe.length - 1];
      weak.units = 5; donor.units = 40;
      const mine = G.nodes.filter(n => n.owner === 1)[0];
      G.groups.push({ owner: 1, n: 45, x: weak.x - 0.16, y: weak.y, tx: weak.x, ty: weak.y,
        target: weak, horn: false, seed: 9, alive: true });
      G.t = 6; G.aiT[2] = 0;
      for (let i = 0; i < 4; i++) { G.aiT[2] = 0; TF.update(0.05); }
      const relief = G.groups.filter(g => g.owner === 2 && g.target === weak);
      return { relief: relief.length, sent: relief.reduce((s, g) => s + g.n, 0), donorUnits: Math.round(donor.units) };
    }""")
    ck("AI sends relief to threatened node", ai["relief"] >= 1 and ai["sent"] >= 5, ai)

    # --- AI: harass weak / ruin / empty nodes when it cannot break the main line
    raid = pg.evaluate("""() => {
      TFUI.startFree(TFDATA.skirmishMap(777, false, 'hard'), 'skirmish');
      const G = TF.raw();
      const mine = G.nodes.filter(n => n.owner === 1);
      mine.forEach(n => { n.units = 400; });
      const foe = G.nodes.filter(n => n.owner === 2);
      foe.forEach(n => { n.units = 30; });
      const free = G.nodes.filter(n => n.owner === 0);
      free.forEach(n => { n.units = 40; });       // nothing cheap to take...
      const pick = free[0];
      pick.units = 3; pick.ruin = true;           // ...except this ruin
      if (free[1]) free[1].units = 3;
      G.t = 6;
      const before = G.groups.filter(g => g.owner === 2).length;
      for (let i = 0; i < 6; i++) { G.aiT[2] = 0; TF.update(0.05); }
      const gs = G.groups.filter(g => g.owner === 2);
      const toWeak = gs.filter(g => g.target && g.target.owner === 0 && g.target.units <= 4).length;
      return { groups: gs.length - before, toWeak: toWeak, targets: gs.map(g => g.target ? g.target.owner + ':' + Math.round(g.target.units) : '-') };
    }""")
    ck("AI harasses weak neutral/ruin", raid["groups"] >= 1 and raid["toWeak"] >= 1, raid)

    # --- endless escalation
    esc = pg.evaluate("""() => {
      const r1 = TFDATA.endlessMap(1, 12345), r4 = TFDATA.endlessMap(4, 12345), r8 = TFDATA.endlessMap(8, 12345);
      const foes = m => m.nodes.filter(n => n.owner === 2 || n.owner === 3);
      const sum = m => foes(m).reduce((s, n) => s + n.units, 0);
      return { e1: sum(r1), e4: sum(r4), e8: sum(r8),
               m1: r1.mods.length, m4: r4.mods.length, m8: r8.mods.length,
               l1: Math.max(...foes(r1).map(n => n.level)), l8: Math.max(...foes(r8).map(n => n.level)),
               diff1: r1.diff, diff8: r8.diff,
               seed: [r1.tpl, r4.tpl, r8.tpl] };
    }""")
    ck("endless enemy stacks", esc["e8"] > esc["e4"] > esc["e1"], [esc["e1"], esc["e4"], esc["e8"]])
    ck("endless mods stack", esc["m1"] == 0 and esc["m4"] >= 1 and esc["m8"] >= 2, [esc["m1"], esc["m4"], esc["m8"]])
    ck("endless levels up", esc["l8"] == 3 and esc["l1"] <= 2, [esc["l1"], esc["l8"]])
    ck("endless difficulty ramps", esc["diff1"] == "easy" and esc["diff8"] == "hard", [esc["diff1"], esc["diff8"]])

    # --- map templates: 7 shapes present, both modes draw from them
    tpl = pg.evaluate("""() => {
      const seen = {};
      for (let s = 1; s < 400; s++) {
        const m = TFDATA.skirmishMap(s * 7919, s % 3 === 0, ['easy','normal','hard'][s % 3]);
        seen[m.tpl] = (seen[m.tpl] || 0) + 1;
        if (m.nodes.length !== m.count) return { err: 'count mismatch ' + m.tpl };
      }
      return { keys: Object.keys(seen), n: Object.keys(seen).length, counts: seen };
    }""")
    ck("7 map templates in rotation", tpl.get("n", 0) >= 7, tpl)
    ck("template node counts match", "err" not in tpl, tpl.get("err"))

    errs = pw.errs(pg)
    ck("logic console 0", len(errs) == 0, errs[:3])
    b.close()


if __name__ == "__main__":
    with sync_playwright() as p:
        for (W, H) in RES:
            run_res(p, W, H)
        logic_checks(p)
    json.dump(report, open(os.path.join(pw.ROOT, "qa_v12_report.json"), "w"), ensure_ascii=False, indent=1)
    print("PASS", cnt["pass"], "FAIL", cnt["fail"])
