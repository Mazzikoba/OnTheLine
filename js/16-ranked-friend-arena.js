/* ON THE LINE · js/16-ranked-friend-arena.js — 원본 메인 스크립트 10508~11220줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ===================== v86: 랭킹전 v3 (Supabase 비동기 고스트 + 방 코드 실시간 친구 대전) ===================== */
  const SB_URL = 'https://vaeqlfwoprtsblwvjndz.supabase.co';
  const SB_KEY = 'sb_publishable_stRkYWobQKET5DiVRynwEA_PINDdYtb';
  const sbClient = (window.supabase && window.supabase.createClient) ? window.supabase.createClient(SB_URL, SB_KEY) : null;
  const UID_KEY = 'yeosu_player_uid_v1';
  let myUid = '';
  try { myUid = localStorage.getItem(UID_KEY) || ''; } catch (e) {}
  if (!myUid) {
    myUid = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
    try { localStorage.setItem(UID_KEY, myUid); } catch (e) {}
  }
  const myNick = () => (typeof seasonProfile !== 'undefined' && seasonProfile.nick) ? String(seasonProfile.nick).slice(0, 14) : '갯바위조사';

  const RK_KEY = 'yeosu_ranked_v1';
  const RK_ACTIVE_KEY = 'yeosu_ranked_active_v1';
  let RK_FISH_SEC = 255; // 정규 4분 15초 (퀵테스트 45초 전환 지원)
  const RK_OVERTIME_MAX = 15; // 입질·파이팅 마무리 연장 15초
  const RK_TIERS = [
    { n: '브론즈', min: 0, ic: '🥉', col: '#e0a872' }, { n: '실버', min: 100, ic: '🥈', col: '#e2e8f0' },
    { n: '골드', min: 250, ic: '🥇', col: '#facc15' }, { n: '플래티넘', min: 450, ic: '💠', col: '#5eead4' },
    { n: '다이아', min: 700, ic: '💎', col: '#7dd3fc' }, { n: '챌린저', min: 1000, ic: '👑', col: '#f472b6' }
  ];
  const RK_AI_NAMES = ['바다사나이', '돌산조사', '갯바위왕', '밤바다조사', '감생이헌터', '방파제고수', '새벽찌낚시', '물때장인', '구멍찌달인', '향일암꾼'];
  const RK_AI_STYLES = [
    { id: 'rush',   label: '초반 러시형',   range: [15, 148] },
    { id: 'steady', label: '꾸준형',        range: [18, 225] },
    { id: 'spurt',  label: '막판 스퍼트형', range: [75, 242] }
  ];
  let rk = { pts: 0, w: 0, l: 0, games: 0, best: 0 };
  try { const s = JSON.parse(localStorage.getItem(RK_KEY) || 'null'); if (s && typeof s.pts === 'number') rk = Object.assign(rk, s); } catch (e) {}
  const rkSave = () => { try { localStorage.setItem(RK_KEY, JSON.stringify(rk)); } catch (e) {} };
  const tierIdx = (p) => { let k = 0; RK_TIERS.forEach((t, i) => { if (p >= t.min) k = i; }); return k; };
  const catchCm = (x) => (x && typeof x === 'object') ? Number(x.cm) : Number(x);
  const R = { phase: 'idle', mode: 'ranked', t: 0, ot: 0, catches: [], ai: null, last: 0, lastSaveAt: 0 };
  const FR = { ch: null, code: '', isHost: false, peerUid: '', peerNick: '', seed: 0 };
  const $r = (id) => document.getElementById(id);
  const rkBtn = $r('btnRanked'), rkBtnText = $r('rkBtnText'), rkBar = $r('rankedBar');

  function syncRankedRewards() {
    if (typeof seasonProfile !== 'undefined') {
      if (!Array.isArray(seasonProfile.unlockedRodSkins)) seasonProfile.unlockedRodSkins = ['classic'];
      if (!Array.isArray(seasonProfile.unlockedFloatSkins)) seasonProfile.unlockedFloatSkins = ['vermilion'];
      if (!Array.isArray(seasonProfile.unlockedReelSkins)) seasonProfile.unlockedReelSkins = ['gunmetal'];
      if (!Array.isArray(seasonProfile.unlockedSkins)) seasonProfile.unlockedSkins = ['classic'];
      if (!Array.isArray(seasonProfile.unlockedTitles)) seasonProfile.unlockedTitles = ['rookie'];
      const bestCm = Math.max(Number(seasonProfile.maxSize || 0), (typeof creelRecords !== 'undefined' && Array.isArray(creelRecords)) ? creelRecords.reduce((m, r) => Math.max(m, Number(r && r.size || 0)), 0) : 0);
      if (bestCm >= 40 || seasonProfile.unlockedTitles.includes('size40') || seasonProfile.unlockedSkins.includes('carbon')) {
        if (!seasonProfile.unlockedTitles.includes('size40')) seasonProfile.unlockedTitles.push('size40');
        if (!seasonProfile.unlockedSkins.includes('carbon')) seasonProfile.unlockedSkins.push('carbon');
        if (!seasonProfile.unlockedRodSkins.includes('fireblood')) seasonProfile.unlockedRodSkins.push('fireblood');
        if (!seasonProfile.unlockedFloatSkins.includes('lemon')) seasonProfile.unlockedFloatSkins.push('lemon');
        if (!seasonProfile.unlockedReelSkins.includes('fireblood')) seasonProfile.unlockedReelSkins.push('fireblood');
      }
      if (bestCm >= 50 || seasonProfile.unlockedTitles.includes('size50') || seasonProfile.unlockedTitles.includes('king') || seasonProfile.unlockedSkins.includes('gold')) {
        if (bestCm >= 50 && !seasonProfile.unlockedTitles.includes('size50')) seasonProfile.unlockedTitles.push('size50');
        if (!seasonProfile.unlockedSkins.includes('gold')) seasonProfile.unlockedSkins.push('gold');
        if (!seasonProfile.unlockedRodSkins.includes('tournament')) seasonProfile.unlockedRodSkins.push('tournament');
        if (!seasonProfile.unlockedFloatSkins.includes('crimson')) seasonProfile.unlockedFloatSkins.push('crimson');
        if (!seasonProfile.unlockedReelSkins.includes('tournament')) seasonProfile.unlockedReelSkins.push('tournament');
      }
    }
    if (typeof seasonProfile === 'undefined') return [];
    const peak = Math.max(rk.pts || 0, rk.best || 0);
    const unlockedNow = [];
    const grantTitle = (id, label) => {
      if (!seasonProfile.unlockedTitles.includes(id)) { seasonProfile.unlockedTitles.push(id); unlockedNow.push(`칭호 [${label}]`); }
    };
    const grantSkin = (id, label) => {
      if (!seasonProfile.unlockedSkins.includes(id)) { seasonProfile.unlockedSkins.push(id); unlockedNow.push(`계측자 스킨 [${label}]`); }
    };
    if (!Array.isArray(seasonProfile.unlockedRodSkins)) seasonProfile.unlockedRodSkins = ['classic'];
    if (!Array.isArray(seasonProfile.unlockedFloatSkins)) seasonProfile.unlockedFloatSkins = ['vermilion'];
    if (!Array.isArray(seasonProfile.unlockedReelSkins)) seasonProfile.unlockedReelSkins = ['gunmetal'];
    if (peak >= 250) {
      grantTitle('rk_gold', '토너먼트 승부사');
      if (!seasonProfile.unlockedRodSkins.includes('titanium')) { seasonProfile.unlockedRodSkins.push('titanium'); unlockedNow.push('낚싯대 [티타늄 프로]'); }
      if (!seasonProfile.unlockedFloatSkins.includes('titanium')) { seasonProfile.unlockedFloatSkins.push('titanium'); unlockedNow.push('구멍찌 [티타늄 펄]'); }
      if (!Array.isArray(seasonProfile.unlockedReelSkins)) seasonProfile.unlockedReelSkins = ['gunmetal'];
      if (!seasonProfile.unlockedReelSkins.includes('titanium')) { seasonProfile.unlockedReelSkins.push('titanium'); unlockedNow.push('릴 [미러 티타늄]'); }
    }
    if (peak >= 450) grantSkin('arena_neon', '티타늄 광학 LED');
    if (peak >= 700) {
      grantTitle('rk_dia', '바다의 제패자');
      if (!seasonProfile.unlockedRodSkins.includes('royal')) { seasonProfile.unlockedRodSkins.push('royal'); unlockedNow.push('낚싯대 [로열 블랙]'); }
      if (!seasonProfile.unlockedFloatSkins.includes('obsidian')) { seasonProfile.unlockedFloatSkins.push('obsidian'); unlockedNow.push('구멍찌 [옵시디언 골드]'); }
      if (!Array.isArray(seasonProfile.unlockedReelSkins)) seasonProfile.unlockedReelSkins = ['gunmetal'];
      if (!seasonProfile.unlockedReelSkins.includes('obsidian')) { seasonProfile.unlockedReelSkins.push('obsidian'); unlockedNow.push('릴 [옵시디언 로즈골드]'); }
    }
    if (peak >= 1000) grantSkin('challenger_crown', '사파이어 LiDAR');
    if (unlockedNow.length) { try { saveSeasonData(); } catch (e) {} }
    return unlockedNow;
  }

  async function sbSyncPlayerAndGhost() {
    if (!sbClient || window.__devPreviewMode) return;
    try {
      await sbClient.from('players').upsert({
        id: myUid, nick: myNick(), pts: rk.pts, wins: rk.w, losses: rk.l, updated_at: new Date().toISOString()
      });
      const cleanCatches = R.catches.slice(0, 15).map(c => ({
        cm: catchCm(c), t: Number((c && c.t != null ? c.t : 60).toFixed(1)),
        spot: c.spot || null, theme: c.theme || null, rod: c.rod || null
      }));
      await sbClient.from('ghost_runs').insert({
        player_id: myUid, nick: myNick(), pts: rk.pts,
        catches: cleanCatches
      });
    } catch (e) { console.warn('Supabase sync skip:', e); }
  }

  async function fetchGhostOpponent(myPts) {
    if (!sbClient) return null;
    try {
      let { data, error } = await sbClient.from('ghost_runs')
        .select('player_id,nick,pts,catches')
        .neq('player_id', myUid)
        .gte('pts', Math.max(0, myPts - 150))
        .lte('pts', myPts + 150)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error || !data || !data.length) {
        const fb = await sbClient.from('ghost_runs')
          .select('player_id,nick,pts,catches')
          .neq('player_id', myUid)
          .order('created_at', { ascending: false })
          .limit(20);
        data = fb.data;
      }
      if (!data || !data.length) return null;
      const pick = data[Math.floor(Math.random() * data.length)];
      const raw = Array.isArray(pick.catches) ? pick.catches : [];
      const plan = raw.map((c, idx) => ({
        t: Math.min(RK_FISH_SEC - 5, Math.max(8, Number(c.t) || (25 + idx * 35))),
        cm: catchCm(c), spot: c.spot || null, theme: c.theme || null, rod: c.rod || null,
        done: false, warned: false, bigAlert: idx === raw.length - 1
      })).sort((a, b) => a.t - b.t);
      return {
        name: pick.nick || '유저 고스트',
        styleLabel: `실제 유저 · ${pick.pts || 0}점`,
        isGhost: true,
        ghostPts: pick.pts || 0,
        plan,
        got: []
      };
    } catch (e) { return null; }
  }

  function rkSaveActive() {
    if (R.phase === 'idle' || R.mode === 'friend') return;
    try {
      localStorage.setItem(RK_ACTIVE_KEY, JSON.stringify({
        phase: R.phase, t: R.t, catches: R.catches, ai: R.ai, savedAt: Date.now()
      }));
      R.lastSaveAt = performance.now();
    } catch (e) {}
  }
  function rkClearActive() { try { localStorage.removeItem(RK_ACTIVE_KEY); } catch (e) {} }

  function rkRollCm(ti) {
    const w = [0.48 - ti * 0.045, 0.39, 0.11 + ti * 0.03, 0.02 + ti * 0.012];
    const band = [[21, 29.8], [30, 39.8], [40, 49.6], [50, 56.5]];
    let r = Math.random() * w.reduce((a, b) => a + b, 0), k = 0;
    while (k < 3 && r > w[k]) { r -= w[k]; k++; }
    return Math.round((band[k][0] + Math.random() * (band[k][1] - band[k][0])) * 10) / 10;
  }
  function rkMakeAI() {
    const ti = tierIdx(rk.pts);
    const style = RK_AI_STYLES[Math.floor(Math.random() * RK_AI_STYLES.length)];
    const n = Math.max(1, Math.min(7, Math.round(2.4 + ti * 0.45 + (Math.random() * 2.4 - 1.0))));
    const times = [];
    const [lo, hi] = style.range;
    for (let i = 0; i < n; i++) {
      let tm = lo + Math.random() * (hi - lo);
      if (style.id === 'spurt' && i === n - 1) tm = Math.max(tm, RK_FISH_SEC - 38 + Math.random() * 26);
      times.push(Math.min(RK_FISH_SEC - 8, Math.max(15, tm)));
    }
    times.sort((a, b) => a - b);
    const plan = times.map((t, idx) => ({ t, cm: rkRollCm(ti), done: false, warned: false, bigAlert: idx === n - 1 }));
    return { name: RK_AI_NAMES[Math.floor(Math.random() * RK_AI_NAMES.length)], styleLabel: `AI · ${style.label}`, isGhost: false, plan, got: [] };
  }
  // v90: 절제된 메탈릭 SVG 티어 엠블럼 & 1줄 네임플레이트 헬퍼
  const TIER_BORDERS = [
    'rgba(224,168,114,0.34)', 'rgba(226,232,240,0.34)', 'rgba(250,204,21,0.38)',
    'rgba(94,234,212,0.38)', 'rgba(125,211,252,0.42)', 'rgba(244,114,182,0.46)'
  ];
  function renderTierSvg(idx, size = 18) {
    const k = Math.max(0, Math.min(5, idx || 0));
    const s = size;
    const svgs = [
      // 0: 브론즈 — 다크 옵시디언 외곽 + 브러시드 코퍼 2중 베젤 + 고시인성 크림골드 쉐브론
      `<svg class="tier-svg" width="${s}" height="${s}" viewBox="0 0 28 28" fill="none"><defs><linearGradient id="ltb0" x1="3" y1="2" x2="25" y2="26" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#ffe1bd"/><stop offset="42%" stop-color="#d68a4d"/><stop offset="100%" stop-color="#7c3e15"/></linearGradient><linearGradient id="lti0" x1="6" y1="5" x2="22" y2="23" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#45210b"/><stop offset="100%" stop-color="#1e0f06"/></linearGradient></defs><path d="M14 2L24 7.6V20.4L14 26L4 20.4V7.6L14 2Z" fill="url(#ltb0)" stroke="#090d16" stroke-width="1.4"/><path d="M14 4.6L21.6 8.9V19.1L14 23.4L6.4 19.1V8.9L14 4.6Z" fill="url(#lti0)" stroke="#ffebd2" stroke-opacity="0.78" stroke-width="1"/><path d="M9.6 12.2L14 16.4L18.4 12.2" stroke="#ffe5c2" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      // 1: 실버 — 새틴 플래티넘 8각 쉴드 + 브라이트 화이트 더블 쉐브론
      `<svg class="tier-svg" width="${s}" height="${s}" viewBox="0 0 28 28" fill="none"><defs><linearGradient id="ltb1" x1="3" y1="2" x2="25" y2="26" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#cbd5e1"/><stop offset="100%" stop-color="#475569"/></linearGradient><linearGradient id="lti1" x1="6" y1="5" x2="22" y2="23" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#273449"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs><path d="M14 1.8L23.5 6.2L25.6 14L23.5 21.8L14 26.2L4.5 21.8L2.4 14L4.5 6.2L14 1.8Z" fill="url(#ltb1)" stroke="#090d16" stroke-width="1.3"/><path d="M14 4.6L21.2 8L22.8 14L21.2 20L14 23.4L6.8 20L5.2 14L6.8 8L14 4.6Z" fill="url(#lti1)" stroke="#f8fafc" stroke-opacity="0.85" stroke-width="1"/><path d="M9.5 10.6L14 14.3L18.5 10.6M9.5 15.1L14 18.8L18.5 15.1" stroke="#f8fafc" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
      // 2: 골드 — 24K 샴페인 골드 2중 베젤 + 발광 아이보리 다이아몬드 스타
      `<svg class="tier-svg" width="${s}" height="${s}" viewBox="0 0 28 28" fill="none"><defs><linearGradient id="ltb2" x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#fffbeb"/><stop offset="42%" stop-color="#facc15"/><stop offset="100%" stop-color="#92400e"/></linearGradient><linearGradient id="lti2" x1="6" y1="5" x2="22" y2="23" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#4a2c06"/><stop offset="100%" stop-color="#1c1104"/></linearGradient></defs><path d="M14 1.6L24.5 7.2V19.6L14 26.4L3.5 19.6V7.2L14 1.6Z" fill="url(#ltb2)" stroke="#090d16" stroke-width="1.3"/><path d="M14 4.6L21.8 8.8V18.3L14 23.4L6.2 18.3V8.8L14 4.6Z" fill="url(#lti2)" stroke="#fef08a" stroke-width="1.1"/><path d="M14 7.6L16.1 12.1L20.6 14L16.1 15.9L14 20.4L11.9 15.9L7.4 14L11.9 12.1L14 7.6Z" fill="#fef9c3"/></svg>`,
      // 3: 플래티넘 — 윙드 민트-실버 프리즘 문장 + 크리스탈 코어
      `<svg class="tier-svg" width="${s}" height="${s}" viewBox="0 0 28 28" fill="none"><defs><linearGradient id="ltb3" x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#f0fdfa"/><stop offset="46%" stop-color="#2dd4bf"/><stop offset="100%" stop-color="#0f766e"/></linearGradient><linearGradient id="lti3" x1="6" y1="4" x2="22" y2="24" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#0d3b38"/><stop offset="100%" stop-color="#041b1c"/></linearGradient></defs><path d="M14 1.5L26 10.5L22.5 16L14 26.5L5.5 16L2 10.5L14 1.5Z" fill="url(#ltb3)" stroke="#06141a" stroke-width="1.3"/><path d="M14 4.8L22.2 11L14 22.8L5.8 11L14 4.8Z" fill="url(#lti3)" stroke="#ccfbf1" stroke-width="1.1"/><path d="M14 8.2L18 12.4L14 19L10 12.4L14 8.2Z" fill="#99f6e4"/><path d="M14 8.2L16 12.4L14 15.2L12 12.4L14 8.2Z" fill="#ffffff"/></svg>`,
      // 4: 다이아 — 다면 컷팅 사파이어-아이스 다이아몬드 + 굴절광 하이라이트
      `<svg class="tier-svg" width="${s}" height="${s}" viewBox="0 0 28 28" fill="none"><defs><linearGradient id="ltb4" x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#f0f9ff"/><stop offset="45%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/></linearGradient><linearGradient id="lti4" x1="5" y1="4" x2="23" y2="24" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#0c3a5e"/><stop offset="100%" stop-color="#06182c"/></linearGradient></defs><path d="M8.2 2.4H19.8L26.2 10.2L14 26.2L1.8 10.2L8.2 2.4Z" fill="url(#ltb4)" stroke="#041120" stroke-width="1.3"/><path d="M9.6 5.2H18.4L22.8 10.6L14 22.5L5.2 10.6L9.6 5.2Z" fill="url(#lti4)" stroke="#bae6fd" stroke-width="1.1"/><path d="M5.4 10.6H22.6M9.6 5.2L11.4 10.6L14 22.5L16.6 10.6L18.4 5.2" stroke="#7dd3fc" stroke-opacity="0.7" stroke-width="1"/><path d="M14 7.8L16.6 11.2L14 15.6L11.4 11.2L14 7.8Z" fill="#e0f2fe"/></svg>`,
      // 5: 챌린저 — 딥 옵시디언·로열퍼플 코어 + 24K 골드 크라운 외곽 프레임 + 보석 포인트
      `<svg class="tier-svg" width="${s}" height="${s}" viewBox="0 0 28 28" fill="none"><defs><linearGradient id="ltb5" x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#fef9c3"/><stop offset="45%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#9a3412"/></linearGradient><linearGradient id="lti5" x1="5" y1="4" x2="23" y2="24" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#3b0764"/><stop offset="100%" stop-color="#0f0720"/></linearGradient></defs><path d="M14 1.4L25 6.8V19.6L14 26.6L3 19.6V6.8L14 1.4Z" fill="url(#ltb5)" stroke="#090714" stroke-width="1.3"/><path d="M14 4.4L22.2 8.5V18.4L14 23.6L5.8 18.4V8.5L14 4.4Z" fill="url(#lti5)" stroke="#fef08a" stroke-width="1.2"/><path d="M8.2 17.4L9.4 10.4L14 13.6L18.6 10.4L19.8 17.4H8.2Z" fill="#fde047"/><circle cx="14" cy="8.2" r="1.8" fill="#f472b6" stroke="#fef9c3" stroke-width="0.8"/></svg>`
    ];
    return svgs[k];
  }
  window.__renderTierSvg = renderTierSvg;
  window.__getMyTierIdx = () => tierIdx(rk.pts);
  window.__getMyTierName = () => RK_TIERS[tierIdx(rk.pts)].n;

  function renderNameplateHtml(opts = {}) {
    const ti = opts.tierIdx != null ? opts.tierIdx : tierIdx(rk.pts);
    const T = RK_TIERS[ti];
    const titleTxt = opts.title || ((typeof getHonorTitleLabel === 'function' && typeof seasonProfile !== 'undefined') ? getHonorTitleLabel(seasonProfile.titleId) : '갯바위 입문자');
    const nickTxt = opts.nick || myNick();
    const esc = (v) => String(v).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
    if (opts.inline) {
      return `<span class="np-inline" style="--tier-col:${T.col}">${renderTierSvg(ti, opts.size || 16)}<span class="np-title-tag">${esc(titleTxt)}</span><span class="np-sep"></span><span class="np-nick">${esc(nickTxt)}</span></span>`;
    }
    return `${renderTierSvg(ti, opts.size || 24)}<div class="np-meta" style="--tier-col:${T.col}"><div class="np-title-tag">${esc(T.n)} · ${esc(titleTxt)}</div><div class="np-nick">${esc(nickTxt)}</div></div>`;
  }

  function tierHtml(p, delta) {
    const i = tierIdx(p), T = RK_TIERS[i], N = RK_TIERS[i + 1];
    const prog = N ? (p - T.min) / (N.min - T.min) : 1;
    return `<div class="ic">${renderTierSvg(i, 42)}</div><div class="nm" style="color:${T.col}">${T.n}</div>
      <div class="pt">${p}점${N ? ` · ${N.n}까지 ${N.min - p}점` : ' · 최고 티어'}${delta !== undefined ? ` <b style="color:${delta >= 0 ? '#4ade80' : '#f87171'}">(${delta >= 0 ? '+' : ''}${delta})</b>` : ''}</div>
      <div class="rk-prog"><i style="width:${Math.round(prog * 100)}%"></i></div>
      <div class="pt">전적 ${rk.w}승 ${rk.l}패 · 최고 ${rk.best || p}점</div>`;
  }
  function rkUpdateBtn() {
    if (R.phase === 'fishing' || R.phase === 'overtime') { rkBtn.classList.add('live'); rkBtnText.textContent = R.phase === 'overtime' ? fmtT(Math.max(0, RK_OVERTIME_MAX - R.ot)) : fmtT(Math.max(0, RK_FISH_SEC - R.t)); }
    else { rkBtn.classList.remove('live'); const ti = tierIdx(rk.pts), T = RK_TIERS[ti]; rkBtnText.innerHTML = `<span class="rk-btn-inner">${renderTierSvg(ti, 14)}<span>${T.n}</span></span>`; }
  }
  const fmtT = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  function rkBanner(txt, sub, ms = 1800) {
    const b = $r('rkBanner'); b.innerHTML = `${txt}${sub ? `<small>${sub}</small>` : ''}`; b.classList.add('show');
    clearTimeout(b._t); b._t = setTimeout(() => b.classList.remove('show'), ms);
  }

  function setLobbyTab(tab) {
    const isSolo = tab === 'solo';
    $r('tabRkSolo').classList.toggle('active', isSolo);
    $r('tabRkFriend').classList.toggle('active', !isSolo);
    $r('paneRkSolo').style.display = isSolo ? '' : 'none';
    $r('paneRkFriend').style.display = isSolo ? 'none' : '';
  }
  function openLobby(defaultTab = 'solo') {
    const live = R.phase === 'fishing' || R.phase === 'overtime';
    $r('rkTierBox').innerHTML = tierHtml(rk.pts);
    $r('rkRules').innerHTML = live
      ? `진행 중 (${R.mode === 'friend' ? '친구 대전' : (R.ai && R.ai.isGhost ? '유저 고스트' : 'AI')}) · 남은 시간 <b>${fmtT(Math.max(0, RK_FISH_SEC - R.t))}</b><br>내 조과 <b>${R.catches.length}마리</b> · ${R.ai.name} <b>${R.ai.got.length}마리</b>`
      : `<b>① 4분 15초 타임어택</b> — 마릿수 제한 없는 실력전 (종료 시 파이팅 중 <b>마무리 +15초</b>)<br><b>② 1·2부문 실력 계측</b> — 대물 경쟁(100점) + 마릿수 경쟁(100점)<br><b>③ 3부문 합산 계측 드럼 (80점)</b> — 어창 조합을 감으로 제출 후, <b>내 2자리 드럼 + 상대 2자리 드럼(최대 198cm)</b>에 위아래 무관 가장 근접한 쪽 승리<br><b>④ 티어 보상</b> — 골드·플래티넘·다이아·챌린저 칭호 &amp; 하이테크 계측자 스킨`;
    $r('btnRkEnter').style.display = live ? 'none' : '';
    if ($r('rkDurRow')) $r('rkDurRow').style.display = live ? 'none' : '';
    if ($r('btnRkDemoV3')) $r('btnRkDemoV3').style.display = live ? 'none' : '';
    $r('btnRkQuit').style.display = live ? '' : 'none';
    setLobbyTab(live && R.mode === 'friend' ? 'solo' : defaultTab);
    $r('rankedLobby').classList.add('show');
  }

  async function rkStart() {
    const btn = $r('btnRkEnter');
    btn.disabled = true; btn.textContent = '상대 찾는 중…';
    let opp = null;
    try { opp = await Promise.race([fetchGhostOpponent(rk.pts), new Promise(r => setTimeout(() => r(null), 2500))]); } catch (e) {}
    btn.disabled = false; btn.textContent = RK_FISH_SEC <= 60 ? '입장 · 45초 퀵테스트' : '입장 · 4분 15초 토너먼트';
    $r('rankedLobby').classList.remove('show');
    if (typeof window.__leaveCafeLobby === 'function' && window.__inLobby) window.__leaveCafeLobby();
    window.__castGuardUntil = performance.now() + 550;
    R.mode = 'ranked'; R.phase = 'fishing'; R.t = 0; R.ot = 0; R.catches = [];
    R.ai = opp || rkMakeAI();
    if (RK_FISH_SEC < 255 && R.ai && Array.isArray(R.ai.plan)) {
      const ratio = RK_FISH_SEC / 255;
      R.ai.plan.forEach((p) => { p.t = Math.max(3, Number((p.t * ratio).toFixed(1))); });
    }
    R.last = performance.now();
    $r('rkAiName').textContent = R.ai.name; $r('rkMe').textContent = '0'; $r('rkAi').textContent = '0';
    rkBar.classList.add('show'); rkBar.classList.remove('ot'); document.body.classList.add('rk-live');
    rkBanner(R.ai.isGhost ? '👻 유저 고스트 매칭' : '⚔ 랭킹전 시작', `${R.ai.name} (${R.ai.styleLabel})와 ${fmtT(RK_FISH_SEC)} 실력 대결`, 2600);
    rkSaveActive();
    rkUpdateBtn();
  }

  // ---- 방 코드 실시간 친구 대전 (Supabase Realtime Broadcast) ----
  function frLeaveRoom(silent = false) {
    if (FR.ch && sbClient) { try { sbClient.removeChannel(FR.ch); } catch (e) {} }
    FR.ch = null; FR.code = ''; FR.isHost = false; FR.peerUid = ''; FR.peerNick = '';
    $r('frCodeText').style.display = 'none';
    $r('frIdleActions').style.display = '';
    $r('frRoomActions').style.display = 'none';
    $r('frStatus').innerHTML = '방을 만들어 코드를 공유하거나,<br>친구에게 받은 4자리 코드로 입장하세요.';
    if (!silent) showToast('친구 대전 방에서 나왔어요', 1600);
  }
  function frJoinChannel(code, isHost) {
    if (!sbClient) { showToast('네트워크 연결을 확인해 주세요', 2000); return; }
    frLeaveRoom(true);
    FR.code = code; FR.isHost = isHost;
    $r('frCodeText').textContent = code;
    $r('frCodeText').style.display = '';
    $r('frIdleActions').style.display = 'none';
    $r('frRoomActions').style.display = '';
    const startBtn = $r('btnFrStart');
    startBtn.style.display = isHost ? '' : 'none';
    startBtn.disabled = true;
    startBtn.textContent = '친구 입장 대기 중…';
    $r('frStatus').innerHTML = isHost
      ? `방 코드 <b>${code}</b> 생성 완료! 친구에게 코드를 알려주세요.`
      : `방 <b>${code}</b>에 연결 중… 호스트를 기다리고 있어요.`;

    const ch = sbClient.channel('gamsung_room_' + code, { config: { broadcast: { self: false } } });
    FR.ch = ch;
    ch.on('broadcast', { event: 'hello' }, ({ payload }) => {
      if (!payload || payload.uid === myUid) return;
      FR.peerUid = payload.uid; FR.peerNick = payload.nick || '친구';
      $r('frStatus').innerHTML = `✅ <b>${FR.peerNick}</b> 입장 완료!`;
      if (FR.isHost) {
        startBtn.disabled = false;
        startBtn.textContent = `⚔ ${FR.peerNick}와 ${fmtT(RK_FISH_SEC)} 대전 시작`;
        ch.send({ type: 'broadcast', event: 'welcome', payload: { uid: myUid, nick: myNick() } });
      }
    });
    ch.on('broadcast', { event: 'welcome' }, ({ payload }) => {
      if (!payload || payload.uid === myUid) return;
      FR.peerUid = payload.uid; FR.peerNick = payload.nick || '호스트';
      $r('frStatus').innerHTML = `✅ <b>${FR.peerNick}</b>의 방에 연결됨! 호스트 시작 대기 중…`;
    });
    ch.on('broadcast', { event: 'start' }, ({ payload }) => {
      if (!payload) return;
      frBeginMatch(payload.seed, payload.hostUid === myUid ? payload.guestNick : payload.hostNick);
    });
    ch.on('broadcast', { event: 'catch' }, ({ payload }) => {
      if (!payload || payload.uid === myUid || R.mode !== 'friend') return;
      if (R.phase !== 'fishing' && R.phase !== 'overtime') return;
      R.ai.got.push(payload.item);
      $r('rkAi').textContent = String(R.ai.got.length);
      if (game.state !== 'FIGHTING' && game.state !== 'SCOOPING') {
        showToast(`🎣 ${R.ai.name} ${catchCm(payload.item).toFixed(1)}cm 낚음!`, 1800);
      }
    });
    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        ch.send({ type: 'broadcast', event: 'hello', payload: { uid: myUid, nick: myNick() } });
        if (!isHost) {
          setTimeout(() => {
            if (FR.ch === ch && !FR.peerUid) ch.send({ type: 'broadcast', event: 'hello', payload: { uid: myUid, nick: myNick() } });
          }, 1200);
        }
      }
    });
  }
  function frBeginMatch(seed, peerNick) {
    $r('rankedLobby').classList.remove('show');
    if (typeof window.__leaveCafeLobby === 'function' && window.__inLobby) window.__leaveCafeLobby();
    window.__castGuardUntil = performance.now() + 550;
    FR.seed = seed || Math.floor(Math.random() * 1e9);
    R.mode = 'friend'; R.phase = 'fishing'; R.t = 0; R.ot = 0; R.catches = [];
    R.ai = { name: peerNick || FR.peerNick || '친구', styleLabel: '실시간 친구 대전', isGhost: false, plan: [], got: [] };
    R.last = performance.now();
    $r('rkAiName').textContent = R.ai.name; $r('rkMe').textContent = '0'; $r('rkAi').textContent = '0';
    rkBar.classList.add('show'); rkBar.classList.remove('ot'); document.body.classList.add('rk-live');
    rkBanner('친구 대전 시작!', `${R.ai.name}와 ${fmtT(RK_FISH_SEC)} 실시간 낚시 대결`, 2500);
    rkUpdateBtn();
  }

  window.__isRankedFishing = () => (R.phase === 'fishing' || R.phase === 'overtime');
  window.__rankedCatch = (payload) => {
    if (R.phase !== 'fishing' && R.phase !== 'overtime') return;
    const item = (payload && typeof payload === 'object')
      ? { cm: Math.round(Number(payload.cm) * 10) / 10, t: Number(R.t.toFixed(1)), spot: payload.spot || null, theme: payload.theme || null, rod: payload.rod || null }
      : { cm: Math.round(Number(payload) * 10) / 10, t: Number(R.t.toFixed(1)) };
    R.catches.push(item);
    $r('rkMe').textContent = String(R.catches.length);
    if (R.mode === 'friend' && FR.ch) {
      FR.ch.send({ type: 'broadcast', event: 'catch', payload: { uid: myUid, nick: myNick(), item } });
    } else {
      rkSaveActive();
    }
  };

  function rkTick() {
    const now = performance.now(), dt = Math.min(1, (now - R.last) / 1000); R.last = now;
    if (R.phase !== 'fishing' && R.phase !== 'overtime') return;
    if (document.hidden || window.__arenaOpen) return;
    R.t += dt;
    if (R.mode === 'ranked' && R.ai && Array.isArray(R.ai.plan)) {
      for (const p of R.ai.plan) {
        if (!p.done && !p.warned && (p.cm >= 40 || p.bigAlert) && R.t >= p.t - 10 && R.t < p.t) {
          p.warned = true;
          if (game.state !== 'FIGHTING' && game.state !== 'SCOOPING') {
            showToast(`⚡ ${R.ai.name} ${p.cm >= 40 ? '대물' : '막판'} 입질 포착!`, 2000);
          }
        }
        if (!p.done && R.t >= p.t) {
          p.done = true; R.ai.got.push(p); $r('rkAi').textContent = String(R.ai.got.length);
          if (game.state !== 'FIGHTING' && game.state !== 'SCOOPING') showToast(`🎣 ${R.ai.name} ${p.cm.toFixed(1)}cm 낚음`, 1800);
        }
      }
      if (now - R.lastSaveAt > 5000) rkSaveActive();
    }
    const left = RK_FISH_SEC - R.t;
    const otBar = $r('rkOtBar');
    if (R.phase === 'fishing' && left <= 0) {
      if (game.state === 'FIGHTING' || game.state === 'SCOOPING' || game.state === 'BITE') {
        R.phase = 'overtime';
        R.ot = 0;
        rkBar.classList.add('ot');
        rkBar.classList.remove('ot-urgent');
      } else {
        return rkToArena();
      }
    }
    if (R.phase === 'overtime') {
      R.ot += dt;
      const otLeft = Math.max(0, RK_OVERTIME_MAX - R.ot);
      $r('rkTime').textContent = `마무리 ${fmtT(otLeft)}`;
      if (otBar) otBar.style.width = `${clamp((otLeft / RK_OVERTIME_MAX) * 100, 0, 100).toFixed(1)}%`;
      rkBar.classList.toggle('ot-urgent', otLeft <= 10);
      const activeFish = game.state === 'FIGHTING' || game.state === 'SCOOPING' || game.state === 'BITE';
      if (!activeFish || R.ot >= RK_OVERTIME_MAX) {
        rkBar.classList.remove('ot', 'ot-urgent');
        if (otBar) otBar.style.width = '0%';
        return rkToArena();
      }
    } else {
      $r('rkTime').textContent = fmtT(Math.max(0, left));
      if (otBar) otBar.style.width = '0%';
    }
    rkUpdateBtn();
  }
  setInterval(rkTick, 250);

  // ---- 투기장 하이브리드 로더 (1순위: ./arena.html · 2순위: #arenaPack 폴백) ----
  let arenaSrcdocCache = null, arenaFrame = null;
  async function loadArenaPackSrcdoc() {
    if (arenaSrcdocCache) return arenaSrcdocCache;
    const packEl = document.getElementById('arenaPack');
    if (!packEl || !packEl.textContent.trim()) return null;
    const b64 = packEl.textContent.trim();
    const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
    if (!('DecompressionStream' in window)) throw new Error('이 브라우저는 압축 해제를 지원하지 않아요');
    const ds = new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'));
    arenaSrcdocCache = await new Response(ds).text();
    return arenaSrcdocCache;
  }
  async function mountArenaIframe() {
    const layer = $r('arenaLayer');
    const frame = document.createElement('iframe');
    frame.setAttribute('allow', 'autoplay; vibrate');
    const hasPack = !!(document.getElementById('arenaPack') && document.getElementById('arenaPack').textContent.trim());
    let useExternal = !hasPack;
    if (hasPack && location.protocol.startsWith('http')) {
      try {
        const res = await fetch('./arena.html', { method: 'HEAD', cache: 'no-cache' });
        if (res.ok) useExternal = true;
      } catch (e) {}
    }
    if (useExternal) frame.src = './arena.html';
    else {
      const html = await loadArenaPackSrcdoc();
      if (!html) frame.src = './arena.html';
      else frame.srcdoc = html;
    }
    arenaFrame = frame;
    layer.appendChild(arenaFrame);
  }
  window.__openArenaV3Demo = async () => {
    $r('rankedLobby').classList.remove('show');
    if (typeof window.__leaveCafeLobby === 'function' && window.__inLobby) window.__leaveCafeLobby();
    window.__av3DemoMode = true;
    const layer = $r('arenaLayer');
    layer.classList.add('show');
    $r('arenaLoading').style.display = 'flex';
    window.__arenaOpen = true;
    try { if (audioCtx && audioCtx.state === 'running') audioCtx.suspend(); } catch (e) {}
    try { await mountArenaIframe(); } catch (e) { console.error(e); arenaStuck(); }
  };

  if ($r('btnRkDurStd') && $r('btnRkDurQuick')) {
    const setDur = (sec) => {
      RK_FISH_SEC = sec;
      $r('btnRkDurStd').classList.toggle('active', sec === 255);
      $r('btnRkDurQuick').classList.toggle('active', sec === 45);
      const enterBtn = $r('btnRkEnter');
      if (enterBtn) enterBtn.textContent = sec <= 60 ? '입장 · 45초 퀵테스트' : '입장 · 4분 15초 토너먼트';
      const tm = $r('rkTime');
      if (tm && R.phase === 'idle') tm.textContent = fmtT(sec);
    };
    $r('btnRkDurStd').addEventListener('click', () => setDur(255));
    $r('btnRkDurQuick').addEventListener('click', () => setDur(45));
  }
  if ($r('btnRkDemoV3')) {
    $r('btnRkDemoV3').addEventListener('click', () => window.__openArenaV3Demo());
  }

  async function rkToArena() {
    if (typeof window.__leaveCafeLobby === 'function' && window.__inLobby) window.__leaveCafeLobby();
    ['rankedLobby', 'menuModal', 'gearModal', 'seasonModal', 'resultModal'].forEach((mid) => {
      const el = $r(mid); if (el) el.classList.remove('show');
    });
    window.__av3DemoMode = false;
    R.phase = 'arena';
    rkSaveActive();
    rkBar.classList.remove('show'); document.body.classList.remove('rk-live'); rkUpdateBtn();
    rkBanner('공식 3부문 계측전 입장', `내 ${R.catches.length}마리 vs ${R.ai.name} ${R.ai.got.length}마리`, 1400);
    await new Promise(r => setTimeout(r, 900));
    const layer = $r('arenaLayer'); layer.classList.add('show'); $r('arenaLoading').style.display = 'flex';
    window.__arenaOpen = true;
    clearTimeout(R.arenaTimer);
    R.arenaTimer = setTimeout(() => { if (R.phase === 'arena' && $r('arenaLoading').style.display !== 'none') arenaStuck(); }, 15000);
    try { if (audioCtx && audioCtx.state === 'running') audioCtx.suspend(); } catch (e) {}
    try {
      await mountArenaIframe();
      clearTimeout(R.arenaTimer);
      R.arenaTimer = setTimeout(() => { if (R.phase === 'arena' && $r('arenaLoading').style.display !== 'none') arenaStuck(); }, 12000);
    } catch (err) { console.error(err); arenaStuck(); }
  }
  function arenaStuck() {
    const L = $r('arenaLoading');
    L.style.pointerEvents = 'auto';
    L.innerHTML = '토너먼트를 불러오지 못했어요<small>같은 폴더에 arena.html 파일이 있는지 확인하거나, 크롬·삼성 인터넷으로 열어주세요.</small><button class="primary-btn" id="btnArRetry" type="button" style="width:220px;margin-top:8px">다시 시도</button><button class="rk-ghost" id="btnArSkip" type="button" style="width:220px">건너뛰기 (포인트 변동 없음)</button>';
    $r('btnArRetry').onclick = () => { if (arenaFrame) { try { arenaFrame.src = 'about:blank'; } catch (e) {} arenaFrame.remove(); arenaFrame = null; } L.innerHTML = '토너먼트 입장 중…<small>잡은 고기로 팀을 꾸리는 중</small>'; L.style.pointerEvents = 'none'; R.phase = 'arena'; reopenArena(); };
    $r('btnArSkip').onclick = () => { L.innerHTML = '토너먼트 입장 중…<small>잡은 고기로 팀을 꾸리는 중</small>'; L.style.pointerEvents = 'none'; rkFinish({ win: false, aborted: true, reason: '투기장을 열지 못해 건너뜀' }); };
  }
  async function reopenArena() {
    try {
      await mountArenaIframe();
      clearTimeout(R.arenaTimer);
      R.arenaTimer = setTimeout(() => { if (R.phase === 'arena' && $r('arenaLoading').style.display !== 'none') arenaStuck(); }, 12000);
    } catch (err) { arenaStuck(); }
  }
  window.addEventListener('message', (e) => {
    const d = e.data; if (!d || typeof d !== 'object' || !arenaFrame || e.source !== arenaFrame.contentWindow) return;
    if (d.type === 'arenaReady') {
      clearTimeout(R.arenaTimer);
      $r('arenaLoading').style.display = 'none';
      const isDemo = !!window.__av3DemoMode;
      const myRaw = isDemo ? [49.2, 44.6, 39.8, 36.4, 33.1, 29.5, 27.2, 24.8] : R.catches.slice();
      const foeRaw = isDemo ? [46.8, 42.1, 38.5, 35.0, 31.4, 28.9, 26.3] : (R.ai && R.ai.got.length ? R.ai.got.slice() : [rkRollCm(0)]);
      foeRaw.sort((a, b) => catchCm(b) - catchCm(a));
      const isFriend = R.mode === 'friend';
      arenaFrame.contentWindow.postMessage({
        type: 'arenaStart',
        isDemo,
        my: myRaw,
        foe: foeRaw,
        myName: myNick(),
        foeName: isDemo ? '라이벌 고수 (체험)' : (R.ai ? R.ai.name : '라이벌 조사'),
        fishSprite: (typeof REAL_ASSETS !== 'undefined' && REAL_ASSETS.fish && REAL_ASSETS.fish.src) ? REAL_ASSETS.fish.src : '',
        friendMode: isFriend,
        rkPts: (typeof rk !== 'undefined' && typeof rk.pts === 'number') ? rk.pts : 0,
        rkTier: (typeof rkTierOf === 'function' && typeof rk !== 'undefined') ? (rkTierOf(rk.pts)?.name || '') : '',
        seed: isFriend ? FR.seed : null
      }, '*');
    } else if (d.type === 'arenaResult') {
      if (d.demo || window.__av3DemoMode) {
        window.__av3DemoMode = false;
        closeArena();
      } else {
        rkFinish(d);
      }
    }
  });
  function closeArena() {
    window.__arenaOpen = false;
    const layer = $r('arenaLayer'); layer.classList.remove('show');
    if (arenaFrame) {
      try { arenaFrame.src = 'about:blank'; } catch (e) {}
      arenaFrame.remove();
      arenaFrame = null;
    }
    try { if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) {}
  }
  function rkFinish(res) {
    closeArena();
    rkClearActive();
    if (R.mode === 'friend') {
      $r('rkResHead').textContent = res.aborted ? '친구 대전 중단' : (res.win ? '친구 대전 승리!' : '친구 대전 패배');
      $r('rkResHead').className = 'rk-head ' + (res.win ? 'win' : 'lose');
      $r('rkResSub').textContent = `${R.ai.name}와(과)의 실시간 친선전 · ${res.reason || ''}`;
      $r('rkResRows').innerHTML = `<div class="rk-row"><span>내 조과</span><b class="plus">${R.catches.length}마리</b></div><div class="rk-row" style="border:none"><span>${R.ai.name} 조과</span><b>${R.ai.got.length}마리</b></div>`;
      $r('rkResTier').innerHTML = `<div class="pt">친선전은 티어 포인트에 반영되지 않아요</div>`;
      $r('rankedResult').classList.add('show');
      R.phase = 'idle'; R.mode = 'ranked'; rkBar.classList.remove('show'); document.body.classList.remove('rk-live'); rkUpdateBtn();
      return;
    }
    const before = rk.pts;
    const rows = [];
    const add = (label, v) => { rows.push([label, v]); return v; };
    let d = 0;
    if (res.aborted) d += add('토너먼트 오류 (포인트 변동 없음)', 0);
    else if (res.quit) d += add(res.abandoned ? '랭킹전 이탈 (탈주 처리)' : '랭킹전 포기', -16);
    else d += add(res.win ? '토너먼트 승리' : '토너먼트 패배', res.win ? 30 : -14);

    if (!res.quit && !res.aborted) {
      const cms = R.catches.map(catchCm);
      const isWin = !!res.win;
      if (cms.length) {
        const perFish = isWin ? 2 : 1, cap = isWin ? 10 : 5;
        d += add(`조과 ${cms.length}마리${isWin ? '' : ' (패배 반감)'}`, Math.min(cap, cms.length * perFish));
      }
      const n40 = cms.filter(x => x >= 40 && x < 50).length;
      if (n40) d += add(`4짜 ${n40}마리`, n40 * (isWin ? 4 : 2));
      const n50 = cms.filter(x => x >= 50).length;
      if (n50) d += add(`5짜 대물 ${n50}마리`, n50 * (isWin ? 8 : 4));
      if ((res.combo || 0) >= 2) d += add(`전술 연계 ${res.combo}회`, 2);
      if ((res.match || 0) >= 2) d += add(`상성 우위 ${res.match}회`, 2);
      if (isWin && res.foeAlive === 0 && res.myAlive === res.myN) d += add('무손실 완승', 5);
      if (!isWin && d > 0) {
        rows.push(['패배 시 최대 0점 상한 적용', -d]);
        d = 0;
      }
    }
    rk.pts = Math.max(0, rk.pts + d);
    if (!res.aborted) { rk.games++; if (res.win) rk.w++; else rk.l++; }
    rk.best = Math.max(rk.best || 0, rk.pts);
    rkSave();
    if (!res.quit && !res.aborted) { sbSyncPlayerAndGhost(); cloudSaveNow(false); }
    const newRewards = syncRankedRewards();
    const tb = tierIdx(before), ta = tierIdx(rk.pts);
    $r('rkResHead').textContent = res.aborted ? '랭킹전 중단' : (res.win ? '승리!' : '패배');
    $r('rkResHead').className = 'rk-head ' + (res.win ? 'win' : 'lose');
    $r('rkResSub').textContent = `${R.ai && R.ai.isGhost ? '👻 ' + R.ai.name + ' 고스트 · ' : ''}${res.reason || ''}`;
    $r('rkResRows').innerHTML = rows.map(([l, v]) => `<div class="rk-row"><span>${l}</span><b class="${v >= 0 ? 'plus' : 'minus'}">${v >= 0 ? '+' : ''}${v}</b></div>`).join('')
      + `<div class="rk-row" style="border:none"><span><b>합계</b></span><b class="${d >= 0 ? 'plus' : 'minus'}">${d >= 0 ? '+' : ''}${d}</b></div>`;
    const rewardHtml = newRewards.length ? `<div class="pt" style="color:#5eead4;font-size:12px;margin-top:6px">🎁 해금: ${newRewards.join(', ')}</div>` : '';
    $r('rkResTier').innerHTML = tierHtml(rk.pts, rk.pts - before)
      + (ta > tb ? `<div class="pt" style="color:#fde68a;font-size:14px;margin-top:6px">🎉 ${RK_TIERS[ta].n} 승급!</div>` : (ta < tb ? `<div class="pt" style="color:#f87171;margin-top:6px">${RK_TIERS[ta].n}(으)로 강등</div>` : ''))
      + rewardHtml;
    $r('rankedResult').classList.add('show');
    R.phase = 'idle'; rkBar.classList.remove('show'); document.body.classList.remove('rk-live'); rkUpdateBtn();
    if (res.win) { try { vibrate([60, 40, 60, 40, 180], 5, 0); } catch (e) {} }
  }

  // 재접속 시 미완료 랭킹전 복구 또는 이탈(탈주) 처리
  (function restoreActiveRanked() {
    try {
      const saved = JSON.parse(localStorage.getItem(RK_ACTIVE_KEY) || 'null');
      if (!saved || !saved.phase || saved.phase === 'idle') return;
      const elapsed = Math.max(0, (Date.now() - (saved.savedAt || Date.now())) / 1000);
      if (saved.phase === 'fishing' && (saved.t + elapsed) < RK_FISH_SEC - 5) {
        R.mode = 'ranked'; R.phase = 'fishing'; R.t = saved.t + elapsed; R.ot = 0;
        R.catches = Array.isArray(saved.catches) ? saved.catches : [];
        R.ai = saved.ai || rkMakeAI();
        R.last = performance.now();
        for (const p of R.ai.plan) { if (!p.done && R.t >= p.t) { p.done = true; R.ai.got.push(p); } }
        $r('rkAiName').textContent = R.ai.name; $r('rkMe').textContent = String(R.catches.length); $r('rkAi').textContent = String(R.ai.got.length);
        rkBar.classList.add('show'); document.body.classList.add('rk-live');
        rkUpdateBtn();
        setTimeout(() => rkBanner('⚔ 랭킹전 이어하기', `남은 시간 ${fmtT(Math.max(0, RK_FISH_SEC - R.t))} · 내 조과 ${R.catches.length}마리`, 2600), 600);
      } else {
        rkClearActive();
        setTimeout(() => rkFinish({ win: false, quit: true, abandoned: true, reason: '이전 랭킹전을 완료하지 않고 이탈했어요' }), 800);
      }
    } catch (e) { rkClearActive(); }
  })();

  syncRankedRewards();
  rkBtn.addEventListener('click', (e) => { e.stopPropagation(); if (R.phase === 'arena') return; openLobby('solo'); });
  $r('tabRkSolo').addEventListener('click', () => setLobbyTab('solo'));
  $r('tabRkFriend').addEventListener('click', () => setLobbyTab('friend'));
  $r('btnRkClose').addEventListener('click', () => $r('rankedLobby').classList.remove('show'));
  $r('btnRkEnter').addEventListener('click', rkStart);
  $r('btnRkQuit').addEventListener('click', () => { $r('rankedLobby').classList.remove('show'); rkFinish({ win: false, quit: true, reason: '중간에 포기했어요' }); });
  $r('btnRkBack').addEventListener('click', (e) => {
    e.stopPropagation();
    $r('rankedResult').classList.remove('show');
    if (window.__enterCafeLobby) window.__enterCafeLobby();
  });
  if ($r('btnRkAgain')) $r('btnRkAgain').addEventListener('click', (e) => {
    e.stopPropagation();
    $r('rankedResult').classList.remove('show');
    window.__castGuardUntil = performance.now() + 450;
    openLobby('solo');
  });

  $r('btnFrCreate').addEventListener('click', () => {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    frJoinChannel(code, true);
  });
  $r('btnFrJoin').addEventListener('click', () => {
    const code = ($r('frCodeInput').value || '').replace(/\D/g, '').slice(0, 4);
    if (code.length !== 4) { showToast('4자리 숫자를 입력해 주세요', 1600); return; }
    frJoinChannel(code, false);
  });
  $r('btnFrCopy').addEventListener('click', () => {
    const url = location.origin + location.pathname + '?room=' + FR.code;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(() => showToast('초대 링크가 복사되었어요!', 1800)).catch(() => showToast(`방 코드: ${FR.code}`, 2200));
    } else {
      showToast(`방 코드: ${FR.code}`, 2200);
    }
  });
  $r('btnFrLeave').addEventListener('click', () => frLeaveRoom(false));
  $r('btnFrStart').addEventListener('click', () => {
    if (!FR.ch || !FR.peerUid) return;
    const seed = Math.floor(100000 + Math.random() * 899999);
    FR.ch.send({ type: 'broadcast', event: 'start', payload: { seed, hostUid: myUid, hostNick: myNick(), guestNick: FR.peerNick } });
    frBeginMatch(seed, FR.peerNick);
  });

  // ?room=XXXX 초대 링크로 접속 시 자동으로 친구 대전 탭 열기
  try {
    const rm = new URLSearchParams(location.search).get('room');
    if (rm && /^\d{4}$/.test(rm)) {
      setTimeout(() => {
        openLobby('friend');
        $r('frCodeInput').value = rm;
        frJoinChannel(rm, false);
      }, 700);
    }
  } catch (e) {}

  rkUpdateBtn();

