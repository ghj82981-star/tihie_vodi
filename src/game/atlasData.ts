import { BiomePalette, Country, RegionId, TreeStyle, WaterBody, WaterLayout, WaterType, WeatherKind } from './types';

export const REGION_LABELS: Record<RegionId, string> = {
  europe: 'Европа',
  asia: 'Азия',
  north_america: 'Сев. Америка',
  south_america: 'Юж. Америка',
  africa: 'Африка',
  oceania: 'Океания',
};

export const WATER_TYPE_LABELS: Record<WaterType, string> = {
  lake: 'Озеро',
  river: 'Река',
  fjord: 'Фьорд',
  pond: 'Пруд',
  lagoon: 'Лагуна',
  oasis: 'Оазис',
  spring: 'Источник',
  cenote: 'Сенот',
  marsh: 'Болото',
  bay: 'Бухта',
};

const PALETTES = {
  birch: {
    skyDayTop: '#5b8fb8',
    skyDayBot: '#cbe1ea',
    skySunsetTop: '#5a436e',
    skySunsetBot: '#e89b6b',
    skyNightTop: '#0d1826',
    skyNightBot: '#21354a',
    mountainFar: '#6b8ea3',
    mountainNear: '#4c6d7a',
    grass: '#5d9149',
    grassDark: '#416b34',
    soil: '#704f36',
    soilDark: '#4f3624',
    stone: '#6f7c87',
    stoneDark: '#4d5863',
    sand: '#ccb88b',
    waterTop: '#3e8fb0',
    waterDeep: '#183f59',
    treeTrunk: '#d9d4c7',
    treeLeaf: '#6da34d',
    treeLeafAlt: '#8cc25d',
    accent: '#f0b95b',
  },
  nordic: {
    skyDayTop: '#4e799e',
    skyDayBot: '#bcd4e3',
    skySunsetTop: '#38466e',
    skySunsetBot: '#d98f8c',
    skyNightTop: '#0a1421',
    skyNightBot: '#183342',
    mountainFar: '#627d91',
    mountainNear: '#3e5466',
    grass: '#4c7554',
    grassDark: '#33523a',
    soil: '#5e4b3c',
    soilDark: '#403227',
    stone: '#6a7580',
    stoneDark: '#48525c',
    sand: '#b5b0a2',
    waterTop: '#307496',
    waterDeep: '#122f47',
    treeTrunk: '#5e422e',
    treeLeaf: '#305742',
    treeLeafAlt: '#437356',
    accent: '#6ae8b8',
    aurora: true,
  },
  sakura: {
    skyDayTop: '#719dc7',
    skyDayBot: '#e3d8e6',
    skySunsetTop: '#6e4c73',
    skySunsetBot: '#f5a69d',
    skyNightTop: '#13162b',
    skyNightBot: '#2c2c4d',
    mountainFar: '#8a93ab',
    mountainNear: '#5e627d',
    grass: '#699958',
    grassDark: '#476e3c',
    soil: '#6e503d',
    soilDark: '#4d3629',
    stone: '#737985',
    stoneDark: '#4f545e',
    sand: '#d4c3a5',
    waterTop: '#3e8fa8',
    waterDeep: '#1b4059',
    treeTrunk: '#5c4134',
    treeLeaf: '#f2a4be',
    treeLeafAlt: '#ffcbd9',
    accent: '#ff96b8',
  },
  autumn: {
    skyDayTop: '#5685ad',
    skyDayBot: '#d6dde3',
    skySunsetTop: '#663c48',
    skySunsetBot: '#eb8d57',
    skyNightTop: '#101524',
    skyNightBot: '#283147',
    mountainFar: '#6e7e94',
    mountainNear: '#475666',
    grass: '#708245',
    grassDark: '#4e5c2e',
    soil: '#6e4a31',
    soilDark: '#4a3120',
    stone: '#6e737a',
    stoneDark: '#4a4e54',
    sand: '#c9b389',
    waterTop: '#387e9c',
    waterDeep: '#16394d',
    treeTrunk: '#593d2b',
    treeLeaf: '#c96838',
    treeLeafAlt: '#e69f45',
    accent: '#f2a65a',
  },
  amazon: {
    skyDayTop: '#4e91a8',
    skyDayBot: '#c9e6d9',
    skySunsetTop: '#4f3e61',
    skySunsetBot: '#f09c65',
    skyNightTop: '#0b1c1f',
    skyNightBot: '#183838',
    mountainFar: '#4c7a6b',
    mountainNear: '#2e5747',
    grass: '#3f8a4b',
    grassDark: '#296133',
    soil: '#63432c',
    soilDark: '#422c1d',
    stone: '#616e66',
    stoneDark: '#404a44',
    sand: '#d4be8c',
    waterTop: '#2e8c82',
    waterDeep: '#11403e',
    treeTrunk: '#5e432b',
    treeLeaf: '#2c7a42',
    treeLeafAlt: '#4da851',
    accent: '#7bf09b',
  },
  desert: {
    skyDayTop: '#5697c9',
    skyDayBot: '#f2dfb8',
    skySunsetTop: '#7d4152',
    skySunsetBot: '#f5a55b',
    skyNightTop: '#14172b',
    skyNightBot: '#2e2b45',
    mountainFar: '#b8956e',
    mountainNear: '#8f6c4a',
    grass: '#9c9e58',
    grassDark: '#73753d',
    soil: '#9e754a',
    soilDark: '#705131',
    stone: '#8f7d67',
    stoneDark: '#665745',
    sand: '#e3c78f',
    waterTop: '#2c93a8',
    waterDeep: '#124659',
    treeTrunk: '#597d42',
    treeLeaf: '#4c8044',
    treeLeafAlt: '#70ab57',
    accent: '#ffd06b',
  },
} satisfies Record<string, BiomePalette>;

interface WaterSeed {
  id: string;
  name: string;
  city: string;
  regionNote: string;
  layout: WaterLayout;
  type: WaterType;
  seed: number;
  depthMeters: number;
  tempC: number;
  salinity: 'fresh' | 'brackish' | 'salt';
  clarity: 'crystal' | 'clear' | 'murky';
  difficulty: 1 | 2 | 3 | 4 | 5;
  unlockCost: number;
  priceMult: number;
  fishIds: string[];
  description: string;
  trophyTargetKg: number;
  weatherBias: WeatherKind;
}

interface CountrySeed {
  id: string;
  code: string;
  name: string;
  region: RegionId;
  treeStyle: TreeStyle;
  defaultWeather: WeatherKind;
  palette: keyof typeof PALETTES;
  travelCost: number;
  flavor: string;
  signatureFishIds: string[];
  waters: WaterSeed[];
}

