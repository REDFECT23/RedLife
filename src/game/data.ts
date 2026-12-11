import {
  AugmentDef,
  AugmentId,
  AugSlotId,
  DifficultyDef,
  DifficultyId,
  EnemyHackDef,
  EnemyHackType,
  EnemyImplantDef,
  EnemyImplantId,
  ImplantDef,
  ImplantId,
  KeyColorId,
  MeleeKillStyle,
  QuickhackDef,
  QuickhackId,
  WeaponDef,
  WeaponId,
  WolfBuildDef,
} from './types';

export const ROOM_W = 960;
export const ROOM_H = 560;
export const WALL_THICKNESS = 52;
export const TOTAL_SECTORS = 10;

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  REVOLVER: {
    id: 'REVOLVER',
    name: 'Револьвер «Клык»',
    damage: 32,
    fireRate: 3.6,
    pellets: 1,
    spread: 0.025,
    speed: 820,
    range: 1.08,
    color: '#F59E0B',
    recoilShake: 3.5,
  },
  SMG: {
    id: 'SMG',
    name: 'ПП «Стая-9»',
    damage: 14,
    fireRate: 10.2,
    pellets: 1,
    spread: 0.12,
    speed: 750,
    range: 0.9,
    color: '#38BDF8',
    recoilShake: 1.7,
  },
  SHOTGUN: {
    id: 'SHOTGUN',
    name: 'Обрез «Волкобой»',
    damage: 15,
    fireRate: 1.85,
    pellets: 6,
    spread: 0.31,
    speed: 720,
    range: 0.62,
    color: '#EF4444',
    recoilShake: 6.2,
  },
  PLASMA_RIFLE: {
    id: 'PLASMA_RIFLE',
    name: 'Плазмоган «Сверхновая»',
    damage: 24,
    fireRate: 5.6,
    pellets: 1,
    spread: 0.04,
    speed: 940,
    range: 1.15,
    color: '#22D3EE',
    recoilShake: 2.2,
  },
  RAILGUN: {
    id: 'RAILGUN',
    name: 'Импульсный рейлган «Громовержец»',
    damage: 90,
    fireRate: 1.3,
    pellets: 1,
    spread: 0.01,
    speed: 1400,
    range: 1.6,
    color: '#C084FC',
    recoilShake: 8.5,
  },
  BURST_RIFLE: {
    id: 'BURST_RIFLE',
    name: 'Штурмовая винтовка «Химера»',
    damage: 18,
    fireRate: 7.8,
    pellets: 1,
    spread: 0.065,
    speed: 880,
    range: 1.05,
    color: '#34D399',
    recoilShake: 2.4,
  },
  // --- Neon melee line: no bullets, every blade ends a guard its own way. ---
  NEON_KATANA: {
    id: 'NEON_KATANA',
    name: 'Неоновая катана «Кирия»',
    damage: 46,
    fireRate: 2.6,
    pellets: 1,
    spread: 0,
    speed: 0,
    range: 0,
    color: '#22D3EE',
    recoilShake: 4.2,
    melee: {
      reach: 98,
      arc: 2.1,
      killStyle: 'CUT',
      gimmick: 'Режет пули в дуге, а тело — на две половины света.',
    },
  },
  GRAVITY_MAUL: {
    id: 'GRAVITY_MAUL',
    name: 'Грави-молот «Сингулярность»',
    damage: 82,
    fireRate: 1.15,
    pellets: 1,
    spread: 0,
    speed: 0,
    range: 0,
    color: '#A855F7',
    recoilShake: 9.5,
    melee: {
      reach: 82,
      arc: 1.55,
      killStyle: 'CRUSH',
      gimmick: 'Схлопывает цель в точку: труп втягивает соседей в воронку.',
    },
  },
  PLASMA_SCYTHE: {
    id: 'PLASMA_SCYTHE',
    name: 'Плазменная коса «Жатва»',
    damage: 34,
    fireRate: 1.9,
    pellets: 1,
    spread: 0,
    speed: 0,
    range: 0,
    color: '#FB7185',
    recoilShake: 5.4,
    melee: {
      reach: 96,
      arc: 3.0,
      killStyle: 'HARVEST',
      gimmick: 'Широкий сноп жатвы: каждое убийство выжимает ХП и ОЗУ.',
    },
  },
  ARC_WHIP: {
    id: 'ARC_WHIP',
    name: 'Тесла-хлыст «Дуга»',
    damage: 28,
    fireRate: 2.35,
    pellets: 1,
    spread: 0,
    speed: 0,
    range: 0,
    color: '#38BDF8',
    recoilShake: 4.8,
    melee: {
      reach: 152,
      arc: 0.95,
      killStyle: 'CHAIN',
      gimmick: 'Цепляет искрой двух соседей, а убитый разряжается в толпу.',
    },
  },
  // --- Weapon quirks: every gun below owns its trick, no implant needed. ---
  PRISM_LANCE: {
    id: 'PRISM_LANCE',
    name: 'Призменное копьё «Луч»',
    damage: 26,
    fireRate: 2.2,
    pellets: 1,
    spread: 0.006,
    speed: 1500,
    range: 1.7,
    color: '#A5F3FC',
    recoilShake: 4.4,
    gimmick: 'Тонкий луч проходит сквозь всю линию — каждый гард получает полный урон.',
    traits: { piercing: true },
  },
  TESLA_COIL: {
    id: 'TESLA_COIL',
    name: 'Тесла-катушка «Дуга-9»',
    damage: 17,
    fireRate: 5.2,
    pellets: 1,
    spread: 0.07,
    speed: 760,
    range: 1.25,
    color: '#7DD3FC',
    recoilShake: 2.0,
    gimmick: 'Разряд скачет между тремя гардами подряд — рикошет без чипа.',
    traits: { bounces: 3 },
  },
  HELLFIRE_CANNON: {
    id: 'HELLFIRE_CANNON',
    name: 'Адский молот «Геенна»',
    damage: 44,
    fireRate: 1.05,
    pellets: 1,
    spread: 0.03,
    speed: 620,
    range: 1.4,
    color: '#F97316',
    recoilShake: 9,
    gimmick: 'Почти каждый снаряд детонирует и рвёт соседей осколками.',
    traits: { explosiveChance: 0.9 },
  },
  SPORE_SPITTER: {
    id: 'SPORE_SPITTER',
    name: 'Споромёт «Тлен»',
    damage: 11,
    fireRate: 4.4,
    pellets: 4,
    spread: 0.26,
    speed: 640,
    range: 0.75,
    color: '#84CC16',
    recoilShake: 3.2,
    gimmick: 'Каждый споро-заряд травит гарда — урон капает ещё пару секунд.',
    traits: { toxic: true },
  },
  SEEKER_HORNETS: {
    id: 'SEEKER_HORNETS',
    name: 'Рой «Шершень»',
    damage: 9,
    fireRate: 8.5,
    pellets: 2,
    spread: 0.4,
    speed: 520,
    range: 1.5,
    color: '#FBBF24',
    recoilShake: 1.4,
    gimmick: 'Осиный рой сам доворачивает к ближайшей цели — можно стрелять на бегу.',
    traits: { homing: true },
  },
  NEON_GLAIVE: {
    id: 'NEON_GLAIVE',
    name: 'Неоновый глеф «Эхо»',
    damage: 30,
    fireRate: 2.2,
    pellets: 1,
    spread: 0,
    speed: 0,
    range: 0,
    color: '#F0ABFC',
    recoilShake: 4.0,
    melee: {
      reach: 122,
      arc: 2.5,
      killStyle: 'ECHO',
      gimmick: 'Удар звучит дважды: лезвие и его эхо-копия добивают вполсилы.',
    },
  },
  VOIDFANG_GAUNTLET: {
    id: 'VOIDFANG_GAUNTLET',
    name: 'Кулак Пустоты «Стирание»',
    damage: 68,
    fireRate: 1.35,
    pellets: 1,
    spread: 0,
    speed: 0,
    range: 0,
    color: '#8B5CF6',
    recoilShake: 7.5,
    melee: {
      reach: 78,
      arc: 1.5,
      killStyle: 'VAPOR',
      gimmick: 'Стирает тело в ничто и мгновенно перезаряжает рывок.',
    },
  },
  // --- Scrap tier: cheap junk that still earns its slot. ---
  SCRAP_PISTOL: {
    id: 'SCRAP_PISTOL',
    name: 'Скрап-пистолет «Ржавь»',
    damage: 10,
    fireRate: 4.4,
    pellets: 1,
    spread: 0.09,
    speed: 760,
    range: 0.95,
    color: '#A8A29E',
    recoilShake: 1.5,
    gimmick: 'Копеечный ствол без свойств: кривой, слабый, зато всегда стреляет.',
  },
  JUNK_SHOTGUN: {
    id: 'JUNK_SHOTGUN',
    name: 'Обрез «Мусорщик»',
    damage: 8,
    fireRate: 1.7,
    pellets: 5,
    spread: 0.42,
    speed: 700,
    range: 0.5,
    color: '#78716C',
    recoilShake: 5.5,
    gimmick: 'Пять горстей мусора: в упор — стена свинца, дальше — конфетти.',
  },
  SPLIT_FANG: {
    id: 'SPLIT_FANG',
    name: 'Расколотый клык',
    damage: 12,
    fireRate: 3.0,
    pellets: 3,
    spread: 0.22,
    speed: 800,
    range: 0.95,
    color: '#FCD34D',
    recoilShake: 3.0,
    gimmick: 'Каждый осколок отскакивает от стены один раз — стреляй по углам.',
    traits: { bounces: 1 },
  },
  FROST_LANCE: {
    id: 'FROST_LANCE',
    name: 'Морозное копьё «Иней»',
    damage: 14,
    fireRate: 3.8,
    pellets: 1,
    spread: 0.015,
    speed: 1200,
    range: 1.2,
    color: '#67E8F9',
    recoilShake: 2.6,
    gimmick: 'Пробивает линию и морозит: каждый пробитый гард примерзает на месте.',
    traits: { cryo: true, piercing: true },
  },
  NANO_SWARM: {
    id: 'NANO_SWARM',
    name: 'Нано-рой «Чума»',
    damage: 7,
    fireRate: 6.0,
    pellets: 2,
    spread: 0.3,
    speed: 560,
    range: 1.35,
    color: '#84CC16',
    recoilShake: 1.2,
    gimmick: 'Рой сам находит цель и оставляет нанояд — урон капает после попадания.',
    traits: { homing: true, toxic: true },
  },
  GRAV_HARPOON: {
    id: 'GRAV_HARPOON',
    name: 'Грави-гарпун «Притяжение»',
    damage: 28,
    fireRate: 1.5,
    pellets: 1,
    spread: 0.01,
    speed: 1050,
    range: 1.35,
    color: '#A78BFA',
    recoilShake: 5.0,
    gimmick: 'Пробивает насквозь и возвращает ОЗУ кибердеки за каждое попадание.',
    traits: { piercing: true, ramOnHit: 0.35 },
  },
  GLASS_CANNON: {
    id: 'GLASS_CANNON',
    name: 'Стеклянная пушка «Осколок»',
    damage: 115,
    fireRate: 0.8,
    pellets: 1,
    spread: 0.02,
    speed: 1400,
    range: 1.5,
    color: '#F8FAFC',
    recoilShake: 11,
    gimmick: 'Чудовищный урон за один выстрел — и почти секунда на перезарядку.',
  },
  SEISMO_CANNON: {
    id: 'SEISMO_CANNON',
    name: 'Сейсмо-пушка «Разлом»',
    damage: 55,
    fireRate: 0.9,
    pellets: 1,
    spread: 0.03,
    speed: 660,
    range: 1.3,
    color: '#FB923C',
    recoilShake: 10,
    gimmick: 'Каждый снаряд взрывается и глушит гардов на месте.',
    traits: { explosiveChance: 1, slowOnHit: 0.55 },
  },
  SPARK_KNUCKLES: {
    id: 'SPARK_KNUCKLES',
    name: 'Кастет «Искра»',
    damage: 24,
    fireRate: 2.6,
    pellets: 1,
    spread: 0,
    speed: 0,
    range: 0,
    color: '#FDE047',
    recoilShake: 4.5,
    melee: {
      reach: 70,
      arc: 1.35,
      killStyle: 'PULSE',
      gimmick: 'Удар расходится волной: глушит всех вокруг и сбивает их выстрелы.',
    },
  },
  LEECH_BLADE: {
    id: 'LEECH_BLADE',
    name: 'Клинок «Пиявка»',
    damage: 22,
    fireRate: 2.1,
    pellets: 1,
    spread: 0,
    speed: 0,
    range: 0,
    color: '#F87171',
    recoilShake: 3.8,
    melee: {
      reach: 92,
      arc: 1.7,
      killStyle: 'LEECH',
      gimmick: 'Каждое попадание пьёт жизнь и ОЗУ из цели — лечись прямо в свалке.',
    },
  },
  // --- Flight-school line: each barrel moves its rounds differently. ---
  BOOMERANG_CUTTER: {
    id: 'BOOMERANG_CUTTER',
    name: 'Бумеранг «Возврат»',
    damage: 21,
    fireRate: 2.4,
    pellets: 1,
    spread: 0.02,
    speed: 900,
    range: 1.0,
    color: '#FDE047',
    recoilShake: 3.4,
    gimmick: 'Снаряд возвращается к Волку и режет всех на обратном пути — двумя проходами.',
    traits: { boomerang: true },
  },
  CLUSTER_MORTAR: {
    id: 'CLUSTER_MORTAR',
    name: 'Кластерный миномёт «Гроздь»',
    damage: 26,
    fireRate: 1.1,
    pellets: 1,
    spread: 0.03,
    speed: 620,
    range: 1.1,
    color: '#FB923C',
    recoilShake: 7.2,
    gimmick: 'Стреляет навесом за укрытие: при попадании рассыпается в 4 осколка.',
    traits: { lobbed: true, splitOnHit: 4, explosiveChance: 0.35 },
  },
  VOID_RICOCHET: {
    id: 'VOID_RICOCHET',
    name: 'Лазер «Бильярд»',
    damage: 15,
    fireRate: 3.2,
    pellets: 1,
    spread: 0.03,
    speed: 1000,
    range: 1.35,
    color: '#86EFAC',
    recoilShake: 2.6,
    gimmick: 'Пять отскоков от стен и укрытий — лазер сам находит углы.',
    traits: { bounces: 5 },
  },
  GRAV_LAUNCHER: {
    id: 'GRAV_LAUNCHER',
    name: 'Гравитон «Коллапс»',
    damage: 34,
    fireRate: 0.95,
    pellets: 1,
    spread: 0.02,
    speed: 700,
    range: 1.3,
    color: '#A78BFA',
    recoilShake: 8,
    gimmick: 'Воронка гравитации стягивает охрану в точку попадания и держит её кучкой.',
    traits: { lobbed: true, gravityOnHit: 150 },
  },
  PHASE_NEEDLE: {
    id: 'PHASE_NEEDLE',
    name: 'Фазовые иглы «Пустота»',
    damage: 9,
    fireRate: 9.5,
    pellets: 1,
    spread: 0.05,
    speed: 1800,
    range: 1.4,
    color: '#E879F9',
    recoilShake: 1.2,
    gimmick: 'Иглы проходят сквозь всю линию — чистый коридор урона без остановки.',
    traits: { piercing: true },
  },
  CHAIN_LIGHTNING: {
    id: 'CHAIN_LIGHTNING',
    name: 'Цепная молния «Вольт»',
    damage: 13,
    fireRate: 3.6,
    pellets: 1,
    spread: 0.02,
    speed: 1250,
    range: 1.5,
    color: '#7DD3FC',
    recoilShake: 3.2,
    gimmick: 'Молния прошивает трёх гардов подряд и бьёт каждого током.',
    traits: { piercing: true, bounces: 3, slowOnHit: 0.25 },
  },
  // --- Second flight-school wave: every barrel breaks the straight line. ---
  SNAKE_DRIVER: {
    id: 'SNAKE_DRIVER',
    name: 'Змеиный привод «Синус»',
    damage: 19,
    fireRate: 4.6,
    pellets: 1,
    spread: 0.03,
    speed: 880,
    range: 1.25,
    color: '#34D399',
    recoilShake: 2.6,
    gimmick: 'Снаряд идёт змейкой: волна обходит укрытие и достаёт за углом.',
    traits: { weave: 420, bounces: 1 },
  },
  HYPER_RAM: {
    id: 'HYPER_RAM',
    name: 'Разгон «Красная линия»',
    damage: 26,
    fireRate: 2.0,
    pellets: 1,
    spread: 0.01,
    speed: 260,
    range: 1.4,
    color: '#FB7185',
    recoilShake: 5.5,
    gimmick: 'Едва ползёт на старте и разгоняется до гиперзвука, прошивая линию.',
    traits: { accelerating: true, piercing: true },
  },
  ORBITAL_TESLA: {
    id: 'ORBITAL_TESLA',
    name: 'Орбитальная Тесла «Глория»',
    damage: 12,
    fireRate: 3.4,
    pellets: 1,
    spread: 0.02,
    speed: 1120,
    range: 1.5,
    color: '#A78BFA',
    recoilShake: 2.2,
    gimmick: 'Заряд плывёт по орбите, рикошетит четыре раза и глушит всех на пути.',
    traits: { bounces: 4, slowOnHit: 0.3, weave: 260 },
  },
  GRAV_SLINGSHOT: {
    id: 'GRAV_SLINGSHOT',
    name: 'Грави-праща «Орбита»',
    damage: 30,
    fireRate: 1.2,
    pellets: 1,
    spread: 0.04,
    speed: 640,
    range: 1.3,
    color: '#818CF8',
    recoilShake: 7.6,
    gimmick: 'Перебрасывает сгусток через укрытие: при падении стягивает охрану в воронку.',
    traits: { lobbed: true, gravityOnHit: 180, splitOnHit: 3 },
  },
  HEX_REPEATER: {
    id: 'HEX_REPEATER',
    name: 'Гекс-репитер «Ковка»',
    damage: 8,
    fireRate: 9.0,
    pellets: 3,
    spread: 0.28,
    speed: 900,
    range: 1.2,
    color: '#FACC15',
    recoilShake: 1.8,
    gimmick: 'Три гвоздя за выстрел, и каждый сам доворачивает к своей цели.',
    traits: { homing: true },
  },
  PHASE_BOOMERANG: {
    id: 'PHASE_BOOMERANG',
    name: 'Фазовый бумеранг «Возврат-2»',
    damage: 18,
    fireRate: 2.6,
    pellets: 1,
    spread: 0.01,
    speed: 780,
    range: 1.05,
    color: '#67E8F9',
    recoilShake: 3.2,
    gimmick: 'Прошивает цель насквозь, возвращается и замораживает всё на двух проходах.',
    traits: { boomerang: true, piercing: true, cryo: true },
  },
  // --- Third wave: the trigger itself behaves differently. ---
  RING_BLASTER: {
    id: 'RING_BLASTER',
    name: 'Разрядник «Ореол»',
    damage: 13,
    fireRate: 2.1,
    pellets: 12,
    spread: 0,
    speed: 640,
    range: 0.5,
    color: '#C4B5FD',
    recoilShake: 4.2,
    gimmick: 'Выстреливает кольцо разрядов во все стороны — встань в центр свалки.',
    traits: { radial: true, piercing: true },
  },
  SPIRAL_REPEATER: {
    id: 'SPIRAL_REPEATER',
    name: 'Спиральный репитер «Вьюга»',
    damage: 12,
    fireRate: 8.4,
    pellets: 2,
    spread: 0.015,
    speed: 880,
    range: 1.2,
    color: '#5EEAD4',
    recoilShake: 1.8,
    gimmick: 'Каждый выстрел поворачивает ствол: очередь выписывает спираль.',
    traits: { spiral: 0.42, bounces: 1 },
  },
  BURST_CARBINE: {
    id: 'BURST_CARBINE',
    name: 'Карабин «Триада»',
    damage: 15,
    fireRate: 3.1,
    pellets: 1,
    spread: 0.03,
    speed: 950,
    range: 1.15,
    color: '#FCA5A5',
    recoilShake: 2.0,
    gimmick: 'Одно нажатие — очередь из четырёх патронов, пока палец ещё не отпущен.',
    traits: { burst: 4, piercing: true },
  },
  NAIL_STORM: {
    id: 'NAIL_STORM',
    name: 'Гвоздемёт «Град»',
    damage: 9,
    fireRate: 7.6,
    pellets: 5,
    spread: 0.34,
    speed: 780,
    range: 0.85,
    color: '#FDE68A',
    recoilShake: 3.0,
    gimmick: 'Пять гвоздей, каждый идёт змейкой: узкий коридор простреливается целиком.',
    traits: { weave: 200, bounces: 1 },
  },
  HEAVY_BOLTER: {
    id: 'HEAVY_BOLTER',
    name: 'Болтер «Молот»',
    damage: 52,
    fireRate: 1.5,
    pellets: 1,
    spread: 0.02,
    speed: 840,
    range: 1.35,
    color: '#F97316',
    recoilShake: 8.6,
    gimmick: 'Тяжёлый болт прошивает линию и детонирует на каждом теле.',
    traits: { piercing: true, explosiveChance: 0.55, slowOnHit: 0.2 },
  },
  ION_TORPEDO: {
    id: 'ION_TORPEDO',
    name: 'Ионная торпеда «Прилив»',
    damage: 30,
    fireRate: 1.0,
    pellets: 1,
    spread: 0.01,
    speed: 430,
    range: 1.5,
    color: '#60A5FA',
    recoilShake: 5.2,
    gimmick: 'Медленная торпеда сама ищет цель и рассыпается осколками при подрыве.',
    traits: { homing: true, lobbed: true, splitOnHit: 3 },
  },
  // --- Fourth wave: the volley itself is the gimmick. ---
  FAN_ARRAY: {
    id: 'FAN_ARRAY',
    name: 'Веер «Трилистник»',
    damage: 21,
    fireRate: 3.4,
    pellets: 3,
    spread: 0.02,
    speed: 900,
    range: 1.05,
    color: '#FDBA74',
    recoilShake: 3.6,
    gimmick: 'Три луча расходятся ровным веером: один выстрел накрывает всю ширину коридора.',
    traits: { fan: 0.34 },
  },
  MIRROR_TWIN: {
    id: 'MIRROR_TWIN',
    name: 'Близнец «Эхо-2»',
    damage: 23,
    fireRate: 3.2,
    pellets: 1,
    spread: 0.02,
    speed: 940,
    range: 1.1,
    color: '#C4B5FD',
    recoilShake: 3.4,
    gimmick: 'Стреляет вперёд и одновременно зеркальной копией назад — не даёт зайти за спину.',
    traits: { mirror: true, bounces: 1 },
  },
  TRI_VOLLEY: {
    id: 'TRI_VOLLEY',
    name: 'Веерный залп «Триада-2»',
    damage: 11,
    fireRate: 2.7,
    pellets: 3,
    spread: 0.02,
    speed: 980,
    range: 1.15,
    color: '#FCA5A5',
    recoilShake: 2.4,
    gimmick: 'Очередь из трёх нажатий, и каждое раскрывается тройным веером — девять трасс.',
    traits: { burst: 3, fan: 0.2, piercing: true },
  },
  SEEKER_FAN: {
    id: 'SEEKER_FAN',
    name: 'Веерный рой «Осиное гнездо»',
    damage: 8,
    fireRate: 2.9,
    pellets: 5,
    spread: 0.06,
    speed: 560,
    range: 1.45,
    color: '#FDE047',
    recoilShake: 2.2,
    gimmick: 'Пять самонаводящихся осей вылетают веером и сходятся на ближайших целях.',
    traits: { fan: 0.5, homing: true },
  },
  GRAVITY_RING: {
    id: 'GRAVITY_RING',
    name: 'Кольцо «Коллапс-2»',
    damage: 15,
    fireRate: 1.6,
    pellets: 10,
    spread: 0,
    speed: 620,
    range: 0.6,
    color: '#A78BFA',
    recoilShake: 4.8,
    gimmick: 'Взрыв кольца гравитации вокруг Волка: всех рядом стягивает в воронку.',
    traits: { radial: true, gravityOnHit: 110, slowOnHit: 0.2 },
  },
};

