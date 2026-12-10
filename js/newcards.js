'use strict';

/* ============================================================
   카드 개편: 팡팡 터지는 새 카드 7장 + 새 전설 4장
   ============================================================ */

const ringAt = (x, y, max, color, life = 0.4) => G.rings.push({ x, y, max, t: 0, life, color });
// 정해진 자리에서 시간차로 터지는 폭발 (y 를 주면 공중 폭발)
function boomLater(owner, t, x, damage, radius, y) {
  const chainBoom = { x: clamp(x, 20, WW - 20), damage, radius };
  if (y !== undefined) { chainBoom.y = y; chainBoom.noCarve = true; }
  G.pending.push({ t, owner, chainBoom });
}

/* ---------------------------- 일반 · 희귀 · 영웅 ---------------------------- */
function hookLineBomb(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.linebomb;
  for (let i = 1; i <= 2 + lv; i++) {
    for (const side of [-1, 1]) boomLater(owner, i * 0.075, ctx_.x + side * i * 54, 7 + lv * 2, 38);
  }
}

// 날아간 시간만큼 눈덩이가 커짐 (폭발 범위 최대 약 1.7배 + 중첩당 0.15배, 피해는 그 60%만큼)
function hookSnowball(s, dt, owner) {
  if (s.child) return;
  const lv = owner.stats.snowball;
  if (!s.snow) s.snow = { t: 0, r: s.r, radius: s.radius, damage: s.damage };
  const b = s.snow;
  b.t += dt;
  const k = Math.min(1 + b.t * (0.28 + 0.1 * lv), 1.7 + lv * 0.15);
  s.radius = b.radius * k; s.damage = b.damage * (1 + (k - 1) * 0.6); s.r = b.r * Math.min(k, 1.6);
  s.icon = '⛄'; s.iconSize = 20 * Math.min(k, 2);
}
// 착탄 자리에 거대한 한라봉이 떨어지고, 조각이 튀어 오름
function hookHallabong(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.hallabong, n = 2 + lv;
  G.pending.push({
    t: 0.55, owner,
    custom: { x: ctx_.x, y: Math.max(110, ctx_.y - 260), vx: 0, vy: 520, damage: 12 + lv * 5, radius: 52 + lv * 6, icon: '🍊', size: 76, r: 14 }
  });
  for (let i = 0; i < n; i++) {
    G.shells.push(makeShell(owner, ctx_.x, ctx_.y - 14, (i - (n - 1) / 2) * 120 + rand(-25, 25), rand(-330, -240), {
      r: 6, damage: 5, radius: 30, child: true, apex: true, age: 0.3, hops: 1, icon: '🍊'
    }));
  }
  toast(ctx_.x, ctx_.y - 70, '🍊 한라봉 투하!', '#ffb74d');
  Sfx.pop();
}
function hookPopcorn(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.popcorn, count = 5 + lv * 2;
  for (let i = 0; i < count; i++) {
    G.shells.push(makeShell(owner, ctx_.x, ctx_.y - 16, rand(-230, 230), rand(-360, -140), {
      r: 6, damage: 4 + lv, radius: 28, child: true, apex: true, age: 0.3, hops: 1, icon: '🍿'
    }));
  }
  toast(ctx_.x, ctx_.y - 60, '🍿 팝! 팝팝!', '#fff59d');
  Sfx.pop();
}

function hookEcho(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.echo;
  for (let i = 1; i <= 1 + lv; i++) {
    const r = ctx_.radius * (1 + 0.2 * i);
    boomLater(owner, 0.28 * i, ctx_.x, 8 + lv * 3 + i * 2, r);
  }
  ringAt(ctx_.x, ctx_.y, ctx_.radius * 2.8, '255,64,129', 0.8);
}

function hookCarpet(s, dt, owner) {
  if (s.child || s.age < 0.3) return;
  const lv = owner.stats.carpet;
  // 탄이 여러 발이면 한 발이 뿌리는 개수는 줄어듦
  const max = Math.max(2, Math.round((4 + lv * 2) * (s.k || 1)));
  s.carpetN = s.carpetN || 0;
  s.carpetT = (s.carpetT || 0) + dt;
  if (s.carpetN >= max || s.carpetT < 0.15) return;
  s.carpetT = 0; s.carpetN++;
  G.shells.push(makeShell(owner, s.x, s.y + 6, s.vx * 0.2, 90, {
    r: 3.5, damage: 5 + lv * 2, radius: 27, child: true, apex: true, age: 0.3, bouncesLeft: 0, icon: '🧨', iconSize: 18
  }));
}

function hookPineapple(s, dt, owner) {
  if (s.child || s.pined || s.age < 0.35 || s.vy < -40) return;
  const lv = owner.stats.pineapple;
  const e = enemyTank(owner, s.x, s.y);
  if (!e || Math.abs(e.x - s.x) > 150 + lv * 25 || e.y - s.y < 45 || e.y - s.y > 480) return;
  s.pined = true;
  const count = Math.max(4, Math.round((7 + lv * 2) * Math.sqrt(s.k || 1)));
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1) - 0.5;
    G.shells.push(makeShell(owner, s.x, s.y, s.vx * 0.35 + f * 420 + (e.x - s.x) * 0.7, rand(-150, 60), {
      r: 4.5, damage: 4 + lv, radius: 27, child: true, apex: true, age: 0.3, bouncesLeft: 0, icon: '🍍', iconSize: 19
    }));
  }
  ringAt(s.x, s.y, 85, '255,214,0');
  burst(s.x, s.y, 20, { colors: ['#ffd600', '#8bc34a', '#ffffff'], speed: 330, life: 0.6, size: 3.5, kind: 'spark' });
  Sfx.pop();
}

