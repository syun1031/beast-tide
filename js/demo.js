/* 獸潮防線 — 圖鑑裡的攻擊動畫演示
   直接用真正的遊戲引擎和畫面跑一小段：放一座設施、讓怪獸一直走過來，
   畫在一張看不見的大畫布上，再把設施附近那一塊剪下來貼到圖鑑的小畫布。
   滑鼠移到演示上才開始播，移開就停。 */
(function (G) {
  const TD = G.TD, T = TD.TILE;
  const D = (TD.Demo = {});
  const STEP = 1 / 60, SPEED = 1.75; // 和正式遊戲的 1× 一樣快
  const HIDE = { leak: 1, build: 1, upgrade: 1, sell: 1, waveStart: 1, waveClear: 1, won: 1, lost: 1 };

  let off = null, rend = null;       // 共用的看不見的大畫布和畫面
  let cur = null;                    // 正在播放的演示 { canvas, game, tower, ... }
  let raf = 0, last = 0, acc = 0;
  const spots = {};                  // 每種設施擺在哪一格（算一次就記住）

  function ensure() {
    if (rend) return;
    off = document.createElement('canvas');
    off.width = TD.COLS * T; off.height = TD.ROWS * T;
    rend = new TD.Renderer(off);
  }

  // 演示畫面的大小（格）：寬度看射程，高度照畫布比例
  const ASPECT = 210 / 480;
  const viewW = (type) => Math.max(7, TD.TOWERS[type].range * 2 + 1.5);

  // 找一個格子：射程內、而且在演示畫面看得到的那段路最長，演示起來最熱鬧
  function spotFor(type) {
    if (spots[type]) return spots[type];
    const R = TD.TOWERS[type].range * 0.9, path = TD.paths[0];
    const w = viewW(type), h = w * ASPECT;
    // 先把路上的點都算好
    const pts = [];
    for (let d = 0; d <= path.length; d += 0.25) { const q = TD.posAt(0, d); pts.push({ x: q.x, y: q.y, d }); }
    let best = null, score = -1;
    for (let r = 1; r < TD.ROWS - 1; r++)
      for (let c = 1; c < TD.COLS - 1; c++) {
        if (TD.grid[r][c] !== 'pad') continue;
        const x = c + 0.5, y = r + 0.5;
        const near = pts.filter((q) => Math.hypot(q.x - x, q.y - y) <= R && Math.abs(q.x - x) <= w / 2 - 0.3);
        if (!near.length) continue;
        // 畫面上下可以挪一點，找「射程內又看得到」的路最長的位置（設施一定要在畫面裡）
        for (let cy = y - h / 2 + 0.6; cy <= y + h / 2 - 0.6; cy += 0.25) {
          const vis = near.filter((q) => Math.abs(q.y - cy) <= h / 2 - 0.3);
          if (vis.length && vis.length > score) { score = vis.length; best = { c, r, cy, enter: vis[0].d }; }
        }
      }
    return (spots[type] = best);
  }

  // 建一場新的演示
  function build(type, level) {
    const game = new TD.Game({ difficulty: 'normal' });
    game.money = 1e9; game.lives = 1e9; game.wave = 70; // 波次設高一點，所有設施和 10 級都能用
    const sp = spotFor(type);
    const tower = game.place(type, sp.c, sp.r);
    tower.level = level;
    game.drainEvents();
    return { type, level, game, tower, sp, spawnT: 0, n: 0 };
  }

  function spawnOne(st) {
    const { game, tower, sp, type } = st;
    const def = TD.TOWERS[type];
    st.n++;
    // 怪獸種類：一般是甲殼蟲；能打空中的設施穿插夜翼蝠；每 6 隻來一隻大的
    let kind = 'scuttler';
    if (st.n % 6 === 0) kind = def.air && st.n % 12 === 0 ? 'stormbird' : 'ironhorn';
    else if (def.air && st.n % 3 === 0) kind = 'gloomwing';
    const m = game.spawn(kind, 0, Math.max(0, sp.enter - 2.5));
    // 血量跟著設施強度走，讓怪獸撐一下子、又打得死
    const stat = game.towerStat(tower);
    const dps = stat.dmg * (type === 'prism' ? 1 : stat.rate);
    m.hp = m.maxHp = dps * (m.def.rank === 'minion' ? 1.6 : 7);
  }

  // 把設施附近那一塊剪下來
  function cropOf(st) {
    const w = viewW(st.type), h = w * ASPECT;
    let x = st.tower.x - w / 2, y = st.sp.cy - h / 2;
    x = Math.max(0, Math.min(TD.COLS - w, x)); y = Math.max(0, Math.min(TD.ROWS - h, y));
    return { x: x * T, y: y * T, w: w * T, h: h * T };
  }

  function paint(st, cv, dt, idle) {
    rend.draw(st.game, dt, { selected: null });
    const x = cv.getContext('2d'), cr = st.crop || (st.crop = cropOf(st));
    x.drawImage(off, cr.x, cr.y, cr.w, cr.h, 0, 0, cv.width, cv.height);
    if (idle) {
      x.fillStyle = 'rgba(5,10,20,0.55)'; x.fillRect(0, 0, cv.width, cv.height);
      x.fillStyle = '#e8f0ff'; x.font = 'bold 15px "Microsoft JhengHei", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('▶ 滑鼠移到這裡播放攻擊演示', cv.width / 2, cv.height / 2);
      x.textBaseline = 'alphabetic';
    }
  }

  // 沒在播放時：畫一張靜止的畫面
  D.still = function (cv) {
    ensure();
    rend.reset();
    const st = build(cv.dataset.demo, +cv.dataset.lv || 1);
    paint(st, cv, 0, true);
  };

  D.play = function (cv) {
    ensure();
    if (cur && cur.canvas !== cv) D.stop();
    rend.reset();
    cur = build(cv.dataset.demo, +cv.dataset.lv || 1);
    cur.canvas = cv;
    acc = 0; last = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
  };

  D.stop = function () {
    cancelAnimationFrame(raf); raf = 0;
    if (!cur) return;
    const cv = cur.canvas; cur = null;
    if (cv.isConnected) D.still(cv);
  };

  D.playing = (cv) => !!cur && cur.canvas === cv;
  D.current = () => cur; // 除錯用

  function loop(now) {
    if (!cur) return;
    if (!cur.canvas.isConnected || !cur.canvas.offsetParent) { cur = null; return; } // 圖鑑關掉了
    tick(Math.min(0.1, (now - last) / 1000)); last = now;
    raf = requestAnimationFrame(loop);
  }
  // 往前跑 dt 秒（實際時間）並畫一格
  function tick(dt) {
    acc = Math.min(acc + dt * SPEED, STEP * 20);
    const g = cur.game;
    while (acc >= STEP) {
      acc -= STEP;
      cur.spawnT -= STEP;
      if (cur.spawnT <= 0) { spawnOne(cur); cur.spawnT = 0.75; }
      g.update(STEP);
      for (const ev of g.drainEvents()) if (!HIDE[ev.type]) rend.handle(ev, g);
      // 走遠的怪獸直接收掉，免得越積越多
      g.monsters = g.monsters.filter((m) => m.d < cur.sp.enter + 16);
    }
    paint(cur, cur.canvas, dt * SPEED, false);
  }
  D.tick = (dt) => cur && tick(dt); // 除錯用：不靠畫面更新也能往前跑
})(window);
