'use strict';

/* ============================================================
   관리자 패널 (인게임): 신 모드 + 관리자 로그인 상태에서 로컬·AI 대전 중에만 사용
   - 맵을 클릭해 카드 효과·핵폭발·화약통 등을 바로 터뜨리기
   - 다음 카드 선택창 지정 · 카드 부여/제거 · 체력·바람·규칙 조작
   온라인 대전에서는 동기화가 깨지므로 열리지 않아요. 단축키: ` (백틱)
   ============================================================ */
const AP = { open: false, armed: null, restore: null, built: false };
const apAvailable = () => godOn() && !Net.active && G.round > 0 && G.state !== 'title';

const AP_CSS = `
#ap-fab{position:fixed;left:10px;bottom:10px;z-index:90;width:46px;height:46px;border-radius:50%;border:2px solid #e040fb;background:#1a1040;color:#fff;font-size:22px;cursor:pointer;display:none;box-shadow:0 0 14px rgba(224,64,251,.5)}
#ap{position:fixed;right:8px;top:8px;bottom:8px;width:310px;z-index:90;background:rgba(14,10,36,.94);border:2px solid #e040fb;border-radius:14px;color:#e6e8ff;font:600 13px/1.4 sans-serif;display:none;flex-direction:column;overflow:hidden}
#ap h4{margin:0;padding:10px 12px;font-size:15px;color:#f3b4ff;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #4a2a78}
#ap .ap-tabs{display:flex;gap:4px;padding:8px}
#ap .ap-tabs button{flex:1;padding:6px 2px;border:1px solid #4a2a78;border-radius:8px;background:#120c2c;color:#b9a8ee;font-weight:800;cursor:pointer}
#ap .ap-tabs button.on{background:#5b2a9a;color:#fff;border-color:#e040fb}
#ap .ap-body{flex:1;overflow-y:auto;padding:0 10px 10px}
#ap .ap-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}
#ap button.ap-b{padding:6px 3px;border:1px solid #4a2a78;border-radius:8px;background:#1d1445;color:#fff;font-size:12px;cursor:pointer}
#ap button.ap-b:hover{border-color:#80deea}
#ap button.ap-b.on{background:#e040fb;color:#000;border-color:#fff}
#ap button.ap-b small{display:block;opacity:.7;font-size:10px}
#ap select,#ap input[type=number]{width:100%;margin:2px 0;background:#120c2c;color:#fff;border:1px solid #4a2a78;border-radius:6px;padding:4px}
#ap input[type=range]{width:100%}
#ap label{display:block;margin-top:6px;color:#b9a8ee}
#ap .ap-hint{margin:6px 0;padding:6px 8px;border-radius:8px;background:#2a1450;color:#ffd54f}
#ap .ap-sec{margin:10px 0 4px;color:#80deea;font-weight:900}
`;

const apEl = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) { if (k === 'class') e.className = v; else if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v); }
  for (const kid of kids) e.append(kid);
  return e;
};

const apCard = id => CARD_DEFS[id] ? `${CARD_DEFS[id].icon || ''} ${CARD_DEFS[id].name}` : id;
const apPlayer = () => players[Number(apVal('ap-who', 0))] || players[0];
const apVal = (id, d) => { const e = document.getElementById(id); return e ? e.value : d; };

// 화면 좌표 → 월드 좌표
function apWorld(clientX, clientY) {
  const c = getCanvasCoords(clientX, clientY), v = cameraView();
  return { x: (c.x - W / 2) / v.z + v.x, y: (c.y - H / 2) / v.z + v.y };
}

function apMsg(t) { const m = document.getElementById('ap-msg'); if (m) m.textContent = t; }

/* ---------------------------- 효과 ---------------------------- */
function apCardHooks(id) {
  try { const h = computeStats([id]).hooks; return { det: h.onDetonate || [], exp: h.onExplode || [] }; } catch (e) { return { det: [], exp: [] }; }
}
let apEffectIds = null;
function apEffects() {
  if (apEffectIds) return apEffectIds;
  apEffectIds = ['legend', 'epic', 'rare', 'common'].flatMap(k => RARITY_LIST[k]).filter(id => id !== 'thief' && (() => { const h = apCardHooks(id); return h.det.length || h.exp.length; })());
  return apEffectIds;
}

