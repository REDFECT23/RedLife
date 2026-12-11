export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'CYBERDECK_OVERLAY'
  | 'VICTORY'
  | 'GAME_OVER';

export type Direction = 'N' | 'S' | 'E' | 'W';

export type KeyColorId = 'CRIMSON' | 'AZURE' | 'VERDANT' | 'VIOLET' | 'AMBER';

export type WorldLayer = 'REAL' | 'NET';

/** Cosmetic wipes that hide the hard cut when the scene changes. */
export type SceneTransitionKind = 'ROOM' | 'LAYER' | 'SECTOR' | 'START';

export interface SceneTransitionState {
  kind: SceneTransitionKind;
  /** Seconds left on the wipe. */
  timer: number;
  duration: number;
  /** Which doorway Wolf walked through, if any. */
  dir: Direction | null;
  /** Accent colour of the destination scene. */
  color: string;
  /** Layer Wolf travels into; drives the palette. */
  toLayer: WorldLayer;
}

export type RoomType =
  | 'START'
  | 'COMBAT'
  | 'IMPLANT_LAB'
  | 'SHOP'
  | 'VAULT'
  | 'BIO_TERMINAL'
  | 'BOSS'
  /** No enemies: a maze of lasers and mines around hackable safes. */
  | 'TRAP';

export type GraphicsQuality = 'LOW' | 'MEDIUM' | 'HIGH';

/** Security laser between two emitters; it pulses on a fixed cycle. */
export interface LaserHazard {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Seconds for a full on/off cycle. */
  period: number;
  /** Seconds the beam stays live inside that cycle. */
  live: number;
  /** Seconds of phase offset so neighbouring beams do not blink in sync. */
  offset: number;
  damage: number;
}

/** Proximity mine: arms when Wolf steps into the trigger radius, then blows. */
export interface MineHazard {
  id: number;
  x: number;
  y: number;
  triggerRadius: number;
  blastRadius: number;
  /** -1 idle, otherwise seconds left on the fuse. */
  fuse: number;
  damage: number;
  spent: boolean;
}

/** Timed area trap on heated and lab floors: it cycles between safe and lethal. */
export type FloorTrapKind = 'FLAME' | 'TESLA' | 'ACID' | 'CRYO' | 'CRUSHER';

export interface FloorTrap {
  id: number;
  kind: FloorTrapKind;
  x: number;
  y: number;
  radius: number;
  /** Seconds for a full safe/lethal cycle. */
  period: number;
  /** Seconds the trap is lethal inside that cycle. */
  live: number;
  /** Phase offset so neighbouring traps do not fire together. */
  offset: number;
  damage: number;
}

/** Dark floor hatch: stepping on it wakes a hidden swarm after one second. */
export interface FloorHatch {
  id: number;
  x: number;
  y: number;
  /** Visual/step-trigger radius. */
  radius: number;
  /** -1 idle, otherwise seconds until the swarm bursts out. */
  timer: number;
  spent: boolean;
}

/** Wall safe in an empty room. Standing next to it fills the hack bar. */
export interface SafeEntity {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  /** 0..1 break-in progress. */
  progress: number;
  opened: boolean;
  loot: Pickup[];
}

export type WeaponId =
  | 'REVOLVER'
  | 'SMG'
  | 'SHOTGUN'
  | 'PLASMA_RIFLE'
  | 'RAILGUN'
  | 'BURST_RIFLE'
  | 'NEON_KATANA'
  | 'GRAVITY_MAUL'
  | 'PLASMA_SCYTHE'
  | 'ARC_WHIP'
  | 'PRISM_LANCE'
  | 'TESLA_COIL'
  | 'HELLFIRE_CANNON'
  | 'SPORE_SPITTER'
  | 'SEEKER_HORNETS'
  | 'NEON_GLAIVE'
  | 'VOIDFANG_GAUNTLET'
  | 'SCRAP_PISTOL'
  | 'JUNK_SHOTGUN'
  | 'SPLIT_FANG'
  | 'FROST_LANCE'
  | 'NANO_SWARM'
  | 'GRAV_HARPOON'
  | 'GLASS_CANNON'
  | 'SEISMO_CANNON'
  | 'SPARK_KNUCKLES'
  | 'LEECH_BLADE'
  | 'BOOMERANG_CUTTER'
  | 'CLUSTER_MORTAR'
  | 'VOID_RICOCHET'
  | 'GRAV_LAUNCHER'
  | 'PHASE_NEEDLE'
  | 'CHAIN_LIGHTNING'
  | 'SNAKE_DRIVER'
  | 'HYPER_RAM'
  | 'ORBITAL_TESLA'
  | 'GRAV_SLINGSHOT'
  | 'HEX_REPEATER'
  | 'PHASE_BOOMERANG'
  | 'RING_BLASTER'
  | 'SPIRAL_REPEATER'
  | 'BURST_CARBINE'
  | 'NAIL_STORM'
  | 'HEAVY_BOLTER'
  | 'ION_TORPEDO'
  | 'FAN_ARRAY'
  | 'MIRROR_TWIN'
  | 'TRI_VOLLEY'
  | 'SEEKER_FAN'
  | 'GRAVITY_RING';

