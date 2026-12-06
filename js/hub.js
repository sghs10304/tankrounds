'use strict';

/* ============================================================
   피드백 · 패치 노트 · 랭킹 · 카드 통계: 버튼마다 따로 열리는 창
   서버에서 받은 글자는 모두 textContent 로만 넣음
   ============================================================ */
const hubModal = document.getElementById('hub-modal');
const hubOpen = () => hubModal.style.display === 'flex';
const FEEDBACK_TYPES = [['bug', '🐞 버그'], ['balance', '⚖️ 밸런스'], ['idea', '💡 아이디어'], ['etc', '💬 기타']];
const FEEDBACK_STATES = { new: '📨 접수', done: '✅ 완료됨', rejected: '❌ 거절됨' };
const FEEDBACK_FILTERS = [['all', '전체'], ...Object.entries(FEEDBACK_STATES)];
const FEEDBACK_SORTS = [['new', '🕒 최신순'], ['top', '👍 공감순']];
const BOARDS = [['season', '❄️ 시즌 점수'], ['wins', '🏆 통산 우승'], ['level', '🎖️ 레벨'], ['longest', '🎯 최장거리'], ['combo', '💥 최대 콤보'], ['expedition', '🗡️ 원정 단계']];
const STAT_SORTS = [['pick', '선택률 순'], ['win', '승률 순'], ['matches', '많이 쓴 순']];
const MIN_SAMPLE = 10;
let feedbackType = 'balance', feedbackSentAt = 0, feedbackSending = false;
let feedbackSort = 'new', feedbackVoting = new Set();
let feedbackFilter = 'all', feedbackRows = [], feedbackMore = false, feedbackRequest = 0;
let board = 'season', statSort = 'pick', statData = null, hubRequest = 0;

// 태그, 클래스, 글자, 자식으로 요소 만들기
function make(tag, cls, text, ...kids) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== null && text !== undefined) node.textContent = text;
  node.append(...kids);
  return node;
}
function tabButtons(list, current, onPick) {
  return list.map(([id, label]) => {
    const b = make('button', 'hub-chip' + (id === current ? ' on' : ''), label);
    b.type = 'button';
    b.onclick = () => { onPick(id); Sfx.cardMove(); };
    return b;
  });
}

function openHub(tab) {
  releaseTouch();
  hubModal.style.display = 'flex';
  showHubPage(tab);
  Sfx.cardPick();
}
function closeHub() { hubModal.style.display = 'none'; hubRequest++; }

// 한 창에는 한 가지 내용만 보여 줌. 제목과 테두리 색은 누른 버튼을 따름
function showHubPage(tab) {
  hubRequest++;
  const info = HUB_BTNS.find(b => b.tab === tab);
  el('hub-title').textContent = info.label;
  hubModal.firstElementChild.style.borderColor = info.color;
  for (const b of HUB_BTNS) el('hub-' + b.tab).hidden = b.tab !== tab;
  hubModal.scrollTop = 0;
  if (tab === 'feedback') { renderFeedback(); loadFeedback(); }
  else if (tab === 'notes') renderNotes();
  else if (tab === 'ranking') renderRanking();
  else if (tab === 'missions') renderMissions();
  else renderCardStats();
}

/* ---------------------------- 피드백 ---------------------------- */
function renderFeedback() {
  el('fb-types').replaceChildren(...tabButtons(FEEDBACK_TYPES, feedbackType, id => { feedbackType = id; renderFeedback(); }));
  el('fb-count').textContent = `${el('fb-body').value.length} / 500`;
}
async function sendFeedback() {
  if (feedbackSending) return;
  const body = el('fb-body').value.trim(), status = el('fb-status');
  if (body.length < 5) { status.textContent = '5글자 이상 적어 주세요.'; return; }
  const wait = Math.ceil((30000 - (Date.now() - feedbackSentAt)) / 1000);
  if (wait > 0) { status.textContent = `${wait}초 뒤에 다시 보낼 수 있어요.`; return; }
  feedbackSending = true; status.textContent = '보내는 중...';
  try {
    await rpc('submit_feedback', { p_category: feedbackType, p_body: body.slice(0, 500), p_version: APP_VERSION, p_platform: IS_TOUCH ? 'mobile' : 'pc' });
    feedbackSentAt = Date.now();
    el('fb-body').value = '';
    status.textContent = '✅ 보냈어요. 아래 게시판에서 처리 결과를 확인할 수 있어요!';
    Sfx.synergy();
    feedbackFilter = 'all';
    loadFeedback();
  } catch (e) {
    status.textContent = /rate_limited/.test(e.message) ? '지금은 피드백이 너무 많이 몰렸어요. 잠시 뒤에 다시 보내 주세요.' : '⚠️ 보내지 못했어요. 인터넷 연결을 확인해 주세요. (적은 글은 남아 있어요)';
  }
  feedbackSending = false;
  el('fb-count').textContent = `${el('fb-body').value.length} / 500`;
}

