import React, { useRef, useState } from 'react';
import { BookOpen, Check, Save, Settings } from 'lucide-react';
import { DIFFICULTIES, IMPLANTS, IMPLANT_POOL, QUICKHACKS } from '../game/data';
import { HudSnapshot, ImplantId, RunSummary } from '../game/types';
import { useUiScroll } from '../game/uiScroll';

interface CyberdeckModalProps {
  hud: HudSnapshot;
  onSelectSlot: (idx: number) => void;
  onClose: () => void;
}

export const CyberdeckBanner: React.FC<CyberdeckModalProps> = ({
  hud,
  onSelectSlot,
  onClose,
}) => {
  const activeQ = QUICKHACKS[hud.quickhacks[hud.selectedQuickhackIndex] ?? hud.quickhacks[0]];

  return (
    <div className="pointer-events-none absolute inset-x-0 top-3 flex justify-center z-20 px-4">
      <div className="pointer-events-auto ink-panel-amber px-4 py-2.5 max-w-2xl w-full flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="space-y-0.5 text-center sm:text-left">
          <div className="font-display text-sm font-bold text-cyan-300">
            Режим тактического взлома · Время замедлено
          </div>
          <div className="text-xs text-stone-300">
            Курсор — мышь или правый стик. D-pad ←/→ или 1–4 меняют скрипт без запуска;
            ЛКМ / RT / A применяют{' '}
            <strong className="text-amber-300">{activeQ?.name}</strong> ({activeQ?.ramCost} ОЗУ) —{' '}
            <span className="text-stone-400">{activeQ?.description}</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0" title="Выбор скрипта: D-pad ←/→, 1–4">
          {hud.quickhacks.map((qId, idx) => (
            <button
              key={qId}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onSelectSlot(idx)}
              className={`px-2 py-1 text-xs font-mono-num border cursor-pointer ${
                hud.selectedQuickhackIndex === idx
                  ? 'bg-amber-500 text-stone-950 border-[#090A0D] font-bold'
                  : 'bg-[#171A22] text-stone-300 border-[#2D313B]'
              }`}
            >
              {idx + 1}
            </button>
          ))}
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            className="px-3 py-1 text-xs font-medium bg-stone-800 hover:bg-stone-700 text-stone-100 border border-[#090A0D] cursor-pointer whitespace-nowrap"
          >
            Закрыть [E]
          </button>
        </div>
      </div>
    </div>
  );
};

