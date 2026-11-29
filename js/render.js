/* 獸潮防線 — 畫面與特效 */
(function (G) {
  const TD = G.TD;
  const T = TD.TILE;
  const { circ, ell, poly, rrect, glow, noGlow, line } = TD.Sprites.util;
  const TAU = Math.PI * 2;
  const rand = (a, b) => a + Math.random() * (b - a);

  // ── 攻擊特效風格：每種設施 3 選 1（第 1 個是原本的樣子），設定記在瀏覽器裡 ──
  // 只有第 1 種風格會讓畫面震動，另外兩種都不震動
  const FX_NAMES = {
    cannon: ['經典火光', '穿甲曳光', '硝煙砲擊'],
    tesla: ['藍色電弧', '紫電分岔', '光束鏈結'],
    cryo: ['冰晶彈', '雪花飄散', '冰錐'],
    missile: ['白煙尾跡', '烈焰尾跡', '能量飛彈'],
    prism: ['粉紅雷射', '彩虹光譜', '脈衝光束'],
    gravity: ['紫色脈衝', '重力波紋', '暗物質'],
    orbital: ['光柱＋震動', '柔光光柱', '雷射掃描'],
    ripper: ['綠色裂解線', '虛空裂縫', '量子粒子'],
    plasma: ['紅色奔流', '藍白電漿', '螺旋奔流'],
  };
  let fxSet = {};
  try { fxSet = JSON.parse(localStorage.getItem('bt-fx') || '{}') || {}; } catch (e) { fxSet = {}; }
  TD.FX = {
    NAMES: FX_NAMES,
    get: (type) => (fxSet[type] >= 0 && fxSet[type] <= 2 ? fxSet[type] : 0),
    set(type, i) { fxSet[type] = i; try { localStorage.setItem('bt-fx', JSON.stringify(fxSet)); } catch (e) { /* 存不了就算了 */ } },
  };
  const S = TD.FX.get;

  class Renderer {
    constructor(canvas) {
      this.cv = canvas;
      this.c = canvas.getContext('2d');
      this.W = canvas.width; this.H = canvas.height;
      this.parts = []; this.texts = []; this.corpses = []; this.rings = []; this.bolts = [];
      this.columns = []; this.flashes = [];
      this.shake = 0; this.hurt = 0; this.t = 0;
      this.end = null; this.endT = 0;
      this.bg = this.buildBackground();
    }

    reset() {
      this.parts = []; this.texts = []; this.corpses = []; this.rings = []; this.bolts = []; this.columns = []; this.flashes = [];
      this.shake = 0; this.hurt = 0; this.end = null; this.endT = 0;
    }

    /* ---------- 背景（只畫一次） ---------- */
    buildBackground() {
      const cv = document.createElement('canvas');
      cv.width = this.W; cv.height = this.H;
      const c = cv.getContext('2d');
      const g = c.createLinearGradient(0, 0, this.W, this.H);
      g.addColorStop(0, '#0a1220'); g.addColorStop(1, '#0d0f1c');
      c.fillStyle = g; c.fillRect(0, 0, this.W, this.H);
      // 細網格
      c.strokeStyle = 'rgba(80,140,255,0.05)'; c.lineWidth = 1;
      for (let x = 0; x <= this.W; x += T / 2) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, this.H); c.stroke(); }
      for (let y = 0; y <= this.H; y += T / 2) { c.beginPath(); c.moveTo(0, y); c.lineTo(this.W, y); c.stroke(); }
      const r = TD.rng(42);
      for (let row = 0; row < TD.ROWS; row++)
        for (let col = 0; col < TD.COLS; col++) {
          const k = TD.grid[row][col], x = col * T, y = row * T;
          if (k === 'decor') {
            // 城市建築（俯視的屋頂）
            const h = 0.15 + r() * 0.25;
            rrect(c, x + 2, y + 2, T - 4, T - 4, 3, `rgba(${16 + r() * 12},${20 + r() * 12},${36 + r() * 16},1)`, 'rgba(0,0,0,0.5)', 1);
            rrect(c, x + 4 + T * h * 0.3, y + 4 + T * h * 0.3, T - 8 - T * h * 0.6, T - 8 - T * h * 0.6, 3, 'rgba(30,42,70,1)');
            for (let i = 0; i < 4; i++) if (r() < 0.5) {
              c.fillStyle = r() < 0.5 ? 'rgba(255,200,90,0.5)' : 'rgba(90,220,255,0.45)';
              c.fillRect(x + 10 + (i % 2) * 18, y + 10 + Math.floor(i / 2) * 18, 6, 3);
            }
            if (r() < 0.2) { c.fillStyle = 'rgba(255,60,90,0.8)'; c.fillRect(x + T / 2 - 1, y + T / 2 - 1, 3, 3); }
          } else if (k === 'pad') {
            rrect(c, x + 4, y + 4, T - 8, T - 8, 5, '#0e1a22', 'rgba(90,255,190,0.22)', 1);
            c.strokeStyle = 'rgba(110,255,200,0.5)'; c.lineWidth = 1.5;
            const L = 7;
            for (const [cx, cy, dx, dy] of [[x + 5, y + 5, 1, 1], [x + T - 5, y + 5, -1, 1], [x + 5, y + T - 5, 1, -1], [x + T - 5, y + T - 5, -1, -1]]) {
              c.beginPath(); c.moveTo(cx + dx * L, cy); c.lineTo(cx, cy); c.lineTo(cx, cy + dy * L); c.stroke();
            }
          }
        }
      // 道路
      c.lineCap = 'square'; c.lineJoin = 'miter';
      const tr = (pts) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x * T, y * T) : c.moveTo(x * T, y * T))); };
      // 一層一層畫：所有路的外框 → 所有路面 → 所有中線，兩條路重疊的地方才不會被另一條的外框切開
      for (const p of TD.paths) { tr(p.points); c.strokeStyle = 'rgba(70,210,255,0.75)'; c.lineWidth = T * 1.0; c.stroke(); }
      for (const p of TD.paths) { tr(p.points); c.strokeStyle = '#2c3a50'; c.lineWidth = T * 0.88; c.stroke(); }
      for (const p of TD.paths) { tr(p.points); c.strokeStyle = '#33445e'; c.lineWidth = T * 0.5; c.stroke(); }
      for (const p of TD.paths) {
        c.beginPath(); p.points.forEach(([x, y], i) => (i ? c.lineTo(x * T, y * T) : c.moveTo(x * T, y * T)));
        c.setLineDash([8, 10]); c.strokeStyle = 'rgba(255,255,255,0.08)'; c.lineWidth = 2; c.stroke(); c.setLineDash([]);
      }
      // 左方的人類城市防線
      const gg = c.createLinearGradient(0, 0, T * 0.8, 0);
      gg.addColorStop(0, 'rgba(255,60,90,0.45)'); gg.addColorStop(1, 'rgba(255,60,90,0)');
      const exitY = TD.PATHS[0][TD.PATHS[0].length - 1][1];
      c.fillStyle = gg; c.fillRect(0, (exitY - 0.7) * T, T * 0.8, T * 1.4);
      return cv;
    }

    /* ---------- 事件 → 特效 ---------- */
    handle(ev, game) {
      const P = (x) => x * T;
      // 設施造成的震動：只有選第 1 種風格時才震
      const shake = (v, type) => { if (S(type) === 0) this.shake = Math.max(this.shake, v); };
      switch (ev.type) {
        case 'kill': {
          this.texts.push({ x: P(ev.x), y: P(ev.y) - 10, text: '+$' + ev.bounty, t: 0, max: 1.1, color: '#ffe35a', size: TD.MONSTERS[ev.mtype].rank === 'minion' ? 14 : 20 });
          this.corpses.push({ type: ev.mtype, x: P(ev.x), y: P(ev.y), ang: ev.ang, t: 0, max: 0.55, air: ev.air });
          const col = TD.MONSTERS[ev.mtype].color;
          for (let i = 0; i < 10; i++) this.parts.push({ x: P(ev.x), y: P(ev.y), vx: rand(-90, 90), vy: rand(-90, 90), t: 0, max: rand(0.3, 0.6), color: col, size: rand(2, 4) });
          for (let i = 0; i < 4; i++) this.parts.push({ x: P(ev.x), y: P(ev.y), vx: rand(-40, 40), vy: rand(-120, -60), t: 0, max: 0.7, color: '#ffe35a', size: 2.5, grav: 260 });
          if (TD.MONSTERS[ev.mtype].rank !== 'minion') { this.shake = Math.max(this.shake, 6); this.ring(P(ev.x), P(ev.y), 5, 70, 0.5, col, 4); }
          break;
        }
        case 'explode': {
          const r = P(ev.r), x = P(ev.x), y = P(ev.y);
          if (ev.kind === 'frost') {
            const s = S('cryo');
            if (s === 1) {
              this.flash(x, y, r, 'rgba(240,250,255,0.6)', 0.25);
              for (let i = 0; i < 10; i++) this.parts.push({ x, y, vx: rand(-40, 40), vy: rand(-40, 40), t: 0, max: rand(0.4, 0.7), color: '#ffffff', size: rand(1.5, 3) });
            } else if (s === 2) {
              this.ring(x, y, 2, r * 0.8, 0.25, '#7fd8ff', 2);
              for (let i = 0; i < 7; i++) { const a = rand(0, TAU), v = rand(60, 120); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, max: 0.35, color: '#bff4ff', size: 3, shard: true, ang: a }); }
            } else {
              this.ring(x, y, 2, r, 0.3, '#bff4ff', 2);
              for (let i = 0; i < 6; i++) this.parts.push({ x, y, vx: rand(-60, 60), vy: rand(-60, 60), t: 0, max: 0.4, color: '#e8fdff', size: 2 });
            }
          } else if (ev.kind === 'nuke' || ev.kind === 'missile') {
            const s = S('missile');
            // [閃光, 外環, 碎片1, 小閃光, 碎片2]
            const pal = [
              ['rgba(255,255,200,0.95)', '#7dff6a', '#ffb040', '#ffdf80', '#ff9a40'],
              ['rgba(255,190,110,0.95)', '#ff6a2a', '#ffd040', '#ffb060', '#ff5a1f'],
              ['rgba(200,250,255,0.95)', '#4ff0ff', '#ffffff', '#9ef6ff', '#4fc3ff'],
            ][s];
            if (ev.kind === 'nuke') {
              this.flash(x, y, r * 1.4, pal[0], 0.45);
              this.ring(x, y, 6, r * 1.3, 0.6, pal[1], 5);
              this.ring(x, y, 6, r, 0.5, '#ffffff', 3);
              for (let i = 0; i < 30; i++) this.parts.push({ x, y, vx: rand(-200, 200), vy: rand(-200, 200), t: 0, max: rand(0.4, 0.8), color: i % 2 ? pal[2] : pal[1], size: 3 });
              if (s === 1) for (let i = 0; i < 8; i++) this.parts.push({ x: x + rand(-10, 10), y: y + rand(-10, 10), vx: rand(-30, 30), vy: rand(-30, 30), t: 0, max: rand(0.8, 1.2), color: 'rgba(120,110,110,0.5)', size: rand(10, 16), smoke: true });
              shake(8, 'missile');
            } else {
              this.flash(x, y, s === 1 ? 22 : 16, pal[3], 0.15);
              if (s === 2) this.ring(x, y, 2, 16, 0.25, '#9ef6ff', 2);
              if (s === 1) for (let i = 0; i < 2; i++) this.parts.push({ x, y, vx: rand(-20, 20), vy: rand(-20, 20), t: 0, max: 0.6, color: 'rgba(120,110,110,0.45)', size: rand(5, 8), smoke: true });
              for (let i = 0; i < 6; i++) this.parts.push({ x, y, vx: rand(-80, 80), vy: rand(-80, 80), t: 0, max: 0.3, color: pal[4], size: 2.5 });
            }
          } else {
            // 重砲塔：一般砲彈 shell、震盪重砲 heavy、集束子炸彈 bomblet
            const s = S('cannon'), heavy = ev.kind === 'heavy', bomb = ev.kind === 'bomblet';
            if (s === 1) {
              // 穿甲曳光：亮白火花往外噴
              this.flash(x, y, r * (heavy ? 0.9 : 0.6), '#fff6d0', 0.08);
              this.ring(x, y, 2, r * (heavy ? 1 : 0.6), 0.18, '#fff3b0', heavy ? 3 : 1.5);
              for (let i = 0; i < (heavy ? 16 : bomb ? 4 : 7); i++) { const a = rand(0, TAU), v = rand(150, 300); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, max: rand(0.12, 0.25), color: i % 2 ? '#ffffff' : '#ffe066', size: 2, streak: true }); }
            } else if (s === 2) {
              // 硝煙砲擊：一團慢慢散開的灰煙
              this.flash(x, y, r * 0.7, '#ff9040', 0.12);
              for (let i = 0; i < (heavy ? 14 : bomb ? 4 : 7); i++) this.parts.push({ x: x + rand(-6, 6), y: y + rand(-6, 6), vx: rand(-30, 30), vy: rand(-30, 30), t: 0, max: rand(0.6, 1.1), color: 'rgba(150,150,160,0.55)', size: rand(6, 11) * (heavy ? 1.4 : 1), smoke: true });
              if (heavy) this.ring(x, y, 4, r * 1.2, 0.5, 'rgba(200,200,210,0.6)', 3);
            } else if (bomb) {
              this.flash(x, y, r, '#ffb060', 0.12);
              this.ring(x, y, 3, r * 0.8, 0.2, '#ffcf80', 2);
            } else {
              this.flash(x, y, r * 1.1, heavy ? '#fff0b0' : '#ffb060', heavy ? 0.25 : 0.15);
              this.ring(x, y, 4, r, heavy ? 0.45 : 0.25, heavy ? '#ffffff' : '#ffb060', heavy ? 4 : 2);
              if (heavy) { this.ring(x, y, 4, r * 1.6, 0.6, '#ff9f43', 2); shake(4, 'cannon'); }
              for (let i = 0; i < (heavy ? 18 : 8); i++) this.parts.push({ x, y, vx: rand(-120, 120), vy: rand(-120, 120), t: 0, max: rand(0.2, 0.45), color: i % 2 ? '#ff9f43' : '#555', size: rand(2, 4) });
            }
          }
          break;
        }
        case 'chain': {
          const s = S('tesla'), pts = ev.pts.map((p) => ({ x: P(p.x), y: P(p.y) }));
          if (s === 1) this.bolts.push({ pts, t: 0, max: ev.lv5 ? 0.26 : 0.18, lv5: ev.lv5, color: '#c77dff', fork: true });
          else if (s === 2) {
            this.bolts.push({ pts, t: 0, max: ev.lv5 ? 0.2 : 0.14, lv5: ev.lv5, color: '#7dfcff', straight: true });
            for (const p of pts.slice(1)) this.ring(p.x, p.y, 2, 10, 0.2, '#d0ffff', 2);
          } else this.bolts.push({ pts, t: 0, max: ev.lv5 ? 0.22 : 0.14, lv5: ev.lv5 });
          break;
        }
        case 'zap': this.ring(P(ev.x), P(ev.y), 4, 18, 0.3, ['#ffffff', '#e0b8ff', '#d0ffff'][S('tesla')], 2); break;
        case 'frostNova': {
          const x = P(ev.x), y = P(ev.y), r = P(ev.r), s = S('cryo');
          if (s === 1) {
            // 雪花飄散：一大片慢慢散開的雪
            this.flash(x, y, r, 'rgba(255,255,255,0.55)', 0.5);
            this.ring(x, y, 5, r, 0.7, '#ffffff', 2);
            for (let i = 0; i < 40; i++) { const a = rand(0, TAU), v = rand(30, r * 1.4); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, max: rand(0.6, 1.0), color: '#ffffff', size: rand(2, 3.5) }); }
          } else if (s === 2) {
            // 冰錐：一圈冰錐往外刺
            this.ring(x, y, 5, r, 0.45, '#7fd8ff', 3);
            for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; this.parts.push({ x, y, vx: Math.cos(a) * r * 1.6, vy: Math.sin(a) * r * 1.6, t: 0, max: 0.5, color: '#bff4ff', size: 5, shard: true, ang: a, big: true }); }
          } else {
            this.ring(x, y, 5, r, 0.6, '#e8fdff', 5);
            this.ring(x, y, 5, r * 0.75, 0.5, '#9ef0ff', 3);
            this.flash(x, y, r, 'rgba(180,240,255,0.5)', 0.4);
            for (let i = 0; i < 28; i++) {
              const a = (i / 28) * TAU;
              this.parts.push({ x, y, vx: Math.cos(a) * r * 2.2, vy: Math.sin(a) * r * 2.2, t: 0, max: 0.45, color: '#e8fdff', size: 3, shard: true, ang: a });
            }
          }
          break;
        }
        case 'pulse': {
          const x = P(ev.x), y = P(ev.y), R = P(ev.r), s = S('gravity');
          if (s === 1) {
            // 重力波紋：三道往內收的細環
            this.ring(x, y, R, 6, 0.4, '#c9a8ff', 1.5);
            this.ring(x, y, R * 0.75, 4, 0.5, '#9b5cff', 1.5);
            this.ring(x, y, R * 0.5, 2, 0.6, '#e0d0ff', 1);
          } else if (s === 2) {
            // 暗物質：一片暗紫色往中心吸
            this.flash(x, y, R, 'rgba(40,0,70,0.6)', 0.4);
            for (let i = 0; i < 8; i++) { const a = rand(0, TAU); this.parts.push({ x: x + Math.cos(a) * R, y: y + Math.sin(a) * R, tx: x, ty: y, t: 0, max: 0.4, color: '#7b3cff', size: 2.5, suck: true }); }
          } else this.ring(x, y, R, 6, 0.4, '#9b5cff', 2);
          break;
        }
        case 'singularity': {
          const x = P(ev.x), y = P(ev.y), r = P(ev.r), s = S('gravity');
          const col = [['#7b3cff', '#c9a8ff'], ['#4fc3ff', '#c8f0ff'], ['#ff4fd8', '#3a0040']][s];
          this.columns.push({ kind: 'hole', x, y, r, t: 0, max: 1.1, color: s ? col[0] : null, color2: s ? col[1] : null });
          for (let i = 0; i < 30; i++) {
            const a = rand(0, TAU), d = rand(r * 0.6, r * 1.1);
            this.parts.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, tx: x, ty: y, t: 0, max: rand(0.5, 0.9), color: i % 2 ? col[1] : col[0], size: 2.5, suck: true });
          }
          shake(5, 'gravity');
          break;
        }
        case 'orbitalMark': this.columns.push({ kind: 'mark', x: P(ev.x), y: P(ev.y), t: 0, max: 0.45, color: S('orbital') === 2 ? '#5af0ff' : null }); break;
        case 'orbital': {
          const x = P(ev.x), y = P(ev.y), s = S('orbital');
          if (s === 1) {
            // 柔光光柱：同樣的光柱，但比較細、比較柔，而且不震動
            this.columns.push({ kind: 'beam', x, y, t: 0, max: ev.lv5 ? 0.6 : 0.45, w0: ev.lv5 ? 15 : 10, color: '#fff1b8' });
            this.flash(x, y, P(ev.r) * 1.1, 'rgba(255,240,180,0.55)', 0.35);
            this.ring(x, y, 5, P(ev.r) * 1.2, 0.5, '#ffe9a0', 2);
            for (let i = 0; i < 8; i++) this.parts.push({ x, y, vx: rand(-50, 50), vy: rand(-90, -20), t: 0, max: 0.7, color: '#fff1b8', size: 2.5 });
          } else if (s === 2) {
            // 雷射掃描：一道細細的藍色雷射，地面畫出十字準星
            this.columns.push({ kind: 'laser', x, y, r: P(ev.r), t: 0, max: ev.lv5 ? 0.45 : 0.32, lv5: ev.lv5 });
            this.ring(x, y, 4, P(ev.r) * 1.3, 0.35, '#5af0ff', 2);
            for (let i = 0; i < 10; i++) { const a = rand(0, TAU), v = rand(80, 160); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, max: 0.3, color: '#bffaff', size: 2, streak: true }); }
          } else {
            this.columns.push({ kind: 'beam', x, y, t: 0, max: ev.lv5 ? 0.5 : 0.35, lv5: ev.lv5 });
            this.flash(x, y, P(ev.r) * 1.5, ev.lv5 ? '#fff6c0' : '#ffe680', 0.3);
            this.ring(x, y, 5, P(ev.r) * 1.6, 0.4, '#ffd84f', 3);
            shake(ev.lv5 ? 7 : 4, 'orbital');
            for (let i = 0; i < 14; i++) this.parts.push({ x, y, vx: rand(-150, 150), vy: rand(-150, 150), t: 0, max: 0.5, color: '#ffe680', size: 3 });
          }
          break;
        }
        case 'fire':
          if (ev.kind === 'cannon') {
            const x = P(ev.x) + Math.cos(ev.ang) * T * 0.42, y = P(ev.y) + Math.sin(ev.ang) * T * 0.42, s = S('cannon');
            if (s === 1) this.flash(x, y, ev.heavy ? 10 : 6, '#ffffff', 0.06);
            else {
              this.flash(x, y, ev.heavy ? 14 : 8, '#ffd080', 0.08);
              if (s === 2) for (let i = 0; i < (ev.heavy ? 4 : 2); i++) this.parts.push({ x, y, vx: Math.cos(ev.ang) * 30 + rand(-15, 15), vy: Math.sin(ev.ang) * 30 + rand(-15, 15), t: 0, max: 0.6, color: 'rgba(170,170,180,0.45)', size: rand(4, 6), smoke: true });
            }
          }
          break;
        case 'shieldPulse': {
          const x = P(ev.x), y = P(ev.y), r = P(ev.r);
          this.columns.push({ kind: 'hexdome', x, y, r, t: 0, max: 0.9 });
          this.ring(x, y, 10, r, 0.6, '#ffc83d', 4);
          break;
        }
        case 'emp': {
          const x = P(ev.x), y = P(ev.y), r = P(ev.r);
          this.ring(x, y, 10, r, 0.5, '#d49cff', 6);
          this.ring(x, y, 10, r * 0.8, 0.4, '#ffffff', 2);
          this.columns.push({ kind: 'emp', x, y, r, t: 0, max: 0.6 });
          for (const id of ev.towers) {
            const tw = game.towers.find((t) => t.id === id);
            if (tw) this.bolts.push({ pts: [{ x, y }, { x: P(tw.x), y: P(tw.y) }], t: 0, max: 0.3, color: '#d49cff' });
          }
          this.shake = Math.max(this.shake, 6);
          break;
        }
        case 'phase': this.ring(P(ev.x), P(ev.y), ev.on ? 50 : 6, ev.on ? 6 : 50, 0.5, '#b48cff', 3); break;
        case 'roar': {
          const x = P(ev.x), y = P(ev.y);
          for (let i = 0; i < 3; i++) this.ring(x, y, 10, 420 + i * 80, 1.0 + i * 0.2, '#b48cff', 6 - i * 1.5);
          this.columns.push({ kind: 'roar', t: 0, max: 0.8 });
          this.shake = Math.max(this.shake, 10);
          break;
        }
        case 'brood': case 'release': case 'split':
          this.ring(P(ev.x), P(ev.y), 4, 26, 0.35, ev.type === 'split' ? '#ff8ff0' : '#c8d43a', 2); break;
        case 'burrow':
          for (let i = 0; i < 8; i++) this.parts.push({ x: P(ev.x), y: P(ev.y), vx: rand(-60, 60), vy: rand(-60, 60), t: 0, max: 0.4, color: '#8a6236', size: 3 });
          break;
        // ── 第 51 波之後的新特效 ──
        case 'miss':
          this.texts.push({ x: P(ev.x), y: P(ev.y) - 12, text: '閃避', t: 0, max: 0.5, color: '#ffc8ef', size: 11 });
          break;
        case 'blink':
          this.ring(P(ev.x), P(ev.y), 4, 22, 0.3, '#f4ff6a', 2);
          for (let i = 0; i < 6; i++) this.parts.push({ x: P(ev.x), y: P(ev.y), vx: rand(-70, 70), vy: rand(-70, 70), t: 0, max: 0.3, color: '#ffffff', size: 2 });
          break;
        case 'rebirth': {
          const x = P(ev.x), y = P(ev.y);
          this.flash(x, y, 70, 'rgba(255,190,80,0.9)', 0.6);
          this.ring(x, y, 5, 80, 0.7, '#ffd040', 4);
          for (let i = 0; i < 26; i++) this.parts.push({ x, y, vx: rand(-60, 60), vy: rand(-180, -40), t: 0, max: rand(0.5, 1.0), color: i % 2 ? '#ffae3d' : '#ff5a1f', size: 3 });
          this.texts.push({ x, y: y - 24, text: '浴火重生！', t: 0, max: 1.2, color: '#ffd040', size: 16 });
          break;
        }
        case 'devour': {
          const x = P(ev.x), y = P(ev.y);
          for (const p of ev.pts) {
            for (let i = 0; i < 6; i++) this.parts.push({ x: P(p.x) + rand(-6, 6), y: P(p.y) + rand(-6, 6), tx: x, ty: y, t: 0, max: 0.6, color: i % 2 ? '#ff3d6e' : '#ffd0dc', size: 3, suck: true });
          }
          this.columns.push({ kind: 'hole', x, y, r: 70, t: 0, max: 0.8, color: '#ff3d6e' });
          this.texts.push({ x, y: y - 34, text: '吞噬 ×' + ev.pts.length, t: 0, max: 1, color: '#ff8aa8', size: 15 });
          break;
        }
        case 'gravCrush': {
          const x = P(ev.x), y = P(ev.y), r = P(ev.r);
          this.ring(x, y, r, 8, 0.6, '#ff3d6e', 5);
          this.ring(x, y, r * 1.1, r * 0.3, 0.7, '#ffd0dc', 2);
          for (const id of ev.towers) {
            const tw = game.towers.find((t) => t.id === id);
            if (tw) this.bolts.push({ pts: [{ x, y }, { x: P(tw.x), y: P(tw.y) }], t: 0, max: 0.35, color: '#ff3d6e' });
          }
          this.shake = Math.max(this.shake, 7);
          break;
        }
        case 'thunder': {
          const s = S('tesla'), col = ['#bfe8ff', '#d8a8ff', '#7dfcff'][s];
          for (const p of ev.pts) {
            const x = P(p.x), y = P(p.y);
            this.bolts.push({ pts: [{ x: x + rand(-20, 20), y: 0 }, { x: x + rand(-15, 15), y: y * 0.5 }, { x, y }], t: 0, max: 0.3, color: col, lv5: true, fork: s === 1, straight: s === 2 });
            this.flash(x, y, 26, s === 1 ? 'rgba(230,200,255,0.9)' : 'rgba(220,245,255,0.9)', 0.2);
          }
          shake(4, 'tesla');
          break;
        }
        case 'rip': {
          const s = S('ripper'), x = P(ev.x), y = P(ev.y), tx = P(ev.tx), ty = P(ev.ty);
          if (s === 1) {
            this.bolts.push({ pts: [{ x, y }, { x: tx, y: ty }], t: 0, max: 0.16, color: '#b06bff', fork: true });
            this.ring(tx, ty, 3, 14, 0.25, ev.lv5 ? '#ffffff' : '#b06bff', 2);
          } else if (s === 2) {
            // 量子粒子：一串小光點飛向目標
            for (let i = 0; i < 7; i++) { const k = i / 7; this.parts.push({ x: x + (tx - x) * k * 0.5 + rand(-4, 4), y: y + (ty - y) * k * 0.5 + rand(-4, 4), tx, ty, t: 0, max: 0.22, color: i % 2 ? '#ffffff' : '#2fffc0', size: 2.5, suck: true, fast: true }); }
            this.ring(tx, ty, 10, 2, 0.2, ev.lv5 ? '#ffffff' : '#2fffc0', 1.5);
          } else {
            this.bolts.push({ pts: [{ x, y }, { x: tx, y: ty }], t: 0, max: 0.12, color: '#2fffc0' });
            this.ring(tx, ty, 3, 14, 0.25, ev.lv5 ? '#ffffff' : '#2fffc0', 2);
          }
          break;
        }
        case 'rift': {
          const x = P(ev.x), y = P(ev.y), s = S('ripper'), col = ['#2fffc0', '#b06bff', '#2fffc0'][s];
          this.ring(x, y, 6, P(ev.r), 0.5, col, s === 2 ? 2 : 4);
          for (const p of ev.pts) {
            if (s === 2) {
              const px = P(p.x), py = P(p.y);
              this.ring(px, py, 22, 2, 0.4, '#e8fff8', 2);
              for (let i = 0; i < 8; i++) { const a = rand(0, TAU); this.parts.push({ x: px + Math.cos(a) * 24, y: py + Math.sin(a) * 24, tx: px, ty: py, t: 0, max: 0.4, color: '#2fffc0', size: 2.5, suck: true }); }
            } else this.columns.push({ kind: 'rift', x: P(p.x), y: P(p.y), t: 0, max: 0.5, color: col });
          }
          break;
        }
        case 'lance':
          this.columns.push({ kind: 'lance', x: P(ev.x), y: P(ev.y), ex: P(ev.ex), ey: P(ev.ey), t: 0, max: ev.lv5 ? 0.3 : 0.22, lv5: ev.lv5, style: S('plasma') });
          break;
        case 'supernova': {
          const x = P(ev.x), y = P(ev.y), r = P(ev.r), s = S('plasma');
          const pal = [['rgba(255,140,120,0.9)', '#ff5050', '#ffe0c0'], ['rgba(150,210,255,0.9)', '#5ab8ff', '#e0f4ff'], ['rgba(255,170,110,0.9)', '#ff7a30', '#fff0c0']][s];
          this.flash(x, y, r * 1.2, pal[0], 0.5);
          this.ring(x, y, 8, r, 0.6, '#ffffff', 6);
          this.ring(x, y, 8, r * 1.2, 0.8, pal[1], 3);
          if (s === 2) this.ring(x, y, r * 1.2, 8, 0.7, pal[2], 2);
          for (let i = 0; i < 40; i++) { const a = rand(0, TAU), v = rand(100, 260); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, max: rand(0.4, 0.8), color: i % 3 ? pal[1] : pal[2], size: 3 }); }
          shake(9, 'plasma');
          break;
        }
        case 'leak':
          this.hurt = 1; this.shake = Math.max(this.shake, ev.cost > 1 ? 22 : 12);
          this.texts.push({ x: this.W * 0.1, y: this.H * 0.75, text: '防線被突破！ -' + (ev.cost || 1), t: 0, max: 1.4, color: '#ff4d6a', size: 22 });
          break;
        case 'build': case 'upgrade': {
          const x = P(ev.x), y = P(ev.y);
          this.ring(x, y, 4, T * 0.7, 0.4, ev.color, 3);
          if (ev.type === 'upgrade') {
            const big = ev.level === 5 || ev.level === 10;
            this.texts.push({ x, y: y - 16, text: ev.level === 10 ? '終極技能解鎖！' : ev.level === 5 ? 'Lv5！技能解鎖' : 'Lv' + ev.level, t: 0, max: big ? 1.4 : 1, color: big ? '#ffffff' : ev.level > 5 ? '#ffd84f' : ev.color, size: big ? 16 : 13 });
            if (ev.level === 10) {
              this.ring(x, y, 6, T * 2.2, 0.8, '#ffd84f', 4);
              this.flash(x, y, T * 1.6, 'rgba(255,240,180,0.8)', 0.5);
              this.shake = Math.max(this.shake, 5);
            }
            if (big) {
              this.columns.push({ kind: 'beam', x, y, t: 0, max: 0.6, color: ev.color });
              for (let i = 0; i < 20; i++) this.parts.push({ x, y, vx: rand(-40, 40), vy: rand(-200, -60), t: 0, max: 0.8, color: ev.color, size: 3 });
            }
          }
          break;
        }
        case 'sell': this.texts.push({ x: P(ev.x), y: P(ev.y), text: '已拆除', t: 0, max: 0.8, color: '#aaa', size: 12 }); break;
        case 'won': this.end = 'won'; this.endT = 0; break;
        case 'lost': this.end = 'lost'; this.endT = 0; this.shake = 20; break;
      }
    }
    ring(x, y, r0, r1, max, color, w) { this.rings.push({ x, y, r0, r1, t: 0, max, color, w }); }
    flash(x, y, r, color, max) { this.flashes.push({ x, y, r, color, t: 0, max }); }

    /* ---------- 每一格畫面 ---------- */
    draw(game, dt, ui) {
      const c = this.c;
      this.t += dt;
      c.save();
      if (this.shake > 0) {
        c.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));
        this.shake = Math.max(0, this.shake - dt * 40);
      }
      c.drawImage(this.bg, 0, 0);
      this.drawPathFlow(c);
      this.drawPortals(c);

      // 建造中：顯示可放置的格子
      if (ui.dragType) this.drawPlacement(c, game, ui);

      // 燃燒區
      for (const z of game.zones) {
        const x = z.x * T, y = z.y * T;
        const g = c.createRadialGradient(x, y, 0, x, y, z.r * T);
        g.addColorStop(0, `rgba(255,200,80,${0.5 * Math.min(1, z.t)})`); g.addColorStop(1, 'rgba(255,80,0,0)');
        c.fillStyle = g; c.beginPath(); c.arc(x, y, z.r * T, 0, TAU); c.fill();
        if (Math.random() < 0.5) this.parts.push({ x: x + rand(-20, 20), y: y + rand(-20, 20), vx: 0, vy: -50, t: 0, max: 0.5, color: '#ffb040', size: 2 });
      }

      // 屍體（一下子就淡出消失）
      for (const k of this.corpses) {
        k.t += dt;
        const a = 1 - k.t / k.max;
        c.save(); c.translate(k.x, k.y + (k.air ? k.t * 40 : 0)); c.rotate(k.ang);
        c.globalAlpha = Math.max(0, a) * 0.9;
        c.filter = 'grayscale(1) brightness(0.45)';
        c.scale(1, 1 - k.t * 0.5);
        TD.Sprites.monsterTop(c, k.type, TD.MONSTERS[k.type].size * T, 0, null);
        c.restore();
      }
      c.filter = 'none';
      this.corpses = this.corpses.filter((k) => k.t < k.max);

      // 地面怪 → 設施 → 空中怪（空中怪在最上層）
      const ground = game.monsters.filter((m) => !m.air), air = game.monsters.filter((m) => m.air);
      for (const m of ground) this.drawMonster(c, m);
      for (const t of game.towers) this.drawTower(c, game, t, ui);
      this.drawBeams(c, game);
      for (const m of air) this.drawMonster(c, m);
      this.drawProjectiles(c, game);
      this.drawEffects(c, dt);

      // 選取設施的射程
      if (ui.selected) {
        const t = ui.selected;
        c.beginPath(); c.arc(t.x * T, t.y * T, game.range(t) * T, 0, TAU);
        c.fillStyle = t.def.color + '14'; c.fill();
        c.setLineDash([6, 6]); c.strokeStyle = t.def.color + 'cc'; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]);
      }
      c.restore();

      // 受傷：紅色暈影
      if (this.hurt > 0) {
        const g = c.createRadialGradient(this.W / 2, this.H / 2, this.H * 0.3, this.W / 2, this.H / 2, this.W * 0.65);
        g.addColorStop(0, 'rgba(255,0,40,0)'); g.addColorStop(1, `rgba(255,0,40,${0.6 * this.hurt})`);
        c.fillStyle = g; c.fillRect(0, 0, this.W, this.H);
        this.hurt = Math.max(0, this.hurt - dt * 1.2);
      }
      if (this.end) this.drawEnd(c, dt);
    }

    drawPathFlow(c) {
      // 路面上的箭頭流動，提示怪獸前進方向
      c.save();
      c.fillStyle = 'rgba(80,200,255,0.18)';
      for (let pi = 0; pi < TD.paths.length; pi++) {
        const p = TD.paths[pi];
        for (let d = (this.t * 0.8) % 1.2; d < p.length; d += 1.2) {
          const q = TD.posAt(pi, d);
          c.save(); c.translate(q.x * T, q.y * T); c.rotate(q.ang);
          poly(c, [[6, 0], [-4, -6], [-1, 0], [-4, 6]], 'rgba(80,200,255,0.16)');
          c.restore();
        }
      }
      c.restore();
    }
    drawPortals(c) {
      for (let pi = 0; pi < TD.paths.length; pi++) {
        const p = TD.posAt(pi, 0.35);
        const x = p.x * T, y = p.y * T;
        c.save(); c.translate(x, y);
        glow(c, '#ff3b6b', 18);
        for (let i = 0; i < 3; i++) {
          c.save(); c.rotate(this.t * (1.5 + i) * (i % 2 ? -1 : 1));
          c.beginPath(); c.arc(0, 0, 14 + i * 5, 0, 4); c.strokeStyle = `rgba(255,${60 + i * 50},120,0.8)`; c.lineWidth = 2; c.stroke();
          c.restore();
        }
        noGlow(c);
        c.restore();
      }
    }

    drawPlacement(c, game, ui) {
      const def = TD.TOWERS[ui.dragType];
      for (let r = 0; r < TD.ROWS; r++)
        for (let col = 0; col < TD.COLS; col++) {
          if (TD.grid[r][col] !== 'pad' || game.occupied[col + ',' + r]) continue;
          c.fillStyle = 'rgba(90,255,170,0.07)';
          c.fillRect(col * T + 3, r * T + 3, T - 6, T - 6);
        }
      if (ui.hover) {
        const { c: hc, r: hr } = ui.hover;
        const ok = game.canPlace(ui.dragType, hc, hr);
        const x = (hc + 0.5) * T, y = (hr + 0.5) * T;
        c.beginPath(); c.arc(x, y, def.range * T, 0, TAU);
        c.fillStyle = ok ? 'rgba(90,255,170,0.10)' : 'rgba(255,70,90,0.10)'; c.fill();
        c.strokeStyle = ok ? 'rgba(90,255,170,0.8)' : 'rgba(255,70,90,0.8)'; c.lineWidth = 1.5; c.stroke();
        c.save(); c.globalAlpha = 0.75; c.translate(x, y);
        TD.Sprites.towerTop(c, ui.dragType, T, Math.PI, 1, this.t, false);
        c.restore();
        rrect(c, hc * T + 2, hr * T + 2, T - 4, T - 4, 5, null, ok ? '#5affaa' : '#ff4660', 2);
      }
    }

    drawTower(c, game, t, ui) {
      c.save(); c.translate(t.x * T, t.y * T);
      const dis = t.disabledT > 0;
      if (t.level >= 5) {
        glow(c, t.def.color, 14 + 6 * Math.sin(this.t * 3));
        circ(c, 0, 0, T * 0.46, null, t.def.color + '66', 2);
        noGlow(c);
      }
      TD.Sprites.towerTop(c, t.type, T, t.ang, t.level, this.t, dis);
      if (dis) {
        // EMP：設施停擺時冒電火花
        c.fillStyle = 'rgba(30,0,50,0.45)'; c.fillRect(-T * 0.42, -T * 0.42, T * 0.84, T * 0.84);
        c.strokeStyle = '#d49cff'; c.lineWidth = 1.5;
        for (let i = 0; i < 2; i++) {
          c.beginPath(); let x = rand(-18, 18), y = rand(-18, 18); c.moveTo(x, y);
          for (let k = 0; k < 3; k++) { x += rand(-10, 10); y += rand(-10, 10); c.lineTo(x, y); }
          c.stroke();
        }
        c.fillStyle = '#e8c8ff'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.fillText('EMP', 0, -T * 0.48);
      }
      // 被時滯織主拖慢：藍色時鐘指針；被重力壓制：紅色往內縮的框
      if (t.timeSlowed && !dis) {
        c.save(); c.rotate(this.t * 0.8); c.globalAlpha = 0.7;
        circ(c, 0, 0, T * 0.44, null, '#56e0ff', 1.5); line(c, 0, 0, T * 0.3, 0, '#56e0ff', 2);
        c.restore(); c.globalAlpha = 1;
      }
      if (t.rangeDebuffT > 0) {
        const k = 0.85 + 0.1 * Math.sin(this.t * 8);
        rrect(c, -T * 0.46 * k, -T * 0.46 * k, T * 0.92 * k, T * 0.92 * k, 6, null, '#ff3d6e', 2);
      }
      if (ui.selected === t) rrect(c, -T * 0.48, -T * 0.48, T * 0.96, T * 0.96, 6, null, '#ffffff', 2);
      this.drawLevel(c, t.level, t.def.color);
      c.restore();
    }
    // 等級：數字直接寫在設施左下角（1~4 白字、5~9 金字、10 發光）
    drawLevel(c, lv, color) {
      const txt = String(lv);
      c.font = 'bold 12px "Segoe UI", Arial, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      const w = c.measureText(txt).width + 6, h = 14, x = -T * 0.48, y = T * 0.48 - h;
      const fg = lv >= 10 ? '#ffffff' : lv >= 5 ? '#ffd84f' : '#e8f0ff';
      const border = lv >= 10 ? '#ffd84f' : lv >= 5 ? '#ffd84f99' : color + 'aa';
      if (lv >= 10) glow(c, '#ffd84f', 8);
      rrect(c, x, y, w, h, 3, lv >= 10 ? 'rgba(90,60,0,0.9)' : 'rgba(0,0,0,0.78)', border, 1);
      noGlow(c);
      c.fillStyle = fg; c.fillText(txt, x + 3, y + h - 3);
    }

    drawMonster(c, m) {
      const def = m.def, r = def.size * T;
      const x = m.x * T, y = m.y * T;
      c.save(); c.translate(x, y);
      // 時滯織主的力場範圍
      if (def.ability === 'chrono') {
        const R = def.auraR * T;
        c.save(); c.globalAlpha = 0.12 + 0.04 * Math.sin(this.t * 2);
        circ(c, 0, 0, R, '#56e0ff'); c.globalAlpha = 0.5;
        c.setLineDash([10, 8]); c.lineDashOffset = -this.t * 20; circ(c, 0, 0, R, null, '#9ff0ff', 1.5); c.setLineDash([]);
        c.restore();
      }
      if (def.healAura) { c.globalAlpha = 0.15 + 0.05 * Math.sin(this.t * 3); circ(c, 0, 0, def.healAura.r * T, null, '#7fffb0', 2); c.globalAlpha = 1; }
      if (m.shield > 0) {
        glow(c, '#ffc83d', 10);
        c.save(); c.rotate(this.t);
        poly(c, TD.Sprites.util.ngon(6, r * 1.25, 0), 'rgba(255,200,61,0.12)', 'rgba(255,220,120,0.8)', 1.5);
        c.restore(); noGlow(c);
      }
      c.save();
      c.rotate(m.ang);
      if (m.phased) c.globalAlpha = 0.25 + 0.1 * Math.sin(this.t * 20);
      TD.Sprites.monsterTop(c, m.type, r, this.t + m.id, m);
      if (m.hitFlash > 0) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5; TD.Sprites.monsterTop(c, m.type, r, this.t + m.id, m); }
      c.restore();
      // 狀態圖示
      if (m.slowT > 0) { c.globalAlpha = 0.6; circ(c, 0, 0, r * 1.05, 'rgba(160,230,255,0.25)', '#bff4ff', 1); c.globalAlpha = 1; }
      if (m.stunT > 0) {
        for (let i = 0; i < 3; i++) { const a = this.t * 6 + i * 2.1; circ(c, Math.cos(a) * r * 0.7, -r - 4 + Math.sin(a) * 3, 2.5, '#fff6a0'); }
      }
      if (m.burnT > 0 && Math.random() < 0.4) this.parts.push({ x: x + rand(-r, r), y: y + rand(-r, r), vx: 0, vy: -40, t: 0, max: 0.4, color: '#ff7050', size: 2 });
      if (m.markT > 0) { c.globalAlpha = 0.7; poly(c, TD.Sprites.util.ngon(4, r * 1.15, this.t * 2), null, '#2fffc0', 1.2); c.globalAlpha = 1; }
      if (m.brittleT > 0) { c.globalAlpha = 0.5; circ(c, 0, 0, r * 0.9, 'rgba(230,250,255,0.35)'); c.globalAlpha = 1; }
      if (m.inAura && def.ability !== 'chrono') { c.globalAlpha = 0.6; line(c, -r * 1.3, 0, -r * 2, 0, '#9ff0ff', 2); c.globalAlpha = 1; }
      if (m.shredT > 0) { c.fillStyle = '#ffd84f'; c.font = 'bold 10px sans-serif'; c.textAlign = 'center'; c.fillText('▼', r + 4, -r); }
      if (m.hasteT > 0) { c.globalAlpha = 0.6; line(c, -r * 1.4, -r * 0.4, -r * 2.2, -r * 0.4, '#b48cff', 2); line(c, -r * 1.4, r * 0.4, -r * 2.2, r * 0.4, '#b48cff', 2); c.globalAlpha = 1; }
      // 血條
      if (!m.burrowed) {
        const w = Math.max(22, r * 2.2), h = def.rank === 'minion' ? 3 : 5, yy = -r - (def.air ? 14 : 9);
        c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(-w / 2 - 1, yy - 1, w + 2, h + 2);
        const k = Math.max(0, m.hp / m.maxHp);
        c.fillStyle = k > 0.5 ? '#5aff7a' : k > 0.25 ? '#ffd24a' : '#ff4d4d';
        c.fillRect(-w / 2, yy, w * k, h);
        if (m.shield > 0) { c.fillStyle = '#ffe08a'; c.fillRect(-w / 2, yy - 3, w * Math.min(1, m.shield / m.maxHp), 2); }
        if (def.rank === 'elite') {
          c.font = 'bold 12px "Microsoft JhengHei", sans-serif'; c.textAlign = 'center';
          c.fillStyle = def.color; c.fillText('【菁英】' + def.name, 0, yy - 5);
        } else if (def.rank === 'epic') {
          c.font = '11px "Microsoft JhengHei", sans-serif'; c.textAlign = 'center';
          c.fillStyle = '#ffb0f0'; c.fillText(def.name, 0, yy - 4);
        }
      }
      c.restore();
    }

    drawBeams(c, game) {
      const s = S('prism');
      for (const t of game.towers) {
        if (t.type !== 'prism' || !t.beam.length) continue;
        const sx = t.x * T, sy = t.y * T;
        t.beam.forEach((id, i) => {
          const m = game.monsters.find((o) => o.id === id);
          if (!m) return;
          const w = (i === 0 ? 3 : 2) * (t.beamMult || 1);
          const ex = m.x * T, ey = m.y * T;
          c.save();
          if (s === 1) {
            // 彩虹光譜：顏色會一直變
            const hue = (this.t * 160 + i * 70) % 360;
            glow(c, `hsl(${hue},100%,60%)`, 16);
            line(c, sx, sy, ex, ey, `hsla(${hue},100%,60%,0.6)`, w * 2.2);
            line(c, sx, sy, ex, ey, '#ffffff', w * 0.6);
            circ(c, ex, ey, 4 + w, `hsla(${(hue + 40) % 360},100%,75%,0.75)`);
          } else if (s === 2) {
            // 脈衝光束：一段一段往前送的能量
            glow(c, '#ff4fd8', 12);
            line(c, sx, sy, ex, ey, 'rgba(255,79,216,0.25)', w * 1.6);
            c.setLineDash([10, 8]); c.lineDashOffset = -this.t * 120;
            line(c, sx, sy, ex, ey, '#ffc0f2', w * (1 + 0.3 * Math.sin(this.t * 20)));
            c.setLineDash([]);
            circ(c, ex, ey, (4 + w) * (0.8 + 0.3 * Math.sin(this.t * 20)), 'rgba(255,200,245,0.7)');
          } else {
            glow(c, '#ff4fd8', 16);
            line(c, sx, sy, ex, ey, 'rgba(255,79,216,0.55)', w * 2.2);
            line(c, sx, sy, ex, ey, '#ffe0fa', w * 0.7);
            circ(c, ex, ey, 4 + w, 'rgba(255,200,245,0.7)');
          }
          noGlow(c);
          c.restore();
        });
      }
    }

    drawProjectiles(c, game) {
      for (const p of game.projectiles) {
        const x = p.x * T, y = p.y * T;
        // 砲彈、冰彈的飛行方向（朝目標）
        const aim = () => { const tx = p.target && p.target.hp > 0 ? p.target.x : p.tx, ty = p.target && p.target.hp > 0 ? p.target.y : p.ty; return Math.atan2(ty - p.y, tx - p.x); };
        const trail = (color, w) => { c.beginPath(); p.trail.forEach((q, i) => (i ? c.lineTo(q.x * T, q.y * T) : c.moveTo(q.x * T, q.y * T))); c.strokeStyle = color; c.lineWidth = w; c.stroke(); };
        switch (p.kind) {
          case 'shell': case 'heavy': {
            const heavy = p.kind === 'heavy', s = S('cannon');
            if (s === 1) {
              // 曳光彈：一條亮線
              const a = aim(), L = heavy ? 22 : 14;
              glow(c, '#ffe9a0', 10);
              line(c, x - Math.cos(a) * L, y - Math.sin(a) * L, x, y, 'rgba(255,240,170,0.9)', heavy ? 4 : 2);
              circ(c, x, y, heavy ? 3 : 1.8, '#ffffff');
              noGlow(c);
            } else if (s === 2) {
              circ(c, x, y, heavy ? 6 : 3.5, '#2b2b30', '#9a9aa5', 1.2);
              if (Math.random() < 0.35) this.parts.push({ x, y, vx: rand(-8, 8), vy: rand(-8, 8), t: 0, max: 0.5, color: 'rgba(160,160,170,0.4)', size: heavy ? 5 : 3.5, smoke: true });
            } else if (heavy) { glow(c, '#fff', 12); circ(c, x, y, 6, '#ffffff', '#ff9f43', 2); noGlow(c); }
            else circ(c, x, y, 3.5, '#ffd080', '#7a4a10', 1);
            break;
          }
          case 'frost': {
            const s = S('cryo');
            if (s === 1) {
              // 雪花：六芒的雪花一邊轉一邊飛
              c.save(); c.translate(x, y); c.rotate(this.t * 5); glow(c, '#ffffff', 8);
              for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); line(c, -6, 0, 6, 0, '#ffffff', 1.6); }
              noGlow(c); c.restore();
            } else if (s === 2) {
              // 冰錐：細長尖刺朝目標飛
              c.save(); c.translate(x, y); c.rotate(aim()); glow(c, '#7fd8ff', 8);
              poly(c, [[9, 0], [-6, -3], [-3, 0], [-6, 3]], '#e8fdff', '#7fd8ff', 1);
              noGlow(c); c.restore();
            } else { glow(c, '#9ef0ff', 8); poly(c, TD.Sprites.util.ngon(4, 5, this.t * 8).map(([a, b]) => [a + x, b + y]), '#e8fdff'); noGlow(c); }
            break;
          }
          case 'missile': {
            const s = S('missile');
            if (s === 2) {
              // 能量飛彈：一顆發光的能量球
              trail('rgba(80,240,255,0.45)', 3);
              glow(c, '#4ff0ff', 12); circ(c, x, y, 4, '#e0ffff'); noGlow(c);
              break;
            }
            trail(s === 1 ? 'rgba(255,140,50,0.7)' : 'rgba(200,255,190,0.45)', s === 1 ? 3 : 2);
            c.save(); c.translate(x, y); c.rotate(Math.atan2(p.vy, p.vx));
            rrect(c, -5, -2, 10, 4, 1, '#e8f0e8'); poly(c, [[5, -2], [8, 0], [5, 2]], '#ff4d4d');
            if (s === 1) { glow(c, '#ff6a2a', 10); circ(c, -7, 0, 3.5 + Math.random(), '#ffb040'); noGlow(c); }
            else circ(c, -6, 0, 2.5, '#ffb040');
            c.restore();
            break;
          }
          case 'nuke': {
            const s = S('missile');
            if (s === 2) {
              trail('rgba(80,240,255,0.6)', 5);
              glow(c, '#4ff0ff', 18); circ(c, x, y, 8, '#e0ffff', '#4ff0ff', 2); noGlow(c);
              break;
            }
            trail(s === 1 ? 'rgba(255,120,40,0.75)' : 'rgba(255,220,120,0.6)', s === 1 ? 5 : 4);
            c.save(); c.translate(x, y); c.rotate(Math.atan2(p.vy, p.vx));
            glow(c, s === 1 ? '#ff6a2a' : '#7dff6a', 14);
            rrect(c, -8, -4, 16, 8, 3, '#e8f0e8', s === 1 ? '#ff6a2a' : '#7dff6a', 1.5); poly(c, [[8, -4], [13, 0], [8, 4]], '#ffd84f');
            noGlow(c);
            c.restore();
            break;
          }
          case 'orbital': {
            // 瞄準標記：收縮的準星（雷射掃描風格是藍色方框）
            const k = Math.max(0, p.delay / 0.45), s = S('orbital');
            const col = s === 2 ? '#5af0ff' : s === 1 ? '#ffe9a0' : '#ffd84f';
            c.save(); c.translate(x, y);
            const rr = 10 + k * 20;
            if (s === 2) {
              for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); c.beginPath(); c.moveTo(rr, rr - 7); c.lineTo(rr, rr); c.lineTo(rr - 7, rr); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); }
              line(c, -4, 0, 4, 0, col, 1); line(c, 0, -4, 0, 4, col, 1);
            } else {
              c.rotate(this.t * 4);
              c.strokeStyle = col; c.lineWidth = 2;
              c.beginPath(); c.arc(0, 0, rr, 0, TAU); c.stroke();
              for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); line(c, rr - 5, 0, rr + 6, 0, col, 2); }
            }
            c.restore();
            break;
          }
        }
      }
    }

    drawEffects(c, dt) {
      for (const f of this.flashes) {
        f.t += dt;
        const a = 1 - f.t / f.max;
        const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
        g.addColorStop(0, f.color); g.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = Math.max(0, a); c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y, f.r, 0, TAU); c.fill(); c.globalAlpha = 1;
      }
      this.flashes = this.flashes.filter((f) => f.t < f.max);

      for (const col of this.columns) {
        col.t += dt;
        const k = col.t / col.max, a = 1 - k;
        if (col.kind === 'beam') {
          const color = col.color || '#ffe680';
          const w = (col.w0 || (col.lv5 ? 26 : 16)) * (1 - k * 0.6);
          const g = c.createLinearGradient(col.x - w, 0, col.x + w, 0);
          g.addColorStop(0, 'rgba(255,230,120,0)'); g.addColorStop(0.5, col.color ? color : 'rgba(255,250,220,1)'); g.addColorStop(1, 'rgba(255,230,120,0)');
          c.globalAlpha = a; c.fillStyle = g; c.fillRect(col.x - w, 0, w * 2, col.y);
          ell(c, col.x, col.y, w * 1.6, w * 0.6, 0, color);
          c.globalAlpha = 1;
        } else if (col.kind === 'hole') {
          c.save(); c.translate(col.x, col.y);
          const r = col.r * (k < 0.3 ? k / 0.3 : 1) * 0.5;
          c.globalAlpha = a;
          for (let i = 0; i < 5; i++) {
            c.rotate(this.t * 4);
            c.beginPath(); c.arc(0, 0, r * (0.4 + i * 0.15), 0, 2.4);
            c.strokeStyle = i % 2 ? (col.color2 || (col.color ? '#ffd0dc' : '#c9a8ff')) : col.color || '#7b3cff'; c.lineWidth = 3; c.stroke();
          }
          glow(c, col.color || '#7b3cff', 30); circ(c, 0, 0, r * 0.35, '#000'); noGlow(c);
          c.restore(); c.globalAlpha = 1;
        } else if (col.kind === 'rift') {
          // 維度崩解：目標身上裂開一道發光的縫
          c.save(); c.translate(col.x, col.y); c.globalAlpha = a;
          glow(c, col.color || '#2fffc0', 16);
          c.beginPath(); c.moveTo(0, -22 * (0.4 + k));
          for (let i = 1; i <= 5; i++) c.lineTo((i % 2 ? 6 : -6) * (1 - k), -22 * (0.4 + k) + i * 9 * (0.4 + k));
          c.strokeStyle = '#e8fff8'; c.lineWidth = 3; c.stroke();
          noGlow(c); c.restore(); c.globalAlpha = 1;
        } else if (col.kind === 'lance') {
          // 電漿奔流：一道由粗變細的直線
          c.save(); c.globalAlpha = a;
          if (col.style === 2) {
            // 螺旋奔流：兩股電漿繞著中心線轉
            const dx = col.ex - col.x, dy = col.ey - col.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
            glow(c, '#ff5050', 14);
            line(c, col.x, col.y, col.ex, col.ey, '#ffe0e0', 2 * a + 1);
            for (const ph of [0, Math.PI]) {
              c.beginPath();
              for (let i = 0; i <= 48; i++) {
                const f = i / 48, o = Math.sin(f * L / 9 + ph - this.t * 30) * (col.lv5 ? 9 : 6) * (0.5 + a * 0.5);
                const px = col.x + dx * f + nx * o, py = col.y + dy * f + ny * o;
                i ? c.lineTo(px, py) : c.moveTo(px, py);
              }
              c.strokeStyle = ph ? '#ffb040' : '#ff5050'; c.lineWidth = 2.5; c.stroke();
            }
          } else {
            const blue = col.style === 1;
            glow(c, blue ? '#5ab8ff' : '#ff5050', 18);
            line(c, col.x, col.y, col.ex, col.ey, blue ? 'rgba(90,184,255,0.6)' : 'rgba(255,80,80,0.6)', (col.lv5 ? 14 : 10) * a);
            line(c, col.x, col.y, col.ex, col.ey, blue ? '#f0faff' : '#ffe0e0', 3 * a + 1);
          }
          noGlow(c); c.restore(); c.globalAlpha = 1;
        } else if (col.kind === 'hexdome') {
          c.save(); c.translate(col.x, col.y); c.globalAlpha = a * 0.7;
          const R = col.r * Math.min(1, k * 3);
          for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
            const hx = i * 26 + (j % 2 ? 13 : 0), hy = j * 22;
            if (Math.hypot(hx, hy) > R) continue;
            poly(c, TD.Sprites.util.ngon(6, 11, 0).map(([a1, b1]) => [a1 + hx, b1 + hy]), 'rgba(255,200,61,0.10)', 'rgba(255,220,120,0.6)', 1);
          }
          c.restore(); c.globalAlpha = 1;
        } else if (col.kind === 'emp') {
          c.save(); c.globalAlpha = a * 0.5;
          c.fillStyle = 'rgba(180,77,255,0.25)'; c.beginPath(); c.arc(col.x, col.y, col.r, 0, TAU); c.fill();
          for (let i = 0; i < 4; i++) { c.fillStyle = 'rgba(220,180,255,0.4)'; c.fillRect(col.x - col.r, col.y - col.r + rand(0, col.r * 2), col.r * 2, 2); }
          c.restore(); c.globalAlpha = 1;
        } else if (col.kind === 'roar') {
          c.fillStyle = `rgba(90,30,180,${0.3 * a})`; c.fillRect(0, 0, this.W, this.H);
        } else if (col.kind === 'mark') {
          // 衛星炮瞄準時從天而降的細光
          c.globalAlpha = 0.5 * a; line(c, col.x, 0, col.x, col.y, col.color || '#ffe680', 1.5); c.globalAlpha = 1;
        } else if (col.kind === 'laser') {
          // 雷射掃描：細藍光從天而降，地面一個十字準星
          c.save(); c.globalAlpha = a;
          glow(c, '#5af0ff', 16);
          line(c, col.x, 0, col.x, col.y, 'rgba(90,240,255,0.35)', col.lv5 ? 10 : 7);
          line(c, col.x, 0, col.x, col.y, '#e8ffff', col.lv5 ? 3 : 2);
          const R = col.r * (0.6 + k * 0.6);
          circ(c, col.x, col.y, R, null, '#5af0ff', 1.5);
          line(c, col.x - R * 1.3, col.y, col.x + R * 1.3, col.y, '#5af0ff', 1);
          line(c, col.x, col.y - R * 1.3, col.x, col.y + R * 1.3, '#5af0ff', 1);
          noGlow(c); c.restore(); c.globalAlpha = 1;
        }
      }
      this.columns = this.columns.filter((o) => o.t < o.max);

      for (const r of this.rings) {
        r.t += dt;
        const k = r.t / r.max;
        c.globalAlpha = Math.max(0, 1 - k);
        c.beginPath(); c.arc(r.x, r.y, Math.max(0.1, r.r0 + (r.r1 - r.r0) * (1 - (1 - k) * (1 - k))), 0, TAU);
        c.strokeStyle = r.color; c.lineWidth = r.w; c.stroke();
        c.globalAlpha = 1;
      }
      this.rings = this.rings.filter((r) => r.t < r.max);

      for (const b of this.bolts) {
        b.t += dt;
        c.save(); c.globalAlpha = Math.max(0, 1 - b.t / b.max);
        glow(c, b.color || '#4fc3ff', 14);
        for (let pass = 0; pass < 2; pass++) {
          c.beginPath();
          for (let i = 0; i < b.pts.length - 1; i++) {
            const p1 = b.pts[i], p2 = b.pts[i + 1];
            if (i === 0) c.moveTo(p1.x, p1.y);
            const n = 5, j = b.straight ? 0 : 7;
            for (let k = 1; k <= n; k++) {
              const x = p1.x + ((p2.x - p1.x) * k) / n + (k < n ? rand(-j, j) : 0);
              const y = p1.y + ((p2.y - p1.y) * k) / n + (k < n ? rand(-j, j) : 0);
              c.lineTo(x, y);
            }
          }
          // 紫電分岔：每段多長出幾條小分支
          if (b.fork && !pass) for (let i = 0; i < b.pts.length - 1; i++) {
            const p1 = b.pts[i], p2 = b.pts[i + 1];
            for (let f = 0; f < 2; f++) {
              const k = rand(0.2, 0.8), bx = p1.x + (p2.x - p1.x) * k, by = p1.y + (p2.y - p1.y) * k;
              const a = Math.atan2(p2.y - p1.y, p2.x - p1.x) + (f ? 1 : -1) * rand(0.5, 1.1), L = rand(10, 20);
              c.moveTo(bx, by); c.lineTo(bx + Math.cos(a) * L * 0.5 + rand(-3, 3), by + Math.sin(a) * L * 0.5 + rand(-3, 3)); c.lineTo(bx + Math.cos(a) * L, by + Math.sin(a) * L);
            }
          }
          c.strokeStyle = pass ? '#ffffff' : (b.color || (b.lv5 ? '#8fe0ff' : '#4fc3ff'));
          c.lineWidth = pass ? 1.2 : (b.lv5 ? 4 : 2.5); c.stroke();
        }
        noGlow(c); c.restore();
      }
      this.bolts = this.bolts.filter((b) => b.t < b.max);

      for (const p of this.parts) {
        p.t += dt;
        if (p.suck) { const k = p.t / p.max, sp = p.fast ? 18 : 6; p.x += (p.tx - p.x) * Math.min(1, dt * sp); p.y += (p.ty - p.y) * Math.min(1, dt * sp); c.globalAlpha = 1 - k * 0.5; }
        else { p.x += p.vx * dt; p.y += p.vy * dt; if (p.grav) p.vy += p.grav * dt; else { p.vx *= 0.94; p.vy *= 0.94; } c.globalAlpha = Math.max(0, 1 - p.t / p.max); }
        if (p.shard) {
          c.save(); c.translate(p.x, p.y); c.rotate(p.ang);
          if (p.big) poly(c, [[11, 0], [-4, -3.5], [-4, 3.5]], p.color, '#7fd8ff', 1);
          else poly(c, [[6, 0], [-3, -2.5], [-3, 2.5]], p.color);
          c.restore();
        } else if (p.smoke) {
          // 煙霧：慢慢變大、變淡
          circ(c, p.x, p.y, p.size * (1 + p.t / p.max), p.color);
        } else if (p.streak) {
          // 火花：沿著飛行方向拉成一條線
          line(c, p.x, p.y, p.x - p.vx * 0.04, p.y - p.vy * 0.04, p.color, p.size);
        } else { c.fillStyle = p.color; c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
      }
      c.globalAlpha = 1;
      this.parts = this.parts.filter((p) => p.t < p.max);

      for (const tx of this.texts) {
        tx.t += dt;
        const k = tx.t / tx.max;
        c.globalAlpha = Math.max(0, 1 - k * k);
        c.font = `bold ${tx.size}px "Microsoft JhengHei", sans-serif`; c.textAlign = tx.x < 120 ? 'left' : 'center';
        c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,0.7)';
        const y = tx.y - k * 30 + (k < 0.15 ? (0.15 - k) * 40 : 0);
        c.strokeText(tx.text, tx.x, y); c.fillStyle = tx.color; c.fillText(tx.text, tx.x, y);
      }
      c.globalAlpha = 1;
      this.texts = this.texts.filter((t) => t.t < t.max);
    }

    /* ---------- 勝利 / 失敗 ---------- */
    drawEnd(c, dt) {
      this.endT += dt;
      if (this.end === 'won') {
        if (Math.random() < 0.15) {
          const x = rand(this.W * 0.15, this.W * 0.85), y = rand(this.H * 0.1, this.H * 0.5);
          const col = ['#ffd84f', '#4fc3ff', '#ff4fd8', '#7dff6a', '#ffffff'][Math.floor(rand(0, 5))];
          for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, v = rand(80, 200); this.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, max: rand(0.8, 1.4), color: col, size: 3, grav: 60 }); }
          this.ring(x, y, 5, 80, 0.6, col, 2);
        }
        const k = Math.min(1, this.endT / 1.2);
        c.fillStyle = `rgba(10,30,60,${0.35 * k})`; c.fillRect(0, 0, this.W, this.H);
        const g = c.createLinearGradient(0, this.H / 2 - 80, 0, this.H / 2 + 80);
        g.addColorStop(0, 'rgba(255,216,79,0)'); g.addColorStop(0.5, `rgba(255,216,79,${0.25 * k})`); g.addColorStop(1, 'rgba(255,216,79,0)');
        c.fillStyle = g; c.fillRect(0, this.H / 2 - 80, this.W, 160);
      } else {
        const k = Math.min(1, this.endT / 1.5);
        c.fillStyle = `rgba(60,0,10,${0.55 * k})`; c.fillRect(0, 0, this.W, this.H);
        // 雜訊撕裂
        for (let i = 0; i < 6; i++) {
          const y = rand(0, this.H), h = rand(2, 14);
          c.drawImage(this.cv, 0, y, this.W, h, rand(-30, 30), y, this.W, h);
        }
        // 螢幕裂痕
        c.strokeStyle = `rgba(255,120,140,${0.7 * k})`; c.lineWidth = 2;
        const r = TD.rng(7);
        for (let i = 0; i < 9; i++) {
          let x = this.W / 2, y = this.H / 2; c.beginPath(); c.moveTo(x, y);
          const a = (i / 9) * TAU + r();
          for (let s = 0; s < 6; s++) { x += Math.cos(a + (r() - 0.5)) * 60 * k; y += Math.sin(a + (r() - 0.5)) * 60 * k; c.lineTo(x, y); }
          c.stroke();
        }
      }
    }
  }
  TD.Renderer = Renderer;
})(window);
