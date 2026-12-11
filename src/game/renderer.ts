import {
  AUGMENTS,
  ENEMY_HACK_DEFS,
  ENEMY_IMPLANTS,
  IMPLANTS,
  KEY_COLORS,
  QUICKHACKS,
  ROOM_H,
  ROOM_W,
  getFloorTheme,
  WALL_THICKNESS,
  getLightScenario,
  WEAPONS,
} from './data';
import { WEAPON_PARTS, drawWeaponPreview, equippedPartVisuals } from './weaponParts';
import { AURA_COLORS, CharacterLook, DEFAULT_LOOK } from './customization';
import { isLaserLive, laserCycleRatio } from './hazards';
import {
  Afterimage,
  CameraMode,
  EnemyState,
  FloatingText,
  GraphicsQuality,
  GrenadeHazard,
  Obstacle,
  Particle,
  Pickup,
  PlayerState,
  Projectile,
  QuickhackId,
  RoomData,
  SceneTransitionState,
  WorldLayer,
} from './types';

export interface CameraViewState {
  x: number;
  y: number;
  zoom: number;
  slideX: number;
  slideY: number;
}

export interface CameraTransform {
  cw: number;
  ch: number;
  scale: number;
  camX: number;
  camY: number;
}

export function computeCameraTransform(
  cw: number,
  ch: number,
  mode: CameraMode,
  cam: CameraViewState
): CameraTransform {
  const safeW = Math.max(1, cw);
  const safeH = Math.max(1, ch);
  const fitScale = Math.min(safeW / ROOM_W, safeH / ROOM_H);
  const coverScale = Math.max(safeW / ROOM_W, safeH / ROOM_H);

  let scale = fitScale * cam.zoom;
  if (mode === 'FULLSCREEN') {
    scale = coverScale * cam.zoom;
  }

  return {
    cw: safeW,
    ch: safeH,
    scale,
    camX: cam.x + cam.slideX,
    camY: cam.y + cam.slideY,
  };
}

export interface RenderContextState {
  room: RoomData;
  lockedDoors?: Partial<Record<'N' | 'S' | 'E' | 'W', boolean>>;
  /** Doors welded shut in Reality; only the Net gets through. */
  blockedDoors?: Partial<Record<'N' | 'S' | 'E' | 'W', boolean>>;
  sector: number;
  player: PlayerState;
  projectiles: Projectile[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  afterimages: Afterimage[];
  mouseX: number;
  mouseY: number;
  time: number;
  shakeX: number;
  shakeY: number;
  cyberdeckOpen: boolean;
  selectedQuickhack: QuickhackId;
  hoveredPickup: Pickup | null;
  enemySlowPercent: number;
  cameraMode: CameraMode;
  camera: CameraViewState;
  showDamageNumbers: boolean;
  layer: WorldLayer;
  /** 0..1 cyberpsychosis: screen tearing, chromatic noise and a red vignette. */
  psychosis: number;
  /** Skips the dark mask, sign haze and bloom passes for low-end GPUs. */
  simpleLighting: boolean;
  /** Render preset, antialiasing and cosmetic effects switches. */
  graphics: {
    quality: GraphicsQuality;
    antialiasing: boolean;
    effects: boolean;
    ultraLowSpec?: boolean;
  };
  /** Wolf appearance picked in the customization screen. */
  look: CharacterLook;
  /** Active screen-space wipe between rooms, layers or sectors. */
  transition?: SceneTransitionState | null;
  /** Custom-level trigger zones to highlight in playtest. */
  customTriggers?: Array<{ x: number; y: number; w: number; h: number; subtype: string; fired?: boolean }>;
  /** Custom-level spawner positions/radii to highlight in playtest. */
  customSpawners?: Array<{ x: number; y: number }>;
  /** Other wolves in the LAN raid, drawn as neon ghosts. */
  remoteWolves?: RemoteWolf[];
}

export interface RemoteWolf {
  id: string;
  name: string;
  x: number;
  y: number;
  aimAngle: number;
  color: string;
  hp: number;
  maxHp: number;
  floor: number;
  /** Skin sent by the other player, so their wolf looks the way they built it. */
  look?: CharacterLook;
}

const INK = '#0B0C10';

function drawInkRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke = INK,
  lineWidth = 2.5
) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.strokeRect(x, y, w, h);
}

