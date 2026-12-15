/* ON THE LINE · js/18-lobby-sea-life.js — 원본 메인 스크립트 11489~11853줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ===== v94: 로비 전용 4K 실사 스프라이트 바다 생태 (실사 어선·안개 항적·집어등 / 실사 갈매기 3포즈 / 찰나 물고기 점프) ===== */
  (function initLobbyOceanLife() {
    const cvs = document.getElementById('lobbyLifeCanvas');
    if (!cvs) return;
    const lctx = cvs.getContext('2d');
    let lw = 0, lh = 0, dpr = 1;

    // Preload photorealistic WebP sprites
    const boatImg = new Image();
    boatImg.src = "assets/img/boat.webp";
    const gullImgs = [
      "assets/img/gull_1.webp",
      "assets/img/gull_2.webp",
      "assets/img/gull_3.webp"
    ].map(src => { const im = new Image(); im.src = src; return im; });

    function resizeLife() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = cvs.getBoundingClientRect();
      lw = Math.max(1, Math.round(rect.width || window.innerWidth));
      lh = Math.max(1, Math.round(rect.height || window.innerHeight));
      cvs.width = Math.round(lw * dpr);
      cvs.height = Math.round(lh * dpr);
      lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    window.addEventListener('resize', resizeLife);
    resizeLife();

    let boat = null;
    let nextBoatIn = 3.2;
    const gulls = [];
    let nextGullIn = 1.6;
    const jumps = [];
    const ripples = [];
    let nextJumpIn = 6.5;

    function getThemeMood() {
      const id = (typeof playerGear !== 'undefined' && playerGear.themeId) ? playerGear.themeId : 'yeosu_dawn';
      if (id === 'yeosu_night_lamp') {
        return { isNight: true, bright: 0.42, hazeCol: 'rgba(14, 24, 38, 0.48)', glint: 'rgba(210, 230, 255, 0.65)', wake: 'rgba(170, 200, 228, 0.16)', lamp: '#ffd27a' };
      }
      if (id === 'yeosu_sunset') {
        return { isNight: false, bright: 0.72, hazeCol: 'rgba(195, 130, 96, 0.22)', glint: 'rgba(255, 220, 165, 0.80)', wake: 'rgba(255, 226, 194, 0.24)', lamp: '#ffd580' };
      }
      if (id === 'yeosu_clear_day') {
        return { isNight: false, bright: 0.94, hazeCol: 'rgba(190, 214, 232, 0.18)', glint: 'rgba(255, 255, 255, 0.82)', wake: 'rgba(242, 249, 255, 0.28)', lamp: null };
      }
      if (id === 'yeosu_rough_swell') {
        return { isNight: false, bright: 0.82, hazeCol: 'rgba(150, 174, 190, 0.26)', glint: 'rgba(232, 244, 252, 0.62)', wake: 'rgba(222, 236, 246, 0.24)', lamp: null };
      }
      return { isNight: false, bright: 0.78, hazeCol: 'rgba(148, 172, 198, 0.22)', glint: 'rgba(255, 240, 220, 0.72)', wake: 'rgba(228, 238, 248, 0.22)', lamp: '#ffd990' };
    }

    function horizonPx() {
      const hr = (typeof HORIZON_RATIO === 'number' ? HORIZON_RATIO : 0.42) - 0.042;
      return lh * (1.0 - hr);
    }

    function spawnBoat(initialMid) {
      const dir = Math.random() < 0.5 ? 1 : -1;
      const depth = 0.16 + Math.random() * 0.28; // 먼 연안 해협 원근 (실사 스케일)
      const hy = horizonPx();
      const y = hy + (lh * 0.30) * depth;
      const isPort = lw < lh;
      const drawW = (isPort ? 36 : 54) + depth * (isPort ? 26 : 38);
      const startX = initialMid ? (lw * (dir > 0 ? 0.24 : 0.76)) : (dir > 0 ? -drawW - 20 : lw + drawW + 20);
      boat = {
        x: startX,
        y,
        dir,
        depth,
        drawW,
        speed: (6.5 + depth * 6.5) * (isPort ? 0.75 : 1.0),
        bobPhase: Math.random() * Math.PI * 2,
        wake: []
      };
    }

    function spawnGullGroup() {
      const count = Math.random() < 0.5 ? 2 : 1;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const hy = horizonPx();
      const isPort = lw < lh;
      const baseY = hy * (0.50 + Math.random() * 0.42);
      for (let i = 0; i < count; i++) {
        const depth = 0.25 + Math.random() * 0.55;
        gulls.push({
          x: (dir > 0 ? -36 - i * 44 : lw + 36 + i * 44),
          y: baseY + (Math.random() - 0.5) * 36,
          dir,
          depth,
          vx: (18 + depth * 14) * dir * (isPort ? 0.78 : 1.0),
          vyBase: (Math.random() - 0.5) * 2.8,
          size: (isPort ? 16 : 22) + depth * (isPort ? 12 : 16),
          flapT: Math.random() * 6,
          glideTimer: 2.0 + Math.random() * 3.5,
          gliding: Math.random() < 0.72,
          swayPhase: Math.random() * Math.PI * 2
        });
      }
    }

    function spawnFishJump() {
      const hy = horizonPx();
      const depth = 0.26 + Math.random() * 0.42;
      const x = lw * (0.22 + Math.random() * 0.56);
      const y = hy + (lh * 0.30) * depth;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const scale = 0.45 + depth * 0.55;
      jumps.push({
        x, y, dir, scale,
        t: 0,
        dur: 0.44 + Math.random() * 0.14,
        arcW: (14 + Math.random() * 10) * scale,
        arcH: (10 + Math.random() * 8) * scale,
        splashedOut: false,
        splashedIn: false
      });
    }

    function addRipple(x, y, scale, withSplash) {
      ripples.push({
        x, y, scale,
        t: 0,
        dur: 2.6 + Math.random() * 0.8,
        drops: withSplash ? Array.from({ length: 5 }, () => ({
          vx: (Math.random() - 0.5) * 20 * scale,
          vy: -(12 + Math.random() * 16) * scale,
          sz: (0.75 + Math.random() * 0.9) * scale
        })) : []
      });
    }

    function drawBoat(b, dt, mood) {
      b.x += b.dir * b.speed * dt;
      b.bobPhase += dt * 1.5;
      const bobY = Math.sin(b.bobPhase) * 0.75;
      const tilt = Math.cos(b.bobPhase * 0.8) * 0.015;
      const drawH = boatImg.naturalWidth ? (b.drawW * boatImg.naturalHeight / boatImg.naturalWidth) : (b.drawW * 0.44);
      const waterY = b.y + bobY;
      const sternX = b.x - b.dir * (b.drawW * 0.44);

      if (b.wake.length === 0 || Math.hypot(sternX - b.wake[b.wake.length - 1].x, waterY - b.wake[b.wake.length - 1].y) > 3.2) {
        b.wake.push({ x: sternX, y: waterY + 0.5, age: 0, j: (Math.random() - 0.5) * 1.2 });
        if (b.wake.length > 52) b.wake.shift();
      }
      for (const wp of b.wake) wp.age += dt;

      // Soft atmospheric misty foam wake (no cartoon straight lines)
      if (b.wake.length > 2) {
        lctx.save();
        for (let i = 0; i < b.wake.length; i++) {
          const wp = b.wake[i];
          const life = Math.max(0, 1 - wp.age / 9.0);
          if (life <= 0.01) continue;
          const spread = (1 - life) * (b.drawW * 0.14) + 1.2;
          const radX = (2.2 + (1 - life) * 5.2) * (0.7 + b.depth * 0.5);
          const radY = Math.max(0.7, radX * 0.22);
          lctx.fillStyle = mood.wake;
          lctx.globalAlpha = life * life * 0.52;
          lctx.beginPath();
          lctx.ellipse(wp.x, wp.y + wp.j * 0.4, radX, radY, 0, 0, Math.PI * 2);
          lctx.fill();
          lctx.globalAlpha = life * life * 0.28;
          lctx.beginPath();
          lctx.ellipse(wp.x, wp.y + spread * 0.36, radX * 0.85, radY * 0.7, 0, 0, Math.PI * 2);
          lctx.fill();
        }
        lctx.restore();
      }

      if (!boatImg.complete || !boatImg.naturalWidth) return;

      lctx.save();
      lctx.translate(b.x, waterY);
      lctx.rotate(tilt);
      lctx.scale(b.dir, 1);

      // Subtle atmospheric perspective (distant boats slightly softer & blended with sea air)
      const atmAlpha = 0.72 + b.depth * 0.24;

      // Water reflection under hull
      lctx.save();
      lctx.scale(1, -0.34);
      lctx.globalAlpha = 0.18 * atmAlpha;
      lctx.filter = `brightness(${mood.bright * 0.85}) blur(1px)`;
      lctx.drawImage(boatImg, -b.drawW * 0.5, -drawH * 0.92, b.drawW, drawH);
      lctx.restore();

      // Main photorealistic boat sprite
      lctx.globalAlpha = atmAlpha;
      lctx.filter = `brightness(${mood.bright}) contrast(0.94) saturate(${mood.isNight ? 0.65 : 0.86})`;
      lctx.drawImage(boatImg, -b.drawW * 0.5, -drawH * 0.92, b.drawW, drawH);
      lctx.filter = 'none';

      // Warm overhead fishing lamps (집어등) on the real lamp rack during night/dawn/sunset
      if (mood.lamp) {
        const lampAlpha = mood.isNight ? 0.92 : 0.36;
        const lampXs = [0.06, 0.14, 0.22];
        for (const lx of lampXs) {
          const px = b.drawW * lx;
          const py = -drawH * 0.60;
          const gr = lctx.createRadialGradient(px, py, 0.4, px, py, b.drawW * 0.14);
          gr.addColorStop(0, `rgba(255, 236, 178, ${lampAlpha})`);
          gr.addColorStop(1, 'rgba(255, 210, 120, 0)');
          lctx.fillStyle = gr;
          lctx.beginPath();
          lctx.arc(px, py, b.drawW * 0.14, 0, Math.PI * 2);
          lctx.fill();
        }
        if (mood.isNight) {
          const wg = lctx.createLinearGradient(b.drawW * 0.12, 1, b.drawW * 0.12, b.drawW * 0.42);
          wg.addColorStop(0, 'rgba(255, 224, 150, 0.36)');
          wg.addColorStop(1, 'rgba(255, 224, 150, 0)');
          lctx.fillStyle = wg;
          lctx.fillRect(b.drawW * 0.04, 1, b.drawW * 0.18, b.drawW * 0.40);
        }
      }
      lctx.restore();
    }

    function drawGull(g, dt, mood) {
      g.x += g.vx * dt;
      g.swayPhase += dt * 0.85;
      g.y += (g.vyBase + Math.sin(g.swayPhase) * 2.6) * dt;
      g.glideTimer -= dt;
      if (g.glideTimer <= 0) {
        g.gliding = !g.gliding;
        g.glideTimer = g.gliding ? (2.6 + Math.random() * 3.4) : (0.95 + Math.random() * 0.9);
      }
      let poseIdx = 0; // 0 = soaring glide
      if (!g.gliding) {
        g.flapT += dt * 5.2;
        const cyc = Math.floor(g.flapT) % 4;
        poseIdx = cyc === 1 ? 1 : (cyc === 3 ? 2 : 0);
      }
      const im = gullImgs[poseIdx];
      if (!im || !im.complete || !im.naturalWidth) return;

      lctx.save();
      lctx.translate(g.x, g.y);
      lctx.scale(g.dir > 0 ? 1 : -1, 1);
      lctx.globalAlpha = 0.56 + g.depth * 0.34;
      lctx.filter = `brightness(${mood.bright}) contrast(0.92)`;
      lctx.drawImage(im, -g.size * 0.5, -g.size * 0.5, g.size, g.size);
      lctx.filter = 'none';
      lctx.restore();
    }

    function drawJump(j, dt, mood) {
      j.t += dt;
      const p = Math.min(1, j.t / j.dur);
      if (!j.splashedOut && p > 0.05) {
        j.splashedOut = true;
        addRipple(j.x, j.y, j.scale * 0.65, false);
      }
      if (!j.splashedIn && p >= 0.94) {
        j.splashedIn = true;
        addRipple(j.x + j.dir * j.arcW, j.y, j.scale * 0.95, true);
      }
      // Subtle photorealistic silver glint arc (no cartoon silhouette)
      const fx = j.x + j.dir * j.arcW * p;
      const fy = j.y - Math.sin(p * Math.PI) * j.arcH;
      const angle = Math.atan2(-Math.cos(p * Math.PI) * j.arcH * Math.PI, j.dir * j.arcW);
      const flash = Math.sin(p * Math.PI);

      lctx.save();
      lctx.translate(fx, fy);
      lctx.rotate(angle);
      lctx.globalAlpha = flash * flash * 0.85;
      const gr = lctx.createRadialGradient(0, 0, 0.2, 0, 0, 4.2 * j.scale);
      gr.addColorStop(0, mood.glint);
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = gr;
      lctx.scale(2.2, 0.65);
      lctx.beginPath();
      lctx.arc(0, 0, 3.2 * j.scale, 0, Math.PI * 2);
      lctx.fill();
      lctx.restore();
    }

    function drawRipple(rp, dt, mood) {
      rp.t += dt;
      const p = rp.t / rp.dur;
      if (p >= 1) return false;
      lctx.save();
      for (let k = 0; k < 2; k++) {
        const kp = p - k * 0.16;
        if (kp <= 0 || kp >= 1) continue;
        const alpha = (1 - kp) * (1 - kp) * 0.36;
        const rx = (4 + kp * 26) * rp.scale;
        const ry = rx * 0.22;
        lctx.strokeStyle = mood.glint;
        lctx.globalAlpha = alpha;
        lctx.lineWidth = Math.max(0.5, (1.0 - kp * 0.65) * rp.scale);
        lctx.beginPath();
        lctx.ellipse(rp.x, rp.y, rx, ry, 0, 0, Math.PI * 2);
        lctx.stroke();
      }
      if (rp.drops.length && rp.t < 0.40) {
        const dp = rp.t / 0.40;
        lctx.fillStyle = mood.glint;
        lctx.globalAlpha = (1 - dp) * 0.72;
        for (const d of rp.drops) {
          const dx = rp.x + d.vx * rp.t;
          const dy = rp.y + d.vy * rp.t + 0.5 * 85 * rp.scale * rp.t * rp.t;
          if (dy <= rp.y + 1.5) {
            lctx.beginPath();
            lctx.arc(dx, dy, d.sz * (1 - dp * 0.5), 0, Math.PI * 2);
            lctx.fill();
          }
        }
      }
      lctx.restore();
      return true;
    }

    let lastTs = performance.now();
    function tick(now) {
      requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      if (document.hidden || window.__arenaOpen || !window.__inLobby) return;
      if (lw < 10 || lh < 10) resizeLife();

      lctx.clearRect(0, 0, lw, lh);
      const mood = getThemeMood();

      if (!boat) {
        nextBoatIn -= dt;
        if (nextBoatIn <= 0) {
          spawnBoat(Math.random() < 0.28);
          nextBoatIn = 42 + Math.random() * 34;
        }
      } else {
        drawBoat(boat, dt, mood);
        if ((boat.dir > 0 && boat.x > lw + 120) || (boat.dir < 0 && boat.x < -120)) boat = null;
      }

      nextJumpIn -= dt;
      if (nextJumpIn <= 0) {
        spawnFishJump();
        nextJumpIn = 18 + Math.random() * 18;
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        if (!drawRipple(ripples[i], dt, mood)) ripples.splice(i, 1);
      }
      for (let i = jumps.length - 1; i >= 0; i--) {
        drawJump(jumps[i], dt, mood);
        if (jumps[i].t >= jumps[i].dur) jumps.splice(i, 1);
      }

      nextGullIn -= dt;
      if (nextGullIn <= 0) {
        spawnGullGroup();
        nextGullIn = 14 + Math.random() * 16;
      }
      for (let i = gulls.length - 1; i >= 0; i--) {
        drawGull(gulls[i], dt, mood);
        if ((gulls[i].dir > 0 && gulls[i].x > lw + 70) || (gulls[i].dir < 0 && gulls[i].x < -70)) gulls.splice(i, 1);
      }
    }
    requestAnimationFrame(tick);
  })();

