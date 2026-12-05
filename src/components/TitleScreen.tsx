import React, { useState } from 'react';
import {
  BookOpen,
  Box,
  Crosshair,
  Cpu,
  Gamepad2,
  Infinity as InfinityIcon,
  Music,
  Play,
  Settings,
  ShieldAlert,
  UserRound,
  Trash2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  DIFFICULTIES,
  DIFFICULTY_LIST,
  ENEMY_IMPLANTS,
  IMPLANTS,
  IMPLANT_POOL,
  QUICKHACKS,
  QUICKHACK_POOL,
  TOTAL_SECTORS,
  WEAPONS,
  WOLF_BUILDS,
} from '../game/data';
import { sound } from '../game/sound';
import { BestStats, DifficultyId, SerializedRunSave, WolfBuildId } from '../game/types';

interface TitleScreenProps {
  bestStats: BestStats;
  savedRun: SerializedRunSave | null;
  musicMuted: boolean;
  onToggleMusic: () => void;
  onOpenSettings: () => void;
  onOpenCustomize: () => void;
  onOpenCodex: () => void;
  onOpenEditor?: () => void;
  onStart: (buildId: WolfBuildId, difficultyId: DifficultyId, endless?: boolean) => void;
  onContinue: () => void;
  onDeleteSave: () => void;
}

const COVER_IMG = `${import.meta.env.BASE_URL}src/assets/images/wolf_noir_cover_1795857827196.jpg`;

// Deterministic floating neon motes for the backdrop
const MOTES = Array.from({ length: 18 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  delay: `${-(i * 1.37).toFixed(2)}s`,
  duration: `${11 + (i % 7) * 3}s`,
  scale: 0.55 + (i % 4) * 0.35,
  color: i % 3 === 0 ? '#22D3EE' : i % 5 === 0 ? '#F43F5E' : '#F59E0B',
}));

