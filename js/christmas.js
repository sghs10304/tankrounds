'use strict';

// 선물은 썰매가 지나간 위치에서 출발해 착탄점 주변으로 포물선을 그린다.
function sleighPoint(f, t) {
  const center = clamp(f.x, 345, WW - 345);
  return { x: center + f.dir * (t - 1.5) * 316, y: 219 + 215 * Math.exp(-1.25 * t) + Math.sin(t * 4) * 15 };
}
function updateSanta(f) {
  if (!f.gifts) { f.gifts = []; f.sent = 0; f.dir = 1; }
  const count = 16 + 4 * (f.lv - 1);
  while (f.sent < count) {
    const i = f.sent, at = 0.42 + i * 2.15 / count;
    if (f.t < at) break;
    const from = sleighPoint(f, at);
    const x = clamp(f.x + (i % 4 === 0 ? 0 : rand(-190, 190)), 8, WW - 8);
    f.gifts.push({ at, x, from, duration: rand(0.78, 1.12), style: i % 3 });
    f.sent++;
  }
  for (let i = f.gifts.length - 1; i >= 0; i--) {
    const g = f.gifts[i];
    if (f.t < g.at + g.duration) continue;
    const y = Terrain.h(g.x);
    explode({ x: g.x, y, radius: 54, damage: 8 + f.lv * 2 }, f.owner);
    f.gifts.splice(i, 1);
  }
  return f.t < 3.85 || f.gifts.length > 0;
}

function drawReindeer(t) {
  const coat = '#bb6033', cream = '#ffe6ab', outline = '#542731';
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const d of [-1, 1]) {
    for (const side of [-1, 1]) {
      const x = d * 17, swing = side * Math.sin(t * 10) * 11;
      ctx.strokeStyle = side < 0 ? '#713726' : coat; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(x, 1); ctx.lineTo(x + d * 8 + swing, 13); ctx.lineTo(x + d * 14 + swing, 22 - side * 5); ctx.stroke();
      dot(x + d * 14 + swing, 22 - side * 5, 4.5, outline);
    }
  }
  circ(-27, -5, 7, cream);
  ctx.beginPath(); ctx.ellipse(0, 0, 29, 15, 0, 0, TAU); ctx.fillStyle = coat; ctx.fill();
  poly([7,-6,22,-31,35,-20,24,9], coat);
  for (const x of [21, 36]) {
    ctx.strokeStyle = '#ffce82'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x,-29);ctx.lineTo(x-6,-44);ctx.lineTo(x-4,-55);
    ctx.moveTo(x-6,-44);ctx.lineTo(x-14,-49);ctx.lineTo(x-15,-54);ctx.stroke();
  }
  circ(31,-24,16,coat,outline,1.5);
  circ(44,-19,10,cream);
  circ(35,-28,4,outline); dot(36,-29,1.4,'white');
  ctx.save(); ctx.shadowColor='#ff3222';ctx.shadowBlur=fxLevel() ? 18 : 0;
  circ(53,-23,7,'#ff263e','#ad1125');dot(55,-25,2,'white');ctx.restore();
  poly([9,-16,15,-23,32,-11,28,-5],'#d52140');
  dot(24,-6,5,'#ffda56');
  ctx.restore();
}

function drawSleigh(t) {
  ctx.save();
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const x of [72, 163]) {
    ctx.beginPath();ctx.moveTo(x-91,-8);ctx.quadraticCurveTo(x-38,15,x,-14);
    ctx.lineWidth = 3;ctx.strokeStyle = '#ffe196';ctx.stroke();
    ctx.save();ctx.translate(x,-12+Math.sin(t*7+x)*5);drawReindeer(t+x);ctx.restore();
  }
  ctx.strokeStyle='#ffc646';ctx.lineWidth=5;
  ctx.beginPath();ctx.moveTo(-145,29);ctx.lineTo(-23,29);ctx.quadraticCurveTo(0,27,-4,16);
  ctx.moveTo(-113,13);ctx.lineTo(-120,29);ctx.moveTo(-45,13);ctx.lineTo(-39,29);ctx.stroke();
  circ(-112,-18,34,'#9d223b','#561834',3);
  drawGift(-107,-18,34,30,'#179273','#ffce46');
  circ(-57,-15,29,'#dc2043','#6b1531',2);
  circ(-57,-47,23,'#fff5da');
  circ(-54,-50,18,'#ffb485');
  circ(-58,-39,17,'#fff');circ(-44,-39,12,'#fff');
  dot(-58,-54,2.5,'#382332');dot(-44,-54,2.5,'#382332');dot(-49,-47,5,'#f37760');
  drawSantaHat(-56,-63,1.93,-0.1);
  ctx.save();ctx.translate(-73,-21);ctx.rotate(-0.5+Math.sin(t*13)*0.48);
  ctx.strokeStyle='#ee3045';ctx.lineWidth=14;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-18,-15);ctx.stroke();
  circ(-22,-19,10,'#13806c','#fff',3);ctx.restore();
  poly([-150,-34,-124,-21,-96,-7,-28,-7,-6,-22,-13,6,-31,18,-123,18], '#c01d43','#ffcf57',4);
  polyP(starPts(-74,5,10,4),'#ffe895');
  ctx.restore();
}

