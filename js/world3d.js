// js/world3d.js — 3D 世界：漸層天空、星空、動漫風浮空島（toon 上色小屋／櫻花樹／雲朵／花草／水晶）
import * as THREE from "three";
import { TOON_RAMP, toonMaterial as toon } from "./toon.js"; // 第 2 步：全場共用同一條 3 段 ramp
import { painted, leafCardTexture, grassCardTexture, treelineTexture } from "./paint.js"; // Phase3 葉團／草叢貼片＋遠景剪影 // 第 3 步：canvas 手繪／漸變貼圖
import { createHeightField, buildTerrain } from "./terrain.js"; // 新第 2 步：起伏手繪地形
import { makeClouds } from "./clouds.js";
import { seasonalPlanet, seasonForPlanet } from "./seasons.js";
import { makeInstanced83, modelReady83 } from "./models83.js"; // v83 Bob裝飾（小屋/雪松/灌木instancing） // 新第 3 步：大朵積雲（billboard puffs，舊球形雲已換走）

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
void main() {
  float h = normalize(vPos + vec3(0.0, offset, 0.0)).y;
  vec3 col = mix(bottomColor, topColor, max(pow(max(h, 0.0), 0.6), 0.0));
  vec3 dir = normalize(vPos);
  float sunAmt = max(dot(dir, sunDir), 0.0);
  // 地平線附近加暖色帶：太陽嗰邊最暖，對面地平線都有 0.30 底色，唔會得一邊暖
  // （第 6 輪微調：v24 驗收話暖色只喺太陽嗰邊，對面地平線係冷灰）
  float band = (1.0 - smoothstep(0.0, 0.35, h)) * (0.30 + 0.70 * smoothstep(0.2, 0.9, sunAmt));
  col = mix(col, horizonWarm, band * 0.38);
  // 柔和太陽光暈——唔要硬圓盤
  col += sunColor * (pow(sunAmt, 24.0) * 0.9 + pow(sunAmt, 6.0) * 0.22);
  // Phase2 手繪雲帶：地平線上幾條扁長雲紋（動漫背景常見），按方位角拉長
  float az = atan(dir.z, dir.x);
  float streak = sin(az * 7.0 + h * 22.0) * sin(az * 3.0 - h * 9.0);
  float cloudBand = smoothstep(0.62, 0.95, streak) * smoothstep(0.42, 0.16, h) * smoothstep(0.015, 0.07, h);
  col = mix(col, vec3(1.0, 0.96, 0.90), cloudBand * 0.55);
  float streak2 = sin(az * 11.0 - h * 30.0 + 2.0);
  float cloudBand2 = smoothstep(0.75, 0.98, streak2) * smoothstep(0.65, 0.35, h) * smoothstep(0.10, 0.22, h);
  col = mix(col, vec3(1.0, 0.98, 0.94), cloudBand2 * 0.35);
  // v87 遠山剪影：兩層鋸齒山脊＋雪帽，地平線唔再一條白線，主角白髮有深色背景襯
  float ridge = 0.075 + 0.065 * abs(sin(az * 5.0 + 1.3)) + 0.038 * abs(sin(az * 11.0)) + 0.02 * abs(sin(az * 23.0)); // v146山脊高低錯落
  float mtn = smoothstep(ridge, ridge - 0.012, h) * smoothstep(-0.02, 0.015, h);
  col = mix(col, vec3(0.38, 0.50, 0.72), mtn * 0.58); // v146遠山層次加強
  float cap = smoothstep(ridge - 0.018, ridge - 0.004, h) * mtn;
  col = mix(col, vec3(0.92, 0.96, 1.0), cap * 0.5);
  float ridge2 = 0.028 + 0.030 * abs(sin(az * 7.0 + 4.0)) + 0.016 * abs(sin(az * 15.0 + 2.0));
  float mtn2 = smoothstep(ridge2, ridge2 - 0.010, h) * smoothstep(-0.02, 0.01, h);
  col = mix(col, vec3(0.26, 0.38, 0.58), mtn2 * 0.55);
  // 飽和提升：霧＋分級會將天空沖到灰白，推返出動漫藍
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, 1.85);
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
    depthWrite: false
  });
  return new THREE.Mesh(new THREE.SphereGeometry(600, 32, 20), mat);
}

