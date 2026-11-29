'use strict';

/* ============================================================
   신 모드 (개발자 코드를 넣은 기기 전용): 레벨·XP·선호덱·도감·전적 편집
   ============================================================ */
const godModal = document.getElementById('god-modal');
const godOpen = () => godModal.style.display === 'flex';
const GOD_STAT_LABELS = { played: '플레이한 판', wins: '최종 우승', rounds: '라운드 승리', hardWins: 'AI 어려움 승리', sats: '위성 격추', stars: '3성 완성', legends: '전설 획득' };
const GOD_FIELDS = ['xpMul', 'favSlots', 'favWeight', 'customTitle'];
let godResetArmed = false;

const godStatus = text => { el('god-status').textContent = text; };

// 값을 바꾼 뒤: 범위를 다시 검사하고 저장
function godCommit(message) {
  Profile = cleanProfile(Profile);
  saveProfile();
  renderGod();
  godStatus(message || '✅ 적용했어요.');
  Sfx.cardPick();
}

function renderGod() {
  el('god-level').value = myLevel();
  el('god-xp').value = Profile.xp;
  for (const key of GOD_FIELDS) el('god-' + key).value = Profile.god[key];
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

function openGod() {
  if (!Profile.dev) return;
  releaseTouch();
  godResetArmed = false;
  el('god-reset').textContent = '레벨·전적·도감 전부 초기화';
  godModal.style.display = 'flex';
  godModal.scrollTop = 0;
  renderGod();
  godStatus('');
}
function closeGod() { godModal.style.display = 'none'; }

el('god-close').onclick = closeGod;
el('god-level-apply').onclick = () => {
  Profile.xp = xpForLevel(Math.floor(num(el('god-level').value, 1, MAX_LEVEL, myLevel())));
  godCommit(`✅ Lv.${myLevel()} 로 설정`);
};
el('god-xp-apply').onclick = () => { Profile.xp = Math.floor(num(el('god-xp').value, 0, 99999999, Profile.xp)); godCommit(); };
godModal.querySelectorAll('[data-xp]').forEach(b => {
  b.onclick = () => { Profile.xp = Math.max(0, Profile.xp + Number(b.dataset.xp)); godCommit(`✅ ${b.textContent} → Lv.${levelInfo(Profile.xp).level}`); };
});
for (const key of GOD_FIELDS) {
  el('god-' + key).onchange = () => { Profile.god[key] = el('god-' + key).value; godCommit(); };
}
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
};
