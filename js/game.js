'use strict';

/* ============================ 플레이어 / 게임 상태 ============================ */
const PLAYER_DEFS = [
  { name: 'P1', color: '#4fc3f7', startAngle: 45, aimDir: 1, keys: { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', fire: 'Space' } },
  { name: 'P2', color: '#ff8a65', startAngle: 135, aimDir: -1, keys: { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', fire: 'Enter' } },
  { name: 'P3', color: '#69f0ae', startAngle: 55, aimDir: 1, keys: { left: 'KeyJ', right: 'KeyL', up: 'KeyI', down: 'KeyK', fire: 'KeyU' } },
  { name: 'P4', color: '#ffd54f', startAngle: 125, aimDir: -1, keys: { left: 'Numpad4', right: 'Numpad6', up: 'Numpad8', down: 'Numpad5', fire: 'Numpad0' } },
];

function makePlayer(i) {
  const d = PLAYER_DEFS[i];
  return {
    id: i, name: d.name, color: d.color, keys: d.keys, aimDir: d.aimDir, startAngle: d.startAngle,
    team: i % 2, // 2v2: 0번팀(P1, P3) vs 1번팀(P2, P4)
    score: 0, cards: [], stats: computeStats([]),
    x: 0, y: 0, vx: 0, vy: 0, air: false, tilt: 0, hp: 150, roundMaxHp: 150, alive: true,
    angle: d.startAngle, side: d.startAngle < 90 ? 1 : -1,
    lastShotAngle: null, lastShotPower: null,
    dmgBoost: 1, radiusBoost: 1, bonusShots: 0, turnDmgTaken: 0, lossStreak: 0, stickers: 0,
    phoenixCharges: 0, empDebuff: 0, deals: [], hpLag: 0, rerolls: 1, laser: 0, chat: null, legendDry: 0,
    power: 55, charging: false, chargeT: 0, charge: 0, fuel: 0,
    recoil: 0, hitFlash: 0, wheel: 0, tread: 0, lastX: 0
  };
}
let players = [makePlayer(0), makePlayer(1)];

const G = {
  coresOn: true, classic: false,
  mode: '1v1', // '1v1', '2v2', 'ffa4'
  state: 'title', stateT: 0, time: 0, timeScale: 1,
  round: 0, turn: 0, turnCount: 0, nextFirst: 0, wind: 0,
  biome: 'grass', disaster: null, localHintShown: false,
  teamScores: [0, 0],
  rule: null, gravity: GRAVITY, windAccel: WIND_ACCEL,
  ghost: false, ghostX: 0, ghostKind: 'bomb', deal: null,
  slowmo: 0, focus: null, nukeFx: null, resultT: 0,
  barrels: [], satT: 0, satDown: -1, orbital: null,
  comeback: false, comebackIds: [], rerollFx: null,
  menuSel: 0, menuPage: null, codexPage: 0, aiSel: 1,
  camClose: false, cutin: null, pity: false,
  ai: null, bot: null, touchArmed: -1,
  shells: [], pending: [], particles: [], rings: [], floaters: [], flashes: [], fields: [], streaks: [],
  poisons: [], crates: [], portals: [], mines: [], lightnings: [], smokes: [], clocks: [], chipRects: [],
  events: [],
  shake: 0, screenFlash: 0, banner: null, settleT: 0, resolveT: 0,
  choices: [], sel: 1, picked: -1, cardLoser: 0, cardQueue: [], winner: -1,
  procScale: 1, vote: null,
};

function setState(s) {
  const changed = G.state !== s;
  G.state = s; G.stateT = 0;
  if (changed) trackState(s);
  if (changed && typeof GameUpdate !== 'undefined') GameUpdate.onState(s);
  if (changed && typeof RushPromo !== 'undefined') RushPromo.onState(s);
  if (changed) document.getElementById("urgent-notice")?.classList.toggle("in-battle", s === "aiming" || s === "resolving");
  if (changed && (s === 'roundEnd' || s === 'matchOver' || s === 'title')) for (const p of players) returnLoans(p);
  if (changed && s === 'title') { syncCards(); G.exp = null; closeExp(); }
}

function setBiome(key) {
  G.biome = BIOME_DEFS[key] ? key : 'grass';
  Terrain.setBiome(G.biome);
  BG = makeBackground(G.biome);
  if (G.biome === 'moon') paintMoonSky(BG.getContext('2d'));
  updateGravity();
}

// 달 하늘: 별과 지구를 배경에 한 번만 그림
function paintMoonSky(x) {
  x.save();
  x.fillStyle = '#fff';
  for (let i = 0; i < 170; i++) {
    x.globalAlpha = 0.25 + (i % 7) * 0.1;
    x.fillRect((i * 317) % W, 120 + (i * 149) % 330, 1 + (i % 3 === 0 ? 1 : 0), 1 + (i % 3 === 0 ? 1 : 0));
  }
  x.globalAlpha = 1;
  const g = x.createRadialGradient(1215, 235, 8, 1240, 255, 82);
  g.addColorStop(0, '#b3e5fc'); g.addColorStop(0.55, '#1e88e5'); g.addColorStop(1, '#0d2a6b');
  x.fillStyle = g; x.beginPath(); x.arc(1240, 255, 70, 0, TAU); x.fill();
  x.fillStyle = 'rgba(102,187,106,0.85)';
  for (const [dx, dy, r] of [[-22, -14, 19], [12, 8, 24], [-8, 34, 12], [34, -30, 10]]) { x.beginPath(); x.ellipse(1240 + dx, 255 + dy, r, r * 0.65, 0.5, 0, TAU); x.fill(); }
  x.restore();
}

function packAuthoritativeState() {
  return players.map(p => ({
    hp: p.hp, alive: p.alive, ph: p.phoenixCharges, x: p.x, y: p.y, vx: p.vx, vy: p.vy, air: p.air, tilt: p.tilt,
    angle: p.angle, power: p.power, lastShotPower: p.lastShotPower, lastShotAngle: p.lastShotAngle,
    hitFlash: p.hitFlash, recoil: p.recoil, lineHide: p.lineHide, bonusShots: p.bonusShots, dmgBoost: p.dmgBoost, radiusBoost: p.radiusBoost, emp: p.empDebuff, laser: p.laser, st: p.stickers
  }));
}

function syncAuthoritativeState(states) {
  if (!Array.isArray(states)) return;
  states.forEach((st, i) => {
    if (!players[i]) return;
    players[i].hp = st.hp;
    players[i].alive = st.alive;
    players[i].phoenixCharges = st.ph;
    for (const key of ['x','y','vx','vy','air','tilt','angle','power','lastShotPower','lastShotAngle',
                       'hitFlash','recoil','lineHide','bonusShots','dmgBoost','radiusBoost']) players[i][key] = st[key];
    players[i].empDebuff = st.emp;
    players[i].laser = st.laser || 0;
    players[i].stickers = st.st || 0;
  });
}

function generateSkyGimmicksData() {
  const crates = [];
  const types = ['power', 'mega', 'multi'];
  const cnt = Math.round((players.length > 2 ? 3 : 2) * mapScale());
  for (let i = 0; i < cnt; i++) {
    crates.push({
      x: Math.round(rand(320, WW - 320)), y: Math.round(rand(180, 400)), r: 22,
      type: types[(RNG.next() * types.length) | 0], bob: rand(0, TAU)
    });
  }
  const portals = RNG.next() < 0.7 ? [
    { x: Math.round(rand(420, 710) * mapScale()), y: Math.round(rand(220, 440)), r: 30, color: '#00e5ff' },
    { x: Math.round(rand(890, 1180) * mapScale()), y: Math.round(rand(220, 440)), r: 30, color: '#ff4081' }
  ] : [];
  return { crates, portals };
}

function getRoundMaxHp(p) {
  // 강한 카드가 터져도 몇 턴은 주고받도록 체력을 넉넉하게 (체력 카드는 1라운드부터 반영)
  const early = [80, 115, 150][G.round - 1];
  const base = early ? early * p.stats.maxHp / 150 : p.stats.maxHp * Math.min(2.4, 1.4 + 0.25 * (G.round - 4));
  return Math.max(20, Math.round(base * 0.75 ** p.deals.filter(d => d === 'hp').length * devHpMul(p) * (p.expHpMul || 1)));
}

function resetPlayersForRound() {
  for (const p of players) {
    returnLoans(p);
    const g = Terrain.sampleTank(p.x, p.stats.tankScale);
    p.y = g.y; p.tilt = g.tilt; p.vx = 0; p.vy = 0; p.air = false; p.lastX = p.x;
    p.roundMaxHp = getRoundMaxHp(p);
    p.hp = p.roundMaxHp; p.hpLag = p.hp;
    if (G.exp && p.id === 0) { p.hp = Math.max(1, Math.round(p.roundMaxHp * G.exp.hp)); p.hpLag = p.hp; } // 원정: 체력 이어가기
    p.alive = true; p.lineHide = false; p.ownTurns = 0; p.charging = false; p.charge = 0; p.chargeT = 0;
    p.hitFlash = 0; p.recoil = 0; p.angle = p.startAngle; p.side = p.startAngle < 90 ? 1 : -1;
    p.lastShotAngle = null; p.lastShotPower = null; p.dmgBoost = 1; p.radiusBoost = 1; p.bonusShots = 0;
    p.turnDmgTaken = 0;
    p.phoenixCharges = p.stats.phoenix;
    p.empDebuff = 0;
    p.laser = 0; p.chat = null; p.stickers = 0;
  }
  G.badge = null; G.combo = null; G.fx = [];
  G.barrels = []; G.satDown = -1; G.satT = 0; G.orbital = null;
  G.shells.length = G.pending.length = G.particles.length = G.rings.length = G.floaters.length = G.flashes.length = G.fields.length = G.smokes.length = G.clocks.length = G.poisons.length  = G.lightnings.length = G.events.length = 0;
  G.screenFlash = 0; G.shake = 0;
  G.cutin = null; cam.follow = null;
  G.slowmo = 0; G.nukeFx = null; G.ghost = false; G.kc = null;
}

function setupField() {
  setWorld(worldWidthFor(G.mode, Math.max(1, G.round)));
  const biomeKeys = Object.keys(BIOME_DEFS).filter(k => k !== G.biome && !BIOME_DEFS[k].themed);
  const pickedBiome = expThemeBiome() || biomeKeys[(RNG.next() * biomeKeys.length) | 0]; // 원정 테마 전투는 테마 배경
  setBiome(pickedBiome);

  let spawnXs = [];
  if (players.length === 2) {
    spawnXs = [Math.round(rand(150, 300)), Math.round(WW - rand(150, 300))];
  } else {
    // 4인전(2v2 / 4인 난투): 4구간 배치
    if (G.mode === '2v2') {
      // 블루팀(P1, P3) 좌측 진영 vs 레드팀(P2, P4) 우측 진영
      const xP1 = Math.round(rand(0.07, 0.12) * WW);
      const xP3 = Math.round(rand(0.23, 0.31) * WW);
      const xP4 = Math.round(rand(0.69, 0.77) * WW);
      const xP2 = Math.round(rand(0.88, 0.93) * WW);
      spawnXs = [xP1, xP2, xP3, xP4];
    } else {
      // 4인 개인전: 균등 4분할 랜덤 배치
      const zones = [[110, 280], [450, 640], [960, 1150], [1320, 1490]];
      const shuffled = shuffle(zones);
      spawnXs = shuffled.map(z => Math.round(rand(z[0], z[1]) * mapScale()));
    }
  }

  Terrain.steel = [];
  Terrain.generateHeights(spawnXs);
  Terrain.steel = placeSteel(spawnXs);
  if (Net.active && Net.isHost) BattleSync.round();
  Terrain.rebuild();
  players.forEach((p, idx) => { p.x = spawnXs[idx]; });
  resetPlayersForRound();
  const gimmicks = generateSkyGimmicksData();
  G.crates = G.classic ? [] : gimmicks.crates; G.portals = G.classic ? [] : gimmicks.portals;
  updateCamera(0, true);
}

function startMatch(mode = '1v1') {
  G.exp = null; // 원정 모드는 expStart 가 다시 켬
  G.classic = false; // 클래식 모드는 투표 화면에서 켠다
  syncCards();
  G.challenge = takeChallenge();
  G.mode = mode;
  const count = mode === '1v1' ? 2 : 4;
  players = Array.from({ length: count }, (_, i) => {
    const p = makePlayer(i);
    if (mode === '2v2') {
      p.team = i % 2; // 0: 블루팀(P1, P3), 1: 레드팀(P2, P4)
      p.color = p.team === 0 ? (i === 0 ? '#4fc3f7' : '#00e5ff') : (i === 1 ? '#ff8a65' : '#ff5252');
      p.startAngle = p.team === 0 ? 45 : 135;
      p.aimDir = p.team === 0 ? 1 : -1;
      p.keys = PLAYER_DEFS[p.team].keys; // 같은 팀은 같은 키 (블루: P1 키, 레드: P2 키)
    }
    return p;
  });
  applyProfiles(players, mode);
  if (aiOn() && mode === '1v1') players[AI_ID].name = `AI (${AI_LEVELS[G.ai].name})`;
  setupLoadouts();
  applyDevStart();
  G.bot = null; G.camClose = false; G.badge = null;
  G.teamScores = [0, 0];
  G.round = 0; G.nextFirst = 0; G.winner = -1; G.localHintShown = false;
  G.banner = null; G.cardQueue = []; G.comebackIds = [];
  startVote();
}

function startRound() {
  G.koWait = 0;
  G.round++; G.turnCount = 0; G.wind = 0; G.disaster = null;
  for (const p of players) p.rerolls = startRerolls(p); // 다시 뽑기는 매 라운드 초기화
  if (Net.active && !Net.isHost) return;
  const seed = (Date.now() ^ ((Math.random() * 0xFFFFFFFF) >>> 0)) >>> 0;
  RNG.setSeed(seed);
  applyRule(pickRule(G.round));
  setupField();
  Sfx.roundStart();
  const wind = Math.round(rand(-MAX_WIND, MAX_WIND) * 10) / 10;
  if (Net.active && Net.isHost) {
    BattleSync.next();
    Net.send({
      type: 'roundSetup', ...BattleSync.tag(), coresOn: G.coresOn, classic: !!G.classic, mode: G.mode, rule: G.rule, seed, biome: G.biome, round: G.round, nextFirst: G.nextFirst, turn: G.nextFirst, wind,
      steel: Terrain.steel, terrainTop: Array.from(BattleSync.base), px: players.map(p => p.x), crates: G.crates, portals: G.portals
    }, 1);
  }
  beginTurn(G.nextFirst, wind, seed);
  showBattleIntro();
}

function showBattleIntro() {
  const b = BIOME_DEFS[G.biome];
  const modeLabel = G.mode === '2v2' ? ' [2:2 팀전]' : (G.mode === 'ffa4' ? ' [4인 난투]' : '');
  const sub = G.round === 1 ? `⚡ 초고속 1R (기본 체력 80) · ${b.icon} ${b.name}${modeLabel}` : G.round === 2 ? `⚡ 스피드 2R (기본 체력 115) · ${b.icon} ${b.name}${modeLabel}` : G.round === 3 ? `⚡ 3R (기본 체력 150) · ${b.icon} ${b.name}${modeLabel}` : `${b.icon} ${b.name}${modeLabel} · ${players[G.nextFirst].name} 선공`;
  showRoundBanner(sub);
}

function showRoundBanner(sub) {
  const r = RULE_DEFS[G.rule];
  if (r) showBanner(`${r.icon} ${r.name}`, `ROUND ${G.round} 돌발 규칙: ${r.desc}`, r.color, 3.4);
  else showBanner(`ROUND ${G.round}`, sub, '#ffffff', 2.2);
}

function applySuddenDeath() {
  if (G.turnCount <= sdStart()) return;
  const sdLevel = G.turnCount - sdStart();
  const sdDmg = 12 + sdLevel * 8;
  for (const pl of players) {
    if (pl.alive) {
      damageTank(pl, sdDmg, '#ff1744', null);
    }
  }
  const dropCount = Math.min(6, 1 + Math.floor(sdLevel / 2));
  Sfx.airstrike();
  const aliveList = players.filter(p => p.alive);
  for (let k = 0; k < dropCount; k++) {
    const target = aliveList.length ? aliveList[k % aliveList.length] : null;
    const mx = target ? clamp(target.x + rand(-180, 180), 40, WW - 40) : rand(80, WW - 80);
    G.pending.push({
      t: 0.25 + k * 0.14, owner: players[G.turn],
      custom: { x: mx, y: -40, vx: rand(-60, 60), vy: 720, damage: 14 + sdLevel * 3, radius: 52 }
    });
  }
  G.shake = Math.max(G.shake, 16);
  G.floaters.push({ x: camCenterX(), y: 185, text: `🔥 서든데스 (${G.turnCount}턴)! 전원 -${sdDmg} & 하늘 유성 낙하!`, color: '#ff5252', t: 0, life: 2.2 });
}

function getNextAliveTurn(cur) {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (cur + step) % n;
    if (players[idx] && players[idx].alive) return idx;
  }
  return cur;
}

function beginTurn(i, forcedWind = null, forcedSeed = null) {
  if (forcedSeed !== null) RNG.setSeed(forcedSeed);
  rollPerfect();
  G.turn = i;
  const p = players[i];
  G.ghost = !p.alive;
  G.orbital = null;
  if (!G.ghost) { G.turnCount++; p.ownTurns = (p.ownTurns || 0) + 1; tickClocks(); } // ownTurns: 이 라운드에서 내가 맞은 내 턴 수
  G.wind = forcedWind !== null ? forcedWind : Math.round(rand(-MAX_WIND, MAX_WIND) * 10) / 10;
  if (G.exp?.mutation?.wind) G.wind = Math.round(G.wind * G.exp.mutation.wind * 10) / 10;
  for (const pl of players) pl.turnDmgTaken = 0;

  if (G.ghost) {
    const e = enemyTank(p);
    G.ghostX = e ? e.x : WW / 2; G.ghostKind = 'bomb';
    setState('aiming');
    return;
  }

  if (p.empDebuff === 2) { p.fuel = 0; p.empDebuff = 0; }
  else if (p.empDebuff === 1) { p.fuel = Math.round(p.stats.maxFuel * mapSpeed() * 0.4); p.empDebuff = 0; }
  else { p.fuel = Math.round(p.stats.maxFuel * mapSpeed()); }
  p.charging = false; p.charge = 0; p.chargeT = 0;
  if (p.stats.repair && p.alive && p.hp < p.roundMaxHp) { // 수리 키트
    const heal = Math.min(p.roundMaxHp - p.hp, Math.max(1, Math.round(p.roundMaxHp * p.stats.repair)));
    p.hp += heal;
    G.floaters.push({ x: p.x, y: p.y - 70, text: `🧰 +${heal}`, color: '#a5d6a7', t: 0, life: 1.0 });
  }

  if (!Net.active && !G.ai && !IS_TOUCH && !G.localHintShown && G.round === 1 && i === 0) {
    G.localHintShown = true;
    if (players.length === 2) {
      G.floaters.push({ x: players[1].x, y: players[1].y - 95, text: '💡 P2 조작: 방향키(←→↑↓) + Enter!', color: '#ff8a65', t: 0, life: 3.8 });
    } else {
      G.floaters.push({ x: camCenterX(), y: 210, text: '💡 팀 조작: 블루팀 WASD+Space · 레드팀 방향키+Enter', color: '#ffd54f', t: 0, life: 4.5 });
    }
  }

  for (let idx = G.poisons.length - 1; idx >= 0; idx--) {
    const pz = G.poisons[idx];
    const owner = players[pz.ownerId];
    for (const pl of players) {
      if (!pl.alive || !isHostile(owner, pl)) continue;
      if (Math.hypot(pl.x - pz.x, (pl.y - 15) - pz.y) <= pz.r + 20) {
        damageTank(pl, pz.dmg, '#76ff03', (owner && owner.stats.synVampire) ? owner : null);
      }
    }
    pz.turnsLeft--;
    if (pz.turnsLeft <= 0) G.poisons.splice(idx, 1);
  }

  if (!G.classic) dropBarrels();
  applySuddenDeath();

  if (G.crates.length === 0 && !G.classic) {
    const g = generateSkyGimmicksData();
    G.crates = g.crates;
  }
  runHooks(p, 'onTurnStart', p);
  setState('aiming');
}

function showBanner(text, sub, color, dur = 1.7) { G.banner = { text, sub, color, t: 0, dur }; }

/* ============================ 파티클 / 이펙트 ============================ */
const getDirtColors = () => (BIOME_DEFS[G.biome] || BIOME_DEFS.grass).debris;
const FIRE_COLORS = ['#ffd54f', '#ff9800', '#ff5722', '#ffffff'];

// 입자 수, 제거 순서와 속성은 유지하고 사라진 객체의 저장 공간만 재사용한다.
const particlePool = [];
function P(x, y, vx, vy, o) {
  if (fxLv === 0) return;
  const ps = G.particles;
  if (ps.length > 450) {
    for (let i = 0; i < 40; i++) particlePool.push(ps[i]);
    ps.copyWithin(0, 40); ps.length -= 40;
  }
  const p = particlePool.pop() || {};
  p.x = x; p.y = y; p.vx = vx; p.vy = vy;
  p.life = p.max = o.life ?? 1; p.size = o.size ?? 3; p.color = o.color ?? '#fff';
  p.grav = o.grav ?? 1; p.ground = o.ground ?? false; p.kind = o.kind ?? 'dot';
  p.grow = o.grow ?? 0; p.drag = o.drag ?? 0; p.ch = o.ch;
  ps.push(p);
}
function burst(x, y, n, o) {
  const { colors, speed = 300, life = 0.8, size = 3, grav = 1, spread = TAU, dir = -Math.PI / 2, ground = false, kind = 'dot', grow = 0, drag = 0 } = o;
  const cnt = fxN(n);
  for (let i = 0; i < cnt; i++) {
    const a = dir + fxRand(-spread / 2, spread / 2), sp = fxRand(0.25, 1) * speed;
    P(x, y, Math.cos(a) * sp, Math.sin(a) * sp, {
      life: fxRand(life * 0.6, life), size: fxRand(size * 0.6, size * 1.4),
      color: colors[(Math.random() * colors.length) | 0], grav, ground, kind, grow, drag
    });
  }
}
function blastFX(x, y, radius, raise) {
  if (!fxOff() && G.flashes.length < 18) G.flashes.push({ x, y, r: radius * 1.9, t: 0, life: 0.22 });
  if (!fxOff() && G.rings.length < 40) G.rings.push({ x, y, max: radius * 1.6, t: 0, life: 0.35, color: '255,170,80' });
  G.screenFlash = Math.max(G.screenFlash, clamp(radius / 160, 0.12, 0.42));
  burst(x, y, 10, { colors: FIRE_COLORS, speed: 300, life: 0.45, size: 4, grav: 0.3 });
  burst(x, y, 10 + radius * 0.25, { colors: ['#ffe082', '#ffb300', '#ff7043', '#ffffff'], speed: 330 + radius * 5, life: 0.9, size: 2.4, grav: 1, ground: true, kind: 'spark' });
  burst(x, y, 10 + radius * 0.3, { colors: getDirtColors(), speed: 260 + radius * 3, life: 1.0, size: 3.6, grav: 1, ground: true, spread: 2.8, kind: 'debris' });
  for (let i = 0, nd = fxN(5 + radius / 10); i < nd; i++)
    P(x + fxRand(-radius, radius) * 0.5, y + fxRand(-radius, radius) * 0.3, fxRand(-100, 100), fxRand(-140, -20),
      { life: fxRand(1.1, 1.7), size: fxRand(10, 18), grow: fxRand(16, 26), color: Math.random() < 0.5 ? '#8b6b4a' : '#6e5238', grav: -0.05, drag: 1.4, kind: 'dust' });
  G.shake = Math.max(G.shake, 7 + radius * 0.3);
  if (raise) burst(x, y, 14, { colors: getDirtColors(), speed: 340, life: 0.9, size: 4, grav: 1, ground: true, spread: 1.4, kind: 'debris' });
}
function updateParticles(dt) {
  const ps = G.particles;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i];
    p.life -= dt;
    if (p.life <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); if (particlePool.length < 451) particlePool.push(p); continue; }
    p.vy += G.gravity * p.grav * dt;
    if (p.drag) { const f = Math.exp(-p.drag * dt); p.vx *= f; p.vy *= f; }
    if (p.kind === 'smoke' || p.kind === 'dust') p.vx += G.wind * 5 * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.size += p.grow * dt;
    if (p.ground && p.x >= 0 && p.x < WW && Terrain.solid(p.x, p.y)) {
      const t = Terrain.top[p.x | 0]; if (t <= p.y) p.y = t - 1;
      p.vy *= -0.4; p.vx *= 0.6; if (Math.abs(p.vy) < 25) p.vy = 0;
    }
  }
  for (let i = G.rings.length - 1; i >= 0; i--) { const r = G.rings[i]; r.t += dt; if (r.t >= r.life) G.rings.splice(i, 1); }
  for (let i = G.flashes.length - 1; i >= 0; i--) { const f = G.flashes[i]; f.t += dt; if (f.t >= f.life) G.flashes.splice(i, 1); }
  for (let i = G.floaters.length - 1; i >= 0; i--) { const f = G.floaters[i]; f.t += dt; f.y -= 40 * dt; if (f.t >= f.life) G.floaters.splice(i, 1); }
  for (let i = G.lightnings.length - 1; i >= 0; i--) { const l = G.lightnings[i]; l.t += dt; if (l.t >= l.life) G.lightnings.splice(i, 1); }
}
function updateWindStreaks(dt) {
  if (!G.streaks.length) for (let i = 0; i < 34; i++) G.streaks.push({ x: fxRand(0, WW), y: fxRand(130, 700), l: fxRand(16, 46), s: fxRand(0.6, 1.4) });
  for (const s of G.streaks) {
    s.x += (G.wind * 20 + (G.wind >= 0 ? 8 : -8)) * s.s * dt;
    if (s.x > WW + 60) s.x = -60; if (s.x < -60) s.x = WW + 60;
  }
}

