/* ON THE LINE · js/03-ocean-webgl-assets-creel.js — 원본 메인 스크립트 578~1087줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ---------------- WebGL 1.0 실시간 3D 바다 셰이더 엔진 ---------------- */
  const oceanGL = {
    gl: null,
    program: null,
    uniforms: {},
    ready: false
  };
  window._oceanGl = oceanGL;

  function initOceanWebGL() {
    const gl = oceanGlCanvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance'
    }) || oceanGlCanvas.getContext('experimental-webgl');

    if (!gl) return;

    const vsSrc = `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = aPos * 0.5 + 0.5;
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `;

    const fsSrc = `
      precision highp float;
      varying vec2 vUv;

      uniform vec2 uRes;
      uniform float uTime;
      uniform float uHorizon;
        uniform float uCamElev;
      uniform vec2 uShake;
      uniform float uCamYaw;
      uniform float uCamRoll;
      uniform float uZoom;

      vec2 rot2D(vec2 v, float a) {
        float c = cos(a);
        float s = sin(a);
        return vec2(v.x * c - v.y * s, v.x * s + v.y * c);
      }

      uniform vec3 uSkyTop;
      uniform vec3 uSkyMid;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform vec3 uWaterDeep;
      uniform vec3 uWaterShallow;
      uniform vec3 uWaterSSS;
      uniform vec3 uCloudTint;
      uniform float uCloudDensity;
      uniform float uWaveHeight;
      uniform float uWaveSpeed;
      uniform float uChoppiness;
      uniform float uFoamAmount;
      uniform vec2 uCurrentDrift;

      // 빠른 무패턴 해시 & 2D 밸류 노이즈
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = p - i;
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.03 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      // 순수 무격자(Zero-Grid) 해석적 12파동 3D 해수면 함수
      // vnoise/floor/fract/abs를 일절 쓰지 않아 가로·세로·대각선 직선 이음새가 원천적으로 불가능
      // 반환값: vec3(파고 h, x기울기 dH/dx, z기울기 dH/dz)
      vec3 evalSea(vec2 p, float t, float detailAtten) {
        vec2 q = p;
        float h = 0.0;
        vec2 grad = vec2(0.0);
        float wSum = 0.0;

        float freq = 0.56;
        float amp = 0.55;
        float speed = 1.38;
        float sharp = 0.90 + uChoppiness * 0.48;
        float drag = 0.26;

        // 1) 대너울 + 중파 (6개 황금각 방향 파동: 원경까지 유지)
        for (int i = 0; i < 6; i++) {
          float fi = float(i);
          float ang = 1.42 + fi * 2.3999632;
          vec2 dir = vec2(cos(ang), sin(ang));

          float phase = dot(q, dir) * freq + t * speed + fi * 1.73205;
          float s = sin(phase);
          float c = cos(phase);
          float w = exp((s - 1.0) * sharp);
          float dw = w * c * sharp;

          h += w * amp;
          grad += dir * (dw * freq * amp);
          wSum += amp;

          // 이전 파동의 해석적 기울기로 다음 옥타브 좌표를 부드럽게 왜곡 (평행 줄무늬 제거)
          q -= dir * (dw * drag);

          freq *= 1.26;
          amp *= 0.79;
          speed *= 1.09;
          sharp = mix(sharp, 1.0, 0.06);
          drag *= 0.88;
        }

        // 2) 근경 잔물결 (6개 황금각 방향 파동: 원경 모와레 방지 감쇠)
        if (detailAtten > 0.015) {
          for (int i = 6; i < 12; i++) {
            float fi = float(i);
            float ang = 1.42 + fi * 2.3999632;
            vec2 dir = vec2(cos(ang), sin(ang));

            float phase = dot(q, dir) * freq + t * speed + fi * 1.73205;
            float s = sin(phase);
            float c = cos(phase);
            float w = exp((s - 1.0) * sharp);
            float dw = w * c * sharp;

            float a = amp * detailAtten;
            h += w * a;
            grad += dir * (dw * freq * a);
            wSum += a;

            q -= dir * (dw * drag * detailAtten);

            freq *= 1.24;
            amp *= 0.78;
            speed *= 1.08;
            drag *= 0.86;
          }
        }

        float normScale = (1.35 * uWaveHeight) / max(0.001, wSum);
        return vec3(h * normScale, grad.x * normScale, grad.y * normScale);
      }

      vec3 evalSky(vec3 dir, vec3 sunDir) {
        float y = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uSkyHorizon, uSkyMid, smoothstep(0.0, 0.28, y));
        col = mix(col, uSkyTop, smoothstep(0.22, 0.82, y));

        // 은은한 고층 구름결
        if (uCloudDensity > 0.01 && y > 0.015) {
          vec2 cloudUv = dir.xz / (y + 0.18) * 1.25 + vec2(uTime * 0.014, -uTime * 0.008);
          float c = fbm(cloudUv);
          float cloudMask = smoothstep(0.46, 0.84, c) * smoothstep(0.015, 0.20, y) * uCloudDensity;
          col = mix(col, uCloudTint, cloudMask * 0.58);
        }

        // 태양 / 달 / 집어등 대기 글로우
        float sunAmt = max(dot(dir, sunDir), 0.0);
        col += uSunColor * pow(sunAmt, 8.0) * 0.24;
        col += uSunColor * pow(sunAmt, 96.0) * 0.55;
        return col;
      }

      void main() {
        // 슬로우 모션 줌인 + 자이로 수평선 틸트(±2.5°) + 카메라 진동 적용
        float aspect = uRes.x / max(1.0, uRes.y);
        vec2 centered = (vUv - 0.5) / max(0.5, uZoom);
        if (abs(uCamRoll) > 0.0001) {
          vec2 aspP = vec2(centered.x * aspect, centered.y);
          aspP = rot2D(aspP, uCamRoll);
          centered = vec2(aspP.x / aspect, aspP.y);
        }
        vec2 uv = centered + 0.5 + uShake;
        // Canvas Y는 위가 0이므로 WebGL(아래가 0) 수평선은 1.0 - uHorizon
        float horizonY = 1.0 - uHorizon;
        vec3 sunDir = normalize(uSunDir);

        // 1) 하늘 영역 (카메라 좌우 패닝 uCamYaw에 맞춰 3D 회전)
        if (uv.y >= horizonY) {
          float skyH = max(0.001, 1.0 - horizonY);
          float sy = (uv.y - horizonY) / skyH;
          vec3 skyRay = normalize(vec3((uv.x - 0.5) * aspect * 1.15, sy * 0.78, 1.0));
          skyRay.xz = rot2D(skyRay.xz, uCamYaw);
          vec3 skyCol = evalSky(skyRay, sunDir);
          // 수평선 안개 띠
          float mist = exp(-sy * 12.0);
          skyCol = mix(skyCol, uSkyHorizon, mist * 0.55);
          gl_FragColor = vec4(skyCol, 1.0);
          return;
        }

        // 2) 3D 원근 투영 바다 영역 (카메라 좌우 패닝 uCamYaw 월드 회전 연동)
        float t = uTime * uWaveSpeed;
        float depthY = max(0.0025, horizonY - uv.y);
        // 카메라 높이(3.2m 갯바위 시점)에서 수면 평면 교차 거리
        float dist = (2.65 * max(0.8, uCamElev)) / depthY;
        vec2 localSeaPos = vec2((uv.x - 0.5) * aspect * dist * 1.12, dist);
        vec2 seaPos = rot2D(localSeaPos, uCamYaw);
        seaPos += uCurrentDrift * t;

        // 거리에 따른 안티앨리어싱 감쇠 (멀수록 잔물결 부드럽게)
        float detailAtten = exp(-dist * 0.036);

        // 해석적 파고 및 기울기(Normal) 직접 계산 (유한차분 오차 및 격자 경계 0%)
        vec3 seaInit = evalSea(seaPos, t, detailAtten * 0.5);
        // 3D 시차 왜곡(Parallax): 카메라 시선 방향으로 파도가 솟아오른 입체감 부여
        vec2 forwardDir = rot2D(vec2(0.0, 1.0), uCamYaw);
        vec2 displacedPos = seaPos - forwardDir * (seaInit.x * 0.32);
        vec3 seaData = evalSea(displacedPos, t, detailAtten);
        float h0 = seaData.x;

        float normalScale = mix(0.45, 1.38, exp(-dist * 0.022));
        vec3 N = normalize(vec3(-seaData.y * normalScale, 1.0, -seaData.z * normalScale));

        // 시선 벡터 V (수면 -> 카메라, 월드 공간 기준 회전)
        vec3 V = normalize(vec3(-(uv.x - 0.5) * aspect * 1.12, depthY * 1.28 + 0.05, -1.0));
        V.xz = rot2D(V.xz, uCamYaw);
        float NoV = max(dot(N, V), 0.001);

        // 프레넬 반사 계수 (Schlick)
        float fresnel = 0.03 + 0.97 * pow(1.0 - NoV, 4.2);
        fresnel = clamp(fresnel, 0.04, 0.94);

        // 하늘 반사
        vec3 R = reflect(-V, N);
        R.y = abs(R.y);
        vec3 reflCol = evalSky(R, sunDir);

        // 깊은 바닷물 굴절 + 파도 마루 피하산란(SSS: 여수 청록빛 투과)
        float waveFactor = clamp(h0 / max(0.35, 1.35 * uWaveHeight), 0.0, 1.0);
        vec3 waterCol = mix(uWaterDeep, uWaterShallow, clamp(waveFactor * 0.85 + 0.12, 0.0, 1.0));
        float sssMask = pow(waveFactor, 2.0) * pow(max(dot(V, -sunDir) * 0.5 + 0.5, 0.0), 1.6);
        waterCol += uWaterSSS * sssMask * 0.55;

        // 프레넬 합성
        vec3 col = mix(waterCol, reflCol, fresnel * 0.82);

        // 물리 기반 윤슬(Specular Glints) — 파도 경사면 + 미세 잔물결 반짝임(실사 윤슬)
        vec3 Hvec = normalize(sunDir + V);
        float specSharp = pow(max(dot(N, Hvec), 0.0), 220.0);
        float specBroad = pow(max(dot(N, Hvec), 0.0), 28.0);
        float specMask = smoothstep(0.005, 0.06, depthY);
        // 고주파 미세 파면 기반 간헐적 윤슬 — 좁은 태양 반사 경로에서 찰나적으로만 반짝임
        float g1 = sin(displacedPos.x * 8.6 + displacedPos.y * 6.1 + t * 2.1) * cos(displacedPos.x * 6.2 - displacedPos.y * 9.2 - t * 1.6);
        float g2 = sin(displacedPos.x * 15.2 - displacedPos.y * 11.4 + t * 2.8) * cos(displacedPos.y * 13.8 + displacedPos.x * 4.7 - t * 2.3);
        vec3 Nmicro = normalize(N + vec3((g1 + g2 * 0.55) * 0.095, 0.0, (g2 - g1 * 0.45) * 0.095));
        float glitterRaw = pow(max(dot(Nmicro, Hvec), 0.0), 760.0);
        float pulseGate = smoothstep(0.35, 0.92, sin(t * 0.72 + displacedPos.x * 0.42 - displacedPos.y * 0.36) * cos(t * 0.48 + displacedPos.y * 0.58));
        float glitterSpark = smoothstep(0.70, 0.99, glitterRaw) * (0.18 + 0.82 * pulseGate);
        float glitterPath = pow(max(dot(vec3(0.0, 1.0, 0.0), Hvec), 0.0), 14.0);
        col += uSunColor * (specSharp * 1.15 + specBroad * 0.14 + glitterSpark * (0.85 + glitterPath * 1.45)) * specMask;

        // 거친 파도 마루 백파(Whitecap Foam)
        if (uFoamAmount > 0.02) {
          float foamNoise = fbm(displacedPos * 1.15 + vec2(t * 0.25, -t * 0.30));
          float crest = smoothstep(0.58 - uFoamAmount * 0.22, 0.96, waveFactor + foamNoise * 0.34);
          float foamMask = crest * uFoamAmount * smoothstep(0.004, 0.08, depthY) * exp(-dist * 0.022);
          vec3 foamCol = mix(vec3(0.76, 0.86, 0.92), vec3(0.95, 0.98, 1.0), foamNoise);
          col = mix(col, foamCol, clamp(foamMask * 0.72, 0.0, 0.75));
        }

        // 수평선 원경 안개(Atmospheric Haze)로 하늘과 자연스럽게 접합
        float fog = 1.0 - exp(-dist * 0.0115);
        float horizonBlend = smoothstep(0.0, 0.032, depthY);
        col = mix(uSkyHorizon, mix(col, uSkyHorizon, fog * 0.82), horizonBlend);

        // 미세 필름 톤매핑 (하이라이트 자연스럽게 롤오프)
        col = col / (col + vec3(0.88)) * 1.16;
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('Ocean shader error:', gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('Ocean program link error:', gl.getProgramInfoLog(prog));
      return;
    }

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uNames = [
      'uRes', 'uTime', 'uHorizon', 'uCamElev', 'uShake', 'uCamYaw', 'uCamRoll', 'uZoom',
      'uSkyTop', 'uSkyMid', 'uSkyHorizon', 'uSunColor', 'uSunDir',
      'uWaterDeep', 'uWaterShallow', 'uWaterSSS', 'uCloudTint', 'uCloudDensity',
      'uWaveHeight', 'uWaveSpeed', 'uChoppiness', 'uFoamAmount', 'uCurrentDrift'
    ];
    const uMap = {};
    for (const n of uNames) uMap[n] = gl.getUniformLocation(prog, n);

    oceanGL.gl = gl;
    oceanGL.program = prog;
    oceanGL.uniforms = uMap;
    oceanGL.ready = true;
    gl.useProgram(prog);
    gl.viewport(0, 0, oceanGlCanvas.width, oceanGlCanvas.height);
  }

  function renderOceanWebGL(shakePxX, shakePxY) {
    if (!oceanGL.ready) return;
    const gl = oceanGL.gl;
    const u = oceanGL.uniforms;
    const th = getActiveTheme();

    gl.useProgram(oceanGL.program);
    gl.uniform2f(u.uRes, oceanGlCanvas.width, oceanGlCanvas.height);
    gl.uniform1f(u.uTime, game.time);
    const inCafe = !!window.__inLobby;
    gl.uniform1f(u.uHorizon, inCafe ? (HORIZON_RATIO - 0.042) : HORIZON_RATIO);
    gl.uniform1f(u.uCamElev, inCafe ? 5.25 : 1.0);
    gl.uniform2f(u.uShake, -shakePxX / Math.max(1, W), shakePxY / Math.max(1, H));
    const camTilt = game.camTiltRad || 0;
    const tiltOverscan = 1.0 + Math.abs(camTilt) * 1.25;
    gl.uniform1f(u.uCamYaw, (game.cameraPanX || 0) * 0.22);
    gl.uniform1f(u.uCamRoll, camTilt);
    const entryEase = 1 - Math.pow(1 - clamp(entryProg, 0, 1), 3);
    const entryZoom = titleDismissed ? lerp(1.09, 1.0, entryEase) : 1.09;
    gl.uniform1f(u.uZoom, ((game.slowMo && game.slowMo.zoom) ? game.slowMo.zoom : 1.0) * (game.biteFocusZoom || 1.0) * tiltOverscan * entryZoom);

    gl.uniform3fv(u.uSkyTop, th.skyTop);
    gl.uniform3fv(u.uSkyMid, th.skyMid);
    gl.uniform3fv(u.uSkyHorizon, th.skyHorizon);
    gl.uniform3fv(u.uSunColor, th.sunColor);
    gl.uniform3fv(u.uSunDir, th.sunDir);
    gl.uniform3fv(u.uWaterDeep, th.waterDeep);
    gl.uniform3fv(u.uWaterShallow, th.waterShallow);
    gl.uniform3fv(u.uWaterSSS, th.waterSSS);
    gl.uniform3fv(u.uCloudTint, th.cloudTint);
    gl.uniform1f(u.uCloudDensity, th.cloudDensity);
    const cafeCalm = inCafe ? 0.58 : 1.0;
    gl.uniform1f(u.uWaveHeight, th.waveHeight * (getActiveSpot().waveMult || 1.0) * cafeCalm);
    gl.uniform1f(u.uWaveSpeed, th.waveSpeed * (inCafe ? 0.72 : 1.0));
    gl.uniform1f(u.uChoppiness, th.waveChoppiness * (inCafe ? 0.65 : 1.0));
    gl.uniform1f(u.uFoamAmount, th.foamAmount * (inCafe ? 0.50 : 1.0));
    gl.uniform2fv(u.uCurrentDrift, th.currentDrift);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  initOceanWebGL();

  function getRulerMaxCm(fishCm) {
    if (fishCm <= 36) return 40;
    if (fishCm <= 56) return 60;
    if (fishCm <= 76) return 80;
    return 100;
  }

  /* ---------------- 실사 에셋 로더 (감성돔 · 플래그십 LB 릴 · 여수 바다 배경) ---------------- */
  const REAL_ASSETS = {
    fish: new Image(),
    reel: new Image(),
    oceanBg: new Image(),
    fishReady: false,
    reelReady: false,
    bgReady: false
  };
  REAL_ASSETS.fish.onload = () => { REAL_ASSETS.fishReady = true; };
  REAL_ASSETS.reel.onload = () => { REAL_ASSETS.reelReady = true; };
  REAL_ASSETS.oceanBg.onload = () => { REAL_ASSETS.bgReady = true; };
  // [v62] 실사 21:9 와이드 파노라마 에셋 (돌산 갯바위 & 돌산대교 해상낚시펜션)
  REAL_ASSETS.bgPanos = {};
  REAL_ASSETS.bgPanoReady = {};
  const PANO_DATA_URLS = {
    rock_dawn: "assets/img/pano_rock_dawn.webp",
    rock_sunset: "assets/img/pano_rock_sunset.webp",
    rock_night: "assets/img/pano_rock_night.webp",
    pension_day: "assets/img/pano_pension_day.webp",
    pension_sunset: "assets/img/pano_pension_sunset.webp",
    pension_night: "assets/img/pano_pension_night.webp"
  };
  for (const [k, url] of Object.entries(PANO_DATA_URLS)) {
    const img = new Image();
    img.onload = () => { REAL_ASSETS.bgPanoReady[k] = true; };
    img.src = url;
    REAL_ASSETS.bgPanos[k] = img;
  }

  REAL_ASSETS.fish.src = "assets/img/fish.webp";
  REAL_ASSETS.reel.src = "assets/img/reel.webp";
  REAL_ASSETS.oceanBg.src = "assets/img/ocean_bg.webp";


  /* ---------------- 어망(조과 기록) localStorage 관리 ---------------- */
  const STORAGE_KEY = 'yeosu_gamsung_creel_v1';
  let creelRecords = [];
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) creelRecords = JSON.parse(saved) || [];
  } catch (e) {}

  function formatCatchDateTime(d) {
    const pad2 = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}.${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }

  function saveCreelRecord(sizeCm, weightKg, distM) {
    const now = new Date();
    creelRecords.unshift({
      species: getActiveSpecies().name,
      size: Number(sizeCm.toFixed(1)),
      weight: Number(weightKg),
      dist: Number(distM.toFixed(1)),
      dateTime: formatCatchDateTime(now),
      timestamp: now.getTime(),
      time: now.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })
    });
    if (creelRecords.length > 50) creelRecords.length = 50;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(creelRecords)); } catch (e) {}
    updateCreelUI();
    if (window.__cloudScheduleSave) window.__cloudScheduleSave();
  }

  function updateCreelUI() {
    creelCountBadge.textContent = String(creelRecords.length);
    creelTotalCount.textContent = `${creelRecords.length}마리`;
    if (creelRecords.length === 0) {
      creelMaxSize.textContent = '-';
      creelTrophyCount.textContent = '0마리';
      creelList.innerHTML = '<div class="creel-empty">아직 낚은 감성돔이 없습니다.</div>';
      return;
    }
    let maxCm = 0;
    let trophies = 0;
    for (const r of creelRecords) {
      if (r.size > maxCm) maxCm = r.size;
      if (r.size >= 50.0) trophies++;
    }
    creelMaxSize.textContent = `${maxCm.toFixed(1)}cm`;
    creelTrophyCount.textContent = `${trophies}마리`;
    let bestMarked = false;
    creelList.innerHTML = creelRecords.map((r) => {
      const spName = r.species || '감성돔';
      const caughtAt = r.dateTime || (r.timestamp ? formatCatchDateTime(new Date(r.timestamp)) : (r.time || ''));
      const gCls = r.size >= 50 ? 'g5' : (r.size >= 40 ? 'g4' : (r.size >= 30 ? 'g3' : ''));
      const gLbl = r.size >= 50 ? '5짜+' : (r.size >= 40 ? '4짜' : (r.size >= 30 ? '3짜' : '2짜'));
      const isBest = !bestMarked && Math.abs(r.size - maxCm) < 0.05;
      if (isBest) bestMarked = true;
      const pct = Math.max(14, Math.min(100, Math.round(((r.size - 16) / 42) * 100)));
      return `
      <div class="creel-item">
        <div class="creel-item-left" style="flex:1;min-width:0;">
          <span class="creel-grade-pill ${gCls}">${gLbl}</span>
          <div class="creel-item-info" style="flex:1;min-width:0;">
            <span class="creel-item-name">${spName}${isBest ? '<span class="creel-best-tag">BEST</span>' : ''}</span>
            ${caughtAt ? `<span class="creel-item-time">${caughtAt}</span>` : ''}
            <div class="creel-bar-track"><div class="creel-bar-fill ${gCls}" style="width:${pct}%"></div></div>
          </div>
        </div>
        <div class="creel-item-right" style="font-variant-numeric:tabular-nums;">${r.size.toFixed(1)}cm · ${r.weight.toFixed(2)}kg</div>
      </div>`;
    }).join('');
    if (typeof syncLobbySubBadges === 'function') syncLobbySubBadges();
  }
  updateCreelUI();

  btnCreel.addEventListener('click', () => {
    updateCreelUI();
    creelModal.classList.add('show');
  });
  btnCloseCreel.addEventListener('click', () => creelModal.classList.remove('show'));
  btnCloseCreelBottom.addEventListener('click', () => creelModal.classList.remove('show'));

