import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Gamepad2,
  Keyboard,
  Maximize2,
  Minimize2,
  Monitor,
  RotateCcw,
  Settings,
  Smartphone,
  Sparkles,
  UserRound,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import {
  CONTROL_ACTION_DEFS,
  CONTROL_ACTIONS,
  DEFAULT_BINDINGS,
  gamepadButtonLabel,
  getConnectedGamepad,
  keyboardLabel,
  sanitizeBindings,
} from '../game/controls';
import { DEFAULT_SETTINGS } from '../game/save';
import { useUiScroll } from '../game/uiScroll';
import {
  CameraMode,
  CameraSmoothing,
  ControlAction,
  GameSettings,
  GraphicsQuality,
  MenuScrollStick,
} from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
  onOpenCustomize?: () => void;
  onOpenArmory?: () => void;
  onInstall?: () => void;
  canInstall?: boolean;
  installed?: boolean;
  isAndroid?: boolean;
  isIOS?: boolean;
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

const SCROLL_STICKS: { id: MenuScrollStick; title: string; desc: string }[] = [
  { id: 'RIGHT', title: 'Правый стик', desc: 'Прицельный стик листает списки, пока открыто меню' },
  { id: 'LEFT', title: 'Левый стик', desc: 'Стик движения листает списки, пока открыто меню' },
  { id: 'OFF', title: 'Выкл', desc: 'Джойстик не прокручивает меню' },
];

