'use strict';

/* ============================================================
   메인 메뉴 크리스마스 장식 (12월이거나 크리스마스 이벤트 중일 때)
   그리기만 하므로 게임 난수(RNG)는 쓰지 않음
   ============================================================ */
const XMAS_KEY = 'tankrounds.xmas';
const xmasPrefOff = () => { try { return localStorage.getItem(XMAS_KEY) === '0'; } catch { return false; } };
const xmasSeason = () => new Date().getMonth() === 11 || (Live.events || []).some(e => running(e) && /xmas|christmas/i.test(String(e.id)));
const xmasOn = () => xmasSeason() && !xmasPrefOff();
function applyXmasClass() { if (document.body) document.body.classList.toggle('xmas', xmasOn()); }
function toggleXmas() { try { localStorage.setItem(XMAS_KEY, xmasPrefOff() ? '1' : '0'); } catch {} applyXmasClass(); }
applyXmasClass();
// 크리스마스 켜기/끄기 칩 (메인 화면 오른쪽 위)
const XMAS_CHIP = { x: 1368, y: 188, w: 212, h: 32 };
const xmasChipAt = (x, y) => xmasSeason() && x >= XMAS_CHIP.x && x <= XMAS_CHIP.x + XMAS_CHIP.w && y >= XMAS_CHIP.y && y <= XMAS_CHIP.y + XMAS_CHIP.h;
function drawXmasChip() {
  if (!xmasSeason()) return;
  const c = XMAS_CHIP, on = xmasOn();
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,34,0.8)'; rr(c.x, c.y, c.w, c.h, 16); ctx.fill();
  ctx.strokeStyle = on ? '#69f0ae' : 'rgba(150,160,210,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'center'; ctx.font = `bold 15px ${FONT}`; ctx.fillStyle = on ? '#fff' : '#9aa0c8';
  ctx.fillText(`🎄 크리스마스 테마 ${on ? 'ON' : 'OFF'}`, c.x + c.w / 2, c.y + 22);
  ctx.restore();
}
// 서브 메뉴(카드 선택 등) 뒤에 내리는 눈
function drawMenuSnow() {
  if (!xmasOn()) return;
  ctx.globalAlpha = 0.4; ctx.drawImage(getSnowGround(), 0, 0); ctx.globalAlpha = 1; // 아래쪽 눈 쌓인 언덕
  drawSnow(80, 0.8, 40, 900);
  drawStringLights();
}


// 배경의 앞쪽·가운데 언덕과 같은 높이
const hillY = (x, base, amp, ph) => base + Math.sin(x / 170 + ph) * amp + Math.sin(x / 61 + ph * 2) * amp * 0.3;
const frontHill = x => hillY(x, 845, 34, 4.1);

let snowGround = null;
function getSnowGround() {
  if (snowGround) return snowGround;
  const [cv, x] = makeLayer(W, H);
  const ridge = (base, amp, ph, thick, color) => {
    x.fillStyle = color; x.beginPath();
    for (let i = 0; i <= W; i += 10) x.lineTo(i, hillY(i, base, amp, ph));
    for (let i = W; i >= 0; i -= 10) x.lineTo(i, hillY(i, base, amp, ph) + thick + Math.sin(i / 23) * thick * 0.35);
    x.fill();
  };
  ridge(690, 70, 0.6, 9, 'rgba(210,222,255,0.28)');
  ridge(770, 55, 2.4, 11, 'rgba(220,232,255,0.45)');
  ridge(845, 34, 4.1, 20, '#e8f1ff');
  const g = x.createLinearGradient(0, 850, 0, H);
  g.addColorStop(0, 'rgba(200,215,255,0)'); g.addColorStop(1, 'rgba(200,215,255,0.35)');
  x.fillStyle = g; x.fillRect(0, 850, W, H - 850);
  snowGround = cv;
  return cv;
}

