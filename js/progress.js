'use strict';

/* ============================================================
   성장 요소: XP·레벨 · 계급장 · 전술 코어 · 카드 도감 · 선호덱 · 전적·칭호 · 신 모드
   (profile.js 가 저장 데이터를 읽을 때 쓰므로 profile.js 보다 먼저 불러옴)
   ============================================================ */

/* ---------------------------- 1. 레벨 & 계급장 ---------------------------- */
const MAX_LEVEL = 200;
// 신 모드 기능은 '개발자 코드' + '관리자 로그인' 둘 다 있어야 켜짐 (로그인은 서버가 확인)
function godOn() { try { return !!Profile.dev && adminOn(); } catch (e) { return false; } }
// 레벨업에 필요한 XP: 처음엔 금방 오르고, Lv.19부터는 500으로 고정 (Lv.15 = 약 20판)
const xpNeed = level => Math.min(500, 150 + 20 * (level - 1));
function xpForLevel(level) {
  let sum = 0;
  for (let l = 1; l < clamp(level, 1, MAX_LEVEL); l++) sum += xpNeed(l);
  return sum;
}
function levelInfo(xp) {
  let level = 1, rest = Math.max(0, xp);
  while (level < MAX_LEVEL && rest >= xpNeed(level)) { rest -= xpNeed(level); level++; }
  return { level, into: level >= MAX_LEVEL ? 0 : rest, need: level >= MAX_LEVEL ? 0 : xpNeed(level) };
}
const myLevel = () => levelInfo(Profile.xp).level;

