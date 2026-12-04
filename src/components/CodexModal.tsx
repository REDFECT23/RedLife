import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Crosshair, Cpu, ShieldAlert, Wifi, X, Zap } from 'lucide-react';
import {
  ENEMY_HACK_DEFS,
  ENEMY_IMPLANTS,
  IMPLANTS,
  IMPLANT_POOL,
  QUICKHACKS,
  QUICKHACK_POOL,
  WEAPONS,
} from '../game/data';
import {
  EnemyHackType,
  EnemyImplantId,
  ImplantId,
  MeleeKillStyle,
  QuickhackId,
  WeaponDef,
  WeaponId,
} from '../game/types';
import { useUiScroll } from '../game/uiScroll';

export type CodexTab = 'IMPLANTS' | 'QUICKHACKS' | 'WEAPONS' | 'ENEMY_IMPLANTS' | 'ENEMY_HACKS';

interface CodexModalProps {
  installedImplants?: ImplantId[];
  equippedQuickhacks?: QuickhackId[];
  discoveredImplants?: ImplantId[];
  initialTab?: CodexTab;
  focusId?: string | null;
  onClose: () => void;
}

const ENEMY_IMPLANT_LIST = Object.keys(ENEMY_IMPLANTS) as EnemyImplantId[];
const ENEMY_HACK_LIST = Object.keys(ENEMY_HACK_DEFS) as EnemyHackType[];
const WEAPON_LIST = Object.keys(WEAPONS) as WeaponId[];

const KILL_STYLE_LABEL: Record<MeleeKillStyle, string> = {
  CUT: 'РАЗРЕЗ',
  CRUSH: 'СХЛОПЫВАНИЕ',
  HARVEST: 'ЖАТВА',
  CHAIN: 'РАЗРЯД',
  ECHO: 'ЭХО',
  VAPOR: 'СТИРАНИЕ',
};

/** Round quirks that come from the gun itself, shown as codex chips. */
function weaponTraitChips(w: WeaponDef): { label: string; color: string }[] {
  const chips: { label: string; color: string }[] = [];
  const t = w.traits;
  if (!t) return chips;
  if (t.piercing) chips.push({ label: 'ПРОБИВАЕТ', color: '#A5F3FC' });
  if (t.bounces) chips.push({ label: `РИКОШЕТ ×${t.bounces}`, color: '#7DD3FC' });
  if (t.homing) chips.push({ label: 'САМОНАВОДКА', color: '#FBBF24' });
  if (t.cryo) chips.push({ label: 'КРИО', color: '#67E8F9' });
  if (t.toxic) chips.push({ label: 'ТОКСИН', color: '#84CC16' });
  if (t.explosiveChance) {
    chips.push({ label: `ВЗРЫВ ${Math.round(t.explosiveChance * 100)}%`, color: '#F97316' });
  }
  return chips;
}