/* ============================ 탱크 물리 & 지뢰 체크 ============================ */
const tankTilt = p => clamp(p.tilt, -1.1, 1.1);
const aimRad = p => p.angle * Math.PI / 180;
function muzzlePos(p, a) {
  const s = p.stats.tankScale, tl = tankTilt(p);
  const px = p.x + PIVOT_Y * s * Math.sin(tl), py = p.y - PIVOT_Y * s * Math.cos(tl);
  return { x: px + Math.cos(a) * BARREL_LEN * s, y: py - Math.sin(a) * BARREL_LEN * s };
}
function moveTankX(p, dx) {
  const s = p.stats.tankScale, hw = BASE_HW * s;
  const nx = clamp(p.x + dx, hw + 6, WW - hw - 6);
  const mv = Math.abs(nx - p.x);
  if (mv < 1e-6) return 0;
  const g = Terrain.sampleTank(nx, s);
  const climb = p.y - g.y;
  const maxSlope = 1.85;
  if (climb > mv * maxSlope + 3.5) return 0;
  p.x = nx;
  if (climb >= -(mv * maxSlope + 5)) p.y = g.y;
  return mv;
}
function updateTank(p, dt) {
  const s = p.stats.tankScale, hw = BASE_HW * s;
  p.x = clamp(p.x, hw + 6, WW - hw - 6);
  const g = Terrain.sampleTank(p.x, s);
  if (p.air) {
    p.vy += G.gravity * dt;
    let nx = clamp(p.x + p.vx * dt, hw + 6, WW - hw - 6);
    const gN = Terrain.sampleTank(nx, s).y;
    if (p.y - gN > 30 * s) p.vx *= -0.25;
    else { if (nx !== p.x + p.vx * dt) p.vx = 0; p.x = nx; }
    p.y += p.vy * dt;
    p.vx *= Math.exp(-0.15 * dt);
    const g2 = Terrain.sampleTank(p.x, s).y;
    if (p.y >= g2 && p.vy >= 0) {
      if (p.vy > 240) {
        Sfx.thud(); G.shake = Math.max(G.shake, 5 + Math.min(10, p.vy / 80));
        burst(p.x, g2, 10, { colors: getDirtColors(), speed: 170, life: 0.7, size: 3, spread: 2, ground: true, kind: 'debris' });
      }
      p.y = g2; p.vy = 0; p.air = false; p.vx *= 0.35;
    }
  } else {
    if (p.y < g.y - 1.5) { p.air = true; p.vy = Math.max(p.vy, 0); }
    else {
      if (p.y > g.y + 0.6) p.y = Math.max(g.y, p.y - 450 * dt);
      else p.y = g.y;
      const biome = BIOME_DEFS[G.biome] || BIOME_DEFS.grass;
      const friction = biome.slide ? 2.4 : 12;
      p.vx *= Math.exp(-friction * dt); if (Math.abs(p.vx) < 4) p.vx = 0;
      if (p.vx) { if (moveTankX(p, p.vx * dt) === 0) p.vx = 0; }
    }
  }

  const tg = Terrain.sampleTank(p.x, s).tilt;
  p.tilt += (tg - p.tilt) * (1 - Math.exp(-(p.air ? 8 : 24) * dt));
  const dx = p.x - p.lastX; p.lastX = p.x;
  p.wheel += dx / (3.9 * s); p.tread += dx / s;
  p.hitFlash = Math.max(0, p.hitFlash - dt);
  p.recoil = Math.max(0, p.recoil - dt * 5);
  p.side = p.angle < 89.9 ? 1 : (p.angle > 90.1 ? -1 : p.side);
  if (!p.alive && Math.random() < dt * 4)
    P(p.x + fxRand(-8, 8), p.y - 16 * s, fxRand(-10, 10), fxRand(-40, -20), { life: 1.4, size: 5, grow: 10, color: '#555', grav: -0.1, kind: 'smoke', drag: 0.5 });
}
function tanksSettled() {
  return players.every(p => !p.air && Math.abs(p.vx) < 5 && Math.abs(p.vy) < 5 && Math.abs(p.y - Terrain.sampleTank(p.x, p.stats.tankScale).y) < 1.5);
}

/* ============================ 발사 & 충돌 & 폭발 로직 ============================ */
const TURN_DAMAGE_CAP = 0.65;
// 모든 탄이 카드 능력을 발동하는 대신, 탄이 많을수록 한 발의 능력 피해는 낮아짐
const procFactor = n => Math.pow(Math.max(1, n), -0.35);
// 능력으로 생긴 피해(바로 주는 것과 나중에 터지는 것 모두)에 배율 k 를 적용
function withProc(k, fn) {
  const pendingAt=G.pending.length, shellAt=G.shells.length, fieldAt=G.fields.length, poisonAt=G.poisons.length;
  const prev = G.procScale;
  G.procScale = k;
  const result = fn();
  G.procScale = prev;
  if (k !== 1) {
    for (let i = pendingAt; i < G.pending.length; i++) {
      const d = G.pending[i].custom || G.pending[i].chainBoom;
      if (d) d.damage *= k;
    }
    for (let i = shellAt; i < G.shells.length; i++) if (G.shells[i].child) G.shells[i].damage *= k;
    for (let i = fieldAt; i < G.fields.length; i++) if (G.fields[i].full) continue; else if (!LEGEND_FIELDS[G.fields[i].type] || MINI_FIELDS.has(G.fields[i].type)) G.fields[i].k = k;
    for (let i = poisonAt; i < G.poisons.length; i++) G.poisons[i].dmg *= k;
  }
  return result;
}
function makeShell(owner, x, y, vx, vy, o = {}) {
  const st = owner.stats;
  return Object.assign({
    x, y, vx, vy, owner, r: 4 * Math.min(st.shellSize, 4.5), age: 0, trailT: 0, bouncesLeft: st.bounces,
    hops: G.rule === 'bouncy' ? 1 : 0,
    damage: st.damage * owner.dmgBoost, radius: st.blastRadius * owner.radiusBoost * mapBlast(), child: false, apex: false, split: false, dead: false,
    homeTarget: null, drilling: false, drilled: false, sawing: false, portalCd: 0, angle: 0
  }, o);
}
const pingpong = t => { const ph = (t % POWER_PERIOD) / POWER_PERIOD; return (ph < 0.5 ? ph * 2 : (1 - ph) * 2) * 100; };

