/** Shared shapes for both raid transports: the cloud room and the local relay. */

import type { CharacterLook } from './customization';

export interface LanPlayer {
  id: string;
  name: string;
  color: string;
  /** Wolf skin picked in the customization screen, so others see it too. */
  look?: CharacterLook;
  x: number;
  y: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  floor: number;
  kills: number;
}

export interface LanRoom {
  code: string;
  hostId: string;
  /** Shared raid floor: the host owns it, everyone else syncs to it. */
  floor: number;
  started: boolean;
  endless: boolean;
  players: LanPlayer[];
}

export interface LanSession {
  code: string;
  selfId: string;
  hostId: string;
  name: string;
  color: string;
}

export interface LanInfo {
  device: string;
  port: number;
  addresses: string[];
}

export const LAN_COLORS = [
  '#22D3EE',
  '#F472B6',
  '#FACC15',
  '#34D399',
  '#A78BFA',
  '#FB923C',
  '#60A5FA',
  '#F87171',
];
