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
  const pool = [...new Set(e.cards)].filter(id => id !== 'thief' && (have[id] || 0) < MAX_STACK && (star || rarityOf(id) !== 'legend') && !(e.loans || []).includes(id));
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
function tentacle(x, base, h, t, ph, tipX, tipY) {
  const N = 14;
  ctx.lineCap = 'round';
  let prev = null;
  for (let i = 0; i <= N; i++) {
    const s = i / N;
    let px = x + Math.sin(t * 3 + ph + s * 4.2) * 46 * s + Math.sin(ph) * 30 * s * s;
    let py = base - h * s;
    if (tipX !== undefined) { px = lerp(px, tipX, s * s); py = lerp(py, tipY, s * s * s); }
    if (prev) {
      ctx.strokeStyle = i % 2 ? '#7b1fa2' : '#8e24aa'; ctx.lineWidth = 46 * (1 - s) + 9;
      ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(px, py); ctx.stroke();
      if (i % 2 === 0 && s > 0.1) { ctx.fillStyle = '#f3e5f5'; ctx.beginPath(); ctx.arc(px + 6, py, 4 + 5 * (1 - s), 0, TAU); ctx.fill(); }
    }
    prev = [px, py];
  }
}
function drawKraken(f) {
  ctx.save();
  if (f.t < KR_RISE) {
    ctx.strokeStyle = `rgba(206,147,216,${0.6 - f.t})`; ctx.lineWidth = 4;
    for (const off of KR_OFF) { const x = clamp(f.x + off, 14, WW - 14), y = groundAt(x); ctx.beginPath(); ctx.ellipse(x, y, 30 + f.t * 50, 8 + f.t * 8, 0, 0, TAU); ctx.stroke(); }
    ctx.restore(); return;
  }
  const fade = clamp((KR_END - f.t) / 0.5, 0, 1);
  ctx.globalAlpha = fade;
  KR_OFF.forEach((off, i) => {
    const q = clamp((f.t - KR_RISE - i * 0.1) / 0.35, 0, 1);
    if (q <= 0) return;
    const x = clamp(f.x + off, 14, WW - 14), y = groundAt(x) + 12, big = i === 2 ? 1.3 : 1;
    tentacle(x, y, 360 * q * big, f.t, i * 1.7);
  });
  const g = f.grab;
  if (g && g.alive && f.t >= KR_GRAB && f.t < KR_SLAM) tentacle(g.x - 30, groundAt(g.x) + 12, 330, f.t, 0.4, g.x, g.y - 10);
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
  const dark = Math.min(1, f.t / 1.0) * clamp((EC_END - f.t) / 0.9, 0, 1) * 0.6;
  ctx.save();
  ctx.fillStyle = `rgba(6,4,24,${dark})`; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000);
  const x0 = f.x, my = 130, ringA = Math.min(1, f.t / 0.8);
  const g = ctx.createRadialGradient(x0, my, 70, x0, my, 230);
  g.addColorStop(0, `rgba(255,224,130,${0.9 * ringA})`); g.addColorStop(1, 'rgba(255,160,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x0, my, 230, 0, TAU); ctx.fill();
  ctx.fillStyle = '#05040f'; ctx.beginPath(); ctx.arc(x0, my, 82 * Math.min(1, 0.4 + f.t), 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(255,236,179,${ringA})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(x0, my, 86, 0, TAU); ctx.stroke();
  for (let i = 0; i < EC_N; i++) {
    const x = ecX(f, i), gy = groundAt(x), T = EC_T0 + i * EC_STEP;
    if (f.t < T) {
      ctx.strokeStyle = `rgba(255,213,79,${0.25 + 0.3 * Math.sin(f.t * 18)})`; ctx.lineWidth = 3; ctx.setLineDash([14, 12]);
      ctx.beginPath(); ctx.moveTo(x, my + 90); ctx.lineTo(x, gy); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.ellipse(x, gy, 100, 16, 0, 0, TAU); ctx.stroke();
    } else {
      const q = clamp(1 - (f.t - T) / 0.7, 0, 1);
      if (q <= 0) continue;
      ctx.globalCompositeOperation = 'lighter';
      for (const [w, col] of [[210 * q + 20, 'rgba(255,193,7,0.4)'], [100 * q + 10, 'rgba(255,236,179,0.75)'], [34 * q + 4, '#ffffff']]) {
        ctx.fillStyle = col; ctx.fillRect(x - w / 2, my, w, gy - my + 20);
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
function drawTrex(f) {
  if (f.x0 === undefined) return;
  const t = f.t, x = trexX(f, t);
  if (x < -380 || x > WW + 380) return;
  const gy = groundAt(clamp(x, 0, WW)), run = t * 14, bt = f.bitten !== undefined ? t - f.bitten : -1;
  const jaw = bt >= 0 && bt < TR_BITE ? 0.05 : 0.38 + 0.15 * Math.sin(t * 9);
  ctx.save();
  ctx.translate(x, gy + 6); ctx.scale(f.dir * 1.7, 1.7);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 4, 90, 10, 0, 0, TAU); ctx.fill();
  const dark = '#33691e', mid = '#689f38', light = '#aed581';
  // 먼쪽 다리
  const leg = (ph, col) => {
    const sw = Math.sin(run + ph) * 26, lift = Math.max(0, Math.cos(run + ph)) * 16;
    ctx.fillStyle = col; ctx.strokeStyle = '#1b3a0c'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-14, -78); ctx.lineTo(8 + sw * 0.4, -78); ctx.lineTo(10 + sw, -22 - lift); ctx.lineTo(32 + sw, -8 - lift); ctx.lineTo(-6 + sw, -6 - lift); ctx.lineTo(-10 + sw, -30 - lift); ctx.closePath(); ctx.fill(); ctx.stroke();
  };
  leg(Math.PI, dark);
  // 꼬리
  ctx.fillStyle = mid; ctx.beginPath(); ctx.moveTo(-40, -120); ctx.quadraticCurveTo(-120, -110 + Math.sin(run) * 8, -190, -92); ctx.quadraticCurveTo(-110, -90, -30, -70); ctx.closePath(); ctx.fill();
  // 몸통
  ctx.fillStyle = mid; ctx.strokeStyle = '#1b3a0c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-50, -118); ctx.quadraticCurveTo(-10, -178, 62, -150); ctx.quadraticCurveTo(100, -140, 112, -170);
  ctx.lineTo(120, -150); ctx.quadraticCurveTo(60, -52, -10, -62); ctx.quadraticCurveTo(-48, -66, -50, -118); ctx.fill(); ctx.stroke();
  ctx.fillStyle = light; ctx.beginPath(); ctx.moveTo(-6, -64); ctx.quadraticCurveTo(50, -64, 100, -148); ctx.quadraticCurveTo(60, -80, -6, -64); ctx.fill();
  // 목·머리
  ctx.fillStyle = mid;
  ctx.beginPath(); ctx.moveTo(96, -168); ctx.quadraticCurveTo(130, -230, 176, -222);
  ctx.lineTo(250, -214); ctx.lineTo(246, -196 + jaw * 20); ctx.lineTo(160, -170); ctx.quadraticCurveTo(130, -150, 118, -146); ctx.closePath(); ctx.fill(); ctx.stroke();
  // 아래턱
  ctx.fillStyle = dark; ctx.save(); ctx.translate(160, -176); ctx.rotate(jaw);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(92, -4); ctx.lineTo(86, 18); ctx.lineTo(8, 20); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(22 + i * 14, 0); ctx.lineTo(28 + i * 14, -12); ctx.lineTo(34 + i * 14, 0); ctx.fill(); }
  ctx.restore();
  ctx.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(176 + i * 12, -192); ctx.lineTo(182 + i * 12, -176); ctx.lineTo(188 + i * 12, -192); ctx.fill(); }
  ctx.fillStyle = '#ffeb3b'; ctx.beginPath(); ctx.arc(188, -212, 7, 0, TAU); ctx.fill(); ctx.fillStyle = '#b71c1c'; ctx.beginPath(); ctx.arc(190, -212, 3.5, 0, TAU); ctx.fill();
  // 작은 앞발
  ctx.strokeStyle = dark; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(78, -126); ctx.lineTo(96, -108); ctx.lineTo(112, -116); ctx.stroke();
  // 등 돌기
  ctx.fillStyle = dark; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-30 + i * 17, -150 + Math.abs(i - 2) * 9); ctx.lineTo(-22 + i * 17, -168 + Math.abs(i - 2) * 9); ctx.lineTo(-14 + i * 17, -150 + Math.abs(i - 2) * 9); ctx.fill(); }
  leg(0, mid);
  ctx.restore();
}

