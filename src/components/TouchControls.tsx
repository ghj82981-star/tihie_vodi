import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Fish } from 'lucide-react';
import { FishingPhase } from '../game/types';

interface Props {
  fishingPhase: FishingPhase;
  onInput: (key: 'left' | 'right' | 'up' | 'down' | 'action', pressed: boolean) => void;
}

export function TouchControls({ fishingPhase, onInput }: Props) {
  const actionLabel =
    fishingPhase === 'idle'
      ? 'Заброс'
      : fishingPhase === 'charging'
        ? 'Пуск!'
        : fishingPhase === 'bite'
          ? 'Подсечь!'
          : fishingPhase === 'fighting'
            ? 'Тяни'
            : 'Убрать';

  const bind = (key: 'left' | 'right' | 'up' | 'down' | 'action') => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable in the WebView
      }
      onInput(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      e.preventDefault();
      onInput(key, false);
    },
    onPointerCancel: () => onInput(key, false),
    onLostPointerCapture: () => onInput(key, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const btnCls =
    'w-12 h-12 sm:w-11 sm:h-11 flex items-center justify-center bg-[#211b16]/88 border-2 border-[#6b523b] text-[#f2ead8] active:bg-[#382d24] touch-none select-none';

  return (
    <div
      className="fixed inset-x-0 z-20 flex items-end justify-between pointer-events-none select-none"
      style={{
        bottom: 'calc(5.25rem + env(safe-area-inset-bottom))',
        paddingLeft: 'max(0.875rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.875rem, env(safe-area-inset-right))',
      }}
    >
      {/* Top-down 4-way D-pad */}
      <div className="grid grid-cols-3 gap-1.5 pointer-events-auto touch-none">
        <div />
        <button {...bind('up')} className={btnCls} aria-label="Вверх">
          <ArrowUp className="w-5 h-5" />
        </button>
        <div />
        <button {...bind('left')} className={btnCls} aria-label="Влево">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button {...bind('down')} className={btnCls} aria-label="Вниз">
          <ArrowDown className="w-5 h-5" />
        </button>
        <button {...bind('right')} className={btnCls} aria-label="Вправо">
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>

      {/* Dedicated Fishing Button */}
      <button
        {...bind('action')}
        className={`h-14 min-w-[116px] px-5 flex items-center justify-center gap-2 font-semibold text-sm border-2 pointer-events-auto touch-none select-none active:scale-95 transition-transform ${
          fishingPhase === 'bite'
            ? 'bg-[#d99d43] text-[#1c140a] border-[#fae099]'
            : fishingPhase === 'fighting'
              ? 'bg-[#3d7349] text-white border-[#8ad198]'
              : 'bg-[#261f1a]/92 text-[#f5d27a] border-[#75583d]'
        }`}
        aria-label={actionLabel}
      >
        <Fish className="w-5 h-5" />
        <span>{actionLabel}</span>
      </button>
    </div>
  );
}