/** How a melee weapon finishes the enemies it reaches. */
export type MeleeKillStyle =
  | 'CUT'
  | 'CRUSH'
  | 'HARVEST'
  | 'CHAIN'
  | 'ECHO'
  | 'VAPOR'
  | 'PULSE'
  | 'LEECH';

/** Built-in round quirks of a ranged weapon, on top of implant bonuses. */
export interface WeaponTraits {
  piercing?: boolean;
  /** Extra wall / guard bounces baked into every round. */
  bounces?: number;
  homing?: boolean;
  cryo?: boolean;
  toxic?: boolean;
  /** 0..1 chance that each round detonates on impact. */
  explosiveChance?: number;
  /** HP restored per enemy hit. */
  healOnHit?: number;
  /** Deck RAM restored per enemy hit. */
  ramOnHit?: number;
  /** Seconds the hit target is frozen in place. */
  slowOnHit?: number;
  /** The round flies out, turns around and cuts the way back. */
  boomerang?: boolean;
  /** Lobbed round: gravity bends the arc over cover. */
  lobbed?: boolean;
  /** Shards spawned when the round lands. */
  splitOnHit?: number;
  /** Pull radius of a gravity round. */
  gravityOnHit?: number;
  /** Round slithers side to side: sideways force of the sine wave. */
  weave?: number;
  /** Round starts slow and keeps accelerating for its whole flight. */
  accelerating?: boolean;
  /** Fires one ring of rounds evenly around Wolf instead of forward. */
  radial?: boolean;
  /** Radians the barrel rotates every shot: the burst writes a spiral. */
  spiral?: number;
  /** Rounds per trigger pull, fired in quick succession. */
  burst?: number;
  /** Radians between neighbouring pellets: a deterministic fan, not random spread. */
  fan?: number;
  /** Also fires a mirrored volley straight behind Wolf. */
  mirror?: boolean;
}

/** Random modifier rolled once per endless sector. */
export type SectorMutationId =
  | 'CORE_OVERCLOCK'
  | 'BLACK_ICE'
  | 'NEON_FRENZY'
  | 'GHOST_PROTOCOL'
  | 'SCRAP_STORM'
  | 'LASER_GRID'
  | 'SINGULARITY'
  | 'BLOOD_PROTOCOL'
  | 'CYBER_PSYCHOSIS';

export interface SectorMutationDef {
  id: SectorMutationId;
  name: string;
  subtitle: string;
  color: string;
  /** Short badges under the HUD title. */
  chips: string[];
  enemyHpMult?: number;
  enemySpeedMult?: number;
  enemyFireRateMult?: number;
  /** Fraction of max HP granted as a regenerating energy shield. */
  enemyShieldFraction?: number;
  lootMult?: number;
  /** Extra hazards seeded into combat rooms. */
  hazard?: 'MINES' | 'LASERS';
  /** Extra reinforcement squads every combat / boss room can call in. */
  reinforcementBonus?: number;
  /** Extra guards called by every boss phase change. */
  bossAddBonus?: number;
}

/** Five sockets on every gun; parts snap in and repaint the weapon. */
export type WeaponPartSlot = 'BARREL' | 'MAG' | 'OPTIC' | 'GRIP' | 'CORE';

