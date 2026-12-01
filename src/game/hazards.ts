import { LaserHazard } from './types';

/** A laser is live for `live` seconds out of every `period`, offset per beam. */
export function isLaserLive(laser: LaserHazard, time: number): boolean {
  const period = Math.max(0.4, laser.period);
  const t = (((time + laser.offset) % period) + period) % period;
  return t < Math.max(0.15, Math.min(laser.live, period - 0.15));
}

/** 0..1 charge of the current cycle, for drawing the warning glow. */
export function laserCycleRatio(laser: LaserHazard, time: number): number {
  const period = Math.max(0.4, laser.period);
  const t = (((time + laser.offset) % period) + period) % period;
  return t / period;
}

export function distanceToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 0.0001) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}

/** True when the live beam would touch a body of the given radius. */
export function laserHits(
  laser: LaserHazard,
  time: number,
  px: number,
  py: number,
  radius: number
): boolean {
  if (!isLaserLive(laser, time)) return false;
  return distanceToSegment(px, py, laser.x1, laser.y1, laser.x2, laser.y2) <= radius + 5;
}
