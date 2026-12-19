'use strict';

/* ============================================================
   v7 확장: 각성 · 리롤 · 강철 지반 · 드럼통 · 정찰 위성 · 퀵 채팅 · 메인 메뉴
   ============================================================ */

/* ---------------------------- 1. 카드 3중첩 각성 ---------------------------- */
const MAX_STACK = 3;
const AWAKEN_NAMES = {
  santa: '성야의 선물 폭격',
  cluster: '은하 확산탄', airstrike: '융단 폭격 사령부', homing: '추적의 신탄', poison: '역병의 근원', bouncer: '무한 탄성구',
  burst: '폭풍 연사포', blackhole: '사건의 지평선', giant: '타이탄 코어', glass: '다이아몬드 대포', leech: '혈월의 송곳니',
  phoenix: '영원의 불사조', volcano: '태양의 화염구', nuke: '종말의 태양', meteor: '혜성 군단', lightning: '천벌의 뇌신',
  buckshot: '철의 폭풍', chainbomb: '무한 연쇄핵', jackpot: '황금 잭팟', mirror: '만화경 분신', sawblade: '지옥의 회전톱',
  armor: '불괴의 성벽', heavy: '유성 철갑탄', knockback: '천둥 주먹', banana: '바나나 대폭발', bee: '여왕벌의 분노',
  firework: '불꽃 대축제', chicken: '봉황의 알', snowball: '설원의 대붕괴', hallabong: '제주 대폭발', linebomb: '지평선 불꽃길', popcorn: '팝콘 대폭주',
  echo: '무한 메아리', carpet: '폭탄 장마', tesla: '테슬라 폭풍', pineapple: '파인애플 폭우', supernova: '은하 대폭발',
  excalibur: '약속된 새벽의 검', titan: '태초의 거신', train: '은하 급행', reaper: '죽음의 군주', hammer: '묠니르',
  whale: '리바이어던', satellite: '신의 심판 위성', dragon: '고룡 강림', angel: '대천사의 날개', starfall: '은하 종말',
  jets: '하늘의 지배자', thor: '신들의 황혼', eruption: '세계의 종언', missiles: '천 발의 서커스',
  pinball: '무한 핀볼', sticker: '딱지 대장', crescendo: '포르티시모', laserwire: '절단의 거미줄', prism: '무지개 폭우',
  timestop: '정지 세계의 지배자', spiral: '대나선환류', finale: '앙코르 피날레', tiger: '백호신', shark: '심해의 폭군',
  circle8: '9서클의 문턱', kibeam: '초필살 기공포',
  thief: '괴도의 만찬', bounty: '황금 해적단', gamble: '올인 폭탄', smoke: '대안개 작전',
  kraken: '심연의 군주', trident: '해신의 심판', eclipse: '개기일식의 심판', trex: '폭군 티라노'
};
// 3중첩에서 능력을 한 번 더 적용하면 지나치게 강해지는 카드는 공격력 보너스만 받음
const NO_EXTRA_APPLY = ['homing', 'glass', 'buckshot', 'burst', 'nuke', 'giant', 'angel'];

// 일반·희귀 카드 3성: 전설 부럽지 않은 보상
// again: 카드 효과를 추가로 적용하는 횟수 (3장 + again = 실제 성능 레벨)
const STAR3 = {
  // 일반
  bouncer: { text: '총 10번 튕기며 튕길수록 강해짐', again: 2 },
  giant: { text: '체력 ×1.8 · 폭발 범위 ×1.35', again: 0, bonus(s) { s.maxHp *= 1.8; s.blastRadius *= 1.35; } },
  heavy: { text: '피해 약 3배의 초대형 철갑탄 · 착탄 시 철갑상어 소환', again: 1, bonus(s) { s.blastRadius *= 1.2; s.synSturgeon = true; addHook(s, 'onExplode', hookSturgeon); } },
  bee: { text: '꿀벌 8마리 대군 · 독침 강화', again: 2 },
  firework: { text: '폭죽 14발 대폭죽쇼', again: 2 },
  banana: { text: '바나나 7개 연쇄 폭발', again: 2 },
  chicken: { text: '폭탄 달걀 8개 융단폭격', again: 2 },
  snowball: { text: '굴러갈수록 거대해지는 눈덩이 · 폭발 최대 약 2.4배', again: 2 },
  linebomb: { text: '양옆으로 8연발씩 타다다다닥', again: 2 },
  popcorn: { text: '팝콘 17알 대폭주', again: 2 },
  // 희귀
  armor: { text: '철옹성: 체력 ×1.35 추가', again: 1, bonus(s) { s.maxHp *= 1.35; } },
  sawblade: { text: '전장을 가로지르는 지옥 톱날 · 피해 ×1.3', again: 2, bonus(s) { s.damage *= 1.3; } }
};
const RARE_STAR3 = { text: '카드 효과 한 단계 추가 · 피해 ×1.35 · 체력 ×1.15', again: 1, bonus(s) { s.damage *= 1.2; s.maxHp *= 1.1; } };
function star3Of(id) {
  if (STAR3[id]) return STAR3[id];
  return rarityOf(id) === 'rare' ? RARE_STAR3 : null;
}

function applyAwaken(s, cards) {
  const counts = {};
  for (const id of cards) counts[id] = (counts[id] || 0) + 1;
  s.awakened = Object.keys(counts).filter(id => counts[id] >= MAX_STACK);
  for (const id of s.awakened) {
    const star = star3Of(id);
    if (!star) {
      if (!NO_EXTRA_APPLY.includes(id)) CARD_DEFS[id].apply(s);
      s.damage *= 1.12;
      continue;
    }
    for (let i = 0; i < star.again; i++) CARD_DEFS[id].apply(s);
    const common = rarityOf(id) === 'common';
    s.damage *= common ? 1.3 : 1.12;
    s.maxHp *= common ? 1.2 : 1.05;
    if (star.bonus) star.bonus(s);
  }
  if (typeof applyEaster === 'function') applyEaster(s);
  s.awakenColor = s.awakened.length ? CARD_DEFS[s.awakened[s.awakened.length - 1]].color : null;
  s.maxHp = Math.round(s.maxHp);
}

