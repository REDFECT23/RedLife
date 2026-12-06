import React, { useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Cpu,
  Heart,
  Info,
  KeyRound,
  Music,
  Pause,
  Settings,
  Shield,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  AUGMENTS,
  AUG_SLOT_LABELS,
  AUG_SLOT_ORDER,
  DIFFICULTIES,
  ENEMY_IMPLANTS,
  getImplantStrain,
  IMPLANTS,
  IMPLANT_POOL,
  KEY_COLORS,
  QUICKHACKS,
  WEAPONS,
  weaponDropChance,
  weaponGimmick,
  weaponTraitChips,
} from '../game/data';
import { HoveredItemDetails, HudSnapshot, ImplantId, QuickhackId, WeaponId } from '../game/types';
import { HoverTip } from './HoverTip';

const AVATAR_IMG = `${import.meta.env.BASE_URL}src/assets/images/wolf_avatar_ink_1795857826913.jpg`;

const WEAPON_SHORT_NAMES: Record<WeaponId, string> = {
  REVOLVER: 'Револьвер',
  SMG: 'ПП',
  SHOTGUN: 'Обрез',
  PLASMA_RIFLE: 'Плазмоган',
  RAILGUN: 'Рейлган',
  BURST_RIFLE: 'Винтовка',
  NEON_KATANA: 'Катана',
  GRAVITY_MAUL: 'Грави-молот',
  PLASMA_SCYTHE: 'Коса',
  ARC_WHIP: 'Тесла-хлыст',
  PRISM_LANCE: 'Призма',
  TESLA_COIL: 'Тесла',
  HELLFIRE_CANNON: 'Геенна',
  SPORE_SPITTER: 'Споромёт',
  SEEKER_HORNETS: 'Шершни',
  NEON_GLAIVE: 'Глеф',
  VOIDFANG_GAUNTLET: 'Кулак',
  SCRAP_PISTOL: 'Скрап',
  JUNK_SHOTGUN: 'Мусор',
  SPLIT_FANG: 'Раскол',
  FROST_LANCE: 'Иней',
  NANO_SWARM: 'Чума',
  GRAV_HARPOON: 'Гарпун',
  GLASS_CANNON: 'Осколок',
  SEISMO_CANNON: 'Разлом',
  SPARK_KNUCKLES: 'Искра',
  LEECH_BLADE: 'Пиявка',
  BOOMERANG_CUTTER: 'Бумеранг',
  CLUSTER_MORTAR: 'Гроздь',
  VOID_RICOCHET: 'Бильярд',
  GRAV_LAUNCHER: 'Коллапс',
  PHASE_NEEDLE: 'Иглы',
  CHAIN_LIGHTNING: 'Вольт',
  SNAKE_DRIVER: 'Синус',
  HYPER_RAM: 'Разгон',
  ORBITAL_TESLA: 'Глория',
  GRAV_SLINGSHOT: 'Праща',
  HEX_REPEATER: 'Ковка',
  PHASE_BOOMERANG: 'Фаза',
  RING_BLASTER: 'Ореол',
  SPIRAL_REPEATER: 'Вьюга',
  BURST_CARBINE: 'Триада',
  NAIL_STORM: 'Град',
  HEAVY_BOLTER: 'Молот',
  ION_TORPEDO: 'Прилив',
  FAN_ARRAY: 'Трилистник',
  MIRROR_TWIN: 'Эхо-2',
  TRI_VOLLEY: 'Триада-2',
  SEEKER_FAN: 'Гнездо',
  GRAVITY_RING: 'Коллапс-2',
};

/** Full-bleed tint + scanlines for the active sector mutation. */
export const SectorMutationOverlay: React.FC<{ hud: HudSnapshot }> = ({ hud }) => {
  const m = hud.sectorMutation;
  if (!m) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden select-none">
      <div
        className="sector-mutation-vignette absolute inset-0 opacity-70"
        style={{
          boxShadow: `inset 0 0 90px 18px ${m.color}44, inset 0 0 24px 2px ${m.color}33`,
        }}
      />
      <div
        className="sector-mutation-scan absolute inset-x-0 h-16 opacity-[0.14]"
        style={{
          background: `linear-gradient(180deg, transparent, ${m.color}, transparent)`,
        }}
      />
      <div
        className="sector-mutation-tint absolute inset-0 opacity-[0.055]"
        style={{ backgroundColor: m.color }}
      />
      <div
        className="absolute inset-0 border-2"
        style={{ borderColor: `${m.color}55` }}
      />
    </div>
  );
};

