'use strict';

/* ============================================================
   v6 확장: 카드 등급 · 거래 · 돌발 규칙 · 유령의 복수 · 연출
   ============================================================ */

/* ---------------------------- 1. 카드 등급 ---------------------------- */
const RARITY = {
  common: { name: '일반', color: '#b0bec5', stars: 1, weight: 32 },
  rare: { name: '희귀', color: '#40c4ff', stars: 2, weight: 28 },
  epic: { name: '영웅', color: '#e040fb', stars: 3, weight: 20 },
  legend: { name: '전설', color: '#ffca28', stars: 4, weight: 20 },
  mythic: { name: '신화', color: '#ffffff', stars: 5, weight: 0 } // 선택창 슬롯마다 1% (drawChoices) · 일반 뽑기에는 안 섞임
};
const RARITY_LIST = {
  mythic: ['line', 'clock', 'void'],
  common: ['bouncer', 'giant', 'heavy', 'bee', 'firework', 'banana', 'chicken', 'snowball', 'linebomb', 'popcorn'],
  rare: ['cluster', 'poison', 'armor', 'knockback', 'meteor', 'sawblade', 'chainbomb', 'echo', 'carpet', 'tesla', 'pinball', 'sticker', 'hallabong', 'smoke'],
  epic: ['airstrike', 'homing', 'burst', 'blackhole', 'glass', 'leech', 'phoenix', 'volcano', 'lightning', 'buckshot', 'jackpot', 'mirror', 'hammer', 'train', 'reaper', 'pineapple', 'supernova', 'crescendo', 'laserwire', 'prism', 'timestop', 'spiral', 'thief', 'bounty', 'gamble'],
  legend: ['nuke', 'satellite', 'dragon', 'angel', 'starfall', 'whale', 'excalibur', 'titan', 'jets', 'thor', 'eruption', 'missiles', 'finale', 'tiger', 'shark', 'circle8', 'kibeam', 'kraken', 'trident', 'eclipse', 'trex', 'santa']
};
// 원격 설정으로 카드를 꺼도 원래 등급을 알 수 있게 전체 목록을 따로 보관
const FULL_RARITY = Object.fromEntries(Object.entries(RARITY_LIST).map(([k, list]) => [k, list.slice()]));
const rarityOf = id => Object.keys(FULL_RARITY).find(k => FULL_RARITY[k].includes(id)) || 'common';

/* ---------------------------- 2. 선택지 & 악마의 거래 ---------------------------- */
const DEAL_COSTS = {
  hp: { text: '체력 -25%', apply() {} }, // 라운드 체력에서 차감 (getRoundMaxHp)
  dmg: { text: '공격력 -18%', apply(s) { s.damage *= 0.82; } },
  fuel: { text: '이동 연료 -55%', apply(s) { s.maxFuel = Math.round(s.maxFuel * 0.45); } }
};
const DEAL_CHANCE = 0.05;
// 선택창에 전설이 1장 섞일 확률 (악마의 거래·보장까지 합치면 약 20%)
const LEGEND_SCREEN_CHANCE = 0.12;
const LEGEND_AGAIN_BONUS = 0.1; // 가진 전설(1장)이 다시 나올 추가 확률
const MYTHIC_CHANCE = { line: 0.00045, clock: 0.00314, void: 0.00314 }; // 카드 1장당 신화 등장 확률 (합 약 0.67% → 선택창 한 번(3장)에 약 2%)
const LEGEND_PITY = 8; // 전설이 없는 선택창이 이만큼 이어지면 다음에 1장 보장

// 패배자 컴백 보너스 확률 (합계 100)
const COMEBACK_WEIGHTS = { common: 16, rare: 36, epic: 28, legend: 20 };

// 이미 가진 카드는 같은 등급 안에서 더 잘 나옴 (3성 노리기)
const OWNED_WEIGHT = { common: 4, rare: 3.2, epic: 1.8, legend: 1 };

// 신 모드: 내 카드(1번 탱크)에만 적용되는 등장 확률 조정
const devRates = p => (p && p.id === 0 && godOn() && !(Net.active && !Net.isHost)) ? Profile.god.rates : null;
const devMul = (p, id) => { const r = devRates(p); return r && r.cards[id] != null ? r.cards[id] : 1; };
const mythicMul = p => { const r = devRates(p); return r && r.mythic != null ? r.mythic : 1; }; // 신화 등급 배율 (신 모드)
const legendChance = p => { const r = devRates(p); return r && r.legend != null ? r.legend / 100 : LEGEND_SCREEN_CHANCE; };
// 신 모드 테스트 도구: 시작 카드·체력 배수 (로컬/AI 대전의 1번 탱크에만)
const devTools = p => (p && p.id === 0 && godOn() && !Net.active) ? Profile.god : null;
const devHpMul = p => { const g = devTools(p); return g ? g.hpMul : 1; };
function applyDevStart() {
  const p = players[0], g = devTools(p);
  if (!g || !g.startCards.length) return;
  p.cards = g.startCards.filter(id => cardEligible(id, p));
  p.stats = buildStats(p);
}
// 해금 카드는 전체 도감에 유지하고, 실제로 카드를 받을 사람의 추첨에서만 거른다.
function cardEligible(id, p) {
  if (!CARD_DEFS[id]?.passLevel) return true;
  if (!p || G.challenge || isAi(p)) return false;
  return Net.active ? p.unlockedCards?.includes(id) === true : p.id === 0 && passLevel() >= CARD_DEFS[id].passLevel;
}

