'use strict';

/* ============================================================
   전설 시너지 5종 — 두 카드를 모으면 "새 카드"처럼 완전히 다른 연출이 발동
   (두 카드의 기본 효과는 이 연출로 대체됨)
     🐙+🔱 심연의 롱기누스  : 크라켄이 적을 붙들면 거대한 창이 내리꽂힘
     ⏱️+⏳ 정지된 12시      : 적을 둘러싼 거대한 시계가 12시를 가리키며 시간이 멈춤
     🗡️+🌑 일식의 성검      : 검은 태양에서 초거대 성검이 떨어지고 검기가 맵을 가로지름
     ⚒️+🔱 해신의 폭풍      : 물기둥에 연쇄 낙뢰
     🐅+🦖 맹수의 왕        : 호랑이와 티라노가 양쪽에서 덮침
   피해·판정은 f.t 기준으로만 계산해서 온라인에서도 같은 결과가 나옴. 그리기만 하는 곳엔 게임 난수를 쓰지 않음.
   ============================================================ */

// 시너지 카드 컷인 (아이콘·이름을 시너지 것으로)
function synCutin(owner, def) {
  G.cutin = { id: def.req[0], icon: def.icon, color: def.color, name: owner.name, star: 1, title: def.name, sub: `${def.icon} 시너지 발동! ${def.icon}`, t: 0, dur: CUTIN_TIME + 0.1 };
  Sfx.synergy();
}

// 시너지를 정의하고 SYNERGY_DEFS 에 넣음. 훅은 맨 앞에 끼워서 기본 카드 효과보다 먼저 실행 → 기본 효과는 건너뜀
function defineSynergy(def, fieldType, setup) {
  const hook = (c, owner) => {
    if (c.shell.child) return;
    if (!legendOnce(c, 'syn_' + def.id)) return;
    c.shell.synSkip = Object.assign(c.shell.synSkip || {}, Object.fromEntries(def.req.map(r => [r, true])));
    if (c.shell.volley) c.shell.volley.stopped = true; // 시간 정지 기본 효과도 막음
    const lv = Math.max(1, Math.min(...def.req.map(r => owner.stats[r] || 1)));
    spawnLegend(fieldType, c, owner, lv, setup ? setup(c, owner) : {});
    synCutin(owner, def);
  };
  SYNERGY_DEFS.push({
    id: def.id, req: def.req, icon: def.icon, name: def.name, color: def.color, desc: def.desc, legend: true,
    apply(s) { if (!s.hooks.onExplode.includes(hook)) s.hooks.onExplode.unshift(hook); }
  });
}

const synDark = (f, a) => { ctx.fillStyle = `rgba(6,4,24,${a})`; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000); };
const synFoeNear = (owner, x, y, range) => { const e = nearestFoe(owner, x, y, range); return e && e !== owner ? e : null; };

/* ---------------------------- 🐙+🔱 심연의 롱기누스 ---------------------------- */
const AB_OFF = [-250, -125, 0, 125, 250], AB_RISE = 0.6, AB_GRAB = 1.1, AB_LIFT = 1.7, AB_DROP = 2.75, AB_HIT = 3.0, AB_END = 4.1, AB_TOP = -520;
defineSynergy({
  id: 'abyss', req: ['kraken', 'trident'], icon: '🔱', name: '심연의 롱기누스', color: '#e040fb',
  desc: '크라켄이 적을 붙들어 올리고 거대한 롱기누스의 창이 내리꽂힘! (피해 약 75% + 이동 불가)'
}, 'abyss', () => ({}));