export const KILL_STYLE_LABEL: Record<MeleeKillStyle, string> = {
  CUT: 'РАЗРЕЗ',
  CRUSH: 'СХЛОПЫВАНИЕ',
  HARVEST: 'ЖАТВА',
  CHAIN: 'РАЗРЯД',
  ECHO: 'ЭХО',
  VAPOR: 'СТИРАНИЕ',
  PULSE: 'ИМПУЛЬС',
  LEECH: 'ВЫТЯЖКА',
};

export interface WeaponChip {
  label: string;
  color: string;
}

/** Built-in quirks of a gun or blade, laid out as small badges. */
export const weaponTraitChips = (w: WeaponDef): WeaponChip[] => {
  const chips: WeaponChip[] = [];
  const t = w.traits;
  if (t) {
    if (t.piercing) chips.push({ label: 'ПРОБИВАЕТ', color: '#A5F3FC' });
    if (t.bounces) chips.push({ label: `РИКОШЕТ ×${t.bounces}`, color: '#7DD3FC' });
    if (t.homing) chips.push({ label: 'САМОНАВОДКА', color: '#FBBF24' });
    if (t.cryo) chips.push({ label: 'КРИО', color: '#67E8F9' });
    if (t.toxic) chips.push({ label: 'ТОКСИН', color: '#84CC16' });
    if (t.explosiveChance) {
      chips.push({
        label: `ВЗРЫВ ${Math.round(t.explosiveChance * 100)}%`,
        color: '#F97316',
      });
    }
    if (t.healOnHit) chips.push({ label: `ЛЕЧИТ +${t.healOnHit}`, color: '#F87171' });
    if (t.ramOnHit) chips.push({ label: `+${t.ramOnHit} ОЗУ`, color: '#34D399' });
    if (t.slowOnHit) chips.push({ label: `ГЛУШИТ ${t.slowOnHit}с`, color: '#60A5FA' });
    if (t.weave) chips.push({ label: 'ЗМЕЙКА', color: '#34D399' });
    if (t.accelerating) chips.push({ label: 'РАЗГОН', color: '#FB7185' });
    if (t.radial) chips.push({ label: 'КОЛЬЦО', color: '#C4B5FD' });
    if (t.spiral) chips.push({ label: 'СПИРАЛЬ', color: '#5EEAD4' });
    if (t.burst) chips.push({ label: `ОЧЕРЕДЬ ×${t.burst}`, color: '#FCA5A5' });
    if (t.fan) chips.push({ label: 'ВЕЕР', color: '#FDBA74' });
    if (t.mirror) chips.push({ label: 'ЗЕРКАЛО', color: '#C4B5FD' });
  }
  if (w.melee) chips.push({ label: KILL_STYLE_LABEL[w.melee.killStyle], color: w.color });
  return chips;
};

