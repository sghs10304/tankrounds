'use strict';

/* ============================================================
   꾸미기 추가 데이터 (profile.js 의 COSMETICS 에 합쳐짐)
   - 키는 소문자 알파벳만 (구매 기록 형식 type:key)
   - 새 종류의 첫 항목은 항상 '없음'(기본값)
   ============================================================ */
const COS_NONE = { name: '없음', icon: '🚫' };
const cosItem = (name, icon, price) => ({ name, icon, price });

const COS_TABS = [
  ['color', '🎨 색상'], ['paint', '🖌️ 도색'], ['hat', '🎩 머리 장식'], ['eyes', '👀 눈'], ['emblem', '🏅 엠블럼'],
  ['barrel', '🔫 포신'], ['wheel', '🛞 바퀴'], ['cape', '🧣 망토'], ['wings', '🪽 날개'], ['aura', '✨ 이펙트'],
  ['pet', '🐾 펫'], ['trail', '☄️ 포탄 궤적'], ['shell', '⚽ 포탄 모양'], ['boom', '🎆 폭발 효과']
];
const COS_NAMES = { color: '색상', paint: '도색', hat: '머리 장식', eyes: '눈', emblem: '엠블럼', barrel: '포신', wheel: '바퀴', cape: '망토', wings: '날개', aura: '이펙트', pet: '펫', trail: '포탄 궤적', shell: '포탄 모양', boom: '폭발 효과' };