type ExtraWaterDef = [
  name: string,
  city: string,
  regionNote: string,
  type: WaterType,
  layout: WaterLayout,
  depthMeters: number,
  tempC: number,
  salinity: 'fresh' | 'brackish' | 'salt',
  clarity: 'crystal' | 'clear' | 'murky',
  difficulty: 1 | 2 | 3 | 4 | 5,
  unlockCost: number,
  priceMult: number,
  fishIds: string[],
  description: string,
  trophyTargetKg: number,
  weatherBias: WeatherKind,
];

function buildExtras(prefix: string, startIdx: number, baseSeed: number, defs: ExtraWaterDef[]): WaterSeed[] {
  return defs.map((d, i) => ({
    id: `${prefix}_${startIdx + i}`,
    name: d[0],
    city: d[1],
    regionNote: d[2],
    type: d[3],
    layout: d[4],
    seed: baseSeed + i * 197 + startIdx * 31,
    depthMeters: d[5],
    tempC: d[6],
    salinity: d[7],
    clarity: d[8],
    difficulty: d[9],
    unlockCost: d[10],
    priceMult: d[11],
    fishIds: d[12],
    description: d[13],
    trophyTargetKg: d[14],
    weatherBias: d[15],
  }));
}

const COUNTRY_SEEDS: CountrySeed[] = [
  // ==================== 1. РОССИЯ (20 водоёмов) ====================
  {
    id: 'ru',
    code: 'RU',
    name: 'Россия',
    region: 'europe',
    treeStyle: 'birch',
    defaultWeather: 'clear',
    palette: 'birch',
    travelCost: 0,
    flavor: 'Берёзовые берега, необъятные реки от Волги до Амура и ледяные сибирские глубины.',
    signatureFishIds: ['omul', 'grayling', 'taimen', 'legend_baikal_pearl'],
    waters: [
      {
        id: 'ru_1',
        name: 'Тихий пруд у деревни',
        city: 'д. Сосновка',
        regionNote: 'Смоленская обл. · Центральная Россия',
        layout: 'west_bank',
        type: 'pond',
        seed: 1011,
        depthMeters: 4,
        tempC: 17,
        salinity: 'fresh',
        clarity: 'clear',
        difficulty: 1,
        unlockCost: 0,
        priceMult: 0.78,
        fishIds: ['crucian', 'roach', 'bleak', 'goby', 'perch'],
        description: 'Домашний пруд со спокойным клёвом — здесь начинается путь рыболова.',
        trophyTargetKg: 2.5,
        weatherBias: 'clear',
      },
      {
        id: 'ru_2',
        name: 'Озеро Селигер',
        city: 'г. Осташков',
        regionNote: 'Тверская обл. · Северо-Запад',
        layout: 'peninsula',
        type: 'lake',
        seed: 2029,
        depthMeters: 14,
        tempC: 15,
        salinity: 'fresh',
        clarity: 'clear',
        difficulty: 2,
        unlockCost: 165,
        priceMult: 1.0,
        fishIds: ['bream', 'tench', 'carp_common', 'pike', 'perch'],
        description: 'Широкое озеро с кувшинками и первой зубастой щукой под спиннинг.',
        trophyTargetKg: 12.5,
        weatherBias: 'mist',
      },
      {
        id: 'ru_3',
        name: 'Река Волга (Астрахань)',
        city: 'г. Астрахань',
        regionNote: 'Дельта Волги · Юг России',
        layout: 'delta_bridge',
        type: 'river',
        seed: 3041,
        depthMeters: 18,
        tempC: 21,
        salinity: 'fresh',
        clarity: 'murky',
        difficulty: 3,
        unlockCost: 480,
        priceMult: 1.28,
        fishIds: ['zander', 'catfish_small', 'catfish_wels', 'sturgeon', 'pike'],
        description: 'Мощное течение с глубокими ямами, сомами, судаком и осетром.',
        trophyTargetKg: 58,
        weatherBias: 'clear',
      },
      {
        id: 'ru_4',
        name: 'Озеро Байкал',
        city: 'п. Листвянка',
        regionNote: 'Иркутская обл. · Восточная Сибирь',
        layout: 'north_pier',
        type: 'lake',
        seed: 4073,
        depthMeters: 42,
        tempC: 7,
        salinity: 'fresh',
        clarity: 'crystal',
        difficulty: 4,
        unlockCost: 1120,
        priceMult: 1.66,
        fishIds: ['omul', 'grayling', 'taimen', 'char_arctic', 'legend_baikal_pearl'],
        description: 'База на южном берегу, а хрустальный Байкал уходит далеко на север.',
        trophyTargetKg: 98,
        weatherBias: 'snow',
      },
      ...buildExtras('ru', 5, 11400, [
        ['Мельничный пруд', 'с. Гжель', 'Московская обл.', 'pond', 'south_pier', 5, 18, 'fresh', 'clear', 1, 95, 0.85, ['crucian', 'roach', 'tench', 'bleak'], 'Заросший кувшинками пруд у старой мельницы.', 3.2, 'clear'],
        ['Озеро Неро', 'г. Ростов Великий', 'Ярославская обл.', 'lake', 'east_bank', 7, 17, 'fresh', 'murky', 1, 140, 0.92, ['crucian', 'bream', 'perch', 'pike'], 'Древнее мелководное озеро у стен кремля.', 6.5, 'mist'],
        ['Река Ока (Серпухов)', 'г. Серпухов', 'Московская обл.', 'river', 'west_bank', 12, 18, 'fresh', 'clear', 2, 240, 1.06, ['bream', 'zander', 'pike', 'catfish_small', 'roach'], 'Песчаные перекаты и глубокие судаковые бровки.', 15, 'clear'],
        ['Псковское озеро', 'г. Псков', 'Псковская обл.', 'lake', 'twin_coves', 11, 16, 'fresh', 'clear', 2, 290, 1.12, ['bream', 'perch', 'pike', 'tench', 'carp_common'], 'Свежий ветер с заливов и стайный лещ.', 14, 'rain'],
        ['Ладожское озеро', 'г. Приозерск', 'Ленинградская обл.', 'lake', 'island_cove', 26, 12, 'fresh', 'clear', 3, 420, 1.24, ['pike', 'zander', 'salmon_atlantic', 'grayling', 'perch'], 'Огромное северное море среди гранитных шхер.', 22, 'mist'],
        ['Онежское озеро', 'г. Петрозаводск', 'Карелия', 'lake', 'peninsula', 32, 11, 'fresh', 'crystal', 3, 520, 1.32, ['salmon_atlantic', 'trout_brown', 'grayling', 'pike', 'char_arctic'], 'Чистейшая вода Карелии и дикий лосось.', 24, 'mist'],
        ['Река Дон (Вёшенская)', 'ст. Вёшенская', 'Ростовская обл.', 'river', 'east_bank', 15, 22, 'fresh', 'murky', 3, 590, 1.36, ['carp_common', 'catfish_wels', 'zander', 'bream', 'sturgeon'], 'Широкий степной Дон со старыми корягами.', 48, 'clear'],
        ['Волгоградское вдхр.', 'г. Камышин', 'Волгоградская обл.', 'lake', 'north_pier', 24, 21, 'fresh', 'clear', 3, 660, 1.4, ['zander', 'pike', 'catfish_wels', 'carp_common', 'bream'], 'Настоящее волжское раздолье для лодочной ловли.', 52, 'clear'],
        ['Река Кама', 'г. Пермь', 'Пермский край', 'river', 'delta_bridge', 17, 15, 'fresh', 'clear', 3, 740, 1.46, ['pike', 'zander', 'grayling', 'taimen', 'catfish_small'], 'Могучая уральская река с резкими перепадами глубин.', 36, 'rain'],
        ['Телецкое озеро', 'с. Артыбаш', 'Республика Алтай', 'lake', 'south_pier', 38, 9, 'fresh', 'crystal', 4, 880, 1.54, ['grayling', 'taimen', 'trout_brown', 'omul', 'char_arctic'], 'Алтайская жемчужина в окружении таёжных хребтов.', 42, 'mist'],
        ['Река Енисей', 'г. Енисейск', 'Красноярский край', 'river', 'west_bank', 28, 10, 'fresh', 'crystal', 4, 980, 1.6, ['taimen', 'sturgeon', 'grayling', 'omul', 'pike'], 'Холодная могучая река, где ходит царь-рыба таймень.', 72, 'mist'],
        ['Река Лена', 'г. Якутск', 'Якутия', 'river', 'delta_bridge', 25, 11, 'fresh', 'clear', 4, 1240, 1.72, ['sturgeon', 'taimen', 'omul', 'char_arctic', 'pike'], 'Бескрайние протоки среди суровой северной тайги.', 78, 'snow'],
        ['Река Обь (Ханты)', 'г. Ханты-Мансийск', 'ХМАО', 'river', 'east_bank', 22, 13, 'fresh', 'murky', 4, 1360, 1.78, ['sturgeon', 'pike', 'zander', 'catfish_wels', 'omul'], 'Слияние Оби и Иртыша — богатейшие рыбные ямы.', 64, 'rain'],
        ['Река Амур', 'г. Хабаровск', 'Дальний Восток', 'river', 'delta_bridge', 24, 18, 'fresh', 'murky', 4, 1520, 1.88, ['taimen', 'sturgeon', 'catfish_wels', 'carp_common', 'pike'], 'Широчайший поток с трофейными хищниками Азии.', 84, 'clear'],
        ['Бухта Камчатки', 'г. Петропавловск', 'Камчатский край', 'bay', 'twin_coves', 34, 7, 'salt', 'crystal', 5, 1860, 2.08, ['salmon_king', 'char_arctic', 'halibut', 'cod', 'trout_rainbow'], 'Вулканические берега и ход гигантской чавычи.', 75, 'mist'],
        ['Шантарская лагуна', 'п. Чумикан', 'Хабаровский край', 'lagoon', 'island_cove', 40, 5, 'salt', 'crystal', 5, 2240, 2.28, ['halibut', 'salmon_king', 'cod', 'sturgeon', 'legend_aurora_salmon'], 'Суровый край Охотского моря для самых смелых рыбаков.', 92, 'snow'],
      ]),
    ],
  },

  // ==================== 2. НОРВЕГИЯ (16 водоёмов) ====================
  {
    id: 'no',
    code: 'NO',
    name: 'Норвегия',
    region: 'europe',
    treeStyle: 'pine',
    defaultWeather: 'mist',
    palette: 'nordic',
    travelCost: 340,
    flavor: 'Хвойные скалы, северное сияние и солёные воды глубочайших фьордов.',
    signatureFishIds: ['cod', 'halibut', 'salmon_atlantic', 'legend_aurora_salmon'],
    waters: [
      {
        id: 'no_1',
        name: 'Река Альта',
        city: 'г. Альта',
        regionNote: 'Финнмарк · Крайний Север',
        layout: 'east_bank',
        type: 'river',
        seed: 5113,
        depthMeters: 12,
        tempC: 8,
        salinity: 'fresh',
        clarity: 'crystal',
        difficulty: 3,
        unlockCost: 0,
        priceMult: 1.38,
        fishIds: ['trout_brown', 'trout_rainbow', 'salmon_atlantic', 'char_arctic'],
        description: 'Ледяная лососёвая река с каменистым берегом — рай для воблеров и вертушек.',
        trophyTargetKg: 18,
        weatherBias: 'mist',
      },
      {
        id: 'no_2',
        name: 'Лофотенская бухта',
        city: 'г. Свольвер',
        regionNote: 'Нурланн · Заполярье',
        layout: 'twin_coves',
        type: 'bay',
        seed: 6197,
        depthMeters: 24,
        tempC: 5,
        salinity: 'salt',
        clarity: 'crystal',
        difficulty: 4,
        unlockCost: 560,
        priceMult: 1.82,
        fishIds: ['sardine', 'mackerel', 'cod', 'tuna_yellow'],
        description: 'Рыбацкий мыс посреди холодной морской бухты со скумбрией и треской.',
        trophyTargetKg: 42,
        weatherBias: 'rain',
      },
      {
        id: 'no_3',
        name: 'Гейрангер-фьорд',
        city: 'п. Гейрангер',
        regionNote: 'Мёре-ог-Ромсдал · Западные фьорды',
        layout: 'north_pier',
        type: 'fjord',
        seed: 7219,
        depthMeters: 38,
        tempC: 6,
        salinity: 'salt',
        clarity: 'crystal',
        difficulty: 5,
        unlockCost: 1350,
        priceMult: 2.28,
        fishIds: ['halibut', 'swordfish', 'lantern_fish', 'legend_aurora_salmon'],
        description: 'Суровый северный фьорд с пристанью на скалах и морскими гигантами.',
        trophyTargetKg: 82,
        weatherBias: 'snow',
      },
      ...buildExtras('no', 4, 21400, [
        ['Озеро Мьёса', 'г. Лиллехаммер', 'Иннландет', 'lake', 'south_pier', 26, 9, 'fresh', 'crystal', 2, 210, 1.24, ['trout_brown', 'perch', 'pike', 'grayling'], 'Крупнейшее озеро Норвегии с холодной форелью.', 16, 'clear'],
        ['Река Гломма', 'г. Эльверум', 'Восточная Норвегия', 'river', 'west_bank', 14, 10, 'fresh', 'clear', 2, 280, 1.3, ['grayling', 'trout_brown', 'pike', 'perch'], 'Быстрые перекаты для лёгкого спиннинга.', 12, 'mist'],
        ['Река Намсен', 'п. Грунг', 'Трёнделаг', 'river', 'delta_bridge', 16, 9, 'fresh', 'crystal', 3, 390, 1.44, ['salmon_atlantic', 'trout_brown', 'char_arctic', 'trout_rainbow'], 'Знаменитая королева лососёвых рек.', 24, 'rain'],
        ['Тронхеймс-фьорд', 'г. Тронхейм', 'Трёнделаг', 'fjord', 'peninsula', 32, 7, 'salt', 'clear', 3, 490, 1.54, ['cod', 'mackerel', 'sardine', 'trout_brown'], 'Широкий залив с богатой треской и скумбрией.', 28, 'rain'],
        ['Согне-фьорд', 'п. Флом', 'Вестланн', 'fjord', 'east_bank', 44, 6, 'salt', 'crystal', 4, 720, 1.72, ['cod', 'halibut', 'mackerel', 'lantern_fish'], 'Один из самых глубоких фьордов мира.', 56, 'mist'],
        ['Хардангер-фьорд', 'г. Одда', 'Вестланн', 'fjord', 'twin_coves', 36, 8, 'salt', 'crystal', 4, 860, 1.84, ['cod', 'mackerel', 'salmon_atlantic', 'halibut'], 'Зеркальная вода между заснеженными скалами.', 48, 'clear'],
        ['Люсе-фьорд', 'п. Форсанн', 'Ругаланн', 'fjord', 'north_pier', 38, 7, 'salt', 'crystal', 4, 980, 1.9, ['cod', 'halibut', 'tuna_yellow', 'lantern_fish'], 'Отвесные гранитные стены и глубокие ямы.', 64, 'mist'],
        ['Залив Бергена', 'г. Берген', 'Вестланн', 'bay', 'island_cove', 28, 8, 'salt', 'clear', 4, 1140, 1.98, ['mackerel', 'cod', 'sardine', 'halibut', 'tuna_yellow'], 'Островная гавань у старых деревянных верфей.', 54, 'rain'],
        ['Фьорд Тромсё', 'г. Тромсё', 'Тромс', 'fjord', 'south_pier', 40, 4, 'salt', 'crystal', 5, 1480, 2.18, ['cod', 'halibut', 'char_arctic', 'salmon_king', 'lantern_fish'], 'Полярные воды под танцем северного сияния.', 78, 'snow'],
        ['Бухта Нарвика', 'г. Нарвик', 'Нурланн', 'bay', 'west_bank', 34, 4, 'salt', 'crystal', 5, 1690, 2.3, ['halibut', 'cod', 'swordfish', 'tuna_yellow'], 'Снежные вершины и трофейный палтус на глубине.', 86, 'snow'],
        ['Остров Сенья', 'п. Грюллефьорд', 'Тромс', 'lagoon', 'island_cove', 42, 3, 'salt', 'crystal', 5, 1980, 2.44, ['halibut', 'cod', 'swordfish', 'legend_aurora_salmon'], 'Открытый океан у северных скал Сеньи.', 95, 'mist'],
        ['Мыс Нордкап', 'г. Хоннингсвог', 'Финнмарк', 'bay', 'north_pier', 48, 2, 'salt', 'crystal', 5, 2450, 2.68, ['halibut', 'swordfish', 'cod', 'lantern_fish', 'legend_aurora_salmon'], 'Край Европы — здесь ловится сама легенда Севера.', 112, 'snow'],
        ['Шпицбергенская бухта', 'г. Лонгйир', 'Арктика', 'fjord', 'twin_coves', 45, 1, 'salt', 'crystal', 5, 2890, 2.92, ['char_arctic', 'halibut', 'cod', 'swordfish', 'legend_aurora_salmon'], 'Ледяная арктическая пустыня и огромные трофеи.', 120, 'snow'],
      ]),
    ],
  },

  // ==================== 3. ЯПОНИЯ (16 водоёмов) ====================
  {
    id: 'jp',
    code: 'JP',
    name: 'Япония',
    region: 'asia',
    treeStyle: 'sakura',
    defaultWeather: 'petals',
    palette: 'sakura',
    travelCost: 620,
    flavor: 'Лепестки сакуры над водой, горячие источники и коралловые лагуны Окинавы.',
    signatureFishIds: ['koi_red', 'volcanic_koi', 'napoleon_wrasse', 'legend_golden_dragon'],
    waters: [
      {
        id: 'jp_1',
        name: 'Пруд Киото с кои',
        city: 'г. Киото',
        regionNote: 'Арасияма · Кансай',
        layout: 'south_pier',
        type: 'pond',
        seed: 8311,
        depthMeters: 5,
        tempC: 19,
        salinity: 'fresh',
        clarity: 'crystal',
        difficulty: 2,
        unlockCost: 0,
        priceMult: 1.48,
        fishIds: ['koi_red', 'bluegill', 'volcanic_koi', 'legend_golden_dragon'],
        description: 'Тихий садовый пруд среди цветущей сакуры и редких карпов кои.',
        trophyTargetKg: 48,
        weatherBias: 'petals',
      },
      {
        id: 'jp_2',
        name: 'Источник Хаконэ',
        city: 'п. Хаконэ',
        regionNote: 'Канагава · У горы Фудзи',
        layout: 'peninsula',
        type: 'spring',
        seed: 9437,
        depthMeters: 9,
        tempC: 34,
        salinity: 'fresh',
        clarity: 'crystal',
        difficulty: 3,
        unlockCost: 760,
        priceMult: 1.9,
        fishIds: ['cave_tetra', 'crystal_axolotl', 'volcanic_koi', 'bass_largemouth', 'legend_sun_oasis'],
        description: 'Тёплый минеральный источник к востоку от деревянного мостка.',
        trophyTargetKg: 26,
        weatherBias: 'mist',
      },
      {
        id: 'jp_3',
        name: 'Бухта Окинавы',
        city: 'г. Наха',
        regionNote: 'Окинава · Южные острова',
        layout: 'island_cove',
        type: 'lagoon',
        seed: 9973,
        depthMeters: 22,
        tempC: 25,
        salinity: 'salt',
        clarity: 'crystal',
        difficulty: 5,
        unlockCost: 1780,
        priceMult: 2.68,
        fishIds: ['clownfish', 'mahi_mahi', 'napoleon_wrasse', 'barramundi', 'legend_mirage_marlin'],
        description: 'Тропический остров посреди самой дорогой бирюзовой лагуны.',
        trophyTargetKg: 145,
        weatherBias: 'clear',
      },
      ...buildExtras('jp', 4, 31400, [
        ['Озеро Бива', 'г. Оцу', 'Сига · Кансай', 'lake', 'west_bank', 22, 18, 'fresh', 'clear', 2, 240, 1.56, ['bass_largemouth', 'bluegill', 'carp_common', 'koi_red'], 'Древнейшее озеро Японии, богатое бассом и кои.', 14, 'petals'],
        ['Озеро Кавагути', 'п. Фудзикавагутико', 'Яманаси', 'lake', 'north_pier', 16, 15, 'fresh', 'crystal', 2, 340, 1.64, ['bass_largemouth', 'trout_rainbow', 'koi_red', 'crucian'], 'Отражение горы Фудзи прямо в зеркале воды.', 12, 'petals'],
        ['Река Камо', 'г. Киото', 'Кансай', 'river', 'east_bank', 7, 17, 'fresh', 'crystal', 2, 420, 1.68, ['koi_red', 'trout_rainbow', 'bluegill', 'roach'], 'Прозрачная городская река под аллеями сакуры.', 11, 'petals'],
        ['Пруды Нары', 'г. Нара', 'Кансай', 'pond', 'twin_coves', 6, 19, 'fresh', 'clear', 2, 480, 1.72, ['koi_red', 'carp_common', 'tench', 'crucian'], 'Спокойная вода у древних деревянных храмов.', 16, 'petals'],
        ['Река Симанто', 'г. Симанто', 'Сикоку', 'river', 'delta_bridge', 14, 18, 'fresh', 'crystal', 3, 680, 1.84, ['trout_brown', 'bass_largemouth', 'eel_electric', 'koi_red'], 'Последняя чистая река Японии без плотин.', 20, 'clear'],
        ['Озеро Тоя', 'п. Тояко', 'Хоккайдо', 'lake', 'island_cove', 32, 11, 'fresh', 'crystal', 3, 860, 1.94, ['salmon_king', 'trout_rainbow', 'char_arctic', 'volcanic_koi'], 'Вулканическая кальдера с островом в центре.', 34, 'mist'],
        ['Залив Суруга', 'г. Сидзуока', 'Тюбу', 'bay', 'south_pier', 38, 17, 'salt', 'crystal', 4, 1120, 2.1, ['tuna_yellow', 'mackerel', 'sardine', 'lantern_fish'], 'Резкий глубокий свал в океанскую впадину.', 64, 'clear'],
        ['Бухта Идзу', 'г. Симода', 'Сидзуока', 'bay', 'peninsula', 26, 20, 'salt', 'crystal', 4, 1280, 2.2, ['mahi_mahi', 'clownfish', 'mackerel', 'napoleon_wrasse'], 'Скалистые бухты и прозрачный бирюзовый прибой.', 42, 'petals'],
        ['Озеро Акан', 'г. Кусиро', 'Хоккайдо', 'lake', 'east_bank', 24, 9, 'fresh', 'crystal', 4, 1460, 2.28, ['char_arctic', 'salmon_king', 'trout_brown', 'volcanic_koi'], 'Северная жемчужина Хоккайдо в густых туманах.', 38, 'mist'],
        ['Лагуна Исигаки', 'г. Исигаки', 'Окинава', 'lagoon', 'twin_coves', 20, 26, 'salt', 'crystal', 4, 1640, 2.48, ['clownfish', 'napoleon_wrasse', 'mahi_mahi', 'barramundi'], 'Коралловый рай с яркими рифовыми трофеями.', 56, 'clear'],
        ['Залив Кагосима', 'г. Кагосима', 'Кюсю', 'bay', 'west_bank', 34, 22, 'salt', 'clear', 5, 1960, 2.6, ['tuna_yellow', 'mahi_mahi', 'swordfish', 'napoleon_wrasse'], 'Вид на вулкан Сакурадзима и стайный тунец.', 88, 'mist'],
        ['Пролив Мияко', 'г. Миякодзима', 'Окинава', 'lagoon', 'island_cove', 30, 26, 'salt', 'crystal', 5, 2280, 2.82, ['mahi_mahi', 'swordfish', 'tuna_yellow', 'legend_mirage_marlin'], 'Открытое течение для охоты за марлином.', 128, 'clear'],
        ['Впадина Бонин', 'о. Огасавара', 'Токио · Океан', 'bay', 'north_pier', 46, 24, 'salt', 'crystal', 5, 2950, 3.05, ['swordfish', 'tuna_yellow', 'napoleon_wrasse', 'legend_golden_dragon', 'legend_mirage_marlin'], 'Дальние океанские острова и легендарный улов.', 165, 'clear'],
      ]),
    ],
  },

  // ==================== 4. КАНАДА (16 водоёмов) ====================
  {
    id: 'ca',
    code: 'CA',
    name: 'Канада',
    region: 'north_america',
    treeStyle: 'autumn',
    defaultWeather: 'clear',
    palette: 'autumn',
    travelCost: 460,
    flavor: 'Осенние кленовые леса, бирюзовые озёра Скалистых гор и могучие реки лосося.',
    signatureFishIds: ['salmon_king', 'trout_rainbow', 'bass_largemouth', 'sturgeon'],
    waters: buildExtras('ca', 1, 41400, [
      ['Озеро Мускока', 'г. Брейсбридж', 'Онтарио', 'lake', 'south_pier', 16, 15, 'fresh', 'clear', 2, 0, 1.18, ['bass_largemouth', 'perch', 'pike', 'bluegill'], 'Золотая осень и тихие заливы для басса.', 12, 'clear'],
      ['Река Оттава', 'г. Оттава', 'Онтарио', 'river', 'west_bank', 18, 16, 'fresh', 'clear', 2, 180, 1.25, ['pike', 'zander', 'bass_largemouth', 'catfish_small'], 'Широкий лесной поток с отличной щукой.', 18, 'clear'],
      ['Озеро Симко', 'г. Барри', 'Онтарио', 'lake', 'peninsula', 22, 13, 'fresh', 'clear', 2, 260, 1.32, ['perch', 'pike', 'trout_rainbow', 'bream'], 'Классическое канадское озеро с окунем.', 14, 'mist'],
      ['Озеро Онтарио', 'г. Кингстон', 'Онтарио', 'lake', 'twin_coves', 34, 12, 'fresh', 'clear', 3, 390, 1.46, ['salmon_king', 'trout_rainbow', 'pike', 'bass_largemouth'], 'Настоящее пресноводное море с лососем.', 28, 'rain'],
      ['Река Св. Лаврентия', 'г. Квебек', 'Квебек', 'river', 'delta_bridge', 28, 14, 'brackish', 'clear', 3, 520, 1.56, ['sturgeon', 'pike', 'zander', 'salmon_atlantic'], 'Величественный пролив и крупный осётр.', 46, 'mist'],
      ['Озеро Луиза', 'п. Банф', 'Альберта', 'lake', 'north_pier', 26, 7, 'fresh', 'crystal', 3, 640, 1.66, ['trout_rainbow', 'trout_brown', 'char_arctic', 'grayling'], 'Ледниковая бирюза среди снежных пиков.', 19, 'snow'],
      ['Озеро Морейн', 'п. Лейк-Луиз', 'Альберта', 'lake', 'east_bank', 28, 6, 'fresh', 'crystal', 3, 760, 1.74, ['trout_brown', 'char_arctic', 'grayling', 'salmon_atlantic'], 'Высокогорная чаша среди десяти вершин.', 22, 'mist'],
      ['Река Фрейзер', 'г. Ванкувер', 'Брит. Колумбия', 'river', 'delta_bridge', 32, 11, 'brackish', 'murky', 4, 960, 1.9, ['sturgeon', 'salmon_king', 'trout_rainbow', 'barramundi'], 'Река знаменитых белых осетров-гигантов.', 88, 'rain'],
      ['Озеро Виннипег', 'г. Гимли', 'Манитоба', 'lake', 'south_pier', 18, 13, 'fresh', 'murky', 4, 1120, 1.98, ['zander', 'pike', 'catfish_wels', 'carp_common'], 'Просторные волны и трофейный судак.', 44, 'rain'],
      ['Залив Фанди', 'г. Сент-Джон', 'Нью-Брансуик', 'bay', 'twin_coves', 30, 9, 'salt', 'clear', 4, 1340, 2.12, ['cod', 'mackerel', 'salmon_atlantic', 'halibut'], 'Рекордные океанские приливы и треска.', 52, 'mist'],
      ['Остров Принца Эдуарда', 'г. Шарлоттаун', 'Атлантика', 'bay', 'island_cove', 24, 12, 'salt', 'crystal', 4, 1520, 2.24, ['mackerel', 'cod', 'tuna_yellow', 'sardine'], 'Красные утёсы и стайная морская рыба.', 48, 'clear'],
      ['Река Юкон', 'г. Уайтхорс', 'Юкон', 'river', 'west_bank', 26, 7, 'fresh', 'crystal', 4, 1740, 2.38, ['salmon_king', 'grayling', 'pike', 'char_arctic'], 'Дикий северный край и мощная чавыча.', 45, 'mist'],
      ['Большое Невольничье', 'г. Йеллоунайф', 'Сев.-Зап. тер.', 'lake', 'north_pier', 44, 5, 'fresh', 'crystal', 5, 2060, 2.54, ['pike', 'char_arctic', 'grayling', 'taimen'], 'Огромная северная глубина и гигантская щука.', 62, 'snow'],
      ['Большое Медвежье', 'п. Делине', 'Сев.-Зап. тер.', 'lake', 'island_cove', 46, 3, 'fresh', 'crystal', 5, 2380, 2.72, ['char_arctic', 'trout_brown', 'grayling', 'legend_aurora_salmon'], 'Ледяное озеро за полярным кругом.', 78, 'snow'],
      ['Фьорд Сагеней', 'п. Тадуссак', 'Квебек', 'fjord', 'east_bank', 42, 6, 'salt', 'crystal', 5, 2680, 2.86, ['halibut', 'cod', 'salmon_atlantic', 'lantern_fish'], 'Глубокий тёмный фьорд и северный палтус.', 86, 'mist'],
      ['Пролив Хайда-Гуай', 'п. Куин-Шарлотт', 'Брит. Колумбия', 'lagoon', 'island_cove', 40, 8, 'salt', 'crystal', 5, 3120, 3.12, ['salmon_king', 'halibut', 'swordfish', 'tuna_yellow', 'legend_aurora_salmon'], 'Дикие острова Тихого океана на краю света.', 115, 'rain'],
    ]),
  },

  // ==================== 5. БРАЗИЛИЯ (16 водоёмов) ====================
  {
    id: 'br',
    code: 'BR',
    name: 'Бразилия',
    region: 'south_america',
    treeStyle: 'palm',
    defaultWeather: 'clear',
    palette: 'amazon',
    travelCost: 780,
    flavor: 'Изумрудные джунгли Амазонки, влажные болота Пантанала и тёплые океанские бухты.',
    signatureFishIds: ['piranha', 'dorado_river', 'arapaima', 'legend_emerald_leviathan'],
    waters: buildExtras('br', 1, 51400, [
      ['Болото Пантанала', 'г. Корумба', 'Мату-Гросу', 'marsh', 'west_bank', 8, 27, 'fresh', 'murky', 3, 0, 1.56, ['piranha', 'tilapia', 'catfish_small', 'dorado_river'], 'Знойные затоны с зубастыми пираньями.', 14, 'clear'],
      ['Озеро Жануари', 'г. Манаус', 'Амазонас', 'lake', 'island_cove', 12, 28, 'fresh', 'murky', 3, 280, 1.66, ['piranha', 'eel_electric', 'tilapia', 'catfish_small'], 'Гигантские кувшинки среди дикой сельвы.', 18, 'rain'],
      ['Река Риу-Негру', 'г. Манаус', 'Амазонас', 'river', 'east_bank', 22, 28, 'fresh', 'murky', 3, 420, 1.78, ['piranha', 'dorado_river', 'eel_electric', 'catfish_wels'], 'Тёмная как чай вода и резвые хищники.', 34, 'rain'],
      ['Река Парана', 'г. Фос-ду-Игуасу', 'Парана', 'river', 'delta_bridge', 24, 24, 'fresh', 'clear', 3, 560, 1.88, ['dorado_river', 'catfish_wels', 'carp_common', 'piranha'], 'Золотой дорадо в бурлящих струях реки.', 38, 'clear'],
      ['Старица Тапажос', 'г. Сантарен', 'Пара', 'river', 'west_bank', 18, 27, 'fresh', 'crystal', 4, 760, 2.0, ['dorado_river', 'arapaima', 'piranha', 'barramundi'], 'Белоснежный песок и чистейшая речная вода.', 68, 'clear'],
      ['Сенот Бонито', 'г. Бонито', 'Мату-Гросу-ду-Сул', 'cenote', 'south_pier', 16, 23, 'fresh', 'crystal', 4, 920, 2.12, ['cave_tetra', 'crystal_axolotl', 'dorado_river', 'legend_star_cenote'], 'Светящийся карстовый провал в джунглях.', 26, 'mist'],
      ['Река Шингу', 'г. Алтамира', 'Пара', 'river', 'peninsula', 20, 27, 'fresh', 'clear', 4, 1140, 2.22, ['dorado_river', 'eel_electric', 'arapaima', 'tigerfish'], 'Каменистые пороги и сильнейшие речные бойцы.', 76, 'clear'],
      ['Дельта Амазонки', 'г. Белен', 'Пара', 'river', 'delta_bridge', 28, 27, 'brackish', 'murky', 4, 1380, 2.38, ['arapaima', 'catfish_wels', 'barramundi', 'eel_electric'], 'Гигантская река, где вода пахнет океаном.', 112, 'rain'],
      ['Лагуна Патус', 'г. Порту-Алегри', 'Риу-Гранди', 'lagoon', 'north_pier', 14, 21, 'brackish', 'clear', 3, 1520, 2.42, ['barramundi', 'carp_common', 'tilapia', 'mackerel'], 'Просторная южная лагуна у тёплого ветра.', 34, 'clear'],
      ['Бухта Парати', 'г. Парати', 'Рио-де-Жанейро', 'bay', 'twin_coves', 22, 24, 'salt', 'crystal', 4, 1740, 2.58, ['mahi_mahi', 'clownfish', 'napoleon_wrasse', 'mackerel'], 'Колониальная гавань среди зелёных холмов.', 46, 'clear'],
      ['Архипелаг Ильябела', 'г. Ильябела', 'Сан-Паулу', 'bay', 'island_cove', 28, 24, 'salt', 'crystal', 4, 1960, 2.7, ['mahi_mahi', 'tuna_yellow', 'napoleon_wrasse', 'barramundi'], 'Тропический остров и стайный дорадо.', 62, 'clear'],
      ['Затон Мадейра', 'г. Порту-Велью', 'Рондония', 'marsh', 'east_bank', 18, 28, 'fresh', 'murky', 5, 2240, 2.86, ['arapaima', 'piranha', 'eel_electric', 'catfish_wels', 'legend_emerald_leviathan'], 'Здесь обитают настоящие чешуйчатые гиганты.', 140, 'rain'],
      ['Глубокая Амазонка', 'г. Икитос', 'Верхняя Амазония', 'river', 'delta_bridge', 32, 28, 'fresh', 'murky', 5, 2560, 3.02, ['arapaima', 'dorado_river', 'eel_electric', 'legend_emerald_leviathan'], 'Легендарный изумрудный левиафан в диких водах.', 165, 'rain'],
      ['Лагуна Натал', 'г. Натал', 'Атлантика', 'lagoon', 'south_pier', 26, 26, 'salt', 'crystal', 5, 2790, 3.12, ['mahi_mahi', 'tuna_yellow', 'swordfish', 'napoleon_wrasse'], 'Солнечные дюны и океанские хищники.', 94, 'clear'],
      ['Бухта Бузиос', 'г. Бузиос', 'Рио-де-Жанейро', 'bay', 'peninsula', 32, 24, 'salt', 'crystal', 5, 3120, 3.24, ['swordfish', 'tuna_yellow', 'mahi_mahi', 'legend_mirage_marlin'], 'Синий океан с охотой на быстрого марлина.', 138, 'clear'],
      ['Фернанду-ди-Норонья', 'о. Норонья', 'Атлантика', 'lagoon', 'island_cove', 42, 26, 'salt', 'crystal', 5, 3680, 3.55, ['swordfish', 'tuna_yellow', 'napoleon_wrasse', 'mahi_mahi', 'legend_mirage_marlin'], 'Затерянный архипелаг мировых рекордов.', 175, 'clear'],
    ]),
  },

  // ==================== 6. ЕГИПЕТ (16 водоёмов) ====================
  {
    id: 'eg',
    code: 'EG',
    name: 'Египет',
    region: 'africa',
    treeStyle: 'cactus',
    defaultWeather: 'clear',
    palette: 'desert',
    travelCost: 920,
    flavor: 'Золотые дюны, древний Нил, пустынные оазисы и коралловые глубины Красного моря.',
    signatureFishIds: ['nile_perch', 'tigerfish', 'desert_pupfish', 'legend_sun_oasis'],
    waters: buildExtras('eg', 1, 61400, [
      ['Оазис Сива', 'г. Сива', 'Ливийская пустыня', 'oasis', 'south_pier', 7, 26, 'fresh', 'crystal', 2, 0, 1.48, ['desert_pupfish', 'tilapia', 'carp_common', 'bluegill'], 'Изумрудный источник среди бесконечных барханов.', 10, 'clear'],
      ['Оазис Файюм', 'г. Эль-Файюм', 'Средний Египет', 'oasis', 'west_bank', 10, 25, 'fresh', 'clear', 2, 220, 1.56, ['tilapia', 'carp_common', 'catfish_small', 'desert_pupfish'], 'Древнее солёно-пресное озеро у садов.', 15, 'clear'],
      ['Река Нил (Луксор)', 'г. Луксор', 'Верхний Египет', 'river', 'east_bank', 18, 26, 'fresh', 'murky', 3, 420, 1.72, ['tilapia', 'nile_perch', 'catfish_small', 'tigerfish'], 'Спокойные воды мимо древних каменных храмов.', 42, 'clear'],
      ['Озеро Насер', 'г. Асуан', 'Нубия', 'lake', 'north_pier', 30, 27, 'fresh', 'clear', 4, 680, 1.94, ['nile_perch', 'tigerfish', 'tilapia', 'catfish_wels'], 'Знаменитое водохранилище нильского окуня.', 88, 'clear'],
      ['Оазис Бахария', 'п. Бавити', 'Западная пустыня', 'oasis', 'island_cove', 9, 28, 'fresh', 'crystal', 3, 820, 2.02, ['desert_pupfish', 'cave_tetra', 'tilapia', 'legend_sun_oasis'], 'Горячий ключ под ярким звёздным небом.', 18, 'clear'],
      ['Дельта Нила', 'г. Розетта', 'Средиземноморье', 'river', 'delta_bridge', 16, 23, 'brackish', 'murky', 3, 960, 2.1, ['barramundi', 'tilapia', 'mackerel', 'catfish_wels'], 'Место встречи великого Нила с морем.', 48, 'clear'],
      ['Оазис Дахла', 'г. Мут', 'Пустыня', 'spring', 'peninsula', 11, 30, 'fresh', 'crystal', 3, 1120, 2.18, ['desert_pupfish', 'crystal_axolotl', 'tilapia', 'legend_sun_oasis'], 'Тёплая пустынная вода и редкие виды.', 22, 'clear'],
      ['Асуанский затон', 'г. Асуан', 'Южный Египет', 'river', 'west_bank', 24, 27, 'fresh', 'clear', 4, 1340, 2.34, ['nile_perch', 'tigerfish', 'eel_electric', 'catfish_wels'], 'Гранитные пороги и мощная тигровая рыба.', 74, 'clear'],
      ['Лагуна Эль-Гуна', 'г. Эль-Гуна', 'Красное море', 'lagoon', 'twin_coves', 16, 26, 'salt', 'crystal', 4, 1580, 2.48, ['clownfish', 'mackerel', 'barramundi', 'napoleon_wrasse'], 'Тёплая бирюзовая лагуна среди кораллов.', 44, 'clear'],
      ['Бухта Хургады', 'г. Хургада', 'Красное море', 'bay', 'east_bank', 28, 25, 'salt', 'crystal', 4, 1790, 2.6, ['napoleon_wrasse', 'mahi_mahi', 'clownfish', 'tuna_yellow'], 'Ослепительно чистая вода и рифовые гиганты.', 68, 'clear'],
      ['Залив Шарм-эль-Шейх', 'г. Шарм', 'Синай', 'bay', 'island_cove', 34, 26, 'salt', 'crystal', 4, 2060, 2.76, ['napoleon_wrasse', 'tuna_yellow', 'mahi_mahi', 'swordfish'], 'Коралловая стена, уходящая прямо в бездну.', 92, 'clear'],
      ['Лагуна Дахаба', 'г. Дахаб', 'Синай', 'lagoon', 'north_pier', 38, 25, 'salt', 'crystal', 5, 2380, 2.94, ['swordfish', 'tuna_yellow', 'lantern_fish', 'napoleon_wrasse'], 'Глубокая синяя дыра Красного моря.', 112, 'clear'],
      ['Бухта Марса-Алам', 'г. Марса-Алам', 'Красное море', 'bay', 'south_pier', 32, 26, 'salt', 'crystal', 5, 2640, 3.08, ['mahi_mahi', 'tuna_yellow', 'barramundi', 'swordfish'], 'Дикие южные рифы вдали от городов.', 124, 'clear'],
      ['Нубийское море', 'г. Абу-Симбел', 'Южный Египет', 'lake', 'island_cove', 36, 28, 'fresh', 'clear', 5, 2940, 3.2, ['nile_perch', 'tigerfish', 'arapaima', 'legend_sun_oasis'], 'Солнечный рай для охоты за гигантским окунем.', 135, 'clear'],
      ['Мыс Рас-Мохаммед', 'п. Синай', 'Красное море', 'lagoon', 'peninsula', 44, 26, 'salt', 'crystal', 5, 3380, 3.4, ['swordfish', 'tuna_yellow', 'napoleon_wrasse', 'legend_mirage_marlin'], 'Сильные течения двух заливов и трофейный марлин.', 158, 'clear'],
      ['Коралловая бездна', 'о. Забаргад', 'Южное Красное море', 'bay', 'twin_coves', 48, 27, 'salt', 'crystal', 5, 3960, 3.75, ['swordfish', 'tuna_yellow', 'napoleon_wrasse', 'mahi_mahi', 'legend_mirage_marlin', 'legend_star_cenote'], 'Финальная экспедиция к сокровищам южных глубин.', 182, 'clear'],
    ]),
  },
];

