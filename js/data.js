/* 獸潮防線 — 遊戲資料與數值設定
 * 所有可調整的數值都集中在這個檔案。
 * 單位：距離與射程用「格」，速度用「格/秒」，攻速用「次/秒」。
 */
(function (G) {
  const TD = (G.TD = G.TD || {});

  TD.TILE = 48;
  TD.COLS = 22;
  TD.ROWS = 14;
  TD.START_MONEY = 200;
  TD.START_LIVES = 5;
  TD.TOTAL_WAVES = 50;
  TD.SELL_RATE = 0.7;

  // 升級：每一級在「基礎值」上再加多少百分比（累加，不是複利）
  // 1級 100%、2級 110%、3級 125%、4級 145%、5級 160% 並解鎖特殊技能
  TD.UPGRADE_PCT = [0, 0.10, 0.15, 0.20, 0.15];
  TD.levelMult = function (lv) {
    let m = 1;
    for (let i = 1; i < lv; i++) m += TD.UPGRADE_PCT[i];
    return m;
  };
  // 升到 2、3、4、5 級的費用 = 建造費 × 下列倍率
  TD.UPGRADE_COST = [0, 0.35, 0.45, 0.6, 0.9];

  // 怪獸強度：每 10 波提升一次（第1-10波=第0階 …）。只提升血量與賞金，不提升移速。
  // 菁英怪只出現一次，血量直接寫最終值，不再乘倍率。
  TD.HP_TIER = [1, 2.5, 5.5, 10.5, 18];
  TD.BOUNTY_TIER = [1, 1.25, 1.5, 1.75, 2.0];
  TD.tierOf = (wave) => Math.min(4, Math.floor((Math.max(1, wave) - 1) / 10));

  // 過波獎勵
  TD.waveBonus = (wave) => 15 + wave * 3;

  /* ---------------- 防禦設施 ----------------
   * kind：攻擊方式；air：能否對空（能對空就一定能對陸）
   * unlock：第幾波起可以建造（第1波初始兩種，之後每過3波解鎖一種）
   */
  TD.TOWERS = {
    cannon: {
      id: 'cannon', name: '重砲塔', en: 'Cannon', cost: 60, unlock: 1, air: false,
      dmg: 20, rate: 0.8, range: 2.6, color: '#ff9f43',
      trait: '砲彈落地爆炸，對周圍 0.8 格造成濺射傷害。',
      skill: '震盪重砲', skillDesc: '每第 3 發改射重砲彈：2.5 倍傷害、爆炸範圍 1.4 格，並讓怪獸暈眩 0.6 秒。',
      tip: '便宜耐用的主力，適合放在怪獸擠在一起的轉角。打不到空中目標。',
      splash: 0.8,
    },
    tesla: {
      id: 'tesla', name: '電磁塔', en: 'Tesla Coil', cost: 80, unlock: 1, air: true,
      dmg: 11, rate: 1.4, range: 2.6, color: '#4fc3ff',
      trait: '電弧會連鎖跳到附近 2 個目標，每跳一次傷害剩 75%。',
      skill: '雷暴超載', skillDesc: '連鎖數增加到 5 個，跳躍不再衰減，每次命中有 25% 機率麻痺目標 0.5 秒。',
      tip: '前期唯一能對空的設施，打成群的小怪特別有效。',
      chains: 2, chainRange: 1.7, falloff: 0.75,
    },
    cryo: {
      id: 'cryo', name: '低溫凍結塔', en: 'Cryo Tower', cost: 70, unlock: 4, air: false,
      dmg: 6, rate: 1.6, range: 3.7, color: '#9ef0ff',
      trait: '冷凍彈讓目標與周圍 0.6 格的怪獸減速 40%，持續 1.8 秒。',
      skill: '絕對零度', skillDesc: '每 6 秒釋放冰霜新星，凍結周圍 2.5 格內所有地面怪 1.5 秒（史詩怪 0.8 秒、菁英怪 0.4 秒）。',
      tip: '本身傷害很低，用來拖慢怪獸，讓其他設施多打幾下。',
      slow: 0.4, slowTime: 1.8, splash: 0.6, skillRange: 2.5, // 技能範圍固定，不跟射程走
    },
    missile: {
      id: 'missile', name: '天穹飛彈塔', en: 'Sky Missile', cost: 100, unlock: 7, air: true,
      dmg: 34, rate: 0.9, range: 4.1, color: '#7dff6a',
      trait: '追蹤飛彈必定命中，對空中目標傷害 ×1.6。',
      skill: '蜂群齊射', skillDesc: '每次同時發射 4 枚飛彈，分別追蹤不同目標。',
      tip: '主力防空設施，射程長，建議放在空中路線的中段。',
      airBonus: 1.6,
    },
    prism: {
      id: 'prism', name: '稜鏡雷射塔', en: 'Prism Laser', cost: 140, unlock: 10, air: true,
      dmg: 30, rate: 1, range: 3.3, color: '#ff4fd8',
      trait: '持續照射同一目標，傷害在 3 秒內逐步升到 2 倍（數值為每秒傷害）。',
      skill: '稜鏡折射', skillDesc: '光束折射到額外 2 個目標，而且最高升到 3 倍傷害。',
      tip: '專門融化血厚的史詩怪與菁英怪；換目標時加成會重來。',
      ramp: 3,
    },
    gravity: {
      id: 'gravity', name: '重力井', en: 'Gravity Well', cost: 130, unlock: 13, air: false,
      dmg: 22, rate: 0.6, range: 2.5, color: '#9b5cff',
      trait: '重力脈衝傷害範圍內所有地面怪，並減速 25%（1 秒）。',
      skill: '奇點坍縮', skillDesc: '每 8 秒製造黑洞，把範圍內地面怪往回拉 1.5 格並暈眩 0.5 秒（菁英怪只拉 0.5 格）。',
      tip: '範圍傷害加拉回，放在長直路或匯流點效果最好。',
      slow: 0.25,
    },
    orbital: {
      id: 'orbital', name: '軌道衛星炮', en: 'Orbital Lance', cost: 200, unlock: 16, air: true,
      dmg: 190, rate: 0.25, range: 5.1, color: '#ffd84f',
      trait: '超遠射程，優先轟擊血量最高的目標，命中點 0.7 格範圍傷害。',
      skill: '天罰光柱', skillDesc: '命中處燃燒 3 秒（每秒 25% 傷害），被擊中的怪 4 秒內受到傷害 +25%。',
      tip: '攻速很慢但一發很痛，用來處理菁英怪與天空鯨。',
      splash: 0.7,
    },
  };
  TD.TOWER_ORDER = ['cannon', 'tesla', 'cryo', 'missile', 'prism', 'gravity', 'orbital'];

  /* ---------------- 怪獸 ----------------
   * rank：minion 小怪 / epic 史詩 / elite 菁英
   * hp：第 1 階基礎血量；speed：格/秒；armor：減傷比例
   * intro：第幾波首次登場
   */
  TD.MONSTERS = {
    // ── 小怪 ──
    scuttler: {
      id: 'scuttler', name: '甲殼蟲', en: 'Scuttler', rank: 'minion', intro: 1, air: false,
      hp: 42, speed: 1.0, armor: 0, bounty: 4, size: 0.28, color: '#7bd14a',
      feature: '最常見的怪獸，數量多、血量少。',
      counter: '任何設施都能處理，重砲塔濺射最划算。',
    },
    dasher: {
      id: 'dasher', name: '迅牙獸', en: 'Dasher', rank: 'minion', intro: 1, air: false,
      hp: 30, speed: 1.8, armor: 0, bounty: 4, size: 0.25, color: '#ff8a3d',
      feature: '跑得非常快，容易從火力空隙溜過去。',
      counter: '用低溫凍結塔減速，或用攻速快的電磁塔。',
    },
    rockback: {
      id: 'rockback', name: '岩背獸', en: 'Rockback', rank: 'minion', intro: 3, air: false,
      hp: 95, speed: 0.7, armor: 0.3, bounty: 7, size: 0.33, color: '#9aa3ad',
      feature: '背上有岩石甲殼，減少 30% 受到的傷害。',
      counter: '用單發高傷害的重砲塔、軌道衛星炮，減傷影響比較小。',
    },
    splitter: {
      id: 'splitter', name: '裂殖膠體', en: 'Splitter', rank: 'minion', intro: 7, air: false,
      hp: 75, speed: 0.9, armor: 0, bounty: 6, size: 0.3, color: '#e04fd0',
      feature: '死亡時分裂成 2 隻小膠體繼續前進。',
      counter: '範圍傷害（重砲、電磁、重力井）可以一次清掉分裂體。',
      split: { into: 'splitlet', count: 2 },
    },
    regen: {
      id: 'regen', name: '再生菌團', en: 'Regenerator', rank: 'minion', intro: 9, air: false,
      hp: 120, speed: 0.85, armor: 0, bounty: 8, size: 0.31, color: '#3fe0c0',
      feature: '每秒回復 3% 最大血量。',
      counter: '集中爆發火力一口氣打死，別讓它慢慢回血。',
      regen: 0.03,
    },
    burrower: {
      id: 'burrower', name: '鑽地蠕蟲', en: 'Burrower', rank: 'minion', intro: 12, air: false,
      hp: 130, speed: 1.0, armor: 0.1, bounty: 9, size: 0.3, color: '#c08a52',
      feature: '每隔 3.5 秒鑽進地下 1.5 秒，地下時無法被攻擊。',
      counter: '沿著路線多放幾座設施，讓它一出地面就挨打。',
      burrow: { up: 3.5, down: 1.5 },
    },
    gloomwing: {
      id: 'gloomwing', name: '夜翼蝠', en: 'Gloomwing', rank: 'minion', intro: 14, air: true,
      hp: 75, speed: 1.4, armor: 0, bounty: 7, size: 0.28, color: '#a07bff',
      feature: '第一種空中怪獸，地面設施打不到。',
      counter: '電磁塔、天穹飛彈塔、稜鏡雷射塔、軌道衛星炮都能對空。',
    },
    // 分裂體（不算在 7 種小怪中）
    splitlet: {
      id: 'splitlet', name: '小膠體', en: 'Splitlet', rank: 'minion', intro: 999, air: false, hidden: true,
      hp: 22, speed: 1.2, armor: 0, bounty: 1, size: 0.18, color: '#ff8ff0',
      feature: '裂殖膠體分裂出來的小塊。', counter: '範圍傷害。',
    },

    // ── 史詩怪 ──
    ironhorn: {
      id: 'ironhorn', name: '鐵角犀', en: 'Ironhorn', rank: 'epic', intro: 5, air: false,
      hp: 620, speed: 0.6, armor: 0.35, bounty: 45, size: 0.45, color: '#5d8fc9',
      feature: '全身鋼甲減傷 35%；血量低於一半時暴怒，速度 ×1.5。',
      counter: '在它暴怒前用減速拖住，集中高傷害設施。',
      enrage: { below: 0.5, mult: 1.5 },
    },
    broodmother: {
      id: 'broodmother', name: '母巢蟲后', en: 'Broodmother', rank: 'epic', intro: 15, air: false,
      hp: 1400, speed: 0.5, armor: 0.1, bounty: 70, size: 0.5, color: '#c8d43a',
      feature: '每 6 秒產下 2 隻甲殼蟲。',
      counter: '在路線前段就把它打掉，後段放範圍設施清小蟲。',
      brood: { every: 6, type: 'scuttler', count: 2 },
    },
    golem: {
      id: 'golem', name: '熔岩巨像', en: 'Magma Golem', rank: 'epic', intro: 20, air: false,
      hp: 2300, speed: 0.45, armor: 0.25, bounty: 90, size: 0.52, color: '#ff5a1f',
      feature: '體內是滾燙熔岩，減速與冰凍效果只有一半。',
      counter: '靠純傷害：稜鏡雷射塔長時間照射最有效。',
      slowResist: 0.5,
    },
    stormbird: {
      id: 'stormbird', name: '雷鳥', en: 'Stormbird', rank: 'epic', intro: 25, air: true,
      hp: 1100, speed: 1.3, armor: 0.1, bounty: 80, size: 0.44, color: '#4ff0ff',
      feature: '飛得快的空中史詩怪，帶電羽毛讓它的減速抗性 30%。',
      counter: '天穹飛彈塔對空加成最有用，提早在路線前段攔截。',
      slowResist: 0.3,
    },
    leviathan: {
      id: 'leviathan', name: '天空鯨', en: 'Sky Leviathan', rank: 'epic', intro: 35, air: true,
      hp: 4800, speed: 0.38, armor: 0.3, bounty: 160, size: 0.62, color: '#3a74d8',
      feature: '巨大的空中堡壘，血量剩一半時放出 4 隻夜翼蝠。',
      counter: '稜鏡雷射塔＋軌道衛星炮集火，旁邊留防空處理放出的蝙蝠。',
      release: { below: 0.5, type: 'gloomwing', count: 4 },
    },

    // ── 菁英怪（每種只在登場那一波出現）──
    aegis: {
      id: 'aegis', name: '護盾領主', en: 'Aegis Warden', rank: 'elite', intro: 10, air: false,
      hp: 3000, speed: 0.42, armor: 0.3, bounty: 250, size: 0.6, color: '#ffc83d',
      feature: '【能力：護盾脈衝】每 6 秒替周圍 2.5 格的怪獸套上護盾（最大血量 25%），自己也有 10%。',
      counter: '先清掉它身邊的小怪，或把它拖慢讓它跟其他怪分開。',
      ability: 'shield',
    },
    hexvolt: {
      id: 'hexvolt', name: '蝕電巫獸', en: 'Hexvolt', rank: 'elite', intro: 30, air: false,
      hp: 22000, speed: 0.4, armor: 0.3, bounty: 500, size: 0.6, color: '#b44dff',
      feature: '【能力：電磁干擾】每 7 秒釋放 EMP，讓周圍 2.8 格的防禦設施停擺 3 秒（不會摧毀設施）。',
      counter: '射程長的設施（飛彈、衛星炮）能在 EMP 範圍外攻擊它；設施不要全擠在同一段。',
      ability: 'emp',
    },
    voiddragon: {
      id: 'voiddragon', name: '虛空龍王', en: 'Void Dragon', rank: 'elite', intro: 50, air: true,
      hp: 36000, speed: 0.42, armor: 0.3, bounty: 1000, size: 0.7, color: '#7b3cff',
      feature: '【能力1：相位潛行】每 9 秒進入虛空 2 秒無法被攻擊。【能力2：龍威咆哮】每 12 秒讓全場怪獸回復 15% 血量。【注意】牠一旦突破防線，不管剩幾條命都直接失敗。',
      counter: '最終頭目，必須擊殺才算勝利。需要大量對空火力，稜鏡雷射與衛星炮升滿 5 級是關鍵；牠潛入虛空時打不到，要趁牠現身時集火。',
      ability: 'void',
    },
  };

  // 菁英怪突破防線時扣比較多命
  ['aegis', 'hexvolt'].forEach((id) => (TD.MONSTERS[id].leakCost = 3));
  TD.MONSTERS.voiddragon.mustKill = true; // 最終頭目突破＝直接失敗

  /* ---------------- 難度 ----------------
   * hp：所有怪獸血量倍率；money：起始資金
   */
  TD.DIFFICULTY = {
    easy: { id: 'easy', name: '簡單', hp: 0.75, money: 260, desc: '怪獸血量 75%，起始資金 $260' },
    normal: { id: 'normal', name: '普通', hp: 1.1, money: 200, desc: '怪獸血量 110%，起始資金 $200' },
    hard: { id: 'hard', name: '困難', hp: 1.76, money: 160, desc: '怪獸血量 176%（普通的 160%），起始資金 $160' },
  };

  TD.MINIONS = ['scuttler', 'dasher', 'rockback', 'splitter', 'regen', 'burrower', 'gloomwing'];
  TD.EPICS = ['ironhorn', 'broodmother', 'golem', 'stormbird', 'leviathan'];
  TD.ELITES = ['aegis', 'hexvolt', 'voiddragon'];
  TD.RANK_NAME = { minion: '小怪', epic: '史詩怪', elite: '菁英怪' };

  /* ---------------- 地圖 ----------------
   * 兩條入口：右方（A）與右下方（B），在中央匯流後往左方城市前進。
   * 座標為格子中心（x 從左到右 0~21，y 從上到下 0~13）。
   */
  const SHARED = [[10.5, 7.5], [6.5, 7.5], [6.5, 3.5], [3.5, 3.5], [3.5, 10.5], [-0.8, 10.5]];
  TD.PATHS = [
    [[22.8, 3.5], [14.5, 3.5], [14.5, 7.5]].concat(SHARED),
    [[17.5, 14.8], [17.5, 10.5], [10.5, 10.5]].concat(SHARED),
  ];
  // 道路旁邊一格以外、另外開放建造的區塊（[左, 上, 右, 下]，含邊界）
  TD.EXTRA_PADS = [
    [8, 2, 12, 5],   // 上方中央
    [16, 5, 16, 8],  // 右側中段
    [5, 9, 8, 11],   // 左下方
  ];
  // 指定不能建造的格子（[左, 上, 右, 下]，含邊界），最後套用
  TD.BLOCKED = [
    [8, 2, 12, 2],   // 上方中央：最上面一排
    [9, 3, 11, 4],   // 上方中央：中間 3×2
    [5, 11, 8, 11],  // 左下方：最下面一排
    [6, 10, 7, 10],  // 左下方：中間 2 格
  ];

  /* ---------------- 波次產生 ----------------
   * 固定種子：每次玩同一波的怪物組合都一樣，方便研究戰術。
   */
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  TD.rng = rng;

  TD.buildWave = function (w) {
    const r = rng(w * 7919 + 13);
    const groups = []; // { type, count, gap }
    const minions = TD.MINIONS.filter((id) => TD.MONSTERS[id].intro <= w);
    const epics = TD.EPICS.filter((id) => TD.MONSTERS[id].intro <= w);
    const newMinion = TD.MINIONS.find((id) => TD.MONSTERS[id].intro === w);
    const newEpic = TD.EPICS.find((id) => TD.MONSTERS[id].intro === w);
    const elite = TD.ELITES.find((id) => TD.MONSTERS[id].intro === w);

    let total = Math.round(8 + w * 0.75);
    if (elite) total = Math.round(total * 0.6);

    if (newMinion) {
      const n = Math.round(total * 0.45);
      groups.push({ type: newMinion, count: n });
      total -= n;
    }
    // 其餘小怪分 2~3 組
    const nGroups = Math.min(minions.length, w < 4 ? 2 : 3);
    for (let i = 0; i < nGroups && total > 0; i++) {
      const type = minions[Math.floor(r() * minions.length)];
      const n = i === nGroups - 1 ? total : Math.max(2, Math.round(total * (0.3 + r() * 0.3)));
      groups.push({ type, count: n });
      total -= n;
    }
    // 史詩怪
    if (newEpic) {
      groups.push({ type: newEpic, count: 1 });
    } else if (epics.length && !elite) {
      let n = 0;
      if (w % 5 === 0) n = 1 + Math.floor(w / 15);
      else if (w > 15 && w % 3 === 0) n = 1;
      for (let i = 0; i < n; i++) groups.push({ type: epics[Math.floor(r() * epics.length)], count: 1 });
    }
    // 打亂順序（新怪保持在前面讓玩家看清楚）
    for (let i = groups.length - 1; i > 1; i--) {
      const j = 1 + Math.floor(r() * i);
      const tmp = groups[i]; groups[i] = groups[j]; groups[j] = tmp;
    }
    if (elite) {
      if (w === 50) {
        groups.push({ type: 'leviathan', count: 1 });
        groups.push({ type: 'stormbird', count: 2 });
      }
      groups.push({ type: elite, count: 1 });
    }

    // 轉成出怪時間表
    const queue = [];
    let t = 1.0;
    groups.forEach((g, gi) => {
      const def = TD.MONSTERS[g.type];
      const gap = def.rank === 'minion' ? Math.max(0.35, 0.9 / def.speed) : 2.2;
      for (let i = 0; i < g.count; i++) {
        queue.push({ t, type: g.type, path: (gi + i) % 2 });
        t += gap * (0.8 + r() * 0.4);
      }
      t += 1.5;
    });
    return queue;
  };

  // 下一波預覽：{ type: count }
  TD.wavePreview = function (w) {
    const out = {};
    TD.buildWave(w).forEach((q) => (out[q.type] = (out[q.type] || 0) + 1));
    return out;
  };
})(typeof window !== 'undefined' ? window : globalThis);
