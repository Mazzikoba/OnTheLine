/* ON THE LINE · js/24-hud-guide.js — 가이드 HUD 전용 한 줄 조작 힌트 (설정 > HUD 표시 > 가이드) */
'use strict';
(function initHudGuideHint() {
  const el = document.getElementById('hudGuideHint');
  if (!el) return;
  let lastText = '';
  let lastCheck = 0;

  // 지금 상황에 맞는 힌트 한 줄 (없으면 빈 문자열)
  function pickHint() {
    if (settings.hudMode !== 'guide') return '';
    if (typeof tut !== 'undefined' && tut.active) return '';           // 튜토리얼 중엔 코치 카드가 대신 안내
    if (document.body.classList.contains('in-lobby')) return '';
    if (document.getElementById('app').classList.contains('pre-entry')) return '';
    if (resultModal.classList.contains('show') || menuModal.classList.contains('show')) return '';

    const g = isGyroActive();
    switch (game.state) {
      case 'WAITING':
        return "찌를 지켜보세요 · 'Hit'가 뜨면 바로 챔질";
      case 'BITE_READY':
        return g ? '지금! 폰을 뒤로 젖혀 챔질' : '지금! 화면을 아래로 당겨 챔질';
      case 'FIGHTING': {
        if (game.landingReady) return 'LAND 버튼을 눌러 뜰채로 건지세요';
        if (game.tension >= 80) return '줄이 팽팽해요 · 감기 멈추고 버티기';
        if (game.escapeDist && game.distance > game.escapeDist * 0.8) return '너무 멀어요 · 버티면서 조금씩 감기';
        if (game.fishState === 'TIRED' || game.fishState === 'GLIDE') return '물고기가 지쳤어요 · 지금 감으세요';
        if (game.fishState === 'RUN_SIDE' || game.fishState === 'DIVE_3') {
          const toRight = (game.fishX || 0) > 0;
          const dir = toRight ? '왼쪽' : '오른쪽';
          return g ? `물고기가 달려요 · 폰을 ${dir}으로 기울여 버티기` : `물고기가 달려요 · 손가락을 ${dir}으로 끌어 버티기`;
        }
        return g ? '버티기와 감기 반복 · 폰을 들었다 숙이며 펌핑' : '버티기와 감기 반복 · 위로 쓸어 감기';
      }
      default:
        return '';
    }
  }

  function tick(now) {
    if (now - lastCheck > 220) {                                          // 초당 4~5회만 갱신 (깜빡임·부하 방지)
      lastCheck = now;
      const text = pickHint();
      if (text !== lastText) {
        lastText = text;
        if (text) el.textContent = text;
        el.classList.toggle('show', !!text);
        el.classList.toggle('warn', /팽팽|멀어요|지금!/.test(text));
      }
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
