/* ON THE LINE · js/21-gear-showcase.js — 원본 메인 스크립트 12895~13388줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ============================================================================
     라커룸 상단 고정 「실물 장비 쇼케이스 미리보기」 캔버스 엔진
     ============================================================================ */
  (function initGearPreviewShowcase() {
    const cvs = document.getElementById('gearPreviewCanvas');
    if (!cvs) return;
    const pCtx = cvs.getContext('2d');
    if (!pCtx) return;

    const previewState = { type: 'rod', id: 'classic', unlocked: true };
    const typeLabels = {
      rod: '낚싯대 · 인게임 실물', reel: 'LB 스피닝 릴 · 인게임 실물',
      float: '구멍찌 · 인게임 실물', ruler: '공식 계측자 · 인게임 실물',
      line: '프리미엄 원줄 스풀 · 실물', hook: '단조 감성돔 바늘 · 실물'
    };
    const TIER_PALETTES = {
      common:    { spot: '148, 163, 184', line: ['#94a3b8', '#e2e8f0', '#475569'], metal: ['#94a3b8', '#e2e8f0', '#334155'], rod: 'classic', reel: 'gunmetal', float: 'vermilion', ruler: 'classic' },
      uncommon:  { spot: '52, 211, 153',  line: ['#10b981', '#a7f3d0', '#065f46'], metal: ['#34d399', '#d1fae5', '#064e3b'], rod: 'carbon',  reel: 'gunmetal', float: 'vermilion', ruler: 'carbon' },
      rare:      { spot: '56, 189, 248',  line: ['#0284c7', '#bae6fd', '#0c4a6e'], metal: ['#38bdf8', '#e0f2fe', '#075985'], rod: 'carbon',  reel: 'stealth',  float: 'neon_lime', ruler: 'arena_neon' },
      epic:      { spot: '192, 132, 252', line: ['#9333ea', '#e9d5ff', '#581c87'], metal: ['#c084fc', '#f3e8ff', '#581c87'], rod: 'crimson', reel: 'stealth',  float: 'pearl_gold', ruler: 'challenger_crown' },
      legendary: { spot: '251, 191, 36',  line: ['#d97706', '#fef08a', '#78350f'], metal: ['#f59e0b', '#fef9c3', '#78350f'], rod: 'gold',    reel: 'champ_gold', float: 'pearl_gold', ruler: 'gold' }
    };

    // 실사 원줄 스풀 사진 (등급별 가상 브랜드: NEXFISH · SEAWORKS · TIDELINE · AQUARISE · DEEPSTRIKE)
    const LINE_IMGS = {};
    ['common', 'uncommon', 'rare', 'epic', 'legendary'].forEach(k => {
      LINE_IMGS[k] = Object.assign(new Image(), { decoding: 'async', src: './assets/img/line_' + k + '.webp' });
    });
    function renderRealLineToCtx(targetCtx, w, h, tierKey, t) {
      const img = LINE_IMGS[tierKey] || LINE_IMGS.common;
      if (!tackleReady(img)) return;
      const bob = Math.sin(t * 1.6) * 1.6;
      const asp = img.naturalWidth / img.naturalHeight;
      let dh = h * 0.84, dw = dh * asp;
      if (dw > w * 0.84) { dw = w * 0.84; dh = dw / asp; }
      targetCtx.save();
      targetCtx.translate(w * 0.5, h * 0.52 + bob);
      targetCtx.rotate(Math.sin(t * 1.1) * 0.03);
      targetCtx.shadowColor = 'rgba(0,0,0,0.6)'; targetCtx.shadowBlur = 14; targetCtx.shadowOffsetY = 6;
      targetCtx.drawImage(img, -dw * 0.5, -dh * 0.5, dw, dh);
      targetCtx.restore();
    }

    // 실사 감성돔 바늘 사진 (등급이 오를수록 금속 도금 색이 들어감, 기본은 블랙 니켈 그대로)
    const _hookTintCache = new Map();
    function getTintedHook(tierKey) {
      const img = TACKLE_IMG.hook;
      const pal = TIER_PALETTES[tierKey] || TIER_PALETTES.common;
      if (tierKey === 'common' || !tierKey) return img;
      let cv = _hookTintCache.get(tierKey);
      if (cv) return cv;
      cv = document.createElement('canvas');
      cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      const c = cv.getContext('2d');
      c.drawImage(img, 0, 0);
      c.globalCompositeOperation = 'color';
      c.globalAlpha = 0.8;
      c.fillStyle = pal.metal[0];
      c.fillRect(0, cv.height * 0.30, cv.width, cv.height); // 목줄(위쪽)은 투명한 그대로, 바늘 몸통만
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'destination-in';
      c.drawImage(img, 0, 0);
      _hookTintCache.set(tierKey, cv);
      return cv;
    }
    function renderRealHookToCtx(targetCtx, w, h, tierKey, t) {
      const img = TACKLE_IMG.hook;
      if (!tackleReady(img)) return;
      const bob = Math.sin(t * 1.7) * 1.5;
      const dh = h * 0.86, dw = dh * img.naturalWidth / img.naturalHeight;
      targetCtx.save();
      targetCtx.translate(w * 0.5, h * 0.5 + bob);
      targetCtx.rotate(0.10 + Math.sin(t * 1.2) * 0.03);
      targetCtx.shadowColor = 'rgba(0,0,0,0.6)'; targetCtx.shadowBlur = 12; targetCtx.shadowOffsetY = 5;
      targetCtx.drawImage(getTintedHook(tierKey), -dw * 0.5, -dh * 0.5, dw, dh);
      targetCtx.restore();
    }
    const thumbCache = new Map();

    // 실제 인게임 낚싯대(drawDiagonalIsoRod)를 전체(손잡이 끝~릴시트~초릿대 끝)가 한눈에 들어오도록 축소 렌더링
    // tierKey: 보여줄 낚싯대 등급 (없으면 장착 중인 등급), rodSkinId: 포인트 색 스킨
    function renderRealRodToCtx(targetCtx, w, h, rodSkinId, t, tierKey) {
      const prevCtx = ctx;
      const prevRodSkin = seasonProfile.rodSkin;
      const prevReelRot = game._smoothReelRot;
      const prevLineLen = game.lineLength;
      try {
        ctx = targetCtx;
        seasonProfile.rodSkin = rodSkinId || 'classic';
        // 가상 넓은 무대(520x250)에 인게임 실물 낚싯대를 전체 길이로 그린 뒤 캔버스에 비율 유지 축소
        // 하단 릴 전체가 잘리지 않도록 가상 프레임 높이 확장 및 낚싯대 위치·각도 상향 조정
        const vw = 540, vh = 296;
        const scale = Math.min(w / vw, h / vh);
        const ox = (w - vw * scale) * 0.5;
        const oy = (h - vh * scale) * 0.5;
        targetCtx.save();
        targetCtx.translate(ox, oy);
        targetCtx.scale(scale, scale);

        // 미리보기 창을 꽉 채우는 대각선 전신 구도 (버트캡 오른쪽 아래 → 초릿대 왼쪽 위, 릴은 아래로 매달림)
        const sway = Math.sin(t * 1.45) * 3.0;
        const rodGeo = {
          p0: { x: vw * 0.955, y: vh * 0.58 },
          p1: { x: vw * 0.66, y: vh * 0.44 },
          p2: { x: vw * 0.33, y: vh * 0.30 + sway * 0.5 },
          p3: { x: vw * 0.04, y: vh * 0.27 + sway }
        };
        game._rodShowcase = true;
        game._rodShowTier = tierKey || null;
        const showSpec = Object.assign({}, getActiveRod(), { perspK: 0.02, viewStartM: 0 });
        const showSeatT = makeRodMapper(rodGeo.p0, rodGeo.p1, rodGeo.p2, rodGeo.p3, showSpec).tAt(showSpec.reelSeatM);
        const seatPt = cubicPt(rodGeo.p0, rodGeo.p1, rodGeo.p2, rodGeo.p3, showSeatT);
        const seatAhead = cubicPt(rodGeo.p0, rodGeo.p1, rodGeo.p2, rodGeo.p3, showSeatT + 0.03);
        game._smoothReelRot = Math.atan2(seatAhead.y - seatPt.y, seatAhead.x - seatPt.x) + Math.PI * 0.5;
        drawDiagonalIsoRod(rodGeo, false);
        targetCtx.restore();
      } catch (e) {
        console.warn('[gear preview rod]', e);
      } finally {
        game._rodShowcase = false;
        game._rodShowTier = null;
        ctx = prevCtx;
        seasonProfile.rodSkin = prevRodSkin;
        game._smoothReelRot = prevReelRot;
        game.lineLength = prevLineLen;
      }
    }

    // 실제 인게임 실사 스피닝 릴 WebP 스프라이트 + 스킨 필터/스풀 광택 그대로 렌더링
    function renderRealReelToCtx(targetCtx, w, h, reelSkinId, t) {
      const sk = (REEL_SKINS || []).find(x => x.id === reelSkinId) || REEL_SKINS[0];
      const pal = sk.pal || { filter: 'contrast(1.06) saturate(0.95)', spoolLip: '#e2e8f0', accent: 'rgba(203,213,225,0.45)', hood: ['#475569', '#94a3b8', '#1e293b'] };
      const reelSpec = getActiveReel();
      const rImg = REAL_ASSETS[reelSpec.spriteKey];
      const cx = w * 0.50, cy = h * 0.53;
      const bob = Math.sin(t * 1.8) * 1.8;

      targetCtx.save();
      const aura = targetCtx.createRadialGradient(cx, cy, 4, cx, cy, Math.min(w, h) * 0.46);
      aura.addColorStop(0, pal.accent || 'rgba(148,163,184,0.22)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      targetCtx.fillStyle = aura;
      targetCtx.fillRect(0, 0, w, h);

      if (REAL_ASSETS.reelReady && rImg && rImg.naturalHeight) {
        const aspect = rImg.naturalWidth / rImg.naturalHeight;
        const drawH = h * 0.80;
        const drawW = drawH * aspect;
        targetCtx.translate(cx, cy + bob);
        targetCtx.rotate(-0.08 + Math.sin(t * 1.3) * 0.025);
        targetCtx.shadowColor = 'rgba(0, 0, 0, 0.58)';
        targetCtx.shadowBlur = 16;
        targetCtx.shadowOffsetY = 8;
        // 인게임과 같은 포인트 아노다이징 릴 (몸통은 은색 그대로, 등급별 포인트 부위만 색)
        targetCtx.drawImage(getBakedReelSprite(rImg, pal.texTint, pal.tier), -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        targetCtx.shadowColor = 'transparent';
        const rTier = pal.tier || 0;
        // 스풀 위 은은한 반짝임 (등급이 높을수록 크고 밝게)
        const gx = drawW * ((reelSpec.spoolCenterXRatio ?? 0.5) - 0.5);
        const gy = drawH * ((reelSpec.spoolCenterYRatio ?? 0.2) - 0.5) + Math.sin(t * 2.4) * 2.0;
        const gr = drawW * (rTier >= 2 ? 0.16 : 0.11);
        const g = targetCtx.createRadialGradient(gx, gy, 1, gx, gy, gr);
        g.addColorStop(0, 'rgba(255,255,255,0.55)');
        g.addColorStop(0.5, pal.accent || 'rgba(255,255,255,0.18)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        targetCtx.globalAlpha = rTier >= 2 ? 0.55 : 0.35;
        targetCtx.globalCompositeOperation = 'lighter';
        targetCtx.fillStyle = g;
        targetCtx.beginPath();
        targetCtx.arc(gx, gy, gr, 0, Math.PI * 2);
        targetCtx.fill();
        targetCtx.globalCompositeOperation = 'source-over';
      }
      targetCtx.restore();
    }

    // 실제 인게임 구멍찌(drawHyperRealisticBobber) 그대로 렌더링
    function renderRealFloatToCtx(targetCtx, w, h, floatSkinId, t, scaleMul) {
      const prevCtx = ctx;
      const prevFloatSkin = seasonProfile.floatSkin;
      try {
        ctx = targetCtx;
        seasonProfile.floatSkin = floatSkinId || 'vermilion';
        const waterY = h * 0.60;
        const wGrad = targetCtx.createLinearGradient(0, waterY - 2, 0, h);
        wGrad.addColorStop(0, 'rgba(30, 82, 112, 0.48)');
        wGrad.addColorStop(0.45, 'rgba(10, 32, 52, 0.64)');
        wGrad.addColorStop(1, 'rgba(5, 16, 28, 0.85)');
        targetCtx.fillStyle = wGrad;
        targetCtx.fillRect(0, waterY, w, h - waterY);
        targetCtx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
        targetCtx.lineWidth = 1;
        targetCtx.beginPath();
        targetCtx.moveTo(0, waterY);
        targetCtx.lineTo(w, waterY);
        targetCtx.stroke();

        const bobY = waterY - 2 + Math.sin(t * 2.2) * 2.6;
        drawHyperRealisticBobber(w * 0.50, bobY, waterY, scaleMul || 2.35, false);
      } catch (e) {
        console.warn('[gear preview float]', e);
      } finally {
        ctx = prevCtx;
        seasonProfile.floatSkin = prevFloatSkin;
      }
    }

    // 실제 인게임 계측자 보드(drawInGameRulerBoard) 그대로 축소 렌더링
    let _rulerOff = null, _rulerOffCtx = null;
    function renderRealRulerToCtx(targetCtx, w, h, rulerSkinId, animT, isCard) {
      targetCtx.save();
      const padX = Math.max(8, w * 0.055);
      const padY = Math.max(10, h * 0.13);
      const bw = w - padX * 2;
      const bh = h - padY * 2;
      if (!_rulerOff) {
        _rulerOff = document.createElement('canvas');
        _rulerOff.width = 344;
        _rulerOff.height = 185;
        _rulerOffCtx = _rulerOff.getContext('2d');
      }
      const off = _rulerOff;
      const oCtx = _rulerOffCtx;
      oCtx.clearRect(0, 0, 344, 185);
      drawInGameRulerBoard(oCtx, 344, 185, rulerSkinId || 'classic', {
        isPreview: true,
        isCard: !!isCard,
        animT: (typeof animT === 'number') ? animT : 1.65
      });

      targetCtx.shadowColor = 'rgba(0, 0, 0, 0.52)';
      targetCtx.shadowBlur = 14;
      targetCtx.shadowOffsetY = 5;
      targetCtx.beginPath();
      const rr = 8;
      targetCtx.roundRect ? targetCtx.roundRect(padX, padY, bw, bh, rr) : targetCtx.rect(padX, padY, bw, bh);
      targetCtx.clip();
      targetCtx.drawImage(off, padX, padY, bw, bh);
      targetCtx.restore();
    }

    // 하단 스킨 카드용 인게임 실물 축소 썸네일 생성 & 캐시
    function getSkinThumbDataUrl(type, id) {
      const key = `${type}:${id}:${REAL_ASSETS.reelReady ? 1 : 0}`;
      if (thumbCache.has(key)) return thumbCache.get(key);
      const tc = document.createElement('canvas');
      const tw = 160, th = 72;
      tc.width = tw;
      tc.height = th;
      const tCtx = tc.getContext('2d');
      const bg = tCtx.createLinearGradient(0, 0, 0, th);
      bg.addColorStop(0, '#0c1624');
      bg.addColorStop(1, '#070e18');
      tCtx.fillStyle = bg;
      tCtx.fillRect(0, 0, tw, th);

      if (type === 'rod') renderRealRodToCtx(tCtx, tw, th, id, 0.4);
      else if (type === 'reel') renderRealReelToCtx(tCtx, tw, th, id, 0.4);
      else if (type === 'float') renderRealFloatToCtx(tCtx, tw, th, id, 0.4, 1.48);
      else renderRealRulerToCtx(tCtx, tw, th, id, 1.65, true);

      const url = tc.toDataURL('image/png');
      thumbCache.set(key, url);
      return url;
    }

    window.__hydrateGearSkinThumbs = function() {
      document.querySelectorAll('#gearModal .skin-card[data-thumb-type]').forEach((card) => {
        const type = card.dataset.thumbType;
        const sid = card.dataset.thumbId;
        const img = card.querySelector('img.gear-thumb-img');
        if (img && type && sid) {
          img.src = getSkinThumbDataUrl(type, sid);
        }
      });
    };

    window.__SKIN_CATALOG = { rod: ROD_SKINS, reel: REEL_SKINS, float: FLOAT_SKINS, ruler: RULER_SKINS };
  window.__getSeasonProfile = () => (typeof seasonProfile !== 'undefined' ? seasonProfile : null);
  window.__setGearPreview = function(type, id, unlocked) {
      previewState.type = type || 'rod';
      previewState.id = id;
      previewState.unlocked = !!unlocked; previewState.spotOverride = null; previewState.rodTier = null;

      const list = type === 'rod' ? ROD_SKINS : type === 'reel' ? REEL_SKINS : type === 'float' ? FLOAT_SKINS : RULER_SKINS;
      const item = (list || []).find((x) => x.id === id) || (list && list[0]);
      const tEl = document.getElementById('gearStageTitle');
      const tyEl = document.getElementById('gearStageType');
      const bEl = document.getElementById('gearStageBadge');
      if (tEl && item) tEl.textContent = item.name;
      if (tyEl) tyEl.textContent = typeLabels[type] || '';
      if (bEl && item) {
        const equipped = (type === 'rod' && (seasonProfile.rodSkin || 'classic') === id)
          || (type === 'reel' && (seasonProfile.reelSkin || 'gunmetal') === id)
          || (type === 'float' && (seasonProfile.floatSkin || 'vermilion') === id)
          || (type === 'ruler' && (seasonProfile.rulerSkin || 'classic') === id);
        if (equipped) {
          bEl.textContent = '장착 중';
          bEl.className = 'gear-stage-badge equipped';
        } else if (unlocked) {
          bEl.textContent = '미리보기';
          bEl.className = 'gear-stage-badge';
        } else {
          bEl.textContent = `잠김 · ${item.cond || '해금 필요'}`;
          bEl.className = 'gear-stage-badge locked';
        }
      }
      document.querySelectorAll('#gearModal .skin-card.previewing').forEach((el) => el.classList.remove('previewing'));
      const attr = type === 'rod' ? 'data-rskin' : type === 'reel' ? 'data-rlskin' : type === 'float' ? 'data-fskin' : 'data-skin';
      const activeCard = document.querySelector(`#gearModal .skin-card[${attr}="${id}"]`);
      if (activeCard) activeCard.classList.add('previewing');
      const stEl = document.getElementById('gearStageStat');
      if (stEl) {
        const info = (window.RPG_GEAR && window.RPG_GEAR.getSkinStatInfo) ? window.RPG_GEAR.getSkinStatInfo(type, item) : null;
        if (info) {
          stEl.textContent = info.short;
          stEl.className = 'gear-stage-stat' + (info.isRare ? ' rare' : '');
          stEl.style.display = 'inline-block';
        } else {
          stEl.style.display = 'none';
        }
      }
    };

    function getPreviewSpotRgb() {
      const t = previewState.type, id = previewState.id;
      if (t === 'rod') {
        const s = (ROD_SKINS || []).find(x => x.id === id);
        return (s && s.pal && s.pal.spotRgb) || '148, 163, 184';
      }
      if (t === 'reel') {
        const s = (REEL_SKINS || []).find(x => x.id === id);
        return (s && s.pal && s.pal.spotRgb) || '148, 163, 184';
      }
      if (t === 'float') {
        const s = (FLOAT_SKINS || []).find(x => x.id === id);
        return (s && s.pal && s.pal.spotRgb) || '251, 146, 60';
      }
      if (previewState.spotOverride) return previewState.spotOverride;
      if (t === 'line' || t === 'hook') return (TIER_PALETTES[id] && TIER_PALETTES[id].spot) || '148, 163, 184';
      const rMap = { classic: '148, 163, 184', carbon: '239, 68, 68', gold: '234, 179, 8', arena_neon: '125, 211, 252', challenger_crown: '192, 132, 252' };
      return rMap[id] || '217, 165, 102';
    }

    function drawShowcaseStage(w, h) {
      const spotRgb = getPreviewSpotRgb();
      const bg = pCtx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0a1322');
      bg.addColorStop(0.62, '#0b1627');
      bg.addColorStop(1, '#060b14');
      pCtx.fillStyle = bg;
      pCtx.fillRect(0, 0, w, h);

      const spot = pCtx.createRadialGradient(w * 0.50, h * 0.46, 6, w * 0.50, h * 0.50, w * 0.56);
      spot.addColorStop(0, `rgba(${spotRgb}, 0.24)`);
      spot.addColorStop(0.52, `rgba(${spotRgb}, 0.07)`);
      spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
      pCtx.fillStyle = spot;
      pCtx.fillRect(0, 0, w, h);

      // 하단 은은한 티어 악센트 림 라인
      const rim = pCtx.createLinearGradient(w * 0.14, 0, w * 0.86, 0);
      rim.addColorStop(0, 'rgba(0,0,0,0)');
      rim.addColorStop(0.5, `rgba(${spotRgb}, 0.42)`);
      rim.addColorStop(1, 'rgba(0,0,0,0)');
      pCtx.fillStyle = rim;
      pCtx.fillRect(w * 0.14, h - 1.5, w * 0.72, 1.5);
    }

    const catTabs = document.getElementById('gearCatTabs');
    if (catTabs) {
      catTabs.querySelectorAll('.gear-cat-tab').forEach((btn) => {
        btn.addEventListener('click', () => {
          const cat = btn.dataset.gcat || 'all';
          catTabs.querySelectorAll('.gear-cat-tab').forEach((b) => b.classList.toggle('active', b === btn));
          document.querySelectorAll('#seasonPaneHonor .honor-section[data-gsec]').forEach((sec) => {
            const gsec = sec.dataset.gsec;
            sec.style.display = (cat === 'all' || gsec === cat) ? '' : 'none';
          });
          if (cat === 'rod') window.__setGearPreview('rod', seasonProfile.rodSkin || 'classic', true);
          else if (cat === 'reel') window.__setGearPreview('reel', seasonProfile.reelSkin || 'gunmetal', true);
          else if (cat === 'float') window.__setGearPreview('float', seasonProfile.floatSkin || 'vermilion', true);
          else if (cat === 'ruler') window.__setGearPreview('ruler', seasonProfile.rulerSkin || 'classic', true);
        });
      });
    }

    let _gmCache = null, _gpLastTs = 0, _gpW = 320, _gpH = 136, _gpRectTick = 0;
    function renderGearPreview(ts) {
      requestAnimationFrame(renderGearPreview);
      if (document.hidden || window.__arenaOpen) return;
      if (!_gmCache) _gmCache = document.getElementById('gearModal');
      if (!_gmCache || !_gmCache.classList.contains('show')) return;
      if (ts - _gpLastTs < 32) return; // 30fps cap for modal preview
      _gpLastTs = ts;

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      if ((_gpRectTick++ & 15) === 0) {
        const rect = cvs.getBoundingClientRect();
        _gpW = Math.max(240, Math.round(rect.width || 320));
        _gpH = Math.max(120, Math.round(rect.height || 136));
      }
      const w = _gpW, h = _gpH;
      if (cvs.width !== Math.round(w * dpr) || cvs.height !== Math.round(h * dpr)) {
        cvs.width = Math.round(w * dpr);
        cvs.height = Math.round(h * dpr);
      }
      pCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const t = (ts || 0) * 0.001;

      drawShowcaseStage(w, h);
      if (previewState.type === 'rod') {
        renderRealRodToCtx(pCtx, w, h, previewState.id, t, previewState.rodTier);
      } else if (previewState.type === 'reel') {
        renderRealReelToCtx(pCtx, w, h, previewState.id, t);
      } else if (previewState.type === 'float') {
        renderRealFloatToCtx(pCtx, w, h, previewState.id, t, 2.45);
      } else if (previewState.type === 'line') {
        renderRealLineToCtx(pCtx, w, h, previewState.id, t);
      } else if (previewState.type === 'hook') {
        renderRealHookToCtx(pCtx, w, h, previewState.id, t);
      } else {
        renderRealRulerToCtx(pCtx, w, h, previewState.id, t, false);
      }
    }
    window.__setRpgGearPreview = function(item) {
      if (!item) return;
      const pal = TIER_PALETTES[item.tier] || TIER_PALETTES.common;
      previewState.type = item.slot;
      previewState.id = (item.slot === 'line' || item.slot === 'hook') ? item.tier : (pal[item.slot] || 'classic');
      // 낚싯대는 아이템 등급 모양 + 지금 고른 스킨 포인트 색으로 미리보기
      previewState.rodTier = item.slot === 'rod' ? item.tier : null;
      if (item.slot === 'rod') previewState.id = seasonProfile.rodSkin || 'classic';
      previewState.unlocked = true;
      previewState.spotOverride = pal.spot;
      const tEl = document.getElementById('gearStageTitle');
      const tyEl = document.getElementById('gearStageType');
      const bEl = document.getElementById('gearStageBadge');
      const tierKr = { common: '일반', uncommon: '고급', rare: '희귀', epic: '영웅', legendary: '전설' }[item.tier] || '';
      if (tEl) tEl.textContent = `[${tierKr}] ${item.name}`;
      if (tyEl) tyEl.textContent = typeLabels[item.slot] || '';
      if (bEl) {
        bEl.textContent = item.tier === 'common' ? '기본 채비' : `품질 ${item.quality}%`;
        bEl.className = 'gear-stage-badge equipped';
      }
      const stEl = document.getElementById('gearStageStat'); if (stEl) stEl.style.display = 'none';
    };

    window.__renderRpgThumb = function(cvsEl, slot, tierKey) {
      if (!cvsEl) return;
      const c2 = cvsEl.getContext('2d');
      if (!c2) return;
      const w = 66, h = 66, dpr = Math.min(window.devicePixelRatio || 1, 2);
      cvsEl.width = w * dpr; cvsEl.height = h * dpr;
      c2.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pal = TIER_PALETTES[tierKey] || TIER_PALETTES.common;
      const rg = c2.createRadialGradient(w * 0.5, h * 0.45, 2, w * 0.5, h * 0.5, w * 0.65);
      rg.addColorStop(0, `rgba(${pal.spot}, 0.28)`); rg.addColorStop(1, 'rgba(4, 9, 18, 0.92)');
      c2.fillStyle = rg; c2.fillRect(0, 0, w, h);
      const skinId = pal[slot] || 'classic';
      if (slot === 'rod') renderRealRodToCtx(c2, w, h, seasonProfile.rodSkin || 'classic', 0, tierKey);
      else if (slot === 'reel') renderRealReelToCtx(c2, w, h, skinId, 0);
      else if (slot === 'float') renderRealFloatToCtx(c2, w, h, skinId, 0, 1.35);
      else if (slot === 'ruler') renderRealRulerToCtx(c2, w, h, skinId, 0, true);
      else if (slot === 'line') renderRealLineToCtx(c2, w, h, tierKey, 0);
      else if (slot === 'hook') renderRealHookToCtx(c2, w, h, tierKey, 0);
    };

    requestAnimationFrame(renderGearPreview);
  })();

