'use strict';

/* ============================================================
   신화 카드 2종: 「종말의 시계」 · 「공백」
   ------------------------------------------------------------
   ⏳ 종말의 시계: 직격한 적 머리 위에 시계가 붙음. 턴이 시작될 때마다 1칸씩 줄어 0이 되면 그 탱크는 파괴.
      시계를 단 쪽이 시전자를 포탄으로 직격하면 시계가 멈춤. (한 번에 하나, 라운드가 끝나면 사라짐)
   ⬜ 공백: 먹은 뒤 첫 라운드부터 2라운드마다(1·3·5…번째) 사용 가능, 한 라운드에 한 번만.
      직격하면 화면이 하얗게 변하고, 적 카드 중 가장 높은 등급 1종이 가운데에 떠서 부서짐 → 이번 라운드 동안 사라짐(라운드 종료 시 복구).
   모든 판정은 턴 시작·f.t 기준이라 온라인에서도 같은 결과가 나옴
   ============================================================ */

const CLOCK_TURNS = 6; // 시계가 붙은 뒤 이 횟수만큼 턴이 시작되면 12시 (양쪽 턴을 합쳐서 셈, 1v1이면 각자 3번씩)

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
// 시계를 단 쪽이 시전자를 포탄으로 직격하면 멈춤 (포탄 충돌 시 호출)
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
    G.clockFinale = G.time + 1.6; // 큰 시계가 12시에서 잠깐 더 남음
    Sfx.nuke();
    killTank(v);
  }
  G.clocks = G.clocks.filter(k => !k.dead);
}
// 저주받은 탱크 위에는 작은 표식만 (시계는 맵 뒤 대형 시계가 맡음)
function drawClocks() {
  for (const k of G.clocks) {
    const v = k.victim;
    if (!v.alive) continue;
    const s = v.stats.tankScale, x = v.x, y = v.y - 100 * s + Math.sin(G.time * 3) * 3, last = k.left <= 1;
    ctx.save(); ctx.font = `900 16px ${FONT}`; ctx.textAlign = 'center';
    const txt = `⏳ ${k.left}`, w = ctx.measureText(txt).width + 18;
    ctx.fillStyle = 'rgba(20,0,6,0.8)'; rr(x - w / 2, y - 14, w, 24, 12); ctx.fill();
    ctx.strokeStyle = last ? '#ff1744' : '#ff8a80'; ctx.lineWidth = 2; rr(x - w / 2, y - 14, w, 24, 12); ctx.stroke();
    ctx.fillStyle = last ? '#ff5252' : '#ffcdd2'; ctx.fillText(txt, x, y + 4);
    ctx.restore();
  }
}