function updateAbyss(f) {
  if (f.t < AB_RISE) { G.shake = Math.max(G.shake, 4 + f.t * 10); if (once(f, 'rumble')) Sfx.drill(); return true; }
  if (once(f, 'pick')) { f.grab = synFoeNear(f.owner, f.x, f.y, 400); f.tx = f.grab ? f.grab.x : f.x; }
  AB_OFF.forEach((off, i) => {
    if (f.t < AB_RISE + i * 0.1 || !once(f, 't' + i)) return;
    const x = clamp(f.x + off, 14, WW - 14), y = groundAt(x);
    crater(x, y, 36, true); G.shake = Math.max(G.shake, 12);
    burst(x, y - 8, 12, { colors: ['#ce93d8', '#4a148c', '#ffffff'], speed: 320, life: 0.7, size: 4, kind: 'spark' });
  });
  const g = f.grab;
  if (g && g.alive && f.t >= AB_GRAB && f.t < AB_HIT) {
    const q = clamp((f.t - AB_GRAB) / (AB_LIFT - AB_GRAB), 0, 1);
    f.gy = groundAt(g.x) - 30 - q * 300 + Math.sin(f.t * 24) * 5 * q;
    pinFoe(g, f.tx, f.gy);
    if (once(f, 'seize')) { toast(g.x, g.y - 90, '🐙 붙잡혔다!', '#ce93d8'); Sfx.siren(); }
  }
  if (f.t >= AB_LIFT && once(f, 'omen')) { toast(f.tx, 60, '🔱 롱기누스의 창!', '#ff80ab'); Sfx.siren(); }
  if (f.t >= AB_HIT && once(f, 'impact')) {
    const sx = f.tx, y = groundAt(sx);
    if (g && g.alive) { legendHit(f.owner, g, 0.62, f.lv, '#ff4081'); g.empDebuff = 2; g.vy = 1500; g.air = true; toast(g.x, g.y - 80, '🔱 꿰뚫렸다!', '#ff4081'); }
    for (const e of within(f.owner, sx, y, 240)) if (e !== g && once(f, 'sp' + e.id)) { legendHit(f.owner, e, 0.2, f.lv, '#ce93d8'); launch(e, (e.x >= sx ? 1 : -1) * 460, -700); }
    crater(sx, y, 150 + f.lv * 10);
    ringAt(sx, y, 360, '224,64,251', 0.7); ringAt(sx, y, 220, '255,255,255', 0.5);
    burst(sx, y - 14, 70, { colors: ['#ff80ab', '#e040fb', '#ffffff', '#ffd54f'], speed: 820, life: 1.1, size: 6, kind: 'spark' });
    G.screenFlash = 0.85; G.shake = Math.max(G.shake, 60); Sfx.nuke();
  }
  return f.t < AB_END;
}
function drawLonginus(x, tipY, len, glow) {
  ctx.save();
  ctx.translate(x, tipY);
  ctx.globalCompositeOperation = 'lighter';
  const h = ctx.createRadialGradient(0, -len * 0.45, 8, 0, -len * 0.45, len * 0.62);
  h.addColorStop(0, `rgba(255,128,171,${0.5 * glow})`); h.addColorStop(1, 'rgba(255,64,129,0)');
  ctx.fillStyle = h; ctx.fillRect(-len, -len * 1.1, len * 2, len * 1.2);
  ctx.globalCompositeOperation = 'source-over';
  // 자루
  const sh = ctx.createLinearGradient(-9, 0, 9, 0);
  sh.addColorStop(0, '#7f0f3b'); sh.addColorStop(0.5, '#ff80ab'); sh.addColorStop(1, '#6a0b32');
  ctx.fillStyle = sh; ctx.fillRect(-9, -len, 18, len - 80);
  ctx.fillStyle = '#ffd54f';
  for (let i = 0; i < 5; i++) ctx.fillRect(-11, -len + 60 + i * (len - 260) / 4, 22, 9);
  // 창날 (나뭇잎 모양) + 십자 가드
  const bl = ctx.createLinearGradient(-30, 0, 30, 0);
  bl.addColorStop(0, '#e1f5fe'); bl.addColorStop(0.5, '#ffffff'); bl.addColorStop(0.5, '#ffcdd2'); bl.addColorStop(1, '#ff5c8d');
  ctx.fillStyle = bl; ctx.shadowColor = '#ff4081'; ctx.shadowBlur = fxLevel() ? 24 * glow : 0;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(34, -34, 24, -84); ctx.lineTo(-24, -84); ctx.quadraticCurveTo(-34, -34, 0, 0); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#ffd54f'; ctx.beginPath();
  ctx.moveTo(-44, -84); ctx.lineTo(44, -84); ctx.lineTo(34, -98); ctx.lineTo(-34, -98); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.arc(0, -91, 6, 0, TAU); ctx.fill();
  // 꼬리 장식 (깃털)
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 9, -len + 6); ctx.quadraticCurveTo(s * 40, -len - 30, s * 20, -len - 60); ctx.quadraticCurveTo(s * 18, -len - 24, s * 9, -len + 6); ctx.fill(); }
  ctx.restore();
}
function drawAbyss(f) {
  const fade = clamp((AB_END - f.t) / 0.6, 0, 1);
  ctx.save();
  if (f.t < AB_RISE) {
    ctx.strokeStyle = `rgba(206,147,216,${0.6 - f.t})`; ctx.lineWidth = 4;
    for (const off of AB_OFF) { const x = clamp(f.x + off, 14, WW - 14), y = groundAt(x); ctx.beginPath(); ctx.ellipse(x, y, 30 + f.t * 50, 8 + f.t * 8, 0, 0, TAU); ctx.stroke(); }
    ctx.restore(); return;
  }
  // 하늘이 붉게 물듦
  const dark = clamp((f.t - AB_LIFT + 0.3) / 0.6, 0, 1) * fade * 0.55;
  if (dark > 0) { ctx.fillStyle = `rgba(30,0,24,${dark})`; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000); }
  ctx.globalAlpha = fade;
  AB_OFF.forEach((off, i) => {
    const q = clamp((f.t - AB_RISE - i * 0.1) / 0.35, 0, 1);
    if (q <= 0) return;
    const x = clamp(f.x + off, 14, WW - 14), y = groundAt(x) + 12, big = i === 2 ? 1.3 : 1;
    tentacle(x, y, 360 * q * big, f.t, i * 1.7);
  });
  const g = f.grab;
  if (g && g.alive && f.t >= AB_GRAB && f.t < AB_HIT) tentacle(f.tx - 30, groundAt(f.tx) + 12, 330, f.t, 0.4, f.tx, f.gy - 10);
  // 창: 하늘에서 떨림 → 내리꽂힘 → 박힌 채 남음
  if (f.t >= AB_LIFT) {
    const len = 640, gy = groundAt(f.tx);
    let tip;
    if (f.t < AB_DROP) tip = AB_TOP + Math.sin(f.t * 40) * 3;
    else if (f.t < AB_HIT) tip = lerp(AB_TOP, gy + 30, ((f.t - AB_DROP) / (AB_HIT - AB_DROP)) ** 3);
    else tip = gy + 30;
    const glow = f.t < AB_HIT ? clamp((f.t - AB_LIFT) / 0.6, 0.3, 1) : clamp(1 - (f.t - AB_HIT) / 1.0, 0.2, 1);
    if (f.t >= AB_DROP && f.t < AB_HIT) { // 낙하 궤적
      ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,128,171,0.45)'; ctx.fillRect(f.tx - 22, -600, 44, tip + 600); ctx.globalCompositeOperation = 'source-over';
    }
    if (f.t < AB_DROP) { // 조준선
      ctx.strokeStyle = `rgba(255,64,129,${0.4 + 0.3 * Math.sin(f.t * 24)})`; ctx.lineWidth = 3; ctx.setLineDash([16, 12]);
      ctx.beginPath(); ctx.moveTo(f.tx, 0); ctx.lineTo(f.tx, gy); ctx.stroke(); ctx.setLineDash([]);
    }
    drawLonginus(f.tx, tip, len, glow);
  }
  if (f.t >= AB_HIT) { // 충격 빛기둥
    const w = f.t - AB_HIT, k = clamp(1 - w / 0.7, 0, 1);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k * fade;
    ctx.fillStyle = 'rgba(255,128,171,0.7)'; ctx.fillRect(f.tx - 70 * k, -200, 140 * k, groundAt(f.tx) + 220);
    ctx.fillStyle = '#fff'; ctx.fillRect(f.tx - 20 * k, -200, 40 * k, groundAt(f.tx) + 220);
  }
  ctx.restore();
}

