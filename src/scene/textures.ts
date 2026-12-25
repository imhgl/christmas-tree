import * as THREE from 'three';

export interface ProceduralTextures {
  glow: THREE.CanvasTexture;
  starburst: THREE.CanvasTexture;
  snowflake: THREE.CanvasTexture;
  candyCane: THREE.CanvasTexture;
  snowBump: THREE.CanvasTexture;
  velvetBump: THREE.CanvasTexture;
  giftPatternCrimson: THREE.CanvasTexture;
  giftPatternChampagne: THREE.CanvasTexture;
  giftPatternRose: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextures {
  const created: THREE.CanvasTexture[] = [];

  const track = (tex: THREE.CanvasTexture, isColor = true) => {
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = Math.min(maxAnisotropy, 8);
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  };

  // 1. Soft radial glow sprite
  const [glowCanvas, gCtx] = makeCanvas(128);
  const gGrad = gCtx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gGrad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  gGrad.addColorStop(0.18, 'rgba(255,248,230,0.88)');
  gGrad.addColorStop(0.45, 'rgba(255,220,165,0.32)');
  gGrad.addColorStop(0.75, 'rgba(255,195,120,0.08)');
  gGrad.addColorStop(1.0, 'rgba(255,180,100,0.0)');
  gCtx.fillStyle = gGrad;
  gCtx.fillRect(0, 0, 128, 128);
  const glow = track(new THREE.CanvasTexture(glowCanvas), true);

  // 2. Delicate multi-ray starburst sprite for the big star & topper
  const [starCanvas, sCtx] = makeCanvas(256);
  sCtx.clearRect(0, 0, 256, 256);
  const c = 128;
  const coreGrad = sCtx.createRadialGradient(c, c, 0, c, c, 120);
  coreGrad.addColorStop(0.0, 'rgba(255,255,255,1.0)');
  coreGrad.addColorStop(0.12, 'rgba(255,244,210,0.92)');
  coreGrad.addColorStop(0.32, 'rgba(255,214,142,0.36)');
  coreGrad.addColorStop(0.65, 'rgba(255,190,115,0.08)');
  coreGrad.addColorStop(1.0, 'rgba(255,180,100,0.0)');
  sCtx.fillStyle = coreGrad;
  sCtx.fillRect(0, 0, 256, 256);

  // Cross rays (4 long primary + 4 softer diagonal)
  const drawRay = (angle: number, length: number, width: number, alpha: number) => {
    sCtx.save();
    sCtx.translate(c, c);
    sCtx.rotate(angle);
    const rGrad = sCtx.createLinearGradient(-length, 0, length, 0);
    rGrad.addColorStop(0, 'rgba(255,240,200,0)');
    rGrad.addColorStop(0.46, `rgba(255,245,215,${alpha * 0.55})`);
    rGrad.addColorStop(0.5, `rgba(255,255,255,${alpha})`);
    rGrad.addColorStop(0.54, `rgba(255,245,215,${alpha * 0.55})`);
    rGrad.addColorStop(1, 'rgba(255,240,200,0)');
    sCtx.fillStyle = rGrad;
    sCtx.beginPath();
    sCtx.ellipse(0, 0, length, width, 0, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.restore();
  };
  drawRay(0, 122, 3.2, 0.95);
  drawRay(Math.PI / 2, 122, 3.2, 0.95);
  drawRay(Math.PI / 4, 78, 2.1, 0.62);
  drawRay(-Math.PI / 4, 78, 2.1, 0.62);
  const starburst = track(new THREE.CanvasTexture(starCanvas), true);

  // 3. Soft snowflake bokeh texture
  const [flakeCanvas, fCtx] = makeCanvas(64);
  const fGrad = fCtx.createRadialGradient(32, 32, 0, 32, 32, 30);
  fGrad.addColorStop(0.0, 'rgba(255,255,255,0.95)');
  fGrad.addColorStop(0.32, 'rgba(235,244,255,0.72)');
  fGrad.addColorStop(0.68, 'rgba(205,225,250,0.22)');
  fGrad.addColorStop(1.0, 'rgba(190,215,245,0.0)');
  fCtx.fillStyle = fGrad;
  fCtx.fillRect(0, 0, 64, 64);
  const snowflake = track(new THREE.CanvasTexture(flakeCanvas), true);

  // 4. Candy cane diagonal stripe texture
  const [caneCanvas, cCtx] = makeCanvas(128);
  cCtx.fillStyle = '#f8f5ef';
  cCtx.fillRect(0, 0, 128, 128);
  cCtx.strokeStyle = '#c8233a';
  cCtx.lineWidth = 18;
  for (let i = -128; i < 256; i += 36) {
    cCtx.beginPath();
    cCtx.moveTo(i, 0);
    cCtx.lineTo(i + 128, 128);
    cCtx.stroke();
  }
  cCtx.strokeStyle = '#e7b972';
  cCtx.lineWidth = 3;
  for (let i = -128; i < 256; i += 36) {
    cCtx.beginPath();
    cCtx.moveTo(i + 13, 0);
    cCtx.lineTo(i + 141, 128);
    cCtx.stroke();
  }
  const candyCane = track(new THREE.CanvasTexture(caneCanvas), true);
  candyCane.wrapS = THREE.RepeatWrapping;
  candyCane.wrapT = THREE.RepeatWrapping;
  candyCane.repeat.set(3, 1);

  // 5. Soft pillowy snow bump / crystalline micro-glint map
  const [snowCanvas, snCtx] = makeCanvas(256);
  snCtx.fillStyle = '#808080';
  snCtx.fillRect(0, 0, 256, 256);
  // Broad soft pillow waves
  for (let i = 0; i < 220; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const rad = 14 + Math.random() * 28;
    const bright = 108 + Math.floor(Math.random() * 44);
    const gr = snCtx.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(${bright},${bright},${bright},0.16)`);
    gr.addColorStop(1, 'rgba(128,128,128,0)');
    snCtx.fillStyle = gr;
    snCtx.beginPath();
    snCtx.arc(x, y, rad, 0, Math.PI * 2);
    snCtx.fill();
  }
  // Tiny ice crystal micro-facets
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = Math.random() > 0.5 ? 215 : 65;
    snCtx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    snCtx.fillRect(x, y, 1.5, 1.5);
  }
  const snowBump = track(new THREE.CanvasTexture(snowCanvas), false);
  snowBump.wrapS = THREE.RepeatWrapping;
  snowBump.wrapT = THREE.RepeatWrapping;
  snowBump.repeat.set(16, 16);

  // 6. Subtle velvet fabric bump for hero gift box
  const [velvetCanvas, vCtx] = makeCanvas(128);
  vCtx.fillStyle = '#808080';
  vCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    for (let x = 0; x < 128; x += 2) {
      const n = 112 + Math.floor(Math.random() * 34);
      vCtx.fillStyle = `rgb(${n},${n},${n})`;
      vCtx.fillRect(x, y, 2, 2);
    }
  }
  const velvetBump = track(new THREE.CanvasTexture(velvetCanvas), false);
  velvetBump.wrapS = THREE.RepeatWrapping;
  velvetBump.wrapT = THREE.RepeatWrapping;
  velvetBump.repeat.set(4, 4);

  // 7. Subtle patterned wrapping textures for hero & under-tree gift boxes
  const makeGiftWrap = (base: string, foil: string, mode: 'stars' | 'stripes' | 'dots') => {
    const [cv, cx] = makeCanvas(256);
    cx.fillStyle = base;
    cx.fillRect(0, 0, 256, 256);

    // Subtle sheen gradient
    const sheen = cx.createLinearGradient(0, 0, 256, 256);
    sheen.addColorStop(0, 'rgba(255,255,255,0.06)');
    sheen.addColorStop(0.5, 'rgba(0,0,0,0.05)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.04)');
    cx.fillStyle = sheen;
    cx.fillRect(0, 0, 256, 256);

    cx.fillStyle = foil;
    cx.strokeStyle = foil;
    if (mode === 'stars') {
      const drawMiniStar = (px: number, py: number, r: number) => {
        cx.save();
        cx.translate(px, py);
        cx.beginPath();
        for (let i = 0; i < 8; i++) {
          const rad = i % 2 === 0 ? r : r * 0.34;
          const a = (i * Math.PI) / 4;
          if (i === 0) cx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else cx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        cx.closePath();
        cx.fill();
        cx.restore();
      };
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 4; col++) {
          const ox = col * 64 + (row % 2 === 0 ? 18 : 50);
          const oy = row * 64 + 28;
          drawMiniStar(ox % 256, oy, 7.5);
          cx.beginPath();
          cx.arc((ox + 28) % 256, (oy + 24) % 256, 1.8, 0, Math.PI * 2);
          cx.fill();
        }
      }
    } else if (mode === 'stripes') {
      cx.lineWidth = 4;
      for (let i = -256; i < 512; i += 32) {
        cx.beginPath();
        cx.moveTo(i, 0);
        cx.lineTo(i + 256, 256);
        cx.stroke();
      }
    } else {
      for (let row = 0; row < 6; row++) {
        for (let col = 0; col < 6; col++) {
          const ox = col * 44 + (row % 2 === 0 ? 10 : 32);
          const oy = row * 44 + 14;
          cx.beginPath();
          cx.arc(ox % 256, oy % 256, 3.2, 0, Math.PI * 2);
          cx.fill();
        }
      }
    }
    const tex = track(new THREE.CanvasTexture(cv), true);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  };

  const giftPatternCrimson = makeGiftWrap('#8f1d32', 'rgba(244, 206, 134, 0.36)', 'stars');
  const giftPatternChampagne = makeGiftWrap('#f0e1cb', 'rgba(202, 152, 72, 0.32)', 'stripes');
  const giftPatternRose = makeGiftWrap('#b65d76', 'rgba(255, 224, 178, 0.36)', 'dots');

  // 8. Soft radial contact shadow decal
  const [csCanvas, csCtx] = makeCanvas(256);
  const csGrad = csCtx.createRadialGradient(128, 128, 8, 128, 128, 126);
  csGrad.addColorStop(0.0, 'rgba(6, 14, 34, 0.52)');
  csGrad.addColorStop(0.45, 'rgba(10, 22, 48, 0.28)');
  csGrad.addColorStop(0.8, 'rgba(12, 26, 54, 0.07)');
  csGrad.addColorStop(1.0, 'rgba(12, 26, 54, 0.0)');
  csCtx.fillStyle = csGrad;
  csCtx.fillRect(0, 0, 256, 256);
  const contactShadow = track(new THREE.CanvasTexture(csCanvas), true);

  return {
    glow,
    starburst,
    snowflake,
    candyCane,
    snowBump,
    velvetBump,
    giftPatternCrimson,
    giftPatternChampagne,
    giftPatternRose,
    contactShadow,
    dispose: () => {
      for (const tex of created) tex.dispose();
    },
  };
}