/** One line on how the gun kills, or '' for a plain starter barrel. */
export const weaponGimmick = (w: WeaponDef): string =>
  w.melee?.gimmick ?? w.gimmick ?? '';

export const WEAPON_POOL = Object.keys(WEAPONS) as WeaponId[];

/**
 * Drop weight per gun: a starter revolver shows up ten times as often as a
 * glass cannon, so a lucky crate feels lucky and a scrap pistol feels like loot.
 */
export const WEAPON_DROP_WEIGHTS: Record<WeaponId, number> = {
  REVOLVER: 34,
  SMG: 30,
  SHOTGUN: 26,
  BURST_RIFLE: 20,
  PLASMA_RIFLE: 18,
  SPORE_SPITTER: 16,
  NEON_KATANA: 14,
  TESLA_COIL: 12,
  ARC_WHIP: 10,
  SEEKER_HORNETS: 9,
  PLASMA_SCYTHE: 8,
  NEON_GLAIVE: 7,
  HELLFIRE_CANNON: 6,
  RAILGUN: 5,
  GRAVITY_MAUL: 5,
  PRISM_LANCE: 4,
  VOIDFANG_GAUNTLET: 3,
  // Weak scrap tier: common, so a bad roll is never a dead run.
  SCRAP_PISTOL: 36,
  JUNK_SHOTGUN: 28,
  SPLIT_FANG: 20,
  FROST_LANCE: 13,
  SPARK_KNUCKLES: 12,
  NANO_SWARM: 10,
  LEECH_BLADE: 9,
  GRAV_HARPOON: 7,
  SEISMO_CANNON: 4,
  GLASS_CANNON: 3,
  // Flight-school tier: novel behaviour, mid weight so they show up.
  VOID_RICOCHET: 8,
  BOOMERANG_CUTTER: 7,
  PHASE_NEEDLE: 7,
  CHAIN_LIGHTNING: 6,
  CLUSTER_MORTAR: 5,
  GRAV_LAUNCHER: 4,
  // Second flight-school wave: rare, so seeing one is an event.
  SNAKE_DRIVER: 5,
  HYPER_RAM: 4,
  ORBITAL_TESLA: 4,
  GRAV_SLINGSHOT: 4,
  HEX_REPEATER: 5,
  PHASE_BOOMERANG: 4,
  // Third wave: pattern guns, mid rarity.
  RING_BLASTER: 6,
  SPIRAL_REPEATER: 6,
  BURST_CARBINE: 7,
  NAIL_STORM: 6,
  HEAVY_BOLTER: 4,
  ION_TORPEDO: 4,
  // Fourth wave: pattern volleys.
  FAN_ARRAY: 6,
  MIRROR_TWIN: 5,
  TRI_VOLLEY: 5,
  SEEKER_FAN: 5,
  GRAVITY_RING: 4,
};

