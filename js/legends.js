'use strict';

/* ============================ 전설·영웅 카드 전용 연출 ============================
   각 필드는 update(f, dt) 가 false 를 돌려주면 사라짐.
   피해·지형 판정은 f.t 기준으로만 결정해서 온라인에서도 같은 결과가 나옴. */

const CUTIN_TIME = 1.05;
function legendCutin(owner, id) {
  G.cutin = { id, color: owner.color, name: owner.name, star: cardStar(owner, id), t: 0, dur: CUTIN_TIME + 0.1 };
  Sfx.synergy();
}

function spawnLegend(type, ctx_, owner, lv, extra = {}) {
  const x = clamp(ctx_.x, 30, WW - 30);
  // 전설은 발동 알림(컷인)이 지나간 뒤에 연출 시작
  const t = type === 'train' || type === 'reaper' ? 0 : -CUTIN_TIME;
  G.fields.push(Object.assign({ type, x, y: Math.min(ctx_.y, H - BEDROCK), owner, lv, t, focus: true, done: {} }, extra));
}

// 전설 피해는 맞는 탱크의 라운드 최대 체력 비율 (중첩당 +10%)
function legendHit(owner, e, frac, lv, color) {
  const prev = G.procScale;
  G.procScale = 1; // 전설은 탄 수에 따른 감소 없음
  // 내 전설에 휘말리면 절반 피해
  damageTank(e, e.roundMaxHp * frac * (1 + 0.1 * (lv - 1)) * (e === owner ? 0.5 : 1), color, owner);
  G.procScale = prev;
  comboHit(owner, e);
}
// 전설은 한 번의 발사에서 먼저 착탄한 한 발만 발동 (대신 아주 강함)
function legendOnce(ctx_, key) {
  const sh = ctx_.shell;
  if (sh.child) return false;
  if (sh.synSkip && sh.synSkip[key]) return false;
  if (!sh.volley) return true;
  const done = sh.volley.procs || (sh.volley.procs = {});
  if (done[key]) return false;
  done[key] = true;
  return true;
}
// 피해 없이 지형만 부수는 전설용 폭발
function crater(x, y, radius, quiet = false) {
  Terrain.carve(x, y, radius);
  igniteBarrels(x, y, radius);
  blastFX(x, y, radius, false);
  if (!quiet) Sfx.explosion(radius);
}
// 전설이 맞힐 수 있는 대상: 적 + 쏜 사람 (팀전의 아군은 제외)
const legendFoes = owner => players.filter(p => p.alive && (p === owner || isHostile(owner, p)));
const SELF_REACH = 200; // 넓게 휩쓰는 공격은 착탄 지점이 가까울 때만 쏜 사람도 맞음
const within = (owner, x, y, r) => legendFoes(owner).filter(e => Math.hypot(e.x - x, (e.y - 15) - y) <= r + 18 * e.stats.tankScale);
const groundAt = x => Terrain.h(clamp(Math.round(x), 0, WW - 1));
const dirToEnemy = (owner, x) => x >= owner.x ? 1 : -1;
// 한 필드에서 같은 탱크는 한 번만 맞힘
function hitOnce(f, p, damage, color) {
  if (f.done[p.id]) return false;
  const self = p === f.owner;
  if (self && Math.abs(p.x - f.x) > SELF_REACH) return false;
  f.done[p.id] = true;
  damageTank(p, damage * (self ? 0.5 : 1), color, f.owner);
  comboHit(f.owner, p);
  return true;
}
function once(f, key) {
  if (f.done[key]) return false;
  f.done[key] = true;
  return true;
}
function launch(p, vx, vy) { p.air = true; p.vx += vx; p.vy = vy; }

/* ---------- 용의 강림: 용이 하늘에서 내리꽂힘 ---------- */
const DRAGON_HIT = 1.35;
function dragonPoint(f, t) {
  const k = clamp(t / DRAGON_HIT, 0, 1), e = k * k * (1.6 - 0.6 * k); // 갈수록 가속
  const sx = f.x - f.dir * 960, sy = 250 - (WW - W) * 0.2; // 화면 옆에서 날아 들어옴
  const cx = f.x - f.dir * 40, cy = sy - 210;
  const a = (1 - e) ** 2, b = 2 * (1 - e) * e, c = e * e;
  const wig = Math.sin(t * 13) * 46 * (1 - e);
  return { x: a * sx + b * cx + c * f.x + wig * 0.3, y: a * sy + b * cy + c * (f.y - 12) + wig };
}

function drawDragonCore(f) {
  const fade = f.t < DRAGON_HIT ? 1 : clamp(1 - (f.t - DRAGON_HIT) / 0.35, 0, 1);
  // 별이 오를수록 비늘색이 바뀌고 뿔이 늘어남: 홍룡 → 황금룡 → 흑룡
  const star = f.star || cardStar(f.owner, 'dragon');
  const C = [
    { spike: '#ffd54f', a: '#d84315', b: '#bf360c', belly: '#ffab40', wingA: '#8e1c00', wingB: '#e64a19', edge: '#ffca28', head: '#e64a19', jaw: '#bf360c', horn: '#ffe082', eye: '#ffff00' },
    { spike: '#ffffff', a: '#ffb300', b: '#ff8f00', belly: '#fff59d', wingA: '#b71c1c', wingB: '#ff6f00', edge: '#fff59d', head: '#ffa000', jaw: '#e65100', horn: '#fffde7', eye: '#ff1744' },
    { spike: '#ffd740', a: '#263238', b: '#11181c', belly: '#7c4dff', wingA: '#12001f', wingB: '#4a148c', edge: '#ffd740', head: '#1c262b', jaw: '#0d1316', horn: '#ffd740', eye: '#18ffff' }
  ][star - 1];
  ctx.save();
  if (fade > 0) {
    ctx.globalAlpha = fade;
    // 몸통: 머리가 지나온 길을 따라 마디가 이어짐
    for (let i = 26; i >= 1; i--) {
      const p = dragonPoint(f, Math.min(f.t, DRAGON_HIT) - i * 0.026);
      if (f.t - i * 0.026 < 0) continue;
      const r = 30 - i * 0.85;
      ctx.fillStyle = C.spike;
      ctx.beginPath(); ctx.moveTo(p.x - 7, p.y - r + 3); ctx.lineTo(p.x, p.y - r - 14 - (star - 1) * 9); ctx.lineTo(p.x + 7, p.y - r + 3); ctx.fill();
      ctx.fillStyle = i % 2 ? C.a : C.b;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
      ctx.fillStyle = C.belly; ctx.beginPath(); ctx.arc(p.x, p.y + r * 0.42, r * 0.5, 0, TAU); ctx.fill();
    }
    const head = dragonPoint(f, f.t), prev = dragonPoint(f, f.t - 0.05);
    const ang = Math.atan2(head.y - prev.y, head.x - prev.x);
    // 날개
    const wing = dragonPoint(f, Math.max(0, Math.min(f.t, DRAGON_HIT) - 0.2));
    const flap = Math.sin(f.t * 17) * 0.45;
    for (const [side, back] of star >= 3 ? [[-1, 1], [1, 1], [-1, 0], [1, 0]] : [[-1, 0], [1, 0]]) {
      ctx.save(); ctx.translate(wing.x, wing.y); ctx.rotate(ang + side * (1.75 + flap + back * 0.75)); ctx.scale(1 + (star - 1) * 0.18 - back * 0.3, 1 + (star - 1) * 0.18 - back * 0.3);
      ctx.fillStyle = side < 0 ? C.wingA : C.wingB;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(80, -50 * side, 160, -8 * side);
      ctx.lineTo(118, 8 * side); ctx.lineTo(126, 42 * side); ctx.lineTo(80, 26 * side); ctx.lineTo(70, 58 * side); ctx.lineTo(30, 22 * side); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = C.edge; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    }
    // 머리
    ctx.save(); ctx.translate(head.x, head.y); ctx.rotate(ang);
    if (Math.cos(ang) < 0) ctx.scale(1, -1);
    ctx.fillStyle = C.horn;
    for (const oy of [-26, -12]) { ctx.beginPath(); ctx.moveTo(-10, oy); ctx.lineTo(-62 - (star - 1) * 14, oy - 24 - (star - 1) * 10); ctx.lineTo(-24, oy + 10); ctx.fill(); }
    if (star >= 2) { // 이마의 큰 뿔
      ctx.beginPath(); ctx.moveTo(2, -24); ctx.quadraticCurveTo(14, -66, -22, -94); ctx.quadraticCurveTo(0, -62, -18, -26); ctx.fill();
      ctx.beginPath(); ctx.moveTo(44, -16); ctx.lineTo(62, -46); ctx.lineTo(58, -12); ctx.fill();
    }
    if (star >= 3) { // 갈래 뿔과 수염
      ctx.beginPath(); ctx.moveTo(-4, -56); ctx.lineTo(30, -84); ctx.lineTo(4, -48); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-26, -20); ctx.lineTo(-104, -30); ctx.lineTo(-28, -4); ctx.fill();
      ctx.strokeStyle = C.horn; ctx.lineWidth = 3;
      for (const dy of [-4, 6]) { ctx.beginPath(); ctx.moveTo(58, dy); ctx.quadraticCurveTo(24, dy + 46 + Math.sin(f.t * 14) * 10, -40, dy + 40); ctx.stroke(); }
    }
    ctx.fillStyle = C.head;
    ctx.beginPath(); ctx.moveTo(-30, -28); ctx.lineTo(20, -24); ctx.lineTo(66, -10); ctx.lineTo(62, 0); ctx.lineTo(10, 2); ctx.lineTo(-30, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C.jaw;
    ctx.beginPath(); ctx.moveTo(-18, 8); ctx.lineTo(54, 20); ctx.lineTo(38, 32); ctx.lineTo(-24, 24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(14 + i * 10, 0); ctx.lineTo(19 + i * 10, 11); ctx.lineTo(24 + i * 10, 0); ctx.fill(); }
    ctx.fillStyle = C.eye; ctx.beginPath(); ctx.ellipse(8, -13, 9, 6, 0.2, 0, TAU); ctx.fill();
    ctx.fillStyle = '#210000'; ctx.fillRect(9, -18, 3, 10);
    // 입에서 뿜는 불
    ctx.globalCompositeOperation = 'lighter';
    for (const [len, w, col] of [[130, 34, 'rgba(255,61,0,0.45)'], [90, 20, 'rgba(255,171,0,0.7)'], [50, 9, 'rgba(255,255,200,0.9)']]) {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(52, 8); ctx.lineTo(52 + len + Math.sin(f.t * 40) * 14, 8 - w); ctx.lineTo(52 + len, 8 + w); ctx.fill();
    }
    ctx.restore();
  }
  // 착탄 후 불기둥과 지면을 휩쓰는 화염
  if (f.t >= DRAGON_HIT) {
    const k = (f.t - DRAGON_HIT) / 1.1;
    ctx.globalAlpha = clamp(1 - k, 0, 1);
    ctx.globalCompositeOperation = 'lighter';
    const rise = Math.min(1, k * 3.5);
    for (const [w, col] of [[150, 'rgba(255,61,0,0.45)'], [84, 'rgba(255,145,0,0.65)'], [34, 'rgba(255,245,180,0.95)']]) {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(f.x - w / 2, f.y + 10);
      ctx.quadraticCurveTo(f.x - w * 0.3 + Math.sin(f.t * 31) * 12, f.y - 260 * rise, f.x, f.y - 520 * rise);
      ctx.quadraticCurveTo(f.x + w * 0.3 + Math.sin(f.t * 27) * 12, f.y - 260 * rise, f.x + w / 2, f.y + 10);
      ctx.fill();
    }
    const reach = Math.min(1, k * 2) * (250 + f.lv * 30);
    for (let i = -10; i <= 10; i++) {
      const gx = f.x + reach * i / 10;
      if (gx < 0 || gx >= WW) continue;
      const gy = groundAt(gx), hh = 30 + Math.abs(Math.sin(f.t * 19 + i * 2.1)) * 46;
      ctx.fillStyle = i % 2 ? 'rgba(255,109,0,0.8)' : 'rgba(255,200,40,0.75)';
      ctx.beginPath(); ctx.moveTo(gx - 17, gy + 3); ctx.lineTo(gx + Math.sin(f.t * 12 + i) * 8, gy - hh); ctx.lineTo(gx + 17, gy + 3); ctx.fill();
    }
  }
  ctx.restore();
}

