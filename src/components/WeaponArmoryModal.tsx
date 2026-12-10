import React, { useEffect, useRef, useState } from 'react';
import { WEAPONS } from '../game/data';
import { WeaponId, WeaponPartId, WeaponPartSlot } from '../game/types';
import {
  WEAPON_PARTS,
  WEAPON_PART_SLOTS,
  WEAPON_PART_SLOT_LABEL,
  drawWeaponPreview,
  partsForSlot,
  weaponPartMods,
} from '../game/weaponParts';

interface WeaponArmoryModalProps {
  unlocked: WeaponId[];
  currentWeapon: WeaponId;
  parts: Partial<Record<WeaponId, Partial<Record<WeaponPartSlot, WeaponPartId>>>>;
  ownedParts: WeaponPartId[];
  creds: number;
  onEquip: (weapon: WeaponId, part: WeaponPartId) => void;
  onUnequip: (weapon: WeaponId, slot: WeaponPartSlot) => void;
  onSearch: () => void;
  onClose: () => void;
}

const ALL_WEAPONS = Object.keys(WEAPONS) as WeaponId[];

/** Socket anchors drawn over the hologram, so parts are changed in place. */
const SLOT_MARKERS: Record<WeaponPartSlot, { left: string; top: string }> = {
  OPTIC: { left: '55%', top: '16%' },
  BARREL: { left: '86%', top: '46%' },
  CORE: { left: '44%', top: '48%' },
  GRIP: { left: '38%', top: '66%' },
  MAG: { left: '55%', top: '72%' },
};

/** One static 2D weapon picture for the arsenal grid. */
const WeaponThumb: React.FC<{
  weaponId: WeaponId;
  parts?: Partial<Record<WeaponPartSlot, WeaponPartId>>;
  locked?: boolean;
}> = ({ weaponId, parts, locked }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 168;
    const h = 84;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w * 0.47, h * 0.55);
    ctx.globalAlpha = locked ? 0.22 : 1;
    drawWeaponPreview(ctx, weaponId, parts, {
      scale: 1.08,
      hologram: true,
      accent: locked ? '#475569' : WEAPONS[weaponId].color,
    });
    ctx.restore();
  }, [weaponId, parts, locked]);

  return <canvas ref={canvasRef} style={{ width: 168, height: 84 }} className="block" />;
};

/** Animated hologram for the detail view. */
const HoloWeapon: React.FC<{
  weaponId: WeaponId;
  parts?: Partial<Record<WeaponPartSlot, WeaponPartId>>;
}> = ({ weaponId, parts }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const partsRef = useRef(parts);
  partsRef.current = parts;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = 460;
    const h = 230;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const start = performance.now();
    const draw = () => {
      const time = (performance.now() - start) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // Holo pedestal rings.
      ctx.save();
      ctx.translate(w / 2, h * 0.72);
      ctx.strokeStyle = 'rgba(34,211,238,0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        ctx.ellipse(0, 0, 40 * i + Math.sin(time + i) * 3, 10 * i, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      ctx.save();
      ctx.translate(w * 0.5, h * 0.46);
      const pulse = 1 + Math.sin(time * 2) * 0.012;
      drawWeaponPreview(ctx, weaponId, partsRef.current, {
        scale: 2.7 * pulse,
        time,
        hologram: true,
        accent: WEAPONS[weaponId].color,
      });
      ctx.restore();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [weaponId]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', maxWidth: 460, aspectRatio: '2 / 1' }}
      className="block mx-auto"
    />
  );
};

