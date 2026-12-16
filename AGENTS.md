# Tank Rounds — 작업 가이드 (Codex/에이전트용)

턴제 포격 + 카드 선택 웹게임. **빌드 없는 순수 HTML/JS(Canvas 2D, 1600×900)**. 서버는 GitHub Pages(정적)이고 온라인은 MQTT(mqtt.js, unpkg)·Supabase(presence/초대 RPC)를 쓴다.
- 저장소: https://github.com/sghs10304/tankrounds · 배포: https://sghs10304.github.io/tankrounds/ · 브랜치 `main`에 바로 푸시하면 배포된다.
- 사용자는 한국어 사용자. **답변·패치노트·UI 문구는 한국어**, 답변은 너무 길지 않게(핵심 위주). 대부분 크롬북 + 모바일에서 플레이하므로 성능이 중요하다.

## 구조
`index.html`이 `js/*.js`를 **정해진 순서로** 클래식 스크립트로 로드한다(전역 공유, 모듈 아님). 새 파일은 index.html의 순서에 맞춰 추가하고 모든 `?v=N`도 같이 올린다. 로드 순서가 곧 의존 순서다(`game.js`가 마지막).

| 영역 | 파일 |
|---|---|
| 코어 | `core.js`(지형 Terrain·RNG·Sfx·바이옴), `game.js`(메인 루프·발사·폭발·그리기·라운드), `ai.js`, `camera.js`, `match.js`, `progress.js` |
| 카드 | `cards.js`(기본·훅), `features.js`, `newcards*.js`, `legends.js`(전설 필드), `stars.js`(★ 중첩·각성), `mythic2.js`, `synergy2/3.js`(전설 시너지), `anime.js`·`creatures.js`(전설 연출) |
| 모드 | `expedition.js`(원정), `exptheme.js`(원정 테마), 클래식 모드(`G.classic`, progress.js·game.js) |
| 꾸미기 | `cosdata.js`, `profile.js`, `cosfx.js`, `xmas.js`(시즌 테마) |
| 온라인 | `network.js`(호스트 권한 동기화), `online.js`, `lobby.js`, `presence.js`, `invite.js`(방 초대), `cloud.js` |
| 기타 | `fxlevel.js`(이펙트 품질), `patchnotes.js`, `hub.js`, `missions.js`, `killcam.js`, `mobile.js`, `adminpanel.js`·`god.js` |

## 꼭 지킬 규칙
1. **결정론**: 온라인은 호스트 권한 + 결정론적 시뮬레이션이다. 피해·지형·타이밍·RNG를 쓰는 코드(= `update`, 카드 훅, `explode`)는 모든 클라이언트에서 같은 결과여야 한다. 시뮬레이션 RNG는 `RNG.next()` 계열만 쓴다.
2. **그리기 코드는 시뮬레이션 RNG를 소비하지 않는다.** 장식용 난수는 `hash01(n)`(결정적) 또는 `fxRand`(비시뮬)를 쓴다. 그리기만 바꾸는 변경은 `tools/determinism.js` 값이 변경 전후 같아야 한다.
3. **이펙트 품질**(`fxlevel.js`): `fxLv` 0=꺼짐 1=낮음 2=보통 3=높음. 장식 개수는 `fxN(n)`으로 감쇠(꺼짐이면 0, 탄이 많으면 자동으로 더 줄어듦). 반복문 개수에 `fxN`을 쓸 때 `i / n` 같은 나눗셈을 조심하고, 무거운 `shadowBlur`는 `fxLevel()>0`일 때만 쓴다. 게임 중 화면 아래 가운데 버튼으로 바꿀 수 있다.
4. **성능**: 대량 폭발(봉황의 알+3연발+샷건 3성)이 가장 큰 렉 원인이었다. 지형 구덩이 그림은 `Terrain.cuts`에 모았다가 `flushCuts()`로 한 번에 그린다(판정용 mask는 즉시 갱신). 사운드는 동시 20개로 제한, 독구름은 1/4 해상도 캐시로 그린다. 새 연출은 프레임당 `createRadialGradient`·`shadowBlur`·`save/restore` 남발을 피한다.
5. **전설 연출 규칙**: 전설 카드의 데미지/판정은 `LEGEND_FIELDS[type].update`와 훅(`hookXxx`)에, 그림은 `draw`에 있다. 연출 리뉴얼 때는 **draw만 고치고 update/피해는 건드리지 않는다.** 이모지 스프라이트 대신 손으로 그린 도형을 선호한다(사용자 요청).
6. 시험용 크롬북 환경을 고려해 외부 이미지/폰트/큰 파일을 넣지 않는다(스프라이트 시트 시도는 품질 이득이 작아 접었다).

