import { useEffect, useRef, useState } from 'react';
import { Gift, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { Backdrop2D, type Backdrop2DHandle } from './scene/Backdrop2D';
import { ChristmasSceneController } from './scene/ChristmasScene';
import type { ExperiencePhase } from './scene/constants';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<Backdrop2DHandle | null>(null);
  const controllerRef = useRef<ChristmasSceneController | null>(null);

  const [phase, setPhase] = useState<ExperiencePhase>('intro');
  const [audioOn, setAudioOn] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [bgReady, setBgReady] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showLoader, setShowLoader] = useState(true);
  const mountedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const controller = new ChristmasSceneController(container, {
      onPhaseChange: (nextPhase) => setPhase(nextPhase),
      onAudioChange: (playing) => setAudioOn(playing),
      onTreeGlowChange: (glow) => backdropRef.current?.setTreeGlow(glow),
      onFireworkTap: (clientX, clientY) => {
        backdropRef.current?.spawnFirework(clientX, clientY, false);
      },
      onTwinFireworks: () => {
        backdropRef.current?.spawnTwinCelebration();
      },
      onSceneReady: () => setSceneReady(true),
      onContextLost: () => setContextLost(true),
      onContextRestored: () => setContextLost(false),
    });
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  // Dismiss loader smoothly once both background & 3D stage are ready (with serene minimum display)
  useEffect(() => {
    if (!bgReady || !sceneReady) return;
    const elapsed = Date.now() - mountedAtRef.current;
    const delay = Math.max(0, 750 - elapsed);
    const id = window.setTimeout(() => {
      setIsLoading(false);
    }, delay);
    return () => window.clearTimeout(id);
  }, [bgReady, sceneReady]);

  // Safety fallback so flaky networks never trap the user on the loading screen
  useEffect(() => {
    const fallback = window.setTimeout(() => {
      setIsLoading(false);
    }, 3500);
    return () => window.clearTimeout(fallback);
  }, []);

  // Unmount loading overlay after fade-out completes
  useEffect(() => {
    if (isLoading) return;
    const removeId = window.setTimeout(() => {
      setShowLoader(false);
    }, 750);
    return () => window.clearTimeout(removeId);
  }, [isLoading]);

  const handleToggleAudio = () => {
    controllerRef.current?.toggleMute();
  };

  const handleFireworks = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    backdropRef.current?.spawnFirework(w * (0.25 + Math.random() * 0.5), h * (0.2 + Math.random() * 0.16), false);
    window.setTimeout(() => {
      backdropRef.current?.spawnFirework(w * (0.18 + Math.random() * 0.64), h * (0.18 + Math.random() * 0.22), false);
    }, 220);
  };

  const handleReplay = () => {
    controllerRef.current?.replayFromGift();
  };

  const handleOpenGift = () => {
    controllerRef.current?.openGift();
  };

  const handleBackdropBurst = (distanceScale: number) => {
    controllerRef.current?.playFireworkSound(distanceScale);
  };

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#02050f]">
      {/* Layer 1: Painterly 2D Aurora, Rolling Soft Snow Hills, Meteors & Fireworks */}
      <Backdrop2D
        ref={backdropRef}
        onFireworkBurst={handleBackdropBurst}
        onBgReady={() => setBgReady(true)}
      />

      {/* Layer 2: Transparent 3D Stage (ONLY the rotatable Gift Box & Particle Christmas Tree) */}
      <div
        ref={mountRef}
        className="absolute inset-0 z-10 h-full w-full touch-none cursor-grab active:cursor-grabbing"
        aria-label="可拖拽旋转的光点粒子圣诞树"
      />

      {/* Layer 3: Top-Left Artistic Blessing Calligraphic Text (Unboxed, zero occlusion) */}
      <div
        className={`pointer-events-none absolute top-0 left-0 z-20 max-w-[74vw] transition-opacity duration-700 ease-out sm:max-w-md ${
          isLoading ? 'opacity-0' : 'opacity-100'
        }`}
        style={{
          paddingTop: 'max(1.25rem, env(safe-area-inset-top))',
          paddingLeft: 'max(1.25rem, env(safe-area-inset-left))',
        }}
      >
        <p
          className="text-[clamp(1.9rem,5vw,3.15rem)] leading-none text-[#ffe8bd]"
          style={{
            fontFamily: "'Great Vibes', cursive",
            textShadow: '0 2px 18px rgba(255, 212, 130, 0.38), 0 1px 4px rgba(2, 6, 18, 0.72)',
          }}
        >
          Merry Christmas
        </p>
        <p
          className="mt-1.5 text-[clamp(1.05rem,2.6vw,1.38rem)] tracking-[0.12em] text-[#f5efe6]/92"
          style={{
            fontFamily: "'Ma Shan Zheng', cursive",
            textShadow: '0 2px 14px rgba(6, 16, 36, 0.85), 0 0 22px rgba(120, 232, 206, 0.25)',
          }}
        >
          愿你冬夜有暖，星光常伴
        </p>
      </div>

      {/* Minimal Intro Prompt Beneath Gift Box */}
      {phase === 'intro' && (
        <div
          className={`pointer-events-none absolute inset-x-0 z-20 flex justify-center transition-opacity duration-700 ease-out ${
            isLoading ? 'opacity-0' : 'opacity-100'
          }`}
          style={{ bottom: 'max(2.1rem, calc(env(safe-area-inset-bottom) + 1.5rem))' }}
        >
          <button
            type="button"
            onClick={handleOpenGift}
            disabled={isLoading}
            className="pointer-events-auto cursor-pointer rounded-full border border-[#ffe4b5]/32 bg-[#071124]/60 px-6 py-2.5 text-sm tracking-[0.14em] text-[#fff1d4] transition-opacity duration-300 hover:border-[#ffe4b5]/65 hover:bg-[#0d1c38]/75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd98f] whitespace-nowrap"
          >
            轻点拆开圣诞礼盒
          </button>
        </div>
      )}

      {/* Minimal Corner Action Controls (zero viewport clutter) */}
      <div
        className={`pointer-events-auto fixed right-0 bottom-0 z-30 flex items-center gap-2.5 transition-opacity duration-700 ease-out ${
          isLoading ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
        style={{
          paddingRight: 'max(1rem, env(safe-area-inset-right))',
          paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
        }}
      >
        {phase === 'ready' && (
          <>
            <button
              type="button"
              onClick={handleFireworks}
              title="放烟花"
              aria-label="放烟花"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-[#071124]/68 text-[#ffe6b8] transition-colors duration-200 hover:border-[#ffd98f]/55 hover:bg-[#10203e]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd98f]"
            >
              <Sparkles className="h-[18px] w-[18px]" strokeWidth={1.7} />
            </button>
            <button
              type="button"
              onClick={handleReplay}
              title="重看礼盒"
              aria-label="重看礼盒"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-[#071124]/68 text-[#f4ede2] transition-colors duration-200 hover:border-[#ffd98f]/55 hover:bg-[#10203e]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd98f]"
            >
              <Gift className="h-[18px] w-[18px]" strokeWidth={1.7} />
            </button>
          </>
        )}
        <button
          type="button"
          onClick={handleToggleAudio}
          title={audioOn ? '关闭音乐' : '开启音乐'}
          aria-label={audioOn ? '关闭音乐' : '开启音乐'}
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/18 bg-[#071124]/68 text-[#f4ede2] transition-colors duration-200 hover:border-[#ffd98f]/55 hover:bg-[#10203e]/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd98f]"
        >
          {audioOn ? (
            <Volume2 className="h-[18px] w-[18px] text-[#ffe6b8]" strokeWidth={1.7} />
          ) : (
            <VolumeX className="h-[18px] w-[18px]" strokeWidth={1.7} />
          )}
        </button>
      </div>

      {/* Serene Polar-Night Loading Curtain */}
      {showLoader && (
        <div
          role="status"
          aria-live="polite"
          aria-label="正在准备冬夜圣诞惊喜"
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center transition-opacity duration-700 ease-out ${
            isLoading ? 'opacity-100' : 'pointer-events-none opacity-0'
          }`}
          style={{
            background:
              'radial-gradient(ellipse 68% 54% at 50% 46%, rgba(255, 208, 130, 0.11) 0%, rgba(16, 40, 66, 0.28) 42%, rgba(3, 7, 20, 0) 74%), linear-gradient(180deg, #030714 0%, #091326 42%, #102036 62%, #050b18 100%)',
          }}
        >
          {/* Delicate 4-point star emblem with gentle orbital hairline */}
          <div className="relative mb-7 flex h-20 w-20 items-center justify-center">
            <div
              className="animate-ring-drift absolute inset-0 rounded-full border border-[#ffe4b5]/18"
              style={{
                borderTopColor: 'rgba(255, 228, 181, 0.62)',
                borderRightColor: 'rgba(110, 245, 214, 0.22)',
              }}
            />
            <div
              className="absolute inset-2 rounded-full"
              style={{
                background: 'radial-gradient(circle, rgba(255, 220, 146, 0.22) 0%, rgba(255, 220, 146, 0) 72%)',
              }}
            />
            <svg
              viewBox="0 0 64 64"
              className="animate-star-breathe relative h-10 w-10 text-[#ffe6b4]"
              fill="currentColor"
              style={{ filter: 'drop-shadow(0 0 12px rgba(255, 212, 130, 0.65))' }}
              aria-hidden="true"
            >
              <path d="M32 4C33.4 20.4 43.6 30.6 60 32C43.6 33.4 33.4 43.6 32 60C30.6 43.6 20.4 33.4 4 32C20.4 30.6 30.6 20.4 32 4Z" />
              <circle cx="32" cy="32" r="3.6" fill="#fffaf0" />
            </svg>
          </div>

          <p
            className="text-[clamp(1.85rem,5vw,2.5rem)] leading-none text-[#ffe8bd]"
            style={{
              fontFamily: "'Great Vibes', cursive",
              textShadow: '0 2px 18px rgba(255, 212, 130, 0.34)',
            }}
          >
            Merry Christmas
          </p>

          <p
            className="mt-3.5 flex items-center justify-center gap-1 text-[clamp(0.98rem,2.6vw,1.12rem)] tracking-[0.18em] text-[#f5efe6]/92"
            style={{
              textShadow: '0 2px 12px rgba(4, 10, 24, 0.85)',
            }}
          >
            <span>正在为你点亮冬夜星光</span>
            <span className="inline-flex items-center gap-1 pl-0.5" aria-hidden="true">
              <span
                className="animate-dot-pulse inline-block h-1 w-1 rounded-full bg-[#ffe6b4]"
                style={{ animationDelay: '0ms' }}
              />
              <span
                className="animate-dot-pulse inline-block h-1 w-1 rounded-full bg-[#ffe6b4]"
                style={{ animationDelay: '220ms' }}
              />
              <span
                className="animate-dot-pulse inline-block h-1 w-1 rounded-full bg-[#ffe6b4]"
                style={{ animationDelay: '440ms' }}
              />
            </span>
          </p>

          {/* Whisper-thin shimmering champagne-gold hairline */}
          <div className="relative mt-5 h-px w-36 overflow-hidden rounded-full bg-[#ffe4b5]/16">
            <div
              className="animate-shimmer-sweep h-full w-1/2 rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, rgba(255,228,181,0) 0%, rgba(255,232,189,0.88) 50%, rgba(110,245,214,0.4) 85%, rgba(255,228,181,0) 100%)',
              }}
            />
          </div>

          <p className="mt-3.5 text-xs tracking-[0.16em] text-[#cbd7e8]/62">
            稍候片刻，一份冬日小惊喜即将开启
          </p>
        </div>
      )}

      {/* Graceful WebGL Context Loss Fallback */}
      {contextLost && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-[#040814]/85 px-6 text-center">
          <p className="text-sm tracking-wider text-[#f4ede2]/85">
            星光正在重新点亮，请稍候片刻
          </p>
        </div>
      )}
    </div>
  );
}