/** Share of all weapon drops a single gun owns, 0..1. */
export const weaponDropChance = (id: WeaponId, pool: WeaponId[] = WEAPON_POOL): number => {
  const total = pool.reduce((sum, w) => sum + (WEAPON_DROP_WEIGHTS[w] ?? 1), 0);
  if (total <= 0) return 0;
  return (WEAPON_DROP_WEIGHTS[id] ?? 1) / total;
};

/** Weighted roll over the given guns; null only when the pool is empty. */
export const pickWeightedWeapon = (pool: WeaponId[]): WeaponId | null => {
  const candidates = pool.filter((id) => Boolean(WEAPONS[id]));
  if (candidates.length === 0) return null;
  const total = candidates.reduce((sum, id) => sum + (WEAPON_DROP_WEIGHTS[id] ?? 1), 0);
  let roll = Math.random() * total;
  for (const id of candidates) {
    roll -= WEAPON_DROP_WEIGHTS[id] ?? 1;
    if (roll <= 0) return id;
  }
  return candidates[candidates.length - 1];
};

export const DIFFICULTIES: Record<DifficultyId, DifficultyDef> = {
  RECRUIT: {
    id: 'RECRUIT',
    name: 'Новобранец',
    subtitle: '+1 сердце, 1 ключ-карта на старте, охрана с 75% ХП.',
    enemyHpMult: 0.75,
    enemyFireRateMult: 0.85,
    enemySpeedMult: 0.92,
    enemyImplantBonusChance: -0.1,
    eliteExtraCount: 0,
    playerBonusMaxHp: 2,
    startingKeys: 1,
    credDropMult: 1.0,
    color: '#34D399',
  },
  STALKER: {
    id: 'STALKER',
    name: 'Волк-одиночка',
    subtitle: 'Средняя сложность: охрана живучее и злее с каждым этажом.',
    enemyHpMult: 1.16,
    enemyFireRateMult: 1.1,
    enemySpeedMult: 1.05,
    enemyImplantBonusChance: 0.2,
    eliteExtraCount: 1,
    playerBonusMaxHp: 0,
    startingKeys: 1,
    credDropMult: 1.15,
    color: '#F59E0B',
  },
  APEX: {
    id: 'APEX',
    name: 'Высший хищник',
    subtitle: 'Враги на 45% живучее, стреляют чаще, больше элиты и хроно-охранников.',
    enemyHpMult: 1.45,
    enemyFireRateMult: 1.28,
    enemySpeedMult: 1.14,
    enemyImplantBonusChance: 0.32,
    eliteExtraCount: 2,
    playerBonusMaxHp: 0,
    startingKeys: 0,
    credDropMult: 1.35,
    color: '#FB7185',
  },
  NIGHTMARE: {
    id: 'NIGHTMARE',
    name: 'Кибер-Кошмар',
    subtitle: 'Максимум адреналина: +80% ХП врагов, орды с имплантами, 2x кредиты.',
    enemyHpMult: 1.8,
    enemyFireRateMult: 1.45,
    enemySpeedMult: 1.22,
    enemyImplantBonusChance: 0.48,
    eliteExtraCount: 3,
    playerBonusMaxHp: 0,
    startingKeys: 0,
    credDropMult: 1.75,
    color: '#C084FC',
  },
};

export const DIFFICULTY_LIST: DifficultyDef[] = [
  DIFFICULTIES.RECRUIT,
  DIFFICULTIES.STALKER,
  DIFFICULTIES.APEX,
  DIFFICULTIES.NIGHTMARE,
];

export const IMPLANTS: Record<ImplantId, ImplantDef> = {
  falcon_optics: {
    id: 'falcon_optics',
    name: 'Оптика «Сокол-7»',
    slotLabel: 'Глазной имплант',
    description: 'Пули плавно наводятся на полицейских. +15% к урону.',
    color: '#F59E0B',
    rarity: 'Легендарный',
  },
  ricochet_chip: {
    id: 'ricochet_chip',
    name: 'Чип рикошета',
    slotLabel: 'Сопроцессор',
    description: 'Пули отскакивают от стен и колонн до 2 раз.',
    color: '#38BDF8',
    rarity: 'Обычный',
  },
  cryo_core: {
    id: 'cryo_core',
    name: 'Крио-ядро «Зима»',
    slotLabel: 'Модуль ствола',
    description: 'Ледяные выстрелы замораживают и замедляют врагов на 50%.',
    color: '#67E8F9',
    rarity: 'Редкий',
  },
  rail_accelerator: {
    id: 'rail_accelerator',
    name: 'Рельсовый ускоритель',
    slotLabel: 'Ствольная накладка',
    description: 'Выстрелы пробивают полицейские щиты и врагов насквозь.',
    color: '#A78BFA',
    rarity: 'Прототип',
  },
  twin_trigger: {
    id: 'twin_trigger',
    name: 'Сдвоенный спуск',
    slotLabel: 'Кисть-сервопривод',
    description: 'Каждый выстрел выпускает дополнительный параллельный снаряд.',
    color: '#FB923C',
    rarity: 'Прототип',
  },
  berserk_heart: {
    id: 'berserk_heart',
    name: 'Сердце берсерка',
    slotLabel: 'Кардио-усилитель',
    description: 'Недостающее здоровье резко повышает урон и темп стрельбы.',
    color: '#EF4444',
    rarity: 'Редкий',
  },
  puppy_drone: {
    id: 'puppy_drone',
    name: 'Дрон-спутник «Щенок»',
    slotLabel: 'Орбитальный модуль',
    description: 'Автономный дрон перехватывает вражеские пули и бьёт лазером.',
    color: '#34D399',
    rarity: 'Прототип',
  },
  explosive_casings: {
    id: 'explosive_casings',
    name: 'Разрывные гильзы',
    slotLabel: 'Боепитание',
    description: '30% шанс детонации пули с осколками при попадании.',
    color: '#F97316',
    rarity: 'Редкий',
  },
  chrono_heatsink: {
    id: 'chrono_heatsink',
    name: 'Радиатор Хроно-Спирали',
    slotLabel: 'Позвоночник',
    description: 'Замедление времени расходует на 35% меньше энергии, а восстанавливается она на 35% быстрее.',
    color: '#22D3EE',
    rarity: 'Редкий',
  },
  chrono_capacitor: {
    id: 'chrono_capacitor',
    name: 'Хроно-конденсатор',
    slotLabel: 'Хроно-буфер',
    description: '+40 к запасу Хроно и +50% к скорости восстановления энергии Спирали.',
    color: '#2DD4BF',
    rarity: 'Редкий',
  },
  chrono_overdrive: {
    id: 'chrono_overdrive',
    name: 'Спиральный разгон',
    slotLabel: 'Хроно-ядро',
    description: 'Хроно-Спираль замедляет мир на 14% сильнее, а Волк в ней двигается на 18% быстрее.',
    color: '#0EA5E9',
    rarity: 'Прототип',
  },
  vampiric_nanites: {
    id: 'vampiric_nanites',
    name: 'Вампир-наниты',
    slotLabel: 'Кровоток',
    description: 'Каждые 5 нейтрализованных врагов лечат половину сердца.',
    color: '#FB7185',
    rarity: 'Обычный',
  },
  titanium_ribs: {
    id: 'titanium_ribs',
    name: 'Титановые рёбра',
    slotLabel: 'Подкожная броня',
    description: '+2 бронепластины сразу и +12% к скорости бега.',
    color: '#94A3B8',
    rarity: 'Обычный',
  },
  mag_collector: {
    id: 'mag_collector',
    name: 'Магнитный сборщик',
    slotLabel: 'Поясная катушка',
    description: 'Притягивает трофеи через всю комнату и даёт +2 макс. ОЗУ.',
    color: '#60A5FA',
    rarity: 'Обычный',
  },
  overclock_deck: {
    id: 'overclock_deck',
    name: 'Разгон кибердеки',
    slotLabel: 'Нейро-шина',
    description: '+4 макс. ОЗУ и на 45% быстрее восстановление памяти.',
    color: '#2DD4BF',
    rarity: 'Редкий',
  },
  shock_claws: {
    id: 'shock_claws',
    name: 'Электро-когти',
    slotLabel: 'Лапы',
    description: 'Рывок оставляет дугу тока, оглушающую и бьющую врагов рядом.',
    color: '#38BDF8',
    rarity: 'Обычный',
  },
  sandevistan_mk2: {
    id: 'sandevistan_mk2',
    name: 'Сандевистан Мк.II',
    slotLabel: 'Хроно-ускоритель',
    description: 'Хроно-Спираль тормозит мир ещё на 18% сильнее, а урон Волка в ней выше на 25%.',
    color: '#06B6D4',
    rarity: 'Прототип',
  },
  reactive_armor: {
    id: 'reactive_armor',
    name: 'Реактивная броня',
    slotLabel: 'Пластины корпуса',
    description: 'При получении урона взрывная волна стирает пули и бьёт врагов вокруг.',
    color: '#F43F5E',
    rarity: 'Редкий',
  },
  plasma_bayonet: {
    id: 'plasma_bayonet',
    name: 'Плазменные когти',
    slotLabel: 'Боевой протез',
    description: 'Рывок сквозь охрану наносит 40 урона и перезаряжает Хроно на 10%.',
    color: '#FB7185',
    rarity: 'Обычный',
  },
  neural_feedback: {
    id: 'neural_feedback',
    name: 'Нейро-отдача',
    slotLabel: 'Мозговой шунт',
    description: 'Каждый скрипт кибердеки даёт +15% Хроно и ускоряет стрельбу на 4 сек.',
    color: '#A855F7',
    rarity: 'Редкий',
  },
  split_chamber: {
    id: 'split_chamber',
    name: 'Расщепитель ствола',
    slotLabel: 'Казённик',
    description: 'Каждый 3-й выстрел выпускает веер из 3 усиленных снарядов.',
    color: '#FBBF24',
    rarity: 'Прототип',
  },
  bio_capacitor: {
    id: 'bio_capacitor',
    name: 'Био-конденсатор',
    slotLabel: 'Железы',
    description: '+1 целое сердце к максимуму здоровья, лечение и быстрее откат рывка.',
    color: '#22C55E',
    rarity: 'Редкий',
  },
  emp_shielding: {
    id: 'emp_shielding',
    name: 'Анти-хроно экран',
    slotLabel: 'Экранирование',
    description: 'Иммунитет к вражескому замедлению времени, крио и вдвое слабее вражеские взломы. +1 броня.',
    color: '#818CF8',
    rarity: 'Редкий',
  },
  toxic_fangs: {
    id: 'toxic_fangs',
    name: 'Кислотные клыки',
    slotLabel: 'Магазин',
    description: 'Пули заражают врагов разъедающим нано-ядом на 3.5 сек.',
    color: '#84CC16',
    rarity: 'Обычный',
  },
  bounty_scanner: {
    id: 'bounty_scanner',
    name: 'Сканер наград',
    slotLabel: 'Визор',
    description: '+50% шанс выпадения кредитов и батарей Хроно с охранников.',
    color: '#FACC15',
    rarity: 'Обычный',
  },
  auto_loader: {
    id: 'auto_loader',
    name: 'Турбо-досылатель',
    slotLabel: 'Привод затвора',
    description: '+25% к скорострельности и +15% к скорости полёта пуль.',
    color: '#E879F9',
    rarity: 'Редкий',
  },
};