const RANKS = [
  { min: 1, name: '철제', color: '#90a4ae', dark: '#37474f' },
  { min: 5, name: '청동', color: '#d7894a', dark: '#5d3315' },
  { min: 10, name: '은빛', color: '#eceff1', dark: '#607d8b' },
  { min: 15, name: '황금 불꽃', color: '#ffc400', dark: '#7a4b00', flame: ['#ff3d00', '#ffb300'] },
  { min: 30, name: '에메랄드', color: '#00e676', dark: '#00512a', flame: ['#00c853', '#b9f6ca'] },
  { min: 50, name: '다이아', color: '#18ffff', dark: '#005b66', flame: ['#00b0ff', '#e0ffff'] },
  { min: 75, name: '마왕 자수정', color: '#e040fb', dark: '#4a0063', flame: ['#6200ea', '#ff80ab'] },
  { min: 100, name: '신화', color: '#ffffff', dark: '#2a0b3d', flame: ['#ff1744', '#ffea00'], rainbow: true },
  // Lv.100 이후: 후광 · 별 궤도 · 번개 · 날개와 왕관까지 점점 화려해짐
  { min: 125, name: '천상', color: '#fff3b0', dark: '#4a3800', flame: ['#ffd54f', '#ffffff'], hue: [48, 8, 2.2], fx: 'halo' },
  { min: 150, name: '나락의 군주', color: '#ff1744', dark: '#12000a', flame: ['#d50000', '#7c4dff'], hue: [345, 22, 3], fx: 'abyss' },
  { min: 175, name: '성운', color: '#80d8ff', dark: '#050a2e', flame: ['#536dfe', '#ea80fc'], hue: [245, 55, 1.4], fx: 'cosmos' },
  { min: 200, name: '태초의 신', color: '#ffffff', dark: '#1a0030', flame: ['#ff1744', '#ffea00'], rainbow: true, fx: 'omega' }
];
const rankOf = level => RANKS.filter(r => level >= r.min).pop();
const hueCol = (r, l = 62, off = 0) => `hsl(${(r.hue[0] + Math.sin(G.time * r.hue[2] + off) * r.hue[1] + 360) % 360},100%,${l}%)`;
const rankColor = r => r.rainbow ? `hsl(${(G.time * 140) % 360},100%,70%)` : r.hue ? hueCol(r, 68) : r.color;
const fxCol = (r, l, off = 0) => r.rainbow ? `hsl(${(G.time * 140 + off * 40) % 360},100%,${l}%)` : hueCol(r, l, off);
// 배지 뒤에 깔리는 효과: 빛무리 · 광선 · 날개 · 후광
function drawRankFxBack(r, x, y, s) {
  if (!r.fx) return;
  const t = G.time;
  ctx.save(); ctx.translate(x, y);
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createRadialGradient(0, 0, s * 0.3, 0, 0, s * (r.fx === 'omega' ? 2.6 : 2.0));
  g.addColorStop(0, fxCol(r, 60)); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.38 + 0.12 * Math.sin(t * 3); ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, s * 2.6, 0, 7); ctx.fill();
  ctx.globalAlpha = 1;
  if (r.fx === 'omega') {
    ctx.globalAlpha = 0.28;
    for (let i = 0; i < 14; i++) {
      const a = t * 0.5 + i * Math.PI * 2 / 14;
      ctx.fillStyle = fxCol(r, 65, i * 0.5);
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a - 0.07) * s * 3.1, Math.sin(a - 0.07) * s * 3.1);
      ctx.lineTo(Math.cos(a + 0.07) * s * 3.1, Math.sin(a + 0.07) * s * 3.1); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = 'source-over';
  if (r.fx === 'omega') { // 날개
    for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) {
      const fl = Math.sin(t * 3 + k * 0.6) * s * 0.07;
      ctx.beginPath(); ctx.moveTo(sd * s * 0.7, -s * 0.15 + k * s * 0.17);
      ctx.quadraticCurveTo(sd * s * (1.5 + k * 0.3), -s * (1.2 - k * 0.38) + fl, sd * s * (2.1 + k * 0.1), -s * (0.55 - k * 0.38) + fl);
      ctx.quadraticCurveTo(sd * s * 1.35, s * (0.05 + k * 0.12), sd * s * 0.7, s * (0.2 + k * 0.17));
      ctx.fillStyle = `hsla(${(t * 90 + k * 25) % 360},100%,${88 - k * 6}%,0.85)`; ctx.fill();
      ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = Math.max(1, s * 0.05); ctx.stroke();
    }
  }
  if (r.fx === 'halo' || r.fx === 'omega') { // 후광
    ctx.strokeStyle = fxCol(r, 78); ctx.lineWidth = Math.max(1.5, s * 0.13);
    ctx.beginPath(); ctx.ellipse(0, -s * 1.25, s * 0.82, s * 0.2, 0, 0, 7); ctx.stroke();
  }
  ctx.restore();
}
// 배지 앞에 그려지는 효과: 궤도 별 · 번개 · 왕관
function drawRankFxFront(r, x, y, s) {
  if (!r.fx) return;
  const t = G.time, n = r.fx === 'omega' ? 5 : r.fx === 'cosmos' ? 4 : 3;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const a = t * (r.fx === 'abyss' ? -1.8 : 1.3) + i * Math.PI * 2 / n;
    ctx.fillStyle = fxCol(r, 82, i);
    starShape(x + Math.cos(a) * s * 1.55, y + Math.sin(a) * s * 0.62, Math.max(2, s * 0.17), t * 2 + i);
  }
  if (r.fx === 'abyss' && Math.sin(t * 13) > 0.25) { // 번개
    ctx.strokeStyle = '#f3d1ff'; ctx.lineWidth = Math.max(1, s * 0.07); ctx.beginPath();
    for (const sd of [-1, 1]) {
      let px = x + sd * s * 0.9, py = y - s * 0.5; ctx.moveTo(px, py);
      for (let k = 1; k <= 4; k++) { px += sd * s * 0.28; py += s * 0.28 * (k % 2 ? 1.2 : -0.3) + Math.sin(t * 40 + k * sd) * s * 0.1; ctx.lineTo(px, py); }
    }
    ctx.stroke();
  }
  if (r.fx === 'omega') { // 왕관
    const cy = y - s * 1.0;
    ctx.beginPath(); ctx.moveTo(x - s * 0.6, cy);
    for (let k = 0; k < 5; k++) { ctx.lineTo(x - s * 0.6 + k * s * 0.3, cy - s * (k % 2 ? 0.28 : 0.52)); ctx.lineTo(x - s * 0.6 + (k + 0.5) * s * 0.3, cy - s * 0.1); }
    ctx.lineTo(x + s * 0.6, cy); ctx.closePath();
    ctx.fillStyle = '#ffd740'; ctx.fill(); ctx.strokeStyle = '#fff8e1'; ctx.lineWidth = Math.max(1, s * 0.05); ctx.stroke();
    ctx.fillStyle = fxCol(r, 60, 2); ctx.beginPath(); ctx.arc(x, cy - s * 0.22, s * 0.09, 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawFlames(x, y, w, r, size) {
  const n = Math.max(2, Math.round(w / 22));
  for (let i = 0; i < n; i++) {
    const fx = x + (i + 0.5) * w / n, h = size * (0.55 + 0.45 * Math.abs(Math.sin(G.time * 9 + i * 1.9)));
    ctx.fillStyle = r.rainbow ? `hsl(${(G.time * 140 + i * 36) % 360},100%,60%)` : r.hue ? hueCol(r, 55, i) : r.flame[i % 2];
    ctx.beginPath(); ctx.moveTo(fx - 5, y); ctx.quadraticCurveTo(fx - 4, y - h * 0.5, fx + Math.sin(G.time * 11 + i) * 3, y - h); ctx.quadraticCurveTo(fx + 5, y - h * 0.4, fx + 5, y); ctx.fill();
  }
}
// 방패 모양 계급장 (가운데에 레벨)
function drawRankBadge(x, y, level, size) {
  const r = rankOf(level), s = size / 2;
  drawRankFxBack(r, x, y, s);
  ctx.save();
  if (r.flame) drawFlames(x - s, y - s * 0.55, size, r, s * 1.2);
  ctx.beginPath();
  ctx.moveTo(x - s, y - s * 0.75); ctx.lineTo(x, y - s); ctx.lineTo(x + s, y - s * 0.75);
  ctx.lineTo(x + s * 0.82, y + s * 0.45); ctx.lineTo(x, y + s); ctx.lineTo(x - s * 0.82, y + s * 0.45); ctx.closePath();
  ctx.fillStyle = r.dark; ctx.fill();
  ctx.strokeStyle = rankColor(r); ctx.lineWidth = Math.max(2, size / 11); ctx.stroke();
  ctx.font = `900 ${Math.round(size * (level >= 100 ? 0.36 : 0.52))}px ${FONT}`; ctx.textAlign = 'center';
  ctx.fillStyle = '#fff'; ctx.fillText(String(level), x, y + size * 0.19);
  ctx.restore();
  drawRankFxFront(r, x, y, s);
}
// 체력바를 감싸는 계급 테두리
function drawRankFrame(p, x, y, w, h) {
  if (!p.prog) return;
  const r = rankOf(p.prog.level);
  ctx.save();
  if (r.flame) drawFlames(x + 6, y - 1, 54, r, 12);
  ctx.strokeStyle = rankColor(r); ctx.lineWidth = r.min >= 15 ? 3.5 : 2.5;
  rr(x - 3, y - 3, w + 6, h + 6, (h + 6) / 2); ctx.stroke();
  if (r.fx) for (let i = 0; i < 4; i++) { ctx.fillStyle = fxCol(r, 80, i); starShape(x + ((G.time * 0.25 + i / 4) % 1) * w, y - 3 + (i % 2) * (h + 6), 3.5, G.time * 3); }
  if (r.min >= 10) for (const ex of [x - 3, x + w + 3]) { ctx.fillStyle = rankColor(r); starShape(ex, y + h / 2, 7, r.flame ? G.time * 2 : 0); }
  ctx.restore();
}
// HUD: 계급장 + 칭호
function drawPlayerBadge(p, x, y, size, maxW) {
  if (!p.prog) return;
  drawRankBadge(x + size / 2, y, p.prog.level, size);
  const text = p.prog.titleText;
  if (!text || maxW < 60) return;
  ctx.save();
  ctx.font = `900 ${Math.round(size * 0.52)}px ${FONT}`; ctx.textAlign = 'left';
  const w = Math.min(maxW, ctx.measureText(text).width + 16);
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(x + size + 6, y - size * 0.4, w, size * 0.8, size * 0.4); ctx.fill();
  ctx.strokeStyle = rankColor(rankOf(p.prog.level)); ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = '#fff59d'; ctx.fillText(text, x + size + 14, y + size * 0.19, w - 16);
  ctx.restore();
}

/* ---------------------------- 2. 전술 코어 ---------------------------- */
// 전부 장단점이 있는 맞교환. 높은 레벨의 코어는 더 강한 게 아니라 플레이 방식이 다름
const CORES = {
  none: { lv: 1, icon: '⭕', name: '코어 없음', desc: '아무 효과 없음', apply() {} },
  light: { lv: 1, icon: '🪶', name: '경량 차체', desc: '이동 연료 +30% · 최대 체력 -5%', apply(s) { s.maxFuel = Math.round(s.maxFuel * 1.3); s.maxHp *= 0.95; } },
  plate: { lv: 1, icon: '🛡️', name: '장갑판 보강', desc: '최대 체력 +8% · 공격력 -6%', apply(s) { s.maxHp *= 1.08; s.damage *= 0.94; } },
  power: { lv: 1, icon: '💪', name: '화력 증폭', desc: '공격력 +8% · 최대 체력 -8%', apply(s) { s.damage *= 1.08; s.maxHp *= 0.92; } },
  scope: { lv: 3, icon: '🔭', name: '정밀 관측기', desc: '조준 가이드 +20% · 공격력 -5%', apply(s) { s.guideTime *= 1.2; s.damage *= 0.95; } },
  fuse: { lv: 6, icon: '🎇', name: '광역 신관', desc: '폭발 범위 +10% · 공격력 -6%', apply(s) { s.blastRadius *= 1.1; s.damage *= 0.94; } },
  comeback: { lv: 10, icon: '🔥', name: '역전의 투지', desc: '직전 라운드를 졌으면 공격력 +14% · 최대 체력 -6%', apply(s, p) { s.maxHp *= 0.94; if (p.lossStreak > 0) s.damage *= 1.14; } },
  vamp: { lv: 15, icon: '🩸', name: '흡혈 장갑', desc: '준 피해의 8% 회복 · 최대 체력 -7%', apply(s) { s.leech += 0.08; s.maxHp *= 0.93; } },
  manual: { lv: 22, icon: '📘', name: '전술 교본', desc: '리롤 +1회 · 시작 선택창의 희귀 카드 증가 · 최대 체력 -4%', apply(s) { s.maxHp *= 0.96; } },
  gambler: { lv: 30, icon: '🎲', name: '승부사', desc: '퍼펙트 피해 +45% (기본 +25%) · 퍼펙트가 아니면 -7%', apply() {} }
};
const coreUnlocked = id => !!CORES[id] && (godOn() || myLevel() >= CORES[id].lv);
const coresActive = p => G.coresOn && !G.classic && p.core && p.core !== 'none';
function applyCore(s, p) { if (coresActive(p)) CORES[p.core].apply(s, p); }
// 승부사 코어의 발사 배율
function perfectBonus(p, perfect) {
  const gambler = coresActive(p) && p.core === 'gambler';
  if (perfect) return gambler ? 1.45 : PERFECT_BONUS;
  return gambler ? 0.93 : 1;
}
const startRerolls = p => (coresActive(p) && p.core === 'manual' ? 2 : 1) + upgRerolls(p);

/* ---------------------------- 3. 칭호 ---------------------------- */
const rec = k => Profile.rec[k] || 0;
const TITLES = {
  rookie: { name: '신참 포수', desc: '한 판 끝까지 하기', goal: 1, val: () => Profile.stats.played },
  sathunter: { name: '위성 사냥꾼', desc: '정찰 위성 3번 격추', goal: 3, val: () => Profile.stats.sats },
  barrel: { name: '드럼통 연쇄폭발마', desc: '화약 드럼통 15개 터뜨리기', goal: 15, val: () => rec('barrels') },
  comeback: { name: '역전의 명수', desc: '2승 이상 뒤지다가 우승 3번', goal: 3, val: () => rec('comebacks') },
  longshot: { name: '롱 샷 테이커', desc: '롱 샷 명중 5번', goal: 5, val: () => rec('longshots') },
  perfect: { name: '퍼펙트 장인', desc: '퍼펙트 발사 30번', goal: 30, val: () => rec('perfects') },
  slayer: { name: '전장의 학살자', desc: '통산 50킬', goal: 50, val: () => rec('kills') },
  combo: { name: '팡팡 장인', desc: '한 번의 발사로 8회 명중', goal: 8, val: () => rec('bestCombo') },
  legendary: { name: '전설 수집가', desc: '전설 카드 15번 획득', goal: 15, val: () => Profile.stats.legends },
  scholar: { name: '도감 박사', desc: '모든 카드를 도감에 등록', goal: () => CARD_POOL.length, val: () => codexFound() },
  veteran: { name: '백전노장', desc: '최종 우승 20번', goal: 20, val: () => Profile.stats.wins },
  myth: { name: '살아있는 신화', desc: 'Lv.100 달성', goal: 100, val: () => myLevel() },
  god: { name: '전장의 신', desc: '신 모드 전용', goal: 1, val: () => 0, devOnly: true },
  // 랭킹 1위에게 서버가 주는 칭호 (id 가 곧 서버의 칭호 키)
  top_season: { name: '❄️ 윈터 시즌 챔피언', desc: '시즌 랭킹 1위에게 주어지는 칭호', goal: 1, val: () => 0, award: true },
  top_level: { name: '🎖️ 최강의 고수', desc: '레벨 랭킹 1위에게 주어지는 칭호', goal: 1, val: () => 0, award: true },
  top_wins: { name: '🏆 불패의 승자', desc: '최다 승리 랭킹 1위에게 주어지는 칭호', goal: 1, val: () => 0, award: true },
  top_longest: { name: '🎯 신의 저격수', desc: '최장거리 명중 랭킹 1위에게 주어지는 칭호', goal: 1, val: () => 0, award: true },
  top_combo: { name: '💥 연쇄의 제왕', desc: '최대 콤보 랭킹 1위에게 주어지는 칭호', goal: 1, val: () => 0, award: true }
};
for (const r of WINTER_REWARDS) {
  if (r.title) TITLES[r.title] = { name: r.name, desc: '크리스마스 패스', passLevel: r.level, goal: r.level, val: () => passLevel() };
}
const AWARD_IDS = Object.keys(TITLES).filter(id => TITLES[id].award);
const titleGoal = t => typeof t.goal === 'function' ? t.goal() : t.goal;
const titleUnlocked = id => TITLES[id]?.passLevel ? passLevel() >= TITLES[id].passLevel : !!TITLES[id] && (TITLES[id].award ? (Profile.awards || []).includes(id) : Profile.dev || (!TITLES[id].devOnly && TITLES[id].val() >= titleGoal(TITLES[id])));
function myTitleText() {
  if (godOn() && Profile.god.customTitle) return Profile.god.customTitle;
  return TITLES[Profile.title] ? TITLES[Profile.title].name : '';
}

/* ---------------------------- 4. 저장 데이터 검사 ---------------------------- */
const REC_LABELS = { kills: '총 킬', damage: '총 피해량', longest: '최장거리 명중(m)', longshots: '롱 샷', perfects: '퍼펙트 발사', barrels: '드럼통 폭발', comebacks: '역전 우승', bestCombo: '최대 콤보' };
const FAV_SLOTS = 2, FAV_WEIGHT = 1.8; // 선호 카드 칸은 레벨과 상관없이 모두 같음
const TITLE_MAX = 12;
const cleanTitle = v => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, TITLE_MAX);
const num = (v, lo, hi, fallback) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fallback; };
const cardIds = (list, max) => [...new Set(Array.isArray(list) ? list : [])].filter(id => typeof id === 'string' && Object.hasOwn(CARD_DEFS, id)).slice(0, max);

