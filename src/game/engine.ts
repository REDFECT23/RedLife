import {
  AUG_BASE_CAPACITY,
  AUGMENTS,
  AUG_SLOT_ORDER,
  DIFFICULTIES,
  ENEMY_HACK_DEFS,
  ENEMY_IMPLANTS,
  getSectorKeyColor,
  IMPLANTS,
  KEY_COLORS,
  pickWeightedImplant,
  pickWeightedWeapon,
  IMPLANT_POOL,
  KEY_COLOR_ORDER,
  QUICKHACKS,
  QUICKHACK_POOL,
  ROOM_H,
  ROOM_W,
  WEAPON_POOL,
  TOTAL_SECTORS,
  WALL_THICKNESS,
  WEAPONS,
  WOLF_BUILDS,
  weaponDropChance,
  weaponGimmick,
  weaponTraitChips,
} from './data';
import { SECTOR_MUTATIONS, mutationLoot, rollSectorMutation } from './mutations';
import {
  WEAPON_PARTS,
  WEAPON_PART_POOL,
  pickWeightedWeaponPart,
  weaponPartMods,
} from './weaponParts';
import {
  ENEMY_AI_PROFILES,
  hasLineOfSight,
  leadTarget,
  type EnemyAiProfile,
} from './ai';
import {
  SERVICE_ENEMY_POOL,
  allocId,
  buildNetRoomData,
  createEnemy,
  createNetProgram,
  createTrojan,
  generateFloor,
  isServiceSector,
  syncMaxEntityId,
} from './dungeon';
import { CameraViewState, RemoteWolf, computeCameraTransform, renderGameCanvas } from './renderer';
import {
  CharacterLook,
  loadCharacterLook,
  sanitizeLook,
  saveCharacterLook,
} from './customization';
import { laserHits } from './hazards';
import {
  IMPLANT_CAPACITY,
  RIG_SLOT_BY_ID,
  RIG_SLOT_LIST,
  autoInstallRig,
  firstFreeSlot,
  IMPLANT_REGION,
  regionRigStatus,
  rigCount,
  rigHasImplant,
  rigOverload,
  sanitizeRig,
  slotAcceptsImplant,
} from './bodyRig';
import { clearSavedRun, loadSettings, saveActiveRun, saveSettings } from './save';
import { sound } from './sound';
import {
  Afterimage,
  AugmentId,
  DifficultyId,
  Direction,
  EnemyHackType,
  EnemyImplantId,
  EnemyState,
  EnemyType,
  FloatingText,
  FloorData,
  GameSettings,
  GameState,
  HoveredItemDetails,
  HudSnapshot,
  ImplantId,
  KeyColorId,
  NetNode,
  NetRole,
  NetRoomData,
  Obstacle,
  ObstacleType,
  Particle,
  Pickup,
  PickupType,
  PlayerState,
  Projectile,
  QuickhackId,
  RigSlotId,
  RoomData,
  RunSummary,
  SafeEntity,
  SceneTransitionKind,
  SceneTransitionState,
  SerializedRunSave,
  SectorMutationId,
  WeaponId,
  WeaponDef,
  WeaponPartId,
  WeaponPartSlot,
  WolfBuildId,
  WorldLayer,
} from './types';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameStateChange: (state: GameState) => void;
  onRunEnd: (summary: RunSummary) => void;
  onImplantDiscovered?: (id: ImplantId) => void;
  onSaveChanged?: () => void;
}

function emptyKeyMap(): Record<KeyColorId, number> {
  return { CRIMSON: 0, AZURE: 0, VERDANT: 0, VIOLET: 0, AMBER: 0 };
}

export class WolfGameEngine {
  private callbacks: EngineCallbacks;
  public gameState: GameState = 'TITLE_MENU';

  public buildId: WolfBuildId = 'HUNTER';
  public difficultyId: DifficultyId = 'STALKER';
  public isEndless = false;
  /** True while running a level authored in the in-game editor. */
  public isCustomLevel = false;
  /** One rule per endless sector: the floor's own modifier. */
  public sectorMutation: SectorMutationId | null = null;
  public settings: GameSettings = loadSettings();
  public camera: CameraViewState = {
    x: ROOM_W / 2,
    y: ROOM_H / 2,
    zoom: 1,
    slideX: 0,
    slideY: 0,
  };
  public player!: PlayerState;
  public floor!: FloorData;
  public projectiles: Projectile[] = [];
  public particles: Particle[] = [];
  public floatingTexts: FloatingText[] = [];
  public afterimages: Afterimage[] = [];

  public keys = new Set<string>();
  public mouseX = ROOM_W / 2;
  public mouseY = ROOM_H / 2;
  public mouseDown = false;
  public joystickVector = { x: 0, y: 0 };
  public isMobileFiring = false;
  // Inputs fed by App from the configurable keyboard/gamepad bindings.
  public inputMove = { x: 0, y: 0 };
  public gamepadMove = { x: 0, y: 0 };
  public gamepadAim = { x: 0, y: 0, active: false };
  public gamepadFiring = false;
  public keyboardFiring = false;
  public selectedQuickhackIndex = 0;

  private time = 0;
  private runDuration = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private afterimageSpawnTimer = 0;
  private hudSyncTimer = 0;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;
  private hoveredPickup: Pickup | null = null;
  private hatchCooldown = 0;
  private lockedDoorNoticeCooldown = 0;
  private layerCooldownTimer = 0;
  private netNoticeCooldown = 0;
  /** Fractional damage carried over so "+8% damage taken" actually bites. */
  private damageBuffer = 0;
  private tradeNoticeCooldown = 0;
  private gamepadCursorInitialized = false;
  /** Script under Wolf that awaits a take/skip decision. */
  private pendingScriptId: number | null = null;
  /** Scripts the player already skipped, so they do not re-offer on the spot. */
  private dismissedScriptIds: number[] = [];

  /** Custom-level enemy spawners with delay/interval/repeat semantics. */
  private customSpawners: Array<{
    x: number;
    y: number;
    enemyType: string;
    count: number;
    delay: number;
    interval: number;
    repeat: boolean;
    timer: number;
    done: boolean;
  }> = [];
  /** Custom-level triggers (damage/heal zones, loot, plates, timers, etc.). */
  private customTriggers: Array<{
    id?: string;
    subtype: string;
    x: number;
    y: number;
    w: number;
    h: number;
    params: any;
    fired: boolean;
    timer: number;
    cooldown: number;
  }> = [];
  private customDoors: Array<{ side: 'N'|'S'|'E'|'W'; mode: string; activatorId: string | null; unlocked: boolean }> = [];
  private customDoorUnlocked: Partial<Record<'N'|'S'|'E'|'W', boolean>> = {};
  private customLevelEntities: any[] = [];
  private activatedCustomIds: Set<string> = new Set();
  private customScaleX = 1;
  private customScaleY = 1;

  public currentEnemySlow = 0;

  /** Other wolves in the LAN raid: drawn as neon ghosts, never simulated here. */
  public remoteWolves: RemoteWolf[] = [];

