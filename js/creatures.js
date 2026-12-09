'use strict';

/* ============================================================
   시너지 연출용 손그림 생물·물체 (모두 캔버스로 직접 그림, 이모지 없음)
   공통: 원점 = 몸 중심, 오른쪽을 봄. 호출하는 쪽에서 translate/scale 로 위치·방향 지정
   ============================================================ */

const ORANGE_TIGER = { fur: '#ff9800', shade: '#e65100', belly: '#fff3e0', stripe: '#1b1209', line: '#4e2a00', eye: '#ffd600', nose: '#d84315', ear: '#ffcc80' };

/* ---------- 고래 (길이 약 380) ---------- */
function whaleBody(t) {
  const fl = Math.sin(t * 9) * 8;
  const g = ctx.createLinearGradient(0, -80, 0, 80);
  g.addColorStop(0, '#0d47a1'); g.addColorStop(0.55, '#1e88e5'); g.addColorStop(1, '#b3e5fc');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(150, 8); ctx.bezierCurveTo(140, -86, -30, -90, -110, -24); ctx.quadraticCurveTo(-150, -6, -185, -14);
  ctx.lineTo(-232, -58 + fl); ctx.quadraticCurveTo(-205, -4, -232, 48 + fl);
  ctx.lineTo(-180, 12); ctx.bezierCurveTo(-70, 82, 120, 90, 150, 8);
  ctx.fill();
  ctx.strokeStyle = '#e1f5fe'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(138 - i * 6, 20 + i * 12); ctx.quadraticCurveTo(60, 38 + i * 15, -30 - i * 4, 34 + i * 9); ctx.stroke(); }
  ctx.fillStyle = '#1565c0'; ctx.beginPath(); ctx.moveTo(10, 28); ctx.quadraticCurveTo(-30, 112, -72, 108); ctx.quadraticCurveTo(-40, 62, -34, 30); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(88, -14, 9, 0, TAU); ctx.fill();
  ctx.fillStyle = '#0a1030'; ctx.beginPath(); ctx.arc(91, -13, 5, 0, TAU); ctx.fill();
}

/* ---------- 상어 옆모습 (길이 약 330, open: 입 벌림 0~1) ---------- */
function sharkBody(t, open) {
  const sw = Math.sin(t * 11) * 14;
  ctx.save();
  // 꼬리지느러미
  ctx.fillStyle = '#455a64';
  ctx.beginPath(); ctx.moveTo(-120, -4); ctx.quadraticCurveTo(-170, -10 + sw * 0.4, -196 + sw * 0.3, -86 + sw); ctx.quadraticCurveTo(-176, -26, -150, 2);
  ctx.quadraticCurveTo(-178, 34, -190 + sw * 0.3, 78 + sw); ctx.quadraticCurveTo(-160, 24, -118, 8); ctx.closePath(); ctx.fill();
  // 등지느러미
  ctx.beginPath(); ctx.moveTo(-10, -62); ctx.quadraticCurveTo(14, -128, 52, -138); ctx.quadraticCurveTo(44, -96, 62, -56); ctx.closePath(); ctx.fill();
  // 아래턱 (먼저, 몸 뒤)
  ctx.save(); ctx.translate(98, 22); ctx.rotate(open * 0.5);
  ctx.fillStyle = '#eceff1'; ctx.beginPath(); ctx.moveTo(-70, -2); ctx.quadraticCurveTo(10, 30, 92, -4); ctx.lineTo(80, -18); ctx.lineTo(-70, -14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(-40 + i * 18, -14); ctx.lineTo(-34 + i * 18, -32); ctx.lineTo(-28 + i * 18, -14); ctx.fill(); }
  ctx.restore();
  // 몸
  const g = ctx.createLinearGradient(0, -70, 0, 60);
  g.addColorStop(0, '#37474f'); g.addColorStop(0.55, '#607d8b'); g.addColorStop(0.56, '#eceff1'); g.addColorStop(1, '#ffffff');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(172, 12);
  ctx.bezierCurveTo(150, -52, 60, -78, -20, -68); ctx.bezierCurveTo(-80, -58, -110, -26, -126, -4);
  ctx.bezierCurveTo(-110, 14, -80, 44, -20, 52); ctx.bezierCurveTo(50, 60, 130, 50, 172, 12); ctx.closePath(); ctx.fill();
  // 입 안 (윗턱 아래)
  ctx.fillStyle = '#7f0000'; ctx.beginPath(); ctx.moveTo(172, 12); ctx.quadraticCurveTo(110, 18 + open * 18, 60, 12); ctx.lineTo(60, 4); ctx.quadraticCurveTo(110, 8, 172, 12); ctx.fill();
  ctx.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.moveTo(70 + i * 15, 12 + open * 9); ctx.lineTo(76 + i * 15, 12 + open * 9 + 15); ctx.lineTo(82 + i * 15, 12 + open * 9); ctx.fill(); }
  // 아가미 · 눈 · 가슴지느러미
  ctx.strokeStyle = 'rgba(30,45,55,0.7)'; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(32 - i * 12, -24 + i * 1.5); ctx.quadraticCurveTo(26 - i * 12, -4, 34 - i * 12, 18); ctx.stroke(); }
  ctx.fillStyle = '#10171c'; ctx.beginPath(); ctx.arc(112, -22, 9, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff5252'; ctx.beginPath(); ctx.arc(114, -24, 3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#546e7a'; ctx.beginPath(); ctx.moveTo(40, 30); ctx.quadraticCurveTo(10, 90, -44, 108); ctx.quadraticCurveTo(-8, 62, -22, 36); ctx.closePath(); ctx.fill();
  ctx.restore();
}

