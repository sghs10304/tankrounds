'use strict';

/* ============================================================
   신화 카드 「선」 (MYTHIC)
   - 내 2·4·8·16…번째 턴(2의 거듭제곱, 라운드마다 다시 셈)에, 포탄이 상대 탱크 본체에 '직접' 명중했을 때만 발동 (폭발 범위·지형 선충돌은 발동 안 함)
   - 화면이 완전히 어두워짐 → 붉은 死 → 왼쪽에서 오른쪽으로 천천히 선을 그음 → 펑!
   - 선이 지나간 자리의 모든 것(지형·그 높이의 탱크·드럼통)이 파괴되고 탱크는 위아래로 갈라짐
   피해·지형 판정은 f.t 기준이라 온라인에서도 같은 결과가 나옴
   ============================================================ */
// 타임라인(초): 완전 암전 → 붉은 死 → 왼쪽에서 오른쪽으로 천천히 선 긋기 → 펑
const LN_DARK = 1.0, LN_KANJI = 0.7, LN_START = 2.3, LN_DRAW = 1.5, LN_CUT = LN_START + LN_DRAW, LN_END = LN_CUT + 1.7, LN_WIDTH = 11;

// 발동 가능한 턴: '내 턴'만 세어서 2·4·8·16·32… 번째 내 턴(2의 거듭제곱)에만 (1v1 선공이면 전체 3·7·15…번째 턴)
const lineTurnOk = n => n >= 2 && (n & (n - 1)) === 0;
const lineNextTurn = n => { let k = 2; while (k <= n) k *= 2; return k; };
const hookLine = (c, owner) => {
  const hit = c.hit;
  // 직접 명중만: 탱크 본체에 맞은 경우 (지형·벽에 먼저 닿으면 hit.type 이 달라짐)
  if (!hit || hit.type !== 'tank' || !hit.tank || !hit.tank.alive || !isHostile(owner, hit.tank)) return;
  if (!lineTurnOk(owner.ownTurns || 0)) { // 발동 턴이 아니면 평범한 직격
    if (legendOnce(c, 'line-wait')) G.floaters.push({ x: hit.tank.x, y: hit.tank.y - 90, text: `「선」은 ${lineNextTurn(owner.ownTurns || 0)}번째 내 턴에 발동`, color: '#ffffff', t: 0, life: 1.6 });
    return;
  }
  if (!legendOnce(c, 'line')) return;
  c.damage = 0; c.noCarve = true; // 평범한 폭발 피해 대신 선이 처리
  const v = hit.tank;
  spawnLegend('line', c, owner, 1, { victim: v, lx: v.x, ly: v.y - 14 * v.stats.tankScale });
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
  if (once(f, 'hum')) Sfx.siren();
  if (f.t >= LN_CUT && once(f, 'cut')) {
    const y = f.ly;
    // 선이 지나간 자리: 왼쪽 끝에서 오른쪽 끝까지 지형을 가늘게 파냄 + 드럼통 연쇄
    for (let x = 0; x <= WW; x += 12) Terrain.carve(x, y, LN_WIDTH);
    for (let x = 60; x < WW; x += 120) igniteBarrels(x, y, 70);
    // 선 높이에 걸친 탱크는 전부 (쏜 사람 제외) 파괴
    f.cutX = {};
    for (const p of players) {
      if (!p.alive || p === f.owner || !isHostile(f.owner, p)) continue;
      const cy = p.y - 14 * p.stats.tankScale;
      if (p === f.victim || Math.abs(cy - y) < 28 * p.stats.tankScale + LN_WIDTH) { f.cutX[p.id] = p.x; lineKill(f, p); }
    }
    // 펑: 선을 따라 불꽃이 터짐
    for (let x = 40; x < WW; x += 90) burst(x, y, 6, { colors: ['#ffffff', '#ff5252', '#ffd54f'], speed: 520, life: 0.7, size: 4, kind: 'spark' });
    burst(f.lx, y, 40, { colors: ['#ffffff', '#ff1744', '#ffea00'], speed: 700, life: 0.9, size: 5, kind: 'spark' });
    G.rings.push({ x: f.lx, y, max: 260, t: 0, life: 0.5, color: '255,255,255' });
    G.flashes.push({ x: f.lx, y, r: 260, t: 0, life: 0.35 });
    G.screenFlash = Math.max(G.screenFlash, 1.0); G.shake = Math.max(G.shake, 40);
    Sfx.nuke();
  }
  return f.t < LN_END;
}

