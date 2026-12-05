'use strict';

/* ============================================================
   신 모드 (개발자 코드를 넣은 기기 전용): 레벨·XP·선호덱·도감·전적 편집
   ============================================================ */
const godModal = document.getElementById('god-modal');
const godOpen = () => godModal.style.display === 'flex';
const GOD_STAT_LABELS = { played: '플레이한 판', wins: '최종 우승', rounds: '라운드 승리', hardWins: 'AI 어려움 승리', sats: '위성 격추', stars: '3성 완성', legends: '전설 획득' };
const GOD_FIELDS = ['xpMul', 'favSlots', 'favWeight', 'customTitle', 'hpMul'];
let godResetArmed = false;

const godStatus = text => { el('god-status').textContent = text; };

// 값을 바꾼 뒤: 범위를 다시 검사하고 저장
function godCommit(message) {
  if (!adminOn()) { godStatus('🔒 관리자 로그인 후에 사용할 수 있어요.'); return; }
  Profile.modified = true; // 직접 고친 기록은 랭킹에 올리지 않음
  Profile = cleanProfile(Profile);
  saveProfile();
  renderGod();
  applyGodLock();
  godStatus(message || '✅ 적용했어요.');
  Sfx.cardPick();
}

function renderGod() {
  el('god-level').value = myLevel();
  el('god-xp').value = Profile.xp;
  el('god-money').value = Profile.money;
  for (const key of GOD_FIELDS) el('god-' + key).value = Profile.god[key];
  const pick = el('god-start-pick');
  if (!pick.options.length) pick.replaceChildren(...CARD_POOL.slice().sort((a, b) => ['common', 'rare', 'epic', 'legend', 'mythic'].indexOf(rarityOf(a)) - ['common', 'rare', 'epic', 'legend', 'mythic'].indexOf(rarityOf(b))).map(id => {
    const o = document.createElement('option'); o.value = id; o.textContent = `${CARD_DEFS[id].icon} ${CARD_DEFS[id].name} (${RARITY[rarityOf(id)].name})`; return o;
  }));
  el('god-start-list').replaceChildren(...Profile.god.startCards.map((id, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'hub-chip on'; b.textContent = `${CARD_DEFS[id].icon} ${CARD_DEFS[id].name} ✕`;
    b.onclick = () => { Profile.god.startCards.splice(i, 1); godCommit('카드를 뺐어요.'); };
    return b;
  }));
  const rt = Profile.god.rates;
  for (const k of ['common', 'rare', 'epic']) el('god-r-' + k).value = rt.tier[k] ?? '';
  el('god-r-legend').value = rt.legend ?? '';
  el('god-r-mythic').value = rt.mythic ?? '';
  el('god-rate-cards').replaceChildren(...CARD_POOL.slice().sort((a, b) => ['common', 'rare', 'epic', 'legend'].indexOf(rarityOf(a)) - ['common', 'rare', 'epic', 'legend'].indexOf(rarityOf(b))).map(id => {
    const row = document.createElement('div'), label = document.createElement('label'), input = document.createElement('input');
    row.className = 'god-row';
    label.textContent = `${CARD_DEFS[id].icon} ${CARD_DEFS[id].name} (${RARITY[rarityOf(id)].name})`; label.htmlFor = 'god-rc-' + id;
    input.id = label.htmlFor; input.type = 'number'; input.min = '0'; input.max = '100'; input.step = '0.5'; input.placeholder = '1';
    input.value = rt.cards[id] ?? '';
    input.onchange = () => { if (input.value === '') delete Profile.god.rates.cards[id]; else Profile.god.rates.cards[id] = Number(input.value); godCommit(`✅ ${CARD_DEFS[id].name} 배수`); };
    row.append(label, input);
    return row;
  }));
  const rows = [
    ...STAT_KEYS.map(k => ['stats', k, GOD_STAT_LABELS[k] || k]),
    ...Object.entries(REC_LABELS).map(([k, label]) => ['rec', k, label])
  ];
  el('god-records').replaceChildren(...rows.map(([group, key, text]) => {
    const row = document.createElement('div'), label = document.createElement('label'), input = document.createElement('input');
    row.className = 'god-row';
    label.textContent = text; label.htmlFor = `god-${group}-${key}`;
    input.id = label.htmlFor; input.type = 'number'; input.min = '0'; input.value = Profile[group][key] || 0;
    input.onchange = () => { Profile[group][key] = Math.floor(num(input.value, 0, 9999999, 0)); godCommit(`✅ ${text} 수정`); };
    row.append(label, input);
    return row;
  }));
}

