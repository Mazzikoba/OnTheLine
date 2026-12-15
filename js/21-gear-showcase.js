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

    function renderRealLineToCtx(targetCtx, w, h, tierKey, t) {
      const pal = TIER_PALETTES[tierKey] || TIER_PALETTES.common;
      const cx = w * 0.50, cy = h * 0.52;
      const r = Math.min(w, h) * 0.36;
      const bob = Math.sin(t * 1.6) * 1.6;
      targetCtx.save();
      targetCtx.translate(cx, cy + bob);
      targetCtx.rotate(-0.14 + Math.sin(t * 1.1) * 0.03);
      // Outer brushed aluminum spool flange
      targetCtx.shadowColor = 'rgba(0,0,0,0.62)'; targetCtx.shadowBlur = 14; targetCtx.shadowOffsetY = 6;
      const flG = targetCtx.createLinearGradient(-r, -r, r, r);
      flG.addColorStop(0, '#475569'); flG.addColorStop(0.35, '#f1f5f9'); flG.addColorStop(0.7, '#64748b'); flG.addColorStop(1, '#0f172a');
      targetCtx.beginPath(); targetCtx.arc(0, 0, r, 0, Math.PI * 2);
      targetCtx.fillStyle = flG; targetCtx.fill();
      targetCtx.shadowColor = 'transparent';
      // Wound fishing line core (metallic sheen by tier)
      const lnG = targetCtx.createRadialGradient(-r * 0.2, -r * 0.2, r * 0.15, 0, 0, r * 0.84);
      lnG.addColorStop(0, pal.line[1]); lnG.addColorStop(0.55, pal.line[0]); lnG.addColorStop(1, pal.line[2]);
      targetCtx.beginPath(); targetCtx.arc(0, 0, r * 0.82, 0, Math.PI * 2);
      targetCtx.fillStyle = lnG; targetCtx.fill();
      // Fine concentric wound line grooves
      targetCtx.strokeStyle = 'rgba(255,255,255,0.22)'; targetCtx.lineWidth = 0.8;
      for (let rr = r * 0.42; rr < r * 0.80; rr += Math.max(2.2, r * 0.07)) {
        targetCtx.beginPath(); targetCtx.arc(0, 0, rr, 0, Math.PI * 2); targetCtx.stroke();
      }
      // Inner dark hub
      targetCtx.beginPath(); targetCtx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      targetCtx.fillStyle = '#090f1a'; targetCtx.fill();
      targetCtx.strokeStyle = pal.line[1]; targetCtx.lineWidth = 1.6; targetCtx.stroke();
      // Trailing line strand
      targetCtx.strokeStyle = pal.line[1]; targetCtx.lineWidth = 1.8; targetCtx.globalAlpha = 0.85;
      targetCtx.beginPath(); targetCtx.moveTo(r * 0.72, -r * 0.32);
      targetCtx.quadraticCurveTo(r * 1.15, -r * 0.65, r * 1.48, -r * 0.25); targetCtx.stroke();
      targetCtx.restore();
    }

    function renderRealHookToCtx(targetCtx, w, h, tierKey, t) {
      const pal = TIER_PALETTES[tierKey] || TIER_PALETTES.common;
      const cx = w * 0.50, cy = h * 0.52;
      const sc = Math.min(w, h) / 115;
      const bob = Math.sin(t * 1.7) * 1.5;
      targetCtx.save();
      targetCtx.translate(cx, cy + bob);
      targetCtx.scale(sc, sc);
      targetCtx.rotate(0.18 + Math.sin(t * 1.2) * 0.03);
      targetCtx.shadowColor = 'rgba(0,0,0,0.68)'; targetCtx.shadowBlur = 12; targetCtx.shadowOffsetY = 5;
      // Forged Chinu Black Sea Bream hook curve
      const hkG = targetCtx.createLinearGradient(-22, -36, 26, 36);
      hkG.addColorStop(0, pal.metal[1]); hkG.addColorStop(0.45, pal.metal[0]); hkG.addColorStop(1, pal.metal[2]);
      targetCtx.strokeStyle = hkG;
      targetCtx.lineWidth = 6.2;
      targetCtx.lineCap = 'round';
      targetCtx.lineJoin = 'round';
      targetCtx.beginPath();
      targetCtx.moveTo(-12, -34);
      targetCtx.lineTo(-12, 12);
      targetCtx.bezierCurveTo(-12, 36, 22, 36, 22, 8);
      targetCtx.lineTo(17, -6);
      targetCtx.stroke();
      // Sharp needle point + micro barb
      targetCtx.shadowColor = 'transparent';
      targetCtx.fillStyle = pal.metal[1];
      targetCtx.beginPath();
      targetCtx.moveTo(15.5, -14); targetCtx.lineTo(22.5, -3); targetCtx.lineTo(14.5, -2); targetCtx.closePath();
      targetCtx.fill();
      targetCtx.strokeStyle = pal.metal[1]; targetCtx.lineWidth = 2.0;
      targetCtx.beginPath(); targetCtx.moveTo(17, -4); targetCtx.lineTo(11.5, 2.5); targetCtx.stroke();
      // Top spade/eye
      targetCtx.beginPath(); targetCtx.arc(-12, -36, 5.2, 0, Math.PI * 2);
      targetCtx.strokeStyle = pal.metal[1]; targetCtx.lineWidth = 2.6; targetCtx.stroke();
      // Specular metallic highlight along shank
      targetCtx.strokeStyle = 'rgba(255,255,255,0.65)'; targetCtx.lineWidth = 1.4;
      targetCtx.beginPath(); targetCtx.moveTo(-13.5, -28); targetCtx.lineTo(-13.5, 10); targetCtx.stroke();
      targetCtx.restore();
    }
    const thumbCache = new Map();

    // 실제 인게임 낚싯대(drawDiagonalIsoRod)를 전체(손잡이 끝~릴시트~초릿대 끝)가 한눈에 들어오도록 축소 렌더링
    function renderRealRodToCtx(targetCtx, w, h, rodSkinId, t) {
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

        const sway = Math.sin(t * 1.45) * 3.6;
        const rodGeo = {
          p0: { x: vw * 0.88, y: vh * 0.64 },
          p1: { x: vw * 0.65, y: vh * 0.46 },
          p2: { x: vw * 0.38, y: vh * 0.26 + sway * 0.5 },
          p3: { x: vw * 0.09, y: vh * 0.16 + sway }
        };
        const showSeatT = makeRodMapper(rodGeo.p0, rodGeo.p1, rodGeo.p2, rodGeo.p3, getActiveRod()).tAt(getActiveRod().reelSeatM);
        const seatPt = cubicPt(rodGeo.p0, rodGeo.p1, rodGeo.p2, rodGeo.p3, showSeatT);
        const seatAhead = cubicPt(rodGeo.p0, rodGeo.p1, rodGeo.p2, rodGeo.p3, showSeatT + 0.03);
        game._smoothReelRot = Math.atan2(seatAhead.y - seatPt.y, seatAhead.x - seatPt.x) + Math.PI * 0.5;
        drawDiagonalIsoRod(rodGeo, false);
        targetCtx.restore();
      } catch (e) {
        console.warn('[gear preview rod]', e);
      } finally {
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
        if (pal.filter) targetCtx.filter = pal.filter;
        targetCtx.drawImage(rImg, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
        targetCtx.filter = 'none';
        targetCtx.shadowColor = 'transparent';

        const rTier = pal.tier || 0;
        // 스풀 립 & 로터 베일 메탈릭 스페큘러 하이라이트
        targetCtx.strokeStyle = pal.spoolLip || '#ffffff';
        targetCtx.globalAlpha = rTier >= 2 ? 0.85 : 0.62;
        targetCtx.lineWidth = rTier >= 2 ? 2.2 : 1.5;
        targetCtx.beginPath();
        targetCtx.ellipse(-drawW * 0.13, -drawH * 0.25, drawW * 0.18, drawH * 0.052, -0.08, Math.PI * 0.08, Math.PI * 0.92);
        targetCtx.stroke();
        if (rTier >= 1 && pal.bailRim) {
          targetCtx.strokeStyle = pal.bailRim;
          targetCtx.globalAlpha = rTier >= 3 ? 0.82 : 0.62;
          targetCtx.lineWidth = rTier >= 3 ? 1.9 : 1.4;
          targetCtx.beginPath();
          targetCtx.arc(-drawW * 0.11, -drawH * 0.12, drawW * 0.24, -Math.PI * 0.78, -Math.PI * 0.15);
          targetCtx.stroke();
        }
        const gx = -drawW * 0.14;
        const gy = -drawH * 0.24 + Math.sin(t * 2.4) * 3.0;
        const g = targetCtx.createRadialGradient(gx, gy, 1, gx, gy, drawW * (rTier >= 2 ? 0.24 : 0.18));
        g.addColorStop(0, pal.spoolLip || '#ffffff');
        g.addColorStop(0.5, pal.accent || 'rgba(255,255,255,0.22)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        targetCtx.globalAlpha = rTier >= 2 ? 0.62 : 0.42;
        targetCtx.fillStyle = g;
        targetCtx.beginPath();
        targetCtx.arc(gx, gy, drawW * (rTier >= 2 ? 0.24 : 0.18), 0, Math.PI * 2);
        targetCtx.fill();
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
      previewState.unlocked = !!unlocked; previewState.spotOverride = null;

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
        renderRealRodToCtx(pCtx, w, h, previewState.id, t);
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
      if (slot === 'rod') renderRealRodToCtx(c2, w, h, skinId, 0);
      else if (slot === 'reel') renderRealReelToCtx(c2, w, h, skinId, 0);
      else if (slot === 'float') renderRealFloatToCtx(c2, w, h, skinId, 0, 1.35);
      else if (slot === 'ruler') renderRealRulerToCtx(c2, w, h, skinId, 0, true);
      else if (slot === 'line') renderRealLineToCtx(c2, w, h, tierKey, 0);
      else if (slot === 'hook') renderRealHookToCtx(c2, w, h, tierKey, 0);
    };

    requestAnimationFrame(renderGearPreview);
  })();

