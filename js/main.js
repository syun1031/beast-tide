/* 獸潮防線 — 介面、操作與主迴圈 */
(function () {
  const TD = window.TD;
  const T = TD.TILE;
  const $ = (id) => document.getElementById(id);
  const cv = $('game');
  let difficulty = TD.DIFFICULTY[localStorage.getItem('bt-diff')] ? localStorage.getItem('bt-diff') : 'normal';
  let game = new TD.Game({ difficulty });
  const R = new TD.Renderer(cv);
  const ui = { dragType: null, hover: null, selected: null, selectedMonster: null, speed: 1, paused: false, auto: false, started: false, autoT: 0, infoKey: '' };

  /* ---------- 建造卡片 ---------- */
  const build = $('build');
  TD.TOWER_ORDER.forEach((id, i) => {
    const d = TD.TOWERS[id];
    const el = document.createElement('div');
    el.className = 'card'; el.dataset.type = id; el.style.setProperty('--c', d.color);
    el.innerHTML = `<span class="key">${i + 1}</span><canvas width="80" height="80"></canvas>
      <div><div class="nm">${d.name}</div><div class="cost">$${d.cost} <span class="tag ${d.air ? 'air' : 'gnd'}">${d.air ? '對空+陸' : '僅對陸'}</span></div></div>`;
    el.dataset.lock = `第 ${d.unlock} 波解鎖`;
    TD.Sprites.towerIcon(el.querySelector('canvas'), id);
    el.addEventListener('pointerdown', (e) => {
      if (!game.isUnlocked(id)) return;
      e.preventDefault();
      // 再點一次同一張卡片 = 取消選取
      if (ui.dragType === id) { endDrag(); return; }
      startDrag(id);
    });
    // 已經選了某張設施卡（或地圖上的設施、怪獸）時，資訊欄固定顯示它，滑過其他卡片不會被換掉
    el.addEventListener('pointerenter', () => { if (!ui.dragType && !ui.selected && !ui.selectedMonster) showTowerInfo(id, null); });
    build.appendChild(el);
  });

  function startDrag(type) {
    ui.dragType = type; ui.selected = null; ui.selectedMonster = null;
    document.querySelectorAll('.card').forEach((c) => c.classList.toggle('sel', c.dataset.type === type));
    showTowerInfo(type, null);
  }
  function endDrag() {
    ui.dragType = null; ui.hover = null;
    document.querySelectorAll('.card').forEach((c) => c.classList.remove('sel'));
  }
  function tileFromEvent(e) {
    const r = cv.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return null;
    const x = ((e.clientX - r.left) / r.width) * cv.width, y = ((e.clientY - r.top) / r.height) * cv.height;
    return { c: Math.floor(x / T), r: Math.floor(y / T), x: x / T, y: y / T };
  }
  window.addEventListener('pointermove', (e) => {
    if (!ui.dragType) return;
    ui.hover = tileFromEvent(e);
  });
  window.addEventListener('pointerup', (e) => {
    if (!ui.dragType) return;
    const tile = tileFromEvent(e);
    if (tile && game.canPlace(ui.dragType, tile.c, tile.r)) {
      const t = game.place(ui.dragType, tile.c, tile.r);
      const type = ui.dragType;
      // 按住 Shift 可以連續建造
      if (e.shiftKey && game.money >= TD.TOWERS[type].cost) return;
      endDrag();
      if (t) selectTower(t);
    } else if (tile) {
      const inMap = tile.r >= 0 && tile.r < TD.ROWS && tile.c >= 0 && tile.c < TD.COLS;
      if (!inMap || TD.grid[tile.r][tile.c] !== 'pad') {
        endDrag(); // 點到道路或建築（空白處）= 取消選取
      } else {
        // 可建造的格子但蓋不了：提示原因，保留選取
        toast(game.money < TD.TOWERS[ui.dragType].cost ? '資金不足' : '這格已經有設施了'); TD.Audio.play('error');
      }
    } else if (!e.target.closest('.card')) {
      endDrag(); // 點地圖以外的空白處 = 取消選取（放開在卡片上則保留，可以接著點格子建造）
    }
  });
  cv.addEventListener('pointerdown', (e) => {
    const tile = tileFromEvent(e);
    if (!tile || ui.dragType) return;
    const t = game.occupied[tile.c + ',' + tile.r];
    if (t) { selectTower(t); return; }
    // 點怪獸
    let best = null, bd = 0.6;
    for (const m of game.monsters) {
      const d = Math.hypot(m.x - tile.x, m.y - tile.y);
      if (d < Math.max(bd, m.def.size + 0.15) && (!best || d < bd)) { best = m; bd = d; }
    }
    if (best) { ui.selected = null; ui.selectedMonster = best.type; ui.infoKey = ''; showMonsterInfo(best.type, best); return; }
    ui.selected = null; ui.selectedMonster = null; ui.infoKey = '';
    $('info').innerHTML = '<p class="hint">把滑鼠移到設施上可以看介紹；點地圖上的設施可以升級或拆除；點怪獸可以看弱點。</p>';
  });
  cv.addEventListener('pointermove', (e) => { if (ui.dragType) ui.hover = tileFromEvent(e); });
  cv.addEventListener('contextmenu', (e) => { e.preventDefault(); endDrag(); });

  function selectTower(t) { ui.selected = t; ui.selectedMonster = null; showTowerInfo(t.type, t); }

  /* ---------- 資訊卡（側視圖＋屬性） ---------- */
  function pct(v) { return Math.round(v * 100) + '%'; }
  // 「升至最大」：錢夠的話一路升到目前的等級上限；錢不夠就升到買得起的最高等級
  function maxPlan(t) {
    const cap = game.maxLevel();
    let lv = t.level, cost = 0, full = 0;
    for (let l = t.level; l < cap; l++) {
      const c = Math.round(t.def.cost * TD.UPGRADE_COST[l]);
      full += c;
      if (lv === l && cost + c <= game.money) { cost += c; lv = l + 1; }
    }
    return { lv, cost, cap, full };
  }
  function upgradeMax(t) {
    const target = maxPlan(t).lv;
    let n = 0;
    while (t.level < target && game.upgrade(t)) n++;
    ui.infoKey = '';
    return n;
  }
  function showTowerInfo(type, t) {
    const d = TD.TOWERS[type];
    const lv = t ? t.level : 1;
    const cap = game.maxLevel();
    const cur = { dmg: d.dmg * TD.levelMult(lv), rate: d.rate * TD.levelMult(lv) };
    const nxt = lv < cap ? { dmg: d.dmg * TD.levelMult(lv + 1), rate: d.rate * TD.levelMult(lv + 1) } : null;
    const up = (a, b, f) => (b ? ` <span class="up">→ ${f(b)}</span>` : '');
    const f1 = (v) => (Math.round(v * 10) / 10).toString();
    const dmgLabel = type === 'prism' ? '每秒傷害' : '傷害';
    const plan = t ? maxPlan(t) : null;
    const key = 'T' + type + cap + (t ? t.id + ':' + t.level + ':' + (game.money >= game.upgradeCost(t)) + ':' + plan.lv : '');
    if (ui.infoKey === key) return;
    ui.infoKey = key;
    $('info').style.setProperty('--c', d.color);
    $('info').innerHTML = `
      <div class="ic-head"><b style="color:${d.color}">${d.name}</b><span class="en">${d.en}</span>
        <span class="tag ${d.air ? 'air' : 'gnd'}">${d.air ? '對空+陸' : '僅對陸'}</span>${t ? `<span style="margin-left:auto">Lv ${lv}</span>` : ''}</div>
      <canvas class="side-cv" data-side="tower" data-type="${type}" width="560" height="300"></canvas>
      <table class="st">
        <tr><td>${dmgLabel}</td><td>${f1(cur.dmg)}${up(cur.dmg, nxt && nxt.dmg, f1)}</td></tr>
        <tr><td>攻速</td><td>${f1(cur.rate)} 次/秒${up(cur.rate, nxt && nxt.rate, f1)}</td></tr>
        <tr><td>射程</td><td>${d.range} 格（不能升級）</td></tr>
        <tr><td>特殊效果</td><td>${d.trait}</td></tr>
      </table>
      <div class="sk ${lv >= 5 ? '' : 'off'}"><b>Lv5 技能：${d.skill}</b>${lv >= 5 ? '（已解鎖）' : ''}<br>${d.skillDesc}</div>
      <div class="sk ult ${lv >= 10 ? '' : 'off'}"><b>Lv10 終極技能：${d.ult}</b>${lv >= 10 ? '（已解鎖）' : cap < 10 ? `（第 ${TD.LEVEL_CAP_WAVE} 波開放）` : ''}<br>${d.ultDesc}</div>
      <div class="counter">${d.tip}</div>
      ${t ? `<div class="btns">
        <button id="bUp" ${lv >= cap || game.money < game.upgradeCost(t) ? 'disabled' : ''}>${lv >= 10 ? '已滿級' : lv >= cap ? `第 ${TD.LEVEL_CAP_WAVE} 波開放 6 級` : `升級 $${game.upgradeCost(t)} (U)`}</button>
        ${lv < cap ? `<button id="bMax" ${plan.lv <= lv ? 'disabled' : ''} title="升到 Lv${cap} 總共要 $${plan.full}">${plan.lv <= lv ? `升到 Lv${cap} 需 $${plan.full}` : `升到 Lv${plan.lv} $${plan.cost} (M)`}</button>` : ''}
        <button id="bSell">拆除 +$${game.sellValue(t)} (S)</button></div>
        <div style="font-size:11px;color:var(--dim);margin-top:4px">擊殺數：${t.kills}</div>` : `<div style="font-size:12px;color:var(--dim);margin-top:6px">建造費 $${d.cost}　升級加成：2級 +10%、3級 +15%、4級 +20%、5級 +15% 並解鎖技能；第 ${TD.LEVEL_CAP_WAVE} 波起 6~9 級各 +25%，10 級解鎖終極技能</div>`}`;
    if (t) {
      $('bUp').onclick = () => { if (game.upgrade(t)) { ui.infoKey = ''; showTowerInfo(type, t); } };
      if ($('bMax')) $('bMax').onclick = () => { if (upgradeMax(t)) showTowerInfo(type, t); };
      $('bSell').onclick = () => { game.sell(t); ui.selected = null; ui.infoKey = ''; $('info').innerHTML = ''; };
    }
  }
  function showMonsterInfo(type, m) {
    const d = TD.MONSTERS[type];
    const key = 'M' + type + game.wave;
    if (ui.infoKey === key) return;
    ui.infoKey = key;
    const tier = TD.tierOf(Math.max(1, game.wave));
    $('info').innerHTML = monsterCard(d, tier, true, m);
  }
  // 和引擎 spawn() 用同一套算法：基礎血量 ×（菁英怪以外）每 10 波強化倍率 × 難度倍率
  function monsterHp(d, tier, base) {
    return Math.round((d.rank === 'elite' ? base || d.hp : d.hp * TD.HP_TIER[tier]) * game.diff.hp);
  }
  // 菁英怪每次登場的血量（已乘難度）
  function eliteHpList(d) {
    return TD.eliteAppearances(d.id).map(([w, hp]) => `第 ${w} 波 ${monsterHp(d, 0, hp)}`).join('<br>');
  }
  function monsterCard(d, tier, withCanvas, m) {
    const elite = d.rank === 'elite';
    const hpCell = elite
      ? (m ? `${Math.round(m.maxHp)}<br>` : '') + `<span style="color:var(--dim);font-size:11px">${eliteHpList(d)}（${game.diff.name} ${Math.round(game.diff.hp * 100)}%）</span>`
      : `${monsterHp(d, tier)}<span style="color:var(--dim);font-size:11px">（${game.diff.name} ${Math.round(game.diff.hp * 100)}%${tier ? `・第 ${tier + 1} 階強化` : ''}）</span>`;
    const intro = elite ? `第 ${TD.eliteAppearances(d.id).map((a) => a[0]).join('、')} 波` : `第 ${d.intro} 波`;
    return `<div class="ic-head"><b style="color:${d.color}">${d.name}</b><span class="en">${d.en}</span>
        <span class="rank ${d.rank}">${TD.RANK_NAME[d.rank]}</span>${d.air ? '<span class="tag air">空中</span>' : '<span class="tag gnd">地面</span>'}</div>
      ${withCanvas ? `<canvas class="side-cv" data-side="monster" data-type="${d.id}" width="560" height="300"></canvas>` : ''}
      <table class="st">
        <tr><td>血量</td><td>${hpCell}</td></tr>
        <tr><td>移速</td><td>${d.speed} 格/秒</td></tr>
        <tr><td>減傷</td><td>${pct(d.armor)}</td></tr>
        <tr><td>賞金</td><td>$${Math.round(d.bounty * TD.BOUNTY_TIER[tier])}</td></tr>
        <tr><td>登場</td><td>${intro}</td></tr>
        <tr><td>突破</td><td>${d.mustKill ? '<b style="color:var(--red)">直接失敗</b>' : d.leakCost ? `<b style="color:var(--red)">扣 ${d.leakCost} 條命</b>` : '扣 1 條命'}</td></tr>
      </table>
      <div class="sk" style="--c:${d.color}"><b>特色</b><br>${d.feature}</div>
      <div class="counter"><b>克制辦法：</b>${d.counter}</div>`;
  }

  /* ---------- 圖鑑 ---------- */
  function openCodex(tab) {
    if ($('codex').classList.contains('hidden')) autoPause('codex');
    $('codex').classList.remove('hidden');
    document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    const body = $('codexBody');
    let html = '';
    if (tab === 'towers') {
      html += '<div class="cx-grid">';
      TD.TOWER_ORDER.forEach((id) => {
        const d = TD.TOWERS[id];
        html += `<div class="cx" style="--c:${d.color}"><div class="views">
          <canvas data-side="tower" data-type="${id}" width="256" height="190"></canvas><div class="lbl2">側視圖</div>
          <canvas data-top="tower" data-type="${id}" width="256" height="150"></canvas><div class="lbl2">俯視圖（遊戲中）</div></div>
          <div class="body"><b class="n" style="color:${d.color}">${d.name}</b> <span class="tag ${d.air ? 'air' : 'gnd'}">${d.air ? '對空+陸' : '僅對陸'}</span>
          <div style="color:var(--dim);font-size:11px">${d.en}｜建造 $${d.cost}｜第 ${d.unlock} 波解鎖</div>
          <table class="st"><tr><td>${id === 'prism' ? '每秒傷害' : '傷害'}</td><td>${d.dmg}（5級 ${Math.round(d.dmg * TD.levelMult(5))}／10級 ${Math.round(d.dmg * TD.levelMult(10))}）</td></tr>
          <tr><td>攻速</td><td>${d.rate} 次/秒（5級 ${Math.round(d.rate * TD.levelMult(5) * 100) / 100}／10級 ${Math.round(d.rate * TD.levelMult(10) * 100) / 100}）</td></tr>
          <tr><td>射程</td><td>${d.range} 格</td></tr><tr><td>特殊效果</td><td>${d.trait}</td></tr></table>
          <div class="sk"><b>Lv5：${d.skill}</b><br>${d.skillDesc}</div>
          <div class="sk ult"><b>Lv10 終極：${d.ult}</b><br>${d.ultDesc}</div></div>
          <div class="demo">
            <canvas data-demo="${id}" data-lv="1" width="480" height="210"></canvas>
            <div class="demo-row"><span>演示等級</span>${[1, 5, 10].map((lv) => `<button data-demolv="${lv}" class="${lv === 1 ? 'on' : ''}">Lv${lv}</button>`).join('')}</div>
          </div></div>`;
      });
      html += '</div>';
    } else {
      for (const [rank, list] of [['minion', TD.MINIONS], ['epic', TD.EPICS], ['elite', TD.ELITES]]) {
        html += `<div class="cx-group">${TD.RANK_NAME[rank]}（${list.length} 種）</div><div class="cx-grid">`;
        list.forEach((id) => {
          const d = TD.MONSTERS[id];
          html += `<div class="cx"><div class="views">
            <canvas data-side="monster" data-type="${id}" width="256" height="190"></canvas><div class="lbl2">側視圖</div>
            <canvas data-top="monster" data-type="${id}" width="256" height="150"></canvas><div class="lbl2">俯視圖（遊戲中）</div></div>
            <div class="body">${monsterCard(d, 0, false)}</div></div>`;
        });
        html += '</div>';
      }
    }
    body.innerHTML = html;
    if (tab === 'towers') setupDemos(body);
  }

  // 圖鑑的攻擊演示：滑鼠移上去才播放，移開就停；下面可以切換演示等級
  function setupDemos(body) {
    body.querySelectorAll('.demo').forEach((box) => {
      const cv = box.querySelector('canvas');
      TD.Demo.still(cv);
      cv.addEventListener('mouseenter', () => TD.Demo.play(cv));
      cv.addEventListener('mouseleave', () => TD.Demo.stop());
      // 手機、平板沒有滑鼠：點一下播放／停止
      cv.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') TD.Demo.playing(cv) ? TD.Demo.stop() : TD.Demo.play(cv); });
      const restart = () => (TD.Demo.playing(cv) ? TD.Demo.play(cv) : TD.Demo.still(cv));
      box.querySelectorAll('[data-demolv]').forEach((b) => (b.onclick = () => {
        cv.dataset.lv = b.dataset.demolv;
        box.querySelectorAll('[data-demolv]').forEach((o) => o.classList.toggle('on', o === b));
        restart();
      }));
    });
  }
  $('btnCodex').onclick = () => openCodex('towers');
  document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => openCodex(b.dataset.tab)));
  function closeCodex() {
    if ($('codex').classList.contains('hidden')) return;
    $('codex').classList.add('hidden');
    TD.Demo.stop();
    // 只有「因為打開圖鑑才暫停」的情況，關掉圖鑑才自動繼續
    if (ui.pausedBy === 'codex') { ui.paused = false; ui.pausedBy = null; }
  }
  document.querySelectorAll('[data-close]').forEach((b) => (b.onclick = closeCodex));
  $('codex').addEventListener('pointerdown', (e) => { if (e.target === $('codex')) closeCodex(); });

  /* ---------- 自動暫停 ---------- */
  function autoPause(reason) {
    if (!ui.started || ui.paused || game.phase === 'won' || game.phase === 'lost') return;
    ui.paused = true; ui.pausedBy = reason;
  }
  // 切換到別的分頁或視窗：暫停，回來後按「繼續」或 P 再開始
  document.addEventListener('visibilitychange', () => { if (document.hidden) autoPause('hidden'); });
  window.addEventListener('blur', () => autoPause('hidden'));

  // 會動的側視圖／俯視圖預覽
  function drawPreviews(t) {
    document.querySelectorAll('canvas[data-side], canvas[data-top]').forEach((c) => {
      if (!c.offsetParent) return;
      const x = c.getContext('2d');
      x.clearRect(0, 0, c.width, c.height);
      const type = c.dataset.type;
      if (c.dataset.side === 'tower') TD.Sprites.towerSide(x, type, c.width, c.height, t);
      else if (c.dataset.side === 'monster') TD.Sprites.monsterSide(x, type, c.width, c.height, t);
      else {
        x.save(); x.translate(c.width / 2, c.height / 2);
        if (c.dataset.top === 'tower') TD.Sprites.towerTop(x, type, c.height * 0.8, -Math.PI / 4 + Math.sin(t) * 0.5, 1, t, false);
        else { x.rotate(-Math.PI / 2 + 0.3); const d = TD.MONSTERS[type]; TD.Sprites.monsterTop(x, type, c.height * 0.3 * (d.size / 0.5 + 0.4) / 1.4, t, null); }
        x.restore();
      }
    });
  }

  /* ---------- 提示訊息 ---------- */
  function toast(text, cls, ms) {
    const el = document.createElement('div');
    el.className = 'toast ' + (cls || '');
    el.innerHTML = text;
    $('banner').appendChild(el);
    setTimeout(() => el.classList.add('fade'), ms || 1600);
    setTimeout(() => el.remove(), (ms || 1600) + 500);
    return el;
  }
  function announceNew(type) {
    const d = TD.MONSTERS[type];
    const el = toast(`<canvas data-side="monster" data-type="${type}" width="240" height="180"></canvas>
      <div><div class="t">新${TD.RANK_NAME[d.rank]}出現${d.air ? '・空中' : ''}</div><b style="font-size:18px;color:${d.color}">${d.name}</b>
      <div>${d.feature}</div><div style="color:#8fffb8;margin-top:3px">克制：${d.counter}</div></div>`, 'new ' + d.rank, 7000);
    return el;
  }

  /* ---------- 上方資訊 ---------- */
  let lastHud = '';
  function hud() {
    const k = [game.lives, game.money, game.wave, game.phase, ui.speed, ui.paused, difficulty].join('|');
    if (k === lastHud) return;
    lastHud = k;
    let h = '';
    for (let i = 0; i < TD.START_LIVES; i++) h += `<span class="heart ${i < game.lives ? '' : 'lost'}">♥</span>`;
    $('lives').innerHTML = h;
    $('money').textContent = '$' + Math.floor(game.money);
    $('wave').textContent = `${game.wave} / ${TD.TOTAL_WAVES}`;
    $('diffTag').textContent = TD.DIFFICULTY[difficulty].name; $('diffTag').className = difficulty;
    const btn = $('btnWave');
    if (game.phase === 'build') { btn.disabled = false; btn.textContent = `開始第 ${game.wave + 1} 波 (空白鍵)`; }
    else { btn.disabled = true; btn.textContent = game.phase === 'wave' ? `第 ${game.wave} 波進行中` : '遊戲結束'; }
    $('btnSpeed').textContent = `速度 ${ui.speed}×`;
    $('btnPause').textContent = ui.paused ? '繼續' : '暫停';
    $('pausedTag').classList.toggle('hidden', !ui.paused);
    // 卡片狀態
    document.querySelectorAll('.card').forEach((el) => {
      const id = el.dataset.type;
      el.classList.toggle('locked', !game.isUnlocked(id));
      el.classList.toggle('poor', game.money < TD.TOWERS[id].cost);
    });
    // 下一波預覽
    const nw = game.phase === 'build' ? game.wave + 1 : game.wave + 1;
    let pv = '';
    if (nw <= TD.TOTAL_WAVES) {
      const p = TD.wavePreview(nw);
      for (const id in p) {
        const d = TD.MONSTERS[id];
        pv += `<span class="pv ${d.rank} ${d.air ? 'air' : ''}" title="${d.name}"><canvas data-icon="${id}" width="56" height="56" style="width:26px;height:26px"></canvas>×${p[id]}</span>`;
      }
    } else pv = '<span style="color:var(--dim)">最後一波</span>';
    if ($('preview').dataset.w !== String(nw)) {
      $('preview').dataset.w = nw;
      $('preview').innerHTML = pv;
      $('preview').querySelectorAll('canvas').forEach((c) => TD.Sprites.monsterIcon(c, c.dataset.icon));
    }
    if (ui.selected) showTowerInfo(ui.selected.type, ui.selected);
  }

  /* ---------- 按鈕與快捷鍵 ---------- */
  function startWave() {
    if (!ui.started) return;
    if (game.startWave()) ui.autoT = 0;
  }
  $('btnWave').onclick = startWave;
  $('btnSpeed').onclick = () => { ui.speed = ui.speed === 1 ? 1.5 : ui.speed === 1.5 ? 2 : 1; };
  $('btnPause').onclick = () => { ui.paused = !ui.paused; ui.pausedBy = null; };
  $('chkAuto').onchange = (e) => { ui.auto = e.target.checked; };
  $('btnRestart').onclick = () => { if (game.phase === 'won' || game.phase === 'lost' || confirm('確定要從第 1 波重新開始嗎？')) backToMenu(); };
  // 難度選擇
  function markDiff() { document.querySelectorAll('#diffPick button').forEach((b) => b.classList.toggle('on', b.dataset.diff === difficulty)); }
  document.querySelectorAll('#diffPick button').forEach((b) => (b.onclick = () => { difficulty = b.dataset.diff; markDiff(); TD.Audio.init(); TD.Audio.play('build'); }));
  markDiff();
  $('btnStart').onclick = () => {
    TD.Audio.init();
    localStorage.setItem('bt-diff', difficulty);
    restart();
    $('intro').classList.add('hidden'); ui.started = true;
    TD.Audio.play('waveClear');
    toast('在右邊選一座防禦設施，拖到發光的格子上', '', 3500);
  };
  function backToMenu() { ui.started = false; $('intro').classList.remove('hidden'); markDiff(); }
  // 音效開關
  function markSound() { $('btnSound').textContent = TD.Audio.muted ? '🔇' : '🔊'; $('btnSound').title = TD.Audio.muted ? '音效：關（點一下打開）' : '音效：開（點一下關閉）'; }
  $('btnSound').onclick = () => { TD.Audio.init(); TD.Audio.setMuted(!TD.Audio.muted); markSound(); };
  markSound();

  window.addEventListener('keydown', (e) => {
    if (!ui.started) return;
    if (e.code === 'Space') { e.preventDefault(); startWave(); }
    else if (e.key === 'p' || e.key === 'P') { ui.paused = !ui.paused; ui.pausedBy = null; }
    else if (e.key === 'Escape') { endDrag(); ui.selected = null; closeCodex(); }
    else if (/^[1-9]$/.test(e.key) && TD.TOWER_ORDER[+e.key - 1]) { const id = TD.TOWER_ORDER[+e.key - 1]; if (game.isUnlocked(id)) startDrag(id); }
    else if ((e.key === 'u' || e.key === 'U') && ui.selected) { game.upgrade(ui.selected); ui.infoKey = ''; }
    else if ((e.key === 'm' || e.key === 'M') && ui.selected) upgradeMax(ui.selected);
    else if ((e.key === 's' || e.key === 'S') && ui.selected) { game.sell(ui.selected); ui.selected = null; $('info').innerHTML = ''; }
  });

  function restart() {
    game = new TD.Game({ difficulty });
    R.reset();
    ui.selected = null; ui.selectedMonster = null; ui.infoKey = ''; ui.paused = false; ui.pausedBy = null;
    endDrag();
    $('endOverlay').className = 'hidden';
    $('info').innerHTML = '<p class="hint">把滑鼠移到設施上可以看介紹；點地圖上的設施可以升級或拆除；點怪獸可以看弱點。</p>';
    lastHud = ''; $('preview').dataset.w = '';
  }

  /* ---------- 事件 → 介面 ---------- */
  const prevUnlocked = new Set(TD.TOWER_ORDER.filter((id) => TD.TOWERS[id].unlock <= 1));
  function onEvent(ev) {
    R.handle(ev, game);
    TD.Audio.onEvent(ev);
    switch (ev.type) {
      case 'waveStart':
        toast(`第 ${ev.wave} 波`, 'big', 1300);
        ev.fresh.forEach((id, i) => setTimeout(() => announceNew(id), 400 + i * 300));
        // 重複登場的菁英怪也提醒一下
        { const again = ev.elites.filter((id) => !ev.fresh.includes(id));
          if (again.length) setTimeout(() => toast(`⚠ 菁英怪再度來襲：${again.map((id) => `<b style="color:${TD.MONSTERS[id].color}">${TD.MONSTERS[id].name}</b>`).join('、')}`, 'big', 3500), 500); }
        break;
      case 'waveClear':
        toast(`第 ${ev.wave} 波清除！ 獎勵 <b style="color:var(--gold)">+$${ev.bonus}</b>`, '', 2200);
        if (ev.wave === TD.LEVEL_CAP_WAVE - 1) {
          setTimeout(() => TD.Audio.play('max'), 900);
          setTimeout(() => toast('⚡ 第一階段完成！設施等級上限提升到 <b style="color:var(--gold)">10 級</b>（6~9 級各 +25%，10 級解鎖終極技能）', 'big', 4500), 900);
        }
        TD.TOWER_ORDER.forEach((id) => {
          if (!prevUnlocked.has(id) && game.isUnlocked(id)) {
            prevUnlocked.add(id);
            const d = TD.TOWERS[id];
            setTimeout(() => TD.Audio.play('unlock'), 600);
            setTimeout(() => toast(`🔓 新設施解鎖：<b style="color:${d.color}">${d.name}</b>　${d.air ? '（可對空）' : ''}`, 'big', 3000), 600);
          }
        });
        break;
      case 'leak':
        $('lives').classList.remove('hit'); void $('lives').offsetWidth; $('lives').classList.add('hit');
        break;
      case 'won':
        showEnd('won');
        break;
      case 'lost':
        showEnd('lost');
        break;
    }
  }
  function showEnd(kind) {
    const o = $('endOverlay');
    o.className = kind;
    o.innerHTML = kind === 'won'
      ? `<h1>防線守住了！</h1><p>【${TD.DIFFICULTY[difficulty].name}】撐過全部 ${TD.TOTAL_WAVES} 波，城市安全了。剩餘生命 ${game.lives}　擊殺 ${game.stats.kills}</p><button class="primary big" id="bAgain">再玩一次</button>`
      : `<h1>防線失守</h1><p>【${TD.DIFFICULTY[difficulty].name}】止步於第 ${game.wave} 波　擊殺 ${game.stats.kills}</p><button class="primary big" id="bAgain">重新挑戰</button>`;
    $('bAgain').onclick = backToMenu;
  }

  /* ---------- 主迴圈 ---------- */
  let last = performance.now();
  const STEP = 1 / 60;
  // 遊戲的基礎速度：畫面上的「1×」實際是 1.75 倍，1.5× / 2× 再往上乘
  const BASE_SPEED = 1.75;
  let acc = 0; // 累積還沒跑完的模擬時間，避免高更新率螢幕把步數四捨五入成 0
  function frame(now) {
    let dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!ui.paused && ui.started) {
      acc = Math.min(acc + dt * BASE_SPEED * ui.speed, STEP * 20);
      while (acc >= STEP) {
        acc -= STEP;
        game.update(STEP);
        for (const ev of game.drainEvents()) onEvent(ev);
      }
      if (ui.auto && game.phase === 'build' && game.wave > 0) {
        ui.autoT += dt;
        if (ui.autoT > 3) startWave();
      }
    }
    for (const ev of game.drainEvents()) onEvent(ev); // 建造、升級等操作產生的事件
    if (ui.selected && !game.towers.includes(ui.selected)) ui.selected = null;
    R.draw(game, ui.paused ? 0 : dt * (ui.started ? BASE_SPEED * ui.speed : 1), ui);
    hud();
    drawPreviews(now / 1000);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  window.__game = () => game; // 方便除錯
})();
