'use strict';

/* ============================================================
   전설 시너지 2차 5종 (synergy2.js 의 틀 사용)
     🐉+🌋 화룡의 분화   : 용이 하늘을 가르며 용암 기둥을 연달아 폭발시킴
     🐋+🦈 해일의 군주   : 고래와 상어를 태운 거대 해일이 맵을 휩쓸고 지나감
     🛰️+🚀 궤도 포격     : 위성이 적을 조준하고 미사일 9발이 줄지어 떨어짐
     ☄️+🌑 월식 유성우   : 검은 태양에서 유성 14발이 쏟아짐
     🗿+⚒️ 뇌신의 철퇴   : 거인의 철퇴가 번개를 두르고 내리찍음
   ============================================================ */

/* ---------------------------- 🐉+🌋 화룡의 분화 ---------------------------- */
const MD_N = 7, MD_T0 = 1.0, MD_STEP = 0.16, MD_END = 3.2;
defineSynergy({
  id: 'magmadragon', req: ['dragon', 'eruption'], icon: '🐲', name: '화룡의 분화', color: '#ff6d00',
  desc: '용이 하늘을 가르며 지나간 자리마다 용암이 폭발! (피해 약 65% + 불바다)'
}, 'magmadragon', () => ({}));
const mdX = (f, i) => clamp(f.x - 420 + i * 140, 20, WW - 20);
function updateMagmaDragon(f) {
  if (f.t < MD_T0) { G.shake = Math.max(G.shake, 5 + f.t * 12); if (once(f, 'rum')) Sfx.siren(); }
  for (let i = 0; i < MD_N; i++) {
    if (f.t < MD_T0 + i * MD_STEP || !once(f, 'e' + i)) continue;
    const x = mdX(f, i), y = groundAt(x);
    for (const e of within(f.owner, x, y - 40, 110)) if (once(f, 'h' + e.id)) { legendHit(f.owner, e, 0.55, f.lv, '#ff6d00'); launch(e, (e.x >= x ? 1 : -1) * 260, -820); }
    crater(x, y, 70 + f.lv * 4); ringAt(x, y, 200, '255,109,0', 0.6);
    burst(x, y - 20, 26, { colors: ['#fff59d', '#ff9100', '#ff3d00', '#3e2723'], speed: 700, life: 1.0, size: 5, kind: 'spark' });
    G.screenFlash = Math.max(G.screenFlash, 0.35); G.shake = Math.max(G.shake, 22 + i * 3); Sfx.nuke();
  }
  return f.t < MD_END;
}
function drawMagmaDragon(f) {
  const a = clamp((MD_END - f.t) / 0.6, 0, 1);
  ctx.save(); ctx.globalAlpha = a;
  synDark(f, 0.35);
  if (f.t < MD_T0 + MD_N * MD_STEP) { // 갈라지는 땅
    ctx.strokeStyle = '#ff6d00'; ctx.shadowColor = '#ff3d00'; ctx.shadowBlur = 14; ctx.lineWidth = 5;
    for (let i = 0; i < MD_N; i++) { const x = mdX(f, i), y = groundAt(x), q = clamp(f.t / MD_T0, 0, 1); ctx.beginPath(); ctx.moveTo(x - 50 * q, y); ctx.lineTo(x - 10, y + 8); ctx.lineTo(x + 10, y - 4); ctx.lineTo(x + 50 * q, y + 6); ctx.stroke(); }
    ctx.shadowBlur = 0;
  }
  for (let i = 0; i < MD_N; i++) { // 용암 기둥
    const w = f.t - (MD_T0 + i * MD_STEP);
    if (w < 0 || w > 0.9) continue;
    const k = Math.sin(clamp(w / 0.9, 0, 1) * Math.PI), x = mdX(f, i), y = groundAt(x), h = 520 * k;
    const g = ctx.createLinearGradient(0, y - h, 0, y);
    g.addColorStop(0, 'rgba(255,245,157,0.9)'); g.addColorStop(0.5, 'rgba(255,109,0,0.9)'); g.addColorStop(1, 'rgba(183,28,28,0.9)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 50, y + 10); ctx.quadraticCurveTo(x - 30, y - h * 0.6, x - 14, y - h); ctx.lineTo(x + 14, y - h); ctx.quadraticCurveTo(x + 30, y - h * 0.6, x + 50, y + 10); ctx.closePath(); ctx.fill();
  }
  // 용: 왼쪽 → 오른쪽
  const q = clamp((f.t - 0.5) / (MD_T0 + MD_N * MD_STEP - 0.2), 0, 1), dx = lerp(-250, WW + 250, q), dy = 140 + Math.sin(f.t * 5) * 22;
  if (q > 0 && q < 1) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) { const tx = dx - 60 - i * 55, ty = dy + 20 + Math.sin(f.t * 8 - i) * 12; ctx.fillStyle = `rgba(255,${120 + i * 10},0,${0.5 - i * 0.05})`; ctx.beginPath(); ctx.arc(tx, ty, 34 - i * 2.5, 0, TAU); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
    ctx.font = `210px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('🐉', dx, dy + 60);
  }
  ctx.restore();
}

/* ---------------------------- 🐋+🦈 해일의 군주 ---------------------------- */
const TS_T0 = 0.9, TS_DUR = 1.8, TS_END = 3.4;
defineSynergy({
  id: 'tsunami', req: ['whale', 'shark'], icon: '🌊', name: '해일의 군주', color: '#29b6f6',
  desc: '고래와 상어를 태운 거대 해일이 맵을 휩쓸어요! (피해 약 60% + 이동 불가)'
}, 'tsunami', () => ({}));
const tsFront = f => lerp(-300, WW + 300, clamp((f.t - TS_T0) / TS_DUR, 0, 1));
function updateTsunami(f) {
  if (f.t < TS_T0) { G.shake = Math.max(G.shake, 4 + f.t * 8); if (once(f, 'sir')) Sfx.siren(); }
  else if (f.t < TS_T0 + TS_DUR) G.shake = Math.max(G.shake, 18);
  const fx = tsFront(f);
  if (f.t >= TS_T0) for (const e of legendFoes(f.owner)) {
    if (e === f.owner || e.x > fx || !once(f, 'w' + e.id)) continue;
    legendHit(f.owner, e, 0.6, f.lv, '#4fc3f7'); e.empDebuff = 2; launch(e, 380, -760); toast(e.x, e.y - 90, '🌊 휩쓸렸다!', '#4fc3f7'); Sfx.nuke();
    ringAt(e.x, e.y, 200, '79,195,247', 0.6); burst(e.x, e.y, 30, { colors: ['#e1f5fe', '#4fc3f7', '#ffffff'], speed: 600, life: 0.9, size: 5, kind: 'spark' });
  }
  return f.t < TS_END;
}
function drawTsunami(f) {
  const a = clamp((TS_END - f.t) / 0.6, 0, 1), fx = tsFront(f);
  ctx.save(); ctx.globalAlpha = a;
  synDark(f, 0.3);
  if (f.t >= TS_T0 && f.t < TS_T0 + TS_DUR + 0.6) {
    // 물벽: 뒤쪽은 넓게 깔린 물, 앞쪽은 솟아오른 파도
    const grad = ctx.createLinearGradient(0, 100, 0, H);
    grad.addColorStop(0, 'rgba(129,212,250,0.35)'); grad.addColorStop(1, 'rgba(1,87,155,0.8)');
    ctx.fillStyle = grad; ctx.beginPath(); ctx.moveTo(-100, H);
    for (let x = -100; x <= fx; x += 20) { const near = clamp(1 - (fx - x) / 420, 0, 1); ctx.lineTo(x, H - 150 - near * near * 560 - Math.sin(x * 0.03 + f.t * 8) * 10); }
    ctx.lineTo(fx + 40, H - 140); ctx.lineTo(fx, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 6; ctx.stroke();
    ctx.font = `190px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.fillText('🐋', fx - 230, H - 470 + Math.sin(f.t * 7) * 18);
    ctx.font = `140px ${FONT}`; ctx.fillText('🦈', fx - 40, H - 640 + Math.sin(f.t * 9 + 1) * 14);
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,255,255,0.7)';
    for (let i = 0; i < 26; i++) { const sx = fx - hash01(i * 3.1) * 520, sy = H - 200 - hash01(i * 7.7) * 620 + Math.sin(f.t * 12 + i) * 20; ctx.beginPath(); ctx.arc(sx, sy, 4 + hash01(i * 1.9) * 7, 0, TAU); ctx.fill(); }
  } else if (f.t < TS_T0) { // 전조: 바닥이 젖음
    ctx.fillStyle = `rgba(79,195,247,${0.25 * f.t / TS_T0})`; ctx.fillRect(0, H - 160, WW, 160);
    ctx.fillStyle = '#fff'; ctx.font = `900 40px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('🌊  해일이 온다  🌊', WW / 2, 130);
  }
  ctx.restore();
}

/* ---------------------------- 🛰️+🚀 궤도 포격 ---------------------------- */
const OR_N = 9, OR_T0 = 1.1, OR_STEP = 0.14, OR_END = 3.2;
defineSynergy({
  id: 'orbital', req: ['satellite', 'missiles'], icon: '🛰️', name: '궤도 포격', color: '#00e676',
  desc: '위성이 적을 조준하고 미사일 9발이 줄지어 떨어져요! (정통이면 체력 대부분)'
}, 'orbital', () => ({}));
function updateOrbital(f) {
  if (once(f, 'lock')) { const e = synFoeNear(f.owner, f.x, f.y, 500); f.tx = e ? e.x : f.x; Sfx.portal(); }
  for (let i = 0; i < OR_N; i++) {
    if (f.t < OR_T0 + i * OR_STEP || !once(f, 'm' + i)) continue;
    const x = clamp(f.tx + (i - (OR_N - 1) / 2) * 62, 20, WW - 20), y = groundAt(x);
    for (const e of within(f.owner, x, y - 30, 80)) if (once(f, 'h' + i + '_' + e.id)) legendHit(f.owner, e, 0.15, f.lv, '#69f0ae');
    crater(x, y, 52); ringAt(x, y, 150, '105,240,174', 0.5);
    burst(x, y - 10, 16, { colors: ['#ffffff', '#69f0ae', '#ffeb3b'], speed: 560, life: 0.7, size: 4, kind: 'spark' });
    G.shake = Math.max(G.shake, 18); G.screenFlash = Math.max(G.screenFlash, 0.25); Sfx.nuke();
  }
  return f.t < OR_END;
}
function drawOrbital(f) {
  const a = clamp((OR_END - f.t) / 0.5, 0, 1), tx = f.tx == null ? f.x : f.tx;
  ctx.save(); ctx.globalAlpha = a;
  synDark(f, 0.45);
  const sy = 60 + Math.sin(f.t * 3) * 6;
  ctx.font = `120px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('🛰️', tx, sy + 40);
  if (f.t < OR_T0) { // 조준: 지상에 붉은 십자 + 위성 레이저
    const gy = groundAt(tx), k = clamp(f.t / 0.5, 0, 1);
    ctx.strokeStyle = `rgba(105,240,174,${0.4 + 0.4 * Math.sin(f.t * 30)})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tx, sy + 60); ctx.lineTo(tx, gy); ctx.stroke();
    ctx.beginPath(); ctx.arc(tx, gy - 10, 100 - 40 * k, 0, TAU); ctx.moveTo(tx - 130, gy - 10); ctx.lineTo(tx + 130, gy - 10); ctx.moveTo(tx, gy - 140); ctx.lineTo(tx, gy + 120); ctx.stroke();
  }
  for (let i = 0; i < OR_N; i++) { // 미사일
    const T = OR_T0 + i * OR_STEP, w = f.t - T + 0.35; // 0.35초 전부터 낙하
    if (w < 0 || w > 0.35) continue;
    const x = clamp(tx + (i - (OR_N - 1) / 2) * 62, 20, WW - 20), y = groundAt(x), py = lerp(-60, y, w / 0.35);
    ctx.save(); ctx.translate(x, py); ctx.fillStyle = '#eceff1'; ctx.beginPath(); ctx.moveTo(0, 30); ctx.lineTo(-8, -10); ctx.lineTo(8, -10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff5252'; ctx.fillRect(-8, -18, 16, 8);
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,171,64,0.7)'; ctx.fillRect(-4, -200, 8, 190); ctx.restore();
  }
  ctx.restore();
}

/* ---------------------------- ☄️+🌑 월식 유성우 ---------------------------- */
const EM_N = 14, EM_T0 = 1.0, EM_STEP = 0.1, EM_END = 3.4, EM_FALL = 0.5;
defineSynergy({
  id: 'eclipsemeteor', req: ['starfall', 'eclipse'], icon: '🌘', name: '월식 유성우', color: '#b388ff',
  desc: '검은 태양에서 유성 14발이 쏟아져요! (적 주변을 집중 타격)'
}, 'eclipsemeteor', () => ({}));
const emX = (f, i) => clamp((f.tx == null ? f.x : f.tx) + (hash01(i * 5.3 + 1) - 0.5) * 520, 20, WW - 20);
function updateEclipseMeteor(f) {
  if (once(f, 'lock')) { const e = synFoeNear(f.owner, f.x, f.y, 500); f.tx = e ? e.x : f.x; Sfx.siren(); }
  for (let i = 0; i < EM_N; i++) {
    if (f.t < EM_T0 + EM_FALL + i * EM_STEP || !once(f, 'm' + i)) continue;
    const x = emX(f, i), y = groundAt(x);
    for (const e of within(f.owner, x, y - 30, 90)) if (once(f, 'h' + i + '_' + e.id)) legendHit(f.owner, e, 0.11, f.lv, '#b388ff');
    crater(x, y, 48); ringAt(x, y, 140, '179,136,255', 0.5);
    burst(x, y - 10, 14, { colors: ['#ffffff', '#b388ff', '#ffd54f'], speed: 520, life: 0.7, size: 4, kind: 'spark' });
    G.shake = Math.max(G.shake, 16); Sfx.nuke();
  }
  return f.t < EM_END;
}
function drawEclipseMeteor(f) {
  const a = Math.min(1, f.t / 0.7) * clamp((EM_END - f.t) / 0.7, 0, 1), cx = f.x, cy = 110;
  ctx.save();
  synDark(f, 0.7 * a);
  const g = ctx.createRadialGradient(cx, cy, 40, cx, cy, 260);
  g.addColorStop(0, `rgba(179,136,255,${0.8 * a})`); g.addColorStop(1, 'rgba(179,136,255,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 260, 0, TAU); ctx.fill();
  ctx.fillStyle = '#03020a'; ctx.beginPath(); ctx.arc(cx, cy, 80, 0, TAU); ctx.fill();
  ctx.strokeStyle = `rgba(206,173,255,${a})`; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(cx, cy, 84, 0, TAU); ctx.stroke();
  for (let i = 0; i < EM_N; i++) {
    const T = EM_T0 + i * EM_STEP, w = (f.t - T) / EM_FALL;
    if (w < 0 || w > 1) continue;
    const x1 = emX(f, i), y1 = groundAt(x1), x0 = cx + (x1 - cx) * 0.15, y0 = cy, x = lerp(x0, x1, w * w), y = lerp(y0, y1, w * w);
    ctx.globalCompositeOperation = 'lighter';
    const tg = ctx.createLinearGradient(x, y, lerp(x0, x, 0.4), lerp(y0, y, 0.4)); tg.addColorStop(0, 'rgba(255,255,255,0.9)'); tg.addColorStop(1, 'rgba(179,136,255,0)');
    ctx.strokeStyle = tg; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lerp(x0, x, 0.4), lerp(y0, y, 0.4)); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = '#ffe0b2'; ctx.beginPath(); ctx.arc(x, y, 17, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/* ---------------------------- 🗿+⚒️ 뇌신의 철퇴 ---------------------------- */
const TH_DROP = 1.1, TH_HIT = 1.8, TH_END = 3.2;
defineSynergy({
  id: 'thunderhammer', req: ['titan', 'thor'], icon: '🔨', name: '뇌신의 철퇴', color: '#fff176',
  desc: '거인의 철퇴가 번개를 두르고 내리찍혀요! (피해 약 70% + 번개가 양옆으로 퍼짐)'
}, 'thunderhammer', () => ({}));
function updateThunderHammer(f) {
  if (once(f, 'lock')) { const e = synFoeNear(f.owner, f.x, f.y, 500); f.tx = e ? e.x : f.x; Sfx.siren(); }
  if (f.t >= TH_HIT && once(f, 'hit')) {
    const x = f.tx, y = groundAt(x);
    for (const e of within(f.owner, x, y - 20, 210)) legendHit(f.owner, e, 0.68, f.lv, '#fff176');
    crater(x, y, 190); ringAt(x, y, 420, '255,241,118', 0.7); ringAt(x, y, 240, '255,255,255', 0.5);
    burst(x, y - 20, 70, { colors: ['#ffffff', '#fff176', '#ffa000', '#80d8ff'], speed: 900, life: 1.0, size: 6, kind: 'spark' });
    G.screenFlash = 0.9; G.shake = Math.max(G.shake, 64); Sfx.nuke();
  }
  if (f.t >= TH_HIT) { // 번개가 양옆으로
    const reach = (f.t - TH_HIT) * 900;
    for (const e of legendFoes(f.owner)) {
      if (e === f.owner || Math.abs(e.x - f.tx) > reach || Math.abs(e.x - f.tx) < 210) continue;
      if (once(f, 'z' + e.id)) { legendHit(f.owner, e, 0.22, f.lv, '#80d8ff'); e.empDebuff = 2; launch(e, 0, -560); toast(e.x, e.y - 80, '⚡ 감전!', '#80d8ff'); }
    }
  }
  return f.t < TH_END;
}
function drawMjolnir(x, y, sc, glow) { // 철퇴 머리 바닥 중앙이 (x,y)
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  ctx.shadowColor = '#fff176'; ctx.shadowBlur = 30 * glow;
  const g = ctx.createLinearGradient(-90, 0, 90, 0); g.addColorStop(0, '#546e7a'); g.addColorStop(0.5, '#eceff1'); g.addColorStop(1, '#455a64');
  ctx.fillStyle = g; ctx.fillRect(-90, -120, 180, 120);
  ctx.shadowBlur = 0; ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 6; ctx.strokeRect(-90, -120, 180, 120);
  ctx.fillStyle = '#ffd54f'; for (let i = -2; i <= 2; i++) ctx.fillRect(i * 32 - 4, -112, 8, 104);
  ctx.fillStyle = '#6d4c41'; ctx.fillRect(-12, -520, 24, 400);
  ctx.fillStyle = '#ffd54f'; for (let i = 0; i < 6; i++) ctx.fillRect(-14, -500 + i * 60, 28, 8);
  ctx.restore();
}
function drawThunderHammer(f) {
  const a = clamp((TH_END - f.t) / 0.6, 0, 1), tx = f.tx == null ? f.x : f.tx, gy = groundAt(tx);
  ctx.save(); ctx.globalAlpha = a;
  synDark(f, 0.5 * Math.min(1, f.t / 0.5));
  const k = clamp((f.t - TH_DROP * 0.4) / (TH_HIT - TH_DROP * 0.4), 0, 1), y = lerp(-620, gy + 10, k * k * k);
  if (f.t >= TH_DROP * 0.4) {
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = 'rgba(255,241,118,0.25)'; ctx.fillRect(tx - 100, 0, 200, y);
    ctx.globalCompositeOperation = 'source-over';
    drawMjolnir(tx, y, 2, Math.min(1, k + 0.3));
    if (f.t < TH_HIT) { // 철퇴 주위로 번개가 튐
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 5; i++) drawBolt(tx + (hash01(i * 3 + Math.floor(f.t * 25)) - 0.5) * 260, y - 360, tx + (hash01(i * 7 + Math.floor(f.t * 25)) - 0.5) * 360, y - 100, i * 13 + Math.floor(f.t * 25), 2.5);
    }
  }
  if (f.t >= TH_HIT) {
    const w = f.t - TH_HIT, kk = clamp(1 - w / 0.9, 0, 1), reach = w * 900;
    drawMjolnir(tx, gy + 10, 2, kk);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * kk;
    for (const side of [-1, 1]) {
      const x = clamp(tx + side * reach, 0, WW);
      drawBolt(tx + side * 200, gy - 30, x, groundAt(x) - 30, side * 7 + Math.floor(w * 30), 6 * kk + 1);
      drawBolt(x, -40, x, groundAt(x), side * 11 + Math.floor(w * 30), 4 * kk + 1);
    }
    ctx.fillStyle = 'rgba(255,255,200,0.6)'; ctx.fillRect(tx - 100 * kk, -200, 200 * kk, gy + 220);
  }
  ctx.restore();
}

Object.assign(LEGEND_FIELDS, {
  magmadragon: { update: updateMagmaDragon, draw: drawMagmaDragon },
  tsunami: { update: updateTsunami, draw: drawTsunami },
  orbital: { update: updateOrbital, draw: drawOrbital },
  eclipsemeteor: { update: updateEclipseMeteor, draw: drawEclipseMeteor },
  thunderhammer: { update: updateThunderHammer, draw: drawThunderHammer }
});
