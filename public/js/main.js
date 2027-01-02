// js/main.js — 進入點：Three.js 場景、相機、玩家公仔、寵物跟班、操控、動畫迴圈
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { buildWorld, rebuildIsland, PALETTE, SUN_DIR } from "./world3d.js";
import { createCharacter, updateCharacter } from "./characters3d.js";
import { createPlayer } from "./player3d.js";
import { createPetModel } from "./pet3d.js";
import { whenModels83 } from "./models83.js"; // v83 Bob模型載完重建裝飾
import { assistantFor } from "./data.js";
import { loadState, saveState, state, currentPlanet, TEST_MODE } from "./state.js";
import { initUI, showGame, hideLoading, refreshStats, refreshAssistant, renderPlanets } from "./ui.js";
import { handlers, startTicking } from "./game.js";
import { createPostFX } from "./postfx.js";
import { createDirector } from "./cinematic.js";
import { mainExposure141, isSoftwareGl141 } from "./env.js"; // v141主城只校曝光，唔換四季

const scene = new THREE.Scene(); scene.background=new THREE.Color(0x3a80cc); // v112 context/postfx異常都唔好黑底
scene.fog = new THREE.Fog(0x4b8fd6, 120, 380); // 深藍遠霧，島嶼同山脈唔再被白霧圍繞；霧色＝地平線色（buildWorld 後再按星球同步）

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 1200);
camera.position.set(4.2, 5.2, 15.4); // v99 出生點(0,7)全身跟隨：距離約10、俯角約65°，唔再貼頭頂/只見頭

window.__aenoBootStage = "main:webgl";
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight); // 第 1 步：手機直屏效能上限 1.5
renderer.shadowMap.enabled = !isSoftwareGl141(); // v141軟件降級關影，真機照2048
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = mainExposure141(0.72); // v141明亮日間校準（四季表再套） // 第 5 輪新第 1 步：Forest Stroll 黃金時刻數值（之前 1.15 係正午白光）；第 6 輪微調：0.68→0.72 小幅提亮，暖色唔好焗到暗沉
renderer.domElement.id="sceneCanvas95"; document.body.appendChild(renderer.domElement);
renderer.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();window.__aenoCtxLost112=true;console.warn("[aeno] WebGL context lost,等恢復");});
renderer.domElement.addEventListener("webglcontextrestored",()=>{window.__aenoCtxLost112=false;try{fx.setQuality("off",false);}catch{} onResize(); console.info("[aeno] WebGL context已恢復,重建後期");});
const fx = createPostFX(renderer, scene, camera);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enableZoom = true;              // 雙指／滾輪縮放
controls.zoomSpeed = 1.15;
controls.enablePan = false; // v148 唔准pan拖走目標去虛空望穿地平線
controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };
controls.minDistance = 5; // v99 跟隨最近5，唔再貼到只見頭頂
controls.maxDistance = 78; // v148 總覽拉遠上限收窄:95時鏡頭出到島外近水平,畫面下半見白色倒錐底面+天空包領地(Peter截圖)
// v99 相機分模式：跟隨（距離≤14）俯角polar夾50–75°睇全身；總覽（≥20）放開8–76°(v148唔准近水平穿地平線)；中間平滑過渡唔跳
const CAM99 = { followMin: 50, followMax: 75, overMin: 8, overMax: 76, blendFrom: 14, blendTo: 20, targetOff: 1.0 };
controls.minPolarAngle = THREE.MathUtils.degToRad(CAM99.followMin);
controls.maxPolarAngle = THREE.MathUtils.degToRad(CAM99.followMax);
controls.target.set(0, 1.0, 7); // v99 目標=主角+1.0（腰胸之間），全身入鏡唔切腳
const camDist99 = () => (window.innerHeight > window.innerWidth ? 9.5 : 8.5); // v99 直屏9.5（9–10內）
function resetCamera99() {
  const a = avatar ? avatar.position : { x: 0, y: world && world.heightAt ? world.heightAt(0, 7) : 0, z: 7 };
  controls.target.set(a.x, a.y + CAM99.targetOff, a.z);
  let dx = camera.position.x - a.x, dz = camera.position.z - a.z;
  const hl = Math.hypot(dx, dz);
  if (hl < 0.5) { dx = 0.45; dz = 0.89; } else { dx /= hl; dz /= hl; }
  const d = camDist99(), polar = THREE.MathUtils.degToRad(62);
  camera.position.set(a.x + dx * Math.sin(polar) * d, a.y + CAM99.targetOff + Math.cos(polar) * d, a.z + dz * Math.sin(polar) * d);
  controls.update();
}
window.__aenoResetCam99 = resetCamera99;
function updateCameraMode99() {
  if (FACE_CAM) return; // 驗收正面鏡唔受跟隨俯角夾
  const d = camera.position.distanceTo(controls.target);
  const t = THREE.MathUtils.clamp((d - CAM99.blendFrom) / (CAM99.blendTo - CAM99.blendFrom), 0, 1);
  const lerp = (a, b) => a + (b - a) * t;
  controls.minPolarAngle = THREE.MathUtils.degToRad(lerp(CAM99.followMin, CAM99.overMin));
  controls.maxPolarAngle = THREE.MathUtils.degToRad(lerp(CAM99.followMax, CAM99.overMax));
  // v99 自己再夾一次polar：OrbitControls damping/瞬移鏡頭嗰幀未必即刻夾返（實玩量到polar0.1），
  // 跟隨模式唔可以俾玩家拖到正上方只見頭頂；總覽先放開。
  { const off0 = camera.position.clone().sub(controls.target);
    const sph = new THREE.Spherical().setFromVector3(off0);
    const phi = THREE.MathUtils.clamp(sph.phi, controls.minPolarAngle, controls.maxPolarAngle);
    if (Math.abs(phi - sph.phi) > 0.0001) { sph.phi = phi;
      camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));
      camera.lookAt(controls.target); } }
  const off = camera.position.clone().sub(controls.target);
  window.__aenoCam99 = { mode: t < 0.5 ? "follow" : "overview", dist: +off.length().toFixed(2),
    polarDeg: +(THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(off.y / Math.max(d, 0.001), -1, 1)))).toFixed(1),
    minPolarDeg: +THREE.MathUtils.radToDeg(controls.minPolarAngle).toFixed(1),
    maxPolarDeg: +THREE.MathUtils.radToDeg(controls.maxPolarAngle).toFixed(1),
    minDistance: controls.minDistance,
    targetOff: avatar ? +(controls.target.y - avatar.position.y).toFixed(2) : null };
}
renderer.domElement.style.touchAction = "none";