export const IMPLANT_POOL: ImplantId[] = Object.keys(IMPLANTS) as ImplantId[];

/** How often each rarity shows up when a floor rolls an implant. */
export const IMPLANT_RARITY_WEIGHT: Record<ImplantDef['rarity'], number> = {
  'Обычный': 10,
  'Редкий': 4,
  'Прототип': 1.1,
  'Легендарный': 0.12,
};

/**
 * Weighted implant roll: commons are the bread and butter, prototypes are a
 * find, and the Falcon-7 optics are the kind of thing a run remembers.
 */
export function pickWeightedImplant(pool: ImplantId[]): ImplantId | null {
  const candidates = pool.filter((id) => Boolean(IMPLANTS[id]));
  if (candidates.length === 0) return null;
  let total = 0;
  const weights = candidates.map((id) => {
    const w = IMPLANT_RARITY_WEIGHT[IMPLANTS[id].rarity] ?? 1;
    total += w;
    return w;
  });
  let roll = Math.random() * total;
  for (let i = 0; i < candidates.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return candidates[i];
  }
  return candidates[candidates.length - 1];
}

/**
 * Every implant bolts something onto Wolf's nervous system, so every implant
 * eats into the body's load budget. Prototypes are the heaviest.
 */
export const IMPLANT_STRAIN: Partial<Record<ImplantId, number>> = {
  falcon_optics: 1,
  ricochet_chip: 1,
  cryo_core: 1,
  rail_accelerator: 2,
  twin_trigger: 2,
  berserk_heart: 1,
  puppy_drone: 2,
  explosive_casings: 1,
  chrono_heatsink: 1,
  chrono_capacitor: 1,
  chrono_overdrive: 2,
  vampiric_nanites: 1,
  titanium_ribs: 1,
  mag_collector: 1,
  overclock_deck: 1,
  shock_claws: 1,
  sandevistan_mk2: 2,
  reactive_armor: 1,
  plasma_bayonet: 1,
  neural_feedback: 1,
  split_chamber: 2,
  bio_capacitor: 1,
  emp_shielding: 1,
  toxic_fangs: 1,
  bounty_scanner: 1,
  auto_loader: 1,
};

export function getImplantStrain(id: ImplantId): number {
  return IMPLANT_STRAIN[id] ?? 1;
}

/**
 * Augmentations: one per body slot, each a loud trade-off. The body only takes
 * this much strain before it starts fighting back (cyberpsychosis).
 */
export const AUG_BASE_CAPACITY = 12;

export const AUG_SLOT_ORDER: AugSlotId[] = ['EYES', 'JAW', 'PAWS', 'TAIL', 'SPINE'];

export const AUG_SLOT_LABELS: Record<AugSlotId, string> = {
  EYES: 'Глаза',
  JAW: 'Челюсть',
  PAWS: 'Лапы',
  TAIL: 'Хвост',
  SPINE: 'Позвоночник',
};

export const AUGMENTS: Record<AugmentId, AugmentDef> = {
  hawk_eyes: {
    id: 'hawk_eyes',
    name: 'Сенсор «Ястреб»',
    slot: 'EYES',
    slotLabel: 'Глаза',
    bonus: '+18% урона',
    drawback: '−10% скорострельности',
    color: '#F59E0B',
    strain: 1,
    rarity: 'Редкий',
    mods: { damageMult: 1.18, fireRateMult: 0.9 },
  },
  threat_lens: {
    id: 'threat_lens',
    name: 'Линза угроз',
    slot: 'EYES',
    slotLabel: 'Глаза',
    bonus: '+25% восстановления Хроно',
    drawback: '+8% получаемого урона',
    color: '#22D3EE',
    strain: 1,
    rarity: 'Обычный',
    mods: { chronoRegenMult: 1.25, damageTakenMult: 1.08 },
  },
  steel_jaw: {
    id: 'steel_jaw',
    name: 'Стальная челюсть',
    slot: 'JAW',
    slotLabel: 'Челюсть',
    bonus: '+12% урона',
    drawback: '−8% скорости бега',
    color: '#94A3B8',
    strain: 1,
    rarity: 'Обычный',
    mods: { damageMult: 1.12, moveMult: 0.92 },
  },
  venom_jaw: {
    id: 'venom_jaw',
    name: 'Ядовитая челюсть',
    slot: 'JAW',
    slotLabel: 'Челюсть',
    bonus: '+1 ХП за убийство',
    drawback: '+8% получаемого урона',
    color: '#84CC16',
    strain: 2,
    rarity: 'Редкий',
    mods: { healOnKill: 1, damageTakenMult: 1.08 },
  },
  raptor_claws: {
    id: 'raptor_claws',
    name: 'Когти раптора',
    slot: 'PAWS',
    slotLabel: 'Лапы',
    bonus: '+12% скорострельности',
    drawback: '+10% получаемого урона',
    color: '#FB7185',
    strain: 1,
    rarity: 'Обычный',
    mods: { fireRateMult: 1.12, damageTakenMult: 1.1 },
  },
  mag_paws: {
    id: 'mag_paws',
    name: 'Магнитные лапы',
    slot: 'PAWS',
    slotLabel: 'Лапы',
    bonus: '+10% скорости бега',
    drawback: '−8% урона',
    color: '#A78BFA',
    strain: 1,
    rarity: 'Обычный',
    mods: { moveMult: 1.1, damageMult: 0.92 },
  },
  counterweight_tail: {
    id: 'counterweight_tail',
    name: 'Хвост-противовес',
    slot: 'TAIL',
    slotLabel: 'Хвост',
    bonus: '+8% скорости · рывок −20% КД',
    drawback: '−6% урона',
    color: '#38BDF8',
    strain: 1,
    rarity: 'Обычный',
    mods: { moveMult: 1.08, dashCooldownMult: 0.8, damageMult: 0.94 },
  },
  arc_tail: {
    id: 'arc_tail',
    name: 'Дуговой хвост',
    slot: 'TAIL',
    slotLabel: 'Хвост',
    bonus: '+60% урона по узлам Сети',
    drawback: '+6% получаемого урона',
    color: '#FBBF24',
    strain: 2,
    rarity: 'Редкий',
    mods: { nodeDamageMult: 1.6, damageTakenMult: 1.06 },
  },
  servo_spine: {
    id: 'servo_spine',
    name: 'Серво-позвоночник',
    slot: 'SPINE',
    slotLabel: 'Позвоночник',
    bonus: '+15% скорости бега',
    drawback: '+12% получаемого урона',
    color: '#F97316',
    strain: 2,
    rarity: 'Редкий',
    mods: { moveMult: 1.15, damageTakenMult: 1.12 },
  },
  reactor_spine: {
    id: 'reactor_spine',
    name: 'Реакторный позвоночник',
    slot: 'SPINE',
    slotLabel: 'Позвоночник',
    bonus: '+15% урона',
    drawback: '−12% скорострельности',
    color: '#EF4444',
    strain: 2,
    rarity: 'Прототип',
    mods: { damageMult: 1.15, fireRateMult: 0.88 },
  },
};

