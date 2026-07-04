// Elenco do Inventos Kart — lendas da tecnologia (versão paródia)
// Cada personagem tem stats (0..1) e um retrato vetorial desenhado no canvas.

const CHARACTERS = [
  {
    id: 0, name: 'Inventor Miguel', tag: 'O Belesma Veloz',
    kart: '#2bb673', accent: '#2bb673',
    stats: { speed: 0.86, accel: 0.82, handling: 0.86 },
    face: { skin: '#e8b88a', hair: '#5d3f26', style: 'long', beard: 'full', beardColor: '#4e3620', glasses: 'roundblue', shirt: '#1a1a1a', collar: 'shirt', emoji: '⌚', emojiColor: '#2bb673' },
  },
  {
    id: 1, name: 'Steve Trampos', tag: 'One more lap…',
    kart: '#b8bcc4', accent: '#b8bcc4',
    stats: { speed: 0.80, accel: 0.76, handling: 0.90 },
    face: { skin: '#e6b490', hair: '#8a8a8a', style: 'baldside', beard: 'stubble', beardColor: '#9a9a9a', glasses: 'round', shirt: '#111', collar: 'turtle', emoji: '🍏' },
  },
  {
    id: 2, name: 'Bill Portões', tag: 'Abre janelas, fecha curvas',
    kart: '#2f7fd4', accent: '#2f7fd4',
    stats: { speed: 0.75, accel: 0.86, handling: 0.85 },
    face: { skin: '#eec39a', hair: '#b0713a', style: 'sidepart', beard: 'none', glasses: 'square', shirt: '#35548f', collar: 'sweater', emoji: '🪟' },
  },
  {
    id: 3, name: 'Elom Foguete', tag: 'Modo ludicrous ativado',
    kart: '#d43a3a', accent: '#d43a3a',
    stats: { speed: 0.96, accel: 0.80, handling: 0.62 },
    face: { skin: '#e9bd97', hair: '#4a3520', style: 'short', beard: 'none', glasses: 'none', shirt: '#222', collar: 'jacket', emoji: '🚀' },
  },
  {
    id: 4, name: 'Marcos Zuca', tag: 'Move fast, drift things',
    kart: '#3b5998', accent: '#3b5998',
    stats: { speed: 0.80, accel: 0.90, handling: 0.74 },
    face: { skin: '#f0c8a0', hair: '#7a4b23', style: 'fringe', beard: 'none', glasses: 'none', shirt: '#6d7b8a', collar: 'tee', emoji: '👍' },
  },
  {
    id: 5, name: 'Ada Lovelácia', tag: 'A primeira a programar a vitória',
    kart: '#8e44ad', accent: '#8e44ad',
    stats: { speed: 0.80, accel: 0.86, handling: 0.86 },
    face: { skin: '#f2cfae', hair: '#2b2118', style: 'updo', beard: 'none', glasses: 'none', shirt: '#5b2a86', collar: 'dress', emoji: '🧮' },
  },
  {
    id: 6, name: 'Alan Turbina', tag: 'Decifra curvas indecifráveis',
    kart: '#3aa6a0', accent: '#3aa6a0',
    stats: { speed: 0.72, accel: 0.95, handling: 0.90 },
    face: { skin: '#ecc09a', hair: '#3a2c1c', style: 'sidepart', beard: 'none', glasses: 'none', shirt: '#4b4238', collar: 'tie', emoji: '🧠' },
  },
  {
    id: 7, name: 'Linus Pinguim', tag: 'Kernel de curva aberta',
    kart: '#f2b705', accent: '#f2b705',
    stats: { speed: 0.85, accel: 0.72, handling: 0.90 },
    face: { skin: '#eec39d', hair: '#c9a86a', style: 'short', beard: 'stubble', beardColor: '#b59a63', glasses: 'round', shirt: '#1a1a1a', collar: 'tee', emoji: '🐧' },
  },
];

