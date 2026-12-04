import React from 'react';
import { ChevronRight, Cpu, X } from 'lucide-react';
import { QUICKHACKS } from '../game/data';
import { HudSnapshot } from '../game/types';

interface ScriptPickupPromptProps {
  script: NonNullable<HudSnapshot['pendingScript']>;
  onAccept: () => void;
  onDismiss: () => void;
  className?: string;
}

/**
 * The only pickup in the game that asks first: a stolen cyberdeck script
 * sits on the floor until Wolf decides to flash it into a slot or leave it.
 * Compact, angled and neon — never a fullscreen modal over the arena.
 */
export const ScriptPickupPrompt: React.FC<ScriptPickupPromptProps> = ({
  script,
  onAccept,
  onDismiss,
  className = '',
}) => {
  const replaceDef = script.replaces ? QUICKHACKS[script.replaces] : null;
  const status = script.owned ? 'УЖЕ В ДЕКЕ' : script.replaces ? 'ЗАМЕНИТ СЛОТ' : 'СВОБОДНЫЙ СЛОТ';

  return (
    <div
      className={`pointer-events-auto w-[min(92vw,352px)] select-none ${className}`}
      style={{
        clipPath:
          'polygon(0 0, calc(100% - 18px) 0, 100% 18px, 100% 100%, 18px 100%, 0 calc(100% - 18px))',
      }}
    >
      <div
        className="relative border bg-[#070B12]/95 px-3 py-2.5 shadow-[0_0_34px_rgba(34,211,238,0.35)] backdrop-blur-sm"
        style={{ borderColor: `${script.color}99` }}
      >
        {/* scanlines */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, rgba(255,255,255,0.09) 0px, rgba(255,255,255,0.09) 1px, transparent 1px, transparent 3px)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{ background: `linear-gradient(90deg, transparent, ${script.color}, transparent)` }}
        />

        <div className="relative flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 font-mono-num text-[9px] uppercase tracking-[0.18em] text-cyan-300/90">
              <span
                className="h-1.5 w-1.5 animate-pulse"
                style={{ backgroundColor: script.color, boxShadow: `0 0 8px ${script.color}` }}
              />
              нейродека // перехват скрипта
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <Cpu className="h-4 w-4 shrink-0" style={{ color: script.color }} />
              <span
                className="font-display text-sm font-bold leading-tight"
                style={{ color: script.color, textShadow: `0 0 12px ${script.color}88` }}
              >
                {script.name}
              </span>
            </div>
          </div>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onDismiss}
            aria-label="Пропустить скрипт"
            className="-mr-1 -mt-1 shrink-0 border border-transparent p-1 text-stone-500 hover:border-stone-600 hover:text-stone-200 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="relative mt-1.5 flex flex-wrap items-center gap-1">
          <span className="border border-cyan-700/70 bg-cyan-950/60 px-1.5 py-0.5 font-mono-num text-[9px] text-cyan-300">
            {script.ramCost} ОЗУ
          </span>
          <span className="border border-cyan-700/70 bg-cyan-950/60 px-1.5 py-0.5 font-mono-num text-[9px] text-cyan-300">
            КД {script.cooldown}с
          </span>
          <span
            className={`border px-1.5 py-0.5 font-mono-num text-[9px] ${
              script.replaces
                ? 'border-rose-700/70 bg-rose-950/50 text-rose-300'
                : 'border-emerald-700/70 bg-emerald-950/50 text-emerald-300'
            }`}
          >
            {status}
            {replaceDef ? ` → ${replaceDef.name}` : ''}
          </span>
        </div>

        <p className="relative mt-1.5 line-clamp-2 text-[10px] leading-snug text-stone-400">
          {script.description}
        </p>

        <div className="relative mt-2 flex items-stretch gap-1.5">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onAccept}
            className="flex flex-1 items-center justify-center gap-1 border px-2 py-1.5 font-display text-[11px] font-bold uppercase tracking-wide text-stone-950 cursor-pointer active:translate-y-px"
            style={{
              backgroundColor: script.color,
              borderColor: script.color,
              boxShadow: `0 0 18px ${script.color}66`,
            }}
          >
            <ChevronRight className="h-3.5 w-3.5" />
            Взять ⏎ / A
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onDismiss}
            className="flex items-center justify-center border border-[#2B303B] bg-[#101318]/90 px-2 py-1.5 font-display text-[11px] font-bold uppercase tracking-wide text-stone-400 hover:border-stone-500 hover:text-stone-200 cursor-pointer active:translate-y-px"
          >
            Пропустить ⌫ / B
          </button>
        </div>

        <div className="relative mt-1 text-center font-mono-num text-[8.5px] uppercase tracking-[0.16em] text-stone-600">
          отойди от скрипта — он останется на полу
        </div>
      </div>
    </div>
  );
};