const MISSION_KEYS = ['kills', 'damage', 'perfects', 'longshots', 'barrels', 'combo', 'wins', 'played', 'rounds', 'sats', 'legends'];
const DAY_RE = /^\d{4}-\d\d-\d\d$/;
function cleanMissions(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const nums = o => Object.fromEntries(MISSION_KEYS.filter(k => o && Number(o[k]) > 0).map(k => [k, Math.min(99999, Math.floor(Number(o[k])))]));
  const ids = l => (Array.isArray(l) ? l.filter(k => MISSION_KEYS.includes(k)) : []).slice(0, 5);
  return {
    day: DAY_RE.test(src.day) ? src.day : '', prog: nums(src.prog), paid: ids(src.paid),
    week: DAY_RE.test(src.week) ? src.week : '', wprog: nums(src.wprog), wpaid: ids(src.wpaid)
  };
}

const PID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/;
const randomHex = bytes => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), b => b.toString(16).padStart(2, '0')).join('');
function newPid() {
  const h = randomHex(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20)}`;
}
function cleanH2h(raw) {
  const out = {};
  for (const [id, v] of Object.entries(raw && typeof raw === 'object' ? raw : {}).slice(-50)) {
    if (PID_RE.test(id) && v) out[id] = { n: String(v.n || '').slice(0, 12), w: Math.floor(num(v.w, 0, 99999, 0)), l: Math.floor(num(v.l, 0, 99999, 0)) };
  }
  return out;
}

// 신 모드 카드 등장확률 (비어 있으면 기본값)
function cleanRates(r) {
  const src = r && typeof r === 'object' ? r : {};
  const out = { tier: {}, legend: null, mythic: null, cards: {} };
  for (const k of ['common', 'rare', 'epic']) if (src.tier && Number.isFinite(Number(src.tier[k])) && src.tier[k] !== null && src.tier[k] !== '') out.tier[k] = num(src.tier[k], 0, 1000, 0);
  if (src.legend !== null && src.legend !== undefined && src.legend !== '' && Number.isFinite(Number(src.legend))) out.legend = num(src.legend, 0, 100, 0);
  if (src.mythic !== null && src.mythic !== undefined && src.mythic !== '' && Number.isFinite(Number(src.mythic))) out.mythic = num(src.mythic, 0, 1000, 1);
  if (src.cards && typeof src.cards === 'object') for (const id of Object.keys(src.cards)) {
    if (Object.hasOwn(CARD_DEFS, id) && Number.isFinite(Number(src.cards[id])) && Number(src.cards[id]) !== 1) out.cards[id] = num(src.cards[id], 0, 100, 1);
  }
  return out;
}

function cleanProgress(src, dev) {
  const rec_ = {};
  for (const k of Object.keys(REC_LABELS)) rec_[k] = Math.floor(num(src.rec && src.rec[k], 0, 9999999, 0));
  const g = (src.god && typeof src.god === 'object') ? src.god : {};
  const god = {
    xpMul: num(g.xpMul, 0, 100, 1), favSlots: Math.floor(num(g.favSlots, 0, 5, FAV_SLOTS)),
    favWeight: num(g.favWeight, 1, 10, FAV_WEIGHT), customTitle: cleanTitle(g.customTitle),
    rates: cleanRates(g.rates),
    startCards: (Array.isArray(g.startCards) ? g.startCards : []).filter(id => typeof id === 'string' && Object.hasOwn(CARD_DEFS, id)).slice(0, 30), hpMul: num(g.hpMul, 0.1, 10, 1)
  };
  const xp = Math.floor(num(src.xp, 0, 99999999, 0));
  return {
    xp, rec: rec_, god,
    codex: [...new Set(Array.isArray(src.codex) ? src.codex : [])].filter(id => typeof id === 'string' && Object.hasOwn(CARD_DEFS, id)),
    favs: cardIds(src.favs, dev ? god.favSlots : FAV_SLOTS),
    core: typeof src.core === 'string' && Object.hasOwn(CORES, src.core) && (dev || levelInfo(xp).level >= CORES[src.core].lv) ? src.core : 'none',
    awards: [...new Set(Array.isArray(src.awards) ? src.awards : [])].filter(id => AWARD_IDS.includes(id)),
    title: typeof src.title === 'string' && Object.hasOwn(TITLES, src.title) && (TITLES[src.title].award ? (Array.isArray(src.awards) && src.awards.includes(src.title)) : (dev || !TITLES[src.title].devOnly)) ? src.title : '',
    coresOn: src.coresOn !== false,
    // 온라인 랭킹용 임의 번호(이름·연락처 아님)와 그 번호를 지키는 비밀값
    pid: typeof src.pid === 'string' && PID_RE.test(src.pid) ? src.pid : newPid(),
    psecret: typeof src.psecret === 'string' && /^[0-9a-f]{48}$/.test(src.psecret) ? src.psecret : randomHex(24),
    share: src.share !== false,
    mis: cleanMissions(src.mis),
    cloud: src.cloud === true, // 복구 코드를 만든 기기만 자동 저장
    modified: src.modified === true,
    h2h: cleanH2h(src.h2h)
  };
}
const favSlots = () => godOn() ? Profile.god.favSlots : FAV_SLOTS;

function toggleFav(id) {
  const i = Profile.favs.indexOf(id);
  if (i !== -1) Profile.favs.splice(i, 1);
  else if (favSlots() > 0) {
    Profile.favs.push(id);
    while (Profile.favs.length > favSlots()) Profile.favs.shift(); // 가장 먼저 고른 것부터 교체
  }
  saveProfile();
}
function unlockCodex(id) {
  if (Profile.codex.includes(id)) return;
  const had = unlockedTitles();
  Profile.codex.push(id);
  announceTitles(had);
  saveProfile();
}
const codexFound = () => Profile.codex.filter(id => CARD_POOL.includes(id)).length;
const unlockedTitles = () => Object.keys(TITLES).filter(titleUnlocked);
function announceTitles(before) {
  for (const id of unlockedTitles()) {
    if (!before.includes(id)) unlockQueue.push({ id: 'title_' + id, kind: 'title', icon: '🎖️', name: TITLES[id].name, desc: TITLES[id].desc });
  }
}

/* ---------------------------- 5. 선호덱 ---------------------------- */
// 로컬 대전은 P2~P4 가 선호덱을 고를 수 없으니 공정하게 모두 끔
const favsApply = () => Net.active || aiOn();
const favsOf = p => (favsApply() && p.favs) || [];
// 같은 등급 안에서의 가중치만 바꿔서 전설 등장률은 그대로
function pickFav(pool, p) {
  const favs = favsOf(p);
  if (!favs.some(id => pool.includes(id)) && !devRates(p)) return pool[(RNG.next() * pool.length) | 0];
  const weights = pool.map(id => (favs.includes(id) ? p.favW || FAV_WEIGHT : 1) * devMul(p, id));
  if (!weights.some(w => w > 0)) weights.fill(1);
  let roll = RNG.next() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) { roll -= weights[i]; if (roll < 0) return pool[i]; }
  return pool[pool.length - 1];
}

/* ---------------------------- 6. 매치 기록 & XP ---------------------------- */
const COMBO_XP = { double: 5, triple: 10, pang: 20, bank: 10, multi: 15, long: 25 };
const newMatchStats = () => ({ damage: 0, kills: 0, comboXp: 0, combos: 0, perfects: 0, sats: 0, barrels: 0, stars: 0, legends: 0, longshots: 0, longest: 0, bestCombo: 0, roundsWon: 0, deficit: 0, offered: [], picked: [] });
let MStat = newMatchStats();
let XpResult = null;

const isMe = p => !!p && p.id === myPlayerId() && !isAi(p);
function combatStats(p) {
  if (Net.active && G.state === 'resolving') {
    if (!Net.isHost) return null; // 참가자 기록은 턴 확정 때 한 번만 합산
    if (p?.id > 0) return BattleSync.scores[p.id];
  }
  return isMe(p) ? MStat : null;
}
function trackDamage(attacker, victim, amount, killed) {
  const stats = combatStats(attacker);
  if (!stats || !isHostile(attacker, victim)) return;
  stats.damage += amount;
  if (killed) stats.kills++;
}
function trackBadge(id) {
  const stats = G.combo && combatStats(players[G.combo.id]);
  if (!stats) return;
  stats.comboXp += COMBO_XP[id] || 0; stats.combos++;
  if (id === 'long') stats.longshots++;
}
function trackCombo(attacker, hits) {
  const stats = combatStats(attacker);
  if (stats) stats.bestCombo = Math.max(stats.bestCombo, hits);
}
function trackDirect(attacker, victim) {
  const stats = combatStats(attacker);
  if (stats) stats.longest = Math.max(stats.longest, Math.round(Math.abs(victim.x - attacker.x) / 10));
}
function trackEvent(p, key) {
  const stats = combatStats(p);
  if (stats) stats[key]++;
}
// 카드 통계: 내 선택창에 뜬 카드와 고른 카드
function trackOffer(ids) { if (isMe(players[G.cardLoser])) MStat.offered.push(...ids); }
function trackRoundScore() {
  const me = players[myPlayerId()];
  if (!me) return;
  const mine = G.mode === '2v2' ? G.teamScores[me.team] : me.score;
  const best = G.mode === '2v2' ? G.teamScores[1 - me.team] : Math.max(...players.filter(p => p !== me).map(p => p.score));
  MStat.deficit = Math.max(MStat.deficit, best - mine);
}

const XP_MODES = { online: [1, '온라인 대전'], local: [0.7, '로컬 대전'], easy: [0.35, 'AI 쉬움'], normal: [0.5, 'AI 보통'], hard: [0.7, 'AI 어려움'] };
function xpBreakdown(won) {
  const rows = [['⚔️ 매치 완주', 90]];
  const add = (label, value) => { if (value > 0) rows.push([label, value]); };
  const comeback = won && MStat.deficit >= 2;
  add('🏆 최종 우승', won ? 50 : 0);
  add(`🚩 라운드 승리 ×${MStat.roundsWon}`, MStat.roundsWon * 15);
  add(`💥 피해량 ${Math.round(MStat.damage)}`, Math.min(60, Math.floor(MStat.damage / 20)));
  add(`💀 처치 ×${MStat.kills}`, Math.min(60, MStat.kills * 12));
  add(`🎯 콤보 배지 ×${MStat.combos}`, Math.min(80, MStat.comboXp));
  add(`⭐ 퍼펙트 ×${MStat.perfects}`, Math.min(32, MStat.perfects * 4));
  add(`🛰️ 위성 격추 ×${MStat.sats}`, Math.min(50, MStat.sats * 25));
  add(`🛢️ 드럼통 ×${MStat.barrels}`, Math.min(25, MStat.barrels * 5));
  add(`✨ 3성 완성 ×${MStat.stars}`, Math.min(45, MStat.stars * 15));
  add(`🐉 전설 획득 ×${MStat.legends}`, Math.min(32, MStat.legends * 8));
  add('🔄 역전 우승', comeback ? 50 : 0);
  return { rows, comeback };
}

// 매치가 끝났을 때 한 번: 전적을 저장하고 XP 지급
function finishMatch(won) {
  const before = levelInfo(Profile.xp).level, hadTitles = unlockedTitles();
  const { rows, comeback } = xpBreakdown(won);
  const [mul, label] = XP_MODES[Net.active ? 'online' : aiOn() ? G.ai : 'local'];
  const god = godOn() ? Profile.god.xpMul : 1;
  const ev = xpEvent();
  const gain = Math.round(rows.reduce((a, r) => a + r[1], 0) * mul * god * (ev ? ev.mul : 1));
  const mis = missionsAfterMatch(won, MStat); // 로컬 대전은 제외, 보상은 이벤트 배율과 무관
  const r = Profile.rec;
  for (const k of ['kills', 'perfects', 'barrels', 'longshots']) r[k] += MStat[k];
  r.damage += Math.round(MStat.damage);
  r.longest = Math.max(r.longest, MStat.longest);
  r.bestCombo = Math.max(r.bestCombo, MStat.bestCombo);
  if (comeback) r.comebacks++;
  // 달러: 한 판 10 + 라운드 승리당 5 + 우승 30 (온라인·어려움 ×1.5, 로컬 2인 ×0.5)
  const mk = Net.active ? 'online' : aiOn() ? G.ai : 'local';
  const money = Math.round((10 + MStat.roundsWon * 5 + (won ? 30 : 0)) * (mk === 'online' || mk === 'hard' ? 1.5 : mk === 'local' ? 0.5 : 1));
  Profile.money = Math.min(99999999, Profile.money + money);
  const fromXp = Profile.xp;
  const winter = advancePass((mk === 'local' ? 50 : 75) + (won ? 25 : 0) + (mis.pass || 0), G.challenge);
  Profile.xp += gain + mis.xp;
  const after = levelInfo(Profile.xp).level;
  announceTitles(hadTitles);
  saveProfile();
  const unlocks = winter.notes;
  for (const c of Object.values(CORES)) if (c.lv > before && c.lv <= after) unlocks.push(`새 코어: ${c.icon} ${c.name}`);
  unlocks.push(...mis.notes);
  if (rankOf(after) !== rankOf(before)) unlocks.push(`새 계급: ${rankOf(after).name}`);
  XpResult = { rows, label, mul, god, ev, money: money + winter.money, gain: gain + mis.xp + winter.xp, fromXp, before, after, unlocks, upload: '', at: null };
  const me = players[myPlayerId()];
  if (me && me.prog) me.prog.level = after;
  if (Net.active) Clan.earn(won?'win':'play');
  reportMatch(won, MStat, XpResult);
  MStat = newMatchStats();
}

// 최종 결과 화면 왼쪽의 XP 정산
function drawXpPanel() {
  const x = XpResult;
  if (!x || G.stateT < 0.8) return;
  if (x.at === null || G.time < x.at) x.at = G.time;
  const t = G.time - x.at, k = clamp(t / 0.35, 0, 1);
  const px = 24 - (1 - k) * 420, py = 24, pw = 372, ph = 244 + x.rows.length * 27 + x.unlocks.length * 28 + (x.ev ? 30 : 0) + (x.upload ? 30 : 0);
  ctx.save();
  ctx.fillStyle = 'rgba(14,16,46,0.95)'; rr(px, py, pw, ph, 20); ctx.fill();
  ctx.strokeStyle = '#80deea'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.textAlign = 'left'; ctx.font = `900 22px ${FONT}`; ctx.fillStyle = '#80deea'; ctx.fillText('전투 경험치', px + 20, py + 36);
  ctx.textAlign = 'right'; ctx.font = `bold 14px ${FONT}`; ctx.fillStyle = '#9aa0c8';
  ctx.fillText(`${x.label} ×${x.mul}${x.god !== 1 ? ` · 신 ×${x.god}` : ''}`, px + pw - 20, py + 34);
  x.rows.forEach(([label, value], i) => {
    if (t < 0.3 + i * 0.12) return;
    const y = py + 66 + i * 27;
    ctx.font = `bold 16px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = '#e6e8ff'; ctx.fillText(label, px + 20, y, pw - 110);
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffd54f'; ctx.fillText(`+${value}`, px + pw - 20, y);
  });
  const done = 0.5 + x.rows.length * 0.12, fill = clamp((t - done) / 1.4, 0, 1);
  const y0 = py + 74 + x.rows.length * 27;
  ctx.textAlign = 'center'; ctx.font = `900 34px ${FONT}`; ctx.fillStyle = '#69f0ae';
  ctx.fillText(`+${Math.round(x.gain * fill)} XP`, px + pw / 2, y0 + 20);
  const info = levelInfo(x.fromXp + x.gain * fill);
  if (info.level > (x.shown || x.before)) { x.shown = info.level; Sfx.synergy(); }
  drawRankBadge(px + 44, y0 + 62, info.level, 44);
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(px + 78, y0 + 52, pw - 98, 20, 10); ctx.fill();
  const frac = info.need ? info.into / info.need : 1;
  if (frac > 0.02) { ctx.fillStyle = rankColor(rankOf(info.level)); rr(px + 78, y0 + 52, (pw - 98) * frac, 20, 10); ctx.fill(); }
  ctx.textAlign = 'left'; ctx.font = `bold 14px ${FONT}`; ctx.fillStyle = '#c8ccec';
  ctx.fillText(info.need ? `Lv.${info.level} · 다음 레벨까지 ${Math.ceil(info.need - info.into)} XP` : `Lv.${MAX_LEVEL} 만렙!`, px + 78, y0 + 92);
  ctx.textAlign = 'center'; ctx.font = `900 15px ${FONT}`;
  let foot = py + ph - 18;
  if (fill >= 1) { ctx.fillStyle = '#a5d6a7'; ctx.fillText(`💵 +$${x.money}  (보유 $${Profile.money})`, px + pw / 2, foot, pw - 20); foot -= 28; }
  if (x.upload) { ctx.fillStyle = '#80deea'; ctx.fillText(x.upload, px + pw / 2, foot, pw - 20); foot -= 28; }
  if (x.ev) { ctx.fillStyle = '#ff8a80'; ctx.fillText(`🎄 ${x.ev.name} XP ×${x.ev.mul} 적용!`, px + pw / 2, foot, pw - 20); }
  if (fill >= 1 && x.after > x.before) {
    ctx.textAlign = 'center'; ctx.font = `900 22px ${FONT}`; ctx.fillStyle = `hsl(${(G.time * 220) % 360},100%,72%)`;
    ctx.fillText(`🎉 LEVEL UP!  Lv.${x.before} → ${x.after}`, px + pw / 2, y0 + 118);
  }
  if (fill >= 1) {
    ctx.textAlign = 'center'; ctx.font = `bold 15px ${FONT}`; ctx.fillStyle = '#fff59d';
    x.unlocks.forEach((u, i) => ctx.fillText(u, px + pw / 2, y0 + 144 + i * 28, pw - 24));
  }
  ctx.restore();
}

