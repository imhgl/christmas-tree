import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createRng, easeOutBack, easeOutCubic } from './constants';
import type { ProceduralTextures } from './textures';

export interface HeroGiftBox {
  group: THREE.Group;
  hitTarget: THREE.Mesh;
  setOpenProgress: (progress: number, time: number) => void;
  setIdleTime: (time: number) => void;
  reset: () => void;
  dispose: () => void;
}

/**
 * Builds a soft, flat woven-satin boutique bow (double-tier pinched ribbon loops +
 * soft wrapped center knot + gently curving ribbon tails). Zero stiff torus tubes!
 */
export function buildRibbonBow(
  ribbonMat: THREE.Material,
  scale: number,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const bow = new THREE.Group();

  // Soft pinched flat ribbon loop helper (curved strip bent into a realistic bow ear)
  const makeRibbonLoopGeo = (len: number, height: number, width: number) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.015 * scale, 0),
      new THREE.Vector3(len * 0.42, height * 0.95, 0),
      new THREE.Vector3(len, height * 0.52, 0),
      new THREE.Vector3(len * 0.85, 0.03 * scale, 0),
      new THREE.Vector3(0, 0.005 * scale, 0),
    ]);
    const geo = new THREE.TubeGeometry(curve, 22, width * 0.5, 8, false);
    // Flatten cross-section vertically -> wide soft flat satin ribbon band!
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      pos.setZ(i, z * 2.25);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return trackGeo(geo);
  };

  // Lower fuller bow layer (4 soft satin loops)
  const bigLoopGeo = makeRibbonLoopGeo(0.46 * scale, 0.24 * scale, 0.042 * scale);
  [0.2, Math.PI * 0.5 + 0.12, Math.PI + 0.2, Math.PI * 1.5 + 0.12].forEach((ang, idx) => {
    const holder = new THREE.Group();
    holder.rotation.y = ang;
    const loop = new THREE.Mesh(bigLoopGeo, ribbonMat);
    loop.rotation.z = idx % 2 === 0 ? 0.04 : -0.05;
    loop.castShadow = true;
    holder.add(loop);
    bow.add(holder);
  });

  // Upper slightly narrower crown loops (offset 45 deg for plush boutique fullness)
  const topLoopGeo = makeRibbonLoopGeo(0.32 * scale, 0.28 * scale, 0.036 * scale);
  [Math.PI * 0.25 + 0.08, Math.PI * 0.75 - 0.06, Math.PI * 1.25 + 0.08, Math.PI * 1.75 - 0.06].forEach((ang) => {
    const holder = new THREE.Group();
    holder.rotation.y = ang;
    const loop = new THREE.Mesh(topLoopGeo, ribbonMat);
    loop.position.y = 0.025 * scale;
    holder.add(loop);
    bow.add(holder);
  });

  // Softly wrapped center satin knot
  const knotGeo = trackGeo(new RoundedBoxGeometry(0.14 * scale, 0.1 * scale, 0.16 * scale, 3, 0.03 * scale));
  const knot = new THREE.Mesh(knotGeo, ribbonMat);
  knot.position.y = 0.055 * scale;
  bow.add(knot);

  // Two draped wavy ribbon tails flowing gracefully down onto the lid
  for (const side of [-1, 1]) {
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.03 * scale, 0.03 * scale, 0.04 * scale),
      new THREE.Vector3(side * 0.18 * scale, 0.015 * scale, 0.22 * scale),
      new THREE.Vector3(side * 0.3 * scale, -0.03 * scale, 0.42 * scale),
      new THREE.Vector3(side * 0.34 * scale, -0.14 * scale, 0.56 * scale),
    ]);
    const tailGeo = new THREE.TubeGeometry(tailCurve, 18, 0.028 * scale, 6, false);
    const pos = tailGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      pos.setY(i, y * 0.42);
    }
    pos.needsUpdate = true;
    tailGeo.computeVertexNormals();
    const tail = new THREE.Mesh(trackGeo(tailGeo), ribbonMat);
    tail.position.y = 0.015 * scale;
    bow.add(tail);
  }

  return bow;
}

