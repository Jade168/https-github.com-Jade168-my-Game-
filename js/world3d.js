// js/world3d.js — 3D 世界：漸層天空、星空、動漫風浮空島（toon 上色小屋／櫻花樹／雲朵／花草／水晶）
import * as THREE from "three";
import { TOON_RAMP, toonMaterial as toon } from "./toon.js"; // 第 2 步：全場共用同一條 3 段 ramp
import { painted } from "./paint.js"; // 第 3 步：canvas 手繪／漸變貼圖
import { createHeightField, buildTerrain } from "./terrain.js"; // 新第 2 步：起伏手繪地形
import { makeClouds } from "./clouds.js"; // 新第 3 步：大朵積雲（billboard puffs，舊球形雲已換走）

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
  sun: 0xfff3df, sunIntensity: 4.0,
  hemiSky: 0xffe3b8, hemiGround: 0x8a6a45, hemiIntensity: 1.1,
  rim: 0xffd9a8, rimIntensity: 0.5
};
// 地平線色：由星球天空色向暖奶油 #ffe7bd 混 72%——天空底部同霧都用佢，遠景融入天空；
// 暖斜陽下地平線係暖色，唔係冷白（第 5 輪新第 1 步；第 6 輪由 55% 推到 72%）
export function planetHorizon(planet) {
  return hex(planet.sky).lerp(new THREE.Color(0xffe7bd), 0.72);
}

const OUTLINE = 0x2a2440;
function outlined(mesh, scale = 1.06) {
  const o = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: OUTLINE, side: THREE.BackSide }));
  o.scale.multiplyScalar(scale);
  mesh.add(o);
  return mesh;
}
function box(w, h, d, mat, outlineIt = false) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true; m.receiveShadow = true;
  return outlineIt ? outlined(m, 1.05) : m;
}
function ball(r, mat, seg = 14) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg), mat);
  m.castShadow = true;
  return m;
}

