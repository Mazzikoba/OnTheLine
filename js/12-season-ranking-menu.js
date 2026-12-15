/* ON THE LINE · js/12-season-ranking-menu.js — 원본 메인 스크립트 8577~9528줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ---------------- v51: 주간 시즌 비동기 기록 경쟁 & 명예 보상 엔진 ---------------- */
  const SEASON_PROFILE_KEY = 'yeosu_season_profile_v51';
  const SEASON_RECORDS_KEY = 'yeosu_season_records_v51';

  const HONOR_TITLES = [
    { id: 'rookie',  label: '갯바위 입문자', desc: '기본 지급' },
    { id: 'size40',  label: '4짜 베테랑', desc: '40cm 이상 랜딩' },
    { id: 'size50',  label: '5짜 대물 조사', desc: '50cm 이상 대물' },
    { id: 'king',    label: '주간 시즌 낚시왕', desc: '시즌 1위 달성' },
    { id: 'snapper', label: '목줄 절단기', desc: '목줄 터짐 3회 누적' },
    { id: 'rk_gold', label: '토너먼트 승부사', desc: '랭킹전 골드 달성' },
    { id: 'rk_dia',  label: '바다의 제패자', desc: '랭킹전 다이아 달성' }
  ];

  const ROD_SKINS = [
    {
      id: 'classic', name: '매트 카본', cond: '기본 지급', cls: 'rod-classic', tier: 0,
      pal: {
        tier: 0, base: '#131c28', tipBase: '#0b121e', mid: '#263446', tipMid: '#1b2738',
        specRgb: '226, 238, 250', specBoost: 1.0, rim: 'rgba(125, 175, 215, 0.18)',
        xwrap: 'rgba(203, 213, 225, 0.14)', xwrapDouble: false,
        band1: ['#d4b46a', '#fef08a'], band2: ['#64748b', '#cbd5e1'], ferrule: ['#475569', '#94a3b8', '#1e293b'],
        guideFrame: '#94a3b8', tipGuide: '#e2e8f0', wrapColor: '#090d14', wrapAccent: null,
        seatBase: ['#334155', '#0f172a', '#020617'], seatLock: '#d4b46a',
        marbling: null, tipAura: null, spotRgb: '148, 163, 184'
      }
    },
    {
      id: 'fireblood', name: '파이어블러드', cond: '4짜 달성', cls: 'rod-fireblood', tier: 1,
      pal: {
        tier: 1, base: '#2c0b12', tipBase: '#1b070c', mid: '#6e1624', tipMid: '#48101a',
        specRgb: '254, 215, 215', specBoost: 1.25, rim: 'rgba(248, 113, 113, 0.48)',
        xwrap: 'rgba(248, 113, 113, 0.44)', xwrap2: 'rgba(127, 29, 29, 0.55)', xwrapDouble: true,
        band1: ['#dc2626', '#fecaca'], band2: ['#b91c1c', '#fca5a5'], ferrule: ['#7f1d1d', '#f87171', '#1c0a0f'],
        guideFrame: '#fca5a5', tipGuide: '#fee2e2', wrapColor: '#450a0a', wrapAccent: '#ef4444',
        seatBase: ['#7f1d1d', '#2b090e', '#090406'], seatLock: '#f87171',
        marbling: 'rgba(220, 38, 38, 0.28)', tipAura: null, spotRgb: '239, 68, 68'
      }
    },
    {
      id: 'tournament', name: '토너먼트 골드', cond: '5짜 · 1위', cls: 'rod-tournament', tier: 2,
      pal: {
        tier: 2, base: '#241c0d', tipBase: '#171208', mid: '#7d5d1a', tipMid: '#523d11',
        specRgb: '254, 249, 195', specBoost: 1.42, rim: 'rgba(250, 204, 21, 0.54)',
        xwrap: 'rgba(253, 224, 71, 0.42)', xwrap2: 'rgba(180, 128, 24, 0.45)', xwrapDouble: true,
        band1: ['#ca8a04', '#fef9c3'], band2: ['#eab308', '#fef08a'], ferrule: ['#854d0e', '#fde047', '#1c1507'],
        guideFrame: '#facc15', tipGuide: '#fef08a', wrapColor: '#271e0a', wrapAccent: '#facc15',
        seatBase: ['#714f12', '#261b08', '#0c0904'], seatLock: '#fde047',
        marbling: 'rgba(234, 179, 8, 0.26)', tipAura: 'rgba(250, 204, 21, 0.30)', spotRgb: '234, 179, 8'
      }
    },
    {
      id: 'titanium', name: '티타늄 프로', cond: '랭킹전 골드', cls: 'rod-titanium', tier: 3,
      pal: {
        tier: 3, base: '#334457', tipBase: '#223142', mid: '#94adc4', tipMid: '#68829b',
        specRgb: '255, 255, 255', specBoost: 1.55, rim: 'rgba(125, 211, 252, 0.62)',
        xwrap: 'rgba(224, 242, 254, 0.42)', xwrap2: 'rgba(56, 189, 248, 0.36)', xwrapDouble: true,
        band1: ['#e2e8f0', '#ffffff'], band2: ['#38bdf8', '#e0f2fe'], ferrule: ['#475569', '#f8fafc', '#1e3a5f'],
        guideFrame: '#e0f2fe', tipGuide: '#ffffff', wrapColor: '#1e293b', wrapAccent: '#38bdf8',
        seatBase: ['#64748b', '#1e293b', '#0b1524'], seatLock: '#7dd3fc',
        marbling: 'rgba(186, 230, 253, 0.26)', tipAura: 'rgba(125, 211, 252, 0.38)', spotRgb: '125, 211, 252'
      }
    },
    {
      id: 'royal', name: '로열 블랙', cond: '랭킹전 다이아', cls: 'rod-royal', tier: 4,
      pal: {
        tier: 4, base: '#120a21', tipBase: '#0b0616', mid: '#3b1c63', tipMid: '#261142',
        specRgb: '250, 232, 255', specBoost: 1.62, rim: 'rgba(245, 208, 130, 0.56)',
        xwrap: 'rgba(245, 208, 130, 0.44)', xwrap2: 'rgba(192, 132, 252, 0.42)', xwrapDouble: true,
        band1: ['#d4a373', '#fef3c7'], band2: ['#9333ea', '#f3e8ff'], ferrule: ['#581c87', '#f5d08a', '#0c0618'],
        guideFrame: '#f5d08a', tipGuide: '#f3e8ff', wrapColor: '#1e0b36', wrapAccent: '#d8b4fe',
        seatBase: ['#4c1d95', '#160829', '#06030d'], seatLock: '#f5d08a',
        marbling: 'rgba(192, 132, 252, 0.30)', prism: true, tipAura: 'rgba(216, 180, 254, 0.55)', spotRgb: '192, 132, 252'
      }
    }
  ];

  const FLOAT_SKINS = [
    {
      id: 'vermilion', name: '버밀리언', cond: '기본 지급', cls: 'flt-vermilion', tier: 0,
      pal: {
        tier: 0,
        top: ['#ff9f43', '#ff521b', '#ef2315', '#881313'],
        crown: ['#fef08a', '#fb923c', 'rgba(255, 82, 27, 0)'],
        bot: ['#334155', '#0f172a', '#020617'],
        ring1: '#facc15', ring2: '#f1f5f9',
        pearl: null, trailRgb: null, rippleRgb: '224, 242, 254', spotRgb: '251, 146, 60'
      }
    },
    {
      id: 'lemon', name: '차트뢰즈 레몬', cond: '4짜 달성', cls: 'flt-lemon', tier: 1,
      pal: {
        tier: 1,
        top: ['#fef08a', '#bef264', '#84cc16', '#3f6212'],
        crown: ['#ffedd5', '#fb923c', 'rgba(251, 146, 60, 0)'],
        bot: ['#334155', '#111827', '#030712'],
        ring1: '#f8fafc', ring2: '#a3e635',
        pearl: 'rgba(236, 252, 203, 0.28)', trailRgb: '190, 242, 100', rippleRgb: '217, 249, 157', spotRgb: '163, 230, 53'
      }
    },
    {
      id: 'crimson', name: '펄 크림슨', cond: '5짜 · 1위', cls: 'flt-crimson', tier: 2,
      pal: {
        tier: 2,
        top: ['#fecdd3', '#f43f5e', '#be123c', '#580a22'],
        crown: ['#fef9c3', '#fde047', 'rgba(253, 224, 71, 0)'],
        bot: ['#3f1d28', '#14090e', '#050204'],
        ring1: '#fde047', ring2: '#fda4af',
        pearl: 'rgba(254, 205, 211, 0.46)', trailRgb: '251, 113, 133', rippleRgb: '253, 164, 175', spotRgb: '244, 63, 94'
      }
    },
    {
      id: 'titanium', name: '티타늄 펄', cond: '랭킹전 골드', cls: 'flt-titanium', tier: 3,
      pal: {
        tier: 3,
        top: ['#ffffff', '#e0f2fe', '#94a3b8', '#475569'],
        crown: ['#ffedd5', '#38bdf8', 'rgba(56, 189, 248, 0)'],
        bot: ['#334155', '#1e293b', '#09111e'],
        ring1: '#38bdf8', ring2: '#ffffff',
        pearl: 'rgba(224, 242, 254, 0.58)', trailRgb: '125, 211, 252', rippleRgb: '186, 230, 253', spotRgb: '125, 211, 252'
      }
    },
    {
      id: 'obsidian', name: '옵시디언 골드', cond: '랭킹전 다이아', cls: 'flt-obsidian', tier: 4,
      pal: {
        tier: 4,
        top: ['#fef3c7', '#f59e0b', '#b45309', '#451a03'],
        crown: ['#f5d0fe', '#e879f9', 'rgba(232, 121, 249, 0)'],
        bot: ['#2e1065', '#0f0720', '#04020a'],
        ring1: '#fef08a', ring2: '#d8b4fe',
        pearl: 'rgba(253, 230, 138, 0.62)', trailRgb: '245, 208, 130', rippleRgb: '233, 213, 255', spotRgb: '217, 165, 102'
      }
    }
  ];

  const REEL_SKINS = [
    {
      id: 'gunmetal', name: '건메탈 실버', cond: '기본 지급', cls: 'reel-gunmetal', tier: 0,
      pal: { tier: 0, filter: 'contrast(1.06) saturate(0.95)', spoolLip: '#e2e8f0', bailRim: 'rgba(226,232,240,0.42)', accent: 'rgba(203,213,225,0.45)', glintRgb: '255, 255, 255', hood: ['#475569', '#94a3b8', '#1e293b'], spotRgb: '148, 163, 184' }
    },
    {
      id: 'fireblood', name: '파이어블러드 레드', cond: '4짜 달성', cls: 'reel-fireblood', tier: 1,
      pal: { tier: 1, filter: 'contrast(1.16) saturate(1.38) sepia(0.24) hue-rotate(-36deg)', spoolLip: '#fca5a5', bailRim: 'rgba(248,113,113,0.68)', accent: 'rgba(239,68,68,0.62)', glintRgb: '252, 165, 165', hood: ['#7f1d1d', '#f87171', '#18181b'], spotRgb: '239, 68, 68' }
    },
    {
      id: 'tournament', name: '토너먼트 24K 골드', cond: '5짜 · 1위', cls: 'reel-tournament', tier: 2,
      pal: { tier: 2, filter: 'contrast(1.14) saturate(1.42) sepia(0.46) hue-rotate(6deg) brightness(1.04)', spoolLip: '#fef08a', bailRim: 'rgba(250,204,21,0.82)', accent: 'rgba(250,204,21,0.72)', glintRgb: '254, 240, 138', hood: ['#854d0e', '#fde047', '#1c1917'], spotRgb: '234, 179, 8' }
    },
    {
      id: 'titanium', name: '미러 티타늄 프로', cond: '랭킹전 골드', cls: 'reel-titanium', tier: 3,
      pal: { tier: 3, filter: 'contrast(1.20) brightness(1.16) saturate(0.62) hue-rotate(175deg)', spoolLip: '#ffffff', bailRim: 'rgba(125,211,252,0.88)', accent: 'rgba(186,230,253,0.76)', glintRgb: '186, 230, 253', hood: ['#64748b', '#ffffff', '#1e3a5f'], spotRgb: '125, 211, 252' }
    },
    {
      id: 'obsidian', name: '옵시디언 로즈골드', cond: '랭킹전 다이아', cls: 'reel-obsidian', tier: 4,
      pal: { tier: 4, filter: 'contrast(1.24) brightness(0.88) saturate(1.22) sepia(0.22) hue-rotate(-14deg)', spoolLip: '#fde68a', bailRim: 'rgba(216,180,254,0.85)', accent: 'rgba(245,208,130,0.74)', glintRgb: '233, 213, 255', hood: ['#4c1d95', '#f5d08a', '#090612'], spotRgb: '192, 132, 252' }
    }
  ];

  const RULER_SKINS = [
    { id: 'classic',          name: '올드 화이트',    cond: '기본 지급',       cls: 'classic' },
    { id: 'carbon',           name: '포지드 3K 카본', cond: '4짜 달성',        cls: 'carbon' },
    { id: 'gold',             name: '샴페인 골드',    cond: '5짜 · 1위',       cls: 'gold' },
    { id: 'arena_neon',       name: '티타늄 광학 LED', cond: '랭킹전 플래티넘', cls: 'arena-neon' },
    { id: 'challenger_crown', name: '사파이어 LiDAR',  cond: '랭킹전 챌린저',   cls: 'challenger-crown' }
  ];

  const DEFAULT_FRIEND_RECORDS = [
    { id: 'f1', nick: '돌산대장', titleId: 'size50', maxSize: 51.4, weight: 2.24, caughtAt: '12.09 21:14', taunt: '5짜 못 잡으면 치어 취급함ㅋ' },
    { id: 'f2', nick: '거문도꾼', titleId: 'size40', maxSize: 47.8, weight: 1.80, caughtAt: '12.09 18:42', taunt: '초들물 장타가 답이다' },
    { id: 'f3', nick: '웅천조사', titleId: 'size40', maxSize: 43.4, weight: 1.35, caughtAt: '12.08 12:25', taunt: '4짜는 기본이지' },
    { id: 'f4', nick: '민철이',   titleId: 'rookie', maxSize: 38.6, weight: 0.95, caughtAt: '12.08 06:50', taunt: '오늘은 손맛만 보자' },
    { id: 'f5', nick: '밤바다조사', titleId: 'rookie', maxSize: 34.2, weight: 0.66, caughtAt: '12.07 22:08', taunt: '야습 대기중' },
    { id: 'f6', nick: '크릴도둑', titleId: 'rookie', maxSize: 29.5, weight: 0.42, caughtAt: '12.07 15:33', taunt: '잡어만 무네...' }
  ];

  function formatRankDateTime(d) {
    const pad2 = (n) => String(n).padStart(2, '0');
    return `${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  const seasonProfile = {
    nick: '노재명',
    titleId: 'rookie',
    unlockedTitles: ['rookie'],
    rulerSkin: 'classic',
    unlockedSkins: ['classic'],
    rodSkin: 'classic',
    unlockedRodSkins: ['classic'],
    floatSkin: 'vermilion',
    unlockedFloatSkins: ['vermilion'],
    reelSkin: 'gunmetal',
    unlockedReelSkins: ['gunmetal'],
    maxSize: 0,
    maxWeight: 0,
    caughtAt: '',
    taunt: '갯바위 포인트 접수 완료!',
    snapCount: 0
  };
  window.__getRodPalette = () => {
    const found = ROD_SKINS.find(s => s.id === seasonProfile.rodSkin);
    return found ? found.pal : ROD_SKINS[0].pal;
  };
  window.__getReelPalette = () => {
    const found = REEL_SKINS.find(s => s.id === seasonProfile.reelSkin);
    return found ? found.pal : REEL_SKINS[0].pal;
  };
  window.__getFloatPalette = () => {
    const found = FLOAT_SKINS.find(s => s.id === seasonProfile.floatSkin);
    return found ? found.pal : FLOAT_SKINS[0].pal;
  };

  try {
    const saved = JSON.parse(localStorage.getItem(SEASON_PROFILE_KEY) || 'null');
    if (saved) Object.assign(seasonProfile, saved);
  } catch (e) {}

  // 기존 어망 기록과 자동 동기화
  for (const r of creelRecords) {
    const rTime = r.timestamp ? formatRankDateTime(new Date(r.timestamp)) : (r.dateTime ? r.dateTime.slice(5) : (r.time || ''));
    if (r.size > seasonProfile.maxSize) {
      seasonProfile.maxSize = r.size;
      seasonProfile.maxWeight = r.weight;
      if (rTime) seasonProfile.caughtAt = rTime;
    } else if (r.size === seasonProfile.maxSize && !seasonProfile.caughtAt && rTime) {
      seasonProfile.caughtAt = rTime;
    }
    if (!Array.isArray(seasonProfile.unlockedRodSkins)) seasonProfile.unlockedRodSkins = ['classic'];
    if (!Array.isArray(seasonProfile.unlockedFloatSkins)) seasonProfile.unlockedFloatSkins = ['vermilion'];
    if (!Array.isArray(seasonProfile.unlockedReelSkins)) seasonProfile.unlockedReelSkins = ['gunmetal'];
    if (!Array.isArray(seasonProfile.unlockedSkins)) seasonProfile.unlockedSkins = ['classic'];
    if (!Array.isArray(seasonProfile.unlockedTitles)) seasonProfile.unlockedTitles = ['rookie'];
    if (r.size >= 40) {
      if (!seasonProfile.unlockedTitles.includes('size40')) seasonProfile.unlockedTitles.push('size40');
      if (!seasonProfile.unlockedSkins.includes('carbon')) seasonProfile.unlockedSkins.push('carbon');
      if (!seasonProfile.unlockedRodSkins.includes('fireblood')) seasonProfile.unlockedRodSkins.push('fireblood');
      if (!seasonProfile.unlockedFloatSkins.includes('lemon')) seasonProfile.unlockedFloatSkins.push('lemon');
      if (!seasonProfile.unlockedReelSkins.includes('fireblood')) seasonProfile.unlockedReelSkins.push('fireblood');
    }
    if (r.size >= 50) {
      if (!seasonProfile.unlockedTitles.includes('size50')) seasonProfile.unlockedTitles.push('size50');
      if (!seasonProfile.unlockedSkins.includes('gold')) seasonProfile.unlockedSkins.push('gold');
      if (!seasonProfile.unlockedRodSkins.includes('tournament')) seasonProfile.unlockedRodSkins.push('tournament');
      if (!seasonProfile.unlockedFloatSkins.includes('crimson')) seasonProfile.unlockedFloatSkins.push('crimson');
      if (!seasonProfile.unlockedReelSkins.includes('tournament')) seasonProfile.unlockedReelSkins.push('tournament');
    }
  }

  let seasonFriends = DEFAULT_FRIEND_RECORDS.map((x) => ({ ...x }));
  try {
    const savedF = JSON.parse(localStorage.getItem(SEASON_RECORDS_KEY) || 'null');
    if (Array.isArray(savedF) && savedF.length > 0) {
      seasonFriends = savedF.map((f) => {
        if (!f.caughtAt) {
          const def = DEFAULT_FRIEND_RECORDS.find((d) => d.id === f.id);
          if (def) return { ...f, caughtAt: def.caughtAt };
        }
        return f;
      });
    }
  } catch (e) {}

  function saveSeasonData() {
    try {
      localStorage.setItem(SEASON_PROFILE_KEY, JSON.stringify(seasonProfile));
      localStorage.setItem(SEASON_RECORDS_KEY, JSON.stringify(seasonFriends));
    } catch (e) {}
    if (window.__syncProfileUI) window.__syncProfileUI();
    if (window.__cloudScheduleSave) window.__cloudScheduleSave();
  }

  function getHonorTitleLabel(id) {
    const found = HONOR_TITLES.find((t) => t.id === id);
    return found ? found.label : '갯바위 입문자';
  }

  function getSeasonRanking() {
    const list = [
      ...seasonFriends.map((f) => ({ ...f, isMe: false })),
      {
        id: 'me',
        isMe: true,
        nick: seasonProfile.nick,
        titleId: seasonProfile.titleId,
        maxSize: seasonProfile.maxSize,
        weight: seasonProfile.maxWeight,
        caughtAt: seasonProfile.caughtAt,
        taunt: seasonProfile.taunt
      }
    ];
    return list.sort((a, b) => (b.maxSize - a.maxSize) || (b.weight - a.weight));
  }

  // 계측자 고스트 기록선 타겟 (내 바로 위 라이벌, 내가 1위면 2위 기록 표시)
  window.__seasonInitDone = true;
  let lastGhostTarget = null;
  function getRulerGhostTarget() {
    return lastGhostTarget;
  }

  const btnSeason = document.getElementById('btnSeason');
  const rivalTargetBar = document.getElementById('rivalTargetBar');
  const rivalBarText = document.getElementById('rivalBarText');
  const rivalBarGap = document.getElementById('rivalBarGap');
  const overdriveBanner = document.getElementById('overdriveBanner');
  const tauntBox = document.getElementById('tauntBox');
  const tauntInput = document.getElementById('tauntInput');
  const btnSaveTaunt = document.getElementById('btnSaveTaunt');

  const seasonModal = document.getElementById('seasonModal');
  const btnCloseSeason = document.getElementById('btnCloseSeason');
  const btnCloseSeasonBottom = document.getElementById('btnCloseSeasonBottom');
  const seasonCountdownText = document.getElementById('seasonCountdownText');
  const seasonTideBadge = document.getElementById('seasonTideBadge');
  const tabBtnRank = document.getElementById('tabBtnRank');
  const tabBtnHonor = document.getElementById('tabBtnHonor');
  const seasonPaneRank = document.getElementById('seasonPaneRank');
  const seasonPaneHonor = document.getElementById('seasonPaneHonor');
  const throneCard = document.getElementById('throneCard');
  const seasonRankList = document.getElementById('seasonRankList');
  const seasonNickInput = document.getElementById('seasonNickInput');
  const rulerSkinGrid = document.getElementById('rulerSkinGrid');
  const honorTitleWrap = document.getElementById('honorTitleWrap');
    if (window.RPG_GEAR && window.RPG_GEAR.decorateLockerSkinCards) window.RPG_GEAR.decorateLockerSkinCards();
  const honorTitleCount = document.getElementById('honorTitleCount');

  function setRivalBarFightMode(inFight) {
    rivalTargetBar.classList.toggle('hidden-in-fight', !!inFight);
  }

  function updateRivalTargetBar() {
    const ranking = getSeasonRanking();
    const myIdx = ranking.findIndex((x) => x.isMe);
    if (myIdx === 0) {
      rivalTargetBar.classList.add('king');
      rivalBarText.innerHTML = `👑 <b>1위 왕좌 방어중</b> · "${seasonProfile.taunt}"`;
      rivalBarGap.textContent = `${seasonProfile.maxSize.toFixed(1)}cm`;
    } else {
      const rival = ranking[myIdx - 1];
      const gap = Math.max(0.1, rival.maxSize - seasonProfile.maxSize);
      rivalTargetBar.classList.remove('king');
      rivalBarText.innerHTML = `다음 목표 · <b>${myIdx}위 ${rival.nick}</b> ${rival.maxSize.toFixed(1)}cm`;
      rivalBarGap.textContent = `+${gap.toFixed(1)}cm`;
    }
  }

  function getWeeklyResetCountdown() {
    const now = new Date();
    const day = now.getDay(); // 0=Sun
    const daysUntilSun = (7 - day) % 7;
    const target = new Date(now);
    target.setDate(now.getDate() + daysUntilSun);
    target.setHours(22, 0, 0, 0);
    if (target <= now) target.setDate(target.getDate() + 7);
    const diffMs = target - now;
    const d = Math.floor(diffMs / 86400000);
    const h = Math.floor((diffMs % 86400000) / 3600000);
    return `정산까지 ${d}일 ${h}시간`;
  }

  let _seasonRankTab = 'bigfish';
  let _tourneyRankCache = null;
  let _tourneyRankFetchedAt = 0;

  function _tierMetaByPts(pts) {
    const p = Number(pts) || 0;
    if (p >= 1000) return { idx: 5, name: '챌린저' };
    if (p >= 650)  return { idx: 4, name: '다이아' };
    if (p >= 400)  return { idx: 3, name: '플래티넘' };
    if (p >= 200)  return { idx: 2, name: '골드' };
    if (p >= 80)   return { idx: 1, name: '실버' };
    return { idx: 0, name: '브론즈' };
  }

  async function _loadTourneyRankingIfNeeded() {
    if (Date.now() - _tourneyRankFetchedAt < 25000 && Array.isArray(_tourneyRankCache)) return;
    _tourneyRankFetchedAt = Date.now();
    try {
      const cli = window.__sbClient || (typeof sbClient !== 'undefined' ? sbClient : null);
      if (cli) {
        const { data, error } = await cli.from('players')
          .select('id, nick, pts, wins, losses')
          .order('pts', { ascending: false })
          .limit(20);
        if (!error && Array.isArray(data) && data.length) {
          _tourneyRankCache = data;
          if (_seasonRankTab === 'tourney') renderSeasonRankListOnly();
          return;
        }
      }
    } catch (e) { console.warn('[tourney rank]', e); }
  }

  function _buildTourneyRanking() {
    let myPts = 0, myW = 0, myL = 0, myId = null;
    try {
      const raw = localStorage.getItem('otl_ranked_v1');
      if (raw) {
        const o = JSON.parse(raw);
        myPts = Number(o.pts) || 0;
        myW = Number(o.w) || 0;
        myL = Number(o.l) || 0;
      }
      myId = localStorage.getItem('otl_uid_v1') || null;
    } catch (e) {}
    const myNickStr = (seasonProfile && seasonProfile.nick) ? seasonProfile.nick : '갯바위 조사';
    const fallback = [
      { id: 'npc_t1', nick: '돌산대장', pts: 485, wins: 19, losses: 5 },
      { id: 'npc_t2', nick: '거문도꾼', pts: 360, wins: 14, losses: 6 },
      { id: 'npc_t3', nick: '웅천조사', pts: 245, wins: 10, losses: 7 },
      { id: 'npc_t4', nick: '밤바다조사', pts: 150, wins: 6, losses: 5 },
      { id: 'npc_t5', nick: '소호갯바위', pts: 72, wins: 3, losses: 4 },
    ];
    const src = (Array.isArray(_tourneyRankCache) && _tourneyRankCache.length) ? _tourneyRankCache.slice() : fallback;
    let foundMe = false;
    const rows = src.map((r) => {
      const isMe = (myId && r.id === myId) || (!myId && r.nick === myNickStr);
      if (isMe) foundMe = true;
      return {
        nick: r.nick || '조사',
        pts: isMe ? Math.max(Number(r.pts) || 0, myPts) : (Number(r.pts) || 0),
        wins: isMe ? Math.max(Number(r.wins) || 0, myW) : (Number(r.wins) || 0),
        losses: isMe ? Math.max(Number(r.losses) || 0, myL) : (Number(r.losses) || 0),
        isMe
      };
    });
    if (!foundMe) {
      rows.push({ nick: myNickStr, pts: myPts, wins: myW, losses: myL, isMe: true });
    }
    rows.sort((a, b) => (b.pts - a.pts) || (b.wins - a.wins));
    return rows;
  }

  function renderSeasonRankListOnly() {
    const tabBig = document.getElementById('tabRankBigFish');
    const tabTrn = document.getElementById('tabRankTourney');
    if (tabBig) { tabBig.classList.toggle('active', _seasonRankTab === 'bigfish'); tabBig.setAttribute('aria-selected', _seasonRankTab === 'bigfish' ? 'true' : 'false'); }
    if (tabTrn) { tabTrn.classList.toggle('active', _seasonRankTab === 'tourney'); tabTrn.setAttribute('aria-selected', _seasonRankTab === 'tourney' ? 'true' : 'false'); }

    if (_seasonRankTab === 'bigfish') {
      const ranking = getSeasonRanking();
      const top1 = ranking[0];
      const myIdx = ranking.findIndex((x) => x.isMe);
      throneCard.innerHTML = `
        <div class="throne-top">
          <div>
            <div class="otl-throne-kicker">SEASON 1 · BIG FISH LEADER</div>
            <div class="throne-name"><span class="otl-rank-badge r1">1</span><span>${top1.nick}</span>${top1.isMe ? '<span class="otl-me-tag">ME</span>' : ''}</div>
          </div>
          <div class="throne-right">
            <div class="throne-score">${top1.maxSize > 0 ? top1.maxSize.toFixed(1) + 'cm' : '-'}</div>
            ${top1.caughtAt ? `<div class="throne-time">${top1.caughtAt}</div>` : ''}
          </div>
        </div>
        <div class="throne-taunt">"${top1.taunt || '갯바위 포인트 접수 완료!'}"</div>
      `;
      seasonRankList.innerHTML = ranking.map((p, idx) => {
        const isRival = (idx === myIdx - 1);
        const rCls = idx === 0 ? 'r1' : (idx === 1 ? 'r2' : (idx === 2 ? 'r3' : ''));
        return `
          <div class="rank-item ${p.isMe ? 'me' : ''} ${isRival ? 'rival' : ''}">
            <div class="otl-rank-badge ${rCls}">${idx + 1}</div>
            <div class="rank-info">
              <div class="rank-nick">${p.isMe && window.__renderTierSvg ? window.__renderTierSvg(window.__getMyTierIdx(), 14) : ''}<span>${p.nick}</span>${p.isMe ? '<span class="otl-me-tag">ME</span>' : ''}</div>
              <div class="rank-sub">${getHonorTitleLabel(p.titleId)}</div>
            </div>
            <div class="rank-right">
              <div class="rank-cm">${p.maxSize > 0 ? p.maxSize.toFixed(1) + 'cm' : '-'}</div>
              ${p.caughtAt ? `<div class="rank-time">${p.caughtAt}</div>` : ''}
            </div>
          </div>
        `;
      }).join('');
    } else {
      const rows = _buildTourneyRanking();
      const top1 = rows[0];
      const topTier = _tierMetaByPts(top1.pts);
      const myIdx = rows.findIndex((x) => x.isMe);
      const topTotal = top1.wins + top1.losses;
      const topWr = topTotal > 0 ? Math.round((top1.wins / topTotal) * 100) : 0;
      throneCard.innerHTML = `
        <div class="throne-top">
          <div>
            <div class="otl-throne-kicker">SEASON 1 · TOURNAMENT LEADER</div>
            <div class="throne-name"><span class="otl-rank-badge r1">1</span>${window.__renderTierSvg ? window.__renderTierSvg(topTier.idx, 15) : ''}<span>${top1.nick}</span>${top1.isMe ? '<span class="otl-me-tag">ME</span>' : ''}</div>
          </div>
          <div class="throne-right">
            <div class="throne-score">${top1.pts}점</div>
            <div class="throne-time">${topTier.name} · ${top1.wins}승 ${top1.losses}패${topTotal > 0 ? ` (${topWr}%)` : ''}</div>
          </div>
        </div>
      `;
      seasonRankList.innerHTML = rows.map((p, idx) => {
        const isRival = (idx === myIdx - 1);
        const rCls = idx === 0 ? 'r1' : (idx === 1 ? 'r2' : (idx === 2 ? 'r3' : ''));
        const tm = _tierMetaByPts(p.pts);
        const tot = p.wins + p.losses;
        const wr = tot > 0 ? ` · 승률 ${Math.round((p.wins / tot) * 100)}%` : '';
        return `
          <div class="rank-item ${p.isMe ? 'me' : ''} ${isRival ? 'rival' : ''}">
            <div class="otl-rank-badge ${rCls}">${idx + 1}</div>
            <div class="rank-info">
              <div class="rank-nick">${window.__renderTierSvg ? window.__renderTierSvg(tm.idx, 14) : ''}<span>${p.nick}</span>${p.isMe ? '<span class="otl-me-tag">ME</span>' : ''}</div>
              <div class="rank-sub">${tm.name} · ${p.wins}승 ${p.losses}패${wr}</div>
            </div>
            <div class="rank-right">
              <div class="rank-cm">${p.pts}점</div>
              <div class="rank-time">${tm.name}</div>
            </div>
          </div>
        `;
      }).join('');
    }
  }

  document.querySelectorAll('.otl-rank-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      _seasonRankTab = btn.dataset.rankTab || 'bigfish';
      renderSeasonRankListOnly();
      if (_seasonRankTab === 'tourney') _loadTourneyRankingIfNeeded();
    });
  });


  // v35 #1: 로비 하단 3버튼 미니멀 상태 배지 동기화
  function syncLobbySubBadges() {
    if (!window.__seasonInitDone) return;
    try {
    const cb = document.getElementById('cafeCreelBadge');
    if (cb) {
      const n = Array.isArray(creelRecords) ? creelRecords.length : 0;
      cb.textContent = String(n);
      cb.classList.toggle('show', n > 0);
    }
    const sd = document.getElementById('cafeSkinDot');
    if (sd && typeof seasonProfile !== 'undefined') {
      const unlockedCnt = (seasonProfile.unlockedRodSkins?.length || 1) + (seasonProfile.unlockedReelSkins?.length || 1) + (seasonProfile.unlockedFloatSkins?.length || 1);
      let seenCnt = 3; try { seenCnt = Number(localStorage.getItem('otl_seen_skins_cnt') || '3'); } catch (_) {}
      sd.classList.toggle('show', unlockedCnt > seenCnt);
    }
    const rb = document.getElementById('cafeRankBadge');
    if (rb && typeof getSeasonRanking === 'function') {
      const rkList = getSeasonRanking();
      const myI = rkList.findIndex(x => x.isMe);
      if (myI >= 0) {
        rb.textContent = `${myI + 1}위`;
        rb.classList.add('show');
      } else {
        rb.classList.remove('show');
      }
    }
    } catch (_) {}
  }
  const _btnCafeSkinsRef = document.getElementById('btnCafeSkins');
  if (_btnCafeSkinsRef) {
    _btnCafeSkinsRef.addEventListener('click', () => {
      if (typeof seasonProfile !== 'undefined') {
        const cnt = (seasonProfile.unlockedRodSkins?.length || 1) + (seasonProfile.unlockedReelSkins?.length || 1) + (seasonProfile.unlockedFloatSkins?.length || 1);
        try { localStorage.setItem('otl_seen_skins_cnt', String(cnt)); } catch (_) {}
      }
      syncLobbySubBadges();
    });
  }

  // v35 #4: 전 UI 모달·탭·버튼 절제된 단일 클릭음 + 8ms 미세 진동 피드백 통일
  let _uiTapLast = 0;
  function playUiTap() {
    const nowMs = performance.now();
    if (nowMs - _uiTapLast < 55) return;
    _uiTapLast = nowMs;
    try {
      if (typeof vibeEnabled === 'undefined' || vibeEnabled) {
        if (navigator.vibrate) navigator.vibrate(8);
      }
    } catch (_) {}
    try {
      if (typeof soundEnabled !== 'undefined' && !soundEnabled) return;
      if (typeof audioCtx !== 'undefined' && audioCtx && audioCtx.state === 'running') {
        const t = audioCtx.currentTime;
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(640, t);
        osc.frequency.exponentialRampToValueAtTime(340, t + 0.028);
        g.gain.setValueAtTime(0.032, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
        osc.connect(g); g.connect(audioCtx.destination);
        osc.start(t); osc.stop(t + 0.036);
      }
    } catch (_) {}
  }
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target.closest('.otl-rank-tab, .gear-cat-tab, .skin-card, .cafe-sub-btn, .cafe-chat-toggle, .cafe-chat-opacity-btn, .rk-tab, .otl-modal-close-btn, .creel-close') : null;
    if (t) playUiTap();
  }, { passive: true });
  setTimeout(syncLobbySubBadges, 350);

  function renderSeasonModal() {
    if (typeof syncRankedRewards === 'function') syncRankedRewards();
    seasonCountdownText.textContent = getWeeklyResetCountdown();
    const hr = new Date().getHours();
    const isGolden = (hr === 12 || hr === 21 || hr === 6);
    seasonTideBadge.textContent = isGolden ? '초들물 피딩타임' : '본류 물때 보통';
    seasonTideBadge.classList.toggle('golden', isGolden);

    renderSeasonRankListOnly();
    _loadTourneyRankingIfNeeded();
    if (typeof syncLobbySubBadges === 'function') syncLobbySubBadges();

    // 명예 & 스킨 탭 렌더링
    seasonNickInput.value = seasonProfile.nick;
    if (!Array.isArray(seasonProfile.unlockedRodSkins)) seasonProfile.unlockedRodSkins = ['classic'];
    if (!Array.isArray(seasonProfile.unlockedFloatSkins)) seasonProfile.unlockedFloatSkins = ['vermilion'];
    if (!Array.isArray(seasonProfile.unlockedReelSkins)) seasonProfile.unlockedReelSkins = ['gunmetal'];
    const rodGrid = document.getElementById('rodSkinGrid');
    if (rodGrid) {
      rodGrid.innerHTML = ROD_SKINS.map((sk, idx) => {
        const unlocked = seasonProfile.unlockedRodSkins.includes(sk.id);
        const active = (seasonProfile.rodSkin || 'classic') === sk.id;
        return `<div class="skin-card ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-tier="${idx}" data-rskin="${sk.id}" data-thumb-type="rod" data-thumb-id="${sk.id}">
          <div class="gear-thumb-box"><img class="gear-thumb-img" alt="${sk.name}" /></div>
          <div class="skin-name">${sk.name}</div>
          <div class="skin-cond">${unlocked ? (active ? '장착중' : '선택') : '🔒 ' + sk.cond}</div>
        </div>`;
      }).join('');
      rodGrid.querySelectorAll('.skin-card').forEach((el) => {
        el.addEventListener('click', () => {
          const sid = el.dataset.rskin;
          const unlocked = seasonProfile.unlockedRodSkins.includes(sid);
          if (typeof window.__setGearPreview === 'function') window.__setGearPreview('rod', sid, unlocked);
          if (!unlocked) { const sk = ROD_SKINS.find(x => x.id === sid); const st = window.RPG_GEAR && window.RPG_GEAR.getSkinStatText ? window.RPG_GEAR.getSkinStatText('rod', sk) : ''; showToast((sk ? sk.cond : '조건 달성') + ' 시 해금' + (st ? ' · ' + st : '됩니다'), 2300); return; }
          seasonProfile.rodSkin = sid;
          saveSeasonData();
          renderSeasonModal();
          showToast('낚싯대 마감이 변경되었어요', 1400);
        });
      });
    }
    if (!Array.isArray(seasonProfile.unlockedReelSkins)) seasonProfile.unlockedReelSkins = ['gunmetal'];
    const reelGrid = document.getElementById('reelSkinGrid');
    if (reelGrid) {
      reelGrid.innerHTML = REEL_SKINS.map((sk, idx) => {
        const unlocked = seasonProfile.unlockedReelSkins.includes(sk.id);
        const active = (seasonProfile.reelSkin || 'gunmetal') === sk.id;
        return `<div class="skin-card ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-tier="${idx}" data-rlskin="${sk.id}" data-thumb-type="reel" data-thumb-id="${sk.id}">
          <div class="gear-thumb-box"><img class="gear-thumb-img" alt="${sk.name}" /></div>
          <div class="skin-name">${sk.name}</div>
          <div class="skin-cond">${unlocked ? (active ? '장착중' : '선택') : '🔒 ' + sk.cond}</div>
        </div>`;
      }).join('');
      reelGrid.querySelectorAll('.skin-card').forEach((el) => {
        el.addEventListener('click', () => {
          const sid = el.dataset.rlskin;
          const unlocked = seasonProfile.unlockedReelSkins.includes(sid);
          if (typeof window.__setGearPreview === 'function') window.__setGearPreview('reel', sid, unlocked);
          if (!unlocked) { const sk = REEL_SKINS.find(x => x.id === sid); const st = window.RPG_GEAR && window.RPG_GEAR.getSkinStatText ? window.RPG_GEAR.getSkinStatText('reel', sk) : ''; showToast((sk ? sk.cond : '조건 달성') + ' 시 해금' + (st ? ' · ' + st : '됩니다'), 2300); return; }
          seasonProfile.reelSkin = sid;
          saveSeasonData();
          renderSeasonModal();
          showToast('릴 마감이 변경되었어요', 1400);
        });
      });
    }
    const fltGrid = document.getElementById('floatSkinGrid');
    if (fltGrid) {
      fltGrid.innerHTML = FLOAT_SKINS.map((sk, idx) => {
        const unlocked = seasonProfile.unlockedFloatSkins.includes(sk.id);
        const active = (seasonProfile.floatSkin || 'vermilion') === sk.id;
        return `<div class="skin-card ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-tier="${idx}" data-fskin="${sk.id}" data-thumb-type="float" data-thumb-id="${sk.id}">
          <div class="gear-thumb-box"><img class="gear-thumb-img" alt="${sk.name}" /></div>
          <div class="skin-name">${sk.name}</div>
          <div class="skin-cond">${unlocked ? (active ? '장착중' : '선택') : '🔒 ' + sk.cond}</div>
        </div>`;
      }).join('');
      fltGrid.querySelectorAll('.skin-card').forEach((el) => {
        el.addEventListener('click', () => {
          const sid = el.dataset.fskin;
          const unlocked = seasonProfile.unlockedFloatSkins.includes(sid);
          if (typeof window.__setGearPreview === 'function') window.__setGearPreview('float', sid, unlocked);
          if (!unlocked) { const sk = FLOAT_SKINS.find(x => x.id === sid); const st = window.RPG_GEAR && window.RPG_GEAR.getSkinStatText ? window.RPG_GEAR.getSkinStatText('float', sk) : ''; showToast((sk ? sk.cond : '조건 달성') + ' 시 해금' + (st ? ' · ' + st : '됩니다'), 2300); return; }
          seasonProfile.floatSkin = sid;
          saveSeasonData();
          renderSeasonModal();
          showToast('구멍찌 도장이 변경되었어요', 1400);
        });
      });
    }
    rulerSkinGrid.innerHTML = RULER_SKINS.map((sk, idx) => {
      const unlocked = seasonProfile.unlockedSkins.includes(sk.id);
      const active = seasonProfile.rulerSkin === sk.id;
      return `
        <div class="skin-card ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-tier="${idx}" data-skin="${sk.id}" data-thumb-type="ruler" data-thumb-id="${sk.id}">
          <div class="gear-thumb-box"><img class="gear-thumb-img" alt="${sk.name}" /></div>
          <div class="skin-name">${sk.name}</div>
          <div class="skin-cond">${unlocked ? (active ? '장착중' : '선택') : '🔒 ' + sk.cond}</div>
        </div>
      `;
    }).join('');
    rulerSkinGrid.querySelectorAll('.skin-card').forEach((el) => {
      el.addEventListener('click', () => {
        const sid = el.dataset.skin;
        const unlocked = seasonProfile.unlockedSkins.includes(sid);
        if (typeof window.__setGearPreview === 'function') window.__setGearPreview('ruler', sid, unlocked);
        if (!unlocked) { const sk = RULER_SKINS.find(x => x.id === sid); const st = window.RPG_GEAR && window.RPG_GEAR.getSkinStatText ? window.RPG_GEAR.getSkinStatText('ruler', sk) : ''; showToast((sk ? sk.cond : '조건 달성') + ' 시 해금' + (st ? ' · ' + st : '됩니다'), 2300); return; }
        seasonProfile.rulerSkin = sid;
        saveSeasonData();
        renderSeasonModal();
        showToast('계측자 스킨이 변경되었어요', 1400);
      });
    });

    honorTitleCount.textContent = `${seasonProfile.unlockedTitles.length}/${HONOR_TITLES.length}`;
    if (typeof window.__hydrateGearSkinThumbs === 'function') window.__hydrateGearSkinThumbs();
    honorTitleWrap.innerHTML = HONOR_TITLES.map((t) => {
      const unlocked = seasonProfile.unlockedTitles.includes(t.id);
      const active = seasonProfile.titleId === t.id;
      return `<button class="honor-chip ${active ? 'active' : ''} ${unlocked ? '' : 'locked'}" data-tid="${t.id}" type="button" title="${t.desc}">${t.label}</button>`;
    }).join('');
    honorTitleWrap.querySelectorAll('.honor-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tid = btn.dataset.tid;
        if (!seasonProfile.unlockedTitles.includes(tid)) return;
        seasonProfile.titleId = tid;
        saveSeasonData();
        renderSeasonModal();
      });
    });
  }

  const gearModal = document.getElementById('gearModal');
  const btnCloseGear = document.getElementById('btnCloseGear');
  const btnCloseGearBottom = document.getElementById('btnCloseGearBottom');
  const menuBtnGear = document.getElementById('menuBtnGear');

  function openSeasonModal() {
    if (gearModal) gearModal.classList.remove('show');
    renderSeasonModal();
    seasonModal.classList.add('show');
  }
  function openGearModal() {
    if (seasonModal) seasonModal.classList.remove('show');
    renderSeasonModal();
    if (gearModal) gearModal.classList.add('show');
    if (typeof window.__setGearPreview === 'function') {
      if (typeof window.__hydrateGearSkinThumbs === 'function') window.__hydrateGearSkinThumbs();
    window.__setGearPreview('rod', seasonProfile.rodSkin || 'classic', true);
    }
  }
  window.__openSeasonModal = openSeasonModal;
  window.__openGearModal = openGearModal;

  btnSeason.addEventListener('click', openSeasonModal);
  rivalTargetBar.addEventListener('click', openSeasonModal);
  btnCloseSeason.addEventListener('click', () => seasonModal.classList.remove('show'));
  btnCloseSeasonBottom.addEventListener('click', () => seasonModal.classList.remove('show'));
  if (btnCloseGear) btnCloseGear.addEventListener('click', () => gearModal.classList.remove('show'));
  if (btnCloseGearBottom) btnCloseGearBottom.addEventListener('click', () => gearModal.classList.remove('show'));
  if (gearModal) gearModal.addEventListener('click', (e) => { if (e.target === gearModal) gearModal.classList.remove('show'); });
  if (menuBtnGear) menuBtnGear.addEventListener('click', () => {
    menuModal.classList.remove('show');
    openGearModal();
  });

  if (tabBtnRank) tabBtnRank.addEventListener('click', openSeasonModal);
  if (tabBtnHonor) tabBtnHonor.addEventListener('click', openGearModal);

  seasonNickInput.addEventListener('input', () => {
    const v = seasonNickInput.value.trim();
    if (v) {
      seasonProfile.nick = v;
      saveSeasonData();
      updateRivalTargetBar();
    }
  });

  btnSaveTaunt.addEventListener('click', () => {
    const msg = tauntInput.value.trim();
    if (msg) {
      seasonProfile.taunt = msg;
      saveSeasonData();
      updateRivalTargetBar();
      btnSaveTaunt.textContent = '완료!';
      setTimeout(() => { btnSaveTaunt.textContent = '박제'; }, 1200);
    }
  });

  function onSeasonCatch(sizeCm, weightKg) {
    const beforeRank = getSeasonRanking();
    const prevMyIdx = beforeRank.findIndex((x) => x.isMe);
    const prevRival = prevMyIdx > 0 ? beforeRank[prevMyIdx - 1] : beforeRank[1];
    lastGhostTarget = prevRival ? { nick: prevRival.nick, cm: prevRival.maxSize } : null;

    if (!Array.isArray(seasonProfile.unlockedRodSkins)) seasonProfile.unlockedRodSkins = ['classic'];
    if (!Array.isArray(seasonProfile.unlockedFloatSkins)) seasonProfile.unlockedFloatSkins = ['vermilion'];
    if (!Array.isArray(seasonProfile.unlockedReelSkins)) seasonProfile.unlockedReelSkins = ['gunmetal'];
    if (!Array.isArray(seasonProfile.unlockedSkins)) seasonProfile.unlockedSkins = ['classic'];
    if (!Array.isArray(seasonProfile.unlockedTitles)) seasonProfile.unlockedTitles = ['rookie'];

    if (sizeCm >= 40) {
      if (!seasonProfile.unlockedTitles.includes('size40')) seasonProfile.unlockedTitles.push('size40');
      if (!seasonProfile.unlockedSkins.includes('carbon')) seasonProfile.unlockedSkins.push('carbon');
      if (!seasonProfile.unlockedRodSkins.includes('fireblood')) seasonProfile.unlockedRodSkins.push('fireblood');
      if (!seasonProfile.unlockedFloatSkins.includes('lemon')) seasonProfile.unlockedFloatSkins.push('lemon');
      if (!seasonProfile.unlockedReelSkins.includes('fireblood')) seasonProfile.unlockedReelSkins.push('fireblood');
    }
    if (sizeCm >= 50) {
      if (!seasonProfile.unlockedTitles.includes('size50')) seasonProfile.unlockedTitles.push('size50');
      if (!seasonProfile.unlockedSkins.includes('gold')) seasonProfile.unlockedSkins.push('gold');
      if (!seasonProfile.unlockedRodSkins.includes('tournament')) seasonProfile.unlockedRodSkins.push('tournament');
      if (!seasonProfile.unlockedFloatSkins.includes('crimson')) seasonProfile.unlockedFloatSkins.push('crimson');
      if (!seasonProfile.unlockedReelSkins.includes('tournament')) seasonProfile.unlockedReelSkins.push('tournament');
    }

    const isNewPB = sizeCm > seasonProfile.maxSize;
    if (isNewPB) {
      seasonProfile.maxSize = Number(sizeCm.toFixed(1));
      seasonProfile.maxWeight = Number(weightKg);
      seasonProfile.caughtAt = formatRankDateTime(new Date());
    }

    const afterRank = getSeasonRanking();
    const newMyIdx = afterRank.findIndex((x) => x.isMe);

    if (newMyIdx === 0) {
      if (!seasonProfile.unlockedTitles.includes('king')) seasonProfile.unlockedTitles.push('king');
      if (!seasonProfile.unlockedSkins.includes('gold')) seasonProfile.unlockedSkins.push('gold');
      if (!seasonProfile.unlockedRodSkins.includes('tournament')) seasonProfile.unlockedRodSkins.push('tournament');
      if (!seasonProfile.unlockedFloatSkins.includes('crimson')) seasonProfile.unlockedFloatSkins.push('crimson');
      if (!seasonProfile.unlockedReelSkins.includes('tournament')) seasonProfile.unlockedReelSkins.push('tournament');
    }
    saveSeasonData();
    updateRivalTargetBar();

    // 결과 모달 추월/근접 연출 및 1위 도발 입력창 제어
    overdriveBanner.className = 'overdrive-banner';
    tauntBox.classList.remove('show');

    if (newMyIdx < prevMyIdx) {
      overdriveBanner.classList.add('show');
      if (newMyIdx === 0) {
        overdriveBanner.textContent = `👑 OVERDRIVE! 챔피언 왕좌 찬탈! (${sizeCm.toFixed(1)}cm)`;
        tauntInput.value = seasonProfile.taunt;
        tauntBox.classList.add('show');
      } else {
        overdriveBanner.textContent = `🔥 OVERDRIVE! ${prevRival.nick} 추월 · ${newMyIdx + 1}위 등극!`;
      }
      playTone(660, 0.14, 'triangle', 0.09);
      setTimeout(() => playTone(880, 0.24, 'triangle', 0.10), 110);
    } else if (prevRival && sizeCm <= prevRival.maxSize && (prevRival.maxSize - sizeCm) <= 2.5) {
      overdriveBanner.classList.add('show', 'close-miss');
      overdriveBanner.textContent = `⚡ ${prevRival.nick}까지 단 ${(prevRival.maxSize - sizeCm).toFixed(1)}cm 차이!`;
    }
  }

  function onSeasonFail(failState) {
    setRivalBarFightMode(false);
    if (failState === 'SNAPPED') {
      seasonProfile.snapCount++;
      if (seasonProfile.snapCount >= 3 && !seasonProfile.unlockedTitles.includes('snapper')) {
        seasonProfile.unlockedTitles.push('snapper');
      }
      saveSeasonData();
    }
  }


  /* ---------------- v52: 통합 메뉴 모달 컨트롤러 ---------------- */
  const btnMenu = document.getElementById('btnMenu');
  const menuModal = document.getElementById('menuModal');
  const btnCloseMenu = document.getElementById('btnCloseMenu');
  const btnCloseMenuBottom = document.getElementById('btnCloseMenuBottom');
  const menuBtnSeason = document.getElementById('menuBtnSeason');
  const menuBtnCreel = document.getElementById('menuBtnCreel');
  const menuBtnSound = document.getElementById('menuBtnSound');
  const menuBtnQuick = document.getElementById('menuBtnQuick');
  const menuIconSound = document.getElementById('menuIconSound');
  const menuSubSound = document.getElementById('menuSubSound');
  const menuSubCreel = document.getElementById('menuSubCreel');
  const menuSubRank = document.getElementById('menuSubRank');
  const menuThemeName = document.getElementById('menuThemeName');
  const menuSpotRow = document.getElementById('menuSpotRow');
  const menuThemeRow = document.getElementById('menuThemeRow');

  function syncUnifiedMenuUI() {
    menuSubCreel.textContent = `${creelRecords.length}마리 기록`;
    const ranking = getSeasonRanking();
    const myIdx = ranking.findIndex((x) => x.isMe);
    menuSubRank.textContent = `현재 ${myIdx + 1}위 · ${seasonProfile.maxSize > 0 ? seasonProfile.maxSize.toFixed(1) + 'cm' : '미기록'}`;
    menuBtnSound.classList.toggle('active', soundEnabled);
    menuIconSound.innerHTML = soundEnabled
      ? '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9.5 9.5 0 0 1 0 14"/></svg>'
      : '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
    menuSubSound.textContent = soundEnabled ? '켜짐' : '음소거';
    const th = getActiveTheme();
    const sp = getActiveSpot();
    const shortTime = {
      yeosu_dawn: '새벽',
      yeosu_clear_day: '낮',
      yeosu_sunset: '노을',
      yeosu_rough_swell: '너울',
      yeosu_night_lamp: '밤바다'
    }[th.id] || '';
    menuThemeName.textContent = `${sp.shortName} · ${shortTime}`;
    if (menuSpotRow) {
      menuSpotRow.querySelectorAll('.menu-spot-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.spot === playerGear.spotId);
      });
    }
    menuThemeRow.querySelectorAll('.menu-theme-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.theme === playerGear.themeId);
    });
    if (typeof syncSettingsMenuUI === 'function') syncSettingsMenuUI();
  }

  btnMenu.addEventListener('click', () => {
    syncUnifiedMenuUI();
    menuModal.classList.add('show');
  });
  btnCloseMenu.addEventListener('click', () => menuModal.classList.remove('show'));
  btnCloseMenuBottom.addEventListener('click', () => menuModal.classList.remove('show'));

  menuBtnSeason.addEventListener('click', () => {
    menuModal.classList.remove('show');
    openSeasonModal();
  });
  menuBtnCreel.addEventListener('click', () => {
    menuModal.classList.remove('show');
    updateCreelUI();
    creelModal.classList.add('show');
  });
  menuBtnSound.addEventListener('click', () => {
    btnSound.click();
    syncUnifiedMenuUI();
  });
  menuBtnQuick.addEventListener('click', () => {
    menuModal.classList.remove('show');
    startFighting(true, 24.0);
  });
  if (menuSpotRow) {
    menuSpotRow.querySelectorAll('.menu-spot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        applySpot(btn.dataset.spot);
        syncUnifiedMenuUI();
      });
    });
  }
  menuThemeRow.querySelectorAll('.menu-theme-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyOceanTheme(btn.dataset.theme);
      syncUnifiedMenuUI();
    });
  });