// 鏡頭縮放掣（＋拉近／－拉遠）：直接改鏡頭同目標嘅距離，跟隨邏輯會保留呢個距離
function dollyBy(factor) {
  const off = camera.position.clone().sub(controls.target);
  const len = THREE.MathUtils.clamp(off.length() * factor, controls.minDistance, controls.maxDistance);
  off.setLength(len);
  camera.position.copy(controls.target).add(off);
}
const zoomInBtn = document.getElementById("zoomIn");
const zoomOutBtn = document.getElementById("zoomOut");
if (zoomInBtn) zoomInBtn.addEventListener("click", () => dollyBy(0.75));
if (zoomOutBtn) zoomOutBtn.addEventListener("click", () => dollyBy(1.33));
const camResetBtn99 = document.getElementById("camReset99");
if (camResetBtn99) camResetBtn99.addEventListener("click", () => resetCamera99()); // v99 重置鏡頭掣（⌂）

// 光源（第 1 步動漫色板：暖太陽＋粉藍天光／粉紅地光，陰影帶色）
const hemi = new THREE.HemisphereLight(PALETTE.hemiSky, PALETTE.hemiGround, PALETTE.hemiIntensity);
scene.add(hemi);
const key = new THREE.DirectionalLight(PALETTE.sun, PALETTE.sunIntensity);
key.position.set(SUN_DIR.x * 40, SUN_DIR.y * 40, SUN_DIR.z * 40); // 第 5 輪新第 1 步：暖斜陽 16° 側光（+X 方向），長影先令山丘／樹冠讀得出明暗面
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -18; // v99 影盒±18跟主角（舊±30固定原點，行遠就冇影/影糊）
key.shadow.camera.right = 18;
key.shadow.camera.top = 18;
key.shadow.camera.bottom = -18;
key.shadow.camera.far = 90;
key.shadow.bias = -0.0005;
key.shadow.normalBias = 0.02;
key.shadow.radius = 2.5;
scene.add(key); scene.add(key.target); // v99 影盒目標跟主角要入場景先更新
const rim = new THREE.DirectionalLight(PALETTE.rim, PALETTE.rimIntensity);
rim.position.set(-14, 8, -10);
scene.add(rim);

let world = null;
let pet = null;            // 動物助手（寵物跟班）
let petKind = "quadruped";
let petCtl = null;         // 真・動物模型控制器（有真模型嘅物種先有，冇就用程式動物）
window.__aenoPetGlb = false; // 驗收診斷：true = 寵物已換上真 GLB 模型，false = 程式動物後備
window.__aenoPetError = "";  // 驗收診斷：最近一次寵物真模型載入失敗原因（空字串 = 無失敗／已成功）
window.__aenoPetFetch = "";  // 驗收診斷：petdebug 模式先做 fox.glb fetch 探測
let petSeq = 0;            // placePet 序號，防 async 載入換錯星球
const _petPrev = new THREE.Vector3();
let playerCtl = null;      // 真・GLB 公仔（載入失敗 = null，改用寵物做可操控角色）
let avatar = null;         // 被操控移動嘅 Object3D（優先玩家公仔）
let clock = new THREE.Clock();
const director = createDirector({ camera, controls, getAvatar: () => avatar });

const ISLAND_R = 45; // v48 可行走半徑45（島頂48留邊），玩家行得出小框去新地       // 可行走半徑（浮島頂半徑 26，留邊）
// 行走 2.6 m/s：舊 3.4 m/s 係競步速度，步頻要 4.2 步/秒先跟得上地面，
// 睇落急促；2.6 m/s 配速度對齊步頻約 3.2 步/秒，步態自然啲。
const WALK_SPEED = 2.6, RUN_SPEED = 6.8;

