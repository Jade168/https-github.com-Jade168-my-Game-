// js/models83.js — v83 Bob模型批量載入層，v86卡通化（源頭控面+Toon+外框+手繪貼圖）
// v86：.pipe源頭降segs/rings/remesh/重複件數（腳本入倉assets/models/bob83/scripts/），
// 離線工具只合併1mesh/烘vertex color/剝燈光擴展/生成box投影UV，
// decimate只作輕微保底（壓幅0-27%，唔再靠事後聚類壓面）。
// 材質改MeshToonMaterial+全場共用TOON_RAMP+手繪程序貼圖（canvas，定種子），
// 加BackSide外框（法線外擴shader，骨骼模型外框跟骨骼一齊郁）；
// 色調跟雪凛場景冷色光統一（同一條ramp+場景燈光，唔另加燈）。
// 懶載入：首次需要先fetch，唔入sw precache；開局延遲少少唔同雪凛搶頻寬。
// 載入失敗/未載完：make*回傳null，呼叫方用返舊程序外觀（fallback），
// 載完經whenModels83通知呼叫方重建換上。?models=off 全關用返舊外觀。
// 雙WebGL context（主場景/射擊場）唔共用THREE物件：geometry/material
// 喺兩個renderer之間共用會出事，所以射擊場傳{ctx:"arena"}拎嗰個context
// 自己一份geometry快取+material（同檔案只下載一次，解析快取共用）。
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { TOON_RAMP } from "./toon.js";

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
let _inflight83 = 0;
let _rateLimited83Until = 0;
const _queue83 = [];
function acquire83() {
  if (_inflight83 < 1) { _inflight83++; return Promise.resolve(); }
  return new Promise(res => _queue83.push(res));
}
function release83() {
  _inflight83 = Math.max(0, _inflight83 - 1);
  const next = _queue83.shift();
  if (next) { _inflight83++; next(); }
}
export function loadModel83(name) {
  if (MODELS83_OFF || !FILES83[name]) return Promise.resolve(null);
  if (!_cache.has(name)) {
    _cache.set(name, gate83()
      .then(acquire83)
      .then(() => {
        if (Date.now() < _rateLimited83Until) {
          release83();
          throw new Error("HTTP 429 cooldown");
        }
        // GLB二進制入唔到倉（connector只收UTF-8），跟雪凛做法用b64文字檔，載入時解碼
        return fetch(`./assets/models/bob83/${FILES83[name]}.glb.b64`, { cache: "force-cache" })
          .finally(release83);
      })
      .then(r => {
        if (r.status === 429) { _rateLimited83Until = Date.now() + 15000; throw new Error("HTTP 429"); }
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.text();
      })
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
// 手繪程序貼圖（定種子RNG，次次一樣）：暖紙紋+橫紋筆觸，乘vertex color，
// 同雪凛卡通感統一；box投影UV由離線工具生成（TEXCOORD_0）。
function handTexture83() {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d");
  let seed = 86; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    x.fillStyle = `rgba(${120 + rnd() * 80 | 0},${90 + rnd() * 60 | 0},60,${rnd() * .12})`;
    x.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 14, 1 + rnd() * 3);
  }
  x.strokeStyle = "rgba(90,60,40,.18)";
  for (let y = 0; y < 256; y += 32) { x.beginPath(); x.moveTo(0, y + rnd() * 4); x.lineTo(256, y + rnd() * 4); x.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = (typeof window !== "undefined" && (window.innerWidth < 768 || (navigator.maxTouchPoints || 0) > 0)) ? 2 : 4;
  return t;
}
const _handTex = handTexture83();
// 共用材質：一隻Toon+vertexColors+手繪貼圖全場共用（主場景context）
const _lambert = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON_RAMP, map: _handTex });
_lambert.userData.shared83 = true;
// 外框材質：BackSide深啡，頂點沿法線外擴（begin_vertex注入，skinning之前，
// 骨骼模型外框自動跟骨骼）；寬度按模型尺寸比例，每款一份cache。
const _outlineMats = new Map();
function outlineMat83(width) {
  const k = width.toFixed(4);
  if (!_outlineMats.has(k)) {
    const m = new THREE.MeshBasicMaterial({ color: 0x2b2118, side: THREE.BackSide });
    m.onBeforeCompile = sh => {
      sh.uniforms.uOutline83 = { value: width };
      sh.vertexShader = "uniform float uOutline83;\n" + sh.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed += normal * uOutline83;");
    };
    m.userData.shared83 = true;
    _outlineMats.set(k, m);
  }
  return _outlineMats.get(k);
}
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
  const outline = new THREE.Mesh(geo, outlineMat83(Math.max(size.x, size.y, size.z) * 0.018)); // v98建築卡通外框加粗,手機睇得到
  outline.scale.copy(mesh.scale); outline.position.copy(mesh.position);
  outline.name = "bob83_outline_" + name;
  const g = new THREE.Group();
  g.name = "bob83_" + name;
  g.add(outline); g.add(mesh);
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
  const grp = new THREE.Group(); grp.name = "bob83_instgrp_" + name;
  // 射擊場52棵雪松唔加外框（外框會令嗰度三角面翻倍，Toon+貼圖已夠分層）
  if (!(opts.ctx && name === "pine")) {
    const oInst = new THREE.InstancedMesh(geo, outlineMat83(Math.max(size.x, size.y, size.z) * 0.009), transforms.length); // v176收幼松樹外框
    oInst.instanceMatrix.array.set(inst.instanceMatrix.array);
    oInst.instanceMatrix.needsUpdate = true;
    oInst.name = "bob83_inst_outline_" + name;
    grp.add(oInst);
  }
  grp.add(inst);
  return grp;
}
// 骨骼模型實例（工人/狼/狐）：SkeletonUtils複製，材質換共用Toon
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
  // 外框：複製skinned mesh共用同一副骨骼，法線外擴，跟動畫一齊郁
  model.traverse(o => {
    if (o.isSkinnedMesh && !o.userData.outline83) {
      const bb0 = o.geometry.boundingBox || o.geometry.computeBoundingBox();
      const sz = new THREE.Vector3(); o.geometry.boundingBox.getSize(sz);
      const om = new THREE.SkinnedMesh(o.geometry, outlineMat83(Math.max(sz.x, sz.y, sz.z) * 0.02)); // v87
      om.bind(o.skeleton, o.bindMatrix);
      om.frustumCulled = false; om.userData.outline83 = true;
      om.name = "bob83_outline_" + name;
      o.parent.add(om);
    }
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
