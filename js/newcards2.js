'use strict';

/* ============================================================
   신규 카드 8장
   영웅: 카드 도둑 · 현상금 · 도박 폭탄 / 희귀: 연막탄
   전설: 크라켄 · 쓰나미 · 일식 · 티라노
   (판정은 f.t 와 고정 계산만 사용, 그리기에는 RNG 를 쓰지 않음)
   ============================================================ */

/* ---------------------------- 빌린 카드 (라운드가 끝나면 반납) ---------------------------- */
const LOAN_MAX = 6;
function loanCard(owner, id) {
  owner.loans = owner.loans || [];
  if (owner.loans.length >= LOAN_MAX) return false;
  owner.cards.push(id); owner.loans.push(id);
  owner.stats = buildStats(owner);
  return true;
}
function returnLoans(p) {
  if (p.voided && p.voided.length) { p.cards.push(...p.voided); p.voided = []; p.stats = buildStats(p); } // 「공백」으로 사라진 카드 복구
  if (!p.loans || !p.loans.length) return;
  for (const id of p.loans) { const i = p.cards.lastIndexOf(id); if (i >= 0) p.cards.splice(i, 1); }
  p.loans = [];
  p.stats = buildStats(p);
}
// 직접 맞힌 적 (없으면 폭발 중심에 아주 가까운 적)
function directFoe(c, owner) {
  const h = c.hit;
  if (h && h.type === 'tank' && h.tank && h.tank !== owner && h.tank.alive && isHostile(owner, h.tank)) return h.tank;
  return within(owner, c.x, c.y, c.radius * 0.55).find(e => e !== owner) || null;
}

/* ---------------------------- 🃏 카드 도둑 ---------------------------- */
function hookThief(ctx_, owner) {
  if (!legendOnce(ctx_, 'thief')) return;
  const e = directFoe(ctx_, owner);
  if (!e) return;
  const lv = owner.stats.thief, star = owner.stats.awakened.includes('thief');
  const have = countCards(owner);
  const pool = [...new Set(e.cards)].filter(id => cardEligible(id, owner) && id !== 'thief' && (have[id] || 0) < MAX_STACK && (star || rarityOf(id) !== 'legend') && rarityOf(id) !== 'mythic' && !(e.loans || []).includes(id));
  const got = [];
  for (let i = 0; i < lv && pool.length; i++) {
    const id = pool.splice((rand(0, pool.length)) | 0, 1)[0];
    if (loanCard(owner, id)) got.push(id);
  }
  if (!got.length) { toast(e.x, e.y - 70, '🃏 훔칠 카드가 없네…', '#b0bec5'); return; }
  for (const id of got) {
    for (let k = 0; k < 6; k++) G.lightnings.push({ x0: e.x, y0: e.y - 30, x1: owner.x, y1: owner.y - 30, t: 0, life: 0.25 + k * 0.05 });
  }
  toast(e.x, e.y - 80, `🃏 ${got.map(id => CARD_DEFS[id].name).join('·')} 슬쩍!`, '#e040fb');
  burst(e.x, e.y - 30, 24, { colors: ['#e040fb', '#fff59d', '#ffffff'], speed: 380, life: 0.7, size: 4, kind: 'spark' });
  Sfx.pop();
}

/* ---------------------------- 🏴‍☠️ 현상금 ---------------------------- */
function hookBounty(ctx_, owner) {
  if (!legendOnce(ctx_, 'bounty')) return;
  const e = directFoe(ctx_, owner);
  if (!e) return;
  const lv = owner.stats.bounty;
  owner.bountyHits = owner.bountyHits || 0;
  if (owner.bountyHits >= lv) return;
  owner.bountyHits++;
  const pool = RARITY_LIST.rare.concat(RARITY_LIST.epic).filter(id => CARD_POOL.includes(id) && (countCards(owner)[id] || 0) < MAX_STACK && id !== 'bounty');
  const id = pool[(rand(0, pool.length)) | 0];
  const ok = id && loanCard(owner, id);
  owner.hp = Math.min(owner.roundMaxHp, owner.hp + Math.round(owner.roundMaxHp * 0.06));
  toast(e.x, e.y - 90, ok ? `🏴‍☠️ 현상금! ${CARD_DEFS[id].icon} ${CARD_DEFS[id].name}` : '🏴‍☠️ 현상금!', '#ffd54f');
  burst(e.x, e.y - 30, 30, { colors: ['#ffd54f', '#ffecb3', '#ff9800'], speed: 520, life: 1.0, size: 6, kind: 'spark' });
  Sfx.cardPick();
}

/* ---------------------------- 🧨 도박 폭탄 ---------------------------- */
function hookGambleFire(shell, owner) {
  if (shell.child || !legendOnce({ shell }, 'gambleBet')) return;
  const lv = owner.stats.gamble;
  const bet = Math.min(Math.round(owner.roundMaxHp * (0.15 + 0.05 * lv)), owner.hp - 1);
  if (bet <= 0) return;
  owner.hp -= bet; owner.gambleBet = bet;
  toast(owner.x, owner.y - 90, `🎲 체력 ${bet} 베팅!`, '#ff5252');
}
function hookGambleHit(ctx_, owner) {
  if (ctx_.shell.child || !owner.gambleBet) return;
  const e = directFoe(ctx_, owner);
  if (!e) return;
  if (!legendOnce(ctx_, 'gambleHit')) return;
  const lv = owner.stats.gamble, mult = 2.5 + 0.5 * lv;
  damageTank(e, ctx_.damage * (mult - 1), '#ffd740', owner);
  owner.hp = Math.min(owner.roundMaxHp, owner.hp + owner.gambleBet);
  owner.gambleBet = 0;
  bigText && bigText(`🎰 JACKPOT ×${mult}`, '#ffd740');
  burst(e.x, e.y - 20, 40, { colors: ['#ffd740', '#fff59d', '#ff5252'], speed: 560, life: 0.9, size: 5, kind: 'spark' });
  G.screenFlash = Math.max(G.screenFlash, 0.4); G.shake = Math.max(G.shake, 20);
  Sfx.synergy();
}
// 한 번 쏜 뒤에는 베팅이 정리됨 (빗나가면 그대로 잃음)
function hookGambleTurn(owner) { owner.gambleBet = 0; }