/* ---------------------------- ⏱️+⏳ 정지된 12시 ---------------------------- */
const CH_HANDS = 0.4, CH_STRIKE = 1.9, CH_END = 2.7;
defineSynergy({
  id: 'chrono', req: ['timestop', 'clock'], icon: '🕛', name: '정지된 12시', color: '#e0e0e0',
  desc: '적을 둘러싼 거대한 시계가 12시를 가리키며 시간이 멈춤! 칼날 피해 + 시계 즉시 가속'
}, 'chrono', () => ({}));
function updateChrono(f) {
  if (once(f, 'pick')) { f.foe = synFoeNear(f.owner, f.x, f.y, 260); if (f.foe) { f.x = f.foe.x; f.y = f.foe.y - 20; } Sfx.portal(); }
  const tick = Math.floor(f.t / 0.15);
  if (f.t < CH_STRIKE && tick > (f.tk || 0)) { f.tk = tick; Sfx.cardMove(); }
  if (f.foe && f.foe.alive && f.t < CH_STRIKE) { f.foe.vx = 0; if (f.foe.vy < 0) f.foe.vy = 0; } // 정지
  if (f.t >= CH_STRIKE && once(f, 'strike')) {
    const e = f.foe;
    if (e && e.alive) {
      legendHit(f.owner, e, 0.5, f.lv, '#eceff1'); e.empDebuff = 2;
      const k = G.clocks.find(c => c.victim === e);
      if (k) { k.left = 1; k.at = G.time; } // 이미 시계가 붙어 있으면 12시 직전까지 가속
      else if (e.alive && f.owner.alive) { G.clocks.push({ owner: f.owner, victim: e, left: 2, at: G.time }); G.floaters.push({ x: e.x, y: e.y - 120, text: '⏳ 종말의 시계!', color: '#ff1744', t: 0, life: 1.8 }); }
    }
    for (const t of foesNear(f.owner, f.x, f.y, 150)) if (t !== e) legendHit(f.owner, t, 0.15, f.lv, '#eceff1');
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU;
      explode({ x: f.x + Math.cos(a) * 60, y: f.y + Math.sin(a) * 60, radius: 34, damage: 4 + f.lv, noCarve: true }, f.owner);
    }
    ringAt(f.x, f.y, 300, '236,239,241', 0.6);
    G.screenFlash = 0.8; G.shake = Math.max(G.shake, 34); Sfx.ko();
    G.floaters.push({ x: f.x, y: f.y - 130, text: '🕛 12시 — 시간은 다시 흐른다', color: '#ffffff', t: 0, life: 1.6 });
  }
  return f.t < CH_END;
}
function drawChrono(f) {
  const R = 190, a = clamp(f.t / 0.35, 0, 1) * clamp((CH_END - f.t) / 0.5, 0, 1);
  ctx.save();
  synDark(f, 0.55 * a);
  ctx.translate(f.x, f.y); ctx.globalAlpha = a;
  const g = ctx.createRadialGradient(0, 0, 20, 0, 0, R + 30);
  g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.85, 'rgba(176,190,197,0.25)'); g.addColorStop(1, 'rgba(236,239,241,0.9)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R + 30, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
  ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R - 14, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = `900 28px ${FONT}`; ctx.textAlign = 'center';
  for (let i = 1; i <= 12; i++) {
    const an = i / 12 * TAU - Math.PI / 2;
    ctx.fillText(String(i), Math.cos(an) * (R - 38), Math.sin(an) * (R - 38) + 10);
    ctx.fillRect(Math.cos(an) * (R - 8) - 2, Math.sin(an) * (R - 8) - 2, 4, 4);
  }
  // 바늘: 빠르게 돌다가 12시에 멈춤
  const q = clamp((f.t - CH_HANDS) / (CH_STRIKE - CH_HANDS), 0, 1), e = 1 - (1 - q) ** 3;
  const minA = -Math.PI / 2 - (1 - e) * TAU * 3, hourA = -Math.PI / 2 - (1 - e) * TAU * 0.45;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(minA) * (R - 30), Math.sin(minA) * (R - 30)); ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(hourA) * (R - 80), Math.sin(hourA) * (R - 80)); ctx.stroke();
  ctx.fillStyle = '#ff5252'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill();
  // 칼날 12자루 (숫자 자리에서 하나씩 정지) → 12시에 한꺼번에 안쪽으로
  const n = Math.min(12, Math.floor(f.t / 0.1)), rush = clamp((f.t - CH_STRIKE + 0.12) / 0.12, 0, 1);
  for (let i = 0; i < n; i++) {
    const an = i / 12 * TAU - Math.PI / 2, d = lerp(R + 36, 14, rush);
    ctx.save(); ctx.translate(Math.cos(an) * d, Math.sin(an) * d); ctx.rotate(an + Math.PI);
    ctx.fillStyle = '#eceff1'; ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(0, -7); ctx.lineTo(0, 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd54f'; ctx.fillRect(-6, -10, 6, 20);
    ctx.restore();
  }
  if (f.t >= CH_STRIKE) { // 12시 섬광
    const w = f.t - CH_STRIKE, k = clamp(1 - w / 0.6, 0, 1);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 8 * k + 1;
    ctx.beginPath(); ctx.arc(0, 0, R + w * 520, 0, TAU); ctx.stroke();
    for (let i = 0, nn = fxN(12); i < nn; i++) { const an = i / nn * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(an) * 40, Math.sin(an) * 40); ctx.lineTo(Math.cos(an) * (R + w * 700), Math.sin(an) * (R + w * 700)); ctx.stroke(); }
  }
  ctx.restore();
}

