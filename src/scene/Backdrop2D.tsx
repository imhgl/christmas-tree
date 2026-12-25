import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { AuroraShader } from './AuroraShader';
import polarNightBgWebp from '../assets/images/polar_night_bg.webp';
import polarNightBgJpg from '../assets/images/polar_night_bg.jpg';

export interface Backdrop2DHandle {
  spawnFirework: (clientX: number, clientY: number, isAmbient?: boolean) => void;
  spawnTwinCelebration: () => void;
  setTreeGlow: (glow: number) => void;
}

interface StarGlint {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  color: string;
}

interface Snow2D {
  x: number;
  y: number;
  r: number;
  vy: number;
  drift: number;
  phase: number;
  alpha: number;
}

interface Meteor2D {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  age: number;
  life: number;
}

interface Spark2D {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  age: number;
  life: number;
  r: number;
  gravity: number;
  foreground: boolean;
}

interface Rocket2D {
  x: number;
  y: number;
  tx: number;
  ty: number;
  age: number;
  duration: number;
  sx: number;
  sy: number;
  scale: number;
  onBurst?: () => void;
}

interface Backdrop2DProps {
  onFireworkBurst?: (distanceScale: number) => void;
  onBgReady?: () => void;
}

const FW_PALETTES = [
  ['#f5cf7a', '#fff4d6', '#eda658'], // champagne gold
  ['#ffabc8', '#ffe4ee', '#f5cd8a'], // sakura rose & gold
  ['#6ef5d6', '#d9fff6', '#72ccff'], // aurora mint & ice
  ['#c9a6ff', '#ffd9f0', '#96beff'], // lavender blush
  ['#ffbc91', '#ffebd0', '#ff8fb3'], // peach blossom
];

function createRadialSprite(
  size: number,
  stops: Array<[number, string]>
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const half = size * 0.5;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);
    for (const [offset, color] of stops) grad.addColorStop(offset, color);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  return c;
}

