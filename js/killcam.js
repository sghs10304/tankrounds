'use strict';

/* ============================================================
   🎬 킬캠: 라운드를 끝낸 결정타의 비행을 슬로모션으로 다시 보여줌
   - 포탄이 날아간 경로를 기록해 두었다가, 결정타 연출이 끝나면 확대 카메라로 따라가며 재생
   - 화면 연출뿐이라 게임 계산에는 관여하지 않음. 온라인 대전에서는 켜지 않음 (두 기기의 진행 시간이 어긋나지 않게)
   - 클릭 · 터치 · Space · Enter · Esc 로 건너뜀
   ============================================================ */
const KC_ENABLED_KEY = 'tankrounds.killcam';
let kcEnabled = true;
try { kcEnabled = localStorage.getItem(KC_ENABLED_KEY) !== '0'; } catch (e) { /* 무시 */ }
function kcSetEnabled(on) { kcEnabled = !!on; try { localStorage.setItem(KC_ENABLED_KEY, on ? '1' : '0'); } catch (e) { /* 무시 */ } }

function kcStart(victim) {
  const s = G.cur;
  if (!kcEnabled || Net.active || !s || !s.path || s.path.length < 40 || !s.owner) return;
  G.kc = {
    path: s.path.slice(), owner: s.owner, victim, vx: victim.x, vy: victim.y - 14 * victim.stats.tankScale,
    on: false, done: false, t: 0, dur: 2.4, hit: false, hold: 0, skip: false, i: 0, cx: s.path[0], cy: s.path[1],
    dist: Math.round(Math.abs(victim.x - s.owner.x) / 10)
  };
}

// 결정타 연출이 끝난 뒤 매 프레임 호출. 재생 중이면 true (승리 화면 시간은 멈춤)
function kcUpdate(raw) {
  const k = G.kc;
  if (!k || k.done) return false;
  if (!k.on) { k.on = true; k.t = 0; k.dur = clamp(k.path.length / 2 / 60 / 0.5, 1.8, 3.4); Sfx.cardMove(); }
  if (k.skip) { k.on = false; k.done = true; return false; }
  k.t += raw;
  const n = k.path.length / 2, p = clamp(k.t / k.dur, 0, 1);
  const u = p < 0.75 ? p / 0.75 * 0.9 : 0.9 + (p - 0.75) / 0.25 * 0.1; // 막판에 천천히
  k.i = u * (n - 1);
  const a = Math.floor(k.i), b = Math.min(n - 1, a + 1), f = k.i - a;
  k.px = lerp(k.path[a * 2], k.path[b * 2], f); k.py = lerp(k.path[a * 2 + 1], k.path[b * 2 + 1], f);
  const kk = Math.min(1, raw * 7);
  k.cx += (k.px - k.cx) * kk; k.cy += (k.py - k.cy) * kk;
  if (p >= 1 && !k.hit) {
    k.hit = true; k.hold = 0;
    burst(k.vx, k.vy, 46, { colors: FIRE_COLORS, speed: 560, life: 1.1, size: 4, grav: 0.6, kind: 'spark' });
    G.rings.push({ x: k.vx, y: k.vy, max: 180, t: 0, life: 0.6, color: '255,200,120' });
    G.flashes.push({ x: k.vx, y: k.vy, r: 170, t: 0, life: 0.35 });
    G.screenFlash = 0.5; G.shake = Math.max(G.shake, 22); Sfx.ko();
  }
  if (k.hit) { k.hold += raw; k.cx += (k.vx - k.cx) * kk; k.cy += (k.vy - k.cy) * kk; if (k.hold > 1.0) { k.on = false; k.done = true; } }
  return true;
}
const kcOn = () => !!(G.kc && G.kc.on);

// 월드 좌표계(카메라 적용 상태)에서 궤적을 그림
function drawKillCamWorld() {
  const k = G.kc;
  if (!k || !k.on) return;
  ctx.save(); applyCamera();
  const n = k.path.length / 2, last = Math.floor(k.i);
  // 목표 표시
  const pulse = 1 + 0.15 * Math.sin(G.time * 9);
  ctx.strokeStyle = 'rgba(255,60,60,0.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(k.vx, k.vy, 34 * pulse, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(k.vx - 46, k.vy); ctx.lineTo(k.vx - 20, k.vy); ctx.moveTo(k.vx + 20, k.vy); ctx.lineTo(k.vx + 46, k.vy); ctx.moveTo(k.vx, k.vy - 46); ctx.lineTo(k.vx, k.vy - 20); ctx.moveTo(k.vx, k.vy + 20); ctx.lineTo(k.vx, k.vy + 46); ctx.stroke();
  // 궤적
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const from = Math.max(0, last - 160);
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath(); ctx.moveTo(k.path[from * 2], k.path[from * 2 + 1]);
    for (let i = from + 1; i <= last; i++) ctx.lineTo(k.path[i * 2], k.path[i * 2 + 1]);
    if (k.px !== undefined) ctx.lineTo(k.px, k.py);
    ctx.strokeStyle = pass ? 'rgba(255,245,200,0.95)' : 'rgba(255,140,40,0.45)'; ctx.lineWidth = pass ? 3 : 10; ctx.stroke();
  }
  if (!k.hit && k.px !== undefined) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(k.px, k.py, 0, k.px, k.py, 26); g.addColorStop(0, 'rgba(255,240,180,0.95)'); g.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(k.px, k.py, 26, 0, TAU); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(k.px, k.py, 6, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

// 화면 고정 UI: 위아래 검은 띠 + 라벨
function drawKillCamUI() {
  const k = G.kc;
  if (!k || !k.on) return;
  const e = Math.min(1, k.t / 0.25), bar = 80 * e;
  ctx.save();
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, bar); ctx.fillRect(0, H - bar, W, bar);
  ctx.globalAlpha = e; ctx.textBaseline = 'middle';
  ctx.textAlign = 'left'; ctx.font = `900 34px ${FONT}`;
  ctx.fillStyle = (Math.floor(G.time * 2) % 2) ? '#ff1744' : '#7f0000'; ctx.beginPath(); ctx.arc(46, 40, 10, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillText('KILL CAM', 70, 41);
  ctx.textAlign = 'center'; ctx.font = `900 28px ${FONT}`;
  ctx.fillStyle = '#ffd54f'; ctx.fillText(`${k.owner.name}  ➜  ${k.victim.name}`, W / 2, H - 48);
  ctx.font = `800 18px ${FONT}`; ctx.fillStyle = '#cfd8dc';
  ctx.fillText(`📏 ${k.dist}m` + (k.hit ? '   ·   💥 명중!' : ''), W / 2, H - 20);
  ctx.textAlign = 'right'; ctx.font = `700 15px ${FONT}`; ctx.fillStyle = '#90a4ae';
  ctx.fillText(IS_TOUCH ? '화면을 누르면 건너뛰기' : '클릭 · Space 로 건너뛰기', W - 24, 40);
  ctx.restore();
}

window.addEventListener('keydown', e => { if (kcOn() && (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape')) G.kc.skip = true; });
window.addEventListener('pointerdown', () => { if (kcOn()) G.kc.skip = true; }, true);
