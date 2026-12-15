/* ON THE LINE · js/11-result-ruler-modal.js — 원본 메인 스크립트 7693~8576줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ---------------- 실사 계측자 + 살아 숨 쉬는 실사 감성돔 결과 모달 ---------------- */
  // Tier 1 / Tier 4 포지드 드라이 카본 결정론적 플레이크 패턴 (프레임당 GC 0)
  const RULER_FORGED_FLAKES = (() => {
    const arr = [];
    for (let i = 0; i < 68; i++) {
      const s1 = Math.sin(i * 127.1 + 31.7) * 43758.5453;
      const s2 = Math.sin(i * 269.5 + 18.3) * 43758.5453;
      const s3 = Math.sin(i * 419.2 + 7.1) * 43758.5453;
      const s4 = Math.sin(i * 91.7 + 55.4) * 43758.5453;
      arr.push({
        x: s1 - Math.floor(s1),
        y: s2 - Math.floor(s2),
        w: 9 + (s3 - Math.floor(s3)) * 18,
        h: 4.5 + (s4 - Math.floor(s4)) * 9.5,
        a: (s3 - Math.floor(s3)) * Math.PI,
        bright: (i % 3 === 0)
      });
    }
    return arr;
  })();

  function _rulerRoundRect(c, x, y, w, h, r) {
    if (c.roundRect) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      return;
    }
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // 기본(클래식) 계측판 실사 이미지 — 왼쪽 스테인리스 스토퍼 + 'ON THE LINE' 각인 포함
  const RULER_CLASSIC_IMG = new Image();
  RULER_CLASSIC_IMG.decoding = 'async';
  RULER_CLASSIC_IMG.src = './assets/img/ruler_classic.webp';
  const RULER_CLASSIC_STOP = 106 / 3061; // 이미지 폭 대비 스토퍼(0cm 영점) 안쪽 경계 위치
  const rulerClassicReady = () => RULER_CLASSIC_IMG.complete && RULER_CLASSIC_IMG.naturalWidth > 0;

  function drawInGameRulerBoard(targetCtx, cw, ch, skinOverride, opts) {
    const prevRCtx = rCtx;
    const prevSkin = (typeof seasonProfile !== 'undefined') ? seasonProfile.rulerSkin : 'classic';
    const o = opts || {};
    const isPreview = o.isPreview !== false; // 기본값 true (라커룸 프리뷰/썸네일 호환)
    const isCard = !!o.isCard;
    const animT = (typeof o.animT === 'number') ? o.animT : ((typeof game !== 'undefined' && game.time) ? game.time : 1.65);

    try {
      rCtx = targetCtx;
      const activeSkin = skinOverride || prevSkin || 'classic';
      const isClassic = activeSkin === 'classic';
      const isCarbon = activeSkin === 'carbon';
      const isGold = activeSkin === 'gold';
      const isTitanium = activeSkin === 'arena_neon';
      const isChallenger = activeSkin === 'challenger_crown';

      const padL = 19;
      const padR = 15;
      const scaleSpan = cw - padL - padR;
      const rawFishSize = (typeof o.sizeCm === 'number') ? o.sizeCm : ((typeof game !== 'undefined' && game.fishSize) ? game.fishSize : 46.2);
      const maxCm = (typeof getRulerMaxCm === 'function') ? getRulerMaxCm(rawFishSize) : 60;
      const fishCm = clamp(rawFishSize, 15, maxCm);
      const scanProg = (typeof o.scanProgress === 'number') ? clamp(o.scanProgress, 0, 1) : 1;
      const tailTargetX = padL + (fishCm / maxCm) * scaleSpan;
      const curScanX = padL + (tailTargetX - padL) * scanProg;

      // 1. 리얼 계측판 베이스 (Tier 0 빈티지 올드 화이트 유지, Tier 1~4 하이테크 최고급 소재 진화)
      const boardGrad = rCtx.createLinearGradient(0, 0, cw, ch);
      if (isClassic) {
        // 기존 오래된 하얀색 플라스틱 계측판 그대로 유지 (세월감 있는 아이보리/오프화이트 PVC 질감)
        boardGrad.addColorStop(0, '#efefe9');
        boardGrad.addColorStop(0.42, '#e4e3da');
        boardGrad.addColorStop(0.78, '#d8d6cb');
        boardGrad.addColorStop(1, '#cac7ba');
      } else if (isCarbon) {
        // Tier 1: 포지드 3K 드라이 카본
        boardGrad.addColorStop(0, '#1c1f24');
        boardGrad.addColorStop(0.5, '#13161a');
        boardGrad.addColorStop(1, '#0c0e12');
      } else if (isGold) {
        // Tier 2: 다크 텅스텐 코어 + CNC 샴페인 골드
        boardGrad.addColorStop(0, '#3a3022');
        boardGrad.addColorStop(0.28, '#262018');
        boardGrad.addColorStop(0.68, '#1e1913');
        boardGrad.addColorStop(1, '#2f2619');
      } else if (isTitanium) {
        // Tier 3: 항공우주 Grade-5 비드블라스트 티타늄
        boardGrad.addColorStop(0, '#4a535e');
        boardGrad.addColorStop(0.35, '#363e47');
        boardGrad.addColorStop(0.75, '#2b323b');
        boardGrad.addColorStop(1, '#3d4652');
      } else {
        // Tier 4: 스모크 옵시디언 사파이어 글라스
        boardGrad.addColorStop(0, '#0a0d14');
        boardGrad.addColorStop(0.45, '#0e111b');
        boardGrad.addColorStop(0.78, '#141022');
        boardGrad.addColorStop(1, '#080a10');
      }
      rCtx.fillStyle = boardGrad;
      rCtx.fillRect(0, 0, cw, ch);

      // 2. 티어별 소재 마이크로 텍스처 & 하드웨어 프레임
      if (isClassic) {
        // Tier 0 전용: 기존 미세 황변 얼룩 + 입체 비네팅 + 갯바위 스크래치 + 물방울 3개 그대로 보존
        rCtx.save();
        const stain1 = rCtx.createRadialGradient(cw * 0.22, ch * 0.82, 4, cw * 0.22, ch * 0.82, cw * 0.28);
        stain1.addColorStop(0, 'rgba(168, 156, 128, 0.18)');
        stain1.addColorStop(1, 'rgba(168, 156, 128, 0)');
        rCtx.fillStyle = stain1;
        rCtx.fillRect(0, 0, cw, ch);
        const stain2 = rCtx.createRadialGradient(cw * 0.80, ch * 0.20, 4, cw * 0.80, ch * 0.20, cw * 0.26);
        stain2.addColorStop(0, 'rgba(150, 144, 124, 0.15)');
        stain2.addColorStop(1, 'rgba(150, 144, 124, 0)');
        rCtx.fillStyle = stain2;
        rCtx.fillRect(0, 0, cw, ch);
        rCtx.restore();

        const edgeVig = rCtx.createRadialGradient(cw * 0.5, ch * 0.5, cw * 0.28, cw * 0.5, ch * 0.5, cw * 0.65);
        edgeVig.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
        edgeVig.addColorStop(1, 'rgba(104, 98, 84, 0.26)');
        rCtx.fillStyle = edgeVig;
        rCtx.fillRect(0, 0, cw, ch);

        rCtx.save();
        rCtx.strokeStyle = 'rgba(82, 78, 68, 0.18)';
        rCtx.lineWidth = 0.8;
        const scratches = [
          [0.14, 0.24, 0.29, 0.34], [0.56, 0.18, 0.72, 0.29],
          [0.74, 0.15, 0.86, 0.42], [0.20, 0.80, 0.41, 0.72],
          [0.64, 0.35, 0.94, 0.31], [0.44, 0.21, 0.50, 0.38]
        ];
        for (const [x1, y1, x2, y2] of scratches) {
          rCtx.beginPath();
          rCtx.moveTo(cw * x1, ch * y1);
          rCtx.lineTo(cw * x2, ch * y2);
          rCtx.stroke();
        }
        const drops = [[0.18, 0.79, 4.2, 5.4], [0.49, 0.27, 2.8, 3.2], [0.66, 0.66, 3.4, 4.2]];
        for (const [dx, dy, rx, ry] of drops) {
          rCtx.fillStyle = 'rgba(110, 76, 0, 0.24)';
          rCtx.beginPath();
          rCtx.ellipse(cw * dx + 1, ch * dy + 1.4, rx, ry, 0.2, 0, Math.PI * 2);
          rCtx.fill();
          rCtx.fillStyle = 'rgba(255, 246, 198, 0.55)';
          rCtx.beginPath();
          rCtx.ellipse(cw * dx, ch * dy, rx, ry, 0.2, 0, Math.PI * 2);
          rCtx.fill();
          rCtx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          rCtx.beginPath();
          rCtx.arc(cw * dx - rx * 0.3, ch * dy - ry * 0.3, rx * 0.28, 0, Math.PI * 2);
          rCtx.fill();
        }
        rCtx.restore();
      } else if (isCarbon) {
        // Tier 1: 포지드 드라이 카본 플레이크 + 무광 클리어코트 사선 반사광
        rCtx.save();
        for (let i = 0; i < RULER_FORGED_FLAKES.length; i++) {
          const f = RULER_FORGED_FLAKES[i];
          rCtx.save();
          rCtx.translate(f.x * cw, f.y * ch);
          rCtx.rotate(f.a);
          rCtx.fillStyle = f.bright ? 'rgba(255, 255, 255, 0.055)' : 'rgba(0, 0, 0, 0.34)';
          rCtx.fillRect(-f.w * 0.5, -f.h * 0.5, f.w, f.h);
          rCtx.restore();
        }
        const cGloss = rCtx.createLinearGradient(0, 0, cw * 0.85, ch);
        cGloss.addColorStop(0, 'rgba(255, 255, 255, 0.085)');
        cGloss.addColorStop(0.45, 'rgba(255, 255, 255, 0.01)');
        cGloss.addColorStop(1, 'rgba(255, 255, 255, 0.045)');
        rCtx.fillStyle = cGloss;
        rCtx.fillRect(0, 0, cw, ch);
        rCtx.strokeStyle = 'rgba(239, 68, 68, 0.24)';
        rCtx.lineWidth = 1.5;
        rCtx.strokeRect(0.75, 0.75, cw - 1.5, ch - 1.5);
        rCtx.restore();
      } else if (isGold) {
        // Tier 2: CNC 브러시드 샴페인 골드 베젤 + 텅스텐 헤어라인 + 사파이어 크리스탈 인레이 + 광택 스윕
        rCtx.save();
        const bz = 6;
        const goldFrame = rCtx.createLinearGradient(0, 0, cw, ch);
        goldFrame.addColorStop(0, '#f3dfa2');
        goldFrame.addColorStop(0.32, '#cfa756');
        goldFrame.addColorStop(0.65, '#9d7932');
        goldFrame.addColorStop(1, '#e6cc83');
        rCtx.strokeStyle = goldFrame;
        rCtx.lineWidth = bz * 2;
        rCtx.strokeRect(0, 0, cw, ch);

        rCtx.strokeStyle = 'rgba(243, 223, 162, 0.085)';
        rCtx.lineWidth = 0.7;
        for (let y = bz + 2; y < ch - bz; y += 3.5) {
          rCtx.beginPath();
          rCtx.moveTo(bz, y);
          rCtx.lineTo(cw - bz, y);
          rCtx.stroke();
        }

        // 중앙 사파이어 크리스탈 인레이 바
        const barY = ch * 0.175, barH = 5;
        const sap = rCtx.createLinearGradient(cw * 0.08, barY, cw * 0.94, barY);
        sap.addColorStop(0, '#0f172a');
        sap.addColorStop(0.44, '#1e3a5f');
        sap.addColorStop(0.54, '#93c5fd');
        sap.addColorStop(0.62, '#1e293b');
        sap.addColorStop(1, '#090d16');
        rCtx.fillStyle = sap;
        rCtx.fillRect(cw * 0.08, barY, cw * 0.86, barH);
        rCtx.strokeStyle = 'rgba(243, 223, 162, 0.45)';
        rCtx.lineWidth = 0.75;
        rCtx.strokeRect(cw * 0.08, barY, cw * 0.86, barH);

        // 메탈릭 사선 광택 스윕
        const sweepX = ((animT * 0.34) % 1.6 - 0.3) * cw;
        const sw = rCtx.createLinearGradient(sweepX - 52, 0, sweepX + 52, ch);
        sw.addColorStop(0, 'rgba(255, 248, 220, 0)');
        sw.addColorStop(0.5, 'rgba(255, 248, 220, 0.15)');
        sw.addColorStop(1, 'rgba(255, 248, 220, 0)');
        rCtx.fillStyle = sw;
        rCtx.fillRect(0, 0, cw, ch);
        rCtx.restore();
      } else if (isTitanium) {
        // Tier 3: 항공우주 Grade-5 티타늄 챔퍼 프레임 + CNC 쿨링 노치 + 광학 에미터 스트립
        rCtx.save();
        const bz = 6;
        rCtx.strokeStyle = '#6b7785';
        rCtx.lineWidth = bz * 2;
        rCtx.strokeRect(0, 0, cw, ch);
        rCtx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
        rCtx.lineWidth = 1;
        rCtx.strokeRect(bz, bz, cw - bz * 2, ch - bz * 2);

        // 상/하단 우측 CNC 쿨링 노치
        rCtx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
        rCtx.lineWidth = 1.6;
        for (let k = 0; k < 7; k++) {
          const gx = cw * 0.68 + k * 6.2;
          rCtx.beginPath(); rCtx.moveTo(gx, 1); rCtx.lineTo(gx - 3, bz - 1); rCtx.stroke();
          rCtx.beginPath(); rCtx.moveTo(gx, ch - 1); rCtx.lineTo(gx - 3, ch - bz + 1); rCtx.stroke();
        }

        // 좌측 상단 아이스블루 광학 에미터 스트립
        const emX = cw * 0.085, emY = 4.5, emW = cw * 0.15, emH = 3.2;
        const emG = rCtx.createLinearGradient(emX, emY, emX + emW, emY);
        emG.addColorStop(0, '#38bdf8');
        emG.addColorStop(0.5, '#e0f2fe');
        emG.addColorStop(1, '#0284c7');
        rCtx.fillStyle = emG;
        rCtx.fillRect(emX, emY, emW, emH);
        rCtx.restore();
      } else {
        // Tier 4: 포지드 카본 외곽 프레임 + 스모크 사파이어 글라스 + 로즈 샴페인 베젤 + 광학 그리드
        rCtx.save();
        for (let i = 0; i < RULER_FORGED_FLAKES.length; i++) {
          const f = RULER_FORGED_FLAKES[i];
          const fx = f.x * cw, fy = f.y * ch;
          if (fy > ch * 0.11 && fy < ch * 0.89 && fx > cw * 0.06 && fx < cw * 0.96) continue;
          rCtx.save();
          rCtx.translate(fx, fy);
          rCtx.rotate(f.a);
          rCtx.fillStyle = f.bright ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.36)';
          rCtx.fillRect(-f.w * 0.5, -f.h * 0.5, f.w, f.h);
          rCtx.restore();
        }

        const bz = 6;
        const trimG = rCtx.createLinearGradient(0, 0, cw, ch);
        trimG.addColorStop(0, '#d9a566');
        trimG.addColorStop(0.35, '#8c6b43');
        trimG.addColorStop(0.7, '#b48a54');
        trimG.addColorStop(1, '#e8c48e');
        rCtx.strokeStyle = trimG;
        rCtx.lineWidth = 2.4;
        rCtx.strokeRect(bz * 0.5, bz * 0.5, cw - bz, ch - bz);

        // 사파이어 글라스 하부 은은한 바이올렛 광학 그리드
        rCtx.strokeStyle = 'rgba(192, 132, 252, 0.075)';
        rCtx.lineWidth = 0.6;
        for (let x = bz + 18; x < cw - bz; x += 18) {
          rCtx.beginPath(); rCtx.moveTo(x, bz); rCtx.lineTo(x, ch - bz); rCtx.stroke();
        }
        for (let y = bz + 18; y < ch - bz; y += 18) {
          rCtx.beginPath(); rCtx.moveTo(bz, y); rCtx.lineTo(cw - bz, y); rCtx.stroke();
        }

        // 사파이어 글라스 사선 반사광
        const sheen = rCtx.createLinearGradient(0, 0, cw * 0.55, ch * 0.85);
        sheen.addColorStop(0, 'rgba(255, 255, 255, 0.095)');
        sheen.addColorStop(0.42, 'rgba(255, 255, 255, 0.02)');
        sheen.addColorStop(0.43, 'rgba(255, 255, 255, 0)');
        sheen.addColorStop(1, 'rgba(168, 85, 247, 0.06)');
        rCtx.fillStyle = sheen;
        rCtx.fillRect(bz, bz, cw - bz * 2, ch - bz * 2);
        rCtx.restore();
      }

      // 3. 0cm 영점 하드웨어 스토퍼 바
      if (isClassic) {
        // 기존 브러시드 알루미늄 금속 스토퍼 바 그대로 유지
        const barGrad = rCtx.createLinearGradient(padL - 8, 0, padL, 0);
        barGrad.addColorStop(0, '#52525b');
        barGrad.addColorStop(0.35, '#e4e4e7');
        barGrad.addColorStop(0.65, '#a1a1aa');
        barGrad.addColorStop(1, '#27272a');
        rCtx.fillStyle = barGrad;
        rCtx.fillRect(padL - 8, 0, 8, ch);
        rCtx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        rCtx.fillRect(padL, 0, 3, ch);
      } else {
        const stopW = padL - 3;
        const stopGrad = rCtx.createLinearGradient(0, 0, stopW, 0);
        if (isCarbon) {
          stopGrad.addColorStop(0, '#ef4444');
          stopGrad.addColorStop(0.45, '#b91c1c');
          stopGrad.addColorStop(1, '#7f1d1d');
        } else if (isGold) {
          stopGrad.addColorStop(0, '#f7e5ad');
          stopGrad.addColorStop(0.5, '#c99f48');
          stopGrad.addColorStop(1, '#7a5c1d');
        } else if (isTitanium) {
          stopGrad.addColorStop(0, '#94a3b8');
          stopGrad.addColorStop(0.5, '#64748b');
          stopGrad.addColorStop(1, '#334155');
        } else {
          stopGrad.addColorStop(0, '#e2be84');
          stopGrad.addColorStop(0.28, '#27202b');
          stopGrad.addColorStop(0.74, '#17131c');
          stopGrad.addColorStop(1, '#cfa462');
        }
        rCtx.fillStyle = stopGrad;
        rCtx.fillRect(0, 0, stopW, ch);
        rCtx.fillStyle = 'rgba(255, 255, 255, 0.22)';
        rCtx.fillRect(stopW - 1, 0, 1, ch);
        rCtx.fillStyle = 'rgba(0, 0, 0, 0.32)';
        rCtx.fillRect(stopW, 0, 3, ch);

        // 상/하단 육각 고정 볼트
        for (const by of [13, ch - 13]) {
          rCtx.beginPath();
          rCtx.arc(stopW * 0.5, by, 2.3, 0, Math.PI * 2);
          rCtx.fillStyle = (isChallenger || isGold) ? '#f3dfa2' : '#cbd5e1';
          rCtx.fill();
        }

        // Tier 4 중앙 LiDAR 에미터 광학 렌즈
        if (isChallenger) {
          const lensH = 26;
          rCtx.fillStyle = '#090512';
          rCtx.fillRect(stopW * 0.26, ch * 0.5 - lensH * 0.5, stopW * 0.48, lensH);
          const pulse = 0.82 + 0.18 * Math.sin(animT * 3.8);
          const lg = rCtx.createRadialGradient(stopW * 0.5, ch * 0.5, 0.5, stopW * 0.5, ch * 0.5, 8.5);
          lg.addColorStop(0, `rgba(254, 240, 138, ${0.95 * pulse})`);
          lg.addColorStop(0.45, `rgba(192, 132, 252, ${0.68 * pulse})`);
          lg.addColorStop(1, 'rgba(192, 132, 252, 0)');
          rCtx.fillStyle = lg;
          rCtx.beginPath();
          rCtx.arc(stopW * 0.5, ch * 0.5, 8.5, 0, Math.PI * 2);
          rCtx.fill();
        }
      }

      // 1~3 대체: 실사 계측판 이미지 (스토퍼 안쪽 경계 = 0cm 영점 padL에 정확히 맞춤)
      const useClassicImg = isClassic && rulerClassicReady();
      if (useClassicImg) {
        const iw = RULER_CLASSIC_IMG.naturalWidth, ih = RULER_CLASSIC_IMG.naturalHeight;
        const stopSrc = iw * RULER_CLASSIC_STOP;
        rCtx.drawImage(RULER_CLASSIC_IMG, 0, 0, stopSrc, ih, 0, 0, padL, ch);
        rCtx.drawImage(RULER_CLASSIC_IMG, stopSrc, 0, iw - stopSrc, ih, padL, 0, cw - padL, ch);
      }

      // 4. 0~maxCm 정밀 눈금
      const tickTop = isClassic ? 0 : 7;
      const tickBot = isClassic ? ch : ch - 7;
      const numY = isClassic ? 28 : 34;

      rCtx.font = '800 10px -apple-system, sans-serif';
      rCtx.textAlign = 'center';
      rCtx.textBaseline = 'alphabetic';

      // 2mm 보조 미세 눈금
      const totalMm = maxCm * 10;
      const subCol = isClassic ? 'rgba(28, 25, 23, 0.42)'
        : isCarbon ? 'rgba(203, 213, 225, 0.30)'
        : isGold ? 'rgba(201, 159, 72, 0.32)'
        : isTitanium ? 'rgba(56, 189, 248, 0.30)'
        : 'rgba(217, 165, 102, 0.30)';
      rCtx.strokeStyle = subCol;
      rCtx.lineWidth = 0.65;
      for (let mm = 0; mm <= totalMm; mm += 2) {
        if (mm % 10 === 0) continue;
        const x = padL + (mm / totalMm) * scaleSpan;
        const isHalfCm = mm % 5 === 0;
        const tickH = isHalfCm ? 4.5 : 2.8;
        rCtx.beginPath();
        rCtx.moveTo(x, tickTop);
        rCtx.lineTo(x, tickTop + tickH);
        rCtx.moveTo(x, tickBot);
        rCtx.lineTo(x, tickBot - tickH);
        rCtx.stroke();
      }

      // 1cm / 5cm / 10cm 주 눈금
      const litCmLimit = isPreview ? (maxCm * 0.72) : (fishCm * scanProg);
      for (let cm = 0; cm <= maxCm; cm++) {
        const x = padL + (cm / maxCm) * scaleSpan;
        const is10 = cm % 10 === 0;
        const is5 = cm % 5 === 0;
        const tickH = is10 ? 17 : (is5 ? 11.5 : 6.8);

        if (isClassic) {
          rCtx.strokeStyle = '#1c1917';
          rCtx.fillStyle = '#1c1917';
        } else if (isCarbon) {
          rCtx.strokeStyle = is10 ? '#f1f5f9' : (is5 ? 'rgba(226, 232, 240, 0.76)' : 'rgba(148, 163, 184, 0.40)');
          rCtx.fillStyle = '#e2e8f0';
        } else if (isGold) {
          rCtx.strokeStyle = is10 ? '#f7e5ad' : (is5 ? 'rgba(232, 199, 115, 0.80)' : 'rgba(201, 159, 72, 0.42)');
          rCtx.fillStyle = '#f3dfa2';
        } else if (isTitanium) {
          const lit = cm <= litCmLimit;
          rCtx.strokeStyle = lit
            ? (is10 ? '#e0f2fe' : (is5 ? '#7dd3fc' : 'rgba(56, 189, 248, 0.62)'))
            : 'rgba(148, 163, 184, 0.28)';
          rCtx.fillStyle = lit ? '#bae6fd' : 'rgba(148, 163, 184, 0.45)';
        } else {
          rCtx.strokeStyle = is10 ? '#f5d08a' : (is5 ? 'rgba(216, 180, 254, 0.82)' : 'rgba(217, 165, 102, 0.42)');
          rCtx.fillStyle = '#f5d08a';
        }

        rCtx.lineWidth = is10 ? 1.65 : 0.95;
        rCtx.beginPath();
        rCtx.moveTo(x, tickTop);
        rCtx.lineTo(x, tickTop + tickH);
        rCtx.moveTo(x, tickBot);
        rCtx.lineTo(x, tickBot - tickH);
        rCtx.stroke();

        // 10cm 미세 가이드라인 (Tier 1~4)
        if (!isClassic && is10 && cm > 0 && cm < maxCm) {
          rCtx.save();
          rCtx.strokeStyle = isTitanium ? 'rgba(125, 211, 252, 0.10)'
            : isChallenger ? 'rgba(217, 165, 102, 0.11)'
            : 'rgba(255, 255, 255, 0.055)';
          rCtx.lineWidth = 0.65;
          rCtx.beginPath();
          rCtx.moveTo(x, tickTop + tickH + 2);
          rCtx.lineTo(x, tickBot - tickH - 2);
          rCtx.stroke();
          rCtx.restore();
        }

        if (is10 && cm > 0) {
          rCtx.fillText(`${cm}`, x, numY);
        }
      }

      // 5. 티어별 광학 필드 (물고기 뒤쪽 레이어)
      const activeBeamX = isPreview
        ? (padL + scaleSpan * (0.68 + 0.08 * Math.sin(animT * 1.4)))
        : curScanX;
      if (isTitanium) {
        const fieldG = rCtx.createLinearGradient(padL, 0, activeBeamX, 0);
        fieldG.addColorStop(0, 'rgba(56, 189, 248, 0.03)');
        fieldG.addColorStop(0.84, 'rgba(56, 189, 248, 0.09)');
        fieldG.addColorStop(1, 'rgba(125, 211, 252, 0.22)');
        rCtx.fillStyle = fieldG;
        rCtx.fillRect(padL, tickTop + 2, Math.max(1, activeBeamX - padL), tickBot - tickTop - 4);
      } else if (isChallenger) {
        const stopW = padL - 3;
        const fanG = rCtx.createLinearGradient(stopW, ch * 0.5, activeBeamX, ch * 0.5);
        fanG.addColorStop(0, 'rgba(245, 208, 138, 0.22)');
        fanG.addColorStop(0.55, 'rgba(192, 132, 252, 0.10)');
        fanG.addColorStop(1, 'rgba(245, 208, 138, 0.18)');
        rCtx.fillStyle = fanG;
        rCtx.beginPath();
        rCtx.moveTo(stopW, ch * 0.5);
        rCtx.lineTo(activeBeamX, tickTop + 14);
        rCtx.lineTo(activeBeamX, tickBot - 14);
        rCtx.closePath();
        rCtx.fill();
      }

      // 6. 공식 대회 계측판 각인 워터마크 (하단 눈금과 겹치지 않도록 정렬) — 실사 이미지에는 각인이 이미 있음
      rCtx.save();
      if (useClassicImg) rCtx.globalAlpha = 0;
      const wmInk = isClassic ? 'rgba(15, 23, 42, 0.30)'
        : isCarbon ? 'rgba(241, 245, 249, 0.28)'
        : isGold ? 'rgba(243, 223, 162, 0.44)'
        : isTitanium ? 'rgba(186, 230, 253, 0.46)'
        : 'rgba(245, 208, 138, 0.50)';
      const wmLine = isClassic ? 'rgba(15, 23, 42, 0.16)'
        : isGold ? 'rgba(243, 223, 162, 0.22)'
        : isTitanium ? 'rgba(125, 211, 252, 0.24)'
        : isChallenger ? 'rgba(245, 208, 138, 0.25)'
        : 'rgba(241, 245, 249, 0.15)';
      const wmBaseY = ch - 24;
      // 자간 넓힌 글자를 오른쪽 정렬로 찍기 (letterSpacing 미지원 브라우저 대비 한 글자씩)
      const drawSpacedRight = (text, rightX, y, spacing) => {
        let x = rightX;
        for (let i = text.length - 1; i >= 0; i--) {
          const chW = rCtx.measureText(text[i]).width;
          x -= chW;
          rCtx.fillText(text[i], x, y);
          x -= spacing;
        }
        return rightX - x;
      };
      rCtx.textAlign = 'left';
      rCtx.textBaseline = 'alphabetic';
      // 브랜드 각인: 굵은 와이드 로고 + 얇은 밑줄 (등급·닉네임 등 추가 문구 없음)
      rCtx.fillStyle = wmInk;
      rCtx.font = '900 13px "Helvetica Neue", Arial, -apple-system, sans-serif';
      const brandW = drawSpacedRight('ON THE LINE', cw - 12, wmBaseY - 13, 2.6);
      rCtx.strokeStyle = wmLine;
      rCtx.lineWidth = 0.9;
      rCtx.beginPath();
      rCtx.moveTo(cw - 12 - brandW, wmBaseY - 9.5);
      rCtx.lineTo(cw - 12, wmBaseY - 9.5);
      rCtx.stroke();
      rCtx.restore();

      // 7. 라커룸 프리뷰 전용 라이브 마커/스캔 빔 (결과창에서는 물고기 위에 별도 렌더)
      if (isPreview) {
        drawRulerPrecisionOverlay(rCtx, cw, ch, activeSkin, {
          padL, padR, maxCm, fishCm: maxCm * 0.72,
          beamX: activeBeamX,
          animT,
          showTag: false,
          isCard
        });
      }
    } finally {
      rCtx = prevRCtx;
    }
  }

  function drawRulerPrecisionOverlay(c, cw, ch, activeSkin, cfg) {
    const isClassic = activeSkin === 'classic';
    const isCarbon = activeSkin === 'carbon';
    const isGold = activeSkin === 'gold';
    const isTitanium = activeSkin === 'arena_neon';
    const isChallenger = activeSkin === 'challenger_crown';
    const padL = cfg.padL || 19;
    const stopW = padL - 3;
    const topY = isClassic ? 14 : 9;
    const botY = isClassic ? (ch - 14) : (ch - 9);
    const tx = cfg.beamX;
    const animT = cfg.animT || 0;

    c.save();
    if (isClassic) {
      // Tier 0: 기존 붉은 점선 마커 그대로 유지
      c.strokeStyle = 'rgba(185, 28, 28, 0.85)';
      c.setLineDash([4, 3]);
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(tx, topY);
      c.lineTo(tx, botY);
      c.stroke();
    } else if (isCarbon) {
      // Tier 1: 크림슨 레이저 점선 마커 + 상하단 마크
      c.strokeStyle = 'rgba(248, 113, 113, 0.88)';
      c.setLineDash([4, 3]);
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(tx, topY);
      c.lineTo(tx, botY);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = '#f87171';
      c.fillRect(tx - 3, topY - 1, 6, 2.2);
      c.fillRect(tx - 3, botY - 1.2, 6, 2.2);
    } else if (isGold) {
      // Tier 2: 샴페인 골드 실선 + 다이아몬드 포인터
      c.strokeStyle = '#f5d08a';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(tx, topY);
      c.lineTo(tx, botY);
      c.stroke();
      c.fillStyle = '#fde68a';
      c.beginPath();
      c.moveTo(tx, topY);
      c.lineTo(tx + 4.5, topY + 5);
      c.lineTo(tx, topY + 10);
      c.lineTo(tx - 4.5, topY + 5);
      c.closePath();
      c.fill();
    } else if (isTitanium) {
      // Tier 3: 아이스블루 광학 스캔 빔 + 디지털 텔레메트리 배지
      const pulse = 0.84 + 0.16 * Math.sin(animT * 4.5);
      const beamG = c.createLinearGradient(tx - 10, 0, tx + 10, 0);
      beamG.addColorStop(0, 'rgba(56, 189, 248, 0)');
      beamG.addColorStop(0.5, `rgba(125, 211, 252, ${0.34 * pulse})`);
      beamG.addColorStop(1, 'rgba(56, 189, 248, 0)');
      c.fillStyle = beamG;
      c.fillRect(tx - 10, topY, 20, botY - topY);

      c.strokeStyle = '#7dd3fc';
      c.lineWidth = 1.65;
      c.beginPath();
      c.moveTo(tx, topY);
      c.lineTo(tx, botY);
      c.stroke();

      if (cfg.showTag) {
        const tagW = 54, tagH = 18;
        const tagX = clamp(tx - tagW - 6, padL + 4, cw - tagW - 6);
        const tagY = botY - 40;
        c.fillStyle = 'rgba(8, 22, 38, 0.88)';
        _rulerRoundRect(c, tagX, tagY, tagW, tagH, 4);
        c.fill();
        c.strokeStyle = 'rgba(125, 211, 252, 0.70)';
        c.lineWidth = 0.9;
        c.stroke();
        c.fillStyle = '#e0f2fe';
        c.font = '700 9.5px monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`${cfg.fishCm.toFixed(1)}cm`, tagX + tagW * 0.5, tagY + tagH * 0.5 + 0.5);
      }
    } else if (isChallenger) {
      // Tier 4: 듀얼 LiDAR 크로스 빔 (샴페인 골드 + 바이올렛) + 타깃 레티클 + HUD 배지
      const pulse = 0.82 + 0.18 * Math.sin(animT * 4.2);
      c.strokeStyle = `rgba(245, 208, 138, ${0.65 * pulse})`;
      c.lineWidth = 1.0;
      c.beginPath();
      c.moveTo(stopW, ch * 0.5);
      c.lineTo(tx, ch * 0.5);
      c.stroke();

      c.strokeStyle = `rgba(192, 132, 252, ${0.46 * pulse})`;
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(stopW, ch * 0.5);
      c.lineTo(tx, topY + 14);
      c.moveTo(stopW, ch * 0.5);
      c.lineTo(tx, botY - 14);
      c.stroke();

      const lGlow = c.createLinearGradient(tx - 12, 0, tx + 12, 0);
      lGlow.addColorStop(0, 'rgba(217, 165, 102, 0)');
      lGlow.addColorStop(0.5, `rgba(245, 208, 138, ${0.34 * pulse})`);
      lGlow.addColorStop(1, 'rgba(192, 132, 252, 0)');
      c.fillStyle = lGlow;
      c.fillRect(tx - 12, topY, 24, botY - topY);

      c.strokeStyle = '#f5d08a';
      c.lineWidth = 1.75;
      c.beginPath();
      c.moveTo(tx, topY);
      c.lineTo(tx, botY);
      c.stroke();

      // 꼬리 끝 광학 타깃 레티클 링
      const ringR = (cfg.isCard ? 4.5 : 7.2) + 0.7 * Math.sin(animT * 5.0);
      c.strokeStyle = '#e9d5ff';
      c.lineWidth = 1.1;
      c.beginPath();
      c.arc(tx, ch * 0.5, ringR, 0, Math.PI * 2);
      c.stroke();
      c.fillStyle = '#fef08a';
      c.beginPath();
      c.arc(tx, ch * 0.5, 2.2, 0, Math.PI * 2);
      c.fill();

      if (cfg.showTag) {
        const tagW = 72, tagH = 19;
        const tagX = clamp(tx - tagW - 6, padL + 4, cw - tagW - 6);
        const tagY = botY - 41;
        c.fillStyle = 'rgba(12, 8, 24, 0.90)';
        _rulerRoundRect(c, tagX, tagY, tagW, tagH, 4);
        c.fill();
        c.strokeStyle = 'rgba(245, 208, 138, 0.76)';
        c.lineWidth = 0.9;
        c.stroke();
        c.fillStyle = '#f5d08a';
        c.font = '700 9px monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`LiDAR ${cfg.fishCm.toFixed(1)}`, tagX + tagW * 0.5, tagY + tagH * 0.5 + 0.5);
      }
    }
    c.restore();
  }

  function drawRulerWithLivingFish() {
    const rect = rulerCanvas.getBoundingClientRect();
    const cw = Math.max(280, rect.width || 344);
    const ch = 185;
    if (rulerCanvas.width !== Math.floor(cw * DPR) || rulerCanvas.height !== Math.floor(ch * DPR)) {
      rulerCanvas.width = Math.floor(cw * DPR);
      rulerCanvas.height = Math.floor(ch * DPR);
    }
    rCtx.setTransform(DPR, 0, 0, DPR, 0, 0);

    const activeSkin = (typeof seasonProfile !== 'undefined' && seasonProfile.rulerSkin) ? seasonProfile.rulerSkin : 'classic';
    const padL = 19;
    const padR = 15;
    const scaleSpan = cw - padL - padR;
    const maxCm = getRulerMaxCm(game.fishSize);
    const fishCm = clamp(game.fishSize, 15, maxCm);
    const tailTargetX = padL + (fishCm / maxCm) * scaleSpan;
    const t = game.time;

    // Tier 3/4 계측 모달 오픈 시 0cm -> 꼬리 끝 광학 스캔 락온 이징
    const openT = (typeof window.__rulerOpenTime === 'number') ? window.__rulerOpenTime : 0;
    const elapsed = Math.max(0, t - openT);
    const rawProg = clamp(elapsed / 0.78, 0, 1);
    const scanProgress = (activeSkin === 'arena_neon' || activeSkin === 'challenger_crown')
      ? (1 - Math.pow(1 - rawProg, 3))
      : 1;
    const beamX = padL + (tailTargetX - padL) * scanProgress;

    // 1. 계측판 베이스 + 눈금 + 광학 필드(뒤 레이어) + 공식 워터마크
    drawInGameRulerBoard(rCtx, cw, ch, activeSkin, {
      isPreview: false,
      animT: t,
      sizeCm: fishCm,
      scanProgress
    });

    // 2. 살아 숨 쉬는 실사 감성돔 (24-슬라이스 실시간 호흡 + 꼬리 미세 흔들림 + 젖은 광택)
    if (REAL_ASSETS.fishReady) {
      const img = REAL_ASSETS.fishActive || REAL_ASSETS.fish;
      const iw = img.naturalWidth || img.width || 540;
      const ih = img.naturalHeight || img.height || 310;
      const totalLen = tailTargetX - padL;
      const drawH = Math.min(ch * 0.72, totalLen * (ih / iw));
      const centerY = ch * 0.54;

      const gillBreath = 0.5 + 0.5 * Math.sin(t * 3.4);
      const tailWag = Math.sin(t * 4.6) * 3.8;
      const slices = 24;

      // 입체 드롭 섀도우 (계측판에 자연스럽게 밀착)
      rCtx.save();
      const _sx = padL + totalLen * 0.45, _sy = centerY + drawH * 0.28, _srx = safeR(totalLen * 0.42), _sry = safeR(drawH * 0.14);
      const _sg = rCtx.createRadialGradient(_sx, _sy, _sry * 0.15, _sx, _sy, Math.max(_srx, _sry));
      _sg.addColorStop(0, activeSkin === 'classic' ? 'rgba(38, 24, 0, 0.32)' : 'rgba(0, 0, 0, 0.52)');
      _sg.addColorStop(0.65, activeSkin === 'classic' ? 'rgba(38, 24, 0, 0.14)' : 'rgba(0, 0, 0, 0.22)');
      _sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      rCtx.fillStyle = _sg;
      rCtx.beginPath();
      rCtx.ellipse(_sx, _sy, _srx, _sry, 0, 0, Math.PI * 2);
      rCtx.fill();
      rCtx.restore();

      // 멀티-슬라이스 실사 변형 (머리 고정, 아가미 미세 팽창 호흡, 꼬리 자연스러운 살랑임)
      for (let i = 0; i < slices; i++) {
        const r0 = i / slices;
        const r1 = (i + 1) / slices;
        const rMid = (r0 + r1) * 0.5;

        const tailFactor = Math.pow(clamp((rMid - 0.35) / 0.65, 0, 1), 1.8);
        const dy = tailWag * tailFactor;

        const gillZone = Math.exp(-Math.pow((rMid - 0.22) / 0.08, 2));
        const breathStretch = 1.0 + gillZone * gillBreath * 0.032;

        const sx = r0 * iw;
        const sw = (r1 - r0) * iw;
        const dx = padL + r0 * totalLen;
        const dw = (r1 - r0) * totalLen + 0.7;
        const shDraw = drawH * breathStretch;

        rCtx.drawImage(img, sx, 0, sw, ih, dx, centerY - shDraw * 0.5 + dy, dw, shDraw);
      }

      // 젖은 비늘 위 은은한 숨결 광택 스윕
      const sheenX = padL + totalLen * (0.28 + 0.18 * Math.sin(t * 1.6));
      const sheenGrad = rCtx.createRadialGradient(sheenX, centerY - drawH * 0.08, 2, sheenX, centerY - drawH * 0.08, drawH * 0.32);
      sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
      sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      rCtx.fillStyle = sheenGrad;
      rCtx.beginPath();
      rCtx.arc(sheenX, centerY - drawH * 0.08, drawH * 0.32, 0, Math.PI * 2);
      rCtx.fill();
    }

    // 3. 티어별 정밀 계측 오버레이 (물고기 위 레이어: 점선 / 골드 다이아 / 광학 스캔 빔 / LiDAR 크로스 빔 + HUD)
    drawRulerPrecisionOverlay(rCtx, cw, ch, activeSkin, {
      padL, padR, maxCm, fishCm,
      beamX,
      animT: t,
      showTag: scanProgress > 0.82,
      isCard: false
    });

    // 고스트 기록선 (라이벌/1위 친구 기록 깃발 마커)
    if (typeof getRulerGhostTarget === 'function') {
      const ghost = getRulerGhostTarget();
      if (ghost && ghost.cm > 0 && ghost.cm <= maxCm) {
        const gx = padL + (ghost.cm / maxCm) * scaleSpan;
        const beaten = game.fishSize > ghost.cm;
        rCtx.save();
        rCtx.setLineDash([4, 3]);
        rCtx.strokeStyle = beaten ? 'rgba(74, 222, 128, 0.92)' : 'rgba(248, 113, 113, 0.92)';
        rCtx.lineWidth = 1.6;
        rCtx.beginPath();
        rCtx.moveTo(gx, 16);
        rCtx.lineTo(gx, ch - 16);
        rCtx.stroke();
        rCtx.setLineDash([]);

        // 상단 미니멀 메탈 깃발 태그
        const flagLabel = `${beaten ? '✓' : '🚩'} ${ghost.nick} ${ghost.cm.toFixed(1)}`;
        rCtx.font = '800 9.5px -apple-system, sans-serif';
        const tw = rCtx.measureText(flagLabel).width + 12;
        const fx = clamp(gx - tw * 0.5, padL + 2, cw - tw - 4);
        const fy = 22;
        rCtx.fillStyle = beaten ? 'rgba(6, 78, 59, 0.92)' : 'rgba(127, 29, 29, 0.92)';
        rCtx.strokeStyle = beaten ? '#4ade80' : '#fca5a5';
        rCtx.lineWidth = 1;
        rCtx.beginPath();
        rCtx.roundRect(fx, fy, tw, 17, 5);
        rCtx.fill();
        rCtx.stroke();
        rCtx.fillStyle = '#ffffff';
        rCtx.textAlign = 'center';
        rCtx.fillText(flagLabel, fx + tw * 0.5, fy + 11.8);
        rCtx.restore();
      }
    }
  }

  function drawSplashes() {
    const slowBoost = clamp((1.0 - game.slowMo.currentScale) / 0.75, 0, 1);
    if (slowBoost > 0.15) {
      ctx.save(); // opt: 파티클 shadowBlur 제거
    }
    for (let i = 0; i < game.splashParticles.length; i++) {
      const p = game.splashParticles[i];
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      const r = safeR(p.size * (1 + slowBoost * 0.36));
      ctx.fillStyle = slowBoost > 0.15
        ? `rgba(255, 255, 255, ${Math.min(1, alpha * 1.12)})`
        : `rgba(240, 249, 255, ${alpha * 0.9})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (slowBoost > 0.15) {
      ctx.restore();
    }
  }

  /* ---------------- 터치 드래그 시 손가락 위치의 초미니멀 직관 피드백 (텍스트 0%) ---------------- */
  function drawMinimalTouchRing() {
    if (isGyroActive() || !pointer.active || game.state !== 'FIGHTING') return;
    const sx = pointer.startX;
    const sy = pointer.startY;
    const cx = pointer.curX;
    const cy = pointer.curY;

    ctx.save();
    // 시작점 미세 앵커 도트
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 시작점 -> 손가락 위치 얇은 탄성 연결선
    const isLifting = pointer.touchLift >= 0.25;
    const isReeling = game.reelPower >= 0.18;
    const strokeCol = isLifting
      ? 'rgba(74, 222, 128, 0.45)'
      : (isReeling ? 'rgba(56, 189, 248, 0.45)' : 'rgba(255, 255, 255, 0.22)');

    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(cx, cy);
    ctx.stroke();

    // 손가락 위치 미세 텐션 링 (지름 26px)
    const ringR = isLifting ? lerp(13, 17, pointer.touchLift) : lerp(12, 15, game.reelPower);
    ctx.strokeStyle = isLifting
      ? 'rgba(134, 239, 172, 0.62)'
      : (isReeling ? 'rgba(125, 211, 252, 0.62)' : 'rgba(255, 255, 255, 0.34)');
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
    ctx.stroke();

    // 위로 드래그(릴링) 시 미세 회전 아크 표시
    if (isReeling) {
      const a0 = game.reelSpin * 0.9;
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.72)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(cx, cy, ringR - 3.5, a0, a0 + Math.PI * 0.75);
      ctx.stroke();
    }
    ctx.restore();
  }


