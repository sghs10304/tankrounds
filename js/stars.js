'use strict';

/* ============================================================
   꾸미기 전용: 전설 2성·3성 외형, 영웅 카드 이펙트, 일반 카드 탱크 장식
   피해·지형 판정은 건드리지 않고, 게임 난수(RNG)도 쓰지 않음
   ============================================================ */

const cardStar = (owner, id) => clamp(((owner && owner.cards) || []).filter(c => c === id).length, 1, MAX_STACK);
// 필드 이름이 카드 id 와 다른 전설
const FIELD_CARD = { sweep: 'satellite', judgement: 'starfall', halo: 'angel' };
// 매번 같은 값이 나오는 가짜 난수
const hash01 = n => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };

function poly(points, fill, stroke, width = 1.5) {
  ctx.beginPath(); ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}
function dot(x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function hoop(x, y, rx, ry, color, width) {
  ctx.strokeStyle = color; ctx.lineWidth = width;
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, 0, TAU); ctx.stroke();
}
function emoji(ch, x, y, size, spin = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(spin);
  ctx.font = `${Math.round(size)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff'; ctx.fillText(ch, 0, 0);
  ctx.restore();
}
function wingShape(x, y, side, size, color, flap) {
  ctx.save(); ctx.translate(x, y); ctx.scale(side * size, size); ctx.rotate(-0.3 + flap);
  ctx.fillStyle = color;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.ellipse(42 + i * 9, -34 + i * 14, 58 - i * 6, 10, -0.6 + i * 0.17, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
function crownShape(x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  poly([-22, 8, -26, -20, -10, -6, 0, -28, 10, -6, 26, -20, 22, 8], '#ffd600', '#8d5a00', 2);
  dot(0, -4, 4, '#ff1744'); dot(-13, 0, 3, '#18ffff'); dot(13, 0, 3, '#18ffff');
  ctx.restore();
}

/* ============================ 1. 전설 2성·3성 외형 ============================ */
// under: 원래 그림 뒤, over: 원래 그림 앞. star 는 2 또는 3
const STAR_ART = {};

/* 고래: 범고래가 함께 덮침 */
function orca(x, y, dir, size, tilt) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * size, size); ctx.rotate(tilt);
  poly([-74, -4, -122, -34, -108, 0, -122, 30, -74, 8], '#0d1117');
  ctx.fillStyle = '#0d1117'; ctx.beginPath(); ctx.moveTo(-86, 0); ctx.quadraticCurveTo(-20, -52, 62, -22); ctx.quadraticCurveTo(100, -2, 78, 14); ctx.quadraticCurveTo(0, 50, -86, 6); ctx.fill();
  poly([-12, -34, -22, -82, 20, -33], '#0d1117');
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(-50, 14); ctx.quadraticCurveTo(10, 44, 76, 13); ctx.quadraticCurveTo(30, 12, -50, 14); ctx.fill();
  ctx.beginPath(); ctx.ellipse(44, -14, 17, 8, -0.15, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-18, -22, 22, 6, 0.2, 0, TAU); ctx.fill();
  dot(56, -4, 3.5, '#e3f2fd');
  poly([6, 14, -22, 52, 34, 20], '#161b22');
  ctx.restore();
}
STAR_ART.whale = {
  over(f, star) {
    const pack = star === 3 ? [[-1, 0, 1.15], [1, 0.1, 1.15], [-1, 0.28, 0.85], [1, 0.36, 0.85]] : [[-1, 0, 1], [1, 0.12, 1]];
    pack.forEach(([side, wait, size], i) => {
      const land = WHALE_HIT + wait * 0.6, k = f.t / land;
      const tx = clamp(f.x + side * (190 + (i > 1 ? 130 : 0)), 30, WW - 30), ty = groundAt(tx);
      if (k > 0 && k < 1) { // 옆에서 포물선으로 뛰어들어 덮침
        const at = q => ({ x: lerp(tx + side * 520, tx, q), y: lerp(ty - 250, ty - 30, q) - Math.sin(q * Math.PI) * 230 });
        const p = at(k), n = at(Math.min(1, k + 0.03));
        orca(p.x, p.y, -side, size, Math.atan2(n.y - p.y, Math.abs(n.x - p.x)));
      } else if (k >= 1) {
        const age = f.t - land;
        if (age > 0.7) return;
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1 - age / 0.7;
        for (let j = -3; j <= 3; j++) {
          const h = (90 - Math.abs(j) * 18) * size * Math.sin(Math.min(1, age / 0.35) * Math.PI * 0.75);
          poly([tx + j * 22 - 14, ty + 4, tx + j * 34, ty - h * 1.5, tx + j * 22 + 14, ty + 4], 'rgba(129,212,250,0.85)');
        }
        ctx.restore();
      }
    });
    if (star === 3 && f.t < WHALE_HIT) {
      const k = clamp(f.t / WHALE_HIT, 0, 1), start = -480 - (WW - W) * 0.3;
      crownShape(f.x + f.dir * 60, lerp(start, f.y - 70, k * k) - 120, 2);
    }
  }
};

/* 용: 몸 색과 뿔은 drawDragon 에서 바뀜. 3성은 새끼 용 두 마리가 호위 */
STAR_ART.dragon = {
  under(f, star) {
    if (star < 3 || f.t >= DRAGON_HIT + 0.3) return;
    for (const [dx, dy, lag] of [[-210, -50, 0.1], [200, -120, 0.2]]) {
      const t = f.t - lag;
      if (t <= 0) continue;
      const k = 1 - clamp(t / DRAGON_HIT, 0, 1);
      ctx.save(); ctx.translate(f.x + dx * (0.35 + 0.65 * k), f.y + dy * (0.35 + 0.65 * k)); ctx.scale(0.48, 0.48); ctx.translate(-f.x, -f.y);
      drawDragon({ x: f.x, y: f.y, dir: f.dir, lv: 1, owner: f.owner, star: 2, t: Math.min(t, DRAGON_HIT + 0.3) });
      ctx.restore();
    }
  }
};

/* 성검: 보조 검과 빛의 날개 */
function lightBlade(x, y, len, angle, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  poly([0, 0, 13, -28, 9, -len, -9, -len, -13, -28], color, '#ffffff', 2);
  poly([-34, -len - 12, 34, -len - 12, 28, -len, -28, -len], '#ffb300');
  ctx.fillStyle = '#4e342e'; ctx.fillRect(-5, -len - 42, 10, 30);
  ctx.restore();
}
STAR_ART.excalibur = {
  under(f, star) {
    const a = clamp(f.t / 0.5, 0, 1) * clamp((SWORD_HIT + 1.2 - f.t) / 0.4, 0, 1);
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'lighter';
    if (star === 3) {
      const wy = Math.max(200, f.y - 330), flap = Math.sin(f.t * 5) * 0.12;
      for (const side of [-1, 1]) wingShape(f.x + side * 20, wy, side, 2, 'rgba(255,236,150,0.45)', flap);
    }
    const n = star === 3 ? 6 : 2;
    for (let i = 0; i < n; i++) {
      const q = clamp((f.t - 0.75 - i * 0.07) / 0.42, 0, 1);
      const side = i % 2 ? 1 : -1, off = side * (150 + Math.floor(i / 2) * 95);
      const x = clamp(f.x + off, 20, WW - 20);
      lightBlade(x, lerp(Math.max(90, f.y - 420 - Math.floor(i / 2) * 50), groundAt(x) + 14, q * q * q), 130, -side * 0.12 * (1 - q), 'rgba(255,245,180,0.9)');
    }
    ctx.restore();
  }
};

/* 거신: 두 번째 주먹 → 거신의 얼굴과 왕관 */
STAR_ART.titan = {
  under(f, star) {
    if (star < 3) return;
    const w = f.t - TITAN_HIT + 0.35;
    if (w <= 0) return;
    const up = Math.min(1, w / 0.4) * clamp((1.6 - w) / 0.4, 0, 1);
    ctx.save();
    ctx.beginPath(); ctx.rect(f.x - 330, f.base - 800, 660, 812); ctx.clip();
    ctx.translate(f.x, f.base + 380 - up * 670);
    poly([-170, 330, -150, -20, -96, -105, 0, -128, 96, -105, 150, -20, 170, 330], '#4e342e', '#2b1b14', 6);
    poly([-118, -8, -24, 22, -34, 48, -112, 28], '#1b100c'); poly([118, -8, 24, 22, 34, 48, 112, 28], '#1b100c');
    for (const side of [-1, 1]) { dot(side * 66, 28, 15 + Math.sin(f.t * 30) * 3, '#ff9100'); dot(side * 66, 28, 6, '#fff59d'); }
    ctx.fillStyle = '#1b100c'; rr(-72, 92, 144, 48, 14); ctx.fill();
    for (let i = 0; i < 6; i++) poly([-66 + i * 23, 94, -55 + i * 23, 116, -44 + i * 23, 94], '#d7ccc8');
    crownShape(0, -140, 4);
    ctx.restore();
  },
  over(f, star) {
    const w = f.t - TITAN_HIT - 0.12;
    if (w <= 0) return;
    for (const side of star === 3 ? [-1, 1] : [1]) {
      const x = f.x + side * 205;
      ctx.save(); ctx.translate(x, f.base); ctx.scale(0.62 * side, 0.62); ctx.translate(-f.x, -f.base);
      drawTitan({ x: f.x, base: f.base, t: TITAN_HIT + w });
      ctx.restore();
    }
  }
};

/* 전투기: 2성은 편대가 늘고, 3성은 공중 모함까지 */
STAR_ART.jets = {
  under(f, star) {
    if (star < 3) return;
    const x = f.x + f.dir * (-760 + f.t * 520), y = Math.max(115, f.y - 540);
    ctx.save(); ctx.translate(x, y); ctx.scale(f.dir, 1);
    poly([-250, 0, -190, -34, 120, -40, 260, -4, 190, 22, -210, 28], '#455a64', '#cfd8dc', 3);
    poly([-60, -38, -20, -76, 70, -74, 90, -39], '#607d8b', '#cfd8dc', 2);
    poly([-40, 8, -200, 66, -90, 66, 60, 14], '#37474f');
    for (let i = 0; i < 9; i++) dot(-170 + i * 44, -8, 5, Math.floor(f.t * 12 + i) % 2 ? '#ffea00' : '#ff1744');
    for (const ey of [-18, 10]) {
      poly([-248, ey - 9, -330 - Math.sin(f.t * 45) * 16, ey, -248, ey + 9], 'rgba(64,196,255,0.85)');
    }
    ctx.restore();
  },
  over(f, star) {
    for (let i = 0; i < (star === 3 ? 6 : 3); i++) {
      const x = f.x + f.dir * (-1250 - Math.floor(i / 2) * 170 + f.t * JET_SPEED);
      const y = Math.max(150, f.y - 400) + (i % 2 ? -140 : 120) - Math.floor(i / 2) * 22;
      ctx.save(); ctx.translate(x, y); ctx.scale(0.7, 0.7);
      drawJetShape(0, 0, f.dir);
      ctx.restore();
      ctx.strokeStyle = i % 2 ? 'rgba(255,23,68,0.6)' : 'rgba(41,121,255,0.6)'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x - f.dir * 70, y); ctx.lineTo(x - f.dir * 300, y); ctx.stroke();
    }
  }
};

/* 뇌신의 망치: 뒤에 뇌신의 광배 → 작은 망치들이 원을 그림 */
STAR_ART.thor = {
  under(f, star) {
    const a = clamp(f.t / 0.3, 0, 1) * clamp((HAMMER_HIT + 1.2 - f.t) / 0.4, 0, 1);
    if (a <= 0) return;
    const cy = Math.max(230, f.y - 360);
    ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'lighter';
    hoop(f.x, cy, 175, 175, '#40c4ff', 7); hoop(f.x, cy, 150, 150, '#fff59d', 3);
    const n = star === 3 ? 10 : 5;
    for (let i = 0; i < n; i++) {
      const ang = i * TAU / n + f.t * 2.4, x = f.x + Math.cos(ang) * 175, y = cy + Math.sin(ang) * 175;
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = '#8d6e63'; ctx.fillRect(-4, 0, 8, 30);
      poly([-24, -20, 24, -20, 24, 8, -24, 8], '#90a4ae', '#18ffff', 3);
      ctx.restore();
      if (star === 3) { // 번개 사슬
        ctx.strokeStyle = '#e1f5fe'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(f.x, cy);
        for (let k = 1; k <= 4; k++) ctx.lineTo(lerp(f.x, x, k / 4) + (hash01(i * 9 + k + Math.floor(f.t * 20)) - 0.5) * 34, lerp(cy, y, k / 4) + (hash01(i * 5 + k * 3 + Math.floor(f.t * 20)) - 0.5) * 34);
        ctx.stroke();
      }
    }
    ctx.restore();
  }
};

/* 대분화: 화산탄 → 하늘에 화염 마왕의 얼굴 */
STAR_ART.eruption = {
  under(f, star) {
    if (star < 3) return;
    const a = clamp(f.t / 0.5, 0, 1) * clamp((ERUPT_START + ERUPT_N * ERUPT_GAP + 0.5 - f.t) / 0.4, 0, 1);
    if (a <= 0) return;
    const cx = f.x + f.dir * 190, cy = Math.max(230, f.y - 420);
    ctx.save(); ctx.globalAlpha = a * 0.85; ctx.translate(cx, cy);
    for (const side of [-1, 1]) poly([side * 90, -80, side * 230, -190, side * 175, -40, side * 120, -20], '#ff6d00', '#ffea00', 4);
    ctx.fillStyle = 'rgba(140,20,0,0.9)'; ctx.beginPath(); ctx.ellipse(0, 0, 150, 128, 0, 0, TAU); ctx.fill();
    for (const side of [-1, 1]) poly([side * 22, -18, side * 108, -62, side * 88, -6], '#ffea00', '#ff3d00', 4);
    const gape = 20 + Math.abs(Math.sin(f.t * 12)) * 26;
    poly([-92, 34, -46, 52, 0, 38, 46, 52, 92, 34, 52, 56 + gape, 0, 70 + gape, -52, 56 + gape], '#ffab00', '#fff59d', 3);
    ctx.restore();
  },
  over(f, star) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < (star === 3 ? 18 : 9); i++) {
      const age = f.t - ERUPT_START - (i % ERUPT_N) * ERUPT_GAP - (i >= ERUPT_N ? 0.08 : 0);
      if (age < 0 || age > 0.75) continue;
      const x0 = pillarX(f, i % ERUPT_N), vx = (hash01(i) - 0.5) * 520, vy = -620 - hash01(i + 7) * 320;
      const at = q => ({ x: x0 + vx * q, y: groundAt(x0) - 90 + vy * q + 900 * q * q });
      for (let k = 5; k >= 0; k--) {
        const p = at(Math.max(0, age - k * 0.03));
        dot(p.x, p.y, 17 - k * 2.4, k ? 'rgba(255,109,0,0.55)' : '#fff176');
      }
    }
    ctx.restore();
  }
};

/* 미사일 서커스: 장식 미사일 → 서커스 불꽃놀이 */
STAR_ART.missiles = {
  over(f, star) {
    const cols = ['#ff4081', '#18ffff', '#ffea00', '#76ff03'];
    ctx.save(); ctx.lineCap = 'round';
    for (let i = 0; i < (star === 3 ? 24 : 12); i++) {
      const q = (f.t - 0.1 - i * 0.045) / 0.8;
      if (q <= 0 || q >= 1.45) continue;
      const side = i % 2 ? 1 : -1, ex = f.x + side * (60 + hash01(i) * 360), ey = f.y - 190 - hash01(i + 3) * 300;
      if (q < 1) {
        ctx.strokeStyle = cols[i % 4]; ctx.lineWidth = 4; ctx.beginPath();
        for (let k = 0; k <= 12; k++) {
          const u = Math.max(0, q - k * 0.02), loop = Math.sin(u * 17 + i) * 55 * (1 - u);
          ctx.lineTo(lerp(f.x + side * 620, ex, u) + loop, lerp(f.y - 40, ey, u) + Math.cos(u * 17 + i) * 55 * (1 - u));
        }
        ctx.stroke();
      } else {
        chrysanthemum(ex, ey, 62, (q - 1) * 1.2, cols[i % 4], 12, i);
        ctx.globalAlpha = 1;
      }
    }
    if (star === 3 && f.t > 0.2 && f.t < 2) {
      ['🎪', '🎈', '🤡', '🎈', '🎠'].forEach((ch, i) => emoji(ch, f.x + (i - 2) * 150, Math.max(210, f.y - 400) + Math.sin(f.t * 6 + i) * 24, i === 0 || i === 2 ? 74 : 56, Math.sin(f.t * 5 + i) * 0.2));
    }
    ctx.restore();
  }
};

/* 궤도 위성(위성 전설): 위성 본체와 드론, 3성은 보조 광선 */
function satelliteShape(x, y, s, spin) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  for (const side of [-1, 1]) {
    poly([side * 20, -13, side * 74, -13, side * 74, 13, side * 20, 13], '#1565c0', '#82b1ff', 2);
    ctx.strokeStyle = '#82b1ff'; ctx.beginPath(); for (let i = 1; i < 4; i++) { ctx.moveTo(side * (20 + i * 13.5), -13); ctx.lineTo(side * (20 + i * 13.5), 13); } ctx.stroke();
  }
  ctx.fillStyle = '#cfd8dc'; rr(-20, -22, 40, 44, 9); ctx.fill();
  dot(0, 24, 10 + Math.sin(spin * 22) * 2, '#ff1744'); dot(0, 24, 4, '#ffffff');
  ctx.restore();
}
STAR_ART.satellite = {
  over(f, star) {
    const k = clamp((f.t - SWEEP_START) / SWEEP_TIME, 0, 1), x = sweepX(f, k), y = Math.max(150, f.y - 470);
    const a = clamp(f.t / 0.3, 0, 1) * clamp((SWEEP_START + SWEEP_TIME + 0.25 - f.t) / 0.25, 0, 1);
    ctx.save(); ctx.globalAlpha = a;
    satelliteShape(x, y, star === 3 ? 2 : 1.4, f.t);
    for (let i = 0; i < (star === 3 ? 4 : 2); i++) {
      const dx = (i % 2 ? 1 : -1) * (180 + Math.floor(i / 2) * 140), dy = Math.sin(f.t * 7 + i) * 24 + Math.floor(i / 2) * 60;
      satelliteShape(x + dx, y + dy, 0.75, f.t + i);
      if (f.t >= SWEEP_START) {
        const gx = clamp(x + dx * 0.28, 8, WW - 8);
        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const [w, col] of [[14, 'rgba(255,23,68,0.35)'], [4, '#ffcdd2']]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x + dx, y + dy + 20); ctx.lineTo(gx, groundAt(gx)); ctx.stroke(); }
        ctx.restore();
      }
    }
    if (star === 3) { hoop(x, y, 150, 34, '#ff80ab', 3); hoop(x, y, 210, 52, 'rgba(255,128,171,0.5)', 2); }
    ctx.restore();
  }
};

/* 심판의 별: 은하 고리 → 날개 달린 심판 */
STAR_ART.starfall = {
  under(f, star) {
    const a = clamp(f.t / 0.5, 0, 1) * clamp((JUDGE_HIT + 0.9 - f.t) / 0.4, 0, 1);
    if (a <= 0) return;
    const c = judgeCenter(f);
    ctx.save(); ctx.globalAlpha = a; ctx.globalCompositeOperation = 'lighter';
    if (star === 3) for (const side of [-1, 1]) wingShape(c.x + side * 40, c.y, side, 2.3, 'rgba(206,147,255,0.4)', Math.sin(f.t * 4) * 0.12);
    for (let ring = 0; ring < star - 1; ring++) {
      const R = 250 + ring * 70, n = 16 + ring * 8;
      hoop(c.x, c.y, R, R, ring ? 'rgba(224,64,251,0.55)' : 'rgba(255,236,140,0.6)', 3);
      for (let i = 0; i < n; i++) {
        const ang = i * TAU / n + f.t * (ring ? -0.9 : 1.2);
        ctx.fillStyle = ring ? '#ea80fc' : '#fff59d'; starShape(c.x + Math.cos(ang) * R, c.y + Math.sin(ang) * R, 14, f.t * 3 + i);
      }
    }
    ctx.restore();
  }
};

/* 수호 천사: 천사가 직접 강림, 3성은 셋 */
function angelFigure(x, y, s, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  for (const side of [-1, 1]) wingShape(side * 12, -8, side, 0.85, 'rgba(255,253,231,0.92)', Math.sin(t * 8) * 0.2);
  poly([-12, -18, 12, -18, 36, 86, -36, 86], '#fff8e1', '#ffd54f', 3);
  dot(0, -34, 17, '#ffe0b2');
  hoop(0, -62, 24, 7, '#ffee58', 5);
  ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-30, 30); ctx.lineTo(48, -40); ctx.stroke();
  ctx.restore();
}
STAR_ART.angel = {
  over(f, star) {
    const a = clamp(f.t / 0.25, 0, 1) * clamp((1.35 - f.t) / 0.3, 0, 1);
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a;
    const y = Math.max(190, f.y - 320) + Math.min(1, f.t / 0.5) * 40;
    angelFigure(f.x, y, star === 3 ? 1.6 : 1.15, f.t);
    if (star === 3) for (const side of [-1, 1]) angelFigure(f.x + side * 190, y + 70, 0.85, f.t + side);
    ctx.restore();
  }
};

/* 백호: 2성은 황금 기운과 뿔, 3성은 흑호가 함께 */
STAR_ART.tiger = {
  under(f, star) {
    if (star < 3) return;
    // 반대편에서 달려드는 흑호
    const mirror = { ...f, dir: -f.dir, t: Math.max(0, f.t - 0.1) };
    const x = tigerX(mirror), gy = groundAt(clamp(x, 0, WW - 1));
    ctx.save(); ctx.globalAlpha = clamp((ROAR_AT + 0.75 - f.t) / 0.4, 0, 1);
    ctx.translate(x, gy - 96); ctx.scale(-f.dir * 1.15, 1.15);
    ctx.strokeStyle = '#1a1033'; ctx.lineWidth = 17; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-70, -8); ctx.quadraticCurveTo(-140, -10 + Math.sin(f.t * 10) * 22, -128, -62);
    for (const [lx, sw] of [[-52, 1], [-22, -1], [32, 1], [58, -1]]) { ctx.moveTo(lx, 6); ctx.lineTo(lx + Math.sin(f.t * 18) * 20 * sw, 52); }
    ctx.stroke();
    ctx.fillStyle = '#1a1033'; ctx.beginPath(); ctx.ellipse(0, 0, 82, 35, 0, 0, TAU); ctx.fill();
    for (let i = -3; i <= 3; i++) poly([i * 19 - 6, -31 + Math.abs(i) * 3, i * 19 + 6, -31 + Math.abs(i) * 3, i * 19 - 2, 2], '#e040fb');
    for (const ex of [66, 96]) poly([ex - 11, -44, ex, -70, ex + 12, -44], '#1a1033');
    dot(84, -24, 31, '#1a1033'); dot(95, -32, 6, '#ff1744');
    poly([90, -16, 124, -22, 118, 8], '#ff4081'); poly([102, -18, 106, -6, 110, -19], '#ffffff');
    ctx.restore();
  },
  over(f, star) {
    const x = tigerX(f), gy = groundAt(clamp(x, 0, WW - 1));
    const lift = f.t < CLAWS[0] ? Math.abs(Math.sin(f.t * 9)) * 40 : 8;
    ctx.save(); ctx.globalAlpha = clamp((ROAR_AT + 0.75 - f.t) / 0.4, 0, 1);
    ctx.translate(x, gy - 78 - lift); ctx.scale(f.dir * 1.35, 1.35);
    // 황금 뿔과 등의 불꽃 갈기
    poly([78, -52, 92, -104, 98, -52], '#ffd740', '#ff6f00', 2);
    if (star === 3) { poly([62, -48, 52, -92, 78, -54], '#ffd740', '#ff6f00', 2); poly([102, -48, 128, -86, 114, -40], '#ffd740', '#ff6f00', 2); }
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 8; i++) {
      const px = 56 - i * 18, h = 30 + Math.abs(Math.sin(f.t * 20 + i * 1.7)) * (22 + star * 8);
      poly([px - 11, -28, px - 24, -28 - h, px + 10, -30], 'rgba(255,196,0,0.7)');
    }
    ctx.restore();
  }
};

/* 상어: 새끼 상어 떼가 튀어오름, 3성은 상어 왕 */
function miniShark(x, y, dir, size, tilt) {
  ctx.save(); ctx.translate(x, y); ctx.scale(dir * size, size); ctx.rotate(tilt);
  poly([-42, 0, -76, -26, -62, 0, -72, 20], '#546e7a');
  ctx.fillStyle = '#546e7a'; ctx.beginPath(); ctx.moveTo(-48, 0); ctx.quadraticCurveTo(0, -34, 58, -4); ctx.quadraticCurveTo(0, 30, -48, 0); ctx.fill();
  poly([-8, -18, -16, -46, 16, -17], '#455a64');
  poly([22, 5, 54, -1, 30, 18], '#7f0000');
  for (let i = 0; i < 4; i++) poly([26 + i * 7, 4 - i, 29 + i * 7, 11 - i, 32 + i * 7, 3 - i], '#ffffff');
  dot(34, -10, 4, '#111');
  ctx.restore();
}
STAR_ART.shark = {
  over(f, star) {
    const n = star === 3 ? 8 : 4;
    for (let i = 0; i < n; i++) {
      const q = (f.t - SHARK_UP + 0.25 - i * 0.09) / 0.75;
      if (q <= 0 || q >= 1) continue;
      const side = i % 2 ? 1 : -1, x0 = f.x + side * (300 - Math.floor(i / 2) * 40), x1 = f.x + side * 30;
      const at = u => ({ x: clamp(lerp(x0, x1, u), 20, WW - 20), y: lerp(groundAt(clamp(x0, 0, WW - 1)), f.base, u) - Math.sin(u * Math.PI) * (210 + (i % 3) * 60) });
      const p = at(q), nx = at(Math.min(1, q + 0.03));
      miniShark(p.x, p.y, -side, star === 3 ? 1.2 : 1, Math.atan2(nx.y - p.y, Math.abs(nx.x - p.x)));
    }
    if (star === 3 && f.t >= SHARK_UP) {
      const q = (f.t - SHARK_UP) / (SHARK_SPIT + 0.7 - SHARK_UP);
      const rise = Math.sin(clamp(q, 0, 1) * Math.PI) ** 0.55 * 290;
      if (rise > 100) crownShape(f.x, f.base - 80 - rise, 3);
    }
  }
};

/* 8서클: 서클 수가 늘고 작은 운석이 함께 떨어짐 */
STAR_ART.circle8 = {
  under(f, star) {
    const fade = clamp((METEOR_HIT - f.t) / 0.3, 0, 1);
    if (fade <= 0 || f.t < 0) return;
    const cx = f.x - f.dir * 150, cy = circleY(f);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade * clamp(f.t / 0.8, 0, 1);
    ctx.translate(cx, cy); ctx.scale(1, 0.62);
    for (let i = 0; i < star - 1; i++) {
      const r = 345 + i * 52, col = i ? '#ff5252' : '#ffd740';
      hoop(0, 0, r, r, col, 5); hoop(0, 0, r + 14, r + 14, col, 2);
      ctx.fillStyle = col;
      for (let j = 0; j < 28; j++) {
        const ang = j * TAU / 28 + f.t * (i ? -0.8 : 0.8);
        ctx.save(); ctx.translate(Math.cos(ang) * (r - 22), Math.sin(ang) * (r - 22)); ctx.rotate(ang); ctx.fillRect(-3, -9, 6, 18); ctx.fillRect(-9, -3, 12, 4); ctx.restore();
      }
    }
    ctx.restore();
  },
  over(f, star) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (let i = 0; i < (star === 3 ? 14 : 7); i++) {
      const k = (f.t - METEOR_START - 0.1 - hash01(i) * 0.55) / 0.55;
      if (k <= 0 || k >= 1.3) continue;
      const ex = clamp(f.x + (hash01(i + 11) - 0.5) * 720, 12, WW - 12), ey = groundAt(ex);
      if (k < 1) {
        const x = ex - f.dir * 300 * (1 - k), y = ey - 520 * (1 - k * k);
        for (const [w, col] of [[16, 'rgba(255,61,0,0.5)'], [6, '#ffe0b2']]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x - f.dir * 90, y - 130); ctx.lineTo(x, y); ctx.stroke(); }
        dot(x, y, 11, '#ffab40');
      } else {
        ctx.globalAlpha = 1 - (k - 1) / 0.3;
        dot(ex, ey, 20 + (k - 1) * 130, 'rgba(255,145,0,0.7)');
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }
};

/* 기공포: 기운 폭발 → 나선과 용머리 */
STAR_ART.kibeam = {
  under(f, star) {
    const o = f.owner, s = o.stats.tankScale;
    if (f.t < 0 || f.t > KI_END) return;
    const gold = star === 3;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < (gold ? 18 : 11); i++) {
      const px = o.x + (i - (gold ? 8.5 : 5)) * 9 * s, h = (50 + Math.abs(Math.sin(f.t * 23 + i * 2.3)) * (gold ? 120 : 70)) * s;
      poly([px - 12, o.y, px + Math.sin(f.t * 15 + i) * 10, o.y - h, px + 12, o.y], gold ? 'rgba(255,196,0,0.55)' : 'rgba(64,196,255,0.5)');
    }
    ctx.restore();
  },
  over(f, star) {
    if (!f.line || f.t < KI_FIRE) return;
    const fade = f.t < KI_END ? 1 : clamp(1 - (f.t - KI_END) / 0.3, 0, 1);
    const len = f.line.reach * Math.min(1, (f.t - KI_FIRE) / 0.12);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = fade;
    ctx.translate(f.line.a.x, f.line.a.y); ctx.rotate(f.line.ang);
    for (let k = 0; k < star; k++) {
      ctx.strokeStyle = star === 3 ? ['#fff59d', '#ff9100', '#ffffff'][k] : ['#ffffff', '#80d8ff'][k]; ctx.lineWidth = 6;
      ctx.beginPath();
      for (let x = 0; x <= len; x += 16) ctx.lineTo(x, Math.sin(x / 42 - f.t * 28 + k * TAU / star) * 82 * Math.min(1, x / 120));
      ctx.stroke();
    }
    if (star === 3) { // 빔 끝의 황금 용머리
      ctx.translate(Math.max(90, len - 480), 0); ctx.scale(1.5, 1.5);
      for (const side of [-1, 1]) {
        poly([-24, side * 22, -112, side * 74, -46, side * 30], '#fff59d');
        poly([-34, side * 14, 22, side * 52, 92, side * 38, 36, side * 22, 8, side * 6], '#ffb300', '#fff59d', 3);
        for (let i = 0; i < 4; i++) poly([34 + i * 13, side * 24, 40 + i * 13, side * 12, 46 + i * 13, side * 27], '#ffffff');
        dot(14, side * 30, 7, '#ff1744');
      }
    }
    ctx.restore();
  }
};

/* 필드 그리기를 감싸서 별이 2개 이상이면 추가 그림을 덧그림 */
for (const type of Object.keys(LEGEND_FIELDS)) {
  const id = FIELD_CARD[type] || type, art = STAR_ART[id];
  if (!art) continue;
  const draw = LEGEND_FIELDS[type].draw;
  LEGEND_FIELDS[type].draw = f => {
    const star = f.star || (f.star = cardStar(f.owner, id));
    const extra = layer => {
      if (star < 2 || !art[layer]) return;
      ctx.save(); art[layer](f, star); ctx.restore();
    };
    extra('under');
    draw(f);
    extra('over');
  };
}

/* ============================ 2. 영웅 카드 이펙트 ============================ */
// 턴 진행을 붙잡지 않는 순수 그림 목록 (G.fields 와 따로)
function spawnFx(kind, x, y, owner, dur = 1, extra = {}) {
  if (!G.fx) G.fx = [];
  if (G.fx.length > 40) G.fx.shift();
  G.fx.push(Object.assign({ kind, x, y, owner, t: 0, dur, star: cardStar(owner, kind) }, extra));
}
function updateFx(dt) {
  if (!G.fx || !G.fx.length) return;
  for (const e of G.fx) e.t += dt;
  G.fx = G.fx.filter(e => e.t < e.dur);
}
function drawFx() {
  for (const e of G.fx || []) {
    if (e.t < 0) continue;
    ctx.save();
    ctx.globalAlpha = clamp((e.dur - e.t) / Math.min(0.35, e.dur), 0, 1);
    FX_ART[e.kind](e, e.t, 1 + (e.star - 1) * 0.28);
    ctx.restore();
  }
}
const pop = (t, d = 0.18) => 1 - (1 - clamp(t / d, 0, 1)) ** 3; // 톡 튀어나오는 크기 변화

const FX_ART = {
  // 조준 표식이 조여들고 폭격기가 스쳐감
  airstrike(e, t, m) {
    const r = (130 - 80 * pop(t, 0.4)) * m;
    ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 4;
    hoop(e.x, e.y, r, r * 0.34, '#ff5252', 4);
    ctx.beginPath(); ctx.moveTo(e.x - r - 22, e.y); ctx.lineTo(e.x - r + 22, e.y); ctx.moveTo(e.x + r - 22, e.y); ctx.lineTo(e.x + r + 22, e.y); ctx.stroke();
    for (let i = 0; i < e.star; i++) drawJetShape(e.x - 560 + (t - i * 0.12) * 900, Math.max(120, e.y - 360) + i * 46, 1);
  },
  homing(e, t, m) {
    ctx.translate(e.x, e.y - 14); ctx.rotate(t * 5);
    const r = (150 - 108 * pop(t, 0.35)) * m;
    ctx.strokeStyle = '#69f0ae'; ctx.lineWidth = 5;
    for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); ctx.beginPath(); ctx.arc(0, 0, r, -0.5, 0.5); ctx.stroke(); ctx.beginPath(); ctx.moveTo(r + 16, 0); ctx.lineTo(r - 14, 0); ctx.stroke(); }
    ctx.rotate(-t * 5);
    if (t > 0.3) bigText('LOCK ON', 0, -62 * m, 30, '#69f0ae');
  },
  blackhole(e, t, m) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(e.x, e.y - 20);
    for (let i = 0; i < 4 + e.star; i++) {
      ctx.rotate(0.5);
      ctx.strokeStyle = i % 2 ? 'rgba(179,136,255,0.85)' : 'rgba(255,128,240,0.7)'; ctx.lineWidth = 6 - i * 0.5;
      ctx.beginPath(); ctx.ellipse(0, 0, (48 + i * 20) * m * pop(t, 0.25), (15 + i * 5) * m, 0, t * (11 - i), t * (11 - i) + 4.2); ctx.stroke();
    }
  },
  glass(e, t, m) {
    for (let i = 0; i < 14 * e.star; i++) {
      const a = hash01(i) * TAU, d = (60 + hash01(i + 5) * 190) * pop(t, 0.5) * m;
      ctx.save(); ctx.translate(e.x + Math.cos(a) * d, e.y - 20 + Math.sin(a) * d + t * t * 160); ctx.rotate(t * 8 + i);
      poly([0, -15, 7, 4, -6, 9], 'rgba(225,190,255,0.65)', '#ffffff', 1.5);
      ctx.restore();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = i * TAU / 9;
      ctx.moveTo(e.x, e.y - 20); ctx.lineTo(e.x + Math.cos(a + 0.2) * 50 * m, e.y - 20 + Math.sin(a + 0.2) * 50 * m); ctx.lineTo(e.x + Math.cos(a) * 105 * m, e.y - 20 + Math.sin(a) * 105 * m);
    }
    ctx.stroke();
  },
  // 박쥐 떼가 착탄 지점에서 주인에게 돌아감
  leech(e, t) {
    const n = 5 + e.star * 3, o = e.owner;
    for (let i = 0; i < n; i++) {
      const q = clamp((t - i * 0.045) / 0.85, 0, 1);
      if (q <= 0 || q >= 1) continue;
      const x = lerp(e.x, o.x, q * q) + Math.sin(q * 9 + i) * 62 * (1 - q), y = lerp(e.y - 20, o.y - 30, q) - Math.sin(q * Math.PI) * (110 + hash01(i) * 110);
      const flap = Math.sin(t * 34 + i) * 9;
      poly([x, y, x - 10, y - 8 - flap, x - 25, y - flap, x - 13, y + 3, x, y + 8, x + 13, y + 3, x + 25, y - flap, x + 10, y - 8 - flap], '#4a0016', '#ff1744', 1.5);
      dot(x - 3, y, 1.8, '#ff5252'); dot(x + 3, y, 1.8, '#ff5252');
    }
  },
  phoenix(e, t, m) {
    ctx.globalCompositeOperation = 'lighter';
    const y = e.y - t * 150, flap = Math.sin(t * 13) * 0.3;
    for (const side of [-1, 1]) {
      wingShape(e.x + side * 10, y, side, 1.15 * m * pop(t, 0.35), 'rgba(255,109,0,0.65)', flap);
      wingShape(e.x + side * 10, y + 8, side, 0.75 * m * pop(t, 0.35), 'rgba(255,220,90,0.75)', flap);
    }
    dot(e.x, y - 24, 15 * m, '#fff59d');
    poly([e.x - 14, y - 12, e.x, y + 120, e.x + 14, y - 12], 'rgba(255,145,0,0.8)');
  },
  volcano(e, t, m) {
    ctx.globalCompositeOperation = 'lighter';
    const h = 220 * m * Math.sin(Math.min(1, t / 0.7) * Math.PI * 0.8);
    for (const [w, col] of [[86, 'rgba(255,61,0,0.5)'], [40, 'rgba(255,171,0,0.8)']]) poly([e.x - w * m / 2, e.y + 8, e.x - 8, e.y - h, e.x + 8, e.y - h, e.x + w * m / 2, e.y + 8], col);
    for (let i = 0; i < 10 * e.star; i++) {
      const vx = (hash01(i) - 0.5) * 430, vy = -260 - hash01(i + 2) * 390;
      dot(e.x + vx * t, e.y + vy * t + 620 * t * t, 4 + hash01(i + 9) * 6, i % 3 ? '#ff6d00' : '#ffea00');
    }
  },
  // 먹구름이 몰려와 번쩍임
  lightning(e, t, m) {
    const y = Math.max(120, e.y - 330);
    ctx.fillStyle = 'rgba(38,50,70,0.92)'; ctx.beginPath();
    for (let i = -3; i <= 3; i++) ctx.ellipse(e.x + i * 44 * m * pop(t, 0.25), y + (i % 2) * 12, 46 * m, 30 * m, 0, 0, TAU);
    ctx.fill();
    if (Math.floor(t * 16) % 3 !== 0 && t < 0.8) {
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < e.star + 1; k++) {
        const bx = e.x + (k - e.star / 2) * 56;
        for (const [w, col] of [[13, 'rgba(0,229,255,0.4)'], [4, '#ffffff']]) {
          ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(bx, y + 20);
          for (let i = 1; i <= 6; i++) ctx.lineTo(bx + (hash01(k * 11 + i + Math.floor(t * 16)) - 0.5) * 56, lerp(y + 20, e.y, i / 6));
          ctx.stroke();
        }
      }
    }
  },
  // 슬롯 릴이 돌다가 멈추고 코인이 쏟아짐
  jackpot(e, t, m) {
    const y = e.y - 190, done = t > 0.55;
    ctx.fillStyle = '#7f0000'; rr(e.x - 106, y - 42, 212, 84, 14); ctx.fill();
    ctx.strokeStyle = '#ffd740'; ctx.lineWidth = 5; ctx.stroke();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#fffde7'; rr(e.x - 94 + i * 66, y - 30, 56, 60, 8); ctx.fill();
      const stop = t > 0.28 + i * 0.13;
      ctx.font = `900 40px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = stop ? '#d50000' : '#6d4c41';
      ctx.fillText(stop ? '7' : ['🍒', '⭐', '💎', '🔔'][Math.floor(t * 26 + i) % 4], e.x - 66 + i * 66, y + 14);
    }
    for (let i = 0; i < 12; i++) dot(e.x - 100 + i * 18, y - 50, 4.5, (Math.floor(t * 14) + i) % 2 ? '#ffea00' : '#ff4081');
    if (!done) return;
    for (let i = 0; i < 20 * e.star; i++) {
      const q = t - 0.55 - hash01(i) * 0.2;
      if (q < 0) continue;
      const x = e.x + (hash01(i + 4) - 0.5) * 460 * q * m, cy = y + 30 + (-240 - hash01(i + 8) * 200) * q + 720 * q * q;
      ctx.fillStyle = '#ffca28'; ctx.beginPath(); ctx.ellipse(x, cy, 10 * Math.abs(Math.cos(q * 14 + i)) + 2, 10, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#ff8f00'; ctx.lineWidth = 2; ctx.stroke();
    }
  },
  mirror(e, t, m) {
    ctx.globalCompositeOperation = 'lighter';
    const n = 3 + e.star;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + t * 2.4, d = 110 * m * pop(t, 0.3);
      ctx.save(); ctx.translate(e.x + Math.cos(a) * d, e.y - 40 + Math.sin(a) * d * 0.55); ctx.scale(Math.cos(t * 7 + i) * 0.5 + 0.7, 1);
      poly([0, -42, 21, 0, 0, 42, -21, 0], 'rgba(128,216,255,0.35)', '#e1f5fe', 3);
      poly([-7, -20, 3, -28, -2, 12], 'rgba(255,255,255,0.8)');
      ctx.restore();
    }
  },
  hammer(e, t, m) {
    const s = pop(t, 0.14) * m;
    ctx.translate(e.x, e.y - 40); ctx.rotate(Math.sin(t * 20) * 0.08);
    const pts = [];
    for (let i = 0; i < 24; i++) { const a = i * TAU / 24, r = (i % 2 ? 74 : 126) * s; pts.push(Math.cos(a) * r, Math.sin(a) * r * 0.72); }
    poly(pts, '#ffea00', '#ff3d00', 6);
    ctx.scale(s, s); bigText('뿅!!', 0, 20, 62, '#ff1744');
    for (let i = 0; i < 5; i++) { ctx.fillStyle = '#ffffff'; starShape(Math.cos(t * 6 + i * TAU / 5) * 140, Math.sin(t * 6 + i * TAU / 5) * 50 - 66, 17, t * 5); }
  },
  train(e, t) {
    bigText('빠아앙——!!', e.x, Math.max(170, e.y - 200) - t * 20, 52, '#ffea00');
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 5; ctx.beginPath();
    for (let i = 0; i < 9; i++) { const y = e.y - 12 - i * 17, x = e.x + ((hash01(i) * 520 + t * 1500) % 560) - 280; ctx.moveTo(x, y); ctx.lineTo(x - 90, y); }
    ctx.stroke();
  },
  reaper(e, t, m) {
    const y = e.y - 60 - t * 70;
    ctx.globalAlpha *= 0.85;
    for (let i = 0; i < 10; i++) dot(e.x + Math.sin(t * 6 + i * 2) * 70 * m, e.y - ((t * 150 + i * 19) % 190), 10 + (i % 3) * 5, 'rgba(106,27,154,0.5)');
    emoji('💀', e.x, y, 78 * m * pop(t, 0.25), Math.sin(t * 9) * 0.15);
  },
  pineapple(e, t, m) {
    ctx.translate(e.x, e.y - 30);
    ctx.save(); ctx.rotate(t * 2.2); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); poly([0, 0, 170 * m * pop(t), -18, 170 * m * pop(t), 18], i % 2 ? 'rgba(255,214,0,0.35)' : 'rgba(255,145,0,0.3)'); }
    ctx.restore();
    emoji('🍍', 0, -50 - Math.sin(Math.min(1, t / 0.5) * Math.PI) * 50, 66 * m * pop(t));
    for (let i = 0; i < 6; i++) emoji(i % 2 ? '🌴' : '🌺', Math.cos(i * TAU / 6) * 150 * pop(t, 0.4), Math.sin(i * TAU / 6) * 90 * pop(t, 0.4), 34, t * 3);
  },
  supernova(e, t, m) {
    ctx.globalCompositeOperation = 'lighter'; ctx.translate(e.x, e.y - 30);
    const R = 240 * m * pop(t, 0.35);
    for (let i = 0; i < 16; i++) {
      const a = i * TAU / 16 + t, len = R * (i % 2 ? 0.55 : 1);
      poly([Math.cos(a - 0.05) * 14, Math.sin(a - 0.05) * 14, Math.cos(a) * len, Math.sin(a) * len, Math.cos(a + 0.05) * 14, Math.sin(a + 0.05) * 14], i % 3 ? 'rgba(179,157,255,0.8)' : 'rgba(255,255,255,0.9)');
    }
    hoop(0, 0, R * 0.7, R * 0.7, '#80d8ff', 6 * (1 - t / e.dur));
    hoop(0, 0, R, R * 0.3, '#ea80fc', 4);
    dot(0, 0, 36 * m * (1 - t / e.dur), '#ffffff');
  },
  crescendo(e, t, m) {
    for (let i = 0; i < 6 + e.star * 3; i++) {
      const x = e.x + (i - 4) * 36 * m * pop(t, 0.4), y = e.y - 40 - t * (90 + hash01(i) * 120) + Math.sin(t * 9 + i) * 15;
      ctx.font = `900 ${Math.round(28 + (i % 3) * 12)}px ${FONT}`; ctx.textAlign = 'center';
      ctx.lineWidth = 5; ctx.strokeStyle = '#3e2723'; ctx.strokeText(i % 2 ? '♫' : '♪', x, y);
      ctx.fillStyle = PRISM_COLORS[i % 7]; ctx.fillText(i % 2 ? '♫' : '♪', x, y);
    }
  },
  laserwire(e, t, m) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4 + e.star; i++) {
      const a = hash01(i) * Math.PI, len = 175 * m * pop(t - i * 0.03, 0.15);
      for (const [w, col] of [[10, 'rgba(24,255,255,0.35)'], [2.5, '#ffffff']]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(e.x - Math.cos(a) * len, e.y - 30 - Math.sin(a) * len); ctx.lineTo(e.x + Math.cos(a) * len, e.y - 30 + Math.sin(a) * len); ctx.stroke(); }
    }
  },
  prism(e, t, m) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const R = (40 + i * 17) * m * pop(t, 0.45);
      ctx.strokeStyle = PRISM_COLORS[i]; ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(e.x, e.y, R, Math.PI, TAU); ctx.stroke();
    }
    for (let i = 0; i < 6; i++) { ctx.fillStyle = '#ffffff'; starShape(e.x + (hash01(i) - 0.5) * 280, e.y - 40 - hash01(i + 3) * 160, 13 * Math.abs(Math.sin(t * 11 + i)), t); }
  },
  timestop(e, t, m) {
    ctx.translate(e.x, e.y - 160);
    const r = 82 * m * pop(t, 0.2);
    dot(0, 0, r, 'rgba(10,14,34,0.55)');
    hoop(0, 0, r, r, '#e0e0e0', 6);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
    for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8); ctx.lineTo(Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94); ctx.stroke(); }
    const spin = -9 * Math.min(t, 0.5);
    for (const [a, len, w] of [[spin, 0.72, 6], [spin * 3, 0.5, 9]]) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * r * len, Math.sin(a) * r * len); ctx.stroke(); }
  },
  spiral(e, t, m) {
    ctx.globalCompositeOperation = 'lighter'; ctx.translate(e.x, e.y - 20); ctx.rotate(t * 13);
    for (let arm = 0; arm < 2 + e.star; arm++) {
      ctx.rotate(TAU / (2 + e.star));
      ctx.strokeStyle = arm % 2 ? '#64ffda' : '#40c4ff'; ctx.lineWidth = 7; ctx.beginPath();
      for (let i = 0; i <= 26; i++) { const r = i * 6.4 * m * pop(t, 0.35), a = i * 0.19; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.stroke();
    }
  },
  // 산탄·연발: 포구에서 터지는 큰 화염
  muzzle(e, t, m) {
    ctx.globalCompositeOperation = 'lighter'; ctx.translate(e.x, e.y); ctx.rotate(e.ang);
    const L = (140 + e.star * 25) * pop(t, 0.08);
    for (let i = -3; i <= 3; i++) poly([0, -7, L * (1 - Math.abs(i) * 0.13), i * 24, 0, 7], i % 2 ? 'rgba(255,145,0,0.75)' : 'rgba(255,230,120,0.85)');
    hoop(30 + t * 260, 0, 12 + t * 55, 30 + t * 140, 'rgba(255,255,255,0.85)', 5);
  }
};