function drawSnow(count, alpha, speed, seed) {
  ctx.fillStyle = '#fff';
  for (let i = 0, nc = fxN(count); i < nc; i++) {
    const n = i + seed, size = 1.2 + hash01(n + 3) * 2.8;
    const y = (hash01(n * 7) * H + G.time * speed * (0.5 + size * 0.28)) % (H + 20) - 10;
    const x = (hash01(n * 13) * W + Math.sin(G.time * 0.8 + i) * 22 + W) % W;
    ctx.globalAlpha = alpha * (0.45 + hash01(n + 9) * 0.55);
    ctx.beginPath(); ctx.arc(x, y, size, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawXmasTree(cx, base, h) {
  ctx.save();
  ctx.fillStyle = '#5d3a1a'; ctx.fillRect(cx - h * 0.05, base - h * 0.12, h * 0.1, h * 0.16);
  for (let i = 0; i < 3; i++) {
    const bottom = base - h * (0.1 + i * 0.23), top = bottom - h * 0.42, half = h * (0.36 - i * 0.075);
    ctx.fillStyle = ['#0f5c3a', '#146c43', '#1a7d4d'][i];
    ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(cx + half, bottom); ctx.quadraticCurveTo(cx, bottom + h * 0.06, cx - half, bottom); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(235,245,255,0.85)'; ctx.lineWidth = Math.max(2, h * 0.022); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - half * 0.92, bottom - 1); ctx.quadraticCurveTo(cx, bottom + h * 0.055, cx + half * 0.92, bottom - 1); ctx.stroke();
  }
  // 반짝이는 전구 장식
  const colors = ['#ff5252', '#ffd54f', '#40c4ff', '#ff80ab'];
  for (let i = 0; i < 11; i++) {
    const k = (i + 0.5) / 11, y = base - h * (0.16 + k * 0.66), half = h * 0.27 * (1 - k * 0.78);
    ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(G.time * 2.4 + i * 1.7));
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath(); ctx.arc(cx + (hash01(i + h) * 2 - 1) * half, y, Math.max(2.5, h * 0.025), 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // 꼭대기 별
  const sy = base - h * 0.99, r = h * 0.085 * (1 + 0.08 * Math.sin(G.time * 4));
  ctx.shadowColor = '#ffe082'; ctx.shadowBlur = 18; ctx.fillStyle = '#ffe34d';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r;
    ctx.lineTo(cx + Math.cos(a) * q, sy + Math.sin(a) * q);
  }
  ctx.fill();
  ctx.restore();
}

function drawGift(x, base, w, h, box, ribbon) {
  ctx.fillStyle = box; ctx.fillRect(x - w / 2, base - h, w, h);
  ctx.fillStyle = ribbon; ctx.fillRect(x - 3, base - h, 6, h); ctx.fillRect(x - w / 2 - 2, base - h, w + 4, 6);
  ctx.strokeStyle = ribbon; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(x - 7, base - h - 5, 8, 5, -0.4, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(x + 7, base - h - 5, 8, 5, 0.4, 0, TAU); ctx.stroke();
}

// 화면 맨 위의 꼬마전구 줄
function drawStringLights() {
  const colors = ['#ff5252', '#69f0ae', '#ffd54f', '#40c4ff', '#ff80ab'];
  const wire = x => 2 + Math.sin((x % 200) / 200 * Math.PI) * 20;
  ctx.save();
  ctx.strokeStyle = '#1f3b2c'; ctx.lineWidth = 3; ctx.beginPath();
  for (let x = 0; x <= W; x += 10) ctx.lineTo(x, wire(x));
  ctx.stroke();
  for (let x = 20, i = 0; x < W; x += 40, i++) {
    const y = wire(x) + 8, color = colors[i % colors.length], glow = 0.45 + 0.55 * Math.abs(Math.sin(G.time * 2 + (i % 3) * 2.1));
    ctx.globalAlpha = glow * 0.28; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y + 2, 15, 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.45 + glow * 0.55; ctx.beginPath(); ctx.ellipse(x, y + 2, 5, 8, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1; ctx.fillStyle = '#2e4a3a'; ctx.fillRect(x - 3, y - 8, 6, 5);
  }
  ctx.restore();
}

// (x, y)는 모자 챙의 가운데
function drawSantaHat(x, y, s, tilt = 0) {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(tilt); ctx.scale(s, s);
  ctx.fillStyle = '#d32f2f';
  ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(-5, -18, 5, -17); ctx.quadraticCurveTo(14, -15, 17, -5); ctx.quadraticCurveTo(9, -10, 10, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; rr(-12, -3, 24, 6, 3); ctx.fill();
  ctx.beginPath(); ctx.arc(17, -4, 3.8, 0, TAU); ctx.fill();
  ctx.restore();
}

// 메뉴 글자와 버튼보다 뒤에 그림
function drawXmasBack() {
  ctx.drawImage(getSnowGround(), 0, 0);
  drawSnow(130, 0.85, 34, 0);
  drawXmasTree(640, frontHill(640) + 8, 112);
  drawXmasTree(1190, frontHill(1190) + 12, 196);
  drawXmasTree(1300, frontHill(1300) + 10, 116);
  const g = frontHill(1190) + 20;
  drawGift(1108, g, 40, 32, '#c62828', '#ffd54f');
  drawGift(1148, g + 6, 30, 24, '#1565c0', '#fff');
  drawGift(1246, g + 4, 36, 28, '#2e7d32', '#ff5252');
}
