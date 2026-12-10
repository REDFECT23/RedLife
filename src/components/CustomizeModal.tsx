import React, { useEffect, useRef } from 'react';
import { Check, Palette, RotateCcw, X } from 'lucide-react';
import {
  AURA_LABELS,
  AuraId,
  COAT_SWATCHES,
  CharacterLook,
  DEFAULT_LOOK,
  EMBLEM_LABELS,
  EmblemId,
  EYE_SWATCHES,
  FUR_SWATCHES,
  LOOK_PRESETS,
} from '../game/customization';
import { drawCharacterPreview } from '../game/renderer';
import { useUiScroll } from '../game/uiScroll';

interface CustomizeModalProps {
  look: CharacterLook;
  onChange: (next: CharacterLook) => void;
  onClose: () => void;
}

const AURA_IDS: AuraId[] = ['NONE', 'CYAN', 'ROSE', 'AMBER', 'VIOLET'];
const EMBLEM_IDS: EmblemId[] = ['NONE', 'FANG', 'SKULL', 'CIRCUIT'];

const ColorRow: React.FC<{
  title: string;
  hint?: string;
  value: string;
  swatches: string[];
  onChange: (color: string) => void;
}> = ({ title, hint, value, swatches, onChange }) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-stone-300">{title}</span>
      <label className="flex items-center gap-1.5 cursor-pointer">
        <span className="text-[10px] font-mono-num text-stone-500">{value.toUpperCase()}</span>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-6 h-5 bg-transparent border border-[#2D313B] cursor-pointer"
          aria-label={title}
        />
      </label>
    </div>
    <div className="flex flex-wrap gap-1.5">
      {swatches.map((color) => (
        <button
          key={color}
          type="button"
          onClick={() => onChange(color)}
          title={color}
          className={`w-7 h-6 border-2 cursor-pointer ${
            value.toLowerCase() === color.toLowerCase() ? 'border-amber-400' : 'border-[#090A0D]'
          }`}
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
    {hint && <p className="text-[10px] text-stone-500 leading-snug">{hint}</p>}
  </div>
);

const Slider: React.FC<{
  title: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}> = ({ title, value, min, max, onChange }) => (
  <div className="p-2 bg-[#15171D] border border-[#292D36] space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="text-stone-300">{title}</span>
      <span className="font-mono-num text-amber-300">{Math.round(value * 100)}%</span>
    </div>
    <input
      type="range"
      min={Math.round(min * 100)}
      max={Math.round(max * 100)}
      value={Math.round(value * 100)}
      onChange={(e) => onChange(Number(e.target.value) / 100)}
      className="w-full accent-amber-400 cursor-pointer"
    />
  </div>
);

export const CustomizeModal: React.FC<CustomizeModalProps> = ({ look, onChange, onClose }) => {
  const bodyRef = useRef<HTMLDivElement>(null);
  useUiScroll(bodyRef);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Live preview: the same drawWolfCharacter used in game.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let raf = 0;
    const start = performance.now();
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#0C0E12';
      ctx.fillRect(0, 0, w, h);
      ctx.save();
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = '#1E2530';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 22) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      ctx.restore();
      drawCharacterPreview(ctx, w, h, look, (performance.now() - start) / 1000);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [look]);

  return (
    <div
      className="ui-backdrop fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="ui-panel ink-panel w-full max-w-3xl max-h-[90dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-[#2A2E38] flex items-center justify-between gap-3 bg-[#14161D] shrink-0">
          <div className="flex items-center gap-2.5">
            <Palette className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F6F3EB] leading-none">
                Персонализация Волка
              </h2>
              <p className="text-xs text-stone-400 mt-1">
                Шерсть, костюм, визор, шрамы, хвост и нашивка — видно в игре сразу
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 bg-[#1D2028] hover:bg-[#282D38] text-stone-200 border-2 border-[#090A0D] cursor-pointer"
            aria-label="Закрыть"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          ref={bodyRef}
          className="p-4 sm:p-5 overflow-y-auto bg-[#101217] grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4"
        >
          <div className="space-y-2">
            <div className="relative border-2 border-[#090A0D] bg-[#0C0E12] hud-frame">
              <canvas ref={canvasRef} width={260} height={210} className="w-full block" />
              <span className="absolute left-2 top-1.5 text-[9px] font-mono-num tracking-widest text-cyan-300/80">
                LIVE PREVIEW
              </span>
            </div>
            <div className="text-[11px] text-stone-500 leading-snug">
              Настройки хранятся на этом устройстве и применяются к Волку на арене и в меню
              настроек.
            </div>
            <button
              type="button"
              onClick={() => onChange({ ...DEFAULT_LOOK })}
              className="w-full px-3 py-2 text-xs bg-[#1B1E26] hover:bg-[#252A35] text-stone-300 border border-[#2D313B] cursor-pointer flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Вернуть классический вид
            </button>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-display font-bold text-[#F6F3EB]">Готовые образы</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {LOOK_PRESETS.map((preset) => {
                  const active =
                    preset.look.furColor === look.furColor &&
                    preset.look.coatColor === look.coatColor &&
                    preset.look.aura === look.aura;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChange({ ...preset.look })}
                      className={`p-2 text-left border-2 cursor-pointer ${
                        active
                          ? 'bg-[#1D2430] border-amber-400'
                          : 'bg-[#15171D] border-[#292D36] hover:border-stone-500'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-3.5 h-3.5 border border-[#090A0D] shrink-0"
                          style={{ backgroundColor: preset.look.furColor }}
                        />
                        <span
                          className="w-3.5 h-3.5 border border-[#090A0D] shrink-0"
                          style={{ backgroundColor: preset.look.coatColor }}
                        />
                        <span className="font-display text-xs font-bold text-[#F6F3EB] truncate">
                          {preset.name}
                        </span>
                      </div>
                      <p className="text-[10px] text-stone-500 mt-1 leading-snug">{preset.hint}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#252933]">
              <ColorRow
                title="Шерсть"
                value={look.furColor}
                swatches={FUR_SWATCHES}
                onChange={(furColor) => onChange({ ...look, furColor })}
              />
              <ColorRow
                title="Костюм и броня"
                value={look.coatColor}
                swatches={COAT_SWATCHES}
                onChange={(coatColor) => onChange({ ...look, coatColor })}
              />
              <ColorRow
                title="Глаза"
                value={look.eyeColor}
                swatches={EYE_SWATCHES}
                onChange={(eyeColor) => onChange({ ...look, eyeColor })}
              />
            </div>

            <div className="space-y-2 pt-3 border-t border-[#252933]">
              <div className="text-xs font-display font-bold text-[#F6F3EB]">Детали</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onChange({ ...look, visor: !look.visor })}
                  className="p-2 bg-[#15171D] border border-[#292D36] hover:border-stone-500 flex items-center justify-between text-xs cursor-pointer"
                >
                  <span className="text-stone-300">Тактический визор</span>
                  <span
                    className={`px-2 py-0.5 font-mono-num font-bold ${
                      look.visor ? 'bg-emerald-500 text-stone-950' : 'bg-stone-800 text-stone-400'
                    }`}
                  >
                    {look.visor ? 'ВКЛ' : 'ВЫКЛ'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ ...look, scars: !look.scars })}
                  className="p-2 bg-[#15171D] border border-[#292D36] hover:border-stone-500 flex items-center justify-between text-xs cursor-pointer"
                >
                  <span className="text-stone-300">Шрамы от когтей</span>
                  <span
                    className={`px-2 py-0.5 font-mono-num font-bold ${
                      look.scars ? 'bg-emerald-500 text-stone-950' : 'bg-stone-800 text-stone-400'
                    }`}
                  >
                    {look.scars ? 'ВКЛ' : 'ВЫКЛ'}
                  </span>
                </button>
                <div className="p-2 bg-[#15171D] border border-[#292D36] flex items-center justify-between gap-2">
                  <span className="text-xs text-stone-300 shrink-0">Цвет визора</span>
                  <input
                    type="color"
                    value={look.visorColor}
                    onChange={(e) => onChange({ ...look, visorColor: e.target.value })}
                    className="w-8 h-6 bg-transparent border border-[#2D313B] cursor-pointer"
                    aria-label="Цвет визора"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <Slider
                  title="Длина хвоста"
                  value={look.tailLength}
                  min={0.5}
                  max={1.8}
                  onChange={(tailLength) => onChange({ ...look, tailLength })}
                />
                <Slider
                  title="Размер ушей"
                  value={look.earSize}
                  min={0.7}
                  max={1.6}
                  onChange={(earSize) => onChange({ ...look, earSize })}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#252933]">
              <div className="space-y-1.5">
                <div className="text-xs font-display font-bold text-[#F6F3EB]">Аура</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {AURA_IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChange({ ...look, aura: id })}
                      className={`px-2 py-1.5 text-[11px] border-2 cursor-pointer flex items-center gap-1.5 ${
                        look.aura === id
                          ? 'bg-[#1D2430] border-amber-400 text-[#F6F3EB]'
                          : 'bg-[#15171D] border-[#292D36] text-stone-300 hover:border-stone-500'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 border border-[#090A0D] shrink-0"
                        style={{
                          backgroundColor:
                            id === 'NONE'
                              ? '#3F3F46'
                              : id === 'CYAN'
                              ? '#22D3EE'
                              : id === 'ROSE'
                              ? '#FB7185'
                              : id === 'AMBER'
                              ? '#F59E0B'
                              : '#A855F7',
                        }}
                      />
                      {AURA_LABELS[id]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <div className="text-xs font-display font-bold text-[#F6F3EB]">Нашивка</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {EMBLEM_IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onChange({ ...look, emblem: id })}
                      className={`px-2 py-1.5 text-[11px] border-2 cursor-pointer ${
                        look.emblem === id
                          ? 'bg-[#1D2430] border-amber-400 text-[#F6F3EB]'
                          : 'bg-[#15171D] border-[#292D36] text-stone-300 hover:border-stone-500'
                      }`}
                    >
                      {EMBLEM_LABELS[id]}
                    </button>
                  ))}
                </div>
                <div className="p-2 bg-[#15171D] border border-[#292D36] flex items-center justify-between gap-2">
                  <span className="text-xs text-stone-300 shrink-0">Цвет нашивки</span>
                  <input
                    type="color"
                    value={look.emblemColor}
                    onChange={(e) => onChange({ ...look, emblemColor: e.target.value })}
                    className="w-8 h-6 bg-transparent border border-[#2D313B] cursor-pointer"
                    aria-label="Цвет нашивки"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[#2A2E38] bg-[#14161D] flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-sm font-bold ink-btn cursor-pointer flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" />
            Готово
          </button>
        </div>
      </div>
    </div>
  );
};
