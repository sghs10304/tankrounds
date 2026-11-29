'use strict';

/* ============================================================
   손맛: 콤보 배지 · 퍼펙트 타이밍 · 밀폐형 아레나
   ============================================================ */

/* ---------------------------- 콤보 배지 ---------------------------- */
// rank 가 높은 배지가 떠 있는 동안에는 낮은 배지가 덮지 않음
const BADGES = {
  double: { rank: 1, text: '더블 히트!', color: '#69f0ae' },
  triple: { rank: 2, text: '트리플 히트!!', color: '#40c4ff' },
  pang: { rank: 3, text: '팡팡 콤보!!!', color: '#ffd740' },
  bank: { rank: 4, text: '뱅크 샷!', color: '#ff9100' },
  multi: { rank: 5, text: '일석이조!', color: '#e040fb' },
  long: { rank: 6, words: ['롱', '샷', '테이커'], color: '#ff1744' }
};
const WORD_GAP = 0.34;

function resetCombo(p) { G.combo = { id: p.id, hits: 0, victims: {} }; }

function showBadge(id) {
  trackBadge(id);
  const def = BADGES[id], cur = G.badge;
  if (cur && cur.t < cur.dur - 0.35 && BADGES[cur.id].rank > def.rank) return;
  G.badge = { id, t: 0, dur: def.words ? def.words.length * WORD_GAP + 1.1 : 1.1, said: 0 };
  if (!def.words) Sfx.crate();
}

// 폭발이나 전설 공격이 적에게 피해를 줄 때마다 호출
function comboHit(attacker, victim) {
  const c = G.combo;
  if (!c || !attacker || c.id !== attacker.id || !isHostile(attacker, victim)) return;
  c.hits++; c.victims[victim.id] = true;
  trackCombo(attacker, c.hits);
  if (Object.keys(c.victims).length >= 2 && !c.multi) { c.multi = true; showBadge('multi'); }
  const tier = { 2: 'double', 3: 'triple', 5: 'pang' }[c.hits];
  if (tier) showBadge(tier);
}

// 포탄이 직접 탱크를 맞혔을 때
function comboDirect(s, victim) {
  const owner = s.owner;
  if (s.child || !isHostile(owner, victim)) return;
  trackDirect(owner, victim);
  if (Math.abs(victim.x - owner.x) >= Math.max(1180, WW * 0.75)) showBadge('long');
  else if (s.banked) showBadge('bank');
}

function updateBadge(dt) {
  const b = G.badge;
  if (!b) return;
  b.t += dt;
  const words = BADGES[b.id].words;
  if (words) {
    const n = Math.min(words.length, Math.floor(b.t / WORD_GAP) + 1);
    if (n > b.said) {
      b.said = n;
      Sfx.thud(); Sfx.hit(); if (n === words.length) Sfx.ko();
      G.shake = Math.max(G.shake, 12 + n * 7);
    }
  }
  if (b.t >= b.dur) G.badge = null;
}