export type WeaponPartId =
  | 'barrel_long'
  | 'barrel_suppressor'
  | 'barrel_vented'
  | 'barrel_hologram'
  | 'mag_drum'
  | 'mag_quick'
  | 'mag_plasma'
  | 'mag_leech'
  | 'optic_scope'
  | 'optic_holo'
  | 'optic_target'
  | 'optic_wraith'
  | 'grip_angled'
  | 'grip_gyro'
  | 'grip_shock'
  | 'grip_chrome'
  | 'core_neon'
  | 'core_cryo'
  | 'core_toxic'
  | 'core_void';

export interface WeaponPartVisual {
  /** Extra barrel length in preview units. */
  barrelExt?: number;
  barrelColor?: string;
  optic?: 'SCOPE' | 'HOLO' | 'TARGET' | 'WRAITH';
  magazine?: 'DRUM' | 'QUICK' | 'CELL' | 'LEECH';
  grip?: 'ANGLED' | 'GYRO' | 'SHOCK' | 'CHROME';
  coreColor?: string;
}

export interface WeaponPartMods {
  damageMult?: number;
  fireRateMult?: number;
  spreadMult?: number;
  speedMult?: number;
  pelletsBonus?: number;
  bouncesBonus?: number;
}

export interface WeaponPartDef {
  id: WeaponPartId;
  name: string;
  slot: WeaponPartSlot;
  description: string;
  color: string;
  rarity: 'Стандарт' | 'Редкий' | 'Прототип' | 'Легенда';
  mods: WeaponPartMods;
  visual?: WeaponPartVisual;
}

export type WolfBuildId = 'HUNTER' | 'NETRUNNER' | 'BERSERK';

export type DifficultyId = 'RECRUIT' | 'STALKER' | 'APEX' | 'NIGHTMARE';

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  subtitle: string;
  enemyHpMult: number;
  enemyFireRateMult: number;
  enemySpeedMult: number;
  enemyImplantBonusChance: number;
  eliteExtraCount: number;
  playerBonusMaxHp: number;
  startingKeys: number;
  credDropMult: number;
  color: string;
}

export type ControlAction =
  | 'UP'
  | 'DOWN'
  | 'LEFT'
  | 'RIGHT'
  | 'FIRE'
  | 'DASH'
  | 'CHRONO'
  | 'CYBERDECK'
  | 'SWAP_WEAPON'
  | 'QUICKHACK_1'
  | 'QUICKHACK_2'
  | 'QUICKHACK_3'
  | 'QUICKHACK_4'
  | 'LAYER'
  | 'PAUSE'
  | 'CODEX'
  | 'RIG';

export interface ActionBinding {
  keyboard: string[];
  gamepad: number[];
}

export type ControlBindings = Record<ControlAction, ActionBinding>;

export type CameraMode = 'ROOM' | 'DYNAMIC' | 'FULLSCREEN';

export type MenuScrollStick = 'LEFT' | 'RIGHT' | 'OFF';

export type CameraSmoothing = 'SNAPPY' | 'SMOOTH' | 'CINEMATIC';

export interface GameSettings {
  cameraMode: CameraMode;
  cameraSmoothing: CameraSmoothing;
  shakeIntensity: number; // 0..1.5
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  muted: boolean;
  musicMuted: boolean;
  showDamageNumbers: boolean;
  /** Turns off the dark mask, sign haze and light blooms to buy framerate on weak PCs. */
  simpleLighting: boolean;
  /** Overall render preset: resolution scale, lighting passes and particle budget. */
  graphicsQuality: GraphicsQuality;
  /** Supersampled, smoothed canvas versus crisp low-res rendering. */
  antialiasing: boolean;
  /** Particles, screen grain, bloom and other cosmetic flourishes. */
  showEffects: boolean;
  /** Absolute lowest preset: tiny render scale, no particles, no light passes, 30 fps cap. */
  ultraLowSpec: boolean;
  /** Which analog stick scrolls open menus and lists on a gamepad. */
  menuScrollStick: MenuScrollStick;
  /** ASK: a cyberdeck script waits for a take/skip decision. AUTO: scripts are uploaded on touch. */
  promptScriptPickup: boolean;
  bindings: ControlBindings;
}

