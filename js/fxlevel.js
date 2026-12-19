'use strict';

/* ============================================================
   이펙트 품질 설정 (낮음 / 보통 / 높음) — 렉이 심한 기기용
   연출에만 영향. 피해·판정·지형은 전혀 달라지지 않아서 온라인에서도 같음.
   기본값: 터치 기기 = 보통, PC = 높음 (기기에 저장)
   ============================================================ */
const FX_KEY = 'tankrounds.fx2';
const FX_NAMES = ['꺼짐', '낮음', '보통', '높음'];
const FX_PART = [0, 0.2, 0.5, 1], FX_SHAKE = [0, 0.35, 0.65, 1], FX_FLASH = [0, 0.35, 0.7, 1];
// 0=꺼짐 1=낮음 2=보통 3=높음. 기본값: 터치 기기 = 보통, PC = 높음 (기기에 저장)
let fxLv = IS_TOUCH ? 2 : 3;
try {
  const v = localStorage.getItem(FX_KEY), old = localStorage.getItem('tankrounds.fx'); // 예전 저장값(낮음/보통/높음=0/1/2)은 +1로 옮김
  if (v === '0' || v === '1' || v === '2' || v === '3') fxLv = Number(v);
  else if (old === '0' || old === '1' || old === '2') fxLv = Number(old) + 1;
} catch {}
const fxLevel = () => Math.max(0, fxLv - 1); // 연출 코드가 쓰는 값: 0=낮음 이하, 1=보통, 2=높음
const fxOff = () => fxLv === 0;
// 탄·대기 탄이 몰리면(예: 3연발+산탄+암탉 3성) 연출 개수를 자동으로 더 줄인다. 판정은 그대로.
let fxLoad = 1;
function updateFxLoad() {
  const L = G.shells.length + G.pending.length * 0.5 + G.rings.length * 0.3;
  const target = L < 30 ? 1 : Math.max(0.2, 30 / L);
  fxLoad += (target - fxLoad) * (target < fxLoad ? 0.5 : 0.1);
}
const fxN = n => fxLv === 0 ? 0 : Math.max(1, Math.ceil(n * FX_PART[fxLv] * fxLoad)); // 파티클·장식 개수 보정 (꺼짐이면 0)
function cycleFx() { fxLv = fxLv === 0 ? 3 : fxLv - 1; choseFullMenuFX = fxLv === 3; syncMenuFX(); try { localStorage.setItem(FX_KEY, String(fxLv)); } catch {} }

const FX_CHIP = { x: 1368, y: 226, w: 212, h: 32 };
const fxChipAt = (x, y) => x >= FX_CHIP.x && x <= FX_CHIP.x + FX_CHIP.w && y >= FX_CHIP.y && y <= FX_CHIP.y + FX_CHIP.h;
function drawFxChip() {
  const c = FX_CHIP;
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,34,0.8)'; rr(c.x, c.y, c.w, c.h, 16); ctx.fill();
  ctx.strokeStyle = ['#9e9e9e', '#ffb74d', '#4fc3f7', '#69f0ae'][fxLv]; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'center'; ctx.font = `bold 15px ${FONT}`; ctx.fillStyle = '#fff';
  ctx.fillText(`✨ 이펙트 ${FX_NAMES[fxLv]}`, c.x + c.w / 2, c.y + 22);
  ctx.restore();
}

// 게임 중에도 바로 바꿀 수 있는 작은 버튼 (화면 아래 가운데)
const FX_MINI = { x: W / 2 - 66, y: 866, w: 132, h: 28 };
const fxMiniAt = (x, y) => G.state !== 'title' && x >= FX_MINI.x && x <= FX_MINI.x + FX_MINI.w && y >= FX_MINI.y && y <= FX_MINI.y + FX_MINI.h;
function drawFxMini() {
  if (G.state === 'title' || G.state === 'cards' || G.state === 'vote') return;
  const c = FX_MINI;
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,34,0.7)'; rr(c.x, c.y, c.w, c.h, 14); ctx.fill();
  ctx.strokeStyle = ['#9e9e9e', '#ffb74d', '#4fc3f7', '#69f0ae'][fxLv]; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.textAlign = 'center'; ctx.font = `bold 14px ${FONT}`; ctx.fillStyle = '#fff';
  ctx.fillText(`✨ 이펙트 ${FX_NAMES[fxLv]}`, c.x + c.w / 2, c.y + 19);
  ctx.restore();
}
canvas.addEventListener('click', e => {
  if (G.state === 'cards' || G.state === 'vote') return;
  const c = getCanvasCoords(e.clientX, e.clientY);
  if (fxMiniAt(c.x, c.y)) { cycleFx(); Sfx.cardMove(); }
});
