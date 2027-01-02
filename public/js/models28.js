// js/models28.js — v172 八物種+植物成精模型載入層（第一期純視覺）
// 非Draco、頂點色、Toon+外框同models83統一；懶載入，首次需要先fetch，唔入sw precache。
// 載入失敗/未載完：make*回傳null，呼叫方用返舊外觀（狼狐/seaBird133/程序獸/松樹）。
// ?models28=off 全關（?models=off 一併尊重）。雙WebGL context geometry分開快取。
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { TOON_RAMP } from "./toon.js";

const _q28 = new URLSearchParams(location.search);
export const MODELS28_OFF = _q28.get("models28") === "off" || _q28.get("models") === "off";
export const ARCH28 = ["predator", "herbivore", "burrower", "dragon", "insect", "primate", "bird", "aquatic"];
export const TREE28 = ["tree_normal","tree_century","tree_spirit", "tree_demon", "tree_transform", "tree_elf","flower_normal","flower_century","flower_spirit","flower_fairy"];
export const PLANT28 = TREE28;
const LAND_BY_TERRAIN28 = {
  forest: "primate", mountain: "dragon", river: "herbivore", sea: "burrower",
  desert: "burrower", volcano: "predator", snow: "predator", grass: "insect"
};
export function archetypeFor28(kind, terrain) {
  if (kind === "bird") return "bird";
  if (kind === "sea") return "aquatic";
  return LAND_BY_TERRAIN28[terrain] || "predator";
}
const HEIGHT28 = { predator: 1.45, herbivore: 1.55, burrower: 0.95, dragon: 1.9, insect: 1.15, primate: 1.5, bird: 1.25, aquatic: 1.1 };
const MAXLEN28 = { predator: 2.6, herbivore: 2.9, burrower: 2.2, dragon: 3.6, insect: 2.4, primate: 2.2, bird: 2.8, aquatic: 3.4 };
const HOVER28 = { bird: 1.35, aquatic: 0.45 };
const FACE_YAW28 = {}; // 資產頭向+Z（Blender -Y頭轉glTF +Z）

