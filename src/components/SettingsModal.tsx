import React, { useEffect, useState } from 'react';
import { Camera, Maximize2, Minimize2, Settings, Volume2, X } from 'lucide-react';
import { DEFAULT_SETTINGS } from '../game/save';
import { CameraMode, CameraSmoothing, GameSettings } from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

const CAMERA_MODES: { id: CameraMode; title: string; desc: string }[] = [
  {
    id: 'ROOM',
    title: 'Обзор комнаты',
    desc: 'Вся комната целиком в рамке (классический стиль TBOI).',
  },
  {
    id: 'DYNAMIC',
    title: 'Следящая камера',
    desc: 'Увеличенный масштаб и плавное слежение за Волком и прицелом.',
  },
  {
    id: 'FULLSCREEN',
    title: 'На весь экран',
    desc: 'Арена растягивается на 100% окна с плавной камерой и парящим интерфейсом.',
  },
];

const SMOOTH_LEVELS: { id: CameraSmoothing; title: string }[] = [
  { id: 'SNAPPY', title: 'Отзывчивая' },
  { id: 'SMOOTH', title: 'Плавная' },
  { id: 'CINEMATIC', title: 'Кинематографичная' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
}) => {
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [fsNotice, setFsNotice] = useState<string | null>(null);

  useEffect(() => {
    const onFsChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleBrowserFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
        setFsNotice(null);
      } else {
        await document.exitFullscreen();
        setFsNotice(null);
      }
    } catch {
      setFsNotice('Браузер ограничил системный полноэкранный режим — используйте вид камеры «На весь экран» выше.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="ink-panel w-full max-w-2xl max-h-[88dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#2A2E38] flex items-center justify-between gap-3 bg-[#14161D] shrink-0">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F6F3EB] leading-none">
                Настройки игры
              </h2>
              <p className="text-xs text-stone-400 mt-1">
                Параметры камеры, плавности анимации, звука и эффектов боя
              </p>
            </div>
          </div>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            className="p-2 bg-[#1D2028] hover:bg-[#282D38] text-stone-200 border-2 border-[#090A0D] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 bg-[#101217]">
          {/* Camera Mode */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-[#F6F3EB]">
                <Camera className="w-4 h-4 text-cyan-400" />
                <span>Вид камеры</span>
              </div>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={toggleBrowserFullscreen}
                className="px-2.5 py-1 text-xs font-medium bg-[#18202A] hover:bg-[#222E3D] text-cyan-200 border border-cyan-700/80 cursor-pointer flex items-center gap-1.5"
              >
                {isNativeFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {isNativeFullscreen ? 'Окно браузера' : 'Полный экран браузера'}
                </span>
              </button>
            </div>

            {fsNotice && (
              <div className="p-2 text-xs bg-amber-950/50 border border-amber-600/60 text-amber-200">
                {fsNotice}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {CAMERA_MODES.map((m) => {
                const active = settings.cameraMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onChange({ ...settings, cameraMode: m.id })}
                    className={`p-3 text-left border-2 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#1D2430] border-amber-400'
                        : 'bg-[#15171D] border-[#292D36] hover:border-stone-500'
                    }`}
                  >
                    <div className="font-display text-sm font-bold text-[#F6F3EB]">
                      {m.title}
                    </div>
                    <p className="text-[11px] text-stone-400 mt-1 leading-snug">{m.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Camera Smoothing */}
          <div className="space-y-2">
            <div className="text-sm font-display font-bold text-[#F6F3EB]">
              Плавность анимации камеры
            </div>
            <div className="grid grid-cols-3 gap-2">
              {SMOOTH_LEVELS.map((lv) => {
                const active = settings.cameraSmoothing === lv.id;
                return (
                  <button
                    key={lv.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onChange({ ...settings, cameraSmoothing: lv.id })}
                    className={`py-2 px-3 text-xs font-display font-bold border-2 cursor-pointer ${
                      active
                        ? 'bg-cyan-500 text-stone-950 border-[#090A0D]'
                        : 'bg-[#15171D] text-stone-300 border-[#292D36] hover:border-stone-500'
                    }`}
                  >
                    {lv.title}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Audio & Combat Feedback */}
          <div className="space-y-3.5 pt-2 border-t border-[#252933]">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-[#F6F3EB]">
              <Volume2 className="w-4 h-4 text-amber-400" />
              <span>Звук, тряска и интерфейс</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 bg-[#15171D] border border-[#292D36] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-stone-300">Громкость эффектов</span>
                  <span className="font-mono-num text-amber-300">
                    {Math.round(settings.sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.sfxVolume * 100)}
                  onChange={(e) =>
                    onChange({ ...settings, sfxVolume: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="p-3 bg-[#15171D] border border-[#292D36] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-stone-300">Громкость музыки</span>
                  <span className="font-mono-num text-amber-300">
                    {Math.round(settings.musicVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.musicVolume * 100)}
                  onChange={(e) =>
                    onChange({ ...settings, musicVolume: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div className="p-3 bg-[#15171D] border border-[#292D36] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-stone-300">Тряска камеры</span>
                  <span className="font-mono-num text-cyan-300">
                    {Math.round(settings.shakeIntensity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={150}
                  value={Math.round(settings.shakeIntensity * 100)}
                  onChange={(e) =>
                    onChange({ ...settings, shakeIntensity: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  onChange({ ...settings, showDamageNumbers: !settings.showDamageNumbers })
                }
                className="p-3 bg-[#15171D] border border-[#292D36] hover:border-stone-500 flex items-center justify-between text-xs cursor-pointer"
              >
                <span className="text-stone-300">Показывать цифры урона</span>
                <span
                  className={`px-2 py-0.5 font-mono-num font-bold ${
                    settings.showDamageNumbers
                      ? 'bg-emerald-500 text-stone-950'
                      : 'bg-stone-800 text-stone-400'
                  }`}
                >
                  {settings.showDamageNumbers ? 'ВКЛ' : 'ВЫКЛ'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#2A2E38] bg-[#14161D] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onChange({ ...DEFAULT_SETTINGS })}
            className="px-3.5 py-1.5 text-xs font-medium bg-[#1B1E26] hover:bg-[#252A35] text-stone-300 border border-[#2D313B] cursor-pointer"
          >
            Сбросить по умолчанию
          </button>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClose}
            className="px-5 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-display text-sm font-bold ink-btn cursor-pointer"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
};