/* ---------------------------- 🛸 UFO 납치 ---------------------------- */
const UF_IN = 0.9, UF_LIFT = 1.9, UF_CARRY = 3.0, UF_DROP_END = 4.6, UF_END = 5.3;
const hookUfo = legendCard('ufo', (c, o) => { const e = eFoe(o, c.x, c.y, 360); return { dir: enemyDir(c, o), grab: e }; });
function ufoPos(f) {
  const g = f.grab, tx = g ? (f.gx !== undefined ? f.gx : g.x) : f.x;
  if (f.t < UF_IN) { const k = 1 - (1 - f.t / UF_IN) ** 2; return { x: lerp(tx - f.dir * 700, tx, k), y: lerp(-120, 150, k) }; }
  if (f.t < UF_LIFT) return { x: tx, y: 150 };
  if (f.t < UF_CARRY) { const k = (f.t - UF_LIFT) / (UF_CARRY - UF_LIFT); return { x: tx + f.dir * f.carry * k * k * (3 - 2 * k), y: 150 }; }
  const k = clamp((f.t - UF_DROP_END) / (UF_END - UF_DROP_END), 0, 1);
  return { x: tx + f.dir * f.carry, y: 150 - 420 * k * k };
}
function updateUfo(f) {
  const g = f.grab;
  if (f.carry === undefined) { f.carry = 260 + hash01(f.x * 0.37) * 260; f.gx = g ? g.x : f.x; f.gy = g ? g.y : groundAt(f.x); }
  const p = ufoPos(f);
  if (once(f, 'hum')) Sfx.siren();
  if (g && g.alive) {
    if (f.t >= UF_IN && f.t < UF_CARRY) {
      const q = clamp((f.t - UF_IN) / (UF_LIFT - UF_IN), 0, 1);
      pinFoe(g, p.x, lerp(f.gy, p.y + 80, q));
      if (once(f, 'seize')) toast(g.x, g.y - 90, '🛸 납치당했다!', '#69f0ae');
    } else if (f.t >= UF_CARRY && !f.dropped) {
      f.dropped = true; g.air = true; g.vx = 0; g.vy = 0; Sfx.pop();
    }
    if (f.dropped && !f.landed && (!g.air || f.t > UF_CARRY + 1.6) && f.t > UF_CARRY + 0.3 && once(f, 'land')) {
      f.landed = true;
      legendHit(f.owner, g, 0.4, f.lv, '#69f0ae');
      crater(g.x, groundAt(g.x), 80); ringAt(g.x, groundAt(g.x), 230, '105,240,174', 0.6);
      burst(g.x, g.y - 10, 36, { colors: ['#b9f6ca', '#69f0ae', '#ffffff'], speed: 520, life: 0.9, size: 5, kind: 'spark' });
      G.screenFlash = 0.4; G.shake = Math.max(G.shake, 34); Sfx.nuke();
    }
  } else if (f.t >= UF_IN + 0.4 && once(f, 'zap')) { // 대상이 없으면 광선으로 지면만 쏨
    for (const e of within(f.owner, f.x, groundAt(f.x), 130)) legendHit(f.owner, e, 0.3, f.lv, '#69f0ae');
    crater(f.x, groundAt(f.x), 90); G.screenFlash = 0.4; G.shake = Math.max(G.shake, 24); Sfx.nuke();
  }
  return f.t < UF_END;
}
function drawUfo(f) {
  if (f.carry === undefined) return;
  const p = ufoPos(f), beam = f.t >= UF_IN && f.t < UF_CARRY + 0.2;
  ctx.save();
  if (beam) {
    const bottom = f.grab && f.grab.alive ? Math.max(p.y + 40, f.grab.y + 24) : groundAt(clamp(p.x, 0, WW));
    const g = ctx.createLinearGradient(0, p.y, 0, bottom);
    g.addColorStop(0, 'rgba(185,246,202,0.75)'); g.addColorStop(1, 'rgba(105,240,174,0.18)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(p.x - 34, p.y + 24); ctx.lineTo(p.x + 34, p.y + 24); ctx.lineTo(p.x + 110, bottom); ctx.lineTo(p.x - 110, bottom); ctx.closePath(); ctx.fill();
  }
  ctx.translate(p.x, p.y);
  ctx.fillStyle = '#90a4ae'; ctx.beginPath(); ctx.ellipse(0, 6, 110, 26, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#37474f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(128,222,234,0.85)'; ctx.beginPath(); ctx.ellipse(0, -10, 50, 38, 0, Math.PI, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#69f0ae'; ctx.beginPath(); ctx.ellipse(0, -18, 14, 18, 0, 0, TAU); ctx.fill();
  for (let i = -4; i <= 4; i++) { ctx.fillStyle = (Math.floor(f.t * 8) + i) % 2 ? '#ffee58' : '#ff7043'; ctx.beginPath(); ctx.arc(i * 22, 10 + Math.abs(i) * -1.5, 5, 0, TAU); ctx.fill(); }
  ctx.restore();
}

Object.assign(LEGEND_FIELDS, {
  kraken: { update: updateKraken, draw: drawKraken },
  ufo: { update: updateUfo, draw: drawUfo },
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
  ufo: newCard('🛸', 'UFO 납치', 'UFO', '전설 병기', '#69f0ae', ['UFO가 날아와 적을 광선으로 납치해 멀리 옮긴 뒤 떨어뜨림', '낙하 충격으로 적 체력 약 40%'], 'ufo', { onExplode: hookUfo }),
  eclipse: newCard('🌑', '일식', '일식', '전설 병기', '#ffb300', ['하늘이 어두워지고 착탄 지점에서 적 쪽으로 빛기둥 4개가 줄지어 내리꽂힘', '기둥마다 체력 약 20% · 착탄 지점이 어긋나면 빗나감'], 'eclipse', { onExplode: hookEclipse }),
  trex: newCard('🦖', '티라노', '티라노', '전설 병기', '#7cb342', ['티라노가 달려와 적을 물어 근처로 던짐', '적 체력 약 46% · 지나간 자리는 쿵쿵 흔들림'], 'trex', { onExplode: hookTrex })
};
Object.assign(CARD_DEFS, NEW_CARDS2);
CARD_POOL.push(...Object.keys(NEW_CARDS2));