/* ---------------------------- 🗡️+🌑 일식의 성검 ---------------------------- */
const SS_DROP = 1.3, SS_HIT = 2.0, SS_END = 3.5, SS_SC = 2.7;
defineSynergy({
  id: 'solarsword', req: ['excalibur', 'eclipse'], icon: '☀️', name: '일식의 성검', color: '#ffd54f',
  desc: '검은 태양에서 초거대 성검이 내리꽂히고 검기가 맵 끝까지 달림! (피해 약 70%)'
}, 'solarsword', () => ({}));
function updateSolarSword(f) {
  if (once(f, 'dusk')) Sfx.siren();
  if (f.t >= SS_HIT && once(f, 'hit')) {
    const y = groundAt(f.x);
    for (const e of within(f.owner, f.x, y - 20, 200)) legendHit(f.owner, e, 0.66, f.lv, '#ffd54f');
    crater(f.x, y, 170); ringAt(f.x, y, 400, '255,213,79', 0.7); ringAt(f.x, y, 240, '255,255,255', 0.5);
    burst(f.x, y - 20, 80, { colors: ['#fff8c4', '#ffd54f', '#ffffff', '#ffab00'], speed: 900, life: 1.1, size: 6, kind: 'spark' });
    G.screenFlash = 0.9; G.shake = Math.max(G.shake, 56); Sfx.nuke();
  }
  if (f.t >= SS_HIT) { // 양쪽으로 달리는 검기: 지나간 적은 한 번 맞음
    const reach = (f.t - SS_HIT) * 1100;
    for (const e of legendFoes(f.owner)) {
      if (e === f.owner || Math.abs(e.x - f.x) > reach || Math.abs(e.x - f.x) < 200) continue;
      if (once(f, 'w' + e.id)) { legendHit(f.owner, e, 0.28, f.lv, '#fff176'); launch(e, (e.x >= f.x ? 1 : -1) * 300, -520); }
    }
  }
  return f.t < SS_END;
}
function drawSolarSword(f) {
  const a = Math.min(1, f.t / 0.9) * clamp((SS_END - f.t) / 0.8, 0, 1), my = 120;
  ctx.save();
  synDark(f, 0.68 * a);
  // 검은 태양 + 코로나
  const g = ctx.createRadialGradient(f.x, my, 60, f.x, my, 300);
  g.addColorStop(0, `rgba(255,224,130,${0.95 * a})`); g.addColorStop(1, 'rgba(255,160,0,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, my, 300, 0, TAU); ctx.fill();
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,236,179,${0.5 * a})`; ctx.lineWidth = 3;
  for (let i = 0, nn = fxN(18); i < nn; i++) { const an = i / nn * TAU + f.t * 0.4, r0 = 96, r1 = 150 + 50 * Math.sin(f.t * 5 + i * 2); ctx.beginPath(); ctx.moveTo(f.x + Math.cos(an) * r0, my + Math.sin(an) * r0); ctx.lineTo(f.x + Math.cos(an) * r1, my + Math.sin(an) * r1); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = '#05040f'; ctx.beginPath(); ctx.arc(f.x, my, 92 * Math.min(1, 0.4 + f.t), 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(255,236,179,${a})`; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(f.x, my, 96, 0, TAU); ctx.stroke();
  // 성검 낙하
  const gy = groundAt(f.x);
  if (f.t >= SS_DROP * 0.55) {
    const k = clamp((f.t - SS_DROP * 0.55) / (SS_HIT - SS_DROP * 0.55), 0, 1), tip = lerp(my + 60 - 290 * SS_SC, gy + 40, k * k * k);
    ctx.globalAlpha = a;
    ctx.save(); ctx.translate(f.x, tip); ctx.scale(SS_SC, SS_SC);
    holySwordShape(40);
    ctx.restore();
    if (f.t < SS_HIT) { ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,236,150,0.3)'; ctx.fillRect(f.x - 46, my, 92, tip - my); }
  }
  if (f.t >= SS_HIT) { // 검기
    const w = f.t - SS_HIT, k = clamp(1 - w / 1.1, 0, 1), reach = w * 1100;
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      for (let j = 0; j < 5; j++) {
        const rr = Math.max(0, reach - j * 60), x = clamp(f.x + side * rr, 0, WW - 1), yy = groundAt(x);
        ctx.globalAlpha = k * (1 - j * 0.18); ctx.strokeStyle = j ? '#ffe082' : '#ffffff'; ctx.lineWidth = 20 - j * 3.4;
        ctx.beginPath(); ctx.arc(x - side * 50, yy - 60, 90, side > 0 ? -1.15 : Math.PI - 1.15, side > 0 ? 1.15 : Math.PI + 1.15); ctx.stroke();
      }
    }
    ctx.globalAlpha = k; ctx.fillStyle = 'rgba(255,248,196,0.6)'; ctx.fillRect(f.x - 90 * k, -200, 180 * k, gy + 220);
  }
  ctx.restore();
}

