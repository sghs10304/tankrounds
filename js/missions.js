'use strict';

/* ============================================================
   일일·주간 미션과 오늘의 도전
   날짜는 한국 시간 기준이고, 서버 시계로 보정해서 기기 시간을 바꿔도 소용없음
   ============================================================ */
const MISSION_DEFS = {
  kills: { icon: '💀', text: n => `적 탱크 ${n}대 격파`, get: m => m.kills, daily: 3, weekly: 15 },
  damage: { icon: '💥', text: n => `피해량 ${n} 입히기`, get: m => Math.round(m.damage), daily: 400, weekly: 2500 },
  perfects: { icon: '⭐', text: n => `퍼펙트 타이밍 ${n}회`, get: m => m.perfects, daily: 2, weekly: 8 },
  longshots: { icon: '🎯', text: n => `장거리 명중 ${n}회`, get: m => m.longshots, daily: 2, weekly: 8 },
  barrels: { icon: '🛢️', text: n => `화약 드럼통 ${n}개 폭발`, get: m => m.barrels, daily: 2, weekly: 8 },
  combo: { icon: '🔥', text: n => `한 판에 ${n}콤보 달성`, get: m => m.bestCombo, daily: 4, weekly: 7, max: true },
  wins: { icon: '🏆', text: n => `매치 승리 ${n}회`, get: (m, won) => (won ? 1 : 0), daily: 1, weekly: 5 },
  played: { icon: '🎮', text: n => `매치 ${n}판 끝내기`, get: () => 1, daily: 2, weekly: 10 },
  rounds: { icon: '🥊', text: n => `라운드 ${n}번 이기기`, get: m => m.roundsWon, daily: 3, weekly: 15 },
  sats: { icon: '🛰️', text: n => `정찰 위성 ${n}기 격추`, get: m => m.sats, daily: 1, weekly: 3 },
  legends: { icon: '🟡', text: n => `전설 카드 ${n}장 얻기`, get: m => m.legends, daily: 1, weekly: 3 }
};
const DAILY_COUNT = 3, WEEKLY_COUNT = 2, DAILY_XP = 120, WEEKLY_XP = 450;

const kstDay = (ms = serverNow()) => new Date(ms + 9 * 3600000).toISOString().slice(0, 10);
const dayNumber = day => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86400000);
const weekStart = (day = kstDay()) => {
  const n = dayNumber(day), monday = n - ((n + 3) % 7); // 1970-01-01 은 목요일
  return new Date(monday * 86400000).toISOString().slice(0, 10);
};
// 같은 날짜면 모두 같은 미션 (날짜로 정한 순서)
const pickMissions = (seed, count) => MISSION_KEYS.map((k, i) => [hash01(seed * 31 + i * 7.7), k]).sort((a, b) => a[0] - b[0]).slice(0, count).map(x => x[1]);
const dailyKeys = (day = kstDay()) => pickMissions(dayNumber(day), DAILY_COUNT);
const weeklyKeys = (week = weekStart()) => pickMissions(dayNumber(week) + 500, WEEKLY_COUNT);

// 날짜가 바뀌었으면 진행도를 새로 시작
function rollMissions() {
  const m = Profile.mis, day = kstDay(), week = weekStart(day);
  if (m.day !== day) { m.day = day; m.prog = {}; m.paid = []; }
  if (m.week !== week) { m.week = week; m.wprog = {}; m.wpaid = []; }
  return m;
}

// 매치가 끝날 때 한 번: 진행도를 올리고 새로 달성한 미션의 XP 를 돌려줌
function missionsAfterMatch(won, stat) {
  const none = { xp: 0, pass: 0, notes: [] };
  if (matchMode() === 'local') return none;
  const m = rollMissions();
  let xp = 0, pass = 0;
  const notes = [];
  const apply = (keys, prog, paid, goalOf, reward, passXP, label) => {
    for (const k of keys) {
      const d = MISSION_DEFS[k], v = d.get(stat, won);
      prog[k] = Math.min(99999, d.max ? Math.max(prog[k] || 0, v) : (prog[k] || 0) + v);
      if (prog[k] >= goalOf(d) && !paid.includes(k)) {
        if (paid===m.paid) Clan.earn('mission');
        paid.push(k); xp += reward; pass += passXP;
        notes.push(`${label} 미션 완료: ${d.icon} ${d.text(goalOf(d))} +${reward}XP`);
      }
    }
  };
  apply(dailyKeys(m.day), m.prog, m.paid, d => d.daily, DAILY_XP, 150, '오늘의');
  apply(weeklyKeys(m.week), m.wprog, m.wpaid, d => d.weekly, WEEKLY_XP, 450, '주간');
  return { xp, notes, pass };
}

