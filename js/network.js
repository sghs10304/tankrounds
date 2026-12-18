'use strict';

/* ============================ 온라인 멀티플레이 매니저 ============================
 * 1) 보안 웹소켓 MQTT 중계로 학교/기관 방화벽 통과
 * 2) 턴마다 시드(seed) 공유 + 소수점 정밀 발사 좌표
 * 3) 턴 종료 시 Host 권위 상태 확정으로 체력·생사·카드창 100% 일치
 */
const BROKER_URLS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt'
];
const TOPIC_PREFIX = 'tankrounds/v18/room/';

const Net = {
  active: false,
  isHost: true,
  myId: 0, // Host = 0 (P1), 참가자 = 1~3 (P2~P4)
  mode: '1v1',
  profiles: {}, // 자리 번호별 닉네임·꾸미기
  peers: {}, // 호스트: clientId -> { id, seen } / 참가자: 미사용
  hostId: null,
  hostCards: null, // 참가자: 방장이 알려준 꺼진 카드 목록
  welcomed: false,
  helloTimer: null,
  client: null,
  brokerIdx: 0,
  clientId: 'tr_' + Math.random().toString(36).slice(2, 10),
  roomCode: '',
  topic: '',
  syncTimer: 0,
  lastAimSent: '',
  connectTimeout: null,
  joining: false,
  pingTimer: null,
  lastPong: 0,
  fireSeq: 0,
  lastHandledFireSeq: {}, // 플레이어별 발사 순번
  pendingFireAck: null,
  remoteTarget: null,

  playerCount() { return this.mode === '1v1' ? 2 : 4; },

  lobbyEpoch: 0,
  cleanup() {
    this.lobbyEpoch++;
    BattleSync.clearResults();
    // 로비·게임 중에 나가면 상대에게 알림
    if (this.welcomed || (this.isHost && Object.keys(this.peers).length)) this.send({ type: '_leave' }, 1);
    if (this.helloTimer) { clearInterval(this.helloTimer); this.helloTimer = null; }
    PublicRoom.close();
    this.hostCards = null;
    this.peers = {};
    this.profiles = {};
    this.hostId = null;
    this.welcomed = false;
    if (this.connectTimeout) { clearTimeout(this.connectTimeout); this.connectTimeout = null; }
    if (this.pingTimer) { clearInterval(this.pingTimer); this.pingTimer = null; }
    if (this.pendingFireAck) { clearInterval(this.pendingFireAck); this.pendingFireAck = null; }
    this.joining = false;
    this.active = false;
    this.lastAimSent = '';
    this.remoteTarget = null;
    this.fireSeq = 0;
    this.lastHandledFireSeq = {};
    const joinBtn = document.getElementById('btn-join-room');
    if (joinBtn) joinBtn.disabled = false;
    if (this.client) {
      try { this.client.end(false); } catch (e) {}
      this.client = null;
    }
  },

  ensureBroker(onReady) {
    const status = document.getElementById('p2p-status');
    if (typeof mqtt === 'undefined') {
      const createBtn = document.getElementById('btn-create-room');
      if (createBtn) createBtn.disabled = false;
      status.style.color = '#ff5252';
      status.textContent = 'MQTT 라이브러리 로드 실패. 인터넷 연결을 확인 후 새로고침하세요.';
      return;
    }
    if (this.client && this.client.connected) {
      onReady();
      return;
    }
    if (this.client) {
      try { this.client.end(true); } catch (e) {}
    }
    const url = BROKER_URLS[this.brokerIdx % BROKER_URLS.length];
    this.client = mqtt.connect(url, {
      clientId: this.clientId,
      clean: true,
      connectTimeout: 6000,
      reconnectPeriod: 0
    });
    const client = this.client;
    client.on('connect', () => {
      if (this.client !== client) return; // 연결 전에 창을 닫은 경우
      onReady();
    });
    this.client.on('message', (topic, payload) => {
      if (topic !== this.topic) return;
      try {
        const msg = JSON.parse(payload.toString());
        if (msg.sender === this.clientId) return;
        this.onData(msg);
      } catch (e) {}
    });
    this.client.on('error', () => {
      this.brokerIdx++;
      this.cleanup();
      const createBtn = document.getElementById('btn-create-room');
      if (createBtn) createBtn.disabled = false;
      status.style.color = '#ff5252';
      status.textContent = '중계 서버 연결 지연! 버튼을 다시 눌러 백업 서버로 접속하세요.';
    });
  },

  openModal() {
    document.getElementById('p2p-modal').style.display = 'flex';
    this.cleanup();
    this.roomCode = '';
    this.topic = '';
    this.mode = '1v1';
    this.isHost = true;
    this.myId = 0;
    document.getElementById('join-code-input').value = '';
    document.getElementById('host-section').hidden = true;
    document.getElementById('btn-create-room').disabled = false;
    document.getElementById('my-room-code').textContent = '생성 전';
    highlightModeButtons();
    PublicRoom.reset();
    const status = document.getElementById('p2p-status');
    status.style.color = '#b8bcd8';
    status.textContent = '방을 만들거나 오른쪽 공개 방 목록에서 입장하세요.';
  },

  async createRoom() {
    const epoch = this.lobbyEpoch;
    if (!await GameUpdate.allowOnline() || epoch !== this.lobbyEpoch) return;
    if (this.client || this.joining || this.welcomed || this.active) return;
    const status = document.getElementById('p2p-status');
    const codeBox = document.getElementById('my-room-code');
    const createBtn = document.getElementById('btn-create-room');
    document.getElementById('host-section').hidden = false;
    createBtn.disabled = true;
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 4; i++) code += chars[(Math.random() * chars.length) | 0];
    this.roomCode = code;
    this.topic = TOPIC_PREFIX + code;
    this.isHost = true;
    this.myId = 0;
    codeBox.textContent = '연결 중...';
    status.style.color = '#ffd54f';
    status.textContent = '보안 웹소켓 중계 서버에 방을 만드는 중...';
    this.ensureBroker(() => {
      if (this.joining || !this.client) return;
      this.client.subscribe(this.topic, { qos: 1 }, err => {
        if (err) {
          createBtn.disabled = false;
          status.style.color = '#ff5252';
          status.textContent = '방 구독 실패. 다시 시도해주세요.';
          return;
        }
        codeBox.textContent = code;
        this.startHeartbeat();
        this.updateLobby();
      });
    });
  },

  async joinRoom(rawCode) {
    const code = rawCode.trim().toUpperCase();
    const status = document.getElementById('p2p-status');
    const joinBtn = document.getElementById('btn-join-room');
    if (code.length !== 4) {
      status.style.color = '#ff5252';
      status.textContent = '4자리 방 코드를 정확히 입력해주세요.';
      return;
    }
    const epoch = this.lobbyEpoch;
    if (!await GameUpdate.allowOnline() || epoch !== this.lobbyEpoch || this.joining || this.active) return;
    PublicRoom.close(); // 남의 방에 들어가면 내 방은 목록에서 내림

    if (this.connectTimeout) clearTimeout(this.connectTimeout);
    this.joining = true;
    joinBtn.disabled = true;
    status.style.color = '#ffd54f';
    status.textContent = `[${code}] 방에 입장 신호 전송 중...`;

    this.ensureBroker(() => {
      if (this.isHost && Object.keys(this.peers).length) this.send({ type: '_leave' }, 1);
      this.peers = {};
      if (this.pingTimer) { clearInterval(this.pingTimer); this.pingTimer = null; }
      if (this.topic && this.topic !== TOPIC_PREFIX + code) {
        try { this.client.unsubscribe(this.topic); } catch (e) {}
      }
      this.roomCode = code;
      this.topic = TOPIC_PREFIX + code;
      this.isHost = false;
      this.myId = 1;

      this.client.subscribe(this.topic, { qos: 1 }, err => {
        if (err) {
          this.joining = false;
          joinBtn.disabled = false;
          status.style.color = '#ff5252';
          status.textContent = '방 입장 실패. 네트워크를 확인하세요.';
          return;
        }
        this.send({ type: '_hello', build: GameUpdate.build, version: APP_VERSION, profile: publicProfile() }, 1);
        if (this.helloTimer) clearInterval(this.helloTimer);
        this.helloTimer = setInterval(() => { if (!this.welcomed) this.send({ type: '_hello', build: GameUpdate.build, version: APP_VERSION, profile: publicProfile() }, 1); }, 1500);
      });

      this.connectTimeout = setTimeout(() => {
        if (!this.active && !this.welcomed) {
          if (this.helloTimer) { clearInterval(this.helloTimer); this.helloTimer = null; }
          this.joining = false;
          joinBtn.disabled = false;
          status.style.color = '#ff5252';
          status.textContent = `[${code}] 방 응답 없음. 방 코드를 다시 확인하세요.`;
        }
      }, 8000);
    });
  },

  closeModal() {
    document.getElementById('p2p-modal').style.display = 'none';
    if (!this.active) this.cleanup();
    canvas.focus();
  },

  setMode(mode) {
    if (!this.isHost || this.active || this.welcomed) return;
    this.mode = mode;
    // 줄어든 정원을 넘는 참가자는 내보냄
    for (const [cid, peer] of Object.entries(this.peers)) {
      if (peer.id >= this.playerCount()) {
        delete this.peers[cid];
        this.send({ type: '_full', to: cid }, 1);
      }
    }
    highlightModeButtons();
    if (this.client && this.client.connected && document.getElementById('my-room-code').textContent.length === 4) this.checkStart();
  },

  updateLobby() {
    const joined = Object.keys(this.peers).length + 1;
    const text = `대기실 ${joined} / ${this.playerCount()}명 (${MODE_LABELS[this.mode]})`;
    const status = document.getElementById('p2p-status');
    status.style.color = '#69f0ae';
    status.textContent = text + ' · 인원이 차면 자동 시작';
    this.send({ type: '_lobby', mode: this.mode, joined }, 1);
    PublicRoom.publish();
  },

  checkStart() {
    if (GameUpdate.blocked) return;
    this.updateLobby();
    if (Object.keys(this.peers).length + 1 < this.playerCount()) return;
    this.active = true;
    const now = performance.now();
    for (const peer of Object.values(this.peers)) peer.seen = now;
    this.profiles = { 0: publicProfile() };
    for (const peer of Object.values(this.peers)) this.profiles[peer.id] = peer.profile;
    PublicRoom.close();
    syncCards();
    BattleSync.reset(crypto.randomUUID());
    this.send({ type: '_start', build: GameUpdate.build, version: APP_VERSION, session: BattleSync.session, mode: this.mode, profiles: this.profiles, cards: disabledCards }, 1);
    document.getElementById('p2p-modal').style.display = 'none';
    canvas.focus();
    startMatch(this.mode);
  },

  abort(reason) {
    this.cleanup();
    document.getElementById('p2p-modal').style.display = 'none';
    showBanner('연결 끊김', reason, '#ff5252', 3.0);
    setState('title');
    canvas.focus();
  },

  // 로비 또는 게임 중 한 명이 나갔을 때
  dropPeer(cid) {
    const peer = this.peers[cid];
    if (!peer) return;
    delete this.peers[cid];
    if (this.active) {
      this.send({ type: '_abort', reason: `P${peer.id + 1} 연결이 종료되었습니다` }, 1);
      this.abort(`P${peer.id + 1} 연결이 종료되었습니다`);
    } else {
      this.updateLobby();
    }
  },

  hostLost() {
    if (this.active) { this.abort('방장과의 연결이 종료되었습니다'); return; }
    this.cleanup();
    const status = document.getElementById('p2p-status');
    status.style.color = '#ff5252';
    status.textContent = '방장이 나갔습니다. 창을 닫고 다시 시도하세요.';
  },

  startHeartbeat() {
    this.lastPong = performance.now();
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      this.send({ type: '_ping' }, 0);
      const now = performance.now();
      if (this.isHost) {
        for (const [cid, peer] of Object.entries(this.peers)) {
          if (now - peer.seen > 18000) this.dropPeer(cid);
        }
      } else if (this.welcomed && now - this.lastPong > 18000) {
        this.hostLost();
      }
    }, 4000);
  },

  send(msg, qos = 0) {
    if (this.client && this.client.connected && this.topic) {
      try {
        this.client.publish(this.topic, JSON.stringify({ ...msg, sender: this.clientId }), { qos });
      } catch (e) {}
    }
  },

  sendFireReliable(firePayload) {
    if (this.pendingFireAck) { clearInterval(this.pendingFireAck); this.pendingFireAck = null; }
    Object.assign(firePayload, BattleSync.tag());
    if (this.isHost) {
      this.send({ ...firePayload, type: 'shotStart' }, 1);
      return;
    }
    // 이미 로컬에서 쏜 탄을 다시 발사하지 않고 같은 요청만 재시도한다.
    this.send(firePayload, 1);
    this.pendingFireAck = setInterval(() => {
      if (!this.active || !BattleSync.current(firePayload)) {
        clearInterval(this.pendingFireAck);
        this.pendingFireAck = null;
        return;
      }
      this.send(firePayload, 1);
    }, 600);
  },

  onData(msg) {
    if (!msg || !msg.type) return;

    if (this.isHost) {
      const peer = this.peers[msg.sender];
      if (msg.type === '_hello') {
        if (GameUpdate.blocked || msg.build !== GameUpdate.build || msg.version !== APP_VERSION) {
          this.send({ type: '_versionMismatch', to: msg.sender }, 1);
          if (!this.active) GameUpdate.check();
          return;
        }
        if (peer) { // 환영 메시지 유실 시 재전송
          this.send({ type: '_welcome', build: GameUpdate.build, version: APP_VERSION, to: msg.sender, id: peer.id, mode: this.mode }, 1);
          return;
        }
        const used = new Set(Object.values(this.peers).map(p => p.id));
        let id = 1;
        while (used.has(id)) id++;
        if (this.active || id >= this.playerCount()) {
          this.send({ type: '_full', to: msg.sender }, 1);
          return;
        }
        this.peers[msg.sender] = { id, seen: performance.now(), profile: cleanPublic(msg.profile) };
        this.send({ type: '_welcome', build: GameUpdate.build, version: APP_VERSION, to: msg.sender, id, mode: this.mode }, 1);
        this.checkStart();
        return;
      }
      if (!peer) return; // 방에 없는 클라이언트의 메시지는 무시
      peer.seen = performance.now();
      if (msg.type === '_leave') { this.dropPeer(msg.sender); return; }
    } else {
      const mismatch = msg.build !== GameUpdate.build || msg.version !== APP_VERSION;
      if (!this.active && (
        (this.joining && msg.to === this.clientId && (msg.type === '_versionMismatch' || (msg.type === '_welcome' && mismatch))) ||
        (this.welcomed && msg.sender === this.hostId && msg.type === '_start' && (mismatch || GameUpdate.blocked))
      )) {
        this.cleanup();
        document.getElementById('p2p-status').textContent = '버전이 달라요. 모두 최신 버전으로 업데이트한 뒤 다시 입장해 주세요.';
        GameUpdate.check();
        return;
      }
      if (msg.type === '_welcome') {
        if (msg.to !== this.clientId || !this.joining) return;
        if (this.connectTimeout) { clearTimeout(this.connectTimeout); this.connectTimeout = null; }
        if (this.helloTimer) { clearInterval(this.helloTimer); this.helloTimer = null; }
        this.joining = false;
        this.welcomed = true;
        this.hostId = msg.sender;
        this.myId = msg.id;
        this.mode = msg.mode;
        highlightModeButtons();
        const status = document.getElementById('p2p-status');
        status.style.color = '#69f0ae';
        status.textContent = `입장 완료! 당신은 P${msg.id + 1} · 시작을 기다리는 중...`;
        this.startHeartbeat();
        return;
      }
      if (msg.type === '_full') {
        if (msg.to !== this.clientId) return;
        this.welcomed = false;
        this.cleanup();
        const status = document.getElementById('p2p-status');
        status.style.color = '#ff5252';
        status.textContent = '방이 가득 찼거나 이미 시작했습니다.';
        return;
      }
      if (!this.welcomed) return;
      if (msg.sender === this.hostId) {
        this.lastPong = performance.now();
        if (msg.type === '_leave') { this.hostLost(); return; }
        if (msg.type === '_abort') { this.abort(msg.reason); return; }
        if (msg.type === '_lobby' && !this.active) {
          this.mode = msg.mode;
          highlightModeButtons();
          document.getElementById('p2p-status').textContent =
            `당신은 P${this.myId + 1} · 대기실 ${msg.joined} / ${this.playerCount()}명 (${MODE_LABELS[this.mode]})`;
          return;
        }
        if (msg.type === '_start' && !this.active) {
          this.active = true;
          BattleSync.reset(msg.session);
          this.mode = msg.mode;
          this.hostCards = Array.isArray(msg.cards) ? msg.cards : null;
          this.profiles = {};
          for (let i = 0; i < 4; i++) if (msg.profiles && msg.profiles[i]) this.profiles[i] = cleanPublic(msg.profiles[i]);
          document.getElementById('p2p-modal').style.display = 'none';
          canvas.focus();
          startMatch(this.mode);
          return;
        }
      }
    }

    if (msg.type.startsWith('_')) return;
    if (!this.active) return;

    switch (msg.type) {
      case 'resultAck':
        if (this.isHost && msg.session === BattleSync.session) BattleSync.ack(msg.step, msg.sender);
        break;
      case 'roundSetup': {
        if (this.isHost || msg.sender !== this.hostId || msg.session !== BattleSync.session || msg.step <= BattleSync.step) break;
        BattleSync.next(msg.step);
        this.remoteTarget = null;
        this.lastHandledFireSeq = {};
        RNG.setSeed(msg.seed);
        G.mode = msg.mode;
        G.round = msg.round;
        G.turnCount = 0;
        G.nextFirst = msg.nextFirst;
        if (typeof msg.coresOn === 'boolean') G.coresOn = msg.coresOn;
        G.classic = !!msg.classic;
        for (const p of players) p.rerolls = startRerolls(p);
        applyRule(msg.rule);
        setWorld(worldWidthFor(G.mode, G.round));
        if (msg.biome) setBiome(msg.biome);
        Terrain.steel = msg.steel || [];
        Terrain.top.set(msg.terrainTop);
        BattleSync.round();
        Terrain.rebuild();
        if (msg.px) msg.px.forEach((x, idx) => { if (players[idx]) players[idx].x = x; });
        resetPlayersForRound();
        G.crates = msg.crates;
        G.portals = msg.portals;
        Sfx.roundStart();
        beginTurn(msg.turn, msg.wind, msg.seed);
        updateCamera(0, true);
        showBattleIntro();
        break;
      }
      case 'turnStart': {
        if (!BattleSync.finish(msg)) break;
        this.remoteTarget = null;
        if (G.state === 'resolving') {
          G.pending.length = 0;
          G.shells.length = 0;
          G.fields.length = 0;
        }
        G.barrels = (msg.barrels || []).map(b => ({ ...b }));
        G.turnCount = msg.turnCount - (players[msg.turn].alive ? 1 : 0);
        beginTurn(msg.turn, msg.wind, msg.seed);
        break;
      }
      case 'roundEndSync': {
        if (!BattleSync.finish(msg)) break;
        this.remoteTarget = null;
        if (G.state !== 'roundEnd' && G.state !== 'cards' && G.state !== 'matchOver') {
          endRound();
        }
        break;
      }
      case 'aimSync': {
        if (!BattleSync.current(msg) || G.state !== 'aiming' || G.turn !== msg.id) break;
        if (this.isHost && this.peers[msg.sender]?.id !== msg.id) break;
        const p = players[msg.id];
        if (p) {
          this.remoteTarget = {
            id: msg.id,
            x: msg.x,
            y: msg.y,
            angle: msg.angle,
            fuel: msg.fuel,
            charging: msg.charging,
            charge: msg.charge
          };
        }
        break;
      }
      case 'shotStart':
      case 'fire': {
        if (!BattleSync.current(msg) || G.turn !== msg.id) break;
        if (this.isHost) {
          if (msg.type !== 'fire' || this.peers[msg.sender]?.id !== msg.id) break;
          if (msg.seq === this.lastHandledFireSeq[msg.id]) {
            this.send({ type: 'shotStart', ...BattleSync.tag(), id: msg.id, seq: msg.seq, ackOnly: true }, 1);
            break;
          }
          if (G.state !== 'aiming' || !!msg.ghost !== G.ghost || msg.seq <= (this.lastHandledFireSeq[msg.id] ?? -1)) break;
          this.lastHandledFireSeq[msg.id] = msg.seq;
          // 방장이 확인한 발사만 다른 참가자에게 전달한다.
          const { id, seq, fireSeed, x, y, angle, power, satT, ghost } = msg;
          this.send({ type: 'shotStart', ...BattleSync.tag(), id, seq, fireSeed, x, y, angle, power, satT, ghost }, 1);
        } else {
          if (msg.type !== 'shotStart' || msg.sender !== this.hostId) break;
          if (msg.id === this.myId) {
            if (msg.seq === this.fireSeq) {
              clearInterval(this.pendingFireAck);
              this.pendingFireAck = null;
            }
            break;
          }
          if (msg.ackOnly || G.state !== 'aiming' || !!msg.ghost !== G.ghost) break;
        }
        this.remoteTarget = null;

        const p = players[msg.id];
        if (p && msg.ghost) {
          G.pending.length = 0;
          G.shells.length = 0;
          G.turn = msg.id;
          RNG.setSeed(msg.fireSeed);
          ghostFire(p, msg.ghost.x, msg.ghost.kind, true);
          break;
        }
        if (p && p.alive) {
          RNG.setSeed(msg.fireSeed);
          if (typeof msg.satT === 'number') G.satT = msg.satT;
          p.x = msg.x;
          p.y = p.air ? msg.y : Terrain.sampleTank(p.x, p.stats.tankScale).y;
          p.angle = msg.angle;
          p.charge = msg.power;
          fire(p, true);
        }
        break;
      }
      case 'loadout': {
        receiveLoadout(msg);
        break;
      }
      case 'coreOpt': {
        if (!this.isHost && msg.sender === this.hostId) {
          G.coresOn = !!msg.on; G.classic = !!msg.classic;
          if (Array.isArray(msg.cards)) { this.hostCards = msg.cards; syncCards(); }
        }
        break;
      }
      case 'vote': {
        receiveVote(msg.id, msg.v);
        break;
      }
      case 'voteResult': {
        applyVoteResult(msg.pick, msg.tied);
        break;
      }
      case 'cardChoices': {
        if (G.vote && G.vote.pick !== null) WINS_TO_MATCH = G.vote.pick;
        G.choices = msg.choices;
        G.deal = msg.deal || null;
        G.comeback = !!msg.comeback;
        G.pity = !!msg.pity;
        G.rerollFx = null;
        G.touchArmed = -1;
        G.cardQueue = msg.queue || [msg.loser];
        G.cardLoser = G.cardQueue[0];
        // 참가자는 첫 드래프트와 다음 라운드에서 방장이 보낸 잔여 횟수를 사용한다.
        if (Number.isInteger(msg.rerolls)) players[G.cardLoser].rerolls = msg.rerolls;
        G.sel = 1;
        G.picked = -1;
        setState('cards');
        break;
      }
      case 'cardSelect': {
        if (G.state === 'cards') {
          G.sel = msg.sel;
          Sfx.cardMove();
        }
        break;
      }
      case 'cardReroll': {
        rerollCard(msg.index, msg.id);
        break;
      }
      case 'chat': {
        showEmote(msg.id, msg.e);
        break;
      }
      case 'cardPick': {
        if (G.state === 'cards') {
          pickCard(msg.index, true);
        }
        break;
      }
      case 'rematch': {
        if (this.isHost || msg.sender !== this.hostId || GameUpdate.blocked) break;
        startMatch(this.mode);
        break;
      }
    }
  }
};

