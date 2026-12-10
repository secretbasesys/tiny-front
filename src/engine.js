/* ==== TINY FRONT · engine ==== */
(function () {
  'use strict';
  var D = window.TFDATA;
  var R = window.TFR;

  var AIP = {
    easy: { tick: 2.1, sendAt: 30, ratio: 0.45, growth: 0.85, upg: false, focus: false, keep: 0.62, maxSend: 1 },
    normal: { tick: 1.25, sendAt: 16, ratio: 0.55, growth: 1.0, upg: true, focus: false, keep: 0.44, maxSend: 1 },
    hard: { tick: 0.95, sendAt: 11, ratio: 0.6, growth: 1.1, upg: true, focus: true, keep: 0.36, maxSend: 2 }
  };

  var G = null;
  var E = {};

  function cap(n) { return Math.round(D.CAPS[Math.max(1, Math.min(3, n.level))] * (G && G.press ? G.press : 1)); }
  function typeMult(n) { return (D.TYPES[n.type] || D.TYPES[0]).grow; }

  E.newGame = function (stage, opts) {
    opts = opts || {};
    var g = {
      stage: stage, board: stage.board, mode: opts.mode || 'campaign',
      nodes: [], groups: [], shells: [], shots: [], fx: [],
      t: 0, running: false, paused: false, over: null,
      ratio: 0.5, sel: [], hover: null, drag: null, menu: null, layout: null,
      armed: false, pointer: null,
      skills: { horn: { cd: 0, act: 0 }, bomb: { cd: 0 } },
      up: opts.up || {}, mods: opts.mods || [], diff: opts.diff || 'normal',
      cmdr: opts.cmdr || D.cmdrOf('leo'), round: stage.round || 0,
      runes: stage.runes || [], kills: 0, lost: 0, captured: 0,
      shake: 0, battleT: 0, clickT: 0, seed: (stage.seed || stage.id || 1) >>> 0, press: 1, pressStage: 0,
      inspect: null, inspectT: 0,
      ai: {}, aiT: {}, stats: opts.stats || null, threeWay: false, coach: null
    };
    var ruins = stage.ruin || [];
    stage.nodes.forEach(function (nd, i) {
      var ruin = false;
      for (var k = 0; k < ruins.length; k++) {
        var rr = ruins[k];
        if (rr && (rr.i === i || (Math.abs(rr.x - nd.x) < 0.001 && Math.abs(rr.y - nd.y) < 0.001))) { ruin = true; break; }
      }
      g.nodes.push({
        id: i, x: nd.x, y: nd.y, owner: nd.owner | 0, units: nd.units || 0,
        level: Math.max(1, Math.min(3, nd.level || 1)), type: nd.type || 0,
        ruin: ruin, hitT: 0, turretT: 0.6 + i * 0.13
      });
    });
    // player start upgrade
    var st = (g.up.start || 0) * D.UPGRADES[2].step;
    g.nodes.forEach(function (n) { if (n.owner === 1 && st) n.units += st; });
    Object.keys(stage.ai || {}).forEach(function (f) {
      g.ai[f] = AIP[stage.ai[f]] || AIP.normal;
      g.aiT[f] = 1.2 + Math.random() * 0.6;
    });
    g.threeWay = g.nodes.some(function (n) { return n.owner === 3; });
    return g;
  };

  E.start = function (stage, opts) {
    G = E.newGame(stage, opts);
    G.running = true;
    E.G = G;
    return G;
  };

  E.node = function (n) { return n; };

  /* ---------- dispatch ---------- */
  function mkGroup(owner, count, from, target, nx, ny) {
    var tx0 = nx != null ? nx : target.x, ty0 = ny != null ? ny : target.y;
    var L = window.TFR.lay || { nodeR: 30, pw: 400, ph: 400 };
    var ox = L.nodeR * 0.9 / L.pw, oy = L.nodeR * 0.9 / L.ph;
    var dl = Math.hypot(tx0 - from.x, ty0 - from.y) || 1;
    return {
      owner: owner, n: count,
      x: from.x + (tx0 - from.x) / dl * ox,
      y: from.y + (ty0 - from.y) / dl * oy,
      tx: nx != null ? nx : target.x, ty: ny != null ? ny : target.y,
      target: target, horn: false, seed: Math.random() * 9,
      alive: true
    };
  }

  E.dispatch = function (srcs, target, ratio, isPlayer) {
    if (!G || !G.running) return 0;
    var sent = 0, count = 0;
    srcs.forEach(function (n) {
      if (n.owner !== 1 || n === target) return;
      var send = ratio >= 0.999 ? Math.floor(n.units) : Math.max(1, Math.floor(n.units * ratio));
      if (n.units < 1) return;
      if (send > n.units) send = Math.floor(n.units);
      if (send <= 0) return;
      n.units -= send;
      if (n.units < 0) n.units = 0;
      G.groups.push(mkGroup(1, send, n, target));
      sent += send; count++;
    });
    if (sent > 0) {
      E.event('send', { n: sent, count: count });
      if (isPlayer && count > 1) E.event('multi', { count: count });
    }
    G.sel = [];
    G.hover = null;
    return sent;
  };

  /* ---------- building ---------- */
  function upCostOf(n) {
    var c = D.UPCOST[n.level] || 999;
    if (G.cmdr && G.cmdr.mod.upCost) c = Math.ceil(c * G.cmdr.mod.upCost);
    return c;
  }
  function typeCostOf() {
    var c = D.TYPECOST;
    if (G.cmdr && G.cmdr.mod.typeCost) c = Math.ceil(c * G.cmdr.mod.typeCost);
    return c;
  }
  E.upCostOf = upCostOf; E.typeCostOf = typeCostOf;

  E.upgrade = function (n) {
    if (!G || !G.running || n.owner !== 1) return false;
    if (n.level >= 3) return false;
    var cost = upCostOf(n);
    if (n.units < cost) return false;
    n.units -= cost;
    n.level++;
    n.hitT = 0.4;
    E.fx('ring', n.x, n.y, 0.55, { r: 34, col: '#ffd469' });
    E.fx('spark', n.x, n.y, 0.45, { r: 10, col: '#ffe6a3' });
    E.event('upgrade', { node: n });
    return true;
  };

  E.setType = function (n, type) {
    if (!G || !G.running || n.owner !== 1 || n.type === type) return false;
    if (n.units < typeCostOf()) return false;
    n.units -= typeCostOf();
    n.type = type;
    n.hitT = 0.4;
    E.fx('ring', n.x, n.y, 0.5, { r: 30, col: '#ffe6a3' });
    E.event('build', { node: n, type: type });
    return true;
  };

  /* ---------- skills ---------- */
  E.useHorn = function () {
    if (!G || !G.running || G.skills.horn.cd > 0) return false;
    var cd = 30 * (G.mods.indexOf('rally') >= 0 ? 0.6 : 1);
    var dur = (G.cmdr && G.cmdr.mod.hornDur) || 6;
    G.skills.horn.cd = cd;
    G.skills.horn.act = dur;
    G.nodes.forEach(function (n) {
      if (n.owner === 1) {
        E.fx('ring', n.x, n.y, 0.6, { r: 40, col: '#ffd469' });
        E.fx('spark', n.x, n.y, 0.5, { r: 12, col: '#ffe6a3' });
      }
    });
    G.groups.forEach(function (g) { if (g.owner === 1) g.horn = true; });
    E.event('horn', {});
    return true;
  };

  E.armBomb = function () {
    if (!G || !G.running || G.skills.bomb.cd > 0) return false;
    G.armed = !G.armed;
    return G.armed;
  };

  E.fireBomb = function (x, y) {
    if (!G || !G.running || !G.armed || G.skills.bomb.cd > 0) return false;
    G.armed = false;
    G.skills.bomb.cd = 40;
    var rnd = D.mulberry32(Math.floor(G.t * 60) + 7);
    for (var i = 0; i < 3; i++) {
      var a = rnd() * 6.2832, d = i === 0 ? 0 : (0.03 + rnd() * 0.05);
      G.shells.push({
        x: Math.max(0, Math.min(1, x + Math.cos(a) * d)), y: Math.max(0, Math.min(1, y + Math.sin(a) * d)),
        life: 0.55 + i * 0.24, max: 0.55 + i * 0.24, hop: 1, bomb: true
      });
    }
    E.event('bombCall', {});
    return true;
  };

  /* ---------- fx / events ---------- */
  E.fx = function (type, x, y, dur, o) {
    if (!G) return;
    o = o || {};
    G.fx.push({
      type: type, x: x, y: y, t: 0, dur: dur || 0.5,
      r: o.r || 26, col: o.col || '#ffe6a3', text: o.text || '', size: o.size || 16,
      seed: Math.random() * 6.283
    });
    if (G.fx.length > 90) G.fx.splice(0, G.fx.length - 90);
  };
  E.event = function (name, data) {
    if (G && G.onEvent) G.onEvent(name, data || {});
    if (E.onEvent) E.onEvent(name, data || {});
  };
  E.shake = function (v) { if (G) G.shake = Math.min(4.2, Math.max(G.shake, v)); };

  function forgeCount(fac) {
    var c = 0;
    for (var i = 0; i < G.nodes.length; i++) if (G.nodes[i].owner === fac && G.nodes[i].type === 3) c++;
    return c;
  }
  function atk(g) {
    var m = 1 + forgeCount(g.owner) * 0.15 * (G.mods.indexOf('forge') >= 0 ? 2 : 1);
    if (g.owner === 1 && G.skills.horn.act > 0) m += (G.cmdr && G.cmdr.mod.hornAtk) || 0.25;
    return m;
  }
  function growthOf(n) {
    if (n.owner === 0 || n.type === 2) return 0;
    var m = D.GROW[Math.max(1, Math.min(3, n.level))] * typeMult(n) * (G.press || 1);
    if (n.owner === 1) {
      m *= 1 + (G.up.grow || 0) * D.UPGRADES[0].step;
      if (G.cmdr && G.cmdr.mod.grow) m *= 1 + G.cmdr.mod.grow;
    } else m *= (G.ai[n.owner] ? G.ai[n.owner].growth : 1);
    if (G.mods.indexOf('rush') >= 0) m *= 1.25;
    return m;
  }
  E.growthOf = growthOf;

  function defMult(n) {
    var m = 1;
    if (n.owner !== 0) m *= 1 + forgeCount(n.owner) * 0.15 * (G.mods.indexOf('forge') >= 0 ? 2 : 1);
    if (n.owner === 1) {
      m *= 1 + (G.up.def || 0) * D.UPGRADES[3].step;
      if (G.cmdr && G.cmdr.mod.def) m *= 1 + G.cmdr.mod.def;
    }
    if (n.owner !== 1 && G.mods.indexOf('siege') >= 0) m *= 1.3;
    return m;
  }

  /* ---------- combat ---------- */
  function damageGroup(g, amt, byFac, source) {
    amt = Math.round(amt);
    if (amt <= 0) return;
    g.n -= amt;
    if (byFac === 1) {
      G.kills += Math.min(amt, amt);
      if (source === 'bomb' && G.stats) G.stats.bombKills = (G.stats.bombKills || 0) + amt;
    }
    if (g.n <= 0) { g.n = 0; g.alive = false; }
  }

  function damageNode(n, amt) {
    amt = Math.round(amt);
    n.units = Math.max(0, n.units - amt);
    n.hitT = Math.max(n.hitT, 0.25);
  }

  function arrive(g) {
    var n = g.target;
    if (!n) { g.alive = false; return; }
    if (n.owner === g.owner) {
      n.units = Math.min(cap(n), n.units + g.n);
      E.fx('puff', n.x, n.y, 0.35, { r: 12, col: '#f2e6cc' });
      g.alive = false;
      return;
    }
    var def = n.units * defMult(n) * 0.88;   // attacking is slightly favoured: armies break through
    if (g.owner === 1) G.kills += Math.round(Math.min(g.n, n.units));   // defenders cut down
    if (g.n > def) {
      var prev = n.owner;
      var left = g.n - def;
      n.owner = g.owner;
      n.units = Math.max(1, Math.min(cap(n), Math.round(left)));
      if (n.ruin) {
        n.units = Math.min(cap(n), n.units + 25);
        E.fx('text', n.x, n.y - 0.04, 0.9, { text: '유적 +25', col: '#ffd469', size: 15 });
      }
      n.hitT = 0.5;
      E.fx('ring', n.x, n.y, 0.5, { r: 40, col: D.FCOL[g.owner].light });
      E.fx('puff', n.x, n.y, 0.5, { r: 26, col: '#eadcc0' });
      if (g.owner === 1) {
        G.captured++;
        E.shake(2.4);
        E.event('capture', { node: n, prev: prev, type: n.type });
        if (n.type === 3 && G.stats) G.stats.forgeCaptures = (G.stats.forgeCaptures || 0) + 1;
        if (n.ruin && G.stats) G.stats.ruinCaptures = (G.stats.ruinCaptures || 0) + 1;
      } else if (prev === 1) {
        G.lost++;
        E.shake(1.6);
        E.event('lostNode', { node: n, by: g.owner });
      } else {
        E.event('aiCapture', { node: n, by: g.owner });
      }
    } else {
      n.units = Math.max(0, def - g.n);
      n.hitT = 0.35;
      E.fx('puff', n.x, n.y, 0.35, { r: 18, col: '#e6d6bc' });
      if (g.owner === 1) E.event('repelled', { node: n });
    }
    g.alive = false;
  }

  function groupPx(g) { var L = R.lay; return { x: L.px + g.x * L.pw, y: L.py + g.y * L.ph }; }

  function inRune(g) {
    for (var i = 0; i < G.runes.length; i++) {
      var r = G.runes[i];
      if (Math.hypot(g.x - r.x, (g.y - r.y) * (R.lay.ph / R.lay.pw)) < r.r * 1.1) return true;
    }
    return false;
  }

  function checkEnd() {
    if (!G || G.over) return;
    var enemyNodes = 0, enemyGroups = 0, myNodes = 0, myGroups = 0;
    G.nodes.forEach(function (n) { if (n.owner === 1) myNodes++; else if (n.owner !== 0) enemyNodes++; });
    G.groups.forEach(function (g) { if (g.owner === 1) myGroups++; else enemyGroups++; });
    if (enemyNodes === 0 && enemyGroups === 0 && myNodes > 0) finish(true);
    else if (myNodes === 0 && myGroups === 0) finish(false);
  }

  function finish(win) {
    if (G.over) return;
    G.running = false;
    var st = G.stage;
    var stars = 0;
    if (win) {
      stars = 1;
      if (st.star2 && st.star2.type === 'time' && G.t <= st.star2.v) stars++;
      if (st.star3) {
        if (st.star3.type === 'hold' && G.lost === 0) stars++;
        else if (st.star3.type === 'nodes' && G.nodes.filter(function (n) { return n.owner === 1; }).length >= st.star3.v) stars++;
      }
    }
    var res = {
      win: win, stars: win ? stars : 0, time: G.t,
      kills: G.kills, captured: G.captured, lost: G.lost,
      nodes: G.nodes.filter(function (n) { return n.owner === 1; }).length,
      mode: G.mode, stageId: st.id, stage: st,
      obj2: win && st.star2 ? G.t <= st.star2.v : false,
      obj3: win && st.star3 ? (st.star3.type === 'hold' ? G.lost === 0 :
        G.nodes.filter(function (n) { return n.owner === 1; }).length >= st.star3.v) : false
    };
    G.over = res;
    E.event('end', res);
  }
  E.finish = finish;
  E.checkEnd = checkEnd;

  /* ---------- AI ---------- */
  function aiStep(fac, dt) {
    var P = G.ai[fac];
    if (!P) return;
    G.aiT[fac] = (G.aiT[fac] || 0) - dt;
    if (G.aiT[fac] > 0) return;
    G.aiT[fac] = P.tick * (0.85 + Math.random() * 0.3);
    if (G.t < 2.5) return;

    var own = G.nodes.filter(function (n) { return n.owner === fac; });
    if (!own.length) return;
    var targets = G.nodes.filter(function (n) { return n.owner !== fac; });
    if (!targets.length) return;

    // available force per node (garrison kept, more when enemies are close)
    var availOf = {};
    own.forEach(function (n) {
      var enemyNear = enemyClose(fac, n);
      var keepPct = own.length === 1 ? 0.6 : enemyNear ? P.keep : 0.18;
      var keep = Math.max(8, Math.ceil(n.units * keepPct));
      availOf[n.id] = Math.max(0, Math.floor((n.units - keep) * P.ratio));
    });
    var totalAvail = own.reduce(function (s2, n) { return s2 + availOf[n.id]; }, 0);
    if (totalAvail < 10) return;

    // one decisive push: combined force must break the defence
    var best = null, bestS = -1e9;
    var cx = 0, cy = 0;
    own.forEach(function (n) { cx += n.x; cy += n.y; });
    cx /= own.length; cy /= own.length;
    for (var j = 0; j < targets.length; j++) {
      var t = targets[j];
      var def = t.units * defMult(t);
      if (totalAvail <= def * 1.05 + 2) continue;
      var d = Math.hypot(t.x - cx, (t.y - cy) * (R.lay.ph / R.lay.pw));
      var s = 20 - d * 22 - t.units * 0.55;
      if (t.owner === 0) s += 12;
      if (t.type === 1) s += 8;
      if (t.type === 3) s += 9;
      if (t.ruin) s += 8;
      if (t.owner === 1 && P.focus) s += 16;
      if (t.owner === 3) s += 5;
      if (s > bestS) { bestS = s; best = t; }
    }
    var pushed = false;
    if (best) {
      var need = Math.ceil(best.units * defMult(best) * 1.12) + 3;
      var donors = own.slice().sort(function (a, b) { return availOf[b.id] - availOf[a.id]; });
      var launched = 0;
      for (var i = 0; i < donors.length && launched < need; i++) {
        var src = donors[i];
        var send = Math.min(availOf[src.id], need - launched);
        if (send < 4) continue;
        src.units -= send;
        G.groups.push(mkGroup(fac, send, src, best));
        launched += send;
      }
      pushed = launched > 0;
    }

    // support: a garrison answers an incoming army that would break it
    var threat = null, worst = 0;
    G.groups.forEach(function (h) {
      if (!h.alive || h.owner === fac) return;
      var t2 = h.target;
      if (!t2 || t2.owner !== fac) return;
      var incoming = 0;
      G.groups.forEach(function (k) { if (k.alive && k.owner !== fac && k.target === t2) incoming += k.n; });
      var over = incoming - t2.units * defMult(t2) * 0.88;
      if (over > worst) { worst = over; threat = t2; }
    });
    if (threat && worst > 3) {
      var donor = null, dd = 1e9;
      own.forEach(function (o) {
        if (o === threat || o.units < 12) return;
        var d2 = Math.hypot(o.x - threat.x, o.y - threat.y);
        if (d2 < dd) { dd = d2; donor = o; }
      });
      if (donor) {
        var s2 = Math.max(5, Math.floor(donor.units * (P.tick < 1.2 ? 0.55 : 0.4)));
        if (s2 <= donor.units - 4) {
          donor.units -= s2;
          G.groups.push(mkGroup(fac, s2, donor, threat));
          if (worst > 12) pushed = true;   // a real relief march counts as this tick's move
        }
      }
    }

    // harass: pester weakly held / empty / ruin nodes so the front never idles
    if (!pushed && (P.tick < 1.2 || Math.random() < 0.55)) {
      var raid = null, raidS = -1e9, raidFrom = null, raidSend = 0;
      own.forEach(function (src2) {
        var keep2 = Math.max(8, Math.ceil(src2.units * 0.5));
        var spare = Math.floor(src2.units - keep2);
        if (spare < 6) return;
        targets.forEach(function (t3) {
          if (t3.owner === fac) return;
          var need2 = Math.ceil(t3.units * defMult(t3) * 1.05) + 2;
          if (need2 > spare) return;
          var d3 = Math.hypot(t3.x - src2.x, (t3.y - src2.y) * (R.lay.ph / R.lay.pw));
          var sc = 18 - d3 * 26 - need2 * 0.3 + (t3.owner === 0 ? 10 : 0) + (t3.ruin ? 12 : 0) +
            (t3.units < 8 ? 8 : 0) + (t3.type === 1 || t3.type === 3 ? 5 : 0);
          if (sc > raidS) { raidS = sc; raid = t3; raidFrom = src2; raidSend = Math.min(spare, need2 + 3); }
        });
      });
      if (raid && raidFrom && raidSend >= 5) {
        raidFrom.units -= raidSend;
        G.groups.push(mkGroup(fac, raidSend, raidFrom, raid));
      }
    }
    // upgrade
    if (P.upg) {
      var vet = G.mods.indexOf('veteran') >= 0 ? 0.5 : 1;
      own.forEach(function (o) {
        if (o.level < 3 && o.units > D.UPCOST[o.level] * vet + 18 && Math.random() < 0.35) {
          o.units -= D.UPCOST[o.level] * vet;
          o.level++;
          o.hitT = 0.3;
          E.fx('ring', o.x, o.y, 0.4, { r: 28, col: '#ffd469' });
        }
      });
    }
  }

  function enemyClose(fac, node) {
    for (var i = 0; i < G.nodes.length; i++) {
      var n = G.nodes[i];
      if (n.owner !== fac && n.owner !== 0 && Math.hypot(n.x - node.x, (n.y - node.y) * 0.8) < 0.32) return true;
    }
    return false;
  }

  function strengthNear(fac, node) {
    var s = 0;
    G.nodes.forEach(function (n) { if (n.owner === fac && Math.hypot(n.x - node.x, n.y - node.y) < 0.28) s += n.units; });
    return s;
  }

  /* ---------- update ---------- */
  E.update = function (dt) {
    if (!G || !G.running) { if (G && G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26); return; }
    dt = Math.min(0.05, dt);
    G.t += dt;
    var L = R.lay;

    // escalating production breaks stalemates
    var wantPress = G.t >= 120 ? 2.2 : G.t >= 60 ? 1.5 : 1;
    if (wantPress !== G.press) { G.press = wantPress; E.event('press', { press: wantPress }); }

    // cooldowns
    if (G.skills.horn.cd > 0) G.skills.horn.cd = Math.max(0, G.skills.horn.cd - dt);
    if (G.skills.horn.act > 0) {
      G.skills.horn.act = Math.max(0, G.skills.horn.act - dt);
      if (G.skills.horn.act === 0) G.groups.forEach(function (g) { g.horn = false; });
    }
    if (G.skills.bomb.cd > 0) G.skills.bomb.cd = Math.max(0, G.skills.bomb.cd - dt);
    if (G.inspectT > 0) G.inspectT = Math.max(0, G.inspectT - dt);
    G.groups.forEach(function (g) { if (g.owner === 1 && G.skills.horn.act > 0) g.horn = true; });

    // nodes
    G.nodes.forEach(function (n) {
      if (n.hitT > 0) n.hitT = Math.max(0, n.hitT - dt);
      if (n.units < cap(n)) n.units = Math.min(cap(n), n.units + growthOf(n) * dt);
      if (n.type === 2 && n.owner !== 0) {
        n.turretT -= dt;
        if (n.turretT <= 0) {
          n.turretT = 2.4;
          var from = R.nodePos(n);
          var reach = L.turretRange * (n.owner === 1 && G.cmdr && G.cmdr.mod.turretRange ? 1 + G.cmdr.mod.turretRange : 1);
          var best = null, bd = reach;
          G.groups.forEach(function (g) {
            if (g.owner === n.owner) return;
            var p = groupPx(g);
            var d = Math.hypot(p.x - from.x, p.y - from.y);
            if (d < bd) { bd = d; best = g; }
          });
          if (best) {
            var bp = groupPx(best);
            var tdmg = 6 * (n.owner === 1 && G.cmdr && G.cmdr.mod.turretDmg ? 1 + G.cmdr.mod.turretDmg : 1);
            G.shots.push({
              x: n.x, y: n.y, tx: best.x, ty: best.y, target: best, owner: n.owner,
              vx: bp.x - from.x, vy: bp.y - from.y, life: 0.5, dmg: tdmg
            });
            E.fx('puff', n.x, n.y, 0.3, { r: 10, col: '#d9c9a8' });
          }
        }
      }
    });

    // groups
    var speedBase = L.speed * (1 + (G.up.march || 0) * D.UPGRADES[1].step) *
      (G.cmdr && G.cmdr.mod.march ? 1 + G.cmdr.mod.march : 1);
    for (var i = 0; i < G.groups.length; i++) {
      var g = G.groups[i];
      if (!g.alive) continue;
      if (G.skills.horn.act > 0 && g.owner === 1) g.horn = true;
      var spd = speedBase;
      if (g.owner === 1 && G.skills.horn.act > 0) spd *= 1.4;
      if (G.mods.indexOf('slow') >= 0) spd *= 0.85;
      if (inRune(g)) spd *= 1.6;
      var dxPx = (g.tx - g.x) * L.pw, dyPx = (g.ty - g.y) * L.ph;
      var dist = Math.hypot(dxPx, dyPx);
      if (dist <= spd * dt + 4) {
        g.x = g.tx; g.y = g.ty;
        arrive(g);
      } else {
        g.x += (g.tx - g.x) * (spd * dt / dist);
        g.y += (g.ty - g.y) * (spd * dt / dist);
      }
    }

    // group vs group combat
    G.battleT += dt;
    if (G.battleT >= 0.12) {
      G.battleT -= 0.12;
      var clashR = Math.max(13, L.unitH * 0.85);
      for (var a = 0; a < G.groups.length; a++) {
        var ga = G.groups[a];
        if (!ga.alive) continue;
        for (var b = a + 1; b < G.groups.length; b++) {
          var gb = G.groups[b];
          if (!gb.alive || gb.owner === ga.owner) continue;
          var pa = groupPx(ga), pb = groupPx(gb);
          if (Math.hypot(pa.x - pb.x, pa.y - pb.y) > clashR) continue;
          var dA = Math.max(1, Math.round(gb.n * 0.085 * atk(gb)));
          var dB = Math.max(1, Math.round(ga.n * 0.085 * atk(ga)));
          damageGroup(ga, dA, gb.owner);
          damageGroup(gb, dB, ga.owner);
          var mx = (ga.x + gb.x) / 2, my = (ga.y + gb.y) / 2;
          E.fx('spark', mx, my, 0.3, { r: 5, col: '#ffe9b8' });
          if (G.clickT <= 0) { E.event('clash', {}); G.clickT = 0.26; }
        }
      }
      if (G.clickT > 0) G.clickT -= 1;
      G.groups = G.groups.filter(function (g) { return g.alive; });
    }

    // turret shots
    for (var s = 0; s < G.shots.length; s++) {
      var sh = G.shots[s];
      sh.life -= dt;
      var p = groupPx(sh.target || { x: sh.tx, y: sh.ty });
      var stx = p.x, sty = p.y;
      var sx = L.px + sh.x * L.pw, sy = L.py + sh.y * L.ph;
      var ddx = stx - sx, ddy = sty - sy, dl = Math.hypot(ddx, ddy) || 1;
      var mv = 520 * dt;
      sh.x += (ddx / dl) * mv / L.pw;
      sh.y += (ddy / dl) * mv / L.ph;
      if (dl < 14 || sh.life <= 0) {
        var tgt = sh.target;
        if (tgt && tgt.alive) {
          damageGroup(tgt, sh.dmg, sh.owner || 0, 'turret');
          E.fx('puff', tgt.x, tgt.y, 0.3, { r: 10, col: '#e2d2b4' });
        }
        G.shots.splice(s--, 1);
      }
    }

    // bombard shells
    for (var q = 0; q < G.shells.length; q++) {
      var shl = G.shells[q];
      shl.life -= dt;
      if (shl.life <= 0) {
        var rad = Math.min(L.pw, L.ph) * 0.19 * (G.cmdr && G.cmdr.mod.bombR ? 1 + G.cmdr.mod.bombR : 1);
        var bombMul = 1 + (G.up.bomb || 0) * D.UPGRADES[4].step;
        if (G.mods.indexOf('blast') >= 0) bombMul *= 1.6;
        if (G.cmdr && G.cmdr.mod.bomb) bombMul *= 1 + G.cmdr.mod.bomb;
        var dmg = 10 * bombMul;
        var hitAny = false;
        G.groups.forEach(function (gr) {
          if (gr.owner === 1) return;
          var gp = groupPx(gr);
          var cx = L.px + shl.x * L.pw, cy = L.py + shl.y * L.ph;
          if (Math.hypot(gp.x - cx, gp.y - cy) < rad) { damageGroup(gr, dmg, 1, 'bomb'); hitAny = true; }
        });
        G.nodes.forEach(function (n) {
          if (n.owner === 1) return;
          var cx = L.px + shl.x * L.pw, cy = L.py + shl.y * L.ph;
          var np = R.nodePos(n);
          if (Math.hypot(np.x - cx, np.y - cy) < rad + np.r * 0.6) { damageNode(n, 14 * bombMul); hitAny = true; }
        });
        E.fx('ring', shl.x, shl.y, 0.55, { r: rad * 0.9, col: '#ffb15e' });
        E.fx('puff', shl.x, shl.y, 0.6, { r: rad * 0.6, col: '#cbb89a' });
        E.shake(2.2);
        E.event('bombHit', { hit: hitAny });
        G.shells.splice(q--, 1);
        checkEnd();
      }
    }

    // AI
    Object.keys(G.ai).forEach(function (f) { aiStep(+f, dt); });

    // fx
    for (var k = 0; k < G.fx.length; k++) {
      G.fx[k].t += dt;
      if (G.fx[k].t >= G.fx[k].dur) G.fx.splice(k--, 1);
    }

    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
    checkEnd();
  };

  E.targetsOf = function (fac) {
    if (!G) return [];
    return G.nodes.filter(function (n) { return n.owner !== fac; });
  };
  E.nodePx = function (n) { return R.nodePos(n); };

  E.state = function () {
    if (!G) return null;
    return {
      t: G.t, running: G.running, over: G.over, ratio: G.ratio,
      nodes: G.nodes.map(function (n) {
        return { id: n.id, owner: n.owner, units: Math.round(n.units), level: n.level, type: n.type, x: n.x, y: n.y, ruin: n.ruin };
      }),
      groups: G.groups.map(function (g) { return { owner: g.owner, n: g.n, x: g.x, y: g.y, tx: g.tx, ty: g.ty }; }),
      skills: { horn: G.skills.horn.cd, hornAct: G.skills.horn.act, bomb: G.skills.bomb.cd },
      kills: G.kills, captured: G.captured, lost: G.lost,
      sel: G.sel.length, hover: G.hover ? G.hover.id : null,
      menu: G.menu ? G.menu.node.id : null, armed: G.armed,
      mode: G.mode, stage: G.stage.id, round: G.round || 0,
      cmdr: G.cmdr ? G.cmdr.key : '',
      press: G.press
    };
  };
  E.raw = function () { return G; };
  E.setG = function (g) { G = g; E.G = g; };

  window.TF = E;
})();
