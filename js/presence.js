'use strict';

/* ============================ 실시간 접속자 현황 ============================
 * 별도 heartbeat로 메뉴·대기실·게임 중 상태를 집계한다.
 * 게임 P2P / 공개 방 목록 데이터에는 관여하지 않는다.
 */
const PRESENCE_BEAT = 20000;
const PRESENCE_POLL = 12000;
const PRESENCE_SESSION_KEY = 'tankrounds.presence.session.v1';

function presenceSessionId() {
  try {
    let id = sessionStorage.getItem(PRESENCE_SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      sessionStorage.setItem(PRESENCE_SESSION_KEY, id);
    }
    return id;
  } catch (e) {
    return crypto.randomUUID();
  }
}

const Presence = {
  id: presenceSessionId(),
  count: null,
  players: [],
  expanded: false,
  lastPoll: 0,
  lastPing: 0,
  busy: false,
  error: false,

  status() {
    if (el('p2p-modal')?.style.display === 'flex' || Net.joining || Net.welcomed && !Net.active) return '대기실';
    if (G.state !== 'title' || Net.active) return '게임 중';
    return '메뉴';
  },

  async ping() {
    if (this.busy) return;
    this.busy = true;
    try {
      await rpc('presence_ping', {
        p_session: this.id,
        p_nick: Profile.nick || '이름 없는 포수',
        p_level: myLevel(),
        p_status: this.status()
      }, null);
      this.lastPing = Date.now();
      this.error = false;
    } catch (e) {
      this.error = true;
    } finally {
      this.busy = false;
    }
  },

  async refresh(force = false) {
    if (!force && Date.now() - this.lastPoll < PRESENCE_POLL) return;
    this.lastPoll = Date.now();
    try {
      const data = await rpc('presence_list', { p_session: this.id }, null);
      this.count = Number(data?.count) || 0;
      this.players = Array.isArray(data?.players) ? data.players.slice(0, 60) : [];
      this.error = false;
    } catch (e) {
      this.error = true;
    }
  },

  async tick() {
    if (Date.now() - this.lastPing >= PRESENCE_BEAT) await this.ping();
    await this.refresh();
  }
};

function drawPresenceWidget() {
  const x = W - 306, y = 22, w = 278, h = 54;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(7,10,30,0.92)';
  rr(x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = Presence.expanded ? '#69f0ae' : 'rgba(105,240,174,0.65)';
  ctx.lineWidth = Presence.expanded ? 2.5 : 1.5; ctx.stroke();

  ctx.fillStyle = '#69f0ae';
  ctx.beginPath(); ctx.arc(x + 24, y + 27, 5, 0, Math.PI * 2); ctx.fill();
  ctx.font = '900 17px ' + FONT; ctx.fillStyle = '#fff';
  ctx.fillText(Presence.count === null ? '접속자 확인 중' : '온라인 ' + Presence.count + '명', x + 40, y + 23);
  ctx.font = '12px ' + FONT; ctx.fillStyle = '#9da8c9';
  ctx.fillText(Presence.error ? '연결 상태 확인 필요' : '현재 접속 중인 플레이어', x + 40, y + 42);
  ctx.font = 'bold 17px ' + FONT; ctx.fillStyle = '#aeb4d8';
  ctx.fillText(Presence.expanded ? '⌃' : '⌄', x + w - 26, y + 34);

  if (Presence.expanded) {
    const py = y + h + 9, ph = 330;
    ctx.fillStyle = 'rgba(7,10,30,0.97)';
    rr(x, py, w, ph, 15); ctx.fill();
    ctx.strokeStyle = 'rgba(105,240,174,0.55)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.font = '900 15px ' + FONT; ctx.fillStyle = '#fff';
    ctx.fillText('접속 중인 플레이어', x + 16, py + 27);
    ctx.font = '12px ' + FONT; ctx.fillStyle = '#8994b8';
    ctx.textAlign = 'right';
    ctx.fillText(Presence.count === null ? '—' : Presence.count + '명', x + w - 15, py + 27);
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.moveTo(x + 14, py + 40); ctx.lineTo(x + w - 14, py + 40); ctx.stroke();

    if (!Presence.players.length) {
      ctx.font = '13px ' + FONT; ctx.fillStyle = '#9da8c9';
      ctx.fillText(Presence.error ? '접속자 정보를 불러오지 못했어요.' : '접속자를 불러오는 중...', x + 16, py + 68);
    } else {
      Presence.players.slice(0, 8).forEach((p, i) => {
        const ry = py + 68 + i * 31;
        ctx.fillStyle = p.is_self ? 'rgba(105,240,174,0.10)' : 'rgba(255,255,255,0.035)';
        rr(x + 10, ry - 17, w - 20, 27, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 22, ry - 4, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = '#69f0ae'; ctx.fill();
        ctx.font = 'bold 12px ' + FONT; ctx.fillStyle = p.is_self ? '#69f0ae' : '#e7eaff';
        ctx.fillText(String(p.nick || '이름 없는 포수').slice(0, 8) + (p.is_self ? ' (나)' : ''), x + 33, ry);
        ctx.textAlign = 'right'; ctx.font = '11px ' + FONT; ctx.fillStyle = '#aab2d2';
        ctx.fillText('Lv.' + p.level + ' · ' + p.status, x + w - 17, ry);
        ctx.textAlign = 'left';
      });
      if (Presence.players.length > 8) {
        ctx.font = '11px ' + FONT; ctx.fillStyle = '#8994b8';
        ctx.fillText('외 ' + (Presence.players.length - 8) + '명', x + 16, py + 326);
      }
    }
    ctx.font = '11px ' + FONT; ctx.fillStyle = '#7883a7';
    ctx.fillText('약 20초 간격으로 갱신', x + 16, py + ph - 12);
  }
  ctx.restore();
}

function presenceHit(x, y) {
  const px = W - 306, py = 22;
  return x >= px && x <= px + 278 && y >= py && y <= py + (Presence.expanded ? 393 : 54);
}

function presenceClick(x, y) {
  if (!presenceHit(x, y)) {
    if (Presence.expanded) { Presence.expanded = false; return true; }
    return false;
  }
  const wasOpen = Presence.expanded;
  Presence.expanded = !wasOpen;
  if (!wasOpen) Presence.refresh(true);
  return true;
}

Presence.ping();
Presence.refresh(true);
setInterval(() => Presence.tick(), 5000);
window.addEventListener('pagehide', () => {
  try {
    fetch(API_URL + 'presence_leave', {
      method: 'POST', keepalive: true,
      headers: { apikey: API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_session: Presence.id })
    }).catch(() => {});
  } catch (e) {}
});