/* ---------------------------- ⚒️+🔱 해신의 폭풍 ---------------------------- */
const SG_OFF = [-300, -150, 0, 150, 300], SG_RISE = 0.9, SG_BOLT = 1.5, SG_STEP = 0.2, SG_END = 3.3;
defineSynergy({
  id: 'seastorm', req: ['thor', 'trident'], icon: '🌩️', name: '해신의 폭풍', color: '#40c4ff',
  desc: '물기둥 5개가 솟고 낙뢰가 차례로 내리꽂혀 연쇄 감전! (피해 약 65% + 이동 불가)'
}, 'seastorm', () => ({}));
const sgX = (f, i) => clamp(f.x + SG_OFF[i], 20, WW - 20);
function updateSeaStorm(f) {
  if (once(f, 'sea')) Sfx.siren();
  SG_OFF.forEach((_, i) => {
    if (f.t >= SG_RISE - 0.5 + i * 0.1 && once(f, 'up' + i)) { const x = sgX(f, i); crater(x, groundAt(x), 34, true); burst(x, groundAt(x) - 10, 10, { colors: ['#e0f7fa', '#4dd0e1'], speed: 300, life: 0.7, size: 4, kind: 'spark' }); }
  });
  const order = [2, 1, 3, 0, 4];
  order.forEach((idx, n) => {
    const T = SG_BOLT + n * SG_STEP;
    if (f.t < T || !once(f, 'b' + idx)) return;
    const x = sgX(f, idx), y = groundAt(x);
    for (const e of within(f.owner, x, y - 60, 130)) if (once(f, 'h' + e.id)) { legendHit(f.owner, e, idx === 2 ? 0.4 : 0.3, f.lv, '#80d8ff'); e.empDebuff = 2; launch(e, 0, -480); toast(e.x, e.y - 80, '⚡ 감전!', '#80d8ff'); }
    crater(x, y, 60, true); ringAt(x, y, 160, '128,216,255', 0.5);
    burst(x, y - 30, 22, { colors: ['#ffffff', '#80d8ff', '#ffd54f'], speed: 620, life: 0.7, size: 4, kind: 'spark' });
    G.screenFlash = Math.max(G.screenFlash, 0.45); G.shake = Math.max(G.shake, 24 + n * 4); Sfx.nuke && Sfx.nuke();
  });
  return f.t < SG_END;
}
function drawBolt(x0, y0, x1, y1, seed, w) {
  ctx.beginPath(); ctx.moveTo(x0, y0);
  const n = 9;
  for (let i = 1; i < n; i++) { const s = i / n, jx = (hash01(seed + i * 3.7) - 0.5) * 70 * Math.sin(s * Math.PI); ctx.lineTo(lerp(x0, x1, s) + jx, lerp(y0, y1, s)); }
  ctx.lineTo(x1, y1);
  ctx.strokeStyle = 'rgba(128,216,255,0.8)'; ctx.lineWidth = w * 2.4; ctx.stroke();
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = w; ctx.stroke();
}
function drawSeaStorm(f) {
  const a = Math.min(1, f.t / 0.7) * clamp((SG_END - f.t) / 0.7, 0, 1);
  ctx.save();
  synDark(f, 0.55 * a);
  // 먹구름
  ctx.fillStyle = `rgba(30,40,70,${0.8 * a})`;
  for (let i = 0; i < 14; i++) { const x = f.x - 520 + i * 80, y = 30 + Math.sin(f.t * 1.4 + i) * 12; ctx.beginPath(); ctx.arc(x, y, 80 + (i % 3) * 18, 0, TAU); ctx.fill(); }
  SG_OFF.forEach((_, i) => {
    const q = clamp((f.t - SG_RISE + 0.5 - i * 0.1) / 0.45, 0, 1);
    if (q <= 0) return;
    const x = sgX(f, i), y0 = groundAt(x) + 10, h = 420 * Math.sin(q * Math.PI / 2) * (i === 2 ? 1.15 : 1);
    const g = ctx.createLinearGradient(0, y0 - h, 0, y0);
    g.addColorStop(0, 'rgba(224,247,250,0.9)'); g.addColorStop(1, 'rgba(38,198,218,0.75)');
    ctx.globalAlpha = a; ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - 46, y0); ctx.quadraticCurveTo(x - 36, y0 - h * 0.6, x - 22, y0 - h); ctx.lineTo(x + 22, y0 - h); ctx.quadraticCurveTo(x + 36, y0 - h * 0.6, x + 46, y0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.ellipse(x, y0 - h, 30, 12, 0, 0, TAU); ctx.fill();
  });
  ctx.globalCompositeOperation = 'lighter';
  const order = [2, 1, 3, 0, 4];
  order.forEach((idx, n) => {
    const T = SG_BOLT + n * SG_STEP, w = f.t - T;
    if (w < 0 || w > 0.45) return;
    const k = 1 - w / 0.45, x = sgX(f, idx), y = groundAt(x);
    ctx.globalAlpha = k;
    drawBolt(x + (hash01(idx * 9) - 0.5) * 60, -40, x, y - 40, idx * 31 + Math.floor(w * 30), 5 * k + 1);
    if (n > 0) { const px = sgX(f, order[n - 1]); drawBolt(px, groundAt(px) - 420, x, groundAt(x) - 420, idx * 17 + Math.floor(w * 30), 3 * k + 1); } // 기둥끼리 전류
  });
  ctx.restore();
}