/**
 * Tactile, realistic luxury velvet-paper gift box with softly rounded cardboard edges,
 * matte woven champagne-satin fabric ribbon (zero metallic chrome glare!), boutique
 * double-loop bow, and delicate linen paper gift tag resting gently on the twilight snow.
 */
export function createHeroGiftBox(textures: ProceduralTextures): HeroGiftBox {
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

  const baseY = 0;
  group.position.set(0, baseY, 0);

  const boxW = 2.02;
  const boxH = 1.54;
  const boxD = 2.02;

  // Rich deep royal burgundy matte velvet cardboard (zero chalky white sheen wash!)
  const velvetBoxMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x9e182e,
      map: textures.giftPatternCrimson,
      bumpMap: textures.velvetBump,
      bumpScale: 0.028,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.08,
      sheen: 0.24,
      sheenColor: new THREE.Color(0x9a283e),
      sheenRoughness: 0.52,
      emissive: new THREE.Color(0x160307),
      emissiveIntensity: 0.1,
      transparent: true,
      opacity: 1,
    })
  );

  const lidVelvetMat = velvetBoxMat.clone();
  disposables.push(lidVelvetMat);

  // Warm antique champagne-gold woven fabric satin ribbon (rich golden warmth, not white cream or chrome)
  const satinRibbonMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xc8984e,
      roughness: 0.52,
      metalness: 0.14,
      envMapIntensity: 0.22,
      sheen: 0.42,
      sheenColor: new THREE.Color(0xecc67c),
      sheenRoughness: 0.36,
      emissive: new THREE.Color(0x261504),
      emissiveIntensity: 0.1,
      transparent: true,
      opacity: 1,
    })
  );

  // Warm parchment-linen gift tag paper
  const tagPaperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6c2a2,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.08,
      transparent: true,
      opacity: 1,
    })
  );

  // Subtle dark cream tissue lining inside the box
  const innerSilkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe4ad,
      emissive: new THREE.Color(0xffb85c),
      emissiveIntensity: 1.25,
      roughness: 0.65,
      metalness: 0.0,
      transparent: true,
      opacity: 1,
    })
  );

  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // Softly beveled main box body (eliminates harsh razor-sharp CG cube corners!)
  const bodyMesh = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(boxW, boxH, boxD, 4, 0.045)),
    velvetBoxMat
  );
  bodyMesh.position.y = boxH * 0.5;
  bodyGroup.add(bodyMesh);

  // Refined woven satin cross ribbons wrapping snug around the body
  const ribbonThick = 0.022;
  const ribbonWidth = 0.22;
  const ribX = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(ribbonWidth, boxH + 0.008, boxD + ribbonThick, 2, 0.008)),
    satinRibbonMat
  );
  ribX.position.y = boxH * 0.5;
  bodyGroup.add(ribX);

  const ribZ = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(boxW + ribbonThick, boxH + 0.008, ribbonWidth, 2, 0.008)),
    satinRibbonMat
  );
  ribZ.position.y = boxH * 0.5;
  bodyGroup.add(ribZ);

  // Delicate tilted cream paper gift tag on front face (natural craft touch instead of heavy metal disc)
  const tagGroup = new THREE.Group();
  tagGroup.position.set(0.28, boxH * 0.72, boxD * 0.5 + 0.032);
  tagGroup.rotation.z = -0.18;
  const tagShape = new THREE.Shape();
  tagShape.moveTo(-0.14, -0.2);
  tagShape.lineTo(0.14, -0.2);
  tagShape.lineTo(0.14, 0.14);
  tagShape.lineTo(0, 0.24);
  tagShape.lineTo(-0.14, 0.14);
  tagShape.closePath();
  const tagGeo = trackGeo(
    new THREE.ExtrudeGeometry(tagShape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1 })
  );
  const tagMesh = new THREE.Mesh(tagGeo, tagPaperMat);
  tagGroup.add(tagMesh);
  // Fine silk string tying tag up toward lid rim
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.2, 0.008),
    new THREE.Vector3(-0.08, 0.34, 0.015),
    new THREE.Vector3(-0.24, 0.44, -0.02),
  ]);
  const cordMesh = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(cordCurve, 10, 0.008, 5, false)), satinRibbonMat);
  tagGroup.add(cordMesh);
  bodyGroup.add(tagGroup);

  // Warm radiant inner lining peeking out when lid opens
  const innerGlowPlane = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(boxW - 0.16, boxD - 0.16)),
    innerSilkMat
  );
  innerGlowPlane.rotation.x = -Math.PI / 2;
  innerGlowPlane.position.y = boxH - 0.02;
  bodyGroup.add(innerGlowPlane);

  // Subtle warm glow rising out as lid opens
  const innerBloomMat = trackMat(
    new THREE.SpriteMaterial({
      map: textures.glow,
      color: 0xffe4a0,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const innerBloom = new THREE.Sprite(innerBloomMat);
  innerBloom.position.set(0, boxH + 0.16, 0);
  innerBloom.scale.set(2.2, 2.2, 1);
  bodyGroup.add(innerBloom);

  // Lid pivot group hinged gently along back edge
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, boxH, -boxD * 0.5);
  group.add(lidPivot);

  const lidW = boxW + 0.13;
  const lidH = 0.34;
  const lidD = boxD + 0.13;
  const lidMesh = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(lidW, lidH, lidD, 4, 0.04)),
    lidVelvetMat
  );
  lidMesh.position.set(0, lidH * 0.36, boxD * 0.5);
  lidPivot.add(lidMesh);

  // Soft woven satin ribbon bands over the beveled lid
  const lidRibX = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(ribbonWidth + 0.015, lidH + 0.016, lidD + 0.022, 2, 0.008)),
    satinRibbonMat
  );
  lidRibX.position.set(0, lidH * 0.36, boxD * 0.5);
  lidPivot.add(lidRibX);

  const lidRibZ = new THREE.Mesh(
    trackGeo(new RoundedBoxGeometry(lidW + 0.022, lidH + 0.016, ribbonWidth + 0.015, 2, 0.008)),
    satinRibbonMat
  );
  lidRibZ.position.set(0, lidH * 0.36, boxD * 0.5);
  lidPivot.add(lidRibZ);

  // Plush double-layered flat satin boutique bow resting gently atop the lid
  const bow = buildRibbonBow(satinRibbonMat, 1.48, trackGeo);
  bow.position.set(0, lidH * 0.86 + 0.012, boxD * 0.5);
  lidPivot.add(bow);

  // Delicate floating gold sparkle motes orbiting gently around the box
  const moteCount = 42;
  const rng = createRng(1225);
  const motePos = new Float32Array(moteCount * 3);
  const moteBaseAngles = new Float32Array(moteCount);
  const moteRadii = new Float32Array(moteCount);
  const moteHeights = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i++) {
    moteBaseAngles[i] = rng() * Math.PI * 2;
    moteRadii[i] = 1.42 + rng() * 1.05;
    moteHeights[i] = 0.22 + rng() * 2.3;
    motePos[i * 3] = Math.cos(moteBaseAngles[i]) * moteRadii[i];
    motePos[i * 3 + 1] = moteHeights[i];
    motePos[i * 3 + 2] = Math.sin(moteBaseAngles[i]) * moteRadii[i];
  }
  const moteGeo = trackGeo(new THREE.BufferGeometry());
  const moteAttr = new THREE.BufferAttribute(motePos, 3);
  moteGeo.setAttribute('position', moteAttr);
  const moteMat = trackMat(
    new THREE.PointsMaterial({
      map: textures.glow,
      color: 0xffe4a8,
      size: 0.24,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const motes = new THREE.Points(moteGeo, moteMat);
  group.add(motes);

  // Generous invisible tap hit target for effortless mobile interaction
  const hitTarget = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.4, 3.2, 3.4)),
    trackMat(new THREE.MeshBasicMaterial({ visible: false }))
  );
  hitTarget.position.y = 1.3;
  group.add(hitTarget);

  const setOpacity = (op: number) => {
    velvetBoxMat.opacity = op;
    lidVelvetMat.opacity = op;
    satinRibbonMat.opacity = op;
    tagPaperMat.opacity = op;
    innerSilkMat.opacity = op;
    group.visible = op > 0.01;
  };

  return {
    group,
    hitTarget,
    setIdleTime: (time: number) => {
      // Resting solidly on the snow with subtle alive glow & slow breathing turn
      group.position.y = baseY;
      group.rotation.y = Math.sin(time * 0.36) * 0.14;
      lidPivot.rotation.x = Math.sin(time * 2.0) * 0.018 - 0.01;
      innerBloomMat.opacity = 0.15 + Math.sin(time * 2.3) * 0.06;
      innerBloom.scale.setScalar(2.15 + Math.sin(time * 2.0) * 0.12);

      for (let i = 0; i < moteCount; i++) {
        const a = moteBaseAngles[i] + time * (0.32 + (i % 5) * 0.05);
        const r = moteRadii[i] + Math.sin(time * 1.2 + i) * 0.1;
        motePos[i * 3] = Math.cos(a) * r;
        motePos[i * 3 + 1] = moteHeights[i] + Math.sin(time * 1.3 + i * 0.7) * 0.2;
        motePos[i * 3 + 2] = Math.sin(a) * r;
      }
      moteAttr.needsUpdate = true;
      moteMat.opacity = 0.66 + Math.sin(time * 1.8) * 0.14;
    },
    setOpenProgress: (progress: number, time: number) => {
      const p = THREE.MathUtils.clamp(progress, 0, 1);

      const lidT = easeOutBack(THREE.MathUtils.clamp(p / 0.52, 0, 1));
      lidPivot.rotation.x = -lidT * 1.28;
      lidPivot.position.y = boxH + easeOutCubic(THREE.MathUtils.clamp(p / 0.65, 0, 1)) * 0.42;

      const fadeT = easeOutCubic(THREE.MathUtils.clamp((p - 0.24) / 0.72, 0, 1));
      const op = 1 - fadeT;
      setOpacity(op);

      group.position.y = baseY + fadeT * 0.65;
      group.scale.setScalar(1 + fadeT * 0.12);

      const glowPeak = Math.sin(Math.min(1, p * 1.35) * Math.PI);
      innerBloomMat.opacity = 0.18 + glowPeak * 0.78 * op;
      innerBloom.scale.setScalar(2.3 + glowPeak * 3.5);
      innerBloom.position.y = boxH + 0.25 + p * 1.8;

      for (let i = 0; i < moteCount; i++) {
        const a = moteBaseAngles[i] + time * 0.85 + p * 2.4;
        const r = moteRadii[i] + p * 2.0;
        motePos[i * 3] = Math.cos(a) * r;
        motePos[i * 3 + 1] = moteHeights[i] + p * 2.8 + Math.sin(time * 3 + i) * 0.18;
        motePos[i * 3 + 2] = Math.sin(a) * r;
      }
      moteAttr.needsUpdate = true;
      moteMat.opacity = Math.max(0, 0.9 * (1 - fadeT * 0.9));
    },
    reset: () => {
      setOpacity(1);
      group.scale.setScalar(1);
      group.position.set(0, baseY, 0);
      group.rotation.set(0, 0, 0);
      lidPivot.rotation.set(0, 0, 0);
      lidPivot.position.set(0, boxH, -boxD * 0.5);
      innerBloom.position.set(0, boxH + 0.16, 0);
    },
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