function fire(p, fromRemote = false) {
  const power = Math.max(p.charge, 6);
  p.power = power;
  p.lastShotAngle = p.angle;
  p.lastShotPower = power;
  p.charging = false; p.charge = 0; p.chargeT = 0;
  Sfx.chargeStop();

  const px = Math.round(p.x * 100) / 100;
  const py = Math.round(p.y * 100) / 100;
  const pa = Math.round(p.angle * 100) / 100;
  const pp = Math.round(power * 100) / 100;
  p.x = px; p.y = py; p.angle = pa;

  if (!fromRemote) {
    const fireSeed = (Date.now() ^ ((Math.random() * 0xFFFFFFFF) >>> 0)) >>> 0;
    RNG.setSeed(fireSeed);
    if (Net.active && p.id === Net.myId) {
      Net.fireSeq++;
      Net.sendFireReliable({
        type: 'fire',
        seq: Net.fireSeq,
        fireSeed,
        id: p.id,
        x: px,
        y: py,
        angle: pa,
        power: pp,
        satT: G.satT
      });
    }
  }

  if (Net.active) setState('resolving');
  // 이번 발사의 콤보 · 크레셴도 · 피날레 기록
  resetCombo(p);
  G.crescendo = { id: p.id, n: 0 };
  G.blasts = { id: p.id, list: [] };

  const a = aimRad(p), st = p.stats;
  const eventRoll = RNG.next();
  // 이전에 위성을 격추했다면 이번 발사의 첫 착탄에 레이저
  if (p.laser > 0 && eventRoll >= 0.03) { p.laser = 0; G.orbital = p; }

  if (eventRoll < 0.01) {
    // [특수 이벤트 1] 1% 확률: 돌발 전술 핵폭탄 (맵 초토화 + 전원 자폭 무승부)
    G.pending.push({ t: 0, owner: p, angle: a, power: pp, isDrawNuke: true });
    Sfx.siren();
    showBanner('☢️ 핵폭탄 경보!', '1% 확률 돌발 핵탄두 장전! 전원 대피!', '#c6ff00', 1.8);
  } else if (eventRoll < 0.03) {
    // [특수 이벤트 2] 2% 확률 (0.01 ~ 0.03): 불발탄 (기존 4%에서 확률 대폭 하향)
    G.pending.push({ t: 0, owner: p, angle: a, power: pp, isMisfire: true });
    showBanner('💥 불발탄 발생!', '2% 확률 포신 내부 점화!', '#ff5252', 1.5);
  } else {
    const totalShots = st.shots + p.bonusShots;
    const perfect = isPerfect(pp);
    if (perfect) perfectFx(p);
    muzzleFx(p, a);
    if (perfect) trackEvent(p, 'perfects');
    const bonus = perfectBonus(p, perfect);
    const volley = { multi: totalShots > 1, k: procFactor(totalShots) * bonus, perfect, bonus };
    for (let i = 0; i < totalShots; i++) {
      const spread = (st.buckshot > 0 || st.synGatling) ? rand(-3.2, 3.2) : (i > 0 ? rand(-1.0, 1.0) : 0);
      G.pending.push({ t: i * st.shotDelay, owner: p, angle: a + spread * Math.PI / 180, power: pp, volley });
    }
  }
  p.dmgBoost = 1;
  p.radiusBoost = 1;
  p.bonusShots = 0;
  G.resolveT = 0; G.settleT = 0;
  setState('resolving');
}
function spawnShell(owner, angle, power, opts = {}) {
  const st = owner.stats, m = muzzlePos(owner, angle);
  if (opts.isMisfire) {
    Sfx.pop();
    G.floaters.push({ x: owner.x, y: owner.y - 68, text: '💥 불발탄 자폭!', color: '#ff5252', t: 0, life: 1.4 });
    explode({ x: owner.x, y: owner.y - 16 * st.tankScale, radius: st.blastRadius * 1.15, damage: Math.max(24, st.damage * 0.9) }, owner);
    return;
  }
  const sp = power / 100 * MAX_SHELL_SPEED * st.shellSpeed * mapSpeed();
  const extra = opts.isDrawNuke ? {
    r: 12, radius: 520, damage: 9999, isDrawNuke: true, isLava: true
  } : {};
  const shell = makeShell(owner, m.x, m.y, Math.cos(angle) * sp, -Math.sin(angle) * sp, Object.assign({ angle, volley: opts.volley, k: opts.volley ? opts.volley.k : 1 }, extra));
  // 탄이 여러 발이면 한 발당 폭발 범위가 조금 작아짐
  if (shell.volley && shell.volley.multi) shell.radius *= st.buckshot ? 0.72 : 0.84;
  if (shell.volley && shell.volley.bonus) shell.damage *= shell.volley.bonus;
  if (!shell.volley || !shell.volley.led) { shell.lead = true; if (shell.volley) shell.volley.led = true; }
  if (!opts.isDrawNuke) runHooks(owner, 'onFire', shell);
  G.shells.push(shell);
  owner.recoil = 1;
  Sfx.shoot(power);
  G.shake = Math.max(G.shake, opts.isDrawNuke ? 16 : 4);
  burst(m.x, m.y, 8, { colors: FIRE_COLORS, speed: 240, life: 0.3, size: 3, grav: 0.2, spread: 0.9, dir: -angle, kind: 'spark' });
}
function collectCrate(cr, idx, owner) {
  G.crates.splice(idx, 1);
  Sfx.crate();
  if (cr.type === 'power') {
    owner.dmgBoost = 1.4;
    G.floaters.push({ x: owner.x, y: owner.y - 65, text: '⚡ 다음 1발 +40%!', color: '#ffd54f', t: 0, life: 1.3 });
  } else if (cr.type === 'mega') {
    owner.radiusBoost = 1.5;
    G.floaters.push({ x: owner.x, y: owner.y - 65, text: '💣 거대 폭발 +50%!', color: '#ff7043', t: 0, life: 1.3 });
  } else {
    owner.bonusShots = 2;
    G.floaters.push({ x: owner.x, y: owner.y - 65, text: '💥 다음 턴 +2발 난사!', color: '#69f0ae', t: 0, life: 1.3 });
  }
  burst(cr.x, cr.y, 16, { colors: ['#fff', '#ffd54f', '#ff7043'], speed: 220, life: 0.5, size: 3.5, kind: 'spark' });
}
function hitsTank(px, py, r, p) {
  const s = p.stats.tankScale, half = 21 * s, top = 30 * s;
  return px > p.x - half - r && px < p.x + half + r && py > p.y - top - r && py < p.y + 3;
}
function bounceWall(s, side) {
  s.x = side < 0 ? 1 : WW - 1; s.vx = -s.vx * 0.92;
  Sfx.bounce();
}
function bounceTerrain(s) {
  let nx = 0, ny = 0;
  for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) if (!Terrain.solid(s.x + dx, s.y + dy)) { nx += dx; ny += dy; }
  let nl = Math.hypot(nx, ny);
  if (nl < 1e-3) { nx = 0; ny = -1; nl = 1; }
  nx /= nl; ny /= nl;
  if (Math.hypot(s.vx, s.vy) < 90) return false;
  const vn = s.vx * nx + s.vy * ny;
  if (vn < 0) { s.vx -= 1.74 * vn * nx; s.vy -= 1.74 * vn * ny; }
  for (let i = 0; i < 16 && Terrain.solid(s.x, s.y); i++) { s.x += nx; s.y += ny; }
  s.x += nx * 1.5; s.y += ny * 1.5;
  Sfx.bounce();
  return true;
}
function updateShells(dt) {
  for (let i = G.shells.length - 1; i >= 0; i--) {
    const s = G.shells[i];
    let alive = stepShell(s, dt);
    // 퍼펙트 샷은 같은 궤도를 1.3배 빠르게 날아감 (계산 간격은 그대로라 착탄점이 같음)
    if (alive && !s.child && s.volley && s.volley.perfect) {
      s.fastAcc = (s.fastAcc || 0) + PERFECT_SPEED - 1;
      if (s.fastAcc >= 1) { s.fastAcc -= 1; alive = stepShell(s, dt); }
    }
    if (!alive) G.shells.splice(i, 1);
  }
  G.cur = null;
}
function stepShell(s, dt) {
  const owner = s.owner;
  s.age += dt;
  if (s.portalCd > 0) s.portalCd -= dt;
  if (s.sawing) return stepSawblade(s, dt);

  G.cur = s;
  const ox = s.x, oy = s.y;
  s.vx += G.wind * G.windAccel * dt; s.vy += G.gravity * dt;
  if (owner.stats.hooks.onUpdate.length) withProc(s.k || 1, () => runHooks(owner, 'onUpdate', s, dt));
  s.x += s.vx * dt; s.y += s.vy * dt;
  if (!s.child || s.path) { const pa = s.path || (s.path = []); if (pa.length < 2400) pa.push(s.x, s.y); } // 킬캠용 궤적 기록
  s.trailT += dt;
  const trailStep = 0.022 / Math.max(0.12, FX_PART[fxLv] * fxLoad); // 연기 꼬리 간격: 품질이 낮거나 탄이 많을수록 듬성듬성
  if (fxLv === 0) s.trailT = 0;
  while (s.trailT > trailStep) {
    s.trailT -= trailStep;
    if (!customTrail(s)) P(s.x + fxRand(-1.5, 1.5), s.y + fxRand(-1.5, 1.5), fxRand(-10, 10), fxRand(-12, 6),
      { life: fxRand(0.6, 0.9), size: s.r * fxRand(0.9, 1.3), grow: 10, color: s.isLava ? '#ff7043' : '#bdbdbd', grav: -0.03, kind: 'smoke', drag: 0.8 });
  }
  if (!s.apex && s.vy > 0) {
    s.apex = true;
    if (s.age > 0.08) { runHooks(owner, 'onApex', s); if (s.dead) return false; }
  }

  for (let i = G.crates.length - 1; i >= 0; i--) {
    const cr = G.crates[i];
    if (Math.abs(s.x - cr.x) > cr.r + s.r || Math.abs(s.y - cr.y) > cr.r + s.r) continue;
    if (Math.hypot(s.x - cr.x, s.y - cr.y) <= cr.r + s.r) {
      collectCrate(cr, i, owner);
    }
  }
  if (G.portals.length === 2 && s.portalCd <= 0) {
    for (let i = 0; i < 2; i++) {
      const pt = G.portals[i];
      if (Math.abs(s.x - pt.x) > pt.r || Math.abs(s.y - pt.y) > pt.r) continue;
      if (Math.hypot(s.x - pt.x, s.y - pt.y) <= pt.r) {
        const dst = G.portals[1 - i];
        s.x = dst.x; s.y = dst.y; s.portalCd = 0.35;
        Sfx.portal();
        G.rings.push({ x: pt.x, y: pt.y, max: 50, t: 0, life: 0.3, color: '0,229,255' });
        G.rings.push({ x: dst.x, y: dst.y, max: 50, t: 0, life: 0.3, color: '255,64,129' });
        break;
      }
    }
  }

  const dx = s.x - ox, dy = s.y - oy, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3));
  // 구간 전체에 지형·탱크·드럼통이 없음을 확인한 경우에만 중간점 충돌 검사를 생략한다.
  // 위성/아레나/벽은 기존 검사로 보내고, 마지막 좌표의 연산 순서도 동일하게 유지한다.
  if (n >= 3 && !arenaOn() && (!s.lead || s.child || s.ghost || !satelliteActive())) {
    const left = Math.min(ox, s.x) - 1e-7, right = Math.max(ox, s.x) + 1e-7;
    const top = Math.min(oy, s.y) - 1e-7, bottom = Math.max(oy, s.y) + 1e-7;
    if (left > 0 && right < WW && bottom < Terrain.airTop) {
      let clear = true;
      for (const p of players) {
        if (!p.alive || (p === owner && s.age < 0.25)) continue;
        const scale = p.stats.tankScale, half = 21 * scale;
        if (right >= p.x - half - s.r && left <= p.x + half + s.r &&
            bottom >= p.y - 30 * scale - s.r && top <= p.y + 3) { clear = false; break; }
      }
      if (clear) for (const b of G.barrels) {
        if (b.fuse === 0 && right >= b.x - 12 - s.r && left <= b.x + 12 + s.r &&
            bottom >= b.y - 30 - s.r && top <= b.y + s.r) { clear = false; break; }
      }
      if (clear) {
        s.x = ox + dx * n / n; s.y = oy + dy * n / n;
        return !(s.x < -250 || s.x > WW + 250 || s.y > H + 250 || s.age > 22);
      }
    }
  }
  for (let k = 1; k <= n; k++) {
    const px = ox + dx * k / n, py = oy + dy * k / n;
    s.x = px; s.y = py;
    if (checkSatelliteHit(px, py, s)) { detonate(s, { type: 'air' }); return false; }
    const barrel = barrelHit(px, py, s.r);
    if (barrel) {
      barrel.fuse = 0.02; barrel.by = owner.id; trackEvent(owner, 'barrels');
      Sfx.hit(); detonate(s, { type: 'terrain' }); return false;
    }
    for (const p of players) {
      if (!p.alive || (p === owner && s.age < 0.25)) continue;
      if (hitsTank(px, py, s.r, p)) {
        const hit = { type: 'tank', tank: p };
        if (G.clocks.length) clockCheckHit(p, owner);
        comboDirect(s, p);
        if (runImpact(s, hit)) return !s.dead;
        Sfx.hit(); detonate(s, hit); return false;
      }
    }
    if (arenaBounce(s, px, py, oy)) return true;
    if (px < 0 || px > WW) { if (runImpact(s, { type: 'wall', side: px < 0 ? -1 : 1 })) return !s.dead; }
    else if (py >= 0 && Terrain.solid(px, py)) {
      const hit = { type: 'terrain' };
      if (s.hops > 0 && bounceTerrain(s)) { s.hops--; return true; }
      if (runImpact(s, hit)) return !s.dead;
      detonate(s, hit); return false;
    }
  }
  return !(s.x < -250 || s.x > WW + 250 || s.y > H + 250 || s.age > 22);
}
function stepSawblade(s, dt) {
  s.sawTime -= dt;
  s.x += s.sawDir * 470 * mapSpeed() * dt;
  s.x = clamp(s.x, 10, WW - 10);
  const ground = Terrain.h(s.x);
  s.y = ground - 6;
  if (s.sawCarveX === undefined || Math.abs(s.x - s.sawCarveX) >= 12) {
    s.sawCarveX = s.x;
    Terrain.carve(s.x, ground - 10, 14);
  }
  P(s.x, s.y, fxRand(-90, 90), fxRand(-140, -40), { life: 0.35, size: 2.5, color: '#ffd54f', kind: 'spark' });
  for (const p of players) {
    if (p.alive && isHostile(s.owner, p) && hitsTank(s.x, s.y, s.r + 12, p)) {
      if (G.clocks.length) clockCheckHit(p, s.owner);
      // 갈아버리는 추가 피해 후 띄워 올리며 폭발
      damageTank(p, s.damage * (0.45 + 0.15 * s.owner.stats.sawblade), '#eceff1', s.owner);
      p.air = true; p.vy = -300;
      burst(s.x, s.y, 24, { colors: ['#ffffff', '#ffd54f', '#ff7043'], speed: 460, life: 0.5, size: 3.5, kind: 'spark' });
      detonate(s, { type: 'tank', tank: p });
      return false;
    }
  }
  if (s.sawTime <= 0 || s.x <= 12 || s.x >= WW - 12) {
    detonate(s, { type: 'terrain' });
    return false;
  }
  return true;
}
function detonate(s, hit) {
  const owner = s.owner;
  if (s.isDrawNuke) {
    Terrain.carve(s.x, s.y, 650);
    startNukeFx(s.x, s.y, 1);
    blastFX(s.x, s.y, 280, false);
    G.screenFlash = 1.0;
    G.shake = 70;
    Sfx.nuke();
    for (const pl of players) {
      if (pl.alive) {
        pl.phoenixCharges = 0;
        pl.hp = 0;
        killTank(pl);
      }
    }
    showBanner('☢️ 핵폭발 무승부!', '전원 파괴! 무승부 보상으로 모두 카드를 선택합니다', '#c6ff00', 2.4);
    return;
  }
  const c = { x: s.x, y: s.y, shell: s, radius: s.radius, damage: s.damage, raise: false, noCarve: false, raiseRadius: 0, hit };
  if (s.ghost) { explode(c, owner); return; }
  if (G.orbital === owner) fireOrbitalLaser(s.x);
  awakenBlast(s);
  runHooks(owner, 'onDetonate', c, owner);
  explode(c, owner);
  if (owner.stats.hooks.onExplode.length) withProc(s.k || 1, () => runHooks(owner, 'onExplode', c));
  cardImpactFx(s, c);
}
function explode(c, attacker) {
  recordBlast(c.x, c.y, attacker);
  customBoom(attacker, c.x, c.y, c.radius);
  c = crescendoBoost(c, attacker);
  const { x, y, radius, damage } = c;
  for (const p of players) {
    if (!p.alive) continue;
    // 2:2 팀전 아군 오폭 방지 (자기 자신의 폭발은 피해 적용)
    if (G.mode === '2v2' && attacker && p !== attacker && p.team === attacker.team) continue;
    const s = p.stats.tankScale;
    const nx = clamp(x, p.x - 21 * s, p.x + 21 * s), ny = clamp(y, p.y - 30 * s, p.y);
    const d = Math.hypot(x - nx, y - ny);
    if (d < radius) {
      const falloff = 1 - 0.7 * (d / radius);
      damageTank(p, damage * falloff, '#ff5252', attacker);
      comboHit(attacker, p);
    }
  }
  const fresh = G.barrels.filter(b => !(b.fuse > 0));
  igniteBarrels(x, y, radius);
  // 내 폭발로 불이 붙은 드럼통은 연쇄까지 내 기록
  const by = attacker ? attacker.id : c.by;
  for (const b of fresh) {
    if (!(b.fuse > 0)) continue;
    b.by = by;
    if (players[by]) trackEvent(players[by], 'barrels');
  }
  if (c.raise) Terrain.raise(x, y, c.raiseRadius);
  else if (!c.noCarve) Terrain.carve(x, y, radius);
  blastFX(x, y, radius, c.raise);
  Sfx.explosion(radius);
}
function damageTank(p, amt, col = '#ff5252', attacker = null, uncapped = false) {
  if (!p.alive) return;
  if (G.apGod && p.id === 0) return; // 관리자 패널: 무적
  // 한 턴에 최대 체력의 65%까지만: 어떤 조합도 한 방에는 못 끝냄
  const cap = uncapped ? Infinity : Math.round(p.roundMaxHp * TURN_DAMAGE_CAP);
  amt *= G.procScale;
  const remainCap = Math.max(0, cap - p.turnDmgTaken);
  if (attacker && p.stats.armor > 0) {
    amt *= Math.max(0.45, Math.pow(0.82, p.stats.armor) * (p.stats.synFortress ? 0.85 : 1));
  }
  amt = Math.min(remainCap, Math.max(1, Math.round(amt)));
  if (amt <= 0) return;

  p.turnDmgTaken += amt;
  trackDamage(attacker, p, Math.min(amt, Math.max(0, p.hp)), p.hp <= amt && !(p.phoenixCharges > 0));
  p.hp -= amt; p.hitFlash = 0.25;
  G.floaters.push({ x: p.x, y: p.y - 56 * p.stats.tankScale, text: '-' + amt, color: col, t: 0, life: 1.0 });

  if (attacker && isHostile(attacker, p) && attacker.alive && attacker.stats.leech > 0) {
    const heal = Math.max(1, Math.round(amt * attacker.stats.leech));
    attacker.hp = Math.min(attacker.roundMaxHp, attacker.hp + heal);
    G.floaters.push({ x: attacker.x, y: attacker.y - 68, text: `🧛 +${heal}`, color: '#ff5252', t: 0, life: 1.0 });
  }

  if (p.hp <= 0 && p.alive) {
    if (p.phoenixCharges > 0) {
      p.phoenixCharges--;
      p.hp = Math.max(15, Math.round(p.roundMaxHp * 0.3));
      Sfx.phoenix();
      burst(p.x, p.y - 16, 35, { colors: FIRE_COLORS, speed: 360, life: 0.9, size: 4, kind: 'spark' });
      G.rings.push({ x: p.x, y: p.y - 16, max: 110, t: 0, life: 0.45, color: '255,109,0' });
      spawnFx('phoenix', p.x, p.y - 20, p, 1.4);
      G.floaters.push({ x: p.x, y: p.y - 75, text: '🔥 불사조 부활!', color: '#ff9100', t: 0, life: 1.4 });
      return;
    }
    killTank(p);
  }
}
function killTank(p) {
  p.alive = false;
  const cy = p.y - 14 * p.stats.tankScale;
  burst(p.x, cy, 40, { colors: FIRE_COLORS, speed: 540, life: 1.0, size: 4, grav: 0.6, kind: 'spark' });
  burst(p.x, cy, 20, { colors: [p.color, '#333', '#777'], speed: 380, life: 1.4, size: 5, grav: 1, ground: true, kind: 'debris' });
  G.rings.push({ x: p.x, y: cy, max: 150, t: 0, life: 0.5, color: '255,200,120' });
  G.flashes.push({ x: p.x, y: cy, r: 150, t: 0, life: 0.3 });
  G.screenFlash = 0.6; G.shake = Math.max(G.shake, 28);
  Sfx.ko();
  startFinisher(p);
  if (G.slowmo <= 0 && !G.nukeFx) showBanner('K.O.!', `${p.name} 파괴됨`, '#ff5252', 1.4);
}
function computeGuide(p) {
  const st = p.stats, pw = p.charging ? Math.max(p.charge, 6) : p.power;
  const a = aimRad(p), m = muzzlePos(p, a), sp = pw / 100 * MAX_SHELL_SPEED * st.shellSpeed * mapSpeed();
  const s = { x: m.x, y: m.y, vx: Math.cos(a) * sp, vy: -Math.sin(a) * sp };
  const pts = [], dt = 1 / 60, steps = Math.round(st.guideTime * mapSpeed() / dt);
  for (let i = 0; i < steps; i++) {
    s.vx += G.wind * G.windAccel * dt; s.vy += G.gravity * dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    if (arenaOn() && s.y <= ARENA_CEIL && s.vy < 0 && s.y - s.vy * dt > ARENA_CEIL) s.vy = -s.vy * 0.85;
    if (arenaOn() && (s.x < 0 || s.x >= WW)) { s.vx = -s.vx * 0.92; s.x = clamp(s.x, 1, WW - 1); }
    if (s.x < 0 || s.x >= WW || (s.y >= 0 && Terrain.solid(s.x, s.y))) break;
    if (i % 3 === 2) pts.push({ x: s.x, y: s.y });
  }
  return pts;
}

/* ============================ 필드 이펙트 (블랙홀 & UFO) ============================ */
function spawnBlackhole(x, y, owner, dur, power) {
  G.fields.push({ type: 'blackhole', x, y, owner, t: 0, life: dur, R: 185, power, rot: 0, acc: [0, 0, 0, 0] });
  Sfx.hum(dur);
}
function updateFields(dt) {
  updateSmokes(dt);
  for (let i = G.fields.length - 1; i >= 0; i--) {
    const f = G.fields[i];
    f.t += dt;
    G.procScale = f.k || 1;
    const special = LEGEND_FIELDS[f.type];
    if (special) {
      if (f.t >= 0 && !special.update(f, dt)) G.fields.splice(i, 1);
      continue;
    }
    if (f.type === 'critter') {
      if (f.t < 0) continue;
      const e = enemyTank(f.owner, f.x, f.y);
      if (e && !f.straight) f.dir = e.x >= f.x ? 1 : -1;
      f.x = clamp(f.x + f.dir * f.speed * dt, 10, WW - 10);
      if (f.fly) {
        if (e) f.y += clamp(e.y - 18 - f.y, -220 * dt, 220 * dt);
      } else f.y = Terrain.h(f.x) - 9;
      const reached = e && Math.abs(e.x - f.x) < 20 * e.stats.tankScale && Math.abs(e.y - f.y) < 50;
      if (reached || f.t >= f.life || (f.straight && (f.x <= 10 || f.x >= WW - 10))) {
        G.fields.splice(i, 1);
        if (reached && f.knock) { e.air = true; e.vy = -f.knock; e.vx += f.dir * f.knock * 0.6; }
        explode({ x: f.x, y: f.y, radius: f.radius, damage: f.damage, noCarve: f.fly }, f.owner);
      }
      continue;
    }
    if (f.type === 'healbox') {
      f.y += 330 * dt;
      if (f.y >= Terrain.h(f.x) - 12 || f.y > H) {
        G.fields.splice(i, 1);
        landHealBox(f);
      }
      continue;
    }
    f.rot += dt * 6;
    const k = Math.min(1, f.t / 0.3) * Math.min(1, (f.life - f.t) / 0.35);
    for (const p of players) {
      if (!p.alive || !isHostile(f.owner, p)) continue;
      const cy = p.y - 14 * p.stats.tankScale;
      const dx = f.x - p.x, dy = f.y - cy, d = Math.hypot(dx, dy);
      if (d < f.R * k) {
        const pull = (70 + 260 * (1 - d / f.R) * f.power) * dt;
        moveTankX(p, Math.sign(dx) * Math.min(pull, Math.abs(dx)));
        if (d < 90) {
          f.acc[p.id] = (f.acc[p.id] || 0) + (12 + (f.power - 1) * 6) * dt;
          if (f.acc[p.id] >= 5) { damageTank(p, f.acc[p.id], '#b388ff', f.owner); f.acc[p.id] = 0; }
        }
      }
    }
    for (const q of G.particles) {
      const dx = f.x - q.x, dy = f.y - q.y, d = Math.hypot(dx, dy);
      if (d < f.R && d > 1) {
        const a = 1500 * (1 - d / f.R) * f.power * k;
        q.vx += dx / d * a * dt; q.vy += dy / d * a * dt;
        if (d < 14) q.life = 0;
      }
    }
    const a = fxRand(0, TAU), d = f.R * fxRand(0.45, 0.95) * k;
    P(f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, -Math.sin(a) * 220, Math.cos(a) * 220,
      { life: 0.8, size: 2.5, grav: 0, color: Math.random() < 0.5 ? '#b388ff' : '#80deea', kind: 'dot' });
    G.shake = Math.max(G.shake, 2);
    if (f.t >= f.life) {
      if (f.owner && f.owner.stats.synSupernova) {
        G.floaters.push({ x: f.x, y: f.y - 45, text: '🌌 초신성 붕괴 폭발!', color: '#d500f9', t: 0, life: 1.3 });
        explode({ x: f.x, y: f.y, radius: 135, damage: 34 }, f.owner);
      } else {
        G.flashes.push({ x: f.x, y: f.y, r: 140, t: 0, life: 0.3 });
        G.rings.push({ x: f.x, y: f.y, max: 180, t: 0, life: 0.45, color: '190,140,255' });
        burst(f.x, f.y, 24, { colors: ['#b388ff', '#ffffff', '#80deea'], speed: 420, life: 0.7, size: 3, grav: 0, kind: 'spark', drag: 2 });
        G.shake = Math.max(G.shake, 12); Sfx.pop();
      }
      G.fields.splice(i, 1);
    }
  }
  G.procScale = 1;
}

