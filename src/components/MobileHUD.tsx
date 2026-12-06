import React, { useState } from 'react';
import {
  ChevronsRight,
  Cpu,
  Heart,
  KeyRound,
  Layers,
  Pause,
  RefreshCw,
  Settings,
  Shield,
  Zap,
} from 'lucide-react';
import { QUICKHACKS, WEAPONS, weaponGimmick } from '../game/data';
import { HudSnapshot, WeaponId } from '../game/types';
import { CyberJoystick } from './CyberJoystick';

const AVATAR_IMG = `${import.meta.env.BASE_URL}src/assets/images/wolf_avatar_ink_1795857826913.jpg`;

const WEAPON_SHORT_NAMES: Record<WeaponId, string> = {
  REVOLVER: 'Револьвер',
  SMG: 'ПП',
  SHOTGUN: 'Обрез',
  PLASMA_RIFLE: 'Плазмоган',
  RAILGUN: 'Рейлган',
  BURST_RIFLE: 'Винтовка',
  NEON_KATANA: 'Катана',
  GRAVITY_MAUL: 'Молот',
  PLASMA_SCYTHE: 'Коса',
  ARC_WHIP: 'Хлыст',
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
  FAN_ARRAY: 'Веер',
  MIRROR_TWIN: 'Эхо',
  TRI_VOLLEY: 'Залп',
  SEEKER_FAN: 'Рой',
  GRAVITY_RING: 'Кольцо',
};

/* ------------------------------------------------------------------ */
/* Compact floating top bar for phones                                 */
/* ------------------------------------------------------------------ */

interface MobileTopBarProps {
  hud: HudSnapshot;
  onPause: () => void;
  onOpenSettings: () => void;
}

