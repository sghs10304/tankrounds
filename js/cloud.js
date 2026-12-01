'use strict';

/* ============================================================
   클라우드 저장: 복구 코드를 만든 기기만 매치가 끝날 때 자동으로 서버에 저장
   코드는 서버에 해시만 남김. 기록은 이름·연락처 없이 게임 데이터만 저장
   ============================================================ */
const CLOUD_DELAY = 12000;
let cloudTimer = 0, cloudBusy = false, cloudDirty = false, cloudAt = 0;
try { cloudAt = Number(localStorage.getItem('tankrounds.cloudAt')) || 0; } catch (e) { /* 무시 */ }

const cloudStatus = text => { el('pf-status').textContent = text; };
function cloudInfo() {
  el('pf-cloud-off').hidden = !Profile.cloud;
  el('pf-cloud-make').textContent = Profile.cloud ? '복구 코드 다시 만들기' : '복구 코드 만들기';
  el('pf-cloud-info').textContent = Profile.cloud
    ? (cloudAt ? `☁️ 자동 저장 켜짐 · 마지막 저장 ${new Date(cloudAt).toLocaleString('ko-KR')}` : '☁️ 자동 저장 켜짐')
    : '아직 클라우드에 저장하지 않았어요.';
}

// saveProfile 이 부를 때마다 12초 안에 한 번만 보냄
function scheduleCloud() {
  if (!Profile.cloud) return;
  cloudDirty = true;
  if (cloudTimer) return;
  cloudTimer = setTimeout(() => { cloudTimer = 0; cloudPush().catch(() => {}); }, CLOUD_DELAY);
}
async function cloudPush() {
  if (!Profile.cloud || cloudBusy) return false;
  cloudBusy = true; cloudDirty = false;
  try {
    // 개발자 모드 표시는 올리지 않음 (불러온 기기에서 개발자 코드를 다시 입력)
    await rpc('cloud_save', { p_player: Profile.pid, p_secret: Profile.psecret, p_data: { ...Profile, dev: false } }, null);
    cloudAt = Date.now();
    try { localStorage.setItem('tankrounds.cloudAt', String(cloudAt)); } catch (e) { /* 무시 */ }
    return true;
  } catch (e) {
    cloudDirty = true;
    if (/rate_limited/.test(e.message)) scheduleCloud();
    throw e;
  } finally { cloudBusy = false; }
}

async function makeCloudCode() {
  const again = Profile.cloud;
  if (again && !window.confirm('새 복구 코드를 만들면 이전 코드는 쓸 수 없어요. 계속할까요?')) return;
  const btn = el('pf-cloud-make');
  btn.disabled = true; cloudStatus('서버에 저장하는 중...');
  try {
    Profile.cloud = true; saveProfile();
    for (let i = 0; i < 2 && !(await cloudPush().catch(e => { if (/rate_limited/.test(e.message)) return false; throw e; })); i++) {
      await new Promise(r => setTimeout(r, 10500)); // 방금 저장했다면 10초 기다림
    }
    const code = await rpc('cloud_make_code', { p_player: Profile.pid, p_secret: Profile.psecret }, null);
    el('pf-cloud-code').textContent = `${code.slice(0, 4)}-${code.slice(4, 8)}-${code.slice(8)}`;
    cloudStatus('✅ 복구 코드를 만들었어요. 지금 꼭 적어 두세요! (다시 볼 수 없어요)');
    Sfx.synergy();
  } catch (e) {
    Profile.cloud = again; saveProfile();
    cloudStatus('⚠️ 서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
  }
  btn.disabled = false;
  cloudInfo();
}

async function restoreCloud() {
  const input = el('pf-cloud-input'), btn = el('pf-cloud-restore');
  const raw = input.value.trim();
  if (!raw) { cloudStatus('복구 코드를 입력해 주세요.'); return; }
  btn.disabled = true; cloudStatus('확인하는 중...');
  try {
    const res = await rpc('cloud_restore', { p_code: raw }, null);
    if (!res) { cloudStatus('코드가 맞지 않아요. 글자를 다시 확인해 주세요.'); btn.disabled = false; return; }
    const next = cleanProfile({ ...res.data, dev: false });
    const saved = new Date(res.saved_at).toLocaleString('ko-KR');
    const warn = Profile.xp > next.xp ? '\n\n⚠️ 지금 기기의 레벨이 더 높아요. 불러오면 지금 기록이 사라져요!' : '';
    if (!window.confirm(`지금 기록(${profileSummary(Profile)})을\n저장된 기록(${profileSummary(next)}, ${saved} 저장)으로 바꿀까요?${warn}`)) { btn.disabled = false; cloudStatus(''); return; }
    Profile = next; Profile.cloud = true;
    cloudAt = Date.parse(res.saved_at) || Date.now();
    try { localStorage.setItem('tankrounds.cloudAt', String(cloudAt)); } catch (e) { /* 무시 */ }
    saveProfile();
    input.value = '';
    el('pf-nick').value = Profile.nick;
    renderProfile();
    cloudStatus('✅ 불러오기 완료! 이 기기도 자동 저장이 켜졌어요. (개발자 모드는 코드를 다시 입력해 주세요)');
    Sfx.synergy();
  } catch (e) {
    cloudStatus(/rate_limited/.test(e.message) ? '시도가 너무 많아요. 1분 뒤에 다시 해 주세요.' : '⚠️ 서버에 연결하지 못했어요.');
  }
  btn.disabled = false;
  cloudInfo();
}

async function stopCloud() {
  if (!window.confirm('서버에 저장된 기록과 복구 코드를 삭제하고 자동 저장을 끌까요?\n(이 기기의 기록은 그대로예요)')) return;
  try {
    await rpc('cloud_delete', { p_player: Profile.pid, p_secret: Profile.psecret }, null);
    Profile.cloud = false; cloudAt = 0; saveProfile();
    el('pf-cloud-code').textContent = '';
    cloudStatus('서버의 저장 기록을 삭제했어요.');
  } catch (e) { cloudStatus('⚠️ 삭제하지 못했어요. 인터넷 연결을 확인해 주세요.'); }
  cloudInfo();
}

el('pf-cloud-make').onclick = makeCloudCode;
el('pf-cloud-restore').onclick = restoreCloud;
el('pf-cloud-off').onclick = stopCloud;
el('pf-cloud-input').addEventListener('keydown', e => { if (e.key === 'Enter') restoreCloud(); });
// 창을 닫거나 탭을 숨길 때 밀린 저장을 바로 보냄
document.addEventListener('visibilitychange', () => { if (document.hidden && cloudDirty && Profile.cloud) cloudPush().catch(() => {}); });
