/* 獸潮防線 — 程式繪製的造型
 * 俯視圖：遊戲畫面使用，以 (0,0) 為中心、面朝 +x 方向。
 * 側視圖：圖鑑與資訊卡使用，畫在指定寬高的畫布中央。
 * 設計原則：每種東西有自己的「顏色＋輪廓」，看一眼就能分辨。
 */
(function (G) {
  const TD = G.TD;
  const S = (TD.Sprites = {});
  const TAU = Math.PI * 2;

  function circ(c, x, y, r, fill, stroke, lw) {
    c.beginPath(); c.arc(x, y, r, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
  }
  function ell(c, x, y, rx, ry, rot, fill, stroke, lw) {
    c.beginPath(); c.ellipse(x, y, Math.abs(rx), Math.abs(ry), rot || 0, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
  }
  function poly(c, pts, fill, stroke, lw) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath();
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
  }
  function rrect(c, x, y, w, h, r, fill, stroke, lw) {
    c.beginPath(); c.roundRect(x, y, w, h, r);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
  }
  function ngon(n, r, rot) {
    const p = [];
    for (let i = 0; i < n; i++) { const a = rot + (i / n) * TAU; p.push([Math.cos(a) * r, Math.sin(a) * r]); }
    return p;
  }
  function glow(c, color, b) { c.shadowColor = color; c.shadowBlur = b; }
  function noGlow(c) { c.shadowBlur = 0; }
  function line(c, x1, y1, x2, y2, color, lw) {
    c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.strokeStyle = color; c.lineWidth = lw; c.stroke();
  }
  S.util = { circ, ell, poly, rrect, ngon, glow, noGlow, line };

  /* ================= 防禦設施：俯視圖 ================= */
  S.towerTop = function (c, type, s, ang, level, t, disabled) {
    const def = TD.TOWERS[type], col = def.color;
    c.save();
    // 底座
    const b = s * 0.42;
    rrect(c, -b, -b, b * 2, b * 2, s * 0.1, '#141c29', col + '88', 1.5);
    c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 1;
    c.beginPath(); c.moveTo(-b, 0); c.lineTo(b, 0); c.moveTo(0, -b); c.lineTo(0, b); c.stroke();
    // 等級燈
    for (let i = 0; i < level; i++) {
      const x = -b + s * 0.1 + i * s * 0.15;
      rrect(c, x, b - s * 0.1, s * 0.09, s * 0.05, 1, level >= 5 ? '#fff' : col);
    }
    const g = disabled ? 0 : 1;
    switch (type) {
      case 'cannon': {
        poly(c, ngon(8, s * 0.3, Math.PI / 8), '#2b3340', '#566070', 1.5);
        c.rotate(ang);
        circ(c, 0, 0, s * 0.2, '#6b7685', col, 2);
        for (const o of [-1, 1]) {
          rrect(c, s * 0.05, o * s * 0.085 - s * 0.045, s * 0.38, s * 0.09, 2, '#3a4250', '#8a95a5', 1);
          rrect(c, s * 0.36, o * s * 0.085 - s * 0.05, s * 0.07, s * 0.1, 1, col);
        }
        circ(c, -s * 0.05, 0, s * 0.07, '#222');
        break;
      }
      case 'tesla': {
        circ(c, 0, 0, s * 0.33, '#0f2236', col + '66', 2);
        c.rotate(t * 1.5);
        for (let i = 0; i < 4; i++) {
          c.rotate(TAU / 4);
          rrect(c, s * 0.22, -s * 0.04, s * 0.12, s * 0.08, 2, '#3b5f80');
        }
        circ(c, 0, 0, s * 0.24, null, col, 2.5);
        circ(c, 0, 0, s * 0.16, null, col + 'aa', 2);
        glow(c, col, 14 * g);
        circ(c, 0, 0, s * (0.09 + 0.02 * Math.sin(t * 8)), g ? '#e8f8ff' : '#456');
        noGlow(c);
        break;
      }
      case 'cryo': {
        poly(c, ngon(6, s * 0.34, 0), '#1c3440', '#cdf6ff', 1.5);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + Math.PI / 6;
          line(c, Math.cos(a) * s * 0.12, Math.sin(a) * s * 0.12, Math.cos(a) * s * 0.3, Math.sin(a) * s * 0.3, '#9ef0ff88', 1.5);
        }
        c.rotate(ang);
        rrect(c, -s * 0.14, -s * 0.13, s * 0.26, s * 0.26, 5, '#e6fbff', col, 1.5);
        poly(c, [[s * 0.1, -s * 0.1], [s * 0.42, -s * 0.16], [s * 0.42, s * 0.16], [s * 0.1, s * 0.1]], '#b4ecff', '#5bc8e8', 1.5);
        glow(c, col, 10 * g);
        circ(c, s * 0.43, 0, s * 0.05, '#ffffff');
        noGlow(c);
        break;
      }
      case 'missile': {
        rrect(c, -s * 0.32, -s * 0.32, s * 0.64, s * 0.64, 4, '#1a2e1c', col + '88', 1.5);
        c.rotate(ang);
        rrect(c, -s * 0.24, -s * 0.24, s * 0.48, s * 0.48, 5, '#2f4d33', col, 1.5);
        for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
          circ(c, x * s * 0.11, y * s * 0.11, s * 0.085, '#0c140d', '#7a8f7c', 1);
          circ(c, x * s * 0.11, y * s * 0.11, s * 0.04, '#ff4d4d');
        }
        rrect(c, s * 0.24, -s * 0.05, s * 0.1, s * 0.1, 2, col);
        break;
      }
      case 'prism': {
        poly(c, ngon(3, s * 0.38, -Math.PI / 2), '#2a1330', col + 'aa', 1.5);
        c.save(); c.rotate(t * 0.8);
        poly(c, ngon(3, s * 0.2, Math.PI / 2), null, col + '66', 1.5);
        c.restore();
        c.rotate(ang);
        glow(c, col, 16 * g);
        poly(c, [[s * 0.28, 0], [0, -s * 0.13], [-s * 0.14, 0], [0, s * 0.13]], g ? '#ffd1f5' : '#664', col, 1.5);
        noGlow(c);
        circ(c, s * 0.28, 0, s * 0.04, '#fff');
        break;
      }
      case 'gravity': {
        circ(c, 0, 0, s * 0.36, '#140c24', col + '88', 1.5);
        c.save();
        c.rotate(-t * 2.2);
        for (let i = 0; i < 3; i++) {
          c.rotate(TAU / 3);
          c.beginPath(); c.arc(0, 0, s * 0.26, 0, 1.6);
          c.strokeStyle = col; c.lineWidth = 3; c.stroke();
        }
        c.restore();
        c.save(); c.rotate(t * 3);
        for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); circ(c, s * 0.17, 0, s * 0.03, '#d6c2ff'); }
        c.restore();
        glow(c, col, 12 * g);
        circ(c, 0, 0, s * 0.1, '#000', '#c9a8ff', 2);
        noGlow(c);
        break;
      }
      case 'orbital': {
        circ(c, 0, 0, s * 0.37, '#2a2412', col + '88', 1.5);
        c.save(); c.rotate(t * 0.6);
        for (let i = 0; i < 3; i++) { c.rotate(TAU / 3); circ(c, s * 0.37, 0, s * 0.04, '#fff6c8'); }
        c.restore();
        c.rotate(ang);
        ell(c, 0, 0, s * 0.2, s * 0.29, 0, '#e8e2c8', col, 2);
        for (let i = -2; i <= 2; i++) line(c, 0, 0, -s * 0.05, i * s * 0.12, '#b9ad7a', 1);
        line(c, 0, 0, s * 0.3, 0, '#d4c27a', 2);
        glow(c, col, 10 * g);
        circ(c, s * 0.3, 0, s * 0.05, '#fff2a8');
        noGlow(c);
        break;
      }
    }
    c.restore();
  };

  /* ================= 防禦設施：側視圖 ================= */
  S.towerSide = function (c, type, w, h, t) {
    const def = TD.TOWERS[type], col = def.color;
    const s = Math.min(w, h) * 0.9;
    c.save();
    c.translate(w / 2, h * 0.86);
    // 地面與底座
    ell(c, 0, 0, s * 0.45, s * 0.06, 0, 'rgba(0,0,0,0.45)');
    poly(c, [[-s * 0.32, 0], [s * 0.32, 0], [s * 0.26, -s * 0.12], [-s * 0.26, -s * 0.12]], '#1e2836', col + '99', 1.5);
    line(c, -s * 0.2, -s * 0.06, s * 0.2, -s * 0.06, col + '66', 2);
    switch (type) {
      case 'cannon': {
        rrect(c, -s * 0.1, -s * 0.3, s * 0.2, s * 0.18, 3, '#3a4250');
        circ(c, 0, -s * 0.38, s * 0.16, '#6b7685', col, 2);
        c.save(); c.translate(0, -s * 0.4); c.rotate(-0.35);
        rrect(c, 0, -s * 0.05, s * 0.4, s * 0.1, 3, '#3a4250', '#8a95a5', 1.5);
        rrect(c, s * 0.36, -s * 0.06, s * 0.07, s * 0.12, 2, col);
        c.restore();
        break;
      }
      case 'tesla': {
        rrect(c, -s * 0.05, -s * 0.62, s * 0.1, s * 0.5, 2, '#3b5f80');
        for (let i = 0; i < 4; i++) ell(c, 0, -s * (0.2 + i * 0.1), s * (0.17 - i * 0.025), s * 0.035, 0, null, col, 2.5);
        glow(c, col, 18);
        circ(c, 0, -s * 0.7, s * (0.1 + 0.01 * Math.sin(t * 8)), '#e8f8ff');
        noGlow(c);
        for (let i = 0; i < 3; i++) {
          const a = t * 6 + i * 2.1;
          c.beginPath(); c.moveTo(0, -s * 0.7);
          c.lineTo(Math.cos(a) * s * 0.12, -s * 0.7 + Math.sin(a * 1.3) * s * 0.1);
          c.lineTo(Math.cos(a) * s * 0.2, -s * 0.7 + Math.sin(a) * s * 0.16);
          c.strokeStyle = '#bfeaff'; c.lineWidth = 1.2; c.stroke();
        }
        break;
      }
      case 'cryo': {
        rrect(c, -s * 0.16, -s * 0.36, s * 0.32, s * 0.24, 6, '#e6fbff', col, 1.5);
        ell(c, 0, -s * 0.36, s * 0.16, s * 0.05, 0, '#b4ecff');
        poly(c, [[s * 0.08, -s * 0.32], [s * 0.42, -s * 0.38], [s * 0.42, -s * 0.22], [s * 0.08, -s * 0.24]], '#b4ecff', '#5bc8e8', 1.5);
        for (let i = 0; i < 5; i++) {
          const x = s * (0.45 + i * 0.06 + ((t * 0.6 + i * 0.2) % 0.3));
          circ(c, x, -s * (0.3 + Math.sin(t * 3 + i) * 0.04), s * 0.015, '#e8fdff');
        }
        poly(c, [[-s * 0.1, -s * 0.36], [-s * 0.06, -s * 0.5], [-s * 0.02, -s * 0.36]], '#ffffff');
        break;
      }
      case 'missile': {
        rrect(c, -s * 0.12, -s * 0.24, s * 0.24, s * 0.12, 3, '#2f4d33');
        c.save(); c.translate(0, -s * 0.3); c.rotate(-0.5);
        rrect(c, -s * 0.24, -s * 0.13, s * 0.46, s * 0.26, 4, '#2f4d33', col, 1.5);
        for (let i = 0; i < 3; i++) {
          rrect(c, s * 0.2, -s * 0.1 + i * s * 0.07, s * 0.12, s * 0.05, 2, '#d9e0d9');
          poly(c, [[s * 0.32, -s * 0.1 + i * s * 0.07], [s * 0.37, -s * 0.075 + i * s * 0.07], [s * 0.32, -s * 0.05 + i * s * 0.07]], '#ff4d4d');
        }
        c.restore();
        break;
      }
      case 'prism': {
        poly(c, [[-s * 0.16, -s * 0.12], [s * 0.16, -s * 0.12], [0, -s * 0.36]], '#2a1330', col, 1.5);
        const y = -s * (0.56 + Math.sin(t * 2) * 0.03);
        glow(c, col, 20);
        poly(c, [[0, y - s * 0.18], [s * 0.1, y], [0, y + s * 0.14], [-s * 0.1, y]], '#ffd1f5', col, 2);
        noGlow(c);
        c.globalAlpha = 0.35;
        poly(c, [[0, y], [s * 0.5, y - s * 0.05], [s * 0.5, y + s * 0.05]], col);
        c.globalAlpha = 1;
        break;
      }
      case 'gravity': {
        rrect(c, -s * 0.08, -s * 0.3, s * 0.16, s * 0.18, 3, '#2a1a44');
        const y = -s * 0.48;
        for (let i = 0; i < 3; i++) {
          ell(c, 0, y, s * (0.3 - i * 0.06), s * (0.08 - i * 0.015), Math.sin(t * 2 + i) * 0.3, null, col, 2.5 - i * 0.5);
        }
        glow(c, col, 18);
        circ(c, 0, y, s * 0.09, '#000', '#c9a8ff', 2);
        noGlow(c);
        break;
      }
      case 'orbital': {
        rrect(c, -s * 0.05, -s * 0.45, s * 0.1, s * 0.33, 2, '#6c6240');
        c.save(); c.translate(0, -s * 0.5); c.rotate(-0.6);
        c.beginPath(); c.ellipse(0, 0, s * 0.3, s * 0.1, 0, Math.PI, TAU);
        c.fillStyle = '#e8e2c8'; c.fill(); c.strokeStyle = col; c.lineWidth = 2; c.stroke();
        line(c, 0, 0, 0, -s * 0.22, '#d4c27a', 2);
        glow(c, col, 14);
        circ(c, 0, -s * 0.24, s * 0.04, '#fff2a8');
        noGlow(c);
        c.restore();
        // 天上的衛星
        const sx = s * 0.32, sy = -s * 0.92 + Math.sin(t) * s * 0.02;
        rrect(c, sx - s * 0.04, sy - s * 0.03, s * 0.08, s * 0.06, 1, '#ddd');
        rrect(c, sx - s * 0.16, sy - s * 0.02, s * 0.1, s * 0.04, 1, '#4a6fd0');
        rrect(c, sx + s * 0.06, sy - s * 0.02, s * 0.1, s * 0.04, 1, '#4a6fd0');
        break;
      }
    }
    c.restore();
  };

  /* ================= 怪獸：俯視圖 ================= */
  // r = 怪獸半徑（像素）
  S.monsterTop = function (c, type, r, t, m) {
    const def = TD.MONSTERS[type], col = def.color;
    c.save();
    const flap = Math.sin(t * 10);
    if (def.air) {
      // 空中怪：地面影子 + 抬高
      ell(c, r * 0.5, r * 0.9, r * 0.9, r * 0.5, 0, 'rgba(0,0,0,0.35)');
      c.translate(0, -r * 0.15);
    }
    switch (type) {
      case 'scuttler': {
        for (let i = -1; i <= 1; i++) for (const sd of [-1, 1]) {
          const a = Math.sin(t * 14 + i * 2) * 0.3;
          line(c, i * r * 0.4, sd * r * 0.3, i * r * 0.4 + Math.cos(a) * r * 0.25, sd * r * 0.85, '#3d6b22', 2);
        }
        ell(c, 0, 0, r * 0.75, r * 0.55, 0, col, '#2e5a18', 1.5);
        line(c, -r * 0.6, 0, r * 0.4, 0, '#2e5a18', 1.5);
        circ(c, r * 0.72, 0, r * 0.28, '#4f8f2a');
        line(c, r * 0.9, -r * 0.1, r * 1.15, -r * 0.3, '#cfe', 1.5);
        line(c, r * 0.9, r * 0.1, r * 1.15, r * 0.3, '#cfe', 1.5);
        break;
      }
      case 'dasher': {
        c.globalAlpha = 0.5;
        for (let i = 0; i < 3; i++) line(c, -r * (1 + i * 0.3), (i - 1) * r * 0.35, -r * (1.6 + i * 0.3), (i - 1) * r * 0.35, col, 1.5);
        c.globalAlpha = 1;
        poly(c, [[r * 1.1, 0], [-r * 0.4, -r * 0.55], [-r * 0.9, 0], [-r * 0.4, r * 0.55]], col, '#7a3a10', 1.5);
        poly(c, [[r * 1.1, 0], [r * 0.5, -r * 0.2], [r * 0.5, r * 0.2]], '#ffd7b0');
        circ(c, r * 0.4, -r * 0.18, r * 0.09, '#fff');
        circ(c, r * 0.4, r * 0.18, r * 0.09, '#fff');
        break;
      }
      case 'rockback': {
        circ(c, r * 0.8, 0, r * 0.3, '#6b737c');
        circ(c, 0, 0, r * 0.85, '#4b525a');
        poly(c, ngon(6, r * 0.32, 0), '#b8c0c8', '#5a6068', 1.5);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU + Math.PI / 6;
          c.save(); c.translate(Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55);
          poly(c, ngon(6, r * 0.27, 0), col, '#5a6068', 1.5);
          c.restore();
        }
        break;
      }
      case 'splitter': case 'splitlet': {
        c.beginPath();
        for (let i = 0; i <= 24; i++) {
          const a = (i / 24) * TAU;
          const rr = r * (0.9 + 0.1 * Math.sin(a * 3 + t * 5));
          if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        c.fillStyle = col + 'cc'; c.fill(); c.strokeStyle = '#ffb3f3'; c.lineWidth = 1.5; c.stroke();
        if (type === 'splitter') {
          circ(c, -r * 0.25, -r * 0.2, r * 0.22, '#5a0d52');
          circ(c, r * 0.25, r * 0.2, r * 0.22, '#5a0d52');
          line(c, -r * 0.25, -r * 0.2, r * 0.25, r * 0.2, '#5a0d52', 1.5);
        } else circ(c, 0, 0, r * 0.3, '#5a0d52');
        break;
      }
      case 'regen': {
        const p = 1 + 0.08 * Math.sin(t * 4);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU + t * 0.5;
          circ(c, Math.cos(a) * r * 0.45, Math.sin(a) * r * 0.45, r * 0.42 * p, '#1f8f78', '#7fffe4', 1);
        }
        circ(c, 0, 0, r * 0.45, col);
        glow(c, '#7fffb0', 10);
        rrect(c, -r * 0.08, -r * 0.28, r * 0.16, r * 0.56, 2, '#d8ffe8');
        rrect(c, -r * 0.28, -r * 0.08, r * 0.56, r * 0.16, 2, '#d8ffe8');
        noGlow(c);
        break;
      }
      case 'burrower': {
        if (m && m.burrowed) {
          c.globalAlpha = 0.85;
          for (let i = 0; i < 5; i++) circ(c, -i * r * 0.4, Math.sin(t * 6 + i) * r * 0.1, r * 0.45, '#5a3c1e');
          for (let i = 0; i < 6; i++) circ(c, (Math.random() - 0.5) * r * 1.5, (Math.random() - 0.5) * r, r * 0.08, '#8a6236');
          c.globalAlpha = 1;
          break;
        }
        for (let i = 4; i >= 0; i--) {
          const y = Math.sin(t * 6 - i * 0.9) * r * 0.25;
          circ(c, -i * r * 0.42 + r * 0.3, y, r * (0.55 - i * 0.06), i % 2 ? '#8a6236' : col, '#4a3018', 1);
        }
        circ(c, r * 0.5, 0, r * 0.32, '#2a1a0c');
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          line(c, r * 0.5, 0, r * 0.5 + Math.cos(a) * r * 0.28, Math.sin(a) * r * 0.28, '#f3e2c0', 1.2);
        }
        break;
      }
      case 'gloomwing': {
        const span = r * (1.1 + 0.35 * flap);
        poly(c, [[r * 0.1, 0], [-r * 0.2, -span], [-r * 0.5, -span * 0.6], [-r * 0.7, -span * 0.75], [-r * 0.5, 0]], '#5b3aa8', col, 1.2);
        poly(c, [[r * 0.1, 0], [-r * 0.2, span], [-r * 0.5, span * 0.6], [-r * 0.7, span * 0.75], [-r * 0.5, 0]], '#5b3aa8', col, 1.2);
        ell(c, 0, 0, r * 0.5, r * 0.28, 0, '#2c1a52', col, 1);
        circ(c, r * 0.35, -r * 0.1, r * 0.06, '#ff5a8a');
        circ(c, r * 0.35, r * 0.1, r * 0.06, '#ff5a8a');
        break;
      }
      case 'ironhorn': {
        for (const sd of [-1, 1]) for (const x of [-0.45, 0.35]) rrect(c, x * r, sd * r * 0.62 - r * 0.12, r * 0.28, r * 0.24, 3, '#2f4560');
        rrect(c, -r * 0.8, -r * 0.62, r * 1.5, r * 1.24, r * 0.35, col, '#9cc4f0', 2);
        for (let i = 0; i < 3; i++) line(c, -r * 0.5 + i * r * 0.35, -r * 0.55, -r * 0.5 + i * r * 0.35, r * 0.55, '#3e6590', 2);
        rrect(c, r * 0.5, -r * 0.35, r * 0.45, r * 0.7, r * 0.2, '#47709f', '#9cc4f0', 1.5);
        poly(c, [[r * 1.45, 0], [r * 0.9, -r * 0.16], [r * 0.9, r * 0.16]], '#e8eef5', '#fff', 1);
        if (m && m.enraged) { glow(c, '#ff3030', 18); circ(c, 0, 0, r * 0.9, null, '#ff3030aa', 2); noGlow(c); }
        circ(c, r * 0.8, -r * 0.2, r * 0.06, m && m.enraged ? '#ff3030' : '#ffe060');
        circ(c, r * 0.8, r * 0.2, r * 0.06, m && m.enraged ? '#ff3030' : '#ffe060');
        break;
      }
      case 'broodmother': {
        for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) {
          const a = Math.sin(t * 6 + i) * 0.2;
          line(c, r * (0.3 - i * 0.2), sd * r * 0.3, r * (0.3 - i * 0.2) + r * 0.3 * Math.cos(a + 0.5 * sd), sd * r * 1.0, '#6b7220', 2.5);
        }
        ell(c, -r * 0.35, 0, r * 0.75, r * 0.62, 0, col, '#8c9420', 2);
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * TAU;
          circ(c, -r * 0.35 + Math.cos(a) * r * 0.4, Math.sin(a) * r * 0.32, r * 0.12, '#fff7c2', '#c0b040', 1);
        }
        ell(c, r * 0.45, 0, r * 0.32, r * 0.3, 0, '#8c9420');
        circ(c, r * 0.8, 0, r * 0.2, '#5e6418');
        circ(c, r * 0.9, -r * 0.09, r * 0.05, '#f33');
        circ(c, r * 0.9, r * 0.09, r * 0.05, '#f33');
        break;
      }
      case 'golem': {
        poly(c, [[r * 0.9, -r * 0.2], [r * 0.5, -r * 0.8], [-r * 0.3, -r * 0.9], [-r * 0.9, -r * 0.4], [-r * 0.85, r * 0.45], [-r * 0.2, r * 0.9], [r * 0.6, r * 0.7], [r * 0.95, r * 0.2]], '#3a2620', '#1c120e', 2);
        glow(c, '#ff7a1f', 10 + 4 * Math.sin(t * 3));
        c.strokeStyle = '#ffa340'; c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(-r * 0.6, -r * 0.4); c.lineTo(-r * 0.1, -r * 0.1); c.lineTo(r * 0.4, -r * 0.5);
        c.moveTo(-r * 0.1, -r * 0.1); c.lineTo(-r * 0.2, r * 0.6);
        c.moveTo(-r * 0.1, -r * 0.1); c.lineTo(r * 0.6, r * 0.3);
        c.stroke();
        circ(c, -r * 0.1, -r * 0.1, r * 0.18, '#ffcf6a');
        noGlow(c);
        circ(c, r * 0.95, -r * 0.55, r * 0.22, '#4a3028', '#1c120e', 1.5);
        circ(c, r * 0.95, r * 0.55, r * 0.22, '#4a3028', '#1c120e', 1.5);
        break;
      }
      case 'stormbird': {
        const sp = r * (1.25 + 0.25 * flap);
        for (const sd of [-1, 1]) {
          poly(c, [[r * 0.3, 0], [-r * 0.3, sd * sp], [-r * 0.65, sd * sp * 0.9], [-r * 0.35, sd * r * 0.2]], '#1d6f86', col, 1.5);
          glow(c, '#fff36a', 8);
          c.beginPath(); c.moveTo(-r * 0.1, sd * r * 0.3); c.lineTo(-r * 0.3, sd * sp * 0.5); c.lineTo(-r * 0.15, sd * sp * 0.6); c.lineTo(-r * 0.4, sd * sp * 0.92);
          c.strokeStyle = '#fff36a'; c.lineWidth = 1.5; c.stroke();
          noGlow(c);
        }
        poly(c, [[-r * 0.6, 0], [-r * 1.0, -r * 0.3], [-r * 1.0, r * 0.3]], '#1d6f86');
        ell(c, 0, 0, r * 0.6, r * 0.25, 0, '#2aa6c4', col, 1.5);
        poly(c, [[r * 0.95, 0], [r * 0.6, -r * 0.08], [r * 0.6, r * 0.08]], '#ffd040');
        break;
      }
      case 'leviathan': {
        poly(c, [[-r * 0.85, 0], [-r * 1.35, -r * 0.45], [-r * 1.2, 0], [-r * 1.35, r * 0.45]], '#1f3f80', '#6aa8ff', 1.5);
        for (const sd of [-1, 1]) poly(c, [[r * 0.1, sd * r * 0.4], [-r * 0.4, sd * r * (1.0 + 0.1 * flap * 0.5)], [-r * 0.5, sd * r * 0.4]], '#25508f', '#6aa8ff', 1.2);
        ell(c, 0, 0, r * 1.0, r * 0.5, 0, col, '#8fc0ff', 2);
        ell(c, r * 0.1, 0, r * 0.75, r * 0.22, 0, '#5d95ea');
        glow(c, '#9ff', 8);
        for (let i = 0; i < 6; i++) circ(c, -r * 0.6 + i * r * 0.25, (i % 2 ? 1 : -1) * r * 0.3, r * 0.05, '#bfffff');
        noGlow(c);
        circ(c, r * 0.75, -r * 0.2, r * 0.05, '#fff');
        circ(c, r * 0.75, r * 0.2, r * 0.05, '#fff');
        break;
      }
      case 'aegis': {
        glow(c, col, 12);
        circ(c, 0, 0, r * 1.15, null, col + '55', 2);
        noGlow(c);
        for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) line(c, -r * 0.3 + i * r * 0.3, sd * r * 0.4, -r * 0.5 + i * r * 0.3, sd * r * 0.95, '#8a6a20', 3);
        for (const sd of [-1, 1]) {
          line(c, r * 0.3, sd * r * 0.45, r * 0.7, sd * r * 0.75, '#8a6a20', 4);
          ell(c, r * 0.9, sd * r * 0.75, r * 0.3, r * 0.18, sd * 0.4, '#d9a22a', '#fff0b0', 1.5);
        }
        ell(c, 0, 0, r * 0.75, r * 0.6, 0, '#b8861f', '#fff0b0', 2);
        glow(c, col, 16);
        poly(c, ngon(6, r * 0.32, 0), '#fff4c4', col, 2);
        noGlow(c);
        poly(c, ngon(6, r * 0.18, 0), null, '#c08a20', 1.5);
        break;
      }
      case 'hexvolt': {
        c.save(); c.rotate(t * 1.2);
        glow(c, col, 12);
        for (let i = 0; i < 6; i++) { c.rotate(TAU / 6); poly(c, [[r * 1.05, 0], [r * 0.95, -r * 0.08], [r * 0.95, r * 0.08]], '#e2b8ff'); }
        circ(c, 0, 0, r * 1.0, null, col + '88', 1.5);
        noGlow(c);
        c.restore();
        ell(c, -r * 0.1, 0, r * 0.7, r * 0.6, 0, '#4a1f70', '#d49cff', 2);
        circ(c, r * 0.45, 0, r * 0.32, '#5e2a8a', '#d49cff', 1.5);
        for (const sd of [-1, 1]) {
          line(c, r * 0.5, sd * r * 0.2, r * 1.0, sd * r * 0.6, '#d49cff', 2);
          glow(c, '#fff', 10);
          circ(c, r * 1.0, sd * r * 0.6, r * 0.08, '#f4e0ff');
          noGlow(c);
        }
        glow(c, col, 12);
        circ(c, -r * 0.1, 0, r * 0.2, '#f0d0ff');
        noGlow(c);
        break;
      }
      case 'voiddragon': {
        const sp = r * (1.4 + 0.25 * flap);
        for (const sd of [-1, 1]) {
          poly(c, [[r * 0.3, sd * r * 0.15], [r * 0.0, sd * sp], [-r * 0.35, sd * sp * 0.75], [-r * 0.55, sd * sp * 0.9], [-r * 0.6, sd * r * 0.25]], '#1a0b33', '#9b6cff', 1.5);
          line(c, r * 0.2, sd * r * 0.2, r * 0.0, sd * sp, '#5d33b0', 2);
        }
        c.beginPath(); c.moveTo(-r * 0.4, 0);
        c.quadraticCurveTo(-r * 1.0, Math.sin(t * 3) * r * 0.4, -r * 1.5, Math.sin(t * 3 + 1) * r * 0.2);
        c.strokeStyle = '#3a1a6e'; c.lineWidth = r * 0.2; c.stroke();
        ell(c, 0, 0, r * 0.65, r * 0.3, 0, '#2a1250', '#b48cff', 2);
        poly(c, [[r * 1.0, 0], [r * 0.55, -r * 0.2], [r * 0.45, 0], [r * 0.55, r * 0.2]], '#3a1a6e', '#b48cff', 1.5);
        line(c, r * 0.55, -r * 0.18, r * 0.35, -r * 0.42, '#e0d0ff', 2);
        line(c, r * 0.55, r * 0.18, r * 0.35, r * 0.42, '#e0d0ff', 2);
        glow(c, '#c08bff', 14);
        circ(c, r * 0.75, -r * 0.08, r * 0.05, '#ff4dff');
        circ(c, r * 0.75, r * 0.08, r * 0.05, '#ff4dff');
        circ(c, -r * 0.05, 0, r * 0.12, '#c08bff');
        noGlow(c);
        break;
      }
    }
    c.restore();
  };

  /* ================= 怪獸：側視圖 ================= */
  S.monsterSide = function (c, type, w, h, t) {
    const def = TD.MONSTERS[type], col = def.color;
    const big = { minion: 0.62, epic: 0.8, elite: 0.92 }[def.rank];
    const r = Math.min(w * 0.42, h * 0.5) * big;
    c.save();
    const gy = h * 0.88;
    ell(c, w / 2, gy, r * 0.9, r * 0.12, 0, 'rgba(0,0,0,0.45)');
    c.translate(w / 2, def.air ? h * 0.48 : gy);
    const flap = Math.sin(t * 6);
    const leg = (x, len, ph, color, lw) => {
      const a = Math.sin(t * 8 + ph) * 0.25;
      line(c, x, -len, x + Math.sin(a) * len, 0, color, lw);
    };
    switch (type) {
      case 'scuttler': {
        for (let i = 0; i < 3; i++) leg(-r * 0.4 + i * r * 0.4, r * 0.35, i * 2, '#3d6b22', 2.5);
        c.beginPath(); c.ellipse(0, -r * 0.4, r * 0.7, r * 0.4, 0, Math.PI, TAU); c.fillStyle = col; c.fill();
        rrect(c, -r * 0.7, -r * 0.42, r * 1.4, r * 0.12, 3, '#4f8f2a');
        circ(c, r * 0.75, -r * 0.42, r * 0.22, '#4f8f2a');
        circ(c, r * 0.82, -r * 0.48, r * 0.05, '#fff');
        line(c, r * 0.95, -r * 0.36, r * 1.1, -r * 0.24, '#cfe', 2);
        break;
      }
      case 'dasher': {
        for (let i = 0; i < 2; i++) leg(-r * 0.3 + i * r * 0.7, r * 0.4, i * 3, '#7a3a10', 3);
        c.globalAlpha = 0.4;
        for (let i = 0; i < 3; i++) line(c, -r * 1.0, -r * (0.4 + i * 0.12), -r * 1.6, -r * (0.4 + i * 0.12), col, 2);
        c.globalAlpha = 1;
        poly(c, [[r * 1.1, -r * 0.55], [r * 0.2, -r * 0.8], [-r * 0.9, -r * 0.55], [r * 0.2, -r * 0.35]], col, '#7a3a10', 1.5);
        poly(c, [[r * 1.1, -r * 0.55], [r * 0.7, -r * 0.48], [r * 0.85, -r * 0.42]], '#fff');
        circ(c, r * 0.6, -r * 0.62, r * 0.07, '#fff');
        break;
      }
      case 'rockback': {
        for (let i = 0; i < 2; i++) rrect(c, -r * 0.5 + i * r * 0.7, -r * 0.25, r * 0.2, r * 0.25, 2, '#4b525a');
        ell(c, 0, -r * 0.35, r * 0.8, r * 0.22, 0, '#4b525a');
        for (let i = 0; i < 4; i++) poly(c, [[-r * 0.7 + i * r * 0.4, -r * 0.4], [-r * 0.5 + i * r * 0.4, -r * (0.95 - (i % 2) * 0.15)], [-r * 0.3 + i * r * 0.4, -r * 0.4]], col, '#5a6068', 1.5);
        circ(c, r * 0.85, -r * 0.35, r * 0.2, '#6b737c');
        circ(c, r * 0.92, -r * 0.4, r * 0.04, '#ff0');
        break;
      }
      case 'splitter': case 'splitlet': {
        c.beginPath();
        for (let i = 0; i <= 24; i++) {
          const a = Math.PI + (i / 24) * Math.PI;
          const rr = r * 0.75 * (0.92 + 0.08 * Math.sin(a * 4 + t * 4));
          c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr * 0.9);
        }
        c.closePath(); c.fillStyle = col + 'cc'; c.fill(); c.strokeStyle = '#ffb3f3'; c.lineWidth = 2; c.stroke();
        circ(c, -r * 0.2, -r * 0.35, r * 0.14, '#5a0d52');
        circ(c, r * 0.2, -r * 0.3, r * 0.14, '#5a0d52');
        break;
      }
      case 'regen': {
        const p = 1 + 0.06 * Math.sin(t * 4);
        for (let i = 0; i < 4; i++) circ(c, -r * 0.45 + i * r * 0.3, -r * (0.3 + (i % 2) * 0.15), r * 0.32 * p, '#1f8f78', '#7fffe4', 1);
        circ(c, 0, -r * 0.5, r * 0.38, col);
        glow(c, '#7fffb0', 12);
        rrect(c, -r * 0.06, -r * 0.72, r * 0.12, r * 0.44, 2, '#d8ffe8');
        rrect(c, -r * 0.22, -r * 0.56, r * 0.44, r * 0.12, 2, '#d8ffe8');
        noGlow(c);
        break;
      }
      case 'burrower': {
        rrect(c, -r * 1.0, -r * 0.04, r * 2, r * 0.1, 2, '#3b2814');
        for (let i = 0; i < 5; i++) {
          const x = -r * 0.8 + i * r * 0.38;
          const y = -Math.max(0, Math.sin(i * 0.8 + t * 3)) * r * 0.5 - r * 0.2;
          circ(c, x, y, r * (0.24 + i * 0.02), i % 2 ? '#8a6236' : col, '#4a3018', 1);
        }
        circ(c, r * 0.85, -r * 0.45, r * 0.22, '#2a1a0c', '#f3e2c0', 1.5);
        break;
      }
      case 'gloomwing': {
        ell(c, 0, 0, r * 0.45, r * 0.22, 0, '#2c1a52', col, 1.5);
        poly(c, [[-r * 0.1, -r * 0.1], [-r * 0.7, -r * (0.5 + flap * 0.5)], [-r * 0.2, -r * 0.2], [r * 0.2, -r * (0.6 + flap * 0.5)], [r * 0.15, -r * 0.1]], '#5b3aa8', col, 1.5);
        poly(c, [[r * 0.4, -r * 0.12], [r * 0.5, -r * 0.32], [r * 0.55, -r * 0.1]], '#2c1a52');
        circ(c, r * 0.45, 0, r * 0.05, '#ff5a8a');
        break;
      }
      case 'ironhorn': {
        for (let i = 0; i < 2; i++) rrect(c, -r * 0.55 + i * r * 0.8, -r * 0.35, r * 0.24, r * 0.35, 3, '#2f4560');
        rrect(c, -r * 0.8, -r * 0.95, r * 1.4, r * 0.65, r * 0.25, col, '#9cc4f0', 2);
        for (let i = 0; i < 3; i++) line(c, -r * 0.5 + i * r * 0.35, -r * 0.9, -r * 0.5 + i * r * 0.35, -r * 0.4, '#3e6590', 2);
        rrect(c, r * 0.45, -r * 0.85, r * 0.45, r * 0.45, r * 0.15, '#47709f', '#9cc4f0', 1.5);
        poly(c, [[r * 1.3, -r * 1.05], [r * 0.85, -r * 0.75], [r * 0.85, -r * 0.55]], '#e8eef5');
        circ(c, r * 0.72, -r * 0.7, r * 0.05, '#ffe060');
        break;
      }
      case 'broodmother': {
        for (let i = 0; i < 4; i++) leg(-r * 0.5 + i * r * 0.4, r * 0.4, i, '#6b7220', 3);
        ell(c, -r * 0.35, -r * 0.7, r * 0.7, r * 0.45, -0.15, col, '#8c9420', 2);
        for (let i = 0; i < 4; i++) circ(c, -r * 0.7 + i * r * 0.25, -r * 0.65, r * 0.1, '#fff7c2', '#c0b040', 1);
        ell(c, r * 0.45, -r * 0.55, r * 0.3, r * 0.22, 0, '#8c9420');
        circ(c, r * 0.8, -r * 0.6, r * 0.18, '#5e6418');
        circ(c, r * 0.88, -r * 0.65, r * 0.04, '#f33');
        break;
      }
      case 'golem': {
        rrect(c, -r * 0.45, -r * 0.5, r * 0.3, r * 0.5, 4, '#3a2620');
        rrect(c, r * 0.15, -r * 0.5, r * 0.3, r * 0.5, 4, '#3a2620');
        poly(c, [[-r * 0.65, -r * 0.5], [-r * 0.75, -r * 1.2], [-r * 0.2, -r * 1.45], [r * 0.5, -r * 1.35], [r * 0.7, -r * 0.6]], '#3a2620', '#1c120e', 2);
        circ(c, r * 0.15, -r * 1.55, r * 0.2, '#4a3028');
        glow(c, '#ff7a1f', 12);
        c.strokeStyle = '#ffa340'; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(-r * 0.5, -r * 1.1); c.lineTo(-r * 0.05, -r * 0.9); c.lineTo(r * 0.4, -r * 1.2); c.moveTo(-r * 0.05, -r * 0.9); c.lineTo(r * 0.0, -r * 0.55); c.stroke();
        circ(c, r * 0.2, -r * 1.58, r * 0.05, '#ffcf6a');
        noGlow(c);
        rrect(c, r * 0.55, -r * 1.2, r * 0.25, r * 0.7, 5, '#4a3028', '#1c120e', 1.5);
        break;
      }
      case 'stormbird': {
        poly(c, [[-r * 0.5, 0], [-r * 1.0, -r * 0.2], [-r * 1.0, r * 0.15]], '#1d6f86');
        ell(c, 0, 0, r * 0.6, r * 0.22, 0, '#2aa6c4', col, 1.5);
        poly(c, [[-r * 0.1, -r * 0.1], [-r * 0.6, -r * (0.6 + flap * 0.5)], [r * 0.3, -r * 0.1]], '#1d6f86', col, 1.5);
        glow(c, '#fff36a', 10);
        c.beginPath(); c.moveTo(-r * 0.1, -r * 0.15); c.lineTo(-r * 0.3, -r * 0.35); c.lineTo(-r * 0.2, -r * 0.4); c.lineTo(-r * 0.45, -r * (0.6 + flap * 0.4));
        c.strokeStyle = '#fff36a'; c.lineWidth = 2; c.stroke();
        noGlow(c);
        poly(c, [[r * 0.95, 0], [r * 0.55, -r * 0.08], [r * 0.55, r * 0.08]], '#ffd040');
        circ(c, r * 0.45, -r * 0.06, r * 0.04, '#fff');
        break;
      }
      case 'leviathan': {
        poly(c, [[-r * 0.85, 0], [-r * 1.3, -r * (0.4 + flap * 0.1)], [-r * 1.2, 0], [-r * 1.3, r * 0.3]], '#1f3f80', '#6aa8ff', 1.5);
        ell(c, 0, 0, r * 1.0, r * 0.42, 0, col, '#8fc0ff', 2);
        c.beginPath(); c.ellipse(0, r * 0.05, r * 0.95, r * 0.32, 0, 0, Math.PI); c.fillStyle = '#9cc8ff'; c.fill();
        for (let i = 0; i < 5; i++) line(c, -r * 0.5 + i * r * 0.25, r * 0.15, -r * 0.5 + i * r * 0.25, r * 0.32, '#5d95ea', 1.5);
        poly(c, [[0, -r * 0.1], [-r * 0.4, r * (0.6 + flap * 0.2)], [-r * 0.5, 0]], '#25508f', '#6aa8ff', 1.2);
        glow(c, '#9ff', 8);
        for (let i = 0; i < 5; i++) circ(c, -r * 0.5 + i * r * 0.28, -r * 0.2, r * 0.04, '#bfffff');
        noGlow(c);
        circ(c, r * 0.72, -r * 0.08, r * 0.05, '#fff');
        break;
      }
      case 'aegis': {
        for (let i = 0; i < 3; i++) leg(-r * 0.5 + i * r * 0.45, r * 0.4, i * 1.5, '#8a6a20', 4);
        ell(c, 0, -r * 0.6, r * 0.75, r * 0.32, 0, '#b8861f', '#fff0b0', 2);
        line(c, r * 0.5, -r * 0.6, r * 0.9, -r * 0.9, '#8a6a20', 5);
        ell(c, r * 1.0, -r * 0.95, r * 0.25, r * 0.15, -0.5, '#d9a22a', '#fff0b0', 1.5);
        glow(c, col, 18);
        poly(c, [[-r * 0.25, -r * 0.9], [r * 0.25, -r * 0.9], [r * 0.15, -r * 1.3], [-r * 0.15, -r * 1.3]], '#fff4c4', col, 2);
        c.globalAlpha = 0.25 + 0.1 * Math.sin(t * 3);
        c.beginPath(); c.arc(0, -r * 0.5, r * 1.1, Math.PI, TAU); c.fillStyle = col; c.fill();
        c.globalAlpha = 1;
        noGlow(c);
        break;
      }
      case 'hexvolt': {
        for (let i = 0; i < 2; i++) rrect(c, -r * 0.35 + i * r * 0.5, -r * 0.4, r * 0.2, r * 0.4, 3, '#3a1858');
        ell(c, -r * 0.05, -r * 0.8, r * 0.6, r * 0.45, -0.3, '#4a1f70', '#d49cff', 2);
        circ(c, r * 0.5, -r * 1.05, r * 0.25, '#5e2a8a', '#d49cff', 1.5);
        for (const dx of [0.4, 0.62]) {
          line(c, r * dx, -r * 1.25, r * (dx + 0.1), -r * 1.65, '#d49cff', 2);
          glow(c, '#fff', 10); circ(c, r * (dx + 0.1), -r * 1.68, r * 0.06, '#f4e0ff'); noGlow(c);
        }
        glow(c, col, 14);
        c.beginPath(); c.moveTo(r * 0.5, -r * 1.68); c.lineTo(r * 0.55 + Math.sin(t * 20) * r * 0.05, -r * 1.8); c.lineTo(r * 0.72, -r * 1.68);
        c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.stroke();
        circ(c, -r * 0.05, -r * 0.8, r * 0.16, '#f0d0ff');
        noGlow(c);
        break;
      }
      case 'voiddragon': {
        c.beginPath(); c.moveTo(-r * 0.4, 0);
        c.quadraticCurveTo(-r * 1.0, r * 0.3 + Math.sin(t * 2) * r * 0.1, -r * 1.4, -r * 0.1);
        c.strokeStyle = '#3a1a6e'; c.lineWidth = r * 0.16; c.stroke();
        ell(c, 0, 0, r * 0.6, r * 0.26, -0.1, '#2a1250', '#b48cff', 2);
        poly(c, [[0, -r * 0.1], [-r * 0.5, -r * (0.9 + flap * 0.5)], [-r * 0.2, -r * 0.5], [r * 0.3, -r * (1.0 + flap * 0.5)], [r * 0.25, -r * 0.1]], '#1a0b33', '#9b6cff', 1.5);
        c.beginPath(); c.moveTo(r * 0.45, -r * 0.1); c.quadraticCurveTo(r * 0.75, -r * 0.4, r * 0.8, -r * 0.55);
        c.strokeStyle = '#2a1250'; c.lineWidth = r * 0.18; c.stroke();
        poly(c, [[r * 1.15, -r * 0.5], [r * 0.75, -r * 0.7], [r * 0.7, -r * 0.45]], '#3a1a6e', '#b48cff', 1.5);
        line(c, r * 0.78, -r * 0.68, r * 0.6, -r * 0.92, '#e0d0ff', 2);
        glow(c, '#ff4dff', 12); circ(c, r * 0.9, -r * 0.6, r * 0.04, '#ff4dff'); noGlow(c);
        break;
      }
    }
    c.restore();
  };

  // 小圖示（建造列、波次預覽）
  S.towerIcon = function (canvas, type) {
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save(); c.translate(canvas.width / 2, canvas.height / 2);
    S.towerTop(c, type, canvas.width * 0.95, -Math.PI / 4, 1, 0, false);
    c.restore();
  };
  S.monsterIcon = function (canvas, type) {
    const c = canvas.getContext('2d');
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.save(); c.translate(canvas.width / 2, canvas.height / 2); c.rotate(-Math.PI / 2);
    S.monsterTop(c, type, canvas.width * 0.32, 0.3, null);
    c.restore();
  };
})(typeof window !== 'undefined' ? window : globalThis);