/* 용의 강림 연출 보강: 하늘 노을·화염 꼬리·착탄 경고/균열/불티 (몸통은 drawDragonCore) */
function drawDragon(f) {
  const post = f.t - DRAGON_HIT, reach = 250 + f.lv * 30;
  ctx.save();
  // 하늘이 붉게 물듦
  const dk = f.t < DRAGON_HIT ? Math.min(1, f.t / 0.5) : clamp(1 - post / 1.0, 0, 1);
  ctx.fillStyle = `rgba(40,6,0,${0.36 * dk})`; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000);
  // 착탄 경고: 불길이 번질 범위와 중심
  if (f.t < DRAGON_HIT) {
    const k = f.t / DRAGON_HIT, gy = f.y;
    ctx.strokeStyle = `rgba(255,109,0,${0.4 + 0.4 * Math.sin(f.t * 22) ** 2})`; ctx.lineWidth = 3; ctx.setLineDash([16, 10]);
    ctx.beginPath(); ctx.ellipse(f.x, gy, reach, 24, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = `rgba(255,61,0,${0.08 + 0.2 * k})`; ctx.beginPath(); ctx.ellipse(f.x, gy, reach * (0.4 + 0.6 * k), 20, 0, 0, TAU); ctx.fill();
    // 용 지나간 하늘의 화염 꼬리
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= fxN(30); i++) {
      const tt = f.t - i * 0.03; if (tt < 0) break;
      const q = dragonPoint(f, tt), r = 36 - i * 0.9 + hash01(i * 3.7) * 8;
      if (r <= 0) continue;
      ctx.fillStyle = `rgba(255,${90 + i * 4},0,${0.34 * (1 - i / 32)})`; ctx.beginPath(); ctx.arc(q.x + (hash01(i * 1.3) - 0.5) * 30, q.y + 28 + (hash01(i * 2.1) - 0.5) * 30, r, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
  drawDragonCore(f);
  if (f.t < DRAGON_HIT) return;
  ctx.save();
  const fade = clamp(1 - post / 1.1, 0, 1);
  // 균열: 중심에서 용암 줄기가 퍼짐
  ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let i = -5; i <= 5; i++) {
    const len = Math.min(1, post * 2.2) * reach * (0.55 + 0.45 * hash01(i * 5.3 + 2)), ex = f.x + (i / 5) * len, ey = groundAt(clamp(ex, 0, WW - 1));
    ctx.globalAlpha = fade; ctx.strokeStyle = 'rgba(255,90,0,0.7)'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x + (ex - f.x) * 0.5, groundAt(clamp(f.x + (ex - f.x) * 0.5, 0, WW - 1)) - 3); ctx.lineTo(ex, ey - 3); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,170,0.95)'; ctx.lineWidth = 3; ctx.stroke();
  }
  // 열기 충격파
  ctx.globalAlpha = fade * 0.9; ctx.strokeStyle = 'rgba(255,170,70,0.8)'; ctx.lineWidth = 7 * fade + 1;
  ctx.beginPath(); ctx.ellipse(f.x, f.y, 60 + post * 700, 16 + post * 90, 0, 0, TAU); ctx.stroke();
  // 불기둥을 감아 오르는 소용돌이
  for (let j = 0; j < 3; j++) {
    ctx.strokeStyle = j ? 'rgba(255,145,0,0.6)' : 'rgba(255,245,180,0.8)'; ctx.lineWidth = 5 - j; ctx.beginPath();
    for (let y = 0; y <= 20; y++) { const q = y / 20, yy = f.y - q * 500 * Math.min(1, post * 3), xx = f.x + Math.sin(q * 11 + f.t * 12 + j * 2.1) * (70 - q * 40); if (y) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); }
    ctx.stroke();
  }
  // 위로 솟는 불티
  ctx.fillStyle = '#ffcc80';
  for (let i = 0; i < fxN(44); i++) { const a = hash01(i * 4.7), x = f.x + (a - 0.5) * reach * 1.6, y = f.y - ((post * (160 + hash01(i * 9.1) * 260) + hash01(i * 2.9) * 80) % 520); ctx.globalAlpha = fade * (0.9 - (f.y - y) / 700); ctx.beginPath(); ctx.arc(x + Math.sin(post * 8 + i) * 14, y, 2 + hash01(i) * 3.5, 0, TAU); ctx.fill(); }
  ctx.restore();
}

function updateDragon(f, dt) {
  if (f.t < DRAGON_HIT) {
    if (once(f, 'roar')) Sfx.phoenix();
    const p = dragonPoint(f, f.t);
    P(p.x, p.y, fxRand(-60, 60), fxRand(-60, 30), { life: 0.45, size: 7, color: Math.random() < 0.5 ? '#ff6d00' : '#ffd54f', grav: -0.1 });
    return true;
  }
  if (once(f, 'slam')) {
    for (const e of within(f.owner, f.x, f.y, 100 + f.lv * 12)) legendHit(f.owner, e, 0.42, f.lv, '#ff3d00');
    crater(f.x, f.y, 88 + f.lv * 12);
    G.screenFlash = 0.75; G.shake = Math.max(G.shake, 38); Sfx.nuke();
    burst(f.x, f.y - 20, 60, { colors: FIRE_COLORS, speed: 640, life: 1.1, size: 5, kind: 'spark' });
  }
  const reach = Math.min(1, (f.t - DRAGON_HIT) / 0.55) * (250 + f.lv * 30);
  for (const e of legendFoes(f.owner)) {
    if (Math.abs(e.x - f.x) <= reach && hitOnce(f, e, e.roundMaxHp * 0.16, '#ff6d00')) launch(e, (e.x >= f.x ? 1 : -1) * 160, -260);
  }
  return f.t < DRAGON_HIT + 1.1;
}