function hookSupernova(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.supernova, rays = 5 + lv;
  for (const [dist, delay] of [[82, 0.14], [158, 0.36]]) {
    for (let i = 0; i < rays; i++) {
      const a = -Math.PI / 2 + i * TAU / rays + (dist > 100 ? Math.PI / rays : 0);
      boomLater(owner, delay + i * 0.012, ctx_.x + Math.cos(a) * dist, 6 + lv * 2, 36, ctx_.y - 16 + Math.sin(a) * dist);
    }
  }
  ringAt(ctx_.x, ctx_.y, 230, '255,241,118', 0.6);
  G.screenFlash = Math.max(G.screenFlash, 0.3);
}

function hookTesla(s, dt, owner) {
  if (s.child) return;
  const lv = owner.stats.tesla, range = 120 + lv * 30 + (owner.stats.synStorm ? 60 : 0);
  s.zapped = s.zapped || {};
  for (const e of hostileTanks(owner)) {
    if (s.zapped[e.id] || Math.hypot(e.x - s.x, e.y - 15 - s.y) > range) continue;
    s.zapped[e.id] = true;
    for (let k = 0; k < 3; k++) G.lightnings.push({ x0: s.x, y0: s.y, x1: e.x + fxRand(-12, 12), y1: e.y - 16, t: 0, life: 0.3 + k * 0.08 });
    damageTank(e, 9 + lv * 6, '#18ffff', owner);
    Sfx.lightning();
  }
}

/* ---------------------------- 전설 공통 ---------------------------- */
function legendCard(type, setup) {
  return (ctx_, owner) => {
    if (!legendOnce(ctx_, type)) return;
    spawnLegend(type, ctx_, owner, owner.stats[type], setup ? setup(ctx_, owner) : {});
    legendCutin(owner, type);
  };
}
const enemyDir = (ctx_, owner) => {
  const e = enemyTank(owner, ctx_.x, ctx_.y);
  return e && Math.abs(e.x - ctx_.x) > 6 ? Math.sign(e.x - ctx_.x) : dirToEnemy(owner, ctx_.x);
};
const hookJets = legendCard('jets', (c, o) => ({ dir: dirToEnemy(o, c.x), hits: {} }));
const hookThor = legendCard('thor', () => ({ hits: {} }));
const hookEruption = legendCard('eruption', (c, o) => ({ dir: enemyDir(c, o) }));
const hookMissiles = legendCard('missiles', (c, o) => {
  const foe = enemyTank(o, c.x, c.y);
  const lock = foe && Math.hypot(foe.x - c.x, foe.y - c.y) < 430 ? foe : null;
  const paths = [];
  for (let i = 0; i < MISSILE_N; i++) {
    const side = i % 2 ? 1 : -1;
    paths.push({
      sx: c.x + side * rand(420, 760), sy: rand(-80, 260), bx: c.x + side * rand(-120, 420), by: rand(-220, 120),
      off: rand(-26, 26), spread: (i - (MISSILE_N - 1) / 2) * 34
    });
  }
  return { paths, lock };
});
const hookAngel = (ctx_, owner) => {
  if (!legendOnce(ctx_, 'angel')) return;
  spawnLegend('halo', ctx_, owner, owner.stats.angel);
};

/* ---------------------------- 전투기 편대: 3대가 지나가며 융단폭격 ---------------------------- */
const JET_SPEED = 1500, JET_BOMBS = 13, BOMB_FALL = 0.42, JET_FINAL = 1.65;
const jetX = (f, i) => f.x + f.dir * (-1050 - i * 150 + f.t * JET_SPEED);
const jetY = (f, i) => Math.max(150, f.y - 400) + (i === 1 ? -52 : i === 2 ? 40 : 0);
const bombX = (f, k) => clamp(f.x + f.dir * (k - (JET_BOMBS - 1) / 2) * 52, 14, WW - 14);
// k번째 폭탄은 선두기가 폭탄 지점 조금 앞을 지날 때 떨어짐
const bombStart = (f, k) => (1050 - 90 + (k - (JET_BOMBS - 1) / 2) * 52) / JET_SPEED + (k % 3) * 0.07;

