// Pista do Inventos Kart — "Circuito Vale do Silício"
// Linha central definida por pontos de controle suavizados com Catmull-Rom.

const TRACK = (() => {
  const CONTROL = [
    [700, 420], [1820, 350], [2730, 420], [3150, 770], [2940, 1190],
    [2450, 1330], [2170, 1680], [2450, 1960], [2170, 2212], [1400, 2240],
    [770, 2030], [490, 1610], [630, 1260], [980, 980], [630, 770],
  ];
  const WORLD = { w: 3400, h: 2460 };
  const HALF_W = 140;         // metade da largura da pista (larga de verdade)
  const SUB = 24;             // subdivisões por segmento

  // Catmull-Rom fechado -> amostras da linha central
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i], p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < SUB; j++) {
      const t = j / SUB, t2 = t * t, t3 = t2 * t;
      pts.push([
        0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      ]);
    }
  }

  // comprimentos acumulados
  const cum = [0];
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    total += Math.hypot(b[0] - a[0], b[1] - a[1]);
    cum.push(total);
  }

  // ponto mais próximo na pista: retorna {dist, progress(0..1), tangente}
  function nearest(x, y) {
    let best = { d2: Infinity, seg: 0, t: 0, px: 0, py: 0 };
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const abx = b[0] - a[0], aby = b[1] - a[1];
      const len2 = abx * abx + aby * aby || 1;
      let t = ((x - a[0]) * abx + (y - a[1]) * aby) / len2;
      t = Math.max(0, Math.min(1, t));
      const px = a[0] + abx * t, py = a[1] + aby * t;
      const d2 = (x - px) ** 2 + (y - py) ** 2;
      if (d2 < best.d2) best = { d2, seg: i, t, px, py };
    }
    const a = pts[best.seg], b = pts[(best.seg + 1) % pts.length];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const progress = (cum[best.seg] + segLen * best.t) / total;
    const tx = (b[0] - a[0]) / segLen, ty = (b[1] - a[1]) / segLen;
    return { dist: Math.sqrt(best.d2), progress, px: best.px, py: best.py, tx, ty };
  }

  // ponto na linha central a partir do progresso (0..1), com offset lateral
  function pointAt(progress, lateral = 0) {
    const target = ((progress % 1) + 1) % 1 * total;
    let lo = 0, hi = pts.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid + 1] < target) lo = mid + 1; else hi = mid; }
    const i = Math.min(lo, pts.length - 1);
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const t = (target - cum[i]) / segLen;
    const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
    const tx = (b[0] - a[0]) / segLen, ty = (b[1] - a[1]) / segLen;
    return { x: x + -ty * lateral, y: y + tx * lateral, tx, ty, angle: Math.atan2(ty, tx) };
  }

  // pads de turbo e caixas de item (progresso + offset lateral)
  const BOOSTS = [0.16, 0.42, 0.68, 0.9];
  const ITEM_SPOTS = [];
  for (const p of [0.25, 0.52, 0.8]) {
    for (const lat of [-70, 0, 70]) ITEM_SPOTS.push({ p, lat });
  }

  // túnel: trecho coberto na reta de baixo, com entrada e saída
  const TUNNEL = { start: 0.585, end: 0.658 };

  // cenário na beira da pista, dividido em zonas com clima próprio
  const SCENERY = [];
  const put = (type, p, lat, extra = {}) => {
    const pos = pointAt(p, lat);
    SCENERY.push({ type, x: pos.x, y: pos.y, ...extra });
  };

  // — vila perto da largada (0.02–0.2): casinhas, barraquinhas, gente andando
  put('house', 0.045, HALF_W + 150, { hue: 18 });
  put('house', 0.1, -(HALF_W + 170), { hue: 205 });
  put('house', 0.165, HALF_W + 190, { hue: 48 });
  put('stall', 0.07, -(HALF_W + 90), { hue: 0 });
  put('stall', 0.135, HALF_W + 95, { hue: 140 });
  put('person', 0.05, HALF_W + 85, { seed: 3, hue: 120 });
  put('person', 0.078, -(HALF_W + 62), { seed: 1, hue: 10 });
  put('person', 0.142, HALF_W + 70, { seed: 2, hue: 210 });
  // — pasto (0.2–0.45): bichos
  put('animal', 0.24, -(HALF_W + 120), { e: '🐄' });
  put('animal', 0.285, HALF_W + 140, { e: '🐑' });
  put('animal', 0.33, -(HALF_W + 90), { e: '🐔' });
  put('animal', 0.385, HALF_W + 110, { e: '🦆' });
  put('animal', 0.425, -(HALF_W + 150), { e: '🐖' });
  put('person', 0.3, -(HALF_W + 190), { seed: 4, hue: 30 });
  // — zona futurista (0.45–0.6): coisas que não dá pra entender direito
  put('pylon', 0.465, HALF_W + 90);
  put('pylon', 0.52, -(HALF_W + 100));
  put('pylon', 0.575, HALF_W + 110);
  put('dish', 0.55, HALF_W + 190);
  put('blob', 0.565, -(HALF_W + 125));
  put('ufo', 0.5, HALF_W + 260);
  put('monolith', 0.49, -(HALF_W + 140));
  // — túnel + zona sombria (0.6–0.8)
  put('deadtree', 0.675, -(HALF_W + 100));
  put('deadtree', 0.775, HALF_W + 160);
  put('grave', 0.735, HALF_W + 80);
  put('grave', 0.755, HALF_W + 125);
  put('grave', 0.765, HALF_W + 90);
  put('monolith', 0.79, -(HALF_W + 110));
  put('ghost', 0.745, -(HALF_W + 70));
  // — árvores no resto do circuito
  for (let i = 0; i < 34; i++) {
    const p = (i * 0.0293 + 0.018) % 1;
    if (p > 0.44 && p < 0.81) continue; // zonas futurista/sombria têm cenário próprio
    const side = i % 2 ? 1 : -1;
    const lat = side * (HALF_W + 80 + (i * 37) % 100);
    const pos = pointAt(p, lat);
    SCENERY.push({ type: 'tree', x: pos.x, y: pos.y, s: 0.75 + ((i * 53) % 60) / 100 });
  }
  const SIGN_TEXTS = [
    "BELESMA'S", 'INVENTOS', 'VALE DO SILÍCIO', 'KERNEL BURGER',
    'PORTÕES & JANELAS', 'FOGUETE COLA', 'TURBINA ENERGY', 'ZUCABOOK',
  ];
  SIGN_TEXTS.forEach((text, i) => {
    const p = (i / SIGN_TEXTS.length + 0.06) % 1;
    const side = i % 2 ? -1 : 1;
    const pos = pointAt(p, side * (HALF_W + 60));
    SCENERY.push({ type: 'sign', x: pos.x, y: pos.y, text, hue: (i * 47) % 360 });
  });

  // grid de largada: atrás da linha (progress 0), alternando lados
  function startPose(slot) {
    const back = 0.0045 + Math.floor(slot / 2) * 0.008;
    const lat = (slot % 2 === 0 ? -1 : 1) * 55;
    const pos = pointAt(1 - back, lat);
    return { x: pos.x, y: pos.y, angle: pos.angle };
  }

  // renderiza a pista num canvas offscreen
  function render() {
    const c = document.createElement('canvas');
    c.width = WORLD.w; c.height = WORLD.h;
    const g = c.getContext('2d');

    // grama
    g.fillStyle = '#46a94b';
    g.fillRect(0, 0, WORLD.w, WORLD.h);
    for (let i = 0; i < 4400; i++) {
      const x = (i * 733) % WORLD.w, y = (i * 911) % WORLD.h;
      g.fillStyle = i % 2 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.045)';
      g.fillRect(x, y, 5, 5);
    }

    const path = new Path2D();
    path.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) path.lineTo(pts[i][0], pts[i][1]);
    path.closePath();

    // zebra vermelha e branca na borda
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.lineWidth = HALF_W * 2 + 18;
    g.strokeStyle = '#f2f2f2';
    g.stroke(path);
    g.setLineDash([24, 24]);
    g.strokeStyle = '#e03c3c';
    g.stroke(path);
    g.setLineDash([]);

    // linha branca da borda + asfalto claro (estilo MK64)
    g.lineWidth = HALF_W * 2;
    g.strokeStyle = '#ffffff';
    g.stroke(path);
    g.lineWidth = HALF_W * 2 - 10;
    g.strokeStyle = '#7d7d86';
    g.stroke(path);

    // faixa central tracejada
    g.lineWidth = 6;
    g.setLineDash([34, 30]);
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.stroke(path);
    g.setLineDash([]);

    // pads de turbo (setas laranjas)
    for (const bp of BOOSTS) {
      const pos = pointAt(bp);
      g.save();
      g.translate(pos.x, pos.y);
      g.rotate(pos.angle);
      g.fillStyle = '#ff9f1c';
      for (let k = -1; k <= 1; k++) {
        g.beginPath();
        g.moveTo(-22, k * 46 - 17); g.lineTo(18, k * 46); g.lineTo(-22, k * 46 + 17);
        g.lineTo(-8, k * 46); g.closePath(); g.fill();
      }
      g.restore();
    }

    // linha de chegada quadriculada
    const fl = pointAt(0);
    g.save();
    g.translate(fl.x, fl.y);
    g.rotate(fl.angle);
    const sq = 13;
    for (let row = 0; row < 3; row++) {
      for (let i = -Math.ceil(HALF_W / sq); i * sq < HALF_W; i++) {
        g.fillStyle = (i + row) % 2 === 0 ? '#fff' : '#111';
        g.fillRect(row * sq - sq * 1.5, i * sq, sq, sq);
      }
    }
    g.restore();

    return c;
  }

  return { WORLD, HALF_W, pts, total, nearest, pointAt, BOOSTS, ITEM_SPOTS, SCENERY, TUNNEL, startPose, render };
})();
