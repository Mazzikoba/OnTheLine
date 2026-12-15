/* ON THE LINE · js/22-onboarding-presence.js — 원본 메인 스크립트 13389~13464줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ============================================================================
     v15: 신규 유저 1회성 닉네임 온보딩 & 라운지 동시접속자 팝오버 제어
     ============================================================================ */
  (function initOnboardingAndPresenceUI() {
    const obModal = document.getElementById('nickOnboardModal');
    const obInput = document.getElementById('onboardNickInput');
    const obMsg = document.getElementById('onboardNickMsg');
    const btnSave = document.getElementById('btnOnboardNickSave');
    const btnToLogin = document.getElementById('btnOnboardToLogin');

    window.__maybeShowNickOnboard = function() {
      if (!obModal) return;
      try {
        const alreadySet = localStorage.getItem('yeosu_nick_set_v1') === '1';
        const loggedIn = !!(typeof authState !== 'undefined' && authState && authState.username);
        const curNick = (typeof seasonProfile !== 'undefined' && seasonProfile.nick) ? seasonProfile.nick.trim() : '';
        if (alreadySet || loggedIn || (curNick && curNick !== '갯바위조사')) return;
      } catch (e) { return; }
      if (obInput) obInput.value = '';
      if (obMsg) obMsg.textContent = '';
      obModal.classList.add('show');
      setTimeout(() => { if (obInput) obInput.focus(); }, 180);
    };

    if (btnSave) {
      btnSave.addEventListener('click', () => {
        const val = (obInput ? obInput.value : '').trim().slice(0, 8);
        if (val.length < 2) {
          if (obMsg) obMsg.textContent = '닉네임을 2~8자로 입력해 주세요.';
          return;
        }
        if (typeof seasonProfile !== 'undefined') { seasonProfile.nick = val; saveSeasonData(); }
        try { localStorage.setItem('yeosu_nick_set_v1', '1'); } catch (e) {}
        try { updateRivalTargetBar(); } catch (e) {}
        if (typeof syncProfileUI === 'function') syncProfileUI();
        if (typeof syncCafeLobbyUI === 'function') syncCafeLobbyUI();
        if (typeof window.__syncLobbyPresence === 'function') window.__syncLobbyPresence();
        obModal.classList.remove('show');
        showToast(`환영합니다, ${val}님!`, 1800);
      });
    }
    if (obInput) {
      obInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && btnSave) btnSave.click(); });
    }
    if (btnToLogin) {
      btnToLogin.addEventListener('click', () => {
        obModal.classList.remove('show');
        const am = document.getElementById('authModal');
        if (am) am.classList.add('show');
      });
    }

    // Hook into enterCafeLobby so first-time guest gets prompted once
    if (typeof window.__enterCafeLobby === 'function') {
      const _origEnter = window.__enterCafeLobby;
      window.__enterCafeLobby = function() {
        _origEnter.apply(this, arguments);
        setTimeout(() => { if (typeof window.__maybeShowNickOnboard === 'function') window.__maybeShowNickOnboard(); }, 350);
      };
    }

    // Presence pill toggle popover
    const pill = document.getElementById('btnCafePresence');
    const pop = document.getElementById('cafePresencePop');
    if (pill && pop) {
      pill.addEventListener('click', (e) => {
        e.stopPropagation();
        pop.classList.toggle('show');
      });
      document.addEventListener('click', (e) => {
        if (pop.classList.contains('show') && !pop.contains(e.target) && e.target !== pill) {
          pop.classList.remove('show');
        }
      });
    }
  })();