/* ---------------------------- 💨 연막탄 ---------------------------- */
function hookSmoke(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.smoke;
  G.smokes.push({ x: ctx_.x, y: ctx_.y - 30, r: 150 + lv * 32, t: 0, life: 7 + lv * 2, owner, lv });
  toast(ctx_.x, ctx_.y - 70, '💨 연막!', '#cfd8dc');
}
function updateSmokes(dt) {
  for (let i = G.smokes.length - 1; i >= 0; i--) {
    const m = G.smokes[i];
    m.t += dt;
    if (m.t >= m.life) { G.smokes.splice(i, 1); continue; }
    for (const s of G.shells) {
      if (s.smk || s.owner === m.owner || !isHostile(m.owner, s.owner) || Math.hypot(s.x - m.x, s.y - m.y) > m.r) continue;
      s.smk = true; s.damage *= 0.78 - 0.04 * m.lv; s.radius *= 0.92; s.vx *= 0.8;
      for (let k = 0; k < 6; k++) burst(s.x, s.y, 1, { colors: ['#eceff1', '#b0bec5'], speed: 90, life: 0.8, size: 7, kind: 'smoke', grav: -0.05 });
    }
  }
}
function drawSmokes() {
  for (const m of G.smokes) {
    const a = Math.min(1, m.t / 0.6, (m.life - m.t) / 1.2) * 0.62;
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const ang = hash01(i * 7.3 + m.x * 0.01) * TAU, d = Math.sqrt(hash01(i * 3.1 + 1)) * m.r * 0.78;
      const x = m.x + Math.cos(ang + m.t * 0.12) * d, y = m.y + Math.sin(ang + m.t * 0.12) * d * 0.7 - m.t * 2;
      const r = m.r * (0.28 + hash01(i * 5.7) * 0.18) * Math.min(1, 0.4 + m.t);
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, `rgba(236,239,241,${a})`); g.addColorStop(1, 'rgba(176,190,197,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}

/* ---------------------------- 전설 공통 도우미 ---------------------------- */
const pinFoe = (e, x, y) => { e.x = x; e.y = y; e.vx = 0; e.vy = 0; e.air = true; };
const eFoe = (owner, x, y, range) => { const e = enemyTank(owner, x, y); return e && e !== owner && Math.hypot(e.x - x, e.y - y) < range ? e : null; };

/* ---------------------------- 🐙 크라켄 ---------------------------- */
const KR_OFF = [-250, -125, 0, 125, 250], KR_RISE = 0.6, KR_GRAB = 1.1, KR_SLAM = 2.3, KR_END = 3.1;
const hookKraken = legendCard('kraken', () => ({}));
function updateKraken(f) {
  const foe = f.grab;
  if (f.t < KR_RISE) { G.shake = Math.max(G.shake, 4 + f.t * 10); if (once(f, 'rumble')) Sfx.drill(); return true; }
  if (once(f, 'pick')) f.grab = f.abyssFoe || eFoe(f.owner, f.x, f.y, 330);
  KR_OFF.forEach((off, i) => {
    if (f.t < KR_RISE + i * 0.1 || !once(f, 't' + i)) return;
    const x = clamp(f.x + off, 14, WW - 14), y = groundAt(x);
    for (const e of within(f.owner, x, y - 80, 80)) if (e !== f.grab && once(f, 'sm' + e.id)) legendHit(f.owner, e, 0.14, f.lv, '#ce93d8');
    crater(x, y, 38, true); G.shake = Math.max(G.shake, 14); Sfx.thud && Sfx.thud();
    burst(x, y - 8, 14, { colors: ['#ce93d8', '#7b1fa2', '#ffffff'], speed: 340, life: 0.7, size: 4, kind: 'spark' });
  });
  const g = f.grab;
  if (g && g.alive && f.t >= KR_GRAB && f.t < KR_SLAM) {
    const q = clamp((f.t - KR_GRAB) / 0.5, 0, 1);
    pinFoe(g, g.x, groundAt(g.x) - 30 - q * 270 + Math.sin(f.t * 22) * 5 * q);
    if (once(f, 'seize')) { toast(g.x, g.y - 90, '🐙 붙잡혔다!', '#ce93d8'); Sfx.siren(); }
  }
  if (f.t >= KR_SLAM && once(f, 'slam')) {
    const sx = g ? g.x : f.x, y = groundAt(sx);
    if (g && g.alive) { legendHit(f.owner, g, 0.34, f.lv, '#e040fb'); g.y = Math.min(g.y + 60, y - 20); g.vy = 1300; g.air = true; }
    for (const e of within(f.owner, sx, y, 170)) if (e !== g) { legendHit(f.owner, e, 0.16, f.lv, '#ce93d8'); launch(e, (e.x >= sx ? 1 : -1) * 380, -620); }
    crater(sx, y, 110 + f.lv * 8);
    ringAt(sx, y, 280, '186,104,200', 0.6);
    burst(sx, y - 10, 60, { colors: ['#ce93d8', '#4a148c', '#ffffff'], speed: 700, life: 1.0, size: 6, kind: 'spark' });
    G.screenFlash = 0.6; G.shake = Math.max(G.shake, 46); Sfx.nuke();
  }
  return f.t < KR_END;
}
// 촉수 뼈대: 흔들리며 끝이 말려 올라가는 곡선 (tip 지정 시 그 쪽으로 휘어 잡는다)
function tentacleSpine(x, base, h, t, ph, tipX, tipY, N) {
  const pts = [], step = h / N;
  let px = x, py = base, ang = -Math.PI / 2;
  pts.push([px, py]);
  for (let i = 1; i <= N; i++) {
    const s = i / N;
    ang = -Math.PI / 2 + Math.sin(t * 3 + ph + s * 4.2) * 0.42 * s + Math.sin(ph) * 0.25 * s + Math.max(0, s - 0.72) ** 2 * 15 * (Math.sin(ph * 3.1) > 0 ? 1 : -1);
    px += Math.cos(ang) * step; py += Math.sin(ang) * step;
    pts.push([px, py]);
  }
  if (tipX !== undefined) for (let i = 0; i <= N; i++) { const s = i / N; pts[i][0] = lerp(pts[i][0], tipX, s * s); pts[i][1] = lerp(pts[i][1], tipY, s * s * s); }
  return pts;
}
function tentacle(x, base, h, t, ph, tipX, tipY, wid = 1) {
  const N = 18, pts = tentacleSpine(x, base, h, t, ph, tipX, tipY, N);
  const L = [], R = [], nrm = [];
  for (let i = 0; i <= N; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
    const nx = -dy / d, ny = dx / d, w = (30 * (1 - i / N) ** 0.8 + 4) * wid;
    L.push([pts[i][0] + nx * w, pts[i][1] + ny * w]); R.push([pts[i][0] - nx * w, pts[i][1] - ny * w]); nrm.push([nx, ny, w]);
  }
  // 몸통
  const g = ctx.createLinearGradient(x - 40, 0, x + 40, 0);
  g.addColorStop(0, '#4a148c'); g.addColorStop(0.5, '#8e24aa'); g.addColorStop(1, '#5e1a7a');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
  for (let i = 1; i <= N; i++) ctx.lineTo(L[i][0], L[i][1]);
  for (let i = N; i >= 0; i--) ctx.lineTo(R[i][0], R[i][1]);
  ctx.closePath(); ctx.fill();
  // 윤곽·하이라이트
  ctx.lineJoin = 'round'; ctx.strokeStyle = '#2a0845'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(243,200,255,0.45)'; ctx.lineWidth = 3; ctx.beginPath();
  for (let i = 1; i < N; i++) ctx.lineTo(pts[i][0] + nrm[i][0] * nrm[i][2] * 0.45, pts[i][1] + nrm[i][1] * nrm[i][2] * 0.45);
  ctx.stroke();
  // 빨판 (안쪽 한 줄)
  for (let i = 2; i < N - 1; i++) {
    const [nx, ny, w] = nrm[i], r = Math.max(2.5, w * 0.34), cx = pts[i][0] - nx * w * 0.5, cy = pts[i][1] - ny * w * 0.5;
    ctx.fillStyle = '#f8bbd0'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ad1457'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.5, 0, TAU); ctx.fill();
  }
}
// 붙잡힌 적을 휘감은 촉수 고리
function krakenCoil(gx, gy, t, a) {
  ctx.save(); ctx.globalAlpha *= a; ctx.lineCap = 'round';
  for (let k = 0; k < 3; k++) {
    const cy = gy - 34 + k * 24 + Math.sin(t * 6 + k) * 3, rx = 40 - k * 3;
    for (const [col, lw] of [['#2a0845', 17], ['#8e24aa', 12], ['rgba(243,200,255,0.5)', 3]]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(gx, cy, rx, 11, 0.08 * (k - 1), 0.1 + k * 0.3, Math.PI - 0.1 + k * 0.3); ctx.stroke();
    }
  }
  ctx.restore();
}
function drawKraken(f) {
  ctx.save();
  // 심연의 어둠: 서서히 짙어졌다 걷힘
  const dark = Math.min(1, f.t / 0.7) * clamp((KR_END - f.t) / 0.6, 0, 1) * 0.28;
  ctx.fillStyle = `rgba(20,0,40,${dark})`; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000);
  if (f.t < KR_RISE) {
    ctx.strokeStyle = `rgba(206,147,216,${0.6 - f.t})`; ctx.lineWidth = 4;
    for (const off of KR_OFF) {
      const x = clamp(f.x + off, 14, WW - 14), y = groundAt(x);
      ctx.beginPath(); ctx.ellipse(x, y, 30 + f.t * 50, 8 + f.t * 8, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = `rgba(30,0,50,${0.5 * f.t / KR_RISE})`; ctx.beginPath(); ctx.ellipse(x, y, 26 + f.t * 30, 7 + f.t * 5, 0, 0, TAU); ctx.fill();
    }
    ctx.restore(); return;
  }
  const fade = clamp((KR_END - f.t) / 0.5, 0, 1);
  ctx.globalAlpha = fade;
  // 땅 갈라진 심연 구멍 + 거품
  KR_OFF.forEach((off, i) => {
    const x = clamp(f.x + off, 14, WW - 14), y = groundAt(x);
    ctx.fillStyle = '#12001f'; ctx.beginPath(); ctx.ellipse(x, y + 6, 58, 13, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(206,147,216,0.55)'; ctx.lineWidth = 3; ctx.stroke();
    for (let b = 0; b < 4; b++) {
      const u = ((f.t * 0.9 + hash01(i * 7 + b)) % 1);
      ctx.fillStyle = `rgba(225,190,235,${(1 - u) * 0.6})`; ctx.beginPath(); ctx.arc(x + (hash01(i * 3 + b) - 0.5) * 70, y - u * 70, 3 + hash01(b + i) * 4, 0, TAU); ctx.fill();
    }
  });
  KR_OFF.forEach((off, i) => {
    const q = clamp((f.t - KR_RISE - i * 0.1) / 0.35, 0, 1);
    if (q <= 0) return;
    const x = clamp(f.x + off, 14, WW - 14), y = groundAt(x) + 12, big = i === 2 ? 1.3 : 1;
    tentacle(x, y, 360 * q * big, f.t, i * 1.7, undefined, undefined, big > 1 ? 1.15 : 1);
  });
  const g = f.grab;
  if (g && g.alive && f.t >= KR_GRAB && f.t < KR_SLAM) {
    tentacle(g.x - 30, groundAt(g.x) + 12, 330, f.t, 0.4, g.x, g.y - 10, 1.1);
    krakenCoil(g.x, g.y, f.t, clamp((f.t - KR_GRAB) / 0.25, 0, 1));
  }
  // 내리꽂는 순간 보라 충격
  if (f.t >= KR_SLAM && f.t < KR_SLAM + 0.5) {
    const k = 1 - (f.t - KR_SLAM) / 0.5, sx = g ? g.x : f.x, y = groundAt(sx);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k;
    const gr = ctx.createRadialGradient(sx, y, 6, sx, y, 200);
    gr.addColorStop(0, 'rgba(240,200,255,0.9)'); gr.addColorStop(1, 'rgba(120,30,170,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(sx, y, 220, 70, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/* ---------------------------- 🌑 일식 ----------------------------
   착탄 지점에서 적 쪽으로 빛기둥 5개가 줄지어 내리꽂힘 (조준을 잘 해야 맞음) */
const EC_N = 4, EC_GAP = 150, EC_T0 = 1.5, EC_STEP = 0.32, EC_END = EC_T0 + EC_N * EC_STEP + 1.0;
const hookEclipse = legendCard('eclipse', (c, o) => ({ dir: enemyDir(c, o) }));
const ecX = (f, i) => clamp(f.x + f.dir * i * EC_GAP, 20, WW - 20);
function updateEclipse(f) {
  if (once(f, 'dusk')) Sfx.siren();
  for (let i = 0; i < EC_N; i++) {
    if (f.t < EC_T0 + i * EC_STEP || !once(f, 'p' + i)) continue;
    const x = ecX(f, i), y = groundAt(x);
    for (const e of within(f.owner, x, y - 20, 105 + f.lv * 8)) {
      if (e === f.owner && Math.abs(e.x - f.x) > SELF_REACH) continue;
      legendHit(f.owner, e, 0.2, f.lv, '#ffe082');
      launch(e, f.dir * 80, -380);
    }
    crater(x, y, 70 + f.lv * 6);
    ringAt(x, y, 200, '255,224,130', 0.5);
    burst(x, y - 20, 28, { colors: ['#fff8e1', '#ffd54f', '#ff9100'], speed: 560, life: 0.9, size: 5, kind: 'spark' });
    G.screenFlash = Math.max(G.screenFlash, 0.5); G.shake = Math.max(G.shake, 30); Sfx.nuke();
  }
  return f.t < EC_END;
}
function drawEclipse(f) {
  const dark = Math.min(1, f.t / 1.0) * clamp((EC_END - f.t) / 0.9, 0, 1) * 0.62;
  ctx.save();
  ctx.fillStyle = `rgba(6,4,24,${dark})`; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000);
  const x0 = f.x, my = 130, ringA = Math.min(1, f.t / 0.8), glowK = dark / 0.62;
  // 어두워진 하늘에 별이 뜸
  ctx.fillStyle = '#fff';
  for (let i = 0; i < fxN(44); i++) {
    ctx.globalAlpha = glowK * (0.25 + 0.5 * Math.abs(Math.sin(f.t * 3 + i * 1.9)));
    ctx.fillRect(hash01(i * 3) * WW, hash01(i * 3 + 1) * 380, 2.4, 2.4);
  }
  ctx.globalAlpha = 1;
  // 코로나: 퍼져 나가는 광선
  ctx.globalCompositeOperation = 'lighter';
  const rays = fxN(30);
  for (let i = 0; i < rays; i++) {
    const a = i * TAU / rays + f.t * 0.12, len = 150 + hash01(i) * 130 + Math.sin(f.t * 4 + i) * 22;
    const gr = ctx.createLinearGradient(x0, my, x0 + Math.cos(a) * len, my + Math.sin(a) * len);
    gr.addColorStop(0, `rgba(255,224,130,${0.55 * ringA})`); gr.addColorStop(1, 'rgba(255,160,0,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(x0 + Math.cos(a - 0.05) * 80, my + Math.sin(a - 0.05) * 80);
    ctx.lineTo(x0 + Math.cos(a) * len, my + Math.sin(a) * len); ctx.lineTo(x0 + Math.cos(a + 0.05) * 80, my + Math.sin(a + 0.05) * 80); ctx.fill();
  }
  const g = ctx.createRadialGradient(x0, my, 70, x0, my, 240);
  g.addColorStop(0, `rgba(255,224,130,${0.9 * ringA})`); g.addColorStop(1, 'rgba(255,160,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x0, my, 240, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // 달: 어두운 원반 + 가장자리 은은한 빛
  const mr = 82 * Math.min(1, 0.4 + f.t);
  const mg = ctx.createRadialGradient(x0 - 14, my - 12, 10, x0, my, mr);
  mg.addColorStop(0, '#0d0a1c'); mg.addColorStop(0.8, '#06050f'); mg.addColorStop(1, '#2a2050');
  ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(x0, my, mr, 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(255,236,179,${ringA})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x0, my, mr + 4, 0, TAU); ctx.stroke();
  // 다이아몬드 링: 일식이 완성되는 순간 번쩍
  if (f.t > 0.7 && f.t < 1.4) {
    const k = 1 - Math.abs(f.t - 1.0) / 0.4;
    if (k > 0) {
      ctx.globalCompositeOperation = 'lighter';
      const dx = x0 + 70, dy = my - 50;
      const dg = ctx.createRadialGradient(dx, dy, 0, dx, dy, 70 * k + 14);
      dg.addColorStop(0, `rgba(255,255,255,${k})`); dg.addColorStop(1, 'rgba(255,224,130,0)');
      ctx.fillStyle = dg; ctx.beginPath(); ctx.arc(dx, dy, 70 * k + 14, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  for (let i = 0; i < EC_N; i++) {
    const x = ecX(f, i), gy = groundAt(x), T = EC_T0 + i * EC_STEP;
    if (f.t < T) {
      // 예고: 해 모양 조준 문양
      const pulse = 0.5 + 0.5 * Math.sin(f.t * 18), k = clamp((f.t - 0.5) / (T - 0.5), 0, 1);
      ctx.strokeStyle = `rgba(255,213,79,${0.25 + 0.3 * pulse})`; ctx.lineWidth = 3; ctx.setLineDash([14, 12]); ctx.lineDashOffset = -f.t * 50;
      ctx.beginPath(); ctx.moveTo(x, my + 90); ctx.lineTo(x, gy); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.ellipse(x, gy, 100, 16, 0, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, gy, 100 * (1 - k * 0.55), 16 * (1 - k * 0.55), 0, 0, TAU); ctx.stroke();
      for (let r = 0; r < 8; r++) { const an = r * TAU / 8 + f.t * 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(an) * 112, gy + Math.sin(an) * 18); ctx.lineTo(x + Math.cos(an) * 134, gy + Math.sin(an) * 22); ctx.stroke(); }
    } else {
      const age = f.t - T, q = clamp(1 - age / 0.7, 0, 1);
      if (q <= 0) continue;
      ctx.globalCompositeOperation = 'lighter';
      for (const [w, col] of [[210 * q + 20, 'rgba(255,193,7,0.4)'], [100 * q + 10, 'rgba(255,236,179,0.75)'], [34 * q + 4, '#ffffff']]) {
        ctx.fillStyle = col; ctx.fillRect(x - w / 2, my, w, gy - my + 20);
      }
      // 빛줄기를 감아 오르는 나선
      ctx.lineWidth = 3; ctx.strokeStyle = `rgba(255,248,200,${0.8 * q})`;
      for (let sd = 0; sd < 2; sd++) {
        ctx.beginPath();
        for (let y = my + 90; y <= gy + 10; y += 14) ctx.lineTo(x + Math.sin(y * 0.035 - f.t * 22 + sd * Math.PI) * (46 * q + 6), y);
        ctx.stroke();
      }
      // 착탄 지점의 금빛 폭발과 상승하는 불씨
      const gg = ctx.createRadialGradient(x, gy, 6, x, gy, 170);
      gg.addColorStop(0, `rgba(255,248,210,${0.95 * q})`); gg.addColorStop(0.5, `rgba(255,170,30,${0.5 * q})`); gg.addColorStop(1, 'rgba(255,120,0,0)');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(x, gy, 170, 40, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(255,236,179,${q})`; ctx.lineWidth = 4 * q + 1;
      ctx.beginPath(); ctx.ellipse(x, gy, 40 + age * 380, 8 + age * 70, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = `rgba(255,236,160,${q})`;
      for (let m = 0; m < fxN(10); m++) {
        const u = (age * 1.3 + hash01(i * 13 + m)) % 1;
        ctx.beginPath(); ctx.arc(x + (hash01(i * 7 + m) - 0.5) * 150, gy - u * 260, 3.5 * (1 - u) + 1, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.restore();
}

/* ---------------------------- 🦖 티라노 ---------------------------- */
const TR_SPEED = 850, TR_BITE = 0.3;
const hookTrex = legendCard('trex', (c, o) => { const d = enemyDir(c, o); return { dir: d, tx: c.x }; });
// 물고 있는 동안은 멈춰 서서 흔듦
const trexX = (f, t) => f.x0 + f.dir * (f.bitten === undefined ? t : t < f.bitten + TR_BITE ? f.bitten : t - TR_BITE) * TR_SPEED;
function updateTrex(f) {
  if (f.x0 === undefined) { f.x0 = clamp(f.x - f.dir * 800, -300, WW + 300); f.step = 0; }
  const t = f.t, x = trexX(f, t), foe = f.grab || (f.grab = (f.pick = true, eFoe(f.owner, f.x, f.y, 480)));
  const stepN = Math.floor(t / 0.24);
  while (f.step < stepN) { f.step++; if (x > -100 && x < WW + 100) { G.shake = Math.max(G.shake, 10); Sfx.thud && Sfx.thud(); burst(clamp(x, 0, WW), groundAt(clamp(x, 0, WW)) - 4, 5, { colors: ['#a1887f', '#d7ccc8'], speed: 200, life: 0.6, size: 6, kind: 'smoke', grav: -0.1 }); } }
  if (once(f, 'roar')) Sfx.siren();
  if (foe && foe.alive && !f.bitten && f.dir * (foe.x - x) < 190) {
    f.bitten = t; f.biteX = x;
    legendHit(f.owner, foe, 0.2, f.lv, '#9ccc65');
    G.screenFlash = 0.5; G.shake = Math.max(G.shake, 40); Sfx.nuke();
    toast(foe.x, foe.y - 100, '🦖 콰직!!', '#9ccc65');
  }
  if (f.bitten !== undefined && foe && foe.alive) {
    const bt = t - f.bitten;
    if (bt < TR_BITE) { const mx = trexX(f, t) + f.dir * 190; pinFoe(foe, mx, groundAt(clamp(mx, 0, WW)) - 240 - Math.sin(bt * 30) * 6); }
    else if (once(f, 'throw')) {
      launch(foe, f.dir * 170, -430);
      legendHit(f.owner, foe, 0.26, f.lv, '#c6ff00');
      crater(clamp(trexX(f, t), 0, WW), groundAt(clamp(trexX(f, t), 0, WW)), 70);
    }
  }
  return f.dir * (x - (f.dir > 0 ? WW : 0)) < 420 && t < 7;
}
function trexBody(run, jaw) { // 티라노 몸통 (원점 = 발바닥 중앙, 오른쪽을 봄)
  const dark = '#2e5a14', mid = '#5f9a34', light = '#c5e1a5', line = '#173a0a', bone = '#f5f0dc';
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const leg = (ph, col) => {
    const sw = Math.sin(run + ph) * 26, lift = Math.max(0, Math.cos(run + ph)) * 16;
    ctx.fillStyle = col; ctx.strokeStyle = line; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-10 + sw * 0.3, -74); ctx.lineTo(16 + sw * 0.4, -74); ctx.lineTo(10 + sw, -28 - lift); ctx.lineTo(-8 + sw, -28 - lift); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-2 + sw * 0.25, -92, 31, 40, -0.25, 0, TAU); ctx.fill(); ctx.stroke(); // 굵은 허벅지
    ctx.beginPath(); ctx.moveTo(-12 + sw, -28 - lift); ctx.lineTo(14 + sw, -28 - lift); ctx.lineTo(38 + sw, -10 - lift); ctx.lineTo(36 + sw, -5 - lift); ctx.lineTo(-10 + sw, -5 - lift); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = bone; ctx.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) { const cx = 16 + sw + k * 9; ctx.beginPath(); ctx.moveTo(cx, -10 - lift + k); ctx.lineTo(cx + 11, -4 - lift + k); ctx.lineTo(cx, -4 - lift + k); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  };
  leg(Math.PI, dark);
  // 꼬리 (끝으로 갈수록 가늘게 + 가시)
  const tg = ctx.createLinearGradient(-190, -100, -40, -100); tg.addColorStop(0, dark); tg.addColorStop(1, mid);
  ctx.fillStyle = tg; ctx.strokeStyle = line; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-40, -126); ctx.quadraticCurveTo(-120, -116 + Math.sin(run) * 8, -200, -94 + Math.sin(run) * 6); ctx.quadraticCurveTo(-110, -92, -30, -66); ctx.closePath(); ctx.fill(); ctx.stroke();
  // 몸통: 등은 어둡게, 배는 밝게
  const bg = ctx.createLinearGradient(0, -180, 0, -60); bg.addColorStop(0, dark); bg.addColorStop(0.55, mid); bg.addColorStop(1, '#7cb342');
  ctx.fillStyle = bg; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-50, -118); ctx.quadraticCurveTo(-10, -178, 62, -150); ctx.quadraticCurveTo(100, -140, 112, -170);
  ctx.lineTo(120, -150); ctx.quadraticCurveTo(60, -52, -10, -62); ctx.quadraticCurveTo(-48, -66, -50, -118); ctx.fill(); ctx.stroke();
  // 등 줄무늬
  ctx.fillStyle = 'rgba(15,40,5,0.4)';
  for (let i = 0; i < 5; i++) { const x = -30 + i * 24; ctx.beginPath(); ctx.moveTo(x, -150 + Math.abs(i - 2) * 6); ctx.quadraticCurveTo(x + 12, -125, x + 4, -96 - i * 2); ctx.lineTo(x - 10, -100); ctx.quadraticCurveTo(x - 6, -125, x - 8, -148); ctx.fill(); }
  // 배 + 가로 비늘판
  ctx.fillStyle = light; ctx.beginPath(); ctx.moveTo(-6, -64); ctx.quadraticCurveTo(50, -64, 100, -148); ctx.quadraticCurveTo(60, -80, -6, -64); ctx.fill();
  ctx.strokeStyle = 'rgba(80,120,40,0.7)'; ctx.lineWidth = 1.6;
  for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(i * 15 - 6, -64 - i * 1.5); ctx.quadraticCurveTo(i * 15 + 18, -80 - i * 6, i * 15 + 22, -92 - i * 8); ctx.stroke(); }
  // 목·머리
  const hg = ctx.createLinearGradient(0, -230, 0, -150); hg.addColorStop(0, dark); hg.addColorStop(1, mid);
  ctx.fillStyle = hg; ctx.strokeStyle = line; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(96, -168); ctx.quadraticCurveTo(130, -234, 180, -226);
  ctx.lineTo(250, -216); ctx.quadraticCurveTo(258, -204, 246, -196 + jaw * 20); ctx.lineTo(160, -170); ctx.quadraticCurveTo(130, -150, 118, -146); ctx.closePath(); ctx.fill(); ctx.stroke();
  // 광대 하이라이트 + 콧구멍 + 흉터
  ctx.fillStyle = 'rgba(197,225,165,0.35)'; ctx.beginPath(); ctx.ellipse(196, -198, 26, 9, -0.1, 0, TAU); ctx.fill();
  ctx.fillStyle = '#10270a'; ctx.beginPath(); ctx.ellipse(240, -210, 4, 2.4, 0.3, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(30,60,10,0.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(214, -204); ctx.lineTo(228, -194); ctx.moveTo(218, -208); ctx.lineTo(230, -200); ctx.stroke();
  // 아래턱
  ctx.fillStyle = dark; ctx.strokeStyle = line; ctx.lineWidth = 3; ctx.save(); ctx.translate(160, -176); ctx.rotate(jaw);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(92, -4); ctx.quadraticCurveTo(96, 10, 86, 18); ctx.lineTo(8, 22); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#b71c1c'; ctx.beginPath(); ctx.moveTo(8, 2); ctx.lineTo(86, -2); ctx.lineTo(80, 8); ctx.lineTo(10, 12); ctx.closePath(); ctx.fill(); // 입 속
  ctx.fillStyle = bone; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(22 + i * 14, 1); ctx.lineTo(28 + i * 14, -12 - (i % 2) * 3); ctx.lineTo(34 + i * 14, 1); ctx.fill(); }
  ctx.restore();
  // 윗니 (크고 작은 이빨 번갈아)
  ctx.fillStyle = bone; for (let i = 0; i < 7; i++) { const h = 14 + (i % 2) * 6; ctx.beginPath(); ctx.moveTo(172 + i * 11, -192); ctx.lineTo(177 + i * 11, -192 + h); ctx.lineTo(183 + i * 11, -192); ctx.fill(); }
  // 눈: 화난 눈썹 + 세로 동공
  ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(172, -224); ctx.lineTo(206, -210); ctx.lineTo(200, -222); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.arc(188, -212, 7.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#b71c1c'; ctx.beginPath(); ctx.ellipse(190, -212, 2.2, 5.5, 0, 0, TAU); ctx.fill();
  // 작은 앞발 + 발톱
  ctx.strokeStyle = dark; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(78, -126); ctx.lineTo(96, -108); ctx.lineTo(112, -116); ctx.stroke();
  ctx.strokeStyle = bone; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(112, -116); ctx.lineTo(120, -108); ctx.moveTo(110, -118); ctx.lineTo(120, -116); ctx.stroke();
  // 등 돌기
  ctx.fillStyle = dark; ctx.strokeStyle = line; ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) { const o = Math.abs(i - 2) * 9; ctx.beginPath(); ctx.moveTo(-30 + i * 17, -150 + o); ctx.lineTo(-22 + i * 17, -170 + o); ctx.lineTo(-14 + i * 17, -150 + o); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  leg(0, mid);
}
function drawTrex(f) {
  if (f.x0 === undefined) return;
  const t = f.t, x = trexX(f, t);
  if (x < -380 || x > WW + 380) return;
  const gy = groundAt(clamp(x, 0, WW)), run = t * 14, bt = f.bitten !== undefined ? t - f.bitten : -1;
  const running = f.bitten === undefined || bt >= TR_BITE;
  const jaw = bt >= 0 && bt < TR_BITE ? 0.05 : 0.38 + 0.15 * Math.sin(t * 9);
  ctx.save();
  // 뒤로 흩날리는 먼지구름 + 속도선
  if (running) {
    for (let k = 0; k < fxN(9); k++) {
      const u = ((t * 2.2 + hash01(k)) % 1), px = x - f.dir * (60 + u * 300), py = groundAt(clamp(px, 0, WW)) - 10 - u * 70 - hash01(k + 5) * 20, r = 16 + u * 44;
      ctx.fillStyle = `rgba(190,170,140,${(1 - u) * 0.5})`; ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 3;
    for (let k = 0; k < 5; k++) { const ly = gy - 60 - k * 55, off = ((t * 5 + hash01(k * 3)) % 1) * 160; ctx.beginPath(); ctx.moveTo(x - f.dir * (230 + off), ly); ctx.lineTo(x - f.dir * (330 + off), ly); ctx.stroke(); }
  }
  ctx.translate(x, gy + 6); ctx.scale(f.dir * 1.7, 1.7);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 4, 90, 10, 0, 0, TAU); ctx.fill();
  trexBody(run, jaw);
  ctx.restore();
  // 물어뜯는 순간의 충격파
  if (bt >= 0 && bt < 0.4) {
    const k = 1 - bt / 0.4, mx = x + f.dir * 340, my = gy - 330;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(200,255,120,${k})`; ctx.lineWidth = 6 * k + 1; ctx.beginPath(); ctx.arc(mx, my, 20 + bt * 330, 0, TAU); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${k})`; ctx.lineWidth = 3;
    for (let r = 0; r < 10; r++) { const an = r * TAU / 10 + 0.3, d0 = 30 + bt * 220; ctx.beginPath(); ctx.moveTo(mx + Math.cos(an) * d0, my + Math.sin(an) * d0); ctx.lineTo(mx + Math.cos(an) * (d0 + 40 * k), my + Math.sin(an) * (d0 + 40 * k)); ctx.stroke(); }
    ctx.restore();
  }
}

/* ---------------------------- 🔱 포세이돈의 삼지창 ----------------------------
   좁은 범위를 정확히 내리꽂음 · 맞은 탱크는 다음 턴 이동 불가 */
const TD_WARN = 1.2, TD_GEY = 1.55, TD_END = 3.0, TD_OFF = [-190, 190], TD_SC = 1.75; // 삼지창 크기 배율
const hookTrident = legendCard('trident', () => ({}));
function tridentHit(f, e) {
  if (e === f.owner) return;
  e.empDebuff = 2; // 다음 턴 이동 불가 (움직임만 제한, 조준·발사는 가능)
  toast(e.x, e.y - 80, '🔱 발이 묶였다!', '#4dd0e1');
}
function updateTrident(f) {
  if (once(f, 'sea')) Sfx.siren();
  if (f.t >= TD_WARN && once(f, 'strike')) {
    const y = groundAt(f.x);
    for (const e of within(f.owner, f.x, y - 20, 105 + f.lv * 8)) { legendHit(f.owner, e, 0.36, f.lv, '#4dd0e1'); launch(e, 0, -420); tridentHit(f, e); }
    crater(f.x, y, 90 + f.lv * 8); ringAt(f.x, y, 250, '77,208,225', 0.6);
    burst(f.x, y - 20, 36, { colors: ['#e0f7fa', '#4dd0e1', '#ffd54f'], speed: 560, life: 0.9, size: 5, kind: 'spark' });
    G.screenFlash = 0.5; G.shake = Math.max(G.shake, 32); Sfx.nuke();
  }
  if (f.t >= TD_GEY && once(f, 'geyser')) {
    for (const off of TD_OFF) {
      const x = clamp(f.x + off, 20, WW - 20), y = groundAt(x);
      for (const e of within(f.owner, x, y - 20, 75)) { legendHit(f.owner, e, 0.15, f.lv, '#4dd0e1'); launch(e, 0, -640); tridentHit(f, e); }
      crater(x, y, 48, true); ringAt(x, y, 150, '77,208,225', 0.5);
    }
    Sfx.explosion && Sfx.explosion(60); G.shake = Math.max(G.shake, 18);
  }
  return f.t < TD_END;
}
// 포세이돈의 삼지창: 금빛 자루·곡선 가지·미늘 (로컬 좌표: 자루 위 -200, 날끝 아래 ~118)
function tridentShape(glow) {
  const gold = ctx.createLinearGradient(-44, 0, 44, 0);
  gold.addColorStop(0, '#b8860b'); gold.addColorStop(0.35, '#fff3b0'); gold.addColorStop(0.6, '#ffd54f'); gold.addColorStop(1, '#a66f00');
  if (glow > 0) {
    const g = ctx.createRadialGradient(0, 50, 8, 0, 50, 150);
    g.addColorStop(0, `rgba(128,222,234,${0.6 * glow})`); g.addColorStop(1, 'rgba(128,222,234,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 50, 150, 0, TAU); ctx.fill();
  }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // 자루 + 감은 띠
  ctx.strokeStyle = '#6d4c00'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(0, -204); ctx.lineTo(0, 30); ctx.stroke();
  ctx.strokeStyle = gold; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(0, -204); ctx.lineTo(0, 30); ctx.stroke();
  ctx.strokeStyle = '#26c6da'; ctx.lineWidth = 12;
  for (let y = -150; y < 0; y += 26) { ctx.beginPath(); ctx.moveTo(-5.5, y); ctx.lineTo(5.5, y + 8); ctx.stroke(); }
  ctx.fillStyle = gold; ctx.beginPath(); ctx.arc(0, -208, 9, 0, TAU); ctx.fill();
  // 삼지 가지
  for (const sx of [-1, 1]) {
    ctx.strokeStyle = '#6d4c00'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(sx * 4, 26); ctx.quadraticCurveTo(sx * 42, 30, sx * 38, 72); ctx.stroke();
    ctx.strokeStyle = gold; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(sx * 4, 26); ctx.quadraticCurveTo(sx * 42, 30, sx * 38, 72); ctx.stroke();
    ctx.fillStyle = gold; ctx.strokeStyle = '#6d4c00'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx * 31, 70); ctx.lineTo(sx * 38, 108); ctx.lineTo(sx * 45, 70); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx * 40, 80); ctx.lineTo(sx * 56, 70); ctx.lineTo(sx * 43, 92); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.strokeStyle = '#6d4c00'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(0, 30); ctx.lineTo(0, 78); ctx.stroke();
  ctx.strokeStyle = gold; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(0, 30); ctx.lineTo(0, 78); ctx.stroke();
  ctx.fillStyle = gold; ctx.strokeStyle = '#6d4c00'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-9, 74); ctx.lineTo(0, 128); ctx.lineTo(9, 74); ctx.closePath(); ctx.fill(); ctx.stroke();
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 5, 90); ctx.lineTo(sx * 20, 78); ctx.lineTo(sx * 7, 108); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  // 가지를 잇는 초승달 장식 + 보석
  ctx.fillStyle = gold; ctx.beginPath(); ctx.moveTo(-34, 22); ctx.quadraticCurveTo(0, 58, 34, 22); ctx.lineTo(34, 14); ctx.quadraticCurveTo(0, 44, -34, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#80deea'; ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(7, 30); ctx.lineTo(0, 40); ctx.lineTo(-7, 30); ctx.closePath(); ctx.fill();
}
function tridentGeyser(x, y0, h, sc, t, seed, q) {
  const w = 52 * sc;
  // 몸통
  const g = ctx.createLinearGradient(0, y0 - h, 0, y0);
  g.addColorStop(0, 'rgba(224,247,250,0.92)'); g.addColorStop(0.5, 'rgba(77,208,225,0.78)'); g.addColorStop(1, 'rgba(0,150,175,0.85)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w, y0);
  for (let k = 1; k <= 8; k++) { const u = k / 8; ctx.lineTo(x - (w - 26 * sc * u) + Math.sin(t * 24 + u * 7 + seed) * 5, y0 - h * u); }
  for (let k = 8; k >= 1; k--) { const u = k / 8; ctx.lineTo(x + (w - 26 * sc * u) + Math.sin(t * 21 + u * 6 + seed) * 5, y0 - h * u); }
  ctx.lineTo(x + w, y0); ctx.closePath(); ctx.fill();
  // 안쪽 밝은 심 + 흐르는 줄
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
  for (let k = -1; k <= 1; k++) { ctx.beginPath(); for (let j = 0; j <= 8; j++) { const u = j / 8; ctx.lineTo(x + k * 15 * sc * (1 - u * 0.5) + Math.sin(t * 18 + u * 9 + k) * 4, y0 - h * u * 0.96); } ctx.stroke(); }
  // 거품 머리
  const top = y0 - h;
  for (let k = 0; k < 9; k++) {
    const a = hash01(seed * 5 + k) * TAU, r = 16 + hash01(seed + k * 3) * 22;
    ctx.fillStyle = k % 2 ? 'rgba(255,255,255,0.95)' : 'rgba(224,247,250,0.95)';
    ctx.beginPath(); ctx.arc(x + Math.cos(a) * 34 * sc, top + Math.sin(a) * 14 * sc, r * sc, 0, TAU); ctx.fill();
  }
  // 물방울
  for (let k = 0; k < fxN(10); k++) {
    const vx = (hash01(seed * 9 + k) - 0.5) * 360, vy = -(260 + hash01(seed * 4 + k) * 260), tt = q * 0.9 + hash01(k) * 0.2;
    const bx = x + vx * tt, by = top + 30 + vy * tt + 900 * tt * tt;
    ctx.fillStyle = 'rgba(224,247,250,0.85)'; ctx.beginPath(); ctx.arc(bx, by, 3 + hash01(k + seed) * 3, 0, TAU); ctx.fill();
  }
  // 밑동 물결
  ctx.strokeStyle = 'rgba(224,247,250,0.8)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(x, y0, w + 40 * q, 12 + 6 * q, 0, 0, TAU); ctx.stroke();
}
function drawTrident(f) {
  ctx.save();
  const gy = groundAt(f.x);
  if (f.t < TD_WARN) {
    const k = f.t / TD_WARN;
    // 바다빛 마법진
    ctx.strokeStyle = `rgba(77,208,225,${0.45 + 0.35 * Math.sin(f.t * 16)})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(f.x, gy, 105, 16, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(f.x, gy, 68, 10, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([10, 8]); ctx.lineDashOffset = -f.t * 60; ctx.beginPath(); ctx.ellipse(f.x, gy, 88, 13, 0, 0, TAU); ctx.stroke();
    ctx.setLineDash([12, 10]); ctx.beginPath(); ctx.moveTo(f.x, 0); ctx.lineTo(f.x, gy); ctx.stroke(); ctx.setLineDash([]);
    // 삼지창이 하늘에서 떨어짐
    const y = lerp(-520, gy - 20, k * k * k);
    ctx.save(); ctx.translate(f.x, y); ctx.scale(TD_SC, TD_SC); tridentShape(1); ctx.restore();
    // 낙하 궤적의 물보라
    ctx.globalCompositeOperation = 'lighter';
    for (let j = 1; j <= 6; j++) { ctx.fillStyle = `rgba(128,222,234,${0.22 * (1 - j / 7)})`; ctx.beginPath(); ctx.ellipse(f.x, y - j * 50, 18 + j * 2, 30, 0, 0, TAU); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
    // 물기둥 예고
    for (const off of TD_OFF) { const x = clamp(f.x + off, 20, WW - 20), y2 = groundAt(x); ctx.strokeStyle = `rgba(77,208,225,${0.3 * k})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y2, 75 * k, 12 * k, 0, 0, TAU); ctx.stroke(); }
    ctx.restore(); return;
  }
  const fade = clamp((TD_END - f.t) / 0.6, 0, 1);
  ctx.globalAlpha = fade;
  // 꽂힌 삼지창 (전율하는 푸른 빛)
  ctx.save(); ctx.translate(f.x, gy - 20); ctx.scale(TD_SC, TD_SC); tridentShape(0.6 + 0.4 * Math.sin(f.t * 9)); ctx.restore();
  // 물기둥
  const pillars = [[f.x, 1, TD_WARN, 0], ...TD_OFF.map((o, i) => [clamp(f.x + o, 20, WW - 20), 0.85, TD_GEY, i + 1])];
  for (const [x, sc, T, sd] of pillars) {
    const q = clamp((f.t - T) / 0.35, 0, 1);
    if (q <= 0) continue;
    tridentGeyser(x, groundAt(x) + 10, 480 * sc * Math.sin(q * Math.PI / 2), sc, f.t, sd, f.t - T);
  }
  ctx.restore();
}

Object.assign(LEGEND_FIELDS, {
  kraken: { update: updateKraken, draw: drawKraken },
  trident: { update: updateTrident, draw: drawTrident },
  eclipse: { update: updateEclipse, draw: drawEclipse },
  trex: { update: updateTrex, draw: drawTrex }
});

/* ---------------------------- 카드 정의 ---------------------------- */
const NEW_CARDS2 = {
  thief: newCard('🃏', '카드 도둑', '도둑', '지원 포격', '#e040fb', ['직접 맞힌 적의 카드를 이번 라운드 동안 빌려 옴', '★중첩: 훔치는 카드 +1장 · ★3성: 전설도 훔침'], 'thief', { onExplode: hookThief }),
  bounty: newCard('🏴‍☠️', '현상금', '현상금', '지원 포격', '#ffd54f', ['적을 맞히면 보너스 카드를 빌려 오고 체력 약간 회복', '★중첩: 라운드당 보너스 횟수 +1'], 'bounty', { onExplode: hookBounty }),
  gamble: newCard('🧨', '도박 폭탄', '도박', '탄환 변형', '#ff5252', ['체력 20%를 걸고 발사 · 맞히면 피해 3배에 체력 반환', '빗나가면 건 체력은 사라짐 · ★중첩: 배율↑ 베팅↑'], 'gamble', { onFire: hookGambleFire, onExplode: hookGambleHit, onTurnStart: hookGambleTurn }),
  smoke: newCard('💨', '연막탄', '연막', '지원 포격', '#b0bec5', ['착탄 지점에 연막을 깔아 지나가는 적 포탄의 피해 감소', '★중첩: 범위·지속·감소량 증가'], 'smoke', { onExplode: hookSmoke }),
  kraken: newCard('🐙', '크라켄', '크라켄', '전설 병기', '#ab47bc', ['땅에서 촉수 5개가 솟구쳐 적을 붙잡아 내리꽂음', '직격 시 적 체력 약 45~50%'], 'kraken', { onExplode: hookKraken }),
  trident: newCard('🔱', '포세이돈의 삼지창', '삼지창', '전설 병기', '#26c6da', ['착탄 지점에 삼지창이 내리꽂히고 양옆에서 물기둥이 솟음 (큰 삼지창)', '맞은 적은 체력 약 36% 피해 + 다음 턴 이동 불가'], 'trident', { onExplode: hookTrident }),
  eclipse: newCard('🌑', '일식', '일식', '전설 병기', '#ffb300', ['하늘이 어두워지고 착탄 지점에서 적 쪽으로 빛기둥 4개가 줄지어 내리꽂힘', '기둥마다 체력 약 20% · 착탄 지점이 어긋나면 빗나감'], 'eclipse', { onExplode: hookEclipse }),
  trex: newCard('🦖', '티라노', '티라노', '전설 병기', '#7cb342', ['티라노가 달려와 적을 물어 근처로 던짐', '적 체력 약 46% · 지나간 자리는 쿵쿵 흔들림'], 'trex', { onExplode: hookTrex })
};
Object.assign(CARD_DEFS, NEW_CARDS2);
CARD_POOL.push(...Object.keys(NEW_CARDS2));
