'use strict';

/* ============================================================
   체력바 밑 카드 칸 설명 말풍선
   - 마우스를 올리면 뜨고, 클릭(터치는 탭)하면 고정/해제
   - HUD 가 카드 칸을 그릴 때 G.chipRects 에 위치를 기록 → 여기서 마우스 위치와 맞춰 봄
   ============================================================ */
const ChipTip = { x: -1, y: -1, pinned: null };

// 카드별 '지금 상태' 한 줄 (조건부 신화 카드용). 없으면 설명만 보여줌
const CARD_TIP_EXTRA = {
  line: p => { const n = p.ownTurns || 0; return lineTurnOk(n) ? `⚡ 지금 내 ${n}번째 턴 — 발동 가능` : `⏳ 지금 내 ${n}번째 턴 · 다음 발동: 내 ${lineNextTurn(n)}번째 턴`; },
  void: p => voidReady(p) ? '⚡ 이번 라운드 사용 가능' : (p.voidUsedRound === G.round ? '⏳ 이번 라운드는 이미 사용함' : `⏳ ${voidNext(p)}라운드에 사용 가능`)
};

function chipAt(x, y) {
  for (let i = G.chipRects.length - 1; i >= 0; i--) {
    const r = G.chipRects[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return r;
  }
  return null;
}
const chipKey = r => r ? `${r.pid}:${r.id}` : null;

function chipTipSetup() {
  canvas.addEventListener('mousemove', e => { const c = getCanvasCoords(e.clientX, e.clientY); ChipTip.x = c.x; ChipTip.y = c.y; });
  canvas.addEventListener('mouseleave', () => { ChipTip.x = ChipTip.y = -1; });
  canvas.addEventListener('click', e => {
    if (G.state === 'title' || G.state === 'cards' || G.state === 'vote') return;
    const c = getCanvasCoords(e.clientX, e.clientY), r = chipAt(c.x, c.y);
    ChipTip.x = c.x; ChipTip.y = c.y;
    ChipTip.pinned = r && chipKey(r) !== ChipTip.pinned ? chipKey(r) : null; // 같은 칸 다시 누르면 닫힘
  });
}
chipTipSetup();

function wrapLines(text, maxW) {
  const out = []; let line = '';
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxW && line) { out.push(line); line = ch === ' ' ? '' : ch; } else line += ch;
  }
  if (line) out.push(line);
  return out;
}

function drawChipTip() {
  if (G.state === 'title' || G.state === 'cards' || G.state === 'vote' || !G.chipRects.length) return;
  let r = ChipTip.pinned ? G.chipRects.find(q => chipKey(q) === ChipTip.pinned) : null;
  if (!r) { ChipTip.pinned = ChipTip.pinned && null; r = chipAt(ChipTip.x, ChipTip.y); }
  if (!r) return;
  const p = players[r.pid], d = CARD_DEFS[r.id];
  if (!p || !d) return;
  const count = countCards(p)[r.id] || 1, rar = RARITY[rarityOf(r.id)] || RARITY.common, star = star3Of(r.id);
  const maxed = count >= MAX_STACK;
  const W_IN = 300, PAD = 14;
  ctx.save();
  ctx.font = `13px ${FONT}`;
  const lines = [];
  for (const t of d.desc) lines.push({ t: wrapLines(t, W_IN), c: '#e8eaf6' });
  if (maxed && star) lines.push({ t: wrapLines(`★★★ ${AWAKEN_NAMES[r.id] || ''}: ${star.text}`, W_IN), c: '#ffd54f' });
  const extra = CARD_TIP_EXTRA[r.id] ? CARD_TIP_EXTRA[r.id](p) : '';
  if (extra) lines.push({ t: wrapLines(extra, W_IN), c: extra.startsWith('⚡') ? '#69f0ae' : '#ffab91' });
  const lh = 18, bodyH = lines.reduce((s, l) => s + l.t.length * lh + 4, 0);
  const w = W_IN + PAD * 2, h = 46 + bodyH + 8;
  let x = clamp(r.x, 8, W - w - 8), y = r.y + r.h + 8;
  if (y + h > H - 8) y = r.y - h - 8;
  y = Math.max(8, y);
  // 말풍선 몸통
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 16;
  ctx.fillStyle = 'rgba(14,12,34,0.96)'; rr(x, y, w, h, 12); ctx.fill(); ctx.shadowBlur = 0;
  ctx.strokeStyle = d.color; ctx.lineWidth = 2; rr(x, y, w, h, 12); ctx.stroke();
  // 머리: 아이콘 · 이름 · 등급/별
  ctx.textAlign = 'left'; ctx.font = `28px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(d.icon, x + PAD, y + 34);
  ctx.font = `bold 17px ${FONT}`; ctx.fillText(d.name + (count > 1 ? ` ×${count}` : ''), x + PAD + 40, y + 24);
  ctx.font = `12px ${FONT}`; ctx.fillStyle = rar.color; ctx.fillText(`${rarityOf(r.id) === 'mythic' ? '' : '★'.repeat(Math.min(count, MAX_STACK)) + '☆'.repeat(Math.max(0, MAX_STACK - count)) + '  '}${rar.name}${ChipTip.pinned ? '  · 고정됨 (다시 누르면 닫힘)' : ''}`, x + PAD + 40, y + 40);
  // 본문
  ctx.font = `13px ${FONT}`;
  let ty = y + 46 + 14;
  for (const l of lines) { ctx.fillStyle = l.c; for (const t of l.t) { ctx.fillText(t, x + PAD, ty); ty += lh; } ty += 4; }
  ctx.restore();
}