// 착탄 때 가진 영웅 카드마다 한 번씩 (한 번의 발사에서 첫 착탄만)
const IMPACT_FX = {
  airstrike: 1.0, homing: 0.8, blackhole: 1.1, glass: 0.8, leech: 1.3, volcano: 1.0, lightning: 1.0, jackpot: 1.4, mirror: 0.9,
  hammer: 0.8, train: 1.0, reaper: 1.1, pineapple: 1.0, supernova: 0.9, crescendo: 1.0, laserwire: 0.8, prism: 1.0, timestop: 1.0, spiral: 0.9
};
function cardImpactFx(s, c) {
  if (s.child) return;
  const owner = s.owner, key = s.volley || s;
  const done = key.artDone || (key.artDone = {});
  const held = new Set(owner.cards || []);
  for (const id of held) {
    if (!IMPACT_FX[id] || done[id]) continue;
    done[id] = true;
    spawnFx(id, c.x, c.y, owner, IMPACT_FX[id]);
  }
  // 핵탄두 2성·3성: 하늘에 해골 구름과 충격 고리
  if (held.has('nuke') && cardStar(owner, 'nuke') >= 2 && !done.nuke) {
    done.nuke = true;
    spawnFx('nuke', c.x, c.y, owner, 1.8);
  }
}
FX_ART.nuke = (e, t) => {
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < e.star + 1; i++) {
    const r = Math.max(0, t - i * 0.18) * 430;
    hoop(e.x, e.y - 20, r, r * 0.26, i % 2 ? '#ffea00' : '#c6ff00', 12 * (1 - t / e.dur));
  }
  ctx.globalCompositeOperation = 'source-over';
  const y = Math.max(200, e.y - 150 - t * 220);
  emoji('☠️', e.x, y, 130 * pop(t, 0.5));
  if (e.star >= 3) {
    emoji('☢️', e.x - 190, y + 50, 82 * pop(t - 0.2, 0.4), t * 4);
    emoji('☢️', e.x + 190, y + 50, 82 * pop(t - 0.2, 0.4), -t * 4);
  }
};