export const AUGMENT_POOL: AugmentId[] = Object.keys(AUGMENTS) as AugmentId[];

export function pickRandomAugment(owned: Partial<Record<AugSlotId, AugmentId>>): AugmentId {
  const slots: AugSlotId[] = ['EYES', 'JAW', 'PAWS', 'TAIL', 'SPINE'];
  const emptySlots = slots.filter((s) => !owned[s]);
  if (emptySlots.length > 0) {
    const slot = emptySlots[Math.floor(Math.random() * emptySlots.length)];
    const pool = AUGMENT_POOL.filter((id) => AUGMENTS[id].slot === slot);
    return pool[Math.floor(Math.random() * pool.length)];
  }
  return AUGMENT_POOL[Math.floor(Math.random() * AUGMENT_POOL.length)];
}

export const ENEMY_IMPLANTS: Record<EnemyImplantId, EnemyImplantDef> = {
  enemy_chrono_25: {
    id: 'enemy_chrono_25',
    name: 'Хроно-чип Mk.I (25%)',
    shortLabel: 'ХРОНО 25%',
    description: 'Создаёт поле замедления на 25% вокруг охранника и ускоряет его на 35%.',
    color: '#38BDF8',
    slowPercent: 0.25,
    auraRadius: 165,
  },
  enemy_chrono_45: {
    id: 'enemy_chrono_45',
    name: 'Хроно-Спираль Mk.II (45%)',
    shortLabel: 'ХРОНО 45%',
    description: 'Среднее поле замедления (45%): режет скорость Волка и темп стрельбы.',
    color: '#818CF8',
    slowPercent: 0.45,
    auraRadius: 195,
  },
  enemy_chrono_65: {
    id: 'enemy_chrono_65',
    name: 'Прототип Сандевистан (65%)',
    shortLabel: 'ХРОНО 65%',
    description: 'Экстремальное замедление Волка на 65%. Перебивается вашей «Хроно-Спиралью» (Q).',
    color: '#C084FC',
    slowPercent: 0.65,
    auraRadius: 230,
  },
  enemy_ricochet: {
    id: 'enemy_ricochet',
    name: 'Чип рикошета',
    shortLabel: 'РИКОШЕТ',
    description: 'Пули охранника 1 раз отскакивают от стен и укрытий.',
    color: '#60A5FA',
  },
  enemy_blink: {
    id: 'enemy_blink',
    name: 'Блинк-сервопривод',
    shortLabel: 'БЛИНК',
    description: 'При попадании пули боец мгновенно телепортируется в сторону.',
    color: '#2DD4BF',
  },
  enemy_nanoregen: {
    id: 'enemy_nanoregen',
    name: 'Нано-регенерация',
    shortLabel: 'РЕГЕН',
    description: 'Постоянно восстанавливает здоровье охранника (отключается шоком и ядом).',
    color: '#34D399',
  },
  enemy_energy_barrier: {
    id: 'enemy_energy_barrier',
    name: 'Плазменный барьер',
    shortLabel: 'БАРЬЕР',
    description: 'Поглощает урон энергощитом, который перезаряжается вне обстрела.',
    color: '#22D3EE',
  },
  enemy_cryo_rounds: {
    id: 'enemy_cryo_rounds',
    name: 'Крио-патроны',
    shortLabel: 'КРИО',
    description: 'Попадания временно охлаждают и замедляют движения Волка.',
    color: '#67E8F9',
  },
  enemy_berserk: {
    id: 'enemy_berserk',
    name: 'Адреналин-насос',
    shortLabel: 'ЯРОСТЬ',
    description: 'При падении здоровья ниже 50% боец резко ускоряется и чаще стреляет.',
    color: '#FB7185',
  },
  enemy_explosive: {
    id: 'enemy_explosive',
    name: 'Разрывные капсулы',
    shortLabel: 'ВЗРЫВ',
    description: 'После гибели оставляет заряд с задержкой детонации.',
    color: '#F97316',
  },
  enemy_dash_surge: {
    id: 'enemy_dash_surge',
    name: 'Реактивный ускоритель',
    shortLabel: 'РЫВОК',
    description: 'Охранник регулярно совершает резкие боевые рывки с фантомным следом.',
    color: '#38BDF8',
  },
  enemy_twin_barrels: {
    id: 'enemy_twin_barrels',
    name: 'Сдвоенный затвор',
    shortLabel: 'ДУБЛЬ',
    description: 'Каждая атака бойца выпускает параллельный парный залп пуль.',
    color: '#FACC15',
  },
  enemy_shock_pulse: {
    id: 'enemy_shock_pulse',
    name: 'Шоковый эмиттер',
    shortLabel: 'ШОК-КОЛЬЦО',
    description: 'Периодически заряжает и выпускает электрическую волну радиусом 105px.',
    color: '#06B6D4',
  },
  enemy_reactive_cloak: {
    id: 'enemy_reactive_cloak',
    name: 'Оптический камуфляж',
    shortLabel: 'СТЕЛС',
    description: 'Многократно уходит в невидимость, сбивая наводку и обходя с фланга.',
    color: '#A78BFA',
  },
  enemy_smart_aim: {
    id: 'enemy_smart_aim',
    name: 'Смарт-линза прицела',
    shortLabel: 'САМОНАВОД',
    description: 'Выстрелы противника плавно доворачиваются в сторону Волка.',
    color: '#F43F5E',
  },
  enemy_ram_jammer: {
    id: 'enemy_ram_jammer',
    name: 'Глушитель кибердеки',
    shortLabel: 'БЛОК ОЗУ',
    description: 'В радиусе 210px режет восстановление ОЗУ Волка на 40%.',
    color: '#EC4899',
  },
};

export const ENEMY_HACK_DEFS: Record<EnemyHackType, EnemyHackDef> = {
  OPTIC_JAM: {
    id: 'OPTIC_JAM',
    name: 'Сбой оптики Волка',
    shortLabel: 'СБОЙ ОПТИКИ',
    description: 'Глушит прицельный сенсор на 2.8 сек и снижает скорострельность на 30%.',
    color: '#F59E0B',
  },
  RAM_LOCK: {
    id: 'RAM_LOCK',
    name: 'Перегрузка кибердеки',
    shortLabel: 'ПЕРЕГРУЗКА ОЗУ',
    description: 'Сжигает 2 единицы ОЗУ и на 3 сек замедляет восстановление кибердеки.',
    color: '#38BDF8',
  },
  SERVO_SLOW: {
    id: 'SERVO_SLOW',
    name: 'Блокировка сервоприводов',
    shortLabel: 'БЛОК НОГ',
    description: 'Тормозит скорость передвижения Волка на 35% на 2.6 сек.',
    color: '#FB7185',
  },
  CHRONO_SIPHON: {
    id: 'CHRONO_SIPHON',
    name: 'Утечка Хроно-Спирали',
    shortLabel: 'СЛИВ ХРОНО',
    description: 'Откачивает 22% заряда Хроно-энергии и сбивает активное замедление.',
    color: '#C084FC',
  },
};

