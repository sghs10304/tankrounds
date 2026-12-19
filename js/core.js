'use strict';

/* ============================ 1. 상수 및 유틸리티 ============================ */
const W = 1600, H = 900; // 화면 크기
let WW = W; // 맵(월드) 폭: 라운드와 모드에 따라 넓어짐
const BEDROCK = 36;
const GRAVITY = 560;
const WIND_ACCEL = 10;
const MAX_WIND = 10;
const MOVE_SPEED = 130;
const AIM_SPEED = 55;
const POWER_PERIOD = 2.4;
const MAX_SHELL_SPEED = 1150;
const BASE_HW = 16;
const BARREL_LEN = 34, PIVOT_Y = 22;
let WINS_TO_MATCH = 5; // 게임 시작 전 투표로 3·5·7 중에서 정함
const SUDDEN_DEATH_TURN = 14; // 이 턴을 넘기면 서든데스 발동
const TAU = Math.PI * 2;
const FONT = "'Noto Sans KR','Malgun Gothic','Apple SD Gothic Neo',sans-serif";

const canvas = document.getElementById('game');
let ctx = canvas.getContext('2d'); // 프로필 미리보기에서 잠시 바꿔 씀
const clamp = (v, a, b) => v < a ? a : (v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;

/* ============================ 2. 결정론적 시드 난수 (RNG) ============================ */
const RNG = {
  seed: 123456789,
  setSeed(s) {
    this.seed = (s >>> 0) || 123456789;
  },
  next() {
    let t = (this.seed += 0x6D2B79F5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
};

const rand = (a, b) => a + RNG.next() * (b - a);
const fxRand = (a, b) => a + Math.random() * (b - a);

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = (RNG.next() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => clamp(Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt), 0, 255);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

/* ============================ 3. 오디오 엔진 ============================ */
const Sfx = (() => {
  let ac = null, master = null, nbuf = null, co = null, cg = null;
  const ok = () => !!ac;
  // 동시 발음 수 제한: 탄이 수십~수백 발이어도 소리 노드가 폭증해 렉이 나지 않도록
  let voices = 0, lastExp = 0;
  const VOICE_MAX = 20;
  const voiceOn = src => { voices++; let done = false; const end = () => { if (!done) { done = true; voices--; } }; src.onended = end; setTimeout(end, 1600); };

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain(); master.gain.value = 0.55; master.connect(ac.destination);
    const n = ac.sampleRate * 2;
    nbuf = ac.createBuffer(1, n, ac.sampleRate);
    const d = nbuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  function tone(o) {
    if (!ok()) return;
    const { type = 'sine', f0 = 440, f1 = null, dur = 0.2, vol = 0.3, delay = 0, attack = 0.005 } = o;
    if (voices >= VOICE_MAX) return;
    const t = ac.currentTime + delay;
    const os = ac.createOscillator(), g = ac.createGain();
    os.type = type; os.frequency.setValueAtTime(f0, t);
    if (f1) os.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    os.connect(g); g.connect(master);
    os.start(t); os.stop(t + dur + 0.05); voiceOn(os);
  }
  function noise(o) {
    if (!ok()) return;
    const { dur = 0.3, vol = 0.4, f0 = 1000, f1 = 200, type = 'lowpass', q = 1, delay = 0 } = o;
    if (voices >= VOICE_MAX) return;
    const t = ac.currentTime + delay;
    const src = ac.createBufferSource(); src.buffer = nbuf; src.loop = true;
    const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random() * 0.8); src.stop(t + dur + 0.05); voiceOn(src);
  }
  return {
    init,
    shoot(power) { noise({ dur: 0.2, vol: 0.5, f0: 1600, f1: 250, type: 'bandpass', q: 0.8 }); tone({ type: 'square', f0: 240 + power, f1: 60, dur: 0.25, vol: 0.2 }); },
    chargeStart() {
      if (!ok() || co) return;
      co = ac.createOscillator(); cg = ac.createGain();
      co.type = 'sawtooth'; co.frequency.value = 110; cg.gain.value = 0.0001;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      co.connect(f); f.connect(cg); cg.connect(master); co.start();
      cg.gain.setTargetAtTime(0.09, ac.currentTime, 0.03);
    },
    chargeUpdate(pct) { if (co) co.frequency.setTargetAtTime(110 + pct * 5, ac.currentTime, 0.03); },
    chargeStop() { if (!co) return; const o = co, g = cg; co = cg = null; g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.03); o.stop(ac.currentTime + 0.15); },
    explosion(radius) { const nowT = ac ? ac.currentTime : 0; if (radius < 120 && nowT - lastExp < 0.045) return; lastExp = nowT; const d = 0.45 + radius / 90; noise({ dur: d, vol: 0.9, f0: 2200, f1: 70 }); tone({ type: 'sine', f0: 140, f1: 28, dur: d, vol: 0.8 }); },
    hit() { tone({ type: 'square', f0: 900, f1: 200, dur: 0.12, vol: 0.18 }); },
    bounce() { tone({ type: 'triangle', f0: 380, f1: 760, dur: 0.1, vol: 0.2 }); },
    thud() { tone({ type: 'sine', f0: 90, f1: 40, dur: 0.18, vol: 0.5 }); },
    ko() { tone({ type: 'sawtooth', f0: 400, f1: 40, dur: 1.0, vol: 0.3 }); noise({ dur: 1.1, vol: 0.8, f0: 3000, f1: 50 }); },
    cardMove() { tone({ type: 'square', f0: 660, dur: 0.05, vol: 0.08 }); },
    cardPick() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.35, vol: 0.22, delay: i * 0.07 })); },
    roundStart() { tone({ type: 'square', f0: 330, dur: 0.12, vol: 0.12 }); tone({ type: 'square', f0: 495, dur: 0.18, vol: 0.12, delay: 0.12 }); },
    pop() { tone({ type: 'square', f0: 760, f1: 260, dur: 0.12, vol: 0.18 }); },
    portal() { tone({ type: 'sine', f0: 300, f1: 1200, dur: 0.2, vol: 0.22 }); },
    crate() { [660, 880, 1100].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.18, vol: 0.2, delay: i * 0.05 })); },
    airstrike() { noise({ dur: 0.4, vol: 0.35, f0: 2400, f1: 400, type: 'bandpass', q: 2 }); },
    poison() { noise({ dur: 0.5, vol: 0.25, f0: 1200, f1: 600, type: 'highpass' }); },
    drill() { noise({ dur: 0.6, vol: 0.5, f0: 900, f1: 300, type: 'bandpass', q: 3 }); },
    phoenix() { [440, 554, 659, 880, 1108].forEach((f, i) => tone({ type: 'sawtooth', f0: f, dur: 0.3, vol: 0.2, delay: i * 0.05 })); },
    lightning() { noise({ dur: 0.25, vol: 0.6, f0: 3200, f1: 300, type: 'highpass' }); tone({ type: 'sawtooth', f0: 1200, f1: 120, dur: 0.2, vol: 0.3 }); },
    ufo() { tone({ type: 'sine', f0: 440, f1: 880, dur: 0.4, vol: 0.2 }); tone({ type: 'sine', f0: 880, f1: 440, dur: 0.4, vol: 0.2, delay: 0.4 }); },
    nuke() {
      noise({ dur: 3.2, vol: 1.0, f0: 1800, f1: 30 });
      tone({ type: 'sine', f0: 90, f1: 22, dur: 3.0, vol: 0.9 });
      tone({ type: 'sawtooth', f0: 220, f1: 30, dur: 1.6, vol: 0.35, delay: 0.1 });
    },
    siren() { for (let i = 0; i < 4; i++) tone({ type: 'sawtooth', f0: 520, f1: 980, dur: 0.38, vol: 0.14, delay: i * 0.4 }); },
    victory() { [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: i === 7 ? 0.9 : 0.22, vol: 0.25, delay: i * 0.12 })); },
    synergy() { [587, 740, 880, 1175].forEach((f, i) => tone({ type: 'triangle', f0: f, dur: 0.3, vol: 0.22, delay: i * 0.06 })); },
    hum(dur) {
      if (!ok()) return;
      const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(34, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
    },
  };
})();

