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
  if (menuDecor()) drawSnow(80, 0.8, 40, 900);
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
  const time = menuDecor() ? G.time : 0;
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
    ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(time * 2.4 + i * 1.7));
    ctx.fillStyle = colors[i % colors.length];
    ctx.beginPath(); ctx.arc(cx + (hash01(i + h) * 2 - 1) * half, y, Math.max(2.5, h * 0.025), 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // 꼭대기 별
  const sy = base - h * 0.99, r = h * 0.085 * (1 + 0.08 * Math.sin(time * 4));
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
  const time = menuDecor() ? G.time : 0;
  const colors = ['#ff5252', '#69f0ae', '#ffd54f', '#40c4ff', '#ff80ab'];
  const wire = x => 2 + Math.sin((x % 200) / 200 * Math.PI) * 20;
  ctx.save();
  ctx.strokeStyle = '#1f3b2c'; ctx.lineWidth = 3; ctx.beginPath();
  for (let x = 0; x <= W; x += 10) ctx.lineTo(x, wire(x));
  ctx.stroke();
  for (let x = 20, i = 0; x < W; x += 40, i++) {
    const y = wire(x) + 8, color = colors[i % colors.length], glow = 0.45 + 0.55 * Math.abs(Math.sin(time * 2 + (i % 3) * 2.1));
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
  if (menuDecor()) drawSnow(130, 0.85, 34, 0);
  drawXmasTree(640, frontHill(640) + 8, 112);
  drawXmasTree(1190, frontHill(1190) + 12, 196);
  drawXmasTree(1300, frontHill(1300) + 10, 116);
  const g = frontHill(1190) + 20;
  drawGift(1108, g, 40, 32, '#c62828', '#ffd54f');
  drawGift(1148, g + 6, 30, 24, '#1565c0', '#fff');
  drawGift(1246, g + 4, 36, 28, '#2e7d32', '#ff5252');
}

const PASS_CHIP = { x: 22, y: 117, w: 330, h: 61 };
const winterDialog = el('winter');
const winterNotice = 'tankrounds.christmas2026.seen';
let winterSelection = 1;
let winterIntroPending = true;
try { winterIntroPending = !localStorage.getItem(winterNotice); } catch {}

function drawPassChip() {
  const { x, y, w, h } = PASS_CHIP;
  ctx.save();
  const g = ctx.createLinearGradient(x,y,x+w,y+h);
  const festive=xmasOn();
  g.addColorStop(0,festive?'#a82242':'#282254'); g.addColorStop(1,festive?'#331835':'#0b102b');
  ctx.fillStyle=g; rr(x,y,w,h,15); ctx.fill();
  ctx.strokeStyle='#ffce72'; ctx.lineWidth=2; ctx.stroke();
  drawGift(x+34,y+47,31,29,festive?'#169573':'#6343ce',festive?'#ffdd6f':'#95f7ff');
  ctx.textAlign='left';ctx.fillStyle='#fff';ctx.font=`900 21px ${FONT}`;
  ctx.fillText('크리스마스 패스',x+65,y+29);
  ctx.fillStyle=festive?'#ffdb7b':'#a4eeff';ctx.font=`900 18px ${FONT}`;
  ctx.fillText(`Lv.${passLevel()}  ▶`,x+242,y+29);
  ctx.fillStyle='#190c22';rr(x+65,y+39,244,8,4);ctx.fill();
  const frac = passLevel() === 30 ? 1 : (Profile.winterXP % PASS_STEP) / PASS_STEP;
  if (frac) { ctx.fillStyle='#6ff5be';rr(x+65,y+39,244*frac,8,4);ctx.fill(); }
  ctx.restore();
  if (winterIntroPending && !Net.active && !hubOpen() && !profileOpen() && !tankOpen()) {
    winterIntroPending = false;
    openPass(true);
  }
}

// 하늘과 지형은 고정하고 움직이는 썰매와 전구만 매번 덧그린다.
let winterBackdrop;
function getWinterBackdrop() {
  if (winterBackdrop) return winterBackdrop;
  const [layer,pen] = makeLayer(1000,340);
  const main=ctx;
  ctx=pen;
  try {
    const sky = ctx.createLinearGradient(0,0,0,340);
    sky.addColorStop(0,'#071941'); sky.addColorStop(0.68,'#1f548f'); sky.addColorStop(1,'#9be2da');
    ctx.fillStyle=sky;ctx.fillRect(0,0,1000,340);
    const glow = ctx.createRadialGradient(745,145,65,745,145,270);
    glow.addColorStop(0,'#a8fff984');glow.addColorStop(1,'#238be500');
    ctx.fillStyle=glow;ctx.fillRect(460,0,540,340);
    dot(745,143,100,'#fff3c4');
    for (let i=0;i<100;i++) dot(hash01(i*31)*1000, hash01(i+44)*250, 0.5+i%3*0.55, '#dbf6ff');
    for (let i=0;i<45;i++) {
      const x=i*24, y=290+21*Math.sin(i*0.24), h=35+hash01(i)*75;
      poly([x-35,340,x,y-h,x+35,340],'#103460');
    }
    for (let i=0;i<3;i++) {
      ctx.fillStyle=['#81bde6','#c0e8fd','#f3fcff'][i];
      ctx.beginPath();ctx.moveTo(0,340);
      for (let x=0;x<=1000;x+=10) ctx.lineTo(x,279+i*22+Math.sin(x/113+i*2)*17);
      ctx.lineTo(1000,340);ctx.fill();
    }
    winterBackdrop=layer;
    return layer;
  } finally { ctx=main; }
}
function winterScene(t) {
  const main = ctx;
  ctx = el('winter-art').getContext('2d');
  ctx.save();
  try {
    ctx.drawImage(getWinterBackdrop(),0,0);
    drawXmasTree(933,323,154);drawXmasTree(855,321,92);
    drawGift(891,325,46,43,'#d12142','#ffce57');
    drawGift(955,331,55,38,'#147e6e','#ffefae');
    drawGift(597,300+Math.sin(t*3)*10,39,33,'#cf1d42','#ffda63');
    ctx.save();ctx.translate(660+Math.sin(t*1.3)*22,195+Math.sin(t*2.5)*10);ctx.rotate(-0.19);
    const scale = matchMedia('(max-height:490px) and (min-width:651px)').matches ? 0.76 : 1.16;
    ctx.scale(scale,scale);drawSleigh(t);ctx.restore();
    if (!xmasOn()) return;
    drawStringLights();
    for(let i=0,n=menuDecor()?fxN(85):0;i<n;i++){
      const y=(hash01(i+8)*370+t*(15+i%22))%370-10;
      dot(hash01(i*9)*1000+Math.sin(i+t)*8,y,1+i%3,'#ffffffad');
    }
  } finally { ctx.restore();ctx=main; }
}

function passDetails(r) {
  if (r.card) return '전설 · 산타 클로스 — 루돌프 썰매가 착탄점에 선물 폭탄 16~28개를 던져요.';
  if (r.title) return '전용 칭호 「'+r.name+'」 · 내 프로필에서 장착';
  if (r.type) return '전용 '+COS_NAMES[r.type]+' 「'+r.name+'」 · 내 탱크에서 장착';
  return r.name + (r.xp ? ' · 계정 레벨 경험치' : ' · 강화와 꾸미기에 사용하는 달러');
}

function passPageSize() { return matchMedia('(max-width:650px)').matches ? 3 : 5; }
function renderPass() {
  const level = passLevel(), size = passPageSize();
  const start = Math.floor((winterSelection-1)/size)*size;
  el('winter-jump').textContent = start + size === 30 ? '내 진도' : '🎅 최종 보상';
  el('winter-level').textContent = `Lv.${level} / 30`;
  el('winter-bar').value = level === 30 ? PASS_STEP : Profile.winterXP % PASS_STEP;
  el('winter-num').textContent = level === 30 ? '모두 획득!' : el('winter-bar').value+' / 150';
  el('winter-prev').disabled = start === 0;
  el('winter-next').disabled = start+size >= 30;
  const list=el('winter-list'), page=start+'-'+size;
  list.classList.toggle('enter',!winterDialog.open || list.dataset.page!==page);
  list.dataset.page=page;
  list.replaceChildren(...WINTER_REWARDS.slice(start,start+size).map(r=>{
    const owned = r.level <= level;
    const b = make('button', [owned?'earned':'',r.type||r.card||r.title?'special':'',r.level===winterSelection?'current':''].join(' '),null,
      make('b','','Lv.'+r.level),make('i','',r.icon),make('span','',r.name),make('small','',owned?'✓ 획득':r.card?'전설 카드':r.title?'칭호':r.type?COS_NAMES[r.type]:'잠김'));
    b.onclick = () => { winterSelection=r.level;renderPass();Sfx.cardMove(); };
    return b;
  }));
  el('winter-detail').textContent = passDetails(WINTER_REWARDS[winterSelection-1]);
  el('winter-tasks').textContent = '대전 완주 +75 (로컬 +50) · 승리 +25 · 원정 전투 승리 +25 (보스 +100)\n일일 미션 +150 · 주간 +450 · 오늘의 도전 첫 완주 +200'+(Profile.winterDay===kstDay()?' ✓':'');
}
function openPass(intro=false) {
  if (!intro) { Sfx.init(); Sfx.cardPick(); }
  releaseTouch();
  winterDialog.classList.toggle('tracking',!intro);
  el('winter-intro').hidden=!intro;el('winter-track').hidden=intro;
  el('winter-tag').textContent=intro?'신규 배틀패스 등장!':'무료 시즌 패스';
  el('winter-sub').textContent=intro?'30레벨 전부 무료 · 보상은 영구 소장':'레벨을 올리면 보상이 자동 지급돼요';
  winterSelection=Math.min(30,passLevel()+1);
  if(!intro) renderPass();
  if(!winterDialog.open) {
    winterDialog.showModal();
    winterScene(0);
    cancelAnimationFrame(winterRAF);
    if(menuDecor()) winterRAF=requestAnimationFrame(animateWinter);
  }
  winterDialog.scrollTop=0;
  if (!intro) el('winter-jump').focus({preventScroll:true});
}
let lastWinterFrame = 0, winterRAF = 0;
function animateWinter(now) {
  if(!winterDialog.open || !menuDecor()) return;
  if(now-lastWinterFrame >= (fxLv===3?40:65)) { winterScene(now/1000);lastWinterFrame=now; }
  winterRAF=requestAnimationFrame(animateWinter);
}
function markWinterSeen() { try { localStorage.setItem(winterNotice,'1'); } catch {} }
winterDialog.addEventListener('close',markWinterSeen);
el('winter-go').onclick=()=>{markWinterSeen();openPass();};
el('winter-close').onclick=()=>winterDialog.close();
el('winter-jump').onclick=()=>{
  const last = Math.floor((winterSelection-1)/passPageSize()) === 30/passPageSize()-1;
  winterSelection = last ? Math.min(30, passLevel()+1) : 30;
  renderPass();
};
el('winter-prev').onclick=()=>{winterSelection=Math.max(1,winterSelection-passPageSize());renderPass();};
el('winter-next').onclick=()=>{winterSelection=Math.min(30,winterSelection+passPageSize());renderPass();};
el('winter-missions').onclick=()=>{winterDialog.close();openHub('missions');};
el('ms-pass').onclick=()=>{closeHub();openPass();};
window.addEventListener('resize',()=>{if(winterDialog.open && !el('winter-track').hidden)renderPass();});
