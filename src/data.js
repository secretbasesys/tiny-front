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
    { key: 'forge', name: '대장간', grow: 1, sprite: 'forge', desc: '하나당 아군 전체 공격·방어 +15%.' },
    { key: 'gun', name: '포격 진지', grow: 0.55, sprite: 'spgun', special: true, short: '주변 적 행군 자동 포격',
      desc: '주변 적 행군을 큰 포탄으로 자동 포격합니다. 빼앗으면 사격이 내 편이 됩니다. 원하지 않으면 철거해 일반 건물로 바꿀 수 있습니다.' },
    { key: 'depot', name: '보급 창고', grow: 0.9, sprite: 'spdepot', special: true, short: '주변 거점 생산 +40%',
      desc: '반경 안 아군 거점 생산 +40%. 창고를 겹쳐 두면 더 오릅니다(최대 +80%). 철거하면 일반 건물이 됩니다.' },
    { key: 'watch', name: '감시탑', grow: 0.7, sprite: 'spwatch', special: true, short: '주변 거점 방어 +18% · 적 행군 감속',
      desc: '반경 안 아군 거점 방어 +18%, 지나가는 적 행군을 15% 늦춥니다. 철거하면 일반 건물이 됩니다.' }
  ];

  var CAPS = [0, 45, 75, 110];
  var GROW = [0, 0.78, 1.18, 1.62];
  var UPCOST = [0, 30, 55];   // L1->L2, L2->L3
  var TYPECOST = 20;
  var DEMOCOST = 30;          // tearing a battlefield-only site down into a normal building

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

  /* Player commanders: pick one before the battle. Each is a real engine modifier. */
  var CMDRS = [
    {
      key: 'leo', name: '돌격장 레오', title: '선봉 지휘관', img: 'cap_blue', accent: '#3d7ff5',
      line: '나팔이 울리면 전선이 먼저 움직입니다.',
      traits: ['행군 속도 +12%', '나팔 8초 · 공격 +35%'],
      chips: ['행군 +12%', '나팔 +35%'],
      mod: { march: 0.12, hornDur: 8, hornAtk: 0.35 }
    },
    {
      key: 'maya', name: '포병대장 마야', title: '포격 지휘관', img: 'cap_red', accent: '#d8403b',
      line: '닿지 않는 거점은 포로 닿게 합니다.',
      traits: ['포탑 사거리 +22%', '포격·포탑 피해 +30%'],
      chips: ['포탑 사거리 +22%', '포격 +30%'],
      mod: { turretRange: 0.22, turretDmg: 0.30, bomb: 0.30 }
    },
    {
      key: 'bram', name: '공병대장 브람', title: '축성 지휘관', img: 'cap_purple', accent: '#8b5cf6',
      line: '거점을 세우고 지키는 데는 그가 있습니다.',
      traits: ['생산 +12% · 거점 방어 +12%', '승급·건물 비용 -20%'],
      chips: ['생산·방어 +12%', '승급 -20%'],
      mod: { grow: 0.12, def: 0.12, upCost: 0.8, typeCost: 0.8 }
    }
  ];
  function cmdrOf(key) {
    for (var i = 0; i < CMDRS.length; i++) if (CMDRS[i].key === key) return CMDRS[i];
    return CMDRS[0];
  }
  var FOES = {
    2: { name: '카를', title: '붉은 장군', img: 'cap_red', persona: 'aggr', line: '숫자로 밀어붙이는 정면 돌파형.' },
    3: { name: '세이', title: '보랏빛 술사', img: 'cap_purple', persona: 'feint', line: '남의 싸움에 끼어들어 이득을 봅니다.' }
  };

  /* AI commander personalities: they change how the enemy side actually fights. */
  var PERSONAS = {
    aggr: { key: 'aggr', name: '공세', desc: '정면으로 크게 밀어붙입니다. 수비는 얇습니다.' },
    turtle: { key: 'turtle', name: '수성', desc: '거점을 두껍게 지키고 승급합니다. 뚫으려면 화력을 모으세요.' },
    feint: { key: 'feint', name: '양동', desc: '약한 곳을 찌르는 척하다가 빈 곳을 칩니다.' }
  };

  /* ---- map templates (7 shapes, each authored for 7 / 9 / 11 nodes) ---- */
  var TPL = [
    {
      key: 'cols', name: '두 진영',
      L: {
        7: [[.15, .50], [.32, .22], [.32, .78], [.50, .50], [.68, .22], [.68, .78], [.85, .50]],
        9: [[.13, .50], [.28, .22], [.28, .78], [.44, .50], [.58, .20], [.58, .80], [.72, .50], [.86, .22], [.86, .78]],
        11: [[.11, .50], [.24, .20], [.24, .80], [.37, .50], [.48, .20], [.48, .80], [.60, .50], [.71, .22], [.71, .78], [.87, .34], [.87, .66]]
      }
    },
    {
      key: 'zig', name: '지그재그 능선',
      L: {
        7: [[.14, .50], [.30, .68], [.30, .32], [.48, .50], [.66, .30], [.70, .70], [.86, .50]],
        9: [[.12, .50], [.26, .70], [.26, .30], [.40, .50], [.52, .24], [.52, .76], [.66, .44], [.80, .20], [.86, .66]],
        11: [[.11, .50], [.22, .70], [.22, .30], [.34, .50], [.44, .26], [.44, .74], [.56, .50], [.66, .26], [.66, .74], [.80, .40], [.88, .62]]
      }
    },
    {
      key: 'ring', name: '고리 도로',
      L: {
        7: [[.16, .50], [.30, .20], [.36, .80], [.50, .50], [.66, .18], [.72, .82], [.86, .50]],
        9: [[.13, .50], [.24, .22], [.24, .78], [.38, .50], [.50, .20], [.50, .80], [.62, .50], [.82, .26], [.82, .74]],
        11: [[.11, .50], [.22, .22], [.22, .78], [.34, .50], [.46, .18], [.46, .82], [.56, .50], [.68, .24], [.68, .76], [.84, .38], [.84, .62]]
      }
    },
    {
      key: 'cross', name: '십자 교차로',
      L: {
        7: [[.15, .50], [.31, .30], [.31, .70], [.50, .50], [.69, .28], [.69, .72], [.85, .50]],
        9: [[.13, .50], [.27, .30], [.27, .70], [.42, .50], [.50, .24], [.50, .76], [.62, .50], [.78, .30], [.84, .70]],
        11: [[.11, .50], [.22, .30], [.22, .70], [.34, .50], [.44, .22], [.44, .78], [.56, .50], [.68, .28], [.68, .72], [.84, .38], [.84, .62]]
      }
    },
    {
      key: 'delta', name: '삼각 델타',
      L: {
        7: [[.14, .34], [.14, .66], [.32, .50], [.50, .24], [.50, .76], [.72, .50], [.87, .50]],
        9: [[.12, .34], [.12, .66], [.28, .50], [.44, .24], [.44, .76], [.58, .50], [.72, .30], [.84, .44], [.84, .62]],
        11: [[.11, .34], [.11, .66], [.24, .50], [.38, .22], [.38, .78], [.50, .50], [.62, .26], [.62, .74], [.74, .44], [.86, .30], [.86, .70]]
      }
    },
    {
      key: 'lanes', name: '세 갈래 길',
      L: {
        7: [[.15, .50], [.32, .20], [.32, .50], [.32, .80], [.58, .34], [.58, .66], [.86, .50]],
        9: [[.13, .50], [.27, .18], [.27, .50], [.27, .82], [.44, .30], [.44, .70], [.58, .50], [.80, .30], [.80, .70]],
        11: [[.11, .50], [.24, .18], [.24, .50], [.24, .82], [.40, .24], [.40, .76], [.52, .50], [.66, .20], [.66, .80], [.84, .34], [.84, .66]]
      }
    },
    {
      key: 'fort', name: '쌍둥이 요새',
      L: {
        7: [[.14, .22], [.14, .78], [.34, .50], [.52, .24], [.52, .76], [.72, .50], [.88, .50]],
        9: [[.12, .20], [.12, .80], [.28, .50], [.44, .24], [.44, .76], [.58, .50], [.74, .24], [.74, .76], [.88, .50]],
        11: [[.11, .20], [.11, .80], [.26, .50], [.40, .22], [.40, .78], [.54, .50], [.68, .20], [.68, .80], [.80, .50], [.90, .34], [.90, .66]]
      }
    }
  ];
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
    { key: 'blast', name: '포격대 증원', desc: '포격 피해 +60%' },
    { key: 'swarm', name: '중립 소동', desc: '중립 거점 병력 +60%' },
    { key: 'veteran', name: '노련한 수비', desc: '적 거점 승급 비용 절반 · 2단계부터 시작' }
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
      ai: { 2: 'easy' }, p: { 2: 'aggr' }, ruin: [], runes: [], tip: '내 거점에서 적 거점으로 끌어 보세요.'
    },
    {
      id: 2, name: '두 갈래 길', cont: 0, board: 'board_meadow',
      nodes: [n(.14, .50, 1, 26), n(.30, .22, 1, 10), n(.48, .34, 0, 12), n(.48, .68, 0, 12), n(.66, .50, 0, 16), n(.70, .20, 0, 10), n(.86, .50, 2, 18)],
      star2: { type: 'time', v: 95 }, star3: { type: 'nodes', v: 4 },
      ai: { 2: 'easy' }, p: { 2: 'aggr' }, ruin: [], runes: [],
      tip: '스치며 끌면 여러 거점이 한꺼번에 밀어냅니다.'
    },
    {
      id: 3, name: '병영을 세워라', cont: 0, board: 'board_meadow',
      nodes: [n(.15, .50, 1, 30), n(.34, .26, 0, 12), n(.34, .74, 0, 12), n(.52, .50, 0, 16, 1, 5), n(.68, .28, 0, 14), n(.86, .50, 2, 20, 2, 1)],
      star2: { type: 'time', v: 100 }, star3: { type: 'hold' },
      ai: { 2: 'easy' }, p: { 2: 'turtle' }, ruin: [], runes: [],
      tip: '거점을 톡 누르면 병영으로 바꿔 생산이 1.6배가 됩니다. 가운데 보급 창고를 먹으면 주변 생산이 오릅니다.'
    },
    {
      id: 4, name: '구릉의 포탑', cont: 0, board: 'board_meadow',
      nodes: [n(.14, .28, 1, 27), n(.14, .72, 1, 27), n(.34, .50, 0, 14, 1, 4), n(.52, .18, 0, 8, 1, 2), n(.52, .82, 0, 8, 1, 2), n(.70, .50, 2, 18), n(.88, .50, 2, 15, 2)],
      star2: { type: 'time', v: 110 }, star3: { type: 'nodes', v: 4 },
      ai: { 2: 'normal' }, p: { 2: 'aggr' }, ruin: [], runes: [],
      tip: '가운데 포격 진지를 먹으면 지나가는 적 행군을 내가 포격합니다.'
    },
    {
      id: 5, name: '설원의 협곡', cont: 1, board: 'board_snow',
      nodes: [n(.14, .50, 1, 30), n(.32, .24, 0, 12), n(.32, .76, 0, 12), n(.50, .50, 0, 14, 1, 3), n(.68, .24, 0, 14, 1, 2), n(.68, .76, 0, 14, 1, 6), n(.88, .50, 2, 28, 2)],
      star2: { type: 'time', v: 115 }, star3: { type: 'hold' },
      ai: { 2: 'normal' }, p: { 2: 'turtle' }, ruin: [],
      runes: [{ x: .50, y: .26, r: .085 }, { x: .50, y: .74, r: .085 }],
      tip: '빛나는 룬을 지나면 행군이 1.6배 빨라집니다. 감시탑을 세우면 앞 거점이 단단해집니다.'
    },
    {
      id: 6, name: '얼어붙은 대장간', cont: 1, board: 'board_snow',
      nodes: [n(.13, .50, 1, 34), n(.27, .16, 1, 20), n(.30, .84, 0, 14, 1, 4), n(.46, .30, 0, 18), n(.46, .70, 0, 18), n(.62, .50, 0, 20, 2, 3), n(.84, .26, 2, 20), n(.84, .74, 2, 20)],
      star2: { type: 'time', v: 125 }, star3: { type: 'nodes', v: 4 },
      ai: { 2: 'normal' }, p: { 2: 'feint' }, ruin: [{ x: .46, y: .30 }], runes: [],
      tip: '대장간을 빼앗으면 아군 전체가 강해집니다. 남쪽 포격 진지가 대장간 길목을 지킵니다.'
    },
    {
      id: 7, name: '세 갈래 깃발', cont: 1, board: 'board_snow',
      nodes: [n(.16, .50, 1, 30), n(.34, .28, 0, 12), n(.34, .72, 0, 12), n(.50, .50, 0, 20, 1, 2), n(.62, .28, 0, 12), n(.62, .72, 0, 12, 1, 5), n(.84, .18, 2, 24), n(.84, .82, 3, 24)],
      star2: { type: 'time', v: 130 }, star3: { type: 'hold' },
      ai: { 2: 'normal', 3: 'easy' }, p: { 2: 'aggr', 3: 'feint' }, ruin: [], runes: [{ x: .74, y: .50, r: .09 }],
      tip: '세 번째 세력이 있습니다. 남쪽 보급 창고를 먹고 생산으로 앞서세요.'
    },
    {
      id: 8, name: '눈보라 전선', cont: 1, board: 'board_snow',
      nodes: [n(.14, .50, 1, 34), n(.24, .22, 1, 16), n(.40, .50, 0, 20, 1, 2), n(.44, .20, 0, 16), n(.44, .80, 0, 16), n(.60, .34, 0, 18, 1, 6), n(.60, .66, 0, 18, 1, 3), n(.84, .20, 2, 28), n(.84, .80, 3, 28)],
      star2: { type: 'time', v: 140 }, star3: { type: 'nodes', v: 5 },
      ai: { 2: 'normal', 3: 'normal' }, p: { 2: 'turtle', 3: 'aggr' }, ruin: [{ x: .44, y: .80 }],
      runes: [{ x: .30, y: .74, r: .08 }],
      tip: '유적 거점은 병력 25명이 바로 붙습니다. 감시탑을 먼저 잡으면 대장간을 지킬 수 있습니다.'
    },
    {
      id: 9, name: '화산 요새', cont: 2, board: 'board_volcano',
      nodes: [n(.14, .46, 1, 36), n(.14, .80, 1, 18), n(.37, .24, 0, 9), n(.37, .76, 0, 9),
        n(.50, .50, 0, 20, 2, 2, { ruin: true }), n(.66, .28, 0, 15, 1, 4), n(.66, .74, 0, 16),
        n(.74, .50, 2, 16, 1, 1), n(.88, .50, 2, 26, 3)],
      star2: { type: 'time', v: 140 }, star3: { type: 'hold' },
      ai: { 2: 'normal' }, p: { 2: 'turtle' }, ruin: [{ x: .50, y: .50 }], runes: [{ x: .50, y: .74, r: .075 }],
      tip: '요새는 두껍습니다. 여러 거점에서 한꺼번에 보내세요.'
    },
    {
      id: 10, name: '잿빛 성채', cont: 2, board: 'board_volcano',
      nodes: [n(.12, .46, 1, 40), n(.20, .20, 1, 18), n(.20, .74, 1, 18), n(.30, .50, 1, 16),
        n(.42, .30, 0, 16, 1, 1), n(.42, .70, 0, 14, 1, 3), n(.52, .50, 0, 22, 2, 2),
        n(.64, .32, 2, 16, 1, 4), n(.64, .70, 2, 16, 1, 1), n(.78, .50, 2, 22, 1, 5), n(.93, .50, 2, 38, 3)],
      star2: { type: 'time', v: 75 }, star3: { type: 'nodes', v: 5 },
      ai: { 2: 'hard' }, p: { 2: 'turtle' }, ruin: [{ x: .42, y: .30 }, { x: .42, y: .70 }], runes: [],
      tip: '전방 포격 진지가 행군을 노립니다. 진지를 빼앗으면 사격이 내 편이 됩니다.'
    },
    {
      id: 11, name: '세 왕의 회랑', cont: 2, board: 'board_volcano',
      nodes: [n(.13, .50, 1, 40), n(.22, .20, 1, 18), n(.22, .80, 1, 18), n(.38, .50, 0, 24, 2, 2), n(.46, .22, 0, 18, 1, 1), n(.46, .78, 0, 18, 1, 3), n(.68, .32, 2, 22, 1, 4), n(.84, .16, 2, 34, 2), n(.68, .68, 3, 22, 1, 5), n(.84, .84, 3, 34, 2)],
      star2: { type: 'time', v: 160 }, star3: { type: 'nodes', v: 6 },
      ai: { 2: 'hard', 3: 'normal' }, p: { 2: 'feint', 3: 'turtle' }, ruin: [{ x: .38, y: .50 }], runes: [{ x: .56, y: .50, r: .09 }],
      tip: '세 왕이 서로 견제합니다. 적이 쥔 포격 진지와 보급 창고를 빼앗으면 판이 뒤집힙니다.'
    },
    {
      id: 12, name: '마지막 전선', cont: 2, board: 'board_volcano',
      nodes: [n(.12, .50, 1, 44), n(.20, .22, 1, 20), n(.20, .78, 1, 20), n(.34, .50, 0, 26, 2, 2), n(.38, .20, 0, 20, 1, 1), n(.38, .80, 0, 20, 1, 3), n(.55, .50, 0, 30, 3, 4), n(.70, .28, 2, 24, 1, 6), n(.86, .14, 2, 36, 3), n(.70, .72, 3, 24, 1, 5), n(.86, .86, 3, 36, 3)],
      star2: { type: 'time', v: 175 }, star3: { type: 'nodes', v: 7 },
      ai: { 2: 'hard', 3: 'hard' }, p: { 2: 'aggr', 3: 'turtle' }, ruin: [{ x: .38, y: .20 }, { x: .38, y: .80 }],
      runes: [{ x: .58, y: .30, r: .075 }, { x: .58, y: .70, r: .075 }],
      tip: '모든 것을 걸고 밀어붙이세요. 가운데 3단 포격 진지가 전장을 지배합니다.'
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
    { id: 'ruin', name: '유적지기', desc: '유적 거점 6번 점령', stat: 'ruinCaptures', need: 6 },
    { id: 'endless5', name: '끝없는 행군', desc: '끝없는 전선 5라운드 도달', stat: 'endlessBest', need: 5 },
    { id: 'endless10', name: '백전노장', desc: '끝없는 전선 10라운드 도달', stat: 'endlessBest', need: 10 },
    { id: 'cmdr3', name: '지휘관의 신뢰', desc: '지휘관 3명으로 각각 승리', stat: 'cmdrWins3', need: 3 },
    { id: 'tpl5', name: '지도 수집가', desc: '서로 다른 전장 모양 5종에서 승리', stat: 'tplWins5', need: 5 },
    { id: 'spcap', name: '거점 사냥꾼', desc: '특수 거점 10번 점령', stat: 'spCaptures', need: 10 },
    { id: 'assault', name: '일제 돌격', desc: '거점 3개 이상 일제 돌격 15번', stat: 'assaults', need: 15 },
    { id: 'endless15', name: '철벽 전선', desc: '끝없는 전선 15라운드 도달', stat: 'endlessBest', need: 15 }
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
      sec: '지휘관', items: CMDRS.map(function (c) {
        return { name: c.name + ' · ' + c.title, text: c.line + ' (' + c.traits.join(' / ') + ')', img: c.img };
      })
    },
    { sec: '스킬', items: SKILLS.map(function (s) { return { name: s.name, text: s.desc + ' (쿨 ' + s.cd + '초)', img: s.img }; }) },
    {
      sec: '지형 기믹', items: [
        { name: '가속 룬 길목', text: '빛나는 룬 원을 지나는 병력은 이동 속도가 1.6배가 됩니다.', img: 'icon_rune' },
        { name: '점령 보너스 유적', text: '유적이 있는 거점을 빼앗으면 병력 25명이 바로 합류합니다.', img: 'ruin' },
        { name: '특수 거점', text: '포격 진지·보급 창고·감시탑은 전장에만 놓입니다. 빼앗는 순간 효과가 내 편이 되고, 원하지 않으면 병력을 내고 병영·포탑·대장간으로 철거할 수 있습니다(특수 효과는 사라집니다).', img: 'spgun2' },
        { name: '전장 모양 ' + TPL.length + '종', text: TPL.map(function (t) { return t.name; }).join(' · ') + ' — 판마다 다른 모양이 나옵니다.', img: 'board_meadow' }
      ]
    },
    {
      sec: '모드', items: [
        { name: '전역 캠페인', text: '12스테이지. 스테이지마다 3성 목표가 있고, 별은 사령부 영구 강화에 씁니다.', img: 'keep1' },
        { name: '자유 대전', text: '난이도 3 × 1대1·3파전, 시드로 전장 모양이 정해집니다.', img: 'keep2' },
        { name: '오늘의 전선', text: '날짜 시드로 전장과 변형 2종이 고정됩니다. 매일 새 판.', img: 'keep3' },
        { name: '끝없는 전선', text: '라운드를 넘길수록 적 병력·승급·변형이 누적되는 무한 정복. 도달한 최고 라운드가 기록입니다.', img: 'cap_blue' }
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

  function templateOf(key) {
    for (var i = 0; i < TPL.length; i++) if (TPL[i].key === key) return TPL[i];
    return TPL[0];
  }

  function skirmishMap(seed, threeWay, diff) {
    var rnd = mulberry32(seed >>> 0);
    var counts = threeWay ? [9, 11] : [7, 9, 11];
    var count = counts[Math.floor(rnd() * counts.length)];
    var tpl = TPL[Math.floor(rnd() * TPL.length)];
    var base = tpl.L[count];
    var nodes = base.map(function (p) { return n(p[0], p[1], 0, 0); });
    // left = player, right = enemies
    var byX = nodes.slice().sort(function (a, b) { return a.x - b.x || a.y - b.y; });
    var player = [byX[0]];
    var left2 = null;
    for (var i = 1; i < byX.length; i++) {
      if (byX[i].x < 0.45 && byX[i] !== player[0]) { left2 = byX[i]; break; }
    }
    if (left2) player.push(left2);
    var right = byX.filter(function (o) { return o.x > 0.62; });
    right.sort(function (a, b) { return a.y - b.y; });
    var red = [], purple = [];
    if (threeWay) {
      red.push(right[0]);
      if (right.length > 1) purple.push(right[right.length - 1]);
      for (var k = 1; k < right.length - 1; k++) (k % 2 ? purple : red).push(right[k]);
      if (!purple.length) {
        var spare = byX.slice().reverse().filter(function (o) { return player.indexOf(o) < 0 && red.indexOf(o) < 0; })[0];
        if (spare) purple.push(spare);
      }
      if (!purple.length) threeWay = false;
    } else {
      red = right.slice(0, 2);
    }
    var eu = diff === 'easy' ? 20 : diff === 'normal' ? 24 : 30;
    var pu = diff === 'easy' ? 24 : diff === 'normal' ? 28 : 34;
    player.forEach(function (o) { o.owner = 1; o.units = pu; });
    // the closest enemy keep is the strong one; flank keeps start lighter so there is a way in
    red.forEach(function (o, i) { o.owner = 2; o.units = i === 0 ? eu : Math.max(12, eu - 6); });
    purple.forEach(function (o, i) { o.owner = 3; o.units = i === 0 ? eu : Math.max(12, eu - 6); });
    nodes.forEach(function (o) {
      if (o.owner === 0) {
        o.units = 10 + Math.floor(rnd() * 9);
        if (rnd() < 0.35) { o.type = 1 + Math.floor(rnd() * 3); }
        if (rnd() < 0.22) { o.level = 2; }
      }
    });
    // special outposts: one or two mid-board sites worth fighting over
    var mids = nodes.filter(function (o) { return o.owner === 0 && o.x > 0.33 && o.x < 0.67; });
    mids.sort(function (a, b) { return Math.abs(a.x - 0.5) - Math.abs(b.x - 0.5); });
    var nsp = Math.min(mids.length, threeWay ? 2 : count >= 9 ? 2 : 1);
    var specials = [];
    for (var si = 0; si < nsp; si++) {
      var so = mids[si];
      so.type = 4 + Math.floor(rnd() * 3);
      so.units += 5 + Math.floor(rnd() * 6);
      specials.push(so.type);
    }
    var ruins = [];
    nodes.forEach(function (o, i) { if (o.owner === 0 && rnd() < 0.25) ruins.push({ i: i }); });
    var ai = { 2: diff };
    if (threeWay) ai[3] = diff === 'hard' ? 'hard' : diff === 'normal' ? 'normal' : 'easy';
    var boards = ['board_meadow', 'board_snow', 'board_volcano'];
    var ci = Math.floor(rnd() * 3);
    return {
      id: 900, name: '자유 대전', cont: ci, board: boards[ci],
      nodes: nodes, star2: { type: 'time', v: 120 }, star3: { type: 'nodes', v: 3 },
      ai: ai, ruin: ruins, runes: [], free: true, threeWay: threeWay, diff: diff, seed: seed,
      tpl: tpl.key, tplName: tpl.name, count: count, specials: specials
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
    var a = Math.floor(rnd() * MODS.length), b = (a + 1 + Math.floor(rnd() * (MODS.length - 1))) % MODS.length;
    m.mods = [MODS[a].key, MODS[b].key];
    if (m.mods.indexOf('swarm') >= 0) {
      m.nodes.forEach(function (o) { if (o.owner === 0) o.units = Math.round(o.units * 1.6); });
    }
    if (m.mods.indexOf('veteran') >= 0) {
      m.nodes.forEach(function (o) { if (o.owner === 2 || o.owner === 3) o.level = Math.max(o.level, 2); });
    }
    // today's special condition: one guaranteed special outpost sits on the middle of the board
    var spType = 4 + Math.floor(rnd() * 3);
    var spNode = null;
    m.nodes.forEach(function (o) {
      if (!spNode && o.owner === 0 && o.type >= 4) spNode = o;
    });
    if (!spNode) {
      var bestD = 9;
      m.nodes.forEach(function (o) {
        var d = Math.abs(o.x - 0.5) + Math.abs(o.y - 0.5) * 0.5;
        if (o.owner === 0 && d < bestD) { bestD = d; spNode = o; }
      });
    }
    if (spNode) {
      spNode.type = spType;
      spNode.units = Math.max(spNode.units, 16 + Math.floor(rnd() * 6));
      if (!m.specials) m.specials = [];
      if (m.specials.indexOf(spType) < 0) m.specials.push(spType);
    }
    m.dailySpecial = spType;
    return m;
  }

  /* Endless Front: each round the enemy side is reinforced, the modifiers pile up,
     and the board keeps reshuffling. Best reached round is the record. */
  function endlessMap(round, seed0) {
    var r = Math.max(1, Math.min(99, round | 0));
    var seed = (((seed0 || 770011) >>> 0) + r * 7919) >>> 0;
    var rnd = mulberry32(seed);
    var diff = r <= 2 ? 'easy' : r <= 5 ? 'normal' : 'hard';
    var threeWay = r >= 4 && rnd() < 0.45;
    var m = skirmishMap(seed, threeWay, diff);
    m.id = 902; m.name = '끝없는 전선'; m.free = true; m.endless = true; m.round = r;
    m.seed = seed; m.baseSeed = (seed0 || 770011) >>> 0;
    var eu = Math.min(46, (r - 1) * 2.6);     // enemy reinforcement stacks every round
    var pu = Math.min(18, (r - 1) * 1.6);     // a little momentum so runs can go deep
    m.nodes.forEach(function (o) {
      if (o.owner === 2 || o.owner === 3) {
        o.units = Math.min(80, (o.units | 0) + Math.round(eu));
        o.level = Math.max(o.level, r >= 7 ? 3 : r >= 3 ? 2 : 1);
      } else if (o.owner === 1) o.units = (o.units | 0) + Math.round(pu);
    });
    var mods = [];
    var a = Math.floor(rnd() * MODS.length);
    if (r >= 4) mods.push(MODS[a].key);
    if (r >= 8) mods.push(MODS[(a + 1 + Math.floor(rnd() * (MODS.length - 1))) % MODS.length].key);
    m.mods = mods;
    if (mods.indexOf('swarm') >= 0) {
      m.nodes.forEach(function (o) { if (o.owner === 0) o.units = Math.round(o.units * 1.6); });
    }
    // the special outposts get garrisoned harder as the run goes on
    m.nodes.forEach(function (o) {
      if (o.type >= 4 && o.owner === 0) o.units = Math.min(70, (o.units | 0) + Math.round(eu * 0.45));
    });
    return m;
  }

  window.TFDATA = {
    FCOL: FCOL, TYPES: TYPES, CAPS: CAPS, GROW: GROW, UPCOST: UPCOST, TYPECOST: TYPECOST,
    UPGRADES: UPGRADES, upCost: upCost, CONTS: CONTS, CMDRS: CMDRS, cmdrOf: cmdrOf, FOES: FOES, PERSONAS: PERSONAS,
    DEMOCOST: DEMOCOST,
    SKILLS: SKILLS, MODS: MODS, TPL: TPL, templateOf: templateOf,
    STAGES: STAGES, ACHS: ACHS, blankStats: blankStats, CODEX: CODEX,
    mulberry32: mulberry32, hashStr: hashStr, skirmishMap: skirmishMap, dailyMap: dailyMap,
    endlessMap: endlessMap, todayKey: todayKey, pad6: pad6
  };
})();