export type ImplantId =
  | 'falcon_optics'
  | 'ricochet_chip'
  | 'cryo_core'
  | 'rail_accelerator'
  | 'twin_trigger'
  | 'berserk_heart'
  | 'puppy_drone'
  | 'explosive_casings'
  | 'chrono_heatsink'
  | 'chrono_capacitor'
  | 'chrono_overdrive'
  | 'vampiric_nanites'
  | 'titanium_ribs'
  | 'mag_collector'
  | 'overclock_deck'
  | 'shock_claws'
  | 'sandevistan_mk2'
  | 'reactive_armor'
  | 'plasma_bayonet'
  | 'neural_feedback'
  | 'split_chamber'
  | 'bio_capacitor'
  | 'emp_shielding'
  | 'toxic_fangs'
  | 'bounty_scanner'
  | 'auto_loader';

export type EnemyImplantId =
  | 'enemy_chrono_25'
  | 'enemy_chrono_45'
  | 'enemy_chrono_65'
  | 'enemy_ricochet'
  | 'enemy_blink'
  | 'enemy_nanoregen'
  | 'enemy_energy_barrier'
  | 'enemy_cryo_rounds'
  | 'enemy_berserk'
  | 'enemy_explosive'
  | 'enemy_dash_surge'
  | 'enemy_twin_barrels'
  | 'enemy_shock_pulse'
  | 'enemy_reactive_cloak'
  | 'enemy_smart_aim'
  | 'enemy_ram_jammer';

export type EnemyHackType =
  | 'OPTIC_JAM'
  | 'RAM_LOCK'
  | 'SERVO_SLOW'
  | 'CHRONO_SIPHON';

export type QuickhackId =
  | 'optic_reboot'
  | 'short_circuit'
  | 'cyberpsychosis'
  | 'detonate_grenade'
  | 'emp_pulse'
  | 'ram_siphon'
  | 'neural_overclock'
  | 'swarm_protocol'
  | 'system_crash'
  | 'mirror_field'
  | 'gravity_well'
  | 'cryo_storm'
  | 'neural_bleed'
  | 'ghost_step'
  | 'blackwall_breach'
  | 'synaptic_blackout'
  | 'orbital_strike';

export type EnemySpecies = 'HUMAN' | 'WOLF' | 'MECH';

export type EnemyType =
  | 'PATROL'
  | 'SHIELD'
  | 'BREACHER'
  | 'SNIPER'
  | 'DRONE'
  | 'TECH'
  | 'CYBER_HOUND'
  | 'FLAMER'
  | 'CHRONO_AGENT'
  | 'EXO_ENFORCER'
  | 'WOLF_HUNTER'
  | 'WOLF_SAMURAI'
  | 'RIOT_MEDIC'
  | 'AEGIS_MEDIC'
  | 'SWARM_DRONE'
  | 'GUARD_SWARM'
  | 'SWARM_MITE'
  | 'PHANTOM_SNIPER'
  | 'HEAVY_GUNNER'
  // Service-zone crew: they never appear on the entrance floors.
  | 'FURNACE_CREW'
  | 'BOILER_BRUTE'
  | 'PIPE_STALKER'
  | 'SPARK_SWARM'
  | 'FORGE_SENTRY'
  | 'BOSS_MECH'
  | 'BOSS_COMMISSAR'
  | 'BOSS_WARDEN'
  | 'BOSS_NETRUNNER'
  | 'BOSS_OVERLORD';

export type ObstacleType = 'DESK' | 'PILLAR' | 'CRATE' | 'BARREL' | 'SERVER' | 'WALL';

export type PickupType =
  | 'HEART'
  | 'HALF_HEART'
  | 'SHIELD'
  | 'CRED'
  | 'KEY'
  | 'BIO_DATA'
  | 'BATTERY'
  | 'IMPLANT'
  | 'AUGMENT'
  | 'QUICKHACK'
  | 'WEAPON'
  | 'PART'
  | 'KEY_TRADE'
  | 'HATCH';

export type MusicMode = 'MENU' | 'EXPLORE' | 'COMBAT' | 'BOSS';

export interface ImplantDef {
  id: ImplantId;
  name: string;
  slotLabel: string;
  description: string;
  color: string;
  rarity: 'Обычный' | 'Редкий' | 'Прототип' | 'Легендарный';
}

/** Body regions of the holographic implant rig. */
export type BodyRegion =
  | 'EYES'
  | 'NEURAL'
  | 'JAW'
  | 'CHEST'
  | 'SPINE'
  | 'ARMS'
  | 'PAWS'
  | 'HIPS'
  | 'TAIL';