/* ============================ 입력 (로컬 2인/4인 + 온라인 멀티) ============================ */
const keys = {};
const BLOCK_KEYS = new Set(['Space', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Numpad0', 'Numpad4', 'Numpad5', 'Numpad6', 'Numpad8']);
let hoverTitleBtn = -1;

function getCanvasCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (W / rect.width),
    y: (clientY - rect.top) * (H / rect.height)
  };
}

function cardAt(e) {
  if (G.state !== 'cards' || G.stateT < 0.5 || !humanCanPick()) return -1;
  const { x, y } = getCanvasCoords(e.clientX, e.clientY);
  const hw = CARD_W * cardScale() / 2;
  for (let i = 0; i < G.choices.length; i++) if (Math.abs(x - cardCenterX(i)) <= hw && y >= CARD_Y && y <= CARD_Y + CARD_H) return i;
  return -1;
}
canvas.addEventListener('mousemove', e => {
  if (G.state === 'cards') {
    const i = cardAt(e);
    canvas.style.cursor = i !== -1 ? 'pointer' : 'default';
    if (i !== -1 && i !== G.sel) {
      G.sel = i; Sfx.cardMove();
      if (Net.active) Net.send({ type: 'cardSelect', sel: i });
    }
    return;
  }
  if (G.state === 'vote') {
    const v = getCanvasCoords(e.clientX, e.clientY), i = voteBoxAt(v.x, v.y);
    canvas.style.cursor = i !== -1 && currentVoter() !== null ? 'pointer' : 'default';
    if (i !== -1 && G.vote.pick === null && i !== G.vote.sel) { G.vote.sel = i; Sfx.cardMove(); }
    return;
  }
  if (G.state !== 'title') {
    if (hoverTitleBtn !== -1) { hoverTitleBtn = -1; canvas.style.cursor = 'default'; }
    return;
  }
  const { x, y } = getCanvasCoords(e.clientX, e.clientY);
  if (G.menuPage === 'battle' || G.menuPage === 'local') {
    const i = battleCardAt(x, y, G.menuPage === 'local');
    const key = G.menuPage === 'local' ? 'localSel' : 'battleSel';
    if (!IS_TOUCH && i !== -1 && G[key] !== i) { G[key] = i; Sfx.cardMove(); }
    hoverTitleBtn = -1;
    canvas.style.cursor = i !== -1 || y > 740 ? 'pointer' : 'default';
    return;
  }
  if (G.menuPage === 'ai') {
    const i = aiButtonAt(x,y);
    if (!IS_TOUCH && i >= 0 && G.aiSel !== i) { G.aiSel=i; Sfx.cardMove(); }
    canvas.style.cursor = i >= 0 || y > 740 ? 'pointer' : 'default';
    return;
  }
  const chip = menuChipAt(x,y);
  if (chip && chip !== menuView.hover) Sfx.cardMove();
  menuView.hover = chip;
  if (!G.menuPage && presenceHit(x, y)) {
    hoverTitleBtn = -1; canvas.style.cursor = 'pointer'; return;
  }
  const hov = G.menuPage ? -1 : menuButtonAt(x, y);
  if (hov !== -1 && hov !== G.menuSel) { G.menuSel = hov; Sfx.cardMove(); }
  hoverTitleBtn = hov;
  canvas.style.cursor = hov !== -1 || chip || godButtonAt(x, y) || hubTabAt(x, y) || G.menuPage === 'codex' || (G.menuPage && y > 770) ? 'pointer' : 'default';
});

canvas.addEventListener('click', e => {
  Sfx.init();
  const { x, y } = getCanvasCoords(e.clientX, e.clientY);
  if (G.state === 'cards') {
    const r = rerollButtonAt(x, y);
    if (r !== -1) { G.touchArmed = -1; rerollCard(r); return; }
    const i = cardAt(e);
    if (i === -1) return;
    // 터치는 실수 방지를 위해 한 번 누르면 선택, 한 번 더 누르면 확정
    if (IS_TOUCH && G.touchArmed !== i) {
      G.touchArmed = G.sel = i; Sfx.cardMove();
      if (Net.active) Net.send({ type: 'cardSelect', sel: i });
      return;
    }
    canvas.style.cursor = 'default'; pickCard(i);
    return;
  }
  if (G.state === 'vote') {
    if (coreClick(x, y)) return;
    const i = voteBoxAt(x, y);
    if (i !== -1) castVote(i);
    return;
  }
  if (G.state === 'title') {
    if (!G.menuPage && presenceClick(x, y)) return;
    menuClick(x, y); return;
  }
  if (G.state === 'matchOver') { matchOverClick(x, y); return; }
  if (zoomButtonAt(x, y)) { toggleZoom(); return; }
  const emote = emoteButtonAt(x, y);
  if (emote !== -1) sendEmote(emote);
});

window.addEventListener('keydown', e => {
  if (winterDialog.open) return;
  if (document.getElementById('p2p-modal').style.display === 'flex') return;
  if (typeof expOpen === 'function' && expOpen()) return;
  if (tankOpen()) { if (e.code === 'Escape') closeTank(); return; }
  if (profileOpen()) { if (e.code === 'Escape') closeProfile(); return; }
  if (hubOpen()) { if (e.code === 'Escape') closeHub(); return; }
  if (godOpen()) { if (e.code === 'Escape') closeGod(); return; }
  if (BLOCK_KEYS.has(e.code)) e.preventDefault();
  Sfx.init();
  const was = keys[e.code];
  keys[e.code] = true;
  if (!e.repeat && !was) onKeyDown(e.code);
});
window.addEventListener('keyup', e => {
  if (winterDialog.open) return;
  if (document.getElementById('p2p-modal').style.display === 'flex' || profileOpen() || tankOpen() || godOpen() || hubOpen()) return;
  if (BLOCK_KEYS.has(e.code)) e.preventDefault();
  keys[e.code] = false;
  onKeyUp(e.code);
});
window.addEventListener('blur', () => {
  releaseTouch();
  for (const k in keys) keys[k] = false;
  for (const p of players) if (p.charging && !isAi(p)) { p.charging = false; p.charge = 0; p.chargeT = 0; Sfx.chargeStop(); }
});

function isMyTurnControl(p) {
  if (isAi(p)) return false;
  if (!Net.active) return true;
  return p.id === Net.myId;
}

function getActiveControls(p) {
  return withTouch(p, getKeyControls(p));
}
function getKeyControls(p) {
  if (Net.active || (aiOn() && p.id === 0)) {
    return {
      left: keys['KeyA'] || keys['ArrowLeft'],
      right: keys['KeyD'] || keys['ArrowRight'],
      up: keys['KeyW'] || keys['ArrowUp'],
      down: keys['KeyS'] || keys['ArrowDown'],
      fireCode: ['Space', 'Enter']
    };
  }
  return {
    left: keys[p.keys.left],
    right: keys[p.keys.right],
    up: keys[p.keys.up],
    down: keys[p.keys.down],
    fireCode: [p.keys.fire]
  };
}

function onKeyDown(code) {
  if (code === 'KeyV' && G.state === 'aiming') { toggleZoom(); return; }
  const emoteKey = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[code];
  if (emoteKey !== undefined && emoteReady()) { sendEmote(emoteKey); return; }
  switch (G.state) {
    case 'title':
      menuKey(code);
      break;
    case 'aiming': {
      const p = players[G.turn];
      if (!p || !isMyTurnControl(p)) break;
      const ctrl = getActiveControls(p);
      if (G.ghost) {
        if (ctrl.fireCode.includes(code) && G.stateT > 0.5) ghostFire(p, Math.round(G.ghostX), G.ghostKind);
        break;
      }
      if (p.alive && ctrl.fireCode.includes(code) && !p.charging && G.stateT > 0.25) {
        p.charging = true; p.charge = 0; p.chargeT = 0; Sfx.chargeStart();
      }
      break;
    }
    case 'vote':
      voteKey(code);
      break;
    case 'cards': {
      if (G.stateT < 0.5) break;
      if (!humanCanPick()) break;
      const num = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[code];
      if (num !== undefined) { if (num < G.choices.length) pickCard(num); break; }
      if (code === 'KeyR') { rerollCard(G.sel); break; }
      if (code === 'ArrowLeft' || code === 'KeyA' || code === 'KeyJ') {
        G.sel = (G.sel + G.choices.length - 1) % G.choices.length; Sfx.cardMove();
        if (Net.active) Net.send({ type: 'cardSelect', sel: G.sel });
      } else if (code === 'ArrowRight' || code === 'KeyD' || code === 'KeyL') {
        G.sel = (G.sel + 1) % G.choices.length; Sfx.cardMove();
        if (Net.active) Net.send({ type: 'cardSelect', sel: G.sel });
      } else if (code === 'Space' || code === 'Enter' || code === 'KeyU' || code === 'Numpad0') {
        pickCard(G.sel);
      }
      break;
    }
    case 'matchOver':
      if (G.stateT > 1 && (code === 'Space' || code === 'Enter')) rematch();
      else if (G.stateT > 1 && code === 'Escape' && !Net.active) backToMenu();
      break;
  }
}
function onKeyUp(code) {
  if (G.state !== 'aiming') return;
  const p = players[G.turn];
  if (!p || !isMyTurnControl(p)) return;
  const ctrl = getActiveControls(p);
  if (p.charging && ctrl.fireCode.includes(code)) fire(p);
}

/* ============================ 업데이트 루프 ============================ */
function updateRemoteAimInterpolation(dt) {
  if (!Net.active || !Net.remoteTarget) return;
  const t = Net.remoteTarget;
  const p = players[t.id];
  if (!p || G.turn !== t.id) return;
  const k = 1 - Math.exp(-18 * dt);
  p.x = lerp(p.x, t.x, k);
  p.y = lerp(p.y, t.y, k);
  p.angle = lerp(p.angle, t.angle, k);
  p.fuel = t.fuel;
  p.charging = t.charging;
  p.charge = t.charge;
}

function updateActivePlayer(dt) {
  const p = players[G.turn]; if (!p) return;
  if (G.ghost) {
    if (isMyTurnControl(p)) updateGhostAim(p, getActiveControls(p), dt);
    return;
  }
  if (!p.alive) return;
  if (isAi(p)) { updateBot(p, dt); return; }
  if (!isMyTurnControl(p)) {
    updateRemoteAimInterpolation(dt);
    return;
  }

  const ctrl = getActiveControls(p);
  const up = ctrl.up ? 1 : 0, dn = ctrl.down ? 1 : 0;
  if (up || dn) p.angle = clamp(p.angle + (up - dn) * p.aimDir * AIM_SPEED * dt, 0, 180);
  const dir = (ctrl.right ? 1 : 0) - (ctrl.left ? 1 : 0);
  if (dir && p.fuel > 0 && !p.air) {
    const biome = BIOME_DEFS[G.biome] || BIOME_DEFS.grass;
    const want = Math.min(MOVE_SPEED * biome.speedMult * (p.stats.moveMul || 1) * dt, p.fuel);
    const moved = moveTankX(p, dir * want);
    p.fuel = Math.max(0, p.fuel - moved * biome.fuelMult);
    if (biome.slide && moved > 0) p.vx = dir * MOVE_SPEED * biome.speedMult;
  }
  if (p.charging) { p.chargeT += dt; p.charge = pingpong(p.chargeT); Sfx.chargeUpdate(p.charge); }

  if (Net.active) {
    Net.syncTimer += dt;
    if (Net.syncTimer > 0.18) {
      Net.syncTimer = 0;
      const rx = Math.round(p.x);
      const ry = Math.round(p.y);
      const ra = Math.round(p.angle);
      const rc = p.charging ? Math.round(p.charge) : -1;
      const sig = `${rx},${ry},${ra},${p.charging ? 1 : 0},${rc}`;
      if (sig !== Net.lastAimSent) {
        Net.lastAimSent = sig;
        Net.send({ type: 'aimSync', ...BattleSync.tag(), id: p.id, x: rx, y: ry, angle: ra, fuel: Math.round(p.fuel), charging: p.charging, charge: p.charge }, 0);
      }
    }
  }
}

function checkRoundOver() {
  const alivePlayers = players.filter(p => p.alive);
  if (G.mode === '2v2') {
    const team0Alive = alivePlayers.some(p => p.team === 0);
    const team1Alive = alivePlayers.some(p => p.team === 1);
    return !team0Alive || !team1Alive;
  }
  return alivePlayers.length <= 1;
}

function finishResolve() {
  if (Net.active && !Net.isHost) return;
  // 착탄 없이 빗나간 궤도 레이저는 돌려줌
  if (G.orbital) { G.orbital.laser = 1; G.orbital = null; }

  const finalFrame = Net.active ? BattleSync.snapshot() : null;
  if (checkRoundOver()) {
    if (Net.active && Net.isHost) {
      BattleSync.sendResult({ type: 'roundEndSync', ...BattleSync.tag(), finalFrame });
      BattleSync.next();
    }
    endRound();
  } else {
    const nextTurn = getNextTurn(G.turn);
    const seed = (Date.now() ^ ((Math.random() * 0xFFFFFFFF) >>> 0)) >>> 0;
    RNG.setSeed(seed);
    const wind = Math.round(rand(-MAX_WIND, MAX_WIND) * 10) / 10;
    if (Net.active && Net.isHost) {
      BattleSync.sendResult({
        type: 'turnStart', ...BattleSync.tag(),
        turn: nextTurn,
        turnCount: G.turnCount + (players[nextTurn].alive ? 1 : 0),
        wind,
        seed,
        barrels: G.barrels,
        finalFrame
      });
    }
    if (Net.active) BattleSync.next();
    beginTurn(nextTurn, wind, seed);
  }
}

function endRound() {
  // 방장과 참가자 모두 결과 화면에서 추가 공격이 발생하지 않게 한다.
  G.pending.length = G.shells.length = G.fields.length = G.events.length = 0;
  for (const barrel of G.barrels) barrel.fuse = 0;
  G.resultT = 0; G.banner = null; G.ghost = false;
  const alivePlayers = players.filter(p => p.alive);

  // 1. 무승부 처리 (전원 사망 시에도 모든 플레이어에게 카드 선택 기회 부여!)
  if (alivePlayers.length === 0) {
    G.winner = -1;
    G.cardQueue = players.map(p => p.id);
    G.comebackIds = [];
    G.cardLoser = G.cardQueue[0];
    setState('roundEnd');
    return;
  }

  // 2. 2:2 팀전 승리 처리
  if (G.mode === '2v2') {
    const winTeam = alivePlayers[0].team;
    const loseTeam = 1 - winTeam;
    G.teamScores[winTeam]++;
    G.winner = winTeam;
    const losers = players.filter(p => p.team === loseTeam);
    G.nextFirst = losers[0].id;
    queueLoserDraft(losers);
    setState('roundEnd');
    return;
  }

  // 3. 1:1 및 1:1:1:1 개인전 승리 처리
  const winner = alivePlayers[0].id;
  players[winner].score++;
  G.winner = winner;
  const losers = players.filter(p => p.id !== winner);
  G.nextFirst = losers[0].id;
  queueLoserDraft(losers);
  setState('roundEnd');
}

function openCards() {
  if (Net.active && !Net.isHost) return;
  G.cardLoser = G.cardQueue[0];
  G.comeback = G.comebackIds.includes(G.cardLoser);
  const offer = drawChoices(players[G.cardLoser], G.comeback);
  G.choices = offer.choices; G.deal = offer.deal; G.rerollFx = null;
  G.sel = 1; G.picked = -1; G.cardAdvanced = false; G.touchArmed = -1;
  if (Net.active && Net.isHost) {
    Net.send({ type: 'cardChoices', rerolls: players[G.cardLoser].rerolls, choices: G.choices, deal: G.deal, comeback: G.comeback, pity: G.pity, loser: G.cardLoser, queue: G.cardQueue }, 1);
  }
  setState('cards');
}

function pickCard(i, fromRemote = false) {
  if (G.state !== 'cards') return;
  if (Net.active && !fromRemote) {
    Net.send({ type: 'cardPick', index: i }, 1);
  }
  const p = players[G.cardLoser];
  if (G.exp && expNeedsSlot(G.choices[i])) {
    expReplace(G.choices[i], () => {
      setState('cards');
      pickCard(i);
    }, () => setState('cards'), () => {
      G.cardQueue.shift();
      if (G.cardQueue.length) openCards();
      else expAfterPick();
    });
    return;
  }
  const prevSynCount = p.stats.synergies.length;
  p.cards.push(G.choices[i]);
  if (G.choices[i] === 'void' && p.voidRound === undefined) p.voidRound = G.round + 1; // 공백: 먹은 다음 라운드부터 2라운드마다 사용 가능
  if (G.deal && G.deal.index === i) p.deals.push(G.deal.cost);
  p.stats = buildStats(p);
  G.picked = i; G.sel = i;
  const gotId = G.choices[i];
  if (p.id === myPlayerId() && !isAi(p)) {
    unlockCodex(gotId);
    MStat.picked.push(gotId);
    if (countCards(p)[gotId] === MAX_STACK) { addStat('stars'); trackEvent(p, 'stars'); }
    if (rarityOf(gotId) === 'legend') { addStat('legends'); trackEvent(p, 'legends'); }
  }
  if (countCards(p)[gotId] === MAX_STACK) {
    Sfx.victory();
    const star = star3Of(gotId);
    G.star3Fx = { id: gotId, at: G.time, who: p.name, text: star ? star.text : `${CARD_DEFS[gotId].name} Lv.3 MAX` };
  } else if (p.stats.synergies.length > prevSynCount) {
    const newSyn = p.stats.synergies[p.stats.synergies.length - 1];
    Sfx.synergy();
    showBanner(`${newSyn.icon} 시너지 각성!`, `${p.name}: [${newSyn.name}] ${newSyn.desc}`, newSyn.color, 2.2);
  } else if (rarityOf(G.choices[i]) === 'legend') {
    Sfx.victory();
  } else {
    Sfx.cardPick();
  }
  setState('cardPicked');
}

