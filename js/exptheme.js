'use strict';

/* ============================================================
   🗡️ 원정 테마 — 바퀴마다 분위기가 바뀜
   1바퀴 마왕 · 2바퀴 천사 · 3바퀴 제우스 · 4바퀴부터는 만든 테마 중 무작위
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
  sky: ['#4fb4f2', '#8fd0fb', '#d4eeff', '#fff2c2'],
  mtn: ['#cfe4fb', '#b6d3f3'],
  dirt: ['#eef1ff', '#d3daf4', '#b3bee4'],
  crust: ['#b8993a', '#ffe07a', '#fffbe0'],
  debris: ['#eef1ff', '#ffe07a', '#d3daf4', '#b3bee4'],
  speedMult: 1.0, fuelMult: 1.0, slide: 0
};

function heavenCloud(x, cx, cy, s, a) {
  x.save(); x.globalAlpha = a; x.fillStyle = '#fff';
  for (const [dx, dy, r] of [[-70, 8, 34], [-30, -8, 44], [18, -16, 50], [64, -2, 40], [96, 10, 28], [0, 14, 46]]) { x.beginPath(); x.arc(cx + dx * s, cy + dy * s, r * s, 0, TAU); x.fill(); }
  x.fillStyle = 'rgba(190,214,245,0.55)'; x.beginPath(); x.ellipse(cx + 14 * s, cy + 34 * s, 118 * s, 16 * s, 0, 0, TAU); x.fill(); // 구름 밑면 그림자
  x.restore();
}

function heavenTemple(x, cx, base, s) { // 떠 있는 대리석 신전
  x.save(); x.translate(cx, base); x.scale(s, s);
  x.fillStyle = '#7e8bb0'; // 섬 아래 바위
  x.beginPath(); x.moveTo(-190, 0); x.quadraticCurveTo(-120, 110, -20, 190); x.quadraticCurveTo(60, 120, 190, 0); x.closePath(); x.fill();
  x.fillStyle = '#a9c88a'; x.beginPath(); x.ellipse(0, 0, 196, 20, 0, 0, TAU); x.fill(); // 잔디 윗면
  x.fillStyle = '#f3f5ff'; x.fillRect(-150, -18, 300, 18); x.fillRect(-160, -30, 320, 12); // 계단
  const col = cxx => { x.fillStyle = '#f7f8ff'; x.fillRect(cxx - 12, -170, 24, 140); x.fillStyle = 'rgba(160,172,210,0.55)'; for (const k of [-6, 0, 6]) x.fillRect(cxx + k - 1, -168, 2, 136); x.fillStyle = '#fff'; x.fillRect(cxx - 17, -178, 34, 10); x.fillRect(cxx - 17, -34, 34, 8); };
  for (const px of [-120, -60, 0, 60, 120]) col(px);
  x.fillStyle = '#f3f5ff'; x.fillRect(-146, -196, 292, 22); // 들보
  x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(-160, -196); x.lineTo(0, -272); x.lineTo(160, -196); x.closePath(); x.fill(); // 박공
  x.fillStyle = '#ffe07a'; x.beginPath(); x.arc(0, -226, 15, 0, TAU); x.fill(); // 금빛 문장
  x.strokeStyle = 'rgba(255,224,122,0.9)'; x.lineWidth = 2; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; x.beginPath(); x.moveTo(Math.cos(a) * 19, -226 + Math.sin(a) * 19); x.lineTo(Math.cos(a) * 28, -226 + Math.sin(a) * 28); x.stroke(); }
  x.restore();
}

EXP_ART.heaven = function (x) {
  const sx = 1180, sy = 190;
  let g = x.createRadialGradient(sx, sy, 20, sx, sy, 380);
  g.addColorStop(0, 'rgba(255,252,220,0.95)'); g.addColorStop(0.25, 'rgba(255,236,160,0.5)'); g.addColorStop(1, 'rgba(255,236,160,0)');
  x.fillStyle = g; x.beginPath(); x.arc(sx, sy, 380, 0, TAU); x.fill();
  x.save(); x.translate(sx, sy); x.fillStyle = 'rgba(255,248,200,0.22)'; // 햇살
  for (let i = 0; i < 18; i++) { x.rotate(TAU / 18); x.beginPath(); x.moveTo(60, -9); x.lineTo(560, -26); x.lineTo(560, 26); x.lineTo(60, 9); x.closePath(); x.fill(); }
  x.restore();
  x.fillStyle = '#fffbe3'; x.beginPath(); x.arc(sx, sy, 62, 0, TAU); x.fill();
  x.strokeStyle = 'rgba(255,230,140,0.9)'; x.lineWidth = 4; x.beginPath(); x.arc(sx, sy, 74, 0, TAU); x.stroke();
  heavenCloud(x, 220, 250, 1.1, 0.7); heavenCloud(x, 760, 170, 0.8, 0.6); heavenCloud(x, 1420, 360, 1.2, 0.75); heavenCloud(x, 1000, 400, 0.9, 0.6);
  heavenTemple(x, 400, H * 0.58, 0.95);
  heavenTemple(x, 1030, H * 0.62, 0.42);
  heavenCloud(x, 120, H * 0.66, 1.5, 0.9); heavenCloud(x, 620, H * 0.7, 1.7, 0.9); heavenCloud(x, 1150, H * 0.68, 1.6, 0.9); heavenCloud(x, 1520, H * 0.72, 1.5, 0.9);
};

EXP_FG.heaven = function () {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.5);
  g.addColorStop(0, 'rgba(255,244,190,0.14)'); g.addColorStop(1, 'rgba(255,244,190,0)');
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

/* ---------------------------- 테마 정의 ---------------------------- */
const EXP_THEMES = {
  demon: {
    id: 'demon', name: '마왕의 성', icon: '😈', color: '#ff5252', biome: 'hell',
    place: { battle: '마왕의 복도', elite: '마왕의 방', boss: '마왕과의 대면' },
    foe: { battle: '😈 마계 졸개', elite: '🔥 마왕의 사도', boss: '👹 마왕' },
    foeColor: { battle: '#8e2b2b', elite: '#d50000', boss: '#b71c1c' },
    forced: { elite: ['eruption'], boss: ['circle8'] }, // 항상 3성으로 들고 나옴 (대분화 / 8서클 마법)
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
  forced: { elite: ['excalibur'], boss: ['starfall'] }, // 항상 3성 (성검 강림 / 별의 심판)
  cos: {
    battle: [
      { hat: 'halo', eyes: 'cute', paint: 'snowp', emblem: 'sun', wings: 'angel', wheel: 'goldw' },
      { hat: 'halo', eyes: 'cute', emblem: 'peace', cape: 'ghostcape', wheel: 'sun' }
    ],
    elite: [{ paint: 'glitter', hat: 'halo', eyes: 'starey', emblem: 'sword', barrel: 'goldb', wheel: 'goldw', cape: 'royalcape', wings: 'angel', aura: 'rays', trail: 'stardust', pet: 'angel' }],
    boss: [{ paint: 'gold', hat: 'royal', eyes: 'starey', emblem: 'sun', barrel: 'goldb', wheel: 'goldw', cape: 'starcape', wings: 'crystal', aura: 'holy', pet: 'angel', trail: 'stardust', boom: 'feather' }]
  }
};
const EXP_THEME_ORDER = ['demon', 'angel', 'zeus']; // 1·2·3바퀴. 아직 없는 테마는 건너뜀(기본 모습)

// 바퀴(= idx 칸이 속한 바퀴)에 맞는 테마. 4바퀴부터는 바퀴마다 무작위로 정해서 기억
function expTheme(idx) {
  const cyc = Math.floor(idx / EXP_LEN), x = G.exp;
  if (cyc < EXP_THEME_ORDER.length) return EXP_THEMES[EXP_THEME_ORDER[cyc]] || null;
  if (!x) return null;
  x.lapTheme = x.lapTheme || {};
  if (!x.lapTheme[cyc]) { const ks = Object.keys(EXP_THEMES); x.lapTheme[cyc] = ks[(Math.random() * ks.length) | 0]; }
  return EXP_THEMES[x.lapTheme[cyc]];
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
