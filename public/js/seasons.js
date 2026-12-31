// js/seasons.js — P0 四季星球地基（v31）
// 每個星球固定一個季節：data.js PLANETS[].season 明確指定；
// 未指定／未知值按星球 id 穩定散列回退，唔會每次入場隨機變。
// v32 天空光照包：每季 light 參數（太陽色/強度/仰角/方位、半球光、rim、
// 霧距、地平線暖色、曝光、天頂深淺、雲染色）＋花田色板/強度，全部入呢張表，
// world3d/main/terrain/clouds 只讀表，唔再各自寫死。
// 只影響畫面：唔改玩法、經濟、存檔格式、星球解鎖。

export const SEASON_ORDER = ["winter", "spring", "summer", "autumn"];

export const SEASONS = {
  winter: {
    id: "winter", label: "冬天", emoji: "❄️",
    sky: "#1d64c2", horizon: "#4b8fd6", ground: "#a9bed4", groundSide: "#7d93b3", // v99 雪地壓暗藍灰，白髮/金框/黑影都有對比，唔再一片白
    accent: "#5f96c4", fog: "#4b8fd6",
    treeline: [0x264b5e, 0x3f6885, 0x628aa8],
    treeMix: { pine: 0.72, sakura: 0.04, leaf: 0.24 },
    leaf: [0x2f6b57, 0x3d7d64, 0x9fc9d8], leafDark: 0x274f49, leafLight: 0xdff2fb,
    flowerCount: 10, grassCount: 70, grassTint: 0xcfe2ee,
    light: { sun: 0xfff1dd, sunI: 2.75, elev: 25, azim: -18, hemiSky: 0xa4c2ea, hemiGround: 0x655b8a, hemiI: 1.25, rim: 0x94b8f0, rimI: 0.65, fogNear: 120, fogFar: 380, horizonWarm: 0x8cc2f2, exposure: 0.66, skyTopMul: 0.76, cloudTint: 0xe6f2ff }, // v99 冬天仰角13→25°，影長約2.1倍身高（≤2.5），遠霧推遠唔洗白成片
    flowers: [0xffffff, 0xdceeff, 0xffd6e8, 0xb9a7e6], flowerStrength: 0.25,
    particle: { kind: "snow", count: 900, color: 0xffffff, size: 0.14, fall: 1.15, sway: 0.55 },
    roofSnow: true, groundSnow: true
  },
  spring: {
    id: "spring", label: "春天", emoji: "🌸",
    sky: "#2f90e6", horizon: "#c2e4fb", ground: "#58b368", groundSide: "#4da35e",
    accent: "#f49ac1", fog: "#c6e5f8",
    treeline: [0x2f6b51, 0x4f8d72, 0x8db8a2],
    treeMix: { pine: 0.08, sakura: 0.68, leaf: 0.24 },
    leaf: [0x57c46a, 0x7ed957, 0x3fae5a], leafDark: 0x2c7a3f, leafLight: 0xbdf0a0,
    flowerCount: 56, grassCount: 340, grassTint: 0xffffff,
    light: { sun: 0xfff3df, sunI: 3.5, elev: 17, azim: 0, hemiSky: 0xd9ddff, hemiGround: 0x77648c, hemiI: 1.5, rim: 0xffd9e8, rimI: 0.5, fogNear: 82, fogFar: 260, horizonWarm: 0xffeef4, exposure: 0.72, skyTopMul: 0.80, cloudTint: 0xfff5f8 },
    flowers: [0xff8fb8, 0xf2d06b, 0xffffff, 0xb9a7e6], flowerStrength: 0.88,
    particle: { kind: "petal", count: 520, color: 0xffc7dd, size: 0.16, fall: 0.55, sway: 1.15 },
    roofSnow: false, groundSnow: false
  },
  summer: {
    id: "summer", label: "夏天", emoji: "☀️",
    sky: "#1f7fe3", horizon: "#b8e3fc", ground: "#3f9e4d", groundSide: "#379146",
    accent: "#ffb703", fog: "#bce4fa",
    treeline: [0x286144, 0x427c5e, 0x7ca792],
    treeMix: { pine: 0.12, sakura: 0.08, leaf: 0.80 },
    leaf: [0x2f9e4f, 0x3fae5a, 0x57c46a], leafDark: 0x256b3a, leafLight: 0x9be15d,
    flowerCount: 44, grassCount: 320, grassTint: 0xeaffd0,
    light: { sun: 0xfff7e0, sunI: 3.9, elev: 26, azim: 14, hemiSky: 0xbfe3ff, hemiGround: 0x5f7a4a, hemiI: 1.35, rim: 0xbfe8ff, rimI: 0.45, fogNear: 88, fogFar: 270, horizonWarm: 0xeaf6ff, exposure: 0.70, skyTopMul: 0.78, cloudTint: 0xffffff },
    flowers: [0xff6b9d, 0xffd166, 0xffffff, 0xff8c69], flowerStrength: 0.72,
    particle: { kind: "pollen", count: 260, color: 0xfff3a3, size: 0.09, fall: 0.22, sway: 0.8 },
    roofSnow: false, groundSnow: false
  },
  autumn: {
    id: "autumn", label: "秋天", emoji: "🍂",
    sky: "#4f86c6", horizon: "#ebd3b3", ground: "#b7793f", groundSide: "#a66a36",
    accent: "#e4572e", fog: "#e5cfb2",
    treeline: [0x6d4230, 0x965e3d, 0xb88f68],
    treeMix: { pine: 0.18, sakura: 0.02, leaf: 0.80 },
    leaf: [0xe07a3f, 0xf2a65a, 0xc94f30], leafDark: 0x8b3a24, leafLight: 0xffc46b,
    flowerCount: 18, grassCount: 180, grassTint: 0xf0c98a,
    light: { sun: 0xffdfae, sunI: 3.3, elev: 12, azim: -26, hemiSky: 0xd8c2ff, hemiGround: 0x7a4a35, hemiI: 1.45, rim: 0xffb37a, rimI: 0.65, fogNear: 75, fogFar: 245, horizonWarm: 0xffdeb0, exposure: 0.74, skyTopMul: 0.80, cloudTint: 0xffe8cc },
    flowers: [0xe4572e, 0xf2a65a, 0xf5e6c8, 0xc94f30], flowerStrength: 0.5,
    particle: { kind: "leaf", count: 420, color: 0xf2a65a, size: 0.15, fall: 0.7, sway: 1.3 },
    roofSnow: false, groundSnow: false
  }
};

export function seasonForPlanet(planet) {
  // 驗收／手機對照：?season=winter|spring|summer|autumn 臨時覆蓋，唔改存檔。
  try {
    const q = new URLSearchParams(globalThis.location?.search || "").get("season");
    if (q && SEASONS[q]) return SEASONS[q];
  } catch {}
  if (planet && SEASONS[planet.season]) return SEASONS[planet.season];
  let h = 2166136261;
  for (const ch of String((planet && planet.id) || "earth")) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return SEASONS[SEASON_ORDER[Math.abs(h) % SEASON_ORDER.length]];
}

// 回傳帶季節色板嘅星球副本（唔改 data.js 原物件，唔影響存檔／邏輯）。
export function seasonalPlanet(planet) {
  const season = seasonForPlanet(planet);
  return {
    ...planet,
    season: season.id,
    seasonDef: season,
    sky: season.sky,
    ground: season.ground,
    accent: planet.accent || season.accent
  };
}