function drawLine(f) {
  const t = f.t, y = f.ly, X0 = -300, X1 = WW + 300;
  // 1) 화면이 완전히 어두워짐 → 끝나갈 때 서서히 밝아짐
  const dim = 0.97 * clamp(t / LN_DARK, 0, 1) * clamp((LN_CUT + 1.1 - t) / 0.9, 0, 1);
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${dim})`; ctx.fillRect(-3000, -3000, WW + 6000, H + 6000);
  // 2) 붉은 死
  const ka = clamp((t - LN_KANJI) / 0.6, 0, 1) * clamp((LN_CUT + 0.15 - t) / 0.25, 0, 1);
  if (ka > 0) {
    const pop = 1 + 0.25 * (1 - clamp((t - LN_KANJI) / 0.5, 0, 1)), ky = clamp(y - 150, 150, H - 200);
    ctx.save(); ctx.translate(clamp(f.lx, 200, WW - 200), ky); ctx.scale(pop, pop);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = ka;
    ctx.font = `900 230px ${FONT}`; ctx.shadowColor = '#ff0010'; ctx.shadowBlur = 50 + 20 * Math.sin(t * 9);
    ctx.fillStyle = '#e00018'; ctx.fillText('死', 0, 0); ctx.shadowBlur = 0;
    ctx.lineWidth = 3; ctx.strokeStyle = '#ff5a5a'; ctx.strokeText('死', 0, 0);
    ctx.restore();
  }
  // 3) 왼쪽에서 오른쪽으로 선 긋기
  if (t >= LN_START && t < LN_CUT) {
    const q = clamp((t - LN_START) / LN_DRAW, 0, 1), hx = X0 + (X1 - X0) * q;
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(X0, y); ctx.lineTo(hx, y); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(X0, y); ctx.lineTo(hx, y); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(hx, y, 9, 0, TAU); ctx.fill(); // 선 끝 불빛
  } else if (t >= LN_CUT) {
    const a = clamp(1 - (t - LN_CUT) / 1.0, 0, 1);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,255,255,${0.4 * a})`; ctx.fillRect(X0, y - 30 * a - 4, X1 - X0, 60 * a + 8);
    ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(X0, y - 3 - 3 * a, X1 - X0, 6 + 6 * a);
    ctx.globalCompositeOperation = 'source-over';
    // 위아래로 갈라진 탱크
    for (const p of players) {
      if (!f.cutX || f.cutX[p.id] === undefined || !p.lineHide) continue;
      const dt = t - LN_CUT, fade = clamp(1.5 - dt, 0, 1);
      if (fade <= 0) continue;
      const was = p.alive, wx = f.cutX[p.id];
      for (const sd of [-1, 1]) {
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(wx, y); ctx.translate(sd * dt * 18, sd * Math.min(60, dt * 55)); ctx.rotate(sd * Math.min(0.45, dt * 0.4)); ctx.translate(-wx, -y);
        ctx.beginPath(); ctx.rect(wx - 120, sd < 0 ? y - 200 : y, 240, 200); ctx.clip();
        p.alive = true; p._half = true; drawTank(p); p._half = false; p.alive = was;
        ctx.restore();
      }
    }
  }
  ctx.restore();
}
LEGEND_FIELDS.line = { update: updateLine, draw: drawLine };

const LINE_CARD = {
  line: newCard('／', '선', '선', '신화 병기', '#ffffff', ['내 2·4·8·16…번째 턴에 상대 탱크를 직격하면 발동', '死 → 선이 좌에서 우로 그어진 뒤 펑! 지나간 곳 전부 파괴'], 'line', { onDetonate: hookLine })
};
Object.assign(CARD_DEFS, LINE_CARD);
CARD_POOL.push('line');
