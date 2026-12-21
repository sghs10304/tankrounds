'use strict';

// FOOTBALL RUSH 홍보: 처음 한 번 뜨는 팝업 + 메뉴 위쪽의 작은 배너
const RushPromo = (() => {
  const URL_ = 'https://sghs10304.github.io/FOOTBALL-RUSH/';
  const KEY = 'tankrounds.promo.footballrush';

  const style = document.createElement('style');
  style.textContent = `
#rush-banner{position:fixed;z-index:50;left:50%;transform:translateX(-50%);top:max(3px,env(safe-area-inset-top));display:flex;gap:8px;align-items:center;white-space:nowrap;text-decoration:none;color:#fff;background:linear-gradient(100deg,#0b6b45,#10233f);border:1px solid #6dffb0;border-radius:20px;padding:4px 14px;font:700 clamp(11px,1.1vw,15px)/1.4 system-ui,sans-serif;box-shadow:0 2px 10px #0009}
#rush-banner[hidden]{display:none}
#rush-banner b{color:#b8ff5c}
body.rush-on #urgent-notice{top:42px}
#rush-popup{width:min(440px,92vw);max-height:94dvh;overflow:auto;box-sizing:border-box;padding:20px;color:#fff;text-align:center;background:linear-gradient(160deg,#0d3b2e,#0a1226 70%);border:2px solid #6dffb0;border-radius:20px;font:15px/1.6 system-ui,sans-serif}
#rush-popup::backdrop{background:#02060ccc}
#rush-popup small{color:#6dffb0;font-weight:800}
#rush-popup h2{margin:4px 0 8px;font-size:28px;font-style:italic}
#rush-popup p{margin:0 0 10px;word-break:keep-all}
#rush-popup strong{display:block;margin:0 0 14px;padding:8px;border-radius:10px;background:#b8ff5c;color:#0a1f12}
#rush-popup a,#rush-popup button{display:block;box-sizing:border-box;width:100%;padding:11px;border-radius:12px;font:800 16px system-ui,sans-serif;cursor:pointer;text-decoration:none}
#rush-popup a{background:#6dffb0;color:#062217;margin-bottom:8px}
#rush-popup button{background:none;border:1px solid #4d6b78;color:#cfe}
@media(max-height:520px){#rush-banner{padding:1px 10px;font-size:10px;top:1px}#rush-popup{padding:10px 18px;font-size:12px;line-height:1.45}#rush-popup h2{font-size:20px;margin:0 0 4px}#rush-popup p{margin-bottom:6px}#rush-popup strong{margin-bottom:8px;padding:5px}#rush-popup a,#rush-popup button{padding:7px;font-size:14px}#rush-popup a{margin-bottom:5px}}`;
  document.head.append(style);

  document.body.insertAdjacentHTML('beforeend', `
<a id="rush-banner" href="${URL_}" target="_blank" rel="noopener" hidden>⚽ 새 게임 <b>FOOTBALL RUSH</b> · 온라인 멀티 가능 ▶</a>
<dialog id="rush-popup" aria-labelledby="rush-title">
  <small>⚽ 새로운 게임을 제작했어요!</small>
  <h2 id="rush-title">FOOTBALL RUSH</h2>
  <p>브라우저에서 바로 즐기는 3D 5 대 5 축구 게임이에요.<br>패스, 슛, 개인기로 골을 노려 보세요. AI전과 자유 연습도 있어요.</p>
  <strong>🌐 온라인 멀티 가능! 초대 링크나 코드로 친구와 1 대 1</strong>
  <a href="${URL_}" target="_blank" rel="noopener">지금 플레이하기 ▶</a>
  <button type="button" autofocus>닫기</button>
</dialog>`);

  const banner = document.getElementById('rush-banner');
  const popup = document.getElementById('rush-popup');
  let seen = false, timer = 0;
  try { seen = !!localStorage.getItem(KEY); } catch {}

  popup.querySelector('button').onclick = () => popup.close();
  popup.querySelector('a').onclick = () => popup.close();
  popup.addEventListener('close', () => canvas.focus({ preventScroll: true }));
  // 팝업에서 누른 키가 게임 메뉴로 넘어가지 않게 한다
  for (const type of ['keydown', 'keyup']) popup.addEventListener(type, e => e.stopPropagation());

  // 대전 중에는 체력바 등을 가리지 않도록 메뉴와 결과 화면에서만 보여 준다
  function onState(state) {
    const on = state === 'title' || state === 'matchOver';
    banner.hidden = !on;
    document.body.classList.toggle('rush-on', on);
    if (!on && popup.open) popup.close();
  }

  // 업데이트 안내, 크리스마스 패스, 대기실 같은 다른 창이 없을 때 한 번만 띄운다
  function tryPopup() {
    if (seen) return clearInterval(timer);
    if (G.state !== 'title' || winterIntroPending || GameUpdate.blocked || Net.active ||
        document.querySelector('dialog[open]') || hubOpen() || profileOpen() || tankOpen() || godOpen() ||
        document.getElementById('p2p-modal').style.display === 'flex') return;
    seen = true;
    try { localStorage.setItem(KEY, '1'); } catch {}
    clearInterval(timer);
    popup.showModal();
  }

  onState(G.state);
  if (!seen) timer = setInterval(tryPopup, 700);
  return { onState };
})();
