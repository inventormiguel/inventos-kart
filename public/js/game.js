// Inventos Kart — cliente: telas, rede, física e render
(() => {
  const $ = (sel) => document.querySelector(sel);
  const screens = {
    join: $('#screen-join'), select: $('#screen-select'),
    lobby: $('#screen-lobby'), game: $('#screen-game'), results: $('#screen-results'),
  };
  function show(name) {
    for (const [k, el] of Object.entries(screens)) el.classList.toggle('active', k === name);
  }

  // ---------- estado ----------
  let ws = null, myId = null, myName = 'Belesma', myCharId = 0;
  let phase = 'join';
  let lobbyPlayers = [];
  let totalLaps = 3;
  let race = null; // estado da corrida em andamento
  let iAmRacing = false;

  // ---------- áudio ----------
  const btnMute = $('#btn-mute');
  btnMute.textContent = SFX.isMuted() ? '🔇' : '🔊';
  btnMute.addEventListener('click', () => {
    btnMute.textContent = SFX.toggleMute() ? '🔇' : '🔊';
  });

  // ---------- tela: entrar ----------
  $('#btn-join').addEventListener('click', () => {
    myName = ($('#input-name').value || 'Belesma').trim().slice(0, 16) || 'Belesma';
    SFX.unlock(); // gesto do usuário libera o áudio
    SFX.honk();
    connect();
  });
  $('#input-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#btn-join').click(); });

  // ---------- tela: escolher personagem ----------
  const grid = $('#char-grid');
  CHARACTERS.forEach((ch) => {
    const card = document.createElement('div');
    card.className = 'char-card';
    card.dataset.id = ch.id;
    const bars = ['speed', 'accel', 'handling'].map((k, i) =>
      `<div class="stat"><span>${['VEL', 'ACEL', 'CURVA'][i]}</span><div class="bar"><i style="width:${ch.stats[k] * 100}%;background:${ch.kart}"></i></div></div>`
    ).join('');
    card.innerHTML = `<div class="portrait"></div><h3>${ch.name}</h3><p>${ch.tag}</p>${bars}`;
    card.querySelector('.portrait').appendChild(makePortrait(ch, 110));
    card.style.setProperty('--accent', ch.kart);
    card.addEventListener('click', () => {
      myCharId = ch.id;
      grid.querySelectorAll('.char-card').forEach(c => c.classList.toggle('selected', c === card));
      $('#btn-confirm-char').disabled = false;
    });
    grid.appendChild(card);
  });
  $('#btn-confirm-char').addEventListener('click', () => {
    send({ type: 'char', charId: myCharId });
    show('lobby');
    phase = 'lobby';
    renderLobby();
  });

  // ---------- tela: lobby ----------
  const btnReady = $('#btn-ready');
  let iAmReady = false;
  btnReady.addEventListener('click', () => {
    iAmReady = !iAmReady;
    if (iAmReady) SFX.honk(true);
    send({ type: 'ready', ready: iAmReady });
    renderLobby();
  });
  $('#btn-change-char').addEventListener('click', () => {
    if (iAmReady) { iAmReady = false; send({ type: 'ready', ready: false }); }
    show('select');
  });

  function renderLobby() {
    const list = $('#lobby-players');
    list.innerHTML = '';
    for (const p of lobbyPlayers) {
      const ch = CHARACTERS[p.charId] || CHARACTERS[0];
      const li = document.createElement('div');
      li.className = 'lobby-player' + (p.ready ? ' ready' : '') + (p.id === myId ? ' me' : '');
      li.innerHTML = `<div class="mini"></div><b>${escapeHtml(p.name)}</b><span class="char-name" style="color:${ch.kart}">${ch.name}</span><span class="badge">${p.racing ? '🏎 correndo' : p.ready ? '✅ pronto' : '… esperando'}</span>`;
      li.querySelector('.mini').appendChild(makePortrait(ch, 46));
      list.appendChild(li);
    }
    const ready = lobbyPlayers.filter(p => p.ready).length;
    $('#lobby-status').textContent =
      phase === 'race' ? '🏁 Tem corrida rolando! Fica pronto que a próxima já vem.'
      : `${ready}/3 pilotos prontos — a largada abre com 3!`;
    btnReady.textContent = iAmReady ? '❌ Cancelar (tô pronto)' : '✅ TÔ PRONTO, BELESMA!';
    btnReady.classList.toggle('armed', iAmReady);
  }
  function escapeHtml(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

  // ---------- rede ----------
  function send(obj) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj)); }

  function connect() {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    ws = new WebSocket(`${proto}://${location.host}`);
    ws.onopen = () => {
      send({ type: 'join', name: myName, charId: myCharId });
      show('select');
    };
    ws.onclose = () => {
      SFX.engineStop();
      SFX.sadTrombone();
      const b = document.createElement('div');
      b.style.cssText = 'position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.75);color:#fff;font:700 22px system-ui;text-align:center;padding:20px';
      b.textContent = '📡 Conexão caiu, belesma! Recarregando…';
      document.body.appendChild(b);
      setTimeout(() => location.reload(), 2000);
    };
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      switch (msg.type) {
        case 'welcome':
          myId = msg.id; totalLaps = msg.laps;
          break;
        case 'lobby':
          lobbyPlayers = msg.players;
          if (phase === 'results' && msg.phase === 'lobby') backToLobby();
          if (msg.phase === 'lobby' && phase === 'countdown') phase = 'lobby';
          if (screens.lobby.classList.contains('active')) renderLobby();
          break;
        case 'countdown':
          phase = 'countdown';
          $('#lobby-status').textContent = `🚦 LARGADA EM ${msg.seconds}…`;
          SFX.countdownBeep();
          break;
        case 'countdownCancel':
          phase = 'lobby';
          renderLobby();
          break;
        case 'start':
          startRace(msg);
          break;
        case 's':
          if (race) onRemoteState(msg.id, msg.d);
          break;
        case 'banana':
          if (race) race.bananas.set(msg.id, { x: msg.x, y: msg.y, owner: msg.owner, kind: msg.kind || 'banana', born: performance.now() });
          break;
        case 'bananaGone':
          if (race) race.bananas.delete(msg.id);
          break;
        case 'shell':
          if (race) {
            race.shells.set(msg.id, {
              id: msg.id, kind: msg.kind, x: msg.x, y: msg.y, angle: msg.angle,
              owner: msg.owner, targetId: msg.targetId,
              speed: msg.kind === 'blue' ? 780 : msg.kind === 'red' ? 700 : 620, bounces: 0, born: performance.now(),
            });
          }
          break;
        case 'shellGone':
          if (race) race.shells.delete(msg.id);
          break;
        case 'fx':
          if (race) {
            const nw = performance.now();
            if (msg.kind === 'star') {
              if (msg.id === myId) race.starUntil = Math.max(race.starUntil, nw + msg.ms);
              else {
                const kk = race.karts.get(msg.id);
                if (kk) kk.starUntil = nw + msg.ms;
              }
            } else if (msg.kind === 'ghost' && msg.id !== myId) {
              const kk = race.karts.get(msg.id);
              if (kk) kk.ghostUntil = nw + msg.ms;
              SFX.ghostWoo();
            }
          }
          break;
        case 'squash':
          if (race && msg.victim === myId && iAmRacing) {
            const nw = performance.now();
            if (nw > race.starUntil && nw > race.bulletUntil && nw > race.immuneUntil) {
              race.squashUntil = nw + 1600;
              race.immuneUntil = nw + 2800;
              race.myKart.speed = 0;
              SFX.squash();
            }
          }
          break;
        case 'bolt':
          if (race) {
            const nw = performance.now();
            race.boltFrom = msg.from;
            race.boltUntil = nw + 4000;
            race.flashUntil = nw + 350;
            if (msg.from !== myId && iAmRacing && !race.myKart.finished && nw > race.starUntil) {
              race.spinUntil = nw + 900;
              race.smallUntil = nw + 4000;
              race.myKart.speed *= 0.4;
              SFX.thunder();
            }
          }
          break;
        case 'ink':
          if (race && msg.from !== myId && iAmRacing && performance.now() > race.starUntil) {
            race.inkUntil = performance.now() + 5000;
            race.inkSpots = Array.from({ length: 6 }, () => ({
              x: 0.15 + Math.random() * 0.7, y: 0.1 + Math.random() * 0.7, r: 0.05 + Math.random() * 0.09,
            }));
            SFX.inkSplat();
          }
          break;
        case 'spin':
          if (race && msg.victim === myId && iAmRacing) {
            const nw = performance.now();
            if (nw > race.starUntil && nw > race.immuneUntil) {
              race.spinUntil = nw + 1100;
              race.immuneUntil = nw + 2000;
              SFX.spinOut();
            }
          }
          break;
        case 'finishUpdate':
          if (race) race.finishOrder = msg.order;
          break;
        case 'results':
          showResults(msg.order);
          break;
        case 'playerLeft':
          if (race) race.karts.delete(msg.id);
          break;
      }
    };
  }

  // ---------- corrida ----------
  const canvas = $('#game-canvas');
  const ctx = canvas.getContext('2d');
  let trackImg = null;
  const KART_R = 14;

  const keys = {};
  addEventListener('keydown', (e) => {
    keys[e.key.toLowerCase()] = true;
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) e.preventDefault();
    if ((e.key === ' ' || e.key.toLowerCase() === 'm') && race) useItem();
  });
  addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  // controles touch
  for (const [id, key] of [['t-left', 'steerL'], ['t-right', 'steerR'], ['t-gas', 'gas'], ['t-brake', 'brake']]) {
    const el = $('#' + id);
    if (!el) continue;
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); keys[key] = true; });
    el.addEventListener('pointerup', () => { keys[key] = false; });
    el.addEventListener('pointercancel', () => { keys[key] = false; });
    el.addEventListener('pointerleave', () => { keys[key] = false; });
  }
  $('#t-item')?.addEventListener('pointerdown', (e) => { e.preventDefault(); if (race) useItem(); });

  function resize() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
  }
  addEventListener('resize', resize);

  function startRace(msg) {
    if (!trackImg) trackImg = TRACK.render();
    resize();
    totalLaps = msg.laps;
    iAmRacing = msg.racers.some(r => r.id === myId);
    iAmReady = false;

    if (!iAmRacing) { renderLobby(); return; } // fica no lobby esperando

    const karts = new Map();
    for (const r of msg.racers) {
      const pose = TRACK.startPose(r.slot);
      karts.set(r.id, {
        id: r.id, name: r.name, char: CHARACTERS[r.charId] || CHARACTERS[0],
        x: pose.x, y: pose.y, angle: pose.angle, speed: 0,
        lap: 1, progress: 0, passedHalf: false, finished: false, starUntil: 0, ghostUntil: 0, fx: 0,
        snaps: [], // interpolação de remotos
      });
    }
    race = {
      karts, myKart: karts.get(myId),
      startAt: performance.now() + 3000, // 3s de semáforo local
      lastSend: 0, lastBeep: -1,
      item: null, itemCharges: 0, steer: 0, boostUntil: 0, spinUntil: 0, immuneUntil: 0,
      shells: new Map(), starUntil: 0, smallUntil: 0,
      stunUntil: 0, hopUntil: 0, squashUntil: 0, goldenUntil: 0, bulletUntil: 0, ghostUntil: 0,
      lastOrbitHit: 0, boomUntil: 0,
      inkUntil: 0, inkSpots: [], boltUntil: 0, boltFrom: null, flashUntil: 0, lastBump: 0,
      bananas: new Map(), itemBoxes: TRACK.ITEM_SPOTS.map((s, i) => {
        const pos = TRACK.pointAt(s.p, s.lat);
        return { id: i, x: pos.x, y: pos.y, activeAt: 0 };
      }),
      finishOrder: [], finishedAt: 0, myPlace: 0, nextBananaId: 1,
      raceStartClock: 0,
    };
    show('game');
    phase = 'race';
    requestAnimationFrame(loop);
    // aba oculta: rAF para, mas a física segue num intervalo (o kart não congela pros outros)
    race.tick = setInterval(() => {
      if (!race || !document.hidden) return;
      for (let i = 0; i < 5 && race; i++) updatePhysics(performance.now(), 0.05);
      if (race) draw(performance.now());
    }, 100);
  }

  function onRemoteState(id, d) {
    const k = race.karts.get(id);
    if (!k || id === myId) return;
    k.snaps.push({ t: performance.now(), x: d[0], y: d[1], a: d[2], lap: d[3], progress: d[4] });
    if (k.snaps.length > 12) k.snaps.shift();
    k.lap = d[3]; k.progress = d[4]; k.fx = d[5] || 0;
  }

  // sorteio estilo Mario Kart: quem tá atrás tira item melhor
  function rollItem() {
    const n = race.karts.size, place = race.myPlace || 1;
    const frac = n > 1 ? (place - 1) / (n - 1) : 0; // 0 = líder, 1 = lanterna
    const table = frac < 0.34
      ? ['banana', 'banana3', 'green', 'fake', 'ink', 'turbo']
      : frac < 0.67
        ? ['green', 'green3', 'red', 'turbo', 'turbo3', 'banana3', 'fake', 'ink']
        : ['red', 'blue', 'bolt', 'star', 'golden', 'bullet', 'turbo3', 'ghost', 'green3'];
    return table[Math.floor(Math.random() * table.length)];
  }

  function useItem() {
    if (!race || !race.item || race.myKart.finished) return;
    const now = performance.now();
    if (now < (race.itemRollUntil || 0)) return; // roleta ainda girando
    const k = race.myKart;
    const base = race.item.replace(/3$/, ''); // banana3/green3/turbo3 gastam 1 carga por vez
    if (base === 'turbo') {
      race.boostUntil = now + 1300;
      SFX.turbo();
    } else if (base === 'banana' || base === 'fake') {
      const bx = k.x - Math.cos(k.angle) * 42;
      const by = k.y - Math.sin(k.angle) * 42;
      send({ type: 'banana', id: `${myId}-${race.nextBananaId++}`, x: bx, y: by, kind: base === 'fake' ? 'fake' : 'banana' });
      SFX.plop();
    } else if (base === 'green' || base === 'red' || base === 'blue') {
      let targetId = null;
      if (base === 'red' && race.ranking) {
        const myIdx = race.ranking.findIndex(r => r.id === myId);
        if (myIdx > 0) targetId = race.ranking[myIdx - 1].id; // persegue quem tá logo à frente
      }
      if (base === 'blue' && race.ranking && race.ranking.length) {
        targetId = race.ranking[0].id; // caça o líder
      }
      send({
        type: 'shell', id: `${myId}-s${race.nextBananaId++}`, kind: base,
        x: Math.round(k.x + Math.cos(k.angle) * 45), y: Math.round(k.y + Math.sin(k.angle) * 45),
        angle: +k.angle.toFixed(3), targetId,
      });
      SFX.throwShell();
    } else if (base === 'golden') {
      race.goldenUntil = now + 5000; // turbo contínuo
      SFX.turbo();
      SFX.star();
    } else if (base === 'bullet') {
      race.bulletUntil = now + 3000; // piloto automático invencível
      SFX.bulletGo();
    } else if (base === 'ghost') {
      race.ghostUntil = now + 4000; // invisível pros outros
      send({ type: 'fx', kind: 'ghost', ms: 4000 });
      SFX.ghostWoo();
    } else if (base === 'star') {
      race.starUntil = now + 6500;
      send({ type: 'fx', kind: 'star', ms: 6500 });
      SFX.star();
    } else if (base === 'bolt') {
      race.flashUntil = now + 350;
      send({ type: 'bolt' });
      SFX.thunder();
    } else if (base === 'ink') {
      send({ type: 'ink' });
      SFX.plop();
    }
    race.itemCharges--;
    if (race.itemCharges <= 0) race.item = null;
  }

  let lastT = 0;
  function loop(t) {
    if (!race) return;
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016);
    lastT = t;
    updatePhysics(t, dt);
    draw(t);
    requestAnimationFrame(loop);
  }

  function updatePhysics(t, dt) {
    const k = race.myKart;
    if (!k) return;
    const st = k.char.stats;
    const now = performance.now();
    const started = now >= race.startAt;
    if (started && !race.raceStartClock) race.raceStartClock = now;

    // semáforo sonoro
    const secLeft = Math.ceil((race.startAt - now) / 1000);
    if (!started && secLeft !== race.lastBeep && secLeft <= 3) { race.lastBeep = secLeft; SFX.countdownBeep(); }
    if (started && race.lastBeep !== 0) { race.lastBeep = 0; SFX.go(); SFX.engineStart(); }

    const spinning = now < race.spinUntil;
    const stunned = now < race.stunUntil || now < race.squashUntil; // paulada de casco / esmagado
    const boosting = now < race.boostUntil || now < race.goldenUntil; // dourado = turbo contínuo
    const bullet = now < race.bulletUntil;

    let gasKey = keys['arrowup'] || keys['w'] || keys['gas'];
    let brakeKey = keys['arrowdown'] || keys['s'] || keys['brake'];
    let leftKey = keys['arrowleft'] || keys['a'] || keys['steerL'];
    let rightKey = keys['arrowright'] || keys['d'] || keys['steerR'];

    // piloto automático: modo teste ou item Bala 🚀
    if ((window.__AUTOPILOT || bullet) && !k.finished) {
      const ahead = TRACK.pointAt(TRACK.nearest(k.x, k.y).progress + 0.012);
      let diff = Math.atan2(ahead.y - k.y, ahead.x - k.x) - k.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      gasKey = true; brakeKey = false;
      leftKey = diff < -0.06; rightKey = diff > 0.06;
    }

    const near = TRACK.nearest(k.x, k.y);
    const onTrack = near.dist <= TRACK.HALF_W;

    let maxSpeed = 320 + 205 * st.speed; // pista maior, karts um tico mais rápidos
    if (!onTrack) maxSpeed *= 0.42;
    if (boosting) maxSpeed = 640;
    if (now < race.starUntil) maxSpeed += 90;   // estrela: mais veloz
    if (now < race.smallUntil) maxSpeed *= 0.75; // atingido pelo raio: encolhido e lento
    if (bullet) maxSpeed = 730;                  // bala: disparado
    const accel = (260 + 220 * st.accel) * (boosting ? 2 : 1);

    if (started && !k.finished && !spinning && !stunned) {
      if (gasKey || boosting) k.speed += accel * dt;
      else k.speed -= k.speed * 1.4 * dt;
      if (brakeKey) k.speed -= 500 * dt;
      k.speed = Math.max(-90, Math.min(maxSpeed, k.speed));

      // direção suave: o volante "vira" progressivamente e responde menos em alta velocidade
      const steerTarget = (rightKey ? 1 : 0) - (leftKey ? 1 : 0);
      race.steer += (steerTarget - race.steer) * Math.min(1, 7 * dt);
      const steerEff = Math.min(1, Math.abs(k.speed) / 150);
      const highSpeedDamp = 1 / (1 + Math.abs(k.speed) / 700);
      k.angle += (1.7 + 1.0 * st.handling) * race.steer * steerEff * highSpeedDamp * dt * Math.sign(k.speed || 1);
    } else {
      k.speed -= k.speed * 2.2 * dt;
      if (spinning) k.angle += 12 * dt;
      if (stunned) k.speed = 0; // paulada/esmagada: fica parado um tempo
    }

    k.x += Math.cos(k.angle) * k.speed * dt;
    k.y += Math.sin(k.angle) * k.speed * dt;

    // paredão: não deixa sair da zebra
    const near2 = TRACK.nearest(k.x, k.y);
    const limit = TRACK.HALF_W + 26 - KART_R;
    if (near2.dist > limit) {
      const nx = (k.x - near2.px) / near2.dist, ny = (k.y - near2.py) / near2.dist;
      k.x = near2.px + nx * limit;
      k.y = near2.py + ny * limit;
      if (Math.abs(k.speed) > 160 && now - (race.lastBonk || 0) > 500) {
        race.lastBonk = now;
        SFX.bonk();
      }
      k.speed *= 0.5;
    }

    // progresso e voltas
    const prev = k.progress;
    k.progress = near2.progress;
    if (k.progress > 0.45 && k.progress < 0.55) k.passedHalf = true;
    if (prev > 0.9 && k.progress < 0.1 && k.passedHalf && started && !k.finished) {
      k.lap++;
      k.passedHalf = false;
      if (k.lap > totalLaps) {
        k.finished = true;
        race.finishedAt = now;
        send({ type: 'finished' });
        SFX.engineStop();
        SFX.fanfare();
        SFX.cheer();
      } else SFX.ding();
    }

    // pads de turbo
    if (onTrack && !boosting) {
      for (const bp of TRACK.BOOSTS) {
        if (Math.abs(k.progress - bp) < 0.006) { race.boostUntil = now + 900; SFX.turbo(); break; }
      }
    }

    // caixas de item
    if (!race.item && !k.finished) {
      for (const box of race.itemBoxes) {
        if (now >= box.activeAt && Math.hypot(k.x - box.x, k.y - box.y) < 40) {
          box.activeAt = now + 6000;
          race.item = rollItem();
          race.itemCharges = race.item.endsWith('3') ? 3 : 1;
          race.itemRollUntil = now + 900; // roleta girando no HUD
          SFX.boing();
          break;
        }
      }
    }

    // colisão entre karts: nada de atravessar os adversários
    if (started && !k.finished) {
      for (const other of race.karts.values()) {
        if (other.id === myId) continue;
        const op = remotePose(other, now);
        const dx = k.x - op.x, dy = k.y - op.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.001 && d < 28) {
          const nx2 = dx / d, ny2 = dy / d;
          k.x = op.x + nx2 * 28; // empurra pra fora
          k.y = op.y + ny2 * 28;
          const meStar = now < race.starUntil || now < race.bulletUntil;
          const otherStar = now < (other.starUntil || 0);
          const meSmall = now < race.smallUntil;
          const otherSmall = race.boltUntil && now < race.boltUntil && other.id !== race.boltFrom;
          if (meStar && !otherStar) {
            send({ type: 'spin', victim: other.id }); // estrela/bala: atropela e o outro gira
          } else if (otherStar && !meStar) {
            if (now > race.immuneUntil) {
              race.spinUntil = now + 1100;
              race.immuneUntil = now + 2000;
              SFX.spinOut();
            }
          } else if (!meSmall && otherSmall) {
            send({ type: 'squash', victim: other.id }); // esmaga o encolhido 🫓
            SFX.squash();
          } else {
            k.speed *= 0.72; // trombada normal
          }
          if (now - race.lastBump > 400) { race.lastBump = now; SFX.bump(); }
        }
      }
    }

    // cascos verdes orbitando funcionam de escudo: quem encostar sai rodando
    if ((race.item === 'green' || race.item === 'green3') && started && now - race.lastOrbitHit > 600) {
      outer:
      for (let i = 0; i < race.itemCharges; i++) {
        const oa = now / 220 + (i * Math.PI * 2) / Math.max(1, race.itemCharges);
        const ox = k.x + Math.cos(oa) * 42, oy = k.y + Math.sin(oa) * 42;
        for (const other of race.karts.values()) {
          if (other.id === myId) continue;
          const op = remotePose(other, now);
          if (Math.hypot(ox - op.x, oy - op.y) < 26) {
            race.lastOrbitHit = now;
            race.itemCharges--;
            if (race.itemCharges <= 0) race.item = null;
            send({ type: 'spin', victim: other.id });
            SFX.shellBreak();
            break outer;
          }
        }
      }
    }

    // cascos voando
    updateShells(now, dt);

    // bananas e caixas falsas no chão
    if (now > race.immuneUntil && !spinning && !stunned && !k.finished && now > race.starUntil && !bullet) {
      for (const [id, b] of race.bananas) {
        if (b.owner === myId && now - b.born < 800) continue;
        if (Math.hypot(k.x - b.x, k.y - b.y) < 24) {
          send({ type: 'bananaHit', id });
          race.bananas.delete(id);
          race.immuneUntil = now + 2500;
          if (b.kind === 'fake') { // caixa falsa: explode, pulo + parado
            race.stunUntil = now + 1400;
            race.hopUntil = now + 650;
            k.speed = 0;
            SFX.explosion();
          } else {
            race.spinUntil = now + 1100;
            SFX.spinOut();
          }
          break;
        }
      }
    }

    // envia estado ~20Hz
    if (t - race.lastSend > 50) {
      race.lastSend = t;
      // flag de estado pros outros verem: 1 girando, 2 pulando, 3 esmagado, 4 bala
      const fx = now < race.squashUntil ? 3 : now < race.hopUntil ? 2 : spinning ? 1 : now < race.bulletUntil ? 4 : 0;
      send({ type: 's', d: [Math.round(k.x), Math.round(k.y), +k.angle.toFixed(3), k.lap, +k.progress.toFixed(4), fx] });
    }

    // motorzinho acompanha a velocidade
    SFX.engineUpdate(k.speed, boosting);
    // musiquinha da estrela enquanto ela durar ⭐🎵
    if (now < race.starUntil) SFX.starMusicStart();
    else SFX.starMusicStop();

    // posição na corrida
    const ranking = [...race.karts.values()]
      .sort((a, b) => (b.lap + b.progress) - (a.lap + a.progress));
    race.myPlace = ranking.indexOf(k) + 1;
    race.ranking = ranking;
  }

  // simula os cascos: verde quica nas paredes, vermelho persegue o alvo
  function updateShells(now, dt) {
    const k = race.myKart;
    for (const [id, s] of race.shells) {
      if (now - s.born > 8000) { race.shells.delete(id); continue; }
      if ((s.kind === 'red' || s.kind === 'blue') && s.targetId != null) {
        const t = race.karts.get(s.targetId);
        if (t) {
          const tp = t.id === myId ? t : remotePose(t, now);
          const dist = Math.hypot(tp.x - s.x, tp.y - s.y);
          const want = Math.atan2(tp.y - s.y, tp.x - s.x);
          if (dist < 110) {
            s.angle = want; // perto do alvo: mira travada, sem escapatória
          } else {
            let diff = want - s.angle;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const turn = s.kind === 'blue' ? 4.5 : 3.2;
            s.angle += Math.max(-turn * dt, Math.min(turn * dt, diff));
          }
        }
      }
      s.x += Math.cos(s.angle) * s.speed * dt;
      s.y += Math.sin(s.angle) * s.speed * dt;
      const nr = TRACK.nearest(s.x, s.y);
      const lim = TRACK.HALF_W + 20;
      if (nr.dist > lim && s.kind !== 'blue') { // azul voa por cima das paredes
        if (s.kind === 'red') { race.shells.delete(id); SFX.shellBreak(); continue; }
        // casco verde reflete na parede
        const nx2 = (s.x - nr.px) / nr.dist, ny2 = (s.y - nr.py) / nr.dist;
        const dot = Math.cos(s.angle) * nx2 + Math.sin(s.angle) * ny2;
        s.angle = Math.atan2(Math.sin(s.angle) - 2 * dot * ny2, Math.cos(s.angle) - 2 * dot * nx2);
        s.x = nr.px + nx2 * lim;
        s.y = nr.py + ny2 * lim;
        if (++s.bounces > 4) { race.shells.delete(id); SFX.shellBreak(); continue; }
        SFX.bump();
      }
      // acertou o MEU kart? (azul só acerta o alvo dele)
      const canHitMe = s.kind !== 'blue' || s.targetId === myId;
      if (canHitMe && !k.finished && now - s.born > (s.owner === myId ? 700 : 150)
          && Math.hypot(k.x - s.x, k.y - s.y) < 26) {
        race.shells.delete(id);
        send({ type: 'shellGone', id });
        if (now < race.starUntil || now < race.bulletUntil) { SFX.shellBreak(); continue; } // invencível quebra o casco
        if (now > race.immuneUntil) {
          // PAULADA: pula e fica parado um tempo
          race.stunUntil = now + (s.kind === 'blue' ? 2100 : 1300);
          race.hopUntil = now + 650;
          race.immuneUntil = now + 3200;
          k.speed = 0;
          if (s.kind === 'blue') { race.boomUntil = now + 600; SFX.explosion(); }
          else SFX.hop();
        }
      }
    }
  }

  function remotePose(k, now) {
    const snaps = k.snaps;
    if (snaps.length === 0) return k;
    const target = now - 120;
    let a = snaps[0], b = snaps[snaps.length - 1];
    for (let i = 0; i < snaps.length - 1; i++) {
      if (snaps[i].t <= target && snaps[i + 1].t >= target) { a = snaps[i]; b = snaps[i + 1]; break; }
    }
    const span = b.t - a.t || 1;
    const f = Math.max(0, Math.min(1, (target - a.t) / span));
    let da = b.a - a.a;
    if (da > Math.PI) da -= Math.PI * 2;
    if (da < -Math.PI) da += Math.PI * 2;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, angle: a.a + da * f };
  }

  // ---------- visão em perspectiva atrás do kart (Mode 7, estilo Super Mario Kart) ----------
  const CAM_BACK = 110; // distância da câmera atrás do kart
  const CAM_H = 62;     // altura da câmera (olhar do piloto)
  let view = null, viewCtx = null;
  const rearCache = {};

  function ensureView() {
    const vw = 720;
    const vh = Math.min(760, Math.max(240, Math.round(vw * canvas.height / Math.max(1, canvas.width))));
    if (!view || view.width !== vw || view.height !== vh) {
      view = document.createElement('canvas');
      view.width = vw; view.height = vh;
      viewCtx = view.getContext('2d');
    }
  }

  // sprite do kart visto de trás: piloto DE COSTAS, rodas grandes e aerofólio
  function makeRearSprite(ch, px = 256) {
    const c = document.createElement('canvas');
    c.width = px; c.height = px;
    const g = c.getContext('2d');
    g.translate(px / 2, 0);
    // piloto de costas (nuca e ombros)
    g.save();
    g.translate(0, px * 0.30);
    drawBack(g, ch.face, px * 0.5);
    g.restore();
    // aerofólio na cor do kart
    g.fillStyle = ch.kart;
    g.strokeStyle = 'rgba(0,0,0,.4)';
    g.lineWidth = px * 0.02;
    roundRect(g, -px * 0.32, px * 0.42, px * 0.64, px * 0.1, px * 0.04); g.fill();
    roundRect(g, -px * 0.32, px * 0.42, px * 0.64, px * 0.1, px * 0.04); g.stroke();
    g.fillStyle = '#2b2b2b';
    g.fillRect(-px * 0.14, px * 0.52, px * 0.05, px * 0.07);
    g.fillRect(px * 0.09, px * 0.52, px * 0.05, px * 0.07);
    // rodas traseiras grandes com sulcos de pneu
    g.fillStyle = '#141414';
    roundRect(g, -px * 0.5, px * 0.56, px * 0.24, px * 0.38, px * 0.07); g.fill();
    roundRect(g, px * 0.26, px * 0.56, px * 0.24, px * 0.38, px * 0.07); g.fill();
    g.fillStyle = '#333';
    for (const wy of [0.64, 0.72, 0.8, 0.88]) {
      g.fillRect(-px * 0.5, px * wy, px * 0.24, px * 0.018);
      g.fillRect(px * 0.26, px * wy, px * 0.24, px * 0.018);
    }
    g.fillStyle = '#9aa0a6'; // calotas
    g.beginPath(); g.arc(-px * 0.38, px * 0.75, px * 0.055, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(px * 0.38, px * 0.75, px * 0.055, 0, Math.PI * 2); g.fill();
    // bloco do motor com aletas
    g.fillStyle = '#5a5f66';
    roundRect(g, -px * 0.1, px * 0.87, px * 0.2, px * 0.07, px * 0.02); g.fill();
    g.fillStyle = '#3d4147';
    for (const mx of [-0.06, -0.01, 0.04]) g.fillRect(px * mx, px * 0.875, px * 0.02, px * 0.06);
    // corpo do kart
    g.fillStyle = ch.kart;
    roundRect(g, -px * 0.28, px * 0.58, px * 0.56, px * 0.34, px * 0.08); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = px * 0.025;
    roundRect(g, -px * 0.28, px * 0.58, px * 0.56, px * 0.34, px * 0.08); g.stroke();
    // sombreado inferior + para-choque
    g.fillStyle = 'rgba(0,0,0,.22)';
    roundRect(g, -px * 0.28, px * 0.78, px * 0.56, px * 0.14, px * 0.07); g.fill();
    g.fillStyle = 'rgba(255,255,255,.5)';
    g.fillRect(-px * 0.2, px * 0.84, px * 0.4, px * 0.045);
    // placa com número + emblema do piloto (diferencia cada kart)
    g.fillStyle = '#f4f4f4';
    roundRect(g, px * 0.02, px * 0.6, px * 0.15, px * 0.12, px * 0.02); g.fill();
    g.fillStyle = '#222';
    g.font = `900 ${Math.round(px * 0.09)}px system-ui`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(ch.id + 1), px * 0.095, px * 0.665);
    g.font = `${Math.round(px * 0.12)}px sans-serif`;
    g.fillText(ch.face.emoji || '', -px * 0.1, px * 0.67);
    // escapamentos
    g.fillStyle = '#4a4a4a';
    g.beginPath(); g.arc(-px * 0.09, px * 0.93, px * 0.045, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(px * 0.09, px * 0.93, px * 0.045, 0, Math.PI * 2); g.fill();
    return c;
  }
  function rearSprite(ch) { return rearCache[ch.id] || (rearCache[ch.id] = makeRearSprite(ch)); }

  // kart visto de FRENTE: dá pra ver a cara do piloto!
  const frontCache = {};
  function makeFrontSprite(ch, px = 256) {
    const c = document.createElement('canvas');
    c.width = px; c.height = px;
    const g = c.getContext('2d');
    g.translate(px / 2, 0);
    // rosto do piloto
    g.save();
    g.translate(0, px * 0.30);
    drawFace(g, ch.face, px * 0.48);
    g.restore();
    // volante + mãos
    g.strokeStyle = '#222'; g.lineWidth = px * 0.035; g.lineCap = 'round';
    g.beginPath(); g.arc(0, px * 0.56, px * 0.13, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    g.fillStyle = ch.face.skin;
    g.beginPath(); g.arc(-px * 0.12, px * 0.5, px * 0.04, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(px * 0.12, px * 0.5, px * 0.04, 0, Math.PI * 2); g.fill();
    // rodas dianteiras
    g.fillStyle = '#141414';
    roundRect(g, -px * 0.5, px * 0.58, px * 0.22, px * 0.36, px * 0.07); g.fill();
    roundRect(g, px * 0.28, px * 0.58, px * 0.22, px * 0.36, px * 0.07); g.fill();
    g.fillStyle = '#9aa0a6';
    g.beginPath(); g.arc(-px * 0.39, px * 0.76, px * 0.05, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(px * 0.39, px * 0.76, px * 0.05, 0, Math.PI * 2); g.fill();
    // bico do kart
    g.fillStyle = ch.kart;
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = px * 0.025;
    roundRect(g, -px * 0.26, px * 0.56, px * 0.52, px * 0.3, px * 0.1); g.fill();
    roundRect(g, -px * 0.26, px * 0.56, px * 0.52, px * 0.3, px * 0.1); g.stroke();
    // asa dianteira
    roundRect(g, -px * 0.42, px * 0.82, px * 0.84, px * 0.1, px * 0.04); g.fill();
    roundRect(g, -px * 0.42, px * 0.82, px * 0.84, px * 0.1, px * 0.04); g.stroke();
    // faróis
    g.fillStyle = '#ffe9a8';
    g.beginPath(); g.arc(-px * 0.15, px * 0.62, px * 0.035, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(px * 0.15, px * 0.62, px * 0.035, 0, Math.PI * 2); g.fill();
    // número no bico
    g.fillStyle = '#f4f4f4';
    g.beginPath(); g.arc(0, px * 0.7, px * 0.075, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#222';
    g.font = `900 ${Math.round(px * 0.1)}px system-ui`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(ch.id + 1), 0, px * 0.705);
    return c;
  }
  function frontSprite(ch) { return frontCache[ch.id] || (frontCache[ch.id] = makeFrontSprite(ch)); }

  // kart visto de LADO (bico pra direita); espelha pra ver o outro lado
  const sideCache = {};
  function makeSideSprite(ch, px = 256) {
    const c = document.createElement('canvas');
    c.width = px; c.height = px;
    const g = c.getContext('2d');
    g.translate(px / 2, 0);
    g.strokeStyle = 'rgba(0,0,0,.4)';
    // piloto de perfil
    const hx = -px * 0.06, hy = px * 0.36, hr = px * 0.13;
    g.fillStyle = ch.face.skin; // cabeça com nariz
    g.beginPath(); g.arc(hx, hy, hr, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(hx + hr * 0.95, hy + hr * 0.15, hr * 0.22, 0, Math.PI * 2); g.fill();
    g.fillStyle = ch.face.hair; // cabelo cobrindo topo e nuca
    g.beginPath();
    g.arc(hx, hy, hr * 1.06, Math.PI * 0.6, Math.PI * 1.92);
    g.quadraticCurveTo(hx + hr * 0.4, hy - hr * 1.15, hx - hr * 0.9, hy + hr * (ch.face.style === 'long' ? 1.6 : 0.5));
    g.closePath(); g.fill();
    if (ch.face.glasses && ch.face.glasses !== 'none') { // óculos de perfil
      g.strokeStyle = ch.face.glasses === 'roundblue' ? '#2f4f9e' : '#333';
      g.lineWidth = px * 0.02;
      g.beginPath(); g.arc(hx + hr * 0.55, hy - hr * 0.1, hr * 0.32, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(hx + hr * 0.25, hy - hr * 0.15); g.lineTo(hx - hr * 0.85, hy - hr * 0.2); g.stroke();
    }
    g.fillStyle = '#2b2b2b'; // olho
    g.beginPath(); g.arc(hx + hr * 0.55, hy - hr * 0.1, hr * 0.09, 0, Math.PI * 2); g.fill();
    g.fillStyle = ch.face.shirt; // tronco inclinado
    g.beginPath();
    g.moveTo(hx - px * 0.12, px * 0.62); g.lineTo(hx - px * 0.02, px * 0.46);
    g.lineTo(hx + px * 0.12, px * 0.5); g.lineTo(hx + px * 0.14, px * 0.62);
    g.closePath(); g.fill();
    // aerofólio traseiro (esquerda)
    g.fillStyle = ch.kart; g.lineWidth = px * 0.02;
    roundRect(g, -px * 0.48, px * 0.46, px * 0.16, px * 0.07, px * 0.03); g.fill();
    roundRect(g, -px * 0.48, px * 0.46, px * 0.16, px * 0.07, px * 0.03); g.stroke();
    g.fillStyle = '#2b2b2b';
    g.fillRect(-px * 0.43, px * 0.53, px * 0.04, px * 0.1);
    // corpo comprido com bico afilado pra direita
    g.fillStyle = ch.kart;
    g.beginPath();
    g.moveTo(-px * 0.46, px * 0.86);
    g.lineTo(-px * 0.44, px * 0.62); g.lineTo(px * 0.16, px * 0.6);
    g.quadraticCurveTo(px * 0.46, px * 0.62, px * 0.5, px * 0.8);
    g.lineTo(px * 0.48, px * 0.86);
    g.closePath(); g.fill();
    g.lineWidth = px * 0.025; g.stroke();
    // número na lateral + emblema
    g.fillStyle = '#f4f4f4';
    roundRect(g, -px * 0.1, px * 0.66, px * 0.15, px * 0.12, px * 0.02); g.fill();
    g.fillStyle = '#222';
    g.font = `900 ${Math.round(px * 0.09)}px system-ui`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(ch.id + 1), -px * 0.025, px * 0.725);
    g.font = `${Math.round(px * 0.1)}px sans-serif`;
    g.fillText(ch.face.emoji || '', px * 0.16, px * 0.72);
    // rodas de perfil
    for (const [wx, wr] of [[-px * 0.26, px * 0.15], [px * 0.28, px * 0.13]]) {
      g.fillStyle = '#141414';
      g.beginPath(); g.arc(wx, px * 0.82, wr, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#9aa0a6';
      g.beginPath(); g.arc(wx, px * 0.82, wr * 0.4, 0, Math.PI * 2); g.fill();
    }
    // escapamento atrás
    g.fillStyle = '#4a4a4a';
    g.fillRect(-px * 0.52, px * 0.72, px * 0.07, px * 0.05);
    return c;
  }
  function sideSprite(ch) { return sideCache[ch.id] || (sideCache[ch.id] = makeSideSprite(ch)); }

  // cenário: árvore genérica e placas de patrocinador
  let treeCanvas = null;
  function treeSprite() {
    if (treeCanvas) return treeCanvas;
    const c = document.createElement('canvas');
    c.width = 120; c.height = 150;
    const g = c.getContext('2d');
    // tronco
    g.fillStyle = '#8a5a2b';
    g.strokeStyle = '#5f3d1c'; g.lineWidth = 3;
    g.fillRect(52, 98, 16, 52);
    g.strokeRect(52, 98, 16, 52);
    // copa em camadas arredondadas (estilo MK64)
    g.fillStyle = '#2fae44';
    g.strokeStyle = '#1d7a2e'; g.lineWidth = 4;
    for (const [x, y, rx, ry] of [[60, 94, 46, 21], [60, 70, 39, 20], [60, 48, 30, 18], [60, 28, 20, 15]]) {
      g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.15)';
    g.beginPath(); g.ellipse(46, 40, 12, 8, -0.4, 0, Math.PI * 2); g.fill();
    treeCanvas = c;
    return c;
  }
  const signCache = {};
  function signSprite(sc) {
    if (signCache[sc.text]) return signCache[sc.text];
    const c = document.createElement('canvas');
    c.width = 240; c.height = 150;
    const g = c.getContext('2d');
    g.fillStyle = '#888';
    g.fillRect(30, 80, 10, 70);
    g.fillRect(200, 80, 10, 70);
    g.fillStyle = '#fff';
    g.fillRect(10, 10, 220, 78);
    g.lineWidth = 8;
    g.strokeStyle = `hsl(${sc.hue}, 70%, 45%)`;
    g.strokeRect(14, 14, 212, 70);
    g.fillStyle = `hsl(${sc.hue}, 70%, 30%)`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    let fs = 32;
    do { g.font = `900 ${fs}px system-ui`; fs -= 2; } while (g.measureText(sc.text).width > 195 && fs > 10);
    g.fillText(sc.text, 120, 50);
    signCache[sc.text] = c;
    return c;
  }
  const LIGHT_POS = TRACK.pointAt(0.012, 0); // semáforo suspenso sobre a pista
  const TUNNEL_IN = TRACK.pointAt(TRACK.TUNNEL.start, 0);
  const TUNNEL_OUT = TRACK.pointAt(TRACK.TUNNEL.end, 0);

  // sprites das construções e criaturas do cenário
  const propCache = {};
  function propSprite(kind, hue = 0) {
    const key = kind + ':' + hue;
    if (propCache[key]) return propCache[key];
    const c = document.createElement('canvas');
    let g;
    if (kind === 'house') {
      c.width = 200; c.height = 175;
      g = c.getContext('2d');
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4;
      g.fillStyle = `hsl(${hue}, 45%, 74%)`;
      g.fillRect(30, 78, 140, 97); g.strokeRect(30, 78, 140, 97);
      g.fillStyle = '#a5402e'; // telhado
      g.beginPath(); g.moveTo(14, 82); g.lineTo(100, 18); g.lineTo(186, 82); g.closePath();
      g.fill(); g.stroke();
      g.fillStyle = '#734f2f'; // porta
      g.fillRect(88, 122, 28, 53); g.strokeRect(88, 122, 28, 53);
      g.fillStyle = '#ffe9a8'; // janelas acesas
      g.fillRect(44, 96, 26, 24); g.strokeRect(44, 96, 26, 24);
      g.fillRect(130, 96, 26, 24); g.strokeRect(130, 96, 26, 24);
      g.fillStyle = '#8a8f98'; // chaminé
      g.fillRect(140, 30, 16, 30);
    } else if (kind === 'stall') {
      c.width = 160; c.height = 130;
      g = c.getContext('2d');
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3;
      g.fillStyle = '#8a5a2b'; // pés
      g.fillRect(18, 60, 10, 70); g.fillRect(132, 60, 10, 70);
      g.fillStyle = '#c98d4f'; // balcão
      g.fillRect(10, 88, 140, 30); g.strokeRect(10, 88, 140, 30);
      for (let i = 0; i < 6; i++) { // toldo listrado
        g.fillStyle = i % 2 ? '#fff' : `hsl(${hue}, 75%, 55%)`;
        g.beginPath();
        g.moveTo(6 + i * 25, 30); g.lineTo(31 + i * 25, 30); g.lineTo(31 + i * 25, 52);
        g.arc(18.5 + i * 25, 52, 12.5, 0, Math.PI); g.closePath(); g.fill();
      }
      g.strokeRect(6, 30, 150, 22);
      for (let i = 0; i < 5; i++) { // frutinhas no balcão
        g.fillStyle = ['#e33b3b', '#ffd23f', '#2fae44', '#ff9f1c', '#8e44ad'][i];
        g.beginPath(); g.arc(30 + i * 25, 84, 8, 0, Math.PI * 2); g.fill();
      }
    } else if (kind === 'dish') {
      c.width = 170; c.height = 170;
      g = c.getContext('2d');
      g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4;
      g.fillStyle = '#9aa0a6';
      g.fillRect(78, 90, 14, 80);
      g.fillStyle = '#c9ced4'; // antena parabólica
      g.beginPath(); g.ellipse(85, 60, 62, 42, -0.5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#5f646b';
      g.beginPath(); g.arc(105, 38, 8, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#5f646b';
      g.beginPath(); g.moveTo(85, 60); g.lineTo(105, 38); g.stroke();
      g.fillStyle = '#ff4b4b'; // luzinha
      g.beginPath(); g.arc(85, 152, 5, 0, Math.PI * 2); g.fill();
    } else if (kind === 'blob') {
      c.width = 130; c.height = 120;
      g = c.getContext('2d');
      g.fillStyle = '#3d2b52'; // criatura roxa indefinida
      g.beginPath(); g.ellipse(65, 85, 52, 33, 0, 0, Math.PI * 2); g.fill();
      for (const [tx, h] of [[30, 55], [58, 70], [90, 50], [110, 62]]) { // tentáculos
        g.beginPath();
        g.moveTo(tx, 90);
        g.quadraticCurveTo(tx - 12, 90 - h, tx + 6, 90 - h - 8);
        g.quadraticCurveTo(tx + 14, 90 - h + 12, tx + 10, 90);
        g.fill();
      }
      g.fillStyle = '#ffe14d'; // olhos
      g.beginPath(); g.arc(48, 78, 7, 0, Math.PI * 2); g.arc(80, 80, 7, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#111';
      g.beginPath(); g.arc(48, 78, 3, 0, Math.PI * 2); g.arc(80, 80, 3, 0, Math.PI * 2); g.fill();
    } else if (kind === 'grave') {
      c.width = 70; c.height = 80;
      g = c.getContext('2d');
      g.fillStyle = '#9aa0a6';
      g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 3;
      g.beginPath();
      g.moveTo(15, 80); g.lineTo(15, 30); g.arc(35, 30, 20, Math.PI, 0); g.lineTo(55, 80);
      g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = '#5f646b'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(35, 24); g.lineTo(35, 48); g.moveTo(25, 34); g.lineTo(45, 34); g.stroke();
      g.fillStyle = '#3f7d44';
      g.beginPath(); g.ellipse(35, 78, 30, 7, 0, 0, Math.PI * 2); g.fill();
    } else if (kind === 'deadtree') {
      c.width = 120; c.height = 150;
      g = c.getContext('2d');
      g.strokeStyle = '#4a3423'; g.lineCap = 'round';
      g.lineWidth = 12;
      g.beginPath(); g.moveTo(60, 150); g.lineTo(58, 60); g.stroke();
      g.lineWidth = 6;
      g.beginPath(); g.moveTo(58, 90); g.lineTo(24, 48); g.moveTo(58, 70); g.lineTo(92, 30); g.moveTo(58, 60); g.lineTo(50, 14); g.stroke();
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(24, 48); g.lineTo(10, 30); g.moveTo(92, 30); g.lineTo(108, 16); g.moveTo(92, 30); g.lineTo(86, 8); g.stroke();
    } else if (kind === 'arch') {
      c.width = 300; c.height = 190;
      g = c.getContext('2d');
      g.fillStyle = '#5a4636'; // muro de tijolos
      g.fillRect(0, 0, 300, 190);
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3;
      for (let y = 0; y < 190; y += 24) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(300, y); g.stroke();
        for (let x = (y / 24) % 2 ? 0 : 30; x < 300; x += 60) {
          g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 24); g.stroke();
        }
      }
      g.globalCompositeOperation = 'destination-out'; // abre o buraco do arco
      g.beginPath();
      g.moveTo(62, 190); g.lineTo(62, 92); g.arc(150, 92, 88, Math.PI, 0); g.lineTo(238, 190);
      g.closePath(); g.fill();
      g.globalCompositeOperation = 'source-over';
      g.strokeStyle = '#2e2118'; g.lineWidth = 8; // borda do arco
      g.beginPath();
      g.moveTo(62, 190); g.lineTo(62, 92); g.arc(150, 92, 88, Math.PI, 0); g.lineTo(238, 190);
      g.stroke();
    }
    propCache[key] = c;
    return c;
  }

  // sprite de casco (verde/vermelho) estilo Mario Kart
  const shellCache = {};
  function shellSprite(kind) {
    if (shellCache[kind]) return shellCache[kind];
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 3;
    g.fillStyle = '#f5f0e6'; // base branca
    g.beginPath(); g.ellipse(32, 44, 26, 14, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = kind === 'red' ? '#e33b3b' : kind === 'blue' ? '#3b6fe3' : '#2fae44'; // cúpula
    g.beginPath(); g.ellipse(32, 34, 24, 22, 0, Math.PI, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,.55)';
    g.beginPath(); g.ellipse(23, 24, 8, 5, -0.5, 0, Math.PI * 2); g.fill();
    shellCache[kind] = c;
    return c;
  }

  function drawBillboard(b, now) {
    const p = b.p;
    if (b.t === 'box') {
      const sz = Math.min(110, 34 * p.s);
      if (sz < 3) return;
      ctx.save();
      ctx.translate(p.x, p.y - sz / 2 - Math.abs(Math.sin(now / 350 + b.x)) * sz * 0.15);
      ctx.rotate(Math.sin(now / 300) * 0.2);
      ctx.fillStyle = 'rgba(90,60,220,.85)';
      ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, sz * 0.08);
      ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
      ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
      ctx.font = `${Math.round(sz * 0.6)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('❓', 0, 1);
      ctx.restore();
    } else if (b.t === 'banana') {
      const sz = Math.min(70, 24 * p.s);
      if (sz < 4) return;
      if (b.kind === 'fake') { // caixa de item falsa: quase igual, mas avermelhada
        ctx.save();
        ctx.translate(p.x, p.y - sz / 2);
        ctx.rotate(Math.sin(now / 300) * 0.2);
        ctx.fillStyle = 'rgba(200,60,90,.85)';
        ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1, sz * 0.08);
        ctx.fillRect(-sz / 2, -sz / 2, sz, sz);
        ctx.strokeRect(-sz / 2, -sz / 2, sz, sz);
        ctx.font = `${Math.round(sz * 0.6)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('❓', 0, 1);
        ctx.restore();
      } else {
        ctx.font = `${Math.round(sz)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText('🍌', p.x, p.y);
      }
    } else if (b.t === 'shell') {
      const sz = Math.min(90, 26 * p.s);
      if (sz < 4) return;
      ctx.drawImage(shellSprite(b.kind), p.x - sz / 2, p.y - sz * 0.9, sz, sz);
    } else if (b.t === 'tree') {
      const w = Math.min(420, 110 * p.s * b.sc.s);
      if (w < 5) return;
      const spr = treeSprite();
      const h = w * spr.height / spr.width;
      ctx.drawImage(spr, p.x - w / 2, p.y - h, w, h);
    } else if (['house', 'stall', 'dish', 'blob', 'grave', 'deadtree', 'arch'].includes(b.t)) {
      const base = { house: 260, stall: 170, dish: 180, blob: 120, grave: 55, deadtree: 130, arch: 330 }[b.t];
      const w = Math.min(b.t === 'arch' ? 2400 : 700, base * p.s);
      if (w < 6) return;
      const spr = propSprite(b.t, b.sc?.hue || 0);
      const h = w * spr.height / spr.width;
      ctx.drawImage(spr, p.x - w / 2, p.y - h, w, h);
    } else if (b.t === 'person') {
      const h = Math.min(220, 60 * p.s);
      if (h < 8) return;
      // pessoinha passeando de um lado pro outro
      const px2 = p.x + Math.sin(now / 900 + b.sc.seed * 7) * 30 * p.s;
      const step = Math.sin(now / 180 + b.sc.seed * 3) * h * 0.12;
      ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = Math.max(1.5, h * 0.07); ctx.lineCap = 'round';
      ctx.beginPath(); // pernas caminhando
      ctx.moveTo(px2, p.y - h * 0.42); ctx.lineTo(px2 - step, p.y);
      ctx.moveTo(px2, p.y - h * 0.42); ctx.lineTo(px2 + step, p.y);
      ctx.stroke();
      ctx.fillStyle = `hsl(${b.sc.hue}, 55%, 50%)`; // corpo
      roundRect(ctx, px2 - h * 0.14, p.y - h * 0.75, h * 0.28, h * 0.38, h * 0.08);
      ctx.fill();
      ctx.fillStyle = '#e8b88a'; // cabeça
      ctx.beginPath(); ctx.arc(px2, p.y - h * 0.86, h * 0.13, 0, Math.PI * 2); ctx.fill();
    } else if (b.t === 'animal') {
      const sz = Math.min(130, 36 * p.s);
      if (sz < 8) return;
      ctx.font = `${Math.round(sz)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText(b.sc.e, p.x + Math.sin(now / 1300 + b.x) * 14 * p.s, p.y);
    } else if (b.t === 'pylon') {
      const h = Math.min(320, 95 * p.s);
      if (h < 8) return;
      const pulse = 0.6 + 0.4 * Math.sin(now / 220 + b.x);
      ctx.fillStyle = '#20242c';
      ctx.fillRect(p.x - h * 0.05, p.y - h, h * 0.1, h);
      ctx.save();
      ctx.shadowColor = '#39e6ff'; ctx.shadowBlur = 18 * pulse;
      ctx.fillStyle = `rgba(57,230,255,${0.55 + 0.45 * pulse})`; // orbe flutuante
      ctx.beginPath(); ctx.arc(p.x, p.y - h * 1.12 + Math.sin(now / 400) * h * 0.06, h * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (b.t === 'monolith') {
      const h = Math.min(380, 120 * p.s);
      if (h < 10) return;
      ctx.fillStyle = '#0c0c12';
      ctx.strokeStyle = 'rgba(120,120,150,.4)'; ctx.lineWidth = Math.max(1, h * 0.02);
      ctx.beginPath();
      ctx.moveTo(p.x - h * 0.16, p.y); ctx.lineTo(p.x - h * 0.13, p.y - h);
      ctx.lineTo(p.x + h * 0.15, p.y - h * 0.96); ctx.lineTo(p.x + h * 0.18, p.y);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      const blink = Math.sin(now / 450 + b.x);
      if (blink > -0.4) { // olho vermelho que pisca
        ctx.fillStyle = `rgba(255,60,60,${0.4 + 0.6 * Math.abs(blink)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y - h * 0.62, h * 0.05, 0, Math.PI * 2); ctx.fill();
      }
    } else if (b.t === 'ghost') {
      const sz = Math.min(160, 48 * p.s);
      if (sz < 8) return;
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.3 * Math.sin(now / 300);
      ctx.font = `${Math.round(sz)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('👻', p.x, p.y - sz * 0.4 + Math.sin(now / 400) * sz * 0.15);
      ctx.restore();
    } else if (b.t === 'ufo') {
      const sz = Math.min(200, 60 * p.s);
      if (sz < 8) return;
      ctx.font = `${Math.round(sz)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('🛸', p.x + Math.sin(now / 800) * sz * 0.3, p.y - 170 * p.s);
    } else if (b.t === 'sign') {
      const w = Math.min(520, 150 * p.s);
      if (w < 6) return;
      const spr = signSprite(b.sc);
      const h = w * spr.height / spr.width;
      ctx.drawImage(spr, p.x - w / 2, p.y - h, w, h);
    } else if (b.t === 'light') {
      const u = Math.min(40, 30 * p.s);
      if (u < 4) return;
      const bx = p.x, by = p.y - 80 * p.s; // pendurado sobre a pista
      // drone segurando o semáforo
      ctx.font = `${Math.round(u * 1.5)}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      ctx.fillText('🛸', bx, by - u * 3.5);
      // caixa das luzes
      ctx.fillStyle = '#20242c';
      roundRect(ctx, bx - u * 0.62, by - u * 3.5, u * 1.24, u * 3.5, u * 0.2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = Math.max(1, u * 0.07);
      roundRect(ctx, bx - u * 0.62, by - u * 3.5, u * 1.24, u * 3.5, u * 0.2);
      ctx.stroke();
      // estado das luzes
      let lamps = ['#3a3f48', '#3a3f48', '#3a3f48'];
      const tl = race.startAt - now;
      if (tl > 0) {
        if (tl <= 3200) lamps[0] = '#ff3b3b';
        if (tl <= 2100) lamps[1] = '#ff3b3b';
        if (tl <= 1100) lamps[2] = '#ffd23f';
      } else if (now - race.startAt < 2200) {
        lamps = ['#3ddc55', '#3ddc55', '#3ddc55'];
      }
      lamps.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(bx, by - u * 2.95 + i * u * 1.15, u * 0.42, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      const isMe = b.t === 'me';
      let w = Math.min(isMe ? 340 : 300, (isMe ? 60 : 54) * p.s);
      const starred = isMe ? now < race.starUntil : now < (b.k.starUntil || 0);
      const shrunk = race.boltUntil && now < race.boltUntil && b.k.id !== race.boltFrom;
      if (shrunk) w *= 0.65; // encolhido pelo raio
      if (w < 6) return;
      const fx = isMe ? 0 : (b.k.fx || 0);
      const spinNow = isMe ? now < race.spinUntil : fx === 1;
      const hopNow = isMe ? now < race.hopUntil : fx === 2;
      const squashNow = isMe ? now < race.squashUntil : fx === 3;
      const bulletNow = isMe ? now < race.bulletUntil : fx === 4;
      const ghosted = isMe ? now < race.ghostUntil : now < (b.k.ghostUntil || 0);
      // pulo da paulada: kart sobe num arco
      let hopH = 0;
      if (hopNow) {
        const ph = isMe ? 1 - (race.hopUntil - now) / 650 : (now % 650) / 650;
        hopH = Math.sin(Math.PI * Math.max(0, Math.min(1, ph))) * w * 0.55;
      }
      // sombra no chão
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, w * 0.36, w * 0.09, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(p.x, p.y - hopH);
      if (ghosted) ctx.globalAlpha = isMe ? 0.5 : 0.15; // Boo: invisível pros outros
      if (squashNow) { ctx.scale(1.3, 0.32); }          // esmagado: panqueca
      else if (spinNow) {
        ctx.scale(Math.cos(now / 90), 1);               // rodopiando
      } else if (isMe) {
        ctx.rotate(race.steer * 0.09); // inclina suave na curva
      }
      if ((isMe && now < race.boostUntil) || bulletNow) { // chamas do turbo/bala
        ctx.fillStyle = `rgba(255,${150 + (Math.random() * 80 | 0)},30,.9)`;
        const fh = w * (0.2 + Math.random() * 0.12);
        ctx.beginPath();
        ctx.moveTo(-w * 0.16, 0); ctx.lineTo(-w * 0.1, fh); ctx.lineTo(-w * 0.04, 0);
        ctx.moveTo(w * 0.16, 0); ctx.lineTo(w * 0.1, fh); ctx.lineTo(w * 0.04, 0);
        ctx.fill();
      }
      // sprite conforme o ângulo: de costas, de frente (dá pra ver a cara!) ou de lado
      let spr = rearSprite(b.k.char), flipX = false;
      if (!isMe) {
        let rel = (b.a || 0) - race.myKart.angle;
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        const abs = Math.abs(rel);
        if (abs > Math.PI * 0.72) spr = frontSprite(b.k.char);
        else if (abs > Math.PI * 0.28) {
          spr = sideSprite(b.k.char);
          flipX = Math.sin(rel) < 0; // bico aponta pro lado que ele tá indo
        }
      }
      if (starred || bulletNow) ctx.filter = `hue-rotate(${Math.round(now / 2) % 360}deg) saturate(2) brightness(1.25)`;
      if (flipX) ctx.scale(-1, 1);
      ctx.drawImage(spr, -w / 2, -w * 0.96, w, w);
      if (flipX) ctx.scale(-1, 1);
      ctx.filter = 'none';
      if (bulletNow) { // foguetinho da Bala em cima
        ctx.font = `${Math.round(w * 0.3)}px sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillText('🚀', 0, -w * 0.98);
      }
      ctx.restore();
      if (!isMe) {
        const fs = Math.max(11, Math.min(18, w * 0.16));
        ctx.font = `bold ${fs}px system-ui`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        ctx.fillText(b.k.name, p.x + 1, p.y - w * 0.98 + 1);
        ctx.fillStyle = '#fff';
        ctx.fillText(b.k.name, p.x, p.y - w * 0.98);
      }
    }
  }

  function draw(t) {
    const now = performance.now();
    const k = race.myKart;
    const W = canvas.width, H = canvas.height;
    ensureView();
    const g = viewCtx, vw = view.width, vh = view.height;

    const fwx = Math.cos(k.angle), fwy = Math.sin(k.angle);
    const rx = -fwy, ry = fwx;
    const camX = k.x - fwx * CAM_BACK, camY = k.y - fwy * CAM_BACK;
    const yh = Math.round(vh * 0.4); // linha do horizonte
    const f = vh * 1.05;             // distância focal

    // céu
    g.setTransform(1, 0, 0, 1, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, yh);
    sky.addColorStop(0, '#4fa8f5');
    sky.addColorStop(1, '#dff3ff');
    g.fillStyle = sky;
    g.fillRect(0, 0, vw, yh + 1);
    // sol
    g.fillStyle = '#ffe680';
    g.beginPath(); g.arc(vw * 0.8, yh * 0.32, vh * 0.05, 0, Math.PI * 2); g.fill();
    // morros e nuvens com parallax (giram junto com a câmera)
    const pan = (mult) => {
      let p = (-k.angle / (Math.PI * 2)) * vw * mult % vw;
      return p < 0 ? p + vw : p;
    };
    g.fillStyle = '#2f6a44';
    const hillX = pan(2);
    for (let i = -1; i <= 1; i++) {
      g.beginPath();
      g.ellipse(hillX + i * vw * 0.7, yh + 3, vw * 0.34, vh * 0.06, 0, Math.PI, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = 'rgba(255,255,255,.85)';
    const cloudX = pan(3.5);
    for (let i = 0; i < 3; i++) {
      const cx2 = (cloudX + i * vw * 0.45) % (vw + 80) - 40;
      const cy2 = yh * (0.25 + 0.18 * ((i * 37) % 3));
      g.beginPath();
      g.ellipse(cx2, cy2, 26, 9, 0, 0, Math.PI * 2);
      g.ellipse(cx2 + 14, cy2 - 5, 16, 7, 0, 0, Math.PI * 2);
      g.fill();
    }

    // chão base (grama além do mapa)
    g.fillStyle = '#46a94b';
    g.fillRect(0, yh + 1, vw, vh - yh);

    // pista em perspectiva: uma linha do mundo por linha da tela (Mode 7)
    for (let y = yh + 3; y < vh; y++) {
      const d = CAM_H * f / (y - yh); // distância desta linha no mundo
      const ds = d / (y - yh);        // unidades de mundo por linha de tela
      const cx2 = camX + fwx * d, cy2 = camY + fwy * d;
      const s = d / f;                // unidades de mundo por pixel horizontal
      g.save();
      g.beginPath(); g.rect(0, y, vw, 1); g.clip();
      g.setTransform(
        rx / s, -fwx / ds,
        ry / s, -fwy / ds,
        vw / 2 - (cx2 * rx + cy2 * ry) / s,
        y + (cx2 * fwx + cy2 * fwy) / ds
      );
      g.drawImage(trackImg, 0, 0);
      g.restore();
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    // neblina no horizonte
    const fog = g.createLinearGradient(0, yh, 0, yh + vh * 0.11);
    fog.addColorStop(0, 'rgba(223,243,255,.95)');
    fog.addColorStop(1, 'rgba(223,243,255,0)');
    g.fillStyle = fog;
    g.fillRect(0, yh, vw, vh * 0.11);

    // manda a visão pra tela com suavização (visual desenho animado, sem pixelação)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(view, 0, 0, W, H);

    // projeção pro canvas principal (sprites nítidos)
    const su = W / vw;
    const fM = f * su, yhM = yh * (H / vh);
    const project = (wx, wy) => {
      const relx = wx - camX, rely = wy - camY;
      const depth = relx * fwx + rely * fwy;
      if (depth < 26) return null;
      return {
        x: W / 2 + (relx * rx + rely * ry) * fM / depth,
        y: yhM + CAM_H * fM / depth,
        s: fM / depth,
        depth,
      };
    };

    // sprites ordenados do fundo pra frente
    const bills = [];
    for (const sc of TRACK.SCENERY) bills.push({ t: sc.type, x: sc.x, y: sc.y, sc });
    bills.push({ t: 'light', x: LIGHT_POS.x, y: LIGHT_POS.y });
    for (const box of race.itemBoxes) if (now >= box.activeAt) bills.push({ t: 'box', x: box.x, y: box.y });
    for (const b of race.bananas.values()) bills.push({ t: 'banana', x: b.x, y: b.y, kind: b.kind });
    for (const s of race.shells.values()) bills.push({ t: 'shell', x: s.x, y: s.y, kind: s.kind });
    bills.push({ t: 'arch', x: TUNNEL_IN.x, y: TUNNEL_IN.y });
    bills.push({ t: 'arch', x: TUNNEL_OUT.x, y: TUNNEL_OUT.y });
    // cascos na mão ficam orbitando o kart (até 3), estilo Mario Kart
    if (race.item && ['green', 'green3', 'red', 'blue'].includes(race.item)) {
      const kind = race.item.replace(/3$/, '');
      const n = Math.max(1, race.itemCharges);
      for (let i = 0; i < n; i++) {
        const oa = now / 220 + (i * Math.PI * 2) / n;
        bills.push({ t: 'shell', kind, x: k.x + Math.cos(oa) * 42, y: k.y + Math.sin(oa) * 42 });
      }
    }
    for (const o of race.karts.values()) {
      if (o.id === myId) continue;
      const pose = remotePose(o, now);
      bills.push({ t: 'kart', x: pose.x, y: pose.y, a: pose.angle ?? o.angle, k: o });
    }
    bills.push({ t: 'me', x: k.x, y: k.y, a: k.angle, k });
    const seen = bills
      .map(b => ({ ...b, p: project(b.x, b.y) }))
      .filter(b => b.p && b.p.depth < 2200)
      .sort((a, b2) => b2.p.depth - a.p.depth);
    for (const b of seen) drawBillboard(b, now);

    drawHud(now);
  }

  const HUD_RAINBOW = ['#ffd23f', '#3ddc55', '#ff6b6b', '#5ab1ff', '#ff9f1c'];
  const hudPortraitCache = {};
  function hudPortrait(ch) { return hudPortraitCache[ch.id] || (hudPortraitCache[ch.id] = makePortrait(ch, 44)); }
  const ALL_ITEMS = ['banana', 'turbo', 'green', 'red', 'blue', 'star', 'bolt', 'ink', 'fake', 'bullet', 'ghost', 'golden'];
  const ITEM_EMOJI = { banana: '🍌', banana3: '🍌', turbo: '🍄', turbo3: '🍄', golden: '🌟', star: '⭐', bolt: '⚡', ink: '🦑', fake: '❓', bullet: '🚀', ghost: '👻' };
  function drawItemIcon(item, x, y, sz) {
    const base = item.replace(/3$/, '');
    if (base === 'green' || base === 'red' || base === 'blue') {
      ctx.drawImage(shellSprite(base), x - sz / 2, y - sz / 2, sz, sz);
    } else {
      ctx.font = `${sz}px sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(ITEM_EMOJI[item] || '❓', x, y + 2);
    }
  }
  // texto "cartunesco" com contorno e letras coloridas, estilo HUD do N64
  function funText(g, text, x, y, size, align = 'left', colors = ['#ffd23f']) {
    g.save();
    g.font = `italic 900 ${size}px system-ui`;
    g.textBaseline = 'top';
    g.textAlign = 'left';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(3, size * 0.16);
    g.strokeStyle = 'rgba(15,15,25,.9)';
    const total = g.measureText(text).width;
    let cx = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      g.strokeText(ch, cx, y);
      g.fillStyle = colors[i % colors.length];
      g.fillText(ch, cx, y);
      cx += g.measureText(ch).width;
    }
    g.restore();
  }
  function fmtTime(ms) {
    const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, c = Math.floor(ms / 10) % 100;
    return `${m}'${String(s).padStart(2, '0')}"${String(c).padStart(2, '0')}`;
  }

  function drawHud(now) {
    const k = race.myKart;
    const W = canvas.width, H = canvas.height;

    // faixa quadriculada no topo
    const sq = 14;
    for (let x = 0; x < W; x += sq) {
      const odd = Math.floor(x / sq) % 2;
      ctx.fillStyle = odd ? '#111' : '#fff';
      ctx.fillRect(x, 0, sq, sq);
      ctx.fillStyle = odd ? '#fff' : '#111';
      ctx.fillRect(x, sq, sq, sq);
    }
    ctx.fillStyle = '#d43a3a';
    ctx.fillRect(0, sq * 2, W, 4);

    // VOLTA (esquerda) e TEMPO (direita)
    funText(ctx, `VOLTA ${Math.min(k.lap, totalLaps)}/${totalLaps}`, 22, 44, 30, 'left', ['#e9b3ff', '#c77dff']);
    const elapsed = race.raceStartClock ? (k.finished && race.finishedAt ? race.finishedAt : now) - race.raceStartClock : 0;
    funText(ctx, `TEMPO ${fmtTime(Math.max(0, elapsed))}`, W - 22, 44, 30, 'right', HUD_RAINBOW);

    // posição gigante no canto inferior esquerdo
    const placeCol = ['#ffd700', '#c0c0c0', '#cd7f32'][race.myPlace - 1] || '#fff';
    funText(ctx, `${race.myPlace}º`, 26, H - 110, 84, 'left', [placeCol]);

    // classificação ao vivo com retratos (estilo N64)
    if (race.ranking) {
      race.ranking.forEach((kk, i) => {
        const y = 96 + i * 56;
        ctx.fillStyle = kk.id === myId ? 'rgba(255,225,77,.9)' : 'rgba(0,0,0,.45)';
        roundRect(ctx, 16, y, 48, 48, 10); ctx.fill();
        ctx.save();
        roundRect(ctx, 18, y + 2, 44, 44, 9); ctx.clip();
        ctx.fillStyle = kk.char.kart;
        ctx.fillRect(18, y + 2, 44, 44);
        ctx.drawImage(hudPortrait(kk.char), 18, y + 2, 44, 44);
        ctx.restore();
        funText(ctx, String(i + 1), 70, y + 10, 30, 'left', [kk.id === myId ? '#ffd23f' : '#fff']);
      });
    }

    // item (direita, abaixo do tempo)
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    roundRect(ctx, W - 92, 88, 72, 72, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2;
    roundRect(ctx, W - 92, 88, 72, 72, 12); ctx.stroke();
    if (race.item) {
      const rolling = now < (race.itemRollUntil || 0);
      const shown = rolling ? ALL_ITEMS[Math.floor(now / 90) % ALL_ITEMS.length] : race.item;
      drawItemIcon(shown, W - 56, 125, 40);
      if (!rolling && race.itemCharges > 1) { // badge de cargas (casco triplo etc.)
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath(); ctx.arc(W - 30, 148, 12, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#222';
        ctx.font = '900 14px system-ui';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('×' + race.itemCharges, W - 30, 149);
      }
    } else {
      ctx.font = '13px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ccc'; ctx.fillText('item', W - 56, 125);
    }

    // minimapa
    const mw = 170, mh = mw * TRACK.WORLD.h / TRACK.WORLD.w;
    const mx = W - mw - 16, my = H - mh - 16, sc = mw / TRACK.WORLD.w;
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    roundRect(ctx, mx - 6, my - 6, mw + 12, mh + 12, 10); ctx.fill();
    ctx.save();
    ctx.translate(mx, my); ctx.scale(sc, sc);
    ctx.strokeStyle = 'rgba(255,255,255,.7)';
    ctx.lineWidth = 26 / sc * sc * 26; // traço proporcional
    ctx.lineWidth = 60;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(TRACK.pts[0][0], TRACK.pts[0][1]);
    for (const p of TRACK.pts) ctx.lineTo(p[0], p[1]);
    ctx.closePath(); ctx.stroke();
    for (const other of race.karts.values()) {
      ctx.fillStyle = other.id === myId ? '#ffe14d' : other.char.kart;
      ctx.beginPath(); ctx.arc(other.x, other.y, other.id === myId ? 34 : 26, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // semáforo de largada
    if (now < race.startAt) {
      const s = Math.ceil((race.startAt - now) / 1000);
      ctx.font = 'bold 110px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = ['#3ddc55', '#ffd23f', '#ff8f3f', '#ff4b4b'][Math.min(3, s)];
      ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 8;
      ctx.strokeText(String(s), W / 2, H / 2 - 40);
      ctx.fillText(String(s), W / 2, H / 2 - 40);
    } else if (now - race.startAt < 900) {
      ctx.font = 'bold 90px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#3ddc55';
      ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 8;
      ctx.strokeText('VAI!', W / 2, H / 2 - 40);
      ctx.fillText('VAI!', W / 2, H / 2 - 40);
    }

    // dentro do túnel: escuridão + farol + olhinhos no escuro
    if (k.progress > TRACK.TUNNEL.start + 0.004 && k.progress < TRACK.TUNNEL.end - 0.004) {
      ctx.fillStyle = 'rgba(5,5,16,.62)';
      ctx.fillRect(0, 0, W, H);
      const lg = ctx.createRadialGradient(W / 2, H * 0.72, 40, W / 2, H * 0.72, H * 0.6);
      lg.addColorStop(0, 'rgba(255,240,190,.32)');
      lg.addColorStop(1, 'rgba(255,240,190,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, W, H);
      if (Math.sin(now / 650) > 0.1) { // olhinhos vermelhos piscando
        ctx.fillStyle = '#ff4b4b';
        ctx.beginPath();
        ctx.arc(W * 0.17, H * 0.34, 4, 0, Math.PI * 2);
        ctx.arc(W * 0.19, H * 0.34, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // explosão do casco azul 💥
    if (race.boomUntil && now < race.boomUntil) {
      const f = (race.boomUntil - now) / 600;
      ctx.fillStyle = `rgba(255,140,30,${f * 0.55})`;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = `rgba(255,220,80,${f})`;
      ctx.lineWidth = 14 * f;
      ctx.beginPath();
      ctx.arc(W / 2, H * 0.72, (1 - f) * H * 0.5 + 30, 0, Math.PI * 2);
      ctx.stroke();
    }

    // tinta de lula na tela 🦑
    if (race.inkUntil && now < race.inkUntil) {
      const alpha = Math.min(1, (race.inkUntil - now) / 1500) * 0.85;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#14141f';
      for (const sp of race.inkSpots) {
        ctx.beginPath();
        ctx.ellipse(sp.x * W, sp.y * H, sp.r * W, sp.r * W * 0.8, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // flash branco do raio ⚡
    if (race.flashUntil && now < race.flashUntil) {
      ctx.fillStyle = `rgba(255,255,255,${((race.flashUntil - now) / 350) * 0.85})`;
      ctx.fillRect(0, 0, W, H);
    }

    // terminou
    if (k.finished) {
      const place = race.finishOrder.findIndex(f => f.id === myId) + 1 || race.myPlace;
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      roundRect(ctx, W / 2 - 240, H / 2 - 70, 480, 110, 16); ctx.fill();
      ctx.font = 'bold 40px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = ['#ffd700', '#c0c0c0', '#cd7f32'][place - 1] || '#fff';
      ctx.fillText(`🏁 Você chegou em ${place}º!`, W / 2, H / 2 - 30);
      ctx.font = '18px system-ui'; ctx.fillStyle = '#ddd';
      ctx.fillText('Esperando o resto da galera…', W / 2, H / 2 + 15);
    }
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  // ---------- resultados ----------
  function showResults(order) {
    if (race?.tick) clearInterval(race.tick);
    race = null;
    SFX.engineStop();
    phase = 'results';
    if (!iAmRacing) return; // quem tava no lobby continua lá
    const myIdx = order.findIndex(r => r.id === myId);
    SFX.podium(myIdx === order.length - 1 && order.length > 1);
    const podium = $('#podium');
    podium.innerHTML = '';
    order.forEach((r, i) => {
      const ch = CHARACTERS[r.charId] || CHARACTERS[0];
      const row = document.createElement('div');
      row.className = 'podium-row place-' + (i + 1);
      const time = r.time != null ? `${(r.time / 1000).toFixed(1)}s` : 'não completou';
      row.innerHTML = `<span class="medal">${['🥇', '🥈', '🥉'][i] || `${i + 1}º`}</span><div class="mini"></div><b>${escapeHtml(r.name)}</b><span class="char-name">${ch.name}</span><span class="time">${time}</span>`;
      row.querySelector('.mini').appendChild(makePortrait(ch, 54));
      podium.appendChild(row);
    });
    show('results');
  }

  // estado pra depuração/testes
  window.__give = (it, n) => { if (race) { race.item = it; race.itemCharges = n || (it.endsWith('3') ? 3 : 1); race.itemRollUntil = 0; } };
  window.__ik = () => ({
    phase,
    myId,
    item: race?.item,
    shells: race ? [...race.shells.values()].map(s => ({ kind: s.kind, x: Math.round(s.x), y: Math.round(s.y), bounces: s.bounces })) : null,
    star: race ? performance.now() < race.starUntil : false,
    ink: race ? performance.now() < (race.inkUntil || 0) : false,
    stunned: race ? performance.now() < race.stunUntil : false,
    squashed: race ? performance.now() < race.squashUntil : false,
    small: race ? performance.now() < race.smallUntil : false,
    hopping: race ? performance.now() < race.hopUntil : false,
    myPlace: race?.myPlace,
    lap: race?.myKart?.lap,
    progress: race?.myKart?.progress,
    finished: race?.myKart?.finished,
    finishOrder: race?.finishOrder?.map(f => f.name),
    karts: race ? [...race.karts.values()].map(kk => ({ n: kk.name, lap: kk.lap, p: +(kk.progress || 0).toFixed(3), x: Math.round(kk.x), y: Math.round(kk.y) })) : null,
  });

  function backToLobby() {
    phase = 'lobby';
    iAmReady = false;
    if (race?.tick) clearInterval(race.tick);
    race = null;
    SFX.engineStop();
    show('lobby');
    renderLobby();
  }
})();
