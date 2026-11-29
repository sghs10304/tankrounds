'use strict';

/* ============================ 1. 카드 스탯 및 훅 시스템 ============================ */
function newStats() {
  return {
    maxHp: 150,
    damage: 32,
    blastRadius: 46,
    shellSpeed: 1,
    shellSize: 1,
    shots: 1,
    shotDelay: 0.13,
    bounces: 0,
    maxFuel: 130,
    tankScale: 1,
    guideTime: 0.65,
    // 특수 난장판 스탯
    cluster: 0, airstrike: 0, homing: 0, poison: 0, drill: 0, terraform: 0, blackhole: 0,
    leech: 0, phoenix: 0, grow: 0, repel: 0, emp: 0, sawblade: 0,
    volcano: 0, nuke: 0, meteor: 0, mine: 0, lightning: 0,
    buckshot: 0, ufo: 0, chainbomb: 0, twister: 0, jackpot: 0,
    wormhole: 0, magnet: 0, mirror: 0, frost: 0, chaos: 0,
    // 시너지 플래그
    synergies: [],
    synStorm: false, synApocalypse: false, synSupernova: false, synRailgun: false,
    synVampire: false, synGatling: false, synTimeFreeze: false, synVoid: false,
    synFortress: false, synRam: false, synNitro: false, synTyphoon: false,
    armor: 0, repair: 0, knockback: 0, swap: 0, duck: 0, anvil: 0, banana: 0,
    satellite: 0, dragon: 0, angel: 0, starfall: 0,
    excalibur: 0, titan: 0, train: 0, reaper: 0,
    penguin: 0, chicken: 0, cactus: 0, snowman: 0, pinata: 0, hammer: 0, specter: 0, whale: 0,
    bee: 0, turtle: 0, bowling: 0, balloon: 0, frog: 0, firework: 0, mole: 0, burger: 0, octopus: 0, gift: 0,
    hooks: { onFire: [], onUpdate: [], onApex: [], onImpact: [], onDetonate: [], onExplode: [], onTurnStart: [] },
  };
}

function addHook(s, name, fn) { if (!s.hooks[name].includes(fn)) s.hooks[name].push(fn); }
function runHooks(owner, name, ...args) { for (const f of owner.stats.hooks[name]) f(...args, owner); }
function runImpact(s, hit) { for (const f of s.owner.stats.hooks.onImpact) if (f(s, hit, s.owner)) return true; return false; }

/* 다인전(1:1 / 2:2 / 1:1:1:1) 대응 적 타겟 탐색 */
function isHostile(a, b) {
  if (!a || !b || a.id === b.id) return false;
  if (G.mode === '2v2') return a.team !== b.team;
  return true;
}

