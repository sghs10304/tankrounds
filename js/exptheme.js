'use strict';

/* ============================================================
   🗡️ 원정 테마 — 바퀴마다 분위기가 바뀜
   모든 테마를 한 번씩 뽑고 다시 섞음. 묶음 사이에도 연속 중복 없음.
   칸 이름(복도/방/대면), 배경·지형, 적 착장, 엘리트·보스의 3성 카드가 테마를 따름.
   연출과 적 구성만 바뀜 (전투 규칙·피해식은 그대로)
   ============================================================ */

/* ---------------------------- 지형·배경 ---------------------------- */
BIOME_DEFS.hell = {
  themed: true, sharp: true, veins: 'rgba(255,96,24,0.6)',
  name: '마계', icon: '🔥',
  sky: ['#090103', '#2b0609', '#6d0f0b', '#d4400e'],
  mtn: ['#2a0a0c', '#16050a'],
  dirt: ['#4b1c1a', '#2a0e10', '#12050a'],
  crust: ['#5c1209', '#ee4a1a', '#ffb347'],
  debris: ['#4b1c1a', '#ee4a1a', '#ffb347', '#2a0e10'],
  speedMult: 1.0, fuelMult: 1.0, slide: 0
};

function hellCastle(x, cx, base, s) {
  x.save(); x.translate(cx, base); x.scale(s, s);
  x.fillStyle = '#14050b';
  x.fillRect(-170, -70, 340, 72);
  for (let i = -170; i < 170; i += 26) x.fillRect(i, -82, 14, 12); // 성벽 총안
  const tower = (tx, w, h, roof) => {
    x.fillRect(tx - w / 2, -h, w, h);
    x.beginPath(); x.moveTo(tx - w / 2 - 6, -h); x.lineTo(tx, -h - roof); x.lineTo(tx + w / 2 + 6, -h); x.closePath(); x.fill();
  };
  tower(-132, 44, 150, 70); tower(132, 44, 172, 80); tower(-62, 36, 204, 92); tower(62, 36, 226, 102); tower(0, 66, 300, 160);
  for (const sd of [-1, 1]) { // 중앙 첨탑의 휘어진 뿔
    x.beginPath(); x.moveTo(sd * 14, -452); x.quadraticCurveTo(sd * 46, -478, sd * 38, -528); x.quadraticCurveTo(sd * 20, -488, sd * 4, -455); x.closePath(); x.fill();
  }
  x.fillStyle = 'rgba(255,140,40,0.92)'; // 창문 불빛
  for (const [wx, wy, ww, wh] of [[-6, -250, 12, 26], [-6, -190, 12, 26], [-6, -130, 12, 26], [-70, -170, 8, 20], [62, -190, 8, 20], [-134, -110, 8, 18], [128, -120, 8, 18], [-24, -34, 14, 34], [10, -34, 14, 34]]) x.fillRect(wx, wy, ww, wh);
  x.restore();
}

const EXP_ART = { // 배경 그림 (한 번만 그림, 산 레이어 아래)
  hell(x) {
    const mx = 1240, my = 205;
    let g = x.createRadialGradient(mx, my, 40, mx, my, 220);
    g.addColorStop(0, 'rgba(255,70,30,0.6)'); g.addColorStop(0.35, 'rgba(255,40,10,0.26)'); g.addColorStop(1, 'rgba(255,40,10,0)');
    x.fillStyle = g; x.beginPath(); x.arc(mx, my, 220, 0, TAU); x.fill();
    x.fillStyle = '#16030a'; x.beginPath(); x.arc(mx, my, 84, 0, TAU); x.fill(); // 핏빛 일식
    x.strokeStyle = 'rgba(255,110,40,0.95)'; x.lineWidth = 5; x.beginPath(); x.arc(mx, my, 86, 0, TAU); x.stroke();
    x.strokeStyle = 'rgba(255,205,130,0.55)'; x.lineWidth = 2; x.beginPath(); x.arc(mx, my, 93, -2.6, -0.5); x.stroke();
    for (let i = 0; i < 90; i++) { // 재 별
      x.fillStyle = `rgba(255,${120 + (fxRand(0, 100) | 0)},80,${fxRand(0.15, 0.5)})`;
      x.fillRect(fxRand(0, W), fxRand(0, H * 0.5), fxRand(1, 2.2), fxRand(1, 2.2));
    }
    g = x.createLinearGradient(0, H * 0.45, 0, H * 0.72); // 지평선 용암빛
    g.addColorStop(0, 'rgba(255,80,0,0)'); g.addColorStop(1, 'rgba(255,110,20,0.4)');
    x.fillStyle = g; x.fillRect(0, H * 0.45, W, H * 0.3);
    hellCastle(x, 400, H * 0.69, 0.95);
    hellCastle(x, 1010, H * 0.7, 0.5);
  }
};