/* ---------------------------- 관리자 (서버 로그인) ---------------------------- */
const ADMIN_ERRORS = { wrong_login: '이메일 또는 비밀번호가 맞지 않아요.', not_admin: '로그인은 됐지만 관리자로 등록되지 않은 계정이에요.' };
// 관리자로 로그인하기 전에는 신 모드 설정을 모두 잠금
function applyGodLock() {
  const lock = !adminOn();
  el('god-lock-note').hidden = !lock;
  for (const c of godModal.querySelectorAll('input, select, button, textarea')) {
    if (c.id === 'god-close' || c.closest('#adm-login')) continue;
    c.disabled = lock;
  }
}
function renderAdmin() {
  const on = adminOn();
  el('adm-login').hidden = on;
  el('adm-panel').hidden = !on;
  if (on) { loadAdminEvents(); loadAdminCards(); }
  applyGodLock();
}
async function submitAdminLogin() {
  const email = el('adm-email').value.trim(), password = el('adm-password').value, msg = el('adm-msg');
  if (!email || !password) { msg.textContent = '이메일과 비밀번호를 입력해 주세요.'; return; }
  msg.textContent = '확인 중...';
  try {
    await adminLogin(email, password);
    msg.textContent = '✅ 관리자로 로그인했어요. (새로고침하면 풀려요)';
    Sfx.synergy();
  } catch (e) { msg.textContent = ADMIN_ERRORS[e.message] || '⚠️ 로그인하지 못했어요. 인터넷 연결을 확인해 주세요.'; }
  el('adm-password').value = '';
  renderAdmin();
  renderGod();
  applyGodLock();
}
// 기간 이벤트 켜고 끄기, XP 배율, 종료일
async function loadAdminEvents() {
  let events;
  try { events = await rpc('admin_get_events'); } catch (e) { el('adm-msg').textContent = '⚠️ 이벤트를 불러오지 못했어요.'; return; }
  el('adm-events').replaceChildren(...(events || []).map(ev => {
    const mul = make('input', ''), end = make('input', '');
    mul.type = 'number'; mul.min = '1'; mul.max = '10'; mul.step = '0.5'; mul.value = ev.xp_mul;
    end.type = 'date';
    // 종료일은 한국 시간 기준 '그날까지'
    end.value = new Date(Date.parse(ev.ends_at) + 9 * 3600000 - 1000).toISOString().slice(0, 10);
    const apply = async active => {
      try {
        await rpc('admin_set_event', {
          p_id: ev.id, p_active: active, p_xp_mul: num(mul.value, 1, 10, ev.xp_mul),
          p_ends_at: end.value ? new Date(Date.parse(`${end.value}T00:00:00+09:00`) + 86400000).toISOString() : null
        });
        el('adm-msg').textContent = `✅ ${ev.name} 저장 (다른 기기는 최대 5분 뒤 반영)`;
        await refreshLive(true);
      } catch (e) { el('adm-msg').textContent = '⚠️ 저장하지 못했어요. 종료일이 시작일보다 뒤인지, 로그인이 유효한지 확인해 주세요.'; }
      loadAdminEvents();
    };
    const toggle = make('button', 'btn' + (ev.active ? '' : ' btn-orange'), ev.active ? '켜짐 (누르면 끄기)' : '꺼짐 (누르면 켜기)');
    const save = make('button', 'btn', '저장');
    toggle.type = save.type = 'button';
    toggle.onclick = () => apply(!ev.active);
    save.onclick = () => apply(ev.active);
    return make('div', 'adm-event', null, make('b', '', ev.name),
      make('div', 'god-row', null, make('label', '', 'XP 배율'), mul),
      make('div', 'god-row', null, make('label', '', '종료일 (이 날까지)'), end),
      make('div', 'pf-backup', null, toggle, save));
  }));
}