function rollCard(exclude, boost = false, allowLegend = false, owned = {}, player = null) {
  const favs = player ? favsOf(player) : [];
  const entries = Object.keys(RARITY)
    .filter(k => k !== 'mythic' && (k !== 'legend' || allowLegend))
    .map(k => { const t = devRates(player); return [k, t && t.tier[k] != null ? t.tier[k] : boost ? COMEBACK_WEIGHTS[k] : RARITY[k].weight]; });
  if (!entries.some(e => e[1] > 0)) entries.forEach(e => { e[1] = 1; });
  let roll = RNG.next() * entries.reduce((sum, e) => sum + e[1], 0), tier = 'common';
  for (const [k, weight] of entries) {
    if (roll < weight) { tier = k; break; }
    roll -= weight;
  }
  let list = RARITY_LIST[tier].filter(id => cardEligible(id, player) && !exclude.includes(id));
  if (!list.length) list = CARD_POOL.filter(id => cardEligible(id, player) && !exclude.includes(id) && rarityOf(id) !== 'legend' && rarityOf(id) !== 'mythic');
  const weights = list.map(id => {
    const base = owned[id] ? OWNED_WEIGHT[rarityOf(id)] : 1;
    return (favs.includes(id) ? Math.max(base * 1.15, player.favW || FAV_WEIGHT) : base) * devMul(player, id);
  });
  if (!weights.some(w => w > 0)) weights.fill(1);
  let pick = RNG.next() * weights.reduce((sum, w) => sum + w, 0);
  for (let i = 0; i < list.length; i++) {
    pick -= weights[i];
    if (pick < 0) return list[i];
  }
  return list[list.length - 1];
}

// 신 모드에서 카드별 배수를 건드렸을 때: 등급 단계 없이 카드 하나하나의 가중치로 직접 뽑음
// (전설 100 · 나머지 0 이면 선택창 3장이 모두 전설, 전설 2장 이상도 허용)
function devPoolChoices(p, boost, dr, maxed) {
  const count = boost ? 4 : 3, choices = [], have = countCards(p);
  const pool = ['common', 'rare', 'epic', 'legend'].flatMap(k => RARITY_LIST[k].map(id => [id, (boost ? COMEBACK_WEIGHTS[k] : (dr.tier[k] != null && k !== 'legend' ? dr.tier[k] : RARITY[k].weight)) / RARITY_LIST[k].length]));
  while (choices.length < count) {
    const list = pool.filter(([id]) => cardEligible(id, p) && !choices.includes(id) && !maxed.includes(id));
    if (!list.length) break;
    const w = list.map(([id, base]) => base * (have[id] ? OWNED_WEIGHT[rarityOf(id)] : 1) * devMul(p, id));
    if (!w.some(x => x > 0)) w.fill(1);
    let pick = RNG.next() * w.reduce((a, b) => a + b, 0), k = 0;
    for (; k < list.length - 1; k++) { pick -= w[k]; if (pick < 0) break; }
    choices.push(list[k][0]);
  }
  rollMythics(p, choices, count);
  p.legendDry = choices.some(id => rarityOf(id) === 'legend') ? 0 : p.legendDry + 1;
  return { choices, deal: null };
}

// 신화: 슬롯마다 한 번 굴려서 선 0.1% · 시계 0.7% · 공백 0.7% · 이미 가졌거나 선택창에 있으면 안 나옴
function rollMythics(p, choices, count) {
  const ownedM = countCards(p);
  for (let i = 0; i < count; i++) {
    let roll = RNG.next();
    for (const id of RARITY_LIST.mythic) {
      const pr = Math.min(1, (MYTHIC_CHANCE[id] || 0) * mythicMul(p) * devMul(p, id));
      if (roll < pr) { if (!ownedM[id] && !choices.includes(id)) choices[i] = id; break; }
      roll -= pr;
    }
  }
}