function apFireCard(id, x, y) {
  const owner = apPlayer(), h = apCardHooks(id);
  if (!owner.alive) { apMsg('시전자가 쓰러져 있어요'); return; }
  const saved = AP.restore ? AP.restore.stats : owner.stats;
  owner.stats = computeStats([...owner.cards, id]);
  AP.restore = { owner, stats: saved, tmp: owner.stats, at: G.time + 12 };
  const shell = makeShell(owner, x, y, 0, 0, { r: 8, damage: 40, radius: 70 });
  const c = { x, y, shell, radius: 70, damage: 40, raise: false, noCarve: false, raiseRadius: 0, hit: null };
  try {
    for (const f of h.det) f(c, owner, owner);
    explode(c, owner);
    withProc(1, () => { for (const f of h.exp) f(c, owner); });
  } catch (e) { apMsg('⚠️ 이 카드는 단독 발동이 안 돼요: ' + e.message); }
}

function apFire(kind, id, x, y) {
  const owner = apPlayer();
  if (kind === 'card') return apFireCard(id, x, y);
  if (kind === 'nuke') {
    Terrain.carve(x, y, 650); startNukeFx(x, y, 1); blastFX(x, y, 280, false);
    G.screenFlash = 1; G.shake = 70; Sfx.nuke();
    for (const p of players) if (p.alive && Math.hypot(p.x - x, p.y - 15 - y) < 560 && !(G.apGod && p.id === 0)) { p.phoenixCharges = 0; damageTank(p, p.roundMaxHp * 3, '#c6ff00', owner, true); }
  } else if (kind === 'barrel') {
    G.barrels.push({ x, y: Math.max(60, y - 200), vy: 0, landed: false, fuse: 0 });
  } else if (kind === 'barrelfuse') {
    G.barrels.push({ x, y: Math.max(60, y - 200), vy: 0, landed: false, fuse: 0.9 });
  } else if (kind === 'boom') {
    const r = Number(apVal('ap-rad', 120)), d = Number(apVal('ap-dmg', 40));
    explode({ x, y, radius: r, damage: d, noCarve: false }, owner); blastFX(x, y, r, false); G.shake = Math.max(G.shake, r / 8); Sfx.nuke && 0;
  } else if (kind === 'carve') {
    Terrain.carve(x, y, Number(apVal('ap-rad', 120)));
  } else if (kind === 'raise') {
    Terrain.raise(x, y, Number(apVal('ap-rad', 120)));
  } else if (kind === 'poison') {
    G.poisons.push({ x, y, r: 130, dmg: 12, ownerId: owner.id, turnsLeft: 3 });
  } else if (kind === 'tp') {
    const p = owner; p.x = clamp(x, 30, WW - 30); p.y = groundAt(p.x); p.vy = 0;
  }
}

/* ---------------------------- 패널 ---------------------------- */
const AP_SPECIAL = [
  ['nuke', '☢️ 대핵폭발', '반경 560 · 즉사'], ['barrel', '🛢️ 화약통', '떨어뜨리기'], ['barrelfuse', '🛢️💥 점화통', '바로 폭발'],
  ['boom', '💥 폭발', '반경·피해 슬라이더'], ['poison', '☠️ 독구름', '3턴'], ['carve', '⛏️ 땅 파기', '반경 슬라이더'],
  ['raise', '🏔️ 땅 쌓기', '반경 슬라이더'], ['tp', '🌀 내 탱크 이동', '시전자를 여기로']
];

function apArm(kind, id) {
  AP.armed = AP.armed && AP.armed.kind === kind && AP.armed.id === id ? null : { kind, id };
  apRender();
}

