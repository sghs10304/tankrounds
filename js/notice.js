'use strict';

// notice.json의 message를 비우면 종료. until은 선택 사항 (예: 2026-12-18T18:00:00+09:00).
(() => {
  if (!/^https?:$/.test(location.protocol)) return;
  const bar = document.getElementById('urgent-notice');
  const body = bar.querySelector('span');
  let loading = false, current = '', dismissed = '', expiry = 0;
  bar.querySelector('button').onclick = () => {
    dismissed = current;
    bar.hidden = true;
    canvas.focus({ preventScroll: true });
  };

  async function refresh() {
    if (loading || document.hidden) return;
    loading = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch('notice.json?t=' + Math.floor(Date.now() / 60000),
        { cache: 'no-store', signal: controller.signal });
      if (!response.ok) return;
      const data = await response.json();
      if (typeof data.message !== 'string') return;
      const message = data.message.trim();
      const until = data.until ? Date.parse(data.until) : Infinity;
      current = message && until > Date.now() ? message + '|' + until : '';
      if (!current) dismissed = '';
      body.textContent = message;
      bar.hidden = !current || current === dismissed;
      clearTimeout(expiry);
      if (!bar.hidden && until - Date.now() < 2147483647) {
        expiry = setTimeout(() => { bar.hidden = true; }, until - Date.now());
      }
    } catch {
      // 공지를 불러오지 못해도 대전은 그대로 진행한다.
    } finally {
      clearTimeout(timeout);
      loading = false;
    }
  }
  refresh();
  setInterval(refresh, 60000);
  document.addEventListener('visibilitychange', refresh);
})();