/** A persistent ticker: the sector rule stays readable after the banner fades. */
export const SectorMutationBadge: React.FC<{ hud: HudSnapshot }> = ({ hud }) => {
  const m = hud.sectorMutation;
  if (!m) return null;
  return (
    <div
      className="pointer-events-none absolute z-20 max-w-[240px] sm:max-w-[300px]"
      style={{
        top: 'max(122px, calc(env(safe-area-inset-top) + 118px))',
        left: 'max(8px, env(safe-area-inset-left))',
      }}
    >
      <div
        className="sector-mutation-badge px-2 py-1.5 border bg-[#0B0D12]/90 backdrop-blur-sm"
        style={{
          borderColor: `${m.color}88`,
          boxShadow: `0 0 22px -6px ${m.color}, inset 0 0 18px -12px ${m.color}`,
        }}
      >
        <div className="flex items-center gap-1.5 leading-none">
          <span
            className="text-[9px] font-mono-num font-bold uppercase tracking-wider"
            style={{ color: `${m.color}` }}
          >
            ⚡ МУТАЦИЯ ЭТАЖА
          </span>
        </div>
        <div
          className="font-display text-[11px] font-bold leading-tight mt-0.5 truncate"
          style={{ color: m.color, textShadow: `0 0 12px ${m.color}99` }}
        >
          {m.name}
        </div>
        <div className="flex flex-wrap gap-1 mt-1">
          {m.chips.map((chip) => (
            <span
              key={chip}
              className="px-1 py-px text-[8px] font-mono-num font-bold border"
              style={{
                color: m.color,
                borderColor: `${m.color}55`,
                backgroundColor: `${m.color}18`,
              }}
            >
              {chip}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};

interface TopHudBarProps {
  hud: HudSnapshot;
  muted: boolean;
  musicMuted: boolean;
  isFullscreenCamera?: boolean;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onOpenSettings: () => void;
  onOpenCodex: () => void;
  onInspectEnemyImplant?: () => void;
  onPause: () => void;
}

export const TopHudBar: React.FC<TopHudBarProps> = ({
  hud,
  muted,
  musicMuted,
  isFullscreenCamera = false,
  onToggleMute,
  onToggleMusic,
  onOpenSettings,
  onOpenCodex,
  onInspectEnemyImplant,
  onPause,
}) => {
  const [avatarErr, setAvatarErr] = useState(false);

  const fullHearts = Math.floor(hud.hp / 2);
  const hasHalfHeart = hud.hp % 2 === 1;
  const maxHearts = Math.ceil(hud.maxHp / 2);
  const fullShields = Math.ceil(hud.shield / 2);

  const hasDebuff =
    hud.activeDebuffs.jam > 0 ||
    hud.activeDebuffs.ramLock > 0 ||
    hud.activeDebuffs.servoLock > 0;

  const panelOpacity = isFullscreenCamera ? 'bg-[#12141A]/85 backdrop-blur-sm' : '';

  return (
    <div className="w-full max-w-[1280px] flex items-stretch justify-between gap-2.5 select-none shrink-0 pointer-events-auto">
      {/* Top Left: Portrait, Hearts, Shields, Creds & Sector */}
      <div className={`ink-panel ${panelOpacity} px-3 py-2 flex items-center gap-3 min-w-0`}>
        <div className="w-11 h-11 shrink-0 border-2 border-[#090A0D] bg-stone-900 overflow-hidden ring-1 ring-amber-400/60 shadow-[0_0_16px_-2px_rgba(245,158,11,0.75)]">
          {!avatarErr ? (
            <img
              src={AVATAR_IMG}
              alt="Портрет Волка"
              referrerPolicy="no-referrer"
              onError={() => setAvatarErr(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center font-display text-amber-400">
              В
            </div>
          )}
        </div>

        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-1" title={`Здоровье: ${hud.hp}/${hud.maxHp}`}>
              {Array.from({ length: maxHearts }).map((_, idx) => {
                const filled = idx < fullHearts;
                const half = idx === fullHearts && hasHalfHeart;
                return (
                  <Heart
                    key={idx}
                    className={`w-4 h-4 ${
                      filled
                        ? 'text-red-500 fill-red-500 drop-shadow-[0_0_5px_rgba(239,68,68,0.65)]'
                        : half
                        ? 'text-red-500 fill-red-500/45'
                        : 'text-stone-600'
                    }`}
                  />
                );
              })}
              <span className="text-xs font-mono-num text-stone-300 ml-1">
                {hud.hp}/{hud.maxHp}
              </span>
            </div>

            {hud.shield > 0 && (
              <div className="flex items-center gap-1 text-sky-400" title={`Броня: ${hud.shield}`}>
                {Array.from({ length: fullShields }).map((_, idx) => (
                  <Shield key={idx} className="w-4 h-4 fill-sky-400/70 text-sky-300" />
                ))}
                <span className="text-xs font-mono-num">{hud.shield}</span>
              </div>
            )}

            <span className="text-xs font-mono-num text-amber-400 font-bold">
              {hud.creds} ₽
            </span>

            <span
              className="flex items-center gap-1.5 text-xs font-mono-num font-bold"
              title={`Ключи для сейфов. Цвет ключа = этаж. На этом этаже нужен ${KEY_COLORS[hud.sectorKeyColor]?.name.toLowerCase()} ключ.`}
            >
              {hud.keyItems.filter((k) => k.count > 0).map((k) => (
                <span
                  key={k.color}
                  className="flex items-center gap-0.5"
                  style={{ color: k.hex }}
                  title={`${k.name} ключ ×${k.count}`}
                >
                  <KeyRound className="w-3.5 h-3.5" style={{ color: k.hex }} />
                  {k.count}
                </span>
              ))}
              {hud.keys === 0 && (
                <span className="flex items-center gap-1 text-stone-500">
                  <KeyRound className="w-3.5 h-3.5" />0
                </span>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-stone-400 truncate">
            <span
              title={hud.isEndless ? 'Бесконечный режим' : undefined}
              className={`px-1.5 py-0.5 bg-[#1B1F29] border text-[10px] font-mono-num font-bold shrink-0 shadow-[0_0_12px_-4px_rgba(245,158,11,0.9)] ${
                hud.isEndless
                  ? 'border-fuchsia-400/70 text-fuchsia-300'
                  : 'border-amber-500/50 text-amber-300'
              }`}
            >
              {hud.isEndless ? `∞ ${hud.sector}` : `${hud.sector}/${hud.totalSectors}`}
            </span>
            <span
              title="Слой реальности. G / LB — переключить между Реальностью и Сетью"
              className={`px-1.5 py-0.5 text-[10px] font-mono-num font-bold shrink-0 border ${
                hud.layer === 'NET'
                  ? 'bg-white text-stone-950 border-white shadow-[0_0_10px_rgba(255,255,255,0.5)]'
                  : 'bg-[#0F172A] text-cyan-300 border-cyan-700/70'
              }`}
            >
              {hud.layer === 'NET' ? 'СЕТЬ' : 'REAL'}
            </span>
            <span className="text-stone-200 font-medium truncate">{hud.sectorName}</span>
            {hud.sectorMutation && (
              <span
                className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold shrink-0 border"
                style={{
                  color: hud.sectorMutation.color,
                  borderColor: `${hud.sectorMutation.color}99`,
                  backgroundColor: `${hud.sectorMutation.color}22`,
                  boxShadow: `0 0 12px -4px ${hud.sectorMutation.color}`,
                }}
                title={`${hud.sectorMutation.subtitle}\n${hud.sectorMutation.chips.join(' · ')}`}
              >
                МУТАЦИЯ · {hud.sectorMutation.name}
              </span>
            )}
            <span aria-hidden="true">·</span>
            <span
              className="text-[11px] font-medium shrink-0"
              style={{ color: DIFFICULTIES[hud.difficultyId]?.color ?? '#F59E0B' }}
            >
              {DIFFICULTIES[hud.difficultyId]?.name}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num shrink-0">Нейтр.: {hud.kills}</span>
            {hud.combo > 1 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-400 font-bold font-mono-num shrink-0">
                  Комбо x{hud.combo}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Center: Incoming Enemy Hack / Boss Bar / Debuffs / Chrono Slow / Banner */}
      <div className="hidden md:flex flex-1 items-center justify-center px-1 min-w-0">
        {hud.incomingHack ? (
          <div className="w-full max-w-md ink-panel px-4 py-2 border-rose-500 bg-[#261119]/95 space-y-1">
            <div className="flex items-center justify-between text-xs gap-2">
              <span className="font-display font-bold text-rose-300 flex items-center gap-1.5 truncate">
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                ВЗЛОМ: {hud.incomingHack.name} ({hud.incomingHack.sourceName})
              </span>
              <span className="font-mono-num text-rose-200 font-bold shrink-0">
                {Math.round(hud.incomingHack.progress * 100)}%
              </span>
            </div>
            <div className="w-full h-2 bg-stone-950 border border-[#090A0D]">
              <div
                className="h-full transition-[width] duration-75"
                style={{
                  width: `${Math.round(hud.incomingHack.progress * 100)}%`,
                  backgroundColor: hud.incomingHack.color,
                }}
              />
            </div>
          </div>
        ) : hud.bossName ? (
          <div className={`w-full max-w-md ink-panel ${panelOpacity} px-4 py-1.5 space-y-1`}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-display text-sm font-bold text-red-400 tracking-wide truncate">
                {hud.bossName}
              </span>
              <span className="font-mono-num text-stone-300 shrink-0 ml-2">
                {Math.max(0, Math.round(hud.bossHp))} / {hud.bossMaxHp}
              </span>
            </div>
            <div className="w-full h-2.5 bg-stone-900 border border-[#090A0D]">
              <div
                className="h-full bg-red-500 transition-[width] duration-75"
                style={{
                  width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100))}%`,
                }}
              />
            </div>
            {(hud.bossImplants.length > 0 || hud.enemySlowPercent > 0) && (
              <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                <div className="flex items-center gap-1 flex-wrap">
                  {hud.bossImplants.map((impId) => {
                    const def = ENEMY_IMPLANTS[impId];
                    if (!def) return null;
                    return (
                      <button
                        key={impId}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={onInspectEnemyImplant}
                        title={`${def.name}: ${def.description}`}
                        className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#14161D] hover:bg-[#1E222E] border border-[#2B303C] text-stone-200 cursor-pointer"
                        style={{ borderBottomColor: def.color, borderBottomWidth: '2px' }}
                      >
                        {def.shortLabel}
                      </button>
                    );
                  })}
                </div>
                {hud.enemySlowPercent > 0 && (
                  <span className="text-[11px] font-mono-num font-bold text-purple-300">
                    ЗАМЕДЛЕНИЕ -{hud.enemySlowPercent}% [Q]
                  </span>
                )}
              </div>
            )}
          </div>
        ) : hasDebuff ? (
          <div className="ink-panel px-4 py-2 border-amber-500 bg-[#241815]/95 text-xs text-amber-200 flex items-center gap-2 max-w-lg truncate">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="truncate">
              Активный сбой:{' '}
              {[
                hud.activeDebuffs.jam > 0 && `Сбой оптики (${hud.activeDebuffs.jam.toFixed(1)}с)`,
                hud.activeDebuffs.ramLock > 0 &&
                  `Перегрузка ОЗУ (${hud.activeDebuffs.ramLock.toFixed(1)}с)`,
                hud.activeDebuffs.servoLock > 0 &&
                  `Блок серво (${hud.activeDebuffs.servoLock.toFixed(1)}с)`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
        ) : hud.enemySlowPercent > 0 ? (
          <div className="ink-panel px-4 py-2 border-purple-500 bg-[#1B1328]/95 text-xs text-purple-200 font-medium text-center max-w-lg truncate">
            Вражеское Хроно-поле: -{hud.enemySlowPercent}% скорости · Нажмите [Q] для перехвата!
          </div>
        ) : hud.chronoResisted ? (
          <div className="ink-panel px-4 py-2 border-cyan-500 bg-[#11202A]/95 text-xs text-cyan-200 font-medium text-center max-w-lg truncate">
            Хроно-поле противника нейтрализовано — темп боя за вами!
          </div>
        ) : hud.bannerMessage ? (
          <div className="ink-panel-amber px-4 py-2 text-xs sm:text-sm text-amber-200 font-medium text-center max-w-lg truncate">
            {hud.bannerMessage}
          </div>
        ) : hud.hoveredPrompt ? (
          <div className="ink-panel px-4 py-2 text-xs text-amber-300 font-medium text-center truncate">
            {hud.hoveredPrompt}
          </div>
        ) : (
          <div className="text-xs text-stone-400 text-center bg-[#101217]/75 px-3 py-1 border border-[#242833] flex items-center justify-center gap-2">
            <span
              className={`font-mono-num font-bold px-1.5 py-0.5 border shrink-0 ${
                hud.layer === 'NET'
                  ? 'bg-white text-stone-950 border-white'
                  : 'bg-[#1B1E26] text-cyan-300 border-[#2D313B]'
              }`}
            >
              {hud.layer === 'NET' ? 'СЕТЬ' : 'РЕАЛЬНОСТЬ'}
            </span>
            <span>
              {hud.layer === 'NET'
                ? hud.roomCleared
                  ? `Digital-пушки · узлов осталось: ${hud.netNodesRemaining} · G — назад`
                  : 'Охрана жива — выход из Сети закрыт · G — назад'
                : hud.roomCleared
                ? 'Комната зачищена · Выберите дверь на карте · G — Сеть'
                : 'Бой с полицией · G — уйти в Сеть'}
            </span>
          </div>
        )}
      </div>

      {/* Top Right: TBOI Minimap + Codex/Settings/Audio/Pause */}
      <div className={`ink-panel ${panelOpacity} px-2.5 py-1.5 flex items-center gap-2 shrink-0`}>
        <div className="relative w-24 h-12 bg-[#0D0E12] border border-[#292D36] overflow-hidden">
          {hud.minimapRooms.map((r) => {
            if (!r.visited && !r.adjacentToVisited) return null;
            const cur = hud.minimapRooms.find((m) => m.isCurrent);
            const dx = r.gx - (cur?.gx ?? 0);
            const dy = r.gy - (cur?.gy ?? 0);
            const px = 42 + dx * 14;
            const py = 20 + dy * 10;
            if (px < -10 || px > 96 || py < -10 || py > 50) return null;

            let bg = r.visited ? 'bg-stone-500' : 'bg-stone-800';
            if (r.type === 'BOSS') bg = 'bg-red-500';
            else if (r.type === 'IMPLANT_LAB') bg = 'bg-cyan-400';
            else if (r.type === 'SHOP') bg = 'bg-amber-400';
            else if (r.type === 'VAULT') bg = 'bg-yellow-300';
            else if (r.type === 'TRAP') bg = 'bg-orange-400';
            if (r.isCurrent) bg = 'bg-white';

            return (
              <div
                key={r.key}
                style={{
                  left: `${px}px`,
                  top: `${py}px`,
                  ...(r.locked && r.keyColor
                    ? { borderColor: KEY_COLORS[r.keyColor].color }
                    : {}),
                }}
                title={
                  r.locked
                    ? `Закрытый Сейф (нужен ${
                        KEY_COLORS[r.keyColor ?? hud.sectorKeyColor]?.name.toLowerCase() ?? 'цветной'
                      } ключ)`
                    : undefined
                }
                className={`absolute w-3 h-2 border ${
                  r.locked ? 'border-yellow-400' : 'border-[#090A0D]'
                } ${bg} ${!r.visited && !r.locked ? 'opacity-50' : ''}`}
              />
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onOpenCodex}
            title="Справочник имплантов и кибердеки [I]"
            className="p-1.5 bg-[#1B1E26] hover:bg-[#252A35] text-cyan-300 border border-[#090A0D] cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onOpenSettings}
            title="Настройки камеры и звука"
            className="p-1.5 bg-[#1B1E26] hover:bg-[#252A35] text-stone-200 border border-[#090A0D] cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleMusic}
            title={musicMuted ? 'Включить музыку [M]' : 'Выключить музыку [M]'}
            className={`p-1.5 border border-[#090A0D] cursor-pointer ${
              musicMuted
                ? 'bg-[#16181E] text-stone-500 hover:text-stone-300'
                : 'bg-[#1B1E26] hover:bg-[#252A35] text-amber-400'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleMute}
            title={muted ? 'Включить весь звук' : 'Выключить весь звук'}
            className="p-1.5 bg-[#1B1E26] hover:bg-[#252A35] text-stone-200 border border-[#090A0D] cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onPause}
            title="Пауза и сохранение (Esc)"
            className="col-span-2 py-1 px-1.5 bg-[#1B1E26] hover:bg-[#252A35] text-stone-200 border border-[#090A0D] cursor-pointer flex items-center justify-center gap-1 text-[10px] font-medium"
          >
            <Pause className="w-3 h-3" />
            <span>Пауза</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const PickupInspectorCard: React.FC<{ details: HoveredItemDetails }> = ({ details }) => {
  return (
    <div
      className="ink-panel bg-[#101319]/95 px-4 py-2.5 max-w-lg w-full pointer-events-none border-2"
      style={{ borderColor: details.color }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-2.5 h-2.5 shrink-0 border border-[#090A0D]"
            style={{ backgroundColor: details.color }}
          />
          <span className="font-display text-sm font-bold text-[#F6F3EB] truncate">
            {details.title}
          </span>
          <span className="text-[11px] text-stone-400 truncate">{details.subtitle}</span>
        </div>
        {details.price !== undefined && details.price > 0 && (
          <span
            className={`text-xs font-mono-num font-bold shrink-0 ${
              details.affordable ? 'text-amber-400' : 'text-red-400'
            }`}
          >
            {details.price} ₽ {details.affordable ? '' : '(Мало ₽)'}
          </span>
        )}
        {details.keyCost !== undefined && details.keyCost > 0 && (
          <span
            className="text-xs font-mono-num font-bold shrink-0"
            style={{ color: details.keyColorHex ?? '#FACC15' }}
          >
            {details.keyCost} ключ(а)
          </span>
        )}
      </div>
      {details.chips && details.chips.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1.5">
          {details.chips.map((chip) => (
            <span
              key={chip.label}
              className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#0C0F14] border border-[#2B303B]"
              style={{ color: chip.color }}
            >
              {chip.label}
            </span>
          ))}
        </div>
      )}
      <p className="text-xs text-stone-200 mt-1 leading-snug">{details.description}</p>
    </div>
  );
};

interface BottomHudBarProps {
  hud: HudSnapshot;
  isFullscreenCamera?: boolean;
  onToggleChrono: () => void;
  onToggleCyberdeck: () => void;
  onCastQuickhack: (index: number) => void;
  onSelectWeapon: (w: WeaponId) => void;
  onInspectImplant: (id: ImplantId) => void;
  onInspectQuickhack: (id: QuickhackId) => void;
  onOpenCodex: () => void;
  onOpenRig: () => void;
}

export const BottomHudBar: React.FC<BottomHudBarProps> = ({
  hud,
  isFullscreenCamera = false,
  onToggleChrono,
  onToggleCyberdeck,
  onCastQuickhack,
  onSelectWeapon,
  onInspectImplant,
  onInspectQuickhack,
  onOpenCodex,
  onOpenRig,
}) => {
  const panelOpacity = isFullscreenCamera ? 'bg-[#12141A]/85 backdrop-blur-sm' : '';
  const currentWeapon = WEAPONS[hud.weapon];
  const currentGimmick = weaponGimmick(currentWeapon);

  return (
    <div className="w-full max-w-[1280px] grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-stretch select-none shrink-0 pointer-events-auto">
      {/* Chrono-Spiral (Time-Slow) & Weapon */}
      <div className={`lg:col-span-4 ink-panel ${panelOpacity} px-3 py-2 flex flex-col gap-1.5 min-w-0 overflow-hidden`}>
        <div className="flex items-center justify-between gap-3 min-w-0">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onToggleChrono}
          className={`min-w-0 flex-1 text-left px-2.5 py-1.5 border-2 cursor-pointer transition-colors ${
            hud.chronoActive
              ? 'bg-cyan-950/80 border-cyan-400 text-cyan-200'
              : hud.enemySlowPercent > 0
              ? 'bg-[#211530] border-purple-400 text-purple-200'
              : 'bg-[#161920] border-[#2B303B] hover:border-cyan-500/70 text-stone-200'
          }`}
        >
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-display font-bold tracking-wide whitespace-nowrap">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              Хроно-Спираль [Q]
            </span>
            <span className="font-mono-num text-[11px]">
              {hud.chronoActive
                ? 'АКТИВНО'
                : hud.enemySlowPercent > 0
                ? `-${hud.enemySlowPercent}%`
                : `${Math.round(hud.chronoEnergy)}%`}
            </span>
          </div>
          <div className="w-full h-1.5 bg-stone-900 mt-1.5 border border-[#090A0D]">
            <div
              className={`h-full transition-[width] duration-75 ${
                hud.chronoActive ? 'bg-cyan-300' : 'bg-cyan-500'
              }`}
              style={{ width: `${Math.round((hud.chronoEnergy / hud.maxChronoEnergy) * 100)}%` }}
            />
          </div>
        </button>

        {/* Weapons */}
        <div className="flex flex-col gap-1 min-w-0 items-end shrink-0">
          <div className="flex flex-wrap justify-end gap-1 max-w-[210px]">
            {hud.unlockedWeapons.map((wId) => {
              const active = hud.weapon === wId;
              const def = WEAPONS[wId];
              return (
                <HoverTip
                  key={wId}
                  className="inline-flex"
                  data={{
                    title: def.name,
                    subtitle: def.melee
                      ? `Ближний бой · ${def.damage} УРН · ${def.fireRate}/с`
                      : `Урон ${def.damage}${def.pellets > 1 ? `×${def.pellets}` : ''} · ${def.fireRate}/с`,
                    description:
                      weaponGimmick(def) || 'Стандартный ствол без особых свойств.',
                    color: def.color,
                    chips: [
                      ...weaponTraitChips(def),
                      {
                        label: `ШАНС ${Math.round(weaponDropChance(wId) * 100)}%`,
                        color: '#E879F9',
                      },
                    ],
                    footer: active
                      ? 'Уже в лапах · [R] — следующий ствол'
                      : 'Нажмите, чтобы взять в лапы · [R] — следующий',
                  }}
                >
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onSelectWeapon(wId)}
                    className={`px-2 py-1 text-xs font-display font-bold border cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-amber-500 text-stone-950 border-[#090A0D]'
                        : 'bg-[#171A22] text-stone-400 border-[#2B303B] hover:text-stone-200'
                    }`}
                  >
                    {WEAPON_SHORT_NAMES[wId] ?? def.name}
                  </button>
                </HoverTip>
              );
            })}
          </div>
          <div className="text-[11px] text-stone-400 font-mono-num text-right">
            {currentWeapon.name} · [R]
          </div>
        </div>
        </div>
        {currentGimmick && (
          <div
            className="text-[10px] leading-tight"
            style={{ color: currentWeapon.color }}
          >
            {currentGimmick}
          </div>
        )}
      </div>

      {/* Center: Cyberdeck RAM & 4 Quickhack Slots */}
      <div className={`lg:col-span-5 ink-panel ${panelOpacity} px-3 py-1.5 flex flex-col justify-between gap-1`}>
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span
              className={`font-display font-bold flex items-center gap-1 whitespace-nowrap ${
                hud.activeDebuffs.ramLock > 0 ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              Кибердека · ОЗУ {Math.floor(hud.ram)}/{hud.maxRam}
              {hud.activeDebuffs.ramLock > 0 ? ' (ЗАТОРМ.)' : ''}
            </span>
            <div className="hidden sm:flex items-center gap-0.5">
              {Array.from({ length: hud.maxRam }).map((_, i) => (
                <span
                  key={i}
                  className={`w-2 h-2.5 border border-[#090A0D] ${
                    i < Math.floor(hud.ram) ? 'bg-emerald-400' : 'bg-stone-800'
                  }`}
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onToggleCyberdeck}
            className="px-2 py-0.5 text-[11px] font-medium bg-[#182228] hover:bg-[#1E2E36] text-cyan-300 border border-cyan-700 cursor-pointer whitespace-nowrap shrink-0"
          >
            Тактический взлом [E]
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {hud.quickhacks.map((qId, idx) => {
            const q = QUICKHACKS[qId];
            const cd = hud.quickhackCooldowns[qId] ?? 0;
            const enoughRam = hud.ram >= q.ramCost;
            const selected = hud.selectedQuickhackIndex === idx;
            return (
              <HoverTip
                key={qId}
                className="block min-w-0"
                data={{
                  title: q.name,
                  subtitle: `Скрипт кибердеки · ${q.ramCost} ОЗУ · КД ${q.cooldown}с`,
                  description: q.description,
                  color: q.color,
                  chips: [
                    { label: `ОЗУ ${q.ramCost}`, color: q.color },
                    { label: `КД ${q.cooldown}с`, color: '#94A3B8' },
                    ...(q.aoeRadius > 0
                      ? [{ label: `ЗОНА ${q.aoeRadius}px`, color: '#A78BFA' }]
                      : []),
                  ],
                  footer: cd > 0 ? `Перезарядка ещё ${cd.toFixed(1)}с` : 'Нажмите, чтобы загрузить скрипт',
                }}
              >
              <div
                className={`relative border transition-colors ${
                  selected
                    ? 'bg-[#1F2530] border-amber-400'
                    : 'bg-[#151820] border-[#2B303B] hover:border-stone-500'
                } ${!enoughRam || cd > 0 ? 'opacity-65' : ''}`}
              >
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onCastQuickhack(idx)}
                  className="w-full px-2 py-1 text-left cursor-pointer"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono-num pr-3">
                    <span className="text-stone-400">[{idx + 1}]</span>
                    <span style={{ color: q.color }}>
                      {cd > 0 ? `${cd.toFixed(1)}с` : `${q.ramCost} ОЗУ`}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-stone-100 truncate">
                    {q.name}
                  </div>
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onInspectQuickhack(qId);
                  }}
                  title={`Подробнее: ${q.name}`}
                  className="absolute top-0.5 right-0.5 p-0.5 text-stone-400 hover:text-cyan-300 cursor-pointer"
                >
                  <Info className="w-3 h-3" />
                </button>
              </div>
              </HoverTip>
            );
          })}
        </div>
      </div>

      {/* Right: Active Clickable Implants */}
      <div className={`lg:col-span-3 ink-panel ${panelOpacity} px-3 py-1.5 flex flex-col justify-between`}>
        <div className="flex items-center justify-between text-xs text-stone-400 gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onOpenCodex}
              title="Открыть справочник имплантов [I]"
              className="font-display font-bold text-stone-200 hover:text-amber-300 flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>
                Импланты ({hud.implants.length}/{IMPLANT_POOL.length})
              </span>
              <Info className="w-3 h-3 text-amber-400" />
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={onOpenRig}
              title="Схема тела: перетащи импланты в разъёмы [B]"
              className={`px-1.5 py-0.5 text-[10px] font-display font-bold border cursor-pointer whitespace-nowrap ${
                hud.rigOverload > 0
                  ? 'bg-rose-950/80 text-rose-300 border-rose-500/60'
                  : 'bg-[#161922] text-cyan-300 border-[#2C313D] hover:border-cyan-500/70'
              }`}
            >
              Тело {hud.rigInstalled}/{hud.rigCapacity}
              {hud.rigOverload > 0 ? ` +${hud.rigOverload}` : ''}
            </button>
          </div>
          <span className="font-mono-num text-[11px]">
            Рывок: {hud.dashReadyRatio >= 1 ? 'Готов' : `${Math.round(hud.dashReadyRatio * 100)}%`}
          </span>
        </div>
        {/* Slotted augmentations: one per body part, strain feeds cyberpsychosis. */}
        <div className="mt-1">
          <div className="flex items-center justify-between text-[10px] text-stone-400 gap-2">
            <span className="font-display font-bold text-stone-300">Аугментации</span>
            <span
              className={`font-mono-num ${
                hud.psychosis > 0
                  ? 'text-rose-400'
                  : hud.augmentStrain >= hud.augmentCapacity
                  ? 'text-amber-300'
                  : 'text-stone-400'
              }`}
              title={`Нагрузка на тело: аугментации + импланты (импланты дают +${hud.implantStrain}). Свыше лимита начинается киберпсихоз: +урон, но глюки и искажение управления.`}
            >
              Нагрузка {hud.augmentStrain}/{hud.augmentCapacity}
              {hud.implantStrain > 0 ? ` (имп +${hud.implantStrain})` : ''}
              {hud.psychosis > 0 ? ` · ПСИХОЗ ${Math.round(hud.psychosis * 100)}%` : ''}
            </span>
          </div>
          <div className="flex items-center gap-1 mt-0.5">
            {AUG_SLOT_ORDER.map((slot) => {
              const augId = hud.augments[slot];
              const def = augId ? AUGMENTS[augId] : null;
              return (
                <div
                  key={slot}
                  title={
                    def
                      ? `${AUG_SLOT_LABELS[slot]} · ${def.name}: ${def.bonus}, но ${def.drawback} (нагрузка ${def.strain})`
                      : `${AUG_SLOT_LABELS[slot]}: слот свободен`
                  }
                  className={`flex-1 px-1 py-0.5 text-[9px] border text-center truncate ${
                    def
                      ? 'bg-[#161922] border-[#2C313D] text-stone-200'
                      : 'bg-[#0F1218] border-dashed border-[#252A34] text-stone-600'
                  }`}
                  style={def ? { borderBottomColor: def.color, borderBottomWidth: '2px' } : undefined}
                >
                  {AUG_SLOT_LABELS[slot]}
                </div>
              );
            })}
          </div>
          {hud.augmentStrain > 0 && (
            <div className="h-1 mt-1 bg-[#0F1218] border border-[#252A34]">
              <div
                className={hud.psychosis > 0 ? 'h-full bg-rose-500' : 'h-full bg-amber-400'}
                style={{
                  width: `${Math.min(
                    100,
                    (hud.augmentStrain / Math.max(1, hud.augmentCapacity)) * 100
                  )}%`,
                }}
              />
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 flex-wrap mt-1 max-h-12 overflow-y-auto pr-0.5">
          {hud.implants.map((impId) => {
            const imp = IMPLANTS[impId];
            if (!imp) return null;
            return (
              <HoverTip
                key={impId}
                className="inline-flex max-w-[125px]"
                data={{
                  title: imp.name,
                  subtitle: `${imp.slotLabel} · ${imp.rarity}`,
                  description: imp.description,
                  color: imp.color,
                  chips: [
                    { label: `НАГРУЗКА +${getImplantStrain(impId)}`, color: '#FBBF24' },
                  ],
                  footer: 'Нажмите, чтобы открыть в базе',
                }}
              >
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onInspectImplant(impId)}
                className="px-1.5 py-0.5 text-[10px] bg-[#161922] hover:bg-[#222736] border border-[#2C313D] text-stone-200 truncate max-w-[125px] cursor-pointer"
                style={{ borderBottomColor: imp.color, borderBottomWidth: '2px' }}
              >
                {imp.name}
              </button>
              </HoverTip>
            );
          })}
        </div>
      </div>
    </div>
  );
};
