'use strict';

/* ============================================================
   🗡️ 원정 모드 (싱글 로그라이크): AI 10단계를 연속으로 돌파
   - 한 단계 = 1라운드 선승제, 체력은 단계가 끝나도 이어짐, 목숨 2개
   - 전투 승리 → 카드 보상(엘리트는 2장) · 상점(코인) · 휴식 · 보스
   - 로컬·AI 전용 (온라인 동기화 없음). 끝나면 달러 보상
   ============================================================ */
const EXP_NODES = [ // 10칸이 한 바퀴. 보스를 잡으면 다음 바퀴로 이어지는 무한 모드
  ['battle'], ['battle', 'event'], ['shop', 'battle'], ['shop', 'battle', 'event'], ['elite'],
  ['rest', 'battle'], ['battle', 'event'], ['shop', 'rest'], ['elite'], ['boss']
];
const EXP_LEN = EXP_NODES.length;
const expPos = n => n % EXP_LEN, expCycle = n => Math.floor(n / EXP_LEN);
const expPressure = n => expCycle(n);
function expUpgradePrice(id) {
  const rarity = rarityOf(id);
  const base = { common: 30, rare: 50, epic: 85, legend: 140 }[rarity] || 140;
  const premium = rarity === 'legend' || ['buckshot', 'burst'].includes(id);
  return expPrice(base * (premium ? 1.25 : 1));
}
function expStackLimit() {
  const x = G.exp;
  return (x.phase === 'reward' && x.type === 'elite') || (x.phase === 'pack' && x.packRet === 'next') ? MAX_STACK : 2;
}
const expPrice = base => Math.round(base * (1 + expPressure(G.exp.node) * 0.2));
function expPlan(n) {
  const p = expPressure(n), pos = expPos(n);
  if ((p >= 3 && pos === 3) || (p >= 6 && pos === 6)) return ['elite'];
  return EXP_NODES[pos];
}
function expWaves(n) {
  const p = expPressure(n), pos = expPos(n);
  return (p >= 3 && pos === 0) || (p >= 5 && pos === 8) ? 2 : 1;
}
const expBudget = type => ({ battle: 7, elite: 8, boss: 9 })[type];
const EXP_TYPE = {
  battle: { icon: '⚔️', name: '전투', c: '#ef5350', sub: '적 AI와 1라운드 승부' },
  elite: { icon: '🔥', name: '엘리트', c: '#ff9100', sub: '강한 적 · 체력 1.25배 · 카드 많음' },
  boss: { icon: '👑', name: '보스', c: '#ffc400', sub: '체력 1.8배 · 거대화 ★ · 전설 카드' },
  event: { icon: '🎲', name: '랜덤 이벤트', c: '#ab47bc', sub: '무슨 일이 생길지 몰라요 · 도박·거래·함정·행운' },
  shop: { icon: '🛒', name: '상점', c: '#66bb6a', sub: '코인으로 카드·팩·강화·체력 구매' },
  rest: { icon: '🏕️', name: '휴식', c: '#26c6da', sub: '체력 회복 · 카드 강화 · 카드 제거 · 코인' }
};
// 승리 보상 (미리보기와 실제 지급이 같은 값을 쓰도록 한 곳에서 계산)
const EXP_MUTATIONS = {
  good: [
    { text: '보급 증원 · 전투 코인 +35%', coin: 1.35 },
    { text: '약점 노출 · 적 체력 −15%', hp: 0.85 },
    { text: '야전 치료 · 승리 시 체력 +10% 추가', heal: 0.1 }
  ],
  bad: [
    { text: '강철 장갑 · 적 체력 +20%', hp: 1.2 },
    { text: '보급 차단 · 전투 코인 −25%', coin: 0.75 },
    { text: '교란 · 내 카드 1장 추가 봉인', seal: true }
  ],
  neutral: [
    { text: '강풍 · 양쪽 바람 세기 +50%', wind: 1.5 },
    { text: '현상금 · 적 체력 +30%, 전투 코인 +50%', hp: 1.3, coin: 1.5 }
  ]
};
function expSpin(x) {
  const pick = pool => pool[Math.floor(Math.random() * pool.length)];
  const main = pick(x.fast ? EXP_MUTATIONS.good : EXP_MUTATIONS.bad);
  const extra = Math.random() < 0.3 ? pick(EXP_MUTATIONS.neutral) : null;
  return {
    text: [main.text, extra?.text].filter(Boolean).join(' / '),
    hp: (main.hp || 1) * (extra?.hp || 1),
    coin: (main.coin || 1) * (extra?.coin || 1),
    wind: extra?.wind || 1, heal: main.heal || 0, seal: !!main.seal
  };
}
function expReward(type, node, fork) {
  const reward = expBaseReward(type, node, fork);
  const mod = G.exp?.mutation;
  if (!mod || type === 'boss') return reward;
  reward.coin = Math.round(reward.coin * mod.coin);
  reward.heal += mod.heal;
  reward.lines = reward.lines.map(line => line.startsWith('💰') ? `💰 코인 +${reward.coin}` : line)
    .filter(line => !line.startsWith('💚'));
  reward.lines.push(`💚 체력 +${Math.round(reward.heal * 100)}%`);
  return reward;
}
function expBaseReward(type, node, fork) {
  if (type === 'elite') return { coin: 100 + node * 3, pack: 'epic', picks: 2, heal: 0.12, lines: ['🟪 영웅 카드 3장 중 1장', '🔼 강화 후보 카드 1장', `💰 코인 +${100 + node * 3}`] };
  if (type === 'boss') return { coin: 0, pack: null, picks: 0, heal: 0, lines: ['🏆 원정 클리어', '💵 달러 대량 보상'] };
  const base = 35 + node * 4, coin = fork ? Math.round(base * 1.5) : base;
  return fork
    ? { coin, pack: 'epic', picks: 1, heal: 0.15, lines: ['🟪 영웅 카드 3장 중 1장', `💰 코인 +${coin}`, '💚 체력 +15%'] }
    : { coin, pack: null, picks: 1, heal: 0.15, lines: ['🃏 카드 3장 중 1장', `💰 코인 +${coin}`, '💚 체력 +15%'] };
}
const EXP_PACKS = [
  { k: 'rare', icon: '🟦', name: '희귀 팩', price: 45 },
  { k: 'epic', icon: '🟪', name: '영웅 팩', price: 90 },
  { k: 'legend', icon: '🟨', name: '전설 팩', price: 170 }
];
const EXP_LIVES = 2, EXP_PRICE = { common: 25, rare: 50, epic: 90, legend: 160 };
const expModal = document.createElement('div');
expModal.id = 'exp-modal';
const expOpen = () => expModal.style.display === 'flex';