export const QUICKHACKS: Record<QuickhackId, QuickhackDef> = {
  optic_reboot: {
    id: 'optic_reboot',
    name: 'Сбой оптики',
    ramCost: 2,
    cooldown: 5,
    range: 460,
    aoeRadius: 115,
    color: '#F59E0B',
    description: 'Ослепляет всех полицейских в зоне курсора на 4.5 сек и срывает вражеские взломы.',
    targetType: 'AOE',
  },
  short_circuit: {
    id: 'short_circuit',
    name: 'Короткое замыкание',
    ramCost: 3,
    cooldown: 4.5,
    range: 480,
    aoeRadius: 135,
    color: '#38BDF8',
    description: 'Цепной электрошок до 3 целей. Срывает щиты, взломы и бьёт x2 по дронам.',
    targetType: 'SINGLE_ENEMY',
  },
  cyberpsychosis: {
    id: 'cyberpsychosis',
    name: 'Киберпсихоз',
    ramCost: 4,
    cooldown: 9,
    range: 440,
    aoeRadius: 65,
    color: '#EF4444',
    description: 'Взламывает полицейского — он 9 сек. стреляет по своим напарникам.',
    targetType: 'SINGLE_ENEMY',
  },
  detonate_grenade: {
    id: 'detonate_grenade',
    name: 'Подрыв пояса',
    ramCost: 3,
    cooldown: 6.5,
    range: 450,
    aoeRadius: 110,
    color: '#FB923C',
    description: 'Вызывает мгновенный взрыв боекомплекта у цели и вокруг неё.',
    targetType: 'SINGLE_ENEMY',
  },
  emp_pulse: {
    id: 'emp_pulse',
    name: 'ЭМИ-волна',
    ramCost: 3,
    cooldown: 6,
    range: 0,
    aoeRadius: 210,
    color: '#22D3EE',
    description: 'Стирает все вражеские пули вокруг Волка, сбивает импланты и прерывает взломы.',
    targetType: 'SELF',
  },
  ram_siphon: {
    id: 'ram_siphon',
    name: 'Сифон ОЗУ',
    ramCost: 2,
    cooldown: 5,
    range: 460,
    aoeRadius: 125,
    color: '#34D399',
    description: 'Помечает врагов: их убийство возвращает ОЗУ и заряд Хроно-Спирали.',
    targetType: 'AOE',
  },
  neural_overclock: {
    id: 'neural_overclock',
    name: 'Нейро-разгон',
    ramCost: 3,
    cooldown: 11,
    range: 0,
    aoeRadius: 0,
    color: '#E879F9',
    description: 'На 7 сек: +45% к скорострельности, +20% к скорости бега и рывка. Цель не нужна.',
    targetType: 'SELF',
  },
  swarm_protocol: {
    id: 'swarm_protocol',
    name: 'Рой-протокол',
    ramCost: 4,
    cooldown: 8,
    range: 520,
    aoeRadius: 170,
    color: '#FB7185',
    description: 'Запускает 5 самонаводящихся мини-ракет по охране в зоне — каждая бьёт на 48.',
    targetType: 'AOE',
  },
  system_crash: {
    id: 'system_crash',
    name: 'Крах системы',
    ramCost: 4,
    cooldown: 9,
    range: 480,
    aoeRadius: 55,
    color: '#EF4444',
    description: 'Сжигает импланты цели на 3 сек и наносит 120 урона. Враг с ХП ниже 25% уничтожается (кроме боссов).',
    targetType: 'SINGLE_ENEMY',
  },
  mirror_field: {
    id: 'mirror_field',
    name: 'Зеркальное поле',
    ramCost: 3,
    cooldown: 12,
    range: 0,
    aoeRadius: 190,
    color: '#22D3EE',
    description: '5 сек отражает вражеские пули в сторону охраны — они становятся вашими снарядами.',
    targetType: 'SELF',
  },
  gravity_well: {
    id: 'gravity_well',
    name: 'Гравитационная воронка',
    ramCost: 4,
    cooldown: 9,
    range: 470,
    aoeRadius: 230,
    color: '#A78BFA',
    description: 'Стягивает охрану в точку и парализует её на 1.4 сек. Отличный сетап под дробовик.',
    targetType: 'AOE',
  },
  cryo_storm: {
    id: 'cryo_storm',
    name: 'Крио-шторм',
    ramCost: 3,
    cooldown: 6.5,
    range: 470,
    aoeRadius: 155,
    color: '#67E8F9',
    description: 'Замораживает охрану в зоне на 2.4 сек и бьёт на 44. По уже замёрзшим — двойной урон.',
    targetType: 'AOE',
  },
  neural_bleed: {
    id: 'neural_bleed',
    name: 'Нейро-кровотечение',
    ramCost: 3,
    cooldown: 8,
    range: 460,
    aoeRadius: 150,
    color: '#84CC16',
    description: 'Пускает нано-яд по нейросети: 10 сек разъедающего урона и метка, возвращающая ОЗУ за убийство.',
    targetType: 'AOE',
  },
  ghost_step: {
    id: 'ghost_step',
    name: 'Призрачный шаг',
    ramCost: 3,
    cooldown: 7.5,
    range: 430,
    aoeRadius: 100,
    color: '#C084FC',
    description: 'Мгновенно переносит Волка к курсору и оставляет ЭМИ-хлопок на месте выхода. 0.7 сек неуязвимости.',
    targetType: 'AOE',
  },
  blackwall_breach: {
    id: 'blackwall_breach',
    name: 'Взлом Чёрной стены',
    ramCost: 5,
    cooldown: 11,
    range: 500,
    aoeRadius: 65,
    color: '#F43F5E',
    description: '96 урона и полное стирание имплантов цели. Если цель погибает — белый шум бьёт на 65 по всем рядом.',
    targetType: 'SINGLE_ENEMY',
  },
  synaptic_blackout: {
    id: 'synaptic_blackout',
    name: 'Синаптический блэкаут',
    ramCost: 2,
    cooldown: 7,
    range: 470,
    aoeRadius: 170,
    color: '#818CF8',
    description: 'Без урона: 6 сек слепоты, паралич 1.8 сек и задержка очередей. Дешёвый контроль перед зачисткой.',
    targetType: 'AOE',
  },
  orbital_strike: {
    id: 'orbital_strike',
    name: 'Орбитальный залп',
    ramCost: 6,
    cooldown: 13,
    range: 520,
    aoeRadius: 95,
    color: '#FDE047',
    description: 'Сбрасывает кинетический стержень с орбиты: 170 урона по зоне и метка на выживших. Долгий откат.',
    targetType: 'AOE',
  },
};

export const QUICKHACK_POOL: QuickhackId[] = Object.keys(QUICKHACKS) as QuickhackId[];

export const WOLF_BUILDS: WolfBuildDef[] = [
  {
    id: 'HUNTER',
    name: 'Волк-Охотник',
    subtitle: 'Классический баланс: точный револьвер, рикошет и боевые скрипты.',
    startingWeapon: 'REVOLVER',
    startingImplant: 'ricochet_chip',
    startingQuickhacks: ['short_circuit', 'optic_reboot', 'emp_pulse', 'detonate_grenade'],
    maxHp: 6,
    maxRam: 8,
    accentColor: '#F59E0B',
  },
  {
    id: 'NETRUNNER',
    name: 'Сетевой Зверь',
    subtitle: 'Фокус на кибердеке: увеличенное ОЗУ, киберпсихоз и сифон памяти.',
    startingWeapon: 'SMG',
    startingImplant: 'overclock_deck',
    startingQuickhacks: ['cyberpsychosis', 'ram_siphon', 'short_circuit', 'emp_pulse'],
    maxHp: 6,
    maxRam: 12,
    accentColor: '#22D3EE',
  },
  {
    id: 'BERSERK',
    name: 'Железный Клык',
    subtitle: 'Ближний бой: мощный обрез, разрывные гильзы и электро-рывок.',
    startingWeapon: 'SHOTGUN',
    startingImplant: 'shock_claws',
    startingQuickhacks: ['emp_pulse', 'detonate_grenade', 'optic_reboot', 'short_circuit'],
    maxHp: 8,
    maxRam: 6,
    accentColor: '#EF4444',
  },
];

export const SECTOR_NAMES = [
  'Этаж 1 · Уличные трущобы под дождём',
  'Этаж 2 · Неоновые крыши хайвея',
  'Этаж 3 · Старый портовый док',
  'Этаж 4 · Участок корп-полиции №9',
  'Этаж 5 · Депо боевых дронов',
  'Этаж 6 · Сетевой узел «Оракул»',
];

/** Service zone floors: hot machine halls of the corporate complex. */
export const DEEP_FLOOR_NAMES = [
  'Служебная зона · Турбинный зал',
  'Служебная зона · Плавильный цех «Горн»',
  'Служебная зона · Паровая галерея',
  'Служебная зона · Кузня «Омега»',
  'Служебная зона · Пепельные трибуны',
  'Служебная зона · Терракотовые катакомбы',
  'Служебная зона · Солнечный реактор «Гелиос»',
  'Служебная зона · Плазменные хоры',
  'Служебная зона · Дюнный разлом',
  'Служебная зона · Кровавый закат',
  'Служебная зона · Пекло Альфа-Ядра',
  'Служебная зона · Гейзерный отсек',
];

/** Service zone starts on floor 7; the green-white lab waits below floor 23. */
export const WARM_FLOOR_FROM = 7;
export const LAB_FLOOR_FROM = 23;

/** Green-white labs past the service zone. */
export const LAB_FLOOR_NAMES = [
  'Био-лаборатория «Хлорофилл»',
  'Стерильный зал «Меридиан»',
  'Крио-отсек «Белый шум»',
  'Сектор синтеза «Верда»',
  'Карантин «Зелёная тишина»',
  'Оранжерея Альфа-Ядра',
  'Лаборатория Хроно-Спирали',
];

/** Display name of a floor: entrance, heated service zone, then the labs. */
export function getFloorName(sector: number): string {
  const n = Math.max(1, Math.floor(sector));
  if (n <= SECTOR_NAMES.length) return SECTOR_NAMES[n - 1];
  if (n < LAB_FLOOR_FROM) {
    const deep = DEEP_FLOOR_NAMES[(n - SECTOR_NAMES.length - 1) % DEEP_FLOOR_NAMES.length];
    return `Этаж ${n} · ${deep}`;
  }
  const lab = LAB_FLOOR_NAMES[(n - LAB_FLOOR_FROM) % LAB_FLOOR_NAMES.length];
  return `Этаж ${n} · ${lab}`;
}

export interface LightScenario {
  id: 'SLUMS' | 'CORPORATE' | 'CORE';
  name: string;
  key: string;
  fill: string;
  darkness: string;
}

// One dirty light scenario per floor. Slums burn amber/cyan, corporate levels are
// clinical white/red, the deep core goes acid/violet; each floor shifts the mix.
export const LIGHT_SCENARIOS: LightScenario[] = [
  { id: 'SLUMS', name: 'Трущобы', key: '#F59E0B', fill: '#22D3EE', darkness: 'rgba(5, 7, 11, 0.74)' },
  { id: 'SLUMS', name: 'Крыши', key: '#22D3EE', fill: '#FB7185', darkness: 'rgba(5, 8, 12, 0.74)' },
  { id: 'SLUMS', name: 'Доки', key: '#FBBF24', fill: '#2DD4BF', darkness: 'rgba(7, 7, 10, 0.73)' },
  { id: 'CORPORATE', name: 'Корпоративный уровень', key: '#E2E8F0', fill: '#EF4444', darkness: 'rgba(4, 5, 9, 0.79)' },
  { id: 'CORPORATE', name: 'Депо дронов', key: '#F8FAFC', fill: '#F87171', darkness: 'rgba(4, 6, 10, 0.78)' },
  { id: 'CORPORATE', name: 'Узел Оракула', key: '#E2E8F0', fill: '#FB923C', darkness: 'rgba(5, 5, 9, 0.79)' },
  { id: 'CORPORATE', name: 'Криолаборатория', key: '#DBEAFE', fill: '#EF4444', darkness: 'rgba(4, 7, 10, 0.78)' },
  { id: 'CORE', name: 'Реактор', key: '#A3E635', fill: '#A855F7', darkness: 'rgba(4, 6, 8, 0.81)' },
  { id: 'CORE', name: 'Арсенал', key: '#F59E0B', fill: '#EF4444', darkness: 'rgba(5, 5, 8, 0.8)' },
  { id: 'CORE', name: 'Пентхаус', key: '#A855F7', fill: '#E2E8F0', darkness: 'rgba(4, 5, 9, 0.82)' },
];

