import React, { useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Box,
  ChevronRight,
  Crosshair,
  Cpu,
  Gamepad2,
  Infinity as InfinityIcon,
  Music,
  Play,
  Settings,
  ShieldAlert,
  Skull,
  UserRound,
  Trash2,
  VolumeX,
  Wifi,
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
  onOpenLan?: () => void;
  onStart: (buildId: WolfBuildId, difficultyId: DifficultyId, endless?: boolean) => void;
  onContinue: () => void;
  onDeleteSave: () => void;
}

const COVER_IMG = `${import.meta.env.BASE_URL}src/assets/images/wolf_noir_cover_1795857827196.jpg`;

// Deterministic floating neon motes for the backdrop
const MOTES = Array.from({ length: 22 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  delay: `${-(i * 1.37).toFixed(2)}s`,
  duration: `${11 + (i % 7) * 3}s`,
  scale: 0.55 + (i % 4) * 0.35,
  color: i % 3 === 0 ? '#22D3EE' : i % 5 === 0 ? '#F43F5E' : '#F59E0B',
}));

interface MenuEntryProps {
  label: string;
  hint?: string;
  icon: React.ReactNode;
  onClick: () => void;
  accent?: string;
  primary?: boolean;
  disabled?: boolean;
}

const MenuEntry: React.FC<MenuEntryProps> = ({
  label,
  hint,
  icon,
  onClick,
  accent = '#F59E0B',
  primary = false,
  disabled = false,
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={() => {
      if (disabled) return;
      sound.playUiClick();
      onClick();
    }}
    className={`menu-entry group relative w-full text-left cursor-pointer disabled:cursor-default disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-amber-400 ${
      primary ? 'py-3.5 pl-4 pr-3' : 'py-2.5 pl-4 pr-3'
    } bg-[#11141B]/85 hover:bg-[#1A1E27]/95 border-2 border-[#252A35] hover:border-[color:var(--accent)]`}
    style={{ ['--accent' as string]: accent }}
  >
    <span
      className="menu-entry__bar pointer-events-none absolute inset-y-0 left-0 w-1 opacity-70"
      style={{ background: accent }}
      aria-hidden="true"
    />
    <span className="flex items-center gap-3">
      <span style={{ color: accent }} className="menu-entry__icon shrink-0">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={`block font-display font-bold tracking-wide text-[#F6F3EB] ${
            primary ? 'text-lg' : 'text-sm'
          }`}
        >
          {label}
        </span>
        {hint && (
          <span className="block text-[10px] leading-tight text-stone-400 truncate">{hint}</span>
        )}
      </span>
      <ChevronRight className="menu-entry__chevron w-4 h-4 shrink-0 text-stone-600" />
    </span>
  </button>
);

export const TitleScreen: React.FC<TitleScreenProps> = ({
  bestStats,
  savedRun,
  musicMuted,
  onToggleMusic,
  onOpenSettings,
  onOpenCustomize,
  onOpenCodex,
  onOpenEditor,
  onOpenLan,
  onStart,
  onContinue,
  onDeleteSave,
}) => {
  const [selectedBuild, setSelectedBuild] = useState<WolfBuildId>('HUNTER');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyId>('STALKER');
  const [endless, setEndless] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [view, setView] = useState<'MAIN' | 'LOADOUT'>('MAIN');
  // Deleting a run needs a second press, so a stray pad tap cannot wipe it.
  const [deleteArmed, setDeleteArmed] = useState(false);

  const savedBuild = savedRun
    ? WOLF_BUILDS.find((b) => b.id === savedRun.buildId) ?? WOLF_BUILDS[0]
    : null;
  const savedDiff = savedRun?.difficultyId
    ? DIFFICULTIES[savedRun.difficultyId]
    : DIFFICULTIES.STALKER;

  const openLoadout = (wantEndless: boolean) => {
    setEndless(wantEndless);
    setView('LOADOUT');
  };

  return (
    <div
      className="relative isolate min-h-[100dvh] w-full bg-[#07080C] text-[#EDEAE2] overflow-hidden flex flex-col"
      onPointerDown={() => sound.unlockAndStartMusic('MENU')}
    >
      {/* ---------------- Backdrop ---------------- */}
      <div className="pointer-events-none absolute inset-0 z-0" aria-hidden="true">
        {!imgError ? (
          <img
            src={COVER_IMG}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-y-0 right-0 h-full w-full lg:w-[68%] object-cover object-[62%_center] opacity-80"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-stone-900 via-slate-900 to-amber-950/60" />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(100deg,#07080C_28%,rgba(7,8,12,0.92)_46%,rgba(7,8,12,0.45)_70%,rgba(7,8,12,0.82)_100%)]" />
        <div className="absolute inset-0 cyber-grid opacity-40" />
        <div className="cyber-glow-amber -top-40 -left-28 h-[460px] w-[460px]" />
        <div className="cyber-glow-cyan bottom-0 right-1/4 h-[420px] w-[420px]" />
        <div className="cyber-glow-rose -bottom-32 left-1/3 h-[380px] w-[520px]" />
        <div className="cyber-scan top-0" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_60%_45%,transparent_30%,rgba(4,5,9,0.88)_100%)]" />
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

      {/* ---------------- Top HUD strip ---------------- */}
      <header className="relative z-20 flex items-center justify-between gap-3 px-4 sm:px-7 lg:px-10 pt-4">
        <div className="px-2.5 py-1 bg-[#0E1117]/85 border border-[#2A2F3A] text-[10px] font-mono-num text-stone-300 flex items-center gap-2 backdrop-blur-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 status-dot" aria-hidden="true" />
          <span className="text-emerald-300/90 tracking-widest">LINK</span>
          <span className="text-stone-600">//</span>
          <span className="text-stone-400">REDLIFE · NEON NOIR</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMusic}
            title={musicMuted ? 'Включить музыку' : 'Выключить музыку'}
            className="px-2.5 py-1.5 bg-[#0E1117]/85 hover:bg-[#1A1F28] border border-[#2A2F3A] text-xs text-stone-200 flex items-center gap-1.5 cursor-pointer"
          >
            {musicMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-stone-400" />
            ) : (
              <Music className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span className="hidden sm:inline">{musicMuted ? 'Без музыки' : 'Музыка'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="px-2.5 py-1.5 bg-[#0E1117]/85 hover:bg-[#1A1F28] border border-[#2A2F3A] text-xs text-stone-200 flex items-center gap-1.5 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Настройки</span>
          </button>
        </div>
      </header>

      {/* ---------------- Main body ---------------- */}
      <div className="relative z-10 flex-1 w-full px-4 sm:px-7 lg:px-10 pb-5 flex items-center">
        <div className="w-full max-w-[1180px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Title + menu */}
          <div className="lg:col-span-6 xl:col-span-5 relative">
            {view === 'MAIN' ? (
              <div className="space-y-5">
                <div>
                  <div className="flex items-center gap-2 text-[10px] font-mono-num uppercase tracking-[0.4em] text-amber-400/85">
                    <span>Neon Noir</span>
                    <span className="h-[3px] w-[3px] rounded-full bg-cyan-400" />
                    <span>Tactical Roguelike</span>
                  </div>
                  <h1 className="relative glitch-wordmark font-display text-6xl sm:text-7xl xl:text-8xl font-bold tracking-tight leading-[0.94] mt-1">
                    REDLIFE
                    <span className="glitch-layer glitch-layer-a font-display" aria-hidden="true">
                      REDLIFE
                    </span>
                    <span className="glitch-layer glitch-layer-b font-display" aria-hidden="true">
                      REDLIFE
                    </span>
                  </h1>
                  <div className="neon-hairline mt-2 w-[64%]" />
                  <p className="mt-2 text-xs sm:text-sm text-stone-400 max-w-md leading-relaxed">
                    Волк-наёмник против корп-полиции. {TOTAL_SECTORS} этажей, вечная
                    бесконечность за лифтом и рейд по Wi-Fi.
                  </p>
                </div>

                <nav className="menu-stagger space-y-1.5 max-w-md" aria-label="Главное меню">
                  <MenuEntry
                    primary
                    label="Новая вылазка"
                    hint="Выбрать конфигурацию Волка и спуститься"
                    icon={<Play className="w-5 h-5 fill-current" />}
                    accent="#F59E0B"
                    onClick={() => openLoadout(false)}
                  />
                  <MenuEntry
                    primary
                    label="Бесконечная вылазка"
                    hint="Бесконечные этажи, мутации и растущая сложность"
                    icon={<InfinityIcon className="w-5 h-5" />}
                    accent="#E879F9"
                    onClick={() => openLoadout(true)}
                  />
                  {savedRun && savedBuild && (
                    <MenuEntry
                      label="Продолжить"
                      hint={`Этаж ${savedRun.floor.sector} · ${savedBuild.name} · ХП ${Math.max(
                        0,
                        savedRun.player.hp
                      )}/${savedRun.player.maxHp}`}
                      icon={<Play className="w-4 h-4" />}
                      accent="#34D399"
                      onClick={onContinue}
                    />
                  )}
                  {onOpenLan && (
                    <MenuEntry
                      label="Wi-Fi рейд"
                      hint="Одна кнопка: открыть комнату или вставить приглашение"
                      icon={<Wifi className="w-4 h-4" />}
                      accent="#22D3EE"
                      onClick={onOpenLan}
                    />
                  )}
                  <MenuEntry
                    label="База знаний"
                    hint={`${IMPLANT_POOL.length} имплантов · ${QUICKHACK_POOL.length} скриптов · ${Object.keys(WEAPONS).length} стволов`}
                    icon={<BookOpen className="w-4 h-4" />}
                    accent="#38BDF8"
                    onClick={onOpenCodex}
                  />
                  <MenuEntry
                    label="Волк"
                    hint="Внешность, окрас и детали"
                    icon={<UserRound className="w-4 h-4" />}
                    accent="#A78BFA"
                    onClick={onOpenCustomize}
                  />
                  {onOpenEditor && (
                    <MenuEntry
                      label="Редактор уровней"
                      hint="Собрать свой этаж и проверить его"
                      icon={<Box className="w-4 h-4" />}
                      accent="#34D399"
                      onClick={onOpenEditor}
                    />
                  )}
                </nav>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!savedRun) return;
                      if (deleteArmed) {
                        setDeleteArmed(false);
                        onDeleteSave();
                        return;
                      }
                      setDeleteArmed(true);
                      window.setTimeout(() => setDeleteArmed(false), 3000);
                    }}
                    disabled={!savedRun}
                    className={`px-2.5 py-1 text-[11px] border flex items-center gap-1.5 cursor-pointer disabled:opacity-30 disabled:cursor-default ${
                      deleteArmed
                        ? 'bg-red-600 text-stone-950 border-red-400'
                        : 'bg-[#0E1117]/85 text-stone-400 border-[#2A2F3A] hover:text-red-300 hover:border-red-500'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {deleteArmed ? 'Удалить точно?' : 'Стереть сохранение'}
                  </button>
                  <span className="text-[10px] font-mono-num text-stone-500">
                    Этаж {bestStats.bestSector}/{TOTAL_SECTORS} · Убийств {bestStats.bestKills} ·
                    Побед {bestStats.victories}
                  </span>
                </div>
              </div>
            ) : (
              /* ---------------- Loadout ---------------- */
              <div className="space-y-3.5 max-w-lg">
                <button
                  type="button"
                  onClick={() => setView('MAIN')}
                  className="flex items-center gap-1.5 text-xs text-stone-400 hover:text-stone-100 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Назад в меню
                </button>
                <div>
                  <div className="text-[10px] font-mono-num uppercase tracking-[0.32em] text-amber-400/85">
                    {endless ? 'Бесконечный режим' : 'Кампания'}
                  </div>
                  <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#F6F3EB] tracking-tight">
                    {endless ? 'В бесконечность' : 'Новая вылазка'}
                  </h2>
                </div>

                <div className="space-y-1.5">
                  {WOLF_BUILDS.map((b) => {
                    const active = selectedBuild === b.id;
                    const imp = IMPLANTS[b.startingImplant];
                    const wep = WEAPONS[b.startingWeapon];
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBuild(b.id)}
                        className={`relative w-full text-left p-2.5 border-2 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#1A1E27] border-amber-500'
                            : 'bg-[#10131A]/85 border-[#252A35] hover:border-amber-400/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-[#F6F3EB]">
                            {b.name}
                          </span>
                          <span className="text-[10px] font-mono-num text-stone-400 whitespace-nowrap">
                            ХП {b.maxHp / 2} · ОЗУ {b.maxRam}
                          </span>
                        </div>
                        <p className="text-[10px] text-stone-400 leading-snug mt-0.5">
                          {b.subtitle}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-stone-300">
                          <span className="text-amber-300">{wep.name}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-cyan-300">{imp.name}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-fuchsia-300">
                            {QUICKHACKS[b.startingQuickhacks[0]].name}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-xs font-bold text-[#F6F3EB] uppercase tracking-wide">
                      Сложность
                    </h3>
                    <span
                      className="text-[10px] font-mono-num font-bold"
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
                              ? 'bg-[#1A1E27] border-amber-400'
                              : 'bg-[#10131A]/85 border-[#252A35] hover:border-stone-500'
                          }`}
                          style={{ borderLeftColor: d.color, borderLeftWidth: '4px' }}
                        >
                          <div className="font-display text-[11px] font-bold text-[#F6F3EB] flex items-center gap-1.5">
                            {d.id === 'NIGHTMARE' ? (
                              <Skull className="w-3 h-3" />
                            ) : (
                              <Crosshair className="w-3 h-3" />
                            )}
                            {d.name}
                          </div>
                          <div className="text-[9px] text-stone-400 leading-tight mt-0.5 line-clamp-2">
                            {d.subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setEndless((v) => !v)}
                  className={`w-full p-2 border-2 text-left cursor-pointer transition-colors ${
                    endless
                      ? 'bg-[#1B1233] border-fuchsia-400'
                      : 'bg-[#10131A]/85 border-[#252A35] hover:border-stone-500'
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
                          Этажи без конца · синие до 6-го, дальше — раскалённая служебная зона
                        </span>
                      </span>
                    </span>
                    <span
                      className={`shrink-0 px-1.5 py-0.5 text-[10px] font-mono-num font-bold border ${
                        endless
                          ? 'bg-fuchsia-400 text-stone-950 border-[#090A0D]'
                          : 'bg-[#0C0F14] text-stone-400 border-[#2B303B]'
                      }`}
                    >
                      {endless ? 'ВКЛ' : 'ВЫКЛ'}
                    </span>
                  </div>
                </button>

                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <div
                      className="pointer-events-none absolute -inset-1 rounded-md bg-amber-400/20 blur-lg"
                      aria-hidden="true"
                    />
                    <button
                      type="button"
                      onClick={() => onStart(selectedBuild, selectedDifficulty, endless)}
                      className="relative w-full py-3 px-4 bg-gradient-to-r from-amber-400 via-amber-500 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-stone-950 font-display text-base font-bold tracking-wide cursor-pointer whitespace-nowrap"
                    >
                      {endless ? 'Шагнуть в бесконечность' : 'Вниз, на этаж 1'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right: field notes panel */}
          <div className="hidden lg:block lg:col-span-6 xl:col-span-7">
            <div className="ml-auto max-w-[520px] ink-panel relative p-4 space-y-3 bg-[#0A0C11]/70">
              <span className="hud-corner left-2 top-2 border-l-2 border-t-2" aria-hidden="true" />
              <span className="hud-corner right-2 top-2 border-r-2 border-t-2" aria-hidden="true" />
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-amber-300 tracking-wide uppercase">
                  Брифинг
                </h2>
                <span className="text-[10px] font-mono-num text-stone-500">v1.2 · LAN</span>
              </div>
              <p className="text-xs text-stone-300 leading-relaxed">
                Охрана умнеет с каждым этажом: учится уходить с линии огня, обходит с флангов и
                включает Хроно-Спираль. С 7-го этажа начинается раскалённая служебная зона с
                огненными ловушками, а с 8-го в боевых залах режут лазерные коридоры.
              </p>
              <div className="grid grid-cols-2 gap-1.5 text-[10px] text-stone-300">
                <div className="flex items-center gap-2 bg-[#11141B]/90 px-2 py-1.5 border border-[#242935]">
                  <Crosshair className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>WASD + ЛКМ: бой</span>
                </div>
                <div className="flex items-center gap-2 bg-[#11141B]/90 px-2 py-1.5 border border-[#242935]">
                  <ShieldAlert className="w-3.5 h-3.5 text-stone-300 shrink-0" />
                  <span>Пробел: рывок</span>
                </div>
                <div className="flex items-center gap-2 bg-[#11141B]/90 px-2 py-1.5 border border-[#242935]">
                  <Zap className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span>Q / ПКМ: Хроно</span>
                </div>
                <div className="flex items-center gap-2 bg-[#11141B]/90 px-2 py-1.5 border border-[#242935]">
                  <Cpu className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>1-4 / E: кибердека</span>
                </div>
              </div>
              <div className="flex items-start gap-2 bg-[#0E1A1C]/90 px-2 py-1.5 border border-emerald-900/60">
                <Gamepad2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                <span className="text-[10px] leading-snug text-stone-300">
                  Геймпад: стики — движение и прицел, RT — огонь, A — рывок, B — Хроно, X — дека,
                  Y — оружие, LB — Реальность/Сеть, Start — пауза.
                </span>
              </div>
              {savedRun && savedBuild && (
                <div className="flex items-center justify-between gap-2 bg-[#101A15]/90 border border-emerald-700/60 px-2.5 py-2">
                  <div className="min-w-0">
                    <div className="font-display text-[11px] font-bold text-emerald-300">
                      Сохранённая вылазка
                    </div>
                    <div className="text-[10px] font-mono-num text-stone-400 truncate">
                      Этаж {savedRun.floor.sector}/{TOTAL_SECTORS} · {savedBuild.name} ·{' '}
                      {savedDiff.name}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onContinue}
                    className="shrink-0 px-2.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-display text-[11px] font-bold cursor-pointer flex items-center gap-1"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    Продолжить
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Footer strip */}
      <footer className="relative z-20 px-4 sm:px-7 lg:px-10 pb-3 flex items-center justify-between gap-3 text-[10px] font-mono-num text-stone-500">
        <span>
          {TOTAL_SECTORS} этажей · {Object.keys(ENEMY_IMPLANTS).length} имплантов охраны · рейд по
          Wi-Fi
        </span>
        <span className="hidden sm:inline">RedLife · Neon Noir Edition</span>
      </footer>
    </div>
  );
};
