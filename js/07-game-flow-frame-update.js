/* ON THE LINE · js/07-game-flow-frame-update.js — 원본 메인 스크립트 2878~3605줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ---------------- 게임 흐름 제어 ---------------- */
  function startCast(targetDist = 22.0, methodLabel = '', targetAimX = null) {
    if (window.__inLobby || performance.now() < (window.__castGuardUntil || 0)) return;
    ensureAudio();
    autoDetectAndStartGyro();
    resultModal.classList.remove('show');
    failBanner.classList.remove('show');
    hitOverlay.classList.remove('show');
    if (deepHookOverlay) deepHookOverlay.classList.remove('show');
    landingOverlay.classList.remove('show');
    game.landingReady = false;
    biteVignette.style.opacity = '0';
    dangerVignette.style.opacity = '0';
    distBox.classList.remove('escape-warn', 'counter-ok');

    game.castDistance = clamp(Number(targetDist.toFixed(1)), MIN_CAST_DIST, MAX_CAST_DIST);
    game.castAimX = (typeof targetAimX === 'number' && Number.isFinite(targetAimX))
      ? clamp(targetAimX, -0.78, 0.78)
      : clamp((Math.random() - 0.5) * 0.55, -0.78, 0.78);
    game.distance = game.castDistance;
    game.state = 'CASTING';
    game.castProg = 0;
    game.castCharge = 0;
    game.bobberDip = 0;
    game.bobberDipTarget = 0;
    game.preBiteTension = 0;
    game.biteFocusZoom = 1.0;
    game.bendVel = -3.4;
    game.tipDipVel = -4.2;
    game.wakeTrail = [];
    game.waterRipples = [];
    game.bubbles = [];
    game.foamBursts = [];

    syncCastModeUI();
    centerHud.style.opacity = '1';
    if (typeof setRivalBarFightMode === 'function') setRivalBarFightMode(true);
    tensionGaugeBox.style.opacity = '0';
    reelGaugeBox.style.opacity = '0';

    const isTrophyZone = game.castDistance >= 22.0;
    distVal.textContent = `${game.castDistance.toFixed(1)}m`;
    depthVal.textContent = isTrophyZone ? '장타 대물권' : (game.castDistance >= 18.0 ? '표준 주력권' : '발앞 공략권');
    depthVal.className = 'depth-pill' + (isTrophyZone ? ' diving' : ' shallow');

    vibrate(22, 2, 0);
    playCastWhoosh(game.castDistance);
  }

  function enterWaiting(isInitialEntry = false) {
    const landing = getSurfacePosAtDistance(game.castDistance, game.castAimX);
    game.state = 'WAITING';
    game.waitElapsed = 0;
    game.preBiteTension = 0;
    gyro.hookStartBeta = gyro.rawBeta;
    prepareBite(); // 입질 시작 시 고기 크기·등급 결정 → 등급별 예신/본신

    // 담백한 자연 착수 연출 (글자/스파클 이펙트 완전 제거)
    playTone(185, 0.16, 'triangle', 0.065, 92);
    spawnSplash(landing.x, landing.y, isInitialEntry ? 10 : 7, 1.05);
    spawnRipple(landing.x, landing.y, 34, 0.56);
    if (isInitialEntry) vibrate(18, 2, 0);
  }

  // [노-텍스트 직관 헛챔질] 예신/대기 중 성급히 채면 저항 없이 1호대가 붕 솟고 구멍찌가 수면 위로 퐁! 튀어 오름
  function triggerWhiffHook() {
    if (game.state !== 'WAITING') return;
    if (game.bigSink) {
      // 대물이 끝까지 가져가기 전에 성급히 채면: 헛챔질 대신 얕게 걸림 (바늘 빠짐 위험↑)
      game.bigSink = null;
      game.state = 'BITE_READY';
      game.hookElapsed = 9;
      triggerHook(0.6);
      return;
    }
    game.state = 'WHIFF';
    game.whiffProg = 0;
    game.preBiteTension = 0;
    biteVignette.style.opacity = '0';
    game.bendVel = -8.5;
    game.tipDipVel = -10.0;
    const landing = getSurfacePosAtDistance(game.castDistance, game.castAimX);
    spawnSplash(landing.x, landing.y, 6, 0.72);
    spawnRipple(landing.x, landing.y, 24, 0.45);
    playWhiffWhoosh();
    vibrate(14, 2, 0);
  }

  let deepHookTimer = null;
  function showDeepHookBanner() {
    if (!deepHookOverlay) return;
    deepHookOverlay.classList.remove('show');
    void deepHookOverlay.offsetWidth;
    deepHookOverlay.classList.add('show');
    if (deepHookTimer) clearTimeout(deepHookTimer);
    deepHookTimer = setTimeout(() => {
      deepHookOverlay.classList.remove('show');
      deepHookTimer = null;
    }, 980);
  }

  function triggerHook(pullPower = 0.8) {
    if (game.state !== 'BITE_READY') return;
    hitOverlay.classList.remove('show');
    biteVignette.style.opacity = '0';
    if (gyro.receiving) { gyro.zeroGamma = Math.abs(gyro.rawGamma) < 45 ? gyro.rawGamma : 0; gyro.zeroBeta = gyro.rawBeta; }

    // 타이밍별 바늘걸림 판정: 스윗스팟(0.12s ~ 0.85s) = 깊게 박힘('deep'), 늦거나 약함 = 얕게 걸림('shallow')
    const el = game.hookElapsed;
    const quality = (el >= 0.12 && el <= 0.85 && pullPower >= 0.48) ? 'deep' : 'shallow';
    playHookWhoosh(pullPower);
    startFighting(false, game.castDistance, quality);
    if (quality === 'deep' && game.fishTier !== 3) {
      showDeepHookBanner();
      playTone(740, 0.13, 'triangle', 0.065, 1180);
      vibrate(28, 3, 0);
    }
  }

  function startFighting(instant = false, startDist = 22.0, hookQuality = 'normal') {
    ensureAudio();
    autoDetectAndStartGyro();
    resultModal.classList.remove('show');
    failBanner.classList.remove('show');
    hitOverlay.classList.remove('show');
    landingOverlay.classList.remove('show');
    biteVignette.style.opacity = '0';
    game.hookQuality = hookQuality;
    game.landingReady = false;
    dangerVignette.style.opacity = '0';
    distBox.classList.remove('escape-warn', 'counter-ok');
    if (gyro.receiving) { gyro.zeroGamma = Math.abs(gyro.rawGamma) < 45 ? gyro.rawGamma : 0; gyro.zeroBeta = gyro.rawBeta; }

    game.state = 'FIGHTING';
    game.castDistance = clamp(startDist, MIN_CAST_DIST, MAX_CAST_DIST);
    game.distance = game.castDistance;
    const _gBF = window.RPG_GEAR ? window.RPG_GEAR.getBonuses() : null;
    game.escapeDist = Number(((ESCAPE_DIST_MIN + Math.random() * (ESCAPE_DIST_MAX - ESCAPE_DIST_MIN)) * (1 + (_gBF ? _gBF.lineEscape / 100 : 0))).toFixed(1));
    game._legLineSaveUsed = false; game._legLineSaveRem = 0; game._legFirstThrashDone = false; game._legBreakerUntil = 0; game._legCounterUntil = 0;
    game.warnDist = game.escapeDist - WARN_DIST_OFFSET;
    game.maxDistance = game.escapeDist;

    const sp = getActiveSpecies();
    const isTrophyZone = game.castDistance >= 22.0;
    game.fishSize = (!instant && game.pendingFishSize) ? game.pendingFishSize : rollFishSize(game.castDistance);
    game.pendingFishSize = 0;
    game.fishTier = fishTierOf(game.fishSize);
    game.depthMeters = isTrophyZone
      ? Number((6.6 + Math.random() * 1.8).toFixed(1))
      : Number((4.8 + Math.random() * 1.6).toFixed(1));

    // 1분(60~80초) 이상 묵직한 힘싸움을 위한 체급별 체력 설계 (+ 스윗스팟 챔질 시 초반 체력 차감 보너스)
    // v71: 체급별 체력 — 잔챙이 10~15초 · 30대 20~30초 · 40대 40~50초 · 50대 60~80초 목표
    const FT0 = ftier(), tierLo = [20, 30, 40, 50][game.fishTier || 0];
    const baseStam = lerp(FT0.stam[0], FT0.stam[1], clamp((game.fishSize - tierLo) / 10, 0, 1));
    game.fishStamina = Math.round(hookQuality === 'deep' ? baseStam * 0.90 : baseStam);
    game.runPattern = 'LONG_RUN';
    game.runPatternElapsed = 0;
    game.runPatternStep = 0;
    game.lastStateWasHeavy = true;
    game.counterHoldAccum = 0;
    game.diveGuardAccum = 0;
    game.staggerNoticeTimer = 0;
    game.standoffLevel = 0;
    game.breakBurstPulse = 0;
    game.rodPullDown = 0;
    game.rodHandleLift = 0;
    game.rodLiftLoad = 0;
    game.dragTickTimer = 0;
    game.backlashAccum = 0;
    game.backlashCooldown = 0;
    game.tension = 50;
    game.dangerTime = 0;
    game.dragSlipping = false;
    game.counterActive = false;
    game.counterStrength = 0;
    game.diveGuardActive = false;
    game.diveGuardStrength = 0;
    game.rodLiftNorm = 0;
    game.prevRodLiftNorm = 0;
    game.pumpLiftCharge = 0;
    game.pumpReelWindow = 0;
    game.pumpReelActive = false;
    game.pumpLifting = false;
    game.pumpChargePulse = 0;
    game.glideReboundPulse = 0;
    game.reefShadowAlpha = 0;
    game.edgePeelingNow = false;
    game.reelPower = 0;
    game.rodAngle = 0;
    game.depthVel = 0;
    game.wasDeep = true;
    game.surfaceNoticeTimer = 0;

    game.bendPos = 0.72;
    game.bendVel = 4.4;
    game.tipDipPos = 0.38;
    game.tipDipVel = 5.6;
    game.tipTremor = 1.25;
    game.headShake = 1.0;

    const initDir = Math.random() < 0.5 ? -1 : 1;
    game.runSide = initDir;
    game.runAngleOffset = 1.05 + Math.random() * 0.25;
    game.fishX = instant ? (initDir * 0.16) : clamp((game.castAimX || 0) + initDir * 0.08, -0.82, 0.82);

    const surf = getWaterEntryPos();
    const fp = getSubmergedFishPos(surf);
    const rodGeo = computeRodGeometry(0, game.bendPos, game.tipDipPos, 0, surf, true);
    game.lineAngle = Math.atan2(rodGeo.tipY - fp.y, rodGeo.tipX - fp.x);
    const awayAngle = wrapAngle(game.lineAngle + Math.PI);
    game.fishHeading = wrapAngle(awayAngle + game.runSide * game.runAngleOffset);
    game.fishCurve = 0;
    game.fishRoll = 0.45;
    game.fishFlipY = initDir >= 0 ? 1 : -1;
    game.fishSideSign = initDir;
    game.fishFwd3D = { x: initDir * 0.90, y: -0.06, z: -0.42 };
    game.fishRoll3D = -initDir * 0.18;
    game.flankFlash = 1.0;
    game.lastSurfaceThrash = false;
    game.nearShoreDiveDone = false;
    game.thrashSlip = 0;

    game.fishState = 'RUN_SIDE';
    game.fishStateTimer = hookQuality === 'shallow' ? 2.15 : 1.85;
    game.shake = hookQuality === 'deep' ? 14 : (hookQuality === 'shallow' ? 7 : 11);
    game.flashColor = '#38bdf8';
    game.flashAlpha = hookQuality === 'deep' ? 0.20 : 0.10;
    game.wakeTrail = [];
    game.waterRipples = [];
    game.bubbles = [];
    game.foamBursts = [];
    game.prevWaterEntryX = surf.x;
    game.prevWaterEntryY = surf.y;
    game.cameraPanX = 0;
    game.prevCameraPanX = 0;
    game.camTiltRad = 0;
    game.counterProgress = 0;
    game.biteFocusZoom = 1.0;
    resetSlowMo();
    if (game.fishTier === 3) {
      // [50대] 히트 파열음 없이 '정지된 무게'로 시작 (setupOpenEvt에서 연출)
      game.bendPos = 0.92;
      game.bendVel = 1.6;
      game.tipDipVel = 2.4;
    } else if (hookQuality === 'deep' || hookQuality === 'normal') {
      // [스윗스팟 챔질 히트스톱] 0.09초 묵직한 멈춤 -> 초릿대 바닥까지 깊게 처박힘 + 리얼 드랙 파열음!
      triggerHitStop(hookQuality === 'deep' ? 0.09 : 0.07);
      game.bendPos = 0.86;
      game.bendVel = 5.6;
      game.tipDipVel = 7.2;
      triggerDragBurst(0.32, 0.92);
      playDragScreech(0.88);
      vibrate(hookQuality === 'deep' ? [110, 28, 210] : [95, 25, 185], 4, 0);
      playTone(115, 0.26, 'sine', 0.12, 54);
    } else {
      // [얕은 바늘걸림] 히트스톱 없이 가볍게 걸림 -> 초반에 거세게 째고 나감
      game.bendPos = 0.56;
      game.bendVel = 2.6;
      triggerDragBurst(0.18, 0.65);
      vibrate(55, 3, 0);
      playTone(145, 0.18, 'sine', 0.07, 78);
    }
    if (game.fishTier !== 3) {
      spawnSplash(surf.x, surf.y, hookQuality === 'deep' ? 18 : 11, hookQuality === 'deep' ? 1.45 : 1.15);
      spawnRipple(surf.x, surf.y, 46, 0.72);
    }

    syncCastModeUI();
    centerHud.style.opacity = '1';
    if (typeof setRivalBarFightMode === 'function') setRivalBarFightMode(true);
    tensionGaugeBox.style.opacity = '1';
    reelGaugeBox.style.opacity = '1';
    panCompass.style.opacity = '1';
    setupOpenEvt();
  }

  /* ---------------- 리얼한 뜰채 뜨기 시퀀스 시작 ----------------
     실제 갯바위 뜰채 사용법:
     1) 물고기 앞쪽 수면 아래(깊이 +55px)로 뜰채를 먼저 집어넣고
     2) 물고기 아래쪽에서 위로 부드럽게 훑어 올려 그물 안에 담은 뒤
     3) 물보라를 일으키며 수면 위로 들어 올림 (물고기를 뚫고 지나가는 문제 완전 해결!)
  ------------------------------------------------------------------ */
  function startScoopNet() {
    if (game.state !== 'FIGHTING') return;
    ensureAudio();
    const surf = getWaterEntryPos();
    const fp = getSubmergedFishPos(surf);
    const sp = getActiveSpecies();
    const sizeVisScale = getFishVisScale(game.fishSize);
    const bodyLen = sp.baseBodyLen * sizeVisScale * fp.scale;

    // 3D 모델의 입(0,0,0) -> 몸통 중심(0.42, 0, 0) 투영 오프셋으로 정확한 그물 안착 중심 계산
    const mouthX = fp.x;
    const mouthY = Math.max(surf.y + 4, fp.y);
    const bodyOff = projectFishBodyCenterOffset(game.fishFwd3D, game.fishRoll3D, bodyLen);
    const bodyCX = clamp(mouthX + bodyOff.dx, W * 0.14, W * 0.86);
    const bodyCY = clamp(mouthY + bodyOff.dy, H * 0.56, H * 0.82);

    game.state = 'SCOOPING';
    game.scoopProg = 0;
    game.scoopSplashed = false;
    game.scoopStartX = bodyCX;
    game.scoopStartY = bodyCY;
    game.scoopStartScale = fp.scale;
    game.scoopStartHeading = game.fishHeading;
    game.scoopStartFwd3D = { x: game.fishFwd3D.x, y: game.fishFwd3D.y, z: game.fishFwd3D.z };
    game.scoopStartRoll3D = game.fishRoll3D;
    game.scoopFromLeft = bodyCX <= W * 0.58; // 좌/우 진입 방향 자동 결정

    pointer.active = false;
    game.reelPower = 0;
    game.landingReady = false;
    landingOverlay.classList.remove('show');
    dangerVignette.style.opacity = '0';
    playTone(340, 0.22, 'sine', 0.07, 560);
    vibrate([40, 30, 80], 4, 0);
  }

  landingOverlay.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    startScoopNet();
  });
  btnQuickFight.addEventListener('click', () => startFighting(true, 24.0));
  btnRetry.addEventListener('click', () => {
    if (window.RPG_GEAR && typeof window.RPG_GEAR.collectPendingSale === 'function') {
      window.RPG_GEAR.collectPendingSale();
    }
    resultModal.classList.remove('show');
    game.state = 'IDLE';
    centerHud.style.opacity = '0';
    if (typeof setRivalBarFightMode === 'function') setRivalBarFightMode(false);
    syncCastModeUI();
  });

  function completeLanding() {
    game.state = 'LANDED';
    dangerVignette.style.opacity = '0';
    distBox.classList.remove('counter-ok', 'escape-warn');
    game.landingReady = false;
    landingOverlay.classList.remove('show');
    resetSlowMo();
    panCompass.style.opacity = '0';
    centerHud.style.opacity = '0';
    tensionGaugeBox.style.opacity = '0';
    reelGaugeBox.style.opacity = '0';

    const sp = getActiveSpecies();
    const weight = Number(((game.fishSize / 10) ** 3 * sp.weightCoeff).toFixed(2));
    saveCreelRecord(game.fishSize, weight, game.castDistance);
    if (window.__rankedCatch) window.__rankedCatch({ cm: game.fishSize, spot: getActiveSpot().id, theme: getActiveTheme().id, rod: getActiveRod().id });
    if (typeof onSeasonCatch === 'function' && sp.id === 'gamsungdom') onSeasonCatch(game.fishSize, weight);

    const isTrophy = game.fishSize >= sp.trophyCm;
    resultBadge.textContent = isTrophy ? sp.trophyTitle : sp.regionTitle;
    resultBadge.className = 'result-top-tag' + (isTrophy ? ' trophy' : '');
    resultSize.textContent = `${game.fishSize.toFixed(1)} cm`;
    if (game.fishSize >= 50) revealSizeCountUp(game.fishSize);
    resultWeight.textContent = `📏 ${weight.toFixed(2)} kg · ${game.castDistance.toFixed(1)}m 랜딩`;
    const _isRkLive = (typeof window.__isRankedFishing === 'function' && window.__isRankedFishing());
    const _appraisal = (window.RPG_GEAR && typeof window.RPG_GEAR.appraiseCatch === 'function')
      ? window.RPG_GEAR.appraiseCatch(game.fishSize, game.hookQuality === 'deep')
      : null;
    if (_isRkLive) {
      if (_appraisal && window.RPG_GEAR) window.RPG_GEAR.collectAppraisal(_appraisal, true);
      const crNote = _appraisal ? ` · +${_appraisal.totalCr} CR` : '';
      showToast(`🎣 ${game.fishSize.toFixed(1)}cm 어창 적재!${crNote}`, 1450);
      setTimeout(() => {
        if (game.state === 'LANDED') {
          game.state = 'IDLE';
          centerHud.style.opacity = '0';
          if (typeof setRivalBarFightMode === 'function') setRivalBarFightMode(false);
          syncCastModeUI();
        }
      }, 360);
    } else {
      window.__rulerOpenTime = (typeof game !== 'undefined' ? game.time : 0);
      if (_appraisal && window.RPG_GEAR) window.RPG_GEAR.renderMerchant(_appraisal);
      resultModal.classList.add('show');
    }

    vibrate([80, 40, 80, 40, 220], 5, 0);
    playTone(523, 0.14, 'triangle', 0.09);
    setTimeout(() => playTone(659, 0.14, 'triangle', 0.09), 120);
    setTimeout(() => playTone(784, 0.3, 'triangle', 0.1), 240);
  }

  function failFight(newState, titleText, subText) {
    if (typeof onSeasonFail === 'function') onSeasonFail(newState);
    game.state = newState;
    dangerVignette.style.opacity = '0';
    distBox.classList.remove('counter-ok', 'escape-warn');
    game.bendVel = -7.5;
    game.tipDipVel = -9.0;
    game.shake = 16;
    game.flashColor = '#ef4444';
    game.flashAlpha = 0.42;
    resetSlowMo();
    panCompass.style.opacity = '0';
    centerHud.style.opacity = '0';
    tensionGaugeBox.style.opacity = '0';
    reelGaugeBox.style.opacity = '0';
    game.landingReady = false;
    landingOverlay.classList.remove('show');
    hitOverlay.classList.remove('show');

    failTitle.textContent = titleText;
    failSub.textContent = subText;
    failBanner.classList.add('show');
    game.failBannerTimer = 3.0;

    syncCastModeUI();

    vibrate(380, 5, 0);
    playTone(300, 0.35, 'sawtooth', 0.12, 65);
  }

  /* ---------------- 1호대 스프링-댐퍼 탄성 업데이트 ---------------- */
  function updateRodSpring(dt, targetBend, targetTipDip) {
    const rodSpec = getActiveRod();
    const accMain = (targetBend - game.bendPos) * rodSpec.kMain - game.bendVel * rodSpec.dMain;
    game.bendVel += accMain * dt;
    game.bendPos = clamp(game.bendPos + game.bendVel * dt, -0.35, 1.42);

    const accTip = (targetTipDip - game.tipDipPos) * rodSpec.kTip - game.tipDipVel * rodSpec.dTip;
    game.tipDipVel += accTip * dt;
    game.tipDipPos = clamp(game.tipDipPos + game.tipDipVel * dt, -0.35, 1.45);
  }

  /* ---------------- 프레임 업데이트 ---------------- */
  let lastTime = performance.now();
  function update(now) {
    if (window.__arenaOpen || document.hidden) { lastTime = now; requestAnimationFrame(update); return; }   // v77: 투기장 중엔 낚시 화면 정지
    perfTick(now);
    tutorialTick(now);
    const rawDt = clamp((now - lastTime) / 1000, 0.001, 0.05);
    lastTime = now;
    updateEvtGlobal(rawDt);

    // [v62] 타이틀 → 인게임 부드러운 카메라·낚싯대 진입 보간
    if (entryActive && entryProg < 1) {
      entryProg = Math.min(1, entryProg + rawDt / 0.92);
    }

    // [히트스톱 + 시네마틱 슬로우 모션 타임스케일 & 줌인]
    const sm = game.slowMo;
    let timeScaleNow = 1.0;
    if (sm.hitStopTimer > 0) {
      sm.hitStopTimer = Math.max(0, sm.hitStopTimer - rawDt);
      timeScaleNow = 0.04;
      sm.zoom = lerp(sm.zoom, 1.04, rawDt * 24);
    } else if (sm.timer > 0) {
      sm.timer = Math.max(0, sm.timer - rawDt);
      // 발동 중에는 저배속을 즉각 유지하고, 줌인은 빠르게 조임
      sm.currentScale = lerp(sm.currentScale, sm.targetScale, rawDt * 26);
      sm.zoom = lerp(sm.zoom, sm.targetZoom, rawDt * 14);
      timeScaleNow = sm.currentScale;
      if (sm.timer <= 0) {
        sm.targetScale = 1.0;
        sm.targetZoom = 1.0;
      }
    } else {
      sm.currentScale = lerp(sm.currentScale, 1.0, rawDt * 5.2);
      sm.zoom = lerp(sm.zoom, 1.0, rawDt * 5.2);
      timeScaleNow = sm.currentScale;
    }
    const slowVis = clamp((1.0 - sm.currentScale) / 0.80, 0, 1);
    const showCinemaBars = (sm.mode === 'trophy' && slowVis > 0.14);
    cinemaBarTop.classList.toggle('show', showCinemaBars);
    cinemaBarBottom.classList.toggle('show', showCinemaBars);
    if (sm.mode === 'trophy') {
      // 특대물 시네마틱: 촌스러운 노란빛 대신 절제된 얇은 암전 포커스 + 블랙 레터박스
      slowmoVignette.style.opacity = (slowVis * 0.45).toFixed(3);
    } else {
      slowmoVignette.style.opacity = (slowVis * 0.92).toFixed(3);
    }

    // 예신·본신 집중 줌인 + [v57] 파이팅 중 대를 힘껏 치켜세울 때 미세 줌인(최대 1.038x)
    const fightLiftZoom = (game.state === 'FIGHTING')
      ? (1.0 + clamp(game.rodHandleLift || 0, 0, 1) * 0.024 + clamp(game.rodLiftLoad || 0, 0, 1) * 0.016)
      : 1.0;
    let targetBiteZoom = game.state === 'BITE_READY'
      ? 1.05
      : (game.state === 'WAITING' ? lerp(1.0, 1.032, clamp(game.preBiteTension, 0, 1)) : fightLiftZoom);
    const evZoom = evtZoomTarget();
    if (evZoom > 0) targetBiteZoom = evZoom;
    game.biteFocusZoom = lerp(game.biteFocusZoom, targetBiteZoom, rawDt * (evZoom > 0 ? 1.6 : 5.2));
    if (sm.breakTextTimer > 0) {
      sm.breakTextTimer = Math.max(0, sm.breakTextTimer - rawDt);
      if (sm.breakTextTimer <= 0) breakOverlay.classList.remove('show');
    }

    const dt = rawDt * timeScaleNow;
    game.time += dt;

    // [낚싯대 중심 데드존 카메라 스크롤]
    // 화면 안(±0.85)에서는 카메라 완전 고정 -> 기준점 유지!
    // 화면 밖으로 넘어갈 때만 초과분의 35%만 묵직하게 패닝하여 물고기가 옆 화면으로 넘어가고 낚싯대가 한껏 꺾임
    game.prevCameraPanX = game.cameraPanX;
    if (game.state === 'FIGHTING') {
      const absX = Math.abs(game.fishX);
      let targetPan = 0;
      if (absX > CAM_DEADZONE) {
        const excess = absX - CAM_DEADZONE;
        targetPan = Math.sign(game.fishX) * clamp(excess * 0.48, 0, MAX_CAM_PAN);
      }
      game.cameraPanX = lerp(game.cameraPanX, targetPan, rawDt * 1.35);
    } else if (game.state === 'SCOOPING') {
      // 뜰채 뜨기 중에는 현재 시점 유지
    } else {
      game.cameraPanX = lerp(game.cameraPanX, 0, rawDt * 3.0);
    }
    // [미세 카메라 수평선 틸트 ±2.5°] 자이로 반대 버티기·기울임에 맞춰 갯바위 몸 젖힘 몰입감 연출
    const targetCamTilt = game.state === 'FIGHTING'
      ? clamp(-game.rodAngle * (game.counterActive ? 0.044 : 0.026), -0.044, 0.044)
      : 0;
    game.camTiltRad = lerp(game.camTiltRad || 0, targetCamTilt, rawDt * 5.5);
    const camDeltaPx = -(game.cameraPanX - game.prevCameraPanX) * W * 0.48;
    if (Math.abs(camDeltaPx) > 0.01) {
      for (let i = 0; i < game.splashParticles.length; i++) game.splashParticles[i].x += camDeltaPx;
      for (let i = 0; i < game.foamBursts.length; i++) game.foamBursts[i].x += camDeltaPx;
      for (let i = 0; i < game.waterRipples.length; i++) game.waterRipples[i].x += camDeltaPx;
      for (let i = 0; i < game.wakeTrail.length; i++) game.wakeTrail[i].x += camDeltaPx;
      for (let i = 0; i < game.bubbles.length; i++) game.bubbles[i].x += camDeltaPx;
      game.prevWaterEntryX += camDeltaPx;
    }

    if (game.shake > 0) game.shake = Math.max(0, game.shake - dt * 32);
    if (game.flashAlpha > 0) game.flashAlpha = Math.max(0, game.flashAlpha - dt * 1.5);
    if (game.tipTremor > 0) game.tipTremor = Math.max(0, game.tipTremor - dt * 2.8);
    if (game.flankFlash > 0) game.flankFlash = Math.max(0, game.flankFlash - dt * 2.4);
    if (game.surfaceNoticeTimer > 0) game.surfaceNoticeTimer = Math.max(0, game.surfaceNoticeTimer - dt);
    if (game.staggerNoticeTimer > 0) game.staggerNoticeTimer = Math.max(0, game.staggerNoticeTimer - dt);
    if (game.pumpChargePulse > 0) game.pumpChargePulse = Math.max(0, game.pumpChargePulse - dt * 2.2);
    if (game.glideReboundPulse > 0) game.glideReboundPulse = Math.max(0, game.glideReboundPulse - dt * 1.8);

    if (game.failBannerTimer > 0) {
      game.failBannerTimer -= dt;
      if (game.failBannerTimer <= 0) failBanner.classList.remove('show');
    }

    for (let i = game.splashParticles.length - 1; i >= 0; i--) {
      const p = game.splashParticles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 290 * dt;
      if (p.life <= 0) game.splashParticles.splice(i, 1);
    }

    for (let i = game.foamBursts.length - 1; i >= 0; i--) {
      const f = game.foamBursts[i];
      f.life -= dt;
      f.rx += 22 * dt;
      f.ry += 8 * dt;
      if (f.life <= 0) game.foamBursts.splice(i, 1);
    }

    for (let i = game.waterRipples.length - 1; i >= 0; i--) {
      const rp = game.waterRipples[i];
      rp.life -= dt;
      const prog = 1 - clamp(rp.life / rp.maxLife, 0, 1);
      rp.r = lerp(3, rp.maxR, prog);
      if (rp.life <= 0) game.waterRipples.splice(i, 1);
    }

    for (let i = game.wakeTrail.length - 1; i >= 0; i--) {
      const wk = game.wakeTrail[i];
      wk.life -= dt;
      wk.spread += wk.expandSpeed * dt;
      if (wk.life <= 0) game.wakeTrail.splice(i, 1);
    }

    for (let i = game.bubbles.length - 1; i >= 0; i--) {
      const b = game.bubbles[i];
      b.life -= dt;
      b.x += b.vx * dt + Math.sin(game.time * 9 + i) * 7 * dt;
      b.y += b.vy * dt;
      if (b.y <= b.surfaceY) {
        if (Math.random() < 0.35) spawnRipple(b.x, b.surfaceY, 12, 0.35);
        game.bubbles.splice(i, 1);
      } else if (b.life <= 0) {
        game.bubbles.splice(i, 1);
      }
    }

    const landing = getSurfacePosAtDistance(game.castDistance, game.castAimX);

    if (game.state === 'CASTING') {
      game.castProg += dt * 1.75;
      updateRodSpring(dt, 0.28 * Math.sin(game.castProg * Math.PI), 0.18);
      if (game.castProg >= 1) {
        game.castProg = 1;
        enterWaiting(true);
      }
    } else if (game.state === 'WAITING') {
      game.waitElapsed += dt;
      const tp = game.bp || TUNING.tiers[0];
      if (game.bigSink) {
        updateBigSink(dt, landing);
      } else {
        game.nextBiteEvent -= dt;
        // 예신 시 수중 초입부로 빨려 들어갔다가 부력으로 복원 (등급이 클수록 느리고 깊게, 오래 머묾)
        if (game.preHoldTimer > 0) {
          game.preHoldTimer -= dt;
        } else {
          game.bobberDipTarget = lerp(game.bobberDipTarget || 0, 0, dt * 3.8 * tp.preRise);
        }
        game.bobberDip = lerp(game.bobberDip, game.bobberDipTarget, dt * tp.preSink);
        if (game.preHoldTimer <= 0) game.preBiteTension = Math.max(0, game.preBiteTension - dt * 0.32);
        biteVignette.style.opacity = (game.preBiteTension * (tp.heavy ? 0.62 : 0.42)).toFixed(3);
        const _omL = game.omen ? (game.omen.line || 0) : 0;
        updateRodSpring(dt, 0.12 + game.preBiteTension * (tp.heavy ? 0.16 : 0.08) + _omL * 0.10, clamp(game.bobberDip / 26, 0, tp.heavy ? 0.9 : 0.55) + _omL * 0.30);
        updateOmen(dt, landing);

        if (game.nextBiteEvent <= 0) {
          if (game.preBitesLeft > 0) {
            game.preBitesLeft--;
            const isFinalPre = (game.preBitesLeft === 0);
            game.bobberDipTarget = isFinalPre ? tp.preDip : tp.preDip * 0.6;
            game.preHoldTimer = isFinalPre ? tp.preHold : 0;
            game.preBiteTension = isFinalPre ? 1.0 : 0.65;
            game.tipDipVel += (isFinalPre ? 4.2 : 2.4) * (tp.heavy ? 1.7 : 1.0);
            // 마지막 예신 뒤 숨죽이는 정적 후 본신 (대물은 찌가 다시 떠오를 때까지 기다림)
            game.nextBiteEvent = isFinalPre
              ? (tp.preHold + (game.biteTier === 3 ? 1.4 + Math.random() * 0.5 : 0.55 + Math.random() * 0.50))
              : (0.75 + Math.random() * 0.75);
            vibrate(isFinalPre ? tp.preVib : tp.preVibSmall, 2, 90);
            if (isFinalPre && tp.heavy) {
              playTone(118, 0.42, 'sine', 0.085, 64);
              spawnRipple(landing.x, landing.y, 44, 0.66);
              spawnRipple(landing.x, landing.y, 30, 0.5);
              spawnBubble(landing.x, landing.y + 10, 0.9, landing.y);
            } else {
              playTone(isFinalPre ? 190 : 230, 0.065, 'sine', 0.045, 140);
              spawnSplash(landing.x, landing.y, isFinalPre ? 5 : 3, 0.55);
              spawnRipple(landing.x, landing.y, isFinalPre ? 28 : 20, 0.54);
              if (isFinalPre) spawnBubble(landing.x, landing.y + 8, 0.8, landing.y);
            }
          } else if (game.biteTier === 3 && !tutorialAssist()) {
            startBigSink(landing);
          } else {
            enterBiteReady(landing);
          }
        }
      }
    } else if (game.state === 'BITE_READY') {
      game.hookElapsed += dt;
      game.hookWindow -= dt;
      // 초입부(0~0.45초)는 물속으로 선명하게 잠겨 내려가는 모습 -> 이후 깊게 끌려 내려감
      const sinkRamp = clamp(game.hookElapsed / (game.biteSinkSec || 0.55), 0, 1);
      const targetDip = game.biteTier === 3
        ? 62 + Math.sin(game.time * 9) * 2.0
        : lerp(19, 34, sinkRamp) + Math.sin(game.time * 26) * 2.6;
      game.bobberDip = lerp(game.bobberDip, targetDip, dt * 8.5);
      if (Math.random() < dt * 6.5) {
        spawnBubble(landing.x + (Math.random() - 0.5) * 6, landing.y + game.bobberDip * 0.7, 0.65, landing.y);
      }
      const pulseVig = 0.62 + 0.18 * Math.sin(game.time * 14);
      biteVignette.style.opacity = pulseVig.toFixed(3);
      if (Math.random() < dt * 4.5) {
        spawnRipple(landing.x, landing.y, 34, 0.52);
      }
      updateRodSpring(dt, 0.64, 0.88 + Math.sin(game.time * 28) * 0.12);
      if (game.hookWindow <= 0) {
        hitOverlay.classList.remove('show');
        biteVignette.style.opacity = '0';
        enterWaiting(false);
      }
    } else if (game.state === 'WHIFF') {
      // [헛챔질 모션] 빈 채비가 수면 위로 퐁 튕겨 날아오른 뒤 조용히 IDLE 대기 복귀 (멘트 0%)
      game.whiffProg += dt * 1.85;
      updateRodSpring(dt, -0.22 * Math.sin(clamp(game.whiffProg, 0, 1) * Math.PI), -0.28);
      if (game.whiffProg >= 1.0) {
        game.state = 'IDLE';
        centerHud.style.opacity = '0';
        syncCastModeUI();
      }
    } else if (game.state === 'FIGHTING') {
      updateFighting(dt);
    } else if (game.state === 'SCOOPING') {
      // 3단계 리얼 뜰채 뜨기 시퀀스:
      // [0.00 ~ 0.38] 뜰채를 수면 아래(물고기 밑)로 집어넣기
      // [0.38 ~ 0.68] 아래에서 위로 훑어 올려 그물 안에 감성돔을 담기
      // [0.68 ~ 1.00] 물보라를 일으키며 수면 위로 퍼 올리기
      game.scoopProg += dt * 0.95;
      game.fishSwimPhase += 26 * dt;
      updateRodSpring(dt, lerp(0.55, 0.18, game.scoopProg), lerp(0.35, 0.08, game.scoopProg));

      if (game.scoopProg >= 0.60 && !game.scoopSplashed) {
        game.scoopSplashed = true;
        const sp = getActiveSpecies();
        const isTrophyCatch = game.fishSize >= sp.trophyCm;
        const surf = getWaterEntryPos();
        if (isTrophyCatch) {
          // [5짜 대물 시네마틱 필름 연출] 블랙 레터박스 + 0.25x 짧은 슬로우 + 1.06x 줌 + 순백색 물보라 + 은빛 비늘 림
          triggerSlowMo('scoop_climax', 0.78, 0.25, 1.06, 0.0, 'trophy');
          game.flankFlash = 1.0;
          spawnSplash(surf.x, surf.y, 26, 1.48);
          spawnFoamBurst(surf.x, surf.y, 1.38);
          spawnRipple(surf.x, surf.y, 62, 0.86);
          vibrate([55, 75, 110], 4, 0);
        } else {
          // 일반 씨알은 슬로우 모션 없이 경쾌하게 건져 올림
          spawnSplash(surf.x, surf.y, 18, 1.35);
          spawnFoamBurst(surf.x, surf.y, 1.30);
          spawnRipple(surf.x, surf.y, 52, 0.80);
          vibrate([55, 30, 95], 4, 0);
        }
        playWaterThrash(1.0);
      }
      if (game.scoopProg >= 1.0) {
        completeLanding();
      }
    } else {
      const chargeBend = -game.castCharge * 0.28;
      updateRodSpring(dt, 0.08 + chargeBend, 0.05 + chargeBend);
    }

    updateRealAudioMixer(rawDt);
    dbgUpdate(now);
    draw();
    if (resultModal.classList.contains('show')) {
      drawRulerWithLivingFish();
    }
    requestAnimationFrame(update);
  }

