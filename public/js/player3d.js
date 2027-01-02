// js/player3d.js — 主角公仔
// 首選：雪凛 VRM（assets/models/xuelin.vrm.b64.00..15，約6.4MB，比 player.vrm 細 4MB 更適合手機）
// 第二備援：倉庫 VRM（assets/models/player.vrm，VRM 1.0，同樣走 MToon＋描邊＋手機瘦身）
// 最後後備：GLB 骨骼模型（assets/models/player.glb，內嵌 idle/walk/run 動畫）
// 動物唔用 Humanoit，繼續沿用 js/models83.js 嘅 wolf/fox GLB。

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { TOON_RAMP } from "./toon.js"; // 第 2 步：GLB 後備公仔同世界共用同一條 3 段 ramp

const XUELIN_B64_PARTS = 16; // v52 分檔同源並行載入顯示進度（connector 唔推二進制）
const VRM_URL = "./assets/models/player.vrm";
const GLB_URL = "./assets/models/player.glb";
const TARGET_HEIGHT = 2.05; // v85 Peter：主角太細，放大突出（建築唔放大、工人縮到屋高三分一）
const IS_MOBILE = typeof window !== "undefined" && (window.innerWidth < 768 || (navigator.maxTouchPoints || 0) > 0);
// v84 主角金圈突出雪凛（唔取代模型）
function goldRing84(root){ const ring=new THREE.Mesh(new THREE.RingGeometry(0.5,0.66,32),new THREE.MeshBasicMaterial({color:0xffd76a,transparent:true,opacity:0.8,side:THREE.DoubleSide,depthWrite:false})); ring.rotation.x=-Math.PI/2; ring.position.y=0.06; ring.name="heroGoldRing84"; root.add(ring); } // v87 金圈收細，唔搶主角


// ---------- 通用 ----------
function normalizeHeight(model, target) {
  const box = new THREE.Box3().setFromObject(model);
  const h = Math.max(box.max.y - box.min.y, 0.001);
  const s = target / h;
  model.scale.setScalar(s);
  model.position.y = -box.min.y * s;
  return s;
}