const STAR3_FX_TIME = 2.2;
function drawStar3Fx() {
  const fx = G.star3Fx;
  if (!fx) return;
  const t = G.time - fx.at;
  if (t > STAR3_FX_TIME || t < 0 || G.state === 'title') { G.star3Fx = null; return; }
  const d = CARD_DEFS[fx.id], a = Math.min(1, t / 0.15, (STAR3_FX_TIME - t) / 0.3), cy = H / 2 - 40;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.fillStyle = 'rgba(6,4,22,0.84)'; ctx.fillRect(0, 0, W, H);
  ctx.translate(W / 2, cy);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter'; ctx.rotate(t * 0.5); ctx.fillStyle = 'rgba(255,196,0,0.14)';
  for (let i = 0; i < 16; i++) { ctx.rotate(TAU / 16); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(900, -70); ctx.lineTo(900, 70); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const pop = 1 + Math.max(0, 0.45 - t) * 2;
  ctx.font = `${Math.round(150 * pop)}px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(d.icon, 0, -20);
  // 별 3개가 차례로 쾅쾅쾅
  for (let i = 0; i < 3; i++) {
    const st = t - 0.25 - i * 0.2;
    if (st < 0) continue;
    const k = 1 + Math.max(0, 0.18 - st) * 9;
    ctx.font = `900 ${Math.round((i === 1 ? 104 : 82) * k)}px ${FONT}`;
    ctx.lineWidth = 8; ctx.strokeStyle = '#5d3200'; ctx.fillStyle = '#ffd600';
    const sx = (i - 1) * 120, sy = i === 1 ? -175 : -145;
    ctx.strokeText('★', sx, sy); ctx.fillText('★', sx, sy);
  }
  ctx.font = `900 62px ${FONT}`; ctx.lineWidth = 10; ctx.strokeStyle = '#14001f';
  ctx.strokeText(AWAKEN_NAMES[fx.id], 0, 140); ctx.fillStyle = '#fff59d'; ctx.fillText(AWAKEN_NAMES[fx.id], 0, 140);
  ctx.font = `900 30px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(`${fx.who} · 3성 달성!`, 0, 205);
  ctx.font = `bold 26px ${FONT}`; ctx.fillStyle = d.color; ctx.fillText(fx.text, 0, 250);
  ctx.restore();
}

function drawAwakenAura(s) {
  const col = s.owner.stats.awakenColor;
  if (!col || s.ghost) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = col;
  const pulse = 1 + Math.sin(G.time * 18) * 0.2;
  for (const [mul, a] of [[3.2, 0.18], [2, 0.34]]) {
    ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(s.x, s.y, (s.r + 3) * mul * pulse, 0, TAU); ctx.fill();
  }
  // 뒤로 끌리는 꼬리
  const v = Math.hypot(s.vx, s.vy) || 1;
  for (let i = 1; i <= 5; i++) {
    ctx.globalAlpha = 0.4 - i * 0.06;
    ctx.beginPath(); ctx.arc(s.x - s.vx / v * i * 9, s.y - s.vy / v * i * 9, s.r * (1.6 - i * 0.2), 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function awakenBlast(s) {
  const col = s.owner.stats.awakenColor;
  if (!col || s.child) return;
  burst(s.x, s.y, 30, { colors: [col, '#ffffff', col], speed: 520, life: 0.8, size: 4, grav: 0.35, kind: 'spark' });
  const n = parseInt(col.slice(1), 16);
  const rgb = `${n >> 16},${(n >> 8) & 255},${n & 255}`;
  G.rings.push({ x: s.x, y: s.y, max: s.radius * 2.1, t: 0, life: 0.55, color: rgb });
  G.rings.push({ x: s.x, y: s.y, max: s.radius * 1.4, t: 0, life: 0.4, color: '255,255,255' });
}

/* ---------------------------- 2. 개별 카드 리롤 (매치당 1회) ---------------------------- */
const REROLL_Y = 712, REROLL_W = IS_TOUCH ? 290 : 230, REROLL_H = IS_TOUCH ? 62 : 40;

function maxedCards(p) {
  const m = countCards(p);
  const limit = G.exp && p.id === 0 ? expStackLimit() : MAX_STACK;
  return Object.keys(m).filter(id => m[id] >= limit);
}

function canReroll() {
  return G.state === 'cards' && players[G.cardLoser].rerolls > 0 && humanCanPick();
}

function rerollCard(i, remote = null) {
  if (G.state !== 'cards') return;
  const p = players[G.cardLoser];
  if (p.rerolls <= 0) return;
  let id = remote;
  if (id === null) {
    if (!canReroll() || G.stateT < 0.5) return;
    RNG.setSeed((Date.now() ^ ((Math.random() * 0xFFFFFFFF) >>> 0)) >>> 0);
    id = rollCard([...G.choices, ...maxedCards(p)], G.comeback, false, countCards(p), p);
    if (Net.active) Net.send({ type: 'cardReroll', index: i, id }, 1);
  }
  p.rerolls--;
  G.choices[i] = id;
  if (G.deal && G.deal.index === i) G.deal = null;
  G.sel = i;
  G.rerollFx = { i, at: G.time };
  trackOffer([id]);
  Sfx.portal();
}

function rerollButtonAt(x, y) {
  if (!canReroll()) return -1;
  for (let i = 0; i < G.choices.length; i++) {
    const cx = cardCenterX(i);
    if (Math.abs(x - cx) <= REROLL_W / 2 && y >= REROLL_Y && y <= REROLL_Y + REROLL_H) return i;
  }
  return -1;
}

function drawRerollButtons() {
  if (G.state !== 'cards') return;
  const p = players[G.cardLoser], able = canReroll();
  ctx.textAlign = 'center';
  for (let i = 0; i < G.choices.length; i++) {
    const cx = cardCenterX(i);
    ctx.fillStyle = able ? '#2a2f66' : 'rgba(40,40,60,0.7)';
    rr(cx - REROLL_W / 2, REROLL_Y, REROLL_W, REROLL_H, 20); ctx.fill();
    ctx.strokeStyle = able ? '#69f0ae' : '#555a77'; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = `900 ${IS_TOUCH ? 25 : 16}px ${FONT}`; ctx.fillStyle = able ? '#d7ffe9' : '#7b7f9e';
    ctx.fillText(p.rerolls > 1 ? `🔄 이 카드만 교체 (${p.rerolls}회)` : p.rerolls > 0 ? '🔄 이 카드만 교체' : '🔄 리롤 사용 완료', cx, REROLL_Y + REROLL_H / 2 + (IS_TOUCH ? 9 : 6));
  }
}

/* ---------------------------- 3. 강철 지반 ---------------------------- */
function placeSteel(spawnXs) {
  const blocks = [];
  const anchors = WW > 2200 ? [WW * 0.5, WW * 0.34, WW * 0.66, WW * 0.2, WW * 0.8] : [WW * 0.5, WW * 0.32, WW * 0.68];
  for (const a of anchors) {
    let cx = Math.round(a + rand(-50, 50));
    // 탱크 시작 위치와 겹치지 않게 비켜 놓음
    if (spawnXs.some(x => Math.abs(x - cx) < 110)) cx += 140;
    if (spawnXs.some(x => Math.abs(x - cx) < 100)) continue;
    const w = Math.round(rand(70, 110));
    const x = clamp(cx - (w >> 1), 20, WW - 20 - w);
    const y = Math.round(Terrain.top[x + (w >> 1)]);
    // 걸어 올라갈 수 있도록 주변 지형을 완만하게 맞춤
    const taper = 60;
    for (let tx = x - taper; tx < x + w + taper; tx++) {
      if (tx < 0 || tx >= WW) continue;
      const d = tx < x ? x - tx : tx >= x + w ? tx - (x + w - 1) : 0;
      const k = 1 - d / taper, e = k * k * (3 - 2 * k);
      Terrain.top[tx] = lerp(Terrain.top[tx], y, e);
    }
    blocks.push({ x, y, w, h: Math.min(46, H - BEDROCK - y) });
  }
  return blocks;
}

let steelSprite = null;
function drawSteelBlock(c, b) {
  if (!steelSprite) {
    const [cv, x] = makeLayer(120, 48);
    const g = x.createLinearGradient(0, 0, 0, 48);
    g.addColorStop(0, '#eceff1'); g.addColorStop(0.18, '#90a4ae'); g.addColorStop(0.6, '#546e7a'); g.addColorStop(1, '#263238');
    x.fillStyle = g; x.fillRect(0, 0, 120, 48);
    // 위험 줄무늬
    x.save(); x.beginPath(); x.rect(0, 5, 120, 9); x.clip();
    x.fillStyle = '#ffca28'; x.fillRect(0, 5, 120, 9);
    x.fillStyle = '#212121';
    for (let i = -20; i < 140; i += 18) { x.beginPath(); x.moveTo(i, 14); x.lineTo(i + 9, 14); x.lineTo(i + 18, 5); x.lineTo(i + 9, 5); x.fill(); }
    x.restore();
    for (let i = 10; i < 120; i += 25) for (const y of [23, 39]) {
      x.fillStyle = '#263238'; x.beginPath(); x.arc(i, y + 1, 3.2, 0, TAU); x.fill();
      x.fillStyle = '#cfd8dc'; x.beginPath(); x.arc(i, y, 2.4, 0, TAU); x.fill();
    }
    steelSprite = cv;
  }
  c.drawImage(steelSprite, 0, 0, b.w, b.h, b.x, b.y, b.w, b.h);
  c.strokeStyle = '#102027'; c.lineWidth = 2; c.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
}

/* ---------------------------- 4. 화약 드럼통 ---------------------------- */
const BARREL_INTERVAL = 8, BARREL_DAMAGE = 18, BARREL_RADIUS = 52, BARREL_MAX = 9;

function dropBarrels() {
  if ((G.turnCount - 1) % BARREL_INTERVAL !== 0) return;
  const batch = Math.round(3 * mapScale());
  let made = 0;
  for (let tries = 0; tries < 60 && made < batch && G.barrels.length < Math.round(BARREL_MAX * mapScale()); tries++) {
    const x = Math.round(rand(90, WW - 90));
    if (players.some(p => p.alive && Math.abs(p.x - x) < 100)) continue;
    if (G.barrels.some(b => Math.abs(b.x - x) < 70)) continue;
    G.barrels.push({ x, y: 170 - made * 30, vy: 0, landed: false, fuse: 0 });
    made++;
  }
  if (made) G.floaters.push({ x: camCenterX(), y: 215, text: `🛢️ 화약 드럼통 ${made}개 투하!`, color: '#ffab40', t: 0, life: 2.0 });
}

function igniteBarrels(x, y, radius, delay = 0.14) {
  for (const b of G.barrels) {
    if (b.fuse > 0) continue;
    if (Math.hypot(b.x - x, b.y - 14 - y) <= radius + 16) b.fuse = delay;
  }
}

function barrelHit(px, py, r) {
  for (const b of G.barrels) {
    if (b.fuse === 0 && Math.abs(px - b.x) <= 12 + r && py >= b.y - 30 - r && py <= b.y + r) return b;
  }
  return null;
}

function updateBarrels(dt) {
  for (let i = G.barrels.length - 1; i >= 0; i--) {
    const b = G.barrels[i];
    if (!b) continue;
    const ground = Terrain.h(b.x);
    if (b.y < ground - 0.5) {
      // 낙하산으로 천천히 내려옴 (착지한 뒤 땅이 꺼지면 빠르게 추락)
      b.vy = b.landed ? b.vy + G.gravity * dt : 190;
      b.y = Math.min(ground, b.y + b.vy * dt);
    } else {
      b.y = ground; b.vy = 0; b.landed = true;
    }
    if (b.fuse > 0) {
      b.fuse -= dt;
      if (b.fuse <= 0) {
        G.barrels.splice(i, 1);
        burst(b.x, b.y - 14, 18, { colors: FIRE_COLORS, speed: 380, life: 0.7, size: 4, grav: 0.5, kind: 'spark' });
        explode({ x: b.x, y: b.y - 10, radius: BARREL_RADIUS, damage: BARREL_DAMAGE, by: b.by }, null);
      }
    }
  }
}

let barrelSprite = null;
function drawBarrels() {
  if (!barrelSprite) {
    const [cv, x] = makeLayer(26, 32);
    const g = x.createLinearGradient(0, 0, 26, 0);
    g.addColorStop(0, '#7f0000'); g.addColorStop(0.45, '#ff5252'); g.addColorStop(1, '#7f0000');
    x.fillStyle = g; x.beginPath(); x.roundRect(1, 1, 24, 30, 5); x.fill();
    x.fillStyle = '#37474f'; x.fillRect(1, 7, 24, 3); x.fillRect(1, 22, 24, 3);
    x.fillStyle = '#ffd600'; x.beginPath(); x.moveTo(13, 10); x.lineTo(20, 21); x.lineTo(6, 21); x.closePath(); x.fill();
    x.fillStyle = '#111'; x.fillRect(12, 13, 2, 5); x.fillRect(12, 19, 2, 1.5);
    barrelSprite = cv;
  }
  for (const b of G.barrels) {
    if (!b.landed) {
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(b.x - 16, b.y - 52); ctx.lineTo(b.x - 9, b.y - 29); ctx.moveTo(b.x + 16, b.y - 52); ctx.lineTo(b.x + 9, b.y - 29); ctx.stroke();
      ctx.fillStyle = '#ffab40'; ctx.beginPath(); ctx.arc(b.x, b.y - 52, 18, Math.PI, 0); ctx.fill();
    }
    ctx.drawImage(barrelSprite, b.x - 13, b.y - 31);
    if (b.fuse > 0) {
      ctx.fillStyle = 'rgba(255,255,200,0.75)'; ctx.beginPath(); ctx.arc(b.x, b.y - 16, 19, 0, TAU); ctx.fill();
    }
  }
}

/* ---------------------------- 5. 정찰 위성 & 궤도 레이저 ---------------------------- */
const SAT_RADIUS = 8;
const satWindow = () => Math.floor((G.turnCount + 1) / 8); // 7~8턴, 15~16턴, 23~24턴 ...

function satelliteActive() {
  const m = G.turnCount % 8;
  return G.turnCount >= 7 && (m === 7 || m === 0) && G.satDown !== satWindow();
}

// 빠른 왕복 + 갑작스러운 급정지·역주행 + 불규칙한 상하 회피 (격추 난이도 최상)
function satellitePos(t = G.satT) {
  const span = WW - 160;
  const run = t * 660 * mapSpeed() + Math.sin(t * 4.3) * 185 + Math.sin(t * 1.7) * 90;
  const m = ((run % (span * 2)) + span * 2) % (span * 2);
  return { x: 80 + (m < span ? m : span * 2 - m), y: 226 + Math.sin(t * 3.9) * 58 + Math.sin(t * 8.3) * 20 };
}

function checkSatelliteHit(px, py, shell) {
  // 한 번의 발사에서 첫 번째 포탄만 격추 가능 (연발·조각탄이 우연히 맞히지 않게)
  if (!shell.lead || shell.ghost || shell.child || !satelliteActive()) return false;
  const p = satellitePos();
  if (Math.hypot(px - p.x, py - p.y) > SAT_RADIUS + Math.min(shell.r, 5)) return false;
  G.satDown = satWindow();
  const owner = shell.owner;
  if (isMe(owner) && !(Net.active && !Net.isHost && G.state === 'resolving')) addStat('sats');
  trackEvent(owner, 'sats');
  owner.laser = 1;
  burst(p.x, p.y, 40, { colors: ['#fff', '#80d8ff', '#ffd54f'], speed: 430, life: 1.1, size: 4, grav: 0.8, kind: 'spark' });
  G.flashes.push({ x: p.x, y: p.y, r: 90, t: 0, life: 0.35 });
  Sfx.explosion(60); Sfx.synergy();
  showBanner('🛰️ 위성 격추!', `${owner.name}: 다음 발사 착탄 지점에 [궤도 강타]`, '#ffab40', 2.4);
  return true;
}

function fireOrbitalLaser(x) {
  spawnOrbitalStrike(clamp(x, 20, WW - 20), G.orbital);
  G.orbital = null;
}

function drawSatellite() {
  if (!satelliteActive()) return;
  const p = satellitePos();
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.strokeStyle = 'rgba(128,216,255,0.55)'; ctx.lineWidth = 1.5;
  const ping = (G.time * 1.4) % 1;
  ctx.globalAlpha = 1 - ping; ctx.beginPath(); ctx.arc(0, 0, 18 + ping * 30, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#1565c0'; ctx.fillRect(-34, -6, 20, 12); ctx.fillRect(14, -6, 20, 12);
  ctx.strokeStyle = '#90caf9'; ctx.lineWidth = 1;
  for (const sx of [-34, -27, -21, 14, 21, 27]) ctx.strokeRect(sx, -6, 7, 12);
  ctx.fillStyle = '#cfd8dc'; rr(-12, -10, 24, 20, 5); ctx.fill();
  ctx.fillStyle = Math.sin(G.time * 12) > 0 ? '#ff1744' : '#5d1020';
  ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, TAU); ctx.fill();
  ctx.font = `bold 12px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#b3e5fc';
  ctx.fillText('정찰 위성 · 격추하면 궤도 강타!', 0, -20);
  ctx.restore();
}

/* ---------------------------- 6. 퀵 채팅 ---------------------------- */
const EMOTES = ['😱', '🥵', '🎯', '💀'];
const EMOTE_X = W - 62, EMOTE_Y = 190, EMOTE_STEP = 56, EMOTE_SIZE = 46;
const emoteReady = () => ['aiming', 'resolving', 'roundEnd'].includes(G.state);

function showEmote(id, idx) {
  const p = players[id];
  if (!p || !Number.isInteger(idx) || !EMOTES[idx]) return; // 상대가 보낸 값이라 숫자만 허용
  p.chat = { text: EMOTES[idx], until: G.time + 2.5, at: G.time };
  Sfx.pop();
}

function sendEmote(idx) {
  if (!emoteReady()) return;
  const id = Net.active ? Net.myId : aiOn() ? 0 : G.turn; // 로컬은 현재 차례 플레이어
  const p = players[id];
  if (!p || (p.chat && G.time - p.chat.at < 0.6)) return;
  showEmote(id, idx);
  if (Net.active) Net.send({ type: 'chat', id, e: idx }, 0);
}

function emoteButtonAt(x, y) {
  if (IS_TOUCH || !emoteReady()) return -1;
  for (let i = 0; i < EMOTES.length; i++) {
    const by = EMOTE_Y + i * EMOTE_STEP;
    if (x >= EMOTE_X && x <= EMOTE_X + EMOTE_SIZE && y >= by && y <= by + EMOTE_SIZE) return i;
  }
  return -1;
}

function drawEmotes() {
  if (IS_TOUCH || !emoteReady()) return;
  ctx.textAlign = 'center';
  EMOTES.forEach((e, i) => {
    const y = EMOTE_Y + i * EMOTE_STEP;
    ctx.fillStyle = 'rgba(10,12,34,0.72)'; rr(EMOTE_X, y, EMOTE_SIZE, EMOTE_SIZE, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.font = `26px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(e, EMOTE_X + 23, y + 33);
    ctx.font = `bold 11px ${FONT}`; ctx.fillStyle = '#ffd54f'; ctx.fillText(String(i + 1), EMOTE_X + 7, y + 13);
  });
}

function drawChatBubbles() {
  for (const p of players) {
    const c = p.chat;
    if (!c || G.time >= c.until) continue;
    const age = G.time - c.at, pop = Math.min(1, age / 0.18);
    const y = Math.max(165, p.y - 100 * p.stats.tankScale);
    ctx.save();
    ctx.translate(p.x, y); ctx.scale(pop * textBoost(), pop * textBoost());
    ctx.globalAlpha = Math.min(1, (c.until - G.time) / 0.3);
    ctx.fillStyle = '#fff'; rr(-32, -30, 64, 52, 18); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-8, 20); ctx.lineTo(0, 34); ctx.lineTo(10, 20); ctx.fill();
    ctx.strokeStyle = p.color; ctx.lineWidth = 3.5; rr(-32, -30, 64, 52, 18); ctx.stroke();
    ctx.font = `34px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#000'; ctx.fillText(c.text, 0, 9);
    ctx.restore();
  }
}

/* ---------------------------- 7. 게임형 메인 메뉴 ---------------------------- */
const TITLE_BTNS = [
  { mode: 'ai', icon: '🤖', title: 'AI 1 : 1 대전', color: '#ff5fa2', lines: ['혼자서도 즐기는 컴퓨터와의 결투', '난이도 3단계 (쉬움 · 보통 · 어려움)', 'AI도 카드를 고르며 강해집니다'] },
  { mode: 'exp', icon: '🗡️', title: '원정 (싱글)', color: '#ff7043', lines: ['AI 10단계를 연속으로 돌파하는 로그라이크', '카드 보상 · 상점 · 휴식 · 보스 · 목숨 2개', '끝나면 달러 보상'] },
  { mode: 'battle', icon: '⚔️', title: '대전', color: '#4fc3f7', lines: ['로컬 대전과 온라인 멀티를 한곳에서', '한 기기에서 친구와 함께 또는 인터넷으로', '대전 방식을 선택해 시작하세요'] },
  { mode: 'profile', icon: '👤', title: '내 프로필', color: '#80deea', lines: ['레벨 · 전적 · 칭호', '전술 코어 장착', '닉네임 설정 · 업적 · 백업'] },
  { mode: 'tank', icon: '🚜', title: '내 탱크', color: '#b388ff', lines: ['색상 · 머리 장식 · 포탄 궤적', '미리보기로 바로 확인'] },
  { mode: 'codex', icon: '📖', title: '카드 도감', color: '#e040fb', lines: ['직접 뽑은 카드가 도감에 등록', '선호 카드 2장 지정 가능'] },
  { mode: 'help', icon: '❔', title: '게임 방법', color: '#ffd54f', lines: ['규칙과 새 기능 안내'] }
].map((b, i) => Object.assign(b, { x: 96, y: 300 + i * 72, w: 500, h: 63 }));
if (IS_TOUCH) {
  // 터치 기기는 키보드 안내 대신 터치 설명
  TITLE_BTNS[2].lines = ['로컬 대전과 온라인 멀티를 한곳에서', '휴대폰 하나를 번갈아 잡거나 온라인으로 대전'];
}
const AI_X = [330, 800, 1270]; // 인게임 카드와 같은 크기(360×520)의 카드 3장
const AI_META = {
  easy: { cat: 'EASY', badge: '입문', desc2: '실수가 잦아서 이기기 쉬워요', foot: '🐣 처음이라면 여기부터' },
  normal: { cat: 'NORMAL', badge: '일반', desc2: '몇 발 안에 정확히 맞혀요', foot: '🤖 균형 잡힌 승부' },
  hard: { cat: 'HARD', badge: '도전', desc2: '거의 빗나가지 않아요', foot: '💀 각오하고 도전하세요' }
};
const AI_BTNS = Object.keys(AI_LEVELS).map((id, i) => {
  const L = AI_LEVELS[id], m = AI_META[id];
  return { id, i, x: AI_X[i] - 180, y: 175, w: 360, h: 520, icon: L.icon, title: 'AI ' + L.name, color: L.color, cat: m.cat, badge: m.badge, desc: [L.desc, m.desc2], foot: m.foot };
});

const HELP_LINES = [
  '🤖 AI 대전은 혼자서 · 휴대폰은 가로로 들고 화면 버튼으로 조작',
  '🏆 시작 전에 3·5·7승제 투표 · 시작할 때는 모두 카드 1장',
  '🔥 이긴 쪽은 1장, 진 쪽은 4장 중 선택으로 2장 · 연패마다 +1장!',
  '🔄 매치당 한 번, 원하는 카드 1장만 교체 (버튼 클릭 또는 R 키)',
  '✨ 같은 카드 3장 = 3성(최대) · 일반·희귀는 보너스가 특히 커요',
  '🎖️ 매치를 끝내면 XP · 전술 코어는 1개만 장착 (시작 전 투표 화면에서 켜고 끄기)',
  '😈 가끔 등장하는 악마의 거래: 대가를 치르고 전설 카드 획득',
  '🗺️ 4라운드부터 맵 확장 · 한 턴 피해 65% 제한 · 전설은 가까우면 나도 절반 피해',
  '🛢️ 1턴부터 8턴마다 화약 드럼통 투하 · 서로 연쇄 폭발',
  '🛰️ 7~8, 15~16, 23~24턴의 정찰 위성을 격추하면 궤도 강타 획득',
  '⬛ 강철 지반은 어떤 폭발에도 부서지지 않음',
  '⭐ 게이지의 금색 구간에서 떼면 퍼펙트: 피해 +25% · 탄속 1.3배(궤도는 같음)',
  '🎲 2라운드마다 돌발 규칙 · 👻 4인전에서 쓰러지면 유령의 복수',
  `☠️ ${SUDDEN_DEATH_TURN}턴 후 서든데스(후반·4인전은 더 늦게)   💬 숫자 1~4 로 이모지`
];
const CODEX_COLS = 6, CODEX_ROWS = 3;

const codexList = () => ['mythic', 'legend', 'epic', 'rare', 'common'].flatMap(k => RARITY_LIST[k]);
const codexPages = () => Math.ceil(codexList().length / (CODEX_COLS * CODEX_ROWS));

function activateMenu(mode) {
  canvas.style.cursor = 'default';
  menuView.at = G.time;
  Sfx.cardPick();
  if (mode !== 'ai') G.ai = null;
  if (mode === 'battle') { G.menuPage = 'battle'; G.battleSel = 0; }
  else if (mode === 'profile') openProfile();
  else if (mode === 'tank') openTank();
  else if (mode === 'exp') expStart();
  else if (mode === 'codex' || mode === 'help' || mode === 'ai') { G.menuPage = mode; G.codexPage = 0; G.codexSel = null; }
  else { Net.active = false; startMatch(mode); }
}

function startAiMatch(level) {
  Sfx.cardPick();
  Net.active = false;
  G.ai = level; G.menuPage = null;
  startMatch('1v1');
}

function enterBattleChoice() {
  if (G.menuPage === 'battle') {
    if (G.battleSel === 0) { G.menuPage = 'local'; G.localSel = 0; }
    else { G.menuPage = null; Net.openModal(); }
  } else if (G.menuPage === 'local') {
    G.menuPage = null;
    Net.active = false;
    startMatch(G.localSel === 0 ? '1v1' : '2v2');
  }
}

function menuKey(code) {
  if (G.menuPage === 'battle' || G.menuPage === 'local') {
    const isLocal = G.menuPage === 'local';
    const max = 2;
    if (code === 'Escape' || code === 'Backspace') G.menuPage = isLocal ? 'battle' : null;
    else if (code === 'ArrowLeft' || code === 'KeyA') {
      const key = isLocal ? 'localSel' : 'battleSel';
      G[key] = (G[key] + max - 1) % max; Sfx.cardMove();
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      const key = isLocal ? 'localSel' : 'battleSel';
      G[key] = (G[key] + 1) % max; Sfx.cardMove();
    } else if (code === 'Digit1' || code === 'Digit2') {
      const key = isLocal ? 'localSel' : 'battleSel';
      G[key] = Number(code.slice(-1)) - 1; Sfx.cardMove();
    } else if (code === 'Space' || code === 'Enter') enterBattleChoice();
    return;
  }
  if (G.menuPage === 'ai') {
    const levels = Object.keys(AI_LEVELS), num = { Digit1: 0, Digit2: 1, Digit3: 2 }[code];
    if (code === 'Escape' || code === 'Backspace') G.menuPage = null;
    else if (num !== undefined) startAiMatch(levels[num]);
    else if (code === 'ArrowLeft' || code === 'KeyA') { G.aiSel = (G.aiSel + 2) % 3; Sfx.cardMove(); }
    else if (code === 'ArrowRight' || code === 'KeyD') { G.aiSel = (G.aiSel + 1) % 3; Sfx.cardMove(); }
    else if (code === 'Space' || code === 'Enter') startAiMatch(levels[G.aiSel]);
    return;
  }
  if (!G.menuPage) {
    const hub = HUB_BTNS.find(b => b.key === code);
    if (hub) { openHub(hub.tab); return; }
  }
  if (G.menuPage) {
    if (G.codexSel) {
      if (code === 'KeyF') toggleFav(G.codexSel);
      else if (code === 'Escape' || code === 'Backspace' || code === 'Space' || code === 'Enter') G.codexSel = null;
      return;
    }
    if (code === 'Escape' || code === 'Backspace') G.menuPage = null;
    else if (G.menuPage === 'codex' && (code === 'ArrowRight' || code === 'KeyD')) G.codexPage = (G.codexPage + 1) % codexPages();
    else if (G.menuPage === 'codex' && (code === 'ArrowLeft' || code === 'KeyA')) G.codexPage = (G.codexPage + codexPages() - 1) % codexPages();
    else if (code === 'Space' || code === 'Enter') G.menuPage = null;
    return;
  }
  const n = TITLE_BTNS.length;
  const num = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 }[code];
  if (num !== undefined) activateMenu(TITLE_BTNS[num].mode);
  else if (code === 'ArrowUp' || code === 'KeyW') { G.menuSel = (G.menuSel + n - 1) % n; Sfx.cardMove(); }
  else if (code === 'ArrowDown' || code === 'KeyS') { G.menuSel = (G.menuSel + 1) % n; Sfx.cardMove(); }
  else if (code === 'Space' || code === 'Enter') activateMenu(TITLE_BTNS[G.menuSel].mode);
}

const aiButtonAt = (x, y) => AI_BTNS.findIndex(b => x >= b.x - 12 && x <= b.x + b.w + 12 && y >= b.y - 18 && y <= b.y + b.h + 18);

function menuButtonAt(x, y) {
  return TITLE_BTNS.findIndex((b,i) => x >= b.x && x <= b.x + b.w + (menuView.offsets[i] || 0) && y >= b.y && y <= b.y + b.h);
}

function menuClick(x, y) {
  if (G.menuPage === 'battle' || G.menuPage === 'local') {
    const isLocal = G.menuPage === 'local';
    const buttons = isLocal ? LOCAL_BTNS : BATTLE_BTNS;
    const i = battleCardAt(x, y, isLocal);
    if (i !== -1) {
      const key = isLocal ? 'localSel' : 'battleSel';
      if (IS_TOUCH && G[key] !== i) { G[key] = i; Sfx.cardMove(); }
      else { G[key] = i; enterBattleChoice(); }
    } else if (y > 740) G.menuPage = isLocal ? 'battle' : null;
    return;
  }
  if (G.menuPage === 'ai') {
    const i = aiButtonAt(x, y);
    if (i !== -1) {
      if (IS_TOUCH && G.aiSel !== i) { G.aiSel = i; Sfx.cardMove(); }
      else startAiMatch(AI_BTNS[i].id);
    }
    else if (y > 740) G.menuPage = null;
    return;
  }
  if (G.menuPage === 'codex' && codexClick(x, y)) return;
  if (godButtonAt(x, y)) { openGod(); return; }
  if (!G.menuPage && Clan.open && inBox(Clan.chip,x,y)) { Clan.open(); return; }
  if (!G.menuPage && inBox(PASS_CHIP, x, y)) { openPass(); return; }
  if (!G.menuPage && fxChipAt(x, y)) { cycleFx(); Sfx.cardMove(); return; }
  if (!G.menuPage && xmasChipAt(x, y)) { toggleXmas(); Sfx.cardMove(); return; }
  const tab = hubTabAt(x, y);
  if (tab) { openHub(tab); return; }
  if (G.menuPage) {
    if (G.menuPage === 'codex' && y > 770 && Math.abs(x - W / 2) > 150) {
      G.codexPage = (G.codexPage + (x > W / 2 ? 1 : codexPages() - 1)) % codexPages();
      Sfx.cardMove();
    } else if (y > 770) G.menuPage = null;
    return;
  }
  const i = menuButtonAt(x, y);
  if (i !== -1) activateMenu(TITLE_BTNS[i].mode);
}

let menuBack = null;
function getMenuBackdrop() {
  if (menuBack) return menuBack;
  const [cv, x] = makeLayer(W, H);
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#05061a'); g.addColorStop(0.45, '#1b1750'); g.addColorStop(0.72, '#6a2c6f'); g.addColorStop(0.9, '#e0675a'); g.addColorStop(1, '#ffb25c');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const sun = x.createRadialGradient(1180, 690, 20, 1180, 690, 300);
  sun.addColorStop(0, 'rgba(255,240,190,0.95)'); sun.addColorStop(0.3, 'rgba(255,170,90,0.55)'); sun.addColorStop(1, 'rgba(255,120,80,0)');
  x.fillStyle = sun; x.fillRect(780, 330, 800, 570);
  for (const [base, amp, col, ph] of [[690, 70, '#2c1c52', 0.6], [770, 55, '#1b1038', 2.4], [845, 34, '#0b0720', 4.1]]) {
    x.fillStyle = col; x.beginPath(); x.moveTo(0, H);
    for (let i = 0; i <= W; i += 20) x.lineTo(i, base + Math.sin(i / 170 + ph) * amp + Math.sin(i / 61 + ph * 2) * amp * 0.3);
    x.lineTo(W, H); x.fill();
  }
  menuBack = cv;
  return cv;
}

function drawMenuTank(x, y, dir, color, kick) {
  ctx.save();
  ctx.translate(x-dir*kick*8, y); ctx.scale(dir * 2.1, 2.1);
  ctx.fillStyle = '#05030f'; rr(-26, -10, 52, 12, 6); ctx.fill();
  ctx.fillStyle = color; rr(-20, -21, 40, 13, 5); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -21, 10, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(3, -24); ctx.lineTo(27, -40); ctx.stroke();
  if (xmasOn()) drawSantaHat(-3, -29, 0.85, -0.18);
  ctx.restore();
}

// 배경에서 두 탱크가 계속 포탄을 주고받는 장면 (시간으로만 계산)
function drawMenuBattle() {
  const left = { x: 690, y: 838 }, right = { x: 1515, y: 822 };
  const full = menuFull();
  const cycle = 2.4, n = Math.floor(G.time / cycle), t = (G.time % cycle) / cycle;
  const a = n % 2 ? right : left, b = n % 2 ? left : right;
  const kick = full ? Math.max(0,1-t*12)**2 : 0;
  drawMenuTank(left.x, left.y, 1, '#4fc3f7', a===left ? kick : 0);
  drawMenuTank(right.x, right.y, -1, '#ff8a65', a===right ? kick : 0);
  if (!menuScenes()) return;
  const muzzleX = a.x + (n%2 ? -57 : 57);
  if (kick > 0) {
    ctx.fillStyle='#fff3aa';
    starShape(muzzleX,a.y-84,38*kick,G.time*7);
  }
  if (t < 0.7) {
    const k = t / 0.7;
    ctx.fillStyle = '#fff3c4';
    for (let i = 0; i < 9; i++) {
      const q = k - i * 0.018;
      if (q < 0) break;
      ctx.globalAlpha = 1 - i * 0.11;
      const x=lerp(muzzleX,b.x,q), y=lerp(a.y-84,b.y-20,q)-Math.sin(q*Math.PI)*77;
      if (full) {
        ctx.fillStyle = n%2 ? '#ff884155' : '#46ceff55';
        ctx.beginPath();ctx.arc(x,y,15-i,0,TAU);ctx.fill();
      }
      ctx.fillStyle='#fff3c4';
      ctx.beginPath();ctx.arc(x,y,7-i*.6,0,TAU);ctx.fill();
    }
  } else {
    const k = (t - 0.7) / 0.3;
    ctx.globalAlpha = 1 - k; ctx.fillStyle = '#ffca28';
    ctx.beginPath(); ctx.arc(b.x, b.y - 25, 18 + k * 52, 0, TAU); ctx.fill();
    if (full) {
      ctx.save();
      ctx.strokeStyle='#fff6bd';ctx.lineWidth=4*(1-k);
      ctx.beginPath();ctx.ellipse(b.x,b.y-16,25+105*k,8+28*k,0,0,TAU);ctx.stroke();
      for(let i=0;i<16;i++){
        const v=hash01(i+17)*180+65;
        ctx.fillStyle=i%2?'#ffa640':'#fff2a2';
        starShape(b.x+Math.cos(i*2.4)*v*k,b.y-18-v*k*2+235*k*k,5-3*k,k*6+i);
      }
      ctx.restore();
    }
    for (let i = 0; i < 14; i++) {
      const ang = i / 14 * TAU;
      ctx.fillRect(b.x + Math.cos(ang) * k * 110, b.y - 25 + Math.sin(ang) * k * 80, 7, 7);
    }
  }
  ctx.globalAlpha = 1;
}

function drawShowcase(info) {
  const px = 690, py = 318, pw = 820, ph = 352;
  ctx.fillStyle = 'rgba(8,9,30,0.74)'; rr(px, py, pw, ph, 22); ctx.fill();
  ctx.strokeStyle = info.color; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = `900 30px ${FONT}`; ctx.fillStyle = info.color; ctx.fillText(`${info.icon}  ${info.title}`, px + 34, py + 54);
  ctx.font = `17px ${FONT}`; ctx.fillStyle = '#e6e8ff';
  info.lines.forEach((l, i) => ctx.fillText(l, px + 36, py + 94 + i * 30, 380));

  // 대표 카드 3장이 부채꼴로 돌아가며 등장
  const time = menuScenes() ? G.time : .8, full = menuFull();
  const step = Math.floor(time/2.6), cards = showcaseCards(step);
  for (let i = 0; i < 3; i++) {
    const turn = clamp((time%2.6 - (full ? i*.11 : 0))/.48,0,1);
    const k = Math.cos(turn*Math.PI);
    const id = cards[k>0 ? 1 : 0][i];
    ctx.save();
    ctx.translate(px + 545 + (i - 1) * 105, py + 205 + Math.abs(i - 1) * 18 + Math.sin(time * 2 + i) * 5);
    ctx.rotate((i - 1) * 0.16);
    if (full) ctx.translate(0,-13*Math.sin(turn*Math.PI));
    ctx.scale(0.47 * Math.max(0.025, Math.abs(k)), 0.47);
    ctx.drawImage(getCardFace(id, 0), -CARD_W / 2, -CARD_H / 2);
    if (!Profile.codex.includes(id)) { // 아직 못 뽑아 본 카드는 가려서
      ctx.fillStyle = 'rgba(12,13,38,0.96)'; rr(-CARD_W / 2 + 8, -CARD_H / 2 + 8, CARD_W - 16, CARD_H - 16, 20); ctx.fill();
      ctx.font = `900 170px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = RARITY[rarityOf(id)].color; ctx.fillText('?', 0, 55);
    }
    ctx.restore();
  }
}