/** The 17 sockets on Wolf's holographic body map. */
export type RigSlotId =
  | 'HEAD_L'
  | 'HEAD_R'
  | 'EYE_L'
  | 'EYE_R'
  | 'JAW'
  | 'SPINE_U'
  | 'CHEST_L'
  | 'CHEST_R'
  | 'CORE'
  | 'SPINE_L'
  | 'ARM_L'
  | 'ARM_R'
  | 'PAW_L'
  | 'PAW_R'
  | 'HIP'
  | 'TAIL_ROOT'
  | 'TAIL_TIP';

export type AugSlotId = 'EYES' | 'JAW' | 'PAWS' | 'TAIL' | 'SPINE';

export type AugmentId =
  | 'hawk_eyes'
  | 'threat_lens'
  | 'steel_jaw'
  | 'venom_jaw'
  | 'raptor_claws'
  | 'mag_paws'
  | 'counterweight_tail'
  | 'arc_tail'
  | 'servo_spine'
  | 'reactor_spine';

/** Numeric package an augmentation folds into Wolf's body. */
export interface AugmentMods {
  damageMult?: number;
  moveMult?: number;
  fireRateMult?: number;
  damageTakenMult?: number;
  dashCooldownMult?: number;
  chronoRegenMult?: number;
  nodeDamageMult?: number;
  healOnKill?: number;
}

export interface AugmentDef {
  id: AugmentId;
  name: string;
  slot: AugSlotId;
  slotLabel: string;
  bonus: string;
  drawback: string;
  color: string;
  /** How much of the body's tolerance this piece eats. */
  strain: number;
  rarity: 'Обычный' | 'Редкий' | 'Прототип';
  mods: AugmentMods;
}

export interface EnemyImplantDef {
  id: EnemyImplantId;
  name: string;
  shortLabel: string;
  description: string;
  color: string;
  slowPercent?: number;
  auraRadius?: number;
}

export interface EnemyHackDef {
  id: EnemyHackType;
  name: string;
  shortLabel: string;
  description: string;
  color: string;
}

export interface QuickhackDef {
  id: QuickhackId;
  name: string;
  ramCost: number;
  cooldown: number;
  range: number;
  aoeRadius: number;
  color: string;
  description: string;
  targetType: 'AOE' | 'SINGLE_ENEMY' | 'SELF';
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  damage: number;
  fireRate: number;
  pellets: number;
  spread: number;
  speed: number;
  range: number;
  color: string;
  recoilShake: number;
  /** One line on the weapon's unusual property, shown in the codex. */
  gimmick?: string;
  /** Round quirks that come from the gun itself, not from implants. */
  traits?: WeaponTraits;
  /** Present only on melee weapons: they swing in an arc instead of firing. */
  melee?: {
    reach: number;
    /** Full width of the swing arc in radians. */
    arc: number;
    killStyle: MeleeKillStyle;
    /** One line shown in the codex / pickup card. */
    gimmick: string;
  };
}

export interface WolfBuildDef {
  id: WolfBuildId;
  name: string;
  subtitle: string;
  startingWeapon: WeaponId;
  startingImplant: ImplantId;
  startingQuickhacks: QuickhackId[];
  maxHp: number;
  maxRam: number;
  accentColor: string;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  shield: number;
  creds: number;
  keys: number;
  keyColors: Record<KeyColorId, number>;
  chronoEnergy: number;
  maxChronoEnergy: number;
  chronoActive: boolean;
  ram: number;
  maxRam: number;
  ramRegenRate: number;
  dashTimer: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  dashDirX: number;
  dashDirY: number;
  invulnTimer: number;
  fireCooldown: number;
  recoilOffset: number;
  walkCycle: number;
  weapon: WeaponId;
  unlockedWeapons: WeaponId[];
  /** Parts bolted onto each gun, one per socket. */
  weaponParts?: Partial<Record<WeaponId, Partial<Record<WeaponPartSlot, WeaponPartId>>>>;
  /** Every part Wolf has found so far. */
  ownedWeaponParts?: WeaponPartId[];
  implants: ImplantId[];
  /** Installed implants, one per body socket; owned-but-uninstalled ones sit in the pack. */
  implantRig?: Partial<Record<RigSlotId, ImplantId>>;
  /** One augmentation per body slot; optional so old saves still load. */
  augments?: Partial<Record<AugSlotId, AugmentId>>;
  quickhacks: QuickhackId[];
  quickhackCooldowns: Record<string, number>;
  kills: number;
  vampKillCounter: number;
  combo: number;
  comboTimer: number;
  maxCombo: number;
  droneAngle: number;
  droneFireCooldown: number;
  hurtFlash: number;
  shotCounter: number;
  /** Rounds left in the current burst, and the delay before the next one. */
  burstRemaining?: number;
  burstTimer?: number;
  neuroBuffTimer: number;
  overclockTimer: number;
  reflectTimer: number;
  chillTimer: number;
  dashHitIds: number[];
  jamTimer: number;
  ramLockTimer: number;
  servoLockTimer: number;
  bioData: number;
  tempBuffs: { id: string; name: string; description: string; color: string }[];
  customSpeedMult?: number;
  /** Active shader effect from custom level triggers (null/undefined = none). */
  activeShader?: string | null;
  shaderColor?: string;
  shaderTimer?: number;
}

