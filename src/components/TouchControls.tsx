import React, { useCallback, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { InputState } from '../game/types';

type ControlKey = keyof InputState;

interface TouchControlsProps {
  onControlChange: (key: ControlKey, pressed: boolean) => void;
  onAnyInteraction: () => void;
  overlayMode?: boolean;
}

/**
 * Ergonomic multi-touch arcade controls for phones and tablets.
 * Tracks individual pointer IDs so holding GAS while steering LEFT/RIGHT never drops input.
 */
export const TouchControls: React.FC<TouchControlsProps> = ({
  onControlChange,
  onAnyInteraction,
  overlayMode = false,
}) => {
  const activePointersRef = useRef<Map<number, ControlKey>>(new Map());
  const [pressedState, setPressedState] = useState<InputState>({
    left: false,
    right: false,
    accelerate: false,
    brake: false,
  });

  const recomputeKey = useCallback(
    (key: ControlKey) => {
      let isActive = false;
      for (const mappedKey of activePointersRef.current.values()) {
        if (mappedKey === key) {
          isActive = true;
          break;
        }
      }
      onControlChange(key, isActive);
      setPressedState((prev) =>
        prev[key] === isActive ? prev : { ...prev, [key]: isActive }
      );
    },
    [onControlChange]
  );

  const handlePointerDown = useCallback(
    (key: ControlKey) => (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      onAnyInteraction();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Fallback safely if pointer capture is unavailable
      }
      activePointersRef.current.set(e.pointerId, key);
      recomputeKey(key);
    },
    [onAnyInteraction, recomputeKey]
  );

  const handlePointerRelease = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      const prevKey = activePointersRef.current.get(e.pointerId);
      if (prevKey) {
        activePointersRef.current.delete(e.pointerId);
        recomputeKey(prevKey);
      }
    },
    [recomputeKey]
  );

  const containerClass = overlayMode
    ? 'pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 pb-3 pt-2'
    : 'w-full max-w-3xl mx-auto px-3 py-3 sm:px-5 flex items-center justify-between gap-4 shrink-0';

  return (
    <div className={containerClass} aria-label="Touch driving controls">
      {/* Left Thumb Zone: Steering Pad (Left / Right) */}
      <div className="pointer-events-auto flex items-center gap-3">
        <button
          type="button"
          aria-label="Steer left"
          onPointerDown={handlePointerDown('left')}
          onPointerUp={handlePointerRelease}
          onPointerCancel={handlePointerRelease}
          onContextMenu={(e) => e.preventDefault()}
          className={`touch-control flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-xl border-2 transition-transform duration-75 focus-visible:outline-2 focus-visible:outline-[#FFE600] ${
            pressedState.left
              ? 'scale-95 border-[#FFE600] bg-[#FFE600] text-[#0F1117]'
              : 'border-[#334155] bg-[#181C26]/90 text-white hover:border-[#475569]'
          }`}
        >
          <ChevronLeft className="h-9 w-9 stroke-[2.75]" aria-hidden="true" />
        </button>

        <button
          type="button"
          aria-label="Steer right"
          onPointerDown={handlePointerDown('right')}
          onPointerUp={handlePointerRelease}
          onPointerCancel={handlePointerRelease}
          onContextMenu={(e) => e.preventDefault()}
          className={`touch-control flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-xl border-2 transition-transform duration-75 focus-visible:outline-2 focus-visible:outline-[#FFE600] ${
            pressedState.right
              ? 'scale-95 border-[#FFE600] bg-[#FFE600] text-[#0F1117]'
              : 'border-[#334155] bg-[#181C26]/90 text-white hover:border-[#475569]'
          }`}
        >
          <ChevronRight className="h-9 w-9 stroke-[2.75]" aria-hidden="true" />
        </button>
      </div>

      {/* Right Thumb Zone: Pedals (Brake / Gas) */}
      <div className="pointer-events-auto flex items-center gap-3">
        <button
          type="button"
          aria-label="Brake"
          onPointerDown={handlePointerDown('brake')}
          onPointerUp={handlePointerRelease}
          onPointerCancel={handlePointerRelease}
          onContextMenu={(e) => e.preventDefault()}
          className={`touch-control flex h-16 w-16 sm:h-20 sm:w-20 flex-col items-center justify-center rounded-xl border-2 font-ui text-xs sm:text-sm font-bold tracking-wider transition-transform duration-75 focus-visible:outline-2 focus-visible:outline-[#FFE600] ${
            pressedState.brake
              ? 'scale-95 border-[#FF4D4D] bg-[#E11D1D] text-white'
              : 'border-[#7F1D1D] bg-[#2B1217]/90 text-[#FCA5A5] hover:border-[#DC2626]'
          }`}
        >
          <span>BRAKE</span>
        </button>

        <button
          type="button"
          aria-label="Accelerate"
          onPointerDown={handlePointerDown('accelerate')}
          onPointerUp={handlePointerRelease}
          onPointerCancel={handlePointerRelease}
          onContextMenu={(e) => e.preventDefault()}
          className={`touch-control flex h-16 w-20 sm:h-20 sm:w-24 flex-col items-center justify-center rounded-xl border-2 font-ui text-sm sm:text-base font-bold tracking-wider transition-transform duration-75 focus-visible:outline-2 focus-visible:outline-[#FFE600] ${
            pressedState.accelerate
              ? 'scale-95 border-[#6BFF4E] bg-[#22C55E] text-[#0F1117]'
              : 'border-[#166534] bg-[#10261A]/90 text-[#86EFAC] hover:border-[#22C55E]'
          }`}
        >
          <span>GAS</span>
        </button>
      </div>
    </div>
  );
};
