import type { EnemyType, Obstacle } from './types';

/**
 * Tactical personality per enemy archetype. These values are deliberately
 * different so each enemy reacts in its own way instead of sharing one brain:
 * - flank: how strongly the unit curves around Wolf instead of charging straight
 * - dodge: chance to sidestep an incoming player bullet when off cooldown
 * - retreatHp: below this HP fraction the unit breaks off to gain distance
 * - suppressWithoutLos: holds fire when a wall/pillar blocks the shot
 * - lead: how far ahead of Wolf's velocity the unit predicts its aim
 */
export interface EnemyAiProfile {
  flank: number;
  dodge: number;
  retreatHp: number;
  suppressWithoutLos: boolean;
  lead: number;
}

export const ENEMY_AI_PROFILES: Record<EnemyType, EnemyAiProfile> = {
  PATROL: { flank: 0.35, dodge: 0.18, retreatHp: 0.3, suppressWithoutLos: true, lead: 0.1 },
  SHIELD: { flank: 0.15, dodge: 0.08, retreatHp: 0.2, suppressWithoutLos: true, lead: 0.05 },
  BREACHER: { flank: 0.8, dodge: 0.15, retreatHp: 0, suppressWithoutLos: true, lead: 0.08 },
  SNIPER: { flank: 0.1, dodge: 0.65, retreatHp: 0.3, suppressWithoutLos: true, lead: 0.25 },
  DRONE: { flank: 0.55, dodge: 0.55, retreatHp: 0.15, suppressWithoutLos: true, lead: 0.18 },
  TECH: { flank: 0.2, dodge: 0.35, retreatHp: 0.35, suppressWithoutLos: true, lead: 0.15 },
  CYBER_HOUND: { flank: 0.9, dodge: 0.45, retreatHp: 0, suppressWithoutLos: true, lead: 0.22 },
  FLAMER: { flank: 0.7, dodge: 0.1, retreatHp: 0, suppressWithoutLos: true, lead: 0.05 },
  CHRONO_AGENT: { flank: 0.6, dodge: 0.7, retreatHp: 0.25, suppressWithoutLos: true, lead: 0.2 },
  EXO_ENFORCER: { flank: 0.45, dodge: 0.05, retreatHp: 0, suppressWithoutLos: true, lead: 0.05 },
  WOLF_HUNTER: { flank: 0.6, dodge: 0.55, retreatHp: 0.2, suppressWithoutLos: true, lead: 0.22 },
  WOLF_SAMURAI: { flank: 0.85, dodge: 0.65, retreatHp: 0, suppressWithoutLos: true, lead: 0.25 },
  RIOT_MEDIC: { flank: 0.3, dodge: 0.4, retreatHp: 0.45, suppressWithoutLos: true, lead: 0.12 },
  AEGIS_MEDIC: { flank: 0.25, dodge: 0.45, retreatHp: 0.5, suppressWithoutLos: true, lead: 0.12 },
  SWARM_DRONE: { flank: 0.85, dodge: 0.7, retreatHp: 0.1, suppressWithoutLos: true, lead: 0.2 },
  PHANTOM_SNIPER: { flank: 0.05, dodge: 0.75, retreatHp: 0.25, suppressWithoutLos: true, lead: 0.3 },
  GUARD_SWARM: { flank: 0.7, dodge: 0.35, retreatHp: 0.2, suppressWithoutLos: true, lead: 0.2 },
  SWARM_MITE: { flank: 0.9, dodge: 0.5, retreatHp: 0, suppressWithoutLos: true, lead: 0.12 },
  HEAVY_GUNNER: { flank: 0.15, dodge: 0.12, retreatHp: 0.2, suppressWithoutLos: true, lead: 0.15 },
  // Service zone: no common guards. Each unit follows its own plant protocol.
  FURNACE_CREW: { flank: 0.25, dodge: 0.05, retreatHp: 0, suppressWithoutLos: false, lead: 0.04 },
  BOILER_BRUTE: { flank: 0, dodge: 0, retreatHp: 0, suppressWithoutLos: false, lead: 0.1 },
  PIPE_STALKER: { flank: 0.95, dodge: 0.5, retreatHp: 0.2, suppressWithoutLos: true, lead: 0.2 },
  SPARK_SWARM: { flank: 0.9, dodge: 0.3, retreatHp: 0, suppressWithoutLos: false, lead: 0.15 },
  FORGE_SENTRY: { flank: 0, dodge: 0, retreatHp: 0, suppressWithoutLos: false, lead: 0.05 },
  BOSS_MECH: { flank: 0.2, dodge: 0, retreatHp: 0, suppressWithoutLos: false, lead: 0.15 },
  BOSS_COMMISSAR: { flank: 0.2, dodge: 0, retreatHp: 0, suppressWithoutLos: false, lead: 0.15 },
  BOSS_WARDEN: { flank: 0.2, dodge: 0, retreatHp: 0, suppressWithoutLos: false, lead: 0.15 },
  BOSS_NETRUNNER: { flank: 0.2, dodge: 0, retreatHp: 0, suppressWithoutLos: false, lead: 0.15 },
  BOSS_OVERLORD: { flank: 0.2, dodge: 0, retreatHp: 0, suppressWithoutLos: false, lead: 0.15 },
};

/** Slab test for a segment (shot/trace) against an axis-aligned rectangle. */
export function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;
  const axes: Array<[number, number, number]> = [
    [x1, dx, rw],
    [y1, dy, rh],
  ];
  const origin = [rx, ry];

  for (let i = 0; i < 2; i++) {
    const [start, delta, size] = axes[i];
    const min = origin[i];
    const max = min + size;
    if (Math.abs(delta) < 0.00001) {
      if (start < min || start > max) return false;
      continue;
    }
    let a = (min - start) / delta;
    let b = (max - start) / delta;
    if (a > b) [a, b] = [b, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, b);
    if (t0 > t1) return false;
  }
  return true;
}

/** True when nothing solid blocks the segment between two points. */
export function hasLineOfSight(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  obstacles: Obstacle[],
  padding = 3
): boolean {
  for (const o of obstacles) {
    if (
      segmentIntersectsRect(
        ax,
        ay,
        bx,
        by,
        o.x - padding,
        o.y - padding,
        o.w + padding * 2,
        o.h + padding * 2
      )
    ) {
      return false;
    }
  }
  return true;
}

/** Aim at where the target will be after roughly `lead` seconds of travel. */
export function leadTarget(
  targetX: number,
  targetY: number,
  targetVx: number,
  targetVy: number,
  lead: number
): { x: number; y: number } {
  const clamped = Math.max(0, Math.min(0.45, lead));
  return { x: targetX + targetVx * clamped, y: targetY + targetVy * clamped };
}