/* ---------------------------- 오늘의 도전 ---------------------------- */
let challengeNext = '';
const takeChallenge = () => { const day = challengeNext; challengeNext = ''; return day; };
const challengeSeed = day => (dayNumber(day) * 2654435761) >>> 0;
// 점수: 이기면 600 + 피해·격파·퍼펙트·콤보. 3승제로 고정이라 길게 끌어도 이득이 없음
function challengeScore(won, s) {
  return Math.round(Math.min(5000, (won ? 600 : 0) + Math.min(s.damage, 2500) / 5 + s.kills * 80 + s.perfects * 40 + Math.min(s.bestCombo, 12) * 30 + s.legends * 30));
}
// 투표 없이 3승제로 바로 시작
function challengeTick() {
  if (G.state !== 'vote' || !G.vote || Net.active) return;
  const id = currentVoter();
  if (id !== null && G.vote.votes[id] === undefined && G.stateT > 0.5) castVote(0);
}

/* ---------------------------- 화면 ---------------------------- */
function missionRow(key, prog, paid, goal, reward) {
  const d = MISSION_DEFS[key], have = Math.min(prog[key] || 0, goal), done = paid.includes(key);
  return make('div', 'ms-row' + (done ? ' done' : ''), null, make('b', '', d.icon),
    make('span', '', d.text(goal), make('div', 'ms-bar', null, (() => { const i = make('i', ''); i.style.width = `${Math.round(have / goal * 100)}%`; return i; })())),
    make('em', '', done ? '✅ 완료' : `${have}/${goal} · +${reward}XP`));
}
let challengeRequest = 0;
async function renderMissions() {
  const m = rollMissions();
  el('ms-pass').textContent = `🎄 패스 Lv.${passLevel()} · 일일 +150 · 주간 +450 · 오늘의 도전 첫 완주 +200 ${Profile.winterDay === m.day ? '✓ 완료' : ''}`;
  el('ms-day').textContent = `(${m.day} · 매일 0시에 바뀜)`;
  el('ms-daily').replaceChildren(...dailyKeys(m.day).map(k => missionRow(k, m.prog, m.paid, MISSION_DEFS[k].daily, DAILY_XP)));
  el('ms-weekly').replaceChildren(...weeklyKeys(m.week).map(k => missionRow(k, m.wprog, m.wpaid, MISSION_DEFS[k].weekly, WEEKLY_XP)));
  const blocked = uploadBlocked();
  el('ch-info').textContent = `AI 어려움과 3승제로 싸워요. 오늘은 모두가 같은 첫 카드로 시작해요. 점수 = 승리 600 + 피해·격파·퍼펙트·콤보 (최대 5000). ${blocked ? blocked + ' — 점수는 기록되지 않아요.' : ''}`;
  el('ch-start').disabled = Net.active;
  const list = el('ch-list'), request = ++challengeRequest;
  list.replaceChildren(make('p', 'hub-empty', '순위를 불러오는 중...'));
  let data;
  try { data = await rpc('daily_ranking', { p_player: Profile.pid }, null); } catch (e) {
    if (request === challengeRequest) list.replaceChildren(make('p', 'hub-empty', '⚠️ 순위를 불러오지 못했어요.'));
    return;
  }
  if (request !== challengeRequest || !data) return;
  el('ch-msg').textContent = data.mine ? `내 오늘 최고 점수: ${data.mine}점` : '아직 오늘의 도전 기록이 없어요.';
  list.replaceChildren(...(data.top.length ? data.top.map((r, i) => make('div', 'rk-row' + (r.id === Profile.pid ? ' me' : ''), null,
    make('b', '', ['🥇', '🥈', '🥉'][i] || String(i + 1)), make('span', '', r.nick || '이름 없는 포수'), make('small', '', `Lv.${r.level}`), make('em', '', `${r.score}점`)))
    : [make('p', 'hub-empty', '오늘의 첫 도전자가 되어 보세요!')]));
}
el('ch-start').onclick = () => {
  if (Net.active) return;
  challengeNext = kstDay();
  closeHub();
  Sfx.cardPick();
  G.menuPage = null;
  G.ai = 'hard';
  startMatch('1v1');
};