const EXP_CSS = `
#exp-modal{position:fixed;inset:0;background:radial-gradient(ellipse at 50% -10%,rgba(255,112,67,.38),rgba(4,5,16,.97) 62%),#04050f;display:none;align-items:flex-start;justify-content:center;overflow-y:auto;z-index:100;touch-action:pan-y}
@keyframes exIn{from{opacity:0;transform:translateY(18px) scale(.96)}to{opacity:1;transform:none}}
@keyframes exPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,213,79,.7)}50%{box-shadow:0 0 0 9px rgba(255,213,79,0)}}
@keyframes exShine{0%{background-position:-200% 0}100%{background-position:200% 0}}
@keyframes exStamp{0%{transform:scale(3) rotate(-14deg);opacity:0}60%{transform:scale(.9) rotate(-6deg);opacity:1}100%{transform:scale(1) rotate(-6deg)}}
@keyframes exFall{0%{transform:translateY(-12vh) rotate(0);opacity:1}100%{transform:translateY(112vh) rotate(720deg);opacity:.9}}
@keyframes exToast{0%{opacity:0;transform:translate(-50%,-20px) scale(.9)}12%{opacity:1;transform:translate(-50%,0) scale(1.04)}20%{transform:translate(-50%,0) scale(1)}85%{opacity:1}100%{opacity:0;transform:translate(-50%,-10px)}}
.ex-box{width:980px;max-width:calc(100vw - 20px);box-sizing:border-box;margin:16px auto;padding:20px 22px 22px;color:#fff;border-radius:24px;border:2px solid #ff7043;background:linear-gradient(#191c40,#0d0f26);box-shadow:0 0 50px rgba(255,112,67,.25),inset 0 0 60px rgba(0,0,0,.35);animation:exIn .35s both}
.ex-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.ex-head h2{margin:0;font-size:26px;font-weight:900;background:linear-gradient(90deg,#ffd54f,#ff7043,#ffd54f);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:exShine 4s linear infinite}
.ex-hud{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:14px 0 12px}
.ex-chip{background:#0a0c1e;border:2px solid #2b315f;border-radius:14px;padding:8px 12px;display:flex;flex-direction:column;gap:3px}
.ex-chip small{color:#8b92c2;font-size:11px;font-weight:800;letter-spacing:.5px}
.ex-chip b{font-size:20px;font-weight:900}
.ex-chip.coin{border-color:#8d6e00}.ex-chip.coin b{color:#ffd54f}
.ex-chip.life{border-color:#7f1d2d}
.ex-bar{height:12px;border-radius:7px;background:#1b1f45;overflow:hidden;margin-top:4px}
.ex-bar i{display:block;height:100%;border-radius:7px;background:linear-gradient(90deg,#ef5350,#ffd54f,#66bb6a)}
.ex-track{position:relative;display:flex;justify-content:space-between;align-items:flex-start;margin:6px 4px 20px;padding-top:4px}
.ex-track:before{content:'';position:absolute;left:24px;right:24px;top:25px;height:4px;background:#272c5a;border-radius:2px}
.ex-node{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:4px;width:56px}
.ex-node i{width:44px;height:44px;border-radius:50%;background:#0a0c1e;border:3px solid #2b315f;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:21px}
.ex-node small{font-size:10px;font-weight:800;color:#6f76a8}
.ex-node.done i{border-color:#8d6e00;background:#2a2200;color:#ffd54f;font-size:18px}
.ex-node.now i{border-color:#ffd54f;background:#2b2400;animation:exPulse 1.6s infinite}
.ex-node.now small{color:#ffd54f}
.ex-node.boss i{width:52px;height:52px;border-color:#b8860b;font-size:26px;margin-top:-4px}
.ex-sec{display:flex;align-items:center;gap:10px;margin:20px 0 10px;font-size:17px;font-weight:900;color:#ffcc80}
.ex-sec:after{content:'';flex:1;height:2px;background:linear-gradient(90deg,#4a3a5a,transparent)}
.ex-sub{color:#9aa0c8;font-size:13px;margin:-4px 0 10px}
.ex-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px}
.ex-pick{--c:#ef5350;position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;text-align:center;font-family:inherit;color:#fff;cursor:pointer;padding:22px 14px 16px;border-radius:20px;border:3px solid var(--c);background:linear-gradient(170deg,color-mix(in srgb,var(--c) 28%,#10132c),#0c0e24 70%);box-shadow:0 6px 24px rgba(0,0,0,.45);transition:transform .15s,box-shadow .15s;animation:exIn .45s both;animation-delay:calc(var(--i,0)*.08s)}
.ex-pick:hover{transform:translateY(-7px) scale(1.02);box-shadow:0 12px 34px color-mix(in srgb,var(--c) 55%,transparent)}
.ex-pick .ic{font-size:64px;line-height:1;filter:drop-shadow(0 4px 10px rgba(0,0,0,.6))}
.ex-pick .nm{font-size:22px;font-weight:900}
.ex-pick .ds{font-size:13px;color:#c5c9ee;min-height:34px;line-height:1.35}
.ex-pick .rw{display:flex;flex-wrap:wrap;gap:5px;justify-content:center;margin-top:2px}
.ex-pick .rw span{background:rgba(0,0,0,.4);border:1px solid color-mix(in srgb,var(--c) 70%,#fff 10%);border-radius:999px;padding:3px 9px;font-size:12px;font-weight:800}
.ex-pick .tag{position:absolute;top:-11px;left:50%;transform:translateX(-50%);background:linear-gradient(#ffd54f,#ff8f00);color:#3a2300;font-size:11px;font-weight:900;border-radius:999px;padding:3px 12px;white-space:nowrap}
.ex-item{--c:#90a4ae;position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;font-family:inherit;color:#fff;cursor:pointer;padding:16px 10px 12px;border-radius:18px;border:3px solid var(--c);background:linear-gradient(170deg,color-mix(in srgb,var(--c) 22%,#10132c),#0c0e24 75%);transition:transform .15s,box-shadow .15s;animation:exIn .4s both;animation-delay:calc(var(--i,0)*.07s)}
.ex-item:hover{transform:translateY(-5px);box-shadow:0 10px 26px color-mix(in srgb,var(--c) 50%,transparent)}
.ex-item .rt{position:absolute;top:8px;left:8px;font-size:10px;font-weight:900;color:var(--c);letter-spacing:.5px}
.ex-item .ic{font-size:50px;line-height:1.1}
.ex-item .nm{font-size:16px;font-weight:900}
.ex-item .ds{font-size:12px;color:#b7bce6;line-height:1.35;min-height:32px}
.ex-item .pr{margin-top:2px;background:linear-gradient(#ffd54f,#ff8f00);color:#3a2300;border-radius:999px;padding:4px 14px;font-size:14px;font-weight:900}
.ex-item.poor .pr{background:#3a2a2a;color:#ff8a80}
.ex-item.sold{opacity:.55;filter:grayscale(.7);cursor:default}.ex-item.sold:hover{transform:none;box-shadow:none}
.ex-item.sold .pr{background:#1c3a24;color:#a5d6a7}
.ex-deck{display:flex;gap:6px;flex-wrap:wrap}
.ex-deck span{background:#0a0c1e;border:1px solid #2b315f;border-left:4px solid var(--c,#555);border-radius:8px;padding:4px 9px;font-size:12px;color:#e6e8ff;font-weight:700}
.ex-deck span.st{border-color:#ffd54f;color:#ffd54f}
.ex-note{min-height:22px;margin-top:12px;color:#ffd54f;font-weight:900;text-align:center}
.ex-act{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;justify-content:center}
.ex-help{display:flex;flex-direction:column;gap:10px;margin-top:12px}
.ex-help div.row{display:flex;gap:14px;align-items:flex-start;background:#0a0c1e;border:2px solid #2b315f;border-radius:14px;padding:11px 14px;animation:exIn .4s both;animation-delay:calc(var(--i,0)*.07s)}
.ex-help .n{font-size:30px;line-height:1.1}
.ex-help b{display:block;font-size:16px;color:#ffd54f;margin-bottom:2px}
.ex-help p{margin:0;font-size:13.5px;line-height:1.5;color:#d3d7f5}
.ex-end{text-align:center}
.ex-roll{margin:12px auto;padding:12px;border:1px solid currentColor;border-radius:14px;background:#0a1026;color:#70edc6;overflow:hidden}
.ex-roll.bad{color:#ff938b}
.ex-roll strong{display:block;font-size:18px;margin-top:6px;color:white}
.ex-reel{height:32px;overflow:hidden;margin:4px auto}
.ex-reel div{animation:exSpin 1.5s cubic-bezier(.12,.65,.18,1) both}
.ex-reel span{display:block;font-size:24px;line-height:32px;height:32px}
@keyframes exSpin{from{transform:translateY(0)}to{transform:translateY(-384px)}}
@media(prefers-reduced-motion:reduce){.ex-reel div{animation:none;transform:translateY(-384px)}}
.ex-end .big{font-size:46px;font-weight:900;margin:6px 0 2px;background:linear-gradient(90deg,#fff59d,#ffb300,#ff7043,#ffb300,#fff59d);background-size:200% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:exShine 3s linear infinite}
.ex-end .big.lose{background:none;color:#90a4ae;animation:none}
.ex-end .sub{color:#c5c9ee;font-size:15px;margin-bottom:6px}
.ex-grade{display:inline-flex;align-items:center;justify-content:center;width:110px;height:110px;border-radius:50%;font-size:60px;font-weight:900;margin:8px 0;border:6px solid;animation:exStamp .7s .5s both;transform:rotate(-6deg)}
.ex-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:14px 0}
.ex-stats div{background:#0a0c1e;border:2px solid #2b315f;border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:3px;animation:exIn .4s both;animation-delay:calc(var(--i,0)*.1s + .6s)}
.ex-stats small{color:#8b92c2;font-size:11px;font-weight:800}.ex-stats b{font-size:20px}
.ex-money{font-size:34px;font-weight:900;color:#a5d6a7;margin:6px 0}
.ex-conf{position:fixed;top:0;width:10px;height:16px;z-index:101;pointer-events:none;animation:exFall linear forwards}
.ex-toast{position:fixed;left:50%;top:14%;z-index:99;pointer-events:none;text-align:center;padding:14px 30px;border-radius:18px;border:3px solid #ffd54f;background:linear-gradient(#3a2a00,#1a1200);box-shadow:0 0 40px rgba(255,213,79,.5);animation:exToast 2.6s both}
.ex-toast b{display:block;font-size:30px;font-weight:900;color:#ffd54f}
.ex-toast span{font-size:15px;font-weight:800;color:#fff}
@media(max-width:560px){.ex-node{width:30px}.ex-node i{width:30px;height:30px;font-size:14px;border-width:2px}.ex-node.boss i{width:36px;height:36px}.ex-track:before{top:19px}.ex-node small{font-size:9px}.ex-box{padding:14px 12px}.ex-head h2{font-size:21px}}
`;
document.head.append(Object.assign(document.createElement('style'), { textContent: EXP_CSS }));
document.body.append(expModal);