export const CodexModal: React.FC<CodexModalProps> = ({
  installedImplants = [],
  equippedQuickhacks = [],
  discoveredImplants = [],
  initialTab = 'IMPLANTS',
  focusId = null,
  onClose,
}) => {
  const [tab, setTab] = useState<CodexTab>(initialTab);
  const scrollRef = useRef<HTMLDivElement>(null);
  useUiScroll(scrollRef);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, focusId]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="ink-panel w-full max-w-4xl max-h-[88dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#2A2E38] flex items-center justify-between gap-3 shrink-0 bg-[#14161D]">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F6F3EB] leading-none">
                База: импланты, кибердека, арсенал
              </h2>
              <p className="text-xs text-stone-400 mt-1">
                Каждый имплант, скрипт, ствол и клинок Волка — с их особыми правилами [I]
              </p>
            </div>
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            className="p-2 bg-[#1D2028] hover:bg-[#282D38] text-stone-200 border-2 border-[#090A0D] cursor-pointer"
            title="Закрыть [Esc / I]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Category Tabs */}
        <div className="px-5 py-2.5 border-b border-[#252933] bg-[#12141A] flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setTab('IMPLANTS')}
            className={`px-3 py-1.5 text-xs font-display font-bold border-2 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'IMPLANTS'
                ? 'bg-amber-500 text-stone-950 border-[#090A0D]'
                : 'bg-[#181B22] text-stone-300 border-[#2B303B] hover:border-stone-500'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Импланты Волка ({IMPLANT_POOL.length})</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setTab('QUICKHACKS')}
            className={`px-3 py-1.5 text-xs font-display font-bold border-2 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'QUICKHACKS'
                ? 'bg-emerald-400 text-stone-950 border-[#090A0D]'
                : 'bg-[#181B22] text-stone-300 border-[#2B303B] hover:border-stone-500'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Кибердека ({QUICKHACK_POOL.length})</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setTab('WEAPONS')}
            className={`px-3 py-1.5 text-xs font-display font-bold border-2 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'WEAPONS'
                ? 'bg-fuchsia-400 text-stone-950 border-[#090A0D]'
                : 'bg-[#181B22] text-stone-300 border-[#2B303B] hover:border-stone-500'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>Арсенал ({WEAPON_LIST.length})</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setTab('ENEMY_IMPLANTS')}
            className={`px-3 py-1.5 text-xs font-display font-bold border-2 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'ENEMY_IMPLANTS'
                ? 'bg-purple-400 text-stone-950 border-[#090A0D]'
                : 'bg-[#181B22] text-stone-300 border-[#2B303B] hover:border-stone-500'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Импланты охраны ({ENEMY_IMPLANT_LIST.length})</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setTab('ENEMY_HACKS')}
            className={`px-3 py-1.5 text-xs font-display font-bold border-2 cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'ENEMY_HACKS'
                ? 'bg-rose-400 text-stone-950 border-[#090A0D]'
                : 'bg-[#181B22] text-stone-300 border-[#2B303B] hover:border-stone-500'
            }`}
          >
            <Wifi className="w-3.5 h-3.5" />
            <span>Вражеские взломы ({ENEMY_HACK_LIST.length})</span>
          </button>
        </div>

        {/* Content Grid */}
        <div
          ref={scrollRef}
          className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-3 bg-[#101217]"
        >
          {tab === 'IMPLANTS' &&
            IMPLANT_POOL.map((id) => {
              const imp = IMPLANTS[id];
              const installed = installedImplants.includes(id);
              const discovered = discoveredImplants.includes(id) || installed;
              const isFocused = focusId === id;
              return (
                <div
                  key={id}
                  className={`p-3.5 border-2 flex flex-col justify-between gap-2 ${
                    isFocused
                      ? 'bg-[#20232C] border-amber-400'
                      : installed
                      ? 'bg-[#181D24] border-emerald-500/75'
                      : 'bg-[#15171D] border-[#292D36]'
                  }`}
                  style={{ borderLeftColor: imp.color, borderLeftWidth: '5px' }}
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-base font-bold text-[#F6F3EB]">
                          {imp.name}
                        </div>
                        <div className="text-[11px] text-stone-400">{imp.slotLabel}</div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {installed && (
                          <span className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-emerald-500 text-stone-950">
                            АКТИВЕН
                          </span>
                        )}
                        {!installed && discovered && (
                          <span className="px-1.5 py-0.5 text-[10px] font-mono-num bg-[#1F242E] text-stone-300 border border-[#343A47]">
                            ОТКРЫТ
                          </span>
                        )}
                        <span
                          className="px-1.5 py-0.5 text-[10px] font-mono-num bg-[#111318] border border-[#2B303B]"
                          style={{ color: imp.color }}
                        >
                          {imp.rarity}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-stone-200 leading-relaxed pt-1">{imp.description}</p>
                  </div>
                </div>
              );
            })}

          {tab === 'QUICKHACKS' &&
            QUICKHACK_POOL.map((id) => {
              const q = QUICKHACKS[id];
              const equipped = equippedQuickhacks.includes(id);
              const isFocused = focusId === id;
              const targetLabel =
                q.targetType === 'SELF'
                  ? 'На себя'
                  : q.targetType === 'SINGLE_ENEMY'
                  ? 'Цель под курсором'
                  : 'Зона под курсором';
              return (
                <div
                  key={id}
                  className={`p-3.5 border-2 flex flex-col justify-between gap-2 ${
                    isFocused
                      ? 'bg-[#20232C] border-amber-400'
                      : equipped
                      ? 'bg-[#162025] border-cyan-500/75'
                      : 'bg-[#15171D] border-[#292D36]'
                  }`}
                  style={{ borderLeftColor: q.color, borderLeftWidth: '5px' }}
                >
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display text-base font-bold text-[#F6F3EB]">
                          {q.name}
                        </div>
                        <div className="text-[11px] text-stone-400">
                          {targetLabel}
                          {q.aoeRadius > 0 ? ` · Радиус ${q.aoeRadius}px` : ' · Без цели'}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 font-mono-num text-[11px]">
                        {equipped && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-cyan-400 text-stone-950">
                            В ДЕКЕ
                          </span>
                        )}
                        <span
                          className="px-1.5 py-0.5 bg-[#111318] border border-[#2B303B] font-bold"
                          style={{ color: q.color }}
                        >
                          {q.ramCost} ОЗУ
                        </span>
                        <span className="px-1.5 py-0.5 bg-[#111318] border border-[#2B303B] text-stone-300">
                          КД {q.cooldown}с
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-stone-200 leading-relaxed pt-1">{q.description}</p>
                  </div>
                </div>
              );
            })}

          {tab === 'WEAPONS' &&
            WEAPON_LIST.map((id) => {
              const w = WEAPONS[id];
              const isFocused = focusId === id;
              const melee = w.melee;
              const traits = weaponTraitChips(w);
              return (
                <div
                  key={id}
                  className={`p-3.5 border-2 flex flex-col gap-2 ${
                    isFocused ? 'bg-[#20232C] border-amber-400' : 'bg-[#15171D] border-[#292D36]'
                  }`}
                  style={{ borderLeftColor: w.color, borderLeftWidth: '5px' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-display text-base font-bold text-[#F6F3EB]">
                        {w.name}
                      </div>
                      <div className="text-[11px] text-stone-400">
                        {melee
                          ? `Ближний бой · ${KILL_STYLE_LABEL[melee.killStyle]} · дуга ${melee.reach}px`
                          : `Дальний бой · ${w.pellets > 1 ? `${w.pellets} снаряда` : '1 снаряд'}`}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 font-mono-num text-[10px] font-bold">
                      <span className="px-1.5 py-0.5 bg-[#111318] border border-[#2B303B] text-stone-200">
                        {w.damage} УРН
                      </span>
                      <span className="px-1.5 py-0.5 bg-[#111318] border border-[#2B303B] text-stone-300">
                        {w.fireRate.toFixed(1)}/с
                      </span>
                    </div>
                  </div>
                  {traits.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {traits.map((chip) => (
                        <span
                          key={chip.label}
                          className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#101318] border border-[#2B303B]"
                          style={{ color: chip.color }}
                        >
                          {chip.label}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="text-xs text-stone-200 leading-relaxed">
                    {w.gimmick ?? melee?.gimmick ?? 'Стандартный ствол без особых свойств.'}
                  </p>
                </div>
              );
            })}

          {tab === 'ENEMY_IMPLANTS' &&
            ENEMY_IMPLANT_LIST.map((id) => {
              const ei = ENEMY_IMPLANTS[id];
              const isFocused = focusId === id;
              return (
                <div
                  key={id}
                  className={`p-3.5 border-2 ${
                    isFocused ? 'bg-[#20232C] border-amber-400' : 'bg-[#15171D] border-[#292D36]'
                  }`}
                  style={{ borderLeftColor: ei.color, borderLeftWidth: '5px' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-display text-base font-bold text-[#F6F3EB]">
                      {ei.name}
                    </div>
                    <span
                      className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#111318] border border-[#2B303B]"
                      style={{ color: ei.color }}
                    >
                      {ei.shortLabel}
                    </span>
                  </div>
                  <p className="text-xs text-stone-200 leading-relaxed pt-1.5">{ei.description}</p>
                </div>
              );
            })}

          {tab === 'ENEMY_HACKS' && (
            <>
              {ENEMY_HACK_LIST.map((id) => {
                const eh = ENEMY_HACK_DEFS[id];
                return (
                  <div
                    key={id}
                    className="p-3.5 border-2 bg-[#15171D] border-[#292D36]"
                    style={{ borderLeftColor: eh.color, borderLeftWidth: '5px' }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-display text-base font-bold text-[#F6F3EB]">
                        {eh.name}
                      </div>
                      <span
                        className="px-1.5 py-0.5 text-[10px] font-mono-num font-bold bg-[#111318] border border-[#2B303B]"
                        style={{ color: eh.color }}
                      >
                        {eh.shortLabel}
                      </span>
                    </div>
                    <p className="text-xs text-stone-200 leading-relaxed pt-1.5">
                      {eh.description}
                    </p>
                  </div>
                );
              })}

              <div className="md:col-span-2 p-3.5 border-2 border-cyan-600/70 bg-[#121D24] text-xs text-cyan-100 leading-relaxed">
                <strong className="text-cyan-300">Как сбивать вражеские взломы:</strong> когда
                кибер-офицер, хроно-оперативник или босс начинает загрузку взлома, между ним и
                Волком появляется силовой луч и шкала. Вы можете{' '}
                <strong>прервать загрузку</strong> точным огнём, шоком («Короткое замыкание»),
                ослеплением («Сбой оптики») или «ЭМИ-волной» вокруг Волка. Имплант «ЭМИ-экранирование»
                урезает длительность и силу всех взломов вдвое.
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#2A2E38] bg-[#14161D] flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-stone-400">
            Открыто имплантов: {discoveredImplants.length}/{IMPLANT_POOL.length} · оружия в базе:{' '}
            {WEAPON_LIST.length}
          </span>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            className="px-5 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-sm font-bold ink-btn cursor-pointer"
          >
            Понятно
          </button>
        </div>
      </div>
    </div>
  );
};
