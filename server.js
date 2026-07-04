// Inventos Kart — servidor de salas multiplayer (Express + WebSocket)
const express = require('express');
const http = require('http');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3010;
const MIN_READY = 3;          // mínimo de jogadores prontos pra largada
const COUNTDOWN_S = 5;        // contagem no lobby
const TOTAL_LAPS = 3;
const RESULTS_MS = 12000;     // tempo na tela de pódio
const FIRST_FINISH_GRACE_MS = 45000; // depois do 1º terminar, quanto esperar
const RACE_HARD_LIMIT_MS = 5 * 60 * 1000;

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

let nextId = 1;
const players = new Map(); // id -> { id, ws, name, charId, ready, racing, finished, finishTime }
let phase = 'lobby';       // lobby | countdown | race | results
let countdownTimer = null;
let countdownLeft = 0;
let raceTimers = [];
let finishOrder = [];
let raceStartAt = 0;

function send(p, msg) {
  if (p.ws.readyState === 1) p.ws.send(JSON.stringify(msg));
}
function broadcast(msg, exceptId = null) {
  const raw = JSON.stringify(msg);
  for (const p of players.values()) {
    if (p.id !== exceptId && p.ws.readyState === 1) p.ws.send(raw);
  }
}
function lobbySnapshot() {
  return {
    type: 'lobby',
    phase,
    minReady: MIN_READY,
    players: [...players.values()].filter(p => p.joined).map(p => ({
      id: p.id, name: p.name, charId: p.charId, ready: p.ready, racing: p.racing,
    })),
  };
}
function broadcastLobby() { broadcast(lobbySnapshot()); }

function readyCount() {
  return [...players.values()].filter(p => p.ready).length;
}

function maybeStartCountdown() {
  if (phase !== 'lobby') return;
  if (readyCount() >= MIN_READY) {
    phase = 'countdown';
    countdownLeft = COUNTDOWN_S;
    broadcast({ type: 'countdown', seconds: countdownLeft });
    countdownTimer = setInterval(() => {
      // se caiu abaixo do mínimo, cancela
      if (readyCount() < MIN_READY) {
        cancelCountdown();
        return;
      }
      countdownLeft--;
      if (countdownLeft <= 0) {
        clearInterval(countdownTimer);
        countdownTimer = null;
        startRace();
      } else {
        broadcast({ type: 'countdown', seconds: countdownLeft });
      }
    }, 1000);
  }
}

function cancelCountdown() {
  if (countdownTimer) { clearInterval(countdownTimer); countdownTimer = null; }
  if (phase === 'countdown') {
    phase = 'lobby';
    broadcast({ type: 'countdownCancel' });
    broadcastLobby();
  }
}

function startRace() {
  phase = 'race';
  finishOrder = [];
  raceStartAt = Date.now();
  const racers = [...players.values()].filter(p => p.ready);
  racers.forEach((p, i) => { p.racing = true; p.finished = false; p.slot = i; });
  broadcast({
    type: 'start',
    laps: TOTAL_LAPS,
    racers: racers.map(p => ({ id: p.id, name: p.name, charId: p.charId, slot: p.slot })),
  });
  broadcastLobby();
  raceTimers.push(setTimeout(endRace, RACE_HARD_LIMIT_MS));
}

function racersLeft() {
  return [...players.values()].filter(p => p.racing);
}

function checkRaceDone() {
  const racers = racersLeft();
  if (racers.length === 0 || racers.every(p => p.finished)) endRace();
}

function endRace() {
  if (phase !== 'race') return;
  phase = 'results';
  raceTimers.forEach(clearTimeout);
  raceTimers = [];
  // quem não terminou entra no fim da ordem (DNF)
  const dnf = racersLeft().filter(p => !p.finished).map(p => ({ id: p.id, name: p.name, charId: p.charId, time: null }));
  broadcast({ type: 'results', order: [...finishOrder, ...dnf] });
  setTimeout(() => {
    phase = 'lobby';
    for (const p of players.values()) { p.ready = false; p.racing = false; p.finished = false; }
    broadcastLobby();
  }, RESULTS_MS);
}

