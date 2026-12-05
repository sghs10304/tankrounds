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
    shadow: { name: '그림자', value: '#78818f', need: 'play15' }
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
    wizard: { name: '마법사 모자', icon: '🧙', need: 'win10' }
  },
  trail: {
    smoke: { name: '연기', icon: '💨' },
    bubble: { name: '비눗방울', icon: '🫧' },
    rainbow: { name: '무지개', icon: '🌈', need: 'rounds10' },
    stardust: { name: '별가루', icon: '✨', need: 'legend1' },
    flame: { name: '불꽃', icon: '🔥', need: 'rounds30' }
  }
};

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

const cosmeticUnlocked = (type, key, stats) => {
  const item = COSMETICS[type][key];
  if (!item) return false;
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
  const pick = (type, key, fallback) => typeof key === 'string' && Object.hasOwn(COSMETICS[type], key) && (dev || cosmeticUnlocked(type, key, stats)) ? key : fallback;
  return {
    ...cleanProgress(src, dev),
    nick: cleanNick(src.nick), stats, dev,
    color: pick('color', src.color, 'auto'), hat: pick('hat', src.hat, 'none'), trail: pick('trail', src.trail, 'smoke')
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
const publicProfile = () => ({
  nick: Profile.nick, color: Profile.color, hat: Profile.hat, trail: Profile.trail,
  pid: Profile.pid,
  sum: { played: Profile.stats.played, wins: Profile.stats.wins, kills: rec('kills'), longest: rec('longest'), combo: rec('bestCombo') },
  lv: myLevel(), titleText: myTitleText(), core: Profile.core, favs: Profile.favs.slice(), favW: godOn() ? Profile.god.favWeight : FAV_WEIGHT
});

// 상대가 보낸 값: 알고 있는 꾸미기만 허용 (해금 여부는 상대 기기의 기록이라 확인하지 않음)
function cleanPublic(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const known = (type, key, fallback) => typeof key === 'string' && Object.hasOwn(COSMETICS[type], key) ? key : fallback;
  return {
    nick: cleanNick(src.nick), color: known('color', src.color, 'auto'), hat: known('hat', src.hat, 'none'), trail: known('trail', src.trail, 'smoke'),
    lv: Math.floor(num(src.lv, 1, MAX_LEVEL, 1)), titleText: cleanTitle(src.titleText),
    core: typeof src.core === 'string' && Object.hasOwn(CORES, src.core) ? src.core : 'none',
    favs: cardIds(src.favs, 5), favW: num(src.favW, 1, 10, FAV_WEIGHT),
    pid: typeof src.pid === 'string' && PID_RE.test(src.pid) ? src.pid : '',
    sum: Object.fromEntries(['played', 'wins', 'kills', 'longest', 'combo'].map(k => [k, Math.floor(num(src.sum && src.sum[k], 0, 9999999, 0))]))
  };
}

function applyProfiles(list, mode) {
  const owned = Net.active ? (Net.profiles || {}) : { 0: publicProfile() };
  const used = [];
  for (const p of list) {
    const prof = owned[p.id];
    p.cos = { hat: prof ? prof.hat : 'none', trail: prof ? prof.trail : 'smoke' };
    applyLoadout(p, prof);
    if (!prof) continue;
    if (prof.nick) p.name = prof.nick;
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
  }
  ctx.restore();
}

/* ---------------------------- 포탄 궤적 ---------------------------- */
const RAINBOW = ['#ff1744', '#ff9100', '#ffea00', '#00e676', '#00b0ff', '#7c4dff', '#f50057'];

// 기본 연기가 아닌 궤적을 그렸으면 true
function customTrail(s) {
  const kind = s.owner.cos && s.owner.cos.trail;
  if (!kind || kind === 'smoke' || s.isLava) return false;
  const x = s.x + fxRand(-2, 2), y = s.y + fxRand(-2, 2);
  if (kind === 'rainbow') {
    const color = RAINBOW[Math.floor(s.age * 14) % RAINBOW.length];
    P(x, y, 0, 0, { life: 0.8, size: s.r * 1.25, grow: 2, color, grav: 0, kind: 'smoke', drag: 0.8 });
  } else if (kind === 'bubble') {
    P(x, y, fxRand(-25, 25), fxRand(-30, 10), { life: fxRand(0.6, 1.1), size: fxRand(2, 4.5), grow: 3, color: Math.random() < 0.5 ? '#b3e5fc' : '#e1f5fe', grav: -0.08, kind: 'smoke', drag: 0.7 });
  } else if (kind === 'stardust') {
    P(x, y, fxRand(-70, 70), fxRand(-70, 70), { life: fxRand(0.4, 0.8), size: fxRand(2, 3.6), color: Math.random() < 0.5 ? '#fff59d' : '#ffffff', grav: 0.1, kind: 'spark' });
  } else {
    P(x, y, fxRand(-40, 40), fxRand(-60, 5), { life: fxRand(0.3, 0.6), size: s.r * fxRand(0.8, 1.4), color: FIRE_COLORS[(Math.random() * FIRE_COLORS.length) | 0], grav: -0.05, kind: 'spark' });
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
let tankTab = 'color';

function openTank() {
  releaseTouch();
  tankModal.style.display = 'flex';
  setTankStatus('');
  renderTank();
  cancelAnimationFrame(previewRaf);
  const loop = () => { if (!tankOpen()) return; drawPreview(); previewRaf = requestAnimationFrame(loop); };
  loop();
}

function closeTank() {
  tankModal.style.display = 'none';
  cancelAnimationFrame(previewRaf);
  for (const k in keys) keys[k] = false;
  canvas.focus();
}

function setTankStatus(text) { el('tk-status').textContent = text; }

function setProfileStatus(text) { el('pf-status').textContent = text; }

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
    // 무대: 하늘 그라데이션 + 먼 산 + 땅
    const sky = ctx.createLinearGradient(0, 0, 0, 180);
    sky.addColorStop(0, '#2b2a7a'); sky.addColorStop(1, '#6b4fa8');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 360, 180);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 18; i++) { ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(G.time * 1.3 + i * 1.7)); ctx.fillRect((i * 97) % 360, (i * 53) % 90, 1.5, 1.5); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3a3280';
    ctx.beginPath(); ctx.moveTo(0, 150); for (let x = 0; x <= 360; x += 40) ctx.lineTo(x, 118 + ((x / 40) % 2) * 22 + Math.sin(x) * 6); ctx.lineTo(360, 180); ctx.lineTo(0, 180); ctx.fill();
    ctx.fillStyle = '#2a7a4a'; ctx.fillRect(0, 158, 360, 22);
    ctx.fillStyle = '#35a05f'; ctx.fillRect(0, 158, 360, 4);
    const color = COSMETICS.color[Profile.color].value || PLAYER_DEFS[0].color;
    // 날아가는 포탄과 궤적 미리보기
    const t = (G.time % 1.6) / 1.6;
    const at = q => ({ x: 190 + q * 150, y: 112 - Math.sin(q * Math.PI) * 78 });
    for (let i = 14; i >= 1; i--) {
      const q = t - i * 0.028;
      if (q < 0) continue;
      const pt = at(q), fade = 1 - i / 16;
      const kind = Profile.trail;
      const col = kind === 'rainbow' ? RAINBOW[i % RAINBOW.length] : kind === 'bubble' ? '#b3e5fc' : kind === 'stardust' ? '#fff59d' : kind === 'flame' ? FIRE_COLORS[i % FIRE_COLORS.length] : '#bdbdbd';
      ctx.globalAlpha = fade; ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y + (kind === 'stardust' || kind === 'bubble' ? Math.sin(i * 2.3) * 5 : 0), kind === 'stardust' ? 2.6 : 3 + i * 0.22, 0, TAU);
      if (kind === 'bubble') ctx.stroke(); else ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.fillStyle = '#fff';
    const head = at(t); ctx.beginPath(); ctx.arc(head.x, head.y, 6, 0, TAU); ctx.fill();
    drawTank({
      preview: true, x: 110, y: 158, tilt: 0, air: false, alive: true, hitFlash: 0, recoil: 0, tread: 0, wheel: 0, side: 1, angle: 42, aimDir: 1,
      color, cos: { hat: Profile.hat }, stats: { tankScale: 2.1 }, name: ''
    });
  } finally {
    ctx = main;
  }
}