// 遠景樹影環：最平嘅深度提示——一圈霧中深色樹影，等地平線唔係一條硬線
// （Forest Stroll 做法：錐體放 62–90 單位外，溶入霧；呢度 66–94，一個 InstancedMesh 一個 draw call）
function makeTreeline(season = seasonForPlanet(null)) {
  // Phase3：灰三角形圓錐換 3 層畫好嘅森林／山丘剪影環帶（canvas 鋸齒樹線貼圖），
  // 越遠越淡、越偏藍紫（大氣透視）；每層一個 cylinder draw call，合共 3 個
  const g = new THREE.Group();
  const layers = [
    { r: 54, h: 15, y: 0.5, color: season.treeline[0], rep: 6, v: 0 },
    { r: 68, h: 19, y: 2.5, color: season.treeline[1], rep: 8, v: 1 },
    { r: 86, h: 24, y: 5.0, color: season.treeline[2], rep: 10, v: 2 }
  ];
  for (const L of layers) {
    const tex = treelineTexture(L.color, L.v).clone();
    tex.needsUpdate = true; tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(L.rep, -1); // cylinder UV 上下反轉，剪影唔好變冰柱
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, alphaTest: 0.35, side: THREE.BackSide, depthWrite: false, fog: false // 色已預先大氣透視，唔再俾霧沖走
    });
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(L.r, L.r, L.h, 64, 1, true), mat);
    ring.position.y = L.y;
    g.add(ring);
  }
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
  const under1 = new THREE.Mesh(new THREE.ConeGeometry(44, 16, 64, 1, true), rockMat);
  under1.position.y = -9.5; under1.rotation.x = Math.PI;
  group.add(under1);
  const under2 = new THREE.Mesh(new THREE.ConeGeometry(26, 13, 48, 1, true), rockDark);
  under2.position.y = -17; under2.rotation.x = Math.PI;
  group.add(under2);
  const tip = ball(1.6, crystalMat, 10);
  tip.position.y = -23.5;
  group.add(tip);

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
    else { // 後備：兩層錐+幹，各一個InstancedMesh
      const dummy99 = new THREE.Object3D();
      const cone99 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.25, 3.4, 8), painted(season.leafDark, "leaf"), pines99.length);
      const cone299 = new THREE.InstancedMesh(new THREE.ConeGeometry(0.85, 2.4, 8), painted(season.leaf[0], "leaf"), pines99.length);
      const trunk99 = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.22, 1.1, 7), trunkMat, pines99.length);
      pines99.forEach((t, i) => { const k = t.s / 5.2;
        dummy99.rotation.set(0, t.rot, 0); dummy99.scale.setScalar(k);
        dummy99.position.set(t.x, t.y + 2.35 * k, t.z); dummy99.updateMatrix(); cone99.setMatrixAt(i, dummy99.matrix);
        dummy99.position.set(t.x, t.y + 3.9 * k, t.z); dummy99.updateMatrix(); cone299.setMatrixAt(i, dummy99.matrix);
        dummy99.position.set(t.x, t.y + 0.55 * k, t.z); dummy99.updateMatrix(); trunk99.setMatrixAt(i, dummy99.matrix); });
      for (const m99 of [cone99, cone299, trunk99]) { m99.instanceMatrix.needsUpdate = true; m99.castShadow = true; m99.name = "v99_ring_pine_fallback"; decor.add(m99); }
    }
    const shrubInst99 = makeInstanced83("shrub", shrubs99);
    if (shrubInst99) { shrubInst99.name = "v99_ring_shrub"; decor.add(shrubInst99); }
    else {
      const dummy99 = new THREE.Object3D();
      const shrub99 = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.75, 1), painted(season.leaf[0], "leaf"), shrubs99.length);
      shrubs99.forEach((t, i) => { dummy99.rotation.set(0, t.rot, 0); dummy99.scale.set(t.s, t.s * 0.72, t.s);
        dummy99.position.set(t.x, t.y + 0.45 * t.s, t.z); dummy99.updateMatrix(); shrub99.setMatrixAt(i, dummy99.matrix); });
      shrub99.instanceMatrix.needsUpdate = true; shrub99.castShadow = true; shrub99.name = "v99_ring_shrub_fallback"; decor.add(shrub99);
    }
    { const dummy99 = new THREE.Object3D();
      const rock99 = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.7, 0), painted(0x71809a, "rock"), rocks99.length); // v99 藍灰岩同雪地拉開對比
      rocks99.forEach((t, i) => { const k = 0.7 + rnd99() * 1.3;
        dummy99.rotation.set(rnd99() * 0.6, t.rot, rnd99() * 0.6); dummy99.scale.set(k, k * 0.75, k);
        dummy99.position.set(t.x, t.y + 0.28 * k, t.z); dummy99.updateMatrix(); rock99.setMatrixAt(i, dummy99.matrix); });
      rock99.instanceMatrix.needsUpdate = true; rock99.castShadow = true; rock99.receiveShadow = true; rock99.name = "v99_ring_rock"; decor.add(rock99); }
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
    color: pcfg.color, size: pcfg.size, transparent: true, opacity: 0.92,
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
  if (season.groundSnow) { // 雪堆／雪人點綴（純裝飾，唔加碰撞）
    const snowMat = toon(0xffffff);
    for (let i = 0; i < 18; i++) {
      const a = rand() * Math.PI * 2, r = rng(4, 22);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const mound = ball(rng(0.45, 1.05), snowMat, 12);
      mound.scale.y = 0.32;
      mound.position.set(x, heightAt(x, z) + 0.05, z);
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
