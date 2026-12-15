/* ON THE LINE · js/20-lobby-anglers.js — 원본 메인 스크립트 12365~12894줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ============================================================================
     v15: 원거리 실사 방파제 낚시인 (헤드랜턴·대/줄 물리 일체화·8~14초 파이팅·4단계 리액션)
     ============================================================================ */
  (function initBreakwaterAnglers() {
    const cvs = document.getElementById('lobbyAnglerCanvas');
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    let W = 0, H = 0, dpr = 1;
    function resizeAnglerCanvas() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = cvs.clientWidth || window.innerWidth;
      H = cvs.clientHeight || window.innerHeight;
      cvs.width = Math.max(1, Math.round(W * dpr));
      cvs.height = Math.max(1, Math.round(H * dpr));
    }
    resizeAnglerCanvas();
    window.addEventListener('resize', resizeAnglerCanvas);

    function rollReactionLevel() {
      const r = Math.random();
      if (r < 0.25) return 0; // 무심/쿨함
      if (r < 0.55) return 1; // 잔잔한 만족/아쉬움
      if (r < 0.80) return 2; // 한 팔 세리머니 / 머리 위 탄식
      return 3;               // 대물 폴짝 환호 / 털썩 주저앉아 멘붕
    }

    function createAngler(seed, dir) {
      return {
        seed, dir,
        state: 'WAIT',
        t: 2 + seed * 4.5,
        dur: 8 + seed * 5,
        fightSeed: 0,
        reactLv: 1,
        ripples: [],
        splashes: [],
        bobberX: 0,
        bobberY: 0,
        snapKick: 0,
      };
    }

    const anglersPort = [createAngler(0.32, -1)];
    const anglersLand = [createAngler(0.18, 1), createAngler(0.76, -1)];

    function getMoodPalette() {
      const cl = document.getElementById('cafeLobby');
      const id = (cl && cl.dataset && cl.dataset.theme) ? cl.dataset.theme : ((typeof playerGear !== 'undefined' && playerGear.themeId) ? playerGear.themeId : 'yeosu_clear_day');
      if (id === 'yeosu_night_lamp') {
        return { isNight: true, body: 'rgba(11, 15, 22, 0.94)', vest: 'rgba(17, 23, 33, 0.95)', cooler: 'rgba(9, 12, 17, 0.92)', rod: 'rgba(136, 158, 184, 0.56)', line: 'rgba(192, 220, 246, 0.22)', splash: 'rgba(198, 224, 245, 0.60)', glint: '#e0f2fe', shadow: 'rgba(3, 6, 11, 0.48)', floatCol: '#6ee7b7', floatGlow: 'rgba(110, 231, 183, 0.85)' };
      }
      if (id === 'yeosu_sunset') {
        return { isNight: false, body: 'rgba(34, 24, 22, 0.88)', vest: 'rgba(56, 38, 30, 0.88)', cooler: 'rgba(168, 138, 118, 0.84)', rod: 'rgba(44, 30, 24, 0.78)', line: 'rgba(255, 228, 195, 0.25)', splash: 'rgba(255, 232, 206, 0.70)', glint: '#fff1d6', shadow: 'rgba(28, 16, 10, 0.34)', floatCol: '#ff7849', floatGlow: null };
      }
      if (id === 'yeosu_dawn') {
        return { isNight: false, body: 'rgba(24, 32, 44, 0.86)', vest: 'rgba(38, 50, 64, 0.88)', cooler: 'rgba(148, 162, 176, 0.82)', rod: 'rgba(34, 44, 58, 0.74)', line: 'rgba(218, 234, 248, 0.23)', splash: 'rgba(224, 238, 250, 0.64)', glint: '#eef6ff', shadow: 'rgba(12, 18, 28, 0.32)', floatCol: '#fb923c', floatGlow: 'rgba(251, 146, 60, 0.35)' };
      }
      if (id === 'yeosu_rough_swell') {
        return { isNight: false, body: 'rgba(26, 32, 38, 0.86)', vest: 'rgba(44, 52, 58, 0.88)', cooler: 'rgba(142, 150, 158, 0.80)', rod: 'rgba(36, 42, 48, 0.74)', line: 'rgba(212, 224, 234, 0.22)', splash: 'rgba(232, 240, 246, 0.70)', glint: '#f1f5f9', shadow: 'rgba(12, 16, 20, 0.30)', floatCol: '#f97316', floatGlow: null };
      }
      return { isNight: false, body: 'rgba(28, 34, 42, 0.86)', vest: 'rgba(42, 54, 68, 0.88)', cooler: 'rgba(192, 198, 204, 0.86)', rod: 'rgba(34, 40, 48, 0.74)', line: 'rgba(235, 244, 252, 0.25)', splash: 'rgba(245, 250, 255, 0.76)', glint: '#ffffff', shadow: 'rgba(18, 22, 28, 0.30)', floatCol: '#f97316', floatGlow: null };
    }

    function spawnRipple(a, x, y, maxR) {
      a.ripples.push({ x, y, r: 0.8, maxR, alpha: 0.58 });
    }
    function spawnSplash(a, x, y, count) {
      for (let i = 0; i < count; i++) {
        a.splashes.push({
          x: x + (Math.random() - 0.5) * 4,
          y: y + (Math.random() - 0.5) * 2,
          vx: (Math.random() - 0.5) * 14,
          vy: -(10 + Math.random() * 14),
          life: 0,
          maxLife: 0.36 + Math.random() * 0.24,
          sz: 0.8 + Math.random() * 0.9,
        });
      }
    }

    function stepAngler(a, dt, ax, ay, wx, wy, hPx) {
      a.t += dt;
      if (a.snapKick > 0) a.snapKick = Math.max(0, a.snapKick - dt * 4.2);

      for (let i = a.ripples.length - 1; i >= 0; i--) {
        const rp = a.ripples[i];
        rp.r += dt * (rp.maxR * 0.85);
        rp.alpha -= dt * 0.42;
        if (rp.alpha <= 0.01 || rp.r >= rp.maxR) a.ripples.splice(i, 1);
      }
      for (let i = a.splashes.length - 1; i >= 0; i--) {
        const sp = a.splashes[i];
        sp.life += dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vy += 42 * dt;
        if (sp.life >= sp.maxLife) a.splashes.splice(i, 1);
      }

      if (a.state === 'WAIT') {
        a.bobberX = wx;
        a.bobberY = wy;
        if (a.t >= a.dur) {
          a.state = 'BITE';
          a.t = 0;
          a.dur = 1.3;
          spawnRipple(a, wx, wy, hPx * 0.65);
        }
      } else if (a.state === 'BITE') {
        a.bobberX = wx;
        a.bobberY = wy;
        if (Math.random() < dt * 3.5) spawnRipple(a, wx, wy, hPx * 0.55);
        if (a.t >= a.dur) {
          a.state = 'FIGHT';
          a.t = 0;
          a.dur = 8.0 + Math.random() * 6.0; // 8~14초 밀당 파이팅
          a.fightSeed = Math.random() * 10;
          spawnSplash(a, wx, wy, 4);
          spawnRipple(a, wx, wy, hPx * 0.9);
        }
      } else if (a.state === 'FIGHT') {
        const prog = Math.min(1, a.t / a.dur);
        // 2~3차례 차고 나갔다 끌어오는 밀당 곡선
        const pullback = Math.sin(prog * Math.PI * 5.0) * 0.14 * (1 - prog * 0.4);
        const pullFrac = Math.max(0.02, Math.min(0.72, prog * 0.64 - pullback));
        const lateral = Math.sin(a.t * 2.9 + a.fightSeed) * hPx * 0.72;
        a.bobberX = wx + (ax - wx) * pullFrac + lateral;
        a.bobberY = wy + (ay - wy) * (pullFrac * 0.46) + Math.cos(a.t * 4.2) * 1.3;
        if (Math.random() < dt * 2.6) {
          spawnSplash(a, a.bobberX, a.bobberY, 2 + Math.floor(Math.random() * 3));
          spawnRipple(a, a.bobberX, a.bobberY, hPx * 0.80);
        }
        if (a.t >= a.dur) {
          a.reactLv = rollReactionLevel();
          if (Math.random() < 0.65) {
            a.state = 'LANDED';
            a.t = 0;
            a.dur = [2.8, 3.8, 4.4, 5.4][a.reactLv];
            spawnSplash(a, a.bobberX, a.bobberY, a.reactLv >= 2 ? 6 : 4);
          } else {
            a.state = 'ESCAPED';
            a.t = 0;
            a.dur = [2.5, 3.8, 4.6, 5.8][a.reactLv];
            a.snapKick = 1.0;
            spawnSplash(a, a.bobberX, a.bobberY, 5);
            spawnRipple(a, a.bobberX, a.bobberY, hPx * 1.1);
          }
        }
      } else if (a.state === 'LANDED' || a.state === 'ESCAPED') {
        if (a.t >= a.dur) {
          a.state = 'CAST';
          a.t = 0;
          a.dur = 1.35;
        }
      } else if (a.state === 'CAST') {
        a.bobberX = wx;
        a.bobberY = wy;
        if (a.t >= 0.78 && a.t - dt < 0.78) {
          spawnRipple(a, wx, wy, hPx * 0.72);
          spawnSplash(a, wx, wy, 2);
        }
        if (a.t >= a.dur) {
          a.state = 'WAIT';
          a.t = 0;
          a.dur = 8.0 + Math.random() * 9.0;
        }
      }
    }

    function drawAngler(a, ax, ay, wx, wy, hPx, pal, nowSec) {
      const dir = a.dir;

      // 1. Water ripples & splashes
      for (let i = 0; i < a.ripples.length; i++) {
        const rp = a.ripples[i];
        ctx.save();
        ctx.strokeStyle = pal.splash;
        ctx.globalAlpha = Math.max(0, rp.alpha * 0.65);
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      for (let i = 0; i < a.splashes.length; i++) {
        const sp = a.splashes[i];
        ctx.fillStyle = pal.splash;
        ctx.globalAlpha = Math.max(0, (1 - sp.life / sp.maxLife) * 0.85);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.sz, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 2. Contact shadow & cooler box (dark at night!)
      ctx.fillStyle = pal.shadow;
      ctx.beginPath();
      ctx.ellipse(ax, ay + 0.6, hPx * 0.34, hPx * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();

      const coolerX = ax - dir * hPx * 0.44;
      const coolerY = ay - hPx * 0.18;
      ctx.fillStyle = pal.cooler;
      ctx.fillRect(coolerX - hPx * 0.14, coolerY, hPx * 0.28, hPx * 0.19);
      ctx.fillStyle = pal.shadow;
      ctx.fillRect(coolerX - hPx * 0.14, coolerY + hPx * 0.17, hPx * 0.28, hPx * 0.05);

      // 3. Posture & 4-tier reactions
      let lean = 0;
      let crouch = 0;
      let hopY = 0;
      let armPose = 'normal'; // 'normal' | 'hip' | 'fist_up' | 'both_up' | 'head_hold'
      let rodAngle = -0.30;
      let rodBend = 0.06;
      let showLine = true;
      let lineSlack = true;
      let showBobber = false;

      if (a.state === 'WAIT') {
        lean = Math.sin(nowSec * 1.1 + a.seed * 6) * 0.04;
        rodAngle = -0.22 + Math.sin(nowSec * 1.4 + a.seed) * 0.03;
        rodBend = 0.05;
        showBobber = true;
        lineSlack = true;
      } else if (a.state === 'BITE') {
        const hook = a.t > 0.72 ? (a.t - 0.72) / 0.58 : 0;
        lean = -hook * 0.28;
        rodAngle = -0.20 - hook * 0.68;
        rodBend = 0.10 + hook * 0.48;
        showBobber = a.t < 0.65;
        lineSlack = hook < 0.3;
      } else if (a.state === 'FIGHT') {
        const pump = Math.sin(a.t * 3.1 + a.fightSeed);
        lean = -0.22 - pump * 0.11;
        rodAngle = -0.82 - pump * 0.18;
        rodBend = 0.85 + Math.sin(a.t * 7.8) * 0.12;
        lineSlack = false;
      } else if (a.state === 'LANDED') {
        showLine = false;
        if (a.t < 1.15) {
          lean = 0.20;
          rodAngle = -0.95;
          rodBend = 0.18;
        } else if (a.reactLv === 0) {
          crouch = a.t < 2.2 ? 0.38 : 0;
          lean = -0.10;
          rodAngle = -0.45;
        } else if (a.reactLv === 1) {
          if (a.t < 2.3) { crouch = 0.42; lean = -0.14; }
          else { armPose = 'hip'; lean = -0.05; }
          rodAngle = -0.42;
        } else if (a.reactLv === 2) {
          if (a.t < 2.4) { armPose = 'fist_up'; lean = -0.08; }
          else { crouch = 0.42; lean = -0.15; }
          rodAngle = -0.58;
        } else {
          // Lv.3 대물 환호! 두 팔 번쩍 + 2회 폴짝!
          if (a.t < 2.75) {
            armPose = 'both_up';
            const jumpPhase = (a.t - 1.15) * 3.8;
            hopY = Math.abs(Math.sin(jumpPhase)) * hPx * 0.28;
          } else {
            crouch = 0.44;
            lean = -0.16;
          }
          rodAngle = -0.68;
        }
      } else if (a.state === 'ESCAPED') {
        showLine = false;
        if (a.t < 0.42) {
          lean = -0.24 * (1 - a.t / 0.42);
          rodAngle = -1.35;
          rodBend = -0.14 * a.snapKick;
        } else if (a.reactLv === 0) {
          crouch = 0.22; lean = 0.08; rodAngle = -0.08;
        } else if (a.reactLv === 1) {
          lean = 0.12; rodAngle = 0.10;
        } else if (a.reactLv === 2) {
          if (a.t < 2.8) { armPose = 'head_hold'; lean = -0.12; rodAngle = -0.05; }
          else { crouch = 0.25; lean = 0.10; rodAngle = -0.08; }
        } else {
          // Lv.3 대물 털림 멘붕! 방파제에 털썩 주저앉아 머리 감싸 쥐기
          if (a.t < 3.8) {
            crouch = 0.72;
            armPose = 'head_hold';
            lean = 0.08;
            rodAngle = 0.14;
          } else {
            crouch = 0.25;
            lean = 0.06;
            rodAngle = -0.06;
          }
        }
      } else if (a.state === 'CAST') {
        const p = a.t / a.dur;
        if (p < 0.45) {
          const back = p / 0.45;
          lean = -0.18 * back;
          rodAngle = -0.4 - back * 1.15;
        } else {
          const fwd = Math.min(1, (p - 0.45) / 0.35);
          lean = -0.18 + fwd * 0.30;
          rodAngle = -1.55 + fwd * 1.32;
        }
        rodBend = 0.10;
        showLine = p > 0.78;
        showBobber = p > 0.78;
        lineSlack = true;
      }

      const baseY = ay - hopY;
      const hipY = baseY - hPx * (0.44 - crouch * 0.24);
      const shX = ax + dir * lean * hPx * 0.28;
      const shY = hipY - hPx * (0.34 - crouch * 0.08);
      const headX = shX + dir * lean * hPx * 0.08;
      const headY = shY - hPx * 0.15;

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Legs
      ctx.strokeStyle = pal.body;
      ctx.lineWidth = Math.max(1.3, hPx * 0.13);
      ctx.beginPath();
      ctx.moveTo(ax - hPx * 0.10, baseY);
      ctx.lineTo(ax - hPx * 0.03, hipY);
      ctx.lineTo(ax + hPx * 0.10, baseY);
      ctx.stroke();

      // Torso (life vest)
      ctx.strokeStyle = pal.vest;
      ctx.lineWidth = Math.max(2.1, hPx * 0.24);
      ctx.beginPath();
      ctx.moveTo(ax, hipY);
      ctx.lineTo(shX, shY);
      ctx.stroke();

      // Expressive arms for Lv.2 / Lv.3 reactions
      if (armPose === 'fist_up' || armPose === 'both_up' || armPose === 'head_hold' || armPose === 'hip') {
        ctx.strokeStyle = pal.body;
        ctx.lineWidth = Math.max(1.1, hPx * 0.105);
        ctx.beginPath();
        if (armPose === 'fist_up') {
          ctx.moveTo(shX, shY + 1);
          ctx.lineTo(shX + dir * hPx * 0.22, headY - hPx * 0.22);
        } else if (armPose === 'both_up') {
          ctx.moveTo(shX, shY + 1);
          ctx.lineTo(shX - hPx * 0.24, headY - hPx * 0.24);
          ctx.moveTo(shX, shY + 1);
          ctx.lineTo(shX + hPx * 0.24, headY - hPx * 0.24);
        } else if (armPose === 'head_hold') {
          ctx.moveTo(shX, shY + 1);
          ctx.lineTo(headX - hPx * 0.16, headY - hPx * 0.04);
          ctx.moveTo(shX, shY + 1);
          ctx.lineTo(headX + hPx * 0.16, headY - hPx * 0.04);
        } else if (armPose === 'hip') {
          ctx.moveTo(shX, shY + 1);
          ctx.lineTo(shX - dir * hPx * 0.18, hipY - hPx * 0.06);
          ctx.lineTo(ax, hipY);
        }
        ctx.stroke();
      }

      // Head + cap
      ctx.fillStyle = pal.body;
      ctx.beginPath();
      ctx.arc(headX, headY, Math.max(1.35, hPx * 0.128), 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(headX + (dir > 0 ? 0 : -hPx * 0.16), headY - hPx * 0.06, hPx * 0.16, Math.max(0.9, hPx * 0.06));

      // Night headlamp: unmistakable forehead LED dot + clean forward directional light cone
      if (pal.isNight) {
        const lx = headX + dir * hPx * 0.12;
        const ly = headY - hPx * 0.04;
        const beamLen = hPx * 3.0;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(lx + dir * beamLen, ly - hPx * 0.42);
        ctx.lineTo(lx + dir * beamLen, ly + hPx * 0.82);
        ctx.closePath();
        const beamGrad = ctx.createLinearGradient(lx, ly, lx + dir * beamLen, ly + hPx * 0.20);
        beamGrad.addColorStop(0, 'rgba(255, 250, 224, 0.58)');
        beamGrad.addColorStop(0.48, 'rgba(255, 240, 192, 0.18)');
        beamGrad.addColorStop(1, 'rgba(255, 230, 168, 0)');
        ctx.fillStyle = beamGrad;
        ctx.fill();
        // Crisp warm-white LED core + subtle halo strictly on forehead
        const halo = ctx.createRadialGradient(lx, ly, 0.4, lx, ly, 5.2);
        halo.addColorStop(0, 'rgba(255, 253, 238, 0.95)');
        halo.addColorStop(0.4, 'rgba(255, 236, 178, 0.42)');
        halo.addColorStop(1, 'rgba(255, 224, 150, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(lx, ly, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fffef2';
        ctx.beginPath();
        ctx.arc(lx, ly, 1.65, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // 5. Physically coupled Fishing Rod + Line
      const handX = shX + dir * hPx * 0.14;
      const handY = shY + hPx * 0.12;
      const rodLen = hPx * 2.15;
      const targetX = (a.state === 'FIGHT') ? a.bobberX : wx;
      const targetY = (a.state === 'FIGHT') ? a.bobberY : wy;

      // Base upper rod vector
      const buttMidX = handX + dir * Math.cos(rodAngle) * (rodLen * 0.56);
      const buttMidY = handY + Math.sin(rodAngle) * (rodLen * 0.56);
      let tipX = handX + dir * Math.cos(rodAngle) * rodLen;
      let tipY = handY + Math.sin(rodAngle) * rodLen;

      if (a.state === 'FIGHT' || (a.state === 'BITE' && !lineSlack)) {
        // Pull rod tip directly along the vector toward the fish so rod & line are 100% unified
        const dx = targetX - buttMidX;
        const dy = targetY - buttMidY;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const pullScale = rodBend * (rodLen * 0.48);
        tipX = buttMidX + (dx / dist) * pullScale + dir * Math.cos(rodAngle) * (rodLen * 0.18);
        tipY = buttMidY + (dy / dist) * pullScale + Math.sin(rodAngle) * (rodLen * 0.18);
      } else {
        tipY += rodBend * rodLen * 0.35;
      }

      ctx.strokeStyle = pal.rod;
      ctx.lineWidth = Math.max(0.75, hPx * 0.068);
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.quadraticCurveTo(buttMidX, buttMidY, tipX, tipY);
      ctx.stroke();

      // 6. Landing net & silver fish flash during LANDED
      if (a.state === 'LANDED' && a.t < 1.25) {
        const netProg = Math.min(1, a.t / 0.85);
        const netX = handX + dir * hPx * (0.95 - netProg * 0.45);
        const netY = baseY + hPx * (0.32 - netProg * 0.46);
        ctx.strokeStyle = pal.rod;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.moveTo(handX, handY + 1);
        ctx.lineTo(netX, netY);
        ctx.stroke();
        if (a.t > 0.32 && a.t < 1.20) {
          const flash = Math.sin(((a.t - 0.32) / 0.88) * Math.PI);
          ctx.save();
          ctx.fillStyle = pal.glint;
          ctx.globalAlpha = Math.max(0, flash * 0.96);
          const fishSize = a.reactLv === 3 ? 2.9 : 2.1;
          ctx.beginPath();
          ctx.ellipse(netX, netY - 0.5, fishSize, fishSize * 0.44, -0.35 * dir, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 7. Fishing line (catenary slack in WAIT vs taut straight line in FIGHT) & bobber
      if (showLine) {
        ctx.strokeStyle = pal.line;
        ctx.lineWidth = 0.52;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY);
        if (lineSlack) {
          const cx = (tipX + targetX) * 0.5;
          const cy = (tipY + targetY) * 0.5 + hPx * 0.45;
          ctx.quadraticCurveTo(cx, cy, targetX, targetY);
        } else {
          ctx.lineTo(targetX, targetY);
        }
        ctx.stroke();
      }
      if (showBobber) {
        const bobY = wy + Math.sin(nowSec * 3.1 + a.seed * 8) * 0.65;
        if (pal.floatGlow) {
          const fg = ctx.createRadialGradient(wx, bobY, 0.2, wx, bobY, 5.2);
          fg.addColorStop(0, pal.floatGlow);
          fg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(wx, bobY, 5.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = pal.floatCol;
        ctx.beginPath();
        ctx.arc(wx, bobY, 1.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    let lastTs = performance.now();
    function tick(now) {
      requestAnimationFrame(tick);
      if (document.hidden || window.__arenaOpen || !window.__inLobby) { lastTs = now; return; }
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      if (W < 10 || H < 10) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const isPort = (W / H) <= 1.0;
      const pal = getMoodPalette();
      const nowSec = now * 0.001;

      if (isPort) {
        const hPx = Math.max(9.5, Math.min(15.5, H * 0.0115));
        const ax = W * 0.606, ay = H * 0.593;
        const wx = W * 0.478, wy = H * 0.582;
        stepAngler(anglersPort[0], dt, ax, ay, wx, wy, hPx);
        drawAngler(anglersPort[0], ax, ay, wx, wy, hPx, pal, nowSec);
      } else {
        const hPx = Math.max(9.0, Math.min(14.0, H * 0.0135));
        const spots = [
          { a: anglersLand[0], ax: W * 0.514, ay: H * 0.728, wx: W * 0.576, wy: H * 0.717 },
          { a: anglersLand[1], ax: W * 0.664, ay: H * 0.731, wx: W * 0.606, wy: H * 0.715 },
        ];
        for (const s of spots) {
          stepAngler(s.a, dt, s.ax, s.ay, s.wx, s.wy, hPx);
          drawAngler(s.a, s.ax, s.ay, s.wx, s.wy, hPx, pal, nowSec);
        }
      }
    }
    requestAnimationFrame(tick);
  })();