export const Backdrop2D = forwardRef<Backdrop2DHandle, Backdrop2DProps>(function Backdrop2D(
  { onFireworkBurst, onBgReady },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const bgLoadedRef = useRef(false);
  const treeGlowRef = useRef(0.05);
  const targetGlowRef = useRef(0.05);
  const onBurstRef = useRef(onFireworkBurst);
  onBurstRef.current = onFireworkBurst;
  const onBgReadyRef = useRef(onBgReady);
  onBgReadyRef.current = onBgReady;

  const engineRef = useRef<{
    spawnFirework: (clientX: number, clientY: number, isAmbient?: boolean) => void;
    spawnTwinCelebration: () => void;
  } | null>(null);

  useImperativeHandle(ref, () => ({
    spawnFirework: (cx, cy, isAmbient = false) => {
      engineRef.current?.spawnFirework(cx, cy, isAmbient);
    },
    spawnTwinCelebration: () => {
      engineRef.current?.spawnTwinCelebration();
    },
    setTreeGlow: (glow: number) => {
      targetGlowRef.current = Math.max(0, Math.min(1, glow));
    },
  }));

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0 && !bgLoadedRef.current) {
      bgLoadedRef.current = true;
      img.style.opacity = '1';
      onBgReadyRef.current?.();
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, width < 768 ? 1.5 : 2);
    let rafId = 0;
    let timerIds: number[] = [];
    let lastTs = performance.now();
    let elapsed = 0;
    let paused = document.hidden;

    let seed = 20261224;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    // Pre-bake radial sprites ONCE instead of creating hundreds of gradients per frame
    const snowSprite = createRadialSprite(48, [
      [0, 'rgba(255, 255, 255, 0.92)'],
      [0.5, 'rgba(222, 236, 252, 0.36)'],
      [1, 'rgba(198, 222, 248, 0)'],
    ]);
    const poolSprite = createRadialSprite(256, [
      [0, 'rgba(255, 204, 122, 1)'],
      [0.42, 'rgba(232, 160, 114, 0.42)'],
      [1, 'rgba(20, 40, 68, 0)'],
    ]);
    const shadowSprite = createRadialSprite(160, [
      [0, 'rgba(2, 6, 16, 0.62)'],
      [0.55, 'rgba(3, 8, 20, 0.22)'],
      [1, 'rgba(3, 8, 20, 0)'],
    ]);
    const sparkSprites = new Map<string, HTMLCanvasElement>();
    const getSparkSprite = (hex: string) => {
      let sp = sparkSprites.get(hex);
      if (!sp) {
        sp = createRadialSprite(48, [
          [0, '#fff9e8'],
          [0.32, hex],
          [1, 'rgba(255, 210, 150, 0)'],
        ]);
        sparkSprites.set(hex, sp);
      }
      return sp;
    };
    for (const pal of FW_PALETTES) {
      for (const hex of pal) getSparkSprite(hex);
    }
    getSparkSprite('#fff6e0');
    getSparkSprite('#ffd996');

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, width < 768 ? 1.5 : 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Subtle live twinkling starlight accents over the real astrophotography sky
    const starPalette = ['#ffffff', '#fff0d4', '#d8eaff', '#ffe4ef'];
    const starGlints: StarGlint[] = Array.from({ length: 68 }, () => ({
      x: rand(),
      y: rand() * 0.52,
      r: rand() > 0.85 ? 1.5 + rand() * 0.8 : 0.7 + rand() * 0.7,
      phase: rand() * Math.PI * 2,
      speed: 1.2 + rand() * 2.4,
      color: starPalette[Math.floor(rand() * starPalette.length)],
    }));

    // Natural 3-depth falling winter snow bokeh
    const snowCount = width < 768 ? 88 : 112;
    const snows: Snow2D[] = Array.from({ length: snowCount }, () => {
      const depth = rand();
      return {
        x: rand() * width,
        y: rand() * height,
        r: depth > 0.88 ? 2.4 + rand() * 1.4 : 0.8 + depth * 1.8,
        vy: 13 + depth * 28,
        drift: 8 + depth * 15,
        phase: rand() * Math.PI * 2,
        alpha: depth > 0.88 ? 0.16 + rand() * 0.14 : 0.18 + depth * 0.44,
      };
    });

    // Delicate micro ice-crystal glints twinkling gently on the real foreground snowfield
    const groundGlints = Array.from({ length: 64 }, () => ({
      u: rand(),
      v: 0.72 + rand() * 0.26,
      phase: rand() * Math.PI * 2,
      speed: 1.4 + rand() * 2.2,
      r: 0.7 + rand() * 1.15,
    }));

    const meteors: Meteor2D[] = [];
    const sparks: Spark2D[] = [];
    const rockets: Rocket2D[] = [];
    let meteorCooldown = 3.0;
    let ambientFwCooldown = 3.8;

    const emitBurst = (x: number, y: number, scale: number, isAmbient: boolean) => {
      const pal = FW_PALETTES[Math.floor(Math.random() * FW_PALETTES.length)];
      const count = isAmbient ? 44 : 76;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
        const isInner = i % 3 === 0;
        const speed = (isInner ? 34 + Math.random() * 44 : 84 + Math.random() * 72) * scale;
        sparks.push({
          x,
          y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 12 * scale,
          color: pal[i % pal.length],
          age: 0,
          life: (isInner ? 0.95 : 1.55) + Math.random() * 0.6,
          r: (isInner ? 1.35 : 1.95) * scale,
          gravity: 50 * scale,
          foreground: !isAmbient,
        });
      }
      sparks.push({
        x,
        y,
        vx: 0,
        vy: 0,
        color: '#fff6e0',
        age: 0,
        life: 0.24,
        r: 14 * scale,
        gravity: 0,
        foreground: !isAmbient,
      });
      onBurstRef.current?.(isAmbient ? 0.3 : 0.82);
    };

    const spawnFirework = (clientX: number, clientY: number, isAmbient = false) => {
      const rect = canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      if (isAmbient) {
        const startY = height * 0.62;
        rockets.push({
          x,
          y: startY,
          sx: x,
          sy: startY,
          tx: x,
          ty: Math.min(height * 0.4, Math.max(height * 0.14, y)),
          age: 0,
          duration: 0.7 + Math.random() * 0.28,
          scale: 0.58 + Math.random() * 0.22,
          onBurst: () => emitBurst(x, y, 0.58 + Math.random() * 0.22, true),
        });
      } else {
        emitBurst(x, y, 0.84 + Math.random() * 0.2, false);
      }
    };

    const spawnTwinCelebration = () => {
      spawnFirework(width * 0.22, height * 0.24, true);
      const id = window.setTimeout(() => spawnFirework(width * 0.78, height * 0.26, true), 260);
      timerIds.push(id);
    };

    engineRef.current = { spawnFirework, spawnTwinCelebration };

    const renderFrame = (now: number) => {
      if (paused) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) * 0.001));
      lastTs = now;
      elapsed += dt;

      treeGlowRef.current += (targetGlowRef.current - treeGlowRef.current) * Math.min(1, dt * 2.2);
      const glow = treeGlowRef.current;

      ctx.clearRect(0, 0, width, height);

      // 1. Subtle live starlight twinkle over the real starry night sky
      for (const s of starGlints) {
        const tw = Math.pow(Math.max(0, Math.sin(elapsed * s.speed + s.phase)), 3.0);
        if (tw < 0.08) continue;
        ctx.globalAlpha = tw * 0.78;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 2. Crisp realistic shooting stars (meteors)
      meteorCooldown -= dt;
      if (meteorCooldown <= 0) {
        meteors.push({
          x: width * (0.08 + Math.random() * 0.52),
          y: height * (0.05 + Math.random() * 0.22),
          vx: 270 + Math.random() * 140,
          vy: 112 + Math.random() * 72,
          len: 95 + Math.random() * 68,
          age: 0,
          life: 0.92 + Math.random() * 0.42,
        });
        meteorCooldown = 4.4 + Math.random() * 5.2;
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.age += dt;
        if (m.age >= m.life) {
          meteors.splice(i, 1);
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        const lifeT = m.age / m.life;
        const alpha = Math.sin(lifeT * Math.PI);
        const speed = Math.hypot(m.vx, m.vy);
        const tx = m.x - (m.vx / speed) * m.len;
        const ty = m.y - (m.vy / speed) * m.len;

        const mg = ctx.createLinearGradient(m.x, m.y, tx, ty);
        mg.addColorStop(0, `rgba(255, 250, 232, ${alpha * 0.95})`);
        mg.addColorStop(0.32, `rgba(220, 238, 255, ${alpha * 0.4})`);
        mg.addColorStop(1, 'rgba(200, 224, 255, 0)');
        ctx.strokeStyle = mg;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 255, 250, ${alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3. Occasional distant ambient fireworks above the mountain ridge
      ambientFwCooldown -= dt;
      if (ambientFwCooldown <= 0) {
        const side = Math.random() > 0.5 ? 1 : -1;
        const fx = width * (0.5 + side * (0.2 + Math.random() * 0.22));
        const fy = height * (0.16 + Math.random() * 0.16);
        spawnFirework(fx, fy, true);
        ambientFwCooldown = 4.6 + Math.random() * 4.5;
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const rk = rockets[i];
        rk.age += dt;
        const t = Math.min(1, rk.age / rk.duration);
        const curY = rk.sy + (rk.ty - rk.sy) * (1 - Math.pow(1 - t, 2));
        ctx.fillStyle = 'rgba(255, 234, 186, 0.85)';
        ctx.beginPath();
        ctx.arc(rk.x, curY, 1.6, 0, Math.PI * 2);
        ctx.fill();
        if (Math.random() > 0.35) {
          sparks.push({
            x: rk.x + (Math.random() - 0.5) * 2,
            y: curY,
            vx: (Math.random() - 0.5) * 12,
            vy: 20,
            color: '#ffd996',
            age: 0,
            life: 0.34,
            r: 1.15,
            gravity: 10,
            foreground: false,
          });
        }
        if (t >= 1) {
          rk.onBurst?.();
          rockets.splice(i, 1);
        }
      }

      // 4. Warm golden glow cast from the 3D particle tree (pre-baked sprite blit)
      const poolX = width * 0.5;
      const poolY = height * 0.825;
      const poolRx = Math.min(width * 0.36, 360) * (0.45 + glow * 0.55);
      const poolRy = poolRx * 0.22;
      ctx.globalAlpha = 0.06 + glow * 0.3;
      ctx.drawImage(poolSprite, poolX - poolRx, poolY - poolRy, poolRx * 2, poolRy * 2);

      // Subtle grounding contact shadow right beneath the 3D tree / hero gift box
      const shR = Math.min(width * 0.15, 145) * (0.5 + glow * 0.5);
      const shRy = shR * 0.2;
      ctx.globalAlpha = 1;
      ctx.drawImage(shadowSprite, poolX - shR, poolY - shRy, shR * 2, shRy * 2);

      // 5. Micro ice-crystal sparkles glinting softly on the real snow ground
      for (const gl of groundGlints) {
        const s = Math.pow(Math.max(0, Math.sin(elapsed * gl.speed + gl.phase)), 6);
        if (s < 0.08) continue;
        ctx.fillStyle = `rgba(235, 245, 255, ${s * 0.58})`;
        ctx.beginPath();
        ctx.arc(gl.u * width, gl.v * height, gl.r * (0.55 + s * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }

      // 6. Soft drifting snow bokeh across 3 depth layers (pre-baked sprite blit)
      for (const f of snows) {
        f.y += f.vy * dt;
        f.x += Math.sin(elapsed * 0.52 + f.phase) * f.drift * dt;
        if (f.y > height + 10) {
          f.y = -10;
          f.x = rand() * width;
        }
        if (f.x < -10) f.x = width + 10;
        if (f.x > width + 10) f.x = -10;

        const r2 = f.r * 2;
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(snowSprite, f.x - r2, f.y - r2, r2 * 2, r2 * 2);
      }
      ctx.globalAlpha = 1;

      // 7. Ambient + interactive tap fireworks (pre-baked tinted sprites)
      const drag = Math.exp(-1.75 * dt);
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.age += dt;
        if (sp.age >= sp.life) {
          sparks.splice(i, 1);
          continue;
        }
        sp.vx *= drag;
        sp.vy = sp.vy * drag + sp.gravity * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
      }

      if (sparks.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < sparks.length; i++) {
          const sp = sparks[i];
          const lifeT = sp.age / sp.life;
          const fade = Math.pow(1 - lifeT, 1.55);
          const tw = lifeT > 0.4 ? 0.65 + 0.35 * Math.sin(elapsed * 26 + i * 2.1) : 1;
          const rad = sp.r * (0.65 + 0.45 * (1 - lifeT)) * 2.5;

          ctx.globalAlpha = fade * tw * (sp.foreground ? 1 : 0.78);
          ctx.drawImage(getSparkSprite(sp.color), sp.x - rad, sp.y - rad, rad * 2, rad * 2);
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    const onVisibilityChange = () => {
      paused = document.hidden;
      if (paused) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (rafId === 0) {
        lastTs = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    if (!paused) {
      rafId = requestAnimationFrame(renderFrame);
    }

    return () => {
      cancelAnimationFrame(rafId);
      timerIds.forEach((id) => window.clearTimeout(id));
      timerIds = [];
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const handleBgLoad = () => {
    if (bgLoadedRef.current) return;
    bgLoadedRef.current = true;
    if (imgRef.current) {
      imgRef.current.style.opacity = '1';
    }
    onBgReadyRef.current?.();
  };

  const handleBgError = () => {
    if (bgLoadedRef.current) return;
    bgLoadedRef.current = true;
    onBgReadyRef.current?.();
  };

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{
        background:
          'linear-gradient(180deg, #030714 0%, #091326 38%, #132238 56%, #0b1628 74%, #060d1c 100%)',
      }}
      aria-hidden="true"
    >
      {/* Layer 0: Fast WebP + progressive JPEG fallback, fading in seamlessly as one frame (zero scanline tearing) */}
      <picture>
        <source srcSet={polarNightBgWebp} type="image/webp" />
        <img
          ref={imgRef}
          src={polarNightBgJpg}
          alt=""
          fetchPriority="high"
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={handleBgLoad}
          onError={handleBgError}
          style={{ opacity: 0 }}
          className="absolute inset-0 h-full w-full select-none object-cover object-[50%_72%] transition-opacity duration-500 ease-out"
        />
      </picture>
      {/* Subtle dark atmospheric vignette grounding corners & keeping the glowing tree center crisp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 75% at 50% 48%, rgba(4,10,22,0) 40%, rgba(2,6,14,0.52) 100%)',
        }}
      />
      {/* Layer 1: Delicate real-time GLSL Aurora Australis shader */}
      <AuroraShader />
      {/* Layer 2: Live meteors, subtle star twinkles, falling snow, snow light-pool & fireworks */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
});