const COS_EXTRA = {
  color: {
    teal: { name: '청록', value: '#26c6da', price: 60 }, orange: { name: '주황', value: '#ff9100', price: 60 },
    indigo: { name: '남보라', value: '#5c6bf5', price: 60 }, forest: { name: '숲', value: '#2e7d32', price: 60 },
    sand: { name: '모래', value: '#d7c29a', price: 60 }, lavender: { name: '라벤더', value: '#c5b3ff', price: 80 },
    peach: { name: '복숭아', value: '#ffccbc', price: 80 }, cherry: { name: '체리', value: '#d81b60', price: 80 },
    navy: { name: '남색', value: '#1a237e', price: 100 }, ice: { name: '얼음', value: '#b3e5fc', price: 100 },
    amber: { name: '호박', value: '#ffab00', price: 100 }, turquoise: { name: '터콰이즈', value: '#1de9b6', price: 100 },
    violet: { name: '자수정', value: '#6a1b9a', price: 120 }, bronze: { name: '청동', value: '#cd7f32', price: 150 },
    silver: { name: '은빛', value: '#cfd8dc', price: 150 }, midnight: { name: '한밤', value: '#0d1b4a', price: 150 },
    hotpink: { name: '핫핑크', value: '#ff2d95', price: 200 }, acid: { name: '애시드', value: '#76ff03', price: 200 },
    cream: { name: '크림', value: '#fff3c4', price: 100 }, wine: { name: '와인', value: '#7b1fa2', price: 120 }
  },
  hat: {
    tophat: cosItem('신사 모자', '🎩', 180), beanie: cosItem('비니', '🧶', 120), chef: cosItem('요리사 모자', '👨‍🍳', 160),
    party: cosItem('파티 고깔', '🥳', 140), bunny: cosItem('토끼 귀', '🐰', 200), unicorn: cosItem('유니콘 뿔', '🦄', 450),
    viking: cosItem('바이킹 투구', '⚔️', 300), ninja: cosItem('닌자 머리띠', '🥷', 220), cowboy: cosItem('카우보이 모자', '🤠', 260),
    propeller: cosItem('프로펠러 모자', '🚁', 240), mushroom: cosItem('버섯', '🍄', 200), pumpkin: cosItem('호박', '🎃', 260),
    bow: cosItem('리본', '🎀', 150), flower: cosItem('꽃관', '🌸', 280), ufo: cosItem('미니 UFO', '🛸', 600),
    rainbow: cosItem('무지개', '🌈', 520), balloon: cosItem('풍선', '🎈', 180), bolt: cosItem('번개 머리띠', '⚡', 350),
    royal: cosItem('황제 왕관', '💎', 1200), blaze: cosItem('불타는 머리', '🔥', 800), storm: cosItem('먹구름', '⛈️', 450),
    headphone: cosItem('헤드폰', '🎧', 200), dragonhorn: cosItem('용 뿔', '🐲', 700), snowman: cosItem('눈사람 모자', '⛄', 300)
  },
  eyes: {
    none: COS_NONE, googly: cosItem('왕눈이', '👀', 80), angry: cosItem('화난 눈', '😠', 80), cute: cosItem('초롱초롱', '🥺', 100),
    sleepy: cosItem('졸린 눈', '😪', 80), shades: cosItem('선글라스', '😎', 150), cyclops: cosItem('사이클롭스', '🔴', 250),
    cross: cosItem('엑스 눈', '😵', 100), heartey: cosItem('하트 눈', '😍', 200), monocle: cosItem('외눈 안경', '🧐', 220),
    goggles: cosItem('고글', '🥽', 200), wink: cosItem('윙크', '😉', 120), visor: cosItem('로봇 바이저', '🤖', 300),
    glow: cosItem('이글이글', '👹', 400), starey: cosItem('별 눈', '🤩', 250), tear: cosItem('눈물', '😭', 120)
  },
  paint: {
    none: COS_NONE, stripe: cosItem('줄무늬', '〰️', 100), racing: cosItem('레이싱 스트라이프', '🏁', 150), camo: cosItem('위장', '🌿', 150),
    checker: cosItem('체크', '🏁', 120), flamep: cosItem('불꽃 문양', '🔥', 250), tiger: cosItem('호랑이', '🐯', 200),
    dots: cosItem('물방울', '⚪', 100), hazard: cosItem('위험 표시', '⚠️', 150), circuit: cosItem('회로', '🔌', 300),
    snowp: cosItem('눈 덮임', '❄️', 200), hearts: cosItem('하트 무늬', '💗', 180), waves: cosItem('물결', '🌊', 150),
    starsp: cosItem('별 무늬', '🌟', 180), pixel: cosItem('픽셀', '👾', 200), leopard: cosItem('표범', '🐆', 220),
    zebra: cosItem('얼룩말', '🦓', 200), rainbowp: cosItem('무지개 띠', '🌈', 600), gold: cosItem('황금 도금', '🥇', 900),
    chrome: cosItem('크롬', '🪞', 800), glitter: cosItem('반짝이', '✨', 700), lava: cosItem('용암', '🌋', 1000), cosmic: cosItem('우주', '🌌', 1300),
    icep: cosItem('얼음 결정', '🧊', 500)
  },
  emblem: {
    none: COS_NONE, starem: cosItem('별', '⭐', 80), skull: cosItem('해골', '💀', 120), heartem: cosItem('하트', '❤️', 80),
    bolt: cosItem('번개', '⚡', 100), fire: cosItem('불꽃', '🔥', 100), clover: cosItem('네잎클로버', '🍀', 100), paw: cosItem('발바닥', '🐾', 80),
    dragon: cosItem('용', '🐉', 250), eagle: cosItem('독수리', '🦅', 200), shark: cosItem('상어', '🦈', 200), wolf: cosItem('늑대', '🐺', 200),
    lion: cosItem('사자', '🦁', 200), snake: cosItem('뱀', '🐍', 160), diamond: cosItem('다이아', '💎', 300), peace: cosItem('평화', '☮️', 100),
    yin: cosItem('태극', '☯️', 120), anchor: cosItem('닻', '⚓', 120), crownem: cosItem('왕관', '👑', 200), smile: cosItem('웃는 얼굴', '😀', 80),
    sun: cosItem('태양', '☀️', 120), moon: cosItem('달', '🌙', 120), rocket: cosItem('로켓', '🚀', 150), bomb: cosItem('폭탄', '💣', 120),
    taegeuk: cosItem('태극기', '🇰🇷', 150), cherry: cosItem('체리', '🍒', 80), pizza: cosItem('피자', '🍕', 80), ghost: cosItem('유령', '👻', 120),
    alien: cosItem('외계인', '👽', 150), sword: cosItem('칼', '🗡️', 120), shield: cosItem('방패', '🛡️', 120), target: cosItem('과녁', '🎯', 120),
    medal: cosItem('훈장', '🎖️', 250)
  },
  barrel: {
    none: COS_NONE, goldb: cosItem('황금 포신', '🥇', 400), silverb: cosItem('은빛 포신', '🥈', 300), copper: cosItem('구리 포신', '🟠', 200),
    rubyb: cosItem('루비 포신', '🔴', 300), iceb: cosItem('얼음 포신', '🧊', 300), neonb: cosItem('네온 포신', '💡', 500),
    candy: cosItem('사탕 포신', '🍭', 350), bamboo: cosItem('대나무 포신', '🎋', 300), tigerb: cosItem('호랑이 포신', '🐯', 300),
    flameb: cosItem('불타는 포신', '🔥', 700), rainbowb: cosItem('무지개 포신', '🌈', 800), galaxyb: cosItem('은하 포신', '🌌', 1000),
    hazardb: cosItem('경고 포신', '⚠️', 250), pinkb: cosItem('분홍 포신', '🌸', 200)
  },
  wheel: {
    none: COS_NONE, goldw: cosItem('황금 휠', '🟡', 250), neonw: cosItem('네온 휠', '💿', 450), redw: cosItem('레드 휠', '🔴', 150),
    bluew: cosItem('블루 휠', '🔵', 150), floraw: cosItem('꽃 바퀴', '🌼', 250), gear: cosItem('기어 바퀴', '⚙️', 300),
    pizzaw: cosItem('피자 바퀴', '🍕', 300), cookie: cosItem('쿠키 바퀴', '🍪', 300), ball: cosItem('축구공 바퀴', '⚽', 300),
    donut: cosItem('도넛 바퀴', '🍩', 300), glowb: cosItem('파란 언더글로우', '🔷', 400), glowp: cosItem('분홍 언더글로우', '💗', 400),
    glowg: cosItem('초록 언더글로우', '💚', 400), glowr: cosItem('무지개 언더글로우', '🌈', 800), sun: cosItem('태양 바퀴', '🌞', 350)
  },
  cape: {
    none: COS_NONE, redcape: cosItem('빨간 망토', '🟥', 200), bluecape: cosItem('파란 망토', '🟦', 200), blackcape: cosItem('흑색 망토', '⬛', 250),
    royalcape: cosItem('황금 왕실 망토', '👑', 600), scarf: cosItem('빨간 목도리', '🧣', 150), pinkribbon: cosItem('분홍 리본', '🎀', 150),
    rainbowscarf: cosItem('무지개 스카프', '🌈', 500), flamecape: cosItem('불꽃 망토', '🔥', 900), starcape: cosItem('별빛 망토', '🌠', 1000),
    ghostcape: cosItem('유령 천', '👻', 400)
  },
  wings: {
    fairy: cosItem('요정 날개', '🧚', 650), crystal: cosItem('수정 날개', '💎', 1100), icew: cosItem('얼음 날개', '❄️', 900),
    rainboww: cosItem('무지개 날개', '🌈', 1300), steam: cosItem('증기 기어 날개', '🔩', 800), leaf: cosItem('나뭇잎 날개', '🍃', 550),
    jet: cosItem('제트 부스터', '🚀', 1000), dragonw: cosItem('용 날개', '🐲', 1200), neonw: cosItem('네온 날개', '💠', 1400),
    bone: cosItem('뼈 날개', '🦴', 700), cloudw: cosItem('구름 날개', '☁️', 500), shadoww: cosItem('그림자 날개', '🌑', 1500)
  },
  aura: {
    hearts: cosItem('하트 오라', '💖', 700), snowa: cosItem('눈보라', '❄️', 900), sakura: cosItem('벚꽃 흩날림', '🌸', 1000),
    thunder: cosItem('전기 방전', '⚡', 1400), bubblea: cosItem('비눗방울', '🫧', 700), matrix: cosItem('디지털 비', '💾', 1500),
    shadowa: cosItem('암흑 안개', '🌑', 1800), circle: cosItem('마법진', '🔮', 1700), sparkle: cosItem('반짝 가루', '✨', 800),
    waterdrop: cosItem('물방울', '💧', 900), leaves: cosItem('낙엽', '🍂', 800), rainbowring: cosItem('무지개 고리', '🌈', 1900),
    holy: cosItem('신성한 빛기둥', '🕊️', 2500), inferno: cosItem('지옥불', '🌋', 2800)
  },
  pet: {
    none: COS_NONE, chick: cosItem('병아리', '🐥', 150), cat: cosItem('고양이', '🐱', 200), dog: cosItem('강아지', '🐶', 200), rabbit: cosItem('토끼', '🐰', 200),
    robot: cosItem('꼬마 로봇', '🤖', 300), ghost: cosItem('유령', '👻', 250), dragon: cosItem('아기 용', '🐲', 600), unicorn: cosItem('유니콘', '🦄', 700),
    ufo: cosItem('UFO', '🛸', 600), bee: cosItem('꿀벌', '🐝', 250), butterfly: cosItem('나비', '🦋', 300), turtle: cosItem('거북이', '🐢', 200),
    orb: cosItem('수정구', '🔮', 450), balloon: cosItem('풍선', '🎈', 150), fairy: cosItem('요정', '🧚', 500), bat: cosItem('박쥐', '🦇', 300),
    penguin: cosItem('펭귄', '🐧', 250), fox: cosItem('여우', '🦊', 250), panda: cosItem('판다', '🐼', 300), octopus: cosItem('문어', '🐙', 300),
    alien: cosItem('외계인', '👽', 350), phoenix: cosItem('불사조', '🐦‍🔥', 900), angel: cosItem('작은 천사', '😇', 500), star: cosItem('떠도는 별', '🌟', 400)
  },
  trail: {
    heart: cosItem('하트', '💖', 250), snow: cosItem('눈송이', '❄️', 250), sakura: cosItem('벚꽃', '🌸', 300), lightning: cosItem('번개', '⚡', 400),
    coin: cosItem('동전', '🪙', 350), music: cosItem('음표', '🎵', 250), confetti: cosItem('색종이', '🎊', 300), toxic: cosItem('독가스', '☣️', 300),
    pixel: cosItem('픽셀', '👾', 350), galaxy: cosItem('은하수', '🌌', 600), ember: cosItem('불씨', '🎇', 300), ink: cosItem('잉크', '🖋️', 250),
    leaf: cosItem('나뭇잎', '🍃', 250), skull: cosItem('해골', '💀', 400), shadow: cosItem('그림자', '🌑', 450)
  },
  shell: {
    none: COS_NONE, ball: cosItem('축구공', '⚽', 150), basket: cosItem('농구공', '🏀', 150), pizza: cosItem('피자', '🍕', 200), donut: cosItem('도넛', '🍩', 200),
    egg: cosItem('달걀', '🥚', 120), heartsh: cosItem('하트', '❤️', 200), starsh: cosItem('별', '⭐', 200), coin: cosItem('금화', '🪙', 250),
    bombsh: cosItem('폭탄', '💣', 200), snowsh: cosItem('눈덩이', '❄️', 200), fish: cosItem('물고기', '🐟', 200), banana: cosItem('바나나', '🍌', 180),
    melon: cosItem('수박', '🍉', 200), rocket: cosItem('로켓', '🚀', 300), meteor: cosItem('운석', '☄️', 350), eye: cosItem('악마의 눈', '🧿', 300),
    moon: cosItem('보름달', '🌕', 300), candy: cosItem('사탕', '🍬', 200), pumpkin: cosItem('호박', '🎃', 250), tomato: cosItem('토마토', '🍅', 150),
    cookie: cosItem('쿠키', '🍪', 180), skullsh: cosItem('해골', '💀', 300), poop: cosItem('황금 똥', '💩', 250), globe: cosItem('지구', '🌍', 350)
  },
  boom: {
    none: COS_NONE, confetti: cosItem('폭죽 색종이', '🎉', 300), heartb: cosItem('하트 폭발', '💖', 400), starb: cosItem('별 폭발', '⭐', 400),
    snowb: cosItem('눈꽃 폭발', '❄️', 400), sakurab: cosItem('벚꽃 폭발', '🌸', 500), bubbleb: cosItem('비눗방울', '🫧', 350), coinb: cosItem('금화 폭발', '🪙', 600),
    feather: cosItem('깃털', '🪶', 400), firework: cosItem('불꽃놀이', '🎆', 700), thunderb: cosItem('번개 폭발', '⚡', 700), skullb: cosItem('해골 폭발', '💀', 600),
    musicb: cosItem('음표', '🎵', 400), foodb: cosItem('음식 폭발', '🍕', 500), rainbowb: cosItem('무지개 폭발', '🌈', 900)
  }
};
