'use strict';

/* ============================================================
   프로필: 닉네임 · 탱크 꾸미기 · 업적 · 백업 코드 (localStorage)
   꾸미기는 겉모습만 바뀌고 성능에는 영향이 없음
   ============================================================ */
const PROFILE_KEY = 'tankrounds.profile.v1';
const NICK_MAX = 8;
const BACKUP_PREFIX = 'TR1-';

// need 가 없으면 처음부터 사용 가능
const COSMETICS = {
  color: {
    auto: { name: '기본', value: null },
    sky: { name: '하늘', value: '#4fc3f7' },
    coral: { name: '산호', value: '#ff8a65' },
    mint: { name: '민트', value: '#69f0ae' },
    lemon: { name: '레몬', value: '#ffd54f' },
    pink: { name: '분홍', value: '#ff80ab' },
    purple: { name: '보라', value: '#b388ff' },
    snow: { name: '눈꽃', value: '#e8eaf6', need: 'rounds5' },
    gold: { name: '황금', value: '#ffc400', need: 'win5' },
    shadow: { name: '그림자', value: '#78818f', need: 'play15' },
    ruby: { name: '루비', value: '#e53935', price: 80 },
    cobalt: { name: '코발트', value: '#2962ff', price: 80 },
    lime: { name: '라임', value: '#c6ff00', price: 80 },
    rosegold: { name: '로즈골드', value: '#f4a58a', price: 150 },
    obsidian: { name: '흑요석', value: '#37474f', price: 150 }
  },
  hat: {
    none: { name: '없음', icon: '🚫' },
    flag: { name: '깃발', icon: '🚩' },
    sprout: { name: '새싹', icon: '🌱' },
    helmet: { name: '철모', icon: '🪖', need: 'play1' },
    cat: { name: '고양이 귀', icon: '🐱', need: 'play5' },
    crown: { name: '왕관', icon: '👑', need: 'win1' },
    antenna: { name: '위성 안테나', icon: '📡', need: 'sat1' },
    star: { name: '3성 별', icon: '⭐', need: 'star1' },
    horns: { name: '악마 뿔', icon: '😈', need: 'hard1' },
    wizard: { name: '마법사 모자', icon: '🧙', need: 'win10' },
    santa: { name: '산타 모자', icon: '🎅', price: 150 },
    pirate: { name: '해적 모자', icon: '🏴‍☠️', price: 220 },
    halo: { name: '천사 고리', icon: '😇', price: 400 }
  },
  trail: {
    smoke: { name: '연기', icon: '💨' },
    bubble: { name: '비눗방울', icon: '🫧' },
    rainbow: { name: '무지개', icon: '🌈', need: 'rounds10' },
    stardust: { name: '별가루', icon: '✨', need: 'legend1' },
    flame: { name: '불꽃', icon: '🔥', need: 'rounds30' }
  },
  wings: {
    none: { name: '없음', icon: '🚫' },
    angel: { name: '천사 날개', icon: '🪽', price: 400 },
    demon: { name: '악마 날개', icon: '🦇', price: 450 },
    butterfly: { name: '나비 날개', icon: '🦋', price: 500 },
    mech: { name: '기계 날개', icon: '⚙️', price: 700 },
    phoenix: { name: '불사조 날개', icon: '🔥', price: 1000 }
  },
  aura: {
    none: { name: '없음', icon: '🚫' },
    glow: { name: '빛무리', icon: '💡', price: 600 },
    rays: { name: '후광 광선', icon: '🌟', price: 900 },
    neon: { name: '네온 글로우', icon: '🌈', price: 1200 },
    flame: { name: '불꽃 오라', icon: '🔥', price: 1600 },
    galaxy: { name: '은하수', icon: '🌌', price: 2200 }
  }
};

for (const [type, items] of Object.entries(COS_EXTRA)) COSMETICS[type] = Object.assign(COSMETICS[type] || {}, items);
for (const reward of WINTER_REWARDS) {
  if (reward.type) COSMETICS[reward.type][reward.id] = { name: reward.name, icon: reward.icon, passLevel: reward.level };
}
const COS_TYPES = COS_TABS.map(t => t[0]);
const cosDefault = type => Object.keys(COSMETICS[type])[0];

const ACHIEVEMENTS = [
  { id: 'play1', icon: '🎮', name: '첫 출전', desc: '한 판 끝까지 하기', stat: 'played', goal: 1 },
  { id: 'play5', icon: '🐾', name: '단골 포수', desc: '5판 끝까지 하기', stat: 'played', goal: 5 },
  { id: 'play15', icon: '🌑', name: '베테랑', desc: '15판 끝까지 하기', stat: 'played', goal: 15 },
  { id: 'win1', icon: '🏆', name: '첫 우승', desc: '최종 우승 1회', stat: 'wins', goal: 1 },
  { id: 'win5', icon: '🥇', name: '황금 손', desc: '최종 우승 5회', stat: 'wins', goal: 5 },
  { id: 'win10', icon: '🔮', name: '전장의 마법사', desc: '최종 우승 10회', stat: 'wins', goal: 10 },
  { id: 'rounds5', icon: '❄️', name: '감 잡았다', desc: '라운드 5회 승리', stat: 'rounds', goal: 5 },
  { id: 'rounds10', icon: '🌈', name: '연전연승', desc: '라운드 10회 승리', stat: 'rounds', goal: 10 },
  { id: 'rounds30', icon: '🔥', name: '불타는 포신', desc: '라운드 30회 승리', stat: 'rounds', goal: 30 },
  { id: 'hard1', icon: '💀', name: '기계를 이긴 자', desc: '어려움 AI에게 최종 우승', stat: 'hardWins', goal: 1 },
  { id: 'sat1', icon: '🛰️', name: '위성 사냥꾼', desc: '정찰 위성 격추', stat: 'sats', goal: 1 },
  { id: 'star1', icon: '⭐', name: '3성 완성', desc: '같은 카드 3장 모으기', stat: 'stars', goal: 1 },
  { id: 'legend1', icon: '🐉', name: '전설의 시작', desc: '전설 카드 획득', stat: 'legends', goal: 1 }
];

const STAT_KEYS = ['played', 'wins', 'rounds', 'hardWins', 'sats', 'stars', 'legends'];

/* ---------------------------- 강화 (달러로 구매 · 최대 5단계 · 온라인 일반전은 각자 적용) ---------------------------- */
const UPG_COST = [100, 200, 400, 800, 1500], UPG_MAX = 5;
const UPGRADES = {
  engine: { icon: '🔧', name: '엔진', per: '이동 속도 +6%', now: l => `이동 속도 +${l * 6}%` },
  fuel: { icon: '⛽', name: '연료탱크', per: '이동 연료 +8%', now: l => `이동 연료 +${l * 8}%` },
  armor: { icon: '🛡️', name: '장갑판', per: '최대 체력 +3%', now: l => `최대 체력 +${l * 3}%` },
  aim: { icon: '🔭', name: '조준 장치', per: '조준 가이드 +10%', now: l => `조준 가이드 +${l * 10}%` },
  repair: { icon: '🧰', name: '수리 키트', per: '내 턴마다 체력 +1.5%', now: l => `내 턴마다 체력 +${l * 1.5}%` },
  slot: { icon: '🎴', name: '재정비', per: '다시 뽑기 (Lv2 +1 · Lv5 +2)', now: l => l >= 5 ? '다시 뽑기 +2' : l >= 2 ? '현재 +1 · Lv5에 +2' : 'Lv2부터 +1' }
};
function cleanUpgrades(raw) {
  const levels = {};
  for (const key of Object.keys(UPGRADES)) {
    const level = Math.floor(Number(raw?.[key]));
    if (Number.isFinite(level) && level > 0) levels[key] = Math.min(UPG_MAX, level);
  }
  return levels;
}

