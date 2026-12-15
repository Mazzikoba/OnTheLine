/* ON THE LINE · js/09-render-scene.js — 원본 메인 스크립트 4805~7085줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* 실사 찌·바늘 스프라이트 (배경 제거된 사진) */
  const TACKLE_IMG = {
    float: Object.assign(new Image(), { decoding: 'async', src: './assets/img/float_real.webp' }),
    hook: Object.assign(new Image(), { decoding: 'async', src: './assets/img/hook_real.webp' }),
    floatCache: new Map()
  };
  const tackleReady = (img) => img.complete && img.naturalWidth > 0;
  // 찌 스킨 색(윗부분) + 수중 굴절색을 입힌 찌 사진 (조합별 1회 생성 후 캐시)
  function getFloatSprite(topTint, underwater) {
    const img = TACKLE_IMG.float;
    if (!topTint && !underwater) return img;
    const key = (topTint || '') + '|' + (underwater ? 1 : 0);
    let cv = TACKLE_IMG.floatCache.get(key);
    if (cv) return cv;
    cv = document.createElement('canvas');
    cv.width = img.naturalWidth; cv.height = img.naturalHeight;
    const c = cv.getContext('2d');
    c.drawImage(img, 0, 0);
    if (topTint) {
      c.globalCompositeOperation = 'color';
      c.fillStyle = topTint;
      c.fillRect(0, 0, cv.width, cv.height * 0.56); // 윗부분(주황 도장)만
    }
    if (underwater) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(7, 74, 88, 0.55)';
      c.fillRect(0, 0, cv.width, cv.height);
    }
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(img, 0, 0);
    TACKLE_IMG.floatCache.set(key, cv);
    return cv;
  }

  /* 실사 낚싯대 텍스처 — 장착한 낚싯대 등급별 (가로로 미리 돌려둔 띠 이미지: x = 버트캡에서 멀어지는 방향, 위쪽 = 광원 쪽)
     - rod_butt_tN: 버트캡~릴시트~원대 하단 (0 ~ 약 1.09m), 1m당 BUTT_PPM px, 릴시트 중심 = 0.55m
     - rod_butt_tN_mask: 금속 링·후드 위치 (스킨 포인트 색이 들어가는 곳)
     - rod_blank_tN: 블랭크 반복 타일
     등급: 0 일반 NEXFISH · 1 고급 SEAWORKS · 2 희귀 TIDELINE · 3 영웅 AQUARISE · 4 전설 DEEPSTRIKE */
  const ROD_TIER_KEYS = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
  const ROD_TEX = {
    tiers: ROD_TIER_KEYS.map((k, i) => ({
      butt: Object.assign(new Image(), { decoding: 'async', src: `./assets/img/rod_butt_t${i}.webp` }),
      mask: Object.assign(new Image(), { decoding: 'async', src: `./assets/img/rod_butt_t${i}_mask.png` }),
      blank: Object.assign(new Image(), { decoding: 'async', src: `./assets/img/rod_blank_t${i}.webp` }),
      gripW: [89, 89, 87, 80, 85][i],          // 손잡이 이미지의 그립 지름(px) = 원경(buttDiaMm)
      tubeW: [105, 103, 103.5, 103, 104.5][i]  // 블랭크 타일 속 대 지름(px)
    })),
    BUTT_PPM: 1341.8,      // 손잡이 이미지 1m당 픽셀 (릴시트 0.55m 기준)
    BLANK_SCALE: 0.88,     // 손잡이 사진 끝의 블랭크 굵기와 이어지도록 블랭크 전체 굵기 보정
    tinted: new Map()
  };
  // 지금 그릴 낚싯대 등급: 라커룸 미리보기는 그 아이템 등급, 그 외엔 장착 중인 낚싯대 등급
  function activeRodTierIdx() {
    let key = game._rodShowTier;
    if (!key) {
      try {
        const g = window.RPG_GEAR && window.RPG_GEAR.getState ? window.RPG_GEAR.getState() : null;
        key = g && g.equipped && g.equipped.rod ? g.equipped.rod.tier : 'common';
      } catch (_) { key = 'common'; }
    }
    return Math.max(0, ROD_TIER_KEYS.indexOf(key));
  }
  const texOk = (im) => im.complete && im.naturalWidth > 0;
  const rodTexReady = (t) => texOk(t.butt) && texOk(t.blank);
  // 스킨 색은 금속 링·릴시트 후드(마스크)에만 아노다이징처럼 입힘 — 카본 결·글자는 사진 그대로
  function getTintedRodButt(t, tint) {
    if (!tint || !texOk(t.mask)) return t.butt;
    const key = t.butt.src + '|' + tint;
    let cv = ROD_TEX.tinted.get(key);
    if (cv) return cv;
    const w = t.butt.naturalWidth, h = t.butt.naturalHeight;
    cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.drawImage(t.mask, 0, 0, w, h);
    const mk = c.getImageData(0, 0, w, h).data;
    c.clearRect(0, 0, w, h);
    c.drawImage(t.butt, 0, 0);
    const id = c.getImageData(0, 0, w, h), px = id.data;
    const tr = parseInt(tint.slice(1, 3), 16), tg = parseInt(tint.slice(3, 5), 16), tb = parseInt(tint.slice(5, 7), 16);
    for (let i = 0; i < px.length; i += 4) {
      if (mk[i] < 128 || px[i + 3] === 0) continue;
      const lum = (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) / 255;
      const k = Math.min(1.6, lum * 1.35), hi = Math.pow(lum, 4) * 128;
      px[i] = Math.min(255, tr * k + hi); px[i + 1] = Math.min(255, tg * k + hi); px[i + 2] = Math.min(255, tb * k + hi);
    }
    c.putImageData(id, 0, 0);
    ROD_TEX.tinted.set(key, cv);
    return cv;
  }

  /* 릴 사진에 색 보정 필터를 한 번만 구워 캐시 (매 프레임 ctx.filter는 모바일에서 무거움) */
  // 릴 스킨 포인트 색 마스크: 픽셀값 50=티어1(스풀 립·라인롤러·노브 캡), 100=티어2(스풀 띠), 150=티어3(핸들 암·사이드 링·베일 암), 200=티어4(릴 다리·드랙 노브)
  const REEL_ACCENT_MASK = Object.assign(new Image(), { decoding: 'async', src: './assets/img/reel_accent_mask.png' });
  const _bakedReelCache = { img: null, key: null, canvas: null };
  // 몸통은 사진 그대로 두고, 스킨 등급이 오를수록 포인트 부위가 늘어나며 아노다이징 색이 들어감
  function getBakedReelSprite(img, tint, tier) {
    if (!tint || !(tier > 0)) return img;
    const c = _bakedReelCache;
    const key = tint + '|' + tier;
    if (c.canvas && c.img === img && c.key === key) return c.canvas;
    if (!(REEL_ACCENT_MASK.complete && REEL_ACCENT_MASK.naturalWidth > 0)) return img; // 마스크 로딩 전엔 원본
    const w = img.naturalWidth, h = img.naturalHeight;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.drawImage(REEL_ACCENT_MASK, 0, 0, w, h);
    const mk = cx.getImageData(0, 0, w, h).data;
    cx.clearRect(0, 0, w, h);
    cx.drawImage(img, 0, 0);
    const id = cx.getImageData(0, 0, w, h), px = id.data;
    const tr = parseInt(tint.slice(1, 3), 16), tg = parseInt(tint.slice(3, 5), 16), tb = parseInt(tint.slice(5, 7), 16);
    const lim = tier * 50 + 25;
    for (let i = 0; i < px.length; i += 4) {
      const mv = mk[i];
      if (mv < 25 || mv > lim || px[i + 3] === 0) continue;
      // 밝기는 사진 그대로 유지 + 하이라이트는 흰 광택으로 남겨 금속 아노다이징 느낌
      const lum = (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) / 255;
      const k = Math.min(1.6, lum * 1.35), hi = Math.pow(lum, 4) * 128;
      px[i] = Math.min(255, tr * k + hi);
      px[i + 1] = Math.min(255, tg * k + hi);
      px[i + 2] = Math.min(255, tb * k + hi);
    }
    cx.putImageData(id, 0, 0);
    c.img = img; c.key = key; c.canvas = cv;
    return cv;
  }

  /* ---------------- 고급 비주얼 렌더링 파이프라인 ---------------- */
  function draw() {
    let sx = 0, sy = 0;
    if (game.shake > 0.1) {
      const shk = game.shake * ((game.state === 'FIGHTING' || game.state === 'SCOOPING') ? ftier().shake : 1);   // 체급별 흔들림
      sx = (Math.random() - 0.5) * shk;
      sy = (Math.random() - 0.5) * shk;
    }

    // 1) 하단 WebGL 3D 실시간 바다·하늘 렌더링
    renderOceanWebGL(sx, sy);

    // 2) 상단 투명 2D 캔버스 초기화 후 원경 실루엣·수중여·감성돔·1호대 렌더링
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    const camTilt = game.camTiltRad || 0;
    const tiltOverscan = 1.0 + Math.abs(camTilt) * 1.25;
    const entryEaseCam = 1 - Math.pow(1 - clamp(entryProg, 0, 1), 3);
    const entryZoom2D = titleDismissed ? lerp(1.09, 1.0, entryEaseCam) : 1.09;
    const z = (game.slowMo.zoom || 1.0) * (game.biteFocusZoom || 1.0) * tiltOverscan * entryZoom2D;
    if (Math.abs(z - 1.0) > 0.001 || Math.abs(camTilt) > 0.0001) {
      ctx.translate(W * 0.5, H * 0.5);
      ctx.scale(z, z);
      if (Math.abs(camTilt) > 0.0001) ctx.rotate(camTilt);
      ctx.translate(-W * 0.5, -H * 0.5);
    }
    if (sx !== 0 || sy !== 0) {
      ctx.translate(sx, sy);
    }

    drawBackdrop();
    drawDeepSeaBase();

    if (window.__inLobby) {
      drawWaterSurfaceOverlay();
      drawWaterRipples();
      ctx.restore();
      return;
    }

    if (game.state === 'FIGHTING') {
      const surf = getWaterEntryPos();
      const fp = getSubmergedFishPos(surf);
      const rod = computeRodGeometry(game.rodAngle, game.bendPos, game.tipDipPos, game.tipTremor, surf, true);
      const optical = computeFishVisibility();

      drawBubbles();
      drawUnderwaterLeader(surf, fp, optical.vis);
      if (game.depthMeters >= 0.45) {
        drawRealisticBlackSeaBream(fp, optical);
      }

      drawWaterSurfaceOverlay();
      drawWaterRipples();
      drawWakeTrail();

      if (game.depthMeters < 0.45) {
        drawRealisticBlackSeaBream(fp, optical);
      }

      drawFoamBursts();
      drawPensionRailingForeground();
      drawFightingAboveWater(surf, rod, false);

    } else if (game.state === 'SCOOPING') {
      const surf = getWaterEntryPos();
      const rod = computeRodGeometry(game.rodAngle, game.bendPos, game.tipDipPos, 0, surf, true);
      const sp = getActiveSpecies();
      const p = game.scoopProg;

      // 3단계 물리 연동 리얼 뜰채 뜨기:
      // [0.00 ~ 0.40] 뜰채가 수중으로 잠입해 물고기 아래로 접근 (물고기는 아직 수면에서 자체 유영, 미리 뜨지 않음)
      // [0.40 ~ 0.68] 링이 물고기를 감싸며 그물 바닥에 실제로 닿는 순간부터 무게로 처지며 안착
      // [0.68 ~ 1.00] 수면을 돌파해 물줄기를 흘리며 묵직하게 들어 올림
      const submergeT = clamp(p / 0.40, 0, 1);
      const scoopUpT = clamp((p - 0.40) / 0.28, 0, 1);
      const liftAirT = clamp((p - 0.68) / 0.32, 0, 1);
      const catchFactor = clamp((p - 0.48) / 0.20, 0, 1);
      const easeCatch = catchFactor * catchFactor * (3 - 2 * catchFactor);

      const easeSub = 1 - Math.pow(1 - submergeT, 2.3);
      const easeScoop = 1 - Math.pow(1 - scoopUpT, 1.9);
      const easeLift = 1 - Math.pow(1 - liftAirT, 2.1);

      const sizeVisScale = getFishVisScale(game.fishSize);
      const weightRatio = clamp((sizeVisScale - 0.54) / (1.42 - 0.54), 0, 1);
      const bagWeightMul = lerp(0.88, 1.32, weightRatio);

      const baseBodyX = game.scoopStartX;
      const baseBodyY = game.scoopStartY;
      const fromLeft = game.scoopFromLeft !== false;
      const netStartX = fromLeft ? Math.max(18, baseBodyX - 96) : Math.min(W - 18, baseBodyX + 96);
      const netStartY = H * 0.94;
      const underBodyX = baseBodyX;
      const underBodyY = baseBodyY + 62;
      const liftHeight = lerp(84, 68, weightRatio); // 대물일수록 묵직하게 들어 올림

      let netX, netY, tilt, netVelX = 0, netVelY = 0;
      if (p < 0.40) {
        netX = lerp(netStartX, underBodyX, easeSub);
        netY = lerp(netStartY, underBodyY, easeSub);
        tilt = fromLeft ? lerp(-0.38, -0.15, easeSub) : lerp(0.38, 0.15, easeSub);
        netVelX = (underBodyX - netStartX) * (1 - submergeT) * 1.4;
        netVelY = (underBodyY - netStartY) * (1 - submergeT) * 1.4;
      } else if (p < 0.68) {
        netX = underBodyX;
        netY = lerp(underBodyY, baseBodyY - 12, easeScoop);
        tilt = fromLeft ? lerp(-0.15, -0.07, easeScoop) : lerp(0.15, 0.07, easeScoop);
        netVelY = -(underBodyY - (baseBodyY - 12)) * (1 - scoopUpT * 0.6) * 1.3;
      } else {
        netX = underBodyX + Math.sin(game.fishSwimPhase * 0.42) * lerp(1.5, 4.2, weightRatio) * (1 - liftAirT * 0.4);
        netY = (baseBodyY - 12) - easeLift * liftHeight;
        // 물고기 무게와 파닥임에 따라 프레임이 미세하게 흔들림
        const flopTilt = Math.sin(game.fishSwimPhase * 0.50) * 0.045 * (0.4 + weightRatio * 0.6);
        tilt = (fromLeft ? lerp(-0.07, -0.02, easeLift) : lerp(0.07, 0.02, easeLift)) + flopTilt;
        netVelY = -liftHeight * (1 - liftAirT * 0.7) * 1.4;
      }

      // 물고기 위치: 포획 전엔 수면 아래 자체 유영 -> 포획 후엔 그물 주머니 바닥에 실제로 묵직하게 안착!
      const pocketSeatY = lerp(16, 30 * bagWeightMul, easeCatch) + easeLift * 8 * bagWeightMul;
      const freeSwimX = Math.sin(game.time * 5.2) * 3.2 * (1 - easeCatch);
      const freeSwimY = Math.sin(game.time * 4.4) * 2.4 * (1 - easeCatch);
      const inNetThrashY = Math.sin(game.fishSwimPhase * 0.55) * lerp(2.2, 4.4, weightRatio) * easeCatch;
      const inNetThrashX = Math.cos(game.fishSwimPhase * 0.45) * lerp(1.8, 3.8, weightRatio) * easeCatch;
      const curBodyX = lerp(baseBodyX + freeSwimX, netX + inNetThrashX, easeCatch);
      const curBodyY = lerp(baseBodyY + freeSwimY, netY + pocketSeatY + inNetThrashY, easeCatch);
      const fishScale = lerp(game.scoopStartScale || 1.02, 1.12, easeLift);

      // 뜰채 안착 중 3D 감성돔을 그물 주머니 결에 맞춰 자연스럽게 눕혀 안착
      const scoopT = clamp((p - 0.35) / 0.45, 0, 1);
      const sideSign = (game.scoopStartFwd3D && game.scoopStartFwd3D.x < 0) ? -1 : 1;
      const sFx = lerp(game.scoopStartFwd3D ? game.scoopStartFwd3D.x : sideSign * 0.86, sideSign * 0.95, scoopT);
      const sFy = lerp(game.scoopStartFwd3D ? game.scoopStartFwd3D.y : 0.36, 0.16, scoopT);
      const sFz = lerp(game.scoopStartFwd3D ? game.scoopStartFwd3D.z : 0.26, 0.22, scoopT);
      const sLen = Math.max(0.001, Math.hypot(sFx, sFy, sFz));
      game.fishFwd3D.x = sFx / sLen;
      game.fishFwd3D.y = sFy / sLen;
      game.fishFwd3D.z = sFz / sLen;
      game.fishRoll3D = lerp(game.scoopStartRoll3D || (-sideSign * 0.54), -sideSign * 0.48, scoopT);

      const curBodyLen = sp.baseBodyLen * sizeVisScale * fishScale;
      const bodyOff = projectFishBodyCenterOffset(game.fishFwd3D, game.fishRoll3D, curBodyLen);
      const mouthX = curBodyX - bodyOff.dx;
      const mouthY = curBodyY - bodyOff.dy;

      const fishPt = {
        x: mouthX,
        y: mouthY,
        scale: fishScale,
        depthNorm: 0
      };

      drawBubbles();

      if (p < 0.66) {
        drawScoopingSequence(netX, netY, tilt, fishPt, p, fromLeft, catchFactor, netVelX, netVelY);
        drawWaterSurfaceOverlay();
        drawWaterRipples();
        drawWakeTrail();
      } else {
        drawWaterSurfaceOverlay();
        drawWaterRipples();
        drawWakeTrail();
        drawScoopingSequence(netX, netY, tilt, fishPt, p, fromLeft, catchFactor, netVelX, netVelY);
      }

      drawFoamBursts();
      drawPensionRailingForeground();
      drawFightingAboveWater(surf, rod, true);

    } else {
      drawBubbles();
      drawWaterSurfaceOverlay();
      drawOmenFlash();
      drawWaterRipples();
      drawWakeTrail();

      drawPensionRailingForeground();
      if (game.state === 'CASTING' || game.state === 'WAITING' || game.state === 'BITE_READY' || game.state === 'WHIFF') {
        drawBobberPhase();
      } else {
        drawIdleRod();
      }
      drawFoamBursts();
    }

    drawSplashes();
    drawMinimalTouchRing();

    if (game.flashAlpha > 0.01) {
      ctx.fillStyle = game.flashColor;
      ctx.globalAlpha = game.flashAlpha;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  /* ---------------- 실사 스테인레스 링 · 일직선 Y-조인트 체결 · 고급 카본 뜰채 대 · 물리 그물망 ---------------- */
  function drawScoopingSequence(netX, netY, tilt, fishPt, prog, fromLeft = true, catchFactor = 0, netVelX = 0, netVelY = 0) {
    const rx = 64;
    const ry = lerp(21, 30, clamp((prog - 0.40) / 0.60, 0, 1));
    const weightRatio = clamp((getFishVisScale(game.fishSize) - 0.54) / (1.42 - 0.54), 0, 1);
    const bagWeightMul = lerp(0.88, 1.32, weightRatio);
    const easeCatch = catchFactor * catchFactor * (3 - 2 * catchFactor);
    const liftAirT = clamp((prog - 0.68) / 0.32, 0, 1);
    const bagDepth = lerp(38, 66 * bagWeightMul, easeCatch) + liftAirT * 10 * bagWeightMul;
    const t = game.time;

    ctx.save();

    // 뜰채 대-조인트-링 중심 100% 일직선 정렬 좌표 계산
    const handleStartX = fromLeft ? -22 : W + 22;
    const handleStartY = H + 30;
    const toHandleX = handleStartX - netX;
    const toHandleY = handleStartY - netY;
    const cosNT = Math.cos(-tilt), sinNT = Math.sin(-tilt);
    const localHx = toHandleX * cosNT - toHandleY * sinNT;
    const localHy = toHandleX * sinNT + toHandleY * cosNT;
    // 타원 위에서 handleStart -> 링 중심 직선과 정확히 교차하는 결합 각도
    const jointTheta = Math.atan2(localHy / ry, localHx / rx);
    const jointLocalX = Math.cos(jointTheta) * rx;
    const jointLocalY = Math.sin(jointTheta) * ry;
    const outDx = localHx - jointLocalX;
    const outDy = localHy - jointLocalY;
    const outLen = Math.max(1, Math.hypot(outDx, outDy));
    const outUx = outDx / outLen;
    const outUy = outDy / outLen;
    // Y-조인트 나사 소켓 끝단(카본 대가 물리는 지점)
    const sockLocalX = jointLocalX + outUx * 14.5;
    const sockLocalY = jointLocalY + outUy * 14.5;
    const cosT = Math.cos(tilt), sinT = Math.sin(tilt);
    const sockWorldX = netX + sockLocalX * cosT - sockLocalY * sinT;
    const sockWorldY = netY + sockLocalX * sinT + sockLocalY * cosT;

    // 1) 살아 움직이는 물리 그물망 격자 노드 계산 (수중 저항 나부낌 + 물고기 무게 처짐 + 꼬리 파동)
    const cols = 14;
    const rows = 7;
    const dragX = clamp(-netVelX * 0.14, -22, 22) * (1 - liftAirT * 0.85);
    const dragY = clamp(-netVelY * 0.08, -14, 16) * (1 - liftAirT * 0.75);
    const thrashWave = easeCatch * lerp(2.2, 5.0, weightRatio);

    const buildMeshGrid = (isFront) => {
      const grid = [];
      for (let r = 0; r <= rows; r++) {
        const rv = r / rows;
        const rowPts = [];
        for (let c = 0; c <= cols; c++) {
          const u = c / cols;
          const ang = isFront ? (u * Math.PI) : (Math.PI + u * Math.PI);
          const rimX = Math.cos(ang) * rx;
          const rimY = Math.sin(ang) * ry;

          const widthScale = Math.pow(Math.cos(rv * Math.PI * 0.48), 0.72);
          const xBase = rimX * widthScale;

          const centerBell = Math.exp(-Math.pow((xBase / (rx * 0.58)), 2));
          const sagDepth = bagDepth * Math.sin(rv * Math.PI * 0.5) * (0.76 + 0.34 * centerBell * (0.35 + 0.65 * easeCatch));

          const flutter = Math.sin(t * 7.8 + c * 0.85 - r * 0.95) * (2.6 * (1 - liftAirT * 0.65) + thrashWave * 0.45) * Math.pow(rv, 1.15);
          const rippleY = Math.cos(game.fishSwimPhase * 0.55 - r * 0.85 + c * 0.4) * thrashWave * centerBell * rv;

          const px = xBase + (dragX * Math.pow(rv, 1.35)) + flutter;
          const py = rimY * (1 - rv * 0.82) + sagDepth + (dragY * Math.pow(rv, 1.25)) + rippleY;
          rowPts.push({ x: px, y: py });
        }
        grid.push(rowPts);
      }
      return grid;
    };

    const backGrid = buildMeshGrid(false);
    const frontGrid = buildMeshGrid(true);

    const drawDiamondMesh = (grid, strokeRgba, knotRgba, lineW) => {
      ctx.strokeStyle = strokeRgba;
      ctx.lineWidth = lineW;
      ctx.beginPath();
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const p00 = grid[r][c];
          const p10 = grid[r][c + 1];
          const p01 = grid[r + 1][c];
          const p11 = grid[r + 1][c + 1];
          ctx.moveTo(p00.x, p00.y);
          ctx.lineTo(p11.x, p11.y);
          ctx.moveTo(p10.x, p10.y);
          ctx.lineTo(p01.x, p01.y);
        }
      }
      ctx.stroke();

      ctx.fillStyle = knotRgba;
      for (let r = 1; r < rows; r++) {
        for (let c = 1; c < cols; c++) {
          const pt = grid[r][c];
          ctx.fillRect(pt.x - 0.65, pt.y - 0.65, 1.3, 1.3);
        }
      }
    };

    const drawStainlessArc = (startAng, endAng, isFrontArc) => {
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = isFrontArc ? 5.2 : 4.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, startAng, endAng);
      ctx.stroke();

      const stGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
      stGrad.addColorStop(0.0, '#64748b');
      stGrad.addColorStop(0.24, '#e2e8f0');
      stGrad.addColorStop(0.50, '#94a3b8');
      stGrad.addColorStop(0.76, '#f1f5f9');
      stGrad.addColorStop(1.0, '#475569');
      ctx.strokeStyle = stGrad;
      ctx.lineWidth = isFrontArc ? 3.5 : 2.9;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, startAng, endAng);
      ctx.stroke();

      ctx.strokeStyle = isFrontArc ? 'rgba(255, 255, 255, 0.88)' : 'rgba(241, 245, 249, 0.56)';
      ctx.lineWidth = isFrontArc ? 1.15 : 0.85;
      ctx.beginPath();
      ctx.ellipse(0, -0.75, rx, ry, 0, startAng + 0.05, endAng - 0.05);
      ctx.stroke();
    };

    // 4단 접이식 스테인레스 힌지 슬리브 (조인트 기준 90°·180°·270° 위치에만 배치해 겹침 방지)
    const drawHingesForHalf = (isFrontHalf) => {
      for (let k = 1; k <= 3; k++) {
        let ha = (jointTheta + k * Math.PI * 0.5) % (Math.PI * 2);
        if (ha < 0) ha += Math.PI * 2;
        const onFront = (ha >= 0 && ha <= Math.PI);
        if (onFront !== isFrontHalf) continue;
        const hx = Math.cos(ha) * rx;
        const hy = Math.sin(ha) * ry;
        const hTan = Math.atan2(Math.cos(ha) * ry, -Math.sin(ha) * rx);
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(hTan);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(-3.8, -2.5, 7.6, 5.0);
        ctx.fillStyle = '#334155';
        ctx.fillRect(-3.8, 0.7, 7.6, 1.8);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(-3.0, -2.1, 6.0, 1.0);
        ctx.restore();
      }
    };

    // 2) 뒷면 그물 주머니 + 뒷쪽 스테인레스 반원 프레임 + 뒷쪽 힌지
    ctx.save();
    ctx.translate(netX, netY);
    ctx.rotate(tilt);

    const pocketGrad = ctx.createLinearGradient(0, -ry, 0, bagDepth * 1.12);
    pocketGrad.addColorStop(0, 'rgba(148, 197, 224, 0.06)');
    pocketGrad.addColorStop(0.55, 'rgba(12, 42, 62, 0.24)');
    pocketGrad.addColorStop(1, 'rgba(4, 18, 30, 0.44)');
    ctx.fillStyle = pocketGrad;
    ctx.beginPath();
    ctx.moveTo(frontGrid[0][0].x, frontGrid[0][0].y);
    for (let r = 1; r <= rows; r++) ctx.lineTo(frontGrid[r][0].x, frontGrid[r][0].y);
    for (let c = 1; c <= cols; c++) ctx.lineTo(frontGrid[rows][c].x, frontGrid[rows][c].y);
    for (let r = rows - 1; r >= 0; r--) ctx.lineTo(frontGrid[r][cols].x, frontGrid[r][cols].y);
    ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2, false);
    ctx.closePath();
    ctx.fill();

    drawDiamondMesh(backGrid, 'rgba(186, 212, 232, 0.24)', 'rgba(226, 240, 250, 0.30)', 0.72);
    drawStainlessArc(Math.PI, Math.PI * 2, false);
    drawHingesForHalf(false);
    ctx.restore();

    // 3) 감성돔 렌더링 (뒷면 그물 앞, 앞면 그물 뒤 — 그물 주머니 안쪽에 실제로 담김)
    drawRealisticBlackSeaBream(fishPt, { vis: 1.0, detailMix: 1.0 });

    // 4) 앞면 반투명 다이아몬드 그물망 + 물빠짐 물줄기 + 앞쪽 스테인레스 프레임 + 힌지
    ctx.save();
    ctx.translate(netX, netY);
    ctx.rotate(tilt);

    drawDiamondMesh(frontGrid, 'rgba(224, 238, 250, 0.34)', 'rgba(255, 255, 255, 0.44)', 0.80);

    if (prog > 0.64) {
      const drainAlpha = clamp((prog - 0.64) / 0.14, 0, 1) * (1 - liftAirT * 0.25);
      ctx.strokeStyle = `rgba(210, 238, 255, ${(0.48 * drainAlpha).toFixed(3)})`;
      ctx.lineWidth = 1.05;
      for (let d = 2; d <= cols - 2; d += 2) {
        const bp = frontGrid[rows][d];
        const streamLen = 14 + ((d * 13 + t * 95) % 28) * (0.6 + weightRatio * 0.5);
        ctx.beginPath();
        ctx.moveTo(bp.x, bp.y);
        ctx.lineTo(bp.x + Math.sin(t * 9 + d) * 1.6, bp.y + streamLen);
        ctx.stroke();

        const dropY = bp.y + streamLen + ((t * 140 + d * 19) % 22);
        ctx.fillStyle = `rgba(235, 248, 255, ${(0.72 * drainAlpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(bp.x, dropY, 1.35, 2.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    drawStainlessArc(0, Math.PI, true);
    drawHingesForHalf(true);

    // 5) 스테인레스 Y-조인트 브래킷 (앞쪽 링 양쪽을 감싸며 카본 대 축으로 곧게 수렴)
    const forkX = jointLocalX + outUx * 7.2;
    const forkY = jointLocalY + outUy * 7.2;
    const aL = jointTheta - 0.19;
    const aR = jointTheta + 0.19;
    const pLx = Math.cos(aL) * rx, pLy = Math.sin(aL) * ry;
    const pRx = Math.cos(aR) * rx, pRy = Math.sin(aR) * ry;

    const drawYArm = (tx, ty) => {
      const cx = (forkX + tx) * 0.5 + (jointLocalX - (forkX + tx) * 0.5) * 0.35;
      const cy = (forkY + ty) * 0.5 + (jointLocalY - (forkY + ty) * 0.5) * 0.35;
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      ctx.moveTo(forkX, forkY);
      ctx.quadraticCurveTo(cx, cy, tx, ty);
      ctx.stroke();

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 4.0;
      ctx.beginPath();
      ctx.moveTo(forkX, forkY);
      ctx.quadraticCurveTo(cx, cy, tx, ty);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(forkX - outUy * 0.8, forkY + outUx * 0.8);
      ctx.quadraticCurveTo(cx - outUy * 0.6, cy + outUx * 0.6, tx, ty);
      ctx.stroke();
    };
    drawYArm(pLx, pLy);
    drawYArm(pRx, pRy);

    // Y-조인트 체결 링 칼라 (양쪽 링 물림 슬리브)
    const drawClampCollar = (ang) => {
      const cx = Math.cos(ang) * rx, cy = Math.sin(ang) * ry;
      const cTan = Math.atan2(Math.cos(ang) * ry, -Math.sin(ang) * rx);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(cTan);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-3.2, -3.1, 6.4, 6.2);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-3.2, 1.2, 6.4, 1.9);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-2.6, -2.6, 5.2, 1.1);
      ctx.restore();
    };
    drawClampCollar(aL);
    drawClampCollar(aR);

    // 중앙 스테인레스 나사 소켓 & 너트 블록
    const localSockAng = Math.atan2(-outUy, -outUx);
    ctx.save();
    ctx.translate(sockLocalX, sockLocalY);
    ctx.rotate(localSockAng);
    const sockGrad = ctx.createLinearGradient(0, -4.6, 0, 4.6);
    sockGrad.addColorStop(0.0, '#f8fafc');
    sockGrad.addColorStop(0.28, '#cbd5e1');
    sockGrad.addColorStop(0.62, '#475569');
    sockGrad.addColorStop(1.0, '#94a3b8');
    // 소켓 본체 (0 -> +11.5 방향이 링 안쪽)
    ctx.fillStyle = sockGrad;
    ctx.fillRect(-2.0, -4.2, 12.5, 8.4);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-2.0, -4.2, 12.5, 8.4);
    // 널링(미끄럼방지) 링 홈
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 0.85;
    for (let k = 0; k < 4; k++) {
      ctx.beginPath();
      ctx.moveTo(1.2 + k * 2.1, -3.9);
      ctx.lineTo(1.2 + k * 2.1, 3.9);
      ctx.stroke();
    }
    // 샴페인 골드 잠금 링
    ctx.fillStyle = '#d4b46a';
    ctx.fillRect(-3.4, -4.3, 1.8, 8.6);
    ctx.fillRect(8.8, -4.1, 1.4, 8.2);
    ctx.restore();

    ctx.restore(); // ring local space 종료

    // 6) 고급 카본 뜰채 대 (앞쪽 레이어에서 Y-조인트 나사 소켓으로 일직선 체결)
    const dxS = sockWorldX - handleStartX;
    const dyS = sockWorldY - handleStartY;
    const lenS = Math.max(1, Math.hypot(dxS, dyS));
    const nxS = -dyS / lenS;
    const nyS = dxS / lenS;

    // 6-a) 카본 폴 대기 그림자
    ctx.strokeStyle = 'rgba(2, 8, 16, 0.44)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 10.5;
    ctx.beginPath();
    ctx.moveTo(handleStartX + 2, handleStartY + 3);
    ctx.lineTo(sockWorldX + 1.5, sockWorldY + 2.5);
    ctx.stroke();

    // 6-b) 테이퍼드 원통 카본 바디 (하단 9.8px -> 소켓 체결부 6.4px)
    const segs = 16;
    for (let i = 0; i < segs; i++) {
      const f0 = i / segs;
      const f1 = (i + 1) / segs;
      const x0 = lerp(handleStartX, sockWorldX, f0), y0 = lerp(handleStartY, sockWorldY, f0);
      const x1 = lerp(handleStartX, sockWorldX, f1), y1 = lerp(handleStartY, sockWorldY, f1);
      const w = lerp(9.8, 6.4, (f0 + f1) * 0.5);

      ctx.strokeStyle = '#0d1420';
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      const sh = w * 0.24;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = w * 0.34;
      ctx.beginPath();
      ctx.moveTo(x0 + nxS * sh, y0 + nyS * sh);
      ctx.lineTo(x1 + nxS * sh, y1 + nyS * sh);
      ctx.stroke();

      const spOff = w * 0.30;
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.36)';
      ctx.lineWidth = Math.max(0.7, w * 0.11);
      ctx.beginPath();
      ctx.moveTo(x0 + nxS * spOff, y0 + nyS * spOff);
      ctx.lineTo(x1 + nxS * spOff, y1 + nyS * spOff);
      ctx.stroke();

      if (i % 2 === 0 && f0 > 0.08 && f1 < 0.94) {
        const hw = w * 0.44;
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.16)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(x0 - nxS * hw, y0 - nyS * hw);
        ctx.lineTo(x1 + nxS * hw, y1 + nyS * hw);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  /* ---------------- 실사 21:9 파노라마 배경 + 돌산대교 야경 수면 반사 + 우측 끝 해상펜션 난간 ---------------- */
  function getActivePanoConfig(spotId, themeId) {
    if (spotId === 'dolsan_pension') {
      if (themeId === 'yeosu_night_lamp') {
        return { key: 'pension_night', filter: 'none', tint: null, anchorX: 0.45, hazeRgba: 'rgba(10, 22, 34, 0.46)', reflectionType: 'bridge_night' };
      }
      if (themeId === 'yeosu_sunset') {
        return { key: 'pension_sunset', filter: 'none', tint: null, anchorX: 0.34, hazeRgba: 'rgba(210, 108, 56, 0.32)', reflectionType: 'bridge_sunset' };
      }
      if (themeId === 'yeosu_dawn') {
        return { key: 'pension_day', filter: 'brightness(0.56) saturate(0.76) contrast(1.08)', tint: 'rgba(16, 44, 78, 0.44)', anchorX: 0.34, hazeRgba: 'rgba(42, 74, 102, 0.48)', reflectionType: 'bridge_dawn' };
      }
      if (themeId === 'yeosu_rough_swell') {
        return { key: 'pension_day', filter: 'brightness(0.62) saturate(0.32) contrast(1.14)', tint: 'rgba(38, 48, 56, 0.42)', anchorX: 0.34, hazeRgba: 'rgba(58, 72, 82, 0.52)', reflectionType: null };
      }
      // yeosu_clear_day
      return { key: 'pension_day', filter: 'contrast(1.03) saturate(1.05)', tint: null, anchorX: 0.34, hazeRgba: 'rgba(155, 198, 222, 0.34)', reflectionType: 'bridge_day' };
    } else {
      // dolsan_rock (돌산 갯바위)
      if (themeId === 'yeosu_night_lamp') {
        return { key: 'rock_night', filter: 'none', tint: null, anchorX: 0.50, hazeRgba: 'rgba(8, 20, 32, 0.44)', reflectionType: 'rock_night' };
      }
      if (themeId === 'yeosu_sunset') {
        return { key: 'rock_sunset', filter: 'none', tint: null, anchorX: 0.50, hazeRgba: 'rgba(214, 112, 54, 0.32)', reflectionType: 'rock_sunset' };
      }
      if (themeId === 'yeosu_clear_day') {
        return { key: 'rock_dawn', filter: 'brightness(1.36) saturate(1.28) contrast(1.04)', tint: 'rgba(72, 162, 232, 0.16)', anchorX: 0.50, hazeRgba: 'rgba(158, 206, 230, 0.44)', reflectionType: null };
      }
      if (themeId === 'yeosu_rough_swell') {
        return { key: 'rock_dawn', filter: 'brightness(0.64) saturate(0.28) contrast(1.16)', tint: 'rgba(34, 44, 52, 0.44)', anchorX: 0.50, hazeRgba: 'rgba(56, 70, 80, 0.54)', reflectionType: null };
      }
      // yeosu_dawn
      return { key: 'rock_dawn', filter: 'none', tint: null, anchorX: 0.50, hazeRgba: 'rgba(46, 78, 102, 0.40)', reflectionType: null };
    }
  }

  function drawHorizonWaterReflections(horizonY, panPx, drawX, drawW, cfg) {
    if (!cfg || !cfg.reflectionType) return;
    ctx.save();
    const t = game.time;
    const isNight = cfg.reflectionType === 'bridge_night';
    const isSunset = cfg.reflectionType === 'bridge_sunset';
    const isDawn = cfg.reflectionType === 'bridge_dawn';

    if (isNight || isSunset || isDawn) {
      // 돌산대교 두 주탑의 실제 파노라마 X 비율 (야간 0.33 / 0.64, 노을/새벽 0.26 / 0.435)
      const t1Ratio = isNight ? 0.330 : 0.260;
      const t2Ratio = isNight ? 0.640 : 0.434;
      const x1 = drawX + drawW * t1Ratio;
      const x2 = drawX + drawW * t2Ratio;
      const colMain = isNight ? [56, 198, 255] : (isSunset ? [255, 164, 76] : [135, 185, 225]);
      const colSub  = isNight ? [255, 186, 86] : (isSunset ? [255, 118, 52] : [90, 145, 190]);
      const baseA   = isNight ? 0.42 : (isSunset ? 0.28 : 0.14);

      ctx.globalCompositeOperation = 'screen';
      const towers = [x1, x2];
      for (let k = 0; k < towers.length; k++) {
        const tx = towers[k];
        const col = (k === 0) ? colMain : colSub;
        const maxLen = isNight ? 135 : 95;
        for (let i = 0; i < 16; i++) {
          const f = i / 15;
          const ry = horizonY + 3 + Math.pow(f, 1.35) * maxLen;
          const sway = Math.sin(t * 2.8 + i * 1.15 + k * 2.1) * (2.5 + f * 9.5);
          const rw = lerp(12, 34, f) * (0.78 + 0.22 * Math.sin(t * 3.7 + i * 1.9));
          const rh = lerp(1.6, 4.2, f);
          const alpha = baseA * (1 - f) * (0.72 + 0.28 * Math.sin(t * 4.4 + i * 2.3));
          ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(tx + sway, ry, rw * 0.5, rh * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // 야간 교량 상판 수평 시안 반사광
      if (isNight) {
        const midX = (x1 + x2) * 0.5;
        const spanW = Math.abs(x2 - x1);
        const deckGrad = ctx.createLinearGradient(0, horizonY, 0, horizonY + 58);
        deckGrad.addColorStop(0, 'rgba(56, 189, 248, 0.20)');
        deckGrad.addColorStop(0.5, 'rgba(245, 158, 11, 0.08)');
        deckGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = deckGrad;
        ctx.fillRect(midX - spanW * 0.56, horizonY + 1, spanW * 1.12, 56);
      }
    } else if (cfg.reflectionType === 'rock_night') {
      // 원경 빨간 등대 & 마을 불빛 미세 수면 반사
      ctx.globalCompositeOperation = 'screen';
      const lx = drawX + drawW * 0.59;
      for (let i = 0; i < 8; i++) {
        const f = i / 7;
        const ry = horizonY + 3 + f * 44;
        const sway = Math.sin(t * 2.6 + i * 1.4) * (1.8 + f * 4.5);
        const a = 0.24 * (1 - f);
        ctx.fillStyle = `rgba(248, 113, 113, ${a.toFixed(3)})`;
        ctx.fillRect(lx + sway - 3, ry, 6 + f * 6, 1.8);
      }
    }
    ctx.restore();
  }

  function drawBackdrop() {
    const th = getActiveTheme();
    const spot = getActiveSpot();
    const horizonY = H * HORIZON_RATIO;
    const cfg = getActivePanoConfig(spot.id, th.id);
    const panoImg = REAL_ASSETS.bgPanos && REAL_ASSETS.bgPanos[cfg.key];
    const panoReady = REAL_ASSETS.bgPanoReady && REAL_ASSETS.bgPanoReady[cfg.key] && panoImg && panoImg.naturalWidth > 0;

    // WebGL 미지원 기기 전용 폴백 바다
    if (!oceanGL.ready) {
      const seaGrad = ctx.createLinearGradient(0, horizonY, 0, H);
      seaGrad.addColorStop(0, '#124a60');
      seaGrad.addColorStop(1, '#02121b');
      ctx.fillStyle = seaGrad;
      ctx.fillRect(0, horizonY, W, H - horizonY);
    }

    if (panoReady) {
      // 실사 21:9 파노라마를 수평선 위쪽에 3D 패닝 시차(Parallax)로 자연스럽게 매핑
      const drawH = horizonY + 6;
      const aspect = panoImg.naturalWidth / panoImg.naturalHeight;
      const drawW = Math.max(W * 2.15, drawH * aspect);
      const panShift = -(game.cameraPanX || 0) * W * 0.34;
      const anchorX = cfg.anchorX || 0.50;
      let drawX = W * 0.5 - drawW * anchorX + panShift;
      drawX = clamp(drawX, W - drawW + 2, -2);

      ctx.save();
      // 수평선 아래로 1px도 침범하지 않게 클리핑
      ctx.beginPath();
      ctx.rect(0, 0, W, horizonY + 2);
      ctx.clip();

      if (cfg.filter && cfg.filter !== 'none') {
        ctx.filter = cfg.filter;
      }
      ctx.drawImage(panoImg, drawX, 0, drawW, drawH);
      ctx.filter = 'none';

      // 시간대 파생 톤 보정 (낮/너울/새벽 색감 통일)
      if (cfg.tint) {
        ctx.fillStyle = cfg.tint;
        ctx.fillRect(0, 0, W, horizonY + 2);
      }
      ctx.restore();

      // 수평선 경계 대기 안개 블렌딩 (실사 배경 해안선 ↔ WebGL 3D 바다 이질감 0% 접합)
      ctx.save();
      const seamGrad = ctx.createLinearGradient(0, horizonY - 14, 0, horizonY + 12);
      seamGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      seamGrad.addColorStop(0.52, cfg.hazeRgba || th.silhouetteHaze || 'rgba(42, 74, 96, 0.36)');
      seamGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = seamGrad;
      ctx.fillRect(0, horizonY - 14, W, 26);
      ctx.restore();

      // 돌산대교 야경·노을·새벽 수면 반사광 레이어
      drawHorizonWaterReflections(horizonY, panShift, drawX, drawW, cfg);
    } else {
      // 이미지 로딩 직후 극초기 폴백 (0.05초 이내)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 4);
      skyGrad.addColorStop(0, '#071b34');
      skyGrad.addColorStop(1, '#31546b');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, W, horizonY + 4);
    }
  }

  /* ---------------- 돌산 해상낚시펜션 우측 하단 자연스러운 전경 난간 (원근·부잔교 접지·미세 DOF 블러) ---------------- */
  let _railingCache = { key: '', canvas: null };

  function buildPensionRailingSprite(w, h, themeId) {
    const padX = Math.ceil(w * 0.34);
    const padY = Math.ceil(h * 0.28);
    const oc = document.createElement('canvas');
    oc.width = padX;
    oc.height = padY;
    const g = oc.getContext('2d');

    // 시간대별 실사 환경광 톤 (채도를 살짝 낮춰 실제 바다·파노라마와 이질감 제거)
    let yelHi = '#ead57a', yelMid = '#bfa038', yelDark = '#6e5718', yelDeep = '#2e2408';
    let postHi = '#475569', postMid = '#1e2631', postDark = '#0a0f16';
    let deckTop = '#26303c', deckSide = '#121821', deckRim = 'rgba(203, 213, 225, 0.16)';
    let clampCol = '#94a3b8';

    if (themeId === 'yeosu_night_lamp') {
      yelHi = '#7a692b'; yelMid = '#4c4016'; yelDark = '#211b08'; yelDeep = '#0c0903';
      postHi = '#273446'; postMid = '#0d131c'; postDark = '#04070c';
      deckTop = '#0f1722'; deckSide = '#060a10'; deckRim = 'rgba(125, 211, 252, 0.14)';
      clampCol = '#475569';
    } else if (themeId === 'yeosu_sunset') {
      yelHi = '#e8ad6a'; yelMid = '#b86c25'; yelDark = '#66340f'; yelDeep = '#291205';
      postHi = '#593e3b'; postMid = '#241819'; postDark = '#0f090a';
      deckTop = '#291e21'; deckSide = '#140d10'; deckRim = 'rgba(253, 186, 116, 0.20)';
      clampCol = '#a88976';
    } else if (themeId === 'yeosu_dawn') {
      yelHi = '#b6ac6c'; yelMid = '#857a3c'; yelDark = '#443e1b'; yelDeep = '#1a180a';
      postHi = '#3a4a5e'; postMid = '#16202d'; postDark = '#080d14';
      deckTop = '#1a2533'; deckSide = '#0c131c'; deckRim = 'rgba(186, 230, 253, 0.15)';
      clampCol = '#64748b';
    } else if (themeId === 'yeosu_rough_swell') {
      yelHi = '#b3a96b'; yelMid = '#82783e'; yelDark = '#423c1c'; yelDeep = '#1b190b';
      postHi = '#414d58'; postMid = '#1b2229'; postDark = '#0a0e12';
      deckTop = '#1f272f'; deckSide = '#10151b'; deckRim = 'rgba(203, 213, 225, 0.14)';
      clampCol = '#6e7b87';
    }

    // 오프스크린 로컬 좌표: 우측 하단 코너에 완만한 1인칭 원근(약 11° 기울기)으로 자연스럽게 안착
    const xFar = padX * 0.28;
    const xNear = padX + 18;
    const yFarTop = padY * 0.24;
    const yFarDeck = padY * 0.68;
    const yNearTop = padY * 0.34;
    const yNearDeck = padY * 0.90;

    // 0) 전경 DSLR 피사계 심도(약한 아웃포커싱 DOF)로 실사 바다·원경과 자연스럽게 동화
    g.save();
    g.filter = 'blur(1.15px)';

    // 1) 부잔교 검은 HDPE 폰툰 데크 & 측면 부력체 (물 위에 자연스럽게 떠 있는 기반)
    // 측면 부력체 (물과 맞닿는 어두운 수직 벽면)
    const sideGrad = g.createLinearGradient(0, yFarDeck, 0, padY);
    sideGrad.addColorStop(0, deckSide);
    sideGrad.addColorStop(1, '#04080e');
    g.fillStyle = sideGrad;
    g.beginPath();
    g.moveTo(xFar - 6, yFarDeck + 2);
    g.lineTo(xNear, yNearDeck + 2);
    g.lineTo(xNear, padY + 10);
    g.lineTo(xFar - 14, padY + 10);
    g.closePath();
    g.fill();

    // 데크 상판 모서리 (어두운 미끄럼방지 플라스틱 데크 + 얇은 엣지 광택)
    const topGrad = g.createLinearGradient(xFar, yFarDeck, xNear, yNearDeck + 24);
    topGrad.addColorStop(0, deckTop);
    topGrad.addColorStop(1, deckSide);
    g.fillStyle = topGrad;
    g.beginPath();
    g.moveTo(xFar - 6, yFarDeck + 2);
    g.lineTo(xFar + 12, yFarDeck - 4);
    g.lineTo(xNear, yNearDeck - 10);
    g.lineTo(xNear, yNearDeck + 6);
    g.closePath();
    g.fill();

    g.strokeStyle = deckRim;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(xFar - 5, yFarDeck + 2);
    g.lineTo(xNear, yNearDeck + 4);
    g.stroke();

    // 2) 노란 원형 안전 파이프 2단 (상단 핸드레일 + 중단 보조바: 답답함 없이 개방감 유지)
    const rails = [
      { f: 0.0,  rFar: 4.0, rNear: 8.2 },
      { f: 0.44, rFar: 3.3, rNear: 6.8 }
    ];
    for (const rl of rails) {
      const y1 = lerp(yFarTop, yFarDeck, rl.f);
      const y2 = lerp(yNearTop, yNearDeck, rl.f);

      // 파이프 하단 미세 그림자
      g.fillStyle = 'rgba(2, 6, 12, 0.28)';
      g.beginPath();
      g.moveTo(xFar, y1 - rl.rFar + 2.5);
      g.lineTo(xNear, y2 - rl.rNear + 4.0);
      g.lineTo(xNear, y2 + rl.rNear + 4.0);
      g.lineTo(xFar, y1 + rl.rFar + 2.5);
      g.closePath();
      g.fill();

      // 원통형 금속/PE 파이프 입체 쉐이딩
      const midY = (y1 + y2) * 0.5;
      const rg = g.createLinearGradient(0, midY - rl.rNear, 0, midY + rl.rNear);
      rg.addColorStop(0.0, yelHi);
      rg.addColorStop(0.28, yelMid);
      rg.addColorStop(0.76, yelDark);
      rg.addColorStop(1.0, yelDeep);
      g.fillStyle = rg;
      g.beginPath();
      g.moveTo(xFar, y1 - rl.rFar);
      g.lineTo(xNear, y2 - rl.rNear);
      g.lineTo(xNear, y2 + rl.rNear);
      g.lineTo(xFar, y1 + rl.rFar);
      g.closePath();
      g.fill();

      // 상단 자연광 반사선
      g.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      g.lineWidth = 1.0;
      g.beginPath();
      g.moveTo(xFar + 1, y1 - rl.rFar * 0.52);
      g.lineTo(xNear, y2 - rl.rNear * 0.52);
      g.stroke();
    }

    // 3) 검정 수직 지주 기둥 2개 + 베이스 플랜지 + 파이프 체결 클램프 (실물 디테일)
    const posts = [
      { t: 0.03, w: 7.5 },
      { t: 0.58, w: 12.0 }
    ];
    for (const pst of posts) {
      const px = lerp(xFar, xNear, pst.t);
      const pyTop = lerp(yFarTop, yNearTop, pst.t) - pst.w * 0.55;
      const pyDeck = lerp(yFarDeck, yNearDeck, pst.t) + 2;

      // 기둥 본체
      const pg = g.createLinearGradient(px - pst.w * 0.5, 0, px + pst.w * 0.5, 0);
      pg.addColorStop(0.0, postHi);
      pg.addColorStop(0.32, postMid);
      pg.addColorStop(1.0, postDark);
      g.fillStyle = pg;
      g.beginPath();
      g.roundRect(px - pst.w * 0.5, pyTop, pst.w, pyDeck - pyTop, 2.5);
      g.fill();

      // 상단 고무 캡
      g.fillStyle = postHi;
      g.beginPath();
      g.roundRect(px - pst.w * 0.58, pyTop - 1.5, pst.w * 1.16, 3.2, 1.5);
      g.fill();

      // 데크 고정 베이스 플레이트
      g.fillStyle = postDark;
      g.fillRect(px - pst.w * 0.85, pyDeck - 3.5, pst.w * 1.7, 5.0);

      // 파이프 체결 브래킷(볼트 느낌)
      g.fillStyle = clampCol;
      for (const rl of rails) {
        const cy = lerp(lerp(yFarTop, yFarDeck, rl.f), lerp(yNearTop, yNearDeck, rl.f), pst.t);
        g.fillRect(px - pst.w * 0.32, cy - 2.0, pst.w * 0.64, 4.0);
      }
    }

    // 4) 미세한 바닷소금/생활 질감 그레인(플라스틱 벡터 느낌 제거)
    g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 42; i++) {
      const rx = ((i * 73) % 100) / 100 * padX;
      const ry = ((i * 41 + 19) % 100) / 100 * padY;
      g.fillStyle = (i % 2 === 0) ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.065)';
      g.fillRect(rx, ry, 2.5, 1.6);
    }

    g.restore();
    return oc;
  }

  function drawPensionRailingForeground() {
    const spot = getActiveSpot();
    if (!spot.hasRailing) return;
    const th = getActiveTheme();

    const cacheKey = `${Math.round(W)}x${Math.round(H)}_${th.id}`;
    if (_railingCache.key !== cacheKey || !_railingCache.canvas) {
      _railingCache.key = cacheKey;
      _railingCache.canvas = buildPensionRailingSprite(W, H, th.id);
    }
    const spr = _railingCache.canvas;

    ctx.save();
    // 파이팅 시 카메라 패닝 시차 + 부잔교 특유의 잔잔한 상하 출렁임
    const panShiftX = -(game.cameraPanX || 0) * W * 0.22;
    const bobY = Math.sin(game.time * 1.45) * (spot.bobAmp || 2.0);
    const drawX = W - spr.width + panShiftX + 4;
    const drawY = H - spr.height + bobY + 8;

    // 1) 부잔교가 수면과 맞닿는 경계에 은은한 물그림자 & 잔물결 거품 (물 위에 진짜 떠 있는 접지감)
    const waterEdgeX1 = drawX + spr.width * 0.23;
    const waterEdgeY1 = drawY + spr.height * 0.69;
    const waterEdgeX2 = drawX + spr.width;
    const waterEdgeY2 = drawY + spr.height * 0.94;

    ctx.save();
    const shGrad = ctx.createLinearGradient(waterEdgeX1 - 24, waterEdgeY1, waterEdgeX1 + 14, waterEdgeY1 + 14);
    shGrad.addColorStop(0, 'rgba(2, 10, 18, 0)');
    shGrad.addColorStop(1, 'rgba(2, 10, 18, 0.38)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.moveTo(waterEdgeX1 - 26, waterEdgeY1 + 4);
    ctx.lineTo(waterEdgeX1 + 6, waterEdgeY1 - 2);
    ctx.lineTo(waterEdgeX2, waterEdgeY2);
    ctx.lineTo(waterEdgeX2 - 36, H + 20);
    ctx.closePath();
    ctx.fill();

    // 수면 접촉 미세 흰 포말 라인 (출렁임에 맞춰 은은히 맥동)
    const foamA = (th.id === 'yeosu_night_lamp' ? 0.10 : 0.22) + 0.06 * Math.sin(game.time * 2.6);
    ctx.strokeStyle = `rgba(224, 242, 254, ${foamA.toFixed(3)})`;
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(waterEdgeX1 - 4, waterEdgeY1 + 6);
    ctx.quadraticCurveTo(
      (waterEdgeX1 + waterEdgeX2) * 0.5 - 12,
      (waterEdgeY1 + waterEdgeY2) * 0.5 + 8 + Math.sin(game.time * 2.1) * 1.5,
      waterEdgeX2 - 14,
      waterEdgeY2 + 12
    );
    ctx.stroke();
    ctx.restore();

    // 2) 캐시된 실사 톤 + DOF 블러 난간 합성
    ctx.drawImage(spr, drawX, drawY);
    ctx.restore();
  }

  function drawDeepSeaBase() {
    const th = getActiveTheme();
    // [극사실 발앞 수중여(암초) 그림자] 10m 안쪽으로 진입하면 바닷속 깊은 갯바위 암초가 은은하게 비침
    const clarity = th.waterClarity || 1.0;
    const reefAlpha = ((game.state === 'FIGHTING' || game.state === 'SCOOPING')
      ? game.reefShadowAlpha
      : 0.08) * clamp(clarity, 0.55, 1.25);

    if (reefAlpha > 0.02) {
      ctx.save();
      const reefPanPx = -(game.cameraPanX || 0) * W * 0.52;
      ctx.translate(reefPanPx, 0);
      const baseY = H * 0.87;
      const isDiveNear = game.state === 'FIGHTING' && game.fishState === 'DIVE_3' && game.distance < 10.5;
      const pulse = isDiveNear ? (0.85 + 0.15 * Math.sin(game.time * 8)) : 1.0;

      const reefGrad = ctx.createRadialGradient(W * 0.48 - reefPanPx * 0.3, H * 0.91, 20, W * 0.48 - reefPanPx * 0.3, H * 0.89, W * 0.85);
      reefGrad.addColorStop(0, `rgba(1, 9, 14, ${(0.52 * reefAlpha * pulse).toFixed(3)})`);
      reefGrad.addColorStop(0.55, `rgba(3, 18, 26, ${(0.30 * reefAlpha * pulse).toFixed(3)})`);
      reefGrad.addColorStop(1, 'rgba(3, 18, 26, 0)');
      ctx.fillStyle = reefGrad;
      ctx.beginPath();
      ctx.moveTo(-W * 0.8, H);
      ctx.lineTo(-W * 0.8, baseY + 12);
      ctx.quadraticCurveTo(-W * 0.42, baseY - 30, -W * 0.12, baseY - 6);
      ctx.quadraticCurveTo(W * 0.18, baseY - 26, W * 0.36, baseY - 6);
      ctx.quadraticCurveTo(W * 0.54, baseY - 42, W * 0.74, baseY - 12);
      ctx.quadraticCurveTo(W * 1.02, baseY - 30, W * 1.35, baseY - 8);
      ctx.quadraticCurveTo(W * 1.62, baseY - 24, W * 1.8, baseY + 8);
      ctx.lineTo(W * 1.8, H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawWaterSurfaceOverlay() {
    // WebGL 3D 바다가 이미 완벽한 파도·윤슬·백파를 그리므로 2D 가로줄은 일절 그리지 않음!
    // 수중 감성돔이 물속에 잠겨 보일 때만 아주 얇은 해수 굴절 베일만 얹어 입체감 유지
    if (game.state === 'FIGHTING' && game.depthMeters >= 0.45) {
      const horizonY = H * HORIZON_RATIO;
      const veilAlpha = clamp((game.depthMeters - 0.45) / 3.5, 0, 0.16);
      const glaze = ctx.createLinearGradient(0, horizonY, 0, H);
      glaze.addColorStop(0, `rgba(14, 116, 144, ${(veilAlpha * 0.5).toFixed(3)})`);
      glaze.addColorStop(1, `rgba(3, 24, 36, ${veilAlpha.toFixed(3)})`);
      ctx.fillStyle = glaze;
      ctx.fillRect(0, horizonY, W, H - horizonY);
    }
  }

  function drawUnderwaterLeader(surf, fp, vis) {
    if (fp.depthPx < 1.5) return;
    ctx.save();
    const grad = ctx.createLinearGradient(surf.x, surf.y, fp.x, fp.y);
    const topColor = game.tension >= 85
      ? 'rgba(252, 165, 165, 0.72)'
      : 'rgba(207, 250, 254, 0.68)';
    const bottomAlpha = clamp(vis * 0.72, 0.03, 0.68);
    const bottomColor = game.tension >= 85
      ? `rgba(248, 113, 113, ${bottomAlpha.toFixed(3)})`
      : `rgba(14, 116, 144, ${bottomAlpha.toFixed(3)})`;

    grad.addColorStop(0, topColor);
    grad.addColorStop(1, bottomColor);
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(surf.x, surf.y);
    ctx.lineTo(fp.x, fp.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawWaterRipples() {
    const _fRip = (window.__getFloatPalette ? window.__getFloatPalette() : null);
    const _ripRgb = (_fRip && _fRip.rippleRgb) ? _fRip.rippleRgb : '224, 242, 254';
    for (const rp of game.waterRipples) {
      const a = clamp(rp.life / rp.maxLife, 0, 1) * rp.alpha;
      ctx.strokeStyle = `rgba(${_ripRgb}, ${a})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, safeR(rp.r), safeR(rp.r * 0.32), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawFoamBursts() {
    for (const f of game.foamBursts) {
      const a = clamp(f.life / f.maxLife, 0, 1);
      ctx.fillStyle = `rgba(248, 250, 252, ${a * 0.65})`;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y, safeR(f.rx), safeR(f.ry), 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWakeTrail() {
    const tr = game.wakeTrail;
    if (tr.length < 2) return;

    for (let i = 0; i < tr.length; i++) {
      const wk = tr[i];
      const alpha = clamp(wk.life / wk.maxLife, 0, 1);

      ctx.strokeStyle = `rgba(224, 242, 254, ${alpha * 0.54})`;
      ctx.lineWidth = lerp(2.1, 0.7, 1 - alpha);
      ctx.beginPath();
      ctx.ellipse(wk.x, wk.y, safeR(wk.spread), safeR(wk.spread * 0.28), 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = `rgba(248, 250, 252, ${alpha * 0.44})`;
      ctx.beginPath();
      ctx.arc(wk.x + wk.foamJitterX, wk.y + wk.foamJitterY, safeR(1.2 + alpha * 1.8), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(240, 249, 255, 0.40)';
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    for (let i = 0; i < tr.length; i++) {
      if (i === 0) ctx.moveTo(tr[i].x, tr[i].y);
      else ctx.lineTo(tr[i].x, tr[i].y);
    }
    ctx.stroke();
  }

  function drawBubbles() {
    for (const b of game.bubbles) {
      const alpha = clamp(b.life / b.maxLife, 0, 1);
      ctx.strokeStyle = `rgba(224, 242, 254, ${alpha * 0.62})`;
      ctx.fillStyle = `rgba(186, 230, 253, ${alpha * 0.28})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(b.x, b.y, safeR(b.r), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawHyperRealisticBobber(curX, curY, waterY, bobScale, isCasting) {
    const th = getActiveTheme();
    const isNightOrDawn = (th.id === 'yeosu_dawn' || th.id === 'yeosu_night_lamp');
    // 원거리에서도 또렷하게 보이는 리얼 구멍찌 스케일 (기존 대비 약 18% 확대)
    const sc = bobScale * 1.38;
    const rx = 8.2 * sc;
    const ry = 11.0 * sc;
    const subDepthPx = isCasting ? 0 : Math.max(0, curY - waterY);
    const isFullyUnder = (!isCasting && (curY - ry > waterY + 1));
    // 수중 초입부 잠김 투명도 (0px: 1.0 -> 24px: 0.72 -> 48px: 0.28)
    const subVisibility = isCasting ? 1.0 : clamp(1.0 - Math.max(0, subDepthPx - 4) / 56, 0.20, 1.0);
    // 물속에 잠길수록 파도 굴절로 미세하게 흔들림
    const refractWobbleX = (!isCasting && subDepthPx > 2)
      ? Math.sin(game.time * 10.5 + curY * 0.14) * clamp(subDepthPx * 0.08, 0, 2.6)
      : 0;
    const drawX = curX + refractWobbleX;
    const tilt = isCasting
      ? 0.35
      : (isFullyUnder
          ? Math.sin(game.time * 6.0) * 0.16
          : Math.sin(game.time * 2.3 + curX * 0.02) * 0.09);

    // 1. 수중 조수우케 & 수중찌 실루엣 (물속으로 이어지는 채비 깊이감)
    if (!isCasting) {
      ctx.save();
      const driftX = Math.sin(game.time * 1.4) * 3.8 * sc;
      const rigAlpha = clamp(0.55 * subVisibility, 0.12, 0.55);
      // 수중 목줄
      ctx.strokeStyle = `rgba(186, 230, 253, ${(rigAlpha * 0.55).toFixed(3)})`;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(drawX, curY + ry * 0.72);
      ctx.lineTo(drawX + driftX, curY + ry + 19 * sc);
      ctx.stroke();

      // 조수우케 (선명한 형광 주황 고무 구슬)
      ctx.fillStyle = `rgba(251, 146, 60, ${(rigAlpha * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(drawX + driftX * 0.45, curY + ry + 7.5 * sc, safeR(1.85 * sc), 0, Math.PI * 2);
      ctx.fill();

      // 수중찌 (청록 해수 속 유선형 다크 건메탈 실루엣)
      ctx.fillStyle = `rgba(6, 28, 42, ${(rigAlpha * 0.92).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(drawX + driftX, curY + ry + 18 * sc, safeR(3.3 * sc), safeR(5.5 * sc), 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. 수면 아래 잠겼을 때의 수중 산란광(에메랄드/주홍/케미 후광) — 본체를 숨기지 않고 뒤에 겹쳐 바닷속 실감 연출!
    if (!isCasting && subDepthPx > 3) {
      ctx.save();
      const depthNorm = clamp(subDepthPx / 38, 0, 1);
      const glowR = safeR((14 + depthNorm * 10) * sc);
      const subGlow = ctx.createRadialGradient(drawX, curY, 1, drawX, curY, glowR);
      if (isNightOrDawn) {
        subGlow.addColorStop(0, `rgba(190, 242, 100, ${(0.58 * subVisibility).toFixed(3)})`);
        subGlow.addColorStop(0.5, `rgba(45, 212, 191, ${(0.28 * subVisibility).toFixed(3)})`);
        subGlow.addColorStop(1, 'rgba(14, 116, 144, 0)');
      } else {
        subGlow.addColorStop(0, `rgba(255, 115, 65, ${(0.44 * subVisibility).toFixed(3)})`);
        subGlow.addColorStop(0.55, `rgba(20, 184, 166, ${(0.22 * subVisibility).toFixed(3)})`);
        subGlow.addColorStop(1, 'rgba(14, 116, 144, 0)');
      }
      ctx.fillStyle = subGlow;
      ctx.beginPath();
      ctx.arc(drawX, curY, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. 수면 위 떠 있을 때의 은은한 수면 반사 그림자
    if (!isCasting && !isFullyUnder) {
      ctx.save();
      ctx.fillStyle = 'rgba(4, 18, 28, 0.28)';
      ctx.beginPath();
      ctx.ellipse(curX + 1.8 * sc, waterY + 2.2 * sc, safeR(rx * 1.15), safeR(rx * 0.40), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. 고급 오동나무·우레탄 유광 구멍찌 본체 렌더링 헬퍼
    function renderFloatBody(isUnderwaterPart) {
      ctx.save();
      ctx.translate(drawX, curY);
      ctx.rotate(tilt);

      if (isUnderwaterPart) {
        ctx.globalAlpha = subVisibility;
      }

      // 실사 구멍찌 사진 (스킨 색은 윗부분에 입힘, 물속 부분은 청록 굴절색)
      if (tackleReady(TACKLE_IMG.float)) {
        const fp = (window.__getFloatPalette ? window.__getFloatPalette() : null);
        const topTint = (fp && fp.tier >= 1 && fp.top) ? fp.top[1] : null;
        const spr = getFloatSprite(topTint, isUnderwaterPart);
        const fh = ry * 2.06;
        const fw = fh * (TACKLE_IMG.float.naturalWidth / TACKLE_IMG.float.naturalHeight);
        ctx.drawImage(spr, -fw / 2, -ry * 1.02, fw, fh);
        if (isUnderwaterPart) {
          const shimmerY = Math.sin(game.time * 8.5) * ry * 0.28;
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = `rgba(125, 211, 252, ${(0.16 * subVisibility).toFixed(3)})`;
          ctx.fillRect(-fw * 0.42, shimmerY - 1.0 * sc, fw * 0.84, 1.8 * sc);
        }
        ctx.restore();
        return;
      }

      // 유선형 도토리 구멍찌 실루엣 패스 (넓은 윗어깨 + 날렵한 하단 테이퍼)
      ctx.beginPath();
      ctx.moveTo(0, -ry);
      ctx.bezierCurveTo(rx * 1.02, -ry * 0.84, rx * 1.16, -ry * 0.04, rx * 0.70, ry * 0.66);
      ctx.quadraticCurveTo(rx * 0.32, ry * 0.99, 0, ry);
      ctx.quadraticCurveTo(-rx * 0.32, ry * 0.99, -rx * 0.70, ry * 0.66);
      ctx.bezierCurveTo(-rx * 1.16, -ry * 0.04, -rx * 1.02, -ry * 0.84, 0, -ry);
      ctx.closePath();

      // 바깥쪽 아주 미세한 어두운 테두리로 파도·윤슬 위 시인성 확보
      ctx.save();
      ctx.strokeStyle = isUnderwaterPart ? 'rgba(4, 24, 34, 0.22)' : 'rgba(15, 23, 42, 0.24)';
      ctx.lineWidth = Math.max(0.55, 0.62 * sc);
      ctx.stroke();
      ctx.restore();

      ctx.clip();

      // 실사 우레탄 도장 구멍찌 팔레트 (어떤 파도·시간대에서도 최우선 시인성 유지)
      const fPal = (window.__getFloatPalette ? window.__getFloatPalette() : null) || {
        top: ['#ff9f43', '#ff521b', '#ef2315', '#881313'],
        crown: ['#fef08a', '#fb923c', 'rgba(255, 82, 27, 0)'],
        bot: ['#334155', '#0f172a', '#020617'],
        ring1: '#facc15',
        ring2: '#f1f5f9'
      };
      // 상부 64%: 초고시인성 유광 우레탄 도장
      const topGrad = ctx.createLinearGradient(-rx, -ry, rx * 1.05, ry * 0.25);
      topGrad.addColorStop(0, fPal.top[0]);
      topGrad.addColorStop(0.28, fPal.top[1]);
      topGrad.addColorStop(0.68, fPal.top[2]);
      topGrad.addColorStop(1, fPal.top[3]);
      ctx.fillStyle = topGrad;
      ctx.fillRect(-rx * 1.3, -ry * 1.15, rx * 2.6, ry * 1.44);

      // 상단 크라운 고시인성 시인대 (실제 감성돔 구멍찌 윗면 링)
      const crownGrad = ctx.createLinearGradient(-rx * 0.8, -ry, rx * 0.8, -ry * 0.52);
      crownGrad.addColorStop(0, fPal.crown[0]);
      crownGrad.addColorStop(0.55, fPal.crown[1]);
      crownGrad.addColorStop(1, fPal.crown[2]);
      ctx.fillStyle = crownGrad;
      ctx.beginPath();
      ctx.ellipse(0, -ry * 0.76, safeR(rx * 0.72), safeR(ry * 0.24), 0, 0, Math.PI * 2);
      ctx.fill();

      // 하부 36%: 딥 카본 블랙 + 메탈릭 하부 도장
      const botGrad = ctx.createLinearGradient(-rx, ry * 0.2, rx, ry);
      botGrad.addColorStop(0, fPal.bot[0]);
      botGrad.addColorStop(0.48, fPal.bot[1]);
      botGrad.addColorStop(1, fPal.bot[2]);
      ctx.fillStyle = botGrad;
      ctx.fillRect(-rx * 1.3, ry * 0.24, rx * 2.6, ry * 0.9);

      // 허리 메탈릭 2중 트림 링 (티어 2+ 다크 그루브 + 메탈릭 2단 정밀 띠)
      ctx.fillStyle = fPal.ring1;
      ctx.fillRect(-rx * 1.3, ry * 0.15, rx * 2.6, (fPal.tier >= 2 ? 1.85 : 1.55) * sc);
      if (fPal.tier >= 2) {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
        ctx.fillRect(-rx * 1.3, ry * 0.22, rx * 2.6, 0.55 * sc);
      }
      ctx.fillStyle = fPal.ring2;
      ctx.fillRect(-rx * 1.3, ry * 0.25, rx * 2.6, (fPal.tier >= 2 ? 1.25 : 0.90) * sc);

      // 티어 1+ 메탈릭 펄 코팅 스페큘러 밴드
      if (fPal.pearl) {
        const pGrad = ctx.createLinearGradient(-rx * 0.9, -ry * 0.65, rx * 0.85, ry * 0.18);
        pGrad.addColorStop(0, 'rgba(255,255,255,0)');
        pGrad.addColorStop(0.45, fPal.pearl);
        pGrad.addColorStop(0.65, 'rgba(255,255,255,0.22)');
        pGrad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = pGrad;
        ctx.beginPath();
        ctx.ellipse(rx * 0.08, -ry * 0.24, safeR(rx * 0.68), safeR(ry * 0.34), -0.35, 0, Math.PI * 2);
        ctx.fill();
      }

      // 우레탄 수지 코팅 3D 곡면 광택 하이라이트 (좌상단 빛 반사 + 우측 미세 림광)
      const specGrad = ctx.createLinearGradient(-rx * 0.76, -ry * 0.78, -rx * 0.08, ry * 0.34);
      specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
      specGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.30)');
      specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = specGrad;
      ctx.beginPath();
      ctx.ellipse(-rx * 0.36, -ry * 0.26, safeR(rx * 0.24), safeR(ry * 0.48), -0.22, 0, Math.PI * 2);
      ctx.fill();

      // 4K 실사 구멍찌 디테일: 상단 세라믹 SiC 구멍링 + 하단 황동 무게추 링 + 프레넬 수면 반사광
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(0, -ry * 0.90, safeR(rx * 0.24), safeR(ry * 0.085), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.75)';
      ctx.lineWidth = Math.max(0.6, 0.65 * sc);
      ctx.stroke();

      // 하단 황동/텅스텐 밸런스 링
      ctx.fillStyle = 'rgba(212, 175, 55, 0.78)';
      ctx.fillRect(-rx * 0.55, ry * 0.82, rx * 1.10, 1.35 * sc);

      // 프레넬 우측 수면 반사광 (에메랄드-화이트 바운스 라이트)
      ctx.strokeStyle = 'rgba(215, 245, 255, 0.42)';
      ctx.lineWidth = 1.05 * sc;
      ctx.beginPath();
      ctx.arc(rx * 0.16, -ry * 0.06, safeR(rx * 0.78), -0.58, 0.62);
      ctx.stroke();

      // 수중 잠김 부분은 깊이에 비례해 청록-에메랄드 해수 굴절 레이어를 입힘
      if (isUnderwaterPart) {
        const tintAlpha = clamp(0.36 + (subDepthPx / 46) * 0.42, 0.36, 0.78);
        ctx.fillStyle = `rgba(7, 74, 88, ${tintAlpha.toFixed(3)})`;
        ctx.fillRect(-rx * 1.4, -ry * 1.2, rx * 2.8, ry * 2.4);

        // 수중 물결 빛 굴절 띠 (Caustic shimmer)
        const shimmerY = Math.sin(game.time * 8.5) * ry * 0.28;
        ctx.fillStyle = `rgba(125, 211, 252, ${(0.22 * subVisibility).toFixed(3)})`;
        ctx.fillRect(-rx * 1.2, shimmerY - 1.2 * sc, rx * 2.4, 2.2 * sc);
      }

      ctx.restore();
    }

    if (isCasting) {
      renderFloatBody(false);
    } else if (isFullyUnder) {
      // 완전히 잠긴 초입부: 바닷속에 들어간 구멍찌 본체를 투명·청록 굴절 상태로 선명하게 표현!
      renderFloatBody(true);
    } else {
      // 수면(waterY) 기준으로 수면 아래(수중) / 수면 위(공기중) 분리 클리핑 렌더링
      ctx.save();
      ctx.beginPath();
      ctx.rect(drawX - rx * 2.8, waterY, rx * 5.6, ry * 3.4);
      ctx.clip();
      renderFloatBody(true);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.rect(drawX - rx * 2.8, curY - ry * 3.4, rx * 5.6, Math.max(0, waterY - (curY - ry * 3.4)));
      ctx.clip();
      renderFloatBody(false);
      ctx.restore();
    }

    // 5. 상단 건메탈 SiC 톱링(원줄 구멍) & 시간대별 케미라이트 (수중 초입부에서도 함께 잠겨 보임)
    ctx.save();
    ctx.translate(drawX, curY);
    ctx.rotate(tilt);
    if (isFullyUnder) {
      ctx.globalAlpha = clamp(subVisibility * 1.15, 0.24, 0.92);
    }

    // SiC 세라믹 톱 링 + 중앙 원줄 통과 구멍
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(0, -ry - 0.5 * sc, safeR(2.8 * sc), safeR(1.35 * sc), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 0.85;
    ctx.stroke();
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(0, -ry - 0.5 * sc, safeR(1.0 * sc), 0, Math.PI * 2);
    ctx.fill();

    if (isNightOrDawn) {
      // 새벽·밤바다: 케미 홀더에 형광 연두 케미라이트 자동 점등
      const chemiH = 7.6 * sc;
      const chemiW = 2.4 * sc;
      const glowPulse = 0.84 + 0.16 * Math.sin(game.time * 5.5);

      const halo = ctx.createRadialGradient(0, -ry - chemiH * 0.62, 1, 0, -ry - chemiH * 0.62, safeR(16 * sc));
      halo.addColorStop(0, `rgba(190, 242, 100, ${(0.76 * glowPulse).toFixed(3)})`);
      halo.addColorStop(0.5, `rgba(74, 222, 128, ${(0.30 * glowPulse).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, -ry - chemiH * 0.62, safeR(16 * sc), 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#bef264';
      ctx.beginPath();
      ctx.roundRect(-chemiW * 0.5, -ry - chemiH - 0.8 * sc, chemiW, chemiH, 1.1 * sc);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-chemiW * 0.22, -ry - chemiH, chemiW * 0.44, chemiH * 0.85);
    } else {
      // 낮·노을·너울: 고시인성 형광 주황 톱 핀 (작지만 원거리 시인성 확실)
      const topPinH = 3.2 * sc;
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.roundRect(-1.25 * sc, -ry - topPinH - 0.8 * sc, 2.5 * sc, topPinH, 0.9 * sc);
      ctx.fill();
    }
    ctx.restore();

    // 6. 수면 경계 표면장력 링(Meniscus) & 잠길 때 수면 위 빨려드는 소용돌이/와류 링
    if (!isCasting) {
      if (waterY > curY - ry && waterY < curY + ry) {
        const normDy = (waterY - curY) / ry;
        const widthAtWater = rx * Math.sqrt(Math.max(0.05, 1 - normDy * normDy)) * 1.10;
        ctx.save();
        ctx.strokeStyle = 'rgba(240, 249, 255, 0.90)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(curX, waterY, safeR(widthAtWater), safeR(widthAtWater * 0.35), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (isFullyUnder) {
        // 찌가 수면 아래로 막 빨려 들어간 지점의 수면 와류 링 (수면 위치 명확화)
        const vortexPulse = 0.78 + 0.22 * Math.sin(game.time * 18);
        const vortexR = safeR(rx * (0.95 + (1 - subVisibility) * 0.55) * vortexPulse);
        ctx.save();
        ctx.strokeStyle = `rgba(224, 242, 254, ${(0.62 * subVisibility).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(curX, waterY, vortexR, safeR(vortexR * 0.34), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  function drawBobberPhase() {
    const landing = getSurfacePosAtDistance(game.castDistance, game.castAimX);
    let curX = landing.x;
    let curY = landing.y;

    if (game.state === 'CASTING') {
      const t = game.castProg;
      const arcHeight = lerp(95, 165, clamp((game.castDistance - MIN_CAST_DIST) / (MAX_CAST_DIST - MIN_CAST_DIST), 0, 1));
      curX = lerp(W * 0.68, landing.x, t);
      curY = lerp(H * 0.78, landing.y, t) - Math.sin(t * Math.PI) * arcHeight;
    } else if (game.state === 'WHIFF') {
      // 헛챔질 시 저항 없이 구멍찌가 수면 위로 퐁! 튀어 올라 낚싯대 쪽으로 가볍게 날아옴
      const t = clamp(game.whiffProg, 0, 1);
      curX = lerp(landing.x, W * 0.58, t * 0.75);
      curY = lerp(landing.y, H * 0.52, t) - Math.sin(t * Math.PI) * 92;
    } else {
      const th = getActiveTheme();
      const waveHeave = (Math.sin(game.time * (2.6 * th.waveSpeed) + landing.x * 0.02) * 2.4 +
        Math.cos(game.time * (1.7 * th.waveSpeed)) * 1.3) * th.waveHeight;
      const _still = (game.omen && game.omen.still) ? game.omen.still : 0;
      curX = landing.x + (game.bobberSlideX || 0);
      curY = landing.y + waveHeave * (1 - 0.92 * _still) + game.bobberDip;
    }

    const aimAngleHint = clamp((game.castAimX || 0) * 0.45, -0.42, 0.42);
    const rodGeo = computeRodGeometry(aimAngleHint, game.bendPos, game.tipDipPos, 0, { x: curX, y: curY }, false);

    // 원줄을 낚싯대 본체보다 먼저 그려 대와 겹치는 구간이 자연스럽게 가려지도록 처리
    const isBiteNow = (game.state === 'BITE_READY');
    const isPreBite = (game.state === 'WAITING' && game.preBiteTension > 0.15);
    ctx.strokeStyle = isBiteNow ? 'rgba(240, 249, 255, 0.94)' : (isPreBite ? 'rgba(226, 232, 240, 0.85)' : 'rgba(226, 232, 240, 0.68)');
    ctx.lineWidth = isBiteNow ? 1.55 : 1.2;
    ctx.beginPath();
    ctx.moveTo(rodGeo.tipX, rodGeo.tipY);
    const _omLine = (game.omen && game.omen.line && game.state !== 'WHIFF') ? game.omen.line : 0;
    const _omSag = (game.omen && game.state === 'WAITING') ? (game.omen.still || 0) * (1 - _omLine) * 16 : 0;
    const slack = lerp((isBiteNow ? 0.5 : (game.state === 'WHIFF' ? 4 : lerp(17, 5, clamp(game.preBiteTension, 0, 1)))) + _omSag, 0.5, _omLine);
    if (_omLine > 0.02 && !isBiteNow) {
      ctx.strokeStyle = `rgba(240, 249, 255, ${lerp(0.68, 0.95, _omLine).toFixed(3)})`;
      ctx.lineWidth = lerp(1.2, 1.55, _omLine);
    }
    ctx.quadraticCurveTo((rodGeo.tipX + curX) * 0.5, (rodGeo.tipY + curY) * 0.5 + slack, curX, curY - 9);
    ctx.stroke();

    drawDiagonalIsoRod(rodGeo, false);

    const bobScale = lerp(0.56, 1.18, clamp(landing.persp * 1.35, 0, 1));
    const activeFPal = (window.__getFloatPalette ? window.__getFloatPalette() : null);
    if (game.state === 'CASTING' && activeFPal && activeFPal.trailRgb) {
      const tNow = game.castProg;
      const arcH = lerp(95, 165, clamp((game.castDistance - MIN_CAST_DIST) / (MAX_CAST_DIST - MIN_CAST_DIST), 0, 1));
      ctx.save();
      ctx.lineCap = 'round';
      for (let seg = 1; seg <= 6; seg++) {
        const tA = Math.max(0, tNow - (seg - 1) * 0.028);
        const tB = Math.max(0, tNow - seg * 0.028);
        const xA = lerp(W * 0.68, landing.x, tA);
        const yA = lerp(H * 0.78, landing.y, tA) - Math.sin(tA * Math.PI) * arcH;
        const xB = lerp(W * 0.68, landing.x, tB);
        const yB = lerp(H * 0.78, landing.y, tB) - Math.sin(tB * Math.PI) * arcH;
        const alpha = (1 - seg / 7) * (activeFPal.tier >= 3 ? 0.42 : 0.28);
        ctx.strokeStyle = `rgba(${activeFPal.trailRgb}, ${alpha.toFixed(3)})`;
        ctx.lineWidth = lerp(2.6, 0.7, seg / 6);
        ctx.beginPath();
        ctx.moveTo(xA, yA);
        ctx.lineTo(xB, yB);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (game.state !== 'CASTING' && game.state !== 'WHIFF') {
      const ringR = safeR((8 + ((game.time * 22) % 22)) * bobScale);
      const ripRgb = (activeFPal && activeFPal.rippleRgb) ? activeFPal.rippleRgb : '255, 255, 255';
      ctx.strokeStyle = `rgba(${ripRgb}, ${(0.45 * (1 - ringR / (32 * bobScale))).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(curX, landing.y + 3, ringR, ringR * 0.35, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const _bf = (game.state === 'WAITING' || game.state === 'BITE_READY') ? (game.bobberFade == null ? 1 : game.bobberFade) : 1;
    if (_bf < 0.999) { ctx.save(); ctx.globalAlpha = _bf; }
    drawHyperRealisticBobber(curX, curY, landing.y + 2, bobScale, game.state === 'CASTING' || game.state === 'WHIFF');
    if (_bf < 0.999) ctx.restore();
  }

  function drawIdleRod() {
    let previewAim = 0;
    if (castDrag.active || gyro.holdingCast) {
      const dist = gyro.holdingCast ? (Number(castMeterDist.textContent.replace('m', '')) || 18.0) : castDrag.previewDist;
      previewAim = gyro.holdingCast ? clamp((gyro.norm || 0) * 0.78, -0.78, 0.78) : (castDrag.previewAimX || 0);
      const previewPt = getSurfacePosAtDistance(dist, previewAim);
      const isTrophy = dist >= 22.0;
      const pulse = 1 + 0.14 * Math.sin(game.time * 10);
      const rScale = clamp(lerp(0.58, 1.18, previewPt.persp), 0.52, 1.18);
      ctx.save();
      ctx.strokeStyle = isTrophy ? 'rgba(250, 204, 21, 0.85)' : 'rgba(56, 189, 248, 0.85)';
      ctx.lineWidth = lerp(1.5, 2.2, previewPt.persp);
      ctx.beginPath();
      ctx.ellipse(previewPt.x, previewPt.y, safeR(21 * rScale * pulse), safeR(6.8 * rScale * pulse), 0, 0, Math.PI * 2);
      ctx.stroke();
      // 중앙 조준점
      ctx.fillStyle = isTrophy ? 'rgba(250, 204, 21, 0.92)' : 'rgba(186, 230, 253, 0.92)';
      ctx.beginPath();
      ctx.arc(previewPt.x, previewPt.y, safeR(2.6 * rScale), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const rodGeo = computeRodGeometry(previewAim * 0.42, game.bendPos, game.tipDipPos, 0, { x: W * (0.48 + previewAim * 0.25), y: H * 0.58 }, false);
    drawDiagonalIsoRod(rodGeo, false);
  }

  function drawFightingAboveWater(surf, rodGeo, isScooping = false) {
    if (isScooping) {
      drawDiagonalIsoRod(rodGeo, true);
      return;
    }
    const rod = { tipX: rodGeo.tipX, tipY: rodGeo.tipY };

    const fpMouthNow = getSubmergedFishPos(surf);
    const surfAttachBlend = clamp((0.55 - game.depthMeters) / 0.40, 0, 1);
    const waterEntryX = lerp(surf.x, fpMouthNow.x, surfAttachBlend);
    const waterEntryY = lerp(surf.y, fpMouthNow.y, surfAttachBlend);

    const moveDx = waterEntryX - game.prevWaterEntryX;
    const moveDy = waterEntryY - game.prevWaterEntryY;
    const moveDist = Math.hypot(moveDx, moveDy);

    // 원거리(25~75m) 원근 비례 축소 & 수평선 안개 감쇠 계수
    const distScale = clamp(lerp(0.28, 1.08, surf.persp), 0.26, 1.12);
    const farHazeAlpha = lerp(1.0, 0.48, clamp((game.distance - 22.0) / 53.0, 0, 1));

    if (moveDist > 1.1 * distScale || game.tension > 52) {
      game.wakeTrail.push({
        x: waterEntryX,
        y: waterEntryY,
        spread: (4.5 + clamp(moveDist * 0.9, 0, 10)) * distScale,
        expandSpeed: (19 + clamp(moveDist * 2.3, 0, 30)) * distScale,
        life: 0.46,
        maxLife: 0.46,
        foamJitterX: (Math.random() - 0.5) * 5 * distScale,
        foamJitterY: (Math.random() - 0.5) * 2 * distScale
      });
      if (game.wakeTrail.length > 28) game.wakeTrail.shift();

      if ((moveDist > 2.4 * distScale || game.tension > 76) && Math.random() < 0.5) {
        spawnSplash(waterEntryX, waterEntryY, 2, (0.55 + clamp(moveDist * 0.08, 0, 0.6)) * clamp(distScale * 1.15, 0.34, 1.1));
      }
      if (moveDist > 3.8 * distScale && Math.random() < 0.38) {
        spawnRipple(waterEntryX, waterEntryY, (22 + moveDist) * distScale, 0.48 * farHazeAlpha);
      }
    }
    game.prevWaterEntryX = waterEntryX;
    game.prevWaterEntryY = waterEntryY;

    // [노-텍스트 직관 연출] 낚싯줄 색상·굵기·진동 파형만으로 현재 상황 즉시 전달!
    let lineColor = 'rgba(241, 245, 249, 0.95)';
    let lineWidth = 1.65;
    let glowColor = null;

    const isThrashDanger = game.fishState === 'THRASH' && game.reelPower > 0.32;
    const isDangerPulse = game.tension >= 92 || game.distance >= game.warnDist || game.edgePeelingNow || isThrashDanger;

    if (isDangerPulse) {
      lineColor = '#ef4444';
      lineWidth = 2.45;
      glowColor = 'rgba(239, 68, 68, 0.85)';
    } else if (game.fishState === 'DIVE_3') {
      // 처박기: 대 세워 방어 시 청록 탄성빛, 미방어 시 묵직한 호박색 압박
      lineColor = game.diveGuardActive ? '#38bdf8' : '#f59e0b';
      lineWidth = 2.25;
      glowColor = game.diveGuardActive ? 'rgba(56, 189, 248, 0.72)' : 'rgba(245, 158, 11, 0.70)';
    } else if (game.tension >= 80) {
      lineColor = '#fb923c';
      lineWidth = 2.05;
      glowColor = 'rgba(251, 146, 60, 0.6)';
    } else if (game.pumpReelActive || game.counterActive) {
      // 펌핑 릴링 & 반대 버티기 제압 중: 맑은 하늘빛 탄성광
      lineColor = '#7dd3fc';
      lineWidth = 2.0;
      glowColor = 'rgba(56, 189, 248, 0.68)';
    } else if (game.fishState === 'GLIDE' || game.fishState === 'TIRED') {
      // 숨 고르기 & 지침: 부드러운 에메랄드-화이트 릴링 찬스 톤
      lineColor = 'rgba(220, 252, 231, 0.94)';
      lineWidth = 1.6;
    }

    // 원거리일수록 원줄이 가늘어지고 끝단이 수평선 안개에 자연스럽게 스며듦
    const perspLineWidth = lineWidth * lerp(0.54, 1.04, clamp(surf.persp * 1.45, 0, 1));
    ctx.save();
    // opt: shadowBlur 제거 (GPU 블러 병목 방지)
    if (glowColor) { /* crisp line without shadowBlur */ }
    if (game.distance > 22.0 && !isDangerPulse) {
      const lineGrad = ctx.createLinearGradient(rod.tipX, rod.tipY, waterEntryX, waterEntryY);
      lineGrad.addColorStop(0, lineColor);
      lineGrad.addColorStop(0.62, lineColor);
      lineGrad.addColorStop(1, `rgba(215, 232, 245, ${(0.88 * farHazeAlpha).toFixed(3)})`);
      ctx.strokeStyle = lineGrad;
    } else {
      ctx.strokeStyle = lineColor;
    }
    ctx.lineWidth = perspLineWidth;

    // 상태별 원줄 진동 파형:
    // - 바늘털이(THRASH): 좌우 채찍처럼 격렬한 고주파 지그재그 채찍질
    // - 처박기(DIVE_3): 3단 펄스마다 묵직한 저주파 튕김
    // - 숨 고르기(GLIDE): 떨림 없이 매끄럽게 뻗음
    let vibAmp = 0;
    let vibFreq = 78;
    if (game.fishState === 'THRASH') {
      vibAmp = isThrashDanger ? 5.2 : 3.4;
      vibFreq = 92;
    } else if (game.fishState === 'DIVE_3') {
      vibAmp = game.diveGuardActive ? 1.8 : 3.2;
      vibFreq = 54;
    } else if (game.tension > 72) {
      vibAmp = ((game.tension - 72) / 28) * 3.0;
    }

    const vibX = Math.sin(game.time * vibFreq) * vibAmp;
    const midX = (rod.tipX + waterEntryX) * 0.5 + vibX;
    const midY = (rod.tipY + waterEntryY) * 0.5 + clamp((30 - game.tension) * 0.12, 0, 2.5);

    ctx.beginPath();
    ctx.moveTo(rod.tipX, rod.tipY);
    ctx.quadraticCurveTo(midX, midY, waterEntryX, waterEntryY);
    ctx.stroke();

    // 바늘털이(THRASH) 시 채찍 잔상 세컨드 스트로크로 떨림 극대화
    if (game.fishState === 'THRASH') {
      ctx.globalAlpha = 0.34;
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(rod.tipX, rod.tipY);
      ctx.quadraticCurveTo((rod.tipX + waterEntryX) * 0.5 - vibX * 0.85, midY, waterEntryX, waterEntryY);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // 메인 원줄을 먼저 그린 뒤 낚싯대 본체를 올려 겹치는 줄을 블랭크 뒤로 완벽히 가림
    drawDiagonalIsoRod(rodGeo, true);

    // 처박기(DIVE_3) 시 입수점 주위에 수직 기포 동심원 연출 (원근 축소 반영)
    if (game.fishState === 'DIVE_3' && Math.random() < 0.28) {
      spawnRipple(waterEntryX, waterEntryY, 26 * distScale, 0.55 * farHazeAlpha);
    }

    // 1) 수중/중거리 수면 입수점 V파문 OR 수면 스키밍 시 감성돔 주둥이 뒤로 갈라지는 Bow Wake
    if (game.depthMeters >= 0.45) {
      const cutDir = clamp(-moveDx * 0.5, -1, 1);
      const vSpread = (11 + clamp(moveDist * 1.35, 0, 13)) * distScale;
      const vDepth = 5 * distScale;
      ctx.strokeStyle = `rgba(240, 249, 255, ${(0.80 * farHazeAlpha).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.85, 1.65 * distScale);
      ctx.beginPath();
      ctx.moveTo(waterEntryX - vSpread + cutDir * 4 * distScale, waterEntryY + vDepth);
      ctx.lineTo(waterEntryX, waterEntryY);
      ctx.lineTo(waterEntryX + vSpread + cutDir * 4 * distScale, waterEntryY + vDepth);
      ctx.stroke();

      ctx.fillStyle = `rgba(255, 255, 255, ${(0.76 * farHazeAlpha).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(waterEntryX, waterEntryY + 0.8 * distScale, safeR(4.4 * distScale), safeR(1.7 * distScale), 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // [수면 부상 스키밍 파문] 끌려오는 방향 뒤쪽(꼬리 방향)으로 갈라지는 자연스러운 V자 물살
      const tailScreen = projectFishBodyCenterOffset(game.fishFwd3D, game.fishRoll3D, 36 * fpMouthNow.scale);
      const tAng = Math.atan2(tailScreen.dy, tailScreen.dx);
      const wakeLen = (18 + clamp(moveDist * 2.2, 0, 18)) * clamp(fpMouthNow.scale, 0.6, 1.3);
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.56)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(fpMouthNow.x + Math.cos(tAng - 0.52) * wakeLen, fpMouthNow.y + Math.sin(tAng - 0.52) * wakeLen * 0.55);
      ctx.quadraticCurveTo(fpMouthNow.x, fpMouthNow.y + 1, fpMouthNow.x + Math.cos(tAng + 0.52) * wakeLen, fpMouthNow.y + Math.sin(tAng + 0.52) * wakeLen * 0.55);
      ctx.stroke();
      ctx.restore();

      // [정밀 입술 바늘 걸림 디테일] 3D 감성돔 주둥이 윗입술에 걸린 감성돔 3호 금속 바늘 & 목줄 매듭
      const hAng = Math.atan2(rod.tipY - fpMouthNow.y, rod.tipX - fpMouthNow.x);
      ctx.save();
      ctx.translate(fpMouthNow.x, fpMouthNow.y);
      ctx.rotate(hAng);
      if (tackleReady(TACKLE_IMG.hook)) {
        // 실사 감성돔 바늘: 바늘귀가 초릿대 쪽(+x), 굽은 허리가 입술에 걸림
        const hi = TACKLE_IMG.hook;
        const hh = 14.2, hw = hh * hi.naturalWidth / hi.naturalHeight;
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(hi, -0.79 * hw, -6.2 - 0.329 * hh, hw, hh);
        ctx.restore();
      } else {
      // 윗입술 안쪽을 물고 있는 미세 만곡 바늘 허리
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.92)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-1.8, 1.6, 2.6, Math.PI * 0.9, Math.PI * 1.95);
      ctx.stroke();
      // 바늘 축(입술 -> 바늘귀)
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.moveTo(-1.0, 0);
      ctx.lineTo(6.2, 0);
      ctx.stroke();
      // 바늘귀 은빛 광택 매듭
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(6.6, 0, 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      }
    }
  }

  function drawDiagonalIsoRod(rodGeo, isFighting) {
    const { p0, p1, p2, p3 } = rodGeo;

    // 1) 고해상도 낚싯대 커브 샘플링 (실사 카본 1호대 테이퍼 & 입체 법선 계산)
    const steps = 48;
    const pts = [];
    // 실제 대 치수(미터) → 화면 곡선 위치 매핑 (1인칭 원근: 손 쪽은 길게, 초릿대 쪽은 촘촘하게)
    // 라커룸 미리보기: 옆에서 본 전신 샷이라 원근 없이(초릿대 압축 없음) 버트캡부터 전체를 그림
    const rodSpecM = game._rodShowcase
      ? Object.assign({}, getActiveRod(), { perspK: 0.02, viewStartM: 0 })
      : getActiveRod();
    const RM = makeRodMapper(p0, p1, p2, p3, rodSpecM);
    const gripT = RM.tAt(rodSpecM.gripEndM);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push({ t, d: RM.dAt(t), ...cubicPt(p0, p1, p2, p3, t) });
    }
    for (let i = 0; i <= steps; i++) {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(steps, i + 1)];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.max(0.001, Math.hypot(dx, dy));
      pts[i].tx = dx / len;
      pts[i].ty = dy / len;
      // 화면 좌상단(새벽 광원 방향) 법선 벡터
      pts[i].nx = -pts[i].ty;
      pts[i].ny = pts[i].tx;
      // 실제 1호대 테이퍼(원경 → 선경 mm)를 원근 깊이로 나눈 화면 두께
      const d = pts[i].d;
      const dia = lerp(rodSpecM.buttDiaMm, rodSpecM.tipDiaMm, d / rodSpecM.lengthM);
      let w = Math.max(0.68, RM.wScale * dia / Math.pow(RM.depth(d), 0.85)) * (game._rodShowcase ? 1.45 : 1);
      if (d < rodSpecM.gripEndM) {
        // 손잡이/릴시트 부근 부드러운 볼륨감
        const gripProfile = Math.sin(clamp((d - rodSpecM.viewStartM) / (rodSpecM.gripEndM - rodSpecM.viewStartM), 0, 1) * Math.PI);
        w += 2.6 * gripProfile;
      }
      pts[i].w = w;
    }

    // 2) 마디(조인트) 발광 상태 계산 (상황별 자연스러운 색상·호흡·에너지 웨이브)
    const isThrashDanger = isFighting && game.fishState === 'THRASH' && game.reelPower > 0.32;
    const isDanger = isFighting && (game.tension >= 90 || game.distance >= game.warnDist || game.edgePeelingNow || isThrashDanger);
    const isHighTension = isFighting && !isDanger && (game.tension >= 74 || (game.fishState === 'DIVE_3' && !game.diveGuardActive));
    const isGuardActive = isFighting && (game.diveGuardActive || game.counterActive || game.pumpReelActive);
    const isBiteNow = (game.state === 'BITE_READY');
    const standoff = isFighting ? clamp(game.standoffLevel || 0, 0, 1) : 0;
    const breakBurst = isFighting ? clamp(game.breakBurstPulse || 0, 0, 1) : 0;

    let glowRgb = [186, 224, 248]; // 기본 대기: 차분한 새벽빛 아이스 실버-블루
    let glowIntensity = 0.24 + 0.08 * Math.sin(game.time * 2.2);
    let waveSpeed = 1.6;

    if (breakBurst > 0.04) {
      // Break! 제압 폭발: 전 마디가 눈부신 아이스 화이트-시안으로 한 번에 터짐
      glowRgb = [
        Math.round(lerp(56, 235, breakBurst)),
        Math.round(lerp(189, 250, breakBurst)),
        255
      ];
      glowIntensity = 0.72 + breakBurst * 0.45;
      waveSpeed = 12.0;
    } else if (isDanger) {
      glowRgb = [248, 113, 113]; // 위험: 붉은 경고 맥동
      glowIntensity = 0.72 + 0.28 * Math.sin(game.time * 18.0);
      waveSpeed = 9.0;
    } else if (isGuardActive && standoff > 0.12) {
      // 임계 대치 중: 하단->초릿대로 힘겹게 밀어 올리는 시안->화이트 맥동
      glowRgb = [
        Math.round(lerp(56, 195, standoff)),
        Math.round(lerp(189, 242, standoff)),
        255
      ];
      glowIntensity = lerp(0.55, 0.96, standoff) + 0.14 * Math.sin(game.time * lerp(6.0, 13.5, standoff));
      waveSpeed = lerp(5.5, 11.5, standoff);
    } else if (isHighTension) {
      glowRgb = [251, 191, 36]; // 고부하·처박기 압박: 따뜻한 앰버 골드
      glowIntensity = 0.58 + 0.20 * Math.sin(game.time * 9.5);
      waveSpeed = 5.2;
    } else if (isGuardActive) {
      glowRgb = [56, 189, 248]; // 제압·펌핑·대 세워 버티기: 맑은 시안 블루 탄성광
      glowIntensity = 0.68 + 0.22 * Math.sin(game.time * 7.5);
      waveSpeed = 6.5;
    } else if (isBiteNow) {
      glowRgb = [94, 234, 212]; // 입질 히트: 선명한 에메랄드 민트
      glowIntensity = 0.62 + 0.26 * Math.sin(game.time * 11.0);
      waveSpeed = 7.0;
    } else if (isFighting) {
      const tNorm = clamp(game.tension / 100, 0, 1);
      glowRgb = [
        Math.round(lerp(125, 245, Math.max(0, tNorm - 0.35) / 0.65)),
        Math.round(lerp(211, 200, Math.max(0, tNorm - 0.35) / 0.65)),
        Math.round(lerp(252, 130, Math.max(0, tNorm - 0.35) / 0.65))
      ];
      glowIntensity = 0.38 + tNorm * 0.32;
      waveSpeed = 3.2 + tNorm * 3.0;
    }

    const rgbaStr = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${clamp(a, 0, 1).toFixed(3)})`;

    // 사전 단계: 가이드는 대 아랫면에서 아래쪽으로 매달림 (다리와 원줄은 블랭크 뒤에 먼저 그림)
    // 6) 실사 플래그십 갯바위 LB 릴: 하단 손잡이 릴시트(t=0.095)에 밀착 장착
    const rodSpec = getActiveRod();
    const reelSpec = getActiveReel();
    const seatT = RM.tAt(rodSpec.reelSeatM);
    const reelPt = cubicPt(p0, p1, p2, p3, seatT);
    const reelPtAhead = cubicPt(p0, p1, p2, p3, seatT + 0.03);
    const rodTanAng = Math.atan2(reelPtAhead.y - reelPt.y, reelPtAhead.x - reelPt.x);
    // 릴풋은 릴시트에 직결 고정: 스풀 축이 정확히 낚싯대(1번 가이드) 방향을 향하도록 seatRot에 일치
    const rawSeatRot = rodTanAng + Math.PI / 2;
    const RT = TUNING.rod;
    // 릴시트는 낚싯대 각도를 그대로 따름 (캐스팅 순간에도 한 몸)
    const seatRot = rawSeatRot;
    // 릴: 릴풋이 릴시트에 붙고 몸통은 대 왼쪽 아래로, 스풀은 초릿대 쪽을 향함. 대가 향하는 방향과 같은 각도로 회전
    const reelRot = seatRot;
    // 대를 들어 올린 정도(파이팅 중 들기 + 캐스팅 때 뒤로 젖힘) → 릴 앞부분(스풀 쪽)도 같은 만큼 들림
    const rodRaise = (isFighting
      ? clamp((game.rodLiftNorm || 0) * 0.7 + (game.rodHandleLift || 0) * 0.5, 0, 1)
      : clamp(game.castCharge || 0, 0, 1) * 0.8);
    // 앞(스풀 쪽)이 들리는 만큼 릴풋을 축으로 대 쪽으로 살짝 젖혀짐
    // + 릴 장착 기본 기울기(릴풋 기준 회전)
    const reelPitchRot = rodRaise * 0.16 + (reelSpec.tiltDeg || 0) * Math.PI / 180;

    const reelX = reelPt.x;
    const reelY = reelPt.y;
    const rImg = REAL_ASSETS[reelSpec.spriteKey];
    const rDrawH = reelSpec.drawHeight * (game._rodShowcase ? 1.3 : 1);
    const rDrawW = (REAL_ASSETS.reelReady && rImg.naturalHeight)
      ? rDrawH * (rImg.naturalWidth / rImg.naturalHeight)
      : 64;

    // 원줄 출구 = 스풀 앞 라인롤러 지점
    const spoolLocalX = (reelSpec.spoolXRatio - reelSpec.footXRatio) * rDrawW;
    const spoolLocalY = (reelSpec.spoolYRatio - reelSpec.footYRatio) * rDrawH;
    const cosR = Math.cos(reelRot + reelPitchRot);
    const sinR = Math.sin(reelRot + reelPitchRot);
    const spoolWorldX = reelX + spoolLocalX * cosR - spoolLocalY * sinR;
    const spoolWorldY = reelY + spoolLocalX * sinR + spoolLocalY * cosR;

    // 가이드 배치: 곡선 수식 비율이 아니라 '실제 대 길이'를 따라 배치 (휘어도 간격 유지, 초릿대 쪽이 촘촘)
    // 가이드 위치: 대 끝(버트)에서의 실제 거리(m) — gt는 전장 대비 비율(크기·굵기 보간용)
    const guideTs = rodSpec.guidesM.map(m => m / rodSpec.lengthM);
    // 가이드별 단면 회전각(도): 낚싯대 단면 원을 기준으로 매달린 위치를 오른쪽으로 돌림 (1번 → 11번)
    const GUIDE_ROLL_DEG = [42, 35, 28, 21, 14, 7, 0, 0, 0, 0, 0, 0, 0];
    // 가이드 링 반지름·다리 높이(1번 → 11번): 릴 쪽 1번이 크고 높으며 원줄이 완만한 원뿔로 모임
    const GUIDE_RING = [7.4, 6.0, 4.9, 4.0, 3.3, 2.8, 2.4, 2.1, 1.85, 1.65, 1.5, 1.38, 1.25];
    const GUIDE_STAND = [17.0, 13.5, 10.8, 8.6, 6.9, 5.6, 4.6, 3.9, 3.3, 2.9, 2.6, 2.45, 2.4];
    // 실제 거리(m) → 원근 곡선 위 지점 (대 매퍼의 길이 표 재사용, 프레임당 추가 샘플링 없음)
    function pointAtLenFrac(frac) {
      const gp = RM.pointAt(frac * rodSpec.lengthM);
      gp.w = pts[clamp(Math.round(gp.t * steps), 0, steps)].w;
      return gp;
    }
    const guidePts = [];
    const guideBase = [];
    for (let g = 0; g < guideTs.length; g++) {
      const gt = guideTs[g];
      const gp = pointAtLenFrac(gt);
      // 매달림 방향 = 대 자체의 좌표계 기준(대 아랫면 = 릴이 달린 쪽 법선) → 대가 휘거나 돌아가도 가이드가 대에 고정된 채 함께 움직임
      // (예전: 화면 중력 방향 기준 + 각도에 따라 기준이 바뀌는 분기 → 휠 때 가이드가 대 주위를 오가며 따로 놂)
      let hx = gp.ty, hy = -gp.tx;
      // 단면 원 기준 회전: 매달린 방향을 오른쪽(화면 기준 반시계)으로 지정 각도만큼 돌림 (가이드마다 고정값)
      const roll = -(GUIDE_ROLL_DEG[g] || 0) * Math.PI / 180;
      const rhx = hx * Math.cos(roll) - hy * Math.sin(roll);
      const rhy = hx * Math.sin(roll) + hy * Math.cos(roll);
      hx = rhx; hy = rhy;
      // 가이드 다리 높이도 고정 (대 두께 + 가이드별 높이)
      const standOff = gp.w * 0.5 + (GUIDE_STAND[g] || 2.4) * 0.6;
      const isTipTop = gt >= 0.999;
      const gx = isTipTop ? gp.x + hx * (gp.w * 0.5 + 0.8) : gp.x + hx * standOff;
      const gy = isTipTop ? gp.y + hy * (gp.w * 0.5 + 0.8) : gp.y + hy * standOff;
      guidePts.push({ x: gx, y: gy });
      guideBase.push(gp);
      const legR = (GUIDE_RING[g] || 2) * 0.9;
      const legEx = gx - hx * legR, legEy = gy - hy * legR;
      if (!isTipTop) {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = lerp(2.6, 0.9, gt);
        ctx.beginPath();
        ctx.moveTo(gp.x - gp.tx * lerp(3.2, 0.8, gt), gp.y - gp.ty * lerp(3.2, 0.8, gt));
        ctx.lineTo(legEx, legEy);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(203, 213, 225, 0.72)';
        ctx.lineWidth = lerp(0.95, 0.45, gt);
        ctx.beginPath();
        ctx.moveTo(gp.x - gp.tx * lerp(2.2, 0.5, gt), gp.y - gp.ty * lerp(2.2, 0.5, gt));
        ctx.lineTo(legEx, legEy);
        ctx.stroke();
      }
    }
    // 스풀 출구 -> 첫 번째 가이드 -> 초릿대까지 꺾임 없는 원줄 연결
    ctx.strokeStyle = isFighting && game.tension >= 85
      ? 'rgba(251, 146, 60, 0.85)'
      : 'rgba(226, 232, 240, 0.62)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    // 릴 → 1번 가이드는 곧은 줄, 가이드 사이는 링을 정확히 지나는 부드러운 곡선(Catmull-Rom)으로 대 휨을 따라감
    ctx.moveTo(spoolWorldX, spoolWorldY);
    ctx.lineTo(guidePts[0].x, guidePts[0].y);
    for (let g = 0; g < guidePts.length - 1; g++) {
      const P0 = guidePts[Math.max(0, g - 1)], P1 = guidePts[g], P2 = guidePts[g + 1], P3 = guidePts[Math.min(guidePts.length - 1, g + 2)];
      ctx.bezierCurveTo(
        P1.x + (P2.x - P0.x) / 6, P1.y + (P2.y - P0.y) / 6,
        P2.x - (P3.x - P1.x) / 6, P2.y - (P3.y - P1.y) / 6,
        P2.x, P2.y);
    }
    ctx.stroke();


    // [아래 레이어] 가이드 링 — 대 밑에 매달려 있으므로 블랭크보다 먼저 그려 대에 자연스럽게 가려짐
    const rPalG = (window.__getRodPalette ? window.__getRodPalette() : null) || {};
    for (let g = 0; g < guideTs.length; g++) {
      const gt = guideTs[g];
      const gp = guideBase[g];
      const gx = guidePts[g].x;
      const gy = guidePts[g].y;
      const ringR = GUIDE_RING[g] || lerp(6.2, 1.25, Math.pow(gt, 0.62));
      const ringAng = Math.atan2(gp.ty, gp.tx);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(ringAng);
      ctx.strokeStyle = gt === 1.0 ? (rPalG.tipGuide || '#e2e8f0') : (rPalG.guideFrame || '#94a3b8');
      ctx.lineWidth = lerp(1.9, 1.05, gt);
      ctx.beginPath();
      ctx.ellipse(0, 0, safeR(ringR * 0.62), safeR(ringR), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#0b111b';
      ctx.lineWidth = lerp(0.95, 0.5, gt);
      ctx.beginPath();
      ctx.ellipse(0, 0, safeR(ringR * 0.46), safeR(ringR * 0.78), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.84)';
      ctx.beginPath();
      ctx.arc(-ringR * 0.15, -ringR * 0.72, Math.max(0.55, ringR * 0.18), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // [아래 레이어] 실사 릴 본체 — 대 밑에 매달리므로 블랭크보다 먼저 그려 릴풋 윗부분은 대에 가려짐
    if (REAL_ASSETS.reelReady) {
      ctx.save();
      ctx.translate(reelX, reelY);
      ctx.rotate(reelRot + reelPitchRot);
      // 드랙이 미끄러질 때만 릴이 떨림 — 파이팅이 끝난 뒤 남아 있는 상태값 때문에 대기 중에 떨지 않도록 파이팅 중으로 한정
      const reelJolt = (isFighting && game.dragSlipping) ? Math.sin(game.time * 68) * 0.85 : 0;
      const drawX = -reelSpec.footXRatio * rDrawW - 1.2;
      const drawY = -reelSpec.footYRatio * rDrawH + reelJolt;

      const rlPal = (window.__getReelPalette ? window.__getReelPalette() : null) || {
        filter: 'contrast(1.06)', spoolLip: '#e2e8f0', accent: 'rgba(203,213,225,0.45)', hood: ['#475569', '#94a3b8', '#1e293b']
      };
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.drawImage(getBakedReelSprite(rImg, rlPal.texTint, rlPal.tier), drawX, drawY, rDrawW, rDrawH);
      ctx.filter = 'none';
      ctx.shadowBlur = 0;
      // 실사 릴 사진에는 금속 반사광이 이미 들어 있어 별도 덧그림 없음
      ctx.restore();

      if (isFighting && (game.reelPower > 0.08 || game.dragSlipping)) {
        const glintY = drawY + rDrawH * ((reelSpec.spoolCenterYRatio ?? reelSpec.spoolYRatio) + 0.06 + 0.06 * Math.sin(game.reelSpin * 1.4));
        const glintX = drawX + rDrawW * (reelSpec.spoolCenterXRatio ?? reelSpec.spoolXRatio);
        const gRgb = rlPal.glintRgb || '255, 255, 255';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = game.dragSlipping ? 'rgba(254, 240, 138, 0.56)' : `rgba(${gRgb}, ${(rlPal.tier >= 2 ? 0.44 : 0.28).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(glintX, glintY, rlPal.tier >= 2 ? 13 : 10, rlPal.tier >= 2 ? 3.2 : 2.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }

    // 3) 낚싯대 본체 다층 입체 렌더링 (드롭 섀도우 -> 딥 블랙 베이스 -> 카본 그라데이션 -> X-랩 카본결 -> 스페큘러 광택)
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 3-a) 은은한 대기 그림자 (바다 배경과 자연스러운 분리)
    ctx.strokeStyle = 'rgba(2, 8, 16, 0.42)';
    for (let i = 1; i <= steps; i++) {
      const a = pts[i - 1], b = pts[i];
      ctx.lineWidth = a.w + lerp(2.2, 0.45, a.t);
      ctx.beginPath();
      ctx.moveTo(a.x + 1.5, a.y + 2.2);
      ctx.lineTo(b.x + 1.5, b.y + 2.2);
      ctx.stroke();
    }

    // 실사 플래그십 1호대 마감 팔레트
    const rPal = (window.__getRodPalette ? window.__getRodPalette() : null) || {
      base: '#131c28', tipBase: '#0b121e', mid: '#263446', tipMid: '#1b2738',
      specRgb: '226, 238, 250', rim: 'rgba(125, 175, 215, 0.18)', xwrap: 'rgba(203, 213, 225, 0.14)',
      band1: ['#d4b46a', '#fef08a'], band2: ['#64748b', '#cbd5e1'],
      ferrule: ['#475569', '#94a3b8', '#1e293b']
    };

    // 3-b') 실사 텍스처 블랭크: 실측 거리(m)에 맞춰 손잡이 사진 → 카본 블랭크 타일을 곡선을 따라 입힘
    const rodTier = ROD_TEX.tiers[activeRodTierIdx()];
    const useRodTex = rodTexReady(rodTier);
    if (useRodTex) {
      const T = ROD_TEX;
      const buttImg = getTintedRodButt(rodTier, rPal.texTint || null);
      const blankImg = rodTier.blank;
      const bh = rodTier.butt.naturalHeight, bw = rodTier.butt.naturalWidth;
      const kh = rodTier.blank.naturalHeight, kw = rodTier.blank.naturalWidth;
      const buttEndM = bw / T.BUTT_PPM;
      // 이미지 1px → 화면 px (원근 깊이 반영): 그립 지름(gripW px) = 원경
      const scrPerImg = (d) => (RM.wScale * rodSpecM.buttDiaMm / Math.pow(RM.depth(d), 0.85)) / rodTier.gripW * (game._rodShowcase ? 1.45 : 1);
      // [전설 전용] 대 뒤로 은은하게 번지는 황금 후광 (스킨을 끼면 스킨 색) — 대 위를 덮지 않도록 텍스처보다 먼저 그림
      const legendAuraRgb = rPal.texTint
          ? [parseInt(rPal.texTint.slice(1, 3), 16), parseInt(rPal.texTint.slice(3, 5), 16), parseInt(rPal.texTint.slice(5, 7), 16)].join(',')
          : '252, 211, 77';
      if (activeRodTierIdx() === 4) {
        const tm = game.time || 0;
        const auraRgb = legendAuraRgb;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // 1) 은은한 후광: 대 전체를 이어진 선 3겹(아래쪽일수록 겹쳐 두껍게)으로 그려 계단 없이 부드럽게,
        //    대를 따라 그라데이션 물결이 천천히 타고 오름
        const P0 = pts[0], P1 = pts[steps];
        const grad = ctx.createLinearGradient(P0.x, P0.y, P1.x, P1.y);
        for (let k = 0; k <= 10; k++) {
          const u = k / 10;
          const wave = 0.55 + 0.45 * Math.sin(tm * 2.2 - u * 9);
          grad.addColorStop(u, `rgba(${auraRgb}, ${((0.10 + 0.14 * wave) * (1 - u * 0.45)).toFixed(3)})`);
        }
        ctx.strokeStyle = grad;
        // 바깥으로 갈수록 넓고 옅은 4겹을 더해 가장자리가 부드럽게 사라지는 후광
        for (const [upto, wAt] of [[1.0, 0.7], [0.55, 0.28], [0.28, 0.1]]) {
          const n = Math.round(steps * upto);
          const baseW = pts[Math.round(steps * wAt)].w;
          for (const [mul, add, alpha] of [[1.25, 2, 0.55], [1.7, 4, 0.32], [2.3, 7, 0.18], [3.0, 11, 0.09]]) {
            ctx.globalAlpha = alpha;
            ctx.lineWidth = baseW * mul + add;
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i <= n; i++) ctx.lineTo(pts[i].x, pts[i].y);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
      let blankU = 0; // 블랭크 타일 진행 위치(px)
      for (let i = 1; i <= steps; i++) {
        const a = pts[i - 1], b = pts[i];
        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        if (segLen < 0.01) continue;
        const ang = Math.atan2(b.y - a.y, b.x - a.x);
        const dm = (a.d + b.d) * 0.5;
        ctx.save();
        ctx.translate(a.x, a.y);
        ctx.rotate(ang);
        if (a.d < buttEndM) {
          const sx0 = clamp(a.d * T.BUTT_PPM, 0, bw - 1);
          const sx1 = clamp(b.d * T.BUTT_PPM, sx0 + 0.5, bw);
          const dh = bh * scrPerImg(dm);
          ctx.drawImage(buttImg, sx0, 0, sx1 - sx0, bh, -0.3, -dh / 2, segLen + 0.6, dh);
        } else {
          // 블랭크: 실제 테이퍼 굵기, 타일 결은 화면 굵기에 비례해 이어 붙임
          const wReal = Math.max(0.6, (a.w + b.w) * 0.5);
          const dh = wReal * T.BLANK_SCALE * (kh / rodTier.tubeW);
          const srcLen = segLen * (kh / dh);
          let u = blankU % kw;
          if (u + srcLen <= kw) {
            ctx.drawImage(blankImg, u, 0, Math.max(0.5, srcLen), kh, -0.3, -dh / 2, segLen + 0.6, dh);
          } else {
            const first = kw - u, f = first / srcLen;
            ctx.drawImage(blankImg, u, 0, first, kh, -0.3, -dh / 2, segLen * f + 0.3, dh);
            ctx.drawImage(blankImg, 0, 0, Math.max(0.5, srcLen - first), kh, segLen * f - 0.3, -dh / 2, segLen * (1 - f) + 0.6, dh);
          }
          blankU += srcLen;
        }
        ctx.restore();
      }
      // [전설 전용] 빛 알갱이 (후광은 대 뒤에 먼저 그림)
      if (activeRodTierIdx() === 4) {
        const tm = game.time || 0;
        const auraRgb = legendAuraRgb;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        // 2) 빛 알갱이 4개: 손잡이에서 초릿대 쪽으로 흘러가며 깜빡임
        for (let k = 0; k < 4; k++) {
          const u = ((tm * 0.11 + k / 4) % 1);
          const idx = clamp(Math.round(lerp(0.06, 0.92, u) * steps), 0, steps);
          const p = pts[idx];
          const side = Math.sin(tm * 3 + k * 2.1) * p.w * 0.4;
          const px = p.x + p.nx * side, py = p.y + p.ny * side;
          const tw = Math.pow(Math.max(0, Math.sin(u * Math.PI)), 1.5) * (0.6 + 0.4 * Math.sin(tm * 9 + k * 1.7));
          const r = 3.2 + p.w * 0.6;
          const g = ctx.createRadialGradient(px, py, 0, px, py, r);
          g.addColorStop(0, `rgba(255, 248, 220, ${(0.85 * tw).toFixed(3)})`);
          g.addColorStop(0.35, `rgba(${auraRgb}, ${(0.45 * tw).toFixed(3)})`);
          g.addColorStop(1, `rgba(${auraRgb}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
      // 반대편 수면 반사 림라이트만 살짝 (사진 자체 광택 유지)
      ctx.strokeStyle = rPal.rim;
      for (let i = 1; i <= steps; i++) {
        const a = pts[i - 1], b = pts[i];
        if (b.t > 0.80) break;
        const w = (a.w + b.w) * 0.5;
        ctx.lineWidth = Math.max(0.4, w * 0.08);
        ctx.beginPath();
        ctx.moveTo(a.x - a.nx * w * 0.42, a.y - a.ny * w * 0.42);
        ctx.lineTo(b.x - b.nx * w * 0.42, b.y - b.ny * w * 0.42);
        ctx.stroke();
      }
    }

    // 3-b) 원통형 3D 음영 블랭크 (플래그십 카본 + EVA 그립 질감) — 텍스처가 없을 때 대체
    for (let i = 1; i <= (useRodTex ? 0 : steps); i++) {
      const a = pts[i - 1], b = pts[i];
      const t = b.t;
      const isGrip = (t <= gripT);
      const w = (a.w + b.w) * 0.5;

      // 베이스 다크 코어
      ctx.strokeStyle = isGrip ? '#0c1016' : (t > 0.80 ? rPal.tipBase : rPal.base);
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // 미드톤 원통 그라데이션 (광원 쪽으로 약간 시프트)
      const shiftMid = w * 0.14;
      ctx.strokeStyle = isGrip ? '#1b222c' : (t > 0.80 ? rPal.tipMid : rPal.mid);
      ctx.lineWidth = Math.max(0.7, w * 0.56);
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * shiftMid, a.y + a.ny * shiftMid);
      ctx.lineTo(b.x + b.nx * shiftMid, b.y + b.ny * shiftMid);
      ctx.stroke();

      // 고급 티어 메탈릭 마블링 / 프리즘 펄 레이어 (티어 1+)
      if (!isGrip && rPal.marbling && t > gripT + 0.005 && t < 0.86) {
        const waveM = 0.55 + 0.45 * Math.sin(t * 26 - (game.time || 0) * (rPal.prism ? 2.4 : 1.1));
        ctx.strokeStyle = rPal.prism
          ? (i % 2 === 0 ? `rgba(245, 208, 130, ${(0.28 * waveM).toFixed(3)})` : `rgba(192, 132, 252, ${(0.34 * waveM).toFixed(3)})`)
          : rPal.marbling;
        ctx.lineWidth = Math.max(0.6, w * 0.34);
        ctx.beginPath();
        ctx.moveTo(a.x + a.nx * w * 0.06, a.y + a.ny * w * 0.06);
        ctx.lineTo(b.x + b.nx * w * 0.06, b.y + b.ny * w * 0.06);
        ctx.stroke();
      }

      // 날카로운 새벽빛 스페큘러 하이라이트 (고급 카본·티타늄·프리즘 클리어코트 광택)
      if (!isGrip && t < 0.96) {
        const shiftHi = w * 0.25;
        const boost = rPal.specBoost || 1.0;
        const flow = (rPal.tier >= 2) ? (0.85 + 0.22 * Math.sin(t * 14 - (game.time || 0) * 2.2)) : 1.0;
        const hiAlpha = clamp(lerp(0.46, 0.20, t) * boost * flow, 0.16, 0.92);
        ctx.strokeStyle = `rgba(${rPal.specRgb}, ${hiAlpha.toFixed(3)})`;
        ctx.lineWidth = Math.max(0.5, w * (rPal.tier >= 3 ? 0.22 : 0.18));
        ctx.beginPath();
        ctx.moveTo(a.x + a.nx * shiftHi, a.y + a.ny * shiftHi);
        ctx.lineTo(b.x + b.nx * shiftHi, b.y + b.ny * shiftHi);
        ctx.stroke();
      } else if (isGrip) {
        // 무광 EVA 폼 그립 소프트 하이라이트
        const shiftHi = w * 0.22;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = Math.max(0.9, w * 0.24);
        ctx.beginPath();
        ctx.moveTo(a.x + a.nx * shiftHi, a.y + a.ny * shiftHi);
        ctx.lineTo(b.x + b.nx * shiftHi, b.y + b.ny * shiftHi);
        ctx.stroke();
      }

      // 반대편 하늘/수면 반사 림라이트 (입체감 마감)
      if (t < 0.80) {
        const shiftRim = -w * 0.30;
        ctx.strokeStyle = rPal.rim;
        ctx.lineWidth = Math.max(0.45, w * (rPal.tier >= 2 ? 0.16 : 0.12));
        ctx.beginPath();
        ctx.moveTo(a.x + a.nx * shiftRim, a.y + a.ny * shiftRim);
        ctx.lineTo(b.x + b.nx * shiftRim, b.y + b.ny * shiftRim);
        ctx.stroke();
      }

      // 하단~중단 미세 카본 X-랩 크로스 패턴 (티어 1+ 더블 크로스 직조)
      if (t > gripT + 0.01 && t < (rPal.xwrapDouble ? 0.72 : 0.62) && i % 2 === 0) {
        const half = w * 0.44;
        ctx.strokeStyle = rPal.xwrap;
        ctx.lineWidth = rPal.xwrapDouble ? 1.05 : 0.75;
        ctx.beginPath();
        ctx.moveTo(a.x - a.nx * half, a.y - a.ny * half);
        ctx.lineTo(b.x + b.nx * half, b.y + b.ny * half);
        ctx.stroke();
        if (rPal.xwrapDouble) {
          ctx.strokeStyle = rPal.xwrap2 || rPal.xwrap;
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(a.x + a.nx * half, a.y + a.ny * half);
          ctx.lineTo(b.x - b.nx * half, b.y - b.ny * half);
          ctx.stroke();
        }
      }
    }

    // 3-c) 포어그립 끝단(t=0.185) 메탈릭 와인딩 체크(장식 링)
    const drawMetalBand = (tPos, halfLen, baseColor, rimColor) => {
      const idx = clamp(Math.round(tPos * steps), 1, steps - 1);
      const p = pts[idx];
      const ang = Math.atan2(p.ty, p.tx);
      const r = p.w * 0.54;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      const g = ctx.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, rimColor);
      g.addColorStop(0.35, baseColor);
      g.addColorStop(0.75, '#0f172a');
      g.addColorStop(1, rimColor);
      ctx.fillStyle = g;
      ctx.fillRect(-halfLen, -r, halfLen * 2, r * 2);
      ctx.restore();
    };
    if (!useRodTex) {
      drawMetalBand(gripT, 3.0, rPal.band1[0], rPal.band1[1]);
      drawMetalBand(RM.tAt(rodSpecM.gripEndM - 0.05), 1.4, rPal.band2[0], rPal.band2[1]);
    }

    // 4) 중간중간 마디(조인트) 메탈 페룰 + 자연스럽게 빛나는 광섬유 밴드
    const jointTs = rodSpecM.jointsM.map(m => RM.tAt(m));
    for (let j = 0; j < jointTs.length; j++) {
      const jt = jointTs[j];
      const idx = clamp(Math.round(jt * steps), 2, steps - 2);
      const p = pts[idx];
      const ang = Math.atan2(p.ty, p.tx);
      const w = p.w;
      const r = w * 0.56;
      // 실사 텍스처일 때는 실제 이음새처럼 얇은 건메탈 립 + 가는 발광 슬릿만
      const bandLen = lerp(6.8, 3.6, rodSpecM.jointsM[j] / rodSpecM.lengthM) * (useRodTex ? 0.42 : 1);

      // 마디마다 순차적으로 흐르는 미세 파동 (하단 -> 초릿대 방향)
      const travelWave = 0.72 + 0.28 * Math.sin(game.time * waveSpeed - j * 1.15);
      const localGlow = clamp(glowIntensity * travelWave, 0.14, 1.0);

      // 4-a) 주변 대기·블랭크로 자연스럽게 번지는 소프트 엠비언트 글로우 (가산 합성)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const auraR = Math.max(8, w * 2.6 + localGlow * 11);
      const aura = ctx.createRadialGradient(p.x, p.y, Math.max(0.8, w * 0.2), p.x, p.y, auraR);
      aura.addColorStop(0, rgbaStr(glowRgb, localGlow * 0.18));
      aura.addColorStop(0.42, rgbaStr(glowRgb, localGlow * 0.06));
      aura.addColorStop(1, rgbaStr(glowRgb, 0));
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(p.x, p.y, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 4-b) 마디 메탈 슬리브(건메탈 + 샴페인 골드 엣지 + 중앙 발광 슬릿)
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);

      // 보강 페룰 본체 (낚싯대 스킨 연동)
      const metalGrad = ctx.createLinearGradient(0, -r, 0, r);
      const fer = useRodTex ? ['#3a3f47', '#9aa1ab', '#1a1d22'] : rPal.ferrule;
      metalGrad.addColorStop(0, fer[0]);
      metalGrad.addColorStop(0.32, fer[1]);
      metalGrad.addColorStop(0.62, fer[2]);
      metalGrad.addColorStop(1, '#090e16');
      ctx.fillStyle = metalGrad;
      ctx.fillRect(-bandLen, -r, bandLen * 2, r * 2);

      // 양끝 샴페인 골드 얇은 금속 링
      if (!useRodTex) {
        ctx.fillStyle = 'rgba(218, 186, 114, 0.85)';
        ctx.fillRect(-bandLen, -r, 1.15, r * 2);
        ctx.fillRect(bandLen - 1.15, -r, 1.15, r * 2);
      }

      // 중앙 광섬유 발광 링 (어두운 틈새에서 자연스럽게 배어 나오는 입체 발광)
      const slitW = useRodTex ? Math.max(0.9, bandLen * 0.5) : Math.max(1.8, bandLen * 0.68);
      const slitGrad = ctx.createLinearGradient(0, -r, 0, r);
      slitGrad.addColorStop(0, rgbaStr(glowRgb, localGlow * 0.55));
      slitGrad.addColorStop(0.35, `rgba(255, 255, 255, ${(0.45 + localGlow * 0.52).toFixed(3)})`);
      slitGrad.addColorStop(0.65, rgbaStr(glowRgb, 0.45 + localGlow * 0.55));
      slitGrad.addColorStop(1, rgbaStr(glowRgb, localGlow * 0.35));
      ctx.fillStyle = slitGrad;
      ctx.fillRect(-slitW * 0.5, -r * 0.96, slitW, r * 1.92);

      ctx.restore();
    }

    // 5) 가이드 래핑(실 감은 부분)만 블랭크 위에 — 링은 아래 레이어에 먼저 그려짐
    for (let g = 0; g < guideTs.length; g++) {
      const gt = guideTs[g];
      const gp = guideBase[g];
      if (gt < 0.99) {
        const ang = Math.atan2(gp.ty, gp.tx);
        const wLen = lerp(3.5, 0.85, gt);
        ctx.save();
        ctx.translate(gp.x, gp.y);
        ctx.rotate(ang);
        ctx.fillStyle = rPal.wrapColor || '#090d14';
        ctx.fillRect(-wLen, -gp.w * 0.55, wLen * 2, gp.w * 1.10);
        if (rPal.wrapAccent) {
          ctx.fillStyle = rPal.wrapAccent;
          ctx.fillRect(-wLen, -gp.w * 0.55, 1.0, gp.w * 1.10);
          ctx.fillRect(wLen - 1.0, -gp.w * 0.55, 1.0, gp.w * 1.10);
        }
        ctx.restore();
      }

    }

    // 티어 2+ 초릿대 끝단 시인성 & 프레스티지 오라 (밤바다 초릿대 시인성 보강)
    if (rPal.tipAura && guidePts.length) {
      const tipP = guidePts[guidePts.length - 1];
      const pulse = 0.82 + 0.18 * Math.sin((game.time || 0) * 3.1);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const auraR = rPal.tier >= 4 ? 14.5 : 10.5;
      const gTip = ctx.createRadialGradient(tipP.x, tipP.y, 0.6, tipP.x, tipP.y, auraR * pulse);
      gTip.addColorStop(0, rPal.tipAura);
      gTip.addColorStop(0.45, rPal.rim || rPal.tipAura);
      gTip.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = gTip;
      ctx.beginPath();
      ctx.arc(tipP.x, tipP.y, auraR * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 프리미엄 아노다이징 릴시트 + 실사 LB 릴 정방향 체결 (베이스 -> 릴풋 안착 -> 상하단 고정 후드 덮음)
    // 실사 손잡이 텍스처에는 릴시트·후드가 이미 있으므로 그릴 때만 코드 릴시트 사용
    ctx.save();
    if (useRodTex) ctx.globalAlpha = 0;
    ctx.translate(reelX, reelY);
    ctx.rotate(seatRot);

    // 1) 아노다이징 릴시트 베이스 바디 (릴풋 안쪽)
    const sb = rPal.seatBase || ['#334155', '#0f172a', '#020617'];
    const seatGrad = ctx.createLinearGradient(-6, 0, 6, 0);
    seatGrad.addColorStop(0, sb[0]);
    seatGrad.addColorStop(0.45, sb[1]);
    seatGrad.addColorStop(1, sb[2]);
    ctx.fillStyle = seatGrad;
    ctx.fillRect(-5.6, -16.5, 11.0, 33.0);

    // 3) 상·하단 금속 고정 후드 & 샴페인 골드 잠금 링 (릴풋 양끝을 실제로 물어 고정)
    const rlHood = (window.__getReelPalette ? window.__getReelPalette().hood : null) || ['#475569', '#94a3b8', '#1e293b'];
    const hoodGrad = ctx.createLinearGradient(-6.2, 0, 5.8, 0);
    hoodGrad.addColorStop(0, rlHood[0]);
    hoodGrad.addColorStop(0.32, rlHood[1]);
    hoodGrad.addColorStop(0.68, '#1e293b');
    hoodGrad.addColorStop(1, '#090e16');
    ctx.fillStyle = hoodGrad;
    ctx.fillRect(-6.2, -17.2, 11.8, 5.6);
    ctx.fillRect(-6.2, 11.6, 11.8, 5.6);

    // 스킨 연동 아노다이징 잠금 링 & 하이라이트
    ctx.fillStyle = rPal.seatLock || '#d4b46a';
    ctx.fillRect(-6.2, -12.6, 11.8, 1.35);
    ctx.fillRect(-6.2, 11.25, 11.8, 1.35);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.52)';
    ctx.fillRect(-4.8, -16.8, 2.2, 4.4);
    ctx.fillRect(-4.8, 12.2, 2.2, 4.4);
    ctx.restore();
    ctx.restore();

    const tipGuide = guidePts[guidePts.length - 1];

    // [펌핑 충전 완료 시각 파동] 대를 들어 펌핑이 충전되면 초릿대 끝에 맑은 링 파동 1회 발산!
    if (isFighting && game.pumpChargePulse > 0.03) {
      const prog = 1 - game.pumpChargePulse;
      const ringR = lerp(5, 26, prog);
      ctx.save();
      ctx.strokeStyle = `rgba(74, 222, 128, ${(game.pumpChargePulse * 0.85).toFixed(3)})`;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(tipGuide.x, tipGuide.y, safeR(ringR), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // [초릿대 끝 자연스러운 미세 발광 팁 (야간/새벽 시인성 + 파이팅 탄성 잔광)]
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const tipGlowR = isFighting ? (isGuardActive || isDanger ? 11.5 : 8.0) : 5.5;
    const tipAlpha = isFighting ? clamp(glowIntensity * 0.72, 0.25, 0.78) : 0.26;
    const auraGrad = ctx.createRadialGradient(tipGuide.x, tipGuide.y, 0.8, tipGuide.x, tipGuide.y, tipGlowR);
    auraGrad.addColorStop(0, rgbaStr(glowRgb, tipAlpha));
    auraGrad.addColorStop(1, rgbaStr(glowRgb, 0));
    ctx.fillStyle = auraGrad;
    ctx.beginPath();
    ctx.arc(tipGuide.x, tipGuide.y, tipGlowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    return { tipX: tipGuide.x, tipY: tipGuide.y };
  }

