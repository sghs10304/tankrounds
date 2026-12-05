'use strict';

/* ============================================================
   온라인 데이터 (Supabase): 이벤트 · 시즌 · 전적 올리기 · 상대 전적
   여기 있는 키는 공개용(publishable)이라 노출돼도 괜찮음.
   테이블은 잠겨 있고, 서버의 함수로만 읽고 쓸 수 있음.
   ============================================================ */
const API_BASE = 'https://kvukdypsfxdflxybnwoy.supabase.co';
const API_URL = API_BASE + '/rest/v1/rpc/';
const API_KEY = 'sb_publishable_aSOKfqJCUpN26enMKyNQnA_v20VfDoA';
const LIVE_KEY = 'tankrounds.live.v1';

/* 관리자 로그인: 권한은 서버(Supabase)가 확인함. 로그인 정보는 저장하지 않아 새로고침하면 풀림 */
let admin = null; // { token, until }
const adminOn = () => !!admin && Date.now() < admin.until;
const adminLogout = () => { admin = null; };
async function adminLogin(email, password) {
  const res = await fetch(API_BASE + '/auth/v1/token?grant_type=password', {
    method: 'POST', headers: { apikey: API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password })
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error(res.status === 400 ? 'wrong_login' : 'login_failed');
  if (await rpc('is_admin', {}, data.access_token) !== true) throw new Error('not_admin');
  admin = { token: data.access_token, until: Date.now() + (Number(data.expires_in) || 3600) * 1000 - 30000 };
}

async function rpc(name, args = {}, token = adminOn() ? admin.token : null) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000);
  try {
    const res = await fetch(API_URL + name, {
      method: 'POST', signal: stop.signal,
      headers: Object.assign({ apikey: API_KEY, 'Content-Type': 'application/json' }, token ? { Authorization: `Bearer ${token}` } : {}), body: JSON.stringify(args)
    });
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!res.ok) throw new Error((data && data.message) || `HTTP ${res.status}`);
    return data;
  } finally { clearTimeout(timer); }
}

/* ---------------------------- 진행 중인 이벤트 · 시즌 ---------------------------- */
let Live = { events: [], season: null };
let liveAt = 0, liveOffset = 0;
try { Live = Object.assign(Live, JSON.parse(localStorage.getItem(LIVE_KEY)) || {}); } catch (e) { /* 저장이 막힌 브라우저 */ }

async function refreshLive(force = false, strict = false) {
  if (!force && Date.now() - liveAt < 5 * 60000) return;
  liveAt = Date.now();
  try {
    const data = await rpc('get_live');
    const skew = Date.parse(data.now) - Date.now();
    if (Number.isFinite(skew)) liveOffset = skew;
    Live = {
      events: Array.isArray(data.events) ? data.events : [], season: data.season || null,
      disabled: Array.isArray(data.disabled_cards) ? data.disabled_cards : undefined
    };
    try { localStorage.setItem(LIVE_KEY, JSON.stringify(Live)); } catch (e) { /* 무시 */ }
    // 진행 중인 매치에는 끼어들지 않고, 메인 메뉴에서만 바로 반영
    if (typeof G !== 'undefined' && G.state === 'title') syncCards();
    claimAwards();
  } catch (e) {
    liveAt = Date.now() - 4 * 60000; // 실패하면 1분 뒤 다시 시도
    if (strict) throw e;
  }
}

// 랭킹 1위 칭호: 서버가 이 기기의 주인에게만 알려 주고, 처음 받을 때 한 번만 팝업
let awardsAt = 0;
async function claimAwards() {
  if (!Profile.pid || !Profile.psecret || Date.now() - awardsAt < 60000) return;
  awardsAt = Date.now();
  try {
    const r = await rpc('claim_awards', { p_player: Profile.pid, p_secret: Profile.psecret }, null);
    const all = (r && Array.isArray(r.all) ? r.all : []).filter(id => AWARD_IDS.includes(id));
    const fresh = (r && Array.isArray(r.fresh) ? r.fresh : []).filter(id => AWARD_IDS.includes(id));
    if (!all.length) return;
    Profile.awards = [...new Set([...(Profile.awards || []), ...all])];
    for (const id of fresh) {
      unlockQueue.push({ id: 'award_' + id, kind: 'title', icon: '👑', name: TITLES[id].name, desc: '랭킹 1위 달성! 프로필에서 칭호를 장착해 보세요' });
      if (!Profile.title) Profile.title = id;
    }
    saveProfile();
  } catch (e) { awardsAt = 0; }
}

