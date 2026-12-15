/* ON THE LINE · js/19-cafe-lobby-chat.js — 원본 메인 스크립트 11854~12364줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  // ========= 오션뷰 카페 로비 · 실시간 채팅 · 비밀 프리뷰 =========
  window.__inLobby = false;
  window.__castGuardUntil = 0;
  window.__devPreviewMode = false;
  let devSnapshot = null;
  let cafeChatCh = null;
  let cafeChatLoaded = false;
  let lastChatSentAt = 0;
  const cafeSeenIds = new Set();

  function escHtml(v) {
    return String(v || '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  }

  function syncCafeLobbyUI() {
    const _clSync = $r('cafeLobby');
    if (_clSync && typeof playerGear !== 'undefined' && playerGear.themeId) {
      _clSync.dataset.theme = playerGear.themeId;
    }
    const ti = tierIdx(rk.pts);
    const T = RK_TIERS[ti];
    const plate = $r('cafeProfilePlate');
    if (plate) plate.innerHTML = renderNameplateHtml({ tierIdx: ti, size: 24 });
    const rkSub = $r('cafeRkSub');
    if (rkSub) rkSub.innerHTML = `<span style="display:inline-flex;align-items:center;gap:4px;">${renderTierSvg(ti, 13)}<span>${T.n} · ${rk.pts}점</span></span>`;
    const vt = $r('cafeViewText');
    const mt = $r('menuThemeName');
    if (vt && mt) vt.textContent = mt.textContent;
    const cs = $r('btnCafeSound');
    const mi = $r('menuIconSound');
    if (cs && mi) cs.innerHTML = mi.innerHTML;
    // sync active states in cafe view popover
    const activeSpotBtn = document.querySelector('#menuSpotRow .menu-spot-btn.active');
    const activeThemeBtn = document.querySelector('#menuThemeRow .menu-theme-btn.active');
    const spId = activeSpotBtn ? activeSpotBtn.dataset.spot : 'dolsan_rock';
    const thId = activeThemeBtn ? activeThemeBtn.dataset.theme : 'yeosu_dawn';
    document.querySelectorAll('#cafeSpotBtns .cafe-pop-btn').forEach(b => b.classList.toggle('active', b.dataset.spot === spId));
    document.querySelectorAll('#cafeThemeBtns .cafe-pop-btn').forEach(b => b.classList.toggle('active', b.dataset.theme === thId));
  }

  function enterCafeLobby() {
    if (typeof applyOceanTheme === 'function' && typeof playerGear !== 'undefined') {
      applyOceanTheme(playerGear.themeId);
    }
    if (typeof syncUnifiedMenuUI === 'function') syncUnifiedMenuUI();
    window.__inLobby = true;
    window.__castGuardUntil = performance.now() + 500;
    document.body.classList.add('in-lobby');
    const cl = $r('cafeLobby');
    if (cl) cl.classList.add('show');
    syncCafeLobbyUI();
    initCafeChat();
    setTimeout(() => { if (typeof window.__maybeShowNickOnboard === 'function') window.__maybeShowNickOnboard(); }, 360);
  }
  function leaveCafeLobby() {
    window.__inLobby = false;
    window.__castGuardUntil = performance.now() + 420;
    document.body.classList.remove('in-lobby');
    const cl = $r('cafeLobby');
    if (cl) cl.classList.remove('show');
    const pop = $r('cafeViewPop');
    if (pop) pop.classList.remove('show');
  }
  window.__enterCafeLobby = enterCafeLobby;
  window.__leaveCafeLobby = leaveCafeLobby;

  // Hook syncProfileUI so cafe lobby stays updated on login/tier/nick/title changes
  const _origSyncProfileUI = syncProfileUI;
  syncProfileUI = function() {
    _origSyncProfileUI();
    syncCafeLobbyUI();
  };
  window.__syncProfileUI = syncProfileUI;

  // Café Lobby Controls
  if ($r('btnCafeProfile')) $r('btnCafeProfile').addEventListener('click', () => openAuthModal('login'));
  if ($r('btnCafeSound')) $r('btnCafeSound').addEventListener('click', () => {
    const mb = $r('menuBtnSound');
    if (mb) mb.click();
    syncCafeLobbyUI();
  });
  if ($r('btnCafeSys')) $r('btnCafeSys').addEventListener('click', () => {
    const sm = $r('sysSettingsModal');
    if (sm) sm.classList.add('show');
  });
  if ($r('btnCafeViewToggle')) $r('btnCafeViewToggle').addEventListener('click', (e) => {
    e.stopPropagation();
    const pop = $r('cafeViewPop');
    if (pop) pop.classList.toggle('show');
  });
  document.addEventListener('click', (e) => {
    const pop = $r('cafeViewPop');
    if (pop && pop.classList.contains('show') && !e.target.closest('#cafeViewPop') && !e.target.closest('#btnCafeViewToggle')) {
      pop.classList.remove('show');
    }
  });
  document.querySelectorAll('#cafeSpotBtns .cafe-pop-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const real = document.querySelector(`#menuSpotRow .menu-spot-btn[data-spot="${btn.dataset.spot}"]`);
      if (real) real.click();
      syncCafeLobbyUI();
    });
  });
  document.querySelectorAll('#cafeThemeBtns .cafe-pop-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const real = document.querySelector(`#menuThemeRow .menu-theme-btn[data-theme="${btn.dataset.theme}"]`);
      if (real) real.click();
      syncCafeLobbyUI();
    });
  });
  if ($r('btnCafeGoFree')) $r('btnCafeGoFree').addEventListener('click', () => {
    leaveCafeLobby();
    showToast('돌산 갯바위로 출조합니다', 1500);
  });
  if ($r('btnCafeGoRanked')) $r('btnCafeGoRanked').addEventListener('click', () => {
    openLobby('solo');
  });
  if ($r('btnCafeCreel')) $r('btnCafeCreel').addEventListener('click', () => {
    const mb = $r('menuBtnCreel');
    if (mb) mb.click();
  });
  if ($r('btnCafeSkins')) $r('btnCafeSkins').addEventListener('click', () => {
    if (typeof window.__openGearModal === 'function') window.__openGearModal();
  });
  if ($r('btnCafeRank')) $r('btnCafeRank').addEventListener('click', () => {
    if (typeof window.__openSeasonModal === 'function') window.__openSeasonModal();
  });
  if ($r('btnReturnLobby')) $r('btnReturnLobby').addEventListener('click', () => {
    const mm = $r('menuModal');
    if (mm) mm.classList.remove('show');
    enterCafeLobby();
  });
  if ($r('btnHudLobby')) $r('btnHudLobby').addEventListener('click', (e) => {
    e.stopPropagation();
    if (R.phase === 'fishing' || R.phase === 'overtime') {
      showToast('랭킹전 진행 중에는 로비로 나갈 수 없어요', 1600);
      return;
    }
    enterCafeLobby();
  });
  // Starting ranked match or friend match automatically leaves cafe lobby
  const _origRkStart = rkStart;
  rkStart = async function() {
    leaveCafeLobby();
    return _origRkStart.apply(this, arguments);
  };

  // ---- 실시간 여수 바다뷰 카페 라운지 채팅 (Supabase DB + Realtime Broadcast) ----
  function appendCafeMessage(m) {
    const list = $r('cafeChatList');
    if (!list || !m || !m.msg) return;
    const dedupKey = m.id ? ('id_' + m.id) : (m.nick + '|' + m.msg + '|' + Math.floor((m.ts || Date.now()) / 2000));
    if (cafeSeenIds.has(dedupKey)) return;
    cafeSeenIds.add(dedupKey);
    const empty = list.querySelector('.cafe-chat-empty');
    if (empty) empty.remove();
    const ti = Math.max(0, Math.min(5, Number(m.tier_idx != null ? m.tier_idx : 0)));
    const row = document.createElement('div');
    row.className = `cafe-msg tier-${ti}`;
    const tagMap = { 3: 'PLAT', 4: 'DIA', 5: 'CHALLENGER' };
    const tagHtml = tagMap[ti] ? `<span class="cm-tag">${tagMap[ti]}</span>` : '';
    row.innerHTML = `${renderTierSvg(ti, ti >= 4 ? 15 : 14)}${tagHtml}<span class="cm-nick">${escHtml(m.nick || '갯바위조사')}</span><span class="cm-txt">${escHtml(m.msg)}</span>`;
    list.appendChild(row);
    while (list.children.length > 40) list.removeChild(list.firstChild);
    list.scrollTop = list.scrollHeight;
  }

  async function initCafeChat() {
    if (!sbClient || cafeChatLoaded) return;
    cafeChatLoaded = true;
    try {
      const { data, error } = await sbClient.from('lobby_chat')
        .select('id,nick,tier_idx,msg,created_at')
        .order('created_at', { ascending: false })
        .limit(30);
      if (error) console.warn('[lobby_chat select]', error.message || error);
      if (Array.isArray(data) && data.length) {
        data.reverse().forEach(r => appendCafeMessage({ id: r.id, nick: r.nick, tier_idx: r.tier_idx, msg: r.msg }));
      }
    } catch (e) {}
    try {
      let prevPresenceCnt = 1;
      function renderLobbyPresence() {
        if (!cafeChatCh) return;
        const st = cafeChatCh.presenceState ? cafeChatCh.presenceState() : {};
        const byUid = new Map();
        Object.keys(st).forEach((k) => {
          const arr = st[k];
          if (Array.isArray(arr) && arr.length) {
            const p = arr[arr.length - 1];
            const id = p.uid || k;
            byUid.set(id, { uid: id, nick: p.nick || '조사', tier_idx: Number(p.tier_idx || 0) });
          }
        });
        if (!byUid.has(myUid)) {
          byUid.set(myUid, { uid: myUid, nick: myNick(), tier_idx: tierIdx(rk.pts) });
        }
        const members = Array.from(byUid.values()).sort((a, b) => (b.tier_idx - a.tier_idx));
        const cnt = Math.max(1, members.length);
        window.__lobbyPresence = members;   // 개발자 모드에서 실시간 접속자와 비교용
        const pill = $r('btnCafePresence');
        const cntEl = $r('cafePresenceCount');
        const popNum = $r('cpPopNum');
        const popList = $r('cpPopList');
        if (cntEl) cntEl.textContent = cnt >= 2 ? `${cnt}명` : '1';
        if (popNum) popNum.textContent = `${cnt}명`;
        if (pill) {
          pill.classList.toggle('multi', cnt >= 2);
          if (cnt > prevPresenceCnt) {
            pill.classList.remove('joined-flash');
            void pill.offsetWidth;
            pill.classList.add('joined-flash');
          }
        }
        prevPresenceCnt = cnt;
        if (popList) {
          popList.innerHTML = members.map((mb) => {
            const isMe = mb.uid === myUid;
            return `<div class="cp-pop-row">${renderTierSvg(Math.max(0, Math.min(5, mb.tier_idx)), 13)}<span>${escHtml(mb.nick)}</span>${isMe ? '<span class="cp-pop-me">나</span>' : ''}</div>`;
          }).join('');
        }
      }
      window.__syncLobbyPresence = async function() {
        if (!cafeChatCh) return;
        try {
          await cafeChatCh.track({ uid: myUid, nick: myNick(), tier_idx: tierIdx(rk.pts), at: Date.now() });
          renderLobbyPresence();
        } catch (e) {}
      };
      cafeChatCh = sbClient.channel('cafe_lounge_live_v1', {
        config: { broadcast: { self: false }, presence: { key: myUid } }
      })
        .on('broadcast', { event: 'chat' }, ({ payload }) => {
          if (payload) appendCafeMessage(payload);
        })
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'lobby_chat' }, (payload) => {
          if (payload && payload.new) appendCafeMessage(payload.new);
        })
        .on('presence', { event: 'sync' }, renderLobbyPresence)
        .on('presence', { event: 'join' }, renderLobbyPresence)
        .on('presence', { event: 'leave' }, renderLobbyPresence)
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            await window.__syncLobbyPresence();
          }
        });
    } catch (e) {}
  }

  function toggleCafeChatBox(ev) {
    if (ev) ev.stopPropagation();
    const box = $r('cafeChatBox');
    if (!box) return;
    const col = box.classList.toggle('collapsed');
    if ($r('btnCafeChatToggle')) $r('btnCafeChatToggle').textContent = col ? '펼치기' : '접기';
  }
  if ($r('btnCafeChatToggle')) $r('btnCafeChatToggle').addEventListener('click', toggleCafeChatBox);
  const _chatHeadEl = document.querySelector('#cafeChatBox .cafe-chat-head');
  if (_chatHeadEl) _chatHeadEl.addEventListener('click', (ev) => {
    if (ev.target.closest('#btnCafePresence, #cafePresencePop, #btnCafeChatToggle')) return;
    toggleCafeChatBox(ev);
  });

  const _chatInp = $r('cafeChatInput');
  const _chatForm = $r('cafeChatForm');
  const _chatSendBtn = document.querySelector('#cafeChatForm .cafe-chat-send');
  const _cafeLobbyEl = $r('cafeLobby');
  let _chatBlurTimer = null;

  function updateChatViewportOffset() {
    if (!_cafeLobbyEl) return;
    if (!_cafeLobbyEl.classList.contains('chat-typing')) {
      _cafeLobbyEl.style.paddingBottom = '';
      return;
    }
    if (window.visualViewport) {
      const kbH = Math.max(0, Math.round(window.innerHeight - window.visualViewport.height - window.visualViewport.offsetTop));
      _cafeLobbyEl.style.paddingBottom = kbH > 40 ? `${kbH + 10}px` : '';
    }
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', updateChatViewportOffset);
    window.visualViewport.addEventListener('scroll', updateChatViewportOffset);
  }

  if (_chatInp) {
    ['touchstart', 'pointerdown', 'click'].forEach((evt) => {
      _chatInp.addEventListener(evt, (ev) => {
        ev.stopPropagation();
      });
    });
    _chatInp.addEventListener('focus', () => {
      clearTimeout(_chatBlurTimer);
      if (_cafeLobbyEl) _cafeLobbyEl.classList.add('chat-typing');
      setTimeout(updateChatViewportOffset, 80);
      setTimeout(updateChatViewportOffset, 280);
    });
    _chatInp.addEventListener('blur', () => {
      clearTimeout(_chatBlurTimer);
      _chatBlurTimer = setTimeout(() => {
        if (document.activeElement !== _chatInp && _cafeLobbyEl) {
          _cafeLobbyEl.classList.remove('chat-typing');
          _cafeLobbyEl.style.paddingBottom = '';
        }
      }, 180);
    });
    _chatInp.addEventListener('keydown', (ev) => {
      ev.stopPropagation();
      if (ev.key === 'Enter' || ev.keyCode === 13) {
        ev.preventDefault();
        if (ev.isComposing || ev.keyCode === 229) {
          setTimeout(() => sendCafeChatNow(), 35);
        } else {
          sendCafeChatNow(ev);
        }
      }
    });
  }

  let _chatSendingLock = 0;
  async function sendCafeChatNow(e) {
    try {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
      const now = Date.now();
      if (now - _chatSendingLock < 260) return;
      const inp = $r('cafeChatInput');
      if (!inp) return;
      const txt = (inp.value || '').trim().slice(0, 80);
      if (!txt) return;
      if (now - lastChatSentAt < 1800) { showToast('잠시 후 다시 입력해 주세요', 1200); return; }
      _chatSendingLock = now;
      lastChatSentAt = now;
      const sendBtnEl = $r('btnCafeChatSend');
      if (sendBtnEl) { sendBtnEl.disabled = true; sendBtnEl.textContent = '전송중'; }
      inp.value = '';
      const box = $r('cafeChatBox');
      if (box && box.classList.contains('collapsed')) {
        box.classList.remove('collapsed');
        if ($r('btnCafeChatToggle')) $r('btnCafeChatToggle').textContent = '접기';
      }
      const nickSafe = (typeof myNick === 'function') ? myNick() : ((typeof seasonProfile !== 'undefined' && seasonProfile.nick) || '갯바위조사');
      const ptsSafe = (typeof rk !== 'undefined' && rk && Number.isFinite(rk.pts)) ? rk.pts : 0;
      const tierSafe = (typeof tierIdx === 'function') ? tierIdx(ptsSafe) : 0;
      const msgObj = { nick: nickSafe, tier_idx: tierSafe, msg: txt, ts: now };
      appendCafeMessage(msgObj);
      if (cafeChatCh) {
        try { cafeChatCh.send({ type: 'broadcast', event: 'chat', payload: msgObj }); } catch (err) { console.warn('[chat broadcast]', err); }
      }
      if (sbClient) {
        try {
          const { error } = await sbClient.from('lobby_chat').insert({ nick: msgObj.nick, tier_idx: msgObj.tier_idx, msg: msgObj.msg });
          if (error) { console.warn('[lobby_chat insert]', error.message || error); showToast('채팅 서버 저장 오류: ' + (error.code || error.message || '권한 확인'), 2200); }
        } catch (err) { console.warn('[lobby_chat insert ex]', err); }
      }
    } catch (fatalErr) {
      console.error('[sendCafeChatNow]', fatalErr);
      showToast('채팅 전송 오류: ' + (fatalErr && fatalErr.message ? fatalErr.message : '알 수 없음'), 2600);
    } finally {
      const sendBtnEl = $r('btnCafeChatSend');
      if (sendBtnEl) {
        setTimeout(() => { sendBtnEl.disabled = false; sendBtnEl.textContent = '전송'; }, 280);
      }
    }
  }

  // 채팅창 투명도 4단계 조절 (진하게 88% -> 보통 68% -> 반투명 42% -> 투명 16%, localStorage 영구 저장)
  (function initCafeChatOpacity() {
    const presets = [
      { label: '진하게', pct: '88%', a1: 0.84, a2: 0.92, blur: '16px', borderA: 0.28, shadowA: 0.42, clear: false },
      { label: '보통',   pct: '68%', a1: 0.66, a2: 0.78, blur: '14px', borderA: 0.22, shadowA: 0.34, clear: false },
      { label: '반투명', pct: '42%', a1: 0.36, a2: 0.48, blur: '8px',  borderA: 0.18, shadowA: 0.20, clear: true  },
      { label: '투명',   pct: '16%', a1: 0.12, a2: 0.20, blur: '2px',  borderA: 0.14, shadowA: 0.10, clear: true  }
    ];
    let idx = 1;
    try {
      const saved = parseInt(localStorage.getItem('otl_chat_opacity_idx'), 10);
      if (Number.isFinite(saved) && saved >= 0 && saved < presets.length) idx = saved;
    } catch (_) {}
    function applyOpacity(i, notify) {
      const p = presets[i] || presets[1];
      const box = $r('cafeChatBox');
      const valEl = $r('cafeChatOpacityVal');
      if (box) {
        box.style.setProperty('--chat-a1', String(p.a1));
        box.style.setProperty('--chat-a2', String(p.a2));
        box.style.setProperty('--chat-blur', p.blur);
        box.style.setProperty('--chat-border-a', String(p.borderA));
        box.style.setProperty('--chat-shadow-a', String(p.shadowA));
        box.classList.toggle('chat-ultra-clear', !!p.clear);
      }
      if (valEl) valEl.textContent = p.pct;
      if (notify) showToast(`채팅창 투명도 · ${p.label} (${p.pct})`, 1300);
    }
    applyOpacity(idx, false);
    const btn = $r('btnCafeChatOpacity');
    if (btn) {
      btn.addEventListener('click', (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        idx = (idx + 1) % presets.length;
        try { localStorage.setItem('otl_chat_opacity_idx', String(idx)); } catch (_) {}
        applyOpacity(idx, true);
      });
    }
  })();
  if (_chatForm) _chatForm.addEventListener('submit', sendCafeChatNow);
  if (_chatSendBtn) {
    ['touchstart', 'pointerdown', 'click'].forEach((evtName) => {
      _chatSendBtn.addEventListener(evtName, (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
        sendCafeChatNow(ev);
      }, { passive: false });
    });
  }

  // ---- 개발자 전용 비밀 프리뷰 (시스템 설정 제목과 ✕ 버튼 사이 빈 곳 7연타 + SHA-256 PIN) ----
  const CFG_PIN_HASH = '3e4b3e87b257749ef3ed15bc0dc23f6f8b3b20a1a730aa5c25d3e3b2b336d843';
  let cfgTapCnt = 0, cfgTapTimer = null;
  const sysTitleEl = $r('sysSettingsSecret');
  if (sysTitleEl) {
    sysTitleEl.addEventListener('click', () => {
      cfgTapCnt++;
      clearTimeout(cfgTapTimer);
      cfgTapTimer = setTimeout(() => { cfgTapCnt = 0; }, 3500);
      if (cfgTapCnt >= 7) {
        cfgTapCnt = 0;
        if ($r('cfgPinInput')) $r('cfgPinInput').value = '';
        if ($r('cfgPinModal')) $r('cfgPinModal').classList.add('show');
        setTimeout(() => { if ($r('cfgPinInput')) $r('cfgPinInput').focus(); }, 60);
      }
    });
  }
  function ensureDevSnapshot() {
    if (!devSnapshot) {
      devSnapshot = {
        rk: JSON.parse(JSON.stringify(rk)),
        seasonProfile: (typeof seasonProfile !== 'undefined') ? JSON.parse(JSON.stringify(seasonProfile)) : null
      };
    }
    window.__devPreviewMode = true;
  }
  function openCfgPanel() {
    const grid = $r('cfgTierGrid');
    if (grid) {
      grid.innerHTML = RK_TIERS.map((t, i) =>
        `<button type="button" class="cfg-tier-btn" data-ti="${i}">${renderTierSvg(i, 28)}<span style="color:${t.col}">${t.n}</span></button>`
      ).join('');
      grid.querySelectorAll('.cfg-tier-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          ensureDevSnapshot();
          const idx = Number(btn.dataset.ti);
          const pts = RK_TIERS[idx].min + (idx === 5 ? 50 : 10);
          rk.pts = pts;
          rk.best = Math.max(rk.best || 0, pts);
          syncRankedRewards();
          syncProfileUI();
          rkUpdateBtn();
          showToast(`${RK_TIERS[idx].n} 티어 프리뷰 적용`, 1400);
        });
      });
    }
    if ($r('cfgPanelModal')) $r('cfgPanelModal').classList.add('show');
  }
  async function verifyCfgPin() {
    const pin = ($r('cfgPinInput').value || '').trim();
    const h = await sha256Hex('yeosu_cfg:' + pin);
    if (h === CFG_PIN_HASH) {
      $r('cfgPinModal').classList.remove('show');
      openCfgPanel();
    } else {
      $r('cfgPinInput').value = '';
      $r('cfgPinModal').classList.remove('show');
    }
  }
  if ($r('btnCfgPinSubmit')) $r('btnCfgPinSubmit').addEventListener('click', verifyCfgPin);
  if ($r('cfgPinInput')) $r('cfgPinInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') verifyCfgPin(); });
  if ($r('btnCloseCfgPin')) $r('btnCloseCfgPin').addEventListener('click', () => $r('cfgPinModal').classList.remove('show'));
  if ($r('btnCloseCfgPanel')) $r('btnCloseCfgPanel').addEventListener('click', () => $r('cfgPanelModal').classList.remove('show'));
  if ($r('btnCloseCfgPanelBottom')) $r('btnCloseCfgPanelBottom').addEventListener('click', () => $r('cfgPanelModal').classList.remove('show'));

  if ($r('btnCfgUnlockAll')) $r('btnCfgUnlockAll').addEventListener('click', () => {
    ensureDevSnapshot();
    if (typeof seasonProfile !== 'undefined') {
      seasonProfile.unlockedTitles = HONOR_TITLES.map(t => t.id);
      seasonProfile.unlockedSkins = RULER_SKINS.map(s => s.id);
      seasonProfile.unlockedRodSkins = ROD_SKINS.map(s => s.id);
      seasonProfile.unlockedFloatSkins = FLOAT_SKINS.map(s => s.id);
      seasonProfile.unlockedReelSkins = REEL_SKINS.map(s => s.id);
    }
    syncProfileUI();
    showToast('전체 스킨·칭호 해금 완료 (프리뷰)', 1600);
  });
  if ($r('btnCfgRestore')) $r('btnCfgRestore').addEventListener('click', () => {
    if (devSnapshot) {
      Object.assign(rk, devSnapshot.rk);
      if (devSnapshot.seasonProfile && typeof seasonProfile !== 'undefined') {
        Object.assign(seasonProfile, devSnapshot.seasonProfile);
      }
      devSnapshot = null;
    }
    window.__devPreviewMode = false;
    syncProfileUI();
    rkUpdateBtn();
    showToast('원래 기록으로 복구되었습니다', 1600);
  });

    syncProfileUI();

  window.__ranked = { R, FR, get rk() { return rk; }, start: rkStart, toArena: rkToArena, setT: (t) => { R.t = t; } };