function makeSky(top, bottom) {
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      topColor: { value: hex(top).multiplyScalar(0.68) }, // 天頂加深少少，漸變層次出嚟（第 5 輪）
      bottomColor: { value: hex(bottom) },
      sunDir: { value: SUN_DIR },
      sunColor: { value: hex(PALETTE.sun) },
      horizonWarm: { value: hex(0xffe9c4) },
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
function makeTreeline() {
  const geo = new THREE.ConeGeometry(1, 1, 6);
  const mat = toon(0x2e5d46); // Phase2 深藍綠剪影，霧沖淡後仍讀得出樹影
  const count = 64;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  let seed = 1234567;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand() * 0.1;
    const r = 66 + rand() * 28;
    const h = 7 + rand() * 9;
    const w = 2.5 + rand() * 3.5;
    p.set(Math.cos(a) * r, -4 + h / 2 + rand() * 2, Math.sin(a) * r);
    q.setFromAxisAngle(up, rand() * Math.PI);
    s.set(w, h, w);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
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

function decorateIsland(group, planet) {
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
  const grassMat = painted(planet.ground, "groundSide");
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
      s: rng(0.85, 1.3), rotY: -a + Math.PI / 2 + rng(-0.3, 0.3)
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
  const island = new THREE.Mesh(new THREE.CylinderGeometry(26, 23, 3, 48), grassMat);
  island.position.y = -1.5;
  island.receiveShadow = true;
  group.add(island);
  const under1 = new THREE.Mesh(new THREE.ConeGeometry(23, 13, 48, 1, true), rockMat);
  under1.position.y = -9.5; under1.rotation.x = Math.PI;
  group.add(under1);
  const under2 = new THREE.Mesh(new THREE.ConeGeometry(14, 11, 32, 1, true), rockDark);
  under2.position.y = -17; under2.rotation.x = Math.PI;
  group.add(under2);
  const tip = ball(1.6, crystalMat, 10);
  tip.position.y = -23.5;
  group.add(tip);

  const decor = new THREE.Group();
  group.add(decor);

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
    const h = new THREE.Group();
    const wall = pick(wallMats), roof = pick(roofMats);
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

  // Phase2 動漫樹：彎樹幹＋分枝＋層疊扁葉團（icosahedron 切面、每團描邊、
  // 底層深色、頂層左上高光團）——唔再係光滑圓球／淨色錐體
  const leafDark = [painted(0x2c7a3f, "leaf"), painted(0x35794a, "leaf")];
  const leafLight = [painted(0x7ed957, "leaf"), painted(0x9be15d, "leaf")];
  const sakuraDark = painted(0xf28bb4, "sakura");
  const sakuraLight = painted(0xffd3e6, "sakura");
  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  function leafBlob(r, mat, sx = 1.25, sy = 0.72) {
    const b = new THREE.Mesh(blobGeo, mat);
    b.scale.set(r * sx, r * sy, r * sx);
    b.rotation.set(rng(-0.4, 0.4), rng(0, Math.PI * 2), rng(-0.4, 0.4));
    b.castShadow = true;
    return outlined(b, 1.045);
  }
  function branch(x, y, z, len, ang, tilt) {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, len, 7), trunkMat);
    br.position.set(x, y, z);
    br.rotation.set(Math.cos(ang) * tilt, 0, Math.sin(ang) * tilt);
    br.castShadow = true;
    return br;
  }
  function tree(x, z, kindT) {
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
      // 松樹：四層垂邊扁錐（每層描邊、層間深色影層）＋頂尖
      for (let j = 0; j < 4; j++) {
        const r = 1.45 - j * 0.30, y = 1.95 + j * 0.62;
        const shadow = new THREE.Mesh(new THREE.ConeGeometry(r * 1.02, 0.34, 11), pick(leafDark));
        shadow.position.set(cx, y - 0.16, 0); shadow.castShadow = true; t.add(shadow);
        const c = new THREE.Mesh(new THREE.ConeGeometry(r, 0.78, 11), pick(leafMats));
        c.position.set(cx, y, 0); c.rotation.y = rng(0, 3);
        c.castShadow = true; t.add(outlined(c, 1.04));
        const hi = leafBlob(r * 0.34, pick(leafLight), 1.3, 0.5);
        hi.position.set(cx - r * 0.42, y + 0.30, r * 0.30); t.add(hi);
      }
      const tipC = new THREE.Mesh(new THREE.ConeGeometry(0.30, 0.85, 9), pick(leafLight));
      tipC.position.set(cx, 4.55, 0); tipC.castShadow = true; t.add(outlined(tipC, 1.05));
    } else {
      const sakura = kindT === "sakura";
      const mid = sakura ? (rand() > 0.5 ? sakuraMat : sakuraMat2) : pick(leafMats);
      const dark = sakura ? sakuraDark : pick(leafDark);
      const light = sakura ? sakuraLight : pick(leafLight);
      // 底層深色大團（陰影面）→ 中層主團 → 頂層高光團，層疊出動漫樹冠
      const layers = [
        { y: 2.35, r: 1.12, mat: dark, n: 3, spread: 0.62 },
        { y: 2.85, r: 1.02, mat: mid, n: 4, spread: 0.72 },
        { y: 3.38, r: 0.80, mat: mid, n: 3, spread: 0.5 },
        { y: 3.82, r: 0.55, mat: light, n: 2, spread: 0.3 }
      ];
      for (const L of layers) {
        for (let j = 0; j < L.n; j++) {
          const a = (j / L.n) * Math.PI * 2 + rng(0, 1.2);
          const rr = j === 0 ? 0 : L.spread * rng(0.7, 1.1);
          const b = leafBlob(L.r * rng(0.85, 1.12), L.mat);
          b.position.set(cx + Math.cos(a) * rr, L.y + rng(-0.14, 0.14), Math.sin(a) * rr);
          t.add(b);
        }
      }
      // 左上受光高光小團（太陽喺 +X 高處，畫面高光放頂側）
      const hi = leafBlob(0.42, light, 1.35, 0.55);
      hi.position.set(cx + 0.55, 3.95, 0.35); t.add(hi);
      if (sakura) { // 櫻花垂枝花簇
        for (let j = 0; j < 4; j++) {
          const a = rng(0, Math.PI * 2);
          const b = leafBlob(rng(0.3, 0.45), sakuraLight, 1.1, 0.85);
          b.position.set(cx + Math.cos(a) * 1.15, rng(2.0, 2.5), Math.sin(a) * 1.15);
          t.add(b);
        }
      }
    }
    t.position.set(x, heightAt(x, z), z);
    t.scale.setScalar(rng(0.9, 1.4));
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
    const geo = new THREE.ConeGeometry(0.13, 0.34, 5);
    geo.translate(0, 0.16, 0);
    const mat = painted(0x46b45e, "leaf");
    const count = 300;
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion();
    const e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2, r = 2.5 + Math.pow(rand(), 0.7) * 21;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      e.set(rng(-0.22, 0.22), rng(0, Math.PI * 2), rng(-0.22, 0.22));
      q.setFromEuler(e);
      const k = rng(0.55, 1.05);
      sc.set(k, k * rng(0.8, 1.5), k);
      v.set(x, heightAt(x, z) - 0.03, z);
      m.compose(v, q, sc);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = false; mesh.receiveShadow = true;
    decor.add(mesh);
  }
  // 灌木：屋邊／路邊深淺葉團
  function bush(x, z) {
    const b = new THREE.Group();
    const n = 3 + Math.floor(rand() * 2);
    for (let j = 0; j < n; j++) {
      const blob = leafBlob(rng(0.42, 0.68), j === 0 ? pick(leafDark) : pick(leafMats));
      blob.position.set(rng(-0.45, 0.45), rng(0.32, 0.62), rng(-0.45, 0.45));
      b.add(blob);
    }
    const hi = leafBlob(0.3, pick(leafLight), 1.3, 0.55);
    hi.position.set(0.3, 0.78, 0.2); b.add(hi);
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
    const kindT = rand() < 0.3 ? "sakura" : (rand() < 0.35 ? "pine" : "leaf");
    tree(x, z, kindT);
  }
  for (let i = 0; i < 44; i++) {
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
  // 水晶簇
  for (let i = 0; i < 7; i++) {
    const a = rand() * Math.PI * 2;
    const r = rng(6, 21);
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    const c = new THREE.Mesh(new THREE.ConeGeometry(rng(0.3, 0.5), rng(1.1, 2.2), 6), crystalMat);
    c.position.set(cx, heightAt(cx, cz) + rng(0.5, 0.9), cz); // 新第 2 步：跟地形
    c.rotation.z = rng(-0.15, 0.15);
    c.castShadow = true;
    decor.add(c);
  }
  return { decor, heightAt };
}

