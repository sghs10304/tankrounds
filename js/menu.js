'use strict';

// 화면 연출만 관리한다. 매치 상태와 시뮬레이션 시간은 변경하지 않는다.
const reduceMenuMotion = matchMedia('(prefers-reduced-motion: reduce)');
const menuMotion = () => !fxOff() && !reduceMenuMotion.matches;
// 메뉴의 포격과 카드 교체는 낮음에서도 유지한다.
// 사용자가 직접 높음을 선택하면 기기의 기본 동작 줄이기보다 우선한다.
let choseFullMenuFX = false;
try { choseFullMenuFX = localStorage.getItem(FX_KEY) === '3'; } catch {}
const menuScenes = () => menuMotion() || (fxLv === 3 && choseFullMenuFX);
const menuDecor = () => menuScenes() && fxLv >= 2;
const menuFull = () => menuScenes() && fxLv === 3;
function syncMenuFX() {
  document.body.dataset.menuFx = menuMotion() ? String(fxLv) : '0';
}
syncMenuFX();
reduceMenuMotion.addEventListener('change', syncMenuFX);

const menuView = { page:null, index:0, detail:null, at:0, detailAt:0, hover:null, down:false, offsets:[], focus:[], last:0, blend:1 };
function menuEase(t, delay=0, duration=.22) {
  return menuMotion() ? 1 - (1-clamp((t-delay)/duration,0,1)) ** 3 : 1;
}
function trackMenuPage() {
  const m = menuView;
  m.blend = 1-Math.exp(-24*Math.max(0,G.time-m.last));
  m.last = G.time;
  if (m.page !== G.menuPage || m.index !== G.codexPage) {
    m.page = G.menuPage; m.index = G.codexPage; m.at = G.time;
    m.hover = null; m.focus.length = 0;
  }
  if (m.detail !== G.codexSel) { m.detail = G.codexSel; m.detailAt = G.time; }
}
function menuFocus(i, selected) {
  const next = Number(selected), m = menuView;
  const start = m.focus[i] ?? next;
  return m.focus[i] = menuMotion() ? start+(next-start)*m.blend : next;
}
function menuChipAt(x,y) {
  if (G.menuPage) return null;
  if (Clan.open && inBox(Clan.chip,x,y)) return Clan.chip;
  if (inBox(PASS_CHIP,x,y)) return PASS_CHIP;
  if (fxChipAt(x,y)) return FX_CHIP;
  if (xmasChipAt(x,y)) return XMAS_CHIP;
  return HUB_BTNS.find(b=>inBox(b,x,y)) || null;
}
function drawChipFocus() {
  const b = menuView.hover;
  if (!b) return;
  ctx.save();
  rr(b.x,b.y,b.w,b.h,Math.min(20,b.h/2));
  ctx.fillStyle = menuView.down ? '#0005' : '#ffffff18'; ctx.fill();
  ctx.strokeStyle = xmasOn() ? '#ffdf86' : '#91faff'; ctx.lineWidth = 3; ctx.stroke();
  ctx.restore();
}
canvas.addEventListener('pointerdown', e=>{
  if (G.state !== 'title') return;
  const {x,y}=getCanvasCoords(e.clientX,e.clientY);
  menuView.hover=menuChipAt(x,y); menuView.down=true;
});
canvas.addEventListener('pointerleave', ()=>{ menuView.hover=null; menuView.down=false; });
for (const event of ['pointerup','pointercancel','blur']) window.addEventListener(event,()=>{ menuView.down=false; });

let lastMenuPaint = -Infinity;
function shouldPaintMenu(now) {
  const covered = G.state === 'title' && (winterDialog.open || el('clan')?.open ||
    tankOpen() || profileOpen() || hubOpen() || godOpen() || el('p2p-modal').style.display === 'flex');
  if (!covered) { lastMenuPaint = -Infinity; return true; }
  // 대기실 알림 등은 계속 갱신하고 가려진 캔버스만 최대 10fps로 제한한다.
  if (now-lastMenuPaint < 100) return false;
  lastMenuPaint = now;
  return true;
}

// 실제로 상태 문구가 바뀔 때만 한 번 강조한다.
document.addEventListener("DOMContentLoaded", () => {
  for (const id of ['p2p-status','my-room-code','tk-status','clan-status']) {
    const node=el(id);
    let previous=node.textContent;
    new MutationObserver(()=>{
      const next=node.textContent;
      if (next && next!==previous && menuMotion())
        node.animate([{opacity:.55,translate:'0 4px'},{opacity:1,translate:'0 0'}],{duration:200});
      previous=next;
    }).observe(node,{childList:true,subtree:true,characterData:true});
  }
});

// 메뉴 전용 비행 연출. 로고와 버튼 뒤를 지나가며 전투 난수는 사용하지 않는다.
function drawMenuFlyby(winter, x) {
  const t = G.time;
  if (x > W + 350) return;
  const y = 275 + 7*Math.sin(t*3);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(.07*Math.cos(t*3));
  if (winter) {
    for (let i=0;i<22;i++) {
      const f=(t*1.1+i/22)%1;
      ctx.globalAlpha=1-f;
      ctx.fillStyle=i%2?'#fff3a4':'#fffbf0';
      starShape(-96-f*240,12+Math.sin(i*17+t*4)*(5+f*25),2+3*(1-f),t+i);
    }
    ctx.globalAlpha=1;
    ctx.scale(.61,.61);
    drawSleigh(t);
  } else {
    for (const side of [-1,1]) drawJetShape(-112,side*25,1,.45);
    drawJetShape(0,0,1,.87);
  }
  ctx.restore();
}

// 메뉴 카드의 순서만 섞는다. 같은 묶음에 중복되지 않도록 세 장씩 고른다.
let showcaseDeck = [], showcaseStep = -1;
function showcaseCards(step) {
  if (step !== showcaseStep) {
    const pool = codexList();
    const next = [];
    for (let i=0;i<3;i++) {
      const index = Math.floor(hash01(step*3+i+421)*pool.length);
      next.push(pool[index]);
      pool[index]=pool.pop();
    }
    showcaseDeck = [next,showcaseDeck[0] || next];
    showcaseStep = step;
  }
  return showcaseDeck;
}