const MODE_LABELS = { '1v1': '1:1', '2v2': '2:2 팀전', ffa4: '4인 난투' };
function highlightModeButtons() {
  document.querySelectorAll('.mode-btn').forEach(el => {
    el.classList.toggle('on', el.dataset.mode === Net.mode);
    el.disabled = !Net.isHost;
  });
}
document.querySelectorAll('.mode-btn').forEach(el => {
  el.addEventListener('click', () => Net.setMode(el.dataset.mode));
});

window.addEventListener('beforeunload', () => {
  if (Net.active || Net.welcomed || Object.keys(Net.peers).length) Net.send({ type: '_leave' }, 0);
});

document.getElementById('btn-create-room').addEventListener('click', () => Net.createRoom());
document.getElementById('btn-join-room').addEventListener('click', () => {
  Net.joinRoom(document.getElementById('join-code-input').value);
});
document.getElementById('join-code-input').addEventListener('keydown', e => {
  if (e.key === 'Enter') Net.joinRoom(e.target.value);
});
document.getElementById('btn-close-p2p').addEventListener('click', () => Net.closeModal());
document.getElementById('my-room-code').addEventListener('click', e => {
  const txt = e.target.textContent;
  if (txt.length === 4) {
    const tmp = document.createElement('textarea');
    tmp.value = txt; document.body.appendChild(tmp); tmp.select();
    document.execCommand('copy'); document.body.removeChild(tmp);
    document.getElementById('p2p-status').textContent = `방 코드 [${txt}] 복사 완료! 친구에게 보내세요.`;
  }
});

