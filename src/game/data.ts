export type CompanionKind = 'quadruped' | 'bird' | 'aquatic' | 'biped' | 'reptile' | 'dragon';
export type TreeStyle = 'sakura' | 'pine' | 'palm' | 'olive' | 'cypress' | 'maple' | 'acacia';

export interface BiomePalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  fog: string;
  sunColor: string;
  sunElevationDeg: number;
  sunAzimuthDeg: number;
  hemiSky: string;
  hemiGround: string;
  rimColor: string;
  groundPrimary: string;
  groundSecondary: string;
  groundPath: string;
  cliffColor: string;
  waterColor: string;
  waterFoam: string;
  treePrimary: string;
  treeSecondary: string;
  roofColor: string;
  wallColor: string;
  crystalColor: string;
  particleColor: string;
  treeStyle: TreeStyle;
  accent: string;
  exposure: number;
}

export interface PlanetData {
  id: string;
  name: string;
  englishName: string;
  language: string;
  locale: string;
  flag: string;
  assistantId: string;
  unlockCost: number;
  biome: BiomePalette;
  studyCards: { word: string; reading: string; meaning: string }[];
}

export interface AssistantData {
  id: string;
  name: string;
  species: string;
  speciesZh: string;
  kind: CompanionKind;
  color: string;
  color2: string;
  accent: string;
  ears: 'pointed' | 'round' | 'long' | 'small' | 'horn' | 'tufted' | 'none';
  tail: 'bushy' | 'thin' | 'puff' | 'tiny' | 'spiky' | 'fin' | 'fan' | 'none';
  trait: string;
}

export interface BuildingDef {
  id: string;
  name: string;
  cost: number;
  incomePerSec: number;
  position: [number, number];
  rotationY: number;
  kind: 'cottage' | 'windmill' | 'observatory' | 'conservatory' | 'lanternPlaza' | 'archway';
}

export const BUILDINGS: BuildingDef[] = [
  { id: 'cottage', name: '海風小屋', cost: 80, incomePerSec: 1.5, position: [-8.5, -5.5], rotationY: 0.65, kind: 'cottage' },
  { id: 'windmill', name: '晴空風車', cost: 160, incomePerSec: 3.2, position: [9.5, -6.5], rotationY: -0.75, kind: 'windmill' },
  { id: 'conservatory', name: '溫室花房', cost: 280, incomePerSec: 5.5, position: [-11.5, 4.5], rotationY: 1.15, kind: 'conservatory' },
  { id: 'observatory', name: '星象觀測塔', cost: 460, incomePerSec: 9.0, position: [12.0, 3.0], rotationY: -1.1, kind: 'observatory' },
  { id: 'archway', name: '朝陽鳥居門', cost: 680, incomePerSec: 13.0, position: [0.0, 11.2], rotationY: 0, kind: 'archway' },
  { id: 'lanternPlaza', name: '量子燈塔', cost: 980, incomePerSec: 19.0, position: [-2.0, -11.5], rotationY: 0.25, kind: 'lanternPlaza' },
];

