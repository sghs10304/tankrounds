'use strict';

/* ============================================================
   매치 진행: 승수 투표 (3·5·7) → 시작 카드 1장씩 → 라운드마다 진 쪽만 선택
   ============================================================ */
const WIN_OPTIONS = [3, 5, 7];
const WIN_LABELS = { 3: ['짧고 굵게', '⚡'], 5: ['기본', '⚔️'], 7: ['끝장 승부', '🔥'] };
const SPIN_TIME = 2.2, RESULT_HOLD = 1.3;
const VOTE_BOX = { y: 330, w: 340, h: 330, step: 390 };
const voteBoxX = i => W / 2 + (i - 1) * VOTE_BOX.step;

// 이긴 쪽은 1장, 진 쪽은 2장에서 시작해 연패마다 1장씩 추가
function queueLoserDraft(losers) {
  for (const p of players) p.lossStreak = losers.includes(p) ? p.lossStreak + 1 : 0;
  G.comebackIds = losers.map(p => p.id);
  const winners = players.filter(p => !losers.includes(p));
  G.cardQueue = [...winners, ...losers].flatMap(p => Array(pickTotal(p)).fill(p.id));
  G.cardLoser = G.cardQueue[0];
}
// 이번 선택에서 그 플레이어가 뽑는 장수
const pickTotal = p => G.comebackIds.includes(p.id) ? 1 + p.lossStreak : 1;

function startVote() {
  // AI전은 사람 혼자, 로컬은 한 명씩 돌아가며, 온라인은 각자 동시에 투표
  const voters = aiOn() ? [0] : players.map(p => p.id);
  G.vote = { voters, votes: {}, sel: 1, pick: null, tied: null, at: 0, started: false };
  setState('vote');
  openLoadout();
}

function currentVoter() {
  const v = G.vote;
  if (!v || v.pick !== null) return null;
  if (Net.active) return v.votes[Net.myId] === undefined ? Net.myId : null;
  const next = v.voters.find(id => v.votes[id] === undefined);
  return next === undefined ? null : next;
}

function castVote(i) {
  const id = currentVoter();
  if (G.state !== 'vote' || id === null || G.stateT < 0.4) return;
  const value = WIN_OPTIONS[i];
  G.vote.votes[id] = value;
  G.vote.sel = 1;
  G.touchArmed = -1;
  Sfx.cardPick();
  if (Net.active) Net.send({ type: 'vote', id, v: value }, 1);
}

function receiveVote(id, value) {
  if (!G.vote || !WIN_OPTIONS.includes(value) || !G.vote.voters.includes(id)) return;
  G.vote.votes[id] = value;
}

// 가장 표가 많은 쪽. 동률이면 동률인 후보끼리 룰렛
function tallyVotes() {
  const counts = WIN_OPTIONS.map(o => Object.values(G.vote.votes).filter(x => x === o).length);
  const top = Math.max(...counts);
  const tied = WIN_OPTIONS.filter((o, i) => counts[i] === top);
  return { tied, pick: tied[(Math.random() * tied.length) | 0] };
}

function applyVoteResult(pick, tied) {
  if (!G.vote || G.vote.pick !== null || !WIN_OPTIONS.includes(pick)) return;
  Object.assign(G.vote, { pick, tied: tied && tied.length ? tied : [pick], at: G.time, tick: -1 });
}

const spinDuration = () => G.vote.tied.length > 1 ? SPIN_TIME : 0;
// 룰렛이 지금 가리키는 후보 (점점 느려지다가 당첨에서 멈춤)
function spinOption() {
  const v = G.vote, t = G.time - v.at, dur = spinDuration();
  if (t >= dur) return v.pick;
  const total = v.tied.length * 6 + v.tied.indexOf(v.pick);
  const step = Math.floor(total * (1 - (1 - t / dur) ** 2));
  if (step !== v.tick) { v.tick = step; Sfx.cardMove(); }
  return v.tied[step % v.tied.length];
}

function updateVote() {
  const v = G.vote;
  if (v.pick === null) {
    if (Net.active && !Net.isHost) return;
    if (v.voters.every(id => v.votes[id] !== undefined)) {
      const r = tallyVotes();
      if (Net.active) Net.send({ type: 'voteResult', pick: r.pick, tied: r.tied }, 1);
      applyVoteResult(r.pick, r.tied);
    }
    return;
  }
  if (G.time - v.at < spinDuration() + RESULT_HOLD || v.started) return;
  v.started = true;
  WINS_TO_MATCH = v.pick;
  if (Net.active && !Net.isHost) return; // 참가자는 호스트가 보내는 카드 선택창을 기다림
  startOpeningDraft();
}

// 시작할 때는 모두 1장씩
function startOpeningDraft() {
  // 접속 직후의 난수 초깃값은 고정이라, 첫 선택창 전에 꼭 새로 섞어야 함
  // 오늘의 도전은 모두 같은 첫 카드로 시작
  RNG.setSeed(G.challenge ? challengeSeed(G.challenge) : (Date.now() ^ ((Math.random() * 0xFFFFFFFF) >>> 0)) >>> 0);
  for (const p of players) { p.rerolls = startRerolls(p); p.stats = buildStats(p); }
  G.cardQueue = players.map(p => p.id);
  G.comebackIds = [];
  G.cardLoser = G.cardQueue[0];
  openCards();
}