/* ---------- 별의 심판: 별자리를 그린 뒤 심판의 빛 ---------- */
const JUDGE_STARS = 7, JUDGE_HIT = 2.0;
const judgeCenter = f => ({ x: f.x, y: Math.max(240, f.y - 290) });
function judgePoint(f, i) {
  const c = judgeCenter(f), a = -Math.PI / 2 + i * TAU / JUDGE_STARS;
  return { x: c.x + Math.cos(a) * 180, y: c.y + Math.sin(a) * 180 };
}
function starShape(x, y, r, spin) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = spin + i * Math.PI / 4, rad = i % 2 ? r * 0.26 : r;
    ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
  }
  ctx.closePath(); ctx.fill();
}
function drawJudgementCore(f) {
  const c = judgeCenter(f);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (f.t < JUDGE_HIT) {
    const gather = clamp((f.t - 1.5) / (JUDGE_HIT - 1.5), 0, 1), pts = [];
    for (let i = 0; i < JUDGE_STARS; i++) {
      const p = judgePoint(f, i);
      pts.push({ x: lerp(p.x, c.x, gather), y: lerp(p.y, c.y, gather) });
    }
    // 별을 세 칸씩 이어 칠각별을 한 획씩 그림
    const drawn = clamp((f.t - 0.45) / 0.9, 0, 1) * JUDGE_STARS;
    ctx.strokeStyle = 'rgba(179,229,252,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < drawn; i++) {
      const a = pts[(i * 3) % JUDGE_STARS], b = pts[(i * 3 + 3) % JUDGE_STARS], k = Math.min(1, drawn - i);
      ctx.moveTo(a.x, a.y); ctx.lineTo(lerp(a.x, b.x, k), lerp(a.y, b.y, k));
    }
    ctx.stroke();
    pts.forEach((p, i) => {
      const k = clamp((f.t - i * 0.07) / 0.2, 0, 1);
      if (!k) return;
      ctx.fillStyle = 'rgba(100,180,255,0.35)'; ctx.beginPath(); ctx.arc(p.x, p.y, 22 * k, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffffff'; starShape(p.x, p.y, 20 * k, f.t * 2);
    });
    ctx.fillStyle = 'rgba(255,236,140,0.9)'; starShape(c.x, c.y, gather * 90, -f.t * 3);
    // 조준선
    ctx.strokeStyle = 'rgba(255,241,118,0.5)'; ctx.lineWidth = 2; ctx.setLineDash([8, 10]);
    ctx.beginPath(); ctx.ellipse(f.x, f.y, 150 - gather * 60, 22 - gather * 8, 0, 0, TAU); ctx.stroke();
  } else {
    const k = clamp(1 - (f.t - JUDGE_HIT) / 0.9, 0, 1);
    ctx.globalAlpha = k;
    for (let i = -2; i <= 2; i++) {
      const bx = f.x + i * 105, by = groundAt(bx);
      const main = i === 0;
      for (const [w, col] of [[main ? 150 : 46, 'rgba(64,196,255,0.35)'], [main ? 82 : 24, 'rgba(255,236,140,0.65)'], [main ? 30 : 8, '#ffffff']]) {
        ctx.strokeStyle = col; ctx.lineWidth = w * (0.35 + 0.65 * k);
        ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(bx, by); ctx.stroke();
      }
    }
    ctx.fillStyle = '#fffde7'; starShape(c.x, c.y, 130 * k + 20, f.t * 4);
  }
  ctx.restore();
}
/* 별의 심판 연출 보강: 밤하늘·바닥 마법진·유성우·십자 섬광·떠오르는 빛 */
function drawJudgement(f) {
  const c = judgeCenter(f), post = f.t - JUDGE_HIT, pre = f.t < JUDGE_HIT;
  const nightA = (pre ? Math.min(1, f.t / 0.5) : clamp(1 - post / 0.9, 0, 1)) * 0.5;
  ctx.save();
  ctx.fillStyle = `rgba(6,8,34,${nightA})`; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000);
  ctx.fillStyle = '#fff';
  for (let i = 0; i < fxN(90); i++) { // 반짝이는 별들
    const x = hash01(i * 3.7) * WW, y = hash01(i * 7.1) * (H * 0.62), tw = 0.5 + 0.5 * Math.sin(f.t * (2 + hash01(i) * 5) + i);
    ctx.globalAlpha = nightA * 1.6 * tw; ctx.beginPath(); ctx.arc(x, y, 0.8 + hash01(i * 2.2) * 2, 0, TAU); ctx.fill();
  }
  // 바닥 마법진: 천천히 돌며 점점 밝아짐
  const gather = clamp((f.t - 0.3) / 1.5, 0, 1), gy = f.y;
  if (pre || post < 0.5) {
    const ga = (pre ? gather : clamp(1 - post / 0.5, 0, 1)) * 0.85;
    ctx.globalAlpha = ga; ctx.globalCompositeOperation = 'lighter';
    for (const [rx, ry, sp] of [[150, 26, 1], [105, 18, -1.4]]) {
      ctx.strokeStyle = 'rgba(179,229,252,0.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(f.x, gy, rx, ry, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#e1f5fe';
      for (let i = 0; i < 7; i++) { const a = f.t * sp + i * TAU / 7; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * rx, gy + Math.sin(a) * ry, 4, 0, TAU); ctx.fill(); }
    }
    ctx.beginPath(); // 칠각별 문양 (납작하게)
    for (let i = 0; i < 7; i++) { const a = f.t * 0.8 + ((i * 3) % 7) * TAU / 7; const px = f.x + Math.cos(a) * 125, py = gy + Math.sin(a) * 22; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.closePath(); ctx.strokeStyle = 'rgba(255,236,140,0.8)'; ctx.stroke();
    // 마법진에서 솟는 빛줄기
    const g = ctx.createLinearGradient(0, gy - 360 * gather, 0, gy); g.addColorStop(0, 'rgba(179,229,252,0)'); g.addColorStop(1, 'rgba(179,229,252,0.35)');
    ctx.fillStyle = g; ctx.fillRect(f.x - 90 * gather, gy - 360 * gather, 180 * gather, 360 * gather);
  }
  ctx.restore();
  drawJudgementCore(f);
  if (pre) return;
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const fade = clamp(1 - post / 0.9, 0, 1);
  // 십자 섬광 (렌즈 플레어)
  ctx.globalAlpha = fade; ctx.fillStyle = '#fffde7';
  const L = 520 * Math.min(1, post * 6) * fade + 40;
  ctx.beginPath(); ctx.moveTo(c.x - L, c.y); ctx.lineTo(c.x, c.y - 8); ctx.lineTo(c.x + L, c.y); ctx.lineTo(c.x, c.y + 8); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(c.x, c.y - L * 0.9); ctx.lineTo(c.x + 7, c.y); ctx.lineTo(c.x, c.y + L * 0.9); ctx.lineTo(c.x - 7, c.y); ctx.closePath(); ctx.fill();
  // 유성우: 사선으로 줄줄이 떨어지는 별
  for (let i = 0; i < 18; i++) {
    const w = (post - hash01(i * 4.4) * 0.5) / 0.4; if (w < 0 || w > 1) continue;
    const sx = hash01(i * 8.3) * WW * 0.9 - 100, x = sx + w * 480, y = -60 + w * (H * 0.9);
    const tg = ctx.createLinearGradient(x, y, x - 150, y - 195); tg.addColorStop(0, 'rgba(255,255,255,0.95)'); tg.addColorStop(1, 'rgba(128,216,255,0)');
    ctx.strokeStyle = tg; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 150, y - 195); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill();
  }
  // 바닥에서 번지는 심판의 고리와 떠오르는 빛 입자
  ctx.strokeStyle = `rgba(255,241,118,${fade})`; ctx.lineWidth = 6 * fade + 1;
  ctx.beginPath(); ctx.ellipse(f.x, f.y, 60 + post * 680, 14 + post * 90, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#fff59d';
  for (let i = 0; i < fxN(36); i++) { const x = f.x + (hash01(i * 3.1) - 0.5) * 420, y = f.y - ((post * (120 + hash01(i * 6.7) * 240) + hash01(i) * 60) % 480); ctx.globalAlpha = fade * 0.8; ctx.beginPath(); ctx.arc(x, y, 2 + hash01(i * 2.3) * 3, 0, TAU); ctx.fill(); }
  ctx.restore();
}

function updateJudgement(f) {
  for (let i = 0; i < JUDGE_STARS; i++) if (f.t >= i * 0.07 && once(f, 'ding' + i)) Sfx.pop();
  if (f.t >= 1.5 && once(f, 'charge')) Sfx.siren();
  if (f.t >= JUDGE_HIT && once(f, 'smite')) {
    for (const e of legendFoes(f.owner)) {
      const off = Math.abs(e.x - f.x);
      if (off < 120) legendHit(f.owner, e, 0.45, f.lv, '#fff176');
      if (off < 270) legendHit(f.owner, e, 0.13, f.lv, '#80d8ff');
    }
    for (let i = -2; i <= 2; i++) {
      const bx = clamp(f.x + i * 105, 10, WW - 10);
      crater(bx, groundAt(bx), i ? 44 : 100 + f.lv * 10, i !== 0);
    }
    G.screenFlash = 0.9; G.shake = Math.max(G.shake, 34); Sfx.nuke();
    burst(f.x, f.y - 10, 50, { colors: ['#ffffff', '#fff59d', '#80d8ff'], speed: 620, life: 1.0, size: 4, grav: 0.4, kind: 'spark' });
  }
  return f.t < JUDGE_HIT + 0.9;
}

/* ---------- 궤도 폭격 위성: 한 줄기 광선이 지면을 가르며 휩씀 ---------- */
const SWEEP_START = 0.9, SWEEP_TIME = 1.3;
function sweepX(f, k) {
  const span = 170 + f.lv * 40;
  return clamp(f.x + f.dir * (k * 2 - 1) * span, 12, WW - 12);
}
function drawSweep(f) {
  ctx.save();
  const k = clamp((f.t - SWEEP_START) / SWEEP_TIME, 0, 1), top = -900;
  const a0 = sweepX(f, 0), b0 = sweepX(f, 1), firing = f.t >= SWEEP_START;
  // 하늘이 어두워지고 붉은 경고 조명
  const dk = (firing ? clamp(1 - (f.t - SWEEP_START - SWEEP_TIME) / 0.25, 0, 1) : Math.min(1, f.t / 0.4)) * 0.45;
  ctx.fillStyle = `rgba(14,2,10,${dk})`; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000);
  // 위성: 위에서 내려와 빔을 따라 이동
  const sx = firing ? sweepX(f, k) : a0, sy = firing ? 84 : lerp(-160, 84, 1 - (1 - clamp(f.t / 0.55, 0, 1)) ** 3);
  const on = f.t > 0.55;
  if (f.t < SWEEP_START) {
    // 조준: 지형을 따라 훑는 스캔선 + 양 끝 회전 조준 고리
    const scan = clamp((f.t - 0.45) / 0.4, 0, 1);
    ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 3; ctx.globalAlpha = 0.5 + 0.4 * Math.sin(f.t * 34);
    ctx.beginPath(); ctx.moveTo(sx, sy + 30); ctx.lineTo(a0, groundAt(a0)); ctx.stroke();
    ctx.globalAlpha = 0.9; ctx.lineWidth = 4; ctx.beginPath();
    const steps = 24;
    for (let i = 0; i <= steps * scan; i++) { const x = lerp(a0, b0, i / steps); const y = groundAt(x) - 8; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.stroke();
    for (const x of [a0, b0]) {
      const y = groundAt(x), r = 48 - 14 * Math.min(1, f.t / SWEEP_START);
      ctx.globalAlpha = 0.9; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, r, f.t * 3, f.t * 3 + Math.PI * 1.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x - r - 16, y); ctx.lineTo(x - r + 10, y); ctx.moveTo(x + r - 10, y); ctx.lineTo(x + r + 16, y); ctx.moveTo(x, y - r - 16); ctx.lineTo(x, y - r + 10); ctx.moveTo(x, y + r - 10); ctx.lineTo(x, y + r + 16); ctx.stroke();
    }
  } else {
    const x = sweepX(f, k), y = groundAt(x), over = k >= 1 ? clamp(1 - (f.t - SWEEP_START - SWEEP_TIME) / 0.25, 0, 1) : 1;
    // 지나간 자리: 녹아내린 붉은 흔적
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const [w, col] of [[16, 'rgba(255,60,20,0.45)'], [6, 'rgba(255,214,120,0.9)']]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.globalAlpha = Math.min(1, over * 1.1); ctx.beginPath();
      const n = Math.max(2, Math.floor(40 * k));
      for (let i = 0; i <= n; i++) { const xx = sweepX(f, k * i / n); const yy = groundAt(xx) - 2; if (i) ctx.lineTo(xx, yy); else ctx.moveTo(xx, yy); }
      ctx.stroke();
    }
    ctx.globalAlpha = over;
    const flick = 1 + Math.sin(f.t * 60) * 0.14;
    for (const [w, col] of [[110, 'rgba(255,23,68,0.22)'], [64, 'rgba(255,64,129,0.5)'], [30, 'rgba(255,170,200,0.85)'], [11, '#ffffff']]) {
      ctx.fillStyle = col; ctx.fillRect(x - w * flick / 2, sy, w * flick, y - sy);
    }
    // 빔을 타고 내려가는 에너지 고리
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) { const ry = sy + ((f.t * 1400 + i * 160) % (y - sy)); ctx.beginPath(); ctx.ellipse(x, ry, 30 + 10 * Math.sin(i), 7, 0, 0, TAU); ctx.stroke(); }
    // 착탄 불덩이와 충격파
    ctx.fillStyle = 'rgba(255,240,230,0.95)'; ctx.beginPath(); ctx.arc(x, y, 36 * flick, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,180,120,0.7)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(x, y, 70 + (f.t * 300) % 60, 18, 0, 0, TAU); ctx.stroke();
    // 위성 렌즈 충전 섬광
    const g = ctx.createRadialGradient(x, sy + 10, 4, x, sy + 10, 120); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,23,68,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, sy + 10, 120, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = firing && k >= 1 ? clamp(1 - (f.t - SWEEP_START - SWEEP_TIME) / 0.25, 0, 1) : 1; ctx.lineCap = 'butt';
  if (on || f.t >= 0.1) { ctx.save(); ctx.translate(sx, sy); satelliteBody(f.t, 1.0); ctx.restore(); }
  ctx.restore();
}
function updateSweep(f) {
  if (f.t < SWEEP_START) return true;
  if (once(f, 'fire')) { Sfx.lightning(); Sfx.siren(); }
  const k = clamp((f.t - SWEEP_START) / SWEEP_TIME, 0, 1);
  if (k < 1 || once(f, 'last')) {
    const x = sweepX(f, k);
    for (let s = 0; s <= 11; s++) {
      if (k >= s / 11 && once(f, 'cut' + s)) {
        const cx = sweepX(f, s / 11), cy = groundAt(cx);
        Terrain.carve(cx, cy + 6, 24 + f.lv * 3);
        igniteBarrels(cx, cy - 14, 40);
        burst(cx, cy, 12, { colors: ['#ff1744', '#ff80ab', '#ffffff'], speed: 380, life: 0.6, size: 3.5, kind: 'spark' });
      }
    }
    for (const e of legendFoes(f.owner)) {
      if (Math.abs(e.x - x) < 24 + 20 * e.stats.tankScale) hitOnce(f, e, e.roundMaxHp * (0.5 + 0.05 * (f.lv - 1)), '#ff4081');
    }
    G.shake = Math.max(G.shake, 12);
  }
  return f.t < SWEEP_START + SWEEP_TIME + 0.25;
}

