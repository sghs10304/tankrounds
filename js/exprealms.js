'use strict';
// 배경은 전투 시작 시 한 번만 그린다. 장식 난수는 전투 시드와 독립적이다.
BIOME_DEFS.atlantis = {
  themed: true,
  speedMult: 1,
  fuelMult: 1,
  slide: 0,
  debris: ['#23556e', '#18c8c6', '#163651', '#a3fff1'],
  name: '아틀란티스',
  icon: '🔱',
  sky: ['#095f86', '#073b66', '#071831', '#060e28'],
  dirt: ['#23556e', '#163651', '#0c1935'],
  mtn: ['#0c3453', '#09223e'],
  crust: ['#052039', '#18c8c6', '#a3fff1'],
  veins: 'rgba(58,229,222,0.4)',
};
function realmBrush(x) {
  let seed = 111;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function path(d, col) {
    x.fillStyle = col;
    x.fill(new Path2D(d));
  }
  function box(a, b, w, h, c) {
    x.fillStyle = c;
    x.fillRect(a, b, w, h);
  }
  function glow(a, b, r, c) {
    const g = x.createRadialGradient(a, b, 0, a, b, r);
    g.addColorStop(0, c);
    g.addColorStop(1, 'transparent');
    box(a - r, b - r, r * 2, r * 2, g);
  }
  function circle(a, b, r, c, w = 0) {
    x.beginPath();
    x.arc(a, b, r, 0, TAU);
    if (w) {
      x.lineWidth = w;
      x.strokeStyle = c;
      x.stroke();
    } else {
      x.fillStyle = c;
      x.fill();
    }
  }
  return { rand, path, box, glow, circle };
}
EXP_ART.atlantis = (x) => {
  const { rand, path, box, glow, circle } = realmBrush(x);
  glow(900, 65, 750, '#22dddca0');
  for (let i = 0; i < 47; i++) {
    const a = rand() * 1850,
      b = a - 300 - rand() * 150,
      w = rand() * 85;
    path('M' + a + ' 0h' + w + 'L' + (b + w * 2) + ' 720H' + b + 'Z', 'rgba(120,255,245,' + rand() * 0.046 + ')');
  }
  for (let i = 0; i < 350; i++) box(rand() * 1600, rand() * 610, rand() * 2 + 1, 2, '#b7fff95c');
  for (let i = 0; i < 95; i++) {
    const a = rand() * 1600,
      b = 350 + rand() * 225 + 90 * Math.sin(a / 180),
      w = rand() * 34 + 10;
    box(a, b, w, 350, '#0b365380');
    path('M' + a + ' ' + b + 'l' + w / 2 + ' -35l' + w / 2 + ' 35Z', '#0b365380');
  }
  function pillar(a, b, s, tilt) {
    x.save();
    x.translate(a, b);
    x.rotate(tilt);
    x.scale(s, s);
    box(-28, 0, 56, 500, '#092b47');
    box(-26, 0, 9, 500, '#13617a');
    box(15, 0, 8, 500, '#051f37');
    for (let i = 0; i < 4; i++) box(-13 + 7 * i, 5, 3, 450, '#104260');
    for (const [y, w, h, c] of [
      [0, 82, 16, '#082942'],
      [-4, 86, 5, '#65b9bb'],
      [17, 72, 7, '#b89865'],
      [25, 63, 12, '#113952'],
      [48, 60, 3, '#338a96'],
      [113, 60, 5, '#082239'],
      [210, 60, 4, '#082239'],
    ])
      box(-w / 2, y, w, h, c);
    path('M0 29L10 44L0 64L-10 44Z', '#cbab73');
    path('M0 34L6 44L0 56L-6 44Z', '#49fce5');
    x.restore();
  }
  for (const p of [
    [52, 218, 1.35, 0.12],
    [218, 389, 0.82, -0.2],
    [520, 380, 0.9, 0.13],
    [611, 338, 0.74, 0],
    [989, 338, 0.74, 0],
    [1080, 380, 0.9, -0.13],
    [1385, 336, 1.05, 0.18],
    [1540, 202, 1.35, -0.1],
  ])
    pillar(...p);
  x.save();
  x.translate(800, 345);
  glow(0, 0, 245, '#12f8d977');
  circle(0, 0, 143, '#062941');
  circle(0, 0, 145, '#358695', 5);
  circle(0, 0, 134, '#bba36a', 3);
  circle(0, 0, 111, '#2c687e', 6);
  circle(0, 0, 106, '#57e3d2', 2);
  glow(0, 0, 110, '#07bfb7a0');
  for (let i = 0; i < 48; i++) {
    x.rotate(TAU / 48);
    box(-1, -132, 2, i % 3 ? 7 : 14, '#d3b477');
    if (i % 6 === 0) {
      path('M0 -161L10 -142L0 -124L-10 -142Z', '#d6af69');
      path('M0 -154L5 -142L0 -132L-5 -142Z', '#75fbe7');
    }
  }
  path(
    'M0 -90L17 -51L6 -57L6 -2Q41 -5 44 -36L33 -32L54 -64L60 -27L52 -34Q49 3 7 12L5 65L13 71L0 91L-13 71L-5 65L-7 12Q-49 3 -52 -34L-60 -27L-54 -64L-33 -32L-44 -36Q-41 -5 -6 -2L-6 -57L-17 -51Z',
    '#edc882',
  );
  path('M0 -18L14 4L0 26L-14 4Z', '#073551');
  path('M0 -10L8 4L0 18L-8 4Z', '#9affed');
  glow(0, 4, 35, '#4afbe591');
  x.restore();
  for (const [a, b, s] of [
    [305, 245, 0.87],
    [1180, 261, 0.54],
    [1260, 218, 0.32],
  ]) {
    x.save();
    x.translate(a, b);
    x.scale(s, s);
    path(
      'M-113 0Q-86 -38 -22 -20Q35 -6 83 -8Q113 -37 146 -36Q123 -14 103 -5Q127 1 139 26Q107 21 84 2Q26 1 -18 22Q-98 41 -113 0',
      '#09314c',
    );
    path('M-56 10Q-24 14 6 54Q-45 45 -56 10M5 -12L36 -32L31 -9', '#09314c');
    circle(-89, 2, 2, '#96ffff');
    x.restore();
  }
  function coral(a, b, len, angle, n, col) {
    const u = a + Math.sin(angle) * len,
      v = b - Math.cos(angle) * len;
    x.strokeStyle = col;
    x.lineWidth = n * 1.65;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(a, b);
    x.quadraticCurveTo(a + (u - a) * 0.32, b + (v - b) * 0.8, u, v);
    x.stroke();
    if (n > 1) {
      coral(u, v, len * 0.77, angle * 0.6 + 0.18 + rand() * 0.76, n - 1, col);
      coral(u, v, len * 0.81, angle * 0.55 - 0.2 - rand() * 0.85, n - 1, col);
    } else circle(u, v, 1.5, '#eea795');
  }
  for (const a of [0, 112, 565, 1090, 1520, 1595])
    coral(a, 565, (a > 200 && a < 1400 ? 27 : 44) + rand() * 14, 0, 6, '#a05277');
  for (let i = 0; i < 38; i++) {
    const a = rand() * 1600,
      b = 210 + rand() * 325,
      r = rand() * 5 + 1;
    circle(a, b, r, '#80f8ff66', 1);
    circle(a - r * 0.35, b - r * 0.45, r * 0.2, '#d7ffff99');
  }
};
BIOME_DEFS.pharaoh = {
  themed: true,
  speedMult: 1,
  fuelMult: 1,
  slide: 0,
  name: '고대 사막',
  icon: '☀️',
  sky: ['#381d51', '#e0644b', '#ffbb59', '#fff0b0'],
  mtn: ['#833452', '#492448'],
  dirt: ['#a2533a', '#71353a', '#341d35'],
  crust: ['#462032', '#ffab38', '#ffe192'],
  veins: 'rgba(246,145,80,0.35)',
  debris: ['#a2533a', '#f79755', '#793438', '#ffe192'],
};
EXP_ART.pharaoh = (x) => {
  const { rand, path, box, glow, circle } = realmBrush(x);
  glow(806, 300, 470, '#ffc04ac0');
  for (let i = 0; i < 36; i++) {
    x.save();
    x.translate(806, 295);
    x.rotate((i * TAU) / 36);
    path('M-6 0 L-12 -620 L30 -620Z', '#ffdb6a17');
    x.restore();
  }
  circle(806, 295, 117, '#ffe594', 2);
  circle(806, 295, 104, '#ffdf8999', 4);
  circle(806, 295, 92, '#fff1ad');
  for (let i = 0; i < 30; i++)
    box(rand() * 1700 - 150, 180 + rand() * 250, rand() * 250 + 35, rand() * 5 + 1, '#ffdf9a38');
  function pyramid(a, b, size, light, dark) {
    x.save();
    x.translate(a, b);
    x.scale(size, size);
    path('M0 0L-295 300H112Z', light);
    path('M0 0L112 300H296Z', dark);
    path('M0 0L-45 46H17Z', '#ffda73');
    path('M0 0L17 46H45Z', '#d98a4a');
    for (let i = 1; i < 21; i++) {
      const width = i * 14;
      box(-width, width + 6, 2 * width, 3, '#52163824');
    }
    x.restore();
  }
  pyramid(140, 312, 0.93, '#dd7950', '#ac4a43');
  pyramid(1430, 298, 1.1, '#db7451', '#ab4846');
  pyramid(795, 354, 1.18, '#ce6740', '#93384a');
  pyramid(450, 261, 1.24, '#c36143', '#71263c');
  pyramid(1110, 377, 0.87, '#c66147', '#802a40');
  function obelisk(a, b, scale) {
    x.save();
    x.translate(a, b);
    x.scale(scale, scale);
    path('M0 0L-32 64L-46 480H46L32 64Z', '#48203a');
    path('M0 0L-32 64H32Z', '#ffcc67');
    path('M0 0L0 64H32Z', '#bf6340');
    path('M-32 64L-46 480H-29L-21 64Z', '#a74940');
    for (const y of [72, 79, 155, 163, 298]) box(-32, y, 64, 3, '#eaa253');
    path('M-26 115Q0 85 26 115Q0 142 -26 115 M-12 128L-16 145L-3 131Z', '#ffbb53');
    circle(0, 114, 10, '#522539');
    circle(0, 114, 5, '#ffca64');
    for (let i = 0; i < 3; i++) {
      const y = 193 + i * 38;
      circle(0, y, 8, '#e39b51', 3);
      box(-2, y + 8, 4, 18, '#e39b51');
      box(-12, y + 12, 24, 3, '#e39b51');
    }
    x.restore();
  }
  obelisk(140, 166, 1.08);
  obelisk(1450, 185, 1.04);
  obelisk(1000, 292, 0.6);
  obelisk(614, 302, 0.6);
  for (const a of [0, 1600]) {
    x.save();
    x.translate(a, 475);
    if (a) x.scale(-1, 1);
    path(
      'M18 160Q25 0 85 -85 Q38 -69 -12 -72 Q32 -110 79 -96Q31 -132 4 -124Q66 -164 90 -103Q111 -157 186 -154Q132 -135 104 -93Q187 -124 221 -61Q150 -86 106 -80Q168 -57 161 7Q140 -31 93 -69Q55 -14 50 160Z',
      '#42203d',
    );
    x.restore();
  }
};
BIOME_DEFS.lunar = {
  themed: true,
  speedMult: 1,
  fuelMult: 1,
  slide: 0,
  name: '달의 궁전',
  icon: '🌙',
  sky: ['#110f38', '#392975', '#ca7ba6', '#efd4da'],
  mtn: ['#4f397c', '#2c2458'],
  dirt: ['#514888', '#312a61', '#151938'],
  crust: ['#251643', '#bc92ff', '#ffe3fa'],
  veins: 'rgba(229,162,255,0.38)',
  debris: ['#f4bbff', '#9571de', '#393067', '#ffd8ed'],
};
EXP_ART.lunar = (x) => {
  const { rand, path, box, glow, circle } = realmBrush(x);
  for (let i = 0; i < 460; i++) {
    const a = rand() * 1600,
      b = rand() * 490,
      r = rand() * 1.6;
    circle(a, b, r, '#f0dbff99');
    if (i % 16 === 0) {
      box(a - 4, b, 9, 1, '#fff9dc');
      box(a, b - 5, 1, 11, '#fff9dc');
    }
  }
  glow(945, 303, 375, '#edb8ffc7');
  circle(945, 303, 148, '#fff1e1', 1);
  circle(945, 303, 135, '#fff6df');
  for (let i = 0; i < 36; i++) {
    const a = rand() * TAU,
      r = rand() * 111;
    circle(945 + r * Math.cos(a), 303 + r * Math.sin(a), rand() * 21, '#eebfc82a');
  }
  function palace(a, b, scale, levels) {
    x.save();
    x.translate(a, b);
    x.scale(scale, scale);
    for (let i = 0; i < levels; i++) {
      const y = -i * 66,
        w = 148 - i * 18;
      box(-w * 0.67, y - 54, w * 1.34, 58, '#24194c');
      for (let j = -3; j <= 3; j++) {
        const u = j * w * 0.184;
        box(u - 7, y - 38, 14, 32, '#fba574');
        box(u - 1, y - 38, 2, 32, '#813864');
        box(u - 7, y - 29, 14, 3, '#813864');
        glow(u, y - 18, 23, '#ffad7138');
      }
      x.save();
      x.translate(0, y - 44);
      x.scale(w / 150, 1);
      path('M-160 -34Q-121 -5 -40 -34L0 -60L40 -34Q121 -5 160 -34Q139 -2 99 4H-99Q-139 -2 -160 -34Z', '#201942');
      path('M-160 -34Q-115 -7 0 -58Q-100 -6 -160 -34M160 -34Q115 -7 0 -58Q100 -6 160 -34', '#f4b8cc');
      box(-98, 3, 196, 3, '#d899ae');
      for (const side of [-1, 1]) {
        box(side * 126, 0, 1, 23, '#f9b779');
        circle(side * 126, 23, 5, '#ffcc92');
        glow(side * 126, 23, 16, '#ffad7690');
      }
      x.restore();
    }
    box(-2, -levels * 66 - 79, 4, 49, '#34224b');
    circle(0, -levels * 66 - 75, 6, '#ffdfa6');
    path('M-152 0H152L116 32L50 47L4 104L-45 48L-119 38Z', '#24194c');
    x.restore();
  }
  palace(962, 510, 0.94, 3);
  palace(345, 441, 0.69, 3);
  palace(1320, 409, 0.52, 2);
  for (let i = 0; i < 36; i++) {
    const a = rand() * 1600,
      b = 380 + rand() * 185;
    x.fillStyle = '#e9acdb30';
    x.beginPath();
    x.ellipse(a, b, rand() * 141 + 60, rand() * 13 + 3, 0, 0, TAU);
    x.fill();
  }
  for (const side of [0, 1]) {
    x.save();
    if (side) {
      x.translate(1600, 0);
      x.scale(-1, 1);
    }
    path('M-5 375L101 259L191 229L294 144L189 213L148 218L195 130L111 232L-5 288Z', '#22163d');
    for (let i = 0; i < 110; i++) {
      const a = rand() * 280,
        b = 296 - a * 0.52 + (rand() - 0.55) * 77;
      circle(a, b, rand() * 14 + 4, ['#642c64', '#9c4677', '#d97ca0', '#f5adc3'][i % 4]);
    }
    x.restore();
  }
};
// 화면 앞의 기포, 모래, 꽃잎은 이펙트 품질에 맞춰 줄인다.
function realmDrift(color, dx, dy, width, height) {
  const count = fxN(36);
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i++) {
    const t = G.time * (1 + hash01(i) * 0.6);
    const x = (hash01(i + 45) * W + dx * t + 12 * Math.sin(t + i) + W) % W;
    const y = (((hash01(i + 90) * H + dy * t) % H) + H) % H;
    if (!width) {
      ctx.beginPath();
      ctx.arc(x, y, 2 + hash01(i + 77) * 4, 0, TAU);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(x, y, width, height, Math.sin(t + i) * 0.7, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}
EXP_FG.atlantis = () => realmDrift('#a5fff980', 0, -24, 0, 0);
EXP_FG.pharaoh = () => realmDrift('#ffe49766', 94, 7, 6, 1);
EXP_FG.lunar = () => realmDrift('#ffcfe5ad', 18, 29, 4, 1.8);
