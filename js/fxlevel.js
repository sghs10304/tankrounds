'use strict';

/* ============================================================
   이펙트 품질 설정 (낮음 / 보통 / 높음) — 렉이 심한 기기용
   연출에만 영향. 피해·판정·지형은 전혀 달라지지 않아서 온라인에서도 같음.
   기본값: 터치 기기 = 보통, PC = 높음 (기기에 저장)
   ============================================================ */
const FX_KEY = 'tankrounds.fx';
const FX_NAMES = ['낮음', '보통', '높음'];
const FX_PART = [0.2, 0.5, 1], FX_SHAKE = [0.35, 0.65, 1], FX_FLASH = [0.35, 0.7, 1];
let fxLv = IS_TOUCH ? 1 : 2;
try { const v = localStorage.getItem(FX_KEY); if (v === '0' || v === '1' || v === '2') fxLv = Number(v); } catch {}
const fxLevel = () => fxLv;
// 탄·대기 탄이 몰리면(예: 3연발+산탄+암탉 3성) 연출 개수를 자동으로 더 줄인다. 판정은 그대로.
let fxLoad = 1;
function updateFxLoad() {
  const L = G.shells.length + G.pending.length * 0.5 + G.rings.length * 0.3;
  const target = L < 30 ? 1 : Math.max(0.2, 30 / L);
  fxLoad += (target - fxLoad) * (target < fxLoad ? 0.5 : 0.1);
}
const fxN = n => Math.max(1, Math.ceil(n * FX_PART[fxLv] * fxLoad)); // 파티클·장식 개수 보정
function cycleFx() { fxLv = fxLv === 0 ? 2 : fxLv - 1; try { localStorage.setItem(FX_KEY, String(fxLv)); } catch {} }

const FX_CHIP = { x: 1368, y: 226, w: 212, h: 32 };
const fxChipAt = (x, y) => x >= FX_CHIP.x && x <= FX_CHIP.x + FX_CHIP.w && y >= FX_CHIP.y && y <= FX_CHIP.y + FX_CHIP.h;
function drawFxChip() {
  const c = FX_CHIP;
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,34,0.8)'; rr(c.x, c.y, c.w, c.h, 16); ctx.fill();
  ctx.strokeStyle = ['#ffb74d', '#4fc3f7', '#69f0ae'][fxLv]; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'center'; ctx.font = `bold 15px ${FONT}`; ctx.fillStyle = '#fff';
  ctx.fillText(`✨ 이펙트 ${FX_NAMES[fxLv]}`, c.x + c.w / 2, c.y + 22);
  ctx.restore();
}