function muzzleFx(p, a) {
  const id = ['buckshot', 'burst'].find(c => (p.cards || []).includes(c));
  if (!id) return;
  const s = p.stats.tankScale, d = BARREL_LEN * s + 8;
  spawnFx('muzzle', p.x + Math.cos(a) * d, p.y - PIVOT_Y * s - Math.sin(a) * d, p, 0.4, { ang: -a, star: cardStar(p, id) });
}

/* ============================ 3. 일반 카드 탱크 장식 ============================ */
// 거대화한 포탄: 불타는 가시 포탄
function drawGiantShell(s) {
  const held = s.owner.cards || [];
  if (!held.includes('giant')) return;
  const n = cardStar(s.owner, 'giant'), r = s.r;
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.vy, s.vx));
  poly([-r * 0.3, -r * 1.2, -r * (3 + n * 0.7), 0, -r * 0.3, r * 1.2], 'rgba(255,111,0,0.6)');
  poly([-r * 0.3, -r * 0.7, -r * (2 + n * 0.4), 0, -r * 0.3, r * 0.7], 'rgba(255,214,0,0.8)');
  ctx.rotate(G.time * 9);
  for (let i = 0; i < 6 + n * 2; i++) { ctx.rotate(TAU / (6 + n * 2)); poly([r, -r * 0.26, r * (1.45 + n * 0.1), 0, r, r * 0.26], n >= 3 ? '#ffd740' : '#cfd8dc'); }
  hoop(0, 0, r * 1.16, r * 1.16, n >= 2 ? '#ff3d00' : '#ffa726', 2.5);
  ctx.restore();
}