function enemyTank(owner, refX = null, refY = null) {
  const sx = refX !== null ? refX : owner.x;
  const sy = refY !== null ? refY : owner.y;
  let best = null, bestD = Infinity;
  for (const p of players) {
    if (!p.alive || !isHostile(owner, p)) continue;
    const d = Math.hypot(p.x - sx, p.y - sy);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function hostileTanks(owner) {
  return players.filter(p => p.alive && isHostile(owner, p));
}

/* ============================ 2. 카드 시너지 정의 (8종) ============================ */
const SYNERGY_DEFS = [
  {
    id: 'storm', req: ['lightning', 'tesla'], icon: '⛈️', name: '슈퍼 뇌우', color: '#00e5ff',
    desc: '번개 낙뢰 범위 +200px & 연쇄 감전!',
    apply(s) { s.synStorm = true; }
  },
  {
    id: 'apocalypse', req: ['volcano', 'meteor'], icon: '☄️', name: '종말의 날', color: '#ff3d00',
    desc: '화산 분출 시 하늘에서 추가 운석 2발 낙하!',
    apply(s) { s.synApocalypse = true; }
  },
  {
    id: 'supernova', req: ['nuke', 'blackhole'], icon: '🌌', name: '특이점 붕괴', color: '#d500f9',
    desc: '블랙홀 소멸 시 초대형 핵폭발 연쇄 발생!',
    apply(s) { s.synSupernova = true; }
  },
  {
    id: 'vampire', req: ['leech', 'poison'], icon: '🩸', name: '역병의 군주', color: '#ff1744',
    desc: '맹독 구름의 지속 피해도 내 체력으로 흡혈!',
    apply(s) { s.synVampire = true; s.leech += 0.2; }
  },
  {
    id: 'gatling', req: ['burst', 'buckshot'], icon: '🔥', name: '지옥의 개틀링', color: '#ffd740',
    desc: '발사 탄수 +1발 추가 & 연사 속도 초고속화!',
    apply(s) { s.synGatling = true; s.shots += 1; s.shotDelay = 0.03; }
  },
  {
    id: 'ram', req: ['heavy', 'knockback'], icon: '🐏', name: '공성 파쇄추', color: '#ffab91',
    desc: '충격파 밀치기 ×1.7 & 공격력 +15%!',
    apply(s) { s.synRam = true; s.damage *= 1.15; }
  },
];

/* ============================ 3. 카드 효과 훅 구현 ============================ */
function hookBounce(s, hit) {
  if (hit.type === 'tank' || s.bouncesLeft <= 0) return false;
  const ok = hit.type === 'wall' ? (bounceWall(s, hit.side), true) : bounceTerrain(s);
  if (ok) {
    s.bouncesLeft--;
    s.banked = true;
    s.damage *= 1.22;
    s.radius *= 1.12;
    s.r *= 1.1;
    G.floaters.push({ x: s.x, y: s.y - 20, text: '🏀 바운스 증폭!', color: '#ff9100', t: 0, life: 0.7 });
  }
  return ok;
}
function hookCluster(s, owner) {
  if (s.child || s.split) return;
  s.split = true; s.dead = true;
  const lv = owner.stats.cluster;
  const n = 2 + lv * 2;
  for (let i = 0; i < n; i++) {
    const f = i - (n - 1) / 2;
    const c = makeShell(owner, s.x, s.y, s.vx + f * (130 / (n - 1)), rand(-15, 40), {
      r: s.r * (0.72 + lv * 0.05), damage: s.damage * (1.4 + 0.25 * (lv - 1)) / n, radius: s.radius * 0.68, split: true, apex: true, age: 0.3,
      bouncesLeft: s.bouncesLeft, angle: s.angle, volley: s.volley, k: (s.k || 1) * procFactor(n)
    });
    if (owner.stats.homing) c.homeTarget = enemyTank(owner, s.x, s.y);
    G.shells.push(c);
  }
  Sfx.pop();
  burst(s.x, s.y, 12 + lv * 5, { colors: ['#fff', '#ffd180', '#ffab40'], speed: 180 + lv * 40, life: 0.45, size: 3.5, grav: 0.2, kind: 'spark' });
}
function hookAirstrike(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.airstrike;
  const count = 2 + lv * 2;
  const targetX = ctx_.x;
  Sfx.airstrike();
  for (let i = 0; i < count; i++) {
    const offset = (i - (count - 1) / 2) * (36 - Math.min(14, lv * 3)) + rand(-8, 8);
    G.pending.push({
      t: 0.32 + i * 0.07, owner,
      custom: { x: clamp(targetX + offset, 20, WW - 20), y: -30, vx: G.wind * 2, vy: 660 + lv * 30, damage: 6 + lv * 3, radius: ctx_.radius * (0.65 + lv * 0.1) }
    });
  }
}
function hookHomingLock(s, owner) { if (!s.child) s.homeTarget = enemyTank(owner, s.x, s.y); }
function hookHomingSteer(s, dt, owner) {
  let t = s.homeTarget;
  if (!t || !t.alive) t = s.homeTarget = enemyTank(owner, s.x, s.y);
  if (!t || !t.alive) return;
  const lv = owner.stats.homing;
  const tx = t.x, ty = t.y - 14 * t.stats.tankScale;
  const dist = Math.hypot(tx - s.x, ty - s.y);
  if (dist > 150 + lv * 35) return;
  const sp = Math.max(250, Math.hypot(s.vx, s.vy) * 0.998);
  const cur = Math.atan2(s.vy, s.vx);
  let d = Math.atan2(ty - s.y, tx - s.x) - cur;
  while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
  const rate = (0.45 + 0.2 * lv) * (owner.stats.shots > 1 ? 0.6 : 1);
  const na = cur + clamp(d, -rate * dt, rate * dt);
  s.vx = Math.cos(na) * sp; s.vy = Math.sin(na) * sp;
}
function hookPoison(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.poison;
  const r = 75 + lv * 22;
  const dmg = 14 + lv * 5;
  G.poisons.push({ x: ctx_.x, y: ctx_.y, r, dmg, ownerId: owner.id, turnsLeft: 1 + lv });
  Sfx.poison();
}
function hookBlackhole(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.blackhole;
  if (G.fields.some(f => f.type === 'blackhole' && Math.abs(f.x - ctx_.x) < 150)) return;
  spawnBlackhole(ctx_.x, ctx_.y, owner, 1.4 + 0.35 * (lv - 1), 1 + 0.35 * (lv - 1));
}
function hookVolcano(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.volcano;
  const count = 3 + lv * 2;
  for (let i = 0; i < count; i++) {
    const ang = -Math.PI * (0.18 + 0.64 * (i / Math.max(1, count - 1))) + rand(-0.08, 0.08);
    const spd = rand(320, 520 + lv * 30);
    G.shells.push(makeShell(owner, ctx_.x, ctx_.y - 12, Math.cos(ang) * spd, Math.sin(ang) * spd, {
      r: 4.2 + lv * 0.4, damage: 7 + lv * 2, radius: ctx_.radius * 0.6, child: true, apex: true, age: 0.3, isLava: true
    }));
  }
  burst(ctx_.x, ctx_.y, 18 + lv * 6, { colors: ['#ff3d00', '#ff9100', '#ffd54f'], speed: 340, life: 0.7, size: 4, kind: 'spark' });
  if (owner.stats.synApocalypse) {
    G.floaters.push({ x: ctx_.x, y: ctx_.y - 50, text: '☄️ 종말의 날 시너지!', color: '#ff3d00', t: 0, life: 1.0 });
    for (let k = 0; k < 2; k++) {
      G.pending.push({
        t: 0.2 + k * 0.15, owner,
        custom: { x: clamp(ctx_.x + rand(-180, 180), 40, WW - 40), y: -40, vx: rand(-80, 80), vy: 700, damage: 12, radius: ctx_.radius * 0.85 }
      });
    }
  }
}
function hookMeteor(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.meteor;
  const count = 3 + lv * 2;
  Sfx.airstrike();
  for (let i = 0; i < count; i++) {
    const mx = rand(120, WW - 120);
    G.pending.push({
      t: 0.22 + i * 0.1, owner,
      custom: { x: mx, y: -40, vx: rand(-150, 150), vy: 690, damage: 10 + lv * 3, radius: ctx_.radius * (0.75 + lv * 0.1) }
    });
  }
}
function hookLightning(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.lightning;
  const range = (320 + lv * 80) + (owner.stats.synStorm ? 200 : 0);
  const targets = hostileTanks(owner).filter(e => Math.hypot(e.x - ctx_.x, (e.y - 15) - ctx_.y) < range);
  if (!targets.length) return;
  Sfx.lightning();
  const hitList = owner.stats.synStorm ? targets : [targets[0]];
  for (const e of hitList) {
    for (let k = 0; k < lv; k++) {
      G.lightnings.push({ x0: ctx_.x + rand(-15, 15), y0: ctx_.y, x1: e.x + rand(-10, 10), y1: e.y - 16, t: 0, life: 0.35 + k * 0.08 });
    }
    damageTank(e, 11 + lv * 6 + (owner.stats.synStorm ? 6 : 0), '#00e5ff', owner);
  }
}
function hookChainBomb(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.chainbomb;
  const dir = ctx_.shell.vx >= 0 ? 1 : -1;
  for (let i = 1; i <= 1 + lv; i++) {
    G.pending.push({
      t: i * 0.16, owner,
      chainBoom: { x: clamp(ctx_.x + dir * i * 62, 20, WW - 20), damage: 12 + lv * 4, radius: ctx_.radius * (0.75 + lv * 0.1) }
    });
  }
}
function hookJackpot(s, owner) {
  if (s.child) return;
  const lv = owner.stats.jackpot;
  const winChance = Math.min(0.85, 0.35 + lv * 0.15);
  const mult = RNG.next() < winChance ? rand(1.6 + lv * 0.2, 2.2 + lv * 0.4) : rand(0.65, 0.95);
  s.damage *= mult;
  s.radius *= (0.85 + mult * 0.28);
  s.r *= (0.9 + mult * 0.25);
  if (mult >= 1.6) {
    G.floaters.push({ x: owner.x, y: owner.y - 75, text: `🎰 대박! ×${mult.toFixed(1)}!`, color: '#ffd54f', t: 0, life: 1.2 });
  } else {
    G.floaters.push({ x: owner.x, y: owner.y - 75, text: `🎰 꽝... ×${mult.toFixed(1)}`, color: '#b0bec5', t: 0, life: 1.0 });
  }
}
function hookMirror(s, owner) {
  if (s.child || s.mirrored) return;
  s.mirrored = true;
  const lv = owner.stats.mirror;
  for (let i = 1; i <= lv; i++) {
    const spreadAng = (i * 0.14) * (i % 2 === 1 ? 1 : -1);
    const spd = Math.hypot(s.vx, s.vy);
    const baseAng = Math.atan2(s.vy, s.vx) + spreadAng;
    const clone = makeShell(owner, s.x, s.y, Math.cos(baseAng) * spd, Math.sin(baseAng) * spd, {
      r: s.r * 0.85, damage: s.damage * 0.55, radius: s.radius * 0.8, mirrored: true, age: 0.1, bouncesLeft: s.bouncesLeft, volley: s.volley
    });
    clone.k = (s.k || 1) * procFactor(lv + 1);
    G.shells.push(clone);
  }
  s.k = (s.k || 1) * procFactor(lv + 1);
  G.floaters.push({ x: owner.x, y: owner.y - 65, text: `🪞 거울 분신 ×${lv + 1}!`, color: '#80d8ff', t: 0, life: 1.0 });
}
function hookSawblade(s, hit, owner) {
  if (hit.type !== 'terrain' || s.sawed || owner.stats.sawblade <= 0) return false;
  const lv = owner.stats.sawblade;
  s.sawing = true;
  s.sawed = true;
  // 가장 가까운 적 쪽으로 방향을 잡고 질주
  const e = enemyTank(owner, s.x, s.y);
  s.sawDir = e ? (e.x >= s.x ? 1 : -1) : (s.vx >= 0 ? 1 : -1);
  s.sawTime = 1.6 + lv * 0.55;
  s.damage = Math.max(30, s.damage * (1.2 + lv * 0.15));
  s.radius *= 1.15;
  Sfx.drill();
  return true;
}

function hookHeavy(ctx_, owner) {
  if (ctx_.shell.child) return;
  G.rings.push({ x: ctx_.x, y: ctx_.y, max: ctx_.radius * 2, t: 0, life: 0.45, color: '188,170,164' });
  burst(ctx_.x, ctx_.y, 16, { colors: ['#eceff1', '#90a4ae', '#546e7a'], speed: 430, life: 0.9, size: 5.5, ground: true, spread: 2.4, kind: 'debris' });
  G.shake = Math.max(G.shake, 20); Sfx.thud();
}
function hookKnockback(ctx_, owner) {
  if (ctx_.shell.child) return;
  const st = owner.stats, lv = st.knockback;
  const range = ctx_.radius * 2.2;
  const force = (230 + lv * 90) * (st.synRam ? 1.7 : 1);
  for (const e of hostileTanks(owner)) {
    if (Math.hypot(e.x - ctx_.x, (e.y - 15) - ctx_.y) >= range) continue;
    const dir = e.x >= ctx_.x ? 1 : -1;
    e.air = true;
    e.vx += dir * force;
    e.vy = -force * 0.75;
    damageTank(e, 4 + lv * 4, '#ffab91', owner);
  }
  G.rings.push({ x: ctx_.x, y: ctx_.y, max: range, t: 0, life: 0.4, color: '255,171,145' });
}

function hookBanana(ctx_, owner) {
  if (ctx_.shell.child) return;
  const count = 2 + owner.stats.banana;
  for (let i = 0; i < count; i++) {
    G.shells.push(makeShell(owner, ctx_.x, ctx_.y - 14, (i - (count - 1) / 2) * 110 + rand(-30, 30), rand(-350, -250), {
      r: 7, damage: 9, radius: 32, child: true, apex: true, age: 0.3, hops: 1, icon: '🍌'
    }));
  }
  Sfx.pop();
}

function spawnCritter(ctx_, owner, o) {
  const x = clamp(o.x, 12, WW - 12);
  const e = enemyTank(owner, x, ctx_.y);
  G.fields.push(Object.assign({ type: 'critter', y: ctx_.y, owner, t: -(o.delay || 0), dir: e && e.x < x ? -1 : 1 }, o, { x }));
}
function nearEnemy(ctx_, owner, range) {
  const e = enemyTank(owner, ctx_.x, ctx_.y);
  return e && Math.hypot(e.x - ctx_.x, (e.y - 15) - ctx_.y) <= range ? e : null;
}
function toast(x, y, text, color) {
  G.floaters.push({ x, y, text, color, t: 0, life: 1.3 });
}
function hookBee(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.bee, count = 3 + lv;
  for (let i = 0; i < count; i++) {
    spawnCritter(ctx_, owner, { icon: '🐝', x: ctx_.x + (i - (count - 1) / 2) * 20, delay: i * 0.05, speed: 640, life: 1.1, damage: 4 + lv, radius: 24, fly: true, size: 20 });
  }
  toast(ctx_.x, ctx_.y - 55, '🐝 벌집을 건드렸다!', '#ffca28');
}
function hookFirework(ctx_, owner) {
  if (ctx_.shell.child) return;
  const count = 4 + owner.stats.firework * 2;
  for (let i = 0; i < count; i++) {
    const a = -Math.PI * (0.15 + 0.7 * i / (count - 1));
    G.shells.push(makeShell(owner, ctx_.x, ctx_.y - 14, Math.cos(a) * 330, Math.sin(a) * 420, {
      r: 5, damage: 6, radius: 28, child: true, apex: true, age: 0.3, icon: '✨'
    }));
  }
  Sfx.pop();
  burst(ctx_.x, ctx_.y - 20, 26, { colors: ['#ff4081', '#ffea00', '#00e5ff', '#76ff03'], speed: 380, life: 0.8, size: 3.5, kind: 'spark' });
}

function hookRepair(p) {
  const heal = Math.min(p.roundMaxHp - p.hp, Math.round(p.roundMaxHp * 0.07 * p.stats.repair));
  if (heal <= 0) return;
  p.hp += heal;
  G.floaters.push({ x: p.x, y: p.y - 70, text: `👼 +${heal}`, color: '#fff59d', t: 0, life: 1.2 });
}

function hookNukeCard(ctx_, owner) {
  if (!legendOnce(ctx_, 'nuke')) return;
  legendCutin(owner, 'nuke');
  const lv = owner.stats.nuke;
  for (const e of legendFoes(owner)) {
    if (Math.hypot(e.x - ctx_.x, (e.y - 15) - ctx_.y) < 170 + lv * 15) legendHit(owner, e, 0.4, lv, '#c6ff00');
  }
  startNukeFx(ctx_.x, ctx_.y, 0.45);
  G.poisons.push({ x: ctx_.x, y: ctx_.y, r: 100, dmg: 7 + lv * 5, turnsLeft: 3, ownerId: owner.id });
  G.screenFlash = Math.max(G.screenFlash, 0.8);
  G.shake = Math.max(G.shake, 30);
  Sfx.nuke();
}

function hookChicken(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.chicken;
  const dir = ctx_.shell.vx >= 0 ? 1 : -1;
  for (let i = 0; i < 3 + lv; i++) {
    G.pending.push({
      t: 0.12 + i * 0.07, owner,
      custom: { x: clamp(ctx_.x + dir * (i - 1) * 48, 20, WW - 20), y: Math.max(140, ctx_.y - 230), vx: dir * 30, vy: 420, damage: 6 + lv, radius: 28, icon: '🥚' }
    });
  }
  toast(ctx_.x, Math.max(170, ctx_.y - 250), '🐔 꼬꼬댁! 달걀 폭격', '#fff59d');
}
function hookCactus(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.cactus, count = 5 + lv * 2;
  for (let i = 0; i < count; i++) {
    const a = -Math.PI * (0.08 + 0.84 * i / (count - 1));
    G.shells.push(makeShell(owner, ctx_.x, ctx_.y - 14, Math.cos(a) * 300, Math.sin(a) * 300, {
      r: 5, damage: 5 + lv, radius: 24, child: true, apex: true, age: 0.3, icon: '🌵'
    }));
  }
  Sfx.pop();
}
function hookHammer(ctx_, owner) {
  if (ctx_.shell.child) return;
  const lv = owner.stats.hammer;
  const e = nearEnemy(ctx_, owner, 120 + lv * 30);
  if (!e) return;
  G.pending.push({
    t: 0.45, owner,
    custom: { x: e.x, y: Math.max(120, e.y - 220), vx: -G.wind * 1.5, vy: 520, damage: 16 + lv * 8, radius: 42, icon: '🔨', size: 54, r: 10 }
  });
  toast(e.x, e.y - 90, '🔨 뿅!', '#ffab40');
}
const CARD_DEFS = {
  chicken: {
    icon: '🐔', name: '폭탄 암탉', short: '암탉', cat: '장난 카드', color: '#fff176',
    desc: ['암탉이 날아가며 폭탄 달걀 4개 투하', '★중첩: 달걀 수·피해 증가'],
    apply(s) { s.chicken += 1; addHook(s, 'onExplode', hookChicken); }
  },
  cactus: {
    icon: '🌵', name: '선인장 폭발', short: '선인장', cat: '탄환 변형', color: '#8bc34a',
    desc: ['착탄 시 가시 7발이 사방으로 발사', '★중첩: 가시 +2발 (자폭 주의)'],
    apply(s) { s.cactus += 1; addHook(s, 'onExplode', hookCactus); }
  },
  hammer: {
    icon: '🔨', name: '천벌의 뿅망치', short: '뿅망치', cat: '지원 포격', color: '#ffab40',
    desc: ['적 근처 착탄 시 머리 위로 망치 낙하', '★중첩: 발동 범위·피해 증가'],
    apply(s) { s.hammer += 1; addHook(s, 'onExplode', hookHammer); }
  },
  whale: {
    icon: '🐋', name: '하늘 고래', short: '고래', cat: '전설 병기', color: '#40c4ff',
    desc: ['고래 추락 + 해일 · 직격 시 체력 약 58%', '★중첩: 피해·범위 증가'],
    apply(s) { s.whale += 1; addHook(s, 'onExplode', hookWhale); }
  },
  cluster: {
    icon: '🎆', name: '공중 분열탄', short: '분열', cat: '탄환 변형', color: '#f06292',
    desc: ['최고점에서 부채꼴 자탄 4발 분열', '★중첩: 자탄 수(+2발) 및 위력 폭증'],
    apply(s) { s.cluster += 1; addHook(s, 'onApex', hookCluster); }
  },
  airstrike: {
    icon: '✈️', name: '공중 폭격', short: '폭격', cat: '지원 포격', color: '#ff7043',
    desc: ['착탄 후 하늘에서 폭격탄 4발 낙하', '★중첩: 낙하 미사일 수·범위 융단폭격'],
    apply(s) { s.airstrike += 1; addHook(s, 'onExplode', hookAirstrike); }
  },
  homing: {
    icon: '🎯', name: '유도탄', short: '유도', cat: '탄환 변형', color: '#26c6da',
    desc: ['적 가까이에서 살짝 휘어짐 · 공격력 -10%', '★중첩: 유도 거리·선회력 소폭 증가'],
    apply(s) { s.homing += 1; s.damage *= 0.9; addHook(s, 'onApex', hookHomingLock); addHook(s, 'onUpdate', hookHomingSteer); }
  },
  poison: {
    icon: '☣️', name: '맹독탄', short: '맹독', cat: '지형 제어', color: '#76ff03',
    desc: ['2턴간 독구름 생성 (턴당 19 피해)', '★시너지(흡혈): 독 피해도 체력 흡수'],
    apply(s) { s.poison += 1; addHook(s, 'onExplode', hookPoison); }
  },
  bouncer: {
    icon: '🏀', name: '탱탱볼', short: '탱탱볼', cat: '탄환 변형', color: '#ff9100',
    desc: ['지형·벽에 2회 튕기며 위력 +22% 증폭', '★중첩: 바운스 횟수 +2회씩 추가 증가'],
    apply(s) { s.bounces += 2; addHook(s, 'onImpact', hookBounce); }
  },
  burst: {
    icon: '🔫', name: '3연발 사격', short: '3연발', cat: '화력 강화', color: '#ffca28',
    desc: ['3발 연속 발사 · 총 화력 약 1.5배', '★시너지(산탄): 지옥의 개틀링 기관포'],
    apply(s) { s.shots += 2; }
  },
  blackhole: {
    icon: '🕳️', name: '미니 블랙홀', short: '블랙홀', cat: '지형 제어', color: '#b388ff',
    desc: ['1.4초간 블랙홀 생성해 적을 끌어당김', '★시너지(핵탄두): 소멸 시 특이점 핵폭발'],
    apply(s) { s.blackhole += 1; addHook(s, 'onExplode', hookBlackhole); }
  },
  giant: {
    icon: '🦖', name: '거대화', short: '거대', cat: '탱크 개조', color: '#ffa726',
    desc: ['체력·폭발 반경 ×1.35 · 포탄도 거대화', '★중첩: 장갑·가시·포신을 두른 보스 탱크'],
    apply(s) { s.maxHp *= 1.35; s.blastRadius *= 1.35; s.tankScale *= 1.35; s.shellSize *= 1.45; }
  },
  glass: {
    icon: '🔮', name: '유리 대포', short: '유리대포', cat: '하이리스크', color: '#e040fb', curse: true,
    desc: ['공격력 ×1.6 증가 / 최대 체력 -30%', '★중첩: 스치면 즉사급 한방 화력 완성'],
    apply(s) { s.damage *= 1.6; s.maxHp *= 0.7; }
  },
  leech: {
    icon: '🧛', name: '흡혈 박쥐', short: '흡혈', cat: 'ROUNDS 엽기', color: '#ff1744',
    desc: ['입힌 피해의 30%만큼 내 체력 회복', '★시너지(맹독): 독구름 피해도 흡혈'],
    apply(s) { s.leech += 0.3; }
  },
  phoenix: {
    icon: '🔥', name: '불사조 부활', short: '부활', cat: 'ROUNDS 엽기', color: '#ff6d00',
    desc: ['사망 시 체력 30%로 1회 즉시 부활', '★중첩: 라운드당 부활 목숨 +1개 추가'],
    apply(s) { s.phoenix += 1; }
  },
  volcano: {
    icon: '🌋', name: '화산 분화', short: '화산', cat: '대환장 난장판', color: '#ff3d00',
    desc: ['착탄 지점에서 용암 불덩이 5개 분출', '★시너지(유성우): 종말의 날 추가 운석'],
    apply(s) { s.volcano += 1; addHook(s, 'onExplode', hookVolcano); }
  },
  nuke: {
    icon: '☢️', name: '전술 핵탄두', short: '핵폭탄', cat: '대환장 난장판', color: '#c6ff00',
    desc: ['초대형 핵폭발: 적 최대 체력 40% + 낙진', '★시너지(블랙홀): 특이점 붕괴 연쇄'],
    apply(s) { s.nuke += 1; s.blastRadius *= 2.1; s.damage *= 1.65; s.shellSize *= 1.45; addHook(s, 'onExplode', hookNukeCard); }
  },
  meteor: {
    icon: '☄️', name: '유성우 폭격', short: '유성우', cat: '대환장 난장판', color: '#ff9100',
    desc: ['폭발 후 하늘에서 무작위 운석 5발 낙하', '★시너지(화산): 종말의 날 시너지 발동'],
    apply(s) { s.meteor += 1; addHook(s, 'onExplode', hookMeteor); }
  },
  lightning: {
    icon: '⚡', name: '연쇄 번개', short: '번개', cat: '대환장 난장판', color: '#00e5ff',
    desc: ['반경 400px 내 적에게 벼락 (17 피해)', '★시너지(테슬라): 슈퍼 뇌우 광역 감전'],
    apply(s) { s.lightning += 1; addHook(s, 'onExplode', hookLightning); }
  },
  buckshot: {
    icon: '💥', name: '샷건 산탄포', short: '산탄포', cat: '대환장 난장판', color: '#ffd740',
    desc: ['산탄 6발 동시 발사 · 모든 탄에 능력 발동', '★시너지(3연발): 지옥의 개틀링 난사'],
    apply(s) { s.buckshot += 1; s.shots += 5; s.shotDelay = 0.02; }
  },
  chainbomb: {
    icon: '💣', name: '연쇄 유폭탄', short: '연쇄폭발', cat: '대환장 난장판', color: '#ff6e40',
    desc: ['진행 방향으로 2연속 도미노 추가 폭발', '★중첩: 전장을 가로지르는 연쇄 대폭발'],
    apply(s) { s.chainbomb += 1; addHook(s, 'onExplode', hookChainBomb); }
  },
  jackpot: {
    icon: '🎰', name: '룰렛 대박탄', short: '룰렛탄', cat: '대환장 난장판', color: '#ffd54f',
    desc: ['발사마다 0.65배(꽝) ~ 2.6배(대박!) 변동', '★중첩: 대박 확률 급상승 & 최대 4배수 돌파'],
    apply(s) { s.jackpot += 1; addHook(s, 'onFire', hookJackpot); }
  },
  mirror: {
    icon: '🪞', name: '거울 분신탄', short: '분신탄', cat: '신규 대환장', color: '#80d8ff',
    desc: ['발사 시 추가 환영 분신탄 1발 동시 사출', '★시너지(웜홀): 차원 균열 분신 폭격'],
    apply(s) { s.mirror += 1; addHook(s, 'onFire', hookMirror); }
  },
  sawblade: {
    icon: '🪚', name: '지형 톱날탄', short: '톱날탄', cat: '신규 대환장', color: '#cfd8dc',
    desc: ['착지하면 적을 향해 질주하는 대형 톱날 · 강타', '★중첩: 질주 거리·갈아버리는 피해 대폭 증가'],
    apply(s) { s.sawblade += 1; addHook(s, 'onImpact', hookSawblade); }
  },
  armor: {
    icon: '🛡️', name: '강화 장갑', short: '장갑', cat: '기본 강화', color: '#90a4ae',
    desc: ['받는 피해 18% 감소 · 방어막 장착', '★중첩: 방어막이 더 단단해짐'],
    apply(s) { s.armor += 1; }
  },
  heavy: {
    icon: '🪨', name: '묵직한 철갑탄', short: '철갑', cat: '기본 강화', color: '#bcaaa4',
    desc: ['공격력 ×1.3 · 쇠구슬이 쾅! 하고 내려찍음', '★시너지(충격파): 공성 파쇄추 각성'],
    apply(s) { s.damage *= 1.3; s.shellSize *= 1.35; s.blastRadius *= 1.06; addHook(s, 'onExplode', hookHeavy); }
  },
  knockback: {
    icon: '👊', name: '충격파탄', short: '충격파', cat: '기본 강화', color: '#ff8a65',
    desc: ['착탄 시 주변 적을 밀쳐내고 추가 피해', '★시너지(철갑): 공성 파쇄추'],
    apply(s) { s.knockback += 1; addHook(s, 'onExplode', hookKnockback); }
  },
  banana: {
    icon: '🍌', name: '통통 바나나', short: '바나나', cat: '장난 카드', color: '#ffd600',
    desc: ['폭발하면 바나나 3개가 튀어올라 연쇄 폭발', '★중첩: 바나나 개수 증가'],
    apply(s) { s.banana += 1; addHook(s, 'onExplode', hookBanana); }
  },
  bee: {
    icon: '🐝', name: '성난 벌떼', short: '벌떼', cat: '장난 카드', color: '#ffca28',
    desc: ['착탄 후 벌들이 날아가 적을 연속 공격', '★중첩: 벌 마릿수·침 피해 증가'],
    apply(s) { s.bee += 1; addHook(s, 'onExplode', hookBee); }
  },
  firework: {
    icon: '🎇', name: '폭죽 축제', short: '폭죽', cat: '장난 카드', color: '#ff4081',
    desc: ['착탄 지점에서 폭죽 6발이 사방으로', '★중첩: 폭죽 +2발'],
    apply(s) { s.firework += 1; addHook(s, 'onExplode', hookFirework); }
  },
  satellite: {
    icon: '🛰️', name: '궤도 폭격 위성', short: '위성', cat: '전설 병기', color: '#ff5252',
    desc: ['거대 광선이 휩씀 · 적 최대 체력 50%', '★중첩: 휩쓰는 폭·피해 증가'],
    apply(s) { s.satellite += 1; addHook(s, 'onExplode', hookSatellite); }
  },
  dragon: {
    icon: '🐉', name: '용의 강림', short: '드래곤', cat: '전설 병기', color: '#ff6d00',
    desc: ['용이 내리꽂혀 불바다 · 직격 시 체력 약 58%', '★중첩: 강하 피해·화염 범위 증가'],
    apply(s) { s.dragon += 1; addHook(s, 'onExplode', hookDragon); }
  },
  angel: {
    icon: '👼', name: '수호 천사', short: '천사', cat: '전설 수호', color: '#fff59d',
    desc: ['착탄 시 빛기둥 폭격 (체력 약 40%)', '부활 1회 · 피해 감소 · 매 턴 회복'],
    apply(s) { s.angel += 1; s.maxHp *= 1.2; s.phoenix += 1; s.armor += 1; s.repair += 1; addHook(s, 'onTurnStart', hookRepair); addHook(s, 'onExplode', hookAngel); }
  },
  starfall: {
    icon: '🌠', name: '별의 심판', short: '별심판', cat: '전설 병기', color: '#fff176',
    desc: ['심판의 빛 5줄기 · 직격 시 체력 약 58%', '★중첩: 심판 피해 증가'],
    apply(s) { s.starfall += 1; addHook(s, 'onExplode', hookStarfall); }
  },
};

const CARD_POOL = Object.keys(CARD_DEFS);
function computeStats(cardIds) {
  const s = newStats();
  const ids = cardIds.slice().sort((a, b) => CARD_POOL.indexOf(a) - CARD_POOL.indexOf(b));
  for (const id of ids) CARD_DEFS[id].apply(s);

  // 시너지 판정 및 적용
  const set = new Set(ids);
  for (const syn of SYNERGY_DEFS) {
    if (syn.req.every(r => set.has(r))) {
      s.synergies.push(syn);
      syn.apply(s);
    }
  }

  // 연사: 한 발은 약해지지만 탄이 늘수록 총 화력은 확실히 늘어남 (3발 1.55배, 9발 2.4배)
  if (s.shots > 1) s.damage *= Math.pow(s.shots, -0.6);
  s.maxHp = Math.max(30, Math.round(s.maxHp));
  return s;
}