const KO_GRACE = 2;
function update(raw, elapsed = raw) {
  updateFxLoad();
  if (typeof DevGuard !== 'undefined' && DevGuard.locked) return; // 개발자 도구 감지 중에는 게임 정지
  if (G.challenge) challengeTick();
  G.slowmo = Math.max(0, G.slowmo - raw);
  if (G.nukeFx) { G.nukeFx.t += raw; if (G.nukeFx.t >= G.nukeFx.dur) G.nukeFx = null; }
  G.timeScale = G.slowmo > 0 ? 0.25 : (G.state === 'roundEnd' && G.stateT < 1.2) ? 0.5 : 1;
  const dt = raw * G.timeScale;
  G.stateT += raw;
  // 조준 중 사망(서든데스·독·지뢰)하거나 승패가 정해지면 결과 처리 단계로 전환
  if (G.state === 'aiming' && ((!players[G.turn].alive && !G.ghost) || checkRoundOver())) {
    G.ghost = false;
    Sfx.chargeStop();
    players[G.turn].charging = false;
    G.resolveT = 0; G.settleT = 0;
    setState('resolving');
  }
  // 슬로모션과 프레임 보정에 관계없이 마지막 격파 후 최대 2초만 기다린다.
  if (G.state === 'resolving' && checkRoundOver()) {
    G.koWait += elapsed;
    if (G.koWait > KO_GRACE + 1e-9 && (!Net.active || Net.isHost)) {
      finishResolve();
      return;
    }
  }
  if (G.state === 'aiming') updateActivePlayer(dt);
  updateWindStreaks(dt);
  updateBadge(raw);
  updateFx(dt);
  if (G.cutin) { G.cutin.t += raw; if (G.cutin.t >= G.cutin.dur) G.cutin = null; }
  updateCamera(raw);
  G.satT += dt;
  updateBarrels(dt);
  updateFields(dt);
  updateParticles(dt);
  for (const ev of G.events) if (ev.update) ev.update(dt);
  for (const p of players) updateTank(p, dt);
  G.shake *= Math.exp(-9 * raw); if (G.shake < 0.2) G.shake = 0;
  G.screenFlash *= Math.exp(-7 * raw);
  if (G.banner) { G.banner.t += raw; if (G.banner.t > G.banner.dur) G.banner = null; }

  switch (G.state) {
    case 'resolving': {
      G.resolveT += dt;
      for (let i = G.pending.length - 1; i >= 0; i--) {
        const q = G.pending[i]; q.t -= dt;
        if (q.t <= 0) {
          G.pending.splice(i, 1);
          if (q.custom) {
            const c = q.custom;
            G.shells.push(makeShell(q.owner, c.x, skyDrop(c.y), c.vx, c.vy, { damage: c.damage, radius: c.radius, child: true, r: c.r || 3.5, icon: c.icon, iconSize: c.size, hops: (c.hops || 0) + (G.rule === 'bouncy' ? 1 : 0) }));
          } else if (q.chainBoom) {
            const cb = q.chainBoom;
            explode({ x: cb.x, y: cb.y !== undefined ? cb.y : Terrain.h(cb.x), radius: cb.radius, damage: cb.damage, noCarve: cb.noCarve }, q.owner);
          } else if (q.owner.alive) {
            spawnShell(q.owner, q.angle, q.power, Object.assign({ isDrawNuke: q.isDrawNuke, isMisfire: q.isMisfire }, q.volley ? { volley: q.volley } : null));
          }
        }
      }
      const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
      for (let i = 0; i < n; i++) updateShells(h);
      const busy = G.pending.length || G.shells.length || G.fields.length || G.barrels.some(b => b.fuse > 0) || !tanksSettled();
      G.settleT = busy ? 0 : G.settleT + dt;
      const ended = checkRoundOver();
      if (ended ? !busy || G.koWait >= KO_GRACE - 1e-9 : G.settleT > 0.7 || G.resolveT > 16) finishResolve();
      break;
    }
    case 'roundEnd':
      // 결정타·핵폭발 연출이 끝난 뒤부터 승리 화면 시간을 잰다
      if (G.slowmo <= 0 && !G.nukeFx && kcUpdate(raw)) break; // 킬캠 재생 중
      if (G.slowmo <= 0 && !G.nukeFx) {
        if (G.resultT === 0) Sfx.victory();
        G.resultT += raw;
      }
      if (G.resultT > 3.2) {
        if (G.exp) { expRoundOver(); break; } // 원정 모드: 매치 종료 대신 원정 진행
        if (G.winner !== -1) {
          const isMatchEnd = G.mode === '2v2'
            ? G.teamScores[G.winner] >= WINS_TO_MATCH
            : players[G.winner].score >= WINS_TO_MATCH;
          if (isMatchEnd) {
            setState('matchOver');
            Sfx.victory();
            break;
          }
        }
        // 클래식 모드: 카드 없이 바로 다음 라운드 (참가자는 호스트 신호 대기)
        if (G.classic) { G.cardQueue = []; if (!Net.active || Net.isHost) startRound(); break; }
        // 무승부(G.winner === -1)이거나 매치가 아직 안 끝났으면 카드 선택창 오픈!
        openCards();
      }
      break;
    case 'vote':
      updateVote();
      break;
    case 'cards':
      if (aiOn() && G.cardLoser === AI_ID && G.stateT > 1.7) pickCard(botCardChoice());
      break;
    case 'cardPicked':
      if (G.stateT > (G.star3Fx ? STAR3_FX_TIME : 0.95) && !G.cardAdvanced) {
        G.cardAdvanced = true;
        if (Net.active && !Net.isHost) break; // 참가자는 호스트의 다음 신호를 대기
        G.cardQueue.shift();
        if (G.cardQueue.length > 0) {
          openCards();
        } else if (G.exp) {
          expAfterPick();
        } else {
          startRound();
        }
      }
      break;
  }
}

/* ============================ 렌더링 ============================ */
function makeBackground(biomeKey = 'grass') {
  const b = BIOME_DEFS[biomeKey] || BIOME_DEFS.grass;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, b.sky[0]); g.addColorStop(0.35, b.sky[1]); g.addColorStop(0.7, b.sky[2]); g.addColorStop(1, b.sky[3]);
  x.fillStyle = g; x.fillRect(0, 0, W, H);

  if (biomeKey === 'grass') {
    for (let i = 0; i < 200; i++) { x.fillStyle = `rgba(255,255,255,${fxRand(0.2, 0.9)})`; x.fillRect(fxRand(0, W), fxRand(0, H * 0.55), fxRand(1, 2.2), fxRand(1, 2.2)); }
    const mg = x.createRadialGradient(1300, 190, 4, 1300, 190, 70);
    mg.addColorStop(0, '#fff8e1'); mg.addColorStop(0.5, 'rgba(255,248,225,0.9)'); mg.addColorStop(1, 'rgba(255,248,225,0)');
    x.fillStyle = mg; x.beginPath(); x.arc(1300, 190, 70, 0, TAU); x.fill();
  } else if (biomeKey === 'desert') {
    const sg = x.createRadialGradient(320, 210, 10, 320, 210, 150);
    sg.addColorStop(0, '#fffde7'); sg.addColorStop(0.35, 'rgba(255,224,130,0.95)'); sg.addColorStop(1, 'rgba(255,160,0,0)');
    x.fillStyle = sg; x.beginPath(); x.arc(320, 210, 150, 0, TAU); x.fill();
    const pyr = (px, py, pw, ph, col) => {
      x.fillStyle = col; x.beginPath(); x.moveTo(px - pw / 2, py); x.lineTo(px, py - ph); x.lineTo(px + pw / 2, py); x.closePath(); x.fill();
    };
    pyr(460, H * 0.65, 260, 165, 'rgba(92,32,6,0.65)');
    pyr(630, H * 0.66, 180, 115, 'rgba(70,22,4,0.75)');
    pyr(1180, H * 0.65, 220, 140, 'rgba(92,32,6,0.6)');
  } else if (biomeKey === 'tundra') {
    for (let i = 0; i < 180; i++) { x.fillStyle = `rgba(220,245,255,${fxRand(0.3, 0.95)})`; x.fillRect(fxRand(0, W), fxRand(0, H * 0.5), fxRand(1, 2.4), fxRand(1, 2.4)); }
    const ag = x.createLinearGradient(0, 110, 0, 340);
    ag.addColorStop(0, 'rgba(0,255,180,0)'); ag.addColorStop(0.5, 'rgba(100,255,218,0.24)'); ag.addColorStop(1, 'rgba(64,196,255,0)');
    x.fillStyle = ag;
    x.beginPath(); x.moveTo(0, 240);
    for (let i = 0; i <= W; i += 20) x.lineTo(i, 210 + 45 * Math.sin(i / 180) + 25 * Math.cos(i / 75));
    x.lineTo(W, 340); x.lineTo(0, 340); x.closePath(); x.fill();
  } else if (biomeKey === 'swamp') {
    const mg = x.createRadialGradient(1220, 200, 8, 1220, 200, 115);
    mg.addColorStop(0, '#f1f8e9'); mg.addColorStop(0.45, 'rgba(197,225,165,0.85)'); mg.addColorStop(1, 'rgba(139,195,74,0)');
    x.fillStyle = mg; x.beginPath(); x.arc(1220, 200, 115, 0, TAU); x.fill();
    for (let i = 0; i < 65; i++) {
      x.fillStyle = `rgba(178,255,89,${fxRand(0.25, 0.85)})`;
      x.beginPath(); x.arc(fxRand(0, W), fxRand(220, H * 0.72), fxRand(1.5, 3.2), 0, TAU); x.fill();
    }
  } else if (EXP_ART[biomeKey]) EXP_ART[biomeKey](x, b);

  const layer = (base, amp, col, sharp = false) => {
    x.fillStyle = col; x.beginPath(); x.moveTo(0, H);
    const ph = fxRand(0, 9);
    for (let i = 0; i <= W; i += 8) {
      const wave = sharp
        ? Math.abs(Math.sin(i / 130 + ph)) * amp * 1.4 + Math.abs(Math.cos(i / 48 + ph)) * amp * 0.5
        : amp * Math.sin(i / 150 + ph) + amp * 0.5 * Math.sin(i / 53 + ph * 2);
      x.lineTo(i, base + (sharp ? -wave : wave));
    }
    x.lineTo(W, H); x.closePath(); x.fill();
  };
  layer(H * 0.62, 46, b.mtn[0], biomeKey === 'tundra' || !!b.sharp);
  layer(H * 0.70, 34, b.mtn[1], biomeKey === 'tundra' || !!b.sharp);
  return c;
}
let BG = null;

// 장갑 카드를 가진 탱크는 방어막이 보임
function drawArmorPlate(p) {
  if (!p.alive || !p.stats.armor || p.stats.angel) return;
  const s = p.stats.tankScale, lv = Math.min(5, p.stats.armor);
  ctx.save();
  ctx.translate(p.x, p.y - 17 * s);
  ctx.globalAlpha = 0.45 + 0.1 * Math.sin(G.time * 3);
  ctx.strokeStyle = '#b3e5fc'; ctx.lineWidth = 1.5 + lv * 0.8;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = -2; i <= 2; i++) {
      const a = (side > 0 ? 0 : Math.PI) + i * 0.36;
      ctx.lineTo(Math.cos(a) * 37 * s, Math.sin(a) * 31 * s);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawTank(p) {
  if (p.lineHide && !p.alive && !p._half) return; // 「선」에 잘린 탱크는 잔해 대신 두 동강 연출만
  const s = p.stats.tankScale, tl = tankTilt(p), alive = p.alive, flash = p.hitFlash > 0;
  const base = alive ? p.color : '#3c3c3c';
  const hi = flash ? '#ffffff' : shade(base, 0.4), mid = flash ? '#f2f2f2' : base;
  const lo = flash ? '#cfcfcf' : shade(base, -0.4), dk = flash ? '#bdbdbd' : shade(base, -0.65);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(tl);
  ctx.scale(s, s);
  ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 3, 27, 4, 0, 0, TAU); ctx.fill();
  if (alive && p.cos?.clan?.lv>=5) {
    const side = p.side===1 ? -1 : 1;
    ctx.save();ctx.scale(side,1);
    ctx.fillStyle='#dbedff';ctx.fillRect(18,-39,1.6,32);
    ctx.fillStyle=['#ef455e','#ff9438','#ffd449','#33d79e','#19bcdf','#4564f5','#994cfa','#eb50c3'][+p.cos.clan.badge[1]];
    ctx.beginPath();ctx.moveTo(20,-39);ctx.lineTo(39,-33);ctx.lineTo(20,-26);ctx.fill();
    ctx.fillStyle='#fff';ctx.fillRect(22,-35,4,4);ctx.restore();
  }
  if (alive && p.cos) drawTankFx(p.cos, p.color, p.side);

  ctx.save();
  ctx.translate(0, -PIVOT_Y);
  const aw = aimRad(p);
  ctx.rotate(-aw - tl);
  if (Math.cos(aw) < 0) ctx.scale(1, -1);
  const rc = -p.recoil * 8, BL = BARREL_LEN;
  ctx.fillStyle = '#43464e'; ctx.fillRect(2 + rc, -3.6, BL - 2, 7.2);
  if (alive && p.cos) drawBarrelFx(p.cos.barrel, rc, BL);
  ctx.fillStyle = 'rgba(255,255,255,0.28)'; ctx.fillRect(4 + rc, -2.9, BL - 16, 1.2);
  ctx.fillStyle = '#2b2d34'; rr(BL - 11 + rc, -5.8, 13, 11.6, 2); ctx.fill();
  ctx.fillStyle = '#0c0d11'; ctx.fillRect(BL - 8 + rc, -5.8, 1.7, 11.6); ctx.fillRect(BL - 4.5 + rc, -5.8, 1.7, 11.6);
  ctx.fillStyle = '#585c66'; ctx.fillRect(0, -4.8, 6, 9.6);
  ctx.restore();

  ctx.fillStyle = '#25272e'; rr(-24, -12.5, 48, 14, 6.5); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) {
    const tx = ((((i * 5.4 + p.tread) % 48.6) + 48.6) % 48.6) - 24.3;
    ctx.beginPath(); ctx.moveTo(tx, -12.2); ctx.lineTo(tx, -10.2); ctx.moveTo(tx, 0); ctx.lineTo(tx, 1.6); ctx.stroke();
  }
  for (const wx of [-19.5, -10, 0, 10, 19.5]) {
    const wr = Math.abs(wx) > 15 ? 4.9 : 4;
    ctx.save(); ctx.translate(wx, -5.5); ctx.rotate(p.wheel);
    ctx.fillStyle = '#2a2c33'; ctx.beginPath(); ctx.arc(0, 0, wr, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#7a7e8a'; ctx.lineWidth = 1.1; ctx.stroke();
    ctx.fillStyle = '#c3c6d0'; ctx.beginPath(); ctx.arc(0, 0, 1.1, 0, TAU); ctx.fill();
    ctx.restore();
  }

  if (alive && p.cos) drawWheelFx(p.cos.wheel, p);

  ctx.save(); ctx.scale(p.side, 1);
  ctx.fillStyle = mid; ctx.beginPath();
  ctx.moveTo(-21, -9); ctx.lineTo(-17, -19); ctx.lineTo(13, -19); ctx.lineTo(23, -11.5); ctx.lineTo(22, -8.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = dk; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(13, -19); ctx.lineTo(22, -9); ctx.moveTo(-17, -19); ctx.lineTo(-17.5, -9); ctx.stroke();
  ctx.fillStyle = lo; rr(-21, -13, 41, 3.4, 1.5); ctx.fill();
  ctx.fillStyle = hi; ctx.fillRect(-17, -18.5, 29, 2);
  ctx.fillStyle = mid; ctx.beginPath();
  ctx.moveTo(-12, -18.5); ctx.quadraticCurveTo(-12, -31, -3, -31); ctx.lineTo(5, -31); ctx.quadraticCurveTo(13, -31, 14, -18.5); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = dk; ctx.lineWidth = 1.2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.ellipse(-3.5, -27.2, 6, 2.1, -0.25, 0, TAU); ctx.fill();
  ctx.fillStyle = lo; rr(-8, -33.4, 9, 3.4, 1.6); ctx.fill();
  if (alive) { ctx.strokeStyle = '#c8ccd6'; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.moveTo(-10, -29); ctx.lineTo(-14, -46); ctx.stroke(); }
  if (alive && p.cos) { drawPaint(p.cos.paint, p.color); drawEmblem(p.cos.emblem, p.side); drawEyes(p.cos.eyes, p.side); drawHat(p.cos.hat); }
  ctx.restore();
  if (alive && p.cos) drawPet(p.cos.pet, p.side);
  ctx.restore();

  // 탱크 머리 위 이름표 (4인전에서 식별 용이)
  if (players.length > 2 && alive && !p.preview) {
    ctx.save();
    ctx.font = `bold 13px ${FONT}`; ctx.textAlign = 'center';
    const teamTag = G.mode === '2v2' ? (p.team === 0 ? '[블루] ' : '[레드] ') : '';
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillText(teamTag + p.name, p.x + 1, p.y - 44 * s + 1);
    ctx.fillStyle = p.color;
    ctx.fillText(teamTag + p.name, p.x, p.y - 44 * s);
    ctx.restore();
  }
}

function drawProtractorHUD(p) {
  const s = p.stats.tankScale, tl = tankTilt(p);
  const cx = p.x + PIVOT_Y * s * Math.sin(tl);
  const cy = p.y - PIVOT_Y * s * Math.cos(tl);
  const R = 74;
  const aw = aimRad(p);

  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = 'rgba(10, 14, 32, 0.45)';
  ctx.beginPath(); ctx.arc(0, 0, R, Math.PI, 0); ctx.closePath(); ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, R, Math.PI, 0); ctx.stroke();
  for (let deg = 0; deg <= 180; deg += 15) {
    const r = deg * Math.PI / 180;
    const major = deg % 45 === 0;
    const r0 = major ? R - 10 : R - 5;
    ctx.strokeStyle = major ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(Math.cos(r) * r0, -Math.sin(r) * r0);
    ctx.lineTo(Math.cos(r) * R, -Math.sin(r) * R);
    ctx.stroke();
  }

  if (p.lastShotAngle !== null) {
    const ga = p.lastShotAngle * Math.PI / 180;
    const gr = R * (0.3 + 0.7 * (p.lastShotPower / 100));
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ga) * R, -Math.sin(ga) * R); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath(); ctx.arc(Math.cos(ga) * gr, -Math.sin(ga) * gr, 4, 0, TAU); ctx.fill();
    ctx.restore();
  }

  const baseAng = p.side === 1 ? 0 : -Math.PI;
  const curAng = -aw;
  ctx.fillStyle = p.side === 1 ? 'rgba(79, 195, 247, 0.22)' : 'rgba(255, 138, 101, 0.22)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, R, Math.min(baseAng, curAng), Math.max(baseAng, curAng));
  ctx.closePath(); ctx.fill();

  const pw = p.charging ? p.charge : p.power;
  const pRad = R * (0.25 + 0.75 * (pw / 100));
  ctx.strokeStyle = p.color; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(aw) * R, -Math.sin(aw) * R); ctx.stroke();

  if (p.charging) {
    ctx.strokeStyle = pw > 75 ? '#ef5350' : (pw > 40 ? '#ffee58' : '#66bb6a');
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, pRad, Math.PI, 0); ctx.stroke();
  }

  ctx.fillStyle = 'rgba(5, 8, 22, 0.82)';
  rr(-44, -R - 30, 88, 22, 6); ctx.fill();
  ctx.strokeStyle = p.color; ctx.lineWidth = 1.5;
  rr(-44, -R - 30, 88, 22, 6); ctx.stroke();
  ctx.font = `bold 12px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillText(`${Math.round(p.angle)}° · ${Math.round(pw)}%`, 0, -R - 15);

  ctx.restore();

  const fr = clamp(p.fuel / p.stats.maxFuel, 0, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; rr(p.x - 26, p.y + 9, 52, 7, 3.5); ctx.fill();
  ctx.fillStyle = fr > 0.25 ? '#ffd54f' : '#ff7043';
  if (fr > 0.01) { rr(p.x - 26, p.y + 9, 52 * fr, 7, 3.5); ctx.fill(); }
  ctx.font = `10px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('FUEL', p.x, p.y + 26);

  if (isMyTurnControl(p)) {
    const pts = computeGuide(p);
    pts.forEach((q, i) => {
      ctx.globalAlpha = 1 - i / (pts.length + 4) * 0.7;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q.x, q.y, 2.7, 0, TAU); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }
}