function drawChoices(p, boost = false) {
  const choices = [], maxed = maxedCards(p);
  const count = boost ? 4 : 3;
  if (G.exp?.phase === 'reward' && G.exp.type === 'elite' && G.cardQueue.length === 1) {
    const owned = countCards(p);
    const upgrades = Object.keys(owned).filter(id => owned[id] === 2 && !disabledCards.includes(id));
    if (upgrades.length) choices.push(upgrades[Math.floor(RNG.next() * upgrades.length)]);
  }
  if (G.exp && G.expPack) { // 원정 모드: 특정 등급 카드 팩 (해당 등급에서만 뽑음)
    const k = G.expPack; G.expPack = null;
    const pool = RARITY_LIST[k].filter(id => cardEligible(id, p) && id !== 'thief' && !maxed.includes(id) && !disabledCards.includes(id));
    const picks = [];
    while (picks.length < count && pool.length) picks.push(pool.splice((RNG.next() * pool.length) | 0, 1)[0]);
    if (picks.length) return { choices: picks, deal: null };
  }
  if (G.adminNext && G.adminNext.length && godOn() && !Net.active) { // 관리자 패널: 다음 선택창 지정
    const fixed = G.adminNext.filter(id => CARD_DEFS[id] && cardEligible(id, p)).slice(0, count);
    while (fixed.length < count) fixed.push(rollCard([...fixed, ...maxed], boost, false, countCards(p), p));
    if (!G.adminKeep) G.adminNext = null;
    return { choices: fixed, deal: null };
  }
  const dr = devRates(p);
  if (dr && Object.keys(dr.cards).length) return devPoolChoices(p, boost, dr, maxed);
  // 선택창 하나에 전설은 최대 1장
  const hasLegend = () => choices.some(id => rarityOf(id) === 'legend');
  while (choices.length < count) choices.push(rollCard([...choices, ...maxed], boost, false, countCards(p), p));
  // 전술 교본: 시작 선택창의 일반 카드가 절반 확률로 희귀 카드가 됨
  if (G.round === 0 && coresActive(p) && p.core === 'manual') {
    choices.forEach((id, i) => {
      const pool = RARITY_LIST.rare.filter(r => !choices.includes(r));
      if (rarityOf(id) === 'common' && pool.length && RNG.next() < 0.5) choices[i] = pickFav(pool, p);
    });
  }
  const legends = () => RARITY_LIST.legend.filter(id => cardEligible(id, p) && !choices.includes(id) && !maxed.includes(id));
  if (RNG.next() < legendChance(p) && legends().length) {
    const pool = legends();
    choices[(RNG.next() * count) | 0] = pickFav(pool, p);
  }
  let deal = null;
  if (!hasLegend() && G.round >= 2 && RNG.next() < DEAL_CHANCE && legends().length) {
    const index = (RNG.next() * count) | 0, pool = legends();
    choices[index] = pickFav(pool, p);
    const costs = Object.keys(DEAL_COSTS);
    deal = { index, cost: costs[(RNG.next() * costs.length) | 0] };
  }
  G.pity = false;
  if (!hasLegend() && p.legendDry >= LEGEND_PITY && legends().length) {
    const pool = legends();
    choices[(RNG.next() * count) | 0] = pickFav(pool, p);
    G.pity = true;
  }
  // 처음 얻은 전설은 다시 나올 확률이 +10%p 높아 2성 찍기 쉬움
  if (!hasLegend()) {
    const have = countCards(p), again = RARITY_LIST.legend.filter(id => cardEligible(id, p) && have[id] === 1 && !choices.includes(id));
    if (again.length && RNG.next() < LEGEND_AGAIN_BONUS) {
      choices[(RNG.next() * count) | 0] = again[(RNG.next() * again.length) | 0];
    }
  }
  rollMythics(p, choices, count);
  p.legendDry = hasLegend() ? 0 : p.legendDry + 1;
  return { choices, deal };
}

function buildStats(p) {
  if (G.classic) return computeStats([]);
  const s = computeStats(p.cards);
  applyAwaken(s, p.cards);
  applyCore(s, p);
  applyUpgrades(s, p);
  for (const d of p.deals) DEAL_COSTS[d].apply(s);
  return s;
}

/* ---------------------------- 3. 돌발 규칙 (2라운드마다) ---------------------------- */
const RULE_DEFS = {
  lowgrav: { icon: '🌙', name: '저중력', desc: '모든 것이 둥실둥실', color: '#b39ddb' },
  gale: { icon: '🌪️', name: '태풍 경보', desc: '바람의 영향 2.4배', color: '#80deea' },
  double: { icon: '🔫', name: '더블샷', desc: '모두 +1발 (한 발 피해 -35%)', color: '#ffab40' },
  giant: { icon: '🐘', name: '거대 탱크', desc: '모든 탱크가 커짐', color: '#a1887f' },
  tiny: { icon: '🐜', name: '꼬마 탱크', desc: '모든 탱크가 작아짐', color: '#aed581' },
  bouncy: { icon: '🏀', name: '통통 월드', desc: '모든 포탄이 한 번 튕김', color: '#ff7043' },
  boom: { icon: '💥', name: '대폭발의 날', desc: '폭발 범위 +40%', color: '#ff5252' },
  arena: { icon: '🏟️', name: '밀폐형 아레나', desc: '포탄이 벽과 천장에 3번까지 튕김', color: '#18ffff' }
};

