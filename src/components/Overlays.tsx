import React from 'react';
import { HudSnapshot } from '../game/types';

interface OverlaysProps {
  hud: HudSnapshot;
  onStart: () => void;
  onResume: () => void;
  onRestart: () => void;
  onReturnTitle: () => void;
}

export const Overlays: React.FC<OverlaysProps> = ({
  hud,
  onStart,
  onResume,
  onRestart,
  onReturnTitle,
}) => {
  if (hud.gameState === 'PLAYING' || hud.gameState === 'COUNTDOWN') {
    return null;
  }

  if (hud.gameState === 'TITLE_MENU') {
    return (
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#0F1117]/65 px-4 text-center backdrop-blur-[1px]">
        <div className="w-full max-w-md rounded-xl border border-[#2A3142] bg-[#0F1117]/92 px-6 py-6 sm:px-8 sm:py-7 shadow-2xl">
          <p className="font-ui text-xs font-semibold tracking-[0.2em] text-[#FF8A9B]">
            RETRO ARCADE CIRCUIT
          </p>
          <h1 className="mt-2 font-arcade text-xl sm:text-2xl leading-relaxed text-[#FFE600] [text-wrap:balance]">
            INFINITE RACER
          </h1>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 font-ui text-sm text-slate-300">
            <span>Top {hud.topScore.toLocaleString()}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>
              Best {hud.bestGates} {hud.bestGates === 1 ? 'Gate' : 'Gates'}
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>Best {hud.bestOvertakes} Passed</span>
          </div>

          <p className="mt-4 font-ui text-sm leading-relaxed text-slate-300">
            Dodge cruising traffic, carve sharp bends, and reach each 90-second
            Time Gate without crashing.
          </p>

          <button
            type="button"
            onClick={onStart}
            className="mt-6 w-full cursor-pointer rounded-lg bg-[#E11D1D] px-6 py-3.5 font-arcade text-xs sm:text-sm text-white transition-colors duration-150 hover:bg-[#EF4444] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFE600] whitespace-nowrap"
          >
            START RACE
          </button>

          <div className="mt-4 hidden sm:flex items-center justify-center gap-2 font-ui text-xs text-slate-400">
            <span>Arrows / WASD to Drive</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>P to Pause</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span>M to Mute</span>
          </div>
        </div>
      </div>
    );
  }

  if (hud.gameState === 'PAUSED') {
    return (
      <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0F1117]/75 px-4 backdrop-blur-[2px]">
        <div className="w-full max-w-xs rounded-xl border border-[#2A3142] bg-[#141822] p-6 text-center shadow-2xl">
          <h2 className="font-arcade text-base text-[#FFE600]">PAUSED</h2>
          <p className="mt-2 font-ui text-sm text-slate-300">
            Gate {hud.gateNumber} · Score {hud.score.toLocaleString()}
          </p>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full cursor-pointer rounded-lg bg-[#FFE600] px-5 py-3 font-ui text-sm font-bold text-[#0F1117] transition-colors hover:bg-[#FEF08A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white whitespace-nowrap"
            >
              Resume Race
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="w-full cursor-pointer rounded-lg border border-[#334155] bg-[#1E2433] px-5 py-2.5 font-ui text-sm font-semibold text-white transition-colors hover:bg-[#273044] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFE600] whitespace-nowrap"
            >
              Restart Race
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="w-full cursor-pointer rounded-lg px-5 py-2 font-ui text-sm font-medium text-slate-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFE600] whitespace-nowrap"
            >
              Title Screen
            </button>
          </div>
        </div>
      </div>
    );
  }

  // GAME_OVER
  const gatesCleared = Math.max(0, hud.gateNumber - 1);

  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0F1117]/80 px-4 backdrop-blur-[2px]">
      <div className="w-full max-w-sm rounded-xl border border-[#2A3142] bg-[#141822] p-6 text-center shadow-2xl">
        <p className="font-arcade text-lg text-[#FF4D4D]">TIME UP</p>
        {hud.isNewRecord && (
          <p className="mt-2 font-arcade text-[10px] text-[#6BFF4E]">
            NEW TOP SCORE
          </p>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3 border-y border-[#2A3142] py-4 text-left">
          <div>
            <p className="font-ui text-xs text-slate-400">Final Score</p>
            <p className="mt-0.5 font-arcade text-sm text-white">
              {hud.score.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="font-ui text-xs text-slate-400">Top Score</p>
            <p className="mt-0.5 font-arcade text-sm text-[#FF8A9B]">
              {hud.topScore.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="font-ui text-xs text-slate-400">Cars Overtaken</p>
            <p className="mt-0.5 font-arcade text-sm text-[#7DD3FC]">
              {hud.overtakes}
            </p>
          </div>
          <div>
            <p className="font-ui text-xs text-slate-400">Gates Cleared</p>
            <p className="mt-0.5 font-arcade text-sm text-[#6BFF4E]">
              {gatesCleared}
            </p>
          </div>
          <div className="col-span-2 flex items-baseline justify-between border-t border-[#222836] pt-2.5">
            <p className="font-ui text-xs text-slate-400">Distance Driven</p>
            <p className="font-arcade text-xs text-[#FFE600]">
              {hud.distanceMiles.toFixed(2)} mi
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="w-full cursor-pointer rounded-lg bg-[#E11D1D] px-6 py-3 font-arcade text-xs text-white transition-colors hover:bg-[#EF4444] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFE600] whitespace-nowrap"
          >
            PLAY AGAIN
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="w-full cursor-pointer rounded-lg px-5 py-2 font-ui text-sm font-medium text-slate-400 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFE600] whitespace-nowrap"
          >
            Title Screen
          </button>
        </div>
      </div>
    </div>
  );
};
