'use strict';

/* ============================================================
   신화 카드 「선」 (MYTHIC)
   - 포탄이 상대 탱크 본체에 '직접' 명중했을 때만 발동 (폭발 범위·지형 선충돌은 발동 안 함)
   - 화면이 어두워지고, 흰색 선이 탱크를 위아래로 가름 → 선이 지나간 자리의 모든 것(지형·탱크)이 파괴됨
   - 일반 폭발 연출은 일부러 최소화: 짧고 강렬하게
   피해·지형 판정은 f.t 기준이라 온라인에서도 같은 결과가 나옴
   ============================================================ */
const LN_DIM = 0.5, LN_CUT = 0.62, LN_END = 2.0, LN_WIDTH = 11; // 선이 지나가는 폭의 절반(지형 파괴 반경)

const hookLine = (c, owner) => {
  const hit = c.hit;
  // 직접 명중만: 탱크 본체에 맞은 경우 (지형·벽에 먼저 닿으면 hit.type 이 달라짐)
  if (!hit || hit.type !== 'tank' || !hit.tank || !hit.tank.alive || !isHostile(owner, hit.tank)) return;
  if (!legendOnce(c, 'line')) return;
  c.damage = 0; c.noCarve = true; // 평범한 폭발 피해 대신 선이 처리
  spawnLegend('line', c, owner, 1, { victim: hit.tank, lx: hit.tank.x });
  legendCutin(owner, 'line');
};

function lineKill(f, p) {
  if (!p.alive) return;
  trackDamage(f.owner, p, Math.max(0, p.hp), true);
  p.phoenixCharges = 0; p.hp = 0; p.alive = false; p.lineHide = true;
  Sfx.ko();
  startFinisher(p);
}

function updateLine(f) {
  if (f.t >= LN_CUT && once(f, 'cut')) {
    const x = f.lx;
    // 선이 지나간 자리: 하늘에서 바닥까지 지형을 가늘게 파냄
    for (let y = groundAt(x) - 30; y < H - BEDROCK; y += 12) Terrain.carve(x, y, LN_WIDTH);
    igniteBarrels(x, groundAt(x) - 20, 60);
    // 선 위에 있는 탱크는 전부 (쏜 사람 제외) 파괴
    for (const p of players) {
      if (!p.alive || p === f.owner || !isHostile(f.owner, p)) continue;
      if (p === f.victim || Math.abs(p.x - x) < 24 * p.stats.tankScale + LN_WIDTH) { f.cutX = f.cutX || {}; f.cutX[p.id] = p.x; lineKill(f, p); }
    }
    f.cutDone = true;
    burst(x, groundAt(x) - 30, 22, { colors: ['#ffffff', '#e0e0e0'], speed: 520, life: 0.5, size: 3, kind: 'spark' });
    G.screenFlash = Math.max(G.screenFlash, 0.7); G.shake = Math.max(G.shake, 16);
    Sfx.nuke();
  }
  return f.t < LN_END;
}

function drawLine(f) {
  const t = f.t, x = f.lx, top = -3000, bot = H + 3000;
  const dim = 0.8 * clamp(t / LN_DIM, 0, 1) * clamp((LN_CUT + 1.2 - t) / 0.9, 0, 1);
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${dim})`; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000);
  if (t < LN_CUT) {
    // 선이 위에서 아래로 가늘게 그어지기 시작
    const q = clamp((t - 0.18) / (LN_CUT - 0.18), 0, 1);
    ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.65 * q})`; ctx.lineWidth = 1 + 2 * q;
    ctx.beginPath(); ctx.moveTo(x, -20); ctx.lineTo(x, -20 + (H + 40) * q); ctx.stroke();
  } else {
    const a = clamp(1 - (t - LN_CUT) / 1.1, 0, 1);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,255,255,${0.35 * a})`; ctx.fillRect(x - 38 * a - 4, top, 76 * a + 8, bot - top);
    ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(x - 3 - 3 * a, top, 6 + 6 * a, bot - top);
    ctx.globalCompositeOperation = 'source-over';
    // 두 동강 난 탱크
    for (const p of players) {
      const cx = f.cutX && f.cutX[p.id];
      if (cx === undefined || !p.lineHide) continue;
      const dt = t - LN_CUT, fade = clamp(1.6 - dt, 0, 1);
      if (fade <= 0) continue;
      const was = p.alive, wasX = p.x;
      for (const sd of [-1, 1]) {
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(wasX + sd * dt * 70, p.y - 14 + dt * dt * 60 * (sd > 0 ? 1 : 0.6));
        ctx.rotate(sd * Math.min(0.5, dt * 0.45));
        ctx.translate(-wasX, -(p.y - 14));
        ctx.beginPath(); ctx.rect(sd < 0 ? wasX - 120 : wasX, p.y - 160, 120, 200); ctx.clip();
        p.alive = true; p._half = true; drawTank(p); p._half = false; p.alive = was;
        ctx.restore();
      }
    }
  }
  ctx.restore();
}
LEGEND_FIELDS.line = { update: updateLine, draw: drawLine };

const LINE_CARD = {
  line: newCard('／', '선', '선', '신화 병기', '#ffffff', ['상대 탱크를 직접 명중하면 발동', '탱크를 두 동강 내고, 선이 지나간 자리를 모두 파괴'], 'line', { onDetonate: hookLine })
};
Object.assign(CARD_DEFS, LINE_CARD);
CARD_POOL.push('line');