function drawSanta(f) {
  const at = sleighPoint(f, f.t);
  ctx.save();
  for (let i = 0; i < fxN(60); i++) {
    const q = (i / 60 + f.t * 0.7) % 1;
    ctx.globalAlpha = 1 - q;
    dot(at.x - f.dir * (140 + q * 320), at.y + Math.sin(i * 15) * 30 * q, 1 + i % 4, i % 2 ? '#ffdc67' : '#fff');
  }
  ctx.globalAlpha = 1;
  ctx.translate(at.x, at.y); ctx.scale(f.dir, 1); ctx.rotate(-0.13);
  drawSleigh(f.t);
  ctx.restore();
  for (const g of f.gifts) {
    const q = clamp((f.t - g.at) / g.duration, 0, 1);
    const x = lerp(g.from.x, g.x, q), y = lerp(g.from.y, Terrain.h(g.x), q) - 270 * q * (1 - q);
    ctx.save();ctx.translate(x,y);ctx.rotate(q * 5 + g.style);
    drawGift(0,17,36,31,['#f13149','#0baf76','#6348d9'][g.style],g.style ? '#fff6dd' : '#ffdf4a');
    ctx.restore();
  }
}

LEGEND_FIELDS.santa = { update: updateSanta, draw: drawSanta };
CARD_DEFS.santa = newCard('🎅','산타 클로스','산타','크리스마스 패스','#ff405e',
  ['루돌프 썰매에서 선물 폭탄 16개 투하', '2성 20개 · 3성 28개 · 폭발 피해 증가'],
  'santa', { onExplode: legendCard('santa', (c, owner) => ({ dir: c.x >= owner.x ? 1 : -1, gifts: [], sent: 0 })) });
CARD_DEFS.santa.passLevel = 30;
CARD_POOL.push('santa');

// 크리스마스 시즌 전용 누적 기록. 보상은 레벨을 처음 넘는 순간 정산한다.
const PASS_STEP = 150, PASS_MAX = 30 * PASS_STEP;
const passLevel = (xp = Profile.winterXP) => Math.floor(xp / PASS_STEP);
const WINTER_REWARDS = [
  250, { xp: 350 }, { type: 'shell', id: 'bellshot', icon: '🔔', name: '황금 종탄' }, 350,
  { title: 'elf', name: '산타의 조수' }, 400, { xp: 500 }, { type: 'trail', id: 'yuletide', icon: '🎄', name: '성탄 행렬' },
  450, { type: 'paint', id: 'peppermint', icon: '🍬', name: '캔디 케인' },
  500, { xp: 600 }, 550, { xp: 700 }, { type: 'pet', id: 'fawn', icon: '🦌', name: '꼬마 루돌프' },
  600, { xp: 750 }, { title: 'polar', name: '북극의 명포수' }, 650, { xp: 850 },
  700, { xp: 900 }, 800, { xp: 1000 }, { type: 'hat', id: 'hollycrown', icon: '👑', name: '성탄 왕관' },
  900, { xp: 1200 }, 1200, { title: 'silentnight', name: '성야의 지배자' },
  { card: 'santa', icon: '🎅', name: '산타 클로스' }
].map((raw, i) => {
  const r = typeof raw === 'number' ? { money: raw, name: '$' + raw, icon: '💵' } : raw;
  if (r.xp) { r.name = r.xp + ' XP'; r.icon = '⭐'; }
  if (r.title) r.icon = '🎖️';
  return { level: i + 1, ...r };
});

function advancePass(amount, challenge) {
  const day = kstDay();
  if (challenge && challenge === day && Profile.winterDay !== day) {
    amount += 200;
    Profile.winterDay = day;
  }
  const before = passLevel(), gained = Math.min(amount, PASS_MAX - Profile.winterXP);
  Profile.winterXP += gained;
  const notes = gained ? [`🎄 패스 +${gained} · Lv.${passLevel()} / 30`] : [];
  let xp = 0, money = 0;
  for (const r of WINTER_REWARDS.slice(before, passLevel())) {
    money += r.money || 0;
    xp += r.xp || 0;
    notes.push(`🎁 Lv.${r.level}  ${r.name} 획득`);
  }
  Profile.money = Math.min(99999999, Profile.money + money);
  Profile.xp += xp;
  return { xp, money, notes };
}
