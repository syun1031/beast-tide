/* 獸潮防線 — 音效（用 Web Audio 即時合成，不需要音檔） */
(function (G) {
  const TD = G.TD;
  const A = (TD.Audio = {});
  let ctx = null, master = null, noiseBuf = null;
  const last = {};
  let voices = 0;
  A.muted = localStorage.getItem('bt-sound') === 'off';

  // 瀏覽器規定要使用者點擊後才能出聲，所以在第一次點擊時建立
  A.init = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = A.muted ? 0 : 0.5;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp); comp.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  };
  A.setMuted = function (m) {
    A.muted = m;
    localStorage.setItem('bt-sound', m ? 'off' : 'on');
    if (master) master.gain.value = m ? 0 : 0.5;
  };

  // 同一種聲音太密集時跳過，避免糊成一團
  function gate(key, gap) {
    if (!ctx || A.muted) return false;
    const now = ctx.currentTime;
    if (last[key] && now - last[key] < gap) return false;
    if (voices > 24) return false;
    last[key] = now;
    return true;
  }
  function env(g, t, a, peak, dur) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function tone(freq, dur, type, vol, slide, delay) {
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    env(g, t, 0.005, vol, dur);
    o.connect(g); g.connect(master);
    voices++; o.onended = () => voices--;
    o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, vol, freq, q, slide, delay) {
    const t = ctx.currentTime + (delay || 0);
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.Q.value = q || 1;
    if (slide) f.frequency.exponentialRampToValueAtTime(slide, t + dur);
    env(g, t, 0.004, vol, dur);
    s.connect(f); f.connect(g); g.connect(master);
    voices++; s.onended = () => voices--;
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  const SFX = {
    cannon: () => { noise(0.18, 0.35, 900, 0.8, 200); tone(120, 0.15, 'triangle', 0.25, 50); },
    heavy: () => { noise(0.4, 0.6, 600, 0.7, 80); tone(80, 0.4, 'sawtooth', 0.25, 35); },
    zap: () => { tone(1800, 0.08, 'square', 0.06, 400); noise(0.1, 0.12, 4000, 3); },
    missile: () => { noise(0.3, 0.15, 2500, 1.5, 600); },
    boom: () => { noise(0.25, 0.25, 500, 0.8, 100); },
    frost: () => { tone(2400, 0.08, 'sine', 0.05, 1600); },
    pulse: () => { tone(90, 0.3, 'sine', 0.25, 50); },
    orbitalMark: () => { tone(1400, 0.35, 'sine', 0.06, 2600); },
    orbital: () => { noise(0.6, 0.5, 3000, 0.6, 150); tone(60, 0.5, 'sawtooth', 0.3, 30); },
    kill: () => { tone(1320, 0.06, 'square', 0.05); tone(1760, 0.08, 'square', 0.05, null, 0.05); },
    bigKill: () => { tone(523, 0.12, 'triangle', 0.15); tone(784, 0.12, 'triangle', 0.15, null, 0.08); tone(1046, 0.25, 'triangle', 0.15, null, 0.16); noise(0.5, 0.3, 400, 0.6, 80); },
    leak: () => { for (let i = 0; i < 3; i++) tone(880, 0.16, 'square', 0.14, 440, i * 0.2); noise(0.3, 0.4, 300, 0.5); },
    build: () => { tone(300, 0.08, 'square', 0.1, 600); noise(0.12, 0.15, 1500, 1); },
    upgrade: () => { [523, 659, 784].forEach((f, i) => tone(f, 0.12, 'triangle', 0.12, null, i * 0.06)); },
    max: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.14, null, i * 0.07)); noise(0.8, 0.15, 6000, 1, 1500, 0.2); },
    sell: () => { tone(700, 0.1, 'triangle', 0.1, 350); },
    waveStart: () => { tone(220, 0.5, 'sawtooth', 0.12, 330); tone(110, 0.6, 'sawtooth', 0.1, 165); },
    waveClear: () => { [784, 988, 1175].forEach((f, i) => tone(f, 0.18, 'sine', 0.12, null, i * 0.09)); },
    unlock: () => { [659, 880, 1318].forEach((f, i) => tone(f, 0.2, 'triangle', 0.12, null, i * 0.1)); },
    frostNova: () => { noise(0.7, 0.3, 6000, 2, 2000); tone(3000, 0.6, 'sine', 0.06, 800); },
    singularity: () => { tone(60, 1.0, 'sawtooth', 0.25, 400); noise(1.0, 0.3, 200, 0.7, 1500); },
    shieldPulse: () => { tone(440, 0.6, 'sine', 0.15, 880); tone(660, 0.6, 'sine', 0.1, 1320); },
    emp: () => { noise(0.6, 0.5, 1200, 4, 100); tone(2000, 0.4, 'square', 0.1, 60); },
    phase: () => { tone(300, 0.5, 'sine', 0.12, 1200); },
    roar: () => { noise(1.2, 0.6, 250, 0.6, 90); tone(70, 1.2, 'sawtooth', 0.35, 45); },
    eliteAlert: () => { for (let i = 0; i < 4; i++) tone(440, 0.25, 'sawtooth', 0.12, 660, i * 0.3); },
    won: () => { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.3, 'triangle', 0.16, null, i * 0.15)); },
    lost: () => { [440, 392, 349, 262].forEach((f, i) => tone(f, 0.5, 'sawtooth', 0.14, f * 0.9, i * 0.28)); noise(1.5, 0.4, 200, 0.5, 60); },
    error: () => { tone(160, 0.15, 'square', 0.1); },
    // 第 51 波之後的新音效
    rip: () => { tone(900, 0.1, 'sawtooth', 0.05, 2400); },
    rift: () => { tone(200, 0.6, 'sawtooth', 0.12, 1600); noise(0.5, 0.2, 3000, 2, 500); },
    lance: () => { noise(0.25, 0.25, 1800, 1.2, 400); tone(500, 0.2, 'sawtooth', 0.1, 120); },
    supernova: () => { noise(1.0, 0.6, 1500, 0.6, 80); tone(90, 0.9, 'sawtooth', 0.3, 30); },
    thunder: () => { noise(0.5, 0.5, 5000, 0.8, 300); tone(70, 0.4, 'square', 0.15, 40); },
    nuke: () => { noise(0.9, 0.7, 700, 0.7, 60); tone(55, 0.9, 'sawtooth', 0.35, 25); },
    blink: () => { tone(1500, 0.06, 'sine', 0.05, 3000); },
    rebirth: () => { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.08, null, i * 0.08)); noise(0.8, 0.3, 2000, 1, 600); },
    devour: () => { tone(300, 0.6, 'sawtooth', 0.2, 50); noise(0.6, 0.3, 400, 0.7, 100); },
    gravCrush: () => { tone(120, 0.8, 'sine', 0.3, 40); noise(0.6, 0.3, 300, 0.6, 60); },
    miss: () => { tone(2200, 0.04, 'sine', 0.03, 2800); },
  };
  const GAP = { rip: 0.07, lance: 0.08, blink: 0.08, miss: 0.1, thunder: 0.2, cannon: 0.06, zap: 0.05, missile: 0.08, boom: 0.06, frost: 0.08, pulse: 0.15, kill: 0.04, orbitalMark: 0.1 };
  A.play = function (name) {
    if (!SFX[name] || !gate(name, GAP[name] || 0.02)) return;
    try { SFX[name](); } catch (e) { /* 音效失敗不影響遊戲 */ }
  };

  // 遊戲事件 → 音效
  A.onEvent = function (ev) {
    switch (ev.type) {
      case 'fire': A.play(ev.kind === 'cannon' ? (ev.heavy ? 'heavy' : 'cannon') : 'missile'); break;
      case 'chain': A.play('zap'); break;
      case 'explode': if (ev.kind === 'nuke') A.play('nuke'); else if (ev.kind === 'missile' || ev.kind === 'bomblet') A.play('boom'); else if (ev.kind === 'frost') A.play('frost'); break;
      case 'pulse': A.play('pulse'); break;
      case 'orbitalMark': A.play('orbitalMark'); break;
      case 'orbital': A.play('orbital'); break;
      case 'kill': A.play(TD.MONSTERS[ev.mtype].rank === 'minion' ? 'kill' : 'bigKill'); break;
      case 'leak': A.play('leak'); break;
      case 'build': A.play('build'); break;
      case 'upgrade': A.play(ev.level >= 5 ? 'max' : 'upgrade'); break;
      case 'sell': A.play('sell'); break;
      case 'waveStart': A.play('waveStart'); if (ev.elites && ev.elites.length) A.play('eliteAlert'); break;
      case 'rip': case 'rift': case 'lance': case 'supernova': case 'thunder': case 'blink': case 'rebirth': case 'devour': case 'gravCrush': case 'miss':
        A.play(ev.type); break;
      case 'waveClear': A.play('waveClear'); break;
      case 'frostNova': case 'singularity': case 'shieldPulse': case 'emp': case 'phase': case 'roar': case 'won': case 'lost':
        A.play(ev.type); break;
    }
  };
})(window);
