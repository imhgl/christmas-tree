import * as THREE from 'three';
import { easeInOutCubic, groundHeightAt, TREE_CONFIG } from './constants';
import type { ProceduralTextures } from './textures';

export interface SpiralStarSystem {
  group: THREE.Group;
  update: (progress: number, time: number, fadeAfterApex: number) => void;
  getBigStarPosition: (target: THREE.Vector3) => THREE.Vector3;
  dispose: () => void;
}

/**
 * Choreographs the iconic awakening sequence:
 * One radiant Big Star leading 52 small companion starlights rising gracefully in a
 * glowing conical spiral around the forming Christmas tree, leaving shimmering trails.
 */
export function createSpiralStars(textures: ProceduralTextures): SpiralStarSystem {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const baseY = 1.2;
  const apexY = TREE_CONFIG.apexY + 0.22;

  // Big Lead Star
  const bigGroup = new THREE.Group();
  const bigCoreMat = trackMat(
    new THREE.SpriteMaterial({
      map: textures.starburst,
      color: 0xfff1c4,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const bigCore = new THREE.Sprite(bigCoreMat);
  bigCore.scale.set(3.9, 3.9, 1);
  bigGroup.add(bigCore);

  const bigHaloMat = trackMat(
    new THREE.SpriteMaterial({
      map: textures.glow,
      color: 0xf5c46a,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const bigHalo = new THREE.Sprite(bigHaloMat);
  bigHalo.scale.set(5.2, 5.2, 1);
  bigGroup.add(bigHalo);
  group.add(bigGroup);

  // Shimmering trail ribbon of particles following the Big Star
  const trailCount = 380;
  const trailPos = new Float32Array(trailCount * 3);
  const trailCol = new Float32Array(trailCount * 3);
  const trailSize = new Float32Array(trailCount);
  const cGold = new THREE.Color(0xffe19c);
  const cRose = new THREE.Color(0xffc2d4);
  const cMint = new THREE.Color(0xa6f7e2);
  const cTmp = new THREE.Color();

  for (let i = 0; i < trailCount; i++) {
    const f = i / trailCount;
    if (f < 0.65) cTmp.copy(cGold);
    else if (f < 0.85) cTmp.copy(cRose);
    else cTmp.copy(cMint);
    trailCol[i * 3] = cTmp.r;
    trailCol[i * 3 + 1] = cTmp.g;
    trailCol[i * 3 + 2] = cTmp.b;
    trailSize[i] = 0.25 + (1 - f) * 0.62;
  }
  const trailGeo = trackGeo(new THREE.BufferGeometry());
  const trailPosAttr = new THREE.BufferAttribute(trailPos, 3);
  trailGeo.setAttribute('position', trailPosAttr);
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
  trailGeo.setAttribute('aSize', new THREE.BufferAttribute(trailSize, 1));

  const trailMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      uniforms: {
        uOpacity: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uOpacity;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          vAlpha = uOpacity * clamp(aSize * 1.15, 0.0, 1.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (240.0 * aSize / max(3.5, -mv.z)) * uPixelRatio;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float a = pow(1.0 - d * 2.0, 2.2) * vAlpha * 0.52;
          vec3 srgbCol = pow(max(vColor, vec3(0.0)), vec3(1.0 / 2.2));
          gl_FragColor = vec4(srgbCol, min(1.0, a));
        }
      `,
    })
  );
  const trailPoints = new THREE.Points(trailGeo, trailMat);
  trailPoints.frustumCulled = false;
  group.add(trailPoints);

  // Small companion starlights spiraling slightly behind and around the Big Star
  const helperCount = 96;
  const helperPos = new Float32Array(helperCount * 3);
  const helperCol = new Float32Array(helperCount * 3);
  const helperOffsets: Array<{ lag: number; rJitter: number; yJitter: number; angOff: number; freq: number }> = [];
  for (let i = 0; i < helperCount; i++) {
    helperOffsets.push({
      lag: 0.01 + (i / helperCount) * 0.34,
      rJitter: (Math.sin(i * 17.3) * 0.5) * 1.35,
      yJitter: Math.cos(i * 23.1) * 0.48,
      angOff: (Math.sin(i * 11.7) * 0.5) * 1.5,
      freq: 2.0 + (i % 7) * 0.42,
    });
    const pick = i % 3 === 0 ? cRose : i % 5 === 0 ? cMint : cGold;
    helperCol[i * 3] = pick.r;
    helperCol[i * 3 + 1] = pick.g;
    helperCol[i * 3 + 2] = pick.b;
  }
  const helperGeo = trackGeo(new THREE.BufferGeometry());
  const helperPosAttr = new THREE.BufferAttribute(helperPos, 3);
  helperGeo.setAttribute('position', helperPosAttr);
  helperGeo.setAttribute('color', new THREE.BufferAttribute(helperCol, 3));
  const helperMat = trackMat(
    new THREE.PointsMaterial({
      map: textures.starburst,
      size: 0.78,
      vertexColors: true,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const helperPoints = new THREE.Points(helperGeo, helperMat);
  helperPoints.frustumCulled = false;
  group.add(helperPoints);

  const sampleSpiral = (t: number, out: THREE.Vector3) => {
    const u = THREE.MathUtils.clamp(t, 0, 1);
    const turns = 3.25;
    const angle = u * Math.PI * 2 * turns + 0.4;
    // Swells gracefully wide at base, then narrows seamlessly to exact apex
    const envelope = Math.sin(u * Math.PI * 0.5);
    const radius = THREE.MathUtils.lerp(0.18, TREE_CONFIG.baseRadius + 0.72, smoothEnv(u)) * (0.45 + 0.55 * envelope);
    const y = THREE.MathUtils.lerp(baseY, apexY, easeInOutCubic(u));
    out.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    return out;
  };

  function smoothEnv(u: number): number {
    if (u < 0.16) return u / 0.16;
    const rem = (u - 0.16) / 0.84;
    return Math.pow(1 - rem, 1.15);
  }

  const bigStarWorld = new THREE.Vector3();
  const tmpV = new THREE.Vector3();

  return {
    group,
    getBigStarPosition: (target: THREE.Vector3) => target.copy(bigStarWorld),
    update: (progress: number, time: number, fadeAfterApex: number) => {
      const vis = (1 - fadeAfterApex) * (progress > 0.001 ? 1 : 0);
      group.visible = vis > 0.01;
      if (!group.visible) return;

      sampleSpiral(progress, bigStarWorld);
      bigGroup.position.copy(bigStarWorld);
      const pulse = 1 + Math.sin(time * 9.0) * 0.1;
      bigCore.scale.set(3.9 * pulse, 3.9 * pulse, 1);
      bigHalo.scale.set(5.2 * pulse, 5.2 * pulse, 1);
      bigCoreMat.opacity = vis * 0.88;
      bigHaloMat.opacity = vis * 0.42;

      // Trailing stardust
      for (let i = 0; i < trailCount; i++) {
        const lagT = progress - (i / trailCount) * 0.36;
        if (lagT < 0) {
          trailPos[i * 3] = bigStarWorld.x;
          trailPos[i * 3 + 1] = -999;
          trailPos[i * 3 + 2] = bigStarWorld.z;
          continue;
        }
        sampleSpiral(lagT, tmpV);
        const spread = (i / trailCount) * 0.38;
        trailPos[i * 3] = tmpV.x + Math.sin(i * 12.7 + time * 2.5) * spread;
        trailPos[i * 3 + 1] = tmpV.y + Math.cos(i * 9.3 + time * 2.0) * spread * 0.7;
        trailPos[i * 3 + 2] = tmpV.z + Math.sin(i * 7.1 - time * 2.2) * spread;
      }
      trailPosAttr.needsUpdate = true;
      trailMat.uniforms.uOpacity.value = vis * 0.92;

      // Companion small stars dancing around the path
      for (let i = 0; i < helperCount; i++) {
        const h = helperOffsets[i];
        const lt = progress - h.lag;
        if (lt < 0) {
          helperPos[i * 3 + 1] = -999;
          continue;
        }
        sampleSpiral(lt, tmpV);
        const orbit = time * h.freq + i;
        helperPos[i * 3] = tmpV.x + Math.cos(orbit + h.angOff) * (0.4 + Math.abs(h.rJitter) * 0.6);
        helperPos[i * 3 + 1] = tmpV.y + h.yJitter + Math.sin(orbit * 0.8) * 0.25;
        helperPos[i * 3 + 2] = tmpV.z + Math.sin(orbit + h.angOff) * (0.4 + Math.abs(h.rJitter) * 0.6);
      }
      helperPosAttr.needsUpdate = true;
      helperMat.opacity = vis * 0.92;
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

// ============================================================================
// Shooting Stars (Meteors)
// ============================================================================
interface MeteorInstance {
  line: THREE.Line;
  head: THREE.Sprite;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  dir: THREE.Vector3;
  age: number;
  life: number;
  length: number;
}

export interface SkyEffectsSystem {
  group: THREE.Group;
  spawnFirework: (target: THREE.Vector3, isUserTriggered?: boolean, onBurst?: () => void) => void;
  spawnAmbientFirework: (onBurst?: () => void) => void;
  update: (dt: number, time: number, allowAmbient: boolean, onAmbientBurst?: () => void) => void;
  dispose: () => void;
}

interface FireworkSpark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
  age: number;
  life: number;
  size: number;
}

interface FireworkRocket {
  start: THREE.Vector3;
  target: THREE.Vector3;
  age: number;
  duration: number;
  color: THREE.Color;
  accentColor: THREE.Color;
  scale: number;
  onBurst?: () => void;
}

export function createSkyEffects(textures: ProceduralTextures): SkyEffectsSystem {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // Meteors pool
  const meteors: MeteorInstance[] = [];
  let meteorCooldown = 3.2;

  const spawnMeteor = () => {
    const startX = (Math.random() - 0.35) * 65 - 12;
    const startY = 25 + Math.random() * 14;
    const startZ = -48 - Math.random() * 24;
    const dir = new THREE.Vector3(0.82 + Math.random() * 0.25, -0.45 - Math.random() * 0.16, 0.08).normalize();
    const speed = 28 + Math.random() * 14;

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xfef4dc,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.Line(lineGeo, lineMat);
    group.add(line);

    const headMat = new THREE.SpriteMaterial({
      map: textures.starburst,
      color: 0xfff8e4,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const head = new THREE.Sprite(headMat);
    head.scale.set(2.2, 2.2, 1);
    group.add(head);

    meteors.push({
      line,
      head,
      pos: new THREE.Vector3(startX, startY, startZ),
      vel: dir.clone().multiplyScalar(speed),
      dir,
      age: 0,
      life: 1.05 + Math.random() * 0.55,
      length: 9 + Math.random() * 6,
    });
  };

  // Fireworks GPU buffer (supports lush simultaneous bursts smoothly on mobile!)
  const MAX_SPARKS = 2400;
  const sparkPos = new Float32Array(MAX_SPARKS * 3);
  const sparkCol = new Float32Array(MAX_SPARKS * 3);
  const sparkAlpha = new Float32Array(MAX_SPARKS);
  const sparkSize = new Float32Array(MAX_SPARKS);

  const sparkGeo = new THREE.BufferGeometry();
  const sparkPosAttr = new THREE.BufferAttribute(sparkPos, 3);
  const sparkColAttr = new THREE.BufferAttribute(sparkCol, 3);
  const sparkAlphaAttr = new THREE.BufferAttribute(sparkAlpha, 1);
  const sparkSizeAttr = new THREE.BufferAttribute(sparkSize, 1);
  sparkGeo.setAttribute('position', sparkPosAttr);
  sparkGeo.setAttribute('color', sparkColAttr);
  sparkGeo.setAttribute('aAlpha', sparkAlphaAttr);
  sparkGeo.setAttribute('aSize', sparkSizeAttr);
  disposables.push(sparkGeo);

  const sparkMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      attribute float aAlpha;
      attribute float aSize;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uPixelRatio;
      void main() {
        vColor = color;
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = (280.0 * aSize / max(4.0, -mv.z)) * uPixelRatio;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        if (vAlpha <= 0.005) discard;
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float core = smoothstep(0.22, 0.0, d);
        float glow = pow(1.0 - d * 2.0, 1.9);
        vec3 col = mix(vColor, vec3(1.0), core * 0.55);
        gl_FragColor = vec4(col, (glow * 0.85 + core * 0.35) * vAlpha);
      }
    `,
  });
  disposables.push(sparkMat);

  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  sparkPoints.renderOrder = 6;
  group.add(sparkPoints);

  const sparks: FireworkSpark[] = [];
  const rockets: FireworkRocket[] = [];

  const fwPalettes: Array<[number, number]> = [
    [0xffd98f, 0xfff4d6], // champagne gold & pearl
    [0xffa6c1, 0xffe4b8], // sakura rose & warm gold
    [0x86f2d8, 0xd8fff5], // aurora mint & ice
    [0xc5a3ff, 0xffd0e8], // soft lavender & blush
    [0xffb88c, 0xffe8c2], // peach lantern glow
  ];

  const emitBurst = (center: THREE.Vector3, primary: THREE.Color, accent: THREE.Color, scale: number) => {
    const count = Math.floor(88 + Math.random() * 34);
    for (let i = 0; i < count; i++) {
      // Uniform golden-sphere distribution with layered inner core
      const u = Math.random() * 2 - 1;
      const theta = Math.random() * Math.PI * 2;
      const sinPhi = Math.sqrt(Math.max(0, 1 - u * u));
      const isInner = i < count * 0.28;
      const speed = (isInner ? 2.6 + Math.random() * 2.2 : 4.8 + Math.random() * 3.8) * scale;

      const c = isInner ? accent : Math.random() > 0.22 ? primary : accent;
      sparks.push({
        x: center.x,
        y: center.y,
        z: center.z,
        vx: sinPhi * Math.cos(theta) * speed,
        vy: u * speed + 0.65 * scale,
        vz: sinPhi * Math.sin(theta) * speed,
        r: c.r,
        g: c.g,
        b: c.b,
        age: 0,
        life: (isInner ? 1.15 : 1.75) + Math.random() * 0.85,
        size: (isInner ? 0.52 : 0.72) * (0.75 + scale * 0.35),
      });
    }
    // Delicate flash bloom sprite inside burst
    sparks.push({
      x: center.x,
      y: center.y,
      z: center.z,
      vx: 0,
      vy: 0,
      vz: 0,
      r: 1,
      g: 0.96,
      b: 0.88,
      age: 0,
      life: 0.32,
      size: 2.9 * scale,
    });
  };

  const spawnFirework = (target: THREE.Vector3, isUserTriggered = false, onBurst?: () => void) => {
    const pal = fwPalettes[Math.floor(Math.random() * fwPalettes.length)];
    const primary = new THREE.Color(pal[0]);
    const accent = new THREE.Color(pal[1]);

    if (isUserTriggered) {
      // Immediate romantic spark burst directly where tapped for instant delight!
      emitBurst(target, primary, accent, 0.92 + Math.random() * 0.3);
      if (onBurst) onBurst();
      return;
    }

    const start = new THREE.Vector3(target.x + (Math.random() - 0.5) * 2, groundHeightAt(target.x, target.z) + 0.4, target.z);
    rockets.push({
      start,
      target: target.clone(),
      age: 0,
      duration: 0.72 + Math.random() * 0.35,
      color: primary,
      accentColor: accent,
      scale: 0.72 + Math.random() * 0.35,
      onBurst,
    });
  };

  const spawnAmbientFirework = (onBurst?: () => void) => {
    const side = Math.random() > 0.5 ? 1 : -1;
    const x = side * (9 + Math.random() * 19);
    const y = 11 + Math.random() * 10;
    const z = -22 - Math.random() * 20;
    spawnFirework(new THREE.Vector3(x, y, z), false, onBurst);
  };

  let ambientFwTimer = 2.8;

  return {
    group,
    spawnFirework,
    spawnAmbientFirework,
    update: (dt: number, time: number, allowAmbient: boolean, onAmbientBurst?: () => void) => {
      // 1. Occasional shooting stars across the polar sky
      meteorCooldown -= dt;
      if (meteorCooldown <= 0) {
        spawnMeteor();
        meteorCooldown = 4.6 + Math.random() * 5.8;
      }
      for (let i = meteors.length - 1; i >= 0; i--) {
        const m = meteors[i];
        m.age += dt;
        if (m.age >= m.life) {
          group.remove(m.line);
          group.remove(m.head);
          m.line.geometry.dispose();
          (m.line.material as THREE.Material).dispose();
          (m.head.material as THREE.Material).dispose();
          meteors.splice(i, 1);
          continue;
        }
        m.pos.addScaledVector(m.vel, dt);
        const lifeT = m.age / m.life;
        const alpha = Math.sin(lifeT * Math.PI);
        const posArr = (m.line.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
        posArr[0] = m.pos.x;
        posArr[1] = m.pos.y;
        posArr[2] = m.pos.z;
        posArr[3] = m.pos.x - m.dir.x * m.length;
        posArr[4] = m.pos.y - m.dir.y * m.length;
        posArr[5] = m.pos.z - m.dir.z * m.length;
        (m.line.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        (m.line.material as THREE.LineBasicMaterial).opacity = alpha * 0.85;
        m.head.position.copy(m.pos);
        (m.head.material as THREE.SpriteMaterial).opacity = alpha;
      }

      // 2. Occasional distant mini fireworks blooming gently behind the snow hills
      if (allowAmbient) {
        ambientFwTimer -= dt;
        if (ambientFwTimer <= 0) {
          spawnAmbientFirework(onAmbientBurst);
          ambientFwTimer = 3.8 + Math.random() * 4.2;
        }
      }

      // 3. Advance rising firework rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const rk = rockets[i];
        rk.age += dt;
        const t = Math.min(1, rk.age / rk.duration);
        const curX = THREE.MathUtils.lerp(rk.start.x, rk.target.x, t);
        const curY = THREE.MathUtils.lerp(rk.start.y, rk.target.y, 1 - Math.pow(1 - t, 2));
        const curZ = THREE.MathUtils.lerp(rk.start.z, rk.target.z, t);

        // Emit soft rising comet spark trail
        if (sparks.length < MAX_SPARKS - 4) {
          sparks.push({
            x: curX + (Math.random() - 0.5) * 0.14,
            y: curY,
            z: curZ + (Math.random() - 0.5) * 0.14,
            vx: (Math.random() - 0.5) * 0.5,
            vy: -0.9,
            vz: (Math.random() - 0.5) * 0.5,
            r: 1.0,
            g: 0.88,
            b: 0.65,
            age: 0,
            life: 0.42,
            size: 0.36,
          });
        }

        if (t >= 1) {
          emitBurst(rk.target, rk.color, rk.accentColor, rk.scale);
          if (rk.onBurst) rk.onBurst();
          rockets.splice(i, 1);
        }
      }

      // 4. Advance all active burst sparks
      const drag = Math.exp(-1.55 * dt);
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.age += dt;
        if (sp.age >= sp.life) {
          sparks.splice(i, 1);
          continue;
        }
        sp.vx *= drag;
        sp.vz *= drag;
        sp.vy = sp.vy * drag - 2.35 * dt; // soft graceful willow gravity
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
      }

      // Upload buffer arrays
      const count = Math.min(sparks.length, MAX_SPARKS);
      for (let i = 0; i < count; i++) {
        const sp = sparks[i];
        const t = sp.age / sp.life;
        const fade = Math.pow(1 - t, 1.55);
        const twinkle = t > 0.45 ? 0.65 + 0.35 * Math.sin(time * 24 + i * 3.1) : 1.0;

        sparkPos[i * 3] = sp.x;
        sparkPos[i * 3 + 1] = sp.y;
        sparkPos[i * 3 + 2] = sp.z;
        sparkCol[i * 3] = sp.r;
        sparkCol[i * 3 + 1] = sp.g;
        sparkCol[i * 3 + 2] = sp.b;
        sparkAlpha[i] = fade * twinkle;
        sparkSize[i] = sp.size * (0.7 + 0.35 * (1 - t));
      }
      for (let i = count; i < MAX_SPARKS; i++) {
        sparkAlpha[i] = 0;
      }
      sparkGeo.setDrawRange(0, count);
      sparkPosAttr.needsUpdate = true;
      sparkColAttr.needsUpdate = true;
      sparkAlphaAttr.needsUpdate = true;
      sparkSizeAttr.needsUpdate = true;
    },
    dispose: () => {
      for (const m of meteors) {
        m.line.geometry.dispose();
        (m.line.material as THREE.Material).dispose();
        (m.head.material as THREE.Material).dispose();
      }
      for (const d of disposables) d.dispose();
    },
  };
}
