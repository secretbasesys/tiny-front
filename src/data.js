/* ==== TINY FRONT · data ==== */
(function () {
  'use strict';

  var FCOL = {
    0: { main: '#9c9081', dark: '#6a6053', light: '#ded3bd', name: '중립' },
    1: { main: '#2f6feb', dark: '#1a469f', light: '#9dc0ff', name: '청군' },
    2: { main: '#d8403b', dark: '#8f221f', light: '#ffa196', name: '적군' },
    3: { main: '#8b5cf6', dark: '#54279e', light: '#cdb6ff', name: '보랏빛' }
  };

  var TYPES = [
    { key: 'keep', name: '성채', grow: 1, sprite: 'keep', desc: '병력을 꾸준히 모읍니다. 기본 거점.' },
    { key: 'barracks', name: '병영', grow: 1.6, sprite: 'barracks', desc: '생산이 1.6배. 공격의 발판.' },
    { key: 'turret', name: '포탑', grow: 0, sprite: 'turret', desc: '병력은 늘지 않지만 사거리 안 적 행군을 포격합니다.' },
    { key: 'forge', name: '대장간', grow: 1, sprite: 'forge', desc: '하나당 아군 전체 공격·방어 +15%.' }
  ];

  var CAPS = [0, 45, 75, 110];
  var GROW = [0, 0.78, 1.18, 1.62];
  var UPCOST = [0, 30, 55];   // L1->L2, L2->L3
  var TYPECOST = 20;

  var UPGRADES = [
    { key: 'grow', name: '생산 속도', desc: '모든 내 거점 생산 +8%', max: 5, step: 0.08 },
    { key: 'march', name: '행군 속도', desc: '내 병력 이동 +6%', max: 5, step: 0.06 },
    { key: 'start', name: '초기 병력', desc: '시작 거점 병력 +3', max: 5, step: 3 },
    { key: 'def', name: '거점 방어', desc: '내 거점 방어력 +8%', max: 5, step: 0.08 },
    { key: 'bomb', name: '포격 위력', desc: '포격 피해 +12%', max: 5, step: 0.12 }
  ];
  function upCost(lv) { return lv + 1; }

  var CONTS = [
    { name: '초원 전선', en: 'MEADOW FRONT', board: 'board_meadow', color: '#5e8f52', desc: '햇살 드는 펠트 보드. 좁은 길목과 성채 하나로 시작합니다.' },
    { name: '설원 협곡', en: 'FROST PASS', board: 'board_snow', color: '#7fa6bf', desc: '눈 덮인 나무판. 거점이 늘고 대장간과 포탑이 등장합니다.' },
    { name: '화산 요새', en: 'ASH CITADEL', board: 'board_volcano', color: '#b4552f', desc: '잿빛 슬레이트. 세 왕이 한 판에 부딪히고 요새는 두껍습니다.' }
  ];

  var CMDRS = {
    1: { name: '아렌', title: '청군 지휘관', img: 'cap_blue', line: '나팔 하나로 전선을 엽니다.' },
    2: { name: '카를', title: '붉은 장군', img: 'cap_red', line: '숫자로 밀어붙이는 정면 돌파형.' },
    3: { name: '세이', title: '보랏빛 술사', img: 'cap_purple', line: '남의 싸움에 끼어들어 이득을 봅니다.' }
  };

  var SKILLS = [
    { key: 'horn', name: '돌격 나팔', img: 'icon_horn', cd: 30, desc: '6초간 내 병력 이동 +40% · 공격 +25%.' },
    { key: 'bomb', name: '포격 지원', img: 'icon_bomb', cd: 40, desc: '지점을 찍으면 3연발 포격. 적 행군과 거점 병력을 함께 깎습니다.' }
  ];

  var MODS = [
    { key: 'rush', name: '보급 열풍', desc: '모든 거점 생산 +25%' },
    { key: 'siege', name: '철벽 수비', desc: '적 거점 방어 +30%' },
    { key: 'slow', name: '진창', desc: '행군 속도 -15%' },
    { key: 'forge', name: '대장간의 밤', desc: '대장간 공격 보너스 2배' },
    { key: 'rally', name: '북소리', desc: '나팔 쿨다운 -40%' },
    { key: 'blast', name: '포격대 증원', desc: '포격 피해 +60%' }
  ];

  /* ---- stages ---- */
  function n(x, y, owner, units, level, type, extra) {
    var o = { x: x, y: y, owner: owner || 0, units: units || 0, level: level || 1, type: type || 0 };
    if (extra) for (var k in extra) o[k] = extra[k];
    return o;
  }

  var STAGES = [
    {
      id: 1, name: '첫 행군', cont: 0, board: 'board_meadow',
      nodes: [n(.16, .50, 1, 24), n(.40, .28, 0, 10), n(.40, .72, 0, 10), n(.64, .50, 0, 12), n(.86, .50, 2, 14)],
      star2: { type: 'time', v: 80 }, star3: { type: 'hold' },
      ai: { 2: 'easy' }, ruin: [], runes: [], tip: '내 거점에서 적 거점으로 끌어 보세요.'
    },
    {
      id: 2, name: '두 갈래 길', cont: 0, board: 'board_meadow',
      nodes: [n(.14, .50, 1, 26), n(.30, .22, 1, 10), n(.48, .34, 0, 12), n(.48, .68, 0, 12), n(.66, .50, 0, 16), n(.70, .20, 0, 10), n(.86, .50, 2, 18)],
      star2: { type: 'time', v: 95 }, star3: { type: 'nodes', v: 4 },
      ai: { 2: 'easy' }, ruin: [], runes: [],
      tip: '스치며 끌면 여러 거점이 한꺼번에 밀어냅니다.'
    },
    {
      id: 3, name: '병영을 세워라', cont: 0, board: 'board_meadow',
      nodes: [n(.15, .50, 1, 30), n(.34, .26, 0, 12), n(.34, .74, 0, 12), n(.52, .50, 0, 16), n(.68, .28, 0, 14), n(.86, .50, 2, 20, 2, 1)],
      star2: { type: 'time', v: 100 }, star3: { type: 'hold' },
      ai: { 2: 'easy' }, ruin: [], runes: [],
      tip: '거점을 톡 누르면 병영으로 바꿔 생산이 1.6배가 됩니다.'
    },
    {
      id: 4, name: '구릉의 포탑', cont: 0, board: 'board_meadow',
      nodes: [n(.14, .28, 1, 24), n(.14, .72, 1, 24), n(.34, .50, 0, 12), n(.50, .20, 0, 10, 1, 2), n(.50, .80, 0, 10, 1, 2), n(.68, .50, 2, 20), n(.88, .50, 2, 16, 2)],
      star2: { type: 'time', v: 110 }, star3: { type: 'nodes', v: 4 },
      ai: { 2: 'normal' }, ruin: [], runes: [],
      tip: '포탑은 병력이 늘지 않습니다. 대신 지나가는 적을 쏩니다.'
    },
    {
      id: 5, name: '설원의 협곡', cont: 1, board: 'board_snow',
      nodes: [n(.14, .50, 1, 30), n(.32, .24, 0, 12), n(.32, .76, 0, 12), n(.50, .50, 0, 14, 1, 3), n(.68, .24, 0, 14, 1, 2), n(.68, .76, 0, 14), n(.88, .50, 2, 28, 2)],
      star2: { type: 'time', v: 115 }, star3: { type: 'hold' },
      ai: { 2: 'normal' }, ruin: [],
      runes: [{ x: .50, y: .26, r: .085 }, { x: .50, y: .74, r: .085 }],
      tip: '빛나는 룬을 지나면 행군이 1.6배 빨라집니다.'
    },
    {
      id: 6, name: '얼어붙은 대장간', cont: 1, board: 'board_snow',
      nodes: [n(.13, .50, 1, 34), n(.27, .16, 1, 20), n(.30, .84, 0, 16), n(.46, .30, 0, 18), n(.46, .70, 0, 18), n(.62, .50, 0, 20, 2, 3), n(.84, .26, 2, 20), n(.84, .74, 2, 20)],
      star2: { type: 'time', v: 125 }, star3: { type: 'nodes', v: 4 },
      ai: { 2: 'normal' }, ruin: [{ x: .46, y: .30 }], runes: [],
      tip: '대장간을 빼앗으면 아군 전체가 강해집니다.'
    },
    {
      id: 7, name: '세 갈래 깃발', cont: 1, board: 'board_snow',
      nodes: [n(.16, .50, 1, 30), n(.34, .28, 0, 12), n(.34, .72, 0, 12), n(.50, .50, 0, 20, 1, 2), n(.62, .28, 0, 12), n(.62, .72, 0, 12), n(.84, .18, 2, 24), n(.84, .82, 3, 24)],
      star2: { type: 'time', v: 130 }, star3: { type: 'hold' },
      ai: { 2: 'normal', 3: 'easy' }, ruin: [], runes: [{ x: .74, y: .50, r: .09 }],
      tip: '세 번째 세력이 있습니다. 둘이 싸울 때 밀어붙이세요.'
    },
    {
      id: 8, name: '눈보라 전선', cont: 1, board: 'board_snow',
      nodes: [n(.14, .50, 1, 34), n(.24, .22, 1, 16), n(.40, .50, 0, 20, 1, 2), n(.44, .20, 0, 16), n(.44, .80, 0, 16), n(.60, .34, 0, 18, 1, 1), n(.60, .66, 0, 18, 1, 3), n(.84, .20, 2, 28), n(.84, .80, 3, 28)],
      star2: { type: 'time', v: 140 }, star3: { type: 'nodes', v: 5 },
      ai: { 2: 'normal', 3: 'normal' }, ruin: [{ x: .44, y: .80 }],
      runes: [{ x: .30, y: .74, r: .08 }],
      tip: '유적 거점을 차지하면 병력 25명이 바로 붙습니다.'
    },
    {
      id: 9, name: '화산 요새', cont: 2, board: 'board_volcano',
      nodes: [n(.14, .46, 1, 34), n(.14, .78, 1, 16), n(.32, .26, 0, 14, 1, 2), n(.32, .72, 0, 14, 1, 2),
        n(.50, .50, 0, 20, 2, 2, { ruin: true }), n(.66, .28, 0, 16), n(.66, .74, 0, 16),
        n(.74, .50, 2, 18, 1, 1), n(.88, .50, 2, 30, 3)],
      star2: { type: 'time', v: 140 }, star3: { type: 'hold' },
      ai: { 2: 'normal' }, ruin: [{ x: .50, y: .50 }], runes: [{ x: .50, y: .74, r: .075 }],
      tip: '요새는 두껍습니다. 여러 거점에서 한꺼번에 보내세요.'
    },
    {
      id: 10, name: '잿빛 성채', cont: 2, board: 'board_volcano',
      nodes: [n(.12, .50, 1, 40), n(.26, .16, 1, 20), n(.40, .32, 0, 18, 1, 1), n(.40, .68, 0, 18, 1, 3), n(.52, .50, 0, 20, 2, 2), n(.66, .20, 0, 16, 1, 2), n(.66, .80, 0, 16, 1, 2), n(.88, .50, 2, 36, 3)],
      star2: { type: 'time', v: 150 }, star3: { type: 'nodes', v: 5 },
      ai: { 2: 'hard' }, ruin: [{ x: .40, y: .32 }, { x: .40, y: .68 }], runes: [],
      tip: '성벽 앞에서는 나팔과 포격을 함께 쓰세요.'
    },
    {
      id: 11, name: '세 왕의 회랑', cont: 2, board: 'board_volcano',
      nodes: [n(.13, .50, 1, 40), n(.22, .20, 1, 18), n(.22, .80, 1, 18), n(.38, .50, 0, 24, 2, 2), n(.46, .22, 0, 18, 1, 1), n(.46, .78, 0, 18, 1, 3), n(.68, .32, 2, 22), n(.84, .16, 2, 34, 2), n(.68, .68, 3, 22), n(.84, .84, 3, 34, 2)],
      star2: { type: 'time', v: 160 }, star3: { type: 'nodes', v: 6 },
      ai: { 2: 'hard', 3: 'normal' }, ruin: [{ x: .38, y: .50 }], runes: [{ x: .56, y: .50, r: .09 }],
      tip: '세 왕이 서로 견제합니다. 뒤통수를 노리세요.'
    },
    {
      id: 12, name: '마지막 전선', cont: 2, board: 'board_volcano',
      nodes: [n(.12, .50, 1, 44), n(.20, .22, 1, 20), n(.20, .78, 1, 20), n(.34, .50, 0, 26, 2, 2), n(.38, .20, 0, 20, 1, 1), n(.38, .80, 0, 20, 1, 3), n(.55, .50, 0, 30, 3, 2), n(.70, .28, 2, 24), n(.86, .14, 2, 36, 3), n(.70, .72, 3, 24), n(.86, .86, 3, 36, 3)],
      star2: { type: 'time', v: 175 }, star3: { type: 'nodes', v: 7 },
      ai: { 2: 'hard', 3: 'hard' }, ruin: [{ x: .38, y: .20 }, { x: .38, y: .80 }],
      runes: [{ x: .58, y: .30, r: .075 }, { x: .58, y: .70, r: .075 }],
      tip: '모든 것을 걸고 밀어붙이세요. 총력전이 열립니다.'
    }
  ];

  /* ---- achievements ---- */
  var ACHS = [
    { id: 'first', name: '첫 깃발', desc: '전장에서 승리하기', stat: 'wins', need: 1 },
    { id: 'stars10', name: '별의 수집가', desc: '별 10개 모으기', stat: 'starTotal', need: 10 },
    { id: 'three1', name: '3성의 길', desc: '3성으로 한 판 마치기', stat: 'threeStars', need: 1 },
    { id: 'three6', name: '완벽한 전선', desc: '3성 6개 배우기', stat: 'threeStars', need: 6 },
    { id: 'clear12', name: '대륙 정복자', desc: '캠페인 12스테이지 완주', stat: 'clears', need: 12 },
    { id: 'nohold', name: '무결점', desc: '거점 하나도 잃지 않고 3회 승리', stat: 'noLossWins', need: 3 },
    { id: 'multi', name: '다발 진격', desc: '멀티 스와이프로 20번 파견', stat: 'multiSends', need: 20 },
    { id: 'horn', name: '나팔수', desc: '돌격 나팔 15번 사용', stat: 'hornUses', need: 15 },
    { id: 'bomber', name: '포격 관측수', desc: '포격으로 적 100명 처치', stat: 'bombKills', need: 100 },
    { id: 'builder', name: '건축가', desc: '승급·건물 전환 25번', stat: 'builds', need: 25 },
    { id: 'forge', name: '대장간의 벗', desc: '대장간 거점 8번 점령', stat: 'forgeCaptures', need: 8 },
    { id: 'fast', name: '신속', desc: '60초 안에 승리', stat: 'fastWins', need: 1 },
    { id: 'threeway', name: '세 왕', desc: '3파전에서 3회 승리', stat: 'threeWayWins', need: 3 },
    { id: 'daily', name: '오늘의 전선', desc: '오늘의 전선에서 3회 승리', stat: 'dailyWins', need: 3 },
    { id: 'skirmish', name: '자유 대전', desc: '자유 대전에서 5회 승리', stat: 'skirmishWins', need: 5 },
    { id: 'ruin', name: '유적지기', desc: '유적 거점 6번 점령', stat: 'ruinCaptures', need: 6 }
  ];

  function blankStats() {
    var o = {};
    for (var i = 0; i < ACHS.length; i++) o[ACHS[i].stat] = 0;
    return o;
  }

  /* ---- codex ---- */
  var CODEX = [
    { sec: '거점', items: TYPES.map(function (t) { return { name: t.name, text: t.desc, img: t.sprite + '1' }; }) },
    {
      sec: '대륙', items: CONTS.map(function (c) { return { name: c.name, text: c.desc, img: c.board }; })
    },
    {
      sec: '지휘관', items: [1, 2, 3].map(function (k) {
        return { name: CMDRS[k].name + ' · ' + CMDRS[k].title, text: CMDRS[k].line, img: CMDRS[k].img };
      })
    },
    { sec: '스킬', items: SKILLS.map(function (s) { return { name: s.name, text: s.desc + ' (쿨 ' + s.cd + '초)', img: s.img }; }) },
    {
      sec: '지형 기믹', items: [
        { name: '가속 룬 길목', text: '빛나는 룬 원을 지나는 병력은 이동 속도가 1.6배가 됩니다.', img: 'icon_rune' },
        { name: '점령 보너스 유적', text: '유적이 있는 거점을 빼앗으면 병력 25명이 바로 합류합니다.', img: 'ruin' }
      ]
    }
  ];

  /* ---- rng ---- */
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  var LAYOUTS = {
    7: [[.15, .50], [.32, .22], [.32, .78], [.50, .50], [.68, .22], [.68, .78], [.85, .50]],
    9: [[.13, .50], [.28, .22], [.28, .78], [.44, .50], [.58, .20], [.58, .80], [.72, .50], [.86, .22], [.86, .78]],
    11: [[.11, .50], [.24, .20], [.24, .80], [.37, .50], [.48, .20], [.48, .80], [.60, .50], [.71, .22], [.71, .78], [.87, .34], [.87, .66]]
  };

  function skirmishMap(seed, threeWay, diff) {
    var rnd = mulberry32(seed >>> 0);
    var counts = threeWay ? [9, 11] : [7, 9, 11];
    var count = counts[Math.floor(rnd() * counts.length)];
    var base = LAYOUTS[count];
    var nodes = base.map(function (p) {
      return n(p[0], p[1], 0, 0);
    });
    // left = player, right = enemies
    var byX = nodes.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    var player = [byX[0]];
    var left2 = byX.find(function (o) { return o !== byX[0] && o.x < 0.45; });
    if (left2) player.push(left2);
    var right = byX.filter(function (o) { return o.x > 0.62; });
    right.sort(function (a, b) { return a.y - b.y; });
    var red = threeWay ? [right[0]] : [right[0]];
    var purple = threeWay ? [right[right.length - 1]] : [];
    if (right.length > 2) {
      if (threeWay) purple.push(right[right.length - 2]); else red.push(right[right.length - 1]);
    }
    var eu = diff === 'easy' ? 20 : diff === 'normal' ? 24 : 30;
    var pu = diff === 'easy' ? 24 : diff === 'normal' ? 28 : 34;
    player.forEach(function (o) { o.owner = 1; o.units = pu; });
    red.forEach(function (o) { o.owner = 2; o.units = eu; });
    purple.forEach(function (o) { o.owner = 3; o.units = eu; });
    nodes.forEach(function (o) {
      if (o.owner === 0) {
        o.units = 10 + Math.floor(rnd() * 9);
        if (rnd() < 0.35) { o.type = 1 + Math.floor(rnd() * 3); }
        if (rnd() < 0.22) { o.level = 2; }
      }
    });
    var ruins = [];
    nodes.forEach(function (o, i) { if (o.owner === 0 && rnd() < 0.25) ruins.push({ i: i }); });
    var ai = { 2: diff };
    if (threeWay) ai[3] = diff === 'hard' ? 'hard' : diff === 'normal' ? 'normal' : 'easy';
    var boards = ['board_meadow', 'board_snow', 'board_volcano'];
    var ci = Math.floor(rnd() * 3);
    return {
      id: 900, name: '자유 대전', cont: ci, board: boards[ci],
      nodes: nodes, star2: { type: 'time', v: 120 }, star3: { type: 'nodes', v: 3 },
      ai: ai, ruin: ruins, runes: [], free: true, threeWay: threeWay, diff: diff, seed: seed
    };
  }

  function pad6(v) { return ('000000' + (v >>> 0)).slice(-6); }

  function todayKey(d) {
    var t = d || new Date();
    return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2);
  }

  function dailyMap(dateStr) {
    var key = dateStr || todayKey();
    var seed = hashStr('tinyfront-' + key);
    var rnd = mulberry32(seed);
    var threeWay = rnd() < 0.45;
    var diff = rnd() < 0.34 ? 'easy' : rnd() < 0.72 ? 'normal' : 'hard';
    var m = skirmishMap(seed, threeWay, diff);
    m.id = 901; m.name = '오늘의 전선'; m.free = true; m.daily = true; m.dateStr = key;
    var a = Math.floor(rnd() * 6), b = (a + 1 + Math.floor(rnd() * 5)) % 6;
    m.mods = [MODS[a].key, MODS[b].key];
    return m;
  }

  window.TFDATA = {
    FCOL: FCOL, TYPES: TYPES, CAPS: CAPS, GROW: GROW, UPCOST: UPCOST, TYPECOST: TYPECOST,
    UPGRADES: UPGRADES, upCost: upCost, CONTS: CONTS, CMDRS: CMDRS, SKILLS: SKILLS, MODS: MODS,
    STAGES: STAGES, ACHS: ACHS, blankStats: blankStats, CODEX: CODEX,
    mulberry32: mulberry32, hashStr: hashStr, skirmishMap: skirmishMap, dailyMap: dailyMap,
    todayKey: todayKey, pad6: pad6
  };
})();