// 카드 켜고 끄기 (모든 사람에게 적용)
let adminCardBusy = false;
async function loadAdminCards() {
  try { await refreshLive(true, true); } catch (e) { el('adm-msg').textContent = '⚠️ 카드 설정을 불러오지 못했어요.'; return; }
  drawAdminCards();
}
function drawAdminCards() {
  const off = new Set(Live.disabled || DEFAULT_DISABLED);
  el('adm-card-count').textContent = `꺼진 카드 ${off.size}장 (한 등급은 최소 ${MIN_PER_RARITY}장이 켜져 있어야 적용돼요)`;
  el('adm-cards').replaceChildren(...['legend', 'epic', 'rare', 'common'].map(grade => make('div', 'adm-grade', null,
    make('b', '', RARITY[grade].name),
    make('div', 'hub-row', null, ...FULL_RARITY[grade].map(id => {
      const d = CARD_DEFS[id], isOff = off.has(id);
      const b = make('button', 'hub-chip adm-card' + (isOff ? ' off' : ' on'), `${d.icon} ${d.name}${isOff ? ' · 꺼짐' : ''}`);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(!isOff));
      b.onclick = () => setAdminCard(id, !isOff, off);
      return b;
    })))));
}
async function setAdminCard(id, disable, off) {
  if (adminCardBusy) return;
  if (disable && FULL_RARITY[rarityOf(id)].filter(c => c !== id && !off.has(c)).length < MIN_PER_RARITY) {
    el('adm-msg').textContent = `한 등급에 최소 ${MIN_PER_RARITY}장은 켜 두어야 해요.`;
    return;
  }
  adminCardBusy = true;
  try {
    await rpc('admin_set_card', { p_card: id, p_disabled: disable });
    await refreshLive(true, true);
    el('adm-msg').textContent = `✅ ${CARD_DEFS[id].name} ${disable ? '끄기' : '켜기'} 저장 (다른 기기는 최대 5분 뒤 새 매치부터 반영)`;
    Sfx.cardPick();
  } catch (e) {
    el('adm-msg').textContent = /too_many/.test(e.message) ? '카드는 최대 20장까지 끌 수 있어요.' : '⚠️ 저장하지 못했어요. 로그인이 만료됐는지 확인해 주세요.';
  }
  adminCardBusy = false;
  drawAdminCards();
}

function openGod() {
  if (!Profile.dev) return;
  releaseTouch();
  godResetArmed = false;
  el('god-reset').textContent = '레벨·전적·도감 전부 초기화';
  godModal.style.display = 'flex';
  godModal.scrollTop = 0;
  renderGod();
  renderAdmin();
  godStatus('');
}
function closeGod() { godModal.style.display = 'none'; }

