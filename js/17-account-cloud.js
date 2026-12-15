/* ON THE LINE · js/17-account-cloud.js — 원본 메인 스크립트 11221~11488줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ===================== v90: 계정 (아이디·비밀번호 SHA-256) & 클라우드 동기화 ===================== */
  const AUTH_KEY = 'yeosu_auth_v1';
  let authState = { username: '', pwHash: '' };
  try {
    const sa = JSON.parse(localStorage.getItem(AUTH_KEY) || 'null');
    if (sa && sa.username && sa.pwHash) authState = sa;
  } catch (e) {}
  let authMode = 'login';
  let cloudSaveTimer = null;

  async function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    // 비-HTTPS 로컬 환경용 경량 해시 폴백
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  }

  function buildSavePayload() {
    return {
      rk: { pts: rk.pts || 0, w: rk.w || 0, l: rk.l || 0, games: rk.games || 0, best: rk.best || 0 },
      seasonProfile: typeof seasonProfile !== 'undefined' ? Object.assign({}, seasonProfile) : null,
      creelRecords: Array.isArray(creelRecords) ? creelRecords.slice(0, 50) : []
    };
  }
  function applySavePayload(data) {
    if (!data || typeof data !== 'object') return;
    if (data.rk && typeof data.rk.pts === 'number') {
      rk = Object.assign({ pts: 0, w: 0, l: 0, games: 0, best: 0 }, data.rk);
      rkSave();
      rkUpdateBtn();
    }
    if (data.seasonProfile && typeof seasonProfile !== 'undefined') {
      Object.assign(seasonProfile, data.seasonProfile);
      try { localStorage.setItem(SEASON_PROFILE_KEY, JSON.stringify(seasonProfile)); } catch (e) {}
      try { updateRivalTargetBar(); } catch (e) {}
    }
    if (Array.isArray(data.creelRecords)) {
      creelRecords = data.creelRecords.slice(0, 50);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(creelRecords)); } catch (e) {}
      try { updateCreelUI(); } catch (e) {}
    }
    syncRankedRewards();
    syncProfileUI();
  }

  async function cloudSaveNow(showFeedback = false) {
    if (window.__devPreviewMode) return false;
    if (!sbClient || !authState.username || !authState.pwHash) return false;
    try {
      const payload = buildSavePayload();
      const { error } = await sbClient.from('accounts')
        .update({ nick: myNick(), save_data: payload, updated_at: new Date().toISOString() })
        .eq('username', authState.username)
        .eq('pw_hash', authState.pwHash);
      if (error) throw error;
      if (showFeedback) showToast('☁ 클라우드에 안전하게 저장되었어요', 1800);
      return true;
    } catch (e) {
      if (showFeedback) showToast('클라우드 저장 실패 (네트워크 확인)', 2000);
      return false;
    }
  }
  function cloudScheduleSave() {
    if (!authState.username) return;
    clearTimeout(cloudSaveTimer);
    cloudSaveTimer = setTimeout(() => cloudSaveNow(false), 1200);
  }
  window.__cloudScheduleSave = cloudScheduleSave;

  function syncProfileUI() {
    const logged = !!(authState.username && authState.pwHash);
    const ti = tierIdx(rk.pts);
    const tgGuest = $r('tgGuestPane'), tgLogged = $r('tgLoggedPane'), tgSync = $r('tgSyncTag'), tgPlate = $r('tgNameplate');
    if (tgGuest) tgGuest.style.display = logged ? 'none' : '';
    if (tgLogged) tgLogged.style.display = logged ? '' : 'none';
    if (tgSync) tgSync.style.display = logged ? 'inline-flex' : 'none';
    if (tgPlate) {
      tgPlate.style.setProperty('--tier-border', TIER_BORDERS[ti] || 'rgba(148,163,184,0.28)');
      tgPlate.innerHTML = renderNameplateHtml({ tierIdx: ti, size: 26 });
    }
    const mpName = $r('mpName'), mpSub = $r('mpSub'), mpAuth = $r('btnMpAuth');
    if (mpName) mpName.innerHTML = renderNameplateHtml({ tierIdx: ti, inline: true, size: 17 });
    if (mpSub) {
      mpSub.textContent = logged ? `@${authState.username} · 클라우드 동기화` : '게스트 · 이 기기만 저장';
      mpSub.classList.toggle('synced', logged);
    }
    if (mpAuth) mpAuth.textContent = logged ? '계정' : '로그인';
    const nudge = $r('rkGuestNudge');
    if (nudge) nudge.style.display = logged ? 'none' : 'flex';
    rkUpdateBtn();
  }
  window.__syncProfileUI = syncProfileUI;

  function setAuthTab(m) {
    authMode = m;
    const isLogin = m === 'login';
    $r('tabAuthLogin').classList.toggle('active', isLogin);
    $r('tabAuthSignup').classList.toggle('active', !isLogin);
    $r('authNickField').style.display = isLogin ? 'none' : '';
    $r('btnAuthSubmit').textContent = isLogin ? '로그인 · 데이터 불러오기' : '계정 만들기 · 현재 기록 저장';
    $r('authMsg').textContent = '';
  }
  function openAuthModal(initialTab = 'login') {
    const logged = !!(authState.username && authState.pwHash);
    $r('authFormWrap').style.display = logged ? 'none' : '';
    $r('authLoggedWrap').style.display = logged ? '' : 'none';
    $r('authModalTitle').textContent = logged ? '☁ 내 조사 계정' : '☁ 로그인 · 계정 만들기';
    if (logged) {
      $r('authLoggedNick').textContent = `🎣 ${myNick()}`;
      $r('authLoggedId').textContent = `@${authState.username} · 클라우드 자동 동기화 중`;
      $r('authEditNick').value = myNick();
      $r('authLoggedMsg').textContent = '';
    } else {
      $r('authNick').value = myNick();
      setAuthTab(initialTab);
    }
    $r('authModal').classList.add('show');
  }

  async function submitAuth() {
    const msg = $r('authMsg');
    msg.classList.remove('ok');
    if (!sbClient) { msg.textContent = '서버 연결을 확인해 주세요.'; return; }
    const user = ($r('authUser').value || '').trim().toLowerCase();
    const pass = ($r('authPass').value || '').trim();
    if (!/^[a-z0-9_]{3,16}$/.test(user)) { msg.textContent = '아이디는 영문·숫자 3~16자로 입력하세요.'; return; }
    if (pass.length < 4) { msg.textContent = '비밀번호는 4자 이상 입력하세요.'; return; }
    const btn = $r('btnAuthSubmit');
    btn.disabled = true;
    try {
      const pwHash = await sha256Hex(user + ':' + pass + ':yeosu_v1');
      if (authMode === 'signup') {
        const nickIn = ($r('authNick').value || '').trim().slice(0, 8);
        if (nickIn.length < 2) {
          msg.textContent = '조사 닉네임을 2~8자로 입력해 주세요.';
          btn.disabled = false;
          if ($r('authNick')) $r('authNick').focus();
          return;
        }
        try {
          const { data: dupNick } = await sbClient.from('accounts').select('username').eq('nick', nickIn).limit(1);
          if (Array.isArray(dupNick) && dupNick.length > 0) {
            msg.textContent = '이미 사용 중인 닉네임이에요. 다른 이름을 입력해 주세요.';
            btn.disabled = false;
            return;
          }
        } catch (e) {}
        if (typeof seasonProfile !== 'undefined') { seasonProfile.nick = nickIn; saveSeasonData(); }
        try { localStorage.setItem('yeosu_nick_set_v1', '1'); } catch (e) {}
        const payload = buildSavePayload();
        const { error } = await sbClient.from('accounts').insert({
          username: user, pw_hash: pwHash, nick: nickIn, save_data: payload, updated_at: new Date().toISOString()
        });
        if (error) {
          msg.textContent = error.code === '23505' ? '이미 사용 중인 아이디예요.' : '가입 실패: ' + (error.message || '오류');
          btn.disabled = false; return;
        }
        authState = { username: user, pwHash };
        try { localStorage.setItem(AUTH_KEY, JSON.stringify(authState)); } catch (e) {}
        myUid = 'acc_' + user;
        try { localStorage.setItem(UID_KEY, myUid); } catch (e) {}
        syncProfileUI();
        if (typeof window.__syncLobbyPresence === 'function') window.__syncLobbyPresence();
        msg.classList.add('ok');
        msg.textContent = `환영합니다, ${nickIn}님! 클라우드와 연동되었습니다.`;
        showToast(`환영합니다, ${nickIn}님!`, 2000);
        setTimeout(() => $r('authModal').classList.remove('show'), 750);
      } else {
        const { data, error } = await sbClient.from('accounts')
          .select('username,nick,save_data')
          .eq('username', user)
          .eq('pw_hash', pwHash)
          .maybeSingle();
        if (error) { msg.textContent = '로그인 오류: ' + error.message; btn.disabled = false; return; }
        if (!data) { msg.textContent = '아이디 또는 비밀번호가 일치하지 않아요.'; btn.disabled = false; return; }
        authState = { username: user, pwHash };
        try { localStorage.setItem(AUTH_KEY, JSON.stringify(authState)); } catch (e) {}
        myUid = 'acc_' + user;
        try { localStorage.setItem(UID_KEY, myUid); } catch (e) {}
        if (data.save_data) applySavePayload(data.save_data);
        if (data.nick && typeof seasonProfile !== 'undefined') { seasonProfile.nick = data.nick; saveSeasonData(); }
        syncProfileUI();
        msg.classList.add('ok');
        msg.textContent = `${myNick()}님 환영합니다! 데이터를 불러왔어요.`;
        setTimeout(() => $r('authModal').classList.remove('show'), 700);
      }
    } catch (e) {
      msg.textContent = '통신 오류가 발생했어요.';
    }
    btn.disabled = false;
  }

  // 기존 로그인 세션 자동 복원
  (async function autoRestoreAccount() {
    if (!sbClient || !authState.username || !authState.pwHash) { syncProfileUI(); return; }
    myUid = 'acc_' + authState.username;
    try { localStorage.setItem(UID_KEY, myUid); } catch (e) {}
    syncProfileUI();
    try {
      const { data } = await sbClient.from('accounts')
        .select('nick,save_data')
        .eq('username', authState.username)
        .eq('pw_hash', authState.pwHash)
        .maybeSingle();
      if (data && data.save_data) applySavePayload(data.save_data);
    } catch (e) {}
  })();

  if ($r('btnTitleLogin')) $r('btnTitleLogin').addEventListener('click', (e) => { e.stopPropagation(); openAuthModal('login'); });
  if ($r('btnTitleSignup')) $r('btnTitleSignup').addEventListener('click', (e) => { e.stopPropagation(); openAuthModal('signup'); });
  if ($r('btnTitleManage')) $r('btnTitleManage').addEventListener('click', (e) => { e.stopPropagation(); openAuthModal('login'); });
  if ($r('btnTitleGuestEnter')) $r('btnTitleGuestEnter').addEventListener('click', (e) => { e.stopPropagation(); if (window.__enterGameFromTitle) window.__enterGameFromTitle(); });
  if ($r('btnTitleLaunch')) $r('btnTitleLaunch').addEventListener('click', (e) => { e.stopPropagation(); if (window.__enterGameFromTitle) window.__enterGameFromTitle(); });
  const sysM = $r('sysSettingsModal');
  if ($r('btnOpenSysSettings') && sysM) $r('btnOpenSysSettings').addEventListener('click', () => {
    const mm = $r('menuModal'); if (mm) mm.classList.remove('show');
    sysM.classList.add('show');
  });
  const closeSys = () => { if (sysM) sysM.classList.remove('show'); };
  if ($r('btnCloseSysSettings')) $r('btnCloseSysSettings').addEventListener('click', closeSys);
  if ($r('btnCloseSysSettingsBottom')) $r('btnCloseSysSettingsBottom').addEventListener('click', closeSys);
  if (sysM) sysM.addEventListener('click', (e) => { if (e.target === sysM) closeSys(); });
  $r('btnMpAuth').addEventListener('click', () => { $r('menuModal').classList.remove('show'); openAuthModal('login'); });
  $r('btnRkNudgeAuth').addEventListener('click', () => { $r('rankedLobby').classList.remove('show'); openAuthModal('login'); });
  $r('btnCloseAuth').addEventListener('click', () => $r('authModal').classList.remove('show'));
  $r('tabAuthLogin').addEventListener('click', () => setAuthTab('login'));
  $r('tabAuthSignup').addEventListener('click', () => setAuthTab('signup'));
  $r('btnAuthSubmit').addEventListener('click', submitAuth);
  $r('btnMpNick').addEventListener('click', () => {
    const next = prompt('새 조사 닉네임을 입력하세요 (2~8자)', myNick());
    if (next == null) return;
    const clean = next.trim().slice(0, 8); if (clean.length < 2) { showToast('닉네임은 2~8자로 입력해 주세요', 1500); return; }
    if (!clean) return;
    if (typeof seasonProfile !== 'undefined') { seasonProfile.nick = clean; saveSeasonData(); }
    try { updateRivalTargetBar(); } catch (e) {}
    syncProfileUI();
    showToast(`닉네임이 '${clean}'(으)로 변경되었어요`, 1800);
  });
  $r('btnAuthSaveNick').addEventListener('click', async () => {
    const clean = ($r('authEditNick').value || '').trim().slice(0, 8); if (clean.length < 2) { $r('authLoggedMsg').textContent = '닉네임은 2~8자로 입력하세요.'; return; }
    if (!clean) return;
    if (typeof seasonProfile !== 'undefined') { seasonProfile.nick = clean; saveSeasonData(); }
    $r('authLoggedNick').textContent = `🎣 ${clean}`;
    const ok = await cloudSaveNow(false);
    const lm = $r('authLoggedMsg');
    lm.classList.toggle('ok', ok);
    lm.textContent = ok ? '닉네임이 클라우드에 저장되었습니다.' : '로컬에 저장되었습니다.';
  });
  $r('btnCloudSyncNow').addEventListener('click', () => cloudSaveNow(true));
  $r('btnAuthLogout').addEventListener('click', () => {
    authState = { username: '', pwHash: '' };
    try { localStorage.removeItem(AUTH_KEY); } catch (e) {}
    syncProfileUI();
    $r('authModal').classList.remove('show');
    showToast('로그아웃되었어요 (게스트 모드)', 1800);
  });