function drawSkyGimmicks() {
  for (let i = 0; i < G.portals.length; i++) {
    const pt = G.portals[i];
    ctx.save();
    ctx.translate(pt.x, pt.y);
    ctx.rotate(G.time * (i === 0 ? 3 : -3));
    ctx.strokeStyle = pt.color; ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.beginPath(); ctx.arc(0, 0, pt.r, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = i === 0 ? 'rgba(0, 229, 255, 0.18)' : 'rgba(255, 64, 129, 0.18)';
    ctx.beginPath(); ctx.arc(0, 0, pt.r - 4, 0, TAU); ctx.fill();
    ctx.restore();
  }
  for (const cr of G.crates) {
    const by = cr.y + Math.sin(G.time * 3 + cr.bob) * 6;
    const col = cr.type === 'power' ? '#ffd54f' : cr.type === 'mega' ? '#ff7043' : '#69f0ae';
    const icon = cr.type === 'power' ? '⚡' : cr.type === 'mega' ? '💣' : '💥';
    ctx.save();
    ctx.translate(cr.x, by);
    ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-16, -24); ctx.lineTo(-10, -10); ctx.moveTo(16, -24); ctx.lineTo(10, -10); ctx.stroke();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, -24, 18, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#263238'; rr(-14, -12, 28, 24, 5); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 2; rr(-14, -12, 28, 24, 5); ctx.stroke();
    ctx.font = `bold 15px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.fillText(icon, 0, 5);
    ctx.restore();
  }
}

let poisonCache = null, poisonSig = '';
function drawPoisons() {
  const n = G.poisons.length;
  if (!n) return;
  ctx.save();
  if (n <= 12) { // 적을 땐 선명하게 그린다
    for (const pz of G.poisons) {
      ctx.fillStyle = 'rgba(118, 255, 3, 0.22)';
      ctx.beginPath(); ctx.arc(pz.x, pz.y, pz.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(118, 255, 3, 0.55)'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
      ctx.beginPath(); ctx.arc(pz.x, pz.y, pz.r, 0, TAU); ctx.stroke();
    }
    ctx.restore(); return;
  }
  // 독구름이 수십~수백 개 쌓이면: 1/4 해상도 캐시 한 장에 합쳐 그리고, 바뀔 때만 다시 만든다
  let sig = n + ':';
  for (const pz of G.poisons) sig += (pz.x | 0) + ',' + (pz.y | 0) + ',' + (pz.r | 0) + ';';
  if (sig !== poisonSig || (poisonCache && poisonCache.width !== Math.ceil(WW / 4))) {
    poisonSig = sig;
    if (!poisonCache || poisonCache.width !== Math.ceil(WW / 4)) { poisonCache = document.createElement('canvas'); poisonCache.width = Math.ceil(WW / 4); poisonCache.height = Math.ceil(H / 4); }
    const pc = poisonCache.getContext('2d');
    pc.clearRect(0, 0, poisonCache.width, poisonCache.height);
    pc.beginPath();
    for (const pz of G.poisons) { pc.moveTo(pz.x / 4 + pz.r / 4, pz.y / 4); pc.arc(pz.x / 4, pz.y / 4, pz.r / 4, 0, TAU); }
    pc.fillStyle = 'rgba(118, 255, 3, 0.3)'; pc.fill();
  }
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(poisonCache, 0, 0, poisonCache.width * 4, poisonCache.height * 4);
  ctx.restore();
}

function drawField(f) {
  if (LEGEND_FIELDS[f.type]) { if (f.t >= 0) LEGEND_FIELDS[f.type].draw(f); return; }
  if (f.type === 'critter') {
    if (f.t < 0) return;
    ctx.save();
    ctx.translate(f.x, f.y - Math.abs(Math.sin(f.t * 16)) * (f.straight ? 0 : 4));
    if (f.straight) ctx.rotate(f.t * 12 * f.dir); else ctx.scale(-f.dir, 1);
    ctx.font = `${f.size || 24}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.fillText(f.icon, 0, 0);
    ctx.restore();
    return;
  }
  if (f.type === 'healbox') {
    ctx.save();
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.font = `30px ${FONT}`; ctx.fillText('🪂', f.x, f.y - 24);
    ctx.fillText('💚', f.x, f.y + 6);
    ctx.restore();
    return;
  }
  const k = Math.min(1, f.t / 0.3) * Math.min(1, (f.life - f.t) / 0.35), R = 64 * k;
  ctx.save();
  ctx.strokeStyle = 'rgba(190,150,255,0.25)'; ctx.lineWidth = 2; ctx.setLineDash([8, 10]);
  ctx.beginPath(); ctx.arc(f.x, f.y, f.R * k, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = i === 1 ? 'rgba(128,222,234,0.75)' : 'rgba(200,160,255,0.75)'; ctx.lineWidth = 3 - i * 0.6;
    const a0 = f.rot * (i % 2 ? -1 : 1) * (1 + i * 0.3) + i * 2;
    ctx.beginPath(); ctx.arc(f.x, f.y, R * (1.15 + i * 0.28), a0, a0 + 2.2); ctx.stroke();
  }
  ctx.fillStyle = '#05010c'; ctx.beginPath(); ctx.arc(f.x, f.y, R * 0.7, 0, TAU); ctx.fill();
  ctx.restore();
}

// 한라봉: 크고 둥근 귤, 위쪽에 볼록한 꼭지와 작은 잎
function drawHallabong(size) {
  const R = size * 0.4;
  ctx.fillStyle = '#ef6c00';
  ctx.beginPath(); ctx.ellipse(0, -R * 0.98, R * 0.36, R * 0.3, 0, 0, TAU); ctx.fill();
  const g = ctx.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.1, 0, 0, R * 1.05);
  g.addColorStop(0, '#ffd54f'); g.addColorStop(0.55, '#ffa000'); g.addColorStop(1, '#e65100');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(140,60,0,0.35)';
  for (let i = 0; i < 9; i++) { const a = i * 2.4, d = R * (0.25 + 0.6 * ((i * 37) % 10) / 10); ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d + R * 0.05, R * 0.05, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#7cb342'; ctx.beginPath(); ctx.ellipse(R * 0.28, -R * 1.18, R * 0.3, R * 0.13, -0.5, 0, TAU); ctx.fill();
  ctx.fillStyle = '#4e342e'; ctx.fillRect(-R * 0.05, -R * 1.22, R * 0.1, R * 0.16);
}