function pickRule(round) {
  if (G.classic) return null;
  if (round % 2 !== 0) return null;
  const ids = Object.keys(RULE_DEFS);
  return ids[(RNG.next() * ids.length) | 0];
}

// 바이옴(달)과 돌발 규칙(저중력)을 함께 반영
function updateGravity() {
  const biome = BIOME_DEFS[G.biome] || BIOME_DEFS.grass;
  G.gravity = GRAVITY * Math.max(0.38, (biome.gravMult || 1) * (G.rule === 'lowgrav' ? 0.55 : 1));
}

function applyRule(rule) {
  G.rule = RULE_DEFS[rule] ? rule : null;
  updateGravity();
  G.windAccel = WIND_ACCEL * (G.rule === 'gale' ? 2.4 : 1);
  for (const p of players) {
    const s = buildStats(p);
    if (G.rule === 'double') { s.shots += 1; s.damage *= 0.65; }
    if (G.rule === 'giant') s.tankScale *= 1.4;
    if (G.rule === 'tiny') s.tankScale *= 0.7;
    if (G.rule === 'boom') s.blastRadius *= 1.4;
    p.stats = s;
  }
}

/* ---------------------------- 4. 유령의 복수 ---------------------------- */
function getNextTurn(cur) {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (cur + step) % n;
    // 4인전에서는 파괴된 플레이어도 유령 차례를 가짐
    if (players[idx] && (players[idx].alive || n > 2)) return idx;
  }
  return cur;
}

function ghostFire(p, x, kind, fromRemote = false) {
  if (!fromRemote) {
    const fireSeed = (Date.now() ^ ((Math.random() * 0xFFFFFFFF) >>> 0)) >>> 0;
    RNG.setSeed(fireSeed);
    if (Net.active && !Net.isHost) {
      Net.fireSeq++;
      Net.sendFireReliable({ type: 'fire', seq: Net.fireSeq, fireSeed, id: p.id, ghost: { x, kind } });
      G.ghost = false;
      setState('resolving');
      return;
    }
  }
  if (kind === 'heal') {
    G.fields.push({ type: 'healbox', x, y: -30, owner: p, t: 0 });
  } else {
    G.shells.push(makeShell(p, x, -20, 0, 430, { damage: 20, radius: 44, child: true, ghost: true, apex: true, r: 8, icon: '💣', bouncesLeft: 0 }));
  }
  Sfx.portal();
  G.ghost = false;
  G.resolveT = 0; G.settleT = 0;
  setState('resolving');
}

function landHealBox(f) {
  const owner = f.owner;
  for (const p of players) {
    if (!p.alive || Math.abs(p.x - f.x) > 95) continue;
    if (G.mode === '2v2' && p.team !== owner.team) continue;
    const heal = Math.min(p.roundMaxHp - p.hp, Math.round(p.roundMaxHp * 0.2));
    if (heal <= 0) continue;
    p.hp += heal;
    toast(p.x, p.y - 75, `💚 유령의 선물 +${heal}`, '#69f0ae');
  }
  G.rings.push({ x: f.x, y: f.y, max: 95, t: 0, life: 0.5, color: '105,240,174' });
  burst(f.x, f.y, 24, { colors: ['#69f0ae', '#fff', '#b9f6ca'], speed: 240, life: 0.7, size: 3.5, kind: 'spark' });
  Sfx.crate();
}

function updateGhostAim(p, ctrl, dt) {
  const dir = (ctrl.right ? 1 : 0) - (ctrl.left ? 1 : 0);
  G.ghostX = clamp(G.ghostX + dir * 460 * dt, 20, WW - 20);
  if (ctrl.up) G.ghostKind = 'bomb';
  if (ctrl.down) G.ghostKind = 'heal';
}