// 기울어진 글씨가 크게 찍히듯 등장
function stamp(text, x, y, size, color, age, tilt) {
  const k = clamp(age / 0.13, 0, 1), sc = 1 + 1.7 * (1 - k) ** 2;
  ctx.save();
  ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(sc, sc);
  ctx.globalAlpha *= clamp(age / 0.07, 0, 1);
  ctx.font = `italic 900 ${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.2; ctx.strokeStyle = '#12031c'; ctx.strokeText(text, 0, 0);
  ctx.fillStyle = '#ffffff'; ctx.fillText(text, 5, 5);
  ctx.fillStyle = color; ctx.fillText(text, 0, 0);
  ctx.restore();
}

function drawBadge() {
  const b = G.badge;
  if (!b || G.state === 'cards' || G.state === 'cardPicked' || G.state === 'title' || G.state === 'vote' || G.state === 'matchOver') return;
  const def = BADGES[b.id];
  ctx.save();
  ctx.globalAlpha = clamp((b.dur - b.t) / 0.25, 0, 1);
  if (def.words) {
    ctx.fillStyle = 'rgba(6,2,14,0.55)'; ctx.fillRect(0, 300, W, 210);
    const spots = [{ x: W / 2 - 390, size: 150 }, { x: W / 2 - 150, size: 150 }, { x: W / 2 + 230, size: 160 }];
    def.words.forEach((word, i) => {
      const age = b.t - i * WORD_GAP;
      if (age >= 0) stamp(word, spots[i].x, 455 + (i % 2 ? -16 : 10), spots[i].size, i === 2 ? def.color : '#ffd600', age, i % 2 ? 0.07 : -0.08);
    });
  } else {
    stamp(def.text, W / 2, 245, 78, def.color, b.t, -0.07);
  }
  ctx.restore();
}

/* ---------------------------- 퍼펙트 타이밍 ---------------------------- */
const PERFECT_WIDTH = 8, PERFECT_BONUS = 1.25, PERFECT_SPEED = 1.3;
// 턴 시드로 정해서 온라인에서도 같은 구간이 나옴
function rollPerfect() { G.perfect = Math.round(28 + RNG.next() * 60); }
const isPerfect = power => power >= G.perfect && power <= G.perfect + PERFECT_WIDTH;

function perfectFx(p) {
  G.floaters.push({ x: p.x, y: p.y - 118, text: '✨ PERFECT! 피해 +25%', color: '#ffea00', t: 0, life: 1.3 });
  G.rings.push({ x: p.x, y: p.y - 18, max: 130, t: 0, life: 0.4, color: '255,234,0' });
  burst(p.x, p.y - 24, 26, { colors: ['#ffffff', '#ffea00', '#ff9100'], speed: 330, life: 0.6, size: 3.5, grav: 0.2, kind: 'spark' });
  Sfx.synergy();
}

// 조준 중인 탱크 위의 힘 게이지 (금색 구간에 맞춰 떼면 퍼펙트)
function drawPerfectGauge(p) {
  if (G.state !== 'aiming' || G.ghost || !p.alive || isAi(p) || G.perfect === undefined) return;
  const pw = p.charging ? p.charge : p.power, s = p.stats.tankScale;
  const bw = 170, x = clamp(p.x - bw / 2, 8, WW - bw - 8), y = p.y - 142 - 14 * s;
  const on = p.charging && isPerfect(pw);
  ctx.save();
  ctx.fillStyle = 'rgba(5,8,22,0.85)'; rr(x - 4, y - 4, bw + 8, 20, 8); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(x, y, bw, 12);
  ctx.globalAlpha = 0.75 + 0.25 * Math.sin(G.time * 7);
  ctx.fillStyle = '#ffd600'; ctx.fillRect(x + bw * G.perfect / 100, y - 3, bw * PERFECT_WIDTH / 100, 18);
  ctx.globalAlpha = 1;
  ctx.fillStyle = on ? '#ffffff' : p.color; ctx.fillRect(x + bw * pw / 100 - 2.5, y - 7, 5, 26);
  ctx.font = `900 ${on ? 17 : 12}px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillStyle = on ? '#ffea00' : '#ffe082';
  ctx.fillText(on ? '지금! PERFECT' : `★ 퍼펙트 ${G.perfect}~${G.perfect + PERFECT_WIDTH}%`, x + bw / 2, y - 11);
  ctx.restore();
}

/* ---------------------------- 밀폐형 아레나 ---------------------------- */
const ARENA_CEIL = 70, ARENA_BOUNCES = 3;
const arenaOn = () => G.rule === 'arena';

// 벽이나 천장에 닿으면 튕김. 튕겼으면 true
function arenaBounce(s, px, py, prevY) {
  if (!arenaOn() || s.ghost || s.isDrawNuke || (s.wallHops || 0) >= ARENA_BOUNCES) return false;
  if (px < 0 || px > WW) bounceWall(s, px < 0 ? -1 : 1);
  else if (s.vy < 0 && py <= ARENA_CEIL && prevY > ARENA_CEIL) { s.y = ARENA_CEIL + 1; s.vy = -s.vy * 0.85; Sfx.bounce(); }
  else return false;
  s.wallHops = (s.wallHops || 0) + 1; s.banked = true;
  G.rings.push({ x: s.x, y: s.y, max: 46, t: 0, life: 0.25, color: '24,255,255' });
  return true;
}

function drawArena() {
  if (!arenaOn() || G.round < 1) return;
  const a = 0.55 + 0.2 * Math.sin(G.time * 3);
  ctx.save();
  ctx.strokeStyle = `rgba(24,255,255,${a})`; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(3, H); ctx.lineTo(3, ARENA_CEIL); ctx.lineTo(WW - 3, ARENA_CEIL); ctx.lineTo(WW - 3, H); ctx.stroke();
  ctx.strokeStyle = `rgba(224,64,251,${a * 0.6})`; ctx.lineWidth = 2;
  ctx.setLineDash([26, 18]); ctx.lineDashOffset = -G.time * 60;
  ctx.beginPath(); ctx.moveTo(12, H); ctx.lineTo(12, ARENA_CEIL + 10); ctx.lineTo(WW - 12, ARENA_CEIL + 10); ctx.lineTo(WW - 12, H); ctx.stroke();
  ctx.restore();
}