function disposeTree(obj) {
  obj.traverse(o => {
    if (o.geometry && !o.geometry.userData.shared83) o.geometry.dispose(); // v83 共用幾何唔dispose
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(m => { if (!m.userData.shared83) m.dispose(); });
    }
  });
}

function placePet() {
  const { assistant } = assistantFor(state.planetId);
  const seq = ++petSeq;
  if (petCtl) { petCtl.dispose(); petCtl = null; }
  window.__aenoPetGlb = false;
  if (pet) { scene.remove(pet); disposeTree(pet); }
  pet = createCharacter(assistant);
  petKind = assistant.kind;
  pet.userData.baseY = 0;
  // 有玩家公仔就企喺公仔側邊做跟班；冇就企中間做主角
  // 新第 2 步：企位高度跟地形 heightAt，唔係 y=0
  const gy = (x, z) => (world && world.heightAt ? world.heightAt(x, z) : 0);
  if (avatar && avatar !== pet) pet.position.set(avatar.position.x + 1.6, gy(avatar.position.x + 1.6, avatar.position.z + 0.8), avatar.position.z + 0.8);
  else pet.position.set(0, gy(0, 2.5), 2.5);
  scene.add(pet);
  if (!playerCtl) avatar = pet;
  _petPrev.copy(pet.position);
  // 有真模型嘅物種：async 載入後無縫換走程式動物（載入期間照用住程式動物先）
  createPetModel(assistant).then(ctl => {
    if (!ctl || seq !== petSeq || !pet) { if (ctl) ctl.dispose(); return; }
    const old = pet;
    ctl.object.position.copy(old.position);
    ctl.object.rotation.copy(old.rotation);
    scene.remove(old);
    disposeTree(old);
    pet = ctl.object;
    petCtl = ctl;
    window.__aenoPetGlb = true;
    window.__aenoPetError = "";
    console.info("[aeno] 寵物真模型已載入：", assistant.species);
    petKind = "glbpet"; // GLB 動物面向 +Z（同公仔一樣），headingFor 用預設公式
    scene.add(pet);
    if (avatar === old) avatar = pet;
    _petPrev.copy(pet.position);
  }).catch(err => { window.__aenoPetError = String((err && err.message) || err); console.warn("[aeno] 寵物真模型載入失敗，保留程式動物：", assistant.species, err); });
}

// v32 天空光照包：按季節 light 表套太陽/半球/rim/霧距/曝光（霧色＝地平線色）
function applyLighting() {
  if (!world || !world.lighting) return;
  const L = world.lighting;
  scene.fog.color.set(world.horizon);
  scene.fog.near = L.fogNear || 90;
  scene.fog.far = L.fogFar || 280;
  key.color.set(L.sun); key.intensity = L.sunI;
  key.position.copy(world.sunDir).multiplyScalar(40);
  hemi.color.set(L.hemiSky); hemi.groundColor.set(L.hemiGround); hemi.intensity = L.hemiI;
  rim.color.set(L.rim); rim.intensity = L.rimI;
  renderer.toneMappingExposure = mainExposure141(L.exposure); // v141曝光+0.10封頂0.84，保留四季身份
  window.__aenoLighting = world.season ? world.season.id : "";
}
function switchPlanet(planet) { if(state.boundPlanet&&planet.id!==state.boundPlanet&&!TEST_MODE) return; // v46 綁定鎖死，switchPlanet 只限測試
  rebuildIsland(world, planet);
  applyLighting();
  placePet();
}

function clampToIsland(obj, r = ISLAND_R) {
  // 第 8 輪 v27：島邊界每幀強制執行（唔只係郁緊嗰陣）——任何路徑郁到位置
  // （搖桿殘留、AUTO_WALK、換星球、寵物跟隨）都唔可以離開島
  const d = Math.hypot(obj.position.x, obj.position.z);
  if (d > r) { obj.position.x *= r / d; obj.position.z *= r / d; }
  return obj;
}

// ---------- 操控：鍵盤 + 虛擬搖桿 ----------
const keys = {};
// 驗收鉤子 ?autowalk=1：自動向前行，畀雲端瀏覽器驗收行走動畫用
// （瀏覽器工具做唔到長按 W）；正常開 game 唔帶參數就完全唔受影響。
const AUTO_WALK = new URLSearchParams(location.search).has("autowalk");
// 驗收鉤子 ?facecam=1：鏡頭移到主角正面，睇面孔／眨眼用（正常遊玩唔帶參數就唔受影響）
const FACE_CAM = new URLSearchParams(location.search).has("facecam");
window.addEventListener("keydown", e => {
  if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
  keys[e.code] = true;
  if (e.code === "KeyE" && playerCtl) playerCtl.playEmote("agree");
});
window.addEventListener("keyup", e => { keys[e.code] = false; });
// v48 切頁黏鍵：blur/隱藏即清鍵盤+搖桿，返嚟唔會自己行
const resetInput48 = () => { for (const k in keys) keys[k] = false; joy.x = 0; joy.y = 0; joy.active = false; if (window.__aenoJoyReset) window.__aenoJoyReset(); };
window.addEventListener("blur", resetInput48);
document.addEventListener("visibilitychange", () => { if (document.hidden) resetInput48(); });
// v48 建築碰撞：圓形推開可沿牆滑，城牆環唔加（未有城門防困死）
function resolveCollisions48(obj) {
  for (let i = 0; i < 2; i++) for (const c of window.__aenoColliders || []) {
    let dx = obj.position.x - c.x, dz = obj.position.z - c.z;
    const min = c.r + 0.35; let d = Math.hypot(dx, dz);
    if (d < min) { if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
      obj.position.x = c.x + dx / d * min; obj.position.z = c.z + dz / d * min; }
  }
}