function upgOf(p) {
  if (!p || G.challenge || G.classic || isAi(p)) return null;
  if (Net.active) return p.matchUpgrades;
  return p.id === 0 ? Profile.upg : null;
}
function applyUpgrades(s, p) {
  const u = upgOf(p); if (!u) return;
  if (u.engine) s.moveMul = 1 + 0.06 * u.engine;
  if (u.fuel) s.maxFuel *= 1 + 0.08 * u.fuel;
  if (u.armor) s.maxHp *= 1 + 0.03 * u.armor;
  if (u.aim) s.guideTime *= 1 + 0.1 * u.aim;
  if (u.repair) s.repair = 0.015 * u.repair;
}
const upgRerolls = p => { const u = upgOf(p); return u && u.slot ? (u.slot >= 5 ? 2 : u.slot >= 2 ? 1 : 0) : 0; };

const cosmeticUnlocked = (type, key, stats, owned = Profile.owned, level = passLevel(), dev = Profile.dev) => {
  const item = COSMETICS[type][key];
  if (!item) return false;
  if (item.passLevel) return level >= item.passLevel;
  if (dev) return true;
  if (item.price) return owned.includes(type + ':' + key);
  if (!item.need) return true;
  const a = ACHIEVEMENTS.find(x => x.id === item.need);
  return stats[a.stat] >= a.goal;
};

const cleanNick = v => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, NICK_MAX);

// 저장 파일·백업 코드의 값은 그대로 믿지 않고 검사해서 사용
function cleanProfile(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const stats = {};
  for (const k of STAT_KEYS) {
    const n = Math.floor(Number(src.stats && src.stats[k]));
    stats[k] = Number.isFinite(n) && n > 0 ? Math.min(n, 999999) : 0;
  }
  const dev = src.dev === true;
  const owned = [...new Set(Array.isArray(src.owned) ? src.owned : [])].filter(id => typeof id === 'string' && /^[a-z]+:[a-z]+$/.test(id) && COSMETICS[id.split(':')[0]] && COSMETICS[id.split(':')[0]][id.split(':')[1]] && COSMETICS[id.split(':')[0]][id.split(':')[1]].price);
  const money = Math.floor(Number(src.money));
  const ni = (v, max) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? Math.min(max, n) : 0; };
  const upg = cleanUpgrades(src.upg);
  const winterXP = ni(src.winterXP, PASS_MAX);
  const winterDay = /^\d{4}-\d{2}-\d{2}$/.test(src.winterDay) ? src.winterDay : '';
  const progress = cleanProgress(src, dev);
  if (TITLES[progress.title]?.passLevel > passLevel(winterXP)) progress.title = '';
  const pick = (type, key, fallback) => typeof key === 'string' && Object.hasOwn(COSMETICS[type], key) && cosmeticUnlocked(type, key, stats, owned, passLevel(winterXP), dev) ? key : fallback;
  return {
    ...progress, winterXP, winterDay,
    inClan: src.inClan===true, clanRev: ni(src.clanRev,99999999),
    clanCredits: Number.isSafeInteger(src.clanCredits)?src.clanCredits:0,
    nick: cleanNick(src.nick), stats, dev, owned, upg, expBest: ni(src.expBest, 9999), expClears: ni(src.expClears, 99999), expRuns: ni(src.expRuns, 99999), money: Number.isFinite(money) && money > 0 ? Math.min(money, 99999999) : 0,
    ...Object.fromEntries(COS_TYPES.map(t => [t, pick(t, src[t], cosDefault(t))]))
  };
}

let storageOk = true;
function loadProfile() {
  try { return cleanProfile(JSON.parse(localStorage.getItem(PROFILE_KEY))); }
  catch (e) { storageOk = false; return cleanProfile(null); }
}
let Profile = loadProfile();
function saveProfile() {
  if (typeof scheduleCloud === 'function') scheduleCloud();
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(Profile)); storageOk = true; }
  catch (e) { storageOk = false; }
}

/* ---------------------------- 업적 기록 ---------------------------- */
const unlockQueue = [];
let unlockShown = null;

// 이 기기의 주인에 해당하는 자리 (로컬·AI 대전은 P1)
const myPlayerId = () => Net.active ? Net.myId : 0;

function addStat(key) {
  const done = ACHIEVEMENTS.filter(a => Profile.stats[a.stat] >= a.goal).map(a => a.id);
  const hadTitles = unlockedTitles();
  Profile.stats[key]++;
  announceTitles(hadTitles);
  for (const a of ACHIEVEMENTS) {
    if (Profile.stats[a.stat] >= a.goal && !done.includes(a.id)) unlockQueue.push(a);
  }
  saveProfile();
}

// 게임 상태가 바뀔 때 호출
function trackState(state) {
  if (state === 'cards') trackOffer(G.choices);
  if (state !== 'roundEnd' && state !== 'matchOver') return;
  if (state === 'roundEnd') trackRoundScore();
  const me = players[myPlayerId()];
  if (!me || G.winner === -1) {
    if (state === 'matchOver') addStat('played');
    return;
  }
  const won = G.mode === '2v2' ? G.winner === me.team : G.winner === me.id;
  if (state === 'roundEnd') { if (won) { addStat('rounds'); MStat.roundsWon++; } return; }
  addStat('played');
  if (!won) { finishMatch(false); return; }
  addStat('wins');
  if (aiOn() && G.ai === 'hard') addStat('hardWins');
  finishMatch(true);
}