// 온라인 참가자는 방장의 카드 설정을 따름
function syncCards() {
  applyCardSettings(typeof Net !== 'undefined' && !Net.isHost && Net.hostCards ? Net.hostCards : Live.disabled);
}
applyCardSettings(Live.disabled); // 지난번에 받아 둔 설정을 먼저 적용

const serverNow = () => Date.now() + liveOffset;
const running = item => !!item && Date.parse(item.ends_at) > Date.now();
const liveSeason = () => running(Live.season) ? Live.season : null;
// XP 배율이 가장 큰 이벤트 하나
function xpEvent() {
  const list = (Live.events || []).filter(running).sort((a, b) => b.xp_mul - a.xp_mul);
  return list.length ? { name: String(list[0].name), mul: num(list[0].xp_mul, 1, 10, 1), ends_at: list[0].ends_at } : null;
}
const daysLeft = iso => Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 86400000));

/* ---------------------------- 매치 결과 올리기 ---------------------------- */
// 관리자로 로그인했을 때만 개발자/수정 기록도 랭킹에 올라감
const uploadBlocked = () => {
  if (adminOn()) return '';
  if (DevGuard.open) return '개발자 도구가 열려 있어 기록을 올리지 않아요';
  if (Profile.dev) return '개발자 모드라서 랭킹·통계에 올리지 않아요';
  if (Profile.modified) return '신 모드로 기록을 수정한 적이 있어 랭킹·통계에 올리지 않아요';
  return !Profile.share ? '랭킹 참여가 꺼져 있어요' : '';
};

const matchMode = () => Net.active ? 'online' : aiOn() ? G.ai : 'local';

// 온라인 대전 상대와의 전적 (이 기기에 저장)
function recordHeadToHead(won) {
  if (!Net.active) return;
  const me = players[myPlayerId()];
  for (const p of players) {
    if (!p.pid || !isHostile(me, p)) continue;
    const theirs = G.mode === '2v2' ? G.winner === p.team : G.winner === p.id;
    if (!won && !theirs) continue;
    const entry = Profile.h2h[p.pid] || { n: '', w: 0, l: 0 };
    delete Profile.h2h[p.pid]; // 최근 상대를 뒤로
    entry.n = p.name;
    if (won) entry.w++; else entry.l++;
    Profile.h2h[p.pid] = entry;
  }
  const ids = Object.keys(Profile.h2h);
  while (ids.length > 50) delete Profile.h2h[ids.shift()];
}

// finishMatch 가 전적을 반영한 직후에 한 번 호출
function reportMatch(won, stats, result) {
  recordHeadToHead(won);
  saveProfile();
  if (uploadBlocked()) return;
  const me = players[myPlayerId()], s = Profile.stats;
  const args = {
    p_player: Profile.pid, p_secret: Profile.psecret,
    p_profile: {
      nick: Profile.nick, title: myTitleText(), level: myLevel(), xp: Profile.xp, played: s.played, wins: s.wins, sats: s.sats,
      kills: rec('kills'), damage: rec('damage'), longest: rec('longest'), combo: rec('bestCombo')
    },
    p_match: { mode: matchMode(), won, version: APP_VERSION, offered: stats.offered, picked: stats.picked, deck: me ? [...new Set(me.cards)] : [] }
  };
  result.upload = '기록을 올리는 중...';
  const challenge = G.challenge ? challengeScore(won, stats) : 0;
  if (G.challenge) result.challenge = challenge;
  rpc('submit_match', args).then(async data => {
    result.upload = data && data.season && data.points ? `❄️ 시즌 점수 +${data.points}` : '📊 기록을 올렸어요';
    if (!challenge) return;
    try {
      const d = await rpc('daily_submit', { p_player: Profile.pid, p_secret: Profile.psecret, p_score: challenge, p_nick: Profile.nick || '이름 없는 포수', p_level: myLevel() }, null);
      result.upload = `🏁 오늘의 도전 ${challenge}점 (최고 ${d.best}점)`;
    } catch (e) { result.upload = '⚠️ 도전 점수를 올리지 못했어요'; }
  }).catch(e => {
    result.upload = /rate_limited/.test(e.message) ? '너무 빨리 끝난 판이라 기록은 건너뛰었어요' : '⚠️ 서버에 기록을 올리지 못했어요';
  });
}