// Past floor 10 the complex turns to heat: amber key lights, ember fill.
const WARM_LIGHT_SCENARIOS: LightScenario[] = [
  { id: 'CORE', name: 'Раскалённые шахты', key: '#FB923C', fill: '#F59E0B', darkness: 'rgba(9, 5, 4, 0.8)' },
  { id: 'CORE', name: 'Плавильня', key: '#FDBA74', fill: '#EF4444', darkness: 'rgba(11, 5, 3, 0.82)' },
  { id: 'CORE', name: 'Пекло', key: '#F97316', fill: '#FACC15', darkness: 'rgba(8, 4, 3, 0.84)' },
];

// The green-white labs past floor 23: clinical, cold and too clean.
const LAB_LIGHT_SCENARIOS: LightScenario[] = [
  { id: 'CORE', name: 'Лаборатория', key: '#D1FAE5', fill: '#34D399', darkness: 'rgba(4, 10, 8, 0.8)' },
  { id: 'CORE', name: 'Стерильный зал', key: '#ECFDF5', fill: '#6EE7B7', darkness: 'rgba(5, 11, 9, 0.82)' },
  { id: 'CORE', name: 'Био-отсек', key: '#A7F3D0', fill: '#22D3EE', darkness: 'rgba(4, 10, 9, 0.83)' },
];

export function getLightScenario(sector: number): LightScenario {
  const n = Math.max(1, Math.floor(sector));
  if (n < WARM_FLOOR_FROM) return LIGHT_SCENARIOS[(n - 1) % LIGHT_SCENARIOS.length];
  if (n < LAB_FLOOR_FROM) {
    return WARM_LIGHT_SCENARIOS[(n - WARM_FLOOR_FROM) % WARM_LIGHT_SCENARIOS.length];
  }
  return LAB_LIGHT_SCENARIOS[(n - LAB_FLOOR_FROM) % LAB_LIGHT_SCENARIOS.length];
}

export interface SectorTheme {
  floor: string;
  floorChrono: string;
  wall: string;
  wallTop: string;
  grid: string;
  accent: string;
}

export interface KeyColorDef {
  id: KeyColorId;
  name: string;
  shortName: string;
  color: string;
}

// Each sector hands out its own key color: keys from sector 1 do not open sector 2 vaults,
// but they can be traded at the ripper-doc exchange terminals.
export const KEY_COLORS: Record<KeyColorId, KeyColorDef> = {
  CRIMSON: { id: 'CRIMSON', name: 'Алый', shortName: 'АЛЫЙ', color: '#F43F5E' },
  AZURE: { id: 'AZURE', name: 'Лазурный', shortName: 'ЛАЗУРНЫЙ', color: '#38BDF8' },
  VERDANT: { id: 'VERDANT', name: 'Изумрудный', shortName: 'ИЗУМРУДНЫЙ', color: '#34D399' },
  VIOLET: { id: 'VIOLET', name: 'Фиолетовый', shortName: 'ФИОЛЕТОВЫЙ', color: '#A855F7' },
  AMBER: { id: 'AMBER', name: 'Янтарный', shortName: 'ЯНТАРНЫЙ', color: '#FACC15' },
};

export const KEY_COLOR_ORDER: KeyColorId[] = ['CRIMSON', 'AZURE', 'VERDANT', 'VIOLET', 'AMBER'];

export function getSectorKeyColor(sector: number): KeyColorId {
  return KEY_COLOR_ORDER[(Math.max(1, sector) - 1) % KEY_COLOR_ORDER.length];
}

// Floors 1-10 share the cold corporate blue of the lower complex.
export const SECTOR_THEMES: SectorTheme[] = [
  { floor: '#121722', floorChrono: '#0E1219', wall: '#1E2839', wallTop: '#283647', grid: 'rgba(56, 189, 248, 0.06)', accent: '#22D3EE' }, // 1
  { floor: '#131A26', floorChrono: '#0F141D', wall: '#202B3D', wallTop: '#2B3A50', grid: 'rgba(56, 189, 248, 0.065)', accent: '#38BDF8' }, // 2
  { floor: '#141B29', floorChrono: '#101620', wall: '#212E42', wallTop: '#2C3D56', grid: 'rgba(96, 165, 250, 0.065)', accent: '#60A5FA' }, // 3
  { floor: '#151C2B', floorChrono: '#111722', wall: '#232F45', wallTop: '#2F3E59', grid: 'rgba(125, 211, 252, 0.06)', accent: '#7DD3FC' }, // 4
  { floor: '#131D2D', floorChrono: '#0F1826', wall: '#20304A', wallTop: '#2B4060', grid: 'rgba(56, 189, 248, 0.07)', accent: '#0EA5E9' }, // 5
  { floor: '#121F2F', floorChrono: '#0E1926', wall: '#1F3149', wallTop: '#2A4260', grid: 'rgba(147, 197, 253, 0.06)', accent: '#38BDF8' }, // 6
  { floor: '#112030', floorChrono: '#0D1A27', wall: '#1D334C', wallTop: '#274364', grid: 'rgba(103, 232, 249, 0.07)', accent: '#67E8F9' }, // 7
  { floor: '#122134', floorChrono: '#0E1A2A', wall: '#1E3550', wallTop: '#29466A', grid: 'rgba(56, 189, 248, 0.075)', accent: '#22D3EE' }, // 8
  { floor: '#132237', floorChrono: '#0F1B2C', wall: '#1F3755', wallTop: '#2A4870', grid: 'rgba(96, 165, 250, 0.075)', accent: '#3B82F6' }, // 9
  { floor: '#14243B', floorChrono: '#101C2E', wall: '#203A5A', wallTop: '#2C4C77', grid: 'rgba(165, 243, 252, 0.07)', accent: '#A5F3FC' }, // 10
];

// Floors 7-22: the elevator drops into the heated service zone, warm orange.
export const WARM_FLOOR_THEMES: SectorTheme[] = [
  { floor: '#241812', floorChrono: '#1B1310', wall: '#3A2418', wallTop: '#4C2F1E', grid: 'rgba(251, 146, 60, 0.07)', accent: '#FB923C' },
  { floor: '#26170F', floorChrono: '#1D120C', wall: '#3E2515', wallTop: '#52301A', grid: 'rgba(249, 115, 22, 0.075)', accent: '#F97316' },
  { floor: '#291A10', floorChrono: '#1F140B', wall: '#422818', wallTop: '#57341F', grid: 'rgba(253, 186, 116, 0.07)', accent: '#FDBA74' },
  { floor: '#2B1911', floorChrono: '#20130C', wall: '#452719', wallTop: '#5A3320', grid: 'rgba(245, 158, 11, 0.08)', accent: '#F59E0B' },
  { floor: '#2E1A0F', floorChrono: '#22140B', wall: '#48291A', wallTop: '#5E3621', grid: 'rgba(234, 88, 12, 0.08)', accent: '#EA580C' },
];

// Past floor 23 the complex turns into a green-white lab: sterile light, moss walls.
export const LAB_FLOOR_THEMES: SectorTheme[] = [
  { floor: '#0F1A15', floorChrono: '#0B1310', wall: '#1B2C24', wallTop: '#264136', grid: 'rgba(134, 239, 172, 0.07)', accent: '#86EFAC' },
  { floor: '#101D18', floorChrono: '#0C1512', wall: '#1D3328', wallTop: '#2B4A3A', grid: 'rgba(209, 250, 229, 0.06)', accent: '#6EE7B7' },
  { floor: '#12201C', floorChrono: '#0D1613', wall: '#203A2E', wallTop: '#2F5240', grid: 'rgba(167, 243, 208, 0.07)', accent: '#A7F3D0' },
  { floor: '#0E1B17', floorChrono: '#0A1310', wall: '#193027', wallTop: '#244536', grid: 'rgba(110, 231, 183, 0.075)', accent: '#D1FAE5' },
];

/** Theme for a floor: blue entrance, warm service zone, green-white labs. */
export function getFloorTheme(sector: number): SectorTheme {
  const n = Math.max(1, Math.floor(sector));
  if (n < WARM_FLOOR_FROM) return SECTOR_THEMES[(n - 1) % SECTOR_THEMES.length];
  if (n < LAB_FLOOR_FROM) {
    return WARM_FLOOR_THEMES[(n - WARM_FLOOR_FROM) % WARM_FLOOR_THEMES.length];
  }
  return LAB_FLOOR_THEMES[(n - LAB_FLOOR_FROM) % LAB_FLOOR_THEMES.length];
}

/** True on the heated service floors (orange palette). */
export function isWarmFloor(sector: number): boolean {
  return sector >= WARM_FLOOR_FROM && sector < LAB_FLOOR_FROM;
}

/** True on the green-white lab floors. */
export function isLabFloor(sector: number): boolean {
  return sector >= LAB_FLOOR_FROM;
}
