export type ExperiencePhase = 'intro' | 'opening' | 'spiral' | 'forming' | 'ready';

export const SCENE_COLORS = {
  skyZenith: 0x020612,
  skyMid: 0x071329,
  skyHorizon: 0x102542,
  fog: 0x0b1a30,
  snowBase: 0xcfe0f2,
  snowShadow: 0x5c7ca3,
  warmGold: 0xffd28a,
  champagne: 0xffe4b8,
  roseGold: 0xf4b6c2,
  auroraGreen: 0x45f2b4,
  auroraTeal: 0x2fd3d6,
  auroraViolet: 0x9b72ff,
  auroraRose: 0xe67eb8,
};

export const TREE_CONFIG = {
  baseY: 0,
  trunkHeight: 1.45,
  height: 10.6,
  baseRadius: 3.75,
  tiers: 9,
  apexY: 12.15,
};

/**
 * Deterministic seeded PRNG (Mulberry32) so the tree, gifts, and snow hills
 * always arrange harmoniously across reloads.
 */
export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Smooth rolling snow ground heightfield with a soft clearing right beneath
 * the gift box / Christmas tree so hero objects rest naturally without sinking.
 */
export function groundHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);

  // Soft pillowy snow drifts in the clearing and midground
  const gentleDunes =
    Math.sin(x * 0.14 + 0.6) * Math.cos(z * 0.12 - 0.3) * 0.42 +
    Math.sin((x + z) * 0.085) * 0.36 +
    Math.cos(x * 0.23 - z * 0.19) * 0.14;

  // Flatten softly near the central tree clearing (radius < 4.5)
  const centerFlatten = smoothstep(2.1, 8.5, r);

  // Gentle circular snow mound directly beneath the tree for poetic framing
  const centerCushion = Math.exp(-(r * r) / 14.0) * 0.22;

  // Rolling snow hills rising smoothly in midground (14m .. 55m)
  const midHillMask = smoothstep(10, 28, r);
  const midHills =
    (Math.sin(x * 0.055 + 1.2) * Math.cos(z * 0.048 - 0.8) * 2.6 +
      Math.sin(x * 0.09 - z * 0.07 + 0.4) * 1.45 +
      Math.cos(r * 0.08 - 0.5) * 0.85) *
    midHillMask;

  // Sculpted distant snow mountain ridge backdrop (especially behind the tree, z < -10)
  const backBias = smoothstep(6, -24, z);
  const farMask = smoothstep(26, 62, r);
  const angle = Math.atan2(z, x);
  const ridgeProfile =
    Math.sin(angle * 3.0 + 0.7) * 0.45 +
    Math.cos(angle * 5.0 - 0.4) * 0.3 +
    Math.sin(angle * 9.0 + 1.6) * 0.15 +
    0.75;
  const farHills = farMask * (3.2 + ridgeProfile * 6.8) * (0.42 + 0.58 * backBias);

  // Extra subtle soft rise for sweeping horizon framing
  const rimCup = smoothstep(24, 72, r) * 2.4;

  return centerCushion + gentleDunes * centerFlatten + midHills + farHills + rimCup;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const inv = 1 - Math.max(0, Math.min(1, t));
  return 1 - inv * inv * inv;
}

export function easeInOutCubic(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutBack(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}
