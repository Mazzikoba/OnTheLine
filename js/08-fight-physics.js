/* ON THE LINE · js/08-fight-physics.js — 원본 메인 스크립트 3606~4804줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ---------------- 거리별 손맛 밸런스 & 자이로 버티기 강화 파이팅 물리 ---------------- */
  function updateFighting(dt) {
    if (updateOpenHold(dt)) return; // 챔질 직후 '대가 안 서는' 구간
    const steerInput = isGyroActive() ? gyro.norm : pointer.touchSteer;
    const isNetReadyHold = (!isGyroActive() && !pointer.active && game.distance <= 1.25 && game.depthMeters <= 1.25);
    const _szR = clamp((game.fishSize - 20.0) / 36.0, 0, 1);
    const _heavyLoad = (game.fishState === 'RUN_SIDE' || game.fishState === 'DIVE_3');
    const rodLerpRate = isNetReadyHold
      ? 0.6
      : (_heavyLoad ? lerp(6.8, 3.8, _szR) * lerp(1.0, 0.72, clamp((game.tension - 55) / 40, 0, 1)) : 10.2);
    game.rodAngle = lerp(game.rodAngle, steerInput, dt * rodLerpRate);
    game.rodPullDown = Math.max(0, (game.rodPullDown || 0) - dt * lerp(1.05, 0.68, _szR));
    game.breakBurstPulse = Math.max(0, (game.breakBurstPulse || 0) - dt * 1.55);
    game.backlashCooldown = Math.max(0, (game.backlashCooldown || 0) - dt);

    const surf = getWaterEntryPos();
    const fp = getSubmergedFishPos(surf);
    const rodGeo = computeRodGeometry(game.rodAngle, game.bendPos, game.tipDipPos, 0, surf, true);

    // 바다 평면 기준 각도 통일 (화면 2D Y부호 역전으로 원거리/근거리 방향이 뒤집히던 버그 수정)
    const lineDx = rodGeo.tipX - fp.x;
    const lineDy = Math.max(90, Math.abs(rodGeo.tipY - fp.y) + 70);
    const lineLen = Math.max(1, Math.hypot(lineDx, lineDy));
    const uLineX = lineDx / lineLen;
    const uLineY = lineDy / lineLen;
    const lineAngle = Math.atan2(uLineY, uLineX); // 항상 조사(+π/2) 방향
    const awayAngle = wrapAngle(lineAngle + Math.PI); // 항상 먼 바다(-π/2) 방향
    game.lineAngle = lineAngle;

    const isFarZone = game.distance >= 20.0;
    const isMidZone = game.distance >= 10.0 && game.distance < 20.0;
    const isCloseZone = game.distance < 10.0;

    // 체급별 힘 계수 (20대: 0.80~0.94 / 30대: 0.96~1.12 / 40대: 1.15~1.30 / 50+ 특대: 1.35~1.52)
    const sizeRatio = clamp((game.fishSize - 20.0) / 36.0, 0, 1);
    const sizeBoost = lerp(0.82, 1.50, Math.pow(sizeRatio, 1.10)) * (getActiveSpecies().powerMult || 1) * (tutorialAssist() ? 0.72 : 1) * ftier().power;   // 체급별 힘

    function enterGlideRecovery(fromCounterStagger = false, fromDiveGuard = false) {
      game.fishState = 'GLIDE';
      // 20~30대는 넉넉한 릴링 찬스(1.5~2.1s), 40~50+ 대물은 짧은 틈(1.1~1.55s)
      const baseDur = lerp(1.85, 1.42, sizeRatio) + Math.random() * 0.35;
      game.fishStateTimer = fromCounterStagger ? baseDur * 1.22 : baseDur;
      game.lastStateWasHeavy = false;
      game.counterHoldAccum = 0;
      game.counterProgress = 0;
      game.diveGuardAccum = 0;
      game.standoffLevel = 0;
      game.backlashAccum = 0;
      if (fromCounterStagger) {
        game.breakBurstPulse = 1.0;
      }
      // 숨 고르기 전환 시각 피드백: 팽팽하던 초릿대가 탄성을 되찾으며 위로 휘청 복원!
      game.glideReboundPulse = 1.0;
      game.bendVel -= fromCounterStagger ? 4.2 : 2.8;
      game.tipDipVel -= fromCounterStagger ? 5.8 : 4.2;
      if (fromDiveGuard) {
        // 처박기를 위로 재껴 막아낸 직후 -> 자동으로 펌핑 충전 유지, 숙이며 바로 고속 릴링 연결!
        game.pumpLiftCharge = Math.max(game.pumpLiftCharge, 0.85);
        game.pumpChargePulse = 1.0;
      }
      if (fromCounterStagger) {
        // [슬로우 모션 3] 반대 버티기/처박기 제압 성공: 'Break!' 타이포그래피 연출
        triggerSlowMo('counter_stagger', 0.65, 0.22, 1.07, 8.0, 'dark');
        game.slowMo.breakTextTimer = 0.92;
        breakOverlay.classList.add('show');
        game.staggerNoticeTimer = 1.15;
        game.fishStamina = clamp(game.fishStamina - 7, 0, 230);
        game.flashColor = '#38bdf8';
        game.flashAlpha = 0.14;
        vibrate([45, 28, 75], 3, 0);
        playTone(460, 0.14, 'triangle', 0.075, 680);
      }
    }

    function startDive3(nearShoreBonus = false) {
      game.fishState = 'DIVE_3';
      // 체급별 처박기 유지 시간: 20~30cm급 기본 2.85~3.2s (대 세워 버티기 1.8~2.2초) / 40~50+ 대물 기본 3.5~4.15s (버티기 2.4~3.0초)
      game.fishStateTimer = lerp(2.85, 4.15, sizeRatio) * (0.6 + 0.4 * ftier().runMul);
      game.lastStateWasHeavy = true;
      game.divePulseCount = 0;
      game.divePulseTimer = 0.05;
      game.diveGuardAccum = 0;
      if (nearShoreBonus) {
        game.shake = 9;
        game.bendVel += 3.8;
        vibrate([60, 30, 140], 4, 0);
      }
    }

    // [11.5m~5.0m 발앞 처박기 클라이맥스] 수중여가 보이기 시작할 때 최후의 수직 처박기!
    if (game.distance <= 11.5 && game.distance >= 5.0 && !game.nearShoreDiveDone) {
      game.nearShoreDiveDone = true;
      if (Math.random() < ftier().nearDive) {
        startDive3(true);
        if ((game.fishTier || 0) >= 3) {
          // 특대물 발밑 수중여 최후의 2차 폭주: 순간 장력 급등 + 강한 경고
          game.tension = Math.min(98, (game.tension || 50) + 22);
          game.shake = 14;
          game.tipDipVel += 9.5;
          game.flashColor = '#f59e0b';
          game.flashAlpha = 0.22;
          vibrate([90, 35, 160], 4, 0);
          playTone(118, 0.28, 'sawtooth', 0.095, 54);
        }
      }
    }

    if (game.depthMeters < 1.6 && game.distance < 5.5 && game.distance > 1.0 && !game.lastSurfaceThrash) {
      game.lastSurfaceThrash = true;
      game.fishState = 'THRASH';
      game.fishStateTimer = ftier().thrashSec;   // 잔챙이는 짧게 파닥
      game.lastStateWasHeavy = true;
      game.shake = 10;
      game.tipDipVel += 6.5 * (0.5 + 0.5 * ftier().power);
      vibrate([70, 35, 90, 35, 110], 4, 0);
      playWaterThrash(clamp(0.35 + 0.65 * ftier().power, 0.45, 1.0));
    }

    function pickLateralRunPattern(forceWild = false) {
      game.fishState = 'RUN_SIDE';
      game.lastStateWasHeavy = true;
      game.counterHoldAccum = 0;

      if (game.fishX > 2.15) game.runSide = -1;
      else if (game.fishX < -2.15) game.runSide = 1;
      else game.runSide = Math.random() < 0.5 ? -1 : 1;

      const pr = Math.random();
      if (pr < 0.72) {
        // 1) 쭈욱— 한 방향으로 묵직하게 밀고 나가는 정통 롱런 (메인 72%)
        game.runPattern = 'LONG_RUN';
        game.runAngleOffset = (forceWild ? 68 : 62) * (Math.PI / 180) + Math.random() * 0.20;
        game.fishStateTimer = lerp(2.75, 3.75, sizeRatio) + Math.random() * 0.40;
      } else if (pr < 0.88) {
        // 2) 툭·툭(머리 털기) 후 같은 방향으로 묵직하게 치고 나가기 (16%)
        game.runPattern = 'FEINT_BURST';
        game.runAngleOffset = (64 + Math.random() * 16) * (Math.PI / 180);
        game.fishStateTimer = lerp(2.50, 3.25, sizeRatio) + Math.random() * 0.35;
      } else {
        // 3) 드물게 길게 째다 큰 호를 그리며 방향 전환 (12%)
        game.runPattern = 'ZIGZAG_CUT';
        game.runAngleOffset = (66 + Math.random() * 14) * (Math.PI / 180);
        game.fishStateTimer = lerp(2.85, 3.55, sizeRatio) + Math.random() * 0.35;
      }
      game.fishStateTimer *= ftier().runMul;   // 잔챙이 째기는 짧게
      game.runPatternElapsed = 0;
      game.runPatternStep = 0;
      game.flankFlash = 1.0;
      game.bendVel += 3.2 * (0.55 + 0.45 * ftier().power);
    }

    if (game.fishState !== game._fsPrev) { game._fsPrev = game.fishState; game._fsAge = 0; } else game._fsAge = (game._fsAge || 0) + dt;
    if (game._fsAge > 6.0 && game.fishState !== 'GLIDE' && game.fishState !== 'TIRED') game.fishStateTimer = -1;   // 한 강공격이 6초를 넘지 않게
    game.fishStateTimer -= dt;
    if (game.fishStateTimer <= 0) {
      const r = Math.random();
      const tiredThreshold = isMidZone ? 16 : 22;

      if (game.fishStamina < tiredThreshold && r < 0.45) {
        game.fishState = 'TIRED';
        game.fishStateTimer = 1.95;
        game.lastStateWasHeavy = false;
      } else if (game.lastStateWasHeavy) {
        // 강공격 직후에는 강강강강 방지 -> 반드시 '약(숨 고르기 GLIDE)' 또는 가벼운 '중(RESIST)'으로 공수 교대!
        if (r < 0.78) {
          enterGlideRecovery(false);
        } else {
          game.fishState = 'RESIST';
          game.runSide = game.fishX >= 0 ? -1 : 1;
          game.fishStateTimer = 1.35 + Math.random() * 0.45;
          game.lastStateWasHeavy = false;
        }
      } else {
        // 숨 고르기(약) 또는 탐색(중) 이후 -> 다음 강공격 또는 중견제 전개
        if (r < 0.18 || Math.random() > ftier().heavyMul) {   // 작은 고기일수록 강공격 대신 가볍게 털기
          // 중(RESIST): 가볍게 톡톡 견제하며 좌우 탐색
          game.fishState = 'RESIST';
          game.runSide = game.fishX >= 0 ? -1 : 1;
          game.fishStateTimer = (1.25 + Math.random() * 0.40) * (game.fishTier === 0 ? 0.65 : (game.fishTier === 1 ? 0.85 : 1));
          game.lastStateWasHeavy = false;
        } else if (isFarZone) {
          if (r < 0.72) {
            pickLateralRunPattern(true);
          } else if (r < 0.90) {
            startDive3(false);
          } else {
            game.fishState = 'THRASH';
            game.fishStateTimer = 1.30;
            game.lastStateWasHeavy = true;
            game.flankFlash = 1.0;
          }
        } else if (isMidZone) {
          // 10~19.9m: 강한 좌우 째기 비중을 높여 자이로 당기는 손맛 집중!
          if (r < 0.66) {
            pickLateralRunPattern(true);
          } else if (r < 0.88) {
            startDive3(false);
          } else {
            game.fishState = 'THRASH';
            game.fishStateTimer = 1.35;
            game.lastStateWasHeavy = true;
            game.flankFlash = 1.0;
          }
        } else {
          if (r < 0.42) {
            game.fishState = 'THRASH';
            game.fishStateTimer = 1.40 + Math.random() * 0.35;
            game.lastStateWasHeavy = true;
            game.flankFlash = 1.0;
          } else if (r < 0.78) {
            pickLateralRunPattern(false);
          } else {
            startDive3(false);
          }
        }
      }
    }

    // 화면 끝 경계(±0.92 이상) 극한 대치:
    // - 반대로 버티고 있으면 머리가 꺾이며 극적으로 방향 전환
    // - 안 버티고 있으면 화면 끝을 넘어갈 듯 밀어붙이며 강한 드랙·진동 압박!
    let edgePeeling = false;
    game.edgePeelingNow = false;
    if (game.fishState === 'RUN_SIDE') {
      // 부드러운 경계(FISH_SOFT_X~MAX_FISH_X)의 절반 이상 밀고 들어가면 경계 대치/줄 풀림
      const edgeX = FISH_SOFT_X + (MAX_FISH_X - FISH_SOFT_X) * 0.5;
      const atLeftEdge = game.fishX <= -edgeX && game.runSide < 0;
      const atRightEdge = game.fishX >= edgeX && game.runSide > 0;
      if (atLeftEdge || atRightEdge) {
        if (game.counterActive) {
          // 버티기 중에는 벽을 치고 튕기지 않고, 원호 끝에서 대의 허리힘으로 팽팽히 대치
          game.tipTremor = Math.max(game.tipTremor, 1.25);
          game.counterHoldAccum += dt * 0.35;
        } else {
          edgePeeling = true;
          game.edgePeelingNow = true;
          game.tipTremor = Math.max(game.tipTremor, 1.15);
          playDragScreech(0.85);
          vibrate([40, 28, 55], 3, 140);
        }
      }
    }

    const zonePowerBoost = isFarZone ? 1.16 : (isMidZone ? 1.15 : 1.10);
    let targetHeading = awayAngle;
    let thrustPower = 1.0 * sizeBoost * zonePowerBoost;
    let swimFreq = 20;
    let targetRoll = 0;
    let extraTipDip = 0;
    let headingTurnRate = 7.8;
    let fishDiveRate = 0.25;
    let lateralSurgeMult = 1.0;
    let isHeavyLateralSurge = false;

    if (game.fishState === 'GLIDE') {
      // [약] 숨 고르기 유영: 장력이 낮아지고 릴을 감아 시원하게 당겨오는 공격 턴!
      const gentleSway = Math.sin(game.time * 2.6) * 0.35;
      targetHeading = wrapAngle(lineAngle + gentleSway);
      thrustPower = 0.28 * lerp(0.85, 1.15, sizeRatio);
      swimFreq = 10.5;
      targetRoll = Math.sin(game.time * 2.6) * 0.22;
      extraTipDip = -0.06;
      fishDiveRate = -0.25;
      game.headShake = lerp(game.headShake, 0.08, dt * 6);

    } else if (game.fishState === 'RESIST') {
      // [중] 묵직한 저속 견제·탐색: 잦은 도리도리 없이 느리고 무겁게 힘쓰기
      const sway = Math.sin(game.time * 1.6) * 0.36;
      targetHeading = wrapAngle(awayAngle + sway);
      thrustPower = 0.78 * sizeBoost * zonePowerBoost;
      lateralSurgeMult = 0.58;
      swimFreq = 19;
      extraTipDip = 0.12;
      fishDiveRate = 0.18;
      game.headShake = lerp(game.headShake, 0.32, dt * 5);

    } else if (game.fishState === 'RUN_SIDE') {
      game.runPatternElapsed += dt;
      const el = game.runPatternElapsed;

      if (game.runPattern === 'LONG_RUN') {
        // [강] 쭈욱— 강하게 차고 나가는 묵직한 롱런!
        const ramp = clamp(el / 0.26, 0.55, 1.0);
        targetHeading = wrapAngle(awayAngle + game.runSide * game.runAngleOffset);
        thrustPower = 1.80 * ramp * sizeBoost * zonePowerBoost;
        lateralSurgeMult = 1.18;
        isHeavyLateralSurge = true;
        swimFreq = 35;
        targetRoll = game.runSide * 0.52;
        extraTipDip = 0.42;
        fishDiveRate = game.depthMeters < 3.2 ? 0.62 : 0.20;
        game.headShake = lerp(game.headShake, 0.42, dt * 5);
        if (el < 0.06) {
          game.shake = 7;
          vibrate([45, 25, 110], 4, 0);
        }

      } else if (game.runPattern === 'FEINT_BURST') {
        // [강] 톡 · 톡 · 확! 변속 치고 나가기
        if (el < 0.28) {
          if (game.runPatternStep === 0) {
            game.runPatternStep = 1;
            game.tipDipVel += 4.2;
            game.tipTremor = 0.85;
            vibrate(26, 3, 0);
            playTone(210, 0.07, 'triangle', 0.06, 140);
          }
          targetHeading = wrapAngle(awayAngle + game.runSide * 0.22);
          thrustPower = 0.68 * sizeBoost * zonePowerBoost;
          lateralSurgeMult = 0.42;
          swimFreq = 25;
          game.headShake = 0.85;
        } else if (el < 0.58) {
          if (game.runPatternStep === 1) {
            game.runPatternStep = 2;
            game.tipDipVel += 4.8;
            game.tipTremor = 0.95;
            vibrate(32, 3, 0);
            playTone(195, 0.08, 'triangle', 0.065, 125);
          }
          targetHeading = wrapAngle(awayAngle + game.runSide * 0.38);
          thrustPower = 0.74 * sizeBoost * zonePowerBoost;
          lateralSurgeMult = 0.50;
          swimFreq = 28;
          game.headShake = 1.0;
        } else {
          // 3박: 확!! 폭발적 좌우 질주
          if (game.runPatternStep === 2) {
            game.runPatternStep = 3;
            game.shake = 11;
            game.bendVel += 5.4;
            game.tipDipVel += 9.0;
            const surgeTug = lerp(0.20, 0.34, sizeRatio);
            game.rodLiftNorm = Math.max(0, game.rodLiftNorm - surgeTug * 0.65);
            game.rodPullDown = Math.min(0.65, (game.rodPullDown || 0) + surgeTug);
            game.tipTremor = 1.45;
            game.flankFlash = 1.0;
            vibrate([65, 25, 185], 4, 0);
            playTone(145, 0.26, 'sawtooth', 0.09, 62);
          }
          const burstDecay = clamp(1.20 - (el - 0.58) * 0.18, 0.92, 1.20);
          targetHeading = wrapAngle(awayAngle + game.runSide * game.runAngleOffset);
          thrustPower = 1.92 * burstDecay * sizeBoost * zonePowerBoost;
          lateralSurgeMult = 1.26;
          isHeavyLateralSurge = true;
          swimFreq = 38;
          targetRoll = game.runSide * 0.56;
          extraTipDip = 0.50;
          headingTurnRate = 6.8;
          fishDiveRate = game.depthMeters < 3.5 ? 0.72 : 0.24;
          game.headShake = lerp(game.headShake, 0.48, dt * 5);
        }

      } else {
        // [강] ZIGZAG_CUT: 한쪽으로 1.9초 이상 길게 째다가 묵직한 큰 호를 그리며 방향 전환
        if (el >= 1.90 && game.runPatternStep === 0) {
          game.runPatternStep = 1;
          game.runSide *= -1;
          game.shake = 8.5;
          game.bendVel += 4.0;
          game.tipDipVel += 6.4;
          game.flankFlash = 1.0;
          vibrate([45, 25, 120], 4, 0);
          playTone(165, 0.22, 'sawtooth', 0.075, 76);
        }
        targetHeading = wrapAngle(awayAngle + game.runSide * game.runAngleOffset);
        thrustPower = 1.74 * sizeBoost * zonePowerBoost;
        lateralSurgeMult = 1.16;
        isHeavyLateralSurge = true;
        swimFreq = 35;
        targetRoll = game.runSide * 0.52;
        extraTipDip = 0.44;
        headingTurnRate = 5.2;
        fishDiveRate = game.depthMeters < 3.2 ? 0.56 : 0.18;
        game.headShake = lerp(game.headShake, 0.52, dt * 5);
      }

    } else if (game.fishState === 'DIVE_3') {
      targetHeading = wrapAngle(awayAngle + Math.sin(game.time * 14) * 0.14);
      thrustPower = 1.72 * sizeBoost * zonePowerBoost;
      swimFreq = 36;
      extraTipDip = 0.60;
      fishDiveRate = 1.82 * lerp(0.85, 1.32, sizeRatio);

      game.divePulseTimer -= dt;
      if (game.divePulseTimer <= 0 && game.divePulseCount < 3) {
        game.divePulseCount++;
        game.divePulseTimer = lerp(0.68, 0.88, sizeRatio);
        game.shake = 9 + game.divePulseCount * 2;
        game.tipTremor = 1.35;
        game.headShake = 1.0;
        game.flankFlash = 0.95;
        game.flashColor = '#f59e0b';
        game.flashAlpha = 0.14;
        game.bendVel += 3.8 + game.divePulseCount * 1.0;
        game.tipDipVel += 8.5 + game.divePulseCount * 2.0;
        game.depthVel += (2.2 + game.divePulseCount * 0.45) * lerp(0.85, 1.25, sizeRatio);
        // 처박기 펄스마다 대가 수면 쪽으로 묵직하게 끌려 내려감 (줄다리기 손맛)
        const pulseTug = lerp(0.18, 0.34, sizeRatio) + game.divePulseCount * 0.04;
        game.rodLiftNorm = Math.max(0, game.rodLiftNorm - pulseTug * 0.72);
        game.rodPullDown = Math.min(0.68, (game.rodPullDown || 0) + pulseTug);

        const vibMs = [145, 205, 295][game.divePulseCount - 1];
        vibrate(vibMs, 4, 80);
        playTone(135 - game.divePulseCount * 14, 0.22, 'sawtooth', 0.085, 58);
        spawnBubble(fp.x, fp.y, fp.scale * 1.4, surf.y);
        spawnBubble(fp.x, fp.y, fp.scale * 1.2, surf.y);
        spawnBubble(fp.x, fp.y, fp.scale * 1.0, surf.y);
      }
      if (game.fishStateTimer < 0.35 && !game.diveGuardActive) {
        enterGlideRecovery(false);
      }

    } else if (game.fishState === 'THRASH') {
      // [바늘털이] 릴을 억지로 계속 감으면 바늘 빠짐 위험 상승! 잠시 릴을 멈추고 텐션만 유지하면 안전 통과
      const snap = Math.sin(game.time * 25);
      targetHeading = wrapAngle(awayAngle + snap * 1.4);
      thrustPower = 1.36 * sizeBoost * zonePowerBoost;
      swimFreq = 39;
      targetRoll = snap * 0.94;
      extraTipDip = 0.40 + Math.abs(snap) * 0.32;
      headingTurnRate = 14.0;
      fishDiveRate = game.depthMeters < 1.6 ? -0.15 : 0.24;
      game.headShake = 1.25;
      game.tipTremor = Math.max(game.tipTremor, 1.05);

      if (game.reelPower > 0.32) {
        const _gBT = window.RPG_GEAR ? window.RPG_GEAR.getBonuses() : null;
        const _hkRes = _gBT ? (1 - _gBT.hookThrash / 100) * (_gBT.legHook && game.hookQuality === 'deep' && !game._legFirstThrashDone ? 0.94 : 1) : 1;
        const slipMult = (game.hookQuality === 'deep' ? 0.68 : (game.hookQuality === 'shallow' ? 1.35 : 1.0)) * _hkRes;
        game.thrashSlip += dt * (0.72 + (game.reelPower - 0.32) * 0.95) * slipMult;
        if (game.thrashSlip >= 1.0) {
          failFight('ESCAPED', '바늘 빠짐', '바늘털이 중 무리한 릴링');
          return;
        }
      } else {
        game.thrashSlip = Math.max(0, game.thrashSlip - dt * 0.85);
      }

      if (Math.abs(snap) > 0.82) {
        game.flankFlash = 1.0;
        game.tipDipVel += 3.4;
        vibrate(24, 3, 95);
      }
      if (game.depthMeters < 1.8 && Math.random() < dt * 24) {
        spawnSplash(surf.x, surf.y, 4, 1.05);
        spawnFoamBurst(surf.x, surf.y, surf.scale);
        spawnRipple(surf.x, surf.y, 40, 0.68);
        playWaterThrash(0.85);
      }

    } else if (game.fishState === 'TIRED') {
      targetHeading = wrapAngle(lineAngle + Math.sin(game.time * 3.5) * 0.12);
      thrustPower = 0.16 * lerp(0.85, 1.15, sizeRatio);
      swimFreq = 7.0;
      targetRoll = 0.74;
      extraTipDip = -0.06;
      headingTurnRate = 5.5;
      fishDiveRate = -0.58;
      game.headShake = lerp(game.headShake, 0.04, dt * 6);
    }

    // 손잡이(즉각 반응) vs 초릿대(하중 저항) 분리 물리!
    // 손잡이는 내 손에 맞춰 시원하게 치켜세워지지만 초릿대는 물고기 무게에 붙들려
    // 허리가 둥글게 활처럼 휘어지고, 힘이 빠지는 순간 탄성으로 핑- 복원됨
    const rawLiftDeg = isGyroActive() ? (gyro.rawBeta - gyro.zeroBeta) : (pointer.touchLift * 24);
    const rawTargetLift = isGyroActive() ? clamp((rawLiftDeg - 5) / 17, 0, 1) : clamp(pointer.touchLift, 0, 1);
    const isHeavyFightState = (game.fishState === 'DIVE_3' || game.fishState === 'RUN_SIDE' || game.fishState === 'THRASH');
    const tensionLoad = clamp((game.tension - 42) / 52, 0, 1);

    // 1) 손잡이 들림: 플레이어 입력에 즉각 반응 (당기는 손맛의 기준점)
    game.rodHandleLift = lerp(game.rodHandleLift || 0, rawTargetLift, clamp(dt * 14.5, 0, 1));

    // 저킹(대를 확 채기) 감지 — 고기가 힘쓰는 중에 세게 감다가/빨강에서 대를 확 채면 목줄에 충격이 박힘
    game._reelMem = Math.max((game._reelMem || 0) - dt * 2.5, game.reelPower);
    const _hv = (game.rodHandleLift - (game._prevHL || 0)) / Math.max(dt, 1e-3);
    game._prevHL = game.rodHandleLift;
    game._yankCd = Math.max(0, (game._yankCd || 0) - dt);
    const _yankState = isHeavyFightState || game.fishState === 'RESIST';
    if (_hv > 4.0 && game.rodHandleLift > 0.40 && game._yankCd <= 0 && _yankState && (game.tension >= 84 || game._reelMem > 0.6) && !tutorialAssist()) {
      const yk = clamp((_hv - 4.0) / 6.0, 0, 1);
      game.dangerTime = (game.dangerTime || 0) + (0.55 + 0.55 * yk) * ftier().snap;
      game.tension = Math.min(99, game.tension + 9 + 6 * yk);
      game._yankCd = 0.45;
      game.flashColor = '#ef4444';
      game.flashAlpha = Math.max(game.flashAlpha || 0, 0.12);
      game.tipTremor = Math.max(game.tipTremor || 0, 1.2);
      vibrate([26, 18, 70], 4, 0);
      playTone(1650, 0.09, 'square', 0.03, 1250);   // 줄이 '팅' 우는 소리
      playDragScreech(0.7);
    }

    // 2) 초릿대 들림: 강공격 중에는 씨알·장력에 비례해 무겁게 붙들림
    const pullDownCap = isHeavyFightState ? clamp(1.0 - (game.rodPullDown || 0) * 0.48, 0.48, 1.0) : 1.0;
    const effectiveTargetLift = Math.min(rawTargetLift, pullDownCap);
    let liftFollowRate = 9.5;
    if (effectiveTargetLift > game.rodLiftNorm) {
      if (isHeavyFightState) {
        liftFollowRate = lerp(2.8, 1.15, sizeRatio) * lerp(1.0, 0.42, tensionLoad);
      } else if (game.fishState === 'RESIST') {
        liftFollowRate = lerp(5.2, 3.0, sizeRatio);
      } else {
        // GLIDE / TIRED / Break 직후: 붙들려 있던 초릿대가 탄성을 되찾으며 시원하게 복원!
        liftFollowRate = lerp(11.5, 8.8, sizeRatio);
      }
    }
    game.prevRodLiftNorm = game.rodLiftNorm;
    game.rodLiftNorm = lerp(game.rodLiftNorm, effectiveTargetLift, clamp(dt * liftFollowRate, 0, 1));

    // 3) 들기 부하 차이(rodLiftLoad): 손잡이가 들린 만큼 초릿대가 못 따라오면 허리 활휨 & 카본 탄성음 증폭!
    const rawLiftLoad = clamp((game.rodHandleLift - game.rodLiftNorm) * 1.65 + (game.rodPullDown || 0) * 0.35 * game.rodHandleLift, 0, 1);
    game.rodLiftLoad = lerp(game.rodLiftLoad || 0, rawLiftLoad, clamp(dt * 11.0, 0, 1));
    if (game.rodLiftLoad > 0.22 && game.rodHandleLift > 0.25) {
      playCarbonCreak(clamp(0.35 + game.rodLiftLoad * 0.65, 0, 1));
    }

    // [정석 펌핑: 1단계 대 힘껏 들어 당기기 -> 2단계 숙이며 위로 터치 고속 릴링(1.85x)]
    const canPumpState = (game.fishState === 'GLIDE' || game.fishState === 'RESIST' || game.fishState === 'TIRED');
    const liftVel = (game.rodLiftNorm - game.prevRodLiftNorm) / dt;
    game.pumpLifting = false;
    game.pumpReelActive = false;

    if (game.pumpReelWindow > 0) {
      game.pumpReelWindow = Math.max(0, game.pumpReelWindow - dt);
    }

    if (isGyroActive()) {
      if (canPumpState && rawLiftDeg >= TUNING.pump.liftDeg) {
        game.pumpLifting = true;
        const liftStrength = clamp((rawLiftDeg - 7) / 15, 0.35, 1.0);
        const prevCharge = game.pumpLiftCharge;
        game.pumpLiftCharge = clamp(game.pumpLiftCharge + dt * (1.35 + liftStrength * 0.90), 0, 1);
        if (prevCharge < 0.98) {
          // 낚싯대 당기기 물리 견인력 증폭 (거리 + 수심 부상력 대폭 상향)
          const _gBP = window.RPG_GEAR ? window.RPG_GEAR.getBonuses() : null;
        if (_gBP && _gBP.legRod && (game.fishTier || 0) >= 2) game._legBreakerUntil = game.time + 1.5;
        const pumpPullDist = lerp(TUNING.pump.pullDistMin, TUNING.pump.pullDistMax, liftStrength) * lerp(1.12, 0.88, sizeRatio) * (1 + (_gBP ? _gBP.rodPump / 100 : 0));
          game.distance = Math.max(0.25, game.distance - pumpPullDist * dt);
          const pumpMinDepth = game.distance <= 5.5 ? 0.12 : clamp(0.12 + (game.distance - 5.5) * 0.18, 0.12, 2.4);
          game.depthMeters = Math.max(pumpMinDepth, game.depthMeters - lerp(1.65, 2.55, liftStrength) * dt);
          game.fishStamina = clamp(game.fishStamina - 4.2 * dt, 0, 230);
          playCarbonCreak(liftStrength);
        }
        if (prevCharge < 0.50 && game.pumpLiftCharge >= 0.50) {
          game.pumpChargePulse = 1.0;
          vibrate(24, 2, 120);
          playTone(360, 0.08, 'triangle', 0.05, 480);
        }
      } else if (game.fishState === 'DIVE_3' && game.diveGuardActive) {
        game.pumpLiftCharge = clamp(game.pumpLiftCharge + dt * 0.85, 0, 0.95);
      }

      // 정점에서 폰을 숙이는 순간 펌핑 릴링 부스트 구간 오픈 + 초릿대 링 파동!
      if (game.pumpLiftCharge >= 0.40 && (liftVel < -0.45 || rawLiftDeg < 8)) {
        game.pumpReelWindow = Math.max(game.pumpReelWindow, lerp(1.05, 1.55, game.pumpLiftCharge));
        game.pumpLiftCharge = 0;
        game.pumpChargePulse = 1.0;
        vibrate(18, 2, 100);
      }
    } else {
      // 터치 모드: 아래로 당겨(touchLift) 낚싯대를 힘껏 세우면 강력한 물리 견인 + 펌핑 충전,
      // 이어서 위로 올려 릴을 감으면 1.85배 빠른 펌핑 릴링 발동!
      if (canPumpState && pointer.touchLift >= 0.20) {
        game.pumpLifting = true;
        const liftStrength = clamp(pointer.touchLift, 0.35, 1.0);
        const prevCharge = game.pumpLiftCharge;
        game.pumpLiftCharge = clamp(game.pumpLiftCharge + dt * (1.35 + liftStrength * 0.90), 0, 1);
        if (prevCharge < 0.98) {
          const _gBP = window.RPG_GEAR ? window.RPG_GEAR.getBonuses() : null;
        if (_gBP && _gBP.legRod && (game.fishTier || 0) >= 2) game._legBreakerUntil = game.time + 1.5;
        const pumpPullDist = lerp(TUNING.pump.pullDistMin, TUNING.pump.pullDistMax, liftStrength) * lerp(1.12, 0.88, sizeRatio) * (1 + (_gBP ? _gBP.rodPump / 100 : 0));
          game.distance = Math.max(0.25, game.distance - pumpPullDist * dt);
          const pumpMinDepth = game.distance <= 5.5 ? 0.12 : clamp(0.12 + (game.distance - 5.5) * 0.18, 0.12, 2.4);
          game.depthMeters = Math.max(pumpMinDepth, game.depthMeters - lerp(1.65, 2.55, liftStrength) * dt);
          game.fishStamina = clamp(game.fishStamina - 4.2 * dt, 0, 230);
          playCarbonCreak(liftStrength);
        }
        if (prevCharge < 0.50 && game.pumpLiftCharge >= 0.50) {
          game.pumpChargePulse = 1.0;
          vibrate(24, 2, 120);
          playTone(360, 0.08, 'triangle', 0.05, 480);
        }
      } else if (game.fishState === 'DIVE_3' && game.diveGuardActive) {
        game.pumpLiftCharge = clamp(game.pumpLiftCharge + dt * 0.85, 0, 0.95);
      }

      if (game.pumpLiftCharge >= 0.40 && game.reelPower >= 0.22) {
        game.pumpReelWindow = Math.max(game.pumpReelWindow, lerp(1.05, 1.55, game.pumpLiftCharge));
        game.pumpLiftCharge = 0;
        game.pumpChargePulse = 1.0;
        vibrate(18, 2, 100);
      }
    }

    if (game.pumpReelWindow > 0 && game.reelPower > 0.12) {
      game.pumpReelActive = true;
    }

    // 임계 대치 구간(스위트 스팟: 텐션 64~89%)에서만 제압 게이지가 본격 축적됨
    const inSweetSpot = (game.tension >= 64 && game.tension <= 89);
    const sweetMult = inSweetSpot ? 1.0 : (game.tension >= 52 ? 0.38 : 0.18);
    let activeStandoffRatio = 0;

    game.diveGuardActive = false;
    game.diveGuardStrength = 0;
    if (game.fishState === 'DIVE_3') {
      const isLiftingRod = isGyroActive() ? (rawLiftDeg >= 8) : (pointer.touchLift >= 0.22);
      const diveStaggerGoal = lerp(1.55, 3.25, Math.pow(sizeRatio, 1.15)); // 20~30급 1.6~2.1초 / 40~50+ 대물 2.6~3.3초 묵직한 대치
      if (isLiftingRod && game.reelPower < 0.28) {
        game.diveGuardActive = true;
        game.diveGuardStrength = isGyroActive()
          ? clamp((rawLiftDeg - 7) / 15, 0.35, 1.0)
          : clamp(pointer.touchLift, 0.35, 1.0);
        const _gBS = window.RPG_GEAR ? window.RPG_GEAR.getBonuses() : null;
      const _stK = _gBS ? (1 + _gBS.rodStamina / 100 + (game.time < (game._legBreakerUntil || 0) ? 0.012 : 0)) : 1;
      game.fishStamina -= lerp(6.2, 10.4, game.diveGuardStrength) * ((game.fishTier || 0) >= 3 ? 0.82 : 1.0) * _stK * dt;
        // 대가 실제로 어느 정도 세워졌고 스위트 스팟 장력이 맞물릴 때 제압 축적
        const rodLoadMatch = lerp(0.55, 1.05, game.rodLiftNorm);
        game.diveGuardAccum += dt * (0.58 + game.diveGuardStrength * 0.56) * sweetMult * rodLoadMatch;
        activeStandoffRatio = clamp(game.diveGuardAccum / diveStaggerGoal, 0, 1);
        game.tipTremor = Math.max(game.tipTremor, 0.85 + game.diveGuardStrength * 0.55 + activeStandoffRatio * 0.35);
        playCarbonCreak(0.45 + game.diveGuardStrength * 0.55);
        vibrate(Math.round(lerp(20, 38, game.diveGuardStrength)), 2, 92);
        // 팽팽한 대치 중에는 Break! 직전에 타이머가 허무하게 끊기지 않도록 최소 여유 유지
        if (activeStandoffRatio > 0.32 && game.fishStateTimer < 0.65) {
          game.fishStateTimer = 0.65;
        }
        if (game.diveGuardAccum >= diveStaggerGoal) {
          enterGlideRecovery(true, true);
        }
      } else {
        game.diveGuardAccum = Math.max(0, game.diveGuardAccum - dt * 0.35);
      }
    }

    // 자이로/터치 반대 버티기 판정: 묵직하게 버텨서 멈춰 세우기(Stall) -> 임계 대치 후 Break!
    const fishLatDir = Math.cos(game.fishHeading);
    game.counterActive = false;
    game.counterStrength = 0;
    let torqueToLine = 0;
    let holdProgress = 0;

    const isPassiveState = (game.fishState === 'TIRED' || game.fishState === 'GLIDE');
    const staggerGoal = lerp(1.15, 2.35, Math.pow(sizeRatio, 1.10)); // 20~30급 ~1.2초 / 40~50+ 대물 ~2.0~2.35초
    const isRunOrResist = (game.fishState === 'RUN_SIDE' || game.fishState === 'RESIST');
    const activeRunDir = isRunOrResist ? (game.runSide || Math.sign(fishLatDir)) : (Math.abs(fishLatDir) > 0.20 ? Math.sign(fishLatDir) : 0);

    if (!isPassiveState && activeRunDir !== 0) {
      const counterScore = -activeRunDir * game.rodAngle;
      if (counterScore > 0.14) {
        game.counterActive = true;
        // 35~50%만 반대쪽으로 세워도 대의 허리힘(70~80% 제동)이 자연스럽게 걸리는 실제 응답 곡선
        game.counterStrength = clamp(Math.pow((counterScore - 0.14) / 0.56, 0.72), 0.35, 1.0);
        game.fishStamina -= lerp(6.2, 10.8, game.counterStrength) * ((game.fishTier || 0) >= 3 ? 0.82 : 1.0) * dt;
        game.tipTremor = Math.max(game.tipTremor, 0.85 + game.counterStrength * 0.58);
        vibrate(Math.round(lerp(22, 42, game.counterStrength)), 2, 85);

        if (isRunOrResist) {
          const lateralSweet = game.fishState === 'RESIST' ? Math.max(0.65, sweetMult) : sweetMult;
          game.counterHoldAccum += dt * (0.64 + game.counterStrength * 0.62) * lateralSweet;
          holdProgress = clamp(game.counterHoldAccum / staggerGoal, 0, 1);
          activeStandoffRatio = Math.max(activeStandoffRatio, holdProgress);
          game.counterProgress = lerp(game.counterProgress || 0, holdProgress, dt * 8);
          game.tipTremor = Math.max(game.tipTremor, 0.90 + holdProgress * 0.72);
          playCounterHum(holdProgress);
          torqueToLine = lerp(0.12, 0.56, holdProgress) * game.counterStrength * lerp(1.12, 0.72, sizeRatio);
          if (holdProgress > 0.30 && game.fishStateTimer < 0.65) {
            game.fishStateTimer = 0.65;
          }
          if (game.counterHoldAccum >= staggerGoal) {
            enterGlideRecovery(true, false);
          }
        } else {
          torqueToLine = lerp(0.24, 0.52, game.counterStrength);
        }
      } else if (isRunOrResist) {
        game.counterHoldAccum = Math.max(0, game.counterHoldAccum - dt * 0.32);
        game.counterProgress = lerp(game.counterProgress || 0, 0, dt * 6);
      }
    } else {
      game.counterProgress = lerp(game.counterProgress || 0, 0, dt * 6);
    }

    // 대치 상태 진행도 보간 + 힘겨루기 중 간헐 드랙 틱(틱-틱-찌익!) 피드백
    game.standoffLevel = lerp(game.standoffLevel || 0, activeStandoffRatio, dt * 8.5);
    if (game.standoffLevel > 0.16 && game.tension >= 64 && !game.dragSlipping) {
      game.dragTickTimer = (game.dragTickTimer || 0) - dt;
      if (game.dragTickTimer <= 0) {
        const tickIntensity = clamp((game.tension - 62) / 24, 0.2, 1.0);
        game.dragTickTimer = lerp(0.26, 0.095, tickIntensity) * (0.85 + Math.random() * 0.35);
        playDragTick(tickIntensity);
        game.tipDipVel += 1.4 + tickIntensity * 1.8;
        vibrate(14, 2, 70);
      }
    }

    const staminaFactor = clamp(1 - game.fishStamina / 180, 0, 1);
    const reelAlignTorque = isPassiveState
      ? 0.92
      : (isHeavyLateralSurge ? game.reelPower * 0.04 : game.reelPower * (0.10 + staminaFactor * 0.18));
    const depthSurfFactor = clamp((2.2 - game.depthMeters) / 2.0, 0, 1);
    const distSurfFactor = clamp((5.5 - game.distance) / 4.5, 0, 1);
    const surfacingBlend = Math.max(depthSurfFactor * 0.65, depthSurfFactor * distSurfFactor * 0.95);

    const rodBiasedLineAngle = wrapAngle(lineAngle + game.rodAngle * 0.36 * surfacingBlend);
    const totalLineBlend = clamp(Math.max(torqueToLine + reelAlignTorque, surfacingBlend), 0, 0.96);

    const blendedTargetHeading = lerpAngle(targetHeading, rodBiasedLineAngle, totalLineBlend);
    const effectiveTurnRate = (isHeavyLateralSurge && game.counterActive)
      ? lerp(3.4, 5.8, holdProgress)
      : lerp(headingTurnRate, 8.2, surfacingBlend);
    game.fishHeading = lerpAngle(game.fishHeading, blendedTargetHeading, dt * effectiveTurnRate);

    // [황금 시야각(측면 50°~80°) 3D 감성돔 자세 & 수면 견인 물리]
    // 부호 보정: 카메라(0,+0.41,+0.91) 쪽 옆구리가 하늘·카메라를 향해 번쩍이도록 roll = -sideSign * tilt!
    // 수심 1.25m 이내 부상 중에는 좌우 반전을 잠가 종이처럼 뒤집히지 않고 한쪽 은빛 옆구리를 안정적으로 노출!
    if (game.depthMeters > 1.25) {
      if (game.fishState === 'RUN_SIDE') {
        game.fishSideSign = game.runSide || game.fishSideSign;
      } else if (Math.abs(game.rodAngle) > 0.24) {
        game.fishSideSign = Math.sign(game.rodAngle);
      }
    }
    const side = game.fishSideSign >= 0 ? 1 : -1;

    let tFx = side * 0.88, tFy = 0.0, tFz = 0.42;
    let tRoll3D = -side * 0.25;
    let yawTurnSpeed = 5.4;

    if (game.fishState === 'RUN_SIDE') {
      // [물속 좌우 째기] 체고가 높은 감성돔의 넓은 측면 실루엣이 에메랄드 수중을 가름
      const dir = game.runSide || side;
      const pullRatio = game.counterActive ? lerp(0.12, 0.55, holdProgress) : (game.reelPower * 0.12);
      tFx = dir * lerp(0.92, 0.80, pullRatio);
      tFy = lerp(-0.10, 0.08, pullRatio);
      tFz = lerp(-0.42, 0.44, pullRatio);
      // 방향 틀 때 카메라 쪽 은빛 옆구리가 살짝 위로 기울며 번쩍임
      tRoll3D = -dir * lerp(0.16, 0.38, pullRatio);
      yawTurnSpeed = game.counterActive ? lerp(3.4, 5.6, holdProgress) : 7.2;

    } else if (game.fishState === 'DIVE_3') {
      // [3단 수직 처박기] 정면 점으로 찌그러지지 않고 3/4 측면 대각선 다이브로 감성돔 체고·등가시 유지!
      const dir = game.runSide || side;
      tFx = dir * 0.72 + Math.sin(game.time * 8.5) * 0.08;
      tFy = game.diveGuardActive ? -0.44 : -0.60;
      tFz = -0.32;
      tRoll3D = -dir * (0.14 + Math.sin(game.time * 7.5) * 0.16);
      yawTurnSpeed = 6.8;

    } else if (game.fishState === 'THRASH') {
      // [수면 바늘털이] 측면을 유지한 채 머리를 들고 은빛 옆구리를 번쩍이며 격렬하게 바늘털이!
      const snap = Math.sin(game.time * 22);
      tFx = side * (0.82 + snap * 0.10);
      tFy = 0.16 + Math.abs(snap) * 0.08;
      tFz = 0.46 + snap * 0.14;
      tRoll3D = -side * (0.34 + snap * 0.30);
      yawTurnSpeed = 12.0;

    } else if (game.fishState === 'RESIST') {
      // [중견제] 3/4 사선 힘싸움
      const sway = Math.sin(game.time * 3.6) * 0.14;
      tFx = side * clamp(0.84 + sway, 0.72, 0.94);
      tFy = 0.04 + game.reelPower * 0.08;
      tFz = lerp(-0.18, 0.48, clamp(game.reelPower * 0.8 + surfacingBlend * 0.4, 0, 1));
      tRoll3D = -side * (0.24 + Math.abs(sway) * 0.8);
      yawTurnSpeed = 5.6;

    } else {
      // [올라올 때: GLIDE / TIRED] 수면 부상(1.5m -> 0.1m) 시 바늘에 걸린 주둥이가 +18°~+30° 위로 들려 공기 먹이기 자세!
      const surfFactor = clamp((1.55 - game.depthMeters) / 1.15, 0, 1);
      const pullEffort = clamp(game.reelPower * 0.65 + clamp((game.tension - 28) / 72, 0, 1) * 0.45 + game.rodLiftNorm * 0.35, 0, 1);
      const weave = Math.sin(game.time * 2.0) * 0.08;
      const steerPull = Math.abs(game.rodAngle) > 0.12 ? clamp(Math.abs(game.rodAngle), 0, 1) * 0.06 : 0;

      tFx = side * clamp(lerp(0.86, 0.80, surfFactor * pullEffort) + weave + steerPull, 0.74, 0.94);
      // 카메라 24° 하향 시점을 보정하여 주둥이가 화면상 +12°(무장력) ~ +28°(릴링·대 들기) 자연스럽게 위를 향함!
      const midFy = 0.22 + pullEffort * 0.12;
      const surfFy = lerp(0.34, 0.54, pullEffort);
      tFy = lerp(midFy, surfFy, surfFactor);
      tFz = lerp(0.38, lerp(0.30, 0.20, pullEffort), surfFactor) - weave * 0.3;

      // 고개가 들려도 감성돔의 높은 체고와 등가시·은빛 옆구리가 89%+ 선명하게 유지되는 롤링 각도
      const baseTiredRoll = game.fishState === 'TIRED' ? 0.42 : 0.28;
      tRoll3D = -side * lerp(baseTiredRoll, 0.43, surfFactor);
      yawTurnSpeed = 4.8;
    }

    // 3D 단위 방향 벡터 정규화 + 최소 측면 폭(|x| >= 0.68) 보장으로 어떤 순간에도 찌그러짐 차단
    const tLen = Math.max(0.001, Math.hypot(tFx, tFy, tFz));
    tFx /= tLen; tFy /= tLen; tFz /= tLen;

    const prevFx = game.fishFwd3D.x;
    const fLerp = clamp(dt * yawTurnSpeed, 0, 1);
    let nFx = lerp(game.fishFwd3D.x, tFx, fLerp);
    let nFy = lerp(game.fishFwd3D.y, tFy, fLerp);
    let nFz = lerp(game.fishFwd3D.z, tFz, fLerp);
    // 좌/우 전환 중 정면(x=0)을 지나며 회색 막대처럼 찌그러지는 순간 방지
    if (Math.abs(nFx) < 0.62 && game.depthMeters <= 2.2) {
      nFx = (nFx >= 0 ? 1 : -1) * 0.62;
    }
    const nLen = Math.max(0.001, Math.hypot(nFx, nFy, nFz));
    game.fishFwd3D.x = nFx / nLen;
    game.fishFwd3D.y = nFy / nLen;
    game.fishFwd3D.z = nFz / nLen;
    game.fishRoll3D = lerp(game.fishRoll3D, tRoll3D, clamp(dt * 5.0, 0, 1));

    // 입에 걸린 바늘을 축으로 머리가 먼저 돌아가고 몸통·꼬리가 C자로 휘며 따라오는 3D 추종 굴곡!
    const headTurnRateX = clamp((tFx - prevFx) * 2.2, -1.2, 1.2);
    const swimVecX = Math.cos(game.fishHeading);
    const swimVecY = Math.sin(game.fishHeading);
    const alignDot = swimVecX * uLineX + swimVecY * uLineY;
    const oppose = -alignDot;

    const tensionBow = clamp(game.tension / 88, 0.28, 1.22);
    const counterBowBoost = game.counterActive ? (1.35 + game.counterStrength * 0.35) : 1.0;
    const runSideBow = (game.fishState === 'RUN_SIDE') ? (game.runSide * 0.52 * tensionBow * counterBowBoost) : 0;
    const targetCurve = clamp(headTurnRateX * 0.85 + runSideBow, -1.25, 1.25);
    game.fishCurve = lerp(game.fishCurve, targetCurve, dt * 8.5);

    game.fishRoll = lerp(game.fishRoll, targetRoll, dt * 7);
    game.fishSwimPhase += swimFreq * dt;

    // 전 구간 '대 세워 버티기(1호대 허리 탄성 제동)' — 릴을 무리하게 감지 않고 대를 뒤로 당겨 버티면 충격 흡수 + 제동 + 체력 역소모
    const rodHoldActive = !isPassiveState && game.rodLiftNorm >= 0.28 && game.reelPower <= 0.38;
    const rodHoldStrength = rodHoldActive ? clamp((game.rodLiftNorm - 0.24) / 0.68, 0.25, 1.0) : 0;
    if (rodHoldActive) {
      // 대의 탄성에 힘을 쓰게 만들어 고기 스테미나를 빠르게 깎고 저항 시간을 단축(역제압)
      game.fishStamina = clamp(game.fishStamina - lerp(4.8, 9.8, rodHoldStrength) * dt, 0, 230);
      game.fishStateTimer = Math.max(0.08, game.fishStateTimer - dt * 0.28 * rodHoldStrength);
      if (game.tension > 58) {
        playCarbonCreak(0.35 + rodHoldStrength * 0.45);
      }
    }

    // 강공격(RUN_SIDE/DIVE_3) 중 무지성 릴링 시 텐션 급등, 대 세워 버티기/반대 버티기 시 장력 크게 완충!
    const isDiveState = game.fishState === 'DIVE_3';
    const isHeavyAttack = isHeavyLateralSurge || isDiveState;
    const uncounteredPenalty = (isHeavyLateralSurge && !game.counterActive && !rodHoldActive) ? 1.18 : 1.0;
    const counterRelief = game.counterActive ? lerp(0.84, 0.68, game.counterStrength) : 1.0;
    const diveGuardRelief = game.diveGuardActive ? lerp(0.75, 0.63, game.diveGuardStrength) : 1.0;
    const rodHoldRelief = rodHoldActive ? lerp(0.84, 0.68, rodHoldStrength) : 1.0;
    const fishPullTension = (19 + Math.max(-0.25, oppose) * 30) * thrustPower * counterRelief * diveGuardRelief * rodHoldRelief * uncounteredPenalty;
    const pumpTensionRelief = game.pumpReelActive ? 0.65 : 1.0;
    const reelForce = game.reelPower * (isPassiveState ? 22 : (isHeavyAttack ? 52 : (game.counterActive ? 34 : 42))) * pumpTensionRelief;
    const rawTargetTension = (isPassiveState ? 15 : 18) + fishPullTension + reelForce;
    // 대를 들고 버티는 중에는 1호대 허리 탄성이 텐션을 안전권(최대 87%)으로 눌러줌
    const maxSafeTension = rodHoldActive ? lerp(89, 86, rodHoldStrength) : 99;
    const cappedTarget = clamp(rawTargetTension, 18, maxSafeTension);
    const tensionLerpRate = (game.reelPower < 0.05 || isPassiveState || rodHoldActive) ? 8.5 : 5.4;
    game.tension = lerp(game.tension, cappedTarget, dt * tensionLerpRate);
    updateTensionRumble();

    // [첫 처박기] 드랙이 길게 풀림 · 대를 세우고 버티면 드랙이 짧아지다 멎음 (이 구간은 실패 판정 보류)
    if (game.openEvt && game.openEvt.phase === 'dive') {
      const ev = game.openEvt;
      ev.t += dt;
      const evHolding = (game.rodHandleLift > 0.35 || rodHoldActive) && game.reelPower <= 0.38;
      if (evHolding) ev.holdAcc += dt;
      const holdK = clamp(ev.holdAcc / (ev.cine ? 1.4 : 0.9), 0, 1);
      game.tension = Math.max(game.tension, lerp(ev.cine ? 91 : 87, 74, holdK));
      if (game.distance < game.warnDist - 3) game.distance += lerp(ev.cine ? 0.35 : 0.25, 0.0, holdK) * dt;
      game.dangerTime = 0;
      game.backlashAccum = 0;
      game.backlashCooldown = Math.max(game.backlashCooldown, 0.3);
      game.thrashSlip = 0;
      if (ev.t >= ev.diveSec) endOpenEvt();
    }

    const _gBD = window.RPG_GEAR ? window.RPG_GEAR.getBonuses() : null;
    const _effDragSlip = TUNING.fight.dragSlipTension * (1 + (_gBD ? _gBD.reelDrag / 100 : 0));
    let dragSpeed = 0;
    game.dragSlipping = game.tension >= _effDragSlip;
    if (game.dragSlipping) {
      const dragIntensity = clamp((game.tension - _effDragSlip) / 16, 0, 1);
      // 처박기(DIVE_3)는 수직 하강이므로 수평 줄 풀림(dragSpeed)을 억제, 전 구간 대 세워 버티기 시에도 45~55% 제동
      const diveDragScale = isDiveState ? (game.diveGuardActive ? 0.25 : 0.45) : 1.0;
      const holdDragScale = rodHoldActive ? lerp(0.50, 0.34, rodHoldStrength) : 1.0;
      dragSpeed += (game.tension - TUNING.fight.dragSlipTension) * 0.175 * diveDragScale * holdDragScale;
      game.tipTremor = Math.max(game.tipTremor, 0.60 + dragIntensity * 0.60);
      playDragScreech(dragIntensity);
      vibrate([34, 32, 46], 3, 125);
    }

    // 무리한 펌핑·강제 릴링 시 '되치기(반발)' 리스크!
    // 물고기가 아직 힘이 넘치는 강공격(DIVE_3/RUN_SIDE) 중에 성급하게 릴을 강하게 감으면 역습으로 줄이 확 풀림
    const recklessForce = isHeavyAttack && game.fishStamina > 24 && (
      game.reelPower > 0.46 || (game.tension > 78 && game.reelPower > 0.34)
    );
    if (recklessForce && game.backlashCooldown <= 0) {
      const _blK = _gBD ? (1 - _gBD.rodBacklash / 100) : 1;
      game.backlashAccum = (game.backlashAccum || 0) + dt * (0.85 + game.reelPower * 0.95) * _blK;
      if (game.backlashAccum >= TUNING.fight.backlashAccum) {
        game.backlashAccum = 0;
        game.backlashCooldown = TUNING.fight.backlashCooldown;
        const peelM = lerp(1.75, 3.15, sizeRatio);
        game.distance = Math.min(game.escapeDist - 0.4, game.distance + peelM);
        game.tension = Math.min(97, game.tension + 13);
        game.rodPullDown = Math.min(0.70, (game.rodPullDown || 0) + 0.46);
        game.rodLiftNorm = Math.max(0, game.rodLiftNorm - 0.36);
        game.bendVel += 5.2;
        game.tipDipVel += 8.8;
        game.shake = 12.5;
        game.tipTremor = 1.55;
        game.diveGuardAccum = Math.max(0, game.diveGuardAccum - 0.40);
        game.counterHoldAccum = Math.max(0, game.counterHoldAccum - 0.40);
        game.flashColor = '#ef4444';
        game.flashAlpha = 0.18;
        vibrate([70, 28, 150], 4, 0);
        playTone(112, 0.24, 'sawtooth', 0.095, 52);
        playDragTick(1.0);
        playDragScreech(0.95);
        spawnSplash(surf.x, surf.y, 4, 0.95);
      }
    } else {
      game.backlashAccum = Math.max(0, (game.backlashAccum || 0) - dt * 1.15);
    }

    // 대를 들고 버티는 중에는 절대 줄이 터지지 않으며, 무리한 강제 릴링(>0.42) 시에만 위험 누적 (2.5초 여유)
    // 게이지 빨강(92%↑)에서 감고 있으면 위험 누적 — 텐션이 높을수록 빨리 차고(99%면 2배), 빨강에서 내려와도 천천히 빠짐(누적형)
    // 특대물(50cm+) 강돌진·처박기 중 돌발 수중여 쓸림/헤드쉐이크 충격
    const _isMonsterTier = (game.fishTier || 0) >= 3;
    if (_isMonsterTier && (game.fishState === 'RUN_SIDE' || game.fishState === 'DIVE_3') && Math.random() < 0.24 * dt) {
      const guarded = !!(game.counterActive || game.diveGuardActive);
      game.tension = Math.min(99, game.tension + (guarded ? 6.5 : 14.5));
      game.tipTremor = Math.max(game.tipTremor, 1.45);
      game.shake = Math.max(game.shake, guarded ? 6 : 11);
      vibrate(guarded ? 35 : [55, 25, 85], 4, 180);
      playTone(124, 0.16, 'sawtooth', 0.075, 68);
    }

    const _monsterDangerLimit = (_isMonsterTier ? 1.85 : TUNING.fight.dangerSeconds) * (1 + (_gBD ? _gBD.lineDanger / 100 : 0));
    const _redLine = (game.tension >= 92 && !rodHoldActive && game.reelPower > 0.10)
      || (_isMonsterTier && game.tension >= 94 && game.reelPower > 0.25);
    if (_redLine) {
      if (_gBD && _gBD.legLine && !game._legLineSaveUsed && game.dangerTime >= _monsterDangerLimit * 0.85) {
        game._legLineSaveUsed = true; game._legLineSaveRem = 0.04;
      }
      const overK = 1 + (game.tension - 92) / 7;
      const reelK = game.reelPower > 0.42 ? 1.0 : 0.55;
      let effDt = dt;
      if ((game._legLineSaveRem || 0) > 0) {
        effDt = Math.max(0, dt - game._legLineSaveRem);
        game._legLineSaveRem = Math.max(0, game._legLineSaveRem - dt);
      }
      game.dangerTime += effDt * overK * reelK * ftier().snap;      // 큰 고기일수록 빨리 터짐
    } else {
      game.dangerTime = Math.max(0, game.dangerTime - dt * ((rodHoldActive && game.tension < 85) ? 1.3 : (game.reelPower > 0.6 ? 0.0 : (game.tension >= 85 ? 0.35 : 0.7))));
    }

    const escapeDangerRatio = game.distance >= game.warnDist
      ? clamp((game.distance - game.warnDist) / Math.max(1, game.escapeDist - game.warnDist), 0, 1)
      : 0;
    if (game.fishState !== 'THRASH') {
      game.thrashSlip = Math.max(0, game.thrashSlip - dt * 1.4);
    }
    const lineDangerRatio = clamp(game.dangerTime / _monsterDangerLimit, 0, 1);
    const maxDanger = Math.max(lineDangerRatio, escapeDangerRatio * 0.85, game.thrashSlip * 0.9);
    if (maxDanger > 0.05) {
      const pulse = 0.55 + 0.45 * Math.sin(game.time * 16);
      dangerVignette.style.opacity = (maxDanger * pulse).toFixed(3);
    } else {
      dangerVignette.style.opacity = '0';
    }

    if (game.dangerTime >= _monsterDangerLimit && !tutorialAssist()) {
      failFight('SNAPPED', '목줄 터짐', '무리한 릴링으로 과도한 텐션 유지');
      return;
    }

    const kickPulse = isPassiveState ? 0 : Math.max(0, Math.sin(game.fishSwimPhase)) * 0.14;
    const counterArchBoost = game.counterActive ? game.counterStrength * 0.14 : 0;
    const rodHoldArchBoost = rodHoldActive ? rodHoldStrength * 0.16 : 0;
    const _tierT = TUNING.tiers[game.fishTier || 0] || TUNING.tiers[0];
    const _bm = _tierT.bendMul || 1;
    const targetBend = clamp((0.42 + (game.tension / 100) * 0.74 + kickPulse + counterArchBoost + rodHoldArchBoost) * _bm, 0.36, 1.28 * Math.max(1, _bm));
    const targetTipDip = clamp((0.24 + (game.tension / 100) * 0.66 + extraTipDip + kickPulse * 1.4) * _bm, 0.14, Math.min(1.45, 1.32 * Math.max(1, _bm)));
    updateRodSpring(dt, targetBend, targetTipDip);

    if (game.reelPower > 0.05) {
      game.reelSpin += game.reelPower * (game.pumpReelActive ? 42 : (isPassiveState ? 30 : 22)) * dt;
      playReelTick(game.reelPower, game.pumpReelActive || game.counterActive || isPassiveState);
      vibrate(10, 1, lerp(105, 30, game.reelPower));
    }

    // [핵심 물리] 강돌진 중에는 낚싯대가 물고기를 반대편으로 확 끌고 오지 않음!
    // 초반엔 밀리다가(0.75~0.55) 버티기가 누적될수록 제자리에 멈춰 서는(Stall) 묵직한 줄다리기 구현
    // 광폭 수면(2배 폭)에 맞춰 좌우 째기 추진력 상향 -> 시원한 좌우 질주감
    const lateralGain = isFarZone ? 0.62 : (isMidZone ? 0.56 : 0.48);
    let counterBrake = 1.0;
    if (game.counterActive) {
      if (isHeavyLateralSurge) {
        // 3단계 실제 힘싸움: 초반 0.4초 첫 힘 관성(0.72) -> 허리힘 제동(체급별 0.04~0.22)
        const minSlipBySize = lerp(0.04, 0.22, sizeRatio);
        const phaseT = clamp((holdProgress - 0.18) / 0.28, 0, 1);   // 완전 제동까지 약 0.7초
        const stallFactor = lerp(0.72, minSlipBySize, phaseT * phaseT * (3 - 2 * phaseT));
        counterBrake = lerp(0.76, stallFactor, game.counterStrength);
      } else {
        counterBrake = lerp(0.60, 0.18, game.counterStrength);
      }
    }
    // 버티기를 누르는 순간부터 세기에 비례해 최대 22% 즉시 제동 (초반 관성 72%는 유지 → 체급 무게감)
    if (game.counterActive) counterBrake *= (1 - 0.22 * game.counterStrength);
    let lateralSwimVel = swimVecX * thrustPower * lateralGain * lateralSurgeMult * counterBrake;
    // 부드러운 경계: 바깥쪽으로 째는 힘만 FISH_SOFT_X부터 서서히 0으로 (벽에 '쾅' 부딪히지 않음)
    if (Math.sign(lateralSwimVel) === Math.sign(game.fishX)) {
      const kEdge = clamp((Math.abs(game.fishX) - FISH_SOFT_X) / (MAX_FISH_X - FISH_SOFT_X), 0, 1);
      lateralSwimVel *= 1 - kEdge * kEdge * (3 - 2 * kEdge);
    }

    const surfTrailOffset = -game.rodAngle * 0.24 * clamp((3.5 - game.distance) / 3.0, 0, 1);
    // 현재 카메라 시선(cameraPanX)을 기준으로 낚싯대 좌/우 당김 목표 계산
    const rodAnchorX = clamp(game.cameraPanX * 0.45 + game.rodAngle * 0.92 + surfTrailOffset, -MAX_FISH_X + 0.12, MAX_FISH_X - 0.12);
    // [원호 복원 탄성] 반대 버티기가 누적되면 릴을 억지로 감지 않아도 대의 탄성으로 머리를 안쪽으로 돌려세움
    const elasticPull = game.counterActive ? (0.14 * Math.max(0, holdProgress - 0.28) * game.counterStrength) : 0;
    const pullStiffness = isPassiveState
      ? (0.42 + game.reelPower * 0.86)
      : (isHeavyLateralSurge
          ? (0.02 + game.reelPower * 0.04 + elasticPull)
          : (0.10 + game.reelPower * 0.18 + (game.counterActive ? 0.14 * game.counterStrength : 0)));
    const lateralPullVel = (rodAnchorX - game.fishX) * pullStiffness;
    game.fishX = clamp(game.fishX + (lateralSwimVel + lateralPullVel) * dt, -MAX_FISH_X, MAX_FISH_X);

    const closeResistFactor = isCloseZone ? lerp(1.24, 1.04, game.distance / 10.0) : (isMidZone ? 1.12 : 1.0);
    const kickResist = isPassiveState ? 0 : Math.max(0, Math.sin(game.fishSwimPhase)) * (isDiveState ? 0.35 : 0.86) * thrustPower * closeResistFactor;
    const uncounteredPeel = (isHeavyLateralSurge && !game.counterActive)
      ? (edgePeeling ? 1.45 : 0.95) * sizeBoost
      : 0;
    // [처박기 수직 물리화 + 전 구간 대 세워 버티기 제동] 대를 뒤로 당겨 버티면 멀어지는 속도를 45~55% 확실히 제동
    const horizDiveScale = isDiveState ? (game.diveGuardActive ? 0.18 : 0.32) : 1.0;
    const holdEscapeBrake = rodHoldActive ? lerp(0.50, 0.36, rodHoldStrength) : 1.0;
    const fishEscapeSpeed = Math.max(0, oppose) * thrustPower * 1.48 * horizDiveScale * holdEscapeBrake + dragSpeed + uncounteredPeel * holdEscapeBrake;
    let netSpeed = 0;

    if (game.reelPower > 0.08) {
      const alignBonus = lerp(1.30, 0.66, clamp((oppose + 1) * 0.5, 0, 1));
      const zoneReelScale = isCloseZone ? 0.84 : (isMidZone ? 0.88 : 0.95);
      const sizePullPenalty = lerp(1.16, 0.78, sizeRatio) * ftier().reelMul * ((game.fishTier || 0) < 2 ? lerp([1.10, 1.06][game.fishTier || 0], [0.90, 1.02][game.fishTier || 0], clamp((game.fishSize - [20, 30][game.fishTier || 0]) / 10, 0, 1)) : 1);   // 잔챙이는 술술, 같은 체급 안에서도 큰 놈은 묵직
      // 1분(60~80초) 이상 일진일퇴 힘싸움 회수 밸런스: 숨 고르기(1.85)/지침(2.55) 땐 묵직하게 감기고, 강공격(0.62) 땐 버티기 위주!
      const stateBasePull = game.fishState === 'TIRED'
        ? 2.60
        : (game.fishState === 'GLIDE' ? 2.00 : (isHeavyAttack ? 0.62 : 1.45));
      let basePull = stateBasePull * alignBonus * zoneReelScale * sizePullPenalty;
      if (game.counterActive && !isHeavyAttack) basePull *= (1.14 + game.counterStrength * 0.14);
      // [⚡ 펌핑 릴링 보너스] 대를 숙이며 감을 때 일반 릴링 대비 1.80배 빠른 회수!
      if (game.pumpReelActive) basePull *= 1.80;
      netSpeed = -(game.reelPower * basePull) + fishEscapeSpeed + kickResist;
      game.fishStamina = clamp(game.fishStamina - (1.85 + game.reelPower * 2.65) * dt, 0, 260);
    } else {
      netSpeed = fishEscapeSpeed > 0.15 ? fishEscapeSpeed : (isPassiveState ? 0.06 : 0.24);
    }

    game.distance = Math.max(0.25, game.distance + netSpeed * dt);

    if (game.distance >= game.warnDist && game.distance < game.escapeDist) {
      vibrate([45, 55, 45], 3, 220);
    }

    // 90~100m 랜덤 원거리 수중여/구조물 이탈 시 도주 실패 판정 (포인트별 사유)
    if (game.distance >= game.escapeDist) {
      const isPension = playerGear.spotId === 'dolsan_pension';
      const escTitle = isPension ? '구조물 감김' : '수중여 잠입';
      const escSub = isPension
        ? `${game.distance.toFixed(1)}m 닻줄·수중 구조물로 도주`
        : `${game.distance.toFixed(1)}m 먼 여밭에 감겨 도주`;
      failFight('ESCAPED', escTitle, escSub);
      return;
    }

        const closeLiftBoost = lerp(0.75, 1.85, clamp(1 - game.distance / 6.5, 0, 1));
    const diveGuardLift = game.diveGuardActive ? (1.05 * game.diveGuardStrength) : 0;
    const liftForce = (game.reelPower * 1.28 + (game.counterActive ? 0.65 : 0) + diveGuardLift) * closeLiftBoost;
    const effectiveDiveRate = game.diveGuardActive ? fishDiveRate * lerp(0.62, 0.38, game.diveGuardStrength) : fishDiveRate;
    const targetDepthVel = effectiveDiveRate - liftForce + (game.dragSlipping ? 0.55 : 0);
    game.depthVel = lerp(game.depthVel, targetDepthVel, dt * 4.5);

    // 거리 비례 수심 하한선: 중·원거리(10m+)에서는 수중에서 묵직하게 끌려오다 6m 안쪽부터 수면 부상!
    const minAllowedDepth = game.distance <= 5.5
      ? 0.12
      : clamp(0.12 + (game.distance - 5.5) * 0.18, 0.12, 2.45);
    const maxAllowedDepth = clamp(0.45 + game.distance * 0.52, 0.35, game.maxDepthMeters);
    game.depthMeters = clamp(game.depthMeters + game.depthVel * dt, minAllowedDepth, maxAllowedDepth);

    // [50대 첫 대면] 처음 수면 가까이 왔을 때: 큰 실루엣 + 은빛 옆구리 + 짧은 슬로모션
    if (game.fishTier === 3 && !game.faceShown && (!game.openEvt || game.openEvt.phase === 'done') &&
        game.distance <= 14.5 && game.depthMeters <= 2.6) {
      game.faceShown = true;
      game.faceTimer = 1.6;
      triggerSlowMo('first_face', 0.95, 0.32, 1.08, 0, 'trophy');
      game.flankFlash = 1.0;
      game.fishRoll3D = -(game.fishSideSign || 1) * 0.62;
      vibrate([60, 120, 90], 4, 0);
      const sN = getWaterEntryPos();
      spawnRipple(sN.x, sN.y, 54, 0.7);
      spawnBubble(sN.x, sN.y + 12, 1.0, sN.y);
    }
    if (game.wasDeep && game.depthMeters <= 1.5) {
      game.wasDeep = false;
      game.surfaceNoticeTimer = 1.6;
      game.flankFlash = 1.0;
      const surfNow = getWaterEntryPos();
      spawnSplash(surfNow.x, surfNow.y, 12, 1.15);
      spawnRipple(surfNow.x, surfNow.y, 48, 0.76);
      spawnFoamBurst(surfNow.x, surfNow.y, surfNow.scale * 1.2);
      playWaterThrash(0.85);
      vibrate([35, 30, 55], 3, 120);
    } else if (!game.wasDeep && game.depthMeters >= 2.6) {
      game.wasDeep = true;
    }

    const surfNow = getWaterEntryPos();
    const fpNow = getSubmergedFishPos(surfNow);
    const bubbleRate = game.depthMeters > 3.5 ? 15 : ((game.fishState === 'TIRED' || game.fishState === 'GLIDE') ? 5 : 14);
    if (Math.random() < dt * bubbleRate) {
      spawnBubble(fpNow.x, fpNow.y, fpNow.scale, surfNow.y);
    }
    if (game.depthMeters < 1.8 && game.fishState !== 'TIRED' && game.fishState !== 'GLIDE' && Math.random() < dt * 16) {
      spawnSplash(surfNow.x, surfNow.y, 2, 0.75);
      if (Math.random() < 0.4) spawnFoamBurst(surfNow.x, surfNow.y, surfNow.scale * 0.85);
      // 수면 근처 저항(RUN_SIDE/RESIST/DIVE_3/THRASH) 시 파닥파닥 물보라 사운드 연속 재생!
      const surfInt = clamp(lerp(0.95, 0.58, game.depthMeters / 1.8), 0.55, 1.0);
      playWaterThrash(surfInt);
    } else if (game.depthMeters <= 0.95 && Math.random() < dt * 7.5) {
      // 수면 바로 위 부상(GLIDE/TIRED/랜딩 직전)에도 간헐적 꼬리 파닥임 소리 재생
      spawnSplash(surfNow.x, surfNow.y, 1, 0.55);
      playSurfaceFlap(0.55);
      if (Math.random() < 0.45) playWaterThrash(0.52);
    }
    // 발앞 수면 부상 시 꼬리·지느러미에서 떨어지는 미세 물방울 연출
    if (game.distance <= 1.6 && game.depthMeters <= 0.35 && Math.random() < dt * 12) {
      const dropX = fpNow.x - Math.cos(game.fishHeading) * (40 + Math.random() * 55) * fpNow.scale;
      const dropY = fpNow.y - Math.sin(game.fishHeading) * (40 + Math.random() * 55) * fpNow.scale;
      game.splashParticles.push({
        x: dropX + (Math.random() - 0.5) * 10,
        y: dropY + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 14,
        vy: 18 + Math.random() * 28,
        life: 0.25 + Math.random() * 0.22,
        maxLife: 0.47,
        size: 1.4 + Math.random() * 1.4
      });
    }

    const canLandNow = (game.distance <= 1.15 && game.depthMeters <= 1.25);
    if (canLandNow !== game.landingReady) {
      game.landingReady = canLandNow;
      landingOverlay.classList.toggle('show', canLandNow);
      if (canLandNow) vibrate([24, 30, 42], 3, 250);
    }

    // 수중여(암초) 그림자 가시도 업데이트: 10.5m 안쪽으로 들어올수록 수중 암초 실루엣이 서서히 드러남
    const targetReefAlpha = clamp((10.8 - game.distance) / 6.5, 0, 1);
    game.reefShadowAlpha = lerp(game.reefShadowAlpha, targetReefAlpha, dt * 3.2);

    // HUD 업데이트 (텍스트 알림 제거 -> 거리/수심 숫자 및 낚싯대·낚싯줄·수면 시각 연출에 집중)
    const isEscapeWarn = game.distance >= game.warnDist || edgePeeling || game.thrashSlip > 0.25;
    distVal.textContent = `${game.distance.toFixed(1)}m`;
    depthVal.textContent = `수심 ${game.depthMeters.toFixed(1)}m`;
    depthVal.className = 'depth-pill' +
      (game.depthMeters <= 1.5 ? ' shallow' : (game.fishState === 'DIVE_3' ? ' diving' : ''));
    distBox.classList.toggle('escape-warn', isEscapeWarn);
    distBox.classList.toggle('counter-ok', !isEscapeWarn && (game.counterActive || game.diveGuardActive || game.pumpReelActive));

    const tPct = clamp(game.tension, 0, 100);
    tensionFill.style.height = `${tPct}%`;
    tensionFill.style.background = tPct >= 92 ? '#ef4444' : (tPct >= 80 ? '#f59e0b' : '#22c55e');
    if (tensionGaugeBox) tensionGaugeBox.classList.toggle('drag-danger', game.state === 'FIGHTING' && tPct >= 85);
    if (tensionGaugeBox) tensionGaugeBox.classList.toggle('hud-warn', game.state === 'FIGHTING' && tPct >= 70);

    const rPct = clamp(game.reelPower * 100, 0, 100);
    reelFill.style.height = `${rPct}%`;

    // 상단 미니멀 방향 인디케이터 & 화면 밖 이탈 가장자리 긴장 글로우 업데이트
    const fishPct = clamp(50 + (game.fishX / MAX_FISH_X) * 46, 4, 96);
    const viewPct = clamp(50 + (game.cameraPanX / MAX_FISH_X) * 46, 16, 84);
    panCompassFish.style.left = `${fishPct.toFixed(1)}%`;
    panCompassView.style.left = `${viewPct.toFixed(1)}%`;
    panCompassFish.classList.toggle('edge', Math.abs(game.fishX) >= CAM_DEADZONE + 0.20);

    const offLeft = clamp((-game.fishX - (CAM_DEADZONE + 0.08)) / 0.85, 0, 1);
    const offRight = clamp((game.fishX - (CAM_DEADZONE + 0.08)) / 0.85, 0, 1);
    const edgePulse = 0.72 + 0.28 * Math.sin(game.time * 12);
    edgeGlowLeft.style.opacity = (offLeft * edgePulse).toFixed(3);
    edgeGlowRight.style.opacity = (offRight * edgePulse).toFixed(3);
  }

  /* ---------------- 3단계 심도 가시성 계산 ---------------- */
  function computeFishVisibility() {
    const th = getActiveTheme();
    const clarity = th.waterClarity || 1.0;
    const d = game.depthMeters / clarity;
    let depthVis = 1.0;
    if (d >= 4.2) {
      depthVis = lerp(0.18, 0.0, (d - 4.2) / 3.2);
    } else if (d >= 1.5) {
      depthVis = lerp(0.84, 0.18, (d - 1.5) / 2.7);
    } else {
      depthVis = lerp(1.0, 0.84, d / 1.5);
    }

    const distVis = game.distance >= 14.0
      ? lerp(0.38, 0.06, (game.distance - 14.0) / 15.0)
      : lerp(1.0, 0.38, clamp((game.distance - 6.5) / 7.5, 0, 1));

    const faceB = (game.faceTimer > 0) ? clamp(game.faceTimer / 0.5, 0, 1) * 0.78 : 0;
    const vis = clamp(Math.max(depthVis * distVis, faceB), 0, 1);
    const detailMix = clamp(1 - (d - 1.2) / 2.8, 0.12, 1) * clamp(1 - (game.distance - 8.5) / 8.0, 0.35, 1);
    return { vis, detailMix };
  }

