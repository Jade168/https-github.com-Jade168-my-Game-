// js/world3d.js — 3D 世界：漸層天空、星空、動漫風浮空島（toon 上色小屋／櫻花樹／雲朵／花草／水晶）
import * as THREE from "three";
import { TOON_RAMP, toonMaterial as toon } from "./toon.js"; // 第 2 步：全場共用同一條 3 段 ramp
import { painted, leafCardTexture, grassCardTexture, treelineTexture } from "./paint.js"; // Phase3 葉團／草叢貼片＋遠景剪影 // 第 3 步：canvas 手繪／漸變貼圖
import { createHeightField, buildTerrain } from "./terrain.js"; // 新第 2 步：起伏手繪地形
import { makeClouds } from "./clouds.js";
import { seasonalPlanet, seasonForPlanet } from "./seasons.js";
import { makeInstanced83, modelReady83 } from "./models83.js"; // v83 Bob裝飾（小屋/雪松/灌木instancing） // 新第 3 步：大朵積雲（billboard puffs，舊球形雲已換走）
import { makeRidge146 } from "./env.js";

const SKY_VERT = `
varying vec3 vPos;
void main() {
  vPos = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAG = `
uniform vec3 topColor;
uniform vec3 bottomColor;
uniform vec3 sunDir;
uniform vec3 sunColor;
uniform vec3 horizonWarm;
uniform float offset;
varying vec3 vPos;
float skyH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float skyN(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(skyH(i), skyH(i + vec2(1.0, 0.0)), u.x),
    mix(skyH(i + vec2(0.0, 1.0)), skyH(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float skyFbm(vec2 p) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * skyN(p);
    p = p * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return s;
}
void main() {
  vec3 dir = normalize(vPos);
  float h = normalize(vPos + vec3(0.0, offset * 0.35, 0.0)).y;
  float grad = clamp(pow(max(dir.y, 0.0), 0.52), 0.0, 1.0);
  // 清晰動漫藍天漸層：地平線保住明亮海藍，唔會半天變白霧
  vec3 midBlue = mix(bottomColor, topColor, 0.45);
  vec3 col = mix(bottomColor, midBlue, smoothstep(0.0, 0.14, max(dir.y, 0.0)));
  col = mix(col, topColor, smoothstep(0.08, 0.46, max(dir.y, 0.0)));
  // 地平線以下柔滑海平藍色（就算低角度望都唔會見白底）
  if (dir.y < 0.0) {
    col = mix(bottomColor, mix(bottomColor, topColor, 0.35) * 0.68, smoothstep(0.0, -0.25, dir.y));
  }
  float sunAmt = max(dot(dir, normalize(sunDir)), 0.0);
  // 輕柔暖色暈光（只貼近太陽方向，唔將成個地平線洗白）
  float band = (1.0 - smoothstep(0.0, 0.24, max(h, 0.0))) * smoothstep(0.35, 0.96, sunAmt);
  col = mix(col, horizonWarm, band * 0.26);
  col += sunColor * (pow(sunAmt, 28.0) * 0.42 + pow(sunAmt, 8.0) * 0.10);
  // FBM 柔和積雲：細朵有立體明暗，留返大片藍天
  if (dir.y > 0.03) {
    vec2 cuv = dir.xz / (dir.y + 0.22) * 2.55;
    float cl = skyFbm(cuv);
    float det = skyFbm(cuv * 2.25 + vec2(3.1, -1.7));
    float density = cl * 0.72 + det * 0.28;
    float cMask = smoothstep(0.55, 0.71, density) * smoothstep(0.03, 0.12, dir.y) * (1.0 - smoothstep(0.45, 0.78, dir.y));
    float lit = smoothstep(-0.08, 0.16, skyFbm(cuv + vec2(0.06, 0.07)) - cl + 0.08);
    vec3 cloudCol = mix(vec3(0.76, 0.87, 0.98), vec3(1.0, 0.99, 0.97), clamp(lit * 0.78 + 0.22, 0.0, 1.0));
    col = mix(col, cloudCol, cMask * 0.78);
  }
  // 遠方極淡圓潤山脈輪廓（平滑 FBM，無鋸齒尖三角）
  float az = atan(dir.z, dir.x);
  float smoothMtn = skyFbm(vec2(cos(az) * 2.6 + 5.0, sin(az) * 2.6 + 5.0));
  float ridge = 0.025 + smoothMtn * 0.068;
  float mtnMask = smoothstep(ridge, ridge - 0.015, dir.y) * smoothstep(-0.015, 0.008, dir.y);
  col = mix(col, mix(topColor * 0.56, vec3(0.32, 0.48, 0.70), 0.5), mtnMask * 0.42);
  // 柔和對比與飽和控制，避免過曝變白
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = clamp(mix(vec3(lum), col, 1.24), 0.0, 1.0);
  gl_FragColor = vec4(col, 1.0);
}`;

function hex(c) { return new THREE.Color(c); }

// 第 5 輪新第 1 步：暖斜陽——太陽 16° 側光（+X 方向，唔係頭頂，唔係鏡頭後面），
// 暖色 #fff3df 強度 4；陰影繼續有色。
// 數字係已發表嘅起始值（Just-a-Simple-Tree celShade／Forest Stroll 黃金時刻），唔係對住目標圖量出嚟嘅。
// 第 6 輪微調（v24 驗收：暖色只喺太陽嗰邊，陰面冷藍灰去飽和）：
// 半球光天空色由冷藍 #bfd8ff 改暖奶油 #ffe3b8（照住全場向上嘅面，係陰面變冷嘅主因）、
// 地面色由 #6b5a45 推暖到蜜糖啡 #8a6a45、強度 1.0→1.1；
// rim 燈由冷藍 #9fd4ff 改暖色 #ffd9a8 做弱暖補光（由對面低角度補，強度 0.7→0.5，
// 唔可以消滅長影同斜陽方向感）；地平線混暖奶油 0.55→0.72，霧同天空底同步暖埋。
export const SUN_ELEVATION = 16; // 度
export const SUN_DIR = new THREE.Vector3(
  Math.cos(THREE.MathUtils.degToRad(SUN_ELEVATION)),
  Math.sin(THREE.MathUtils.degToRad(SUN_ELEVATION)),
  0
).normalize();
export const PALETTE = {
  // v32：預設值（春天）；實際逐季值喺 seasons.js light 表，main.js 按 world.lighting 套用
  sun: 0xfff3df, sunIntensity: 3.5,
  hemiSky: 0xd9ddff, hemiGround: 0x77648c, hemiIntensity: 1.5,
  rim: 0xffd9e8, rimIntensity: 0.5
};
// v32 逐季太陽方向：仰角 elev（冬/秋低陽長影、夏高陽短影）＋方位 azim 偏轉
export function sunDirFor(season) {
  const L = (season && season.light) || {};
  const elev = THREE.MathUtils.degToRad(L.elev ?? SUN_ELEVATION);
  const azim = THREE.MathUtils.degToRad(L.azim ?? 0);
  return new THREE.Vector3(
    Math.cos(elev) * Math.cos(azim), Math.sin(elev), Math.cos(elev) * Math.sin(azim)
  ).normalize();
}
// 地平線色：由星球天空色向暖奶油 #ffe7bd 混 72%——天空底部同霧都用佢，遠景融入天空；
// 暖斜陽下地平線係暖色，唔係冷白（第 5 輪新第 1 步；第 6 輪由 55% 推到 72%）
export function planetHorizon(planet) {
  const p = seasonalPlanet(planet);
  return hex(p.seasonDef.horizon);
}

const OUTLINE = 0x2a2440;
function outlined(mesh, scale = 1.09) { // v87 外框加粗，手機睇得到
  const o = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: OUTLINE, side: THREE.BackSide }));
  o.scale.multiplyScalar(scale);
  mesh.add(o);
  return mesh;
}
function box(w, h, d, mat, outlineIt = false) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true; m.receiveShadow = true;
  return outlineIt ? outlined(m, 1.08) : m; // v87
}
function ball(r, mat, seg = 14) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg), mat);
  m.castShadow = true;
  return m;
}

// v136 狩獵場借主城天空穹頂:同一套漸變shader+太陽光暈+雲帶+遠山剪影,顏色由地形畀
export function makeSkyColors136(top, bottom) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      topColor: { value: new THREE.Color(top) },
      bottomColor: { value: new THREE.Color(bottom) },
      sunDir: { value: SUN_DIR.clone() },
      sunColor: { value: hex(PALETTE.sun) },
      horizonWarm: { value: hex(0xffe7bd) },
      offset: { value: 60 }
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 20), mat);
  dome.renderOrder = -1;
  dome.frustumCulled = false;
  return dome;
}

function makeSky(planet, horizon) {
  const L = planet.seasonDef.light;
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      topColor: { value: hex(planet.sky).multiplyScalar(L.skyTopMul) }, // v32 天頂深淺逐季
      bottomColor: { value: horizon.clone() },
      sunDir: { value: sunDirFor(planet.seasonDef) },
      sunColor: { value: hex(L.sun) },
      horizonWarm: { value: hex(L.horizonWarm) },
      offset: { value: 60 }
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(600, 36, 22), mat);
  dome.renderOrder = -10;
  return dome;
}

// 柔和有機樹冠幾何體（使用 indexed SphereGeometry，法線平滑無三角硬邊）
function makeCanopyBlobGeo(seed = 1, _detail = 2, squashY = 0.84) {
  const geo = new THREE.SphereGeometry(1, 18, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = 1 + 0.13 * Math.sin(x * 3.1 + seed) * Math.cos(z * 2.9 - seed * 0.7)
      + 0.08 * Math.sin(y * 4.2 + x * 2.0 + seed * 1.4);
    x *= n;
    y *= n * squashY;
    z *= n;
    if (y < -0.2) y *= 0.65;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// 柔和圓潤岩石幾何體（indexed SphereGeometry 變形，徹底消除三角平面感）
function makeSmoothBoulderGeo(seed = 7) {
  const geo = new THREE.SphereGeometry(0.76, 20, 14);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = 0.88 + 0.13 * Math.sin(x * 2.7 + seed) * Math.cos(z * 2.4 + y * 1.9)
      + 0.07 * Math.cos(x * 4.6 - z * 3.4 + seed * 0.5);
    x *= n * 1.08;
    y *= n * 0.78;
    z *= n * 0.96;
    if (y < -0.22) y = -0.22 + (y + 0.22) * 0.35;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// 遠景山脈＋圓潤層疊森林環：取代舊版平面鋸齒 cylinder 貼圖環
function makeTreeline(season = seasonForPlanet(null)) {
  const g = new THREE.Group();
  let s = 31337 + (season.id === "winter" ? 11 : season.id === "spring" ? 23 : season.id === "autumn" ? 37 : 5);
  const rnd = () => { s = Math.imul(s ^ (s >>> 15), 2246822507); s ^= s >>> 13; return ((s ^= s >>> 16) >>> 0) / 4294967296; };

  // 1) 環繞地平線的 20 座重疊平滑 FBM 3D 山脈（無缺口露出白邊、無三角硬邊）
  const mountainPalettes = {
    winter: { base: 0x26445e, mid: 0x3d6180, high: 0x5c809e, band: 0x4c6b86, snow: 0xc9dbed },
    spring: { base: 0x2f594a, mid: 0x487a68, high: 0x6b948a, band: 0x7a8b78, snow: 0xdfe9f2 },
    summer: { base: 0x265242, mid: 0x3f705f, high: 0x5f8a80, band: 0x6d846d, snow: 0xdfe8ef },
    autumn: { base: 0x52372c, mid: 0x744f3d, high: 0x947258, band: 0xa67a50, snow: 0xe6dfd6 }
  };
  const pal = mountainPalettes[season.id] || mountainPalettes.winter;
  const hasSnowCap = season.id === "winter" || season.id === "spring";
  const mtnCount = 20;
  for (let i = 0; i < mtnCount; i++) {
    const a = (i / mtnCount) * Math.PI * 2 + (rnd() - 0.5) * 0.14;
    const r = 80 + rnd() * 16;
    const w = 54 + rnd() * 18;
    const h = 17 + rnd() * 14;
    const d = 22 + rnd() * 10;
    const ridge = makeRidge146(w, h, d, 200 + i * 7, hasSnowCap, pal);
    ridge.castShadow = false;
    ridge.receiveShadow = false;
    ridge.position.set(Math.cos(a) * r, -2.2 + h * 0.34, Math.sin(a) * r);
    ridge.rotation.y = -a + Math.PI / 2 + (rnd() - 0.5) * 0.2;
    g.add(ridge);
  }

  // 2) 兩層圓潤立體遠樹冠環（各 1 個 InstancedMesh = 合共只係 2 個 draw calls，取代平面三角鋸齒）
  const crownGeoA = makeCanopyBlobGeo(2.3, 2, 0.88);
  const crownGeoB = makeCanopyBlobGeo(5.7, 2, 0.94);
  const crownMatA = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.0, flatShading: false });
  const crownMatB = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0.0, flatShading: false });
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const innerPalette = season.id === "winter" ? [0x2b574d, 0x35685d, 0x467978, 0x628c9c]
    : season.id === "autumn" ? [0x8c4529, 0xb55d30, 0xd17e3c, 0x4e6b3f]
    : season.id === "spring" ? [0x3c8f5a, 0x52aa69, 0xe89ab8, 0x489c62]
    : [0x2e7a48, 0x3b8f55, 0x4ca362, 0x2f6e44];
  const outerPalette = season.id === "winter" ? [0x3c637a, 0x4f7894, 0x6c91ab, 0x8fb0c7]
    : season.id === "autumn" ? [0x784938, 0x9c6244, 0xb57b52, 0x62735c]
    : season.id === "spring" ? [0x467f68, 0x5f9b7e, 0xd8a8bc, 0x538c72]
    : [0x356f58, 0x48876a, 0x619d80, 0x3c7960];

  const nInner = 68, nOuter = 64;
  const instA = new THREE.InstancedMesh(crownGeoA, crownMatA, nInner);
  for (let i = 0; i < nInner; i++) {
    const a = (i / nInner) * Math.PI * 2 + (rnd() - 0.5) * 0.08;
    const r = 50 + rnd() * 5.5;
    const sx = 2.6 + rnd() * 1.9, sy = 2.4 + rnd() * 2.2, sz = 2.6 + rnd() * 1.9;
    dummy.position.set(Math.cos(a) * r, sy * 0.55 - 0.4, Math.sin(a) * r);
    dummy.rotation.set((rnd() - 0.5) * 0.14, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.14);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    instA.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(innerPalette[Math.floor(rnd() * innerPalette.length)]);
    if (season.id === "winter" && rnd() > 0.72) cTmp.lerp(new THREE.Color(0xcde2f2), 0.35);
    instA.setColorAt(i, cTmp);
  }
  instA.instanceMatrix.needsUpdate = true;
  if (instA.instanceColor) instA.instanceColor.needsUpdate = true;
  instA.castShadow = false; instA.receiveShadow = false;
  g.add(instA);

  const instB = new THREE.InstancedMesh(crownGeoB, crownMatB, nOuter);
  for (let i = 0; i < nOuter; i++) {
    const a = (i / nOuter) * Math.PI * 2 + (rnd() - 0.5) * 0.09;
    const r = 56.5 + rnd() * 7.5;
    const sx = 3.4 + rnd() * 2.4, sy = 3.1 + rnd() * 2.6, sz = 3.4 + rnd() * 2.4;
    dummy.position.set(Math.cos(a) * r, sy * 0.58 - 0.5, Math.sin(a) * r);
    dummy.rotation.set((rnd() - 0.5) * 0.12, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.12);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    instB.setMatrixAt(i, dummy.matrix);
    cTmp.setHex(outerPalette[Math.floor(rnd() * outerPalette.length)]);
    if (season.id === "winter" && rnd() > 0.65) cTmp.lerp(new THREE.Color(0xd9e8f5), 0.32);
    instB.setColorAt(i, cTmp);
  }
  instB.instanceMatrix.needsUpdate = true;
  if (instB.instanceColor) instB.instanceColor.needsUpdate = true;
  instB.castShadow = false; instB.receiveShadow = false;
  g.add(instB);

  return g;
}

function makeStars(count = 900) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 320 + Math.random() * 160;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.9);
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    pos[i * 3 + 1] = r * Math.cos(phi) + 40;
    pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: true, transparent: true, opacity: 0.85 }));
}

// 動漫雲：舊球形雲（幾粒扁白球拼埋＋v23 實色藍碟底）已由新第 3 步換走——
// 大朵積雲喺 js/clouds.js（billboard puffs：canvas 成簇 radial-gradient 雲團貼圖，
// 三色調暖奶油頂／飽和藍綠中／暖淡紫底，Lambert 暖太陽光，慢速漂移＋wrap）。
// 呢度唔留舊 makeClouds，唔好加返。

function decorateIsland(group, rawPlanet) {
  const planet = seasonalPlanet(rawPlanet);
  const season = planet.seasonDef;
  // 以星球 id 做種子：同一個星球每次入去佈置一樣，唔再隨機重掟
  let seed = 2166136261;
  for (const ch of planet.id) { seed ^= ch.charCodeAt(0); seed = Math.imul(seed, 16777619); }
  const rand = () => {
    seed = Math.imul(seed ^ (seed >>> 15), 2246822507);
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909);
    return ((seed ^= seed >>> 16) >>> 0) / 4294967296;
  };
  const rng = (a, b) => a + rand() * (b - a);
  const pick = arr => arr[Math.floor(rand() * arr.length)];

  // 第 3 步：全部大件道具改用 canvas 手繪貼圖（paint.js 生成、按色快取）
  // 島身側面＝垂落草痕、島頂圓盤＝手繪色斑＋花田碎點＋畫入去嘅陰影面＋邊緣 AO
  const grassMat = painted(season.groundSide, "groundSide");
  const accentMat = toon(planet.accent);
  const rockMat = painted(0x8a7f95, "rock");
  const rockDark = painted(0x6b5f7a, "rock");
  const wallMats = [painted(0xfff6e8, "wall"), painted(0xffe9f2, "wall"), painted(0xe8f4ff, "wall"), painted(0xfff3d6, "wall")];
  const roofMats = [painted(0xe4572e, "roof"), painted(0xef6a7a, "roof"), painted(0x4a90d9, "roof"), painted(0xf2a65a, "roof"), painted(0x7a5ea8, "roof")]; // Phase2 暖色屋頂，唔用深 accent 變黑
  const trunkMat = painted(0x8a5a3b, "trunk");
  const leafMats = [painted(0x3fae5a, "leaf"), painted(0x57c46a, "leaf"), painted(0x2f9e4f, "leaf")];
  const sakuraMat = painted(0xffb7d5, "sakura");
  const sakuraMat2 = painted(0xff9ec7, "sakura");
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffe9a3 });
  const doorMat = toon(0x7a4a2b);
  const crystalMat = toon(planet.accent, { emissive: hex(planet.accent), emissiveIntensity: 0.55 });

  // 新第 2 步：先定屋位（同舊 code 一樣用 rng 順序計，種子不變同星球佈置固定），
  // 再用屋位＋出生點做 flatten pad 建立共用 heightAt，最後起地形網格。
  // 一個高度來源：地形、屋、樹、花、水晶、角色企位全部跟 heightAt。
  const houseSpots = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rng(-0.35, 0.35);
    const r = rng(10.5, 15.5);
    houseSpots.push({
      x: Math.cos(a) * r, z: Math.sin(a) * r,
      s: rng(0.48, 0.72), rotY: -a + Math.PI / 2 + rng(-0.3, 0.3) // v74 裝飾屋真縮細：舊高約4-6單位壓過主角，而家約2.3-3.4
    });
  }
  // 順序重要：出生點 pad 先、屋 pad 後——重疊區由後者贏，屋地台保證完全平
  // （反過來會令屋邊緣浮起約 0.1；smoke test 捉到）。出生點中心本身唔受屋影響。
  const heightAt = createHeightField(planet, [
    { x: 0, z: 7, r: 4 }, // 出生點地台（公仔 spawn (0,7)）
    ...houseSpots.map(h => ({ x: h.x, z: h.z, r: 3.2 }))
  ]);
  const terrain = buildTerrain(planet, heightAt);
  group.add(terrain.mesh);

  // 浮島本體：草地圓柱側面（頂蓋由地形網格取代——地形最低 0.05，頂蓋唔會穿出嚟）
  // ＋分層岩錐（動漫浮島感）
  const island = new THREE.Mesh(new THREE.CylinderGeometry(48, 44, 3, 64), grassMat);
  island.position.y = -1.5;
  island.receiveShadow = true;
  group.add(island);
  // v148 白色倒錐底面刪走:冇玩法用途,鏡頭拉低就佔半版(Peter問白色有乜用)
  // 改海面填地平線以下:領地係海中島,鏡頭極限都唔見天空包住領地
  const sea148 = new THREE.Mesh(
    new THREE.CircleGeometry(430, 64),
    new THREE.MeshBasicMaterial({ color: season.id === "winter" ? 0x2c6fa6 : 0x1e7ab8, fog: true })
  );
  sea148.rotation.x = -Math.PI / 2;
  sea148.position.y = -2.2;
  sea148.name = "sea148";
  group.add(sea148);

  const decor = new THREE.Group();
  group.add(decor);
  const bobT83 = { cottage: [], pine: [], shrub: [] }; // v83 裝飾instancing收集，種子RNG順序不變

  // Phase2 動漫小屋：雙坡屋頂（唔再係金字塔）＋屋簷出挑＋屋脊＋三角山牆＋
  // 窗框十字格＋窗台＋百葉＋門框拱頂＋門階＋角柱——建築要讀得出係畫出嚟嘅屋
  const trimMat = toon(0x6b4a35);        // 深木框
  const trimLight = toon(0xfff3df);      // 奶白窗框
  const stoneMat = painted(0x8d8296, "rock");
  function gableRoof(w, h, d, mat) {
    // 三角柱雙坡頂：手砌 BufferGeometry，屋脊沿 z、尖頂向上、底面 y=0
    const hw = w / 2, hd = d / 2;
    const A = [-hw, 0, -hd], B = [hw, 0, -hd], C = [0, h, -hd];
    const D = [-hw, 0, hd], E = [hw, 0, hd], F = [0, h, hd];
    const tris = [
      A, D, F, A, F, C,   // 左坡（法線向 -x 上）
      B, C, F, B, F, E,   // 右坡（法線向 +x 上）
      A, B, E, A, E, D,   // 底
      D, E, F,            // 前山牆面
      B, A, C             // 後山牆面
    ];
    const pos = [], uv = [];
    for (const v of tris) { pos.push(...v); uv.push((v[0] / w) + 0.5, (v[1] / h) * 0.9 + (v[2] / d + 0.5) * 0.1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true; m.receiveShadow = true;
    return outlined(m, 1.03);
  }
  function windowUnit(wd = 0.62, ht = 0.72) {
    const g = new THREE.Group();
    const frame = box(wd + 0.14, ht + 0.14, 0.07, trimLight, true);
    g.add(frame);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(wd, ht),
      new THREE.MeshBasicMaterial({ color: 0xffdf8e }));
    glass.position.z = 0.045; g.add(glass);
    // 玻璃斜高光（動漫窗反光）
    const shine = new THREE.Mesh(new THREE.PlaneGeometry(wd * 0.34, ht * 0.9),
      new THREE.MeshBasicMaterial({ color: 0xfffbe8, transparent: true, opacity: 0.75 }));
    shine.position.set(-wd * 0.18, 0, 0.05); shine.rotation.z = 0.5; g.add(shine);
    const barV = box(0.05, ht, 0.03, trimMat); barV.position.z = 0.055; g.add(barV);
    const barH = box(wd, 0.05, 0.03, trimMat); barH.position.z = 0.055; g.add(barH);
    const sill = box(wd + 0.26, 0.09, 0.16, trimMat, true);
    sill.position.set(0, -ht / 2 - 0.1, 0.03); g.add(sill);
    for (const sx of [-1, 1]) { // 百葉窗
      const sh = box(0.3, ht + 0.06, 0.04, toon(0x5aa9e6), true);
      sh.position.set(sx * (wd / 2 + 0.24), 0, 0.01); g.add(sh);
    }
    return g;
  }
  function house(x, z, s, rotY) {
    const wall = pick(wallMats), roof = pick(roofMats); // RNG順序保留，Bob版都照抽
    if (modelReady83("cottage")) { // v83 裝飾屋用Bob小屋instanced
      bobT83.cottage.push({ x, y: heightAt(x, z), z, rot: rotY, s: 4.6 * s });
      return;
    }
    const h = new THREE.Group();
    const found = box(3.5, 0.42, 3.1, stoneMat, true); // 石基座
    found.position.y = 0.21; h.add(found);
    const body = box(3.2, 2.2, 2.8, wall, true);
    body.position.y = 1.42; h.add(body);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { // 角柱
      const post = box(0.2, 2.2, 0.2, trimMat, true);
      post.position.set(sx * 1.56, 1.42, sz * 1.36); h.add(post);
    }
    const beam = box(3.45, 0.2, 3.05, trimMat, true); // 簷口橫樑
    beam.position.y = 2.58; h.add(beam);
    const roofMesh = gableRoof(4.15, 1.75, 3.75, roof); // 出挑屋簷
    roofMesh.position.y = 2.60; h.add(roofMesh);
    const ridge = box(0.22, 0.18, 3.9, trimMat, true); // 屋脊
    ridge.position.y = 4.38; h.add(ridge);
    if (season.roofSnow) { // P1 冬天：雪屋頂＋屋簷雪邊＋冰柱，唔改屋結構／碰撞
      const snowMat = toon(0xaebfd6); // v99 雪堆藍灰壓暗，唔同白髮/雪地撞成一片
      const snowRoof = gableRoof(4.32, 1.82, 3.92, snowMat);
      snowRoof.position.y = 2.72; snowRoof.scale.set(1, 0.72, 1); h.add(snowRoof);
      const snowRidge = box(0.42, 0.22, 4.0, snowMat, true);
      snowRidge.position.y = 4.48; h.add(snowRidge);
      for (let i = 0; i < 7; i++) {
        const icicle = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.42, 6), toon(0xcfeaff));
        icicle.rotation.x = Math.PI;
        icicle.position.set(-1.8 + i * 0.6, 2.48, 1.92); h.add(icicle);
      }
    }
    for (const sz of [-1, 1]) { // 山牆三角（牆色，屋頂前後面）
      const tri = new THREE.Shape();
      tri.moveTo(-1.6, 0); tri.lineTo(1.6, 0); tri.lineTo(0, 1.55); tri.closePath();
      const gable = new THREE.Mesh(new THREE.ShapeGeometry(tri), wall);
      gable.position.set(0, 2.62, sz * 1.41);
      if (sz < 0) gable.rotation.y = Math.PI;
      h.add(gable);
      const gw = windowUnit(0.4, 0.46); // 山牆小圓窗位（方窗簡化）
      gw.position.set(0, 3.25, sz * 1.45);
      if (sz < 0) gw.rotation.y = Math.PI;
      gw.scale.setScalar(0.8); h.add(gw);
    }
    // 門：門框＋拱頂＋門板豎紋＋門把＋門階＋門前小簷
    const doorFrame = box(0.92, 1.5, 0.1, trimLight, true);
    doorFrame.position.set(0, 1.05, 1.42); h.add(doorFrame);
    const door = box(0.72, 1.34, 0.08, doorMat, true);
    door.position.set(0, 1.0, 1.47); h.add(door);
    for (const dx of [-0.18, 0.18]) {
      const groove = box(0.045, 1.2, 0.02, trimMat);
      groove.position.set(dx, 1.0, 1.52); h.add(groove);
    }
    const knob = ball(0.06, toon(0xffd166), 8);
    knob.position.set(0.24, 1.0, 1.55); h.add(knob);
    const step = box(1.15, 0.16, 0.55, stoneMat, true);
    step.position.set(0, 0.36, 1.68); h.add(step);
    const porch = gableRoof(1.5, 0.5, 0.85, roof);
    porch.position.set(0, 1.92, 1.72); h.add(porch);
    for (const sx of [-1, 1]) {
      const win = windowUnit();
      win.position.set(sx * 1.02, 1.62, 1.43); h.add(win);
      const winSide = windowUnit();
      winSide.position.set(sx * 1.63, 1.62, 0);
      winSide.rotation.y = sx * Math.PI / 2; h.add(winSide);
      const winBack = windowUnit();
      winBack.position.set(sx * 1.02, 1.62, -1.43);
      winBack.rotation.y = Math.PI; h.add(winBack);
    }
    const chimney = box(0.45, 1.15, 0.45, stoneMat, true);
    chimney.position.set(0.95, 4.05, -0.55); h.add(chimney);
    const chimCap = box(0.62, 0.14, 0.62, trimMat, true);
    chimCap.position.set(0.95, 4.66, -0.55); h.add(chimCap);
    h.position.set(x, heightAt(x, z), z);
    h.rotation.y = rotY;
    h.scale.setScalar(s);
    decor.add(h);
  }
  for (const hs of houseSpots) house(hs.x, hs.z, hs.s, hs.rotY);

  // ===== Phase3 葉團貼片系統：每棵樹 6–10 簇 leaf card（每簇兩張交叉平面），
  // 全部收集成 InstancedMesh（每種色一個 draw call），唔再係橢圓球疊起 =====
  const _cardMats = new Map();
  function cardMat(color, variant = 0) {
    const k = color + ":" + variant;
    if (!_cardMats.has(k)) {
      _cardMats.set(k, new THREE.MeshBasicMaterial({
        map: leafCardTexture(color, variant), alphaTest: 0.42,
        side: THREE.DoubleSide, toneMapped: false
      }));
    }
    return _cardMats.get(k);
  }
  const _pendingCards = [];
  const _cardGeo = new THREE.PlaneGeometry(1, 1);
  function addCluster(owner, mat, x, y, z, w, h, rotY) {
    for (const off of [0, Math.PI / 2]) { // 交叉兩張，任何角度都讀得出葉團
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY + off, 0)),
        new THREE.Vector3(w, h, 1));
      _pendingCards.push({ owner, mat, m });
    }
  }
  function flushCards() {
    const byMat = new Map();
    for (const c of _pendingCards) {
      c.owner.updateMatrix();
      const world = new THREE.Matrix4().multiplyMatrices(c.owner.matrix, c.m);
      if (!byMat.has(c.mat)) byMat.set(c.mat, []);
      byMat.get(c.mat).push(world);
    }
    for (const [mat, mats] of byMat) {
      const inst = new THREE.InstancedMesh(_cardGeo, mat, mats.length);
      mats.forEach((m, i) => inst.setMatrixAt(i, m));
      inst.instanceMatrix.needsUpdate = true;
      inst.castShadow = true; // alphaTest 令影跟鋸齒輪廓
      decor.add(inst);
    }
    _pendingCards.length = 0;
  }

  // Phase2 動漫樹（Phase3 樹冠改葉團貼片）：彎樹幹＋分枝＋層疊扁葉團（icosahedron 切面、每團描邊、
  // 底層深色、頂層左上高光團）——唔再係光滑圓球／淨色錐體
  const leafDark = [painted(0x2c7a3f, "leaf"), painted(0x35794a, "leaf")];
  const leafLight = [painted(0x7ed957, "leaf"), painted(0x9be15d, "leaf")];
  const sakuraDark = painted(0xf28bb4, "sakura");
  const sakuraLight = painted(0xffd3e6, "sakura");
  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  function branch(x, y, z, len, ang, tilt) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, len, 7), trunkMat);
    br.position.set(x, y, z);
    br.rotation.set(Math.cos(ang) * tilt, 0, Math.sin(ang) * tilt);
    br.castShadow = true;
    return br;
  }
  function tree(x, z, kindT) {
    if (kindT === "pine" && modelReady83("pine")) { // v83 雪松用Bob模型instanced
      for (let i = 0; i < 9; i++) rand(); // 食返舊松樹嘅RNG次數，後面佈置唔移位
      const sc = rng(0.62, 0.95), rot = rng(0, Math.PI * 2);
      bobT83.pine.push({ x, y: heightAt(x, z), z, rot, s: 5.2 * sc });
      return;
    }
    const t = new THREE.Group();
    // 彎樹幹：兩段錯位圓柱＋樹根喇叭口
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.48, 0.5, 8), trunkMat);
    root.position.y = 0.22; root.castShadow = true; t.add(outlined(root, 1.05));
    const lean = rng(-0.14, 0.14);
    const trunk1 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.30, 1.15, 8), trunkMat);
    trunk1.position.set(lean * 0.4, 0.85, 0); trunk1.rotation.z = lean;
    trunk1.castShadow = true; t.add(outlined(trunk1, 1.05));
    const trunk2 = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.17, 0.95, 8), trunkMat);
    trunk2.position.set(lean * 1.5, 1.72, 0); trunk2.rotation.z = lean * 1.7;
    trunk2.castShadow = true; t.add(trunk2);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rng(0, 1);
      t.add(branch(Math.cos(a) * 0.42 + lean * 1.5, 2.05, Math.sin(a) * 0.42, 1.15, a, 0.85));
    }
    const cx = lean * 1.5;
    if (kindT === "pine") {
      // Phase3 松樹：四層寬扁葉團貼片逐層收窄＋頂簇，唔再係垂邊圓錐
      for (let j = 0; j < 4; j++) {
        const w = 3.3 - j * 0.55, y = 2.15 + j * 0.58;
        const mat = cardMat(season.id === "winter" && j === 3 ? 0xdff2fb : j === 0 ? season.leafDark : j === 3 ? season.leaf[1] : season.leaf[0], 1);
        addCluster(t, mat, cx, y, 0, w, 1.25, rng(0, Math.PI));
      }
      addCluster(t, cardMat(season.leafLight, 1), cx, 4.55, 0, 1.15, 1.15, rng(0, Math.PI));
    } else {
      const sakura = kindT === "sakura";
      const midC = sakura ? pick([0xffb7d5, 0xff9ec7]) : pick(season.leaf);
      const darkC = sakura ? 0xf28bb4 : season.leafDark;
      const lightC = sakura ? 0xffd3e6 : season.leafLight;
      const baseRot = rng(0, Math.PI);
      // 底層深色 3 簇 → 中層主色 4 簇 → 頂層高光 2 簇（合共 9 簇）
      const layers = [
        { y: 2.55, w: 2.7, h: 2.1, c: darkC, n: 3, spread: 0.72 },
        { y: 3.15, w: 2.85, h: 2.2, c: midC, n: 4, spread: 0.78 },
        { y: 3.80, w: 2.1, h: 1.7, c: lightC, n: 2, spread: 0.38 }
      ];
      for (const L of layers) {
        for (let j = 0; j < L.n; j++) {
          const a = (j / L.n) * Math.PI * 2 + rng(0, 1.0);
          const rr = j === 0 ? 0 : L.spread * rng(0.75, 1.1);
          addCluster(t, cardMat(L.c, j % 2),
            cx + Math.cos(a) * rr, L.y + rng(-0.12, 0.12), Math.sin(a) * rr,
            L.w * rng(0.9, 1.1), L.h * rng(0.9, 1.1), baseRot + a * 0.5);
        }
      }
      if (sakura) { // 櫻花垂簇
        for (let j = 0; j < 3; j++) {
          const a = rng(0, Math.PI * 2);
          addCluster(t, cardMat(0xffd3e6, j % 2),
            cx + Math.cos(a) * 1.2, rng(2.0, 2.4), Math.sin(a) * 1.2, 1.15, 1.05, baseRot + a);
        }
      }
    }
    t.position.set(x, heightAt(x, z), z);
    t.scale.setScalar(rng(0.62, 0.95)); // v74 樹同步縮細，唔遮主角同建築
    t.rotation.y = rng(0, Math.PI * 2);
    decor.add(t);
  }

  // Phase2 花草：五瓣花（花瓣扁球圍黃心）＋葉片；草叢用 InstancedMesh 一個 draw call
  const flowerMats = [toon(0xff6b9d), toon(0xffd166), toon(0xc39bff), toon(0xff8c69), toon(0xffffff)];
  const stemMat = toon(0x2f9e4f);
  const centerMat = toon(0xffb703);
  function flower(x, z) {
    const f = new THREE.Group();
    const hgt = rng(0.42, 0.66);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, hgt, 5), stemMat);
    stem.position.y = hgt / 2; stem.rotation.z = rng(-0.12, 0.12); f.add(stem);
    const leaf = new THREE.Mesh(blobGeo, stemMat);
    leaf.scale.set(0.16, 0.045, 0.08);
    leaf.position.set(0.1, hgt * 0.45, 0); leaf.rotation.z = -0.5; f.add(leaf);
    const mat = pick(flowerMats);
    for (let j = 0; j < 5; j++) {
      const a = (j / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(blobGeo, mat);
      petal.scale.set(0.11, 0.045, 0.085);
      petal.position.set(Math.cos(a) * 0.11, hgt + 0.03, Math.sin(a) * 0.11);
      petal.rotation.y = -a; petal.rotation.z = Math.cos(a) * 0.35;
      f.add(petal);
    }
    const center = ball(0.065, centerMat, 8);
    center.position.y = hgt + 0.06; f.add(center);
    f.position.set(x, heightAt(x, z), z);
    f.scale.setScalar(rng(0.9, 1.5));
    decor.add(f);
  }
  // 草叢：三片尖葉交叉嘅錐體 instanced，成島散佈（動漫草地唔係一塊平綠）
  function grassTufts() {
    // Phase3 草叢貼片取代小圓錐：帶墨線輪廓嘅草葉貼圖，交叉兩張 instanced
    const geo = new THREE.PlaneGeometry(0.46, 0.34);
    geo.translate(0, 0.15, 0);
    const mat = new THREE.MeshBasicMaterial({
      map: grassCardTexture(), color: season.grassTint, alphaTest: 0.42, side: THREE.DoubleSide, toneMapped: false
    });
    const count = season.grassCount;
    const transforms = [];
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2, r = 2.5 + Math.pow(rand(), 0.7) * 21;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      transforms.push({ x, z, y: heightAt(x, z) - 0.03, rot: rng(0, Math.PI * 2), k: rng(0.65, 1.15) });
    }
    for (const off of [0, Math.PI / 2]) {
      const mesh = new THREE.InstancedMesh(geo, mat, count);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion();
      transforms.forEach((tr, i) => {
        q.setFromEuler(new THREE.Euler(0, tr.rot + off, 0));
        m.compose(new THREE.Vector3(tr.x, tr.y, tr.z), q, new THREE.Vector3(tr.k, tr.k, 1));
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = false; mesh.receiveShadow = false;
      decor.add(mesh);
    }
  }
  // 灌木：屋邊／路邊深淺葉團
  function bush(x, z) {
    const rot = rng(0, Math.PI);
    if (modelReady83("shrub")) { // v83 灌木用Bob模型instanced
      pick(season.leaf); // 食返舊灌木RNG，佈置唔移位
      bobT83.shrub.push({ x, y: heightAt(x, z), z, rot, s: 1.45 });
      return;
    }
    // Phase3 灌木都用葉團貼片（深＋主＋高光三簇交叉）
    const b = new THREE.Group();
    addCluster(b, cardMat(season.leafDark, 0), -0.35, 0.48, 0, 1.35, 1.05, rot);
    addCluster(b, cardMat(pick(season.leaf), 1), 0.32, 0.58, 0.12, 1.45, 1.15, rot + 0.7);
    addCluster(b, cardMat(season.leafLight, 0), 0.05, 0.92, -0.05, 1.0, 0.8, rot + 1.4);
    b.position.set(x, heightAt(x, z), z);
    decor.add(b);
  }

  for (let i = 0; i < 16; i++) {
    const a = rand() * Math.PI * 2;
    const r = rng(4.5, 21.5);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    // 第 6 輪微調：出生點清樹——舊條件 < 4.5 根本唔會觸發（r 最細都 4.5），
    // 大棵櫻花樹企喺出生點隔離，一入場就遮住大半畫面。改為出生點半徑 7 內唔種樹，
    // 再加開場鏡頭地面位置 (3.6, 6.2) 半徑 5 內唔種樹（main.js 預設鏡頭），
    // 一入場就睇到公仔同島，唔使即刻縮放。種子亂數不變，同星球佈置固定。
    if (Math.hypot(x, z) < 7) continue;
    if (Math.hypot(x - 3.6, z - 6.2) < 5) continue;
    const roll = rand(); const kindT = roll < season.treeMix.sakura ? "sakura" : (roll < season.treeMix.sakura + season.treeMix.pine ? "pine" : "leaf");
    tree(x, z, kindT);
  }
  for (let i = 0; i < season.flowerCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = rng(3.5, 22.5);
    flower(Math.cos(a) * r, Math.sin(a) * r);
  }
  grassTufts();
  for (let i = 0; i < 12; i++) {
    const a = rand() * Math.PI * 2;
    const r = rng(5, 21);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x, z) < 5) continue;
    bush(x, z);
  }
  // v87 構圖：主路石板＋路邊圍欄＋燈柱（純裝飾，唔加碰撞/唔改玩法，唔用點光源）
  // 建築唔再成堆擺喺平地：路同燈柱俾畫面有前中後層次，夜晚/雪地都讀得出村落感。
  {
    const road87 = new THREE.Group(); road87.name = "v87_road";
    const stone87 = painted(0x9aa3b5, "rock"), wood87 = painted(0x7a5230, "trunk");
    const lampGlow87 = new THREE.MeshBasicMaterial({ color: 0xffd98a });
    const PATH87 = [[0, 7], [2, 2], [1, -4], [-3, -9]];
    for (let i = 0; i < PATH87.length - 1; i++) {
      const [ax, az] = PATH87[i], [bx, bz] = PATH87[i + 1];
      const len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
      const nx = (bz - az) / len, nz = -(bx - ax) / len;
      for (let d = 0.6; d < len; d += 1.15) { // 石板路
        const t = d / len, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        const slab = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.09, 7), stone87);
        slab.position.set(x, heightAt(x, z) + 0.06, z); slab.rotation.y = ang + d;
        slab.receiveShadow = true; slab.name = "v87_slab"; road87.add(slab);
      }
      for (const side of [-1, 1]) { // 圍欄：柱＋兩條橫木，隔段留缺口唔封死條路
        if ((i + (side > 0 ? 1 : 0)) % 2 === 1) continue;
        for (let d = 0.4; d < len; d += 1.8) {
          const t = d / len, x = ax + (bx - ax) * t + nx * side * 1.55, z = az + (bz - az) * t + nz * side * 1.55;
          const post = box(0.13, 0.78, 0.13, wood87, true);
          post.position.set(x, heightAt(x, z) + 0.39, z); post.name = "v87_fence"; road87.add(post);
          if (d + 1.8 < len) for (const ry of [0.34, 0.62]) {
            const mx = ax + (bx - ax) * ((d + 0.9) / len) + nx * side * 1.55;
            const mz = az + (bz - az) * ((d + 0.9) / len) + nz * side * 1.55;
            const rail = box(0.07, 0.09, 1.85, wood87);
            rail.position.set(mx, heightAt(mx, mz) + ry, mz); rail.rotation.y = ang;
            rail.name = "v87_fence"; road87.add(rail);
          }
        }
      }
    }
    for (const [lx, lz] of [[-2.8, 5.2], [-2.6, 0.2], [3.4, -3.6], [-5.0, -7.0]]) { // v87 唔擺出生點/開場鏡頭前景
      const g87 = new THREE.Group(); g87.name = "v87_lamp";
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 2.1, 8), wood87);
      pole.position.y = 1.05; pole.castShadow = true; g87.add(outlined(pole, 1.12));
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.3, 8), toon(0x39404d));
      shade.position.y = 2.32; g87.add(outlined(shade, 1.08));
      const bulb = ball(0.17, lampGlow87, 10); bulb.position.y = 2.12; bulb.name = "v87_lamp_glow"; g87.add(bulb);
      const halo = new THREE.Mesh(new THREE.CircleGeometry(0.85, 20),
        new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.16, depthWrite: false }));
      halo.rotation.x = -Math.PI / 2; halo.position.y = 0.05; halo.renderOrder = 1; g87.add(halo);
      g87.position.set(lx, heightAt(lx, lz), lz);
      road87.add(g87);
    }
    decor.add(road87);
  }
  flushCards(); // Phase3 葉團貼片一次過 instanced 落場
  for (const nm of ["cottage", "pine", "shrub"]) { // v83 Bob裝飾各一個InstancedMesh
    const inst = makeInstanced83(nm, bobT83[nm]);
    if (inst) decor.add(inst);
  }
  // v99 裝飾環 r24–42：舊裝飾只到r22，領土擴到44外圈係一片空雪。雪松/灌木/岩石
  // 全部 InstancedMesh（Bob模型優先，未載完用錐體/岩石後備，重建時自動換Bob）。
  // 用獨立種子，唔郁現有佈置同粒子RNG順序；純裝飾唔加碰撞。
  {
    let seed99 = 99099;
    const rnd99 = () => { seed99 = Math.imul(seed99 ^ (seed99 >>> 15), 2246822507); seed99 ^= seed99 >>> 13; return ((seed99 ^= seed99 >>> 16) >>> 0) / 4294967296; };
    const ring99 = (n, r0, r1) => Array.from({ length: n }, () => {
      const a = rnd99() * Math.PI * 2, r = r0 + rnd99() * (r1 - r0);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      return { x, y: heightAt(x, z), z, rot: rnd99() * Math.PI * 2, r };
    });
    const pines99 = ring99(36, 24, 42).map(t => ({ ...t, s: 3.4 + rnd99() * 1.6 })); // 疏啲細啲：r24-42係可玩領土，唔好成屏樹冠擋主角
    const shrubs99 = ring99(36, 24, 42).map(t => ({ ...t, s: 1.5 + rnd99() * 0.9 }));
    const rocks99 = ring99(30, 24, 42);
    decor.userData.ring99 = { pine: pines99.length, shrub: shrubs99.length, rock: rocks99.length, rMin: 24, rMax: 42 };
    const pineInst99 = makeInstanced83("pine", pines99);
    if (pineInst99) { pineInst99.name = "v99_ring_pine"; decor.add(pineInst99); }
    else { // 後備：兩層圓潤有機樹冠+樹幹（取代生硬錐體），各一個InstancedMesh
      const dummy99 = new THREE.Object3D();
      const crownLowGeo = makeCanopyBlobGeo(1.7, 2, 0.72);
      const crownTopGeo = makeCanopyBlobGeo(4.1, 2, 0.85);
      const crownLowMat = new THREE.MeshStandardMaterial({ color: season.leafDark, roughness: 0.88, flatShading: false });
      const crownTopMat = new THREE.MeshStandardMaterial({ color: season.id === "winter" ? 0x5c8b82 : season.leaf[0], roughness: 0.86, flatShading: false });
      const cone99 = new THREE.InstancedMesh(crownLowGeo, crownLowMat, pines99.length);
      const cone299 = new THREE.InstancedMesh(crownTopGeo, crownTopMat, pines99.length);
      const trunk99 = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.24, 1.3, 8), trunkMat, pines99.length);
      pines99.forEach((t, i) => { const k = t.s / 5.2;
        dummy99.rotation.set(0, t.rot, 0);
        dummy99.scale.set(1.35 * k, 1.25 * k, 1.35 * k);
        dummy99.position.set(t.x, t.y + 1.95 * k, t.z); dummy99.updateMatrix(); cone99.setMatrixAt(i, dummy99.matrix);
        dummy99.scale.set(0.95 * k, 1.05 * k, 0.95 * k);
        dummy99.position.set(t.x, t.y + 3.05 * k, t.z); dummy99.updateMatrix(); cone299.setMatrixAt(i, dummy99.matrix);
        dummy99.scale.setScalar(k);
        dummy99.position.set(t.x, t.y + 0.65 * k, t.z); dummy99.updateMatrix(); trunk99.setMatrixAt(i, dummy99.matrix); });
      for (const m99 of [cone99, cone299, trunk99]) { m99.instanceMatrix.needsUpdate = true; m99.castShadow = true; m99.name = "v99_ring_pine_fallback"; decor.add(m99); }
    }
    const shrubInst99 = makeInstanced83("shrub", shrubs99);
    if (shrubInst99) { shrubInst99.name = "v99_ring_shrub"; decor.add(shrubInst99); }
    else {
      const dummy99 = new THREE.Object3D();
      const shrub99 = new THREE.InstancedMesh(makeCanopyBlobGeo(9.2, 2, 0.72), new THREE.MeshStandardMaterial({ color: season.leaf[0], roughness: 0.9, flatShading: false }), shrubs99.length);
      shrubs99.forEach((t, i) => { dummy99.rotation.set(0, t.rot, 0); dummy99.scale.set(t.s, t.s * 0.75, t.s);
        dummy99.position.set(t.x, t.y + 0.42 * t.s, t.z); dummy99.updateMatrix(); shrub99.setMatrixAt(i, dummy99.matrix); });
      shrub99.instanceMatrix.needsUpdate = true; shrub99.castShadow = true; shrub99.name = "v99_ring_shrub_fallback"; decor.add(shrub99);
    }
    { const dummy99 = new THREE.Object3D();
      const rockMat99 = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.90, metalness: 0.04, flatShading: false });
      const rock99 = new THREE.InstancedMesh(makeSmoothBoulderGeo(7.3), rockMat99, rocks99.length); // 圓潤層次藍灰岩，取代生硬 Dodecahedron
      const rc99 = new THREE.Color();
      rocks99.forEach((t, i) => { const k = 0.72 + rnd99() * 1.18;
        dummy99.rotation.set((rnd99() - 0.5) * 0.35, t.rot, (rnd99() - 0.5) * 0.35); dummy99.scale.set(k * (0.9 + rnd99() * 0.3), k * (0.62 + rnd99() * 0.25), k * (0.9 + rnd99() * 0.3));
        dummy99.position.set(t.x, t.y + 0.16 * k, t.z); dummy99.updateMatrix(); rock99.setMatrixAt(i, dummy99.matrix);
        rc99.setHex(0x64758e).lerp(new THREE.Color(0x98acc2), rnd99() * 0.5);
        rock99.setColorAt(i, rc99); });
      rock99.instanceMatrix.needsUpdate = true;
      if (rock99.instanceColor) rock99.instanceColor.needsUpdate = true;
      rock99.castShadow = true; rock99.receiveShadow = true; rock99.name = "v99_ring_rock"; decor.add(rock99); }
  }
  // v87 水晶簇收細兼避開出生點/開場鏡頭：舊版前景一支巨大藍錐遮畫面，
  // 同全場風格唔夾。而家細簇三支、半埋地、遠離中心，做遠景點綴。
  for (let i = 0; i < 5; i++) {
    const a = rand() * Math.PI * 2;
    const r = rng(13, 22);
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    if (Math.hypot(cx, cz - 7) < 9) continue;
    const cluster87 = new THREE.Group(); cluster87.name = "v87_crystal";
    for (let j = 0; j < 3; j++) {
      const h87 = rng(0.45, 0.85);
      const c = new THREE.Mesh(new THREE.ConeGeometry(rng(0.14, 0.22), h87, 6), crystalMat);
      c.position.set(rng(-0.3, 0.3), h87 * 0.32, rng(-0.3, 0.3));
      c.rotation.z = rng(-0.22, 0.22); c.castShadow = true;
      cluster87.add(outlined(c, 1.1));
    }
    cluster87.position.set(cx, heightAt(cx, cz), cz);
    decor.add(cluster87);
  }
  // P0/P1 季節粒子：冬天雪花、春天花瓣（夏花粉／秋落葉共用同一系統）
  const pcfg = season.particle;
  const pCount = Math.min(pcfg.count, window.innerWidth < 700 ? Math.round(pcfg.count * 0.55) : pcfg.count);
  const pPos = new Float32Array(pCount * 3);
  const pSeed = new Float32Array(pCount);
  for (let i = 0; i < pCount; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 27;
    pPos[i * 3] = Math.cos(a) * r;
    pPos[i * 3 + 1] = rng(0.5, 18);
    pPos[i * 3 + 2] = Math.sin(a) * r;
    pSeed[i] = rand() * Math.PI * 2;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
    color: pcfg.color, size: pcfg.size, transparent: true, opacity: 0.85,
    depthWrite: false, sizeAttenuation: true
  }));
  particles.frustumCulled = false;
  decor.add(particles);
  decor.userData.season = season.id;
  decor.userData.update = (dt, t) => {
    const arr = pGeo.attributes.position.array;
    for (let i = 0; i < pCount; i++) {
      arr[i * 3 + 1] -= pcfg.fall * dt * (0.75 + 0.25 * Math.sin(pSeed[i]));
      arr[i * 3] += Math.sin(t * 0.9 + pSeed[i]) * pcfg.sway * dt;
      arr[i * 3 + 2] += Math.cos(t * 0.7 + pSeed[i]) * pcfg.sway * 0.55 * dt;
      if (arr[i * 3 + 1] < 0.15) arr[i * 3 + 1] = 17 + (pSeed[i] % 1);
      const d = Math.hypot(arr[i * 3], arr[i * 3 + 2]);
      if (d > 29) { arr[i * 3] *= 27 / d; arr[i * 3 + 2] *= 27 / d; }
    }
    pGeo.attributes.position.needsUpdate = true;
  };
  if (season.groundSnow) { // 柔和雪堆點綴（唔再刺眼純白荷包蛋）
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xc2d5e8, roughness: 0.96, metalness: 0.0, flatShading: false });
    for (let i = 0; i < 18; i++) {
      const a = rand() * Math.PI * 2, r = rng(4, 22);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const mound = ball(rng(0.45, 0.95), snowMat, 14);
      mound.scale.set(rng(0.95, 1.35), 0.22, rng(0.85, 1.2));
      mound.position.set(x, heightAt(x, z) - 0.02, z);
      mound.castShadow = false; mound.receiveShadow = true;
      decor.add(mound);
    }
  }
  return { decor, heightAt, season };
}

// 建立整個場景世界；回傳 { group, sky, stars, clouds, treeline, decor, horizon, heightAt }
// heightAt 係共用地形高度函數（新第 2 步）：main.js 角色／寵物企位都用佢。
export function buildWorld(rawPlanet) {
  const planet = seasonalPlanet(rawPlanet);
  const group = new THREE.Group();
  const horizon = planetHorizon(planet);
  const sky = makeSky(planet, horizon);
  const stars = makeStars();
  stars.visible = false; // 第 1 步預設日頭光：星星隱藏（留返將來夜晚模式用）
  const clouds = makeClouds(planet.seasonDef); // v32 積雲逐季染色
  const treeline = makeTreeline(planet.seasonDef); // 第 5 輪新第 1 步：遠景樹影環
  group.add(sky, stars, clouds, treeline);
  const { decor, heightAt, season } = decorateIsland(group, planet);
  return { group, sky, stars, clouds, treeline, decor, horizon, heightAt, season, lighting: season.light, sunDir: sunDirFor(season) };
}

// 換星球時重建地表裝飾（天空／星空／雲朵／樹影環保留，只換顏色主題；
// 地形連 heightAt 一齊重建——唔同星球唔同種子）
export function rebuildIsland(world, rawPlanet) {
  const planet = seasonalPlanet(rawPlanet);
  if (world.decor) world.decor.parent.remove(world.decor);
  if (world.treeline) world.group.remove(world.treeline);
  world.group.children
    .filter(c => c !== world.sky && c !== world.stars && c !== world.clouds && c.userData.keep !== true)
    .forEach(c => world.group.remove(c));
  world.treeline = makeTreeline(planet.seasonDef);
  world.group.add(world.treeline);
  const { decor, heightAt, season } = decorateIsland(world.group, planet);
  world.decor = decor;
  world.heightAt = heightAt;
  world.season = season;
  world.lighting = season.light;
  world.sunDir = sunDirFor(season);
  world.horizon = planetHorizon(planet);
  const u = world.sky.material.uniforms;
  u.topColor.value = hex(planet.sky).multiplyScalar(season.light.skyTopMul);
  u.bottomColor.value = world.horizon.clone();
  u.sunDir.value = world.sunDir;
  u.sunColor.value = hex(season.light.sun);
  u.horizonWarm.value = hex(season.light.horizonWarm);
  if (world.clouds && world.clouds.userData.setSeason) world.clouds.userData.setSeason(season);
  return world.decor;
}
