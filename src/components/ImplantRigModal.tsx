import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Cpu, X } from 'lucide-react';
import { IMPLANTS } from '../game/data';
import {
  BODY_REGION_LABELS,
  IMPLANT_CAPACITY,
  IMPLANT_REGION,
  RIG_SLOT_LIST,
  RIG_SLOT_BY_ID,
  regionRigStatus,
  slotAcceptsImplant,
} from '../game/bodyRig';
import { useUiScroll } from '../game/uiScroll';
import { ImplantId, RigSlotId } from '../game/types';

interface ImplantRigModalProps {
  rig: Partial<Record<RigSlotId, ImplantId>>;
  owned: ImplantId[];
  installed: number;
  capacity?: number;
  overload: number;
  onEquip: (slotId: RigSlotId, implantId: ImplantId, fromSlot?: RigSlotId) => void;
  onUnequip: (slotId: RigSlotId) => void;
  onClose: () => void;
}

interface DragState {
  implantId: ImplantId;
  fromSlot?: RigSlotId;
  x: number;
  y: number;
  active: boolean;
  startX: number;
  startY: number;
}

/** Holographic wolf silhouette plus the 17 implant sockets drilled into it. */
const WolfHologram: React.FC = () => (
  <svg
    viewBox="0 0 100 100"
    className="absolute inset-0 h-full w-full"
    aria-hidden="true"
    preserveAspectRatio="xMidYMid meet"
  >
    <defs>
      <linearGradient id="rig-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.18" />
        <stop offset="100%" stopColor="#0EA5E9" stopOpacity="0.05" />
      </linearGradient>
      <pattern id="rig-scan" width="4" height="4" patternUnits="userSpaceOnUse">
        <rect width="4" height="1" fill="#22D3EE" fillOpacity="0.07" />
      </pattern>
    </defs>

    <g
      fill="url(#rig-body)"
      stroke="#22D3EE"
      strokeOpacity="0.55"
      strokeWidth="0.7"
      strokeLinejoin="round"
    >
      {/* Ears */}
      <path d="M41.5 10.5 L38.5 1.5 L47 7.5 Z" />
      <path d="M58.5 10.5 L61.5 1.5 L53 7.5 Z" />
      {/* Head + muzzle */}
      <circle cx="50" cy="17.5" r="10.5" />
      <ellipse cx="50" cy="23" rx="4.8" ry="3.4" />
      {/* Neck + torso */}
      <path d="M46 26 h8 l1.5 5 h-11 Z" />
      <path d="M37 33 Q50 28.5 63 33 L61 50 Q50 55.5 39 50 Z" />
      {/* Pelvis */}
      <path d="M41 52 Q50 56.5 59 52 L58 60.5 Q50 64 42 60.5 Z" />
      {/* Arms */}
      <path d="M38 34.5 Q31 42 27.5 51 L24 58" fill="none" strokeWidth="5.5" strokeLinecap="round" />
      <path d="M62 34.5 Q69 42 72.5 51 L76 58" fill="none" strokeWidth="5.5" strokeLinecap="round" />
      {/* Hands */}
      <ellipse cx="21.5" cy="60.5" rx="3.4" ry="2.6" />
      <ellipse cx="78.5" cy="60.5" rx="3.4" ry="2.6" />
      {/* Legs + feet */}
      <path d="M45 61 L43 86 L39 92" fill="none" strokeWidth="6.5" strokeLinecap="round" />
      <path d="M55 61 L57 86 L61 92" fill="none" strokeWidth="6.5" strokeLinecap="round" />
      <ellipse cx="38" cy="93" rx="4.5" ry="2" />
      <ellipse cx="62" cy="93" rx="4.5" ry="2" />
      {/* Tail */}
      <path d="M58 58 Q70 60.5 74 71 Q76.5 77.5 72 81" fill="none" strokeWidth="4.5" strokeLinecap="round" />
    </g>

    {/* Nerves: spine line, ribs and joint nodes */}
    <g stroke="#67E8F9" strokeOpacity="0.45" strokeWidth="0.5" fill="none">
      <path d="M50 28 L50 58" strokeDasharray="1.5 1.5" />
      <path d="M43.5 36 Q50 33 56.5 36" />
      <path d="M42 42 Q50 38.5 58 42" />
      <path d="M43 47 Q50 44 57 47" />
      <path d="M39 50 L61 50" />
    </g>
    <rect width="100" height="100" fill="url(#rig-scan)" />
  </svg>
);