export const TitleScreen: React.FC<TitleScreenProps> = ({
  bestStats,
  savedRun,
  musicMuted,
  onToggleMusic,
  onOpenSettings,
  onOpenCustomize,
  onOpenCodex,
  onOpenEditor,
  onStart,
  onContinue,
  onDeleteSave,
}) => {
  const [selectedBuild, setSelectedBuild] = useState<WolfBuildId>('HUNTER');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyId>('STALKER');
  const [endless, setEndless] = useState(false);
  const [imgError, setImgError] = useState(false);
  // Deleting a run needs a second press, so a stray pad tap cannot wipe it.
  const [deleteArmed, setDeleteArmed] = useState(false);

  const savedBuild = savedRun
    ? WOLF_BUILDS.find((b) => b.id === savedRun.buildId) ?? WOLF_BUILDS[0]
    : null;
  const savedDiff = savedRun?.difficultyId
    ? DIFFICULTIES[savedRun.difficultyId]
    : DIFFICULTIES.STALKER;

  return (
    <div
      className="relative isolate min-h-[100dvh] w-full bg-[#0A0B10] text-[#EDEAE2] flex items-center justify-center p-3 sm:p-5 lg:p-6 overflow-x-clip"
      onPointerDown={() => sound.unlockAndStartMusic('MENU')}
    >
      {/* Layered cyberpunk backdrop */}
      <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
        <div className="absolute inset-0 cyber-grid opacity-70" />
        <div className="cyber-glow-amber -top-32 -left-24 h-[420px] w-[420px]" />
        <div className="cyber-glow-cyan top-1/4 -right-28 h-[480px] w-[480px]" />
        <div className="cyber-glow-rose -bottom-40 left-1/3 h-[420px] w-[520px]" />
        <div className="cyber-scan top-0" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,transparent_35%,rgba(5,6,10,0.82)_100%)]" />
        {MOTES.map((m, i) => (
          <span
            key={i}
            className="cyber-particle"
            style={{
              left: m.left,
              top: `${(i * 53 + 7) % 100}%`,
              color: m.color,
              animationDelay: m.delay,
              animationDuration: m.duration,
              transform: `scale(${m.scale})`,
            }}
          />
        ))}
      </div>

      <div className="relative z-10 my-auto w-full max-w-[1220px] grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-stretch">
        {/* Left: Hand-drawn Comic Key Art Panel */}
        <div className="lg:col-span-7 relative ink-panel overflow-hidden flex flex-col justify-between min-h-[280px] lg:min-h-[560px]">
          {!imgError ? (
            <img
              src={COVER_IMG}
              alt="Волк-наёмник в рисованном комикс-стиле против полиции"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-stone-900 via-slate-900 to-amber-950/50 flex items-center justify-center">
              <Crosshair className="w-20 h-20 text-amber-500/40" />
            </div>
          )}

          {/* Measured Contrast Scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0C10] via-[#0B0C10]/60 to-[#0B0C10]/25" />
          {/* Neon wash + moving sheen over the key art */}
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(125deg,rgba(245,158,11,0.16),transparent_38%,rgba(34,211,238,0.12)_72%,transparent)] mix-blend-screen" />
          <div className="pointer-events-none absolute inset-0 sheen-sweep overflow-hidden" />

          {/* HUD corner brackets */}
          <span className="hud-corner left-3 top-3 border-l-2 border-t-2" aria-hidden="true" />
          <span className="hud-corner right-3 top-3 border-r-2 border-t-2" aria-hidden="true" />
          <span className="hud-corner bottom-3 left-3 border-b-2 border-l-2" aria-hidden="true" />
          <span className="hud-corner bottom-3 right-3 border-b-2 border-r-2" aria-hidden="true" />

          {/* Top Bar inside Art Frame */}
          <div className="relative z-10 p-4 lg:p-6 flex flex-wrap items-center justify-between gap-2">
            <div className="px-2.5 py-1 bg-[#121318]/90 border border-[#2D313B] text-[11px] font-mono-num text-stone-300 flex items-center gap-2 backdrop-blur-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 status-dot" aria-hidden="true" />
              <span className="text-emerald-300/90 tracking-widest">LINK</span>
              <span className="text-stone-500">//</span>
              Издание «RedLife · {TOTAL_SECTORS} секторов»
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCodex();
                }}
                className="px-2.5 py-1 bg-[#121318]/90 hover:bg-[#1E222B] border border-[#2D313B] text-xs text-cyan-300 flex items-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>
                  База ({IMPLANT_POOL.length}+{QUICKHACK_POOL.length}+{Object.keys(WEAPONS).length})
                </span>
              </button>
              {onOpenEditor && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenEditor();
                  }}
                  className="px-2.5 py-1 bg-[#121318]/90 hover:bg-[#1E222B] border border-[#2D313B] text-xs text-emerald-300 flex items-center gap-1.5 cursor-pointer"
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>Редактор</span>
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenSettings();
                }}
                className="px-2.5 py-1 bg-[#121318]/90 hover:bg-[#1E222B] border border-[#2D313B] text-xs text-stone-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-amber-400" />
                <span>Настройки</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenCustomize();
                }}
                className="px-2.5 py-1 bg-[#121318]/90 hover:bg-[#1E222B] border border-[#2D313B] text-xs text-cyan-200 flex items-center gap-1.5 cursor-pointer"
              >
                <UserRound className="w-3.5 h-3.5 text-cyan-300" />
                <span>Волк</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleMusic();
                }}
                className="px-2.5 py-1 bg-[#121318]/90 hover:bg-[#1E222B] border border-[#2D313B] text-xs text-stone-200 flex items-center gap-1.5 cursor-pointer"
              >
                {musicMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-stone-400" />
                ) : (
                  <Music className="w-3.5 h-3.5 text-amber-400" />
                )}
                <span>{musicMuted ? 'Выкл' : 'Музыка'}</span>
              </button>
            </div>
          </div>

          <div className="relative z-10 p-5 lg:p-7 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-400 font-medium tracking-wide">
              <span>Рисованный 2D Roguelike-шутер</span>
              <span aria-hidden="true">·</span>
              <span>{TOTAL_SECTORS} секторов и 5 боссов</span>
              <span aria-hidden="true">·</span>
              <span>Сейфы с ключами · Элитные волки-охранники</span>
            </div>

            <div className="relative inline-block pt-1">
              <h1 className="relative glitch-wordmark font-display text-5xl sm:text-7xl font-bold tracking-tight leading-[1.02] [text-wrap:balance]">
                REDLIFE
                <span className="glitch-layer glitch-layer-a font-display" aria-hidden="true">
                  REDLIFE
                </span>
                <span className="glitch-layer glitch-layer-b font-display" aria-hidden="true">
                  REDLIFE
                </span>
              </h1>
              <div className="neon-hairline mt-1.5 w-[78%]" />
              <div className="mt-1.5 flex items-center gap-2 text-[10px] font-mono-num uppercase tracking-[0.35em] text-amber-400/80">
                <span>Neon Noir</span>
                <span className="h-[3px] w-[3px] rounded-full bg-cyan-400" aria-hidden="true" />
                <span>Tactical</span>
                <span className="h-[3px] w-[3px] rounded-full bg-rose-400" aria-hidden="true" />
                <span>v1.0</span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-stone-300 max-w-xl leading-relaxed">
              Прорвитесь через {TOTAL_SECTORS} секторов корп-полиции от Нижних переулков до пентхауса
              «Альфа-Ядро». Среди врагов встречаются как люди, так и волки-наёмники с набором из{' '}
              {Object.keys(ENEMY_IMPLANTS).length} имплантов и Хроно-Спиралью — добывайте
              ключ-карты, вскрывайте запертые сейфы и побеждайте на выбранной сложности.
            </p>

            {(bestStats.bestKills > 0 || bestStats.discoveredImplants.length > 0) && (
              <div className="pt-1 flex flex-wrap items-center gap-3 text-xs text-stone-400 font-mono-num">
                <span>
                  Сектор: {bestStats.bestSector}/{TOTAL_SECTORS}
                </span>
                <span aria-hidden="true">·</span>
                <span>Рекорд нейтрализаций: {bestStats.bestKills}</span>
                <span aria-hidden="true">·</span>
                <span>Побед: {bestStats.victories}</span>
                <span aria-hidden="true">·</span>
                <span>
                  Импланты: {bestStats.discoveredImplants.length}/{IMPLANT_POOL.length}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Saved Run Slot, Build Selection, Controls & Start CTA */}
        <div className="lg:col-span-5 ink-panel relative p-5 lg:p-6 flex flex-col justify-between gap-4 overflow-hidden">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/70 to-transparent shadow-[0_0_16px_rgba(34,211,238,0.75)]" />
          <div className="pointer-events-none absolute -right-16 -top-16 h-40 w-40 rounded-full bg-cyan-400/10 blur-3xl" />
          <div className="space-y-3.5">
            {savedRun && savedBuild && (
              <div className="p-3 bg-[#181C24] border-2 border-emerald-500/80 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-emerald-300">
                    Сохранённая вылазка
                  </span>
                  <span className="text-[11px] font-mono-num text-stone-300">
                    Сектор {savedRun.floor.sector}/{TOTAL_SECTORS} · {savedBuild.name} · {savedDiff.name}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-num text-stone-300">
                  <span>
                    ХП {Math.max(0, savedRun.player.hp)}/{savedRun.player.maxHp}
                  </span>
                  {savedRun.player.shield > 0 && (
                    <span className="text-sky-300">Броня {savedRun.player.shield}</span>
                  )}
                  <span className="text-amber-300">
                    Импланты: {savedRun.player.implants.length}
                  </span>
                  <span>Нейтр.: {savedRun.player.kills}</span>
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={onContinue}
                    className="flex-1 py-2 px-3 bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-display text-sm font-bold ink-btn cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Продолжить вылазку
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (deleteArmed) {
                        setDeleteArmed(false);
                        onDeleteSave();
                        return;
                      }
                      setDeleteArmed(true);
                      window.setTimeout(() => setDeleteArmed(false), 3000);
                    }}
                    title={
                      deleteArmed
                        ? 'Нажми ещё раз, чтобы удалить сохранение'
                        : 'Удалить сохранение'
                    }
                    className={`py-2 px-2.5 border-2 border-[#090A0D] cursor-pointer text-xs font-bold ${
                      deleteArmed
                        ? 'bg-red-600 text-stone-950 whitespace-nowrap'
                        : 'bg-[#1E222B] hover:bg-red-950/80 hover:border-red-500 text-stone-300 hover:text-red-300'
                    }`}
                  >
                    {deleteArmed ? 'Точно?' : <Trash2 className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <div>
              <h2 className="font-display text-lg font-bold text-[#F6F3EB] tracking-tight">
                01. Выбор конфигурации Волка
              </h2>
              <p className="text-xs text-stone-400 mt-0.5">
                Стартовое оружие, имплант и набор скриптов кибердеки
              </p>
            </div>

            <div className="space-y-2">
              {WOLF_BUILDS.map((b) => {
                const active = selectedBuild === b.id;
                const imp = IMPLANTS[b.startingImplant];
                const wep = WEAPONS[b.startingWeapon];
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedBuild(b.id)}
                    className={`relative w-full text-left p-3 transition-all duration-200 border-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                      active
                        ? 'bg-[#1D2028] border-amber-500 shadow-[0_0_24px_-8px_rgba(245,158,11,0.85)]'
                        : 'bg-[#15171D] border-[#292D36] hover:border-amber-400/60 hover:shadow-[0_0_20px_-10px_rgba(245,158,11,0.7)]'
                    }`}
                    style={active ? { borderLeftColor: '#F59E0B', borderLeftWidth: '4px' } : undefined}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-bold text-[#F6F3EB]">
                        {b.name}
                      </span>
                      <span className="text-xs font-mono-num text-stone-300 whitespace-nowrap shrink-0">
                        ХП {b.maxHp / 2} · ОЗУ {b.maxRam}
                      </span>
                    </div>
                    <p className="text-xs text-stone-400 mt-0.5 leading-snug">{b.subtitle}</p>
                    <div className="mt-1.5 pt-1.5 border-t border-[#262A34] flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-stone-300">
                      <span>{wep.name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-300">{imp.name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-cyan-300">
                        {QUICKHACKS[b.startingQuickhacks[0]].name}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Difficulty Selection */}
            <div className="pt-1 border-t border-[#262A34] space-y-1.5">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-[#F6F3EB]">
                  02. Уровень сложности
                </h3>
                <span
                  className="text-[11px] font-mono-num font-bold"
                  style={{ color: DIFFICULTIES[selectedDifficulty].color }}
                >
                  {DIFFICULTIES[selectedDifficulty].name}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {DIFFICULTY_LIST.map((d) => {
                  const active = selectedDifficulty === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedDifficulty(d.id)}
                      className={`text-left p-2 border-2 cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#1D2029] border-amber-400'
                          : 'bg-[#15171D] border-[#292D36] hover:border-stone-500'
                      }`}
                      style={{ borderLeftColor: d.color, borderLeftWidth: '4px' }}
                    >
                      <div className="font-display text-xs font-bold text-[#F6F3EB]">
                        {d.name}
                      </div>
                      <div className="text-[10px] text-stone-400 leading-tight mt-0.5 line-clamp-2">
                        {d.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Compact Controls Reference */}
            <div className="pt-1 border-t border-[#262A34] space-y-1.5">
              <h3 className="font-display text-sm font-bold text-stone-200">
                03. Управление в бою
              </h3>
              <div className="grid grid-cols-2 gap-1.5 text-xs text-stone-300">
                <div className="flex items-center gap-2 bg-[#16181E] px-2 py-1.5 border border-[#262A34]">
                  <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>WASD + ЛКМ: бой</span>
                </div>
                <div className="flex items-center gap-2 bg-[#16181E] px-2 py-1.5 border border-[#262A34]">
                  <ShieldAlert className="w-3.5 h-3.5 text-stone-300 shrink-0" />
                  <span>Пробел: рывок</span>
                </div>
                <div className="flex items-center gap-2 bg-[#16181E] px-2 py-1.5 border border-[#262A34]">
                  <Zap className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>Q / ПКМ: Хроно-Спираль</span>
                </div>
                <div className="flex items-center gap-2 bg-[#16181E] px-2 py-1.5 border border-[#262A34]">
                  <Cpu className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>1-4 / E / I: Дека / База · G: Сеть</span>
                </div>
                <div className="col-span-2 flex items-start gap-2 bg-[#141A1C] px-2 py-1.5 border border-emerald-900/60">
                  <Gamepad2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                  <span className="leading-snug">
                    Геймпад: левый стик — движение, правый — прицел и огонь (в деке — курсор
                    наведения), RT — огонь, A — рывок, B — Хроно, X — дека, Y — оружие,
                    LB — переключение Реальность/Сеть,
                    D-pad ←/→ — выбор скрипта в деке, RT/A — применить, Start — пауза.
                    Раскладка меняется в настройках.
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setEndless((v) => !v)}
              className={`w-full p-2 border-2 text-left cursor-pointer transition-colors ${
                endless
                  ? 'bg-[#1B1233] border-fuchsia-400'
                  : 'bg-[#15171D] border-[#292D36] hover:border-stone-500'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 min-w-0">
                  <InfinityIcon
                    className={`w-4 h-4 shrink-0 ${endless ? 'text-fuchsia-300' : 'text-stone-400'}`}
                  />
                  <span className="min-w-0">
                    <span className="font-display text-xs font-bold text-[#F6F3EB]">
                      Бесконечный режим
                    </span>
                    <span className="block text-[10px] text-stone-400 leading-tight">
                      Случайные пушки, скрипты и импланты с шансами выпадения · боссы каждые 10 секторов
                    </span>
                  </span>
                </span>
                <span
                  className={`shrink-0 px-1.5 py-0.5 text-[10px] font-mono-num font-bold border ${
                    endless
                      ? 'bg-fuchsia-400 text-stone-950 border-[#090A0D]'
                      : 'bg-[#101217] text-stone-400 border-[#2B303B]'
                  }`}
                >
                  {endless ? 'ВКЛ' : 'ВЫКЛ'}
                </span>
              </div>
            </button>

            <div className="relative">
              <div className="pointer-events-none absolute -inset-1 rounded-md bg-amber-400/25 blur-lg" aria-hidden="true" />
              <button
                type="button"
                onClick={() => onStart(selectedBuild, selectedDifficulty, endless)}
                className="relative w-full py-3 px-6 bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:via-amber-400 hover:to-orange-400 text-stone-950 font-display text-xl font-bold tracking-wide ink-btn cursor-pointer whitespace-nowrap"
              >
                {endless
                  ? 'Шагнуть в бесконечность'
                  : savedRun
                  ? 'Начать новую вылазку'
                  : 'Начать вылазку'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