function apRender() {
  const body = document.getElementById('ap-body'); if (!body) return;
  const tab = AP.tab || 'fx';
  document.querySelectorAll('#ap .ap-tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  body.textContent = '';
  const who = apEl('select', { id: 'ap-who' }, ...players.map(p => apEl('option', { value: p.id }, `${p.name} (P${p.id + 1})`)));
  who.value = AP.who || '0'; who.onchange = () => { AP.who = who.value; };
  if (tab === 'fx') {
    body.append(apEl('label', {}, '시전자'), who);
    body.append(apEl('div', { class: 'ap-hint' }, AP.armed ? `🎯 맵을 클릭하면 발동! (다시 누르면 해제)` : '버튼을 누른 뒤 맵을 클릭하세요'));
    body.append(apEl('label', {}, '반경'), apEl('input', { id: 'ap-rad', type: 'range', min: 20, max: 600, value: AP.rad || 120, oninput: e => { AP.rad = e.target.value; } }));
    body.append(apEl('label', {}, '피해'), apEl('input', { id: 'ap-dmg', type: 'range', min: 0, max: 300, value: AP.dmg || 40, oninput: e => { AP.dmg = e.target.value; } }));
    body.append(apEl('div', { class: 'ap-sec' }, '특수'));
    body.append(apEl('div', { class: 'ap-grid' }, ...AP_SPECIAL.map(([k, name, sub]) => apEl('button', { class: 'ap-b' + (AP.armed && AP.armed.kind === k ? ' on' : ''), onclick: () => apArm(k, k) }, name, apEl('small', {}, sub)))));
    body.append(apEl('button', { class: 'ap-b', style: 'width:100%;margin-top:6px', onclick: () => { for (const b of G.barrels) b.fuse = 0.1; } }, '🛢️ 모든 화약통 점화'));
    body.append(apEl('div', { class: 'ap-sec' }, '카드 효과 (그 카드의 폭발 효과를 바로 발동)'));
    body.append(apEl('div', { class: 'ap-grid' }, ...apEffects().map(id => apEl('button', { class: 'ap-b' + (AP.armed && AP.armed.id === id ? ' on' : ''), onclick: () => apArm('card', id) }, apCard(id)))));
  } else if (tab === 'card') {
    const all = [...RARITY_LIST.mythic, ...RARITY_LIST.legend, ...RARITY_LIST.epic, ...RARITY_LIST.rare, ...RARITY_LIST.common];
    const opt = (id) => apEl('option', { value: id }, apCard(id));
    const pick = (i) => { const s = apEl('select', { id: 'ap-n' + i }, apEl('option', { value: '' }, '(자동)'), ...all.map(opt)); if (AP.next && AP.next[i]) s.value = AP.next[i]; return s; };
    body.append(apEl('div', { class: 'ap-sec' }, '📋 다음 카드 선택창 지정'));
    body.append(pick(0), pick(1), pick(2), pick(3));
    body.append(apEl('label', {}, apEl('input', { id: 'ap-keep', type: 'checkbox' }), ' 계속 이 카드로 (해제할 때까지)'));
    body.append(apEl('div', { class: 'ap-grid', style: 'grid-template-columns:1fr 1fr 1fr;margin-top:6px' },
      apEl('button', { class: 'ap-b', onclick: () => {
        AP.next = [0, 1, 2, 3].map(i => apVal('ap-n' + i, ''));
        const ids = AP.next.filter(Boolean);
        G.adminNext = ids.length ? ids : null; G.adminKeep = document.getElementById('ap-keep').checked;
        if (G.state === 'cards' && ids.length) { G.choices = G.choices.map((c, i) => AP.next[i] || c); G.deal = null; }
        apMsg(ids.length ? '✅ 지정했어요' : '해제했어요');
      } }, '지정'),
      apEl('button', { class: 'ap-b', onclick: () => { G.adminNext = null; AP.next = null; apRender(); apMsg('해제했어요'); } }, '해제'),
      apEl('button', { class: 'ap-b', onclick: () => { if (G.state === 'cards') { G.choices = drawChoices(players[G.cardLoser], G.comeback).choices; } } }, '지금 창 다시 뽑기')));
    body.append(apEl('div', { class: 'ap-sec' }, '🃏 카드 부여 / 제거'));
    body.append(apEl('label', {}, '대상'), who);
    const cs = apEl('select', { id: 'ap-card' }, ...all.map(opt));
    body.append(cs);
    const give = n => {
      const p = apPlayer(), id = cs.value;
      if (n > 0) { p.cards.push(id); if (id === 'void' && p.voidRound === undefined) p.voidRound = G.round + 1; }
      else { const i = p.cards.lastIndexOf(id); if (i !== -1) p.cards.splice(i, 1); }
      p.stats = buildStats(p); apMsg(`${p.name}: ${apCard(id)} ${n > 0 ? '+1' : '-1'} (보유 ${p.cards.filter(c => c === id).length})`);
    };
    body.append(apEl('div', { class: 'ap-grid', style: 'grid-template-columns:1fr 1fr 1fr;margin-top:6px' },
      apEl('button', { class: 'ap-b', onclick: () => give(1) }, '＋1'), apEl('button', { class: 'ap-b', onclick: () => give(-1) }, '－1'),
      apEl('button', { class: 'ap-b', onclick: () => { const p = apPlayer(); p.cards.length = 0; p.stats = buildStats(p); apMsg(`${p.name}: 카드 전부 제거`); } }, '전부 비움')));
  } else {
    body.append(apEl('div', { class: 'ap-sec' }, '❤️ 상태'));
    body.append(apEl('div', { class: 'ap-grid', style: 'grid-template-columns:1fr 1fr' },
      apEl('button', { class: 'ap-b', onclick: () => { for (const p of players) if (p.alive) p.hp = p.roundMaxHp; apMsg('모두 체력 회복'); } }, '💚 모두 회복'),
      apEl('button', { class: 'ap-b' + (G.apGod ? ' on' : ''), onclick: () => { G.apGod = !G.apGod; apRender(); } }, '🛡️ P1 무적'),
      apEl('button', { class: 'ap-b', onclick: () => { for (const p of players) if (p.alive && p.id !== 0) { p.phoenixCharges = 0; p.hp = 0; killTank(p); } apMsg('상대 전원 파괴'); } }, '💀 상대 즉사'),
      apEl('button', { class: 'ap-b', onclick: () => { if (G.state === 'aiming') { Sfx.chargeStop(); players[G.turn].charging = false; G.resolveT = 0; G.settleT = 0; setState('resolving'); } } }, '⏭️ 턴 넘기기')));
    body.append(apEl('div', { class: 'ap-sec' }, '🌬️ 바람'));
    body.append(apEl('input', { type: 'range', min: -MAX_WIND, max: MAX_WIND, step: 0.1, value: G.wind, oninput: e => { G.wind = Number(e.target.value); } }));
    body.append(apEl('div', { class: 'ap-sec' }, '📜 돌발 규칙'));
    const rs = apEl('select', {}, apEl('option', { value: '' }, '(없음)'), ...Object.entries(RULE_DEFS).map(([k, r]) => apEl('option', { value: k }, `${r.icon} ${r.name}`)));
    rs.value = G.rule || ''; rs.onchange = () => applyRule(rs.value || null);
    body.append(rs);
  }
}

function apBuild() {
  if (AP.built) return; AP.built = true;
  document.head.append(apEl('style', {}, AP_CSS));
  const fab = apEl('button', { id: 'ap-fab', title: '관리자 패널 (`)', onclick: apToggle }, '🛠');
  const panel = apEl('div', { id: 'ap' },
    apEl('h4', {}, '🛠 관리자 패널', apEl('button', { class: 'ap-b', onclick: apToggle, style: 'padding:2px 8px' }, '닫기')),
    apEl('div', { class: 'ap-tabs' },
      ...[['fx', '💥 효과'], ['card', '🃏 카드'], ['st', '🎮 상태']].map(([t, n]) => apEl('button', { 'data-t': t, onclick: () => { AP.tab = t; apRender(); } }, n))),
    apEl('div', { class: 'ap-body', id: 'ap-body' }),
    apEl('div', { id: 'ap-msg', style: 'padding:6px 10px;color:#a5d6a7;min-height:18px' }));
  document.body.append(fab, panel);
  // 패널 입력 중에는 게임 키 입력이 막히도록
  panel.addEventListener('keydown', e => e.stopPropagation());
  // 맵 클릭 (게임의 클릭 처리보다 먼저)
  canvas.addEventListener('click', e => {
    if (!AP.open || !AP.armed || !apAvailable()) return;
    if (G.state !== 'aiming' && G.state !== 'resolving') return;
    e.stopImmediatePropagation();
    const w = apWorld(e.clientX, e.clientY);
    apFire(AP.armed.kind, AP.armed.id, clamp(w.x, 0, WW), clamp(w.y, 0, H));
  }, true);
  window.addEventListener('keydown', e => {
    if (e.code === 'Backquote' && godOn() && !(e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName))) { apToggle(); e.preventDefault(); }
    else if (e.code === 'Escape' && AP.armed) { AP.armed = null; if (AP.open) apRender(); }
  });
}

function apToggle() {
  if (!apAvailable()) { return; }
  AP.open = !AP.open;
  document.getElementById('ap').style.display = AP.open ? 'flex' : 'none';
  canvas.style.cursor = AP.open && AP.armed ? 'crosshair' : '';
  if (AP.open) apRender(); else AP.armed = null;
}

function apTick() {
  apBuild();
  const ok = apAvailable();
  document.getElementById('ap-fab').style.display = ok ? 'block' : 'none';
  if (!ok && AP.open) { AP.open = false; AP.armed = null; document.getElementById('ap').style.display = 'none'; }
  if (AP.open && AP.armed) canvas.style.cursor = 'crosshair';
  const r = AP.restore;
  if (r && G.time >= r.at) { if (r.owner.stats === r.tmp) r.owner.stats = r.stats; AP.restore = null; }
}

setInterval(apTick, 250);