function drawGhostHUD(p) {
  const x = G.ghostX, y = Terrain.h(x), heal = G.ghostKind === 'heal';
  const col = heal ? '#69f0ae' : '#ff5252';
  ctx.save();
  ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.setLineDash([9, 9]); ctx.lineDashOffset = -G.time * 40;
  ctx.beginPath(); ctx.moveTo(x, 190); ctx.lineTo(x, y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath(); ctx.ellipse(x, y, heal ? 95 : 44, 11, 0, 0, TAU); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.font = `46px ${FONT}`; ctx.fillText('👻', x, 175 + Math.sin(G.time * 4) * 6);
  ctx.font = `bold 18px ${FONT}`; ctx.fillStyle = col;
  ctx.fillText(`${p.name} 유령의 복수: ${heal ? '💚 회복 상자' : '💣 원혼 폭탄'}`, x, 218);
  ctx.font = `14px ${FONT}`; ctx.fillStyle = '#e0e0ff';
  ctx.fillText('좌우: 위치 · 위: 폭탄 · 아래: 회복 · 발사키: 투하', x, 240);
  ctx.restore();
}

/* ---------------------------- 5. 연출: 핵폭발 / 슬로모션 ---------------------------- */
function makeLayer(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

let mushroomSprite = null;
function getMushroom() {
  if (mushroomSprite) return mushroomSprite;
  const [cv, x] = makeLayer(600, 640);
  const rnd = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
  const puff = (px, py, r, inner, outer) => {
    const g = x.createRadialGradient(px - r * 0.15, py - r * 0.25, r * 0.08, px, py, r);
    g.addColorStop(0, inner); g.addColorStop(0.6, outer); g.addColorStop(1, 'rgba(40,15,8,0)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, TAU); x.fill();
  };
  // 바닥 먼지 고리
  for (let i = -6; i <= 6; i++) puff(300 + i * 42, 612 - (6 - Math.abs(i)) * 4, 50 + rnd(i + 20) * 14, 'rgba(200,140,85,0.85)', 'rgba(95,60,40,0.7)');
  // 기둥: 아래는 어둡고 위는 뜨겁게, 소용돌이 퍼프
  for (let i = 0; i < 24; i++) {
    const k = i / 23, py = 600 - i * 17;
    const sway = Math.sin(i * 0.8) * 14 * (1 - k * 0.4);
    const r = 46 - Math.sin(k * Math.PI) * 14 + rnd(i) * 8;
    puff(300 + sway - 14, py, r, `rgba(${200 + k * 55 | 0},${110 + k * 90 | 0},${50 + k * 30 | 0},0.95)`, 'rgba(90,35,18,0.85)');
    puff(300 + sway + 16, py + 6, r * 0.8, `rgba(${180 + k * 60 | 0},${95 + k * 80 | 0},${40 + k * 20 | 0},0.9)`, 'rgba(70,28,14,0.8)');
  }
  // 갓 아래쪽 어두운 그림자 (응결 링)
  x.save(); x.globalAlpha = 0.55; x.fillStyle = 'rgba(60,25,15,1)';
  x.beginPath(); x.ellipse(300, 250, 170, 38, 0, 0, TAU); x.fill(); x.restore();
  // 버섯 갓: 도넛(토러스) 형태로 말려 올라가는 모양
  for (let i = 0; i < 34; i++) {
    const a = i / 34 * TAU, rx = 168, ry = 64;
    const px = 300 + Math.cos(a) * rx, py = 196 + Math.sin(a) * ry;
    const lit = 0.5 + 0.5 * Math.sin(a - 1.0); // 위쪽이 더 밝음
    puff(px, py, 70 + rnd(i + 50) * 22, `rgba(255,${150 + lit * 70 | 0},${50 + lit * 40 | 0},0.95)`, `rgba(${120 + lit * 40 | 0},40,22,0.88)`);
  }
  // 안쪽 구름 덩어리
  for (let i = 0; i < 10; i++) puff(300 + (rnd(i + 90) - 0.5) * 170, 176 + (rnd(i + 120) - 0.5) * 40, 62 + rnd(i) * 26, 'rgba(255,225,140,0.95)', 'rgba(255,120,30,0.8)');
  // 뜨거운 코어
  puff(300, 180, 150, 'rgba(255,252,215,1)', 'rgba(255,150,40,0.85)');
  puff(300, 190, 78, 'rgba(255,255,255,1)', 'rgba(255,215,110,0.75)');
  // 갓 가장자리 하이라이트 (위쪽 호)
  x.save(); x.strokeStyle = 'rgba(255,235,170,0.35)'; x.lineWidth = 6; x.lineCap = 'round';
  x.beginPath(); x.ellipse(300, 196, 160, 58, 0, Math.PI * 1.15, Math.PI * 1.85); x.stroke(); x.restore();
  // 기둥 가장자리 그림자 선
  x.save(); x.strokeStyle = 'rgba(50,20,10,0.35)'; x.lineWidth = 5;
  for (const sd of [-1, 1]) { x.beginPath(); x.moveTo(300 + sd * 44, 590); x.bezierCurveTo(300 + sd * 30, 500, 300 + sd * 40, 440, 300 + sd * 36, 340); x.stroke(); }
  x.restore();
  mushroomSprite = cv;
  return cv;
}

function startNukeFx(x, y, scale = 1) {
  if (G.nukeFx && G.nukeFx.scale > scale) return;
  G.nukeFx = { x, y, scale, t: 0, dur: scale >= 1 ? 4.6 : 1.8 };
}

function drawNukeFx() {
  const n = G.nukeFx;
  if (!n) return;
  const t = n.t, big = n.scale >= 1, out = clamp((n.dur - t) / 0.9, 0, 1);
  const at = toScreen(n.x, n.y);
  ctx.save();
  if (big) { // 붉게 타는 하늘
    ctx.globalAlpha = 0.38 * out; ctx.fillStyle = '#ff5a00'; ctx.fillRect(0, 0, W, H);
  }
  // 충격파 (이중 링)
  for (let k = 0; k < 2; k++) {
    const rt = t - k * 0.22;
    if (rt <= 0 || rt > 1.3) continue;
    ctx.globalAlpha = 1 - rt / 1.3;
    ctx.strokeStyle = k ? '#ffb74d' : '#ffffff'; ctx.lineWidth = (28 - rt * 18) * n.scale;
    ctx.beginPath(); ctx.arc(at.x, at.y, rt * 1500 * n.scale, 0, TAU); ctx.stroke();
  }
  // 초기 화구 + 지면 충격 돔
  if (t < 0.9) {
    const ft = t / 0.9, fr = (60 + ft * 230) * n.scale;
    const fg = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, fr);
    fg.addColorStop(0, 'rgba(255,255,240,1)'); fg.addColorStop(0.45, 'rgba(255,190,70,0.85)'); fg.addColorStop(1, 'rgba(255,80,0,0)');
    ctx.globalAlpha = (1 - ft) * 0.95; ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(at.x, at.y, fr, 0, TAU); ctx.fill();
  }
  if (t < 1.6) { // 지면을 훑는 먼지 충격파
    const dt = t / 1.6, dw = dt * 900 * n.scale;
    ctx.globalAlpha = (1 - dt) * 0.5; ctx.fillStyle = '#c9a074';
    ctx.beginPath(); ctx.ellipse(at.x, at.y + 30 * n.scale, dw, 26 * n.scale * (1 - dt * 0.5), 0, 0, TAU); ctx.fill();
  }
  // 버섯구름
  const rise = 1 - (1 - clamp(t / 2.2, 0, 1)) ** 3;
  const sw = 600 * n.scale * (0.35 + 0.75 * rise), sh = 640 * n.scale * (0.2 + 0.9 * rise);
  ctx.globalAlpha = clamp((t - 0.12) * 4, 0, 1) * out;
  const base = Math.min(H - 20, at.y + 45 * n.scale);
  ctx.drawImage(getMushroom(), at.x - sw / 2, base - sh, sw, sh);
  // 떠오르는 불씨
  if (t > 0.3) {
    const ne = fxN(big ? 22 : 8);
    ctx.globalAlpha = 0.85 * out; ctx.fillStyle = '#ffcc66';
    for (let i = 0; i < ne; i++) {
      const lf = (t * 0.6 + hash01(i * 7)) % 1, ang = hash01(i * 13 + 1) * TAU;
      const ex = at.x + Math.cos(ang) * (60 + lf * 260) * n.scale, ey = base - (40 + lf * 520) * n.scale * (0.5 + hash01(i + 5) * 0.6);
      ctx.fillRect(ex, ey, 3, 3);
    }
  }
  // 섬광
  const flash = big ? (t < 0.45 ? 1 : Math.max(0, 1 - (t - 0.45) / 1.1)) : Math.max(0, 0.55 - t * 2);
  if (flash > 0) { ctx.globalAlpha = flash; ctx.fillStyle = '#fffdf2'; ctx.fillRect(0, 0, W, H); }
  ctx.restore();
}

// 핵탄두 비행 중 경고 화면
function drawNukeWarning() {
  if (!G.shells.some(s => s.isDrawNuke)) return;
  const a = 0.35 + 0.3 * Math.sin(G.time * 12);
  ctx.save();
  ctx.globalAlpha = a; ctx.strokeStyle = '#ff1744'; ctx.lineWidth = 34; ctx.strokeRect(0, 0, W, H);
  ctx.globalAlpha = 0.9; ctx.textAlign = 'center'; ctx.font = `900 38px ${FONT}`;
  ctx.fillStyle = '#ffea00'; ctx.fillText('☢️  핵탄두 접근 중  ☢️', W / 2, 170);
  ctx.restore();
}

// 라운드를 끝내는 결정타: 확대 + 슬로모션
function startFinisher(p) {
  if (G.slowmo > 0 || G.nukeFx || !checkRoundOver()) return;
  G.slowmo = 1.7;
  G.focus = { x: p.x, y: p.y - 20 };
  kcStart(p);
}

function drawFinisher() {
  if (G.slowmo <= 0) return;
  const el = 1.7 - G.slowmo, k = Math.min(1, el / 0.2, G.slowmo / 0.3);
  ctx.save();
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, 90 * k); ctx.fillRect(0, H - 90 * k, W, 90 * k);
  const sc = 1 + 2.2 * Math.max(0, 1 - el / 0.22);
  ctx.globalAlpha = k; ctx.translate(W / 2, 250); ctx.rotate(-0.07); ctx.scale(sc, sc);
  ctx.textAlign = 'center'; ctx.font = `italic 900 150px ${FONT}`; ctx.lineJoin = 'round';
  ctx.lineWidth = 18; ctx.strokeStyle = '#1a0008'; ctx.strokeText('K.O.!', 0, 0);
  ctx.fillStyle = '#ff1744'; ctx.fillText('K.O.!', 4, 4);
  ctx.fillStyle = '#ffea00'; ctx.fillText('K.O.!', 0, 0);
  ctx.restore();
}

/* ---------------------------- 6. 승리 연출 ---------------------------- */
const CONFETTI = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff', '#e040fb', '#ffffff'];

// 입자 배열 없이 시간으로 위치를 계산 (메모리 할당 없음)
function drawConfetti(count, t) {
  for (let c = 0; c < CONFETTI.length; c++) {
    ctx.fillStyle = CONFETTI[c];
    for (let i = c; i < count; i += CONFETTI.length) {
      const speed = 150 + (i * 37) % 190;
      const y = ((i * 211) % H) + t * speed - H;
      if (y < -20) continue;
      const x = (i * 397) % W + Math.sin(t * 2.4 + i) * 34;
      const w = 6 + (i % 4) * 2;
      ctx.fillRect(x, y % (H + 40), w * Math.abs(Math.sin(t * 6 + i)) + 1, w * 1.5);
    }
  }
}

let rayLayer = null;
function getRays() {
  if (rayLayer) return rayLayer;
  const [cv, x] = makeLayer(1000, 1000);
  x.translate(500, 500);
  const g = x.createRadialGradient(0, 0, 40, 0, 0, 500);
  g.addColorStop(0, 'rgba(255,225,120,0.55)'); g.addColorStop(1, 'rgba(255,225,120,0)');
  x.fillStyle = g;
  for (let k = 0; k < 18; k++) {
    x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 500, k * TAU / 18, k * TAU / 18 + TAU / 36); x.closePath(); x.fill();
  }
  rayLayer = cv;
  return cv;
}