export const ASSISTANTS: Record<string, AssistantData> = {
  lupus: { id: 'lupus', name: 'Lupus', species: 'wolf', speciesZh: '蒼狼', kind: 'quadruped', color: '#8fa3b8', color2: '#eef4fa', accent: '#38bdf8', ears: 'pointed', tail: 'bushy', trait: '勇敢' },
  felis: { id: 'felis', name: 'Felis', species: 'cat', speciesZh: '暖橘貓', kind: 'quadruped', color: '#eb9754', color2: '#fff4e4', accent: '#f472b6', ears: 'pointed', tail: 'thin', trait: '好奇' },
  delphinus: { id: 'delphinus', name: 'Delphinus', species: 'dolphin', speciesZh: '海豚', kind: 'aquatic', color: '#45a7db', color2: '#eaf7ff', accent: '#2dd4bf', ears: 'none', tail: 'fin', trait: '友善' },
  simia: { id: 'simia', name: 'Simia', species: 'monkey', speciesZh: '赤猿', kind: 'biped', color: '#b57b4a', color2: '#f4dfbe', accent: '#f59e0b', ears: 'round', tail: 'thin', trait: '調皮' },
  ursus: { id: 'ursus', name: 'Ursus', species: 'bear', speciesZh: '褐熊', kind: 'quadruped', color: '#80573d', color2: '#e4cca8', accent: '#fbbf24', ears: 'round', tail: 'tiny', trait: '穩重' },
  vulpes: { id: 'vulpes', name: 'Vulpes', species: 'fox', speciesZh: '赤狐', kind: 'quadruped', color: '#e16f38', color2: '#ffebd8', accent: '#fb923c', ears: 'pointed', tail: 'bushy', trait: '機智' },
  maritimus: { id: 'maritimus', name: 'Maritimus', species: 'polar bear', speciesZh: '雪熊', kind: 'quadruped', color: '#e9f2f9', color2: '#c5dced', accent: '#38bdf8', ears: 'round', tail: 'tiny', trait: '冷靜' },
  draco: { id: 'draco', name: 'Draco', species: 'dragon', speciesZh: '曦龍', kind: 'dragon', color: '#c44536', color2: '#ffd97d', accent: '#fb7185', ears: 'horn', tail: 'spiky', trait: '威嚴' },
  camelus: { id: 'camelus', name: 'Camelus', species: 'camel', speciesZh: '沙駝', kind: 'quadruped', color: '#d9a462', color2: '#f6ebd5', accent: '#eab308', ears: 'small', tail: 'thin', trait: '堅毅' },
  crocodylus: { id: 'crocodylus', name: 'Crocodylus', species: 'crocodile', speciesZh: '翡翠鱷', kind: 'reptile', color: '#4d9053', color2: '#d5e6be', accent: '#34d399', ears: 'none', tail: 'spiky', trait: '耐心' },
  aquila: { id: 'aquila', name: 'Aquila', species: 'eagle', speciesZh: '金鷲', kind: 'bird', color: '#8a6f52', color2: '#f3e7d3', accent: '#f59e0b', ears: 'none', tail: 'fan', trait: '銳利' },
  equus: { id: 'equus', name: 'Equus', species: 'horse', speciesZh: '馳馬', kind: 'quadruped', color: '#b48763', color2: '#f4e4ce', accent: '#f59e0b', ears: 'pointed', tail: 'bushy', trait: '自由' },
  lepus: { id: 'lepus', name: 'Lepus', species: 'rabbit', speciesZh: '雪兔', kind: 'quadruped', color: '#ece5d8', color2: '#ffffff', accent: '#4ade80', ears: 'long', tail: 'puff', trait: '敏捷' },
  bison: { id: 'bison', name: 'Bison', species: 'bison', speciesZh: '岩牛', kind: 'quadruped', color: '#704b32', color2: '#c8a57a', accent: '#ea580c', ears: 'small', tail: 'thin', trait: '力量' },
  lynx: { id: 'lynx', name: 'Lynx', species: 'lynx', speciesZh: '山貓', kind: 'quadruped', color: '#cb995f', color2: '#f5e2c6', accent: '#38bdf8', ears: 'tufted', tail: 'tiny', trait: '獨立' },
  ovis: { id: 'ovis', name: 'Ovis', species: 'sheep', speciesZh: '雲羊', kind: 'quadruped', color: '#f3ece0', color2: '#dcd0be', accent: '#fb7185', ears: 'small', tail: 'puff', trait: '溫馴' },
  alcedo: { id: 'alcedo', name: 'Alcedo', species: 'kingfisher', speciesZh: '翠鳥', kind: 'bird', color: '#1b8fb8', color2: '#f59e0b', accent: '#22d3ee', ears: 'none', tail: 'fan', trait: '精準' },
  giraffa: { id: 'giraffa', name: 'Giraffa', species: 'giraffe', speciesZh: '金頸鹿', kind: 'quadruped', color: '#e5b158', color2: '#8a5932', accent: '#f59e0b', ears: 'small', tail: 'thin', trait: '高瞻' },
  phoenix: { id: 'phoenix', name: 'Phoenix', species: 'peacock', speciesZh: '蒼鳳', kind: 'bird', color: '#18968f', color2: '#ffd966', accent: '#facc15', ears: 'none', tail: 'fan', trait: '華麗' },
  orca: { id: 'orca', name: 'Orca', species: 'orca', speciesZh: '星鯨', kind: 'aquatic', color: '#21314d', color2: '#f4f7fb', accent: '#f472b6', ears: 'none', tail: 'fin', trait: '睿智' },
};