function voteKey(code) {
  if (code === 'Escape' && !Net.active) { backToMenu(); return; }
  if (code === 'KeyK') { toggleCores(); return; }
  if (code === 'KeyL') { toggleClassic(); return; }
  if (code === 'KeyC') { cycleCore(Net.active ? Net.myId : currentVoter() ?? 0); return; }
  const num = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 }[code];
  if (num !== undefined) { castVote(num); return; }
  const v = G.vote;
  if (code === 'ArrowLeft' || code === 'KeyA' || code === 'KeyJ') { v.sel = (v.sel + 2) % 3; Sfx.cardMove(); }
  else if (code === 'ArrowRight' || code === 'KeyD' || code === 'KeyL') { v.sel = (v.sel + 1) % 3; Sfx.cardMove(); }
  else if (code === 'Space' || code === 'Enter' || code === 'KeyU' || code === 'Numpad0') castVote(v.sel);
}

const voteBoxAt = (x, y) => WIN_OPTIONS.findIndex((o, i) => Math.abs(x - voteBoxX(i)) <= VOTE_BOX.w / 2 && y >= VOTE_BOX.y && y <= VOTE_BOX.y + VOTE_BOX.h);

function drawVote() {
  const v = G.vote;
  if (!v) return;
  ctx.save();
  ctx.fillStyle = 'rgba(4,5,16,0.9)'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  if (Net.active && !G.classic && !players[0].matchUpgrades) {
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = '#ffcc80';
    ctx.fillText('이전 버전 참가자가 있어 이번 대전에서는 모두 강화가 꺼져요', W / 2, 62);
  }
  bigText('몇 승제로 할까요?', W / 2, 150, 64, '#ffd54f');
  const voter = currentVoter(), resolved = v.pick !== null;
  const spinning = resolved && G.time - v.at < spinDuration();
  let sub;
  if (resolved) sub = spinning ? '🎰 동률! 룰렛을 돌립니다' : `🏆 ${v.pick}승제로 결정!`;
  else if (voter === null) sub = '다른 플레이어의 투표를 기다리는 중...';
  else if (Net.active || v.voters.length === 1) sub = '원하는 승수를 골라 주세요';
  else sub = `${players[voter].name} 투표 차례`;
  ctx.font = `900 30px ${FONT}`; ctx.fillStyle = !resolved && voter !== null ? players[voter].color : '#fff';
  ctx.fillText(sub, W / 2, 220);

  const lit = resolved ? spinOption() : null;
  WIN_OPTIONS.forEach((o, i) => {
    const cx = voteBoxX(i), on = resolved ? lit === o : voter !== null && v.sel === i;
    const dim = resolved && !on;
    ctx.save();
    ctx.globalAlpha = dim ? (v.tied.includes(o) ? 0.55 : 0.28) : 1;
    ctx.translate(cx, VOTE_BOX.y + VOTE_BOX.h / 2);
    if (on) ctx.scale(1.07, 1.07);
    ctx.fillStyle = on ? '#2a3070' : '#14173a'; rr(-VOTE_BOX.w / 2, -VOTE_BOX.h / 2, VOTE_BOX.w, VOTE_BOX.h, 26); ctx.fill();
    ctx.strokeStyle = on ? '#ffd54f' : 'rgba(255,255,255,0.22)'; ctx.lineWidth = on ? 6 : 2; ctx.stroke();
    ctx.font = `70px ${FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(WIN_LABELS[o][1], 0, -62);
    bigText(`${o}승제`, 0, 38, 66, on ? '#ffd54f' : '#e6e8ff');
    ctx.font = `bold 22px ${FONT}`; ctx.fillStyle = '#c8ccec'; ctx.fillText(WIN_LABELS[o][0], 0, 86);
    // 이 후보에 투표한 사람
    const who = v.voters.filter(id => v.votes[id] === o);
    who.forEach((id, k) => {
      const dx = (k - (who.length - 1) / 2) * 66;
      ctx.fillStyle = players[id].color; rr(dx - 29, 112, 58, 28, 14); ctx.fill();
      ctx.font = `900 14px ${FONT}`; ctx.fillStyle = '#0b0c1e'; ctx.fillText(players[id].name, dx, 131, 52);
    });
    ctx.restore();
  });
  ctx.font = `18px ${FONT}`; ctx.fillStyle = '#9aa0c8';
  drawCoreSelect();
  drawOpponentCards();
  ctx.font = `18px ${FONT}`; ctx.fillStyle = '#9aa0c8';
  if (!resolved) ctx.fillText(IS_TOUCH ? '원하는 승수를 눌러 주세요 · 표가 같으면 룰렛' : '클릭 / 숫자 1~3 / ← → 후 Space·Enter  ·  표가 같으면 룰렛' + (Net.active ? '' : '  ·  Esc: 메뉴'), W / 2, 795);
  ctx.restore();
}