const exEl = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const exCardName = id => CARD_DEFS[id] ? `${CARD_DEFS[id].icon || ''} ${CARD_DEFS[id].name}` : id;
const exBtn = (text, fn, cls = 'btn') => { const b = exEl('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };

/* ---------------------------- 시작 / 흐름 ---------------------------- */
const EXP_HELP_KEY = 'tankrounds.expHelp';
const expHelpSeen = () => { try { return localStorage.getItem(EXP_HELP_KEY) === '1'; } catch (e) { return true; } };
function expStart() {
  if (!expHelpSeen()) { expHelpView(() => { try { localStorage.setItem(EXP_HELP_KEY, '1'); } catch (e) { /* 무시 */ } closeExp(); expStart(); }); return; }
  Sfx.cardPick();
  Net.active = false;
  G.menuPage = null;
  G.ai = 'easy';
  startMatch('1v1');
  G.challenge = null; G.vote = null;
  WINS_TO_MATCH = 1;
  G.exp = { node: 0, turns: 0, budget: 0, wave: 1, lives: EXP_LIVES, coins: 20, hp: 1, hpBefore: 1, type: 'battle', phase: 'opening', gained: 0, retry: false, st: { t0: Date.now(), wins: 0, coins: 0, packs: 0 } };
  players[AI_ID].cards = [];
  RNG.setSeed((Date.now() ^ ((Math.random() * 0xFFFFFFFF) >>> 0)) >>> 0);
  for (const p of players) { p.rerolls = startRerolls(p); p.stats = buildStats(p); }
  G.cardQueue = [0, 0]; G.comebackIds = []; G.cardLoser = 0; // 시작 카드 2장
  openCards();
  exToast('🗡️ 원정 시작!', '시작 카드를 2장 고르세요');
}

// 카드 선택이 끝나고 큐가 비면 호출됨
function expAfterPick() {
  const x = G.exp;
  if (x.phase === 'opening') { x.phase = 'map'; expShowNode(); return; }
  if (x.phase === 'pack') { x.phase = 'map'; if (x.packRet === 'next') expNext(); else expView('shop'); return; }
  x.phase = 'map';
  expShowNode();
}

function expShowNode() {
  const x = G.exp, opts = expPlan(x.node);
  x.phase = 'map'; x.wave = 1;
  if (opts.length === 1) { expPick(opts[0], false); return; }
  expView('map');
}

function expPick(type, fork) {
  const x = G.exp;
  x.fork = !!fork && type === 'battle'; // 갈림길에서 일부러 전투를 고르면 보상이 더 좋음
  if (type === 'event') { x.ev = expRollEvent(); expView('event'); return; }
  if (type === 'shop') { x.shop = null; expView('shop'); return; }
  if (type === 'rest') { expView('rest'); return; }
  x.wave = 1;
  expFight(type);
}

function expNext() { // 상점·휴식을 마치고 다음 칸으로
  G.exp.node++;
  expShowNode();
}
function expNext0() {
  const x = G.exp;
  x.turns = x.budget = 0;
  x.mutation = x.nextMutation;
  x.nextMutation = null;
  expShowNode();
} // 바퀴를 넘긴 뒤 (이미 다음 칸)

/* ---------------------------- 적 덱 ---------------------------- */
function expCardPool(rarityWeights, exclude, recipient = null) {
  const list = [];
  for (const [k, w] of Object.entries(rarityWeights)) {
    const ids = RARITY_LIST[k].filter(id => cardEligible(id, recipient) && id !== 'thief' && !exclude.includes(id) && !disabledCards.includes(id));
    for (const id of ids) list.push([id, w / ids.length]);
  }
  return list;
}
function expRoll(list) {
  const t = list.reduce((a, [, w]) => a + w, 0);
  let r = Math.random() * t;
  for (const [id, w] of list) { r -= w; if (r < 0) return id; }
  return list[list.length - 1][0];
}
const expEliteLegendChance = cycle => Math.min(60, 20 + 5 * cycle) / 100;

function expEnemyDeck(type, idx) {
  const cyc = expCycle(idx);
  const growth = Math.max(0, cyc - 2);
  const starCap = 5 + Math.min(5, Math.floor(growth / 2));
  const n = Math.min(14 + Math.min(10, Math.ceil(growth / 2)), type === 'boss' ? 7 + cyc * 2 : type === 'elite' ? 4 + Math.floor(idx / 3) : 1 + Math.floor(idx * 0.55));
  const w = { common: Math.max(8, 50 - idx), rare: 30 + Math.min(idx, 20) * 2, epic: 10 + idx * 3, legend: type === 'battle' ? Math.max(0, idx - 10) * 1.5 : 4 + idx * 0.5 };
  const deck = [];
  // 엘리트 전설은 일반 추첨과 강화가 끝난 뒤 한 번만 뽑는다.
  if (type === 'elite') delete w.legend;
  const forced = type === 'boss' ? Math.min(6, 2 + cyc) : 0;
  const exclude = type === 'boss' && expTheme(idx)?.id === 'angel' ? ['angel', 'giant'] : type === 'boss' ? ['giant'] : [];
  for (let i = 0; i < forced; i++) {
    const pool = expCardPool({ legend: 1 }, deck.concat(exclude));
    if (!pool.length) break;
    deck.push(expRoll(pool));
  }
  if (type === 'boss') deck.push('giant', 'giant', 'giant'); // 보스는 거대화 3단계(★)
  while (deck.length < n + (type === 'boss' ? 3 : 0)) {
    const pool = expCardPool(w, deck.concat(exclude));
    if (!pool.length) break;
    deck.push(expRoll(pool));
  }
  // 후반 단계: 같은 카드를 겹쳐서 AI도 2성(2장)·3성(3장) 카드를 가짐
  const pickable = () => deck.filter(id => id !== 'giant' && id !== 'thief' && rarityOf(id) !== 'mythic');
  const upgrade = (times, target) => {
    for (let i = 0; i < times; i++) {
      const cnt = id => deck.filter(d => d === id).length;
      const cand = pickable().filter(id => cnt(id) === target - 1);
      if (!cand.length) break;
      const best = cand.filter(id => ['legend', 'epic'].includes(rarityOf(id)));
      const pool = best.length && Math.random() < 0.7 ? best : cand, id = pool[Math.floor(Math.random() * pool.length)];
      deck.push(id);
    }
  };
  // 첫 바퀴: 1성만 / 둘째 바퀴: 2성 약간 / 셋째 바퀴: 3성 아주 조금 / 넷째 바퀴~: 점점 늘어남
  const boss = type === 'boss', elite = type === 'elite', rnd = (pct) => Math.random() < pct ? 1 : 0;
  let twoStar = 0, threeStar = 0;
  if (cyc === 1) twoStar = boss ? 2 : elite ? 1 : rnd(0.5);
  else if (cyc === 2) { twoStar = boss ? 3 : elite ? 2 : 1; threeStar = boss ? 1 : elite ? rnd(0.3) : 0; }
  else if (cyc >= 3) {
    const k = cyc - 2;
    twoStar = Math.min(starCap, 1 + k + (boss ? 1 : elite ? 1 : 0));
    threeStar = Math.min(starCap, (boss ? k : elite ? Math.floor(k * 0.7) : 0) + rnd(Math.min(0.9, 0.15 * k)));
  }
  upgrade(twoStar, 2);
  upgrade(threeStar, 3);
  if (elite || boss) expThemeDeck(deck, type, idx);
  if (elite && Math.random() < expEliteLegendChance(cyc)) {
    const pool = expCardPool({ legend: 1 }, deck);
    if (pool.length) deck.push(expRoll(pool));
  }
  return deck;
}

// 엘리트·보스의 꾸미기 (일반 적은 기본 모습)
function expEnemyCos(type, idx = 0) {
  const c = Object.fromEntries(COS_TYPES.map(t => [t, cosDefault(t)]));
  const themed = expThemeCos(type, idx);
  if (themed) Object.assign(c, themed);
  else if (type === 'boss') Object.assign(c, { paint: 'gold', hat: 'royal', eyes: 'glow', emblem: 'crownem', barrel: 'flameb', wheel: 'goldw', cape: 'royalcape', wings: 'dragonw', aura: 'inferno', pet: 'dragon', trail: 'ember', boom: 'firework' });
  else if (type === 'elite') Object.assign(c, { paint: 'flamep', hat: 'horns', eyes: 'angry', emblem: 'skull', barrel: 'rubyb', wheel: 'redw', cape: 'blackcape', wings: 'demon', aura: 'flame', trail: 'flame' });
  return c;
}

/* ---------------------------- 전투 ---------------------------- */
// 덱 순서를 보존해 전투가 끝나면 강화분과 시너지도 함께 복구한다.
function expSealCards(x, me, type) {
  const counts = countCards(me);
  const ids = Object.keys(counts);
  const rank = id => ['common', 'rare', 'epic', 'legend', 'mythic'].indexOf(rarityOf(id));
  ids.sort((a, b) => rank(b) - rank(a) || counts[b] - counts[a] ||
    Number(b === 'angel') - Number(a === 'angel'));
  const seals = [];
  if (expPressure(x.node) >= 3 && type !== 'battle' && ids.length) {
    const id = ids[0];
    seals.push({ id, amount: type === 'boss' ? counts[id] : 1 });
  }
  if (x.mutation?.seal) {
    const id = ids.find(card => card !== seals[0]?.id);
    if (id) seals.push({ id, amount: 1 });
    else if (seals.length && seals[0].amount < counts[seals[0].id]) seals[0].amount++;
  }
  x.sealText = seals.map(({ id, amount }) => `${CARD_DEFS[id].name} ${amount}장 봉인`).join(' · ');
  if (!seals.length) return;
  x.fullDeck = me.cards.slice();
  for (const { id, amount } of seals) {
    for (let i = 0; i < amount; i++) me.cards.splice(me.cards.lastIndexOf(id), 1);
  }
}

function expFight(type) {
  const x = G.exp, idx = x.node;
  if (x.budgetNode !== idx || x.budgetWave !== x.wave) {
    x.budget += expBudget(type);
    x.budgetNode = idx;
    x.budgetWave = x.wave;
  }
  x.type = type; x.phase = 'fight'; x.hpBefore = x.hp;
  const lvl = type === 'boss' || idx >= 7 ? 'hard' : idx >= 3 ? 'normal' : 'easy';
  const scale = Math.min(3.2, 1 + Math.max(0, idx - 5) * 0.035) + 0.08 * expPressure(idx); // 단계가 오를수록 적 체력 증가
  G.ai = lvl;
  const e = players[AI_ID];
  e.cards = expEnemyDeck(type, idx);
  e.deals = [];
  e.expHpMul = (type === 'boss' ? 1.8 + expCycle(idx) * 0.3 : type === 'elite' ? 1.25 : 1) * scale * (x.mutation?.hp || 1);
  const th = expTheme(idx);
  e.name = th ? (type === 'battle' ? `${th.foe.battle} (${AI_LEVELS[lvl].name})` : th.foe[type]) : type === 'boss' ? '👑 보스' : type === 'elite' ? '🔥 엘리트' : `AI (${AI_LEVELS[lvl].name})`;
  e.cos = expEnemyCos(type, idx);
  if (th) e.color = th.foeColor[type];
  else if (type === 'boss') e.color = '#ffc400'; else if (type === 'elite') e.color = '#e53935';
  expSealCards(x, players[0], type);
  e.stats = buildStats(e);
  players[0].stats = buildStats(players[0]);
  for (const p of players) p.score = 0;
  G.teamScores = [0, 0];
  closeExp();
  startRound();
  const rw = expReward(type, idx, x.fork);
  const detail = x.sealText || `적 카드 ${e.cards.length}장 · 승리 시 ${rw.lines.slice(0, 2).join(' · ')}`;
  showBanner(`${EXP_TYPE[type].icon} P${expPressure(idx)} · ${idx + 1}단계 ${x.wave}/${expWaves(idx)} · ${expPlaceName(type, idx)}${x.fork ? ' (선택 전투)' : ''}`, `❤️ ${x.lives} · ${detail}`, '#ff7043', 2.6);
}

// 라운드가 끝나고 승리 화면이 지나면 호출 (game.js roundEnd)
function expRoundOver() {
  const x = G.exp, me = players[0];
  if (x.fullDeck) {
    me.cards = x.fullDeck;
    x.fullDeck = null;
    me.stats = buildStats(me);
  }
  x.turns += G.turnCount;
  const won = G.winner === 0;
  for (const p of players) p.score = 0;
  G.teamScores = [0, 0];
  if (G.winner === -1) { // 무승부: 목숨 소모 없이 다시
    x.hp = x.hpBefore; x.note = '🤝 무승부! 같은 단계를 다시 해요'; expFight(x.type); return;
  }
  if (!won) {
    x.lives--;
    if (x.lives <= 0) { expEnd(false); return; }
    x.hp = Math.max(0.5, x.hpBefore);
    expView('lose'); return;
  }
  const left = me.hp / Math.max(1, me.roundMaxHp);
  if (x.wave < expWaves(x.node)) {
    x.hp = Math.min(1, left);
    x.wave++;
    expFight(x.type);
    return;
  }
  if (x.type === 'boss') Clan.earn('boss');
  advancePass(x.type === 'boss' ? 100 : 25);
  saveProfile();
  const rw = expReward(x.type, x.node, x.fork);
  x.hp = Math.min(1, left + rw.heal);
  const bonus = left >= 0.6 && x.type !== 'boss' ? 25 : 0; // 체력을 많이 남기고 이기면 보너스 코인
  const coin = rw.coin + bonus;
  x.coins += coin; x.lastCoin = coin; x.st.wins++; x.st.coins += coin;
  x.node++;
  if (x.type === 'boss') { expCycleClear(coin); return; }
  exToast(`${x.type === 'elite' ? '🔥 엘리트 격파!' : '⚔️ STAGE CLEAR!'}`, `💰 +${coin}${bonus ? ` (깔끔한 승리 +${bonus})` : ''} · ${x.fork ? '선택 전투 보너스! ' : ''}카드를 고르세요`);
  Sfx.victory();
  // 카드 보상 (엘리트·선택 전투는 영웅 카드)
  G.cardQueue = rw.picks >= 2 ? [0, 0] : [0];
  G.comebackIds = rw.picks >= 2 ? [0] : [];
  G.expPack = rw.pack;
  G.cardLoser = 0;
  me.rerolls = startRerolls(me);
  x.phase = 'reward';
  setState('cards');
  openCards();
}

/* ---------------------------- 끝 ---------------------------- */
// 보스를 잡으면 한 바퀴 끝 — 계속할지 정산할지 고르는 화면
function expCycleClear(bossCoin) {
  const x = G.exp, cyc = expCycle(x.node) ; // 방금 끝낸 바퀴 수
  const coin = 100 + cyc * 50;
  x.coins += coin; x.st.coins += coin; x.hp = Math.min(1, x.hp + 0.5);
  if (x.lives < EXP_LIVES + 1) x.lives++;
  x.cycleCoin = coin;
  x.fast = x.turns <= x.budget;
  x.nextMutation = expSpin(x);
  Profile.expBest = Math.max(Profile.expBest, x.node); saveProfile();
  expSubmitRank(x.node);
  Sfx.victory(); exConfetti(60);
  expView('cycle');
}

async function expSubmitRank(stage) {
  if (typeof uploadBlocked !== 'function' || uploadBlocked() || stage <= 0) return null;
  try {
    let best = 0;
    for (let i = 0; i < 6 && best < stage; i++) {
      const d = await rpc('submit_expedition', { p_player: Profile.pid, p_secret: Profile.psecret, p_stage: stage, p_nick: Profile.nick || '', p_level: myLevel() }, null);
      best = d && d.best || 0;
    }
    return best >= stage;
  } catch (e) { return false; }
}

// 정산: 단계가 높을수록 보상이 훨씬 커짐 (단계 i 마다 10 + 2i 달러)
const expPayout = stages => 10 * stages + stages * (stages + 1);
function expEnd(win) {
  const x = G.exp;
  const stages = x.node; // 끝낸 단계 수
  const cycles = expCycle(stages);
  const first = cycles >= 1 && Profile.expClears === 0;
  const parts = [[`${stages}단계 돌파`, expPayout(stages)]];
  if (cycles) parts.push([`${cycles}바퀴 클리어`, cycles * 300]);
  if (win && x.lives > 0) parts.push(['남은 목숨', x.lives * 100]);
  if (first) parts.push(['첫 클리어', 500]);
  const money = parts.reduce((a, [, v]) => a + v, 0);
  Profile.money = Math.min(99999999, Profile.money + money);
  Profile.expRuns++; Profile.expBest = Math.max(Profile.expBest, stages); if (cycles) Profile.expClears++;
  saveProfile();
  const grade = stages >= 50 ? 'S' : stages >= 30 ? 'A' : stages >= 20 ? 'B' : stages >= 10 ? 'C' : 'D';
  x.result = { win: cycles > 0, retired: win, stages, cycles, money, parts, grade, first, time: Math.round((Date.now() - x.st.t0) / 1000), rank: null };
  setState('expMenu');
  expView('end');
  expSubmitRank(stages).then(ok => { x.result.rank = ok; const e = document.getElementById('ex-rank'); if (e) e.textContent = ok === null ? '랭킹: 올리지 않았어요 (랭킹 참여 꺼짐 등)' : ok ? '🏅 랭킹에 기록했어요!' : '⚠️ 랭킹에 올리지 못했어요 (네트워크)'; });
}

function closeExp() { expModal.style.display = 'none'; if (typeof exClearConf === 'function') exClearConf(); }

/* ---------------------------- 화면 ---------------------------- */
function exToast(title, sub) {
  for (const o of document.querySelectorAll('.ex-toast')) o.remove();
  const t = exEl('div', 'ex-toast'); t.append(exEl('b', '', title), exEl('span', '', sub || ''));
  document.body.append(t); setTimeout(() => t.remove(), 2700);
}
function exConfetti(n = 90) {
  const cols = ['#ffd54f', '#ff7043', '#69f0ae', '#40c4ff', '#e040fb', '#fff'];
  for (let i = 0; i < n; i++) {
    const c = exEl('div', 'ex-conf');
    c.style.left = Math.random() * 100 + 'vw'; c.style.background = cols[i % cols.length];
    c.style.animationDuration = 2.6 + Math.random() * 3 + 's'; c.style.animationDelay = Math.random() * 1.6 + 's';
    c.style.width = 6 + Math.random() * 8 + 'px';
    document.body.append(c); setTimeout(() => c.remove(), 8000);
  }
}
const exClearConf = () => { for (const o of document.querySelectorAll('.ex-conf,.ex-toast')) o.remove(); };

function expHud(box) {
  const x = G.exp, me = players[0];
  const hud = exEl('div', 'ex-hud');
  const chip = (cls, label, val) => { const d = exEl('div', 'ex-chip ' + cls); d.append(exEl('small', '', label)); if (typeof val === 'string') d.append(exEl('b', '', val)); else d.append(val); hud.append(d); return d; };
  chip('life', 'LIFE', '❤️'.repeat(Math.max(0, x.lives)) + '🖤'.repeat(Math.max(0, EXP_LIVES - x.lives)));
  chip('coin', 'COIN', '💰 ' + x.coins);
  const hp = exEl('div'); hp.append(exEl('b', '', `🩺 ${Math.round(x.hp * 100)}%`));
  const bar = exEl('div', 'ex-bar'), fill = exEl('i'); fill.style.width = Math.round(x.hp * 100) + '%'; bar.append(fill); hp.append(bar);
  chip('hp', 'HEALTH', hp);
  chip('deck', 'DECK', `🃏 ${new Set(me.cards).size}/${EXP_SLOTS}종`);
  chip('stage', 'STAGE', `${x.node + 1}단계${expCycle(x.node) ? ` · ${expCycle(x.node) + 1}바퀴` : ''}`);
  if (x.mutation) box.append(exEl('div', 'ex-note', x.mutation.text));
  box.append(hud, exEl('div', 'ex-sub', `압력 P${expPressure(x.node)} · 누적 ${x.turns}/${x.budget}턴 · 전투마다 목표 +7턴 / 엘리트 +8턴 / 보스 +9턴 · 재도전도 합산`));
}
function expTrack(box) {
  const x = G.exp, tr = exEl('div', 'ex-track'), pos = expPos(x.node), base = expCycle(x.node) * EXP_LEN;
  const th = expTheme(x.node);
  if (th) { const lb = exEl('div', 'ex-sub', `${th.icon} ${expCycle(x.node) + 1}바퀴 · ${th.name} (${th.place.battle} → ${th.place.elite} → ${th.place.boss})`); lb.style.color = th.color; box.append(lb); }
  EXP_NODES.forEach((_, i) => {
    const opts = expPlan(base + i);
    const n = exEl('div', 'ex-node' + (i < pos ? ' done' : i === pos ? ' now' : '') + (opts[0] === 'boss' ? ' boss' : ''));
    n.append(exEl('i', '', i < pos ? '✔' : opts.length > 1 ? '❓' : EXP_TYPE[opts[0]].icon), exEl('small', '', i === pos ? '지금' : String(base + i + 1)));
    tr.append(n);
  });
  box.append(tr);
}
function expHeader(box, title) {
  const head = exEl('div', 'ex-head'); head.append(exEl('h2', '', title));
  head.append(exBtn('❓ 설명', () => { const v = G.exp.view; expHelpView(() => expView(v)); }, 'btn'));
  box.append(head); expHud(box); expTrack(box);
}
const exSec = (box, text, sub) => { box.append(exEl('div', 'ex-sec', text)); if (sub) box.append(exEl('div', 'ex-sub', sub)); };

const EXP_SLOTS = 24;
function expNeedsSlot(id) {
  const deck = new Set(players[0].cards);
  return !deck.has(id) && deck.size >= EXP_SLOTS;
}

function expReplace(id, accept, cancel, skip) {
  const p = players[0], counts = countCards(p);
  expView('replace');
  const box = expModal.querySelector('.ex-box');
  box.textContent = '';
  exSec(box, `덱 ${EXP_SLOTS}칸 가득 참 · ${exCardName(id)} 받기`, '교체할 카드를 골라요. 선택한 종류의 강화분도 함께 빠져요.');
  const grid = exEl('div', 'ex-cards');
  for (const [old, level] of Object.entries(counts)) {
    grid.append(exCardItem(0, old, { price: `${level}★ 교체`, fn: () => {
      p.cards = p.cards.filter(card => card !== old);
      if (old === 'void') delete p.voidRound;
      p.stats = buildStats(p);
      closeExp();
      accept();
    } }));
  }
  const actions = exEl('div', 'ex-act');
  actions.append(exBtn('↩ 돌아가기', () => { closeExp(); cancel(); }));
  if (skip) actions.append(exBtn('기존 덱 유지 · 보상 넘기기', () => { closeExp(); skip(); }));
  box.append(actions, grid);
}
function expDeckChips(box) {
  const m = countCards(players[0]), wrap = exEl('div', 'ex-deck');
  for (const id of Object.keys(m)) {
    const sp = exEl('span', m[id] >= MAX_STACK ? 'st' : '', `${exCardName(id)}${m[id] > 1 ? ' ×' + m[id] : ''}${m[id] >= MAX_STACK ? ' ★' : ''}`);
    sp.style.setProperty('--c', RARITY[rarityOf(id)].color); wrap.append(sp);
  }
  if (!Object.keys(m).length) wrap.append(exEl('span', '', '카드 없음'));
  exSec(box, '🃏 내 덱'); box.append(wrap);
}
// 큰 선택 카드 (갈림길·휴식)
function exPick(i, o) {
  const b = exEl('button', 'ex-pick'); b.type = 'button'; b.style.setProperty('--c', o.c); b.style.setProperty('--i', i);
  if (o.tag) b.append(exEl('div', 'tag', o.tag));
  b.append(exEl('div', 'ic', o.icon), exEl('div', 'nm', o.name), exEl('div', 'ds', o.desc));
  if (o.lines && o.lines.length) { const rw = exEl('div', 'rw'); for (const l of o.lines) rw.append(exEl('span', '', l)); b.append(rw); }
  b.onclick = o.fn; return b;
}
// 카드 한 장 (상점·강화·제거)
function exCardItem(i, id, o) {
  const d = CARD_DEFS[id], r = rarityOf(id);
  const b = exEl('button', 'ex-item' + (o.cls ? ' ' + o.cls : '')); b.type = 'button';
  b.style.setProperty('--c', RARITY[r].color); b.style.setProperty('--i', i);
  b.append(exEl('div', 'rt', RARITY[r].name), exEl('div', 'ic', d.icon || '🃏'), exEl('div', 'nm', d.name), exEl('div', 'ds', (d.desc || [])[0] || ''), exEl('div', 'pr', o.price));
  b.onclick = o.fn; return b;
}

/* ---------------------------- 랜덤 이벤트 ---------------------------- */
const exRand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const EXP_EVENTS = [
  { icon: '🧙', name: '수상한 약장수', desc: '"이 약을 마시면 강해질 거야… 아마도?"', ch: x => [
    { icon: '🧪', name: '마신다', lines: ['체력 -20%', '🟪 영웅 카드 3장 중 1장'], fn: () => { x.hp = Math.max(0.1, x.hp - 0.2); exEventPack(x, 'epic'); } },
    { icon: '🙅', name: '거절한다', lines: ['아무 일도 없음'], fn: () => exEventDone(x, '조용히 지나갔어요') }] },
  { icon: '🎲', name: '길가의 도박사', desc: '"한 판 어때? 운이 좋으면 두 배다!"', ch: x => [
    { icon: '🪙', name: '50 코인 걸기', lines: ['55% → +110 코인', '45% → 50 잃음'], need: 50, fn: () => { x.coins -= 50; if (Math.random() < 0.55) { x.coins += 110; exEventDone(x, '🎉 이겼다! +110 코인'); } else exEventDone(x, '💸 졌다… -50 코인'); } },
    { icon: '💰', name: '전부 걸기', lines: ['50% → 코인 2.5배', '50% → 전부 잃음'], need: 1, fn: () => { if (Math.random() < 0.5) { const g = Math.round(x.coins * 1.5); x.coins += g; exEventDone(x, `🎉 대박! +${g} 코인`); } else { x.coins = 0; exEventDone(x, '💀 전부 잃었어요'); } } },
    { icon: '🚶', name: '무시한다', lines: ['아무 일도 없음'], fn: () => exEventDone(x, '유혹을 뿌리쳤어요') }] },
  { icon: '📦', name: '버려진 보급 상자', desc: '전투의 흔적이 남은 상자가 있다. 함정일지도?', ch: x => [
    { icon: '🔓', name: '열어본다', lines: ['70% → 코인 +60~100', '30% → 체력 -25%'], fn: () => { if (Math.random() < 0.7) { const g = exRand(60, 100) + x.node * 2; x.coins += g; exEventDone(x, `📦 보급품! +${g} 코인`); } else { x.hp = Math.max(0.1, x.hp - 0.25); exEventDone(x, '💥 함정이었다! 체력 -25%'); } } },
    { icon: '👟', name: '조심히 지나간다', lines: ['체력 +10%'], fn: () => { x.hp = Math.min(1, x.hp + 0.1); exEventDone(x, '무사히 쉬었어요 (체력 +10%)'); } }] },
  { icon: '🗿', name: '피의 제단', desc: '제단이 속삭인다. "대가를 치러라, 힘을 주마."', ch: x => [
    { icon: '🃏', name: '카드를 바친다', lines: ['덱의 카드 1장 랜덤 제거', '🟨 전설 카드 3장 중 1장'], need: 'card', fn: () => { const p = players[0]; const i = exRand(0, p.cards.length - 1); const g = p.cards.splice(i, 1)[0]; p.stats = buildStats(p); x.note = `🗿 ${exCardName(g)} 을(를) 바쳤다`; exEventPack(x, 'legend'); } },
    { icon: '🩸', name: '피를 바친다', lines: ['체력 -30%', '코인 +100'], fn: () => { x.hp = Math.max(0.1, x.hp - 0.3); x.coins += 100; exEventDone(x, '🩸 체력 -30%, 코인 +100'); } },
    { icon: '🚶', name: '떠난다', lines: ['아무 일도 없음'], fn: () => exEventDone(x, '제단을 뒤로했어요') }] },
  { icon: '🔧', name: '떠돌이 정비사', desc: '"탱크 좀 봐줄까? 부품값만 받을게."', ch: x => [
    { icon: '🔼', name: '카드 강화', lines: [`💰 ${expPrice(40)}`, '3★까지 강화'], need: expPrice(40), fn: () => { x.upg = { from: 'event', cost: expPrice(40) }; expView('upgrade'); } },
    { icon: '💚', name: '무료 정비', lines: ['체력 +20%'], fn: () => { x.hp = Math.min(1, x.hp + 0.2); exEventDone(x, '💚 체력 +20%'); } }] },
  { icon: '🌠', name: '별똥별', desc: '하늘에서 무언가 떨어졌다! 반짝이는 카드가 꽂혀 있다.', ch: x => [
    { icon: '✨', name: '주워 간다', lines: ['🟦 희귀 카드 3장 중 1장 (무료)'], fn: () => exEventPack(x, 'rare') }] },
  { icon: '⛲', name: '신비한 샘', desc: '맑은 물이 솟아오르는 샘이다.', ch: x => [
    { icon: '💧', name: '마신다', lines: ['체력 +40%'], fn: () => { x.hp = Math.min(1, x.hp + 0.4); Sfx.synergy(); exEventDone(x, '💧 체력 +40%'); } },
    { icon: '🪙', name: '동전을 던진다', lines: ['💰 20 → 소원 성취?', '60% → 영웅 카드 팩'], need: 20, fn: () => { x.coins -= 20; if (Math.random() < 0.6) exEventPack(x, 'epic'); else exEventDone(x, '…아무 일도 일어나지 않았다'); } }] },
  { icon: '🪖', name: '방랑 상인', desc: '"네 카드 중 하나를 사겠다. 후하게 쳐주지."', ch: x => [
    { icon: '🤝', name: '카드 1장 판다', lines: ['덱의 카드 1장 랜덤 제거', '코인 +90'], need: 'card', fn: () => { const p = players[0]; const g = p.cards.splice(exRand(0, p.cards.length - 1), 1)[0]; p.stats = buildStats(p); x.coins += 90; exEventDone(x, `🤝 ${exCardName(g)} 판매 +90 코인`); } },
    { icon: '🙅', name: '거절한다', lines: ['아무 일도 없음'], fn: () => exEventDone(x, '거래하지 않았어요') }] },
  { icon: '❤️', name: '생명의 샘', desc: '영험한 기운이 감도는 샘. 목숨을 늘릴 수 있다는 소문이…', ch: x => [
    { icon: '🙏', name: '기도한다', lines: [`💰 ${expPrice(150)}`, '목숨 +1 (최대 3)'], need: expPrice(150), fn: () => { if (x.lives >= EXP_LIVES + 1) { exEventDone(x, '이미 목숨이 가득해요 (코인 사용 안 함)'); return; } x.coins -= expPrice(150); x.lives++; Sfx.synergy(); exEventDone(x, '❤️ 목숨 +1!'); } },
    { icon: '🚶', name: '떠난다', lines: ['아무 일도 없음'], fn: () => exEventDone(x, '샘을 뒤로했어요') }] },
  { icon: '⚔️', name: '매복!', desc: '적이 길을 막았다! 정면 돌파할까, 우회할까?', ch: x => [
    { icon: '🔥', name: '정면 돌파', lines: ['영웅 카드 보상 전투', '코인 1.5배'], fn: () => { x.fork = true; expFight('battle'); } },
    { icon: '🏃', name: '우회한다', lines: ['체력 -15%'], fn: () => { x.hp = Math.max(0.1, x.hp - 0.15); exEventDone(x, '🏃 돌아가느라 체력 -15%'); } }] }
];
let exLastEv = -1;
function expRollEvent() {
  let i; do { i = exRand(0, EXP_EVENTS.length - 1); } while (i === exLastEv && EXP_EVENTS.length > 1);
  exLastEv = i; return i;
}
function exEventDone(x, msg) { x.note = msg; x.ev = null; expNext(); }
function exEventPack(x, rarity) {
  x.packRet = 'next'; x.phase = 'pack'; closeExp();
  G.expPack = rarity; G.cardQueue = [0]; G.comebackIds = []; G.cardLoser = 0;
  players[0].rerolls = startRerolls(players[0]);
  openCards();
}

/* ---------------------------- 도움말 ---------------------------- */
function expHelpView(onClose) {
  expModal.style.display = 'flex'; expModal.scrollTop = 0; expModal.textContent = '';
  const box = exEl('div', 'ex-box'); expModal.append(box);
  const head = exEl('div', 'ex-head'); head.append(exEl('h2', '', '🗡️ 원정 모드 설명'));
  box.append(head, exEl('div', 'ex-sub', 'AI를 끝없이 돌파하는 무한 로그라이크예요. 카드를 모아 덱을 키우세요!'));
  const rows = [
    ['🎯', '목표: 무한 단계!', '1단계부터 끝없이 올라가요. 10단계마다 👑 보스가 나오고, 잡으면 다음 바퀴로 계속 갈 수 있어요. 한 단계는 1라운드 선승제. 오른 단계 수가 🏅 랭킹에 올라가요!'],
    ['❤️', '목숨 2개 · 체력은 이어져요', '지면 목숨이 1개 줄고 같은 단계를 다시 해요. 목숨이 0이 되면 원정 종료(그때까지 단계 보상은 받아요). 보스를 잡으면 목숨 +1(최대 3). 체력은 단계가 끝나도 이어지니 상점·휴식으로 챙기세요.'],
    ['🃏', '카드로 강해져요', '시작할 때 카드 2장을 고르고, 전투에서 이길 때마다 카드 3장 중 1장을 얻어요. 같은 카드 3장을 모으면 ★ 각성!'],
    ['⚔️', '전투 · 🔥 엘리트 · 👑 보스', '전투 = 일반 적. 엘리트 = 강한 적(이기면 영웅 카드 + 코인 100). 보스 = 체력 1.8배에 거대화 ★와 전설 카드.'],
    ['❓', '갈림길: 일부러 전투를 고르면 보너스', '상점/휴식 대신 전투를 고르면 코인 1.5배 + 영웅 카드 3장 중 1장이 나와요. 체력이 넉넉하면 도전해 보세요.'],
    ['🎲', '랜덤 이벤트', '❓ 칸에서 이벤트를 고를 수 있어요. 도박·거래·제단·보급 상자… 운이 좋으면 큰 이득, 나쁘면 손해! 신중하게 고르세요.'],
    ['🎰', '보스 뒤 룰렛', '턴 목표 이내면 유리한 효과, 초과하면 해로운 효과가 다음 한 바퀴에 적용돼요. 30% 확률로 중립 효과도 함께 나와요. 전투 코인은 기본 전투 보상에만 적용돼요.'],
    ['🗺️', '원정 테마', '바퀴마다 새로운 테마가 등장해요. 여섯 곳을 모두 지나면 다시 섞고, 직전 테마는 연달아 나오지 않아요.'],
    ['🔥', '엘리트와 보스', '엘리트는 영웅 3★, 보스는 전설 3★를 갖고 나와요. 엘리트가 전설 1장을 추가로 얻을 확률은 첫 바퀴 20%에서 매 바퀴 5%p씩 올라 최대 60%예요.'],
    ['🔒', '4바퀴부터 카드 봉인', '희귀도가 높고 같은 등급에서 별이 많은 카드가 대상이에요. 엘리트는 1장, 보스는 해당 종류 전체를 그 전투 동안 봉인해요.'],
    ['🛒', '상점 · 🏕️ 휴식', '코인으로 카드·카드 팩·카드 강화(+1장)·체력을 사요. 휴식은 체력 회복 / 카드 강화(무료) / 카드 제거 / 코인 중 1개.'],
    ['💵', '끝나면 달러 보상', '오른 단계가 높을수록 보상이 커져요 (단계마다 점점 더 많이). 보스 바퀴 돌파 +$300, 첫 클리어 +$500, 보스 뒤 정산하면 남은 목숨 × $100. 달러는 내 탱크 꾸미기·강화에 써요.']
  ];
  const wrap = exEl('div', 'ex-help');
  rows.forEach(([ic, t, d], i) => { const r = exEl('div', 'row'); r.style.setProperty('--i', i); const tx = exEl('div'); tx.append(exEl('b', '', t), exEl('p', '', d)); r.append(exEl('div', 'n', ic), tx); wrap.append(r); });
  box.append(wrap);
  const act = exEl('div', 'ex-act'); act.append(exBtn('알겠어요, 출발! ▶', () => onClose(), 'btn btn-orange')); box.append(act);
}

/* ---------------------------- 화면 본체 ---------------------------- */
function expView(view) {
  const x = G.exp;
  x.view = view;
  setState('expMenu');
  exClearConf();
  expModal.style.display = 'flex';
  expModal.scrollTop = 0;
  expModal.textContent = '';
  const box = exEl('div', 'ex-box');
  expModal.append(box);
  const note = exEl('div', 'ex-note', x.note || ''); x.note = '';
  const act = exEl('div', 'ex-act');
  const quit = () => exBtn('🏳️ 포기', () => { if (x.quitArm) expEnd(false); else { x.quitArm = true; note.textContent = '한 번 더 누르면 원정을 포기해요'; } }, 'btn');

  if (view === 'map') {
    expHeader(box, `🗡️ 원정 · ${x.node + 1}단계 갈림길`);
    exSec(box, '어느 쪽으로 갈까요?');
    const grid = exEl('div', 'ex-cards');
    expPlan(x.node).forEach((t, i) => {
      const info = EXP_TYPE[t], battle = t === 'battle';
      const rw = battle ? expReward('battle', x.node, true) : null;
      const lines = battle ? rw.lines : t === 'event' ? ['🎲 도박', '📦 보급', '🧙 거래', '🌠 행운'] : t === 'shop' ? ['🃏 카드 구매', '🎁 팩', '💊 체력'] : ['💚 체력 +45%', '🔼 카드 강화', '🗑️ 정리'];
      grid.append(exPick(i, { c: info.c, icon: info.icon, name: battle ? expPlaceName('battle', x.node) : info.name, desc: battle ? '위험하지만 보상이 가장 좋아요' : info.sub, lines, tag: battle ? '🔥 선택 전투 보너스' : '', fn: () => { Sfx.cardMove(); expPick(t, true); } }));
    });
    box.append(grid);
    expDeckChips(box);
  } else if (view === 'shop') {
    expHeader(box, '🛒 상점');
    if (!x.shop) {
      const me = players[0], maxed = maxedCards(me), w = { common: 40, rare: 35, epic: 20 + x.node, legend: 6 };
      const ids = [];
      while (ids.length < 3) ids.push(expRoll(expCardPool(w, [...ids, ...maxed], players[0])));
      x.shop = ids.map(id => ({ id, price: expPrice(EXP_PRICE[rarityOf(id)] || 50), sold: false }));
    }
    exSec(box, '카드 구매', '사면 바로 덱에 들어와요');
    const grid = exEl('div', 'ex-cards');
    x.shop.forEach((it, i) => {
      if (players[0].cards.includes(it.id)) it.price = expUpgradePrice(it.id);
      grid.append(exCardItem(i, it.id, {
        cls: it.sold ? 'sold' : x.coins < it.price ? 'poor' : '', price: it.sold ? '✔ 구매함' : `💰 ${it.price}`,
        fn: () => {
          if (it.sold) return;
          if ((countCards(players[0])[it.id] || 0) >= 2) { x.note = '상점에서는 2★까지만 가능해요'; expView('shop'); return; }
          if (x.coins < it.price) { x.note = '💸 코인이 부족해요'; expView('shop'); return; }
          if (expNeedsSlot(it.id)) {
            expReplace(it.id, () => grid.children[i].click(), () => expView('shop'));
            return;
          }
          x.coins -= it.price; it.sold = true; players[0].cards.push(it.id); players[0].stats = buildStats(players[0]); Sfx.cardPick();
          x.note = `✅ ${exCardName(it.id)} 구매!`; expView('shop');
        }
      }));
    });
    box.append(grid);
    exSec(box, '🎁 카드 팩', '해당 등급 카드 3장 중 1장을 골라요');
    const pgrid = exEl('div', 'ex-cards');
    EXP_PACKS.forEach((pack, i) => {
      const pk = { ...pack, price: expPrice(pack.price) };
      pgrid.append(exPick(i, {
        c: RARITY[pk.k].color, icon: pk.icon, name: pk.name, desc: `${RARITY[pk.k].name} 카드만 나와요`, lines: [(x.coins < pk.price ? '💸 ' : '💰 ') + pk.price],
        fn: () => {
          if (x.coins < pk.price) { x.note = '💸 코인이 부족해요'; expView('shop'); return; }
          x.coins -= pk.price; Sfx.cardPick(); x.st.packs++; x.packRet = 'shop';
          x.phase = 'pack'; closeExp();
          G.expPack = pk.k; G.cardQueue = [0]; G.comebackIds = []; G.cardLoser = 0;
          players[0].rerolls = startRerolls(players[0]);
          openCards();
        }
      }));
    });
    box.append(pgrid);
    exSec(box, '🧰 서비스');
    const sgrid = exEl('div', 'ex-cards');
    sgrid.append(exPick(0, { c: '#42a5f5', icon: '🔼', name: '카드 강화', desc: '2★까지 · 전설·샷건·3연발은 25% 추가', lines: [`💰 ${expPrice(30)}부터`], fn: () => {
      x.upg = { from: 'shop' }; expView('upgrade');
    } }));
    const healPrice = expPrice(40);
    sgrid.append(exPick(1, { c: '#ec407a', icon: '💊', name: '체력 +30%', desc: '다음 전투 전에 체력을 채워요', lines: [(x.coins < healPrice ? '💸 ' : '💰 ') + healPrice], fn: () => {
      if (x.coins < healPrice) { x.note = '💸 코인이 부족해요'; } else { x.coins -= healPrice; x.hp = Math.min(1, x.hp + 0.3); x.note = '✅ 체력 회복!'; Sfx.synergy(); }
      expView('shop');
    } }));
    box.append(sgrid);
    act.append(exBtn('➡️ 다음으로', () => { x.shop = null; expNext(); }, 'btn btn-orange'));
    expDeckChips(box);
  } else if (view === 'rest') {
    expHeader(box, '🏕️ 휴식');
    exSec(box, '하나를 고르세요', '모닥불 앞에서 딱 한 가지만 할 수 있어요');
    const grid = exEl('div', 'ex-cards');
    [
      ['#66bb6a', '💚', '푹 쉬기', '지친 탱크를 정비해요', ['체력 +45%'], () => { x.hp = Math.min(1, x.hp + 0.45); Sfx.synergy(); expNext(); }],
      ['#42a5f5', '🔼', '카드 강화', '무료로 2★까지 강화', ['무료'], () => { x.upg = { from: 'rest', cost: 0 }; expView('upgrade'); }],
      ['#ab47bc', '🗑️', '카드 정리', '약한 카드를 덱에서 빼요', ['카드 1장 제거'], () => expView('remove')],
      ['#ffca28', '💰', '약탈', '근처 야영지를 털어요', ['코인 +50'], () => { x.coins += 50; x.st.coins += 50; expNext(); }]
    ].forEach(([c, icon, name, desc, lines, fn], i) => grid.append(exPick(i, { c, icon, name, desc, lines, fn })));
    box.append(grid);
    expDeckChips(box);
  } else if (view === 'upgrade') {
    expHeader(box, '🔼 카드 강화');
    exSec(box, '한 장 더 얻을 카드를 고르세요', '상점과 휴식은 2★까지 · 3★는 엘리트 보상과 이벤트에서만 가능해요');
    const grid = exEl('div', 'ex-cards'), m = countCards(players[0]);
    let i = 0;
    for (const id of Object.keys(m)) {
      if (m[id] >= (x.upg.from === 'event' ? MAX_STACK : 2)) continue;
      const cost = x.upg.from === 'shop' ? expUpgradePrice(id) : x.upg.cost;
      grid.append(exCardItem(i++, id, { price: `${m[id]}★ → ${m[id] + 1}★ · 💰 ${cost}`, fn: () => {
        if (x.coins < cost) { note.textContent = '💸 코인이 부족해요'; return; }
        const p = players[0]; p.cards.push(id); p.stats = buildStats(p); Sfx.synergy();
        x.coins -= cost; if (x.upg.from === 'shop') { x.note = `✅ ${exCardName(id)} 강화!`; expView('shop'); } else expNext();
      } }));
    }
    if (!grid.children.length) grid.append(exEl('div', 'ex-note', '강화할 수 있는 카드가 없어요'));
    box.append(grid);
    act.append(exBtn('↩️ 돌아가기', () => expView(x.upg.from)));
  } else if (view === 'remove') {
    expHeader(box, '🗑️ 카드 제거');
    exSec(box, '제거할 카드를 고르세요', '카드 1장이 덱에서 빠져요');
    const grid = exEl('div', 'ex-cards'), m = countCards(players[0]);
    let i = 0;
    for (const id of Object.keys(m)) grid.append(exCardItem(i++, id, { price: `×${m[id]} 보유`, fn: () => { const p = players[0]; p.cards.splice(p.cards.lastIndexOf(id), 1); p.stats = buildStats(p); expNext(); } }));
    if (!Object.keys(m).length) grid.append(exEl('div', 'ex-note', '제거할 카드가 없어요'));
    box.append(grid);
    act.append(exBtn('↩️ 돌아가기', () => expView('rest')));
  } else if (view === 'event') {
    const E = EXP_EVENTS[x.ev];
    expHeader(box, `${E.icon} ${E.name}`);
    const e = exEl('div', 'ex-end'); e.append(exEl('div', 'ex-sub', E.desc)); box.append(e);
    exSec(box, '어떻게 할까요?');
    const grid = exEl('div', 'ex-cards');
    E.ch(x).forEach((c, i) => {
      const lack = (typeof c.need === 'number' && x.coins < c.need) || (c.need === 'card' && !players[0].cards.length);
      const btn = exPick(i, { c: lack ? '#546e7a' : '#ab47bc', icon: c.icon, name: c.name, desc: lack ? (c.need === 'card' ? '바칠 카드가 없어요' : '💸 코인이 부족해요') : '', lines: c.lines, fn: () => { if (lack) return; Sfx.cardMove(); c.fn(); } });
      grid.append(btn);
    });
    box.append(grid);
  } else if (view === 'cycle') {
    const cyc = expCycle(x.node);
    box.style.borderColor = '#ffd54f';
    const e = exEl('div', 'ex-end');
    e.append(exEl('div', 'big', `🏆 ${cyc}바퀴 돌파!`), exEl('div', 'sub', `👑 ${x.node}단계 보스를 쓰러뜨렸어요! 💰 +${x.cycleCoin} · 체력 +50% · 목숨 +1 (최대 3)`));
    const st = exEl('div', 'ex-stats');
    [['지금 단계', `${x.node}단계`], ['❤️ 목숨', String(x.lives)], ['💰 코인', String(x.coins)], ['지금 정산하면', `💵 +$${expPayout(x.node) + cyc * 300 + x.lives * 100}`], ['다음 바퀴', `적 체력·카드 ↑`]].forEach(([l, v], i) => { const d = exEl('div'); d.style.setProperty('--i', i); d.append(exEl('small', '', l), exEl('b', '', v)); st.append(d); });
    e.append(exEl('div', 'ex-note', `총 ${x.turns}/${x.budget}턴 · ${x.fast ? '목표 달성' : '목표 초과'} · 다음 압력 P${cyc}`));
    const roll = exEl('div', x.fast ? 'ex-roll' : 'ex-roll bad', x.fast ? '유리한 룰렛 · 다음 한 바퀴' : '해로운 룰렛 · 다음 한 바퀴');
    const reel = exEl('div', 'ex-reel'), strip = exEl('div');
    const pool = x.fast ? EXP_MUTATIONS.good : EXP_MUTATIONS.bad;
    const icons = x.fast ? ['💰', '🎯', '💚'] : ['🛡️', '📉', '🔒'];
    const result = pool.findIndex(item => x.nextMutation.text.startsWith(item.text));
    for (let i = 0; i <= 12; i++) strip.append(exEl('span', '', icons[(i + result) % icons.length]));
    reel.append(strip);
    roll.append(reel, exEl('strong', '', x.nextMutation.text));
    e.append(roll);
    e.append(st, exEl('div', 'ex-sub', '계속 올라갈수록 달러 보상이 단계에 비례해 커져요. 하지만 목숨이 다하면 그때까지의 단계 보상만 받아요 (남은 목숨 보너스 없음).'));
    box.append(e);
    act.append(exBtn(`▶ ${x.node + 1}단계부터 계속 도전!`, () => { exClearConf(); expNext0(); }, 'btn btn-orange'), exBtn('💰 여기서 정산하고 끝내기', () => expEnd(true)));
  } else if (view === 'lose') {
    expHeader(box, '💔 패배');
    const e = exEl('div', 'ex-end'); e.append(exEl('div', 'big lose', '패배…'), exEl('div', 'sub', `목숨이 ${x.lives}개 남았어요. 같은 단계를 다시 도전해요 (체력은 ${Math.round(x.hp * 100)}%로 이어져요)`));
    box.append(e);
    expDeckChips(box);
    act.append(exBtn('🔁 다시 도전', () => expFight(x.type), 'btn btn-orange'));
  } else if (view === 'end') {
    const r = x.result, GC = { S: '#ffd54f', A: '#69f0ae', B: '#40c4ff', C: '#b0bec5', D: '#90a4ae' };
    box.style.borderColor = r.retired ? '#ffd54f' : '#546e7a';
    const e = exEl('div', 'ex-end');
    e.append(exEl('div', 'big' + (r.retired ? '' : ' lose'), r.retired ? `🏆 ${r.stages}단계 정산!` : `💀 ${r.stages}단계에서 쓰러졌어요`));
    e.append(exEl('div', 'sub', r.cycles ? `👑 보스 ${r.cycles}마리를 쓰러뜨렸어요!${r.first ? ' 🎉 첫 클리어 달성!' : ''}` : `${r.stages}단계까지 도달했어요. 다음엔 더 멀리!`));
    const g = exEl('div', 'ex-grade', r.grade); g.style.color = GC[r.grade]; g.style.borderColor = GC[r.grade]; g.style.boxShadow = `0 0 30px ${GC[r.grade]}88, inset 0 0 20px ${GC[r.grade]}44`;
    e.append(g);
    const st = exEl('div', 'ex-stats');
    [['도달 단계', `${r.stages}단계${r.cycles ? ` (${r.cycles}바퀴)` : ''}`], ['승리', `${x.st.wins}회`], ['번 코인', `💰 ${x.st.coins}`], ['덱', `🃏 ${players[0].cards.length}장`], ['걸린 시간', `${Math.floor(r.time / 60)}분 ${r.time % 60}초`], ['최고 기록', `${Profile.expBest}단계 · 클리어 ${Profile.expClears}회`]].forEach(([l, v], i) => { const d = exEl('div'); d.style.setProperty('--i', i); d.append(exEl('small', '', l), exEl('b', '', v)); st.append(d); });
    e.append(st);
    const money = exEl('div', 'ex-money', '💵 +$0'); e.append(money);
    const br = exEl('div', 'ex-sub', r.parts.map(([n, v]) => `${n} +$${v}`).join(' · ')); e.append(br);
    const rk = exEl('div', 'ex-sub', '🏅 랭킹에 올리는 중...'); rk.id = 'ex-rank'; e.append(rk);
    box.append(e);
    // 달러가 올라가는 연출
    let cur = 0; const step = Math.max(1, Math.ceil(r.money / 50));
    const tick = setInterval(() => { cur = Math.min(r.money, cur + step); money.textContent = `💵 +$${cur}`; if (cur >= r.money) clearInterval(tick); if (!expOpen()) clearInterval(tick); }, 30);
    if (r.retired && r.cycles) { Sfx.victory(); setTimeout(() => Sfx.synergy(), 900); exConfetti(110); } else Sfx.cardMove();
    expDeckChips(box);
    act.append(exBtn('🔁 새 원정', () => { exClearConf(); closeExp(); expStart(); }, 'btn btn-orange'), exBtn('🏠 메인으로', () => { exClearConf(); closeExp(); backToMenu(); }));
  }
  box.append(note);
  if (view !== 'end' && view !== 'cycle') act.append(quit());
  box.append(act);
}