wss.on('connection', (ws) => {
  const id = nextId++;
  const player = { id, ws, name: 'Belesma', charId: 0, ready: false, racing: false, finished: false, joined: false };
  players.set(id, player);
  send(player, { type: 'welcome', id, phase, laps: TOTAL_LAPS });
  broadcastLobby();

  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    switch (msg.type) {
      case 'join':
        player.joined = true;
        player.name = String(msg.name || 'Belesma').slice(0, 16);
        player.charId = Number(msg.charId) || 0;
        broadcastLobby();
        break;
      case 'char':
        player.charId = Number(msg.charId) || 0;
        broadcastLobby();
        break;
      case 'ready':
        if (phase === 'lobby' || phase === 'countdown') {
          player.ready = !!msg.ready;
          broadcastLobby();
          if (player.ready) maybeStartCountdown();
          else if (phase === 'countdown' && readyCount() < MIN_READY) cancelCountdown();
        }
        break;
      case 's': // estado do kart durante a corrida — retransmite pros outros
        if (player.racing && phase === 'race') {
          broadcast({ type: 's', id, d: msg.d }, id);
        }
        break;
      case 'banana': // banana ou caixa de item falsa
        if (player.racing && phase === 'race') {
          broadcast({ type: 'banana', id: msg.id, owner: id, x: msg.x, y: msg.y, kind: msg.kind === 'fake' ? 'fake' : 'banana' });
        }
        break;
      case 'bananaHit':
        broadcast({ type: 'bananaGone', id: msg.id });
        break;
      case 'shell': // casco verde/vermelho lançado
        if (player.racing && phase === 'race') {
          broadcast({
            type: 'shell', id: msg.id, kind: ['red', 'blue'].includes(msg.kind) ? msg.kind : 'green',
            x: msg.x, y: msg.y, angle: msg.angle, owner: id, targetId: msg.targetId ?? null,
          });
        }
        break;
      case 'shellGone':
        broadcast({ type: 'shellGone', id: msg.id });
        break;
      case 'fx': // efeito visual de um jogador (ex.: estrela)
        if (player.racing && phase === 'race') {
          broadcast({ type: 'fx', kind: msg.kind, id, ms: Number(msg.ms) || 0 });
        }
        break;
      case 'bolt': // raio: atinge todo mundo menos quem soltou
        if (player.racing && phase === 'race') broadcast({ type: 'bolt', from: id });
        break;
      case 'ink': // tinta de lula na tela dos outros
        if (player.racing && phase === 'race') broadcast({ type: 'ink', from: id });
        break;
      case 'spin': // estrela/casco orbitando atropelou alguém → vítima gira
        if (player.racing && phase === 'race') broadcast({ type: 'spin', victim: msg.victim });
        break;
      case 'squash': // grandão passou por cima de encolhido → achatado
        if (player.racing && phase === 'race') broadcast({ type: 'squash', victim: msg.victim });
        break;
      case 'finished':
        if (player.racing && phase === 'race' && !player.finished) {
          player.finished = true;
          player.finishTime = Date.now() - raceStartAt;
          finishOrder.push({ id: player.id, name: player.name, charId: player.charId, time: player.finishTime });
          broadcast({ type: 'finishUpdate', order: finishOrder });
          if (finishOrder.length === 1) {
            raceTimers.push(setTimeout(endRace, FIRST_FINISH_GRACE_MS));
          }
          checkRaceDone();
        }
        break;
    }
  });

  ws.on('close', () => {
    const wasRacing = player.racing;
    players.delete(id);
    broadcast({ type: 'playerLeft', id });
    if (phase === 'countdown' && readyCount() < MIN_READY) cancelCountdown();
    if (wasRacing && phase === 'race') checkRaceDone();
    broadcastLobby();
  });
});

server.listen(PORT, () => {
  console.log(`🏁 Inventos Kart rodando em http://localhost:${PORT}`);
});