function drawRays(cx, cy, size, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha; ctx.translate(cx, cy); ctx.rotate(G.time * 0.25);
  ctx.drawImage(getRays(), -size / 2, -size / 2, size, size);
  ctx.restore();
}

function winnerInfo() {
  if (G.mode === '2v2') {
    return G.winner === 0 ? { name: '블루팀', color: '#4fc3f7' } : { name: '레드팀', color: '#ff8a65' };
  }
  return players[G.winner];
}

function scoreRows() {
  if (G.mode === '2v2') {
    return [
      { name: '블루팀', color: '#4fc3f7', score: G.teamScores[0], win: G.winner === 0 },
      { name: '레드팀', color: '#ff8a65', score: G.teamScores[1], win: G.winner === 1 }
    ];
  }
  return players.map((p, i) => ({ name: p.name, color: p.color, score: p.score, win: G.winner === i }));
}

function bigText(text, x, y, size, color) {
  ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  ctx.lineWidth = size * 0.17; ctx.strokeStyle = 'rgba(8,6,24,0.9)'; ctx.strokeText(text, x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillText(text, x, y + size * 0.07);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}

function drawRoundResult() {
  const t = G.stateT - 0.25; // 결정타를 잠깐 보여준 뒤 등장
  if (t < 0 || G.slowmo > 0 || G.nukeFx) return;
  const draw_ = G.winner === -1;
  const info = draw_ ? { name: '', color: '#c6ff00' } : winnerInfo();
  const k = 1 - (1 - clamp(t / 0.4, 0, 1)) ** 3;
  ctx.save();
  ctx.fillStyle = `rgba(4,5,16,${0.55 * k})`; ctx.fillRect(0, 0, W, H);
  if (!draw_) drawRays(W / 2, 390, 1300 * k, 0.55 * k);

  // 비스듬한 리본
  const off = (1 - k) * W;
  ctx.fillStyle = 'rgba(10,12,34,0.92)';
  ctx.beginPath(); ctx.moveTo(-off, 290); ctx.lineTo(W - off, 260); ctx.lineTo(W - off, 470); ctx.lineTo(-off, 500); ctx.closePath(); ctx.fill();
  ctx.fillStyle = info.color;
  ctx.beginPath(); ctx.moveTo(off, 281); ctx.lineTo(W + off, 251); ctx.lineTo(W + off, 262); ctx.lineTo(off, 292); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(off, 498); ctx.lineTo(W + off, 468); ctx.lineTo(W + off, 479); ctx.lineTo(off, 509); ctx.closePath(); ctx.fill();

  const pop = 1 + 0.6 * Math.max(0, 1 - t / 0.3);
  ctx.translate(W / 2, 390); ctx.scale(pop, pop); ctx.translate(-W / 2, -390);
  ctx.globalAlpha = k;
  bigText(draw_ ? '무승부!' : `${info.name} 승리!`, W / 2, 400, 104, info.color);
  ctx.font = `bold 24px ${FONT}`; ctx.fillStyle = '#fff';
  ctx.fillText(draw_ ? '전원 카드 1장씩 선택' : `ROUND ${G.round} WIN`, W / 2, 454);
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const rows = scoreRows(), cw = 300, x0 = W / 2 - rows.length * cw / 2;
  rows.forEach((r, i) => {
    const cx = x0 + i * cw + cw / 2;
    ctx.font = `900 26px ${FONT}`; ctx.fillStyle = r.color; ctx.fillText(r.name, cx, 570);
    for (let s = 0; s < WINS_TO_MATCH; s++) {
      const fresh = r.win && s === r.score - 1;
      const rad = fresh ? 13 + 14 * Math.max(0, 1 - (t - 0.5) / 0.35) * (t > 0.5 ? 1 : 0) : 12;
      const on = s < r.score && (!fresh || t > 0.5);
      ctx.fillStyle = on ? '#ffd54f' : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(cx + (s - (WINS_TO_MATCH - 1) / 2) * 38, 612, rad, 0, TAU); ctx.fill();
    }
  });
  if (!draw_) drawConfetti(90, t);
  ctx.restore();
}

function drawMatchOver() {
  const t = G.stateT, w = winnerInfo();
  ctx.save();
  ctx.fillStyle = 'rgba(4,5,16,0.88)'; ctx.fillRect(0, 0, W, H);
  drawRays(W / 2, 330, 1700, 0.8);

  // 불꽃놀이
  for (let f = 0; f < 5; f++) {
    const cycle = (t + f * 0.47) % 1.9, round = Math.floor((t + f * 0.47) / 1.9);
    if (cycle > 1.2) continue;
    const fx = 180 + ((f * 613 + round * 331) % (W - 360)), fy = 120 + ((f * 257 + round * 149) % 330);
    const rad = 170 * (1 - (1 - cycle / 1.2) ** 3);
    ctx.globalAlpha = 1 - cycle / 1.2; ctx.fillStyle = CONFETTI[(f + round) % 5];
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * TAU, rr_ = rad * (i % 2 ? 1 : 0.65);
      ctx.fillRect(fx + Math.cos(a) * rr_ - 3, fy + Math.sin(a) * rr_ + cycle * cycle * 55 - 3, 6, 6);
    }
  }
  ctx.globalAlpha = 1;

  const k = 1 - (1 - clamp(t / 0.6, 0, 1)) ** 3;
  ctx.textAlign = 'center';
  ctx.font = `${Math.round(150 * k) + 1}px ${FONT}`; ctx.fillStyle = '#fff';
  ctx.fillText('🏆', W / 2, 270 + Math.sin(G.time * 2.5) * 8);
  bigText('CHAMPION', W / 2, 350, 40, '#ffd54f');
  const pulse = 1 + Math.sin(G.time * 4) * 0.025;
  ctx.save(); ctx.translate(W / 2, 470); ctx.scale(k * pulse + 0.001, k * pulse + 0.001);
  bigText(`${w.name} 최종 우승!`, 0, 0, 100, w.color);
  ctx.restore();
  const score = scoreRows().map(r => `${r.name} ${r.score}승`).join('   |   ');
  ctx.font = `bold 30px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(score, W / 2, 550);
  const champs = G.mode === '2v2' ? players.filter(p => p.team === G.winner) : [players[G.winner]];
  champs.forEach((p, i) => {
    ctx.font = `32px ${FONT}`; ctx.fillStyle = '#fff';
    ctx.fillText(`${p.name}  ${p.cards.slice(-14).map(id => CARD_DEFS[id].icon).join(' ')}`, W / 2, 620 + i * 48);
  });
  drawConfetti(180, t);
  if (t > 1) drawMatchOverButtons();
  ctx.restore();
}
