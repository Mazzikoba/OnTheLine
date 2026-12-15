/* ON THE LINE · js/02-data-themes-spots.js — 원본 메인 스크립트 325~577줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ---------------- 확장형 게임 데이터 테이블 (어종 · 낚싯대 · 릴) ---------------- */
  const SPECIES_DB = {
    gamsungdom: {
      id: 'gamsungdom',
      name: '감성돔',
      regionTitle: '갯바위 감성돔',
      trophyTitle: '★ 5짜 대물 감성돔 ★',
      trophyCm: 50.0,
      // 현실적인 여수 감성돔 씨알 분포 (20대 주력 / 30대 보통 / 40대 귀함 / 50+ 초희귀)
      sizeTiersStable: [
        { min: 21.0, max: 29.8, weight: 0.48 },
        { min: 30.0, max: 39.8, weight: 0.39 },
        { min: 40.0, max: 49.6, weight: 0.11 },
        { min: 50.0, max: 56.5, weight: 0.02 }
      ],
      sizeTiersTrophy: [
        { min: 23.0, max: 29.8, weight: 0.31 },
        { min: 30.0, max: 39.8, weight: 0.43 },
        { min: 40.0, max: 49.8, weight: 0.205 },
        { min: 50.0, max: 58.2, weight: 0.055 }
      ],
      weightCoeff: 0.0165,
      mouthYRatio: 0.585,
      mouthXOffset: 0.012,
      baseBodyLen: 112,
      powerMult: 1.0,
      spriteKey: 'fish',
      tint: null
    }
  };

  const ROD_DB = {
    iso_1: {
      id: 'iso_1',
      name: '갯바위 1호대 5.3m',
      kMain: 68,
      dMain: 8.2,
      kTip: 115,
      dTip: 7.2,
      // 실제 치수(미터, 대 끝=0) — 갯바위 1-530 일반 사양 기준 추정치 (5절, 접은 길이 약 1.17m)
      lengthM: 5.3,
      buttDiaMm: 23.5,
      tipDiaMm: 0.85,
      viewStartM: 0.15,   // 화면 맨 아래에 걸리는 지점 (그 아래는 화면 밖)
      perspK: 0.6,        // 1인칭 원근 강도
      reelSeatM: 0.55,
      gripEndM: 0.78,
      jointsM: [1.12, 2.17, 3.21, 4.26],
      // 가이드 13개(톱 포함): 초릿대(약 4.3m~)로 갈수록 촘촘하게 → 휘어도 원줄이 대 모양을 따라 부드럽게 이어짐
      guidesM: [1.60, 2.20, 2.72, 3.18, 3.58, 3.94, 4.26, 4.52, 4.74, 4.93, 5.08, 5.20, 5.30],
      jointColor: '#b91c1c',
      blankColor: '#1e293b',
      tipColor: '#0f172a'
    }
  };

  const REEL_DB = {
    lb_flagship: {
      id: 'lb_flagship',
      name: '플래그십 LB 2500',
      dragThreshold: 82,
      retrieveMult: 1.0,
      // 새 실사 릴(측면, 왼손 핸들) 기준 좌표 비율
      footXRatio: 0.951,    // 릴풋(대에 붙는 곳)
      footYRatio: 0.573,
      spoolXRatio: 0.7095,  // 원줄 출구 = 라인롤러
      spoolYRatio: 0.1326,
      spoolCenterXRatio: 0.504, // 스풀 중심 (감기 반짝임 위치)
      spoolCenterYRatio: 0.170,
      tiltDeg: 0,           // 릴풋 기준 추가 회전각(도)
      drawHeight: 70,
      spriteKey: 'reel'
    }
  };

  /* ---------------- WebGL 3D 바다·배경 테마 프리셋 (확장 호환형) ---------------- */
  const OCEAN_THEMES = {
    yeosu_dawn: {
      id: 'yeosu_dawn',
      icon: '🌊',
      name: '갯바위 새벽바다',
      horizonRatio: 0.43,
      skyTop: [0.025, 0.075, 0.145],
      skyMid: [0.065, 0.165, 0.255],
      skyHorizon: [0.185, 0.305, 0.385],
      sunColor: [0.76, 0.88, 0.98],
      sunDir: [0.22, 0.14, 0.96],
      waterDeep: [0.010, 0.048, 0.075],
      waterShallow: [0.028, 0.145, 0.195],
      waterSSS: [0.06, 0.32, 0.36],
      cloudTint: [0.22, 0.32, 0.42],
      cloudDensity: 0.32,
      silhouetteType: 'dadohae_islands',
      silhouetteColor: 'rgba(10, 26, 40, 0.88)',
      silhouetteHaze: 'rgba(42, 74, 96, 0.35)',
      waveHeight: 1.0,
      waveSpeed: 1.0,
      waveChoppiness: 1.05,
      foamAmount: 0.24,
      currentDrift: [0.22, -0.35],
      waterClarity: 1.0
    },
    yeosu_clear_day: {
      id: 'yeosu_clear_day',
      icon: '☀️',
      name: '청물 낮바다',
      horizonRatio: 0.43,
      skyTop: [0.09, 0.36, 0.68],
      skyMid: [0.26, 0.58, 0.84],
      skyHorizon: [0.64, 0.82, 0.93],
      sunColor: [1.0, 0.97, 0.88],
      sunDir: [-0.20, 0.34, 0.92],
      waterDeep: [0.012, 0.12, 0.20],
      waterShallow: [0.03, 0.30, 0.39],
      waterSSS: [0.07, 0.54, 0.58],
      cloudTint: [0.92, 0.96, 1.0],
      cloudDensity: 0.40,
      silhouetteType: 'dadohae_islands',
      silhouetteColor: 'rgba(26, 56, 78, 0.72)',
      silhouetteHaze: 'rgba(145, 195, 224, 0.42)',
      waveHeight: 0.78,
      waveSpeed: 0.90,
      waveChoppiness: 0.92,
      foamAmount: 0.14,
      currentDrift: [0.16, -0.25],
      waterClarity: 1.28
    },
    yeosu_sunset: {
      id: 'yeosu_sunset',
      icon: '🌅',
      name: '붉은 노을바다',
      horizonRatio: 0.43,
      skyTop: [0.09, 0.08, 0.20],
      skyMid: [0.42, 0.18, 0.20],
      skyHorizon: [0.92, 0.46, 0.20],
      sunColor: [1.0, 0.72, 0.36],
      sunDir: [0.08, 0.085, 0.99],
      waterDeep: [0.025, 0.035, 0.075],
      waterShallow: [0.12, 0.095, 0.12],
      waterSSS: [0.48, 0.22, 0.10],
      cloudTint: [0.96, 0.52, 0.30],
      cloudDensity: 0.46,
      silhouetteType: 'breakwater_tetrapod',
      silhouetteColor: 'rgba(22, 13, 18, 0.90)',
      silhouetteHaze: 'rgba(218, 108, 52, 0.26)',
      waveHeight: 1.12,
      waveSpeed: 1.05,
      waveChoppiness: 1.10,
      foamAmount: 0.28,
      currentDrift: [-0.28, -0.32],
      waterClarity: 0.86
    },
    yeosu_rough_swell: {
      id: 'yeosu_rough_swell',
      icon: '⛈️',
      name: '거친 너울바다',
      horizonRatio: 0.43,
      skyTop: [0.05, 0.07, 0.10],
      skyMid: [0.12, 0.16, 0.20],
      skyHorizon: [0.24, 0.29, 0.33],
      sunColor: [0.64, 0.72, 0.78],
      sunDir: [-0.14, 0.22, 0.96],
      waterDeep: [0.012, 0.042, 0.055],
      waterShallow: [0.032, 0.105, 0.125],
      waterSSS: [0.09, 0.25, 0.24],
      cloudTint: [0.24, 0.28, 0.32],
      cloudDensity: 0.68,
      silhouetteType: 'steep_cliff',
      silhouetteColor: 'rgba(12, 18, 24, 0.92)',
      silhouetteHaze: 'rgba(62, 76, 86, 0.38)',
      waveHeight: 1.72,
      waveSpeed: 1.32,
      waveChoppiness: 1.48,
      foamAmount: 0.68,
      currentDrift: [0.44, -0.58],
      waterClarity: 0.68
    },
    yeosu_night_lamp: {
      id: 'yeosu_night_lamp',
      icon: '🌙',
      name: '집어등 밤바다',
      horizonRatio: 0.43,
      skyTop: [0.008, 0.016, 0.036],
      skyMid: [0.016, 0.036, 0.068],
      skyHorizon: [0.045, 0.088, 0.125],
      sunColor: [0.55, 0.96, 0.78],
      sunDir: [0.02, 0.12, 0.99],
      waterDeep: [0.004, 0.015, 0.028],
      waterShallow: [0.010, 0.052, 0.068],
      waterSSS: [0.05, 0.34, 0.28],
      cloudTint: [0.07, 0.12, 0.18],
      cloudDensity: 0.24,
      silhouetteType: 'dadohae_islands',
      silhouetteColor: 'rgba(4, 9, 16, 0.95)',
      silhouetteHaze: 'rgba(18, 44, 58, 0.28)',
      waveHeight: 0.92,
      waveSpeed: 0.95,
      waveChoppiness: 1.0,
      foamAmount: 0.16,
      currentDrift: [0.18, -0.26],
      waterClarity: 0.92
    }
  };
  const OCEAN_THEME_ORDER = ['yeosu_dawn', 'yeosu_clear_day', 'yeosu_sunset', 'yeosu_rough_swell', 'yeosu_night_lamp'];

  /* ---------------- 여수 낚시터 포인트 DB (갯바위 / 해상낚시펜션) ---------------- */
  const SPOT_DB = {
    dolsan_rock: {
      id: 'dolsan_rock',
      name: '돌산 갯바위',
      shortName: '갯바위',
      waveMult: 1.0,
      bobAmp: 0.0,
      hasRailing: false,
      panoAnchorX: 0.50
    },
    dolsan_pension: {
      id: 'dolsan_pension',
      name: '돌산 해상낚시펜션',
      shortName: '해상낚시펜션',
      waveMult: 0.76,
      bobAmp: 2.0,
      hasRailing: true,
      panoAnchorX: 0.36 // 돌산대교 쌍둥이 주탑이 정면 중앙에 웅장하게 걸리도록 프레이밍
    }
  };

  function getRealtimeThemeId() {
    const h = new Date().getHours();
    if (h >= 5 && h <= 7) return 'yeosu_dawn';
    if (h >= 8 && h <= 16) return 'yeosu_clear_day';
    if (h >= 17 && h <= 19) return 'yeosu_sunset';
    return 'yeosu_night_lamp';
  }
  const playerGear = {
    rodId: 'iso_1',
    reelId: 'lb_flagship',
    speciesId: 'gamsungdom',
    spotId: 'dolsan_rock',
    themeId: getRealtimeThemeId()
  };
  const getActiveSpecies = () => SPECIES_DB[playerGear.speciesId] || SPECIES_DB.gamsungdom;
  const getActiveRod = () => ROD_DB[playerGear.rodId] || ROD_DB.iso_1;
  const getActiveReel = () => REEL_DB[playerGear.reelId] || REEL_DB.lb_flagship;
  const getActiveTheme = () => OCEAN_THEMES[playerGear.themeId] || OCEAN_THEMES.yeosu_dawn;
  const getActiveSpot = () => SPOT_DB[playerGear.spotId] || SPOT_DB.dolsan_rock;

  function applySpot(spotId) {
    if (!SPOT_DB[spotId]) return;
    playerGear.spotId = spotId;
    initOceanParticles();
  }
  window.setFishingSpot = applySpot;

  function applyOceanTheme(themeId) {
    if (!OCEAN_THEMES[themeId]) return;
    playerGear.themeId = themeId;
    const _cl = document.getElementById('cafeLobby');
    if (_cl) _cl.dataset.theme = themeId;
    const th = getActiveTheme();
    HORIZON_RATIO = th.horizonRatio;
    btnOceanTheme.textContent = th.icon;
    btnOceanTheme.classList.toggle('active', themeId !== 'yeosu_dawn');
    initOceanParticles();
  }
  window.setOceanTheme = applyOceanTheme;