const B_MEADOW: BiomePalette = {
  skyTop: '#2468a8',
  skyMid: '#68b4dc',
  skyHorizon: '#f8dfc2',
  fog: '#eed8be',
  sunColor: '#ffe7be',
  sunElevationDeg: 22,
  sunAzimuthDeg: 36,
  hemiSky: '#b7dcf8',
  hemiGround: '#6e7e4f',
  rimColor: '#ffd4a6',
  groundPrimary: '#5e9649',
  groundSecondary: '#7fb257',
  groundPath: '#cbb792',
  cliffColor: '#8d8376',
  waterColor: '#2aa6ba',
  waterFoam: '#e4f7fa',
  treePrimary: '#3f7d41',
  treeSecondary: '#6fa64f',
  roofColor: '#c45a3d',
  wallColor: '#f2e8d5',
  crystalColor: '#36c9e8',
  particleColor: '#fff2cc',
  treeStyle: 'pine',
  accent: '#38bdf8',
  exposure: 1.05,
};

const B_SAKURA: BiomePalette = {
  skyTop: '#3660a6',
  skyMid: '#8fb4e0',
  skyHorizon: '#fbd9cb',
  fog: '#f2d5cb',
  sunColor: '#ffe2c2',
  sunElevationDeg: 18,
  sunAzimuthDeg: -32,
  hemiSky: '#d9d8fa',
  hemiGround: '#826e5c',
  rimColor: '#ffc8d6',
  groundPrimary: '#769f58',
  groundSecondary: '#9ab668',
  groundPath: '#d5c1a4',
  cliffColor: '#7f787a',
  waterColor: '#329ab8',
  waterFoam: '#fdeff3',
  treePrimary: '#f4a2b8',
  treeSecondary: '#ffd2df',
  roofColor: '#3a4b63',
  wallColor: '#f6eee4',
  crystalColor: '#f472b6',
  particleColor: '#ffd1de',
  treeStyle: 'sakura',
  accent: '#f472b6',
  exposure: 1.04,
};

const B_TURQUOISE: BiomePalette = {
  skyTop: '#1674a6',
  skyMid: '#48b7d4',
  skyHorizon: '#e9f4e4',
  fog: '#cbe7ec',
  sunColor: '#fff3d4',
  sunElevationDeg: 28,
  sunAzimuthDeg: 24,
  hemiSky: '#aef0ff',
  hemiGround: '#8c9c78',
  rimColor: '#d9faff',
  groundPrimary: '#5f9e5f',
  groundSecondary: '#dfd0a5',
  groundPath: '#e6d8b8',
  cliffColor: '#9c927d',
  waterColor: '#13b6c6',
  waterFoam: '#f0fdff',
  treePrimary: '#368a4d',
  treeSecondary: '#69b052',
  roofColor: '#3f769e',
  wallColor: '#f5f1e8',
  crystalColor: '#22d3ee',
  particleColor: '#e4fcff',
  treeStyle: 'palm',
  accent: '#0ea5e9',
  exposure: 1.06,
};

const B_SUNSET_CANYON: BiomePalette = {
  skyTop: '#4c3e75',
  skyMid: '#b56a6a',
  skyHorizon: '#f8be81',
  fog: '#df9d73',
  sunColor: '#ffcb88',
  sunElevationDeg: 14,
  sunAzimuthDeg: 45,
  hemiSky: '#d9b5c4',
  hemiGround: '#8a5b3b',
  rimColor: '#ffb570',
  groundPrimary: '#c98a55',
  groundSecondary: '#a96c45',
  groundPath: '#dfbc92',
  cliffColor: '#9a5a3a',
  waterColor: '#2b8b9e',
  waterFoam: '#f7e6cf',
  treePrimary: '#4d7c3e',
  treeSecondary: '#7e9b4a',
  roofColor: '#b9482e',
  wallColor: '#f3e1c9',
  crystalColor: '#f59e0b',
  particleColor: '#ffe0a3',
  treeStyle: 'acacia',
  accent: '#f59e0b',
  exposure: 1.02,
};

const B_ALPINE: BiomePalette = {
  skyTop: '#234a85',
  skyMid: '#6b9ed1',
  skyHorizon: '#dbe9f7',
  fog: '#cfe0f0',
  sunColor: '#fff1db',
  sunElevationDeg: 19,
  sunAzimuthDeg: -48,
  hemiSky: '#c6e0fa',
  hemiGround: '#7b8aa0',
  rimColor: '#d9edff',
  groundPrimary: '#dce7f2',
  groundSecondary: '#b7cde0',
  groundPath: '#8d99a8',
  cliffColor: '#667486',
  waterColor: '#2b8db8',
  waterFoam: '#f0f7ff',
  treePrimary: '#2f6354',
  treeSecondary: '#dce9f2',
  roofColor: '#364d68',
  wallColor: '#eef2f7',
  crystalColor: '#60a5fa',
  particleColor: '#e8f5ff',
  treeStyle: 'pine',
  accent: '#38bdf8',
  exposure: 1.01,
};

