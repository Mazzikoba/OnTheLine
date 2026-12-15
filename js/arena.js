/* ON THE LINE · js/arena.js — 계측장 */
(() => {
  'use strict';

  /* =========================================================================
   * 1. ARENA_CONFIG
   * ========================================================================= */
  const ARENA_CONFIG = Object.freeze({
    VERSION: '5.0-CINEMA-BROADCAST',
    MAX_COMBINED_CM: 198,
    DPR_CAP: 2,
    STANDALONE_FALLBACK_MS: 450,
    SCORE_RULES: {
      count(myN, foeN) {
        const hi = Math.max(myN, foeN, 1);
        return { my: Math.round((myN / hi) * 100), foe: Math.round((foeN / hi) * 100) };
      },
      big(myCm, foeCm) {
        const calc = (cm) => cm <= 0 ? 0 : Math.min(100, Math.max(12, Math.round((cm - 18) * 2.75)));
        return { my: calc(myCm), foe: calc(foeCm) };
      },
      drum(mySum, foeSum, target) {
        const myDiff = Math.abs(mySum - target);
        const foeDiff = Math.abs(foeSum - target);
        const calc = (diff) => Math.max(10, Math.round(100 - diff * 3.1));
        let my = calc(myDiff), foe = calc(foeDiff);
        if (myDiff < foeDiff && my <= foe) my = Math.min(100, foe + 4);
        if (foeDiff < myDiff && foe <= my) foe = Math.min(100, my + 4);
        return { my, foe, myDiff, foeDiff };
      }
    }
  });

  /* =========================================================================
   * 2. AssetStore — Photorealistic Sprites + Pre-Rendered Optical Textures (ZERO 2D vector look!)
   * ========================================================================= */
  const DEFAULT_FISH_SRC = "assets/img/fish.webp";
  const FISH_BODY_SRC = "assets/img/arena_fish_body.webp";
  const FISH_PEC_SRC = "assets/img/arena_fish_pec.webp";
  const FISH_LIDAR_SRC = "assets/img/arena_fish_lidar.webp";
  const LEVER_SPRITE_SRC = "assets/img/arena_lever.webp";
  const TANK_BG_SRC = "assets/img/arena_tank_bg.webp";
  const LIDAR_BG_SRC = "assets/img/arena_lidar_bg.webp";
  const LIDAR_FG_SRC = "assets/img/arena_lidar_fg.webp";
  const DRUM_BG_SRC = "assets/img/arena_drum_bg.webp";

  const AssetStore = {
    sprites: new Map(),
    plates: {},
    fx: {},
    loadImage(src) {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });
    },
    buildOpticalSprites() {
      // 1. Photorealistic soft volumetric bubble texture (with off-center specular glint)
      const bc = document.createElement('canvas'); bc.width = bc.height = 48;
      const bctx = bc.getContext('2d');
      const bg = bctx.createRadialGradient(24, 24, 4, 24, 24, 22);
      bg.addColorStop(0, 'rgba(224,242,254,0.03)');
      bg.addColorStop(0.72, 'rgba(186,230,253,0.22)');
      bg.addColorStop(0.92, 'rgba(240,249,255,0.65)');
      bg.addColorStop(1, 'rgba(255,255,255,0)');
      bctx.fillStyle = bg; bctx.beginPath(); bctx.arc(24, 24, 22, 0, Math.PI * 2); bctx.fill();
      const sp = bctx.createRadialGradient(16, 15, 0.5, 16, 15, 6);
      sp.addColorStop(0, 'rgba(255,255,255,0.95)'); sp.addColorStop(1, 'rgba(255,255,255,0)');
      bctx.fillStyle = sp; bctx.beginPath(); bctx.arc(16, 15, 6, 0, Math.PI * 2); bctx.fill();
      this.fx.bubble = bc;

      // 2. Soft photographic lens flare / optical bloom sprite (warm gold & cool cyan)
      const makeFlare = (col) => {
        const fc = document.createElement('canvas'); fc.width = fc.height = 256;
        const fctx = fc.getContext('2d');
        const g = fctx.createRadialGradient(128, 128, 2, 128, 128, 124);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.16, `rgba(${col}, 0.55)`);
        g.addColorStop(0.45, `rgba(${col}, 0.14)`);
        g.addColorStop(1, `rgba(${col}, 0)`);
        fctx.fillStyle = g; fctx.fillRect(0, 0, 256, 256);
        return fc;
      };
      this.fx.flareGold = makeFlare('253, 224, 71');
      this.fx.flareCyan = makeFlare('125, 211, 252');
    },
    async init() {
      this.buildOpticalSprites();
      const [fishImg, fishBodyImg, fishPecImg, leverImg, tankImg, lidarImg, drumImg] = await Promise.all([
        this.loadImage(DEFAULT_FISH_SRC),
        this.loadImage(FISH_BODY_SRC),
        this.loadImage(FISH_PEC_SRC),
        this.loadImage(LEVER_SPRITE_SRC),
        this.loadImage(TANK_BG_SRC),
        this.loadImage(LIDAR_BG_SRC),
        this.loadImage(DRUM_BG_SRC)
      ]);
      if (fishImg) this.sprites.set('default', fishImg);
      this.plates.fishBody = fishBodyImg || fishImg;
      this.plates.fishPec = fishPecImg;
      this.plates.lidarFish = await this.loadImage(FISH_LIDAR_SRC);
      this.plates.lever = leverImg;
      this.plates.tank = tankImg;
      this.plates.lidar = lidarImg;
      this.plates.lidarFg = await this.loadImage(LIDAR_FG_SRC);
      this.plates.drum = drumImg;
    },
    getFish(species) {
      return this.sprites.get(species) || this.sprites.get('default') || null;
    },
    registerSpecies(name, src) {
      return this.loadImage(src).then((img) => { if (img) this.sprites.set(name, img); });
    }
  };

  /* =========================================================================
   * 3. AudioEngine — 4-Layer Broadcast Audio + Multi-Step Tactile Haptics
   * ========================================================================= */
  const AudioEngine = {
    ctx: null, muted: false, ambNode: null, ambGain: null,
    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (_) {} }
      return this.ctx;
    },
    startAmbience() {
      const ctx = this.ensure(); if (!ctx || this.ambNode) return;
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = (last + 0.03 * (Math.random() * 2 - 1)) / 1.03; data[i] = last * 1.8; }
      const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 340;
      const gain = ctx.createGain(); gain.gain.value = 0.045;
      src.connect(filter); filter.connect(gain); gain.connect(ctx.destination);
      src.start(); this.ambNode = src; this.ambGain = gain;
    },
    setMuted(m) {
      this.muted = m;
      if (this.ambGain && this.ctx) this.ambGain.gain.setTargetAtTime(m ? 0 : 0.045, this.ctx.currentTime, 0.08);
    },
    tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
      const ctx = this.ensure(); if (!ctx) return;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g); g.connect(ctx.destination); osc.start(t); osc.stop(t + dur + 0.02);
    },
    noise(dur, freq = 900, vol = 0.12) {
      const ctx = this.ensure(); if (!ctx) return;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.45));
      const src = ctx.createBufferSource(); src.buffer = buf;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
      const g = ctx.createGain(); g.gain.value = vol;
      src.connect(f); f.connect(g); g.connect(ctx.destination); src.start();
    },
    sfxSonar(idx) { this.tone(620 + idx * 45, 0.14, 'sine', 0.11, 880 + idx * 55); },
    sfxLungeWhoosh() {
      this.noise(0.42, 260, 0.24);
      this.tone(95, 0.42, 'sine', 0.18, 210);
    },
    sfxGlassSlam() {
      this.tone(72, 0.34, 'sine', 0.34, 28);
      this.tone(148, 0.18, 'triangle', 0.22, 52);
      this.noise(0.28, 520, 0.30);
      setTimeout(() => this.noise(0.16, 1600, 0.14), 35);
    },
    sfxSpotlight() { this.noise(0.18, 420, 0.09); this.tone(240, 0.22, 'sine', 0.09, 360); },
    sfxTwitch() { this.noise(0.09, 1050, 0.09); },
    sfxScanTick(p) { this.tone(420 + p * 540, 0.045, 'sine', 0.045); },
    sfxLock() { this.tone(523.25, 0.12, 'triangle', 0.14); setTimeout(() => this.tone(783.99, 0.22, 'sine', 0.13), 75); },
    sfxRecordBreak() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => this.tone(f, 0.28, 'triangle', 0.15), i * 65)); },
    sfxLeverStep(p) { this.noise(0.04, 1500, 0.10); this.tone(160 + p * 190, 0.045, 'sawtooth', 0.075, 120 + p * 120); },
    sfxLeverLatch() { this.noise(0.18, 340, 0.26); this.tone(115, 0.22, 'sawtooth', 0.16, 56); setTimeout(() => this.tone(330, 0.11, 'triangle', 0.13), 55); },
    sfxLeverRecoil() { this.tone(240, 0.14, 'triangle', 0.10, 420); },
    sfxRatchet(pitch = 1) { this.tone(230 * pitch, 0.032, 'square', 0.055, 150); },
    sfxReelLock(i) { this.noise(0.09, 1200, 0.18); this.tone(250 + i * 75, 0.16, 'triangle', 0.16, 175 + i * 50); },
    sfxFanfare(win) {
      const notes = win ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 311.13, 261.63];
      notes.forEach((f, i) => setTimeout(() => this.tone(f, 0.36, 'triangle', 0.14), i * 110));
    },
    vibrate(pattern) { try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (_) {} }
  };

  /* =========================================================================
   * 4. CameraRig
   * ========================================================================= */
  const CameraRig = {
    zoom: 1, targetZoom: 1, panX: 0, panY: 0, targetPanX: 0, targetPanY: 0,
    trauma: 0, flashAlpha: 0, flashColor: '#fef08a', timeScale: 1, targetTimeScale: 1,
    kick(amount) { this.trauma = Math.min(1, this.trauma + amount); },
    flash(color = '#fef08a', alpha = 0.65) { this.flashColor = color; this.flashAlpha = alpha; },
    setFocus(z = 1, px = 0, py = 0) { this.targetZoom = z; this.targetPanX = px; this.targetPanY = py; },
    setSlowMo(scale = 1) { this.targetTimeScale = scale; },
    reset() {
      this.zoom = this.targetZoom = 1; this.panX = this.panY = this.targetPanX = this.targetPanY = 0;
      this.trauma = 0; this.flashAlpha = 0; this.timeScale = this.targetTimeScale = 1;
    },
    update(rawDt) {
      const lerp = 1 - Math.exp(-6.5 * rawDt);
      this.zoom += (this.targetZoom - this.zoom) * lerp;
      this.panX += (this.targetPanX - this.panX) * lerp;
      this.panY += (this.targetPanY - this.panY) * lerp;
      this.timeScale += (this.targetTimeScale - this.timeScale) * (1 - Math.exp(-9 * rawDt));
      this.trauma = Math.max(0, this.trauma - rawDt * 2.4);
      this.flashAlpha = Math.max(0, this.flashAlpha - rawDt * 2.1);
    },
    apply(ctx, w, h) {
      const shake = this.trauma * this.trauma * 16;
      const sx = (Math.random() * 2 - 1) * shake, sy = (Math.random() * 2 - 1) * shake;
      ctx.translate(w * 0.5 + this.panX + sx, h * 0.5 + this.panY + sy);
      ctx.scale(this.zoom, this.zoom);
      ctx.translate(-w * 0.5, -h * 0.5);
    },
    renderFlash(ctx, w, h) {
      if (this.flashAlpha > 0.01) {
        ctx.save(); ctx.globalAlpha = this.flashAlpha; ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, w, h); ctx.restore();
      }
    }
  };

  /* =========================================================================
   * 5. Shared Photorealistic Stage Framing & Optical Lighting Helpers
   * ========================================================================= */
  function drawSafeStagePlate(ctx, img, w, h, focusY = 0.54, driftX = 0, driftY = 0) {
    if (!img) { ctx.fillStyle = '#06111e'; ctx.fillRect(0, 0, w, h); return { x: 0, y: 0, w, h }; }
    const iw = img.naturalWidth || 540, ih = img.naturalHeight || 960;
    const scCover = Math.max(w / iw, h / ih);
    const scWidthSafe = (w / iw) * 1.03;
    const sc = Math.min(scCover * 1.02, Math.max(w / iw, Math.min(scCover, scWidthSafe * 1.12)));
    const dw = iw * sc, dh = ih * sc;
    const ox = (w - dw) * 0.5 + driftX;
    let oy = h * focusY - dh * focusY + driftY;
    if (dh >= h) oy = Math.min(0, Math.max(h - dh, oy));
    else oy = (h - dh) * 0.5;
    ctx.drawImage(img, ox, oy, dw, dh);
    return { x: ox, y: oy, w: dw, h: dh };
  }

  /**
   * Photorealistic Moving Stage Light Glare & Soft Atmospheric Sweeps
   * Uses soft pre-rendered optical flare textures (ZERO hard 2D polygons!).
   */
  function drawPhotorealStageLighting(ctx, rect, w, h, t, intensity = 1) {
    const fGold = AssetStore.fx.flareGold;
    const fCyan = AssetStore.fx.flareCyan;
    if (!fGold || !fCyan) return;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const lamps = [
      { u: 0.23, v: 0.13, tex: fGold, spd: 0.55, ph: 0.3 },
      { u: 0.65, v: 0.13, tex: fGold, spd: 0.44, ph: 2.2 },
      { u: 0.93, v: 0.12, tex: fCyan, spd: 0.62, ph: 4.1 }
    ];
    for (const L of lamps) {
      const lx = rect.x + L.u * rect.w;
      const ly = rect.y + L.v * rect.h;
      const sweep = Math.sin(t * L.spd + L.ph);
      const glare = Math.max(0.18, 0.5 + 0.5 * Math.cos(t * L.spd * 1.3 + L.ph));

      // Soft atmospheric spotlight pool moving across the stage mist
      const poolX = w * (0.5 + sweep * 0.32);
      const poolY = h * 0.46;
      ctx.globalAlpha = 0.24 * glare * intensity;
      ctx.drawImage(L.tex, poolX - w * 0.45, poolY - h * 0.35, w * 0.90, h * 0.70);

      // Lamp source optical bloom
      const bSz = (110 + glare * 95) * intensity;
      ctx.globalAlpha = 0.55 * glare * intensity;
      ctx.drawImage(L.tex, lx - bSz * 0.5, ly - bSz * 0.5, bSz, bSz);

      // Anamorphic horizontal broadcast camera lens flare streak when lamp sweeps past lens axis
      if (glare > 0.62) {
        const fa = ((glare - 0.62) / 0.38) * 0.55 * intensity;
        const fw = w * (0.45 + fa * 0.55);
        ctx.globalAlpha = fa;
        ctx.drawImage(L.tex, lx - fw * 0.5, ly - 5, fw, 10);
      }
    }
    ctx.restore();
  }

  function drawHarborWaterShimmer(ctx, rect, t, plateImg = null) {
    // Pure Ocean Water Layer ONLY (v=0.262..0.498):
    // Above v=0.262 (harbor town & moored boats) and below v=0.500 (wet wooden table) stay 100.0% STATIC!
    if (!plateImg || !plateImg.naturalWidth) return;
    const iw = plateImg.naturalWidth, ih = plateImg.naturalHeight;
    const vStart = 0.262, vEnd = 0.499;
    const strips = 64;
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x, rect.y + rect.h * vStart, rect.w, rect.h * (vEnd - vStart));
    ctx.clip();
    for (let i = 0; i < strips; i++) {
      const f0 = i / strips, f1 = (i + 1) / strips;
      const v0 = vStart + (vEnd - vStart) * f0;
      const v1 = vStart + (vEnd - vStart) * f1;
      // Smooth ramp from 0 at shoreline (f0=0) so boats never show any seam, growing gently toward foreground water
      const taper = Math.min(1, f0 / 0.14);
      const depthGain = 0.55 + f0 * 0.75;
      const wave = taper * depthGain * (
        Math.sin(f0 * 26.0 - t * 1.95) * 2.4 +
        Math.sin(f0 * 13.0 + t * 1.25) * 1.3 +
        Math.cos(f0 * 41.0 - t * 2.75) * 0.6
      );
      const sy = v0 * ih, sh = Math.max(1, (v1 - v0) * ih + 0.9);
      const dy = rect.y + v0 * rect.h, dh = (v1 - v0) * rect.h + 0.9;
      ctx.drawImage(plateImg, 0, sy, iw, sh, rect.x + wave, dy, rect.w, dh);
    }
    ctx.restore();
  }

  function drawLivingFish(ctx, img, len, phase, amp, bend = 0, slices = 14) {
    if (!img) return;
    const iw = img.naturalWidth || 640, ih = img.naturalHeight || 354;
    const h = len * (ih / iw);
    const sw = iw / slices, dw = len / slices;
    const startX = -len * 0.5, startY = -h * 0.5;
    for (let i = 0; i < slices; i++) {
      const u = i / (slices - 1);
      const flex = Math.pow(Math.max(0, u - 0.14) / 0.86, 1.55);
      const waveY = Math.sin(phase - u * 4.2) * amp * flex;
      const curveY = bend * flex * len * 0.16;
      ctx.drawImage(img, i * sw, 0, sw + 0.5, ih, startX + i * dw, startY + waveY + curveY, dw + 0.8, h);
    }
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  /* =========================================================================
   * 6. BroadcastHUD — High-Contrast Top Toast & Scoreboard
   * ========================================================================= */
  const $ = (id) => document.getElementById(id);
  const HUD = {
    myDisp: 0, foeDisp: 0, myTarget: 0, foeTarget: 0,
    setNames(myName, foeName) { $('hudMyName').textContent = myName; $('hudFoeName').textContent = foeName; },
    setStage(idx, tag) {
      $('hudStageTag').textContent = tag;
      [0, 1, 2].forEach((i) => { $('dot' + i).className = i < idx ? 'done' : (i === idx ? 'active' : ''); });
    },
    setScores(my, foe) { this.myTarget = my; this.foeTarget = foe; },
    tickScores(dt) {
      const step = Math.max(1, Math.round(dt * 140));
      if (this.myDisp < this.myTarget) { this.myDisp = Math.min(this.myTarget, this.myDisp + step); $('hudMyScore').textContent = this.myDisp; }
      if (this.foeDisp < this.foeTarget) { this.foeDisp = Math.min(this.foeTarget, this.foeDisp + step); $('hudFoeScore').textContent = this.foeDisp; }
    },
    clearToast() { const el = $('topToast'); if (el) el.classList.remove('show'); },
    toast(text, badge = '') {
      $('toastText').textContent = text;
      const b = $('toastBadge');
      if (badge) { b.textContent = badge; b.style.display = 'inline-block'; }
      else { b.style.display = 'none'; }
      $('topToast').classList.add('show');
    },
    setStageUi(html) { $('stageUi').innerHTML = html || ''; },
    _stingerCancel: null,
    stinger(kicker, title, sub, durationMs = 1950) {
      if (this._stingerCancel) { this._stingerCancel(); this._stingerCancel = null; }
      return new Promise((resolve) => {
        $('stKicker').textContent = kicker; $('stTitle').textContent = title; $('stSub').textContent = sub;
        const el = $('stinger'), bar = $('stBar');
        let done = false;
        const cleanup = (hide) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          el.removeEventListener('pointerdown', onTap);
          if (this._stingerCancel === cancelPrev) this._stingerCancel = null;
          if (hide) { el.classList.remove('show'); setTimeout(resolve, 260); }
          else resolve();
        };
        const onTap = () => cleanup(true);
        const cancelPrev = () => cleanup(false);
        this._stingerCancel = cancelPrev;
        if (bar) {
          bar.style.transition = 'none';
          bar.style.transform = 'scaleX(0)';
          void bar.offsetWidth;
          bar.style.transition = `transform ${durationMs}ms linear`;
          bar.style.transform = 'scaleX(1)';
        }
        el.classList.add('show');
        el.addEventListener('pointerdown', onTap, { once: true });
        const timer = setTimeout(() => cleanup(true), durationMs);
      });
    }
  };

  /* =========================================================================
   * 7A. Fish3DWebGL — Real-Time 3D Plump Black Sea Bream Mesh + Underwater PBR Shader
   * ========================================================================= */
  class Fish3DWebGL {
    constructor() {
      this.canvas = document.createElement('canvas');
      this.gl = this.canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, depth: true })
             || this.canvas.getContext('experimental-webgl', { alpha: true, antialias: true, premultipliedAlpha: true, depth: true });
      this.ready = false;
      this.w = 1; this.h = 1;
      this.fovRad = 52 * Math.PI / 180;
      if (this.gl) this.initGL();
    }
    initGL() {
      const gl = this.gl;
      const vsSrc = `
        attribute vec3 aPos;
        attribute vec3 aNorm;
        attribute vec2 aUV;
        attribute float aFin;    // 0=body, +1/-1=R/L pec, 2=dorsal, 3=pelvic/anal, 4=caudal
        attribute float aWeight; // 0.0=welded root inside body scales, 1.0=free fin tip!
        uniform mat4 uProj;
        uniform mat4 uModel;
        uniform float uPhase;
        uniform float uAmp;
        uniform float uTurnBend;
        uniform float uDorsalFlare;
        uniform float uPecRow;
        varying vec2 vUV;
        varying vec3 vWorldNorm;
        varying vec3 vWorldPos;
        varying float vFin;
        void main() {
          vec3 p = aPos;
          vec3 n = aNorm;
          float u = clamp(0.5 - p.z, 0.0, 1.0);
          float w = clamp(aWeight, 0.0, 1.0);

          // 1. Asymmetric 3D Pectoral Fin Sculling with flexible progressive ray ripple (root w=0 locked into gill shoulder!)
          if (abs(aFin) > 0.5 && abs(aFin) < 1.5) {
            float side = sign(aFin);
            float turnBoost = 1.0 + clamp(side * uTurnBend * 0.55, -0.35, 0.65);
            float rowAmp = (0.012 + uPecRow * 0.028) * turnBoost;
            float ph = uPhase * 1.15 + side * 0.55 - w * 1.25;
            float stroke = sin(ph);
            float tuck = (1.0 - uPecRow) * 0.022;
            float wPow = pow(w, 1.12);
            p.x += side * wPow * (stroke * rowAmp - tuck + uPecRow * 0.010);
            p.y += wPow * cos(ph) * (0.009 + uPecRow * 0.020);
            p.z -= wPow * (1.0 - uPecRow) * 0.026;
          }

          // 2. Root-Locked Spiny Dorsal Crest Erection & Folding (w=0 welded INSIDE curved VTOP!)
          if (aFin > 1.5 && aFin < 2.5) {
            float fold = 1.0 - clamp(uDorsalFlare, 0.0, 1.0);
            float wPow = pow(w, 1.15);
            p.y -= fold * wPow * 0.056;
            p.z -= fold * wPow * 0.052;
            float softRay = smoothstep(0.45, 0.72, u);
            p.x += sin(uPhase * 1.55 - u * 13.0) * wPow * (0.005 + softRay * 0.014);
          }

          // 3. Root-Locked Pelvic & Anal Fins (w=0 welded INSIDE curved VBOT — ZERO belly overlap!)
          if (aFin > 2.5 && aFin < 3.5) {
            float fold = 1.0 - clamp(uDorsalFlare, 0.0, 1.0);
            float wPow = pow(w, 1.15);
            p.y += fold * wPow * 0.026;
            p.z -= fold * wPow * 0.042;
            p.x += sin(uPhase * 1.35 - u * 11.0 + 1.2) * wPow * 0.011;
          }

          // 4. Smooth 3D Spine S-Curve + Natural Turn Bending + Continuous Caudal Tail Whip
          float flex = pow(max(0.0, u - 0.08) / 0.92, 1.55);
          float sway = sin(uPhase - u * 4.5) * uAmp * flex;
          if (aFin > 3.5) {
            sway += sin(uPhase - u * 6.4 - 0.60) * uAmp * 0.34 * w;
          }
          float du = u - 0.26;
          float curve = uTurnBend * du * du * (du > 0.0 ? 0.44 : -0.18);
          p.x += sway + curve;

          // Analytic derivative of lateral displacement wrt z for accurate 3D lighting on curved flanks
          float dFlex = 1.55 * pow(max(0.001, u - 0.08) / 0.92, 0.55) / 0.92;
          float dSwayDu = (dFlex * sin(uPhase - u * 4.5) - 4.5 * flex * cos(uPhase - u * 4.5)) * uAmp;
          float dCurveDu = uTurnBend * 2.0 * du * (du > 0.0 ? 0.44 : -0.18);
          float slope = clamp(-(dSwayDu + dCurveDu), -0.9, 0.9);
          // Rotate normal subtly in XZ plane to follow bent spine
          vec3 bn = normalize(vec3(n.x - n.z * slope, n.y, n.z + n.x * slope));

          vec4 wp = uModel * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          vWorldNorm = normalize(mat3(uModel) * bn);
          vUV = aUV;
          vFin = aFin;
          gl_Position = uProj * wp;
        }
      `;
      const fsSrc = `
        precision mediump float;
        uniform sampler2D uTex;
        uniform sampler2D uPecTex;
        uniform float uTime;
        uniform float uFogNear;
        uniform float uFogFar;
        varying vec2 vUV;
        varying vec3 vWorldNorm;
        varying vec3 vWorldPos;
        varying float vFin;
        void main() {
          bool isBody = abs(vFin) < 0.5;
          bool isPec = abs(vFin) > 0.5 && abs(vFin) < 1.5;
          vec4 tex = isPec ? texture2D(uPecTex, vUV) : texture2D(uTex, vUV);
          float alpha = isBody ? 1.0 : (isPec ? tex.a * 0.88 : tex.a);
          if (alpha < 0.08) discard;

          vec3 N = normalize(vWorldNorm);
          vec3 V = normalize(-vWorldPos);
          vec3 L = normalize(vec3(0.16, 0.92, 0.36));

          // Two-sided normal safety for ultra-thin translucent fin membranes
          if (dot(N, V) < 0.0) N = -N;

          // 3D cylindrical wet-body shading (ambient underwater teal + overhead key + cool rim)
          float diff = max(dot(N, L), 0.0);
          float hemi = 0.5 + 0.5 * N.y;
          vec3 amb = mix(vec3(0.18, 0.30, 0.36), vec3(0.56, 0.72, 0.80), hemi);
          vec3 lit = tex.rgb * (amb * 0.86 + vec3(0.95, 0.99, 1.0) * diff * 0.72);

          // Metallic wet-scale Blinn-Phong specular highlight
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 42.0) * 0.58;
          // Underwater Fresnel rim glow around plump 3D silhouette
          float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5) * 0.34;
          lit += vec3(0.68, 0.92, 1.0) * (spec + rim);

          // Calm interlocking underwater caustic web synchronized with the live water surface & floor
          float ct = uTime * 0.65;
          float cw1 = sin(vWorldPos.x * 6.4 + vWorldPos.z * 4.2 + ct * 1.35) + cos(vWorldPos.x * 4.1 - vWorldPos.z * 5.8 - ct * 1.05);
          float cw2 = sin(vWorldPos.x * 8.2 - vWorldPos.z * 3.6 - ct * 0.95) + cos(vWorldPos.x * 3.3 + vWorldPos.z * 7.1 + ct * 1.20);
          float cNet = pow(clamp(1.0 - abs(cw1 * 0.5), 0.0, 1.0), 4.0) * 0.65
                     + pow(clamp(1.0 - abs(cw2 * 0.5), 0.0, 1.0), 4.5) * 0.55;
          float caustic = cNet * smoothstep(0.05, 0.85, N.y) * 0.28;
          lit += vec3(0.62, 0.92, 1.0) * caustic;

          // True physical seawater depth attenuation matching the deep aquarium back wall
          float depth = max(0.0, -vWorldPos.z);
          float fogT = clamp((depth - uFogNear) / (uFogFar - uFogNear), 0.0, 0.78);
          vec3 fogCol = vec3(0.055, 0.20, 0.265);
          vec3 finalCol = mix(lit, fogCol, fogT);

          gl_FragColor = vec4(finalCol * alpha, alpha);
        }
      `;
      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(sh)); return null; }
        return sh;
      };
      const vs = compile(gl.VERTEX_SHADER, vsSrc);
      const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) return;
      this.prog = gl.createProgram();
      gl.attachShader(this.prog, vs); gl.attachShader(this.prog, fs); gl.linkProgram(this.prog);
      if (!gl.getProgramParameter(this.prog, gl.LINK_STATUS)) return;

      this.loc = {
        aPos: gl.getAttribLocation(this.prog, 'aPos'),
        aNorm: gl.getAttribLocation(this.prog, 'aNorm'),
        aUV: gl.getAttribLocation(this.prog, 'aUV'),
        aFin: gl.getAttribLocation(this.prog, 'aFin'),
        aWeight: gl.getAttribLocation(this.prog, 'aWeight'),
        uProj: gl.getUniformLocation(this.prog, 'uProj'),
        uModel: gl.getUniformLocation(this.prog, 'uModel'),
        uPhase: gl.getUniformLocation(this.prog, 'uPhase'),
        uAmp: gl.getUniformLocation(this.prog, 'uAmp'),
        uTurnBend: gl.getUniformLocation(this.prog, 'uTurnBend'),
        uDorsalFlare: gl.getUniformLocation(this.prog, 'uDorsalFlare'),
        uPecRow: gl.getUniformLocation(this.prog, 'uPecRow'),
        uTex: gl.getUniformLocation(this.prog, 'uTex'),
        uPecTex: gl.getUniformLocation(this.prog, 'uPecTex'),
        uTime: gl.getUniformLocation(this.prog, 'uTime'),
        uFogNear: gl.getUniformLocation(this.prog, 'uFogNear'),
        uFogFar: gl.getUniformLocation(this.prog, 'uFogFar')
      };

      // Calm Deep-Aquarium Real-Time Water Surface Refraction & Perspective Floor Caustics Shader
      const bgVsSrc = `
        attribute vec2 aQuad;
        varying vec2 vScreen;
        void main() {
          vScreen = aQuad * 0.5 + 0.5;
          gl_Position = vec4(aQuad, 0.0, 1.0);
        }
      `;
      const bgFsSrc = `
        precision mediump float;
        uniform sampler2D uTankTex;
        uniform float uTime;
        uniform vec2 uUvScale;
        uniform vec2 uUvOffset;
        varying vec2 vScreen;

        // Sharp organic caustic filament network
        float causticWeb(vec2 p, float t) {
          vec2 q = p;
          q.x += sin(p.y * 1.6 + t * 0.85) * 0.28;
          q.y += cos(p.x * 1.4 - t * 0.72) * 0.26;
          float w1 = sin(q.x * 3.2 + q.y * 2.2 + t * 1.15) + cos(q.x * 2.4 - q.y * 3.0 - t * 0.92);
          float w2 = sin(q.x * 4.4 - q.y * 1.8 - t * 0.88) + cos(q.x * 1.7 + q.y * 3.9 + t * 1.08);
          float f1 = pow(clamp(1.0 - abs(w1 * 0.5), 0.0, 1.0), 4.2);
          float f2 = pow(clamp(1.0 - abs(w2 * 0.5), 0.0, 1.0), 4.8);
          return f1 * 0.62 + f2 * 0.52;
        }

        void main() {
          // Top-down screen UV (v=0 top, v=1 bottom)
          vec2 sv = vec2(vScreen.x, 1.0 - vScreen.y);
          vec2 uv = sv * uUvScale + uUvOffset;
          float t = uTime * 0.85;

          // Keep the dark steel aquarium frame 100% rigid & razor-sharp; animate ONLY inside the glass!
          float inGlassX = smoothstep(0.058, 0.072, uv.x) * smoothstep(0.942, 0.928, uv.x);
          float inGlassY = smoothstep(0.225, 0.242, uv.y) * smoothstep(0.778, 0.764, uv.y);
          float inGlass = inGlassX * inGlassY;

          // 1. Natural Optical Water Surface (micro 1-2px refraction — ZERO jelly warping — + flowing specular light ripples)
          float surfMask = inGlassX * smoothstep(0.455, 0.275, uv.y) * smoothstep(0.238, 0.268, uv.y);
          float surfLight = 0.0;
          float lipGlint = 0.0;
          if (surfMask > 0.001) {
            float cz = 1.0 / max(0.10, 0.48 - uv.y);
            vec2 sp = vec2((uv.x - 0.5) * cz * 1.45, cz * 0.95);
            // Very subtle 1-2px optical micro-shimmer (keeps photo waterline crisp & solid!)
            float edgeSafeX = smoothstep(0.064, 0.14, uv.x) * smoothstep(0.936, 0.86, uv.x);
            float mx = sin(sp.x * 2.8 - t * 1.25 + sp.y * 1.6);
            float my = cos(sp.x * 2.3 - t * 1.05 - sp.y * 2.1);
            uv.x = clamp(uv.x + mx * 0.0022 * surfMask * edgeSafeX, 0.066, 0.934);
            uv.y += my * 0.0014 * surfMask;

            // Real flowing underwater ceiling caustic light filaments drifting calmly left-to-right
            float sNet = causticWeb(vec2(sp.x * 0.72 - t * 0.22, sp.y * 0.65), t * 0.75);
            surfLight = sNet * surfMask * 0.24;
            // Subtle breathing specular glint along the overhead waterline
            float lip = smoothstep(0.295, 0.262, uv.y) * smoothstep(0.240, 0.258, uv.y) * inGlassX;
            lipGlint = pow(clamp(0.5 + 0.5 * sin(uv.x * 16.0 - t * 1.4 + mx), 0.0, 1.0), 5.0) * lip * 0.16;
          }

          vec3 col = texture2D(uTankTex, clamp(uv, 0.001, 0.999)).rgb;

          // Apply crisp optical water surface light ripples
          col += vec3(0.52, 0.88, 0.98) * surfLight + vec3(0.74, 0.96, 1.0) * lipGlint;

          // 2. Perspective-Mapped Floor Caustic Light Network (wide slate floor uv.y = 0.58..0.77)
          float floorMaskY = inGlass * smoothstep(0.575, 0.635, uv.y) * smoothstep(0.775, 0.745, uv.y);
          if (floorMaskY > 0.001) {
            float fz = 1.0 / max(0.08, uv.y - 0.48);
            float fx = (uv.x - 0.5) * fz;
            float corridorMask = smoothstep(1.15, 0.72, abs(fx));
            float depthFade = smoothstep(8.0, 2.5, fz);
            float cNet = causticWeb(vec2(fx * 1.35, fz * 0.85), t * 0.85);
            col += vec3(0.48, 0.88, 0.98) * cNet * floorMaskY * corridorMask * depthFade * 0.22;
          }

          // 3. Subtle Grazing Caustics on Wide Left & Right Glass Walls
          float wallY = inGlass * smoothstep(0.36, 0.45, uv.y) * smoothstep(0.68, 0.58, uv.y);
          float wallEdge = smoothstep(0.25, 0.075, uv.x) + smoothstep(0.75, 0.925, uv.x);
          if (wallY * wallEdge > 0.001) {
            float wNet = causticWeb(vec2(uv.x * 5.0, uv.y * 4.2), t * 0.8);
            col += vec3(0.40, 0.82, 0.95) * wNet * wallY * wallEdge * 0.08;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `;
      const bgVs = compile(gl.VERTEX_SHADER, bgVsSrc);
      const bgFs = compile(gl.FRAGMENT_SHADER, bgFsSrc);
      if (bgVs && bgFs) {
        this.bgProg = gl.createProgram();
        gl.attachShader(this.bgProg, bgVs); gl.attachShader(this.bgProg, bgFs); gl.linkProgram(this.bgProg);
        this.bgLoc = {
          aQuad: gl.getAttribLocation(this.bgProg, 'aQuad'),
          uTankTex: gl.getUniformLocation(this.bgProg, 'uTankTex'),
          uTime: gl.getUniformLocation(this.bgProg, 'uTime'),
          uUvScale: gl.getUniformLocation(this.bgProg, 'uUvScale'),
          uUvOffset: gl.getUniformLocation(this.bgProg, 'uUvOffset')
        };
        this.bufQuad = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufQuad);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      }

      this.buildPlumpFishMesh();
      this.tex = gl.createTexture();
      this.pecTex = gl.createTexture();
      this.tankTex = gl.createTexture();
      this.ready = true;
    }
    // Anatomically Separated 3D Rig: 1 Scale-Only Closed Body + 5 Root-Locked Curved Fin Ribbons
    buildPlumpFishMesh() {
      const gl = this.gl;
      const aspectH = 397 / 768;
      const UR = [0.0095, 0.0125, 0.016, 0.0205, 0.026, 0.033, 0.042, 0.053, 0.066, 0.081, 0.098, 0.118, 0.14, 0.164, 0.19, 0.218, 0.246, 0.275, 0.304, 0.333, 0.362, 0.391, 0.42, 0.45, 0.48, 0.51, 0.54, 0.57, 0.6, 0.63, 0.66, 0.688, 0.714, 0.738, 0.76, 0.781, 0.8, 0.818, 0.835];
      const NU = UR.length - 1, NT = 28;
      const uMin = UR[0], uEnd = UR[NU];
      const VTOP = [0.6061, 0.5909, 0.5859, 0.5732, 0.5606, 0.5455, 0.5253, 0.5, 0.473, 0.452, 0.4259, 0.4015, 0.3745, 0.3448, 0.3106, 0.2739, 0.244, 0.2392, 0.2343, 0.2295, 0.2254, 0.2316, 0.2379, 0.2443, 0.2507, 0.26, 0.275, 0.29, 0.305, 0.324, 0.351, 0.3762, 0.4394, 0.4545, 0.4646, 0.4646, 0.447, 0.4476, 0.455];
      const VBOT = [0.6061, 0.6415, 0.658, 0.6661, 0.676, 0.6818, 0.6894, 0.6995, 0.7096, 0.7121, 0.7247, 0.7374, 0.75, 0.7626, 0.7749, 0.7841, 0.7934, 0.7992, 0.8014, 0.8037, 0.8044, 0.8028, 0.8012, 0.7996, 0.798, 0.7904, 0.7842, 0.7773, 0.759, 0.735, 0.711, 0.6867, 0.6263, 0.6187, 0.612, 0.6072, 0.6029, 0.5989, 0.595];
      const pos = [], norm = [], uv = [], fin = [], wt = [], idx = [];

      const sampleCurve = (arr, u) => {
        if (u <= UR[0]) return arr[0];
        if (u >= UR[NU]) return arr[NU];
        for (let i = 0; i < NU; i++) {
          if (u >= UR[i] && u <= UR[i + 1]) {
            const fr = (u - UR[i]) / Math.max(1e-6, UR[i + 1] - UR[i]);
            return arr[i] + (arr[i + 1] - arr[i]) * fr;
          }
        }
        return arr[NU];
      };

      // 1. SCALE-ONLY CLOSED WATERTIGHT 3D BODY MANIFOLD (high-density rounded snout + exact VTOP..VBOT)
      const rings = [];
      for (let iu = 0; iu <= NU; iu++) {
        const u = UR[iu];
        const tU = (u - uMin) / (uEnd - uMin);
        const vTop = VTOP[iu], vBot = VBOT[iu];
        const vMid = (vTop + vBot) * 0.5;
        const vHalf = Math.max(0.0, (vBot - vTop) * 0.5);
        // Smooth anatomical elliptical snout dome (no pinched beak, no flat box!)
        const snoutRound = Math.pow(Math.min(1.0, tU / 0.16), 0.52);
        const bodyArch = Math.pow(Math.sin(Math.PI * Math.pow(tU, 0.62)), 0.74);
        const lenEnv = (iu === 0 || iu === NU) ? 0.0 : bodyArch * (0.28 + 0.72 * snoutRound);
        const halfW = 0.068 * lenEnv;
        const ring = [];
        for (let it = 0; it <= NT; it++) {
          const th = (it / NT) * Math.PI * 2;
          const cosT = Math.cos(th), sinT = Math.sin(th);
          const shapeX = Math.sign(sinT) * Math.pow(Math.abs(sinT), 0.86);
          const x = shapeX * halfW;
          const v = vMid - cosT * vHalf;
          const y = (0.5 - v) * aspectH;
          // Subtle rounded 3D lip contour: center of nose slightly further forward than cheeks
          const noseRoundZ = (iu > 0 && tU < 0.08) ? (1.0 - tU / 0.08) * (Math.abs(cosT) - 0.5) * 0.004 : 0.0;
          const z = 0.5 - u + noseRoundZ;
          // Exact UV right on the lip contour (no +0.014 cheek-smearing shift!)
          const uvU = iu === 0 ? (u + 0.002) : u;
          ring.push([x, y, z, uvU, v]);
        }
        rings.push(ring);
      }
      for (let iu = 0; iu <= NU; iu++) {
        for (let it = 0; it <= NT; it++) {
          const p = rings[iu][it];
          const pU0 = rings[Math.max(0, iu - 1)][it];
          const pU1 = rings[Math.min(NU, iu + 1)][it];
          const pT0 = rings[iu][(it - 1 + NT) % NT];
          const pT1 = rings[iu][(it + 1) % NT];
          let nx, ny, nz;
          if (iu === 0) { nx = 0; ny = 0; nz = 1; }
          else if (iu === NU) { nx = 0; ny = 0; nz = -1; }
          else {
            const tu = [pU1[0] - pU0[0], pU1[1] - pU0[1], pU1[2] - pU0[2]];
            const tt = [pT1[0] - pT0[0], pT1[1] - pT0[1], pT1[2] - pT0[2]];
            nx = tu[1] * tt[2] - tu[2] * tt[1];
            ny = tu[2] * tt[0] - tu[0] * tt[2];
            nz = tu[0] * tt[1] - tu[1] * tt[0];
            const th = (it / NT) * Math.PI * 2;
            if (nx * Math.sin(th) + ny * Math.cos(th) < 0) { nx = -nx; ny = -ny; nz = -nz; }
            const l = Math.hypot(nx, ny, nz) || 1;
            nx /= l; ny /= l; nz /= l;
          }
          pos.push(p[0], p[1], p[2]); norm.push(nx, ny, nz); uv.push(p[3], p[4]); fin.push(0.0); wt.push(0.0);
        }
      }
      const stride = NT + 1;
      for (let iu = 0; iu < NU; iu++) {
        for (let it = 0; it < NT; it++) {
          const a = iu * stride + it, b = a + 1, c = a + stride, d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      }

      // Helper: build a curved root-locked median fin ribbon whose s=0 root sits INSIDE the body!
      const addCurvedFinRibbon = (u0, u1, segU, segS, vRootFn, vTipFn, finId) => {
        const base = pos.length / 3;
        for (let is = 0; is <= segS; is++) {
          const s = is / segS; // 0 = welded root inside scales, 1 = free fin tip
          for (let iu = 0; iu <= segU; iu++) {
            const u = u0 + (u1 - u0) * (iu / segU);
            const vR = vRootFn(u), vT = vTipFn(u);
            const v = vR + (vT - vR) * s;
            pos.push(0.0, (0.5 - v) * aspectH, 0.5 - u);
            norm.push(1.0, 0.18, 0.0);
            uv.push(u, v);
            fin.push(finId);
            wt.push(s);
          }
        }
        const st = segU + 1;
        for (let is = 0; is < segS; is++) {
          for (let iu = 0; iu < segU; iu++) {
            const a = base + is * st + iu, b = a + 1, c = a + st, d = c + 1;
            idx.push(a, b, c, b, d, c);
          }
        }
      };

      // 2. ROOT-LOCKED CURVED DORSAL FIN (11 spines + soft rear rays, root embedded inside VTOP!)
      addCurvedFinRibbon(0.215, 0.785, 24, 6, (u) => sampleCurve(VTOP, u) + 0.016, () => 0.005, 2.0);

      // 3. ROOT-LOCKED PELVIC FIN ONLY (u=0.285..0.445, root embedded inside VBOT -> ZERO white belly flap!)
      addCurvedFinRibbon(0.285, 0.445, 10, 5, (u) => sampleCurve(VBOT, u) - 0.014, () => 0.995, 3.0);

      // 4. ROOT-LOCKED ANAL FIN ONLY (u=0.585..0.755, root embedded inside VBOT -> ZERO belly overlap!)
      addCurvedFinRibbon(0.585, 0.755, 10, 5, (u) => sampleCurve(VBOT, u) - 0.014, () => 0.960, 3.0);

      // 5. CONTINUOUS CAUDAL TAIL FIN (starts seamlessly inside peduncle u=0.79 -> 1.00, ZERO crack!)
      const cBase = pos.length / 3;
      const CNU = 12, CNV = 12;
      for (let iv = 0; iv <= CNV; iv++) {
        const v = 0.18 + (0.86 - 0.18) * (iv / CNV);
        for (let iu = 0; iu <= CNU; iu++) {
          const t = iu / CNU;
          const u = 0.790 + (1.00 - 0.790) * t;
          pos.push(0.0, (0.5 - v) * aspectH, 0.5 - u);
          norm.push(1.0, 0.12, 0.0);
          uv.push(u, v);
          fin.push(4.0);
          wt.push(Math.max(0, (t - 0.12) / 0.88));
        }
      }
      const cSt = CNU + 1;
      for (let iv = 0; iv < CNV; iv++) {
        for (let iu = 0; iu < CNU; iu++) {
          const a = cBase + iv * cSt + iu, b = a + 1, c = a + cSt, d = c + 1;
          idx.push(a, b, c, b, d, c);
        }
      }

      // 6. SEPARATED 3D PECTORAL FINS (subdivided 6x4 curved mesh using isolated transparent uPecTex!)
      const addPecFin = (side) => {
        const base = pos.length / 3;
        const segU = 6, segV = 4;
        for (let iv = 0; iv <= segV; iv++) {
          const tv = iv / segV; // 0 = upper leading ray, 1 = lower trailing edge
          for (let iu = 0; iu <= segU; iu++) {
            const tu = iu / segU; // 0 = welded root behind gill cover, 1 = pointed tip
            const camber = Math.sin(tu * Math.PI) * 0.008;
            const x = side * (0.048 + tu * 0.036 + camber);
            // Flank-hugging authentic black sea bream pectoral angle (sleek in front view, clear in side view)
            const yTop = -0.050 + tu * 0.030;
            const yBot = -0.128 - tu * 0.018;
            const y = yTop + (yBot - yTop) * tv;
            const z = 0.232 - tu * 0.215 - tv * 0.012;
            pos.push(x, y, z);
            norm.push(side * 0.62, 0.65, 0.36);
            uv.push(tu, tv);
            fin.push(side);
            wt.push(tu);
          }
        }
        const st = segU + 1;
        for (let iv = 0; iv < segV; iv++) {
          for (let iu = 0; iu < segU; iu++) {
            const a = base + iv * st + iu, b = a + 1, c = a + st, d = c + 1;
            idx.push(a, b, c, b, d, c);
          }
        }
      };
      addPecFin(1);
      addPecFin(-1);

      const mkBuf = (data, target = gl.ARRAY_BUFFER, Arr = Float32Array) => {
        const b = gl.createBuffer();
        gl.bindBuffer(target, b);
        gl.bufferData(target, new Arr(data), gl.STATIC_DRAW);
        return b;
      };
      this.bufPos = mkBuf(pos);
      this.bufNorm = mkBuf(norm);
      this.bufUV = mkBuf(uv);
      this.bufFin = mkBuf(fin);
      this.bufWeight = mkBuf(wt);
      this.bufIdx = mkBuf(idx, gl.ELEMENT_ARRAY_BUFFER, Uint16Array);
      this.idxCount = idx.length;
    }
    uploadTexture(bodyImg, pecImg, tankImg) {
      if (!this.ready) return;
      const gl = this.gl;
      const uploadOne = (texObj, img) => {
        gl.bindTexture(gl.TEXTURE_2D, texObj);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      };
      if (bodyImg && !this.texUploaded) {
        uploadOne(this.tex, bodyImg);
        this.texUploaded = true;
      }
      if (pecImg && !this.pecUploaded) {
        uploadOne(this.pecTex, pecImg);
        this.pecUploaded = true;
      }
      if (tankImg && !this.tankUploaded) {
        uploadOne(this.tankTex, tankImg);
        this.tankUploaded = true;
      }
    }
    resize(w, h) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr));
      if (this.canvas.width !== pw || this.canvas.height !== ph) {
        this.canvas.width = pw; this.canvas.height = ph;
      }
      this.w = w; this.h = h;
      if (this.gl) this.gl.viewport(0, 0, pw, ph);
    }
    perspectiveMatrix(fov, aspect, near, far) {
      const f = 1.0 / Math.tan(fov * 0.5);
      const nf = 1 / (near - far);
      return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) * nf, -1,
        0, 0, (2 * far * near) * nf, 0
      ]);
    }
    modelMatrix(x, y, z, yaw, pitch, roll, scale) {
      // M = T(x,y,z) * Ry(yaw) * Rx(pitch) * Rz(roll) * S(scale)
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cx = Math.cos(pitch), sx = Math.sin(pitch);
      const cz = Math.cos(roll), sz = Math.sin(roll);

      // R = Ry * Rx * Rz (column-major for WebGL)
      const m00 = (cy * cz + sy * sx * sz) * scale;
      const m10 = (cx * sz) * scale;
      const m20 = (-sy * cz + cy * sx * sz) * scale;

      const m01 = (-cy * sz + sy * sx * cz) * scale;
      const m11 = (cx * cz) * scale;
      const m21 = (sy * sz + cy * sx * cz) * scale;

      const m02 = (sy * cx) * scale;
      const m12 = (-sx) * scale;
      const m22 = (cy * cx) * scale;

      return new Float32Array([
        m00, m10, m20, 0,
        m01, m11, m21, 0,
        m02, m12, m22, 0,
        x,   y,   z,   1
      ]);
    }
    projectPoint(x, y, z) {
      const aspect = this.w / Math.max(1, this.h);
      const f = 1.0 / Math.tan(this.fovRad * 0.5);
      const d = Math.max(0.2, -z);
      const ndcX = (x * (f / aspect)) / d;
      const ndcY = (y * f) / d;
      return { x: (ndcX * 0.5 + 0.5) * this.w, y: (0.5 - ndcY * 0.5) * this.h };
    }
    renderFishList(fishList, bodyImg, pecImg, time, w, h, tankImg) {
      if (!this.ready || !bodyImg) return false;
      this.resize(w, h);
      this.uploadTexture(bodyImg, pecImg, tankImg);
      const gl = this.gl;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // Pass 1: Live Rippling Water Surface & Perspective Floor Caustics Backdrop
      if (this.bgProg && this.tankUploaded && tankImg) {
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.BLEND);
        gl.useProgram(this.bgProg);
        const iw = tankImg.naturalWidth || 540, ih = tankImg.naturalHeight || 960;
        const scCover = Math.max(w / iw, h / ih);
        const scWidthSafe = (w / iw) * 1.03;
        const sc = Math.min(scCover * 1.02, Math.max(w / iw, Math.min(scCover, scWidthSafe * 1.12)));
        const dw = iw * sc, dh = ih * sc;
        const driftX = 0.0;
        const driftY = 0.0;
        const ox = (w - dw) * 0.5 + driftX;
        let oy = h * 0.50 - dh * 0.50 + driftY;
        if (dh >= h) oy = Math.min(0, Math.max(h - dh, oy));
        else oy = (h - dh) * 0.5;
        gl.uniform2f(this.bgLoc.uUvScale, w / dw, h / dh);
        gl.uniform2f(this.bgLoc.uUvOffset, -ox / dw, -oy / dh);
        gl.uniform1f(this.bgLoc.uTime, time);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, this.tankTex);
        gl.uniform1i(this.bgLoc.uTankTex, 2);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bufQuad);
        gl.enableVertexAttribArray(this.bgLoc.aQuad);
        gl.vertexAttribPointer(this.bgLoc.aQuad, 2, gl.FLOAT, false, 0, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      // Pass 2: True 3D Hardware Z-Buffer Black Sea Bream (clipped strictly inside steel aquarium glass!)
      gl.enable(gl.SCISSOR_TEST);
      const pw = this.canvas.width, ph = this.canvas.height;
      // Convert exact glass interior [u: 0.064..0.936, v_topdown: 0.228..0.772] through cover-crop into GL viewport pixels
      if (this.tankUploaded && tankImg) {
        const iw = tankImg.naturalWidth || 540, ih = tankImg.naturalHeight || 960;
        const scCover = Math.max(w / iw, h / ih);
        const scWidthSafe = (w / iw) * 1.03;
        const sc = Math.min(scCover * 1.02, Math.max(w / iw, Math.min(scCover, scWidthSafe * 1.12)));
        const dw = iw * sc, dh = ih * sc;
        const ox = (w - dw) * 0.5;
        let oy = h * 0.50 - dh * 0.50;
        if (dh >= h) oy = Math.min(0, Math.max(h - dh, oy));
        else oy = (h - dh) * 0.5;
        const dpr = pw / Math.max(1, w);
        const sx0 = Math.max(0, Math.round((ox + 0.064 * dw) * dpr));
        const sx1 = Math.min(pw, Math.round((ox + 0.936 * dw) * dpr));
        const syTop = Math.max(0, Math.round((oy + 0.226 * dh) * dpr));
        const syBot = Math.min(ph, Math.round((oy + 0.772 * dh) * dpr));
        gl.scissor(sx0, Math.max(0, ph - syBot), Math.max(1, sx1 - sx0), Math.max(1, syBot - syTop));
      } else {
        gl.scissor(0, 0, pw, ph);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(this.prog);
      const proj = this.perspectiveMatrix(this.fovRad, w / Math.max(1, h), 0.15, 25.0);
      gl.uniformMatrix4fv(this.loc.uProj, false, proj);
      gl.uniform1f(this.loc.uTime, time);
      gl.uniform1f(this.loc.uFogNear, 3.2);
      gl.uniform1f(this.loc.uFogFar, 9.2);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.uniform1i(this.loc.uTex, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.pecUploaded ? this.pecTex : this.tex);
      gl.uniform1i(this.loc.uPecTex, 1);

      const bindAttr = (buf, loc, size) => {
        if (loc < 0) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      };
      bindAttr(this.bufPos, this.loc.aPos, 3);
      bindAttr(this.bufNorm, this.loc.aNorm, 3);
      bindAttr(this.bufUV, this.loc.aUV, 2);
      bindAttr(this.bufFin, this.loc.aFin, 1);
      bindAttr(this.bufWeight, this.loc.aWeight, 1);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bufIdx);

      // Draw opaque/alpha-tested plump 3D fish with true hardware Z-buffer
      for (const f of fishList) {
        const model = this.modelMatrix(f.x, f.y, f.z, f.yaw, f.pitch, f.roll, f.scale);
        gl.uniformMatrix4fv(this.loc.uModel, false, model);
        gl.uniform1f(this.loc.uPhase, f.swimPhase);
        gl.uniform1f(this.loc.uAmp, 0.026 + f.speedRatio * 0.056);
        gl.uniform1f(this.loc.uTurnBend, f.turnBend);
        gl.uniform1f(this.loc.uDorsalFlare, f.dorsalFlare !== undefined ? f.dorsalFlare : 0.65);
        gl.uniform1f(this.loc.uPecRow, f.pecRow !== undefined ? f.pecRow : 0.55);
        gl.drawElements(gl.TRIANGLES, this.idxCount, gl.UNSIGNED_SHORT, 0);
      }
      gl.disable(gl.SCISSOR_TEST);
      return true;
    }
  }

  /* =========================================================================
   * 7B. SCENE 01 — LiveTankScene (True 3D Deep Aquarium + Organic Smooth-Turn Boids)
   * ========================================================================= */
  class LiveTankScene {
    constructor(app) {
      this.app = app; this.phase = 'foe'; this.timer = 0;
      this.fish = []; this.bubbles = []; this.wakeBubbles = []; this.ripples = [];
      this.counted = 0; this.scanTimer = 0;
      this.foeCount = app.state.foeCatches.length;
      this.myCount = app.state.myCatches.length;
      this.glFish = new Fish3DWebGL();
      this.nextFrontSweep = 1.9;
      this.lastHapticTs = 0;
    }
    syncStrip(popWho = null) {
      const strip = $('tankStrip'); if (strip) strip.classList.add('show');
      const meEl = $('tankMyCnt'), foeEl = $('tankFoeCnt'), pill = $('tankPhasePill');
      const isFoe = this.phase === 'foe' || this.phase === 'switch';
      const myVal = this.phase === 'me' || this.phase === 'done' ? (this.phase === 'done' ? this.myCount : this.counted) : 0;
      const foeVal = this.phase === 'foe' ? this.counted : this.foeCount;
      if (meEl) meEl.textContent = String(myVal);
      if (foeEl) foeEl.textContent = String(foeVal);
      if (pill) {
        pill.className = 'tank-phase-pill ' + (this.phase === 'done' ? 'done' : (isFoe ? 'foe' : 'me'));
        pill.textContent = this.phase === 'done' ? 'COUNT CLEAR' : (isFoe ? 'RIVAL TANK' : 'MY TANK');
      }
      if (popWho) {
        const target = popWho === 'foe' ? foeEl : meEl;
        if (target) { target.classList.remove('pop'); void target.offsetWidth; target.classList.add('pop'); setTimeout(() => target.classList.remove('pop'), 180); }
      }
    }
    enter() {
      HUD.setStage(0, 'ROUND 01 · 조과 카운트');
      HUD.clearToast();
      HUD.setStageUi('');
      this.initBubbles();
      this.spawnTank('foe', this.app.state.foeCatches);
      this.syncStrip();
      HUD.stinger('ROUND 01', '조과 체크', 'RIVAL TANK OPEN', 1100);
    }
    initBubbles() {
      this.bubbles = [];
      this.wakeBubbles = [];
      this.ripples = [];
    }
    pickWaypoint(curX, curY, curZ, wantFrontPass = false) {
      // Spacious distant wide-angle tank interior: X[-1.22..1.22], Y[-0.46..0.34], Z[-6.6..-3.0]
      if (wantFrontPass) {
        const side = curX >= 0 ? -1 : 1;
        return {
          tx: side * (0.35 + Math.random() * 0.55),
          ty: -0.14 + Math.random() * 0.30,
          tz: -2.95 - Math.random() * 0.45,
          isFrontPass: true
        };
      }
      const tx = (curX >= 0 ? -1 : 1) * (0.62 + Math.random() * 0.56);
      const zDrift = (Math.random() - 0.5) * 1.25;
      const tz = Math.max(-6.4, Math.min(-3.05, curZ + zDrift));
      const ty = -0.44 + Math.random() * 0.76;
      return { tx, ty, tz, isFrontPass: false };
    }
    spawnTank(who, catches) {
      this.phase = who; this.timer = 0; this.counted = 0; this.scanTimer = 1.25;
      this.wakeBubbles = []; this.ripples = []; this.nextFrontSweep = 1.8;
      const n = Math.max(1, catches.length);
      this.fish = catches.map((c, idx) => {
        const cm = c.cm;
        // True physical 3D length in meters-equivalent (0.68 ~ 1.18)
        const scale = Math.max(0.44, Math.min(0.76, 0.32 + cm * 0.0086));
        const x = -0.85 + ((idx + 0.5) / n) * 1.70;
        const y = -0.38 + ((idx % 4) / 3.0) * 0.68;
        const z = -3.15 - ((idx * 1.15) % 3.1); // Spacious distant depth distribution!
        const wp = this.pickWaypoint(x, y, z, idx === 0);
        const dx = wp.tx - x, dy = wp.ty - y, dz = wp.tz - z;
        const yaw = Math.atan2(dx, dz);
        const spd = 0.48 + Math.random() * 0.24;
        return {
          idx, cm, species: c.species, scale,
          x, y, z,
          yaw, pitch: 0, roll: 0, yawVel: 0, turnBend: 0,
          speed: spd, baseSpeed: spd, speedRatio: 0.35,
          mode: idx === 0 ? 'hover' : 'glide', // Lead scout hovers calmly, school follows
          modeTimer: 1.2 + Math.random() * 2.4,
          dorsalFlare: idx === 0 ? 0.92 : 0.55,
          pecRow: idx === 0 ? 0.90 : 0.45,
          tx: wp.tx, ty: wp.ty, tz: wp.tz, isFrontPass: wp.isFrontPass,
          swimPhase: Math.random() * Math.PI * 2,
          cruiseTimer: 1.4 + Math.random() * 2.2,
          closeCooldown: 0,
          counted: false, pingAnim: 0
        };
      });
    }
    spawnTailWake() {}
    onPointerDown(px, py) {
      const w = this.app.w || 412, h = this.app.h || 915;
      if (py < 130 || py > h - 105) return;
      const nx = px / w, ny = py / h;
      AudioEngine.vibrate(14);
      // Authentic Black Sea Bream startled reaction: nearby fish flare dorsal spines & flick-turn away, then return!
      const worldX = (nx - 0.5) * 1.9;
      const worldY = (0.5 - ny) * 1.4;
      let startledAny = false;
      for (const f of this.fish) {
        const d = Math.hypot(f.x - worldX, f.y - worldY, (f.z + 2.2) * 0.6);
        if (d < 1.35) {
          f.mode = 'burst';
          f.modeTimer = 0.75 + Math.random() * 0.35;
          f.dorsalFlare = 1.0; // Alert spine flare!
          f.tx = Math.max(-1.1, Math.min(1.1, f.x + (f.x >= worldX ? 0.75 : -0.75)));
          f.ty = Math.max(-0.55, Math.min(0.45, f.y + (Math.random() - 0.5) * 0.35));
          f.tz = Math.max(-5.8, f.z - 1.8);
          f.isFrontPass = false;
          startledAny = true;
        }
      }
      if (startledAny) {
        this.spawnTailWake(nx, ny, 12);
        AudioEngine.noise(0.14, 380, 0.14);
        AudioEngine.vibrate([18, 24, 34]);
      }
    }
    update(dt) {
      this.timer += dt;
      for (const b of this.bubbles) {
        b.y -= b.vy * dt; b.x += Math.sin(this.timer * 2.6 + b.wobble) * 0.008 * dt;
        if (b.y < 0.20) { b.y = 0.86 + Math.random() * 0.06; b.x = b.vent + (Math.random() - 0.5) * 0.05; }
      }
      for (let i = this.wakeBubbles.length - 1; i >= 0; i--) {
        const b = this.wakeBubbles[i];
        b.x += b.vx * dt; b.y += b.vy * dt;
        b.vx *= Math.exp(-3.0 * dt); b.vy = b.vy * Math.exp(-2.2 * dt) - 0.16 * dt;
        b.life -= dt; b.alpha = Math.max(0, b.life * 0.95);
        if (b.life <= 0) this.wakeBubbles.splice(i, 1);
      }
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.r += rp.speed * dt; rp.alpha = Math.max(0, (1 - rp.r / rp.maxR) * 0.65);
        if (rp.r >= rp.maxR) this.ripples.splice(i, 1);
      }

      // Periodically invite one big fish to glide on a natural close-up front-glass arc
      this.nextFrontSweep -= dt;
      if (this.nextFrontSweep <= 0 && this.fish.length) {
        this.nextFrontSweep = 3.2 + Math.random() * 1.4;
        const bigOnes = [...this.fish].sort((a, b) => b.cm - a.cm).slice(0, Math.min(3, this.fish.length));
        const pick = bigOnes[Math.floor(Math.random() * bigOnes.length)];
        if (pick && !pick.isFrontPass) {
          const wp = this.pickWaypoint(pick.x, pick.y, pick.z, true);
          pick.tx = wp.tx; pick.ty = wp.ty; pick.tz = wp.tz; pick.isFrontPass = true;
        }
      }

      const wrapAngle = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

      for (const f of this.fish) {
        if (f.closeCooldown > 0) f.closeCooldown -= dt;
        // Authentic Black Sea Bream behavioral states: calm hover <-> relaxed glide <-> brief burst-turn
        f.modeTimer -= dt;
        if (f.modeTimer <= 0) {
          if (f.mode === 'burst') {
            f.mode = 'glide'; f.modeTimer = 2.2 + Math.random() * 2.2;
          } else if (f.mode === 'hover') {
            f.mode = Math.random() < 0.25 ? 'burst' : 'glide';
            f.modeTimer = f.mode === 'burst' ? (0.55 + Math.random() * 0.35) : (2.4 + Math.random() * 2.5);
          } else {
            const r = Math.random();
            if (r < 0.34 && f.z > -3.8) { f.mode = 'hover'; f.modeTimer = 1.3 + Math.random() * 1.6; }
            else if (r < 0.52) { f.mode = 'burst'; f.modeTimer = 0.55 + Math.random() * 0.35; }
            else { f.mode = 'glide'; f.modeTimer = 2.0 + Math.random() * 2.4; }
          }
        }
        const tSpd = f.mode === 'hover' ? (f.baseSpeed * 0.24)
                   : (f.mode === 'burst' ? (f.baseSpeed * 2.15) : (f.baseSpeed * 0.92));
        f.speed += (tSpd - f.speed) * (1 - Math.exp(-3.2 * dt));

        // Real-time dorsal spine erection/folding & pectoral fin sculling state!
        const targetDorsal = f.mode === 'hover' ? 0.94
                           : (f.mode === 'burst' ? 0.14 : (0.54 + Math.min(0.36, Math.abs(f.yawVel) * 0.24)));
        const targetPec = f.mode === 'hover' ? 0.96
                        : (f.mode === 'burst' ? 0.12 : (0.48 + Math.min(0.40, Math.abs(f.yawVel) * 0.25)));
        f.dorsalFlare += (targetDorsal - f.dorsalFlare) * (1 - Math.exp(-4.5 * dt));
        f.pecRow += (targetPec - f.pecRow) * (1 - Math.exp(-5.0 * dt));

        // 3D Steering vector toward waypoint
        let dx = f.tx - f.x, dy = f.ty - f.y, dz = f.tz - f.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 0.55) {
          // If it just completed a close front-glass pass, smoothly bank back into the tank!
          if (f.isFrontPass && f.z > -2.15 && f.closeCooldown <= 0) {
            f.closeCooldown = 3.2;
            const proj = this.glFish.projectPoint(f.x, f.y, f.z);
            const nw = Math.max(1, this.app.w || 412), nh = Math.max(1, this.app.h || 915);
            this.spawnTailWake(proj.x / nw, proj.y / nh, 14);
                  // Natural underwater tail-sweep feel + gentle haptic pulse when a big fish turns right past the glass!
            if (this.timer - this.lastHapticTs > 1.8) {
              this.lastHapticTs = this.timer;
              AudioEngine.noise(0.18, 320, 0.14);
              AudioEngine.vibrate([22, 32, 46]);
              CameraRig.kick(0.22);
            }
          }
          const wp = this.pickWaypoint(f.x, f.y, f.z, false);
          f.tx = wp.tx; f.ty = wp.ty; f.tz = wp.tz; f.isFrontPass = false;
          dx = f.tx - f.x; dy = f.ty - f.y; dz = f.tz - f.z;
        }

        // 3D Boids: separation + loose Black Sea Bream schooling alignment & cohesion
        let alignX = 0, alignZ = 0, cohX = 0, cohY = 0, cohZ = 0, neigh = 0;
        for (const o of this.fish) {
          if (o === f) continue;
          const sx = f.x - o.x, sy = f.y - o.y, sz = f.z - o.z;
          const sd = Math.hypot(sx, sy, sz);
          if (sd > 0.01 && sd < 0.82) {
            const push = (0.82 - sd) * 1.55;
            dx += (sx / sd) * push; dy += (sy / sd) * push * 0.7; dz += (sz / sd) * push;
          } else if (sd >= 0.82 && sd < 2.2) {
            alignX += Math.sin(o.yaw); alignZ += Math.cos(o.yaw);
            cohX += o.x; cohY += o.y; cohZ += o.z; neigh++;
          }
        }
        if (neigh > 0 && !f.isFrontPass && f.mode !== 'burst') {
          dx += (alignX / neigh) * 0.55 + ((cohX / neigh) - f.x) * 0.18;
          dy += ((cohY / neigh) - f.y) * 0.12;
          dz += (alignZ / neigh) * 0.55 + ((cohZ / neigh) - f.z) * 0.18;
        }

        // Soft tank glass boundary steering (smoothly curves along walls — never jerky bounce!)
        const depthW = 0.72 + Math.min(1, (-f.z - 1.4) / 4.8) * 0.78;
        if (f.x > depthW) dx -= (f.x - depthW) * 3.5;
        if (f.x < -depthW) dx += (-depthW - f.x) * 3.5;
        if (f.y > 0.56) dy -= (f.y - 0.56) * 4.0;
        if (f.y < -0.68) dy += (-0.68 - f.y) * 4.0;
        if (f.z > -1.68) dz -= (f.z + 1.68) * 5.0; // Smoothly bank away from front viewing glass!
        if (f.z < -6.10) dz += (-6.10 - f.z) * 4.0;

        // Compute desired 3D yaw & pitch, then turn smoothly with natural fish turning radius
        const horiz = Math.hypot(dx, dz) + 0.0001;
        const desiredYaw = Math.atan2(dx, dz);
        const desiredPitch = Math.max(-0.42, Math.min(0.42, Math.atan2(-dy, horiz)));

        const yawErr = wrapAngle(desiredYaw - f.yaw);
        const maxTurnRate = 2.05; // Rad/s — silky realistic fish turn speed
        const desiredYawVel = Math.max(-maxTurnRate, Math.min(maxTurnRate, yawErr * 2.4));
        f.yawVel += (desiredYawVel - f.yawVel) * (1 - Math.exp(-5.0 * dt));
        f.yaw = wrapAngle(f.yaw + f.yawVel * dt);

        f.pitch += (desiredPitch - f.pitch) * (1 - Math.exp(-3.6 * dt));
        // Natural banking roll into turns + 3D spine curvature driven by real turning velocity!
        const targetRoll = Math.max(-0.38, Math.min(0.38, -f.yawVel * 0.24));
        f.roll += (targetRoll - f.roll) * (1 - Math.exp(-4.5 * dt));
        const targetBend = Math.max(-1.05, Math.min(1.05, f.yawVel * 0.56));
        f.turnBend += (targetBend - f.turnBend) * (1 - Math.exp(-6.0 * dt));

        // Advance along true 3D forward vector!
        const cp = Math.cos(f.pitch);
        const vx = Math.sin(f.yaw) * cp * f.speed;
        const vy = -Math.sin(f.pitch) * f.speed;
        const vz = Math.cos(f.yaw) * cp * f.speed;

        f.x = Math.max(-1.55, Math.min(1.55, f.x + vx * dt));
        f.y = Math.max(-0.82, Math.min(0.68, f.y + vy * dt));
        f.z = Math.max(-6.35, Math.min(-1.58, f.z + vz * dt));

        f.speedRatio = Math.min(1, (f.speed + Math.abs(f.yawVel) * 0.35) / 1.6);
        f.swimPhase += dt * (5.2 + f.speed * 4.2 + Math.abs(f.yawVel) * 2.8);
        if (f.pingAnim > 0) f.pingAnim = Math.max(0, f.pingAnim - dt * 1.4);
      }

      // Broadcast optical counting cadence (waits calmly for round card to clear)
      if (!this._introHold && (this.phase === 'foe' || this.phase === 'me')) {
        this.scanTimer -= dt;
        if (this.scanTimer <= 0) {
          const next = this.fish.find((f) => !f.counted);
          if (next) {
            next.counted = true; next.pingAnim = 1; this.counted++;
            this.scanTimer = Math.max(0.48, Math.min(0.70, 4.0 / Math.max(1, this.fish.length)));
            AudioEngine.sfxSonar(this.counted); AudioEngine.vibrate(14);
            this.syncStrip(this.phase);
          } else if (this.phase === 'foe') {
            this.phase = 'switch';
            this.syncStrip();
            setTimeout(async () => {
              if (this.app.currentScene !== this) return;
              await HUD.stinger('ROUND 01', '내 어창 카운트', `라이벌 ${this.foeCount}마리 확정 · 내 조과 확인`, 1350);
              if (this.app.currentScene !== this) return;
              this.spawnTank('me', this.app.state.myCatches);
              this.syncStrip();
            }, 1150);
          } else if (this.phase === 'me') {
            this.phase = 'done';
            const pts = ARENA_CONFIG.SCORE_RULES.count(this.myCount, this.foeCount);
            this.app.state.scores.count = pts; this.app.syncTotalScores();
            AudioEngine.sfxLock();
            this.syncStrip();
            const resWord = this.myCount > this.foeCount ? 'WIN' : (this.myCount < this.foeCount ? 'LOSE' : 'DRAW');
            HUD.setStageUi(`
              <div class="r1-result-badge"><span>${resWord}</span><b>+${pts.my} PT</b><span>(${this.myCount} vs ${this.foeCount})</span></div>
              <button class="cta-btn" id="btnNextStage2">NEXT · 대물 계측 →</button>
            `);
            const btn = $('btnNextStage2'); if (btn) btn.onclick = () => this.app.goToStage(1);
          }
        }
      }
    }
    render(ctx, w, h) {
      // 1. Unified Real-Time WebGL Calm Water Surface + Perspective Caustics + 3D Black Sea Bream
      const fishBodyImg = AssetStore.plates.fishBody || AssetStore.getFish('default');
      const fishPecImg = AssetStore.plates.fishPec;
      const tankImg = AssetStore.plates.tank;
      if (this.glFish && this.glFish.renderFishList(this.fish, fishBodyImg, fishPecImg, this.timer, w, h, tankImg)) {
        ctx.drawImage(this.glFish.canvas, 0, 0, w, h);
      } else {
        drawSafeStagePlate(ctx, tankImg, w, h, 0.50, Math.sin(this.timer * 0.26) * 2.2, Math.cos(this.timer * 0.22) * 1.6);
      }

      // 5. Game-Style Crisp Count Badge + Optical Ping Ring on Count
      const isFoe = this.phase === 'foe' || this.phase === 'switch';
      const accent = isFoe ? '#fde047' : '#38bdf8';
      for (const f of this.fish) {
        if (!f.counted) continue;
        const p = this.glFish.projectPoint(f.x, f.y + f.scale * 0.30, f.z);
        if (p.x < 30 || p.x > w - 30 || p.y < 180 || p.y > h * 0.78) continue;
        ctx.save();
        if (f.pingAnim > 0.02) {
          const rad = 14 + (1 - f.pingAnim) * 28;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.strokeStyle = isFoe ? `rgba(253,224,71,${f.pingAnim * 0.85})` : `rgba(56,189,248,${f.pingAnim * 0.85})`;
          ctx.lineWidth = 2.0;
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(4, 12, 24, 0.82)';
        ctx.strokeStyle = accent; ctx.lineWidth = f.pingAnim > 0.1 ? 2.0 : 1.2;
        roundRectPath(ctx, p.x - 15, p.y - 9, 30, 18, 9);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = accent; ctx.font = '900 11px -apple-system, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`#${f.idx + 1}`, p.x, p.y + 0.5);
        ctx.restore();
      }
    }
    exit() {
      const strip = $('tankStrip'); if (strip) strip.classList.remove('show');
      CameraRig.setFocus(1, 0, 0);
    }
  }

  /* =========================================================================
   * 8. SCENE 02 — LidarWeighScene (True 3D Homography Flat-Lying Fish + 1:1 Tail-Tip LiDAR Sync)
   * ========================================================================= */
  class LidarWeighScene {
    constructor(app) {
      this.app = app;
      this.foeBest = app.state.foeCatches[0] || { cm: 0, species: 'default' };
      this.myBest = app.state.myCatches[0] || { cm: 0, species: 'default' };
      this.sub = 'foe_reveal';
      this.t = 0; this.scanCm = 0; this.revealAlpha = 0;
      this.ghostCm = 0; this.recordBroken = false; this.freezeTimer = 0;
      this.breathe = 0; this.waterPhase = 0; this.twitchTimer = 2.4; this.twitchAmt = 0;
      this.maxBoardCm = 60;
      this.foeDispCm = 0; this.myDispCm = 0;
      this._gradedMap = new WeakMap();
      this._shadowMap = new WeakMap();
    }
    enter() {
      HUD.setStage(1, 'ROUND 02 · 대물 계측');
      HUD.clearToast();
      HUD.setStageUi('');
      const strip = $('tankStrip'); if (strip) strip.classList.add('show');
      this.startRound('foe');
    }
    syncStrip(popSide = '') {
      const myEl = $('tankMyCnt'), foeEl = $('tankFoeCnt'), pill = $('tankPhasePill');
      if (myEl) myEl.textContent = this.myDispCm > 0 ? this.myDispCm.toFixed(1) : '--.-';
      if (foeEl) foeEl.textContent = this.foeDispCm > 0 ? this.foeDispCm.toFixed(1) : '--.-';
      if (pill) {
        if (this.sub === 'foe_reveal' || this.sub === 'foe_scan' || this.sub === 'foe_lock') {
          pill.textContent = this.sub === 'foe_lock' ? 'RIVAL LOCKED' : 'RIVAL SCAN';
          pill.className = 'tank-phase-pill foe';
        } else if (this.sub === 'my_lock') {
          pill.textContent = 'COMPLETE';
          pill.className = 'tank-phase-pill done';
        } else if (this.recordBroken) {
          pill.textContent = 'RECORD BREAK';
          pill.className = 'tank-phase-pill done';
        } else {
          pill.textContent = 'MY SCAN';
          pill.className = 'tank-phase-pill me';
        }
      }
      if (popSide === 'me' && myEl) { myEl.classList.remove('pop'); void myEl.offsetWidth; myEl.classList.add('pop'); setTimeout(() => myEl.classList.remove('pop'), 180); }
      if (popSide === 'foe' && foeEl) { foeEl.classList.remove('pop'); void foeEl.offsetWidth; foeEl.classList.add('pop'); setTimeout(() => foeEl.classList.remove('pop'), 180); }
    }
    startRound(who) {
      this.sub = who + '_reveal'; this.t = 0; this.scanCm = 0; this.revealAlpha = 0;
      this.recordBroken = false; this.freezeTimer = 0; this.twitchAmt = 0;
      CameraRig.setFocus(1.03, 0, 0); CameraRig.setSlowMo(1);
      AudioEngine.sfxSpotlight();
      HUD.clearToast();
      this.syncStrip();
    }
    getGradedFish(img) {
      if (!img) return null;
      if (this._gradedMap.has(img)) return this._gradedMap.get(img);
      const iw = img.naturalWidth || 768, ih = img.naturalHeight || 397;
      const c = document.createElement('canvas'); c.width = iw; c.height = ih;
      const g = c.getContext('2d');
      // 1. Night-harbor exposure & contrast match (removes bright white studio cutout look)
      try { g.filter = 'brightness(0.80) contrast(1.12) saturate(0.88)'; } catch (_) {}
      g.drawImage(img, 0, 0, iw, ih);
      try { g.filter = 'none'; } catch (_) {}

      // 2. Directional harbor spotlight + grounded underside shadow + cool sapphire LED bounce rim
      g.globalCompositeOperation = 'source-atop';
      const vg = g.createLinearGradient(0, 0, 0, ih);
      vg.addColorStop(0.00, 'rgba(210, 232, 255, 0.10)');
      vg.addColorStop(0.36, 'rgba(255, 250, 238, 0.03)');
      vg.addColorStop(0.76, 'rgba(4, 14, 28, 0.34)');
      vg.addColorStop(0.95, 'rgba(56, 189, 248, 0.22)');
      g.fillStyle = vg;
      g.fillRect(0, 0, iw, ih);

      // 3. Soft ambient occlusion where snout presses flush against the left 0cm aluminum stopper
      const hg = g.createLinearGradient(0, 0, iw * 0.20, 0);
      hg.addColorStop(0.00, 'rgba(3, 10, 22, 0.28)');
      hg.addColorStop(1.00, 'rgba(3, 10, 22, 0.00)');
      g.fillStyle = hg;
      g.fillRect(0, 0, iw * 0.22, ih);

      g.globalCompositeOperation = 'source-over';
      this._gradedMap.set(img, c);
      return c;
    }
    getShadowFish(img) {
      if (!img) return null;
      if (this._shadowMap.has(img)) return this._shadowMap.get(img);
      const iw = img.naturalWidth || 768, ih = img.naturalHeight || 397;
      const c = document.createElement('canvas'); c.width = iw; c.height = ih;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, iw, ih);
      g.globalCompositeOperation = 'source-in';
      g.fillStyle = 'rgba(2, 6, 14, 0.92)';
      g.fillRect(0, 0, iw, ih);
      g.globalCompositeOperation = 'source-over';
      this._shadowMap.set(img, c);
      return c;
    }
    update(dt) {
      this.waterPhase += dt;
      this.breathe += dt * 2.6;

      this.twitchTimer -= dt;
      if (this.twitchTimer <= 0) {
        this.twitchTimer = 2.6 + Math.random() * 2.4;
        this.twitchAmt = 1.0;
        AudioEngine.sfxTwitch();
      }
      this.twitchAmt = Math.max(0, this.twitchAmt - dt * 3.8);

      if (this._introHold) return;
      if (this.freezeTimer > 0) { this.freezeTimer -= dt; return; }
      this.t += dt;

      if (this.sub === 'foe_reveal' || this.sub === 'my_reveal') {
        this.revealAlpha = Math.min(1, this.t / 0.85);
        CameraRig.setFocus(1.03 - this.revealAlpha * 0.03, 0, 0);
        if (this.t > 1.25) {
          this.sub = this.sub === 'foe_reveal' ? 'foe_scan' : 'my_scan';
          this.t = 0;
          this.syncStrip();
        }
      } else if (this.sub === 'foe_scan') {
        const target = this.foeBest.cm;
        const spd = Math.max(13, target / 2.6);
        this.scanCm = Math.min(target, this.scanCm + spd * dt);
        this.foeDispCm = this.scanCm;
        this.syncStrip();
        if (Math.random() < 0.28) AudioEngine.sfxScanTick(this.scanCm / this.maxBoardCm);
        if (this.scanCm >= target) {
          this.ghostCm = target; this.foeDispCm = target; this.sub = 'foe_lock'; this.t = 0;
          AudioEngine.sfxLock(); CameraRig.flash('#38bdf8', 0.32);
          this.syncStrip('foe');
        }
      } else if (this.sub === 'foe_lock') {
        if (this.t > 1.9 && !this._switchingMy) {
          this._switchingMy = true;
          this._introHold = true;
          HUD.stinger('ROUND 02', '내 대물 계측', `라이벌 ${this.foeBest.cm.toFixed(1)}cm 확정 · 기록 돌파 도전`, 1350).then(() => {
            if (this.app.currentScene !== this) return;
            this._introHold = false;
            this.startRound('my');
          });
        }
      } else if (this.sub === 'my_scan') {
        const target = this.myBest.cm;
        const nearGhost = this.ghostCm > 0 && (this.ghostCm - this.scanCm) < 8.5 && (this.ghostCm - this.scanCm) > -0.6 && target > this.ghostCm - 3;
        if (nearGhost && !this.recordBroken) { CameraRig.setFocus(1.07, -10, -4); CameraRig.setSlowMo(0.32); }
        else if (this.recordBroken) { CameraRig.setSlowMo(1); CameraRig.setFocus(1.02, 0, 0); }
        const spd = Math.max(13, target / 2.75);
        this.scanCm = Math.min(target, this.scanCm + spd * dt);
        this.myDispCm = this.scanCm;
        if (Math.random() < 0.28) AudioEngine.sfxScanTick(this.scanCm / this.maxBoardCm);

        if (!this.recordBroken && this.ghostCm > 0 && this.scanCm > this.ghostCm) {
          this.recordBroken = true; this.freezeTimer = 0.42;
          CameraRig.flash('#fef08a', 0.68); CameraRig.kick(0.60);
          AudioEngine.sfxRecordBreak(); AudioEngine.vibrate([30, 30, 60]);
        }
        this.syncStrip();
        if (this.scanCm >= target) {
          this.sub = 'my_lock'; this.t = 0; this.myDispCm = target;
          CameraRig.setSlowMo(1); CameraRig.setFocus(1, 0, 0);
          if (!this.recordBroken) AudioEngine.sfxLock();
          const pts = ARENA_CONFIG.SCORE_RULES.big(this.myBest.cm, this.foeBest.cm);
          this.app.state.scores.big = pts; this.app.syncTotalScores();
          this.syncStrip('me');
          const resWord = this.myBest.cm > this.foeBest.cm ? 'WIN' : (this.myBest.cm < this.foeBest.cm ? 'LOSE' : 'DRAW');
          HUD.setStageUi(`
            <div class="r1-result-badge"><span>${resWord}</span><b>+${pts.my} PT</b><span>(${this.myBest.cm.toFixed(1)} vs ${this.foeBest.cm.toFixed(1)}cm)</span></div>
            <button class="cta-btn" id="btnNextStage3">NEXT · 목표치 승부 →</button>
          `);
          const btn = $('btnNextStage3'); if (btn) btn.onclick = () => this.app.goToStage(2);
        }
      }
    }
    render(ctx, w, h) {
      // =======================================================================
      // LAYER 1: Night Harbor Backdrop (Boats & Wooden Table 100% STATIC, Pure Ocean Water Ripples!)
      // =======================================================================
      const rect = drawSafeStagePlate(ctx, AssetStore.plates.lidar, w, h, 0.50, 0, 0);
      // Real-time Time-of-Day Atmosphere Sync (Day 07-16 / Sunset 17-19 / Night 20-06)
      const hr = new Date().getHours();
      const tod = (hr >= 7 && hr < 17) ? 'day' : ((hr >= 17 && hr < 20) ? 'sunset' : 'night');
      ctx.save();
      if (tod === 'night') {
        // Deep night tournament atmosphere: dim exterior & booth while keeping glowing aquarium & overhead worklight vivid
        const ng = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
        ng.addColorStop(0.00, 'rgba(3, 10, 24, 0.56)');
        ng.addColorStop(0.46, 'rgba(5, 16, 36, 0.42)');
        ng.addColorStop(0.55, 'rgba(4, 12, 26, 0.28)');
        ng.addColorStop(1.00, 'rgba(3, 9, 20, 0.44)');
        ctx.fillStyle = ng;
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

        // Glowing cyan-teal aquarium radiance behind the weigh-in desk at night
        ctx.globalCompositeOperation = 'screen';
        const aqGlow = ctx.createRadialGradient(
          rect.x + rect.w * 0.50, rect.y + rect.h * 0.38, rect.w * 0.06,
          rect.x + rect.w * 0.50, rect.y + rect.h * 0.38, rect.w * 0.44
        );
        aqGlow.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
        aqGlow.addColorStop(0.6, 'rgba(14, 165, 233, 0.08)');
        aqGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = aqGlow;
        ctx.fillRect(rect.x, rect.y + rect.h * 0.16, rect.w, rect.h * 0.42);
      } else if (tod === 'sunset') {
        // Warm golden-hour coastal sunset pouring into the open weigh-in booth
        const sg = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
        sg.addColorStop(0.00, 'rgba(124, 45, 18, 0.26)');
        sg.addColorStop(0.35, 'rgba(249, 115, 22, 0.18)');
        sg.addColorStop(0.55, 'rgba(251, 146, 60, 0.10)');
        sg.addColorStop(1.00, 'rgba(15, 23, 42, 0.22)');
        ctx.fillStyle = sg;
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      } else {
        // Crisp daytime broadcast contrast (gentle vignette so top HUD & sapphire board stay punchy)
        const dg = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
        dg.addColorStop(0.00, 'rgba(4, 12, 24, 0.28)');
        dg.addColorStop(0.24, 'rgba(4, 12, 24, 0.06)');
        dg.addColorStop(0.55, 'rgba(4, 12, 24, 0.08)');
        dg.addColorStop(1.00, 'rgba(4, 12, 24, 0.26)');
        ctx.fillStyle = dg;
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      }
      ctx.restore();

      // Subtle living caustic shimmer strictly inside the background glass live-well tank (u=0.23..0.77, v=0.31..0.455)
      ctx.save();
      const tx = rect.x + rect.w * 0.235, ty = rect.y + rect.h * 0.315;
      const tw = rect.w * 0.530, th = rect.h * 0.142;
      ctx.beginPath(); ctx.rect(tx, ty, tw, th); ctx.clip();
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 4; i++) {
        const cx = tx + tw * (0.18 + i * 0.22 + Math.sin(this.waterPhase * (0.7 + i * 0.15) + i * 1.9) * 0.07);
        const cy = ty + th * (0.14 + Math.cos(this.waterPhase * 0.9 + i) * 0.05);
        const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, tw * 0.20);
        rg.addColorStop(0, tod === 'night' ? 'rgba(125, 211, 252, 0.18)' : 'rgba(186, 230, 253, 0.13)');
        rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = rg;
        ctx.fillRect(tx, ty, tw, th);
      }
      ctx.restore();

      // =======================================================================
      // LAYER 2: Separate Front-65deg Wet Sapphire 0~60cm Official Measuring Board
      // =======================================================================
      const marginX = Math.max(12, w * 0.038);
      const boardX = marginX;
      const boardW = w - marginX * 2;
      const boardH = Math.min(212, Math.max(168, boardW * 0.47));
      const boardY = Math.max(rect.y + rect.h * 0.542, Math.min(h - boardH - 182, h * 0.542));

      const wallW = Math.max(15, Math.round(boardW * 0.044));
      const rulerX0 = boardX + wallW;         // Exact 0.0 cm inner face of brushed aluminum stopper!
      const rulerPadR = Math.max(14, Math.round(boardW * 0.040));
      const rulerW = boardW - wallW - rulerPadR;
      const cmToX = (cm) => rulerX0 + (Math.max(0, Math.min(this.maxBoardCm, cm)) / this.maxBoardCm) * rulerW;

      ctx.save();
      // 2A. Grounded dark board shadow onto wet wooden table
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.82)';
      ctx.shadowBlur = 22; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 12;
      ctx.fillStyle = '#061120';
      roundRectPath(ctx, boardX, boardY, boardW, boardH, 10);
      ctx.fill();
      ctx.restore();

      // 2B. Dark anodized wet sapphire-navy aluminum deck
      ctx.save();
      roundRectPath(ctx, boardX, boardY, boardW, boardH, 10);
      ctx.clip();
      const deckG = ctx.createLinearGradient(boardX, boardY, boardX, boardY + boardH);
      deckG.addColorStop(0.00, '#0c2038');
      deckG.addColorStop(0.18, '#08172a');
      deckG.addColorStop(0.75, '#061324');
      deckG.addColorStop(1.00, '#091b30');
      ctx.fillStyle = deckG;
      ctx.fillRect(boardX, boardY, boardW, boardH);

      // Overhead broadcast spotlight sheen across wet sapphire mat
      const spotG = ctx.createRadialGradient(
        boardX + boardW * 0.52, boardY + boardH * 0.30, boardW * 0.05,
        boardX + boardW * 0.52, boardY + boardH * 0.45, boardW * 0.62
      );
      spotG.addColorStop(0, 'rgba(125, 211, 252, 0.13)');
      spotG.addColorStop(0.55, 'rgba(56, 189, 248, 0.04)');
      spotG.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = spotG;
      ctx.fillRect(boardX, boardY, boardW, boardH);

      // 2C. Exact 0..60cm Luminous Cyan Precision Grid & Ruler Ticks
      const gridTop = boardY + 14;
      const gridBot = boardY + boardH - 28;
      const gridMid = (gridTop + gridBot) * 0.5;

      // Subtle inner border frame
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(rulerX0, gridTop, rulerW, gridBot - gridTop);

      // Horizontal center measurement spine
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(rulerX0, gridMid); ctx.lineTo(rulerX0 + rulerW, gridMid); ctx.stroke();

      // Exact 1cm, 5cm, 10cm vertical ticks & labels
      for (let cm = 0; cm <= this.maxBoardCm; cm++) {
        const x = cmToX(cm);
        const is10 = cm % 10 === 0;
        const is5 = cm % 5 === 0;
        if (is10) {
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.38)';
          ctx.lineWidth = 1.15;
          ctx.beginPath(); ctx.moveTo(x, gridTop); ctx.lineTo(x, gridBot); ctx.stroke();
          if (cm > 0) {
            ctx.fillStyle = 'rgba(186, 230, 253, 0.90)';
            ctx.font = '800 11.5px -apple-system, sans-serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(String(cm), x, boardY + boardH - 14);
          }
        } else if (is5) {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.30)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(x, gridTop); ctx.lineTo(x, gridTop + 14);
          ctx.moveTo(x, gridBot); ctx.lineTo(x, gridBot - 14);
          ctx.moveTo(x, gridMid - 7); ctx.lineTo(x, gridMid + 7);
          ctx.stroke();
        } else {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.moveTo(x, gridTop); ctx.lineTo(x, gridTop + 7);
          ctx.moveTo(x, gridBot); ctx.lineTo(x, gridBot - 7);
          ctx.stroke();
        }
      }

      // Subtle etched official markings
      ctx.fillStyle = 'rgba(125, 211, 252, 0.42)';
      ctx.font = '800 9px -apple-system, sans-serif';
      ctx.textAlign = 'right'; ctx.textBaseline = 'top';
      ctx.fillText('OFFICIAL LiDAR · 60CM', rulerX0 + rulerW - 4, boardY + 3);

      // 2D. 3D Brushed Aluminum 0cm Head-Stopper Wall on exact left edge
      const wallG = ctx.createLinearGradient(boardX, boardY, boardX + wallW, boardY);
      wallG.addColorStop(0.00, '#64748b');
      wallG.addColorStop(0.28, '#e2e8f0');
      wallG.addColorStop(0.62, '#cbd5e1');
      wallG.addColorStop(0.88, '#94a3b8');
      wallG.addColorStop(1.00, '#475569');
      ctx.fillStyle = wallG;
      ctx.fillRect(boardX, boardY, wallW, boardH);

      // Crisp specular edge & soft cast shadow from aluminum wall onto 0..2cm
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.fillRect(boardX + wallW - 1.5, boardY, 1.5, boardH);
      const wallSh = ctx.createLinearGradient(rulerX0, boardY, rulerX0 + 14, boardY);
      wallSh.addColorStop(0, 'rgba(0, 0, 0, 0.48)');
      wallSh.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = wallSh;
      ctx.fillRect(rulerX0, boardY, 14, boardH);

      ctx.fillStyle = '#0f172a';
      ctx.font = '900 10px -apple-system, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('0', boardX + wallW * 0.5, boardY + boardH - 14);
      ctx.restore();

      // Crisp outer machined rim highlight on board
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
      ctx.lineWidth = 1.4;
      roundRectPath(ctx, boardX, boardY, boardW, boardH, 10);
      ctx.stroke();
      ctx.restore();

      // =======================================================================
      // LAYER 3: Angle-Matched Clean-Cutout Plump Black Sea Bream (0cm -> activeCatch.cm 1:1!)
      // =======================================================================
      const activeCatch = this.sub.startsWith('foe') ? this.foeBest : this.myBest;
      const img = AssetStore.plates.lidarFish || AssetStore.getFish(activeCatch.species);
      const fishCenterY = gridMid + 2;

      if (img && activeCatch.cm > 0 && this.revealAlpha > 0.01) {
        const iw = img.naturalWidth || 820, ih = img.naturalHeight || 427;
        // Exact measured opaque snout & furthest tail tip in clean fish_v10_lidar.b64
        const uNose = 0.0061, uTail = 0.9939;
        const vCenter = 0.50;
        const targetSpanPx = Math.max(40, cmToX(activeCatch.cm) - cmToX(0));
        const uScale = targetSpanPx / ((uTail - uNose) * iw);
        const drawW = iw * uScale;
        const drawH = ih * uScale;
        const drawX = cmToX(0) - uNose * drawW;
        const drawY = fishCenterY - vCenter * drawH;

        const graded = this.getGradedFish(img);
        const shadow = this.getShadowFish(img);
        const breath = 1 + Math.sin(this.breathe * 1.4) * 0.006;

        ctx.save();
        ctx.globalAlpha = this.revealAlpha;

        // 3A. Soft grounded contact shadow directly beneath plump fish onto wet sapphire deck
        if (shadow) {
          ctx.save();
          ctx.globalAlpha = this.revealAlpha * 0.54;
          try { ctx.filter = 'blur(6px)'; } catch (_) {}
          ctx.drawImage(shadow, drawX + 2, drawY + 8, drawW, drawH * 0.96);
          try { ctx.filter = 'none'; } catch (_) {}
          ctx.restore();
        }

        // 3B. Razor-clean plump Black Sea Bream (ZERO shear, ZERO tilt mismatch, 1:1 ruler alignment!)
        ctx.save();
        ctx.translate(drawX, fishCenterY);
        ctx.scale(1, breath);
        ctx.drawImage(graded || img, 0, -vCenter * drawH, drawW, drawH);
        ctx.restore();

        ctx.restore();
      }

      // =======================================================================
      // 4. Opponent Ghost Record Line — Razor-Vertical at exact cmToX(ghostCm)
      // =======================================================================
      if (this.ghostCm > 0 && !this.sub.startsWith('foe')) {
        const gx = cmToX(this.ghostCm);
        const gTopY = boardY - 6;
        const gBotY = boardY + boardH + 4;
        ctx.save();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = this.recordBroken ? '#34d399' : '#fbbf24';
        ctx.lineWidth = 2.0;
        ctx.shadowColor = this.recordBroken ? '#34d399' : '#fbbf24'; ctx.shadowBlur = 10;
        ctx.beginPath(); ctx.moveTo(gx, gTopY); ctx.lineTo(gx, gBotY); ctx.stroke();
        ctx.setLineDash([]); ctx.shadowBlur = 0;

        const px = Math.max(62, Math.min(w - 62, gx));
        ctx.fillStyle = this.recordBroken ? 'rgba(16, 185, 129, 0.95)' : 'rgba(180, 83, 9, 0.95)';
        roundRectPath(ctx, px - 54, gTopY - 28, 108, 24, 5); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = '900 12.5px -apple-system, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(this.recordBroken ? `✓ BREAK ${this.ghostCm.toFixed(1)}` : `TARGET ${this.ghostCm.toFixed(1)}`, px, gTopY - 16);
        ctx.restore();
      }

      // =======================================================================
      // 5. High-Precision Vertical Optical LiDAR Laser — 1px Exact Caudal Tip Sync!
      // =======================================================================
      if (this.scanCm > 0) {
        const lx = cmToX(this.scanCm);
        const lTopY = boardY - 10;
        const lBotY = boardY + boardH + 8;
        const isFoe = this.sub.startsWith('foe');
        const coreCol = isFoe ? '#e0f2fe' : '#fef9c3';
        const glowCol = isFoe ? '#38bdf8' : '#f59e0b';
        const flareTex = isFoe ? AssetStore.fx.flareCyan : AssetStore.fx.flareGold;

        ctx.save();
        // Volumetric laser halo
        ctx.strokeStyle = isFoe ? 'rgba(56, 189, 248, 0.28)' : 'rgba(251, 191, 36, 0.32)';
        ctx.lineWidth = 9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(lx, lTopY); ctx.lineTo(lx, lBotY); ctx.stroke();

        // Razor-sharp vertical optical laser core
        ctx.strokeStyle = coreCol; ctx.lineWidth = 2.0; ctx.shadowColor = glowCol; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.moveTo(lx, lTopY); ctx.lineTo(lx, lBotY); ctx.stroke();
        ctx.shadowBlur = 0;

        // Soft optical bloom directly on the tail-tip height
        if (flareTex) {
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = 0.68;
          ctx.drawImage(flareTex, lx - 30, fishCenterY - 30, 60, 60);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 1;
        }

        // Crisp Sports-Mix Broadcast AR Readout Callout
        const boxW = 114, boxH = 34;
        const bx = Math.max(14, Math.min(w - boxW - 14, lx - boxW * 0.5));
        const by = Math.min(h - 186, lBotY + 10);
        ctx.strokeStyle = isFoe ? '#38bdf8' : '#fde047'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(lx, lBotY); ctx.lineTo(bx + boxW * 0.5, by); ctx.stroke();

        ctx.fillStyle = 'rgba(5, 14, 28, 0.92)';
        roundRectPath(ctx, bx, by, boxW, boxH, 5); ctx.fill();
        ctx.strokeStyle = isFoe ? '#38bdf8' : '#fde047'; ctx.lineWidth = 1.8;
        const c = 9;
        ctx.beginPath();
        ctx.moveTo(bx, by + c); ctx.lineTo(bx, by); ctx.lineTo(bx + c, by);
        ctx.moveTo(bx + boxW - c, by); ctx.lineTo(bx + boxW, by); ctx.lineTo(bx + boxW, by + c);
        ctx.moveTo(bx, by + boxH - c); ctx.lineTo(bx, by + boxH); ctx.lineTo(bx + c, by + boxH);
        ctx.moveTo(bx + boxW - c, by + boxH); ctx.lineTo(bx + boxW, by + boxH); ctx.lineTo(bx + boxW, by + boxH - c);
        ctx.stroke();

        ctx.fillStyle = '#fff'; ctx.font = '900 17.5px -apple-system, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(`${this.scanCm.toFixed(1)} cm`, bx + boxW * 0.5, by + boxH * 0.5);
        ctx.restore();
      }

      if (this.recordBroken && (this.sub === 'my_scan' || this.freezeTimer > 0)) {
        ctx.save();
        ctx.textAlign = 'center'; ctx.fillStyle = '#fef08a';
        ctx.shadowColor = 'rgba(245, 158, 11, 0.95)'; ctx.shadowBlur = 22;
        ctx.font = '900 25px -apple-system, sans-serif';
        ctx.fillText('★ RECORD BREAK ★', w * 0.5, h * 0.28);
        ctx.restore();
      }
    }
    exit() {
      const strip = $('tankStrip'); if (strip) strip.classList.remove('show');
      CameraRig.setFocus(1, 0, 0); CameraRig.setSlowMo(1);
    }
  }

  /* =========================================================================
   * 9. SCENE 03 — DrumShowdownScene (Elevated Main Championship Stage + Real Chrome Lever Sprite!)
   * ========================================================================= */
  class DrumShowdownScene {
    constructor(app) {
      this.app = app; this.sub = 'pick';
      this.selected = new Set(); this.mySum = 0; this.foeSum = this.computeFoeBlindSum();
      this.targetMy = 0; this.targetFoe = 0; this.targetTotal = 0;
      this.reels = [
        { pos: 0, vel: 0, target: 0, locked: false, lockAt: 1.25 },
        { pos: 0, vel: 0, target: 0, locked: false, lockAt: 1.95 },
        { pos: 0, vel: 0, target: 0, locked: false, lockAt: 2.65 },
        { pos: 0, vel: 0, target: 0, locked: false, lockAt: 3.90 }
      ];
      this.spinTime = 0;
      this.leverPull = 0; // 0 (upright) -> 1 (full long arc pull!)
      this.draggingLever = false; this.dragStartY = 0; this.lastHapticStep = 0;
      this.leverZone = null; this.trackAnim = 0; this.t = 0;
      this.autoPreselect();
    }
    computeFoeBlindSum() {
      const sorted = this.app.state.foeCatches.slice().sort((a, b) => b.cm - a.cm);
      let s = 0; const aim = 92 + Math.random() * 44;
      for (const c of sorted) {
        if (s + c.cm <= ARENA_CONFIG.MAX_COMBINED_CM && Math.abs(s + c.cm - aim) < Math.abs(s - aim)) s += c.cm;
      }
      if (s === 0 && sorted[0]) s = Math.min(ARENA_CONFIG.MAX_COMBINED_CM, sorted[0].cm);
      return Number(s.toFixed(1));
    }
    autoPreselect() {
      let s = 0;
      this.app.state.myCatches.forEach((c, i) => { if (s + c.cm <= 115) { this.selected.add(i); s += c.cm; } });
      if (this.selected.size === 0 && this.app.state.myCatches.length) { this.selected.add(0); s = this.app.state.myCatches[0].cm; }
      this.mySum = Number(s.toFixed(1));
    }
    enter() {
      HUD.setStage(2, 'FINAL · 목표치 승부');
      HUD.toast('어창 조합 제출 · 목표치에 가까울수록 승리!', `${this.mySum.toFixed(1)} cm`);
      this.renderPickUi();
    }
    renderPickUi() {
      const catches = this.app.state.myCatches;
      const pct = Math.min(100, (this.mySum / ARENA_CONFIG.MAX_COMBINED_CM) * 100);
      const chips = catches.map((c, i) => {
        const isSel = this.selected.has(i);
        const wouldOver = !isSel && (this.mySum + c.cm > ARENA_CONFIG.MAX_COMBINED_CM + 0.01);
        return `<button class="fish-chip ${isSel ? 'sel' : ''} ${wouldOver ? 'dis' : ''}" data-idx="${i}">🐟 ${c.cm.toFixed(1)}cm</button>`;
      }).join('');
      HUD.setStageUi(`
        <div class="pick-strip">
          <div class="pick-head">
            <span class="pick-title">감으로 합계 선택 (최대 198cm)</span>
            <span class="pick-sum">${this.mySum.toFixed(1)} <small>/ 198 cm</small></span>
          </div>
          <div class="pick-gauge"><div class="pick-gauge-fill" style="width:${pct}%"></div></div>
          <div class="pick-row">${chips}</div>
          <button class="cta-btn" id="btnLockSum" ${this.mySum <= 0 ? 'disabled' : ''}>합계 ${this.mySum.toFixed(1)}cm 확정 · 슬롯 레버 개방</button>
        </div>
      `);
      document.querySelectorAll('.fish-chip').forEach((el) => {
        el.onclick = () => {
          const i = Number(el.dataset.idx);
          if (this.selected.has(i)) this.selected.delete(i);
          else if (this.mySum + catches[i].cm <= ARENA_CONFIG.MAX_COMBINED_CM + 0.01) this.selected.add(i);
          let s = 0; this.selected.forEach((idx) => { s += catches[idx].cm; });
          this.mySum = Number(s.toFixed(1));
          AudioEngine.tone(this.selected.has(i) ? 560 : 340, 0.055, 'sine', 0.08); AudioEngine.vibrate(10);
          HUD.toast('어창 조합 선택 중 (198cm 이하)', `${this.mySum.toFixed(1)} cm`);
          this.renderPickUi();
        };
      });
      const lockBtn = $('btnLockSum'); if (lockBtn) lockBtn.onclick = () => this.lockSubmission();
    }
    lockSubmission() {
      this.sub = 'ready'; AudioEngine.sfxLock(); AudioEngine.vibrate([18, 20, 28]); CameraRig.flash('#eab308', 0.35);
      this.targetMy = 15 + Math.floor(Math.random() * 85);
      this.targetFoe = 15 + Math.floor(Math.random() * 85);
      this.targetTotal = this.targetMy + this.targetFoe;
      const digits = [Math.floor(this.targetMy / 10), this.targetMy % 10, Math.floor(this.targetFoe / 10), this.targetFoe % 10];
      this.reels.forEach((r, i) => { r.target = digits[i]; r.locked = false; r.vel = 0; });
      HUD.toast(`내 합계 ${this.mySum.toFixed(1)}cm 확정 · 우측 레버를 끝까지 당기세요!`, 'PULL ▼');
      HUD.setStageUi(`<div class="cta-hint">▼ 우측 크롬 레버를 아래로 길게 끌어당기세요 ▼</div>`);
    }
    triggerSpin() {
      if (this.sub !== 'ready') return;
      this.sub = 'spinning'; this.spinTime = 0; this.leverPull = 1;
      AudioEngine.sfxLeverLatch();
      AudioEngine.vibrate([40, 25, 80]);
      CameraRig.kick(0.75); CameraRig.flash('#fef08a', 0.45);
      HUD.setStageUi('');
      this.reels.forEach((r, i) => { r.vel = 24 + i * 2.8; r.locked = false; });
      HUD.toast('공식 198cm 합산 드럼 회전 중!', 'LIVE');
    }
    onPointerDown(x, y) {
      if (this.sub !== 'ready' || !this.leverZone) return;
      const lz = this.leverZone;
      if (x >= lz.x - 52 && x <= lz.x + lz.w + 56 && y >= lz.y - 44 && y <= lz.y + lz.h + 56) {
        this.draggingLever = true; this.dragStartY = y - this.leverPull * lz.h; this.lastHapticStep = 0;
        AudioEngine.vibrate(14); AudioEngine.sfxLeverStep(0.1);
      }
    }
    onPointerMove(x, y) {
      if (!this.draggingLever || !this.leverZone) return;
      const lz = this.leverZone;
      this.leverPull = Math.max(0, Math.min(1, (y - this.dragStartY) / lz.h));
      const step = Math.floor(this.leverPull * 8);
      if (step > this.lastHapticStep) {
        this.lastHapticStep = step;
        AudioEngine.sfxLeverStep(this.leverPull);
        AudioEngine.vibrate(12 + step * 3);
        CameraRig.kick(0.08 + this.leverPull * 0.14);
      }
      if (this.leverPull >= 0.86) { this.draggingLever = false; this.triggerSpin(); }
    }
    onPointerUp() {
      if (!this.draggingLever) return;
      this.draggingLever = false;
      if (this.leverPull >= 0.72) this.triggerSpin();
      else { AudioEngine.sfxLeverRecoil(); AudioEngine.vibrate(18); }
    }
    update(dt) {
      this.t += dt;
      if (!this.draggingLever && this.leverPull > 0) {
        this.leverPull = Math.max(0, this.leverPull - dt * (this.sub === 'ready' ? 5.5 : 2.2));
      }
      if (this.sub === 'spinning') {
        this.spinTime += dt;
        let allLocked = true;
        this.reels.forEach((r, i) => {
          if (r.locked) return;
          allLocked = false;
          const rem = r.lockAt - this.spinTime;
          if (rem <= 0) {
            r.locked = true; r.pos = r.target; r.vel = 0;
            AudioEngine.sfxReelLock(i); AudioEngine.vibrate(i === 3 ? [40, 25, 80] : 26);
            CameraRig.kick(i === 3 ? 0.75 : 0.30);
            if (i === 3) CameraRig.flash('#fef08a', 0.65);
          } else {
            const slowFactor = (i === 3 && rem < 1.15) ? Math.max(0.14, rem / 1.15) : Math.min(1, rem * 1.35);
            const prevInt = Math.floor(r.pos);
            r.pos = (r.pos + r.vel * slowFactor * dt) % 10;
            if (Math.floor(r.pos) !== prevInt) {
              AudioEngine.sfxRatchet(0.9 + i * 0.12);
              if (i === 3 && rem < 1.1) AudioEngine.vibrate(10);
            }
          }
        });
        if (allLocked) {
          this.sub = 'locked'; this.trackAnim = 0;
          const res = ARENA_CONFIG.SCORE_RULES.drum(this.mySum, this.foeSum, this.targetTotal);
          this.app.state.scores.drum = res;
          this.app.state.drumDetail = { target: this.targetTotal, mySum: this.mySum, foeSum: this.foeSum, myDiff: res.myDiff, foeDiff: res.foeDiff };
          this.app.syncTotalScores();
          const win = res.myDiff <= res.foeDiff;
          HUD.toast(`공동 목표 ${this.targetTotal}cm · ${win ? this.app.state.myName : this.app.state.foeName} 근접 승리!`, `+${res.my}점`);
          HUD.setStageUi(`<button class="cta-btn" id="btnShowCeremony">최종 승패 · 랭킹 포인트 결과 보기 →</button>`);
          const btn = $('btnShowCeremony'); if (btn) btn.onclick = () => this.app.showCeremony();
        }
      } else if (this.sub === 'locked') {
        this.trackAnim = Math.min(1, this.trackAnim + dt * 2.0);
      }
    }
    render(ctx, w, h) {
      // 1. Elevated Main Championship Stage + Ultra-Photorealistic Luxury 4-Reel Slot Machine
      const rect = drawSafeStagePlate(ctx, AssetStore.plates.drum, w, h, 0.50, Math.sin(this.t * 0.3) * 2, 0);

      // 2. Dynamic Moving Stage Spotlights & Optical Lens Glare
      drawPhotorealStageLighting(ctx, rect, w, h, this.t, this.sub === 'spinning' ? 1.4 : 1.05);

      const px = (u) => rect.x + u * rect.w;
      const py = (v) => rect.y + v * rect.h;

      // 3. Render 4 Curved Metallic Reels inside the luxury machine's exact recessed windows!
      const windows = [
        { u0: 0.275, u1: 0.354 },
        { u0: 0.382, u1: 0.460 },
        { u0: 0.538, u1: 0.616 },
        { u0: 0.644, u1: 0.722 }
      ];
      const v0 = 0.432, v1 = 0.558;

      // Integrated Hardware LED Bezel Nameplates directly above left & right drum pairs
      const drawBezelPlate = (uL, uR, label, accent, textCol) => {
        const bx = px(uL), bw = px(uR) - bx;
        const bh = Math.max(20, Math.min(26, rect.h * 0.027));
        const by = py(v0) - bh - 5;
        ctx.save();
        roundRectPath(ctx, bx, by, bw, bh, 4);
        const pg = ctx.createLinearGradient(bx, by, bx, by + bh);
        pg.addColorStop(0, '#0a1324');
        pg.addColorStop(0.5, '#132036');
        pg.addColorStop(1, '#070d1a');
        ctx.fillStyle = pg;
        ctx.fill();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
        ctx.lineWidth = 1;
        ctx.stroke();
        // Top hardware LED bar
        ctx.fillStyle = accent;
        ctx.fillRect(bx + 4, by + 1, bw - 8, 2.2);
        ctx.clip();
        ctx.fillStyle = textCol;
        const fSz = Math.max(10.5, Math.min(12.5, Math.floor(bw * 0.135)));
        ctx.font = `900 ${fSz}px -apple-system, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,0.85)'; ctx.shadowBlur = 4;
        ctx.fillText(label, bx + bw * 0.5, by + bh * 0.56);
        ctx.restore();
      };
      drawBezelPlate(0.275, 0.460, this.app.state.myName, '#38bdf8', '#e0f2fe');
      drawBezelPlate(0.538, 0.722, this.app.state.foeName, '#f59e0b', '#fef3c7');

      this.reels.forEach((r, idx) => {
        const win = windows[idx];
        const rx = px(win.u0), ry = py(v0);
        const rw = px(win.u1) - rx, rh = py(v1) - ry;

        ctx.save();
        roundRectPath(ctx, rx, ry, rw, rh, 4);
        ctx.clip();

        const rg = ctx.createLinearGradient(rx, ry, rx, ry + rh);
        rg.addColorStop(0, '#04070d'); rg.addColorStop(0.22, '#141c28');
        rg.addColorStop(0.50, '#263244'); rg.addColorStop(0.78, '#141c28'); rg.addColorStop(1, '#04070d');
        ctx.fillStyle = rg; ctx.fillRect(rx, ry, rw, rh);

        const baseDigit = Math.floor(r.pos), frac = r.pos - baseDigit, stepH = rh * 0.54;
        ctx.font = `900 ${Math.round(rh * 0.48)}px -apple-system, sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (let k = -1; k <= 1; k++) {
          const d = (baseDigit + k + 10) % 10;
          const dy = ry + rh * 0.5 + (k - frac) * stepH;
          ctx.globalAlpha = Math.max(0.14, 1 - Math.abs(k - frac) * 0.78);
          ctx.fillStyle = r.locked ? '#fef08a' : '#ffffff';
          ctx.shadowColor = r.locked ? 'rgba(234,179,8,0.75)' : 'rgba(0,0,0,0.85)';
          ctx.shadowBlur = r.locked ? 12 : 4;
          ctx.fillText(this.sub === 'pick' ? '•' : String(d), rx + rw * 0.5, dy);
        }
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;

        const cyl = ctx.createLinearGradient(rx, ry, rx, ry + rh);
        cyl.addColorStop(0, 'rgba(0,0,0,0.78)'); cyl.addColorStop(0.24, 'rgba(0,0,0,0)');
        cyl.addColorStop(0.76, 'rgba(0,0,0,0)'); cyl.addColorStop(1, 'rgba(0,0,0,0.78)');
        ctx.fillStyle = cyl; ctx.fillRect(rx, ry, rw, rh);
        if (r.locked) { ctx.strokeStyle = 'rgba(254, 240, 138, 0.9)'; ctx.lineWidth = 2; ctx.strokeRect(rx + 1, ry + 1, rw - 2, rh - 2); }
        ctx.restore();
      });

      // 4. Lower Recessed Dark Glass Telemetry Display (High-Contrast Target / Status)
      const gx = px(0.270), gy = py(0.588), gw = px(0.728) - gx, gh = py(0.628) - gy;
      ctx.save();
      roundRectPath(ctx, gx, gy, gw, gh, 5);
      ctx.fillStyle = 'rgba(4, 11, 22, 0.94)'; ctx.fill();
      ctx.strokeStyle = this.sub === 'locked' ? 'rgba(254, 240, 138, 0.65)' : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.2; ctx.stroke();
      ctx.clip();

      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (this.sub === 'locked') {
        ctx.fillStyle = '#fef08a';
        ctx.shadowColor = 'rgba(234, 179, 8, 0.55)'; ctx.shadowBlur = 10;
        ctx.font = `900 ${Math.max(13, Math.min(16, Math.floor(gw / 11.5)))}px -apple-system, sans-serif`;
        ctx.fillText(`공식 목표  ${this.targetTotal} cm`, gx + gw * 0.5, gy + gh * 0.52);
      } else {
        ctx.fillStyle = this.sub === 'spinning' ? '#fef08a' : '#bae6fd';
        ctx.font = `900 ${Math.max(11, Math.min(13.5, Math.floor(gw / 15.5)))}px -apple-system, sans-serif`;
        const msg = this.sub === 'spinning' ? '공식 목표치 추첨 중...' : `내 제출 ${this.mySum.toFixed(1)}cm · MAX 198cm`;
        ctx.fillText(msg, gx + gw * 0.5, gy + gh * 0.52);
      }
      ctx.restore();

      // 4B. Intuitive Left (MY) vs Right (RIVAL) Score Comparison Cards Once Target Is Locked!
      if (this.sub === 'locked') {
        const res = this.app.state.scores.drum;
        const p = Math.min(1, this.trackAnim);
        const ease = 1 - Math.pow(1 - p, 3);
        const myWin = res.myDiff <= res.foeDiff;
        const foeWin = res.foeDiff < res.myDiff;

        const padX = Math.max(12, w * 0.036);
        const gap = 10;
        const cardW = (w - padX * 2 - gap) * 0.5;
        const cardH = Math.min(138, Math.max(116, h * 0.165));
        const cardY = Math.min(h - cardH - 86, gy + gh + 14) + (1 - ease) * 18;

        const drawScoreCard = (cx, name, sumCm, diffCm, pts, isWin, isMe) => {
          const accent = isMe ? '#38bdf8' : '#f59e0b';
          const textHi = isMe ? '#bae6fd' : '#fef08a';
          const bgTop = isMe ? 'rgba(6, 20, 38, 0.94)' : 'rgba(26, 18, 8, 0.94)';
          const bgBot = 'rgba(4, 9, 18, 0.96)';

          ctx.save();
          ctx.globalAlpha = ease;
          roundRectPath(ctx, cx, cardY, cardW, cardH, 12);
          const cg = ctx.createLinearGradient(cx, cardY, cx, cardY + cardH);
          cg.addColorStop(0, bgTop); cg.addColorStop(1, bgBot);
          ctx.fillStyle = cg; ctx.fill();
          ctx.strokeStyle = isWin ? accent : 'rgba(148, 163, 184, 0.28)';
          ctx.lineWidth = isWin ? 2 : 1.1;
          ctx.stroke();

          // Top colored bar
          ctx.fillStyle = accent;
          roundRectPath(ctx, cx + 10, cardY, cardW - 20, 3, 2); ctx.fill();

          // Row 1: Player Name + WIN badge
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '900 12.5px -apple-system, sans-serif';
          ctx.fillText(name.slice(0, 7), cx + 12, cardY + 21);

          if (isWin) {
            const bw = 42, bh = 18, bx = cx + cardW - bw - 10, by = cardY + 12;
            roundRectPath(ctx, bx, by, bw, bh, 5);
            ctx.fillStyle = isMe ? 'rgba(56, 189, 248, 0.24)' : 'rgba(245, 158, 11, 0.26)';
            ctx.fill();
            ctx.strokeStyle = accent; ctx.lineWidth = 1; ctx.stroke();
            ctx.fillStyle = textHi;
            ctx.font = '900 10px -apple-system, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('WIN', bx + bw * 0.5, by + bh * 0.53);
          }

          // Row 2: Large Submitted cm Score
          ctx.textAlign = 'left';
          ctx.fillStyle = '#ffffff';
          ctx.font = `900 ${Math.round(Math.min(27, cardW * 0.165))}px -apple-system, sans-serif`;
          ctx.shadowColor = isMe ? 'rgba(56,189,248,0.4)' : 'rgba(245,158,11,0.4)';
          ctx.shadowBlur = 10;
          ctx.fillText(`${(sumCm * ease).toFixed(1)}`, cx + 12, cardY + 54);
          const numW = ctx.measureText(`${(sumCm * ease).toFixed(1)}`).width;
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#94a3b8';
          ctx.font = '800 12px -apple-system, sans-serif';
          ctx.fillText('cm', cx + 15 + numW, cardY + 58);

          // Row 3: Difference & Points Earned
          ctx.fillStyle = diffCm <= 5 ? '#34d399' : '#cbd5e1';
          ctx.font = '800 12px -apple-system, sans-serif';
          ctx.textAlign = 'left';
          const diffLabel = diffCm < 0.05 ? '정확 일치!' : `오차 ±${diffCm.toFixed(1)}cm`;
          ctx.fillText(diffLabel, cx + 12, cardY + 84);

          ctx.fillStyle = textHi;
          ctx.font = '900 15px -apple-system, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(`+${Math.round(pts * ease)} PT`, cx + cardW - 12, cardY + 84);

          // Row 4: Proximity Meter Bar
          const mx = cx + 12, my = cardY + cardH - 18, mw = cardW - 24, mh = 6;
          roundRectPath(ctx, mx, my, mw, mh, 3);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.12)'; ctx.fill();
          const prox = Math.max(0.08, Math.min(1, (pts / 100))) * ease;
          roundRectPath(ctx, mx, my, mw * prox, mh, 3);
          ctx.fillStyle = accent; ctx.fill();

          ctx.restore();
        };

        drawScoreCard(padX, this.app.state.myName, this.mySum, res.myDiff, res.my, myWin, true);
        drawScoreCard(padX + cardW + gap, this.app.state.foeName, this.foeSum, res.foeDiff, res.foe, foeWin, false);
      }

      // 5. Authentic Front-Facing 3D Vertical Pull-Down Lever (Pulls Straight Down — Zero Sideways Swing!)
      const pivotX = Math.min(w - 28, px(0.834));
      const pivotY = py(0.498);
      const leverTravel = Math.min(92, rect.h * 0.105);
      // Generous vertical drag hitbox along the right flank
      this.leverZone = { x: pivotX - 28, y: pivotY - leverTravel - 26, w: 62, h: leverTravel * 2 + 52 };

      const pull = this.leverPull; // 0 (top) -> 1 (bottom)
      const theta = pull * Math.PI;
      const knobY = pivotY - leverTravel * Math.cos(theta);
      const zDepth = Math.sin(theta); // 0 at top/bottom, 1 when pulled forward at midpoint
      const knobX = pivotX + zDepth * 3;
      const knobR = (13.5 + zDepth * 4.8);

      ctx.save();
      // 5A. Recessed vertical brushed-metal track housing on machine right side
      const slotW = 14, slotH = leverTravel * 1.45;
      roundRectPath(ctx, pivotX - slotW * 0.5 - 3, pivotY - slotH * 0.5 - 3, slotW + 6, slotH + 6, 9);
      const hsg = ctx.createLinearGradient(pivotX - 10, pivotY, pivotX + 10, pivotY);
      hsg.addColorStop(0, '#1e293b'); hsg.addColorStop(0.5, '#475569'); hsg.addColorStop(1, '#0f172a');
      ctx.fillStyle = hsg; ctx.fill();
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)'; ctx.lineWidth = 1; ctx.stroke();

      roundRectPath(ctx, pivotX - 4.5, pivotY - slotH * 0.5 + 3, 9, slotH - 6, 4.5);
      ctx.fillStyle = '#020612'; ctx.fill();

      // Hub socket collar at pivot
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, 8.5, 0, Math.PI * 2);
      const hubG = ctx.createRadialGradient(pivotX - 2, pivotY - 2, 1, pivotX, pivotY, 9);
      hubG.addColorStop(0, '#cbd5e1'); hubG.addColorStop(0.6, '#475569'); hubG.addColorStop(1, '#0f172a');
      ctx.fillStyle = hubG; ctx.fill();

      // 5B. 3D Foreshortened Chrome Shaft (vertical straight-down travel)
      const shaftW = 6.5 + zDepth * 2.5;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.72)'; ctx.shadowBlur = 8; ctx.shadowOffsetX = 2; ctx.shadowOffsetY = 4;
      const shG = ctx.createLinearGradient(pivotX - shaftW, pivotY, pivotX + shaftW, pivotY);
      shG.addColorStop(0, '#475569'); shG.addColorStop(0.35, '#f8fafc'); shG.addColorStop(0.7, '#94a3b8'); shG.addColorStop(1, '#1e293b');
      ctx.strokeStyle = shG;
      ctx.lineWidth = shaftW;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(knobX, knobY);
      ctx.stroke();
      ctx.restore();

      // 5C. Optical gold pulse behind grip when armed
      if (this.sub === 'ready' && AssetStore.fx.flareGold) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.45 + 0.30 * Math.sin(this.t * 5);
        const fSz = knobR * 5.2;
        ctx.drawImage(AssetStore.fx.flareGold, knobX - fSz * 0.5, knobY - fSz * 0.5, fSz, fSz);
        ctx.restore();
      }

      // 5D. Brushed-Gold Spherical Grip Ball
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 5;
      ctx.beginPath();
      ctx.arc(knobX, knobY, knobR, 0, Math.PI * 2);
      const ballG = ctx.createRadialGradient(
        knobX - knobR * 0.34, knobY - knobR * 0.34, knobR * 0.1,
        knobX, knobY, knobR
      );
      ballG.addColorStop(0, '#fffbeb');
      ballG.addColorStop(0.28, '#fde047');
      ballG.addColorStop(0.68, '#ca8a04');
      ballG.addColorStop(1, '#422006');
      ctx.fillStyle = ballG;
      ctx.fill();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)'; ctx.lineWidth = 1; ctx.stroke();
      ctx.restore();

      // 5E. Subtle animated downward pull cue when ready
      if (this.sub === 'ready' && !this.draggingLever) {
        const pulse = (this.t * 1.9) % 1;
        const cueY = knobY + knobR + 12 + pulse * 26;
        ctx.save();
        ctx.globalAlpha = Math.sin(pulse * Math.PI) * 0.92;
        ctx.fillStyle = '#fef08a';
        ctx.font = '900 14px -apple-system, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('▼', pivotX, cueY);
        ctx.restore();
      }
      ctx.restore();
    }
    exit() {}
  }

  /* =========================================================================
   * 10. ArenaApp — Master Loop, PostMessage Bridge & Ranking RP Integration
   * ========================================================================= */
  class ArenaApp {
    constructor() {
      this.canvas = $('stageCanvas'); this.ctx = this.canvas.getContext('2d');
      this.w = 390; this.h = 844; this.currentScene = null; this.rafId = null; this.lastTs = 0; this.started = false;
      this.state = {
        isDemo: true, mode: 'demo', rkPts: 1200, rkTier: '실버 II',
        myName: '챔피언 조사', foeName: '라이벌 고수',
        myCatches: [], foeCatches: [],
        scores: { count: { my: 0, foe: 0 }, big: { my: 0, foe: 0 }, drum: { my: 0, foe: 0 } },
        drumDetail: null
      };
      this.bindEvents();
    }
    normCatches(list) {
      return (Array.isArray(list) ? list : [])
        .map((x) => typeof x === 'number'
          ? { cm: Number(x.toFixed(1)), species: 'default' }
          : { cm: Number(Number(x && (x.size ?? x.cm ?? x.len ?? 0)).toFixed(1)), species: (x && x.species) || 'default' })
        .filter((x) => x.cm > 0)
        .sort((a, b) => b.cm - a.cm);
    }
    resize() {
      const dpr = Math.min(ARENA_CONFIG.DPR_CAP, window.devicePixelRatio || 1);
      const vp = $('viewport');
      const rect = vp ? vp.getBoundingClientRect() : null;
      this.w = Math.max(240, Math.round((rect && rect.width) || window.innerWidth));
      this.h = Math.max(360, Math.round((rect && rect.height) || window.innerHeight));
      this.canvas.width = Math.round(this.w * dpr); this.canvas.height = Math.round(this.h * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    bindEvents() {
      window.addEventListener('resize', () => this.resize());
      if (typeof ResizeObserver !== 'undefined' && $('viewport')) {
        new ResizeObserver(() => this.resize()).observe($('viewport'));
      }
      this.resize();
      const getPos = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const t = e.touches ? e.touches[0] : e;
        return { x: t.clientX - rect.left, y: t.clientY - rect.top };
      };
      this.canvas.addEventListener('pointerdown', (e) => {
        AudioEngine.ensure(); AudioEngine.startAmbience();
        const p = getPos(e);
        if (this.currentScene && this.currentScene.onPointerDown) this.currentScene.onPointerDown(p.x, p.y);
      });
      this.canvas.addEventListener('pointermove', (e) => {
        const p = getPos(e);
        if (this.currentScene && this.currentScene.onPointerMove) this.currentScene.onPointerMove(p.x, p.y);
      });
      window.addEventListener('pointerup', () => {
        if (this.currentScene && this.currentScene.onPointerUp) this.currentScene.onPointerUp();
      });
      $('btnMute').onclick = () => {
        const next = !AudioEngine.muted; AudioEngine.setMuted(next);
        $('btnMute').textContent = next ? '🔇' : '🔊'; $('btnMute').classList.toggle('muted', next);
      };
      $('btnExit').onclick = () => this.finishAndClose(true);
      $('cerCloseBtn').onclick = () => this.finishAndClose(false);
    }
    syncTotalScores() {
      const s = this.state.scores;
      const my = s.count.my + s.big.my + s.drum.my;
      const foe = s.count.foe + s.big.foe + s.drum.foe;
      HUD.setScores(my, foe);
      return { my, foe };
    }
    async start(payload) {
      if (this.started) return;
      this.started = true;
      this.state.isDemo = !!payload.isDemo;
      this.state.mode = payload.isDemo ? 'demo' : (payload.friendMode ? 'friend' : 'ranked');
      this.state.rkPts = typeof payload.rkPts === 'number' ? payload.rkPts : 1200;
      this.state.rkTier = payload.rkTier || '실버';
      this.state.myName = payload.myName || '챔피언 조사';
      this.state.foeName = payload.foeName || '라이벌 고수';
      this.state.myCatches = this.normCatches(payload.my);
      this.state.foeCatches = this.normCatches(payload.foe);

      HUD.setNames(this.state.myName, this.state.foeName);
      await AssetStore.init();

      this.lastTs = performance.now();
      const loop = (ts) => {
        const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
        this.lastTs = ts;
        CameraRig.update(rawDt);
        const dt = rawDt * CameraRig.timeScale;
        HUD.tickScores(rawDt);
        if (this.currentScene && this.currentScene.update) this.currentScene.update(dt, this.w, this.h);
        this.ctx.save();
        this.ctx.clearRect(0, 0, this.w, this.h);
        CameraRig.apply(this.ctx, this.w, this.h);
        if (this.currentScene && this.currentScene.render) this.currentScene.render(this.ctx, this.w, this.h);
        this.ctx.restore();
        CameraRig.renderFlash(this.ctx, this.w, this.h);
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
      await this.goToStage(0);
    }
    async goToStage(idx) {
      if (this.currentScene && this.currentScene.exit) this.currentScene.exit();
      CameraRig.reset();
      HUD.clearToast();
      HUD.setStageUi('');
      const meta = [
        ['ROUND 01', '조과 카운트', '마릿수가 많은 쪽 승리 · 최대 100 PT', 'ROUND 01 · 조과 카운트'],
        ['ROUND 02', '대물 계측', '가장 큰 한 마리 길이 대결 · 최대 100 PT', 'ROUND 02 · 대물 계측'],
        ['FINAL ROUND', '목표치 승부', '목표 cm에 가장 가깝게 맞히면 승리 · 최대 100 PT', 'FINAL · 목표치 승부']
      ][idx];
      HUD.setStage(idx, meta[3]);
      // Mount scene first so the live venue renders behind the readable broadcast card!
      if (idx === 0) this.currentScene = new LiveTankScene(this);
      else if (idx === 1) this.currentScene = new LidarWeighScene(this);
      else this.currentScene = new DrumShowdownScene(this);
      this.currentScene._introHold = true;
      await HUD.stinger(meta[0], meta[1], meta[2], 1950);
      if (!this.currentScene) return;
      this.currentScene._introHold = false;
      this.currentScene.enter();
    }
    showCeremony() {
      const tot = this.syncTotalScores();
      const s = this.state.scores;
      const dd = this.state.drumDetail || { target: 100, myDiff: 0, foeDiff: 0 };
      const win = tot.my > tot.foe, draw = tot.my === tot.foe;
      AudioEngine.sfxFanfare(win || draw);

      // 1. Crystal-clear Korean Winner Headline
      const head = $('cerHeadline');
      head.textContent = draw
        ? '🤝 공식 무승부!'
        : (win ? `🏆 ${this.state.myName} 최종 승리!` : `🏆 ${this.state.foeName} 최종 승리`);
      head.className = 'cer-headline ' + (draw ? 'draw' : (win ? 'win' : 'lose'));

      // 2. Named VS Scoreboard with Explicit WIN/LOSE Badges
      $('cerVsBox').innerHTML = `
        <div class="cer-player">
          <span class="${win ? 'cer-win-tag' : 'cer-lose-tag'}">${draw ? 'DRAW' : (win ? '👑 WIN' : 'LOSE')}</span>
          <span class="cer-pname">${this.state.myName}</span>
          <span class="cer-pnum me">${tot.my}</span>
        </div>
        <div class="cer-vs-sep">VS</div>
        <div class="cer-player">
          <span class="${(!win && !draw) ? 'cer-win-tag' : 'cer-lose-tag'}">${draw ? 'DRAW' : (!win ? '👑 WIN' : 'LOSE')}</span>
          <span class="cer-pname">${this.state.foeName}</span>
          <span class="cer-pnum foe">${tot.foe}</span>
        </div>
      `;

      // 3. Explicit Ranking RP & Point Change Status Box
      const isRanked = this.state.mode === 'ranked';
      if (isRanked) {
        const baseDelta = win ? 30 : (draw ? 0 : -14);
        const catchBonus = Math.min(win ? 10 : 5, this.state.myCatches.length * (win ? 2 : 1));
        const delta = baseDelta + catchBonus;
        const afterPts = Math.max(0, this.state.rkPts + delta);
        const cls = delta >= 0 ? 'plus' : 'minus';
        $('cerRpBox').innerHTML = `
          <div class="cer-rp-left">
            <span class="cer-rp-label">공식 랭킹 포인트 (${this.state.rkTier})</span>
            <span class="cer-rp-val">${this.state.rkPts} RP → ${afterPts} RP</span>
          </div>
          <span class="cer-rp-delta ${cls}">${delta >= 0 ? '+' : ''}${delta} RP</span>
        `;
      } else {
        const modeLabel = this.state.mode === 'friend' ? '친선전' : '체험 모드';
        $('cerRpBox').innerHTML = `
          <div class="cer-rp-left">
            <span class="cer-rp-label">랭킹 포인트 변동 여부</span>
            <span class="cer-rp-val">${modeLabel} (현재 ${this.state.rkPts} RP 유지)</span>
          </div>
          <span class="cer-rp-delta none">변동 없음</span>
        `;
      }

      // 4. High-Contrast Breakdown Table with Explicit Player Column Headers
      $('cerTable').innerHTML = `
        <div class="cer-row head"><span>계측 부문</span><b class="me">${this.state.myName}</b><b class="foe">${this.state.foeName}</b></div>
        <div class="cer-row"><span>01 마릿수 (${this.state.myCatches.length} vs ${this.state.foeCatches.length})</span><b class="me">+${s.count.my}</b><b class="foe">+${s.count.foe}</b></div>
        <div class="cer-row"><span>02 대물 (${(this.state.myCatches[0]?.cm || 0).toFixed(1)} vs ${(this.state.foeCatches[0]?.cm || 0).toFixed(1)}cm)</span><b class="me">+${s.big.my}</b><b class="foe">+${s.big.foe}</b></div>
        <div class="cer-row"><span>03 드럼 (목표 ${dd.target}cm)</span><b class="me">+${s.drum.my}</b><b class="foe">+${s.drum.foe}</b></div>
      `;
      $('cerCloseBtn').textContent = this.state.isDemo ? '체험 다시하기' : '공식 결과 반영 · 로비로';
      $('ceremony').classList.add('show');
    }
    finishAndClose(isQuit) {
      const tot = this.syncTotalScores();
      const payload = {
        type: 'arenaResult', demo: this.state.isDemo, win: !isQuit && tot.my >= tot.foe,
        quit: !!isQuit, myScore: tot.my, foeScore: tot.foe, reason: `3부문 총점 ${tot.my} : ${tot.foe}`
      };
      if (window.parent && window.parent !== window && this.__fromParent) {
        try { window.parent.postMessage(payload, '*'); return; } catch (_) {}
      }
      $('ceremony').classList.remove('show');
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.started = false;
      this.state.scores = { count: { my: 0, foe: 0 }, big: { my: 0, foe: 0 }, drum: { my: 0, foe: 0 } };
      HUD.myDisp = HUD.foeDisp = HUD.myTarget = HUD.foeTarget = 0;
      $('hudMyScore').textContent = '0'; $('hudFoeScore').textContent = '0';
      runStandaloneDemo();
    }
  }

  const app = new ArenaApp();
  window.__arenaApp = app;

  function runStandaloneDemo() {
    app.start({
      isDemo: true, rkPts: 1240, rkTier: '실버 II',
      myName: '챔피언 조사', foeName: '라이벌 고수',
      my: [49.2, 44.6, 39.8, 36.4, 33.1, 29.5, 27.2, 24.8],
      foe: [46.8, 42.1, 38.5, 35.0, 31.4, 28.9, 26.3]
    });
  }

  window.addEventListener('message', (e) => {
    const d = e.data;
    if (!d || typeof d !== 'object') return;
    if (d.type === 'arenaStart') { app.__fromParent = true; app.start(d); }
  });

  if (window.parent && window.parent !== window) {
    try { window.parent.postMessage({ type: 'arenaReady' }, '*'); } catch (_) {}
    setTimeout(() => { if (!app.started) runStandaloneDemo(); }, ARENA_CONFIG.STANDALONE_FALLBACK_MS);
  } else {
    runStandaloneDemo();
  }
})();