// 장식은 탱크 좌표계(앞쪽이 +x, 위쪽이 -y)에 그림. n = 중첩 수
const DECOR = {
  // 장갑판 → 가시와 배기통 → 황금 장식 · 뿔 · 어깨 포 · 코어
  giant(n, p) {
    const trim = n >= 3 ? '#ffd740' : '#cfd8dc', plate = n >= 3 ? '#5d4037' : '#546e7a';
    poly([-28, -13, 26, -13, 31, -5, 24, 0, -26, 0, -31, -6], plate, trim, 1.6);
    for (let x = -22; x <= 20; x += 8.4) dot(x, -6.5, 1.5, trim);
    poly([20, -20, 30, -12, 26, -9, 17, -17], plate, trim, 1.4);
    if (n >= 2) {
      for (const x of [-23, -17, -11]) poly([x - 3, -18, x - 6, -29, x + 2.5, -18.5], trim, '#37474f', 0.8);
      for (const x of [15, 20]) poly([x - 2.5, -16 + (x - 15) * 0.8, x + 4, -24 + (x - 15) * 0.8, x + 2.5, -15 + (x - 15) * 0.8], trim, '#37474f', 0.8);
      for (const [x, h] of [[-27, 22], [-32, 17]]) {
        ctx.fillStyle = '#37474f'; ctx.fillRect(x, -12 - h, 4.2, h);
        ctx.fillStyle = trim; ctx.fillRect(x - 0.8, -13 - h, 5.8, 2.6);
        const puff = (G.time * 1.6 + x * 0.13) % 1;
        dot(x + 2 - puff * 9, -15 - h - puff * 16, 2 + puff * 4.5, `rgba(170,170,170,${0.55 * (1 - puff)})`);
      }
    }
    if (n >= 3) {
      // 뿔
      for (const [bx, dir] of [[-9, -1], [11, 1]]) {
        ctx.fillStyle = '#fff3e0'; ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(bx - 4, -27); ctx.quadraticCurveTo(bx + dir * 17, -32, bx + dir * 13, -48); ctx.quadraticCurveTo(bx + dir * 6, -37, bx + 3, -31); ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      // 어깨 포
      ctx.save(); ctx.translate(-23, -24); ctx.rotate(-0.12); ctx.scale(0.82, 0.82);
      ctx.fillStyle = '#37474f'; rr(-7, -5, 15, 10, 3); ctx.fill();
      ctx.fillStyle = '#263238'; ctx.fillRect(6, -3, 17, 6);
      ctx.fillStyle = trim; ctx.fillRect(21, -4, 3.4, 8);
      ctx.restore();
      // 빛나는 동력 코어
      const glow = 0.5 + 0.5 * Math.sin(G.time * 5);
      dot(1, -14.5, 6.5 + glow * 2, `rgba(255,61,0,${0.3 + glow * 0.25})`); dot(1, -14.5, 3.6, '#ffea00'); dot(1, -14.5, 1.5, '#ffffff');
      hoop(1, -14.5, 5.4, 5.4, trim, 1.2);
    }
  },
  // 앞쪽 쇳덩이 추
  heavy(n) {
    for (let i = 0; i < n; i++) {
      const x = 22 + i * 5.2;
      ctx.fillStyle = i % 2 ? '#455a64' : '#263238'; rr(x, -17 + i, 5, 17 - i, 1.5); ctx.fill();
      dot(x + 2.5, -9, 1.2, '#b0bec5');
    }
    if (n >= 3) { dot(30, -22, 6, '#212121'); dot(28, -24, 1.8, 'rgba(255,255,255,0.55)'); }
  },
  // 바닥 스프링과 뒤에 매단 공
  bouncer(n) {
    ctx.strokeStyle = '#ffab40'; ctx.lineWidth = 1.7;
    for (const bx of n >= 2 ? [-20, 0, 20] : [-18, 18]) {
      ctx.beginPath();
      for (let i = 0; i <= 5; i++) ctx.lineTo(bx + (i % 2 ? 4.5 : -4.5), 0.5 + i * 1.4);
      ctx.stroke();
    }
    for (let i = 0; i < n; i++) emoji('🏀', -33 - i * 8, -7 - Math.abs(Math.sin(G.time * 5 + i)) * 13, 10);
  },
  // 주위를 도는 벌
  bee(n) {
    for (let i = 0; i < n + 1; i++) {
      const a = G.time * (2.4 + i * 0.35) + i * TAU / (n + 1);
      emoji('🐝', Math.cos(a) * (36 + i * 3), -28 + Math.sin(a * 2) * 9 + Math.sin(a) * 6, 11);
    }
    if (n >= 3) emoji('👑', Math.cos(G.time * 2.4) * 36, -37 + Math.sin(G.time * 4.8) * 9, 8);
  },
  // 등에 꽂은 폭죽 로켓
  firework(n) {
    for (let i = 0; i < n + 1; i++) {
      ctx.save(); ctx.translate(-14 - i * 4.6, -19); ctx.rotate(-0.38 - i * 0.12);
      ctx.fillStyle = '#d7ccc8'; ctx.fillRect(-0.6, -9, 1.2, 10);
      ctx.fillStyle = PRISM_COLORS[(i * 2) % 7]; ctx.fillRect(-2.2, -21, 4.4, 13);
      poly([-3, -21, 0, -27, 3, -21], '#ffd740');
      ctx.restore();
    }
    if (Math.floor(G.time * 5) % 3 === 0) { ctx.fillStyle = '#fff59d'; starShape(-23, -46, 4 + n, G.time * 4); }
  },
  banana(n) {
    for (let i = 0; i < n; i++) emoji('🍌', -25 - i * 3.5, -17 + i * 5, 12, 0.5 + i * 0.45 + Math.sin(G.time * 4 + i) * 0.1);
    if (n >= 3) emoji('🐒', -31, -29 + Math.sin(G.time * 6) * 1.5, 13);
  },
  // 포탑에 올라탄 닭
  chicken(n) {
    emoji('🐔', -6, -40 - Math.abs(Math.sin(G.time * 4)) * 2.5, 15);
    if (n >= 2) emoji('🥚', -17, -23, 8);
    if (n >= 3) { emoji('🐤', 7, -37 - Math.abs(Math.sin(G.time * 6 + 1)) * 3, 10); emoji('👑', -6, -50, 8); }
  },
  // 가시와 화분 선인장
  cactus(n) {
    ctx.strokeStyle = '#aed581'; ctx.lineWidth = 1.3; ctx.beginPath();
    for (let i = 0; i < 3 + n * 2; i++) { const x = -20 + i * (38 / (2 + n * 2)); ctx.moveTo(x, -12); ctx.lineTo(x - 2.5, -17); ctx.moveTo(x, -12); ctx.lineTo(x + 2.5, -16); }
    ctx.stroke();
    emoji('🌵', 18, -25 - n, 11 + n * 2.5);
  },
  // 뒤에서 타들어가는 도화선 폭탄
  linebomb(n) {
    ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-24, -8); ctx.quadraticCurveTo(-33, 4, -36, -2);
    for (let i = 1; i < n; i++) ctx.quadraticCurveTo(-36 - i * 9 + 4, 6, -36 - i * 10, -2);
    ctx.stroke();
    for (let i = 0; i < n; i++) {
      const x = -36 - i * 10;
      dot(x, -2, 4.4, '#212121'); dot(x - 1.4, -3.5, 1.2, '#90a4ae');
      if (Math.floor(G.time * 9 + i) % 2) { ctx.fillStyle = '#ffea00'; starShape(x + 2, -7.5, 3.6, G.time * 7); }
    }
  },
  // 팝콘 통에서 팝콘이 튀어오름
  popcorn(n) {
    poly([3, -31, 15, -31, 13.5, -41, 4.5, -41], '#ffffff', '#b71c1c', 1);
    ctx.fillStyle = '#e53935'; ctx.fillRect(7, -40.5, 2.4, 9.5); ctx.fillRect(11.4, -40.5, 1.8, 9.5);
    for (let i = 0; i < 4; i++) dot(5.5 + i * 2.8, -42 - (i % 2) * 2, 2.5, '#fff8e1');
    for (let i = 0; i < n * 2; i++) {
      const q = (G.time * 1.3 + i * 0.37) % 1;
      dot(9 + (hash01(i) - 0.5) * 30 * q, -44 - Math.sin(q * Math.PI) * (13 + n * 3), 2.2, '#ffe082');
    }
  }
};
// 겹쳐 그리는 순서 (거대화 장갑이 가장 아래)
const DECOR_ORDER = ['giant', 'heavy', 'firework', 'banana', 'cactus', 'popcorn', 'chicken', 'bouncer', 'linebomb', 'bee'];

function drawDecor(p) {
  if (!p.alive || !p.cards || !p.cards.length) return;
  const s = p.stats.tankScale;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(tankTilt(p)); ctx.scale(s * p.side, s);
  for (const id of DECOR_ORDER) {
    if (!p.cards.includes(id)) continue;
    ctx.save(); DECOR[id](cardStar(p, id), p); ctx.restore();
  }
  ctx.restore();
}