/* ============================ 4. 지형 엔진 ============================ */
const BIOME_DEFS = {
  moon: {
    name: '달 표면 (저중력)', icon: '🌕',
    sky: ['#000005', '#050512', '#0d0e24', '#1c1d38'],
    mtn: ['#2b2d3d', '#1b1c28'],
    dirt: ['#a7a9b4', '#6b6d78', '#33343c'],
    crust: ['#8b8e9c', '#c7c9d3', '#f1f2f7'],
    debris: ['#a7a9b4', '#6b6d78', '#d5d7de'],
    speedMult: 0.95, fuelMult: 0.8, slide: 0, gravMult: 0.52
  },
  grass: {
    name: '초원 평원', icon: '🌿',
    sky: ['#070b24', '#1d1f4a', '#5a3466', '#c4627a'],
    mtn: ['#2d2150', '#221a40'],
    dirt: ['#93683c', '#5d3d22', '#2b1a0e'],
    crust: ['#3f8f2e', '#6fcf4f', '#a3ec78'],
    debris: ['#8a6038', '#5a3b21', '#6fcf4f', '#a67c4e'],
    speedMult: 1.0, fuelMult: 1.0, slide: 0
  },
  desert: {
    name: '작열하는 사막', icon: '🏜️',
    sky: ['#3b0d02', '#8c2d04', '#d95f0e', '#fec44f'],
    mtn: ['#7f2704', '#541902'],
    dirt: ['#e0a952', '#a87128', '#5e390d'],
    crust: ['#c78d2e', '#f5cb6c', '#fff3b0'],
    debris: ['#e0a952', '#a87128', '#f5cb6c', '#c78d2e'],
    speedMult: 0.9, fuelMult: 1.45, slide: 0
  },
  tundra: {
    name: '혹한의 툰드라', icon: '❄️',
    sky: ['#020c1b', '#0a2540', '#1d4e78', '#7cc6fe'],
    mtn: ['#10375c', '#09223b'],
    dirt: ['#547285', '#324857', '#18252e'],
    crust: ['#7ec8e3', '#d4f1f9', '#ffffff'],
    debris: ['#7ec8e3', '#d4f1f9', '#547285', '#ffffff'],
    speedMult: 1.15, fuelMult: 0.85, slide: 1
  },
  swamp: {
    name: '독안개 늪지대', icon: '🐊',
    sky: ['#041208', '#0d2b16', '#1e4d26', '#4c8538'],
    mtn: ['#103318', '#081f0d'],
    dirt: ['#344724', '#202e15', '#0f1709'],
    crust: ['#497326', '#8bc34a', '#ccff90'],
    debris: ['#344724', '#497326', '#8bc34a', '#202e15'],
    speedMult: 0.65, fuelMult: 1.25, slide: 0
  }
};