const EXP_FG = { // 화면 앞쪽 연출 (매 프레임)
  hell() {
    const g = ctx.createLinearGradient(0, H * 0.55, 0, H);
    g.addColorStop(0, 'rgba(255,60,0,0)'); g.addColorStop(1, 'rgba(255,60,0,0.11)');
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.55, W, H * 0.45);
    ctx.fillStyle = '#ffab40';
    for (let i = 0, n = fxN(34); i < n; i++) { // 올라오는 불씨
      const lf = (G.time * (0.05 + hash01(i * 3.1) * 0.12) + hash01(i * 7.7)) % 1;
      ctx.globalAlpha = Math.sin(lf * Math.PI) * 0.85;
      ctx.fillRect(hash01(i * 1.9) * W + Math.sin(G.time * 1.3 + i) * 24, H * 0.95 - lf * H * 0.85, 2 + hash01(i) * 2, 2 + hash01(i + 9) * 2);
    }
    ctx.globalAlpha = 1;
  }
};

/* ---- ☁️ 천국 ---- */
BIOME_DEFS.heaven = {
  themed: true, veins: 'rgba(255,214,110,0.55)',
  name: '천국', icon: '☁️',
  sky: ['#344d7d', '#526c98', '#807da6', '#b0a5bf'],
  mtn: ['#8394b5', '#657ba4'],
  dirt: ['#eef1ff', '#d3daf4', '#b3bee4'],
  crust: ['#b8993a', '#ffe07a', '#fffbe0'],
  debris: ['#eef1ff', '#ffe07a', '#d3daf4', '#b3bee4'],
  speedMult: 1.0, fuelMult: 1.0, slide: 0
};

function heavenCloud(x, cx, cy, s, a) {
  x.save(); x.globalAlpha = a;
  const g = x.createLinearGradient(0, cy - 60*s, 0, cy + 55*s);
  g.addColorStop(0, '#e2e4f1'); g.addColorStop(0.5, '#bac6df'); g.addColorStop(1, '#8295bd');
  x.fillStyle = g;
  x.beginPath();
  for (const [dx, dy, r] of [[-70, 8, 34], [-30, -8, 44], [18, -16, 50], [64, -2, 40], [96, 10, 28], [0, 14, 46]]) { x.moveTo(cx + (dx+r)*s, cy + dy*s); x.arc(cx + dx*s, cy + dy*s, r*s, 0, TAU); }
  x.fill();
  x.fillStyle = 'rgba(67,82,127,0.32)'; x.beginPath(); x.ellipse(cx + 14 * s, cy + 34 * s, 118 * s, 16 * s, 0, 0, TAU); x.fill(); // 구름 밑면 그림자
  x.restore();
}

function heavenTemple(x, cx, base, s) { // 떠 있는 대리석 신전
  x.save(); x.translate(cx, base); x.scale(s, s);
  x.fillStyle = '#7e8bb0'; // 섬 아래 바위
  x.beginPath(); x.moveTo(-190, 0); x.quadraticCurveTo(-120, 110, -20, 190); x.quadraticCurveTo(60, 120, 190, 0); x.closePath(); x.fill();
  x.fillStyle = '#a9c88a'; x.beginPath(); x.ellipse(0, 0, 196, 20, 0, 0, TAU); x.fill(); // 잔디 윗면
  x.fillStyle = '#c0c8de'; x.fillRect(-150, -18, 300, 18); x.fillRect(-160, -30, 320, 12); // 계단
  const col = cxx => { x.fillStyle = '#d5d9e8'; x.fillRect(cxx - 12, -170, 24, 140); x.fillStyle = 'rgba(160,172,210,0.55)'; for (const k of [-6, 0, 6]) x.fillRect(cxx + k - 1, -168, 2, 136); x.fillStyle = '#e3e5ee'; x.fillRect(cxx - 17, -178, 34, 10); x.fillRect(cxx - 17, -34, 34, 8); };
  for (const px of [-120, -60, 0, 60, 120]) col(px);
  x.fillStyle = '#c0c8de'; x.fillRect(-146, -196, 292, 22); // 들보
  x.fillStyle = '#e1ddec'; x.beginPath(); x.moveTo(-160, -196); x.lineTo(0, -272); x.lineTo(160, -196); x.closePath(); x.fill(); // 박공
  x.fillStyle = '#ffe07a'; x.beginPath(); x.arc(0, -226, 15, 0, TAU); x.fill(); // 금빛 문장
  x.strokeStyle = 'rgba(255,224,122,0.9)'; x.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; x.beginPath(); x.moveTo(Math.cos(a) * 19, -226 + Math.sin(a) * 19); x.lineTo(Math.cos(a) * 28, -226 + Math.sin(a) * 28); x.stroke(); }
  x.restore();
}

