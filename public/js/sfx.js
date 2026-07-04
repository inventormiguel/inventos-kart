// Efeitos sonoros do Inventos Kart — tudo sintetizado no WebAudio, estilo desenho animado
const SFX = (() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master = null, engineNodes = null, noiseBuf = null;
  let muted = false;
  try { muted = localStorage.getItem('ik-muted') === '1'; } catch {}

  function ac() {
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.6;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function env(g, t0, vol, attack, dur, rel = 0.08) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + attack);
    g.gain.setValueAtTime(vol, t0 + Math.max(attack, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  }

  // tom com glissando e vibrato (a base de quase tudo)
  function tone({ type = 'square', from = 440, to = null, delay = 0, dur = 0.2, vol = 0.2, vibHz = 0, vibDepth = 0 }) {
    const c = ac(); if (!c) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t0);
    if (to != null) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    if (vibHz) {
      const lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = vibHz; lg.gain.value = vibDepth;
      lfo.connect(lg); lg.connect(o.frequency);
      lfo.start(t0); lfo.stop(t0 + dur + 0.1);
    }
    env(g, t0, vol, 0.015, dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.15);
  }

  function noise({ delay = 0, dur = 0.4, vol = 0.2, f0 = 800, f1 = null, q = 1, type = 'bandpass' }) {
    const c = ac(); if (!c) return;
    if (!noiseBuf) {
      noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t0 = c.currentTime + delay;
    const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t0);
    if (f1 != null) f.frequency.linearRampToValueAtTime(f1, t0 + dur);
    const g = c.createGain();
    env(g, t0, vol, 0.04, dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0); src.stop(t0 + dur + 0.15);
  }

  // ---- os efeitos ----

  // buzina de palhaço: "fom-fom!"
  function honk(double = false) {
    tone({ type: 'square', from: 310, dur: 0.13, vol: 0.22, vibHz: 22, vibDepth: 12 });
    tone({ type: 'square', from: 392, dur: 0.13, vol: 0.14, vibHz: 22, vibDepth: 12 });
    if (double) {
      tone({ type: 'square', from: 310, delay: 0.18, dur: 0.16, vol: 0.22, vibHz: 22, vibDepth: 12 });
      tone({ type: 'square', from: 392, delay: 0.18, dur: 0.16, vol: 0.14, vibHz: 22, vibDepth: 12 });
    }
  }

  // corneta de festinha: "prrrrÊÊÊ!"
  function partyHorn() {
    tone({ type: 'sawtooth', from: 185, to: 285, dur: 0.75, vol: 0.26, vibHz: 26, vibDepth: 26 });
    tone({ type: 'sawtooth', from: 375, to: 570, dur: 0.75, vol: 0.1, vibHz: 26, vibDepth: 40 });
    noise({ dur: 0.5, vol: 0.06, f0: 1800, f1: 2600, q: 0.8 });
  }

  // mola de desenho animado: "BOING!"
  function boing() {
    tone({ type: 'triangle', from: 520, to: 75, dur: 0.38, vol: 0.3, vibHz: 17, vibDepth: 110 });
  }

  // "plop" de soltar a banana
  function plop() {
    tone({ type: 'sine', from: 300, to: 48, dur: 0.14, vol: 0.32 });
  }

  // assobio deslizante subindo + vento: turbo!
  function turbo() {
    tone({ type: 'triangle', from: 260, to: 1500, dur: 0.5, vol: 0.22, vibHz: 11, vibDepth: 24 });
    noise({ dur: 0.6, vol: 0.14, f0: 350, f1: 2800, q: 0.7 });
  }

  // rodada na banana: assobio caindo + "uóóó-uóóó" de tontura
  function spinOut() {
    tone({ type: 'triangle', from: 1100, to: 160, dur: 0.6, vol: 0.24 });
    tone({ type: 'sine', from: 540, delay: 0.15, dur: 1.1, vol: 0.16, vibHz: 6.5, vibDepth: 240 });
  }

  // cabeçada na parede: "BONK"
  function bonk() {
    tone({ type: 'sine', from: 150, to: 52, dur: 0.16, vol: 0.4 });
    noise({ dur: 0.08, vol: 0.18, f0: 320, q: 0.5, type: 'lowpass' });
  }

  // sininho de volta completada
  function ding() {
    tone({ type: 'sine', from: 1245, dur: 0.32, vol: 0.2 });
    tone({ type: 'sine', from: 1866, dur: 0.24, vol: 0.08 });
  }

  // fanfarra de kazoo ao cruzar a linha
  function fanfare() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => tone({
      type: 'sawtooth', from: f, delay: i * 0.13,
      dur: i === notes.length - 1 ? 0.6 : 0.12,
      vol: 0.16, vibHz: i === notes.length - 1 ? 7 : 0, vibDepth: 14,
    }));
  }

  // torcida vibrando: "aaaaah!"
  function cheer() {
    noise({ dur: 1.6, vol: 0.22, f0: 550, f1: 1150, q: 0.5 });
    noise({ delay: 0.1, dur: 1.3, vol: 0.08, f0: 2600, f1: 3400, q: 0.4 });
  }

  // trombone triste: "uom uom uom uoooooom…"
  function sadTrombone() {
    const notes = [233, 220, 208, 196];
    notes.forEach((f, i) => tone({
      type: 'sawtooth', from: f, to: i === notes.length - 1 ? f * 0.94 : f,
      delay: i * 0.38, dur: i === notes.length - 1 ? 1.1 : 0.32,
      vol: 0.2, vibHz: i === notes.length - 1 ? 5.5 : 0, vibDepth: 10,
    }));
  }

  // arremesso de casco: "fiu!"
  function throwShell() {
    tone({ type: 'square', from: 480, to: 190, dur: 0.18, vol: 0.22 });
    noise({ dur: 0.25, vol: 0.12, f0: 900, f1: 2200 });
  }
  // casco quebrando: "crack!"
  function shellBreak() {
    noise({ dur: 0.18, vol: 0.25, f0: 2400, f1: 900, q: 0.8 });
    tone({ type: 'triangle', from: 700, to: 240, dur: 0.15, vol: 0.18 });
  }
  // estrela: arpejo acelerado
  function star() {
    [523, 659, 784, 1047, 1319, 1568].forEach((f2, i) =>
      tone({ type: 'square', from: f2, delay: i * 0.09, dur: 0.09, vol: 0.14 }));
  }
  // musiquinha da estrela em loop (dois acordes alternando bem rápido, estilo Mario)
  let starTimer = null;
  function starMusicStart() {
    if (starTimer || !ac()) return;
    const arp = [523, 659, 784, 659];
    let i = 0;
    starTimer = setInterval(() => {
      const up = (i % 8) < 4 ? 1 : 1.1225; // alterna C ↔ D
      tone({ type: 'square', from: arp[i % 4] * up, dur: 0.09, vol: 0.11 });
      tone({ type: 'square', from: (arp[i % 4] * up) / 2, dur: 0.09, vol: 0.05 });
      i++;
    }, 105);
  }
  function starMusicStop() {
    if (starTimer) { clearInterval(starTimer); starTimer = null; }
  }
  // raio: trovão
  function thunder() {
    noise({ dur: 1.1, vol: 0.35, f0: 140, f1: 60, q: 0.4, type: 'lowpass' });
    tone({ type: 'sawtooth', from: 90, to: 45, dur: 0.9, vol: 0.2 });
    noise({ dur: 0.1, vol: 0.3, f0: 3200, q: 0.5 });
  }
  // esbarrão entre karts
  function bump() {
    tone({ type: 'sine', from: 130, to: 70, dur: 0.09, vol: 0.22 });
  }
  // tinta de lula na cara
  function inkSplat() {
    tone({ type: 'sine', from: 240, to: 40, dur: 0.25, vol: 0.3 });
    noise({ dur: 0.2, vol: 0.1, f0: 500, f1: 200 });
  }

  // explosão (casco azul / caixa falsa)
  function explosion() {
    noise({ dur: 0.7, vol: 0.4, f0: 300, f1: 60, q: 0.4, type: 'lowpass' });
    tone({ type: 'sawtooth', from: 160, to: 40, dur: 0.5, vol: 0.28 });
    noise({ dur: 0.12, vol: 0.28, f0: 2800, q: 0.6 });
  }
  // esmagado: "splat" achatado
  function squash() {
    tone({ type: 'sine', from: 320, to: 35, dur: 0.3, vol: 0.34 });
    noise({ dur: 0.15, vol: 0.15, f0: 700, f1: 150 });
  }
  // paulada de casco: tabefe + pulinho
  function hop() {
    noise({ dur: 0.08, vol: 0.25, f0: 1100, q: 0.6 });
    tone({ type: 'triangle', from: 160, to: 420, delay: 0.06, dur: 0.22, vol: 0.2 });
  }
  // boo fantasminha: "uuuuh"
  function ghostWoo() {
    tone({ type: 'sine', from: 380, to: 520, dur: 0.5, vol: 0.16, vibHz: 5, vibDepth: 40 });
    tone({ type: 'sine', from: 520, to: 300, delay: 0.5, dur: 0.6, vol: 0.14, vibHz: 5, vibDepth: 40 });
  }
  // bala: decolagem
  function bulletGo() {
    tone({ type: 'sawtooth', from: 120, to: 640, dur: 0.7, vol: 0.24 });
    noise({ dur: 1.2, vol: 0.2, f0: 500, f1: 3200, q: 0.6 });
  }

  function countdownBeep() { honk(); }
  function go() { partyHorn(); cheer(); }
  function podium(isLast) { if (isLast) sadTrombone(); else { fanfare(); cheer(); } }

  // ---- motorzinho de kart ("brbrbrbr") ----
  function engineStart() {
    const c = ac(); if (!c || engineNodes) return;
    const o1 = c.createOscillator(), o2 = c.createOscillator();
    o1.type = 'sawtooth'; o2.type = 'sawtooth';
    o1.frequency.value = 65; o2.frequency.value = 65; o2.detune.value = 16;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380; f.Q.value = 2;
    const g = c.createGain(); g.gain.value = 0.0001;
    const lfo = c.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 17;
    const lg = c.createGain(); lg.gain.value = 0.018;
    lfo.connect(lg); lg.connect(g.gain);
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(master);
    o1.start(); o2.start(); lfo.start();
    g.gain.setTargetAtTime(0.05, c.currentTime, 0.25);
    engineNodes = { o1, o2, f, g, lfo };
  }
  function engineUpdate(speed, boosting) {
    if (!engineNodes || !ctx) return;
    const s = Math.abs(speed);
    const base = 58 + s * 0.3 + (boosting ? 120 : 0);
    engineNodes.o1.frequency.setTargetAtTime(base, ctx.currentTime, 0.08);
    engineNodes.o2.frequency.setTargetAtTime(base * 1.006, ctx.currentTime, 0.08);
    engineNodes.f.frequency.setTargetAtTime(300 + s * 1.3 + (boosting ? 900 : 0), ctx.currentTime, 0.1);
    engineNodes.lfo.frequency.setTargetAtTime(13 + s * 0.05, ctx.currentTime, 0.1);
  }
  function engineStop() {
    starMusicStop();
    if (!engineNodes || !ctx) return;
    const n = engineNodes; engineNodes = null;
    n.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
    setTimeout(() => { [n.o1, n.o2, n.lfo].forEach(o => { try { o.stop(); } catch {} }); }, 600);
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('ik-muted', muted ? '1' : '0'); } catch {}
    if (master) master.gain.value = muted ? 0 : 0.6;
    return muted;
  }

  return {
    unlock: ac, toggleMute, isMuted: () => muted,
    honk, partyHorn, boing, plop, turbo, spinOut, bonk, ding,
    throwShell, shellBreak, star, starMusicStart, starMusicStop, thunder, bump, inkSplat,
    explosion, squash, hop, ghostWoo, bulletGo,
    fanfare, cheer, sadTrombone, countdownBeep, go, podium,
    engineStart, engineUpdate, engineStop,
  };
})();