const _cache28 = new Map(), _ready28 = new Map(), _failed28 = new Set();
let _gate28 = null;
function gate28() {
  if (!_gate28) _gate28 = new Promise(res => {
    if (document.readyState === "complete") setTimeout(res, 300);
    else { addEventListener("load", () => setTimeout(res, 300), { once: true }); setTimeout(res, 3000); }
  });
  return _gate28;
}
let _inflight28 = 0, _rateLimited28Until = 0;
const _queue28 = [];
function acquire28() {
  if (_inflight28 < 1) { _inflight28++; return Promise.resolve(); }
  return new Promise(res => _queue28.push(res));
}
function release28() {
  setTimeout(() => {
    _inflight28 = Math.max(0, _inflight28 - 1);
    const next = _queue28.shift();
    if (next) { _inflight28++; next(); }
  }, 140);
}
function glbJson28(buf) {
  const v = new DataView(buf);
  if (buf.byteLength < 20 || v.getUint32(0, true) !== 0x46546c67) throw new Error("唔係GLB");
  const len = v.getUint32(12, true);
  return JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, len)));
}
export function loadModel28(key) { // "species:predator" | "spirit:tree_demon"
  const [set, arch] = String(key).split(":");
  const ok = (set === "species" && ARCH28.includes(arch)) || (set === "spirit" && TREE28.includes(arch));
  if (MODELS28_OFF || !ok) return Promise.resolve(null);
  if (!_cache28.has(key)) {
    _cache28.set(key, gate28().then(acquire28).then(() => {
        if (Date.now() < _rateLimited28Until) { release28(); throw new Error("HTTP 429 cooldown"); }
        return fetch(`./assets/models/${set}28/${arch}.glb.b64`, { cache: "force-cache" }).finally(release28);
      }).then(r => {
        if (r.status === 429) { _rateLimited28Until = Date.now() + 30000; throw new Error("HTTP 429"); }
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.text();
      }).then(t => {
        const bin = atob(t.replace(/\s+/g, ""));
        const buf = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
        const json = glbJson28(buf.buffer);
        const ext = [...(json.extensionsUsed || []), ...(json.extensionsRequired || [])];
        if (ext.includes("KHR_draco_mesh_compression")) throw new Error("Draco模型唔支援");
        return new GLTFLoader().parseAsync(buf.buffer, "./");
      }).then(g => { _ready28.set(key, g); window.__aenoModels28 = modelsState28(); return g; })
      .catch(e => {
        _failed28.add(key);
        console.warn("v172模型載入失敗，用返舊外觀：", key, e);
        if (String(e && e.message).includes("429"))
          setTimeout(() => { _cache28.delete(key); _failed28.delete(key); }, 31000);
        return null;
      }));
  }
  return _cache28.get(key);
}
export function modelsState28() {
  return { off: MODELS28_OFF, ready: [..._ready28.keys()], failed: [..._failed28] };
}
window.__aenoModels28 = modelsState28();
export function whenModels28(keys, cb) {
  if (MODELS28_OFF) return;
  Promise.all(keys.map(loadModel28)).then(() => { try { cb(); } catch (e) { console.warn(e); } });
}
export function preloadBeast28(kind, terrain) {
  if (MODELS28_OFF) return;
  loadModel28("species:" + archetypeFor28(kind, terrain));
}
export function modelReady28(key) { return _ready28.has(key); }
export function preloadArch28(arch) { if (!MODELS28_OFF && ARCH28.includes(arch)) loadModel28("species:" + arch); }
export function preloadAllBeast28() { ARCH28.forEach(preloadArch28); } // 併發2排隊，唔搶開局頻寬
const _outlineMats28 = new Map();
function outlineMat28(width) {
  const k = width.toFixed(4);
  if (!_outlineMats28.has(k)) {
    const m = new THREE.MeshBasicMaterial({ color: 0x2b2118, side: THREE.BackSide });
    m.onBeforeCompile = sh => {
      sh.uniforms.uOutline28 = { value: width };
      sh.vertexShader = "uniform float uOutline28;\n" + sh.vertexShader.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\ntransformed += normal * uOutline28;");
    };
    m.userData.shared28 = true;
    _outlineMats28.set(k, m);
  }
  return _outlineMats28.get(k);
}
const _ctxGeo28 = new Map();
function geoFor28(geo, ctx) {
  if (!ctx) { geo.userData.shared28 = true; return geo; }
  const k = ctx + "|" + geo.uuid;
  if (!_ctxGeo28.has(k)) { const g = geo.clone(); g.userData.shared28 = true; _ctxGeo28.set(k, g); }
  return _ctxGeo28.get(k);
}
function fixWinding28(geo) {
  if (!geo || geo.userData.windingFixed28) return;
  const pos = geo.attributes.position;
  if (!pos) return;
  const idx = geo.index;
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
  if (!triCount) return;
  let vol = 0;
  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    const x0 = pos.getX(i0), y0 = pos.getY(i0), z0 = pos.getZ(i0);
    const x1 = pos.getX(i1), y1 = pos.getY(i1), z1 = pos.getZ(i1);
    const x2 = pos.getX(i2), y2 = pos.getY(i2), z2 = pos.getZ(i2);
    vol += (x0 * (y1 * z2 - z1 * y2) + y0 * (z1 * x2 - x1 * z2) + z0 * (x1 * y2 - y1 * x2)) / 6;
  }
  if (vol < 0) {
    if (idx) {
      for (let t = 0; t < triCount; t++) {
        const b = idx.getX(t * 3 + 1), c = idx.getX(t * 3 + 2);
        idx.setX(t * 3 + 1, c);
        idx.setX(t * 3 + 2, b);
      }
      idx.needsUpdate = true;
    } else {
      for (const attr of Object.values(geo.attributes)) {
        const sz = attr.itemSize;
        for (let t = 0; t < triCount; t++) {
          const i1 = t * 3 + 1, i2 = t * 3 + 2;
          for (let k = 0; k < sz; k++) {
            const v1 = attr.array[i1 * sz + k];
            attr.array[i1 * sz + k] = attr.array[i2 * sz + k];
            attr.array[i2 * sz + k] = v1;
          }
        }
        attr.needsUpdate = true;
      }
    }
    const nor = geo.attributes.normal;
    if (nor) {
      for (let i = 0; i < nor.count; i++) {
        nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i));
      }
      nor.needsUpdate = true;
    } else {
      geo.computeVertexNormals();
    }
  }
  geo.userData.windingFixed28 = true;
}
function build28(key, ctx, targetH, maxLen, hover) {
  const gltf = _ready28.get(key);
  if (!gltf) { loadModel28(key); return null; }
  const isSpirit = key.startsWith("spirit:");
  const model = cloneSkinned(gltf.scene);
  const meshes = [];
  model.traverse(o => { if (o.isMesh) meshes.push(o); if (o.isLight || o.isCamera) o.visible = false; });
  if (!meshes.length) return null;
  const allVC = meshes.every(o => !!o.geometry.attributes.color);
  const matSide = isSpirit ? THREE.DoubleSide : THREE.FrontSide;
  let material = new THREE.MeshToonMaterial({ vertexColors: allVC, gradientMap: TOON_RAMP, side: matSide });
  for (const o of meshes) {
    o.geometry = geoFor28(o.geometry, ctx);
    fixWinding28(o.geometry);
    o.material = allVC ? material : new THREE.MeshToonMaterial({
      color: o.material && o.material.color ? o.material.color.clone() : new THREE.Color(0xffffff),
      map: (o.material && o.material.map) || null, gradientMap: TOON_RAMP, side: matSide });
    o.castShadow = true; o.frustumCulled = false;
  }
  if (!allVC) material = meshes[0].material;
  if (!isSpirit) {
    for (const o of meshes) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const sz = new THREE.Vector3(); o.geometry.boundingBox.getSize(sz);
      const ow = Math.max(sz.x, sz.y, sz.z) * 0.011;
      const om = o.isSkinnedMesh
        ? new THREE.SkinnedMesh(o.geometry, outlineMat28(ow))
        : new THREE.Mesh(o.geometry, outlineMat28(ow));
      om.position.copy(o.position);
      om.quaternion.copy(o.quaternion);
      om.scale.copy(o.scale);
      if (o.isSkinnedMesh) om.bind(o.skeleton, o.bindMatrix);
      om.frustumCulled = false; om.name = "v172_outline";
      o.parent.add(om);
    }
  }
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3(); box.getSize(size);
  const s = Math.min(targetH / Math.max(size.y, 0.001), maxLen / Math.max(size.x, size.z, 0.001));
  model.scale.setScalar(s);
  model.position.set(-(box.min.x + box.max.x) / 2 * s, -box.min.y * s + hover, -(box.min.z + box.max.z) / 2 * s);
  return { model, material, height: size.y * s, length: Math.max(size.x, size.z) * s, gltf };
}
// 獸ctl：同makeSkinned83同介面，塞入userData.ctl83槽
export function makeBeast28(kind, terrain, opts = {}) {
  if (MODELS28_OFF) return null;
  const arch = archetypeFor28(kind, terrain);
  const built = build28("species:" + arch, opts.ctx, HEIGHT28[arch], MAXLEN28[arch], HOVER28[arch] || 0);
  if (!built) return null;
  const bob = new THREE.Group(); bob.name = "species28_bob_" + arch;
  bob.rotation.y = FACE_YAW28[arch] || 0;
  bob.add(built.model);
  const root = new THREE.Group(); root.name = "species28_" + arch; root.add(bob);
  root.userData.model28 = arch;
  const hover = HOVER28[arch] || 0;
  let mode = "idle", t28 = Math.random() * 6.28;
  const amp28 = arch === "bird" ? 0.14 : arch === "aquatic" ? 0.09 : 0.05;
  return {
    object: root, material: built.material, arch, height: built.height,
    plateY: hover + built.height + 0.55,
    crownY: hover + built.height * 0.94, crownZ: built.length * 0.32,
    play(clip) { mode = clip; },
    update(dt) { // 靜態模型程序bob/sway，唔扮骨骼動畫
      const sp = mode === "run" ? 9 : mode === "walk" ? 6 : 2.2;
      t28 += dt * sp;
      bob.position.y = Math.abs(Math.sin(t28)) * amp28 * (mode === "idle" ? 0.4 : 1);
      bob.rotation.z = Math.sin(t28) * (arch === "aquatic" ? 0.07 : 0.03);
      bob.rotation.x = arch === "bird" || arch === "aquatic" ? Math.sin(t28 * 0.5) * 0.06 : 0;
    },
    dispose() { built.material.dispose(); }
  };
}
// v173小遊戲直指原型（role映射唔經kind/terrain）；king=大版+靈光（spirit28資產係植物，唔好攞樹扮獸王）
export function makeBeastArch28(arch, opts = {}) {
  if (MODELS28_OFF || !ARCH28.includes(arch)) return null;
  const built = build28("species:" + arch, opts.ctx, HEIGHT28[arch], MAXLEN28[arch], HOVER28[arch] || 0);
  if (!built) return null;
  if (opts.king) { built.material.transparent = true; built.material.opacity = 0.88;
    if (built.material.emissive) { built.material.emissive.setHex(0x334488); built.material.emissiveIntensity = 0.55; } }
  const bob = new THREE.Group(); bob.name = "species28_bob_" + arch; bob.add(built.model);
  const root = new THREE.Group(); root.name = (opts.king ? "spiritKing28_" : "species28_") + arch; root.add(bob);
  root.userData.model28 = arch;
  const hover = HOVER28[arch] || 0;
  let mode = "idle", t28 = Math.random() * 6.28;
  const amp28 = arch === "bird" ? 0.14 : arch === "aquatic" ? 0.09 : 0.05;
  return { object: root, material: built.material, arch, king28: !!opts.king, height: built.height,
    plateY: hover + built.height + 0.55, crownY: hover + built.height * 0.94, crownZ: built.length * 0.32,
    play(clip) { mode = clip; },
    update(dt) { const sp = mode === "run" ? 9 : mode === "walk" ? 6 : 2.2; t28 += dt * sp;
      bob.position.y = Math.abs(Math.sin(t28)) * amp28 * (mode === "idle" ? 0.4 : 1);
      bob.rotation.z = Math.sin(t28) * (arch === "aquatic" ? 0.07 : 0.03); },
    dispose() { built.material.dispose(); } };
}
// 植物成精靜態顯示（第一期唔綁骨唔郁）
export function preloadPlant28(){ TREE28.forEach(s=>loadModel28("spirit:"+s)); }
export function makePlant28(stage, opts = {}) { return makeTree28(stage, opts); }
export function makeTree28(stage, opts = {}) {
  if (MODELS28_OFF || !TREE28.includes(stage)) return null;
  const built = build28("spirit:" + stage, opts.ctx, opts.h || 5.2, 4.2, 0);
  if (!built) return null;
  const root = new THREE.Group(); root.name = "spirit28_" + stage; root.add(built.model);
  root.userData.model28 = stage;
  return root;
}