export const ImplantRigModal: React.FC<ImplantRigModalProps> = ({
  rig,
  owned,
  installed,
  capacity = IMPLANT_CAPACITY,
  overload,
  onEquip,
  onUnequip,
  onClose,
}) => {
  const [selected, setSelected] = useState<ImplantId | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const packRef = useRef<HTMLDivElement>(null);
  useUiScroll(packRef);
  const dragRef = useRef<DragState | null>(null);
  /** A pointer drag already acted, so the click that follows must not act twice. */
  const clickSuppressRef = useRef(false);
  const equipRef = useRef(onEquip);
  const unequipRef = useRef(onUnequip);
  equipRef.current = onEquip;
  unequipRef.current = onUnequip;

  const installedIds = Object.values(rig).filter(Boolean) as ImplantId[];
  const available = owned.filter((id) => !installedIds.includes(id));
  const activeCap = capacity ?? IMPLANT_CAPACITY;
  const synergy = regionRigStatus(rig);
  const syncedRegions = new Set(synergy.filter((s) => s.synced).map((s) => s.region));

  const updateDrag = useCallback((next: DragState | null) => {
    dragRef.current = next;
    setDrag(next);
  }, []);

  const startDrag = (
    event: React.PointerEvent,
    implantId: ImplantId,
    fromSlot?: RigSlotId
  ) => {
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    updateDrag({
      implantId,
      fromSlot,
      x: event.clientX,
      y: event.clientY,
      startX: event.clientX,
      startY: event.clientY,
      active: false,
    });
  };

  // Pointer tracking lives on the window so a touch drag keeps working when the
  // finger leaves the chip that started it. The listeners are mounted once so
  // a fast drag cannot outrun a re-render.
  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      const moved =
        current.active ||
        Math.hypot(e.clientX - current.startX, e.clientY - current.startY) > 7;
      updateDrag({ ...current, x: e.clientX, y: e.clientY, active: moved });
    };

    const handleUp = (e: PointerEvent) => {
      const current = dragRef.current;
      if (!current) return;
      updateDrag(null);
      if (!current.active) {
        // A tap on an installed chip lifts it off the body, a tap in the pack
        // picks it up for the next socket that is tapped.
        if (current.fromSlot) {
          setSelected(null);
          clickSuppressRef.current = true;
          unequipRef.current(current.fromSlot);
        } else {
          setSelected((prev) => (prev === current.implantId ? null : current.implantId));
        }
        return;
      }
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const slotEl = el?.closest<HTMLElement>('[data-slot-id]');
      const slotId = slotEl?.dataset.slotId as RigSlotId | undefined;
      if (slotId && slotAcceptsImplant(slotId, current.implantId)) {
        if (current.fromSlot === slotId) return;
        clickSuppressRef.current = true;
        equipRef.current(slotId, current.implantId, current.fromSlot);
        setSelected(null);
        return;
      }
      // Dropped away from the body: pull the implant back into the pack.
      if (current.fromSlot && !slotId) unequipRef.current(current.fromSlot);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [updateDrag]);

  const handleSlotClick = (slotId: RigSlotId) => {
    if (clickSuppressRef.current) {
      clickSuppressRef.current = false;
      return;
    }
    // Gamepad A on a socket: with a chip picked it bolts in, with nothing
    // picked it pulls the fitted implant back into the pack.
    if (!selected) {
      if (rig[slotId]) onUnequip(slotId);
      return;
    }
    if (slotAcceptsImplant(slotId, selected)) {
      onEquip(slotId, selected);
      setSelected(null);
    }
  };

  return (
    <div className="ui-backdrop fixed inset-0 z-50 bg-black/80 backdrop-blur-[3px] flex items-center justify-center p-2 sm:p-4">
      <div className="ui-panel ink-panel relative w-full max-w-5xl max-h-[94dvh] flex flex-col overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-400/80 to-transparent shadow-[0_0_16px_rgba(34,211,238,0.8)]" />

        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2E38] px-3 py-2.5 sm:px-5">
          <div className="min-w-0">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F6F3EB]">
              Схема тела · импланты
            </h2>
            <p className="text-[11px] sm:text-xs text-stone-400">
              Перетащи чип в разъём на теле или выбери чип и тапни разъём. Тап по
              занятому разъёму снимает имплант. С пада: D-pad ведёт кольцо фокуса,
              A ставит и снимает чип на разъёме, B закрывает схему.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="text-right">
              <div
                className={`font-mono-num text-sm font-bold ${
                  overload > 0 ? 'text-rose-400' : 'text-cyan-300'
                }`}
              >
                Активно {installed}/{activeCap}
              </div>
              <div className="text-[10px] text-stone-500 font-mono-num">
                занято разъёмов: {installed}/{RIG_SLOT_LIST.length}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 bg-[#1D2028] hover:bg-[#272B36] text-stone-300 border border-[#090A0D] cursor-pointer"
              aria-label="Закрыть схему тела"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          className={`grid grid-cols-1 gap-2 sm:gap-4 p-2 sm:p-4 overflow-y-auto md:overflow-hidden flex-1 min-h-0 ${
            owned.length > 0
              ? 'md:grid-cols-[minmax(0,1fr)_320px]'
              : 'md:grid-cols-1'
          }`}
        >
          {/* Holographic body: always square, never squashed by the pack */}
          <div className="flex flex-col items-center gap-2 min-w-0">
          <div className="relative shrink-0 ink-panel bg-[#080B11]/80 overflow-hidden flex items-center justify-center mx-auto w-full aspect-square max-w-[min(100%,46dvh)] md:max-w-[min(100%,56dvh)]">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_45%,rgba(34,211,238,0.16),transparent_65%)]" />
            <div className="relative h-full w-full">
              <WolfHologram />
              {RIG_SLOT_LIST.map((slot) => {
                const fitted = rig[slot.id];
                const def = fitted ? IMPLANTS[fitted] : null;
                const compatible = selected
                  ? slotAcceptsImplant(slot.id, selected)
                  : true;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    data-slot-id={slot.id}
                    onClick={() => handleSlotClick(slot.id)}
                    onPointerDown={(e) => fitted && startDrag(e, fitted, slot.id)}
                    title={
                      def
                        ? `${slot.label}: ${def.name} — тап, чтобы снять`
                        : `${slot.label} (${BODY_REGION_LABELS[slot.region]}): свободно`
                    }
                    style={{
                      left: `${slot.x}%`,
                      top: `${slot.y}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-[3px] border-2 flex items-center justify-center cursor-pointer transition-all touch-none ${
                      def
                        ? 'w-7 h-7 sm:w-8 sm:h-8 bg-[#101A22]/95'
                        : 'w-6 h-6 sm:w-7 sm:h-7 bg-[#0D1B24]/95 border-dashed'
                    } ${syncedRegions.has(slot.region) ? 'ring-1 ring-amber-300/70' : ''} ${
                      selected && compatible
                        ? 'border-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.9)] animate-pulse'
                        : selected
                          ? 'border-[#2B303B] opacity-40'
                          : 'border-cyan-500/70'
                    }`}
                  >
                    {def ? (
                      <Cpu
                        className="w-3.5 h-3.5 sm:w-4 sm:h-4"
                        style={{ color: def.color }}
                      />
                    ) : (
                      <span className="text-[11px] leading-none text-cyan-400/80 font-mono-num">
                        +
                      </span>
                    )}
                    {def && (
                      <span
                        className="pointer-events-none absolute inset-0 rounded-[2px]"
                        style={{ boxShadow: `inset 0 0 8px ${def.color}66` }}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {overload > 0 ? (
                <span className="px-2 py-1 text-[10px] font-mono-num bg-rose-950/80 border border-rose-500/60 text-rose-300">
                  ПЕРЕГРУЗ +{overload}: +{overload * 7}% урона, −{overload * 4}%
                  скорострельности
                </span>
              ) : (
                <span className="px-2 py-1 text-[10px] font-mono-num bg-[#0B1319]/90 border border-cyan-800/70 text-cyan-400/90">
                  Лимит {activeCap} имплантов без перегруза · свободно{' '}
                  {RIG_SLOT_LIST.length - installed}
                </span>
              )}
            </div>

            {synergy.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1">
                {synergy.map((s) => (
                  <span
                    key={s.region}
                    title={`${s.def.name}: ${s.def.description}`}
                    className={`px-1.5 py-0.5 text-[9px] font-mono-num border ${
                      s.synced
                        ? 'bg-amber-500/20 border-amber-400/80 text-amber-200'
                        : 'bg-[#0B1319]/80 border-[#252A34] text-stone-400'
                    }`}
                  >
                    {s.synced ? '⚡ ' : ''}
                    {BODY_REGION_LABELS[s.region]} {s.filled}/{s.total}
                  </span>
                ))}
              </div>
            )}
          </div>

          {owned.length === 0 && (
            <p className="text-[11px] text-stone-500 text-center leading-snug">
              Имплантов пока нет — выбей чипы из врагов и контейнеров, и они появятся
              здесь.
            </p>
          )}

          {/* Pack of owned chips */}
          {owned.length > 0 && (
          <div className="ink-panel bg-[#0B0E14]/90 p-2.5 sm:p-3 flex flex-col min-h-0 h-[30dvh] md:h-[min(70vh,448px)] w-full">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="font-display font-bold text-stone-200">
                Инвентарь чипов
              </span>
              <span className="font-mono-num text-[11px] text-stone-400">
                {available.length} свободно
              </span>
            </div>
            <div className="hidden md:block h-1.5 mb-3 bg-[#0F1218] border border-[#252A34]">
              <div
                className={overload > 0 ? 'h-full bg-rose-500' : 'h-full bg-cyan-400'}
                style={{
                  width: `${Math.min(100, (installed / Math.max(1, activeCap)) * 100)}%`,
                }}
              />
            </div>
            {available.length === 0 ? (
              <p className="text-xs text-stone-500 py-6 text-center">
                Все чипы уже стоят на теле. Сними имплант, чтобы вернуть его в
                инвентарь.
              </p>
            ) : (
              <div
                ref={packRef}
                className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-3 gap-2 overflow-y-auto pr-0.5 min-h-0 flex-1 content-start"
              >
                {available.map((id) => {
                  const def = IMPLANTS[id];
                  const isSelected = selected === id;
                  const isDragging = drag?.active && drag.implantId === id && !drag.fromSlot;
                  return (
                    <button
                      key={id}
                      type="button"
                      onPointerDown={(e) => startDrag(e, id)}
                      onClick={() => setSelected((prev) => (prev === id ? null : id))}
                      title={`${def.name} · ${BODY_REGION_LABELS[IMPLANT_REGION[id]]} · ${def.rarity}: ${def.description}`}
                      className={`relative aspect-square flex flex-col items-center justify-center gap-1 border-2 bg-[#101319] cursor-pointer touch-none select-none transition-all ${
                        isSelected
                          ? 'border-cyan-300 shadow-[0_0_14px_rgba(34,211,238,0.8)]'
                          : 'border-[#2B303B] hover:border-[#3D4452]'
                      } ${isDragging ? 'opacity-30' : ''}`}
                    >
                      <Cpu className="w-6 h-6" style={{ color: def.color }} />
                      <span className="text-[9px] leading-tight text-stone-300 text-center px-0.5 line-clamp-2">
                        {def.name}
                      </span>
                      <span
                        className="pointer-events-none absolute inset-0"
                        style={{ boxShadow: `inset 0 0 10px ${def.color}33` }}
                      />
                      <span
                        className="absolute top-0.5 right-0.5 w-1.5 h-1.5"
                        style={{ backgroundColor: def.color }}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {overload > 0 && (
              <p className="text-[11px] text-rose-300/90 mt-2 leading-snug">
                Имплантов больше {activeCap}: тело держит их с трудом — растёт
                получаемый урон и падает темп стрельбы, но киберпсихоз даёт +урон.
              </p>
            )}
          </div>
          )}
        </div>
      </div>

      {drag?.active && (
        <div
          className="pointer-events-none fixed z-[60] -translate-x-1/2 -translate-y-1/2 w-12 h-12 border-2 flex items-center justify-center bg-[#0B1319]/90"
          style={{
            left: `${drag.x}px`,
            top: `${drag.y}px`,
            borderColor: IMPLANTS[drag.implantId]?.color ?? '#22D3EE',
            boxShadow: `0 0 18px ${IMPLANTS[drag.implantId]?.color ?? '#22D3EE'}88`,
          }}
        >
          <Cpu
            className="w-6 h-6"
            style={{ color: IMPLANTS[drag.implantId]?.color ?? '#22D3EE' }}
          />
        </div>
      )}
    </div>
  );
};