function makeBiomeDirt(biomeKey) {
  const b = BIOME_DEFS[biomeKey] || BIOME_DEFS.grass;
  const c = document.createElement('canvas'); c.width = WW; c.height = H;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 300, 0, H);
  g.addColorStop(0, b.dirt[0]); g.addColorStop(0.45, b.dirt[1]); g.addColorStop(1, b.dirt[2]);
  x.fillStyle = g; x.fillRect(0, 0, WW, H);
  for (let i = 0; i < 3000; i++) {
    x.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.08)';
    x.fillRect(fxRand(0, WW), fxRand(300, H), fxRand(2, 5), fxRand(2, 5));
  }
  if (b.veins) { // 흙 속을 가르는 빛나는 균열 (마계 등)
    x.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      let px = fxRand(0, WW), py = fxRand(340, H - 60);
      x.strokeStyle = b.veins; x.lineWidth = fxRand(1.2, 3);
      x.beginPath(); x.moveTo(px, py);
      for (let k = 0; k < 6; k++) { px += fxRand(-34, 34); py += fxRand(-8, 30); x.lineTo(px, py); }
      x.stroke();
    }
  }
  return c;
}

const Terrain = {
  top: new Float32Array(WW),
  mask: new Uint8Array(WW * H),
  cv: document.createElement('canvas'),
  biome: 'grass',
  steel: [], // 파괴 불가 블록
  isSteel(x, y) {
    return this.steel.some(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
  },
  applySteel(x0 = 0, x1 = WW - 1, draw = true) {
    for (const b of this.steel) {
      if (b.x > x1 || b.x + b.w < x0) continue;
      for (let y = b.y; y < b.y + b.h && y < H; y++) this.mask.fill(1, y * WW + b.x, y * WW + b.x + b.w);
      if (draw) drawSteelBlock(this.c, b);
    }
  },
  // 구덩이 그림은 모아뒀다가 한 번에 그린다 (판정용 mask는 즉시 갱신되므로 결과는 동일, 폭발이 몰릴 때만 빨라짐)
  cuts: [],
  airTop: 0, // 이 높이보다 위는 항상 빈 공간 (지형이 깎여도 보수적으로 유지)
  flushCuts() {
    const cuts = this.cuts;
    if (!cuts.length) return;
    const c = this.c, yLim = H - BEDROCK;
    let x0 = WW, x1 = 0, y0 = H, y1 = 0;
    for (const k of cuts) {
      x0 = Math.min(x0, k.x0); x1 = Math.max(x1, k.x1);
      y0 = Math.min(y0, Math.floor(k.cy - k.r)); y1 = Math.max(y1, Math.ceil(k.cy + k.r));
    }
    // 각 구덩이의 모양·합성 방식은 유지하되 해당 영역만 합성한다.
    // 가장자리 안티앨리어싱을 위해 2px 여유를 두고 기반암은 이전처럼 보호.
    const left = Math.max(0, x0 - 2), right = Math.min(WW, x1 + 3);
    const top = Math.max(0, y0 - 2), bottom = Math.min(yLim, y1 + 3);
    if (right > left && bottom > top) {
      c.save();
      c.beginPath(); c.rect(left, top, right - left, bottom - top); c.clip();
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = '#000';
      c.beginPath();
      for (const k of cuts) { c.moveTo(k.cx + k.r, k.cy); c.arc(k.cx, k.cy, k.r, 0, TAU); }
      c.fill();
      c.restore();
    }
    cuts.length = 0;
    // mask는 carve에서 이미 즉시 복원했다. 여기서는 철판 그림만 복원한다.
    for (const b of this.steel) if (!(b.x > x1 || b.x + b.w < x0)) drawSteelBlock(c, b);
  },
  resize(w) {
    this.cuts.length = 0;
    this.airTop = 0;
    this.top = new Float32Array(w);
    this.mask = new Uint8Array(w * H);
    if (this.cv) { this.cv.width = w; this.cv.height = H; }
    this.steel = [];
  },
  init() {
    this.cv.width = WW; this.cv.height = H;
    this.c = this.cv.getContext('2d');
    this.setBiome('grass');
  },
  setBiome(key) {
    this.biome = BIOME_DEFS[key] ? key : 'grass';
    this.dirt = makeBiomeDirt(this.biome);
    this.dirtPat = this.c.createPattern(this.dirt, 'no-repeat');
  },
  generateHeights(spawnXs) {
    this.cuts.length = 0;
    const amps = [88, 46, 24, 11], wls = [1250, 560, 260, 105];
    const waves = amps.map((a, i) => ({ a: a * rand(0.7, 1.2), wl: wls[i] * rand(0.85, 1.2), ph: rand(0, TAU) }));
    const hill = rand(10, 115), base = H * 0.67;
    for (let x = 0; x < WW; x++) {
      let y = base;
      for (const w of waves) y += w.a * Math.sin(TAU * x / w.wl + w.ph);
      y -= hill * Math.exp(-Math.pow((x - WW / 2) / 200, 2));
      this.top[x] = clamp(y, 330, H - BEDROCK - 90);
    }
    for (const cx of spawnXs) {
      const h0 = this.top[Math.round(cx)], half = 34, taper = 38;
      for (let dx = -half - taper; dx <= half + taper; dx++) {
        const x = Math.round(cx) + dx; if (x < 0 || x >= WW) continue;
        const ad = Math.abs(dx), w = ad <= half ? 1 : 1 - (ad - half) / taper, s = w * w * (3 - 2 * w);
        this.top[x] = lerp(this.top[x], h0, s);
      }
    }
    // 철판 배치에는 정수 높이만 필요하다. 최종 지형은 배치 후 한 번만 만든다.
    for (let x = 0; x < WW; x++) this.top[x] = Math.round(this.top[x]);
  },
  rebuild() {
    const b = BIOME_DEFS[this.biome] || BIOME_DEFS.grass;
    // 전부 공기이거나 전부 흙인 행은 한꺼번에 처리한다.
    let high = H, low = 0;
    for (let x = 0; x < WW; x++) {
      const y = this.top[x] = clamp(Math.round(this.top[x]), 0, H);
      if (y < high) high = y;
      if (y > low) low = y;
    }
    this.mask.fill(0, 0, high * WW);
    for (let y = high; y < low; y++) {
      const row = y * WW;
      for (let x = 0; x < WW; x++) this.mask[row + x] = +(y >= this.top[x]);
    }
    this.mask.fill(1, low * WW);
    const c = this.c;
    c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, WW, H);
    c.fillStyle = this.dirtPat;
    c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x < WW; x++) c.lineTo(x, this.top[x]);
    c.lineTo(WW, H); c.closePath(); c.fill();
    c.lineJoin = 'round'; c.lineCap = 'round';
    const line = (dy, col, lw) => {
      c.beginPath(); c.moveTo(0, this.top[0] + dy);
      for (let x = 1; x < WW; x++) c.lineTo(x, this.top[x] + dy);
      c.strokeStyle = col; c.lineWidth = lw; c.stroke();
    };
    line(1, b.crust[0], 9); line(-0.5, b.crust[1], 5); line(-2.5, b.crust[2], 1.5);
    c.fillStyle = '#262a38'; c.fillRect(0, H - BEDROCK, WW, BEDROCK);
    c.fillStyle = '#3a3e50'; c.fillRect(0, H - BEDROCK, WW, 3);
    this.applySteel();
    // 원래 표면보다 위에 걸친 철판만 높이를 바꾼다.
    this.airTop = high;
    for (const b of this.steel) {
      this.airTop = Math.min(this.airTop, b.y);
      for (let x = b.x; x < b.x + b.w; x++) this.top[x] = Math.min(this.top[x], b.y);
    }
  },
  solid(x, y) {
    x = x | 0; y = y | 0;
    if (x < 0 || x >= WW || y < 0) return false;
    if (y >= H) return true;
    return this.mask[y * WW + x] === 1;
  },
  h(x) {
    x = clamp(x, 1, WW - 2);
    const i = x | 0;
    const h0 = (this.top[i - 1] + this.top[i] + this.top[i + 1]) / 3;
    const h1 = (this.top[i] + this.top[i + 1] + this.top[Math.min(WW - 1, i + 2)]) / 3;
    return lerp(h0, h1, x - i);
  },
  recompute(x0, x1, down = false) { // down: 땅이 깎이기만 한 경우 — 이전 지표면 아래부터 찾으면 되므로 결과는 같고 훨씬 빠름
    for (let x = x0; x <= x1; x++) {
      let y = down ? Math.min(H, this.top[x] | 0) : 0;
      while (y < H && !this.mask[y * WW + x]) y++;
      this.top[x] = y;
    }
  },
  sampleTank(x, s) {
    const hw = BASE_HW * s;
    const xl = clamp(x - hw, 1, WW - 2), xr = clamp(x + hw, 1, WW - 2);
    const yl = this.h(xl), yr = this.h(xr);
    return { y: (yl + yr) * 0.5, tilt: Math.atan2(yr - yl, (xr - xl) || 1) };
  },
  carve(cx, cy, r) {
    if (typeof Net !== 'undefined' && Net.active && Net.isHost && G.state === 'resolving') BattleSync.edits.push([0, cx, cy, r]);
    const yLim = H - BEDROCK;
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(WW - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(yLim - 1, Math.ceil(cy + r));
    const r2 = r * r;
    // mask에서 모든 열의 지표면보다 위는 확실히 빈 공간이다.
    // 공중 폭발이나 지표면 폭발의 위쪽 절반은 0을 다시 기록할 필요가 없다.
    let firstSolid = H;
    for (let x = x0; x <= x1; x++) firstSolid = Math.min(firstSolid, this.top[x]);
    for (let y = Math.max(y0, firstSolid); y <= y1; y++) {
      const dy = y - cy, rd = Math.sqrt(Math.max(0, r2 - dy * dy));
      const xa = Math.max(x0, Math.ceil(cx - rd)), xb = Math.min(x1, Math.floor(cx + rd));
      const row = y * WW;
      if (xa <= xb) this.mask.fill(0, row + xa, row + xb + 1);
    }
    this.cuts.push({ cx, cy, r, x0, x1 });
    for (const b of this.steel) {
      const left = Math.max(x0, b.x), right = Math.min(x1 + 1, b.x + b.w);
      const top = Math.max(y0, b.y), bottom = Math.min(y1 + 1, b.y + b.h, H);
      if (left >= right) continue;
      for (let y = top; y < bottom; y++) this.mask.fill(1, y * WW + left, y * WW + right);
    }
    // 지하의 빈 공간은 mask에 남겨 두고, 사라진 지표면만 다시 찾는다.
    for (let x = x0; x <= x1; x++) {
      let y = this.top[x];
      if (y < y0 || y > y1 || this.mask[y * WW + x]) continue;
      do { y++; } while (y < H && !this.mask[y * WW + x]);
      this.top[x] = y;
    }
    if (this.cuts.length > 300) this.flushCuts();
  },
  raise(cx, cy, r) {
    if (typeof Net !== 'undefined' && Net.active && Net.isHost && G.state === 'resolving') BattleSync.edits.push([1, cx, cy, r]);
    this.flushCuts();
    const yLim = H - BEDROCK;
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(WW - 1, Math.ceil(cx + r));
    const base = Math.max(cy, this.top[clamp(Math.round(cx), 0, WW - 1)]);
    const c = this.c;
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx; if (Math.abs(dx) > r) continue;
      const h = Math.sqrt(r * r - dx * dx);
      const yTop = Math.max(0, Math.floor(base - h));
      const yBot = Math.min(yLim - 1, Math.ceil(Math.max(base, this.top[x])));
      if (yBot < yTop) continue;
      this.airTop = Math.min(this.airTop, yTop);
      for (let y = yTop; y <= yBot; y++) this.mask[y * WW + x] = 1;
      c.globalCompositeOperation = 'source-over';
      c.drawImage(this.dirt, x, yTop, 1, yBot - yTop + 1, x, yTop, 1, yBot - yTop + 1);
      c.fillStyle = 'rgba(190,150,100,0.75)'; c.fillRect(x, yTop, 1, 2);
    }
    this.applySteel(x0, x1);
    this.recompute(x0, x1);
  },
};
