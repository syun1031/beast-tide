/* 獸潮防線 — 遊戲邏輯引擎（不碰畫面，可在模擬器裡跑） */
(function (G) {
  const TD = G.TD;

  // ── 路線幾何 ──
  function buildPath(points) {
    const segs = [];
    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const [x1, y1] = points[i], [x2, y2] = points[i + 1];
      const len = Math.hypot(x2 - x1, y2 - y1);
      segs.push({ x1, y1, x2, y2, len, start: total, ang: Math.atan2(y2 - y1, x2 - x1) });
      total += len;
    }
    return { points, segs, length: total };
  }
  TD.paths = TD.PATHS.map(buildPath);
  TD.posAt = function (pi, d) {
    const p = TD.paths[pi];
    if (d <= 0) { const s = p.segs[0]; return { x: s.x1 + Math.cos(s.ang) * d, y: s.y1 + Math.sin(s.ang) * d, ang: s.ang }; }
    for (const s of p.segs) {
      if (d <= s.start + s.len) {
        const k = (d - s.start) / s.len;
        return { x: s.x1 + (s.x2 - s.x1) * k, y: s.y1 + (s.y2 - s.y1) * k, ang: s.ang };
      }
    }
    const s = p.segs[p.segs.length - 1];
    return { x: s.x2, y: s.y2, ang: s.ang };
  };

  // ── 格子：道路 / 可建造 / 裝飾 ──
  const grid = [];
  for (let r = 0; r < TD.ROWS; r++) { grid.push(new Array(TD.COLS).fill('decor')); }
  TD.paths.forEach((p) => {
    for (let d = 0; d <= p.length; d += 0.1) {
      const q = TD.posAt(TD.paths.indexOf(p), d);
      const c = Math.floor(q.x), r = Math.floor(q.y);
      if (r >= 0 && r < TD.ROWS && c >= 0 && c < TD.COLS) grid[r][c] = 'path';
    }
  });
  for (let r = 0; r < TD.ROWS; r++)
    for (let c = 0; c < TD.COLS; c++) {
      if (grid[r][c] === 'path') continue;
      let near = false;
      for (let dr = -1; dr <= 1 && !near; dr++)
        for (let dc = -1; dc <= 1 && !near; dc++) {
          const rr = r + dr, cc = c + dc;
          if (rr >= 0 && rr < TD.ROWS && cc >= 0 && cc < TD.COLS && grid[rr][cc] === 'path') near = true;
        }
      if (near) grid[r][c] = 'pad';
    }
  (TD.EXTRA_PADS || []).forEach(([c1, r1, c2, r2]) => {
    for (let r = r1; r <= r2; r++)
      for (let c = c1; c <= c2; c++)
        if (r >= 0 && r < TD.ROWS && c >= 0 && c < TD.COLS && grid[r][c] !== 'path') grid[r][c] = 'pad';
  });
  (TD.BLOCKED || []).forEach(([c1, r1, c2, r2]) => {
    for (let r = r1; r <= r2; r++)
      for (let c = c1; c <= c2; c++)
        if (r >= 0 && r < TD.ROWS && c >= 0 && c < TD.COLS && grid[r][c] !== 'path') grid[r][c] = 'decor';
  });
  TD.grid = grid;

  // ── 遊戲 ──
  class Game {
    constructor(opts) {
      opts = opts || {};
      this.diff = TD.DIFFICULTY[opts.difficulty] || TD.DIFFICULTY.normal;
      this.money = this.diff.money;
      this.lives = TD.START_LIVES;
      this.wave = 0;            // 目前（或最後一次開始的）波次
      this.phase = 'build';     // build | wave | won | lost
      this.towers = [];
      this.monsters = [];
      this.projectiles = [];
      this.zones = [];
      this.events = [];
      this.queue = [];
      this.time = 0;
      this.waveTime = 0;
      this.nextId = 1;
      this.occupied = {};
      this.stats = { kills: 0, leaks: [] };
    }
    emit(e) { this.events.push(e); }
    drainEvents() { const e = this.events; this.events = []; return e; }

    // 建造選單看的是「下一波」或「這一波」
    currentWaveNumber() { return this.phase === 'build' ? this.wave + 1 : this.wave; }
    isUnlocked(type) { return TD.TOWERS[type].unlock <= this.currentWaveNumber(); }

    canPlace(type, c, r) {
      if (!this.isUnlocked(type)) return false;
      if (r < 0 || r >= TD.ROWS || c < 0 || c >= TD.COLS) return false;
      if (TD.grid[r][c] !== 'pad' || this.occupied[c + ',' + r]) return false;
      return this.money >= TD.TOWERS[type].cost;
    }
    place(type, c, r) {
      if (!this.canPlace(type, c, r)) return null;
      const def = TD.TOWERS[type];
      this.money -= def.cost;
      const t = {
        id: this.nextId++, type, def, c, r, x: c + 0.5, y: r + 0.5, level: 1, invested: def.cost,
        cd: 0.2, ang: Math.PI, disabledT: 0, shots: 0, skillCd: 0, beam: [], rampT: 0, rampTarget: null, kills: 0,
      };
      this.towers.push(t);
      this.occupied[c + ',' + r] = t;
      this.emit({ type: 'build', x: t.x, y: t.y, color: def.color });
      return t;
    }
    upgradeCost(t) { return t.level >= 5 ? Infinity : Math.round(t.def.cost * TD.UPGRADE_COST[t.level]); }
    upgrade(t) {
      const cost = this.upgradeCost(t);
      if (this.money < cost) return false;
      this.money -= cost;
      t.invested += cost;
      t.level++;
      this.emit({ type: 'upgrade', x: t.x, y: t.y, level: t.level, color: t.def.color });
      return true;
    }
    sellValue(t) { return Math.floor(t.invested * TD.SELL_RATE); }
    sell(t) {
      this.money += this.sellValue(t);
      this.towers = this.towers.filter((o) => o !== t);
      delete this.occupied[t.c + ',' + t.r];
      this.emit({ type: 'sell', x: t.x, y: t.y });
    }
    towerStat(t, lv) {
      const m = TD.levelMult(lv || t.level);
      return { dmg: t.def.dmg * m, rate: t.def.rate * m, range: t.def.range };
    }

    startWave() {
      if (this.phase !== 'build' || this.wave >= TD.TOTAL_WAVES) return false;
      this.wave++;
      this.queue = TD.buildWave(this.wave);
      this.waveTime = 0;
      this.phase = 'wave';
      this.stats.leaks[this.wave] = 0;
      const fresh = Object.keys(TD.MONSTERS).filter((id) => TD.MONSTERS[id].intro === this.wave);
      this.emit({ type: 'waveStart', wave: this.wave, fresh });
      return true;
    }

    spawn(type, path, d, from) {
      const def = TD.MONSTERS[type];
      const tier = TD.tierOf(this.wave);
      const hp = (def.rank === 'elite' ? def.hp : def.hp * TD.HP_TIER[tier]) * this.diff.hp;
      const m = {
        id: this.nextId++, type, def, path, d: d || 0, hp, maxHp: hp, air: def.air,
        bounty: Math.max(1, Math.round(def.bounty * TD.BOUNTY_TIER[tier])),
        slowT: 0, slowPct: 0, stunT: 0, shield: 0, shredT: 0, hasteT: 0,
        burrowed: false, phased: false, t: 0, abilityT: 0, ability2T: 0, released: false,
        x: 0, y: 0, ang: Math.PI, hitFlash: 0,
      };
      const p = TD.posAt(path, m.d); m.x = p.x; m.y = p.y; m.ang = p.ang;
      if (from) { m.x = from.x; m.y = from.y; }
      this.monsters.push(m);
      return m;
    }

    targetable(m) { return m.hp > 0 && !m.burrowed && !m.phased && m.d > -0.3; }
    inRange(t, m, range) { const dx = m.x - t.x, dy = m.y - t.y; return dx * dx + dy * dy <= range * range; }

    findTargets(t, n, mode) {
      const out = [];
      for (const m of this.monsters) {
        if (!this.targetable(m) || (m.air && !t.def.air) || !this.inRange(t, m, t.def.range)) continue;
        out.push(m);
      }
      if (mode === 'strong') out.sort((a, b) => b.hp - a.hp);
      else out.sort((a, b) => (TD.paths[a.path].length - a.d) - (TD.paths[b.path].length - b.d)); // 最接近終點的優先
      return out.slice(0, n);
    }

    damage(m, amount, src) {
      if (m.hp <= 0) return;
      let a = amount * (1 - m.def.armor);
      if (m.shredT > 0) a *= 1.25;
      if (m.shield > 0) {
        const s = Math.min(m.shield, a);
        m.shield -= s; a -= s;
      }
      m.hp -= a;
      m.hitFlash = 0.08;
      if (m.hp <= 0) this.kill(m, src);
    }
    kill(m, src) {
      m.hp = 0;
      this.money += m.bounty;
      this.stats.kills++;
      if (src) src.kills++;
      this.emit({ type: 'kill', x: m.x, y: m.y, bounty: m.bounty, mtype: m.type, ang: m.ang, air: m.air });
      const sp = m.def.split;
      if (sp) {
        for (let i = 0; i < sp.count; i++) {
          const c = this.spawn(sp.into, m.path, Math.max(0, m.d - 0.25 * i));
          c.hp = c.maxHp = m.maxHp * 0.3;
        }
        this.emit({ type: 'split', x: m.x, y: m.y });
      }
    }
    slow(m, pct, time) {
      const res = m.def.slowResist || 0;
      const p = pct * (1 - res);
      if (p >= m.slowPct || m.slowT <= 0) { m.slowPct = p; }
      m.slowT = Math.max(m.slowT, time);
    }
    stun(m, time) {
      const res = m.def.slowResist || 0;
      let t = time * (1 - res);
      if (m.def.rank === 'elite') t *= 0.4;
      else if (m.def.rank === 'epic') t *= 0.6;
      m.stunT = Math.max(m.stunT, t);
    }

    update(dt) {
      if (this.phase === 'won' || this.phase === 'lost') return;
      this.time += dt;
      if (this.phase === 'wave') {
        this.waveTime += dt;
        while (this.queue.length && this.queue[0].t <= this.waveTime) {
          const q = this.queue.shift();
          this.spawn(q.type, q.path, -0.5);
        }
      }
      this.updateMonsters(dt);
      this.updateTowers(dt);
      this.updateProjectiles(dt);
      this.updateZones(dt);
      this.monsters = this.monsters.filter((m) => m.hp > 0 && !m.gone);

      if (this.phase === 'wave' && !this.queue.length && !this.monsters.length) {
        if (this.wave >= TD.TOTAL_WAVES) {
          this.phase = 'won';
          this.emit({ type: 'won' });
        } else {
          this.phase = 'build';
          const bonus = TD.waveBonus(this.wave);
          this.money += bonus;
          this.emit({ type: 'waveClear', wave: this.wave, bonus });
        }
      }
    }

    updateMonsters(dt) {
      for (const m of this.monsters) {
        if (m.hp <= 0) continue;
        const def = m.def;
        m.t += dt;
        m.hitFlash = Math.max(0, m.hitFlash - dt);
        if (m.shredT > 0) m.shredT -= dt;
        if (m.hasteT > 0) m.hasteT -= dt;
        if (def.regen) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * def.regen * dt);
        if (def.burrow) {
          const cyc = def.burrow.up + def.burrow.down;
          const was = m.burrowed;
          m.burrowed = (m.t % cyc) > def.burrow.up;
          if (was !== m.burrowed) this.emit({ type: 'burrow', x: m.x, y: m.y, down: m.burrowed });
        }
        this.abilities(m, dt);

        let mult = 1;
        if (m.slowT > 0) { m.slowT -= dt; mult *= 1 - m.slowPct; }
        if (m.hasteT > 0) mult *= 1.4;
        if (def.enrage && m.hp < m.maxHp * def.enrage.below) { mult *= def.enrage.mult; m.enraged = true; }
        if (m.stunT > 0) { m.stunT -= dt; mult = 0; }
        m.d += def.speed * mult * dt;
        const p = TD.posAt(m.path, m.d);
        // 生成的子怪會從母體位置滑回路線
        m.x += (p.x - m.x) * Math.min(1, dt * 8);
        m.y += (p.y - m.y) * Math.min(1, dt * 8);
        m.ang = p.ang;
        if (m.d >= TD.paths[m.path].length) {
          m.gone = true;
          // 虛空龍王（最終頭目）突破 = 直接失敗；其他菁英怪扣 3 條命
          const cost = def.mustKill ? this.lives : def.leakCost || 1;
          this.lives -= cost;
          this.stats.leaks[this.wave] = (this.stats.leaks[this.wave] || 0) + cost;
          this.emit({ type: 'leak', mtype: m.type, lives: this.lives, cost });
          if (this.lives <= 0) {
            this.lives = 0;
            this.phase = 'lost';
            this.emit({ type: 'lost' });
            return;
          }
        }
      }
    }

    abilities(m, dt) {
      const def = m.def;
      if (def.brood) {
        m.abilityT += dt;
        if (m.abilityT >= def.brood.every) {
          m.abilityT = 0;
          for (let i = 0; i < def.brood.count; i++) {
            const c = this.spawn(def.brood.type, m.path, m.d - 0.2 - i * 0.25, m);
            c.bounty = 1;
          }
          this.emit({ type: 'brood', x: m.x, y: m.y });
        }
      }
      if (def.release && !m.released && m.hp < m.maxHp * def.release.below) {
        m.released = true;
        for (let i = 0; i < def.release.count; i++) this.spawn(def.release.type, m.path, m.d - 0.3 * i, m);
        this.emit({ type: 'release', x: m.x, y: m.y });
      }
      if (def.ability === 'shield') {
        m.abilityT += dt;
        if (m.abilityT >= 6) {
          m.abilityT = 0;
          for (const o of this.monsters) {
            if (o.hp <= 0) continue;
            const dd = Math.hypot(o.x - m.x, o.y - m.y);
            if (dd <= 2.5) o.shield = Math.max(o.shield, o.maxHp * (o === m ? 0.1 : 0.25));
          }
          this.emit({ type: 'shieldPulse', x: m.x, y: m.y, r: 2.5 });
        }
      }
      if (def.ability === 'emp') {
        m.abilityT += dt;
        if (m.abilityT >= 7) {
          m.abilityT = 0;
          const hit = [];
          for (const t of this.towers) {
            if (Math.hypot(t.x - m.x, t.y - m.y) <= 2.8) { t.disabledT = 3; hit.push(t.id); }
          }
          this.emit({ type: 'emp', x: m.x, y: m.y, r: 2.8, towers: hit });
        }
      }
      if (def.ability === 'void') {
        m.abilityT += dt;
        m.ability2T += dt;
        if (!m.phased && m.abilityT >= 9) {
          m.abilityT = 0; m.phased = true; m.phaseT = 2;
          this.emit({ type: 'phase', x: m.x, y: m.y, on: true });
        }
        if (m.phased) {
          m.phaseT -= dt;
          if (m.phaseT <= 0) { m.phased = false; this.emit({ type: 'phase', x: m.x, y: m.y, on: false }); }
        }
        if (m.ability2T >= 12) {
          m.ability2T = 0;
          for (const o of this.monsters) {
            if (o.hp <= 0) continue;
            o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.15);
          }
          this.emit({ type: 'roar', x: m.x, y: m.y });
        }
      }
    }

    updateTowers(dt) {
      for (const t of this.towers) {
        const def = t.def, lv5 = t.level >= 5;
        const st = this.towerStat(t);
        if (t.disabledT > 0) { t.disabledT -= dt; t.beam = []; t.rampT = 0; continue; }
        t.cd -= dt;
        if (t.skillCd > 0) t.skillCd -= dt;

        switch (t.type) {
          case 'cannon': {
            if (t.cd > 0) break;
            const [m] = this.findTargets(t, 1);
            if (!m) break;
            t.cd = 1 / st.rate; t.shots++;
            const heavy = lv5 && t.shots % 3 === 0;
            t.ang = Math.atan2(m.y - t.y, m.x - t.x);
            this.projectiles.push({ kind: heavy ? 'heavy' : 'shell', src: t, x: t.x, y: t.y, target: m, tx: m.x, ty: m.y, speed: 6,
              dmg: st.dmg * (heavy ? 2.5 : 1), splash: heavy ? 1.4 : def.splash, stun: heavy ? 0.6 : 0 });
            this.emit({ type: 'fire', tower: t.id, kind: 'cannon', x: t.x, y: t.y, ang: t.ang, heavy });
            break;
          }
          case 'tesla': {
            if (t.cd > 0) break;
            const [m] = this.findTargets(t, 1);
            if (!m) break;
            t.cd = 1 / st.rate;
            t.ang = Math.atan2(m.y - t.y, m.x - t.x);
            const chains = lv5 ? 5 : def.chains, fall = lv5 ? 0.9 : def.falloff;
            const pts = [{ x: t.x, y: t.y }];
            const hit = new Set();
            let cur = m, dmg = st.dmg;
            for (let i = 0; i <= chains && cur; i++) {
              hit.add(cur);
              pts.push({ x: cur.x, y: cur.y });
              this.damage(cur, dmg, t);
              if (lv5 && Math.random() < 0.25) { this.stun(cur, 0.5); this.emit({ type: 'zap', x: cur.x, y: cur.y }); }
              dmg *= fall;
              let best = null, bd = def.chainRange;
              for (const o of this.monsters) {
                if (hit.has(o) || !this.targetable(o)) continue;
                const dd = Math.hypot(o.x - cur.x, o.y - cur.y);
                if (dd < bd) { bd = dd; best = o; }
              }
              cur = best;
            }
            this.emit({ type: 'chain', pts, lv5 });
            break;
          }
          case 'cryo': {
            if (lv5 && t.skillCd <= 0) {
              const any = this.monsters.some((o) => this.targetable(o) && !o.air && this.inRange(t, o, def.skillRange));
              if (any) {
                t.skillCd = 6;
                for (const o of this.monsters) {
                  if (!this.targetable(o) || o.air || !this.inRange(t, o, def.skillRange)) continue;
                  this.stun(o, 1.5); this.damage(o, st.dmg * 3, t);
                }
                this.emit({ type: 'frostNova', x: t.x, y: t.y, r: def.skillRange });
              }
            }
            if (t.cd > 0) break;
            const [m] = this.findTargets(t, 1);
            if (!m) break;
            t.cd = 1 / st.rate;
            t.ang = Math.atan2(m.y - t.y, m.x - t.x);
            this.projectiles.push({ kind: 'frost', src: t, x: t.x, y: t.y, target: m, tx: m.x, ty: m.y, speed: 9, dmg: st.dmg, splash: def.splash, slow: def.slow, slowTime: def.slowTime });
            break;
          }
          case 'missile': {
            if (t.cd > 0) break;
            const ts = this.findTargets(t, lv5 ? 4 : 1);
            if (!ts.length) break;
            t.cd = 1 / st.rate;
            t.ang = Math.atan2(ts[0].y - t.y, ts[0].x - t.x);
            const n = lv5 ? 4 : 1;
            for (let i = 0; i < n; i++) {
              const m = ts[i % ts.length];
              const a = t.ang + (i - (n - 1) / 2) * 0.6 + Math.PI;
              this.projectiles.push({ kind: 'missile', src: t, x: t.x, y: t.y, vx: Math.cos(a) * 2, vy: Math.sin(a) * 2, target: m, tx: m.x, ty: m.y, speed: 7, dmg: st.dmg, airBonus: def.airBonus, trail: [] });
            }
            this.emit({ type: 'fire', tower: t.id, kind: 'missile', x: t.x, y: t.y, ang: t.ang, n });
            break;
          }
          case 'prism': {
            const n = lv5 ? 3 : 1;
            // 盡量鎖定原本的主目標
            let main = t.rampTarget && this.targetable(t.rampTarget) && this.inRange(t, t.rampTarget, def.range) ? t.rampTarget : null;
            if (!main) { main = this.findTargets(t, 1)[0] || null; t.rampT = 0; t.rampTarget = main; }
            if (!main) { t.beam = []; break; }
            t.rampT += dt;
            const maxMult = lv5 ? 3 : 2;
            const mult = 1 + (maxMult - 1) * Math.min(1, t.rampT / def.ramp);
            const targets = [main].concat(this.findTargets(t, n + 1).filter((o) => o !== main).slice(0, n - 1));
            t.beam = targets.map((o) => o.id);
            t.beamMult = mult;
            t.ang = Math.atan2(main.y - t.y, main.x - t.x);
            const dps = st.dmg * st.rate * mult;
            targets.forEach((o, i) => this.damage(o, dps * dt * (i === 0 ? 1 : 0.6), t));
            break;
          }
          case 'gravity': {
            if (lv5 && t.skillCd <= 0) {
              const ts = this.monsters.filter((o) => this.targetable(o) && !o.air && this.inRange(t, o, def.range));
              if (ts.length >= 2 || ts.some((o) => o.def.rank !== 'minion')) {
                t.skillCd = 8;
                for (const o of ts) {
                  o.d = Math.max(0, o.d - (o.def.rank === 'elite' ? 0.5 : 1.5));
                  this.stun(o, 0.5);
                  this.damage(o, st.dmg * 2, t);
                }
                this.emit({ type: 'singularity', x: t.x, y: t.y, r: def.range });
              }
            }
            if (t.cd > 0) break;
            const ts = this.monsters.filter((o) => this.targetable(o) && !o.air && this.inRange(t, o, def.range));
            if (!ts.length) break;
            t.cd = 1 / st.rate;
            for (const o of ts) { this.damage(o, st.dmg, t); this.slow(o, def.slow, 1); }
            this.emit({ type: 'pulse', x: t.x, y: t.y, r: def.range });
            break;
          }
          case 'orbital': {
            if (t.cd > 0) break;
            const [m] = this.findTargets(t, 1, 'strong');
            if (!m) break;
            t.cd = 1 / st.rate;
            t.ang = Math.atan2(m.y - t.y, m.x - t.x);
            this.projectiles.push({ kind: 'orbital', src: t, x: m.x, y: m.y, target: m, tx: m.x, ty: m.y, delay: 0.45, dmg: st.dmg, splash: def.splash, lv5 });
            this.emit({ type: 'orbitalMark', x: m.x, y: m.y, tower: t.id });
            break;
          }
        }
      }
    }

    updateProjectiles(dt) {
      const keep = [];
      for (const p of this.projectiles) {
        if (p.target && p.target.hp > 0 && !p.target.gone) { p.tx = p.target.x; p.ty = p.target.y; }
        if (p.kind === 'orbital') {
          p.delay -= dt; p.x = p.tx; p.y = p.ty;
          if (p.delay > 0) { keep.push(p); continue; }
          this.explode(p);
          continue;
        }
        if (p.kind === 'missile') {
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > 10) p.trail.shift();
          const dx = p.tx - p.x, dy = p.ty - p.y, dd = Math.hypot(dx, dy);
          p.vx += (dx / (dd || 1)) * 30 * dt; p.vy += (dy / (dd || 1)) * 30 * dt;
          const v = Math.hypot(p.vx, p.vy);
          if (v > p.speed) { p.vx *= p.speed / v; p.vy *= p.speed / v; }
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (dd < 0.2 || (p.life = (p.life || 0) + dt) > 3) { this.explode(p); continue; }
          keep.push(p); continue;
        }
        const dx = p.tx - p.x, dy = p.ty - p.y, dd = Math.hypot(dx, dy);
        const step = p.speed * dt;
        if (dd <= step) { p.x = p.tx; p.y = p.ty; this.explode(p); continue; }
        p.x += (dx / dd) * step; p.y += (dy / dd) * step;
        keep.push(p);
      }
      this.projectiles = keep;
    }

    explode(p) {
      const src = p.src;
      switch (p.kind) {
        case 'shell': case 'heavy':
          for (const m of this.monsters) {
            if (!this.targetable(m) || m.air) continue;
            if (Math.hypot(m.x - p.x, m.y - p.y) <= p.splash || m === p.target) {
              this.damage(m, p.dmg, src);
              if (p.stun) this.stun(m, p.stun);
            }
          }
          this.emit({ type: 'explode', kind: p.kind, x: p.x, y: p.y, r: p.splash });
          break;
        case 'frost':
          for (const m of this.monsters) {
            if (!this.targetable(m) || m.air) continue;
            if (Math.hypot(m.x - p.x, m.y - p.y) <= p.splash || m === p.target) {
              this.damage(m, p.dmg, src);
              this.slow(m, p.slow, p.slowTime);
            }
          }
          this.emit({ type: 'explode', kind: 'frost', x: p.x, y: p.y, r: p.splash });
          break;
        case 'missile':
          if (p.target && p.target.hp > 0 && this.targetable(p.target))
            this.damage(p.target, p.dmg * (p.target.air ? p.airBonus : 1), src);
          this.emit({ type: 'explode', kind: 'missile', x: p.x, y: p.y, r: 0.35 });
          break;
        case 'orbital':
          for (const m of this.monsters) {
            if (!this.targetable(m)) continue;
            if (Math.hypot(m.x - p.x, m.y - p.y) <= p.splash || m === p.target) {
              this.damage(m, p.dmg, src);
              if (p.lv5) m.shredT = 4;
            }
          }
          if (p.lv5) this.zones.push({ kind: 'burn', x: p.x, y: p.y, r: 0.8, t: 3, dps: p.dmg * 0.25, src });
          this.emit({ type: 'orbital', x: p.x, y: p.y, r: p.splash, lv5: p.lv5 });
          break;
      }
    }

    updateZones(dt) {
      for (const z of this.zones) {
        z.t -= dt;
        for (const m of this.monsters) {
          if (!this.targetable(m) || m.air) continue;
          if (Math.hypot(m.x - z.x, m.y - z.y) <= z.r) this.damage(m, z.dps * dt, z.src);
        }
      }
      this.zones = this.zones.filter((z) => z.t > 0);
    }
  }

  TD.Game = Game;
})(typeof window !== 'undefined' ? window : globalThis);