EXP_ART.heaven = function (x) {
  const sx = 1180, sy = 190;
  let g = x.createRadialGradient(sx, sy, 20, sx, sy, 380);
  g.addColorStop(0, 'rgba(255,223,169,0.5)'); g.addColorStop(0.25, 'rgba(255,217,156,0.19)'); g.addColorStop(1, 'rgba(255,217,156,0)');
  x.fillStyle = g; x.beginPath(); x.arc(sx, sy, 380, 0, TAU); x.fill();
  x.save(); x.translate(sx, sy); x.fillStyle = 'rgba(255,239,192,0.10)'; // 햇살
  for (let i = 0; i < 18; i++) { x.rotate(TAU / 18); x.beginPath(); x.moveTo(60, -9); x.lineTo(560, -26); x.lineTo(560, 26); x.lineTo(60, 9); x.closePath(); x.fill(); }
  x.restore();
  x.fillStyle = '#f6d99e'; x.beginPath(); x.arc(sx, sy, 62, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(255,230,140,0.9)'; x.lineWidth = 4; x.beginPath(); x.arc(sx, sy, 74, 0, TAU); x.stroke();
  heavenCloud(x, 220, 250, 1.1, 0.48); heavenCloud(x, 760, 170, 0.8, 0.45); heavenCloud(x, 1420, 360, 1.2, 0.52); heavenCloud(x, 1000, 400, 0.9, 0.45);
  heavenTemple(x, 400, H * 0.58, 0.95);
  heavenTemple(x, 1030, H * 0.62, 0.42);
  heavenCloud(x, 120, H * 0.66, 1.5, 0.65); heavenCloud(x, 620, H * 0.7, 1.7, 0.65); heavenCloud(x, 1150, H * 0.68, 1.6, 0.65); heavenCloud(x, 1520, H * 0.72, 1.5, 0.65);
};

EXP_FG.heaven = function () {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.5);
  g.addColorStop(0, 'rgba(255,244,190,0.06)'); g.addColorStop(1, 'rgba(255,244,190,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.5);
  ctx.fillStyle = '#fff';
  for (let i = 0, n = fxN(22); i < n; i++) { // 천천히 떨어지는 깃털
    const lf = (G.time * (0.03 + hash01(i * 2.3) * 0.05) + hash01(i * 5.9)) % 1;
    const fx = hash01(i * 1.7) * W + Math.sin(lf * 14 + i) * 30, fy = lf * H * 0.95;
    ctx.globalAlpha = Math.sin(lf * Math.PI) * 0.85;
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(Math.sin(lf * 11 + i) * 0.9);
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 2.6, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;
};

/* ---- ⚡ 올림포스 ---- */
BIOME_DEFS.olympus = {
  themed: true, veins: 'rgba(255,224,102,0.5)',
  name: '올림포스', icon: '⚡',
  sky: ['#090d26', '#1a2760', '#3a4fa0', '#8d9fe3'],
  mtn: ['#27316a', '#182052'],
  dirt: ['#4c578c', '#333c6c', '#1e2445'],
  crust: ['#3a2f08', '#ffd54f', '#fff59d'],
  debris: ['#4c578c', '#ffd54f', '#333c6c', '#fff59d'],
  speedMult: 1.0, fuelMult: 1.0, slide: 0
};

function zeusBolt(x, x0, y0, x1, y1, rnd, lw) { // 갈라지는 번개 (rnd: 0~1 난수 함수)
  const pts = [[x0, y0]], n = 9;
  for (let i = 1; i < n; i++) { const k = i / n; pts.push([x0 + (x1 - x0) * k + (rnd() - 0.5) * 70, y0 + (y1 - y0) * k]); }
  pts.push([x1, y1]);
  const path = () => { x.beginPath(); x.moveTo(pts[0][0], pts[0][1]); for (const p of pts) x.lineTo(p[0], p[1]); };
  x.save(); x.lineJoin = 'round'; x.lineCap = 'round';
  x.strokeStyle = 'rgba(120,190,255,0.35)'; x.lineWidth = lw * 5; path(); x.stroke();
  x.strokeStyle = 'rgba(190,225,255,0.8)'; x.lineWidth = lw * 2; path(); x.stroke();
  x.strokeStyle = '#fff'; x.lineWidth = lw; path(); x.stroke();
  const b = pts[3]; x.strokeStyle = 'rgba(200,230,255,0.8)'; x.lineWidth = lw; // 곁가지
  x.beginPath(); x.moveTo(b[0], b[1]); x.lineTo(b[0] + (rnd() - 0.3) * 120, b[1] + 80 + rnd() * 70); x.stroke();
  x.restore();
}

function olympusGate(x, cx, base, s) { // 번개구름 위에 뜬 황금 신전
  x.save(); x.translate(cx, base); x.scale(s, s);
  x.fillStyle = '#1a2250'; x.beginPath(); x.ellipse(0, 18, 230, 34, 0, 0, TAU); x.fill();
  x.fillStyle = '#2a356e'; x.beginPath(); x.ellipse(0, 6, 220, 26, 0, 0, TAU); x.fill();
  x.fillStyle = '#c9a63c'; x.fillRect(-180, -22, 360, 26); x.fillRect(-170, -40, 340, 20); // 계단
  const col = cxx => {
    x.fillStyle = '#e6c658'; x.fillRect(cxx - 15, -230, 30, 192);
    x.fillStyle = 'rgba(255,248,200,0.5)'; x.fillRect(cxx - 9, -228, 5, 188);
    x.fillStyle = 'rgba(120,90,10,0.45)'; x.fillRect(cxx + 6, -228, 6, 188);
    x.fillStyle = '#f5de7c'; x.fillRect(cxx - 22, -242, 44, 14); x.fillRect(cxx - 22, -46, 44, 10);
  };
  for (const px of [-140, -70, 0, 70, 140]) col(px);
  x.fillStyle = '#e6c658'; x.fillRect(-170, -272, 340, 30);
  x.fillStyle = '#f5de7c'; x.beginPath(); x.moveTo(-190, -272); x.lineTo(0, -372); x.lineTo(190, -272); x.closePath(); x.fill();
  x.fillStyle = '#7fc4ff'; x.beginPath(); x.moveTo(-18, -340); x.lineTo(12, -340); x.lineTo(2, -318); x.lineTo(20, -318); x.lineTo(-14, -286); x.lineTo(-4, -310); x.lineTo(-22, -310); x.closePath(); x.fill(); // 박공의 번개 문장
  x.fillStyle = 'rgba(255,214,90,0.32)'; x.beginPath(); x.arc(0, -150, 130, 0, TAU); x.fill(); // 신전 안쪽 빛
  x.restore();
}

EXP_ART.olympus = function (x) {
  let g = x.createRadialGradient(1220, 120, 20, 1220, 120, 520);
  g.addColorStop(0, 'rgba(160,190,255,0.5)'); g.addColorStop(1, 'rgba(120,150,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H); // 구름 사이로 번지는 푸른 빛
  for (const [cx, cy, s, a] of [[200, 130, 1.8, 0.9], [640, 70, 2.0, 0.85], [1060, 150, 2.1, 0.9], [1480, 90, 1.9, 0.85], [420, 300, 1.4, 0.55], [1250, 330, 1.5, 0.55]]) { // 먹구름
    x.save(); x.globalAlpha = a; x.fillStyle = '#10163b';
    for (const [dx, dy, r] of [[-90, 6, 44], [-40, -12, 56], [20, -20, 64], [80, -4, 52], [120, 10, 38], [0, 14, 56]]) { x.beginPath(); x.arc(cx + dx * s * 0.6, cy + dy * s * 0.6, r * s * 0.6, 0, TAU); x.fill(); }
    x.restore();
  }
  const r = (() => { let v = 7; return () => (v = (v * 16807) % 2147483647) / 2147483647; })();
  zeusBolt(x, 300, 0, 360, 420, r, 3); zeusBolt(x, 900, 0, 860, 470, r, 3.4); zeusBolt(x, 1380, 0, 1310, 380, r, 2.6);
  olympusGate(x, 470, H * 0.6, 0.92);
  olympusGate(x, 1060, H * 0.64, 0.4);
  for (const [cx, cy, s] of [[150, H * 0.66, 1.5], [640, H * 0.7, 1.7], [1180, H * 0.68, 1.6], [1530, H * 0.72, 1.5]]) { // 발밑 구름
    x.save(); x.globalAlpha = 0.9; x.fillStyle = '#232d66';
    for (const [dx, dy, rr] of [[-70, 8, 34], [-30, -8, 44], [18, -16, 50], [64, -2, 40], [96, 10, 28], [0, 14, 46]]) { x.beginPath(); x.arc(cx + dx * s, cy + dy * s, rr * s, 0, TAU); x.fill(); }
    x.restore();
  }
};

EXP_FG.olympus = function () {
  if (fxN(1) > 0) {
    ctx.strokeStyle = 'rgba(180,210,255,0.45)'; ctx.lineWidth = 1.4; // 빗줄기
    ctx.beginPath();
    for (let i = 0, n = fxN(46); i < n; i++) {
      const lf = (G.time * 1.6 + hash01(i * 3.7)) % 1, rx = hash01(i * 1.3) * (W + 200) - 100 - lf * 120, ry = lf * (H + 80) - 40;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 9, ry + 24);
    }
    ctx.stroke();
    const cyc = Math.floor(G.time / 3.4), ph = G.time - cyc * 3.4; // 가끔 번쩍이는 번개 (약하게, 3초 남짓마다)
    if (hash01(cyc * 5.3 + 1) > 0.3 && ph < 0.2) {
      const a = 1 - ph / 0.2, bx = 120 + hash01(cyc * 2.1) * (W - 240);
      ctx.globalAlpha = 0.1 * a; ctx.fillStyle = '#cfe4ff'; ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = a; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      let px = bx, py = 0;
      const seg = []; for (let k = 1; k <= 8; k++) { px += (hash01(cyc * 7 + k) - 0.5) * 80; py = k * H * 0.095; seg.push([px, py]); }
      for (const [col, w] of [['rgba(120,190,255,0.5)', 9], ['#fff', 2.6]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(bx, 0); for (const p of seg) ctx.lineTo(p[0], p[1]); ctx.stroke(); }
      ctx.globalAlpha = 1;
    }
  }
};

/* ---------------------------- 테마 정의 ---------------------------- */
const EXP_THEMES = {
  demon: {
    id: 'demon', name: '마왕의 성', icon: '😈', color: '#ff5252', biome: 'hell',
    place: { battle: '마왕의 복도', elite: '마왕의 방', boss: '마왕과의 대면' },
    foe: { battle: '😈 마계 졸개', elite: '🔥 마왕의 사도', boss: '👹 마왕' },
    foeColor: { battle: '#8e2b2b', elite: '#d50000', boss: '#b71c1c' },
    forced: { elite: ['volcano'], boss: ['circle8'] }, // 항상 3성으로 들고 나옴 (화산 분화 / 8서클 마법)
    cos: {
      battle: [
        { hat: 'horns', eyes: 'glow', paint: 'flamep', wheel: 'redw' },
        { hat: 'horns', eyes: 'angry', emblem: 'skull', cape: 'blackcape', wheel: 'redw' }
      ],
      elite: [{ paint: 'lava', hat: 'horns', eyes: 'glow', emblem: 'skull', barrel: 'flameb', wheel: 'redw', cape: 'flamecape', wings: 'demon', aura: 'flame', trail: 'flame' }],
      boss: [{ paint: 'lava', hat: 'blaze', eyes: 'glow', emblem: 'dragon', barrel: 'flameb', wheel: 'goldw', cape: 'flamecape', wings: 'shadoww', aura: 'inferno', pet: 'dragon', trail: 'ember', boom: 'firework' }]
    }
  }
};
EXP_THEMES.angel = {
  id: 'angel', name: '천사의 신전', icon: '😇', color: '#ffe082', biome: 'heaven',
  place: { battle: '천사의 복도', elite: '천사의 방', boss: '천사와의 대면' },
  foe: { battle: '😇 신전 수호병', elite: '⚔️ 성기사 천사', boss: '👼 대천사' },
  foeColor: { battle: '#7e9bd6', elite: '#f9a825', boss: '#ffd54f' },
  forced: { elite: ['prism'], boss: ['starfall'] }, // 항상 3성 (프리즘탄 / 별의 심판)
  cos: {
    battle: [
      { hat: 'halo', eyes: 'cute', paint: 'snowp', emblem: 'sun', wings: 'angel', wheel: 'goldw' },
      { hat: 'halo', eyes: 'cute', emblem: 'peace', cape: 'ghostcape', wheel: 'sun' }
    ],
    elite: [{ paint: 'glitter', hat: 'halo', eyes: 'starey', emblem: 'sword', barrel: 'goldb', wheel: 'goldw', cape: 'royalcape', wings: 'angel', aura: 'rays', trail: 'stardust', pet: 'angel' }],
    boss: [{ paint: 'gold', hat: 'royal', eyes: 'starey', emblem: 'sun', barrel: 'goldb', wheel: 'goldw', cape: 'starcape', wings: 'crystal', aura: 'holy', pet: 'angel', trail: 'stardust', boom: 'feather' }]
  }
};
EXP_THEMES.zeus = {
  id: 'zeus', name: '제우스의 올림포스', icon: '⚡', color: '#64b5f6', biome: 'olympus',
  place: { battle: '제우스의 복도', elite: '제우스의 방', boss: '제우스와의 대면' },
  foe: { battle: '⚡ 올림포스 병사', elite: '🦅 독수리 사도', boss: '⚡ 제우스' },
  foeColor: { battle: '#5c6bc0', elite: '#29b6f6', boss: '#ffca28' },
  forced: { elite: ['lightning'], boss: ['thor'] }, // 항상 3성 (연쇄 번개 / 뇌신의 망치)
  cos: {
    battle: [
      { hat: 'bolt', eyes: 'angry', paint: 'stripe', emblem: 'bolt', wheel: 'bluew' },
      { hat: 'storm', eyes: 'shades', emblem: 'eagle', cape: 'bluecape', wheel: 'neonw' }
    ],
    elite: [{ paint: 'circuit', hat: 'bolt', eyes: 'shades', emblem: 'eagle', barrel: 'neonb', wheel: 'neonw', cape: 'bluecape', wings: 'neonw', aura: 'thunder', trail: 'lightning', pet: 'orb', boom: 'thunderb' }],
    boss: [{ paint: 'chrome', hat: 'crown', eyes: 'starey', emblem: 'crownem', barrel: 'goldb', wheel: 'goldw', cape: 'starcape', wings: 'neonw', aura: 'thunder', trail: 'lightning', pet: 'orb', boom: 'thunderb' }]
  }
};
EXP_THEMES.atlantis = {
  id: 'atlantis', name: '심해의 아틀란티스', icon: '🔱', color: '#68fff0', biome: 'atlantis',
  place: { battle: '산호의 복도', elite: '심해의 방', boss: '포세이돈과의 대면' },
  foe: { battle: '🐚 심해의 병사', elite: '🌀 심해의 파수꾼', boss: '🔱 해신 포세이돈' },
  foeColor: { battle: '#00a6ba', elite: '#16c9d7', boss: '#12d8b6' },
  forced: { elite: ['spiral'], boss: ['trident'] },
  cos: {
    battle: [{ paint: 'waves', wheel: 'bluew' }, { paint: 'waves', eyes: 'angry', barrel: 'iceb' }],
    elite: [{ paint: 'waves', hat: 'storm', eyes: 'glow', barrel: 'iceb', wheel: 'neonw', cape: 'bluecape', aura: 'bubblea', pet: 'octopus' }],
    boss: [{ paint: 'waves', hat: 'royal', eyes: 'starey', barrel: 'goldb', wheel: 'goldw', cape: 'bluecape', wings: 'crystal', aura: 'waterdrop', pet: 'orb', trail: 'ink' }]
  }
};
EXP_THEMES.pharaoh = {
  id: 'pharaoh', name: '고대 사막', icon: '☀️', color: '#ffc566', biome: 'pharaoh',
  place: { battle: '사암의 복도', elite: '봉인의 방', boss: '파라오와의 대면' },
  foe: { battle: '🏺 사막의 파수병', elite: '⌛ 모래시계 수호자', boss: '☀️ 태양왕 파라오' },
  foeColor: { battle: '#df9742', elite: '#cf5922', boss: '#ffae32' },
  forced: { elite: ['timestop'], boss: ['titan'] },
  cos: {
    battle: [{ paint: 'stripe', barrel: 'copper' }, { eyes: 'angry', emblem: 'sun', wheel: 'redw' }],
    elite: [{ paint: 'gold', eyes: 'glow', hat: 'horns', barrel: 'copper', emblem: 'skull', cape: 'blackcape', aura: 'shadowa' }],
    boss: [{ paint: 'gold', hat: 'crown', eyes: 'glow', emblem: 'sun', barrel: 'rubyb', wheel: 'sun', cape: 'royalcape', wings: 'angel', aura: 'holy', trail: 'coin' }]
  }
};
EXP_THEMES.lunar = {
  id: 'lunar', name: '달의 궁전', icon: '🌙', color: '#e8bcff', biome: 'lunar',
  place: { battle: '은하수 복도', elite: '별빛의 방', boss: '월하 여왕과의 대면' },
  foe: { battle: '✨ 별빛 시종', elite: '🌟 은하의 기사', boss: '🌙 월하 여왕' },
  foeColor: { battle: '#9393f2', elite: '#9562ce', boss: '#c282ed' },
  forced: { elite: ['supernova'], boss: ['eclipse'] },
  cos: {
    battle: [{ paint: 'starsp', emblem: 'moon' }, { eyes: 'cute', wheel: 'bluew', barrel: 'silverb' }],
    elite: [{ paint: 'starsp', hat: 'halo', eyes: 'starey', emblem: 'starem', barrel: 'silverb', cape: 'starcape', aura: 'sparkle', pet: 'star' }],
    boss: [{ paint: 'glitter', hat: 'royal', eyes: 'starey', emblem: 'moon', barrel: 'neonb', wheel: 'neonw', cape: 'starcape', wings: 'fairy', aura: 'circle', pet: 'fairy', trail: 'galaxy' }]
  }
};

// 한 원정 안에서는 재도전과 지도 미리보기도 같은 순서를 공유한다.
function expTheme(idx) {
  const x = G.exp;
  if (!x) return null;
  const cycle = Math.floor(idx / EXP_LEN);
  const order = x.lapTheme || (x.lapTheme = []);
  while (order.length <= cycle) {
    const pool = Object.keys(EXP_THEMES);

    while (pool.length) {
      let pick = Math.floor(Math.random() * pool.length);
      if (pool.length > 1 && pool[pick] === order[order.length - 1]) {
        pick = (pick + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
      }
      order.push(pool.splice(pick, 1)[0]);
    }
  }
  return EXP_THEMES[order[cycle]];
}
// 지금 치르는 전투의 배경(없으면 null → 평소처럼 무작위)
function expThemeBiome() {
  const x = G.exp;
  if (!x || x.phase !== 'fight') return null;
  const t = expTheme(x.node);
  return t ? t.biome : null;
}
const expPlaceName = (type, idx) => { const t = expTheme(idx); return (t && t.place[type]) || EXP_TYPE[type].name; };

// 엘리트·보스의 지정 카드는 3장(= 3성)으로 맞춤
function expThemeDeck(deck, type, idx) {
  const t = expTheme(idx), ids = t && t.forced[type];
  if (!ids) return deck;
  for (const id of ids) {
    for (let i = deck.length - 1; i >= 0; i--) if (deck[i] === id) deck.splice(i, 1);
    deck.push(id, id, id);
  }
  return deck;
}
// 테마 착장 (엘리트·보스는 고정, 일반 적은 단계에 따라 두 모양을 번갈아)
function expThemeCos(type, idx) {
  const t = expTheme(idx), list = t && t.cos[type];
  return list ? list[idx % list.length] : null;
}