export interface EnemyState {
  id: number;
  type: EnemyType;
  species: EnemySpecies;
  /** Service-zone corporate: incendiary rounds, hotter muzzle flash. */
  heat?: boolean;
  isElite: boolean;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  aimAngle: number;
  stateTimer: number;
  attackCooldown: number;
  telegraphTimer: number;
  telegraphDuration: number;
  telegraphAngle: number;
  shieldAngle: number;
  walkCycle: number;
  flashTimer: number;
  phase: number;
  blindTimer: number;
  frozenTimer: number;
  shockedTimer: number;
  hackedAllyTimer: number;
  markedTimer: number;
  poisonTimer: number;
  poisonTickTimer: number;
  burstRemaining: number;
  burstTimer: number;
  isBoss: boolean;
  implants: EnemyImplantId[];
  energyShield: number;
  maxEnergyShield: number;
  shieldRegenDelay: number;
  chronoActiveTimer: number;
  chronoCooldownTimer: number;
  blinkCooldownTimer: number;
  dashTimer: number;
  dashCooldownTimer: number;
  dashDirX: number;
  dashDirY: number;
  shockCooldownTimer: number;
  shockChargeTimer: number;
  cloakTimer: number;
  cloakCooldownTimer: number;
  healCooldownTimer: number;
  afterimages: { x: number; y: number; aimAngle: number; life: number; color: string }[];
  hackUploadTimer: number;
  hackUploadDuration: number;
  hackCooldownTimer: number;
  hackType: EnemyHackType | null;
  /** Which reality the enemy exists in. Bosses live in both. Older saves default to REAL. */
  layer?: WorldLayer | 'BOTH';
  /** Net-only program with its own rules (phantoms, mimics, packets...). */
  netRole?: NetRole;
  /** Reveal/behaviour timer used by Net programs. */
  netTimer?: number;
  netPhase?: number;
  // Tactical AI memory/state (optional so older saved runs still load).
  lastSeenX?: number;
  lastSeenY?: number;
  tacticalSuppressed?: boolean;
  flankSign?: number;
  dodgeTimer?: number;
  dodgeCooldownTimer?: number;
  dodgeDirX?: number;
  dodgeDirY?: number;
  repositionTimer?: number;
}

export interface GrenadeHazard {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  timer: number;
  duration: number;
  radius: number;
  damage: number;
  fromAlly?: boolean;
}

export interface Projectile {
  id: number;
  owner: 'player' | 'enemy' | 'ally';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  life: number;
  maxLife: number;
  piercing: boolean;
  hitEnemyIds: number[];
  bouncesLeft: number;
  homing: boolean;
  cryo: boolean;
  toxic: boolean;
  explosive: boolean;
  /** Gun quirks that fire-then-pay off on every enemy hit. */
  healOnHit?: number;
  ramOnHit?: number;
  slowOnHit?: number;
  /** Digital rounds only exist inside the Net layer. */
  digital?: boolean;
  /** Boomerang rounds turn around and come back to Wolf. */
  boomerang?: boolean;
  returning?: boolean;
  /** Gravity rounds drag nearby guards into the impact point. */
  gravityOnHit?: number;
  /** How many shards a landed round leaves behind. */
  splitOnHit?: number;
  /** Lobbed rounds fall under gravity instead of flying straight. */
  lobbed?: boolean;
  /** Sine-wave sideways motion; the round slithers toward its target. */
  weave?: number;
  weavePhase?: number;
  /** Velocity keeps climbing until the round leaves the room. */
  accelerating?: boolean;
  trail: { x: number; y: number }[];
}