  public setRemoteWolves(wolves: RemoteWolf[]) {
    this.remoteWolves = wolves;
  }
  public chronoResisted = false;
  /** Wolf's current reality: the material world or the drawn-in-white AR Net. */
  public layer: WorldLayer = 'REAL';
  /**
   * Phone mode: the arena renders edge-to-edge and aiming/targeting comes from the
   * touch stick instead of a mouse cursor.
   */
  public mobileViewport = false;
  /** Fur, coat, visor, scars and aura chosen in the customization screen. */
  public characterLook: CharacterLook = loadCharacterLook();
  /** Screen-space scene wipe; purely cosmetic and never blocks input. */
  private transitionFx: SceneTransitionState | null = null;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
    sound.setVolumes(this.settings.sfxVolume, this.settings.musicVolume);
    sound.setMuted(this.settings.muted);
    sound.setMusicMuted(this.settings.musicMuted);
    this.initNewRun('HUNTER', false, false, 'STALKER');
  }

  public applySettings(next: GameSettings) {
    this.settings = { ...next };
    saveSettings(this.settings);
    sound.setVolumes(this.settings.sfxVolume, this.settings.musicVolume);
    sound.setMuted(this.settings.muted);
    sound.setMusicMuted(this.settings.musicMuted);
    this.emitHud();
  }

  /** Phones always use the edge-to-edge camera, whatever desktop preset is saved. */
  private get effectiveCameraMode(): GameSettings['cameraMode'] {
    return this.mobileViewport ? 'FULLSCREEN' : this.settings.cameraMode;
  }

  public setCharacterLook(look: CharacterLook) {
    this.characterLook = sanitizeLook(look);
    saveCharacterLook(this.characterLook);
    this.emitHud();
  }

  /** Drops stick/fire input so nothing keeps firing after a pause or an overlay. */
  public resetMobileInput() {
    this.joystickVector.x = 0;
    this.joystickVector.y = 0;
    this.isMobileFiring = false;
  }

  public screenToWorld(canvasX: number, canvasY: number, cw: number, ch: number): { x: number; y: number } {
    const tf = computeCameraTransform(cw, ch, this.effectiveCameraMode, this.camera);
    const wx = (canvasX - tf.cw / 2) / tf.scale + tf.camX;
    const wy = (canvasY - tf.ch / 2) / tf.scale + tf.camY;
    return {
      x: Math.max(0, Math.min(ROOM_W, wx)),
      y: Math.max(0, Math.min(ROOM_H, wy)),
    };
  }

  public initNewRun(
    buildId: WolfBuildId,
    startPlaying = true,
    emit = true,
    difficultyId: DifficultyId = this.difficultyId,
    isEndless = false
  ) {
    this.buildId = buildId;
    this.difficultyId = difficultyId;
    this.isEndless = isEndless;
    this.isCustomLevel = false;
    this.sectorMutation = null;
    const build = WOLF_BUILDS.find((b) => b.id === buildId) ?? WOLF_BUILDS[0];
    const diff = DIFFICULTIES[difficultyId] ?? DIFFICULTIES.STALKER;
    const startMaxHp = build.maxHp + diff.playerBonusMaxHp;
    const startingKeyColors = emptyKeyMap();
    startingKeyColors[getSectorKeyColor(1)] = diff.startingKeys;

    // Endless rolls a fresh loadout every run: any gun, any scripts, any implants,
    // each with the same drop weights a crate would use.
    let startWeapon = build.startingWeapon;
    let startImplants: ImplantId[] = [build.startingImplant];
    let startQuickhacks: QuickhackId[] = [...build.startingQuickhacks];
    if (isEndless) {
      startWeapon = pickWeightedWeapon(WEAPON_POOL) ?? build.startingWeapon;
      const implantPool = [...IMPLANT_POOL];
      startImplants = [];
      const implantRolls = 2 + (Math.random() < 0.5 ? 1 : 0);
      for (let i = 0; i < implantRolls; i++) {
        const pick = pickWeightedImplant(implantPool);
        if (!pick) break;
        startImplants.push(pick);
        implantPool.splice(implantPool.indexOf(pick), 1);
      }
      if (startImplants.length === 0) startImplants = [build.startingImplant];
      const hackPool = [...QUICKHACK_POOL];
      startQuickhacks = [];
      const hackRolls = 2 + (Math.random() < 0.5 ? 1 : 0);
      for (let i = 0; i < hackRolls; i++) {
        if (hackPool.length === 0) break;
        const idx = Math.floor(Math.random() * hackPool.length);
        startQuickhacks.push(hackPool[idx]);
        hackPool.splice(idx, 1);
      }
      if (startQuickhacks.length === 0) startQuickhacks = [...build.startingQuickhacks];
    }

    this.player = {
      x: ROOM_W / 2,
      y: ROOM_H / 2,
      vx: 0,
      vy: 0,
      radius: 15,
      aimAngle: 0,
      hp: startMaxHp,
      maxHp: startMaxHp,
      shield: 2,
      creds: 4,
      keys: diff.startingKeys,
      keyColors: startingKeyColors,
      chronoEnergy: 70,
      maxChronoEnergy: 100,
      chronoActive: false,
      ram: build.maxRam,
      maxRam: build.maxRam,
      ramRegenRate: 0.85,
      dashTimer: 0,
      dashCooldown: 0,
      dashMaxCooldown: 0.62,
      dashDirX: 1,
      dashDirY: 0,
      invulnTimer: 0,
      fireCooldown: 0,
      recoilOffset: 0,
      walkCycle: 0,
      weapon: startWeapon,
      unlockedWeapons: [startWeapon],
      implants: startImplants,
      implantRig: {},
      augments: {},
      quickhacks: startQuickhacks,
      quickhackCooldowns: {},
      kills: 0,
      vampKillCounter: 0,
      combo: 0,
      comboTimer: 0,
      maxCombo: 0,
      droneAngle: 0,
      droneFireCooldown: 0,
      hurtFlash: 0,
      shotCounter: 0,
      neuroBuffTimer: 0,
      overclockTimer: 0,
      reflectTimer: 0,
      chillTimer: 0,
      dashHitIds: [],
      jamTimer: 0,
      ramLockTimer: 0,
      servoLockTimer: 0,
      bioData: 0,
      tempBuffs: [],
    };

    for (const id of startImplants) {
      this.applyImplantStatBonuses(id, true);
      this.autoEquipImplant(id);
    }
    // Only count the starting implants as discovered for a real run. The constructor
    // creates a dummy "HUNTER" run just to have a valid floor for the menu.
    if (startPlaying) {
      for (const id of startImplants) this.callbacks.onImplantDiscovered?.(id);
    }

    this.floor = generateFloor(
      1,
      this.player.implants,
      this.player.quickhacks,
      this.player.unlockedWeapons,
      this.difficultyId
    );
    if (isEndless) this.rollSectorMutation(null);
    sound.setSector(this.floor.sector, this.isEndless);
    sound.setFloorMusic(this.floor.musicSeed ?? this.floor.sector * 37);
    sound.setRoomAcoustics(this.floor.sector, this.currentRoom.type, this.isEndless);
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.afterimages = [];
    this.time = 0;
    this.runDuration = 0;
    this.shakeTimer = 0;
    this.hitstopTimer = 0;
    this.selectedQuickhackIndex = 0;
    this.hatchCooldown = 0;
    this.hoveredPickup = null;
    this.lockedDoorNoticeCooldown = 0;
    this.tradeNoticeCooldown = 0;
    this.pendingScriptId = null;
    this.dismissedScriptIds = [];
    this.currentEnemySlow = 0;
    this.chronoResisted = false;
    this.layer = 'REAL';
    this.layerCooldownTimer = 0;
    this.netNoticeCooldown = 0;
    this.damageBuffer = 0;
    this.camera = {
      x: ROOM_W / 2,
      y: ROOM_H / 2,
      zoom:
        this.effectiveCameraMode === 'DYNAMIC'
          ? 1.28
          : this.effectiveCameraMode === 'FULLSCREEN'
          ? 1.16
          : 1.0,
      slideX: 0,
      slideY: 0,
    };
    this.showBanner(
      `${diff.name} · ${this.floor.sectorName}${this.sectorMutationDef ? ` · ${this.sectorMutationDef.name}` : ''}`,
      3.6
    );

    if (startPlaying) {
      sound.unlockAndStartMusic('EXPLORE');
      sound.setChronoMuffle(false);
      this.startSceneTransition('START');
      this.setGameState('PLAYING');
      this.persistRun();
    } else if (emit) {
      this.emitHud();
    }
  }

  public loadFromSave(save: SerializedRunSave): void {
    this.buildId = save.buildId ?? 'HUNTER';
    this.difficultyId = save.difficultyId ?? 'STALKER';
    this.isEndless = Boolean(save.isEndless);
    this.isCustomLevel = false;
    this.sectorMutation = save.sectorMutation ?? null;
    this.runDuration = save.runDuration ?? 0;
    this.selectedQuickhackIndex = save.selectedQuickhackIndex ?? 0;

    // Deep clone & backfill any optional fields for safety
    this.player = {
      ...save.player,
      keys: save.player.keys ?? 1,
      keyColors:
        save.player.keyColors ??
        (() => {
          const map = emptyKeyMap();
          map[getSectorKeyColor(save.floor.sector)] = save.player.keys ?? 1;
          return map;
        })(),
      augments: save.player.augments ?? {},
      // A save from before the body map gets its owned implants fitted again.
      implantRig: save.player.implantRig
        ? sanitizeRig(save.player.implantRig, save.player.implants ?? [])
        : autoInstallRig(save.player.implants ?? []),
      shotCounter: save.player.shotCounter ?? 0,
      neuroBuffTimer: save.player.neuroBuffTimer ?? 0,
      overclockTimer: save.player.overclockTimer ?? 0,
      reflectTimer: save.player.reflectTimer ?? 0,
      chillTimer: save.player.chillTimer ?? 0,
      dashHitIds: [],
      chronoActive: false,
      jamTimer: save.player.jamTimer ?? 0,
      ramLockTimer: save.player.ramLockTimer ?? 0,
      servoLockTimer: save.player.servoLockTimer ?? 0,
    };
    this.player.keys = Object.values(this.player.keyColors).reduce((sum, n) => sum + n, 0);
    this.player.weaponParts = this.player.weaponParts ?? {};
    this.player.ownedWeaponParts = this.player.ownedWeaponParts ?? [];
    this.floor = JSON.parse(JSON.stringify(save.floor)) as FloorData;

    // Sync entity ID allocator above all saved IDs
    let maxId = 1;
    for (const r of Object.values(this.floor.rooms)) {
      for (const e of r.enemies) {
        if (e.id > maxId) maxId = e.id;
        e.species = e.species ?? (e.type === 'WOLF_HUNTER' || e.type === 'WOLF_SAMURAI' ? 'WOLF' : 'HUMAN');
        e.isElite = e.isElite ?? false;
        e.implants = e.implants ?? [];
        e.afterimages = e.afterimages ?? [];
        e.poisonTimer = e.poisonTimer ?? 0;
        e.poisonTickTimer = e.poisonTickTimer ?? 0;
        e.energyShield = e.energyShield ?? 0;
        e.maxEnergyShield = e.maxEnergyShield ?? 0;
        e.shieldRegenDelay = e.shieldRegenDelay ?? 0;
        e.chronoActiveTimer = e.chronoActiveTimer ?? 0;
        e.chronoCooldownTimer = e.chronoCooldownTimer ?? 2.0;
        e.blinkCooldownTimer = e.blinkCooldownTimer ?? 2.0;
        e.dashTimer = e.dashTimer ?? 0;
        e.dashCooldownTimer = e.dashCooldownTimer ?? 2.2;
        e.dashDirX = e.dashDirX ?? 1;
        e.dashDirY = e.dashDirY ?? 0;
        e.shockCooldownTimer = e.shockCooldownTimer ?? 2.6;
        e.shockChargeTimer = e.shockChargeTimer ?? 0;
        e.cloakTimer = e.cloakTimer ?? 0;
        e.cloakCooldownTimer = e.cloakCooldownTimer ?? 2.8;
        e.healCooldownTimer = e.healCooldownTimer ?? 2.0;
        e.hackUploadTimer = 0;
        e.hackUploadDuration = e.hackUploadDuration ?? 1.45;
        e.hackCooldownTimer = e.hackCooldownTimer ?? 2.5;
        e.hackType = null;
      }
      for (const o of r.obstacles) if (o.id > maxId) maxId = o.id;
      for (const p of r.pickups) if (p.id > maxId) maxId = p.id;
      for (const g of r.grenades) if (g.id > maxId) maxId = g.id;
      for (const l of r.lasers ?? []) if (l.id > maxId) maxId = l.id;
      for (const m of r.mines ?? []) if (m.id > maxId) maxId = m.id;
      for (const s of r.safes ?? []) {
        if (s.id > maxId) maxId = s.id;
        for (const item of s.loot) if (item.id > maxId) maxId = item.id;
      }
    }
    syncMaxEntityId(maxId);

    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.afterimages = [];
    this.hoveredPickup = null;
    this.lockedDoorNoticeCooldown = 0;
    this.currentEnemySlow = 0;
    this.chronoResisted = false;
    this.layer = 'REAL';
    this.layerCooldownTimer = 0;
    this.netNoticeCooldown = 0;
    this.damageBuffer = 0;
    this.camera = {
      x: this.player.x,
      y: this.player.y,
      zoom:
        this.effectiveCameraMode === 'DYNAMIC'
          ? 1.28
          : this.effectiveCameraMode === 'FULLSCREEN'
          ? 1.16
          : 1.0,
      slideX: 0,
      slideY: 0,
    };
    this.showBanner(`Сохранение загружено · ${this.floor.sectorName}`, 3.0);

    sound.setSector(this.floor.sector, this.isEndless);
    sound.setFloorMusic(this.floor.musicSeed ?? this.floor.sector * 37);
    sound.setRoomAcoustics(this.floor.sector, this.currentRoom.type, this.isEndless);
    sound.unlockAndStartMusic(this.computeMusicMode());
    sound.setChronoMuffle(false);
    this.startSceneTransition('START');
    this.setGameState('PLAYING');
  }

  /** Load a level built in the in-game editor as a single test room. */
  public initCustomLevel(levelData: any): void {
    this.isCustomLevel = true;
    this.customSpawners = [];
    this.customTriggers = [];
    this.customDoors = [];
    this.customDoorUnlocked = {};
    this.activatedCustomIds = new Set();
    this.buildId = 'HUNTER';
    this.difficultyId = 'STALKER';
    this.isEndless = false;
    this.sectorMutation = null;
    this.runDuration = 0;
    this.selectedQuickhackIndex = 0;

    // Base player like a fresh run, but spawn where the editor placed the marker.
    const build = WOLF_BUILDS.find((b) => b.id === 'HUNTER') ?? WOLF_BUILDS[0];
    const diff = DIFFICULTIES.STALKER;
    const startMaxHp = build.maxHp + diff.playerBonusMaxHp;
    const startingKeyColors = emptyKeyMap();
    startingKeyColors[getSectorKeyColor(1)] = diff.startingKeys;

    this.player = {
      x: levelData?.playerSpawn?.x ?? ROOM_W / 2,
      y: levelData?.playerSpawn?.y ?? ROOM_H / 2,
      vx: 0,
      vy: 0,
      radius: 15,
      aimAngle: 0,
      hp: startMaxHp,
      maxHp: startMaxHp,
      shield: 2,
      creds: 4,
      keys: diff.startingKeys,
      keyColors: startingKeyColors,
      chronoEnergy: 70,
      maxChronoEnergy: 100,
      chronoActive: false,
      ram: build.maxRam,
      maxRam: build.maxRam,
      ramRegenRate: 0.85,
      dashTimer: 0,
      dashCooldown: 0,
      dashMaxCooldown: 0.62,
      dashDirX: 1,
      dashDirY: 0,
      invulnTimer: 0,
      fireCooldown: 0,
      recoilOffset: 0,
      walkCycle: 0,
      weapon: build.startingWeapon,
      unlockedWeapons: [build.startingWeapon],
      implants: [build.startingImplant],
      implantRig: {},
      augments: {},
      quickhacks: [...build.startingQuickhacks],
      quickhackCooldowns: {},
      kills: 0,
      vampKillCounter: 0,
      combo: 0,
      comboTimer: 0,
      maxCombo: 0,
      droneAngle: 0,
      droneFireCooldown: 0,
      hurtFlash: 0,
      shotCounter: 0,
      neuroBuffTimer: 0,
      overclockTimer: 0,
      reflectTimer: 0,
      chillTimer: 0,
      dashHitIds: [],
      jamTimer: 0,
      ramLockTimer: 0,
      servoLockTimer: 0,
      bioData: 0,
      tempBuffs: [],
    };
    for (const id of this.player.implants) {
      this.applyImplantStatBonuses(id, true);
      this.autoEquipImplant(id);
    }

    const w = Math.max(ROOM_W, Number(levelData?.width) || ROOM_W);
    const h = Math.max(ROOM_H, Number(levelData?.height) || ROOM_H);
    // Preserve editor coordinates 1:1 so multi-room levels keep their layout.
    const scaleX = 1;
    const scaleY = 1;
    const sx = (v: number) => v * scaleX;
    const sy = (v: number) => v * scaleY;

    const room: RoomData = {
      key: '0,0',
      gx: 0,
      gy: 0,
      type: 'COMBAT',
      doors: { N: false, S: false, E: false, W: false },
      visited: true,
      cleared: false,
      enemies: [],
      obstacles: [],
      pickups: [],
      decals: [],
      grenades: [],
      floorPattern: 0,
    };

    let maxId = 1;
    const entities = Array.isArray(levelData?.entities) ? levelData.entities : [];
    this.customLevelEntities = entities;
    this.customScaleX = scaleX;
    this.customScaleY = scaleY;
    for (const e of entities) {
      if (e?.disabledAtStart || e?.params?.disabledAtStart) continue;
      this.processCustomEntity(e, room);
    }

    syncMaxEntityId(maxId);

    this.floor = {
      sector: 1,
      sectorName: String(levelData?.name || 'Тестовый уровень'),
      rooms: { '0,0': room },
      currentRoomKey: '0,0',
      musicSeed: 1,
    };

    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.afterimages = [];
    this.time = 0;
    this.runDuration = 0;
    this.shakeTimer = 0;
    this.hitstopTimer = 0;
    this.selectedQuickhackIndex = 0;
    this.hatchCooldown = 0;
    this.hoveredPickup = null;
    this.lockedDoorNoticeCooldown = 0;
    this.tradeNoticeCooldown = 0;
    this.pendingScriptId = null;
    this.dismissedScriptIds = [];
    this.currentEnemySlow = 0;
    this.chronoResisted = false;
    this.layer = 'REAL';
    this.layerCooldownTimer = 0;
    this.netNoticeCooldown = 0;
    this.damageBuffer = 0;
    this.camera = {
      x: this.player.x,
      y: this.player.y,
      zoom:
        this.effectiveCameraMode === 'DYNAMIC'
          ? 1.28
          : this.effectiveCameraMode === 'FULLSCREEN'
          ? 1.16
          : 1.0,
      slideX: 0,
      slideY: 0,
    };

    sound.setSector(1, false);
    sound.setFloorMusic(1);
    sound.setRoomAcoustics(1, room.type, false);
    sound.unlockAndStartMusic('EXPLORE');
    sound.setChronoMuffle(false);
    this.startSceneTransition('START');
    this.setGameState('PLAYING');
    this.persistRun();
  }

  public persistRun(): boolean {
    if (this.gameState === 'GAME_OVER' || this.gameState === 'VICTORY') return false;
    const payload: SerializedRunSave = {
      version: 3,
      savedAt: Date.now(),
      buildId: this.buildId,
      difficultyId: this.difficultyId,
      isEndless: this.isEndless,
      sectorMutation: this.sectorMutation,
      runDuration: this.runDuration,
      selectedQuickhackIndex: this.selectedQuickhackIndex,
      player: {
        ...this.player,
        chronoActive: false,
        dashTimer: 0,
        dashHitIds: [],
      },
      floor: this.floor,
    };
    const ok = saveActiveRun(payload);
    if (ok) this.callbacks.onSaveChanged?.();
    return ok;
  }

  private computeMusicMode(): 'MENU' | 'EXPLORE' | 'COMBAT' | 'BOSS' {
    if (this.gameState === 'TITLE_MENU') return 'MENU';
    const room = this.currentRoom;
    if (!room.cleared && room.enemies.length > 0) {
      if (room.type === 'BOSS' || room.enemies.some((e) => e.isBoss)) return 'BOSS';
      return 'COMBAT';
    }
    return 'EXPLORE';
  }

  public setGameState(next: GameState) {
    this.gameState = next;
    if (next === 'TITLE_MENU') {
      sound.setMusicMode('MENU');
      sound.setChronoMuffle(false);
    } else if (next === 'PAUSED') {
      this.persistRun();
    } else if (next === 'PLAYING') {
      sound.setMusicMode(this.computeMusicMode());
      sound.setChronoMuffle(this.player.chronoActive);
    }
    this.callbacks.onGameStateChange(next);
    this.emitHud();
  }

  public get currentRoom(): RoomData {
    return this.floor.rooms[this.floor.currentRoomKey];
  }

  private showBanner(msg: string, duration = 2.6) {
    this.bannerMessage = msg;
    this.bannerTimer = duration;
  }

  private addShake(intensity: number, duration = 0.14) {
    const mult = this.settings.shakeIntensity;
    if (mult <= 0) return;
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity * mult);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1.0) {
    this.floatingTexts.push({
      x,
      y,
      vy: -38,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
      scale,
    });
  }

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    speed = 180,
    shape: Particle['shape'] = 'CIRCLE',
    size = 4
  ) {
    // Cosmetic flakes can be switched off, and low quality halves the budget.
    if (!this.settings.showEffects || this.settings.ultraLowSpec) return;
    const budget =
      this.settings.graphicsQuality === 'LOW'
        ? Math.ceil(count * 0.45)
        : this.settings.graphicsQuality === 'MEDIUM'
        ? Math.ceil(count * 0.75)
        : count;
    for (let i = 0; i < budget; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      const maxLife = 0.22 + Math.random() * 0.28;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: size * (0.7 + Math.random() * 0.7),
        color,
        life: maxLife,
        maxLife,
        drag: 0.92,
        shape,
      });
    }
  }

  public toggleChrono() {
    if (this.gameState !== 'PLAYING') return;
    sound.unlockAndStartMusic(this.computeMusicMode());

    if (this.player.chronoActive) {
      this.player.chronoActive = false;
      sound.playChronoToggle(false);
      sound.setChronoMuffle(false);
    } else if (this.player.chronoEnergy >= 12) {
      this.player.chronoActive = true;
      sound.playChronoToggle(true);
      sound.setChronoMuffle(true);
      this.spawnFloatingText(this.player.x, this.player.y - 28, 'ХРОНО-СПИРАЛЬ', '#22D3EE', 1.1);
      this.particles.push({
        x: this.player.x,
        y: this.player.y,
        vx: 0,
        vy: 0,
        size: 95,
        color: '#22D3EE',
        life: 0.28,
        maxLife: 0.28,
        drag: 1,
        shape: 'RING',
      });
    } else {
      this.spawnFloatingText(this.player.x, this.player.y - 24, 'МАЛО ЗАРЯДА!', '#94A3B8', 0.9);
    }
    this.emitHud();
  }

  public toggleCyberdeckOverlay() {
    if (this.gameState === 'PLAYING') {
      // The next right-stick input plants the targeting cursor on Wolf first.
      this.gamepadCursorInitialized = false;
      this.setGameState('CYBERDECK_OVERLAY');
    } else if (this.gameState === 'CYBERDECK_OVERLAY') {
      this.setGameState('PLAYING');
    }
  }

  /** Select a script in the open deck without uploading it. */
  public selectQuickhackSlot(slotIdx: number) {
    if (this.gameState !== 'CYBERDECK_OVERLAY') return;
    const count = this.player.quickhacks.length;
    if (count === 0) return;
    const idx = ((slotIdx % count) + count) % count;
    if (idx === this.selectedQuickhackIndex) return;
    this.selectedQuickhackIndex = idx;
    this.emitHud();
  }

  /** Cycle deck selection left/right; selection itself never spends RAM. */
  public cycleQuickhack(direction: number) {
    this.selectQuickhackSlot(this.selectedQuickhackIndex + (direction < 0 ? -1 : 1));
  }

  /** Upload the currently highlighted script at the cursor. */
  public applySelectedQuickhack() {
    if (this.gameState !== 'CYBERDECK_OVERLAY') return;
    this.castQuickhackSlot(this.selectedQuickhackIndex, true);
  }

  public cycleWeapon() {
    if (this.player.unlockedWeapons.length <= 1) return;
    const idx = this.player.unlockedWeapons.indexOf(this.player.weapon);
    const next = this.player.unlockedWeapons[(idx + 1) % this.player.unlockedWeapons.length];
    this.player.weapon = next;
    this.spawnFloatingText(
      this.player.x,
      this.player.y - 26,
      WEAPONS[next].name,
      WEAPONS[next].color,
      1
    );
    sound.playPickup(false);
    this.emitHud();
  }

  public selectWeapon(w: WeaponId) {
    if (!this.player.unlockedWeapons.includes(w)) return;
    this.player.weapon = w;
    this.emitHud();
  }

  public triggerDash() {
    if (this.gameState !== 'PLAYING') return;
    if (this.player.dashCooldown > 0 || this.player.dashTimer > 0) return;

    let dx = this.joystickVector.x + this.inputMove.x + this.gamepadMove.x;
    let dy = this.joystickVector.y + this.inputMove.y + this.gamepadMove.y;

    if (Math.hypot(dx, dy) < 0.05) {
      dx = Math.cos(this.player.aimAngle);
      dy = Math.sin(this.player.aimAngle);
    } else {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;
    }

    this.player.dashDirX = dx;
    this.player.dashDirY = dy;
    this.player.dashTimer = 0.16;
    this.player.dashCooldown =
      this.player.dashMaxCooldown * this.getAugmentProfile().dashCooldownMult;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.24);
    this.player.dashHitIds = [];

    sound.playDash();
    this.spawnParticles(this.player.x, this.player.y, 10, '#94A3B8', 140, 'CIRCLE', 4);

    if (this.hasImplant('shock_claws')) {
      this.particles.push({
        x: this.player.x,
        y: this.player.y,
        vx: 0,
        vy: 0,
        size: 105,
        color: '#38BDF8',
        life: 0.25,
        maxLife: 0.25,
        drag: 1,
        shape: 'RING',
      });
      for (const e of [...this.currentRoom.enemies]) {
        if (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= 105 + e.radius) {
          this.damageEnemy(e, 26, true, '#38BDF8');
          e.shockedTimer = Math.max(e.shockedTimer, 1.3);
        }
      }
    }
  }

  public castQuickhackSlot(slotIdx: number, closeOverlayIfOpen = true) {
    if (this.gameState !== 'PLAYING' && this.gameState !== 'CYBERDECK_OVERLAY') return;
    const qId = this.player.quickhacks[slotIdx];
    if (!qId) return;
    this.selectedQuickhackIndex = slotIdx;

    const q = QUICKHACKS[qId];
    const cd = this.player.quickhackCooldowns[qId] ?? 0;
    if (cd > 0) {
      this.spawnFloatingText(this.player.x, this.player.y - 26, 'ПЕРЕЗАРЯДКА ОЗУ', '#94A3B8', 0.9);
      return;
    }
    if (this.player.ram < q.ramCost) {
      this.spawnFloatingText(this.player.x, this.player.y - 26, 'НЕ ХВАТАЕТ ОЗУ!', '#EF4444', 0.95);
      return;
    }

    const room = this.currentRoom;
    let tx = q.targetType === 'SELF' ? this.player.x : this.mouseX;
    let ty = q.targetType === 'SELF' ? this.player.y : this.mouseY;

    // Touch has no cursor: snap targeted scripts to the nearest visible hostile.
    if (this.mobileViewport && q.targetType !== 'SELF') {
      const autoTarget = room.enemies
        .filter((e) => this.enemyInLayer(e, this.layer))
        .sort(
          (a, b) =>
            Math.hypot(a.x - this.player.x, a.y - this.player.y) -
            Math.hypot(b.x - this.player.x, b.y - this.player.y)
        )[0];
      if (autoTarget) {
        tx = autoTarget.x;
        ty = autoTarget.y;
      }
    }

    let inAoe = room.enemies
      .filter((e) => this.enemyInLayer(e, this.layer))
      .filter((e) => Math.hypot(e.x - tx, e.y - ty) <= q.aoeRadius + e.radius)
      .sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty));

    // Outside the tactical overlay keep the old convenience fallback; inside it the
    // cursor is authoritative so the player can deliberately aim at empty space.
    if (
      q.targetType !== 'SELF' &&
      inAoe.length === 0 &&
      room.enemies.length > 0 &&
      closeOverlayIfOpen &&
      this.gameState !== 'CYBERDECK_OVERLAY'
    ) {
      const nearestToWolf = room.enemies
        .filter((e) => this.enemyInLayer(e, this.layer))
        .sort(
          (a, b) =>
            Math.hypot(a.x - this.player.x, a.y - this.player.y) -
            Math.hypot(b.x - this.player.x, b.y - this.player.y)
        )[0];
      if (nearestToWolf) {
        tx = nearestToWolf.x;
        ty = nearestToWolf.y;
        inAoe = room.enemies
          .filter((e) => this.enemyInLayer(e, this.layer))
          .filter((e) => Math.hypot(e.x - tx, e.y - ty) <= q.aoeRadius + e.radius)
          .sort((a, b) => Math.hypot(a.x - tx, a.y - ty) - Math.hypot(b.x - tx, b.y - ty));
      }
    }

    if (q.targetType === 'SINGLE_ENEMY' && inAoe.length === 0) {
      this.spawnFloatingText(this.player.x, this.player.y - 24, 'НЕТ ЦЕЛИ В КОМНАТЕ', '#F59E0B', 0.85);
      return;
    }

    this.player.ram -= q.ramCost;
    this.player.quickhackCooldowns[qId] = q.cooldown;
    sound.playQuickhack();

    // Neural Feedback implant bonus
    if (this.hasImplant('neural_feedback')) {
      this.player.chronoEnergy = Math.min(
        this.player.maxChronoEnergy,
        this.player.chronoEnergy + 15
      );
      this.player.neuroBuffTimer = 4.0;
    }

    this.particles.push({
      x: tx,
      y: ty,
      vx: 0,
      vy: 0,
      size: q.aoeRadius,
      color: q.color,
      life: 0.34,
      maxLife: 0.34,
      drag: 1,
      shape: 'RING',
    });

    if (qId === 'optic_reboot') {
      for (const e of inAoe) {
        e.blindTimer = 4.5;
        e.telegraphTimer = 0;
        e.chronoActiveTimer = 0;
        if (e.hackUploadTimer > 0) {
          e.hackUploadTimer = 0;
          e.hackType = null;
          this.spawnFloatingText(e.x, e.y - 38, 'ВЗЛОМ ПРЕРВАН!', '#22D3EE', 1.0);
        }
        this.spawnFloatingText(e.x, e.y - 20, 'СБОЙ ОПТИКИ!', q.color, 0.95);
      }
      if (inAoe.length === 0) {
        this.spawnFloatingText(tx, ty, 'ИМПУЛЬС ОПТИКИ', q.color, 0.85);
      }
    } else if (qId === 'short_circuit') {
      const primary = inAoe[0];
      const chained = room.enemies
        .filter((e) => this.enemyInLayer(e, this.layer))
        .filter((e) => e.id !== primary.id && Math.hypot(e.x - primary.x, e.y - primary.y) <= 170)
        .slice(0, 2);
      const targets = [primary, ...chained];
      for (const t of targets) {
        const dmg = t.type === 'DRONE' ? 110 : 54;
        t.shockedTimer = 2.1;
        t.chronoActiveTimer = 0;
        t.hackUploadTimer = 0;
        t.hackType = null;
        if (t.energyShield > 0) t.energyShield = 0;
        this.damageEnemy(t, dmg, true, q.color);
        this.spawnParticles(t.x, t.y, 12, '#38BDF8', 200, 'SPARK', 4);
      }
      this.spawnFloatingText(primary.x, primary.y - 24, 'КОРОТКОЕ ЗАМЫКАНИЕ!', q.color, 1.05);
    } else if (qId === 'cyberpsychosis') {
      const target = inAoe.find((e) => !e.isBoss) ?? inAoe[0];
      if (target.isBoss) {
        target.shockedTimer = 1.6;
        target.chronoActiveTimer = 0;
        target.hackUploadTimer = 0;
        target.hackType = null;
        this.damageEnemy(target, 75, true, q.color);
        this.spawnFloatingText(target.x, target.y - 34, 'СБОЙ ПРОШИВКИ!', q.color, 1.1);
      } else {
        target.hackedAllyTimer = 9.0;
        target.telegraphTimer = 0;
        target.chronoActiveTimer = 0;
        target.hackUploadTimer = 0;
        target.hackType = null;
        this.spawnFloatingText(target.x, target.y - 24, 'КИБЕРПСИХОЗ!', q.color, 1.1);
      }
    } else if (qId === 'detonate_grenade') {
      const target = inAoe[0];
      target.hackUploadTimer = 0;
      target.hackType = null;
      this.triggerExplosion(target.x, target.y, 115, 95, true);
      this.spawnFloatingText(target.x, target.y - 24, 'ДЕТОНАЦИЯ!', q.color, 1.15);
    } else if (qId === 'emp_pulse') {
      let clearedBullets = 0;
      this.projectiles = this.projectiles.filter((p) => {
        if (p.owner === 'enemy' && Math.hypot(p.x - this.player.x, p.y - this.player.y) <= q.aoeRadius) {
          clearedBullets++;
          this.spawnParticles(p.x, p.y, 3, '#22D3EE', 90, 'SPARK', 3);
          return false;
        }
        return true;
      });
      // Also cleanse active remote hack debuffs on Wolf!
      this.player.jamTimer = 0;
      this.player.ramLockTimer = 0;
      this.player.servoLockTimer = 0;
      for (const e of [...room.enemies]) {
        if (!this.enemyInLayer(e, this.layer)) continue;
        if (Math.hypot(e.x - this.player.x, e.y - this.player.y) <= q.aoeRadius + e.radius) {
          e.shockedTimer = 2.1;
          e.chronoActiveTimer = 0;
          e.hackUploadTimer = 0;
          e.hackType = null;
          if (e.energyShield > 0) e.energyShield = 0;
          this.damageEnemy(e, 30, true, q.color);
        }
      }
      this.spawnFloatingText(
        this.player.x,
        this.player.y - 28,
        clearedBullets > 0 ? `ЭМИ: -${clearedBullets} ПУЛЬ` : 'ЭМИ-ВОЛНА!',
        q.color,
        1.05
      );
    } else if (qId === 'ram_siphon') {
      for (const e of inAoe) {
        e.markedTimer = 10.0;
        this.spawnFloatingText(e.x, e.y - 20, 'МЕТКА ОЗУ', q.color, 0.95);
      }
    } else if (qId === 'neural_overclock') {
      this.player.overclockTimer = 7.0;
      this.player.chronoEnergy = Math.min(this.player.maxChronoEnergy, this.player.chronoEnergy + 20);
      this.spawnFloatingText(this.player.x, this.player.y - 30, 'НЕЙРО-РАЗГОН!', q.color, 1.1);
    } else if (qId === 'swarm_protocol') {
      const volleyTargets = (inAoe.length > 0
        ? inAoe
        : room.enemies.filter((e) => this.enemyInLayer(e, this.layer))
      ).slice(0, 5);
      volleyTargets.forEach((t, i) => {
        const a = Math.atan2(t.y - this.player.y, t.x - this.player.x) + (i - 2) * 0.09;
        this.projectiles.push({
          id: allocId(),
          owner: 'player',
          x: this.player.x,
          y: this.player.y,
          vx: Math.cos(a) * 540,
          vy: Math.sin(a) * 540,
          radius: 4,
          damage: 48,
          color: q.color,
          life: 2.6,
          maxLife: 2.6,
          piercing: false,
          hitEnemyIds: [],
          bouncesLeft: 1,
          homing: true,
          cryo: false,
          toxic: false,
          explosive: false,
          trail: [],
        });
      });
      this.spawnFloatingText(this.player.x, this.player.y - 30, `РОЙ: ${volleyTargets.length} РАКЕТ`, q.color, 1.1);
    } else if (qId === 'system_crash') {
      const target = inAoe[0];
      target.energyShield = 0;
      target.chronoActiveTimer = 0;
      target.hackUploadTimer = 0;
      target.hackType = null;
      target.shockedTimer = Math.max(target.shockedTimer, 3.0);
      if (!target.isBoss && target.hp <= target.maxHp * 0.25) {
        this.damageEnemy(target, target.hp + 1, true, q.color);
        this.spawnFloatingText(target.x, target.y - 32, 'ИСПОЛНЕНО!', q.color, 1.2);
      } else {
        this.damageEnemy(target, 120, true, q.color);
        this.spawnFloatingText(target.x, target.y - 32, 'КРАХ СИСТЕМЫ!', q.color, 1.1);
      }
    } else if (qId === 'mirror_field') {
      this.player.reflectTimer = 5.0;
      this.particles.push({
        x: this.player.x,
        y: this.player.y,
        vx: 0,
        vy: 0,
        size: 190,
        color: q.color,
        life: 0.45,
        maxLife: 0.45,
        drag: 1,
        shape: 'RING',
      });
      this.spawnFloatingText(this.player.x, this.player.y - 30, 'ЗЕРКАЛЬНОЕ ПОЛЕ!', q.color, 1.1);
    } else if (qId === 'gravity_well') {
      let pulled = 0;
      for (const e of [...room.enemies]) {
        if (!this.enemyInLayer(e, this.layer)) continue;
        if (Math.hypot(e.x - tx, e.y - ty) > q.aoeRadius + e.radius) continue;
        const pull = e.isBoss ? 0.18 : 0.62;
        e.x += (tx - e.x) * pull;
        e.y += (ty - e.y) * pull;
        e.frozenTimer = Math.max(e.frozenTimer, 1.4);
        e.chronoActiveTimer = 0;
        pulled++;
        this.damageEnemy(e, 20, true, q.color);
      }
      this.spawnFloatingText(tx, ty - 24, `ВОРОНКА: ${pulled}`, q.color, 1.05);
    } else if (qId === 'cryo_storm') {
      let frozenMarked = 0;
      for (const e of inAoe) {
        const wasFrozen = e.frozenTimer > 0.2;
        e.frozenTimer = Math.max(e.frozenTimer, 2.4);
        this.damageEnemy(e, Math.round(44 * (wasFrozen ? 2 : 1)), true, q.color);
        if (wasFrozen) frozenMarked++;
        this.spawnParticles(e.x, e.y, 7, '#67E8F9', 170, 'SPARK', 3);
      }
      this.spawnFloatingText(
        tx,
        ty - 26,
        frozenMarked > 0 ? `КРИО-ШТОРМ ×2 (${frozenMarked})` : 'КРИО-ШТОРМ!',
        q.color,
        1.1
      );
    } else if (qId === 'neural_bleed') {
      for (const e of inAoe) {
        e.poisonTimer = Math.max(e.poisonTimer, 10);
        e.poisonTickTimer = 0.4;
        e.markedTimer = Math.max(e.markedTimer, 10);
        this.damageEnemy(e, 12, true, q.color);
        this.spawnFloatingText(e.x, e.y - 22, 'НЕЙРО-ЯД', q.color, 0.95);
      }
    } else if (qId === 'ghost_step') {
      const room = this.currentRoom;
      const ox = this.player.x;
      const oy = this.player.y;
      let dx = tx - ox;
      let dy = ty - oy;
      const dist = Math.hypot(dx, dy);
      if (dist > q.range) {
        dx = (dx / dist) * q.range;
        dy = (dy / dist) * q.range;
      }
      const nx = Math.max(WALL_THICKNESS + this.player.radius + 8, Math.min(ROOM_W - WALL_THICKNESS - this.player.radius - 8, ox + dx));
      const ny = Math.max(WALL_THICKNESS + this.player.radius + 8, Math.min(ROOM_H - WALL_THICKNESS - this.player.radius - 8, oy + dy));
      // EMP pop at the departure point before Wolf blinks away.
      this.projectiles = this.projectiles.filter((proj) => {
        if (proj.owner !== 'enemy') return true;
        if (Math.hypot(proj.x - ox, proj.y - oy) > 100) return true;
        this.spawnParticles(proj.x, proj.y, 3, q.color, 120, 'SPARK', 3);
        return false;
      });
      for (const e of [...room.enemies]) {
        if (!this.enemyInLayer(e, this.layer)) continue;
        if (Math.hypot(e.x - ox, e.y - oy) > 105 + e.radius) continue;
        e.shockedTimer = Math.max(e.shockedTimer, 1.2);
        this.damageEnemy(e, 35, true, q.color);
      }
      this.afterimages.push({
        x: ox,
        y: oy,
        aimAngle: this.player.aimAngle,
        life: 0.34,
        maxLife: 0.34,
        color: q.color,
      });
      this.spawnParticles(ox, oy, 16, q.color, 220, 'RING', 4);
      this.player.x = nx;
      this.player.y = ny;
      this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.7);
      this.camera.x = nx;
      this.camera.y = ny;
      this.spawnParticles(nx, ny, 14, q.color, 180, 'SPARK', 4);
      this.spawnFloatingText(nx, ny - 30, 'ПРИЗРАЧНЫЙ ШАГ', q.color, 1.1);
    } else if (qId === 'blackwall_breach') {
      const target = inAoe[0];
      target.energyShield = 0;
      target.chronoActiveTimer = 0;
      target.chronoCooldownTimer = 0;
      target.cloakTimer = 0;
      target.hackUploadTimer = 0;
      target.hackType = null;
      target.shockedTimer = Math.max(target.shockedTimer, 2.0);
      const wasAlive = target.hp > 0;
      this.damageEnemy(target, 96, true, q.color);
      this.spawnFloatingText(target.x, target.y - 32, 'ВЗЛОМ ЧЁРНОЙ СТЕНЫ', q.color, 1.15);
      if (wasAlive && target.hp <= 0) {
        this.addShake(9, 0.18);
        for (const e of [...room.enemies]) {
          if (!this.enemyInLayer(e, this.layer)) continue;
          if (Math.hypot(e.x - target.x, e.y - target.y) > 165 + e.radius) continue;
          e.shockedTimer = Math.max(e.shockedTimer, 1.5);
          e.poisonTimer = Math.max(e.poisonTimer, 5);
          this.damageEnemy(e, 65, true, q.color);
          this.spawnFloatingText(e.x, e.y - 24, 'БЕЛЫЙ ШУМ', '#F43F5E', 1.0);
        }
      }
    } else if (qId === 'synaptic_blackout') {
      for (const e of inAoe) {
        e.blindTimer = Math.max(e.blindTimer, 6);
        e.frozenTimer = Math.max(e.frozenTimer, 1.8);
        e.attackCooldown = Math.max(e.attackCooldown, 2.4);
        e.telegraphTimer = 0;
        if (e.hackUploadTimer > 0) {
          e.hackUploadTimer = 0;
          e.hackType = null;
        }
        this.spawnFloatingText(e.x, e.y - 20, 'БЛЭКАУТ', q.color, 0.95);
      }
      if (inAoe.length === 0) {
        this.spawnFloatingText(tx, ty, 'БЛЭКАУТ', q.color, 0.9);
      }
    } else if (qId === 'orbital_strike') {
      this.addShake(14, 0.32);
      this.particles.push({
        x: tx,
        y: ty,
        vx: 0,
        vy: 0,
        size: q.aoeRadius * 2.1,
        color: q.color,
        life: 0.4,
        maxLife: 0.4,
        drag: 1,
        shape: 'RING',
      });
      for (const e of inAoe) {
        e.markedTimer = Math.max(e.markedTimer, 6);
        this.damageEnemy(e, 170, true, q.color);
        this.spawnParticles(e.x, e.y, 14, '#FDE047', 260, 'SPARK', 4);
      }
      this.spawnFloatingText(tx, ty - 30, 'ОРБИТАЛЬНЫЙ ЗАЛП', q.color, 1.25);
    }

    if (closeOverlayIfOpen && this.gameState === 'CYBERDECK_OVERLAY') {
      this.setGameState('PLAYING');
    }
    this.emitHud();
  }

  /** Upload a cyberdeck script, replacing the highlighted slot when all four are full. */
  private collectQuickhack(pk: Pickup) {
    const qId = pk.quickhackId;
    if (!qId) return;
    const p = this.player;
    if (!p.quickhacks.includes(qId)) {
      if (p.quickhacks.length < 4) {
        p.quickhacks.push(qId);
      } else {
        p.quickhacks[this.selectedQuickhackIndex] = qId;
      }
    }
    const q = QUICKHACKS[qId];
    this.showBanner(`Загружен скрипт: ${q.name} — ${q.description}`, 3.2);
    this.spawnParticles(pk.x, pk.y, 16, q.color, 190, 'SPARK', 4);
    sound.playPickup(true);
  }

  /** True while a cyberdeck script waits for the player's take/skip choice. */
  public hasPendingScript(): boolean {
    return this.pendingScriptId !== null;
  }

  /** A / tap on the prompt: upload the waiting script. */
  public acceptPendingScript() {
    if (this.pendingScriptId === null) return;
    const room = this.currentRoom;
    const pk = room.pickups.find((p) => p.id === this.pendingScriptId);
    this.pendingScriptId = null;
    if (pk && pk.type === 'QUICKHACK' && pk.quickhackId) {
      room.pickups = room.pickups.filter((p) => p.id !== pk.id);
      this.collectQuickhack(pk);
      this.hoveredPickup = null;
      this.persistRun();
    }
    this.emitHud();
  }

  /** B / the card's skip button: leave the script on the floor. */
  public dismissPendingScript() {
    if (this.pendingScriptId === null) return;
    if (!this.dismissedScriptIds.includes(this.pendingScriptId)) {
      this.dismissedScriptIds.push(this.pendingScriptId);
    }
    this.pendingScriptId = null;
    this.spawnFloatingText(
      this.player.x,
      this.player.y - 26,
      'СКРИПТ ПРОПУЩЕН',
      '#94A3B8',
      0.85
    );
    this.emitHud();
  }

  /** Melee weapons swing instead of shooting: an arc of neon, not a bullet. */
  private performMeleeSwing(w: WeaponDef) {
    const melee = w.melee;
    if (!melee) return;
    const p = this.player;
    const aug = this.getAugmentProfile();
    const missingHpRatio = this.hasImplant('berserk_heart')
      ? Math.max(0, (p.maxHp - p.hp) / p.maxHp)
      : 0;
    const comboRush = 1 + Math.min(0.24, p.combo * 0.025);
    const rateMult =
      (1 + missingHpRatio * 0.75) *
      comboRush *
      (this.hasImplant('auto_loader') ? 1.15 : 1.0) *
      (p.neuroBuffTimer > 0 ? 1.25 : 1.0) *
      (p.overclockTimer > 0 ? 1.45 : 1.0) *
      (p.jamTimer > 0 ? 0.7 : 1.0) *
      aug.fireRateMult;
    const partMods = weaponPartMods(p.weaponParts?.[p.weapon]);
    const dmgMult =
      (this.hasImplant('falcon_optics') ? 1.15 : 1.0) *
      (1 + missingHpRatio * 0.85) *
      (1 + Math.min(0.18, p.combo * 0.018)) *
      (p.chronoActive && this.hasImplant('sandevistan_mk2') ? 1.25 : 1.0) *
      aug.damageMult *
      partMods.damageMult;

    p.fireCooldown = 1 / (w.fireRate * rateMult * partMods.fireRateMult);
    p.recoilOffset = 4;
    this.addShake(w.recoilShake, 0.1);
    sound.playMelee(melee.killStyle, p.chronoActive, p.x, p.y);

    const room = this.currentRoom;
    const angleTo = (x: number, y: number) => Math.atan2(y - p.y, x - p.x);
    const angleDiff = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

    const targets = room.enemies
      .filter((e) => this.enemyInLayer(e, this.layer))
      .filter((e) => {
        const dx = e.x - p.x;
        const dy = e.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > melee.reach + e.radius) return false;
        const slack = Math.atan2(e.radius, Math.max(20, dist));
        return Math.abs(angleDiff(angleTo(e.x, e.y), p.aimAngle)) <= melee.arc / 2 + slack;
      });

    // Draw the swing itself: a comet of neon sparks along the arc.
    const sparkColor =
      melee.killStyle === 'CRUSH'
        ? '#A855F7'
        : melee.killStyle === 'HARVEST'
        ? '#FB7185'
        : melee.killStyle === 'CHAIN'
        ? '#38BDF8'
        : melee.killStyle === 'ECHO'
        ? '#F0ABFC'
        : melee.killStyle === 'VAPOR'
        ? '#8B5CF6'
        : melee.killStyle === 'PULSE'
        ? '#FDE047'
        : melee.killStyle === 'LEECH'
        ? '#F87171'
        : '#22D3EE';
    for (let i = 0; i < 9; i++) {
      const a = p.aimAngle - melee.arc / 2 + (melee.arc * i) / 8;
      const r = melee.reach * 0.72;
      this.particles.push({
        x: p.x + Math.cos(a) * r,
        y: p.y + Math.sin(a) * r,
        vx: Math.cos(a) * 90,
        vy: Math.sin(a) * 90,
        size: 6,
        color: sparkColor,
        life: 0.24,
        maxLife: 0.24,
        drag: 0.86,
        shape: 'SPARK',
      });
    }
    this.particles.push({
      x: p.x,
      y: p.y,
      vx: 0,
      vy: 0,
      size: melee.reach * 1.3,
      color: sparkColor,
      life: 0.22,
      maxLife: 0.22,
      drag: 1,
      shape: 'RING',
    });

    const killed: EnemyState[] = [];
    for (const t of targets) {
      const wasAlive = t.hp > 0;
      this.damageEnemy(t, Math.round(w.damage * dmgMult), true, sparkColor);
      if (wasAlive && t.hp <= 0) killed.push(t);
    }

    if (melee.killStyle === 'CUT') {
      // The blade also cuts incoming rounds out of the air.
      this.projectiles = this.projectiles.filter((proj) => {
        if (proj.owner !== 'enemy') return true;
        const dist = Math.hypot(proj.x - p.x, proj.y - p.y);
        if (dist > melee.reach + 16) return true;
        const slack = Math.atan2(proj.radius, Math.max(16, dist));
        if (Math.abs(angleDiff(angleTo(proj.x, proj.y), p.aimAngle)) > melee.arc / 2 + slack)
          return true;
        this.spawnParticles(proj.x, proj.y, 3, '#22D3EE', 140, 'SPARK', 3);
        return false;
      });
      for (const k of killed) {
        this.spawnFloatingText(k.x, k.y - 30, 'РАЗРЕЗ', '#22D3EE', 1.15);
        for (let i = 0; i < 5; i++) {
          this.spawnParticles(k.x, k.y, 3, '#67E8F9', 220, 'SPARK', 4);
        }
      }
    } else if (melee.killStyle === 'CRUSH') {
      for (const t of targets) {
        if (t.hp <= 0) continue;
        const a = angleTo(t.x, t.y);
        t.x += Math.cos(a) * 30;
        t.y += Math.sin(a) * 30;
        t.frozenTimer = Math.max(t.frozenTimer, 0.5);
      }
      for (const k of killed) {
        this.spawnFloatingText(k.x, k.y - 30, 'СХЛОПЫВАНИЕ', '#A855F7', 1.2);
        this.addShake(7, 0.12);
        for (const e of [...room.enemies]) {
          if (e === k || !this.enemyInLayer(e, this.layer)) continue;
          const d = Math.hypot(e.x - k.x, e.y - k.y);
          if (d > 155) continue;
          const a = Math.atan2(k.y - e.y, k.x - e.x);
          e.x += Math.cos(a) * (155 - d) * 0.75;
          e.y += Math.sin(a) * (155 - d) * 0.75;
          this.damageEnemy(e, 34, true, '#A855F7');
        }
        this.particles.push({
          x: k.x,
          y: k.y,
          vx: 0,
          vy: 0,
          size: 170,
          color: '#A855F7',
          life: 0.3,
          maxLife: 0.3,
          drag: 1,
          shape: 'RING',
        });
      }
    } else if (melee.killStyle === 'HARVEST') {
      if (killed.length > 0) {
        p.hp = Math.min(p.maxHp, p.hp + killed.length);
        p.ram = Math.min(p.maxRam, p.ram + killed.length * 0.5);
        this.spawnFloatingText(
          p.x,
          p.y - 30,
          `ЖАТВА +${killed.length} ХП`,
          '#FB7185',
          1.1
        );
      }
      for (const k of killed) {
        this.spawnFloatingText(k.x, k.y - 30, 'СНОП', '#FB7185', 1.05);
        this.spawnParticles(k.x, k.y, 10, '#FB7185', 180, 'CIRCLE', 3);
      }
    } else if (melee.killStyle === 'CHAIN' && targets.length > 0) {
      const primary = targets[0];
      const chained = room.enemies
        .filter((e) => this.enemyInLayer(e, this.layer))
        .filter((e) => !targets.includes(e))
        .filter((e) => Math.hypot(e.x - primary.x, e.y - primary.y) <= 165)
        .slice(0, 2);
      for (const c of chained) {
        c.shockedTimer = Math.max(c.shockedTimer, 1.4);
        if (c.hackUploadTimer > 0) {
          c.hackUploadTimer = 0;
          c.hackType = null;
        }
        this.damageEnemy(c, Math.round(w.damage * 0.6 * dmgMult), true, '#38BDF8');
        this.spawnParticles(c.x, c.y, 8, '#38BDF8', 200, 'SPARK', 3);
      }
      for (const k of killed) {
        this.spawnFloatingText(k.x, k.y - 30, 'РАЗРЯД', '#38BDF8', 1.1);
        this.triggerExplosion(k.x, k.y, 96, 40, true);
      }
    } else if (melee.killStyle === 'ECHO') {
      // The swing repeats: a second, fainter arc follows the first blade.
      const echoKilled: EnemyState[] = [];
      for (const t of targets) {
        if (t.hp <= 0) continue;
        const before = t.hp;
        this.damageEnemy(t, Math.round(w.damage * 0.55 * dmgMult), true, '#F0ABFC');
        if (before > 0 && t.hp <= 0) echoKilled.push(t);
      }
      this.particles.push({
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        size: melee.reach * 1.45,
        color: '#F0ABFC',
        life: 0.34,
        maxLife: 0.34,
        drag: 1,
        shape: 'RING',
      });
      for (const k of echoKilled) {
        this.spawnFloatingText(k.x, k.y - 30, 'ЭХО', '#F0ABFC', 1.1);
        this.spawnParticles(k.x, k.y, 8, '#F0ABFC', 210, 'SPARK', 3);
      }
      if (targets.length > 0) {
        this.spawnFloatingText(p.x, p.y - 34, 'ДВОЙНОЙ УДАР', '#F0ABFC', 0.95);
      }
    } else if (melee.killStyle === 'VAPOR') {
      if (killed.length > 0) {
        p.dashCooldown = 0;
        p.ram = Math.min(p.maxRam, p.ram + killed.length * 0.35);
      }
      for (const k of killed) {
        this.spawnFloatingText(k.x, k.y - 30, 'СТИРАНИЕ', '#8B5CF6', 1.2);
        this.particles.push({
          x: k.x,
          y: k.y,
          vx: 0,
          vy: 0,
          size: 132,
          color: '#8B5CF6',
          life: 0.3,
          maxLife: 0.3,
          drag: 1,
          shape: 'RING',
        });
        for (const e of [...room.enemies]) {
          if (e === k || !this.enemyInLayer(e, this.layer)) continue;
          const d = Math.hypot(e.x - k.x, e.y - k.y);
          if (d > 118) continue;
          this.damageEnemy(e, 26, true, '#8B5CF6');
          e.frozenTimer = Math.max(e.frozenTimer, 0.25);
        }
      }
      if (killed.length > 0) {
        this.spawnFloatingText(p.x, p.y - 34, 'РЫВОК ГОТОВ', '#A78BFA', 0.95);
      }
    } else if (melee.killStyle === 'PULSE') {
      // A shockwave: everything near is stunned and enemy rounds are swatted down.
      for (const e of [...room.enemies]) {
        if (!this.enemyInLayer(e, this.layer)) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d > melee.reach + 60) continue;
        e.frozenTimer = Math.max(e.frozenTimer, 0.6);
      }
      this.projectiles = this.projectiles.filter((proj) => {
        if (proj.owner !== 'enemy') return true;
        if (Math.hypot(proj.x - p.x, proj.y - p.y) > melee.reach + 70) return true;
        this.spawnParticles(proj.x, proj.y, 3, '#FDE047', 150, 'SPARK', 3);
        return false;
      });
      this.particles.push({
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        size: melee.reach * 1.7,
        color: '#FDE047',
        life: 0.3,
        maxLife: 0.3,
        drag: 1,
        shape: 'RING',
      });
      this.addShake(5, 0.09);
      for (const k of killed) {
        this.spawnFloatingText(k.x, k.y - 30, 'ИМПУЛЬС', '#FDE047', 1.1);
        this.spawnParticles(k.x, k.y, 7, '#FEF08A', 200, 'SPARK', 3);
      }
    } else if (melee.killStyle === 'LEECH') {
      if (targets.length > 0) {
        const heal = targets.length * 0.5;
        p.hp = Math.min(p.maxHp, p.hp + heal);
        p.ram = Math.min(p.maxRam, p.ram + targets.length * 0.25);
        this.spawnFloatingText(
          p.x,
          p.y - 34,
          `ВЫТЯЖКА +${heal.toFixed(1)} ХП`,
          '#F87171',
          1.0
        );
        for (const t of targets) {
          this.spawnParticles(t.x, t.y, 6, '#F87171', 160, 'SPARK', 3);
        }
      }
      for (const k of killed) {
        this.spawnFloatingText(k.x, k.y - 30, 'ВЫПИТ', '#FCA5A5', 1.05);
        p.ram = Math.min(p.maxRam, p.ram + 0.5);
      }
    }
  }

  private applyImplantStatBonuses(id: ImplantId, silent = false) {
    if (id === 'titanium_ribs') {
      this.player.shield += 4;
    } else if (id === 'mag_collector') {
      this.player.maxRam += 2;
      this.player.ram = Math.min(this.player.maxRam, this.player.ram + 2);
    } else if (id === 'overclock_deck') {
      this.player.maxRam += 4;
      this.player.ram = Math.min(this.player.maxRam, this.player.ram + 4);
      this.player.ramRegenRate += 0.35;
    } else if (id === 'chrono_capacitor') {
      this.player.maxChronoEnergy += 40;
      this.player.chronoEnergy = this.player.maxChronoEnergy;
    } else if (id === 'bio_capacitor') {
      this.player.maxHp += 2;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
      this.player.dashMaxCooldown = Math.max(0.45, this.player.dashMaxCooldown * 0.82);
    } else if (id === 'emp_shielding') {
      this.player.shield += 2;
      this.player.chillTimer = 0;
    }
    if (!silent) {
      const def = IMPLANTS[id];
      const profile = this.getAugmentProfile();
      const load = `· ячейка ${profile.rigInstalled + 1}/${IMPLANT_CAPACITY} (${RIG_SLOT_LIST.length} разъёмов)`;
      this.showBanner(
        profile.psychosis > 0
          ? `Имплант: ${def.name} ${load}. ПЕРЕГРУЗ: киберпсихоз ${Math.round(profile.psychosis * 100)}% — тело сопротивляется`
          : `Установлен имплант: ${def.name} ${load} — ${def.description}`,
        3.4
      );
    }
  }

  /** Aggregated augmentation bonuses, body strain and cyberpsychosis level. */
  private getAugmentProfile() {
    const augments = this.player.augments ?? {};
    let damageMult = 1;
    let moveMult = 1;
    let fireRateMult = 1;
    let damageTakenMult = 1;
    let dashCooldownMult = 1;
    let chronoRegenMult = 1;
    let nodeDamageMult = 1;
    let healOnKill = 0;
    let strain = 0;
    let implantStrain = 0;

    for (const slot of AUG_SLOT_ORDER) {
      const id = augments[slot];
      if (!id) continue;
      const def = AUGMENTS[id];
      if (!def) continue;
      strain += def.strain;
      const m = def.mods;
      damageMult *= m.damageMult ?? 1;
      moveMult *= m.moveMult ?? 1;
      fireRateMult *= m.fireRateMult ?? 1;
      damageTakenMult *= m.damageTakenMult ?? 1;
      dashCooldownMult *= m.dashCooldownMult ?? 1;
      chronoRegenMult *= m.chronoRegenMult ?? 1;
      nodeDamageMult *= m.nodeDamageMult ?? 1;
      healOnKill += m.healOnKill ?? 0;
    }

    // Every socket is a real implant; the pack does nothing on its own.
    const rig = this.player.implantRig;
    const installed = rigCount(rig);
    const overload = rigOverload(rig);
    implantStrain = overload;
    const capacity = AUG_BASE_CAPACITY;
    const psychosis = Math.min(
      1,
      Math.max(0, (strain - capacity) / 3) + overload * 0.12
    );
    // Cyberpsychosis trades control and clarity for raw output, and every
    // implant past the free sockets drags the body down.
    // Fully wired regions snap into one circuit and hand out a set bonus.
    for (const status of regionRigStatus(rig)) {
      if (!status.synced) continue;
      const bonus = status.def;
      damageMult *= bonus.damageMult ?? 1;
      moveMult *= bonus.moveMult ?? 1;
      fireRateMult *= bonus.fireRateMult ?? 1;
      damageTakenMult *= bonus.damageTakenMult ?? 1;
      dashCooldownMult *= bonus.dashCooldownMult ?? 1;
      chronoRegenMult *= bonus.chronoRegenMult ?? 1;
      nodeDamageMult *= bonus.nodeDamageMult ?? 1;
    }
    damageMult *= 1 + 0.3 * psychosis;
    damageTakenMult *= 1 + 0.07 * overload;
    fireRateMult *= Math.max(0.6, 1 - 0.04 * overload);

    return {
      damageMult,
      moveMult,
      fireRateMult,
      damageTakenMult,
      dashCooldownMult,
      chronoRegenMult,
      nodeDamageMult,
      healOnKill,
      strain,
      implantStrain,
      capacity,
      psychosis,
      rigInstalled: installed,
      rigCapacity: IMPLANT_CAPACITY,
      rigOverload: overload,
    };
  }

  public getPsychosis(): number {
    return this.getAugmentProfile().psychosis;
  }

  /** True while the implant sits in a socket on Wolf's body map. */
  public hasImplant(id: ImplantId): boolean {
    return rigHasImplant(this.player?.implantRig, id);
  }

  /** Drop a freshly acquired implant into the first free matching socket. */
  private autoEquipImplant(id: ImplantId): RigSlotId | null {
    const p = this.player;
    if (!p) return null;
    if (!p.implantRig) p.implantRig = {};
    const slot = firstFreeSlot(p.implantRig, id);
    if (!slot) return null;
    p.implantRig[slot] = id;
    return slot;
  }

  /** Everything the body-map screen needs in one snapshot. */
  public getImplantRigState() {
    const p = this.player;
    const rig = p?.implantRig ?? {};
    const installed = rigCount(rig);
    return {
      rig: { ...rig },
      slots: RIG_SLOT_LIST,
      owned: [...(p?.implants ?? [])],
      installed,
      capacity: IMPLANT_CAPACITY,
      overload: rigOverload(rig),
      free: RIG_SLOT_LIST.length - installed,
    };
  }

  /** Socket an owned implant; a swap puts the displaced one back in the pack. */
  public equipImplant(slotId: RigSlotId, implantId: ImplantId, fromSlot?: RigSlotId): boolean {
    const p = this.player;
    if (!p) return false;
    const slot = RIG_SLOT_BY_ID[slotId];
    if (!slot) return false;
    if (!p.implants.includes(implantId)) return false;
    if (!slotAcceptsImplant(slotId, implantId)) return false;
    if (!p.implantRig) p.implantRig = {};
    if (p.implantRig[slotId] === implantId) return true;
    const syncedBefore = new Set(
      regionRigStatus(p.implantRig)
        .filter((status) => status.synced)
        .map((status) => status.region)
    );
    for (const key of Object.keys(p.implantRig) as RigSlotId[]) {
      if (p.implantRig[key] === implantId) delete p.implantRig[key];
    }
    const displaced = p.implantRig[slotId];
    p.implantRig[slotId] = implantId;
    if (displaced && fromSlot && fromSlot !== slotId && !p.implantRig[fromSlot]) {
      if (RIG_SLOT_BY_ID[fromSlot].accepts.includes(IMPLANT_REGION[displaced])) {
        p.implantRig[fromSlot] = displaced;
      }
    }
    const syncedNow = regionRigStatus(p.implantRig).find(
      (status) => status.synced && !syncedBefore.has(status.region)
    );
    if (syncedNow) {
      sound.playPickup(true);
      this.spawnParticles(this.player.x, this.player.y, 22, '#FBBF24', 210, 'SPARK', 4);
      this.addShake(3.5, 0.16);
      this.showBanner(
        `СИНХРОН ТЕЛА · ${syncedNow.def.name}: ${syncedNow.def.description}`,
        3.2
      );
    }
    sound.playPickup(false);
    this.persistRun();
    this.emitHud();
    return true;
  }

  public unequipImplantSlot(slotId: RigSlotId): boolean {
    const p = this.player;
    if (!p?.implantRig?.[slotId]) return false;
    delete p.implantRig[slotId];
    sound.playPickup(false);
    this.persistRun();
    this.emitHud();
    return true;
  }

  private installAugment(id: AugmentId) {
    const def = AUGMENTS[id];
    if (!def) return;
    if (!this.player.augments) this.player.augments = {};
    const previousId = this.player.augments[def.slot];
    this.player.augments[def.slot] = id;
    const replaced =
      previousId && previousId !== id ? ` Заменён ${AUGMENTS[previousId].name}.` : '';
    const profile = this.getAugmentProfile();
    sound.playPickup(true);
    this.spawnParticles(this.player.x, this.player.y, 18, def.color, 200, 'CIRCLE', 4);

    if (profile.psychosis > 0) {
      sound.playHackWarning();
      this.addShake(6, 0.2);
      this.spawnParticles(this.player.x, this.player.y, 24, '#F43F5E', 240, 'SPARK', 4.5);
      this.showBanner(
        `Аугментация [${def.slotLabel}]: ${def.name} · ${def.bonus} / ${def.drawback}.${replaced} ` +
          `ПЕРЕГРУЗ: киберпсихоз ${Math.round(profile.psychosis * 100)}% — контроль сбоит, урон растёт`,
        4.2
      );
    } else {
      this.showBanner(
        `Аугментация [${def.slotLabel}]: ${def.name} · ${def.bonus} / ${def.drawback}.${replaced} ` +
          `(нагрузка ${profile.strain}/${profile.capacity})`,
        3.6
      );
    }
    this.persistRun();
    this.emitHud();
  }

  private computeEnemyChronoSlow(): { slow: number; resisted: boolean } {
    const room = this.currentRoom;
    const p = this.player;
    // Deeper floors field hotter chrono implants: the same chip slows Wolf far
    // more, until a strong enemy spiral can outpace him completely.
    const chronoScale = 1 + Math.min(0.7, Math.max(0, this.floor.sector - 1) * 0.055);
    let maxSlow = 0;

    for (const e of room.enemies) {
      if (!this.enemyInLayer(e, this.layer)) continue;
      if (e.chronoActiveTimer <= 0 || e.shockedTimer > 0 || e.blindTimer > 0 || e.hackedAllyTimer > 0) {
        continue;
      }
      for (const impId of e.implants) {
        const def = ENEMY_IMPLANTS[impId];
        if (!def.slowPercent || !def.auraRadius) continue;
        const radius = e.isBoss ? def.auraRadius * 1.65 : def.auraRadius;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= radius) {
          maxSlow = Math.max(maxSlow, Math.min(0.82, def.slowPercent * chronoScale));
        }
      }
    }

    if (maxSlow > 0 && (this.hasImplant('emp_shielding') || p.chronoActive)) {
      return { slow: 0, resisted: true };
    }
    return { slow: maxSlow, resisted: false };
  }

  /**
   * Chrono-Spiral starts modest and is upgraded by implants:
   * base 15% slowdown and 1.05x Wolf speed, heatsink = cheaper drain,
   * capacitor = more charge/regen, overdrive = stronger slow + faster Wolf,
   * sandevistan = big endgame slow.
   */
  private getChronoProfile(): {
    worldScale: number;
    playerSpeed: number;
    drain: number;
    regen: number;
    slow: number;
  } {
    const p = this.player;
    const hasOverdrive = this.hasImplant('chrono_overdrive');
    const hasSande = this.hasImplant('sandevistan_mk2');
    const hasHeatsink = this.hasImplant('chrono_heatsink');
    const hasCapacitor = this.hasImplant('chrono_capacitor');

    const slow = Math.min(0.88, 0.15 + (hasOverdrive ? 0.14 : 0) + (hasSande ? 0.18 : 0));
    const playerSpeed = 1.05 + (hasOverdrive ? 0.18 : 0) + (hasSande ? 0.4 : 0);
    const drain = 34 * (hasHeatsink ? 0.65 : 1);
    const regen =
      5.2 *
      (hasHeatsink ? 1.35 : 1) *
      (hasCapacitor ? 1.5 : 1) *
      this.getAugmentProfile().chronoRegenMult;

    return { worldScale: 1 - slow, playerSpeed, drain, regen, slow };
  }

  private updateCamera(realDt: number) {
    const mode = this.effectiveCameraMode;
    const speedMap = {
      SNAPPY: 14.0,
      SMOOTH: 7.5,
      CINEMATIC: 4.2,
    };
    const speed = speedMap[this.settings.cameraSmoothing] ?? 7.5;
    const t = 1 - Math.exp(-speed * realDt);
    const slideDecay = Math.exp(-speed * 1.2 * realDt);

    this.camera.slideX *= slideDecay;
    this.camera.slideY *= slideDecay;
    if (Math.abs(this.camera.slideX) < 0.25) this.camera.slideX = 0;
    if (Math.abs(this.camera.slideY) < 0.25) this.camera.slideY = 0;

    let targetZoom = 1.0;
    let targetX = ROOM_W / 2;
    let targetY = ROOM_H / 2;

    if (mode === 'DYNAMIC') {
      targetZoom = this.player.chronoActive ? 1.36 : 1.28;
    } else if (mode === 'FULLSCREEN') {
      targetZoom = this.player.chronoActive ? 1.23 : 1.16;
    } else {
      targetZoom = this.player.chronoActive ? 1.06 : 1.0;
    }

    if (mode !== 'ROOM') {
      // Touch has no cursor: lead the camera toward where Wolf is aiming instead.
      const lookX = this.mobileViewport
        ? Math.cos(this.player.aimAngle) * 58
        : Math.max(-90, Math.min(90, (this.mouseX - this.player.x) * 0.24));
      const lookY = this.mobileViewport
        ? Math.sin(this.player.aimAngle) * 46
        : Math.max(-65, Math.min(65, (this.mouseY - this.player.y) * 0.24));
      targetX = Math.max(185, Math.min(ROOM_W - 185, this.player.x + lookX));
      targetY = Math.max(120, Math.min(ROOM_H - 120, this.player.y + lookY));
    }

    this.camera.x += (targetX - this.camera.x) * t;
    this.camera.y += (targetY - this.camera.y) * t;
    this.camera.zoom += (targetZoom - this.camera.zoom) * t;
  }

  public update(rawDt: number) {
    const dt = Math.max(0, Math.min(0.05, rawDt));
    this.time += dt;

    if (this.transitionFx) {
      this.transitionFx.timer -= dt;
      if (this.transitionFx.timer <= 0) this.transitionFx = null;
    }

    // Tactical overlay: the right stick drives the targeting cursor (reticle + AoE).
    if (this.gameState === 'CYBERDECK_OVERLAY' && this.gamepadAim.active) {
      if (!this.gamepadCursorInitialized) {
        this.mouseX = this.player.x;
        this.mouseY = this.player.y;
        this.gamepadCursorInitialized = true;
      }
      const cursorSpeed = 560;
      const pad = 10;
      this.mouseX = Math.max(
        WALL_THICKNESS + pad,
        Math.min(ROOM_W - WALL_THICKNESS - pad, this.mouseX + this.gamepadAim.x * cursorSpeed * dt)
      );
      this.mouseY = Math.max(
        WALL_THICKNESS + pad,
        Math.min(ROOM_H - WALL_THICKNESS - pad, this.mouseY + this.gamepadAim.y * cursorSpeed * dt)
      );
    }

    if (this.player) {
      sound.setListener(this.player.x, this.player.y);
    }

    if (this.gameState !== 'PLAYING' && this.gameState !== 'CYBERDECK_OVERLAY') {
      return;
    }

    // Twin-stick: the right stick also drives the reticle, projected ahead of Wolf.
    // Aiming and the cursor stay in sync, so quickhacks and the camera follow the stick.
    if (this.gameState === 'PLAYING' && this.gamepadAim.active && this.player) {
      const aimLen = Math.hypot(this.gamepadAim.x, this.gamepadAim.y);
      if (aimLen > 0.001) {
        const dirX = this.gamepadAim.x / aimLen;
        const dirY = this.gamepadAim.y / aimLen;
        const reach = 300;
        const pad = 12;
        this.mouseX = Math.max(
          WALL_THICKNESS + pad,
          Math.min(ROOM_W - WALL_THICKNESS - pad, this.player.x + dirX * reach)
        );
        this.mouseY = Math.max(
          WALL_THICKNESS + pad,
          Math.min(ROOM_H - WALL_THICKNESS - pad, this.player.y + dirY * reach)
        );
      }
    }

    this.updateCamera(dt);

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerMessage = null;
    }

    if (this.hatchCooldown > 0) this.hatchCooldown -= dt;
    if (this.lockedDoorNoticeCooldown > 0) this.lockedDoorNoticeCooldown -= dt;
    if (this.tradeNoticeCooldown > 0) this.tradeNoticeCooldown -= dt;
    if (this.layerCooldownTimer > 0) this.layerCooldownTimer -= dt;
    if (this.netNoticeCooldown > 0) this.netNoticeCooldown -= dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
    } else {
      this.shakeIntensity = 0;
    }

    const isOverlay = this.gameState === 'CYBERDECK_OVERLAY';
    const chronoProfile = this.getChronoProfile();

    // Check enemy time-dilation fields acting on Wolf
    const { slow: enemySlow, resisted } = this.computeEnemyChronoSlow();
    this.currentEnemySlow = enemySlow;
    this.chronoResisted = resisted;

    const worldScale = isOverlay ? 0.08 : this.player.chronoActive ? chronoProfile.worldScale : 1.0;

    const chillScale = this.player.chillTimer > 0 && !this.hasImplant('emp_shielding') ? 0.78 : 1.0;
    const enemySlowScale = 1 - enemySlow;
    const playerBaseScale = this.player.chronoActive ? chronoProfile.playerSpeed : 1.0;
    const playerScale = isOverlay ? 0.08 : playerBaseScale * enemySlowScale * chillScale;

    const worldDt = dt * worldScale;
    const playerDt = dt * playerScale;

    if (!isOverlay) {
      this.runDuration += dt;
      if (this.player.neuroBuffTimer > 0) this.player.neuroBuffTimer = Math.max(0, this.player.neuroBuffTimer - dt);
      if (this.player.overclockTimer > 0) this.player.overclockTimer = Math.max(0, this.player.overclockTimer - dt);
      if (this.player.reflectTimer > 0) this.player.reflectTimer = Math.max(0, this.player.reflectTimer - dt);
      if (this.player.chillTimer > 0) this.player.chillTimer = Math.max(0, this.player.chillTimer - dt);
      if (this.player.jamTimer > 0) this.player.jamTimer = Math.max(0, this.player.jamTimer - dt);
      if (this.player.ramLockTimer > 0) this.player.ramLockTimer = Math.max(0, this.player.ramLockTimer - dt);
      if (this.player.servoLockTimer > 0) this.player.servoLockTimer = Math.max(0, this.player.servoLockTimer - dt);
    }

    // Chrono energy drain / regen (rebalanced & difficulty scaled)
    if (!isOverlay) {
      const diffMult = this.difficultyId === 'NIGHTMARE' ? 1.65 : this.difficultyId === 'APEX' ? 1.38 : this.difficultyId === 'RECRUIT' ? 0.85 : 1.0;
      if (this.player.chronoActive) {
        const drainRate = chronoProfile.drain * diffMult;
        this.player.chronoEnergy -= drainRate * dt;
        if (this.player.chronoEnergy <= 0) {
          this.player.chronoEnergy = 0;
          this.player.chronoActive = false;
          sound.playChronoToggle(false);
          sound.setChronoMuffle(false);
        }
      } else {
        this.player.chronoEnergy = Math.min(
          this.player.maxChronoEnergy,
          this.player.chronoEnergy + chronoProfile.regen * dt
        );
      }

      const nearJammer = this.currentRoom.enemies.some(
        (e) =>
          e.hackedAllyTimer <= 0 &&
          e.shockedTimer <= 0 &&
          e.implants.includes('enemy_ram_jammer') &&
          Math.hypot(e.x - this.player.x, e.y - this.player.y) <= 210
      );
      const ramRegenMult = (this.player.ramLockTimer > 0 ? 0.35 : 1.0) * (nearJammer ? 0.6 : 1.0);
      this.player.ram = Math.min(
        this.player.maxRam,
        this.player.ram + this.player.ramRegenRate * ramRegenMult * dt
      );
      for (const k of Object.keys(this.player.quickhackCooldowns)) {
        if (this.player.quickhackCooldowns[k] > 0) {
          this.player.quickhackCooldowns[k] = Math.max(0, this.player.quickhackCooldowns[k] - dt);
        }
      }
    }

    if (this.player.comboTimer > 0 && !isOverlay) {
      this.player.comboTimer -= worldDt;
      if (this.player.comboTimer <= 0) {
        this.player.combo = 0;
      }
    }

    this.tryReinforcements();
    if (!isOverlay) this.updateRoomRespawns(dt);
    this.updatePlayer(playerDt, dt, isOverlay);
    this.updateNetLayer(worldDt);
    this.updateEnemies(worldDt);
    this.updateGrenades(worldDt);
    this.updateTraps(dt);
    this.updateFloorHatches(dt);
    if (this.isCustomLevel) this.updateCustomLevelFeatures(dt);
    this.updateProjectiles(worldDt, playerDt);
    this.updatePickups(dt);
    this.updateParticlesAndText(dt);
    this.checkRoomCleared();

    // Motion blur only exists while Wolf dashes or the Chrono-Spiral is open:
    // plain running must not leave a permanent trail behind him.

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.06) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updatePlayer(playerDt: number, realDt: number, isOverlay: boolean) {
    const p = this.player;
    const room = this.currentRoom;

    if (this.gamepadAim.active) {
      p.aimAngle = Math.atan2(this.gamepadAim.y, this.gamepadAim.x);
    } else if (this.isMobileFiring) {
      let nearestEnemy: EnemyState | null = null;
      let nearestDist = 620;
      for (const e of room.enemies) {
        if (e.hp <= 0 || e.cloakTimer > 0) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < nearestDist) {
          nearestDist = d;
          nearestEnemy = e;
        }
      }
      if (nearestEnemy) {
        p.aimAngle = Math.atan2(nearestEnemy.y - p.y, nearestEnemy.x - p.x);
      } else if (Math.hypot(this.joystickVector.x, this.joystickVector.y) > 0.1) {
        p.aimAngle = Math.atan2(this.joystickVector.y, this.joystickVector.x);
      }
      if (p.fireCooldown <= 0) {
        this.firePlayerWeapon();
      }
    } else if (Math.hypot(this.joystickVector.x, this.joystickVector.y) > 0.1 && !this.mouseDown) {
      p.aimAngle = Math.atan2(this.joystickVector.y, this.joystickVector.x);
    } else if (!this.mobileViewport) {
      // On touch there is no cursor to aim at: keep the last meaningful heading.
      p.aimAngle = Math.atan2(this.mouseY - p.y, this.mouseX - p.x);
    }

    if (p.invulnTimer > 0) p.invulnTimer -= realDt;
    if (p.hurtFlash > 0) p.hurtFlash -= realDt;
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - playerDt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - playerDt);
    if (p.recoilOffset > 0) p.recoilOffset = Math.max(0, p.recoilOffset - realDt * 35);
    // Burst fire: the queued rounds leave the barrel between cooldown ticks.
    if ((p.burstRemaining ?? 0) > 0 && p.dashTimer <= 0) {
      p.burstTimer = (p.burstTimer ?? 0) - playerDt;
      if (p.burstTimer <= 0) {
        p.burstRemaining = Math.max(0, (p.burstRemaining ?? 0) - 1);
        p.burstTimer = 0.075;
        this.firePlayerWeapon(true);
      }
    }

    if (isOverlay) return;

    let moveX = this.joystickVector.x + this.inputMove.x + this.gamepadMove.x;
    let moveY = this.joystickVector.y + this.inputMove.y + this.gamepadMove.y;

    const augProfile = this.getAugmentProfile();
    // Cyberpsychosis bends the inputs: small drift, then a short servo dropout.
    if (augProfile.psychosis > 0) {
      const psych = augProfile.psychosis;
      const angle = Math.atan2(moveY, moveX);
      const len = Math.hypot(moveX, moveY);
      if (len > 0.02) {
        const drift = Math.sin(this.time * (5.5 + psych * 9)) * 0.35 * psych;
        const twitch = Math.sin(this.time * 21.7) * 0.12 * psych;
        moveX = Math.cos(angle + drift + twitch) * len;
        moveY = Math.sin(angle + drift + twitch) * len;
      }
      if (Math.sin(this.time * 1.7 + 0.4) > 1 - 0.02 * psych) {
        moveX *= -0.35;
        moveY *= -0.35;
      }
    }

    const speedBonus = this.hasImplant('titanium_ribs') ? 1.12 : 1.0;
    const comboAdrenaline = 1 + Math.min(0.2, p.combo * 0.02);
    const servoMult = p.servoLockTimer > 0 ? 0.65 : 1.0;
    const overclockMult = p.overclockTimer > 0 ? 1.2 : 1.0;
    const baseSpeed =
      265 * speedBonus * comboAdrenaline * servoMult * overclockMult * augProfile.moveMult * (p.customSpeedMult ?? 1);

    if (p.dashTimer > 0) {
      p.dashTimer -= playerDt;
      p.vx = p.dashDirX * 690;
      p.vy = p.dashDirY * 690;

      // Plasma Bayonet dash contact damage
      if (this.hasImplant('plasma_bayonet')) {
        for (const e of [...room.enemies]) {
          if (p.dashHitIds.includes(e.id)) continue;
          if (!this.enemyInLayer(e, this.layer)) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) <= p.radius + e.radius + 10) {
            p.dashHitIds.push(e.id);
            this.damageEnemy(e, 40, true, '#FB7185');
            p.chronoEnergy = Math.min(p.maxChronoEnergy, p.chronoEnergy + 10);
            this.spawnParticles(e.x, e.y, 10, '#FB7185', 180, 'SPARK', 4);
          }
        }
      }
    } else {
      const len = Math.hypot(moveX, moveY);
      if (len > 0.05) {
        const normLen = Math.min(1, len);
        p.vx = (moveX / len) * normLen * baseSpeed;
        p.vy = (moveY / len) * normLen * baseSpeed;
        p.walkCycle += playerDt * 1.45;
      } else {
        p.vx *= 0.72;
        p.vy *= 0.72;
      }
    }

    if (p.chronoActive || p.dashTimer > 0) {
      this.afterimageSpawnTimer -= realDt;
      if (this.afterimageSpawnTimer <= 0) {
        this.afterimageSpawnTimer = 0.032;
        this.afterimages.push({
          x: p.x,
          y: p.y,
          aimAngle: p.aimAngle,
          life: p.chronoActive ? 0.65 : 0.24,
          maxLife: p.chronoActive ? 0.65 : 0.24,
          color: p.chronoActive ? (Math.random() < 0.45 ? '#22D3EE' : '#F43F5E') : '#F59E0B',
        });
      }
    }

    if (this.layer === 'NET') {
      // Net movement is pinned to data bridges; stepping into the void is blocked.
      const net = this.getNetRoom(room);
      const prevX = p.x;
      p.x += p.vx * playerDt;
      if (!this.isOnNetBridge(net, p.x, p.y)) p.x = prevX;
      const prevY = p.y;
      p.y += p.vy * playerDt;
      if (!this.isOnNetBridge(net, p.x, p.y)) p.y = prevY;
      p.x = Math.max(WALL_THICKNESS + p.radius, Math.min(ROOM_W - WALL_THICKNESS - p.radius, p.x));
      p.y = Math.max(WALL_THICKNESS + p.radius, Math.min(ROOM_H - WALL_THICKNESS - p.radius, p.y));
    } else {
      p.x += p.vx * playerDt;
      this.resolveEntityObstacles(p, room.obstacles);
      p.y += p.vy * playerDt;
      this.resolveEntityObstacles(p, room.obstacles);
    }

    const lockedDoors = this.getLockedDoorsForRoom(room);
    const doorHalf = 42;
    const inHorizDoorGap = Math.abs(p.x - ROOM_W / 2) < doorHalf;
    const inVertDoorGap = Math.abs(p.y - ROOM_H / 2) < doorHalf;

    const tryDoor = (dir: Direction): boolean => {
      if (room.doorBlocked?.[dir]) {
        if (this.lockedDoorNoticeCooldown <= 0) {
          this.lockedDoorNoticeCooldown = 1.4;
          this.spawnFloatingText(p.x, p.y - 30, 'ДВЕРЬ ЗАВАРЕНА!', '#A78BFA', 1.0);
          this.showBanner(
            'Дверь заварена в Реальности — перейдите в Сеть и найдите рабочий порт с другой стороны.',
            2.8
          );
        }
        return false;
      }
      if (lockedDoors[dir]) {
        const adjRoom = this.getAdjacentRoom(room, dir);
        const needColor = adjRoom?.keyColor;
        const canOpen = needColor
          ? (p.keyColors[needColor] ?? 0) > 0
          : this.consumeKeyPreview();
        if (adjRoom && canOpen) {
          if (needColor) {
            p.keyColors[needColor] = Math.max(0, (p.keyColors[needColor] ?? 0) - 1);
            p.keys = Math.max(0, p.keys - 1);
          } else {
            this.consumeKey();
          }
          adjRoom.locked = false;
          sound.playDoorUnlock();
          const keyHex = needColor ? KEY_COLORS[needColor].color : '#FACC15';
          this.spawnParticles(p.x, p.y, 16, keyHex, 180, 'SPARK', 4);
          this.showBanner(
            needColor
              ? `Сейф открыт: ${KEY_COLORS[needColor].name.toLowerCase()} ключ подошёл.`
              : 'Хранилище открыто ключ-картой СБ!',
            2.6
          );
          this.transitionRoom(dir);
          return true;
        }
        if (this.lockedDoorNoticeCooldown <= 0) {
          this.lockedDoorNoticeCooldown = 1.4;
          const needed = needColor ? KEY_COLORS[needColor] : null;
          this.spawnFloatingText(
            p.x,
            p.y - 30,
            needed ? `НУЖЕН ${needed.shortName} КЛЮЧ!` : 'НУЖНА КЛЮЧ-КАРТА!',
            needed ? needed.color : '#FACC15',
            1.0
          );
          this.showBanner(
            needed
              ? `Сейф этажа заперт на ${needed.name.toLowerCase()} ключ. Добудьте его у охраны или обменяйте в Риппер-доке.`
              : 'Сейф заперт — найдите ключ-карту у охраны или в лавке Риппер-дока (3 ₽)',
            2.8
          );
        }
        return false;
      }
      this.transitionRoom(dir);
      return true;
    };

    if (this.layer === 'NET') {
      // The Net adds one hidden wall passage, but it cannot open a physical safe
      // lock and cannot be used as an exit while this room's guards are alive.
      const net = this.getNetRoom(room);
      const guardsAlive = room.enemies.some((e) => e.hp > 0 && this.enemyInLayer(e, 'REAL'));
      // The Net owns its exit list; a door missing here is a door only Reality has.
      const netDoors = net.doors ?? room.doors;
      const canGo = (dir: Direction) => {
        if (!(netDoors[dir] || net.hiddenDoor === dir)) return false;
        const adjacent = this.getAdjacentRoom(room, dir);
        if (!adjacent) {
          this.showNetNotice('НЕВЕРНЫЙ ПОРТ: ЗА ЭТОЙ ДВЕРЬЮ ПУСТОТА', '#A78BFA');
          return false;
        }
        if (adjacent?.locked) {
          this.showNetNotice(
            adjacent.keyColor
              ? `СЕЙФ НА ${KEY_COLORS[adjacent.keyColor].shortName} КЛЮЧЕ — В СЕТИ ЗАМОК НЕ ВСКРЫТЬ`
              : 'СЕЙФ ЗАПЕРТ — В СЕТИ ЗАМОК НЕ ВСКРЫТЬ',
            '#F87171'
          );
          return false;
        }
        if (guardsAlive) {
          this.showNetNotice('АР-СЛОЙ ЗАБЛОКИРОВАН: СНАЧАЛА ЗАЧИСТИТЕ ОХРАНУ', '#FBBF24');
          return false;
        }
        return true;
      };
      const edge = WALL_THICKNESS + p.radius + 4;
      if (inHorizDoorGap && p.y <= edge && canGo('N')) {
        this.transitionRoom('N');
        return;
      }
      if (inHorizDoorGap && p.y >= ROOM_H - edge && canGo('S')) {
        this.transitionRoom('S');
        return;
      }
      if (inVertDoorGap && p.x <= edge && canGo('W')) {
        this.transitionRoom('W');
        return;
      }
      if (inVertDoorGap && p.x >= ROOM_W - edge && canGo('E')) {
        this.transitionRoom('E');
        return;
      }
    } else {
      const customDoorOpen = (side: 'N' | 'S' | 'E' | 'W') => this.isCustomLevel && !!this.customDoorUnlocked?.[side];
      if (room.cleared || this.isCustomLevel) {
        const blocked = room.doorBlocked ?? {};
        if ((room.cleared || customDoorOpen('N')) && room.doors.N && inHorizDoorGap && p.y <= WALL_THICKNESS + (lockedDoors.N || blocked.N ? p.radius + 6 : 10)) {
          if (tryDoor('N')) return;
        }
        if ((room.cleared || customDoorOpen('S')) && room.doors.S && inHorizDoorGap && p.y >= ROOM_H - WALL_THICKNESS - (lockedDoors.S || blocked.S ? p.radius + 6 : 10)) {
          if (tryDoor('S')) return;
        }
        if ((room.cleared || customDoorOpen('W')) && room.doors.W && inVertDoorGap && p.x <= WALL_THICKNESS + (lockedDoors.W || blocked.W ? p.radius + 6 : 10)) {
          if (tryDoor('W')) return;
        }
        if ((room.cleared || customDoorOpen('E')) && room.doors.E && inVertDoorGap && p.x >= ROOM_W - WALL_THICKNESS - (lockedDoors.E || blocked.E ? p.radius + 6 : 10)) {
          if (tryDoor('E')) return;
        }
      }

      const doorOpenW = room.cleared || (this.isCustomLevel && !!this.customDoorUnlocked?.W);
      const doorOpenE = room.cleared || (this.isCustomLevel && !!this.customDoorUnlocked?.E);
      const doorOpenN = room.cleared || (this.isCustomLevel && !!this.customDoorUnlocked?.N);
      const doorOpenS = room.cleared || (this.isCustomLevel && !!this.customDoorUnlocked?.S);
      const minX =
        (doorOpenW && room.doors.W && !lockedDoors.W && !room.doorBlocked?.W && inVertDoorGap)
          ? WALL_THICKNESS
          : WALL_THICKNESS + p.radius;
      const maxX =
        (doorOpenE && room.doors.E && !lockedDoors.E && !room.doorBlocked?.E && inVertDoorGap)
          ? ROOM_W - WALL_THICKNESS
          : ROOM_W - WALL_THICKNESS - p.radius;
      const minY =
        (doorOpenN && room.doors.N && !lockedDoors.N && !room.doorBlocked?.N && inHorizDoorGap)
          ? WALL_THICKNESS
          : WALL_THICKNESS + p.radius;
      const maxY =
        (doorOpenS && room.doors.S && !lockedDoors.S && !room.doorBlocked?.S && inHorizDoorGap)
          ? ROOM_H - WALL_THICKNESS
          : ROOM_H - WALL_THICKNESS - p.radius;

      p.x = Math.max(minX, Math.min(maxX, p.x));
      p.y = Math.max(minY, Math.min(maxY, p.y));
    }

    if (
      (this.mouseDown || this.keyboardFiring || this.gamepadFiring) &&
      p.fireCooldown <= 0 &&
      p.dashTimer <= 0
    ) {
      this.firePlayerWeapon();
    }

    if (this.hasImplant('puppy_drone')) {
      p.droneAngle += realDt * 3.1;
      const dx = p.x + Math.cos(p.droneAngle) * 34;
      const dy = p.y + Math.sin(p.droneAngle) * 34;

      this.projectiles = this.projectiles.filter((b) => {
        if (b.owner === 'enemy' && Math.hypot(b.x - dx, b.y - dy) <= 17) {
          this.spawnParticles(b.x, b.y, 5, '#34D399', 110, 'SPARK', 3);
          return false;
        }
        return true;
      });

      p.droneFireCooldown -= playerDt;
      if (p.droneFireCooldown <= 0 && room.enemies.length > 0) {
        let best: EnemyState | null = null;
        let bestD = 320;
        for (const e of room.enemies) {
          if (e.hackedAllyTimer > 0 || e.cloakTimer > 0) continue;
          if (!this.enemyInLayer(e, this.layer)) continue;
          const d = Math.hypot(e.x - dx, e.y - dy);
          if (d < bestD) {
            bestD = d;
            best = e;
          }
        }
        if (best) {
          p.droneFireCooldown = 0.65;
          const a = Math.atan2(best.y - dy, best.x - dx);
          this.projectiles.push({
            id: allocId(),
            owner: 'player',
            x: dx,
            y: dy,
            vx: Math.cos(a) * 620,
            vy: Math.sin(a) * 620,
            radius: 3.5,
            damage: 12,
            color: '#34D399',
            life: 0.75,
            maxLife: 0.75,
            piercing: false,
            hitEnemyIds: [],
            bouncesLeft: 0,
            homing: false,
            cryo: false,
            toxic: false,
            explosive: false,
            trail: [],
          });
        }
      }
    }
  }

  private getAdjacentRoom(room: RoomData, dir: Direction): RoomData | null {
    const delta = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }[dir];
    const nextKey = `${room.gx + delta[0]},${room.gy + delta[1]}`;
    return this.floor.rooms[nextKey] ?? null;
  }

  public getNetRoom(room: RoomData = this.currentRoom): NetRoomData {
    if (!room.net) room.net = buildNetRoomData(room, this.floor.rooms, this.floor.sector);
    // Older saves predate the Net's own door map and unstable objects.
    if (!room.net.doors) room.net.doors = { ...room.doors };
    if (!room.net.falseDoors) room.net.falseDoors = [];
    if (!room.net.hazards) room.net.hazards = [];
    return room.net;
  }

  /** Bosses exist in both realities; every other enemy belongs to exactly one. */
  private enemyInLayer(e: EnemyState, layer: WorldLayer): boolean {
    const enemyLayer = e.layer ?? 'REAL';
    return enemyLayer === 'BOTH' || enemyLayer === layer;
  }

  /** Rolled Net enemies spawn on their Reality spot; pull them onto the grid once. */
  private snapNetEnemiesToBridges(room: RoomData) {
    const net = this.getNetRoom(room);
    for (const e of room.enemies) {
      if (e.hp <= 0 || e.layer !== 'NET') continue;
      if (this.isOnNetBridge(net, e.x, e.y)) continue;
      const snap = this.nearestBridgePoint(net, e.x, e.y);
      e.x = snap.x;
      e.y = snap.y;
    }
  }

  private isOnNetBridge(net: NetRoomData, x: number, y: number): boolean {
    return net.bridges.some(
      (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h
    );
  }

  private nearestBridgePoint(net: NetRoomData, x: number, y: number): { x: number; y: number } {
    let best = { x: ROOM_W / 2, y: ROOM_H / 2 };
    let bestDist = Number.POSITIVE_INFINITY;
    for (const b of net.bridges) {
      const nx = Math.max(b.x + 16, Math.min(b.x + b.w - 16, x));
      const ny = Math.max(b.y + 16, Math.min(b.y + b.h - 16, y));
      const d = Math.hypot(nx - x, ny - y);
      if (d < bestDist) {
        bestDist = d;
        best = { x: nx, y: ny };
      }
    }
    return best;
  }

  private showNetNotice(text: string, color: string) {
    if (this.netNoticeCooldown > 0) return;
    this.netNoticeCooldown = 1.5;
    this.spawnFloatingText(this.player.x, this.player.y - 34, text, color, 1.05);
  }

  /** Flip between the material world and the Net overlay. */
  public toggleLayer() {
    if (this.gameState !== 'PLAYING') return;
    // A short lock keeps the layer swap from being spammed as a free dodge.
    if (this.layerCooldownTimer > 0) return;
    this.layerCooldownTimer = 1.1;
    const room = this.currentRoom;
    const net = this.getNetRoom(room);
    this.layer = this.layer === 'REAL' ? 'NET' : 'REAL';
    this.startSceneTransition('LAYER');
    this.projectiles = [];
    this.afterimages = [];

    if (this.layer === 'NET') {
      if (!this.isOnNetBridge(net, this.player.x, this.player.y)) {
        const snap = this.nearestBridgePoint(net, this.player.x, this.player.y);
        this.player.x = snap.x;
        this.player.y = snap.y;
      }
      this.snapNetEnemiesToBridges(room);
      this.showBanner('СЕТЬ · AR-СЛОЙ: цифровые мосты, узлы и трояны', 2.6);
    } else {
      this.resolveEntityObstacles(this.player, room.obstacles);
      this.player.x = Math.max(
        WALL_THICKNESS + this.player.radius,
        Math.min(ROOM_W - WALL_THICKNESS - this.player.radius, this.player.x)
      );
      this.player.y = Math.max(
        WALL_THICKNESS + this.player.radius,
        Math.min(ROOM_H - WALL_THICKNESS - this.player.radius, this.player.y)
      );
      this.showBanner('РЕАЛЬНОСТЬ · материальный слой', 2.0);
    }

    sound.playDoorOpen();
    this.spawnParticles(
      this.player.x,
      this.player.y,
      20,
      this.layer === 'NET' ? '#F8FAFC' : '#22D3EE',
      220,
      'SPARK',
      4
    );
    this.emitHud();
  }

  private damageNetNode(node: NetNode, dmg: number) {
    if (node.hacked) return;
    const room = this.currentRoom;
    const guardsAlive = room.enemies.some((e) => e.hp > 0 && this.enemyInLayer(e, 'REAL'));
    const wasGlitching = (node.glitchTimer ?? 0) > 0;

    // BREACH opens physical security, so it only responds once the guards that
    // protect this room are dead; otherwise it would be a free room clear.
    if (node.kind === 'BREACH' && guardsAlive) {
      node.pulse = 1.2;
      this.spawnParticles(node.x, node.y, 8, '#67E8F9', 120, 'SPARK', 3);
      this.showNetNotice('УЗЕЛ BREACH ЗАЩИЩЁН: ОХРАНА ЕЩЁ АКТИВНА', '#67E8F9');
      return;
    }

    if (wasGlitching) {
      node.glitchTimer = Math.max(node.glitchTimer, 0.35);
      this.showNetNotice('УЗЕЛ ГЛЮЧИТ: ФИДБЕК ПРИ УНИЧТОЖЕНИИ', '#F87171');
    }

    node.hp -= dmg;
    node.pulse = 1.4;
    if (node.hp > 0) return;
    node.hacked = true;
    node.hp = 0;

    sound.playHackWarning();
    this.addShake(4, 0.14);
    this.spawnParticles(node.x, node.y, 22, '#F8FAFC', 220, 'SPARK', 4);

    // An unstable node is a trap: the feedback surge burns Wolf and shreds the payload.
    if (wasGlitching) {
      this.spawnFloatingText(node.x, node.y - 28, 'ФИДБЕК!', '#F87171', 1.25);
      this.addShake(7, 0.22);
      this.spawnParticles(node.x, node.y, 26, '#F87171', 260, 'SPARK', 4.5);
      this.particles.push({
        x: node.x,
        y: node.y,
        vx: 0,
        vy: 0,
        size: 118,
        color: '#F87171',
        life: 0.3,
        maxLife: 0.3,
        drag: 1,
        shape: 'RING',
      });
      if (this.layer === 'NET') this.damagePlayer(1);
      room.pickups.push({
        id: allocId(),
        type: 'CRED',
        x: node.x,
        y: node.y + 38,
        vx: 0,
        vy: 0,
        bobPhase: 0,
      });
      this.showBanner('УЗЕЛ БЫЛ НЕСТАБИЛЕН: обратный импульс бьёт по Вульфу, данные потеряны', 3.0);
      this.persistRun();
      this.emitHud();
      return;
    }

    if (node.kind === 'PURGE') {
      const targets = room.enemies.filter((e) => !e.isBoss && this.enemyInLayer(e, 'REAL'));
      for (const e of targets) {
        this.damageEnemy(e, Math.max(14, Math.round(e.maxHp * 0.35)), true, '#EF4444');
      }
      this.showBanner('УЗЕЛ PURGE: реальные враги горят изнутри', 2.6);
    } else if (node.kind === 'BREACH') {
      room.reinforcementSquads = 0;
      for (let i = 0; i < 2; i++) {
        room.pickups.push({
          id: allocId(),
          type: 'CRED',
          x: node.x + (i - 0.5) * 34,
          y: node.y + 40,
          vx: 0,
          vy: 0,
          bobPhase: i * 0.8,
        });
      }
      sound.playDoorOpen();
      this.showBanner('УЗЕЛ BREACH: безопасность комнаты отключена, подкрепление не придёт', 2.8);
    } else if (node.kind === 'SENTRY') {
      this.player.ram = Math.min(this.player.maxRam, this.player.ram + 2);
      this.spawnFloatingText(node.x, node.y - 26, '+2 ОЗУ', '#67E8F9', 1.0);
      this.showBanner('ТУРЕЛЬ СЕТИ ОТКЛЮЧЕНА: +2 ОЗУ', 2.4);
    } else {
      room.pickups.push({
        id: allocId(),
        type: 'BATTERY',
        x: node.x,
        y: node.y + 38,
        vx: 0,
        vy: 0,
        bobPhase: 0,
      });
      if (Math.random() < 0.45) {
        room.pickups.push({
          id: allocId(),
          type: 'HEART',
          x: node.x + 36,
          y: node.y + 38,
          vx: 0,
          vy: 0,
          bobPhase: 1.2,
        });
      } else {
        room.pickups.push({
          id: allocId(),
          type: 'CRED',
          x: node.x + 36,
          y: node.y + 38,
          vx: 0,
          vy: 0,
          bobPhase: 1.2,
        });
      }
      this.showBanner('УЗЕЛ CACHE: лут выгружен в Реальность', 2.4);
    }

    this.persistRun();
    this.emitHud();
  }

  /**
   * AR layer hazards: nodes drift between stable and unstable states. A node that
   * is glitching teleports around its bridge and burns Wolf if destroyed mid-glitch.
   */
  private updateNetLayer(worldDt: number) {
    if (this.layer !== 'NET') return;
    const room = this.currentRoom;
    const net = this.getNetRoom(room);
    const p = this.player;

    for (const node of net.nodes) {
      if (node.hacked) continue;
      node.anchorX = node.anchorX ?? node.x;
      node.anchorY = node.anchorY ?? node.y;
      node.glitchCooldown = node.glitchCooldown ?? 3.0;
      node.glitchTimer = node.glitchTimer ?? 0;
      node.teleportTimer = node.teleportTimer ?? 0;
      node.fireTimer = node.fireTimer ?? 0.8;

      if (node.glitchTimer > 0) {
        node.glitchTimer -= worldDt;
        node.teleportTimer -= worldDt;
        if (node.teleportTimer <= 0) {
          node.teleportTimer = node.kind === 'GLITCH' ? 0.35 : 0.6;
          const angle = Math.random() * Math.PI * 2;
          const reach = 40 + Math.random() * 90;
          const spot = this.nearestBridgePoint(
            net,
            node.anchorX + Math.cos(angle) * reach,
            node.anchorY + Math.sin(angle) * reach
          );
          this.spawnParticles(node.x, node.y, 6, '#F87171', 140, 'SPARK', 3);
          node.x = spot.x;
          node.y = spot.y;
        }
        if (node.glitchTimer <= 0) {
          // A glitch may spit the node out somewhere else on the grid for good.
          node.anchorX = node.x;
          node.anchorY = node.y;
          node.glitchCooldown =
            node.kind === 'GLITCH' ? 2.2 + Math.random() * 1.6 : 5.5 + Math.random() * 3.5;
        }
        continue;
      }

      node.glitchCooldown -= worldDt;
      if (node.glitchCooldown <= 0) {
        node.glitchTimer = node.kind === 'GLITCH' ? 1.9 : 0.9;
        node.teleportTimer = 0.15;
        this.spawnParticles(node.x, node.y, 10, '#F87171', 180, 'SPARK', 3.5);
        this.spawnFloatingText(node.x, node.y - 34, 'ГЛЮЧИТ', '#F87171', 0.85);
        continue;
      }

      // Sentry nodes are Net-only turrets: they must be hacked or avoided.
      if (node.kind === 'SENTRY') {
        node.fireTimer -= worldDt;
        if (node.fireTimer <= 0 && Math.hypot(p.x - node.x, p.y - node.y) <= 430) {
          node.fireTimer = 1.5;
          const a = Math.atan2(p.y - node.y, p.x - node.x);
          this.projectiles.push({
            id: allocId(),
            owner: 'enemy',
            x: node.x + Math.cos(a) * 22,
            y: node.y + Math.sin(a) * 22,
            vx: Math.cos(a) * 260,
            vy: Math.sin(a) * 260,
            radius: 5,
            damage: 1,
            color: '#F87171',
            life: 2.6,
            maxLife: 2.6,
            piercing: false,
            hitEnemyIds: [],
            bouncesLeft: 0,
            homing: false,
            cryo: false,
            toxic: false,
            explosive: false,
            digital: true,
            trail: [],
          });
        }
      }
    }

    // Unstable objects: they jitter over the bridge and burn anyone touching them.
    for (const hazard of net.hazards ?? []) {
      hazard.phase += worldDt;
      if (hazard.cooldown > 0) hazard.cooldown -= worldDt;
      if (hazard.cooldown > 0) continue;
      if (Math.hypot(p.x - hazard.x, p.y - hazard.y) > hazard.radius + p.radius) continue;
      hazard.cooldown = 1.4;
      sound.playHackWarning();
      this.spawnParticles(hazard.x, hazard.y, 14, '#FB7185', 210, 'SPARK', 4);
      this.spawnFloatingText(hazard.x, hazard.y - 26, 'НЕСТАБИЛЬНЫЙ ОБЪЕКТ!', '#FB7185', 1.0);
      this.showNetNotice('ОБЪЕКТ НЕСТАБИЛЕН — ЕГО ЛУЧШЕ ОБОЙТИ', '#FB7185');
      this.damagePlayer(1);
    }
  }

  /** Small custom move step for Net programs, which skip the generic AI loop. */
  private moveNetEnemy(e: EnemyState, tx: number, ty: number, speed: number, dt: number) {
    const dx = tx - e.x;
    const dy = ty - e.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    e.vx = (dx / d) * speed;
    e.vy = (dy / d) * speed;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.walkCycle += dt * 3;
  }

  private nearestUnhackedNode(): NetNode | null {
    const net = this.getNetRoom(this.currentRoom);
    let best: NetNode | null = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const node of net.nodes) {
      if (node.hacked) continue;
      const d = Math.hypot(node.x - this.player.x, node.y - this.player.y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  /**
   * Net-native programs have no Reality counterpart. Each role bends a different
   * rule: phantoms blink, mimics hide, packets split, leeches repair nodes, traces
   * ram Wolf and detonate.
   */
  private updateNetEnemy(e: EnemyState, dt: number) {
    const room = this.currentRoom;
    const p = this.player;
    const net = this.getNetRoom(room);

    if (e.flashTimer > 0) e.flashTimer -= dt;
    if (e.frozenTimer > 0) e.frozenTimer -= dt;
    if (e.afterimages.length > 0) {
      e.afterimages = e.afterimages
        .map((ai) => ({ ...ai, life: ai.life - dt }))
        .filter((ai) => ai.life > 0);
    }
    if (e.shockedTimer > 0) return;

    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ang = Math.atan2(dy, dx);
    e.aimAngle = ang;
    e.attackCooldown -= dt;
    const slow = e.frozenTimer > 0 ? 0.5 : 1;
    e.netTimer = (e.netTimer ?? 0) + dt;

    switch (e.netRole) {
      case 'PHANTOM': {
        const orbit = (e.netTimer ?? 0) * 1.9 + e.id;
        this.moveNetEnemy(e, p.x + Math.cos(orbit) * 155, p.y + Math.sin(orbit) * 155, 165 * slow, dt);
        if (e.attackCooldown <= 0) {
          e.attackCooldown = 0.62;
          this.fireEnemyBullet(e, ang, 330, 1, false, '#67E8F9', 4);
        }
        if (e.blinkCooldownTimer <= 0) {
          e.blinkCooldownTimer = 2.7;
          const a = Math.random() * Math.PI * 2;
          const spot = this.nearestBridgePoint(
            net,
            p.x + Math.cos(a) * (120 + Math.random() * 90),
            p.y + Math.sin(a) * (120 + Math.random() * 90)
          );
          e.afterimages.push({ x: e.x, y: e.y, aimAngle: e.aimAngle, life: 0.45, color: '#67E8F9' });
          e.x = spot.x;
          e.y = spot.y;
          this.spawnParticles(e.x, e.y, 8, '#67E8F9', 170, 'SPARK', 3);
        }
        break;
      }
      case 'MIMIC': {
        if ((e.netPhase ?? 0) < 1) {
          if (dist < 155) {
            e.netPhase = 1;
            e.attackCooldown = 0.15;
            this.addShake(5, 0.18);
            this.spawnParticles(e.x, e.y, 16, '#FBBF24', 220, 'SPARK', 4);
            this.spawnFloatingText(e.x, e.y - 30, 'МИМИК!', '#FBBF24', 1.15);
            this.showNetNotice('МИМИК-УЗЕЛ РАСКРЫТ', '#FBBF24');
          } else {
            e.vx = 0;
            e.vy = 0;
            break;
          }
        }
        this.moveNetEnemy(e, p.x, p.y, 95 * slow, dt);
        if (e.attackCooldown <= 0) {
          e.attackCooldown = 0.95;
          for (const off of [-0.22, 0, 0.22]) {
            this.fireEnemyBullet(e, ang + off, 300, 1, false, '#FBBF24', 4);
          }
        }
        break;
      }
      case 'PACKET': {
        const wobble = Math.sin((e.netTimer ?? 0) * 6 + e.id) * 0.5;
        this.moveNetEnemy(e, p.x, p.y, 235 * slow, dt);
        e.vx += Math.cos(ang + Math.PI / 2) * wobble * 40;
        if (e.attackCooldown <= 0) {
          e.attackCooldown = 0.5;
          this.fireEnemyBullet(e, ang, 380, 1, false, '#F87171', 3);
        }
        break;
      }
      case 'LEECH': {
        const node = this.nearestUnhackedNode();
        if (node) {
          this.moveNetEnemy(e, node.x, node.y, 110 * slow, dt);
          if (node.hp > 0 && node.hp < node.maxHp) {
            node.hp = Math.min(node.maxHp, node.hp + 9 * dt);
          }
        } else {
          this.moveNetEnemy(e, p.x, p.y, 100 * slow, dt);
        }
        if (e.attackCooldown <= 0) {
          e.attackCooldown = 1.6;
          this.fireEnemyBullet(e, ang, 230, 1, false, '#A78BFA', 6);
        }
        break;
      }
      case 'TRACE': {
        this.moveNetEnemy(e, p.x, p.y, 300 * slow, dt);
        if (e.afterimages.length < 3 && Math.random() < 0.35) {
          e.afterimages.push({ x: e.x, y: e.y, aimAngle: e.aimAngle, life: 0.2, color: '#F87171' });
        }
        if (dist < e.radius + p.radius + 8) {
          this.spawnFloatingText(e.x, e.y - 24, 'ТРАССА!', '#F87171', 1.05);
          this.spawnParticles(e.x, e.y, 18, '#F87171', 240, 'SPARK', 4);
          this.damagePlayer(1);
          this.damageEnemy(e, e.hp + 1, true, '#F87171');
        }
        break;
      }
    }

    // Programs never leave the data bridges.
    if (!this.isOnNetBridge(net, e.x, e.y)) {
      const snap = this.nearestBridgePoint(net, e.x, e.y);
      e.x = snap.x;
      e.y = snap.y;
    }
    e.radius = Math.max(6, e.radius);
  }

  private getLockedDoorsForRoom(room: RoomData): Record<Direction, boolean> {
    return {
      N: Boolean(room.doors.N && this.getAdjacentRoom(room, 'N')?.locked),
      S: Boolean(room.doors.S && this.getAdjacentRoom(room, 'S')?.locked),
      E: Boolean(room.doors.E && this.getAdjacentRoom(room, 'E')?.locked),
      W: Boolean(room.doors.W && this.getAdjacentRoom(room, 'W')?.locked),
    };
  }

  private consumeKeyPreview(): boolean {
    return this.player.keys > 0;
  }

  /** Consumes a key: a specific color when asked, otherwise an off-color key first. */
  private consumeKey(color?: KeyColorId): boolean {
    const p = this.player;
    let pick: KeyColorId | null = null;
    if (color) {
      if ((p.keyColors[color] ?? 0) > 0) pick = color;
    } else {
      const sectorColor = getSectorKeyColor(this.floor.sector);
      pick =
        KEY_COLOR_ORDER.find((c) => c !== sectorColor && (p.keyColors[c] ?? 0) > 0) ??
        KEY_COLOR_ORDER.find((c) => (p.keyColors[c] ?? 0) > 0) ??
        null;
    }
    if (!pick) return false;
    p.keyColors[pick] = Math.max(0, (p.keyColors[pick] ?? 0) - 1);
    p.keys = Math.max(0, p.keys - 1);
    return true;
  }

  private addKey(color: KeyColorId, count = 1): void {
    this.player.keyColors[color] = (this.player.keyColors[color] ?? 0) + count;
    this.player.keys += count;
  }

  private firePlayerWeapon(followUp = false) {
    const p = this.player;
    // A trigger pull on a waiting cyberdeck script uploads it instead of firing.
    if (this.pendingScriptId !== null) {
      this.acceptPendingScript();
      return;
    }
    const aug = this.getAugmentProfile();
    const w = WEAPONS[p.weapon];
    const partMods = weaponPartMods(p.weaponParts?.[p.weapon]);
    if (w.melee) {
      this.performMeleeSwing(w);
      return;
    }
    p.shotCounter++;
    // A burst round re-enters here; only the first pull owns the cooldown.

    const hasBerserk = this.hasImplant('berserk_heart');
    const missingHpRatio = hasBerserk ? Math.max(0, (p.maxHp - p.hp) / p.maxHp) : 0;
    const comboRush = 1 + Math.min(0.24, p.combo * 0.025);

    const rateMult =
      (1 + missingHpRatio * 0.75) *
      comboRush *
      (this.hasImplant('auto_loader') ? 1.25 : 1.0) *
      (p.neuroBuffTimer > 0 ? 1.25 : 1.0) *
      (p.overclockTimer > 0 ? 1.45 : 1.0) *
      (p.jamTimer > 0 ? 0.7 : 1.0) *
      aug.fireRateMult;

    const dmgMult =
      (this.hasImplant('falcon_optics') ? 1.15 : 1.0) *
      (1 + missingHpRatio * 0.85) *
      (1 + Math.min(0.18, p.combo * 0.018)) *
      (p.chronoActive && this.hasImplant('sandevistan_mk2') ? 1.25 : 1.0) *
      aug.damageMult;

    const netShot = this.layer === 'NET';
    if (!followUp) {
      p.fireCooldown = 1 / (w.fireRate * rateMult * partMods.fireRateMult);
      p.recoilOffset = 6;
      this.addShake(w.recoilShake, 0.08);
      // Burst weapons queue the remaining rounds of the trigger pull.
      if (w.traits?.burst && w.traits.burst > 1) {
        p.burstRemaining = w.traits.burst - 1;
        p.burstTimer = 0.075;
      }
    } else {
      p.recoilOffset = 3;
      this.addShake(w.recoilShake * 0.35, 0.05);
    }
    sound.playShot(p.weapon, p.chronoActive, p.x, p.y);

    const hasTwin = this.hasImplant('twin_trigger');
    const hasRicochet = this.hasImplant('ricochet_chip');
    const hasHoming = this.hasImplant('falcon_optics');
    const hasCryo = this.hasImplant('cryo_core');
    const hasToxic = this.hasImplant('toxic_fangs');
    const hasRail = this.hasImplant('rail_accelerator');
    const hasExplosive = this.hasImplant('explosive_casings');
    const hasAutoLoader = this.hasImplant('auto_loader');
    const isSplitBurst = this.hasImplant('split_chamber') && p.shotCounter % 3 === 0;
    // Gun quirks stack on top of whatever the implants already add.
    const traits = w.traits;

    const muzzleX = p.x + Math.cos(p.aimAngle) * 20;
    const muzzleY = p.y + Math.sin(p.aimAngle) * 20;

    if (!followUp && this.currentRoom.decals.length < 130) {
      const ejectAngle = p.aimAngle + Math.PI / 2 + (Math.random() - 0.5) * 0.6;
      this.currentRoom.decals.push({
        kind: 'CASING',
        x: p.x + Math.cos(ejectAngle) * (12 + Math.random() * 14),
        y: p.y + Math.sin(ejectAngle) * (12 + Math.random() * 14),
        angle: Math.random() * Math.PI,
        scale: 1,
        color: '#D97706',
        alpha: 0.8,
      });
    }

    this.spawnParticles(muzzleX, muzzleY, 4, netShot ? '#F8FAFC' : w.color, 150, 'SPARK', 3);

    const shotOffsets = hasTwin ? [-6, 6] : [0];
    const extraAngles = isSplitBurst ? [-0.22, 0, 0.22] : [0];
    const perpX = -Math.sin(p.aimAngle);
    const perpY = Math.cos(p.aimAngle);
    const spread = (w.spread + (p.jamTimer > 0 ? 0.14 : 0)) * partMods.spreadMult;

    const radial = traits?.radial === true;
    const spiralBase = (traits?.spiral ?? 0) * p.shotCounter;
    const fan = traits?.fan ?? 0;
    const mirrored = traits?.mirror === true;
    const pelletTotal = Math.max(1, w.pellets + partMods.pelletsBonus);
    const pelletCount = mirrored ? pelletTotal * 2 : pelletTotal;
    for (const off of shotOffsets) {
      for (const extraA of extraAngles) {
        for (let i = 0; i < pelletCount; i++) {
          const idx = i % pelletTotal;
          const fanA = fan > 0 ? (idx - (pelletTotal - 1) / 2) * fan : 0;
          const ang = radial
            ? p.aimAngle + (idx / pelletTotal) * Math.PI * 2
            : p.aimAngle +
              (i >= pelletTotal ? Math.PI : 0) +
              extraA +
              spiralBase +
              fanA +
              (Math.random() - 0.5) * spread;
          const speed =
            w.speed *
            (hasRail ? 1.25 : 1.0) *
            (hasAutoLoader ? 1.15 : 1.0) *
            partMods.speedMult;
          this.projectiles.push({
            id: allocId(),
            owner: 'player',
            x: muzzleX + perpX * off,
            y: muzzleY + perpY * off,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            radius: p.weapon === 'REVOLVER' ? 5 : p.weapon === 'RAILGUN' ? 6 : p.weapon === 'PLASMA_RIFLE' ? 5.5 : 4,
            damage: Math.round(
              w.damage *
                dmgMult *
                partMods.damageMult *
                (hasTwin ? 0.82 : 1) *
                (isSplitBurst ? 1.1 : 1)
            ),
            color: netShot
              ? '#F8FAFC'
              : hasCryo
              ? '#67E8F9'
              : hasToxic
              ? '#84CC16'
              : hasRail
              ? '#A78BFA'
              : w.color,
            healOnHit: traits?.healOnHit,
            ramOnHit: traits?.ramOnHit,
            slowOnHit: traits?.slowOnHit,
            boomerang: traits?.boomerang === true,
            lobbed: traits?.lobbed === true,
            splitOnHit: traits?.splitOnHit,
            gravityOnHit: traits?.gravityOnHit,
            weave: traits?.weave,
            accelerating: traits?.accelerating === true,
            digital: netShot,
            life: w.range,
            maxLife: w.range,
            piercing: hasRail || p.weapon === 'RAILGUN' || traits?.piercing === true,
            hitEnemyIds: [],
            bouncesLeft:
              (hasRicochet ? 2 : 0) + (traits?.bounces ?? 0) + partMods.bouncesBonus,
            homing: hasHoming || traits?.homing === true,
            cryo: hasCryo || traits?.cryo === true,
            toxic: hasToxic || traits?.toxic === true,
            explosive:
              (hasExplosive && Math.random() < 0.3) ||
              (traits?.explosiveChance !== undefined &&
                Math.random() < traits.explosiveChance),
            trail: [],
          });
        }
      }
    }
  }

  private transitionRoom(dir: Direction) {
    const cur = this.currentRoom;
    const delta = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] }[dir];
    const nextKey = `${cur.gx + delta[0]},${cur.gy + delta[1]}`;
    const nextRoom = this.floor.rooms[nextKey];
    if (!nextRoom) return;

    this.floor.currentRoomKey = nextKey;
    nextRoom.visited = true;
    this.startSceneTransition('ROOM', { dir });
    if (this.layer === 'NET') this.snapNetEnemiesToBridges(nextRoom);
    sound.setRoomAcoustics(this.floor.sector, nextRoom.type, this.isEndless);
    this.projectiles = [];
    this.particles = [];
    this.afterimages = [];

    const pad = WALL_THICKNESS + 32;
    if (dir === 'N') {
      this.player.x = ROOM_W / 2;
      this.player.y = ROOM_H - pad;
      this.camera.slideY = -105;
    } else if (dir === 'S') {
      this.player.x = ROOM_W / 2;
      this.player.y = pad;
      this.camera.slideY = 105;
    } else if (dir === 'W') {
      this.player.x = ROOM_W - pad;
      this.player.y = ROOM_H / 2;
      this.camera.slideX = -135;
    } else if (dir === 'E') {
      this.player.x = pad;
      this.player.y = ROOM_H / 2;
      this.camera.slideX = 135;
    }

    if (this.effectiveCameraMode !== 'ROOM') {
      this.camera.x = Math.max(185, Math.min(ROOM_W - 185, this.player.x));
      this.camera.y = Math.max(120, Math.min(ROOM_H - 120, this.player.y));
    }

    // The Net may have moved the floor around; never drop Wolf into the void.
    if (this.layer === 'NET') {
      const net = this.getNetRoom(nextRoom);
      if (!this.isOnNetBridge(net, this.player.x, this.player.y)) {
        const snap = this.nearestBridgePoint(net, this.player.x, this.player.y);
        this.player.x = snap.x;
        this.player.y = snap.y;
      }
    }
    this.maybeRespawnOnEntry(nextRoom);

    if (!nextRoom.cleared) {
      if (nextRoom.type === 'BOSS' && nextRoom.enemies[0]) {
        this.showBanner(`БОСС ЭТАЖА ${this.floor.sector}: ${nextRoom.enemies[0].name}`, 3.2);
      }
    } else if (nextRoom.type === 'IMPLANT_LAB') {
      this.showBanner('Клиника имплантов — заберите нейро-модуль', 2.4);
    } else if (nextRoom.type === 'SHOP') {
      this.showBanner('Риппер-док: потратьте кредиты (₽) на усиление или ключ-карту', 2.6);
    } else if (nextRoom.type === 'VAULT') {
      this.showBanner('Секретный сейф корпорации — забирайте редкий лут!', 2.8);
    } else if (nextRoom.type === 'TRAP') {
      this.showBanner('Периметр без охраны: лазеры и мины — вскройте сейфы', 2.8);
    }

    sound.setMusicMode(this.computeMusicMode());
    this.persistRun();
    this.emitHud();
  }

  private startSceneTransition(
    kind: SceneTransitionKind,
    opts: { dir?: Direction; duration?: number; color?: string } = {}
  ) {
    const duration =
      opts.duration ??
      (kind === 'ROOM' ? 0.34 : kind === 'LAYER' ? 0.62 : kind === 'SECTOR' ? 1.1 : 0.9);
    this.transitionFx = {
      kind,
      timer: duration,
      duration,
      dir: opts.dir ?? null,
      color: opts.color ?? (this.layer === 'NET' ? '#F8FAFC' : '#22D3EE'),
      toLayer: this.layer,
    };
  }

  private getEnemyChronoBoost(e: EnemyState): { boost: number; color: string } {
    if (e.chronoActiveTimer <= 0) return { boost: 1.0, color: '#38BDF8' };
    for (const id of e.implants) {
      if (id === 'enemy_chrono_65') return { boost: 1.95, color: ENEMY_IMPLANTS[id].color };
      if (id === 'enemy_chrono_45') return { boost: 1.65, color: ENEMY_IMPLANTS[id].color };
      if (id === 'enemy_chrono_25') return { boost: 1.35, color: ENEMY_IMPLANTS[id].color };
    }
    return { boost: 1.0, color: '#38BDF8' };
  }

  private applyEnemyRemoteHack(type: EnemyHackType, sourceName: string) {
    const p = this.player;
    const resist = this.hasImplant('emp_shielding') ? 0.5 : 1.0;
    const def = ENEMY_HACK_DEFS[type];

    sound.playHackedByEnemy();
    this.addShake(4.5, 0.14);
    this.spawnParticles(p.x, p.y, 12, def.color, 180, 'SPARK', 3.5);
    this.particles.push({
      x: p.x,
      y: p.y,
      vx: 0,
      vy: 0,
      size: 65,
      color: def.color,
      life: 0.25,
      maxLife: 0.25,
      drag: 1,
      shape: 'RING',
    });

    if (type === 'OPTIC_JAM') {
      p.jamTimer = Math.max(p.jamTimer, 2.8 * resist);
      this.spawnFloatingText(p.x, p.y - 34, `${def.shortLabel}!`, def.color, 1.0);
    } else if (type === 'RAM_LOCK') {
      p.ram = Math.max(0, p.ram - (resist < 1 ? 1 : 2));
      p.ramLockTimer = Math.max(p.ramLockTimer, 3.0 * resist);
      this.spawnFloatingText(p.x, p.y - 34, `${def.shortLabel}!`, def.color, 1.0);
    } else if (type === 'SERVO_SLOW') {
      p.servoLockTimer = Math.max(p.servoLockTimer, 2.6 * resist);
      this.spawnFloatingText(p.x, p.y - 34, `${def.shortLabel}!`, def.color, 1.0);
    } else if (type === 'CHRONO_SIPHON') {
      p.chronoEnergy = Math.max(0, p.chronoEnergy - 22 * resist);
      if (p.chronoActive && resist >= 1) {
        p.chronoActive = false;
        sound.setChronoMuffle(false);
      }
      this.spawnFloatingText(p.x, p.y - 34, `${def.shortLabel}!`, def.color, 1.0);
    }

    this.showBanner(`Удалённый взлом (${sourceName}): ${def.name}`, 2.3);
  }

  /** Sector pressure: once a fight is nearly won, an SBI squad breaches in. */
  /** Cleared combat rooms slowly repopulate: the Net is never quiet for long. */
  private updateRoomRespawns(dt: number) {
    for (const room of Object.values(this.floor.rooms)) {
      if (room.type !== 'COMBAT' || !room.cleared) continue;
      if (room.respawnTimer === undefined || room.respawnTimer <= 0) continue;
      // Wolf's presence holds the room; the timer only runs while he is away.
      if (room.key === this.floor.currentRoomKey) continue;
      room.respawnTimer -= dt;
    }
  }

  private maybeRespawnOnEntry(room: RoomData) {
    if (room.type !== 'COMBAT' || !room.cleared) return;
    if (room.respawnTimer === undefined || room.respawnTimer > 0) return;
    if (!this.respawnRoomGuards(room)) return;
    this.showBanner(
      'СБ ПЕРЕХВАТИЛА ПОМЕЩЕНИЕ: охрана и трояны снова в комнате — Сеть не стоит на месте!',
      3.2
    );
  }

  private respawnRoomGuards(room: RoomData): boolean {
    if (room.enemies.some((e) => e.hp > 0)) return false;
    const sector = this.floor.sector;
    const pool: EnemyType[] = isServiceSector(sector)
      ? SERVICE_ENEMY_POOL
      : sector <= 2
        ? ['PATROL', 'BREACHER', 'SHIELD', 'DRONE']
        : ['BREACHER', 'SHIELD', 'CHRONO_AGENT', 'WOLF_HUNTER', 'EXO_ENFORCER'];
    const spots = [
      { x: WALL_THICKNESS + 76, y: WALL_THICKNESS + 76 },
      { x: ROOM_W - WALL_THICKNESS - 76, y: ROOM_H - WALL_THICKNESS - 76 },
      { x: ROOM_W / 2, y: WALL_THICKNESS + 96 },
      { x: WALL_THICKNESS + 96, y: ROOM_H / 2 },
    ];

    const guardCount = Math.min(5, 2 + (sector >= 3 ? 1 : 0) + (Math.random() < 0.45 ? 1 : 0));
    for (let i = 0; i < guardCount; i++) {
      const spot = spots[i % spots.length];
      const type = pool[Math.floor(Math.random() * pool.length)];
      room.enemies.push(
        this.mutateLateEnemy(
          createEnemy(
            type,
            spot.x + (Math.random() - 0.5) * 44,
            spot.y + (Math.random() - 0.5) * 44,
            sector,
            this.difficultyId,
            i === 0 && Math.random() < 0.3
          )
        )
      );
    }

    const trojanCount = 1 + (sector >= 4 ? 1 : 0) + (Math.random() < 0.4 ? 1 : 0);
    for (let i = 0; i < trojanCount; i++) {
      const spot = spots[(i + 2) % spots.length];
      room.enemies.push(
        this.mutateLateEnemy(
          createTrojan(
            spot.x + (Math.random() - 0.5) * 70,
            spot.y + (Math.random() - 0.5) * 70,
            sector,
            this.difficultyId
          )
        )
      );
    }

    room.cleared = false;
    room.initialEnemies = room.enemies.length;
    room.reinforcementSquads = 1 + (sector >= 3 ? 1 : 0);
    room.respawnTimer = 0;
    room.respawnCount = (room.respawnCount ?? 0) + 1;
    room.grenades = [];
    this.spawnParticles(ROOM_W / 2, ROOM_H / 2, 24, '#EF4444', 220, 'SPARK', 4);
    sound.playHackWarning();
    this.persistRun();
    return true;
  }

  private tryReinforcements() {
    const room = this.currentRoom;
    if (room.cleared || room.type !== 'COMBAT') return;
    if (room.reinforcementSquads === undefined || room.reinforcementSquads <= 0) return;

    const initial = room.initialEnemies ?? room.enemies.length;
    if (room.enemies.length > Math.max(1, Math.ceil(initial * 0.35))) return;

    room.reinforcementSquads--;
    const squadSize =
      2 +
      (this.difficultyId === 'NIGHTMARE' ? 2 : this.difficultyId === 'APEX' ? 1 : 0) +
      (this.floor.sector >= 5 ? 1 : 0);
    const types: EnemyType[] = isServiceSector(this.floor.sector)
      ? SERVICE_ENEMY_POOL
      : this.floor.sector <= 2
        ? ['PATROL', 'BREACHER', 'SHIELD']
        : ['BREACHER', 'SHIELD', 'CHRONO_AGENT', 'WOLF_HUNTER']; // CHRONO_AGENT only from sector 3
    const spots = [
      { x: WALL_THICKNESS + 70, y: ROOM_H / 2 },
      { x: ROOM_W - WALL_THICKNESS - 70, y: ROOM_H / 2 },
      { x: ROOM_W / 2, y: WALL_THICKNESS + 70 },
      { x: ROOM_W / 2, y: ROOM_H - WALL_THICKNESS - 70 },
    ];

    for (let i = 0; i < squadSize; i++) {
      const spot = spots[i % spots.length];
      const type = types[(i + Math.floor(Math.random() * types.length)) % types.length];
      room.enemies.push(
        this.mutateLateEnemy(
          createEnemy(
            type,
            spot.x + (Math.random() - 0.5) * 46,
            spot.y + (Math.random() - 0.5) * 46,
            this.floor.sector,
            this.difficultyId,
            i === 0 && this.difficultyId !== 'RECRUIT'
          )
        )
      );
      this.spawnParticles(spot.x, spot.y, 16, '#EF4444', 190, 'SPARK', 4);
    }

    sound.playHackWarning();
    this.addShake(5, 0.16);
    this.showBanner('ПОДКРЕПЛЕНИЕ СБ! Прикрытие пробито — к бою!', 2.6);
  }

  private updateEnemies(worldDt: number) {
    const room = this.currentRoom;
    const p = this.player;

    for (const e of [...room.enemies]) {
      if (!room.enemies.includes(e)) continue;
      // Enemies in the other reality are dormant: only bosses bridge both layers.
      if (!this.enemyInLayer(e, this.layer)) continue;

      // Net programs run their own small AI instead of the street-squad script.
      if (e.netRole) {
        this.updateNetEnemy(e, worldDt);
        continue;
      }

      if (e.flashTimer > 0) e.flashTimer -= worldDt;
      if (e.blindTimer > 0) e.blindTimer -= worldDt;
      if (e.frozenTimer > 0) e.frozenTimer -= worldDt;
      if (e.shockedTimer > 0) e.shockedTimer -= worldDt;
      if (e.hackedAllyTimer > 0) e.hackedAllyTimer -= worldDt;
      if (e.markedTimer > 0) e.markedTimer -= worldDt;
      if (e.blinkCooldownTimer > 0) e.blinkCooldownTimer -= worldDt;

      // Update enemy afterimages
      if (e.afterimages.length > 0) {
        e.afterimages = e.afterimages
          .map((ai) => ({ ...ai, life: ai.life - worldDt }))
          .filter((ai) => ai.life > 0);
      }

      // Poison DoT from Toxic Fangs
      if (e.poisonTimer > 0) {
        e.poisonTimer -= worldDt;
        e.poisonTickTimer -= worldDt;
        if (e.poisonTickTimer <= 0) {
          e.poisonTickTimer = 0.55;
          this.damageEnemy(e, 7, true, '#84CC16');
          if (!room.enemies.includes(e)) continue;
        }
      }

      // Energy barrier recharge
      if (e.maxEnergyShield > 0) {
        if (e.shieldRegenDelay > 0) {
          e.shieldRegenDelay -= worldDt;
        } else if (e.energyShield < e.maxEnergyShield && e.shockedTimer <= 0) {
          e.energyShield = Math.min(e.maxEnergyShield, e.energyShield + (e.isBoss ? 14 : 7) * worldDt);
        }
      }

      // Nanoregen implant
      if (
        e.implants.includes('enemy_nanoregen') &&
        e.shockedTimer <= 0 &&
        e.poisonTimer <= 0 &&
        e.hp < e.maxHp
      ) {
        e.hp = Math.min(e.maxHp, e.hp + (e.isBoss ? 11 : 4.5) * worldDt);
      }

      if (e.shockedTimer > 0) {
        e.chronoActiveTimer = 0;
        e.hackUploadTimer = 0;
        e.hackType = null;
        continue;
      }

      if (e.blindTimer > 0 || e.hackedAllyTimer > 0) {
        e.hackUploadTimer = 0;
        e.hackType = null;
      }

      // Enemy remote quickhack upload against Wolf
      const canRemoteHack =
        e.type === 'TECH' ||
        e.type === 'CHRONO_AGENT' ||
        e.type === 'BOSS_COMMISSAR' ||
        e.type === 'BOSS_NETRUNNER' ||
        e.type === 'BOSS_WARDEN' ||
        e.type === 'BOSS_OVERLORD';

      if (canRemoteHack && e.blindTimer <= 0 && e.hackedAllyTimer <= 0) {
        if (e.hackUploadTimer > 0) {
          e.hackUploadTimer -= worldDt;
          if (e.hackUploadTimer <= 0) {
            const hackType = e.hackType ?? 'OPTIC_JAM';
            e.hackUploadTimer = 0;
            e.hackType = null;
            e.hackCooldownTimer = e.isBoss ? 5.2 : 6.8;
            this.applyEnemyRemoteHack(hackType, e.name);
          }
        } else {
          e.hackCooldownTimer -= worldDt;
          const distToWolf = Math.hypot(p.x - e.x, p.y - e.y);
          const anotherUploading = room.enemies.some((other) => other.hackUploadTimer > 0);
          if (e.hackCooldownTimer <= 0 && distToWolf <= (e.isBoss ? 540 : 410) && !anotherUploading) {
            let pool: EnemyHackType[] = ['OPTIC_JAM', 'SERVO_SLOW'];
            if (e.type === 'CHRONO_AGENT') pool = ['CHRONO_SIPHON', 'RAM_LOCK'];
            else if (e.type === 'BOSS_COMMISSAR') pool = ['OPTIC_JAM', 'SERVO_SLOW'];
            else if (e.type === 'BOSS_NETRUNNER') pool = ['RAM_LOCK', 'OPTIC_JAM', 'CHRONO_SIPHON'];
            else if (e.type === 'BOSS_WARDEN') pool = ['CHRONO_SIPHON', 'SERVO_SLOW'];
            else if (e.type === 'BOSS_OVERLORD') pool = ['OPTIC_JAM', 'RAM_LOCK', 'SERVO_SLOW', 'CHRONO_SIPHON'];

            const chosen = pool[Math.floor(Math.random() * pool.length)];
            e.hackType = chosen;
            e.hackUploadDuration = e.isBoss ? 1.3 : 1.55;
            e.hackUploadTimer = e.hackUploadDuration;
            sound.playHackWarning();
            const def = ENEMY_HACK_DEFS[chosen];
            this.spawnFloatingText(
              e.x,
              e.y - e.radius - 18,
              `ВЗЛОМ: ${def.shortLabel}`,
              def.color,
              0.92
            );
          }
        }
      }

      // Enemy Chrono Implant cycle (multi-use & frequent)
      const chronoImplantId = e.implants.find((id) => id.startsWith('enemy_chrono')) as
        | EnemyImplantId
        | undefined;
      if (chronoImplantId && e.blindTimer <= 0 && e.hackedAllyTimer <= 0) {
        if (e.chronoActiveTimer > 0) {
          e.chronoActiveTimer -= worldDt;
          if (Math.random() < 0.42) {
            e.afterimages.push({
              x: e.x,
              y: e.y,
              aimAngle: e.aimAngle,
              life: 0.25,
              color: ENEMY_IMPLANTS[chronoImplantId].color,
            });
          }
        } else {
          e.chronoCooldownTimer -= worldDt;
          if (e.chronoCooldownTimer <= 0) {
            e.chronoActiveTimer = e.isBoss ? 4.4 : e.isElite ? 3.8 : 3.2;
            e.chronoCooldownTimer = e.isBoss ? 3.4 : e.isElite ? 2.6 : 3.3;
            const def = ENEMY_IMPLANTS[chronoImplantId];
            this.spawnFloatingText(
              e.x,
              e.y - e.radius - 14,
              def.shortLabel,
              def.color,
              0.92
            );
          }
        }
      }

      // Repeated active combat implants for multi-implant guards & elites
      if (e.blindTimer <= 0 && e.hackedAllyTimer <= 0) {
        // Periodic Blink Warp
        if (e.implants.includes('enemy_blink') && e.blinkCooldownTimer <= 0 && e.frozenTimer <= 0) {
          e.blinkCooldownTimer = e.isElite ? 2.9 : 3.7;
          const flankAng = Math.atan2(p.y - e.y, p.x - e.x) + (Math.random() < 0.5 ? 1.2 : -1.2);
          const nx = Math.max(WALL_THICKNESS + e.radius + 10, Math.min(ROOM_W - WALL_THICKNESS - e.radius - 10, e.x + Math.cos(flankAng) * 95));
          const ny = Math.max(WALL_THICKNESS + e.radius + 10, Math.min(ROOM_H - WALL_THICKNESS - e.radius - 10, e.y + Math.sin(flankAng) * 95));
          e.afterimages.push({ x: e.x, y: e.y, aimAngle: e.aimAngle, life: 0.32, color: '#2DD4BF' });
          e.x = nx;
          e.y = ny;
          this.spawnParticles(e.x, e.y, 9, '#2DD4BF', 160, 'SPARK', 3);
        }

        // Combat Dash Surge
        if (e.dashTimer > 0) {
          e.dashTimer -= worldDt;
          if (Math.random() < 0.65) {
            e.afterimages.push({ x: e.x, y: e.y, aimAngle: e.aimAngle, life: 0.22, color: '#38BDF8' });
          }
        } else if (e.implants.includes('enemy_dash_surge') && e.dashCooldownTimer <= 0 && e.frozenTimer <= 0) {
          e.dashCooldownTimer = e.isElite ? 2.5 : 3.3;
          e.dashTimer = 0.16;
          const a = Math.atan2(p.y - e.y, p.x - e.x) + (Math.random() < 0.5 ? 0.85 : -0.85);
          e.dashDirX = Math.cos(a);
          e.dashDirY = Math.sin(a);
          sound.playEnemyDash(e.x, e.y);
          this.spawnParticles(e.x, e.y, 7, '#38BDF8', 130, 'SPARK', 3);
        } else if (e.dashCooldownTimer > 0) {
          e.dashCooldownTimer -= worldDt;
        }

        // Periodic Electro Shock Pulse
        if (e.implants.includes('enemy_shock_pulse')) {
          if (e.shockChargeTimer > 0) {
            e.shockChargeTimer -= worldDt;
            if (e.shockChargeTimer <= 0) {
              e.shockCooldownTimer = e.isElite ? 3.8 : 4.8;
              this.particles.push({
                x: e.x,
                y: e.y,
                vx: 0,
                vy: 0,
                size: 105,
                color: '#FDE047',
                life: 0.25,
                maxLife: 0.25,
                drag: 1,
                shape: 'RING',
              });
              if (Math.hypot(p.x - e.x, p.y - e.y) <= 105 + p.radius) {
                this.damagePlayer(1);
                this.spawnFloatingText(e.x, e.y - 24, 'ЭМИ-РАЗРЯД!', '#FDE047', 1.0);
              }
            }
          } else {
            e.shockCooldownTimer -= worldDt;
            if (e.shockCooldownTimer <= 0 && Math.hypot(p.x - e.x, p.y - e.y) <= 220) {
              e.shockChargeTimer = 0.72;
              sound.playShockCharge();
            }
          }
        }

        // Reactive Optical Camo Cloak
        if (e.cloakTimer > 0) {
          e.cloakTimer -= worldDt;
        } else if (e.implants.includes('enemy_reactive_cloak')) {
          e.cloakCooldownTimer -= worldDt;
          if (e.cloakCooldownTimer <= 0) {
            e.cloakTimer = 1.9;
            e.cloakCooldownTimer = e.isElite ? 4.2 : 5.2;
            this.spawnFloatingText(e.x, e.y - e.radius - 12, 'МАСКИРОВКА', '#94A3B8', 0.85);
          }
        }
      }

      const diff = DIFFICULTIES[this.difficultyId] ?? DIFFICULTIES.STALKER;
      const slowFactor = e.frozenTimer > 0 ? 0.5 : 1.0;
      const berserkMult =
        e.implants.includes('enemy_berserk') && e.hp < e.maxHp * 0.5 ? 1.45 : 1.0;
      const { boost: chronoBoost } = this.getEnemyChronoBoost(e);
      const mut = this.sectorMutationDef;
      const effDt =
        worldDt *
        slowFactor *
        berserkMult *
        chronoBoost *
        diff.enemySpeedMult *
        (mut?.enemySpeedMult ?? 1);
      const fireRateScale = diff.enemyFireRateMult * (mut?.enemyFireRateMult ?? 1);
      const fireDt = effDt * fireRateScale;
      const ai = ENEMY_AI_PROFILES[e.type];
      const seesPlayer = hasLineOfSight(e.x, e.y, p.x, p.y, room.obstacles);
      if (seesPlayer) {
        e.lastSeenX = p.x;
        e.lastSeenY = p.y;
      }
      // Units that need a clean shot hold fire behind cover instead of shooting walls.
      e.tacticalSuppressed = !seesPlayer && ai.suppressWithoutLos && e.hackedAllyTimer <= 0;
      if (e.repositionTimer && e.repositionTimer > 0) e.repositionTimer -= worldDt;

      // Without line of sight they push toward the last known position, not the exact player.
      let targetX = e.isBoss || seesPlayer ? p.x : e.lastSeenX ?? p.x;
      let targetY = e.isBoss || seesPlayer ? p.y : e.lastSeenY ?? p.y;
      let targetingCop = false;

      if (e.hackedAllyTimer > 0) {
        let bestCop: EnemyState | null = null;
        let bestDist = Infinity;
        for (const other of room.enemies) {
          if (other.id === e.id || other.hackedAllyTimer > 0) continue;
          const d = Math.hypot(other.x - e.x, other.y - e.y);
          if (d < bestDist) {
            bestDist = d;
            bestCop = other;
          }
        }
        if (bestCop) {
          targetX = bestCop.x;
          targetY = bestCop.y;
          targetingCop = true;
        }
      }

      const dx = targetX - e.x;
      const dy = targetY - e.y;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const angleToTarget = Math.atan2(dy, dx);

      if (e.blindTimer > 0) {
        e.stateTimer -= effDt;
        if (e.stateTimer <= 0) {
          e.stateTimer = 0.6;
          const ra = Math.random() * Math.PI * 2;
          e.vx = Math.cos(ra) * 65;
          e.vy = Math.sin(ra) * 65;
        }
        e.aimAngle += effDt * 3;
      } else {
        e.aimAngle = angleToTarget;

        if (e.type === 'SHIELD') {
          let diff = angleToTarget - e.shieldAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          e.shieldAngle += Math.sign(diff) * Math.min(Math.abs(diff), effDt * 2.1);
        }

        if (e.type === 'PATROL') {
          const desired = 210;
          const strafe = Math.sin(this.time * 2 + e.id) * 65;
          const radial = dist > desired + 35 ? 105 : dist < desired - 35 ? -90 : 0;
          e.vx = Math.cos(angleToTarget) * radial - Math.sin(angleToTarget) * strafe;
          e.vy = Math.sin(angleToTarget) * radial + Math.cos(angleToTarget) * strafe;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop)) {
            e.attackCooldown = 1.35 + Math.random() * 0.5;
            this.fireEnemyBullet(e, angleToTarget, 310, 1, e.hackedAllyTimer > 0);
          }
        } else if (e.type === 'SHIELD') {
          const spd = 82;
          e.vx = Math.cos(angleToTarget) * spd;
          e.vy = Math.sin(angleToTarget) * spd;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop)) {
            e.attackCooldown = 1.9;
            e.burstRemaining = 2;
            e.burstTimer = 0;
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.18;
              this.fireEnemyBullet(
                e,
                angleToTarget + (Math.random() - 0.5) * 0.1,
                290,
                1,
                e.hackedAllyTimer > 0
              );
            }
          }
        } else if (e.type === 'BREACHER') {
          const spd = 148;
          e.vx = Math.cos(angleToTarget) * spd;
          e.vy = Math.sin(angleToTarget) * spd;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && dist < 290 && (!e.hackedAllyTimer || targetingCop)) {
            e.attackCooldown = 1.75;
            for (let s = -2; s <= 2; s++) {
              this.fireEnemyBullet(e, angleToTarget + s * 0.14, 305, 1, e.hackedAllyTimer > 0);
            }
          }
        } else if (e.type === 'SNIPER') {
          if (e.telegraphTimer > 0) {
            e.vx = 0;
            e.vy = 0;
            e.telegraphTimer -= effDt;
            if (e.telegraphTimer > 0.35) {
              e.telegraphAngle = angleToTarget;
            }
            e.aimAngle = e.telegraphAngle;
            if (e.telegraphTimer <= 0) {
              this.fireEnemyBullet(e, e.telegraphAngle, 690, 2, e.hackedAllyTimer > 0, '#EF4444', 6);
              e.attackCooldown = 2.1;
              // Snipers relocate after every shot so they cannot be pre-aimed.
              e.repositionTimer = 1.2;
              e.flankSign = -(e.flankSign ?? 1);
            }
          } else {
            const away = dist < 240 ? -105 : dist > 380 ? 85 : 0;
            e.vx = Math.cos(angleToTarget) * away;
            e.vy = Math.sin(angleToTarget) * away;
            e.attackCooldown -= fireDt;
            if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop)) {
              const lead = leadTarget(p.x, p.y, p.vx, p.vy, ai.lead);
              e.telegraphDuration = 1.05;
              e.telegraphTimer = 1.05;
              e.telegraphAngle = Math.atan2(lead.y - e.y, lead.x - e.x);
            }
          }
        } else if (e.type === 'GUARD_SWARM') {
          // Guard hive: circles wide, fires heavy bolts and keeps releasing mites.
          const orbitAngle = angleToTarget + Math.PI / 2 * (e.flankSign ?? 1);
          const approach = dist > 320 ? 115 : dist < 200 ? -85 : 0;
          e.vx = Math.cos(angleToTarget) * approach + Math.cos(orbitAngle) * 95;
          e.vy = Math.sin(angleToTarget) * approach + Math.sin(orbitAngle) * 95;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop)) {
            e.attackCooldown = 2.1;
            e.burstRemaining = 4;
            e.burstTimer = 0;
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.09;
              this.fireEnemyBullet(
                e,
                angleToTarget + Math.sin(e.burstRemaining * 0.8) * 0.18,
                335,
                1,
                e.hackedAllyTimer > 0,
                '#A3E635',
                5
              );
            }
          }
          // МОШКИ БОЛЬШЕ НЕ ПОЯВЛЯЮТСЯ САМИ ПО СЕБЕ — только из люка/при смерти улья.
          e.healCooldownTimer -= effDt;
          if (e.healCooldownTimer <= 0 && !e.hackedAllyTimer) {
            e.healCooldownTimer = 4.2;
          }
        } else if (e.type === 'SWARM_MITE') {
          // Tiny glowing drone: fast, erratic, hits for at most one heart.
          const wobble = Math.sin(this.time * 9 + e.id) * 0.26;
          const chase = angleToTarget + wobble;
          const spd = dist > 80 ? 178 : 95;
          e.vx = Math.cos(chase) * spd;
          e.vy = Math.sin(chase) * spd;
          e.attackCooldown -= fireDt;
          if (
            e.attackCooldown <= 0 &&
            dist < 360 &&
            seesPlayer &&
            (!e.hackedAllyTimer || targetingCop)
          ) {
            e.attackCooldown = 1.7 + Math.random() * 0.8;
            this.fireEnemyBullet(e, angleToTarget, 255, 1, e.hackedAllyTimer > 0, '#67E8F9', 3.4);
          }
        } else if (e.type === 'SWARM_DRONE') {
          // Swarm drones pack tightly, orbit fast and spit short fans of darts.
          const orbitAngle = angleToTarget + Math.PI / 2 * (e.flankSign ?? 1);
          const approach = dist > 260 ? 150 : dist < 150 ? -120 : 0;
          e.vx = Math.cos(angleToTarget) * approach + Math.cos(orbitAngle) * 165;
          e.vy = Math.sin(angleToTarget) * approach + Math.sin(orbitAngle) * 165;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop)) {
            e.attackCooldown = 1.1;
            e.burstRemaining = 3;
            e.burstTimer = 0;
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.1;
              for (const s of [-1, 0, 1]) {
                this.fireEnemyBullet(
                  e,
                  angleToTarget + s * 0.13 + (Math.random() - 0.5) * 0.05,
                  355,
                  1,
                  e.hackedAllyTimer > 0,
                  '#67E8F9',
                  4.2
                );
              }
            }
          }
        } else if (e.type === 'PHANTOM_SNIPER') {
          if (e.telegraphTimer > 0) {
            e.vx = 0;
            e.vy = 0;
            e.telegraphTimer -= effDt;
            if (e.telegraphTimer > 0.35) {
              e.telegraphAngle = angleToTarget;
            }
            e.aimAngle = e.telegraphAngle;
            if (e.telegraphTimer <= 0) {
              this.fireEnemyBullet(e, e.telegraphAngle, 760, 2, e.hackedAllyTimer > 0, '#A5B4FC', 6.5);
              e.attackCooldown = 2.5;
              // Phantoms do not sidestep: they blink to a fresh angle after every shot.
              this.relocateEnemy(e, 250, 380);
              e.flankSign = -(e.flankSign ?? 1);
            }
          } else {
            const away = dist < 280 ? -100 : dist > 430 ? 85 : 0;
            e.vx = Math.cos(angleToTarget) * away;
            e.vy = Math.sin(angleToTarget) * away;
            e.attackCooldown -= fireDt;
            if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop) && (seesPlayer || targetingCop)) {
              const lead = leadTarget(p.x, p.y, p.vx, p.vy, ai.lead);
              e.telegraphDuration = 1.25;
              e.telegraphTimer = 1.25;
              e.telegraphAngle = Math.atan2(lead.y - e.y, lead.x - e.x);
            }
          }
        } else if (e.type === 'DRONE') {
          const orbitAngle = angleToTarget + Math.PI / 2;
          const approach = dist > 210 ? 115 : dist < 130 ? -90 : 0;
          e.vx = Math.cos(angleToTarget) * approach + Math.cos(orbitAngle) * 110;
          e.vy = Math.sin(angleToTarget) * approach + Math.sin(orbitAngle) * 110;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop)) {
            e.attackCooldown = 1.5;
            e.burstRemaining = 3;
            e.burstTimer = 0;
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.13;
              this.fireEnemyBullet(e, angleToTarget, 340, 1, e.hackedAllyTimer > 0, '#38BDF8');
            }
          }
        } else if (e.type === 'TECH') {
          const away = dist < 200 ? -95 : dist > 320 ? 85 : 0;
          e.vx = Math.cos(angleToTarget) * away - Math.sin(angleToTarget) * 55;
          e.vy = Math.sin(angleToTarget) * away + Math.cos(angleToTarget) * 55;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop) && (seesPlayer || targetingCop)) {
            e.attackCooldown = 2.6;
            // Cyber-officers throw ahead of Wolf's movement to cut off the dodge.
            const lead = leadTarget(p.x, p.y, p.vx, p.vy, 0.7);
            room.grenades.push({
              id: allocId(),
              x: e.x,
              y: e.y,
              startX: e.x,
              startY: e.y,
              targetX: lead.x + (Math.random() - 0.5) * 40,
              targetY: lead.y + (Math.random() - 0.5) * 40,
              timer: 1.25,
              duration: 1.25,
              radius: 78,
              damage: 2,
              fromAlly: e.hackedAllyTimer > 0,
            });
          }
        } else if (e.type === 'CYBER_HOUND') {
          if (e.telegraphTimer > 0) {
            e.vx = 0;
            e.vy = 0;
            e.telegraphTimer -= effDt;
            if (e.telegraphTimer <= 0) {
              e.burstRemaining = 1;
              e.burstTimer = 0.24; // Lunge duration
              e.telegraphAngle = angleToTarget;
            }
          } else if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            e.vx = Math.cos(e.telegraphAngle) * 430;
            e.vy = Math.sin(e.telegraphAngle) * 430;
            if (e.burstTimer <= 0) {
              e.burstRemaining = 0;
              e.attackCooldown = 1.4;
            }
          } else {
            e.vx = Math.cos(angleToTarget) * 165;
            e.vy = Math.sin(angleToTarget) * 165;
            e.attackCooldown -= fireDt;
            if (e.attackCooldown <= 0 && dist < 230 && (!e.hackedAllyTimer || targetingCop)) {
              const lead = leadTarget(p.x, p.y, p.vx, p.vy, ai.lead);
              e.telegraphDuration = 0.42;
              e.telegraphTimer = 0.42;
              e.telegraphAngle = Math.atan2(lead.y - e.y, lead.x - e.x);
            }
          }
        } else if (e.type === 'FLAMER') {
          const spd = dist > 180 ? 112 : 45;
          e.vx = Math.cos(angleToTarget) * spd;
          e.vy = Math.sin(angleToTarget) * spd;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && dist < 270 && (!e.hackedAllyTimer || targetingCop)) {
            e.attackCooldown = 1.85;
            e.burstRemaining = 6;
            e.burstTimer = 0;
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.08;
              this.fireEnemyBullet(
                e,
                angleToTarget + (Math.random() - 0.5) * 0.36,
                275,
                1,
                e.hackedAllyTimer > 0,
                '#F97316',
                6
              );
            }
          }
        } else if (e.type === 'CHRONO_AGENT') {
          const orbit = angleToTarget + Math.PI / 2 * (e.id % 2 === 0 ? 1 : -1);
          const radial = dist > 230 ? 120 : dist < 130 ? -100 : 0;
          e.vx = Math.cos(angleToTarget) * radial + Math.cos(orbit) * 105;
          e.vy = Math.sin(angleToTarget) * radial + Math.sin(orbit) * 105;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop)) {
            e.attackCooldown = 1.35;
            e.burstRemaining = 3;
            e.burstTimer = 0;
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.1;
              this.fireEnemyBullet(
                e,
                angleToTarget + (Math.random() - 0.5) * 0.08,
                365,
                1,
                e.hackedAllyTimer > 0,
                '#C084FC',
                4.8
              );
            }
          }
        } else if (e.type === 'WOLF_HUNTER') {
          const orbit = angleToTarget + (Math.PI / 2) * (e.id % 2 === 0 ? 1 : -1);
          const radial = dist > 250 ? 135 : dist < 140 ? -110 : 0;
          e.vx = Math.cos(angleToTarget) * radial + Math.cos(orbit) * 140;
          e.vy = Math.sin(angleToTarget) * radial + Math.sin(orbit) * 140;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop)) {
            e.attackCooldown = 1.25;
            e.burstRemaining = 3;
            e.burstTimer = 0;
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.095;
              this.fireEnemyBullet(
                e,
                angleToTarget + (Math.random() - 0.5) * 0.06,
                380,
                1,
                e.hackedAllyTimer > 0,
                '#F59E0B',
                5
              );
            }
          }
        } else if (e.type === 'WOLF_SAMURAI') {
          if (e.telegraphTimer > 0) {
            e.vx = 0;
            e.vy = 0;
            e.telegraphTimer -= effDt;
            const lead = leadTarget(p.x, p.y, p.vx, p.vy, ai.lead);
            e.telegraphAngle = Math.atan2(lead.y - e.y, lead.x - e.x);
            if (e.telegraphTimer <= 0) {
              e.burstRemaining = 1;
              e.burstTimer = 0.25;
              sound.playEnemyDash(e.x, e.y);
              for (let s = -1; s <= 1; s++) {
                this.fireEnemyBullet(e, angleToTarget + s * 0.22, 340, 1, e.hackedAllyTimer > 0, '#FB7185', 5.5);
              }
            }
          } else if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            e.vx = Math.cos(e.telegraphAngle) * 465;
            e.vy = Math.sin(e.telegraphAngle) * 465;
            if (Math.random() < 0.7) {
              e.afterimages.push({ x: e.x, y: e.y, aimAngle: e.aimAngle, life: 0.22, color: '#FB7185' });
            }
            if (e.burstTimer <= 0) {
              e.burstRemaining = 0;
              e.attackCooldown = 1.25;
            }
          } else {
            e.vx = Math.cos(angleToTarget) * 175;
            e.vy = Math.sin(angleToTarget) * 175;
            e.attackCooldown -= fireDt;
            if (e.attackCooldown <= 0 && dist < 270 && (!e.hackedAllyTimer || targetingCop)) {
              e.telegraphDuration = 0.38;
              e.telegraphTimer = 0.38;
              e.telegraphAngle = angleToTarget;
            }
          }
        } else if (e.type === 'AEGIS_MEDIC') {
          const away = dist < 250 ? -95 : dist > 380 ? 80 : 0;
          e.vx = Math.cos(angleToTarget) * away - Math.sin(angleToTarget) * 60;
          e.vy = Math.sin(angleToTarget) * away + Math.cos(angleToTarget) * 60;
          e.healCooldownTimer -= effDt;
          if (e.healCooldownTimer <= 0 && !e.hackedAllyTimer) {
            e.healCooldownTimer = 4.2;
            let buffedAny = false;
            for (const ally of room.enemies) {
              if (ally.hackedAllyTimer > 0) continue;
              if ((ally.layer ?? 'REAL') === 'NET') continue;
              if (Math.hypot(ally.x - e.x, ally.y - e.y) > 280) continue;
              const heal = ally.isBoss ? 30 : 22;
              if (ally.hp < ally.maxHp) {
                ally.hp = Math.min(ally.maxHp, ally.hp + heal);
                buffedAny = true;
              }
              const barrierCap = ally.isBoss ? 90 : 34;
              if (ally.maxEnergyShield < barrierCap && ally.energyShield < barrierCap) {
                ally.maxEnergyShield = barrierCap;
                ally.energyShield = barrierCap;
                ally.shieldRegenDelay = 4.2;
                buffedAny = true;
              }
            }
            if (buffedAny) {
              sound.playMedicHeal();
              this.particles.push({
                x: e.x,
                y: e.y,
                vx: 0,
                vy: 0,
                size: 280,
                color: '#22D3EE',
                life: 0.4,
                maxLife: 0.4,
                drag: 1,
                shape: 'RING',
              });
              this.spawnFloatingText(e.x, e.y - 26, 'БАРЬЕР ЭГИДЫ', '#22D3EE', 0.95);
            }
          }
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop)) {
            e.attackCooldown = 1.9;
            this.fireEnemyBullet(e, angleToTarget, 315, 1, e.hackedAllyTimer > 0, '#22D3EE', 4.6);
          }
        } else if (e.type === 'RIOT_MEDIC') {
          const away = dist < 220 ? -105 : dist > 340 ? 90 : 0;
          e.vx = Math.cos(angleToTarget) * away - Math.sin(angleToTarget) * 75;
          e.vy = Math.sin(angleToTarget) * away + Math.cos(angleToTarget) * 75;
          e.healCooldownTimer -= effDt;
          if (e.healCooldownTimer <= 0 && !e.hackedAllyTimer) {
            e.healCooldownTimer = 3.2;
            let healedAny = false;
            for (const ally of room.enemies) {
              if (ally.hackedAllyTimer > 0) continue;
              if (Math.hypot(ally.x - e.x, ally.y - e.y) <= 230 && (ally.hp < ally.maxHp || ally.energyShield < ally.maxEnergyShield)) {
                ally.hp = Math.min(ally.maxHp, ally.hp + (ally.isBoss ? 24 : 18));
                if (ally.maxEnergyShield > 0) {
                  ally.energyShield = Math.min(ally.maxEnergyShield, ally.energyShield + 12);
                }
                healedAny = true;
              }
            }
            if (healedAny) {
              sound.playMedicHeal();
              this.particles.push({
                x: e.x,
                y: e.y,
                vx: 0,
                vy: 0,
                size: 165,
                color: '#34D399',
                life: 0.3,
                maxLife: 0.3,
                drag: 1,
                shape: 'RING',
              });
              this.spawnFloatingText(e.x, e.y - 24, '+ЛЕЧЕНИЕ', '#34D399', 0.95);
            }
          }
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop)) {
            e.attackCooldown = 1.65;
            this.fireEnemyBullet(e, angleToTarget, 320, 1, e.hackedAllyTimer > 0, '#34D399', 4.6);
          }
        } else if (e.type === 'HEAVY_GUNNER') {
          if (e.telegraphTimer > 0) {
            e.vx = 0;
            e.vy = 0;
            e.telegraphTimer -= effDt;
            e.telegraphAngle = angleToTarget;
            if (e.telegraphTimer <= 0) {
              e.burstRemaining = 10;
              e.burstTimer = 0;
              e.attackCooldown = 2.0;
            }
          } else {
            // Heavy gunners hold a firing lane: back off when rushed, close when too far.
            const radial = dist < 190 ? -52 : dist > 340 ? 72 : 0;
            const strafe = Math.sin(this.time * 0.9 + e.id) * 34;
            e.vx = Math.cos(angleToTarget) * radial - Math.sin(angleToTarget) * strafe;
            e.vy = Math.sin(angleToTarget) * radial + Math.cos(angleToTarget) * strafe;
            if (e.burstRemaining > 0) {
              e.burstTimer -= effDt;
              if (e.burstTimer <= 0) {
                e.burstRemaining--;
                e.burstTimer = 0.062;
                this.fireEnemyBullet(
                  e,
                  angleToTarget + (Math.random() - 0.5) * 0.22,
                  355,
                  1,
                  e.hackedAllyTimer > 0,
                  '#FB923C',
                  5
                );
              }
            } else {
              e.attackCooldown -= fireDt;
              if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop)) {
                e.telegraphDuration = 0.65;
                e.telegraphTimer = 0.65;
                e.telegraphAngle = angleToTarget;
              }
            }
          }
        } else if (e.type === 'EXO_ENFORCER') {
          const spd = 76;
          e.vx = Math.cos(angleToTarget) * spd;
          e.vy = Math.sin(angleToTarget) * spd;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop)) {
            if (dist < 120) {
              // Radial stomp ring
              for (let k = 0; k < 10; k++) {
                this.fireEnemyBullet(
                  e,
                  (k / 10) * Math.PI * 2,
                  250,
                  1,
                  e.hackedAllyTimer > 0,
                  '#F59E0B',
                  5.5
                );
              }
              e.attackCooldown = 1.9;
            } else {
              e.burstRemaining = 4;
              e.burstTimer = 0;
              e.attackCooldown = 2.0;
            }
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.11;
              this.fireEnemyBullet(
                e,
                angleToTarget + (Math.random() - 0.5) * 0.18,
                325,
                1,
                e.hackedAllyTimer > 0,
                '#EF4444',
                5.2
              );
            }
          }
        } else if (e.type === 'FURNACE_CREW') {
          // Plant fire team: walks in, then holds a long flame sweep. No flanks.
          const spd = dist > 210 ? 124 : 52;
          e.vx = Math.cos(angleToTarget) * spd;
          e.vy = Math.sin(angleToTarget) * spd;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && dist < 300 && (!e.hackedAllyTimer || targetingCop)) {
            e.attackCooldown = 2.35;
            e.burstRemaining = 10;
            e.burstTimer = 0;
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.07;
              // The stream sweeps sideways so standing still does not save Wolf.
              const sweep = (10 - e.burstRemaining) * 0.045 * (e.id % 2 === 0 ? 1 : -1);
              this.fireEnemyBullet(
                e,
                angleToTarget + sweep + (Math.random() - 0.5) * 0.1,
                252,
                1,
                e.hackedAllyTimer > 0,
                '#FB923C',
                7
              );
            }
          }
        } else if (e.type === 'BOILER_BRUTE') {
          // Boiler brute: a slow wall of metal. Winds up, then charges in a line
          // and slams a ring of burning slugs. It never backs off.
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            e.vx = Math.cos(e.telegraphAngle) * 265;
            e.vy = Math.sin(e.telegraphAngle) * 265;
            if (Math.random() < 0.6) {
              e.afterimages.push({ x: e.x, y: e.y, aimAngle: e.aimAngle, life: 0.2, color: '#F97316' });
            }
            if (e.burstTimer <= 0) {
              e.burstRemaining = 0;
              e.attackCooldown = 2.4;
              for (let k = 0; k < 8; k++) {
                this.fireEnemyBullet(
                  e,
                  (k / 8) * Math.PI * 2,
                  235,
                  2,
                  e.hackedAllyTimer > 0,
                  '#F97316',
                  7
                );
              }
              this.addShake(5, 0.18);
            }
          } else if (e.telegraphTimer > 0) {
            e.vx = 0;
            e.vy = 0;
            e.telegraphTimer -= effDt;
            e.telegraphAngle = angleToTarget;
            if (e.telegraphTimer <= 0) {
              e.burstRemaining = 1;
              e.burstTimer = 0.5;
              sound.playEnemyDash(e.x, e.y);
            }
          } else {
            const spd = dist > 130 ? 92 : 0;
            e.vx = Math.cos(angleToTarget) * spd;
            e.vy = Math.sin(angleToTarget) * spd;
            e.attackCooldown -= fireDt;
            if (e.attackCooldown <= 0 && dist < 440 && (!e.hackedAllyTimer || targetingCop)) {
              e.telegraphDuration = 0.7;
              e.telegraphTimer = 0.7;
              e.telegraphAngle = angleToTarget;
            }
          }
        } else if (e.type === 'PIPE_STALKER') {
          // Pipe stalker: keeps its distance, then jumps behind Wolf and cuts in.
          e.attackCooldown -= fireDt;
          if (e.telegraphTimer > 0) {
            e.vx = 0;
            e.vy = 0;
            e.telegraphTimer -= effDt;
            e.telegraphAngle = angleToTarget;
            if (e.telegraphTimer <= 0) {
              this.relocateEnemy(e, 95, 150);
              e.burstRemaining = 3;
              e.burstTimer = 0;
              e.attackCooldown = 2.7;
              sound.playEnemyDash(e.x, e.y);
            }
          } else {
            const radial = dist < 300 ? -105 : dist > 430 ? 85 : 0;
            const orbit = angleToTarget + (Math.PI / 2) * (e.flankSign ?? 1);
            e.vx = Math.cos(angleToTarget) * radial + Math.cos(orbit) * 78;
            e.vy = Math.sin(angleToTarget) * radial + Math.sin(orbit) * 78;
            if (e.attackCooldown <= 0 && (!e.hackedAllyTimer || targetingCop)) {
              e.telegraphDuration = 0.85;
              e.telegraphTimer = 0.85;
              e.telegraphAngle = angleToTarget;
            }
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.08;
              this.fireEnemyBullet(
                e,
                angleToTarget + (Math.random() - 0.5) * 0.12,
                465,
                1,
                e.hackedAllyTimer > 0,
                '#FDBA74',
                4.8
              );
            }
          }
        } else if (e.type === 'SPARK_SWARM') {
          // Spark swarm: small, fast and erratic. No aim windup, short bursts.
          const wobble = Math.sin(this.time * 13 + e.id) * 0.55;
          const chase = angleToTarget + wobble;
          const spd = dist > 110 ? 205 : 118;
          e.vx = Math.cos(chase) * spd;
          e.vy = Math.sin(chase) * spd;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0 && dist < 300 && (!e.hackedAllyTimer || targetingCop)) {
            e.attackCooldown = 1.0;
            for (const off of [-0.09, 0.09]) {
              this.fireEnemyBullet(
                e,
                angleToTarget + off + (Math.random() - 0.5) * 0.06,
                305,
                1,
                e.hackedAllyTimer > 0,
                '#FACC15',
                3.2
              );
            }
          }
        } else if (e.type === 'FORGE_SENTRY') {
          // Forge sentry: bolted to the floor. Turns on the spot and fires a
          // telegraphed ring of heavy shells; it never chases Wolf.
          e.vx = 0;
          e.vy = 0;
          if (e.telegraphTimer > 0) {
            e.telegraphTimer -= effDt;
            if (e.telegraphTimer <= 0) {
              for (let k = 0; k < 10; k++) {
                this.fireEnemyBullet(
                  e,
                  (k / 10) * Math.PI * 2 + e.id * 0.7,
                  215,
                  1,
                  e.hackedAllyTimer > 0,
                  '#FB923C',
                  6
                );
              }
            }
          } else {
            e.attackCooldown -= fireDt;
            if (e.attackCooldown <= 0 && (seesPlayer || targetingCop) && (!e.hackedAllyTimer || targetingCop)) {
              e.telegraphDuration = 0.85;
              e.telegraphTimer = 0.85;
              e.telegraphAngle = angleToTarget;
              e.attackCooldown = 2.9;
            }
          }
        } else if (e.type === 'BOSS_MECH') {
          if (e.hp < e.maxHp * 0.55 && e.phase === 1) {
            e.phase = 2;
            sound.playBossPhase(e.x, e.y);
            this.addShake(8, 0.24);
            this.spawnFloatingText(e.x, e.y - 45, 'ФАЗА 2 · ПЕРЕГРУЗКА!', '#EF4444', 1.25);
          }
          const spd = e.phase === 2 ? 96 : 68;
          e.vx = Math.cos(angleToTarget) * spd;
          e.vy = Math.sin(angleToTarget) * spd;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0) {
            const pattern = (Math.floor(e.stateTimer) + 1) % 3;
            e.stateTimer = pattern;
            if (pattern === 0) {
              e.burstRemaining = e.phase === 2 ? 12 : 8;
              e.burstTimer = 0;
              e.attackCooldown = 2.1;
            } else if (pattern === 1) {
              const spokes = e.phase === 2 ? 14 : 10;
              for (let k = 0; k < spokes; k++) {
                this.fireEnemyBullet(e, (k / spokes) * Math.PI * 2 + this.time, 260, 1, false, '#F59E0B', 6);
              }
              e.attackCooldown = 1.6;
            } else {
              for (let g = 0; g < (e.phase === 2 ? 3 : 2); g++) {
                room.grenades.push({
                  id: allocId(),
                  x: e.x,
                  y: e.y,
                  startX: e.x,
                  startY: e.y,
                  targetX: p.x + (Math.random() - 0.5) * 140,
                  targetY: p.y + (Math.random() - 0.5) * 140,
                  timer: 1.35,
                  duration: 1.35,
                  radius: 82,
                  damage: 2,
                });
              }
              e.attackCooldown = 1.9;
            }
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.1;
              const spread = (e.burstRemaining % 2 === 0 ? 1 : -1) * 0.18;
              this.fireEnemyBullet(e, angleToTarget + spread, 330, 1, false, '#EF4444', 5.5);
            }
          }
        } else if (e.type === 'BOSS_COMMISSAR') {
          if (e.hp < e.maxHp * 0.5 && e.phase === 1) {
            e.phase = 2;
            sound.playBossPhase(e.x, e.y);
            this.addShake(8, 0.24);
            this.spawnFloatingText(e.x, e.y - 42, 'ФАЗА 2 · ПОДМОГА!', '#38BDF8', 1.25);
            this.spawnBossAdd(room, 'DRONE', ROOM_W / 2 - 140, 120);
            this.spawnBossAdd(room, 'DRONE', ROOM_W / 2 + 140, 120);
          }
          const orbit = angleToTarget + Math.PI / 2;
          const spd = e.phase === 2 ? 175 : 135;
          e.vx = Math.cos(orbit) * spd + Math.cos(angleToTarget) * (dist > 250 ? 90 : -50);
          e.vy = Math.sin(orbit) * spd + Math.sin(angleToTarget) * (dist > 250 ? 90 : -50);
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0) {
            const pattern = (Math.floor(e.stateTimer) + 1) % 3;
            e.stateTimer = pattern;
            if (pattern === 0) {
              for (let k = -2; k <= 2; k++) {
                this.fireEnemyBullet(e, angleToTarget + k * 0.16, 355, 1, false, '#38BDF8', 5.5);
              }
              e.attackCooldown = 1.2;
            } else if (pattern === 1) {
              e.vx = Math.cos(angleToTarget) * 440;
              e.vy = Math.sin(angleToTarget) * 440;
              for (let k = 0; k < 8; k++) {
                this.fireEnemyBullet(e, (k / 8) * Math.PI * 2, 240, 1, false, '#F59E0B', 5);
              }
              e.attackCooldown = 1.4;
            } else {
              e.burstRemaining = e.phase === 2 ? 7 : 5;
              e.burstTimer = 0;
              e.attackCooldown = 1.5;
            }
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.09;
              this.fireEnemyBullet(
                e,
                angleToTarget + (Math.random() - 0.5) * 0.14,
                380,
                1,
                false,
                '#38BDF8',
                5
              );
            }
          }
        } else if (e.type === 'BOSS_WARDEN') {
          if (e.hp < e.maxHp * 0.55 && e.phase === 1) {
            e.phase = 2;
            e.chronoActiveTimer = 5.0;
            sound.playBossPhase(e.x, e.y);
            this.addShake(9, 0.26);
            this.spawnFloatingText(e.x, e.y - 45, 'ФАЗА 2 · САНДЕВИСТАН 65%!', '#C084FC', 1.3);
            this.spawnBossAdd(room, 'CHRONO_AGENT', ROOM_W / 2 - 170, 140);
            this.spawnBossAdd(room, 'DRONE', ROOM_W / 2 + 170, 140);
          }
          const orbit = angleToTarget + Math.PI / 2;
          const spd = e.phase === 2 ? 155 : 110;
          e.vx = Math.cos(orbit) * spd + Math.cos(angleToTarget) * (dist > 220 ? 85 : -45);
          e.vy = Math.sin(orbit) * spd + Math.sin(angleToTarget) * (dist > 220 ? 85 : -45);
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0) {
            const pattern = (Math.floor(e.stateTimer) + 1) % 3;
            e.stateTimer = pattern;
            if (pattern === 0) {
              const spokes = e.phase === 2 ? 16 : 12;
              for (let k = 0; k < spokes; k++) {
                this.fireEnemyBullet(
                  e,
                  (k / spokes) * Math.PI * 2 + this.time * 1.4,
                  275,
                  1,
                  false,
                  '#C084FC',
                  5.8
                );
              }
              e.attackCooldown = 1.45;
            } else if (pattern === 1) {
              e.burstRemaining = e.phase === 2 ? 10 : 7;
              e.burstTimer = 0;
              e.attackCooldown = 1.8;
            } else {
              for (let g = 0; g < (e.phase === 2 ? 4 : 3); g++) {
                room.grenades.push({
                  id: allocId(),
                  x: e.x,
                  y: e.y,
                  startX: e.x,
                  startY: e.y,
                  targetX: p.x + (Math.random() - 0.5) * 180,
                  targetY: p.y + (Math.random() - 0.5) * 180,
                  timer: 1.3,
                  duration: 1.3,
                  radius: 82,
                  damage: 2,
                });
              }
              e.attackCooldown = 1.7;
            }
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.08;
              const offset = (e.burstRemaining - 4) * 0.1;
              this.fireEnemyBullet(e, angleToTarget + offset, 390, 1, false, '#EF4444', 5.5);
            }
          }
        } else if (e.type === 'BOSS_NETRUNNER') {
          if (e.hp < e.maxHp * 0.55 && e.phase === 1) {
            e.phase = 2;
            sound.playBossPhase(e.x, e.y);
            this.addShake(9, 0.25);
            this.spawnFloatingText(e.x, e.y - 44, 'ФАЗА 2 · СЕТЕВОЙ ПРОРЫВ!', '#22D3EE', 1.28);
            this.spawnBossAdd(room, 'TECH', ROOM_W / 2 - 180, 130);
            this.spawnBossAdd(room, 'DRONE', ROOM_W / 2 + 180, 130);
          }
          const orbit = angleToTarget + Math.PI / 2 * (Math.floor(this.time * 0.6) % 2 === 0 ? 1 : -1);
          const radial = dist > 280 ? 115 : dist < 170 ? -125 : 0;
          const spd = e.phase === 2 ? 185 : 140;
          e.vx = Math.cos(orbit) * spd + Math.cos(angleToTarget) * radial;
          e.vy = Math.sin(orbit) * spd + Math.sin(angleToTarget) * radial;
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0) {
            const pattern = (Math.floor(e.stateTimer) + 1) % 3;
            e.stateTimer = pattern;
            if (pattern === 0) {
              const count = e.phase === 2 ? 7 : 5;
              for (let k = -(count >> 1); k <= (count >> 1); k++) {
                this.fireEnemyBullet(e, angleToTarget + k * 0.14, 375, 1, false, '#22D3EE', 5.2);
              }
              e.attackCooldown = 1.15;
            } else if (pattern === 1) {
              for (let k = 0; k < (e.phase === 2 ? 12 : 8); k++) {
                this.fireEnemyBullet(
                  e,
                  (k / (e.phase === 2 ? 12 : 8)) * Math.PI * 2 + this.time,
                  270,
                  1,
                  false,
                  '#38BDF8',
                  5.0
                );
              }
              e.attackCooldown = 1.35;
            } else {
              for (let g = 0; g < (e.phase === 2 ? 3 : 2); g++) {
                room.grenades.push({
                  id: allocId(),
                  x: e.x,
                  y: e.y,
                  startX: e.x,
                  startY: e.y,
                  targetX: p.x + (Math.random() - 0.5) * 150,
                  targetY: p.y + (Math.random() - 0.5) * 150,
                  timer: 1.2,
                  duration: 1.2,
                  radius: 78,
                  damage: 2,
                });
              }
              e.attackCooldown = 1.45;
            }
          }
        } else if (e.type === 'BOSS_OVERLORD') {
          if (e.hp < e.maxHp * 0.52 && e.phase === 1) {
            e.phase = 2;
            e.chronoActiveTimer = 6.0;
            sound.playBossPhase(e.x, e.y);
            this.addShake(12, 0.35);
            this.spawnFloatingText(e.x, e.y - 48, 'ФАЗА 2 · ПРОТОКОЛ АЛЬФА-ЯДРО!', '#F43F5E', 1.35);
            this.spawnBossAdd(room, 'CHRONO_AGENT', ROOM_W / 2 - 200, 145);
            this.spawnBossAdd(room, 'EXO_ENFORCER', ROOM_W / 2 + 200, 145);
          }
          const orbit = angleToTarget + Math.PI / 2;
          const spd = e.phase === 2 ? 160 : 115;
          e.vx = Math.cos(orbit) * spd + Math.cos(angleToTarget) * (dist > 235 ? 95 : -55);
          e.vy = Math.sin(orbit) * spd + Math.sin(angleToTarget) * (dist > 235 ? 95 : -55);
          e.attackCooldown -= fireDt;
          if (e.attackCooldown <= 0) {
            const pattern = (Math.floor(e.stateTimer) + 1) % 4;
            e.stateTimer = pattern;
            if (pattern === 0) {
              const spokes = e.phase === 2 ? 18 : 14;
              for (let k = 0; k < spokes; k++) {
                this.fireEnemyBullet(
                  e,
                  (k / spokes) * Math.PI * 2 + this.time * 1.8,
                  295,
                  1,
                  false,
                  '#F43F5E',
                  5.8
                );
              }
              e.attackCooldown = 1.25;
            } else if (pattern === 1) {
              e.burstRemaining = e.phase === 2 ? 12 : 8;
              e.burstTimer = 0;
              e.attackCooldown = 1.55;
            } else if (pattern === 2) {
              for (let s = -1; s <= 1; s++) {
                this.fireEnemyBullet(e, angleToTarget + s * 0.11, 560, 2, false, '#FDE047', 6.2);
              }
              e.attackCooldown = 1.3;
            } else {
              for (let g = 0; g < (e.phase === 2 ? 4 : 3); g++) {
                room.grenades.push({
                  id: allocId(),
                  x: e.x,
                  y: e.y,
                  startX: e.x,
                  startY: e.y,
                  targetX: p.x + (Math.random() - 0.5) * 190,
                  targetY: p.y + (Math.random() - 0.5) * 190,
                  timer: 1.22,
                  duration: 1.22,
                  radius: 86,
                  damage: 2,
                });
              }
              e.attackCooldown = 1.55;
            }
          }
          if (e.burstRemaining > 0) {
            e.burstTimer -= effDt;
            if (e.burstTimer <= 0) {
              e.burstRemaining--;
              e.burstTimer = 0.075;
              const spread = Math.sin(e.burstRemaining * 0.6) * 0.24;
              this.fireEnemyBullet(e, angleToTarget + spread, 405, 1, false, '#FB7185', 5.5);
            }
          }
        }
      }

      this.applyEnemyTactics(e, room, dist, angleToTarget, seesPlayer, effDt, targetingCop);

      const prevX = e.x;
      const prevY = e.y;

      if (e.dashTimer > 0) {
        e.x += e.dashDirX * 485 * effDt;
        if (e.type !== 'DRONE' && this.layer === 'REAL') this.resolveEntityObstacles(e, room.obstacles);
        e.y += e.dashDirY * 485 * effDt;
        if (e.type !== 'DRONE' && this.layer === 'REAL') this.resolveEntityObstacles(e, room.obstacles);
      } else {
        e.x += e.vx * effDt;
        if (e.type !== 'DRONE' && this.layer === 'REAL') {
          this.resolveEntityObstacles(e, room.obstacles);
        }
        e.y += e.vy * effDt;
        if (e.type !== 'DRONE' && this.layer === 'REAL') {
          this.resolveEntityObstacles(e, room.obstacles);
        }
      }

      e.x = Math.max(WALL_THICKNESS + e.radius, Math.min(ROOM_W - WALL_THICKNESS - e.radius, e.x));
      e.y = Math.max(WALL_THICKNESS + e.radius, Math.min(ROOM_H - WALL_THICKNESS - e.radius, e.y));

      // Net programs live on the data bridges; without this they drift into the void.
      if (this.layer === 'NET' && e.layer === 'NET') {
        const net = this.getNetRoom(room);
        if (!this.isOnNetBridge(net, e.x, e.y)) {
          const snap = this.nearestBridgePoint(net, prevX, prevY);
          e.x = snap.x;
          e.y = snap.y;
        }
      }

      if (e.hackedAllyTimer <= 0 && e.blindTimer <= 0) {
        const contactDist = Math.hypot(e.x - p.x, e.y - p.y);
        if (contactDist < e.radius + p.radius - 2) {
          this.damagePlayer(1);
        }
      }
    }
  }

  /**
   * Squad layer: low-HP units break contact, melee curves around Wolf, agile
   * units sidestep incoming fire, and everyone keeps personal space.
   */
  private applyEnemyTactics(
    e: EnemyState,
    room: RoomData,
    dist: number,
    angle: number,
    seesPlayer: boolean,
    dt: number,
    targetingCop: boolean
  ) {
    if (e.blindTimer > 0 || e.hackedAllyTimer > 0) return;
    const ai: EnemyAiProfile = ENEMY_AI_PROFILES[e.type];
    // Every floor the guards think a little faster: extra sidestep odds,
    // shorter dodge cooldowns and quicker legs. Bosses stay at their own pace.
    const floor = Math.max(1, this.floor.sector);
    const cunning = Math.min(0.32, Math.max(0, floor - 2) * 0.026);
    const agility = 1 + Math.min(0.5, Math.max(0, floor - 2) * 0.032);
    if (e.flankSign === undefined) e.flankSign = e.id % 2 === 0 ? 1 : -1;
    const away = angle + Math.PI;
    const lowHp = ai.retreatHp > 0 && e.hp < e.maxHp * ai.retreatHp;
    const canManeuver =
      e.telegraphTimer <= 0 && e.burstRemaining <= 0 && e.dashTimer <= 0;

    if (lowHp && canManeuver) {
      // Wounded ranged units pull back and strafe instead of standing in the open.
      const speed = e.type === 'SNIPER' ? 165 : 135;
      e.vx = Math.cos(away) * speed + Math.cos(angle + Math.PI / 2) * (e.flankSign ?? 1) * 55;
      e.vy = Math.sin(away) * speed + Math.sin(angle + Math.PI / 2) * (e.flankSign ?? 1) * 55;
    } else if (e.type === 'SNIPER' && (e.repositionTimer ?? 0) > 0) {
      // Reposition after a shot: slide sideways and slightly back.
      const rep = angle + (Math.PI / 2) * (e.flankSign ?? 1);
      e.vx = Math.cos(rep) * 155 + Math.cos(away) * 45;
      e.vy = Math.sin(rep) * 155 + Math.sin(away) * 45;
    } else if (!seesPlayer && dist < 95) {
      // Reached the last known spot: sweep around cover instead of freezing there.
      const search = angle + (e.flankSign ?? 1) * 1.05;
      e.vx = Math.cos(search) * 115;
      e.vy = Math.sin(search) * 115;
    } else if (ai.flank > 0 && !targetingCop && dist > 115 && canManeuver) {
      // Curve toward a flank point instead of walking a straight line into fire.
      const flankAngle = angle + (e.flankSign ?? 1) * (dist > 260 ? 0.9 : 0.45);
      const speed = Math.hypot(e.vx, e.vy);
      if (speed > 20) {
        const w = ai.flank * 0.6;
        e.vx = e.vx * (1 - w) + Math.cos(flankAngle) * speed * w;
        e.vy = e.vy * (1 - w) + Math.sin(flankAngle) * speed * w;
      }
    }

    if (ai.dodge > 0) {
      if (e.dodgeCooldownTimer === undefined) e.dodgeCooldownTimer = 0.6 + Math.random() * 0.9;
      if ((e.dodgeTimer ?? 0) > 0) {
        e.dodgeTimer = (e.dodgeTimer ?? 0) - dt;
        e.vx = (e.dodgeDirX ?? 0) * 310;
        e.vy = (e.dodgeDirY ?? 0) * 310;
      } else {
        const cooldown = e.dodgeCooldownTimer - dt;
        if (cooldown <= 0) {
          const threat = this.findBulletThreat(e);
          if (threat) {
            e.dodgeCooldownTimer = Math.max(0.42, 1.15 - floor * 0.035) + Math.random() * 0.6;
            if (Math.random() < Math.min(0.95, ai.dodge + cunning)) {
              e.dodgeTimer = 0.17;
              e.dodgeDirX = threat.x;
              e.dodgeDirY = threat.y;
            }
          } else {
            e.dodgeCooldownTimer = 0;
          }
        } else {
          e.dodgeCooldownTimer = cooldown;
        }
      }
    }

    // Personal space: stop guards from stacking into one blob.
    let sepX = 0;
    let sepY = 0;
    for (const other of room.enemies) {
      if (other.id === e.id) continue;
      const dx = e.x - other.x;
      const dy = e.y - other.y;
      const d = Math.hypot(dx, dy);
      const minD = e.radius + other.radius + (e.type === 'DRONE' ? 4 : 10);
      if (d > 0.001 && d < minD) {
        const weight = (minD - d) / minD;
        sepX += (dx / d) * weight;
        sepY += (dy / d) * weight;
      }
    }
    if (sepX !== 0 || sepY !== 0) {
      e.vx += sepX * 90;
      e.vy += sepY * 90;
    }

    if (!e.isBoss && agility > 1) {
      e.vx *= agility;
      e.vy *= agility;
    }
  }

  /** Perpendicular sidestep direction away from an incoming player bullet. */
  private findBulletThreat(e: EnemyState): { x: number; y: number } | null {
    for (const b of this.projectiles) {
      if (b.owner !== 'player') continue;
      const dx = e.x - b.x;
      const dy = e.y - b.y;
      const v2 = b.vx * b.vx + b.vy * b.vy;
      if (v2 < 1) continue;
      const t = -(dx * b.vx + dy * b.vy) / v2;
      if (t < 0 || t > 0.38) continue;
      const px = b.x + b.vx * t;
      const py = b.y + b.vy * t;
      if (Math.hypot(e.x - px, e.y - py) > e.radius + b.radius + 12) continue;
      const len = Math.sqrt(v2);
      const nx = -b.vy / len;
      const ny = b.vx / len;
      const side = dx * nx + dy * ny >= 0 ? 1 : -1;
      return { x: nx * side, y: ny * side };
    }
    return null;
  }

  private fireEnemyBullet(
    e: EnemyState,
    angle: number,
    speed: number,
    damage: number,
    isAlly: boolean,
    color = '#EF4444',
    radius = 4.8
  ) {
    if (!isAlly && e.tacticalSuppressed) return;
    sound.playEnemyShot(this.player.chronoActive, e.x, e.y);
    const hasRicochet = !isAlly && e.implants.includes('enemy_ricochet');
    const hasCryo = !isAlly && e.implants.includes('enemy_cryo_rounds');
    const hasTwin = !isAlly && e.implants.includes('enemy_twin_barrels');
    const hasSmartAim = !isAlly && e.implants.includes('enemy_smart_aim');

    const offsets = hasTwin ? [-6, 6] : [0];
    const perpX = -Math.sin(angle);
    const perpY = Math.cos(angle);
    // Later sectors use hotter rounds: faster bullets make the arena feel alive.
    const sectorSpeed = isAlly ? 1 : 1 + Math.min(0.3, (this.floor.sector - 1) * 0.03);
    const bulletSpeed = speed * sectorSpeed;

    for (const off of offsets) {
      this.projectiles.push({
        id: allocId(),
        owner: isAlly ? 'ally' : 'enemy',
        x: e.x + Math.cos(angle) * (e.radius + 4) + perpX * off,
        y: e.y + Math.sin(angle) * (e.radius + 4) + perpY * off,
        vx: Math.cos(angle) * bulletSpeed,
        vy: Math.sin(angle) * bulletSpeed,
        radius,
        damage: isAlly ? 24 : damage,
        color: isAlly
          ? '#34D399'
          : hasCryo
          ? '#67E8F9'
          : e.heat
          ? '#FB923C'
          : hasSmartAim
          ? '#F472B6'
          : color,
        life: 2.5,
        maxLife: 2.5,
        piercing: false,
        hitEnemyIds: [],
        bouncesLeft: hasRicochet ? 1 : 0,
        homing: hasSmartAim,
        cryo: hasCryo,
        toxic: false,
        explosive: false,
        trail: [],
      });
    }
  }

  /**
   * TRAP rooms: pulsing lasers, proximity mines and wall safes that are cracked
   * by standing next to them. Everything here only exists in Reality.
   */
  private updateTraps(dt: number) {
    const room = this.currentRoom;
    if (!room.lasers && !room.mines && !room.safes && !room.floorTraps) return;
    const p = this.player;
    if (this.layer !== 'REAL') return;

    // Heated and lab floors: timed floor traps. They telegraph, then burn.
    for (const trap of room.floorTraps ?? []) {
      const phase = ((this.time + trap.offset) % trap.period) / trap.period;
      if (phase > trap.live / trap.period) continue;
      if (Math.hypot(p.x - trap.x, p.y - trap.y) > trap.radius + p.radius * 0.35) continue;
      if (p.invulnTimer > 0) continue;
      if (trap.kind === 'TESLA' || trap.kind === 'CRYO') sound.playLaserZap(trap.x, trap.y);
      this.damagePlayer(trap.damage);
      if (trap.kind === 'CRYO') p.chillTimer = Math.max(p.chillTimer, 0.9);
      this.spawnParticles(p.x, p.y, 8, trap.kind === 'ACID' ? '#84CC16' : trap.kind === 'CRYO' ? '#67E8F9' : '#FB923C', 160, 'SPARK', 3.2);
    }

    for (const laser of room.lasers ?? []) {
      if (laserHits(laser, this.time, p.x, p.y, p.radius)) {
        if (p.invulnTimer <= 0) sound.playLaserZap(laser.x1, laser.y1);
        this.damagePlayer(laser.damage);
      }
    }

    let arming = false;
    for (const mine of room.mines ?? []) {
      if (mine.spent) continue;
      if (mine.fuse < 0) {
        if (Math.hypot(p.x - mine.x, p.y - mine.y) <= mine.triggerRadius) {
          mine.fuse = 0.6;
          arming = true;
        }
        continue;
      }
      mine.fuse -= dt;
      if (mine.fuse <= 0) {
        mine.spent = true;
        this.triggerExplosion(mine.x, mine.y, mine.blastRadius, mine.damage, false);
      }
    }
    if (arming) sound.playMineBeep(p.x, p.y);

    let hacking: SafeEntity | null = null;
    for (const safe of room.safes ?? []) {
      if (safe.opened) continue;
      const cx = safe.x + safe.w / 2;
      const cy = safe.y + safe.h / 2;
      if (Math.hypot(p.x - cx, p.y - cy) <= 64) {
        hacking = safe;
        break;
      }
    }

    for (const safe of room.safes ?? []) {
      if (safe.opened) continue;
      if (safe !== hacking) {
        safe.progress = Math.max(0, safe.progress - dt * 0.7);
        continue;
      }
      const before = safe.progress;
      safe.progress = Math.min(1, safe.progress + dt / 1.8);
      if (Math.floor(safe.progress * 8) !== Math.floor(before * 8)) {
        sound.playSafeCrack(safe.progress);
      }
      if (safe.progress < 1) continue;

      safe.opened = true;
      const cx = safe.x + safe.w / 2;
      const cy = safe.y + safe.h / 2;
      const loot = safe.loot;
      safe.loot = [];
      loot.forEach((item, i) => {
        const angle = (i / Math.max(1, loot.length)) * Math.PI * 2;
        room.pickups.push({
          ...item,
          x: Math.max(WALL_THICKNESS + 20, Math.min(ROOM_W - WALL_THICKNESS - 20, cx + Math.cos(angle) * 26)),
          y: Math.max(WALL_THICKNESS + 20, Math.min(ROOM_H - WALL_THICKNESS - 20, cy + Math.sin(angle) * 24)),
          vx: 0,
          vy: 0,
          bobPhase: Math.random() * 4,
        });
      });
      this.spawnParticles(cx, cy, 18, '#FACC15', 210, 'SPARK', 3.5);
      this.particles.push({
        x: cx,
        y: cy,
        vx: 0,
        vy: 0,
        size: 54,
        color: '#FACC15',
        life: 0.32,
        maxLife: 0.32,
        drag: 1,
        shape: 'RING',
      });
      sound.playSafeOpen(cx, cy);
      this.showBanner('Сейф вскрыт — забирайте содержимое', 2.2);
    }
  }

  /** A single tiny glowing drone; cheap to kill, but it stings on contact. */
  private spawnMite(room: RoomData, x: number, y: number, vx: number, vy: number, layer: WorldLayer = 'REAL') {
    if (room.enemies.length >= 18) return null;
    const mite = createEnemy('SWARM_MITE', x, y, this.floor.sector, this.difficultyId);
    mite.isElite = false;
    mite.name = 'Мошка роя';
    mite.implants = [];
    mite.energyShield = 0;
    mite.maxEnergyShield = 0;
    mite.radius = 6.5 + Math.random() * 1.5;
    mite.hp = 8 + Math.floor(Math.random() * 4);
    mite.maxHp = mite.hp;
    mite.vx = vx;
    mite.vy = vy;
    mite.layer = layer;
    room.enemies.push(this.mutateLateEnemy(mite));
    this.spawnParticles(mite.x, mite.y, 5, '#67E8F9', 150, 'SPARK', 3);
    return mite;
  }

  /**
   * Hidden floor hatches: step on the dark plate, wait one second, and a random
   * pack of tiny drones crawls out. Once out they glow and are easy to shoot.
   */
  private updateFloorHatches(dt: number) {
    const room = this.currentRoom;
    if (!room.hatches || room.hatches.length === 0) return;
    if (this.layer !== 'REAL') return;
    const p = this.player;

    for (const hatch of room.hatches) {
      if (hatch.spent) continue;
      if (hatch.timer < 0) {
        if (Math.hypot(p.x - hatch.x, p.y - hatch.y) <= hatch.radius + p.radius + 8) {
          hatch.timer = 1.0;
          sound.playMineBeep(hatch.x, hatch.y);
          this.spawnFloatingText(hatch.x, hatch.y - 20, 'ЛЮК ШЕВЕЛИТСЯ', '#F59E0B', 0.9);
        }
        continue;
      }

      hatch.timer -= dt;
      if (hatch.timer > 0) {
        if (Math.sin(this.time * 22) > 0.6) {
          this.spawnParticles(hatch.x, hatch.y, 1, '#F59E0B', 70, 'SPARK', 2);
        }
        continue;
      }

      hatch.spent = true;
      // A ring of small units bursts out. Street hatches release mites, service
      // hatches release the plant's own spark swarm.
      const serviceHatch = isServiceSector(this.floor.sector);
      const count = serviceHatch ? 3 + Math.floor(Math.random() * 3) : 5 + Math.floor(Math.random() * 6);
      let spawned = 0;
      for (let i = 0; i < count; i++) {
        if (room.enemies.length >= 18) break;
        const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        const r = 32 + Math.random() * 14;
        if (serviceHatch) {
          const spark = createEnemy(
            'SPARK_SWARM',
            hatch.x + Math.cos(ang) * r,
            hatch.y + Math.sin(ang) * r * 0.65,
            this.floor.sector,
            this.difficultyId
          );
          spark.vx = Math.cos(ang) * 130;
          spark.vy = Math.sin(ang) * 130;
          room.enemies.push(this.mutateLateEnemy(spark));
          spawned++;
        } else {
          const mite = this.spawnMite(
            room,
            hatch.x + Math.cos(ang) * r,
            hatch.y + Math.sin(ang) * r * 0.65,
            Math.cos(ang) * 130,
            Math.sin(ang) * 130
          );
          if (mite) spawned++;
        }
      }
      if (spawned > 0) {
        this.particles.push({
          x: hatch.x,
          y: hatch.y,
          vx: 0,
          vy: 0,
          size: 74,
          color: '#67E8F9',
          life: 0.32,
          maxLife: 0.32,
          drag: 1,
          shape: 'RING',
        });
        this.addShake(3, 0.12);
        sound.playHackWarning();
        this.showBanner('ЛЮК ВСКРЫТ: РОЙ МОШЕК!', 2.2);
      }
    }
  }

  private processCustomEntity(e: any, roomOverride?: RoomData): void {
    const room = roomOverride ?? this.currentRoom;
    if (!room) return;
    const scaleX = this.customScaleX;
    const scaleY = this.customScaleY;
    const sx = (v: number) => v * scaleX;
    const sy = (v: number) => v * scaleY;
      const ex = sx(Number(e.x) || 0);
      const ey = sy(Number(e.y) || 0);
      if (e.kind === 'enemy') {
        const enemyType = (e.subtype || 'PATROL') as EnemyType;
        try {
          const enemy = createEnemy(enemyType, ex, ey, 1, 'STALKER');
          room.enemies.push(enemy);
          if (enemy.id > 0) syncMaxEntityId(Math.max(enemy.id, 1));
        } catch {
          /* skip unknown enemy types */
        }
      } else if (e.kind === 'obstacle') {
        const map: Record<string, ObstacleType> = {
          CRATE: 'CRATE',
          BARREL: 'BARREL',
          SERVER: 'SERVER',
          DESK: 'DESK',
          PILLAR: 'PILLAR',
          WALL: 'WALL',
        };
        const type = map[e.subtype] ?? 'CRATE';
        const obstacle: Obstacle = {
          id: allocId(),
          type,
          x: ex,
          y: ey,
          w: Math.max(8, Number(e.w) * scaleX),
          h: Math.max(8, Number(e.h) * scaleY),
          hp: 60,
          maxHp: 60,
          destructible: true,
          explosive: e.subtype === 'BARREL',
          flashTimer: 0,
        };
        if (type === 'WALL') {
          obstacle.hp = 9999;
          obstacle.maxHp = 9999;
          obstacle.destructible = false;
        }
        room.obstacles.push(obstacle);
        syncMaxEntityId(obstacle.id);
      } else if (e.kind === 'pickup') {
        const pickupTypeMap: Record<string, PickupType> = {
          HEART: 'HEART',
          HALF_HEART: 'HALF_HEART',
          SHIELD: 'SHIELD',
          CRED: 'CRED',
          KEY: 'KEY',
          BATTERY: 'BATTERY',
          BIO_DATA: 'BIO_DATA',
        };
        const subtype = String(e.subtype || '');
        let pType: PickupType | null = pickupTypeMap[subtype] ?? null;
        const pickup: Pickup = {
          id: allocId(),
          type: (pType ?? 'CRED') as PickupType,
          x: ex,
          y: ey,
          vx: 0,
          vy: 0,
          bobPhase: Math.random() * Math.PI * 2,
        };
        if (subtype === 'WEAPON') {
          pickup.type = 'WEAPON';
          pickup.weaponId = e.params?.weaponId;
        } else if (subtype === 'IMPLANT') {
          pickup.type = 'IMPLANT';
          pickup.implantId = e.params?.implantId;
        } else if (subtype === 'QUICKHACK') {
          pickup.type = 'QUICKHACK';
          pickup.quickhackId = e.params?.quickhackId;
        }
        // generic pickups without mapping default to CRED to avoid crash
        if (!pType && !['WEAPON', 'IMPLANT', 'QUICKHACK'].includes(subtype)) {
          // skip unknown pickup kinds
          return;
        }
        room.pickups.push(pickup);
        syncMaxEntityId(pickup.id);
      } else if (e.kind === 'spawner' && e.subtype === 'ENEMY_SPAWNER') {
        const count = Math.max(1, Number(e.params?.count) || 3);
        const enemyType = (e.params?.enemyType || 'PATROL') as EnemyType;
        const delay = Math.max(0, Number(e.params?.delay) || 0);
        const interval = Math.max(0.5, Number(e.params?.interval) || 5);
        const repeat = Boolean(e.params?.repeat);
        this.customSpawners.push({
          x: ex,
          y: ey,
          enemyType,
          count,
          delay,
          interval,
          repeat,
          timer: delay,
          done: false,
        });
      } else if (e.kind === 'trigger') {
        const subtype = String(e.subtype || '');
        if (subtype === 'FLOOR_HATCH') {
          // Reuse the engine's existing floor-hatch swarm logic.
          if (!room.hatches) room.hatches = [];
          room.hatches.push({
            id: allocId(),
            x: ex,
            y: ey,
            radius: Math.max(12, Math.min(e.w, e.h) / 2),
            timer: -1,
            spent: false,
          });
        } else {
          this.customTriggers.push({
            id: String(e.id),
            subtype,
            x: ex,
            y: ey,
            w: Math.max(8, Number(e.w) * scaleX),
            h: Math.max(8, Number(e.h) * scaleY),
            params: e.params || {},
            fired: false,
            timer:
              subtype === 'TIMER'
                ? Math.max(0.1, Number((e.params || {}).delay) || 3)
                : 0,
            cooldown: 0,
          });
          if (subtype === 'DOOR') {
            // Determine side by position.
            const W = ROOM_W;
            const H = ROOM_H;
            const dl = ex;
            const dr = W - ex;
            const dt = ey;
            const db = H - ey;
            const min = Math.min(dl, dr, dt, db);
            let side: 'N'|'S'|'E'|'W' = 'N';
            if (min === dl) side = 'W';
            else if (min === dr) side = 'E';
            else if (min === dt) side = 'N';
            else side = 'S';
            const mode = String((e.params || {}).doorMode || 'cleared');
            const activatorId = (e.params || {}).activatorId ? String((e.params || {}).activatorId) : null;
            this.customDoors.push({ side, mode, activatorId, unlocked: mode === 'cleared' });
            if (mode !== 'cleared') {
              if (!room.doorBlocked) room.doorBlocked = {};
              room.doorBlocked[side] = true;
            }
            room.doors[side] = true;
          }
        }
      }
      // decor/light ignored for playtest
  }

  public activateCustomEntity(targetId: string): void {
    const id = String(targetId);
    if (this.activatedCustomIds.has(id)) return; // prevent duplicate activation
    const e = (this.customLevelEntities || []).find((x: any) => String(x.id) === id);
    if (!e) return;
    // Only activate objects that were disabled at start; otherwise they are already live.
    const disabled = Boolean(e?.disabledAtStart || e?.params?.disabledAtStart);
    if (!disabled) return;
    this.activatedCustomIds.add(id);
    this.processCustomEntity(e);
  }

  private updateCustomLevelFeatures(dt: number) {
    const room = this.currentRoom;
    if (!room) return;
    const p = this.player;

    // Spawners honoring delay / interval / repeat.
    for (const sp of this.customSpawners) {
      if (sp.done) continue;
      sp.timer -= dt;
      if (sp.timer > 0) continue;
      // spawn one wave
      if (room.enemies.length < 24) {
        for (let i = 0; i < sp.count; i++) {
          if (room.enemies.length >= 24) break;
          try {
            const enemy = createEnemy(
              sp.enemyType as EnemyType,
              sp.x + (i % 3) * 24,
              sp.y + Math.floor(i / 3) * 24,
              1,
              'STALKER'
            );
            room.enemies.push(enemy);
            if (enemy.id > 0) syncMaxEntityId(Math.max(enemy.id, 1));
          } catch {
            /* skip unknown */
          }
        }
        this.spawnParticles(sp.x, sp.y, 12, '#EF4444', 180, 'SPARK', 4);
        sound.playHackWarning();
      }
      if (sp.repeat) {
        sp.timer = sp.interval;
      } else {
        sp.done = true;
      }
    }

    // Reset per-frame custom speed multiplier; speed zones may raise it.
    p.customSpeedMult = 1;
    // Reset per-frame shader effect; shader zones may set it.
    p.activeShader = null;
    p.shaderTimer = 0;

    // Basic triggers.
    for (const tr of this.customTriggers) {
      if (tr.cooldown > 0) tr.cooldown -= dt;
      const wasFired = tr.fired;
      const inside =
        p.x >= tr.x - tr.w / 2 &&
        p.x <= tr.x + tr.w / 2 &&
        p.y >= tr.y - tr.h / 2 &&
        p.y <= tr.y + tr.h / 2;

      switch (tr.subtype) {
        case 'DAMAGE_ZONE': {
          if (inside) {
            const dmg = Number(tr.params?.damagePerSec) || 8;
            p.hp = Math.max(1, p.hp - dmg * dt);
            if (Math.random() < 0.05) {
              this.spawnFloatingText(p.x, p.y - 20, 'УРОН ЗОНЫ', '#EF4444', 0.85);
            }
          }
          break;
        }
        case 'HEAL_ZONE': {
          if (inside) {
            const heal = Number(tr.params?.healPerSec) || 6;
            p.hp = Math.min(p.maxHp, p.hp + heal * dt);
          }
          break;
        }
        case 'LOOT_DROP': {
          if (!tr.fired && inside) {
            tr.fired = true;
            const pickup: Pickup = {
              id: allocId(),
              type: 'CRED',
              x: tr.x,
              y: tr.y,
              vx: 0,
              vy: 0,
              bobPhase: Math.random() * Math.PI * 2,
            };
            room.pickups.push(pickup);
            this.spawnFloatingText(tr.x, tr.y - 20, 'ЛУТ!', '#FACC15', 0.9);
          }
          break;
        }
        case 'PRESSURE_PLATE': {
          if (!tr.fired && inside) {
            tr.fired = true;
            // Spawn a small wave of enemies at the plate.
            for (let i = 0; i < 3; i++) {
              if (room.enemies.length >= 24) break;
              try {
                const enemy = createEnemy('PATROL', tr.x + (i % 3) * 24, tr.y + Math.floor(i / 3) * 24, 1, 'STALKER');
                room.enemies.push(enemy);
              } catch {}
            }
            this.spawnParticles(tr.x, tr.y, 14, '#6366F1', 180, 'SPARK', 4);
            sound.playHackWarning();
            this.showBanner('ПЛИТА АКТИВИРОВАНА', 2.0);
          }
          break;
        }
        case 'TIMER': {
          if (!tr.fired) {
            tr.timer -= dt;
            if (tr.timer <= 0) {
              tr.fired = true;
              const targetId = tr.params?.targetId;
              if (targetId) {
                this.activateCustomEntity(String(targetId));
              }
              this.spawnParticles(tr.x, tr.y, 14, '#EC4899', 180, 'SPARK', 4);
              sound.playHackWarning();
              this.showBanner('ТРИГГЕР АКТИВИРОВАН', 1.6);
            }
          }
          break;
        }
        case 'TELEPORT': {
          if (inside && tr.cooldown <= 0) {
            tr.cooldown = 1.0;
            const tx = Number(tr.params?.targetX);
            const ty = Number(tr.params?.targetY);
            if (Number.isFinite(tx) && Number.isFinite(ty)) {
              p.x = Math.max(WALL_THICKNESS + p.radius + 4, Math.min(ROOM_W - WALL_THICKNESS - p.radius - 4, tx));
              p.y = Math.max(WALL_THICKNESS + p.radius + 4, Math.min(ROOM_H - WALL_THICKNESS - p.radius - 4, ty));
            }
            this.camera.x = p.x;
            this.camera.y = p.y;
            this.spawnParticles(p.x, p.y, 14, '#22D3EE', 180, 'SPARK', 4);
          }
          break;
        }
        case 'ALARM': {
          if (!tr.fired && inside) {
            tr.fired = true;
            for (let i = 0; i < 4; i++) {
              if (room.enemies.length >= 24) break;
              try {
                const enemy = createEnemy('PATROL', tr.x + (i % 2) * 32, tr.y + Math.floor(i / 2) * 32, 1, 'STALKER');
                room.enemies.push(enemy);
              } catch {}
            }
            sound.playHackWarning();
            this.showBanner('ТРЕВОГА!', 2.0);
          }
          break;
        }
        case 'DOOR_LOCK': {
          // No doors in a single test room; nothing to do.
          break;
        }
        case 'POISON_ZONE': {
          if (inside) {
            const dmg = Number(tr.params?.damagePerSec) || 5;
            p.hp = Math.max(1, p.hp - dmg * dt);
          }
          break;
        }
        case 'SPEED_ZONE': {
          if (inside) p.customSpeedMult = Math.max(p.customSpeedMult ?? 1, Number(tr.params?.multiplier) || 1.5);
          break;
        }
        case 'CUSTOM_SHADER':
        case 'SHADER': {
          if (inside) {
            const sh = String(tr.params?.shader || tr.params?.code || '').trim();
            if (sh) p.activeShader = sh;
            p.shaderColor = tr.params?.color || p.shaderColor;
            p.shaderTimer = Number(tr.params?.duration) || 0;
          }
          break;
        }
        case 'SLOW_ZONE': {
          if (inside) p.customSpeedMult = Math.min(p.customSpeedMult ?? 1, Number(tr.params?.multiplier) || 0.6);
          break;
        }
        case 'SHIELD_ZONE': {
          if (inside) {
            const regen = Number(tr.params?.regenPerSec) || 8;
            p.shield = Math.min(100, (p.shield || 0) + regen * dt);
          }
          break;
        }
        case 'EXPLOSION': {
          if (!tr.fired && inside) {
            tr.fired = true;
            const dmg = Number(tr.params?.damage) || 2;
            p.hp = Math.max(1, p.hp - dmg);
            this.addShake(10, 0.25);
            this.spawnParticles(tr.x, tr.y, 24, '#F97316', 260, 'CIRCLE', 6);
            sound.playExplosion(tr.x, tr.y);
            this.showBanner('ВЗРЫВ!', 1.5);
          }
          break;
        }
        case 'TRAP': {
          if (!tr.fired && inside) {
            tr.fired = true;
            const dmg = Number(tr.params?.damage) || 1;
            p.hp = Math.max(1, p.hp - dmg);
            this.spawnParticles(tr.x, tr.y, 12, '#EF4444', 180, 'SPARK', 4);
            this.showBanner('ЛОВУШКА!', 1.2);
          }
          break;
        }
        case 'CHECKPOINT': {
          if (inside && !tr.fired) {
            tr.fired = true;
            this.showBanner('ЧЕКПОИНТ', 1.5);
            this.spawnParticles(tr.x, tr.y, 10, '#22C55E', 120, 'SPARK', 3);
          }
          break;
        }
        case 'TURRET': {
          if (tr.cooldown <= 0) {
            tr.cooldown = Math.max(0.5, Number(tr.params?.interval) || 2);
            const enemyType = (tr.params?.enemyType || 'PATROL') as EnemyType;
            if (room.enemies.length < 24) {
              try {
                const enemy = createEnemy(enemyType, tr.x, tr.y, 1, 'STALKER');
                room.enemies.push(enemy);
              } catch {}
            }
          }
          break;
        }
        case 'KILL_ZONE': {
          if (inside) {
            p.hp = 0;
            this.showBanner('СМЕРТЕЛЬНАЯ ЗОНА', 1.2);
          }
          break;
        }
        case 'FIRE': {
          if (inside) {
            const dmg = Number(tr.params?.damagePerSec) || 10;
            p.hp = Math.max(1, p.hp - dmg * dt);
            if (Math.random() < 0.15) this.spawnParticles(p.x, p.y, 3, '#F97316', 120, 'SPARK', 3);
          }
          break;
        }
        case 'ELECTRIC': {
          if (inside) {
            if (tr.cooldown <= 0) {
              tr.cooldown = 1.0;
              const dmg = Number(tr.params?.damage) || 1;
              p.hp = Math.max(1, p.hp - dmg);
              this.addShake(4, 0.1);
              this.spawnParticles(p.x, p.y, 8, '#FACC15', 160, 'SPARK', 3);
            }
          }
          break;
        }
        case 'RADIATION': {
          if (inside) {
            const dmg = Number(tr.params?.damagePerSec) || 4;
            p.hp = Math.max(1, p.hp - dmg * dt);
          }
          break;
        }
        case 'WIND': {
          if (inside) {
            const fx = Number(tr.params?.forceX) || 0;
            const fy = Number(tr.params?.forceY) || 0;
            p.vx += fx * dt * 60;
            p.vy += fy * dt * 60;
          }
          break;
        }
        case 'GRAVITY_ZONE': {
          if (inside) {
            // pull toward zone center
            const dx = tr.x - p.x;
            const dy = tr.y - p.y;
            const dist = Math.hypot(dx, dy) || 1;
            const force = Number(tr.params?.force) || 200;
            p.vx += (dx / dist) * force * dt;
            p.vy += (dy / dist) * force * dt;
            p.customSpeedMult = Math.min(p.customSpeedMult ?? 1, 0.7);
          }
          break;
        }
        case 'LOW_GRAVITY': {
          if (inside) {
            p.customSpeedMult = Math.max(p.customSpeedMult ?? 1, 1.4);
          }
          break;
        }
        case 'HIGH_GRAVITY': {
          if (inside) {
            p.customSpeedMult = Math.min(p.customSpeedMult ?? 1, 0.5);
          }
          break;
        }
        case 'ICE': {
          if (inside) {
            p.customSpeedMult = Math.max(p.customSpeedMult ?? 1, 1.1);
            // slippery: keep velocity
          }
          break;
        }
        case 'INVINCIBILITY': {
          if (inside) {
            p.invulnTimer = Math.max(p.invulnTimer, 0.2);
          }
          break;
        }
        case 'SPAWN_ON_ENTER': {
          if (!tr.fired && inside) {
            tr.fired = true;
            const count = Math.max(1, Number(tr.params?.count) || 3);
            const enemyType = (tr.params?.enemyType || 'PATROL') as EnemyType;
            for (let i = 0; i < count; i++) {
              if (room.enemies.length >= 24) break;
              try {
                const enemy = createEnemy(enemyType, tr.x + (i % 3) * 24, tr.y + Math.floor(i / 3) * 24, 1, 'STALKER');
                room.enemies.push(enemy);
              } catch {}
            }
            this.spawnParticles(tr.x, tr.y, 14, '#A855F7', 180, 'SPARK', 4);
            sound.playHackWarning();
          }
          break;
        }
        case 'TELEPORT_TO_TARGET': {
          if (inside && tr.cooldown <= 0) {
            tr.cooldown = 1.0;
            // find target position among triggers/entities? Use params targetX/Y if present
            const tx = Number(tr.params?.targetX);
            const ty = Number(tr.params?.targetY);
            if (Number.isFinite(tx) && Number.isFinite(ty)) {
              p.x = Math.max(WALL_THICKNESS + p.radius + 4, Math.min(ROOM_W - WALL_THICKNESS - p.radius - 4, tx));
              p.y = Math.max(WALL_THICKNESS + p.radius + 4, Math.min(ROOM_H - WALL_THICKNESS - p.radius - 4, ty));
              this.camera.x = p.x;
              this.camera.y = p.y;
              this.spawnParticles(p.x, p.y, 14, '#22D3EE', 180, 'SPARK', 4);
            }
          }
          break;
        }
        case 'SENSOR': {
          if (inside && !tr.fired) {
            tr.fired = true;
            this.showBanner(tr.params?.message || 'СЕНСОР', 1.5);
            this.spawnParticles(tr.x, tr.y, 8, '#22D3EE', 120, 'SPARK', 3);
          }
          // re-arm when leaving
          if (!inside) tr.fired = false;
          break;
        }
        case 'SWITCH':
        case 'BUTTON': {
          if (inside && tr.cooldown <= 0) {
            tr.cooldown = 0.5;
            tr.fired = !tr.fired;
            this.showBanner(tr.fired ? 'ВКЛ' : 'ВЫКЛ', 1.0);
            this.spawnParticles(tr.x, tr.y, 6, '#FACC15', 120, 'SPARK', 3);
          }
          break;
        }
        case 'DOOR': {
          // Passage is open; door is a visual/trigger marker only.
          if (inside && !tr.fired) {
            tr.fired = true;
            this.showBanner('ПЕРЕХОД', 0.8);
          }
          break;
        }
        // Shader triggers: set active shader while inside.
        default: {
          const shaderTypes = [
            'GLITCH','CHROMATIC','VIGNETTE','BLUR','COLOR_TINT','INVERT','PIXELATE','SCANLINES','FOG','DARKNESS','BLOOM','HEAT_VISION','NIGHT_VISION','SEPIA','GRAYSCALE','POSTERIZE','EDGE_DETECT','WAVE','RIPPLE','ZOOM_BLUR','MOTION_BLUR','POSTER','CRT','RETRO','HOLOGRAM','NEON','UNDERWATER','DREAM','NIGHTMARE','PSYCHEDELIC'
          ];
          if (shaderTypes.includes(tr.subtype)) {
            if (inside) {
              p.activeShader = tr.subtype;
              p.shaderColor = tr.params?.color || '#A855F7';
            }
                      }
          break;
        }
      }
      // Unlock door triggers when their activator fires, or when the player is inside a
      // continuous activator zone (so door triggers work for any trigger type).
      const shouldUnlockDoor = !wasFired && tr.fired ? true : inside;
      if (shouldUnlockDoor) {
        for (const door of this.customDoors) {
          if (door.mode === 'trigger' && (!door.activatorId || door.activatorId === tr.id) && !door.unlocked) {
            door.unlocked = true;
            this.customDoorUnlocked[door.side] = true;
            if (room.doorBlocked) room.doorBlocked[door.side] = false;
            this.spawnParticles(tr.x, tr.y, 12, '#92400E', 180, 'SPARK', 4);
            sound.playDoorOpen();
            this.showBanner('ДВЕРЬ ОТКРЫТА', 1.5);
          }
        }
      }
    }
  }

  private updateGrenades(worldDt: number) {
    const room = this.currentRoom;
    const remaining = [];
    for (const g of room.grenades) {
      g.timer -= worldDt;
      const t = Math.min(1, 1 - g.timer / Math.max(0.01, g.duration));
      g.x = g.startX + (g.targetX - g.startX) * t;
      g.y = g.startY + (g.targetY - g.startY) * t;
      if (g.timer <= 0) {
        this.triggerExplosion(
          g.targetX,
          g.targetY,
          g.radius,
          g.fromAlly ? 75 : g.damage,
          Boolean(g.fromAlly)
        );
      } else {
        remaining.push(g);
      }
    }
    room.grenades = remaining;
  }

  private triggerExplosion(x: number, y: number, radius: number, damage: number, friendlyToWolf: boolean) {
    sound.playExplosion(x, y);
    this.addShake(9, 0.24);
    this.hitstopTimer = 0.025;
    this.spawnParticles(x, y, 22, '#F97316', 260, 'CIRCLE', 6);
    this.spawnParticles(x, y, 12, '#FACC15', 320, 'SPARK', 4);
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: radius,
      color: '#F97316',
      life: 0.26,
      maxLife: 0.26,
      drag: 1,
      shape: 'RING',
    });

    const room = this.currentRoom;
    if (room.decals.length < 130) {
      room.decals.push({
        kind: 'SCORCH',
        x,
        y,
        angle: 0,
        scale: radius / 55,
        color: '#090A0D',
        alpha: 0.65,
      });
    }

    // Explosions only hurt the side that owns them: player/ally blasts damage guards,
    // enemy grenades must not nuke their own squad (or the boss) around the Wolf.
    if (friendlyToWolf) {
      for (const e of [...room.enemies]) {
        if (!this.enemyInLayer(e, this.layer)) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d <= radius + e.radius) {
          this.damageEnemy(e, damage, true, '#F97316');
        }
      }
    }

    for (const o of [...room.obstacles]) {
      const cx = Math.max(o.x, Math.min(x, o.x + o.w));
      const cy = Math.max(o.y, Math.min(y, o.y + o.h));
      if (Math.hypot(x - cx, y - cy) <= radius) {
        this.damageObstacle(o, 60);
      }
    }

    if (!friendlyToWolf && Math.hypot(this.player.x - x, this.player.y - y) <= radius) {
      this.damagePlayer(1);
    }
  }

  private updateProjectiles(worldDt: number, playerDt: number) {
    const room = this.currentRoom;
    const nextList: Projectile[] = [];

    for (const b of this.projectiles) {
      const dt = b.owner === 'player' ? playerDt : worldDt;
      b.life -= dt;
      if (b.life <= 0) continue;

      if (b.homing && b.owner === 'player' && room.enemies.length > 0) {
        let nearest: EnemyState | null = null;
        let minD = 240;
        for (const e of room.enemies) {
          if (e.hackedAllyTimer > 0 || e.cloakTimer > 0) continue;
          if (!this.enemyInLayer(e, this.layer)) continue;
          const d = Math.hypot(e.x - b.x, e.y - b.y);
          if (d < minD) {
            minD = d;
            nearest = e;
          }
        }
        if (nearest) {
          const desired = Math.atan2(nearest.y - b.y, nearest.x - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          const spd = Math.hypot(b.vx, b.vy);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turned = cur + Math.sign(diff) * Math.min(Math.abs(diff), dt * 6.5);
          b.vx = Math.cos(turned) * spd;
          b.vy = Math.sin(turned) * spd;
        }
      } else if (b.homing && b.owner === 'enemy') {
        const d = Math.hypot(this.player.x - b.x, this.player.y - b.y);
        if (d < 260) {
          const desired = Math.atan2(this.player.y - b.y, this.player.x - b.x);
          const cur = Math.atan2(b.vy, b.vx);
          const spd = Math.hypot(b.vx, b.vy);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turned = cur + Math.sign(diff) * Math.min(Math.abs(diff), dt * 1.9);
          b.vx = Math.cos(turned) * spd;
          b.vy = Math.sin(turned) * spd;
        }
      }

      if (b.lobbed) b.vy += 780 * dt;

      // Sine-wave rounds slither around cover without losing speed.
      if (b.weave && b.weave > 0) {
        b.weavePhase = (b.weavePhase ?? 0) + dt * 9.5;
        const spd = Math.hypot(b.vx, b.vy) || 1;
        const dir = Math.atan2(b.vy, b.vx);
        const drift = Math.cos(b.weavePhase) * b.weave * dt;
        b.vx += Math.cos(dir + Math.PI / 2) * drift;
        b.vy += Math.sin(dir + Math.PI / 2) * drift;
        const keep = Math.hypot(b.vx, b.vy) || 1;
        b.vx = (b.vx / keep) * spd;
        b.vy = (b.vy / keep) * spd;
      }

      // Red-line rounds start slow and keep gaining speed until they hit.
      if (b.accelerating) {
        const boost = 1 + dt * 2.4;
        b.vx *= boost;
        b.vy *= boost;
      }

      if (b.boomerang && b.owner === 'player') {
        if (!b.returning && b.life <= b.maxLife * 0.5) {
          b.returning = true;
          b.hitEnemyIds = [];
          this.spawnParticles(b.x, b.y, 5, b.color, 120, 'SPARK', 3);
        }
        if (b.returning) {
          const desired = Math.atan2(this.player.y - b.y, this.player.x - b.x);
          const spd = Math.max(520, Math.hypot(b.vx, b.vy));
          b.vx = Math.cos(desired) * spd;
          b.vy = Math.sin(desired) * spd;
          if (
            Math.hypot(b.x - this.player.x, b.y - this.player.y) <
            this.player.radius + b.radius + 6
          ) {
            this.spawnParticles(b.x, b.y, 4, b.color, 90, 'SPARK', 2);
            continue;
          }
        }
      }

      b.trail.push({ x: b.x, y: b.y });
      if (b.trail.length > 7) b.trail.shift();

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      let bounced = false;
      if (b.x - b.radius < WALL_THICKNESS) {
        b.x = WALL_THICKNESS + b.radius;
        if (b.bouncesLeft > 0) {
          b.vx = Math.abs(b.vx);
          b.bouncesLeft--;
          bounced = true;
        } else {
          this.spawnParticles(b.x, b.y, 4, b.color, 90, 'SPARK', 2.5);
          if (b.splitOnHit) this.splitProjectile(b);
          continue;
        }
      } else if (b.x + b.radius > ROOM_W - WALL_THICKNESS) {
        b.x = ROOM_W - WALL_THICKNESS - b.radius;
        if (b.bouncesLeft > 0) {
          b.vx = -Math.abs(b.vx);
          b.bouncesLeft--;
          bounced = true;
        } else {
          this.spawnParticles(b.x, b.y, 4, b.color, 90, 'SPARK', 2.5);
          if (b.splitOnHit) this.splitProjectile(b);
          continue;
        }
      }
      if (b.y - b.radius < WALL_THICKNESS) {
        b.y = WALL_THICKNESS + b.radius;
        if (b.bouncesLeft > 0) {
          b.vy = Math.abs(b.vy);
          b.bouncesLeft--;
          bounced = true;
        } else {
          this.spawnParticles(b.x, b.y, 4, b.color, 90, 'SPARK', 2.5);
          if (b.splitOnHit) this.splitProjectile(b);
          continue;
        }
      } else if (b.y + b.radius > ROOM_H - WALL_THICKNESS) {
        b.y = ROOM_H - WALL_THICKNESS - b.radius;
        if (b.bouncesLeft > 0) {
          b.vy = -Math.abs(b.vy);
          b.bouncesLeft--;
          bounced = true;
        } else {
          this.spawnParticles(b.x, b.y, 4, b.color, 90, 'SPARK', 2.5);
          if (b.splitOnHit) this.splitProjectile(b);
          continue;
        }
      }
      if (bounced) {
        this.spawnParticles(b.x, b.y, 3, '#38BDF8', 80, 'SPARK', 2);
      }

      let hitObs = false;
      if (this.layer === 'REAL') {
      for (const o of [...room.obstacles]) {
        if (
          b.x + b.radius > o.x &&
          b.x - b.radius < o.x + o.w &&
          b.y + b.radius > o.y &&
          b.y - b.radius < o.y + o.h
        ) {
          if (o.destructible) {
            this.damageObstacle(o, b.damage);
          }
          if (b.bouncesLeft > 0) {
            b.bouncesLeft--;
            const cx = o.x + o.w / 2;
            const cy = o.y + o.h / 2;
            if (Math.abs(b.x - cx) / o.w > Math.abs(b.y - cy) / o.h) b.vx = -b.vx;
            else b.vy = -b.vy;
          } else {
            hitObs = true;
          }
          this.spawnParticles(b.x, b.y, 4, '#CBD5E1', 100, 'SPARK', 2.5);
          break;
        }
      }
      }
      if (hitObs) {
        if (b.splitOnHit) this.splitProjectile(b);
        continue;
      }

      let consumed = false;
      // Only Wolf's digital rounds hack nodes; trojan fire must not do it for him.
      if (this.layer === 'NET' && (b.owner === 'player' || b.owner === 'ally')) {
        const net = this.getNetRoom(room);
        for (const node of net.nodes) {
          if (node.hacked) continue;
          if (Math.hypot(b.x - node.x, b.y - node.y) <= b.radius + 22) {
            this.damageNetNode(node, b.damage * this.getAugmentProfile().nodeDamageMult);
            this.spawnParticles(b.x, b.y, 6, '#F8FAFC', 150, 'SPARK', 3);
            consumed = true;
            break;
          }
        }
      }
      if (b.owner === 'player' || b.owner === 'ally') {
        for (const e of [...room.enemies]) {
          if (b.hitEnemyIds.includes(e.id)) continue;
          if (!this.enemyInLayer(e, this.layer)) continue;
          if (b.owner === 'ally' && e.hackedAllyTimer > 0) continue;
          if (Math.hypot(b.x - e.x, b.y - e.y) <= b.radius + e.radius) {
            if (e.type === 'SHIELD' && e.shockedTimer <= 0 && e.blindTimer <= 0 && !b.piercing) {
              const incomingAngle = Math.atan2(b.y - e.y, b.x - e.x);
              let diff = incomingAngle - e.shieldAngle;
              while (diff > Math.PI) diff -= Math.PI * 2;
              while (diff < -Math.PI) diff += Math.PI * 2;
              if (Math.abs(diff) <= 0.92) {
                sound.playHit(true);
                this.spawnParticles(b.x, b.y, 6, '#93C5FD', 150, 'SPARK', 3);
                this.spawnFloatingText(e.x, e.y - 20, 'БЛОК!', '#93C5FD', 0.8);
                consumed = true;
                break;
              }
            }

            b.hitEnemyIds.push(e.id);
            if (b.cryo) e.frozenTimer = 2.6;
            if (b.toxic) {
              e.poisonTimer = 3.5;
              e.poisonTickTimer = 0.45;
            }
            this.damageEnemy(e, b.damage, false, b.color);

            if (b.owner === 'player') {
              const wolf = this.player;
              if (b.healOnHit) wolf.hp = Math.min(wolf.maxHp, wolf.hp + b.healOnHit);
              if (b.ramOnHit) wolf.ram = Math.min(wolf.maxRam, wolf.ram + b.ramOnHit);
            }
            if (b.slowOnHit) {
              e.frozenTimer = Math.max(e.frozenTimer, b.slowOnHit);
              this.spawnParticles(e.x, e.y, 4, '#60A5FA', 120, 'SPARK', 2);
            }

            if (b.explosive) {
              this.triggerExplosion(b.x, b.y, 58, 22, true);
            }
            if (b.gravityOnHit) {
              this.applyGravityBurst(b.x, b.y, b.gravityOnHit);
            }

            if (!b.piercing) {
              if (b.splitOnHit) this.splitProjectile(b);
              consumed = true;
              break;
            }
          }
        }
      } else {
        const distToWolf = Math.hypot(b.x - this.player.x, b.y - this.player.y);

        // Mirror Field: enemy bullets become Wolf's homing rounds
        if (this.player.reflectTimer > 0 && distToWolf <= 190) {
          b.owner = 'player';
          b.homing = true;
          b.bouncesLeft = 1;
          b.vx = -b.vx * 1.15;
          b.vy = -b.vy * 1.15;
          b.damage = Math.max(2, Math.round(b.damage * 2) + 8);
          b.color = '#22D3EE';
          b.hitEnemyIds = [];
          b.trail = [];
          this.spawnParticles(b.x, b.y, 5, '#22D3EE', 140, 'SPARK', 3);
          nextList.push(b);
          continue;
        }

        if (distToWolf <= b.radius + this.player.radius - 2) {
          if (b.cryo && !this.hasImplant('emp_shielding')) {
            this.player.chillTimer = 1.6;
            this.spawnFloatingText(this.player.x, this.player.y - 36, 'ОХЛАЖДЕНИЕ', '#67E8F9', 0.85);
          }
          this.damagePlayer(b.damage);
          consumed = true;
        }
      }

      if (!consumed) nextList.push(b);
    }

    this.projectiles = nextList;
  }

  private splitProjectile(b: Projectile) {
    const count = b.splitOnHit ?? 0;
    if (count <= 0) return;
    b.splitOnHit = 0;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      this.projectiles.push({
        ...b,
        id: allocId(),
        x: b.x,
        y: b.y,
        vx: Math.cos(ang) * 560,
        vy: Math.sin(ang) * 560,
        damage: Math.max(4, Math.round(b.damage * 0.45)),
        life: 0.45,
        maxLife: 0.45,
        boomerang: false,
        returning: false,
        lobbed: false,
        splitOnHit: 0,
        gravityOnHit: 0,
        bouncesLeft: 0,
        homing: false,
        hitEnemyIds: [],
        trail: [],
      });
    }
    this.spawnParticles(b.x, b.y, 10, b.color, 170, 'SPARK', 3);
  }

  private applyGravityBurst(x: number, y: number, radius: number) {
    for (const e of this.currentRoom.enemies) {
      if (!this.enemyInLayer(e, this.layer)) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d > radius || d < 0.001) continue;
      const pull = 1 - d / radius;
      e.x += ((x - e.x) / d) * 34 * pull;
      e.y += ((y - e.y) / d) * 34 * pull;
      e.frozenTimer = Math.max(e.frozenTimer, 0.5);
    }
    this.spawnParticles(x, y, 16, '#A78BFA', 200, 'CIRCLE', 4);
    this.spawnFloatingText(x, y - 18, 'КОЛЛАПС', '#A78BFA', 0.9);
  }

  private damageObstacle(o: Obstacle, dmg: number) {
    if (!o.destructible) return;
    o.hp -= dmg;
    o.flashTimer = 0.08;
    if (o.hp <= 0) {
      const room = this.currentRoom;
      room.obstacles = room.obstacles.filter((item) => item.id !== o.id);
      if (o.explosive) {
        this.triggerExplosion(o.x + o.w / 2, o.y + o.h / 2, 130, 85, true);
      } else {
        this.spawnParticles(o.x + o.w / 2, o.y + o.h / 2, 12, '#A16207', 160, 'CIRCLE', 4.5);
        if (Math.random() < 0.35) {
          room.pickups.push({
            id: allocId(),
            type: Math.random() < 0.65 ? 'CRED' : 'HALF_HEART',
            x: o.x + o.w / 2,
            y: o.y + o.h / 2,
            vx: 0,
            vy: 0,
            bobPhase: Math.random() * 5,
          });
        }
      }
    }
  }

  /** Blink a sniper to a fresh, visible firing spot at a new angle. */
  private relocateEnemy(e: EnemyState, minDist: number, maxDist: number) {
    const room = this.currentRoom;
    const p = this.player;
    const margin = WALL_THICKNESS + e.radius + 12;
    let target: { x: number; y: number } | null = null;
    for (let attempt = 0; attempt < 16; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const r = minDist + Math.random() * (maxDist - minDist);
      const nx = Math.max(margin, Math.min(ROOM_W - margin, p.x + Math.cos(ang) * r));
      const ny = Math.max(margin, Math.min(ROOM_H - margin, p.y + Math.sin(ang) * r));
      if (Math.hypot(nx - p.x, ny - p.y) < minDist * 0.6) continue;
      if (!hasLineOfSight(nx, ny, p.x, p.y, room.obstacles, 4)) continue;
      target = { x: nx, y: ny };
      break;
    }
    if (!target) return;
    e.afterimages.push({ x: e.x, y: e.y, aimAngle: e.aimAngle, life: 0.32, color: '#A5B4FC' });
    e.x = target.x;
    e.y = target.y;
    this.spawnParticles(e.x, e.y, 12, '#A5B4FC', 190, 'SPARK', 4);
    this.spawnFloatingText(e.x, e.y - e.radius - 10, 'ФАНТОМ', '#A5B4FC', 0.85);
  }

  private damageEnemy(e: EnemyState, dmg: number, isHackOrBlast: boolean, color: string) {
    const room = this.currentRoom;
    if (!room.enemies.includes(e)) return;

    e.flashTimer = 0.09;
    e.shieldRegenDelay = 4.2;

    let remaining = dmg;
    // A living Aegis medic projects a barrier bubble that softens incoming fire.
    if (!isHackOrBlast && (e.layer ?? 'REAL') === 'REAL') {
      const aegis = room.enemies.find(
        (m) =>
          m.type === 'AEGIS_MEDIC' &&
          m.id !== e.id &&
          m.hp > 0 &&
          m.hackedAllyTimer <= 0 &&
          this.enemyInLayer(m, 'REAL') &&
          Math.hypot(m.x - e.x, m.y - e.y) <= 280
      );
      if (aegis) remaining = Math.max(1, Math.round(remaining * 0.72));
    }
    if (e.energyShield > 0 && !isHackOrBlast) {
      const absorbed = Math.min(e.energyShield, remaining);
      e.energyShield -= absorbed;
      remaining -= absorbed;
      sound.playHit(true);
      this.spawnParticles(e.x, e.y, 7, '#22D3EE', 160, 'SPARK', 3);
      if (remaining <= 0) {
        this.spawnFloatingText(e.x, e.y - e.radius - 6, 'БАРЬЕР', '#22D3EE', 0.8);
        return;
      }
    }

    e.hp -= remaining;
    sound.playHit(false);
    this.spawnParticles(e.x, e.y, 6, color, 150, 'CIRCLE', 3.5);
    this.spawnFloatingText(
      e.x + (Math.random() - 0.5) * 14,
      e.y - e.radius - 4,
      `${Math.round(remaining)}`,
      isHackOrBlast ? color : '#FDE047',
      remaining >= 45 ? 1.15 : 0.9
    );

    if (e.hp > 0 && e.hackUploadTimer > 0 && (isHackOrBlast || Math.random() < 0.35)) {
      e.hackUploadTimer = 0;
      e.hackType = null;
      e.hackCooldownTimer = Math.max(e.hackCooldownTimer, 3.0);
      this.spawnFloatingText(e.x, e.y - e.radius - 16, 'ВЗЛОМ СОРВАН!', '#22D3EE', 0.95);
    }

    // Enemy Blink Servo implant: micro-teleport sideways when taking damage
    if (
      e.hp > 0 &&
      e.implants.includes('enemy_blink') &&
      e.blinkCooldownTimer <= 0 &&
      e.shockedTimer <= 0 &&
      e.frozenTimer <= 0 &&
      !isHackOrBlast
    ) {
      e.blinkCooldownTimer = 3.2;
      const sideAngle = e.aimAngle + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
      const nx = Math.max(
        WALL_THICKNESS + e.radius + 8,
        Math.min(ROOM_W - WALL_THICKNESS - e.radius - 8, e.x + Math.cos(sideAngle) * 85)
      );
      const ny = Math.max(
        WALL_THICKNESS + e.radius + 8,
        Math.min(ROOM_H - WALL_THICKNESS - e.radius - 8, e.y + Math.sin(sideAngle) * 85)
      );
      e.afterimages.push({ x: e.x, y: e.y, aimAngle: e.aimAngle, life: 0.3, color: '#2DD4BF' });
      e.x = nx;
      e.y = ny;
      this.spawnParticles(e.x, e.y, 8, '#2DD4BF', 160, 'SPARK', 3);
    }

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyState) {
    const room = this.currentRoom;
    room.enemies = room.enemies.filter((item) => item.id !== e.id);

    // Guard hives burst into a last pack of mites when their core is cracked.
    if (e.type === 'GUARD_SWARM' && !e.isBoss && room.enemies.length < 18) {
      const swarmLayer = (e.layer === 'BOTH' ? 'REAL' : (e.layer ?? 'REAL')) as WorldLayer;
      const burstCount = 5 + Math.floor(Math.random() * 6); // 5..10
      for (let i = 0; i < burstCount && room.enemies.length < 18; i++) {
        const ang = (i / burstCount) * Math.PI * 2 + Math.random() * 0.6;
        this.spawnMite(room, e.x + Math.cos(ang) * 16, e.y + Math.sin(ang) * 16, Math.cos(ang) * 130, Math.sin(ang) * 130, swarmLayer);
      }
      this.spawnFloatingText(e.x, e.y - 28, 'УЛЕЙ РАССЫПАЛСЯ', '#A3E635', 1.0);
    }

    // Swarm drones break apart: killing one releases two smaller drones.
    if (e.type === 'SWARM_DRONE' && !e.isBoss && e.radius >= 11 && room.enemies.length < 14) {
      for (const side of [-1, 1]) {
        const child = createEnemy(
          'SWARM_DRONE',
          e.x + side * 14,
          e.y + side * 9,
          this.floor.sector,
          this.difficultyId
        );
        child.isElite = false;
        child.name = 'Дрон-рой · осколок';
        child.radius = Math.max(9, Math.round(e.radius * 0.72));
        child.hp = Math.max(8, Math.round(e.maxHp * 0.35));
        child.maxHp = child.hp;
        child.energyShield = 0;
        child.maxEnergyShield = 0;
        room.enemies.push(this.mutateLateEnemy(child));
        this.spawnParticles(child.x, child.y, 7, '#67E8F9', 170, 'SPARK', 3.5);
      }
      this.spawnFloatingText(e.x, e.y - 26, 'РОЙ ДЕЛИТСЯ', '#67E8F9', 0.95);
    }

    // Packets are swarms: killing one splits it into two smaller programs.
    if (e.netRole === 'PACKET' && !e.isBoss && room.enemies.length < 14) {
      for (const side of [-1, 1]) {
        const child = createNetProgram(
          'PACKET',
          e.x + side * 16,
          e.y + side * 10,
          this.floor.sector,
          this.difficultyId
        );
        child.hp = Math.max(8, Math.round(e.maxHp * 0.45));
        child.maxHp = child.hp;
        child.radius = 10;
        room.enemies.push(this.mutateLateEnemy(child));
        this.spawnParticles(child.x, child.y, 8, '#F87171', 170, 'SPARK', 3.5);
      }
      this.spawnFloatingText(e.x, e.y - 26, 'РОЙ ДЕЛИТСЯ', '#F87171', 0.95);
    }

    this.player.kills++;
    this.maybeDropWeaponPart(e);
    this.player.combo++;
    this.player.comboTimer = 4.2;
    this.player.maxCombo = Math.max(this.player.maxCombo, this.player.combo);

    const chronoBonus = this.hasImplant('chrono_heatsink') ? 16 : 8;
    this.player.chronoEnergy = Math.min(this.player.maxChronoEnergy, this.player.chronoEnergy + chronoBonus);

    if (e.markedTimer > 0) {
      this.player.ram = Math.min(this.player.maxRam, this.player.ram + 2);
      this.player.chronoEnergy = Math.min(this.player.maxChronoEnergy, this.player.chronoEnergy + 12);
      this.spawnFloatingText(e.x, e.y - 24, '+2 ОЗУ', '#34D399', 1.0);
    }

    const augHeal = this.getAugmentProfile().healOnKill;
    if (augHeal > 0 && this.player.hp < this.player.maxHp) {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + augHeal);
      this.spawnFloatingText(e.x, e.y - 20, `+${augHeal} ХП`, '#84CC16', 0.95);
    }

    if (this.hasImplant('vampiric_nanites')) {
      this.player.vampKillCounter++;
      if (this.player.vampKillCounter >= 5) {
        this.player.vampKillCounter = 0;
        if (this.player.hp < this.player.maxHp) {
          this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
          this.spawnFloatingText(this.player.x, this.player.y - 30, '+НАНИТ ХП', '#FB7185', 1.0);
        }
      }
    }

    // Explosive enemy implant drops a telegraphed mini-charge on death
    if (e.implants.includes('enemy_explosive') && !e.isBoss) {
      room.grenades.push({
        id: allocId(),
        x: e.x,
        y: e.y,
        startX: e.x,
        startY: e.y,
        targetX: e.x,
        targetY: e.y,
        timer: 0.72,
        duration: 0.72,
        radius: 74,
        damage: 1,
        fromAlly: false,
      });
    }

    if (room.decals.length < 130) {
      room.decals.push({
        kind: e.type === 'DRONE' || e.type === 'CYBER_HOUND' ? 'OIL' : 'INK_SPLAT',
        x: e.x,
        y: e.y,
        angle: Math.random() * Math.PI * 2,
        scale: e.isBoss ? 1.9 : 1.0,
        color: e.type === 'DRONE' || e.type === 'CYBER_HOUND' ? '#0F172A' : '#7F1D1D',
        alpha: 0.72,
      });
    }

    this.spawnParticles(e.x, e.y, e.isBoss ? 36 : 14, '#EF4444', 220, 'CIRCLE', 5);
    this.addShake(e.isBoss ? 11 : 3.5, e.isBoss ? 0.3 : 0.08);
    if (e.isBoss) {
      this.hitstopTimer = 0.04;
      sound.playExplosion(e.x, e.y);
    }

    if (e.isBoss) {
      for (const minion of [...room.enemies]) {
        if (!minion.isBoss) {
          this.spawnParticles(minion.x, minion.y, 10, '#38BDF8', 160, 'SPARK', 3.5);
        }
      }
      room.enemies = room.enemies.filter((rem) => rem.isBoss);

      for (let i = 0; i < 6; i++) {
        room.pickups.push({
          id: allocId(),
          type: 'CRED',
          x: e.x + (Math.random() - 0.5) * 70,
          y: e.y + (Math.random() - 0.5) * 70,
          vx: 0,
          vy: 0,
          bobPhase: i,
        });
      }
      room.pickups.push({
        id: allocId(),
        type: 'HEART',
        x: e.x - 55,
        y: e.y + 30,
        vx: 0,
        vy: 0,
        bobPhase: 0,
      });

      const unowned = (Object.keys(IMPLANTS) as ImplantId[]).filter(
        (id) => !this.player.implants.includes(id)
      );
      if (unowned.length > 0) {
        const rewardImp = pickWeightedImplant(unowned) ?? unowned[0];
        room.pickups.push({
          id: allocId(),
          type: 'IMPLANT',
          x: e.x + 55,
          y: e.y + 30,
          vx: 0,
          vy: 0,
          bobPhase: 1,
          implantId: rewardImp,
        });
      }

      if (this.floor.sector >= TOTAL_SECTORS && !this.isEndless) {
        this.finishRun(true);
      } else {
        this.hatchCooldown = 1.2;
        room.pickups.push({
          id: allocId(),
          type: 'HATCH',
          x: ROOM_W / 2,
          y: 125,
          vx: 0,
          vy: 0,
          bobPhase: 0,
        });
        this.showBanner(`БОСС ЭТАЖА ${this.floor.sector} ПОВЕРЖЕН! Заберите имплант и спускайтесь в лифт.`, 4.2);
      }
    } else {
      const hasBounty = this.hasImplant('bounty_scanner');
      const roll = Math.random();
      if (e.isElite && roll < 0.2) {
        room.pickups.push({
          id: allocId(),
          type: 'KEY',
          x: e.x,
          y: e.y,
          vx: 0,
          vy: 0,
          bobPhase: Math.random() * 4,
          keyColor: getSectorKeyColor(this.floor.sector),
        });
      } else if (roll < (hasBounty ? 0.56 : 0.34)) {
        room.pickups.push({
          id: allocId(),
          type: 'CRED',
          x: e.x,
          y: e.y,
          vx: 0,
          vy: 0,
          bobPhase: Math.random() * 4,
        });
      } else if (roll < (hasBounty ? 0.68 : 0.44)) {
        room.pickups.push({
          id: allocId(),
          type: 'HALF_HEART',
          x: e.x,
          y: e.y,
          vx: 0,
          vy: 0,
          bobPhase: Math.random() * 4,
        });
      } else if (roll < (hasBounty ? 0.84 : 0.6)) {
        room.pickups.push({
          id: allocId(),
          type: 'BATTERY',
          x: e.x,
          y: e.y,
          vx: 0,
          vy: 0,
          bobPhase: Math.random() * 4,
        });
      }
    }
  }

  private damagePlayer(dmg: number) {
    const p = this.player;
    if (p.invulnTimer > 0) return;

    // Augmentation trade-offs: some plating leaves the flesh softer. Fractions
    // are banked so a small "+8% damage taken" still lands over time.
    const scaled = dmg * this.getAugmentProfile().damageTakenMult;
    let effective = Math.max(1, Math.floor(scaled));
    this.damageBuffer += scaled - Math.floor(scaled);
    if (this.damageBuffer >= 1) {
      const extra = Math.floor(this.damageBuffer);
      this.damageBuffer -= extra;
      effective += extra;
    }
    dmg = effective;

    p.invulnTimer = 0.7;
    p.hurtFlash = 0.25;
    this.addShake(7, 0.2);
    sound.playWolfHurt();
    this.spawnParticles(p.x, p.y, 12, '#EF4444', 180, 'CIRCLE', 4.5);

    if (p.shield > 0) {
      const absorbed = Math.min(p.shield, dmg);
      p.shield -= absorbed;
      const rem = dmg - absorbed;
      p.hp = Math.max(0, p.hp - rem);
      this.spawnFloatingText(p.x, p.y - 26, 'БРОНЯ!', '#38BDF8', 1.0);
    } else {
      p.hp = Math.max(0, p.hp - dmg);
      this.spawnFloatingText(p.x, p.y - 26, `-${dmg} ХП`, '#EF4444', 1.05);
    }

    // Reactive Armor implant triggers protective blast wave
    if (p.hp > 0 && this.hasImplant('reactive_armor')) {
      this.projectiles = this.projectiles.filter((b) => {
        if (b.owner === 'enemy' && Math.hypot(b.x - p.x, b.y - p.y) <= 175) {
          this.spawnParticles(b.x, b.y, 3, '#F43F5E', 90, 'SPARK', 3);
          return false;
        }
        return true;
      });
      this.particles.push({
        x: p.x,
        y: p.y,
        vx: 0,
        vy: 0,
        size: 165,
        color: '#F43F5E',
        life: 0.28,
        maxLife: 0.28,
        drag: 1,
        shape: 'RING',
      });
      for (const e of [...this.currentRoom.enemies]) {
        if (!this.enemyInLayer(e, this.layer)) continue;
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d <= 165 + e.radius) {
          this.damageEnemy(e, 34, true, '#F43F5E');
        }
      }
    }

    if (p.hp <= 0) {
      this.finishRun(false);
    }
  }

  private checkRoomCleared() {
    const room = this.currentRoom;
    const realEnemiesLeft = room.enemies.filter((e) => this.enemyInLayer(e, 'REAL')).length;
    if (!room.cleared && realEnemiesLeft === 0) {
      room.cleared = true;
      room.grenades = [];
      sound.playDoorOpen();
      sound.setMusicMode('EXPLORE');
      this.spawnFloatingText(this.player.x, this.player.y - 34, 'ЭТАЖ ЗАЧИЩЕН!', '#F59E0B', 1.15);

      // Guarantee at least a Keycard path if a locked VAULT still exists and Wolf has 0 keys
      const hasLockedVault = Object.values(this.floor.rooms).some((rm) => rm.locked);
      const keyAlreadyOnFloor = Object.values(this.floor.rooms).some((rm) =>
        rm.pickups.some((pk) => pk.type === 'KEY')
      );

      // Endless seeds extra guns into cleared rooms, weighted like every drop.
      if (this.isEndless) {
        const gunPool = WEAPON_POOL.filter(
          (w) => !this.player.unlockedWeapons.includes(w)
        );
        if (gunPool.length > 0 && Math.random() < 0.24) {
          const gun = pickWeightedWeapon(gunPool);
          if (gun) {
            room.pickups.push({
              id: allocId(),
              type: 'WEAPON',
              x: ROOM_W / 2 + 60,
              y: ROOM_H / 2,
              vx: 0,
              vy: 0,
              bobPhase: 1.2,
              weaponId: gun,
            });
            this.showBanner(`СЛУЧАЙНЫЙ СТВОЛ: ${WEAPONS[gun].name}`, 3.0);
          }
        }
      }

      const r = Math.random();
      const sectorKeyColor = getSectorKeyColor(this.floor.sector);
      const hasSectorKey = (this.player.keyColors?.[sectorKeyColor] ?? 0) > 0;
      // Loot is scarcer now: a clear often pays nothing at all.
      if (hasLockedVault && !hasSectorKey && !keyAlreadyOnFloor) {
        room.pickups.push({
          id: allocId(),
          type: 'KEY',
          x: ROOM_W / 2,
          y: ROOM_H / 2,
          vx: 0,
          vy: 0,
          bobPhase: 0,
          keyColor: sectorKeyColor,
        });
      } else if (r < 0.1) {
        room.pickups.push({
          id: allocId(),
          type: 'KEY',
          x: ROOM_W / 2,
          y: ROOM_H / 2,
          vx: 0,
          vy: 0,
          bobPhase: 0,
          keyColor: sectorKeyColor,
        });
      } else if (r < 0.3) {
        room.pickups.push({
          id: allocId(),
          type: 'CRED',
          x: ROOM_W / 2,
          y: ROOM_H / 2,
          vx: 0,
          vy: 0,
          bobPhase: 0,
        });
      } else if (r < 0.42) {
        room.pickups.push({
          id: allocId(),
          type: 'BATTERY',
          x: ROOM_W / 2,
          y: ROOM_H / 2,
          vx: 0,
          vy: 0,
          bobPhase: 0,
        });
      } else if (r < 0.46) {
        room.pickups.push({
          id: allocId(),
          type: 'HEART',
          x: ROOM_W / 2,
          y: ROOM_H / 2,
          vx: 0,
          vy: 0,
          bobPhase: 0,
        });
      }
      if (room.type === 'COMBAT') {
        room.respawnTimer = 35 + Math.random() * 35;
      }
      this.persistRun();
      this.emitHud();
    }
  }

  private updatePickups(dt: number) {
    // Loot belongs to the material world: the Net cannot vacuum it through the void
    // or use a hatch to skip a live room.
    if (this.layer === 'NET') {
      this.hoveredPickup = null;
      return;
    }
    const room = this.currentRoom;
    const p = this.player;
    const hasMag = this.hasImplant('mag_collector');
    let hovered: Pickup | null = null;
    let hoveredDist = 42;
    const kept: Pickup[] = [];
    let majorPicked = false;

    for (const pk of room.pickups) {
      const dist = Math.hypot(pk.x - p.x, pk.y - p.y);
      if (dist < hoveredDist) {
        hoveredDist = dist;
        hovered = pk;
      }

      const isConsumable =
        pk.type === 'CRED' ||
        pk.type === 'KEY' ||
        pk.type === 'BATTERY' ||
        pk.type === 'HALF_HEART' ||
        pk.type === 'HEART';
      if (isConsumable && !pk.price && dist < (hasMag ? 420 : 75) && dist > 4) {
        const pull = hasMag ? 380 : 180;
        pk.x += ((p.x - pk.x) / dist) * pull * dt;
        pk.y += ((p.y - pk.y) / dist) * pull * dt;
      }

      if (dist <= p.radius + 16) {
        if (pk.type === 'HATCH') {
          if (this.hatchCooldown <= 0) {
            this.advanceNextSector();
            return;
          }
          kept.push(pk);
          continue;
        }

        if (pk.price && pk.price > 0) {
          if (p.creds < pk.price) {
            kept.push(pk);
            continue;
          }
        }

        let picked = false;
        if (pk.type === 'CRED') {
          const diffMult = (DIFFICULTIES[this.difficultyId] ?? DIFFICULTIES.STALKER).credDropMult;
          const amt = mutationLoot(
            this.sectorMutationDef?.lootMult,
            Math.max(1, Math.round((p.combo >= 5 ? 2 : 1) * diffMult))
          );
          p.creds += amt;
          this.spawnFloatingText(pk.x, pk.y - 14, `+${amt} ₽`, '#F59E0B', 0.95);
          sound.playPickup(false);
          picked = true;
        } else if (pk.type === 'KEY') {
          const keyColor = pk.keyColor ?? getSectorKeyColor(this.floor.sector);
          const keyDef = KEY_COLORS[keyColor];
          this.addKey(keyColor);
          this.spawnFloatingText(pk.x, pk.y - 16, `+1 ${keyDef.shortName} КЛЮЧ`, keyDef.color, 1.05);
          sound.playKeyPickup();
          picked = true;
        } else if (pk.type === 'KEY_TRADE' && pk.trade) {
          const cost = pk.keyCost ?? 1;
          const currentColor = pk.keyColor ?? getSectorKeyColor(this.floor.sector);
          const offColor = KEY_COLOR_ORDER.find(
            (c) => c !== currentColor && (p.keyColors[c] ?? 0) > 0
          );
          const available =
            pk.trade === 'COLOR_KEY' ? (offColor ? (p.keyColors[offColor] ?? 0) : 0) : p.keys;

          if (available >= cost) {
            if (pk.trade === 'COLOR_KEY') {
              for (let i = 0; i < cost; i++) {
                const from =
                  KEY_COLOR_ORDER.find((c) => c !== currentColor && (p.keyColors[c] ?? 0) > 0) ??
                  currentColor;
                p.keyColors[from] = Math.max(0, (p.keyColors[from] ?? 0) - 1);
                p.keys = Math.max(0, p.keys - 1);
              }
              this.addKey(currentColor, cost);
              this.spawnFloatingText(
                pk.x,
                pk.y - 18,
                `+${cost} ${KEY_COLORS[currentColor].shortName} КЛЮЧ`,
                KEY_COLORS[currentColor].color,
                1.0
              );
            } else {
              for (let i = 0; i < cost; i++) this.consumeKey();
              if (pk.trade === 'CREDS') {
                p.creds += 6;
                this.spawnFloatingText(pk.x, pk.y - 18, '+6 ₽', '#F59E0B', 1.0);
              } else if (pk.trade === 'BATTERY') {
                p.chronoEnergy = Math.min(p.maxChronoEnergy, p.chronoEnergy + 50);
                this.spawnFloatingText(pk.x, pk.y - 18, '+ХРОНО', '#22D3EE', 1.0);
              } else if (pk.trade === 'IMPLANT' && pk.implantId) {
                if (!p.implants.includes(pk.implantId)) {
                  p.implants.push(pk.implantId);
                  this.autoEquipImplant(pk.implantId);
                } else {
                  p.maxHp += 2;
                  p.hp += 2;
                }
                this.applyImplantStatBonuses(pk.implantId);
                this.callbacks.onImplantDiscovered?.(pk.implantId);
                this.spawnParticles(pk.x, pk.y, 18, IMPLANTS[pk.implantId].color, 200, 'CIRCLE', 4);
              }
            }
            sound.playPickup(true);
            majorPicked = true;
            picked = true;
          } else if (this.tradeNoticeCooldown <= 0) {
            this.tradeNoticeCooldown = 2.0;
            this.spawnFloatingText(
              pk.x,
              pk.y - 22,
              pk.trade === 'COLOR_KEY' ? 'НУЖЕН ДРУГОЙ ЦВЕТ' : 'НУЖНЫ КЛЮЧИ',
              '#FACC15',
              0.9
            );
          }
        } else if (pk.type === 'HEART' && p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + 2);
          this.spawnFloatingText(pk.x, pk.y - 16, '+1 СЕРДЦЕ', '#EF4444', 1.0);
          sound.playPickup(false);
          picked = true;
        } else if (pk.type === 'HALF_HEART' && p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + 1);
          this.spawnFloatingText(pk.x, pk.y - 16, '+0.5 ХП', '#EF4444', 0.95);
          sound.playPickup(false);
          picked = true;
        } else if (pk.type === 'SHIELD') {
          p.shield += 2;
          this.spawnFloatingText(pk.x, pk.y - 16, '+БРОНЯ', '#38BDF8', 1.0);
          sound.playPickup(false);
          picked = true;
        } else if (pk.type === 'BATTERY' && p.chronoEnergy < p.maxChronoEnergy) {
          p.chronoEnergy = Math.min(p.maxChronoEnergy, p.chronoEnergy + 45);
          this.spawnFloatingText(pk.x, pk.y - 16, '+ХРОНО', '#22D3EE', 1.0);
          sound.playPickup(false);
          picked = true;
        } else if (pk.type === 'AUGMENT' && pk.augmentId) {
          this.installAugment(pk.augmentId);
          picked = true;
          majorPicked = true;
        } else if (pk.type === 'IMPLANT' && pk.implantId) {
          if (!p.implants.includes(pk.implantId)) {
            p.implants.push(pk.implantId);
            this.autoEquipImplant(pk.implantId);
          } else {
            p.maxHp += 2;
            p.hp += 2;
          }
          this.applyImplantStatBonuses(pk.implantId);
          this.callbacks.onImplantDiscovered?.(pk.implantId);
          sound.playPickup(true);
          this.spawnParticles(pk.x, pk.y, 18, IMPLANTS[pk.implantId].color, 200, 'CIRCLE', 4);
          picked = true;
          majorPicked = true;
        } else if (pk.type === 'QUICKHACK' && pk.quickhackId) {
          // Cyberdeck scripts are the only pickups that ask first: the card
          // under Wolf waits for take/skip. Everything else stays automatic.
          if (!pk.price && this.settings.promptScriptPickup) {
            if (this.dismissedScriptIds.includes(pk.id)) {
              kept.push(pk);
              continue;
            }
            if (this.pendingScriptId !== pk.id) {
              this.pendingScriptId = pk.id;
              sound.playKeyPickup();
              this.emitHud();
            }
            kept.push(pk);
            continue;
          }
          this.collectQuickhack(pk);
          picked = true;
          majorPicked = true;
        } else if (pk.type === 'PART' && pk.partId) {
          const part = WEAPON_PARTS[pk.partId];
          const owned = p.ownedWeaponParts ?? [];
          if (!owned.includes(pk.partId)) {
            p.ownedWeaponParts = [...owned, pk.partId];
          }
          this.showBanner(`ДЕТАЛЬ ОРУЖИЯ: ${part.name}`, 3.0);
          this.spawnFloatingText(pk.x, pk.y - 18, 'НОВАЯ ДЕТАЛЬ', part.color, 1.1);
          this.spawnParticles(pk.x, pk.y, 16, part.color, 190, 'CIRCLE', 3.5);
          sound.playPickup(true);
          picked = true;
          majorPicked = true;
        } else if (pk.type === 'WEAPON' && pk.weaponId) {
          if (!p.unlockedWeapons.includes(pk.weaponId)) {
            p.unlockedWeapons.push(pk.weaponId);
          }
          p.weapon = pk.weaponId;
          this.showBanner(`Получено оружие: ${WEAPONS[pk.weaponId].name} (нажмите [R] для смены)`, 3.2);
          sound.playPickup(true);
          picked = true;
          majorPicked = true;
        }

        if (picked) {
          if (pk.price) p.creds -= pk.price;
          this.emitHud();
          continue;
        }
      }
      kept.push(pk);
    }

    room.pickups = kept;

    // Walking away forgets a skip so the script is offered again on return.
    for (const id of [...this.dismissedScriptIds]) {
      const pk = room.pickups.find((p) => p.id === id);
      if (!pk || Math.hypot(pk.x - p.x, pk.y - p.y) > p.radius + 46) {
        this.dismissedScriptIds = this.dismissedScriptIds.filter((x) => x !== id);
      }
    }
    if (this.pendingScriptId !== null) {
      const pk = room.pickups.find((p) => p.id === this.pendingScriptId);
      if (!pk) {
        this.pendingScriptId = null;
        this.emitHud();
      }
    }

    this.hoveredPickup = hovered;
    if (majorPicked) {
      this.persistRun();
    }
  }

  private advanceNextSector() {
    const nextSector = this.floor.sector + 1;
    this.floor = generateFloor(
      nextSector,
      this.player.implants,
      this.player.quickhacks,
      this.player.unlockedWeapons,
      this.difficultyId
    );
    if (this.isEndless) this.rollSectorMutation(this.sectorMutation);
    this.player.x = ROOM_W / 2;
    this.player.y = ROOM_H / 2;
    this.projectiles = [];
    this.particles = [];
    this.afterimages = [];
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;
    this.camera.slideY = 110;
    this.startSceneTransition('SECTOR', { duration: 1.15 });
    sound.playDoorOpen();
    sound.setMusicMode('EXPLORE');
    sound.setSector(this.floor.sector, this.isEndless);
    sound.setFloorMusic(this.floor.musicSeed ?? this.floor.sector * 37);
    sound.setRoomAcoustics(this.floor.sector, this.currentRoom.type, this.isEndless);
    this.showBanner(
      `${this.floor.sectorName}${this.sectorMutationDef ? ` · ${this.sectorMutationDef.name}` : ''}`,
      3.6
    );
    if (this.isEndless) this.addEndlessDrop();
    this.persistRun();
    this.emitHud();
  }

  /**
   * Wi-Fi raid: the host owns floor progress. Everyone else is pulled onto the
   * host's floor, keeping their wolf, loadout and health but regenerating the
   * rooms around them so the pack is always on the same floor.
   */
  public syncLanFloor(sector: number) {
    const target = Math.max(1, Math.min(999, Math.floor(sector)));
    if (!this.floor || this.floor.sector === target) return;
    this.floor = generateFloor(
      target,
      this.player.implants,
      this.player.quickhacks,
      this.player.unlockedWeapons,
      this.difficultyId
    );
    if (this.isEndless) this.rollSectorMutation(this.sectorMutation);
    this.player.x = ROOM_W / 2;
    this.player.y = ROOM_H / 2;
    this.projectiles = [];
    this.particles = [];
    this.afterimages = [];
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;
    this.camera.slideY = 110;
    this.startSceneTransition('SECTOR', { duration: 0.9 });
    sound.setMusicMode('EXPLORE');
    sound.setSector(this.floor.sector, this.isEndless);
    sound.setFloorMusic(this.floor.musicSeed ?? this.floor.sector * 37);
    sound.setRoomAcoustics(this.floor.sector, this.currentRoom.type, this.isEndless);
    this.showBanner(`СИНХРОНИЗАЦИЯ С ХОСТОМ · ${this.floor.sectorName}`, 2.6);
    this.persistRun();
    this.emitHud();
  }

  private get sectorMutationDef() {
    return this.sectorMutation ? SECTOR_MUTATIONS[this.sectorMutation] ?? null : null;
  }

  /**
   * Endless only: roll a new sector rule and stamp it onto the whole floor.
   * Called right after generateFloor, so it never needs a per-spawn hook.
   */
  private rollSectorMutation(previous: SectorMutationId | null) {
    if (!this.isEndless) {
      this.sectorMutation = null;
      return;
    }
    const def = rollSectorMutation(previous);
    this.sectorMutation = def.id;
    this.applySectorMutation(def);
  }

  private applySectorMutation(def: ReturnType<typeof rollSectorMutation>) {
    for (const room of Object.values(this.floor.rooms)) {
      for (const e of room.enemies) this.mutationScaleEnemy(e, def);
      // A mutated sector calls in more squads: the rule bites on reinforcements.
      if (def.reinforcementBonus && (room.type === 'COMBAT' || room.type === 'BOSS')) {
        room.reinforcementSquads = (room.reinforcementSquads ?? 0) + def.reinforcementBonus;
      }
      if (def.hazard && (room.type === 'COMBAT' || room.type === 'BOSS')) {
        if (def.hazard === 'MINES') {
          room.mines = room.mines ?? [];
          for (let i = 0; i < 2; i++) {
            room.mines.push({
              id: allocId(),
              x: 180 + Math.random() * (ROOM_W - 360),
              y: 120 + Math.random() * (ROOM_H - 240),
              triggerRadius: 44,
              blastRadius: 74,
              fuse: -1,
              damage: 1,
              spent: false,
            });
          }
        } else {
          room.lasers = room.lasers ?? [];
          const y = 140 + Math.random() * (ROOM_H - 280);
          room.lasers.push({
            id: allocId(),
            x1: WALL_THICKNESS + 10,
            y1: y,
            x2: ROOM_W - WALL_THICKNESS - 10,
            y2: y,
            period: 3.4,
            live: 1.1,
            offset: Math.random() * 3.4,
            damage: 1,
          });
        }
      }
    }
  }

  /**
   * Late spawns (reinforcements, respawns, Net splits, boss adds) are built
   * after generateFloor, so the sector rule has to be stamped onto them here.
   */
  private mutateLateEnemy<T extends EnemyState>(e: T): T {
    const def = this.sectorMutationDef;
    if (def) this.mutationScaleEnemy(e, def);
    return e;
  }

  /** Boss phase change: one scaled add, plus the mutation's extra retinue. */
  private spawnBossAdd(room: RoomData, type: EnemyType, x: number, y: number) {
    // A service-floor boss calls its own crew, never street guards.
    const service = isServiceSector(this.floor.sector);
    const crewType = (base: EnemyType): EnemyType =>
      !service
        ? base
        : base === 'DRONE' || base === 'SWARM_DRONE'
          ? 'SPARK_SWARM'
          : base === 'EXO_ENFORCER' || base === 'SHIELD'
            ? 'BOILER_BRUTE'
            : base === 'BREACHER'
              ? 'FURNACE_CREW'
              : base === 'TECH' || base === 'CHRONO_AGENT'
                ? 'PIPE_STALKER'
                : base === 'WOLF_HUNTER' || base === 'WOLF_SAMURAI'
                  ? 'FURNACE_CREW'
                  : base;
    room.enemies.push(
      this.mutateLateEnemy(createEnemy(crewType(type), x, y, this.floor.sector, this.difficultyId))
    );
    const extra = this.sectorMutationDef?.bossAddBonus ?? 0;
    for (let i = 0; i < extra; i++) {
      const flankType: EnemyType = crewType(i % 2 === 0 ? 'FURNACE_CREW' : 'BOILER_BRUTE');
      const fx = Math.max(WALL_THICKNESS + 40, Math.min(ROOM_W - WALL_THICKNESS - 40, x + (i % 2 === 0 ? -70 : 70)));
      const fy = Math.min(ROOM_H - WALL_THICKNESS - 40, y + 52 + i * 22);
      room.enemies.push(
        this.mutateLateEnemy(
          createEnemy(flankType, fx, fy, this.floor.sector, this.difficultyId, this.difficultyId !== 'RECRUIT')
        )
      );
      this.spawnParticles(fx, fy, 14, '#EF4444', 190, 'SPARK', 4);
    }
    if (extra > 0) {
      this.spawnFloatingText(x, y + 24, `МУТАЦИЯ: СВИТА +${extra}`, '#F43F5E', 1.05);
    }
  }

  private mutationScaleEnemy(e: EnemyState, def: ReturnType<typeof rollSectorMutation>) {
    if (def.enemyHpMult && def.enemyHpMult !== 1) {
      e.maxHp = Math.max(1, Math.round(e.maxHp * def.enemyHpMult));
      e.hp = e.maxHp;
    }
    if (def.enemyShieldFraction) {
      const shield = Math.max(1, Math.round(e.maxHp * def.enemyShieldFraction));
      e.maxEnergyShield = Math.max(e.maxEnergyShield, shield);
      e.energyShield = e.maxEnergyShield;
    }
  }

  /** Weapon part drop: endless only, and deliberately rare. */
  private maybeDropWeaponPart(e: EnemyState) {
    if (!this.isEndless) return;
    const owned = this.player.ownedWeaponParts ?? [];
    const pool = WEAPON_PART_POOL.filter((id) => !owned.includes(id));
    if (pool.length === 0) return;
    const chance = e.isBoss ? 0.12 : 0.006;
    if (Math.random() > chance) return;
    const partId = pickWeightedWeaponPart(pool);
    if (!partId) return;
    this.currentRoom.pickups.push({
      id: allocId(),
      type: 'PART',
      x: e.x,
      y: e.y,
      vx: (Math.random() - 0.5) * 40,
      vy: (Math.random() - 0.5) * 40,
      bobPhase: Math.random() * 6,
      partId,
    });
    this.spawnFloatingText(e.x, e.y - 28, `ДЕТАЛЬ: ${WEAPON_PARTS[partId].name}`, WEAPON_PARTS[partId].color, 1.1);
    sound.playPickup(true);
  }

  /** Armory scan: spends creds on a random part Wolf does not own yet. */
  public searchWeaponPart(): boolean {
    if (this.player.creds < 25) {
      this.showBanner('СКАНЕР: нужно 25 ₽', 2.2);
      return false;
    }
    const owned = this.player.ownedWeaponParts ?? [];
    const pool = WEAPON_PART_POOL.filter((id) => !owned.includes(id));
    const partId = pickWeightedWeaponPart(pool);
    if (!partId) {
      this.showBanner('СКАНЕР: все детали уже найдены', 2.4);
      return false;
    }
    this.player.creds -= 25;
    this.player.ownedWeaponParts = [...owned, partId];
    this.showBanner(`СКАНЕР: ${WEAPON_PARTS[partId].name}`, 3.2);
    sound.playPickup(true);
    this.persistRun();
    this.emitHud();
    return true;
  }

  public equipWeaponPart(weaponId: WeaponId, partId: WeaponPartId): boolean {
    const def = WEAPON_PARTS[partId];
    if (!def) return false;
    if (!(this.player.ownedWeaponParts ?? []).includes(partId)) return false;
    const map = { ...(this.player.weaponParts ?? {}) };
    map[weaponId] = { ...(map[weaponId] ?? {}), [def.slot]: partId };
    this.player.weaponParts = map;
    this.persistRun();
    this.emitHud();
    return true;
  }

  public unequipWeaponPart(weaponId: WeaponId, slot: WeaponPartSlot): void {
    const map = { ...(this.player.weaponParts ?? {}) };
    const current = { ...(map[weaponId] ?? {}) };
    delete current[slot];
    map[weaponId] = current;
    this.player.weaponParts = map;
    this.persistRun();
    this.emitHud();
  }

  /** Endless only: every sector leaves one weighted random crate piece. */
  private addEndlessDrop() {
    const room = this.currentRoom;
    const options: {
      kind: 'IMPLANT' | 'QUICKHACK' | 'WEAPON';
      implantId?: ImplantId;
      quickhackId?: QuickhackId;
      weaponId?: WeaponId;
      name: string;
      color: string;
    }[] = [];

    const imp = pickWeightedImplant(
      IMPLANT_POOL.filter((id) => !this.player.implants.includes(id))
    );
    if (imp) {
      options.push({
        kind: 'IMPLANT',
        implantId: imp,
        name: IMPLANTS[imp].name,
        color: IMPLANTS[imp].color,
      });
    }

    const hackPool = QUICKHACK_POOL.filter((id) => !this.player.quickhacks.includes(id));
    if (hackPool.length > 0) {
      const id = hackPool[Math.floor(Math.random() * hackPool.length)];
      options.push({
        kind: 'QUICKHACK',
        quickhackId: id,
        name: QUICKHACKS[id].name,
        color: QUICKHACKS[id].color,
      });
    }

    const gun = pickWeightedWeapon(
      WEAPON_POOL.filter((w) => !this.player.unlockedWeapons.includes(w))
    );
    if (gun) {
      options.push({
        kind: 'WEAPON',
        weaponId: gun,
        name: WEAPONS[gun].name,
        color: WEAPONS[gun].color,
      });
    }

    if (options.length === 0) return;
    const typeWeight = (kind: string) =>
      kind === 'WEAPON' ? 2 : kind === 'QUICKHACK' ? 4 : 6;
    const total = options.reduce((sum, o) => sum + typeWeight(o.kind), 0);
    let roll = Math.random() * total;
    let picked = options[options.length - 1];
    for (const o of options) {
      roll -= typeWeight(o.kind);
      if (roll <= 0) {
        picked = o;
        break;
      }
    }

    room.pickups.push({
      id: allocId(),
      type: picked.kind,
      x: ROOM_W / 2 + 70,
      y: ROOM_H / 2,
      vx: 0,
      vy: 0,
      bobPhase: 0.8,
      implantId: picked.implantId,
      quickhackId: picked.quickhackId,
      weaponId: picked.weaponId,
    });
    this.showBanner(`ДРОП БЕСКОНЕЧНОСТИ: ${picked.name}`, 3.2);
  }

  private updateParticlesAndText(dt: number) {
    for (const o of this.currentRoom.obstacles) {
      if (o.flashTimer > 0) o.flashTimer -= dt;
    }

    this.particles = this.particles.filter((pt) => {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= pt.drag;
      pt.vy *= pt.drag;
      return pt.life > 0;
    });

    this.floatingTexts = this.floatingTexts.filter((ft) => {
      ft.life -= dt;
      ft.y += ft.vy * dt;
      return ft.life > 0;
    });

    this.afterimages = this.afterimages.filter((a) => {
      a.life -= dt;
      return a.life > 0;
    });
  }

  private resolveEntityObstacles(entity: { x: number; y: number; radius: number }, obstacles: Obstacle[]) {
    for (const o of obstacles) {
      const cx = Math.max(o.x, Math.min(entity.x, o.x + o.w));
      const cy = Math.max(o.y, Math.min(entity.y, o.y + o.h));
      const dx = entity.x - cx;
      const dy = entity.y - cy;
      const distSq = dx * dx + dy * dy;
      if (distSq < entity.radius * entity.radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = entity.radius - dist;
        entity.x += (dx / dist) * overlap;
        entity.y += (dy / dist) * overlap;
      }
    }
  }

  private finishRun(victory: boolean) {
    this.player.chronoActive = false;
    sound.setChronoMuffle(false);
    sound.setMusicMode('MENU');
    clearSavedRun();
    this.callbacks.onSaveChanged?.();
    this.setGameState(victory ? 'VICTORY' : 'GAME_OVER');
    this.callbacks.onRunEnd({
      victory,
      difficultyId: this.difficultyId,
      isEndless: this.isEndless,
      sector: this.floor.sector,
      totalSectors: TOTAL_SECTORS,
      kills: this.player.kills,
      maxCombo: this.player.maxCombo,
      implantsCount: this.player.implants.length,
      creds: this.player.creds,
      durationSec: Math.round(this.runDuration),
    });
  }

  public render(ctx: CanvasRenderingContext2D) {
    if (this.layer === 'NET') this.getNetRoom(this.currentRoom);
    const sx = this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;
    const sy = this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;

    renderGameCanvas(ctx, {
      room: this.currentRoom,
      lockedDoors: this.getLockedDoorsForRoom(this.currentRoom),
      blockedDoors: this.currentRoom.doorBlocked ?? {},
      sector: this.floor.sector,
      player: this.player,
      projectiles: this.projectiles,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      afterimages: this.afterimages,
      mouseX: this.mouseX,
      mouseY: this.mouseY,
      time: this.time,
      shakeX: sx,
      shakeY: sy,
      cyberdeckOpen: this.gameState === 'CYBERDECK_OVERLAY',
      selectedQuickhack: this.player.quickhacks[this.selectedQuickhackIndex] ?? 'short_circuit',
      hoveredPickup: this.hoveredPickup,
      enemySlowPercent: Math.round(this.currentEnemySlow * 100),
      cameraMode: this.effectiveCameraMode,
      camera: this.camera,
      showDamageNumbers: this.settings.showDamageNumbers,
      graphics: {
        quality: this.settings.graphicsQuality,
        antialiasing: this.settings.antialiasing,
        effects: this.settings.showEffects,
        ultraLowSpec: this.settings.ultraLowSpec,
      },
      look: this.characterLook,
      layer: this.layer,
      customTriggers: this.isCustomLevel ? (this.customTriggers as any) : undefined,
      customSpawners: this.isCustomLevel ? (this.customSpawners as any) : undefined,
      psychosis: this.getAugmentProfile().psychosis,
      simpleLighting: this.settings.simpleLighting,
      transition: this.transitionFx,
      remoteWolves: this.remoteWolves,
    });
  }

  /** What the pickup card draws for the waiting cyberdeck script. */
  private buildPendingScriptHud(): HudSnapshot['pendingScript'] {
    if (this.pendingScriptId === null) return null;
    const pk = this.currentRoom.pickups.find((p) => p.id === this.pendingScriptId);
    const qId = pk?.quickhackId;
    if (!qId) return null;
    const q = QUICKHACKS[qId];
    const owned = this.player.quickhacks.includes(qId);
    const slotsFull =
      this.player.quickhacks.length >= 4 && !owned;
    return {
      quickhackId: qId,
      name: q.name,
      description: q.description,
      color: q.color,
      ramCost: q.ramCost,
      cooldown: q.cooldown,
      owned,
      replaces: slotsFull ? this.player.quickhacks[this.selectedQuickhackIndex] ?? null : null,
    };
  }

  public emitHud() {
    const room = this.currentRoom;
    const boss = room.enemies.find((e) => e.isBoss);

    const visitedCoords = new Set(
      Object.values(this.floor.rooms)
        .filter((r) => r.visited)
        .map((r) => `${r.gx},${r.gy}`)
    );

    const minimapRooms = Object.values(this.floor.rooms).map((r) => {
      const adjacentToVisited =
        visitedCoords.has(`${r.gx + 1},${r.gy}`) ||
        visitedCoords.has(`${r.gx - 1},${r.gy}`) ||
        visitedCoords.has(`${r.gx},${r.gy + 1}`) ||
        visitedCoords.has(`${r.gx},${r.gy - 1}`);
      return {
        key: r.key,
        gx: r.gx,
        gy: r.gy,
        type: r.type,
        locked: r.locked,
        keyColor: r.keyColor,
        visited: r.visited,
        cleared: r.cleared,
        adjacentToVisited,
        isCurrent: r.key === this.floor.currentRoomKey,
      };
    });

    let hoveredPrompt: string | null = null;
    let hoveredDetails: HoveredItemDetails | null = null;
    if (!this.hoveredPickup && room.safes && room.safes.length > 0) {
      // Prompt while cracking a wall safe: the in-world bar is tiny on a phone.
      const safe = room.safes.find(
        (s) =>
          !s.opened &&
          Math.hypot(
            this.player.x - (s.x + s.w / 2),
            this.player.y - (s.y + s.h / 2)
          ) <= 64
      );
      if (safe) {
        hoveredPrompt = `Взлом сейфа ${Math.round(safe.progress * 100)}% — не отходите`;
      }
    }
    if (this.hoveredPickup) {
      const hp = this.hoveredPickup;
      const affordable = !hp.price || this.player.creds >= hp.price;
      if (hp.price) {
        hoveredPrompt = `Цена: ${hp.price} ₽ ${
          !affordable ? '(Не хватает кредитов)' : '(Подойдите вплотную)'
        }`;
      } else if (hp.keyCost) {
        hoveredPrompt = `Обмен: ${hp.keyCost} ключ(а) — подойдите вплотную`;
      }
      if (hp.type === 'IMPLANT' && hp.implantId) {
        const imp = IMPLANTS[hp.implantId];
        hoveredDetails = {
          kind: 'IMPLANT',
          title: imp.name,
          subtitle: `${imp.slotLabel} · ${imp.rarity}`,
          description: imp.description,
          color: imp.color,
          price: hp.price,
          affordable,
        };
      } else if (hp.type === 'AUGMENT' && hp.augmentId) {
        const a = AUGMENTS[hp.augmentId];
        hoveredDetails = {
          kind: 'AUGMENT',
          title: a.name,
          subtitle: `${a.slotLabel} · нагрузка ${a.strain} · ${a.rarity}`,
          description: `Бонус: ${a.bonus}. Минус: ${a.drawback}.`,
          color: a.color,
          price: hp.price,
          affordable,
        };
      } else if (hp.type === 'QUICKHACK' && hp.quickhackId) {
        const q = QUICKHACKS[hp.quickhackId];
        hoveredDetails = {
          kind: 'QUICKHACK',
          title: q.name,
          subtitle: `Скрипт кибердеки · ${q.ramCost} ОЗУ · КД ${q.cooldown}с`,
          description: q.description,
          color: q.color,
          price: hp.price,
          affordable,
        };
      } else if (hp.type === 'WEAPON' && hp.weaponId) {
        const w = WEAPONS[hp.weaponId];
        hoveredDetails = {
          kind: 'WEAPON',
          title: w.name,
          subtitle: w.melee
            ? `Ближний бой · Урон ${w.damage} · ${Math.round(
                (w.melee.arc * 180) / Math.PI
              )}° дуга · ${w.fireRate}/с`
            : `Урон ${w.damage}${w.pellets > 1 ? `×${w.pellets}` : ''} · Скорость ${w.fireRate}/с`,
          description: `${weaponGimmick(w) || 'Стандартный ствол без особых свойств.'} Нажмите [R], чтобы сменить оружие.`,
          color: w.color,
          chips: [
            ...weaponTraitChips(w),
            {
              label: `ШАНС ${Math.round(weaponDropChance(w.id) * 100)}%`,
              color: '#E879F9',
            },
          ],
          price: hp.price,
          affordable,
        };
      } else if (hp.type === 'PART' && hp.partId) {
        const part = WEAPON_PARTS[hp.partId];
        const slots = part.mods;
        const modText = Object.entries(slots)
          .map(([key, value]) => {
            if (key === 'damageMult') return `урон ×${Number(value).toFixed(2)}`;
            if (key === 'fireRateMult') return `темп ×${Number(value).toFixed(2)}`;
            if (key === 'spreadMult') return `разброс ×${Number(value).toFixed(2)}`;
            if (key === 'speedMult') return `скорость ×${Number(value).toFixed(2)}`;
            if (key === 'pelletsBonus') return `+${value} снаряд`;
            return `+${value} отскок`;
          })
          .join(' · ');
        hoveredDetails = {
          kind: 'PICKUP',
          title: part.name,
          subtitle: `${part.slot} · ${part.rarity}`,
          description: `${part.description} Подойдите, чтобы забрать деталь.`,
          color: part.color,
          chips: [{ label: modText || 'БЕЗ МОДОВ', color: part.color }],
          price: hp.price,
          affordable,
        };
      } else if (hp.type === 'SHIELD' || hp.type === 'HEART' || hp.type === 'BATTERY' || hp.type === 'KEY') {
        const meta: Record<string, { title: string; subtitle: string; desc: string; color: string }> = {
          SHIELD: {
            title: 'Бронепластина',
            subtitle: 'Защита корпуса',
            desc: 'Добавляет +2 единицы брони поверх сердца.',
            color: '#38BDF8',
          },
          HEART: {
            title: 'Медпак «Красная Стая»',
            subtitle: 'Восстановление',
            desc: 'Восстанавливает 1 целое сердце (+2 ХП).',
            color: '#EF4444',
          },
          BATTERY: {
            title: 'Хроно-батарея',
            subtitle: 'Энергия времени',
            desc: 'Пополняет +45% заряда Хроно-Спирали [Q].',
            color: '#22D3EE',
          },
          KEY: {
            title: 'Ключ-карта СБ',
            subtitle: 'Доступ в Сейф',
            desc: 'Открывает запертую на замок комнату «Сейф» с редкими имплантами и модулями.',
            color: '#FACC15',
          },
        };
        if (hp.type === 'KEY' && hp.keyColor) {
          const kd = KEY_COLORS[hp.keyColor];
          meta.KEY = {
            title: `${kd.name} ключ этажа`,
            subtitle: 'Доступ в Сейф',
            desc: `Открывает сейф текущего этажа. Ключ другого цвета можно обменять в Риппер-доке.`,
            color: kd.color,
          };
        }
        const m = meta[hp.type];
        if (m) {
          hoveredDetails = {
            kind: 'PICKUP',
            title: m.title,
            subtitle: m.subtitle,
            description: m.desc,
            color: m.color,
            price: hp.price,
            affordable,
          };
        }
      } else if (hp.type === 'KEY_TRADE' && hp.trade) {
        const cost = hp.keyCost ?? 1;
        const keyHex = hp.keyColor ? KEY_COLORS[hp.keyColor].color : '#FACC15';
        const tradeMeta: Record<string, { title: string; desc: string }> = {
          CREDS: { title: 'Обмен ключа на кредиты', desc: 'Любой ключ → +6 ₽.' },
          BATTERY: { title: 'Обмен ключа на Хроно', desc: 'Любой ключ → полный заряд Хроно-Спирали (+50%).' },
          COLOR_KEY: {
            title: 'Переплавка ключа',
            desc: 'Ключ другого цвета → ключ текущего этажа.',
          },
          IMPLANT: {
            title: `Обмен ${cost} ключей на имплант`,
            desc: hp.implantId
              ? `${IMPLANTS[hp.implantId].name}: ${IMPLANTS[hp.implantId].description}`
              : 'Случайный имплант из арсенала Риппер-дока.',
          },
        };
        const tm = tradeMeta[hp.trade];
        if (tm) {
          hoveredDetails = {
            kind: 'PICKUP',
            title: tm.title,
            subtitle: `Обмен · ${cost} ключ(а) · ${KEY_COLORS[hp.keyColor ?? getSectorKeyColor(this.floor.sector)].name.toLowerCase()}`,
            description: tm.desc,
            color: keyHex,
            keyCost: cost,
            keyColorHex: keyHex,
          };
        }
      }
    }

    const uploadingEnemy = room.enemies.find((e) => e.hackUploadTimer > 0 && e.hackType);
    const incomingHack =
      uploadingEnemy && uploadingEnemy.hackType
        ? {
            name: ENEMY_HACK_DEFS[uploadingEnemy.hackType].name,
            sourceName: uploadingEnemy.name,
            progress: Math.max(
              0,
              Math.min(
                1,
                1 - uploadingEnemy.hackUploadTimer / Math.max(0.1, uploadingEnemy.hackUploadDuration)
              )
            ),
            color: ENEMY_HACK_DEFS[uploadingEnemy.hackType].color,
          }
        : null;

    this.callbacks.onHudUpdate({
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      shield: this.player.shield,
      creds: this.player.creds,
      keys: this.player.keys,
      keyItems: KEY_COLOR_ORDER.map((color) => ({
        color,
        name: KEY_COLORS[color].name,
        hex: KEY_COLORS[color].color,
        count: this.player.keyColors?.[color] ?? 0,
      })),
      sectorKeyColor: getSectorKeyColor(this.floor.sector),
      bioData: this.player.bioData,
      tempBuffs: [...this.player.tempBuffs],
      difficultyId: this.difficultyId,
      isEndless: this.isEndless,
      chronoEnergy: this.player.chronoEnergy,
      maxChronoEnergy: this.player.maxChronoEnergy,
      chronoActive: this.player.chronoActive,
      enemySlowPercent: Math.round(this.currentEnemySlow * 100),
      chronoResisted: this.chronoResisted,
      ram: this.player.ram,
      maxRam: this.player.maxRam,
      weapon: this.player.weapon,
      unlockedWeapons: [...this.player.unlockedWeapons],
      weaponParts: { ...(this.player.weaponParts ?? {}) },
      ownedWeaponParts: [...(this.player.ownedWeaponParts ?? [])],
      sectorMutation: this.sectorMutationDef,
      implants: [...this.player.implants],
      quickhacks: [...this.player.quickhacks],
      quickhackCooldowns: { ...this.player.quickhackCooldowns },
      selectedQuickhackIndex: this.selectedQuickhackIndex,
      sector: this.floor.sector,
      totalSectors: TOTAL_SECTORS,
      sectorName: this.floor.sectorName,
      roomType: room.type,
      roomCleared: room.cleared,
      combo: this.player.combo,
      kills: this.player.kills,
      maxCombo: this.player.maxCombo,
      layer: this.layer,
      netNodesRemaining: this.getNetRoom(room).nodes.filter((n) => !n.hacked).length,
      netProgramsAlive: room.enemies.filter((e) => e.netRole && e.hp > 0).length,
      augments: { ...(this.player.augments ?? {}) },
      implantRig: { ...(this.player.implantRig ?? {}) },
      rigInstalled: this.getAugmentProfile().rigInstalled,
      rigCapacity: this.getAugmentProfile().rigCapacity,
      rigOverload: this.getAugmentProfile().rigOverload,
      augmentStrain: this.getAugmentProfile().strain,
      implantStrain: this.getAugmentProfile().implantStrain,
      augmentCapacity: this.getAugmentProfile().capacity,
      psychosis: this.getAugmentProfile().psychosis,
      bossName: boss ? boss.name : null,
      bossHp: boss ? boss.hp : 0,
      bossMaxHp: boss ? boss.maxHp : 1,
      bossImplants: boss ? [...boss.implants] : [],
      minimapRooms,
      bannerMessage: this.bannerMessage,
      pendingScript: this.buildPendingScriptHud(),
      hoveredPrompt,
      hoveredDetails,
      incomingHack,
      activeDebuffs: {
        jam: this.player.jamTimer,
        ramLock: this.player.ramLockTimer,
        servoLock: this.player.servoLockTimer,
      },
      dashReadyRatio:
        this.player.dashCooldown <= 0
          ? 1
          : 1 - this.player.dashCooldown / this.player.dashMaxCooldown,
    });
  }
}
