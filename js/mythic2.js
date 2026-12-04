'use strict';

/* ============================================================
   신화 카드 2종: 「종말의 시계」 · 「공백」
   ------------------------------------------------------------
   ⏳ 종말의 시계: 직격한 적 머리 위에 시계가 붙음. 턴이 시작될 때마다 1칸씩 줄어 0이 되면 그 탱크는 파괴.
      시계를 단 쪽이 시전자를 맞히면 시계가 멈춤. (한 번에 하나, 라운드가 끝나면 사라짐)
   ⬜ 공백: 먹은 뒤 첫 라운드부터 2라운드마다(1·3·5…번째) 사용 가능, 한 라운드에 한 번만.
      직격하면 화면이 하얗게 변하고, 적 카드 중 가장 높은 등급 1종이 가운데에 떠서 부서짐 → 이번 라운드 동안 사라짐(라운드 종료 시 복구).
   모든 판정은 턴 시작·f.t 기준이라 온라인에서도 같은 결과가 나옴
   ============================================================ */

const CLOCK_TURNS = 4; // 시계가 붙은 뒤 이 횟수만큼 턴이 시작되면 12시 (양쪽 턴을 합쳐서 셈, 1v1이면 각자 2번씩)

const directHitFoe = (c, owner) => {
  const hit = c.hit;
  return hit && hit.type === 'tank' && hit.tank && hit.tank.alive && isHostile(owner, hit.tank) ? hit.tank : null;
};