const COUNTRY_ORDER = ['ru', 'no', 'ca', 'jp', 'br', 'eg'] as const;

const COUNTRY_PRICE_TIERS: Record<string, { costs: number[]; multRange: [number, number] }> = {
  ru: {
    costs: [0, 85, 130, 185, 250, 325, 410, 505, 610, 725, 850, 985, 1130, 1285, 1450, 1625, 1810, 2005, 2210, 2425],
    multRange: [0.72, 1.45],
  },
  no: {
    costs: [2750, 3000, 3260, 3530, 3810, 4100, 4400, 4710, 5030, 5360, 5700, 6050, 6410, 6780, 7160, 7550],
    multRange: [1.5, 2.05],
  },
  ca: {
    costs: [8100, 8550, 9020, 9510, 10020, 10550, 11100, 11670, 12260, 12870, 13500, 14150, 14820, 15510, 16220, 16950],
    multRange: [2.1, 2.65],
  },
  jp: {
    costs: [17900, 18700, 19550, 20450, 21400, 22400, 23450, 24550, 25700, 26900, 28150, 29450, 30800, 32200, 33650, 35150],
    multRange: [2.72, 3.3],
  },
  br: {
    costs: [36900, 38400, 39950, 41550, 43200, 44900, 46650, 48450, 50300, 52200, 54150, 56150, 58200, 60300, 62450, 64650],
    multRange: [3.38, 4.05],
  },
  eg: {
    costs: [67500, 70000, 72600, 75300, 78100, 81000, 84000, 87100, 90300, 93600, 97000, 100500, 104100, 107800, 111600, 116000],
    multRange: [4.15, 4.95],
  },
};