export const MobileTopBar: React.FC<MobileTopBarProps> = ({ hud, onPause, onOpenSettings }) => {
  const [avatarErr, setAvatarErr] = useState(false);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const shieldPct = Math.max(0, Math.min(100, (hud.shield / Math.max(1, hud.maxHp)) * 100));
  const keys = hud.keyItems.filter((k) => k.count > 0);
  const isNet = hud.layer === 'NET';

  return (
    <div className="pointer-events-none flex items-start justify-between gap-1.5 select-none">
      <div className="hud-frame pointer-events-auto flex items-center gap-2 px-2 py-1.5 min-w-0 flex-1 max-w-[19rem]">
        <div className="relative w-9 h-9 shrink-0 border-2 border-[#090A0D] bg-stone-900 overflow-hidden ring-1 ring-amber-400/60">
          {avatarErr ? (
            <span className="w-full h-full flex items-center justify-center font-display text-amber-400 text-sm">
              В
            </span>
          ) : (
            <img
              src={AVATAR_IMG}
              alt="Портрет Волка"
              referrerPolicy="no-referrer"
              onError={() => setAvatarErr(true)}
              className="w-full h-full object-cover"
            />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2 leading-none">
            <span className="flex items-center gap-1 font-mono-num text-[11px] font-bold text-rose-200">
              <Heart className="w-3 h-3 fill-rose-500 text-rose-400" />
              {Math.ceil(hud.hp)}
              <span className="text-stone-500">/{hud.maxHp}</span>
            </span>
            {hud.shield > 0 && (
              <span className="flex items-center gap-0.5 font-mono-num text-[10px] text-sky-300">
                <Shield className="w-3 h-3 fill-sky-400/70 text-sky-300" />
                {hud.shield}
              </span>
            )}
          </div>

          <div className="relative h-1.5 bg-[#1B0D10] border border-[#090A0D] overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-gradient-to-r from-rose-700 via-rose-500 to-rose-400"
              style={{ width: `${hpPct}%` }}
            />
            {hud.shield > 0 && (
              <div
                className="absolute inset-y-0 left-0 border-r-2 border-sky-300/80"
                style={{ width: `${shieldPct}%` }}
              />
            )}
          </div>

          <div className="flex items-center gap-1.5 text-[9px] font-mono-num leading-none">
            <span className="text-amber-300 font-bold">{hud.creds} ₽</span>
            {keys.map((k) => (
              <span key={k.color} className="flex items-center gap-0.5" style={{ color: k.hex }}>
                <KeyRound className="w-2.5 h-2.5" />
                {k.count}
              </span>
            ))}
            <span className="text-stone-600">·</span>
            <span className="text-stone-300 truncate max-w-[4.5rem]">
              {hud.isEndless ? `∞${hud.sector}` : `S${hud.sector}`} · {hud.sectorName}
            </span>
            <span
              className={`px-1 py-px rounded-sm border ${
                isNet
                  ? 'bg-violet-500/20 text-violet-200 border-violet-400/50'
                  : 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40'
              }`}
            >
              {hud.layer}
            </span>
            {hud.sectorMutation && (
              <span
                className="px-1 py-px rounded-sm border font-bold shrink-0"
                style={{
                  color: hud.sectorMutation.color,
                  borderColor: `${hud.sectorMutation.color}88`,
                  backgroundColor: `${hud.sectorMutation.color}22`,
                }}
                title={`${hud.sectorMutation.subtitle}\n${hud.sectorMutation.chips.join(' · ')}`}
              >
                ⚡{hud.sectorMutation.name.split(' ')[0]}
              </span>
            )}
            <span
              className={`px-1 py-px rounded-sm border ${
                hud.ram >= 1
                  ? 'bg-emerald-500/15 text-emerald-200 border-emerald-400/40'
                  : 'bg-stone-800/60 text-stone-500 border-stone-700'
              }`}
              title="Свободное ОЗУ кибердеки"
            >
              ОЗУ {Math.floor(hud.ram)}
            </span>
          </div>
        </div>
      </div>

      <div className="pointer-events-auto flex gap-1.5 shrink-0">
        <button
          type="button"
          onClick={onPause}
          aria-label="Пауза"
          className="touch-btn touch-util amber"
        >
          <Pause className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Настройки"
          className="touch-btn touch-util"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Touch controller: joystick on the left, actions on the right         */
/* ------------------------------------------------------------------ */

interface HoldButtonProps {
  onPress: () => void;
  onRelease: () => void;
  className: string;
  label: string;
  children: React.ReactNode;
}

const HoldButton: React.FC<HoldButtonProps> = ({ onPress, onRelease, className, label, children }) => {
  const [active, setActive] = useState(false);

  const end = () => {
    setActive(false);
    onRelease();
  };

  return (
    <button
      type="button"
      aria-label={label}
      data-active={active}
      className={className}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // best-effort capture
        }
        setActive(true);
        onPress();
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        e.stopPropagation();
        end();
      }}
      onPointerCancel={end}
      onLostPointerCapture={end}
    >
      {children}
    </button>
  );
};

interface TapButtonProps {
  onPress: () => void;
  className: string;
  label: string;
  active?: boolean;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * Finger-safe action button. It reacts on pointerdown instead of click:
 * preventDefault() on a multi-touch pointerdown suppresses the compatibility
 * mouse events, so onClick never fires while another finger is held on screen.
 */
const TapButton: React.FC<TapButtonProps> = ({ onPress, className, label, active = false, style, children }) => {
  const [pressed, setPressed] = useState(false);

  return (
    <button
      type="button"
      aria-label={label}
      data-active={pressed || active}
      className={className}
      style={style}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // best-effort capture
        }
        setPressed(true);
        onPress();
      }}
      onPointerUp={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setPressed(false);
      }}
      onPointerCancel={() => setPressed(false)}
      onLostPointerCapture={() => setPressed(false)}
    >
      {children}
    </button>
  );
};

