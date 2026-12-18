'use strict';

const GameUpdate = (() => {
  const dialog = document.getElementById('update-dialog');
  const button = document.getElementById('update-now');
  const toast = document.getElementById('update-toast');
  const web = /^https?:$/.test(location.protocol);
  const build = Number(new URL(document.currentScript.src).searchParams.get('v'));
  const valid = v => typeof v === 'string' && /^\d+\.\d+(\.\d+)?$/.test(v);
  const key = 'tankrounds.pendingBuild';
  let pending = null, checking = null, timer = 0;

  function show() {
    if (!pending || !['title', 'matchOver'].includes(G.state)) return;
    if (!Net.active && (Net.client || Net.joining || Net.welcomed)) Net.closeModal();
    if (dialog.open) return;
    winterIntroPending = false;
    document.getElementById('update-from').textContent = 'v' + APP_VERSION;
    document.getElementById('update-to').textContent = 'v' + pending.version;
    const list = document.getElementById('update-notes');
    list.replaceChildren();
    for (const note of pending.notes) {
      if (note.v === APP_VERSION) break;
      const heading = document.createElement('h3');
      heading.textContent = note.title;
      list.append(heading);
      for (const item of note.items) {
        const row = document.createElement('p');
        row.textContent = item;
        list.append(row);
      }
    }
    list.scrollTop = 0;
    dialog.showModal();
  }

  async function readLatest() {
    const ctrl = new AbortController();
    const timeout = setTimeout(() => ctrl.abort(), 5500);
    try {
      const response = await fetch('latest.json?check=' + Date.now(), {cache:'no-store', signal:ctrl.signal});
      if (!response.ok) return false;
      const info = await response.json();
      if (!Number.isSafeInteger(info.build) || !valid(info.version) ||
          !Array.isArray(info.notes) || info.notes[0]?.v !== info.version ||
          !info.notes.every(n => valid(n.v) && typeof n.title === 'string' && Array.isArray(n.items) &&
            n.items.every(x => typeof x === 'string'))) return false;
      if (info.build > build) {
        pending = info;
        show();
        return false;
      }
      if (build !== info.build || info.version !== APP_VERSION) return false;
      let target = 0;
      try { target = Number(sessionStorage.getItem(key)); } catch {}
      if (target && target <= build) {
        try { sessionStorage.removeItem(key); } catch {}
        toast.textContent = '✓ 최신 버전 적용 완료 · v' + APP_VERSION;
        toast.hidden = false;
        setTimeout(() => { toast.hidden = true; }, 4200);
      }
      return true;
    } catch {
      return false;
    } finally {
      clearTimeout(timeout);
    }
  }

  function check() {
    if (!web) return Promise.resolve(true);
    if (pending) { show(); return Promise.resolve(false); }
    if (!checking) checking = readLatest().finally(() => { checking = null; });
    return checking;
  }
  async function allowOnline() {
    const ok = await check();
    if (!ok && !pending) {
      const status = document.getElementById('p2p-status');
      status.textContent = '버전을 확인할 수 없어요. 연결을 확인하고 다시 눌러 주세요.';
      status.style.color = '#ffd54f';
      if (G.state === 'matchOver') {
        toast.textContent = status.textContent;
        toast.hidden = false;
        setTimeout(() => { toast.hidden = true; }, 4200);
      }
    }
    return ok && !pending;
  }
  button.onclick = () => {
    if (!pending || !['title','matchOver'].includes(G.state)) return;
    try { sessionStorage.setItem(key, String(pending.build)); } catch {}
    const url = new URL(location.href);
    url.searchParams.set('update', pending.build + '-' + Date.now());
    location.replace(url.href);
  };
  dialog.addEventListener('cancel', e => e.preventDefault());
  for (const type of ['keydown','keyup']) dialog.addEventListener(type, e => e.stopPropagation());
  if (web) {
    check();
    setInterval(() => { if (!document.hidden) check(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    window.addEventListener('online', check);
  }
  return {
    check, allowOnline, build,
    get blocked() { return !!pending; },
    onState(state) {
      clearTimeout(timer);
      if (state === 'matchOver') timer = setTimeout(show, 2000);
      if (state === 'title') show();
    }
  };
})();