function drawCrossHatch(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  step = 10,
  alpha = 0.14
) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = `rgba(10, 11, 14, ${alpha})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = -h; i < w + h; i += step) {
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i - h * 0.6, y + h);
  }
  ctx.stroke();
  ctx.restore();
}

function withAlpha(hex: string, alpha: number) {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const n = parseInt(full, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawFloorAndWalls(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  lockedDoors: Partial<Record<'N' | 'S' | 'E' | 'W', boolean>>,
  sector: number,
  time: number,
  chrono: boolean,
  playerHpRatio = 1.0,
  hasEnemies = false,
  blockedDoors: Partial<Record<'N' | 'S' | 'E' | 'W', boolean>> = {}
) {
  const theme = getFloorTheme(sector);

  // Base sector concrete
  ctx.fillStyle = chrono ? theme.floorChrono : theme.floor;
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);

  // Subtle floor grid tiles (hand-inked comic feel)
  const tile = 64;
  ctx.strokeStyle = chrono ? 'rgba(56, 189, 248, 0.08)' : theme.grid;
  ctx.lineWidth = 1.2;
  for (let gx = WALL_THICKNESS; gx < ROOM_W - WALL_THICKNESS; gx += tile) {
    ctx.beginPath();
    ctx.moveTo(gx, WALL_THICKNESS);
    ctx.lineTo(gx + (gx % 128 === 0 ? 2 : -1), ROOM_H - WALL_THICKNESS);
    ctx.stroke();
  }
  for (let gy = WALL_THICKNESS; gy < ROOM_H - WALL_THICKNESS; gy += tile) {
    ctx.beginPath();
    ctx.moveTo(WALL_THICKNESS, gy);
    ctx.lineTo(ROOM_W - WALL_THICKNESS, gy + (gy % 128 === 0 ? -1.5 : 1.5));
    ctx.stroke();
  }

  // Ambient Cyberpunk Corner Vignette & Dynamic Flickering Lights (synced with low HP & combat)
  ctx.save();
  const isLowHp = playerHpRatio < 0.3;
  const isCombat = hasEnemies || isLowHp || room.enemies.length > 0;
  const flickerSpeed = isLowHp ? 52 : isCombat ? 34 : 14;
  const flickerDepth = isLowHp ? 0.42 : isCombat ? 0.25 : 0.09;
  const flicker = Math.sin(time * flickerSpeed) * flickerDepth + (Math.sin(time * 88) > 0.78 ? -0.3 : 0);
  const vignetteAlpha = Math.max(0.25, Math.min(0.92, 0.52 + flicker));

  const roomGrad = ctx.createRadialGradient(ROOM_W / 2, ROOM_H / 2, ROOM_W * 0.2, ROOM_W / 2, ROOM_H / 2, ROOM_W * 0.75);
  roomGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  roomGrad.addColorStop(1, isLowHp ? `rgba(239, 68, 68, ${vignetteAlpha})` : `rgba(15, 23, 42, ${vignetteAlpha})`);
  ctx.fillStyle = roomGrad;
  ctx.fillRect(WALL_THICKNESS, WALL_THICKNESS, ROOM_W - WALL_THICKNESS * 2, ROOM_H - WALL_THICKNESS * 2);

  for (let i = 0; i < 16; i++) {
    const px = (Math.sin(time * 0.6 + i * 1.7) * 0.5 + 0.5) * (ROOM_W - WALL_THICKNESS * 2) + WALL_THICKNESS;
    const py = (Math.cos(time * 0.5 + i * 2.3) * 0.5 + 0.5) * (ROOM_H - WALL_THICKNESS * 2) + WALL_THICKNESS;
    const pSize = 1.2 + (i % 3);
    const alphaPulse = Math.max(0.1, Math.sin(time * 14 + i) * 0.35 + 0.45);
    ctx.fillStyle = isLowHp ? `rgba(239, 68, 68, ${alphaPulse})` : i % 2 === 0 ? `rgba(34, 211, 238, ${alphaPulse})` : `rgba(244, 63, 94, ${alphaPulse})`;
    ctx.beginPath();
    ctx.arc(px, py, pSize, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Outdoor Street Sectors (1-3): Puddle reflections and expanding ripples on the pavement
  if (sector <= 3) {
    ctx.save();
    // Wet pavement glossy sheen
    ctx.fillStyle = 'rgba(14, 165, 233, 0.04)';
    ctx.fillRect(WALL_THICKNESS, WALL_THICKNESS, ROOM_W - WALL_THICKNESS * 2, ROOM_H - WALL_THICKNESS * 2);

    for (let i = 0; i < 20; i++) {
      const px = (((i * 181 + 53) % (ROOM_W - WALL_THICKNESS * 2 - 40))) + WALL_THICKNESS + 20;
      const py = (((i * 277 + 89) % (ROOM_H - WALL_THICKNESS * 2 - 40))) + WALL_THICKNESS + 20;
      const cycle = (time * 2.4 + i * 0.33) % 1;
      const rad = 3 + cycle * 22;
      const alpha = (1 - cycle) * 0.28;

      ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(px, py, rad, rad * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();

      if (cycle < 0.28) {
        ctx.fillStyle = `rgba(224, 242, 254, ${(1 - cycle * 3.5) * 0.6})`;
        ctx.beginPath();
        ctx.arc(px, py, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Room-type floor markings
  if (room.type === 'START') {
    ctx.save();
    ctx.strokeStyle = `${theme.accent}33`;
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 8]);
    ctx.strokeRect(ROOM_W / 2 - 110, ROOM_H / 2 - 70, 220, 140);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(237, 234, 226, 0.18)';
    ctx.font = '700 13px "Oswald", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`ЭТАЖ ${sector} · WASD + МЫШЬ`, ROOM_W / 2, ROOM_H / 2 + 95);
    ctx.restore();
  } else if (room.type === 'IMPLANT_LAB') {
    ctx.save();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ROOM_W / 2, ROOM_H / 2, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(34, 211, 238, 0.07)';
    ctx.fill();
    ctx.fillStyle = 'rgba(103, 232, 249, 0.48)';
    ctx.font = '700 12px "Oswald", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ПОДПОЛЬНАЯ КЛИНИКА ИМПЛАНТОВ', ROOM_W / 2, ROOM_H / 2 - 92);
    ctx.restore();
  } else if (room.type === 'SHOP') {
    ctx.save();
    ctx.fillStyle = 'rgba(217, 119, 6, 0.08)';
    ctx.fillRect(ROOM_W / 2 - 220, ROOM_H / 2 - 75, 440, 150);
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.32)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ROOM_W / 2 - 220, ROOM_H / 2 - 75, 440, 150);
    ctx.fillStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.font = '700 13px "Oswald", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('РИППЕР-ДОК · ЧЁРНЫЙ РЫНОК (ПОДОЙДИТЕ ДЛЯ ПОКУПКИ)', ROOM_W / 2, ROOM_H / 2 - 88);
    ctx.restore();
  } else if (room.type === 'VAULT') {
    ctx.save();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
    ctx.fillRect(ROOM_W / 2 - 190, ROOM_H / 2 - 90, 380, 180);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(ROOM_W / 2 - 190, ROOM_H / 2 - 90, 380, 180);
    ctx.fillStyle = 'rgba(253, 224, 71, 0.78)';
    ctx.font = '700 13px "Oswald", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('СЕКРЕТНЫЙ СЕЙФ СБ · ЗАПЕРТО НА КЛЮЧ-КАРТУ', ROOM_W / 2, ROOM_H / 2 - 102);
    ctx.restore();
  } else if (room.type === 'BOSS') {
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.24)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ROOM_W / 2, ROOM_H / 2, 110, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Persistent floor decals
  for (const d of room.decals) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle);
    ctx.globalAlpha = d.alpha;
    if (d.kind === 'CASING') {
      ctx.fillStyle = '#D97706';
      ctx.fillRect(-3, -1.3, 6, 2.6);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 0.8;
      ctx.strokeRect(-3, -1.3, 6, 2.6);
    } else if (d.kind === 'SCORCH') {
      ctx.fillStyle = '#090A0D';
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(1, 24 * d.scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#27272A';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(1, 12 * d.scale), Math.max(1, 8 * d.scale), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(10 * d.scale, 4 * d.scale, Math.max(1, 4 * d.scale), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Outer Wall framing (inked comic borders)
  ctx.fillStyle = theme.wall;
  ctx.fillRect(0, 0, ROOM_W, WALL_THICKNESS);
  ctx.fillRect(0, ROOM_H - WALL_THICKNESS, ROOM_W, WALL_THICKNESS);
  ctx.fillRect(0, 0, WALL_THICKNESS, ROOM_H);
  ctx.fillRect(ROOM_W - WALL_THICKNESS, 0, WALL_THICKNESS, ROOM_H);

  // Inner wall bevel highlight
  ctx.fillStyle = theme.wallTop;
  ctx.fillRect(WALL_THICKNESS - 8, WALL_THICKNESS - 8, ROOM_W - (WALL_THICKNESS - 8) * 2, 8);

  // Neon light strip running along the top wall (sector accent, gently flickering)
  ctx.save();
  const stripFlicker =
    0.74 + 0.2 * Math.sin(time * 3.1) + (Math.sin(time * 43) > 0.94 ? -0.38 : 0);
  ctx.shadowColor = theme.accent;
  ctx.shadowBlur = 22;
  ctx.fillStyle = theme.accent;
  ctx.globalAlpha = Math.max(0.22, Math.min(0.96, stripFlicker));
  ctx.fillRect(WALL_THICKNESS + 16, 9, ROOM_W - (WALL_THICKNESS + 16) * 2, 3);
  ctx.restore();

  // Stenciled sector id on the wall plate
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = theme.accent;
  ctx.font = '700 26px "Oswald", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ЭТАЖ ${String(sector).padStart(2, '0')}`, ROOM_W / 2, 40);
  ctx.restore();

  // Tinted light pools in the four corners of the arena
  ctx.save();
  const cornerSpots: [number, number][] = [
    [WALL_THICKNESS + 40, WALL_THICKNESS + 40],
    [ROOM_W - WALL_THICKNESS - 40, WALL_THICKNESS + 40],
    [WALL_THICKNESS + 40, ROOM_H - WALL_THICKNESS - 40],
    [ROOM_W - WALL_THICKNESS - 40, ROOM_H - WALL_THICKNESS - 40],
  ];
  cornerSpots.forEach(([cx, cy], idx) => {
    const breathe = 0.09 + 0.035 * Math.sin(time * 1.9 + idx * 1.7);
    const pool = ctx.createRadialGradient(cx, cy, 0, cx, cy, 230);
    pool.addColorStop(0, withAlpha(theme.accent, breathe));
    pool.addColorStop(0.55, withAlpha(theme.accent, breathe * 0.4));
    pool.addColorStop(1, withAlpha(theme.accent, 0));
    ctx.fillStyle = pool;
    ctx.fillRect(WALL_THICKNESS, WALL_THICKNESS, ROOM_W - WALL_THICKNESS * 2, ROOM_H - WALL_THICKNESS * 2);
  });
  ctx.restore();

  drawCrossHatch(ctx, 0, 0, ROOM_W, WALL_THICKNESS, 12, 0.16);
  drawCrossHatch(ctx, 0, ROOM_H - WALL_THICKNESS, ROOM_W, WALL_THICKNESS, 12, 0.16);
  drawCrossHatch(ctx, 0, 0, WALL_THICKNESS, ROOM_H, 12, 0.16);
  drawCrossHatch(ctx, ROOM_W - WALL_THICKNESS, 0, WALL_THICKNESS, ROOM_H, 12, 0.16);

  // Inner arena thick ink outline
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.strokeRect(
    WALL_THICKNESS,
    WALL_THICKNESS,
    ROOM_W - WALL_THICKNESS * 2,
    ROOM_H - WALL_THICKNESS * 2
  );

  // Doors
  const doorW = 86;
  const doorPulse = 0.7 + 0.3 * Math.sin(time * 5);
  const drawDoor = (
    x: number,
    y: number,
    w: number,
    h: number,
    horizontal: boolean,
    isKeyLocked: boolean,
    isBlocked: boolean
  ) => {
    ctx.fillStyle = isBlocked
      ? '#15161B'
      : isKeyLocked
      ? '#2A210D'
      : room.cleared
      ? '#14171F'
      : '#261419';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = isBlocked ? '#A78BFA' : isKeyLocked ? '#FACC15' : INK;
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);

    if (isBlocked) {
      // Welded shut: crossed violet bars and a hard warning stripe.
      ctx.strokeStyle = 'rgba(167, 139, 250, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + 4, y + 4);
      ctx.lineTo(x + w - 4, y + h - 4);
      ctx.moveTo(x + w - 4, y + 4);
      ctx.lineTo(x + 4, y + h - 4);
      ctx.stroke();
      ctx.fillStyle = `rgba(167, 139, 250, ${0.35 + 0.25 * Math.sin(time * 5)})`;
      ctx.fillRect(x + 6, y + h / 2 - 2, w - 12, 4);
    } else if (isKeyLocked) {
      // Security gold keyhole bars
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.75 + 0.25 * Math.sin(time * 6)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (horizontal) {
        ctx.moveTo(x + 6, y + h / 2);
        ctx.lineTo(x + w - 6, y + h / 2);
      } else {
        ctx.moveTo(x + w / 2, y + 6);
        ctx.lineTo(x + w / 2, y + h - 6);
      }
      ctx.stroke();

      // Padlock emblem at center
      const cx = x + w / 2;
      const cy = y + h / 2;
      drawInkRect(ctx, cx - 8, cy - 6, 16, 13, '#FACC15', INK, 2);
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (!room.cleared) {
      ctx.strokeStyle = `rgba(239, 68, 68, ${doorPulse})`;
      ctx.lineWidth = 3;
      for (let i = 1; i <= 3; i++) {
        ctx.beginPath();
        if (horizontal) {
          ctx.moveTo(x + 4, y + (h * i) / 4);
          ctx.lineTo(x + w - 4, y + (h * i) / 4);
        } else {
          ctx.moveTo(x + (w * i) / 4, y + 4);
          ctx.lineTo(x + (w * i) / 4, y + h - 4);
        }
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
      ctx.fillRect(x + 6, y + 6, w - 12, h - 12);
      ctx.fillStyle = `rgba(251, 191, 36, ${0.45 + 0.25 * Math.sin(time * 4)})`;
      ctx.beginPath();
      ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  if (room.doors.N)
    drawDoor(ROOM_W / 2 - doorW / 2, 4, doorW, WALL_THICKNESS - 4, true, Boolean(lockedDoors.N), Boolean(blockedDoors.N));
  if (room.doors.S)
    drawDoor(ROOM_W / 2 - doorW / 2, ROOM_H - WALL_THICKNESS, doorW, WALL_THICKNESS - 4, true, Boolean(lockedDoors.S), Boolean(blockedDoors.S));
  if (room.doors.W)
    drawDoor(4, ROOM_H / 2 - doorW / 2, WALL_THICKNESS - 4, doorW, false, Boolean(lockedDoors.W), Boolean(blockedDoors.W));
  if (room.doors.E)
    drawDoor(ROOM_W - WALL_THICKNESS, ROOM_H / 2 - doorW / 2, WALL_THICKNESS - 4, doorW, false, Boolean(lockedDoors.E), Boolean(blockedDoors.E));
}

function drawObstacle(ctx: CanvasRenderingContext2D, o: Obstacle) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.fillRect(o.x + 5, o.y + 6, o.w, o.h);

  const flash = o.flashTimer > 0;

  if (o.type === 'PILLAR') {
    drawInkRect(ctx, o.x, o.y, o.w, o.h, flash ? '#F8FAFC' : '#3B4252', INK, 3);
    drawCrossHatch(ctx, o.x + 4, o.y + 4, o.w - 8, o.h - 8, 8, 0.2);
    ctx.strokeStyle = '#525B70';
    ctx.lineWidth = 2;
    ctx.strokeRect(o.x + 6, o.y + 6, o.w - 12, o.h - 12);
  } else if (o.type === 'DESK') {
    drawInkRect(ctx, o.x, o.y, o.w, o.h, flash ? '#F8FAFC' : '#4B3A2F', INK, 2.5);
    ctx.fillStyle = '#D6D3C9';
    ctx.fillRect(o.x + 12, o.y + 8, 18, 14);
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(o.x + o.w - 30, o.y + 7, 20, 13);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(o.x + o.w - 28, o.y + 9, 16, 4);
  } else if (o.type === 'CRATE') {
    drawInkRect(ctx, o.x, o.y, o.w, o.h, flash ? '#F8FAFC' : '#785636', INK, 2.5);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(o.x + 4, o.y + 4);
    ctx.lineTo(o.x + o.w - 4, o.y + o.h - 4);
    ctx.moveTo(o.x + o.w - 4, o.y + 4);
    ctx.lineTo(o.x + 4, o.y + o.h - 4);
    ctx.stroke();
  } else if (o.type === 'BARREL') {
    const cx = o.x + o.w / 2;
    const cy = o.y + o.h / 2;
    ctx.fillStyle = flash ? '#FEF2F2' : '#DC2626';
    ctx.beginPath();
    ctx.arc(cx, cy, o.w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(cx - 10, cy - 4, 20, 8);
    ctx.strokeRect(cx - 10, cy - 4, 20, 8);
  } else if (o.type === 'WALL') {
    drawInkRect(ctx, o.x, o.y, o.w, o.h, flash ? '#F8FAFC' : '#475569', INK, 2.5);
    ctx.fillStyle = '#334155';
    ctx.fillRect(o.x + 3, o.y + 3, o.w - 6, o.h - 6);
  } else if (o.type === 'SERVER') {
    drawInkRect(ctx, o.x, o.y, o.w, o.h, flash ? '#F8FAFC' : '#1E293B', INK, 2.5);
    for (let row = 0; row < 4; row++) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(o.x + 7, o.y + 8 + row * 13, o.w - 14, 9);
      ctx.fillStyle = row % 2 === 0 ? '#22D3EE' : '#F59E0B';
      ctx.fillRect(o.x + 10, o.y + 10 + row * 13, 5, 4);
    }
  }
  ctx.restore();
}

/** Timed floor traps: they pulse between a safe floor plate and a lethal zone. */
function drawFloorTraps(ctx: CanvasRenderingContext2D, room: RoomData, time: number) {
  for (const trap of room.floorTraps ?? []) {
    const cycle = ((time + trap.offset) % trap.period) / trap.period;
    const liveRatio = trap.live / trap.period;
    const live = cycle < liveRatio;
    const charge = live ? 0 : (cycle - liveRatio) / Math.max(0.001, 1 - liveRatio);
    const near = 1 - charge;
    const main =
      trap.kind === 'FLAME'
        ? '#FB923C'
        : trap.kind === 'TESLA'
        ? '#38BDF8'
        : trap.kind === 'ACID'
        ? '#84CC16'
        : trap.kind === 'CRYO'
        ? '#67E8F9'
        : '#F59E0B';
    const soft =
      trap.kind === 'FLAME'
        ? 'rgba(251, 146, 60,'
        : trap.kind === 'TESLA'
        ? 'rgba(56, 189, 248,'
        : trap.kind === 'ACID'
        ? 'rgba(132, 204, 22,'
        : trap.kind === 'CRYO'
        ? 'rgba(103, 232, 249,'
        : 'rgba(245, 158, 11,';

    ctx.save();
    ctx.translate(trap.x, trap.y);

    // Floor plate: dark well with a rotating hazard collar.
    ctx.fillStyle = '#141920';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, trap.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = withAlpha(main, live ? 0.85 : 0.2 + near * 0.35);
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -time * (live ? 60 : 18);
    ctx.beginPath();
    ctx.arc(0, 0, trap.radius - 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Charge ring closes before the trap fires.
    if (!live && charge > 0.05) {
      ctx.strokeStyle = withAlpha(main, 0.25 + charge * 0.55);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, trap.radius - 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
      ctx.stroke();
    }

    if (live) {
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, trap.radius);
      glow.addColorStop(0, `${soft} 0.55)`);
      glow.addColorStop(0.7, `${soft} 0.2)`);
      glow.addColorStop(1, `${soft} 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, trap.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = live ? 1 : 0.45;
    if (trap.kind === 'FLAME') {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + time * 1.4;
        const rr = trap.radius * 0.55;
        const flick = Math.sin(time * 14 + i * 2.1) * 7;
        ctx.fillStyle = i % 2 === 0 ? '#FDBA74' : '#F97316';
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * rr, Math.sin(a) * rr, 7, 13 + flick, a, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (trap.kind === 'TESLA') {
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + time * 2.2;
        const px = Math.cos(a) * trap.radius * 0.7;
        const py = Math.sin(a) * trap.radius * 0.7;
        ctx.moveTo(px, py);
        ctx.lineTo(px * 0.5 + Math.sin(time * 22 + i) * 10, py * 0.5 + Math.cos(time * 19 + i) * 10);
        ctx.lineTo(Math.cos(a + 1.8) * trap.radius * 0.7, Math.sin(a + 1.8) * trap.radius * 0.7);
      }
      ctx.stroke();
    } else if (trap.kind === 'ACID') {
      ctx.fillStyle = 'rgba(132, 204, 22, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, trap.radius * 0.78, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4 + time * 0.8;
        const rr = (time * 22 + i * 13) % (trap.radius * 0.7);
        ctx.fillStyle = 'rgba(190, 242, 100, 0.7)';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (trap.kind === 'CRYO') {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.fillStyle = 'rgba(207, 250, 254, 0.75)';
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * trap.radius * 0.25, Math.sin(a) * trap.radius * 0.25);
        ctx.lineTo(Math.cos(a - 0.12) * trap.radius * 0.8, Math.sin(a - 0.12) * trap.radius * 0.8);
        ctx.lineTo(Math.cos(a + 0.12) * trap.radius * 0.8, Math.sin(a + 0.12) * trap.radius * 0.8);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Crusher: a steel piston plate slamming down in the middle of the ring.
      const slam = live ? 1 - cycle / Math.max(0.001, liveRatio) : 0;
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, trap.radius * (0.4 + slam * 0.28), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, trap.radius * 0.62, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawTrapHazards(ctx: CanvasRenderingContext2D, room: RoomData, time: number) {
  // Wall safes: steel box with a hack bar that fills while Wolf stands next to it.
  for (const safe of room.safes ?? []) {
    const { x, y, w, h } = safe;
    ctx.save();
    ctx.fillStyle = '#1F242C';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    ctx.fillStyle = safe.opened ? '#0B0E12' : '#2C333E';
    ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
    ctx.strokeStyle = '#454D5A';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(x + 4, y + 4, w - 8, h - 8);

    if (safe.opened) {
      ctx.fillStyle = '#0A0C10';
      ctx.fillRect(x + 8, y + 8, w - 16, h - 16);
    } else {
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(x + w - 12, y + h / 2, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(x + 8, y + h / 2 - 2, 10, 4);
    }

    if (!safe.opened && safe.progress > 0) {
      const barW = w + 10;
      const bx = x - 5;
      const by = y - 12;
      ctx.fillStyle = 'rgba(8, 10, 14, 0.85)';
      ctx.fillRect(bx, by, barW, 7);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(bx + 1, by + 1, (barW - 2) * safe.progress, 5);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, barW, 7);
    }
    ctx.restore();
  }

  // Security lasers: live beam, emitter caps and a dim warning track while off.
  for (const laser of room.lasers ?? []) {
    const live = isLaserLive(laser, time);
    const charge = laserCycleRatio(laser, time);
    ctx.save();
    ctx.lineCap = 'round';

    ctx.strokeStyle = live ? 'rgba(248, 113, 113, 0.28)' : 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = live ? 12 : 5;
    ctx.beginPath();
    ctx.moveTo(laser.x1, laser.y1);
    ctx.lineTo(laser.x2, laser.y2);
    ctx.stroke();

    ctx.strokeStyle = live ? '#FCA5A5' : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = live ? 4 : 1.6;
    ctx.setLineDash(live ? [] : [9, 8]);
    ctx.beginPath();
    ctx.moveTo(laser.x1, laser.y1);
    ctx.lineTo(laser.x2, laser.y2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const [ex, ey] of [
      [laser.x1, laser.y1],
      [laser.x2, laser.y2],
    ] as const) {
      ctx.fillStyle = '#11151B';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = live ? '#F87171' : charge > 0.75 ? '#FBBF24' : '#475569';
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Proximity mines.
  for (const mine of room.mines ?? []) {
    if (mine.spent) {
      ctx.save();
      ctx.fillStyle = 'rgba(9, 10, 13, 0.55)';
      ctx.beginPath();
      ctx.ellipse(mine.x, mine.y, 13, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }
    const armed = mine.fuse >= 0;
    const blink = armed ? Math.sin(time * 34) > 0 : Math.sin(time * 3.2 + mine.id) > 0.4;
    ctx.save();
    ctx.translate(mine.x, mine.y);
    // Pulsing halo so a mine reads as a threat from across the room.
    const halo = ctx.createRadialGradient(0, 0, 4, 0, 0, 22);
    halo.addColorStop(0, armed ? 'rgba(248, 113, 113, 0.5)' : 'rgba(248, 113, 113, 0.24)');
    halo.addColorStop(1, 'rgba(248, 113, 113, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#171A21';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = blink ? '#F87171' : '#4B1D25';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#3F4754';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = blink ? '#F87171' : '#4B1D25';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = blink ? '#FCA5A5' : '#334155';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + time * 0.6;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 7, Math.sin(a) * 7, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (armed) {
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, mine.blastRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  // Hidden floor hatches: a dark plate in the floor. Once stepped on it blinks
  // amber for a second, then bursts open into a glowing swarm.
  for (const hatch of room.hatches ?? []) {
    const armed = hatch.timer >= 0 && !hatch.spent;
    const progress = armed ? 1 - Math.max(0, Math.min(1, hatch.timer)) : 0;
    ctx.save();
    ctx.translate(hatch.x, hatch.y);

    ctx.fillStyle = hatch.spent ? 'rgba(3, 5, 8, 0.92)' : 'rgba(5, 7, 10, 0.72)';
    ctx.strokeStyle = armed ? 'rgba(245, 158, 11, 0.92)' : 'rgba(34, 40, 49, 0.95)';
    ctx.lineWidth = armed ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, hatch.radius, hatch.radius * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = armed ? 'rgba(251, 191, 36, 0.75)' : 'rgba(52, 60, 72, 0.85)';
    ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(-hatch.radius * 0.55, i * 5);
      ctx.lineTo(hatch.radius * 0.55, i * 5);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, hatch.radius * 0.55, hatch.radius * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (armed) {
      const blink = Math.sin(time * 22) > 0;
      ctx.strokeStyle = blink ? 'rgba(245, 158, 11, 0.95)' : 'rgba(245, 158, 11, 0.35)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, hatch.radius + 7, (hatch.radius + 7) * 0.62, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#FCD34D';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, hatch.radius + 3, (hatch.radius + 3) * 0.62, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.stroke();
    } else if (hatch.spent) {
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.4)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, hatch.radius * 0.7, hatch.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawPickup(ctx: CanvasRenderingContext2D, p: Pickup, time: number, isHovered: boolean) {
  const bob = Math.sin(time * 4 + p.bobPhase) * 3.5;
  ctx.save();
  ctx.translate(p.x, p.y + bob);

  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 14 - bob, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft neon halo so loot reads instantly against the dark floor
  const haloRadius = isHovered ? 40 : 28;
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, haloRadius);
  halo.addColorStop(0, isHovered ? 'rgba(253, 224, 71, 0.42)' : 'rgba(245, 158, 11, 0.26)');
  halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, haloRadius, 0, Math.PI * 2);
  ctx.fill();

  if (p.type === 'HATCH') {
    ctx.translate(0, -bob);
    ctx.fillStyle = '#090A0D';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 3;
    for (let r = -12; r <= 12; r += 8) {
      ctx.beginPath();
      ctx.moveTo(-10, r);
      ctx.lineTo(10, r);
      ctx.stroke();
    }
    ctx.fillStyle = '#FCD34D';
    ctx.font = '700 12px "Oswald", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ЛИФТ НА СЛЕД. ЭТАЖ', 0, -34);
    ctx.restore();
    return;
  }

  if (p.type === 'HEART' || p.type === 'HALF_HEART') {
    const half = p.type === 'HALF_HEART';
    ctx.fillStyle = '#EF4444';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(-12, -2, -12, -11, -5, -11);
    ctx.bezierCurveTo(-1, -11, 0, -7, 0, -6);
    if (!half) {
      ctx.bezierCurveTo(0, -7, 1, -11, 5, -11);
      ctx.bezierCurveTo(12, -11, 12, -2, 0, 8);
    } else {
      ctx.lineTo(0, 8);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (p.type === 'SHIELD') {
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(11, -7);
    ctx.lineTo(9, 5);
    ctx.lineTo(0, 12);
    ctx.lineTo(-9, 5);
    ctx.lineTo(-11, -7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (p.type === 'CRED') {
    ctx.fillStyle = '#F59E0B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = INK;
    ctx.font = '700 9px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('₽', 0, 0.5);
  } else if (p.type === 'BATTERY') {
    drawInkRect(ctx, -7, -10, 14, 20, '#22D3EE', INK, 2);
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-3, -13, 6, 3);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-3, -3, 6, 8);
  } else if (p.type === 'KEY') {
    const keyDef = p.keyColor ? KEY_COLORS[p.keyColor] : KEY_COLORS.AMBER;
    drawInkRect(ctx, -12, -8, 24, 16, keyDef.color, isHovered ? '#FFFFFF' : INK, 2.4);
    ctx.fillStyle = '#090A0D';
    ctx.fillRect(-8, -3, 7, 6);
    ctx.fillStyle = keyDef.color;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(3, -3, 6, 2.5);
    ctx.fillRect(5, 1.5, 4, 2.5);
    ctx.globalAlpha = 1;
    ctx.fillStyle = isHovered ? '#FFFFFF' : keyDef.color;
    ctx.font = '700 10px "Oswald", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${keyDef.shortName} КЛЮЧ`, 0, -14);
  } else if (p.type === 'KEY_TRADE') {
    const keyDef = p.keyColor ? KEY_COLORS[p.keyColor] : KEY_COLORS.AMBER;
    drawInkRect(ctx, -13, -8, 26, 16, '#141821', keyDef.color, 2.2);
    ctx.fillStyle = keyDef.color;
    ctx.beginPath();
    ctx.arc(-4, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(2, -1.2, 8, 2.4);
    ctx.fillRect(7, 1.2, 3, 4);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 9px "Oswald", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ОБМЕН', 0, -14);
    ctx.fillStyle = keyDef.color;
    ctx.font = '700 8px "JetBrains Mono", monospace';
    ctx.fillText(`${p.keyCost ?? 1}→`, 0, 23);
  } else if (p.type === 'AUGMENT' && p.augmentId) {
    const def = AUGMENTS[p.augmentId];
    ctx.strokeStyle = isHovered ? '#FDE047' : def.color;
    ctx.lineWidth = isHovered ? 3 : 2.2;
    // Body-slot bracket around a glowing implant core.
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = def.color;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, 10);
    ctx.lineTo(-10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0B0C10';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isHovered ? '#FDE047' : '#EDEAE2';
    ctx.font = '600 10px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${def.name} · ${def.slotLabel}`, 0, -28);
  } else if (p.type === 'IMPLANT' && p.implantId) {
    const def = IMPLANTS[p.implantId];
    ctx.strokeStyle = isHovered ? '#FDE047' : def.color;
    ctx.lineWidth = isHovered ? 3 : 2;
    ctx.beginPath();
    ctx.arc(0, 0, isHovered ? 21 : 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = def.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const px = Math.cos(a) * 12;
      const py = Math.sin(a) * 12;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isHovered ? '#FDE047' : '#EDEAE2';
    ctx.font = '600 11px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(def.name, 0, -24);
  } else if (p.type === 'QUICKHACK' && p.quickhackId) {
    const q = QUICKHACKS[p.quickhackId];
    drawInkRect(ctx, -12, -14, 24, 28, '#0F172A', isHovered ? '#FDE047' : INK, 2.5);
    ctx.fillStyle = q.color;
    ctx.fillRect(-8, -9, 16, 10);
    ctx.fillStyle = isHovered ? '#FDE047' : '#EDEAE2';
    ctx.font = '600 11px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Скрипт: ${q.name}`, 0, -22);
  } else if (p.type === 'PART' && p.partId) {
    const part = WEAPON_PARTS[p.partId];
    drawInkRect(ctx, -14, -14, 28, 28, '#101820', isHovered ? '#FDE047' : INK, 2.5);
    ctx.save();
    ctx.translate(-22, 0);
    drawWeaponPreview(ctx, 'REVOLVER', {}, { scale: 0.3, hologram: true, accent: part.color });
    ctx.restore();
    ctx.fillStyle = part.color;
    ctx.beginPath();
    ctx.arc(9, -9, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isHovered ? '#FDE047' : '#EDEAE2';
    ctx.font = '600 11px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Деталь: ${part.name}`, 0, -22);
  } else if (p.type === 'WEAPON' && p.weaponId) {
    const w = WEAPONS[p.weaponId];
    drawInkRect(ctx, -16, -10, 32, 20, w.color, isHovered ? '#FDE047' : INK, 2.5);
    ctx.fillStyle = isHovered ? '#FDE047' : '#EDEAE2';
    ctx.font = '600 11px "Manrope", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(w.name, 0, -18);
  }

  if (p.price && p.price > 0) {
    ctx.fillStyle = isHovered ? '#FDE047' : '#F59E0B';
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${p.price} ₽`, 0, 24);
  }

  ctx.restore();
}

function drawWolfCharacter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  aimAngle: number,
  player: PlayerState,
  time: number,
  ghostAlpha = 1,
  ghostColor?: string,
  look: CharacterLook = DEFAULT_LOOK
) {
  ctx.save();
  ctx.translate(x, y);

  if (ghostAlpha < 1) {
    ctx.globalAlpha = ghostAlpha;
  }

  // Signature aura: a soft ring that matches the chosen colour.
  if (ghostAlpha === 1 && look.aura !== 'NONE') {
    const auraColor = AURA_COLORS[look.aura];
    const pulse = 26 + Math.sin(time * 2.4) * 2.5;
    const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, pulse + 12);
    grad.addColorStop(0, colorWithAlpha(auraColor, 0.16));
    grad.addColorStop(1, colorWithAlpha(auraColor, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, pulse + 12, 0, Math.PI * 2);
    ctx.fill();
  }

  const isChrono = player.chronoActive;
  const hasBerserk = player.implants.includes('berserk_heart');
  const hasTitanium = player.implants.includes('titanium_ribs');
  const hasCryo = player.implants.includes('cryo_core');
  const hasTwin = player.implants.includes('twin_trigger');

  if (ghostAlpha === 1) {
    const lightX = ROOM_W / 2;
    const lightY = ROOM_H / 2;
    const dx = x - lightX;
    const dy = y - lightY;
    const dist = Math.hypot(dx, dy) || 1;
    const shadowDist = Math.min(24, dist * 0.12);
    const shadowX = (dx / dist) * shadowDist;
    const shadowY = (dy / dist) * shadowDist;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 10, 18, 0.52)';
    ctx.beginPath();
    ctx.ellipse(shadowX, 14 + shadowY * 0.5, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Combo Overdrive aura (6+ kills combo)
  if (ghostAlpha === 1 && player.combo >= 6) {
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 27 + Math.sin(time * 10) * 2, time * 2, time * 2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Berserk aura
  if (ghostAlpha === 1 && hasBerserk && player.hp < player.maxHp) {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 24 + Math.sin(time * 12) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Chrono spine glow ring
  if (ghostAlpha === 1 && isChrono) {
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Mirror Field: tight core ring + faint 190px interception bubble
  if (ghostAlpha === 1 && player.reflectTimer > 0) {
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.75)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, 24 + Math.sin(time * 8) * 2, time, time + Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 190, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Active enemy debuff sparks around Wolf
  if (ghostAlpha === 1 && (player.jamTimer > 0 || player.ramLockTimer > 0 || player.servoLockTimer > 0)) {
    ctx.strokeStyle =
      player.servoLockTimer > 0 ? '#FB7185' : player.ramLockTimer > 0 ? '#38BDF8' : '#F59E0B';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 21, -time * 5, -time * 5 + Math.PI * 1.6);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.rotate(aimAngle);

  const bob = Math.sin(player.walkCycle * 10) * 1.8;
  const furBase = ghostColor ?? (player.hurtFlash > 0 ? '#FCA5A5' : look.furColor);
  const coatBase = ghostColor ?? (player.hurtFlash > 0 ? '#EF4444' : look.coatColor);

  const tailWag = Math.sin(player.walkCycle * 8 + time * 3) * 0.25;
  const tl = Math.max(0.5, Math.min(1.8, look.tailLength));
  ctx.save();
  ctx.rotate(tailWag);
  ctx.fillStyle = furBase;
  ctx.strokeStyle = ghostColor ?? INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.quadraticCurveTo(-24 * tl, -7 * tl, -28 * tl, 0);
  ctx.quadraticCurveTo(-24 * tl, 7 * tl, -10, 0);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = coatBase;
  ctx.strokeStyle = ghostColor ?? INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(-1, bob * 0.4, 13, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Chest patch / emblem and old claw scars on the coat.
  if (!ghostColor) {
    if (look.emblem !== 'NONE') {
      ctx.save();
      ctx.translate(-3, bob * 0.4);
      ctx.fillStyle = look.emblemColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      if (look.emblem === 'FANG') {
        ctx.beginPath();
        ctx.moveTo(-3, -5);
        ctx.lineTo(3, -5);
        ctx.lineTo(0, 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (look.emblem === 'SKULL') {
        ctx.beginPath();
        ctx.arc(0, -1.5, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = INK;
        ctx.fillRect(-2.2, -2.6, 1.6, 1.6);
        ctx.fillRect(0.6, -2.6, 1.6, 1.6);
      } else {
        ctx.beginPath();
        ctx.arc(0, -3, 1.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-4, 1);
        ctx.lineTo(4, 1);
        ctx.moveTo(-3, 4);
        ctx.lineTo(3, 4);
        ctx.strokeStyle = look.emblemColor;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    }
    if (look.scars) {
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.5)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-8, 4 + bob * 0.4);
      ctx.lineTo(-1, 10 + bob * 0.4);
      ctx.moveTo(-8, 9 + bob * 0.4);
      ctx.lineTo(-3, 13 + bob * 0.4);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (hasTitanium && !ghostColor) {
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(-5, -16, 9, 6);
    ctx.strokeRect(-5, -16, 9, 6);
    ctx.fillRect(-5, 10, 9, 6);
    ctx.strokeRect(-5, 10, 9, 6);
  }

  const wDef = WEAPONS[player.weapon];
  const rec = player.recoilOffset;
  ctx.save();
  ctx.translate(12 - rec, 6);
  if (player.weapon === 'NEON_KATANA') {
    // A blade of pure light: glow first, then the white-hot core.
    ctx.shadowColor = '#22D3EE';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(2, -2.5, 30, 5);
    ctx.fillStyle = '#ECFEFF';
    ctx.fillRect(6, -1.1, 24, 2.2);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0EA5E9';
    ctx.fillRect(-2, -5, 6, 10);
    ctx.shadowColor = '#22D3EE';
    ctx.shadowBlur = 9;
    ctx.fillStyle = '#A5F3FC';
    ctx.fillRect(0, -6, 2.4, 12);
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'GRAVITY_MAUL') {
    ctx.shadowColor = '#A855F7';
    ctx.shadowBlur = 13;
    drawInkRect(ctx, 0, -2, 20, 4, ghostColor ?? '#1E1B4B', ghostColor ?? INK, 2);
    ctx.fillStyle = '#A855F7';
    ctx.beginPath();
    ctx.arc(24, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#E9D5FF';
    ctx.beginPath();
    ctx.arc(24, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C084FC';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(24, 0, 11, -0.9, 0.9);
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'PLASMA_SCYTHE') {
    ctx.shadowColor = '#FB7185';
    ctx.shadowBlur = 14;
    drawInkRect(ctx, 0, -1.5, 13, 3, ghostColor ?? '#4C0519', ghostColor ?? INK, 2);
    // Curved harvest blade arcing over the muzzle.
    ctx.strokeStyle = ghostColor ?? '#FB7185';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(9, -4, 17, -0.35, 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#FFE4E6';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(9, -4, 17, -0.1, 1.4);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'ARC_WHIP') {
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = 12;
    drawInkRect(ctx, 0, -3, 9, 6, ghostColor ?? '#0C4A6E', ghostColor ?? INK, 2);
    ctx.strokeStyle = ghostColor ?? '#38BDF8';
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) {
      const x1 = 9 + i * 6;
      const x2 = x1 + 6;
      const y1 = i % 2 === 0 ? -5 : 5;
      const y2 = i % 2 === 0 ? 5 : -5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.arc(34, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'PRISM_LANCE') {
    ctx.shadowColor = '#A5F3FC';
    ctx.shadowBlur = 15;
    drawInkRect(ctx, 0, -1.6, 44, 3.2, ghostColor ?? '#0E7490', ghostColor ?? INK, 1.8);
    ctx.fillStyle = '#ECFEFF';
    ctx.fillRect(10, -0.7, 34, 1.4);
    ctx.fillStyle = '#67E8F9';
    ctx.fillRect(0, -3, 5, 6);
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'TESLA_COIL') {
    ctx.shadowColor = '#7DD3FC';
    ctx.shadowBlur = 11;
    drawInkRect(ctx, 0, -3, 15, 6, ghostColor ?? '#0C4A6E', ghostColor ?? INK, 2);
    ctx.strokeStyle = ghostColor ?? '#7DD3FC';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(18 + i * 6, 0, 5.5, -1.9, 1.9);
      ctx.stroke();
    }
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(2, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'HELLFIRE_CANNON') {
    ctx.shadowColor = '#F97316';
    ctx.shadowBlur = 13;
    drawInkRect(ctx, 0, -5, 20, 10, ghostColor ?? '#431407', ghostColor ?? INK, 2);
    ctx.fillStyle = ghostColor ?? '#F97316';
    ctx.fillRect(16, -4, 6, 8);
    ctx.fillStyle = '#FED7AA';
    ctx.beginPath();
    ctx.arc(24, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'SPORE_SPITTER') {
    ctx.shadowColor = '#84CC16';
    ctx.shadowBlur = 10;
    drawInkRect(ctx, 0, -3.5, 13, 7, ghostColor ?? '#1A2E05', ghostColor ?? INK, 2);
    ctx.fillStyle = ghostColor ?? '#84CC16';
    ctx.beginPath();
    ctx.arc(14, 0, 7, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    ctx.fillStyle = '#ECFCCB';
    ctx.fillRect(17, -3, 5, 2);
    ctx.fillRect(17, 1, 5, 2);
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'SEEKER_HORNETS') {
    ctx.shadowColor = '#FBBF24';
    ctx.shadowBlur = 9;
    drawInkRect(ctx, 0, -6, 13, 4.5, ghostColor ?? '#422006', ghostColor ?? INK, 1.8);
    drawInkRect(ctx, 0, 1.5, 13, 4.5, ghostColor ?? '#422006', ghostColor ?? INK, 1.8);
    ctx.fillStyle = ghostColor ?? '#FBBF24';
    ctx.fillRect(11, -5, 4, 2.5);
    ctx.fillRect(11, 2.5, 4, 2.5);
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'NEON_GLAIVE') {
    ctx.shadowColor = '#F0ABFC';
    ctx.shadowBlur = 14;
    drawInkRect(ctx, 0, -1.5, 18, 3, ghostColor ?? '#4A044E', ghostColor ?? INK, 2);
    ctx.strokeStyle = ghostColor ?? '#F0ABFC';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(24, -10, 15, 0.45, 1.85);
    ctx.stroke();
    ctx.strokeStyle = '#FDF4FF';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(24, -10, 15, 0.7, 1.7);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'VOIDFANG_GAUNTLET') {
    ctx.shadowColor = '#8B5CF6';
    ctx.shadowBlur = 13;
    drawInkRect(ctx, 0, -4.5, 11, 9, ghostColor ?? '#2E1065', ghostColor ?? INK, 2);
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = ghostColor ?? '#C4B5FD';
      ctx.beginPath();
      ctx.moveTo(11, i * 3 - 1.4);
      ctx.lineTo(21, i * 3 + 1.6);
      ctx.lineTo(11, i * 3 + 1.6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#F5F3FF';
    ctx.beginPath();
    ctx.arc(5, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'SCRAP_PISTOL') {
    drawInkRect(ctx, 0, -2, 10, 4, ghostColor ?? '#57534E', ghostColor ?? INK, 1.8);
    ctx.strokeStyle = ghostColor ?? '#A8A29E';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(2, -2.5);
    ctx.lineTo(7, 2.5);
    ctx.stroke();
  } else if (player.weapon === 'JUNK_SHOTGUN') {
    drawInkRect(ctx, 0, -4, 14, 3, ghostColor ?? '#44403C', ghostColor ?? INK, 1.8);
    drawInkRect(ctx, 0, 1, 14, 3, ghostColor ?? '#44403C', ghostColor ?? INK, 1.8);
    ctx.fillStyle = ghostColor ?? '#A8A29E';
    ctx.fillRect(13, -3, 3, 2);
    ctx.fillRect(13, 1, 3, 2);
  } else if (player.weapon === 'SPLIT_FANG') {
    ctx.shadowColor = '#FCD34D';
    ctx.shadowBlur = 9;
    drawInkRect(ctx, 0, -1.5, 14, 3, ghostColor ?? '#422006', ghostColor ?? INK, 1.8);
    ctx.strokeStyle = ghostColor ?? '#FCD34D';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, 0);
    ctx.lineTo(20, -5);
    ctx.moveTo(14, 0);
    ctx.lineTo(21, 0);
    ctx.moveTo(14, 0);
    ctx.lineTo(20, 5);
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'FROST_LANCE') {
    ctx.shadowColor = '#67E8F9';
    ctx.shadowBlur = 13;
    drawInkRect(ctx, 0, -1.4, 30, 2.8, ghostColor ?? '#155E75', ghostColor ?? INK, 1.6);
    ctx.fillStyle = '#ECFEFF';
    ctx.beginPath();
    ctx.moveTo(30, -3.4);
    ctx.lineTo(38, 0);
    ctx.lineTo(30, 3.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#A5F3FC';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(4, -4);
    ctx.lineTo(8, 0);
    ctx.lineTo(4, 4);
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'NANO_SWARM') {
    ctx.shadowColor = '#84CC16';
    ctx.shadowBlur = 10;
    drawInkRect(ctx, 0, -3.5, 14, 7, ghostColor ?? '#1A2E05', ghostColor ?? INK, 2);
    ctx.fillStyle = ghostColor ?? '#A3E635';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(16 + i * 4, i % 2 === 0 ? -2 : 2, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'GRAV_HARPOON') {
    ctx.shadowColor = '#A78BFA';
    ctx.shadowBlur = 12;
    drawInkRect(ctx, 0, -1.4, 28, 2.8, ghostColor ?? '#2E1065', ghostColor ?? INK, 1.8);
    ctx.strokeStyle = ghostColor ?? '#C4B5FD';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(26 + i * 4, 0, 4.5 - i * 0.9, -1.2, 1.2);
      ctx.stroke();
    }
    ctx.fillStyle = '#F5F3FF';
    ctx.beginPath();
    ctx.arc(14, -4, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'GLASS_CANNON') {
    ctx.shadowColor = '#F8FAFC';
    ctx.shadowBlur = 14;
    drawInkRect(ctx, 0, -2.6, 34, 5.2, ghostColor ?? '#E2E8F0', ghostColor ?? INK, 1.6);
    ctx.fillStyle = ghostColor ?? '#94A3B8';
    ctx.fillRect(9, -0.6, 20, 1.2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(33, -1.8, 4, 3.6);
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'SEISMO_CANNON') {
    ctx.shadowColor = '#FB923C';
    ctx.shadowBlur = 13;
    drawInkRect(ctx, 0, -5, 21, 10, ghostColor ?? '#431407', ghostColor ?? INK, 2);
    ctx.strokeStyle = ghostColor ?? '#FB923C';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(12, 0, 6.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FED7AA';
    ctx.beginPath();
    ctx.arc(12, 0, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'SPARK_KNUCKLES') {
    ctx.shadowColor = '#FDE047';
    ctx.shadowBlur = 12;
    drawInkRect(ctx, 0, -4, 9, 8, ghostColor ?? '#422006', ghostColor ?? INK, 2);
    for (let i = -1; i <= 1; i++) {
      ctx.strokeStyle = ghostColor ?? '#FDE047';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(9, i * 3);
      ctx.lineTo(14, i * 3 - 2);
      ctx.lineTo(19, i * 3 + 1);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'LEECH_BLADE') {
    ctx.shadowColor = '#F87171';
    ctx.shadowBlur = 12;
    drawInkRect(ctx, 0, -1.6, 14, 3.2, ghostColor ?? '#450A0A', ghostColor ?? INK, 2);
    ctx.strokeStyle = ghostColor ?? '#F87171';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(30, -2);
    ctx.stroke();
    ctx.fillStyle = '#FCA5A5';
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.arc(26 + i * 4, 3 + i * 2.5, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineCap = 'butt';
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'BOOMERANG_CUTTER') {
    ctx.shadowColor = '#FDE047';
    ctx.shadowBlur = 12;
    drawInkRect(ctx, 0, -1.8, 16, 3.6, ghostColor ?? '#422006', ghostColor ?? INK, 1.8);
    ctx.strokeStyle = ghostColor ?? '#FDE047';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(20, 0, 11, -2.2, 2.2);
    ctx.stroke();
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(31, 0, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineCap = 'butt';
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'CLUSTER_MORTAR') {
    drawInkRect(ctx, 0, -5, 19, 10, ghostColor ?? '#431407', ghostColor ?? INK, 2);
    ctx.strokeStyle = ghostColor ?? '#FB923C';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(18, -2);
    ctx.lineTo(30, -8);
    ctx.stroke();
    ctx.fillStyle = '#FB923C';
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(31 + i * 3, -9 + i * 3, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (player.weapon === 'VOID_RICOCHET') {
    ctx.shadowColor = '#86EFAC';
    ctx.shadowBlur = 11;
    drawInkRect(ctx, 0, -2, 22, 4, ghostColor ?? '#14532D', ghostColor ?? INK, 1.6);
    ctx.fillStyle = '#86EFAC';
    ctx.fillRect(20, -1, 8, 2);
    ctx.strokeStyle = '#BBF7D0';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(6, -1);
    ctx.lineTo(11, 5);
    ctx.lineTo(16, -4);
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'GRAV_LAUNCHER') {
    ctx.shadowColor = '#A78BFA';
    ctx.shadowBlur = 12;
    drawInkRect(ctx, 0, -5.5, 18, 11, ghostColor ?? '#2E1065', ghostColor ?? INK, 2);
    ctx.fillStyle = '#A78BFA';
    ctx.beginPath();
    ctx.arc(24, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(24, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C4B5FD';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(24, 0, 10, 4, 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'PHASE_NEEDLE') {
    ctx.shadowColor = '#E879F9';
    ctx.shadowBlur = 12;
    drawInkRect(ctx, 0, -1.4, 14, 2.8, ghostColor ?? '#4A044E', ghostColor ?? INK, 1.5);
    ctx.strokeStyle = '#F5D0FE';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(34, 0);
    ctx.stroke();
    ctx.fillStyle = '#E879F9';
    ctx.beginPath();
    ctx.arc(34, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'CHAIN_LIGHTNING') {
    ctx.shadowColor = '#7DD3FC';
    ctx.shadowBlur = 12;
    drawInkRect(ctx, 0, -3, 18, 6, ghostColor ?? '#0C4A6E', ghostColor ?? INK, 1.8);
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const x = 18 + i * 3.5;
      const y = i % 2 === 0 ? -4 : 4;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'SHOTGUN') {
    drawInkRect(ctx, 0, -3.5, 18, 7, ghostColor ?? '#3F3F46', ghostColor ?? INK, 2);
  } else if (player.weapon === 'SMG') {
    drawInkRect(ctx, 0, -3, 15, 6, ghostColor ?? '#1E293B', ghostColor ?? INK, 2);
    ctx.fillStyle = ghostColor ?? wDef.color;
    ctx.fillRect(4, -2, 5, 2);
  } else if (player.weapon === 'PLASMA_RIFLE') {
    drawInkRect(ctx, 0, -3.5, 20, 6.5, ghostColor ?? '#0F172A', ghostColor ?? INK, 2);
    ctx.fillStyle = ghostColor ?? '#06B6D4';
    ctx.fillRect(6, -2, 9, 3);
    ctx.fillStyle = '#67E8F9';
    ctx.fillRect(16, -1.5, 3, 2);
  } else if (player.weapon === 'RAILGUN') {
    drawInkRect(ctx, 0, -4, 24, 7.5, ghostColor ?? '#18181B', ghostColor ?? INK, 2);
    ctx.fillStyle = ghostColor ?? '#EC4899';
    ctx.fillRect(4, -2.5, 14, 2);
    ctx.fillRect(4, 1, 14, 2);
    ctx.fillStyle = '#F472B6';
    ctx.fillRect(18, -1.5, 4, 3);
  } else if (player.weapon === 'BURST_RIFLE') {
    drawInkRect(ctx, 0, -3, 17, 6, ghostColor ?? '#27272A', ghostColor ?? INK, 2);
    ctx.fillStyle = ghostColor ?? '#10B981';
    ctx.fillRect(5, -1.5, 6, 2);
  } else if (player.weapon === 'RING_BLASTER') {
    ctx.shadowColor = '#C4B5FD';
    ctx.shadowBlur = 12;
    drawInkRect(ctx, 0, -4, 13, 8, ghostColor ?? '#2E1065', ghostColor ?? INK, 2);
    ctx.strokeStyle = '#C4B5FD';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(13, 0, 8, -0.9, 0.9);
    ctx.stroke();
    ctx.fillStyle = '#EDE9FE';
    ctx.beginPath();
    ctx.arc(13, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'SPIRAL_REPEATER') {
    ctx.shadowColor = '#5EEAD4';
    ctx.shadowBlur = 10;
    drawInkRect(ctx, 0, -3, 21, 6, ghostColor ?? '#042F2E', ghostColor ?? INK, 2);
    ctx.strokeStyle = '#5EEAD4';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const x = 6 + i * 3.6;
      ctx.lineTo(x, Math.sin(i * 1.4) * 4);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'BURST_CARBINE') {
    drawInkRect(ctx, 0, -3, 19, 6, ghostColor ?? '#3F1D1D', ghostColor ?? INK, 2);
    ctx.fillStyle = ghostColor ?? '#FCA5A5';
    ctx.fillRect(4, -2, 7, 2);
    ctx.fillRect(12, -2, 5, 2);
    ctx.fillStyle = '#FECACA';
    ctx.fillRect(17, -1.5, 4, 3);
  } else if (player.weapon === 'NAIL_STORM') {
    drawInkRect(ctx, 0, -4, 15, 8, ghostColor ?? '#422006', ghostColor ?? INK, 2);
    ctx.fillStyle = ghostColor ?? '#FDE68A';
    for (let i = 0; i < 3; i++) ctx.fillRect(15, -3 + i * 3, 6, 1.4);
  } else if (player.weapon === 'HEAVY_BOLTER') {
    drawInkRect(ctx, 0, -5, 24, 10, ghostColor ?? '#431407', ghostColor ?? INK, 2);
    ctx.fillStyle = ghostColor ?? '#F97316';
    ctx.fillRect(6, -2.5, 14, 2);
    ctx.fillRect(6, 1, 14, 2);
    ctx.fillStyle = '#FDBA74';
    ctx.fillRect(20, -2, 5, 4);
  } else if (player.weapon === 'ION_TORPEDO') {
    ctx.shadowColor = '#60A5FA';
    ctx.shadowBlur = 12;
    drawInkRect(ctx, 0, -4, 17, 8, ghostColor ?? '#172554', ghostColor ?? INK, 2);
    ctx.fillStyle = '#60A5FA';
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(27, -4);
    ctx.lineTo(27, 4);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'FAN_ARRAY') {
    ctx.shadowColor = '#FDBA74';
    ctx.shadowBlur = 10;
    drawInkRect(ctx, 0, -3, 17, 6, ghostColor ?? '#431407', ghostColor ?? INK, 2);
    ctx.strokeStyle = '#FDBA74';
    ctx.lineWidth = 1.8;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(13, i * 2.6);
      ctx.lineTo(23, i * 6.5);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'MIRROR_TWIN') {
    ctx.shadowColor = '#C4B5FD';
    ctx.shadowBlur = 10;
    drawInkRect(ctx, 0, -3.5, 15, 7, ghostColor ?? '#2E1065', ghostColor ?? INK, 2);
    ctx.fillStyle = '#C4B5FD';
    ctx.beginPath();
    ctx.moveTo(15, -3.5);
    ctx.lineTo(20, 0);
    ctx.lineTo(15, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -3.5);
    ctx.lineTo(-5, 0);
    ctx.lineTo(0, 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'TRI_VOLLEY') {
    drawInkRect(ctx, 0, -3, 20, 6, ghostColor ?? '#450A0A', ghostColor ?? INK, 2);
    ctx.fillStyle = ghostColor ?? '#FCA5A5';
    for (let i = 0; i < 3; i++) ctx.fillRect(8 + i * 4, -2, 2.4, 4);
    ctx.fillStyle = '#FECACA';
    ctx.fillRect(20, -1.5, 3, 3);
  } else if (player.weapon === 'SEEKER_FAN') {
    ctx.shadowColor = '#FDE047';
    ctx.shadowBlur = 10;
    drawInkRect(ctx, 0, -3, 14, 6, ghostColor ?? '#422006', ghostColor ?? INK, 2);
    ctx.fillStyle = '#FDE047';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(16 + Math.abs(i) * 2, i * 3.4, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  } else if (player.weapon === 'GRAVITY_RING') {
    ctx.shadowColor = '#A78BFA';
    ctx.shadowBlur = 12;
    drawInkRect(ctx, 0, -3, 12, 6, ghostColor ?? '#2E1065', ghostColor ?? INK, 2);
    ctx.strokeStyle = '#A78BFA';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(16, 0, 4.5, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#DDD6FE';
    ctx.beginPath();
    ctx.arc(16, 0, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else {
    drawInkRect(ctx, 0, -2.5, 14, 5, ghostColor ?? '#52525B', ghostColor ?? INK, 2);
  }
  if (hasTwin && !ghostColor) {
    drawInkRect(ctx, 2, -13, 12, 4, '#52525B', INK, 1.8);
  }
  if (hasCryo && !ghostColor) {
    ctx.fillStyle = '#67E8F9';
    ctx.fillRect(10, -2, 4, 4);
  }
  // Bolted-on parts repaint the gun in Wolf's paws too, not just in the armory.
  const mounted = player.weaponParts?.[player.weapon];
  if (mounted && !ghostColor) {
    const vis = equippedPartVisuals(mounted);
    if (vis.coreColor) {
      ctx.fillStyle = vis.coreColor;
      ctx.shadowColor = vis.coreColor;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    if (!wDef.melee) {
      if (vis.barrelColor) {
        ctx.fillStyle = vis.barrelColor;
        ctx.fillRect(24, -1.4, 6, 2.8);
      }
      if (vis.optic) {
        ctx.fillStyle = 'rgba(34,211,238,0.85)';
        ctx.fillRect(6, -9, 9, 3);
        ctx.fillStyle = vis.optic === 'TARGET' ? '#F43F5E' : '#67E8F9';
        ctx.fillRect(9, -12, 4, 2);
      }
      if (vis.magazine) {
        ctx.fillStyle = vis.magazine === 'LEECH' ? '#F87171' : '#94A3B8';
        ctx.fillRect(8, 4, 6, 7);
      }
      if (vis.grip) {
        ctx.fillStyle = vis.grip === 'CHROME' ? '#E2E8F0' : '#FACC15';
        ctx.fillRect(2, 6, 3, 5);
      }
    }
  }
  ctx.restore();

  ctx.fillStyle = furBase;
  ctx.strokeStyle = ghostColor ?? INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(6, -8);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-10, 0);
  ctx.lineTo(-8, 9);
  ctx.lineTo(6, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const ear = Math.max(0.7, Math.min(1.6, look.earSize));
  ctx.fillStyle = furBase;
  ctx.beginPath();
  ctx.moveTo(-4, -8);
  ctx.lineTo(-4 - 9 * ear, -8 - 7 * ear);
  ctx.lineTo(-4 + 3 * ear, -8 - 4 * ear);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(-4, 8);
  ctx.lineTo(-4 - 9 * ear, 8 + 7 * ear);
  ctx.lineTo(-4 + 3 * ear, 8 + 4 * ear);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!ghostColor) {
    if (look.visor) {
      ctx.save();
      ctx.fillStyle = look.visorColor;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(10, -7);
      ctx.lineTo(15, -4.5);
      ctx.lineTo(15, 4.5);
      ctx.lineTo(10, 7);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(14.5, 0, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isChrono ? '#C084FC' : look.eyeColor;
    ctx.beginPath();
    ctx.arc(5, -4, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF3C7';
    ctx.beginPath();
    ctx.arc(5, 4, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  if (ghostAlpha === 1 && player.implants.includes('puppy_drone')) {
    const dx = x + Math.cos(player.droneAngle) * 34;
    const dy = y + Math.sin(player.droneAngle) * 34;
    ctx.save();
    ctx.translate(dx, dy);
    ctx.fillStyle = '#1E293B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-5, -5);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-1, -7);
    ctx.moveTo(5, -5);
    ctx.lineTo(8, -11);
    ctx.lineTo(1, -7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#34D399';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyState, player: PlayerState, time: number) {
  ctx.save();

  // Enemy Remote Hack Upload Beam to Wolf
  if (e.hackUploadTimer > 0 && e.hackType && e.shockedTimer <= 0 && e.blindTimer <= 0 && e.hackedAllyTimer <= 0) {
    const hackDef = ENEMY_HACK_DEFS[e.hackType];
    const progress = Math.max(0, Math.min(1, e.hackUploadTimer / Math.max(0.1, e.hackUploadDuration)));
    ctx.save();
    ctx.strokeStyle = hackDef.color;
    ctx.lineWidth = 2 + progress * 2;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -time * 90;
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(player.x, player.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Upload progress arc around Wolf
    ctx.strokeStyle = hackDef.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.stroke();
    ctx.restore();
  }

  // Enemy Chrono-Field Bubble
  if (e.chronoActiveTimer > 0 && e.shockedTimer <= 0 && e.blindTimer <= 0) {
    const chronoId = e.implants.find((id) => id.startsWith('enemy_chrono'));
    if (chronoId) {
      const def = ENEMY_IMPLANTS[chronoId];
      const rad = (def.auraRadius ?? 170) * (e.isBoss ? 1.65 : 1);
      ctx.save();
      ctx.fillStyle =
        chronoId === 'enemy_chrono_65'
          ? 'rgba(192, 132, 252, 0.11)'
          : chronoId === 'enemy_chrono_45'
          ? 'rgba(129, 140, 248, 0.09)'
          : 'rgba(56, 189, 248, 0.08)';
      ctx.beginPath();
      ctx.arc(e.x, e.y, rad, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([10, 7]);
      ctx.lineDashOffset = -time * 48;
      ctx.beginPath();
      ctx.arc(e.x, e.y, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = def.color;
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `ЗАМЕДЛЕНИЕ ${Math.round((def.slowPercent ?? 0.25) * 100)}%`,
        e.x,
        e.y + rad - 10
      );
      ctx.restore();
    }
  }

  if (e.type === 'AEGIS_MEDIC' && e.hp > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(34, 211, 238, 0.07)';
    ctx.beginPath();
    ctx.arc(e.x, e.y, 280, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.lineDashOffset = time * 30;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 280, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#67E8F9';
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('БАРЬЕР ЭГИДЫ · -28%', e.x, e.y + 292);
    ctx.restore();
  }

  for (const ai of e.afterimages) {
    ctx.save();
    ctx.translate(ai.x, ai.y);
    ctx.globalAlpha = Math.max(0, Math.min(0.42, ai.life * 1.4));
    ctx.fillStyle = ai.color;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1, e.radius * 0.85), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if ((e.type === 'SNIPER' || e.type === 'PHANTOM_SNIPER') && e.telegraphTimer > 0) {
    const progress = 1 - e.telegraphTimer / Math.max(0.01, e.telegraphDuration);
    ctx.save();
    ctx.strokeStyle = progress > 0.75 ? 'rgba(239, 68, 68, 0.92)' : 'rgba(245, 158, 11, 0.55)';
    ctx.lineWidth = progress > 0.75 ? 2.5 : 1.4;
    ctx.setLineDash(progress > 0.75 ? [] : [8, 6]);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + Math.cos(e.telegraphAngle) * 760, e.y + Math.sin(e.telegraphAngle) * 760);
    ctx.stroke();
    ctx.restore();
  }

  if (e.type === 'CYBER_HOUND' && e.telegraphTimer > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + Math.cos(e.telegraphAngle) * 120, e.y + Math.sin(e.telegraphAngle) * 120);
    ctx.stroke();
    ctx.restore();
  }

  if (e.shockChargeTimer > 0) {
    const progress = 1 - Math.max(0, Math.min(1, e.shockChargeTimer / 0.75));
    ctx.save();
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(e.x, e.y, 105, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(6, 182, 212, 0.14)';
    ctx.beginPath();
    ctx.arc(e.x, e.y, Math.max(1, 105 * progress), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (e.type === 'HEAVY_GUNNER' && e.telegraphTimer > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(e.x, e.y);
    ctx.lineTo(e.x + Math.cos(e.telegraphAngle) * 420, e.y + Math.sin(e.telegraphAngle) * 420);
    ctx.stroke();
    ctx.restore();
  }

  ctx.translate(e.x, e.y);

  if (e.cloakTimer > 0) {
    ctx.globalAlpha = 0.24;
  }

  const lightX = ROOM_W / 2;
  const lightY = ROOM_H / 2;
  const dx = e.x - lightX;
  const dy = e.y - lightY;
  const dist = Math.hypot(dx, dy) || 1;
  const shadowDist = Math.min(22, dist * 0.1);
  const shadowX = (dx / dist) * shadowDist;
  const shadowY = (dy / dist) * shadowDist;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 10, 18, 0.48)';
  ctx.beginPath();
  ctx.ellipse(shadowX, e.radius * 0.72 + shadowY * 0.5, e.radius * 0.9, e.radius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (e.isElite && !e.isBoss) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 9, time * 2, time * 2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (e.energyShield > 0) {
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (e.hackedAllyTimer > 0) {
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (e.markedTimer > 0) {
    ctx.strokeStyle = '#22D3EE';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const isCritical = e.hp < e.maxHp * 0.2;
  if (isCritical) {
    ctx.save();
    ctx.strokeStyle = Math.sin(time * 25) > 0 ? 'rgba(239, 68, 68, 0.9)' : 'rgba(34, 211, 238, 0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([3, 5]);
    ctx.lineDashOffset = -time * 30;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 12 + Math.sin(time * 18) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 3; i++) {
      const angle = time * 8 + i * (Math.PI * 2 / 3);
      const dist = e.radius + 6 + Math.random() * 8;
      const px = Math.cos(angle) * dist;
      const py = Math.sin(angle) * dist;
      ctx.fillStyle = i % 2 === 0 ? '#EF4444' : '#22D3EE';
      ctx.fillRect(px - 3, py - 3, 6, 6);
    }
    ctx.restore();
  }

  const flash = e.flashTimer > 0;
  const frozen = e.frozenTimer > 0;
  const poisoned = e.poisonTimer > 0;
  const berserked = e.implants.includes('enemy_berserk') && e.hp < e.maxHp * 0.5;

  ctx.save();
  ctx.rotate(e.aimAngle);

  if (e.type === 'DRONE') {
    const rotorSpin = time * 18;
    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      const rx = Math.cos(a) * 14;
      const ry = Math.sin(a) * 14;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(rx, ry);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, ry, 5, rotorSpin, rotorSpin + Math.PI * 1.4);
      ctx.stroke();
    }
    ctx.fillStyle = flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#1E293B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = e.hackedAllyTimer > 0 ? '#34D399' : '#EF4444';
    ctx.beginPath();
    ctx.arc(5, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'CYBER_HOUND') {
    ctx.fillStyle = flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#334155';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(4, -9);
    ctx.lineTo(-14, -7);
    ctx.lineTo(-14, 7);
    ctx.lineTo(4, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FB923C';
    ctx.fillRect(7, -5, 4, 10);
  } else if (e.type === 'FLAMER') {
    drawInkRect(ctx, -17, -14, 10, 11, '#DC2626', INK, 2);
    drawInkRect(ctx, -17, 3, 10, 11, '#DC2626', INK, 2);
    ctx.fillStyle = flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#9A3412';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 0.85, e.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawInkRect(ctx, 8, 2, 18, 7, '#F97316', INK, 2);
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(2, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FACC15';
    ctx.fillRect(5, -5, 4, 10);
  } else if (e.type === 'FURNACE_CREW') {
    // Plant fire team: fuel tanks on the back, a long nozzle up front.
    drawInkRect(ctx, -20, -16, 12, 12, '#7C2D12', INK, 2);
    drawInkRect(ctx, -20, 4, 12, 12, '#7C2D12', INK, 2);
    ctx.fillStyle = flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#92400E';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 0.9, e.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawInkRect(ctx, 6, 1, 26, 8, '#EA580C', INK, 2);
    drawInkRect(ctx, 28, -1, 6, 12, '#F97316', INK, 1.8);
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(1, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = Math.sin(time * 9 + e.id) > 0 ? '#FDBA74' : '#F59E0B';
    ctx.fillRect(4, -5, 5, 10);
  } else if (e.type === 'BOILER_BRUTE') {
    // Boiler brute: a walking furnace with a glowing grate.
    drawInkRect(ctx, -26, -24, 52, 48, flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#3F2A1B', INK, 3.2);
    drawInkRect(ctx, -20, -30, 14, 8, '#57534E', INK, 2);
    drawInkRect(ctx, 6, -30, 14, 8, '#57534E', INK, 2);
    const glow = 0.7 + 0.3 * Math.sin(time * 7 + e.id);
    ctx.fillStyle = `rgba(249, 115, 22, ${glow.toFixed(2)})`;
    ctx.fillRect(-14, -12, 16, 24);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(-14, -12, 16, 24);
    ctx.fillStyle = '#1C1917';
    for (let i = 0; i < 3; i++) ctx.fillRect(-12, -9 + i * 8, 12, 2);
    drawInkRect(ctx, 22, -10, 14, 20, '#78716C', INK, 2.2);
    ctx.fillStyle = '#F97316';
    ctx.fillRect(30, -4, 6, 8);
  } else if (e.type === 'PIPE_STALKER') {
    // Pipe stalker: slim frame, long cutting pipe, no armour.
    ctx.fillStyle = flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#1F2937';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 0.72, e.radius * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawInkRect(ctx, 8, 3, 24, 4, '#94A3B8', INK, 1.6);
    drawInkRect(ctx, 30, -1, 8, 10, '#CBD5E1', INK, 1.4);
    drawInkRect(ctx, -16, -12, 8, 24, '#374151', INK, 1.8);
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(4, -4, 4, 8);
  } else if (e.type === 'SPARK_SWARM') {
    const jitter = Math.sin(time * 22 + e.id * 3) * 2;
    const bloom = ctx.createRadialGradient(0, 0, 1, 0, 0, 16 + jitter);
    bloom.addColorStop(0, 'rgba(250, 204, 21, 0.6)');
    bloom.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(0, 0, 16 + jitter, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FDE68A';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      const a = time * 16 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * (7 + jitter), Math.sin(a) * (7 + jitter));
      ctx.stroke();
    }
    ctx.fillStyle = flash ? '#FFF' : frozen ? '#A5F3FC' : '#F59E0B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (e.type === 'FORGE_SENTRY') {
    // Forge sentry: a bolted turret with a glowing furnace core.
    drawInkRect(ctx, -24, -22, 44, 44, flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#44403C', INK, 3);
    drawInkRect(ctx, -10, -27, 28, 6, '#57534E', INK, 2);
    drawInkRect(ctx, 14, -8, 22, 16, '#292524', INK, 2.4);
    drawInkRect(ctx, 34, -5, 8, 10, '#F97316', INK, 1.6);
    const core = 0.65 + 0.35 * Math.sin(time * 5 + e.id);
    ctx.fillStyle = `rgba(251, 146, 60, ${core.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(-4, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (e.type === 'CHRONO_AGENT') {
    ctx.fillStyle = flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#4C1D95';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 0.85, e.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawInkRect(ctx, 8, 3, 15, 5, '#C084FC', INK, 1.8);
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(2, 0, e.radius * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(5, -5, 4, 10);
  } else if (e.type === 'EXO_ENFORCER') {
    drawInkRect(ctx, -18, -20, 36, 40, flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#475569', INK, 2.8);
    drawInkRect(ctx, 8, -14, 18, 7, '#18181B', INK, 2);
    drawInkRect(ctx, 8, 7, 18, 7, '#18181B', INK, 2);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(5, -7, 6, 14);
  } else if (e.type === 'BOSS_MECH') {
    drawInkRect(ctx, -28, -30, 56, 60, flash ? '#FFF' : frozen ? '#67E8F9' : '#1E3A8A', INK, 3.2);
    drawInkRect(ctx, 8, -34, 28, 12, '#334155', INK, 2.5);
    drawInkRect(ctx, 8, 22, 28, 12, '#334155', INK, 2.5);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(6, -12, 14, 24);
    ctx.strokeStyle = INK;
    ctx.strokeRect(6, -12, 14, 24);
    ctx.fillStyle = Math.sin(time * 12) > 0 ? '#38BDF8' : '#EF4444';
    ctx.beginPath();
    ctx.arc(-10, -14, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = Math.sin(time * 12) > 0 ? '#EF4444' : '#38BDF8';
    ctx.beginPath();
    ctx.arc(-10, 14, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'BOSS_COMMISSAR') {
    ctx.fillStyle = flash ? '#FFF' : '#0F172A';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19, 23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawInkRect(ctx, 10, -18, 18, 6, '#38BDF8', INK, 2);
    drawInkRect(ctx, 10, 12, 18, 6, '#38BDF8', INK, 2);
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(8, 0, 7, -1, 1);
    ctx.fill();
  } else if (e.type === 'BOSS_WARDEN') {
    drawInkRect(ctx, -26, -26, 52, 52, flash ? '#FFF' : '#1E1B4B', INK, 3.2);
    drawInkRect(ctx, 10, -28, 24, 9, '#C084FC', INK, 2.2);
    drawInkRect(ctx, 10, 19, 24, 9, '#C084FC', INK, 2.2);
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(4, 0, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(6, -7, 7, 14);
  } else if (e.type === 'BOSS_NETRUNNER') {
    // Sector 4 Architect Oracle: floating cyberdeck wing panels + emerald core
    drawInkRect(ctx, -26, -32, 12, 22, '#0D9488', INK, 2.4);
    drawInkRect(ctx, -26, 10, 12, 22, '#0D9488', INK, 2.4);
    ctx.fillStyle = flash ? '#FFF' : '#134E4A';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2DD4BF';
    ctx.fillRect(4, -10, 10, 20);
  } else if (e.type === 'BOSS_OVERLORD') {
    // Final Sector 7 Chancellor Alpha-Core
    drawInkRect(ctx, -30, -32, 60, 64, flash ? '#FFF' : '#18181B', '#FACC15', 3.2);
    drawInkRect(ctx, 14, -36, 28, 12, '#DC2626', INK, 2.4);
    drawInkRect(ctx, 14, 24, 28, 12, '#DC2626', INK, 2.4);
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.arc(2, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(6, -8, 9, 16);
  } else if (e.type === 'WOLF_SAMURAI') {
    const coat = flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#881337';
    // Wolf tail
    ctx.fillStyle = '#52525B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.quadraticCurveTo(-22, -6, -26, 0);
    ctx.quadraticCurveTo(-22, 6, -10, 0);
    ctx.fill();
    ctx.stroke();
    // Armor
    ctx.fillStyle = coat;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 0.82, e.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Glowing plasma katana
    drawInkRect(ctx, 6, 8, 24, 4, '#FB7185', INK, 1.8);
    // Wolf head & pointed ears
    ctx.fillStyle = flash ? '#FFF' : '#52525B';
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(5, -8);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-9, 0);
    ctx.lineTo(-8, 8);
    ctx.lineTo(5, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4, -8);
    ctx.lineTo(-13, -15);
    ctx.lineTo(0, -10);
    ctx.moveTo(-4, 8);
    ctx.lineTo(-13, 15);
    ctx.lineTo(0, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F43F5E';
    ctx.fillRect(5, -4, 3.5, 8);
  } else if (e.type === 'WOLF_HUNTER') {
    const coat = flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#1E3A8A';
    ctx.fillStyle = '#64748B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.quadraticCurveTo(-22, -6, -25, 0);
    ctx.quadraticCurveTo(-22, 6, -10, 0);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 0.85, e.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawInkRect(ctx, 8, 3, 16, 5, '#18181B', INK, 1.8);
    ctx.fillStyle = flash ? '#FFF' : '#64748B';
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(5, -7);
    ctx.lineTo(-7, -8);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-7, 8);
    ctx.lineTo(5, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-3, -7);
    ctx.lineTo(-12, -14);
    ctx.lineTo(1, -9);
    ctx.moveTo(-3, 7);
    ctx.lineTo(-12, 14);
    ctx.lineTo(1, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(5, -4, 3.5, 8);
  } else if (e.type === 'GUARD_SWARM') {
    const rotor = time * 11;
    ctx.strokeStyle = '#4D7C0F';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + time * 2.4;
      const px = Math.cos(a) * 17;
      const py = Math.sin(a) * 17;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(px, py);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 5, rotor, rotor + Math.PI * 1.4);
      ctx.stroke();
    }
    drawInkRect(
      ctx,
      -17,
      -17,
      34,
      34,
      flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#365314',
      INK,
      2.8
    );
    ctx.fillStyle = Math.sin(time * 8) > 0 ? '#A3E635' : '#65A30D';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ECFCCB';
    ctx.beginPath();
    ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.type === 'SWARM_MITE') {
    const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 18);
    glow.addColorStop(0, 'rgba(103, 232, 249, 0.55)');
    glow.addColorStop(1, 'rgba(103, 232, 249, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#A5F3FC';
    ctx.lineWidth = 1.4;
    for (const side of [-1, 1]) {
      const wing = Math.sin(time * 26 + e.id + side) * 0.45;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-6, side * (6 + wing * 4));
      ctx.stroke();
    }
    ctx.fillStyle = flash ? '#FFF' : frozen ? '#A5F3FC' : '#0E7490';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ECFEFF';
    ctx.fillRect(1, -1.5, 2.6, 3);
  } else if (e.type === 'SWARM_DRONE') {
    const rotorSpin = time * 26;
    ctx.strokeStyle = '#0E7490';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + time * 4;
      const rx = Math.cos(a) * 11;
      const ry = Math.sin(a) * 11;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(rx, ry);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(rx, ry, 4.5, rotorSpin, rotorSpin + Math.PI * 1.5);
      ctx.stroke();
    }
    drawInkRect(
      ctx,
      -8,
      -8,
      16,
      16,
      flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#0F766E',
      INK,
      2.2
    );
    ctx.fillStyle = '#67E8F9';
    ctx.fillRect(3, -3, 5, 6);
  } else if (e.type === 'PHANTOM_SNIPER') {
    ctx.fillStyle = flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#312E81';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 0.8, e.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Long spectral rail and a violet optic
    drawInkRect(ctx, 8, 3, 24, 4.5, '#18181B', INK, 1.8);
    drawInkRect(ctx, 2, -7, 8, 14, '#A5B4FC', INK, 1.6);
    ctx.fillStyle = '#E0E7FF';
    ctx.fillRect(12, 1, 7, 4);
  } else if (e.type === 'AEGIS_MEDIC') {
    ctx.fillStyle = flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#164E63';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 0.85, e.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Riot shield plate and a barrier cross
    drawInkRect(ctx, 10, -e.radius * 0.8, 6, e.radius * 1.6, '#22D3EE', INK, 1.8);
    drawInkRect(ctx, -4, -9, 9, 4, '#0E7490', INK, 1.4);
    drawInkRect(ctx, -1.5, -12, 4, 10, '#0E7490', INK, 1.4);
    ctx.fillStyle = '#67E8F9';
    ctx.fillRect(4, -3, 4, 6);
  } else if (e.type === 'RIOT_MEDIC') {
    ctx.fillStyle = flash ? '#FFF' : frozen ? '#67E8F9' : '#E2E8F0';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 0.85, e.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    drawInkRect(ctx, 8, 3, 12, 4.5, '#10B981', INK, 1.8);
    ctx.fillStyle = '#065F46';
    ctx.beginPath();
    ctx.arc(2, 0, e.radius * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#34D399';
    ctx.fillRect(-1, -4, 4, 8);
  } else if (e.type === 'HEAVY_GUNNER') {
    drawInkRect(
      ctx,
      -16,
      -19,
      32,
      38,
      flash ? '#FFF' : frozen ? '#67E8F9' : poisoned ? '#84CC16' : '#78350F',
      INK,
      2.8
    );
    drawInkRect(ctx, 10, 2, 22, 9, '#27272A', INK, 2.2);
    if (e.species === 'WOLF') {
      ctx.fillStyle = '#71717A';
      ctx.beginPath();
      ctx.moveTo(-4, -9);
      ctx.lineTo(-13, -16);
      ctx.lineTo(0, -11);
      ctx.moveTo(-4, 9);
      ctx.lineTo(-13, 16);
      ctx.lineTo(0, 11);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(5, -6, 5, 12);
  } else {
    const bodyColors: Record<string, string> = {
      PATROL: '#2563EB',
      SHIELD: '#1E40AF',
      BREACHER: '#7F1D1D',
      SNIPER: '#334155',
      TECH: '#0F766E',
    };
    const bodyColor = flash
      ? '#FFF'
      : frozen
      ? '#67E8F9'
      : poisoned
      ? '#84CC16'
      : berserked
      ? '#DC2626'
      : bodyColors[e.type] ?? '#2563EB';
    if (e.species === 'WOLF') {
      ctx.fillStyle = '#64748B';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.quadraticCurveTo(-21, -5, -24, 0);
      ctx.quadraticCurveTo(-21, 5, -10, 0);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = bodyColor;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 0.85, e.radius, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    drawInkRect(ctx, 8, 3, e.type === 'SNIPER' ? 20 : 13, 5, '#18181B', INK, 1.8);

    ctx.fillStyle = e.species === 'WOLF' ? '#64748B' : '#0F172A';
    ctx.beginPath();
    if (e.species === 'WOLF') {
      ctx.moveTo(14, 0);
      ctx.lineTo(4, -7);
      ctx.lineTo(-7, -8);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-7, 8);
      ctx.lineTo(4, 7);
      ctx.closePath();
    } else {
      ctx.arc(2, 0, e.radius * 0.52, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();

    if (e.species === 'WOLF') {
      ctx.beginPath();
      ctx.moveTo(-3, -7);
      ctx.lineTo(-12, -14);
      ctx.lineTo(0, -9);
      ctx.moveTo(-3, 7);
      ctx.lineTo(-12, 14);
      ctx.lineTo(0, 9);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = e.type === 'BREACHER' ? '#EF4444' : e.type === 'TECH' ? '#34D399' : '#38BDF8';
    ctx.fillRect(5, -5, 4, 10);
  }
  ctx.restore();

  if (e.type === 'SHIELD' && e.shockedTimer <= 0 && e.blindTimer <= 0) {
    ctx.save();
    ctx.rotate(e.shieldAngle);
    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 7, -0.85, 0.85);
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 10, -0.85, 0.85);
    ctx.stroke();
    ctx.restore();
  }

  if (e.blindTimer > 0) {
    ctx.fillStyle = '#FACC15';
    ctx.font = '700 14px "Oswald", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?! СЛЕПОТА', 0, -e.radius - 14);
  } else if (e.shockedTimer > 0) {
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -e.radius - 8);
    ctx.lineTo(-2, -e.radius - 16);
    ctx.lineTo(3, -e.radius - 9);
    ctx.lineTo(10, -e.radius - 18);
    ctx.stroke();
  } else if (e.hackedAllyTimer > 0) {
    ctx.fillStyle = '#34D399';
    ctx.font = '700 12px "Oswald", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('КИБЕРПСИХОЗ', 0, -e.radius - 14);
  } else if (e.hackUploadTimer > 0 && e.hackType) {
    const hackDef = ENEMY_HACK_DEFS[e.hackType];
    ctx.fillStyle = hackDef.color;
    ctx.font = '700 11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`ВЗЛОМ: ${hackDef.shortLabel}`, 0, -e.radius - 15);
  }

  if (!e.isBoss && (e.implants.length > 0 || e.isElite)) {
    const firstDef = e.implants[0] ? ENEMY_IMPLANTS[e.implants[0]] : null;
    ctx.fillStyle = e.isElite ? '#FACC15' : firstDef?.color ?? '#94A3B8';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    const baseTag = firstDef ? firstDef.shortLabel : 'ЭЛИТА';
    const label =
      e.implants.length > 1
        ? `${e.isElite ? '★ ' : ''}${baseTag} +${e.implants.length - 1}`
        : `${e.isElite ? '★ ' : ''}${baseTag}`;
    ctx.fillText(label, 0, e.radius + 14);
  }

  if (!e.isBoss && (e.hp < e.maxHp || e.energyShield > 0)) {
    const bw = 30;
    ctx.fillStyle = INK;
    ctx.fillRect(-bw / 2 - 1, -e.radius - 10, bw + 2, 5);
    ctx.fillStyle = e.hackedAllyTimer > 0 ? '#34D399' : '#EF4444';
    ctx.fillRect(-bw / 2, -e.radius - 9, bw * Math.max(0, e.hp / e.maxHp), 3);
    if (e.maxEnergyShield > 0 && e.energyShield > 0) {
      ctx.fillStyle = '#22D3EE';
      ctx.fillRect(-bw / 2, -e.radius - 13, bw * Math.max(0, e.energyShield / e.maxEnergyShield), 2.5);
    }
  }

  ctx.restore();
}

function drawGrenades(ctx: CanvasRenderingContext2D, grenades: GrenadeHazard[]) {
  for (const g of grenades) {
    const progress = Math.max(0, Math.min(1, 1 - g.timer / Math.max(0.01, g.duration)));
    ctx.save();
    ctx.strokeStyle = g.fromAlly ? 'rgba(52, 211, 153, 0.85)' : 'rgba(239, 68, 68, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(g.targetX, g.targetY, g.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = g.fromAlly ? 'rgba(52, 211, 153, 0.16)' : 'rgba(239, 68, 68, 0.16)';
    ctx.beginPath();
    ctx.arc(g.targetX, g.targetY, Math.max(0.5, g.radius * progress), 0, Math.PI * 2);
    ctx.fill();

    const arcLift = Math.sin(progress * Math.PI) * 34;
    ctx.fillStyle = '#27272A';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(g.x, g.y - arcLift, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(g.x, g.y - arcLift, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawProjectiles(ctx: CanvasRenderingContext2D, projectiles: Projectile[]) {
  for (const b of projectiles) {
    const isEnergy = b.color === '#22D3EE' || b.color === '#C084FC' || b.color === '#38BDF8' || b.color === '#A78BFA' || b.color === '#67E8F9' || b.color === '#34D399';

    if (b.trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.lineCap = 'round';
      for (let i = 1; i < b.trail.length; i++) {
        const ratio = i / b.trail.length;
        ctx.globalAlpha = ratio * (isEnergy ? 0.75 : 0.5);
        ctx.lineWidth = b.radius * ratio * (isEnergy ? 2.2 : 1.5);
        ctx.beginPath();
        ctx.moveTo(b.trail[i - 1].x, b.trail[i - 1].y);
        ctx.lineTo(b.trail[i].x, b.trail[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    if (isEnergy) {
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 16;
    }
    ctx.fillStyle = b.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(b.x, b.y, Math.max(0.6, b.radius * 0.48), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawAmbientFx(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  sector: number,
  time: number
) {
  const theme = getFloorTheme(sector);
  const innerW = ROOM_W - WALL_THICKNESS * 2;
  const innerH = ROOM_H - WALL_THICKNESS * 2;

  // Slow holographic scan sweeping across the arena
  ctx.save();
  const sweep = ((time * 0.13) % 1.4) - 0.2;
  const sy = WALL_THICKNESS + sweep * innerH;
  const sweepGrad = ctx.createLinearGradient(0, sy - 70, 0, sy + 70);
  sweepGrad.addColorStop(0, withAlpha(theme.accent, 0));
  sweepGrad.addColorStop(0.5, withAlpha(theme.accent, 0.055));
  sweepGrad.addColorStop(1, withAlpha(theme.accent, 0));
  ctx.fillStyle = sweepGrad;
  ctx.fillRect(WALL_THICKNESS, WALL_THICKNESS, innerW, innerH);
  ctx.strokeStyle = withAlpha(theme.accent, 0.12);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(WALL_THICKNESS, sy);
  ctx.lineTo(ROOM_W - WALL_THICKNESS, sy);
  ctx.stroke();
  ctx.restore();

  // Drifting dust motes catching the neon light
  ctx.save();
  for (let i = 0; i < 26; i++) {
    const px =
      WALL_THICKNESS +
      (Math.sin(time * 0.16 + i * 2.7) * 0.5 + 0.5) * innerW;
    const drift = ((time * 0.013 + i * 0.087) % 1);
    const py = WALL_THICKNESS + (1 - drift) * innerH;
    const twinkle = Math.max(0, Math.sin(time * 1.7 + i * 1.3));
    ctx.fillStyle =
      i % 3 === 0
        ? `rgba(237, 234, 226, ${0.05 + twinkle * 0.22})`
        : withAlpha(theme.accent, 0.04 + twinkle * 0.17);
    ctx.beginPath();
    ctx.arc(px, py, 0.8 + (i % 3) * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

let grainTile: HTMLCanvasElement | null = null;
let grainPattern: CanvasPattern | null = null;
let grainPatternCtx: CanvasRenderingContext2D | null = null;

function getGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (grainPattern && grainPatternCtx === ctx) return grainPattern;
  if (!grainTile) {
    const tile = document.createElement('canvas');
    tile.width = 128;
    tile.height = 128;
    const tctx = tile.getContext('2d');
    if (!tctx) return null;
    const img = tctx.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 110 + Math.random() * 145;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = Math.random() * 26;
    }
    tctx.putImageData(img, 0, 0);
    grainTile = tile;
  }
  grainPattern = ctx.createPattern(grainTile, 'repeat');
  grainPatternCtx = ctx;
  return grainPattern;
}

/**
 * Chrono-Spiral screen effect. On activation the whole frame desaturates
 * smoothly toward black-and-white, a vignette closes in on the edges, and the
 * only colour left is Wolf's violet eye: the body drags a grey trail, the eye
 * drags a violet one. Releasing the spiral eases everything back.
 */
let chronoMix = 0;
let chronoLastTime = -1;
const chronoTrail: { x: number; y: number; ex: number; ey: number }[] = [];

function drawChronoOverlay(
  ctx: CanvasRenderingContext2D,
  state: RenderContextState,
  cw: number,
  ch: number
) {
  const { player, time } = state;
  const dt = chronoLastTime < 0 ? 0.016 : Math.max(0, Math.min(0.12, time - chronoLastTime));
  chronoLastTime = time;
  const target = player.chronoActive ? 1 : 0;
  chronoMix += (target - chronoMix) * (1 - Math.exp(-6.5 * dt));
  if (target === 0 && chronoMix < 0.004) {
    chronoMix = 0;
    chronoTrail.length = 0;
    return;
  }
  if (chronoMix <= 0.004) return;

  const tf = computeCameraTransform(cw, ch, state.cameraMode, state.camera);
  const px = (player.x - tf.camX) * tf.scale + cw / 2;
  const py = (player.y - tf.camY) * tf.scale + ch / 2;
  // Wolf already has an eye at local (5, -4), rotated with his body. Highlight
  // that exact eye instead of painting a second one over the top of him.
  const eyeWorldX = player.x + 5 * Math.cos(player.aimAngle) + 4 * Math.sin(player.aimAngle);
  const eyeWorldY = player.y + 5 * Math.sin(player.aimAngle) - 4 * Math.cos(player.aimAngle);
  const ex = (eyeWorldX - tf.camX) * tf.scale + cw / 2;
  const ey = (eyeWorldY - tf.camY) * tf.scale + ch / 2;

  const last = chronoTrail[0];
  if (!last || Math.hypot(last.x - px, last.y - py) > 0.6) {
    chronoTrail.unshift({ x: px, y: py, ex, ey });
    if (chronoTrail.length > 30) chronoTrail.pop();
  }

  ctx.save();
  // Grey body trail, drawn before the desaturation pass so it comes out as
  // graphite smoke instead of a coloured ribbon.
  const bodyRadius = Math.max(6, player.radius * tf.scale * 0.85);
  for (let i = chronoTrail.length - 1; i >= 0; i--) {
    const p = chronoTrail[i];
    const t = 1 - i / Math.max(1, chronoTrail.length);
    ctx.globalAlpha = chronoMix * t * 0.3;
    ctx.fillStyle = '#E8EDF2';
    ctx.beginPath();
    ctx.arc(p.x, p.y, bodyRadius * (0.35 + t * 0.75), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Smooth desaturation: a fully grey source under `saturation` blend mode
  // drains the colour of everything painted below it.
  ctx.save();
  ctx.globalAlpha = chronoMix;
  ctx.globalCompositeOperation = 'saturation';
  ctx.fillStyle = 'hsl(0, 0%, 50%)';
  ctx.fillRect(0, 0, cw, ch);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(9, 11, 16, ${0.26 * chronoMix})`;
  ctx.fillRect(0, 0, cw, ch);
  ctx.restore();

  // Closing vignette.
  ctx.save();
  const vig = ctx.createRadialGradient(
    cw / 2,
    ch / 2,
    Math.min(cw, ch) * 0.24,
    cw / 2,
    ch / 2,
    Math.max(cw, ch) * 0.72
  );
  vig.addColorStop(0, 'rgba(4, 5, 8, 0)');
  vig.addColorStop(0.62, `rgba(4, 5, 8, ${0.35 * chronoMix})`);
  vig.addColorStop(1, `rgba(2, 3, 6, ${0.92 * chronoMix})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, cw, ch);
  ctx.restore();

  // Violet eye trail, then the eye itself: the only colour left on screen.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = chronoTrail.length - 1; i > 0; i--) {
    const a = chronoTrail[i];
    const b = chronoTrail[i - 1];
    const t = 1 - i / Math.max(1, chronoTrail.length);
    ctx.globalAlpha = chronoMix * t * 0.85;
    ctx.strokeStyle = i % 2 === 0 ? '#A855F7' : '#7C3AED';
    ctx.lineWidth = Math.max(1.5, 3.4 * tf.scale * (0.4 + t));
    ctx.shadowColor = '#A855F7';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(a.ex, a.ey);
    ctx.lineTo(b.ex, b.ey);
    ctx.stroke();
  }
  const eyeR = Math.max(2.4, 3.4 * Math.max(0.85, tf.scale));
  ctx.globalAlpha = chronoMix;
  const eyeGlow = ctx.createRadialGradient(ex, ey, 0, ex, ey, eyeR * 4);
  eyeGlow.addColorStop(0, 'rgba(216, 180, 254, 0.95)');
  eyeGlow.addColorStop(0.28, 'rgba(192, 132, 252, 0.8)');
  eyeGlow.addColorStop(0.55, 'rgba(168, 85, 247, 0.35)');
  eyeGlow.addColorStop(1, 'rgba(124, 58, 237, 0)');
  ctx.fillStyle = eyeGlow;
  ctx.beginPath();
  ctx.arc(ex, ey, eyeR * 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Only the fields drawWolfCharacter reads; the skin comes from the wire. */
function remoteWolfStub(rw: RemoteWolf, time: number): PlayerState {
  return {
    x: rw.x,
    y: rw.y,
    radius: 14,
    aimAngle: rw.aimAngle,
    hp: rw.hp,
    maxHp: rw.maxHp,
    shield: 0,
    weapon: 'REVOLVER',
    implants: [],
    quickhacks: [],
    combo: 0,
    walkCycle: time * 0.5 + rw.x * 0.004,
    recoilOffset: 0,
    chronoActive: false,
    reflectTimer: 0,
    jamTimer: 0,
    ramLockTimer: 0,
    servoLockTimer: 0,
    hurtFlash: 0,
    droneAngle: 0,
    invulnTimer: 0,
  } as unknown as PlayerState;
}

/** A second Wolf from the LAN raid: their own skin over a colour ring. */
function drawRemoteWolf(ctx: CanvasRenderingContext2D, rw: RemoteWolf, time: number) {
  const pulse = 0.72 + 0.28 * Math.sin(time * 3.2 + rw.x * 0.01);

  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.fillStyle = '#000000';
  ctx.beginPath();
  ctx.ellipse(rw.x, rw.y + 14, 18, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Colour ring: which raid-mate this is, even when their skin is dark.
  ctx.save();
  ctx.strokeStyle = rw.color;
  ctx.globalAlpha = 0.35 + 0.2 * pulse;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(rw.x, rw.y + 13, 21, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  if (rw.look) {
    drawWolfCharacter(ctx, rw.x, rw.y, rw.aimAngle, remoteWolfStub(rw, time), time, 1, undefined, rw.look);
  } else {
    // Older rooms sent no skin: keep the former neon ghost.
    ctx.save();
    ctx.translate(rw.x, rw.y);
    ctx.rotate(rw.aimAngle);
    ctx.shadowColor = rw.color;
    ctx.shadowBlur = 16 * pulse;
    ctx.strokeStyle = rw.color;
    ctx.lineWidth = 2.4;
    ctx.fillStyle = 'rgba(9, 11, 17, 0.86)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(4, -8);
    ctx.lineTo(4, 8);
    ctx.closePath();
    ctx.fillStyle = rw.color;
    ctx.fill();
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(52, 0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.font = '700 10px "Oswald", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = rw.color;
  ctx.globalAlpha = 0.9;
  ctx.fillText(`${rw.name} · Э${rw.floor}`, rw.x, rw.y - 26);
  const w = 40;
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = '#05070B';
  ctx.fillRect(rw.x - w / 2, rw.y - 20, w, 3);
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = rw.color;
  ctx.fillRect(rw.x - w / 2, rw.y - 20, (w * Math.max(0, Math.min(1, rw.hp / Math.max(1, rw.maxHp)))), 3);
  ctx.restore();
}

function drawScreenFx(
  ctx: CanvasRenderingContext2D,
  state: RenderContextState,
  cw: number,
  ch: number
) {
  const { player, sector, time } = state;
  const theme = getFloorTheme(sector);

  // Dash speed streaks
  if (player.dashTimer > 0) {
    const power = Math.min(1, player.dashTimer / 0.2);
    const horizontal = Math.abs(player.dashDirX) >= Math.abs(player.dashDirY);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const t = i / 16;
      ctx.strokeStyle = withAlpha(i % 3 === 0 ? '#E0F2FE' : '#22D3EE', (0.1 + t * 0.26) * power);
      ctx.lineWidth = 1 + t * 2.2;
      const len = 70 + t * 190;
      if (horizontal) {
        const y = t * ch;
        const x = ((time * 1400 + i * 173) % (cw + len)) - len;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + len, y);
        ctx.stroke();
      } else {
        const x = t * cw;
        const y = ((time * 1400 + i * 173) % (ch + len)) - len;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + len);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Low HP: pulsing crimson edges
  const hpRatio = player.hp / Math.max(1, player.maxHp);
  if (hpRatio < 0.34) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 7);
    const danger = ctx.createRadialGradient(
      cw / 2,
      ch / 2,
      Math.min(cw, ch) * 0.26,
      cw / 2,
      ch / 2,
      Math.max(cw, ch) * 0.7
    );
    danger.addColorStop(0, 'rgba(239, 68, 68, 0)');
    danger.addColorStop(1, `rgba(190, 18, 60, ${0.16 + 0.16 * pulse})`);
    ctx.fillStyle = danger;
    ctx.fillRect(0, 0, cw, ch);
  }

  // Sector-tinted cinematic vignette
  const vibe = ctx.createRadialGradient(
    cw / 2,
    ch / 2,
    Math.min(cw, ch) * 0.3,
    cw / 2,
    ch / 2,
    Math.max(cw, ch) * 0.72
  );
  vibe.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vibe.addColorStop(0.72, withAlpha(theme.accent, 0.05));
  vibe.addColorStop(1, 'rgba(2, 4, 9, 0.45)');
  ctx.fillStyle = vibe;
  ctx.fillRect(0, 0, cw, ch);

  // Fine film grain (the CRT scanlines come from the CSS overlay, so drawing
  // them again here only muddied the arena art)
  const grain = getGrainPattern(ctx);
  if (grain) {
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.translate(-Math.floor(Math.random() * 128), -Math.floor(Math.random() * 128));
    ctx.fillStyle = grain;
    ctx.fillRect(0, 0, cw + 128, ch + 128);
    ctx.restore();
  }

  // Custom-level shader triggers: screen-space overlays.
  const shader = (state.player as any).activeShader as string | null | undefined;
  if (shader) {
    ctx.save();
    switch (shader) {
      case 'VIGNETTE':
      case 'DARKNESS': {
        const g = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.2, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(0,0,0,0.7)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, cw, ch);
        break;
      }
      case 'FOG': {
        ctx.fillStyle = 'rgba(180,190,210,0.25)';
        ctx.fillRect(0, 0, cw, ch);
        break;
      }
      case 'COLOR_TINT': {
        ctx.fillStyle = withAlpha((state.player as any).shaderColor || '#A855F7', 0.25);
        ctx.fillRect(0, 0, cw, ch);
        break;
      }
      case 'NIGHT_VISION': {
        ctx.fillStyle = 'rgba(34,197,94,0.18)';
        ctx.fillRect(0, 0, cw, ch);
        break;
      }
      case 'HEAT_VISION': {
        ctx.fillStyle = 'rgba(249,115,22,0.18)';
        ctx.fillRect(0, 0, cw, ch);
        break;
      }
      case 'INVERT': {
        ctx.globalCompositeOperation = 'difference';
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.fillRect(0, 0, cw, ch);
        ctx.globalCompositeOperation = 'source-over';
        break;
      }
      case 'SEPIA': {
        ctx.fillStyle = 'rgba(112,66,20,0.25)';
        ctx.fillRect(0, 0, cw, ch);
        break;
      }
      case 'GRAYSCALE': {
        ctx.fillStyle = 'rgba(128,128,128,0.35)';
        ctx.fillRect(0, 0, cw, ch);
        break;
      }
      case 'SCANLINES':
      case 'CRT':
      case 'RETRO': {
        ctx.strokeStyle = 'rgba(0,0,0,0.25)';
        ctx.lineWidth = 1;
        for (let y = 0; y < ch; y += 3) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(cw, y);
          ctx.stroke();
        }
        break;
      }
      case 'GLITCH': {
        for (let i = 0; i < 6; i++) {
          const y = Math.random() * ch;
          const h = 2 + Math.random() * 8;
          ctx.fillStyle = `rgba(255,0,120,${0.1 + Math.random() * 0.2})`;
          ctx.fillRect(0, y, cw, h);
        }
        break;
      }
      case 'CHROMATIC': {
        ctx.fillStyle = 'rgba(255,0,0,0.08)';
        ctx.fillRect(-2, 0, cw, ch);
        ctx.fillStyle = 'rgba(0,255,255,0.08)';
        ctx.fillRect(2, 0, cw, ch);
        break;
      }
      case 'BLUR':
      case 'ZOOM_BLUR':
      case 'MOTION_BLUR': {
        ctx.fillStyle = 'rgba(0,0,0,0.15)';
        ctx.fillRect(0, 0, cw, ch);
        break;
      }
      case 'BLOOM': {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(103,232,249,0.12)';
        ctx.fillRect(0, 0, cw, ch);
        ctx.globalCompositeOperation = 'source-over';
        break;
      }
      case 'UNDERWATER': {
        ctx.fillStyle = 'rgba(14,116,144,0.2)';
        ctx.fillRect(0, 0, cw, ch);
        break;
      }
      case 'DREAM': {
        ctx.fillStyle = 'rgba(236,72,153,0.15)';
        ctx.fillRect(0, 0, cw, ch);
        break;
      }
      case 'NIGHTMARE': {
        ctx.fillStyle = 'rgba(127,29,29,0.25)';
        ctx.fillRect(0, 0, cw, ch);
        break;
      }
      case 'PSYCHEDELIC': {
        const hue = (state.time * 60) % 360;
        ctx.fillStyle = `hsla(${hue}, 70%, 50%, 0.15)`;
        ctx.fillRect(0, 0, cw, ch);
        break;
      }
      default: {
        ctx.fillStyle = 'rgba(100,100,255,0.1)';
        ctx.fillRect(0, 0, cw, ch);
        break;
      }
    }
    ctx.restore();
  }

  // HUD corner brackets
  ctx.save();
  ctx.strokeStyle = withAlpha(theme.accent, 0.38);
  ctx.lineWidth = 1.6;
  const inset = 14;
  const arm = 24;
  const corners: [number, number, number, number][] = [
    [inset, inset, 1, 1],
    [cw - inset, inset, -1, 1],
    [inset, ch - inset, 1, -1],
    [cw - inset, ch - inset, -1, -1],
  ];
  for (const [x, y, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(x + sx * arm, y);
    ctx.lineTo(x, y);
    ctx.lineTo(x, y + sy * arm);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Lighting: the arena is mostly darkness. Signs, shots, drones, puddles and
// eyes carve dirty colored light out of it; the darkness itself is a mask so
// the scene stays readable only where something actually glows.
// ---------------------------------------------------------------------------

interface LightSource {
  x: number;
  y: number;
  radius: number;
  color: string;
  intensity: number;
}

interface LightBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  intensity: number;
}

interface WindowStrip {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

let lightCanvas: HTMLCanvasElement | null = null;
let lightLayer: CanvasRenderingContext2D | null = null;

function getLightLayer(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = ROOM_W;
    lightCanvas.height = ROOM_H;
  }
  if (!lightLayer) lightLayer = lightCanvas.getContext('2d');
  return lightLayer;
}

function colorWithAlpha(color: string, alpha: number): string {
  if (color.startsWith('#')) return withAlpha(color, alpha);
  const parts = color.match(/[\d.]+/g);
  if (parts && parts.length >= 3) {
    return `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${alpha})`;
  }
  return withAlpha('#F59E0B', alpha);
}

function hashRoomKey(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Neon windows: corporate floors get a clinical row of them, boss arenas get a
// wide backlight that reads as a silhouette behind the boss.
function getWindowStrips(room: RoomData, sector: number): WindowStrip[] {
  const scenario = getLightScenario(sector);
  if (room.type === 'BOSS') {
    const boss = room.enemies.find((e) => e.isBoss);
    const cx = boss ? Math.max(240, Math.min(ROOM_W - 240, boss.x)) : ROOM_W / 2;
    return [
      { x: cx - 190, y: WALL_THICKNESS + 2, w: 380, h: 9, color: scenario.key },
      { x: cx - 132, y: WALL_THICKNESS + 13, w: 264, h: 4, color: scenario.fill },
    ];
  }
  if (sector >= 4 && sector <= 7) {
    const seed = hashRoomKey(room.key);
    const strips: WindowStrip[] = [];
    for (let i = 0; i < 3; i++) {
      strips.push({
        x: 140 + i * 250 + ((seed >> (i * 3)) % 40),
        y: WALL_THICKNESS + 4,
        w: 150,
        h: 6,
        color: i === 1 ? scenario.fill : scenario.key,
      });
    }
    return strips;
  }
  return [];
}

interface DoorLightSpot {
  x: number;
  y: number;
  horizontal: boolean;
}

// Exits need to stay readable in a near-black room, so every door gets its own
// weak fixture (and in simple-light mode, a small additive glow).
function getDoorLightSpots(room: RoomData): DoorLightSpot[] {
  const spots: DoorLightSpot[] = [];
  if (room.doors.N) spots.push({ x: ROOM_W / 2, y: WALL_THICKNESS + 8, horizontal: true });
  if (room.doors.S) spots.push({ x: ROOM_W / 2, y: ROOM_H - WALL_THICKNESS - 8, horizontal: true });
  if (room.doors.W) spots.push({ x: WALL_THICKNESS + 8, y: ROOM_H / 2, horizontal: false });
  if (room.doors.E) spots.push({ x: ROOM_W - WALL_THICKNESS - 8, y: ROOM_H / 2, horizontal: false });
  return spots;
}

// Fixed, sparse room lights: two signs on the top wall, one on a side wall,
// plus puddles catching the signs on slum floors.
function getStaticLights(room: RoomData, sector: number): LightSource[] {
  const scenario = getLightScenario(sector);
  const seed = hashRoomKey(room.key);
  const lights: LightSource[] = [];
  const topY = WALL_THICKNESS + 14;
  const xs = [160, 320, 480, 660, 810];
  const i1 = seed % xs.length;
  const i2 = (i1 + 2 + ((seed >> 3) % 2)) % xs.length;
  lights.push({ x: xs[i1], y: topY, radius: 168, color: scenario.key, intensity: 0.95 });
  lights.push({ x: xs[i2], y: topY, radius: 132, color: scenario.fill, intensity: 0.7 });

  lights.push({
    x: (seed >> 5) % 2 === 0 ? WALL_THICKNESS + 16 : ROOM_W - WALL_THICKNESS - 16,
    y: 170 + ((seed >> 7) % 220),
    radius: 140,
    color: (seed >> 9) % 2 === 0 ? scenario.fill : scenario.key,
    intensity: 0.75,
  });

  for (const door of getDoorLightSpots(room)) {
    lights.push({
      x: door.x,
      y: door.y,
      radius: 84,
      color: scenario.fill,
      intensity: 0.5,
    });
  }

  if (sector <= 3) {
    for (let i = 0; i < 4; i++) {
      lights.push({
        x: WALL_THICKNESS + 70 + ((seed >> (i * 3 + 1)) % 780),
        y: WALL_THICKNESS + 80 + ((seed >> (i * 4 + 3)) % 330),
        radius: 52,
        color: i % 2 === 0 ? scenario.key : scenario.fill,
        intensity: 0.42,
      });
    }
  }
  return lights;
}

function paintGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number
) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(8, r));
  g.addColorStop(0, colorWithAlpha(color, alpha));
  g.addColorStop(0.38, colorWithAlpha(color, alpha * 0.55));
  g.addColorStop(1, colorWithAlpha(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// Painted before entities: sign haze and window light live on the background,
// so the boss stays a dark silhouette in front of his neon windows.
function drawStaticLightGlow(
  ctx: CanvasRenderingContext2D,
  room: RoomData,
  sector: number,
  time: number
) {
  const scenario = getLightScenario(sector);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const staticLights = getStaticLights(room, sector);
  for (const l of staticLights) {
    const flicker =
      0.82 + 0.18 * Math.sin(time * 2.6 + l.x * 0.05) + (Math.sin(time * 39 + l.y) > 0.97 ? -0.3 : 0);
    paintGlow(ctx, l.x, l.y, l.radius * 1.3, l.color, 0.13 * l.intensity * Math.max(0.3, flicker));
  }

  // The fixtures themselves: short neon tubes on the walls and wet reflections.
  for (const l of staticLights) {
    if (l.radius < 60) {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.scale(1, 0.42);
      const puddle = ctx.createRadialGradient(0, 0, 0, 0, 0, l.radius);
      puddle.addColorStop(0, colorWithAlpha(l.color, 0.24 * l.intensity));
      puddle.addColorStop(1, colorWithAlpha(l.color, 0));
      ctx.fillStyle = puddle;
      ctx.beginPath();
      ctx.arc(0, 0, l.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }
    const flicker = 0.78 + 0.22 * Math.sin(time * 3.4 + l.y * 0.06);
    ctx.save();
    ctx.shadowColor = l.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = colorWithAlpha(l.color, 0.82 * flicker);
    if (l.y <= WALL_THICKNESS + 26) {
      ctx.fillRect(l.x - 15, WALL_THICKNESS + 5, 30, 3.5);
    } else if (l.x < ROOM_W / 2) {
      ctx.fillRect(WALL_THICKNESS + 4, l.y - 15, 3.5, 30);
    } else {
      ctx.fillRect(ROOM_W - WALL_THICKNESS - 7, l.y - 15, 3.5, 30);
    }
    ctx.restore();
  }

  // Door frames glow just enough to be found in the dark without lighting the room.
  for (const door of getDoorLightSpots(room)) {
    const flicker = 0.8 + 0.2 * Math.sin(time * 4.2 + door.x * 0.02);
    ctx.save();
    ctx.shadowColor = scenario.fill;
    ctx.shadowBlur = 12;
    ctx.fillStyle = colorWithAlpha(scenario.fill, 0.5 * flicker);
    if (door.horizontal) ctx.fillRect(door.x - 34, door.y - 2, 68, 3);
    else ctx.fillRect(door.x - 2, door.y - 34, 3, 68);
    ctx.restore();
  }

  for (const w of getWindowStrips(room, sector)) {
    const flicker = 0.85 + 0.15 * Math.sin(time * 1.7 + w.x);
    const spill = ctx.createLinearGradient(0, w.y, 0, w.y + 230);
    spill.addColorStop(0, colorWithAlpha(w.color, 0.32 * flicker));
    spill.addColorStop(0.25, colorWithAlpha(w.color, 0.14 * flicker));
    spill.addColorStop(1, colorWithAlpha(w.color, 0));
    ctx.fillStyle = spill;
    ctx.fillRect(w.x, w.y, w.w, 230);
    ctx.fillStyle = colorWithAlpha(w.color, 0.55 * flicker);
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.fillStyle = colorWithAlpha(w.color, 0.18 * flicker);
    ctx.fillRect(w.x - 6, w.y - 2, w.w + 12, 3);
  }
  ctx.restore();
}

function collectDynamicLights(state: RenderContextState): LightSource[] {
  const { room, player, projectiles, particles } = state;
  const scenario = getLightScenario(state.sector);
  const lights: LightSource[] = [];

  // Wolf himself: a small dirty key light, wider cyan when time is slowed.
  lights.push({
    x: player.x,
    y: player.y,
    radius: player.chronoActive ? 190 : 112,
    color: player.chronoActive ? '#22D3EE' : scenario.key,
    intensity: player.chronoActive ? 1 : 0.72,
  });

  // Wolf's eyes, two tiny pinpoints ahead of the muzzle.
  const fx = player.x + Math.cos(player.aimAngle) * 11;
  const fy = player.y + Math.sin(player.aimAngle) * 11;
  const eyeX = Math.cos(player.aimAngle + Math.PI / 2) * 8;
  const eyeY = Math.sin(player.aimAngle + Math.PI / 2) * 8;
  lights.push({ x: fx + eyeX, y: fy + eyeY, radius: 26, color: '#FDE68A', intensity: 0.8 });
  lights.push({ x: fx - eyeX, y: fy - eyeY, radius: 26, color: '#FDE68A', intensity: 0.8 });

  // The satellite drone carries its own lamp.
  if (player.implants.includes('puppy_drone')) {
    lights.push({
      x: player.x + Math.cos(player.droneAngle) * 34,
      y: player.y + Math.sin(player.droneAngle) * 34,
      radius: 62,
      color: '#34D399',
      intensity: 0.65,
    });
  }

  let budget = 34;
  for (const b of projectiles) {
    if (budget <= 0) break;
    budget--;
    lights.push({
      x: b.x,
      y: b.y,
      radius: 44 + b.radius * 4,
      color: b.color,
      intensity: b.owner === 'enemy' ? 0.72 : 0.9,
    });
  }

  for (const pt of particles) {
    if (budget <= 0) break;
    if (pt.shape !== 'RING' && pt.shape !== 'SPARK') continue;
    budget--;
    const lifeRatio = pt.life / Math.max(0.001, pt.maxLife);
    lights.push({
      x: pt.x,
      y: pt.y,
      radius: pt.shape === 'RING' ? Math.max(34, pt.size * 1.5) : 30,
      color: pt.color,
      intensity: 0.55 + lifeRatio * 0.35,
    });
  }

  for (const g of room.grenades) {
    lights.push({
      x: g.targetX,
      y: g.targetY,
      radius: g.radius * 1.15,
      color: g.fromAlly ? '#34D399' : '#EF4444',
      intensity: 0.6,
    });
  }

  for (const e of room.enemies) {
    if (e.hp <= 0) continue;
    if ((e.layer ?? 'REAL') === 'NET') continue;
    if (e.telegraphTimer > 0) {
      lights.push({ x: e.x, y: e.y, radius: 76, color: '#EF4444', intensity: 0.85 });
    }
    if (e.chronoActiveTimer > 0) {
      lights.push({ x: e.x, y: e.y, radius: 170, color: '#A855F7', intensity: 0.5 });
    } else if (e.isBoss) {
      lights.push({ x: e.x, y: e.y, radius: 150, color: scenario.key, intensity: 0.45 });
    }
    // Faint optic glint so enemies stay readable in the dark.
    lights.push({ x: e.x, y: e.y, radius: 30, color: '#FCA5A5', intensity: 0.38 });
    if (e.type === 'SWARM_MITE') {
      lights.push({ x: e.x, y: e.y, radius: 28, color: '#67E8F9', intensity: 0.55 });
    } else if (e.type === 'GUARD_SWARM') {
      lights.push({ x: e.x, y: e.y, radius: 62, color: '#A3E635', intensity: 0.45 });
    }
  }

  for (const p of room.pickups.slice(0, 8)) {
    lights.push({ x: p.x, y: p.y, radius: 34, color: scenario.fill, intensity: 0.45 });
  }

  return lights;
}

function collectLightBeams(state: RenderContextState): LightBeam[] {
  const beams: LightBeam[] = [];
  for (const e of state.room.enemies) {
    if (e.hp <= 0) continue;
    if ((e.layer ?? 'REAL') === 'NET') continue;
    if (e.telegraphTimer > 0) {
      const len =
        e.type === 'SNIPER' || e.type === 'PHANTOM_SNIPER'
          ? 760
          : e.type === 'HEAVY_GUNNER'
          ? 420
          : e.type === 'CYBER_HOUND'
          ? 120
          : 0;
      if (len > 0) {
        beams.push({
          x1: e.x,
          y1: e.y,
          x2: e.x + Math.cos(e.telegraphAngle) * len,
          y2: e.y + Math.sin(e.telegraphAngle) * len,
          color: '#EF4444',
          intensity: 0.85,
        });
      }
    }
    if (e.hackUploadTimer > 0) {
      beams.push({
        x1: e.x,
        y1: e.y,
        x2: state.player.x,
        y2: state.player.y,
        color: '#C084FC',
        intensity: 0.6,
      });
    }
  }
  return beams;
}

function drawLightingPass(ctx: CanvasRenderingContext2D, state: RenderContextState) {
  const layer = getLightLayer();
  if (!layer || !lightCanvas) return;

  const scenario = getLightScenario(state.sector);
  const staticLights = getStaticLights(state.room, state.sector);
  const dynamicLights = collectDynamicLights(state);
  const lights = [...staticLights, ...dynamicLights].slice(0, 56);
  const windows = getWindowStrips(state.room, state.sector);
  const beams = collectLightBeams(state);

  // Build the darkness mask for this frame.
  layer.setTransform(1, 0, 0, 1, 0, 0);
  layer.globalCompositeOperation = 'source-over';
  layer.clearRect(0, 0, ROOM_W, ROOM_H);
  layer.fillStyle = scenario.darkness;
  layer.fillRect(0, 0, ROOM_W, ROOM_H);

  // Erase soft holes where light lands, so the real scene shows through.
  layer.globalCompositeOperation = 'destination-out';
  const punch = (x: number, y: number, r: number, strength: number) => {
    const s = Math.max(0.08, Math.min(0.96, strength));
    const rad = Math.max(8, r);
    const g = layer.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, `rgba(0, 0, 0, ${0.94 * s})`);
    g.addColorStop(0.45, `rgba(0, 0, 0, ${0.6 * s})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    layer.fillStyle = g;
    layer.beginPath();
    layer.arc(x, y, rad, 0, Math.PI * 2);
    layer.fill();
  };

  for (const l of lights) {
    punch(l.x, l.y, l.radius * 0.9, l.intensity);
  }
  for (const w of windows) {
    const count = Math.max(2, Math.round(w.w / 90));
    for (let i = 0; i < count; i++) {
      punch(w.x + ((i + 0.5) * w.w) / count, w.y + 18, 78, 0.95);
    }
  }
  for (const b of beams) {
    const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
    const steps = Math.min(40, Math.max(2, Math.ceil(len / 22)));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      punch(
        b.x1 + (b.x2 - b.x1) * t,
        b.y1 + (b.y2 - b.y1) * t,
        26,
        b.intensity * (1 - t * 0.55)
      );
    }
  }

  // Darkness over the world.
  ctx.drawImage(lightCanvas, 0, 0);

  // Dirty colored light on top.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    paintGlow(ctx, l.x, l.y, l.radius, l.color, 0.11 * l.intensity);
  }
  for (const w of windows) {
    const flicker = 0.85 + 0.15 * Math.sin(state.time * 1.7 + w.x);
    ctx.fillStyle = colorWithAlpha(w.color, 0.26 * flicker);
    ctx.fillRect(w.x, w.y, w.w, w.h + 2);
  }
  for (const b of beams) {
    const grad = ctx.createLinearGradient(b.x1, b.y1, b.x2, b.y2);
    grad.addColorStop(0, colorWithAlpha(b.color, 0.3 * b.intensity));
    grad.addColorStop(0.8, colorWithAlpha(b.color, 0.14 * b.intensity));
    grad.addColorStop(1, colorWithAlpha(b.color, 0));
    ctx.strokeStyle = grad;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
    ctx.strokeStyle = colorWithAlpha('#FFFFFF', 0.18 * b.intensity);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
  }
  ctx.restore();
}

// Cheap fallback for weak PCs: one vignette plus door markers, no masks or blooms.
function drawSimpleLighting(ctx: CanvasRenderingContext2D, state: RenderContextState) {
  const scenario = getLightScenario(state.sector);
  const p = state.player;
  ctx.save();
  const grad = ctx.createRadialGradient(p.x, p.y, 90, p.x, p.y, 560);
  grad.addColorStop(0, 'rgba(4, 5, 9, 0)');
  grad.addColorStop(0.55, colorWithAlpha(scenario.darkness, 0.36));
  grad.addColorStop(1, colorWithAlpha(scenario.darkness, 0.74));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, ROOM_W, ROOM_H);

  ctx.globalCompositeOperation = 'lighter';
  for (const door of getDoorLightSpots(state.room)) {
    paintGlow(ctx, door.x, door.y, 58, scenario.fill, 0.2);
  }
  ctx.restore();
}

/**
 * The Net layer: a black void sliced by white data bridges. Everything is drawn
 * as white strokes, except red trojan programs and the hacking nodes.
 */
function drawNetScene(ctx: CanvasRenderingContext2D, state: RenderContextState) {
  const { room, player, time } = state;
  const net = room.net;

  ctx.fillStyle = '#04060A';
  ctx.fillRect(-40, -40, ROOM_W + 80, ROOM_H + 80);

  // Dragging wireframe grid.
  const step = 48;
  const drift = (time * 12) % step;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let x = WALL_THICKNESS - drift; x < ROOM_W - WALL_THICKNESS; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, WALL_THICKNESS);
    ctx.lineTo(x, ROOM_H - WALL_THICKNESS);
    ctx.stroke();
  }
  for (let y = WALL_THICKNESS - drift; y < ROOM_H - WALL_THICKNESS; y += step) {
    ctx.beginPath();
    ctx.moveTo(WALL_THICKNESS, y);
    ctx.lineTo(ROOM_W - WALL_THICKNESS, y);
    ctx.stroke();
  }
  ctx.restore();

  // Data bridges over the void.
  if (net) {
    for (const b of net.bridges) {
      ctx.save();
      ctx.fillStyle = 'rgba(248, 250, 252, 0.05)';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.62)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.12)';
      ctx.lineWidth = 1;
      const hatchStep = 26;
      const horizontal = b.w >= b.h;
      const span = horizontal ? b.w : b.h;
      const count = Math.min(48, Math.floor(span / hatchStep));
      for (let i = 1; i < count; i++) {
        ctx.beginPath();
        if (horizontal) {
          const x = b.x + i * hatchStep;
          ctx.moveTo(x, b.y);
          ctx.lineTo(x, b.y + b.h);
        } else {
          const y = b.y + i * hatchStep;
          ctx.moveTo(b.x, y);
          ctx.lineTo(b.x + b.w, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Outer walls, drawn as broken white lines.
  ctx.save();
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
  ctx.lineWidth = 2;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(WALL_THICKNESS, WALL_THICKNESS, ROOM_W - WALL_THICKNESS * 2, ROOM_H - WALL_THICKNESS * 2);
  ctx.setLineDash([]);
  ctx.restore();

  // Doors and the hidden Net passage. A locked safe reads red and a combat-sealed
  // room reads amber, so the player can see why the Net will not let them through.
  const guardsAlive = room.enemies.some((e) => e.hp > 0 && (e.layer ?? 'REAL') !== 'NET');
  const lockedDoors = state.lockedDoors ?? {};
  // The Net draws its own ports: a missing one is a Reality-only door.
  const netDoors = net?.doors ?? room.doors;
  const falseDoors = net?.falseDoors ?? [];
  const doorRects = [
    { dir: 'N' as const, x: ROOM_W / 2 - 44, y: WALL_THICKNESS - 8, w: 88, h: 8 },
    { dir: 'S' as const, x: ROOM_W / 2 - 44, y: ROOM_H - WALL_THICKNESS, w: 88, h: 8 },
    { dir: 'W' as const, x: WALL_THICKNESS - 8, y: ROOM_H / 2 - 44, w: 8, h: 88 },
    { dir: 'E' as const, x: ROOM_W - WALL_THICKNESS, y: ROOM_H / 2 - 44, w: 8, h: 88 },
  ];
  ctx.save();
  ctx.lineWidth = 2.4;
  for (const d of doorRects) {
    if (!netDoors[d.dir]) continue;
    const isFalsePort = falseDoors.includes(d.dir);
    const netOnly = !room.doors[d.dir];
    ctx.setLineDash(isFalsePort || netOnly ? [5, 5] : []);
    ctx.strokeStyle = isFalsePort
      ? 'rgba(167, 139, 250, 0.9)'
      : lockedDoors[d.dir]
      ? 'rgba(248, 113, 113, 0.85)'
      : guardsAlive
      ? 'rgba(251, 191, 36, 0.75)'
      : netOnly
      ? 'rgba(34, 211, 238, 0.9)'
      : 'rgba(248, 250, 252, 0.9)';
    ctx.strokeRect(d.x, d.y, d.w, d.h);
    if (isFalsePort) {
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(167, 139, 250, 0.9)';
      ctx.font = '700 9px "Oswald", sans-serif';
      ctx.textAlign = 'center';
      const lx = d.dir === 'N' || d.dir === 'S' ? d.x + d.w / 2 : d.x;
      const ly = d.dir === 'N' || d.dir === 'S' ? d.y - 6 : d.y - 6;
      ctx.fillText('ПУСТОТА', lx, ly);
    }
  }
  ctx.setLineDash([]);
  ctx.restore();


  // Unstable objects: jittering shards that burn on touch. Walk around them.
  if (net) {
    for (const hazard of net.hazards ?? []) {
      const pulse = 0.6 + 0.4 * Math.sin(time * 6 + hazard.phase);
      const jx = Math.sin(time * 31 + hazard.phase) * 3;
      const jy = Math.cos(time * 27 + hazard.phase) * 3;
      ctx.save();
      ctx.translate(hazard.x + jx, hazard.y + jy);
      ctx.globalAlpha = 0.18 + pulse * 0.22;
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.arc(0, 0, hazard.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.rotate(time * 0.9 + hazard.phase);
      ctx.strokeStyle = `rgba(251, 113, 133, ${pulse})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -hazard.radius);
      ctx.lineTo(hazard.radius * 0.9, hazard.radius * 0.7);
      ctx.lineTo(-hazard.radius * 0.9, hazard.radius * 0.7);
      ctx.closePath();
      ctx.stroke();
      ctx.rotate(-time * 0.9 - hazard.phase);
      ctx.setLineDash([3, 5]);
      ctx.strokeStyle = `rgba(251, 113, 133, ${0.35 * pulse})`;
      ctx.beginPath();
      ctx.arc(0, 0, hazard.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#FB7185';
      ctx.font = '700 9px "Oswald", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('НЕСТАБИЛЬНО', 0, hazard.radius + 20);
      ctx.restore();
    }
  }

  // Server nodes: rotate squares, colour-coded by the effect they push into reality.
  if (net) {
    for (const node of net.nodes) {
      const color = node.hacked
        ? 'rgba(148, 163, 184, 0.5)'
        : node.kind === 'PURGE'
        ? '#F87171'
        : node.kind === 'BREACH'
        ? '#67E8F9'
        : node.kind === 'SENTRY'
        ? '#FB7185'
        : node.kind === 'GLITCH'
        ? '#F43F5E'
        : '#FBBF24';
      const glitching = (node.glitchTimer ?? 0) > 0;
      // Unstable nodes jitter and leave coloured ghosts, so the trap is readable.
      const jitterX = glitching ? Math.sin(time * 47 + node.pulse) * 5 : 0;
      const jitterY = glitching ? Math.cos(time * 39 + node.pulse) * 4 : 0;

      ctx.save();
      if (glitching) {
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = '#22D3EE';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(node.x - 18 + 9, node.y - 18, 36, 36);
        ctx.strokeStyle = '#F43F5E';
        ctx.strokeRect(node.x - 18 - 9, node.y - 18, 36, 36);
        ctx.globalAlpha = 1;
        ctx.setLineDash([5, 5]);
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(node.x, node.y, 30 + Math.sin(time * 12) * 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.translate(node.x + jitterX, node.y + jitterY);
      ctx.rotate(Math.PI / 4 + Math.sin(time * 0.8 + node.pulse) * 0.08);
      ctx.strokeStyle = glitching ? '#F87171' : 'rgba(248, 250, 252, 0.9)';
      ctx.lineWidth = glitching ? 2.6 : 2;
      ctx.strokeRect(-18, -18, 36, 36);
      ctx.fillStyle = color;
      ctx.globalAlpha = node.hacked ? 0.25 : glitching ? 0.55 : 0.85;
      ctx.fillRect(-10, -10, 20, 20);
      // Sentry nodes show a barrel that tracks the player.
      if (node.kind === 'SENTRY' && !node.hacked) {
        const aim = Math.atan2(player.y - node.y, player.x - node.x) - Math.PI / 4;
        ctx.rotate(aim);
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(8, -3, 20, 6);
      }
      ctx.restore();

      if (!node.hacked) {
        ctx.save();
        ctx.fillStyle = 'rgba(4, 6, 10, 0.75)';
        ctx.fillRect(node.x - 22, node.y - 34, 44, 4);
        ctx.fillStyle = glitching ? '#F43F5E' : color;
        ctx.fillRect(node.x - 22, node.y - 34, 44 * Math.max(0, node.hp / node.maxHp), 4);
        ctx.font = '700 9px "Oswald", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = glitching ? '#F87171' : color;
        ctx.fillText(glitching ? 'ГЛЮЧИТ' : node.kind, node.x, node.y + 40);
        ctx.restore();
      }
    }
  }

  // Net-side enemies: white wireframe humans/drones, red trojans, double-layer boss.
  for (const e of room.enemies) {
    if (e.hp <= 0) continue;
    const enemyLayer = e.layer ?? 'REAL';
    if (enemyLayer === 'REAL') continue;
    const isTrojan = enemyLayer === 'NET' && !e.isBoss;
    const role = e.netRole;
    const roleColor =
      role === 'PHANTOM'
        ? '#67E8F9'
        : role === 'MIMIC'
        ? '#FBBF24'
        : role === 'PACKET'
        ? '#F87171'
        : role === 'LEECH'
        ? '#A78BFA'
        : role === 'TRACE'
        ? '#FB7185'
        : null;
    const color = e.isBoss ? '#F8FAFC' : roleColor ?? (isTrojan ? '#F87171' : '#E2E8F0');

    for (const ai of e.afterimages) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, ai.life / 0.45)) * 0.5;
      ctx.strokeStyle = ai.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(ai.x, ai.y, e.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.aimAngle + Math.PI / 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = e.isBoss ? 2.6 : 1.8;
    ctx.shadowColor = roleColor ?? (isTrojan ? '#EF4444' : color);
    ctx.shadowBlur = roleColor || isTrojan ? 14 : 6;
    if (role === 'PHANTOM') {
      // Stacked ghost outlines: always slightly out of phase with itself.
      for (let g = 0; g < 3; g++) {
        ctx.save();
        ctx.globalAlpha = 0.9 - g * 0.28;
        ctx.translate(Math.sin(time * 6 + g) * (3 + g * 2), 0);
        ctx.beginPath();
        ctx.moveTo(0, -e.radius);
        ctx.lineTo(e.radius, e.radius);
        ctx.lineTo(0, e.radius * 0.4);
        ctx.lineTo(-e.radius, e.radius);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    } else if (role === 'MIMIC' && (e.netPhase ?? 0) < 1) {
      // Disguised as a harmless CACHE node until it reveals itself.
      ctx.save();
      ctx.rotate(Math.PI / 4);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(-18, -18, 36, 36);
      ctx.fillStyle = '#FBBF24';
      ctx.globalAlpha = 0.85;
      ctx.fillRect(-10, -10, 20, 20);
      ctx.restore();
    } else if (role === 'MIMIC') {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? e.radius + 4 : e.radius * 0.5;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    } else if (role === 'PACKET') {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * e.radius;
        const py = Math.sin(a) * e.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.3, 0, Math.PI * 2);
      ctx.stroke();
    } else if (role === 'LEECH') {
      ctx.beginPath();
      ctx.moveTo(0, -e.radius - 4);
      ctx.lineTo(e.radius, 0);
      ctx.lineTo(0, e.radius + 4);
      ctx.lineTo(-e.radius, 0);
      ctx.closePath();
      ctx.stroke();
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * e.radius, 0);
        ctx.quadraticCurveTo(side * (e.radius + 16), Math.sin(time * 5) * 8, side * (e.radius + 24), 10);
        ctx.stroke();
      }
    } else if (role === 'TRACE') {
      ctx.beginPath();
      ctx.moveTo(0, -e.radius - 7);
      ctx.lineTo(e.radius * 0.8, e.radius);
      ctx.lineTo(-e.radius * 0.8, e.radius);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -e.radius - 7);
      ctx.lineTo(0, e.radius);
      ctx.stroke();
    } else if (e.isBoss) {
      ctx.beginPath();
      ctx.moveTo(0, -e.radius - 10);
      ctx.lineTo(e.radius + 8, 0);
      ctx.lineTo(0, e.radius + 10);
      ctx.lineTo(-e.radius - 8, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2);
      ctx.stroke();
    } else if (isTrojan) {
      ctx.beginPath();
      ctx.moveTo(0, -e.radius);
      ctx.lineTo(e.radius, e.radius * 0.7);
      ctx.lineTo(-e.radius, e.radius * 0.7);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.35, 0, Math.PI * 2);
      ctx.stroke();
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * e.radius * 0.5, e.radius * 0.5);
        ctx.lineTo(s * (e.radius + 7), e.radius + 6);
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -e.radius - 6);
      ctx.lineTo(0, e.radius);
      ctx.stroke();
    }
    ctx.restore();

    if (!e.isBoss) {
      ctx.save();
      ctx.fillStyle = 'rgba(4, 6, 10, 0.7)';
      ctx.fillRect(e.x - 18, e.y - e.radius - 12, 36, 3);
      ctx.fillStyle = color;
      ctx.fillRect(e.x - 18, e.y - e.radius - 12, 36 * Math.max(0, e.hp / e.maxHp), 3);
      ctx.restore();
    }

    // Attack warnings exist only in the lit Reality pass; redraw them here so a
    // double-layer boss stays fair while Wolf is inside the Net.
    if (e.telegraphTimer > 0) {
      const charge = 1 - e.telegraphTimer / Math.max(0.01, e.telegraphDuration);
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 14 + charge * 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(
        e.x + Math.cos(e.telegraphAngle) * 260,
        e.y + Math.sin(e.telegraphAngle) * 260
      );
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  // Wolf: a white outline with a cyan aim ray, so the layer still reads as "you".
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.aimAngle);
  ctx.strokeStyle = '#F8FAFC';
  ctx.lineWidth = 2;
  ctx.shadowColor = player.chronoActive ? '#22D3EE' : '#F8FAFC';
  ctx.shadowBlur = 10;
  ctx.beginPath();
  ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(player.radius, 0);
  ctx.lineTo(player.radius + 12, -4);
  ctx.lineTo(player.radius + 12, 4);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(player.radius + 2, 0);
  ctx.lineTo(player.radius + 46, 0);
  ctx.strokeStyle = player.chronoActive ? 'rgba(34, 211, 238, 0.8)' : 'rgba(248, 250, 252, 0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  // Digital projectiles and sparks. Hostile fire is red so it cannot be mistaken
  // for Wolf's white rounds.
  ctx.save();
  ctx.lineWidth = 2;
  for (const b of state.projectiles) {
    ctx.strokeStyle = b.owner === 'enemy' ? '#F87171' : '#F8FAFC';
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const pt of state.particles) {
    const a = Math.max(0, Math.min(1, pt.life / Math.max(0.001, pt.maxLife)));
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color === '#EF4444' ? '#F87171' : '#F8FAFC';
    ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
  }
  ctx.restore();

  // Layer watermark in the room corner.
  ctx.save();
  ctx.font = '700 12px "Oswald", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(248, 250, 252, 0.35)';
  ctx.fillText('СЕТЬ · AR-СЛОЙ', WALL_THICKNESS + 12, WALL_THICKNESS + 26);
  if (guardsAlive) {
    ctx.font = '700 10px "Oswald", sans-serif';
    ctx.fillStyle = 'rgba(251, 191, 36, 0.75)';
    ctx.fillText('ВЫХОД ЗАБЛОКИРОВАН: ОХРАНА', WALL_THICKNESS + 12, WALL_THICKNESS + 42);
  }
  ctx.restore();
}

/**
 * Screen-space wipes that turn the hard room/layer cut into a deliberate move:
 * a directional curtain for doorways, a data glitch for the AR flip, an iris
 * for the sector descent and a boot sweep when a run starts.
 */
export function drawSceneTransition(
  ctx: CanvasRenderingContext2D,
  state: RenderContextState,
  cw: number,
  ch: number
) {
  const tr = state.transition;
  if (!tr || tr.duration <= 0 || tr.timer <= 0) return;

  const p = Math.max(0, Math.min(1, 1 - tr.timer / tr.duration));
  const accent = tr.color || (tr.toLayer === 'NET' ? '#F8FAFC' : '#22D3EE');
  const easeOut = (v: number) => 1 - Math.pow(1 - v, 3);
  const easeIn = (v: number) => v * v * v;

  ctx.save();

  if (tr.kind === 'ROOM') {
    // The curtain hangs on the side Wolf just came from and peels away,
    // so the new room is uncovered in the direction of travel.
    const ease = 1 - Math.pow(1 - p, 2.4);
    const dir = tr.dir ?? 'N';
    // Direction the new scene is uncovered in.
    const revealX = dir === 'E' ? 1 : dir === 'W' ? -1 : 0;
    const revealY = dir === 'N' ? -1 : dir === 'S' ? 1 : 0;
    const vertical = revealY !== 0;
    const extent = vertical ? ch : cw;
    const cover = (1 - ease) * extent * 1.08;
    // The curtain hangs on the side Wolf came from.
    const edge = vertical
      ? revealY < 0
        ? ch - cover
        : cover
      : revealX > 0
      ? cover
      : cw - cover;

    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#08090D';
    if (vertical) {
      ctx.fillRect(0, revealY < 0 ? edge : 0, cw, cover);
    } else {
      ctx.fillRect(revealX > 0 ? 0 : edge, 0, cover, ch);
    }

    // Soft leading edge instead of a hard cut.
    ctx.globalAlpha = 1;
    const feather = 110;
    const grad = vertical
      ? ctx.createLinearGradient(0, edge, 0, edge + revealY * feather)
      : ctx.createLinearGradient(edge, 0, edge + revealX * feather, 0);
    grad.addColorStop(0, 'rgba(8, 9, 13, 0.8)');
    grad.addColorStop(1, 'rgba(8, 9, 13, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(
      vertical ? 0 : revealX > 0 ? edge : edge - feather,
      vertical ? (revealY < 0 ? edge - feather : edge) : 0,
      vertical ? cw : feather,
      vertical ? feather : ch
    );

    // Speed streaks inside the curtain, parallel to the walk.
    ctx.globalAlpha = 0.16 * (1 - ease);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.2;
    const lanes = 14;
    for (let i = 0; i < lanes; i++) {
      const seed = Math.abs(Math.sin(i * 7.13 + state.time * 3.1));
      const across = ((i + 0.5) / lanes) * (vertical ? cw : ch) + (seed - 0.5) * 18;
      const len = 50 + seed * 190;
      const start = vertical ? edge - revealY * 4 : edge - revealX * 4;
      const end = vertical ? start - revealY * len : start - revealX * len;
      ctx.beginPath();
      if (vertical) {
        ctx.moveTo(across, start);
        ctx.lineTo(across, end);
      } else {
        ctx.moveTo(start, across);
        ctx.lineTo(end, across);
      }
      ctx.stroke();
    }

    // Glowing rim that sweeps across the room.
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    if (vertical) {
      ctx.moveTo(0, edge);
      ctx.lineTo(cw, edge);
    } else {
      ctx.moveTo(edge, 0);
      ctx.lineTo(edge, ch);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else if (tr.kind === 'LAYER') {
    const t = state.time;
    const fade = Math.pow(1 - p, 1.35);
    const flash = Math.max(0, 1 - Math.abs(p - 0.16) / 0.24);

    if (flash > 0) {
      ctx.globalAlpha = 0.42 * flash;
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, cw, ch);
    }

    // Thin data bands tear away while the layer dissolves: the scene stays
    // readable underneath instead of turning into a grey haze.
    const bands = 22;
    const bandH = ch / bands;
    for (let i = 0; i < bands; i++) {
      const seed = Math.sin(t * 11.3 + i * 2.17);
      if (Math.abs(seed) < 0.22) continue;
      const dy = seed * 26 * fade;
      ctx.globalAlpha = (0.16 + Math.abs(seed) * 0.42) * fade;
      ctx.fillStyle = i % 3 === 0 ? accent : '#22D3EE';
      ctx.fillRect(0, i * bandH + dy, cw, Math.max(1, bandH * (0.1 + Math.abs(seed) * 0.22)));
    }

    // Sparse glyph blocks travelling sideways with the swap.
    for (let i = 0; i < 26; i++) {
      const seedX = Math.sin(t * 5.3 + i * 8.1);
      const seedY = Math.cos(t * 3.9 + i * 4.3);
      ctx.globalAlpha = (0.18 + Math.abs(seedX) * 0.35) * fade;
      ctx.fillStyle = i % 4 === 0 ? '#F8FAFC' : accent;
      ctx.fillRect(
        (seedX * 0.5 + 0.5) * cw,
        (seedY * 0.5 + 0.5) * ch,
        12 + Math.abs(seedX) * 46,
        2 + (i % 3)
      );
    }

    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const seed = Math.sin(t * 6.1 + i * 4.7);
      const y = (seed * 0.5 + 0.5) * ch;
      ctx.globalAlpha = 0.5 * fade;
      ctx.strokeStyle = i % 2 === 0 ? '#F8FAFC' : accent;
      ctx.beginPath();
      ctx.moveTo((Math.sin(t * 9 + i) * 0.12 + 0.06) * cw, y);
      ctx.lineTo(cw, y);
      ctx.stroke();
    }

    const ring = Math.min(1, p * 1.8);
    ctx.globalAlpha = 0.34 * (1 - ring);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2 + (1 - ring) * 4;
    ctx.beginPath();
    ctx.arc(cw / 2, ch / 2, ring * Math.hypot(cw, ch) * 0.55, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.14 * fade;
    ctx.fillStyle = accent;
    for (let y = 0; y < ch; y += 6) ctx.fillRect(0, y, cw, 1);
  } else if (tr.kind === 'SECTOR') {
    const open = p < 0.5 ? 1 - easeIn(p * 2) : easeOut((p - 0.5) * 2);
    const maxR = Math.hypot(cw, ch) * 0.62;
    const r = open * maxR;

    const grad = ctx.createRadialGradient(
      cw / 2,
      ch / 2,
      Math.max(0.01, r * 0.86),
      cw / 2,
      ch / 2,
      Math.max(r * 1.04, r + 1)
    );
    grad.addColorStop(0, 'rgba(5, 6, 10, 0)');
    grad.addColorStop(1, 'rgba(5, 6, 10, 1)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);

    // Descent streaks read as falling down the shaft between sectors.
    ctx.globalAlpha = Math.sin(Math.min(1, p) * Math.PI) * 0.32;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 22; i++) {
      const x = (i * 97.3) % cw;
      const len = 40 + (i % 7) * 26;
      const y = ((state.time * (240 + (i % 5) * 90) + i * 53) % (ch + len)) - len;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + len);
      ctx.stroke();
    }

    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.arc(cw / 2, ch / 2, Math.max(1, r), 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  } else {
    const fade = Math.pow(1 - p, 1.6);
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#05060A';
    ctx.fillRect(0, 0, cw, ch);

    const y = easeOut(p) * ch * 1.15;
    ctx.globalAlpha = Math.min(1, fade + 0.15);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(cw, y);
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.globalAlpha = 0.18 * fade;
    ctx.fillStyle = accent;
    for (let i = 0; i < 9; i++) {
      const seed = Math.sin(i * 5.7 + state.time * 2.3);
      const gy = (seed * 0.5 + 0.5) * ch;
      ctx.fillRect(
        (Math.sin(i * 3.1) * 0.5 + 0.5) * cw * 0.7,
        gy,
        cw * (0.08 + Math.abs(seed) * 0.35),
        1 + (i % 3)
      );
    }
  }

  ctx.restore();
}

export function renderGameCanvas(ctx: CanvasRenderingContext2D, state: RenderContextState) {
  const { room, sector, player, time } = state;
  const cw = ctx.canvas.width || ROOM_W;
  const ch = ctx.canvas.height || ROOM_H;
  const camTf = computeCameraTransform(cw, ch, state.cameraMode, state.camera);
  const lowQuality = state.graphics.quality === 'LOW';
  // Weakest-phone preset: skip every decorative pass outright.
  const potato = state.graphics.ultraLowSpec === true;

  // Dark noir outer backdrop outside the room borders
  ctx.fillStyle = '#0D0E12';
  ctx.fillRect(0, 0, cw, ch);

  // World-space camera transform
  ctx.save();
  ctx.translate(cw / 2 + state.shakeX, ch / 2 + state.shakeY);
  ctx.scale(camTf.scale, camTf.scale);
  ctx.translate(-camTf.camX, -camTf.camY);

  if (state.layer === 'NET') {
    drawNetScene(ctx, state);
  } else {
  drawFloorAndWalls(
    ctx,
    room,
    state.lockedDoors ?? {},
    sector,
    time,
    player.chronoActive,
    player.hp / Math.max(1, player.maxHp),
    room.enemies.length > 0,
    state.blockedDoors ?? {}
  );

  if (!lowQuality && !potato) drawAmbientFx(ctx, room, sector, time);
  if (!state.simpleLighting && !lowQuality && !potato) {
    drawStaticLightGlow(ctx, room, sector, time);
  }

  for (const o of room.obstacles) {
    drawObstacle(ctx, o);
  }

  drawTrapHazards(ctx, room, time);
  drawFloorTraps(ctx, room, time);

  for (const p of room.pickups) {
    drawPickup(ctx, p, time, state.hoveredPickup?.id === p.id);
  }

  drawGrenades(ctx, room.grenades);

  for (const g of state.afterimages) {
    drawWolfCharacter(
      ctx,
      g.x,
      g.y,
      g.aimAngle,
      player,
      time,
      (g.life / g.maxLife) * 0.42,
      g.color,
      state.look
    );
  }

  for (const e of room.enemies) {
    if ((e.layer ?? 'REAL') === 'NET') continue;
    drawEnemy(ctx, e, player, time);
  }

  if (player.invulnTimer <= 0 || Math.floor(time * 24) % 2 === 0) {
    drawWolfCharacter(ctx, player.x, player.y, player.aimAngle, player, time, 1, undefined, state.look);
  }

  for (const ghost of state.remoteWolves ?? []) {
    drawRemoteWolf(ctx, ghost, time);
  }

  drawProjectiles(ctx, state.projectiles);

  for (const pt of state.particles) {
    const a = Math.max(0, Math.min(1, pt.life / Math.max(0.001, pt.maxLife)));
    ctx.save();
    ctx.globalAlpha = a;
    if (pt.shape === 'RING') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 3 * a;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(1, pt.size * (1.2 - a * 0.7)), 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.shape === 'SPARK') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x - pt.vx * 0.025, pt.y - pt.vy * 0.025);
      ctx.stroke();
    } else {
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(0.5, pt.size * a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (state.simpleLighting || lowQuality) drawSimpleLighting(ctx, state);
  else drawLightingPass(ctx, state);
  }

  if (state.showDamageNumbers) {
    for (const ft of state.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = `700 ${Math.round(14 * ft.scale)}px "Oswald", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = INK;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  // Cyberdeck Tactical Breach Overlay in world-space
  if (state.cyberdeckOpen) {
    ctx.save();
    ctx.fillStyle = 'rgba(8, 28, 36, 0.32)';
    ctx.fillRect(0, 0, ROOM_W, ROOM_H);

    const q = QUICKHACKS[state.selectedQuickhack];
    const tx = q.targetType === 'SELF' ? player.x : state.mouseX;
    const ty = q.targetType === 'SELF' ? player.y : state.mouseY;

    ctx.strokeStyle = q.color;
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(tx, ty, q.aoeRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    for (const e of room.enemies) {
      const eLayer = e.layer ?? 'REAL';
      if (eLayer !== 'BOTH' && eLayer !== state.layer) continue;
      const dist = Math.hypot(e.x - tx, e.y - ty);
      if (dist <= q.aoeRadius + e.radius) {
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2;
        ctx.strokeRect(e.x - e.radius - 6, e.y - e.radius - 6, (e.radius + 6) * 2, (e.radius + 6) * 2);
      }
    }
    ctx.restore();
  }

  // Outdoor Street Sectors (1-3): Fast Atmospheric Cyberpunk Acid Rain
  if (state.layer !== 'NET' && sector <= 3) {
    ctx.save();
    const rainCount = 140;
    const angle = 1.34; // ~77 degrees slanted rain
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const streakLen = 32;

    for (let r = 0; r < rainCount; r++) {
      const speed = 1200 + (r % 7) * 90;
      const baseX = ((r * 157.3) % (ROOM_W + 240)) - 120;
      const baseY = ((r * 241.1) % (ROOM_H + 240)) - 120;
      const progress = (time * (speed / 850) + r * 0.055) % 1;
      const curX = baseX + cosA * (progress * 850);
      const curY = baseY + sinA * (progress * 850);
      const x = ((curX % (ROOM_W + 120)) + ROOM_W + 120) % (ROOM_W + 120) - 60;
      const y = ((curY % (ROOM_H + 120)) + ROOM_H + 120) % (ROOM_H + 120) - 60;

      const isCyanGleam = r % 5 === 0;
      ctx.strokeStyle = isCyanGleam ? 'rgba(56, 189, 248, 0.45)' : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = isCyanGleam ? 1.5 : 1.1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - cosA * streakLen, y - sinA * streakLen);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Hand-drawn Crosshair in world-space (matches aiming and camera zoom/pan accurately)
  ctx.save();
  ctx.translate(state.mouseX, state.mouseY);
  const crossColor = state.cyberdeckOpen
    ? QUICKHACKS[state.selectedQuickhack].color
    : player.chronoActive
    ? '#22D3EE'
    : player.jamTimer > 0
    ? '#EF4444'
    : '#F59E0B';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = crossColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.moveTo(-16, 0);
  ctx.lineTo(-6, 0);
  ctx.moveTo(6, 0);
  ctx.lineTo(16, 0);
  ctx.moveTo(0, -16);
  ctx.lineTo(0, -6);
  ctx.moveTo(0, 6);
  ctx.lineTo(0, 16);
  ctx.stroke();
  ctx.restore();

  // Custom-level playtest overlays: trigger zones and spawner radii.
  if (state.customTriggers && state.customTriggers.length) {
    ctx.save();
    for (const tr of state.customTriggers) {
      ctx.strokeStyle = tr.fired ? 'rgba(148,163,184,0.35)' : 'rgba(236,72,153,0.8)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(tr.x - tr.w / 2, tr.y - tr.h / 2, tr.w, tr.h);
      ctx.setLineDash([]);
      ctx.fillStyle = tr.fired ? 'rgba(148,163,184,0.15)' : 'rgba(236,72,153,0.12)';
      ctx.fillRect(tr.x - tr.w / 2, tr.y - tr.h / 2, tr.w, tr.h);
    }
    ctx.restore();
  }
  if (state.customSpawners && state.customSpawners.length) {
    ctx.save();
    ctx.strokeStyle = 'rgba(239,68,68,0.75)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    for (const sp of state.customSpawners) {
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 48, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  ctx.restore();

  // Screen-space atmospheric effects (Enemy Slow, Enemy Optic Jam)
  if (state.enemySlowPercent > 0) {
    ctx.save();
    const grad = ctx.createRadialGradient(cw / 2, ch / 2, ch * 0.34, cw / 2, ch / 2, cw * 0.66);
    grad.addColorStop(0, 'rgba(168, 85, 247, 0)');
    grad.addColorStop(1, 'rgba(126, 34, 206, 0.32)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);
    ctx.restore();
  }

  if (player.jamTimer > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.08)';
    for (let y = ((Math.floor(time * 120) % 14)); y < ch; y += 14) {
      ctx.fillRect(0, y, cw, 2);
    }
    ctx.restore();
  }

  if (state.graphics.effects && !lowQuality) drawScreenFx(ctx, state, cw, ch);
  drawChronoOverlay(ctx, state, cw, ch);

  // Cyberpsychosis: the body fights the deck. Deterministic tearing so it reads
  // as interference rather than a broken frame.
  const psych = state.psychosis ?? 0;
  if (psych > 0) {
    const t = state.time;
    ctx.save();
    const bars = 4 + Math.floor(psych * 12);
    for (let i = 0; i < bars; i++) {
      const seed = Math.sin(t * (6.5 + i * 0.9) + i * 3.7);
      if (seed < 0.1) continue;
      const y = (Math.sin(t * (1.4 + i * 0.27) + i) * 0.5 + 0.5) * ch;
      const h = 1.5 + Math.abs(seed) * 9 * psych;
      ctx.globalAlpha = 0.05 + psych * 0.16;
      ctx.fillStyle = i % 2 === 0 ? '#F43F5E' : '#22D3EE';
      ctx.fillRect(
        (Math.sin(t * 7 + i * 2) * 0.5 + 0.5) * cw * 0.45,
        y,
        cw * (0.28 + Math.abs(seed) * 0.65),
        h
      );
    }
    ctx.globalAlpha = 0.16 * psych;
    const vignette = ctx.createRadialGradient(
      cw / 2,
      ch / 2,
      Math.min(cw, ch) * 0.26,
      cw / 2,
      ch / 2,
      Math.max(cw, ch) * 0.62
    );
    vignette.addColorStop(0, 'rgba(244, 63, 94, 0)');
    vignette.addColorStop(1, 'rgba(244, 63, 94, 0.95)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, cw, ch);

    ctx.globalAlpha = 0.5;
    for (let i = 0; i < Math.floor(psych * 24); i++) {
      const seedX = Math.sin(i * 12.9 + t * 9.1);
      const seedY = Math.cos(i * 7.7 + t * 5.3);
      const x = (seedX * 0.5 + 0.5) * cw;
      const y = (seedY * 0.5 + 0.5) * ch;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(34, 211, 238, 0.4)' : 'rgba(248, 250, 252, 0.22)';
      ctx.fillRect(x, y, 2 + psych * 18, 1 + psych * 3);
    }

    ctx.globalAlpha = 0.55 + 0.35 * Math.abs(Math.sin(t * 5));
    ctx.font = '700 11px "Oswald", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#F43F5E';
    ctx.fillText(`КИБЕРПСИХОЗ ${Math.round(psych * 100)}%`, cw - 18, ch - 16);
    ctx.restore();
  }

  drawSceneTransition(ctx, state, cw, ch);
}

/** Draws the customized Wolf into a small standalone canvas (customization screen). */
export function drawCharacterPreview(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  look: CharacterLook,
  time: number
) {
  const scale = Math.min(width, height) / 105;
  const bob = Math.sin(time * 1.7) * 2;
  ctx.save();
  ctx.translate(width / 2, height / 2 + bob);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(10, 11, 14, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 17, 26, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Stand-in player: only the fields drawWolfCharacter reads are populated.
  const stub = {
    x: 0,
    y: 0,
    radius: 14,
    aimAngle: -0.4,
    hp: 6,
    maxHp: 6,
    shield: 0,
    weapon: 'REVOLVER',
    implants: [],
    quickhacks: [],
    combo: 0,
    walkCycle: time * 0.4,
    recoilOffset: 0,
    chronoActive: false,
    reflectTimer: 0,
    jamTimer: 0,
    ramLockTimer: 0,
    servoLockTimer: 0,
    hurtFlash: 0,
    droneAngle: 0,
    invulnTimer: 0,
  } as unknown as PlayerState;

  drawWolfCharacter(ctx, 0, 0, -0.4, stub, time, 1, undefined, look);
  ctx.restore();
}
