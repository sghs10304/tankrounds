'use strict';

/* ============================================================
   온라인 방 초대: 방장이 접속 중인 메뉴 대기 플레이어에게 초대를 보냄.
   - 보내기: 대기실(방장)에서 [초대] → invite_send (같은 사람에게 30초 쿨다운)
   - 받기: 메뉴 상태일 때만 5초마다 invite_poll → 토스트 [수락][거절]
   - 게임 중·다른 대기실에 있는 사람에게는 서버가 보내지 않음
   ============================================================ */
const INVITE_POLL = 5000, INVITE_COOL = 30000, INVITE_SHOW = 20000;
const Invite = {
  sentAt: {},       // handle -> 마지막 초대 시각 (화면 표시용 쿨다운)
  queue: [],
  shown: null,
  hideTimer: 0,
  lastListAt: 0,
  busy: false,

  /* ---------- 받는 쪽 ---------- */
  async poll() {
    if (this.busy || Presence.status() !== '메뉴') return;
    this.busy = true;
    try {
      const list = await rpc('invite_poll', { p_session: Presence.id }, null);
      if (Array.isArray(list)) for (const v of list) if (/^[A-Z0-9]{4}$/.test(v.code)) this.queue.push({ nick: String(v.nick || '플레이어').slice(0, 8), code: v.code });
    } catch (e) { /* 네트워크 오류는 다음 주기에 재시도 */ }
    this.busy = false;
    this.next();
  },
  next() {
    if (this.shown || !this.queue.length || Presence.status() !== '메뉴') return;
    const inv = this.queue.shift();
    this.shown = inv;
    el('inv-text').textContent = `📨 ${inv.nick}님이 초대했어요! (방 ${inv.code})`;
    el('invite-toast').style.display = 'flex';
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.hide(), INVITE_SHOW);
    try { Sfx.cardPick(); } catch (e) {}
  },
  hide() {
    clearTimeout(this.hideTimer);
    this.shown = null;
    el('invite-toast').style.display = 'none';
    this.next();
  },
  accept() {
    const inv = this.shown;
    if (!inv) return;
    this.queue.length = 0;
    this.hide();
    if (G.state !== 'title' || Net.active) return;
    G.menuPage = null;
    Net.openModal();
    el('join-code-input').value = inv.code;
    Net.joinRoom(inv.code);
  },

  /* ---------- 보내는 쪽 (방 만들기 화면) ---------- */
  hosting() {
    return el('p2p-modal').style.display === 'flex' && Net.isHost && !Net.active && Net.roomCode && Net.client && Net.client.connected;
  },
  tickList() {
    const box = el('invite-section');
    if (!this.hosting()) { box.hidden = true; return; }
    const joined = Object.keys(Net.peers).length + 1;
    if (joined >= Net.playerCount()) { box.hidden = true; return; } // 방이 가득 차면 숨김
    box.hidden = false;
    if (Date.now() - this.lastListAt > 6000) { this.lastListAt = Date.now(); Presence.refresh(true).then(() => this.draw()); }
    this.draw();
  },
  draw() {
    if (!this.hosting()) return;
    const cand = Presence.players.filter(p => !p.is_self && p.status === '메뉴' && p.handle);
    const list = el('invite-list');
    if (!cand.length) { list.replaceChildren(make('p', 'hub-empty', '지금 초대할 수 있는 접속자가 없어요.')); return; }
    const now = Date.now();
    list.replaceChildren(...cand.slice(0, 20).map(p => {
      const cool = (this.sentAt[p.handle] || 0) + INVITE_COOL > now;
      const btn = make('button', 'btn btn-orange inv-btn', cool ? '초대함' : '초대');
      btn.type = 'button'; btn.disabled = cool;
      btn.onclick = () => this.send(p);
      return make('div', 'pub-room', null,
        make('div', '', null, make('b', '', String(p.nick || '이름 없는 포수').slice(0, 8)), make('small', '', `Lv.${p.level}`)), btn);
    }));
  },
  async send(p) {
    this.sentAt[p.handle] = Date.now();
    this.draw();
    const note = el('pub-note');
    try {
      const r = await rpc('invite_send', { p_session: Presence.id, p_target: p.handle, p_code: Net.roomCode }, null);
      const msg = { ok: `📨 ${p.nick}님에게 초대를 보냈어요`, cooldown: '⏳ 같은 사람에게는 30초 뒤에 다시 초대할 수 있어요', busy: '이미 게임 중이거나 다른 방에 있어요', gone: '그 플레이어는 방금 나갔어요', not_hosting: '방이 아직 준비되지 않았어요' }[r] || '초대를 보내지 못했어요';
      if (r !== 'ok' && r !== 'cooldown') delete this.sentAt[p.handle];
      note.textContent = msg;
    } catch (e) { delete this.sentAt[p.handle]; note.textContent = '⚠️ 초대를 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.'; }
    this.draw();
  }
};
el('inv-ok').onclick = () => Invite.accept();
el('inv-no').onclick = () => Invite.hide();
setInterval(() => Invite.poll(), INVITE_POLL);
setInterval(() => Invite.tickList(), 1500);