// ---------- VRM 動漫公仔（three-vrm 官方載入器） ----------
// 用 pixiv three-vrm 載入：先啟用到真・動漫渲染 MToon（平面色階/描邊）、
// 頭髮與衫擺嘅 SpringBone 物理、標準化人形骨骼（normalized bones，跨模型一致）、
// 表情管理器（blink/happy）。three-vrm 用動態 import 載入，CDN 出事會自動退 GLB 後備。
async function importVrmLib() {
  const urls = ["@pixiv/three-vrm", "../vendor/three-vrm.module.min.js?v=52"];
  let err;
  for (const u of urls) { try { return await import(u); } catch (e) { err = e; } }
  throw err;
}
async function fetchXuelin() {
  if (window.__aenoXuelinBufPromise) return window.__aenoXuelinBufPromise;
  const p = (async () => {
    let done = 0;
    const parts = new Array(XUELIN_B64_PARTS);
    let next = 0;
    let aborted = false;
    const loadOne = async (i) => {
      const url = `./assets/models/xuelin.vrm.b64.${String(i).padStart(2,"0")}`;
      let err;
      for (let a=0;a<2;a++){
        if (aborted) throw new Error("HTTP 429 Rate exceeded");
        try{
        if (a > 0) await new Promise(res => setTimeout(res, 1000 * a));
        const ctl=new AbortController(); const t=setTimeout(()=>ctl.abort(),20000);
        const r=await fetch(url,{signal:ctl.signal,cache:"force-cache"}); clearTimeout(t);
        if (r.status === 429) { aborted = true; throw Object.assign(new Error("HTTP 429 Rate exceeded"), { rateLimited: true }); }
        if(!r.ok) throw new Error("雪凛分檔"+i+" HTTP "+r.status);
        parts[i]=await r.text(); done++;
        window.__aenoPlayerProgress=Math.round(done/XUELIN_B64_PARTS*100);
        window.dispatchEvent(new CustomEvent("aeno:player-progress"));
        return;
      }catch(e){ err=e; if (e && e.rateLimited) break; } }
      throw err;
    };
    const workers = Array.from({length: 1}, async () => {
      while (!aborted && next < XUELIN_B64_PARTS) {
        const idx = next++;
        await loadOne(idx);
        if (!aborted && next < XUELIN_B64_PARTS) {
          await new Promise(res => setTimeout(res, 120));
        }
      }
    });
    await Promise.all(workers);
    const bin = atob(parts.join("").replace(/\s/g,""));
    const bytes = new Uint8Array(bin.length);
    for (let i=0;i<bin.length;i+=8192){ const end=Math.min(i+8192,bin.length);
      for(let j=i;j<end;j++) bytes[j]=bin.charCodeAt(j); }
    return bytes.buffer;
  })();
  window.__aenoXuelinBufPromise = p;
  p.catch(() => { if (window.__aenoXuelinBufPromise === p) window.__aenoXuelinBufPromise = null; });
  return p;
}
async function fetchPlayerVrm() {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 25000);
  try {
    const r = await fetch(VRM_URL, { signal: ctl.signal, cache: "force-cache" });
    if (!r.ok) throw new Error("player.vrm HTTP " + r.status);
    return await r.arrayBuffer();
  } finally {
    clearTimeout(t);
  }
}
async function createVrmPlayer(source = "xuelin") {
  const [{ VRMLoaderPlugin, VRMUtils }, buffer] = await Promise.all([
    importVrmLib(),
    source === "file" ? fetchPlayerVrm() : fetchXuelin()
  ]);
  const loader = new GLTFLoader();
  loader.register(parser => new VRMLoaderPlugin(parser));
  const gltf = await loader.parseAsync(buffer, "");
  const vrm = gltf.userData.vrm;
  if (!vrm) throw new Error("player.vrm 解析唔到 VRM 資料");
  try { VRMUtils.removeUnnecessaryVertices?.(gltf.scene); } catch {}
  try { VRMUtils.removeUnnecessaryJoints?.(gltf.scene); } catch {}
  if (vrm.meta && vrm.meta.metaVersion === "0") VRMUtils.rotateVRM0(vrm); // 0.x 模型面向修正

  const maxAniso = IS_MOBILE ? 2 : 4;
  const model = vrm.scene;
  model.traverse(o => {
    const mats87 = o.isMesh ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
    const isFaceTiny = mats87.length > 0 && mats87.every(m => m && /face|eye|brow|mouth|highlight/i.test(m.name || ""));
    if (o.isMesh) {
      o.castShadow = !isFaceTiny; // 細小五官/眼眉唔參與陰影 pass，減手機 GPU 負擔
      o.receiveShadow = false;
      o.frustumCulled = false;
    }
    // v87 主角光影：頭髮/衫/皮膚開返世界座標外框，面/眼唔加（免糊面）；
    // alphaTest 強制 depthWrite 減雜點；MToon 陰影階加硬、邊緣光保留。
    for (const m of mats87) {
      if (!m) continue;
      try {
        if (m.map) { m.map.anisotropy = Math.min(m.map.anisotropy || maxAniso, maxAniso); m.map.generateMipmaps = true; }
        if (m.alphaTest > 0) { m.depthWrite = true; if (/hair/i.test(m.name || "")) m.alphaTest = Math.max(m.alphaTest, 0.5); }
        const nm87 = m.name || "";
        if (/hair|cloth|skin|body|tops|bottoms|shoes/i.test(nm87) && !/face|eye/i.test(nm87)
            && "outlineWidthFactor" in m) {
          m.outlineWidthMode = "worldCoordinates";
          m.outlineWidthFactor = 0.009; // v98再加粗少少,手機睇到雪凛外框
          if (m.outlineColorFactor && m.outlineColorFactor.setRGB) m.outlineColorFactor.setRGB(0.16, 0.10, 0.16);
        }
        if ("shadingToonyFactor" in m) m.shadingToonyFactor = Math.max(m.shadingToonyFactor || 0, 0.9);
        if ("rimLightingMixFactor" in m) m.rimLightingMixFactor = Math.max(m.rimLightingMixFactor || 0, 0.85);
        m.needsUpdate = true;
      } catch (e) { /* 個別材質唔支援就沿用原設定，唔阻載入 */ }
    }
  });

  // v87 頭髮外框：只在頭髮材質原本冇有效 outline 時先複製 skinned mesh 補深色外框，避免雙重 draw call
  try {
    const hairMeshes87 = [];
    model.traverse(o => {
      if (o.isSkinnedMesh && (Array.isArray(o.material) ? o.material : [o.material])
          .some(m => m && /hair/i.test(m.name || "") && (!m.outlineWidthMode || m.outlineWidthMode === "none" || !(m.outlineWidthFactor > 0.002)))) {
        hairMeshes87.push(o);
      }
    });
    for (const hm of hairMeshes87) {
      const src87 = (Array.isArray(hm.material) ? hm.material : [hm.material])
        .find(m => m && /hair/i.test(m.name || ""));
      const om87 = new THREE.MeshBasicMaterial({
        map: src87 && src87.map ? src87.map : null, color: 0x33263d,
        alphaTest: 0.5, side: THREE.BackSide
      });
      om87.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\ntransformed += normal * 0.008;");
      };
      const outline87 = new THREE.SkinnedMesh(hm.geometry, om87);
      outline87.bind(hm.skeleton, hm.bindMatrix);
      outline87.frustumCulled = false; outline87.name = "v87_hair_outline";
      hm.parent.add(outline87);
    }
    window.__aenoHairOutline87 = hairMeshes87.length;
  } catch (e) { console.warn("[aeno] 頭髮外框失敗，沿用原頭髮：", e); }

  // 頭髮/衫擺物理放軟：pixiv 樣本預設 stiffness 偏硬，行走時頭髮幾乎唔郁。
  // 降 stiffness 令髮尾滯後擺動更明顯、降 dragForce 減少阻尼；改唔到就靜默沿用預設。
  try {
    const mgr = vrm.springBoneManager;
    if (mgr && mgr.joints) mgr.joints.forEach(j => {
      if (!j.settings) return;
      j.settings.stiffness *= 0.5;
      j.settings.dragForce *= 0.6;
    });
  } catch (e) { console.warn("SpringBone 放軟失敗，沿用預設：", e); }
  normalizeHeight(model, TARGET_HEIGHT);

  const root = new THREE.Group();
  root.add(model); goldRing84(root);

  // 標準化骨骼（normalized）：軸向跨模型一致，唔使再估每隻公仔嘅骨架方向
  const nb = name => vrm.humanoid.getNormalizedBoneNode(name);
  const B = {
    hips: nb("hips"), spine: nb("spine"), chest: nb("chest"),
    neck: nb("neck"), head: nb("head"),
    armLU: nb("leftUpperArm"), armLL: nb("leftLowerArm"),
    armRU: nb("rightUpperArm"), armRL: nb("rightLowerArm"),
    legLU: nb("leftUpperLeg"), legLL: nb("leftLowerLeg"), footL: nb("leftFoot"),
    legRU: nb("rightUpperLeg"), legRL: nb("rightLowerLeg"), footR: nb("rightFoot"),
    handR: nb("rightHand"), handL: nb("leftHand") // v141槍綁右手
  };
  if (!B.hips || !B.head || !B.legLU || !B.legRU || !B.armLU || !B.armRU) {
    throw new Error("player.vrm 人形骨骼唔完整");
  }
  for (const k in B) if (B[k]) B[k].userData.rest = B[k].quaternion.clone();
  const hipsRestY = B.hips.position.y;

  // 表情：用 three-vrm 表情管理器（1.0 用 happy，0.x 用 joy/fun，存在先 set）
  const em = vrm.expressionManager;
  const setExpr = (names, w) => {
    if (!em) return;
    for (const n of names) if (em.getExpression(n)) em.setValue(n, w);
  };
  // 驗收診斷：列出 VRM 實際有嘅表情名（setExpr 只 set 存在嘅表情；
  // run#4 打招呼四次都見唔到笑容，懷疑 pixiv 樣本根本冇 happy/joy/fun）
  // 注意：three-vrm 2.x 嘅 em.expressions 係陣列，.keys() 只會攞到 0–17 index
  // （v16 就係咁錯列數字兼誤判 blink「無」）；真名喺 em.expressionMap
  const EXPR_PROBE = ["blink", "happy", "angry", "sad", "relaxed", "surprised", "neutral", "aa", "ih", "ou", "ee", "oh", "lookUp", "lookDown", "lookLeft", "lookRight", "blinkLeft", "blinkRight", "joy", "fun"];
  const exprNames = [];
  try {
    if (em) {
      if (em.expressionMap && typeof em.expressionMap === "object") {
        for (const k of Object.keys(em.expressionMap)) exprNames.push(k);
      }
      if (!exprNames.length && Array.isArray(em.expressions)) {
        for (const e of em.expressions) if (e && e.expressionName) exprNames.push(e.expressionName);
      }
      if (!exprNames.length) for (const n of EXPR_PROBE) if (em.getExpression(n)) exprNames.push(n);
    }
  } catch (e) { console.warn("[aeno] 表情清單讀取失敗：", e); }
  window.__aenoExprNames = exprNames;
  window.__aenoEmoteW = 0;
  window.__aenoEmoteT = -1; // 打招呼進行中嘅 t（0–1），-1 = 未進行（驗收對照包絡位置用）
  // 驗收鉤子 ?emotetest=1：打招呼表情改用平台包絡（hold 滿權重畀靜態截圖捉）；
  // 正常遊玩唔帶參數就沿用 sin 包絡，唔受影響
  const EMOTE_TEST = new URLSearchParams(location.search).has("emotetest");

  // 骨骼姿勢：骨骼本地空間 delta（q = rest * delta），標準化骨骼軸向已統一
  const _e = new THREE.Euler(), _q = new THREE.Quaternion();
  function pose(b, rx = 0, ry = 0, rz = 0) {
    if (!b) return;
    _e.set(rx, ry, rz);
    _q.setFromEuler(_e);
    b.quaternion.copy(b.userData.rest).multiply(_q);
  }

  let phase = 0;
  let blend = 0;
  let blendTarget = 0;
  let speedNow = 0;
  let clock = 0;
  let emoteUntil = -1, emoteStart = 0;
  let nextBlink = 1.6, blinkT = -1;
  // 驗收鉤子 ?blinktest=1：眨眼放慢到 1.2 秒、每 2 秒一次，畀靜態截圖捉到閉眼一刻
  // （正常眨眼得 0.13 秒，截圖捉唔到唔等於失效；正常遊玩唔帶參數就唔受影響）
  const BLINK_TEST = new URLSearchParams(location.search).has("blinktest");
  const BLINK_DUR = BLINK_TEST ? 1.2 : 0.13;

  return {
    object: root,
    rightHand: B.handR || null, leftHand: B.handL || null, // v141
    setLocomotion(speed01) {
      speedNow = speed01;
      blendTarget = speed01 < 0.05 ? 0 : 1;
    },
    playEmote(name = "agree", ms = 1300) {
      emoteStart = clock;
      emoteUntil = clock + ms / 1000;
    },
    update(dt) {
      dt = Math.min(dt, 0.05);
      clock += dt;
      blend += (blendTarget - blend) * Math.min(1, dt * 7);
      // 步頻對齊實際移動速度，唔再「平移滑行」：
      // 舊版 phase 固定 7.2 rad/s，但行走 3.4 m/s 下每步要行 1.48 m，
      // 遠超腿擺 0.52 rad 帶出嘅約 0.8 m 步幅，腳掌相對地面向後滑。
      // 而家步幅 = 2 × 腿長（約 0.78 m）× sin（擺幅），步頻 = π × 速度 / 步幅；
      // 跑步有空中騰空期，步頻封頂 15.5 rad/s。
      const RUN_SPEED_MS = 6.8; // 與 main.js RUN_SPEED 對齊
      const ampBase = speedNow > 0.72 ? 0.72 : 0.55;
      const amp = ampBase * blend;
      const strideLen = Math.max(0.3, 2 * 0.78 * Math.sin(ampBase));
      const phaseRate = Math.min(15.5, Math.PI * (speedNow * RUN_SPEED_MS) / strideLen);
      phase += dt * phaseRate * blend;
      const s = Math.sin(phase), c = Math.cos(phase);

      // 腿：前後擺（向前 = -X）；膝：屈曲為 +X；腳掌補償
      pose(B.legLU, -s * amp, 0, 0);
      pose(B.legRU, s * amp, 0, 0);
      pose(B.legLL, Math.max(0, Math.sin(phase + 0.75)) * 0.85 * blend + 0.03, 0, 0);
      pose(B.legRL, Math.max(0, Math.sin(phase + Math.PI + 0.75)) * 0.85 * blend + 0.03, 0, 0);
      pose(B.footL, (s * amp) * 0.55 - 0.05, 0, 0);
      pose(B.footR, (-s * amp) * 0.55 - 0.05, 0, 0);
      // 手臂：常態垂低（左 -Z / 右 +Z），行走反相擺；手肘微屈
      pose(B.armLU, s * amp * 0.62, 0, -1.15 + s * 0.03);
      pose(B.armRU, -s * amp * 0.62, 0, 1.15 - s * 0.03);
      pose(B.armLL, -0.28 - Math.max(0, s) * 0.18 * blend, 0, -0.06);
      pose(B.armRL, -0.28 - Math.max(0, -s) * 0.18 * blend, 0, 0.06);
      // 身體：呼吸 / 前傾 / 搖擺（v87 待機加明顯呼吸+重心微移+手臂微擺，唔再企定定）
      const breathe = Math.sin(clock * 1.7) * 0.032 * (1 - blend);
      pose(B.chest, breathe - blend * 0.06, s * 0.045 * blend + Math.sin(clock * 0.5) * 0.02 * (1 - blend), s * 0.02 * blend);
      pose(B.spine, breathe * 0.6 - blend * 0.03, 0, Math.sin(clock * 0.5) * 0.015 * (1 - blend));
      pose(B.head, Math.sin(clock * 0.9) * 0.02 * (1 - blend), Math.sin(clock * 0.43) * 0.09 * (1 - blend), Math.sin(clock * 0.31) * 0.03);
      if (blend < 0.5) { // 待機手臂跟呼吸微擺（行走時由上面步態接管）
        const sway87 = Math.sin(clock * 1.7) * 0.035 * (1 - blend);
        pose(B.armLU, sway87, 0, -1.15 - sway87 * 0.6);
        pose(B.armRU, -sway87, 0, 1.15 + sway87 * 0.6);
      }
      B.hips.position.y = hipsRestY - Math.abs(c) * 0.05 * blend + Math.sin(clock * 1.7) * 0.008 * (1 - blend);

      // 眨眼
      if (blinkT < 0 && clock >= nextBlink) blinkT = 0;
      if (blinkT >= 0) {
        blinkT += dt;
        const p = blinkT / BLINK_DUR;
        if (p >= 1) { setExpr(["blink"], 0); blinkT = -1; nextBlink = clock + (BLINK_TEST ? 2.0 : 1.8 + Math.random() * 2.4); }
        else setExpr(["blink"], Math.sin(p * Math.PI));
      }
      // 打招呼：開心表情 + 點頭
      if (emoteUntil > 0) {
        if (clock <= emoteUntil) {
          const t = (clock - emoteStart) / (emoteUntil - emoteStart);
          // 正常：sin 包絡 1.3 秒，峰值易錯過；?emotetest=1：平台包絡 hold 滿權重畀截圖捉
          const w = EMOTE_TEST
            ? (t < 0.15 ? t / 0.15 : t > 0.85 ? Math.max(0, (1 - t) / 0.15) : 1)
            : Math.sin(Math.min(1, t) * Math.PI);
          window.__aenoEmoteW = w;
          window.__aenoEmoteT = t;
          setExpr(["happy", "joy", "fun"], w);
          // run#7（v19）：揮手改入額平面——v18 前臂 rx 向前屈，facecam 正面睇透視縮短似直臂、
          // 手掌 rz 左右擺讀唔到。改法：上臂繞長軸扭轉 ry（將屈肘鉸鏈平面由矢狀面轉入額平面），
          // 前臂 rx 屈肘變成喺正面可見嘅向上屈，揮手擺動改放喺前臂 rx（手掌喺額平面掃動）。
          // 上臂常態 rz +1.15 係垂低，w=1 時拉到 -0.55 即抬起過肩；揮手用遊戲時鐘 sin，platform 包絡 hold 期間持續擺。
          const wavePhase = Math.sin(clock * 9);
          pose(B.armRU, -0.3 * w, 1.25 * w, 1.15 - 1.7 * w);
          pose(B.armRL, -0.28 - 1.15 * w + wavePhase * 0.35 * w, 0, 0.06);
          pose(B.head, Math.abs(Math.sin(t * Math.PI * 2)) * 0.38 * w + 0.06, 0, 0);
        } else { setExpr(["happy", "joy", "fun"], 0); window.__aenoEmoteW = 0; window.__aenoEmoteT = -1; emoteUntil = -1; }
      }

      vrm.update(dt); // SpringBone（頭髮/衫擺物理）+ 表情 + 朝向，一次過更新
    },
    dispose() {
      model.traverse(o => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
      });
    }
  };
}

