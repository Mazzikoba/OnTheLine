/* ON THE LINE · js/05-haptic-gyro-casting.js — 원본 메인 스크립트 1780~2221줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ---------------- 진동 햅틱 매니저 (v65: Android 진동 + iOS 탭틱 우회 + 강도 설정) ---------------- */
  let lastVibTime = 0;
  let lastVibPrio = 0;
  const hapticEnv = {
    backend: 'none',
    iosEl: null,
    iosLastTap: 0
  };
  (function detectHaptic() {
    const ua = navigator.userAgent || '';
    const isIOS = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (typeof navigator.vibrate === 'function' && !isIOS) hapticEnv.backend = 'vibrate';
    else if (isIOS) hapticEnv.backend = 'ios-switch';
    else if (typeof navigator.vibrate === 'function') hapticEnv.backend = 'vibrate';
  })();

  function iosEnsureSwitch() {
    if (hapticEnv.iosEl) return hapticEnv.iosEl;
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;left:-99px;top:-99px;width:1px;height:1px;opacity:0;pointer-events:none;';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.appendChild(input);
    document.body.appendChild(label);
    hapticEnv.iosEl = label;
    return label;
  }
  function iosTap() {
    const now = performance.now();
    if (now - hapticEnv.iosLastTap < 40) return;
    hapticEnv.iosLastTap = now;
    try { iosEnsureSwitch().click(); } catch (e) {}
  }
  // iOS는 강약 조절이 없으므로 패턴의 '켜짐 구간' 시작마다 한 번씩(최대 4회) 탭, 긴 구간은 추가 탭
  function iosPlayPattern(pattern, prio, k) {
    if (k < 0.5 && prio <= 1) return;
    const arr = Array.isArray(pattern) ? pattern : [pattern];
    let t = 0;
    let taps = 0;
    for (let i = 0; i < arr.length && taps < 4; i += 2) {
      const on = arr[i] || 0;
      const gap = arr[i + 1] || 0;
      if (t === 0) iosTap(); else setTimeout(iosTap, t);
      taps++;
      if (on >= 110 && k >= 0.9 && taps < 4) {
        setTimeout(iosTap, t + Math.min(on * 0.55, 90));
        taps++;
      }
      t += on + gap;
    }
  }
  function scaleVibPattern(p, k) {
    if (Array.isArray(p)) return p.map((v, i) => (i % 2 === 0 ? Math.max(4, Math.round(v * k)) : v));
    return Math.max(4, Math.round(p * k));
  }
  function vibrate(pattern, prio = 1, cooldown = 60) {
    if (hapticEnv.backend === 'none') return;
    let k = settings.haptic;
    if (k <= 0) return;
    try {
      if (game.state === 'FIGHTING' || game.state === 'SCOOPING') {
        k *= ((TUNING.tiers[game.fishTier || 0] || {}).vibScale || 1);
        pattern = voicePattern(pattern, ftier().voice);   // v71: 체급별 진동의 결
      }
    } catch (e) {}
    const now = performance.now();
    if (prio < lastVibPrio && now - lastVibTime < 160) return;
    if (prio === lastVibPrio && now - lastVibTime < cooldown) return;
    lastVibTime = now;
    lastVibPrio = prio;
    if (hapticEnv.backend === 'vibrate') {
      try { navigator.vibrate(scaleVibPattern(pattern, k)); } catch (e) {}
    } else {
      iosPlayPattern(pattern, prio, k);
    }
  }

  /* ---------------- 자이로 센서 & 전면 터치-홀드 피크 추적 스윙 캐스팅 ---------------- */
  const gyro = {
    enabled: false,
    manualOff: false,
    listenerAttached: false,
    motionAttached: false,
    receiving: false,
    everReceived: false,
    rawGamma: 0,
    rawBeta: 0,
    prevBeta: null,
    prevBetaTime: 0,
    prevAlpha: null,
    spikeSkipCount: 0,
    zeroGamma: 0,
    zeroBeta: 45,
    norm: 0,
    fallbackTimer: null,
    // 전면 터치-홀드 + 피크(최고 속도) 추적 상태
    holdingCast: false,
    holdPointerId: null,
    holdStartTime: 0,
    holdStartBeta: null,
    swingActive: false,
    swingStartTime: 0,
    peakPitchVel: 0,
    peakBetaVel: 0,
    peakForwardAcc: 0,
    swingTimer: null,
    hookStartBeta: null
  };

  function isGyroActive() {
    return gyro.enabled && !gyro.manualOff && gyro.receiving;
  }

  function syncCastModeUI() {
    if (game.state !== 'IDLE' && game.state !== 'SNAPPED' && game.state !== 'ESCAPED') {
      castDock.style.opacity = '0';
      castCaption.classList.remove('armed');
      return;
    }
    castDock.style.opacity = '1';
    if (isGyroActive()) {
      castCaption.classList.toggle('armed', gyro.holdingCast);
      castCaption.textContent = gyro.holdingCast
        ? '장전됨 · 앞으로 휙 던져 캐스팅!'
        : '화면 아무 곳이나 누른 채 앞으로 스윙 · 캐스팅';
    } else {
      castCaption.classList.remove('armed');
      castCaption.textContent = '↑ 위로 스와이프 · 캐스팅 (12~30m)';
    }
  }

  function startGyroHold(pointerId) {
    failBanner.classList.remove('show');
    gyro.holdingCast = true;
    gyro.holdPointerId = pointerId;
    gyro.holdStartTime = performance.now();
    gyro.holdStartBeta = gyro.rawBeta;
    gyro.swingActive = false;
    gyro.swingStartTime = 0;
    gyro.peakPitchVel = 0;
    gyro.peakBetaVel = 0;
    gyro.peakForwardAcc = 0;
    if (gyro.swingTimer) {
      clearTimeout(gyro.swingTimer);
      gyro.swingTimer = null;
    }
    game.castCharge = 0.48;
    syncCastModeUI();
    vibrate(16, 2, 0);
  }

  function releaseGyroHold() {
    if (!gyro.holdingCast) return;
    // 이미 스윙 가속이 시작된 상태에서 손가락을 떼는 순간이라면 수집된 피크로 즉시 발사!
    if (gyro.swingActive && Math.max(gyro.peakPitchVel, gyro.peakBetaVel) > 90) {
      finalizeGyroPeakSwing();
      return;
    }
    gyro.holdingCast = false;
    gyro.holdPointerId = null;
    gyro.swingActive = false;
    if (gyro.swingTimer) {
      clearTimeout(gyro.swingTimer);
      gyro.swingTimer = null;
    }
    game.castCharge = 0;
    castMeterPill.classList.remove('show');
    syncCastModeUI();
  }

  function computeGyroSwingDistance() {
    // 최고 피치 각속도(deg/s) + beta 전방 낙하 속도 + 전방 가속도(m/s²) 종합
    // 가볍게 툭 던지면 15~18m, 적당히 휘두르면 19~22m, 힘껏 휘두르면 시원하게 23~25m!
    const effectiveVel = Math.max(gyro.peakPitchVel, gyro.peakBetaVel * 1.05);
    const velPower = clamp((effectiveVel - 85) / 215, 0, 1);
    const accPower = clamp((gyro.peakForwardAcc - 2.0) / 10.5, 0, 1);
    const combined = clamp(velPower * 0.72 + accPower * 0.36, 0, 1);
    // 살짝 부드러운 감마 커브로 중간~강한 스윙이 20~25m까지 시원하게 도달하도록 보정
    const curved = Math.pow(combined, 0.84);
    return Number(lerp(MIN_CAST_DIST, MAX_CAST_DIST, curved).toFixed(1));
  }

  function finalizeGyroPeakSwing() {
    if (!gyro.holdingCast) return;
    if (gyro.swingTimer) {
      clearTimeout(gyro.swingTimer);
      gyro.swingTimer = null;
    }
    const dist = computeGyroSwingDistance();
    const aimX = clamp((gyro.norm || 0) * 0.78, -0.78, 0.78);
    gyro.holdingCast = false;
    gyro.holdPointerId = null;
    gyro.swingActive = false;
    castMeterPill.classList.remove('show');
    syncCastModeUI();
    startCast(dist, '자이로', aimX);
  }

  function handleOrientation(e) {
    const now = performance.now();

    if (typeof e.beta === 'number' && Number.isFinite(e.beta)) {
      // [자이로 챔질] 본신(BITE_READY)에서 뒤로 휙 채면 바늘걸림, 대기(WAITING) 중 성급히 채면 헛챔질!
      if ((game.state === 'BITE_READY' || game.state === 'WAITING') && isGyroActive() && gyro.prevBeta !== null) {
        const dtHook = Math.max(0.012, (now - gyro.prevBetaTime) / 1000);
        const backPullVel = (e.beta - gyro.prevBeta) / dtHook;
        const riseFromHit = gyro.hookStartBeta !== null ? (e.beta - gyro.hookStartBeta) : 0;
        if (game.state === 'BITE_READY' && backPullVel > TUNING.hook.biteBackVel / settings.gyroSens && riseFromHit > TUNING.hook.biteRise) {
          triggerHook(clamp(backPullVel / 220, 0.45, 1.0));
        } else if (game.state === 'WAITING' && game.waitElapsed > TUNING.hook.whiffMinWait && backPullVel > TUNING.hook.whiffBackVel / settings.gyroSens && riseFromHit > TUNING.hook.whiffRise) {
          triggerWhiffHook();
        }
      }

      if (gyro.prevBeta !== null && gyro.holdingCast && isGyroActive() && (now - gyro.holdStartTime) > 75) {
        const dtSec = Math.max(0.012, (now - gyro.prevBetaTime) / 1000);
        // 폰을 낚싯대처럼 앞으로 휙 숙여 던질 때 beta가 빠르게 감소함 (양수 = 전방 낙하 속도)
        // 폰을 위로 들 때는 beta가 증가하므로 forwardBetaVel = 0 (오작동 완벽 차단)
        const forwardBetaVel = (gyro.prevBeta - e.beta) / dtSec;
        const dropFromStart = gyro.holdStartBeta !== null ? (gyro.holdStartBeta - e.beta) : 0;

        if (forwardBetaVel > gyro.peakBetaVel) gyro.peakBetaVel = forwardBetaVel;

        if (!gyro.swingActive && forwardBetaVel > TUNING.swing.betaStartVel / settings.gyroSens && dropFromStart > TUNING.swing.betaStartDrop) {
          gyro.swingActive = true;
          gyro.swingStartTime = now;
          castMeterPill.classList.add('show');
          gyro.swingTimer = setTimeout(finalizeGyroPeakSwing, 115);
        } else if (gyro.swingActive) {
          const liveDist = computeGyroSwingDistance();
          updateCastMeterUI(liveDist);
          game.castCharge = clamp(0.45 + (liveDist - MIN_CAST_DIST) / (MAX_CAST_DIST - MIN_CAST_DIST) * 0.55, 0.45, 1);
          // 정점을 찍고 감속이 시작되면 즉시 발사
          if ((now - gyro.swingStartTime) > 60 && forwardBetaVel < gyro.peakBetaVel * 0.52) {
            finalizeGyroPeakSwing();
          }
        }
      }
      gyro.prevBeta = e.beta;
      gyro.prevBetaTime = now;
      gyro.rawBeta = e.beta;
    }

    const hasAlpha = (typeof e.alpha === 'number' && Number.isFinite(e.alpha));
    if (typeof e.gamma === 'number' && Number.isFinite(e.gamma)) {
      const wasReceiving = gyro.receiving;
      gyro.receiving = true;
      gyro.everReceived = true;
      if (gyro.fallbackTimer) {
        clearTimeout(gyro.fallbackTimer);
        gyro.fallbackTimer = null;
      }

      const curBeta = (typeof e.beta === 'number' && Number.isFinite(e.beta)) ? e.beta : gyro.rawBeta;
      // [v70] 좌우 = 폰을 '핸들처럼 돌린 각도' (중력 방향을 화면 평면에 투영해서 계산)
      //  기존 감마 값은 폰을 세울수록 과하게 커지고, 90°를 넘겨 몸 쪽으로 젖히면(대 세우기) 부호가 뒤집혔음.
      //  이 각도는 폰을 세운 정도와 상관없이 실제로 돌린 각도 그대로이고, 왼쪽은 항상 음수.
      gyro.sensorGamma = e.gamma;
      gyro.rawGamma = steerAngleFromOrientation(curBeta, e.gamma);
      gyro.spikeSkipCount = 0;

      if (!wasReceiving && !gyro.manualOff) {
        gyro.enabled = true;
        // 초기 영점은 정상 기울기(|각도| < 45°)일 때만 저장, 아니면 0° 기준
        gyro.zeroGamma = Math.abs(gyro.rawGamma) < 45 ? gyro.rawGamma : 0;
        syncCastModeUI();
      }

      if (gyro.enabled && !gyro.manualOff) {
        const diff = clamp(gyro.rawGamma - gyro.zeroGamma, -45, 45);
        const dead = 2.5;
        if (Math.abs(diff) < dead) {
          gyro.norm = lerp(gyro.norm, 0, 0.45);
        } else {
          const sign = Math.sign(diff);
          const targetNorm = clamp(sign * (Math.abs(diff) - dead) / (TUNING.steer.degForFull / settings.gyroSens), -1, 1);
          gyro.norm = lerp(gyro.norm, targetNorm, 0.48);
        }
        setGyroToggleUI(true, false);
      }
    }
    if (hasAlpha) {
      gyro.prevAlpha = e.alpha;
    }
  }

  function handleDeviceMotion(e) {
    // [자이로 챔질] 본신/예신 상태에서 뒤로 낚아채는 피치 각속도 감지
    if ((game.state === 'BITE_READY' || game.state === 'WAITING') && isGyroActive()) {
      const rot = e.rotationRate;
      const riseFromHit = gyro.hookStartBeta !== null ? (gyro.rawBeta - gyro.hookStartBeta) : 0;
      const backPitchVel = (rot && typeof rot.alpha === 'number' && rot.alpha > 0) ? rot.alpha : 0;
      if (game.state === 'BITE_READY' && backPitchVel > TUNING.hook.biteMotionVel / settings.gyroSens && riseFromHit > TUNING.hook.biteMotionRise) {
        triggerHook(clamp(backPitchVel / 220, 0.45, 1.0));
      } else if (game.state === 'WAITING' && game.waitElapsed > TUNING.hook.whiffMinWait && backPitchVel > TUNING.hook.whiffMotionVel / settings.gyroSens && riseFromHit > TUNING.hook.whiffMotionRise) {
        triggerWhiffHook();
      }
      return;
    }

    if (!gyro.holdingCast || !isGyroActive()) return;

    const now = performance.now();
    if (now - gyro.holdStartTime < 75) return;

    const rot = e.rotationRate;
    const acc = e.acceleration;
    const dropFromStart = gyro.holdStartBeta !== null ? (gyro.holdStartBeta - gyro.rawBeta) : 0;

    // 앞으로 던지는 방향(beta가 줄어들고 있거나 alpha < 0)일 때만 피치 각속도 수집
    let forwardPitchVel = 0;
    if (rot && typeof rot.alpha === 'number') {
      if (rot.alpha < 0) forwardPitchVel = -rot.alpha;
      else if (dropFromStart > 12) forwardPitchVel = rot.alpha; // 일부 안드로이드 부호 반전 기기 보정
    }
    const forwardAcc = acc
      ? Math.hypot(acc.y || 0, acc.z || 0)
      : 0;

    if (forwardPitchVel > gyro.peakPitchVel) gyro.peakPitchVel = forwardPitchVel;
    if (forwardAcc > gyro.peakForwardAcc) gyro.peakForwardAcc = forwardAcc;

    // 1단계: 스윙 시작 감지 시 바로 던지지 않고 ~110ms 피크 추적 윈도우 시작!
    if (!gyro.swingActive && forwardPitchVel > TUNING.swing.motionStartVel / settings.gyroSens && dropFromStart > TUNING.swing.motionStartDrop) {
      gyro.swingActive = true;
      gyro.swingStartTime = now;
      castMeterPill.classList.add('show');
      if (gyro.swingTimer) clearTimeout(gyro.swingTimer);
      gyro.swingTimer = setTimeout(finalizeGyroPeakSwing, 115);
    }

    if (gyro.swingActive) {
      const liveDist = computeGyroSwingDistance();
      updateCastMeterUI(liveDist);
      game.castCharge = clamp(0.45 + (liveDist - MIN_CAST_DIST) / (MAX_CAST_DIST - MIN_CAST_DIST) * 0.55, 0.45, 1);

      // 정점을 찍고 속도가 꺾이는 순간 피크 파워 그대로 캐스팅 발사!
      if ((now - gyro.swingStartTime) > 55 && forwardPitchVel < gyro.peakPitchVel * 0.58) {
        finalizeGyroPeakSwing();
      }
    }
  }

  function attachGyroListener() {
    if (!gyro.listenerAttached) {
      gyro.listenerAttached = true;
      window.addEventListener('deviceorientation', handleOrientation, true);
    }
    if (!gyro.motionAttached) {
      gyro.motionAttached = true;
      window.addEventListener('devicemotion', handleDeviceMotion, true);
    }
  }
  attachGyroListener();

  function setGyroToggleUI(isGyro, animate = false) {
    if (!btnGyro) return;
    btnGyro.classList.toggle('gyro-on', !!isGyro);
    btnGyro.classList.toggle('active', !!isGyro);
    if (animate) {
      btnGyro.classList.remove('anim-touch', 'anim-gyro');
      void btnGyro.offsetWidth;
      btnGyro.classList.add(isGyro ? 'anim-gyro' : 'anim-touch');
    }
  }

  function fallbackToTouchMode(reason = '터치 모드') {
    gyro.enabled = false;
    gyro.norm = 0;
    gyro.holdingCast = false;
    gyro.swingActive = false;
    setGyroToggleUI(false, false);
    syncCastModeUI();
  }

  async function autoDetectAndStartGyro() {
    if (gyro.manualOff) return;
    attachGyroListener();

    if (gyro.receiving) {
      gyro.enabled = true;
      gyro.zeroGamma = Math.abs(gyro.rawGamma) < 45 ? gyro.rawGamma : 0;
      setGyroToggleUI(true, true);
      syncCastModeUI();
      return;
    }

    // v65: 권한 요청은 requestSensorPermission() 한 곳에서 (타이틀 탭 등 사용자 제스처에서 먼저 시도)
    const permState = await requestSensorPermission();
    if (permState !== 'granted') {
      fallbackToTouchMode(permState === 'denied' ? '터치 모드' : '센서 권한 대기');
      return;
    }

    gyro.enabled = true;
    gyro.zeroGamma = Math.abs(gyro.rawGamma) < 45 ? gyro.rawGamma : 0;
    setGyroToggleUI(true, true);

    // [버그 3 수정] 자동 해제 여유 시간을 2500ms로 늘리고, 이미 센서가 확인된 기기에서는 임의 해제 차단
    if (gyro.fallbackTimer) clearTimeout(gyro.fallbackTimer);
    gyro.fallbackTimer = setTimeout(() => {
      if (!gyro.receiving && !gyro.everReceived && !gyro.manualOff) {
        fallbackToTouchMode('센서 미감지 · 터치 모드');
      }
    }, 2500);
  }

  async function toggleGyroManual() {
    ensureAudio();
    if (gyro.enabled && !gyro.manualOff) {
      gyro.manualOff = true;
      gyro.enabled = false;
      gyro.norm = 0;
      gyro.holdingCast = false;
      gyro.swingActive = false;
      if (gyro.fallbackTimer) {
        clearTimeout(gyro.fallbackTimer);
        gyro.fallbackTimer = null;
      }
      setGyroToggleUI(false, true);
      vibrate(14, 1, 0);
      syncCastModeUI();
    } else {
      gyro.manualOff = false;
      gyro.spikeSkipCount = 0;
      if (gyro.everReceived) {
        gyro.receiving = true;
      }
      await autoDetectAndStartGyro();
    }
  }

  btnGyro.addEventListener('click', toggleGyroManual);
  btnSound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    btnSound.textContent = soundEnabled ? '🔊' : '🔇';
    btnSound.classList.toggle('active', soundEnabled);
    if (soundEnabled) ensureAudio();
  });