// 建立整個場景世界；回傳 { group, sky, stars, clouds, treeline, decor, horizon, heightAt }
// heightAt 係共用地形高度函數（新第 2 步）：main.js 角色／寵物企位都用佢。
export function buildWorld(planet) {
  const group = new THREE.Group();
  const horizon = planetHorizon(planet);
  const sky = makeSky(planet.sky, "#" + horizon.getHexString());
  const stars = makeStars();
  stars.visible = false; // 第 1 步預設日頭光：星星隱藏（留返將來夜晚模式用）
  const clouds = makeClouds(); // 新第 3 步：大朵積雲（js/clouds.js，billboard puffs）
  const treeline = makeTreeline(); // 第 5 輪新第 1 步：遠景樹影環
  group.add(sky, stars, clouds, treeline);
  const { decor, heightAt } = decorateIsland(group, planet);
  return { group, sky, stars, clouds, treeline, decor, horizon, heightAt };
}

// 換星球時重建地表裝飾（天空／星空／雲朵／樹影環保留，只換顏色主題；
// 地形連 heightAt 一齊重建——唔同星球唔同種子）
export function rebuildIsland(world, planet) {
  if (world.decor) world.decor.parent.remove(world.decor);
  world.group.children
    .filter(c => c !== world.sky && c !== world.stars && c !== world.clouds && c !== world.treeline && c.userData.keep !== true)
    .forEach(c => world.group.remove(c));
  const { decor, heightAt } = decorateIsland(world.group, planet);
  world.decor = decor;
  world.heightAt = heightAt;
  world.horizon = planetHorizon(planet);
  world.sky.material.uniforms.topColor.value = hex(planet.sky).multiplyScalar(0.68);
  world.sky.material.uniforms.bottomColor.value = world.horizon;
  return world.decor;
}
