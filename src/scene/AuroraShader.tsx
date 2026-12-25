import { useEffect, useRef } from 'react';

const VERT_SRC = /* glsl */ `
  attribute vec2 aPos;
  varying vec2 vUv;
  void main() {
    vUv = aPos * 0.5 + 0.5;
    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`;

// Long-exposure astrophotography style real-time Aurora Australis shader:
// Domain-warped fBM ribbons + fine tilted magnetic-field ray striations +
// realistic 557.7nm oxygen-emerald lower emission edge fading gently through
// glacial cyan into faint 630nm violet/magenta upper atmosphere.
const FRAG_SRC = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uRes;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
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
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.03 + vec2(1.7, 9.2);
      a *= 0.5;
    }
    return v;
  }

  // Computes a single silky folded aurora curtain with crisp lower emission edge
  // and ultra-fine vertical shimmering ray filaments.
  vec3 auroraCurtain(
    vec2 uv,
    float t,
    float baseHeight,
    float archAmp,
    float heightScale,
    float phase,
    float freqX,
    float speed,
    vec3 lowCol,
    vec3 midCol,
    vec3 highCol,
    float density
  ) {
    // Organic sweeping arch across the alpine valley
    float x = uv.x;
    float edgeFade = smoothstep(0.0, 0.14, x) * smoothstep(1.0, 0.86, x);

    // Subtle domain warp for realistic swirling folded sheet geometry
    float warp = fbm(vec2(x * freqX * 0.72 + phase, t * speed * 0.25)) - 0.5;
    float bend =
      sin(x * freqX + t * speed * 0.42 + phase) * 0.032 +
      sin(x * freqX * 2.15 - t * speed * 0.28 + phase * 1.7) * 0.014 +
      warp * 0.085;

    float arch = sin(x * 3.14159265) * archAmp;
    float lowerY = baseHeight + arch + bend;

    // Height above the curtain's luminous bottom rim (0 = rim, 1 = top)
    float dy = (uv.y - lowerY) / heightScale;
    if (dy <= -0.02 || dy >= 1.15) return vec3(0.0);

    // Asymmetric physical altitude envelope: sharp bright lower lip, long wispy upward tail
    float lowerRim = smoothstep(-0.015, 0.075, dy);
    float upperFade = pow(clamp(1.0 - dy * 0.92, 0.0, 1.0), 2.15);
    float verticalEnv = lowerRim * upperFade;

    // Tilted magnetic field line coordinate (slight realistic perspective convergence toward upper center)
    float rayX = x + (uv.y - lowerY) * (x - 0.5) * 0.55;

    // Multi-scale vertical ray striations (fine shimmering filaments, zero chunky bars!)
    float rayMacro = fbm(vec2(rayX * 14.0 + phase * 2.0 + t * 0.08, dy * 0.55 - t * 0.03));
    float rayFine  = fbm(vec2(rayX * 42.0 - t * 0.14 + phase, dy * 0.35 + warp * 1.2));
    float rayMicro = noise(vec2(rayX * 92.0 + t * 0.24 + phase * 3.1, dy * 0.18));

    float foldPulse = smoothstep(0.28, 0.82, rayMacro);
    float filaments = mix(0.45, 1.0, rayFine * 0.68 + rayMicro * 0.32);

    // Brightest luminous "dancing edge" right along dy ~ 0.05..0.14
    float brightLip = exp(-pow((dy - 0.08) / 0.075, 2.0)) * 0.65;

    float strength = verticalEnv * (foldPulse * filaments + brightLip * foldPulse) * edgeFade * density;

    // Authentic atmospheric emission gradient (emerald -> glacial cyan -> delicate violet/rose)
    vec3 col = mix(lowCol, midCol, smoothstep(0.04, 0.38, dy));
    col = mix(col, highCol, smoothstep(0.32, 0.86, dy));

    // Slightly warmer/brighter pinpoint highlight where filaments peak on lower rim
    col += vec3(0.18, 0.32, 0.22) * brightLip * rayFine * verticalEnv;

    return col * clamp(strength, 0.0, 1.2);
  }

  void main() {
    float aspect = max(0.35, uRes.x / max(1.0, uRes.y));
    vec2 uv = vUv;
    float t = uTime;

    // Slightly stretch horizontal noise frequency on tall portrait phones so filaments stay delicate
    float aspectScale = mix(0.68, 1.15, clamp((aspect - 0.45) / 1.3, 0.0, 1.0));

    // Gentle framing depression behind the glowing Christmas tree column so ornaments & star pop cleanly
    float crownDuck = 1.0 - 0.36 * exp(-pow((uv.x - 0.5) / 0.18, 2.0) - pow((uv.y - 0.58) / 0.32, 2.0));

    // Hero sweeping lower Antarctic Aurora curtain (classic emerald -> cyan -> subtle amethyst)
    vec3 c1 = auroraCurtain(
      uv, t,
      0.415, 0.135, 0.34,
      0.3, 4.1 * aspectScale, 0.34,
      vec3(0.14, 0.96, 0.64),   // 557.7nm oxygen emerald-mint
      vec3(0.10, 0.72, 0.82),   // glacial polar cyan
      vec3(0.46, 0.28, 0.78),   // faint smoky violet
      0.88
    );

    // Secondary delicate drifting ribbon higher in the sky (aqua -> lilac -> rose whisper)
    vec3 c2 = auroraCurtain(
      uv, t * 0.82,
      0.515, 0.11, 0.29,
      2.4, 3.3 * aspectScale, 0.26,
      vec3(0.18, 0.86, 0.74),
      vec3(0.42, 0.38, 0.88),
      vec3(0.76, 0.28, 0.56),   // faint 630nm polar rose-magenta fringe
      0.56
    );

    // Subtle whispering veil gliding gently just above the misty mountain crests
    vec3 c3 = auroraCurtain(
      uv, t * 1.12,
      0.365, 0.07, 0.19,
      4.9, 5.2 * aspectScale, 0.42,
      vec3(0.12, 0.88, 0.68),
      vec3(0.09, 0.56, 0.76),
      vec3(0.28, 0.34, 0.72),
      0.38
    );

    vec3 col = (c1 + c2 + c3) * crownDuck;

    // Gentle sky-only horizon mask: rich full radiance above mountain peaks (~y > 0.44),
    // delicately kissing only the misty alpine ridge tops, zero wash on the snowfield clearing!
    float horizonMask = smoothstep(0.26, 0.44, uv.y);
    // Soft atmospheric airglow whisper along the upper misty valley saddle
    float valleyAirglow = exp(-pow((uv.y - 0.38) / 0.09, 2.0)) * 0.075 * smoothstep(0.05, 0.5, uv.x) * smoothstep(0.95, 0.5, uv.x);
    col += vec3(0.12, 0.72, 0.58) * valleyAirglow;

    // Gentle photographic zenith fade & soft tone compression (never clips white!)
    float zenithFade = smoothstep(1.0, 0.82, uv.y);
    col *= horizonMask * mix(0.65, 1.0, zenithFade);
    col = col / (1.0 + col * 0.78);

    // Soft side vignette so outer edges blend effortlessly into deep night
    float luma = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0);
    gl_FragColor = vec4(col, luma);
  }
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function AuroraShader() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return;
    }

    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uRes = gl.getUniformLocation(prog, 'uRes');

    // Render smoothly at capped resolution — soft atmospheric shader upscales seamlessly & runs effortlessly!
    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dprCap = w < 768 ? 1.0 : 1.25;
      const factor = w < 768 ? 0.52 : 0.68;
      const scale = Math.min(window.devicePixelRatio || 1, dprCap) * factor;
      canvas.width = Math.max(2, Math.floor(w * scale));
      canvas.height = Math.max(2, Math.floor(h * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
    };
    resize();

    let rafId = 0;
    let elapsed = 0;
    let lastTs = performance.now();
    let paused = document.hidden;

    const tick = (now: number) => {
      if (paused) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) * 0.001));
      lastTs = now;
      elapsed += dt;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uTime, elapsed);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      rafId = requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      paused = document.hidden;
      if (!paused && rafId === 0) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(tick);
      } else if (paused && rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!paused) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 h-full w-full"
      style={{ mixBlendMode: 'screen' }}
      aria-hidden="true"
    />
  );
}