// Desenha o retrato do personagem centrado em (0,0), ocupando ~size px
function drawFace(ctx, f, size) {
  const s = size;
  ctx.save();
  ctx.lineJoin = 'round';

  // contorno estilo desenho animado
  const OUTLINE = '#2b2520';
  const outlineW = Math.max(1, s * 0.022);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = outlineW;

  const headR = s * 0.30;
  const headY = -s * 0.08;

  // ombros / roupa
  ctx.fillStyle = f.shirt;
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, s * 0.5);
  ctx.quadraticCurveTo(-s * 0.42, s * 0.16, 0, s * 0.14);
  ctx.quadraticCurveTo(s * 0.42, s * 0.16, s * 0.42, s * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (f.collar === 'turtle') { // gola alta
    ctx.fillRect(-headR * 0.62, s * 0.08, headR * 1.24, s * 0.12);
  } else if (f.collar === 'sweater') {
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = s * 0.02;
    ctx.beginPath();
    ctx.moveTo(-s * 0.18, s * 0.2); ctx.lineTo(0, s * 0.3); ctx.lineTo(s * 0.18, s * 0.2);
    ctx.stroke();
  } else if (f.collar === 'tie') {
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, s * 0.16); ctx.lineTo(0, s * 0.26); ctx.lineTo(s * 0.1, s * 0.16);
    ctx.lineTo(s * 0.06, s * 0.14); ctx.lineTo(-s * 0.06, s * 0.14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a33';
    ctx.beginPath();
    ctx.moveTo(0, s * 0.22); ctx.lineTo(s * 0.045, s * 0.32); ctx.lineTo(0, s * 0.46); ctx.lineTo(-s * 0.045, s * 0.32); ctx.closePath(); ctx.fill();
  } else if (f.collar === 'dress') {
    ctx.strokeStyle = 'rgba(255,255,255,.4)';
    ctx.lineWidth = s * 0.015;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, s * 0.05 + i * s * 0.07, s * 0.22 + i * s * 0.04, Math.PI * 0.25, Math.PI * 0.75);
      ctx.stroke();
    }
  } else if (f.collar === 'shirt') { // camisa com botões (Miguel)
    ctx.strokeStyle = 'rgba(255,255,255,.25)';
    ctx.lineWidth = s * 0.015;
    ctx.beginPath(); ctx.moveTo(0, s * 0.16); ctx.lineTo(0, s * 0.5); ctx.stroke();
    ctx.fillStyle = '#333';
    ctx.beginPath(); ctx.moveTo(-s * 0.09, s * 0.14); ctx.lineTo(0, s * 0.24); ctx.lineTo(-s * 0.02, s * 0.14); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * 0.09, s * 0.14); ctx.lineTo(0, s * 0.24); ctx.lineTo(s * 0.02, s * 0.14); ctx.fill();
  }

  // cabelo comprido: massa atrás da cabeça descendo até os ombros
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = outlineW;
  if (f.style === 'long') {
    ctx.fillStyle = f.hair;
    ctx.beginPath();
    ctx.moveTo(-headR * 1.25, headY + headR * 1.6);
    ctx.quadraticCurveTo(-headR * 1.45, headY - headR * 0.2, -headR * 0.7, headY - headR * 1.05);
    ctx.quadraticCurveTo(0, headY - headR * 1.45, headR * 0.7, headY - headR * 1.05);
    ctx.quadraticCurveTo(headR * 1.45, headY - headR * 0.2, headR * 1.25, headY + headR * 1.6);
    ctx.quadraticCurveTo(headR * 1.0, headY + headR * 1.75, headR * 0.85, headY + headR * 1.5);
    ctx.lineTo(-headR * 0.85, headY + headR * 1.5);
    ctx.quadraticCurveTo(-headR * 1.0, headY + headR * 1.75, -headR * 1.25, headY + headR * 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (f.style === 'updo') { // coque vitoriano com bandós
    ctx.fillStyle = f.hair;
    ctx.beginPath(); ctx.arc(0, headY - headR * 1.05, headR * 0.42, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-headR * 0.95, headY + headR * 0.25, headR * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(headR * 0.95, headY + headR * 0.25, headR * 0.34, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }

  // pescoço + cabeça
  ctx.fillStyle = f.skin;
  ctx.fillRect(-headR * 0.32, headY + headR * 0.7, headR * 0.64, headR * 0.7);
  ctx.beginPath();
  ctx.arc(0, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = outlineW;
  ctx.stroke();

  // cabelo da frente conforme estilo
  ctx.fillStyle = f.hair;
  if (f.style === 'long') {
    ctx.beginPath();
    ctx.arc(0, headY, headR * 1.02, Math.PI * 1.05, Math.PI * 1.95);
    ctx.quadraticCurveTo(headR * 0.4, headY - headR * 0.55, 0, headY - headR * 0.62);
    ctx.quadraticCurveTo(-headR * 0.4, headY - headR * 0.55, -headR * 1.0, headY + headR * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.style === 'baldside') {
    ctx.beginPath(); ctx.arc(0, headY, headR * 1.03, Math.PI * 0.85, Math.PI * 1.15, false); ctx.lineWidth = headR * 0.22; ctx.strokeStyle = f.hair; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, headY, headR * 1.03, Math.PI * -0.15, Math.PI * 0.15, false); ctx.stroke();
  } else if (f.style === 'sidepart') {
    ctx.beginPath();
    ctx.arc(0, headY, headR * 1.04, Math.PI, Math.PI * 2);
    ctx.quadraticCurveTo(headR * 0.9, headY - headR * 0.35, headR * 0.3, headY - headR * 0.45);
    ctx.quadraticCurveTo(-headR * 0.5, headY - headR * 0.3, -headR * 1.02, headY - headR * 0.05);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (f.style === 'short') {
    ctx.beginPath();
    ctx.arc(0, headY - headR * 0.12, headR * 1.02, Math.PI * 1.02, Math.PI * 1.98);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (f.style === 'fringe') {
    ctx.beginPath();
    ctx.arc(0, headY, headR * 1.04, Math.PI, Math.PI * 2);
    ctx.lineTo(headR * 1.04, headY - headR * 0.28);
    ctx.lineTo(-headR * 1.04, headY - headR * 0.28);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (f.style === 'updo') {
    ctx.beginPath();
    ctx.arc(0, headY, headR * 1.04, Math.PI * 1.02, Math.PI * 1.98);
    ctx.quadraticCurveTo(0, headY - headR * 0.5, -headR * 1.02, headY + headR * 0.05);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  // barba
  if (f.beard === 'full') {
    ctx.fillStyle = f.beardColor || f.hair;
    ctx.beginPath();
    ctx.arc(0, headY + headR * 0.12, headR * 0.99, Math.PI * 0.12, Math.PI * 0.88);
    ctx.quadraticCurveTo(0, headY + headR * 1.55, -headR * Math.cos(Math.PI * 0.12), headY + headR * 0.12 + headR * Math.sin(Math.PI * 0.12));
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // boca sorrindo dentro da barba
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(0, headY + headR * 0.42, headR * 0.28, Math.PI * 0.15, Math.PI * 0.85);
    ctx.closePath(); ctx.fill();
  } else if (f.beard === 'stubble') {
    ctx.fillStyle = f.beardColor || f.hair;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.arc(0, headY + headR * 0.15, headR * 0.95, Math.PI * 0.18, Math.PI * 0.82);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
  }

  // olhos
  ctx.fillStyle = '#2b2b2b';
  const eyeY = headY - headR * 0.08, eyeX = headR * 0.38;
  ctx.beginPath(); ctx.arc(-eyeX, eyeY, headR * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(eyeX, eyeY, headR * 0.09, 0, Math.PI * 2); ctx.fill();
  // sobrancelhas
  ctx.strokeStyle = f.hair; ctx.lineWidth = headR * 0.09; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-eyeX - headR * 0.16, eyeY - headR * 0.26); ctx.lineTo(-eyeX + headR * 0.16, eyeY - headR * 0.3); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(eyeX - headR * 0.16, eyeY - headR * 0.3); ctx.lineTo(eyeX + headR * 0.16, eyeY - headR * 0.26); ctx.stroke();

  // boca (se não tem barba cheia)
  if (f.beard !== 'full') {
    ctx.strokeStyle = '#8a4b3a'; ctx.lineWidth = headR * 0.08;
    ctx.beginPath();
    ctx.arc(0, headY + headR * 0.38, headR * 0.3, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  }

  // óculos
  if (f.glasses !== 'none') {
    const gc = f.glasses === 'roundblue' ? '#2f4f9e' : '#333';
    ctx.strokeStyle = gc;
    ctx.lineWidth = headR * 0.09;
    const gr = headR * 0.28;
    if (f.glasses === 'square') {
      ctx.strokeRect(-eyeX - gr, eyeY - gr * 0.85, gr * 2, gr * 1.7);
      ctx.strokeRect(eyeX - gr, eyeY - gr * 0.85, gr * 2, gr * 1.7);
    } else {
      ctx.beginPath(); ctx.arc(-eyeX, eyeY, gr, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(eyeX, eyeY, gr, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-eyeX + gr, eyeY); ctx.lineTo(eyeX - gr, eyeY); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-eyeX - gr, eyeY); ctx.lineTo(-headR * 0.98, eyeY - headR * 0.06); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(eyeX + gr, eyeY); ctx.lineTo(headR * 0.98, eyeY - headR * 0.06); ctx.stroke();
  }

  // emblema/emoji na roupa
  if (f.emoji) {
    ctx.font = `${Math.round(s * 0.14)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(f.emoji, s * 0.26, s * 0.36);
  }

  ctx.restore();
}

// Desenha o personagem DE COSTAS (nuca, cabelo e ombros) — visão atrás do kart
function drawBack(ctx, f, s) {
  ctx.save();
  ctx.lineJoin = 'round';
  const headR = s * 0.30;
  const headY = -s * 0.08;

  // contorno estilo desenho animado
  const OUTLINE = '#2b2520';
  const outlineW = Math.max(1, s * 0.022);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = outlineW;

  // ombros / roupa (costas)
  ctx.fillStyle = f.shirt;
  ctx.beginPath();
  ctx.moveTo(-s * 0.42, s * 0.5);
  ctx.quadraticCurveTo(-s * 0.42, s * 0.16, 0, s * 0.14);
  ctx.quadraticCurveTo(s * 0.42, s * 0.16, s * 0.42, s * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (f.collar === 'turtle') {
    ctx.fillRect(-headR * 0.62, s * 0.08, headR * 1.24, s * 0.12);
  }

  // pescoço + cabeça
  ctx.fillStyle = f.skin;
  ctx.fillRect(-headR * 0.32, headY + headR * 0.7, headR * 0.64, headR * 0.7);
  ctx.beginPath();
  ctx.arc(0, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // cabelo visto de trás
  ctx.fillStyle = f.hair;
  if (f.style === 'long') {
    // juba cobrindo a cabeça inteira até os ombros
    ctx.beginPath();
    ctx.moveTo(-headR * 1.15, headY + headR * 1.7);
    ctx.quadraticCurveTo(-headR * 1.4, headY, -headR * 0.8, headY - headR * 0.95);
    ctx.quadraticCurveTo(0, headY - headR * 1.35, headR * 0.8, headY - headR * 0.95);
    ctx.quadraticCurveTo(headR * 1.4, headY, headR * 1.15, headY + headR * 1.7);
    ctx.quadraticCurveTo(0, headY + headR * 1.95, -headR * 1.15, headY + headR * 1.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (f.style === 'baldside') {
    // careca com ferradura de cabelo na nuca
    ctx.strokeStyle = f.hair;
    ctx.lineWidth = headR * 0.32;
    ctx.beginPath();
    ctx.arc(0, headY, headR * 0.85, Math.PI * 0.08, Math.PI * 0.92);
    ctx.stroke();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = outlineW;
  } else if (f.style === 'updo') {
    // cabeça coberta + coque no alto
    ctx.beginPath(); ctx.arc(0, headY, headR * 1.02, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, headY - headR * 1.0, headR * 0.45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    // "capacete" de cabelo cobrindo topo e nuca (short/sidepart/fringe)
    ctx.beginPath();
    ctx.arc(0, headY, headR * 1.02, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(headR * 1.05, headY + headR * 0.55, headR * 0.75, headY + headR * 0.62);
    ctx.quadraticCurveTo(0, headY + headR * 0.9, -headR * 0.75, headY + headR * 0.62);
    ctx.quadraticCurveTo(-headR * 1.05, headY + headR * 0.55, -headR * 1.02, headY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // hastes dos óculos aparecendo por trás das orelhas (não com cabelo comprido)
  if (f.glasses && f.glasses !== 'none' && f.style !== 'long') {
    ctx.strokeStyle = f.glasses === 'roundblue' ? '#2f4f9e' : '#333';
    ctx.lineWidth = headR * 0.08;
    ctx.beginPath(); ctx.moveTo(-headR * 0.98, headY); ctx.lineTo(-headR * 0.72, headY - headR * 0.06); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(headR * 0.98, headY); ctx.lineTo(headR * 0.72, headY - headR * 0.06); ctx.stroke();
  }

  // mechas no cabelo (detalhe)
  if (f.style !== 'baldside') {
    ctx.strokeStyle = 'rgba(0,0,0,.16)';
    ctx.lineWidth = headR * 0.06;
    ctx.lineCap = 'round';
    for (const off of [-0.45, 0, 0.45]) {
      ctx.beginPath();
      ctx.moveTo(headR * off, headY - headR * 0.75);
      ctx.quadraticCurveTo(headR * off * 1.3, headY, headR * off * 1.15, headY + headR * (f.style === 'long' ? 1.4 : 0.45));
      ctx.stroke();
    }
  }
  // costuras do macacão de corrida
  ctx.strokeStyle = 'rgba(255,255,255,.14)';
  ctx.lineWidth = s * 0.012;
  ctx.beginPath(); ctx.moveTo(-s * 0.22, s * 0.2); ctx.lineTo(-s * 0.26, s * 0.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.22, s * 0.2); ctx.lineTo(s * 0.26, s * 0.5); ctx.stroke();

  ctx.restore();
}

// Retrato pronto em um canvas (pra cards e pódio)
function makePortrait(char, px) {
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const ctx = c.getContext('2d');
  ctx.translate(px / 2, px / 2);
  drawFace(ctx, char.face, px * 0.9);
  return c;
}
