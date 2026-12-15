/* ON THE LINE · js/15-fish-tier-drama.js — 원본 메인 스크립트 10041~10507줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ================= v68: 씨알 등급 손맛 · 대물 입질 복선 · 50대 챔질 연출 ================= */
  function fishTierOf(cm) { return cm >= 50 ? 3 : (cm >= 40 ? 2 : (cm >= 30 ? 1 : 0)); }

  function rollFishSize(dist) {
    if (TUNING.debugForceCm > 0) return Number(Number(TUNING.debugForceCm).toFixed(1));
    const sp = getActiveSpecies();
    const isTrophyZone = dist >= 22.0;
    const isPerfectCast = dist >= 25.0;
    const tiers = isTrophyZone ? sp.sizeTiersTrophy : sp.sizeTiersStable;
    // Perfect! 캐스팅 시 대물 구간 가중치 보너스
    let roll = isPerfectCast ? Math.min(0.999, Math.random() * 0.88 + 0.12) : Math.random();
    const _gB = window.RPG_GEAR ? window.RPG_GEAR.getBonuses() : null;
    const _rulerBias = _gB ? ((_gB.rate40 * 0.0045) + (_gB.rate50 * 0.006)) : 0;
    roll = Math.min(0.999, roll + ((BITE_PROFILE[playerGear.themeId] || {}).trophyBias || 0) + _rulerBias);
    if (tutorialAssist()) roll = Math.min(roll, 0.42);
    let chosenTier = tiers[0];
    for (const tier of tiers) {
      if (roll <= tier.weight) { chosenTier = tier; break; }
      roll -= tier.weight;
    }
    const rawSize = chosenTier.min + Math.random() * (chosenTier.max - chosenTier.min);
    return Number(rawSize.toFixed(1));
  }

  function computeBiteParams() {
    const t = game.biteTier || 0;
    const late = (t === 2 && game.pendingFishSize >= TUNING.late40.fromCm) ? TUNING.late40 : null;
    const p = Object.assign({}, TUNING.tiers[t] || TUNING.tiers[0], late || {});
    p.heavy = (t === 3) || !!late;
    const _gB = window.RPG_GEAR ? window.RPG_GEAR.getBonuses() : null;
    if (_gB && typeof p.holdSec === 'number') {
      const _isToughTheme = (playerGear.themeId === 'yeosu_rough_swell' || playerGear.themeId === 'yeosu_night_lamp');
      p.holdSec = p.holdSec * (1 + _gB.floatHold / 100) + (_gB.legFloat && _isToughTheme ? 0.12 : 0);
    }
    return p;
  }

  // 입질 시작: 이번에 물 고기의 크기를 먼저 정하고, 등급에 맞춰 예신·본신·복선을 준비
  function prepareBite() {
    game.pendingFishSize = rollFishSize(game.castDistance);
    game.biteTier = fishTierOf(game.pendingFishSize);
    game.bp = computeBiteParams();
    game.bigSink = null;
    game.preHoldTimer = 0;
    game.bobberSlideX = 0;
    game.bobberFade = 1;
    game.omen = null;
    const pb = game.bp.preBites;
    game.preBitesLeft = tutorialAssist() ? 1 : pb[0] + Math.floor(Math.random() * (pb[1] - pb[0] + 1));
    const _gB2 = window.RPG_GEAR ? window.RPG_GEAR.getBonuses() : null;
    const _isTough = (playerGear.themeId === 'yeosu_rough_swell' || playerGear.themeId === 'yeosu_night_lamp');
    const _floatWaitK = _gB2 ? (1 - (_gB2.floatWait / 100) - (_gB2.legFloat && _isTough ? 0.025 : 0)) : 1;
    if (_gB2 && _gB2.floatPrebite > 0 && game.preBitesLeft > 1 && Math.random() < (_gB2.floatPrebite / 100) * 8) {
      game.preBitesLeft = Math.max(1, game.preBitesLeft - 1);
    }
    const waitMult = ((BITE_PROFILE[playerGear.themeId] || {}).waitMult || 1) * Math.max(0.95, _floatWaitK);
    game.nextBiteEvent = tutorialAssist() ? (1.1 + Math.random() * 0.5) : (0.85 + Math.random() * 0.95) * waitMult;
    if (game.biteTier === 3 && !tutorialAssist()) {
      const O = TUNING.omen;
      game.omen = {
        start: (O.startMin + Math.random() * O.startRand) * waitMult, dur: (O.stillSec + O.lineSec + O.flashSec + O.gapSec), t: 0,
        active: false, done: false, duckOn: false,
        still: 0, line: 0, flash: 0, lineKicked: false, flashKicked: false,
        flashDx: (Math.random() - 0.5) * 2, flashTilt: Math.random() < 0.5 ? -1 : 1
      };
      game.nextBiteEvent = game.omen.start + game.omen.dur + 0.35;
    }
  }

  // ---- 50대 복선 1: 찌 아래를 천천히 도는 큰 그림자
  // ---- 50대 복선: ① 찌가 파도를 안 탐 → ② 원줄이 스윽 펴짐 → ③ 물속 은빛 한 번
  function updateOmen(dt, landing) {
    const o = game.omen;
    if (!o || o.done) return;
    if (game.waitElapsed < o.start) return;
    const O = TUNING.omen;
    o.active = true;
    o.duckOn = true;
    o.t += dt;
    const t = o.t;
    // ① 찌 멈춤: 주변 물결은 출렁여도 찌만 붙잡힌 듯 고요 (이후 입질 끝까지 유지)
    o.still = Math.max(o.still, clamp(t / 0.6, 0, 1));
    // ② 원줄 펴짐: 늘어져 있던 원줄이 천천히 일직선, 초릿대 끝이 살짝 끌림
    if (t >= O.stillSec) {
      const lp = clamp((t - O.stillSec) / O.lineSec, 0, 1);
      o.line = Math.max(o.line, lp * lp * (3 - 2 * lp));
      if (!o.lineKicked) {
        o.lineKicked = true;
        vibrate([130], 2, 0);
        playTone(84, 0.7, 'sine', 0.07, 62);
        game.tipDipVel += 2.6;
      }
    }
    // ③ 은빛 번쩍: 찌 아래 깊은 곳에서 옆구리 반사가 물결에 일그러진 채 한 번
    const fs = O.stillSec + O.lineSec;
    if (t >= fs && t < fs + O.flashSec) {
      o.flash = Math.sin(clamp((t - fs) / O.flashSec, 0, 1) * Math.PI);
      if (!o.flashKicked) { o.flashKicked = true; playTone(1480, 0.5, 'sine', 0.010, 1720); }
    } else {
      o.flash = 0;
    }
    if (t >= o.dur) { o.active = false; o.done = true; o.flash = 0; }
  }

  function drawOmenFlash() {
    const o = game.omen;
    if (!o || !(o.flash > 0.01) || game.state !== 'WAITING') return;
    const landing = getSurfacePosAtDistance(game.castDistance, game.castAimX);
    const sc = landing.scale;
    const len = Math.max(58, 128 * sc);
    const hgt = len * 0.32;
    const side = o.flashDx >= 0 ? 1 : -1;
    const cx = landing.x + side * len * (0.45 + Math.abs(o.flashDx) * 0.2);
    const cy = landing.y + Math.max(20, 40 * sc);
    const a = o.flash;
    const tilt = o.flashTilt * lerp(-0.25, 0.25, 1 - a);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // 물속에 번지는 은은한 빛무리
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, len * 0.85);
    halo.addColorStop(0, `rgba(170, 205, 228, ${(0.20 * a).toFixed(3)})`);
    halo.addColorStop(1, 'rgba(170, 205, 228, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.ellipse(cx, cy, len * 0.85, len * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    // 물결 굴절: 가로로 얇게 썬 조각들이 서로 어긋나며 일렁임
    const slices = 6;
    for (let i = 0; i < slices; i++) {
      const v = (i + 0.5) / slices - 0.5;
      const wob = Math.sin(game.time * 9.5 + i * 1.7) * len * 0.07;
      const sw = Math.sqrt(Math.max(0, 1 - (v * 2) * (v * 2)));
      const sx = cx + wob + v * hgt * Math.sin(tilt) * 2;
      const sy = cy + v * hgt;
      const rx = len * 0.5 * sw;
      if (rx < 1) continue;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, rx);
      g.addColorStop(0, `rgba(238, 247, 253, ${(0.62 * a).toFixed(3)})`);
      g.addColorStop(0.5, `rgba(196, 220, 236, ${(0.34 * a).toFixed(3)})`);
      g.addColorStop(1, 'rgba(160, 200, 225, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, Math.max(1.2, hgt / slices * 1.35), tilt, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---- 본신 진입 (모든 등급 공통, 잠기는 속도만 등급별)
  function enterBiteReady(landing) {
    const tp = game.bp || TUNING.tiers[0];
    game.state = 'BITE_READY';
    if (game.biteTier !== 3) {
      game.bobberDip = Math.max(game.bobberDip, 9);
      game.bobberDipTarget = 29;
    }
    game.biteSinkSec = tp.biteSinkSec || 0.55;
    game.hookWindow = tutorialAssist() ? 4.2 : (game.biteTier === 3 ? TUNING.bigSink.hookWindow : 1.65);
    game.hookElapsed = 0;
    gyro.hookStartBeta = gyro.rawBeta;
    game.shake = 6.5;
    game.bendVel += 4.8;
    game.tipDipVel += 8.2;
    hitOverlay.classList.add('show');
    biteVignette.style.opacity = '0.78';
    vibrate([75, 22, 150], 4, 0);
    playBiteSubPulse();
    playTone(460, 0.14, 'triangle', 0.065, 240);
    if (game.biteTier !== 3) {
      spawnSplash(landing.x, landing.y, 13, 1.25);
      spawnRipple(landing.x, landing.y, 44, 0.75);
    } else {
      spawnRipple(landing.x + (game.bobberSlideX || 0), landing.y, 40, 0.6);
    }
    spawnBubble(landing.x, landing.y + 10, 0.9, landing.y);
    spawnBubble(landing.x + 3, landing.y + 14, 0.75, landing.y);
  }

  // ---- 50대 복선 3: 찌가 멈추지 않고 끝까지 사라지며 원줄이 비스듬히 끌려 나감
  function startBigSink(landing) {
    game.bigSink = { t: 0, dur: TUNING.bigSink.dur, startDip: game.bobberDip, dir: Math.random() < 0.5 ? -1 : 1, rip: 0 };
    game.preHoldTimer = 0;
    game.preBiteTension = 1.0;
    playTone(72, 0.9, 'sine', 0.09, 48);
    vibrate([160], 3, 0);
  }
  function updateBigSink(dt, landing) {
    const b = game.bigSink;
    b.t += dt;
    const p = clamp(b.t / b.dur, 0, 1);
    const e = p * p * (3 - 2 * p);
    game.bobberDipTarget = lerp(b.startDip, 62, e);
    game.bobberDip = lerp(game.bobberDip, game.bobberDipTarget, dt * 6.0);
    game.bobberSlideX = b.dir * e * 30 * landing.scale;
    game.bobberFade = lerp(1, 0.14, clamp((p - 0.35) / 0.65, 0, 1));
    game.preBiteTension = 1.0;
    biteVignette.style.opacity = (0.46 + 0.26 * e).toFixed(3);
    updateRodSpring(dt, 0.18 + e * 0.44, 0.30 + e * 0.78);
    triggerDragBurst(0.12, 0.16 + e * 0.30);
    b.rip -= dt;
    if (b.rip <= 0) {
      b.rip = 0.09;
      spawnRipple(landing.x + game.bobberSlideX, landing.y + 2, 16 + e * 14, 0.42);
    }
    if (Math.random() < dt * 10) spawnBubble(landing.x + game.bobberSlideX, landing.y + game.bobberDip * 0.7, 0.7, landing.y);
    vibrate(22 + Math.round(e * 30), 2, 210);
    if (b.t >= b.dur) {
      game.bigSink = null;
      enterBiteReady(landing);
    }
  }

  // ---- 챔질 직후 연출 (30대: 잠깐 버팀 / 40대: 묵직하게 버팀 + 첫 처박기 / 50대: 무게 → 대가리짓 → 첫 처박기)
  function setFightHudAlpha(a) {
    const v = String(a);
    centerHud.style.opacity = v;
    tensionGaugeBox.style.opacity = v;
    reelGaugeBox.style.opacity = v;
    panCompass.style.opacity = v;
  }
  function setupOpenEvt() {
    game.faceShown = false;
    game.faceTimer = 0;
    game.openEvt = null;
    const T = TUNING.tiers[game.fishTier || 0] || TUNING.tiers[0];
    if (tutorialAssist() || (!T.holdSec && !T.diveSec)) return;
    const ev = {
      tier: game.fishTier, phase: T.holdSec ? 'weight' : 'dive', t: 0,
      holdSec: T.holdSec || 0, nodSec: T.nodSec || 0, diveSec: T.diveSec || 0,
      holdAcc: 0, nods: 0, creakT: 0, cine: game.fishTier === 3, hudBack: false
    };
    game.openEvt = ev;
    if (ev.cine) {
      game.shake = 2;
      game.flashAlpha = 0;
      setFightHudAlpha(0.18);
      triggerHitStop(0.22);
      vibrate(340, 5, 0);
      playTone(58, 1.1, 'sine', 0.17, 40);
      // [v83] 5짜 등장씬 전용: 히트 직후 ~ 본격 파이트 진입(weight/nod/dive) 전까지 이어지는 피아노줄 울림
      const introDur = Math.max(0.75, (ev.holdSec || 0) + (ev.nodSec || 0) + 0.35);
      const ac = ensureAudio();
      if (ac) {
        const t0 = ac.currentTime + 0.08;
        const humBus = ac.createGain();
        humBus.gain.setValueAtTime(0.0001, t0);
        humBus.gain.linearRampToValueAtTime(0.022, t0 + 0.18);
        humBus.gain.setValueAtTime(0.020, t0 + introDur * 0.72);
        humBus.gain.exponentialRampToValueAtTime(0.0001, t0 + introDur);

        const bp = ac.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2150, t0);
        bp.frequency.linearRampToValueAtTime(2480, t0 + introDur);
        bp.Q.value = 14.0;

        const oscA = ac.createOscillator();
        oscA.type = 'sine';
        oscA.frequency.setValueAtTime(2120, t0);
        oscA.frequency.linearRampToValueAtTime(2420, t0 + introDur);

        const oscB = ac.createOscillator();
        oscB.type = 'triangle';
        oscB.frequency.setValueAtTime(2127, t0);
        oscB.frequency.linearRampToValueAtTime(2429, t0 + introDur);

        const mixB = ac.createGain();
        mixB.gain.value = 0.45;

        oscA.connect(bp);
        oscB.connect(mixB);
        mixB.connect(bp);
        bp.connect(humBus);
        humBus.connect(ac.destination);

        oscA.start(t0);
        oscB.start(t0);
        oscA.stop(t0 + introDur + 0.05);
        oscB.stop(t0 + introDur + 0.05);
      }
      playCarbonCreak(0.9);
    }
    if (ev.phase === 'dive') beginEvtDive();
  }

  function updateOpenHold(dt) {
    const ev = game.openEvt;
    if (!ev || (ev.phase !== 'weight' && ev.phase !== 'nod')) return false;
    ev.t += dt;
    // 손잡이는 들려도 초릿대는 고기 무게에 붙들려 서지 않음
    const rawLiftDeg = isGyroActive() ? (gyro.rawBeta - gyro.zeroBeta) : (pointer.touchLift * 24);
    const rawTargetLift = isGyroActive() ? clamp((rawLiftDeg - 5) / 17, 0, 1) : clamp(pointer.touchLift, 0, 1);
    game.rodHandleLift = lerp(game.rodHandleLift || 0, rawTargetLift, clamp(dt * 14.5, 0, 1));
    game.prevRodLiftNorm = game.rodLiftNorm;
    game.rodLiftNorm = lerp(game.rodLiftNorm || 0, Math.min(rawTargetLift, 0.10), clamp(dt * 1.5, 0, 1));
    game.rodLiftLoad = lerp(game.rodLiftLoad || 0, clamp((game.rodHandleLift - game.rodLiftNorm) * 1.65, 0, 1), clamp(dt * 11, 0, 1));
    const steerInput = isGyroActive() ? gyro.norm : pointer.touchSteer;
    game.rodAngle = lerp(game.rodAngle, steerInput * 0.25, dt * 2.0);
    const cine = ev.cine;
    let tb;
    let tt;
    if (ev.phase === 'weight') {
      const holdP = clamp(ev.t / Math.max(0.01, ev.holdSec), 0, 1);
      tb = lerp(0.95, cine ? 1.38 : 1.18, Math.pow(holdP, 0.7));
      tt = lerp(0.90, cine ? 1.36 : 1.15, holdP);
      game.tension = lerp(game.tension, cine ? 90 : 84, dt * 3.0);
      ev.creakT -= dt;
      if (ev.creakT <= 0) {
        ev.creakT = cine ? 0.55 : 0.40;
        playCarbonCreak(0.75 + (game.rodLiftLoad || 0) * 0.25);
      }
      if (game.reelPower > 0.30) playDragTick(0.6); // 감아도 안 감기고 드랙만 끊어 울림
      if (ev.t >= ev.holdSec) {
        if (ev.nodSec > 0) { ev.phase = 'nod'; ev.t = 0; } else { beginEvtDive(); }
      }
    } else {
      // 대가리짓: 느리고 무겁게 '꾹… 꾹…'
      tb = cine ? 1.36 : 1.18;
      tt = 1.30;
      const nodTimes = [0.12, 0.60];
      if (ev.nods < 2 && ev.t >= nodTimes[ev.nods]) {
        ev.nods++;
        game.tipDipVel += 10.5;
        game.bendVel += 3.4;
        game.headShake = 1.0;
        game.shake = Math.max(game.shake, 4);
        vibrate(cine ? 120 : 80, 4, 0);
        playTone(92, 0.34, 'sine', 0.13, 60);
        const sN = getWaterEntryPos();
        spawnRipple(sN.x, sN.y, 26, 0.5);
        spawnBubble(sN.x, sN.y + 10, 0.8, sN.y);
      }
      game.tension = lerp(game.tension, 88 + Math.sin(ev.t * 6) * 3, dt * 3.0);
      if (ev.t >= ev.nodSec) beginEvtDive();
    }
    updateRodSpring(dt, tb, tt);
    game.dangerTime = 0;
    const tPct = clamp(game.tension, 0, 100);
    tensionFill.style.height = `${tPct}%`;
    tensionFill.style.background = tPct >= 92 ? '#ef4444' : (tPct >= 80 ? '#f59e0b' : '#22c55e');
    return true;
  }

  function beginEvtDive() {
    const ev = game.openEvt;
    if (!ev) return;
    if (!ev.diveSec) { endOpenEvt(); return; }
    ev.phase = 'dive';
    ev.t = 0;
    ev.holdAcc = 0;
    game.fishState = 'DIVE_3';
    game.fishStateTimer = ev.diveSec + 0.4;
    game.lastStateWasHeavy = true;
    game.divePulseCount = 0;
    game.divePulseTimer = 0.05;
    game.diveGuardAccum = 0;
    game.depthVel += 1.0;
    game.bendVel += 3.0;
    game.tipDipVel += 6.0;
    triggerDragBurst(0.5, 0.95);
    if (ev.cine) vibrate([200, 40, 260], 5, 0);
  }

  function endOpenEvt() {
    const ev = game.openEvt;
    if (!ev) return;
    ev.t = 0;
    ev.phase = ev.cine ? 'settle' : 'done';
  }

  // 매 프레임(실시간): 첫 처박기 뒤 정적 → 소리·HUD 복귀, 배경음 잦아듦, 첫 대면 타이머
  function updateEvtGlobal(rawDt) {
    const ev = game.openEvt;
    if (ev && ev.phase === 'settle') {
      ev.t += rawDt;
      if (ev.t >= 0.5 && !ev.hudBack) { ev.hudBack = true; if (game.state === 'FIGHTING') setFightHudAlpha(1); }
      if (ev.t >= 1.2) ev.phase = 'done';
    }
    if (game.faceTimer > 0) game.faceTimer = Math.max(0, game.faceTimer - rawDt);

    let tgt = 0;
    if ((game.state === 'WAITING' || game.state === 'BITE_READY') && game.omen && game.omen.duckOn) tgt = 0.75;
    if (game.state === 'FIGHTING' && ev && ev.cine) {
      if (ev.phase === 'weight' || ev.phase === 'nod' || ev.phase === 'dive') tgt = 0.92;
      else if (ev.phase === 'settle') tgt = ev.t < 0.5 ? 1.0 : 0;
    }
    if (game.faceTimer > 0) tgt = Math.max(tgt, 0.65);
    ambDuckTarget = tgt;
    ambDuck = lerp(ambDuck, ambDuckTarget, clamp(rawDt * (ambDuckTarget > ambDuck ? 2.6 : 1.4), 0, 1));
  }

  function evtZoomTarget() {
    const ev = game.openEvt;
    if (game.state === 'FIGHTING' && ev && ev.cine) {
      if (ev.phase === 'weight') return lerp(1.02, 1.07, clamp(ev.t / Math.max(0.01, ev.holdSec), 0, 1));
      if (ev.phase === 'nod') return 1.08;
      if (ev.phase === 'dive') return 1.11;
    }
    if (game.state === 'WAITING' && game.bigSink) return 1.05;
    if (game.state === 'WAITING' && game.omen && game.omen.active) return 1.035;
    return 0;
  }

  // ---- 50대 계측: 크기 숫자가 굴러가며 공개
  function revealSizeCountUp(finalCm) {
    const t0 = performance.now();
    const from = Math.max(30, finalCm - 14);
    const dur = 1300;
    const step = (now) => {
      const p = clamp((now - t0) / dur, 0, 1);
      const e = 1 - Math.pow(1 - p, 3);
      resultSize.textContent = `${(from + (finalCm - from) * e).toFixed(1)} cm`;
      if (p < 1) requestAnimationFrame(step);
      else {
        resultSize.textContent = `${finalCm.toFixed(1)} cm`;
        vibrate([30, 40, 80], 4, 0);
      }
    };
    resultSize.textContent = `${from.toFixed(1)} cm`;
    setTimeout(() => requestAnimationFrame(step), 350);
  }

  /* ================= v69: 파이팅 낚싯대 휨 보정 ================= */
  // 손잡이(화면 오른쪽 아래)에서 올라간 대가, 원줄에 끌려 꼭짓점에서 다시 손잡이 쪽으로 접혀 내려오면
  // 대 몸통과 겹쳐 '∧'로 꺾여 보임. 이때 초릿대 끝을 꼭짓점 바로 아래(물 쪽)로 제한하고,
  // 꼭짓점에서 초릿대까지 매끄럽게 아래로 숙이는 곡선으로 바꿈. (반대쪽으로 열리는 정상 아치는 그대로)
  function antiFoldRod(p0, p1, p2, p3) {
    const R = TUNING.rod;
    let ax = p0.x;
    let ay = p0.y;
    for (let i = 1; i <= 24; i++) {
      const q = cubicPt(p0, p1, p2, p3, i / 24);
      if (q.y < ay) { ay = q.y; ax = q.x; }
    }
    const lean = (ax - p0.x) < 0 ? -1 : 1;      // -1: 위로 갈수록 왼쪽으로 기운 대
    const back = (p3.x - ax) * (-lean);        // +: 초릿대가 손잡이 쪽으로 되접힘
    const drop = p3.y - ay;                    // +: 초릿대가 꼭짓점보다 아래
    const foldK = clamp(back / (W * R.foldBlendW), 0, 1) * clamp(drop / (H * 0.03), 0, 1);
    if (foldK <= 0) return { p2, p3 };
    // 꼭짓점(=조작한 기울기)과 허리 곡선은 그대로 두고, 되접혀 내려오는 초릿대 끝만 짧게 줄여 둥근 끝으로
    const n3 = {
      x: lerp(p3.x, ax + (-lean) * Math.min(back, W * R.foldBackMax), foldK),
      y: lerp(p3.y, Math.min(p3.y, ay + H * R.foldDrop), foldK)
    };
    return { p2, p3: n3 };
  }

  /* ================= v70: 자이로 좌우 판정 ================= */
  // 기기 좌표에서 본 '위쪽(중력 반대)' 벡터 u = (-sinγ·cosβ, sinβ, cosγ·cosβ) (W3C Z-X'-Y'' 오일러)
  // 화면 평면에서의 기울어짐 = atan2(-u.x, u.y) → 오른쪽으로 돌리면 +, 왼쪽은 −.
  // 오일러 분해 방식(β가 90°를 넘어가며 β/γ가 뒤집혀 보고되는 경우)과 무관하게 같은 값이 나옴.
  // 폰을 거의 눕힌 자세(β < 15~30°)에서는 화면 평면 투영이 불안정하므로 기존 감마로 자연스럽게 넘겨줌.
  function steerAngleFromOrientation(betaDeg, gammaDeg) {
    const b = betaDeg * Math.PI / 180;
    const g = gammaDeg * Math.PI / 180;
    const ux = Math.sin(g) * Math.cos(b);
    const uy = Math.sin(b);
    const roll = Math.atan2(ux, Math.abs(uy)) * 180 / Math.PI;
    const w = clamp((Math.abs(uy) - 0.26) / (0.5 - 0.26), 0, 1);
    return lerp(gammaDeg, roll, w);
  }

  updateRivalTargetBar();

  syncCastModeUI();
  requestAnimationFrame(update);