const B_AUTUMN: BiomePalette = {
  skyTop: '#2d538a',
  skyMid: '#7d98c2',
  skyHorizon: '#f8cc9c',
  fog: '#e7c3a0',
  sunColor: '#ffdbb0',
  sunElevationDeg: 16,
  sunAzimuthDeg: 28,
  hemiSky: '#d4dcef',
  hemiGround: '#87603e',
  rimColor: '#ffcf98',
  groundPrimary: '#988b43',
  groundSecondary: '#c4833d',
  groundPath: '#ceb894',
  cliffColor: '#7a695b',
  waterColor: '#387ea3',
  waterFoam: '#faebd6',
  treePrimary: '#d9612f',
  treeSecondary: '#eba234',
  roofColor: '#4e4844',
  wallColor: '#f3e7d4',
  crystalColor: '#fb923c',
  particleColor: '#ffca7a',
  treeStyle: 'maple',
  accent: '#f97316',
  exposure: 1.03,
};

const B_TWILIGHT_GARDEN: BiomePalette = {
  skyTop: '#1d2b5c',
  skyMid: '#5e569e',
  skyHorizon: '#eaa8b4',
  fog: '#8b7ea8',
  sunColor: '#ffc8b4',
  sunElevationDeg: 13,
  sunAzimuthDeg: -22,
  hemiSky: '#b7b3f5',
  hemiGround: '#4e556e',
  rimColor: '#e4b3ff',
  groundPrimary: '#45765c',
  groundSecondary: '#658c6c',
  groundPath: '#b5a99c',
  cliffColor: '#5c5b74',
  waterColor: '#3179a6',
  waterFoam: '#e4d8f8',
  treePrimary: '#9d6bc4',
  treeSecondary: '#df9ce8',
  roofColor: '#363259',
  wallColor: '#e9e4f2',
  crystalColor: '#c084fc',
  particleColor: '#f7d9ff',
  treeStyle: 'cypress',
  accent: '#a855f7',
  exposure: 1.08,
};