const joy = { x: 0, y: 0, active: false };
function initJoystick() {
  const base = document.getElementById("joy");
  const knob = document.getElementById("joyKnob");
  if (!base || !knob) return;
  let pid = null;
  const setKnob = (dx, dy) => { knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; };
  const handle = e => {
    const r = base.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2 - 8;
    const len = Math.hypot(dx, dy);
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    joy.x = dx / max; joy.y = dy / max; joy.active = true;
    setKnob(dx, dy);
  };
  base.addEventListener("pointerdown", e => { pid = e.pointerId; base.setPointerCapture(pid); handle(e); });
  base.addEventListener("pointermove", e => { if (e.pointerId === pid) handle(e); });
  const end = e => { if (e.pointerId === pid) { pid = null; joy.x = 0; joy.y = 0; joy.active = false; setKnob(0, 0); } };
  window.__aenoJoyReset = () => { pid = null; setKnob(0, 0); };
  base.addEventListener("pointerup", end);
  base.addEventListener("lostpointercapture", end);
  base.addEventListener("pointercancel", end);
}

function inputVector() {
  let f = 0, r = 0;
  if (AUTO_WALK) f += 1; // 驗收鉤子：自動向前行
  if (keys["KeyW"] || keys["ArrowUp"]) f += 1;
  if (keys["KeyS"] || keys["ArrowDown"]) f -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) r += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) r -= 1;
  if (joy.active) { f += -joy.y; r += joy.x; }
  const len = Math.hypot(f, r);
  if (len > 1) { f /= len; r /= len; }
  return { f, r, mag: Math.min(1, len) };
}

function angleLerp(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

// 朝向公式：GLB 公仔面向 +Z；四足／龍／水生／爬行寵物面向 +X，要減 90°
function headingFor(obj, dx, dz) {
  const base = Math.atan2(dx, dz);
  if (obj === pet && ["quadruped", "dragon", "aquatic", "reptile"].includes(petKind)) return base - Math.PI / 2;
  return base;
}

const _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _dir = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3(), _prevTarget = new THREE.Vector3(), _targetDelta = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

// v74 語音導航：助手帶主角行去目的地（城牆/建築/中心）；搖桿/鍵盤一郁即接管取消，兩種控制並存
let nav74 = null;
window.__aenoNav74 = {
  goTo(x, z, opts = {}) { nav74 = { x, z, yOff: opts.yOff || 0, faceOut: !!opts.faceOut, speedMul: Math.max(1, Math.min(1.8, +opts.speedMul || 1)),
    label: opts.label || "", arrived: false }; return true; },
  cancel() { nav74 = null; },
  state: () => nav74 ? { ...nav74 } : null,
};
function updateMovement(dt) {
  if (!avatar) return;
  const { f, r, mag } = inputVector();
  if (mag > 0.08 && nav74) nav74 = null; // 圓圈搖桿/鍵盤優先，玩家隨時接管
  if (mag <= 0.08 && nav74 && !nav74.arrived) {
    const dx = nav74.x - avatar.position.x, dz = nav74.z - avatar.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.6) { nav74.arrived = true;
      if (nav74.faceOut) { const a = Math.atan2(avatar.position.x, avatar.position.z);
        avatar.rotation.y = a; // 面向城外
        camera.position.set(avatar.position.x - Math.sin(a) * 7.5,
          avatar.position.y + 3.6, avatar.position.z - Math.cos(a) * 7.5); }
      window.dispatchEvent(new CustomEvent("aeno-nav-arrived", { detail: { label: nav74.label } }));
    } else {
      const sp = (dist > 6 ? RUN_SPEED : WALK_SPEED) * (nav74.speedMul || 1); // v102冒險導航加速
      avatar.position.x += dx / dist * Math.min(dist, sp * dt);
      avatar.position.z += dz / dist * Math.min(dist, sp * dt);
      avatar.rotation.y = angleLerp(avatar.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * 10));
      resolveCollisions48(avatar); clampToIsland(avatar);
      if (world && world.heightAt) avatar.position.y =
        world.heightAt(avatar.position.x, avatar.position.z) + (nav74.yOff && dist < 3 ? nav74.yOff * (1 - dist / 3) : 0);
      if (playerCtl && avatar === playerCtl.object) playerCtl.setLocomotion(sp / RUN_SPEED);
      return;
    }
  }
  const running = keys["ShiftLeft"] || keys["ShiftRight"] || mag > 0.92;
  let speed01 = 0;

  if (mag > 0.08) {
    // 以鏡頭方向為前方（第三身稱標準）：W = 向鏡頭指住嘅方向行
    _fwd.subVectors(controls.target, camera.position); _fwd.y = 0; _fwd.normalize();
    _right.crossVectors(_fwd, UP); // fwd × up = 右手方向
    _dir.set(0, 0, 0).addScaledVector(_fwd, f).addScaledVector(_right, r);
    if (_dir.lengthSq() > 0.0001) {
      _dir.normalize();
      const speed = (running ? RUN_SPEED : WALK_SPEED) * mag;
      avatar.position.addScaledVector(_dir, speed * dt);
      const targetRot = headingFor(avatar, _dir.x, _dir.z);
      avatar.rotation.y = angleLerp(avatar.rotation.y, targetRot, Math.min(1, dt * 12));
      speed01 = speed / RUN_SPEED;
    }
  }
  // 第 8 輪 v27：每幀 clamp（唔只係郁緊嗰陣）＋跟地形上落
  resolveCollisions48(avatar); clampToIsland(avatar);
  if (world && world.heightAt) avatar.position.y = world.heightAt(avatar.position.x, avatar.position.z)
    + (nav74 && nav74.arrived ? nav74.yOff : 0); // v74 企喺城牆上方睇外圍
  if (playerCtl && avatar === playerCtl.object) playerCtl.setLocomotion(speed01);
}

