'use strict';

/* ============================================================
   개발자 도구 억제 (완전히 막을 수는 없어서 '억제 + 기록 차단'용)
   - F12 / Ctrl+Shift+I,J,C / Ctrl+U / 우클릭 막기
   - 개발자 도구가 열려 있는 동안은 랭킹·통계 업로드를 건너뜀 (관리자는 제외)
   ============================================================ */
const DevGuard = { open: false, since: 0 };
(() => {
  const typing = t => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  addEventListener('keydown', e => {
    const k = (e.key || '').toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (e.key === 'F12' || (mod && e.shiftKey && 'ijc'.includes(k)) || (mod && !e.shiftKey && k === 'u')) {
      e.preventDefault(); e.stopPropagation();
    }
  }, true);
  addEventListener('contextmenu', e => { if (!typing(e.target)) e.preventDefault(); });

  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;display:none;padding:8px 12px;text-align:center;font:700 14px sans-serif;color:#fff;background:#b71c1c';
  bar.textContent = '🔒 개발자 도구가 열려 있어요. 닫을 때까지 기록이 랭킹에 올라가지 않아요.';
  document.addEventListener('DOMContentLoaded', () => document.body.appendChild(bar));

  // 콘솔이 열려 있으면 console.log 가 아래 객체의 id 를 읽어 감 (크롬 계열)
  const probe = new Image();
  let probed = false;
  Object.defineProperty(probe, 'id', { get() { probed = true; return ''; } });
  const check = () => {
    probed = false;
    console.debug(probe);
    const docked = !IS_TOUCH && (outerWidth - innerWidth > 260 || outerHeight - innerHeight > 260);
    const now = probed || docked;
    if (now) DevGuard.since = DevGuard.since || Date.now();
    else DevGuard.since = 0;
    DevGuard.open = now;
    if (bar.parentNode) bar.style.display = now && !(typeof adminOn === 'function' && adminOn()) ? 'block' : 'none';
  };
  setInterval(check, 1500);
})();