// ---------- GLB 後備公仔（原有實作） ----------
async function createGlbPlayer() {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(GLB_URL);

  const model = gltf.scene;
  normalizeHeight(model, 1.75);
  // 手機瘦身：共用 5 隻卡通材質（唔逐個 mesh new 材質），加薄 BackSide 外框統一畫風
  const toonPalette = {
    joint: new THREE.MeshToonMaterial({ color: 0x51486e, gradientMap: TOON_RAMP }),
    head: new THREE.MeshToonMaterial({ color: 0xe8eef7, gradientMap: TOON_RAMP }),
    torso: new THREE.MeshToonMaterial({ color: 0x6e1423, gradientMap: TOON_RAMP }),
    legs: new THREE.MeshToonMaterial({ color: 0x24304d, gradientMap: TOON_RAMP }),
    boots: new THREE.MeshToonMaterial({ color: 0x5c1a2a, gradientMap: TOON_RAMP })
  };
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x2b2118, side: THREE.BackSide });
  outlineMat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\ntransformed += normal * 0.012;");
  };
  const toonFor = (name, y = 0.5) => /joint/i.test(name || "") ? toonPalette.joint
    : y > 0.82 ? toonPalette.head : y > 0.45 ? toonPalette.torso : y > 0.18 ? toonPalette.legs : toonPalette.boots;
  const fullBox = new THREE.Box3().setFromObject(model);
  const fullH = Math.max(fullBox.max.y - fullBox.min.y, 0.001);
  const meshes = [];
  model.traverse(o => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    o.castShadow = true;
    o.receiveShadow = false;
    o.frustumCulled = false;
    const bb = o.geometry ? (o.geometry.boundingBox || (o.geometry.computeBoundingBox(), o.geometry.boundingBox)) : fullBox;
    const yy = Math.max(0, Math.min(1, ((bb.min.y + bb.max.y) * 0.5 - fullBox.min.y) / fullH));
    o.material = Array.isArray(o.material) ? o.material.map(m => toonFor(m.name, yy)) : toonFor(o.material && o.material.name, yy);
    if (o.isSkinnedMesh && !o.userData.glbOutline) {
      const om = new THREE.SkinnedMesh(o.geometry, outlineMat);
      om.bind(o.skeleton, o.bindMatrix);
      om.frustumCulled = false; om.userData.glbOutline = true;
      o.parent.add(om);
    }
  }

  const root = new THREE.Group();
  root.add(model); goldRing84(root);

  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const clip of gltf.animations) {
    actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
  }
  if (!actions.idle || !actions.walk) throw new Error("player.glb 缺少 idle/walk 動畫");

  let current = null;
  function play(name, fade = 0.25) {
    const a = actions[name];
    if (!a || a === current) return;
    a.reset().setLoop(THREE.LoopRepeat, Infinity).fadeIn(fade).play();
    if (current) current.fadeOut(fade);
    current = a;
  }
  play("idle", 0);

  let emoteUntil = 0;

  return {
    object: root,
    setLocomotion(speed01) {
      if (performance.now() < emoteUntil) return;
      if (speed01 < 0.05) play("idle");
      else if (speed01 < 0.72) play("walk");
      else play(actions.run ? "run" : "walk");
    },
    playEmote(name = "agree", ms = 1200) {
      const a = actions[name];
      if (!a) return;
      emoteUntil = performance.now() + ms;
      a.reset().setLoop(THREE.LoopOnce, 1).fadeIn(0.15).play();
      if (current && current !== a) current.fadeOut(0.15);
      current = a;
      setTimeout(() => { current = null; play("idle", 0.2); }, ms);
    },
    update(dt) { mixer.update(dt); },
    dispose() {
      mixer.stopAllAction();
      model.traverse(o => {
        if (o.geometry) o.geometry.dispose();
      });
      Object.values(toonPalette).forEach(m => m.dispose());
      outlineMat.dispose();
    }
  };
}

// ---------- 入口：雪凛 VRM 優先 → 倉庫 player.vrm → player.glb 後備 ----------
export async function createPlayer() {
  let err;
  for (let i = 0; i < 2; i++) {
    try { const ctl = await createVrmPlayer("xuelin"); window.__aenoPlayerKind = "xuelin-vrm"; return ctl; }
    catch (e) {
      err = e;
      console.warn("雪凛載入第" + (i + 1) + "次失敗：", e);
      if (e && (e.rateLimited || /429|Rate exceeded/i.test(String(e.message || e)))) break;
    }
  }
  try {
    const ctl = await createVrmPlayer("file");
    window.__aenoPlayerKind = "player-vrm";
    return ctl;
  } catch (e) {
    err = e;
    console.warn("player.vrm 後備載入失敗，改用 player.glb：", e);
  }
  console.warn("VRM 載入失敗，改用彩色 GLB 後備（唔再全白）：", err);
  window.__aenoPlayerKind = "glb-fallback";
  return await createGlbPlayer();
}