/* ---------------------------- 공개 게시판 ---------------------------- */
async function loadFeedback(more = false) {
  const request = ++feedbackRequest, list = el('fb-list');
  el('fb-filters').replaceChildren(...tabButtons(FEEDBACK_FILTERS, feedbackFilter, id => { feedbackFilter = id; loadFeedback(); }));
  el('fb-sorts').replaceChildren(...tabButtons(FEEDBACK_SORTS, feedbackSort, id => { feedbackSort = id; loadFeedback(); }));
  if (!more) { feedbackRows = []; list.replaceChildren(make('p', 'hub-empty', '불러오는 중...')); }
  el('fb-more').hidden = true;
  let rows;
  try {
    rows = await rpc('get_feedback', {
      p_status: feedbackFilter === 'all' ? null : feedbackFilter,
      // 최신순은 마지막 글 번호, 공감순은 지금까지 받은 개수부터 이어서 받음
      p_before: more && feedbackSort === 'new' && feedbackRows.length ? feedbackRows[feedbackRows.length - 1].id : null,
      p_sort: feedbackSort, p_offset: more && feedbackSort === 'top' ? feedbackRows.length : 0, p_secret: Profile.psecret
    });
  } catch (e) {
    if (request === feedbackRequest) list.replaceChildren(make('p', 'hub-empty', '⚠️ 게시판을 불러오지 못했어요.'));
    return;
  }
  if (request !== feedbackRequest) return;
  const seen = new Set(feedbackRows.map(f => f.id)); // 그사이 순서가 바뀌어도 같은 글은 한 번만
  feedbackRows.push(...(rows || []).filter(f => !seen.has(f.id)));
  feedbackMore = !!rows && rows.length === 30;
  drawFeedbackList();
}
function drawFeedbackList() {
  el('fb-more').hidden = !feedbackMore;
  el('fb-admin-note').hidden = !adminOn();
  if (!feedbackRows.length) { el('fb-list').replaceChildren(make('p', 'hub-empty', '아직 글이 없어요.')); return; }
  el('fb-list').replaceChildren(...feedbackRows.map(feedbackCard));
}
function feedbackCard(f) {
  const type = FEEDBACK_TYPES.find(t => t[0] === f.category);
  const card = make('div', `fb-item ${f.status}${f.hidden ? ' hidden-post' : ''}`, null,
    make('div', 'fb-head', null,
      make('b', '', `#${f.id} ${type ? type[1] : ''}${f.hidden ? ' · 🙈 숨김' : ''}`),
      make('small', '', `${new Date(f.created_at).toLocaleDateString('ko-KR')} · v${f.app_version || '?'}`),
      make('em', '', FEEDBACK_STATES[f.status] || FEEDBACK_STATES.new)),
    make('p', '', f.body));
  if (f.reply) card.append(make('p', 'fb-reply', `↳ 개발자: ${f.reply}`));
  card.append(voteButton(f));
  if (adminOn()) card.append(adminControls(f));
  return card;
}
// 공감: 한 글에 한 번, 다시 누르면 취소
function voteButton(f) {
  const b = make('button', 'hub-chip fb-vote' + (f.voted ? ' on' : ''), `👍 공감 ${f.votes || 0}`);
  b.type = 'button';
  b.setAttribute('aria-pressed', String(!!f.voted));
  b.onclick = async () => {
    if (feedbackVoting.has(f.id)) return;
    feedbackVoting.add(f.id); b.disabled = true;
    try {
      const d = await rpc('toggle_vote', { p_id: f.id, p_secret: Profile.psecret });
      f.votes = d.votes; f.voted = d.voted;
      el('fb-status').textContent = '';
      Sfx.cardPick();
    } catch (e) {
      el('fb-status').textContent = /rate_limited/.test(e.message) ? '공감이 너무 많이 몰렸어요. 잠시 뒤에 눌러 주세요.' : '⚠️ 공감을 저장하지 못했어요.';
    }
    feedbackVoting.delete(f.id);
    drawFeedbackList(); // 순서는 그대로 두고 숫자만 갱신
  };
  return b;
}