// 맵 뒤(지형 뒤)에 떠 있는 대형 시계: 화면 좌표로 그림. 남은 칸이 줄수록 붉고 크게 번쩍임
const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
function drawDoomClock() {
  const k = G.clocks.length ? G.clocks.reduce((a, b) => (a.left < b.left ? a : b)) : null;
  const finale = !k && G.clockFinale > G.time;
  if (!k && !finale) return;
  const left = k ? k.left : 0, danger = 1 - left / CLOCK_TURNS; // 0 → 1
  const sinceTick = k ? G.time - k.at : 0, t = G.time;
  const cx = W / 2, cy = H * 0.5, R = 285 + danger * 30 + (finale ? 40 * Math.max(0, 1 - (G.clockFinale - G.time)) : 0);
  const red = `255,${Math.round(60 - danger * 40)},${Math.round(70 - danger * 50)}`;
  ctx.save();
  // 붉은 하늘
  ctx.fillStyle = `rgba(40,0,10,${0.22 + danger * 0.3})`; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(cx, cy, R * 0.2, cx, cy, R * 1.9);
  g.addColorStop(0, `rgba(${red},${0.35 + danger * 0.25})`); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.translate(cx, cy);
  const alpha = 0.55 + danger * 0.3 + 0.06 * Math.sin(t * 2.5);
  ctx.globalAlpha = alpha;
  // 톱니(바깥)
  const rot = t * 0.05;
  ctx.fillStyle = '#1a0408'; ctx.strokeStyle = `rgb(${red})`; ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < 48; i++) { const a = rot + i * TAU / 48, r = R + (i % 2 ? 0 : 16); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // 판
  ctx.fillStyle = '#0b0206'; ctx.beginPath(); ctx.arc(0, 0, R - 10, 0, TAU); ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = `rgb(${red})`; ctx.beginPath(); ctx.arc(0, 0, R - 24, 0, TAU); ctx.stroke();
  ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R - 70, 0, TAU); ctx.stroke();
  // 눈금 + 로마 숫자
  ctx.fillStyle = '#ffd6d6'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 ${Math.round(R * 0.13)}px serif`;
  for (let i = 0; i < 60; i++) {
    const a = i * TAU / 60 - Math.PI / 2, big = i % 5 === 0;
    ctx.strokeStyle = big ? '#ffb4b4' : 'rgba(255,150,150,0.5)'; ctx.lineWidth = big ? 5 : 2;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * (R - 26), Math.sin(a) * (R - 26)); ctx.lineTo(Math.cos(a) * (R - (big ? 58 : 44)), Math.sin(a) * (R - (big ? 58 : 44))); ctx.stroke();
  }
  for (let i = 0; i < 12; i++) { const a = i * TAU / 12 - Math.PI / 2; ctx.fillText(ROMAN[i], Math.cos(a) * (R - 100), Math.sin(a) * (R - 100)); }
  // 시침(12시에 고정) · 분침(턴이 지날 때마다 한 칸씩 → 12시에 도달)
  const target = TAU * (1 - left / CLOCK_TURNS), prev = TAU * (1 - (left + 1) / CLOCK_TURNS);
  const e = k ? clamp(sinceTick / 0.8, 0, 1) : 1, ease = 1 - (1 - e) ** 3;
  const ang = (prev + (target - prev) * ease) - Math.PI / 2;
  ctx.shadowColor = `rgb(${red})`; ctx.shadowBlur = 24;
  ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 16; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang) * (R - 90), Math.sin(ang) * (R - 90)); ctx.stroke();
  ctx.lineWidth = 22; ctx.strokeStyle = '#ffd6d6';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -(R * 0.5)); ctx.stroke();
  // 초침: 똑딱 떨리는 가는 바늘
  const sec = t * TAU / 2 + Math.sin(t * 16) * 0.03 * (1 + danger * 3) - Math.PI / 2;
  ctx.lineWidth = 4; ctx.strokeStyle = '#ff1744'; ctx.beginPath(); ctx.moveTo(-Math.cos(sec) * 50, -Math.sin(sec) * 50); ctx.lineTo(Math.cos(sec) * (R - 50), Math.sin(sec) * (R - 50)); ctx.stroke();
  ctx.shadowBlur = 0; ctx.fillStyle = '#ff1744'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill();
  // 남은 칸
  ctx.globalAlpha = Math.min(1, alpha + 0.2); ctx.fillStyle = `rgb(${red})`; ctx.font = `900 ${Math.round(R * 0.2)}px ${FONT}`;
  ctx.fillText(finale ? '12' : String(left), 0, R * 0.42);
  // 칸이 줄어드는 순간 번쩍
  if (k && sinceTick < 0.35) { ctx.globalAlpha = 0.35 * (1 - sinceTick / 0.35); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); }
  ctx.restore();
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
  clock: newCard('⏳', '종말의 시계', '시계', '신화 병기', '#ffffff', [`직격하면 시계 부착 · 전체 ${CLOCK_TURNS}턴 뒤 상대 파괴`, '시계를 단 상대가 나를 포탄으로 직격해야 정지'], 'clock', { onDetonate: hookClock }),
  void: newCard('⬜', '공백', '공백', '신화 병기', '#ffffff', ['적을 직격하면 적 카드 중 가장 높은 등급 1종이 이번 라운드 사라짐', '먹은 라운드부터 2라운드마다 · 한 라운드에 1번'], 'void', { onDetonate: hookVoid })
};
Object.assign(CARD_DEFS, MYTHIC2);
CARD_POOL.push('clock', 'void');