const ORDERED_COUNTRY_SEEDS: CountrySeed[] = [...COUNTRY_SEEDS].sort(
  (a, b) =>
    COUNTRY_ORDER.indexOf(a.id as (typeof COUNTRY_ORDER)[number]) -
    COUNTRY_ORDER.indexOf(b.id as (typeof COUNTRY_ORDER)[number]),
);

export const COUNTRIES: Country[] = ORDERED_COUNTRY_SEEDS.map((c) => ({
  id: c.id,
  code: c.code,
  name: c.name,
  region: c.region,
  treeStyle: c.treeStyle,
  defaultWeather: c.defaultWeather,
  palette: PALETTES[c.palette],
  travelCost: 0,
  flavor: c.flavor,
  signatureFishIds: c.signatureFishIds,
}));

export const WATERS: WaterBody[] = ORDERED_COUNTRY_SEEDS.flatMap((c) => {
  const tier = COUNTRY_PRICE_TIERS[c.id];
  const baseId = `${c.id}_1`;
  const sorted = [...c.waters].sort((a, b) => {
    if (a.id === baseId) return -1;
    if (b.id === baseId) return 1;
    if (a.difficulty !== b.difficulty) return a.difficulty - b.difficulty;
    return a.unlockCost - b.unlockCost;
  });
  const denom = Math.max(1, sorted.length - 1);
  return sorted.map((w, idx) => {
    const t = idx / denom;
    const priceMult = tier
      ? Number((tier.multRange[0] + (tier.multRange[1] - tier.multRange[0]) * t).toFixed(2))
      : w.priceMult;
    const unlockCost = tier ? (tier.costs[idx] ?? tier.costs[tier.costs.length - 1]) : w.unlockCost;
    return {
      ...w,
      countryId: c.id,
      unlockCost,
      priceMult,
      hasCave: false,
    };
  });
});

export const COUNTRY_BY_ID: Record<string, Country> = Object.fromEntries(
  COUNTRIES.map((c) => [c.id, c]),
);

export const WATER_BY_ID: Record<string, WaterBody> = Object.fromEntries(
  WATERS.map((w) => [w.id, w]),
);

export const WATERS_BY_COUNTRY: Record<string, WaterBody[]> = {};
for (const w of WATERS) {
  if (!WATERS_BY_COUNTRY[w.countryId]) WATERS_BY_COUNTRY[w.countryId] = [];
  WATERS_BY_COUNTRY[w.countryId].push(w);
}