el('god-close').onclick = closeGod;
el('adm-login-btn').onclick = submitAdminLogin;
el('adm-password').addEventListener('keydown', e => { if (e.key === 'Enter') submitAdminLogin(); });
el('adm-feedback').onclick = () => { closeGod(); openHub('feedback'); };
el('adm-logout').onclick = () => { adminLogout(); el('adm-msg').textContent = '로그아웃했어요.'; renderAdmin(); };
el('god-level-apply').onclick = () => {
  Profile.xp = xpForLevel(Math.floor(num(el('god-level').value, 1, MAX_LEVEL, myLevel())));
  godCommit(`✅ Lv.${myLevel()} 로 설정`);
};
// 달러는 랭킹과 무관하므로 「직접 고침」 표시(Profile.modified)를 남기지 않음
function godMoney(v, msg) {
  if (!adminOn()) { godStatus('🔒 관리자 로그인 후에 사용할 수 있어요.'); return; }
  Profile.money = Math.max(0, Math.min(99999999, Math.floor(v)));
  saveProfile(); renderGod(); godStatus(msg || `✅ 달러 $${Profile.money}`); Sfx.cardPick();
}
el('god-money-apply').onclick = () => godMoney(num(el('god-money').value, 0, 99999999, Profile.money));
godModal.querySelectorAll('[data-money]').forEach(b => { b.onclick = () => godMoney(Profile.money + Number(b.dataset.money)); });
el('god-xp-apply').onclick = () => { Profile.xp = Math.floor(num(el('god-xp').value, 0, 99999999, Profile.xp)); godCommit(); };
godModal.querySelectorAll('[data-xp]').forEach(b => {
  b.onclick = () => { Profile.xp = Math.max(0, Profile.xp + Number(b.dataset.xp)); godCommit(`✅ ${b.textContent} → Lv.${levelInfo(Profile.xp).level}`); };
});
for (const key of GOD_FIELDS) {
  el('god-' + key).onchange = () => { Profile.god[key] = el('god-' + key).value; godCommit(); };
}
for (const k of ['common', 'rare', 'epic', 'legend', 'mythic']) {
  el('god-r-' + k).onchange = () => {
    const v = el('god-r-' + k).value, r = Profile.god.rates;
    if (k === 'legend') r.legend = v === '' ? null : Number(v); else if (k === 'mythic') r.mythic = v === '' ? null : Number(v); else if (v === '') delete r.tier[k]; else r.tier[k] = Number(v);
    godCommit('✅ 등장 확률 적용');
  };
}
el('god-rate-reset').onclick = () => { Profile.god.rates = { tier: {}, legend: null, mythic: null, cards: {} }; godCommit('확률을 기본값으로 되돌렸어요.'); };
const addStart = n => { const id = el('god-start-pick').value; for (let i = 0; i < n; i++) Profile.god.startCards.push(id); godCommit(`✅ ${CARD_DEFS[id].name} 추가`); };
el('god-start-add').onclick = () => addStart(1);
el('god-start-add3').onclick = () => addStart(3);
el('god-start-clear').onclick = () => { Profile.god.startCards = []; godCommit('시작 카드를 비웠어요.'); };
el('adm-award').onclick = async () => {
  el('adm-msg').textContent = '부여 중...';
  try { const n = await rpc('admin_award_top'); el('adm-msg').textContent = `✅ 새로 ${n}개 칭호를 부여했어요. 해당 유저가 접속하면 팝업이 떠요.`; Sfx.synergy(); }
  catch (e) { el('adm-msg').textContent = '⚠️ 부여하지 못했어요. (관리자 로그인 필요)'; }
};
el('adm-devtools').onclick = async () => {
  const box = el('adm-dev'); box.textContent = '불러오는 중...';
  try {
    const rows = await rpc('admin_get_devtools');
    if (!rows || !rows.length) { box.textContent = '감지 기록이 없어요.'; return; }
    box.replaceChildren(...rows.map(r => {
      const d = document.createElement('div');
      const t = new Date(r.last_at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' });
      d.textContent = `${r.verified ? '✅' : '❔'} ${r.nick || '(이름 없음)'} · Lv${r.level ?? '?'} · ID ${r.pid} · ${r.times}회 · 마지막 ${t}`;
      return d;
    }));
  } catch (e) { box.textContent = '⚠️ 불러오지 못했어요. (관리자 로그인 필요)'; }
};
el('god-codex-all').onclick = () => { Profile.codex = CARD_POOL.slice(); godCommit('✅ 도감을 전부 해금했어요.'); };
el('god-codex-reset').onclick = () => { Profile.codex = []; Profile.favs = []; godCommit('도감을 초기화했어요.'); };
el('god-reset').onclick = () => {
  if (!godResetArmed) { godResetArmed = true; el('god-reset').textContent = '정말 초기화? 한 번 더 누르기'; return; }
  godResetArmed = false;
  el('god-reset').textContent = '레벨·전적·도감 전부 초기화';
  Profile.xp = 0; Profile.codex = []; Profile.favs = []; Profile.title = ''; Profile.core = 'none';
  for (const k of STAT_KEYS) Profile.stats[k] = 0;
  for (const k of Object.keys(REC_LABELS)) Profile.rec[k] = 0;
  godCommit('초기화했어요. (닉네임·꾸미기는 그대로)');
  Profile.modified = false; saveProfile(); // 전부 초기화하면 다시 랭킹 참여 가능
};