export const PLANETS: PlanetData[] = [
  {
    id: 'earth', name: '英國翡翠原', englishName: 'Emerald Albion', language: 'English', locale: 'en-GB', flag: '🇬🇧', assistantId: 'lupus', unlockCost: 0, biome: B_MEADOW,
    studyCards: [
      { word: 'Horizon', reading: '/həˈraɪ.zən/', meaning: '地平線' },
      { word: 'Sanctuary', reading: '/ˈsæŋk.tʃʊə.ri/', meaning: '聖所 / 避難所' },
      { word: 'Meadow', reading: '/ˈmed.əʊ/', meaning: '草甸' },
    ],
  },
  {
    id: 'mars', name: '日本櫻花峰', englishName: 'Sakura Ridge', language: 'Japanese', locale: 'ja-JP', flag: '🇯🇵', assistantId: 'felis', unlockCost: 120, biome: B_SAKURA,
    studyCards: [
      { word: '桜 (さくら)', reading: 'sakura', meaning: '櫻花' },
      { word: '風 (かぜ)', reading: 'kaze', meaning: '微風' },
      { word: '光 (ひかり)', reading: 'hikari', meaning: '光芒' },
    ],
  },
  {
    id: 'ocean', name: '法國蔚藍灣', englishName: 'Azure Cove', language: 'French', locale: 'fr-FR', flag: '🇫🇷', assistantId: 'delphinus', unlockCost: 260, biome: B_TURQUOISE,
    studyCards: [
      { word: 'Vague', reading: '/vaɡ/', meaning: '海浪' },
      { word: 'Soleil', reading: '/sɔ.lɛj/', meaning: '太陽' },
      { word: 'Étoile', reading: '/e.twal/', meaning: '星星' },
    ],
  },
  {
    id: 'jungle', name: '西班牙曦谷', englishName: 'Sol Canyon', language: 'Spanish', locale: 'es-ES', flag: '🇪🇸', assistantId: 'simia', unlockCost: 420, biome: B_SUNSET_CANYON,
    studyCards: [
      { word: 'Brisa', reading: 'bree-sa', meaning: '清風' },
      { word: 'Aventura', reading: 'a-ven-too-ra', meaning: '冒險' },
      { word: 'Cielo', reading: 'sye-lo', meaning: '天空' },
    ],
  },
  {
    id: 'planet05', name: '德國雪松嶺', englishName: 'Alpine Pine', language: 'German', locale: 'de-DE', flag: '🇩🇪', assistantId: 'ursus', unlockCost: 620, biome: B_ALPINE,
    studyCards: [
      { word: 'Gipfel', reading: 'gip-fel', meaning: '山峰' },
      { word: 'Schnee', reading: 'shnay', meaning: '白雪' },
      { word: 'Wald', reading: 'vahlt', meaning: '森林' },
    ],
  },
  {
    id: 'planet06', name: '意大利金楓坡', englishName: 'Amber Terrace', language: 'Italian', locale: 'it-IT', flag: '🇮🇹', assistantId: 'vulpes', unlockCost: 860, biome: B_AUTUMN,
    studyCards: [
      { word: 'Tramonto', reading: 'tra-mon-to', meaning: '日落' },
      { word: 'Collina', reading: 'col-lee-na', meaning: '山丘' },
      { word: 'Vento', reading: 'ven-to', meaning: '風' },
    ],
  },
  {
    id: 'planet07', name: '俄羅斯極光原', englishName: 'Frost Tundra', language: 'Russian', locale: 'ru-RU', flag: '🇷🇺', assistantId: 'maritimus', unlockCost: 1120, biome: B_ALPINE,
    studyCards: [
      { word: 'Звезда', reading: 'zvez-da', meaning: '星星' },
      { word: 'Север', reading: 'se-ver', meaning: '北方' },
    ],
  },
  {
    id: 'planet08', name: '韓國暮光苑', englishName: 'Twilight Garden', language: 'Korean', locale: 'ko-KR', flag: '🇰🇷', assistantId: 'draco', unlockCost: 1400, biome: B_TWILIGHT_GARDEN,
    studyCards: [
      { word: '하늘', reading: 'haneul', meaning: '天空' },
      { word: '바람', reading: 'baram', meaning: '風' },
    ],
  },
  {
    id: 'planet09', name: '泰國金沙嶼', englishName: 'Golden Sands', language: 'Thai', locale: 'th-TH', flag: '🇹🇭', assistantId: 'camelus', unlockCost: 1700, biome: B_SUNSET_CANYON,
    studyCards: [{ word: 'ทะเล', reading: 'tha-le', meaning: '大海' }],
  },
  {
    id: 'planet10', name: '越南碧波島', englishName: 'Jade Lagoon', language: 'Vietnamese', locale: 'vi-VN', flag: '🇻🇳', assistantId: 'crocodylus', unlockCost: 2050, biome: B_TURQUOISE,
    studyCards: [{ word: 'Sông', reading: 'song', meaning: '河流' }],
  },
  {
    id: 'planet11', name: '印度琥珀丘', englishName: 'Saffron Hills', language: 'Hindi', locale: 'hi-IN', flag: '🇮🇳', assistantId: 'aquila', unlockCost: 2450, biome: B_AUTUMN,
    studyCards: [{ word: 'सूरज', reading: 'sooraj', meaning: '太陽' }],
  },
  {
    id: 'planet12', name: '阿拉伯曙光谷', englishName: 'Dawn Dunes', language: 'Arabic', locale: 'ar-SA', flag: '🇸🇦', assistantId: 'equus', unlockCost: 2900, biome: B_SUNSET_CANYON,
    studyCards: [{ word: 'قمر', reading: 'qamar', meaning: '月亮' }],
  },
  {
    id: 'planet13', name: '巴西翠林岸', englishName: 'Verde Coast', language: 'Portuguese', locale: 'pt-BR', flag: '🇧🇷', assistantId: 'lepus', unlockCost: 3400, biome: B_MEADOW,
    studyCards: [{ word: 'Floresta', reading: 'flo-res-ta', meaning: '雨林' }],
  },
  {
    id: 'planet14', name: '墨西哥赤岩境', englishName: 'Red Mesa', language: 'Spanish (MX)', locale: 'es-MX', flag: '🇲🇽', assistantId: 'bison', unlockCost: 3950, biome: B_SUNSET_CANYON,
    studyCards: [{ word: 'Sol', reading: 'sol', meaning: '陽光' }],
  },
  {
    id: 'planet15', name: '希臘白崖灣', englishName: 'Aegean Cliff', language: 'Greek', locale: 'el-GR', flag: '🇬🇷', assistantId: 'lynx', unlockCost: 4550, biome: B_TURQUOISE,
    studyCards: [{ word: 'Θάλασσα', reading: 'thalassa', meaning: '海洋' }],
  },
  {
    id: 'planet16', name: '土耳其彩霞岩', englishName: 'Rose Spire', language: 'Turkish', locale: 'tr-TR', flag: '🇹🇷', assistantId: 'ovis', unlockCost: 5200, biome: B_SAKURA,
    studyCards: [{ word: 'Gökyüzü', reading: 'gok-yu-zu', meaning: '天空' }],
  },
  {
    id: 'planet17', name: '北歐蒼穹峰', englishName: 'Nordic Crest', language: 'Swedish', locale: 'sv-SE', flag: '🇸🇪', assistantId: 'alcedo', unlockCost: 5900, biome: B_ALPINE,
    studyCards: [{ word: 'Fjäll', reading: 'fyell', meaning: '雪山' }],
  },
  {
    id: 'planet18', name: '澳洲紅土台', englishName: 'Ochre Ridge', language: 'English (AU)', locale: 'en-AU', flag: '🇦🇺', assistantId: 'giraffa', unlockCost: 6650, biome: B_AUTUMN,
    studyCards: [{ word: 'Reef', reading: '/riːf/', meaning: '珊瑚礁' }],
  },
  {
    id: 'planet19', name: '非洲金草原', englishName: 'Savanna Gold', language: 'Swahili', locale: 'sw-KE', flag: '🇰🇪', assistantId: 'phoenix', unlockCost: 7450, biome: B_SUNSET_CANYON,
    studyCards: [{ word: 'Jua', reading: 'joo-ah', meaning: '太陽' }],
  },
  {
    id: 'planet20', name: '中原紫雲境', englishName: 'Celestial Cloud', language: 'Cantonese', locale: 'zh-HK', flag: '🇭🇰', assistantId: 'orca', unlockCost: 8300, biome: B_TWILIGHT_GARDEN,
    studyCards: [
      { word: '晴空萬里', reading: 'cing4 hung1 maan6 lei5', meaning: 'Clear boundless sky' },
      { word: '曙光', reading: 'cyu5 gwong1', meaning: 'First light of dawn' },
    ],
  },
];

