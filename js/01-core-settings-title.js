/* ON THE LINE · js/01-core-settings-title.js — 원본 메인 스크립트 4~324줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';

  const clamp = (v, min, max) => Math.max(min, Math.min(max, Number.isFinite(v) ? v : min));
  const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
  const safeR = (r) => Math.max(0.1, Number.isFinite(r) ? r : 0.1);
  function wrapAngle(a) {
    let r = (a + Math.PI) % (Math.PI * 2);
    if (r < 0) r += Math.PI * 2;
    return r - Math.PI;
  }
  function lerpAngle(a, b, t) {
    return wrapAngle(a + wrapAngle(b - a) * clamp(t, 0, 1));
  }
  function cubicPt(p0, p1, p2, p3, t) {
    const u = 1 - t;
    const tt = t * t;
    const uu = u * u;
    const uuu = uu * u;
    const ttt = tt * t;
    return {
      x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
      y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y
    };
  }

  const oceanGlCanvas = document.getElementById('oceanGlCanvas');
  const canvas = document.getElementById('gameCanvas');
  let ctx = canvas.getContext('2d');
  const rulerCanvas = document.getElementById('rulerFishCanvas');
  let rCtx = rulerCanvas.getContext('2d');

  const biteVignette = document.getElementById('biteVignette');
  const slowmoVignette = document.getElementById('slowmoVignette');
  const cinemaBarTop = document.getElementById('cinemaBarTop');
  const cinemaBarBottom = document.getElementById('cinemaBarBottom');
  const breakOverlay = document.getElementById('breakOverlay');
  const deepHookOverlay = document.getElementById('deepHookOverlay');
  const edgeGlowLeft = document.getElementById('edgeGlowLeft');
  const edgeGlowRight = document.getElementById('edgeGlowRight');
  const panCompass = document.getElementById('panCompass');
  const panCompassView = document.getElementById('panCompassView');
  const panCompassFish = document.getElementById('panCompassFish');
  const dangerVignette = document.getElementById('dangerVignette');
  const btnGyro = document.getElementById('btnGyro');
  const btnSound = document.getElementById('btnSound');
  const btnCreel = document.getElementById('btnCreel');
  const creelCountBadge = document.getElementById('creelCountBadge');
  const btnOceanTheme = document.getElementById('btnOceanTheme');
  const btnQuickFight = document.getElementById('btnQuickFight');
  const centerHud = document.getElementById('centerHud');
  const distBox = document.getElementById('distBox');
  const distVal = document.getElementById('distVal');
  const depthVal = document.getElementById('depthVal');
  const tensionGaugeBox = document.getElementById('tensionGaugeBox');
  const reelGaugeBox = document.getElementById('reelGaugeBox');
  const tensionFill = document.getElementById('tensionFill');
  const reelFill = document.getElementById('reelFill');

  const castDock = document.getElementById('castDock');
  const castMeterPill = document.getElementById('castMeterPill');
  const castMeterDist = document.getElementById('castMeterDist');
  const castMeterTag = document.getElementById('castMeterTag');
  const castCaption = document.getElementById('castCaption');

  const hitOverlay = document.getElementById('hitOverlay');
  const landingOverlay = document.getElementById('landingOverlay');

  const failBanner = document.getElementById('failBanner');
  const failTitle = document.getElementById('failTitle');
  const failSub = document.getElementById('failSub');

  const resultModal = document.getElementById('resultModal');
  const resultBadge = document.getElementById('resultBadge');
  const resultSize = document.getElementById('resultSize');
  const resultWeight = document.getElementById('resultWeight');
  const btnRetry = document.getElementById('btnRetry');

  const creelModal = document.getElementById('creelModal');
  const btnCloseCreel = document.getElementById('btnCloseCreel');
  const btnCloseCreelBottom = document.getElementById('btnCloseCreelBottom');
  const creelTotalCount = document.getElementById('creelTotalCount');
  const creelMaxSize = document.getElementById('creelMaxSize');
  const creelTrophyCount = document.getElementById('creelTrophyCount');
  const creelList = document.getElementById('creelList');

  let W = 390, H = 844, DPR = 1;

  /* ================= 설정 · 튜닝 · 품질 (resize 전에 준비) ================= */
  const SETTINGS_KEY = 'yeosu_settings_v65';
  const settings = { gyroSens: 1.0, haptic: 1.0, lefty: false, lowfx: false, debug: false, species: 'gamsungdom' };
  let hasSavedSettings = false;
  try { const raw = localStorage.getItem(SETTINGS_KEY); hasSavedSettings = !!raw; Object.assign(settings, JSON.parse(raw || '{}')); } catch (e) {}
  // HUD 표시 단계: guide(가이드) / std(기본) / min(최소) — 처음 온 유저는 가이드로 시작
  if (!['guide', 'std', 'min'].includes(settings.hudMode)) settings.hudMode = hasSavedSettings ? 'std' : 'guide';
  if (/[?&]debug=1/.test(location.search)) settings.debug = true;
  settings.gyroSens = Math.min(1.6, Math.max(0.6, Number(settings.gyroSens) || 1));
  settings.haptic = Math.min(1.5, Math.max(0, Number.isFinite(Number(settings.haptic)) ? Number(settings.haptic) : 1));
  function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {} }

  // 손맛 핵심 상수 모음 — 콘솔에서 window.TUNING.xxx = 값 으로 실시간 조정 가능
  const TUNING = {
    hook:  { biteBackVel: 105, biteRise: 10, biteMotionVel: 115, biteMotionRise: 8,
             whiffMinWait: 0.45, whiffBackVel: 155, whiffRise: 18, whiffMotionVel: 165, whiffMotionRise: 15 },
    swing: { betaStartVel: 105, betaStartDrop: 10, motionStartVel: 95, motionStartDrop: 4 },
    steer: { degForFull: 10 },   // 폰을 핸들처럼 약 12.5°(데드존 2.5° 포함) 돌리면 최대 버티기
    pump:  { liftDeg: 9, pullDistMin: 2.75, pullDistMax: 4.10 },
    fight: { dragSlipTension: 82, dangerSeconds: 2.0, backlashAccum: 0.52, backlashCooldown: 1.65 },
    rumble:{ startTension: 40, rangeTension: 50, periodMin: 70, periodMax: 130, onMin: 6, onMax: 34 },
    perf:  { slowFrameMs: 25, warmupFrames: 120, cooldownMs: 4000 },
    // 씨알 등급별 입질·손맛 (0: 20대 / 1: 30대 / 2: 40대 / 3: 50대)
    //  preBites: 예신 횟수 [최소, 최대] · preDip: 마지막 예신 잠김 깊이(px) · preHold: 잠긴 채 머무는 시간(s)
    //  preRise: 떠오르는 속도 배율 · preSink: 잠기는 속도 · preVib/preVibSmall: 마지막/중간 예신 진동(ms)
    //  biteSinkSec: 본신 때 찌가 끝까지 잠기는 시간 · holdSec: 챔질 직후 대가 안 서는 시간
    //  nodSec: 대가리짓 구간 · diveSec: 첫 처박기(드랙 풀림) 구간 · bendMul: 대 휨 배율
    //  vibScale: 파이팅 진동 세기 배율 · rumble: 장력 연속 진동의 결(켜짐 ms / 주기 ms)
    tiers: [
      { label: '20대', preBites: [2, 3], preDip: 12, preHold: 0.00, preRise: 1.50, preSink: 16.0, preVib: [10, 30, 12], preVibSmall: 8,
        biteSinkSec: 0.30, holdSec: 0.00, nodSec: 0.0, diveSec: 0.0, bendMul: 0.86, vibScale: 0.85,
        rumble: { onMin: 5, onMax: 16, periodMin: 55, periodMax: 95 } },
      { label: '30대', preBites: [1, 2], preDip: 15, preHold: 0.06, preRise: 1.00, preSink: 11.5, preVib: [14, 38, 22], preVibSmall: 12,
        biteSinkSec: 0.45, holdSec: 0.20, nodSec: 0.0, diveSec: 0.0, bendMul: 0.96, vibScale: 1.00,
        rumble: { onMin: 8, onMax: 28, periodMin: 65, periodMax: 115 } },
      { label: '40대', preBites: [1, 1], preDip: 18, preHold: 0.35, preRise: 0.70, preSink: 7.0, preVib: [40], preVibSmall: 14,
        biteSinkSec: 0.75, holdSec: 0.50, nodSec: 0.0, diveSec: 1.5, bendMul: 1.06, vibScale: 1.12,
        rumble: { onMin: 18, onMax: 42, periodMin: 120, periodMax: 190 } },
      { label: '50대', preBites: [1, 1], preDip: 24, preHold: 0.95, preRise: 0.45, preSink: 3.8, preVib: [150], preVibSmall: 14,
        biteSinkSec: 0.00, holdSec: 1.40, nodSec: 1.0, diveSec: 2.6, bendMul: 1.16, vibScale: 1.30,
        rumble: { onMin: 40, onMax: 75, periodMin: 200, periodMax: 300 } }
    ],
    late40: { fromCm: 45, preDip: 21, preHold: 0.60, preRise: 0.55, preSink: 5.0, preVib: [90] }, // 40대 후반: 무거운 예신까지만
    omen:   { startMin: 0.9, startRand: 0.6, stillSec: 1.0, lineSec: 1.0, flashSec: 0.6, gapSec: 0.2 }, // 50대: 찌 멈춤 → 원줄 펴짐 → 은빛 번쩍
    bigSink:{ dur: 1.5, hookWindow: 1.9 },                                  // 50대 끝까지 가져가는 본신
    debugForceCm: 0,  // 테스트용: 0보다 크면 다음 입질 크기 고정 (주소 뒤 ?cm=52)
    // 파이팅 중 낚싯대 휨: 초릿대가 꼭짓점을 넘어 손잡이 쪽으로 되접히지 않게 제한 · 가이드/릴 매달림 방향
    rod: { foldBackMax: 0.07, foldDrop: 0.05, foldBlendW: 0.06,
           guideDownW: 0.70, guideSideW: 0.30, reelHangDeg: 115, reelHangMaxDeg: 50, reelHangBlend: 0.85 }
  };
  window.TUNING = TUNING;
  window.__fishDbg = () => (typeof game !== 'undefined' ? game : null);
  // 체급별 파이팅 손맛 분리 — 잔챙이는 짧고 가볍게 파닥, 대물만 길고 묵직하게
  //  stam: 체력 [최소, 최대] (체급 안에서 크기에 비례) · heavyMul: 강공격(째기·처박기) 빈도 배율
  //  runMul: 째기·처박기 지속 배율 · nearDive: 발밑 처박기 확률 · reelMul: 릴 회수 속도 배율
  //  power: 힘 배율 · thrashSec: 수면 몸부림 시간 · drag: 드랙 풀림 소리 배율 · shake: 화면 흔들림 배율
  //  voice: 진동의 결 (tick: 잘게 쪼갠 파닥임 / light: 가벼운 톡톡 / heavy: 기본 / deep: 길고 넓은 쿵… 쿵…)
  const FIGHT_TIER = [
    { stam: [70, 88],   heavyMul: 0.72, runMul: 0.66, nearDive: 0.15, reelMul: 0.94, power: 0.86, thrashSec: 0.82, drag: 0.48, shake: 0.72, snap: 0.55, voice: 'tick' },
    { stam: [115, 140], heavyMul: 0.90, runMul: 0.86, nearDive: 0.55, reelMul: 0.88, power: 0.98, thrashSec: 1.08, drag: 0.78, shake: 0.92, snap: 0.78, voice: 'light' },
    { stam: [165, 195], heavyMul: 1.00, runMul: 1.02, nearDive: 0.95, reelMul: 0.90, power: 1.05, thrashSec: 1.40, drag: 1.02, shake: 1.08, snap: 0.92, voice: 'heavy' },
    { stam: [250, 295], heavyMul: 1.00, runMul: 1.08, nearDive: 1.00, reelMul: 0.80, power: 1.14, thrashSec: 1.65, drag: 1.22, shake: 1.25, snap: 1.42, voice: 'deep' }
  ];
  TUNING.fightTier = FIGHT_TIER;
  const ftier = () => FIGHT_TIER[(typeof game !== 'undefined' && game.fishTier) || 0] || FIGHT_TIER[0];
  // 진동의 결: 같은 사건이라도 잔챙이는 잘게 쪼갠 틱(파닥파닥), 대물은 길고 간격 넓게
  function voicePattern(p, voice) {
    if (voice === 'heavy') return p;
    const arr = Array.isArray(p) ? p : [p];
    if (voice === 'deep') return arr.map((v, i) => Math.round(v * (i % 2 ? 1.3 : 1.2)));
    const tick = voice === 'tick' ? 11 : 16, gap = voice === 'tick' ? 17 : 22, per = voice === 'tick' ? 22 : 34, maxN = voice === 'tick' ? 5 : 4;
    const out = [];
    arr.forEach((v, i) => {
      if (i % 2 === 1) { out.push(v); return; }
      if (v <= tick + 4) { out.push(Math.min(v, tick)); return; }
      const n = Math.min(maxN, Math.max(voice === 'tick' ? 2 : 1, Math.round(v / per)));
      for (let j = 0; j < n; j++) { out.push(tick); if (j < n - 1) out.push(gap); }
    });
    return out.length === 1 ? out[0] : out;
  }
  let qualityScale = 1.0;
  let appHidden = false;
  let ambDuck = 0;        // 0~1: 파도·바람 배경음 잦아듦 (대물 연출용)
  let ambDuckTarget = 0;
  (function () {
    const m = /[?&]cm=([0-9.]+)/.exec(location.search);
    if (m) TUNING.debugForceCm = Math.min(64, Math.max(20, Number(m[1]) || 0));
  })();

  let HORIZON_RATIO = 0.43;
  const MIN_CAST_DIST = 12.0;
  const MAX_CAST_DIST = 30.0;
  const MAX_VIEW_DIST = 100.0; // 바다 원근 투영 고정 상한 (판마다 시야 비율 고정)
  const ESCAPE_DIST_MIN = 90.0; // 판마다 랜덤 도주 거리 하한 (90~100m)
  const ESCAPE_DIST_MAX = 100.0; // 판마다 랜덤 도주 거리 상한
  const WARN_DIST_OFFSET = 10.0; // 도주 지점 10m 전부터 위험 경고
  const getFishVisScale = (cm) => clamp((Number(cm) || 40) / 40.0, 0.54, 1.42); // 40cm=1.0 기준 실측 비례
  // [옆 째기 밸런스 — 시뮬레이션 최적안 2026-12] 딱딱한 벽 대신 부드러운 경계 + 줄 풀림, 카메라 추종·광각 확대
  const FISH_SOFT_X = 2.4;    // 이 지점부터 바깥으로 째는 힘이 서서히 줄어듦 (넘치는 힘은 줄이 풀리며 거리로 바뀜)
  const MAX_FISH_X = 3.4;     // 좌우 최대 활동 반경 (부드러운 경계 끝)
  const CAM_DEADZONE = 1.05;  // 화면 안 중앙 넓은 고정 구역 (어지러움 원천 차단)
  const CAM_FOLLOW = 0.95;    // 중앙 구역을 넘은 거리의 95%만큼 카메라가 따라감
  const MAX_CAM_PAN = 1.6;    // 카메라 최대 패닝 폭
  const CAM_ZOOM_MAX = 0.16;  // 옆으로 쨀 때 광각 줌아웃 최대 16% (손에 든 대·릴은 그대로)

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, settings.lowfx ? 1.25 : 2) * qualityScale;
    W = window.innerWidth || 390;
    H = window.innerHeight || 844;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    // WebGL 3D 바다 셰이더 캔버스 (모바일 60fps 최적화를 위해 최대 1.5 DPR)
    const glDpr = Math.min(window.devicePixelRatio || 1, settings.lowfx ? 1.0 : 1.5) * qualityScale;
    oceanGlCanvas.width = Math.max(1, Math.floor(W * glDpr));
    oceanGlCanvas.height = Math.max(1, Math.floor(H * glDpr));
    if (window._oceanGl && window._oceanGl.gl) {
      window._oceanGl.gl.viewport(0, 0, oceanGlCanvas.width, oceanGlCanvas.height);
    }
  }
  window.addEventListener('resize', resize);
  window.addEventListener('fullscreenchange', resize);
  window.addEventListener('webkitfullscreenchange', resize);
  function syncFsButtons() {
    const on = isFullscreenNow();
    const canFs = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen || document.documentElement.msRequestFullscreen);
    document.querySelectorAll('.fs-toggle-btn').forEach(btn => {
      if (!canFs) { btn.style.display = 'none'; return; }
      btn.classList.toggle('is-fs', on);
    });
  }
  function toggleFullscreenOneTap(e) {
    if (e) e.stopPropagation();
    if (isFullscreenNow()) {
      const ex = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen;
      if (ex) { try { ex.call(document); } catch (_) {} }
    } else {
      tryEnterFullscreen();
    }
    setTimeout(syncFsButtons, 180);
  }
  window.addEventListener('fullscreenchange', syncFsButtons);
  window.addEventListener('webkitfullscreenchange', syncFsButtons);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(syncFsButtons, 120); });
  window.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.fs-toggle-btn').forEach(b => b.addEventListener('click', toggleFullscreenOneTap));
    syncFsButtons();
  });
  setTimeout(() => {
    document.querySelectorAll('.fs-toggle-btn').forEach(b => {
      if (!b._fsBound) { b._fsBound = true; b.addEventListener('click', toggleFullscreenOneTap); }
    });
    syncFsButtons();
  }, 50);
  resize();

  /* ---------------- 자동 전체화면 전환 (실행 직후 시도 + 첫 터치 시 즉시 전환) ---------------- */
  let fsArmed = true;
  function isFullscreenNow() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement);
  }
  function tryEnterFullscreen() {
    if (isFullscreenNow()) {
      fsArmed = false;
      return;
    }
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
    if (!req) return;
    try {
      const p = req.call(el, { navigationUI: 'hide' });
      if (p && typeof p.then === 'function') {
        p.then(() => {
          fsArmed = false;
          if (screen.orientation && typeof screen.orientation.lock === 'function') {
            screen.orientation.lock('portrait').catch(() => {});
          }
          setTimeout(resize, 60);
        }).catch(() => {});
      }
    } catch (e) {}
  }
  // WebView / APK / PWA 환경에서는 로드 즉시 전체화면 진입 시도
  tryEnterFullscreen();
  // 일반 모바일 브라우저 보안 정책 대응: 화면 첫 터치/클릭 시 자동으로 전체화면 진입
  function onFirstUserGesture(ev) {
    const tgt = ev && ev.target;
    const isInputTap = !!(tgt && tgt.closest && tgt.closest('input, textarea, select, #cafeChatBox, #authModal, #nickOnboardModal'));
    if (ev && ev.type === 'click' && fsArmed && !isFullscreenNow() && !isInputTap) {
      tryEnterFullscreen();
    }
    if (typeof ensureAudio === 'function') ensureAudio();
  }
  window.addEventListener('pointerdown', onFirstUserGesture, { capture: true, passive: true });
  window.addEventListener('click', onFirstUserGesture, { capture: true, passive: true });

  /* ---------------- 오프닝 타이틀 → 인게임 시네마틱 전환 ---------------- */
  const appRoot = document.getElementById('app');
  const titleScreen = document.getElementById('titleScreen');
  let titleDismissed = false;
  let entryActive = false;
  let entryProg = 0; // 0(타이틀 대기) -> 1(인게임 안착 완료)
  function dismissTitleScreen(e, forceEnter) {
    if (titleDismissed) return;
    if (!forceEnter && e && e.target && e.target.closest && e.target.closest('#titleGate')) return;
    if (!forceEnter && document.getElementById('tgGuestPane') && document.getElementById('tgGuestPane').style.display !== 'none') return;
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    titleDismissed = true;
    entryActive = true;
    entryProg = 0;
    tryEnterFullscreen();
    if (typeof ensureAudio === 'function') ensureAudio();
    if (typeof gestureSensorKick === 'function') gestureSensorKick();
    if (typeof requestWakeLock === 'function') requestWakeLock();
    if (appRoot) appRoot.classList.remove('pre-entry');
    if (window.__enterCafeLobby) window.__enterCafeLobby();
    if (titleScreen) {
      titleScreen.classList.add('hide');
      setTimeout(() => {
        if (titleScreen && titleScreen.parentNode) {
          titleScreen.style.display = 'none';
        }
      }, 920);
    }
  }
  window.__enterGameFromTitle = () => dismissTitleScreen(null, true);
  if (titleScreen) {
    titleScreen.addEventListener('pointerdown', dismissTitleScreen, { passive: false });
    titleScreen.addEventListener('click', dismissTitleScreen, { passive: false });
  }