// 관리자 전용: 상태 표시, 답글, 숨기기
function adminControls(f) {
  const reply = make('input', '');
  reply.type = 'text'; reply.maxLength = 200; reply.value = f.reply || ''; reply.placeholder = '답글 (선택)';
  const save = async changes => {
    const next = { ...f, reply: reply.value.trim(), ...changes };
    try {
      await rpc('admin_set_feedback', { p_id: f.id, p_status: next.status, p_reply: next.reply, p_hidden: next.hidden });
      Object.assign(f, next);
      el('fb-status').textContent = `✅ #${f.id} 저장했어요.`;
      Sfx.cardPick();
      drawFeedbackList();
    } catch (e) {
      if (/not_admin|JWT|permission/i.test(e.message)) adminLogout();
      el('fb-status').textContent = '⚠️ 저장하지 못했어요. 로그인이 만료됐다면 신 모드에서 다시 로그인해 주세요.';
      drawFeedbackList();
    }
  };
  const button = (label, changes) => {
    const b = make('button', 'hub-chip', label);
    b.type = 'button';
    b.onclick = () => save(changes);
    return b;
  };
  return make('div', 'fb-admin', null, reply,
    make('div', 'hub-row', null, button('✅ 완료', { status: 'done' }), button('❌ 거절', { status: 'rejected' }),
      button('📨 접수로', { status: 'new' }), button('💬 답글만 저장', {}), button(f.hidden ? '👀 다시 보이기' : '🙈 숨기기', { hidden: !f.hidden })));
}

/* ---------------------------- 패치 노트 ---------------------------- */
function renderNotes() {
  seenNotes = APP_VERSION;
  try { localStorage.setItem(NOTES_KEY, APP_VERSION); } catch (e) { /* 무시 */ }
  el('hub-notes').replaceChildren(...PATCH_NOTES.map((n, i) => {
    const box = make('details', 'hub-note', null,
      make('summary', '', `v${n.v} · ${n.title}  (${n.date})`),
      make('ul', '', null, ...n.items.map(item => make('li', '', item))));
    box.open = i < 2;
    return box;
  }));
}

/* ---------------------------- 랭킹 ---------------------------- */
const boardValue = (id, row) => id === 'season' ? `${row.value}점` : id === 'wins' ? `${row.value}승` : id === 'level' ? `Lv.${row.level}` : id === 'longest' ? `${row.value}m` : id === 'expedition' ? `${row.value}단계` : `${row.value}회`;

async function renderRanking() {
  const season = liveSeason(), blocked = uploadBlocked();
  el('rk-season').textContent = season ? `❄️ ${season.name} 진행 중 · ${daysLeft(season.ends_at)}일 남음` : '❄️ 시즌 정보를 확인하는 중이거나 진행 중인 시즌이 없어요';
  el('rk-me').textContent = blocked || `내 기록은 매치가 끝날 때 자동으로, 또는 위 버튼으로 올라가요. 공개되는 이름: ${Profile.nick || '이름 없는 포수'}`;
  el('rk-share').textContent = `랭킹·통계 참여: ${Profile.share ? '켜짐' : '꺼짐'}`;
  el('rk-boards').replaceChildren(...tabButtons(BOARDS, board, id => { board = id; renderRanking(); }));
  el('rk-detail').replaceChildren();
  const list = el('rk-list'), request = ++hubRequest;
  list.replaceChildren(make('p', 'hub-empty', '불러오는 중...'));
  await refreshLive();
  let rows;
  try { rows = await rpc('get_ranking', { p_board: board }); } catch (e) {
    if (request === hubRequest) list.replaceChildren(make('p', 'hub-empty', '⚠️ 랭킹을 불러오지 못했어요.'));
    return;
  }
  if (request !== hubRequest) return;
  if (!rows || !rows.length) { list.replaceChildren(make('p', 'hub-empty', '아직 기록이 없어요. 첫 번째 주인공이 되어 보세요!')); return; }
  list.replaceChildren(...rows.map((row, i) => {
    const b = make('button', 'rk-row' + (row.id === Profile.pid ? ' me' : ''), null,
      make('b', '', ['🥇', '🥈', '🥉'][i] || String(i + 1)),
      make('span', '', `${row.nickname || '이름 없는 포수'}${row.title ? ` 「${row.title}」` : ''}`),
      make('small', '', `Lv.${row.level}`),
      make('em', '', boardValue(board, row)));
    b.type = 'button';
    b.onclick = () => showPlayer(row.id);
    return b;
  }));
}

