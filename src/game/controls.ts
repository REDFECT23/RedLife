import { ControlAction, ControlBindings } from './types';

export const CONTROL_ACTIONS: ControlAction[] = [
  'UP',
  'DOWN',
  'LEFT',
  'RIGHT',
  'FIRE',
  'DASH',
  'CHRONO',
  'CYBERDECK',
  'SWAP_WEAPON',
  'QUICKHACK_1',
  'QUICKHACK_2',
  'QUICKHACK_3',
  'QUICKHACK_4',
  'LAYER',
  'PAUSE',
  'CODEX',
  'RIG',
];

export interface ControlActionDef {
  action: ControlAction;
  label: string;
  hint: string;
  group: 'Движение' | 'Бой' | 'Кибердека' | 'Система';
}

export const CONTROL_ACTION_DEFS: ControlActionDef[] = [
  { action: 'UP', label: 'Вверх', hint: 'Движение · левый стик', group: 'Движение' },
  { action: 'DOWN', label: 'Вниз', hint: 'Движение · левый стик', group: 'Движение' },
  { action: 'LEFT', label: 'Влево', hint: 'Движение · левый стик', group: 'Движение' },
  { action: 'RIGHT', label: 'Вправо', hint: 'Движение · левый стик', group: 'Движение' },
  { action: 'FIRE', label: 'Огонь', hint: 'ЛКМ / RT / правый стик', group: 'Бой' },
  { action: 'DASH', label: 'Рывок', hint: 'Уклонение', group: 'Бой' },
  { action: 'CHRONO', label: 'Хроно-Спираль', hint: 'Замедление времени', group: 'Бой' },
  { action: 'SWAP_WEAPON', label: 'Смена оружия', hint: 'Следующий ствол', group: 'Бой' },
  { action: 'CYBERDECK', label: 'Кибердека', hint: 'Тактический режим · стик двигает курсор', group: 'Кибердека' },
  { action: 'QUICKHACK_1', label: 'Скрипт 1', hint: 'Слот 1 · в деке только выбор', group: 'Кибердека' },
  { action: 'QUICKHACK_2', label: 'Скрипт 2', hint: 'Слот 2 · в деке только выбор', group: 'Кибердека' },
  { action: 'QUICKHACK_3', label: 'Скрипт 3', hint: 'Слот 3 · в деке цикл ←', group: 'Кибердека' },
  { action: 'QUICKHACK_4', label: 'Скрипт 4', hint: 'Слот 4 · в деке цикл →', group: 'Кибердека' },
  { action: 'LAYER', label: 'Реальность / Сеть', hint: 'Переключить AR-слой', group: 'Движение' },
  { action: 'PAUSE', label: 'Пауза', hint: 'Стоп / продолжить', group: 'Система' },
  { action: 'CODEX', label: 'Справочник', hint: 'Импланты и скрипты', group: 'Система' },
  {
    action: 'RIG',
    label: 'Схема тела',
    hint: 'Открыть импланты на теле',
    group: 'Система',
  },
];

export const DEFAULT_BINDINGS: ControlBindings = {
  UP: { keyboard: ['KeyW', 'ArrowUp'], gamepad: [] },
  DOWN: { keyboard: ['KeyS', 'ArrowDown'], gamepad: [] },
  LEFT: { keyboard: ['KeyA', 'ArrowLeft'], gamepad: [] },
  RIGHT: { keyboard: ['KeyD', 'ArrowRight'], gamepad: [] },
  FIRE: { keyboard: ['KeyF'], gamepad: [7] },
  DASH: { keyboard: ['Space', 'ShiftLeft'], gamepad: [0] },
  CHRONO: { keyboard: ['KeyQ'], gamepad: [1] },
  CYBERDECK: { keyboard: ['KeyE', 'Tab'], gamepad: [2] },
  SWAP_WEAPON: { keyboard: ['KeyR'], gamepad: [3] },
  QUICKHACK_1: { keyboard: ['Digit1'], gamepad: [12] },
  QUICKHACK_2: { keyboard: ['Digit2'], gamepad: [13] },
  QUICKHACK_3: { keyboard: ['Digit3'], gamepad: [14] },
  QUICKHACK_4: { keyboard: ['Digit4'], gamepad: [15] },
  LAYER: { keyboard: ['KeyG'], gamepad: [4] },
  PAUSE: { keyboard: ['Escape', 'KeyP'], gamepad: [9] },
  CODEX: { keyboard: ['KeyI'], gamepad: [8] },
  RIG: { keyboard: ['KeyB'], gamepad: [5] },
};

const GAMEPAD_BUTTON_LABELS: Record<number, string> = {
  0: 'A',
  1: 'B',
  2: 'X',
  3: 'Y',
  4: 'LB',
  5: 'RB',
  6: 'LT',
  7: 'RT',
  8: 'Back',
  9: 'Start',
  10: 'LS',
  11: 'RS',
  12: 'D-Pad ↑',
  13: 'D-Pad ↓',
  14: 'D-Pad ←',
  15: 'D-Pad →',
};

