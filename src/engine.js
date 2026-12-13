/* ==== TINY FRONT · engine ==== */
(function () {
  'use strict';
  var D = window.TFDATA;
  var R = window.TFR;

  var AIP = {
    easy: { tick: 2.1, sendAt: 30, ratio: 0.45, growth: 0.85, upg: false, focus: false, keep: 0.62, maxSend: 1, split: 0 },
    normal: { tick: 1.25, sendAt: 16, ratio: 0.55, growth: 1.0, upg: true, focus: false, keep: 0.44, maxSend: 1, split: 0.45 },
    hard: { tick: 0.95, sendAt: 11, ratio: 0.6, growth: 1.1, upg: true, focus: true, keep: 0.36, maxSend: 2, split: 1 }
  };

  /* Commander personalities. Each one bends the difficulty preset into a different
     opponent you can read and counter: all-out attacker, dug-in defender, or feinter. */
  var PERS = {
    aggr: { tick: 0.86, ratio: 1.08, keep: 0.58, upg: 0.6, focus: true, march: 1.08, wave: 33, need: 1.0, flank: 0.30, split: 1.0 },
    turtle: { tick: 1.16, ratio: 0.94, keep: 1.26, upg: 1.8, focus: false, march: 1.0, wave: 0, need: 1.14, flank: 0.18, def: 1.08, split: 0.55 },
    feint: { tick: 0.96, ratio: 1.0, keep: 0.92, upg: 1.4, focus: false, march: 1.02, wave: 46, need: 1.02, flank: 1.0, feint: true, split: 1.15 }
  };
  var PKEYS = ['aggr', 'turtle', 'feint'];
  function mkAI(diffKey, pKey) {
    var b = AIP[diffKey] || AIP.normal, p = PERS[pKey] || PERS.aggr;
    return {
      key: pKey, tick: b.tick * p.tick, sendAt: b.sendAt, ratio: Math.min(0.78, b.ratio * p.ratio),
      growth: b.growth, upg: p.upg > 1 ? true : p.upg < 1 ? false : b.upg,
      focus: p.focus || b.focus, keep: Math.min(0.66, b.keep * p.keep), maxSend: b.maxSend,
      march: p.march || 1, wave: p.wave || 0, need: p.need || 1, flank: p.flank || 0,
      feint: !!p.feint, def: p.def || 1, upgRate: 0.35 * (p.upg || 1),
      split: Math.min(1.2, (b.split || 0) * (p.split == null ? 1 : p.split))
    };
  }
  function pickPersona(seed, fac) {
    var rnd = D.mulberry32(((seed || 1) * 977 + fac * 7919) >>> 0);
    return PKEYS[Math.floor(rnd() * PKEYS.length)];
  }

  /* Special outposts: battlefield-only sites that make capturing them a priority. */
  var SP = {
    gunRateLv: [0, 3.2, 2.95, 2.7], gunRange: 0.50, gunDmg: 7, gunDmgLv: 2.4, gunRadius: 0.12,
    depotRange: 0.32, depotBoost: 0.4, depotMax: 0.8,
    watchRange: 0.34, watchDef: 0.18, watchMax: 0.36, watchSlow: 0.15, watchSlowMax: 0.30
  };

  var G = null;
  var E = {};
  E.SP = SP;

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
      ai: {}, aiP: {}, aiT: {}, aiWaveT: {}, feintAt: {}, aiLastHit: {}, aiSplitT: {},
      stats: opts.stats || null, threeWay: false, coach: null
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
      var pk = (stage.p && stage.p[f]) || pickPersona(g.seed, +f);
      g.ai[f] = mkAI(stage.ai[f], pk);
      g.aiP[f] = pk;
      g.aiT[f] = 1.2 + Math.random() * 0.6;
      g.aiWaveT[f] = (g.ai[f].wave || 0) * (0.7 + Math.random() * 0.4);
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
      if (isPlayer && count > 1) {
        E.event(count >= 3 ? 'assault' : 'multi', { count: count, n: sent });
        if (count >= 3) {
          E.fx('text', target.x, target.y - 0.07, 0.95, { text: count + '거점 일제 돌격', col: '#ffe1a0', size: 18 });
          E.fx('impact', target.x, target.y, 0.6, { r: 26, col: '#ffe1a0', col2: '#ffe9b8', size: sent });
          target.hitT = Math.max(target.hitT, 0.18);
          E.shake(1.3);
        }
      }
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
    if (n.type >= 4) return false;          // battlefield-only sites are torn down, not rebuilt
    if (n.units < typeCostOf()) return false;
    n.units -= typeCostOf();
    n.type = type;
    n.hitT = 0.4;
    E.fx('ring', n.x, n.y, 0.5, { r: 30, col: '#ffe6a3' });
    E.event('build', { node: n, type: type });
    return true;
  };

  /* A special outpost can be torn down into a normal building for a price.
     Its battlefield effect ends for good, but the player is no longer stuck with
     a watchtower or battery sitting on a spot they need for production. */
  function demoCostOf() {
    var c = D.DEMOCOST;
    if (G.cmdr && G.cmdr.mod.typeCost) c = Math.ceil(c * G.cmdr.mod.typeCost);
    return c;
  }
  E.demoCostOf = demoCostOf;

  E.demolish = function (n, type) {
    if (!G || !G.running || n.owner !== 1 || n.type < 4) return false;
    var nt = type == null ? 0 : type | 0;
    if (nt < 0 || nt > 3) return false;
    if (n.units < demoCostOf()) return false;
    var prev = n.type;
    n.units -= demoCostOf();
    n.type = nt;
    n.hitT = 0.5;
    n.plant = 0;
    E.fx('puff', n.x, n.y, 0.6, { r: 30, col: '#e6d6bc' });
    E.fx('shards', n.x, n.y, 0.7, { r: 24, col: '#b98b55', col2: '#efe0c2' });
    E.fx('text', n.x, n.y - 0.07, 0.9, { text: '철거', col: '#ffe1a0', size: 16 });
    E.event('demolish', { node: n, prev: prev, type: nt });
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
      r: o.r || 26, col: o.col || '#ffe6a3', col2: o.col2 || '', text: o.text || '', size: o.size || 16,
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

  /* supply depot: friendly outposts inside its radius produce faster */
  function depotBoost(n) {
    var bonus = 0;
    for (var i = 0; i < G.nodes.length; i++) {
      var o = G.nodes[i];
      if (o === n || o.owner !== n.owner || o.type !== 5) continue;
      if (Math.hypot(o.x - n.x, o.y - n.y) <= SP.depotRange) bonus += SP.depotBoost;
    }
    return Math.min(SP.depotMax, bonus);
  }

  /* watchtower: shields friendly outposts in its radius */
  function watchShield(n) {
    var bonus = 0;
    for (var i = 0; i < G.nodes.length; i++) {
      var o = G.nodes[i];
      if (o === n || o.owner !== n.owner || o.type !== 6) continue;
      if (Math.hypot(o.x - n.x, o.y - n.y) <= SP.watchRange) bonus += SP.watchDef;
    }
    return Math.min(SP.watchMax, bonus);
  }

  /* watchtower: enemy columns crossing its radius march slower */
  function watchSlow(g) {
    var slow = 0;
    var px = groupPx(g);
    for (var i = 0; i < G.nodes.length; i++) {
      var o = G.nodes[i];
      if (o.type !== 6 || o.owner === 0 || o.owner === g.owner) continue;
      var p = R.nodePos(o);
      if (Math.hypot(p.x - px.x, p.y - px.y) <= R.lay.minDim * SP.watchRange) slow += SP.watchSlow;
    }
    return Math.min(SP.watchSlowMax, slow);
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
    m *= 1 + depotBoost(n);
    return m;
  }
  E.growthOf = growthOf;
  E.defOf = defMult;
  E.slowOf = watchSlow;

  function defMult(n) {
    var m = 1;
    if (n.owner !== 0) m *= 1 + forgeCount(n.owner) * 0.15 * (G.mods.indexOf('forge') >= 0 ? 2 : 1);
    if (n.owner === 1) {
      m *= 1 + (G.up.def || 0) * D.UPGRADES[3].step;
      if (G.cmdr && G.cmdr.mod.def) m *= 1 + G.cmdr.mod.def;
    }
    if (n.owner !== 0) m *= 1 + watchShield(n);
    if (n.owner !== 1 && G.ai[n.owner] && G.ai[n.owner].def) m *= G.ai[n.owner].def;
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
      n.plant = 0.5;
      E.fx('flash', n.x, n.y, 0.42, { r: 42, col: '#fff6dc' });
      E.fx('impact', n.x, n.y, 0.62, { r: 32, col: '#fff1cc',
        col2: D.FCOL[g.owner] ? D.FCOL[g.owner].main : '#c79a5e', size: 22 });
      E.fx('ring', n.x, n.y, 0.72, { r: 54, col: D.FCOL[g.owner].main });
      E.fx('puff', n.x, n.y, 0.5, { r: 26, col: '#eadcc0' });
      E.fx('shards', n.x, n.y, 0.8, { r: 34, col: D.FCOL[g.owner].main, col2: D.FCOL[g.owner].light });
      if (g.owner === 1) {
        G.captured++;
        E.shake(2.4);
        E.fx('text', n.x, n.y - 0.135, 1.05, { text: '점령', col: '#fff0c4', size: 20 });
        E.event('capture', { node: n, prev: prev, type: n.type, special: n.type >= 4 });
        if (n.type === 3 && G.stats) G.stats.forgeCaptures = (G.stats.forgeCaptures || 0) + 1;
        if (n.type >= 4 && G.stats) G.stats.spCaptures = (G.stats.spCaptures || 0) + 1;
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
      cmdr: G.cmdr ? G.cmdr.key : '',
      foes: Object.keys(G.ai).map(function (f) {
        var fac = +f, pk = G.aiP[fac], pe = D.PERSONAS[pk];
        return {
          fac: fac, name: (D.FOES[fac] && D.FOES[fac].name) || '적', img: (D.FOES[fac] && D.FOES[fac].img) || '',
          persona: pk, pName: pe ? pe.name : '', pDesc: pe ? pe.desc : ''
        };
      }),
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
  /* Enemy command: difficulty preset + commander personality. */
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
      var keepPct = own.length === 1 ? 0.6 : enemyNear ? P.keep : Math.min(0.42, P.keep * 0.6);
      var keep = Math.max(8, Math.ceil(n.units * keepPct));
      availOf[n.id] = Math.max(0, Math.floor((n.units - keep) * P.ratio));
    });
    var totalAvail = own.reduce(function (s2, n) { return s2 + availOf[n.id]; }, 0);
    if (totalAvail < 10) return;

    // mass of the enemy (us) side, used to judge the flank
    var pcx = 0, pcy = 0, pn = 0;
    G.nodes.forEach(function (o) { if (o.owner !== fac && o.owner !== 0) { pcx += o.x; pcy += o.y; pn++; } });
    if (pn) { pcx /= pn; pcy /= pn; }

    /* --- 1. feint: the bait marched last tick, now the real blow lands --- */
    var ft = G.feintAt[fac];
    if (ft && G.t >= ft.due) {
      G.feintAt[fac] = null;
      var real = G.nodes[ft.id];
      if (real && real.owner !== fac) {
        var launchedF = 0;
        own.slice().sort(function (a, b) { return availOf[b.id] - availOf[a.id]; }).forEach(function (src) {
          var send = Math.min(availOf[src.id], Math.floor(availOf[src.id] * 0.9));
          if (send < 5) return;
          src.units -= send;
          G.groups.push(mkGroup(fac, send, src, real));
          launchedF += send;
        });
        if (launchedF > 0) {
          E.event('aiFeint', { by: fac, n: launchedF });
          return;
        }
      }
    }

    /* --- 2. all-out wave: every so often the whole line surges at one point --- */
    if (P.wave && G.t > 40 && (G.aiWaveT[fac] || 0) <= G.t) {
      G.aiWaveT[fac] = G.t + P.wave * (0.85 + Math.random() * 0.3);
      var wTarget = null, wS = -1e9;
      targets.forEach(function (t) {
        if (t.owner === 0) return;
        var prod = (t.type === 1 ? 10 : t.type === 3 ? 9 : t.type >= 4 ? 13 : 4) + (t.ruin ? 6 : 0);
        var d = Math.hypot(t.x - pcx, (t.y - pcy) * (R.lay.ph / R.lay.pw));
        var sc = prod + (14 - t.units * 0.25) + d * 6;
        if (sc > wS) { wS = sc; wTarget = t; }
      });
      if (wTarget) {
        var wl = 0;
        own.forEach(function (src2) {
          if (src2 === wTarget) return;
          var send2 = Math.max(0, Math.floor(src2.units * 0.72) - 4);
          if (send2 < 5) return;
          src2.units -= send2;
          G.groups.push(mkGroup(fac, send2, src2, wTarget));
          wl += send2;
        });
        if (wl > 0) {
          E.event('aiWave', { by: fac, n: wl, target: wTarget.id });
          return;
        }
      }
    }

    /* --- 3. decisive push (with flanking judgement) --- */
    var best = null, bestS = -1e9;
    for (var j = 0; j < targets.length; j++) {
      var t = targets[j];
      var def = t.units * defMult(t);
      if (totalAvail <= def * P.need + 2) continue;
      var d = Math.hypot(t.x - pcx, (t.y - pcy) * (R.lay.ph / R.lay.pw));
      var s = 20 - d * 20 - t.units * 0.55;
      if (t.owner === 0) s += 12;
      if (t.type === 1) s += 8;
      if (t.type === 3) s += 9;
      if (t.type === 4) s += 16;          // a battery is worth a detour
      else if (t.type === 5) s += 12;
      else if (t.type === 6) s += 9;
      if (t.ruin) s += 8;
      if (t.owner === 1 && P.focus) s += 16;
      if (t.owner === 3) s += 5;
      // flank: hit the far, thin, productive side instead of the wall in front
      if (P.flank && t.owner !== 0) {
        s += d * 16 * P.flank;
        if (t.units < totalAvail * 0.45) s += 10 * P.flank;
        if (t.type === 1 || t.type === 3 || t.type >= 4) s += 6 * P.flank;
      }
      if (s > bestS) { bestS = s; best = t; }
    }
    var pushed = false;
    var usedSrc = {};
    if (best) {
      var need = Math.ceil(best.units * defMult(best) * 1.12 * P.need) + 3;
      var donors = own.slice().sort(function (a, b) { return availOf[b.id] - availOf[a.id]; });
      var launched = 0;
      for (var i = 0; i < donors.length && launched < need; i++) {
        var src = donors[i];
        var send = Math.min(availOf[src.id], need - launched);
        if (send < 4) continue;
        src.units -= send;
        usedSrc[src.id] = 1;
        G.groups.push(mkGroup(fac, send, src, best));
        launched += send;
      }
      pushed = launched > 0;
    }

    /* --- 3b. second front: while the main body is pinned on one axis, a column from
       a garrison that stayed home opens the flank or takes a special site. Two columns
       marching on different lanes is what makes the front read as several fights. --- */
    if (pushed && P.split > 0 && G.t > (G.aiSplitT[fac] || 0) && Math.random() < Math.min(0.92, 0.85 * P.split)) {
      var side = null, sideFrom = null, sideSend = 0, sideS = -1e9;
      own.forEach(function (s3) {
        if (usedSrc[s3.id]) return;
        var spare3 = Math.floor(s3.units - Math.max(8, s3.units * 0.42));
        if (spare3 < (own.length >= 3 ? 6 : 20)) return;   // a lone pair needs a real reserve to split
        targets.forEach(function (t6) {
          if (t6 === best) return;
          var d6 = Math.hypot(t6.x - s3.x, (t6.y - s3.y) * (R.lay.ph / R.lay.pw));
          if (d6 > 0.62) return;                       // has to land before the main fight ends
          var need6 = Math.ceil(t6.units * defMult(t6) * 1.05) + 2;
          if (need6 > spare3 * 0.92) return;
          var lane = Math.abs(t6.y - best.y);          // a different lane is a real second front
          var s6 = 20 - d6 * 22 - need6 * 0.4 + lane * 34 +
            (t6.owner === 0 ? 8 : 0) + (t6.type >= 4 ? 14 : 0) + (t6.ruin ? 6 : 0) + (t6.owner === 1 ? 4 : 0);
          if (s6 > sideS) { sideS = s6; side = t6; sideFrom = s3; sideSend = Math.min(spare3, need6 + 3); }
        });
      });
      if (side && sideFrom) {
        sideFrom.units -= sideSend;
        G.groups.push(mkGroup(fac, sideSend, sideFrom, side));
        G.aiSplit = (G.aiSplit || 0) + 1;
        G.aiSplitT[fac] = G.t + 3.5;
        G.aiFronts = { main: best.id, side: side.id, sideN: sideSend };
        E.event('aiSplit', { by: fac, main: best.id, side: side.id, n: sideSend });
      }
    }

    /* --- 4. relief: a garrison answers an incoming army that would break it --- */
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

    /* --- 5. feint setup: poke a thin far node, then hit what it leaves open --- */
    if (P.feint && !pushed && !G.feintAt[fac] && G.t > 8 && Math.random() < 0.6) {
      var bait = null, baitFrom = null, baitSend = 0, baitS = -1e9;
      own.forEach(function (src3) {
        var spare = availOf[src3.id];
        if (spare < 8) return;
        targets.forEach(function (t4) {
          if (t4.owner !== 1) return;
          var d4 = Math.hypot(t4.x - src3.x, (t4.y - src3.y) * (R.lay.ph / R.lay.pw));
          var sc = d4 * 18 - t4.units * 0.5 + (t4.type === 1 || t4.type === 3 ? 6 : 0);
          if (sc > baitS) { baitS = sc; bait = t4; baitFrom = src3; baitSend = Math.max(5, Math.ceil(t4.units * defMult(t4) * 0.5) + 2); }
        });
      });
      if (bait && baitFrom) {
        var bs = Math.min(availOf[baitFrom.id], baitSend);
        if (bs >= 5) {
          baitFrom.units -= bs;
          G.groups.push(mkGroup(fac, bs, baitFrom, bait));
          // the real target: the most valuable enemy outpost that is not the bait
          var realT = null, rS = -1e9;
          targets.forEach(function (t5) {
            if (t5 === bait || t5.owner !== 1) return;
            var prod = t5.type === 1 ? 10 : t5.type === 3 ? 9 : t5.type >= 4 ? 12 : 4;
            var sc = prod - t5.units * 0.3 + Math.hypot(t5.x - bait.x, t5.y - bait.y) * 12;
            if (sc > rS) { rS = sc; realT = t5; }
          });
          if (realT) G.feintAt[fac] = { due: G.t + 2.3, id: realT.id };
          return;
        }
      }
    }

    /* --- 6. harass: pester weakly held / empty / ruin nodes so the front never idles.
       When the main push is stuck, two columns go at once on different lanes. --- */
    function pickRaid(raided, raidedT) {
      var pick = null, pickS = -1e9;
      own.forEach(function (src2) {
        if (raided[src2.id]) return;
        var keep2 = Math.max(8, Math.ceil(src2.units * 0.5));
        var spare = Math.floor(src2.units - keep2);
        if (spare < 6) return;
        targets.forEach(function (t3) {
          if (raidedT[t3.id]) return;
          var need2 = Math.ceil(t3.units * defMult(t3) * 1.05) + 2;
          if (need2 > spare) return;
          var d3 = Math.hypot(t3.x - src2.x, (t3.y - src2.y) * (R.lay.ph / R.lay.pw));
          var sc = 18 - d3 * 26 - need2 * 0.3 + (t3.owner === 0 ? 10 : 0) + (t3.ruin ? 12 : 0) +
            (t3.units < 8 ? 8 : 0) + (t3.type === 1 || t3.type === 3 ? 5 : 0) +
            (t3.type >= 4 ? 8 : 0);
          if (sc > pickS) { pickS = sc; pick = { src: src2, tgt: t3, send: Math.min(spare, need2 + 3) }; }
        });
      });
      return pick;
    }
    if (!pushed && (P.tick < 1.2 || Math.random() < 0.55)) {
      var raided = {}, raidedT = {};
      var raids = (P.split > 0 && own.length >= 3 && Math.random() < 0.75 * P.split) ? 2 : 1;
      for (var ri = 0; ri < raids; ri++) {
        var pick = pickRaid(raided, raidedT);
        if (!pick) break;
        pick.src.units -= pick.send;
        G.groups.push(mkGroup(fac, pick.send, pick.src, pick.tgt));
        raided[pick.src.id] = 1; raidedT[pick.tgt.id] = 1;
      }
    }

    /* --- 7. upgrade (defenders invest more, attackers only when rich) --- */
    if (P.upg) {
      var vet = G.mods.indexOf('veteran') >= 0 ? 0.5 : 1;
      own.forEach(function (o) {
        if (o.level < 3 && o.units > D.UPCOST[o.level] * vet + 18 && Math.random() < Math.min(0.8, P.upgRate)) {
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
      if (n.plant > 0) n.plant = Math.max(0, n.plant - dt);
      if (n.units < cap(n)) n.units = Math.min(cap(n), n.units + growthOf(n) * dt);
      if (n.type === 4 && n.owner !== 0) {
        // siege battery: lobs heavy shells at the nearest enemy column in range
        n.gunT = (n.gunT == null ? 0.9 : n.gunT) - dt;
        if (n.gunT <= 0) {
          // an unmanned emplacement reloads slowly; capturing it doubles its worth
          n.gunT = (SP.gunRateLv[Math.max(1, Math.min(3, n.level))] || 3.2) * (n.owner === 0 ? 1.6 : 1);
          var fromG = R.nodePos(n);
          var reachG = L.minDim * (SP.gunRange + (n.level - 1) * 0.025) *
            (n.owner === 1 && G.cmdr && G.cmdr.mod.turretRange ? 1 + G.cmdr.mod.turretRange : 1);
          var bestG = null, bdG = reachG;
          G.groups.forEach(function (g2) {
            if (g2.owner === n.owner) return;
            var p2 = groupPx(g2);
            var d2 = Math.hypot(p2.x - fromG.x, p2.y - fromG.y);
            if (d2 < bdG) { bdG = d2; bestG = g2; }
          });
          var tx = null, ty = null;
          if (bestG) { tx = bestG.x; ty = bestG.y; }
          // a battery is an anti-column weapon: it fires at marching troops, not at walls
          if (tx != null) {
            G.shells.push({
              x: tx, y: ty, sx: n.x, sy: n.y, life: 1.1, max: 1.1, hop: 1, gun: true,
              owner: n.owner, dmg: SP.gunDmg + SP.gunDmgLv * n.level, radius: SP.gunRadius
            });
            E.fx('puff', n.x, n.y, 0.32, { r: 12, col: '#d9c9a8' });
            E.event('gunFire', { node: n });
          }
        }
      }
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
    var clashR = Math.max(13, L.unitH * 0.85);
    for (var i = 0; i < G.groups.length; i++) {
      var g = G.groups[i];
      if (!g.alive) continue;
      if (G.skills.horn.act > 0 && g.owner === 1) g.horn = true;
      var spd = speedBase;
      if (g.owner === 1 && G.skills.horn.act > 0) spd *= 1.4;
      if (g.owner !== 1 && G.ai[g.owner] && G.ai[g.owner].march) spd *= G.ai[g.owner].march;
      if (G.mods.indexOf('slow') >= 0) spd *= 0.85;
      if (inRune(g)) spd *= 1.6;
      var wSlow = watchSlow(g);
      if (wSlow) spd *= (1 - wSlow);
      if (wSlow && !G.slowSeen) { G.slowSeen = true; E.event('slowed', { n: g.n, by: g.owner }); }
      // A column that has met an enemy column fights where it stands instead of
      // sliding through it: the front line holds and grinds, then breaks.
      var engaged = false;
      var gp0 = groupPx(g);
      for (var ei = 0; ei < G.groups.length; ei++) {
        var en = G.groups[ei];
        if (en === g || !en.alive || en.owner === g.owner) continue;
        var ep = groupPx(en);
        if (Math.hypot(gp0.x - ep.x, gp0.y - ep.y) <= clashR) { engaged = true; break; }
      }
      // Melee holds the line: both columns slow to a grind and keep arm's length
      // (the positional hold below), so they push and shove instead of walking through.
      if (engaged) spd *= 0.55;
      g.engaged = engaged;
      var dxPx = (g.tx - g.x) * L.pw, dyPx = (g.ty - g.y) * L.ph;
      var dist = Math.hypot(dxPx, dyPx);
      if (dist <= spd * dt + 4) {
        g.x = g.tx; g.y = g.ty;
        arrive(g);
      } else {
        var nxp = g.x + (g.tx - g.x) * (spd * dt / dist);
        var nyp = g.y + (g.ty - g.y) * (spd * dt / dist);
        if (engaged) {
          var holdPx = clashR * 1.05;
          var nxpx = L.px + nxp * L.pw, nypx = L.py + nyp * L.ph;
          for (var hi = 0; hi < G.groups.length; hi++) {
            var hn = G.groups[hi];
            if (hn === g || !hn.alive || hn.owner === g.owner) continue;
            var hp2 = groupPx(hn);
            if (Math.hypot(nxpx - hp2.x, nypx - hp2.y) < holdPx) { nxp = g.x; nyp = g.y; break; }
          }
        }
        g.x = nxp; g.y = nyp;
      }
    }

    // group vs group combat
    G.battleT += dt;
    if (G.battleT >= 0.12) {
      G.battleT -= 0.12;
      for (var a = 0; a < G.groups.length; a++) {
        var ga = G.groups[a];
        if (!ga.alive) continue;
        for (var b = a + 1; b < G.groups.length; b++) {
          var gb = G.groups[b];
          if (!gb.alive || gb.owner === ga.owner) continue;
          var pa = groupPx(ga), pb = groupPx(gb);
          var pdist = Math.hypot(pa.x - pb.x, pa.y - pb.y);
          if (pdist > clashR) continue;
          var dA = Math.max(1, Math.round(gb.n * 0.085 * atk(gb)));
          var dB = Math.max(1, Math.round(ga.n * 0.085 * atk(ga)));
          damageGroup(ga, dA, gb.owner);
          damageGroup(gb, dB, ga.owner);
          var mx = (ga.x + gb.x) / 2, my = (ga.y + gb.y) / 2;
          // the weaker column gives ground: the clash visibly pushes toward one side
          if (pdist > 0.5 && pdist <= clashR * 1.25) {
            var ux = (pb.x - pa.x) / pdist, uy = (pb.y - pa.y) / pdist;
            var shove = Math.min(2.2, 1.4 * Math.abs(ga.n - gb.n) / Math.max(6, Math.min(ga.n, gb.n) + 6) + 0.5);
            if (ga.n < gb.n) { ga.x -= ux * shove / L.pw; ga.y -= uy * shove / L.ph; }
            else if (gb.n < ga.n) { gb.x += ux * shove / L.pw; gb.y += uy * shove / L.ph; }
          }
          var heavy = Math.min(ga.n, gb.n);
          var sparkling = (ga.fxT || 0) <= G.t;
          if (sparkling) {
            ga.fxT = G.t + 0.26;
            E.fx('impact', mx, my, heavy >= 14 ? 0.5 : 0.36, {
              r: heavy >= 14 ? 22 : 14,
              col: D.FCOL[gb.owner] ? D.FCOL[gb.owner].light : '#ffe9b8',
              col2: D.FCOL[ga.owner] ? D.FCOL[ga.owner].light : '#f2e2bc',
              size: heavy
            });
            E.fx('spark', mx, my, 0.3, { r: 6 + Math.min(10, heavy * 0.25), col: '#ffe9b8' });
          }
          // a big head-on collision thumps the table once in a while, not every tick
          if (heavy >= 18 && G.t > ((G.clashShakeT) || 0)) {
            G.clashShakeT = G.t + 1.7;
            E.shake(1.15);
            E.event('clashBig', { n: heavy });
          }
          if (G.clickT <= 0) { E.event('clash', { n: heavy }); G.clickT = 0.26; }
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

    // bombard shells (player skill and siege-battery fire share the arc)
    for (var q = 0; q < G.shells.length; q++) {
      var shl = G.shells[q];
      shl.life -= dt;
      if (shl.life <= 0) {
        var rad = Math.min(L.pw, L.ph) * (shl.gun ? 0.13 : 0.19) * (G.cmdr && G.cmdr.mod.bombR ? 1 + G.cmdr.mod.bombR : 1);
        var bombMul = 1 + (G.up.bomb || 0) * D.UPGRADES[4].step;
        if (G.mods.indexOf('blast') >= 0) bombMul *= 1.6;
        if (G.cmdr && G.cmdr.mod.bomb) bombMul *= 1 + G.cmdr.mod.bomb;
        var dmg = shl.gun ? shl.dmg * (shl.owner === 1 ? 1 + (G.up.bomb || 0) * 0.06 : 1) : 10 * bombMul;
        var nodeDmg = shl.gun ? dmg * 0.7 : 14 * bombMul;
        var hitAny = false;
        var cx = L.px + shl.x * L.pw, cy = L.py + shl.y * L.ph;
        G.groups.forEach(function (gr) {
          if (gr.owner === shl.owner) return;
          var gp = groupPx(gr);
          if (Math.hypot(gp.x - cx, gp.y - cy) < rad) { damageGroup(gr, dmg, shl.owner, shl.owner === 1 ? 'bomb' : 'turret'); hitAny = true; }
        });
        G.nodes.forEach(function (n) {
          if (n.owner === shl.owner) return;
          if (shl.owner !== 1 && n.owner === 0) return;
          var np = R.nodePos(n);
          if (Math.hypot(np.x - cx, np.y - cy) < rad + np.r * 0.6) { damageNode(n, nodeDmg); hitAny = true; }
        });
        E.fx('impact', shl.x, shl.y, 0.55, { r: rad * 1.1, col: '#ffd9a0', col2: '#ffb15e', size: 18 });
        E.fx('flash', shl.x, shl.y, 0.34, { r: rad * 1.35, col: '#ffe7b8' });
        E.fx('ring', shl.x, shl.y, 0.55, { r: rad * 0.9, col: '#ffb15e' });
        E.fx('puff', shl.x, shl.y, 0.6, { r: rad * 0.6, col: '#cbb89a' });
        E.fx('shards', shl.x, shl.y, 0.55, { r: rad * 0.7, col: '#ffb15e', col2: '#8a6039' });
        E.shake(hitAny ? 2.6 : 1.5);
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
      personas: G.aiP,
      groups: G.groups.map(function (g) { return { owner: g.owner, n: g.n, x: g.x, y: g.y, tx: g.tx, ty: g.ty, slow: watchSlow(g) }; }),
      skills: { horn: G.skills.horn.cd, hornAct: G.skills.horn.act, bomb: G.skills.bomb.cd },
      kills: G.kills, captured: G.captured, lost: G.lost,
      sel: G.sel.length, hover: G.hover ? G.hover.id : null,
      menu: G.menu ? G.menu.node.id : null, armed: G.armed,
      mode: G.mode, stage: G.stage.id, round: G.round || 0,
      cmdr: G.cmdr ? G.cmdr.key : '',
      demoCost: demoCostOf(),
      persona: G.aiP || {},
      press: G.press,
      aiSplit: G.aiSplit || 0,
      aiFronts: G.aiFronts || null,
      fronts: (function () {
        var o = {};
        G.groups.forEach(function (g) {
          var t = g.target && g.target.id;
          if (t == null) return;
          o[g.owner] = o[g.owner] || {};
          o[g.owner][t] = (o[g.owner][t] || 0) + g.n;
        });
        var c = {};
        Object.keys(o).forEach(function (k) { c[k] = Object.keys(o[k]).length; });
        return c;
      })(),
      engaged: G.groups.filter(function (g) { return g.engaged; }).length
    };
  };
  E.raw = function () { return G; };
  E.setG = function (g) { G = g; E.G = g; };

  window.TF = E;
})();