function updateJets(f) {
  if (once(f, 'roar')) { Sfx.airstrike(); Sfx.siren(); }
  for (let k = 0; k < JET_BOMBS; k++) {
    if (f.t < bombStart(f, k) + BOMB_FALL || !once(f, 'b' + k)) continue;
    const x = bombX(f, k), y = groundAt(x);
    for (const e of within(f.owner, x, y, 42)) {
      f.hits[e.id] = (f.hits[e.id] || 0) + 1;
      if (f.hits[e.id] <= 3) legendHit(f.owner, e, 0.09, f.lv, '#ff8a65');
    }
    crater(x, y, 38 + f.lv * 3, k % 3 !== 0);
  }
  if (f.t >= JET_FINAL && once(f, 'final')) {
    const y = groundAt(f.x);
    for (const e of within(f.owner, f.x, y, 105 + f.lv * 12)) legendHit(f.owner, e, 0.34, f.lv, '#ff3d00');
    crater(f.x, y, 105 + f.lv * 12);
    startNukeFx(f.x, y, 0.4);
    G.screenFlash = 0.7; G.shake = Math.max(G.shake, 34); Sfx.nuke();
  }
  return f.t < JET_FINAL + 0.6;
}
function drawJetShape(x, y, dir, scale = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * scale, scale);
  const fl = 1 + Math.sin(G.time * 70 + x * 0.03) * 0.18;
  // 애프터버너 불꽃
  ctx.globalCompositeOperation = 'lighter';
  for (const [len, h, col] of [[110, 9, 'rgba(255,111,0,0.55)'], [70, 6, 'rgba(255,214,64,0.8)'], [38, 3.4, 'rgba(255,255,255,0.95)']]) {
    const g = ctx.createLinearGradient(-46, 0, -46 - len * fl, 0); g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-46, -h); ctx.lineTo(-46 - len * fl, 0); ctx.lineTo(-46, h); ctx.closePath(); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  const poly = (pts, col, stroke) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath(); ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.2; ctx.stroke(); } };
  // 먼 쪽 날개 · 먼 쪽 수직꼬리
  poly([[-4, -3], [-40, -40], [-24, -40], [22, -6]], '#455a64');
  poly([[-26, -6], [-50, -40], [-36, -40], [-12, -8]], '#546e7a');
  // 꼬리 수평날개
  poly([[-34, 3], [-56, 20], [-44, 20], [-20, 6]], '#607d8b');
  // 동체
  const fg = ctx.createLinearGradient(0, -14, 0, 14); fg.addColorStop(0, '#eceff1'); fg.addColorStop(0.5, '#b0bec5'); fg.addColorStop(1, '#78909c');
  ctx.fillStyle = fg; ctx.beginPath();
  ctx.moveTo(84, 2); ctx.quadraticCurveTo(52, -10, 20, -12); ctx.lineTo(-40, -10); ctx.lineTo(-48, -6); ctx.lineTo(-48, 6); ctx.lineTo(-38, 11); ctx.lineTo(24, 12); ctx.quadraticCurveTo(56, 10, 84, 2); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#546e7a'; ctx.lineWidth = 1.5; ctx.stroke();
  // 노즐
  poly([[-44, -7], [-52, -5], [-52, 5], [-44, 7]], '#263238');
  // 가까운 쪽 날개 (델타) + 표식
  poly([[10, 4], [-34, 44], [-18, 44], [32, 8]], '#78909c', '#37474f');
  poly([[6, 6], [-24, 34], [-16, 34], [20, 8]], '#90a4ae');
  ctx.fillStyle = '#ff5252'; ctx.fillRect(-22, 36, 6, 4);
  // 공기흡입구 · 미사일
  poly([[34, 8], [18, 14], [34, 14]], '#37474f');
  poly([[4, 24], [-14, 24], [-16, 27], [6, 27]], '#eceff1'); poly([[4, 24], [10, 25.5], [4, 27]], '#ff5252');
  // 가까운 쪽 수직꼬리
  poly([[-14, -8], [-40, -46], [-26, -46], [6, -10]], '#78909c', '#37474f');
  ctx.fillStyle = '#ffca28'; ctx.fillRect(-34, -38, 9, 4);
  // 캐노피
  const cg = ctx.createLinearGradient(0, -16, 0, -2); cg.addColorStop(0, '#e0f7fa'); cg.addColorStop(1, '#0288d1');
  ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(52, -6); ctx.quadraticCurveTo(38, -20, 14, -12); ctx.lineTo(18, -5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.ellipse(34, -11, 8, 2, -0.3, 0, TAU); ctx.fill();
  ctx.restore();
}
// 폭탄 모양 (원점 = 몸통 중심, 기본은 오른쪽을 향함)
function drawBombShape(x, y, ang, sc) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc);
  ctx.fillStyle = '#546e7a'; ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(-26, -11); ctx.lineTo(-18, -11); ctx.lineTo(-8, 0); ctx.lineTo(-18, 11); ctx.lineTo(-26, 11); ctx.closePath(); ctx.fill();
  const g = ctx.createLinearGradient(0, -9, 0, 9); g.addColorStop(0, '#78909c'); g.addColorStop(0.45, '#37474f'); g.addColorStop(1, '#1c262b');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(22, 0); ctx.quadraticCurveTo(16, -9, 0, -9); ctx.lineTo(-16, -6); ctx.lineTo(-16, 6); ctx.lineTo(0, 9); ctx.quadraticCurveTo(16, 9, 22, 0); ctx.fill();
  ctx.fillStyle = '#ffd54f'; ctx.fillRect(-2, -9, 4, 18); ctx.fillStyle = '#ff5252'; ctx.beginPath(); ctx.arc(18, 0, 2.5, 0, TAU); ctx.fill();
  ctx.restore();
}
function drawJets(f) {
  ctx.save();
  // 폭격 경로 경고선 + 비행운
  if (f.t < 0.9) {
    ctx.strokeStyle = `rgba(255,171,64,${0.35 + 0.35 * Math.sin(f.t * 22) ** 2})`; ctx.lineWidth = 3; ctx.setLineDash([14, 10]); ctx.beginPath();
    for (let k = 0; k < JET_BOMBS; k++) { const bx = bombX(f, k); ctx.lineTo(bx, groundAt(bx) - 10); }
    ctx.stroke(); ctx.setLineDash([]);
  }
  for (let i = 0; i < 3; i++) {
    const jx = jetX(f, i), jy = jetY(f, i);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    for (let c = 1; c <= fxN(16); c++) { const tx = jx - f.dir * (c * 34 + 40), r = 5 + c * 1.5; ctx.globalAlpha = 0.5 * (1 - c / 17); ctx.beginPath(); ctx.arc(tx, jy + Math.sin(c * 1.7 + i) * 3, r, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 3; i++) drawJetShape(jetX(f, i), jetY(f, i), f.dir, 1.25);
  for (let k = 0; k < JET_BOMBS; k++) {
    const t0 = bombStart(f, k), q = (f.t - t0) / BOMB_FALL;
    const bx = bombX(f, k), by = groundAt(bx);
    if (q >= 0 && q < 1) {
      const x = bx - f.dir * 90 * (1 - q), y = lerp(jetY(f, k % 3), by, q * q);
      drawBombShape(x, y, Math.atan2(2 * q * (by - jetY(f, k % 3)), f.dir * 90 * 1) * 0 + f.dir * (0.5 + q * 0.9), 1);
    } else if (q >= 1 && q < 1.8) { // 착탄 불덩이
      const w = (q - 1) / 0.8; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - w;
      const g = ctx.createRadialGradient(bx, by - 10, 2, bx, by - 10, 46 + w * 34); g.addColorStop(0, '#fffde7'); g.addColorStop(0.4, '#ffab00'); g.addColorStop(1, 'rgba(255,61,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by - 10, 46 + w * 34, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
  }
  if (f.t < JET_FINAL) {
    const q = clamp((f.t - JET_FINAL + 0.6) / 0.6, 0, 1);
    if (q > 0) drawBombShape(f.x, lerp(Math.max(80, f.y - 520), groundAt(f.x), q * q), Math.PI / 2, 2.4);
  }
  ctx.restore();
}

/* ---------------------------- 뇌신의 망치 ---------------------------- */
const HAMMER_HIT = 1.0, BOLT_GAP = 0.11;
const BOLTS = [-85, 85, -170, 170, -255, 255];
function updateThor(f) {
  if (once(f, 'sky')) Sfx.siren();
  if (f.t < HAMMER_HIT) return true;
  if (once(f, 'slam')) {
    const y = groundAt(f.x);
    for (const e of within(f.owner, f.x, y, 105 + f.lv * 12)) legendHit(f.owner, e, 0.38, f.lv, '#80d8ff');
    crater(f.x, y, 92 + f.lv * 10);
    G.screenFlash = 0.8; G.shake = Math.max(G.shake, 40); Sfx.lightning(); Sfx.nuke();
  }
  BOLTS.forEach((off, i) => {
    if (f.t < HAMMER_HIT + 0.18 + i * BOLT_GAP || !once(f, 'bolt' + i)) return;
    const x = clamp(f.x + off, 14, WW - 14), y = groundAt(x);
    for (let k = 0; k < 3; k++) G.lightnings.push({ x0: x + fxRand(-40, 40), y0: y - 720, x1: x, y1: y, t: 0, life: 0.28 + k * 0.07 });
    for (const e of within(f.owner, x, y, 62)) {
      f.hits[e.id] = (f.hits[e.id] || 0) + 1;
      if (f.hits[e.id] <= 2) legendHit(f.owner, e, 0.11, f.lv, '#18ffff');
    }
    crater(x, y, 40, true);
    Sfx.lightning(); G.shake = Math.max(G.shake, 18); G.screenFlash = Math.max(G.screenFlash, 0.3);
  });
  return f.t < HAMMER_HIT + 1.25;
}
function drawThor(f) {
  const out = clamp((f.t - HAMMER_HIT - 0.55) / 0.5, 0, 1);
  const q = clamp((f.t - 0.45) / (HAMMER_HIT - 0.45), 0, 1);
  const y = lerp(Math.max(40, f.y - 560), f.y - 62, q * q * q);
  const post = f.t - HAMMER_HIT, sky = (f.t < HAMMER_HIT ? Math.min(1, f.t / 0.4) : clamp(1 - post / 1.2, 0, 1));
  ctx.save();
  // 먹구름과 어두워진 하늘
  ctx.fillStyle = `rgba(8,14,40,${0.5 * sky})`; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000);
  ctx.fillStyle = `rgba(38,50,82,${0.85 * sky})`;
  for (let i = 0; i < fxN(16); i++) { const cx = f.x - 640 + i * 85, cy = 34 + Math.sin(f.t * 1.6 + i) * 10 + (i % 3) * 16; ctx.beginPath(); ctx.arc(cx, cy, 70 + (i % 4) * 14, 0, TAU); ctx.fill(); }
  // 구름 속 번쩍임
  if (Math.sin(f.t * 17) > 0.6) { ctx.fillStyle = `rgba(160,220,255,${0.22 * sky})`; ctx.fillRect(f.x - 600, 0, 1200, 150); }
  // 낙하 궤적의 전기
  ctx.globalAlpha = (1 - out) * clamp(f.t / 0.3, 0, 1);
  if (f.t < HAMMER_HIT && q > 0) {
    ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(128,216,255,0.6)'; ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); let px = f.x, py = y - 240; ctx.moveTo(px, py); for (let j = 1; j <= 6; j++) { px = f.x + (hash01(i * 11 + j + Math.floor(f.t * 30)) - 0.5) * 120; py -= 70; ctx.lineTo(px, py); } ctx.stroke(); }
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.translate(f.x, y);
  mjolnirShape(1.0, f.t);
  // 번개 호
  ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const a0 = hash01(i * 5 + Math.floor(f.t * 22)) * TAU, a1 = a0 + 0.9, r = 120;
    ctx.strokeStyle = i % 2 ? '#e1f5fe' : '#40c4ff'; ctx.beginPath(); ctx.moveTo(Math.cos(a0) * 100, Math.sin(a0) * 60);
    ctx.lineTo(Math.cos((a0 + a1) / 2) * (r + 24), Math.sin((a0 + a1) / 2) * (r * 0.62 + 14)); ctx.lineTo(Math.cos(a1) * 100, Math.sin(a1) * 60); ctx.stroke();
  }
  ctx.restore();
  // 내리친 뒤 번지는 충격 고리
  if (post > 0 && post < 0.9) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const k = 1 - post / 0.9;
    ctx.strokeStyle = `rgba(128,216,255,${k})`; ctx.lineWidth = 8 * k + 1; ctx.beginPath(); ctx.ellipse(f.x, f.y, 50 + post * 650, 14 + post * 90, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${k})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(f.x, f.y, 30 + post * 480, 8 + post * 60, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
}

/* ---------------------------- 대분화: 적 쪽으로 불기둥이 연달아 솟음 ---------------------------- */
const ERUPT_N = 8, ERUPT_START = 0.45, ERUPT_GAP = 0.13;
const pillarX = (f, i) => clamp(f.x + f.dir * (i - 1) * 74, 14, WW - 14);
function updateEruption(f) {
  if (f.t < ERUPT_START) { G.shake = Math.max(G.shake, 5 + f.t * 12); if (once(f, 'rumble')) Sfx.drill(); return true; }
  for (let i = 0; i < ERUPT_N; i++) {
    if (f.t < ERUPT_START + i * ERUPT_GAP || !once(f, 'p' + i)) continue;
    const x = pillarX(f, i), y = groundAt(x);
    if (i === 0) for (const e of within(f.owner, f.x, groundAt(f.x), 95 + f.lv * 10)) legendHit(f.owner, e, 0.12, f.lv, '#ffab40');
    for (const e of legendFoes(f.owner)) {
      if (e === f.owner && Math.abs(e.x - f.x) > SELF_REACH) continue;
      if (Math.abs(e.x - x) > 52 + 18 * e.stats.tankScale || !once(f, 'hit' + e.id)) continue;
      legendHit(f.owner, e, 0.48, f.lv, '#ff3d00');
      launch(e, f.dir * 140, -640);
    }
    crater(x, y, 46 + f.lv * 4, i % 2 === 1);
    f.ys = f.ys || []; f.ys[i] = y;
    burst(x, y - 20, 18, { colors: ['#ff3d00', '#ff9100', '#ffea00'], speed: 560, life: 0.9, size: 5, spread: 1.2, kind: 'spark' });
    G.shake = Math.max(G.shake, 22);
  }
  return f.t < ERUPT_START + ERUPT_N * ERUPT_GAP + 0.5;
}
function drawEruption(f) {
  const END = ERUPT_START + ERUPT_N * ERUPT_GAP + 0.5;
  const nb = fxN(6);
  ctx.save();
  // 1) 지면 균열·용암 웅덩이 (예고 + 여운)
  ctx.globalCompositeOperation = 'lighter';
  const prep = clamp(f.t / ERUPT_START, 0, 1);
  for (let i = 0; i < ERUPT_N; i++) {
    const age = f.t - ERUPT_START - i * ERUPT_GAP;
    const x = pillarX(f, i), gy = (f.ys && f.ys[i]) || groundAt(x);
    const pulse = 0.55 + 0.45 * Math.sin(f.t * 26 + i * 1.7);
    if (age < 0) {
      ctx.strokeStyle = `rgba(255,${110 + (pulse * 90) | 0},20,${0.75 * prep})`; ctx.lineWidth = 3 + prep * 2; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(x - 46, gy + 2);
      for (let k = 1; k <= 6; k++) ctx.lineTo(x - 46 + k * 15.3, gy + 2 + (hash01(i * 11 + k) - 0.5) * 12);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,90,20,${(0.18 + 0.22 * pulse) * prep})`;
      ctx.beginPath(); ctx.ellipse(x, gy, 40, 9, 0, 0, TAU); ctx.fill();
    } else {
      const pool = clamp((END - f.t) / 0.7, 0, 1) * (0.55 + 0.25 * pulse);
      const g = ctx.createRadialGradient(x, gy, 4, x, gy, 74);
      g.addColorStop(0, `rgba(255,230,140,${pool})`); g.addColorStop(0.45, `rgba(255,110,20,${pool * 0.7})`); g.addColorStop(1, 'rgba(255,60,0,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, gy, 74, 17, 0, 0, TAU); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  // 2) 기둥 위쪽에 퍼지는 검은 연기
  for (let i = 0; i < ERUPT_N; i++) {
    const age = f.t - ERUPT_START - i * ERUPT_GAP;
    if (age < 0.1 || age > 1.1) continue;
    const x = pillarX(f, i), gy = (f.ys && f.ys[i]) || groundAt(x), tall = 330 + (i % 3) * 70;
    for (let k = 0; k < 4; k++) {
      const u = age - 0.1 + k * 0.04, r = 26 + u * 70 + k * 7;
      ctx.fillStyle = `rgba(${48 + k * 6},${28 + k * 4},${22},${clamp(0.5 - age * 0.38, 0, 0.5)})`;
      ctx.beginPath(); ctx.arc(x + (hash01(i * 5 + k) - 0.5) * 60 + f.dir * age * 36, gy - tall * 0.8 - u * 90 - k * 14, r, 0, TAU); ctx.fill();
    }
  }
  // 3) 불기둥 본체 + 화산탄
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < ERUPT_N; i++) {
    const age = f.t - ERUPT_START - i * ERUPT_GAP;
    if (age < 0 || age > 0.6) continue;
    const x = pillarX(f, i), y = (f.ys && f.ys[i]) || groundAt(x);
    const rise = 1 - (1 - Math.min(1, age / 0.14)) ** 2, tall = (330 + (i % 3) * 70) * rise;
    const fade = clamp((0.6 - age) / 0.3, 0, 1);
    ctx.globalAlpha = fade;
    for (const [w, col] of [[104, 'rgba(255,61,0,0.42)'], [62, 'rgba(255,128,0,0.7)'], [28, 'rgba(255,240,170,0.95)']]) {
      const sway = k => Math.sin(f.t * (31 + k * 3) + i * 2 + k) * w * 0.14;
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - w / 2, y + 20);
      for (let k = 1; k <= 6; k++) { const u = k / 6; ctx.lineTo(x - (w / 2) * (1 - u * u * 0.85) + sway(k), y + 20 - (tall + 20) * u); }
      ctx.lineTo(x + sway(7), y - tall - 24 - Math.sin(f.t * 40 + i) * 12);
      for (let k = 6; k >= 1; k--) { const u = k / 6; ctx.lineTo(x + (w / 2) * (1 - u * u * 0.85) + sway(k + 3), y + 20 - (tall + 20) * u); }
      ctx.lineTo(x + w / 2, y + 20); ctx.fill();
    }
    // 밑동 충격 번쩍
    if (age < 0.18) {
      ctx.fillStyle = `rgba(255,236,170,${(1 - age / 0.18) * 0.8})`;
      ctx.beginPath(); ctx.ellipse(x, y, 40 + age * 260, 12 + age * 60, 0, 0, TAU); ctx.fill();
    }
    // 화산탄: 포물선으로 튀어 오르며 꼬리를 남긴다
    for (let j = 0; j < nb; j++) {
      const sd = i * 13 + j, vx = (hash01(sd) - 0.5) * 420, vy = -(520 + hash01(sd + 3) * 420);
      for (let k = 4; k >= 0; k--) {
        const q = Math.max(0, age - k * 0.025);
        const bx = x + vx * q, by = y - 10 + vy * q + 1100 * q * q;
        ctx.fillStyle = k ? `rgba(255,${100 + k * 18},20,${0.5 - k * 0.09})` : '#fff2a8';
        ctx.beginPath(); ctx.arc(bx, by, (k ? 6 - k : 7), 0, TAU); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/* ---------------------------- 미사일 서커스: 12발이 휘어 들어옴 ---------------------------- */
const MISSILE_N = 12, MISSILE_FLY = 0.75, MISSILE_GAP = 0.09;
function missileEnd(f, i) {
  const m = f.paths[i];
  const t = f.lock;
  if (t) return { x: t.x + m.off, y: t.y - 12 };
  const x = clamp(f.x + m.spread, 14, WW - 14);
  return { x, y: groundAt(x) };
}
function missileAt(f, i, q) {
  const m = f.paths[i], end = (f.ends && f.ends[i]) || missileEnd(f, i);
  const a = (1 - q) ** 2, b = 2 * (1 - q) * q, c = q * q;
  return { x: a * m.sx + b * m.bx + c * end.x, y: a * (f.y - 640 + m.sy) + b * (f.y - 520 + m.by) + c * end.y };
}
function updateMissiles(f) {
  if (once(f, 'launch')) Sfx.airstrike();
  for (let i = 0; i < MISSILE_N; i++) {
    const q = (f.t - i * MISSILE_GAP) / MISSILE_FLY;
    if (q < 1 || !once(f, 'm' + i)) continue;
    const end = missileEnd(f, i);
    (f.ends = f.ends || [])[i] = end;
    for (const e of within(f.owner, end.x, end.y, 38)) legendHit(f.owner, e, 0.05, f.lv, '#ff4081');
    crater(end.x, end.y + 6, 34 + f.lv * 3, i % 2 === 1);
    G.shake = Math.max(G.shake, 16);
  }
  return f.t < (MISSILE_N - 1) * MISSILE_GAP + MISSILE_FLY + 0.35;
}
function missileShape(x, y, ang, sc, col, flick) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(sc, sc);
  // 배기 불꽃
  ctx.globalCompositeOperation = 'lighter';
  const fl = 20 + flick * 10;
  ctx.fillStyle = 'rgba(255,120,20,0.8)'; ctx.beginPath(); ctx.moveTo(-14, -4.5); ctx.lineTo(-14 - fl, 0); ctx.lineTo(-14, 4.5); ctx.fill();
  ctx.fillStyle = 'rgba(255,245,180,0.95)'; ctx.beginPath(); ctx.moveTo(-14, -2.4); ctx.lineTo(-14 - fl * 0.55, 0); ctx.lineTo(-14, 2.4); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // 꼬리 날개
  ctx.fillStyle = '#455a64';
  ctx.beginPath(); ctx.moveTo(-14, -4.5); ctx.lineTo(-22, -12); ctx.lineTo(-6, -4.5); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-14, 4.5); ctx.lineTo(-22, 12); ctx.lineTo(-6, 4.5); ctx.fill();
  // 동체
  const g = ctx.createLinearGradient(0, -6, 0, 6);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#cfd8dc'); g.addColorStop(1, '#78909c');
  ctx.fillStyle = g; rr(-15, -5.5, 28, 11, 4); ctx.fill();
  ctx.fillStyle = col; ctx.fillRect(-6, -5.5, 5, 11); ctx.fillRect(2, -5.5, 2.5, 11);
  // 탄두
  ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.moveTo(12, -5.5); ctx.quadraticCurveTo(24, -3, 26, 0); ctx.quadraticCurveTo(24, 3, 12, 5.5); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(-12, -4, 22, 1.6);
  ctx.restore();
}
function drawMissiles(f) {
  const cols = ['#ff4081', '#18ffff', '#ffea00', '#76ff03'];
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < MISSILE_N; i++) {
    const q = (f.t - i * MISSILE_GAP) / MISSILE_FLY;
    const end = (f.ends && f.ends[i]) || missileEnd(f, i);
    // 조준선: 날아오는 동안 목표에 표시
    if (q > 0.15 && q < 1) {
      const r = 34 - q * 14, a = 0.35 + 0.5 * q, rot = f.t * 4 + i;
      ctx.strokeStyle = `rgba(255,61,80,${a})`; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(end.x, end.y, r, 0, TAU); ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const an = rot + k * TAU / 4;
        ctx.beginPath(); ctx.moveTo(end.x + Math.cos(an) * (r - 6), end.y + Math.sin(an) * (r - 6)); ctx.lineTo(end.x + Math.cos(an) * (r + 8), end.y + Math.sin(an) * (r + 8)); ctx.stroke();
      }
    }
    if (q > 0 && q < 1) {
      // 연기 꼬리
      ctx.globalCompositeOperation = 'source-over';
      for (let k = 14; k >= 2; k--) {
        const p = missileAt(f, i, Math.max(0, q - k * 0.02));
        ctx.fillStyle = `rgba(215,215,225,${(1 - k / 15) * 0.42})`;
        ctx.beginPath(); ctx.arc(p.x + Math.sin(k + i) * 2, p.y + Math.cos(k * 1.3 + i) * 2, 3 + k * 0.7, 0, TAU); ctx.fill();
      }
      // 불꽃 꼬리
      ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = cols[i % 4];
      let prev = missileAt(f, i, q);
      for (let k = 1; k <= 6; k++) {
        const p = missileAt(f, i, Math.max(0, q - k * 0.02));
        ctx.globalAlpha = 0.7 * (1 - k / 7); ctx.lineWidth = 7 - k * 0.9;
        ctx.beginPath(); ctx.moveTo(prev.x, prev.y); ctx.lineTo(p.x, p.y); ctx.stroke(); prev = p;
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      const head = missileAt(f, i, q), tail = missileAt(f, i, Math.max(0, q - 0.02));
      missileShape(head.x, head.y, Math.atan2(head.y - tail.y, head.x - tail.x), 1.15, cols[i % 4], 0.5 + 0.5 * Math.sin(f.t * 70 + i * 3));
    } else if (q >= 1 && q < 1.5) {
      // 착탄 폭발: 불덩이 + 충격 고리 + 파편 줄기
      const age = (q - 1) * MISSILE_FLY, k = 1 - age / 0.38;
      if (k > 0) {
        ctx.globalCompositeOperation = 'lighter';
        const r = 16 + age * 190;
        const g = ctx.createRadialGradient(end.x, end.y, 2, end.x, end.y, r);
        g.addColorStop(0, `rgba(255,255,230,${k})`); g.addColorStop(0.4, `rgba(255,170,40,${k * 0.85})`); g.addColorStop(1, 'rgba(255,60,20,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(end.x, end.y, r, 0, TAU); ctx.fill();
        ctx.strokeStyle = `rgba(255,255,255,${k * 0.8})`; ctx.lineWidth = 3 * k + 0.5;
        ctx.beginPath(); ctx.ellipse(end.x, end.y, 14 + age * 220, 5 + age * 70, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = cols[i % 4]; ctx.lineWidth = 3;
        for (let j = 0; j < fxN(7); j++) {
          const an = -Math.PI * (0.1 + 0.8 * hash01(i * 9 + j)), d0 = 14 + age * 90, d1 = d0 + 16 + 40 * k;
          ctx.globalAlpha = k; ctx.beginPath(); ctx.moveTo(end.x + Math.cos(an) * d0, end.y + Math.sin(an) * d0); ctx.lineTo(end.x + Math.cos(an) * d1, end.y + Math.sin(an) * d1); ctx.stroke();
        }
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      }
    }
  }
  ctx.restore();
}

/* ---------------------------- 수호 천사의 빛기둥 ---------------------------- */
const HALO_X = [-150, 150, -75, 75, 0];
function updateHalo(f) {
  HALO_X.forEach((off, i) => {
    if (f.t < 0.2 + i * 0.13 || !once(f, 'h' + i)) return;
    const x = clamp(f.x + off, 14, WW - 14), y = groundAt(x);
    for (const e of within(f.owner, x, y, 48)) {
      if (once(f, 'big' + e.id)) legendHit(f.owner, e, 0.3, f.lv, '#fff59d');
      else if (once(f, 'small' + e.id)) legendHit(f.owner, e, 0.1, f.lv, '#fff59d');
    }
    crater(x, y, 36, true);
    Sfx.pop(); G.shake = Math.max(G.shake, 12);
  });
  return f.t < 1.35;
}
function drawHalo(f) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  HALO_X.forEach((off, i) => {
    const age = f.t - 0.2 - i * 0.13;
    if (age < 0 || age > 0.45) return;
    const x = clamp(f.x + off, 14, WW - 14), y = groundAt(x);
    ctx.globalAlpha = 1 - age / 0.45;
    for (const [w, col] of [[60, 'rgba(255,238,88,0.35)'], [28, 'rgba(255,249,196,0.7)'], [10, '#ffffff']]) {
      ctx.fillStyle = col; ctx.fillRect(x - w / 2, y - 760, w, 770);
    }
    ctx.globalAlpha = 1;
  });
  ctx.restore();
}

Object.assign(LEGEND_FIELDS, {
  jets: { update: updateJets, draw: drawJets },
  thor: { update: updateThor, draw: drawThor },
  eruption: { update: updateEruption, draw: drawEruption },
  missiles: { update: updateMissiles, draw: drawMissiles },
  halo: { update: updateHalo, draw: drawHalo }
});

/* ---------------------------- 카드 정의 ---------------------------- */
const newCard = (icon, name, short, cat, color, desc, stat, hooks) => ({
  icon, name, short, cat, color, desc,
  apply(s) { s[stat] = (s[stat] || 0) + 1; for (const [ev, fn] of Object.entries(hooks)) addHook(s, ev, fn); }
});
const NEW_CARDS = {
  snowball: newCard('⛄', '눈덩이 폭탄', '눈덩이', '탄환 변형', '#b3e5fc', ['멀리 날아갈수록 눈덩이가 커져 폭발이 커짐', '★중첩: 커지는 속도·최대 크기 증가'], 'snowball', { onUpdate: hookSnowball }),
  hallabong: newCard('🍊', '한라봉 폭탄', '한라봉', '지원 포격', '#ff9800', ['착탄 지점에 커다란 한라봉이 쿵! 조각도 튀어 오름', '★중첩: 폭발 범위·피해·조각 증가'], 'hallabong', { onExplode: hookHallabong }),
  linebomb: newCard('🎇', '줄폭탄', '줄폭탄', '연쇄 폭발', '#ff9100', ['착탄점에서 양옆으로 타다다닥 6연발', '★중첩: 양옆 +1발씩'], 'linebomb', { onExplode: hookLineBomb }),
  popcorn: newCard('🍿', '팝콘 폭탄', '팝콘', '연쇄 폭발', '#fff176', ['알갱이 7개가 튀며 팝! 팝팝! 폭발', '★중첩: 알갱이 +2개'], 'popcorn', { onExplode: hookPopcorn }),
  echo: newCard('🥁', '메아리 폭발', '메아리', '연쇄 폭발', '#ff4081', ['같은 자리가 점점 크게 한 번씩 더 폭발', '2장이면 3연폭 · ★중첩: 폭발 +1회'], 'echo', { onExplode: hookEcho }),
  carpet: newCard('🧨', '융단 연발', '융단', '비행 폭격', '#ff5252', ['포탄이 날아가며 아래로 폭탄을 뿌림', '★중첩: 폭탄 수·피해 증가'], 'carpet', { onUpdate: hookCarpet }),
  pineapple: newCard('🍍', '파인애플', '파인애플', '비행 폭격', '#ffd600', ['적 근처 상공에서 쪼개져 폭탄 비', '★중첩: 조각 수·발동 범위 증가'], 'pineapple', { onUpdate: hookPineapple }),
  supernova: newCard('🌟', '초신성', '초신성', '연쇄 폭발', '#ffee58', ['별 모양으로 두 겹 12연발 폭발', '★중첩: 별 꼭짓점 증가'], 'supernova', { onExplode: hookSupernova }),
  tesla: newCard('🔌', '테슬라탄', '테슬라', '비행 폭격', '#18ffff', ['적 옆을 스치기만 해도 전기가 지지직', '★시너지(번개): 슈퍼 뇌우'], 'tesla', { onUpdate: hookTesla }),
  jets: newCard('🛩️', '전투기 편대', '전투기', '전설 병기', '#ff8a65', ['3대가 지나가며 융단폭격 + 대형 폭탄', '직격 시 적 체력 약 60%'], 'jets', { onExplode: hookJets }),
  thor: newCard('⚒️', '뇌신의 망치', '망치', '전설 병기', '#40c4ff', ['거대한 망치가 쾅! 사방에 벼락 6연타', '직격 시 적 체력 약 58%'], 'thor', { onExplode: hookThor }),
  eruption: newCard('🌋', '대분화', '대분화', '전설 병기', '#ff3d00', ['적 쪽으로 불기둥이 쾅쾅쾅 솟구침', '맞으면 공중행 · 적 체력 약 48~60%'], 'eruption', { onExplode: hookEruption }),
  missiles: newCard('🚀', '미사일 서커스', '서커스', '전설 병기', '#ff4081', ['미사일 12발이 휘어 들어가 연속 명중', '근처의 적을 추적 · 적 체력 약 60%'], 'missiles', { onExplode: hookMissiles })
};
Object.assign(CARD_DEFS, NEW_CARDS);
CARD_POOL.push(...Object.keys(NEW_CARDS));