/* ---------------------------- 7. 투표 화면의 코어 선택 ---------------------------- */
let localCores = {}; // 로컬 대전에서 P2~P4 가 고른 코어
// 이 기기에서 코어를 고를 수 있는 자리
const corePickers = () => Net.active ? [Net.myId] : aiOn() ? [0] : players.map(p => p.id);
// 내 자리는 레벨만큼, 로컬의 다른 사람은 기본 코어만
const coreChoices = id => Object.keys(CORES).filter(k => id === myPlayerId() ? coreUnlocked(k) : CORES[k].lv === 1);

function sendLoadout() {
  if (!Net.active) return;
  const p = players[Net.myId];
  if (p) Net.send({ type: 'loadout', id: p.id, core: p.core, profile: publicProfile() }, 1);
}
function receiveLoadout(msg) {
  const p = players[msg.id];
  if (!p || msg.id === Net.myId) return;
  const prof = cleanPublic(msg.profile);
  Net.profiles = Net.profiles || {};
  Net.profiles[msg.id] = prof;
  applyLoadout(p, prof);
  if (typeof msg.core === 'string' && Object.hasOwn(CORES, msg.core)) p.core = msg.core;
}
function applyLoadout(p, prof) {
  if (!prof) { p.prog = null; p.favs = []; p.pid = ''; p.sum = null; return; }
  p.unlockedCards = prof.unlockedCards || [];
  p.pid = prof.pid; p.sum = prof.sum;
  p.prog = { level: prof.lv, titleText: prof.titleText };
  p.favs = prof.favs; p.favW = prof.favW; p.core = prof.core;
}
function setupLoadouts() {
  for (const p of players) {
    if (isAi(p)) { // AI 는 기본 코어 중 하나를 무작위로
      const basics = ['light', 'plate', 'power'];
      p.prog = null; p.favs = []; p.core = basics[(Math.random() * 3) | 0];
    } else if (!Net.active && p.id !== 0) { p.core = localCores[p.id] || 'none'; p.prog = null; p.favs = []; }
  }
  G.coresOn = Net.active && !Net.isHost ? G.coresOn : Profile.coresOn;
  MStat = newMatchStats(); XpResult = null;
}
// 투표가 열릴 때
function openLoadout() {
  refreshLive();
  sendLoadout();
  if (Net.active && Net.isHost) Net.send({ type: 'coreOpt', on: G.coresOn, classic: !!G.classic, cards: disabledCards }, 1);
}

