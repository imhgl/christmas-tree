import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createRng, easeOutBack, easeOutCubic, smoothstep, TREE_CONFIG } from './constants';
import { buildRibbonBow } from './giftBox';
import type { ProceduralTextures } from './textures';

export interface ChristmasTreeSystem {
  group: THREE.Group;
  update: (time: number, revealProgress: number, topperIgnite: number) => void;
  setPixelRatio: (dpr: number) => void;
  dispose: () => void;
}

interface OrnamentRecord {
  tierNorm: number;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  baseScale: THREE.Vector3;
}

function createStarShape(outerR: number, innerR: number, points: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const angle = (i * Math.PI) / points + Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function createCandyCaneGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.34, 0),
    new THREE.Vector3(0, 0.08, 0),
    new THREE.Vector3(0.015, 0.21, 0),
    new THREE.Vector3(0.085, 0.26, 0),
    new THREE.Vector3(0.16, 0.21, 0),
    new THREE.Vector3(0.175, 0.11, 0),
  ]);
  return new THREE.TubeGeometry(curve, 18, 0.028, 8, false);
}

/**
 * Volumetric, jewel-filled light-particle Christmas tree (~21,500 calibrated sparks).
 * - Rich 3-shell particle body (deep pine-emerald/amber inner core + 13 drooping bough tiers +
 *   frosted outer starlight mist) so the tree feels genuinely plush & 3D from every angle, NEVER hollow.
 * - Authentic multi-type luxury ornament ensemble: blown-glass jewel baubles, warm micro candle
 *   teardrop lights, 6-point crystal snowflake charms, copper-gold pinecones, frosted ruby berry
 *   clusters, striped candy canes, translucent crystal icicles, scalloped pearl-gold bead garlands,
 *   and 3 delicate stardust ribbons.
 * - NO wireframe boxes stuck on the branches; only a tasteful understated ring of 5 velvet/champagne
 *   gifts resting quietly on the snow beneath the tree skirt.
 */