export const COMPANION_LINES: Record<'greet' | 'talk' | 'feed' | 'build' | 'study' | 'mutate' | 'robot', string[]> = {
  greet: [
    '今日陽光真好，{name} 喺 {planet} 等緊你！',
    '試下撳「狩獵挑戰」，一齊奔跑衝刺賺 AENO！',
    '遠處嘅海風吹到成片草都在搖，你睇下～',
  ],
  talk: [
    '學多幾個 {language} 單字，文明探索會更快。',
    '喺空地起風車同觀測塔，成個山谷就會生機勃勃！',
    '拖動畫面可以環繞睇日落光影，撳 H 可以隱藏介面影靚相。',
  ],
  feed: [
    '好味道呀～{name} 開心到跳起！',
    '能量滿格！{name} 同你既默契又升咗一級。',
  ],
  build: [
    '新建築已經落成，成座島嶼既輪廓更立體喇！',
    '每棟建築都會自動為你帶嚟 AENO 收益。',
  ],
  study: [
    '記熟呢個 {language} 詞彙，探索加成即時提升！',
    '發音唔錯，繼續保持！',
  ],
  mutate: [
    '基因能量湧動！{name} 嘅外型光環進化咗！',
    'DNA 序列完成重組，散發更耀眼既晨光。',
  ],
  robot: [
    '無人巡邏機已出發！佢會圍住聖所幫你採集資源。',
    '睇下天上閃閃發光既探索機，正係搵緊新寶藏。',
  ],
};

export function getPlanet(id: string): PlanetData {
  return PLANETS.find((p) => p.id === id) || PLANETS[0];
}

export function getAssistant(planet: PlanetData): AssistantData {
  return ASSISTANTS[planet.assistantId] || ASSISTANTS.lupus;
}

export function pickCompanionLine(key: keyof typeof COMPANION_LINES, planet: PlanetData, assistant: AssistantData): string {
  const pool = COMPANION_LINES[key];
  const raw = pool[Math.floor(Math.random() * pool.length)];
  return raw
    .replace(/{name}/g, assistant.name)
    .replace(/{planet}/g, planet.name)
    .replace(/{language}/g, planet.language);
}
