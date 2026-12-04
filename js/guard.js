'use strict';

/* ============================================================
   개발자 도구 감지 + 경고 (100% 막을 수는 없어서 '감지 + 경고 + 기록')
   - F12 / Ctrl+Shift+I,J,C / Ctrl+U / 우클릭 막기
   - 감지: ① 콘솔 getter ② 창 크기 차이 ③ debugger 지연 시간
   - 감지되면 검정 바탕 + 빨간 글씨 경고 화면으로 게임을 가리고 멈춤
   - 서버에 닉네임/플레이어 ID 로 기록 (관리자 패널에서 확인). 관리자는 모두 제외
   ============================================================ */
const DevGuard = { open: false, since: 0, locked: false, how: '' };
(() => {
  const isAdmin = () => typeof adminOn === 'function' && adminOn();
  const typing = t => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  addEventListener('keydown', e => {
    const k = (e.key || '').toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (e.key === 'F12' || (mod && e.shiftKey && 'ijc'.includes(k)) || (mod && !e.shiftKey && k === 'u')) {
      e.preventDefault(); e.stopPropagation();
    }
  }, true);
  addEventListener('contextmenu', e => { if (!typing(e.target)) e.preventDefault(); });

  // ---- 경고 화면 ----
  const ov = document.createElement('div');
  ov.id = 'devguard-overlay';
  ov.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:none;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;text-align:center;background:#000;color:#f00;font-family:sans-serif;user-select:none';
  ov.innerHTML = '<div style="font-size:clamp(34px,8vw,84px);font-weight:900;letter-spacing:2px">⚠ 개발자 도구 감지됨</div>' +
    '<div style="font-size:clamp(16px,2.6vw,26px);font-weight:700;line-height:1.6;max-width:860px">개발자 도구로 게임을 조작하는 것은 부정행위예요.<br>감지 기록(닉네임·플레이어 ID·시각)이 서버에 저장되었고, 반복되면 랭킹 제외 등 <u>제재</u>를 받을 수 있어요.<br>개발자 도구를 닫으면 게임이 다시 진행돼요.</div>' +
    '<div id="devguard-who" style="font-size:clamp(13px,2vw,18px);opacity:.85"></div>';
  ['pointerdown', 'mousedown', 'click', 'touchstart', 'wheel', 'keydown'].forEach(t => ov.addEventListener(t, e => { e.stopPropagation(); }, true));
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(ov));

  const show = on => {
    DevGuard.locked = on;
    if (!ov.parentNode) return;
    if (on) {
      const who = ov.querySelector('#devguard-who');
      who.textContent = `${(typeof Profile !== 'undefined' && Profile.nick) || '이름 없는 포수'} · ID ${((typeof Profile !== 'undefined' && Profile.pid) || '').slice(0, 8) || '-'}`;
    }
    ov.style.display = on ? 'flex' : 'none';
  };

  // ---- 서버 기록 (같은 사람은 서버에서 10분에 1번만 저장) ----
  let reportedAt = 0;
  const report = () => {
    if (Date.now() - reportedAt < 60000) return;
    reportedAt = Date.now();
    try {
      if (typeof rpc === 'function' && typeof Profile !== 'undefined' && Profile.pid)
        rpc('report_devtools', { p_player: Profile.pid, p_secret: Profile.psecret || '', p_nick: Profile.nick || '', p_kind: DevGuard.how || 'open', p_version: typeof APP_VERSION === 'string' ? APP_VERSION : '' }, null).catch(() => {});
    } catch (e) { /* 무시 */ }
  };

  // ---- 감지 ----
  const probe = new Image();
  let probed = false;
  Object.defineProperty(probe, 'id', { get() { probed = true; return ''; } });
  let sizeHits = 0, clearCount = 0, tick = 0;

  const check = () => {
    if (isAdmin()) { DevGuard.open = false; DevGuard.since = 0; show(false); return; }
    let how = '';
    probed = false;
    console.debug(probe);
    if (probed) how = 'console';
    const big = !IS_TOUCH && (outerWidth - innerWidth > 300 || outerHeight - innerHeight > 300);
    sizeHits = big ? sizeHits + 1 : 0;
    if (!how && sizeHits >= 2) how = 'size';
    if (!how && (++tick % 2 === 0)) { // debugger 가 멈추면 시간이 오래 걸림
      const t0 = performance.now();
      try { (new Function('debugger'))(); } catch (e) { /* 무시 */ }
      if (performance.now() - t0 > 120) how = 'debugger';
    }
    if (how) {
      clearCount = 0;
      if (!DevGuard.open) { DevGuard.since = Date.now(); DevGuard.how = how; }
      DevGuard.open = true;
      show(true);
      report();
    } else if (DevGuard.open && ++clearCount >= 2) { // 두 번 연속 안 잡혀야 해제
      DevGuard.open = false; DevGuard.since = 0; DevGuard.how = '';
      show(false);
    }
  };
  setInterval(check, 1000);
  addEventListener('resize', () => setTimeout(check, 200));
})();
