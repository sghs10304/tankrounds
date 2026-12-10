'use strict';

/* ============================================================
   새 카드 12장: 연쇄 장난감 7장 + 전설 5장 (애니풍 필살기 포함)
   ============================================================ */

const foesNear = (owner, x, y, r) => hostileTanks(owner).filter(e => Math.hypot(e.x - x, (e.y - 15) - y) <= r + 18 * e.stats.tankScale);
const nearestFoe = (owner, x, y, range) => nearEnemy({ x, y }, owner, range);
function zap(x0, y0, x1, y1, life = 0.25) { G.lightnings.push({ x0, y0, x1, y1, t: 0, life }); }

/* ---------------------------- 핀볼 펀치: 날아가며 부딪칠 때마다 펑 ---------------------------- */
function hookPinball(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.pinball;
  for (const e of foesNear(owner, ctx_.x, ctx_.y, Math.max(70, ctx_.radius + 20))) {
    if (G.fields.some(f => f.type === 'pinball' && f.target === e)) continue;
    const dir = e.x >= ctx_.x ? 1 : -1;
    G.fields.push({ type: 'pinball', x: e.x, y: e.y, t: 0, hop: 0, target: e, dir, left: 2 + lv, lv, owner });
    launch(e, dir * (300 + lv * 40), -540);
    toast(e.x, e.y - 90, '🥊 핀볼 펀치!', '#ffab40');
  }
}
function updatePinball(f, dt) {
  const e = f.target;
  f.hop += dt;
  if (!e.alive || f.t > 4) return false;
  f.x = e.x; f.y = e.y;
  const hitWall = (e.x < 60 && f.dir < 0) || (e.x > WW - 60 && f.dir > 0);
  if (hitWall && e.air && f.left > 0) {
    f.left--; f.dir *= -1;
    explode({ x: e.x, y: e.y - 16, radius: 46, damage: 7 + f.lv * 3, noCarve: true }, f.owner);
    launch(e, f.dir * 330, -260);
    return f.left > 0;
  }
  if (f.hop < 0.18 || e.air) return true;
  f.left--; f.hop = 0;
  explode({ x: e.x, y: e.y, radius: 46, damage: 7 + f.lv * 3 }, f.owner);
  G.shake = Math.max(G.shake, 12);
  if (f.left <= 0 || !e.alive) return false;
  launch(e, f.dir * 230, -430);
  return true;
}
function drawPinball(f) {
  if (!f.target.alive) return;
  ctx.save();
  ctx.font = `34px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.translate(f.x, f.y - 18); ctx.rotate(f.t * 14 * f.dir);
  ctx.strokeStyle = 'rgba(255,171,64,0.9)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU * 0.7); ctx.stroke();
  ctx.restore();
}

/* ---------------------------- 딱지 폭탄: 3개가 모이면 펑펑펑 ---------------------------- */
const STICKER_NEED = 3;
function hookSticker(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.sticker;
  for (const e of foesNear(owner, ctx_.x, ctx_.y, ctx_.radius + 22)) {
    e.stickers = (e.stickers || 0) + 1;
    if (e.stickers < STICKER_NEED) { toast(e.x, e.y - 95, `📌 딱지 ${e.stickers}/${STICKER_NEED}`, '#ff80ab'); continue; }
    e.stickers = 0;
    toast(e.x, e.y - 105, '💥 딱지 대폭발!', '#ff4081');
    for (let i = 0; i < 3; i++) boomLater(owner, 0.18 + i * 0.12, e.x + (i - 1) * 30, 9 + lv * 5, 52 + i * 10, e.y - 20);
    ringAt(e.x, e.y - 16, 120, '255,64,129', 0.5);
  }
}
function drawStickers(p) {
  if (!p.alive || !p.stickers) return;
  ctx.save();
  ctx.font = `19px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  for (let i = 0; i < p.stickers; i++) ctx.fillText('📌', p.x + (i - (p.stickers - 1) / 2) * 20, p.y - 40 * p.stats.tankScale + Math.sin(G.time * 6 + i) * 2);
  ctx.restore();
}

/* ---------------------------- 크레셴도: 폭발이 이어질수록 커짐 ---------------------------- */
// explode() 에서 호출. 이번 발사의 n번째 폭발은 점점 크고 세짐
function crescendoBoost(c, attacker) {
  if (!attacker || !attacker.stats.crescendo || !G.crescendo || G.crescendo.id !== attacker.id) return c;
  const n = G.crescendo.n++, lv = attacker.stats.crescendo;
  const step = Math.min(n, 9);
  const word = { 1: '팡!', 3: '퍼펑!', 5: '콰앙!!', 8: '콰과광!!!' }[n];
  if (word) G.floaters.push({ x: c.x, y: c.y - 46 - n * 4, text: '🎺 ' + word, color: '#ffd740', t: 0, life: 0.8 });
  return Object.assign({}, c, { radius: c.radius * (1 + step * (0.05 + 0.015 * lv)), damage: c.damage * (1 + step * (0.04 + 0.02 * lv)) });
}
function hookCrescendo(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.crescendo;
  for (let i = 1; i <= 2 + lv; i++) {
    boomLater(owner, 0.16 * i, ctx_.x + (i % 2 ? 1 : -1) * 22, 4 + lv * 2 + i, 26 + i * 7, ctx_.y - 8 - i * 5);
  }
}

