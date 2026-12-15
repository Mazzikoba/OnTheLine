/* ON THE LINE · js/25-dev-mode.js — 접속 기록(텔레메트리) + 숨은 개발자 모드.
   - 게임을 열면 Supabase에 접속 기록 1개를 만들고 1분마다 '플레이 중'과 최신 상태를 갱신
   - 시스템 설정 제목을 7번 연속 탭 → 비밀번호 → 접속자·플레이량·성장 확인 (비밀번호는 서버에서만 확인)
   서버 준비: dev_tracking.sql 을 Supabase SQL Editor에서 한 번 실행 */
'use strict';
(function () {
  const BEAT_MS = 60 * 1000;
  const DEVICE_KEY = 'otl_device_id';
  const ONLINE_SEC = 150;

  const sb = () => (typeof sbClient !== 'undefined' && sbClient) ? sbClient : null;
  const $ = (id) => document.getElementById(id);

  function deviceId() {
    try {
      let d = localStorage.getItem(DEVICE_KEY);
      if (!d) {
        d = 'd_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
        localStorage.setItem(DEVICE_KEY, d);
      }
      return d;
    } catch (_) { return 'd_unknown'; }
  }
  function uaShort() {
    const u = navigator.userAgent || '';
    const os = /iPhone|iPad/.test(u) ? 'iOS' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Win' : 'etc';
    const br = /SamsungBrowser/.test(u) ? 'Samsung' : /CriOS|Chrome/.test(u) ? 'Chrome' : /Safari/.test(u) ? 'Safari' : /Firefox/.test(u) ? 'Firefox' : 'etc';
    return `${os} · ${br} · ${screen.width}x${screen.height}`;
  }

  /* ---------- 이번 접속 중 플레이량 ---------- */
  const sess = { free: 0, caught: 0, lost: 0, playSec: 0 };
  let lastTick = performance.now();
  setInterval(() => {
    const now = performance.now();
    if (document.visibilityState === 'visible') sess.playSec += Math.min(5, (now - lastTick) / 1000);
    lastTick = now;
  }, 1000);

  // 판 수·조과·놓침: 기존 함수를 감싸서 셈 (게임 동작은 그대로)
  if (typeof saveCreelRecord === 'function') {
    const orig = saveCreelRecord;
    saveCreelRecord = function () { sess.caught++; return orig.apply(this, arguments); };
  }
  if (typeof failFight === 'function') {
    const orig = failFight;
    failFight = function () { sess.lost++; return orig.apply(this, arguments); };
  }
  const freeBtn = $('btnCafeGoFree');
  if (freeBtn) freeBtn.addEventListener('click', () => { sess.free++; });

  function snapshot() {
    const g = (window.RPG_GEAR && window.RPG_GEAR.getState) ? window.RPG_GEAR.getState() : null;
    const r = (typeof rk !== 'undefined' && rk) ? rk : {};
    const creel = (typeof creelRecords !== 'undefined' && Array.isArray(creelRecords)) ? creelRecords : [];
    const sp = (typeof seasonProfile !== 'undefined') ? seasonProfile : {};
    const gear = {};
    if (g && g.equipped) Object.keys(g.equipped).forEach(k => { gear[k] = (g.equipped[k] && g.equipped[k].tier) || 'common'; });
    return {
      tier: window.__getMyTierName ? window.__getMyTierName() : '',
      rk: { pts: r.pts || 0, games: r.games || 0, w: r.w || 0, l: r.l || 0 },
      cr: g ? (g.cr || 0) : 0,
      opened: g && g.stats ? (g.stats.opened || 0) : 0,
      bestCm: Math.max(Number(sp.maxSize || 0), creel.reduce((m, c) => Math.max(m, Number(c && c.size || 0)), 0)),
      creel: creel.length,
      gear,
      vis: snapVis,   // visible / hidden(앱 내림) / closed(창 닫음)
      sess: { free: sess.free, caught: sess.caught, lost: sess.lost, playSec: Math.round(sess.playSec) }
    };
  }
  const myNick = () => ((typeof seasonProfile !== 'undefined' && seasonProfile.nick) || '').slice(0, 32);
  const myAccount = () => ((typeof authState !== 'undefined' && authState && authState.username) || '');

  let snapVis = 'visible';
  /* ---------- 접속 기록 전송 ---------- */
  let sid = null, stoken = null, starting = false;
  async function startSession() {
    const c = sb();
    if (!c || sid || starting) return;
    starting = true;
    try {
      const { data, error } = await c.rpc('session_start', {
        p_device: deviceId(), p_account: myAccount(), p_nick: myNick(), p_ua: uaShort(), p_snap: snapshot()
      });
      if (!error && data && data[0]) { sid = data[0].id; stoken = data[0].token; }
    } catch (_) {}
    starting = false;
  }
  async function beat() {
    const c = sb();
    if (!c) return;
    if (!sid) { startSession(); return; }
    try { await c.rpc('session_beat', { p_id: sid, p_token: stoken, p_nick: myNick(), p_snap: snapshot() }); } catch (_) {}
  }
  setTimeout(startSession, 4000);
  setInterval(() => { if (document.visibilityState === 'visible') beat(); }, BEAT_MS);
  // 앱을 내리면 '자리 비움', 창을 닫으면 '나감'으로 바로 기록, 다시 열면 즉시 '접속 중'
  document.addEventListener('visibilitychange', () => {
    snapVis = document.visibilityState === 'hidden' ? 'hidden' : 'visible';
    beat();
  });
  window.addEventListener('pagehide', () => { snapVis = 'closed'; beat(); });

  /* ---------- 숨은 진입: 시스템 설정 '제목' 글자 7번 탭 (제목과 ✕ 사이 빈 곳 7번은 프리뷰 컨트롤) ---------- */
  // 탭 사이 간격이 2.5초를 넘지 않으면 연속으로 셈
  let tapCnt = 0, tapLast = 0;
  const title = $('sysSettingsTitle');
  if (title) title.addEventListener('click', () => {
    const now = Date.now();
    tapCnt = (now - tapLast < 2500) ? tapCnt + 1 : 1;
    tapLast = now;
    if (tapCnt >= 7) { tapCnt = 0; askPassword(); }
  });

  /* ---------- 화면 ---------- */
  const css = `
  .otl-dev-bg{position:fixed;inset:0;z-index:9000;background:rgba(3,7,15,.82);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;font-family:inherit}
  .otl-dev-card{width:min(94vw,520px);max-height:90vh;display:flex;flex-direction:column;background:linear-gradient(180deg,#0f1b2d,#0a1320);border:1px solid rgba(148,163,184,.25);border-radius:18px;color:#e2e8f0;box-shadow:0 20px 60px rgba(0,0,0,.6)}
  .otl-dev-head{display:flex;align-items:center;gap:8px;padding:14px 16px 10px;border-bottom:1px solid rgba(148,163,184,.15)}
  .otl-dev-head b{font-size:17px;flex:1}
  .otl-dev-btn{background:#1e293b;border:1px solid rgba(148,163,184,.3);color:#e2e8f0;border-radius:10px;padding:7px 11px;font-size:13px;font-weight:700}
  .otl-dev-btn.pri{background:#2563eb;border-color:#3b82f6}
  .otl-dev-sum{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:10px 12px}
  .otl-dev-chip{background:#111c2e;border:1px solid rgba(148,163,184,.15);border-radius:10px;padding:7px 6px;text-align:center}
  .otl-dev-chip i{display:block;font-style:normal;font-size:10.5px;color:#94a3b8}
  .otl-dev-chip span{font-size:16px;font-weight:800}
  .otl-dev-tabs{display:flex;gap:6px;padding:0 12px 8px}
  .otl-dev-tabs button{flex:1}
  .otl-dev-tabs button.on{background:#1d4ed8;border-color:#3b82f6}
  .otl-dev-list{overflow:auto;padding:0 12px 14px;-webkit-overflow-scrolling:touch}
  .otl-dev-row{background:#0f1a2b;border:1px solid rgba(148,163,184,.14);border-radius:12px;padding:9px 11px;margin-top:7px;font-size:12.5px;line-height:1.55}
  .otl-dev-row .t{display:flex;justify-content:space-between;gap:8px;font-size:14px;font-weight:800}
  .otl-dev-row .m{color:#94a3b8}
  .otl-dev-row .g{color:#86efac}
  .otl-dev-row .n{color:#fca5a5}
  .otl-dev-dot{display:inline-block;width:8px;height:8px;border-radius:50%;background:#22c55e;box-shadow:0 0 8px #22c55e;margin-right:5px;vertical-align:1px}
  .otl-dev-pw{display:flex;flex-direction:column;gap:10px;padding:18px 16px}
  .otl-dev-pw input{background:#0b1322;border:1px solid rgba(148,163,184,.35);border-radius:10px;color:#fff;font-size:22px;letter-spacing:8px;text-align:center;padding:10px}
  .otl-dev-msg{font-size:12.5px;color:#fca5a5;min-height:16px;text-align:center}
  .otl-dev-spark{width:100%;height:46px;display:block;margin-top:6px}`;
  function ensureCss() {
    if ($('otlDevCss')) return;
    const st = document.createElement('style'); st.id = 'otlDevCss'; st.textContent = css; document.head.appendChild(st);
  }
  function overlay(inner) {
    ensureCss();
    closeDev();
    const bg = document.createElement('div');
    bg.className = 'otl-dev-bg'; bg.id = 'otlDevBg';
    bg.innerHTML = `<div class="otl-dev-card">${inner}</div>`;
    bg.addEventListener('click', (e) => { if (e.target === bg) closeDev(); });
    document.body.appendChild(bg);
    return bg;
  }
  function closeDev() { const b = $('otlDevBg'); if (b) b.remove(); }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let devPass = '';
  function askPassword() {
    const bg = overlay(`
      <div class="otl-dev-head"><b>개발자 모드</b><button class="otl-dev-btn" data-x>닫기</button></div>
      <div class="otl-dev-pw">
        <input type="password" inputmode="numeric" autocomplete="off" maxlength="12" placeholder="••••" id="otlDevPw">
        <div class="otl-dev-msg" id="otlDevMsg"></div>
        <button class="otl-dev-btn pri" id="otlDevGo">확인</button>
      </div>`);
    bg.querySelector('[data-x]').onclick = closeDev;
    const inp = $('otlDevPw');
    setTimeout(() => inp && inp.focus(), 50);
    const go = async () => {
      const msg = $('otlDevMsg');
      msg.style.color = '#94a3b8'; msg.textContent = '확인 중…';
      const res = await api.fetchRows(inp.value, 30);
      if (res.ok) { devPass = inp.value; render(res); return; }
      msg.style.color = '#fca5a5';
      msg.textContent = res.reason === 'locked' ? '여러 번 틀려서 10분 동안 잠겼어요'
        : res.reason === 'denied' ? '비밀번호가 맞지 않아요'
        : res.reason === 'noserver' ? '서버에 연결할 수 없어요 (접속 기록 SQL 실행 여부 확인)'
        : '불러오기 실패: ' + res.reason;
    };
    $('otlDevGo').onclick = go;
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  }

  const api = {
    async fetchRows(pass, days) {
      const c = sb();
      if (!c) return { ok: false, reason: 'noserver' };
      try {
        const { data, error } = await c.rpc('dev_sessions', { p_pass: pass, p_days: days || 30 });
        if (error) return { ok: false, reason: error.code === 'PGRST202' ? 'noserver' : (error.message || 'error') };
        return data || { ok: false, reason: 'empty' };
      } catch (e) { return { ok: false, reason: String(e && e.message || e) }; }
    }
  };

  /* ---------- 데이터 가공 ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const fmtTime = (d) => `${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const fmtDur = (sec) => sec < 60 ? `${Math.max(0, Math.round(sec))}초` : sec < 3600 ? `${Math.round(sec / 60)}분` : `${Math.floor(sec / 3600)}시간 ${Math.round((sec % 3600) / 60)}분`;
  const num = (v) => Number(v || 0);
  const sign = (v, unit) => { const n = Math.round(v * 10) / 10; return (n > 0 ? '+' : '') + n.toLocaleString() + (unit || ''); };

  function enrich(rows, serverNow) {
    const now = serverNow ? new Date(serverNow).getTime() : Date.now();
    return rows.map(r => {
      const st = new Date(r.started_at), ls = new Date(r.last_seen);
      const a = r.start_snap || {}, b = r.last_snap || {};
      const s = b.sess || {};
      return {
        raw: r, st, ls,
        key: r.account ? 'a:' + r.account : 'd:' + r.device_id,
        nick: r.nick || '(이름 없음)',
        // 접속 중 = 마지막 신호가 2.5분 안 + 앱을 내리거나 닫지 않은 상태
        online: (now - ls.getTime()) / 1000 < ONLINE_SEC && !(b.vis === 'hidden' || b.vis === 'closed'),
        dur: Math.max(num(s.playSec), (ls - st) / 1000),
        free: num(s.free), ranked: num(b.rk && b.rk.games) - num(a.rk && a.rk.games),
        caught: num(s.caught), lost: num(s.lost),
        dPts: num(b.rk && b.rk.pts) - num(a.rk && a.rk.pts),
        dCr: num(b.cr) - num(a.cr),
        dBox: num(b.opened) - num(a.opened),
        best: num(b.bestCm), bestUp: num(b.bestCm) - num(a.bestCm),
        tier: b.tier || a.tier || '', pts: num(b.rk && b.rk.pts), ua: r.ua || ''
      };
    });
  }

  let view = 'sessions', lastRes = null;
  function render(res) {
    lastRes = res;
    const list = enrich(res.rows || [], res.now);
    const dayAgo = Date.now() - 86400000;
    // 같은 사람이 새로고침해서 기록이 2개여도 1명으로 셈
    const online = new Set(list.filter(x => x.online).map(x => x.key)).size;
    const lobby = Array.isArray(window.__lobbyPresence) ? window.__lobbyPresence.length : null;
    const today = new Set(list.filter(x => x.ls.getTime() > dayAgo).map(x => x.key)).size;
    const players = new Set(list.map(x => x.key)).size;
    const totalSec = list.reduce((s, x) => s + x.dur, 0);
    const bg = overlay(`
      <div class="otl-dev-head"><b>개발자 모드 · 최근 30일</b>
        <button class="otl-dev-btn" data-r>새로고침</button><button class="otl-dev-btn" data-x>닫기</button></div>
      <div class="otl-dev-sum">
        <div class="otl-dev-chip"><i>지금 접속</i><span style="color:#4ade80">${online}</span>${lobby != null ? `<i style="margin-top:2px">라운지 실시간 ${lobby}</i>` : ''}</div>
        <div class="otl-dev-chip"><i>24시간 접속자</i><span>${today}</span></div>
        <div class="otl-dev-chip"><i>전체 플레이어</i><span>${players}</span></div>
        <div class="otl-dev-chip"><i>총 플레이</i><span style="font-size:13px">${fmtDur(totalSec)}</span></div>
      </div>
      <div class="otl-dev-tabs">
        <button class="otl-dev-btn ${view === 'sessions' ? 'on' : ''}" data-v="sessions">접속 기록</button>
        <button class="otl-dev-btn ${view === 'players' ? 'on' : ''}" data-v="players">플레이어 성장</button>
      </div>
      <div class="otl-dev-list" id="otlDevList"></div>`);
    bg.querySelector('[data-x]').onclick = closeDev;
    bg.querySelector('[data-r]').onclick = async () => { const r = await api.fetchRows(devPass, 30); if (r.ok) render(r); };
    bg.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { view = b.dataset.v; render(lastRes); });
    const box = $('otlDevList');
    if (!list.length) { box.innerHTML = '<div class="otl-dev-row m">아직 기록이 없어요</div>'; return; }
    if (view === 'sessions') box.innerHTML = list.map(rowSession).join('');
    else renderPlayers(box, list);
  }

  function rowSession(x) {
    const end = x.online ? '<span class="otl-dev-dot"></span>접속 중' : fmtTime(x.ls);
    const growth = [
      x.dPts ? `랭크 ${sign(x.dPts, '점')}` : '',
      x.dCr ? `CR ${sign(x.dCr)}` : '',
      x.bestUp > 0 ? `최대 ${sign(x.bestUp, 'cm')}` : '',
      x.dBox ? `상자 ${x.dBox}개` : ''
    ].filter(Boolean).join(' · ');
    return `<div class="otl-dev-row">
      <div class="t"><span>${esc(x.nick)}</span><span class="m" style="font-size:12px;font-weight:600">${esc(x.tier)}</span></div>
      <div class="m">${fmtTime(x.st)} → ${end} · ${fmtDur(x.dur)}</div>
      <div>자유 ${x.free}판 · 계측전 ${Math.max(0, x.ranked)}판 · 조과 ${x.caught} · <span class="n">놓침 ${x.lost}</span></div>
      ${growth ? `<div class="g">${growth}</div>` : ''}
    </div>`;
  }

  function renderPlayers(box, list) {
    const byKey = new Map();
    list.forEach(x => { if (!byKey.has(x.key)) byKey.set(x.key, []); byKey.get(x.key).push(x); });
    const ps = [...byKey.values()].map(arr => {
      arr.sort((a, b) => a.st - b.st);
      const first = arr[0], last = arr[arr.length - 1];
      const f = first.raw.start_snap || {}, l = last.raw.last_snap || {};
      return {
        arr, nick: last.nick, online: arr.some(x => x.online), lastSeen: last.ls,
        n: arr.length, sec: arr.reduce((s, x) => s + x.dur, 0),
        caught: arr.reduce((s, x) => s + x.caught, 0), lost: arr.reduce((s, x) => s + x.lost, 0),
        games: arr.reduce((s, x) => s + x.free + Math.max(0, x.ranked), 0),
        tierFrom: f.tier || '', tierTo: l.tier || '',
        ptsFrom: num(f.rk && f.rk.pts), ptsTo: num(l.rk && l.rk.pts),
        bestFrom: num(f.bestCm), bestTo: num(l.bestCm),
        crFrom: num(f.cr), crTo: num(l.cr), ua: last.ua
      };
    }).sort((a, b) => b.lastSeen - a.lastSeen);
    box.innerHTML = ps.map((p, i) => `<div class="otl-dev-row" data-p="${i}">
      <div class="t"><span>${p.online ? '<span class="otl-dev-dot"></span>' : ''}${esc(p.nick)}</span><span class="m" style="font-size:12px;font-weight:600">${p.n}회 · ${fmtDur(p.sec)}</span></div>
      <div class="m">마지막 ${fmtTime(p.lastSeen)} · ${esc(p.ua)}</div>
      <div>${p.games}판 · 조과 ${p.caught} · <span class="n">놓침 ${p.lost}</span></div>
      <div class="g">등급 ${esc(p.tierFrom || '-')} → ${esc(p.tierTo || '-')} (${sign(p.ptsTo - p.ptsFrom, '점')}) · 최대 ${p.bestFrom}→${p.bestTo}cm · CR ${sign(p.crTo - p.crFrom)}</div>
      <canvas class="otl-dev-spark"></canvas>
    </div>`).join('');
    box.querySelectorAll('[data-p]').forEach(el => {
      const p = ps[Number(el.dataset.p)];
      drawSpark(el.querySelector('canvas'), p.arr);
    });
  }

  // 접속할 때마다의 랭크 점수(파랑)·최대 기록(초록) 변화
  function drawSpark(cv, arr) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth || 300, h = 46;
    cv.width = w * dpr; cv.height = h * dpr;
    const c = cv.getContext('2d'); c.scale(dpr, dpr);
    const pts = arr.map(x => num(x.raw.last_snap && x.raw.last_snap.rk && x.raw.last_snap.rk.pts));
    const best = arr.map(x => num(x.raw.last_snap && x.raw.last_snap.bestCm));
    const line = (vals, col) => {
      if (vals.length < 2) { c.fillStyle = col; c.beginPath(); c.arc(w / 2, h / 2, 2.5, 0, Math.PI * 2); c.fill(); return; }
      const lo = Math.min(...vals), hi = Math.max(...vals), span = Math.max(1e-6, hi - lo);
      c.strokeStyle = col; c.lineWidth = 2; c.beginPath();
      vals.forEach((v, i) => {
        const x = 6 + (w - 12) * i / (vals.length - 1), y = h - 6 - (h - 12) * (hi === lo ? 0.5 : (v - lo) / span);
        i ? c.lineTo(x, y) : c.moveTo(x, y);
      });
      c.stroke();
    };
    c.fillStyle = 'rgba(148,163,184,.08)'; c.fillRect(0, 0, w, h);
    line(best, '#4ade80'); line(pts, '#60a5fa');
    c.fillStyle = '#94a3b8'; c.font = '10px sans-serif';
    c.fillText('랭크 점수', 6, 11); c.fillStyle = '#4ade80'; c.fillText('최대 기록', 58, 11);
  }

  // 이미 인증 코드를 통과한 경우 그 코드로 서버 조회 (실패하면 비밀번호 입력 창)
  async function openWithPass(pass) {
    if (pass) {
      const res = await api.fetchRows(pass, 30);
      if (res.ok) { devPass = pass; render(res); return; }
    }
    askPassword();
  }
  window.OTL_DEV = { open: askPassword, openWithPass, render, api, snapshot };
})();
