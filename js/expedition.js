'use strict';

/* ============================================================
   🗡️ 원정 모드 (싱글 로그라이크): AI 10단계를 연속으로 돌파
   - 한 단계 = 1라운드 선승제, 체력은 단계가 끝나도 이어짐, 목숨 2개
   - 전투 승리 → 카드 보상(엘리트는 2장) · 상점(코인) · 휴식 · 보스
   - 로컬·AI 전용 (온라인 동기화 없음). 끝나면 달러 보상
   ============================================================ */
const EXP_NODES = [
  ['battle'], ['battle'], ['shop', 'battle'], ['shop', 'battle'], ['elite'],
  ['rest', 'battle'], ['battle'], ['shop', 'rest'], ['elite'], ['boss']
];
const EXP_TYPE = {
  battle: { icon: '⚔️', name: '전투', sub: '적 AI와 1라운드 승부 · 이기면 카드 3장 중 1장' },
  elite: { icon: '🔥', name: '엘리트', sub: '강한 적 · 이기면 영웅 카드 4장 중 1장 + 강화 후보 1장 + 코인 100' },
  boss: { icon: '👑', name: '보스', sub: '체력 1.8배 · 전설 카드 보유' },
  shop: { icon: '🛒', name: '상점', sub: '코인으로 카드·체력 구매' },
  rest: { icon: '🏕️', name: '휴식', sub: '체력 회복 · 카드 강화 · 카드 제거 · 코인' }
};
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
#exp-modal{position:fixed;inset:0;background:radial-gradient(ellipse at 50% 0%,rgba(120,40,40,.55),rgba(4,5,16,.95) 70%);display:none;align-items:flex-start;justify-content:center;overflow-y:auto;z-index:100;touch-action:pan-y}
#exp-modal .pf-box{width:900px;border-color:#ff7043;box-shadow:0 0 40px rgba(255,112,67,.25)}
.ex-top{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}
.ex-top div{flex:1 1 120px;background:#0b0d1e;border:1px solid #2b315f;border-radius:10px;padding:8px 12px;color:#9aa0c8;font-size:13px;display:flex;justify-content:space-between}
.ex-top b{color:#fff}
.ex-path{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 14px}
.ex-path span{flex:1 1 52px;min-width:46px;text-align:center;padding:8px 2px;border-radius:10px;border:2px solid #2b315f;background:#0b0d1e;font-size:20px;color:#fff}
.ex-path span small{display:block;font-size:10px;color:#9aa0c8}
.ex-path span.done{opacity:.45}
.ex-path span.now{border-color:#ffd54f;box-shadow:0 0 12px rgba(255,213,79,.5)}
.ex-title{font-size:20px;font-weight:900;color:#fff;margin:10px 0 6px}
.ex-note{color:#ffd54f;font-weight:800;min-height:20px;margin-top:8px}
.ex-deck{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px}
.ex-deck span{background:#0b0d1e;border:1px solid #2b315f;border-radius:8px;padding:3px 8px;font-size:12px;color:#e6e8ff}
.ex-act{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
`;
document.head.append(Object.assign(document.createElement('style'), { textContent: EXP_CSS }));
document.body.append(expModal);

const exEl = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const exCardName = id => CARD_DEFS[id] ? `${CARD_DEFS[id].icon || ''} ${CARD_DEFS[id].name}` : id;
const exBtn = (text, fn, cls = 'btn') => { const b = exEl('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };

/* ---------------------------- 시작 / 흐름 ---------------------------- */
function expStart() {
  Sfx.cardPick();
  Net.active = false;
  G.menuPage = null;
  G.ai = 'easy';
  startMatch('1v1');
  G.challenge = null; G.vote = null;
  WINS_TO_MATCH = 1;
  G.exp = { node: 0, lives: EXP_LIVES, coins: 20, hp: 1, hpBefore: 1, type: 'battle', phase: 'opening', gained: 0, retry: false };
  players[AI_ID].cards = [];
  RNG.setSeed((Date.now() ^ ((Math.random() * 0xFFFFFFFF) >>> 0)) >>> 0);
  for (const p of players) { p.rerolls = startRerolls(p); p.stats = buildStats(p); }
  G.cardQueue = [0, 0]; G.comebackIds = []; G.cardLoser = 0; // 시작 카드 2장
  openCards();
}

// 카드 선택이 끝나고 큐가 비면 호출됨
function expAfterPick() {
  const x = G.exp;
  if (x.phase === 'opening') { x.phase = 'map'; expShowNode(); return; }
  if (x.phase === 'pack') { x.phase = 'map'; expView('shop'); return; }
  x.phase = 'map';
  expShowNode();
}

function expShowNode() {
  const x = G.exp, opts = EXP_NODES[x.node];
  if (opts.length === 1) { expPick(opts[0]); return; }
  expView('map');
}

function expPick(type) {
  const x = G.exp;
  if (type === 'shop') { x.shop = null; expView('shop'); return; }
  if (type === 'rest') { expView('rest'); return; }
  expFight(type);
}

function expNext() { // 상점·휴식을 마치고 다음 칸으로
  G.exp.node++;
  expShowNode();
}

/* ---------------------------- 적 덱 ---------------------------- */
function expCardPool(rarityWeights, exclude) {
  const list = [];
  for (const [k, w] of Object.entries(rarityWeights)) {
    const ids = RARITY_LIST[k].filter(id => id !== 'thief' && !exclude.includes(id) && !disabledCards.includes(id));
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
function expEnemyDeck(type, idx) {
  const n = type === 'boss' ? 7 : type === 'elite' ? 4 + Math.floor(idx / 3) : 1 + Math.floor(idx * 0.55);
  const w = { common: 50, rare: 30 + idx * 2, epic: 10 + idx * 3, legend: type === 'battle' ? 0 : 4 };
  const deck = [];
  const forced = type === 'boss' ? 2 : type === 'elite' ? 1 : 0;
  for (let i = 0; i < forced; i++) deck.push(expRoll(expCardPool({ legend: 1 }, deck)));
  if (type === 'boss') deck.push('giant', 'giant', 'giant'); // 보스는 거대화 3단계(★)
  while (deck.length < n + (type === 'boss' ? 3 : 0)) {
    const id = expRoll(expCardPool(w, deck));
    deck.push(id);
  }
  return deck;
}

// 엘리트·보스의 꾸미기 (일반 적은 기본 모습)
function expEnemyCos(type) {
  const c = Object.fromEntries(COS_TYPES.map(t => [t, cosDefault(t)]));
  if (type === 'boss') Object.assign(c, { paint: 'gold', hat: 'royal', eyes: 'glow', emblem: 'crownem', barrel: 'flameb', wheel: 'goldw', cape: 'royalcape', wings: 'dragonw', aura: 'inferno', pet: 'dragon', trail: 'ember', boom: 'firework' });
  else if (type === 'elite') Object.assign(c, { paint: 'flamep', hat: 'horns', eyes: 'angry', emblem: 'skull', barrel: 'rubyb', wheel: 'redw', cape: 'blackcape', wings: 'demon', aura: 'flame', trail: 'flame' });
  return c;
}

/* ---------------------------- 전투 ---------------------------- */
function expFight(type) {
  const x = G.exp, idx = x.node;
  x.type = type; x.phase = 'fight'; x.hpBefore = x.hp;
  const lvl = type === 'boss' || idx >= 7 ? 'hard' : idx >= 3 ? 'normal' : 'easy';
  G.ai = lvl;
  const e = players[AI_ID];
  e.cards = expEnemyDeck(type, idx);
  e.deals = [];
  e.expHpMul = type === 'boss' ? 1.8 : type === 'elite' ? 1.25 : 1;
  e.name = type === 'boss' ? '👑 보스' : type === 'elite' ? '🔥 엘리트' : `AI (${AI_LEVELS[lvl].name})`;
  e.cos = expEnemyCos(type);
  if (type === 'boss') e.color = '#ffc400'; else if (type === 'elite') e.color = '#e53935';
  e.stats = buildStats(e);
  players[0].stats = buildStats(players[0]);
  for (const p of players) p.score = 0;
  G.teamScores = [0, 0];
  closeExp();
  startRound();
  showBanner(`${EXP_TYPE[type].icon} 원정 ${idx + 1}/${EXP_NODES.length} · ${EXP_TYPE[type].name}`, `❤️ 목숨 ${x.lives} · 💰 ${x.coins} · 적 카드 ${e.cards.length}장`, '#ff7043', 2.4);
}

// 라운드가 끝나고 승리 화면이 지나면 호출 (game.js roundEnd)
function expRoundOver() {
  const x = G.exp, me = players[0];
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
  x.hp = Math.min(1, me.hp / Math.max(1, me.roundMaxHp) + 0.12);
  const coin = x.type === 'elite' ? 100 : 35 + x.node * 4;
  x.coins += coin; x.lastCoin = coin;
  x.node++;
  if (x.node >= EXP_NODES.length) { expEnd(true); return; }
  // 카드 보상 (엘리트는 2장, 강화된 후보)
  const elite = x.type === 'elite';
  G.cardQueue = elite ? [0, 0] : [0];
  G.comebackIds = elite ? [0] : [];
  G.expPack = elite ? 'epic' : null; // 엘리트: 영웅 카드 팩 + 강화 후보 1장
  G.cardLoser = 0;
  me.rerolls = startRerolls(me);
  x.phase = 'reward';
  setState('cards');
  openCards();
}

/* ---------------------------- 끝 ---------------------------- */
function expEnd(win) {
  const x = G.exp;
  const stages = win ? EXP_NODES.length : x.node;
  const money = stages * 15 + (win ? 300 : 0);
  Profile.money = Math.min(99999999, Profile.money + money);
  Profile.expRuns++; Profile.expBest = Math.max(Profile.expBest, stages); if (win) Profile.expClears++;
  saveProfile();
  x.result = { win, stages, money };
  setState('expMenu');
  expView('end');
}

function closeExp() { expModal.style.display = 'none'; }

/* ---------------------------- 화면 ---------------------------- */
function expHeader(box, title) {
  const x = G.exp, me = players[0];
  box.append(exEl('h2', '', title));
  const top = exEl('div', 'ex-top');
  for (const [l, v] of [['❤️ 목숨', '♥'.repeat(Math.max(0, x.lives))], ['💰 코인', x.coins], ['🩺 체력', Math.round(x.hp * 100) + '%'], ['🃏 내 카드', me.cards.length + '장']]) {
    const d = exEl('div'); d.append(exEl('span', '', l), exEl('b', '', v)); top.append(d);
  }
  box.append(top);
  const path = exEl('div', 'ex-path');
  EXP_NODES.forEach((opts, i) => {
    const s = exEl('span', i < x.node ? 'done' : i === x.node ? 'now' : '');
    s.textContent = opts.length > 1 ? '❓' : EXP_TYPE[opts[0]].icon;
    s.append(exEl('small', '', i === x.node ? '지금' : i + 1));
    path.append(s);
  });
  box.append(path);
}

function expDeckChips(box) {
  const m = countCards(players[0]), wrap = exEl('div', 'ex-deck');
  for (const id of Object.keys(m)) wrap.append(exEl('span', '', `${exCardName(id)}${m[id] > 1 ? ' ×' + m[id] : ''}`));
  if (!Object.keys(m).length) wrap.append(exEl('span', '', '카드 없음'));
  box.append(exEl('div', 'ex-title', '내 덱'), wrap);
}

function expView(view) {
  const x = G.exp;
  setState('expMenu');
  expModal.style.display = 'flex';
  expModal.scrollTop = 0;
  expModal.textContent = '';
  const box = exEl('div', 'pf-box');
  expModal.append(box);
  const note = exEl('div', 'ex-note', x.note || ''); x.note = '';
  const act = exEl('div', 'ex-act');
  const quit = () => exBtn('🏳️ 포기', () => { if (x.quitArm) expEnd(false); else { x.quitArm = true; note.textContent = '한 번 더 누르면 원정을 포기해요'; } }, 'btn');

  if (view === 'map') {
    expHeader(box, `🗡️ 원정 · ${x.node + 1}번째 갈림길`);
    box.append(exEl('div', 'ex-title', '어느 쪽으로 갈까요?'));
    const grid = exEl('div', 'tk-grid on');
    for (const t of EXP_NODES[x.node]) {
      const b = exEl('button', 'tk-item shop'); b.type = 'button';
      const art = exEl('div', 'art'); art.append(exEl('b', '', EXP_TYPE[t].icon)); b.append(art, exEl('span', '', EXP_TYPE[t].name), exEl('small', '', EXP_TYPE[t].sub));
      b.onclick = () => { Sfx.cardMove(); expPick(t); };
      grid.append(b);
    }
    box.append(grid);
  } else if (view === 'shop') {
    expHeader(box, '🛒 상점');
    if (!x.shop) {
      const me = players[0], maxed = maxedCards(me), w = { common: 40, rare: 35, epic: 20 + x.node, legend: 6 };
      const ids = [];
      while (ids.length < 3) ids.push(expRoll(expCardPool(w, [...ids, ...maxed])));
      x.shop = ids.map(id => ({ id, price: EXP_PRICE[rarityOf(id)] || 50, sold: false }));
    }
    box.append(exEl('div', 'ex-title', '카드 구매'));
    const grid = exEl('div', 'tk-grid on');
    for (const it of x.shop) {
      const d = CARD_DEFS[it.id], r = rarityOf(it.id);
      const b = exEl('button', 'tk-item shop' + (it.sold ? ' on' : '')); b.type = 'button';
      const art = exEl('div', 'art'); art.append(exEl('b', '', d.icon || '🃏'));
      b.style.borderColor = RARITY[r].color;
      b.append(art, exEl('span', '', d.name), exEl('small', '', (d.desc || []).join(' ').slice(0, 60)), exEl('small', '', it.sold ? '✔ 구매함' : `💰 ${it.price}`));
      b.onclick = () => {
        if (it.sold) return;
        if (x.coins < it.price) { x.note = '코인이 부족해요'; expView('shop'); return; }
        x.coins -= it.price; it.sold = true; players[0].cards.push(it.id); players[0].stats = buildStats(players[0]); Sfx.cardPick();
        x.note = `✅ ${exCardName(it.id)} 구매!`; expView('shop');
      };
      grid.append(b);
    }
    box.append(grid);
    box.append(exEl('div', 'ex-title', '🎁 카드 팩 (해당 등급에서 3장 중 1장 고르기)'));
    const pgrid = exEl('div', 'tk-grid on');
    for (const pk of EXP_PACKS) {
      const b = exEl('button', 'tk-item shop'); b.type = 'button';
      b.style.borderColor = RARITY[pk.k].color;
      const art = exEl('div', 'art'); art.append(exEl('b', '', pk.icon));
      b.append(art, exEl('span', '', pk.name), exEl('small', '', `${RARITY[pk.k].name} 카드만 · 💰 ${pk.price}`));
      b.onclick = () => {
        if (x.coins < pk.price) { x.note = '코인이 부족해요'; expView('shop'); return; }
        x.coins -= pk.price; Sfx.cardPick();
        x.phase = 'pack'; closeExp();
        G.expPack = pk.k; G.cardQueue = [0]; G.comebackIds = []; G.cardLoser = 0;
        players[0].rerolls = startRerolls(players[0]);
        openCards();
      };
      pgrid.append(b);
    }
    box.append(pgrid);
    act.append(exBtn('🔼 카드 강화 (💰 70)', () => {
      if (x.coins < 70) { x.note = '코인이 부족해요'; expView('shop'); return; }
      x.upg = { from: 'shop', cost: 70 }; expView('upgrade');
    }), exBtn(`💊 체력 +30% (💰 40)`, () => {
      if (x.coins < 40) { x.note = '코인이 부족해요'; } else { x.coins -= 40; x.hp = Math.min(1, x.hp + 0.3); x.note = '✅ 체력 회복!'; Sfx.synergy(); }
      expView('shop');
    }), exBtn('➡️ 다음으로', () => { x.shop = null; expNext(); }, 'btn btn-orange'));
    expDeckChips(box);
  } else if (view === 'rest') {
    expHeader(box, '🏕️ 휴식');
    box.append(exEl('div', 'ex-title', '하나를 고르세요'));
    const grid = exEl('div', 'tk-grid on');
    const opt = (icon, name, sub, fn) => { const b = exEl('button', 'tk-item shop'); b.type = 'button'; const art = exEl('div', 'art'); art.append(exEl('b', '', icon)); b.append(art, exEl('span', '', name), exEl('small', '', sub)); b.onclick = fn; grid.append(b); };
    opt('💚', '푹 쉬기', '체력 +45%', () => { x.hp = Math.min(1, x.hp + 0.45); Sfx.synergy(); expNext(); });
    opt('🔼', '카드 강화', '보유 카드 1장을 한 장 더 (최대 3장)', () => { x.upg = { from: 'rest', cost: 0 }; expView('upgrade'); });
    opt('🗑️', '카드 정리', '카드 1장 제거', () => expView('remove'));
    opt('💰', '약탈', '코인 +50', () => { x.coins += 50; expNext(); });
    box.append(grid);
  } else if (view === 'upgrade') {
    expHeader(box, '🔼 카드 강화');
    box.append(exEl('div', 'ex-title', '한 장 더 얻을 카드를 누르세요 (3장이 되면 ★ 각성)'));
    const grid = exEl('div', 'tk-grid on'), m = countCards(players[0]);
    for (const id of Object.keys(m)) {
      if (m[id] >= MAX_STACK) continue;
      const b = exEl('button', 'tk-item shop'); b.type = 'button';
      b.style.borderColor = RARITY[rarityOf(id)].color;
      const art = exEl('div', 'art'); art.append(exEl('b', '', CARD_DEFS[id].icon || '🃏'));
      b.append(art, exEl('span', '', CARD_DEFS[id].name), exEl('small', '', `${m[id]}장 → ${m[id] + 1}장`));
      b.onclick = () => {
        const p = players[0]; p.cards.push(id); p.stats = buildStats(p); Sfx.synergy();
        if (x.upg.from === 'shop') { x.coins -= x.upg.cost; x.note = `✅ ${exCardName(id)} 강화!`; expView('shop'); } else expNext();
      };
      grid.append(b);
    }
    if (!grid.children.length) grid.append(exEl('div', 'ex-note', '강화할 수 있는 카드가 없어요'));
    box.append(grid);
    act.append(exBtn('↩️ 돌아가기', () => expView(x.upg.from)));
  } else if (view === 'remove') {
    expHeader(box, '🗑️ 카드 제거');
    box.append(exEl('div', 'ex-title', '제거할 카드를 누르세요'));
    const grid = exEl('div', 'tk-grid on'), m = countCards(players[0]);
    for (const id of Object.keys(m)) {
      const b = exEl('button', 'tk-item'); b.type = 'button';
      b.append(exEl('div', 'art').appendChild(exEl('b', '', CARD_DEFS[id].icon || '🃏')).parentNode, exEl('span', '', CARD_DEFS[id].name), exEl('small', '', `×${m[id]}`));
      b.onclick = () => { const p = players[0]; p.cards.splice(p.cards.lastIndexOf(id), 1); p.stats = buildStats(p); expNext(); };
      grid.append(b);
    }
    if (!Object.keys(m).length) grid.append(exEl('div', 'ex-note', '제거할 카드가 없어요'));
    box.append(grid);
    act.append(exBtn('↩️ 돌아가기', () => expView('rest')));
  } else if (view === 'lose') {
    expHeader(box, '💔 패배');
    box.append(exEl('div', 'ex-title', `목숨이 ${x.lives}개 남았어요. 같은 단계를 다시 도전해요`));
    expDeckChips(box);
    act.append(exBtn('🔁 다시 도전', () => expFight(x.type), 'btn btn-orange'));
  } else if (view === 'end') {
    const r = x.result;
    box.append(exEl('h2', '', r.win ? '🏆 원정 클리어!' : '💀 원정 종료'));
    const top = exEl('div', 'ex-top');
    for (const [l, v] of [['도달 단계', `${r.stages}/${EXP_NODES.length}`], ['💵 보상', `+$${r.money}`], ['최고 기록', `${Profile.expBest}단계`], ['클리어', `${Profile.expClears}회`]]) { const d = exEl('div'); d.append(exEl('span', '', l), exEl('b', '', v)); top.append(d); }
    box.append(top);
    expDeckChips(box);
    act.append(exBtn('🔁 새 원정', () => { closeExp(); expStart(); }, 'btn btn-orange'), exBtn('🏠 메인으로', () => { closeExp(); backToMenu(); }));
  }
  box.append(note);
  if (view !== 'end') act.append(quit());
  box.append(act);
}
