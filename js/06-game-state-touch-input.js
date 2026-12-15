/* ON THE LINE · js/06-game-state-touch-input.js — 원본 메인 스크립트 2222~2877줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ---------------- 게임 상태 ---------------- */
  const game = {
    state: 'IDLE', // IDLE | CASTING | WAITING | BITE_READY | FIGHTING | SCOOPING | LANDED | SNAPPED | ESCAPED
    time: 0,
    shake: 0,
    flashAlpha: 0,
    flashColor: '#ef4444',

    // 캐스팅 · 예신 · 본신 · 헛챔질 상태 (12.0m ~ 30.0m)
    castDistance: 22.0,
    castAimX: 0.06,           // 자유 캐스팅 좌우 조준 좌표 (-0.78 ~ +0.78)
    castProg: 0,
    castCharge: 0,
    landingReady: false,
    bobberDip: 0,
    bobberDipTarget: 0,
    preBitesLeft: 0,
    nextBiteEvent: 0,
    waitElapsed: 0,
    preBiteTension: 0,
    biteFocusZoom: 1.0,
    hookWindow: 0,
    hookElapsed: 0,
    hookQuality: 'normal', // 'deep' | 'normal' | 'shallow'
    whiffProg: 0,
    failBannerTimer: 0,

    // 뜰채 뜨기 애니메이션 상태 (수면 아래에서 위로 퍼 올리는 2단계 시퀀스)
    scoopProg: 0,
    scoopSplashed: false,
    scoopStartX: 0,
    scoopStartY: 0,
    scoopStartHeading: 0,

    // 광폭 3D 카메라 스크롤 & 자이로 미세 수평선 틸트 상태
    cameraPanX: 0,
    prevCameraPanX: 0,
    camTiltRad: 0,
    counterProgress: 0,

    // 시네마틱 슬로우 모션 & 히트스톱 상태
    slowMo: {
      timer: 0,
      hitStopTimer: 0,
      mode: 'dark', // 'dark' (집중 암전) | 'trophy' (특대물 황금 환희)
      breakTextTimer: 0,
      targetScale: 1.0,
      currentScale: 1.0,
      targetZoom: 1.0,
      zoom: 1.0,
      cooldowns: {}
    },

    // 파이팅 상태 (90~100m 랜덤 도주)
    fishSize: 47.5,
    distance: 20.0,
    escapeDist: 95.0,
    warnDist: 85.0,
    maxDistance: 95.0,
    fishStamina: 100,
    tension: 35,
    dangerTime: 0,
    dragSlipping: false,
    counterActive: false,
    counterStrength: 0,
    diveGuardActive: false,
    diveGuardStrength: 0,
    rodLiftNorm: 0,
    prevRodLiftNorm: 0,
    pumpLiftCharge: 0,      // 1단계: 대를 들어 올려 당긴 펌핑 충전량 (0~1)
    pumpReelWindow: 0,      // 2단계: 대를 숙이며 빠른 릴링 보너스 유지 시간(초)
    pumpReelActive: false,  // 현재 ⚡ 펌핑 릴링 발동 여부
    pumpLifting: false,     // 현재 ⬆️ 펌핑 리프트(대 들어 당기기) 중인지
    pumpChargePulse: 0,     // 펌핑 충전 완료 순간 초릿대 링 파동 타이머
    glideReboundPulse: 0,   // 숨 고르기(GLIDE) 전환 시 초릿대 탄성 복원 반동 타이머
    reefShadowAlpha: 0,     // 10m 이내 수중여(암초) 그림자 가시도
    edgePeelingNow: false,  // 화면 끝 경계 돌파 임박 여부
    reelPower: 0,
    reelSpin: 0,
    rodAngle: 0,

    // 1호대 스프링-댐퍼 탄성 물리
    bendPos: 0.08,
    bendVel: 0,
    tipDipPos: 0,
    tipDipVel: 0,
    tipTremor: 0,

    // 수심(m) 물리
    depthMeters: 6.5,
    maxDepthMeters: 8.5,
    depthVel: 0,
    wasDeep: true,
    surfaceNoticeTimer: 0,

    // 인장·추진 벡터 물리
    fishX: 0,
    fishHeading: Math.PI,
    lineAngle: -Math.PI / 2,
    runSide: -1,
    runAngleOffset: 1.08,
    fishCurve: 0,
    fishSwimPhase: 0,
    fishRoll: 0,
    fishFlipY: 1,
    fishFwd3D: { x: 0.90, y: -0.06, z: -0.42 },
    fishRoll3D: -0.18,
    fishSideSign: 1,
    scoopStartFwd3D: { x: 0.86, y: 0.08, z: 0.46 },
    scoopStartRoll3D: -0.54,
    headShake: 0,
    flankFlash: 0,
    lastSurfaceThrash: false,
    nearShoreDiveDone: false,
    thrashSlip: 0,

    fishState: 'RUN_SIDE',
    fishStateTimer: 0,
    runPattern: 'LONG_RUN',   // 'LONG_RUN' | 'FEINT_BURST' | 'ZIGZAG_CUT'
    runPatternElapsed: 0,
    runPatternStep: 0,
    lastStateWasHeavy: false, // 강공격 직후 반드시 약(숨 고르기)으로 교대
    counterHoldAccum: 0,      // 반대 버티기 누적 제압 게이지
    diveGuardAccum: 0,        // 처박기 대 세워 방어 누적 제압 게이지
    staggerNoticeTimer: 0,    // 제압 성공 알림 타이머
    standoffLevel: 0,         // 임계 대치(힘겨루기) 진행도 (0~1)
    breakBurstPulse: 0,       // Break! 성공 시 마디 발광 폭발 펄스
    rodPullDown: 0,           // 물고기 처박기/되치기에 의해 초릿대가 끌려 내려가는 양
    rodHandleLift: 0,         // 손잡이 즉각 치켜세우기 (플레이어 입력 직결)
    rodLiftLoad: 0,           // 들기 부하 차이 (손잡이 - 초릿대 -> 허리 활휨 극대화)
    dragTickTimer: 0,         // 대치 중 드랙 틱-틱 간헐 피드백 타이머
    backlashAccum: 0,         // 강공격 중 무리한 릴링/펌핑 누적
    backlashCooldown: 0,      // 되치기 연속 발동 방지 쿨다운
    divePulseCount: 0,
    divePulseTimer: 0,

    prevWaterEntryX: 0,
    prevWaterEntryY: 0,
    wakeTrail: [],
    waterRipples: [],
    splashParticles: [],
    bubbles: [],
    foamBursts: [],
    oceanDrifters: []
  };

  function initOceanParticles() {}

  function playSlowMoBassDrop() {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.42);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  function playTrophyCinemaResonance() {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    // 묵직한 저음 공명(Sub-bass) + 맑은 수면 잔향 (게임 팡파르 0%)
    const sub = ac.createOscillator();
    const subGain = ac.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(76, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.62);
    subGain.gain.setValueAtTime(0.20, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);
    sub.connect(subGain);
    subGain.connect(ac.destination);
    sub.start(now);
    sub.stop(now + 0.70);
  }

  function triggerSlowMo(key, duration = 0.75, scale = 0.20, zoomTarget = 1.08, cooldownSec = 8.0, mode = 'dark') {
    const nowSec = performance.now() * 0.001;
    const lastUsed = game.slowMo.cooldowns[key] || -999;
    if (nowSec - lastUsed < cooldownSec) return;
    game.slowMo.cooldowns[key] = nowSec;
    game.slowMo.mode = mode;
    game.slowMo.timer = Math.max(game.slowMo.timer, duration);
    game.slowMo.targetScale = Math.min(game.slowMo.targetScale, scale);
    // 즉각 감속(Instant Snap): 발동 프레임에 즉시 저배속으로 뚝 떨어져 확실한 체감 제공
    game.slowMo.currentScale = Math.min(game.slowMo.currentScale, scale);
    game.slowMo.targetZoom = Math.max(game.slowMo.targetZoom, zoomTarget);
    if (mode === 'trophy') {
      playTrophyCinemaResonance();
    } else {
      playSlowMoBassDrop();
    }
  }

  function triggerHitStop(duration = 0.07) {
    game.slowMo.hitStopTimer = Math.max(game.slowMo.hitStopTimer, duration);
  }

  function resetSlowMo() {
    game.slowMo.timer = 0;
    game.slowMo.hitStopTimer = 0;
    game.slowMo.mode = 'dark';
    game.slowMo.breakTextTimer = 0;
    game.slowMo.targetScale = 1.0;
    game.slowMo.currentScale = 1.0;
    game.slowMo.targetZoom = 1.0;
    game.slowMo.zoom = 1.0;
    game.slowMo.cooldowns = {};
    slowmoVignette.style.opacity = '0';
    cinemaBarTop.classList.remove('show');
    cinemaBarBottom.classList.remove('show');
    breakOverlay.classList.remove('show');
    edgeGlowLeft.style.opacity = '0';
    edgeGlowRight.style.opacity = '0';
  }

  btnOceanTheme.addEventListener('click', () => {
    ensureAudio();
    const curIdx = OCEAN_THEME_ORDER.indexOf(playerGear.themeId);
    const nextId = OCEAN_THEME_ORDER[(curIdx + 1) % OCEAN_THEME_ORDER.length];
    applyOceanTheme(nextId);
    vibrate(18, 2, 0);
    playTone(340, 0.08, 'sine', 0.04, 460);
  });

  /* ---------------- 터치 스와이프 캐스팅 & 파이팅 입력 ---------------- */
  const castDrag = {
    active: false,
    id: null,
    startX: 0,
    curX: 0,
    startY: 0,
    curY: 0,
    lastY: 0,
    lastTime: 0,
    peakVel: 0,
    previewDist: 20.0,
    previewAimX: 0.06
  };

  // 터치 전용 아래 당기기 챔질 드래그 상태
  const hookDrag = {
    active: false,
    id: null,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    peakDownVel: 0
  };

  const pointer = {
    active: false,
    id: null,
    startX: 0,
    startY: 0,
    curX: 0,
    curY: 0,
    touchSteer: 0,
    touchLift: 0
  };

  function calcCastPreviewDist(dy, velPxPerSec) {
    const distRatio = clamp((dy - 20) / 215, 0, 1);
    const speedRatio = clamp((velPxPerSec - 260) / 1350, 0, 1);
    const power = clamp(distRatio * 0.68 + speedRatio * 0.42, 0, 1);
    return Number(lerp(MIN_CAST_DIST, MAX_CAST_DIST, power).toFixed(1));
  }

  function calcCastPreviewAimX(startX, curX) {
    // 터치 시작 위치(화면 좌우) + 스와이프 꺾기(dx)를 자연스럽게 합산해 적정 범위(-0.78 ~ +0.78) 자유 조준
    const baseNorm = clamp(((startX / Math.max(1, W)) - 0.5) * 1.15, -0.52, 0.52);
    const swipeDelta = clamp(((curX - startX) / Math.max(1, W * 0.48)) * 0.85, -0.68, 0.68);
    return clamp(baseNorm + swipeDelta, -0.78, 0.78);
  }

  function updateCastMeterUI(dist) {
    castMeterDist.textContent = `${dist.toFixed(1)}m`;
    const isPerfect = dist >= 25.0;
    const isTrophy = dist >= 22.0;
    castMeterTag.textContent = isPerfect ? '★ 장타 대물권' : (isTrophy ? '장타 대물권' : (dist >= 18.0 ? '표준 주력권' : '발앞 공략권'));
    castMeterTag.className = 'cast-meter-tag' + (isTrophy ? ' trophy' : '');
  }

  function onPointerDown(e) {
    if (window.__inLobby || performance.now() < (window.__castGuardUntil || 0)) return;
    if (e.target !== canvas) return;
    ensureAudio();

    // [터치 아래 당기기 챔질 전용] 본신(BITE_READY) 또는 대기(WAITING) 중 아래로 휙 당겨 챔질!
    if (game.state === 'BITE_READY' || game.state === 'WAITING') {
      if (!isGyroActive()) {
        hookDrag.active = true;
        hookDrag.id = e.pointerId;
        hookDrag.startY = e.clientY;
        hookDrag.lastY = e.clientY;
        hookDrag.lastTime = performance.now();
        hookDrag.peakDownVel = 0;
      }
      return;
    }

    if (game.state === 'IDLE' || game.state === 'SNAPPED' || game.state === 'ESCAPED') {
      if (isGyroActive()) {
        startGyroHold(e.pointerId);
        return;
      }

      failBanner.classList.remove('show');
      castDrag.active = true;
      castDrag.id = e.pointerId;
      castDrag.startX = e.clientX;
      castDrag.curX = e.clientX;
      castDrag.startY = e.clientY;
      castDrag.curY = e.clientY;
      castDrag.lastY = e.clientY;
      castDrag.lastTime = performance.now();
      castDrag.peakVel = 0;
      castDrag.previewDist = MIN_CAST_DIST;
      castDrag.previewAimX = calcCastPreviewAimX(e.clientX, e.clientX);
      castMeterPill.classList.add('show');
      updateCastMeterUI(MIN_CAST_DIST);
      return;
    }

    if (game.state !== 'FIGHTING') return;

    if (game.landingReady) {
      startScoopNet();
      return;
    }

    pointer.active = true;
    pointer.id = e.pointerId;
    pointer.startX = e.clientX;
    pointer.startY = e.clientY;
    pointer.curX = e.clientX;
    pointer.curY = e.clientY;
    pointer.touchLift = 0;
    game.reelPower = 0.14;
  }

  function onPointerMove(e) {
    if (hookDrag.active && e.pointerId === hookDrag.id) {
      const now = performance.now();
      const dtSec = Math.max(0.008, (now - hookDrag.lastTime) / 1000);
      const stepDown = e.clientY - hookDrag.lastY; // 아래로 당길수록 양수
      const instDownVel = stepDown / dtSec;
      if (instDownVel > hookDrag.peakDownVel) hookDrag.peakDownVel = instDownVel;

      hookDrag.lastY = e.clientY;
      hookDrag.lastTime = now;

      const totalDown = e.clientY - hookDrag.startY;
      if (totalDown >= 38 || (totalDown >= 22 && hookDrag.peakDownVel >= 420)) {
        const pullPower = clamp((hookDrag.peakDownVel - 220) / 850 + totalDown / 160, 0.45, 1.0);
        hookDrag.active = false;
        hookDrag.id = null;
        if (game.state === 'BITE_READY') {
          triggerHook(pullPower);
        } else if (game.state === 'WAITING') {
          triggerWhiffHook();
        }
      }
      return;
    }

    if (castDrag.active && e.pointerId === castDrag.id) {
      const now = performance.now();
      const dtSec = Math.max(0.008, (now - castDrag.lastTime) / 1000);
      const stepDy = castDrag.lastY - e.clientY;
      const instVel = stepDy / dtSec;
      if (instVel > castDrag.peakVel) castDrag.peakVel = instVel;

      castDrag.curX = e.clientX;
      castDrag.curY = e.clientY;
      castDrag.lastY = e.clientY;
      castDrag.lastTime = now;

      const totalDy = Math.max(0, castDrag.startY - castDrag.curY);
      castDrag.previewDist = calcCastPreviewDist(totalDy, castDrag.peakVel);
      castDrag.previewAimX = calcCastPreviewAimX(castDrag.startX, castDrag.curX);
      game.castCharge = clamp(totalDy / 170, 0, 1);
      updateCastMeterUI(castDrag.previewDist);
      return;
    }

    if (!pointer.active || e.pointerId !== pointer.id) return;
    pointer.curX = e.clientX;
    pointer.curY = e.clientY;

    // 직관 터치 드래그 ( 감도 25% 상향):
    // - 위로 드래그(dy >= 6): 릴 감기 (56px에서 최대 출력, 기존 76px 대비 25% 단축)
    // - 아래로 드래그(dy <= -6): 낚싯대 힘껏 들어 당기기 (-48px에서 최대 당김)
    // - 좌/우 드래그(dx): 반대 버티기
    const dy = pointer.startY - pointer.curY;
    const dx = pointer.curX - pointer.startX;

    if (dy >= 6) {
      const rNorm = clamp((dy - 6) / 50, 0, 1);
      game.reelPower = clamp(0.22 + Math.pow(rNorm, 0.88) * 0.78, 0.22, 1);
      pointer.touchLift = 0;
    } else if (dy <= -6) {
      game.reelPower = 0;
      pointer.touchLift = clamp((-dy - 6) / 42, 0.18, 1);
    } else {
      game.reelPower = 0.16;
      pointer.touchLift = 0;
    }
    pointer.touchSteer = clamp(dx / 78, -1, 1);
  }

  function onPointerUp(e) {
    if (hookDrag.active && e.pointerId === hookDrag.id) {
      hookDrag.active = false;
      hookDrag.id = null;
      return;
    }

    if (gyro.holdingCast && e.pointerId === gyro.holdPointerId) {
      releaseGyroHold();
      return;
    }

    if (castDrag.active && e.pointerId === castDrag.id) {
      const totalDy = castDrag.startY - castDrag.curY;
      const finalDist = castDrag.previewDist;
      const finalAimX = castDrag.previewAimX;
      castDrag.active = false;
      castDrag.id = null;
      game.castCharge = 0;
      castMeterPill.classList.remove('show');

      if (totalDy >= 32 || castDrag.peakVel >= 320) {
        startCast(finalDist, '스와이프', finalAimX);
      }
      return;
    }

    if (e.pointerId !== pointer.id) return;
    pointer.active = false;
    pointer.id = null;
    game.reelPower = 0;
    pointer.touchSteer = 0;
    pointer.touchLift = 0;
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);

  /* ---------------- 파티클 & 수면 발악 이펙트 ---------------- */
  function spawnSplash(x, y, count = 6, power = 1) {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * (0.08 + Math.random() * 0.84);
      const spd = (48 + Math.random() * 125) * power;
      game.splashParticles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y + (Math.random() - 0.5) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.28 + Math.random() * 0.34,
        maxLife: 0.62,
        size: 1.8 + Math.random() * 3.0
      });
    }
  }

  function spawnFoamBurst(x, y, scale = 1) {
    for (let i = 0; i < 4; i++) {
      game.foamBursts.push({
        x: x + (Math.random() - 0.5) * 26 * scale,
        y: y + (Math.random() - 0.5) * 12 * scale,
        rx: (8 + Math.random() * 12) * scale,
        ry: (3 + Math.random() * 5) * scale,
        life: 0.42 + Math.random() * 0.25,
        maxLife: 0.67
      });
    }
  }

  function spawnRipple(x, y, maxR = 28, alpha = 0.48) {
    game.waterRipples.push({
      x, y,
      r: 3,
      maxR,
      life: 0.65,
      maxLife: 0.65,
      alpha
    });
  }

  function spawnBubble(x, y, scale = 1, surfaceY = H * HORIZON_RATIO) {
    game.bubbles.push({
      x: x + (Math.random() - 0.5) * 20 * scale,
      y: y + (Math.random() - 0.5) * 12 * scale,
      surfaceY,
      vx: (Math.random() - 0.5) * 16,
      vy: -(24 + Math.random() * 32),
      r: (1.5 + Math.random() * 2.5) * clamp(scale, 0.55, 1.35),
      life: 0.65 + Math.random() * 0.55,
      maxLife: 1.2
    });
  }

  /* ---------------- 연속 3D 역수 원근 매핑 (0~100m 전 구간 깊이감 · 소실점 수렴) ---------------- */
  function distanceToPerspectiveT(dist) {
    const d = clamp(dist, 0, MAX_VIEW_DIST);
    // 카메라 높이 기반 실제 3D 원근 공식: y ~ 1 / (d + k)
    const k = 11.5;
    const invMax = 1.0 / k;
    const invMin = 1.0 / (MAX_VIEW_DIST + k);
    return clamp((1.0 / (d + k) - invMin) / (invMax - invMin), 0, 1);
  }

  function getSurfacePosAtDistance(dist, normX = 0) {
    const horizonY = H * HORIZON_RATIO;
    const nearY = H * 0.77;
    const persp = distanceToPerspectiveT(dist);
    const y = lerp(horizonY + 7, nearY, persp);
    // 멀어질수록 중앙 소실점으로 자연스럽게 수렴 (근경 0.52 -> 원경 100m 0.18)
    const relX = normX - (game.cameraPanX || 0);
    // 광각 줌아웃(camZoom): 좌우 간격과 크기를 함께 줄여 더 넓은 바다가 화면에 들어옴
    const zoomK = 1 - (game.camZoom || 0);
    const spread = lerp(W * 0.18, W * 0.52, persp) * zoomK;
    const x = W * 0.50 + relX * spread;
    const scale = lerp(0.16, 1.24, persp) * zoomK;
    const distNorm = clamp(dist / MAX_VIEW_DIST, 0, 1);
    return { x, y, scale, persp, distNorm };
  }

  function getWaterEntryPos() {
    return getSurfacePosAtDistance(game.distance, game.fishX);
  }

  function getSubmergedFishPos(surf) {
    const s = surf || getWaterEntryPos();
    const depthNorm = clamp(game.depthMeters / game.maxDepthMeters, 0, 1);
    const depthPx = game.depthMeters * lerp(9.5, 22.0, s.persp);
    const refractX = Math.cos(game.fishHeading) * depthPx * 0.14;
    const x = clamp(s.x + refractX, -W * 0.55, W * 1.55);
    const y = clamp(s.y + depthPx, s.y, H * 0.91);
    const depthScale = lerp(1.02, 0.74, depthNorm);
    return {
      x,
      y,
      scale: s.scale * depthScale,
      persp: s.persp,
      depthNorm,
      depthPx
    };
  }

  /* ---------------- 1호대 초릿대 끝점 계산 (수면 입수점과 접선 일치) ---------------- */
  /* 실제 대 치수(미터) ↔ 화면 곡선(베지어 t) 매핑.
     1인칭 원근: 대 끝에서 d(m) 떨어진 점의 화면상 곡선 위치 = ln(1+k(d-d0)) / ln(1+k(L-d0)).
     손에 가까운 부분은 길게, 멀리 있는 초릿대 쪽은 촘촘하게 보임 */
  function makeRodMapper(p0, p1, p2, p3, spec) {
    const N = 240;
    const ts = new Float32Array(N + 1), ss = new Float32Array(N + 1);
    const xs = new Float32Array(N + 1), ys = new Float32Array(N + 1);
    xs[0] = p0.x; ys[0] = p0.y;
    let total = 0;
    for (let i = 1; i <= N; i++) {
      const pt = cubicPt(p0, p1, p2, p3, i / N);
      total += Math.hypot(pt.x - xs[i - 1], pt.y - ys[i - 1]);
      ts[i] = i / N; ss[i] = total; xs[i] = pt.x; ys[i] = pt.y;
    }
    const L = spec.lengthM, d0 = spec.viewStartM, k = spec.perspK;
    const den = Math.log(1 + k * (L - d0));
    const sigma = (d) => d <= d0 ? 0 : clamp(Math.log(1 + k * (d - d0)) / den, 0, 1);
    const depth = (d) => 1 + k * Math.max(0, d - d0);
    // 실제 거리 d(m)에 해당하는 곡선 위 구간(lo~hi)과 보간 비율 — 이진 탐색
    const seg = (d) => {
      const target = sigma(d) * total;
      let lo = 0, hi = N;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ss[m] < target) lo = m; else hi = m; }
      const span = ss[hi] - ss[lo];
      return { lo, hi, k: span > 0 ? clamp((target - ss[lo]) / span, 0, 1) : 0 };
    };
    const tAt = (d) => { const g = seg(d); return lerp(ts[g.lo], ts[g.hi], g.k); };
    // 실제 거리 d(m) 지점의 화면 좌표·접선(단위벡터)·베지어 t
    const pointAt = (d) => {
      const g = seg(d);
      const tx0 = xs[g.hi] - xs[g.lo], ty0 = ys[g.hi] - ys[g.lo];
      const tl = Math.max(0.001, Math.hypot(tx0, ty0));
      return { x: lerp(xs[g.lo], xs[g.hi], g.k), y: lerp(ys[g.lo], ys[g.hi], g.k), tx: tx0 / tl, ty: ty0 / tl, t: lerp(ts[g.lo], ts[g.hi], g.k) };
    };
    const dAt = (t) => {
      const f = clamp(t, 0, 1) * N, i = Math.min(N - 1, Math.floor(f));
      const s = lerp(ss[i], ss[i + 1], f - i);
      const sg = total > 0 ? s / total : 0;
      return d0 + (Math.exp(sg * den) - 1) / k;
    };
    // 화면 두께 배율: 화면 맨 아래(d0) 지점의 블랭크 두께가 약 14px이 되도록 (손 쪽 그립이 릴과 실제 비율)
    const wScale = 14 / lerp(spec.buttDiaMm, spec.tipDiaMm, d0 / L);
    return { sigma, depth, tAt, dAt, pointAt, total, wScale };
  }

  function computeRodGeometry(angleNorm, bendPos, tipDipPos, tremor, targetPt, isFighting) {
    const tipLiftNorm = isFighting ? clamp(game.rodLiftNorm || 0, 0, 1) : 0;
    const handleLift = isFighting ? clamp(game.rodHandleLift || tipLiftNorm, 0, 1) : 0;
    const liftLoad = isFighting ? clamp(game.rodLiftLoad || 0, 0, 1) : 0;
    const b = clamp(bendPos, -0.35, 1.48);
    const td = clamp(tipDipPos, -0.35, 1.48);

    // 손잡이(p0): 타이틀 진입 시 아래에서 스르륵 올라오며, 파이팅 입력에 즉각 반응
    const entryEaseRod = 1 - Math.pow(1 - clamp(entryProg, 0, 1), 3);
    const entryRodOffsetY = titleDismissed ? lerp(138, 0, entryEaseRod) : 138;
    const spotBobY = getActiveSpot().bobAmp ? Math.sin(game.time * 1.45) * getActiveSpot().bobAmp * 0.55 : 0;
    const p0 = {
      x: W * 0.78 + angleNorm * (W * 0.11) + handleLift * 14,
      y: H + 24 - handleLift * 76 + spotBobY
    };

    const tipVibX = Math.sin(game.time * 60) * tremor * 4.8;
    const tipVibY = Math.cos(game.time * 54) * tremor * 4.2;
    const chargeBack = (!isFighting && game.castCharge > 0) ? game.castCharge : 0;

    // [활휨 힘싸움 연출] 물고기가 저항/대치 중일 때는 초릿대 끝(p3)이 물고기 쪽으로 강하게 붙들리고,
    // 중간 허리(p1, p2)가 플레이어가 당기는 쪽으로 활처럼 깊게 휘어짐!
    const isTugOfWar = isFighting && (game.fishState !== 'GLIDE' && game.fishState !== 'TIRED');
    const offScreenPull = isFighting ? clamp((Math.abs(game.fishX) - CAM_DEADZONE) / 1.0, 0, 1) : 0;
    const fishAnchorBlend = isTugOfWar
      ? lerp(0.34, 0.62, clamp(game.tension / 100, 0, 1)) + offScreenPull * 0.14
      : 0.24;
    const rodLeadSpan = isTugOfWar ? W * 0.14 : W * 0.26;
    // 물고기가 화면 밖으로 치고 나가면 초릿대가 그쪽 가장자리로 한껏 꺾임
    const clampedTargetX = targetPt ? clamp(targetPt.x, -W * 0.18, W * 1.18) : W * 0.50;

    const rawTipX = isFighting
      ? lerp(W * 0.52, clampedTargetX, clamp(fishAnchorBlend, 0, 0.78)) + angleNorm * rodLeadSpan
      : W * 0.56 + angleNorm * (W * 0.16) + chargeBack * 46;

    // 처박기(DIVE_3) 방어 미흡 또는 물고기 펄스/되치기 시 초릿대 끝(p3)이 수면 쪽으로 묵직하게 끌려 내려감!
    const isDiveUnprotected = isFighting && game.fishState === 'DIVE_3' && !game.diveGuardActive;
    const divePlungeY = isDiveUnprotected ? (H * 0.065) : 0;
    const pullDownY = isFighting ? clamp(game.rodPullDown || 0, 0, 0.75) * (H * 0.115) : 0;
    const glideLiftY = isFighting ? (game.glideReboundPulse || 0) * (H * 0.032) : 0;

    const rawTipY = isFighting
      ? lerp(H * 0.24, H * 0.38, clamp(b, 0, 1.18)) + td * (H * 0.052) + divePlungeY + pullDownY - tipLiftNorm * (H * 0.135) - glideLiftY
      : lerp(H * 0.20, H * 0.33, clamp(b, 0, 1)) + td * (H * 0.04) - chargeBack * 38;

    const maxAllowedTipY = targetPt ? Math.min(H * 0.44, targetPt.y - 64) : H * 0.42;
    const p3 = {
      x: clamp(rawTipX + tipVibX, W * 0.03, W * 0.97),
      y: clamp(rawTipY + tipVibY, H * 0.06, Math.max(H * 0.17, maxAllowedTipY))
    };

    const dx = (targetPt ? targetPt.x : W * 0.45) - p3.x;
    const dy = (targetPt ? targetPt.y : H * 0.65) - p3.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;

    // 횡장력 차이 + 반대 버티기 제압 누적(counterProgress)에 따라 허리가 깊은 포물선으로 활처럼 휘어짐!
    const counterBowMult = 1.0 + (isFighting ? (game.counterProgress || 0) * 0.36 : 0);
    const bowArcShift = isFighting ? angleNorm * (W * (isTugOfWar ? 0.14 : 0.06)) * counterBowMult : 0;
    const tangentLen = isFighting ? lerp(88, 148, clamp(b, 0, 1.15)) : 75;
    // 들기 부하(liftLoad = 손잡이 - 초릿대)만큼 허리(p1, p2)가 위쪽·바깥쪽으로 둥글게 솟아오르는 1호대 활휨!
    const archBoostY = isFighting ? liftLoad * (H * 0.085) : 0;
    const archBoostX = isFighting ? liftLoad * (W * 0.045) : 0;
    const stiffnessLift = isFighting ? lerp(34, 6, clamp(b, 0, 1)) + handleLift * 48 + archBoostY * 0.65 : 55;
    const p2 = {
      x: clamp(p3.x - ux * tangentLen + angleNorm * 22 + bowArcShift * 0.72 + archBoostX * 0.6 + chargeBack * 32, W * 0.05, W * 0.95),
      y: Math.min(p3.y - 10, p3.y - uy * tangentLen - stiffnessLift)
    };

    const p1 = {
      x: clamp(lerp(p0.x, p2.x, 0.36) + W * 0.03 + angleNorm * 20 + bowArcShift * 0.48 + archBoostX + chargeBack * 20, W * 0.07, W * 0.95),
      y: lerp(H * 0.50, H * 0.22, clamp(b, 0, 1.1)) - handleLift * 76 - archBoostY + Math.abs(angleNorm) * 16
    };

    let outP2 = p2, outP3 = p3;
    if (isFighting) {
      // 초릿대가 꼭짓점에서 손잡이 쪽으로 되접히는 '∧' 꺾임 방지
      const fx = antiFoldRod(p0, p1, p2, p3);
      outP2 = fx.p2;
      outP3 = fx.p3;
    }

    // 타이틀 진입 시 p0~p3 전체를 평행 이동해 릴 접선 각도 떨림 원천 차단
    if (entryRodOffsetY > 0.01) {
      p0.y += entryRodOffsetY;
      p1.y += entryRodOffsetY;
      outP2 = { x: outP2.x, y: outP2.y + entryRodOffsetY };
      outP3 = { x: outP3.x, y: outP3.y + entryRodOffsetY };
    }

    const tipX = outP3.x;
    const tipY = outP3.y;

    return { p0, p1, p2: outP2, p3: outP3, tipX, tipY };
  }