/* ---------------------------- ⏳ 종말의 시계 ---------------------------- */
const hookClock = (c, owner) => {
  const v = directHitFoe(c, owner);
  if (!v || !legendOnce(c, 'clock')) return;
  if (G.clocks.some(k => k.victim === v)) return;
  G.clocks.push({ owner, victim: v, left: CLOCK_TURNS, at: G.time });
  legendCutin(owner, 'clock');
  G.floaters.push({ x: v.x, y: v.y - 120, text: '⏳ 종말의 시계!', color: '#ff1744', t: 0, life: 1.8 });
};
// 시계를 단 쪽이 시전자를 맞히면 멈춤 (damageTank 에서 호출)
function clockCheckHit(p, attacker) {
  for (const k of G.clocks) {
    if (!k.dead && k.owner === p && k.victim === attacker) {
      k.dead = true;
      G.floaters.push({ x: k.victim.x, y: k.victim.y - 120, text: '⏱ 시계 정지!', color: '#69f0ae', t: 0, life: 1.4 });
      ringAt(k.victim.x, k.victim.y - 100, 120, '105,240,174', 0.4);
    }
  }
  G.clocks = G.clocks.filter(k => !k.dead);
}
// 턴이 시작될 때마다 호출
function tickClocks() {
  for (const k of G.clocks.slice()) {
    if (k.dead || !k.owner.alive || !k.victim.alive) { k.dead = true; continue; }
    k.left--;
    k.at = G.time;
    if (k.left > 0) { Sfx.hit(); G.floaters.push({ x: k.victim.x, y: k.victim.y - 120, text: `⏳ ${k.left}`, color: '#ff8a80', t: 0, life: 1.0 }); continue; }
    // 12시: 종이 울리며 파괴
    k.dead = true;
    const v = k.victim, cy = v.y - 14 * v.stats.tankScale;
    trackDamage(k.owner, v, Math.max(0, v.hp), true);
    v.phoenixCharges = 0; v.hp = 0;
    ringAt(v.x, cy, 320, '255,23,68', 0.7);
    burst(v.x, cy, 50, { colors: ['#ff1744', '#ffffff', '#ffd54f'], speed: 700, life: 1.0, size: 5, kind: 'spark' });
    G.floaters.push({ x: v.x, y: v.y - 140, text: '🕛 12시', color: '#ff1744', t: 0, life: 2.2 });
    G.screenFlash = Math.max(G.screenFlash, 0.9); G.shake = Math.max(G.shake, 40);
    Sfx.nuke();
    killTank(v);
  }
  G.clocks = G.clocks.filter(k => !k.dead);
}
function drawClocks() {
  for (const k of G.clocks) {
    const v = k.victim;
    if (!v.alive) continue;
    const s = v.stats.tankScale, x = v.x, y = v.y - 112 * s + Math.sin(G.time * 2.4) * 4, R = 30;
    const last = k.left <= 1, pulse = last ? 1 + 0.08 * Math.sin(G.time * 14) : 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(pulse, pulse);
    ctx.shadowColor = last ? '#ff1744' : '#ffca28'; ctx.shadowBlur = last ? 24 : 12;
    ctx.fillStyle = '#10081c'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0; ctx.lineWidth = 4; ctx.strokeStyle = last ? '#ff1744' : '#ffca28'; ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ctx.beginPath(); ctx.moveTo(Math.sin(a) * (R - 7), -Math.cos(a) * (R - 7)); ctx.lineTo(Math.sin(a) * (R - 3), -Math.cos(a) * (R - 3)); ctx.stroke(); }
    // 바늘: 남은 칸이 줄수록 12시에 가까워짐
    const a = (1 - k.left / CLOCK_TURNS) * TAU, e = clamp((G.time - k.at) / 0.4, 0, 1);
    const ang = a - (TAU / CLOCK_TURNS) * (1 - e) * 0.9;
    ctx.strokeStyle = last ? '#ff5252' : '#fff'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(ang) * (R - 9), -Math.cos(ang) * (R - 9)); ctx.stroke();
    ctx.font = `900 15px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = last ? '#ff8a80' : '#ffe082'; ctx.fillText(String(k.left), 0, 22);
    ctx.restore();
  }
}

/* ---------------------------- ⬜ 공백 ---------------------------- */
const VD_FADE = 0.7, VD_BREAK = 2.2, VD_FIN = 3.0, VD_END = 3.9;
const voidBase = p => (p.voidRound !== undefined ? p.voidRound : 1);
const voidReady = p => G.round >= voidBase(p) && (G.round - voidBase(p)) % 2 === 0 && p.voidUsedRound !== G.round;
const voidNext = p => { const b = voidBase(p); if (G.round < b) return b; return G.round + ((G.round - b) % 2 === 0 ? 2 : 1); };

const hookVoid = (c, owner) => {
  const v = directHitFoe(c, owner);
  if (!v) return;
  if (!voidReady(owner)) {
    if (legendOnce(c, 'void-wait')) G.floaters.push({ x: v.x, y: v.y - 90, text: owner.voidUsedRound === G.round ? '「공백」은 라운드당 1번' : `「공백」은 ${voidNext(owner)}라운드에 사용 가능`, color: '#ffffff', t: 0, life: 1.6 });
    return;
  }
  if (!v.cards.length || !legendOnce(c, 'void')) return;
  // 가장 높은 등급 1종 (같으면 결정적으로 하나)
  const top = Math.max(...v.cards.map(id => RARITY[rarityOf(id)].stars));
  const pool = [...new Set(v.cards.filter(id => RARITY[rarityOf(id)].stars === top))];
  const id = pool[Math.floor(hash01(G.round * 31 + G.turnCount * 7 + v.id * 3) * pool.length) % pool.length];
  owner.voidUsedRound = G.round;
  spawnLegend('void', c, owner, 1, { victim: v, cardId: id, n: v.cards.filter(x => x === id).length });
  legendCutin(owner, 'void');
};
function updateVoid(f) {
  if (f.t >= VD_BREAK && once(f, 'break')) {
    const v = f.victim, id = f.cardId, gone = v.cards.filter(x => x === id);
    v.cards = v.cards.filter(x => x !== id);
    v.voided = (v.voided || []).concat(gone);
    v.stats = buildStats(v);
    Sfx.nuke();
    G.floaters.push({ x: v.x, y: v.y - 90, text: `${CARD_DEFS[id].icon} ${CARD_DEFS[id].name} 소멸`, color: '#ffffff', t: 0, life: 2.4 });
  }
  return f.t < VD_END;
}
LEGEND_FIELDS.void = { update: updateVoid, draw() {} };

// 화면 전체(화면 좌표)를 쓰는 연출: draw() 에서 컷인 다음에 호출
function drawVoidFx() {
  const f = G.fields.find(q => q.type === 'void' && q.t >= 0);
  if (!f) return;
  const t = f.t;
  const a = clamp(t / VD_FADE, 0, 1) * clamp((VD_END - t) / 0.8, 0, 1);
  ctx.save();
  ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(-50, -50, W + 100, H + 100);
  const id = f.cardId, face = getCardFace(id, 0), cx = W / 2, cy = H / 2;
  const S = 1.55;
  if (t >= VD_FADE && t < VD_BREAK) {
    // 사라질 카드가 하얀 화면 한가운데에 떠오름 + 금이 점점 늘어남
    const inK = 1 - (1 - clamp((t - VD_FADE) / 0.6, 0, 1)) ** 3, shake = t > 1.6 ? (Math.random() - 0.5) * 7 * (t - 1.6) : 0;
    ctx.translate(cx + shake, cy + shake); ctx.scale(S * (0.6 + 0.4 * inK), S * (0.6 + 0.4 * inK)); ctx.globalAlpha = inK;
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 40;
    ctx.drawImage(face, -CARD_W / 2, -CARD_H / 2); ctx.shadowBlur = 0;
    const cracks = Math.floor(clamp((t - 1.3) / (VD_BREAK - 1.3), 0, 1) * 14);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    for (let i = 0; i < cracks; i++) {
      let x = (hash01(i * 3.1 + 1) - 0.5) * CARD_W * 0.5, y = (hash01(i * 5.3 + 2) - 0.5) * CARD_H * 0.5;
      ctx.beginPath(); ctx.moveTo(x, y);
      const ang = hash01(i * 7.7) * TAU;
      for (let k = 0; k < 4; k++) { x += Math.cos(ang + (hash01(i * 11 + k) - 0.5) * 1.2) * 38; y += Math.sin(ang + (hash01(i * 13 + k) - 0.5) * 1.2) * 38; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  } else if (t >= VD_BREAK) {
    // 산산조각
    const q = t - VD_BREAK, COLS = 6, ROWS = 8, pw = CARD_W / COLS, ph = CARD_H / ROWS;
    for (let r = 0; r < ROWS; r++) for (let cI = 0; cI < COLS; cI++) {
      const n = r * COLS + cI, px = (cI + 0.5 - COLS / 2) * pw, py = (r + 0.5 - ROWS / 2) * ph;
      const vx = px * 3.2 + (hash01(n * 1.7) - 0.5) * 260, vy = py * 2.4 - 160 - hash01(n * 2.9) * 240;
      const al = clamp(1 - q / 1.1, 0, 1);
      if (al <= 0) continue;
      ctx.save(); ctx.globalAlpha = al;
      ctx.translate(cx + (px + vx * q) * S, cy + (py + vy * q + 620 * q * q) * S); ctx.rotate((hash01(n * 4.1) - 0.5) * 9 * q);
      ctx.scale(S, S);
      ctx.drawImage(face, cI * pw, r * ph, pw, ph, -pw / 2, -ph / 2, pw, ph);
      ctx.restore();
    }
  }
  ctx.restore();
}

/* ---------------------------- 카드 정의 ---------------------------- */
const MYTHIC2 = {
  clock: newCard('⏳', '종말의 시계', '시계', '신화 병기', '#ffffff', ['상대를 직격하면 머리 위에 시계가 붙고, 12시가 되면 파괴', '시계를 단 상대가 나를 맞히면 시계가 멈춤'], 'clock', { onDetonate: hookClock }),
  void: newCard('⬜', '공백', '공백', '신화 병기', '#ffffff', ['적을 직격하면 적 카드 중 가장 높은 등급 1종이 이번 라운드 사라짐', '먹은 라운드부터 2라운드마다 · 한 라운드에 1번'], 'void', { onDetonate: hookVoid })
};
Object.assign(CARD_DEFS, MYTHIC2);
CARD_POOL.push('clock', 'void');