export function createChristmasTree(textures: ProceduralTextures): ChristmasTreeSystem {
  const group = new THREE.Group();
  const baseY = 0;
  group.position.set(0, 0, 0);

  const disposables: Array<{ dispose: () => void }> = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };

  const rng = createRng(20261225);
  const { height, baseRadius, trunkHeight } = TREE_CONFIG;
  const dummy = new THREE.Object3D();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2);

  const treeRadiusAt = (t: number) => {
    const clamped = Math.max(0, Math.min(1, t));
    return baseRadius * Math.pow(1 - clamped * 0.92, 0.85) * (1 + 0.095 * Math.sin(clamped * Math.PI));
  };

  // Rich true-sRGB calibrated palette (deep evergreen inner volume -> warm champagne/amber/rose outer jewels)
  const cDeepPine = new THREE.Color(0x0f5c41);
  const cEmerald = new THREE.Color(0x1da87a);
  const cHearthAmber = new THREE.Color(0xd9872b);
  const cChampagne = new THREE.Color(0xf4cf82);
  const cWarmIvory = new THREE.Color(0xfff1cf);
  const cBlushRose = new THREE.Color(0xe684a8);
  const cFrostBlue = new THREE.Color(0xa6d4f4);
  const cTmp = new THREE.Color();

  // =========================================================================
  // 1. Volumetric 3-Shell Light-Particle Tree Body (17,500 balanced sparks)
  //    20% dense inner core + 60% 13-tier sculpted drooping boughs + 20% frosted aura
  // =========================================================================
  const TIERS = 13;
  const bodyCount = 17500;
  const bPos = new Float32Array(bodyCount * 3);
  const bCol = new Float32Array(bodyCount * 3);
  const bSize = new Float32Array(bodyCount);
  const bAlphaBase = new Float32Array(bodyCount);
  const bPhase = new Float32Array(bodyCount);
  const bHeight = new Float32Array(bodyCount);
  const bSpd = new Float32Array(bodyCount);
  const bIsStar = new Float32Array(bodyCount);

  for (let i = 0; i < bodyCount; i++) {
    const mode = rng();
    let t: number;
    let angle: number;
    let radius: number;
    let y: number;
    let edgeFactor: number;
    let isCore = false;

    if (mode < 0.21) {
      // Shell A: Lush inner pine-emerald & warm golden core so the tree NEVER looks hollow!
      isCore = true;
      t = Math.pow(rng(), 0.78) * 0.94;
      const maxR = treeRadiusAt(t);
      radius = Math.pow(rng(), 0.62) * maxR * 0.66;
      angle = rng() * Math.PI * 2;
      // Extend soft pine inner core down to y ~ 0.85 so there is NO flat gap above the trunk!
      y = 0.85 + t * (trunkHeight + height - 1.25);
      edgeFactor = radius / Math.max(0.01, maxR);
    } else if (mode < 0.81) {
      // Shell B: 13 sculpted plump drooping bough tiers with layered evergreen depth
      const tierFloat = Math.pow(rng(), 0.78) * TIERS;
      const tierIdx = Math.min(TIERS - 1, Math.floor(tierFloat));
      const tierNorm = tierIdx / (TIERS - 1);
      const branchCount = Math.max(7, Math.round(14 - tierNorm * 6));
      const branchIdx = Math.floor(rng() * branchCount);
      const branchAngle = (branchIdx / branchCount) * Math.PI * 2 + tierNorm * 1.18;

      const u = Math.pow(rng(), 0.54);
      const maxR = treeRadiusAt(tierNorm) * (0.92 + 0.14 * Math.sin(branchIdx * 2.7 + tierIdx));
      radius = (0.14 + 0.86 * u) * maxR;

      const fanSpread = (rng() - 0.5) * (0.18 + u * 0.42);
      angle = branchAngle + fanSpread;

      const tierBaseY = trunkHeight - 0.18 + tierNorm * (height - 0.2);
      // Sweeping lower skirt boughs gently drape near the snow (y ~ 0.48–0.85) so trunk joins organically!
      const droop = u * u * (1.08 * (1 - tierNorm * 0.58));
      // Plump vertical bough cross-section (thickest in middle, tapering gracefully to frosted tip)
      const boughThickness = 0.26 + (1 - Math.abs(u - 0.48)) * 0.34 * (1 - tierNorm * 0.38);
      const fluff = (rng() - 0.5) * boughThickness;
      y = Math.max(0.28, tierBaseY - droop + fluff);

      t = THREE.MathUtils.clamp((y - trunkHeight) / height, 0, 1);
      edgeFactor = u;
    } else {
      // Shell C: Frosted outer starlight silhouette haze & organic twinkling edge
      t = Math.pow(rng(), 0.72);
      const maxR = treeRadiusAt(t);
      const tierRipple = 1 + 0.095 * Math.sin(t * TIERS * Math.PI * 2);
      radius = maxR * tierRipple * (0.86 + rng() * 0.16);
      angle = rng() * Math.PI * 2;
      y = trunkHeight + t * (height - 0.1);
      edgeFactor = 0.96;
    }

    bPos[i * 3] = Math.cos(angle) * radius;
    bPos[i * 3 + 1] = y;
    bPos[i * 3 + 2] = Math.sin(angle) * radius;
    bHeight[i] = t;
    bPhase[i] = rng() * Math.PI * 2;
    bSpd[i] = 1.2 + rng() * 2.5;

    const hierarchy = rng();
    const tp = rng();

    if (isCore) {
      // Rich evergreen-pine & soft hearth-gold interior gives real plush glowing fullness
      cTmp.copy(tp < 0.56 ? cDeepPine : tp < 0.84 ? cEmerald : cHearthAmber);
      bSize[i] = 0.44 + rng() * 0.3;
      bAlphaBase[i] = 0.18 + rng() * 0.11;
      bIsStar[i] = 0.0;
    } else {
      if (edgeFactor < 0.42) {
        cTmp.copy(tp < 0.44 ? cDeepPine : tp < 0.76 ? cEmerald : cHearthAmber);
        cTmp.lerp(cChampagne, edgeFactor * 0.42);
      } else if (edgeFactor > 0.84) {
        if (tp < 0.4) cTmp.copy(cWarmIvory);
        else if (tp < 0.68) cTmp.copy(cChampagne);
        else if (tp < 0.85) cTmp.copy(cFrostBlue);
        else cTmp.copy(cBlushRose);
      } else {
        if (tp < 0.28) cTmp.copy(cEmerald);
        else if (tp < 0.58) cTmp.copy(cHearthAmber);
        else if (tp < 0.82) cTmp.copy(cChampagne);
        else cTmp.copy(cBlushRose);
      }

      if (hierarchy > 0.98) {
        // Razor-sharp 4-point hero diamond glint
        cTmp.copy(rng() > 0.28 ? cWarmIvory : cChampagne);
        bSize[i] = 1.05 + rng() * 0.48;
        bAlphaBase[i] = 0.82 + rng() * 0.18;
        bIsStar[i] = 1.0;
      } else if (hierarchy > 0.895) {
        // Crisp jewel fairy bulb
        bSize[i] = 0.54 + rng() * 0.28;
        bAlphaBase[i] = 0.58 + rng() * 0.24;
        bIsStar[i] = 0.0;
      } else {
        // Luminous fine stardust clearly visible over the detailed starry backdrop
        bSize[i] = 0.28 + rng() * 0.24;
        bAlphaBase[i] = 0.21 + rng() * 0.15;
        bIsStar[i] = 0.0;
      }
    }

    bCol[i * 3] = cTmp.r;
    bCol[i * 3 + 1] = cTmp.g;
    bCol[i * 3 + 2] = cTmp.b;
  }

  const bodyGeo = trackGeo(new THREE.BufferGeometry());
  bodyGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  bodyGeo.setAttribute('color', new THREE.BufferAttribute(bCol, 3));
  bodyGeo.setAttribute('aSize', new THREE.BufferAttribute(bSize, 1));
  bodyGeo.setAttribute('aAlphaBase', new THREE.BufferAttribute(bAlphaBase, 1));
  bodyGeo.setAttribute('aPhase', new THREE.BufferAttribute(bPhase, 1));
  bodyGeo.setAttribute('aHeight', new THREE.BufferAttribute(bHeight, 1));
  bodyGeo.setAttribute('aSpd', new THREE.BufferAttribute(bSpd, 1));
  bodyGeo.setAttribute('aStar', new THREE.BufferAttribute(bIsStar, 1));

  const bodyMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 0 },
        uPixelRatio: { value: pixelRatio },
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aAlphaBase;
        attribute float aPhase;
        attribute float aHeight;
        attribute float aSpd;
        attribute float aStar;
        varying vec3 vColor;
        varying float vAlpha;
        varying float vStar;
        uniform float uTime;
        uniform float uReveal;
        uniform float uPixelRatio;

        void main() {
          vColor = color;
          vStar = aStar;
          float wave = smoothstep(aHeight - 0.14, aHeight + 0.05, uReveal * 1.18);
          float shimmer = 0.45 + 0.55 * sin(uTime * aSpd + aPhase * 6.2831);
          float breathe = 0.94 + 0.06 * sin(uTime * 1.25 + aHeight * 4.5);

          vec3 pos = position;
          float swayAmt = 0.02 + aHeight * 0.055;
          pos.x += sin(uTime * 0.78 + aPhase) * swayAmt * 0.45;
          pos.y += cos(uTime * 0.95 + aPhase * 1.3) * 0.028;
          pos.z += cos(uTime * 0.7 + aPhase) * swayAmt * 0.45;

          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          vec4 centerMv = modelViewMatrix * vec4(0.0, pos.y, 0.0, 1.0);
          float depthFade = smoothstep(-3.8, 3.8, mv.z - centerMv.z);
          // Equalize apex luminance softly while keeping upper crown triumphant & luminous
          float apexBalance = mix(1.0, 0.68, pow(clamp(aHeight, 0.0, 1.0), 2.0));

          vAlpha = wave * aAlphaBase * apexBalance * (0.52 + 0.48 * shimmer) * breathe * mix(0.45, 1.2, depthFade);
          float dist = max(4.0, -mv.z);
          float sizeScale = mix(295.0, 440.0, aStar);
          gl_PointSize = (sizeScale * aSize / dist) * (0.9 + 0.18 * shimmer) * mix(0.84, 1.14, depthFade) * wave * uPixelRatio;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vStar;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;

          float core = smoothstep(0.24, 0.0, d);
          float halo = pow(1.0 - d * 2.0, 2.5);
          float spike = 0.0;
          if (vStar > 0.5) {
            float sx = smoothstep(0.036, 0.0, abs(uv.x)) * smoothstep(0.5, 0.0, abs(uv.y));
            float sy = smoothstep(0.036, 0.0, abs(uv.y)) * smoothstep(0.5, 0.0, abs(uv.x));
            spike = max(sx, sy) * 0.88;
          }

          float shape = clamp(halo * 0.45 + core * 0.82 + spike, 0.0, 1.0);
          vec3 srgbCol = pow(max(vColor, vec3(0.0)), vec3(1.0 / 2.2));
          vec3 col = mix(srgbCol, vec3(1.0, 0.96, 0.88), core * 0.25 + spike * 0.42);
          gl_FragColor = vec4(col, shape * min(1.0, vAlpha));
        }
      `,
    })
  );
  const bodyPoints = new THREE.Points(bodyGeo, bodyMat);
  bodyPoints.frustumCulled = false;
  bodyPoints.renderOrder = 2;
  group.add(bodyPoints);

  // Subtle translucent deep-pine volumetric heart cone (very soft dark emerald silhouette cushion
  // so ornaments & golden lights pop like real photographed tree lights against dark foliage!)
  const heartConeGeo = trackGeo(new THREE.ConeGeometry(baseRadius * 0.72, height * 0.9, 28, 8, true));
  const heartConeMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uReveal: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        uniform float uReveal;
        void main() {
          float reveal = smoothstep(vUv.y - 0.14, vUv.y + 0.06, uReveal * 1.15);
          // Soft Fresnel fade keeps edges completely misty & organic (never a hard solid cone!)
          float fres = abs(dot(normalize(vNormalView), normalize(vViewPos)));
          float edgeSoft = pow(fres, 1.9);
          float vertFade = smoothstep(0.0, 0.26, vUv.y) * smoothstep(1.0, 0.85, vUv.y);
          vec3 col = mix(vec3(0.015, 0.082, 0.056), vec3(0.04, 0.145, 0.105), vUv.y);
          gl_FragColor = vec4(col, edgeSoft * vertFade * reveal * 0.68);
        }
      `,
    })
  );
  const heartCone = new THREE.Mesh(heartConeGeo, heartConeMat);
  heartCone.position.y = 0.78 + height * 0.45;
  heartCone.renderOrder = 1;
  group.add(heartCone);

  // =========================================================================
  // 2. Three Graceful Flowing Silk Starlight Ribbons (2,800 crisp balanced dots)
  // =========================================================================
  const createRibbonLayer = (
    count: number,
    turns: number,
    angleOffset: number,
    radialBias: number,
    ribbonWidth: number,
    colorA: number,
    colorB: number,
    flowSpeed: number,
    sizeMult: number,
    alphaMult: number
  ) => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const aT = new Float32Array(count);
    const aPhase = new Float32Array(count);
    const aSize = new Float32Array(count);
    const cA = new THREE.Color(colorA);
    const cB = new THREE.Color(colorB);
    const cWork = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const t = i / count;
      const a = t * Math.PI * 2 * turns + angleOffset;
      const r = treeRadiusAt(t) + radialBias + (rng() - 0.5) * ribbonWidth;
      const y = trunkHeight - 0.12 + t * (height + 0.02) + (rng() - 0.5) * ribbonWidth * 0.48;

      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(a) * r;

      aT[i] = t;
      aPhase[i] = rng() * Math.PI * 2;
      aSize[i] = sizeMult * (rng() > 0.9 ? 1.55 : 0.72 + rng() * 0.56);

      cWork.copy(cA).lerp(cB, t * 0.55 + rng() * 0.45);
      col[i * 3] = cWork.r;
      col[i * 3 + 1] = cWork.g;
      col[i * 3 + 2] = cWork.b;
    }

    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(aPhase, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(aSize, 1));

    const mat = trackMat(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexColors: true,
        uniforms: {
          uTime: { value: 0 },
          uReveal: { value: 0 },
          uFlow: { value: flowSpeed },
          uAlphaMult: { value: alphaMult },
          uPixelRatio: { value: pixelRatio },
        },
        vertexShader: /* glsl */ `
          attribute float aT;
          attribute float aPhase;
          attribute float aSize;
          varying vec3 vColor;
          varying float vAlpha;
          uniform float uTime;
          uniform float uReveal;
          uniform float uFlow;
          uniform float uAlphaMult;
          uniform float uPixelRatio;

          void main() {
            vColor = color;
            float appear = smoothstep(aT - 0.1, aT + 0.04, uReveal * 1.16);
            float travel = 0.5 + 0.5 * sin((aT * 18.0 - uTime * uFlow) + aPhase * 0.25);
            float twinkle = 0.68 + 0.32 * sin(uTime * 3.2 + aPhase * 6.2831);

            vec3 pos = position;
            pos.y += sin(uTime * 1.05 + aPhase) * 0.032;
            vec4 mv = modelViewMatrix * vec4(pos, 1.0);
            vec4 centerMv = modelViewMatrix * vec4(0.0, pos.y, 0.0, 1.0);
            float depthFade = smoothstep(-3.8, 3.8, mv.z - centerMv.z);
            float apexBalance = mix(1.0, 0.72, pow(clamp(aT, 0.0, 1.0), 2.0));
            vAlpha = appear * apexBalance * (0.42 + 0.58 * travel) * twinkle * uAlphaMult * mix(0.46, 1.24, depthFade);
            float dist = max(4.0, -mv.z);
            gl_PointSize = (265.0 * aSize / dist) * mix(0.84, 1.16, depthFade) * appear * uPixelRatio;
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vColor;
          varying float vAlpha;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            if (d > 0.5) discard;
            float core = smoothstep(0.26, 0.0, d);
            float halo = pow(1.0 - d * 2.0, 2.2);
            vec3 srgbCol = pow(max(vColor, vec3(0.0)), vec3(1.0 / 2.2));
            vec3 col = mix(srgbCol, vec3(1.0, 0.96, 0.88), core * 0.34);
            gl_FragColor = vec4(col, clamp(halo * 0.48 + core * 0.78, 0.0, 1.0) * min(1.0, vAlpha));
          }
        `,
      })
    );

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 3;
    group.add(pts);
    return mat;
  };

  const ribbonMat1 = createRibbonLayer(1300, 5.2, 0.0, 0.26, 0.22, 0xf2b046, 0xffe4a0, 2.2, 0.44, 0.56);
  const ribbonMat2 = createRibbonLayer(900, 4.6, Math.PI, 0.16, 0.24, 0xec86ac, 0xffd2be, 1.75, 0.38, 0.46);
  const ribbonMat3 = createRibbonLayer(600, 5.8, Math.PI * 0.55, 0.36, 0.16, 0xfff0d0, 0xbfe4ff, 2.5, 0.32, 0.44);

  // =========================================================================
  // 3. Scalloped Pearl & Gold Beaded Garlands (1,100 delicate draped beads)
  // =========================================================================
  const swagCount = 1100;
  const sPos = new Float32Array(swagCount * 3);
  const sHeight = new Float32Array(swagCount);
  const sPhase = new Float32Array(swagCount);
  const swagTiers = [0.09, 0.22, 0.36, 0.51, 0.66, 0.8];
  let sIdx = 0;
  for (let ti = 0; ti < swagTiers.length; ti++) {
    const tn = swagTiers[ti];
    const swags = tn < 0.32 ? 10 : tn < 0.62 ? 8 : 6;
    const perSwag = Math.floor(swagCount / (swagTiers.length * swags));
    const yBase = trunkHeight + 0.08 + tn * (height - 0.5);
    const rBase = treeRadiusAt(tn) + 0.18;
    for (let s = 0; s < swags; s++) {
      const a0 = (s / swags) * Math.PI * 2 + ti * 0.4;
      const a1 = ((s + 1) / swags) * Math.PI * 2 + ti * 0.4;
      for (let k = 0; k < perSwag && sIdx < swagCount; k++) {
        const kt = k / perSwag;
        const ang = THREE.MathUtils.lerp(a0, a1, kt);
        const sag = Math.sin(kt * Math.PI) * (0.48 * (1 - tn * 0.42));
        const r = rBase + Math.sin(kt * Math.PI) * 0.12;
        sPos[sIdx * 3] = Math.cos(ang) * r;
        sPos[sIdx * 3 + 1] = yBase - sag;
        sPos[sIdx * 3 + 2] = Math.sin(ang) * r;
        sHeight[sIdx] = tn;
        sPhase[sIdx] = ang * 2.0 + tn * 5.0;
        sIdx++;
      }
    }
  }
  const swagGeo = trackGeo(new THREE.BufferGeometry());
  swagGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  swagGeo.setAttribute('aHeight', new THREE.BufferAttribute(sHeight, 1));
  swagGeo.setAttribute('aPhase', new THREE.BufferAttribute(sPhase, 1));
  swagGeo.setDrawRange(0, sIdx);

  const swagMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 0 },
        uPixelRatio: { value: pixelRatio },
      },
      vertexShader: /* glsl */ `
        attribute float aHeight;
        attribute float aPhase;
        varying float vAlpha;
        uniform float uTime;
        uniform float uReveal;
        uniform float uPixelRatio;
        void main() {
          float appear = smoothstep(aHeight - 0.1, aHeight + 0.08, uReveal * 1.15);
          float pulse = 0.58 + 0.42 * sin(uTime * 2.6 + aPhase * 1.8);
          vAlpha = appear * pulse * 0.78;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (188.0 / max(4.0, -mv.z)) * appear * uPixelRatio;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float core = smoothstep(0.24, 0.0, d);
          float glow = pow(1.0 - d * 2.0, 2.2);
          vec3 col = mix(vec3(0.95, 0.82, 0.54), vec3(1.0, 0.96, 0.88), core * 0.45);
          gl_FragColor = vec4(col, (glow * 0.42 + core * 0.68) * vAlpha);
        }
      `,
    })
  );
  const swagPoints = new THREE.Points(swagGeo, swagMat);
  swagPoints.frustumCulled = false;
  swagPoints.renderOrder = 3;
  group.add(swagPoints);

  // =========================================================================
  // 4. Stardust Trunk Pillar + Outer Swirling Halo + Delicate Ground Ripples
  // =========================================================================
  const stemCount = 460;
  const stPos = new Float32Array(stemCount * 3);
  const stCol = new Float32Array(stemCount * 3);
  const stPhase = new Float32Array(stemCount);
  for (let i = 0; i < stemCount; i++) {
    const u = rng();
    const y = u * (trunkHeight + 1.35);
    const flare = Math.pow(1 - u, 1.9) * 1.15;
    const rad = (0.16 + flare + (rng() - 0.5) * 0.24) * (0.38 + 0.62 * rng());
    const a = rng() * Math.PI * 2;
    stPos[i * 3] = Math.cos(a) * rad;
    stPos[i * 3 + 1] = y;
    stPos[i * 3 + 2] = Math.sin(a) * rad;
    stPhase[i] = rng() * Math.PI * 2;
    // Smoothly blend warm hearth-amber at snow roots upward into deep pine-emerald inside the boughs!
    cTmp.copy(cHearthAmber).lerp(cDeepPine, Math.min(1, u * 1.25));
    cTmp.lerp(cEmerald, Math.max(0, (u - 0.38) * 0.85));
    stCol[i * 3] = cTmp.r;
    stCol[i * 3 + 1] = cTmp.g;
    stCol[i * 3 + 2] = cTmp.b;
  }
  const stemGeo = trackGeo(new THREE.BufferGeometry());
  stemGeo.setAttribute('position', new THREE.BufferAttribute(stPos, 3));
  stemGeo.setAttribute('color', new THREE.BufferAttribute(stCol, 3));
  stemGeo.setAttribute('aPhase', new THREE.BufferAttribute(stPhase, 1));
  const stemMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 0 },
        uPixelRatio: { value: pixelRatio },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uTime;
        uniform float uReveal;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          float tw = 0.5 + 0.5 * sin(uTime * 2.5 + aPhase * 6.2831);
          vAlpha = smoothstep(0.0, 0.22, uReveal) * tw * 0.34;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (94.0 / max(4.0, -mv.z)) * uPixelRatio;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float g = pow(1.0 - d * 2.0, 2.3);
          vec3 srgbCol = pow(max(vColor, vec3(0.0)), vec3(1.0 / 2.2));
          gl_FragColor = vec4(srgbCol, g * vAlpha);
        }
      `,
    })
  );
  const stemPoints = new THREE.Points(stemGeo, stemMat);
  stemPoints.frustumCulled = false;
  stemPoints.renderOrder = 2;
  group.add(stemPoints);

  // Organic flared-root bark trunk seamlessly rising deep into the lower emerald canopy
  const trunkCurvePts = [
    new THREE.Vector2(0.56, 0.0),
    new THREE.Vector2(0.42, 0.32),
    new THREE.Vector2(0.32, 0.85),
    new THREE.Vector2(0.25, 1.55),
    new THREE.Vector2(0.18, 2.45),
    new THREE.Vector2(0.08, 3.3),
  ];
  const trunkGeo = trackGeo(new THREE.LatheGeometry(trunkCurvePts, 16));
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x261c15,
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.1,
    })
  );
  const trunkMesh = new THREE.Mesh(trunkGeo, trunkMat);
  trunkMesh.position.y = 0;
  group.add(trunkMesh);

  // Enchanted outer fairy-dust halo (100% GPU vertex-shader animated — zero per-frame CPU uploads)
  const haloCount = 680;
  const hPos = new Float32Array(haloCount * 3);
  const hCol = new Float32Array(haloCount * 3);
  const hBaseAngles = new Float32Array(haloCount);
  const hRadii = new Float32Array(haloCount);
  const hY = new Float32Array(haloCount);
  const hSpeed = new Float32Array(haloCount);
  const hPhase = new Float32Array(haloCount);
  const hSize = new Float32Array(haloCount);
  for (let i = 0; i < haloCount; i++) {
    const t = rng();
    hBaseAngles[i] = rng() * Math.PI * 2;
    hRadii[i] = treeRadiusAt(t) + 0.45 + rng() * 2.8;
    hY[i] = 0.25 + t * (height + 2.4);
    hSpeed[i] = 0.12 + (i % 5) * 0.025;
    hPhase[i] = rng() * Math.PI * 2;
    hSize[i] = 0.16 + rng() * 0.32;
    hPos[i * 3] = Math.cos(hBaseAngles[i]) * hRadii[i];
    hPos[i * 3 + 1] = hY[i];
    hPos[i * 3 + 2] = Math.sin(hBaseAngles[i]) * hRadii[i];

    const cp = rng();
    if (cp < 0.46) cTmp.copy(cChampagne);
    else if (cp < 0.74) cTmp.copy(cBlushRose);
    else if (cp < 0.88) cTmp.copy(cFrostBlue);
    else cTmp.copy(cEmerald);
    hCol[i * 3] = cTmp.r;
    hCol[i * 3 + 1] = cTmp.g;
    hCol[i * 3 + 2] = cTmp.b;
  }
  const haloGeo = trackGeo(new THREE.BufferGeometry());
  haloGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
  haloGeo.setAttribute('color', new THREE.BufferAttribute(hCol, 3));
  haloGeo.setAttribute('aAngle', new THREE.BufferAttribute(hBaseAngles, 1));
  haloGeo.setAttribute('aRadius', new THREE.BufferAttribute(hRadii, 1));
  haloGeo.setAttribute('aBaseY', new THREE.BufferAttribute(hY, 1));
  haloGeo.setAttribute('aSpeed', new THREE.BufferAttribute(hSpeed, 1));
  haloGeo.setAttribute('aPhase', new THREE.BufferAttribute(hPhase, 1));
  haloGeo.setAttribute('aSize', new THREE.BufferAttribute(hSize, 1));
  const haloMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 0 },
        uPixelRatio: { value: pixelRatio },
      },
      vertexShader: /* glsl */ `
        attribute float aAngle;
        attribute float aRadius;
        attribute float aBaseY;
        attribute float aSpeed;
        attribute float aPhase;
        attribute float aSize;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uTime;
        uniform float uReveal;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          float ang = aAngle + uTime * aSpeed;
          float rad = aRadius + sin(uTime * 0.8 + aPhase) * 0.16;
          vec3 pos = vec3(cos(ang) * rad, aBaseY + sin(uTime * 1.15 + aPhase) * 0.25, sin(ang) * rad);
          float tw = 0.22 + 0.78 * pow(max(0.0, sin(uTime * 2.3 + aPhase * 6.2831)), 2.2);
          vAlpha = uReveal * tw * 0.66;
          vec4 mv = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = (250.0 * aSize / max(4.0, -mv.z)) * uPixelRatio;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          float core = smoothstep(0.18, 0.0, d);
          float spike = max(
            smoothstep(0.045, 0.0, abs(uv.x)) * smoothstep(0.45, 0.0, abs(uv.y)),
            smoothstep(0.045, 0.0, abs(uv.y)) * smoothstep(0.45, 0.0, abs(uv.x))
          ) * 0.36;
          float halo = pow(1.0 - d * 2.0, 2.4);
          vec3 srgbCol = pow(max(vColor, vec3(0.0)), vec3(1.0 / 2.2));
          gl_FragColor = vec4(mix(srgbCol, vec3(1.0, 0.96, 0.9), core * 0.35), clamp(halo * 0.44 + core * 0.62 + spike, 0.0, 1.0) * vAlpha);
        }
      `,
    })
  );
  const haloPoints = new THREE.Points(haloGeo, haloMat);
  haloPoints.frustumCulled = false;
  haloPoints.renderOrder = 4;
  group.add(haloPoints);

  // Subtle concentric ground stardust ripples kissing the real twilight snowfield
  const floorRingCount = 720;
  const frPos = new Float32Array(floorRingCount * 3);
  const frCol = new Float32Array(floorRingCount * 3);
  const frPhase = new Float32Array(floorRingCount);
  for (let i = 0; i < floorRingCount; i++) {
    const ringChoice = i % 4;
    const isScatter = ringChoice === 3;
    const a = rng() * Math.PI * 2;
    const baseR = ringChoice === 0 ? 2.9 : ringChoice === 1 ? 3.85 : ringChoice === 2 ? 4.85 : 1.4 + rng() * 4.5;
    const r = isScatter ? baseR : baseR + (rng() - 0.5) * 0.25;
    frPos[i * 3] = Math.cos(a) * r;
    frPos[i * 3 + 1] = 0.03 + rng() * 0.08;
    frPos[i * 3 + 2] = Math.sin(a) * r;
    frPhase[i] = rng() * Math.PI * 2;
    if (ringChoice === 0) cTmp.setHex(0xeeb856);
    else if (ringChoice === 1) cTmp.setHex(0xe890b0);
    else if (ringChoice === 2) cTmp.setHex(0x45dbb8);
    else cTmp.setHex(0xf5e6c4);
    frCol[i * 3] = cTmp.r;
    frCol[i * 3 + 1] = cTmp.g;
    frCol[i * 3 + 2] = cTmp.b;
  }
  const frGeo = trackGeo(new THREE.BufferGeometry());
  frGeo.setAttribute('position', new THREE.BufferAttribute(frPos, 3));
  frGeo.setAttribute('color', new THREE.BufferAttribute(frCol, 3));
  frGeo.setAttribute('aPhase', new THREE.BufferAttribute(frPhase, 1));
  const frMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      uniforms: {
        uTime: { value: 0 },
        uReveal: { value: 0 },
        uPixelRatio: { value: pixelRatio },
      },
      vertexShader: /* glsl */ `
        attribute float aPhase;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uTime;
        uniform float uReveal;
        uniform float uPixelRatio;
        void main() {
          vColor = color;
          float tw = 0.35 + 0.65 * sin(uTime * 2.0 + aPhase * 6.2831);
          vAlpha = uReveal * tw * 0.54;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = (132.0 / max(4.0, -mv.z)) * uReveal * uPixelRatio;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float g = pow(1.0 - d * 2.0, 2.3);
          vec3 srgbCol = pow(max(vColor, vec3(0.0)), vec3(1.0 / 2.2));
          gl_FragColor = vec4(srgbCol, g * vAlpha);
        }
      `,
    })
  );
  const floorRings = new THREE.Points(frGeo, frMat);
  floorRings.frustumCulled = false;
  group.add(floorRings);

  // =========================================================================
  // 5. Rich Authentic Luxury Christmas Ornament Ensemble (NO branch box-spam!)
  // =========================================================================

  // 5a. 76 Blown-Glass Jewel Baubles nestled at varied depths
  const baubleRecords: OrnamentRecord[] = [];
  const baublePalette = [
    new THREE.Color(0xf0c26b), // champagne gold
    new THREE.Color(0xc92f4c), // ruby glass
    new THREE.Color(0xf2a7c0), // rose pearl
    new THREE.Color(0xeae6dc), // frosted silver-pearl
    new THREE.Color(0x41bda8), // glacier emerald
    new THREE.Color(0xd99b52), // antique bronze
  ];
  const baubleGeo = trackGeo(new THREE.SphereGeometry(0.21, 16, 12));
  const baubleMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.12,
      metalness: 0.88,
      envMapIntensity: 0.95,
      clearcoat: 1.0,
      emissive: new THREE.Color(0x3a200a),
      emissiveIntensity: 0.36,
    })
  );
  const baubleColors: THREE.Color[] = [];
  for (let i = 0; i < 76; i++) {
    const t = Math.pow(rng(), 0.78) * 0.86 + 0.04;
    const y = trunkHeight + 0.15 + t * (height - 0.82);
    const r = treeRadiusAt(t) * (0.64 + rng() * 0.34);
    const a = i * 2.39996 + rng() * 0.3;
    const s = (0.66 + rng() * 0.56) * (1 - t * 0.28);
    baubleRecords.push({
      tierNorm: t,
      basePos: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
      baseRot: new THREE.Euler(0, a, 0),
      baseScale: new THREE.Vector3(s, s, s),
    });
    baubleColors.push(baublePalette[i % baublePalette.length]);
  }
  const baubleInst = new THREE.InstancedMesh(baubleGeo, baubleMat, baubleRecords.length);
  baubleInst.frustumCulled = false;
  baubleColors.forEach((c, i) => baubleInst.setColorAt(i, c));
  if (baubleInst.instanceColor) baubleInst.instanceColor.needsUpdate = true;
  group.add(baubleInst);

  // 5b. 42 Glowing Micro Candle / Teardrop Fairy Lights tucked on branch tips
  const bulbPts = [
    new THREE.Vector2(0.0, -0.14),
    new THREE.Vector2(0.048, -0.09),
    new THREE.Vector2(0.062, -0.01),
    new THREE.Vector2(0.042, 0.08),
    new THREE.Vector2(0.0, 0.15),
  ];
  const bulbGeo = trackGeo(new THREE.LatheGeometry(bulbPts, 10));
  const bulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffeec2,
      emissive: new THREE.Color(0xffbd59),
      emissiveIntensity: 1.45,
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  const bulbRecords: OrnamentRecord[] = [];
  for (let i = 0; i < 42; i++) {
    const t = 0.05 + Math.pow(rng(), 0.78) * 0.85;
    const y = trunkHeight + 0.2 + t * (height - 0.65);
    const r = treeRadiusAt(t) * (0.9 + rng() * 0.14);
    const a = i * 2.39996 + 1.1;
    const s = 1.15 + rng() * 0.4;
    bulbRecords.push({
      tierNorm: t,
      basePos: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
      baseRot: new THREE.Euler(0, a, 0),
      baseScale: new THREE.Vector3(s, s, s),
    });
  }
  const bulbInst = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbRecords.length);
  bulbInst.frustumCulled = false;
  group.add(bulbInst);

  // 5c. 28 Metallic 6-Point Crystal Snowflake / Star Filigree Charms
  const charmGeo = trackGeo(
    new THREE.ExtrudeGeometry(createStarShape(0.17, 0.06, 6), {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.01,
      bevelSegments: 2,
    })
  );
  charmGeo.center();
  const charmMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4e3be,
      roughness: 0.16,
      metalness: 0.92,
      envMapIntensity: 0.95,
      emissive: new THREE.Color(0x9a7536),
      emissiveIntensity: 0.36,
    })
  );
  const charmRecords: OrnamentRecord[] = [];
  for (let i = 0; i < 28; i++) {
    const t = 0.08 + rng() * 0.78;
    const y = trunkHeight + 0.16 + t * (height - 0.78);
    const r = treeRadiusAt(t) * (0.86 + rng() * 0.18);
    const a = rng() * Math.PI * 2;
    const s = 0.82 + rng() * 0.4;
    charmRecords.push({
      tierNorm: t,
      basePos: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
      baseRot: new THREE.Euler(0, a, (rng() - 0.5) * 0.35),
      baseScale: new THREE.Vector3(s, s, s),
    });
  }
  const charmInst = new THREE.InstancedMesh(charmGeo, charmMat, charmRecords.length);
  charmInst.frustumCulled = false;
  group.add(charmInst);

  // 5d. 26 Glossy Miniature Copper-Gold Pinecones nestled inside the boughs
  const pineconeGeo = trackGeo(new THREE.ConeGeometry(0.1, 0.24, 7, 3));
  pineconeGeo.rotateX(Math.PI);
  const pineconeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb8763e,
      roughness: 0.42,
      metalness: 0.58,
      emissive: new THREE.Color(0x3a1e0a),
      emissiveIntensity: 0.22,
    })
  );
  const pineconeRecords: OrnamentRecord[] = [];
  for (let i = 0; i < 26; i++) {
    const t = 0.06 + rng() * 0.68;
    const y = trunkHeight + 0.12 + t * (height - 1.1);
    const r = treeRadiusAt(t) * (0.7 + rng() * 0.24);
    const a = i * 2.39996 + 2.1;
    const s = (0.9 + rng() * 0.45) * (1 - t * 0.22);
    pineconeRecords.push({
      tierNorm: t,
      basePos: new THREE.Vector3(Math.cos(a) * r, y - 0.08, Math.sin(a) * r),
      baseRot: new THREE.Euler((rng() - 0.5) * 0.25, a, (rng() - 0.5) * 0.25),
      baseScale: new THREE.Vector3(s, s, s),
    });
  }
  const pineconeInst = new THREE.InstancedMesh(pineconeGeo, pineconeMat, pineconeRecords.length);
  pineconeInst.frustumCulled = false;
  group.add(pineconeInst);

  // 5e. 24 Frosted Ruby Winter Berry Clusters tucked on branch tips (trios of tiny jewel berries!)
  const berryGeo = trackGeo(new THREE.SphereGeometry(0.068, 10, 8));
  const berryMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xb51833,
      roughness: 0.2,
      metalness: 0.25,
      clearcoat: 0.9,
      emissive: new THREE.Color(0x4a0814),
      emissiveIntensity: 0.3,
    })
  );
  const berryRecords: OrnamentRecord[] = [];
  for (let i = 0; i < 24; i++) {
    const t = 0.08 + rng() * 0.72;
    const y = trunkHeight + 0.16 + t * (height - 0.85);
    const r = treeRadiusAt(t) * (0.88 + rng() * 0.14);
    const a = rng() * Math.PI * 2;
    const cx = Math.cos(a) * r;
    const cz = Math.sin(a) * r;
    for (let k = 0; k < 3; k++) {
      const ba = k * ((Math.PI * 2) / 3) + a;
      berryRecords.push({
        tierNorm: t,
        basePos: new THREE.Vector3(cx + Math.cos(ba) * 0.065, y + (k === 2 ? 0.05 : -0.02), cz + Math.sin(ba) * 0.065),
        baseRot: new THREE.Euler(0, ba, 0),
        baseScale: new THREE.Vector3(1, 1, 1),
      });
    }
  }
  const berryInst = new THREE.InstancedMesh(berryGeo, berryMat, berryRecords.length);
  berryInst.frustumCulled = false;
  group.add(berryInst);

  // 5f. 14 Classic Striped Pearl-Ivory & Ruby Candy Canes
  const caneGeo = trackGeo(createCandyCaneGeometry());
  const caneMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: textures.candyCane,
      roughness: 0.26,
      metalness: 0.08,
      emissive: new THREE.Color(0x281014),
      emissiveIntensity: 0.22,
    })
  );
  const caneRecords: OrnamentRecord[] = [];
  for (let i = 0; i < 14; i++) {
    const t = 0.1 + (i / 14) * 0.62;
    const y = trunkHeight + 0.12 + t * (height - 1.1);
    const r = treeRadiusAt(t) * 0.94;
    const a = i * 2.39996 + 0.7;
    const s = (0.86 + rng() * 0.24) * (1 - t * 0.22);
    caneRecords.push({
      tierNorm: t,
      basePos: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r),
      baseRot: new THREE.Euler(0.1, -a + Math.PI * 0.5, (rng() - 0.5) * 0.3),
      baseScale: new THREE.Vector3(s, s, s),
    });
  }
  const caneInst = new THREE.InstancedMesh(caneGeo, caneMat, caneRecords.length);
  caneInst.frustumCulled = false;
  group.add(caneInst);

  // 5g. 34 Translucent Crystal Icicle Drops beneath outer bough tips
  const icicleGeo = trackGeo(new THREE.ConeGeometry(0.032, 0.46, 6));
  icicleGeo.rotateX(Math.PI);
  const icicleMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xcbeeff,
      roughness: 0.06,
      metalness: 0.18,
      transparent: true,
      opacity: 0.72,
      emissive: new THREE.Color(0x3a82a8),
      emissiveIntensity: 0.34,
    })
  );
  const icicleRecords: OrnamentRecord[] = [];
  for (let i = 0; i < 34; i++) {
    const t = 0.08 + rng() * 0.72;
    const y = trunkHeight + t * (height - 0.85);
    const r = treeRadiusAt(t) * 0.98;
    const a = rng() * Math.PI * 2;
    const s = 0.75 + rng() * 0.52;
    icicleRecords.push({
      tierNorm: t,
      basePos: new THREE.Vector3(Math.cos(a) * r, y - 0.23, Math.sin(a) * r),
      baseRot: new THREE.Euler(0, a, 0),
      baseScale: new THREE.Vector3(s, s, s),
    });
  }
  const icicleInst = new THREE.InstancedMesh(icicleGeo, icicleMat, icicleRecords.length);
  icicleInst.frustumCulled = false;
  group.add(icicleInst);

  // 5h. Tasteful understated ring of 5 matte velvet-paper gift boxes with woven fabric satin ribbons
  const miniBoxGeo = trackGeo(new RoundedBoxGeometry(0.42, 0.34, 0.42, 3, 0.015));
  const miniLidGeo = trackGeo(new RoundedBoxGeometry(0.46, 0.09, 0.46, 3, 0.012));
  const miniRibXGeo = trackGeo(new RoundedBoxGeometry(0.068, 0.37, 0.465, 2, 0.005));
  const miniRibZGeo = trackGeo(new RoundedBoxGeometry(0.465, 0.37, 0.068, 2, 0.005));
  const satinTrimMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xc8984e,
      roughness: 0.54,
      metalness: 0.14,
      envMapIntensity: 0.2,
      sheen: 0.42,
      sheenColor: new THREE.Color(0xecc67c),
      sheenRoughness: 0.38,
      emissive: new THREE.Color(0x261504),
      emissiveIntensity: 0.1,
    })
  );

  const makeFloorGift = (map: THREE.CanvasTexture | null, colorHex: number, scale: number): THREE.Group => {
    const g = new THREE.Group();
    const m = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: colorHex,
        map: map ?? undefined,
        bumpMap: textures.velvetBump,
        bumpScale: 0.02,
        roughness: 0.92,
        metalness: 0.0,
        envMapIntensity: 0.08,
        sheen: 0.22,
        sheenColor: new THREE.Color(0xa05a68),
        sheenRoughness: 0.54,
      })
    );
    const body = new THREE.Mesh(miniBoxGeo, m);
    body.position.y = 0.17;
    g.add(body);
    const lid = new THREE.Mesh(miniLidGeo, m);
    lid.position.y = 0.34;
    g.add(lid);
    const rx = new THREE.Mesh(miniRibXGeo, satinTrimMat);
    rx.position.y = 0.19;
    g.add(rx);
    const rz = new THREE.Mesh(miniRibZGeo, satinTrimMat);
    rz.position.y = 0.19;
    g.add(rz);
    const b = buildRibbonBow(satinTrimMat, 0.35, trackGeo);
    b.position.y = 0.39;
    g.add(b);
    g.scale.setScalar(scale);
    return g;
  };

  const baseGiftSpecs = [
    { x: 1.85, z: 1.75, s: 1.85, c: 0x9c182d, map: textures.giftPatternCrimson, ry: 0.42 },
    { x: -1.95, z: 1.45, s: 2.05, c: 0xc2ab8a, map: textures.giftPatternChampagne, ry: -0.35 },
    { x: 0.15, z: 2.38, s: 1.45, c: 0xa85068, map: textures.giftPatternRose, ry: 0.72 },
    { x: 1.9, z: -1.65, s: 1.75, c: 0x164a3b, map: null, ry: -0.5 },
    { x: -1.55, z: -1.85, s: 1.65, c: 0x9c182d, map: textures.giftPatternCrimson, ry: 0.28 },
  ];
  const baseGifts: Array<{ mesh: THREE.Group; baseScale: number; delay: number }> = [];
  baseGiftSpecs.forEach((spec, idx) => {
    const gg = makeFloorGift(spec.map, spec.c, spec.s);
    gg.position.set(spec.x, baseY, spec.z);
    gg.rotation.y = spec.ry;
    group.add(gg);
    baseGifts.push({ mesh: gg, baseScale: spec.s, delay: idx * 0.06 });
  });

  // =========================================================================
  // 6. Refined Faceted 8-Point Crystal Bethlehem Crown Star
  // =========================================================================
  const topperGroup = new THREE.Group();
  topperGroup.position.set(0, TREE_CONFIG.apexY + 0.22, 0);

  const topperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffeab0,
      emissive: new THREE.Color(0xe6a63e),
      emissiveIntensity: 1.24,
      roughness: 0.14,
      metalness: 0.94,
      envMapIntensity: 1.0,
    })
  );

  const outerStarGeo = trackGeo(
    new THREE.ExtrudeGeometry(createStarShape(0.88, 0.24, 4), {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.05,
      bevelSegments: 3,
    })
  );
  outerStarGeo.center();
  const outerStar = new THREE.Mesh(outerStarGeo, topperMat);
  topperGroup.add(outerStar);

  const diagStarGeo = trackGeo(
    new THREE.ExtrudeGeometry(createStarShape(0.58, 0.16, 4), {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.032,
      bevelSegments: 2,
    })
  );
  diagStarGeo.center();
  const diagStar = new THREE.Mesh(diagStarGeo, topperMat);
  diagStar.rotation.z = Math.PI / 4;
  topperGroup.add(diagStar);

  const makeOrbitRing = (count: number, rad: number, colorHex: number, tiltX: number, tiltZ: number) => {
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = rad + Math.sin(i * 4) * 0.06;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = Math.sin(a * 2) * 0.09;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = trackMat(
      new THREE.PointsMaterial({
        map: textures.glow,
        color: colorHex,
        size: 0.24,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    const pts = new THREE.Points(geo, mat);
    pts.rotation.set(tiltX, 0, tiltZ);
    topperGroup.add(pts);
    return { pts, mat };
  };
  const orbitRing1 = makeOrbitRing(84, 1.38, 0xf7d88e, 0.34, 0.12);
  const orbitRing2 = makeOrbitRing(64, 1.72, 0xf0a6c4, -0.45, -0.28);

  const topperCoronaMat = trackMat(
    new THREE.SpriteMaterial({
      map: textures.starburst,
      color: 0xffdf99,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const topperCorona = new THREE.Sprite(topperCoronaMat);
  topperCorona.scale.set(6.4, 6.4, 1);
  topperGroup.add(topperCorona);

  const topperHaloMat = trackMat(
    new THREE.SpriteMaterial({
      map: textures.glow,
      color: 0xf5b85c,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const topperHalo = new THREE.Sprite(topperHaloMat);
  topperHalo.scale.set(7.8, 7.8, 1);
  topperGroup.add(topperHalo);

  group.add(topperGroup);

  const applyInstancedReveal = (inst: THREE.InstancedMesh, records: OrnamentRecord[], reveal: number) => {
    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      const local = smoothstep(rec.tierNorm - 0.1, rec.tierNorm + 0.08, reveal * 1.18);
      const s = easeOutBack(local);
      dummy.position.copy(rec.basePos);
      dummy.rotation.copy(rec.baseRot);
      dummy.scale.set(
        rec.baseScale.x * Math.max(0.0001, s),
        rec.baseScale.y * Math.max(0.0001, s),
        rec.baseScale.z * Math.max(0.0001, s)
      );
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  };

  let lastReveal = -1;
  const pixelRatioMats = [bodyMat, ribbonMat1, ribbonMat2, ribbonMat3, swagMat, stemMat, haloMat, frMat];

  return {
    group,
    setPixelRatio: (dpr: number) => {
      for (const m of pixelRatioMats) {
        m.uniforms.uPixelRatio.value = dpr;
      }
    },
    update: (time: number, revealProgress: number, topperIgnite: number) => {
      const r = THREE.MathUtils.clamp(revealProgress, 0, 1);
      group.visible = r > 0.001 || topperIgnite > 0.001;

      bodyMat.uniforms.uTime.value = time;
      bodyMat.uniforms.uReveal.value = r;
      heartConeMat.uniforms.uReveal.value = r;

      ribbonMat1.uniforms.uTime.value = time;
      ribbonMat1.uniforms.uReveal.value = r;
      ribbonMat2.uniforms.uTime.value = time;
      ribbonMat2.uniforms.uReveal.value = r;
      ribbonMat3.uniforms.uTime.value = time;
      ribbonMat3.uniforms.uReveal.value = r;

      swagMat.uniforms.uTime.value = time;
      swagMat.uniforms.uReveal.value = r;

      stemMat.uniforms.uTime.value = time;
      stemMat.uniforms.uReveal.value = r;

      frMat.uniforms.uTime.value = time;
      frMat.uniforms.uReveal.value = easeOutCubic(Math.min(1, r * 1.35));

      haloMat.uniforms.uTime.value = time;
      haloMat.uniforms.uReveal.value = r;

      // Subtle warm twinkle breathing on the teardrop candle fairy lights
      bulbMat.emissiveIntensity = 1.35 + Math.sin(time * 2.6) * 0.25;

      // Only rebuild & upload instanced ornament matrices / gift scales while reveal is animating
      if (Math.abs(r - lastReveal) > 0.0002) {
        lastReveal = r;
        trunkMesh.visible = r > 0.04;
        trunkMesh.scale.y = Math.max(0.01, easeOutCubic(Math.min(1, r * 2.2)));

        applyInstancedReveal(baubleInst, baubleRecords, r);
        applyInstancedReveal(bulbInst, bulbRecords, r);
        applyInstancedReveal(charmInst, charmRecords, r);
        applyInstancedReveal(pineconeInst, pineconeRecords, r);
        applyInstancedReveal(berryInst, berryRecords, r);
        applyInstancedReveal(caneInst, caneRecords, r);
        applyInstancedReveal(icicleInst, icicleRecords, r);

        for (const bg of baseGifts) {
          const local = smoothstep(0.08 + bg.delay, 0.42 + bg.delay, r);
          const s = easeOutBack(local) * bg.baseScale;
          bg.mesh.visible = local > 0.01;
          bg.mesh.scale.setScalar(Math.max(0.0001, s));
        }
      }

      bodyPoints.rotation.y = Math.sin(time * 0.14) * 0.028;

      const ti = THREE.MathUtils.clamp(topperIgnite, 0, 1);
      const starScale = easeOutBack(ti);
      topperGroup.visible = ti > 0.01;
      topperGroup.scale.setScalar(Math.max(0.001, starScale));
      outerStar.rotation.y = time * 0.46;
      diagStar.rotation.y = time * 0.46;
      orbitRing1.pts.rotation.y = -time * 0.9;
      orbitRing2.pts.rotation.y = time * 0.7;
      orbitRing1.mat.opacity = ti * 0.86;
      orbitRing2.mat.opacity = ti * 0.74;
      topperMat.emissiveIntensity = 1.48 + Math.sin(time * 2.8) * 0.22 + ti * 0.28;
      const pulse = 1 + Math.sin(time * 2.4) * 0.06;
      topperCoronaMat.opacity = ti * 0.88;
      topperCorona.scale.set(6.4 * pulse, 6.4 * pulse, 1);
      topperHaloMat.opacity = ti * 0.46;
      topperHalo.scale.set(7.8 * pulse, 7.8 * pulse, 1);
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