const GRAPHICS_LEVELS: { id: GraphicsQuality; title: string; desc: string }[] = [
  {
    id: 'LOW',
    title: 'Низкое',
    desc: 'Рендер 1:1, без света, зерна и половины частиц — для слабых телефонов.',
  },
  {
    id: 'MEDIUM',
    title: 'Среднее',
    desc: 'Чуть больше резкости, полный свет, но без тяжёлых экранных эффектов.',
  },
  {
    id: 'HIGH',
    title: 'Высокое',
    desc: 'Суперсэмплинг до 2x, вся светотень, блики, зерно и все частицы.',
  },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onChange,
  onClose,
  onOpenCustomize,
  onOpenArmory,
  onInstall,
  canInstall = false,
  installed = false,
  isAndroid = false,
  isIOS = false,
}) => {
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [fsNotice, setFsNotice] = useState<string | null>(null);
  const [listen, setListen] = useState<{
    action: ControlAction;
    device: 'keyboard' | 'gamepad';
  } | null>(null);
  const [padName, setPadName] = useState<string | null>(null);

  const bindings = sanitizeBindings(settings.bindings);
  const bodyRef = useRef<HTMLDivElement>(null);
  useUiScroll(bodyRef);

  const assignBinding = (
    action: ControlAction,
    device: 'keyboard' | 'gamepad',
    value: string | number
  ) => {
    const next = sanitizeBindings(settings.bindings);
    if (device === 'keyboard') {
      for (const a of CONTROL_ACTIONS) {
        next[a].keyboard = next[a].keyboard.filter((v) => v !== value);
      }
      next[action].keyboard = [String(value)];
    } else {
      for (const a of CONTROL_ACTIONS) {
        next[a].gamepad = next[a].gamepad.filter((v) => v !== value);
      }
      next[action].gamepad = [Number(value)];
    }
    onChange({ ...settings, bindings: next });
  };

  useEffect(() => {
    const update = () => setPadName(getConnectedGamepad()?.id ?? null);
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, []);

  // Capture the next physical key while a binding button is active.
  useEffect(() => {
    if (listen?.device !== 'keyboard') return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code === 'Backspace') {
        setListen(null);
        return;
      }
      assignBinding(listen.action, 'keyboard', e.code);
      setListen(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [listen, settings]);

  // Capture the next gamepad button while a gamepad binding is active.
  useEffect(() => {
    if (listen?.device !== 'gamepad') return;
    let raf = 0;
    let prev: boolean[] = [];
    const loop = () => {
      const pad = getConnectedGamepad();
      if (!pad) {
        raf = requestAnimationFrame(loop);
        return;
      }
      const buttons = pad.buttons.map((b) => Boolean(b?.pressed) || (b?.value ?? 0) > 0.5);
      const idx = buttons.findIndex((pressed, i) => pressed && !prev[i]);
      prev = buttons;
      if (idx >= 0) {
        assignBinding(listen.action, 'gamepad', idx);
        setListen(null);
        return;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [listen, settings]);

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
      className="ui-backdrop fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="ui-panel ink-panel w-full max-w-2xl max-h-[88dvh] flex flex-col overflow-hidden"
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
                Камера, звук, эффекты боя и раскладка клавиатуры/геймпада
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
        <div ref={bodyRef} className="p-5 overflow-y-auto space-y-5 bg-[#101217]">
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

          {/* Graphics & Effects */}
          <div className="space-y-2.5 pt-3 border-t border-[#252933]">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-[#F6F3EB]">
              <Monitor className="w-4 h-4 text-cyan-400" />
              <span>Графика и эффекты</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {GRAPHICS_LEVELS.map((lv) => {
                const active = settings.graphicsQuality === lv.id;
                return (
                  <button
                    key={lv.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onChange({ ...settings, graphicsQuality: lv.id })}
                    className={`p-3 text-left border-2 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#1D2430] border-amber-400'
                        : 'bg-[#15171D] border-[#292D36] hover:border-stone-500'
                    }`}
                  >
                    <div className="font-display text-sm font-bold text-[#F6F3EB]">{lv.title}</div>
                    <p className="text-[11px] text-stone-400 mt-1 leading-snug">{lv.desc}</p>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => onChange({ ...settings, ultraLowSpec: !settings.ultraLowSpec })}
              className={`w-full p-3 border-2 flex items-center justify-between gap-3 text-xs cursor-pointer text-left ${
                settings.ultraLowSpec
                  ? 'bg-[#2A1717] border-rose-500'
                  : 'bg-[#15171D] border-[#292D36] hover:border-stone-500'
              }`}
            >
              <span className="text-stone-300">
                Режим самых слабых устройств
                <span className="block text-[10px] text-stone-500 mt-0.5">
                  Разрешение ×0.6, без частиц, света и сглаживания, кадры 30/с — для древних
                  телефонов и ноутбуков
                </span>
              </span>
              <span
                className={`px-2 py-0.5 font-mono-num font-bold shrink-0 ${
                  settings.ultraLowSpec
                    ? 'bg-rose-500 text-stone-950'
                    : 'bg-stone-800 text-stone-400'
                }`}
              >
                {settings.ultraLowSpec ? 'ВКЛ' : 'ВЫКЛ'}
              </span>
            </button>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onChange({ ...settings, antialiasing: !settings.antialiasing })}
                className="p-3 bg-[#15171D] border border-[#292D36] hover:border-stone-500 flex items-center justify-between gap-3 text-xs cursor-pointer text-left"
              >
                <span className="text-stone-300">
                  Сглаживание
                  <span className="block text-[10px] text-stone-500 mt-0.5">
                    Чёткие пиксельные края, если выключить
                  </span>
                </span>
                <span
                  className={`px-2 py-0.5 font-mono-num font-bold shrink-0 ${
                    settings.antialiasing
                      ? 'bg-emerald-500 text-stone-950'
                      : 'bg-stone-800 text-stone-400'
                  }`}
                >
                  {settings.antialiasing ? 'ВКЛ' : 'ВЫКЛ'}
                </span>
              </button>

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onChange({ ...settings, showEffects: !settings.showEffects })}
                className="p-3 bg-[#15171D] border border-[#292D36] hover:border-stone-500 flex items-center justify-between gap-3 text-xs cursor-pointer text-left"
              >
                <span className="text-stone-300">
                  Эффекты и частицы
                  <span className="block text-[10px] text-stone-500 mt-0.5">
                    Вспышки, искры, зерно и экранная тряска
                  </span>
                </span>
                <span
                  className={`px-2 py-0.5 font-mono-num font-bold shrink-0 ${
                    settings.showEffects
                      ? 'bg-emerald-500 text-stone-950'
                      : 'bg-stone-800 text-stone-400'
                  }`}
                >
                  {settings.showEffects ? 'ВКЛ' : 'ВЫКЛ'}
                </span>
              </button>
            </div>

            {onOpenCustomize && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={onOpenCustomize}
                className="w-full p-3 bg-[#18202A] hover:bg-[#222E3D] border border-cyan-700/70 flex items-center justify-between gap-3 text-xs cursor-pointer text-left"
              >
                <span className="text-stone-200 flex items-center gap-2">
                  <UserRound className="w-4 h-4 text-cyan-300 shrink-0" />
                  <span>
                    Персонализация Волка
                    <span className="block text-[10px] text-stone-500 mt-0.5">
                      Шерсть, костюм, визор, шрамы, аура и нашивка
                    </span>
                  </span>
                </span>
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              </button>
            )}

            {onOpenArmory && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={onOpenArmory}
                className="w-full p-3 bg-[#1A1F26] hover:bg-[#242C36] border border-amber-700/60 flex items-center justify-between gap-3 text-xs cursor-pointer text-left"
              >
                <span className="text-stone-200 flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>
                    Арсенал и модификации
                    <span className="block text-[10px] text-stone-500 mt-0.5">
                      Все стволы с 2D-голограммой, детали и смена внешнего вида
                    </span>
                  </span>
                </span>
                <span className="text-[10px] font-mono-num text-cyan-300 shrink-0">ГОЛО</span>
              </button>
            )}

            <div className="p-3 bg-[#15171D] border border-[#292D36] flex items-center justify-between gap-3">
              <span className="text-stone-200 flex items-center gap-2 text-xs">
                {isAndroid ? (
                  <Smartphone className="w-4 h-4 text-emerald-300 shrink-0" />
                ) : (
                  <Download className="w-4 h-4 text-cyan-300 shrink-0" />
                )}
                <span>
                  Установить RedLife
                  <span className="block text-[10px] text-stone-500 mt-0.5">
                    {installed
                      ? 'Приложение уже установлено — игра работает без браузера'
                      : isAndroid
                      ? 'На Android: установка в один тап, офлайн и полный экран'
                      : isIOS
                      ? 'iPhone: Поделиться → «На экран Домой»'
                      : 'Windows/macOS: ярлык в меню приложений и офлайн-запуск'}
                  </span>
                </span>
              </span>
              {installed ? (
                <span className="px-2 py-1 text-[10px] font-mono-num font-bold text-emerald-300 bg-emerald-500/10 border border-emerald-500/40 shrink-0">
                  ОК
                </span>
              ) : canInstall && onInstall ? (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={onInstall}
                  className="px-2.5 py-1 text-[10px] font-display font-bold text-stone-950 bg-emerald-400 border border-[#090A0D] cursor-pointer shrink-0"
                >
                  УСТАНОВИТЬ
                </button>
              ) : (
                <span className="px-2 py-1 text-[10px] font-mono-num text-stone-400 border border-[#2D313B] shrink-0">
                  {isAndroid ? 'МЕНЮ →' : isIOS ? 'ПОДЕЛИТЬСЯ' : 'МЕНЮ →'}
                </span>
              )}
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

              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  onChange({ ...settings, simpleLighting: !settings.simpleLighting })
                }
                className="p-3 bg-[#15171D] border border-[#292D36] hover:border-stone-500 flex items-center justify-between gap-3 text-xs cursor-pointer sm:col-span-2 text-left"
              >
                <span className="text-stone-300">
                  Отключить сложный свет
                  <span className="block text-[10px] text-stone-500 mt-0.5">
                    Убирает маску тьмы, ореолы вывесок и блики — для слабых ПК
                  </span>
                </span>
                <span
                  className={`px-2 py-0.5 font-mono-num font-bold shrink-0 ${
                    settings.simpleLighting
                      ? 'bg-emerald-500 text-stone-950'
                      : 'bg-stone-800 text-stone-400'
                  }`}
                >
                  {settings.simpleLighting ? 'ВКЛ' : 'ВЫКЛ'}
                </span>
              </button>
            </div>
          </div>

          {/* Cyberdeck scripts */}
          <div className="space-y-3 pt-3 border-t border-[#252933]">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-[#F6F3EB]">
              <span className="font-mono-num text-[11px] px-1.5 py-0.5 bg-cyan-950/70 border border-cyan-700/70 text-cyan-300">
                ДЕКА
              </span>
              <span>Скрипты кибердеки</span>
            </div>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                onChange({ ...settings, promptScriptPickup: !settings.promptScriptPickup })
              }
              className="w-full p-3 bg-[#15171D] border border-[#292D36] hover:border-cyan-600 flex items-center justify-between gap-3 text-xs cursor-pointer text-left"
            >
              <span className="text-stone-300">
                Спрашивать перед загрузкой скрипта
                <span className="block text-[10px] text-stone-500 mt-0.5">
                  ВКЛ — скрипт на полу ждёт выбора: Enter или выстрел — взять,
                  Backspace — пропустить, отойти — тоже пропустить. ВЫКЛ — скрипт
                  загружается сам, как остальной лут.
                </span>
              </span>
              <span
                className={`px-2 py-0.5 font-mono-num font-bold shrink-0 border ${
                  settings.promptScriptPickup
                    ? 'bg-cyan-400 text-stone-950 border-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.6)]'
                    : 'bg-stone-800 text-stone-400 border-stone-700'
                }`}
              >
                {settings.promptScriptPickup ? 'СПРОС' : 'САМ'}
              </span>
            </button>
          </div>

          {/* Controls & Gamepad */}
          <div className="space-y-3 pt-3 border-t border-[#252933]">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-[#F6F3EB]">
                <Gamepad2 className="w-4 h-4 text-emerald-400" />
                <span>Управление · клавиатура и геймпад</span>
              </div>
              <span
                className={`text-[11px] font-mono-num px-2 py-0.5 border ${
                  padName
                    ? 'bg-emerald-950/60 border-emerald-600/70 text-emerald-300'
                    : 'bg-[#15171D] border-[#2D313B] text-stone-500'
                }`}
              >
                {padName ? 'ГЕЙМПАД ПОДКЛЮЧЁН' : 'ГЕЙМПАД НЕ НАЙДЕН'}
              </span>
            </div>

            <p className="text-[11px] text-stone-400 leading-relaxed">
              Левый стик — движение, правый — прицел и автоматический огонь при отклонении;
              RT — огонь без прицеливания. A на скрипте кибердеки — взять его, B —
              пропустить (или просто отойди от скрипта).
              В режиме кибердеки правый стик двигает курсор
              наведения, D-pad ←/→ меняет скрипт без запуска, RT/A применяет его по цели
              под курсором. Меню полностью проходятся с пада: D-pad выбирает,
              A нажимает, B возвращает назад, выбранный стик листает списки. Кнопки
              ниже переназначаются: нажмите на клавишу/кнопку и введите новое
              значение (Backspace — отмена).
            </p>

            <div className="p-3 bg-[#15171D] border border-[#292D36] space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs text-stone-300">
                  Прокрутка меню стиком
                  <span className="block text-[10px] text-stone-500 mt-0.5">
                    Главное меню, схема тела, справочник, настройки и итоги забега
                  </span>
                </span>
                <div className="flex gap-1.5 shrink-0">
                  {SCROLL_STICKS.map((s) => {
                    const active = settings.menuScrollStick === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        title={s.desc}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => onChange({ ...settings, menuScrollStick: s.id })}
                        className={`px-2.5 py-1 text-[11px] font-display font-bold border cursor-pointer ${
                          active
                            ? 'bg-cyan-500 text-stone-950 border-[#090A0D]'
                            : 'bg-[#101318] text-stone-300 border-[#2D313B] hover:border-cyan-600'
                        }`}
                      >
                        {s.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {CONTROL_ACTION_DEFS.map((def) => {
                const binding = bindings[def.action];
                const listeningKeyboard =
                  listen?.action === def.action && listen.device === 'keyboard';
                const listeningGamepad =
                  listen?.action === def.action && listen.device === 'gamepad';
                return (
                  <div
                    key={def.action}
                    className={`p-2 border flex items-center justify-between gap-2 ${
                      listeningKeyboard || listeningGamepad
                        ? 'bg-[#20232C] border-amber-400'
                        : 'bg-[#15171D] border-[#292D36]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-stone-200 truncate">{def.label}</div>
                      <div className="text-[10px] text-stone-500 truncate">{def.hint}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        title={`Клавиатура: ${binding.keyboard.map(keyboardLabel).join(', ') || 'не задано'}`}
                        onClick={() =>
                          setListen(
                            listeningKeyboard ? null : { action: def.action, device: 'keyboard' }
                          )
                        }
                        className={`min-w-[58px] px-1.5 py-1 text-[10px] font-mono-num border cursor-pointer flex items-center justify-center gap-1 ${
                          listeningKeyboard
                            ? 'bg-amber-500 text-stone-950 border-[#090A0D] animate-pulse'
                            : 'bg-[#101318] text-cyan-200 border-[#2D313B] hover:border-cyan-500'
                        }`}
                      >
                        <Keyboard className="w-3 h-3 shrink-0" />
                        <span className="truncate max-w-[62px]">
                          {listeningKeyboard
                            ? 'Нажмите…'
                            : binding.keyboard.map(keyboardLabel).join('/') || '—'}
                        </span>
                      </button>
                      <button
                        type="button"
                        title={`Геймпад: ${binding.gamepad.map(gamepadButtonLabel).join(', ') || 'не задано'}`}
                        onClick={() =>
                          setListen(
                            listeningGamepad ? null : { action: def.action, device: 'gamepad' }
                          )
                        }
                        className={`min-w-[52px] px-1.5 py-1 text-[10px] font-mono-num border cursor-pointer flex items-center justify-center ${
                          listeningGamepad
                            ? 'bg-emerald-400 text-stone-950 border-[#090A0D] animate-pulse'
                            : 'bg-[#101318] text-emerald-200 border-[#2D313B] hover:border-emerald-500'
                        }`}
                      >
                        {listeningGamepad
                          ? 'Кнопка…'
                          : binding.gamepad.map(gamepadButtonLabel).join('/') || '—'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] text-stone-500">
                {padName ? `Подключён: ${padName}` : 'Подключите геймпад и нажмите любую кнопку.'}
              </span>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  onChange({ ...settings, bindings: sanitizeBindings(DEFAULT_BINDINGS) })
                }
                className="px-2.5 py-1 text-xs font-medium bg-[#1B1E26] hover:bg-[#252A35] text-stone-300 border border-[#2D313B] cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Сбросить управление</span>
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
