'use strict';

/* ============================================================
   꾸미기 그리기 모음 (데이터는 cosdata.js, 장착 처리는 profile.js)
   모두 보기만 바꾸는 효과 — 게임 계산(난수 포함)에는 관여하지 않음
   ============================================================ */
const fr = v => v - Math.floor(v);
const hsh = i => fr(Math.sin(i * 12.9898 + 4.1) * 43758.5453);
const on = k => k && k !== 'none';
const hue = (off = 0, s = 100, l = 60, a = 1) => `hsla(${(G.time * 90 + off) % 360},${s}%,${l}%,${a})`;
const polyP = (pts, fill, stroke, lw = 1.2) => {
  ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
};
const circ = (x, y, r, fill, stroke, lw = 1) => {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
};
const starPts = (cx, cy, R, r, n = 5, rot = -Math.PI / 2) => {
  const pts = [];
  for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, q = i % 2 ? r : R; pts.push(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }
  return pts;
};
const heartPath = (x, y, s) => {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.7, y - s * 1.2, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.7, y - s * 1.2, x + s * 1.6, y - s * 0.2, x, y + s * 0.9); ctx.closePath();
};
const emojiAt = (ch, x, y, size, rot = 0, alpha = 1) => {
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.globalAlpha *= alpha;
  ctx.font = `${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.fillText(ch, 0, 0); ctx.restore();
};
const vGrad = (x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); return g; };

/* ---------------------------- 머리 장식 (추가분) ---------------------------- */
const HAT2 = {
  hollycrown() {
    polyP([-12,-31,-15,-46,-6,-39,0,-52,6,-39,15,-46,12,-31], '#f9be32', '#723728');
    for (let i = -2; i <= 2; i++) circ(i*5,-33,3,i % 2 ? '#079167' : '#f32648','#fff9d5',0.7);
    polyP(starPts(0,-50,6,3),'#fff9b5','#ffa216');
  },
  tophat() { rr(-15, -34, 33, 4.5, 2); ctx.fillStyle = '#1c1c1c'; ctx.fill(); rr(-9, -53, 22, 20, 2); ctx.fillStyle = '#2a2a2e'; ctx.fill(); ctx.fillStyle = '#c62828'; ctx.fillRect(-9, -39, 22, 4.5); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(-6, -51, 3, 16); },
  beanie() { ctx.fillStyle = '#ef5350'; ctx.beginPath(); ctx.ellipse(1, -30, 14, 12, 0, Math.PI, 0); ctx.fill(); rr(-14, -32, 30, 6, 3); ctx.fillStyle = '#b71c1c'; ctx.fill(); circ(1, -43, 4.5, '#fff', '#bbb'); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(1 + i * 4, -32); ctx.lineTo(1 + i * 3, -40); ctx.stroke(); } },
  chef() { for (const [x, y, r] of [[-6, -43, 7], [8, -43, 7], [1, -48, 8.5]]) circ(x, y, r, '#fff', '#cfd8dc'); rr(-9, -40, 21, 10, 2); ctx.fillStyle = '#fafafa'; ctx.fill(); ctx.strokeStyle = '#cfd8dc'; ctx.stroke(); },
  party() { polyP([-8, -31, 1, -58, 10, -31], '#ab47bc', '#4a148c'); ctx.fillStyle = '#ffeb3b'; for (const [x, y] of [[-2, -42], [3, -38], [0, -49]]) circ(x, y, 1.6, '#ffeb3b'); circ(1, -59, 3.2, '#ff4081'); ctx.strokeStyle = '#69f0ae'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-5, -36); ctx.lineTo(7, -41); ctx.stroke(); },
  bunny() { for (const d of [-1, 1]) { ctx.save(); ctx.translate(1 + d * 6, -31); ctx.rotate(d * (0.18 + Math.sin(G.time * 2 + d) * 0.07)); ctx.fillStyle = '#fafafa'; ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(0, -14, 4.3, 14, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#ff9fb8'; ctx.beginPath(); ctx.ellipse(0, -13, 2, 10, 0, 0, TAU); ctx.fill(); ctx.restore(); } },
  unicorn() { const g = vGrad(0, -31, 2, -60, ['#fff', '#ffc1e3', '#b388ff']); polyP([-4, -31, 1, -62, 6, -31], g, '#7e57c2'); ctx.strokeStyle = 'rgba(126,87,194,0.7)'; ctx.lineWidth = 1; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(-3.4 + i * 0.4, -35 - i * 6); ctx.lineTo(5 - i * 0.7, -38 - i * 6); ctx.stroke(); } ctx.globalCompositeOperation = 'lighter'; const tw = Math.abs(Math.sin(G.time * 4)); circ(1, -63, 4 + tw * 3, `rgba(255,255,200,${0.5 * tw + 0.2})`); },
  viking() { ctx.fillStyle = '#90a4ae'; ctx.beginPath(); ctx.ellipse(1, -29, 15, 13, 0, Math.PI, 0); ctx.fill(); ctx.strokeStyle = '#455a64'; ctx.lineWidth = 1.3; ctx.stroke(); ctx.fillStyle = '#607d8b'; rr(-15, -30.5, 33, 4, 2); ctx.fill(); for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(1 + d * 13, -33); ctx.quadraticCurveTo(1 + d * 24, -36, 1 + d * 21, -52); ctx.quadraticCurveTo(1 + d * 17, -42, 1 + d * 10, -37); ctx.closePath(); ctx.fillStyle = '#fff8e1'; ctx.fill(); ctx.strokeStyle = '#8d6e63'; ctx.stroke(); } },
  ninja() { rr(-13, -33, 31, 5.5, 2); ctx.fillStyle = '#212121'; ctx.fill(); ctx.fillStyle = '#c0c0c0'; rr(-3, -33, 10, 5.5, 1.5); ctx.fill(); const w = Math.sin(G.time * 6) * 3; polyP([-12, -30, -26, -26 + w, -24, -33 + w], '#212121'); polyP([-12, -29, -24, -20 - w, -21, -27 - w], '#2e2e2e'); },
  cowboy() { ctx.fillStyle = '#8d6e63'; ctx.beginPath(); ctx.ellipse(1, -31, 24, 5.2, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 1.2; ctx.stroke(); rr(-10, -46, 22, 16, 5); ctx.fillStyle = '#a1887f'; ctx.fill(); ctx.stroke(); ctx.fillStyle = '#4e342e'; ctx.fillRect(-10, -36, 22, 4); circ(1, -34, 2, '#ffd54f'); },
  propeller() { ctx.fillStyle = '#42a5f5'; ctx.beginPath(); ctx.ellipse(1, -30, 12, 9, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#ef5350'; ctx.beginPath(); ctx.ellipse(1, -30, 12, 9, 0, Math.PI * 1.35, Math.PI * 1.65); ctx.lineTo(1, -30); ctx.fill(); ctx.fillStyle = '#ffd54f'; ctx.fillRect(0, -42, 2, 5); const w = Math.abs(Math.cos(G.time * 18)); ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.ellipse(1, -43, 15 * w + 1, 2.2, 0, 0, TAU); ctx.fill(); circ(1, -43, 2, '#fdd835'); },
  mushroom() { ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.ellipse(1, -29, 18, 15, 0, Math.PI, 0); ctx.fill(); ctx.strokeStyle = '#7f0000'; ctx.lineWidth = 1.3; ctx.stroke(); ctx.fillStyle = '#fff'; for (const [x, y, r] of [[-8, -37, 3], [5, -42, 3.4], [11, -34, 2.4], [-1, -33, 2]]) circ(x, y, r, '#fff'); rr(-18, -30, 38, 3.5, 1.8); ctx.fillStyle = '#ffe0b2'; ctx.fill(); },
  pumpkin() { ctx.fillStyle = '#ef6c00'; ctx.beginPath(); ctx.ellipse(1, -37, 16, 11, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#8f3e00'; ctx.lineWidth = 1.2; ctx.stroke(); for (const x of [-7, 1, 9]) { ctx.beginPath(); ctx.ellipse(1 + (x - 1) * 0.55, -37, 4, 11, 0, 0, TAU); ctx.stroke(); } ctx.fillStyle = '#558b2f'; ctx.fillRect(-0.5, -50, 3, 6); ctx.fillStyle = '#ffee58'; polyP([-6, -39, -2, -39, -4, -42], '#ffee58'); polyP([5, -39, 9, -39, 7, -42], '#ffee58'); polyP([-5, -33, 7, -33, 4, -35, 1, -33, -2, -35], '#ffee58'); },
  bow() { polyP([2, -35, -12, -44, -12, -27], '#ff4081', '#880e4f'); polyP([2, -35, 16, -44, 16, -27], '#ff4081', '#880e4f'); circ(2, -35, 3.6, '#f50057', '#880e4f'); },
  flower() { const cols = ['#ff80ab', '#fff176', '#ce93d8', '#fff', '#ffab91']; for (let i = 0; i < 7; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 7, x = 1 + Math.cos(a) * 14, y = -29 + Math.sin(a) * 9; for (let k = 0; k < 5; k++) circ(x + Math.cos(k * 1.256) * 3, y + Math.sin(k * 1.256) * 3, 2.4, cols[i % 5]); circ(x, y, 1.8, '#ffca28'); } },
  ufo() { const y = -50 + Math.sin(G.time * 2.5) * 3; ctx.save(); ctx.globalCompositeOperation = 'lighter'; polyP([-6, y + 4, 8, y + 4, 14, y + 24, -12, y + 24], `rgba(150,255,200,${0.12 + 0.06 * Math.sin(G.time * 5)})`); ctx.restore(); ctx.fillStyle = 'rgba(128,222,234,0.75)'; ctx.beginPath(); ctx.ellipse(1, y - 3, 8, 7, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#b0bec5'; ctx.strokeStyle = '#455a64'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(1, y, 17, 5.5, 0, 0, TAU); ctx.fill(); ctx.stroke(); for (let i = 0; i < 5; i++) circ(-10 + i * 5.5, y + 1, 1.5, i === Math.floor(G.time * 6) % 5 ? '#fff176' : '#ff7043'); },
  rainbow() { ctx.lineWidth = 2.6; ctx.lineCap = 'butt'; RAINBOW.forEach((c, i) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(1, -30, 24 - i * 2.4, Math.PI, 0); ctx.stroke(); }); for (const x of [-26, 26]) { circ(x, -32, 5, '#fff'); circ(x + (x < 0 ? 4 : -4), -30, 4, '#fff'); } },
  balloon() { const sw = Math.sin(G.time * 2) * 3; ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(6, -30); ctx.quadraticCurveTo(10 + sw, -45, 14 + sw, -58); ctx.stroke(); ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.ellipse(14 + sw, -68, 9, 11, 0.1, 0, TAU); ctx.fill(); ctx.strokeStyle = '#7f0000'; ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.ellipse(11 + sw, -72, 2.2, 4, 0.5, 0, TAU); ctx.fill(); polyP([14 + sw, -57, 11 + sw, -53, 17 + sw, -53], '#b71c1c'); },
  bolt() { ctx.globalCompositeOperation = 'lighter'; circ(1, -40, 14, 'rgba(255,235,59,0.2)'); ctx.globalCompositeOperation = 'source-over'; polyP([6, -52, -5, -39, 1, -39, -3, -29, 9, -43, 3, -43], '#ffee00', '#8d6e00'); },
  royal() { const y = Math.sin(G.time * 3) * 1; polyP([-13, -31, -16, -52, -7, -43, -2, -57, 1, -45, 4, -57, 9, -43, 18, -52, 15, -31], vGrad(0, -57, 0, -31, ['#fff59d', '#ffc400', '#b8860b']), '#6d4c00'); rr(-14, -34, 31, 4, 1.5); ctx.fillStyle = '#ff1744'; ctx.fill(); [[-8, '#00e5ff'], [1, '#ff1744'], [10, '#69f0ae']].forEach(([x, c]) => circ(x, -32, 1.8, c)); ctx.globalCompositeOperation = 'lighter'; for (const [x, yy, ph] of [[-16, -52, 0], [-2, -57, 1.7], [18, -52, 3.1], [4, -57, 4.4]]) { const a = Math.abs(Math.sin(G.time * 3 + ph)); polyP(starPts(x, yy + y, 6 * a + 1, 1, 4), `rgba(255,255,255,${a})`); } },
  blaze() { ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const x = -10 + i * 4.5, ph = G.time * 7 + i * 2.1, h = 17 + 9 * Math.sin(ph) + (i % 3) * 4, sw = Math.sin(ph * 0.7) * 3; const g = ctx.createLinearGradient(0, -30, 0, -30 - h); g.addColorStop(0, 'rgba(255,230,90,0.9)'); g.addColorStop(0.5, 'rgba(255,110,20,0.7)'); g.addColorStop(1, 'rgba(200,30,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 4, -30); ctx.quadraticCurveTo(x - 1 + sw, -30 - h * 0.5, x + sw, -30 - h); ctx.quadraticCurveTo(x + 2 + sw, -30 - h * 0.5, x + 4, -30); ctx.fill(); } },
  storm() { const y = -53; for (const [x, yy, r] of [[-8, y + 3, 8], [4, y - 2, 10], [14, y + 3, 8], [1, y + 5, 9]]) circ(x, yy, r, '#546e7a'); ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.fillRect(-14, y + 8, 32, 3); ctx.strokeStyle = '#4fc3f7'; ctx.lineWidth = 1.3; for (let i = 0; i < 6; i++) { const ph = fr(G.time * 1.6 + i * 0.37), x = -10 + i * 5.2; ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.moveTo(x, y + 12 + ph * 20); ctx.lineTo(x - 1.5, y + 17 + ph * 20); ctx.stroke(); } ctx.globalAlpha = 1; if (fr(G.time * 0.7) < 0.08) polyP([2, y + 10, -3, y + 18, 1, y + 18, -2, y + 27, 6, y + 16, 2, y + 16], '#ffee58'); },
  headphone() { ctx.strokeStyle = '#263238'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.arc(1, -29, 16, Math.PI * 1.02, Math.PI * 1.98); ctx.stroke(); for (const x of [-15, 17]) { rr(x - 3.2, -33, 6.4, 11, 3); ctx.fillStyle = '#00bcd4'; ctx.fill(); ctx.strokeStyle = '#006064'; ctx.lineWidth = 1.2; ctx.stroke(); } ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.3 * Math.sin(G.time * 6)})`; ctx.font = `8px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('♪', 22, -38 - Math.sin(G.time * 3) * 2); },
  dragonhorn() { for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(1 + d * 5, -30); ctx.bezierCurveTo(1 + d * 20, -32, 1 + d * 22, -44, 1 + d * 13, -57); ctx.bezierCurveTo(1 + d * 14, -44, 1 + d * 9, -37, 1 + d * 2, -31); ctx.closePath(); ctx.fillStyle = vGrad(0, -31, 0, -57, ['#26a69a', '#e0f2f1']); ctx.fill(); ctx.strokeStyle = '#004d40'; ctx.lineWidth = 1.2; ctx.stroke(); ctx.strokeStyle = 'rgba(0,77,64,0.5)'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(1 + d * (8 + i * 2.6), -34 - i * 7); ctx.lineTo(1 + d * (13 + i * 2), -33 - i * 7); ctx.stroke(); } } },
  snowman() { circ(1, -36, 9.5, '#fff', '#b0bec5'); circ(1, -48, 7, '#fff', '#b0bec5'); circ(-1.6, -49.5, 1, '#263238'); circ(3.6, -49.5, 1, '#263238'); polyP([2.5, -47.5, 11, -46, 2.5, -45.5], '#ff6d00'); rr(-6, -57, 14, 3, 1); ctx.fillStyle = '#212121'; ctx.fill(); ctx.fillRect(-3, -64, 8, 8); ctx.fillStyle = '#d32f2f'; ctx.fillRect(-3, -59, 8, 2); for (const y of [-38, -34]) circ(1, y, 1.1, '#37474f'); }
};

const _drawHat = drawHat;
drawHat = function (hat) {
  const f = HAT2[hat];
  if (!f) return _drawHat(hat);
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  f(); ctx.restore();
};

/* ---------------------------- 눈 (포탑 앞면) ---------------------------- */
function drawEyes(kind, side) {
  if (!on(kind)) return;
  const t = G.time, ex = [0, 8], ey = -25;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const white = (r = 3.4) => { for (const x of ex) circ(x, ey, r, '#fff', '#263238', 0.9); };
  const pupil = (r = 1.5, ox = 0.8, oy = 0, c = '#111') => { for (const x of ex) circ(x + ox, ey + oy, r, c); };
  if (kind === 'googly') { white(4); const jx = Math.sin(t * 6) * 1.4, jy = Math.cos(t * 7.3) * 1.2; pupil(1.8, jx, jy); }
  else if (kind === 'angry') { white(3.2); pupil(1.4, 1); ctx.strokeStyle = '#7f0000'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-4, ey - 6); ctx.lineTo(3.5, ey - 3); ctx.moveTo(12, ey - 6); ctx.lineTo(4.5, ey - 3); ctx.stroke(); }
  else if (kind === 'cute') { for (const x of ex) { circ(x, ey, 3.9, '#111'); circ(x - 1.1, ey - 1.3, 1.3, '#fff'); circ(x + 1.2, ey + 1, 0.7, '#fff'); } ctx.fillStyle = 'rgba(255,105,140,0.5)'; for (const x of [-4, 12]) { ctx.beginPath(); ctx.ellipse(x, ey + 4.5, 2.5, 1.4, 0, 0, TAU); ctx.fill(); } }
  else if (kind === 'sleepy') { ctx.strokeStyle = '#263238'; ctx.lineWidth = 1.6; for (const x of ex) { ctx.beginPath(); ctx.arc(x, ey - 0.5, 3, 0.15, Math.PI - 0.15); ctx.stroke(); } ctx.fillStyle = '#e1f5fe'; ctx.font = `bold 7px ${FONT}`; ctx.textAlign = 'center'; const k = fr(t * 0.5); ctx.globalAlpha = 1 - k; ctx.fillText('z', 15 + k * 4, ey - 6 - k * 8); }
  else if (kind === 'shades') { rr(-5, ey - 3.6, 18.4, 7, 2.5); ctx.fillStyle = '#111'; ctx.fill(); ctx.strokeStyle = '#555'; ctx.lineWidth = 1; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.2; const g = (t * 12) % 40 - 10; ctx.beginPath(); ctx.moveTo(g - 4, ey + 2.5); ctx.lineTo(g, ey - 2.5); ctx.stroke(); }
  else if (kind === 'cyclops') { rr(-5, ey - 3, 19, 6, 3); ctx.fillStyle = '#1a1a1a'; ctx.fill(); ctx.strokeStyle = '#444'; ctx.stroke(); const x = 4.5 + Math.sin(t * 2.6) * 6.5; ctx.save(); ctx.globalCompositeOperation = 'lighter'; circ(x, ey, 6, 'rgba(255,40,40,0.4)'); circ(x, ey, 2.3, '#ff3030'); ctx.restore(); }
  else if (kind === 'cross') { ctx.strokeStyle = '#111'; ctx.lineWidth = 1.7; for (const x of ex) { ctx.beginPath(); ctx.moveTo(x - 2.5, ey - 2.5); ctx.lineTo(x + 2.5, ey + 2.5); ctx.moveTo(x + 2.5, ey - 2.5); ctx.lineTo(x - 2.5, ey + 2.5); ctx.stroke(); } }
  else if (kind === 'heartey') { const s = 1 + Math.sin(t * 6) * 0.15; ctx.fillStyle = '#ff1744'; for (const x of ex) { heartPath(x, ey, 2.9 * s); ctx.fill(); } }
  else if (kind === 'monocle') { circ(8, ey, 4.6, '#fff', '#ffc400', 1.8); circ(8.8, ey, 1.6, '#111'); circ(0, ey, 3, '#fff', '#263238', 0.9); circ(0.8, ey, 1.4, '#111'); ctx.strokeStyle = '#ffc400'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(8, ey + 4.6); ctx.quadraticCurveTo(11, ey + 9, 6, ey + 12); ctx.stroke(); }
  else if (kind === 'goggles') { ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-6, ey); ctx.lineTo(14, ey); ctx.stroke(); for (const x of ex) { circ(x, ey, 4.2, 'rgba(128,222,234,0.85)', '#ff8f00', 1.8); circ(x - 1, ey - 1.2, 1.1, 'rgba(255,255,255,0.8)'); } }
  else if (kind === 'wink') { circ(0, ey, 3.2, '#fff', '#263238', 0.9); circ(0.8, ey, 1.4, '#111'); ctx.strokeStyle = '#111'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(8, ey + 1, 3, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  else if (kind === 'visor') { rr(-5.5, ey - 3.2, 19.5, 6.4, 2.4); ctx.fillStyle = '#0d2a1a'; ctx.fill(); ctx.strokeStyle = '#37474f'; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = '#00e676'; const sx = -4 + fr(t * 0.9) * 16; ctx.globalAlpha = 0.9; ctx.fillRect(-4.5, ey - 0.6, 17, 1.2); ctx.globalAlpha = 1; ctx.fillStyle = '#b9f6ca'; ctx.fillRect(sx, ey - 2.4, 2, 4.8); }
  else if (kind === 'glow') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (const x of ex) { circ(x, ey, 6 + Math.sin(t * 5) * 1, 'rgba(255,40,0,0.35)'); } ctx.restore(); for (const x of ex) polyP([x - 3.2, ey - 1.6, x + 3.2, ey - 0.4, x - 2, ey + 2.2], '#ff1100', '#fff59d', 0.6); }
  else if (kind === 'starey') { for (const x of ex) polyP(starPts(x, ey, 4.2 + Math.sin(t * 5) * 0.4, 1.8), '#ffe600', '#b8860b', 0.8); }
  else if (kind === 'tear') { white(3); pupil(1.4, 0.4, 0.8); ctx.fillStyle = '#4fc3f7'; for (let i = 0; i < 2; i++) { const k = fr(t * 0.9 + i * 0.5); ctx.globalAlpha = 1 - k; for (const x of [-3, 11]) { ctx.beginPath(); ctx.ellipse(x + (i ? 1 : 0), ey + 4 + k * 10, 1.3, 2, 0, 0, TAU); ctx.fill(); } } }
  ctx.restore();
}

/* ---------------------------- 엠블럼 ---------------------------- */
function drawEmblem(kind, side) {
  if (!on(kind)) return;
  const item = COSMETICS.emblem[kind]; if (!item) return;
  ctx.save(); ctx.translate(-4, -23); ctx.scale(side, 1);
  emojiAt(item.icon, 0, 0, 11);
  ctx.restore();
}

/* ---------------------------- 도색 (몸통·포탑 무늬) ---------------------------- */
function paintClip() {
  ctx.beginPath();
  ctx.moveTo(-21, -9); ctx.lineTo(-17, -19); ctx.lineTo(13, -19); ctx.lineTo(23, -11.5); ctx.lineTo(22, -8.5); ctx.closePath();
  ctx.moveTo(-12, -18.5); ctx.quadraticCurveTo(-12, -31, -3, -31); ctx.lineTo(5, -31); ctx.quadraticCurveTo(13, -31, 14, -18.5); ctx.closePath();
  ctx.clip();
}
function drawPaint(kind, base) {
  if (!on(kind)) return;
  const t = G.time, X0 = -22, X1 = 24, Y0 = -32, Y1 = -8;
  ctx.save(); paintClip();
  const dark = shade(base, -0.45), light = shade(base, 0.5);
  if (kind === 'peppermint') {
    ctx.fillStyle = '#e6344a'; ctx.fillRect(-24,-34,50,30);
    for (let i = -36; i <= 26; i += 12) polyP([i,-34,i+5,-34,i+18,-6,i+13,-6], '#fff4de');
    ctx.fillStyle='#08694e'; ctx.fillRect(-24,-15,50,4);
  }
  else if (kind === 'stripe') { ctx.fillStyle = dark; ctx.globalAlpha = 0.55; for (let x = X0 + 2; x < X1; x += 7) ctx.fillRect(x, Y0, 3.2, 26); }
  else if (kind === 'racing') { ctx.fillStyle = '#fff'; ctx.fillRect(-4, Y0, 5, 26); ctx.fillStyle = '#d50000'; ctx.fillRect(2, Y0, 2.2, 26); ctx.fillRect(-6.2, Y0, 1.6, 26); }
  else if (kind === 'camo') { const cs = ['#4b5320', '#6b5b3a', '#2f3a1f', '#8a8a5a']; for (let i = 0; i < 18; i++) { ctx.fillStyle = cs[i % 4]; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(X0 + hsh(i) * 46, Y0 + hsh(i + 50) * 24, 4 + hsh(i + 9) * 5, 2.5 + hsh(i + 3) * 3, hsh(i) * 3, 0, TAU); ctx.fill(); } }
  else if (kind === 'checker') { ctx.globalAlpha = 0.6; for (let x = 0; x < 12; x++) for (let y = 0; y < 7; y++) if ((x + y) % 2) { ctx.fillStyle = '#111'; ctx.fillRect(X0 + x * 4, Y0 + y * 4, 4, 4); } }
  else if (kind === 'flamep') { for (let i = 0; i < 9; i++) { const x = -20 + i * 5.2, h = 9 + (i % 3) * 3.5; const g = ctx.createLinearGradient(0, -8, 0, -8 - h); g.addColorStop(0, '#ffeb3b'); g.addColorStop(0.55, '#ff6d00'); g.addColorStop(1, '#d50000'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 3, -7); ctx.quadraticCurveTo(x - 1, -8 - h * 0.5, x + 0.5, -8 - h); ctx.quadraticCurveTo(x + 2, -8 - h * 0.4, x + 3, -7); ctx.fill(); } }
  else if (kind === 'tiger') { ctx.fillStyle = 'rgba(255,152,0,0.45)'; ctx.fillRect(X0, Y0, 46, 26); ctx.strokeStyle = '#1a1a1a'; ctx.lineWidth = 2.2; for (let x = -20; x < 24; x += 6.5) { ctx.beginPath(); ctx.moveTo(x, Y0); ctx.quadraticCurveTo(x + 3, -20, x - 1.5, Y1); ctx.stroke(); } }
  else if (kind === 'dots') { ctx.fillStyle = 'rgba(255,255,255,0.7)'; for (let y = 0; y < 5; y++) for (let x = 0; x < 9; x++) circ(X0 + 3 + x * 5.6 + (y % 2) * 2.8, Y0 + 3 + y * 5.6, 1.7, 'rgba(255,255,255,0.7)'); }
  else if (kind === 'hazard') { ctx.fillStyle = '#fdd835'; ctx.fillRect(X0, Y0, 46, 26); ctx.fillStyle = '#111'; for (let x = -30; x < 40; x += 10) { ctx.beginPath(); ctx.moveTo(x, Y1); ctx.lineTo(x + 5, Y1); ctx.lineTo(x + 5 + 24, Y0); ctx.lineTo(x + 24, Y0); ctx.fill(); } ctx.globalAlpha = 0.35; ctx.fillStyle = base; ctx.fillRect(X0, Y0, 46, 26); }
  else if (kind === 'circuit') { ctx.strokeStyle = `rgba(0,229,255,${0.65 + 0.3 * Math.sin(t * 4)})`; ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 0; i < 7; i++) { const x = X0 + 4 + i * 7, y = -29 + (i % 3) * 7; ctx.moveTo(x, y); ctx.lineTo(x + 4, y); ctx.lineTo(x + 4, y + 7); ctx.lineTo(x + 9, y + 7); } ctx.stroke(); ctx.fillStyle = '#00e5ff'; for (let i = 0; i < 7; i++) { ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(t * 3 + i)); ctx.fillRect(X0 + 12 + i * 7 - 1, -22 + (i % 3) * 7 - 1, 2, 2); } }
  else if (kind === 'snowp') { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-18, -19); for (let x = -18; x <= 14; x += 4) ctx.lineTo(x, -19 + (x % 8 === 0 ? 4 : 1.5)); ctx.lineTo(14, -22); ctx.lineTo(-18, -22); ctx.fill(); ctx.beginPath(); ctx.moveTo(-12, -29); ctx.quadraticCurveTo(-3, -34, 5, -31); ctx.lineTo(14, -26); ctx.quadraticCurveTo(0, -25, -12, -26); ctx.fill(); ctx.fillStyle = '#fff'; for (let i = 0; i < 7; i++) circ(X0 + 3 + i * 6.5, -12 + (i % 2) * 3, 1.2, '#fff'); }
  else if (kind === 'hearts') { ctx.fillStyle = 'rgba(255,64,129,0.85)'; for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) { heartPath(X0 + 4 + x * 8 + (y % 2) * 4, Y0 + 5 + y * 9, 2.4); ctx.fill(); } }
  else if (kind === 'waves') { ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.3; for (let y = 0; y < 5; y++) { ctx.beginPath(); for (let x = X0; x <= X1; x += 2) { const yy = Y0 + 3 + y * 5.5 + Math.sin(x * 0.45 + y + t * 2) * 1.6; x === X0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } ctx.stroke(); } }
  else if (kind === 'starsp') { for (let i = 0; i < 9; i++) polyP(starPts(X0 + 4 + hsh(i) * 40, Y0 + 3 + hsh(i + 20) * 22, 3.2, 1.3), '#ffe600'); }
  else if (kind === 'pixel') { const cs = [shade(base, 0.3), shade(base, -0.3), '#fff']; for (let x = 0; x < 16; x++) for (let y = 0; y < 9; y++) { const h = hsh(x * 7 + y * 13 + Math.floor(t * 2) * (hsh(x + y) > 0.85 ? 1 : 0)); if (h > 0.55) { ctx.globalAlpha = 0.7; ctx.fillStyle = cs[Math.floor(h * 10) % 3]; ctx.fillRect(X0 + x * 3, Y0 + y * 3, 3, 3); } } }
  else if (kind === 'leopard') { ctx.fillStyle = 'rgba(255,193,7,0.45)'; ctx.fillRect(X0, Y0, 46, 26); ctx.strokeStyle = '#2b1b0e'; ctx.lineWidth = 1.5; for (let i = 0; i < 12; i++) { const x = X0 + 4 + hsh(i) * 40, y = Y0 + 3 + hsh(i + 31) * 22; ctx.beginPath(); ctx.arc(x, y, 2.6, 0.5, 5.2); ctx.stroke(); } }
  else if (kind === 'zebra') { ctx.fillStyle = '#f5f5f5'; ctx.fillRect(X0, Y0, 46, 26); ctx.fillStyle = '#111'; for (let x = -24; x < 26; x += 6) { ctx.beginPath(); ctx.moveTo(x, Y0); ctx.quadraticCurveTo(x + 4, -20, x, Y1); ctx.lineTo(x + 3.2, Y1); ctx.quadraticCurveTo(x + 7.2, -20, x + 3.2, Y0); ctx.fill(); } }
  else if (kind === 'rainbowp') { const g = ctx.createLinearGradient(X0, 0, X1, 0); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${(t * 80 + i * 55) % 360},95%,58%)`); ctx.globalAlpha = 0.62; ctx.fillStyle = g; ctx.fillRect(X0, Y0, 46, 26); }
  else if (kind === 'gold') { ctx.fillStyle = vGrad(0, Y0, 0, Y1, ['#fff3b0', '#ffc400', '#b8860b', '#ffd54f']); ctx.fillRect(X0, Y0, 46, 26); const gx = ((t * 24) % 80) - 30; ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.moveTo(gx, Y1); ctx.lineTo(gx + 6, Y1); ctx.lineTo(gx + 16, Y0); ctx.lineTo(gx + 10, Y0); ctx.fill(); }
  else if (kind === 'chrome') { ctx.fillStyle = vGrad(0, Y0, 0, Y1, ['#ffffff', '#90a4ae', '#263238', '#b0bec5', '#eceff1']); ctx.fillRect(X0, Y0, 46, 26); const gx = ((t * 30) % 90) - 35; ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.moveTo(gx, Y1); ctx.lineTo(gx + 5, Y1); ctx.lineTo(gx + 15, Y0); ctx.lineTo(gx + 10, Y0); ctx.fill(); }
  else if (kind === 'glitter') { ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(X0, Y0, 46, 26); const fl = Math.floor(t * 8); for (let i = 0; i < 26; i++) { const x = X0 + hsh(i + fl * 0.37) * 46, y = Y0 + hsh(i * 3 + fl * 0.51) * 26; ctx.fillStyle = `hsl(${hsh(i) * 360},100%,80%)`; ctx.globalAlpha = hsh(i + fl) > 0.45 ? 1 : 0.35; ctx.fillRect(x, y, 1.6, 1.6); } }
  else if (kind === 'lava') { ctx.fillStyle = '#2b0a00'; ctx.fillRect(X0, Y0, 46, 26); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const x = X0 + hsh(i) * 46 + Math.sin(t * 0.8 + i) * 3, y = Y0 + hsh(i + 9) * 26 + Math.cos(t * 0.9 + i) * 2; const g = ctx.createRadialGradient(x, y, 0, x, y, 9); g.addColorStop(0, 'rgba(255,200,40,0.95)'); g.addColorStop(0.5, 'rgba(255,90,0,0.6)'); g.addColorStop(1, 'rgba(255,40,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - 9, y - 9, 18, 18); } }
  else if (kind === 'cosmic') { ctx.fillStyle = vGrad(0, Y0, 46, Y1, ['#0b0630', '#2a0a5e', '#0b2a5e']); ctx.fillRect(X0, Y0, 46, 26); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(0 + Math.sin(t * 0.5) * 8, -22, 0, 0, -22, 20); g.addColorStop(0, 'rgba(200,100,255,0.55)'); g.addColorStop(1, 'rgba(100,0,255,0)'); ctx.fillStyle = g; ctx.fillRect(X0, Y0, 46, 26); for (let i = 0; i < 18; i++) { ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.7 * Math.abs(Math.sin(t * 2 + i * 1.7))})`; ctx.fillRect(X0 + hsh(i) * 46, Y0 + hsh(i + 5) * 26, 1.3, 1.3); } }
  else if (kind === 'icep') { ctx.fillStyle = 'rgba(179,229,252,0.55)'; ctx.fillRect(X0, Y0, 46, 26); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.9; ctx.beginPath(); for (let i = 0; i < 6; i++) { const x = X0 + 5 + i * 8, y = Y0 + 4 + (i % 3) * 7; ctx.moveTo(x, y); ctx.lineTo(x + 4, y + 5); ctx.lineTo(x + 1, y + 10); ctx.moveTo(x + 4, y + 5); ctx.lineTo(x + 9, y + 4); } ctx.stroke(); }
  ctx.restore();
}

/* ---------------------------- 포신 (포신 좌표계: x 가 포신 방향) ---------------------------- */
function drawBarrelFx(kind, rc, BL) {
  if (!on(kind)) return;
  const x = 2 + rc, w = BL - 2, y = -3.6, h = 7.2, t = G.time;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const metal = c => { ctx.fillStyle = vGrad(0, y, 0, y + h, c); ctx.fillRect(x, y, w, h); };
  if (kind === 'goldb') metal(['#fff3b0', '#ffc400', '#8d6200']);
  else if (kind === 'silverb') metal(['#ffffff', '#cfd8dc', '#607d8b']);
  else if (kind === 'copper') metal(['#ffd0a8', '#d2691e', '#6d3510']);
  else if (kind === 'rubyb') metal(['#ff8a80', '#e53935', '#6a0000']);
  else if (kind === 'iceb') { metal(['#f0fbff', '#81d4fa', '#0288d1']); ctx.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(x + 12 + i * 11, y); ctx.lineTo(x + 14 + i * 11, y + 3); ctx.lineTo(x + 16 + i * 11, y); ctx.fill(); } }
  else if (kind === 'neonb') { ctx.fillStyle = '#10121a'; ctx.fillRect(x, y, w, h); ctx.strokeStyle = hue(0); ctx.lineWidth = 1.6; ctx.strokeRect(x + 0.8, y + 0.8, w - 1.6, h - 1.6); ctx.fillStyle = hue(120, 100, 70, 0.9); ctx.fillRect(x + 3, -0.5, w - 6, 1); }
  else if (kind === 'candy') { ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#e53935'; for (let i = -2; i < 9; i++) { ctx.beginPath(); ctx.moveTo(x + i * 9, y + h); ctx.lineTo(x + i * 9 + 4.5, y + h); ctx.lineTo(x + i * 9 + 4.5 + 7, y); ctx.lineTo(x + i * 9 + 7, y); ctx.fill(); } }
  else if (kind === 'bamboo') { ctx.fillStyle = vGrad(0, y, 0, y + h, ['#c5e1a5', '#7cb342', '#33691e']); ctx.fillRect(x, y, w, h); ctx.fillStyle = '#33691e'; for (let i = 1; i < 6; i++) ctx.fillRect(x + i * w / 6, y, 1.6, h); }
  else if (kind === 'tigerb') { ctx.fillStyle = '#ff9800'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#1a1a1a'; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(x + 6 + i * 8, y); ctx.lineTo(x + 9 + i * 8, y); ctx.lineTo(x + 6 + i * 8 + 1, y + h); ctx.lineTo(x + 3 + i * 8, y + h); ctx.fill(); } }
  else if (kind === 'flameb') { ctx.fillStyle = vGrad(0, y, 0, y + h, ['#555', '#222', '#000']); ctx.fillRect(x, y, w, h); ctx.fillStyle = '#ff6d00'; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(x + w - i * 9, y + h); ctx.quadraticCurveTo(x + w - i * 9 - 4, y + 1, x + w - i * 9 - 9, y + h); ctx.fill(); } }
  else if (kind === 'rainbowb') { const g = ctx.createLinearGradient(x, 0, x + w, 0); for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${(t * 90 + i * 55) % 360},95%,60%)`); ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(x, y + 0.8, w, 1.4); }
  else if (kind === 'galaxyb') { ctx.fillStyle = vGrad(x, 0, x + w, 0, ['#1b0a45', '#3a0a7a', '#0a2a6a']); ctx.fillRect(x, y, w, h); for (let i = 0; i < 12; i++) { ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.7 * Math.abs(Math.sin(t * 2.5 + i * 2))})`; ctx.fillRect(x + hsh(i) * w, y + hsh(i + 7) * h, 1.2, 1.2); } }
  else if (kind === 'hazardb') { ctx.fillStyle = '#fdd835'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#111'; for (let i = -2; i < 9; i++) { ctx.beginPath(); ctx.moveTo(x + i * 10, y + h); ctx.lineTo(x + i * 10 + 5, y + h); ctx.lineTo(x + i * 10 + 5 + 7, y); ctx.lineTo(x + i * 10 + 7, y); ctx.fill(); } }
  else if (kind === 'pinkb') { ctx.fillStyle = '#ff80ab'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#fff'; for (let i = 0; i < 9; i++) circ(x + 5 + i * 8.5, y + 1.9 + (i % 2) * 3.3, 1.2, '#fff'); }
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(4 + rc, -2.9, BL - 16, 1.2);
  if (kind === 'flameb' || kind === 'neonb') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const tip = BL + rc + 2; const c = kind === 'neonb' ? hue(0, 100, 60, 0.5) : 'rgba(255,120,20,0.55)'; circ(tip, 0, 7 + Math.sin(t * 9) * 1.5, c); ctx.restore(); }
}

/* ---------------------------- 바퀴 · 언더글로우 (탱크 좌표계) ---------------------------- */
function drawWheelFx(kind, p) {
  if (!on(kind)) return;
  const t = G.time;
  if (kind.startsWith('glow')) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const col = kind === 'glowb' ? [60, 160, 255] : kind === 'glowp' ? [255, 70, 170] : kind === 'glowg' ? [60, 255, 130] : null;
    const rgb = col || (() => { const h = (t * 90) % 360; return [h]; })();
    const mk = a => col ? `rgba(${col[0]},${col[1]},${col[2]},${a})` : `hsla(${rgb[0]},100%,60%,${a})`;
    const g = ctx.createRadialGradient(0, 4, 2, 0, 4, 38); g.addColorStop(0, mk(0.8)); g.addColorStop(1, mk(0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 4, 40, 10 + Math.sin(t * 4) * 1.2, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = mk(0.9); rr(-23, -0.5, 46, 2.4, 1.2); ctx.fill();
    ctx.restore(); return;
  }
  const EMO = { pizzaw: '🍕', cookie: '🍪', ball: '⚽', donut: '🍩', sun: '🌞' };
  for (const wx of [-19.5, -10, 0, 10, 19.5]) {
    const wr = Math.abs(wx) > 15 ? 4.9 : 4;
    ctx.save(); ctx.translate(wx, -5.5); ctx.rotate(p.wheel);
    if (EMO[kind]) { emojiAt(EMO[kind], 0, 0, wr * 2.5); }
    else if (kind === 'goldw') { circ(0, 0, wr, '#ffd600', '#8d6200', 1.2); circ(0, 0, 1.4, '#fff8e1'); }
    else if (kind === 'neonw') { ctx.globalCompositeOperation = 'lighter'; circ(0, 0, wr + 1.5, 'rgba(0,0,0,0)', hue(wx * 6, 100, 60, 0.4), 3); circ(0, 0, wr, '#111', hue(wx * 6), 1.5); circ(0, 0, 1.2, hue(wx * 6 + 60)); }
    else if (kind === 'redw') { circ(0, 0, wr, '#2a2c33', '#ff1744', 1.8); circ(0, 0, 1.5, '#ff8a80'); ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-wr, 0); ctx.lineTo(wr, 0); ctx.moveTo(0, -wr); ctx.lineTo(0, wr); ctx.stroke(); }
    else if (kind === 'bluew') { circ(0, 0, wr, '#2a2c33', '#2979ff', 1.8); circ(0, 0, 1.5, '#82b1ff'); ctx.strokeStyle = '#2979ff'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-wr, 0); ctx.lineTo(wr, 0); ctx.moveTo(0, -wr); ctx.lineTo(0, wr); ctx.stroke(); }
    else if (kind === 'floraw') { const cs = ['#ff80ab', '#fff176', '#ce93d8']; for (let k = 0; k < 5; k++) circ(Math.cos(k * 1.2566) * wr * 0.55, Math.sin(k * 1.2566) * wr * 0.55, wr * 0.48, cs[(k + (wx > 0 ? 1 : 0)) % 3]); circ(0, 0, wr * 0.35, '#ffca28'); }
    else if (kind === 'gear') { ctx.fillStyle = '#9e9e9e'; ctx.beginPath(); for (let k = 0; k < 16; k++) { const a = k * TAU / 16, r = k % 2 ? wr - 0.6 : wr + 1.2; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#37474f'; ctx.lineWidth = 0.8; ctx.stroke(); circ(0, 0, 1.6, '#263238'); }
    ctx.restore();
  }
}

/* ---------------------------- 망토 · 날개 · 이펙트 (몸통 뒤) ---------------------------- */
function drawCape(kind, side) {
  const t = G.time, d = -side, ax = d * 4, L = 27;
  const w1 = Math.sin(t * 4) * 3, w2 = Math.sin(t * 4 + 1.2) * 4, w3 = Math.sin(t * 4 + 2.2) * 5;
  ctx.save(); ctx.lineJoin = 'round';
  const body = (fill, stroke, wide = 1) => {
    ctx.beginPath(); ctx.moveTo(ax, -29);
    ctx.bezierCurveTo(ax + d * 13, -29 + w1, ax + d * (L - 8), -25 + w2, ax + d * L, -16 + w3);
    ctx.lineTo(ax + d * (L - 3), -3 + w3 * 0.6 * wide);
    ctx.bezierCurveTo(ax + d * 14, -6 + w2 * 0.5, ax + d * 6, -10, ax, -14);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.2; ctx.stroke(); }
  };
  const gr = c => vGrad(ax, -29, ax + d * L, -4, c);
  if (kind === 'redcape') body(gr(['#ff5252', '#b71c1c']), '#5a0a0a');
  else if (kind === 'bluecape') body(gr(['#448aff', '#0d2a8a']), '#07185a');
  else if (kind === 'blackcape') { body(gr(['#37374a', '#0a0a12']), '#000'); ctx.strokeStyle = '#b71c1c'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ax + d * 3, -13); ctx.bezierCurveTo(ax + d * 12, -16 + w2 * 0.4, ax + d * 20, -10, ax + d * (L - 3), -3 + w3 * 0.6); ctx.stroke(); }
  else if (kind === 'royalcape') { body(gr(['#c62828', '#7b0d0d']), '#ffd600'); ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { circ(ax + d * (6 + i * 4.3), -9 - i * 0.6 + w2 * 0.1 * i, 1.6, '#fff'); } ctx.strokeStyle = '#ffd600'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ax, -29); ctx.bezierCurveTo(ax + d * 13, -29 + w1, ax + d * (L - 8), -25 + w2, ax + d * L, -16 + w3); ctx.stroke(); }
  else if (kind === 'scarf') { ctx.fillStyle = '#e53935'; rr(-9, -30, 18, 5, 2.5); ctx.fill(); for (const [k, c] of [[0, '#e53935'], [1, '#c62828']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(d * 6, -27 + k * 2); ctx.quadraticCurveTo(d * (16 + k * 4), -24 + w1 + k * 3, d * (24 + k * 3), -20 + w3 + k * 6); ctx.lineTo(d * (24 + k * 3), -16 + w3 + k * 6); ctx.quadraticCurveTo(d * (16 + k * 4), -20 + w1 + k * 3, d * 6, -23 + k * 2); ctx.fill(); } ctx.fillStyle = '#fff'; for (let i = 0; i < 3; i++) ctx.fillRect(d * (12 + i * 4) - 1, -25 + w1 * 0.5 + i * 0.4, 1.6, 3); }
  else if (kind === 'pinkribbon') { for (const k of [0, 1]) { ctx.fillStyle = k ? '#f06292' : '#ff80ab'; ctx.beginPath(); ctx.moveTo(d * 4, -26); ctx.quadraticCurveTo(d * 14, -22 + w1 + k * 5, d * (20 - k * 3), -12 + w3 + k * 8); ctx.lineTo(d * (17 - k * 3), -12 + w3 + k * 8); ctx.quadraticCurveTo(d * 11, -20 + w1, d * 2, -24); ctx.fill(); } polyP([d * 4, -28, d * -4, -34, d * -4, -22], '#ff4081', '#880e4f'); circ(d * 4, -28, 2.6, '#f50057'); }
  else if (kind === 'rainbowscarf') { for (let i = 0; i < 6; i++) { ctx.strokeStyle = RAINBOW[i]; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(d * 4, -28 + i * 1.6); ctx.bezierCurveTo(d * 14, -28 + i * 1.6 + w1, d * 22, -22 + i * 1.6 + w2, d * (32 + i), -15 + i * 1.8 + w3); ctx.stroke(); } }
  else if (kind === 'flamecape') { ctx.globalCompositeOperation = 'lighter'; body(vGrad(ax, -29, ax + d * L, -4, ['rgba(255,235,90,0.9)', 'rgba(255,110,20,0.7)', 'rgba(200,20,0,0.2)']), null, 1.4); for (let i = 0; i < 4; i++) { const k = fr(t * 1.4 + i * 0.25); ctx.fillStyle = `rgba(255,${160 + i * 20},40,${1 - k})`; ctx.fillRect(ax + d * (10 + i * 5) + Math.sin(t * 5 + i) * 2, -16 - k * 22, 2, 2); } }
  else if (kind === 'starcape') { body(gr(['#2a1c7a', '#08052a']), '#7c4dff'); for (let i = 0; i < 6; i++) { const a = Math.abs(Math.sin(t * 3 + i * 1.9)); ctx.fillStyle = `rgba(255,255,200,${a})`; polyP(starPts(ax + d * (5 + hsh(i) * 18), -22 + hsh(i + 4) * 14 + w2 * 0.15, 2.4, 0.8, 4), `rgba(255,255,200,${a})`); } }
  else if (kind === 'ghostcape') { ctx.globalAlpha = 0.65; body(gr(['#ffffff', '#b3e5fc']), 'rgba(255,255,255,0.7)', 1.3); ctx.globalAlpha = 1; }
  ctx.restore();
}

function drawWings2(kind, t) {
  const flap = Math.sin(t * 3.2) * 0.16;
  ctx.save(); ctx.lineJoin = 'round';
  for (const d of [-1, 1]) {
    ctx.save(); ctx.translate(d * 4, -24); ctx.scale(d, 1); ctx.rotate(-flap);
    if (kind === 'fairy') {
      ctx.globalCompositeOperation = 'lighter';
      for (const [rot, rx, ry, c] of [[-0.9, 26, 11, '200,170,255'], [-0.25, 22, 9, '170,230,255'], [0.7, 14, 7, '255,190,230']]) { ctx.save(); ctx.rotate(rot); const g = ctx.createLinearGradient(0, 0, rx * 2, 0); g.addColorStop(0, `rgba(${c},0.55)`); g.addColorStop(1, `rgba(${c},0.12)`); ctx.fillStyle = g; ctx.strokeStyle = `rgba(${c},0.9)`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(rx, 0, rx, ry, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(rx * 2 - 4, 0); ctx.stroke(); ctx.restore(); }
    } else if (kind === 'crystal' || kind === 'icew') {
      const ice = kind === 'icew';
      for (let i = 0; i < 5; i++) { ctx.save(); ctx.rotate(-0.2 - i * 0.28); const len = 46 - i * 5; polyP([2, -2.4, len, 0, 2, 2.4], vGrad(0, 0, len, 0, ice ? ['#ffffff', '#81d4fa'] : ['#80deea', '#b388ff']), ice ? '#0288d1' : '#4a148c', 1); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = `rgba(255,255,255,${0.15 + 0.35 * Math.abs(Math.sin(t * 3 + i))})`; ctx.fillRect(6, -0.6, len - 12, 1.2); ctx.restore(); }
    } else if (kind === 'rainboww') {
      for (let i = 0; i < 7; i++) { ctx.save(); ctx.rotate(-0.1 - i * 0.2); const len = 42 - i * 2.4; ctx.fillStyle = RAINBOW[i]; ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.ellipse(len / 2 + 3, 0, len / 2, 4.2, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore(); }
    } else if (kind === 'steam') {
      for (let i = 0; i < 4; i++) { ctx.save(); ctx.rotate(-0.2 - i * 0.28); const len = 42 - i * 3.5; ctx.fillStyle = i % 2 ? '#b8860b' : '#d4a017'; ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 1.2; polyP([2, -3.4, len, -1.5, len + 4, 0, len, 1.5, 2, 3.4], ctx.fillStyle, '#4e342e'); circ(len * 0.5, 0, 1.2, '#4e342e'); ctx.restore(); }
      ctx.save(); ctx.translate(14, -14); ctx.rotate(t * 1.5); ctx.fillStyle = '#795548'; ctx.beginPath(); for (let k = 0; k < 12; k++) { const a = k * TAU / 12, r = k % 2 ? 4 : 6; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); circ(0, 0, 1.6, '#3e2723'); ctx.restore();
    } else if (kind === 'leaf') {
      for (let i = 0; i < 5; i++) { ctx.save(); ctx.rotate(-0.15 - i * 0.3); const len = 38 - i * 3; ctx.fillStyle = vGrad(0, 0, len, 0, ['#aed581', '#388e3c']); ctx.strokeStyle = '#1b5e20'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(2, 0); ctx.quadraticCurveTo(len * 0.5, -9, len + 4, 0); ctx.quadraticCurveTo(len * 0.5, 9, 2, 0); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(len, 0); ctx.stroke(); ctx.restore(); }
    } else if (kind === 'jet') {
      rr(2, -6, 17, 12, 3); ctx.fillStyle = '#78909c'; ctx.fill(); ctx.strokeStyle = '#263238'; ctx.lineWidth = 1.3; ctx.stroke(); rr(15, -4, 7, 8, 2); ctx.fillStyle = '#455a64'; ctx.fill(); ctx.fillStyle = '#ff5252'; ctx.fillRect(5, -3, 8, 1.6);
      ctx.globalCompositeOperation = 'lighter'; const h = 16 + Math.sin(t * 30) * 3; const g = ctx.createLinearGradient(22, 0, 22 + h, 0); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.4, 'rgba(80,180,255,0.8)'); g.addColorStop(1, 'rgba(40,60,255,0)'); ctx.fillStyle = g; polyP([22, -3.5, 22 + h, 0, 22, 3.5], g);
    } else if (kind === 'dragonw') {
      ctx.fillStyle = '#7b1fa2'; ctx.strokeStyle = '#2a0a3a'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(8, -40); ctx.quadraticCurveTo(22, -26, 24, -38); ctx.quadraticCurveTo(32, -22, 40, -26); ctx.quadraticCurveTo(38, -10, 46, -6); ctx.quadraticCurveTo(28, 2, 24, 12); ctx.quadraticCurveTo(14, 4, 8, 14); ctx.quadraticCurveTo(4, 6, 0, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#ff8f00'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(8, -39); ctx.moveTo(3, 1); ctx.lineTo(24, -37); ctx.moveTo(4, 2); ctx.lineTo(45, -7); ctx.stroke();
    } else if (kind === 'neonw') {
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 4; k++) { ctx.save(); ctx.rotate(-0.15 - k * 0.3); ctx.strokeStyle = hue(k * 40, 100, 65, 0.95); ctx.lineWidth = 1.8; const len = 44 - k * 5; ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(len, -2); ctx.lineTo(len + 3, 0); ctx.lineTo(len, 2); ctx.closePath(); ctx.stroke(); ctx.strokeStyle = hue(k * 40, 100, 60, 0.25); ctx.lineWidth = 5; ctx.stroke(); ctx.restore(); }
    } else if (kind === 'bone') {
      ctx.strokeStyle = '#eee8d5'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(10, -26, 26, -34); ctx.stroke(); for (let i = 0; i < 4; i++) { const a = -0.2 - i * 0.3; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(8 + i * 4, -12 - i * 4); ctx.quadraticCurveTo(24 - i * 3, -10 - i * 3, 34 - i * 4, 4 - i * 7); ctx.stroke(); ctx.fillStyle = '#eee8d5'; circ(34 - i * 4, 4 - i * 7, 1.8, '#eee8d5'); }
    } else if (kind === 'cloudw') {
      for (const [x, y, r] of [[8, -2, 8], [18, -9, 9], [28, -6, 8], [20, 1, 7], [10, 6, 6]]) circ(x, y + Math.sin(t * 2 + x) * 1, r, 'rgba(255,255,255,0.92)', 'rgba(176,190,197,0.7)', 1);
    } else if (kind === 'shadoww') {
      ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { ctx.save(); ctx.rotate(-0.1 - i * 0.24); const len = 42 - i * 3 + Math.sin(t * 4 + i) * 3; const g = ctx.createLinearGradient(0, 0, len, 0); g.addColorStop(0, 'rgba(90,30,160,0.7)'); g.addColorStop(1, 'rgba(20,0,60,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(len / 2 + 3, 0, len / 2, 5, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawAura2(kind, t) {
  ctx.save(); ctx.translate(0, -16);
  const glow = (r, c, a) => { const g = ctx.createRadialGradient(0, 0, 3, 0, 0, r); g.addColorStop(0, c.replace('A', a)); g.addColorStop(1, c.replace('A', 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); };
  const rise = (n, fn, spd = 0.5) => { for (let i = 0; i < n; i++) { const k = fr(t * spd + i / n + hsh(i) * 0.3); fn(i, k, -40 + hsh(i + 3) * 80); } };
  if (kind === 'hearts') { glow(50, 'rgba(255,80,150,A)', 0.35); rise(9, (i, k, x) => { ctx.globalAlpha = Math.sin(k * Math.PI); ctx.fillStyle = i % 2 ? '#ff4081' : '#ff80ab'; heartPath(x * 0.8 + Math.sin(k * 6 + i) * 4, 18 - k * 66, 3 + hsh(i) * 2); ctx.fill(); }); }
  else if (kind === 'snowa') { glow(56, 'rgba(180,225,255,A)', 0.3); rise(22, (i, k, x) => { ctx.globalAlpha = Math.sin(k * Math.PI); ctx.fillStyle = '#fff'; circ(x + Math.sin(k * 8 + i) * 5, -42 + k * 64, 1 + hsh(i) * 1.6, '#fff'); }, 0.35); }
  else if (kind === 'sakura') { rise(14, (i, k, x) => { ctx.globalAlpha = Math.sin(k * Math.PI); ctx.save(); ctx.translate(x + Math.sin(k * 5 + i) * 10, -40 + k * 62); ctx.rotate(k * 9 + i); ctx.fillStyle = i % 3 ? '#ffc1d6' : '#ff8fb5'; ctx.beginPath(); ctx.ellipse(0, 0, 3.4, 1.8, 0, 0, TAU); ctx.fill(); ctx.restore(); }, 0.3); }
  else if (kind === 'thunder') { ctx.globalCompositeOperation = 'lighter'; glow(50, 'rgba(120,180,255,A)', 0.3); const sd = Math.floor(t * 9); for (let b = 0; b < 3; b++) { if (hsh(sd + b * 5) < 0.35) continue; const a0 = hsh(sd * 3 + b) * TAU; ctx.strokeStyle = 'rgba(200,230,255,0.95)'; ctx.lineWidth = 1.5; ctx.beginPath(); let x = Math.cos(a0) * 14, y = Math.sin(a0) * 10; ctx.moveTo(x, y); for (let k = 1; k <= 5; k++) { x = Math.cos(a0) * (14 + k * 10) + (hsh(sd + b + k * 9) - 0.5) * 10; y = Math.sin(a0) * (10 + k * 8) + (hsh(sd + b + k * 4) - 0.5) * 10; ctx.lineTo(x, y); } ctx.stroke(); } }
  else if (kind === 'bubblea') { rise(12, (i, k, x) => { ctx.globalAlpha = 0.9 * Math.sin(k * Math.PI); circ(x * 0.85 + Math.sin(k * 7 + i) * 4, 18 - k * 60, 2 + hsh(i) * 4.5, 'rgba(180,230,255,0.15)', 'rgba(220,245,255,0.9)', 1); }, 0.4); }
  else if (kind === 'matrix') { ctx.font = `bold 7px monospace`; ctx.textAlign = 'center'; for (let c = 0; c < 9; c++) { const x = -36 + c * 9; for (let r = 0; r < 6; r++) { const k = fr(t * (0.7 + hsh(c) * 0.5) + hsh(c + 7) - r * 0.07); ctx.globalAlpha = (1 - r / 6) * 0.9 * (k < 0.9 ? 1 : 0); ctx.fillStyle = r ? '#00e676' : '#e8ffe8'; ctx.fillText(hsh(c * 9 + r + Math.floor(t * 5)) > 0.5 ? '1' : '0', x, -34 + k * 62 - r * 7); } } }
  else if (kind === 'shadowa') { for (let i = 0; i < 7; i++) { const a = t * (0.5 + hsh(i) * 0.4) + i * 0.9, x = Math.cos(a) * 30, y = Math.sin(a * 1.3) * 16 + 4; const g = ctx.createRadialGradient(x, y, 0, x, y, 20); g.addColorStop(0, 'rgba(20,0,40,0.55)'); g.addColorStop(1, 'rgba(20,0,40,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 20, 0, TAU); ctx.fill(); } ctx.globalCompositeOperation = 'lighter'; glow(44, 'rgba(160,40,255,A)', 0.22); }
  else if (kind === 'circle') { ctx.globalCompositeOperation = 'lighter'; ctx.translate(0, 21); ctx.scale(1, 0.24); for (const [r, w, a] of [[50, 2.4, 0.9], [38, 1.4, 0.6]]) { ctx.strokeStyle = hue(a * 80, 100, 65, a); ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); } ctx.rotate(t * 0.8); ctx.strokeStyle = hue(120, 100, 70, 0.85); ctx.lineWidth = 1.6; polyP(starPts(0, 0, 44, 18, 6, 0), null, hue(120, 100, 70, 0.85), 1.6); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; circ(Math.cos(a) * 44, Math.sin(a) * 44, 2.2, hue(i * 40)); } }
  else if (kind === 'sparkle') { ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 14; i++) { const k = Math.abs(Math.sin(t * 2.2 + i * 1.7)); const x = -38 + hsh(i) * 76, y = -34 + hsh(i + 8) * 62; polyP(starPts(x, y, 1 + 5 * k, 0.5, 4), `rgba(255,${230 - i * 6},255,${k})`); } }
  else if (kind === 'waterdrop') { glow(48, 'rgba(60,160,255,A)', 0.22); rise(14, (i, k, x) => { ctx.globalAlpha = Math.sin(k * Math.PI); ctx.fillStyle = '#4fc3f7'; const y = -40 + k * k * 62; ctx.beginPath(); ctx.moveTo(x * 0.9, y - 4); ctx.quadraticCurveTo(x * 0.9 + 3, y + 1, x * 0.9, y + 3); ctx.quadraticCurveTo(x * 0.9 - 3, y + 1, x * 0.9, y - 4); ctx.fill(); }, 0.5); }
  else if (kind === 'leaves') { rise(12, (i, k, x) => { ctx.globalAlpha = Math.sin(k * Math.PI); ctx.save(); ctx.translate(x + Math.sin(k * 6 + i) * 9, -40 + k * 62); ctx.rotate(Math.sin(k * 7 + i) * 1.2); ctx.fillStyle = ['#ef6c00', '#c62828', '#f9a825', '#8d6e63'][i % 4]; ctx.beginPath(); ctx.ellipse(0, 0, 4.2, 2.2, 0, 0, TAU); ctx.fill(); ctx.restore(); }, 0.28); }
  else if (kind === 'rainbowring') { ctx.globalCompositeOperation = 'lighter'; RAINBOW.forEach((c, i) => { ctx.strokeStyle = c; ctx.globalAlpha = 0.75; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(0, 4, 46 - i * 2.6, 16 - i * 1, Math.sin(t * 0.8) * 0.08, 0, TAU); ctx.stroke(); }); }
  else if (kind === 'holy') { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createLinearGradient(0, -90, 0, 24); g.addColorStop(0, 'rgba(255,250,200,0)'); g.addColorStop(0.6, `rgba(255,245,190,${0.28 + 0.08 * Math.sin(t * 3)})`); g.addColorStop(1, 'rgba(255,255,255,0.5)'); ctx.fillStyle = g; ctx.fillRect(-26, -90, 52, 114); glow(40, 'rgba(255,250,210,A)', 0.6); rise(7, (i, k, x) => { ctx.globalAlpha = Math.sin(k * Math.PI); ctx.save(); ctx.translate(x * 0.5, -50 + k * 70); ctx.rotate(Math.sin(k * 6 + i)); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 0, 4, 1.4, 0, 0, TAU); ctx.fill(); ctx.restore(); }, 0.3); }
  else if (kind === 'inferno') { ctx.globalCompositeOperation = 'lighter'; glow(64, 'rgba(255,60,0,A)', 0.5 + 0.1 * Math.sin(t * 6)); for (let i = 0; i < 14; i++) { const x = -42 + i * 6.4, ph = t * 6 + i * 1.7, h = 34 + 18 * Math.sin(ph) + (i % 4) * 7, sw = Math.sin(ph * 0.7) * 5; const g = ctx.createLinearGradient(0, 18, 0, 18 - h); g.addColorStop(0, 'rgba(255,240,120,0.85)'); g.addColorStop(0.4, 'rgba(255,90,0,0.7)'); g.addColorStop(1, 'rgba(140,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 7, 18); ctx.quadraticCurveTo(x - 2 + sw, 18 - h * 0.55, x + sw, 18 - h); ctx.quadraticCurveTo(x + 3 + sw, 18 - h * 0.5, x + 7, 18); ctx.fill(); } rise(10, (i, k, x) => { ctx.globalAlpha = 1 - k; ctx.fillStyle = '#ffab40'; ctx.fillRect(x, 10 - k * 70, 2, 2); }, 0.6); }
  ctx.restore();
}

const _drawTankFx = drawTankFx;
drawTankFx = function (cos, color, side = 1) {
  if (!cos) return;
  const t = G.time;
  if (on(cos.cape)) drawCape(cos.cape, side);
  _drawTankFx(cos, color);
  if (on(cos.wings) && !['angel', 'demon', 'butterfly', 'mech', 'phoenix'].includes(cos.wings)) drawWings2(cos.wings, t);
  if (on(cos.aura) && !['glow', 'rays', 'neon', 'flame', 'galaxy'].includes(cos.aura)) drawAura2(cos.aura, t);
};

/* ---------------------------- 펫 (탱크 옆을 따라다님) ---------------------------- */
const PET_ORBIT = new Set(['ufo', 'bee', 'butterfly', 'orb', 'bat', 'star', 'fairy', 'angel', 'balloon', 'phoenix', 'ghost', 'dragon']);
const PET_GLOW = { orb: '170,120,255', star: '255,230,120', fairy: '255,190,255', angel: '255,250,200', phoenix: '255,140,40', ghost: '200,230,255', ufo: '120,255,200' };
function drawPet(kind, side) {
  if (!on(kind)) return;
  if (kind === 'fawn') {
    ctx.save(); ctx.translate(-side * 41, -13 + 2 * Math.sin(G.time * 5)); ctx.scale(side * 0.32, 0.32);
    drawReindeer(G.time); ctx.restore(); return;
  }
  const item = COSMETICS.pet[kind]; if (!item) return;
  const t = G.time;
  let x, y, flip = side;
  if (PET_ORBIT.has(kind)) {
    const a = t * 1.5; x = Math.cos(a) * 36; y = -44 + Math.sin(a * 1.7) * 9; flip = Math.sin(a) > 0 ? 1 : -1;
    if (kind === 'balloon') { x = -side * 34 + Math.sin(t * 1.3) * 3; y = -58 + Math.sin(t * 2) * 4; }
    if (kind === 'ufo') y -= 6 + Math.sin(t * 5) * 2;
  } else { x = -side * 36; y = -6 - Math.abs(Math.sin(t * 5)) * 3; }
  ctx.save();
  if (PET_GLOW[kind]) { ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, 1, x, y, 18); g.addColorStop(0, `rgba(${PET_GLOW[kind]},0.55)`); g.addColorStop(1, `rgba(${PET_GLOW[kind]},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 18, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
  if (!PET_ORBIT.has(kind)) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(x, 3, 8, 2.2, 0, 0, TAU); ctx.fill(); }
  ctx.translate(x, y); ctx.scale(-flip, 1);
  if (kind === 'balloon') { ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(side * 2, 40); ctx.stroke(); }
  ctx.font = `20px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.fillText(item.icon, 0, 0);
  ctx.restore();
}

/* ---------------------------- 포탄 궤적 (추가분) ---------------------------- */
const TRAIL_PREVIEW = { yuletide: '#ffe558', heart: '#ff4081', snow: '#e1f5fe', sakura: '#ffc1d6', lightning: '#80d8ff', coin: '#ffd600', music: '#b388ff', confetti: '#ff9100', toxic: '#aeea00', pixel: '#00e676', galaxy: '#7c4dff', ember: '#ff9100', ink: '#455a64', leaf: '#8bc34a', skull: '#eceff1', shadow: '#4a148c' };
const COS_CONFETTI = ['#ff1744', '#ffea00', '#00e676', '#00b0ff', '#d500f9', '#ff9100'];
const _customTrail = customTrail;
customTrail = function (s, emit = P) {
  if (s.owner.cos?.clan?.lv>=15 && fxLevel()>0 && !s.isLava) {
    emit(s.x,s.y,0,0,{life:0.35,size:2.5,color:Math.floor(s.age*25)%2?'#68ffe4':'#ffd367',grav:0,kind:'spark'});
  }
  const kind = s.owner.cos && s.owner.cos.trail;
  if (!kind || !TRAIL_PREVIEW[kind] || s.isLava) return _customTrail(s, emit);
  const x = s.x + fxRand(-2, 2), y = s.y + fxRand(-2, 2);
  const emo = (ch, n = 0.35) => { if (Math.random() < n) emit(x, y, fxRand(-30, 30), fxRand(-40, 5), { life: fxRand(0.6, 1), size: fxRand(4, 6), kind: 'emoji', ch, grav: 0.15 }); };
  if (kind === 'yuletide') emo(['🎄','⭐','🎁'][Math.floor(s.age * 15) % 3], 0.55);
  else if (kind === 'heart') emo('💖', 0.5);
  else if (kind === 'snow') { emo('❄️', 0.4); emit(x, y, fxRand(-20, 20), fxRand(-10, 25), { life: fxRand(0.5, 0.9), size: fxRand(1.6, 3), color: '#fff', grav: 0.1 }); }
  else if (kind === 'sakura') emo('🌸', 0.5);
  else if (kind === 'lightning') emit(x, y, fxRand(-90, 90), fxRand(-90, 90), { life: fxRand(0.15, 0.3), size: fxRand(1.5, 2.6), color: Math.random() < 0.5 ? '#80d8ff' : '#fff', grav: 0, kind: 'spark' });
  else if (kind === 'coin') emo('🪙', 0.4);
  else if (kind === 'music') emo(Math.random() < 0.5 ? '🎵' : '🎶', 0.4);
  else if (kind === 'confetti') emit(x, y, fxRand(-50, 50), fxRand(-60, 10), { life: fxRand(0.6, 1), size: fxRand(2.5, 4.5), color: COS_CONFETTI[(Math.random() * 6) | 0], grav: 0.4, kind: 'debris' });
  else if (kind === 'toxic') emit(x, y, fxRand(-15, 15), fxRand(-20, 0), { life: fxRand(0.7, 1.2), size: s.r * fxRand(1, 1.7), grow: 6, color: Math.random() < 0.5 ? '#aeea00' : '#76ff03', grav: -0.05, kind: 'smoke', drag: 0.8 });
  else if (kind === 'pixel') emit(x, y, 0, 0, { life: fxRand(0.4, 0.8), size: fxRand(3, 5), color: Math.random() < 0.5 ? '#00e676' : '#b9f6ca', grav: 0, kind: 'debris' });
  else if (kind === 'galaxy') emit(x, y, fxRand(-40, 40), fxRand(-40, 40), { life: fxRand(0.5, 1), size: fxRand(1.4, 3), color: ['#7c4dff', '#18ffff', '#ff80ab', '#fff'][(Math.random() * 4) | 0], grav: 0, kind: 'dot' });
  else if (kind === 'ember') emit(x, y, fxRand(-30, 30), fxRand(-70, -10), { life: fxRand(0.5, 1), size: fxRand(1.5, 3), color: Math.random() < 0.5 ? '#ff9100' : '#ffd740', grav: -0.1, kind: 'dot' });
  else if (kind === 'ink') emit(x, y, fxRand(-8, 8), fxRand(-8, 8), { life: fxRand(0.8, 1.3), size: s.r * fxRand(0.8, 1.4), grow: 3, color: '#263238', grav: 0.05, kind: 'smoke', drag: 0.8 });
  else if (kind === 'leaf') emo(Math.random() < 0.5 ? '🍃' : '🍂', 0.4);
  else if (kind === 'skull') emo('💀', 0.3);
  else if (kind === 'shadow') emit(x, y, fxRand(-12, 12), fxRand(-12, 6), { life: fxRand(0.8, 1.2), size: s.r * fxRand(1.2, 2), grow: 6, color: '#311b92', grav: -0.04, kind: 'smoke', drag: 0.8 });
  return true;
};

/* ---------------------------- 포탄 모양 ---------------------------- */
function drawShellSkin(s) {
  const kind = s.owner.cos && s.owner.cos.shell;
  if (!on(kind)) return false;
  const item = COSMETICS.shell[kind]; if (!item) return false;
  const grow = clamp(s.owner.stats.shellSize || 1, 1, 2.4);
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.age * 7);
  emojiAt(item.icon, 0, 0, Math.max(14, s.r * 3.4 * grow));
  ctx.restore();
  return true;
}

/* ---------------------------- 폭발 효과 ---------------------------- */
const BOOM_EMOJI = { heartb: ['💖', '💗', '💕'], starb: ['⭐', '🌟', '✨'], snowb: ['❄️', '❄️', '⛄'], sakurab: ['🌸', '🌸', '💮'], bubbleb: ['🫧'], coinb: ['🪙'], feather: ['🪶'], skullb: ['💀', '☠️'], musicb: ['🎵', '🎶', '🎼'], foodb: ['🍕', '🍩', '🍔', '🍟', '🍪', '🍉'], rainbowb: ['🌈', '⭐', '💫'], thunderb: ['⚡'] };
function customBoom(attacker, x, y, radius) {
  const kind = attacker && attacker.cos && attacker.cos.boom;
  if (!on(kind)) return;
  const n = Math.min(26, 8 + radius * 0.16);
  const emo = BOOM_EMOJI[kind];
  if (emo) for (let i = 0; i < n; i++) { const a = fxRand(0, TAU), sp = fxRand(80, 200 + radius * 2.5); P(x, y, Math.cos(a) * sp, Math.sin(a) * sp - 90, { life: fxRand(0.8, 1.5), size: fxRand(4.4, 7), kind: 'emoji', ch: emo[(Math.random() * emo.length) | 0], grav: kind === 'bubbleb' || kind === 'feather' ? 0.12 : 0.5, drag: 0.9 }); }
  if (kind === 'confetti') burst(x, y, n * 2.2, { colors: COS_CONFETTI, speed: 380 + radius * 3, life: 1.4, size: 4, grav: 0.6, kind: 'debris', drag: 0.6 });
  if (kind === 'firework' || kind === 'thunderb' || kind === 'rainbowb') {
    const cols = kind === 'thunderb' ? ['#80d8ff', '#ffffff', '#b388ff'] : kind === 'rainbowb' ? RAINBOW : ['#ff1744', '#ffea00', '#00e676', '#40c4ff', '#e040fb', '#ffffff'];
    burst(x, y, 36 + radius * 0.4, { colors: cols, speed: 360 + radius * 4, life: 1.1, size: 2.4, grav: 0.35, kind: 'spark', drag: 0.4 });
    G.rings.push({ x, y, max: radius * 2.3, t: 0, life: 0.5, color: kind === 'thunderb' ? '150,210,255' : '255,255,255' });
  }
}