const KEY_LABELS: Record<string, string> = {
  Space: 'Пробел',
  ShiftLeft: 'L-Shift',
  ShiftRight: 'R-Shift',
  ControlLeft: 'L-Ctrl',
  ControlRight: 'R-Ctrl',
  AltLeft: 'L-Alt',
  AltRight: 'R-Alt',
  Escape: 'Esc',
  Tab: 'Tab',
  Enter: 'Enter',
  Backspace: 'Backspace',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Mouse0: 'ЛКМ',
};

export function keyboardLabel(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num${code.slice(6)}`;
  return KEY_LABELS[code] ?? code;
}

export function gamepadButtonLabel(index: number): string {
  return GAMEPAD_BUTTON_LABELS[index] ?? `BTN ${index}`;
}

function readStringArray(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return [...fallback];
  return value.filter((v): v is string => typeof v === 'string' && v.length > 0).slice(0, 4);
}

function readNumberArray(value: unknown, fallback: number[]): number[] {
  if (!Array.isArray(value)) return [...fallback];
  return value
    .filter(
      (v): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 19
    )
    .slice(0, 4);
}

/** Merge stored/partial bindings with defaults so old saves stay loadable. */
export function sanitizeBindings(raw: unknown): ControlBindings {
  const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const out = {} as ControlBindings;
  for (const action of CONTROL_ACTIONS) {
    const entry = source[action] as { keyboard?: unknown; gamepad?: unknown } | undefined;
    out[action] = {
      keyboard: readStringArray(entry?.keyboard, DEFAULT_BINDINGS[action].keyboard),
      gamepad: readNumberArray(entry?.gamepad, DEFAULT_BINDINGS[action].gamepad),
    };
  }
  return out;
}

export function actionsForKeyboardCode(
  code: string,
  bindings: ControlBindings
): ControlAction[] {
  return CONTROL_ACTIONS.filter((action) => bindings[action].keyboard.includes(code));
}

export function computeKeyboardMove(
  bindings: ControlBindings,
  pressed: Set<string>
): { x: number; y: number } {
  let x = 0;
  let y = 0;
  if (bindings.LEFT.keyboard.some((code) => pressed.has(code))) x -= 1;
  if (bindings.RIGHT.keyboard.some((code) => pressed.has(code))) x += 1;
  if (bindings.UP.keyboard.some((code) => pressed.has(code))) y -= 1;
  if (bindings.DOWN.keyboard.some((code) => pressed.has(code))) y += 1;
  return { x, y };
}

export function getConnectedGamepad(): Gamepad | null {
  if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
  const pads = navigator.getGamepads();
  let fallback: Gamepad | null = null;
  for (const pad of pads) {
    if (!pad || !pad.connected) continue;
    if (pad.mapping === 'standard') return pad;
    if (!fallback) fallback = pad;
  }
  return fallback;
}

export interface GamepadFrame {
  connected: boolean;
  buttons: boolean[];
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  aimActive: boolean;
  firing: boolean;
  pressedActions: ControlAction[];
}

function applyDeadzone(value: number, deadzone = 0.22): number {
  if (!Number.isFinite(value) || Math.abs(value) < deadzone) return 0;
  const sign = Math.sign(value);
  return (value - sign * deadzone) / (1 - deadzone);
}

/** Read one frame and derive movement, aim, firing and edge-triggered actions. */
export function pollGamepad(
  pad: Gamepad,
  bindings: ControlBindings,
  prevButtons: boolean[]
): GamepadFrame {
  const buttons = pad.buttons.map((b) => Boolean(b?.pressed) || (b?.value ?? 0) > 0.5);
  const axes = pad.axes;

  let moveX = applyDeadzone(axes[0] ?? 0);
  let moveY = applyDeadzone(axes[1] ?? 0);

  const held = (action: ControlAction) =>
    bindings[action].gamepad.some((idx) => Boolean(buttons[idx]));

  if (held('LEFT')) moveX -= 1;
  if (held('RIGHT')) moveX += 1;
  if (held('UP')) moveY -= 1;
  if (held('DOWN')) moveY += 1;
  const moveLen = Math.hypot(moveX, moveY);
  if (moveLen > 1) {
    moveX /= moveLen;
    moveY /= moveLen;
  }

  let aimX = applyDeadzone(axes[2] ?? 0, 0.25);
  let aimY = applyDeadzone(axes[3] ?? 0, 0.25);
  const aimLen = Math.hypot(aimX, aimY);
  const aimActive = aimLen > 0.2;
  if (aimActive && aimLen > 0) {
    aimX /= aimLen;
    aimY /= aimLen;
  }

  const pressedActions = CONTROL_ACTIONS.filter((action) => {
    if (action === 'UP' || action === 'DOWN' || action === 'LEFT' || action === 'RIGHT') {
      return false;
    }
    return bindings[action].gamepad.some(
      (idx) => Boolean(buttons[idx]) && !Boolean(prevButtons[idx])
    );
  });

  return {
    connected: true,
    buttons,
    moveX,
    moveY,
    aimX,
    aimY,
    aimActive,
    firing: held('FIRE'),
    pressedActions,
  };
}