/* ---------- 하늘 고래: 거대한 고래가 추락하며 해일 ---------- */
const WHALE_HIT = 1.4;
function drawWhale(f) {
  const k = clamp(f.t / WHALE_HIT, 0, 1), post = f.t - WHALE_HIT, start = -480 - (WW - W) * 0.3;
  const total = WHALE_HIT + 0.9;
  ctx.save();
  // 하늘이 깊은 바다빛으로 어두워짐
  {
    const a = (f.t < WHALE_HIT ? Math.min(1, f.t / 0.5) : clamp(1 - post / 0.9, 0, 1)) * 0.42;
    ctx.fillStyle = `rgba(2,22,58,${a})`; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000);
  }
  // 하늘의 물 소용돌이 (고래가 나오는 문)
  if (f.t < 1.15) {
    const a = Math.min(1, f.t / 0.3) * clamp((1.15 - f.t) / 0.4, 0, 1), cx = f.x, cy = 70;
    ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = `rgba(${i % 2 ? '129,212,250' : '225,245,254'},${a * (0.7 - i * 0.1)})`;
      ctx.beginPath(); ctx.ellipse(cx, cy, 70 + i * 48 + f.t * 20, 18 + i * 12, 0, f.t * (2.4 - i * 0.3) * (i % 2 ? 1 : -1), f.t * (2.4 - i * 0.3) * (i % 2 ? 1 : -1) + Math.PI * 1.5); ctx.stroke();
    }
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 190); g.addColorStop(0, `rgba(225,245,254,${a * 0.8})`); g.addColorStop(1, 'rgba(79,195,247,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 190, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  // 착지 경고: 바닥 그림자 + 좁혀지는 고리
  if (f.t < WHALE_HIT) {
    ctx.fillStyle = `rgba(0,10,40,${0.15 + k * 0.4})`;
    ctx.beginPath(); ctx.ellipse(f.x, f.y, 50 + k * 170, 9 + k * 18, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(129,212,250,${0.35 + 0.4 * Math.sin(f.t * 26) ** 2})`; ctx.lineWidth = 3; ctx.setLineDash([14, 10]);
    ctx.beginPath(); ctx.ellipse(f.x, f.y, 260 - k * 110, 30 - k * 8, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  }
  const wy = q => f.t < WHALE_HIT ? lerp(start, f.y - 70, q * q) : f.y - 70 + post * 130;
  // 낙하 궤적: 물보라·거품
  if (f.t < WHALE_HIT + 0.2) {
    ctx.globalCompositeOperation = 'lighter';
    for (let j = 1; j <= fxN(16); j++) {
      const q = k - j * 0.028; if (q <= 0) break;
      const x = f.x + f.dir * (hash01(j * 3.3) - 0.5) * 140 + Math.sin(f.t * 9 + j) * 14, y = wy(q) - 30 + (hash01(j * 7.1) - 0.5) * 90;
      ctx.fillStyle = `rgba(179,229,252,${0.55 * (1 - j / 17)})`; ctx.beginPath(); ctx.arc(x, y, 18 - j * 0.8, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${0.5 * (1 - j / 17)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x + 20, y - 18, 6 + (j % 3) * 3, 0, TAU); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // 고래
  const alpha = f.t < WHALE_HIT ? 1 : clamp(1 - post / 0.5, 0, 1);
  if (alpha > 0) {
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.translate(f.x, wy(k)); ctx.scale(f.dir * 1.12, 1.12); ctx.rotate(lerp(-0.25, 1.05, k));
    ctx.shadowColor = '#4fc3f7'; ctx.shadowBlur = 34;
    whaleBody(f.t);
    ctx.shadowBlur = 0;
    // 몸에서 빛나는 푸른 점무늬
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 9; i++) { const px = 110 - i * 30, py = -42 + Math.sin(i * 1.7) * 12; ctx.fillStyle = `rgba(128,222,255,${0.35 + 0.35 * Math.sin(f.t * 8 + i)})`; ctx.beginPath(); ctx.arc(px, py, 6 - (i % 3), 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  // 낙하 중 비
  if (f.t < WHALE_HIT) {
    ctx.strokeStyle = 'rgba(179,229,252,0.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < fxN(40); i++) { const x = f.x - 320 + hash01(i * 2.3) * 640, y = ((f.t * 900 + hash01(i * 5.9) * 900) % 900); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 26); ctx.stroke(); }
  }
  ctx.restore();
  if (f.t < WHALE_HIT) return;
  // ---- 착수 ----
  ctx.save();
  const fade = clamp(1 - post / 0.85, 0, 1), gy = f.y;
  // 물기둥
  const gk = Math.sin(clamp(post / 0.75, 0, 1) * Math.PI * 0.85);
  ctx.globalAlpha = fade;
  const gg = ctx.createLinearGradient(0, gy - 520 * gk, 0, gy);
  gg.addColorStop(0, 'rgba(225,245,254,0.9)'); gg.addColorStop(1, 'rgba(2,136,209,0.85)');
  ctx.fillStyle = gg; ctx.beginPath();
  ctx.moveTo(f.x - 80, gy + 8); ctx.quadraticCurveTo(f.x - 60, gy - 520 * gk * 0.6, f.x - 34, gy - 520 * gk); ctx.lineTo(f.x + 34, gy - 520 * gk);
  ctx.quadraticCurveTo(f.x + 60, gy - 520 * gk * 0.6, f.x + 80, gy + 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(f.x, gy - 520 * gk, 58, 20, 0, 0, TAU); ctx.fill();
  // 왕관 모양 물보라
  for (let i = -6; i <= 6; i++) {
    const h = (210 - Math.abs(i) * 22) * gk, bx = f.x + i * 34;
    ctx.fillStyle = 'rgba(129,212,250,0.85)'; ctx.beginPath(); ctx.moveTo(bx - 14, gy + 6); ctx.quadraticCurveTo(bx + i * 8, gy - h * 0.7, bx + i * 16, gy - h); ctx.quadraticCurveTo(bx + 6, gy - h * 0.4, bx + 14, gy + 6); ctx.fill();
  }
  // 충격파
  ctx.strokeStyle = `rgba(255,255,255,${0.9 * fade})`; ctx.lineWidth = 8 * fade + 1;
  ctx.beginPath(); ctx.ellipse(f.x, gy, 40 + post * 620, 12 + post * 80, 0, 0, TAU); ctx.stroke();
  // 무지개
  if (post > 0.25) {
    const ra = clamp((post - 0.25) / 0.2, 0, 1) * clamp((total - f.t) / 0.4, 0, 1) * 0.55;
    ['#ff5252', '#ffb74d', '#fff176', '#81c784', '#4fc3f7', '#9575cd'].forEach((c, i) => { ctx.globalAlpha = ra; ctx.strokeStyle = c; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(f.x, gy + 30, 340 - i * 12, Math.PI, TAU); ctx.stroke(); });
  }
  // 후두둑 떨어지는 물방울
  ctx.globalAlpha = fade; ctx.fillStyle = 'rgba(179,229,252,0.9)';
  for (let i = 0; i < fxN(36); i++) { const a = hash01(i * 4.1) * Math.PI, sp = 300 + hash01(i * 8.3) * 420, tt = post, x = f.x + Math.cos(a) * sp * tt * (i % 2 ? 1 : -1), y = gy - Math.sin(a) * sp * tt * 1.4 + 900 * tt * tt; ctx.beginPath(); ctx.arc(x, Math.min(y, gy + 6), 4 + hash01(i) * 4, 0, TAU); ctx.fill(); }
  // 양옆으로 달리는 해일 (거품 포함)
  const reach = post * 520;
  for (const side of [-1, 1]) {
    const x = f.x + side * reach;
    if (x < 0 || x >= WW) continue;
    const wg = groundAt(x), h = 150 * clamp(1 - post / 1.1, 0.2, 1);
    ctx.globalAlpha = clamp(1 - post / 0.9, 0, 1);
    ctx.fillStyle = 'rgba(41,182,246,0.82)';
    ctx.beginPath(); ctx.moveTo(x - side * 150, wg + 4); ctx.quadraticCurveTo(x - side * 30, wg - h * 0.4, x + side * 8, wg - h);
    ctx.quadraticCurveTo(x + side * 70, wg - h * 0.7, x + side * 34, wg + 4); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(x + side * (28 - i * 6), wg - h + 10 + (i % 3) * 8 + Math.sin(f.t * 14 + i) * 4, 5 + (i % 2) * 3, 0, TAU); ctx.fill(); }
  }
  ctx.restore();
}
function updateWhale(f) {
  if (once(f, 'call')) Sfx.ufo();
  if (f.t < WHALE_HIT) return true;
  if (once(f, 'crash')) {
    for (const e of within(f.owner, f.x, f.y, 130 + f.lv * 14)) legendHit(f.owner, e, 0.42, f.lv, '#0288d1');
    crater(f.x, f.y, 115 + f.lv * 14);
    G.screenFlash = 0.6; G.shake = Math.max(G.shake, 44); Sfx.nuke();
    burst(f.x, f.y - 20, 90, { colors: ['#e1f5fe', '#4fc3f7', '#0288d1', '#ffffff'], speed: 720, life: 1.3, size: 5, kind: 'spark' });
  }
  const reach = (f.t - WHALE_HIT) * 520;
  if (reach < 430) {
    for (const e of legendFoes(f.owner)) {
      if (Math.abs(e.x - f.x) <= reach && hitOnce(f, e, e.roundMaxHp * 0.16, '#4fc3f7')) launch(e, (e.x >= f.x ? 1 : -1) * 380, -360);
    }
  }
  return f.t < WHALE_HIT + 0.9;
}

/* ---------- 성검 강림: 거대한 검이 꽂히고 검기가 퍼짐 ---------- */
const SWORD_HIT = 1.15;
// 성검 한 자루 (검끝이 (0,0), 위로 자라남) — 칼날·금빛 가드·감긴 손잡이·보석 자루머리
function holySwordShape(glow) {
  const L = 290;
  ctx.save();
  ctx.shadowColor = '#ffe082'; ctx.shadowBlur = glow;
  // 칼날 (왼쪽은 밝게, 오른쪽은 푸르게)
  let g = ctx.createLinearGradient(-24, 0, 24, 0);
  g.addColorStop(0, '#e3f2fd'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(0.5, '#b3d9ff'); g.addColorStop(1, '#5c9fe0');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(12, -34); ctx.lineTo(23, -L + 8); ctx.lineTo(18, -L); ctx.lineTo(-18, -L); ctx.lineTo(-23, -L + 8); ctx.lineTo(-12, -34); ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2; ctx.stroke();
  // 피홈과 룬
  ctx.strokeStyle = '#ffca28'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -40); ctx.lineTo(0, -L + 20); ctx.stroke();
  ctx.fillStyle = '#ffe082';
  for (let i = 0; i < 5; i++) { const y = -80 - i * 40; ctx.beginPath(); ctx.moveTo(0, y - 8); ctx.lineTo(7, y); ctx.lineTo(0, y + 8); ctx.lineTo(-7, y); ctx.closePath(); ctx.fill(); }
  // 가드: 위로 휘어진 금빛 날개
  const gy = -L - 6;
  g = ctx.createLinearGradient(0, gy - 30, 0, gy + 22);
  g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ffc107'); g.addColorStop(1, '#b26a00');
  ctx.fillStyle = g; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, gy + 20);
  ctx.quadraticCurveTo(-52, gy + 26, -98, gy - 26); ctx.quadraticCurveTo(-60, gy - 6, -28, gy - 8);
  ctx.lineTo(-18, gy - 18); ctx.lineTo(18, gy - 18); ctx.lineTo(28, gy - 8);
  ctx.quadraticCurveTo(60, gy - 6, 98, gy - 26); ctx.quadraticCurveTo(52, gy + 26, 0, gy + 20);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // 손잡이
  const hy = gy - 18;
  ctx.fillStyle = '#3e2723'; ctx.fillRect(-8, hy - 64, 16, 64);
  ctx.strokeStyle = '#d7a64a'; ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-8, hy - 6 - i * 10); ctx.lineTo(8, hy - 14 - i * 10); ctx.stroke(); }
  // 자루머리
  ctx.fillStyle = '#ffc107'; ctx.beginPath(); ctx.arc(0, hy - 74, 15, 0, TAU); ctx.fill(); ctx.strokeStyle = '#7a4a00'; ctx.stroke();
  ctx.fillStyle = '#29b6f6'; ctx.beginPath(); ctx.arc(0, hy - 74, 8, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(-3, hy - 77, 3, 0, TAU); ctx.fill();
  // 가드 한가운데 루비
  ctx.fillStyle = '#e53935'; ctx.beginPath(); ctx.moveTo(0, gy - 12); ctx.lineTo(9, gy + 2); ctx.lineTo(0, gy + 14); ctx.lineTo(-9, gy + 2); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawExcalibur(f) {
  ctx.save();
  const out = clamp((f.t - SWORD_HIT - 0.8) / 0.4, 0, 1);
  // 바닥 마법진 (이중 고리 + 회전하는 육망성 + 룬 점)
  ctx.globalAlpha = (1 - out) * Math.min(1, f.t * 3);
  ctx.strokeStyle = '#ffe082'; ctx.lineWidth = 3;
  for (const r of [112, 84]) { ctx.beginPath(); ctx.ellipse(f.x, f.y, r, r * 0.2, 0, 0, TAU); ctx.stroke(); }
  for (let i = 0; i < 6; i++) {
    const a = f.t * 2.4 + i * TAU / 6, b = a + TAU / 3;
    ctx.beginPath(); ctx.moveTo(f.x + Math.cos(a) * 112, f.y + Math.sin(a) * 22); ctx.lineTo(f.x + Math.cos(b) * 112, f.y + Math.sin(b) * 22); ctx.stroke();
  }
  ctx.fillStyle = '#fff8c4';
  for (let i = 0; i < 12; i++) { const a = -f.t * 1.6 + i * TAU / 12; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * 98, f.y + Math.sin(a) * 19.6, 3.2, 0, TAU); ctx.fill(); }
  // 하늘에서 내려오는 빛줄기 + 검
  const high = Math.max(60, f.y - 600);
  const fall = clamp((f.t - 0.8) / (SWORD_HIT - 0.8), 0, 1);
  const tip = lerp(high, f.y + 26, fall * fall * fall);
  const fade = (1 - out) * clamp(f.t / 0.5, 0, 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade * 0.5 * (1 - fall * 0.4);
  const beam = ctx.createLinearGradient(0, 0, 0, f.y);
  beam.addColorStop(0, 'rgba(255,245,190,0)'); beam.addColorStop(0.6, 'rgba(255,236,150,0.55)'); beam.addColorStop(1, 'rgba(255,255,255,0.8)');
  ctx.fillStyle = beam; ctx.fillRect(f.x - 38, 0, 76, f.y + 10);
  ctx.restore();
  ctx.globalAlpha = fade;
  ctx.translate(f.x, tip);
  const halo = ctx.createRadialGradient(0, -200, 10, 0, -200, 230);
  halo.addColorStop(0, 'rgba(255,245,170,0.5)'); halo.addColorStop(1, 'rgba(255,224,130,0)');
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = halo; ctx.fillRect(-240, -440, 480, 480); ctx.restore();
  holySwordShape(30);
  // 칼날을 따라 흐르는 반짝임
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const sh = ((f.t * 1.4) % 1) * 280;
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(0, -sh - 20, 7, 0, TAU); ctx.fill();
  ctx.restore();
  ctx.restore();
  // 하늘에서 내리는 빛 깃털
  if (f.t < SWORD_HIT + 1.0) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const q = ((f.t * 0.55 + i * 0.137) % 1), x = f.x + Math.sin(i * 12.9) * 120 + Math.sin(f.t * 3 + i) * 14, y = f.y - 480 + q * 500;
      ctx.globalAlpha = (1 - out) * Math.sin(q * Math.PI) * 0.8; ctx.fillStyle = '#fff3a0';
      ctx.beginPath(); ctx.ellipse(x, y, 3, 9, 0.5 + Math.sin(i) * 0.4, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
  if (f.t >= SWORD_HIT) {
    const w = f.t - SWORD_HIT, k = clamp(1 - w / 0.8, 0, 1);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = k;
    // 충격 빛기둥 + 십자 섬광
    const col = ctx.createLinearGradient(f.x - 60, 0, f.x + 60, 0);
    col.addColorStop(0, 'rgba(255,224,130,0)'); col.addColorStop(0.5, 'rgba(255,255,255,0.85)'); col.addColorStop(1, 'rgba(255,224,130,0)');
    ctx.fillStyle = col; ctx.fillRect(f.x - 60 * k, f.y - 720, 120 * k, 730);
    ctx.fillStyle = 'rgba(255,236,150,0.7)';
    ctx.beginPath(); ctx.moveTo(f.x - 340 * (1 - k * 0.3), f.y - 130); ctx.lineTo(f.x, f.y - 130 - 20 * k); ctx.lineTo(f.x + 340 * (1 - k * 0.3), f.y - 130); ctx.lineTo(f.x, f.y - 130 + 20 * k); ctx.closePath(); ctx.fill();
    // 퍼져 나가는 충격 고리
    ctx.strokeStyle = '#fff8c4'; ctx.lineWidth = 6 * k + 1;
    ctx.beginPath(); ctx.ellipse(f.x, f.y, 40 + w * 520, 8 + w * 90, 0, 0, TAU); ctx.stroke();
    // 땅을 달리는 초승달 검기 (꼬리 잔상 포함)
    const reach = Math.min(440, w * 760);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const rr = Math.max(0, reach - j * 38), x = clamp(f.x + side * rr, 0, WW - 1), gy = groundAt(x);
        ctx.globalAlpha = k * (1 - j * 0.24);
        ctx.strokeStyle = j ? '#ffe082' : '#ffffff'; ctx.lineWidth = 14 - j * 3;
        ctx.beginPath(); ctx.arc(x - side * 42, gy - 46, 62, side > 0 ? -1.15 : Math.PI - 1.15, side > 0 ? 1.15 : Math.PI + 1.15); ctx.stroke();
      }
    }
    // 솟는 불꽃 입자
    ctx.fillStyle = '#fff3a0';
    for (let i = 0; i < 22; i++) {
      const a = -Math.PI / 2 + (i / 21 - 0.5) * 2.4, d = w * (240 + (i % 5) * 70);
      ctx.globalAlpha = k * 0.9; ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d + w * w * 260, 3 + (i % 3), 0, TAU); ctx.fill();
    }
    ctx.restore();
    // 땅에 꽂혀 남는 검 (빛이 사라질 때까지)
    ctx.save(); ctx.globalAlpha = 1 - out; ctx.translate(f.x, f.y + 26); holySwordShape(14 + 20 * k); ctx.restore();
  }
  ctx.restore();
}
function updateExcalibur(f) {
  if (once(f, 'sing')) Sfx.phoenix();
  if (f.t < SWORD_HIT) return true;
  if (once(f, 'stab')) {
    for (const e of within(f.owner, f.x, f.y, 100 + f.lv * 10)) legendHit(f.owner, e, 0.43, f.lv, '#fff59d');
    crater(f.x, f.y, 82 + f.lv * 10);
    G.screenFlash = 0.8; G.shake = Math.max(G.shake, 36); Sfx.lightning();
  }
  const reach = Math.min(440, (f.t - SWORD_HIT) * 760);
  for (const e of legendFoes(f.owner)) {
    if (Math.abs(e.x - f.x) <= reach) hitOnce(f, e, e.roundMaxHp * 0.17, '#ffe082');
  }
  return f.t < SWORD_HIT + 1.2;
}

/* ---------- 대지의 거신: 땅속에서 거대한 주먹이 솟구침 ---------- */
const TITAN_HIT = 1.0;
function drawTitanCore(f) {
  ctx.save();
  const base = f.base;
  if (f.t < TITAN_HIT) {
    // 갈라지는 땅
    const k = f.t / TITAN_HIT;
    ctx.strokeStyle = '#ff9100'; ctx.lineWidth = 4;
    for (let i = 0; i < 7; i++) {
      const dir = i - 3;
      ctx.beginPath(); ctx.moveTo(f.x, base);
      ctx.lineTo(f.x + dir * 22 * k + Math.sin(i * 5) * 8, base + 10 + (i % 3) * 5);
      ctx.lineTo(f.x + dir * 46 * k, base + 4 + (i % 2) * 14);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(255,145,0,${0.2 + 0.2 * Math.sin(f.t * 30)})`;
    ctx.beginPath(); ctx.ellipse(f.x, base, 90 * k, 16 * k, 0, 0, TAU); ctx.fill();
  } else {
    const w = f.t - TITAN_HIT;
    const up = w < 0.18 ? w / 0.18 : w < 0.8 ? 1 : clamp(1 - (w - 0.8) / 0.45, 0, 1);
    ctx.beginPath(); ctx.rect(f.x - 200, base - 700, 400, 716); ctx.clip();
    ctx.translate(f.x, base + 300 - up * 400);
    const g = ctx.createLinearGradient(-80, 0, 80, 0);
    g.addColorStop(0, '#4e342e'); g.addColorStop(0.45, '#a1887f'); g.addColorStop(1, '#5d4037');
    ctx.fillStyle = g; ctx.strokeStyle = '#2b1b14'; ctx.lineWidth = 4;
    rr(-44, 40, 88, 320, 18); ctx.fill(); ctx.stroke(); // 팔
    rr(-76, -52, 152, 112, 28); ctx.fill(); ctx.stroke(); // 주먹
    for (let i = 0; i < 4; i++) { rr(-74 + i * 37, -92, 35, 62, 15); ctx.fill(); ctx.stroke(); }
    rr(54, -8, 48, 66, 20); ctx.fill(); ctx.stroke(); // 엄지
    ctx.strokeStyle = '#ffab40'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-50, -10); ctx.lineTo(-14, 18); ctx.lineTo(-30, 48); ctx.moveTo(22, 66); ctx.lineTo(2, 130); ctx.lineTo(24, 190); ctx.stroke();
  }
  ctx.restore();
}
/* 대지의 거신 연출 보강: 떠오르는 바위·먼지·낙석·충격파 */
function drawTitan(f) {
  const base = f.base, w = f.t - TITAN_HIT;
  ctx.save();
  // 땅 울림 전: 어두운 노을빛, 떠오르는 바위 조각, 먼지
  if (f.t < TITAN_HIT) {
    const k = f.t / TITAN_HIT;
    ctx.fillStyle = `rgba(25,10,0,${0.28 * k})`; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000);
    for (let i = 0; i < fxN(16); i++) {
      const rx = f.x + (hash01(i * 5.1) - 0.5) * 230, ry = base - k * (30 + hash01(i * 2.7) * 120) - hash01(i) * 20, sz = 6 + hash01(i * 8.8) * 10;
      ctx.save(); ctx.translate(rx, ry); ctx.rotate(f.t * 3 + i); ctx.fillStyle = i % 3 ? '#6d4c41' : '#8d6e63';
      ctx.beginPath(); ctx.moveTo(-sz, sz * 0.3); ctx.lineTo(-sz * 0.2, -sz); ctx.lineTo(sz, -sz * 0.2); ctx.lineTo(sz * 0.6, sz); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.fillStyle = `rgba(160,130,100,${0.35 * k})`;
    for (let i = 0; i < 10; i++) { const dx = (hash01(i * 3.3) - 0.5) * 300; ctx.beginPath(); ctx.arc(f.x + dx, base + 6, 22 + 14 * Math.sin(f.t * 6 + i), 0, TAU); ctx.fill(); }
  }
  ctx.restore();
  drawTitanCore(f);
  if (w < 0) return;
  ctx.save();
  const fade = clamp(1 - w / 1.0, 0, 1);
  // 거대한 먼지 기둥과 충격파
  ctx.fillStyle = `rgba(150,120,90,${0.55 * fade})`;
  for (let i = 0; i < 14; i++) { const side = i % 2 ? 1 : -1, d = Math.min(1, w * 3) * (30 + i * 16) * side; ctx.beginPath(); ctx.arc(f.x + d, base - Math.min(1, w * 2.5) * (10 + (i % 5) * 18), 24 + (i % 4) * 8 + w * 28, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = `rgba(255,213,150,${0.8 * fade})`; ctx.lineWidth = 7 * fade + 1;
  ctx.beginPath(); ctx.ellipse(f.x, base, 40 + w * 620, 12 + w * 80, 0, 0, TAU); ctx.stroke();
  // 날아올랐다 떨어지는 낙석
  for (let i = 0; i < fxN(22); i++) {
    const vx = (hash01(i * 4.9) - 0.5) * 760, vy = -(380 + hash01(i * 6.3) * 520), x = f.x + vx * w, y = base + vy * w + 1300 * w * w;
    if (y > base + 6 || w > 1.15) continue;
    const sz = 7 + hash01(i * 2.9) * 12;
    ctx.save(); ctx.translate(x, y); ctx.rotate(w * 8 + i); ctx.fillStyle = i % 2 ? '#5d4037' : '#a1887f'; ctx.strokeStyle = '#2b1b14'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-sz, sz * 0.4); ctx.lineTo(-sz * 0.3, -sz); ctx.lineTo(sz, -sz * 0.3); ctx.lineTo(sz * 0.5, sz); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  // 용암빛 균열
  ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = `rgba(255,145,0,${0.8 * fade})`; ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = -3; i <= 3; i++) { const ex = f.x + i * 52 * Math.min(1, w * 3); ctx.beginPath(); ctx.moveTo(f.x + i * 6, base); ctx.lineTo(ex, base + 4 + (i % 2) * 6); ctx.stroke(); }
  ctx.restore();
}

function updateTitan(f) {
  if (f.t < TITAN_HIT) {
    G.shake = Math.max(G.shake, 3 + f.t * 9);
    if (once(f, 'rumble')) Sfx.drill();
    return true;
  }
  if (once(f, 'punch')) {
    G.screenFlash = 0.4; G.shake = Math.max(G.shake, 40); Sfx.explosion(130); Sfx.thud();
    burst(f.x, f.base, 60, { colors: getDirtColors(), speed: 560, life: 1.2, size: 7, ground: true, spread: 2.2, kind: 'debris' });
    for (const e of legendFoes(f.owner)) {
      if (Math.abs(e.x - f.x) < 105 && hitOnce(f, e, e.roundMaxHp * (0.58 + 0.06 * (f.lv - 1)), '#ffab40')) launch(e, (e.x >= f.x ? 1 : -1) * 90, -720);
    }
    Terrain.carve(f.x, f.base + 24, 52);
  }
  return f.t < TITAN_HIT + 1.25;
}

/* ---------- 폭주 열차 (영웅) ---------- */
const TRAIN_WARN = 0.7, TRAIN_SPEED = 950;
const trainFront = f => f.x - f.dir * 620 + f.dir * Math.max(0, f.t - TRAIN_WARN) * TRAIN_SPEED;
function drawTrain(f) {
  ctx.save();
  if (f.t < TRAIN_WARN) {
    ctx.globalAlpha = 0.4 + 0.5 * Math.abs(Math.sin(f.t * 14));
    ctx.strokeStyle = '#ffea00'; ctx.lineWidth = 4; ctx.setLineDash([16, 12]);
    ctx.beginPath();
    for (let i = -12; i <= 12; i++) { const x = clamp(f.x + i * 48, 0, WW - 1); ctx.lineTo(x, groundAt(x) - 8); }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.font = `44px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('⚠️', f.x, f.y - 90);
  } else {
    const front = trainFront(f);
    for (let car = 3; car >= 0; car--) {
      const x = front - f.dir * car * 92;
      if (x < -60 || x > WW + 60 || Math.abs(x - f.x) > 660) continue;
      const y = groundAt(x), tilt = Math.atan2(groundAt(x + 30) - groundAt(x - 30), 60);
      ctx.save(); ctx.translate(x, y - 6); ctx.rotate(clamp(tilt, -0.6, 0.6)); ctx.scale(f.dir, 1);
      ctx.fillStyle = car ? (car % 2 ? '#1565c0' : '#2e7d32') : '#c62828';
      rr(-42, -50, 84, 40, 8); ctx.fill();
      if (!car) {
        ctx.fillStyle = '#8e0000'; rr(-40, -78, 38, 32, 6); ctx.fill();
        ctx.fillStyle = '#212121'; ctx.fillRect(14, -70, 14, 22); ctx.fillRect(10, -76, 22, 8);
        ctx.fillStyle = '#ffd54f'; ctx.beginPath(); ctx.moveTo(42, -22); ctx.lineTo(66, -4); ctx.lineTo(42, -4); ctx.fill();
      }
      ctx.fillStyle = '#fff59d'; for (let i = 0; i < 3; i++) ctx.fillRect(-32 + i * 24, car ? -42 : -40, 15, 13);
      ctx.fillStyle = '#111';
      for (const wx of [-26, 2, 28]) { ctx.beginPath(); ctx.arc(wx, -6, 11, 0, TAU); ctx.fill(); }
      ctx.restore();
    }
  }
  ctx.restore();
}
function updateTrain(f) {
  if (f.t < TRAIN_WARN) {
    if (once(f, 'horn')) Sfx.siren();
    return true;
  }
  const front = trainFront(f);
  for (const e of legendFoes(f.owner)) {
    const passed = f.dir > 0 ? front >= e.x : front <= e.x;
    if (passed && Math.abs(e.x - f.x) < 560 && hitOnce(f, e, 28 + f.lv * 9, '#ff8a65')) {
      launch(e, f.dir * 420, -430);
      Sfx.explosion(60); G.shake = Math.max(G.shake, 22);
    }
  }
  if (Math.random() < 0.7) P(front - f.dir * 20, groundAt(front) - 80, fxRand(-30, 30), fxRand(-90, -40), { life: 0.8, size: 9, grow: 14, color: '#cfd8dc', grav: -0.05, kind: 'smoke' });
  G.shake = Math.max(G.shake, 4);
  return Math.abs(front - f.x) < 640 || f.t < TRAIN_WARN + 0.4;
}

/* ---------- 사신의 낫 (영웅): 남은 체력에 비례해 벰 ---------- */
const REAP_HIT = 0.95;
function drawReaper(f) {
  const e = f.target;
  ctx.save();
  const w = f.t - REAP_HIT;
  ctx.globalAlpha = w < 0 ? clamp(f.t / 0.35, 0, 1) : clamp(1 - w / 0.55, 0, 1);
  const x = e.x, y = e.y - 62;
  // 검은 두건
  ctx.fillStyle = 'rgba(18,6,30,0.9)';
  ctx.beginPath(); ctx.moveTo(x - 52, y + 20); ctx.quadraticCurveTo(x - 36, y - 92, x, y - 96); ctx.quadraticCurveTo(x + 36, y - 92, x + 52, y + 20);
  ctx.lineTo(x + 26, y + 4); ctx.lineTo(x + 9, y + 24); ctx.lineTo(x - 9, y + 4); ctx.lineTo(x - 28, y + 24); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff1744'; for (const ex of [-11, 11]) { ctx.beginPath(); ctx.arc(x + ex, y - 55, 4.5, 0, TAU); ctx.fill(); }
  // 휘두르는 낫
  const swing = w < -0.18 ? -2.3 : lerp(-2.3, 1.1, clamp((w + 0.18) / 0.22, 0, 1));
  ctx.translate(x, y - 30); ctx.rotate(swing);
  ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(0, 20); ctx.lineTo(0, -108); ctx.stroke();
  ctx.fillStyle = '#eceff1'; ctx.beginPath(); ctx.moveTo(0, -112); ctx.quadraticCurveTo(66, -128, 104, -62); ctx.quadraticCurveTo(54, -98, 0, -90); ctx.fill();
  ctx.restore();
  if (w >= 0 && w < 0.4) {
    ctx.save(); ctx.globalAlpha = 1 - w / 0.4; ctx.strokeStyle = '#fff'; ctx.lineWidth = 9 * (1 - w / 0.4) + 2;
    ctx.beginPath(); ctx.moveTo(e.x - 90, e.y - 80); ctx.quadraticCurveTo(e.x + 40, e.y - 40, e.x + 80, e.y + 20); ctx.stroke();
    ctx.restore();
  }
}
function updateReaper(f) {
  const e = f.target;
  if (!e.alive && !f.done.cut) return false;
  if (f.t >= REAP_HIT && once(f, 'cut')) {
    Sfx.hit(); G.shake = Math.max(G.shake, 16); G.screenFlash = Math.max(G.screenFlash, 0.3);
    damageTank(e, Math.round(e.hp * (0.13 + f.lv * 0.05)) + 6, '#ce93d8', f.owner);
    burst(e.x, e.y - 18, 30, { colors: ['#4a148c', '#ce93d8', '#ffffff'], speed: 300, life: 0.8, size: 4, grav: 0.4, kind: 'spark' });
  }
  return f.t < REAP_HIT + 0.55;
}

/* ---------- 궤도 강타: 정찰 위성 격추 보상 ---------- */
// 조준 표시 → 거대한 열기둥이 몇 초 동안 한 구역을 통째로 태움
const STRIKE_MARK = 1.5, STRIKE_TIME = 3.4, STRIKE_TICKS = 12;
const strikeRadius = () => 165 * Math.min(1.4, mapSpeed());

function spawnOrbitalStrike(x, owner) {
  G.fields.push({ type: 'strike', x, y: groundAt(x), owner, t: 0, R: strikeRadius(), ticks: 0, focus: true, done: {} });
  showBanner('🛰️ 궤도 강타', `${owner.name}: 폭격 좌표 확정!`, '#ff9100', 1.5);
  Sfx.siren();
}

function updateStrike(f, dt) {
  if (f.t < STRIKE_MARK) {
    for (let i = 1; i <= 4; i++) if (f.t >= STRIKE_MARK * i / 5 && once(f, 'beep' + i)) Sfx.cardMove();
    return true;
  }
  if (once(f, 'ignite')) {
    Sfx.nuke(); Sfx.lightning();
    G.screenFlash = Math.max(G.screenFlash, 0.8);
    G.rings.push({ x: f.x, y: groundAt(f.x), max: f.R * 2.4, t: 0, life: 0.7, color: '255,171,64' });
  }
  const k = (f.t - STRIKE_MARK) / STRIKE_TIME;
  if (k < 1) {
    G.shake = Math.max(G.shake, 20);
    while (f.ticks < STRIKE_TICKS && k >= f.ticks / STRIKE_TICKS) {
      f.ticks++;
      for (const e of hostileTanks(f.owner)) {
        if (Math.abs(e.x - f.x) > f.R + 16 * e.stats.tankScale) continue;
        // 끝까지 맞으면 라운드 체력의 85% (한 턴 피해 제한을 무시하는 격추 보상)
        damageTank(e, Math.max(90, e.roundMaxHp * 0.85) / STRIKE_TICKS, '#ffab40', f.owner, true);
      }
      for (let i = 0; i < 3; i++) {
        const cx = f.x + rand(-f.R * 0.8, f.R * 0.8), cy = groundAt(cx);
        Terrain.carve(cx, cy + 4, rand(22, 38));
        igniteBarrels(cx, cy - 14, 50);
      }
      if (f.ticks % 3 === 1) { Sfx.explosion(70); blastFX(f.x + fxRand(-f.R * 0.6, f.R * 0.6), groundAt(f.x), 70, false); }
    }
    if (Math.random() < 0.9) burst(f.x + fxRand(-f.R, f.R), groundAt(f.x), 4, { colors: ['#fff3e0', '#ffab40', '#ff3d00'], speed: 520, life: 0.8, size: 4, grav: 0.35, kind: 'spark' });
  }
  return f.t < STRIKE_MARK + STRIKE_TIME + 0.6;
}

function drawStrike(f) {
  const gy = groundAt(f.x), top = -2600, R = f.R;
  ctx.save();
  if (f.t < STRIKE_MARK) {
    const k = f.t / STRIKE_MARK, blink = 0.65 + 0.35 * Math.sin(f.t * (14 + k * 30));
    ctx.fillStyle = `rgba(255,145,0,${0.1 + 0.12 * k})`; ctx.fillRect(f.x - R, top, R * 2, gy - top);
    ctx.globalAlpha = blink; ctx.strokeStyle = '#ffab40'; ctx.lineWidth = 3;
    ctx.setLineDash([18, 12]); ctx.lineDashOffset = -f.t * 90;
    ctx.beginPath(); ctx.moveTo(f.x - R, top); ctx.lineTo(f.x - R, gy + 30); ctx.moveTo(f.x + R, top); ctx.lineTo(f.x + R, gy + 30); ctx.stroke();
    ctx.setLineDash([]);
    // 납작하게 눕힌 조준 표식
    ctx.translate(f.x, gy); ctx.scale(1, 0.32);
    for (const [mul, spin] of [[1, 1.4], [0.68, -2.2], [0.36, 3]]) {
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const a = f.t * spin + i * TAU / 6, rad = R * mul * (1 + 0.5 * (1 - k) * (1 - k));
        if (i) ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); else ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.lineWidth = 7; ctx.stroke();
    }
  } else {
    const age = f.t - STRIKE_MARK, k = age / STRIKE_TIME;
    const open = Math.min(1, age / 0.18), fade = k < 1 ? 1 : clamp(1 - (age - STRIKE_TIME) / 0.55, 0, 1);
    const w = R * 2 * open * (0.25 + 0.75 * fade) * (1 + Math.sin(f.t * 47) * 0.035);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade;
    for (const [mul, col] of [[1.35, 'rgba(255,61,0,0.22)'], [1, 'rgba(255,109,0,0.5)'], [0.72, 'rgba(255,171,64,0.6)'], [0.42, 'rgba(255,224,150,0.75)'], [0.17, '#ffffff']]) {
      ctx.fillStyle = col; ctx.fillRect(f.x - w * mul / 2, top, w * mul, gy - top + 40);
    }
    // 기둥을 따라 쏟아지는 에너지 줄기
    ctx.fillStyle = 'rgba(255,245,215,0.55)';
    for (let i = 0; i < 34; i++) {
      const sx = f.x + Math.sin(i * 91.7) * w * 0.48, len = 70 + (i % 5) * 34;
      const sy = ((i * 173 + f.t * (1500 + (i % 7) * 190)) % (gy + 700)) - 700;
      ctx.fillRect(sx, sy, 3 + (i % 3) * 2, Math.max(0, Math.min(len, gy - sy)));
    }
    // 바닥 충격 고리
    ctx.translate(f.x, gy); ctx.scale(1, 0.3);
    ctx.fillStyle = 'rgba(255,190,90,0.55)'; ctx.beginPath(); ctx.arc(0, 0, w * 0.72, 0, TAU); ctx.fill();
    ctx.lineWidth = 9;
    for (let i = 0; i < 3; i++) {
      const p = (f.t * 1.6 + i / 3) % 1;
      ctx.strokeStyle = `rgba(255,235,180,${1 - p})`; ctx.beginPath(); ctx.arc(0, 0, w * (0.55 + p * 0.7), 0, TAU); ctx.stroke();
    }
  }
  ctx.restore();
}

const LEGEND_FIELDS = {
  strike: { update: updateStrike, draw: drawStrike },
  dragon: { update: updateDragon, draw: drawDragon },
  judgement: { update: updateJudgement, draw: drawJudgement },
  sweep: { update: updateSweep, draw: drawSweep },
  whale: { update: updateWhale, draw: drawWhale },
  excalibur: { update: updateExcalibur, draw: drawExcalibur },
  titan: { update: updateTitan, draw: drawTitan },
  train: { update: updateTrain, draw: drawTrain },
  reaper: { update: updateReaper, draw: drawReaper }
};

/* ---------- 카드 훅 ---------- */
function hookSatellite(ctx_, owner) {
  if (!legendOnce(ctx_, 'satellite')) return;
  spawnLegend('sweep', ctx_, owner, owner.stats.satellite, { dir: dirToEnemy(owner, ctx_.x) });
  legendCutin(owner, 'satellite');
}
function hookDragon(ctx_, owner) {
  if (!legendOnce(ctx_, 'dragon')) return;
  spawnLegend('dragon', ctx_, owner, owner.stats.dragon, { dir: dirToEnemy(owner, ctx_.x) });
  legendCutin(owner, 'dragon');
}
function hookStarfall(ctx_, owner) {
  if (!legendOnce(ctx_, 'starfall')) return;
  spawnLegend('judgement', ctx_, owner, owner.stats.starfall);
  legendCutin(owner, 'starfall');
}
function hookWhale(ctx_, owner) {
  if (!legendOnce(ctx_, 'whale')) return;
  spawnLegend('whale', ctx_, owner, owner.stats.whale, { dir: dirToEnemy(owner, ctx_.x) });
  legendCutin(owner, 'whale');
}
function hookExcalibur(ctx_, owner) {
  if (!legendOnce(ctx_, 'excalibur')) return;
  spawnLegend('excalibur', ctx_, owner, owner.stats.excalibur);
  legendCutin(owner, 'excalibur');
}
function hookTitan(ctx_, owner) {
  if (!legendOnce(ctx_, 'titan')) return;
  // 착탄 지점 가까이에 적이 있으면 그 발밑에서 솟아남
  const e = nearEnemy(ctx_, owner, 170 + owner.stats.titan * 30);
  const x = clamp(e ? e.x : ctx_.x, 30, WW - 30);
  spawnLegend('titan', { x, y: ctx_.y }, owner, owner.stats.titan, { base: groundAt(x) });
  legendCutin(owner, 'titan');
}
function hookTrain(ctx_, owner) {
  if (!legendOnce(ctx_, 'train')) return;
  spawnLegend('train', ctx_, owner, owner.stats.train, { dir: dirToEnemy(owner, ctx_.x) });
}
function hookReaper(ctx_, owner) {
  if (!legendOnce(ctx_, 'reaper')) return;
  const e = nearEnemy(ctx_, owner, 130 + owner.stats.reaper * 30);
  if (!e) return;
  spawnLegend('reaper', { x: e.x, y: e.y }, owner, owner.stats.reaper, { target: e });
  toast(e.x, e.y - 175, '💀 사신이 다가온다...', '#ce93d8');
}

const LEGEND_CARDS = {
  excalibur: {
    icon: '🗡️', name: '성검 강림', short: '성검', cat: '전설 병기', color: '#ffe082',
    desc: ['거대한 성검이 꽂히고 검기가 지면을 질주', '★중첩: 검의 위력·범위 증가'],
    apply(s) { s.excalibur += 1; addHook(s, 'onExplode', hookExcalibur); }
  },
  titan: {
    icon: '✊', name: '대지의 거신', short: '거신', cat: '전설 병기', color: '#ffab40',
    desc: ['적 발밑에서 거대한 바위 주먹이 솟구침', '★중첩: 탐지 거리·피해 증가'],
    apply(s) { s.titan += 1; addHook(s, 'onExplode', hookTitan); }
  },
  train: {
    icon: '🚂', name: '폭주 열차', short: '열차', cat: '지원 포격', color: '#ef5350',
    desc: ['착탄 지점을 열차가 가로질러 돌진', '★중첩: 충돌 피해 증가'],
    apply(s) { s.train += 1; addHook(s, 'onExplode', hookTrain); }
  },
  reaper: {
    icon: '💀', name: '사신의 낫', short: '사신', cat: 'ROUNDS 엽기', color: '#ab47bc',
    desc: ['적 근처 착탄 시 남은 체력 18% + 6 베기', '★중첩: 베는 비율 +5%'],
    apply(s) { s.reaper += 1; addHook(s, 'onExplode', hookReaper); }
  }
};

/* ---------- 화면 연출: 밤하늘 + 전설 발동 컷인 ---------- */
function drawLegendDim() {
  const strike = G.fields.find(x => x.type === 'strike');
  if (strike) {
    const a = Math.min(1, strike.t / 0.4) * clamp((STRIKE_MARK + STRIKE_TIME + 0.6 - strike.t) / 0.5, 0, 1);
    ctx.fillStyle = `rgba(24,6,0,${0.5 * a})`; ctx.fillRect(0, 0, W, H);
    return;
  }
  const stop = G.fields.find(x => x.type === 'timestop' && x.t < STOP_RESUME);
  if (stop) { ctx.fillStyle = 'rgba(40,44,52,0.62)'; ctx.fillRect(0, 0, W, H); return; }
  const show = G.fields.find(x => x.type === 'finale' && x.marks);
  if (show) {
    const t = show.t - show.markAt;
    ctx.fillStyle = `rgba(6,2,24,${0.68 * Math.min(1, t / 0.35) * clamp((FINALE_MARK + FINALE_TAIL - t) / 0.4, 0, 1)})`; ctx.fillRect(0, 0, W, H);
    return;
  }
  const f = G.fields.find(x => x.type === 'judgement' || x.type === 'excalibur' || x.type === 'thor' || x.type === 'circle8');
  if (!f || f.t <= 0) return;
  const end = f.type === 'judgement' ? JUDGE_HIT : f.type === 'thor' ? HAMMER_HIT + 0.6 : f.type === 'circle8' ? METEOR_HIT : SWORD_HIT;
  const a = Math.min(1, f.t / 0.35) * (f.t < end ? 1 : clamp(1 - (f.t - end) / 0.5, 0, 1));
  ctx.fillStyle = `rgba(3,4,26,${0.6 * a})`; ctx.fillRect(0, 0, W, H);
}

function drawCutin() {
  const c = G.cutin;
  if (!c) return;
  const d = CARD_DEFS[c.id], star = c.star || 1;
  const title = c.title || (star >= 3 ? AWAKEN_NAMES[c.id] : d.name);
  const inK = 1 - (1 - clamp(c.t / 0.22, 0, 1)) ** 3, outK = clamp((c.t - (c.dur - 0.25)) / 0.25, 0, 1);
  const slide = (1 - inK) * -W + outK * W;
  ctx.save();
  ctx.translate(slide, 0);
  ctx.fillStyle = 'rgba(8,4,20,0.86)';
  ctx.beginPath(); ctx.moveTo(-40, 196); ctx.lineTo(W + 40, 168); ctx.lineTo(W + 40, 292); ctx.lineTo(-40, 320); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffca28';
  for (const y of [190, 314]) { ctx.beginPath(); ctx.moveTo(-40, y); ctx.lineTo(W + 40, y - 28); ctx.lineTo(W + 40, y - 21); ctx.lineTo(-40, y + 7); ctx.closePath(); ctx.fill(); }
  // 속도선
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  for (let i = 0; i < 14; i++) ctx.fillRect((i * 331 + c.t * 2600) % (W + 300) - 300, 205 + (i * 41) % 80, 150 + (i % 3) * 60, 2);
  ctx.textAlign = 'center';
  ctx.font = `92px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(c.icon || d.icon, W / 2 - 380, 278);
  ctx.font = `900 24px ${FONT}`; ctx.fillStyle = c.color; ctx.fillText(star >= 3 ? `✦✦✦ 3성 각성 · ${c.name}` : star === 2 ? `✦✦ 2성 강화 · ${c.name}` : c.sub || `★★★★  ${c.name}의 전설 발동`, W / 2 + 60, 222);
  bigText(title, W / 2 + 60, 268, 64, star >= 3 ? `hsl(${(c.t * 300) % 360},100%,68%)` : star === 2 ? '#ff80ab' : '#ffd54f');
  ctx.restore();
}

// 수호 천사를 가진 탱크는 날개와 광륜이 보임
function drawAngelAura(p) {
  if (!p.alive || !p.stats.angel) return;
  const s = p.stats.tankScale, y = p.y - 20 * s, flap = Math.sin(G.time * 3.2) * 0.14;
  const hy = p.y - 54 * s;
  ctx.save();
  // 후광 글로우
  const gl = ctx.createRadialGradient(p.x, y, 4, p.x, y, 58 * s);
  gl.addColorStop(0, 'rgba(255,250,200,0.30)'); gl.addColorStop(1, 'rgba(255,240,160,0)');
  ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(p.x, y, 58 * s, 0, TAU); ctx.fill();
  // 날개: 겹겹의 깃털 (위 큰 깃 → 아래 작은 깃), 흰색→금색 그라데이션
  for (const side of [-1, 1]) {
    ctx.save(); ctx.translate(p.x + side * 12 * s, y); ctx.scale(side * s, s); ctx.rotate(-0.2 + flap);
    for (let row = 0; row < 3; row++) {
      const n = 6 - row, len = 34 - row * 7;
      for (let i = 0; i < n; i++) {
        const a = -1.15 + i * 0.3 + row * 0.1, w = 5.5 - row * 0.8;
        const g = ctx.createLinearGradient(0, 0, Math.cos(a) * len, Math.sin(a) * len);
        g.addColorStop(0, '#fff8e1'); g.addColorStop(0.7, row === 0 ? '#ffffff' : '#fffde7'); g.addColorStop(1, row === 0 ? '#ffe082' : '#fff59d');
        ctx.globalAlpha = 0.9 - row * 0.1; ctx.fillStyle = g;
        ctx.save(); ctx.rotate(a);
        ctx.beginPath(); ctx.moveTo(2, 0); ctx.quadraticCurveTo(len * 0.5, -w, len, 0); ctx.quadraticCurveTo(len * 0.5, w, 2, 0); ctx.fill();
        ctx.strokeStyle = 'rgba(214,170,70,0.45)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(len * 0.9, 0); ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }
  // 광륜: 이중 링 + 반짝이는 광선
  ctx.globalAlpha = 0.95;
  ctx.shadowColor = '#ffd54f'; ctx.shadowBlur = 8;
  ctx.strokeStyle = '#ffee58'; ctx.lineWidth = 3 * s;
  ctx.beginPath(); ctx.ellipse(p.x, hy, 15 * s, 4.6 * s, 0, 0, TAU); ctx.stroke();
  ctx.shadowBlur = 0; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1 * s;
  ctx.beginPath(); ctx.ellipse(p.x, hy, 15 * s, 4.6 * s, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  const tw = 0.5 + 0.5 * Math.sin(G.time * 5);
  ctx.globalAlpha = 0.35 + 0.4 * tw; ctx.strokeStyle = '#fff59d'; ctx.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) { const a = -Math.PI + i * Math.PI / 5; ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * 19 * s, hy + Math.sin(a) * 9 * s - 2); ctx.lineTo(p.x + Math.cos(a) * 25 * s, hy + Math.sin(a) * 14 * s - 3); ctx.stroke(); }
  // 흩날리는 깃털
  ctx.fillStyle = '#fffde7';
  const nf = fxN(4);
  for (let i = 0; i < nf; i++) {
    const lf = (G.time * 0.35 + hash01(i * 5 + p.x * 0.01)) % 1;
    const fx = p.x + (hash01(i * 9 + 2) - 0.5) * 70 * s + Math.sin(lf * 9 + i) * 6, fy = y - 10 * s + lf * 46 * s;
    ctx.globalAlpha = (1 - lf) * 0.8;
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(Math.sin(lf * 7 + i) * 0.9);
    ctx.beginPath(); ctx.ellipse(0, 0, 4, 1.4, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  ctx.restore();
}

Object.assign(CARD_DEFS, LEGEND_CARDS);
CARD_POOL.push(...Object.keys(LEGEND_CARDS));