export interface Obstacle {
  id: number;
  type: ObstacleType;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  destructible: boolean;
  explosive: boolean;
  flashTimer: number;
}

export interface Pickup {
  id: number;
  type: PickupType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  bobPhase: number;
  implantId?: ImplantId;
  quickhackId?: QuickhackId;
  augmentId?: AugmentId;
  weaponId?: WeaponId;
  partId?: WeaponPartId;
  price?: number;
  label?: string;
  keyColor?: KeyColorId;
  keyCost?: number;
  trade?: 'CREDS' | 'BATTERY' | 'HEART' | 'IMPLANT' | 'COLOR_KEY';
}

export interface Decal {
  kind: 'CASING' | 'INK_SPLAT' | 'SCORCH' | 'SHATTER' | 'OIL';
  x: number;
  y: number;
  angle: number;
  scale: number;
  color: string;
  alpha: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  drag: number;
  shape: 'CIRCLE' | 'SPARK' | 'RING' | 'INK';
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface Afterimage {
  x: number;
  y: number;
  aimAngle: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface NetBridge {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type NetNodeKind = 'PURGE' | 'BREACH' | 'CACHE' | 'GLITCH' | 'SENTRY';

/**
 * Net-native hostile programs. They only exist inside the AR layer and each one
 * plays by a different rule, which is what makes the Net more than a reskin.
 */
export type NetRole = 'PHANTOM' | 'MIMIC' | 'PACKET' | 'LEECH' | 'TRACE';

export interface NetNode {
  id: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  kind: NetNodeKind;
  hacked: boolean;
  pulse: number;
  /** Where the node sits when it is stable. */
  anchorX: number;
  anchorY: number;
  /** > 0 while the node is unstable: it teleports and feedback-burns on death. */
  glitchTimer: number;
  glitchCooldown: number;
  teleportTimer: number;
  /** Turret cooldown for SENTRY nodes. */
  fireTimer: number;
}

/** Unstable Net-only object: it jitters, burns on contact and is best avoided. */
export interface NetHazard {
  id: number;
  x: number;
  y: number;
  radius: number;
  kind: 'UNSTABLE';
  phase: number;
  cooldown: number;
}

export interface NetRoomData {
  bridges: NetBridge[];
  nodes: NetNode[];
  hiddenDoor: Direction | null;
  /** The Net's own door map: it does not have to match Reality. */
  doors?: Record<Direction, boolean>;
  /** Net ports that open onto a wall with no room behind it. */
  falseDoors?: Direction[];
  hazards?: NetHazard[];
}

export interface RoomData {
  key: string;
  gx: number;
  gy: number;
  type: RoomType;
  doors: Record<Direction, boolean>;
  locked?: boolean;
  keyColor?: KeyColorId;
  initialEnemies?: number;
  reinforcementSquads?: number;
  /** Doors welded shut in Reality: the only way through is the Net. */
  doorBlocked?: Partial<Record<Direction, boolean>>;
  /** Seconds until a cleared combat room is repopulated (paused while inside). */
  respawnTimer?: number;
  respawnCount?: number;
  visited: boolean;
  cleared: boolean;
  enemies: EnemyState[];
  obstacles: Obstacle[];
  pickups: Pickup[];
  decals: Decal[];
  grenades: GrenadeHazard[];
  /** TRAP rooms: security lasers, proximity mines and hackable safes. */
  lasers?: LaserHazard[];
  mines?: MineHazard[];
  safes?: SafeEntity[];
  /** Heated / lab floors add timed floor traps: flames, tesla rings, acid, crushers. */
  floorTraps?: FloorTrap[];
  /** Hidden floor hatches that erupt into tiny drones once stepped on. */
  hatches?: FloorHatch[];
  floorPattern: number;
  bannerText?: string;
  /** AR overlay geometry, generated on demand for older saves. */
  net?: NetRoomData;
}

export interface FloorData {
  sector: number;
  sectorName: string;
  rooms: Record<string, RoomData>;
  currentRoomKey: string;
  /** Rolled once per floor; picks which of the music tracks plays here. */
  musicSeed?: number;
}

export interface HoveredItemDetails {
  kind: 'IMPLANT' | 'AUGMENT' | 'QUICKHACK' | 'WEAPON' | 'PICKUP';
  title: string;
  subtitle: string;
  description: string;
  color: string;
  /** Small badges under the description (weapon quirks, kill styles). */
  chips?: { label: string; color: string }[];
  price?: number;
  affordable?: boolean;
  keyCost?: number;
  keyColorHex?: string;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  shield: number;
  creds: number;
  keys: number;
  keyItems: { color: KeyColorId; name: string; hex: string; count: number }[];
  sectorKeyColor: KeyColorId;
  bioData: number;
  tempBuffs: { id: string; name: string; description: string; color: string }[];
  difficultyId: DifficultyId;
  chronoEnergy: number;
  maxChronoEnergy: number;
  chronoActive: boolean;
  enemySlowPercent: number;
  chronoResisted: boolean;
  ram: number;
  maxRam: number;
  weapon: WeaponId;
  unlockedWeapons: WeaponId[];
  weaponParts: Partial<Record<WeaponId, Partial<Record<WeaponPartSlot, WeaponPartId>>>>;
  ownedWeaponParts: WeaponPartId[];
  implants: ImplantId[];
  quickhacks: QuickhackId[];
  quickhackCooldowns: Record<string, number>;
  selectedQuickhackIndex: number;
  isEndless: boolean;
  sectorMutation: SectorMutationDef | null;
  sector: number;
  totalSectors: number;
  sectorName: string;
  roomType: RoomType;
  roomCleared: boolean;
  combo: number;
  kills: number;
  maxCombo: number;
  layer: WorldLayer;
  netNodesRemaining: number;
  netProgramsAlive: number;
  augments: Partial<Record<AugSlotId, AugmentId>>;
  augmentStrain: number;
  /** Share of the load contributed by plain implants. */
  implantStrain: number;
  augmentCapacity: number;
  psychosis: number;
  /** Body-map sockets holding an implant. */
  implantRig: Partial<Record<RigSlotId, ImplantId>>;
  /** Installed implant count and the free-of-charge limit. */
  rigInstalled: number;
  rigCapacity: number;
  /** Implants past the limit: they work, but the body complains. */
  rigOverload: number;
  bossName: string | null;
  bossHp: number;
  bossMaxHp: number;
  bossImplants: EnemyImplantId[];
  minimapRooms: {
    key: string;
    gx: number;
    gy: number;
    type: RoomType;
    locked?: boolean;
    keyColor?: KeyColorId;
    visited: boolean;
    cleared: boolean;
    adjacentToVisited: boolean;
    isCurrent: boolean;
  }[];
  bannerMessage: string | null;
  /** Cyberdeck script under Wolf that is waiting for a take/skip decision. */
  pendingScript: {
    quickhackId: QuickhackId;
    name: string;
    description: string;
    color: string;
    ramCost: number;
    cooldown: number;
    owned: boolean;
    /** A fifth script would overwrite the highlighted slot. */
    replaces: QuickhackId | null;
  } | null;
  hoveredPrompt: string | null;
  hoveredDetails: HoveredItemDetails | null;
  incomingHack: {
    name: string;
    sourceName: string;
    progress: number;
    color: string;
  } | null;
  activeDebuffs: {
    jam: number;
    ramLock: number;
    servoLock: number;
  };
  dashReadyRatio: number;
}

export interface RunSummary {
  victory: boolean;
  isEndless: boolean;
  difficultyId: DifficultyId;
  sector: number;
  totalSectors: number;
  kills: number;
  maxCombo: number;
  implantsCount: number;
  creds: number;
  durationSec: number;
}

export interface BestStats {
  bestSector: number;
  bestKills: number;
  victories: number;
  totalRuns: number;
  discoveredImplants: ImplantId[];
}

export interface SerializedRunSave {
  version: number;
  savedAt: number;
  buildId: WolfBuildId;
  difficultyId?: DifficultyId;
  isEndless?: boolean;
  sectorMutation?: SectorMutationId | null;
  runDuration: number;
  selectedQuickhackIndex: number;
  player: PlayerState;
  floor: FloorData;
}