function cycleCore(id) {
  if (G.state !== 'vote' || G.vote.started || !G.coresOn || G.classic) return;
  const list = coreChoices(id), p = players[id];
  p.core = list[(list.indexOf(p.core) + 1) % list.length];
  if (!Net.active && id !== 0) localCores[id] = p.core;
  else { Profile.core = p.core; saveProfile(); sendLoadout(); }
  Sfx.cardMove();
}
function toggleCores() {
  if (G.state !== 'vote' || G.vote.started || (Net.active && !Net.isHost)) return;
  G.coresOn = !G.coresOn;
  Profile.coresOn = G.coresOn; saveProfile();
  if (Net.active) Net.send({ type: 'coreOpt', on: G.coresOn, classic: !!G.classic, cards: disabledCards }, 1);
  Sfx.cardPick();
}

function toggleClassic() {
  if (G.state !== 'vote' || G.vote.started || (Net.active && !Net.isHost) || G.exp) return;
  G.classic = !G.classic;
  if (Net.active) Net.send({ type: 'coreOpt', on: G.coresOn, classic: !!G.classic, cards: disabledCards }, 1);
  Sfx.cardPick();
}
const CLASSIC_TOGGLE = { x: W / 2 + 20, y: 818, w: 380, h: 50 };
const CORE_CHIP = { y: 686, w: 350, h: 62, step: 370 };
const CORE_TOGGLE = { x: W / 2 - 400, y: 818, w: 380, h: 50 };
function coreChipX(i, n) { return W / 2 + (i - (n - 1) / 2) * CORE_CHIP.step - CORE_CHIP.w / 2; }
function coreClick(x, y) {
  const b = CORE_TOGGLE;
  if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { toggleCores(); return true; }
  const cb = CLASSIC_TOGGLE;
  if (x >= cb.x && x <= cb.x + cb.w && y >= cb.y && y <= cb.y + cb.h) { toggleClassic(); return true; }
  const ids = corePickers();
  for (let i = 0; i < ids.length; i++) {
    const cx = coreChipX(i, ids.length);
    if (x >= cx && x <= cx + CORE_CHIP.w && y >= CORE_CHIP.y && y <= CORE_CHIP.y + CORE_CHIP.h) { cycleCore(ids[i]); return true; }
  }
  return false;
}
function drawCoreSelect() {
  const ids = corePickers();
  ctx.save();
  ctx.textAlign = 'center';
  if (G.coresOn && !G.classic) {
    ids.forEach((id, i) => {
      const p = players[id], c = CORES[p.core || 'none'], x = coreChipX(i, ids.length);
      ctx.fillStyle = '#171b45'; rr(x, CORE_CHIP.y, CORE_CHIP.w, CORE_CHIP.h, 16); ctx.fill();
      ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.stroke();
      ctx.font = `900 20px ${FONT}`; ctx.fillStyle = '#fff';
      ctx.fillText(`${p.name} · ${c.icon} ${c.name}  ▶`, x + CORE_CHIP.w / 2, CORE_CHIP.y + 27, CORE_CHIP.w - 16);
      ctx.font = `bold 13px ${FONT}`; ctx.fillStyle = '#b8c0ee';
      ctx.fillText(c.desc, x + CORE_CHIP.w / 2, CORE_CHIP.y + 49, CORE_CHIP.w - 16);
    });
    // AI 의 코어도 공개
    if (aiOn() && !G.classic) {
      const c = CORES[players[AI_ID].core];
      ctx.font = `bold 15px ${FONT}`; ctx.fillStyle = '#9aa0c8';
      ctx.fillText(`AI 코어: ${c.icon} ${c.name}`, W / 2, CORE_CHIP.y + CORE_CHIP.h + 22);
    }
  }
  const b = CORE_TOGGLE, canToggle = !Net.active || Net.isHost;
  ctx.fillStyle = G.coresOn ? '#12513a' : '#3a2230'; rr(b.x, b.y, b.w, b.h, 25); ctx.fill();
  ctx.strokeStyle = G.coresOn ? '#69f0ae' : '#ff8a80'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.font = `900 20px ${FONT}`; ctx.fillStyle = '#fff';
  ctx.fillText(`🧩 전술 코어: ${G.coresOn ? '켜짐' : '꺼짐'}${canToggle ? ' (눌러서 변경)' : ' (방장 설정)'}`, b.x + b.w / 2, b.y + 32, b.w - 16);
  ctx.font = `15px ${FONT}`; ctx.fillStyle = '#9aa0c8';
  const k = CLASSIC_TOGGLE;
  ctx.fillStyle = G.classic ? '#4a3a12' : '#232850'; rr(k.x, k.y, k.w, k.h, 25); ctx.fill();
  ctx.strokeStyle = G.classic ? '#ffd54f' : '#6f78b8'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.font = `900 20px ${FONT}`; ctx.fillStyle = '#fff';
  ctx.fillText(`🎯 클래식(카드 없음): ${G.classic ? '켜짐' : '꺼짐'}${canToggle ? '' : ' (방장 설정)'}`, W / 2 + 210, k.y + 32, k.w - 16);
  ctx.font = `15px ${FONT}`; ctx.fillStyle = '#9aa0c8';
  ctx.fillText(G.classic ? '카드·코어·상자 없이 순수 포격전 · L 키로도 변경' : G.coresOn ? '투표하기 전에 코어를 골라 주세요 · 코어 칸 클릭(또는 C 키)으로 바꾸기 · K: 켜기/끄기' : 'K 키로 코어 켜기 · L 키로 클래식', W / 2, 892);
  ctx.restore();
}
// 전투 화면에서 장착한 코어 표시
const coreLabel = p => coresActive(p) ? `${CORES[p.core].icon}${CORES[p.core].name}` : '';