function updatePetFollow(dt, t) {
  if (!pet) return;
  if (petCtl) {
    // 真模型：按實際移動速度切換 Survey/Walk/Run 動畫
    const moved = pet.position.distanceTo(_petPrev);
    petCtl.setLocomotion(THREE.MathUtils.clamp(moved / Math.max(dt, 0.001) / RUN_SPEED, 0, 1));
    petCtl.update(dt);
    _petPrev.copy(pet.position);
  } else {
    updateCharacter(pet, t, dt);
  }
  // 新第 2 步：寵物跟地形上落（程式動物／真模型都係）
  if (world && world.heightAt) pet.position.y = world.heightAt(pet.position.x, pet.position.z);
  if (!playerCtl || avatar !== playerCtl.object) return; // 冇公仔時寵物自己係主角，唔使跟
  // v38 助手工作：有工作目標就自己行去做嘢（收集/建造/巡邏），唔係淨係跟住主人
  const job = window.__aenoAssistantJob;
  if (job && Date.now() < job.until) {
    const toJob = new THREE.Vector3(job.x - pet.position.x, 0, job.z - pet.position.z);
    const jd = toJob.length();
    if (jd > 1.2) {
      const dir = toJob.normalize();
      pet.position.addScaledVector(dir, Math.min(jd, RUN_SPEED * 0.85 * dt));
      pet.rotation.y = angleLerp(pet.rotation.y, headingFor(pet, dir.x, dir.z), Math.min(1, dt * 10));
    }
    resolveCollisions48(pet); clampToIsland(pet);
    if (world && world.heightAt) pet.position.y = world.heightAt(pet.position.x, pet.position.z);
    return;
  }
  // 跟班錨點：公仔身後左側
  const h = playerCtl.object.rotation.y;
  const back = new THREE.Vector3(Math.sin(h), 0, Math.cos(h));
  const side = new THREE.Vector3(Math.cos(h), 0, -Math.sin(h));
  const anchor = playerCtl.object.position.clone().addScaledVector(back, -1.9).addScaledVector(side, 1.1);
  const to = anchor.clone().sub(pet.position); to.y = 0;
  const dist = to.length();
  if (dist > 0.35) {
    const dir = to.normalize();
    const speed = dist > 5 ? RUN_SPEED : WALK_SPEED * 0.92;
    pet.position.addScaledVector(dir, Math.min(dist, speed * dt));
    const targetRot = headingFor(pet, dir.x, dir.z);
    pet.rotation.y = angleLerp(pet.rotation.y, targetRot, Math.min(1, dt * 10));
  }
  // 第 8 輪 v27：寵物跟隨都唔可以出島（跟班錨點喺玩家身後，玩家企邊嗰陣錨點可以向外）
  resolveCollisions48(pet); clampToIsland(pet);
  if (world && world.heightAt) pet.position.y = world.heightAt(pet.position.x, pet.position.z);
}