function renderTank() {
  for (const t of document.querySelectorAll('.tk-tab')) t.classList.toggle('on', t.dataset.tab === tankTab);
  for (const type of Object.keys(COSMETICS)) el('pf-' + type).classList.toggle('on', type === tankTab);
  const names = { color: '색상', hat: '머리 장식', trail: '포탄 궤적' };
  el('tk-name').textContent = Profile.nick || 'P1';
  const sum = el('tk-sum'); sum.textContent = '';
  for (const type of ['color', 'hat', 'trail']) {
    const row = document.createElement('div');
    const l = document.createElement('span'); l.textContent = names[type];
    const v = document.createElement('b'); v.textContent = COSMETICS[type][Profile[type]].name;
    row.append(l, v); sum.appendChild(row);
  }
  for (const type of Object.keys(COSMETICS)) {
    const box = el('pf-' + type);
    box.textContent = '';
    for (const [key, item] of Object.entries(COSMETICS[type])) {
      const open = Profile.dev || cosmeticUnlocked(type, key, Profile.stats);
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
      if (Profile[type] === key) sub.textContent = '✔ 장착 중';
      else if (!open && a) {
        sub.textContent = a.desc;
        const bar = document.createElement('div'); bar.className = 'bar';
        const f = document.createElement('i'); f.style.width = Math.min(100, Math.round(Math.min(Profile.stats[a.stat], a.goal) / a.goal * 100)) + '%';
        bar.appendChild(f); b.append(sub, bar);
      }
      if (!b.contains(sub)) b.appendChild(sub);
      b.addEventListener('click', () => {
        if (!open) {
          setTankStatus(`🔒 「${a.name}」 업적으로 해금: ${a.desc} (${Math.min(Profile.stats[a.stat], a.goal)}/${a.goal})`);
          return;
        }
        Profile[type] = key;
        saveProfile(); Sfx.cardMove(); setTankStatus('');
        renderTank();
      });
      box.appendChild(b);
    }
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
for (const t of document.querySelectorAll('.tk-tab')) t.addEventListener('click', () => { tankTab = t.dataset.tab; Sfx.cardMove(); renderTank(); });
el('tk-random').addEventListener('click', () => {
  for (const type of Object.keys(COSMETICS)) {
    const ok = Object.keys(COSMETICS[type]).filter(k => Profile.dev || cosmeticUnlocked(type, k, Profile.stats));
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