interface MobileControlsProps {
  hud: HudSnapshot;
  onMove: (x: number, y: number) => void;
  onFireStart: () => void;
  onFireEnd: () => void;
  onDash: () => void;
  onChrono: () => void;
  onCyberdeck: () => void;
  onLayer: () => void;
  onCycleWeapon: () => void;
  onCastQuickhack: (index: number) => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  hud,
  onMove,
  onFireStart,
  onFireEnd,
  onDash,
  onChrono,
  onCyberdeck,
  onLayer,
  onCycleWeapon,
  onCastQuickhack,
}) => {
  const chronoPct = Math.max(
    0,
    Math.min(100, (hud.chronoEnergy / Math.max(1, hud.maxChronoEnergy)) * 100)
  );

  return (
    <div
      className="touch-controller pointer-events-none absolute inset-x-0 bottom-0 z-30 flex items-end justify-between gap-2"
      style={{
        paddingBottom: 'max(10px, env(safe-area-inset-bottom))',
        paddingLeft: 'max(8px, env(safe-area-inset-left))',
        paddingRight: 'max(8px, env(safe-area-inset-right))',
      }}
    >
      {/* Left thumb: movement */}
      <div className="pointer-events-auto">
        <CyberJoystick onMove={onMove} />
      </div>

      {/* Right thumb: everything that shoots or casts */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5">
        {/* What the loaded gun actually does */}
        {weaponGimmick(WEAPONS[hud.weapon]) && (
          <div
            className="pointer-events-none max-w-[205px] text-right text-[9px] leading-tight px-1.5 py-1 bg-[#0E1116]/90 border"
            style={{ borderColor: WEAPONS[hud.weapon].color }}
          >
            <span
              className="font-display font-bold"
              style={{ color: WEAPONS[hud.weapon].color }}
            >
              {WEAPON_SHORT_NAMES[hud.weapon] ?? WEAPONS[hud.weapon].name}
            </span>
            <span className="text-stone-300"> — {weaponGimmick(WEAPONS[hud.weapon])}</span>
          </div>
        )}

        {/* Loaded scripts */}
        <div className="flex items-end gap-1">
          {hud.quickhacks.map((qId, idx) => {
            const q = QUICKHACKS[qId];
            const cd = hud.quickhackCooldowns[qId] ?? 0;
            const ready = cd <= 0 && hud.ram >= (q?.ramCost ?? 0);
            const selected = hud.selectedQuickhackIndex === idx;
            return (
              <TapButton
                key={`${qId}-${idx}`}
                onPress={() => onCastQuickhack(idx)}
                label={q ? `${q.name} (${q.ramCost} ОЗУ)` : 'Скрипт'}
                active={selected}
                className={`touch-btn touch-chip ${selected ? 'amber' : ''}`}
                style={{
                  borderColor: selected ? undefined : q?.color,
                  opacity: ready ? 1 : 0.55,
                }}
              >
                <span className="text-[9px] leading-none font-mono-num opacity-70">{idx + 1}</span>
                <span className="block w-full text-center text-[7px] leading-none truncate">
                  {cd > 0
                    ? `${cd.toFixed(1)}с`
                    : q
                    ? q.name.length > 9
                      ? `${q.name.slice(0, 8)}…`
                      : q.name
                    : '—'}
                </span>
              </TapButton>
            );
          })}
        </div>

        {/* Tactical chips */}
        <div className="flex items-center gap-1">
          <TapButton
            onPress={onChrono}
            label="Хроно-Спираль"
            active={hud.chronoActive}
            className="touch-btn touch-util cyan"
          >
            <Zap className="w-4 h-4" />
            <span className="touch-label">ХРОНО</span>
            <span className="touch-progress">
              <i style={{ width: `${chronoPct}%` }} />
            </span>
          </TapButton>

          <TapButton
            onPress={onCyberdeck}
            label="Кибердека"
            className="touch-btn touch-util emerald"
          >
            <Cpu className="w-4 h-4" />
            <span className="touch-label">ДЕКА</span>
          </TapButton>

          <TapButton
            onPress={onLayer}
            label="Переключить слой REAL / NET"
            active={hud.layer === 'NET'}
            className="touch-btn touch-util violet"
          >
            <Layers className="w-4 h-4" />
            <span className="touch-label">СЛОЙ</span>
          </TapButton>

          <TapButton
            onPress={onCycleWeapon}
            label="Сменить оружие"
            className="touch-btn touch-util amber"
          >
            <RefreshCw className="w-4 h-4" />
            <span className="touch-label">СТВОЛ</span>
          </TapButton>
        </div>

        {/* Primary actions */}
        <div className="flex items-end gap-2">
          <TapButton
            onPress={onDash}
            label="Рывок"
            className="touch-btn touch-dash round rose"
          >
            <ChevronsRight className="w-5 h-5" />
            <span className="touch-label">РЫВОК</span>
            <span className="touch-progress">
              <i style={{ width: `${Math.round(hud.dashReadyRatio * 100)}%` }} />
            </span>
          </TapButton>

          <HoldButton
            onPress={onFireStart}
            onRelease={onFireEnd}
            label="Огонь"
            className="touch-btn touch-fire round"
          >
            <span className="text-[10px] font-display font-black tracking-widest leading-none">
              ОГОНЬ
            </span>
            <span className="text-[8px] font-mono-num opacity-80 leading-none mt-0.5">
              {WEAPON_SHORT_NAMES[hud.weapon] ?? WEAPONS[hud.weapon].name}
            </span>
          </HoldButton>
        </div>
      </div>
    </div>
  );
};
