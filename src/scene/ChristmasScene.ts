import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createProceduralTextures } from './textures';
import { createHeroGiftBox } from './giftBox';
import { createChristmasTree } from './christmasTree';
import { createSpiralStars } from './effects';
import { RomanticAudioEngine } from './audio';
import { easeOutCubic, type ExperiencePhase } from './constants';

export interface SceneCallbacks {
  onPhaseChange: (phase: ExperiencePhase) => void;
  onAudioChange: (playing: boolean) => void;
  onTreeGlowChange: (glow: number) => void;
  onFireworkTap: (clientX: number, clientY: number) => void;
  onTwinFireworks: () => void;
  onSceneReady?: () => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

/**
 * Transparent 3D foreground stage rendering ONLY the rotatable luxury gift box,
 * ascending spiral starlights, and layered glowing particle-light Christmas tree.
 * The sky, Aurora Australis, rolling soft snow hills, meteors, and fireworks live
 * serenely in the painterly 2D Backdrop2D canvas behind it.
 */
export class ChristmasSceneController {
  private readonly container: HTMLElement;
  private readonly callbacks: SceneCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly stageGroup: THREE.Group;

  private readonly textures;
  private readonly giftBox;
  private readonly christmasTree;
  private readonly spiralStars;
  private readonly audio = new RomanticAudioEngine();

  private readonly bigStarLight: THREE.PointLight;
  private readonly treeWarmLight: THREE.PointLight;
  private readonly treeTopLight: THREE.PointLight;

  private phase: ExperiencePhase = 'intro';
  private phaseElapsed = 0;
  private totalTime = 0;
  private lastTimestamp = 0;
  private frameId = 0;
  private disposed = false;
  private paused = document.hidden;

  // Smooth direct camera framing locked so y = 0 always lands at 82.5% screen height (on the 2D snow cushion)
  private camGoalDist = 24;
  private camGoalYTarget = 6.2;
  private camCurDist = 24;
  private camCurYTarget = 6.2;

  // Drag-to-spin state (ONLY rotates the 3D tree/gift!)
  private isDragging = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private pointerDownTime = 0;
  private spinVelocity = 0;
  private spinAngle = 0;
  private autoRotateSpeed = 0.14;

  // Reusable math helpers
  private readonly tmpVec = new THREE.Vector3();
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();

  private readonly OPEN_DURATION = 1.6;
  private readonly SPIRAL_DURATION = 4.6;
  private readonly FORM_DURATION = 1.35;

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    // 1. Transparent WebGL Renderer — lets the 2D Aurora & soft snow hills shine cleanly behind
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      premultipliedAlpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.98;
    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;
    const initDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, initW < 768 ? 1.5 : 2);
    this.renderer.setPixelRatio(initDpr);
    this.renderer.shadowMap.enabled = false;
    this.renderer.setSize(initW, initH);
    container.appendChild(this.renderer.domElement);

    // 2. Scene (transparent — NO background, NO fog so alpha stays 100% pure!)
    this.scene = new THREE.Scene();

    // 3. Subtle studio reflections so metallic baubles, ribbons, and crown star sparkle jewel-bright
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.58;
    pmrem.dispose();