interface PauseModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onSaveGame: () => boolean;
  onOpenSettings: () => void;
  onOpenCodex: () => void;
  onOpenRig: () => void;
  onInspectImplant?: (id: ImplantId) => void;
  onRestart: () => void;
  onExitMenu: () => void;
  onExitEditor?: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  hud,
  onResume,
  onSaveGame,
  onOpenSettings,
  onOpenCodex,
  onOpenRig,
  onInspectImplant,
  onRestart,
  onExitMenu,
  onExitEditor,
}) => {
  const [savedNotice, setSavedNotice] = useState(false);
  const implantListRef = useRef<HTMLDivElement>(null);
  useUiScroll(implantListRef);

  const handleSave = () => {
    if (onSaveGame()) {
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 2000);
    }
  };

  return (
    <div className="ui-backdrop fixed inset-0 z-40 bg-black/70 backdrop-blur-[3px] flex items-center justify-center p-4">
      <div className="ui-panel ink-panel relative w-full max-w-lg p-4 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/80 to-transparent shadow-[0_0_16px_rgba(245,158,11,0.8)]" />
        <div className="pointer-events-none absolute -left-20 -top-20 h-44 w-44 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[#2A2E38] pb-3">
          <h2 className="font-display text-2xl font-bold text-[#F6F3EB]">Пауза</h2>
          <span className="text-xs font-mono-num text-stone-400 text-right">
            {hud.sector}/{hud.totalSectors} · {hud.sectorName} ·{' '}
            <strong style={{ color: DIFFICULTIES[hud.difficultyId]?.color }}>
              {DIFFICULTIES[hud.difficultyId]?.name}
            </strong>
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenRig}
          className="w-full px-3 py-2.5 text-sm font-bold bg-cyan-950/70 hover:bg-cyan-900/70 text-cyan-200 border border-cyan-500/50 cursor-pointer flex items-center justify-center gap-2"
        >
          <span>Схема тела · импланты</span>
          <span className="font-mono-num text-xs text-cyan-300/80">
            {hud.rigInstalled}/{hud.rigCapacity} · 17 разъёмов
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex-1 px-3 py-2 text-xs font-medium bg-[#181C24] hover:bg-[#232936] text-stone-200 border border-[#2C313D] cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Settings className="w-3.5 h-3.5 text-amber-400" />
            <span>Настройки камеры и звука</span>
          </button>
          <button
            type="button"
            onClick={onOpenCodex}
            className="flex-1 px-3 py-2 text-xs font-medium bg-[#181C24] hover:bg-[#232936] text-cyan-200 border border-[#2C313D] cursor-pointer flex items-center justify-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
            <span>Вся база имплантов</span>
          </button>
        </div>

        <div ref={implantListRef} className="ui-list space-y-2 max-h-56 overflow-y-auto pr-1">
          <div className="text-xs font-medium text-stone-400">
            Импланты в инвентаре ({hud.implants.length}/{IMPLANT_POOL.length}) · на теле{' '}
            {hud.rigInstalled}/{hud.rigCapacity}
            {hud.rigOverload > 0 ? ` · перегруз +${hud.rigOverload}` : ''}
          </div>
          {hud.implants.map((id) => {
            const imp = IMPLANTS[id];
            if (!imp) return null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onInspectImplant?.(id)}
                className="w-full text-left p-2.5 bg-[#15171D] hover:bg-[#1B1E26] border border-[#292D36] flex items-start justify-between gap-3 cursor-pointer"
              >
                <div>
                  <div className="text-sm font-semibold text-stone-100">{imp.name}</div>
                  <div className="text-xs text-stone-400">{imp.description}</div>
                </div>
                <span className="text-[11px] font-mono-num shrink-0" style={{ color: imp.color }}>
                  {imp.rarity}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#2A2E38]">
          <button
            type="button"
            onClick={handleSave}
            className={`px-3.5 py-2 text-sm font-medium ink-btn cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              savedNotice
                ? 'bg-emerald-500 text-stone-950'
                : 'bg-[#1D242B] hover:bg-[#26303B] text-emerald-300'
            }`}
          >
            {savedNotice ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            <span>{savedNotice ? 'Сохранено!' : 'Сохранить'}</span>
          </button>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {onExitEditor && (
              <button
                type="button"
                onClick={onExitEditor}
                className="px-3.5 py-2 text-sm font-medium bg-emerald-700 hover:bg-emerald-600 text-white ink-btn cursor-pointer whitespace-nowrap"
              >
                В редактор
              </button>
            )}
            <button
              type="button"
              onClick={onExitMenu}
              className="px-3.5 py-2 text-sm font-medium bg-[#1D2028] hover:bg-[#272B36] text-stone-200 ink-btn cursor-pointer whitespace-nowrap"
            >
              В меню
            </button>
            <button
              type="button"
              onClick={onRestart}
              className="px-3.5 py-2 text-sm font-medium bg-[#1D2028] hover:bg-[#272B36] text-amber-300 ink-btn cursor-pointer whitespace-nowrap"
            >
              Заново
            </button>
            <button
              type="button"
              onClick={onResume}
              className="px-5 py-2 text-sm font-bold bg-amber-500 hover:bg-amber-400 text-stone-950 ink-btn cursor-pointer whitespace-nowrap"
            >
              Продолжить
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface RunEndModalProps {
  summary: RunSummary;
  onPlayAgain: () => void;
  onExitMenu: () => void;
  onExitEditor?: () => void;
}

export const RunEndModal: React.FC<RunEndModalProps> = ({
  summary,
  onPlayAgain,
  onExitMenu,
  onExitEditor,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  useUiScroll(cardRef);
  const mins = Math.floor(summary.durationSec / 60);
  const secs = summary.durationSec % 60;

  return (
    <div className="ui-backdrop fixed inset-0 z-40 bg-black/80 backdrop-blur-[3px] flex items-center justify-center p-4">
      <div
        ref={cardRef}
        className="ui-panel ink-panel relative w-full max-w-md p-4 sm:p-6 space-y-5 max-h-[90dvh] overflow-y-auto"
      >
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent ${
            summary.victory
              ? 'via-emerald-400/90 shadow-[0_0_18px_rgba(52,211,153,0.85)]'
              : 'via-rose-500/90 shadow-[0_0_18px_rgba(244,63,94,0.85)]'
          }`}
        />
        <div
          className={`pointer-events-none absolute -right-20 -top-20 h-48 w-48 rounded-full blur-3xl ${
            summary.victory ? 'bg-emerald-400/15' : 'bg-rose-500/15'
          }`}
        />
        <div className="space-y-1 border-b border-[#2A2E38] pb-4">
          <div className="flex items-center justify-between gap-2">
            <div
              className={`text-xs font-medium ${
                summary.victory ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {summary.victory ? 'Цитадель корп-полиции «Альфа-Ядро» повержена' : 'Волк вышел из строя'}
            </div>
            <span
              className="text-xs font-mono-num font-bold shrink-0"
              style={{ color: DIFFICULTIES[summary.difficultyId]?.color ?? '#F59E0B' }}
            >
              {DIFFICULTIES[summary.difficultyId]?.name}
            </span>
          </div>
          <h2 className="font-display text-3xl font-bold text-[#F6F3EB]">
            {summary.victory ? 'Полная победа стаи!' : 'Конец вылазки'}
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="p-3 bg-[#15171D] border border-[#292D36]">
            <div className="text-xs text-stone-400">Достигнутый этаж</div>
            <div className="font-display text-2xl font-bold text-amber-400 font-mono-num">
              {summary.sector} / {summary.totalSectors}
            </div>
          </div>
          <div className="p-3 bg-[#15171D] border border-[#292D36]">
            <div className="text-xs text-stone-400">Нейтрализовано</div>
            <div className="font-display text-2xl font-bold text-[#F6F3EB] font-mono-num">
              {summary.kills}
            </div>
          </div>
          <div className="p-3 bg-[#15171D] border border-[#292D36]">
            <div className="text-xs text-stone-400">Макс. комбо</div>
            <div className="font-display text-2xl font-bold text-cyan-400 font-mono-num">
              x{summary.maxCombo}
            </div>
          </div>
          <div className="p-3 bg-[#15171D] border border-[#292D36]">
            <div className="text-xs text-stone-400">Имплантов · Время</div>
            <div className="font-display text-2xl font-bold text-stone-200 font-mono-num">
              {summary.implantsCount} · {mins}:{secs.toString().padStart(2, '0')}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#2A2E38]">
          {onExitEditor && (
            <button
              type="button"
              onClick={onExitEditor}
              className="px-4 py-2.5 text-sm font-medium bg-emerald-700 hover:bg-emerald-600 text-white ink-btn cursor-pointer whitespace-nowrap"
            >
              В редактор
            </button>
          )}
          <button
            type="button"
            onClick={onExitMenu}
            className="px-4 py-2.5 text-sm font-medium bg-[#1D2028] hover:bg-[#272B36] text-stone-200 ink-btn cursor-pointer whitespace-nowrap"
          >
            В меню
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="px-5 py-2.5 text-sm font-bold bg-amber-500 hover:bg-amber-400 text-stone-950 ink-btn cursor-pointer whitespace-nowrap"
          >
            Сыграть снова
          </button>
        </div>
      </div>
    </div>
  );
};