/* ---------------------------- 8. 카드 도감 (블라인드) ---------------------------- */
const CODEX_CELL = { w: 232, h: 184, y: 180 };
const codexX = i => W / 2 - CODEX_COLS * CODEX_CELL.w / 2 + (i % CODEX_COLS) * CODEX_CELL.w + 6;
const codexY = i => CODEX_CELL.y + Math.floor(i / CODEX_COLS) * (CODEX_CELL.h + 8);
const codexPageList = () => codexList().slice(G.codexPage * CODEX_COLS * CODEX_ROWS, (G.codexPage + 1) * CODEX_COLS * CODEX_ROWS);
const FAV_BTN = { x: W / 2 - 190, y: 648, w: 380, h: 60 };

function codexClick(x, y) {
  if (G.codexSel) {
    const b = FAV_BTN;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { toggleFav(G.codexSel); Sfx.cardPick(); }
    else { G.codexSel = null; Sfx.cardMove(); }
    return true;
  }
  const list = codexPageList();
  for (let i = 0; i < list.length; i++) {
    if (x < codexX(i) || x > codexX(i) + CODEX_CELL.w - 12 || y < codexY(i) || y > codexY(i) + CODEX_CELL.h) continue;
    if (Profile.codex.includes(list[i])) { G.codexSel = list[i]; Sfx.cardPick(); }
    else { G.codexHint = G.time; Sfx.cardMove(); }
    return true;
  }
  return false;
}