function drawUnlockToast() {
  if (!unlockShown) {
    if (!unlockQueue.length) return;
    unlockShown = { a: unlockQueue.shift(), at: G.time };
    Sfx.synergy();
  }
  const t = G.time - unlockShown.at;
  if (t > 3.2 || t < 0) { unlockShown = null; return; }
  const a = unlockShown.a, k = Math.min(1, t / 0.25, (3.2 - t) / 0.3);
  const rewards = [];
  for (const type of Object.keys(COSMETICS)) {
    for (const item of Object.values(COSMETICS[type])) if (item.need === a.id) rewards.push(item.name);
  }
  const w = 520, x = W / 2 - w / 2, y = H - 190 + (1 - k) * 40;
  ctx.save();
  ctx.globalAlpha = Math.max(0, k);
  ctx.fillStyle = 'rgba(14,12,40,0.95)'; rr(x, y, w, 92, 18); ctx.fill();
  ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'left'; ctx.font = `46px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(a.icon, x + 22, y + 62);
  ctx.font = `900 24px ${FONT}`; ctx.fillStyle = '#ffd54f'; ctx.fillText(a.kind === 'title' ? `칭호 해금: ${a.name}` : `업적 달성: ${a.name}`, x + 98, y + 40, w - 116);
  ctx.font = `bold 18px ${FONT}`; ctx.fillStyle = '#dfe2ff';
  ctx.fillText(rewards.length ? `🎁 해금: ${rewards.join(', ')}` : a.desc, x + 98, y + 70, w - 116);
  ctx.restore();
}

/* ---------------------------- 게임에 적용 ---------------------------- */
// 클랜은 메인 루프 뒤에 로드된다. 준비 전이나 로드 실패 시에도 프로필과 전투는 동작한다.
let Clan = { open: null, info: () => null, earn() {} };

const publicProfile = () => ({
  clan: Clan.info(), nick: Profile.nick, ...Object.fromEntries(COS_TYPES.map(t => [t, Profile[t]])),
  unlockedCards: FULL_POOL.filter(id => CARD_DEFS[id].passLevel <= passLevel()),
  pid: Profile.pid, upg: cleanUpgrades(Profile.upg),
  sum: { played: Profile.stats.played, wins: Profile.stats.wins, kills: rec('kills'), longest: rec('longest'), combo: rec('bestCombo') },
  lv: myLevel(), titleText: myTitleText(), core: Profile.core, favs: Profile.favs.slice(), favW: godOn() ? Profile.god.favWeight : FAV_WEIGHT
});

// 상대가 보낸 값: 알고 있는 꾸미기만 허용 (해금 여부는 상대 기기의 기록이라 확인하지 않음)
function cleanPublic(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const known = (type, key, fallback) => typeof key === 'string' && Object.hasOwn(COSMETICS[type], key) ? key : fallback;
  return {
    clan: /^[A-Z0-9]{2,5}$/.test(src.clan?.tag||'') && /^[0-3][0-7][0-7][0-5][0-3]$/.test(src.clan.badge)
      ? {tag:src.clan.tag,lv:Math.floor(num(src.clan.lv,1,20,1)),badge:src.clan.badge}:null,
    nick: cleanNick(src.nick), ...Object.fromEntries(COS_TYPES.map(t => [t, known(t, src[t], cosDefault(t))])),
    unlockedCards: FULL_POOL.filter(id => CARD_DEFS[id].passLevel && Array.isArray(src.unlockedCards) && src.unlockedCards.includes(id)),
    upg: src.upg ? cleanUpgrades(src.upg) : null,
    lv: Math.floor(num(src.lv, 1, MAX_LEVEL, 1)), titleText: cleanTitle(src.titleText),
    core: typeof src.core === 'string' && Object.hasOwn(CORES, src.core) ? src.core : 'none',
    favs: cardIds(src.favs, 5), favW: num(src.favW, 1, 10, FAV_WEIGHT),
    pid: typeof src.pid === 'string' && PID_RE.test(src.pid) ? src.pid : '',
    sum: Object.fromEntries(['played', 'wins', 'kills', 'longest', 'combo'].map(k => [k, Math.floor(num(src.sum && src.sum[k], 0, 9999999, 0))]))
  };
}

function applyProfiles(list, mode) {
  const owned = Net.active ? (Net.profiles || {}) : { 0: publicProfile() };
  // 구버전이 섞인 방에서는 모든 기기가 같은 기본 능력치로 계산한다.
  const shareUpgrades = Net.active && list.every(p => owned[p.id]?.upg);
  const used = [];
  for (const p of list) {
    const prof = owned[p.id];
    p.matchUpgrades = shareUpgrades ? prof.upg : null;
    p.cos = Object.fromEntries(COS_TYPES.map(t => [t, prof ? prof[t] : cosDefault(t)]));
    applyLoadout(p, prof);
    if (!prof) continue;
    if (prof.nick) p.name = prof.nick;
    if (prof.clan) {
      p.name = '['+prof.clan.tag+'] '+p.name;
      p.cos.clan=prof.clan;
    }
    // 팀전은 편을 바로 알아볼 수 있게 팀 색을 고정
    const color = mode !== '2v2' && COSMETICS.color[prof.color].value;
    if (color && !used.includes(color)) { p.color = color; used.push(color); p.customColor = true; }
  }
  if (mode === '2v2') return;
  // 고른 색과 겹치는 다른 탱크는 남는 색으로 바꿈
  const spare = PLAYER_DEFS.map(d => d.color).concat('#ff80ab', '#b388ff');
  for (const p of list) {
    if (p.customColor) continue;
    if (used.includes(p.color)) p.color = spare.find(c => !used.includes(c)) || p.color;
    used.push(p.color);
  }
}

/* ---------------------------- 머리 장식 (탱크 좌표계: 포탑 꼭대기 y≈-32) ---------------------------- */
function drawHat(hat) {
  if (!hat || hat === 'none') return;
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const poly = (pts, fill, stroke) => {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1.2; ctx.stroke(); }
  };
  if (hat === 'flag') {
    ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(6, -30); ctx.lineTo(6, -58); ctx.stroke();
    const wave = Math.sin(G.time * 7) * 2.5;
    poly([6, -58, -14, -55 + wave, 6, -46], '#ff1744', '#7f0019');
  } else if (hat === 'sprout') {
    ctx.strokeStyle = '#558b2f'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(1, -31); ctx.quadraticCurveTo(0, -37, 2, -42); ctx.stroke();
    ctx.fillStyle = '#8bc34a';
    ctx.beginPath(); ctx.ellipse(-5, -43, 8, 4, 0.45, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -45, 8, 4, -0.5, 0, TAU); ctx.fill();
  } else if (hat === 'helmet') {
    ctx.fillStyle = '#6b7f3a'; ctx.beginPath(); ctx.ellipse(1, -28, 16, 13, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#33401c'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#4e5f29'; rr(-18, -29.5, 38, 4, 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.beginPath(); ctx.ellipse(-5, -36, 5, 2, -0.4, 0, TAU); ctx.fill();
  } else if (hat === 'cat') {
    poly([-11, -27, -10, -45, 0, -31], '#fafafa', '#37474f'); poly([4, -31, 14, -45, 15, -27], '#fafafa', '#37474f');
    poly([-8.5, -31, -8.5, -40, -3, -32], '#ff80ab'); poly([7, -32, 12.5, -40, 12.5, -31], '#ff80ab');
  } else if (hat === 'crown') {
    poly([-10, -31, -12, -47, -4, -39, 1, -50, 6, -39, 14, -47, 12, -31], '#ffd600', '#8d5a00');
    ctx.fillStyle = '#ff1744'; ctx.beginPath(); ctx.arc(1, -36, 2.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; for (const [x, y] of [[-12, -47], [1, -50], [14, -47]]) { ctx.beginPath(); ctx.arc(x, y, 1.8, 0, TAU); ctx.fill(); }
  } else if (hat === 'antenna') {
    ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(1, -31); ctx.lineTo(1, -41); ctx.stroke();
    ctx.translate(1, -45); ctx.rotate(Math.sin(G.time * 1.6) * 0.6 - 0.4);
    ctx.fillStyle = '#eceff1'; ctx.beginPath(); ctx.ellipse(0, 0, 13, 6, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#546e7a'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -9); ctx.stroke();
    ctx.fillStyle = '#ff5252'; ctx.beginPath(); ctx.arc(0, -10, 2.4, 0, TAU); ctx.fill();
  } else if (hat === 'star') {
    ctx.translate(1, -47 + Math.sin(G.time * 4) * 2);
    ctx.fillStyle = 'rgba(255,214,0,0.28)'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill();
    const pts = [];
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 4.5 : 11; pts.push(Math.cos(a) * r, Math.sin(a) * r); }
    poly(pts, '#ffea00', '#8d5a00');
  } else if (hat === 'horns') {
    for (const d of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(1 + d * 5, -30); ctx.quadraticCurveTo(1 + d * 19, -33, 1 + d * 14, -47);
      ctx.quadraticCurveTo(1 + d * 11, -37, 1 + d * 2, -31); ctx.closePath();
      ctx.fillStyle = '#d50000'; ctx.fill(); ctx.strokeStyle = '#4a0000'; ctx.lineWidth = 1.2; ctx.stroke();
    }
  } else if (hat === 'wizard') {
    poly([-11, -31, -1, -57, -9, -59, 5, -52, 13, -31], '#5e35b1', '#23104d');
    ctx.fillStyle = '#4527a0'; rr(-17, -33, 36, 4, 2); ctx.fill();
    ctx.fillStyle = '#ffd600'; for (const [x, y, r] of [[-3, -39, 2.2], [4, -45, 1.6], [6, -36, 1.3]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  } else if (hat === 'santa') {
    poly([-12, -31, -2, -52, 12, -42, 14, -31], '#e53935', '#7f0000');
    ctx.fillStyle = '#fff'; rr(-14, -34, 30, 5.5, 2.7); ctx.fill();
    ctx.beginPath(); ctx.arc(12, -43 + Math.sin(G.time * 4) * 1.2, 4, 0, TAU); ctx.fill();
  } else if (hat === 'pirate') {
    poly([-17, -29, -9, -45, 0, -39, 11, -45, 19, -29, 1, -33], '#212121', '#000');
    ctx.fillStyle = '#eee'; ctx.beginPath(); ctx.arc(1, -38, 3, 0, TAU); ctx.fill();
    ctx.fillRect(-3, -35.5, 8, 1.4); ctx.fillStyle = '#212121'; ctx.fillRect(-1.6, -39.5, 1.4, 1.4); ctx.fillRect(2.2, -39.5, 1.4, 1.4);
  } else if (hat === 'halo') {
    const hy = -49 + Math.sin(G.time * 3) * 2;
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(255,224,130,0.35)'; ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(1, hy, 13, 4.6, 0, 0, TAU); ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#fff176'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(1, hy, 13, 4.6, 0, 0, TAU); ctx.stroke();
  }
  ctx.restore();
}

/* ---------------------------- 날개 · 이펙트 (탱크 좌표계, 몸통 뒤에 그림) ---------------------------- */
function drawTankFx(cos, color) {
  if (!cos) return;
  const t = G.time;
  if (cos.aura && cos.aura !== 'none') {
    ctx.save();
    ctx.translate(0, -16);
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.75 + 0.25 * Math.sin(t * 3);
    const halo = (r, col, a) => {
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
      g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    };
    if (cos.aura === 'glow') {
      halo(58 * pulse + 14, 'rgba(255,245,200,A)', 0.9);
      halo(36, 'rgba(255,255,255,A)', 0.5);
    } else if (cos.aura === 'rays') {
      halo(70, 'rgba(255,214,79,A)', 0.55);
      for (let i = 0; i < 12; i++) {
        const a = t * 0.5 + i * TAU / 12, len = 84 + (i % 2) * 26 + Math.sin(t * 2 + i) * 8;
        ctx.fillStyle = `rgba(255,236,150,${i % 2 ? 0.2 : 0.32})`;
        ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.09) * 10, Math.sin(a - 0.09) * 10); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.lineTo(Math.cos(a + 0.09) * 10, Math.sin(a + 0.09) * 10); ctx.fill();
      }
    } else if (cos.aura === 'neon') {
      const hue = (t * 90) % 360;
      halo(64, `hsla(${hue},100%,60%,A)`, 0.5 * pulse);
      for (let k = 0; k < 3; k++) {
        ctx.strokeStyle = `hsla(${(hue + k * 40) % 360},100%,${k ? 62 : 80}%,${k ? 0.35 : 0.95})`;
        ctx.lineWidth = k ? 6 - k * 2 : 2; rr(-34 - k * 3, -33 - k * 3, 68 + k * 6, 46 + k * 6, 14); ctx.stroke();
      }
    } else if (cos.aura === 'flame') {
      halo(56, 'rgba(255,110,30,A)', 0.55 * pulse);
      for (let i = 0; i < 9; i++) {
        const x = -32 + i * 8, ph = t * 5 + i * 1.9, h = 26 + 14 * Math.sin(ph) + (i % 3) * 6, sway = Math.sin(ph * 0.8) * 4;
        const g = ctx.createLinearGradient(0, 14, 0, 14 - h);
        g.addColorStop(0, 'rgba(255,230,90,0.85)'); g.addColorStop(0.5, 'rgba(255,120,20,0.6)'); g.addColorStop(1, 'rgba(200,30,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 6, 14); ctx.quadraticCurveTo(x - 2 + sway, 14 - h * 0.55, x + sway, 14 - h); ctx.quadraticCurveTo(x + 2 + sway, 14 - h * 0.5, x + 6, 14); ctx.fill();
      }
    } else if (cos.aura === 'galaxy') {
      halo(72, 'rgba(120,70,255,A)', 0.5);
      halo(40, 'rgba(60,200,255,A)', 0.3);
      for (let i = 0; i < 14; i++) {
        const a = t * (0.6 + (i % 3) * 0.25) + i * 1.9, rx = 38 + (i % 4) * 9, ry = 18 + (i % 3) * 7;
        const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i * 2));
        ctx.fillStyle = `rgba(${i % 2 ? '200,220,255' : '255,220,255'},${tw})`;
        ctx.beginPath(); ctx.arc(Math.cos(a) * rx, Math.sin(a) * ry, 1.3 + (i % 3) * 0.6, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
  }
  if (cos.wings && cos.wings !== 'none') {
    const kind = cos.wings, flap = Math.sin(t * 3.2) * 0.16;
    ctx.save();
    ctx.lineJoin = 'round';
    for (const d of [-1, 1]) {
      ctx.save();
      ctx.translate(d * 4, -24);
      ctx.scale(d, 1);
      ctx.rotate(-flap);
      if (kind === 'angel' || kind === 'phoenix') {
        const fire = kind === 'phoenix';
        if (fire) ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 6; i++) {
          const a = -0.25 - i * 0.2, len = 40 - i * 3 + (fire ? Math.sin(t * 6 + i) * 3 : 0);
          ctx.save(); ctx.rotate(a);
          const g = ctx.createLinearGradient(0, 0, len, 0);
          if (fire) { g.addColorStop(0, '#ffeb3b'); g.addColorStop(0.6, '#ff6d00'); g.addColorStop(1, 'rgba(213,0,0,0.2)'); }
          else { g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#cfd8ff'); }
          ctx.fillStyle = g; ctx.strokeStyle = fire ? 'rgba(255,160,0,0.8)' : '#90a4ae'; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.ellipse(len / 2 + 4, 0, len / 2 + 2, 5.2 - i * 0.2, 0, 0, TAU); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
      } else if (kind === 'demon') {
        ctx.fillStyle = '#4a0f1c'; ctx.strokeStyle = '#1a0008'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, -34); ctx.quadraticCurveTo(20, -22, 28, -30); ctx.quadraticCurveTo(32, -14, 42, -12);
        ctx.quadraticCurveTo(34, -2, 40, 8); ctx.quadraticCurveTo(22, 2, 12, 12); ctx.quadraticCurveTo(8, 6, 0, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#b71c1c'; ctx.beginPath(); ctx.moveTo(1, 0); ctx.lineTo(10, -33); ctx.moveTo(4, 2); ctx.lineTo(28, -29); ctx.moveTo(5, 3); ctx.lineTo(41, -11); ctx.stroke();
      } else if (kind === 'butterfly') {
        const g = ctx.createLinearGradient(0, -30, 36, 10); g.addColorStop(0, '#ff80ab'); g.addColorStop(1, '#7e57c2');
        ctx.fillStyle = g; ctx.strokeStyle = '#4a148c'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(10, -44, 44, -38, 38, -12); ctx.bezierCurveTo(36, -4, 14, -2, 0, 0); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 2); ctx.bezierCurveTo(14, 2, 34, 6, 28, 22); ctx.bezierCurveTo(20, 28, 6, 14, 0, 2); ctx.fillStyle = '#ba68c8'; ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.85)'; for (const [x, y, r] of [[24, -22, 4], [30, -12, 2.5], [18, 12, 2.5]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
      } else if (kind === 'mech') {
        for (let i = 0; i < 4; i++) {
          ctx.save(); ctx.rotate(-0.2 - i * 0.26);
          const len = 44 - i * 4;
          ctx.fillStyle = i % 2 ? '#78909c' : '#90a4ae'; ctx.strokeStyle = '#263238'; ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.moveTo(2, -3); ctx.lineTo(len, -1.5); ctx.lineTo(len + 5, 0); ctx.lineTo(len, 3); ctx.lineTo(2, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = `rgba(0,229,255,${0.6 + 0.4 * Math.sin(t * 4 + i)})`; ctx.fillRect(10, -0.6, len - 12, 1.6);
          ctx.restore();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

/* ---------------------------- 포탄 궤적 ---------------------------- */
const RAINBOW = ['#ff1744', '#ff9100', '#ffea00', '#00e676', '#00b0ff', '#7c4dff', '#f50057'];

// 기본 연기가 아닌 궤적을 그렸으면 true
function customTrail(s, emit = P) {
  const kind = s.owner.cos && s.owner.cos.trail;
  if (!kind || kind === 'smoke' || s.isLava) return false;
  const x = s.x + fxRand(-2, 2), y = s.y + fxRand(-2, 2);
  if (kind === 'rainbow') {
    const color = RAINBOW[Math.floor(s.age * 14) % RAINBOW.length];
    emit(x, y, 0, 0, { life: 0.8, size: s.r * 1.25, grow: 2, color, grav: 0, kind: 'smoke', drag: 0.8 });
  } else if (kind === 'bubble') {
    emit(x, y, fxRand(-25, 25), fxRand(-30, 10), { life: fxRand(0.6, 1.1), size: fxRand(2, 4.5), grow: 3, color: Math.random() < 0.5 ? '#b3e5fc' : '#e1f5fe', grav: -0.08, kind: 'smoke', drag: 0.7 });
  } else if (kind === 'stardust') {
    emit(x, y, fxRand(-70, 70), fxRand(-70, 70), { life: fxRand(0.4, 0.8), size: fxRand(2, 3.6), color: Math.random() < 0.5 ? '#fff59d' : '#ffffff', grav: 0.1, kind: 'spark' });
  } else {
    emit(x, y, fxRand(-40, 40), fxRand(-60, 5), { life: fxRand(0.3, 0.6), size: s.r * fxRand(0.8, 1.4), color: FIRE_COLORS[(Math.random() * FIRE_COLORS.length) | 0], grav: -0.05, kind: 'spark' });
  }
  return true;
}

/* ---------------------------- 프로필 화면 ---------------------------- */
const profileModal = document.getElementById('profile-modal');
const profileOpen = () => profileModal.style.display === 'flex';
let previewRaf = 0, previewCtx = null;

const el = id => document.getElementById(id);

function openProfile() {
  releaseTouch();
  profileModal.style.display = 'flex';
  el('pf-nick').value = Profile.nick;
  el('pf-code').value = '';
  el('pf-cloud-code').textContent = '';
  cloudInfo();
  setProfileStatus(storageOk ? '' : '이 브라우저는 저장이 막혀 있어요. 창을 닫으면 기록이 사라질 수 있어요.');
  renderProfile();
}

function closeProfile() {
  profileModal.style.display = 'none';
  for (const k in keys) keys[k] = false;
  canvas.focus();
}

// ---------- 내 탱크 (꾸미기) ----------
const tankModal = document.getElementById('tank-modal');
const tankOpen = () => tankModal.style.display === 'flex';
let tankTab = 'color', tryOn = null, pendingBuy = '';

function openTank() {
  releaseTouch();
  tankModal.style.display = 'flex';
  tryOn = null; pendingBuy = '';
  setTankStatus('');
  renderTank();
  cancelAnimationFrame(previewRaf);
  let lastPreview = -Infinity;
  const loop = now => {
    if (!tankOpen()) return;
    if (now-lastPreview >= [100, 65, 32, 16][fxLv]) {
      drawPreview(); lastPreview = now;
    }
    previewRaf = requestAnimationFrame(loop);
  };
  loop(performance.now());
}

function closeTank() {
  tankModal.style.display = 'none';
  cancelAnimationFrame(previewRaf);
  for (const k in keys) keys[k] = false;
  canvas.focus();
}

function setTankStatus(text) { el('tk-status').textContent = text; }

function setProfileStatus(text) { el('pf-status').textContent = text; }

let hangarArt;
function makeHangar() {
  const [cv, c] = makeLayer(720, 360);
  c.scale(2, 2);
  const rect = (x, y, w, h, color) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
  const line = (x, y, ex, ey, color, width = 1) => {
    c.strokeStyle = color; c.lineWidth = width;
    c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
  };
  const wash = c.createRadialGradient(180, 92, 4, 180, 92, 178);
  wash.addColorStop(0, '#297581'); wash.addColorStop(0.7, '#102e42'); wash.addColorStop(1, '#061321');
  rect(0, 0, 360, 180, wash);
  for (let y = 13; y < 126; y += 10) rect(0, y, 360, 1, '#08233566');
  for (const x of [10, 62, 284, 336]) {
    rect(x, 0, 14, 132, '#071525'); rect(x + 2, 0, 3, 132, '#244455');
    for (let y = 14; y < 116; y += 24) line(x + 3, y, x + 12, y + 18, '#193647', 3);
    c.shadowColor = '#26ffed'; c.shadowBlur = 11;
    rect(x + 7, 38, 2, 50, '#78fff1'); c.shadowBlur = 0;
    rect(x - 4, 97, 22, 31, '#112436');
    for (let i = 0; i < 3; i++) rect(x, 104 + i * 4, 13, 1, '#396071');
  }
  rect(0, 0, 360, 12, '#061523');
  for (const x of [39, 135, 231]) {
    rect(x, 9, 90, 6, '#1c4353');
    c.shadowBlur = 14; rect(x + 4, 11, 82, 2, '#cbffff'); c.shadowBlur = 0;
    const beam = c.createLinearGradient(0, 13, 0, 132);
    beam.addColorStop(0, '#7fffee32'); beam.addColorStop(1, '#25d6df00');
    c.fillStyle = beam; c.beginPath(); c.moveTo(x + 4, 13); c.lineTo(x + 86, 13);
    c.lineTo(x + 138, 132); c.lineTo(x - 48, 132); c.fill();
  }
  rect(0, 126, 360, 54, '#0b1d2c');
  for (let x = -220; x < 600; x += 48) line(180 + (x - 180) * 0.36, 126, x, 180, '#234454');
  for (const y of [130, 137, 150, 171]) rect(0, y, 360, 1, '#193c4e');
  for (const [y, w, h, col] of [[144,139,23,'#020c18'],[140,139,22,'#284957'],[138,138,21,'#0b1928'],[138,128,19,'#39e4d3'],[138,126,18,'#1a3645'],[138,110,14,'#102837']]) {
    c.fillStyle = col; c.beginPath(); c.ellipse(180, y, w, h, 0, 0, TAU); c.fill();
  }
  for (let x = 145; x < 219; x += 8) line(x, 161, x + 3, 158, '#ffc460', 4);
  return cv;
}

// 전투와 같은 입자 생성기와 그리기를 사용하되, 미리보기 입자는 전투에 섞이지 않는다.
const previewCloud = [];
let previewTime = -1, previewTrailId = '';
function previewTrail(cos, time, at) {
  if (cos.trail !== previewTrailId || time < previewTime) {
    previewCloud.length = 0;
    previewTime = -1;
    previewTrailId = cos.trail;
  }
  for (let i = Math.max(0, Math.floor(previewTime / 0.022) + 1); i * 0.022 <= Math.min(time, 1.6); i++) {
    const age = i * 0.022, point = at(age / 1.6);
    const emit = (x, y, vx, vy, o) => previewCloud.push({ x, y, vx, vy, birth: age, max: o.life, ...o });
    if (!customTrail({ ...point, age, r: 4, owner: { cos } }, emit)) {
      emit(point.x, point.y, 0, -6, { life: 0.75, size: 4, grow: 10, color: '#bdbdbd', kind: 'smoke' });
    }
  }
  previewTime = time;
  const visible = [];
  for (const p of previewCloud) {
    const dt = time - p.birth;
    if (dt >= p.max) continue;
    visible.push({ ...p, life: p.max - dt, x: p.x + p.vx * dt, y: p.y + p.vy * dt + 140 * (p.grav || 0) * dt * dt, size: p.size + (p.grow || 0) * dt });
  }
  drawParticleList(visible);
}

function drawPreview() {
  const cv = el('pf-preview');
  if (!previewCtx) previewCtx = cv.getContext('2d');
  const main = ctx;
  ctx = previewCtx; // 게임과 똑같은 그림 함수를 미리보기 캔버스에 사용
  try {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    const sc = cv.width / 360;
    ctx.scale(sc, sc);
    if (!hangarArt) hangarArt = makeHangar();
    ctx.drawImage(hangarArt, 0, 0, 360, 180);
    if (document.body.classList.contains('xmas')) {
      ctx.save();
      ctx.scale(360 / W, 180 / H);
      drawSnow(68, 0.9, 64, 610);
      ctx.scale(1, 1.9);
      drawStringLights();
      ctx.restore();
      drawXmasTree(39, 132, 81);
      drawGift(20, 143, 23, 18, '#cc2946', '#ffda7e');
      drawGift(48, 147, 19, 14, '#1b8774', '#fff0c1');
    }
    const cur = { ...Profile };
    if (tryOn) cur[tryOn.type] = tryOn.key;
    const color = COSMETICS.color[cur.color].value || PLAYER_DEFS[0].color;
    // 날아가는 포탄과 궤적 미리보기
    const firing = ['shell', 'trail', 'boom'].includes(tankTab);
    if (firing) {
      const T = G.time % 2.3, t = Math.min(1, T / 1.6), boomT = (T - 1.6) / 0.7;
      const muzzle = muzzlePos({ x: 112, y: 137, tilt: 0, stats: { tankScale: 1.65 } }, 26 * Math.PI / 180);
      const at = q => ({ x: lerp(muzzle.x, 333, q), y: lerp(muzzle.y, 112, q) - q * (1 - q) * 141 });
      previewTrail(cur, T, at);
      const head = at(t), shellItem = COSMETICS.shell[cur.shell];
      if (boomT < 0) {
        if (shellItem && cur.shell !== cosDefault('shell')) { ctx.save(); ctx.translate(head.x, head.y); ctx.rotate(G.time * 7); emojiAt(shellItem.icon, 0, 0, 20); ctx.restore(); }
        else { ctx.beginPath(); ctx.arc(head.x, head.y, 6, 0, TAU); ctx.fill(); }
      } else if (boomT < 1) { // 착탄: 고른 폭발 효과 미리보기
        const k = cur.boom, ex = 333, ey = 112, q = boomT, emo = BOOM_EMOJI[k];
        ctx.globalAlpha = 1 - q; ctx.strokeStyle = '#ffcc80'; ctx.lineWidth = 3 * (1 - q) + 1;
        ctx.beginPath(); ctx.arc(ex, ey, 6 + q * 34, 0, TAU); ctx.stroke();
        const cols = k === 'confetti' ? COS_CONFETTI : k === 'thunderb' ? ['#80d8ff', '#fff', '#b388ff'] : k === 'rainbowb' ? RAINBOW : ['#ff1744', '#ffea00', '#00e676', '#40c4ff', '#e040fb', '#fff'];
        for (let n = 0; n < 14; n++) {
          const a = n * 2.399, d = q * (36 + (n % 4) * 14), px = ex + Math.cos(a) * d, py = ey + Math.sin(a) * d + q * q * 26;
          ctx.globalAlpha = 1 - q;
          if (emo) emojiAt(emo[n % emo.length], px, py, 13);
          else if (k === 'confetti' || k === 'firework' || k === 'thunderb' || k === 'rainbowb') { ctx.fillStyle = cols[n % cols.length]; ctx.fillRect(px - 2, py - 2, 4, 4); }
        }
        ctx.globalAlpha = 1;
      }
    }
    drawTank({
      preview: true, x: firing ? 112 : 162, y: 137, tilt: 0, air: false, alive: true, hitFlash: 0, recoil: 0, tread: 0, wheel: 0, side: 1, angle: firing ? 26 : 16, aimDir: 1,
      color, cos: cur, stats: { tankScale: firing ? 1.65 : 2.35 }, name: ''
    });
  } finally {
    ctx = main;
  }
}

function renderTank() {
  for (const t of document.querySelectorAll('.tk-tab')) t.classList.toggle('on', t.dataset.tab === tankTab);
  for (const type of Object.keys(COSMETICS)) el('pf-' + type).classList.toggle('on', type === tankTab);
  el('pf-upg').classList.toggle('on', tankTab === 'upg');
  renderUpgrades();
  const names = COS_NAMES;
  el('tk-money').textContent = `💵 $${Profile.money}`;
  el('tk-name').textContent = Profile.nick || 'P1';
  const preview = el('pf-preview');
  if (menuMotion() && tankOpen()) {
    preview.animate([{opacity:.78,scale:'.985'},{opacity:1,scale:'1'}],{duration:180,easing:'ease-out'});
  }
  const sum = el('tk-sum'); sum.textContent = '';
  for (const type of COS_TYPES) {
    const item = COSMETICS[type][Profile[type]];
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tk-slot' + (tankTab === type ? ' on' : ''); b.title = `${names[type]}: ${item.name}`;
    if (type === 'color') { const dot = document.createElement('i'); dot.style.background = item.value || 'conic-gradient(#4fc3f7,#ff8a65,#69f0ae,#ffd54f,#4fc3f7)'; b.appendChild(dot); }
    else {
      const basic = Profile[type] === cosDefault(type);
      const symbol = basic ? COS_TABS.find(t => t[0] === type)[1].split(' ')[0] : item.icon;
      b.appendChild(document.createTextNode(symbol));
      b.classList.toggle('basic', basic);
    }
    const lb = document.createElement('em'); lb.textContent = Profile[type] === cosDefault(type) ? names[type] : item.name; b.appendChild(lb);
    b.addEventListener('click', () => { tankTab = type; pendingBuy = ''; tryOn = null; setTankStatus(''); Sfx.cardMove(); renderTank(); });
    sum.appendChild(b);
  }
  // 목록 머리글: 지금 보는 탭과 해금 수
  if (tankTab === 'upg') { el('tk-gtitle').textContent = '🔧 강화'; el('tk-gcount').textContent = '달러로 능력치를 올려요'; }
  else {
    const tab = COS_TABS.find(t => t[0] === tankTab), keys = Object.keys(COSMETICS[tankTab]);
    el('tk-gtitle').textContent = tab ? tab[1] : '';
    el('tk-gcount').textContent = `해금 ${keys.filter(k => cosmeticUnlocked(tankTab, k, Profile.stats)).length} / ${keys.length}`;
  }
  const on = document.querySelector('.tk-tab.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  for (const type of Object.keys(COSMETICS)) {
    const box = el('pf-' + type);
    box.textContent = '';
    for (const [key, item] of Object.entries(COSMETICS[type])) {
      const open = cosmeticUnlocked(type, key, Profile.stats);
      const a = item.need ? ACHIEVEMENTS.find(x => x.id === item.need) : null;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'tk-item' + (Profile[type] === key ? ' on' : '') + (open ? '' : ' locked');
      const art = document.createElement('div'); art.className = 'art';
      if (type === 'color') {
        const dot = document.createElement('i');
        dot.style.background = item.value || 'conic-gradient(#4fc3f7,#ff8a65,#69f0ae,#ffd54f,#4fc3f7)';
        art.appendChild(dot);
      } else {
        const icon = document.createElement('b'); icon.textContent = item.icon; art.appendChild(icon);
      }
      b.appendChild(art);
      const label = document.createElement('span');
      label.textContent = (open ? '' : '🔒 ') + item.name;
      b.appendChild(label);
      const sub = document.createElement('small');
      const id = type + ':' + key;
      if (Profile[type] === key) sub.textContent = '✔ 장착 중';
      else if (!open && item.passLevel) sub.textContent = `🎄 패스 Lv.${item.passLevel}`;
      else if (open) sub.textContent = '장착 가능';
      else if (!open && item.price) { b.classList.add('shop'); if (pendingBuy === id) b.classList.add('pend'); sub.textContent = `$${item.price}`; }
      else if (!open && a) {
        sub.textContent = a.desc;
        const bar = document.createElement('div'); bar.className = 'bar';
        const f = document.createElement('i'); f.style.width = Math.min(100, Math.round(Math.min(Profile.stats[a.stat], a.goal) / a.goal * 100)) + '%';
        bar.appendChild(f); b.append(sub, bar);
      }
      if (!b.contains(sub)) b.appendChild(sub);
      b.addEventListener('click', () => {
        if (!open && item.passLevel) {
          pendingBuy = ''; tryOn = { type, key }; renderTank();
          setTankStatus(`🎄 「${item.name}」 미리보기 · 크리스마스 패스 ${item.passLevel}레벨 보상`);
          return;
        }
        if (!open && item.price) {
          if (pendingBuy === id) {
            if (Profile.money < item.price) { setTankStatus(`💸 달러가 부족해요 (필요 $${item.price} · 보유 $${Profile.money})`); return; }
            Profile.money -= item.price; Profile.owned.push(id); Profile[type] = key; pendingBuy = ''; tryOn = null;
            saveProfile(); Sfx.synergy(); setTankStatus(`✅ 「${item.name}」 구매 완료!`); renderTank();
          } else {
            pendingBuy = id; tryOn = { type, key }; Sfx.cardMove();
            setTankStatus(`👀 미리보기 중 · 「${item.name}」 $${item.price} — 한 번 더 누르면 구매 (보유 $${Profile.money})`); renderTank();
          }
          return;
        }
        if (!open) {
          setTankStatus(`🔒 「${a.name}」 업적으로 해금: ${a.desc} (${Math.min(Profile.stats[a.stat], a.goal)}/${a.goal})`);
          return;
        }
        pendingBuy = ''; tryOn = null;
        Profile[type] = key;
        saveProfile(); Sfx.cardMove(); setTankStatus('');
        renderTank();
      });
      box.appendChild(b);
    }
  }
}

function renderUpgrades() {
  const box = el('pf-upg'); box.textContent = '';
  const note = document.createElement('div');
  note.style.cssText = 'grid-column:1/-1;font-size:12px;color:#9aa0c8';
  note.textContent = '온라인 일반전은 각자 적용 · AI전·로컬전·원정은 P1 적용 · 클래식·일일 도전 제외';
  box.appendChild(note);
  for (const [key, u] of Object.entries(UPGRADES)) {
    const lv = Profile.upg[key] || 0, id = 'upg:' + key, max = lv >= UPG_MAX;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tk-item shop' + (max ? ' on' : '') + (pendingBuy === id ? ' pend' : '');
    const art = document.createElement('div'); art.className = 'art';
    const ic = document.createElement('b'); ic.textContent = u.icon; art.appendChild(ic); b.appendChild(art);
    const nm = document.createElement('span'); nm.textContent = `${u.name} Lv.${lv}/${UPG_MAX}`; b.appendChild(nm);
    const bar = document.createElement('div'); bar.className = 'bar';
    const f = document.createElement('i'); f.style.width = (lv / UPG_MAX * 100) + '%'; bar.appendChild(f); b.appendChild(bar);
    const eff = document.createElement('small'); eff.textContent = lv ? u.now(lv) : u.per; b.appendChild(eff);
    const pr = document.createElement('small'); pr.textContent = max ? '✔ 최대' : `Lv.${lv + 1} $${UPG_COST[lv]}`; b.appendChild(pr);
    b.addEventListener('click', () => {
      if (max) { setTankStatus(`${u.name}은 최대 단계예요`); return; }
      const cost = UPG_COST[lv];
      if (pendingBuy === id) {
        if (Profile.money < cost) { setTankStatus(`💸 달러가 부족해요 (필요 $${cost} · 보유 $${Profile.money})`); return; }
        Profile.money -= cost; Profile.upg[key] = lv + 1; pendingBuy = '';
        for (const p of players) p.stats = buildStats(p);
        saveProfile(); Sfx.synergy(); setTankStatus(`✅ ${u.name} Lv.${lv + 1} 강화! (${u.now(lv + 1)})`); renderTank();
      } else {
        pendingBuy = id; Sfx.cardMove();
        setTankStatus(`🔧 ${u.name} Lv.${lv + 1}: ${u.per} · $${cost} — 한 번 더 누르면 강화 (보유 $${Profile.money})`); renderTank();
      }
    });
    box.appendChild(b);
  }
}

function renderProfile() {
  renderTank();
  const list = el('pf-achievements');
  list.textContent = '';
  let count = 0;
  for (const a of ACHIEVEMENTS) {
    const have = Profile.dev ? a.goal : Math.min(Profile.stats[a.stat], a.goal), done = have >= a.goal;
    if (done) count++;
    const row = document.createElement('div');
    row.className = 'pf-ach' + (done ? ' done' : '');
    const icon = document.createElement('b'); icon.textContent = a.icon;
    const text = document.createElement('span'); text.textContent = `${a.name} · ${a.desc}`;
    const prog = document.createElement('em'); prog.textContent = done ? '✅' : `${have}/${a.goal}`;
    row.append(icon, text, prog);
    list.appendChild(row);
  }
  renderProgress();
  el('pf-dev-off').hidden = !Profile.dev;
  el('pf-ach-title').textContent = `🏅 업적 ${count} / ${ACHIEVEMENTS.length}`;
}

function exportBackup() {
  const bytes = new TextEncoder().encode(JSON.stringify(Profile));
  return BACKUP_PREFIX + btoa(String.fromCharCode(...bytes));
}
// 실패하면 { error: '이유' }, 성공하면 { profile }. 개발자 모드는 코드로 넘어오지 않음(개발자 코드를 다시 입력)
function parseBackup(code) {
  const text = String(code).replace(/\s+/g, '');
  if (!text.startsWith(BACKUP_PREFIX)) return { error: '백업 코드가 앞부분부터 복사되지 않았어요. 처음부터 끝까지 전부 붙여넣어 주세요.' };
  let data;
  try {
    const bytes = Uint8Array.from(atob(text.slice(BACKUP_PREFIX.length)), c => c.charCodeAt(0));
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch (e) { return { error: '코드가 중간에 잘렸거나 글자가 섞였어요. 다시 복사해 주세요.' }; }
  if (!data || typeof data.stats !== 'object') return { error: '백업 코드 내용이 올바르지 않아요.' };
  if (data.xp === undefined) return { error: '레벨 시스템(v1.3) 이전에 만든 코드예요. 원래 기기에서 새로 만든 코드가 필요해요.' };
  return { profile: cleanProfile({ ...data, dev: false }) };
}
const profileSummary = p => `Lv.${levelInfo(p.xp).level} · 도감 ${p.codex.length}장 · ${p.stats.played}판 플레이`;

el('pf-nick').addEventListener('input', e => { Profile.nick = cleanNick(e.target.value); saveProfile(); });
el('pf-nick').addEventListener('keydown', e => { if (e.key === 'Enter') e.target.blur(); });
el('pf-close').addEventListener('click', closeProfile);
el('tk-close').addEventListener('click', closeTank);
el('pf-open-tank').addEventListener('click', () => { closeProfile(); openTank(); });
function tabLabel(b, label) { // '🎨 색상' → 위에 큰 이모지, 아래에 짧은 이름
  const i = label.indexOf(' '), em = document.createElement('span'), tx = document.createElement('span');
  em.className = 'em'; em.textContent = i > 0 ? label.slice(0, i) : label; tx.textContent = i > 0 ? label.slice(i + 1) : '';
  b.textContent = ''; b.append(em, tx);
}
{ // 꾸미기 탭·목록을 데이터에서 만들어 넣음
  const tabs = el('tk-tabs'), upgTab = tabs.querySelector('[data-tab="upg"]'), upgGrid = el('pf-upg');
  tabLabel(upgTab, upgTab.textContent); upgTab.classList.remove('on');
  for (const old of [...tabs.querySelectorAll('.tk-tab')]) if (old.dataset.tab !== 'upg') old.remove();
  for (const old of document.querySelectorAll('.tk-grid')) if (old.id !== 'pf-upg') old.remove();
  for (const [type, label] of COS_TABS) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tk-tab'; b.dataset.tab = type; tabLabel(b, label);
    tabs.insertBefore(b, upgTab);
    const g = document.createElement('div'); g.className = 'tk-grid'; g.id = 'pf-' + type;
    upgGrid.parentNode.insertBefore(g, upgGrid);
  }
}
for (const t of document.querySelectorAll('.tk-tab')) t.addEventListener('click', () => { tankTab = t.dataset.tab; pendingBuy = ''; tryOn = null; setTankStatus(''); Sfx.cardMove(); renderTank(); });
el('tk-random').addEventListener('click', () => {
  for (const type of Object.keys(COSMETICS)) {
    const ok = Object.keys(COSMETICS[type]).filter(k => cosmeticUnlocked(type, k, Profile.stats));
    Profile[type] = ok[Math.floor(Math.random() * ok.length)];
  }
  saveProfile(); Sfx.cardMove(); renderTank();
});
el('pf-export').addEventListener('click', () => {
  const box = el('pf-code');
  box.value = exportBackup();
  box.select();
  const manual = () => setProfileStatus('코드를 길게 누르거나 Ctrl+C 로 복사해 두세요.');
  if (navigator.clipboard) navigator.clipboard.writeText(box.value).then(() => setProfileStatus('백업 코드를 복사했어요. 메모장 등에 보관하세요.'), manual);
  else manual();
});
el('pf-import').addEventListener('click', () => {
  const result = parseBackup(el('pf-code').value);
  if (result.error) { setProfileStatus(result.error); return; }
  const next = result.profile;
  if (!window.confirm(`지금 기록(${profileSummary(Profile)})을 지우고\n백업 기록(${profileSummary(next)})으로 바꿀까요?`)) return;
  Profile = next; saveProfile();
  el('pf-nick').value = Profile.nick;
  renderProfile();
  setProfileStatus('불러오기 완료!');
});

/* ---------------------------- 개발자 코드 ---------------------------- */
// 코드 원문 대신 해시만 저장 (서버가 없는 게임이라 완전한 보안은 아님)
const DEV_HASH = 0x26b87243;
function codeHash(text) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(text)) h = Math.imul(h ^ b, 0x01000193) >>> 0;
  return h;
}
function submitDevCode() {
  const input = el('pf-dev-input'), ok = codeHash(input.value) === DEV_HASH;
  input.value = '';
  if (!ok) { setProfileStatus('개발자 코드가 맞지 않아요.'); el('pf-dev-msg').textContent = '❌ 코드가 맞지 않아요.'; return; }
  Profile.dev = true;
  saveProfile(); renderProfile(); Sfx.synergy();
  el('pf-dev-msg').textContent = '✅ 개발자 모드: 업적·꾸미기·코어·칭호 해금! 메인 메뉴 오른쪽 아래 「👑 신 모드」에서 설정하세요.';
  setProfileStatus('✅ 모든 업적·꾸미기 해금!');
}
el('pf-dev-apply').addEventListener('click', submitDevCode);
el('pf-dev-input').addEventListener('keydown', e => { if (e.key === 'Enter') submitDevCode(); });
el('pf-dev-off').addEventListener('click', () => {
  Profile.dev = false;
  Profile = cleanProfile(Profile); // 아직 해금하지 않은 장식은 기본으로 되돌림
  saveProfile(); renderProfile();
  el('pf-dev-msg').textContent = '개발자 모드를 껐어요. 신 모드에서 바꾼 레벨·기록은 남아 있어요.';
  setProfileStatus('');
});

/* ---------------------------- 레벨 · 코어 · 칭호 · 전적 ---------------------------- */
function chipButton(on, locked, title, sub, onPick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'pf-chip' + (on ? ' on' : '') + (locked ? ' locked' : '');
  b.disabled = locked;
  const head = document.createElement('b'), body = document.createElement('span');
  head.textContent = title; body.textContent = sub;
  b.append(head, body);
  b.onclick = () => { onPick(); saveProfile(); renderProfile(); Sfx.cardPick(); };
  return b;
}

function renderProgress() {
  const info = levelInfo(Profile.xp), rank = rankOf(info.level);
  el('pf-lv').textContent = `Lv.${info.level} · ${rank.name}`;
  el('pf-xpbar').style.width = `${info.need ? (info.into / info.need) * 100 : 100}%`;
  el('pf-xpbar').style.background = rank.color;
  el('pf-xptext').textContent = info.need ? `다음 레벨까지 ${info.need - info.into} XP (총 ${Profile.xp} XP)` : `만렙! (총 ${Profile.xp} XP)`;
  const badge = el('pf-badge').getContext('2d'), main = ctx;
  badge.clearRect(0, 0, 64, 64);
  ctx = badge; drawRankBadge(32, 36, info.level, 44); ctx = main;

  el('pf-core').replaceChildren(...Object.entries(CORES).map(([id, c]) => {
    const open = coreUnlocked(id);
    return chipButton(Profile.core === id, !open, `${c.icon} ${c.name}${open ? '' : ` 🔒 Lv.${c.lv}`}`, c.desc, () => { Profile.core = id; });
  }));

  el('pf-titles').replaceChildren(
    chipButton(!Profile.title, false, '칭호 없음', '아무것도 표시하지 않음', () => { Profile.title = ''; }),
    ...Object.entries(TITLES).filter(([, t]) => !t.devOnly || Profile.dev).map(([id, t]) => {
      const open = titleUnlocked(id);
      return chipButton(Profile.title === id, !open, `${open ? '🎖️' : '🔒'} ${t.name}`, open ? t.desc : `${t.desc} (${Math.min(t.val(), titleGoal(t))}/${titleGoal(t)})`, () => { Profile.title = id; });
    }));

  const s = Profile.stats, lost = Math.max(0, s.played - s.wins);
  const rows = [
    ['승 / 패', `${s.wins} / ${lost}`], ['승률', s.played ? `${Math.round((s.wins / s.played) * 100)}%` : '-'],
    ['총 킬', rec('kills')], ['총 피해량', rec('damage')], ['최장거리 명중', `${rec('longest')}m`], ['위성 격추', s.sats],
    ['롱 샷', rec('longshots')], ['퍼펙트 발사', rec('perfects')], ['드럼통 폭발', rec('barrels')], ['역전 우승', rec('comebacks')],
    ['최대 콤보', rec('bestCombo')], ['도감', `${codexFound()} / ${CARD_POOL.length}`],
    ['선호 카드 (도감에서 지정)', Profile.favs.map(id => CARD_DEFS[id].icon).join(' ') || '없음']
  ];
  el('pf-records').replaceChildren(...rows.map(([label, value]) => {
    const box = document.createElement('div'), v = document.createElement('b');
    v.textContent = value;
    box.append(label, v);
    return box;
  }));
}

// 메인 메뉴 왼쪽 위의 내 정보
function drawTitleProfile() {
  const info = levelInfo(Profile.xp), rank = rankOf(info.level), x = 22, y = 20;
  const name = Profile.nick || '이름 없는 포수', title = myTitleText();
  ctx.save();
  ctx.fillStyle = 'rgba(10,11,36,0.85)'; rr(x, y, 330, 88, 18); ctx.fill();
  ctx.strokeStyle = rankColor(rank); ctx.lineWidth = 2.5; ctx.stroke();
  drawRankBadge(x + 44, y + 47, info.level, 52);
  ctx.textAlign = 'left';
  ctx.font = `900 20px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(name, x + 86, y + 30, 230);
  ctx.font = `bold 14px ${FONT}`; ctx.fillStyle = title ? '#fff59d' : '#9aa0c8';
  ctx.fillText(title ? `「${title}」` : `${rank.name} 계급`, x + 86, y + 52, 230);
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(x + 86, y + 62, 224, 12, 6); ctx.fill();
  const frac = info.need ? info.into / info.need : 1;
  if (frac > 0.03) { ctx.fillStyle = rankColor(rank); rr(x + 86, y + 62, 224 * frac, 12, 6); ctx.fill(); }
  ctx.restore();
}