    // 4. Perspective camera mathematically aligned with the 2D snow cushion (82.5% viewport height)
    const w = container.clientWidth || window.innerWidth;
    const h = Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 140);
    this.updateCameraGoals(this.phase, true);

    // 5. Focused lighting rig strictly for the 3D Gift Box & Tree Ornaments
    const hemiLight = new THREE.HemisphereLight(0x8ec4eb, 0x261a24, 0.46);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe2b5, 0.92);
    keyLight.position.set(-8, 16, 14);
    this.scene.add(keyLight);

    const auroraRim = new THREE.DirectionalLight(0x5ae8c0, 0.72);
    auroraRim.position.set(10, 12, -16);
    this.scene.add(auroraRim);

    const roseFill = new THREE.DirectionalLight(0xf0a2be, 0.28);
    roseFill.position.set(12, 6, 10);
    this.scene.add(roseFill);

    this.bigStarLight = new THREE.PointLight(0xffe3a3, 0, 14, 1.6);
    this.scene.add(this.bigStarLight);

    this.treeWarmLight = new THREE.PointLight(0xffc970, 1.2, 16, 1.6);
    this.treeWarmLight.position.set(0, 4.6, 2.2);
    this.scene.add(this.treeWarmLight);

    this.treeTopLight = new THREE.PointLight(0xffe8b5, 0, 14, 1.6);
    this.treeTopLight.position.set(0, 12.4, 1.0);
    this.scene.add(this.treeTopLight);

    // 6. Rotatable foreground stage group (holds gift box, spiral starlight, and particle tree)
    this.stageGroup = new THREE.Group();
    this.scene.add(this.stageGroup);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.giftBox = createHeroGiftBox(this.textures);
    this.christmasTree = createChristmasTree(this.textures);
    this.spiralStars = createSpiralStars(this.textures);

    this.stageGroup.add(this.christmasTree.group);
    this.stageGroup.add(this.giftBox.group);
    this.stageGroup.add(this.spiralStars.group);

    this.christmasTree.update(0, 0, 0);
    this.spiralStars.update(0, 0, 1);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.renderer.render(this.scene, this.camera);
    this.callbacks.onSceneReady?.();

    this.bindEvents();
    this.lastTimestamp = performance.now();
    if (!this.paused) {
      this.tick(this.lastTimestamp);
    }
  }

  /**
   * Computes camera distance & targetY so world y=0 ALWAYS projects cleanly onto
   * the 2D snow cushion at ~82.5% from the top of the screen (ndc.y = -0.65),
   * regardless of mobile portrait or desktop landscape aspect ratio!
   */
  private updateCameraGoals(phase: ExperiencePhase, immediate = false): void {
    const aspect = Math.max(0.35, this.camera.aspect);
    const tanHalfFov = Math.tan(THREE.MathUtils.degToRad(44 / 2)); // ~0.404

    if (phase === 'intro' || phase === 'opening') {
      // Intimate framing on the velvet gift box sitting right on the soft snow cushion
      const neededWidthDist = 3.8 / (tanHalfFov * aspect);
      const dist = Math.max(9.2, Math.min(18.0, neededWidthDist));
      this.camGoalDist = dist;
      this.camGoalYTarget = dist * tanHalfFov * 0.65;
    } else {
      // Full glowing particle Christmas tree + gifts + crown star framed beneath the aurora
      const neededHeightDist = 12.2 / (tanHalfFov * 1.25); // ~24.2
      const neededWidthDist = 5.4 / (tanHalfFov * aspect);
      const dist = Math.max(neededHeightDist, neededWidthDist);
      this.camGoalDist = dist;
      this.camGoalYTarget = dist * tanHalfFov * 0.65;
    }

    if (immediate) {
      this.camCurDist = this.camGoalDist;
      this.camCurYTarget = this.camGoalYTarget;
      this.applyCameraTransform();
    }
  }

  private applyCameraTransform(): void {
    // Gentle elevated viewing angle (~6 deg) so the circular stardust rings & gift ring look softly elliptical
    const elevation = this.camCurDist * 0.11;
    this.camera.position.set(0, this.camCurYTarget + elevation, this.camCurDist);
    this.camera.lookAt(0, this.camCurYTarget, 0);
  }

  public openGift(): void {
    if (this.phase !== 'intro') return;
    const started = this.audio.enableAndStartMusic();
    this.callbacks.onAudioChange(started);
    this.audio.playBoxOpen();

    this.phase = 'opening';
    this.phaseElapsed = 0;
    this.callbacks.onPhaseChange('opening');
    this.updateCameraGoals('ready', false);
  }

  public replayFromGift(): void {
    this.phase = 'intro';
    this.phaseElapsed = 0;
    this.spinVelocity = 0;
    this.giftBox.reset();
    this.christmasTree.update(this.totalTime, 0, 0);
    this.spiralStars.update(0, this.totalTime, 1);
    this.bigStarLight.intensity = 0;
    this.treeTopLight.intensity = 0;
    this.treeWarmLight.intensity = 1.2;
    this.callbacks.onPhaseChange('intro');
    this.callbacks.onTreeGlowChange(0.06);
    this.updateCameraGoals('intro', false);
  }

  public toggleMute(): boolean {
    const nextEnabled = !this.audio.getEnabled();
    this.audio.setMuted(!nextEnabled);
    this.callbacks.onAudioChange(nextEnabled);
    return nextEnabled;
  }

  public playFireworkSound(distanceScale = 0.85): void {
    this.audio.playFireworkBurst(distanceScale);
  }

  private readonly onResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, w < 768 ? 1.5 : 2);
    this.renderer.setPixelRatio(dpr);
    this.christmasTree.setPixelRatio(dpr);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.updateCameraGoals(this.phase, false);
  };

  private readonly onPointerDown = (e: PointerEvent) => {
    this.isDragging = true;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastPointerX = e.clientX;
    this.pointerDownTime = performance.now();
  };

  private readonly onPointerMove = (e: PointerEvent) => {
    if (!this.isDragging) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    // Spin ONLY the 3D tree/gift around its vertical axis!
    this.spinVelocity = dx * 0.0085;
    this.spinAngle += this.spinVelocity;
  };

  private readonly onPointerUp = (e: PointerEvent) => {
    if (!this.isDragging) return;
    this.isDragging = false;
    const moved = Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY);
    const dt = performance.now() - this.pointerDownTime;
    if (moved > 10 || dt > 460) return; // drag rotated the tree — don't trigger tap action

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);

    if (this.phase === 'intro') {
      const hits = this.raycaster.intersectObject(this.giftBox.hitTarget, false);
      if (hits.length > 0 || Math.hypot(this.pointerNdc.x, this.pointerNdc.y + 0.45) < 0.72) {
        this.openGift();
      }
      return;
    }

    // Clicking/tapping anywhere triggers a delicate romantic 2D firework on the night sky!
    this.callbacks.onFireworkTap(e.clientX, e.clientY);
  };

  private readonly onContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onContextLost?.();
  };

  private readonly onContextRestored = () => {
    this.callbacks.onContextRestored?.();
  };

  private readonly onVisibilityChange = () => {
    this.paused = document.hidden;
    if (this.paused) {
      cancelAnimationFrame(this.frameId);
      window.clearTimeout(this.frameId);
      this.frameId = 0;
    } else if (!this.disposed && this.frameId === 0) {
      this.lastTimestamp = performance.now();
      this.tick(this.lastTimestamp);
    }
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private readonly tick = (now: number) => {
    if (this.disposed || this.paused) {
      this.frameId = 0;
      return;
    }
    const rawDt = (now - this.lastTimestamp) * 0.001;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.totalTime += dt;
    this.phaseElapsed += dt;

    // Gentle inertial spin damping + serene slow idle rotation of the 3D tree
    if (!this.isDragging) {
      this.spinVelocity *= Math.exp(-3.6 * dt);
      const targetAuto = this.phase === 'intro' ? 0.1 : this.autoRotateSpeed;
      this.spinAngle += this.spinVelocity + targetAuto * dt;
    }
    this.stageGroup.rotation.y = this.spinAngle;

    // Smooth camera framing glide between intro gift box and full particle tree
    this.camCurDist = THREE.MathUtils.damp(this.camCurDist, this.camGoalDist, 2.2, dt);
    this.camCurYTarget = THREE.MathUtils.damp(this.camCurYTarget, this.camGoalYTarget, 2.2, dt);
    this.applyCameraTransform();

    let glow = 0.06;

    if (this.phase === 'intro') {
      this.giftBox.setIdleTime(this.totalTime);
      this.treeWarmLight.intensity = 1.15 + Math.sin(this.totalTime * 1.8) * 0.14;
      glow = 0.08;
    } else if (this.phase === 'opening') {
      const p = Math.min(1, this.phaseElapsed / this.OPEN_DURATION);
      this.giftBox.setOpenProgress(p, this.totalTime);
      this.treeWarmLight.intensity = 1.2 + Math.sin(Math.min(1, p * 1.2) * Math.PI) * 2.0;
      glow = 0.12 + p * 0.28;

      if (p >= 1) {
        this.phase = 'spiral';
        this.phaseElapsed = 0;
        this.callbacks.onPhaseChange('spiral');
        this.audio.playSpiralSparkle();
      }
    } else if (this.phase === 'spiral') {
      const p = Math.min(1, this.phaseElapsed / this.SPIRAL_DURATION);
      const treeReveal = THREE.MathUtils.clamp((p - 0.06) / 0.88, 0, 1);
      this.spiralStars.update(p, this.totalTime, 0);
      this.christmasTree.update(this.totalTime, treeReveal, 0);

      this.spiralStars.getBigStarPosition(this.tmpVec);
      this.bigStarLight.position.copy(this.tmpVec);
      this.bigStarLight.intensity = 2.6;
      this.treeWarmLight.intensity = 1.4 + treeReveal * 1.8;
      glow = 0.28 + treeReveal * 0.52;

      if (p >= 1) {
        this.phase = 'forming';
        this.phaseElapsed = 0;
        this.callbacks.onPhaseChange('forming');
        this.audio.playTreeIgnite();
        this.callbacks.onTwinFireworks();
      }
    } else if (this.phase === 'forming') {
      const p = Math.min(1, this.phaseElapsed / this.FORM_DURATION);
      const ignite = easeOutCubic(p);
      this.spiralStars.update(1, this.totalTime, ignite);
      this.christmasTree.update(this.totalTime, 1, ignite);
      this.bigStarLight.intensity = (1 - ignite) * 2.6;
      this.treeTopLight.intensity = ignite * 2.6;
      this.treeWarmLight.intensity = 2.8 + Math.sin(this.totalTime * 1.8) * 0.2;
      glow = 0.8 + ignite * 0.2;

      if (p >= 1) {
        this.phase = 'ready';
        this.phaseElapsed = 0;
        this.callbacks.onPhaseChange('ready');
      }
    } else {
      this.christmasTree.update(this.totalTime, 1, 1);
      this.treeTopLight.intensity = 2.5 + Math.sin(this.totalTime * 2.1) * 0.25;
      this.treeWarmLight.intensity = 2.7 + Math.sin(this.totalTime * 1.6) * 0.2;
      glow = 1.0;
    }

    this.callbacks.onTreeGlowChange(glow);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);

    this.audio.dispose();
    this.giftBox.dispose();
    this.christmasTree.dispose();
    this.spiralStars.dispose();
    this.textures.dispose();
    this.renderer.dispose();

    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
