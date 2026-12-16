# 개발 도구 (Playwright)

사전 준비: `npm i -D playwright` 후 `npx playwright install chromium` (이미 Chromium이 있으면 생략).
모든 스크립트는 저장소 루트의 `index.html`을 `file://`로 열고, 외부 네트워크 요청은 차단한다.

| 스크립트 | 용도 | 실행 |
|---|---|---|
| `tools/smoke.js` | 페이지가 에러 없이 뜨는지 | `node tools/smoke.js` |
| `tools/determinism.js` | 시뮬레이션 결과(지형 해시, 체력)가 변경 전후 동일한지. 렌더링만 바꿨다면 값이 같아야 함 | `node tools/determinism.js` (변경 전/후 각각 실행해 비교, `FX=0` 환경변수로 이펙트 꺼짐 상태도 비교) |
| `tools/shot.js` | 전설 카드 연출 스크린샷 | `node tools/shot.js <legend종류> 0.5,1,2` → `tools/out/` |
| `tools/exp.js` | 원정 테마 전투 화면 스크린샷 + 3성 카드·착장 ID 검증 | `node tools/exp.js 4 9 14 …` (칸 번호) |

`tools/out/`은 커밋하지 않는다.
