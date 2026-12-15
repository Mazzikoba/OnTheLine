/* ON THE LINE · js/13-system-sensors-debug.js — 원본 메인 스크립트 9529~9817줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ================= 확장 블록 ================= */
  const $id = (id) => document.getElementById(id);

  // ---- 토스트
  const toastEl = $id('toast');
  let toastTimer = null;
  function showToast(msg, ms = 2400) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
  }

  // ---- 시간대별 입질 프로필 (게임 밸런스용 설정값: 첫 입질 대기 배율 / 대물 구간 보너스)
  const BITE_PROFILE = {
    yeosu_dawn:        { label: '매우 좋음',     waitMult: 0.80, trophyBias: 0.06 },
    yeosu_clear_day:   { label: '보통',          waitMult: 1.15, trophyBias: 0.00 },
    yeosu_sunset:      { label: '좋음',          waitMult: 0.85, trophyBias: 0.05 },
    yeosu_rough_swell: { label: '거침 · 대물↑', waitMult: 1.25, trophyBias: 0.08 },
    yeosu_night_lamp:  { label: '야간 좋음',     waitMult: 0.95, trophyBias: 0.04 }
  };

  // ---- 장력 연동 연속 진동 (대가 계속 떨리는 느낌)
  let hbLast = 0;
  function updateTensionRumble() {
    if (hapticEnv.backend === 'none' || settings.haptic <= 0) return;
    const tierT = TUNING.tiers[game.fishTier || 0] || TUNING.tiers[0];
    // 50대: 첫 처박기 이후 장력이 높을 때 심장박동 같은 진동
    if (game.fishTier === 3 && game.openEvt && game.openEvt.phase === 'done' &&
        game.tension >= 70 && game.tension < TUNING.fight.dragSlipTension) {
      const nowMs = performance.now();
      if (nowMs - hbLast > 950) { hbLast = nowMs; vibrate([45, 110, 70], 2, 0); }
      return;
    }
    if (game.tension >= TUNING.fight.dragSlipTension) return; // 드랙 슬립은 별도 패턴이 담당
    const R = TUNING.rumble;
    const C = tierT.rumble || R;
    const tNorm = clamp((game.tension - R.startTension) / R.rangeTension, 0, 1);
    const heavy = game.fishState === 'RUN_SIDE' || game.fishState === 'DIVE_3' || game.fishState === 'THRASH';
    const bend = clamp(game.rodLiftLoad || 0, 0, 1);
    const inten = clamp(tNorm * (heavy ? 1.0 : 0.55) + bend * 0.25, 0, 1);
    if (inten < 0.12) return;
    const ios = hapticEnv.backend === 'ios-switch';
    if (ios && inten < 0.45) return;
    const period = lerp(C.periodMax, C.periodMin, inten) * (ios ? 1.8 : 1);
    vibrate(Math.round(lerp(C.onMin, C.onMax, inten)), 1, period);
  }

  // ---- 센서 권한 (사용자 제스처에서 호출) + 보정
  const sensorPerm = { state: 'unknown', inFlight: false, kicked: false, reported: false, insecure: false };
  async function requestSensorPermission() {
    if (sensorPerm.state === 'granted' || sensorPerm.state === 'denied' || sensorPerm.inFlight) return sensorPerm.state;
    const needO = typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function';
    const needM = typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function';
    if (!needO && !needM) { sensorPerm.state = 'granted'; return 'granted'; }
    const isSecure = window.isSecureContext || location.protocol === 'https:' || location.hostname === 'localhost';
    if (!isSecure) { sensorPerm.state = 'denied'; sensorPerm.insecure = true; return 'denied'; }
    sensorPerm.inFlight = true;
    try {
      const jobs = [];
      if (needO) jobs.push(DeviceOrientationEvent.requestPermission());
      if (needM) jobs.push(DeviceMotionEvent.requestPermission().catch(() => 'denied'));
      const res = await Promise.all(jobs);
      sensorPerm.state = (needO && res[0] !== 'granted') ? 'denied' : 'granted';
    } catch (err) {
      sensorPerm.state = 'unknown'; // 제스처가 아니어서 거절된 경우: 다음 터치에서 재시도
    } finally {
      sensorPerm.inFlight = false;
    }
    return sensorPerm.state;
  }

  const calibCard = $id('calibCard');
  const calibTitle = $id('calibTitle');
  const calibSub = $id('calibSub');
  const calibBar = $id('calibBar');
  const calib = { running: false, done: false, token: 0 };
  function medianOf(a) {
    if (!a.length) return 0;
    const b = a.slice().sort((x, y) => x - y);
    return b[Math.floor(b.length / 2)];
  }
  function startCalibration() {
    if (calib.running) return;
    calib.running = true;
    const token = ++calib.token;
    const t0 = performance.now();
    let sampStart = 0;
    const bs = [];
    const gs = [];
    calibTitle.textContent = '📱 자이로 보정';
    calibSub.textContent = '편하게 잡은 자세로 2초만 가만히 들고 계세요';
    calibBar.style.width = '0%';
    calibCard.classList.add('show');
    const finish = (ok) => {
      calib.running = false;
      if (ok) {
        calib.done = true;
        gyro.zeroBeta = medianOf(bs);
        const g = medianOf(gs);
        gyro.zeroGamma = Math.abs(g) < 45 ? g : 0;
        calibTitle.textContent = '✅ 센서 OK · 영점 설정 완료';
        calibSub.textContent = `기준 자세 세움 ${gyro.zeroBeta.toFixed(0)}° · 좌우 ${gyro.zeroGamma.toFixed(0)}°  (파이팅 시작 때 한 번 더 자동 보정)`;
        calibBar.style.width = '100%';
        vibrate([30, 30, 50], 3, 0);
        setTimeout(() => { if (token === calib.token) calibCard.classList.remove('show'); }, 2200);
      } else {
        calibTitle.textContent = '🖐 터치 모드로 진행';
        if (sensorPerm.insecure) calibSub.textContent = 'HTTPS 주소에서만 자이로가 동작해요 (http/file 에서는 터치 모드)';
        else if (sensorPerm.state === 'denied') calibSub.textContent = '센서 권한이 거부됐어요. 설정 > Safari > 모션 및 방향 접근을 허용하세요';
        else calibSub.textContent = '센서가 감지되지 않아 터치로 플레이합니다';
        calibBar.style.width = '0%';
        setTimeout(() => { if (token === calib.token) calibCard.classList.remove('show'); }, 3600);
      }
    };
    const tick = () => {
      if (token !== calib.token) return;
      const now = performance.now();
      if (!gyro.receiving) {
        if (now - t0 > 3000) { finish(false); return; }
        setTimeout(tick, 80);
        return;
      }
      if (!sampStart) sampStart = now;
      bs.push(gyro.rawBeta);
      gs.push(gyro.rawGamma);
      const p = (now - sampStart) / 1800;
      calibBar.style.width = Math.min(100, p * 100).toFixed(0) + '%';
      if (p >= 1) { finish(true); return; }
      setTimeout(tick, 50);
    };
    tick();
  }

  let sensorKickBusy = false;
  function gestureSensorKick() {
    if (sensorKickBusy) return;
    if (sensorPerm.state === 'granted' && sensorPerm.kicked) return;
    if (sensorPerm.state === 'denied' && sensorPerm.reported) return;
    sensorKickBusy = true;
    requestSensorPermission().then(async (st) => {
      sensorKickBusy = false;
      if (st === 'granted') {
        sensorPerm.kicked = true;
        attachGyroListener();
        if (!gyro.manualOff) await autoDetectAndStartGyro();
        if (!calib.done && !calib.running && titleDismissed && !gyro.manualOff) startCalibration();
      } else if (st === 'denied') {
        sensorPerm.reported = true;
        if (titleDismissed) startCalibration(); // 실패 사유를 카드로 안내 (센서 미수신 → 3초 뒤 안내)
      }
    }).catch(() => { sensorKickBusy = false; });
  }
  ['click', 'touchend'].forEach((ev) => {
    window.addEventListener(ev, () => { if (titleDismissed) gestureSensorKick(); }, { capture: true, passive: true });
  });

  // ---- Wake Lock / 백그라운드 처리
  let wakeLock = null;
  async function requestWakeLock() {
    try {
      if (navigator.wakeLock && document.visibilityState === 'visible' && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } catch (e) { wakeLock = null; }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      appHidden = true;
      if (audioCtx && audioCtx.state === 'running') audioCtx.suspend().catch(() => {});
    } else {
      appHidden = false;
      lastTime = performance.now();
      _perfLast = performance.now();
      if (titleDismissed) requestWakeLock();
      if (soundEnabled && audioCtx && audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
    }
  });

  // ---- 적응형 해상도 (프레임이 느리면 단계적으로 해상도를 낮춤)
  const QUALITY_STEPS = [1.0, 0.85, 0.72, 0.6];
  let qStep = 0;
  let perfAvg = 16.7;
  let perfFrames = 0;
  let perfCool = 0;
  let _perfLast = performance.now();
  function perfTick(now) {
    if (appHidden) { _perfLast = now; return; }
    const d = now - _perfLast;
    _perfLast = now;
    if (d <= 0 || d > 250) return;
    perfAvg = perfAvg * 0.94 + d * 0.06;
    perfFrames++;
    const P = TUNING.perf;
    if (perfFrames > P.warmupFrames && perfAvg > P.slowFrameMs && qStep < QUALITY_STEPS.length - 1 && now > perfCool) {
      qStep++;
      qualityScale = QUALITY_STEPS[qStep];
      perfCool = now + P.cooldownMs;
      perfFrames = 0;
      perfAvg = 16.7;
      resize();
      showToast(`성능 최적화: 해상도 ${Math.round(qualityScale * 100)}%로 조정`);
    }
  }

  // ---- 디버그 오버레이
  const dbgEl = $id('dbgOverlay');
  let dbgNext = 0;
  function dbgUpdate(now) {
    if (!settings.debug || !dbgEl) return;
    if (now < dbgNext) return;
    dbgNext = now + 250;
    const lift = gyro.rawBeta - gyro.zeroBeta;
    dbgEl.textContent = [
      `fps ${(1000 / Math.max(1, perfAvg)).toFixed(0)}  ${perfAvg.toFixed(1)}ms  q${Math.round(qualityScale * 100)}%  dpr ${DPR.toFixed(2)}`,
      `haptic ${hapticEnv.backend} x${settings.haptic.toFixed(1)}  sens x${settings.gyroSens.toFixed(2)}`,
      `sensor ${sensorPerm.state} recv ${gyro.receiving ? 'Y' : 'N'} on ${isGyroActive() ? 'Y' : 'N'}`,
      `beta ${gyro.rawBeta.toFixed(0)} steer ${gyro.rawGamma.toFixed(0)} (gamma ${(gyro.sensorGamma || 0).toFixed(0)}) norm ${gyro.norm.toFixed(2)}`,
      `zero b${gyro.zeroBeta.toFixed(0)} steer${gyro.zeroGamma.toFixed(0)}  lift ${lift.toFixed(0)}deg  rod ${game.rodAngle.toFixed(2)}`,
      `peak pitch ${gyro.peakPitchVel.toFixed(0)} beta ${gyro.peakBetaVel.toFixed(0)} acc ${gyro.peakForwardAcc.toFixed(1)}`,
      `state ${game.state} / ${game.fishState || '-'}`,
      `tension ${game.tension.toFixed(0)} dist ${game.distance.toFixed(1)} depth ${game.depthMeters.toFixed(1)}`,
      `fish ${getActiveSpecies().name} ${game.fishSize ? game.fishSize.toFixed(1) : '-'}cm`,
      `theme ${playerGear.themeId}`,
      `tier fight ${game.fishTier == null ? '-' : game.fishTier} bite ${game.biteTier == null ? '-' : game.biteTier} pend ${game.pendingFishSize || '-'}`,
      `evt ${game.openEvt ? game.openEvt.phase : '-'} omen ${game.omen ? (game.omen.active ? ('on s' + game.omen.still.toFixed(1) + ' l' + game.omen.line.toFixed(1) + ' f' + game.omen.flash.toFixed(1)) : (game.omen.done ? 'done' : 'wait')) : '-'} sink ${game.bigSink ? 'Y' : 'N'} duck ${ambDuck.toFixed(2)}`
    ].join('\n');
  }

  // ---- 설정 UI
  function applySettings() {
    document.body.classList.toggle('lefty', !!settings.lefty);
    document.body.classList.toggle('lowfx', !!settings.lowfx);
    document.body.classList.toggle('hud-guide', settings.hudMode === 'guide');
    document.body.classList.toggle('hud-min', settings.hudMode === 'min');
    if (dbgEl) dbgEl.style.display = settings.debug ? 'block' : 'none';
  }
  function syncSettingsMenuUI() {
    const gs = $id('setGyroSens');
    const hp = $id('setHaptic');
    if (!gs || !hp) return;
    gs.value = Math.round(settings.gyroSens * 100);
    hp.value = Math.round(settings.haptic * 100);
    $id('setGyroSensVal').textContent = Math.round(settings.gyroSens * 100) + '%';
    $id('setHapticVal').textContent = settings.haptic <= 0 ? 'OFF' : Math.round(settings.haptic * 100) + '%';
    $id('setLefty').classList.toggle('active', !!settings.lefty);
    $id('setLowfx').classList.toggle('active', !!settings.lowfx);
    [['setHudGuide', 'guide'], ['setHudStd', 'std'], ['setHudMin', 'min']].forEach(([id, mode]) => {
      if ($id(id)) $id(id).classList.toggle('active', settings.hudMode === mode);
    });
    $id('setDebug').classList.toggle('active', !!settings.debug);
    const bp = BITE_PROFILE[playerGear.themeId] || { label: '-', waitMult: 1, trophyBias: 0 };
    const speed = bp.waitMult < 1 ? '입질 빠름' : (bp.waitMult > 1 ? '입질 느림' : '입질 보통');
    $id('menuBiteInfo').textContent = `${bp.label} · ${speed}${bp.trophyBias > 0 ? ' · 대물 확률↑' : ''}`;
    const hb = { vibrate: '진동: 기기 진동 모터 (강도 설정 적용)', 'ios-switch': '진동: iPhone 탭틱 우회 방식 (강약 구분 없음, 기기·iOS에 따라 약할 수 있음)', none: '진동: 이 기기/브라우저는 미지원' }[hapticEnv.backend];
    $id('setHapticBackend').textContent = hb;
  }
  $id('setGyroSens').addEventListener('input', (e) => {
    settings.gyroSens = Number(e.target.value) / 100;
    saveSettings();
    syncSettingsMenuUI();
  });
  $id('setHaptic').addEventListener('input', (e) => {
    settings.haptic = Number(e.target.value) / 100;
    saveSettings();
    syncSettingsMenuUI();
  });
  $id('setHaptic').addEventListener('change', () => vibrate([30, 20, 60], 5, 0));
  [['setHudGuide', 'guide'], ['setHudStd', 'std'], ['setHudMin', 'min']].forEach(([id, mode]) => {
    if (!$id(id)) return;
    $id(id).addEventListener('click', () => { settings.hudMode = mode; saveSettings(); applySettings(); syncSettingsMenuUI(); });
  });
  $id('setLefty').addEventListener('click', () => { settings.lefty = !settings.lefty; saveSettings(); applySettings(); syncSettingsMenuUI(); });
  $id('setLowfx').addEventListener('click', () => {
    settings.lowfx = !settings.lowfx; saveSettings(); applySettings(); resize(); syncSettingsMenuUI();
    showToast(settings.lowfx ? '저사양 모드 ON (해상도·블러 절감)' : '저사양 모드 OFF');
  });
  $id('setDebug').addEventListener('click', () => { settings.debug = !settings.debug; saveSettings(); applySettings(); syncSettingsMenuUI(); });
  $id('btnHapticTest').addEventListener('click', () => {
    vibrate([40, 30, 80, 30, 140], 5, 0);
    showToast(hapticEnv.backend === 'none' ? '이 기기는 진동을 지원하지 않아요' : '진동 테스트');
  });
  $id('btnRecalib').addEventListener('click', () => {
    menuModal.classList.remove('show');
    calib.done = false;
    if (sensorPerm.state === 'granted' || sensorPerm.state === 'unknown') {
      sensorPerm.kicked = false;
      gestureSensorKick();
      if (sensorPerm.state === 'granted') startCalibration();
    } else {
      startCalibration();
    }
  });
  applySettings();
  syncSettingsMenuUI();