function drawShell(s) {
  ctx.save();
  if (s.sawing) {
    ctx.translate(s.x, s.y);
    ctx.translate(0, -8);
    ctx.rotate(G.time * 28 * s.sawDir);
    ctx.fillStyle = '#eceff1';
    ctx.beginPath();
    for (let i = 0; i < 24; i++) { const rad = i % 2 ? 14 : 21, a = i * TAU / 24; ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#455a64'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill();
    ctx.restore();
    return;
  }
  if (!s.child && !s.icon && !s.isLava && drawShellSkin(s)) { ctx.restore(); return; }
  if (!s.child && !s.icon) drawGiantShell(s);
  ctx.fillStyle = s.isLava ? '#ff3d00' : (s.child ? '#ffd180' : '#ffffff');
  ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU);
  if (!s.iconSize) { ctx.fill(); ctx.strokeStyle = s.owner.color; ctx.lineWidth = 2; ctx.stroke(); }
  if (s.icon) {
    // 큰 아이콘(고래·망치)은 빙글빙글 돌지 않고 흔들리기만 함
    ctx.translate(s.x, s.y); ctx.rotate(s.iconSize ? Math.sin(s.age * 7) * 0.2 : s.age * 8);
    if (s.icon === '🍊' && s.iconSize >= 60) { drawHallabong(s.iconSize); ctx.restore(); return; }
    ctx.fillStyle = '#fff';
    // 거대화 등으로 커진 포탄은 아이콘도 같이 커짐
    const grow = s.child ? 1 : clamp(s.owner.stats.shellSize, 1, 2.4);
    ctx.font = `${Math.round((s.iconSize || 24) * grow)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    ctx.fillText(s.icon, 0, 0);
    ctx.restore();
    return;
  }
  if (s.drilling) {
    ctx.translate(s.x, s.y); ctx.rotate(Math.atan2(s.dy, s.dx));
    ctx.fillStyle = '#cfd8dc'; ctx.beginPath(); ctx.moveTo(s.r + 9, 0); ctx.lineTo(-2, -s.r - 2); ctx.lineTo(-2, s.r + 2); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// 배경과 날씨는 화면 기준, 나머지는 카메라를 적용한 월드 기준
function drawParticleList(particles, bounds = null) {
  for (const p of particles) {
    if (bounds && p.kind !== 'emoji') {
      // 불꽃의 꼬리와 안티앨리어싱까지 포함한 넉넉한 경계. 화면에 닿는 것은 모두 그린다.
      const tailX = p.kind === 'spark' ? p.x - p.vx * 0.04 : p.x;
      const tailY = p.kind === 'spark' ? p.y - p.vy * 0.04 : p.y;
      const pad = p.size * 2 + bounds.pad;
      if (Math.max(p.x, tailX) + pad < bounds.left || Math.min(p.x, tailX) - pad > bounds.right ||
          Math.max(p.y, tailY) + pad < bounds.top || Math.min(p.y, tailY) - pad > bounds.bottom) continue;
    }
    const k = clamp(p.life / p.max, 0, 1);
    if (p.kind === 'spark') {
      ctx.globalAlpha = k; ctx.strokeStyle = p.color; ctx.lineWidth = p.size;
      ctx.beginPath(); ctx.moveTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04); ctx.lineTo(p.x, p.y); ctx.stroke();
    } else if (p.kind === 'smoke' || p.kind === 'dust') {
      ctx.globalAlpha = k * 0.45; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
    } else if (p.kind === 'emoji') {
      ctx.globalAlpha = Math.min(1, k * 2); ctx.font = `${Math.round(p.size * 3)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(p.ch, p.x, p.y); ctx.textBaseline = 'alphabetic';
    } else if (p.kind === 'debris') {
      ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = p.color; ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    } else {
      ctx.globalAlpha = k; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * k), 0, TAU); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawWorld() {
  ctx.drawImage(BG, 0, 0);
  if (G.biome === 'tundra') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 45; i++) {
      const sx = ((i * 197 + G.time * (35 + G.wind * 12)) % (W + 40) + (W + 40)) % (W + 40) - 20;
      const sy = (i * 131 + G.time * (48 + (i % 5) * 9)) % (H - 80);
      ctx.beginPath(); ctx.arc(sx, sy, 2 + (i % 3), 0, TAU); ctx.fill();
    }
  } else if (G.biome === 'desert') {
    ctx.fillStyle = 'rgba(255,213,128,0.12)';
    ctx.fillRect(0, 115, W, H - 115);
  } else if (G.biome === 'swamp') {
    ctx.fillStyle = 'rgba(118,255,3,0.08)';
    ctx.fillRect(0, H * 0.55, W, H * 0.45);
  } else if (EXP_FG[G.biome]) EXP_FG[G.biome]();
  drawLegendDim();
  drawDoomClock();
  ctx.save();
  applyCamera();
  // 카메라뿐 아니라 화면 흔들림까지 포함한 실제 화면 영역.
  const matrix = ctx.getTransform();
  const bounds = { left: -matrix.e / matrix.a, right: (W - matrix.e) / matrix.a,
    top: -matrix.f / matrix.d, bottom: (H - matrix.f) / matrix.d, pad: 3 / Math.min(matrix.a, matrix.d) };
  ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const s of G.streaks) { ctx.moveTo(s.x, s.y); ctx.lineTo(s.x + Math.sign(G.wind || 1) * s.l, s.y); }
  ctx.stroke();

  drawSkyGimmicks();
  Terrain.flushCuts();
  ctx.drawImage(Terrain.cv, 0, 0);
  drawArena();
  drawPoisons();
  drawBarrels();
  drawSatellite();
  for (const p of players) { drawTank(p); drawDecor(p); drawAngelAura(p); drawArmorPlate(p); drawStickers(p); }
  for (const f of G.fields) drawField(f);
  drawSmokes();
  drawClocks();
  drawFx();
  for (const ev of G.events) if (ev.draw) ev.draw(ctx);
  if (G.state === 'aiming') {
    const p = players[G.turn];
    if (G.ghost) { if (isMyTurnControl(p)) drawGhostHUD(p); }
    else if (p && p.alive) { drawProtractorHUD(p); drawPerfectGauge(p); }
  }
  for (const s of G.shells) {
    // 화면 밖 오라/일반 자탄만 건너뛴다. 특수 대형 아이콘은 기존대로 렌더링.
    const pad = Math.max((s.r + 3) * 3.84, 45 + s.r * 1.4) + bounds.pad;
    const outside = s.x + pad < bounds.left || s.x - pad > bounds.right || s.y + pad < bounds.top || s.y - pad > bounds.bottom;
    if (!outside) drawAwakenAura(s);
    if (!outside || !s.child || s.icon || s.sawing || s.drilling) drawShell(s);
  }
  drawChatBubbles();

  for (const l of G.lightnings) {
    ctx.save();
    ctx.globalAlpha = 1 - (l.t / l.life);
    ctx.strokeStyle = '#00e5ff'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(l.x0, l.y0);
    for (let k = 1; k <= 5; k++) {
      ctx.lineTo(lerp(l.x0, l.x1, k / 6) + fxRand(-22, 22), lerp(l.y0, l.y1, k / 6) + fxRand(-22, 22));
    }
    ctx.lineTo(l.x1, l.y1); ctx.stroke();
    ctx.restore();
  }

  ctx.globalCompositeOperation = 'lighter';
  for (const f of G.flashes) {
    const k = f.t / f.life, rad = f.r * (0.45 + 0.55 * k);
    ctx.fillStyle = `rgba(255,230,170,${0.6 * (1 - k)})`;
    ctx.beginPath(); ctx.arc(f.x, f.y, rad, 0, TAU); ctx.fill();
  }
  for (const r of G.rings) {
    const k = r.t / r.life;
    ctx.strokeStyle = `rgba(${r.color || '255,200,120'},${0.7 * (1 - k)})`; ctx.lineWidth = 5 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.max * (0.2 + 0.8 * k), 0, TAU); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';

  drawParticleList(G.particles, bounds);
  ctx.textAlign = 'center'; ctx.font = `bold ${Math.round(24 * textBoost())}px ${FONT}`;
  for (const f of G.floaters) {
    ctx.globalAlpha = 1 - (f.t / f.life) ** 2; ctx.fillStyle = '#000'; ctx.fillText(f.text, f.x + 1, f.y + 1);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function countCards(p) {
  const m = {};
  for (const id of p.cards) m[id] = (m[id] || 0) + 1;
  return m;
}

let hudLayer = null;
function getHudLayer() {
  if (hudLayer) return hudLayer;
  const [cv, x] = makeLayer(W, 130);
  const g = x.createLinearGradient(0, 0, 0, 124);
  g.addColorStop(0, 'rgba(8,10,30,0.94)'); g.addColorStop(1, 'rgba(14,18,48,0.62)');
  x.fillStyle = g; x.fillRect(0, 0, W, 118);
  const line = x.createLinearGradient(0, 0, W, 0);
  line.addColorStop(0, '#4fc3f7'); line.addColorStop(0.5, '#ffd54f'); line.addColorStop(1, '#ff8a65');
  x.fillStyle = line; x.fillRect(0, 116, W, 2.5);
  // 중앙 바람 패널
  x.fillStyle = 'rgba(255,255,255,0.06)'; x.beginPath(); x.roundRect(W / 2 - 150, 5, 300, 108, 14); x.fill();
  x.strokeStyle = 'rgba(255,255,255,0.14)'; x.lineWidth = 1; x.stroke();
  hudLayer = cv;
  return cv;
}

// 체력바: 잃은 체력이 흰 잔상으로 천천히 줄고, 위쪽에 광택
function drawHpBar(p, x, y, w, h, color, fromRight) {
  p.hpLag = p.hpLag > p.hp ? Math.max(p.hp, p.hpLag - p.roundMaxHp * 0.006) : p.hp;
  const bar = (frac, col) => {
    if (frac <= 0) return;
    const bw = Math.max(h * 0.8, w * frac);
    ctx.fillStyle = col; rr(fromRight ? x + w - bw : x, y, bw, h, h / 2); ctx.fill();
  };
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; rr(x, y, w, h, h / 2); ctx.fill();
  const frac = clamp(p.hp / p.roundMaxHp, 0, 1);
  bar(clamp(p.hpLag / p.roundMaxHp, 0, 1), 'rgba(255,255,255,0.85)');
  bar(frac, color);
  if (frac > 0) {
    const bw = Math.max(h * 0.8, w * frac);
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect((fromRight ? x + w - bw : x) + h / 2, y + 2, Math.max(0, bw - h), h * 0.32);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1.2; rr(x, y, w, h, h / 2); ctx.stroke();
}

// 장착 카드가 변할 때만 표시 순서와 글자 폭을 다시 계산한다.
const hudDecks = new WeakMap();
function hudCards(p, compact) {
  const cached = hudDecks.get(p);
  if (cached && cached.compact === compact && cached.cards.length === p.cards.length &&
      cached.cards.every((id, i) => id === p.cards[i])) return cached.labels;
  const counts = countCards(p), labels = [];
  for (const id of CARD_POOL) {
    const n = counts[id];
    if (!n) continue;
    const d = CARD_DEFS[id];
    const label = compact ? `${n >= MAX_STACK ? '✨' : ''}${d.icon}${n > 1 ? n : ''}`
      : n >= MAX_STACK ? `✨${d.icon} ${AWAKEN_NAMES[id]}` : `${d.icon} ${d.short}${n > 1 ? ' ×' + n : ''}`;
    labels.push({ id, d, label, w: ctx.measureText(label).width + (compact ? 10 : 16) });
  }
  hudDecks.set(p, { compact, cards: p.cards.slice(), labels });
  return labels;
}

function drawHUD() {
  G.chipRects.length = 0; // 카드 칸 위치 (말풍선용)
  if (IS_TOUCH) { drawMobileHUD(); return; }
  ctx.drawImage(getHudLayer(), 0, 0);

  if (players.length === 2) {
    // 2인용(1:1) 기존 와이드 HUD
    players.forEach((p, i) => {
      const pw = 640, x0 = i === 0 ? 30 : W - 30 - pw;
      const active = (G.state === 'aiming' || G.state === 'resolving') && G.turn === i;
      const tag = Net.active ? (i === Net.myId ? ' (나)' : ' (상대)') : '';
      ctx.textAlign = 'left'; ctx.font = `bold 20px ${FONT}`;
      const label = p.name + tag + (active ? '  ▶' : ''), dots = x0 + Math.max(115, ctx.measureText(label).width + 16);
      ctx.fillStyle = p.color; ctx.fillText(label, x0, 28);
      for (let k = 0; k < WINS_TO_MATCH; k++) { ctx.fillStyle = k < p.score ? '#ffd54f' : 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(dots + k * 18, 21, 5.5, 0, TAU); ctx.fill(); }
      const badgeX = Math.max(x0 + 300, dots + WINS_TO_MATCH * 18 + 10);
      drawPlayerBadge(p, badgeX, 20, 27, x0 + pw - badgeX - 34);
      const hp = Math.max(0, p.hp), frac = clamp(hp / p.roundMaxHp, 0, 1);
      const col = frac > 0.5 ? '#66bb6a' : frac > 0.25 ? '#ffca28' : '#ef5350';
      drawHpBar(p, x0, 38, pw, 20, col, i === 1);
      drawRankFrame(p, x0, 38, pw, 20);
      ctx.textAlign = 'center'; ctx.font = `bold 13px ${FONT}`; ctx.fillStyle = '#fff';
      ctx.fillText(`${Math.ceil(hp)} / ${p.roundMaxHp}`, x0 + pw / 2, 53);
      const ff = clamp(p.fuel / (p.stats.maxFuel * mapSpeed()), 0, 1);
      ctx.textAlign = 'left'; ctx.font = `12px ${FONT}`; ctx.fillStyle = '#bbb'; ctx.fillText('이동 연료', x0, 76);
      ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(x0 + 70, 67, 220, 9, 4.5); ctx.fill();
      ctx.fillStyle = '#ffd54f'; if (ff > 0.005) { rr(x0 + 70, 67, 220 * ff, 9, 4.5); ctx.fill(); }

      let statusTxt = '';
      if (p.stats.synergies.length) statusTxt += p.stats.synergies.map(s => `${s.icon}${s.name}`).join(' ') + '  ';
      if (coresActive(p)) statusTxt += `${coreLabel(p)}  `;
      if (p.phoenixCharges > 0) statusTxt += `🔥부활×${p.phoenixCharges}  `;
      if (p.dmgBoost > 1) statusTxt += `⚡+40%  `;
      if (p.laser > 0) statusTxt += `🛰️궤도 강타 장전  `;
      if (statusTxt) {
        ctx.fillStyle = '#80deea'; ctx.font = `bold 12px ${FONT}`;
        ctx.fillText(statusTxt, x0 + 305, 76);
      }

      let cx = x0, cy = 84;
      ctx.font = `13px ${FONT}`;
      for (const {id,d,label,w} of hudCards(p, false)) {
        if (cx + w > x0 + pw) { cx = x0; cy += 24; }
        G.chipRects.push({ x: cx, y: cy, w, h: 21, pid: i, id });
        ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(cx, cy, w, 21, 10.5); ctx.fill();
        ctx.strokeStyle = d.color; ctx.lineWidth = 1.5; rr(cx, cy, w, 21, 10.5); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(label, cx + 8, cy + 15);
        cx += w + 6;
      }
      if (!p.cards.length) { ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.textAlign = 'left'; ctx.fillText('카드 없음', x0, 99); }
    });
  } else {
    // 4인용(2:2 팀전 / 4인 난투) 4분할 컴팩트 HUD
    const slotXs = [20, 345, 935, 1260];
    const pw = 315;
    players.forEach((p, i) => {
      const x0 = slotXs[i];
      const active = (G.state === 'aiming' || G.state === 'resolving') && G.turn === i;
      ctx.textAlign = 'left'; ctx.font = `bold 16px ${FONT}`;
      const teamBadge = G.mode === '2v2' ? (p.team === 0 ? '[블루] ' : '[레드] ') : '';
      ctx.fillStyle = p.color;
      ctx.fillText(`${p.laser > 0 ? '🛰️ ' : ''}${teamBadge}${p.name}${Net.active && i === Net.myId ? ' (나)' : ''}${active ? ' ▶' : ''}`, x0, 24);

      if (G.mode === 'ffa4') {
        for (let k = 0; k < WINS_TO_MATCH; k++) {
          ctx.fillStyle = k < p.score ? '#ffd54f' : 'rgba(255,255,255,0.22)';
          ctx.beginPath(); ctx.arc(x0 + 82 + k * 14, 18, 4.5, 0, TAU); ctx.fill();
        }
      }

      const hp = Math.max(0, p.hp), frac = clamp(hp / p.roundMaxHp, 0, 1);
      const col = frac > 0.5 ? '#66bb6a' : frac > 0.25 ? '#ffca28' : '#ef5350';
      drawHpBar(p, x0, 32, pw, 16, col, false);
      drawRankFrame(p, x0, 32, pw, 16);
      if (p.prog) drawRankBadge(x0 + pw - 12, 17, p.prog.level, 24);
      ctx.textAlign = 'center'; ctx.font = `bold 11px ${FONT}`; ctx.fillStyle = '#fff';
      ctx.fillText(p.alive ? `${Math.ceil(hp)} / ${p.roundMaxHp}` : '👻 유령', x0 + pw / 2, 44);

      // 카드 아이콘 요약
      let cx = x0;
      ctx.font = `12px ${FONT}`;
      for (const {id,d,label,w} of hudCards(p, true)) {
        if (cx + w > x0 + pw) break;
        G.chipRects.push({ x: cx, y: 54, w, h: 20, pid: i, id });
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; rr(cx, 54, w, 20, 8); ctx.fill();
        ctx.strokeStyle = d.color; ctx.lineWidth = 1.2; rr(cx, 54, w, 20, 8); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(label, cx + 5, 68);
        cx += w + 4;
      }
      const extra = [p.prog && p.prog.titleText ? `「${p.prog.titleText}」` : '', coreLabel(p), p.stats.synergies.length ? '✨' + p.stats.synergies.map(s => s.name).join('·') : ''].filter(Boolean).join('  ');
      if (extra) {
        ctx.textAlign = 'left'; ctx.font = `bold 11px ${FONT}`; ctx.fillStyle = '#ffd54f';
        ctx.fillText(extra, x0, 92, pw);
      }
    });
  }

  const cx = W / 2;
  const bInfo = BIOME_DEFS[G.biome] || BIOME_DEFS.grass;
  const isSD = G.turnCount > sdStart();
  ctx.textAlign = 'center'; ctx.font = `bold 13px ${FONT}`; ctx.fillStyle = isSD ? '#ff5252' : '#aab';
  ctx.fillText(`${G.exp ? 'P' + expPressure(G.exp.node) + ' · ' + (G.exp.turns + G.turnCount) + '/' + G.exp.budget + '턴' : 'R' + G.round} (${G.turnCount}턴${isSD ? ' · 🔥서든데스' : ''}) · ${bInfo.icon}${bInfo.name}`, cx, 20);

  if (G.mode === '2v2') {
    ctx.font = `bold 14px ${FONT}`; ctx.fillStyle = '#fff';
    ctx.fillText(`블루 ${G.teamScores[0]} : ${G.teamScores[1]} 레드`, cx, 38);
  } else {
    ctx.font = `11px ${FONT}`; ctx.fillStyle = '#889';
    ctx.fillText('WIND', cx, 38);
  }

  const barW = players.length === 2 ? 140 : 105;
  const len = Math.min(Math.abs(G.wind) / MAX_WIND, 1) * barW, dir = Math.sign(G.wind);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - barW - 8, 56); ctx.lineTo(cx + barW + 8, 56); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, 50); ctx.lineTo(cx, 62); ctx.stroke();
  if (len > 1) {
    ctx.strokeStyle = ctx.fillStyle = '#80deea'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(cx, 56); ctx.lineTo(cx + dir * len, 56); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + dir * (len + 9), 56); ctx.lineTo(cx + dir * len, 49); ctx.lineTo(cx + dir * len, 63); ctx.closePath(); ctx.fill();
  }
  ctx.font = `bold 15px ${FONT}`; ctx.fillStyle = '#e0f7fa';
  ctx.fillText(G.wind === 0 ? '무풍' : `${dir < 0 ? '◀' : ''} ${Math.abs(G.wind).toFixed(1)} ${dir > 0 ? '▶' : ''}`, cx, 84);
  if (G.state === 'aiming' || G.state === 'resolving') {
    const p = players[G.turn];
    if (p) {
      ctx.fillStyle = p.color; rr(cx - 66, 93, 132, 22, 11); ctx.fill();
      ctx.font = `900 14px ${FONT}`; ctx.fillStyle = '#0b0c1e'; ctx.fillText(`${G.ghost ? '👻 ' : '▶ '}${p.name} 차례`, cx, 109);
    }
  }
  const rule = RULE_DEFS[G.rule];
  if (rule) {
    ctx.fillStyle = 'rgba(8,10,30,0.82)'; rr(cx - 175, 125, 350, 28, 14); ctx.fill();
    ctx.strokeStyle = rule.color; ctx.lineWidth = 2; ctx.stroke();
    ctx.font = `bold 14px ${FONT}`; ctx.fillStyle = rule.color; ctx.textAlign = 'center';
    ctx.fillText(`${rule.icon} ${rule.name} · ${rule.desc}`, cx, 144);
  }
  ctx.font = `13px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.textAlign = 'left';
  if (players.length === 2) {
    ctx.fillText(Net.active ? 'A/D 또는 ←/→ 이동 · W/S 또는 ↑/↓ 각도 · Space/Enter 꾹→떼면 발사' : 'P1  A/D 이동 · W/S 포신 회전 · Space 꾹→떼면 발사', 24, H - 12);
    ctx.textAlign = 'right';
    ctx.fillText(Net.active ? `방 코드: ${Net.roomCode || '참가자'}` : 'P2  ←/→ 이동 · ↑/↓ 포신 회전 · Enter 꾹→떼면 발사', W - 24, H - 12);
  } else if (Net.active) {
    ctx.fillText(`A/D 또는 ←/→ 이동 · W/S 또는 ↑/↓ 각도 · Space/Enter 꾹→떼면 발사 · 방 코드: ${Net.roomCode}`, 24, H - 12);
  } else {
    ctx.fillText('블루팀: WASD+Space  |  레드팀: 방향키+Enter', 24, H - 12);
  }
}

function drawBanner() {
  const b = G.banner; if (!b) return;
  const a = Math.min(1, b.t / 0.15, (b.dur - b.t) / 0.4);
  const sc = 1 + 0.25 * Math.max(0, 1 - b.t / 0.25);
  ctx.save(); ctx.globalAlpha = clamp(a, 0, 1);
  // 좌우에서 펼쳐지는 띠
  const open = Math.min(1, b.t / 0.22), bw = W * open;
  ctx.fillStyle = 'rgba(8,10,30,0.62)'; ctx.fillRect((W - bw) / 2, 200, bw, 142);
  ctx.fillStyle = b.color; ctx.fillRect((W - bw) / 2, 200, bw, 3); ctx.fillRect((W - bw) / 2, 339, bw, 3);
  ctx.translate(W / 2, 280); ctx.scale(sc, sc);
  ctx.textAlign = 'center'; ctx.font = `900 72px ${FONT}`;
  ctx.lineWidth = 9; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText(b.text, 0, 0);
  ctx.fillStyle = b.color; ctx.fillText(b.text, 0, 0);
  ctx.font = `bold 28px ${FONT}`; ctx.fillStyle = '#fff'; ctx.strokeText(b.sub, 0, 44); ctx.fillText(b.sub, 0, 44);
  ctx.restore();
}

/* 카드 선택창: 무거운 그라데이션·글로우는 오프스크린에 한 번만 그리고 매 프레임 복사 */
const CARD_W = 360, CARD_H = 520, CARD_GAP = 50, CARD_PAD = 40, CARD_Y = 175;
const cardScale = () => G.choices.length > 3 ? 0.94 : 1;
const cardStep = () => G.choices.length > 3 ? 378 : CARD_W + CARD_GAP;
const cardCenterX = i => W / 2 + (i - (G.choices.length - 1) / 2) * cardStep();
const faceCache = new Map(), glowCache = new Map();

function roundPath(x, px, py, w, h, r) {
  x.beginPath(); x.roundRect(px, py, w, h, r);
}
function getCardGlow(color) {
  let c = glowCache.get(color);
  if (c) return c;
  const [cv, x] = makeLayer(CARD_W + CARD_PAD * 2, CARD_H + CARD_PAD * 2);
  x.shadowColor = color; x.shadowBlur = 36; x.fillStyle = color;
  roundPath(x, CARD_PAD, CARD_PAD, CARD_W, CARD_H, 24); x.fill(); x.fill();
  glowCache.set(color, cv);
  return cv;
}
function getCardFace(id, have) {
  const key = id + ':' + have;
  let c = faceCache.get(key);
  if (c) return c;
  const d = CARD_DEFS[id];
  const [cv, x] = makeLayer(CARD_W, CARD_H);
  const mid = CARD_W / 2;
  const bg = x.createLinearGradient(0, 0, 0, CARD_H);
  bg.addColorStop(0, '#282c5c'); bg.addColorStop(0.5, '#171937'); bg.addColorStop(1, '#0b0c1e');
  x.fillStyle = bg; roundPath(x, 0, 0, CARD_W, CARD_H, 24); x.fill();

  // 아트 영역: 방사형 광원 + 햇살 무늬
  x.save();
  roundPath(x, 14, 14, CARD_W - 28, 214, 16); x.clip();
  x.fillStyle = shade(d.color, -0.72); x.fillRect(0, 0, CARD_W, 240);
  x.translate(mid, 125);
  x.fillStyle = d.color; x.globalAlpha = 0.13;
  for (let k = 0; k < 16; k++) {
    x.beginPath(); x.moveTo(0, 0);
    x.arc(0, 0, 300, k * TAU / 16, k * TAU / 16 + TAU / 34); x.closePath(); x.fill();
  }
  x.globalAlpha = 1;
  const halo = x.createRadialGradient(0, 0, 5, 0, 0, 135);
  halo.addColorStop(0, d.color); halo.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalAlpha = 0.7; x.fillStyle = halo; x.fillRect(-180, -140, 360, 280);
  x.restore();

  x.textAlign = 'center';
  // 테두리: 등급 색 (전설은 금박)
  const grade = rarityOf(id), rar = RARITY[grade];
  let frame = rar.color;
  if (grade === 'legend') {
    frame = x.createLinearGradient(0, 0, CARD_W, CARD_H);
    ['#fff8c4', '#ffb300', '#fff3a0', '#c77800', '#ffe566'].forEach((c, i) => frame.addColorStop(i / 4, c));
  }
  if (grade === 'mythic') { // 신화: 검은 바탕에 흰 이중 테두리
    x.fillStyle = 'rgba(0,0,0,0.55)'; roundPath(x, 0, 0, CARD_W, CARD_H, 24); x.fill();
    frame = '#ffffff'; x.shadowColor = '#ffffff'; x.shadowBlur = 14;
  }
  x.strokeStyle = frame; x.lineWidth = grade === 'mythic' ? 9 : grade === 'legend' ? 10 : grade === 'epic' ? 7 : 4; roundPath(x, 2, 2, CARD_W - 4, CARD_H - 4, 22); x.stroke();
  x.shadowBlur = 0;
  x.strokeStyle = 'rgba(255,255,255,0.18)'; x.lineWidth = 1.5; roundPath(x, 10, 10, CARD_W - 20, CARD_H - 20, 17); x.stroke();
  // 분류 배지
  const tag = d.cat + (d.curse ? '  ⚠ 하이리스크' : '');
  x.font = `bold 14px ${FONT}`;
  const tw = x.measureText(tag).width + 26;
  x.fillStyle = 'rgba(5,6,20,0.75)'; roundPath(x, 24, 26, tw, 28, 14); x.fill();
  x.fillStyle = d.color; x.fillText(tag, 24 + tw / 2, 45);
  // 등급 별
  x.font = `900 17px ${FONT}`; x.fillStyle = 'rgba(5,6,20,0.78)';
  roundPath(x, mid - 82, 196, 164, 28, 14); x.fill();
  x.fillStyle = rar.color; x.fillText(`${'★'.repeat(rar.stars)} ${rar.name}`, mid, 216);
  // 아이콘
  if (id === 'line') { // 선: 아이콘 대신 아트 영역을 가르는 흰 선
    x.save(); roundPath(x, 14, 14, CARD_W - 28, 214, 16); x.clip();
    x.shadowColor = '#fff'; x.shadowBlur = 22; x.fillStyle = '#fff'; x.fillRect(mid - 2.5, 0, 5, 240);
    x.shadowBlur = 0; x.globalAlpha = 0.25; x.fillRect(mid - 14, 0, 28, 240); x.restore();
  } else { x.font = `108px ${FONT}`; x.fillStyle = '#fff'; x.fillText(d.icon, mid, 170); }
  // 이름 리본
  x.fillStyle = grade === 'mythic' ? '#101018' : d.color;
  x.beginPath(); x.moveTo(8, 238); x.lineTo(CARD_W - 8, 238); x.lineTo(CARD_W - 28, 266); x.lineTo(CARD_W - 8, 294); x.lineTo(8, 294); x.lineTo(28, 266); x.closePath(); x.fill();
  if (grade === 'mythic') { x.strokeStyle = '#fff'; x.lineWidth = 3; x.stroke(); }
  x.font = `900 30px ${FONT}`; x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,0.65)'; x.lineJoin = 'round';
  x.strokeText(d.name, mid, 277); x.fillStyle = '#fff'; x.fillText(d.name, mid, 277);
  // 설명 (폭이 넘치면 자동 축소)
  const star = star3Of(id);
  const lines = have === MAX_STACK - 1 && star ? [d.desc[0], `★★★ ${star.text}`] : d.desc;
  lines.forEach((line, k) => {
    x.fillStyle = 'rgba(255,255,255,0.06)'; roundPath(x, 24, 316 + k * 48, CARD_W - 48, 40, 10); x.fill();
    x.font = `${k ? 'bold ' : ''}17px ${FONT}`; x.fillStyle = k ? '#ffd54f' : '#e3e6ff';
    x.fillText(line, mid, 342 + k * 48, CARD_W - 62);
  });
  x.font = `bold 16px ${FONT}`; x.fillStyle = have ? '#69f0ae' : '#9aa0c8';
  x.fillText(have >= MAX_STACK ? '★★★ 3성' : have === 2 ? '★★★ 3성 완성!' : have ? '⚡ ★★ 2성! 한 장 더 모으면 3성' : star ? '✨ 신규 · 3장 모으면 3성 폭발' : '✨ 신규 획득', mid, CARD_H - 76, CARD_W - 40);
  if (have === MAX_STACK - 1) {
    // 각성 형태: 이름·테두리가 바뀜
    const gold = x.createLinearGradient(0, 0, CARD_W, CARD_H);
    ['#ffffff', '#ff4081', '#ffd740', '#18ffff', '#e040fb'].forEach((c, i) => gold.addColorStop(i / 4, c));
    x.strokeStyle = gold; x.lineWidth = 13; roundPath(x, 4, 4, CARD_W - 8, CARD_H - 8, 22); x.stroke();
    x.fillStyle = gold; x.fillRect(24, 241, CARD_W - 48, 50);
    x.font = `900 29px ${FONT}`; x.lineWidth = 7; x.strokeStyle = '#14001f';
    x.strokeText(AWAKEN_NAMES[id], mid, 277, CARD_W - 62); x.fillStyle = '#fff'; x.fillText(AWAKEN_NAMES[id], mid, 277, CARD_W - 62);
    x.fillStyle = '#14001f'; roundPath(x, 36, CARD_H - 98, CARD_W - 72, 32, 16); x.fill();
    x.font = `900 16px ${FONT}`; x.fillStyle = '#ffea00'; x.fillText(star ? '★★★ 3성 완성! ★★★' : '✨ Lv.3 MAX 각성! ✨', mid, CARD_H - 76);
  }
  // 로비에 오래 머물러도 카드 원본 캔버스가 계속 쌓이지 않게 한다.
  if (faceCache.size >= 40) faceCache.delete(faceCache.keys().next().value);
  faceCache.set(key, cv);
  return cv;
}

// 이 카드를 고르면 새로 각성하는 시너지
function newSynergyFor(p, id) {
  if (p.cards.includes(id)) return null;
  return SYNERGY_DEFS.find(s => s.req.includes(id) && s.req.every(r => r === id || p.cards.includes(r))) || null;
}

function drawCards() {
  ctx.fillStyle = 'rgba(4,5,16,0.86)'; ctx.fillRect(0, 0, W, H);
  const picking = G.state === 'cardPicked';
  const loser = players[G.cardLoser];
  const isMyPick = humanCanPick();
  const remainCnt = G.cardQueue.length;

  // 떠오르는 불티 (배열 생성 없이 시간으로 위치 계산)
  ctx.fillStyle = loser.color;
  for (let i = 0; i < 36; i++) {
    const y = H - ((G.time * (28 + (i % 7) * 11) + i * 173) % H);
    ctx.globalAlpha = 0.15 + (i % 4) * 0.1;
    ctx.fillRect((i * 271) % W + Math.sin(G.time + i) * 22, y, 3 + (i % 3), 3 + (i % 3));
  }
  ctx.globalAlpha = 1;

  // 열릴 때: 중앙에서 퍼지는 빛줄기와 비네팅
  const cardsOpenFx = !picking && G.stateT < 0.9;
  if (cardsOpenFx) {
    const q = G.stateT / 0.9, cx0 = W / 2, cy0 = CARD_Y + CARD_H / 2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = loser.color; ctx.globalAlpha = (1 - q) * 0.22;
    for (let n = 0; n < 18; n++) {
      const a = n * TAU / 18 + G.stateT * 0.6, len = 160 + q * 1500;
      ctx.beginPath(); ctx.moveTo(cx0, cy0); ctx.lineTo(cx0 + Math.cos(a - 0.05) * len, cy0 + Math.sin(a - 0.05) * len); ctx.lineTo(cx0 + Math.cos(a + 0.05) * len, cy0 + Math.sin(a + 0.05) * len); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = (1 - q) * 0.5; ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 * (1 - q) + 1;
    ctx.beginPath(); ctx.arc(cx0, cy0, 40 + q * 900, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  const vg = ctx.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 980); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  const hk = picking ? 1 : clamp(G.stateT / 0.4, 0, 1), hease = 1 - (1 - hk) ** 3;
  ctx.save(); ctx.globalAlpha = hease; ctx.translate(0, -(1 - hease) * 46);
  ctx.textAlign = 'center';
  ctx.font = `900 46px ${FONT}`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
  const mineLeft = G.cardQueue.filter(id => id === G.cardLoser).length;
  const waiting = new Set(G.cardQueue.filter(id => id !== G.cardLoser)).size;
  const total = pickTotal(loser);
  const extra = `${total > 1 ? ` (${total}장 중 ${total - mineLeft + 1}번째)` : ''}${waiting ? ` · 대기 ${waiting}명` : ''}`;
  const head = isMyPick ? `${loser.name} 카드를 고르세요!${extra}` : `${loser.name}님이 카드를 고르는 중...${extra}`;
  ctx.strokeText(head, W / 2, 98); ctx.fillStyle = loser.color; ctx.fillText(head, W / 2, 98);
  ctx.font = `18px ${FONT}`; ctx.fillStyle = '#c8ccec';
  ctx.fillText(G.pity ? '🌟 오랜 기다림 끝에... 전설 카드 보장!' : G.deal ? '😈 악마의 거래 등장! 대가를 치르면 전설 카드를 얻습니다 (대가는 계속 유지)' : '특정 카드 2종을 조합하면 강력한 [시너지]가 각성합니다! · 중첩할수록 효과 진화', W / 2, 138);
  ctx.restore();

  if (G.choices.some(c => rarityOf(c) === 'mythic') && !picking) { ctx.fillStyle = `rgba(0,0,0,${0.6 * clamp(G.stateT / 0.35, 0, 1)})`; ctx.fillRect(-200, -200, W + 400, H + 400); }
  const counts = countCards(loser);
  for (let i = 0; i < G.choices.length; i++) {
    const id = G.choices[i], d = CARD_DEFS[id];
    const sel = i === G.sel;
    // 등장 애니메이션: 순서대로 아래에서 올라오며 뒤집힘
    const k = picking ? 1 : clamp((G.stateT - i * 0.09) / 0.38, 0, 1);
    const ease = 1 - (1 - k) ** 3;
    // 신화: 위에서 묵직하게 떨어져 두 번 튕김 + 착지 순간 번쩍
    const myth = rarityOf(id) === 'mythic';
    const mk = myth && !picking ? clamp((G.stateT - 0.45 - i * 0.09) / 0.85, 0, 1) : 1;
    const mb = mk < 0.364 ? 7.5625 * mk * mk : mk < 0.727 ? 7.5625 * (mk - 0.545) ** 2 + 0.75 : mk < 0.909 ? 7.5625 * (mk - 0.818) ** 2 + 0.9375 : 7.5625 * (mk - 0.955) ** 2 + 0.984;
    if (myth && !picking) {
      if (G.stateT < 0.05) G._mythFx = false;
      if (mk >= 0.36 && !G._mythFx) { G._mythFx = true; G.screenFlash = Math.max(G.screenFlash, 0.9); G.shake = Math.max(G.shake, 26); Sfx.nuke(); }
    }
    let sc = sel ? 1.06 : 0.97, alpha = myth ? (mk > 0 || picking ? 1 : 0) : ease, lift = sel ? -10 + Math.sin(G.time * 3) * 4 : 0;
    if (picking) {
      if (i === G.picked) sc = 1.06 + 0.16 * Math.min(1, G.stateT / 0.35);
      else { alpha = Math.max(0, 1 - G.stateT * 3); lift = G.stateT * 160; }
    }
    if (alpha <= 0) continue;
    sc *= cardScale();
    // 리롤한 카드는 다시 뒤집히며 등장
    const flip = G.rerollFx && G.rerollFx.i === i ? clamp((G.time - G.rerollFx.at) / 0.35, 0.04, 1) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (myth && mk > 0 && mk < 1) { // 떨어지는 동안 위로 길게 남는 흰 선
      ctx.save(); const ty = CARD_Y - (1 - mb) * 1100;
      const lg = ctx.createLinearGradient(0, ty - 700, 0, ty); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(255,255,255,0.9)');
      ctx.fillStyle = lg; ctx.fillRect(cardCenterX(i) - 3, ty - 700, 6, 700); ctx.restore();
    }
    ctx.translate(cardCenterX(i), CARD_Y + CARD_H / 2 + lift + (myth ? -(1 - mb) * 1100 : (1 - ease) * 220));
    if (picking && i !== G.picked) ctx.rotate((i - G.picked) * Math.min(G.stateT, 0.5) * 0.35);
    ctx.scale(sc * (myth ? 1 : Math.max(0.05, ease)) * flip, sc);
    const L = -CARD_W / 2, T = -CARD_H / 2;
    const rcol = RARITY[rarityOf(id)].color, rar = rarityOf(id);
    if (!picking && k < 1) { // 올라오는 동안 아래로 남는 빛 꼬리
      const tl = ctx.createLinearGradient(0, -T, 0, -T + 300 * (1 - ease));
      tl.addColorStop(0, rcol); tl.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha * 0.55 * (1 - ease); ctx.fillStyle = tl; ctx.fillRect(L + 24, -T - 6, CARD_W - 48, 300 * (1 - ease)); ctx.restore();
    }
    if ((rar === 'legend' || rar === 'epic' || rar === 'mythic') && ease > 0.6) { // 높은 등급은 뒤에서 빛줄기가 천천히 돈다
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rcol; ctx.globalAlpha = alpha * (rar === 'epic' ? 0.1 : 0.16);
      const base = G.time * 0.5 * (i % 2 ? -1 : 1);
      for (let n = 0; n < 8; n++) { const a = base + n * TAU / 8, len = rar === 'epic' ? 300 : 380; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a - 0.12) * len, Math.sin(a - 0.12) * len); ctx.lineTo(Math.cos(a + 0.12) * len, Math.sin(a + 0.12) * len); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    }
    const lt = G.stateT - (i * 0.09 + 0.38); // 착지하는 순간 퍼지는 테두리
    if (!picking && lt > 0 && lt < 0.5) {
      const e = lt * 260;
      ctx.save(); ctx.globalAlpha = alpha * (1 - lt / 0.5) * 0.7; ctx.strokeStyle = rcol; ctx.lineWidth = 5;
      roundPath(ctx, L - e, T - e, CARD_W + e * 2, CARD_H + e * 2, 24 + e * 0.6); ctx.stroke(); ctx.restore();
    }
    if (sel) {
      ctx.globalAlpha = alpha * (0.65 + 0.25 * Math.sin(G.time * 5));
      ctx.drawImage(getCardGlow(RARITY[rarityOf(id)].color), L - CARD_PAD, T - CARD_PAD);
      ctx.globalAlpha = alpha;
    }
    ctx.drawImage(getCardFace(id, counts[id] || 0), L, T);
    if (sel) {
      // 선택 카드 위를 지나가는 광택
      const sx = L - 160 + ((G.time * 0.7) % 1.6) * (CARD_W + 260);
      ctx.save();
      roundPath(ctx, L, T, CARD_W, CARD_H, 24); ctx.clip();
      ctx.globalAlpha = alpha * 0.09; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(sx, T); ctx.lineTo(sx + 60, T); ctx.lineTo(sx - 50, -T); ctx.lineTo(sx - 110, -T); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    if (sel && !picking) { // 선택한 카드 테두리를 도는 반짝이
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = rcol;
      for (let n = 0; n < 12; n++) {
        const u = ((G.time * 0.28 + n / 12) % 1) * 2 * (CARD_W + CARD_H);
        let px, py;
        if (u < CARD_W) { px = L + u; py = T; } else if (u < CARD_W + CARD_H) { px = -L; py = T + u - CARD_W; } else if (u < 2 * CARD_W + CARD_H) { px = -L - (u - CARD_W - CARD_H); py = -T; } else { px = L; py = -T - (u - 2 * CARD_W - CARD_H); }
        const rs = 4 + 5 * Math.abs(Math.sin(G.time * 4 + n * 1.7));
        ctx.globalAlpha = alpha * 0.9; ctx.fillRect(px - rs, py - 1.5, rs * 2, 3); ctx.fillRect(px - 1.5, py - rs, 3, rs * 2);
      }
      ctx.restore();
    }
    if (picking && i === G.picked && G.stateT < 0.3) { // 확정 순간 번쩍
      ctx.save(); roundPath(ctx, L, T, CARD_W, CARD_H, 24); ctx.clip(); ctx.globalAlpha = (1 - G.stateT / 0.3) * 0.85; ctx.fillStyle = '#fff'; ctx.fillRect(L, T, CARD_W, CARD_H); ctx.restore();
    }
    if (rarityOf(id) === 'legend') {
      // 전설 카드 반짝이
      ctx.fillStyle = '#fff6b0';
      for (let n = 0; n < 14; n++) {
        const ph = (G.time * 0.8 + n * 0.173) % 1, r = 7 * Math.sin(ph * Math.PI);
        const px = L + (n * 137) % CARD_W, py = T + (n * 223) % CARD_H - ph * 30;
        ctx.fillRect(px - r, py - 1, r * 2, 2); ctx.fillRect(px - 1, py - r, 2, r * 2);
      }
    }
    if (G.deal && G.deal.index === i) {
      ctx.fillStyle = '#b00020'; roundPath(ctx, -165, T + 462, 330, 40, 12); ctx.fill();
      ctx.strokeStyle = '#ff8a80'; ctx.lineWidth = 2; ctx.stroke();
      ctx.font = `900 17px ${FONT}`; ctx.fillStyle = '#fff';
      ctx.fillText(`😈 악마의 거래: ${DEAL_COSTS[G.deal.cost].text}`, 0, T + 488);
    }
    const syn = newSynergyFor(loser, id);
    if (syn && !picking) {
      ctx.fillStyle = syn.color; roundPath(ctx, -135, T + 421, 270, 34, 17); ctx.fill();
      ctx.font = `900 16px ${FONT}`; ctx.fillStyle = '#0b0c1e';
      ctx.fillText(`${syn.icon} ${syn.name} 각성 가능!`, 0, T + 444);
    }
    ctx.fillStyle = sel ? d.color : '#2c2f55'; ctx.beginPath(); ctx.arc(0, -T - 34, 19, 0, TAU); ctx.fill();
    ctx.font = `bold 20px ${FONT}`; ctx.fillStyle = sel ? '#111' : '#c8ccec'; ctx.fillText(String(i + 1), 0, -T - 27);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  if (picking && G.picked >= 0 && G.picked < G.choices.length) { // 확정: 충격파 + 사방으로 튀는 불꽃
    const pid = G.choices[G.picked], pcol = RARITY[rarityOf(pid)].color, t = G.stateT;
    const bx = cardCenterX(G.picked), by = CARD_Y + CARD_H / 2;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (t < 0.7) {
      const q = t / 0.7;
      ctx.globalAlpha = (1 - q) * 0.8; ctx.strokeStyle = pcol; ctx.lineWidth = 10 * (1 - q) + 1;
      ctx.beginPath(); ctx.arc(bx, by, 60 + q * 760, 0, TAU); ctx.stroke();
      ctx.globalAlpha = (1 - q) * 0.5; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(bx, by, 30 + q * 520, 0, TAU); ctx.stroke();
      ctx.globalAlpha = (1 - q) * 0.3; ctx.fillStyle = pcol;
      for (let n = 0; n < 14; n++) { const a = n * TAU / 14 + 0.2, len = 120 + q * 900; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(a - 0.04) * len, by + Math.sin(a - 0.04) * len); ctx.lineTo(bx + Math.cos(a + 0.04) * len, by + Math.sin(a + 0.04) * len); ctx.closePath(); ctx.fill(); }
    }
    for (let n = 0; n < 46; n++) {
      const a = n * 2.399, sp = 260 + (n % 7) * 85, life = 0.6 + (n % 5) * 0.12;
      if (t > life) continue;
      const q = t / life, px = bx + Math.cos(a) * sp * t, py = by + Math.sin(a) * sp * t + 380 * t * t;
      ctx.globalAlpha = 1 - q; ctx.fillStyle = n % 3 ? pcol : '#fff';
      const sz = 5 + (n % 4) * 2.5 * (1 - q); ctx.fillRect(px - sz / 2, py - sz / 2, sz, sz);
    }
    ctx.restore();
  }
  drawRerollButtons();
  ctx.textAlign = 'center'; ctx.font = `17px ${FONT}`; ctx.fillStyle = '#9aa0c8';
  if (G.state === 'cards' && isMyPick) ctx.fillText(IS_TOUCH ? '카드를 한 번 누르면 선택, 한 번 더 누르면 확정!' : `카드 클릭 / 숫자 1~${G.choices.length}  ·  ← → 이동 후 Space·Enter  ·  R: 선택한 카드 리롤`, W / 2, 800);
  if (G.round === 0) {
    ctx.fillStyle = '#3949ab'; rr(W / 2 - 230, 8, 460, 34, 17); ctx.fill();
    ctx.font = `900 17px ${FONT}`; ctx.fillStyle = '#fff';
    ctx.fillText(`🎴 ${WINS_TO_MATCH}승제 시작 카드: 모두 1장씩!`, W / 2, 31);
  }
  if (G.comeback) {
    ctx.fillStyle = '#ff7043'; rr(W / 2 - 230, 8, 460, 34, 17); ctx.fill();
    ctx.font = `900 17px ${FONT}`; ctx.fillStyle = '#fff';
    ctx.fillText(loser.lossStreak >= 2 ? `🔥 ${loser.lossStreak}연패 보너스: ${pickTotal(loser)}장 획득! · 4장 중 선택` : '🔥 컴백 보너스: 2장 획득! · 4장 중 선택', W / 2, 31);
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (G.shake > 0) ctx.translate(fxRand(-1, 1) * G.shake * FX_SHAKE[fxLv], fxRand(-1, 1) * G.shake * FX_SHAKE[fxLv]);
  drawWorld();
  ctx.restore();
  drawNukeWarning();
  drawNukeFx();
  if (G.screenFlash > 0.01) { ctx.fillStyle = `rgba(255,250,235,${G.screenFlash * FX_FLASH[fxLv]})`; ctx.fillRect(0, 0, W, H); }
  drawCameraUI();
  if (G.round > 0) { drawHUD(); drawChipTip(); drawFxMini(); }
  if (G.state !== 'title') drawEmotes();
  drawCutin();
  drawVoidFx();
  drawBadge();
  drawKillCamWorld();
  drawFinisher();
  drawKillCamUI();
  if (G.state === 'roundEnd' && !kcOn()) drawRoundResult();
  else drawBanner();
  if (G.state === 'cards' || G.state === 'cardPicked') drawCards();
  else if (G.state === 'vote') drawVote();
  else if (G.state === 'title') drawTitle();
  else if (G.state === 'matchOver') { drawMatchOver(); drawXpPanel(); }
  drawStar3Fx();
  drawUnlockToast();
}

/* ============================ 메인 루프 ============================ */
Terrain.init();
BG = makeBackground();
setupField();
initTouchUI();
let last = performance.now();
function frame(now) {
  // 첫 프레임은 시간이 음수가 될 수 있어서 0 아래로 내려가지 않게 함
  const elapsed = Math.max(0, (now - last) / 1000);
  const raw = Math.min(elapsed, 0.05);
  last = now;
  G.time += raw;
  update(raw, elapsed);
  if (shouldPaintMenu(now)) draw();
  updateTouchUI();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
canvas.focus();