## 시스템별 메모
- **전설 필드**: `spawnLegend(type, pos, owner, level, extra)` → `G.fields`. `stars.js`가 ★ 레벨에 따라 STAR_ART 장식을 덧그린다. ★ 레벨은 카드 중복 수(3장 = 3★ 각성).
- **클래식 모드**: `G.classic`(투표 화면에서 방장이 켜고 끔, L키). 카드·상자·포탈·코어 없이 기본 스탯만.
- **원정**: 한 바퀴 10칸(`EXP_LEN`): 5번째·9번째 칸은 엘리트, 10번째는 보스, 나머지는 전투/상점/이벤트 선택(`expedition.js`의 `EXP_TYPE`·`EXP_NODES`). 솔로 + AI.
- **원정 테마(`exptheme.js`)**: 1바퀴 마왕(hell) · 2바퀴 천사(heaven) · 3바퀴 제우스(olympus) · 4바퀴부터 바퀴마다 무작위. 테마 한 개 = `BIOME_DEFS.<id>`(`themed:true`라 일반 대전 지형 추첨에서 제외) + `EXP_ART.<id>`(배경, 한 번 그림) + `EXP_FG.<id>`(전경, 매 프레임) + `EXP_THEMES.<id>`(칸 이름 `place`, 적 이름 `foe`, 색, 엘리트·보스 3성 카드 `forced`, 착장 `cos`). 새 테마를 추가하려면 이 다섯 곳을 채우고 `EXP_THEME_ORDER`에 넣으면 된다. 엘리트·보스 3성 카드는 `expThemeDeck`이 덱에 3장으로 맞춘다. 착장 ID는 `COSMETICS[type][id]`에 실제로 있어야 한다(`tools/exp.js`가 검증).
- **온라인 초대**: Supabase 프로젝트 `kvukdypsfxdflxybnwoy`의 `presence_sessions`, `room_invites`, RPC `presence_list/invite_send/invite_poll`. 초대받는 쪽은 온라인 창이 필요 없고 타이틀 메뉴에 있기만 하면 5초 간격으로 받는다. 보내는 쪽은 대기실(방장)이어야 한다.
- **버전/패치노트**: `js/patchnotes.js` 상단의 `APP_VERSION`과 `PATCH_NOTES`(맨 앞이 최신) 항목 `{ v, date, title, items:[…] }`. 번호 체계는 큰 업데이트 `2.N`, 작은 수정은 `2.N.M`(현재 2.7). 버전이 다르면 로비에서 "옛 버전"으로 표시되므로 `APP_VERSION`과 패치노트 최신 항목은 항상 일치시킨다. 주제별로 항목을 나눈다(한 버전에 몰아넣지 않는다).

## 작업 절차
1. 코드 수정 → `node --check js/<수정한 파일>.js`
2. 테스트: `tools/README.md` 참고 (`smoke`, `determinism`, `shot`, `exp`). 그리기 변경은 **스크린샷을 직접 보고** 확인한다.
3. `js/patchnotes.js`에 항목 추가(+ 필요하면 `APP_VERSION`), `index.html`의 캐시 버스터 일괄 증가: `sed -i 's/?v=OLD/?v=NEW/g' index.html` (현재 `?v=87`).
4. 커밋 후 `main`에 푸시. 사용자에게는 무엇이 바뀌었고 **데미지/판정이 바뀌었는지**, 어디까지 검증했는지(헤드리스 스크린샷뿐인지, 실기기 확인 여부)를 짧게 알린다.

## 사용자 작업 방식 선호
- 큰 작업은 "먼저 한 가지만 만들어 보여주고 확인 → 나머지 확장"을 선호한다. 모호하면 짧게 묻고(선택지 2~3개) 추천안을 제시한다.
- 시각 변경은 스크린샷을 보내 달라고 하는 경우가 많다("올리지 말고 사진만" = 푸시하지 말 것).
- 안 좋으면 바로 접는 편이다(핵 스프라이트 시트 시도를 접음). 솔직한 평가를 선호한다.

## 현재 상태와 남은 일
완료: 클래식 모드, 전설 리뉴얼(대부분), 대량 폭발·독구름·시너지 렉 완화, 이펙트 꺼짐 단계와 게임 중 토글, 온라인 방 초대, 원정 테마 3종(마왕·천사·제우스).
남은 후보(우선순위 순):
1. 원정 테마 밸런스 점검(마왕 엘리트 대분화 3성, 제우스 보스 뇌신의 망치 3성이 실제로 세거나 약한지 플레이 후 조정). 4바퀴 이후 무작위 테마 확인.
2. 온라인 초대를 실기기 두 대로 확인 / 렉 개선이 친구 크롬북에서 체감되는지 확인.
3. 크리스마스 2단계: 지금은 메뉴만 꾸며져 있고 전투 화면은 그대로(눈 내리는 전장, 한정 포탄/폭발, 이벤트 꾸미기).
4. 온라인 킬캠(현재 로컬 매치 위주), 새 전설 카드 세트, 클래식 모드 확장(랭킹 등), 미완 전설 연출 중 별똥별(judgement) 재점검.
