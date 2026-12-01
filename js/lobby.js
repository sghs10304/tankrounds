'use strict';

/* ============================================================
   공개 방 목록: 방장이 켠 방만 올라감. 보이는 정보는 방 코드·닉네임·레벨·인원·버전
   ============================================================ */
const ROOM_BEAT = 15000, ROOM_POLL = 8000;
const PublicRoom = {
  token: '', // 방마다 새로 만드는 비밀값. 이 값이 있어야 내 방을 고치거나 내릴 수 있음
  timer: null,
  listRequest: 0,

  ready() {
    return Net.isHost && !Net.active && !!Net.client && Net.client.connected && el('my-room-code').textContent.length === 4;
  },
  note(text) { el('pub-note').textContent = text; },

  open() {
    if (this.token) return;
    this.token = randomHex(24);
    this.timer = setInterval(() => this.publish(), ROOM_BEAT);
    this.publish();
  },
  async publish() {
    if (!this.token) return;
    if (!this.ready()) { this.note('방이 만들어지면 목록에 올라가요...'); return; }
    const token = this.token;
    try {
      await rpc('room_upsert', {
        p_token: token, p_code: Net.roomCode, p_mode: Net.mode, p_nick: Profile.nick || '이름 없는 포수',
        p_level: myLevel(), p_players: Object.keys(Net.peers).length + 1, p_version: APP_VERSION
      }, null);
      // 올리는 사이에 방을 닫았다면 다시 내림
      if (this.token !== token) { rpc('room_close', { p_token: token }, null).catch(() => {}); return; }
      this.note('✅ 목록에 공개 중. 모르는 사람도 들어올 수 있어요.');
    } catch (e) {
      if (this.token === token) this.note(/rooms_full/.test(e.message) ? '공개 방이 너무 많아요. 잠시 뒤 다시 시도할게요.' : '⚠️ 목록에 올리지 못했어요. 방 코드로는 초대할 수 있어요.');
    }
  },
  close() {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    const token = this.token;
    this.token = '';
    el('pub-toggle').checked = false;
    this.note('');
    if (token) rpc('room_close', { p_token: token }, null).catch(() => {});
  },
  // 온라인 창을 열 때: 기본은 비공개
  reset() {
    this.close();
    el('pub-list').replaceChildren(make('p', 'hub-empty', '불러오는 중...'));
    setTimeout(() => this.refresh(), 0);
  },

  async refresh() {
    if (el('p2p-modal').style.display !== 'flex' || Net.welcomed || Net.active) return;
    const request = ++this.listRequest;
    let rooms;
    try { rooms = await rpc('list_rooms', {}, null); } catch (e) {
      if (request === this.listRequest) el('pub-list').replaceChildren(make('p', 'hub-empty', '⚠️ 목록을 불러오지 못했어요.'));
      return;
    }
    if (request === this.listRequest) this.draw(Array.isArray(rooms) ? rooms : []);
  },
  draw(rooms) {
    const others = rooms.filter(r => Object.hasOwn(MODE_LABELS, r.mode) && !(this.token && r.code === Net.roomCode));
    if (!others.length) { el('pub-list').replaceChildren(make('p', 'hub-empty', '지금 열린 공개 방이 없어요.')); return; }
    el('pub-list').replaceChildren(...others.map(r => {
      const cap = r.mode === '1v1' ? 2 : 4, full = r.players >= cap, old = r.version !== APP_VERSION;
      const join = make('button', 'btn btn-orange', old ? '버전 다름' : full ? '가득 참' : '입장');
      join.type = 'button';
      join.disabled = old || full;
      if (old) join.title = '새로고침해서 같은 버전으로 맞춰 주세요';
      join.onclick = () => { el('join-code-input').value = String(r.code); Net.joinRoom(String(r.code)); };
      return make('div', 'pub-room', null,
        make('div', '', null,
          make('b', '', `${r.nick || '이름 없는 포수'} · Lv.${r.level}`),
          make('small', '', `${MODE_LABELS[r.mode]} · ${r.players}/${cap}명 · v${r.version}`)),
        join);
    }));
  }
};

el('pub-toggle').addEventListener('change', e => {
  if (!e.target.checked) { PublicRoom.close(); return; }
  if (!Net.isHost || Net.active) { e.target.checked = false; PublicRoom.note('방장일 때만 공개할 수 있어요.'); return; }
  PublicRoom.open();
});
el('pub-refresh').addEventListener('click', () => PublicRoom.refresh());
setInterval(() => PublicRoom.refresh(), ROOM_POLL);

// 창을 닫아 버려도 목록에서 바로 내림 (못 내려도 45초 뒤 사라짐)
window.addEventListener('pagehide', () => {
  if (!PublicRoom.token) return;
  fetch(API_URL + 'room_close', {
    method: 'POST', keepalive: true, headers: { apikey: API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_token: PublicRoom.token })
  }).catch(() => {});
});