// 클릭 한 번으로 지금 통계(레벨·전적·기록)를 랭킹에 올리기 — 판 기록·시즌 점수는 건드리지 않음
let syncing = false;
async function syncStats() {
  const blocked = uploadBlocked();
  if (blocked) return { ok: false, text: blocked };
  if (syncing) return { ok: false, text: '올리는 중이에요...' };
  syncing = true;
  const s = Profile.stats;
  try {
    const d = await rpc('sync_profile', {
      p_player: Profile.pid, p_secret: Profile.psecret,
      p_profile: { nick: Profile.nick, title: myTitleText(), level: myLevel(), xp: Profile.xp, played: s.played, wins: s.wins, sats: s.sats,
        kills: rec('kills'), damage: rec('damage'), longest: rec('longest'), combo: rec('bestCombo') }
    });
    return { ok: true, text: d && d.capped ? `✅ 올렸어요 (Lv.${d.level}) · 한 번에 늘 수 있는 양에 제한이 있어서 일부만 반영됐어요. 한 번 더 눌러 보세요` : `✅ 올렸어요! 서버 기록: Lv.${d.level}` };
  } catch (e) {
    return { ok: false, text: /rate_limited/.test(e.message) ? '⏳ 방금 올렸어요. 10초 뒤에 다시 눌러 주세요' : '⚠️ 서버에 올리지 못했어요' };
  } finally { syncing = false; }
}

/* ---------------------------- 온라인 대전: 상대 전적 패널 ---------------------------- */
const playerCache = {};
function fetchPlayer(pid) {
  if (!playerCache[pid]) {
    playerCache[pid] = { loading: true, data: null };
    rpc('get_player', { p_player: pid }).then(data => { playerCache[pid] = { loading: false, data }; })
      .catch(() => { playerCache[pid] = { loading: false, data: null, failed: true }; });
  }
  return playerCache[pid];
}

