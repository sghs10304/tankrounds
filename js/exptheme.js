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
