/* ON THE LINE · js/04-sound-engine.js — 원본 메인 스크립트 1088~1779줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ---------------- 리얼 사운드 엔진 v45 (신규 릴 음원 무음 자동 제거 · 심리스 루프 · 속도 연동) ---------------- */
  const REAL_AUDIO_SRC = {
    reel: "assets/audio/reel.mp3",
    whoosh: "assets/audio/whoosh.mp3"
,
    splashes: [
      "assets/audio/splash_1.mp3",
      "assets/audio/splash_2.mp3",
      "assets/audio/splash_3.mp3",
      "assets/audio/splash_4.mp3"
    ]
,
    sea: "assets/audio/sea.mp3"
  };

  let soundEnabled = true;
  let audioCtx = null;
  const realAudio = {
    loading: false,
    ready: false,
    reelBuf: null,
    whooshBuf: null,
    splashBufs: [],
    lastSplashIdx: -1,
    seaBuf: null,
    nodesStarted: false,
    reelSrc: null,
    reelGain: null,
    dragSrc: null,
    dragGain: null,
    seaSrc: null,
    seaGain: null,
    dragBurstTimer: 0,
    dragBurstIntensity: 0
  };

  // 외부 음원 파일 로드 (assets/audio)
  async function loadAudioFile(ac, src) {
    const res = await fetch(src);
    if (!res.ok) throw new Error('음원 로드 실패: ' + src);
    return ac.decodeAudioData(await res.arrayBuffer());
  }
  function b64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const len = bin.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  // "소리가 나다 안나다" 하는 긴 릴 녹음에서 무음·끊김 구간을 자동 제거하고
  // 가장 고른 활성 구간(또는 여러 활성 구간을 크로스페이드로 이어 붙인 구간)으로 끊김 0% 심리스 루프 생성
  function buildSeamlessLoopBuffer(ac, srcBuf, maxLoopSec = 2.4, xfadeSec = 0.075) {
    const sr = srcBuf.sampleRate;
    const ch0 = srcBuf.getChannelData(0);
    const total = ch0.length;
    const win = Math.max(1, Math.floor(sr * 0.02));
    const nWin = Math.floor(total / win);

    const rms = new Float32Array(nWin);
    let peakRms = 0;
    for (let w = 0; w < nWin; w++) {
      let sum = 0;
      const base = w * win;
      for (let i = 0; i < win; i++) {
        const v = ch0[base + i];
        sum += v * v;
      }
      const r = Math.sqrt(sum / win);
      rms[w] = r;
      if (r > peakRms) peakRms = r;
    }

    // 무음 구간을 걸러내고 연속 활성 구간(세그먼트) 목록 추출
    const thresh = peakRms * 0.18;
    const segments = [];
    let curStart = -1, curLen = 0;
    for (let w = 0; w < nWin; w++) {
      if (rms[w] >= thresh) {
        if (curStart === -1) curStart = w;
        curLen++;
      } else {
        if (curStart !== -1 && curLen >= 10) {
          segments.push({ start: curStart * win, len: curLen * win });
        }
        curStart = -1;
        curLen = 0;
      }
    }
    if (curStart !== -1 && curLen >= 10) {
      segments.push({ start: curStart * win, len: curLen * win });
    }

    // 가장 긴 연속 활성 구간 우선 선택
    segments.sort((a, b) => b.len - a.len);
    const minNeeded = Math.floor(sr * (xfadeSec * 3.5));
    let startSample = 0;
    let rawLen = total;

    if (segments.length > 0 && segments[0].len >= minNeeded) {
      startSample = segments[0].start;
      rawLen = segments[0].len;
    }

    // 시작·끝 어택/릴리즈 가장자리 트리밍으로 균일한 회전 구간만 보존
    const trimMargin = Math.min(Math.floor(sr * 0.08), Math.floor(rawLen * 0.14));
    startSample = Math.min(total - minNeeded, startSample + trimMargin);
    const maxSamples = Math.floor(sr * maxLoopSec);
    const useLen = Math.min(maxSamples, Math.max(minNeeded, rawLen - trimMargin * 2));
    const xfadeSamples = Math.min(Math.floor(sr * xfadeSec), Math.floor(useLen * 0.25));
    const outLen = Math.max(1024, useLen - xfadeSamples);

    const nCh = srcBuf.numberOfChannels;
    const outBuf = ac.createBuffer(nCh, outLen, sr);
    for (let c = 0; c < nCh; c++) {
      const src = srcBuf.getChannelData(c);
      const dst = outBuf.getChannelData(c);
      for (let i = 0; i < outLen; i++) {
        dst[i] = src[startSample + i] || 0;
      }
      // 꼬리를 머리에 등전력(equal-power) 크로스페이드로 겹쳐 무한 루프 이음새 제거
      for (let i = 0; i < xfadeSamples; i++) {
        const t = i / xfadeSamples;
        const fadeIn = Math.sin(t * Math.PI * 0.5);
        const fadeOut = Math.cos(t * Math.PI * 0.5);
        const headS = src[startSample + i] || 0;
        const tailS = src[startSample + outLen + i] || 0;
        dst[i] = headS * fadeIn + tailS * fadeOut;
      }
    }
    return outBuf;
  }

  // 잔잔한 바다 파도 배경음용 긴 크로스페이드(1.4초) 심리스 루프 생성
  function buildAmbientLoopBuffer(ac, srcBuf, maxLoopSec = 12.0, xfadeSec = 1.4) {
    const sr = srcBuf.sampleRate;
    const total = srcBuf.length;
    const trimHead = Math.min(Math.floor(sr * 0.25), Math.floor(total * 0.05));
    const maxSamples = Math.floor(sr * maxLoopSec);
    const useLen = Math.min(maxSamples, Math.max(Math.floor(sr * 3.0), total - trimHead));
    const xfadeSamples = Math.min(Math.floor(sr * xfadeSec), Math.floor(useLen * 0.28));
    const outLen = Math.max(2048, useLen - xfadeSamples);

    const nCh = srcBuf.numberOfChannels;
    const outBuf = ac.createBuffer(nCh, outLen, sr);
    // [v58] 바다 파도 배경음 피크 정규화 (모바일 스피커에서도 현장감 있게 들리도록 레벨 확보)
    let peak = 0;
    for (let c = 0; c < nCh; c++) {
      const src = srcBuf.getChannelData(c);
      for (let i = 0; i < outLen; i++) {
        const a = Math.abs(src[trimHead + i] || 0);
        if (a > peak) peak = a;
      }
    }
    const normGain = peak > 0.005 ? Math.min(4.2, 0.86 / peak) : 1.0;

    for (let c = 0; c < nCh; c++) {
      const src = srcBuf.getChannelData(c);
      const dst = outBuf.getChannelData(c);
      for (let i = 0; i < outLen; i++) {
        dst[i] = clamp((src[trimHead + i] || 0) * normGain, -0.98, 0.98);
      }
      for (let i = 0; i < xfadeSamples; i++) {
        const t = i / xfadeSamples;
        const fadeIn = Math.sin(t * Math.PI * 0.5);
        const fadeOut = Math.cos(t * Math.PI * 0.5);
        const headS = (src[trimHead + i] || 0) * normGain;
        const tailS = (src[trimHead + outLen + i] || 0) * normGain;
        dst[i] = clamp(headS * fadeIn + tailS * fadeOut, -0.98, 0.98);
      }
    }
    return outBuf;
  }

  function startContinuousAudioNodes(ac) {
    if (realAudio.nodesStarted || !realAudio.reelBuf) return;
    realAudio.nodesStarted = true;
    const now = ac.currentTime;

    // 1) 릴링 전용 레이어 (얇은 고역 쇳소리 억제 + 320Hz 저중역 보강으로 묵직한 기어음 구현)
    const reelSrc = ac.createBufferSource();
    reelSrc.buffer = realAudio.reelBuf;
    reelSrc.loop = true;
    const reelLP = ac.createBiquadFilter();
    reelLP.type = 'lowpass';
    reelLP.frequency.value = 2600;
    const reelBody = ac.createBiquadFilter();
    reelBody.type = 'lowshelf';
    reelBody.frequency.value = 320;
    reelBody.gain.value = 4.5;
    const reelGain = ac.createGain();
    reelGain.gain.setValueAtTime(0.0001, now);
    reelSrc.connect(reelLP);
    reelLP.connect(reelBody);
    reelBody.connect(reelGain);
    reelGain.connect(ac.destination);
    reelSrc.start(now);

    // 2) 리얼 드랙 풀림 레이어 (과도한 고역 쨍함 완화, 탄탄한 래칫 톤 유지)
    const dragSrc = ac.createBufferSource();
    dragSrc.buffer = realAudio.reelBuf;
    dragSrc.loop = true;
    const dragHP = ac.createBiquadFilter();
    dragHP.type = 'highpass';
    dragHP.frequency.value = 950;
    const dragPeak = ac.createBiquadFilter();
    dragPeak.type = 'peaking';
    dragPeak.frequency.value = 2800;
    dragPeak.Q.value = 1.1;
    dragPeak.gain.value = 1.5;
    const dragGain = ac.createGain();
    dragGain.gain.setValueAtTime(0.0001, now);
    dragSrc.connect(dragHP);
    dragHP.connect(dragPeak);
    dragPeak.connect(dragGain);
    dragGain.connect(ac.destination);
    dragSrc.start(now);

    // 3) 여수 바다 파도 배경음 레이어 (v58: 저역 파도 울림 보강 + 충분한 출력 확보)
    if (realAudio.seaBuf) {
      const seaSrc = ac.createBufferSource();
      seaSrc.buffer = realAudio.seaBuf;
      seaSrc.loop = true;
      const seaWarm = ac.createBiquadFilter();
      seaWarm.type = 'lowshelf';
      seaWarm.frequency.value = 210;
      seaWarm.gain.value = 4.5;
      const seaCafeLp = ac.createBiquadFilter();
      seaCafeLp.type = 'lowpass';
      seaCafeLp.frequency.setValueAtTime(window.__inLobby ? 340 : 18000, now);
      seaCafeLp.Q.value = 0.65;
      const seaGain = ac.createGain();
      seaGain.gain.setValueAtTime(0.0001, now);
      seaSrc.connect(seaWarm);
      seaWarm.connect(seaCafeLp);
      seaCafeLp.connect(seaGain);
      seaGain.connect(ac.destination);
      seaSrc.start(now);
      realAudio.seaSrc = seaSrc;
      realAudio.seaCafeLp = seaCafeLp;
      realAudio.seaGain = seaGain;
    }

    realAudio.reelSrc = reelSrc;
    realAudio.reelGain = reelGain;
    realAudio.dragSrc = dragSrc;
    realAudio.dragGain = dragGain;
  }

  // 물보라/바늘털이 효과음의 앞·뒤 무음을 자동 제거하고 최대 길이를 깔끔하게 페이드아웃 트리밍
  function trimSplashBuffer(ac, srcBuf, maxDurSec = 1.65) {
    const sr = srcBuf.sampleRate;
    const ch0 = srcBuf.getChannelData(0);
    const total = ch0.length;
    let peak = 0;
    for (let i = 0; i < total; i++) {
      const a = Math.abs(ch0[i]);
      if (a > peak) peak = a;
    }
    const thresh = peak * 0.04;
    let start = 0;
    while (start < total - 1 && Math.abs(ch0[start]) < thresh) start++;
    start = Math.max(0, start - Math.floor(sr * 0.015));

    let end = total - 1;
    while (end > start + Math.floor(sr * 0.25) && Math.abs(ch0[end]) < thresh * 0.6) end--;
    end = Math.min(total, end + Math.floor(sr * 0.08));

    const maxLen = Math.floor(sr * maxDurSec);
    const len = Math.max(512, Math.min(maxLen, end - start));
    const nCh = srcBuf.numberOfChannels;
    const outBuf = ac.createBuffer(nCh, len, sr);
    const fadeOutLen = Math.min(Math.floor(sr * 0.14), Math.floor(len * 0.28));

    for (let c = 0; c < nCh; c++) {
      const src = srcBuf.getChannelData(c);
      const dst = outBuf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        let s = src[start + i] || 0;
        if (i >= len - fadeOutLen) {
          const t = (len - i) / fadeOutLen;
          s *= t * t;
        }
        dst[i] = s;
      }
    }
    return outBuf;
  }

  async function initRealAudioBuffers(ac) {
    if (realAudio.loading || realAudio.ready) return;
    realAudio.loading = true;
    try {
      const [rawReel, rawWhoosh, rawSea, ...rawSplashes] = await Promise.all([
        loadAudioFile(ac, REAL_AUDIO_SRC.reel),
        loadAudioFile(ac, REAL_AUDIO_SRC.whoosh),
        loadAudioFile(ac, REAL_AUDIO_SRC.sea),
        ...REAL_AUDIO_SRC.splashes.map((src) => loadAudioFile(ac, src))
      ]);
      realAudio.reelBuf = buildSeamlessLoopBuffer(ac, rawReel, 2.4, 0.08);
      realAudio.whooshBuf = rawWhoosh;
      realAudio.seaBuf = buildAmbientLoopBuffer(ac, rawSea, 12.0, 1.4);
      realAudio.splashBufs = rawSplashes.map((buf) => trimSplashBuffer(ac, buf, 1.55));
      realAudio.ready = true;
      startContinuousAudioNodes(ac);
    } catch (err) {
      console.warn('Real audio decode failed, using fallback:', err);
    } finally {
      realAudio.loading = false;
    }
  }

  function ensureAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    if (audioCtx && !realAudio.ready && !realAudio.loading) {
      initRealAudioBuffers(audioCtx);
    }
    return audioCtx;
  }

  function triggerDragBurst(duration = 0.28, intensity = 0.90) {
    realAudio.dragBurstTimer = Math.max(realAudio.dragBurstTimer, duration);
    realAudio.dragBurstIntensity = Math.max(realAudio.dragBurstIntensity, intensity);
  }

  // v32 #3: 카페 오션 라운지 전용 잔잔한 일렉트릭 피아노(Rhodes) 로파이 재즈 BGM
  const _cafeBgm = { bus: null, lp: null, timer: 0, step: 0, active: false };
  const _CAFE_CHORDS = [
    [261.63, 329.63, 392.00, 493.88, 587.33], // Cmaj9
    [220.00, 261.63, 329.63, 392.00, 493.88], // Am9
    [174.61, 220.00, 261.63, 329.63, 392.00], // Fmaj9
    [196.00, 246.94, 293.66, 349.23, 440.00], // G9
  ];
  const _CAFE_MELODY = [659.25, 0, 587.33, 523.25, 0, 493.88, 440.00, 0, 523.25, 0, 587.33, 0, 493.88, 0, 392.00, 0];
  function _playCafeRhodesNote(freq, startT, dur, vol) {
    if (!audioCtx || !_cafeBgm.lp) return;
    const o1 = audioCtx.createOscillator();
    const o2 = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o1.type = 'sine'; o1.frequency.setValueAtTime(freq, startT);
    o2.type = 'triangle'; o2.frequency.setValueAtTime(freq * 2, startT);
    const g2 = audioCtx.createGain();
    g2.gain.setValueAtTime(0.14, startT);
    g2.gain.exponentialRampToValueAtTime(0.001, startT + Math.min(0.45, dur * 0.4));
    g.gain.setValueAtTime(0.0001, startT);
    g.gain.linearRampToValueAtTime(vol, startT + 0.035);
    g.gain.exponentialRampToValueAtTime(vol * 0.42, startT + dur * 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, startT + dur);
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(_cafeBgm.lp);
    o1.start(startT); o2.start(startT);
    o1.stop(startT + dur + 0.05); o2.stop(startT + dur + 0.05);
  }
  function updateCafeLoungeBgm(rawDt, shouldPlay) {
    if (!audioCtx || audioCtx.state !== 'running') return;
    const now = audioCtx.currentTime;
    if (!_cafeBgm.bus) {
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass'; lp.frequency.value = 1450; lp.Q.value = 0.6;
      const bus = audioCtx.createGain();
      bus.gain.setValueAtTime(0.0001, now);
      lp.connect(bus); bus.connect(audioCtx.destination);
      _cafeBgm.lp = lp; _cafeBgm.bus = bus;
    }
    const targetG = shouldPlay ? 0.24 : 0.0001;
    _cafeBgm.bus.gain.setTargetAtTime(targetG, now, shouldPlay ? 0.55 : 0.25);
    if (!shouldPlay) { _cafeBgm.active = false; return; }
    if (!_cafeBgm.active) { _cafeBgm.active = true; _cafeBgm.timer = 0.05; }
    _cafeBgm.timer -= rawDt;
    if (_cafeBgm.timer <= 0) {
      const stepSec = 0.92; // ~65 BPM relaxed lounge pulse
      _cafeBgm.timer = stepSec;
      const st = _cafeBgm.step++;
      if (st % 4 === 0) {
        const ch = _CAFE_CHORDS[(st >> 2) % _CAFE_CHORDS.length];
        ch.forEach((f, idx) => _playCafeRhodesNote(f, now + idx * 0.055, stepSec * 3.85, idx === 0 ? 0.075 : 0.048));
      }
      const mel = _CAFE_MELODY[st % _CAFE_MELODY.length];
      if (mel > 0) _playCafeRhodesNote(mel, now + 0.02, stepSec * 1.45, 0.042);
    }
  }

  function updateRealAudioMixer(rawDt) {
    if (realAudio.dragBurstTimer > 0) {
      realAudio.dragBurstTimer = Math.max(0, realAudio.dragBurstTimer - rawDt);
      if (realAudio.dragBurstTimer <= 0) realAudio.dragBurstIntensity = 0;
    }
    if (!audioCtx || !realAudio.nodesStarted) return;

    const now = audioCtx.currentTime;
    if (!soundEnabled) {
      realAudio.reelGain.gain.setTargetAtTime(0.0001, now, 0.025);
      realAudio.dragGain.gain.setTargetAtTime(0.0001, now, 0.025);
      if (realAudio.seaGain) realAudio.seaGain.gain.setTargetAtTime(0.0001, now, 0.08);
      if (typeof updateCafeLoungeBgm === 'function') updateCafeLoungeBgm(rawDt, false);
      return;
    }

    const slowFactor = (game.slowMo)
      ? lerp(0.66, 1.0, clamp((game.slowMo.currentScale - 0.25) / 0.75, 0, 1))
      : 1.0;

    // 0) 여수 바다 파도 배경음 (v32 #3: 카페 로비에선 창밖처럼 아주 은은하게 저역 필터+볼륨 축소 + 잔잔한 카페 라운지 BGM)
    const inCafeNow = !!window.__inLobby && !window.__arenaOpen;
    if (realAudio.seaGain) {
      const baseSea = inCafeNow ? 0.09 : (game.state === 'FIGHTING' ? 0.58 : 0.95);
      const targetSeaG = baseSea * (1 - 0.9 * ambDuck);
      realAudio.seaGain.gain.setTargetAtTime(targetSeaG, now, 0.35);
      if (realAudio.seaCafeLp) {
        realAudio.seaCafeLp.frequency.setTargetAtTime(inCafeNow ? 340 : 18000, now, 0.35);
      }
    }
    if (typeof updateCafeLoungeBgm === 'function') updateCafeLoungeBgm(rawDt, inCafeNow && soundEnabled);

    // 1) 릴링 속도 제어: 피치 상한을 1.05x로 안정화하고 볼륨을 0.52까지 확보해 묵직한 회전감 유지
    let targetReelG = 0.0001;
    let targetReelRate = 0.86 * slowFactor;

    if (game.state === 'FIGHTING' && game.reelPower > 0.05) {
      const boostMult = game.pumpReelActive ? 1.08 : ((game.fishState === 'GLIDE' || game.fishState === 'TIRED') ? 1.04 : 1.0);
      const effPower = clamp(game.reelPower * boostMult, 0, 1.08);
      targetReelG = lerp(0.28, 0.52, clamp(effPower, 0, 1));
      targetReelRate = lerp(0.72, 1.05, clamp(effPower / 1.08, 0, 1)) * slowFactor;
    }

    // 2) 리얼 드랙 풀림 사운드 (릴 본체음을 과도하게 깎지 않으면서 묵직하게 겹침)
    let dragInt = 0;
    if (game.state === 'FIGHTING') {
      if (game.dragSlipping) {
        dragInt = Math.max(dragInt, clamp((game.tension - 80) / 18, 0.24, 1.0));
      }
      if (game.edgePeelingNow) {
        dragInt = Math.max(dragInt, 0.82);
      }
    }
    if (realAudio.dragBurstTimer > 0) {
      dragInt = Math.max(dragInt, realAudio.dragBurstIntensity);
    }
    if (game.state === 'FIGHTING') dragInt *= ftier().drag;   // v71: 드랙 비명은 40대 이상, 잔챙이는 짧은 틱 정도

    let targetDragG = 0.0001;
    let targetDragRate = 1.06 * slowFactor;
    if (dragInt > 0.02) {
      targetDragG = lerp(0.18, 0.46, dragInt);
      targetDragRate = lerp(0.98, 1.24, dragInt) * slowFactor;
      targetReelG *= 0.62;
    }

    realAudio.reelGain.gain.setTargetAtTime(targetReelG, now, targetReelG > 0.01 ? 0.038 : 0.032);
    realAudio.dragGain.gain.setTargetAtTime(targetDragG, now, targetDragG > 0.01 ? 0.024 : 0.048);
    realAudio.reelSrc.playbackRate.setTargetAtTime(clamp(targetReelRate, 0.45, 1.6), now, 0.065);
    realAudio.dragSrc.playbackRate.setTargetAtTime(clamp(targetDragRate, 0.55, 1.8), now, 0.04);
  }

  function playRealWhoosh(rate = 1.0, vol = 0.68) {
    const ac = ensureAudio();
    if (!ac || !realAudio.whooshBuf) return false;
    const now = ac.currentTime;
    const src = ac.createBufferSource();
    src.buffer = realAudio.whooshBuf;
    src.playbackRate.setValueAtTime(clamp(rate, 0.6, 1.6), now);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, now);
    src.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
    return true;
  }

  function playTone(freq, dur, type = 'sine', vol = 0.08, slideTo = null) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const slowFactor = (typeof game !== 'undefined' && game.slowMo)
      ? lerp(0.70, 1.0, clamp((game.slowMo.currentScale - 0.25) / 0.75, 0, 1))
      : 1.0;
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq * slowFactor), now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo * slowFactor), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur);
  }

  function playCastWhoosh(dist) {
    const power = clamp((dist - MIN_CAST_DIST) / (MAX_CAST_DIST - MIN_CAST_DIST), 0, 1);
    if (!playRealWhoosh(lerp(0.84, 1.08, power), lerp(0.48, 0.72, power))) {
      playTone(260 + power * 150, 0.30, 'sine', 0.075, 640 + power * 300);
    }
  }

  function playHookWhoosh(pullPower = 0.85) {
    const p = clamp(pullPower, 0.4, 1.0);
    if (!playRealWhoosh(lerp(0.94, 1.14, p), lerp(0.62, 0.86, p))) {
      playTone(300, 0.18, 'triangle', 0.07, 540);
    }
  }

  function playWhiffWhoosh() {
    if (!playRealWhoosh(1.26, 0.50)) {
      playTone(520, 0.16, 'sine', 0.055, 220);
    }
  }
  function playBiteSubPulse() {
    playTone(135, 0.22, 'sine', 0.095, 68);
  }

  let lastSplashSound = 0;
  let lastFlapSound = 0;

  // [v59] 수면 위 감성돔 꼬리치기 '파닥-파닥!' 전용 젖은 타격음 레이어
  function playSurfaceFlap(intensity = 0.75) {
    const nowMs = performance.now();
    const minGap = intensity >= 0.85 ? 115 : 175;
    if (nowMs - lastFlapSound < minGap) return;
    lastFlapSound = nowMs;
    const ac = ensureAudio();
    if (!ac) return;

    const tNow = ac.currentTime;
    const dur = lerp(0.065, 0.115, clamp(intensity, 0.2, 1.0));
    const bufSize = Math.max(256, Math.floor(ac.sampleRate * dur));
    const nBuf = ac.createBuffer(1, bufSize, ac.sampleRate);
    const data = nBuf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      const p = i / bufSize;
      // 앞부분 날카로운 수면 타격(파닥!) + 뒤쪽 물방울 잔향
      const env = Math.sin(Math.min(1, p * 5.0) * Math.PI * 0.5) * Math.pow(1 - p, 1.9);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ac.createBufferSource();
    src.buffer = nBuf;

    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(lerp(950, 1650, clamp(intensity, 0, 1)) + Math.random() * 280, tNow);
    bp.Q.value = 1.05;

    const gain = ac.createGain();
    gain.gain.setValueAtTime(lerp(0.18, 0.42, clamp(intensity, 0.2, 1.0)), tNow);
    src.connect(bp);
    bp.connect(gain);
    gain.connect(ac.destination);
    src.start(tNow);

    // 묵직한 수면 찰싹임 저역 펀치 (꼬리가 수면을 때리는 느낌)
    const osc = ac.createOscillator();
    const oGain = ac.createGain();
    osc.type = 'triangle';
    const baseF = 165 + Math.random() * 45;
    osc.frequency.setValueAtTime(baseF, tNow);
    osc.frequency.exponentialRampToValueAtTime(62, tNow + 0.075);
    oGain.gain.setValueAtTime(lerp(0.08, 0.18, clamp(intensity, 0.2, 1.0)), tNow);
    oGain.gain.exponentialRampToValueAtTime(0.0001, tNow + 0.08);
    osc.connect(oGain);
    oGain.connect(ac.destination);
    osc.start(tNow);
    osc.stop(tNow + 0.085);
  }

  function playWaterThrash(intensity = 0.7) {
    const nowMs = performance.now();
    const ac = ensureAudio();
    if (!ac) return;

    // [v59] 수면 몸부림 시 꼬리치기 파닥임 레이어를 함께 재생해 바다 배경음 위로 또렷하게 전달
    if (intensity >= 0.45) {
      playSurfaceFlap(intensity);
    }

    // 실사 수면 저항 물보라 4종 샘플링 재생 (강도별 선택 + 직전 중복 방지 + 미세 피치 변조)
    if (realAudio.splashBufs && realAudio.splashBufs.length > 0) {
      const minGap = intensity >= 0.88 ? 175 : 270;
      if (nowMs - lastSplashSound < minGap) return;
      lastSplashSound = nowMs;

      // 강한 점프/폭발적 수면 저항(>=0.85): jumping-splash(0,1) 우선 / 일반 수면 저항: release(2,3) 포함
      const pool = intensity >= 0.85 ? [0, 1] : [2, 3, 0];
      let pick = pool[Math.floor(Math.random() * pool.length)];
      if (pick === realAudio.lastSplashIdx && pool.length > 1) {
        pick = pool[(pool.indexOf(pick) + 1) % pool.length];
      }
      realAudio.lastSplashIdx = pick;
      const buf = realAudio.splashBufs[pick] || realAudio.splashBufs[0];

      const slowFactor = (typeof game !== 'undefined' && game.slowMo)
        ? lerp(0.68, 1.0, clamp((game.slowMo.currentScale - 0.25) / 0.75, 0, 1))
        : 1.0;

      const tNow = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.playbackRate.setValueAtTime(
        clamp((0.95 + Math.random() * 0.20) * slowFactor, 0.55, 1.48),
        tNow
      );

      const gain = ac.createGain();
      gain.gain.setValueAtTime(lerp(0.62, 1.08, clamp(intensity, 0.25, 1.0)), tNow);
      src.connect(gain);
      gain.connect(ac.destination);
      src.start(tNow);
      return;
    }

    if (nowMs - lastSplashSound < 140) return;
    lastSplashSound = nowMs;
    const bufSize = Math.floor(ac.sampleRate * 0.14);
    const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.45));
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 650 + intensity * 700;
    filter.Q.value = 1.2;
    const gain = ac.createGain();
    gain.gain.value = 0.09 * intensity;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start();
  }

  let lastReelClick = 0;
  function playReelTick(power, boosted = false) {
    // 실제 릴링 음원이 로드되면 연속 크로스페이드 믹서(updateRealAudioMixer)가 전담
    if (realAudio.nodesStarted) return;
    const now = performance.now();
    const interval = lerp(125, 28, power);
    if (now - lastReelClick < interval) return;
    lastReelClick = now;
    const baseFreq = boosted ? 1120 : 920;
    playTone(baseFreq + power * 420, 0.024, 'triangle', 0.042);
  }

  let lastDragSound = 0;
  function playDragScreech(intensity = 0.5) {
    // 실제 드랙 음원이 로드되면 연속 드랙 믹서(updateRealAudioMixer)가 전담 (전자 '삐비빅' 완전 제거)
    if (realAudio.nodesStarted) return;
    const now = performance.now();
    const interval = lerp(108, 55, clamp(intensity, 0, 1));
    if (now - lastDragSound < interval) return;
    lastDragSound = now;
    const freq = 1950 + intensity * 650 + Math.random() * 180;
    playTone(freq, 0.07, 'sawtooth', 0.045 + intensity * 0.025, freq * 0.78);
  }

  let lastDragTickSound = 0;
  function playDragTick(intensity = 0.5) {
    const now = performance.now();
    const minGap = lerp(190, 72, clamp(intensity, 0, 1));
    if (now - lastDragTickSound < minGap) return;
    lastDragTickSound = now;
    const freq = 2350 + intensity * 780 + Math.random() * 140;
    playTone(freq, 0.026, 'triangle', 0.032 + intensity * 0.028, freq * 0.72);
  }

  let lastCreakSound = 0;
  function playCarbonCreak(intensity = 0.5) {
    const now = performance.now();
    if (now - lastCreakSound < 240) return;
    lastCreakSound = now;
    const baseF = 145 + intensity * 65;
    playTone(baseF, 0.13, 'triangle', 0.036 + intensity * 0.024, baseF * 1.28);
  }

  let lastCounterHum = 0;
  function playCounterHum(progress = 0.5) {
    const now = performance.now();
    const interval = lerp(150, 72, clamp(progress, 0, 1));
    if (now - lastCounterHum < interval) return;
    lastCounterHum = now;
    const f = lerp(260, 520, clamp(progress, 0, 1));
    playTone(f, 0.065, 'sine', 0.026 + progress * 0.022, f * 1.08);
  }