function updateCameraFollow(dt) {
  if (!avatar) return;
  _desiredTarget.set(avatar.position.x, avatar.position.y + CAM99.targetOff, avatar.position.z); // v99 +1.0全身
  _prevTarget.copy(controls.target);
  controls.target.lerp(_desiredTarget, Math.min(1, dt * 6));
  _targetDelta.subVectors(controls.target, _prevTarget);
  camera.position.add(_targetDelta);
  // 第 8 輪 v27：鏡頭目標都唔可以離開島——拖鏡頭 pan／雙指平移之前完全冇上限，
  // 目標拖得遠，鏡頭就跟住去虛空（天空球半徑 600 外乜都睇唔到）。y 夾住正常範圍。
  const td = Math.hypot(controls.target.x, controls.target.z);
  if (td > ISLAND_R + 3) { controls.target.x *= (ISLAND_R + 3) / td; controls.target.z *= (ISLAND_R + 3) / td; }
  controls.target.y = THREE.MathUtils.clamp(controls.target.y, 0.5, Math.max(6, avatar.position.y + 2)); // v74 城牆上鏡頭跟到
  // v99 太陽影盒跟主角：中心吸附0.25格防影邊閃，太陽方向跟季節（冬天仰角25°影長≤2.5倍）
  { const sx = Math.round(avatar.position.x * 4) / 4, sz = Math.round(avatar.position.z * 4) / 4;
    const sd = (world && world.sunDir) || SUN_DIR;
    key.target.position.set(sx, avatar.position.y, sz);
    key.position.set(sx + sd.x * 40, avatar.position.y + sd.y * 40, sz + sd.z * 40);
    key.target.updateMatrixWorld();
    window.__aenoShadow99 = { cx: sx, cz: sz, half: 18, sunElevDeg: +THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(sd.y, -1, 1))).toFixed(1) }; }
  if (FACE_CAM) {
    // 驗收鉤子：鏡頭企喺主角正面 4.2 米外、1.9 米高，主角行過嚟都保持正面
    const fwd = new THREE.Vector3(Math.sin(avatar.rotation.y), 0, Math.cos(avatar.rotation.y));
    camera.position.copy(avatar.position).addScaledVector(fwd, 4.2).add(new THREE.Vector3(0, 1.9, 0));
  }
}

function animate() {
  requestAnimationFrame(animate);
  if (document.getElementById("arenaWrap63") || document.getElementById("tideWrap") || document.getElementById("wildWrap104")) return; // v112野外overlay開住停主渲染,唔雙倍GPU // v63 全屏射擊場/獸潮時停3D渲染，手機唔卡、唔燒電
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.getElapsedTime();
  updateMovement(dt);
  if (playerCtl) playerCtl.update(dt);
  updatePetFollow(dt, t);
  if (!director.active) updateCameraFollow(dt);
  // 第 8 輪 v27：NaN 看門狗——avatar／鏡頭目標／鏡頭任何一個數值爛咗（NaN／Infinity），
  // 即刻重置返出生點＋預設鏡頭，唔好等佢永久傳播變黑畫面（要 reload 先救得返）
  if (avatar) {
    const ap = avatar.position, cp = camera.position, tp = controls.target;
    if (!Number.isFinite(ap.x) || !Number.isFinite(ap.y) || !Number.isFinite(ap.z)
      || !Number.isFinite(cp.x) || !Number.isFinite(cp.y) || !Number.isFinite(cp.z)
      || !Number.isFinite(tp.x) || !Number.isFinite(tp.y) || !Number.isFinite(tp.z)) {
      console.warn("[aeno] 位置數值異常，已重置返出生點");
      avatar.position.set(0, world && world.heightAt ? world.heightAt(0, 7) : 0, 7);
      resetCamera99(); // v99 異常重置返全身跟隨鏡頭
    }
  }
  if (world && world.stars) world.stars.rotation.y = t * 0.012;
  if (world && world.clouds && world.clouds.userData.update) world.clouds.userData.update(dt, t, camera);
  if (world && world.decor && world.decor.userData.update) world.decor.userData.update(dt, t);
  window.__aenoSeason = world && world.season ? world.season.id : ""; // 新第 3 步：積雲漂移＋billboard（舊成組旋轉已換走）
  director.beforeControls();
  if (!director.active) { updateCameraMode99(); controls.update(); updateCameraMode99(); } // v99 先按距離定模式限俯角，再controls，後再夾polar（瞬移/拉遠都即刻生效，總覽唔俾跟隨下限黏住）
  director.update(dt, t);
  // 第 8 輪 v27：鏡頭唔可以攝入地形／跌穿地面——企喺鏡頭腳下地形之上 0.4（山丘最高約 2.5，鏡頭最低 0.6）
  if (world && world.heightAt) {
    const g = world.heightAt(camera.position.x, camera.position.z);
    if (camera.position.y < g + 0.4) camera.position.y = g + 0.4;
  }
  if (camera.position.y < 0.6) camera.position.y = 0.6;
  fx.setFocus(camera.position.distanceTo(controls.target));
  fx.render(dt);
  blackWatch114(dt);
}
// v114黑屏看門狗:每2秒抽樣畫面像素,近全黑就自動退直渲染+重同步尺寸+亮背景,唔再靠估
let _bw114={last:0,checks:0,black:0,mean:-1,recovered:0};
function blackWatch114(dt){ const now=performance.now(); if(now-_bw114.last<2000) return; _bw114.last=now;
  try{ const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight; if(!w||!h) return;
    const px=new Uint8Array(4*25); let sum=0,n=0;
    for(let i=0;i<5;i++)for(let j=0;j<5;j++){ const buf=new Uint8Array(4);
      gl.readPixels(Math.floor(w*(0.15+0.7*i/4)),Math.floor(h*(0.15+0.7*j/4)),1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf);
      sum+=buf[0]+buf[1]+buf[2]; n++; }
    _bw114.checks++; _bw114.mean=Math.round(sum/n/3);
    if(_bw114.mean<12){ _bw114.black++;
      console.warn("[aeno] 主場近全黑 mean="+_bw114.mean+",退直渲染重同步");
      try{fx.setQuality("off",false);}catch{}
      scene.background=new THREE.Color(0x9fc7e8); onResize(); renderer.render(scene,camera); _bw114.recovered++;
    }
  }catch(e){ console.warn("[aeno] 黑屏看門狗失敗",e); }
}
window.__aenoMain114=()=>({fx:fx.getQuality(),checks:_bw114.checks,black:_bw114.black,mean:_bw114.mean,recovered:_bw114.recovered,ctxLost:!!window.__aenoCtxLost112,avatar:!!avatar,world:!!world});