/* ---------------------------- 🐅+🦖 맹수의 왕 ---------------------------- */
const BK_RUN = 1.0, BK_END = 2.5;
defineSynergy({
  id: 'beastking', req: ['tiger', 'trex'], icon: '👑', name: '맹수의 왕', color: '#ff9800',
  desc: '호랑이와 티라노가 양쪽에서 달려와 적을 덮치고 포효! (피해 약 70%)'
}, 'beastking', () => ({}));
function updateBeastKing(f) {
  if (once(f, 'pick')) { const e = synFoeNear(f.owner, f.x, f.y, 400); if (e) f.x = e.x; Sfx.siren(); }
  if (f.t < BK_RUN) G.shake = Math.max(G.shake, 6 + f.t * 12);
  if (f.t >= BK_RUN && once(f, 'pounce')) {
    const y = groundAt(f.x);
    for (const e of within(f.owner, f.x, y - 20, 170)) { legendHit(f.owner, e, 0.4, f.lv, '#ffa726'); }
    for (const e of within(f.owner, f.x, y - 20, 170)) { if (once(f, 'bite' + e.id)) { legendHit(f.owner, e, 0.3, f.lv, '#9ccc65'); launch(e, 0, -820); } }
    crater(f.x, y, 120); ringAt(f.x, y, 340, '255,152,0', 0.7); ringAt(f.x, y, 200, '156,204,101', 0.6);
    burst(f.x, y - 20, 70, { colors: ['#ffcc80', '#ff9800', '#aed581', '#ffffff'], speed: 800, life: 1.0, size: 6, kind: 'spark' });
    G.screenFlash = 0.7; G.shake = Math.max(G.shake, 52); Sfx.nuke();
    G.floaters.push({ x: f.x, y: f.y - 160, text: '크아아앙!!', color: '#ffb74d', t: 0, life: 1.6 });
  }
  return f.t < BK_END;
}
function drawBeastKing(f) {
  const gy = groundAt(f.x), run = clamp(f.t / BK_RUN, 0, 1), e = run * run * (1.7 - 0.7 * run);
  const a = clamp((BK_END - f.t) / 0.5, 0, 1);
  ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(40,16,0,0.35)'; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000);
  for (const side of [-1, 1]) { // -1: 왼쪽에서 오는 티라노, 1: 오른쪽에서 오는 호랑이
    const x = f.x + side * lerp(900, 70, e), bob = Math.abs(Math.sin(f.t * 22 + side)) * 14, sz = 230;
    const yy = groundAt(clamp(x, 0, WW - 1)) - bob;
    ctx.save(); ctx.translate(clamp(x, -400, WW + 400), yy);
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(0, bob, 90, 14, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.35; // 속도선
    ctx.fillStyle = side < 0 ? '#aed581' : '#ffb74d';
    for (let i = 0; i < 5; i++) ctx.fillRect(-side * (110 + i * 30), -sz * 0.6 + i * 22, 140, 4);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = a;
    if (side < 0) { ctx.scale(1.15, 1.15); trexBody(f.t * 14, 0.4 + 0.15 * Math.sin(f.t * 9)); }
    else { ctx.translate(0, -51 * 1.7); ctx.scale(-1.7, 1.7); tigerFigure(ORANGE_TIGER, f.t, run < 1, 1); }
    ctx.restore();
  }
  if (f.t >= BK_RUN) {
    const w = f.t - BK_RUN, k = clamp(1 - w / 0.7, 0, 1);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k * a;
    ctx.strokeStyle = '#ffcc80'; ctx.lineWidth = 12 * k + 1; ctx.beginPath(); ctx.ellipse(f.x, gy - 10, 60 + w * 560, 20 + w * 120, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,204,128,0.5)'; ctx.fillRect(f.x - 70 * k, -200, 140 * k, gy + 220);
  }
  ctx.restore();
}

Object.assign(LEGEND_FIELDS, {
  abyss: { update: updateAbyss, draw: drawAbyss },
  chrono: { update: updateChrono, draw: drawChrono },
  solarsword: { update: updateSolarSword, draw: drawSolarSword },
  seastorm: { update: updateSeaStorm, draw: drawSeaStorm },
  beastking: { update: updateBeastKing, draw: drawBeastKing }
});