// 네온 패널: 어두운 면 + 청록/보라 테두리 글로우 + 모서리 브래킷
function neonPanel(x, y, w, h, color = '#00e5ff', r = 22, glow = 18) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, 'rgba(14,21,56,0.96)'); g.addColorStop(1, 'rgba(6,9,30,0.97)');
  ctx.save();
  ctx.fillStyle = g; rr(x, y, w, h, r); ctx.fill();
  const xm = typeof xmasOn === 'function' && xmasOn();
  let edge = color;
  if (xm) { edge = ctx.createLinearGradient(x, y, x + w, y); edge.addColorStop(0, '#ff5252'); edge.addColorStop(0.5, '#69f0ae'); edge.addColorStop(1, '#ff5252'); color = '#ffb74d'; }
  ctx.shadowColor = color; ctx.shadowBlur = glow; ctx.strokeStyle = edge; ctx.lineWidth = 2.5; ctx.globalAlpha = 0.9; ctx.stroke();
  ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  ctx.strokeStyle = xm ? '#ffd54f' : '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.globalAlpha = 0.85;
  const L = 26, o = 10;
  for (const [cx, cy, sx, sy] of [[x + o, y + o, 1, 1], [x + w - o, y + o, -1, 1], [x + o, y + h - o, 1, -1], [x + w - o, y + h - o, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(cx, cy + sy * L); ctx.lineTo(cx, cy); ctx.lineTo(cx + sx * L, cy); ctx.stroke();
  }
  if (xm) { ctx.globalAlpha = 1; ctx.font = `30px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText('🎄', x + 22, y + 4); ctx.fillText('🎁', x + w - 22, y + 4); }
  ctx.restore();
}
function neonTitle(text, x, y, size, color = '#00e5ff') {
  ctx.save(); ctx.textAlign = 'center'; ctx.font = `900 ${size}px ${FONT}`;
  if (typeof xmasOn === 'function' && xmasOn()) color = '#ff8a80';
  ctx.shadowColor = color; ctx.shadowBlur = 24; ctx.fillStyle = color; ctx.fillText(text, x, y);
  ctx.shadowBlur = 8; ctx.fillStyle = '#ffffff'; ctx.fillText(text, x, y);
  ctx.restore();
}
function drawMenuPanel(title) {
  neonPanel(70, 70, W - 140, H - 100, '#00e5ff', 26, 22);
  neonTitle(title, W / 2, 142, 46);
}

function drawHelp() {
  drawMenuPanel('❔ 게임 방법');
  ctx.textAlign = 'left'; ctx.font = `22px ${FONT}`; ctx.fillStyle = '#e9ebff';
  HELP_LINES.forEach((l, i) => {
    const k = menuEase(G.time-menuView.at,i*.012);
    ctx.globalAlpha = k; ctx.fillText(l,300-18*(1-k),200+i*42);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.font = `bold 20px ${FONT}`; ctx.fillStyle = '#9aa0c8';
  ctx.fillText('여기를 누르면 닫기 (Esc)', W / 2, 815);
}

let logoLayer = null, logoShine = null;
function getLogo() {
  if (logoLayer) return logoLayer;
  const [cv, x] = makeLayer(1000, 210);
  const text = '탱크 라운즈';
  x.textAlign = 'center'; x.lineJoin = 'round';
  x.font = `italic 900 128px ${FONT}`;
  // 뒤쪽 속도선
  for (const [y, len, col] of [[62, 150, '#ff7043'], [92, 210, '#ffca28'], [122, 120, '#ff4081']]) {
    for (const side of [-1, 1]) {
      const sx = 500 + side * 385;
      const g = x.createLinearGradient(sx, 0, sx + side * len * 0.75, 0);
      g.addColorStop(0, col); g.addColorStop(1, 'rgba(255,120,60,0)');
      x.fillStyle = g; x.beginPath(); x.moveTo(sx, y - 7); x.lineTo(sx + side * len * 0.75, y - 2); x.lineTo(sx, y + 5); x.fill();
    }
  }
  // 두꺼운 외곽선 + 입체 돌출
  x.shadowColor = 'rgba(255,110,30,0.9)'; x.shadowBlur = 34;
  x.lineWidth = 30; x.strokeStyle = '#12071f'; x.strokeText(text, 504, 138, 760);
  x.shadowBlur = 0;
  for (let d = 13; d > 0; d--) {
    x.fillStyle = d > 7 ? '#5a1200' : '#a52f00';
    x.fillText(text, 500 + d * 0.6, 128 + d, 760);
  }
  x.lineWidth = 9; x.strokeStyle = '#2a0b00'; x.strokeText(text, 500, 128, 760);
  const g = x.createLinearGradient(0, 30, 0, 140);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.34, '#ffe97a'); g.addColorStop(0.52, '#ffb300'); g.addColorStop(0.54, '#ff7a00'); g.addColorStop(0.8, '#ffc107'); g.addColorStop(1, '#fff3b0');
  x.fillStyle = g; x.fillText(text, 500, 128, 760);
  x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,0.75)'; x.strokeText(text, 500, 128, 760);
  // 영문 부제 명판
  x.fillStyle = '#12071f'; x.beginPath(); x.moveTo(314, 162); x.lineTo(706, 162); x.lineTo(682, 200); x.lineTo(290, 200); x.closePath(); x.fill();
  x.strokeStyle = '#ffb300'; x.lineWidth = 3; x.stroke();
  x.font = `italic 900 26px ${FONT}`; x.fillStyle = '#fff'; x.fillText('★  TANK  ROUNDS  ★', 498, 190, 360);
  logoLayer = cv;
  return cv;
}

// 로고 위로 빛줄기가 지나감 (글자 모양에만 입힘)
function drawLogo(cx, y) {
  const logo = getLogo();
  ctx.drawImage(logo, cx - 500, y);
  if (!menuDecor()) return;
  const t = G.time % 3.6;
  if (t > 0.9) return;
  if (!logoShine) logoShine = makeLayer(1000, 210);
  const [cv, x] = logoShine;
  x.globalCompositeOperation = 'source-over';
  x.clearRect(0, 0, 1000, 210);
  x.drawImage(logo, 0, 0);
  x.globalCompositeOperation = 'source-in';
  const sx = -100 + (t / 0.9) * 1200;
  const g = x.createLinearGradient(sx - 60, 0, sx + 60, 40);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 1000, 210);
  ctx.drawImage(cv, cx - 500, y);
}

// 인게임 카드 선택창과 같은 카드 모양 (CARD_W×CARD_H) 으로 그림
const BC_Y = 175, BC_X = [570, 1030]; // 카드 위쪽 y / 두 카드의 가운데 x
const BATTLE_BTNS = [
  { icon: '🖥️', title: '로컬 대전', color: '#4fc3f7', cat: 'LOCAL MATCH', badge: '같은 기기', head: '대전 방식을 고르세요!',
    desc: ['한 기기에서 친구와 번갈아 대결', '1 : 1 결투 · 2 : 2 팀전'], foot: '🖥️ 인터넷 없이도 바로 시작' },
  { icon: '🌐', title: '온라인 멀티', color: '#69f0ae', cat: 'ONLINE MATCH', badge: '실시간', head: '대전 방식을 고르세요!',
    desc: ['방을 만들거나 공개 방에 참가', '친구에게 방 코드를 공유'], foot: '🌐 다른 기기와 실시간 대전' }
];
const LOCAL_BTNS = [
  { icon: '⚔️', title: '1 : 1 결투', color: '#4fc3f7', cat: 'DUEL MODE', badge: '2인', head: '로컬 대전 모드를 고르세요!',
    desc: ['P1 vs P2 · 한 기기에서 대결', '가장 기본적인 승부'], foot: '⚔️ 서로 번갈아 한 발씩' },
  { icon: '🛡️', title: '2 : 2 팀전', color: '#ff8a65', cat: 'TEAM MODE', badge: '최대 4인', head: '로컬 대전 모드를 고르세요!',
    desc: ['블루팀 vs 레드팀', '팀원과 함께 연쇄 폭발!'], foot: '🛡️ 팀 색으로 구분돼요' }
];
BATTLE_BTNS.concat(LOCAL_BTNS).forEach((b, i) => { b.i = i % 2; b.x = BC_X[i % 2] - 180; b.y = BC_Y; b.w = 360; b.h = 520; }); // game.js 의 CARD_W/CARD_H 와 같은 값 (이 파일이 먼저 로드되므로 숫자로 둠)

const menuFaceCache = new Map();
function getMenuCardFace(b) {
  let c = menuFaceCache.get(b.title);
  if (c) return c;
  const [cv, x] = makeLayer(CARD_W, CARD_H);
  const mid = CARD_W / 2;
  const bg = x.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, '#282c5c'); bg.addColorStop(0.5, '#171937'); bg.addColorStop(1, '#0b0c1e');
  x.fillStyle = bg; roundPath(x, 0, 0, CARD_W, CARD_H, 24); x.fill();
  x.save();
  roundPath(x, 14, 14, CARD_W - 28, 214, 16); x.clip();
  x.fillStyle = shade(b.color, -0.72); x.fillRect(0, 0, CARD_W, 240);
  x.translate(mid, 125);
  x.fillStyle = b.color; x.globalAlpha = 0.13;
  for (let k = 0; k < 16; k++) { x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 300, k * TAU / 16, k * TAU / 16 + TAU / 34); x.closePath(); x.fill(); }
  x.globalAlpha = 1;
  const halo = x.createRadialGradient(0, 0, 5, 0, 0, 135);
  halo.addColorStop(0, b.color); halo.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalAlpha = 0.7; x.fillStyle = halo; x.fillRect(-180, -140, 360, 280);
  x.restore();
  x.textAlign = 'center';
  x.strokeStyle = b.color; x.lineWidth = 7; roundPath(x, 2, 2, CARD_W - 4, CARD_H - 4, 22); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,0.18)'; x.lineWidth = 1.5; roundPath(x, 10, 10, CARD_W - 20, CARD_H - 20, 17); x.stroke();
  // 분류 배지
  x.font = `bold 14px ${FONT}`;
  const tw = x.measureText(b.cat).width + 26;
  x.fillStyle = 'rgba(5,6,20,0.75)'; roundPath(x, 24, 26, tw, 28, 14); x.fill();
  x.fillStyle = b.color; x.fillText(b.cat, 24 + tw / 2, 45);
  // 하단 별 자리 배지
  x.font = `900 17px ${FONT}`; x.fillStyle = 'rgba(5,6,20,0.78)';
  roundPath(x, mid - 82, 196, 164, 28, 14); x.fill();
  x.fillStyle = b.color; x.fillText(`★ ${b.badge}`, mid, 216);
  x.font = `108px ${FONT}`; x.fillStyle = '#fff'; x.fillText(b.icon, mid, 170);
  // 이름 리본
  x.fillStyle = b.color;
  x.beginPath(); x.moveTo(8, 238); x.lineTo(CARD_W - 8, 238); x.lineTo(CARD_W - 28, 266); x.lineTo(CARD_W - 8, 294); x.lineTo(8, 294); x.lineTo(28, 266); x.closePath(); x.fill();
  x.font = `900 30px ${FONT}`; x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,0.65)'; x.lineJoin = 'round';
  x.strokeText(b.title, mid, 277); x.fillStyle = '#fff'; x.fillText(b.title, mid, 277);
  b.desc.forEach((line, k) => {
    x.fillStyle = 'rgba(255,255,255,0.06)'; roundPath(x, 24, 316 + k * 48, CARD_W - 48, 40, 10); x.fill();
    x.font = `${k ? 'bold ' : ''}17px ${FONT}`; x.fillStyle = k ? '#ffd54f' : '#e3e6ff';
    x.fillText(line, mid, 342 + k * 48, CARD_W - 62);
  });
  x.font = `bold 16px ${FONT}`; x.fillStyle = '#9aa0c8';
  x.fillText(b.foot, mid, 448, CARD_W - 40);
  menuFaceCache.set(b.title, cv);
  return cv;
}

function battleCardAt(x, y, local = G.menuPage === 'local') {
  const cards = local ? LOCAL_BTNS : BATTLE_BTNS;
  return cards.findIndex(b => x >= b.x - 12 && x <= b.x + b.w + 12 && y >= b.y - 18 && y <= b.y + b.h + 18);
}

function drawChoiceCard(b, i, sel, t, cx, cy, scale = 1, opacity = 1, voters = []) {
  const k = clamp((t - i * 0.09) / 0.38, 0, 1), ease = 1 - (1 - k) ** 3;
  if (ease <= 0) return;
  const inMenu = G.state === 'title', animated = !inMenu || menuDecor();
  const focus = inMenu ? menuFocus(i, sel) : Number(sel);
  const sc = scale * (.97 + .09*focus), lift = focus * (-10 + (animated ? Math.sin(G.time*3)*4 : 0));
  ctx.save();
  ctx.globalAlpha = opacity * ease;
  ctx.translate(cx, cy + lift + (1 - ease) * 220);
  ctx.scale(sc * Math.max(0.05, ease), sc);
  const L = -CARD_W / 2, T = -CARD_H / 2;
  if (sel) {
    ctx.globalAlpha = opacity * ease * (animated ? .65 + .25*Math.sin(G.time*5) : .7);
    ctx.drawImage(getCardGlow(b.color), L - CARD_PAD, T - CARD_PAD);
    ctx.globalAlpha = opacity * ease;
  }
  ctx.drawImage(getMenuCardFace(b), L, T);
  if (sel && animated) { // 선택 카드 위를 지나가는 광택
    const sx = L - 160 + ((G.time * 0.7) % 1.6) * (CARD_W + 260);
    ctx.save();
    roundPath(ctx, L, T, CARD_W, CARD_H, 24); ctx.clip();
    ctx.globalAlpha = opacity * ease * 0.09; ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(sx, T); ctx.lineTo(sx + 60, T); ctx.lineTo(sx - 50, -T); ctx.lineTo(sx - 110, -T); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = sel ? b.color : '#2c2f55'; ctx.beginPath(); ctx.arc(0, -T - 34, 19, 0, TAU); ctx.fill();
  ctx.font = `bold 20px ${FONT}`; ctx.fillStyle = sel ? '#111' : '#c8ccec'; ctx.fillText(String(i + 1), 0, -T - 27);
  voters.forEach((id, k) => {
    const dx = (k - (voters.length - 1) / 2) * 78;
    ctx.fillStyle = players[id].color;
    rr(dx - 36, 164, 72, 30, 15); ctx.fill();
    ctx.font = `900 16px ${FONT}`; ctx.fillStyle = '#071025';
    ctx.fillText(players[id].name, dx, 185, 64);
  });
  ctx.restore();
}

function drawBattleChoice(local = false) {
  const cards = local ? LOCAL_BTNS : BATTLE_BTNS;
  const selected = local ? G.localSel : G.battleSel;
  const t = menuMotion() ? G.time - menuView.at : 1;
  ctx.fillStyle = 'rgba(4,5,16,0.86)'; ctx.fillRect(0, 0, W, H);
  drawMenuSnow();
  ctx.fillStyle = cards[selected].color;
  for (let i = 0, n=menuDecor()?fxN(36):0; i < n; i++) { // 떠오르는 불티
    const y = H - ((G.time * (28 + (i % 7) * 11) + i * 173) % H);
    ctx.globalAlpha = 0.15 + (i % 4) * 0.1;
    ctx.fillRect((i * 271) % W + Math.sin(G.time + i) * 22, y, 3 + (i % 3), 3 + (i % 3));
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = `900 46px ${FONT}`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  const head = cards[0].head;
  ctx.strokeText(head, W / 2, 98); ctx.fillStyle = cards[selected].color; ctx.fillText(head, W / 2, 98);
  ctx.font = `18px ${FONT}`; ctx.fillStyle = '#c8ccec';
  ctx.fillText(local ? '같은 기기에서 함께 즐기는 방식을 골라요' : '같은 기기로 할지, 온라인으로 할지 골라요', W / 2, 136);

  cards.forEach((b, i) => drawChoiceCard(b, i, i === selected, t, b.x + CARD_W / 2, b.y + CARD_H / 2));
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.font = `17px ${FONT}`; ctx.fillStyle = '#9aa0c8';
  ctx.fillText(IS_TOUCH ? '카드를 한 번 누르면 선택, 한 번 더 누르면 확정!  (아래를 누르면 뒤로)' : '카드 클릭 / 숫자 1~2  ·  ← → 이동 후 Space·Enter  ·  Esc 뒤로', W / 2, 770);
}

function drawAiSelect() {
  const cards = AI_BTNS, selected = G.aiSel;
  const t = menuMotion() ? G.time - menuView.at : 1;
  ctx.fillStyle = 'rgba(4,5,16,0.86)'; ctx.fillRect(0, 0, W, H);
  drawMenuSnow();
  ctx.fillStyle = cards[selected].color;
  for (let i = 0, n=menuDecor()?fxN(36):0; i < n; i++) {
    const y = H - ((G.time * (28 + (i % 7) * 11) + i * 173) % H);
    ctx.globalAlpha = 0.15 + (i % 4) * 0.1;
    ctx.fillRect((i * 271) % W + Math.sin(G.time + i) * 22, y, 3 + (i % 3), 3 + (i % 3));
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = `900 46px ${FONT}`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  const head = '🤖 AI 난이도를 고르세요!';
  ctx.strokeText(head, W / 2, 98); ctx.fillStyle = cards[selected].color; ctx.fillText(head, W / 2, 98);
  ctx.font = `18px ${FONT}`; ctx.fillStyle = '#c8ccec';
  ctx.fillText('상대의 조준 실력을 골라요', W / 2, 136);
  cards.forEach((b, i) => drawChoiceCard(b, i, i === selected, t, b.x + CARD_W / 2, b.y + CARD_H / 2));
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.font = `17px ${FONT}`; ctx.fillStyle = '#9aa0c8';
  ctx.fillText(IS_TOUCH ? '카드를 한 번 누르면 선택, 한 번 더 누르면 시작!  (아래를 누르면 뒤로)' : '카드 클릭 / 숫자 1~3  ·  ← → 이동 후 Space·Enter  ·  Esc 뒤로', W / 2, 770);
}

function drawTitle() {
  trackMenuPage();
  ctx.drawImage(getMenuBackdrop(), 0, 0);
  ctx.fillStyle = '#fff';
  for (let i = 0, n = menuDecor()?fxN(60):0; i < n; i++) {
    ctx.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(G.time * (0.6 + (i % 5) * 0.2) + i));
    ctx.fillRect((i * 271 + G.time * (4 + i % 3)) % W, (i * 97) % 420, 2 + (i % 2), 2 + (i % 2));
  }
  ctx.globalAlpha = 1;
  if (G.menuPage === 'codex' || G.menuPage === 'help') drawMenuSnow();
  if (G.menuPage === 'codex') { drawCodex(); return; }
  if (G.menuPage === 'help') { drawHelp(); return; }
  if (G.menuPage === 'ai') { drawAiSelect(); return; }
  if (G.menuPage === 'battle') { drawBattleChoice(false); return; }
  if (G.menuPage === 'local') { drawBattleChoice(true); return; }

  const xmas = xmasOn(), logoY = 44 + (menuDecor() ? Math.sin(G.time * 1.8) * 5 : 0);
  if (menuDecor()) drawRays(W / 2, 160, 1000, 0.22);
  if (xmas) drawXmasBack();
  const flyX = menuFull() ? (G.time % 10)*253 - 210 : -1000;
  if (menuFull()) drawMenuFlyby(xmas, flyX);
  drawMenuBattle();
  if (xmas) drawStringLights();
  drawLogo(W / 2, logoY);
  if (xmas) drawSantaHat(W / 2 - 308, logoY + 36, 3.1, -0.42);
  ctx.textAlign = 'center';
  ctx.font = `bold 21px ${FONT}`; ctx.fillStyle = '#ffe7c2';
  ctx.globalAlpha = clamp((Math.abs(flyX-W/2)-395)/110,0,1);
  ctx.fillText(`CARD  ARTILLERY  BATTLE  ·  ${CARD_POOL.length}종 카드  ·  3·5·7승제 투표`, W / 2, 272);
  ctx.globalAlpha = 1;

  TITLE_BTNS.forEach((b, i) => {
    const on = G.menuSel === i;
    const slide = menuEase(G.stateT,i*.07,.35);
    const shift = on ? (menuView.down && !menuView.hover ? 19 : 26) : 0;
    const prev = menuView.offsets[i] ?? shift;
    menuView.offsets[i] = menuMotion() ? prev+(shift-prev)*menuView.blend : shift;
    const x = b.x - (1-slide)*620 + menuView.offsets[i];
    ctx.fillStyle = on ? 'rgba(30,34,84,0.97)' : 'rgba(10,11,36,0.82)';
    ctx.beginPath(); ctx.moveTo(x + 18, b.y); ctx.lineTo(x + b.w, b.y); ctx.lineTo(x + b.w - 18, b.y + b.h); ctx.lineTo(x, b.y + b.h); ctx.closePath(); ctx.fill();
    ctx.save();
    if (on && menuDecor()) { ctx.shadowColor = b.color; ctx.shadowBlur = 20; }
    ctx.strokeStyle = on ? b.color : 'rgba(120,150,255,0.35)'; ctx.lineWidth = on ? 3.5 : 1.5; ctx.stroke();
    ctx.restore();
    ctx.fillStyle = b.color; ctx.fillRect(x + 8, b.y + 14, 7, b.h - 28);
    ctx.textAlign = 'left';
    ctx.font = `34px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(b.icon, x + 36, b.y + 43);
    ctx.font = `italic 900 28px ${FONT}`; ctx.fillStyle = on ? '#fff' : '#c9cdee'; ctx.fillText(b.title, x + 102, b.y + 42);
    ctx.font = `bold 15px ${FONT}`; ctx.fillStyle = b.color;
    ctx.textAlign = 'right'; ctx.fillText(on ? `▶▶` : String(i + 1), x + b.w - 40 + (on && menuDecor() ? Math.sin(G.time * 8) * 5 : 0), b.y + 39);
  });

  drawShowcase(TITLE_BTNS[G.menuSel]);
  drawTitleProfile();
  drawPassChip();
  if (Clan.open) {
    const cc = Clan.chip;
    ctx.save();
    ctx.fillStyle = xmas ? '#102e32' : '#0b102bee'; rr(cc.x,cc.y,cc.w,cc.h,16); ctx.fill();
    ctx.strokeStyle = xmas ? '#69f0ae' : '#00e5ff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = '900 21px '+FONT;
    ctx.beginPath();
    const cx=cc.x+34, cy=cc.y+28;
    ctx.moveTo(cx-14,cy-12); ctx.lineTo(cx,cy-16); ctx.lineTo(cx+14,cy-12);
    ctx.quadraticCurveTo(cx+15,cy+9,cx,cy+17); ctx.quadraticCurveTo(cx-15,cy+9,cx-14,cy-12);
    ctx.fillStyle=xmas?'#205a42':'#243b80'; ctx.fill(); ctx.stroke();
    ctx.fillStyle=xmas?'#ffdf83':'#a5faff'; ctx.textAlign='center';ctx.fillText('★',cx,cy+7);
    ctx.textAlign='left';ctx.fillStyle='#fff';ctx.fillText('클랜   '+(Clan.info()?.tag||''),cc.x+65,cc.y+37);
    ctx.fillText('›',cc.x+cc.w-32,cc.y+36);
    ctx.restore();
  }
  drawHubMenu();
  drawPresenceWidget();
  drawGodButton();
  drawXmasChip();
  drawFxChip();
  drawChipFocus();
  if (xmas) {
    if (menuDecor()) drawSnow(26, 0.5, 52, 500);
    ctx.fillStyle = 'rgba(10,11,36,0.85)'; rr(146, 802, 400, 26, 13); ctx.fill(); // 눈 위에서도 안내 글이 보이게
  }
  ctx.textAlign = 'center'; ctx.font = `bold 17px ${FONT}`;
  ctx.globalAlpha = menuDecor() ? 0.6 + 0.4 * Math.sin(G.time * 3.5) : 1; ctx.fillStyle = '#fff';
  ctx.fillText(IS_TOUCH ? '원하는 메뉴를 터치하세요' : '↑↓ 선택  ·  Enter 시작  ·  마우스 클릭 가능', 346, 820);
  ctx.globalAlpha = 1;
}