function drawOpponentCards() {
  if (!Net.active) return;
  const me = players[myPlayerId()];
  players.filter(p => isHostile(me, p) && p.pid && p.sum).slice(0, 3).forEach((p, i) => {
    const x = 12, y = 230 + i * 148, w = 218, h = 140, s = p.sum;
    ctx.save();
    ctx.fillStyle = 'rgba(14,16,46,0.94)'; rr(x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = p.color; ctx.lineWidth = 2.5; ctx.stroke();
    if (p.prog) drawRankBadge(x + 24, y + 28, p.prog.level, 30);
    ctx.textAlign = 'left'; ctx.font = `900 17px ${FONT}`; ctx.fillStyle = p.color; ctx.fillText(p.name, x + 48, y + 26, w - 56);
    ctx.font = `bold 12px ${FONT}`; ctx.fillStyle = '#fff59d'; ctx.fillText(p.prog && p.prog.titleText ? `「${p.prog.titleText}」` : '상대 전적', x + 48, y + 44, w - 56);
    ctx.font = `bold 13px ${FONT}`; ctx.fillStyle = '#e6e8ff';
    const rate = s.played ? Math.round((s.wins / s.played) * 100) : 0;
    ctx.fillText(`${s.wins}승 ${Math.max(0, s.played - s.wins)}패 (승률 ${rate}%)`, x + 12, y + 68, w - 20);
    ctx.fillStyle = '#b8c0ee';
    ctx.fillText(`킬 ${s.kills} · 최장 ${s.longest}m · 콤보 ${s.combo}`, x + 12, y + 88, w - 20);
    const info = fetchPlayer(p.pid), season = info.data && info.data.season;
    ctx.fillText(info.loading ? '시즌 순위 확인 중...' : season ? `❄️ 시즌 ${season.rank}위 · ${season.points}점` : '❄️ 시즌 기록 없음', x + 12, y + 108, w - 20);
    const vs = Profile.h2h[p.pid];
    ctx.font = `900 14px ${FONT}`; ctx.fillStyle = '#69f0ae';
    ctx.fillText(vs ? `🆚 나와의 전적: 내가 ${vs.w}승 ${vs.l}패` : '🆚 첫 대결!', x + 12, y + 130, w - 20);
    ctx.restore();
  });
}

/* ---------------------------- 메인 메뉴: 아래 버튼과 이벤트 배너 ---------------------------- */
const HUB_BTNS = [
  { tab: 'feedback', label: '📮 피드백', color: '#ff8a80', key: 'KeyF' },
  { tab: 'notes', label: '📜 패치 노트', color: '#ffd54f', key: 'KeyP' },
  { tab: 'ranking', label: '🏆 랭킹', color: '#80deea', key: 'KeyR' },
  { tab: 'missions', label: '🎯 미션·도전', color: '#ffab40', key: 'KeyM' },
  { tab: 'cards', label: '📊 카드 통계', color: '#69f0ae', key: 'KeyT' }
].map((b, i) => Object.assign(b, { x: 96 + i * 237, y: 836, w: 225, h: 48 }));
const BANNER = { x: 1248, y: 20, w: 330, h: 88 };
const NOTES_KEY = 'tankrounds.notes.v1';
let seenNotes = '';
try { seenNotes = localStorage.getItem(NOTES_KEY) || ''; } catch (e) { /* 무시 */ }

const inBox = (b, x, y) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
function hubTabAt(x, y) {
  if (G.menuPage) return null;
  const b = HUB_BTNS.find(btn => inBox(btn, x, y));
  if (b) return b.tab;
  return (xpEvent() || liveSeason()) && inBox(BANNER, x, y) ? 'ranking' : null;
}

function drawHubMenu() {
  refreshLive();
  ctx.save();
  ctx.textAlign = 'center';
  for (const b of HUB_BTNS) {
    ctx.fillStyle = 'rgba(10,11,36,0.9)'; rr(b.x, b.y, b.w, b.h, 24); ctx.fill();
    ctx.strokeStyle = b.color; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.font = `900 20px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(b.label, b.x + b.w / 2, b.y + 31);
    if (b.tab === 'notes' && seenNotes !== APP_VERSION) {
      ctx.fillStyle = '#ff1744'; rr(b.x + b.w - 46, b.y - 10, 48, 22, 11); ctx.fill();
      ctx.font = `900 12px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText('NEW', b.x + b.w - 22, b.y + 5);
    }
  }
  const ev = xpEvent(), season = liveSeason();
  if (ev || season) {
    const b = BANNER;
    ctx.fillStyle = 'rgba(10,11,36,0.88)'; rr(b.x, b.y, b.w, b.h, 18); ctx.fill();
    ctx.strokeStyle = ev ? `hsl(${(G.time * 60) % 2 < 1 ? 0 : 130},80%,62%)` : '#80deea'; ctx.lineWidth = 3; ctx.stroke();
    ctx.font = `900 19px ${FONT}`; ctx.fillStyle = '#fff';
    ctx.fillText(ev ? `🎄 ${ev.name}  XP ${ev.mul}배!` : `❄️ ${season.name} 진행 중`, b.x + b.w / 2, b.y + 36, b.w - 20);
    ctx.font = `bold 14px ${FONT}`; ctx.fillStyle = '#b3e5fc';
    const parts = [];
    if (ev) parts.push(`이벤트 D-${daysLeft(ev.ends_at)}`);
    if (season) parts.push(`❄️ ${season.name} D-${daysLeft(season.ends_at)}`);
    ctx.fillText(parts.join('  ·  '), b.x + b.w / 2, b.y + 66, b.w - 20);
  }
  ctx.restore();
}