/* ---------- 동양 용: pts = 머리부터 꼬리까지 이어진 점들 (head = pts[0]) ---------- */
function dragonSerpent(pts, t, fire) {
  const n = pts.length;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = n - 1; i >= 1; i--) {
    const p = pts[i], r = 8 + 26 * Math.sin(Math.min(1, i / 3) * Math.PI / 2) * (1 - (i / n) ** 1.6);
    const q = pts[i - 1], an = Math.atan2(q.y - p.y, q.x - p.x);
    // 등 가시
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath(); ctx.moveTo(p.x + Math.cos(an - 1.6) * r - Math.cos(an) * 6, p.y + Math.sin(an - 1.6) * r - Math.sin(an) * 6);
    ctx.lineTo(p.x + Math.cos(an - 1.6) * (r + 14), p.y + Math.sin(an - 1.6) * (r + 14)); ctx.lineTo(p.x + Math.cos(an - 1.6) * r + Math.cos(an) * 6, p.y + Math.sin(an - 1.6) * r + Math.sin(an) * 6); ctx.fill();
    ctx.fillStyle = i % 2 ? '#d84315' : '#bf360c';
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ffab40'; ctx.beginPath(); ctx.arc(p.x - Math.cos(an - 1.6) * r * 0.4, p.y - Math.sin(an - 1.6) * r * 0.4, r * 0.5, 0, TAU); ctx.fill();
    if (i === 6 || i === 15) { // 발톱 달린 다리
      ctx.strokeStyle = '#bf360c'; ctx.lineWidth = 7;
      for (const s of [-1, 1]) { const lx = p.x + Math.cos(an + s * 1.7) * (r + 22), ly = p.y + Math.sin(an + s * 1.7) * (r + 22); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(lx, ly); ctx.stroke(); ctx.strokeStyle = '#ffe082'; ctx.lineWidth = 3; for (const d of [-0.5, 0, 0.5]) { ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + Math.cos(an + s * 1.7 + d) * 12, ly + Math.sin(an + s * 1.7 + d) * 12); ctx.stroke(); } ctx.strokeStyle = '#bf360c'; ctx.lineWidth = 7; }
    }
  }
  // 머리
  const h = pts[0], nx = pts[1], an = Math.atan2(h.y - nx.y, h.x - nx.x), flip = Math.cos(an) < 0 ? -1 : 1, jaw = fire ? 0.5 : 0.18 + Math.sin(t * 9) * 0.06;
  ctx.translate(h.x, h.y); ctx.rotate(flip < 0 ? an - Math.PI : an); ctx.scale(1, flip < 0 ? -1 : 1);
  // 뿔 · 수염
  ctx.fillStyle = '#fff3c4';
  for (const oy of [-26, -14]) { ctx.beginPath(); ctx.moveTo(-8, oy); ctx.quadraticCurveTo(-40, oy - 30, -80, oy - 24); ctx.lineTo(-30, oy + 6); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = '#ffe082'; ctx.lineWidth = 3;
  for (const dy of [2, 12]) { ctx.beginPath(); ctx.moveTo(60, dy); ctx.quadraticCurveTo(20, dy + 50 + Math.sin(t * 10) * 10, -50, dy + 46); ctx.stroke(); }
  // 아래턱
  ctx.fillStyle = '#8d2a0e'; ctx.save(); ctx.translate(-14, 8); ctx.rotate(jaw);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(74, 2); ctx.lineTo(66, 22); ctx.lineTo(4, 26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(20 + i * 14, 2); ctx.lineTo(26 + i * 14, -10); ctx.lineTo(32 + i * 14, 2); ctx.fill(); }
  ctx.restore();
  // 윗머리
  ctx.fillStyle = '#e64a19';
  ctx.beginPath(); ctx.moveTo(-34, -30); ctx.quadraticCurveTo(10, -44, 70, -20); ctx.lineTo(86, -6); ctx.lineTo(70, 6); ctx.lineTo(0, 8); ctx.lineTo(-34, 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(30 + i * 13, 5); ctx.lineTo(36 + i * 13, 17); ctx.lineTo(42 + i * 13, 5); ctx.fill(); }
  ctx.fillStyle = '#ffff00'; ctx.beginPath(); ctx.ellipse(18, -16, 8, 6, -0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#b71c1c'; ctx.beginPath(); ctx.ellipse(20, -16, 3, 5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4e1a08'; ctx.beginPath(); ctx.arc(76, -10, 3, 0, TAU); ctx.fill();
  if (fire) { // 불꽃 숨결
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) { const d = 90 + i * 28, r = 10 + i * 6; ctx.fillStyle = `rgba(255,${200 - i * 18},40,${0.75 - i * 0.07})`; ctx.beginPath(); ctx.arc(d, 10 + Math.sin(t * 20 + i) * 6, r, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}

/* ---------- 위성 (크기 sc, 안테나 점멸) ---------- */
function satelliteBody(t, sc) {
  ctx.save(); ctx.scale(sc, sc);
  for (const s of [-1, 1]) { // 태양 전지판
    ctx.fillStyle = '#1a3d7c'; ctx.fillRect(s > 0 ? 34 : -130, -22, 96, 44);
    ctx.strokeStyle = '#7fb4ff'; ctx.lineWidth = 1.5; ctx.strokeRect(s > 0 ? 34 : -130, -22, 96, 44);
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo((s > 0 ? 34 : -130) + i * 24, -22); ctx.lineTo((s > 0 ? 34 : -130) + i * 24, 22); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(s > 0 ? 34 : -34, 0); ctx.lineTo(s > 0 ? 28 : -28, 0); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect((s > 0 ? 34 : -130) + 6, -22, 14, 44);
  }
  const g = ctx.createLinearGradient(-34, -34, 34, 34); g.addColorStop(0, '#eceff1'); g.addColorStop(1, '#90a4ae');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-34, -34, 68, 68, 8) : ctx.rect(-34, -34, 68, 68); ctx.fill();
  ctx.fillStyle = '#ffd54f'; ctx.fillRect(-34, -34, 68, 10);
  ctx.fillStyle = '#263238'; ctx.beginPath(); ctx.arc(0, 4, 17, 0, TAU); ctx.fill();
  ctx.fillStyle = Math.sin(t * 12) > 0 ? '#ff1744' : '#5d1020'; ctx.beginPath(); ctx.arc(0, 4, 8, 0, TAU); ctx.fill();
  // 안테나·접시
  ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, -62); ctx.stroke();
  ctx.fillStyle = '#eceff1'; ctx.beginPath(); ctx.ellipse(0, -66, 22, 8, 0, Math.PI, TAU); ctx.fill();
  ctx.restore();
}

/* ---------- 묠니르 (원점 = 망치 머리 중심, 자루가 위로) ---------- */
function mjolnirShape(glow, t) {
  ctx.save();
  ctx.shadowColor = '#40c4ff'; ctx.shadowBlur = 34 * glow;
  // 자루: 가죽 감싼 막대
  const hg = ctx.createLinearGradient(-14, 0, 14, 0); hg.addColorStop(0, '#3e2723'); hg.addColorStop(0.5, '#8d6e63'); hg.addColorStop(1, '#3e2723');
  ctx.fillStyle = hg; ctx.fillRect(-13, -240, 26, 190);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(30,15,10,0.7)'; ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(-13, -62 - i * 14); ctx.lineTo(13, -76 - i * 14); ctx.stroke(); }
  ctx.fillStyle = '#ffd54f'; ctx.fillRect(-16, -248, 32, 14); ctx.fillRect(-16, -62, 32, 10);
  ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, -262, 12, 0, TAU); ctx.stroke(); // 끈 고리
  // 머리: 금속 + 모따기 테두리
  ctx.shadowColor = '#40c4ff'; ctx.shadowBlur = 24 * glow;
  const g = ctx.createLinearGradient(0, -60, 0, 58); g.addColorStop(0, '#eceff1'); g.addColorStop(0.45, '#9fb2bd'); g.addColorStop(1, '#37474f');
  ctx.fillStyle = g; rr(-105, -60, 210, 118, 16); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.fillRect(-105, -60, 30, 118); ctx.fillRect(75, -60, 30, 118); // 양 끝 마구리
  ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 4; ctx.strokeRect(-76, -50, 152, 98);
  ctx.strokeStyle = '#18ffff'; ctx.lineWidth = 5; rr(-105, -60, 210, 118, 16); ctx.stroke();
  // 마구리 장식과 룬 문양
  ctx.fillStyle = '#ffd54f'; for (const sx of [-90, 90]) { ctx.beginPath(); ctx.arc(sx, -36, 4, 0, TAU); ctx.arc(sx, 34, 4, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = 'rgba(40,60,80,0.8)'; ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) { const rx = -54 + i * 36; ctx.beginPath(); ctx.moveTo(rx, -30); ctx.lineTo(rx + 8, -6); ctx.lineTo(rx - 4, -6); ctx.lineTo(rx + 8, 26); ctx.stroke(); }
  // 번개 문양(빛남)
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(255,245,157,${0.55 + 0.35 * Math.sin((t || 0) * 12)})`;
  ctx.beginPath(); ctx.moveTo(10, -42); ctx.lineTo(-22, 4); ctx.lineTo(0, 2); ctx.lineTo(-10, 42); ctx.lineTo(26, -10); ctx.lineTo(4, -8); ctx.closePath(); ctx.fill();
  ctx.restore();
}