function onResize() {
  // 第 8 輪 v27：視窗闊／高係 0 嗰陣唔好 resize——aspect 會變 Infinity／NaN，
  // projection matrix 爛晒，成個場景被 frustum cull 變黑畫面，行返去都救唔返
  if (!window.innerWidth || !window.innerHeight) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  fx.resize();
}
window.addEventListener("resize", onResize);
window.addEventListener("orientationchange", () => { onResize(); setTimeout(onResize, 250); setTimeout(onResize, 600); }); // v98真機旋轉時innerWidth遲更新,延遲再同步唔好橫屏全黑
if (window.visualViewport) window.visualViewport.addEventListener("resize", onResize);
onResize(); // v97啟動即同步camera/renderer/composer尺寸,橫屏唔好黑屏偏移

// 啟動
window.__aenoBootStage = "main:world";
const offlineGain = loadState();
world = buildWorld(currentPlanet());
applyLighting(); // v32 初始季節光照
scene.add(world.group);
whenModels83(["cottage", "pine", "shrub"], () => { // v83 Bob裝飾載完換上（之前舊裝飾照行）
  if (world) rebuildIsland(world, currentPlanet());
});

// 玩家公仔：非同步載入 GLB，成功就用公仔做主角，失敗退回寵物主角（placePet 會處理）
// v33 主角載入指示：載入期間畫面講明，唔好以為主角唔見咗
const playerLoadingEl = document.createElement("div");
playerLoadingEl.textContent = "主角載入中…";
playerLoadingEl.style.cssText = "position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:60;background:rgba(20,16,40,.78);color:#fff;font:13px/1.4 sans-serif;padding:6px 14px;border-radius:999px;pointer-events:none";
document.body.appendChild(playerLoadingEl);
window.__aenoPlayerState = "loading";
window.addEventListener("aeno:player-progress", () => {
  playerLoadingEl.textContent = `雪凛載入中 ${window.__aenoPlayerProgress || 0}%…`;
});
createPlayer().then(ctl => {
  playerLoadingEl.remove();
  window.__aenoPlayerState = "ready";
  playerCtl = ctl;
  ctl.object.position.set(0, world && world.heightAt ? world.heightAt(0, 7) : 0, 7); // 新第 2 步：出生點地台高度
  ctl.object.rotation.y = Math.PI; // 面向島中心
  scene.add(ctl.object);
  avatar = ctl.object;
  resetCamera99(); // v99 主角載入即全身跟隨（直屏9.5、目標+1.0）
  placePet();
  // 驗收鉤子 ?emotetest=1：載入後自動打招呼（hold 9 秒，平台包絡）＋每 12 秒重播一次，
  // 畀靜態截圖捉到笑容／點頭一刻；畫面左下角 overlay 列出 VRM 表情名，定位 run#4 笑容失效原因。
  // 正常遊玩唔帶參數就唔受影響。
  if (new URLSearchParams(location.search).has("emotetest")) {
    const fire = () => { if (playerCtl) playerCtl.playEmote("agree", 9000); };
    setTimeout(fire, 1500);
    setInterval(fire, 12000);
    const dbg = document.createElement("div");
    dbg.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:99;background:rgba(0,0,0,.75);color:#fff;font:12px/1.5 monospace;padding:6px 8px;border-radius:6px;white-space:pre;";
    dbg.textContent = "表情：檢查中…";
    document.body.appendChild(dbg);
    setInterval(() => {
      const names = window.__aenoExprNames || [];
      const list = names.length ? names.join("、") : (playerCtl ? "非 VRM 公仔（GLB 後備）" : "檢查中…");
      dbg.textContent = `表情清單：${list}\nhappy：${names.includes("happy") ? "有" : "無"}｜joy：${names.includes("joy") ? "有" : "無"}｜fun：${names.includes("fun") ? "有" : "無"}｜blink：${names.includes("blink") ? "有" : "無"}\n打招呼權重：${(window.__aenoEmoteW || 0).toFixed(2)}｜t：${(window.__aenoEmoteT ?? -1) < 0 ? "未進行" : (window.__aenoEmoteT).toFixed(2)}`;
    }, 500);
  }
}).catch(err => {
  playerLoadingEl.remove();
  window.__aenoPlayerState = "failed";
  console.warn("公仔模型載入失敗，退回程式角色：", err);
  placePet();
});
placePet();
// v35 建造橋：core34 放置建築入同一個 3D 場景（揀建築→撳地面→即刻見到起）
window.__aenoScene = { scene, camera, renderer, controls, getWorld: () => world, getAvatar: () => avatar };
animate();
initJoystick();