// 다른 플레이어의 전적
async function showPlayer(pid) {
  const detail = el('rk-detail'), request = hubRequest;
  detail.replaceChildren(make('p', 'hub-empty', '전적을 불러오는 중...'));
  let d;
  try { d = await rpc('get_player', { p_player: pid }); } catch (e) { d = null; }
  if (request !== hubRequest) return;
  if (!d) { detail.replaceChildren(make('p', 'hub-empty', '⚠️ 전적을 불러오지 못했어요.')); return; }
  const vs = Profile.h2h[pid];
  const rows = [
    ['승 / 패', `${d.wins} / ${Math.max(0, d.played - d.wins)}`], ['승률', d.played ? `${Math.round((d.wins / d.played) * 100)}%` : '-'],
    ['시즌 순위', d.season ? `${d.season.rank}위 (${d.season.points}점)` : '기록 없음'], ['총 킬', d.kills], ['총 피해량', d.damage],
    ['최장거리 명중', `${d.longest}m`], ['최대 콤보', d.best_combo], ['위성 격추', d.sats],
    ['나와의 상대 전적', pid === Profile.pid ? '본인' : vs ? `내가 ${vs.w}승 ${vs.l}패` : '온라인 대결 기록 없음']
  ];
  detail.replaceChildren(
    make('h3', '', `🔍 ${d.nickname || '이름 없는 포수'} · Lv.${d.level}${d.title ? ` 「${d.title}」` : ''}`),
    make('div', 'pf-records', null, ...rows.map(([label, value]) => make('div', '', label, make('b', '', String(value))))));
  detail.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

/* ---------------------------- 카드 통계 ---------------------------- */
async function renderCardStats() {
  el('cs-sorts').replaceChildren(...tabButtons(STAT_SORTS, statSort, id => { statSort = id; drawCardStats(); }));
  const list = el('cs-list'), request = ++hubRequest;
  el('cs-info').textContent = '';
  list.replaceChildren(make('p', 'hub-empty', '불러오는 중...'));
  try { statData = await rpc('get_card_stats'); } catch (e) {
    if (request === hubRequest) list.replaceChildren(make('p', 'hub-empty', '⚠️ 통계를 불러오지 못했어요.'));
    return;
  }
  if (request === hubRequest) drawCardStats();
}
function drawCardStats() {
  if (!statData) return;
  el('cs-sorts').replaceChildren(...tabButtons(STAT_SORTS, statSort, id => { statSort = id; drawCardStats(); }));
  el('cs-info').textContent = `올라온 매치 기록 ${statData.reports}건 · 로컬 대전은 제외 · 표본 ${MIN_SAMPLE}판 미만은 흐리게 표시`;
  const rows = statData.cards.filter(c => Object.hasOwn(CARD_DEFS, c.card_id)).map(c => ({
    ...c, pick: c.offered ? c.picked / c.offered : 0, win: c.matches ? c.wins / c.matches : 0
  }));
  // 표본이 적은 카드는 뒤로
  rows.sort((a, b) => (b.matches >= MIN_SAMPLE) - (a.matches >= MIN_SAMPLE) || b[statSort] - a[statSort] || b.matches - a.matches);
  const list = el('cs-list');
  if (!rows.length) { list.replaceChildren(make('p', 'hub-empty', '아직 모인 기록이 없어요. 매치를 끝내면 쌓여요.')); return; }
  const percent = (value, base) => base ? `${Math.round(value * 100)}%` : '-';
  list.replaceChildren(
    make('div', 'cs-row cs-head', null, make('span', '', '카드'), make('b', '', '선택률'), make('b', '', '승률'), make('small', '', '사용')),
    ...rows.map(c => {
      const d = CARD_DEFS[c.card_id];
      return make('div', 'cs-row' + (c.matches < MIN_SAMPLE ? ' few' : ''), null,
        make('span', '', `${d.icon} ${d.name}${CARD_POOL.includes(c.card_id) ? '' : ' (제외 중)'}`),
        make('b', '', percent(c.pick, c.offered)), make('b', '', percent(c.win, c.matches)), make('small', '', `${c.matches}판`));
    }));
}

el('hub-close').onclick = closeHub;
el('fb-send').onclick = sendFeedback;
el('fb-more').onclick = () => loadFeedback(true);
el('fb-body').oninput = () => { el('fb-count').textContent = `${el('fb-body').value.length} / 500`; };
el('rk-sync').onclick = async () => {
  const b = el('rk-sync'); b.disabled = true; el('rk-me').textContent = '올리는 중...';
  const r = await syncStats();
  b.disabled = false; await renderRanking(); el('rk-me').textContent = r.text;
};
el('rk-share').onclick = () => { Profile.share = !Profile.share; saveProfile(); renderRanking(); };

saveProfile(); // 처음 접속할 때 만든 플레이어 번호를 저장
refreshLive(true);
