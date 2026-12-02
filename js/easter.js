'use strict';

/* ============================ 숨겨진 이스터에그 ============================
   1) 철갑탄 3성 → 철갑상어 소환
   2) 탄 늘리는 카드 3종 이상을 3성으로 → 미니건 소환
   연출·판정은 f.t 와 고정 계산만 사용 (온라인에서도 같은 결과) */

const BULLET_CARDS = ['burst', 'buckshot', 'cluster', 'mirror', 'popcorn'];
function applyEaster(s) {
  if (s.tsunami > 0 && s.kraken > 0) s.synAbyss = true; // 쓰나미 + 크라켄: 해일 속에서 크라켄이 솟구침
  const n = BULLET_CARDS.filter(id => s.awakened.includes(id)).length;
  if (n >= 3) { s.synMinigun = true; s.minigunLv = n; addHook(s, 'onFire', hookMinigun); }
}

function easterCutin(owner, id, title) {
  legendCutin(owner, id);
  G.cutin.star = 3; G.cutin.title = title;
}

/* ---------------------------- 철갑상어 ---------------------------- */
const STG_WARN = 1.0, STG_LEAP = 0.95, STG_END = STG_WARN + STG_LEAP + 0.5;
function hookSturgeon(ctx_, owner) {
  if (!legendOnce(ctx_, 'sturgeon')) return;
  const e = nearestFoe(owner, ctx_.x, ctx_.y, 260);
  const x = clamp(e ? e.x : ctx_.x, 60, WW - 60);
  spawnLegend('sturgeon', { x, y: ctx_.y }, owner, 1, { base: groundAt(x), dir: dirToEnemy(owner, x) });
  easterCutin(owner, 'heavy', '철갑상어 소환!');
}
function sturgeonPos(f) {
  const q = clamp((f.t - STG_WARN) / STG_LEAP, 0, 1);
  const y = f.base + 170 - Math.sin(q * Math.PI) * 620 - (q > 0.5 ? 0 : 0);
  return { x: f.x + f.dir * (q - 0.5) * 120, y, q };
}
function updateSturgeon(f) {
  if (f.t < STG_WARN) {
    if (once(f, 'tide')) Sfx.poison();
    G.shake = Math.max(G.shake, 3 + f.t * 4);
    return true;
  }
  const q = (f.t - STG_WARN) / STG_LEAP;
  if (once(f, 'breach')) {
    for (const e of within(f.owner, f.x, f.base, 170)) { legendHit(f.owner, e, 0.55, f.lv, '#b0bec5'); launch(e, f.dir * 140, -980); }
    crater(f.x, f.base, 120);
    burst(f.x, f.base - 10, 70, { colors: ['#eceff1', '#90a4ae', '#ffd54f'], speed: 720, life: 1.0, size: 5, spread: 1.4, kind: 'spark' });
    ringAt(f.x, f.base - 20, 220, '176,190,200', 0.5);
    Sfx.nuke(); G.shake = Math.max(G.shake, 38); G.screenFlash = 0.5;
  }
  if (q >= 1 && once(f, 'slam')) {
    const R = 290;
    for (const e of within(f.owner, f.x, f.base, R)) {
      legendHit(f.owner, e, 0.35, f.lv, '#ffd54f');
      launch(e, (e.x >= f.x ? 1 : -1) * 460, -520);
    }
    crater(f.x, f.base, 170);
    ringAt(f.x, f.base, R, '255,213,79', 0.6);
    burst(f.x, f.base - 20, 80, { colors: ['#fff8e1', '#ffd54f', '#ff9100'], speed: 820, life: 1.1, size: 6, spread: 1.7, kind: 'spark' });
    Sfx.nuke(); Sfx.ko(); G.shake = Math.max(G.shake, 52); G.screenFlash = 0.7;
    toast(f.x, f.base - 260, '🐟 철갑 강림!', '#ffd54f');
  }
  return f.t < STG_END;
}
function drawSturgeon(f) {
  ctx.save();
  if (f.t < STG_WARN) {
    // 땅 밑을 도는 등지느러미와 물결
    const k = f.t / STG_WARN;
    for (let i = 0; i < 3; i++) {
      const ang = f.t * (4 + 4 * k) + i * TAU / 3, rad = 260 - 200 * k;
      const x = clamp(f.x + Math.cos(ang) * rad, 8, WW - 8), y = groundAt(x) - 10;
      const d = Math.sin(ang) > 0 ? -1 : 1;
      ctx.fillStyle = '#546e7a';
      ctx.beginPath(); ctx.moveTo(x - 24 * d, y + 8); ctx.lineTo(x - 2 * d, y - 44); ctx.lineTo(x + 22 * d, y + 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#cfd8dc'; ctx.fillRect(x - 3, y - 34, 6, 8);
    }
    ctx.strokeStyle = `rgba(144,164,174,${0.7 - 0.4 * k})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(f.x, f.base - 4, 60 + 120 * k, 14 + 18 * k, 0, 0, TAU); ctx.stroke();
    ctx.restore(); return;
  }
  const p = sturgeonPos(f), p2 = sturgeonPos({ ...f, t: f.t + 0.02 });
  const ang = Math.atan2(p2.y - p.y, p2.x - p.x);
  // 금빛 후광
  const g = ctx.createRadialGradient(p.x, p.y, 20, p.x, p.y, 330);
  g.addColorStop(0, 'rgba(255,224,130,0.45)'); g.addColorStop(1, 'rgba(255,224,130,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, 330, 0, TAU); ctx.fill();
  ctx.translate(p.x, p.y); ctx.rotate(ang);
  if (Math.abs(ang) > Math.PI / 2) ctx.scale(1, -1);
  const body = ctx.createLinearGradient(0, -50, 0, 50);
  body.addColorStop(0, '#455a64'); body.addColorStop(0.55, '#90a4ae'); body.addColorStop(1, '#eceff1');
  // 꼬리 (위쪽 갈래가 긴 비대칭)
  ctx.fillStyle = '#37474f';
  ctx.beginPath(); ctx.moveTo(-190, -8); ctx.lineTo(-300, -96); ctx.lineTo(-262, -10); ctx.lineTo(-282, 42); ctx.lineTo(-190, 10); ctx.closePath(); ctx.fill();
  // 몸통
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(-200, -10);
  ctx.quadraticCurveTo(-110, -62, 40, -50); ctx.quadraticCurveTo(150, -40, 215, -6);
  ctx.lineTo(300, 6);  // 긴 주둥이
  ctx.lineTo(210, 18); ctx.quadraticCurveTo(130, 56, 20, 52); ctx.quadraticCurveTo(-110, 52, -200, 10); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 3; ctx.stroke();
  // 철갑 골판 (등/옆구리 가시 방패)
  for (const [row, yy, col] of [[0, -50, '#cfd8dc'], [1, -4, '#b0bec5'], [2, 44, '#cfd8dc']]) {
    for (let i = 0; i < 11; i++) {
      const x = -170 + i * 32, y = yy + Math.sin(i * 0.5) * (row === 1 ? 1 : 0) + (row === 0 ? Math.abs(x) * 0.03 - 4 : 0);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(x - 12, y + 8); ctx.lineTo(x, y - 14 + (row === 2 ? 22 : 0)); ctx.lineTo(x + 12, y + 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#37474f'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  // 리벳 광택
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 9; i++) ctx.fillRect(-150 + i * 36, -22 + (i % 2) * 14, 6, 3);
  // 수염, 눈, 아가미
  ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(250, 12); ctx.lineTo(240, 38); ctx.moveTo(266, 12); ctx.lineTo(258, 34); ctx.stroke();
  ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.arc(176, -14, 11, 0, TAU); ctx.fill();
  ctx.fillStyle = '#b71c1c'; ctx.beginPath(); ctx.arc(179, -14, 5, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(120, 0, 34, -0.9, 0.9); ctx.stroke();
  // 가슴지느러미
  ctx.fillStyle = '#546e7a'; ctx.beginPath(); ctx.moveTo(60, 40); ctx.lineTo(-20, 110); ctx.lineTo(10, 40); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/* ---------------------------- 미니건 ---------------------------- */
const MG_TIME = 2.6, MG_RATE = 0.1, MG_BULLETS = 8;
function hookMinigun(shell, owner) {
  if (!legendOnce({ shell }, 'minigun')) return;
  G.fields.push({ type: 'minigun', x: owner.x, y: owner.y - 40, owner, lv: owner.stats.minigunLv || 3, t: -CUTIN_TIME, focus: true, done: {}, n: 0, tick: 0 });
  easterCutin(owner, 'burst', '미니건 소환!');
}
function mgTarget(f) {
  let best = null, bd = 1e9;
  for (const p of players) if (p.alive && isHostile(f.owner, p)) { const d = Math.hypot(p.x - f.x, p.y - f.y); if (d < bd) { bd = d; best = p; } }
  return best;
}
function updateMinigun(f) {
  const o = f.owner;
  if (!o.alive) return false;
  f.x = o.x; f.y = o.y - 40;
  const tick = Math.floor(f.t / MG_RATE);
  const e = mgTarget(f);
  f.tgt = e;
  while (f.tick < tick && f.t < MG_TIME) {
    f.tick++;
    if (!e) break;
    f.n += MG_BULLETS;
    const prev = G.procScale; G.procScale = 1;
    damageTank(e, e.roundMaxHp * 0.0058 * MG_BULLETS * (1 + 0.1 * (f.lv - 3)), '#ffd740', o);
    G.procScale = prev;
    burst(e.x + (hash01(f.n) - 0.5) * 40, e.y - 16 + (hash01(f.n + 7) - 0.5) * 30, 3, { colors: ['#fff', '#ffd740', '#ff6d00'], speed: 260, life: 0.35, size: 3, grav: 0.4, kind: 'spark' });
    if (f.tick % 3 === 0) { Sfx.crate(); G.shake = Math.max(G.shake, 7); }
  }
  return f.t < MG_TIME + 0.4 && !!e || f.t < 0.5;
}
function drawMinigun(f) {
  const o = f.owner, e = f.tgt;
  const gx = o.x, gy = o.y - 52;
  const ang = e ? Math.atan2((e.y - 16) - gy, e.x - gx) : (e ? 0 : -0.3);
  const firing = f.t < MG_TIME;
  ctx.save();
  // 예광탄
  if (e && firing) {
    for (let i = 0; i < 7; i++) {
      const j = f.n - i * 3, h = hash01(j + 1);
      const sp = (h - 0.5) * 36, k = ((G.time * 22 + i / 7) % 1);
      const tx = e.x + sp, ty = e.y - 16 + (hash01(j + 5) - 0.5) * 40;
      const x0 = gx + Math.cos(ang) * 80, y0 = gy + Math.sin(ang) * 80;
      const a = lerp(0.25, 1, k), b = Math.min(1, a + 0.22);
      ctx.strokeStyle = i % 2 ? '#fff59d' : '#ff9100'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lerp(x0, tx, a), lerp(y0, ty, a)); ctx.lineTo(lerp(x0, tx, b), lerp(y0, ty, b)); ctx.stroke();
    }
  }
  ctx.translate(gx, gy); ctx.rotate(ang);
  const dir = Math.cos(ang) < 0;
  if (dir) ctx.scale(1, -1);
  // 몸체와 회전 총열
  ctx.fillStyle = '#37474f'; ctx.fillRect(-26, -20, 46, 40);
  ctx.fillStyle = '#ffd740'; ctx.fillRect(-26, -20, 8, 40);
  const spin = f.t * 46;
  for (let i = 0; i < 6; i++) {
    const yy = Math.sin(spin + i * TAU / 6) * 14;
    ctx.fillStyle = i % 2 ? '#90a4ae' : '#607d8b';
    ctx.fillRect(18, yy - 3, 72, 6);
  }
  ctx.fillStyle = '#263238'; ctx.fillRect(84, -18, 8, 36); ctx.fillRect(40, -18, 6, 36);
  if (firing) {
    ctx.fillStyle = `rgba(255,${180 + (G.time * 90 % 60 | 0)},60,0.95)`;
    ctx.beginPath(); ctx.moveTo(92, 0); ctx.lineTo(150 + (G.time * 120 % 30), -12); ctx.lineTo(128, 0); ctx.lineTo(150 + (G.time * 80 % 30), 12); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

Object.assign(LEGEND_FIELDS, {
  sturgeon: { update: updateSturgeon, draw: drawSturgeon },
  minigun: { update: updateMinigun, draw: drawMinigun }
});
