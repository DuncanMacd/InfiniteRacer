import { useCallback, useEffect, useRef, useState } from 'react';
import { Gamepad2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { Overlays } from './components/Overlays';
import { TouchControls } from './components/TouchControls';
import { RetroAudioEngine } from './game/audio';
import { RacingEngine } from './game/engine';
import { RetroRoadRenderer } from './game/renderer';
import { GAME_CONSTANTS, HudSnapshot, InputState } from './game/types';

function detectInitialTouch(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<RacingEngine | null>(null);
  const rendererRef = useRef<RetroRoadRenderer | null>(null);
  const audioRef = useRef<RetroAudioEngine | null>(null);

  // Separate keyboard & touch input states merged cleanly every frame so releasing one never stomps the other
  const keyInputRef = useRef<InputState>({
    left: false,
    right: false,
    accelerate: false,
    brake: false,
  });
  const touchInputRef = useRef<InputState>({
    left: false,
    right: false,
    accelerate: false,
    brake: false,
  });

  const [hud, setHud] = useState<HudSnapshot>({
    gameState: 'TITLE_MENU',
    score: 0,
    topScore: GAME_CONSTANTS.DEFAULT_TOP_SCORE,
    bestGates: 0,
    overtakes: 0,
    bestOvertakes: 0,
    timeRemaining: GAME_CONSTANTS.INITIAL_TIME_SECONDS,
    elapsedSeconds: 0,
    speedMph: 0,
    gateNumber: 1,
    distanceMiles: 0,
    distanceToNextGateMeters: 4000,
    isOffTrack: false,
    isNewRecord: false,
    countdownStep: 0,
    gateBannerText: null,
    gateBannerSubtext: null,
    gateBannerAlpha: 0,
    upcomingCurve: null,
  });

  const [isMuted, setIsMuted] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState<boolean>(detectInitialTouch);
  const [isCompactLandscape, setIsCompactLandscape] = useState(false);

  const unlockAudio = useCallback(() => {
    audioRef.current?.unlock();
  }, []);

  const handleStart = useCallback(() => {
    unlockAudio();
    engineRef.current?.startRace();
  }, [unlockAudio]);

  const handleTogglePause = useCallback(() => {
    unlockAudio();
    engineRef.current?.togglePause();
  }, [unlockAudio]);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.resetToTitle();
  }, []);

  const handleToggleMute = useCallback(() => {
    unlockAudio();
    const audio = audioRef.current;
    if (!audio) return;
    const nextMuted = audio.toggleMute();
    setIsMuted(nextMuted);
  }, [unlockAudio]);

  const handleTouchControlChange = useCallback(
    (key: keyof InputState, pressed: boolean) => {
      touchInputRef.current[key] = pressed;
    },
    []
  );

  // Track compact landscape viewport (e.g. phone turned sideways) so touch pads overlay cleanly without cramping canvas
  useEffect(() => {
    const checkViewport = () => {
      const compact = window.innerHeight < 520 && window.innerWidth > window.innerHeight;
      setIsCompactLandscape(compact);
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    window.addEventListener('orientationchange', checkViewport);
    return () => {
      window.removeEventListener('resize', checkViewport);
      window.removeEventListener('orientationchange', checkViewport);
    };
  }, []);

  // Initialize racing engine, renderer, audio synth & requestAnimationFrame loop
  useEffect(() => {
    const audio = new RetroAudioEngine();
    audioRef.current = audio;

    const renderer = new RetroRoadRenderer();
    rendererRef.current = renderer;

    const engine = new RacingEngine({
      onHudChange: (snapshot) => setHud(snapshot),
      onCountdownBeep: (step) => audio.playCountdownBeep(step),
      onGatePassed: () => audio.playGateFanfare(),
      onLowTimeTick: () => audio.playLowTimeTick(),
      onOvertake: (gained) => audio.playOvertakeBeep(gained),
      onCrash: () => audio.playCrashSound(),
      onGameOver: () => audio.playGameOverJingle(),
    });
    engineRef.current = engine;
    setHud(engine.getHudSnapshot());

    let rafId = 0;
    let lastTimestamp = performance.now();
    const ctx = canvasRef.current?.getContext('2d', { alpha: false }) ?? null;

    const frame = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - lastTimestamp) / 1000));
      lastTimestamp = now;

      const combinedInput: InputState = {
        left: keyInputRef.current.left || touchInputRef.current.left,
        right: keyInputRef.current.right || touchInputRef.current.right,
        accelerate:
          keyInputRef.current.accelerate || touchInputRef.current.accelerate,
        brake: keyInputRef.current.brake || touchInputRef.current.brake,
      };

      // Smooth per-frame simulation (split large spikes into 2 sub-steps) to prevent 60Hz 0-step/2-step jitter
      if (rawDt > 0.025) {
        const halfDt = rawDt * 0.5;
        engine.step(halfDt, combinedInput);
        engine.step(halfDt, combinedInput);
      } else if (rawDt > 0) {
        engine.step(rawDt, combinedInput);
      }

      audio.update(engine.getTelemetry());

      const renderCtx =
        ctx ?? canvasRef.current?.getContext('2d', { alpha: false }) ?? null;
      if (renderCtx) {
        renderer.render(renderCtx, engine.track, engine.getRenderState());
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      audio.dispose();
    };
  }, []);

  // PC Keyboard bindings & focus-loss safety reset
  useEffect(() => {
    const clearAllInputs = () => {
      keyInputRef.current = {
        left: false,
        right: false,
        accelerate: false,
        brake: false,
      };
      touchInputRef.current = {
        left: false,
        right: false,
        accelerate: false,
        brake: false,
      };
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;

      if (
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'Space'
      ) {
        e.preventDefault();
      }

      audioRef.current?.unlock();

      if (code === 'ArrowLeft' || code === 'KeyA') keyInputRef.current.left = true;
      if (code === 'ArrowRight' || code === 'KeyD') keyInputRef.current.right = true;
      if (code === 'ArrowUp' || code === 'KeyW') keyInputRef.current.accelerate = true;
      if (code === 'ArrowDown' || code === 'KeyS') keyInputRef.current.brake = true;

      if (!e.repeat) {
        if (code === 'KeyP' || code === 'Escape') {
          const st = engineRef.current?.getGameState();
          if (st === 'PLAYING' || st === 'PAUSED') {
            engineRef.current?.togglePause();
          }
        } else if (code === 'KeyM') {
          const nextMuted = audioRef.current?.toggleMute();
          if (typeof nextMuted === 'boolean') setIsMuted(nextMuted);
        } else if (code === 'Enter' || code === 'Space') {
          const st = engineRef.current?.getGameState();
          if (st === 'TITLE_MENU' || st === 'GAME_OVER') {
            engineRef.current?.startRace();
          } else if (st === 'PAUSED') {
            engineRef.current?.togglePause();
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'ArrowLeft' || code === 'KeyA') keyInputRef.current.left = false;
      if (code === 'ArrowRight' || code === 'KeyD') keyInputRef.current.right = false;
      if (code === 'ArrowUp' || code === 'KeyW') keyInputRef.current.accelerate = false;
      if (code === 'ArrowDown' || code === 'KeyS') keyInputRef.current.brake = false;
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        clearAllInputs();
        if (engineRef.current?.getGameState() === 'PLAYING') {
          engineRef.current.togglePause();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearAllInputs);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAllInputs);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const canPause =
    hud.gameState === 'PLAYING' || hud.gameState === 'PAUSED';

  return (
    <div className="flex h-[100dvh] w-full flex-col bg-[#0F1117] text-white overflow-hidden">
      {/* Slim Arcade Header Bar */}
      <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-[#222836] bg-[#141822] px-4 sm:px-6">
        <span className="font-arcade text-xs sm:text-sm tracking-tight text-[#FFE600] whitespace-nowrap shrink-0">
          INFINITE RACER
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowTouchControls((prev) => !prev)}
            aria-pressed={showTouchControls}
            aria-label={
              showTouchControls
                ? 'Hide on-screen touch controls'
                : 'Show on-screen touch controls'
            }
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 font-ui text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFE600] ${
              showTouchControls
                ? 'border-[#FFE600]/60 bg-[#FFE600]/15 text-[#FFE600]'
                : 'border-[#2A3142] bg-[#1A202E] text-slate-300 hover:text-white'
            }`}
          >
            <Gamepad2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Touch Pad</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#2A3142] bg-[#1A202E] px-2.5 font-ui text-xs font-semibold text-slate-200 transition-colors hover:text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFE600]"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 text-[#FF8A9B]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#6BFF4E]" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Sound'}</span>
          </button>

          {canPause && (
            <button
              type="button"
              onClick={handleTogglePause}
              aria-label={hud.gameState === 'PAUSED' ? 'Resume race' : 'Pause race'}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#2A3142] bg-[#1A202E] px-3 font-ui text-xs font-semibold text-white transition-colors hover:bg-[#252D40] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFE600]"
            >
              {hud.gameState === 'PAUSED' ? (
                <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              ) : (
                <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              )}
              <span>{hud.gameState === 'PAUSED' ? 'Resume' : 'Pause'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Viewport Stage */}
      <main className="relative flex min-h-0 flex-1 flex-col items-center justify-center px-2 py-2 sm:px-6 sm:py-4">
        <div className="relative flex h-full w-full max-w-[1160px] items-center justify-center">
          <div
            className={`relative aspect-[3/2] max-h-full max-w-full overflow-hidden rounded-lg border-2 border-[#2A3142] bg-[#246BFF] shadow-[0_18px_50px_rgba(0,0,0,0.65)] ${
              !showTouchControls
                ? 'w-[min(100%,calc((100dvh-108px)*1.5))]'
                : isCompactLandscape
                ? 'w-[min(100%,calc((100dvh-64px)*1.5))]'
                : 'w-[min(100%,calc((100dvh-176px)*1.5))]'
            }`}
          >
            <canvas
              ref={canvasRef}
              width={GAME_CONSTANTS.CANVAS_WIDTH}
              height={GAME_CONSTANTS.CANVAS_HEIGHT}
              className="pixel-canvas block h-full w-full"
            />

            <Overlays
              hud={hud}
              onStart={handleStart}
              onResume={handleTogglePause}
              onRestart={handleStart}
              onReturnTitle={handleReturnTitle}
            />
          </div>
        </div>
      </main>

      {/* Bottom Controls Zone: Multi-touch Arcade Pads on Mobile/Touch OR Clean Desktop Key Legend */}
      {showTouchControls ? (
        <TouchControls
          onControlChange={handleTouchControlChange}
          onAnyInteraction={unlockAudio}
          overlayMode={isCompactLandscape}
        />
      ) : (
        <footer className="hidden sm:flex h-9 shrink-0 items-center justify-center gap-3 border-t border-[#1D2230] bg-[#12151E] px-4 font-ui text-xs text-slate-400">
          <span>← → / A D Steer</span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>↑ / W Accelerate</span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>↓ / S Brake</span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>P Pause</span>
          <span aria-hidden="true" className="text-slate-600">
            ·
          </span>
          <span>M Mute</span>
        </footer>
      )}
    </div>
  );
}