/* ---------------------------- 레이저 와이어: 착탄점을 광선으로 이음 ---------------------------- */
function hookLaserWire(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.laserwire, vol = ctx_.shell.volley;
  const here = { x: ctx_.x, y: Math.min(ctx_.y, H - BEDROCK) - 15 };
  const prev = vol && vol.wirePrev;
  const near = prev && Math.hypot(prev.x - here.x, prev.y - here.y) < 460 && Math.abs(prev.x - here.x) > 24;
  const ends = near ? [prev, here] : [-1, 1].map(side => {
    const x = clamp(here.x + side * (120 + lv * 26), 14, WW - 14);
    return { x, y: groundAt(x) - 15 };
  });
  if (vol) vol.wirePrev = here;
  G.fields.push({ type: 'wire', x: here.x, y: here.y, t: 0, a: ends[0], b: ends[1], lv, owner, done: {} });
}
function distToSegment(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const k = clamp(((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(px - a.x - dx * k, py - a.y - dy * k);
}
function updateWire(f) {
  if (f.t > 0.18 && once(f, 'cut')) {
    Sfx.lightning();
    for (const e of hostileTanks(f.owner)) {
      if (distToSegment(e.x, e.y - 15, f.a, f.b) < 30 * e.stats.tankScale + 10) damageTank(e, 9 + f.lv * 5, '#18ffff', f.owner);
    }
    for (const q of [f.a, f.b, { x: (f.a.x + f.b.x) / 2, y: (f.a.y + f.b.y) / 2 }])
      burst(q.x, q.y, 10, { colors: ['#18ffff', '#ffffff', '#e040fb'], speed: 260, life: 0.4, size: 3, kind: 'spark' });
  }
  return f.t < 0.55;
}
function drawWire(f) {
  const fade = clamp((0.55 - f.t) / 0.25, 0, 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade; ctx.lineCap = 'round';
  for (const [w, col] of [[16, 'rgba(224,64,251,0.35)'], [7, 'rgba(24,255,255,0.8)'], [2.5, '#ffffff']]) {
    ctx.strokeStyle = col; ctx.lineWidth = w * (f.t < 0.18 ? 0.4 : 1);
    ctx.beginPath(); ctx.moveTo(f.a.x, f.a.y); ctx.lineTo(f.b.x, f.b.y); ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  for (const q of [f.a, f.b]) { ctx.beginPath(); ctx.arc(q.x, q.y, 7, 0, TAU); ctx.fill(); }
  ctx.restore();
}

/* ---------------------------- 프리즘탄: 공중에서 깨지며 광선 7줄기 ---------------------------- */
const PRISM_COLORS = ['#ff5252', '#ff9100', '#ffea00', '#69f0ae', '#40c4ff', '#7c4dff', '#e040fb'];
function hookPrism(s, dt, owner) {
  // 산탄·분열·복제탄이 몇 발이든, 한 번 발사에 딱 1번만 발동
  const shot = G.crescendo;
  if (s.child || (shot && shot.prism) || s.age < 0.35 || s.vy < -30) return;
  const lv = owner.stats.prism;
  const e = enemyTank(owner, s.x, s.y);
  if (!e || Math.abs(e.x - s.x) > 190 + lv * 20 || e.y - s.y < 60 || e.y - s.y > 520) return;
  if (shot) shot.prism = true;
  const xs = PRISM_COLORS.map((c, i) => clamp(e.x + (i - 3) * 42, 14, WW - 14));
  G.fields.push({ type: 'prism', x: s.x, y: s.y, t: 0, xs, lv, owner, done: {}, full: true }); // 1번뿐이라 다발 감소 없음
  Sfx.portal();
}
function updatePrism(f) {
  f.xs.forEach((x, i) => {
    if (f.t < 0.08 + i * 0.045 || !once(f, 'p' + i)) return;
    explode({ x, y: groundAt(x), radius: 28 + f.lv * 3, damage: 4 + f.lv * 2 }, f.owner);
  });
  return f.t < 0.75;
}
function drawPrism(f) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const fade = clamp((0.75 - f.t) / 0.3, 0, 1);
  f.xs.forEach((x, i) => {
    if (f.t < 0.08 + i * 0.045) return;
    ctx.globalAlpha = fade; ctx.lineCap = 'round';
    for (const [w, col] of [[12, PRISM_COLORS[i]], [3, '#ffffff']]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(x, groundAt(x)); ctx.stroke();
    }
  });
  ctx.globalAlpha = fade; ctx.translate(f.x, f.y); ctx.rotate(f.t * 5);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(21, 13); ctx.lineTo(-21, 13); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/* ---------------------------- 시간 정지: 칼날이 멈춘 뒤 한꺼번에 ---------------------------- */
const STOP_KNIVES = 12, STOP_RESUME = 1.15;
function hookTimeStop(ctx_, owner) {
  if (ctx_.shell.child || (ctx_.shell.synSkip && ctx_.shell.synSkip.timestop)) return;
  if (ctx_.shell.volley) { if (ctx_.shell.volley.stopped) return; ctx_.shell.volley.stopped = true; }
  const e = nearestFoe(owner, ctx_.x, ctx_.y, 230);
  G.fields.push({ type: 'timestop', x: e ? e.x : ctx_.x, y: e ? e.y - 16 : ctx_.y - 16, t: 0, lv: owner.stats.timestop, owner, focus: true, done: {} });
  showBanner('⏱️ 시간이여, 멈춰라', `${owner.name}의 정지 세계`, '#b0bec5', 1.0);
}
function updateTimeStop(f) {
  if (once(f, 'tick')) Sfx.portal();
  const shown = Math.min(STOP_KNIVES, Math.floor(f.t / 0.065));
  if (shown > (f.shown || 0)) { f.shown = shown; Sfx.cardMove(); }
  if (f.t >= STOP_RESUME && once(f, 'go')) {
    for (const e of foesNear(f.owner, f.x, f.y, 100)) damageTank(e, 20 + f.lv * 10, '#eceff1', f.owner);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU;
      explode({ x: f.x + Math.cos(a) * 48, y: f.y + Math.sin(a) * 48, radius: 30, damage: 3 + f.lv, noCarve: true }, f.owner);
    }
    G.screenFlash = Math.max(G.screenFlash, 0.65); G.shake = Math.max(G.shake, 28); Sfx.ko();
    G.floaters.push({ x: f.x, y: f.y - 90, text: '그리고 시간은 다시 흐른다', color: '#ffffff', t: 0, life: 1.2 });
  }
  return f.t < STOP_RESUME + 0.4;
}
function drawTimeStop(f) {
  ctx.save();
  const n = Math.min(STOP_KNIVES, Math.floor(f.t / 0.065));
  const rush = clamp((f.t - STOP_RESUME + 0.09) / 0.09, 0, 1);
  if (f.t < STOP_RESUME + 0.02) {
    for (let i = 0; i < n; i++) {
      const a = i / STOP_KNIVES * TAU + 0.2, d = lerp(118, 12, rush);
      ctx.save(); ctx.translate(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d); ctx.rotate(a + Math.PI);
      ctx.fillStyle = '#eceff1'; ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(0, -6); ctx.lineTo(0, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd54f'; ctx.fillRect(-5, -9, 5, 18);
      ctx.fillStyle = '#5d4037'; ctx.fillRect(-19, -3, 14, 6);
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(236,239,241,0.6)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(f.x, f.y, 142, 0, TAU); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * TAU;
      ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * 130, f.y + Math.sin(a) * 130); ctx.lineTo(f.x + Math.cos(a) * 142, f.y + Math.sin(a) * 142); ctx.stroke();
    }
  } else {
    ctx.globalAlpha = clamp((STOP_RESUME + 0.4 - f.t) / 0.35, 0, 1);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI;
      ctx.beginPath(); ctx.moveTo(f.x - Math.cos(a) * 130, f.y - Math.sin(a) * 130); ctx.lineTo(f.x + Math.cos(a) * 130, f.y + Math.sin(a) * 130); ctx.stroke();
    }
  }
  ctx.restore();
}

/* ---------------------------- 나선 회전구: 갈아버린 뒤 폭발 ---------------------------- */
const SPIN_BURST = 0.95;
function hookSpiralOrb(ctx_, owner) {
  if (ctx_.shell.child) return;
  if (ctx_.shell.volley) { if (ctx_.shell.volley.spun) return; ctx_.shell.volley.spun = true; }
  const e = nearestFoe(owner, ctx_.x, ctx_.y, 120);
  G.fields.push({ type: 'spiral', x: e ? e.x : ctx_.x, y: e ? e.y - 18 : ctx_.y - 14, t: 0, lv: owner.stats.spiral, owner, ticks: 0, focus: true, done: {} });
  toast(ctx_.x, ctx_.y - 110, '🌀 나선 회전구!', '#80d8ff');
}
function updateSpiral(f) {
  while (f.ticks < 6 && f.t >= 0.1 + f.ticks * 0.13) {
    f.ticks++;
    for (const e of foesNear(f.owner, f.x, f.y, 55 + f.lv * 6)) {
      damageTank(e, 2.5 + f.lv * 1.5, '#80d8ff', f.owner);
      moveTankX(e, clamp(f.x - e.x, -8, 8));
    }
    Terrain.carve(f.x, f.y + 20, 20 + f.ticks * 3);
    Sfx.drill(); G.shake = Math.max(G.shake, 6 + f.ticks);
  }
  if (f.t >= SPIN_BURST && once(f, 'burst')) {
    for (const e of foesNear(f.owner, f.x, f.y, 70)) launch(e, (e.x >= f.x ? 1 : -1) * 330, -480);
    explode({ x: f.x, y: f.y, radius: 82 + f.lv * 8, damage: 13 + f.lv * 6 }, f.owner);
    ringAt(f.x, f.y, 190, '128,216,255', 0.5); G.screenFlash = Math.max(G.screenFlash, 0.4);
  }
  return f.t < SPIN_BURST + 0.25;
}
function drawSpiral(f) {
  if (f.t >= SPIN_BURST) return;
  const r = 20 + 40 * Math.min(1, f.t / 0.7);
  ctx.save(); ctx.translate(f.x, f.y); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, 'rgba(128,216,255,0.85)'); g.addColorStop(1, 'rgba(41,121,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5;
  for (let k = 0; k < 5; k++) {
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r * 0.34, f.t * (22 + k * 4) + k * 1.25, 0, TAU * 0.72); ctx.stroke();
  }
  ctx.restore();
}

/* ---------------------------- 전설: 그랜드 피날레 ---------------------------- */
// 이번 발사에서 폭발한 자리를 모두 기억했다가 동시에 다시 터뜨림
function recordBlast(x, y, attacker) {
  if (G.blasts && attacker && G.blasts.id === attacker.id && G.blasts.list.length < 80) G.blasts.list.push({ x, y });
}
const FINALE_MARK = 1.95, FINALE_TAIL = 1.55;
const finaleSky = (f, i) => ({
  x: clamp(f.x + ((i * 137) % 9 - 4) * 78 + Math.sin(i * 7.3) * 30, 40, WW - 40),
  y: 190 + ((i * 89) % 5) * 52
});
function updateFinale(f) {
  if (f.t < 0) return true;
  if (!f.marks) {
    const others = G.fields.some(o => o !== f && o.type !== 'finale');
    if (f.t < 4 && (G.shells.length || G.pending.length || others)) return true;
    const pts = [];
    for (const q of [{ x: f.x, y: f.y }, ...((G.blasts && G.blasts.list) || [])]) {
      if (pts.length < 24 && !pts.some(o => Math.hypot(o.x - q.x, o.y - q.y) < 40)) pts.push({ x: q.x, y: q.y });
    }
    // 폭발이 적었으면 착탄 지점 주변에 불꽃을 더 심음
    for (let i = 0; pts.length < 11 && i < 16; i++) {
      const x = clamp(f.x + (i % 2 ? 1 : -1) * (46 + i * 17), 14, WW - 14);
      pts.push({ x, y: groundAt(x) - 8 });
    }
    f.marks = pts; f.markAt = f.t;
    Sfx.siren();
  }
  const t = f.t - f.markAt, n = f.marks.length;
  // 북소리처럼 점점 빠르게 불이 켜짐
  const lit = Math.min(n, Math.floor(((t / 0.8) ** 1.5) * n) + 1);
  if (t < 0.9 && lit > (f.lit || 0)) { f.lit = lit; Sfx.thud(); G.shake = Math.max(G.shake, 4 + lit * 0.6); }
  if (t >= 0.75 && once(f, 'launch')) Sfx.airstrike();
  f.marks.forEach((q, i) => {
    if (t < 1.3 + (i / n) * 0.55 || !once(f, 'sky' + i)) return;
    const p = finaleSky(f, i);
    burst(p.x, p.y, 22, { colors: [PRISM_COLORS[i % 7], '#ffffff'], speed: 300, life: 0.8, size: 3.5, grav: 0.35, kind: 'spark' });
    G.flashes.push({ x: p.x, y: p.y, r: 70, t: 0, life: 0.22 });
    if (i % 2 === 0) Sfx.pop();
    G.shake = Math.max(G.shake, 10);
  });
  if (t >= FINALE_MARK && once(f, 'boom')) {
    for (const e of legendFoes(f.owner)) {
      const c = f.marks.filter(q => Math.hypot(e.x - q.x, (e.y - 15) - q.y) < 72 + 18 * e.stats.tankScale).length;
      if (c) legendHit(f.owner, e, 0.34 + Math.min(4, c - 1) * 0.07, f.lv, '#ff4081');
    }
    f.marks.forEach((q, i) => {
      crater(q.x, q.y, 52 + f.lv * 5, true);
      burst(q.x, q.y, 14, { colors: [PRISM_COLORS[i % 7], '#ffd740'], speed: 520, life: 1.0, size: 4, grav: 0.6, kind: 'spark' });
    });
    for (let i = 0; i < 4; i++) ringAt(f.x, f.y - 60, 220 + i * 110, i % 2 ? '255,64,129' : '255,215,64', 0.5 + i * 0.14);
    Sfx.nuke(); Sfx.ko(); Sfx.victory(); G.screenFlash = 1; G.shake = Math.max(G.shake, 52);
  }
  if (t >= FINALE_MARK + 0.35 && once(f, 'encore')) { Sfx.explosion(90); G.screenFlash = Math.max(G.screenFlash, 0.45); G.shake = Math.max(G.shake, 24); }
  return t < FINALE_MARK + FINALE_TAIL;
}
// 국화 모양 대형 불꽃: 꼬리가 길게 늘어지며 퍼졌다가 아래로 흘러내림
function chrysanthemum(x, y, R, age, color, spokes, spin) {
  if (age < 0 || age > 1.2) return;
  const k = 1 - (1 - clamp(age / 0.5, 0, 1)) ** 3, drip = age * age * 70;
  ctx.globalAlpha = clamp((1.2 - age) / 0.55, 0, 1);
  ctx.lineCap = 'round';
  for (let j = 0; j < spokes; j++) {
    const a = j / spokes * TAU + spin;
    for (const [from, to, w, col] of [[0.45, 1, 4.5, color], [0.82, 1, 2, '#ffffff'], [0.2, 0.55, 2.5, color]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * R * k * from, y + Math.sin(a) * R * k * from + drip * from);
      ctx.quadraticCurveTo(x + Math.cos(a) * R * k * (from + to) / 2, y + Math.sin(a) * R * k * (from + to) / 2 + drip * 0.5, x + Math.cos(a) * R * k * to, y + Math.sin(a) * R * k * to + drip * 1.4);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * R * k, y + Math.sin(a) * R * k + drip * 1.4, 3, 0, TAU); ctx.fill();
    // 꼬리를 따라 반짝이며 떨어지는 금가루
    if (age > 0.25) for (let m = 0; m < 3; m++) {
      const u = clamp(0.45 + hash01(j * 7 + m) * 0.55, 0, 1), gx = x + Math.cos(a) * R * k * u, gy = y + Math.sin(a) * R * k * u + drip * u + (age - 0.25) * (60 + hash01(m + j) * 80);
      ctx.fillStyle = `rgba(255,236,160,${0.4 + 0.6 * Math.abs(Math.sin(age * 40 + j + m))})`; ctx.fillRect(gx - 1.2, gy - 1.2, 2.4, 2.4);
    }
  }
  // 터지는 순간의 중심 광채
  if (age < 0.22) {
    const gk = 1 - age / 0.22, g = ctx.createRadialGradient(x, y, 2, x, y, R * 0.55);
    g.addColorStop(0, `rgba(255,255,255,${0.9 * gk})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * 0.55, 0, TAU); ctx.fill();
  }
}
function drawFinale(f) {
  if (!f.marks) return;
  const t = f.t - f.markAt, after = t - FINALE_MARK, n = f.marks.length;
  const star = cardStar(f.owner, 'finale');
  ctx.save();
  // 불꽃이 돋보이도록 하늘을 살짝 어둡게
  ctx.fillStyle = `rgba(12,6,34,${0.3 * clamp(t / 0.6, 0, 1) * clamp((FINALE_MARK + FINALE_TAIL - t) / 0.6, 0, 1)})`;
  ctx.fillRect(-3000, -3000, WW + 6000, H + 6000);
  ctx.globalCompositeOperation = 'lighter';
  if (after < 0) {
    // 객석 조명: 하늘에서 흔들리는 스포트라이트
    for (let i = 0; i < 2 + star; i++) {
      const sx = f.x + (i - (1 + star) / 2) * 230, sway = Math.sin(t * 3.2 + i * 2) * 150;
      ctx.globalAlpha = 0.13 * clamp(t / 0.4, 0, 1);
      ctx.fillStyle = PRISM_COLORS[(i * 2) % 7];
      ctx.beginPath(); ctx.moveTo(sx - 12, -200); ctx.lineTo(sx + 12, -200); ctx.lineTo(f.x + sway + 90, f.y + 20); ctx.lineTo(f.x + sway - 90, f.y + 20); ctx.fill();
    }
    // 폭발 지점을 별자리처럼 이음
    const lit = f.lit || 0;
    ctx.globalAlpha = 0.8; ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < lit; i++) { const q = f.marks[i]; if (i) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y); }
    ctx.stroke();
    f.marks.slice(0, lit).forEach((q, i) => {
      const beat = 1 + 0.25 * Math.sin(t * 22 + i);
      ctx.globalAlpha = 1; ctx.strokeStyle = PRISM_COLORS[i % 7]; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(q.x, q.y, 22 * beat, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffffff'; starShape(q.x, q.y, 15 * beat, t * 4 + i);
      // 불꽃 로켓이 하늘로
      const rise = clamp((t - 0.75 - (i / n) * 0.55) / 0.55, 0, 1);
      if (rise > 0 && rise < 1) {
        const p = finaleSky(f, i), e = 1 - (1 - rise) ** 2;
        const x = lerp(q.x, p.x, e), y = lerp(q.y, p.y, e);
        const tx = lerp(q.x, p.x, Math.max(0, e - 0.2)), ty = lerp(q.y, p.y, Math.max(0, e - 0.2));
        ctx.strokeStyle = PRISM_COLORS[i % 7]; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
        for (let m = 0; m < 7; m++) { // 꼬리에 흩날리는 불꽃 가루
          const u = Math.max(0, e - m * 0.035);
          ctx.fillStyle = `rgba(255,224,130,${0.9 - m * 0.12})`;
          ctx.fillRect(lerp(q.x, p.x, u) + (hash01(i * 5 + m) - 0.5) * 16 - 1.5, lerp(q.y, p.y, u) + (hash01(i * 3 + m) - 0.5) * 16 - 1.5, 3, 3);
        }
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill();
      }
    });
  } else {
    // 모든 지점에서 빛기둥
    const k = clamp(after / 0.65, 0, 1);
    f.marks.forEach((q, i) => {
      if (k >= 1) return;
      const w = 52 * (1 - k) * (1 + 0.15 * Math.sin(after * 60 + i));
      for (const [mul, col, al] of [[1.7, PRISM_COLORS[i % 7], 0.35], [0.8, PRISM_COLORS[i % 7], 0.75], [0.28, '#ffffff', 0.95]]) {
        ctx.globalAlpha = al * (1 - k); ctx.fillStyle = col; ctx.fillRect(q.x - w * mul / 2, q.y - 640, w * mul, 660);
      }
      ctx.globalAlpha = 0.8 * (1 - k); ctx.strokeStyle = PRISM_COLORS[i % 7]; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(q.x, q.y, 20 + after * 280, 6 + after * 60, 0, 0, TAU); ctx.stroke();
    });
  }
  // 하늘에 연달아 피는 불꽃
  for (let i = 0; i < n; i++) {
    const p = finaleSky(f, i);
    chrysanthemum(p.x, p.y, 78 + (i % 3) * 16, t - 1.3 - (i / n) * 0.55, PRISM_COLORS[i % 7], 14, i);
  }
  const cy = Math.max(290, f.y - 300);
  chrysanthemum(f.x, cy, 330, after, '#ffd740', 30, 0.1);
  chrysanthemum(f.x, cy, 225, after - 0.12, '#ff4081', 24, 0.25);
  chrysanthemum(f.x, cy, 130, after - 0.24, '#40c4ff', 18, 0);
  // 앵콜 불꽃 (별이 많을수록 더 많이)
  for (let i = 0; i < 2 + (star - 1) * 3; i++) {
    const side = i % 2 ? 1 : -1;
    chrysanthemum(f.x + side * (250 + Math.floor(i / 2) * 130), cy - 20 + (i % 3) * 70, 150, after - 0.35 - i * 0.07, PRISM_COLORS[(i * 3) % 7], 20, i);
  }
  ctx.globalCompositeOperation = 'source-over';
  // 색종이
  if (after > 0) {
    ctx.globalAlpha = clamp((FINALE_TAIL - after) / 0.4, 0, 1);
    for (let i = 0; i < 110; i++) {
      const x = f.x + ((i * 73) % 900) - 450 + Math.sin(after * 5 + i) * 22;
      const y = cy - 190 + ((i * 41) % 260) + after * (170 + (i % 7) * 38);
      ctx.fillStyle = PRISM_COLORS[i % 7]; ctx.fillRect(x, y, 5 + 6 * Math.abs(Math.sin(after * 9 + i)), 9);
    }
  }
  // 글자가 한 마디씩 찍힘
  ctx.globalAlpha = clamp((FINALE_MARK + FINALE_TAIL - t) / 0.35, 0, 1);
  const ty = Math.max(230, f.y - 400), mid = clamp(f.x, 450, WW - 450); // 맵 끝에서도 글자가 잘리지 않게
  if (after < 0) {
    if (t > 0.2) stamp('GRAND', mid - 175, ty, 76, '#ffd740', t - 0.2, -0.06);
    if (t > 0.65) stamp('FINALE', mid + 175, ty + 14, 76, '#ffd740', t - 0.65, 0.05);
  } else {
    stamp('GRAND FINALE!!', mid, cy + 25, 104, '#ff4081', after, -0.05);
  }
  ctx.restore();
}

/* ---------------------------- 전설: 백호 강림 ---------------------------- */
const CLAWS = [0.75, 1.0, 1.25], ROAR_AT = 1.65;
const tigerX = f => {
  const near = f.x - f.dir * 120;
  if (f.t < CLAWS[0]) return near - f.dir * 800 * (1 - clamp(f.t / CLAWS[0], 0, 1)) ** 2;
  return near + f.dir * clamp((f.t - CLAWS[0]) / 0.8, 0, 1) * 70;
};
function updateTiger(f) {
  if (f.t < 0) return true;
  if (once(f, 'in')) Sfx.siren();
  CLAWS.forEach((at, i) => {
    if (f.t < at || !once(f, 'claw' + i)) return;
    const x = clamp(f.x + f.dir * (i - 1) * 55, 14, WW - 14), y = groundAt(x);
    for (const e of legendFoes(f.owner)) {
      if (Math.hypot(e.x - x, e.y - y) < 85 + f.lv * 10) legendHit(f.owner, e, 0.13, f.lv, '#e0f7fa');
    }
    crater(x, y, 40 + f.lv * 4, true);
    Sfx.hit(); Sfx.explosion(40); G.shake = Math.max(G.shake, 20); G.screenFlash = Math.max(G.screenFlash, 0.25);
  });
  if (f.t >= ROAR_AT && once(f, 'roar')) {
    const y = groundAt(f.x);
    for (const e of within(f.owner, f.x, y, 135 + f.lv * 12)) {
      legendHit(f.owner, e, 0.23, f.lv, '#80deea');
      launch(e, (e.x >= f.x ? 1 : -1) * 320, -520);
    }
    for (let i = 0; i < 3; i++) ringAt(f.x, y - 40, 170 + i * 90, '224,247,250', 0.45 + i * 0.12);
    crater(f.x, y, 75);
    Sfx.ko(); Sfx.nuke(); G.shake = Math.max(G.shake, 38); G.screenFlash = 0.7;
    toast(f.x, y - 180, '🐅 크아아앙!!', '#e0f7fa');
  }
  return f.t < ROAR_AT + 0.75;
}
const WHITE_TIGER = { fur: '#f4f8fb', shade: '#b9cbd8', belly: '#ffffff', stripe: '#1f2a37', line: '#33495c', eye: '#00e5ff', nose: '#e58a9a', ear: '#f3a6b4' };

// 다리: 허벅지 → 관절 → 발. 외곽선을 먼저 굵게 긋고 안을 채움
function tigerLeg(pal, hip, knee, paw, color, wide) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [grow, col] of [[4, pal.line], [0, color]]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = wide + grow; ctx.beginPath(); ctx.moveTo(hip[0], hip[1]); ctx.quadraticCurveTo((hip[0] + knee[0]) / 2, (hip[1] + knee[1]) / 2, knee[0], knee[1]); ctx.stroke();
    ctx.lineWidth = wide * 0.62 + grow; ctx.beginPath(); ctx.moveTo(knee[0], knee[1]); ctx.lineTo(paw[0], paw[1]); ctx.stroke();
  }
  ctx.fillStyle = color; ctx.strokeStyle = pal.line; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(paw[0] + 5, paw[1] + 1, wide * 0.55, wide * 0.36, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8;
  for (let k = 0; k < 3; k++) { const cx = paw[0] + 8 + k * 4; ctx.beginPath(); ctx.moveTo(cx, paw[1] + 3); ctx.quadraticCurveTo(cx + 5, paw[1] + 4, cx + 4, paw[1] + 8); ctx.stroke(); }
  ctx.strokeStyle = pal.stripe; ctx.lineWidth = 3.5;
  for (const k of [0.3, 0.62]) {
    const x = lerp(knee[0], paw[0], k), y = lerp(knee[1], paw[1], k);
    ctx.beginPath(); ctx.moveTo(x - wide * 0.28, y - 2); ctx.quadraticCurveTo(x, y + 3, x + wide * 0.14, y); ctx.stroke();
  }
}
// 어깨·허벅지: 다리 윗부분 외곽선을 지워 몸통과 이어 보이게
function tigerHaunch(pal, x, y, rx, ry, tilt) {
  ctx.fillStyle = pal.fur; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, tilt, 0, TAU); ctx.fill();
  ctx.strokeStyle = pal.line; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, tilt, 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.fillStyle = pal.stripe;
  tigerStripe([x - rx * 0.55, y - ry * 0.65, x - rx * 0.05, y - ry * 0.2, x - rx * 0.6, y + ry * 0.4, 3.5]);
  tigerStripe([x + rx * 0.1, y - ry * 0.8, x + rx * 0.55, y - ry * 0.25, x + rx * 0.05, y + ry * 0.25, 3.5]);
}
// 끝이 뾰족한 줄무늬
function tigerStripe(pts) {
  const [x0, y0, cx, cy, x1, y1, w] = pts;
  ctx.beginPath(); ctx.moveTo(x0 - w, y0); ctx.quadraticCurveTo(cx - w * 0.4, cy, x1, y1); ctx.quadraticCurveTo(cx + w, cy, x0 + w, y0); ctx.closePath(); ctx.fill();
}
// 오른쪽을 보는 달리는 호랑이. 몸 중심이 (0,0), 발끝이 y=56
function tigerFigure(pal, t, run, roar) {
  const g = t * 15, swing = (off, amp) => run ? Math.sin(g + off) * amp : 0, hop = (off) => run ? Math.max(0, Math.cos(g + off)) * 13 : 0;
  // 꼬리 (고리 무늬)
  const wag = Math.sin(t * 7) * 9;
  const tail = k => { const u = 1 - k; return [u * u * u * -70 + 3 * u * u * k * -128 + 3 * u * k * k * -150 + k * k * k * -112, u * u * u * -12 + 3 * u * u * k * 6 + 3 * u * k * k * (-52 + wag) + k * k * k * (-66 + wag)]; };
  ctx.lineCap = 'round';
  for (const [grow, col] of [[4, pal.line], [0, pal.fur]]) {
    for (let i = 0; i < 20; i++) {
      ctx.strokeStyle = col; ctx.lineWidth = 17 - i * 0.35 + grow;
      ctx.beginPath(); ctx.moveTo(...tail(i / 20)); ctx.lineTo(...tail((i + 1) / 20)); ctx.stroke();
    }
  }
  ctx.strokeStyle = pal.stripe;
  for (const i of [5, 9, 13, 17, 19]) { ctx.lineWidth = 17 - i * 0.35; ctx.lineCap = i === 19 ? 'round' : 'butt'; ctx.beginPath(); ctx.moveTo(...tail(i / 20)); ctx.lineTo(...tail((i + (i === 19 ? 1 : 0.9)) / 20)); ctx.stroke(); }
  // 먼 쪽 다리
  tigerLeg(pal, [-48, 4], [-62 + swing(2.6, 18), 30], [-50 + swing(2.6, 32), 51 - hop(2.6)], pal.shade, 19);
  tigerLeg(pal, [46, 2], [52 + swing(0.5, 16), 29], [62 + swing(0.5, 30), 51 - hop(0.5)], pal.shade, 18);
  // 몸통: 솟은 어깨, 잘록한 허리, 큰 뒷다리
  const body = () => {
    ctx.beginPath(); ctx.moveTo(-76, -8);
    ctx.bezierCurveTo(-74, -38, -42, -40, -20, -29);
    ctx.bezierCurveTo(2, -22, 20, -48, 48, -45);
    ctx.bezierCurveTo(72, -43, 82, -24, 80, -2);
    ctx.bezierCurveTo(78, 20, 58, 28, 38, 23);
    ctx.bezierCurveTo(16, 17, -6, 11, -28, 17);
    ctx.bezierCurveTo(-54, 30, -80, 16, -76, -8);
    ctx.closePath();
  };
  body(); ctx.fillStyle = pal.fur; ctx.fill();
  ctx.save(); body(); ctx.clip();
  ctx.fillStyle = pal.shade; ctx.beginPath(); ctx.ellipse(-2, 34, 90, 22, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = pal.stripe;
  for (const st of [[-62, -40, -50, -16, -68, 6, 6], [-42, -42, -30, -20, -46, 2, 7], [-20, -36, -12, -16, -24, -2, 5], [-2, -34, 8, -12, -6, 8, 6], [18, -44, 30, -20, 16, 4, 7], [40, -50, 50, -30, 38, -10, 6], [-10, 26, -4, 12, -12, 2, 5], [14, 28, 22, 14, 12, 6, 5], [-58, 28, -46, 14, -56, 4, 5]]) tigerStripe(st);
  ctx.restore();
  body(); ctx.strokeStyle = pal.line; ctx.lineWidth = 2.5; ctx.stroke();
  // 가까운 쪽 다리 (앞발은 할퀼 때 치켜듦)
  tigerLeg(pal, [-54, 2], [-38 + swing(Math.PI, 20), 28], [-52 + swing(Math.PI, 34), 53 - hop(Math.PI)], pal.fur, 22);
  tigerHaunch(pal, -51, 1, 23, 22, 0.5);
  const strike = run ? 0 : CLAWS.reduce((m, at) => Math.max(m, 1 - Math.abs(t - at) / 0.12), 0);
  tigerLeg(pal, [54, -6], [lerp(60 + swing(3.7, 18), 104, strike), lerp(28, -6, strike)], [lerp(70 + swing(3.7, 32), 138, strike), lerp(53 - hop(3.7), 2, strike)], pal.fur, 21);
  tigerHaunch(pal, 54, -7, 16, 20, -0.35);
  // 머리
  ctx.save(); ctx.translate(86, -28); ctx.rotate(-0.16 * roar + (run ? Math.sin(g) * 0.04 : 0));
  ctx.lineJoin = 'round';
  const shape = (pts, fill, line = 2.5) => { ctx.beginPath(); pts.forEach(([c, ...v], i) => { if (c === 'M') ctx.moveTo(...v); else if (c === 'L') ctx.lineTo(...v); else ctx.quadraticCurveTo(...v); }); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (line) { ctx.strokeStyle = pal.line; ctx.lineWidth = line; ctx.stroke(); } };
  // 귀
  for (const [ex, ey, col] of [[9, -27, pal.shade], [-17, -25, pal.fur]]) {
    shape([['M', ex - 12, ey + 6], ['Q', ex - 12, ey - 18, ex + 1, ey - 17], ['Q', ex + 13, ey - 14, ex + 12, ey + 4]], col);
    shape([['M', ex - 6, ey + 2], ['Q', ex - 6, ey - 10, ex + 1, ey - 10], ['Q', ex + 7, ey - 8, ex + 6, ey + 1]], pal.ear, 0);
  }
  // 벌린 입 (아래턱)
  const jaw = 5 + roar * 22;
  shape([['M', 6, 8], ['L', 46, 7], ['Q', 40, 12 + jaw, 24, 14 + jaw], ['Q', 8, 12 + jaw * 0.7, 2, 14]], '#8e1220');
  shape([['M', 14, 12 + jaw * 0.7], ['Q', 26, 6 + jaw * 0.6, 36, 11 + jaw * 0.75], ['Q', 24, 14 + jaw, 14, 12 + jaw * 0.7]], '#ff6f81', 0);
  shape([['M', 2, 14], ['Q', 12, 14 + jaw, 26, 15 + jaw], ['Q', 40, 13 + jaw, 44, 6 + jaw], ['Q', 43, 22 + jaw, 24, 23 + jaw], ['Q', 4, 22 + jaw * 0.7, -4, 18]], pal.fur);
  ctx.fillStyle = '#ffffff';
  for (const [tx, ty] of [[22, 15 + jaw], [35, 12 + jaw * 0.85]]) { ctx.beginPath(); ctx.moveTo(tx - 4, ty); ctx.lineTo(tx + 1, ty - 8 - roar * 4); ctx.lineTo(tx + 4, ty - 1); ctx.fill(); }
  // 두상과 볼 갈기
  shape([['M', -26, -18], ['Q', -8, -39, 16, -29], ['Q', 30, -22, 32, -10], ['Q', 50, -8, 51, 1], ['Q', 50, 12, 36, 10], ['L', 14, 11], ['L', 3, 15], ['L', 6, 25], ['L', -8, 20], ['L', -10, 33], ['L', -21, 22], ['L', -32, 29], ['L', -30, 13], ['L', -43, 12], ['L', -32, 1], ['Q', -36, -10, -26, -18]], pal.fur);
  // 주둥이 · 송곳니
  ctx.fillStyle = pal.belly; ctx.beginPath(); ctx.ellipse(34, 2, 17, 10, 0.08, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = pal.line; ctx.lineWidth = 1;
  for (const tx of [22, 41]) { ctx.beginPath(); ctx.moveTo(tx - 4, 9); ctx.quadraticCurveTo(tx, 17, tx - 1, 23 + roar * 3); ctx.quadraticCurveTo(tx + 6, 15, tx + 5, 9); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  shape([['M', 40, -9], ['Q', 49, -12, 53, -6], ['Q', 51, 1, 46, 2], ['Q', 41, -2, 40, -9]], pal.nose, 2);
  ctx.strokeStyle = pal.line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(46, 2); ctx.lineTo(45, 7); ctx.quadraticCurveTo(36, 12, 28, 7); ctx.stroke();
  // 콧등과 사나운 눈
  ctx.beginPath(); ctx.moveTo(20, -20); ctx.quadraticCurveTo(28, -11, 41, -10); ctx.stroke();
  ctx.save(); ctx.shadowColor = pal.eye; ctx.shadowBlur = 14;
  shape([['M', 3, -11], ['Q', 12, -19, 24, -9], ['Q', 12, -4, 3, -11]], pal.eye, 0);
  ctx.restore();
  ctx.fillStyle = '#0b1620'; ctx.beginPath(); ctx.ellipse(15, -10.5, 1.8, 4.6, -0.15, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(11, -12.5, 1.6, 0, TAU); ctx.fill();
  shape([['M', -1, -20], ['Q', 14, -21, 28, -10], ['Q', 13, -14, 1, -13]], pal.stripe, 0);
  // 이마·볼 줄무늬
  ctx.fillStyle = pal.stripe;
  for (const st of [[-4, -33, 0, -27, -4, -22, 2.5], [6, -32, 10, -27, 8, -22, 2.5], [-16, -29, -9, -24, -14, -16, 3], [-33, -6, -22, -5, -12, -8, 3], [-38, 11, -24, 7, -12, 3, 3.5], [-26, 24, -18, 15, -8, 11, 3]]) tigerStripe(st);
  ctx.strokeStyle = pal.stripe; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-3, -28); ctx.lineTo(13, -27); ctx.stroke();
  // 수염
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.4;
  for (const [dy, ex, ey] of [[0, 74, -3], [4, 73, 11], [7, 64, 23]]) { ctx.beginPath(); ctx.moveTo(37, dy); ctx.quadraticCurveTo(58, dy - 3, ex, ey); ctx.stroke(); }
  ctx.fillStyle = pal.line;
  for (const [dx, dy] of [[31, 0], [34, 4], [38, 1]]) { ctx.beginPath(); ctx.arc(dx, dy, 1.2, 0, TAU); ctx.fill(); }
  ctx.restore();
}

function drawTiger(f) {
  if (f.t < 0) return;
  const x = tigerX(f), gy = groundAt(clamp(x, 0, WW - 1));
  const run = f.t < CLAWS[0];
  const lift = run ? Math.abs(Math.sin(f.t * 9)) * 40 : 8;
  const fade = clamp((ROAR_AT + 0.75 - f.t) / 0.4, 0, 1);
  // 질주하는 동안: 뒤로 눈보라 먼지 + 잔상
  if (run && fade > 0) {
    ctx.save();
    for (let k = 0; k < fxN(10); k++) {
      const u = (f.t * 2.4 + hash01(k)) % 1, px = x - f.dir * (30 + u * 280), py = groundAt(clamp(px, 0, WW - 1)) - 6 - u * 60, r = 12 + u * 34;
      ctx.fillStyle = `rgba(225,245,254,${(1 - u) * 0.45})`; ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
    }
    ctx.restore();
    if (fxLevel() >= 1) for (let k = 3; k >= 1; k--) {
      ctx.save(); ctx.globalAlpha = fade * (0.2 - k * 0.04);
      ctx.translate(x - f.dir * 46 * k, gy - 78 - lift + k * 4); ctx.scale(f.dir * 1.35, 1.35);
      tigerFigure(WHITE_TIGER, f.t - 0.03 * k, true, 0.3);
      ctx.restore();
    }
  }
  ctx.save();
  ctx.globalAlpha = fade;
  ctx.translate(x, gy - 78 - lift); ctx.scale(f.dir * 1.35, 1.35);
  // 푸른 영기
  const aura = ctx.createRadialGradient(10, -10, 10, 10, -10, 150);
  aura.addColorStop(0, 'rgba(128,222,234,0.42)'); aura.addColorStop(1, 'rgba(128,222,234,0)');
  ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(10, -10, 150, 0, TAU); ctx.fill();
  tigerFigure(WHITE_TIGER, f.t, run, f.t >= ROAR_AT ? 1 : 0.3);
  ctx.restore();
  // 발톱 자국: 끝이 가늘어지는 초승달 세 줄 + 얼음 파편
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  CLAWS.forEach((at, i) => {
    const age = f.t - at;
    if (age < 0 || age > 0.4) return;
    const k = 1 - age / 0.4, sweep = Math.min(1, age / 0.1);
    const cx = f.x + f.dir * (i - 1) * 55, cy = groundAt(cx) - 70, flip = i % 2 ? -1 : 1;
    for (let l = -1; l <= 1; l++) {
      const ox = l * 30, p0 = [cx - 90 * flip + ox, cy - 90], p1 = [cx + l * 30 + 20, cy], p2 = [cx + 70 * flip + ox, cy + 90];
      for (const [w, col] of [[22, `rgba(128,222,234,${0.5 * k})`], [8, `rgba(255,255,255,${k})`]]) {
        ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]);
        const ex = lerp(p0[0], p2[0], sweep), ey = lerp(p0[1], p2[1], sweep);
        ctx.quadraticCurveTo(p1[0] - w * 0.6, p1[1], ex, ey); ctx.quadraticCurveTo(p1[0] + w * 0.6, p1[1], p0[0], p0[1]); ctx.fill();
      }
    }
    ctx.fillStyle = `rgba(225,250,255,${k})`;
    for (let m = 0; m < fxN(8); m++) {
      const an = hash01(i * 11 + m) * TAU, d = 20 + age * 260 * (0.4 + hash01(m + i));
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d - 8); ctx.lineTo(cx + Math.cos(an) * d + 5, cy + Math.sin(an) * d); ctx.lineTo(cx + Math.cos(an) * d, cy + Math.sin(an) * d + 8); ctx.lineTo(cx + Math.cos(an) * d - 5, cy + Math.sin(an) * d); ctx.fill();
    }
  });
  // 포효: 입에서 퍼지는 음파 고리
  const rt = f.t - ROAR_AT;
  if (rt >= 0 && rt < 0.6) {
    const mx = x + f.dir * 190, my = gy - 78 - lift - 40;
    for (let r = 0; r < 3; r++) {
      const u = rt - r * 0.1; if (u < 0) continue;
      ctx.strokeStyle = `rgba(160,235,250,${(1 - u / 0.6) * 0.8})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(mx, my, 20 + u * 420, f.dir > 0 ? -0.9 : Math.PI - 0.9, f.dir > 0 ? 0.9 : Math.PI + 0.9); ctx.stroke();
    }
  }
  ctx.restore();
}

/* ---------------------------- 전설: 심해의 아가리 ---------------------------- */
const SHARK_UP = 1.3, SHARK_SPIT = 1.85;
function updateShark(f) {
  if (f.t < 0) return true;
  if (once(f, 'tide')) Sfx.poison();
  if (f.t < SHARK_UP) { G.shake = Math.max(G.shake, 4); return true; }
  if (once(f, 'bite')) {
    const y = groundAt(f.x);
    for (const e of within(f.owner, f.x, y, 110 + f.lv * 12)) {
      legendHit(f.owner, e, 0.44, f.lv, '#4fc3f7');
      launch(e, 0, -760);
    }
    crater(f.x, y, 78 + f.lv * 8);
    burst(f.x, y - 10, 60, { colors: ['#e1f5fe', '#4fc3f7', '#0277bd'], speed: 620, life: 1.0, size: 5, spread: 1.6, kind: 'spark' });
    Sfx.nuke(); Sfx.ko(); G.shake = Math.max(G.shake, 36); G.screenFlash = 0.5;
  }
  if (f.t >= SHARK_SPIT && once(f, 'spit')) {
    for (const e of legendFoes(f.owner)) {
      if (Math.abs(e.x - f.x) < 100 + f.lv * 12 && e.air) {
        legendHit(f.owner, e, 0.16, f.lv, '#81d4fa');
        launch(e, (e.x >= WW / 2 ? -1 : 1) * 330, -420);
      }
    }
    ringAt(f.x, f.base - 190, 170, '129,212,250', 0.5);
    Sfx.explosion(80); toast(f.x, f.base - 250, '🦈 퉤!', '#81d4fa');
  }
  return f.t < SHARK_SPIT + 0.7;
}
function sharkFin(x, y, d, sc) { // 수면을 가르는 등지느러미
  ctx.fillStyle = '#37474f'; ctx.strokeStyle = '#1c2a31'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 22 * d * sc, y + 8); ctx.quadraticCurveTo(x - 4 * d * sc, y - 40 * sc, x + 20 * d * sc, y - 34 * sc); ctx.quadraticCurveTo(x + 6 * d * sc, y - 10 * sc, x + 24 * d * sc, y + 8); ctx.closePath(); ctx.fill(); ctx.stroke();
}
function drawShark(f) {
  if (f.t < 0) return;
  ctx.save();
  const sea = Math.min(1, f.t / 0.35) * clamp((SHARK_SPIT + 0.7 - f.t) / 0.45, 0, 1);
  // 땅이 바다처럼 출렁
  for (const [lift, col] of [[26, 'rgba(2,119,189,0.5)'], [13, 'rgba(79,195,247,0.55)']]) {
    ctx.fillStyle = col; ctx.beginPath();
    for (let dx = -320; dx <= 320; dx += 16) {
      const x = clamp(f.x + dx, 0, WW - 1), edge = 1 - Math.abs(dx) / 340;
      const y = groundAt(x) - sea * edge * (lift + Math.sin(dx / 30 + f.t * 9 + lift) * 10);
      if (dx === -320) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let dx = 320; dx >= -320; dx -= 16) { const x = clamp(f.x + dx, 0, WW - 1); ctx.lineTo(x, groundAt(x) + 18); }
    ctx.closePath(); ctx.fill();
  }
  // 수면 거품 줄
  ctx.strokeStyle = `rgba(255,255,255,${0.5 * sea})`; ctx.lineWidth = 3; ctx.beginPath();
  for (let dx = -300; dx <= 300; dx += 14) {
    const x = clamp(f.x + dx, 0, WW - 1), edge = 1 - Math.abs(dx) / 340;
    const y = groundAt(x) - sea * edge * (26 + Math.sin(dx / 30 + f.t * 9 + 26) * 10) - 2;
    if (dx === -300) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  if (f.t < SHARK_UP) {
    // 맴도는 상어 떼: 지느러미 + 갈라지는 물결 꼬리
    for (let i = 0; i < 4; i++) {
      const ang = f.t * (3.4 + f.t * 2.5) + i * TAU / 4, rad = 240 - 170 * (f.t / SHARK_UP);
      const x = clamp(f.x + Math.cos(ang) * rad, 8, WW - 8), y = groundAt(x) - 22 * sea;
      const d = Math.sin(ang) > 0 ? -1 : 1;
      ctx.strokeStyle = `rgba(225,245,254,${0.6 * sea})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x + d * 18, y + 6); ctx.lineTo(x + d * 70, y - 6); ctx.moveTo(x + d * 18, y + 10); ctx.lineTo(x + d * 62, y + 20); ctx.stroke();
      sharkFin(x, y, d, 1);
    }
  } else {
    const q = (f.t - SHARK_UP) / (SHARK_SPIT + 0.7 - SHARK_UP);
    const rise = Math.sin(clamp(q, 0, 1) * Math.PI) ** 0.55 * 290;
    const cy = f.base + 150 - rise;
    const open = f.t < SHARK_UP + 0.22 ? 1 : f.t < SHARK_SPIT ? 0.08 : 0.9;
    // 솟구치는 물기둥 (상어 아래)
    const colTop = cy + 60, colBot = f.base + 40;
    if (colBot > colTop) {
      const g = ctx.createLinearGradient(0, colTop, 0, colBot); g.addColorStop(0, 'rgba(225,245,254,0.7)'); g.addColorStop(1, 'rgba(2,119,189,0.55)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(f.x - 70, colBot);
      for (let k = 0; k <= 8; k++) ctx.lineTo(f.x - 56 + Math.sin(f.t * 14 + k) * 6, lerp(colBot, colTop, k / 8));
      for (let k = 8; k >= 0; k--) ctx.lineTo(f.x + 56 + Math.sin(f.t * 12 + k * 1.3) * 6, lerp(colBot, colTop, k / 8));
      ctx.lineTo(f.x + 70, colBot); ctx.closePath(); ctx.fill();
    }
    // 상어 본체: 머리를 위로 치켜든 정면 도약
    ctx.save(); ctx.translate(f.x, cy); ctx.scale(f.dir || 1, 1); ctx.rotate(-Math.PI / 2 + Math.sin(f.t * 6) * 0.03);
    sharkBody(f.t * 0.6, open);
    ctx.restore();
    // 물방울: 포물선으로 튀어 오름
    ctx.fillStyle = 'rgba(225,245,254,0.9)';
    for (let k = 0; k < fxN(22); k++) {
      const u = (f.t - SHARK_UP) * 0.9 + hash01(k) * 0.3, vx = (hash01(k * 3) - 0.5) * 520, vy = -(260 + hash01(k * 5) * 520);
      const bx = f.x + vx * u, by = f.base + 60 + vy * u + 1100 * u * u;
      if (u > 0 && by < f.base + 80) { ctx.beginPath(); ctx.arc(bx, by, 3 + hash01(k + 9) * 4, 0, TAU); ctx.fill(); }
    }
    // 입을 다무는 순간 충격 고리
    const bt = f.t - SHARK_UP;
    if (bt > 0 && bt < 0.5) {
      ctx.strokeStyle = `rgba(225,245,254,${1 - bt / 0.5})`; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(f.x, f.base + 40, 60 + bt * 520, 14 + bt * 90, 0, 0, TAU); ctx.stroke();
    }
  }
  ctx.restore();
}

/* ---------------------------- 전설: 8서클 마법 · 메테오 ---------------------------- */
const CIRCLE_STEP = 0.14, METEOR_START = 1.45, METEOR_HIT = 2.45;
const circleY = f => Math.max(350, f.y - 380);
function meteorAt(f, k) {
  const sx = f.x - f.dir * 260, sy = circleY(f) - 40;
  return { x: lerp(sx, f.x, k), y: lerp(sy, f.y - 10, k * k) };
}
function updateCircle8(f) {
  if (f.t < 0) return true;
  const ring = Math.min(8, Math.floor(f.t / CIRCLE_STEP) + 1);
  if (ring > (f.ring || 0)) { f.ring = ring; Sfx.crate(); }
  if (f.t >= METEOR_START && once(f, 'call')) Sfx.siren();
  if (f.t < METEOR_HIT) { if (f.t > METEOR_START) G.shake = Math.max(G.shake, 7); return true; }
  if (once(f, 'impact')) {
    const R = 185 + f.lv * 16;
    for (const e of within(f.owner, f.x, f.y, R)) {
      legendHit(f.owner, e, 0.62, f.lv, '#ff6d00');
      launch(e, (e.x >= f.x ? 1 : -1) * 340, -560);
    }
    crater(f.x, f.y, R * 0.82);
    startNukeFx(f.x, f.y, 0.75);
    G.screenFlash = 1; G.shake = Math.max(G.shake, 60); Sfx.nuke(); Sfx.ko();
    burst(f.x, f.y - 20, 90, { colors: FIRE_COLORS, speed: 760, life: 1.3, size: 6, kind: 'spark' });
  }
  return f.t < METEOR_HIT + 0.9;
}
function drawCircle8(f) {
  if (f.t < 0) return;
  const cx = f.x - f.dir * 150, cy = circleY(f);
  const fade = clamp((METEOR_HIT - f.t) / 0.3, 0, 1);
  ctx.save();
  if (fade > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade;
    ctx.translate(cx, cy); ctx.scale(1, 0.62);
    const rings = Math.min(8, f.t / CIRCLE_STEP + 1);
    for (let i = 0; i < Math.floor(rings); i++) {
      const r = 46 + i * 36, spin = f.t * (i % 2 ? -1.4 : 1.1) * (1 + i * 0.08);
      ctx.strokeStyle = i % 2 ? '#e040fb' : '#40c4ff'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      for (let j = 0; j < 6 + i * 2; j++) {
        const a = spin + j * TAU / (6 + i * 2);
        ctx.fillRect(Math.cos(a) * (r - 15) - 3, Math.sin(a) * (r - 15) - 3, 6, 6);
      }
      if (i % 3 === 1) {
        ctx.lineWidth = 2; ctx.beginPath();
        for (let j = 0; j <= 3; j++) { const a = spin + j * TAU / 3; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        ctx.stroke();
      }
      // 룬 눈금: 고리 바깥으로 짧은 획
      ctx.lineWidth = 2; ctx.globalAlpha = fade * 0.8; ctx.beginPath();
      for (let j = 0; j < 24; j++) { const a = -spin * 0.5 + j * TAU / 24, l = j % 3 === 0 ? 9 : 4; ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); ctx.lineTo(Math.cos(a) * (r + l), Math.sin(a) * (r + l)); }
      ctx.stroke(); ctx.globalAlpha = fade;
    }
    // 중심 육망성과 빛
    if (rings >= 3) {
      const R0 = 46 + (Math.min(8, Math.floor(rings)) - 1) * 36;
      const cg = ctx.createRadialGradient(0, 0, 4, 0, 0, R0); cg.addColorStop(0, 'rgba(224,170,255,0.5)'); cg.addColorStop(1, 'rgba(64,196,255,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, R0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
      for (const dir of [1, -1]) { ctx.beginPath(); for (let j = 0; j <= 3; j++) { const a = f.t * 0.8 * dir + j * TAU / 3 + (dir > 0 ? 0 : Math.PI / 3); ctx.lineTo(Math.cos(a) * R0 * 0.9, Math.sin(a) * R0 * 0.9); } ctx.stroke(); }
    }
    ctx.restore();
    // 서클에서 하늘로 오르는 마력 불씨
    if (rings > 2) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#e1bee7'; ctx.globalAlpha = fade * 0.9; for (let m = 0; m < fxN(14); m++) { const u = (f.t * 0.7 + hash01(m)) % 1; ctx.fillRect(cx + (hash01(m * 3) - 0.5) * 300 * (0.5 + u * 0.5) - 1.5, cy - u * 240, 3, 3); } ctx.restore(); }
    if (f.t < METEOR_START) {
      ctx.globalAlpha = 1;
      const shown = Math.min(8, Math.floor(rings));
      bigText(`${shown === 8 ? 7 + cardStar(f.owner, 'circle8') : shown} 서클`, cx, cy - 215, 46, '#e1bee7');
    } else {
      ctx.globalAlpha = fade; bigText('메 · 테 · 오', cx, cy - 215, 66, '#ffab40');
    }
  }
  if (f.t >= METEOR_START && f.t < METEOR_HIT) {
    const k = (f.t - METEOR_START) / (METEOR_HIT - METEOR_START), p = meteorAt(f, k);
    const R = 42 + 100 * Math.min(1, k * 1.6);
    const ang = Math.atan2(p.y - meteorAt(f, Math.max(0, k - 0.05)).y, p.x - meteorAt(f, Math.max(0, k - 0.05)).x);
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.save(); ctx.rotate(ang); ctx.globalCompositeOperation = 'lighter';
    for (const [len, w, col] of [[4.2, 1.15, 'rgba(255,61,0,0.45)'], [3, 0.85, 'rgba(255,145,0,0.6)'], [1.9, 0.55, 'rgba(255,230,140,0.8)']]) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, -R * w); ctx.lineTo(-R * len - Math.sin(f.t * 40) * 20, 0); ctx.lineTo(0, R * w); ctx.arc(0, 0, R * w, Math.PI / 2, -Math.PI / 2, true); ctx.fill();
    }
    ctx.restore();
    ctx.rotate(f.t * 3);
    ctx.fillStyle = '#4e342e'; ctx.beginPath();
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, rr_ = R * (0.9 + 0.13 * Math.sin(i * 5.3)); ctx.lineTo(Math.cos(a) * rr_, Math.sin(a) * rr_); }
    ctx.closePath(); ctx.fill();
    const rg = ctx.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R); rg.addColorStop(0, '#8d6e63'); rg.addColorStop(1, '#3e2723');
    ctx.fillStyle = rg; ctx.fill();
    ctx.strokeStyle = '#ff9100'; ctx.lineWidth = 7; ctx.stroke();
    ctx.fillStyle = 'rgba(30,12,8,0.55)'; // 크레이터
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 2.7) * R * 0.5, Math.sin(i * 2.7) * R * 0.5, R * (0.1 + (i % 3) * 0.05), 0, TAU); ctx.fill(); }
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = '#ff6d00'; // 갈라진 틈의 용암빛
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 1.9 + 1) * R * 0.7, Math.sin(i * 1.9 + 1) * R * 0.7, R * 0.07, 0, TAU); ctx.fill(); }
    ctx.restore();
    // 떨어지는 불똥
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let m = 0; m < fxN(16); m++) { const u = (f.t * 3 + hash01(m)) % 1, q = meteorAt(f, Math.max(0, k - u * 0.16)); ctx.fillStyle = `rgba(255,${150 + (m * 13) % 90},60,${1 - u})`; ctx.fillRect(q.x + (hash01(m * 7) - 0.5) * R * 1.4, q.y + (hash01(m * 5) - 0.5) * R * 1.4, 4, 4); }
    ctx.restore();
    // 낙하 지점 조준 고리
    ctx.save(); ctx.strokeStyle = `rgba(255,109,0,${0.5 + 0.4 * Math.sin(f.t * 22)})`; ctx.lineWidth = 4;
    const tr = (190 + f.lv * 16) * (1.2 - k * 0.2), gy0 = f.y; ctx.beginPath(); ctx.ellipse(f.x, gy0, tr, tr * 0.22, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(f.x, gy0, tr * 0.55, tr * 0.12, 0, 0, TAU); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}

/* ---------------------------- 전설: 필살 기공포 ---------------------------- */
const KI_FIRE = 1.15, KI_END = 2.05, KI_WORDS = ['필!', '살!', '기!', '공!', '포!!'];
function kiLine(f) {
  const a = { x: f.owner.x, y: f.owner.y - 22 * f.owner.stats.tankScale };
  const dx = f.x - a.x, dy = (f.y - 15) - a.y, d = Math.hypot(dx, dy) || 1;
  const reach = d + 420;
  return { a, b: { x: a.x + dx / d * reach, y: a.y + dy / d * reach }, ang: Math.atan2(dy, dx), reach };
}
function updateKiBeam(f) {
  // 기를 모을 때는 내 탱크를, 발사하면 착탄 지점 쪽을 비춤
  f.camX = f.t < KI_FIRE ? f.owner.x : f.x;
  if (f.t < 0) return true;
  const word = Math.min(KI_WORDS.length, Math.floor(f.t / 0.2) + 1);
  if (f.t < KI_FIRE && word > (f.word || 0)) { f.word = word; Sfx.thud(); G.shake = Math.max(G.shake, 8 + word * 2); }
  if (f.t < KI_FIRE) return true;
  if (once(f, 'fire')) { f.line = kiLine(f); Sfx.nuke(); G.screenFlash = 0.8; }
  [0, 0.25, 0.5].forEach((at, i) => {
    if (f.t < KI_FIRE + at || !once(f, 'tick' + i)) return;
    for (const e of hostileTanks(f.owner)) {
      if (distToSegment(e.x, e.y - 15, f.line.a, f.line.b) < 52 + f.lv * 7 + 14 * e.stats.tankScale) {
        legendHit(f.owner, e, 0.2, f.lv, '#80d8ff');
        if (i === 2) launch(e, Math.cos(f.line.ang) * 420, -380);
      }
    }
    crater(f.x + Math.cos(f.line.ang) * i * 42, f.y + Math.sin(f.line.ang) * i * 20, 54 + f.lv * 5, i === 1);
  });
  if (f.t < KI_END) G.shake = Math.max(G.shake, 18);
  return f.t < KI_END + 0.3;
}
function drawKiBeam(f) {
  if (f.t < 0) return;
  ctx.save();
  if (f.t < KI_FIRE) {
    const line = kiLine(f), k = f.t / KI_FIRE;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(line.a.x, line.a.y);
    const r = 14 + 46 * k + Math.sin(f.t * 50) * 4;
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, 'rgba(64,196,255,0.9)'); g.addColorStop(1, 'rgba(41,98,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(179,229,252,0.9)'; ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12 + f.t * 3, d = (1 - ((f.t * 2.4 + i * 0.23) % 1)) * 150 + r;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * d, Math.sin(a) * d); ctx.lineTo(Math.cos(a) * (d - 24), Math.sin(a) * (d - 24)); ctx.stroke();
    }
    ctx.restore();
    // 모이는 기: 번개 가닥이 구체 둘레를 휘감음 + 바닥 먼지 원
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(200,240,255,0.9)'; ctx.lineWidth = 2;
    for (let b = 0; b < fxN(6); b++) {
      const a0 = hash01(b + Math.floor(f.t * 14) * 7) * TAU; ctx.beginPath();
      for (let j = 0; j <= 6; j++) { const rr0 = (20 + 40 * k) * (j / 6) + 10, a1 = a0 + (hash01(b * 5 + j + Math.floor(f.t * 20)) - 0.5) * 1.1; ctx.lineTo(line.a.x + Math.cos(a1) * rr0, line.a.y + Math.sin(a1) * rr0); }
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(150,220,255,${0.5 * k})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(line.a.x, f.owner.y + 6, 40 + 90 * k, 8 + 14 * k, 0, 0, TAU); ctx.stroke(); ctx.restore();
    const n = Math.min(KI_WORDS.length, f.word || 0);
    const tx = clamp(line.a.x, 260, WW - 260);
    for (let i = 0; i < n; i++) bigText(KI_WORDS[i], tx + (i - 2) * 92 + (i === 4 ? 28 : 0), line.a.y - 150 - (i === n - 1 ? 10 : 0), i === n - 1 ? 74 : 56, '#80d8ff');
  } else if (f.line) {
    const fade = f.t < KI_END ? 1 : clamp(1 - (f.t - KI_END) / 0.3, 0, 1);
    const grow = Math.min(1, (f.t - KI_FIRE) / 0.12);
    const w = (96 + f.lv * 12) * fade * (1 + Math.sin(f.t * 53) * 0.07);
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(f.line.a.x, f.line.a.y); ctx.rotate(f.line.ang);
    const gold = cardStar(f.owner, 'kibeam') >= 3;
    for (const [mul, col] of [[1.5, gold ? 'rgba(255,111,0,0.4)' : 'rgba(41,98,255,0.35)'], [1, gold ? 'rgba(255,196,0,0.7)' : 'rgba(64,196,255,0.65)'], [0.6, gold ? 'rgba(255,241,160,0.8)' : 'rgba(130,200,255,0.7)'], [0.22, '#ffffff']]) {
      ctx.fillStyle = col; rr(0, -w * mul / 2, Math.max(w * mul, f.line.reach * grow), w * mul, w * mul / 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 0, w * mul * 0.75, 0, TAU); ctx.fill();
    }
    // 빔 속을 흐르는 에너지 줄무늬 + 나선 불꽃
    const L = f.line.reach * grow;
    ctx.strokeStyle = gold ? 'rgba(255,200,90,0.55)' : 'rgba(41,121,255,0.6)'; ctx.lineWidth = 4;
    for (let sd = 0; sd < 2; sd++) {
      ctx.beginPath();
      for (let x = 0; x <= L; x += 18) ctx.lineTo(x, Math.sin(x * 0.03 - f.t * 38 + sd * Math.PI) * w * 0.3);
      ctx.stroke();
    }
    ctx.fillStyle = gold ? 'rgba(255,214,0,0.5)' : 'rgba(0,176,255,0.55)';
    for (let m = 0; m < fxN(24); m++) { const x = ((m * 97 + f.t * 2400) % Math.max(1, L)); ctx.fillRect(x, (hash01(m * 3) - 0.5) * w * 0.9, 18, 3); }
    // 발사구 섬광
    const mg = ctx.createRadialGradient(0, 0, 4, 0, 0, w * 1.1); mg.addColorStop(0, 'rgba(180,235,255,0.55)'); mg.addColorStop(1, 'rgba(64,196,255,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(0, 0, w * 1.1, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/* ---------------------------- 등록 ---------------------------- */
const hookFinale = (ctx_, owner) => {
  if (!legendOnce(ctx_, 'finale')) return;
  spawnLegend('finale', ctx_, owner, owner.stats.finale);
  legendCutin(owner, 'finale');
};
const hookTiger = legendCard('tiger', (c, o) => ({ dir: dirToEnemy(o, c.x) }));
const hookShark = (ctx_, owner) => {
  if (!legendOnce(ctx_, 'shark')) return;
  const e = nearestFoe(owner, ctx_.x, ctx_.y, 230);
  const x = clamp(e ? e.x : ctx_.x, 30, WW - 30);
  spawnLegend('shark', { x, y: ctx_.y }, owner, owner.stats.shark, { base: groundAt(x) });
  legendCutin(owner, 'shark');
};
const hookCircle8 = legendCard('circle8', (c, o) => ({ dir: dirToEnemy(o, c.x) }));
const hookKiBeam = legendCard('kibeam');

// 능력 배율(k)이 적용되는 일반 필드
const MINI_FIELDS = new Set(['pinball', 'wire', 'prism', 'timestop', 'spiral']);
Object.assign(LEGEND_FIELDS, {
  pinball: { update: updatePinball, draw: drawPinball },
  wire: { update: updateWire, draw: drawWire },
  prism: { update: updatePrism, draw: drawPrism },
  timestop: { update: updateTimeStop, draw: drawTimeStop },
  spiral: { update: updateSpiral, draw: drawSpiral },
  finale: { update: updateFinale, draw: drawFinale },
  tiger: { update: updateTiger, draw: drawTiger },
  shark: { update: updateShark, draw: drawShark },
  circle8: { update: updateCircle8, draw: drawCircle8 },
  kibeam: { update: updateKiBeam, draw: drawKiBeam }
});

const MORE_CARDS = {
  pinball: newCard('🥊', '핀볼 펀치', '핀볼', '연쇄 폭발', '#ffab40', ['맞은 탱크가 튕겨 날아가며 부딪칠 때마다 펑', '★중첩: 부딪치는 횟수 증가'], 'pinball', { onExplode: hookPinball }),
  sticker: newCard('📌', '딱지 폭탄', '딱지', '연쇄 폭발', '#ff80ab', ['명중하면 딱지 부착, 3개가 모이면 대폭발', '★중첩: 대폭발 피해 증가'], 'sticker', { onExplode: hookSticker }),
  crescendo: newCard('🎺', '크레셴도', '크레셴도', '연쇄 폭발', '#ffd740', ['폭발이 이어질수록 점점 커짐: 팡, 퍼펑, 콰앙!', '★중첩: 커지는 폭 증가'], 'crescendo', { onExplode: hookCrescendo }),
  laserwire: newCard('✂️', '레이저 와이어', '와이어', '탄환 변형', '#18ffff', ['착탄점끼리 광선으로 이어 사이를 베기', '연발 카드와 찰떡 · ★중첩: 피해 증가'], 'laserwire', { onExplode: hookLaserWire }),
  prism: newCard('💠', '프리즘탄', '프리즘', '비행 폭격', '#7c4dff', ['적 상공에서 무지개 광선 7줄기 (발사당 1번)', '★중첩: 광선 피해 증가'], 'prism', { onUpdate: hookPrism }),
  timestop: newCard('⏱️', '시간 정지', '정지', '애니 필살기', '#b0bec5', ['시간을 멈추고 칼날을 깔아 한꺼번에!', '★중첩: 칼날 피해 증가'], 'timestop', { onExplode: hookTimeStop }),
  spiral: newCard('🌀', '나선 회전구', '회전구', '애니 필살기', '#80d8ff', ['푸른 회전구가 갈아버린 뒤 폭발', '★중첩: 회전·폭발 피해 증가'], 'spiral', { onExplode: hookSpiralOrb }),
  finale: newCard('🎆', '그랜드 피날레', '피날레', '전설 병기', '#ff4081', ['이번 발사의 모든 폭발 지점이 동시에 재폭발', '겹쳐 맞을수록 강함 · 적 체력 최대 62%'], 'finale', { onExplode: hookFinale }),
  tiger: newCard('🐅', '백호 강림', '백호', '전설 병기', '#e0f7fa', ['백호가 달려와 발톱 3연격 후 포효', '직격 시 체력 약 60%'], 'tiger', { onExplode: hookTiger }),
  shark: newCard('🦈', '심해의 아가리', '상어', '전설 병기', '#4fc3f7', ['땅이 바다로! 초대형 상어가 삼키고 뱉음', '직격 시 체력 약 60%'], 'shark', { onExplode: hookShark }),
  circle8: newCard('🔯', '8서클: 메테오', '8서클', '애니 필살기', '#e040fb', ['8겹 마법진 뒤 초거대 유성우 한 방', '범위가 넓음 · 직격 시 체력 62%'], 'circle8', { onExplode: hookCircle8 }),
  kibeam: newCard('☄️', '필살 기공포', '기공포', '애니 필살기', '#40c4ff', ['기를 모아 내 탱크에서 거대 광선 발사', '직선상 관통 · 체력 약 60%'], 'kibeam', { onExplode: hookKiBeam })
};
Object.assign(CARD_DEFS, MORE_CARDS);
CARD_POOL.push(...Object.keys(MORE_CARDS));

/* ---------------------------- 원격 카드 설정 (켜고 끄기) ---------------------------- */
// 관리자가 서버에서 끈 카드는 뽑기·도감에서 빠짐. 카드 코드는 그대로라 다시 켜면 돌아옴
const FULL_POOL = CARD_POOL.slice(); // 새 카드를 추가하는 코드는 이 줄보다 위에 있어야 함
const DEFAULT_DISABLED = ['sawblade']; // 서버에 한 번도 연결하지 못했을 때 쓰는 값
const MIN_PER_RARITY = 4;
let disabledCards = [];
function applyCardSettings(ids) {
  const off = new Set(Array.isArray(ids) ? ids : DEFAULT_DISABLED);
  for (const [grade, full] of Object.entries(FULL_RARITY)) {
    let list = full.filter(id => !off.has(id));
    if (list.length < MIN_PER_RARITY) list = full; // 한 등급이 너무 적어지면 그 등급은 끄기를 무시
    RARITY_LIST[grade].splice(0, Infinity, ...list);
  }
  CARD_POOL.splice(0, Infinity, ...FULL_POOL.filter(id => RARITY_LIST[rarityOf(id)].includes(id)));
  disabledCards = FULL_POOL.filter(id => !CARD_POOL.includes(id));
}
applyCardSettings();
