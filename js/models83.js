// js/models83.js — v83 Bob模型批量載入層（建築/植物/動物/工人）
// 模型已離線簡化（tools/simplify_bob83.py）：剝燈光/相機/transmission、
// 材質烘vertex color、每款合併1個mesh=1 draw call、decimate降面
// （建築≤3k、植物≤1.5k、工人≤4k、狼~2.5k），總量約0.9MB。
// 懶載入：首次需要先fetch，唔入sw precache；開局延遲少少唔同雪凛搶頻寬。
// 載入失敗/未載完：make*回傳null，呼叫方用返舊程序外觀（fallback），
// 載完經whenModels83通知呼叫方重建換上。?models=off 全關用返舊外觀。
// 雙WebGL context（主場景/射擊場）唔共用THREE物件：geometry/material
// 喺兩個renderer之間共用會出事，所以射擊場傳{ctx:"arena"}拎嗰個context
// 自己一份geometry快取+material（同檔案只下載一次，解析快取共用）。
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";

export const MODELS83_OFF = new URLSearchParams(location.search).get("models") === "off";
const FILES83 = {
  cottage: "cottage", warehouse: "warehouse", lab: "lab_workshop",
  pine: "pine_tree", shrub: "shrub", wheat: "crop_wheat", pumpkin: "crop_pumpkin",
  wolf: "wolf", fox: "fox", worker: "worker"
};
const _cache = new Map();   // name -> Promise<gltf|null>
const _ready = new Map();   // name -> gltf（已載完）
const _failed = new Set();
let _gate = null;           // 開局閘：等雪凛先行，Bob模型遲少少先開始下載
function gate83() {
  if (!_gate) _gate = new Promise(res => {
    const go = () => { // 等雪凛主角載完先開始，唔搶頻寬；最多等8秒
      const t0 = Date.now();
      const chk = () => {
        const st = window.__aenoPlayerState;
        if (st === "ready" || st === "failed" || Date.now() - t0 > 8000) setTimeout(res, 300);
        else setTimeout(chk, 400);
      };
      chk();
    };
    if (document.readyState === "complete") go();
    else addEventListener("load", go, { once: true });
    setTimeout(res, 6000); // 保底：load事件唔嚟都唔好永遠等
  });
  return _gate;
}
export function loadModel83(name) {
  if (MODELS83_OFF || !FILES83[name]) return Promise.resolve(null);
  if (!_cache.has(name)) {
    _cache.set(name, gate83()
      // GLB二進制入唔到倉（connector只收UTF-8），跟雪凛做法用b64文字檔，載入時解碼
      .then(() => fetch(`./assets/models/bob83/${FILES83[name]}.glb.b64`))
      .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .then(t => {
        const bin = atob(t.trim());
        const buf = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        return new GLTFLoader().parseAsync(buf.buffer, "./");
      })
      .then(g => { _ready.set(name, g); window.__aenoModels83 = modelsState83(); return g; })
      .catch(e => { _failed.add(name); console.warn("Bob模型載入失敗，用返舊外觀：", name, e); return null; }));
  }
  return _cache.get(name);
}
export function modelReady83(name) { return _ready.has(name); }
export function modelsState83() {
  return { off: MODELS83_OFF, ready: [..._ready.keys()], failed: [..._failed] };
}
window.__aenoModels83 = modelsState83();
// 載齊指定模型（成功或失敗都算）後call一次cb；cb入面自己檢查modelReady83
export function whenModels83(names, cb) {
  if (MODELS83_OFF) return;
  Promise.all(names.map(loadModel83)).then(() => { try { cb(); } catch (e) { console.warn(e); } });
}
// 共用材質：一隻Lambert+vertexColors全場共用（主場景context）
const _lambert = new THREE.MeshLambertMaterial({ vertexColors: true });
_lambert.userData.shared83 = true;
const _ctxGeo = new Map(); // "ctx:name" -> geometry（每context一份，唔跨renderer共用）
function geoFor83(name, gltf, ctx) {
  const src = meshOf83(gltf);
  if (!src) return null;
  if (!ctx) { src.geometry.userData.shared83 = true; return src.geometry; }
  const k = ctx + ":" + name;
  if (!_ctxGeo.has(k)) {
    const g = src.geometry.clone();
    g.userData.shared83 = true;
    _ctxGeo.set(k, g);
  }
  return _ctxGeo.get(k);
}
function meshOf83(gltf) {
  let found = null;
  gltf.scene.traverse(o => { if (!found && o.isMesh) found = o; });
  return found;
}
function bounds83(geo) {
  if (!geo.boundingBox) geo.computeBoundingBox();
  return geo.boundingBox;
}
// 靜態模型實例：共用geometry+material，縮放到目標闊/高，貼地置中。
// opts: {w:目標闊, h:目標高, ctx:"arena"=射擊場自己context嘅geometry/material}
export function makeStatic83(name, opts = {}) {
  const gltf = _ready.get(name);
  if (!gltf) { loadModel83(name); return null; }
  const geo = geoFor83(name, gltf, opts.ctx);
  if (!geo) return null;
  const bb = bounds83(geo);
  const size = new THREE.Vector3(); bb.getSize(size);
  const s = opts.h ? opts.h / Math.max(size.y, 0.001)
        : (opts.w || 3) / Math.max(size.x, size.z, 0.001);
  const mesh = new THREE.Mesh(geo, opts.ctx ? _lambert.clone() : _lambert);
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.scale.setScalar(s);
  mesh.position.set(-(bb.min.x + bb.max.x) / 2 * s, -bb.min.y * s, -(bb.min.z + bb.max.z) / 2 * s);
  const g = new THREE.Group();
  g.name = "bob83_" + name;
  g.add(mesh);
  g.userData.model83 = name;
  g.userData.height83 = size.y * s;
  return g;
}
// 植物instancing：一款模型一堆transform，一個InstancedMesh一個draw call。
// transforms: [{x,y,z,rot,s}] s=目標高（米）。ctx同上（射擊場）。
export function makeInstanced83(name, transforms, opts = {}) {
  const gltf = _ready.get(name);
  if (!gltf || !transforms.length) { if (!gltf) loadModel83(name); return null; }
  const geo = geoFor83(name, gltf, opts.ctx);
  if (!geo) return null;
  const bb = bounds83(geo);
  const size = new THREE.Vector3(); bb.getSize(size);
  const inst = new THREE.InstancedMesh(geo, opts.ctx ? _lambert.clone() : _lambert, transforms.length);
  const dummy = new THREE.Object3D();
  transforms.forEach((t, i) => {
    const s = (t.s || 3) / Math.max(size.y, 0.001);
    dummy.position.set(t.x - (bb.min.x + bb.max.x) / 2 * s * Math.cos(t.rot || 0),
                       (t.y || 0) - bb.min.y * s,
                       t.z + (bb.min.x + bb.max.x) / 2 * s * Math.sin(t.rot || 0));
    dummy.rotation.set(0, t.rot || 0, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
  inst.castShadow = true; inst.receiveShadow = true;
  inst.name = "bob83_inst_" + name;
  return inst;
}
// 骨骼模型實例（工人/狼/狐）：SkeletonUtils複製，材質換共用Lambert
// （vertex color已烘，唔用原PBR/transmission），保留idle/walk/run/work clips。
// 回傳 {object, play(name), update(dt), dispose()} 或null（未載完/失敗）
export function makeSkinned83(name, opts = {}) {
  const gltf = _ready.get(name);
  if (!gltf) { loadModel83(name); return null; }
  const model = cloneSkinned(gltf.scene);
  const ctxGeo = opts.ctx ? geoFor83(name, gltf, opts.ctx) : null;
  let mat83 = null;
  model.traverse(o => {
    if (o.isMesh) {
      if (ctxGeo) o.geometry = ctxGeo;
      else if (o.geometry) o.geometry.userData.shared83 = true;
      // ctx版每隻自己一份material（角色tint/受傷flash唔漏去其他隻）；主場景共用
      o.material = opts.ctx ? (mat83 || (mat83 = _lambert.clone())) : _lambert;
      o.castShadow = true;
      o.frustumCulled = false; // 骨骼動畫bbox唔準，唔好俾frustum剔走
    }
    if (o.isLight || o.isCamera) o.visible = false;
  });
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3(); box.getSize(size);
  const s = (opts.h || 1.8) / Math.max(size.y, 0.001);
  model.scale.setScalar(s);
  model.position.y = -box.min.y * s;
  const root = new THREE.Group();
  root.name = "bob83_" + name;
  root.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of gltf.animations) actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
  let current = null;
  function play(clip, fade = 0.2) {
    const a = actions[clip] || actions.idle || actions.walk;
    if (!a || a === current) return;
    a.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(fade).play();
    if (current) current.fadeOut(fade);
    current = a;
  }
  play(actions.idle ? "idle" : "walk", 0);
  return {
    object: root, actions, play, material: mat83,
    update(dt) { mixer.update(dt); },
    dispose() { mixer.stopAllAction(); }
  };
}