function drawCodex() {
  drawMenuPanel('📖 카드 도감');
  const found = codexFound();
  ctx.textAlign = 'left'; ctx.font = `900 20px ${FONT}`; ctx.fillStyle = '#69f0ae';
  ctx.fillText(`발견 ${found} / ${CARD_POOL.length}`, 110, 130);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffd54f';
  ctx.fillText(`⭐ 선호 ${Profile.favs.length} / ${favSlots()}  ${Profile.favs.map(id => CARD_DEFS[id].icon).join(' ')}`, W - 110, 130);
  codexPageList().forEach((id, i) => {
    const r = RARITY[rarityOf(id)], x = codexX(i), y = codexY(i), w = CODEX_CELL.w - 12, h = CODEX_CELL.h, mid = x + w / 2;
    const k = menuEase(G.time-menuView.at,i*.008);
    ctx.save(); ctx.translate((1-k)*22, (1-k)*9);
    const open = Profile.codex.includes(id), fav = Profile.favs.includes(id);
    ctx.fillStyle = open ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.5)'; rr(x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = fav ? '#fff59d' : r.color; ctx.lineWidth = fav ? 6 : rarityOf(id) === 'legend' ? 4 : 2;
    ctx.globalAlpha = open ? 1 : 0.45; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = `bold 12px ${FONT}`; ctx.fillStyle = r.color; ctx.fillText(`${'★'.repeat(r.stars)} ${r.name}`, mid, y + 108);
    if (!open) {
      ctx.font = `900 54px ${FONT}`; ctx.fillStyle = '#2f3358'; ctx.fillText('?', mid, y + 62);
      ctx.font = `900 18px ${FONT}`; ctx.fillStyle = '#6a70a0'; ctx.fillText('???', mid, y + 88);
      ctx.font = `12px ${FONT}`; ctx.fillText('🔒 미확인 카드', mid, y + 140);
      ctx.restore();
      return;
    }
    const d = CARD_DEFS[id];
    ctx.font = `46px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(d.icon, mid, y + 58);
    ctx.font = `900 16px ${FONT}`; ctx.fillText(`${fav ? '⭐ ' : ''}${d.name}`, mid, y + 88, w - 12);
    ctx.font = `12px ${FONT}`; ctx.fillStyle = '#cdd1f0'; ctx.fillText(d.desc[0], mid, y + 134, w - 12);
    ctx.fillStyle = '#ffd54f'; ctx.fillText('눌러서 자세히 보기', mid, y + 166, w - 12);
    ctx.restore();
  });
  ctx.textAlign = 'center';
  if (G.codexHint && G.time - G.codexHint < 2 && G.time >= G.codexHint) {
    ctx.font = `900 20px ${FONT}`; ctx.fillStyle = '#ff8a80'; ctx.fillText('🔒 게임에서 직접 뽑으면 도감에 등록돼요', W / 2, 777);
  }
  ctx.font = `bold 20px ${FONT}`; ctx.fillStyle = '#c8ccec';
  ctx.fillText(`◀ 이전        [ ${G.codexPage + 1} / ${codexPages()} ]  여기를 누르면 닫기 (Esc)        다음 ▶`, W / 2, 815);
  if (G.codexSel) {
    const k = menuEase(G.time-menuView.detailAt);
    ctx.save();ctx.translate(W/2,H/2);ctx.scale(.94+.06*k,.94+.06*k);ctx.translate(-W/2,-H/2);
    drawCodexDetail(G.codexSel);ctx.restore();
  }
}

function drawCodexDetail(id) {
  const d = CARD_DEFS[id], r = RARITY[rarityOf(id)], star = star3Of(id), fav = Profile.favs.includes(id);
  ctx.fillStyle = 'rgba(2,3,12,0.86)'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#171b45'; rr(W / 2 - 400, 130, 800, 610, 26); ctx.fill();
  ctx.strokeStyle = r.color; ctx.lineWidth = 4; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = `110px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(d.icon, W / 2, 262);
  bigText(d.name, W / 2, 336, 52, '#fff');
  ctx.font = `bold 20px ${FONT}`; ctx.fillStyle = r.color; ctx.fillText(`${'★'.repeat(r.stars)} ${r.name} · ${d.cat || ''}`, W / 2, 374);
  ctx.font = `22px ${FONT}`; ctx.fillStyle = '#e6e8ff';
  d.desc.forEach((line, i) => ctx.fillText(line, W / 2, 428 + i * 38, 740));
  ctx.font = `900 28px ${FONT}`; ctx.fillStyle = '#ffd54f'; ctx.fillText(`✨ 3성 각성: ${AWAKEN_NAMES[id] || d.name}`, W / 2, 548, 740);
  ctx.font = `bold 20px ${FONT}`; ctx.fillStyle = '#fff59d'; ctx.fillText(star ? star.text : '카드 효과가 최대 단계로 강화', W / 2, 586, 740);
  const b = FAV_BTN;
  ctx.fillStyle = fav ? '#ffd54f' : '#2c3170'; rr(b.x, b.y, b.w, b.h, 30); ctx.fill();
  ctx.font = `900 24px ${FONT}`; ctx.fillStyle = fav ? '#14102e' : '#fff';
  ctx.fillText(favSlots() === 0 ? '선호 칸이 없어요' : fav ? '⭐ 선호 카드 (눌러서 해제)' : '☆ 선호 카드로 지정', W / 2, b.y + 39);
  ctx.font = `15px ${FONT}`; ctx.fillStyle = '#9aa0c8';
  ctx.fillText('선호 카드는 같은 등급 안에서 조금 더 잘 나와요 (온라인·AI 대전) · 바깥을 누르면 닫기', W / 2, 726);
}

/* ---------------------------- 9. 신 모드 (개발자 전용) ---------------------------- */
const GOD_BTN = { x: 1360, y: 826, w: 220, h: 56 };
const godButtonAt = (x, y) => Profile.dev && !G.menuPage && x >= GOD_BTN.x && x <= GOD_BTN.x + GOD_BTN.w && y >= GOD_BTN.y && y <= GOD_BTN.y + GOD_BTN.h;
function drawGodButton() {
  if (!Profile.dev) return;
  const b = GOD_BTN;
  ctx.save();
  ctx.fillStyle = 'rgba(40,8,60,0.92)'; rr(b.x, b.y, b.w, b.h, 28); ctx.fill();
  ctx.strokeStyle = `hsl(${(G.time * 90) % 360},100%,68%)`; ctx.lineWidth = 3.5; ctx.stroke();
  ctx.font = `900 22px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('👑 신 모드', b.x + b.w / 2, b.y + 36);
  ctx.restore();
}
