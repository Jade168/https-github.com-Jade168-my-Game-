// js/seasons.js — P0 四季星球地基（v31）
// 每個星球固定一個季節：data.js PLANETS[].season 明確指定；
// 未指定／未知值按星球 id 穩定散列回退，唔會每次入場隨機變。
// P1 先完整驗證 winter（雪屋星）＋ spring（櫻花星）；summer/autumn 已有
// 色板／粒子／樹種參數地基，後續逐季加深裝飾時唔使改架構。
// 只影響畫面：唔改玩法、經濟、存檔格式、星球解鎖。

export const SEASON_ORDER = ["winter", "spring", "summer", "autumn"];

export const SEASONS = {
  winter: {
    id: "winter", label: "冬天", emoji: "❄️",
    sky: "#9fc7e8", horizon: "#eaf4ff", ground: "#eef5fc", groundSide: "#dbe9f5",
    accent: "#7fb6d9", fog: "#e6f0fa",
    treeline: [0x496b84, 0x7193b4, 0xa9c3dc],
    treeMix: { pine: 0.72, sakura: 0.04, leaf: 0.24 },
    leaf: [0x2f6b57, 0x3d7d64, 0x9fc9d8], leafDark: 0x274f49, leafLight: 0xdff2fb,
    flowerCount: 10, grassCount: 70, grassTint: 0xcfe2ee,
    particle: { kind: "snow", count: 900, color: 0xffffff, size: 0.14, fall: 1.15, sway: 0.55 },
    roofSnow: true, groundSnow: true
  },
  spring: {
    id: "spring", label: "春天", emoji: "🌸",
    sky: "#8fd0f2", horizon: "#ffe7ef", ground: "#58b368", groundSide: "#4da35e",
    accent: "#f49ac1", fog: "#ffe3ec",
    treeline: [0x3d7a5e, 0x6fae8d, 0xb7d8c2],
    treeMix: { pine: 0.08, sakura: 0.68, leaf: 0.24 },
    leaf: [0x57c46a, 0x7ed957, 0x3fae5a], leafDark: 0x2c7a3f, leafLight: 0xbdf0a0,
    flowerCount: 56, grassCount: 340, grassTint: 0xffffff,
    particle: { kind: "petal", count: 520, color: 0xffc7dd, size: 0.16, fall: 0.55, sway: 1.15 },
    roofSnow: false, groundSnow: false
  },
  summer: {
    id: "summer", label: "夏天", emoji: "☀️",
    sky: "#63b8ee", horizon: "#fff0bd", ground: "#3f9e4d", groundSide: "#379146",
    accent: "#ffb703", fog: "#ffedbe",
    treeline: [0x2f6b4f, 0x4f8a6b, 0x8fb8a2],
    treeMix: { pine: 0.12, sakura: 0.08, leaf: 0.80 },
    leaf: [0x2f9e4f, 0x3fae5a, 0x57c46a], leafDark: 0x256b3a, leafLight: 0x9be15d,
    flowerCount: 44, grassCount: 320, grassTint: 0xeaffd0,
    particle: { kind: "pollen", count: 260, color: 0xfff3a3, size: 0.09, fall: 0.22, sway: 0.8 },
    roofSnow: false, groundSnow: false
  },
  autumn: {
    id: "autumn", label: "秋天", emoji: "🍂",
    sky: "#d9a06b", horizon: "#ffe0b3", ground: "#b7793f", groundSide: "#a66a36",
    accent: "#e4572e", fog: "#f7d7ae",
    treeline: [0x7a4a35, 0xa86a45, 0xd0a878],
    treeMix: { pine: 0.18, sakura: 0.02, leaf: 0.80 },
    leaf: [0xe07a3f, 0xf2a65a, 0xc94f30], leafDark: 0x8b3a24, leafLight: 0xffc46b,
    flowerCount: 18, grassCount: 180, grassTint: 0xf0c98a,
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