initUI({
  onLogin: handlers.onLogin,
  onAction: handlers.onAction,
  onPlanetChange: switchPlanet
});
handlers.onPlanetChange = switchPlanet;

const talkBtn = document.getElementById("btnTalk");
if (talkBtn) talkBtn.addEventListener("click", () => { if (playerCtl) playerCtl.playEmote("agree"); });

if (state.player) {
  showGame();
  refreshStats();
  refreshAssistant();
  renderPlanets();
  startTicking();
  toast(offlineGain > 0 ? `離線測試分 +${offlineGain}（無價值）` : `歡迎返嚟，${state.player}`, offlineGain > 0 ? "ok" : "");
}

window.addEventListener("aeno:dna", e=>{ // v54 變異畫面真變化：動物/人物體型跟代數，唔只變色
  const sz=(e.detail&&e.detail.stats&&e.detail.stats.size)||1;
  if(pet){ if(!pet.userData.dnaBaseScale) pet.userData.dnaBaseScale=pet.scale.x||1;
    pet.scale.setScalar(pet.userData.dnaBaseScale*sz); }
  if(playerCtl&&playerCtl.object){ const o=playerCtl.object;
    if(!o.userData.dnaBaseScale) o.userData.dnaBaseScale=o.scale.x||1;
    o.scale.setScalar(o.userData.dnaBaseScale*Math.min(1.15,sz)); }
  // v55 變異外觀：助手面板光暈色相跟變異走（建築色調喺core34重建）
  const hue=e.detail&&Number.isFinite(+e.detail.hue)?+e.detail.hue:null;
  if(hue!==null){ document.documentElement.style.setProperty("--dna-hue",hue);
    const ap=document.getElementById("assistantPanel");
    if(ap){ ap.style.boxShadow=`0 0 0 2px hsl(${hue} 90% 65%), 0 10px 34px hsla(${hue},90%,60%,.45)`;
      const sp=document.getElementById("assistantSpecies");
      if(sp&&e.detail.name) sp.textContent=e.detail.name; } }
});
window.addEventListener("aeno:login", () => {
  refreshStats();
  refreshAssistant();
  renderPlanets();
  startTicking();
});

function toast(msg, type) {
  import("./ui.js").then(ui => ui.toast(msg, type));
}

// 首次載入即隱藏 loading（3D 已就緒）
window.__aenoBootStage = "main:done";
hideLoading();

// 驗收診斷 ?petdebug=1：畫面左下角顯示寵物模型狀態＋載入錯誤＋fox.glb 探測結果
// （雲端瀏覽器開唔到 DevTools，靠呢個 overlay 讀數；正常遊玩唔帶參數就唔出現）
if (new URLSearchParams(location.search).has("petdebug")) {
  const dbg = document.createElement("div");
  dbg.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:99;background:rgba(0,0,0,.75);color:#fff;font:12px/1.5 monospace;padding:6px 8px;border-radius:6px;white-space:pre;";
  dbg.textContent = "寵物模型：檢查中…";
  document.body.appendChild(dbg);
  setInterval(() => {
    dbg.textContent = `寵物模型：${window.__aenoPetGlb ? "真 GLB" : "程式後備"}\n載入錯誤：${window.__aenoPetError || "無"}\nfox.glb 探測：${window.__aenoPetFetch || "檢查中…"}`;
  }, 500);
  setTimeout(() => {
    fetch("./assets/models/fox.glb").then(r => {
      window.__aenoPetFetch = `HTTP ${r.status}，${r.headers.get("content-length") || "?"} bytes`;
    }).catch(e => { window.__aenoPetFetch = "fetch 失敗：" + String((e && e.message) || e); });
  }, 2000);
}
saveState();

// v45 Live2D 式半身表情：idle 先動態載入，失敗唔阻遊戲（退回冇表情畫面）
(window.requestIdleCallback ? cb => requestIdleCallback(cb, { timeout: 1500 }) : cb => setTimeout(cb, 800))(() => {
  import("./live2d.js").then(m => m.initLive2D())
    .catch(e => console.warn("[aeno] Live2D 表情載入失敗，隱藏", e));
});

// PWA
if ("serviceWorker" in navigator) {
  // v122 唔等 window load：boot 慢/子資源卡住都要先攞到新 SW，唔好舊快取邏輯永遠換唔走。
  const isPrevHost = /(^localhost$|^127\.0\.0\.1$|\.run\.app$)/i.test(location.hostname || "");
  if (isPrevHost) {
    navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister().catch(() => {}))).catch(() => {});
  } else {
    navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(reg => { try { reg.update(); } catch {} }).catch(() => {});
  }
}

// v106 防瀏覽器手勢縮放推走功能表（iOS gesturestart / 雙擊縮放）；遊戲鏡頭縮放由 OrbitControls 處理
for (const ev of ["gesturestart", "gesturechange", "gestureend"]) {
  document.addEventListener(ev, e => e.preventDefault(), { passive: false });
}
document.addEventListener("dblclick", e => e.preventDefault(), { passive: false });