// 발사와 비행은 각 기기에서 계산하고 턴 끝에 방장 결과로 맞춘다.
const BattleSync = {
  // 중간 화면은 건너뛸 수 있지만 턴 결과는 모든 참가자가 적용해야 한다.
  results: new Map(),
  clearResults() {
    for (const item of this.results.values()) clearInterval(item.timer);
    this.results.clear();
  },
  sendResult(msg) {
    // 다음 턴에 바뀌는 탱크·필드 참조를 분리한다.
    const packet = JSON.parse(JSON.stringify(msg));
    const waiting = new Set(Object.keys(Net.peers));
    if (waiting.size) {
      let tries = 0;
      const timer = setInterval(() => {
        if (!Net.active || ++tries > 22) {
          clearInterval(timer);
          this.results.delete(msg.step);
          return;
        }
        Net.send(packet, 1);
      }, 800);
      this.results.set(msg.step, { waiting, timer });
    }
    Net.send(packet, 1);
  },
  ack(step, sender) {
    const item = this.results.get(step);
    if (item && item.waiting.delete(sender) && !item.waiting.size) {
      clearInterval(item.timer);
      this.results.delete(step);
    }
  },
  reset(session) {
    this.clearResults();
    this.session = session;
    this.next(0);
  },
  round() {
    this.base = Terrain.top.slice();
    this.history = [];
  },
  next(step = this.step + 1) {
    this.step = step;
    this.edits = [];
    this.scores = players.map(() => newMatchStats());
    Net.remoteTarget = null;
    clearInterval(Net.pendingFireAck);
    Net.pendingFireAck = null;
  },
  tag() { return { session: this.session, step: this.step }; },
  current(msg) { return msg.session === this.session && msg.step === this.step; },
  terrainHash() {
    let h = 2166136261;
    for (const word of new Uint32Array(Terrain.mask.buffer)) h = Math.imul(h ^ word, 16777619);
    return h >>> 0;
  },
  snapshot() {
    const scene = JSON.stringify({ clocks: G.clocks, smokes: G.smokes }, (k, v) =>
      v && typeof v === 'object' && players[v.id] === v ? { playerRef: v.id } : v);
    return {
      states: packAuthoritativeState(), scene, poisons: G.poisons, crates: G.crates,
      satT: G.satT, satDown: G.satDown, edits: this.edits, hash: this.terrainHash(), scores: this.scores
    };
  },
  applyEdits(edits) {
    for (const [raise, x, y, r] of edits) {
      if (raise) Terrain.raise(x, y, r);
      else Terrain.carve(x, y, r);
    }
  },
  receive(msg) {
    Sfx.chargeStop();
    players[G.turn].charging = false;
    G.orbital = null;
    G.pending.length = G.shells.length = G.fields.length = 0;
    const alive = players.map(p => p.alive);
    syncAuthoritativeState(msg.states);
    players.forEach((p, i) => { if (alive[i] && !p.alive) killTank(p); });
    // 로컬에 이미 적용된 크레이터를 중복 적용하지 않는다.
    this.history.push(msg.edits);
    if (this.terrainHash() !== msg.hash) {
      Terrain.top.set(this.base);
      Terrain.rebuild();
      for (const edits of this.history) this.applyEdits(edits);
    }
    const earned = msg.scores[Net.myId];
    for (const k of ['damage','kills','comboXp','combos','longshots','perfects','barrels','sats']) MStat[k] += earned[k];
    for (const k of ['longest','bestCombo']) MStat[k] = Math.max(MStat[k], earned[k]);
    if (earned.sats) addStat('sats');
    const visual = JSON.parse(msg.scene, (key, v) => Number.isInteger(v?.playerRef) ? players[v.playerRef] : v);
    G.clocks = visual.clocks;
    G.smokes = visual.smokes;
    for (const key of ['poisons','crates','satT','satDown']) G[key] = msg[key];
  },
  finish(msg) {
    if (Net.isHost || msg.sender !== Net.hostId || msg.session !== this.session || !msg.finalFrame) return false;
    const current = this.current(msg);
    if (current) {
      if (!['aiming','resolving'].includes(G.state)) return false;
      this.receive(msg.finalFrame);
      this.next();
    }
    // 확인 응답만 유실된 경우에도 다시 응답하고 점수와 턴은 중복 적용하지 않는다.
    if (msg.step < this.step) Net.send({ type: 'resultAck', session: this.session, step: msg.step }, 1);
    return current;
  }
};
