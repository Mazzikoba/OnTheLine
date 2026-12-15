/* ON THE LINE · js/10-fish3d-engine.js — 원본 메인 스크립트 7086~7692줄. 파일 번호 순서대로 로드됨(순서 변경 금지). */
'use strict';
  /* ---------------- 실시간 WebGL 3D 측편형 감성돔 엔진 v39 (실사 텍스처 우선 · 돔류 측편 체형 · 젖은 비늘 광택) ---------------- */
  const FISH_3D_CAM_PITCH = 0.42; // ~24도 갯바위 하향 시점 (감성돔 체고·등가시·측면 비율 최적화)
  const FISH_3D_CAM_DIST = 2.85;
  const FISH_3D_FOV_SCALE = 1.96;
  const FISH_3D_OFFSIZE = 420;

  function computeFish3DBasis(fwd, rollRad) {
    const fLen = Math.max(0.001, Math.hypot(fwd.x, fwd.y, fwd.z));
    const fx = fwd.x / fLen, fy = fwd.y / fLen, fz = fwd.z / fLen;

    let ux = 0, uy = 1, uz = 0;
    if (Math.abs(fy) > 0.94) {
      ux = 0; uy = 0.25; uz = 0.968;
    }

    // R0 = normalize(cross(F, WUp)) -> 오른쪽 체측(+Z model)
    let rx0 = fy * uz - fz * uy;
    let ry0 = fz * ux - fx * uz;
    let rz0 = fx * uy - fy * ux;
    const rLen = Math.max(0.001, Math.hypot(rx0, ry0, rz0));
    rx0 /= rLen; ry0 /= rLen; rz0 /= rLen;

    // U0 = cross(R0, F) -> 등지느러미 방향(+Y model)
    const ux0 = ry0 * fz - rz0 * fy;
    const uy0 = rz0 * fx - rx0 * fz;
    const uz0 = rx0 * fy - ry0 * fx;

    const cR = Math.cos(rollRad);
    const sR = Math.sin(rollRad);

    const mUx = ux0 * cR + rx0 * sR;
    const mUy = uy0 * cR + ry0 * sR;
    const mUz = uz0 * cR + rz0 * sR;

    const mRx = rx0 * cR - ux0 * sR;
    const mRy = ry0 * cR - uy0 * sR;
    const mRz = rz0 * cR - uz0 * sR;

    // Model +X = 꼬리(-F), +Y = 등(U), +Z = 오른쪽 체측(R)
    return {
      tx: -fx, ty: -fy, tz: -fz,
      ux: mUx, uy: mUy, uz: mUz,
      rx: mRx, ry: mRy, rz: mRz
    };
  }

  function projectFishBodyCenterOffset(fwd, rollRad, bodyLenPx) {
    const b = computeFish3DBasis(fwd, rollRad);
    const lx = 0.42;
    const wx = b.tx * lx;
    const wy = b.ty * lx;
    const wz = b.tz * lx;
    const cp = Math.cos(FISH_3D_CAM_PITCH);
    const sp = Math.sin(FISH_3D_CAM_PITCH);
    const vx = wx;
    const vy = wy * cp - wz * sp;
    const vz = wy * sp + wz * cp - FISH_3D_CAM_DIST;
    const ndcX = (vx * FISH_3D_FOV_SCALE) / Math.max(0.5, -vz);
    const ndcY = (vy * FISH_3D_FOV_SCALE) / Math.max(0.5, -vz);
    const unitPx = bodyLenPx / (FISH_3D_FOV_SCALE / FISH_3D_CAM_DIST);
    return {
      dx: ndcX * unitPx,
      dy: -ndcY * unitPx
    };
  }

  const fish3dCanvas = document.createElement('canvas');
  fish3dCanvas.width = FISH_3D_OFFSIZE;
  fish3dCanvas.height = FISH_3D_OFFSIZE;

  const fish3dGL = {
    gl: null,
    program: null,
    uniforms: {},
    attribs: {},
    vboPos: null,
    vboNorm: null,
    vboUv: null,
    vboMeta: null,
    ibo: null,
    indexCount: 0,
    tex: null,
    texUploaded: false,
    ready: false
  };

  function samplePiecewise(pts, u) {
    if (u <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (u <= pts[i][0]) {
        const t = (u - pts[i - 1][0]) / Math.max(0.0001, pts[i][0] - pts[i - 1][0]);
        return pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
      }
    }
    return pts[pts.length - 1][1];
  }

  function buildFish3DMesh() {
    // 실제 감성돔 실사 사진(529x313) 정밀 상·하단 외곽선(37구간)
    const yTops = [0.4537, 0.3962, 0.3546, 0.3195, 0.2812, 0.2492, 0.2236, 0.2045, 0.1917, 0.1789, 0.0703, 0.0895, 0.0351, 0.0511, 0.0256, 0.0479, 0.0831, 0.1086, 0.099, 0.131, 0.1565, 0.1821, 0.1981, 0.1981, 0.2109, 0.2492, 0.2812, 0.3546, 0.4409, 0.4249, 0.4026, 0.377, 0.3514, 0.3227, 0.3003, 0.2843, 0.2843];
    const yBots = [0.7093, 0.6933, 0.7093, 0.722, 0.7412, 0.7572, 0.7923, 0.7891, 0.8051, 0.8115, 0.8466, 0.8818, 0.9105, 0.9425, 0.9489, 0.8403, 0.8339, 0.8243, 0.8243, 0.8179, 0.8243, 0.8371, 0.8658, 0.8786, 0.8403, 0.8147, 0.7348, 0.655, 0.655, 0.6613, 0.6869, 0.7157, 0.7444, 0.7732, 0.7955, 0.7987, 0.7987];

    // 감성돔 몸통(Torso)과 얇은 등가시·배·꼬리지느러미 경계선
    const bodyTopPts = [
      [0.00, 0.49], [0.06, 0.37], [0.14, 0.27], [0.24, 0.21],
      [0.36, 0.19], [0.50, 0.21], [0.62, 0.27], [0.72, 0.37], [0.79, 0.46], [1.00, 0.50]
    ];
    const bodyBotPts = [
      [0.00, 0.64], [0.08, 0.70], [0.18, 0.75], [0.30, 0.78],
      [0.46, 0.78], [0.60, 0.74], [0.70, 0.67], [0.78, 0.61], [1.00, 0.56]
    ];
    // 실제 감성돔 측편형(체고가 높고 좌우로 날씬한 돔 체형) 두께 프로파일 (기존 0.132 -> 0.064)
    const thickPts = [
      [0.00, 0.006], [0.04, 0.026], [0.10, 0.044], [0.18, 0.056],
      [0.28, 0.064], [0.42, 0.058], [0.56, 0.042], [0.68, 0.024],
      [0.77, 0.011], [0.83, 0.002], [1.00, 0.000]
    ];

    const aspect = 313 / 529;
    const vMouth = 0.585;
    const uMouth = 0.012;
    const NU = 36;
    const NV = 22;

    const positions = [];
    const normals = [];
    const uvs = [];
    const metas = [];
    const indices = [];

    function pushVert(x, y, z, nx, ny, nz, u, v, finTag, finSpan, bodyMask, uCoord) {
      const idx = positions.length / 3;
      positions.push(x, y, z);
      normals.push(nx, ny, nz);
      uvs.push(u, v);
      metas.push(finTag, finSpan, bodyMask, uCoord);
      return idx;
    }

    // 좌(+Z)·우(-Z) 양면 측편형 3D 몸통 + 실사 외곽선 100% 보존 (이질적인 코드 지느러미·입 구멍 제거!)
    for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
      const side = sideIdx === 0 ? 1 : -1;
      const baseV = positions.length / 3;

      for (let iu = 0; iu <= NU; iu++) {
        const u = iu / NU;
        const yt = yTops[iu];
        const yb = yBots[iu];
        const bTop = samplePiecewise(bodyTopPts, u);
        const bBot = samplePiecewise(bodyBotPts, u);
        const maxT = samplePiecewise(thickPts, u);

        for (let iv = 0; iv <= NV; iv++) {
          const tv = iv / NV;
          const v = lerp(yt, yb, tv);

          let bodyMask = 0.0;
          let zMag = 0.0012;
          if (u < 0.80 && v >= bTop && v <= bBot) {
            const bt = clamp((v - bTop) / Math.max(0.01, bBot - bTop), 0, 1);
            // 돔류 특유의 매끈한 렌즈형 측편 단면 (등쪽이 살짝 도톰하고 배쪽이 날렵함)
            const vertBulge = Math.pow(Math.sin(bt * Math.PI), 0.72);
            const gillBump = 1.0 + 0.06 * Math.exp(-Math.pow((u - 0.21) / 0.045, 2));
            zMag = Math.max(0.0012, maxT * vertBulge * gillBump);
            bodyMask = clamp(Math.sin(bt * Math.PI) * 1.25, 0, 1);
          }

          // 모든 테두리(주둥이 끝, 등가시 끝, 배지느러미 끝, 꼬리 끝)에서 z=0으로 완벽히 봉합
          if (iv === 0 || iv === NV || iu === 0 || iu === NU) zMag = 0.0;
          const x = u - uMouth;
          const y = (vMouth - v) * aspect;
          const z = side * zMag;

          pushVert(x, y, z, 0, 0, side, u, v, 0.0, 0.0, bodyMask, u);
        }
      }

      const stride = NV + 1;
      for (let iu = 0; iu < NU; iu++) {
        for (let iv = 0; iv < NV; iv++) {
          const a = baseV + iu * stride + iv;
          const b = baseV + (iu + 1) * stride + iv;
          const c = baseV + (iu + 1) * stride + (iv + 1);
          const d = baseV + iu * stride + (iv + 1);
          if (side > 0) {
            indices.push(a, d, b, b, d, c);
          } else {
            indices.push(a, b, d, b, c, d);
          }
        }
      }
    }

    // 면적 가중 정점 노멀 재계산 (부드러운 측편 곡면 반사광)
    const bodyVertCount = positions.length / 3;
    const accN = new Float32Array(bodyVertCount * 3);
    for (let t = 0; t < indices.length; t += 3) {
      const i0 = indices[t], i1 = indices[t + 1], i2 = indices[t + 2];
      const ax = positions[i0 * 3], ay = positions[i0 * 3 + 1], az = positions[i0 * 3 + 2];
      const bx = positions[i1 * 3], by = positions[i1 * 3 + 1], bz = positions[i1 * 3 + 2];
      const cx = positions[i2 * 3], cy = positions[i2 * 3 + 1], cz = positions[i2 * 3 + 2];
      const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
      const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
      const nx = e1y * e2z - e1z * e2y;
      const ny = e1z * e2x - e1x * e2z;
      const nz = e1x * e2y - e1y * e2x;
      accN[i0 * 3] += nx; accN[i0 * 3 + 1] += ny; accN[i0 * 3 + 2] += nz;
      accN[i1 * 3] += nx; accN[i1 * 3 + 1] += ny; accN[i1 * 3 + 2] += nz;
      accN[i2 * 3] += nx; accN[i2 * 3 + 1] += ny; accN[i2 * 3 + 2] += nz;
    }
    for (let i = 0; i < bodyVertCount; i++) {
      const nx = accN[i * 3], ny = accN[i * 3 + 1], nz = accN[i * 3 + 2];
      const l = Math.max(0.0001, Math.hypot(nx, ny, nz));
      normals[i * 3] = nx / l;
      normals[i * 3 + 1] = ny / l;
      normals[i * 3 + 2] = nz / l;
    }

    return {
      positions: new Float32Array(positions),
      normals: new Float32Array(normals),
      uvs: new Float32Array(uvs),
      metas: new Float32Array(metas),
      indices: new Uint16Array(indices)
    };
  }

  function initFish3DWebGL() {
    const gl = fish3dCanvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      depth: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance'
    }) || fish3dCanvas.getContext('experimental-webgl', { alpha: true, depth: true });
    if (!gl) return;

    const vsSrc = `
      precision highp float;
      attribute vec3 aPos;
      attribute vec3 aNorm;
      attribute vec2 aUv;
      attribute vec4 aMeta; // x=finTag, y=finSpan, z=bodyMask, w=uCoord

      uniform mat3 uModelMat;
      uniform float uCurve;
      uniform float uSwimPhase;
      uniform float uSwimAmp;
      uniform float uHeadShake;
      uniform float uThrash;
      uniform float uCamPitch;
      uniform float uCamDist;
      uniform float uFovScale;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying vec4 vMeta;

      void main() {
        vec3 pos = aPos;
        vec3 nrm = aNorm;

        // 실시간 3D 척추 굴곡(C-커브) + 꼬리 S자 추진 파동 (입 x=0 고정!)
        float u = clamp(pos.x, 0.0, 1.0);
        float cBend = uCurve * pow(u, 1.65) * 0.28;
        float ph = uSwimPhase - u * 4.5;
        float sWave = sin(ph) * uSwimAmp * pow(u, 1.32);
        float headWobble = uHeadShake * sin(uSwimPhase * 1.35) * 0.018 * (1.0 - u) * smoothstep(0.0, 0.14, u);
        float zOff = cBend + sWave + headWobble;

        pos.z += zOff;
        pos.x -= 0.14 * zOff * zOff;

        // 굴곡 기울기(dz/du)에 맞춰 3D 노멀 회전 -> 꼬리를 칠 때마다 젖은 비늘 광택이 흐름
        float uSafe = max(u, 0.002);
        float dzdu = uCurve * 1.65 * pow(uSafe, 0.65) * 0.28
                   + (1.32 * pow(uSafe, 0.32) * sin(ph) - 4.5 * pow(uSafe, 1.32) * cos(ph)) * uSwimAmp;
        float bendAng = clamp(atan(dzdu), -0.82, 0.82);
        float cb = cos(bendAng);
        float sb = sin(bendAng);
        nrm = normalize(vec3(nrm.x * cb - nrm.z * sb, nrm.y, nrm.x * sb + nrm.z * cb));

        vec3 wPos = uModelMat * pos;
        vec3 wNorm = normalize(uModelMat * nrm);

        vWorldPos = wPos;
        vWorldNorm = wNorm;
        vUv = aUv;
        vMeta = aMeta;

        // 갯바위 하향 카메라 투영
        float cp = cos(uCamPitch);
        float sp = sin(uCamPitch);
        vec3 vPos = vec3(
          wPos.x,
          wPos.y * cp - wPos.z * sp,
          wPos.y * sp + wPos.z * cp - uCamDist
        );

        float denom = max(0.35, -vPos.z);
        vec2 ndc = (vPos.xy * uFovScale) / denom;
        float depthZ = clamp((-vPos.z - 0.5) / 5.5, 0.0, 1.0) * 2.0 - 1.0;
        gl_Position = vec4(ndc, depthZ, 1.0);
      }
    `;

    const fsSrc = `
      precision highp float;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNorm;
      varying vec4 vMeta;

      uniform sampler2D uFishTex;
      uniform float uTexReady;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uWaterTint;
      uniform float uDetailMix;
      uniform float uFlankFlash;
      uniform float uAlpha;
      uniform float uSemiSub;
      uniform float uWaterlineY;
      uniform float uTime;

      void main() {
        vec4 tex = (uTexReady > 0.5) ? texture2D(uFishTex, vUv) : vec4(0.42, 0.45, 0.44, 1.0);
        if (tex.a < 0.12) discard;

        float bodyMask = vMeta.z;
        vec3 N = normalize(vWorldNorm);
        if (!gl_FrontFacing) N = -N;
        vec3 V = normalize(vec3(0.0, 0.41, 0.91));
        vec3 L = normalize(vec3(uSunDir.x * 0.6 + 0.22, max(0.55, uSunDir.y + 0.52), 0.74));
        vec3 H = normalize(L + V);

        // [실사 텍스처 우선 셰이더] 감성돔 고유의 흑은빛 비늘·세로 줄무늬·지느러미 질감을 100% 보존!
        vec3 baseCol = tex.rgb;
        float alpha = smoothstep(0.12, 0.42, tex.a);

        // 절제된 3D 곡면 음영 (사진 명암을 망가뜨리지 않고 입체 볼륨만 살짝 보강)
        float wrapDiff = clamp((dot(N, L) + 0.68) / 1.68, 0.0, 1.0);
        float curveShade = mix(0.86, 1.12, wrapDiff);
        // 등 가장자리만 미세 음영, 배 가장자리만 미세 은빛 반사
        float dorsalRim = smoothstep(0.52, 0.95, N.y) * bodyMask;
        float bellyRim = smoothstep(-0.48, -0.92, N.y) * bodyMask;
        vec3 litCol = baseCol * curveShade;
        litCol *= mix(vec3(1.0), vec3(0.80, 0.86, 0.92), dorsalRim * 0.42);
        litCol += vec3(0.08, 0.10, 0.11) * bellyRim;

        // 젖은 감성돔 비늘의 맑은 햇빛 하이라이트 & 방향 전환 시 은빛 옆구리 번쩍임
        float specWet = pow(max(dot(N, H), 0.0), 64.0) * (0.34 + 0.46 * uFlankFlash) * bodyMask;
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6) * (0.18 + 0.26 * uFlankFlash) * bodyMask;
        vec3 specTint = mix(vec3(0.95, 0.98, 1.0), uSunColor, 0.45);
        litCol += specTint * specWet + vec3(0.80, 0.93, 1.0) * fresnel;

        // 수중 투과 색감: 물속(1.5~4m)에서도 감성돔의 높은 체고와 흑은빛 실루엣이 에메랄드빛으로 선명하게 비침
        vec3 waterCol = max(uWaterTint, vec3(0.04, 0.18, 0.23));
        vec3 underwaterCol = mix(waterCol * 0.72, litCol * vec3(0.76, 0.94, 0.98), clamp(0.45 + 0.55 * uDetailMix, 0.0, 1.0));
        vec3 finalCol = mix(underwaterCol, litCol, clamp(uDetailMix, 0.0, 1.0));

        // 수면 부상 시 반잠수 해수 굴절 & 미세 백색 수면 경계선 (3D 실루엣 내부 한정)
        if (uSemiSub > 0.5) {
          float waveWobble = sin(vWorldPos.x * 14.0 + uTime * 7.0) * 0.012;
          float dyWater = vWorldPos.y - (uWaterlineY + waveWobble);
          if (dyWater < 0.0) {
            float subDepth = clamp(-dyWater * 3.4, 0.0, 1.0);
            finalCol = mix(finalCol, waterCol * 0.95, subDepth * 0.36);
          }
          float meniscus = exp(-pow(dyWater / 0.020, 2.0));
          finalCol += vec3(0.82, 0.95, 1.0) * meniscus * 0.28;
        }

        float outAlpha = clamp(alpha * uAlpha, 0.0, 1.0);
        gl_FragColor = vec4(finalCol * outAlpha, outAlpha);
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('Fish3D shader error:', gl.getShaderInfoLog(sh));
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
      console.warn('Fish3D link error:', gl.getProgramInfoLog(prog));
      return;
    }

    const mesh = buildFish3DMesh();

    function makeBuf(target, data) {
      const b = gl.createBuffer();
      gl.bindBuffer(target, b);
      gl.bufferData(target, data, gl.STATIC_DRAW);
      return b;
    }

    fish3dGL.gl = gl;
    fish3dGL.program = prog;
    fish3dGL.vboPos = makeBuf(gl.ARRAY_BUFFER, mesh.positions);
    fish3dGL.vboNorm = makeBuf(gl.ARRAY_BUFFER, mesh.normals);
    fish3dGL.vboUv = makeBuf(gl.ARRAY_BUFFER, mesh.uvs);
    fish3dGL.vboMeta = makeBuf(gl.ARRAY_BUFFER, mesh.metas);
    fish3dGL.ibo = makeBuf(gl.ELEMENT_ARRAY_BUFFER, mesh.indices);
    fish3dGL.indexCount = mesh.indices.length;

    fish3dGL.attribs = {
      aPos: gl.getAttribLocation(prog, 'aPos'),
      aNorm: gl.getAttribLocation(prog, 'aNorm'),
      aUv: gl.getAttribLocation(prog, 'aUv'),
      aMeta: gl.getAttribLocation(prog, 'aMeta')
    };
    const uNames = [
      'uModelMat', 'uCurve', 'uSwimPhase', 'uSwimAmp', 'uHeadShake', 'uThrash',
      'uCamPitch', 'uCamDist', 'uFovScale',
      'uFishTex', 'uTexReady', 'uSunDir', 'uSunColor', 'uWaterTint',
      'uDetailMix', 'uFlankFlash', 'uAlpha', 'uSemiSub', 'uWaterlineY', 'uTime'
    ];
    for (const n of uNames) fish3dGL.uniforms[n] = gl.getUniformLocation(prog, n);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([120, 130, 125, 255]));
    fish3dGL.tex = tex;

    fish3dGL.ready = true;
  }

  initFish3DWebGL();

  function uploadFish3DTextureIfNeeded() {
    if (!fish3dGL.ready || fish3dGL.texUploaded || !REAL_ASSETS.fishReady) return;
    const gl = fish3dGL.gl;
    gl.bindTexture(gl.TEXTURE_2D, fish3dGL.tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, REAL_ASSETS.fishActive || REAL_ASSETS.fish);
    fish3dGL.texUploaded = true;
  }

  function drawRealisticBlackSeaBream(fp, optical) {
    const { x, y, scale } = fp;
    const { vis, detailMix } = optical;

    if (game.flankFlash > 0.12 && vis < 0.65) {
      const deepFlashAlpha = clamp(game.flankFlash * (0.18 + (1 - (fp.depthNorm || 0.3)) * 0.24), 0, 0.42);
      const flashGrad = ctx.createRadialGradient(x, y, 2, x, y, safeR(46 * scale));
      flashGrad.addColorStop(0, `rgba(210, 240, 255, ${deepFlashAlpha.toFixed(3)})`);
      flashGrad.addColorStop(0.55, `rgba(56, 189, 248, ${(deepFlashAlpha * 0.45).toFixed(3)})`);
      flashGrad.addColorStop(1, 'rgba(6, 55, 72, 0)');
      ctx.fillStyle = flashGrad;
      ctx.beginPath();
      ctx.ellipse(x, y, safeR(46 * scale), safeR(26 * scale), 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (vis <= 0.015 || !REAL_ASSETS.fishReady) return;

    const sp = getActiveSpecies();
    const sizeVisScale = getFishVisScale(game.fishSize);
    const bodyLen = sp.baseBodyLen * sizeVisScale * scale;
    const isScooping = (game.state === 'SCOOPING');
    const isSemiSubmerged = (game.state === 'FIGHTING' && game.depthMeters < 0.55);

    // 1. 발앞 수면 부상 시 수중 타원 그림자 (3D 몸통 중심 아래)
    if (isSemiSubmerged) {
      ctx.save();
      const bodyOff = projectFishBodyCenterOffset(game.fishFwd3D, game.fishRoll3D, bodyLen);
      const cx = x + bodyOff.dx;
      const cy = y + bodyOff.dy + 11 * scale;
      const shGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, safeR(bodyLen * 0.46));
      shGrad.addColorStop(0, `rgba(2, 14, 24, ${(0.34 * vis).toFixed(3)})`);
      shGrad.addColorStop(0.65, `rgba(4, 24, 38, ${(0.16 * vis).toFixed(3)})`);
      shGrad.addColorStop(1, 'rgba(4, 24, 38, 0)');
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, safeR(bodyLen * 0.44), safeR(bodyLen * 0.22), Math.atan2(bodyOff.dy, bodyOff.dx) * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. 실시간 WebGL 3D 측편형 감성돔 렌더링
    if (fish3dGL.ready) {
      uploadFish3DTextureIfNeeded();
      const gl = fish3dGL.gl;
      const u = fish3dGL.uniforms;
      const a = fish3dGL.attribs;
      const th = getActiveTheme();

      gl.viewport(0, 0, FISH_3D_OFFSIZE, FISH_3D_OFFSIZE);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

      gl.useProgram(fish3dGL.program);

      gl.bindBuffer(gl.ARRAY_BUFFER, fish3dGL.vboPos);
      gl.enableVertexAttribArray(a.aPos);
      gl.vertexAttribPointer(a.aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, fish3dGL.vboNorm);
      gl.enableVertexAttribArray(a.aNorm);
      gl.vertexAttribPointer(a.aNorm, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, fish3dGL.vboUv);
      gl.enableVertexAttribArray(a.aUv);
      gl.vertexAttribPointer(a.aUv, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, fish3dGL.vboMeta);
      gl.enableVertexAttribArray(a.aMeta);
      gl.vertexAttribPointer(a.aMeta, 4, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, fish3dGL.ibo);

      const b = computeFish3DBasis(game.fishFwd3D, game.fishRoll3D);
      const modelMat = new Float32Array([
        b.tx, b.ty, b.tz,
        b.ux, b.uy, b.uz,
        b.rx, b.ry, b.rz
      ]);
      gl.uniformMatrix3fv(u.uModelMat, false, modelMat);

      const swimAmp = isScooping
        ? 0.075
        : ((game.fishState === 'TIRED' || game.fishState === 'GLIDE') ? 0.042 : (game.fishState === 'THRASH' ? 0.135 : 0.095));
      const curveVal = isScooping ? 0.14 : game.fishCurve;
      const thrashAmt = (game.fishState === 'THRASH' || game.fishState === 'RUN_SIDE' || isScooping) ? 1.0 : 0.35;

      gl.uniform1f(u.uCurve, curveVal);
      gl.uniform1f(u.uSwimPhase, game.fishSwimPhase);
      gl.uniform1f(u.uSwimAmp, swimAmp);
      gl.uniform1f(u.uHeadShake, isScooping ? 0.18 : game.headShake);
      gl.uniform1f(u.uThrash, thrashAmt);
      gl.uniform1f(u.uCamPitch, FISH_3D_CAM_PITCH);
      gl.uniform1f(u.uCamDist, FISH_3D_CAM_DIST);
      gl.uniform1f(u.uFovScale, FISH_3D_FOV_SCALE);

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, fish3dGL.tex);
      gl.uniform1i(u.uFishTex, 0);
      gl.uniform1f(u.uTexReady, fish3dGL.texUploaded ? 1.0 : 0.0);

      gl.uniform3fv(u.uSunDir, th.sunDir);
      // 뜰채로 건져 올릴 때는 계측자 실물과 동일한 자연광으로 흑은빛 감성돔 질감을 선명하게 표현
      if (isScooping) {
        gl.uniform3f(u.uSunColor, 1.0, 0.99, 0.96);
      } else {
        gl.uniform3fv(u.uSunColor, th.sunColor);
      }
      gl.uniform3f(u.uWaterTint, th.waterShallow[0] * 1.45, th.waterShallow[1] * 1.65, th.waterShallow[2] * 1.75);
      gl.uniform1f(u.uDetailMix, isScooping ? 1.0 : detailMix);
      gl.uniform1f(u.uFlankFlash, isScooping ? 0.38 : game.flankFlash);
      gl.uniform1f(u.uAlpha, vis);
      gl.uniform1f(u.uSemiSub, isSemiSubmerged ? 1.0 : 0.0);
      gl.uniform1f(u.uWaterlineY, lerp(-0.14, 0.06, clamp(game.depthMeters / 0.55, 0, 1)));
      gl.uniform1f(u.uTime, game.time);

      gl.drawElements(gl.TRIANGLES, fish3dGL.indexCount, gl.UNSIGNED_SHORT, 0);

      const drawSize = (bodyLen / (FISH_3D_FOV_SCALE / FISH_3D_CAM_DIST)) * 2.0;
      ctx.save();
      if (ctx.filter !== undefined && game.state === 'FIGHTING' && game.depthMeters > 1.8) {
        const blurPx = clamp((game.depthMeters - 1.8) * 0.55, 0, 1.5);
        if (blurPx > 0.25) ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
      }
      ctx.drawImage(fish3dCanvas, x - drawSize * 0.5, y - drawSize * 0.5, drawSize, drawSize);
      if (ctx.filter !== undefined) ctx.filter = 'none';
      ctx.restore();
      return;
    }

    // WebGL 미지원 기기 전용 2D 폴백
    const img = REAL_ASSETS.fishActive || REAL_ASSETS.fish;
    const iw = img.naturalWidth || img.width || 529;
    const ih = img.naturalHeight || img.height || 313;
    const bodyH = bodyLen * (ih / iw);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = vis;
    ctx.drawImage(img, -bodyLen * 0.012, -bodyH * 0.585, bodyLen, bodyH);
    ctx.restore();
  }