export const WeaponArmoryModal: React.FC<WeaponArmoryModalProps> = ({
  unlocked,
  currentWeapon,
  parts,
  ownedParts,
  creds,
  onEquip,
  onUnequip,
  onSearch,
  onClose,
}) => {
  const [selected, setSelected] = useState<WeaponId>(currentWeapon);
  const [slot, setSlot] = useState<WeaponPartSlot>('BARREL');
  const selectedParts = parts[selected] ?? {};
  const mods = weaponPartMods(selectedParts);
  const def = WEAPONS[selected];
  const isUnlocked = unlocked.includes(selected);
  const installedForSlot = selectedParts[slot];
  const owned = ownedParts.filter((id) => WEAPON_PARTS[id]?.slot === slot);
  const baseDps = def.melee
    ? def.damage * def.fireRate
    : def.damage * def.pellets * def.fireRate;
  const builtDps = def.melee
    ? def.damage * mods.damageMult * def.fireRate * mods.fireRateMult
    : def.damage *
      mods.damageMult *
      (def.pellets + mods.pelletsBonus) *
      def.fireRate *
      mods.fireRateMult;

  return (
    <div className="ui-backdrop fixed inset-0 z-[80] bg-[#080A0F]/95 backdrop-blur-md text-[#EDEAE2] flex flex-col select-none">
      <div className="armory-grid pointer-events-none absolute inset-0 opacity-40" />
      <div className="ui-panel relative flex flex-col h-full w-full max-w-6xl mx-auto p-2 sm:p-4 gap-2">
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-2xl font-bold text-cyan-200 tracking-wide">
              АРСЕНАЛ · ГОЛОГРАММА
            </h2>
            <p className="text-[10px] sm:text-xs text-stone-400 leading-tight">
              Детали падают с охраны в бесконечном режиме. Каждая меняет ствол и его вид.
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="px-2 py-1 text-[11px] font-mono-num font-bold text-amber-300 bg-[#15171D] border border-[#2D313B]">
              {creds} ₽
            </span>
            <button
              type="button"
              onClick={onSearch}
              title="Сканировать этаж: 25 ₽ за случайную новую деталь"
              className={`px-2.5 py-1 text-[11px] font-display font-bold border cursor-pointer ${
                creds >= 25
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60 hover:bg-cyan-500/30'
                  : 'bg-[#15171D] text-stone-500 border-[#2D313B] cursor-not-allowed'
              }`}
            >
              СКАН 25₽
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 text-sm font-display font-bold bg-amber-500 text-stone-950 border border-[#090A0D] cursor-pointer"
            >
              Готово
            </button>
          </div>
        </div>

        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-2">
          {/* Weapon list */}
          <div className="min-h-0 overflow-y-auto pr-1 space-y-1.5">
            <div className="text-[10px] font-mono-num text-stone-500 uppercase tracking-wider">
              Куплено и найдено: {unlocked.length}/{ALL_WEAPONS.length} · Деталей:{' '}
              {ownedParts.length}/{Object.keys(WEAPON_PARTS).length}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-3 gap-1.5">
              {ALL_WEAPONS.map((id) => {
                const w = WEAPONS[id];
                const known = unlocked.includes(id);
                const active = selected === id;
                const equippedCount = Object.values(parts[id] ?? {}).filter(Boolean).length;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSelected(id)}
                    className={`relative p-1 border text-left cursor-pointer transition-colors overflow-hidden ${
                      active
                        ? 'bg-[#0E2630] border-cyan-400/80 shadow-[0_0_18px_-6px_rgba(34,211,238,0.8)]'
                        : 'bg-[#0E1116] border-[#232833] hover:border-cyan-700'
                    }`}
                  >
                    <WeaponThumb weaponId={id} parts={parts[id]} locked={!known} />
                    <div className="px-1 pb-0.5">
                      <div
                        className={`text-[10px] font-display font-bold truncate ${
                          known ? 'text-stone-200' : 'text-stone-600'
                        }`}
                      >
                        {known ? w.name : '??? НЕ НАЙДЕНО'}
                      </div>
                      <div className="flex items-center gap-1 text-[9px] font-mono-num">
                        <span className="text-stone-500">
                          {w.melee ? 'БЛИЖНИЙ' : 'ОГОНЬ'}
                        </span>
                        {id === currentWeapon && (
                          <span className="text-amber-300 font-bold">В РУКЕ</span>
                        )}
                        {equippedCount > 0 && (
                          <span className="text-cyan-300">{equippedCount}/5</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hologram detail */}
          <div className="ui-list min-h-0 overflow-y-auto ink-panel border-cyan-900/70 p-2 sm:p-3 space-y-2">
            <div className="relative">
              <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,rgba(34,211,238,0.12),transparent_65%)]" />
              <HoloWeapon weaponId={selected} parts={selectedParts} />
              <div className="absolute top-1 left-1 text-[9px] font-mono-num text-cyan-300/80">
                HOLO-{selected}
              </div>
              {isUnlocked &&
                WEAPON_PART_SLOTS.map((s) => {
                  const partId = selectedParts[s];
                  const active = slot === s;
                  const color = partId ? WEAPON_PARTS[partId].color : '#64748B';
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSlot(s)}
                      title={`${WEAPON_PART_SLOT_LABEL[s]}: ${
                        partId ? WEAPON_PARTS[partId].name : 'пусто'
                      }`}
                      style={{
                        left: SLOT_MARKERS[s].left,
                        top: SLOT_MARKERS[s].top,
                        borderColor: color,
                        boxShadow: active ? `0 0 16px 2px ${color}` : `0 0 8px ${color}66`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 w-9 h-9 sm:w-11 sm:h-11 rounded-full border-2 bg-[#081318]/90 font-display text-[8px] sm:text-[9px] font-bold flex flex-col items-center justify-center cursor-pointer text-stone-100 ${
                        active ? 'z-10 border-dashed' : ''
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full mb-0.5"
                        style={{ backgroundColor: color }}
                      />
                      {WEAPON_PART_SLOT_LABEL[s].slice(0, 3).toUpperCase()}
                    </button>
                  );
                })}
            </div>

            <div>
              <div className="font-display text-sm sm:text-base font-bold text-stone-100">
                {isUnlocked ? def.name : 'Ствол ещё не найден'}
              </div>
              <div className="text-[10px] sm:text-[11px] text-stone-400 leading-snug">
                {def.melee
                  ? `Урон ${def.damage} · ${def.melee.killStyle} · ${def.fireRate}/с`
                  : `Урон ${def.damage}${def.pellets > 1 ? `×${def.pellets}` : ''} · ${def.fireRate}/с`}
                {' · '}
                <span className="text-amber-300">DPS {Math.round(builtDps)}</span>
                {Math.abs(builtDps - baseDps) > 0.5 && (
                  <span className={builtDps >= baseDps ? 'text-emerald-400' : 'text-rose-400'}>
                    {' '}
                    ({builtDps >= baseDps ? '+' : ''}
                    {Math.round(builtDps - baseDps)})
                  </span>
                )}
              </div>
            </div>

            {!isUnlocked ? (
              <div className="p-2 text-[11px] text-stone-400 bg-[#11141A] border border-[#252A34]">
                Этот ствол ещё не выпадал. Ищи его в бесконечном режиме — из
                имплант-лабораторий, сейфов и дропов этажа.
              </div>
            ) : (
              <>
                <div className="text-[10px] text-stone-500 text-center -mt-1">
                  Кликни по узлу на голограмме, чтобы вскрыть слот детали
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono-num text-cyan-300 uppercase">
                      {WEAPON_PART_SLOT_LABEL[slot]} — {owned.length} в коллекции
                    </span>
                    {installedForSlot && (
                      <button
                        type="button"
                        onClick={() => onUnequip(selected, slot)}
                        className="px-2 py-0.5 text-[10px] font-bold text-rose-300 bg-rose-500/10 border border-rose-500/40 cursor-pointer hover:bg-rose-500/20"
                      >
                        СНЯТЬ
                      </button>
                    )}
                  </div>
                  {owned.length === 0 && (
                    <div className="p-2 text-[11px] text-stone-500 bg-[#11141A] border border-[#252A34]">
                      Для этого слота пока нет деталей. Они падают с охраны с очень
                      маленьким шансом — или найди их сканером.
                    </div>
                  )}
                  <div className="space-y-1">
                    {owned.map((partId) => {
                      const part = WEAPON_PARTS[partId];
                      const equipped = installedForSlot === partId;
                      return (
                        <div
                          key={partId}
                          className={`p-1.5 border flex items-start justify-between gap-2 ${
                            equipped
                              ? 'bg-[#0E2630] border-cyan-500/60'
                              : 'bg-[#0F1218] border-[#252A34]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div
                              className="text-[11px] font-bold truncate"
                              style={{ color: part.color }}
                            >
                              {part.name}
                            </div>
                            <div className="text-[10px] text-stone-400 leading-tight">
                              {part.description}
                            </div>
                            <div className="text-[9px] font-mono-num text-stone-500 uppercase">
                              {part.rarity}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onEquip(selected, partId)}
                            disabled={equipped}
                            className={`px-2 py-1 text-[10px] font-bold border shrink-0 ${
                              equipped
                                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 cursor-default'
                                : 'bg-[#1B1E26] text-stone-200 border-[#2D313B] hover:border-cyan-500 cursor-pointer'
                            }`}
                          >
                            {equipped ? 'СТОИТ' : 'ПОСТАВИТЬ'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
