// js/paint.js — 第 3 步：canvas 手繪／漸變貼圖（報告 §5#3＋§2.1）
// 淨色就係而家個場睇落「普通低模」嘅主因；動漫／吉卜力感嚟自貼圖——
// 哪怕好簡單嘅貼圖都得：垂直漸變＋柔和色斑／筆觸＋畫入貼圖嘅陰影面／AO
// （Genshin 教訓：陰影畫入貼圖，唔係靠即時光照計出嚟）。
// 做法：每種材質一張 CanvasTexture，程式生成、唔使入倉新素材（GitHub Pages
// 繼續零素材檔）；同一顏色＋同一種畫法只生成一次，快取住，換星球重建島嗰陣重用。
// 目標對照：吉卜力式手繪山丘——山坡一撻撻手繪色斑、花田、暖光紅頂小屋。
// 注意：狐狸豁免（Fox.glb 冇 NORMAL，轉 toon 會變黑，第 4 步先試補法線）；
// 程式動物後備／VRM 主角／天空／發光件唔喺呢步範圍。
import * as THREE from "three";
import { TOON_RAMP } from "./toon.js";

const SIZE = 256;
const _cache = new Map(); // key: kind:hex -> MeshToonMaterial（生成一次，重用）

// 由字串種子出 deterministic 亂數：同一個星球／同一隻色每次畫出嚟都一樣
function rngFrom(str) {
  let h = 2166136261;
  for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  let s = h >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const _c = new THREE.Color();
function hexOf(color) { return "#" + _c.set(color).getHexString(); }
// 向白（>0）或向黑（<0）偏移 amt（0–1），回傳 #rrggbb
function shade(color, amt) {
  const c = new THREE.Color(color);
  if (amt >= 0) c.lerp(new THREE.Color(0xffffff), amt);
  else c.lerp(new THREE.Color(0x000000), -amt);
  return "#" + c.getHexString();
}
function mkCanvas() {
  const cv = document.createElement("canvas");
  cv.width = SIZE; cv.height = SIZE;
  return [cv, cv.getContext("2d")];
}
// 柔和色斑：徑向漸變圓，邊緣化開（水彩感）
function blob(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}
// 垂直漸變底
function vGrad(ctx, top, mid, bottom) {
  const g = ctx.createLinearGradient(0, 0, 0, SIZE);
  g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, SIZE, SIZE);
}

// --- 各種畫法（每種回傳已畫好嘅 canvas）---
// 地面（島頂圓盤用）：底色＋大撻手繪色斑＋花田碎點＋畫入去嘅陰影面＋邊緣 AO
function paintGround(base, rng) {
  const [cv, ctx] = mkCanvas();
  ctx.fillStyle = base; ctx.fillRect(0, 0, SIZE, SIZE);
  // 大撻色斑：鄰近綠色深淺交錯（吉卜力山坡嗰種一撻撻）
  for (let i = 0; i < 16; i++) {
    blob(ctx, rng() * SIZE, rng() * SIZE, 28 + rng() * 62,
      rng() > 0.5 ? shade(base, 0.22 + rng() * 0.12) : shade(base, -(0.14 + rng() * 0.12)),
      0.10 + rng() * 0.08);
  }
  // 暖陽光斑：左上大片柔和暖光
  blob(ctx, SIZE * 0.28, SIZE * 0.22, 110, "#fff3b0", 0.10);
  // 花田碎點：粉／黃／白／紫小花，成簇散佈
  const dots = ["#ff9ec7", "#ffd166", "#ffffff", "#c39bff", "#ff8c69"];
  for (let cl = 0; cl < 7; cl++) {
    const cx = rng() * SIZE, cy = rng() * SIZE;
    for (let i = 0; i < 26; i++) {
      ctx.globalAlpha = 0.45 + rng() * 0.45;
      ctx.fillStyle = dots[Math.floor(rng() * dots.length)];
      ctx.beginPath();
      ctx.arc(cx + (rng() - 0.5) * 56, cy + (rng() - 0.5) * 56, 1 + rng() * 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // 畫入去嘅陰影面：右下柔和深色（太陽喺左上，影喺右下），唔靠即時光照
  blob(ctx, SIZE * 0.82, SIZE * 0.85, 130, shade(base, -0.35), 0.12);
  // 邊緣 AO：圓盤邊一圈暗返少少，島面唔會成塊平色
  const rim = ctx.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.32, SIZE / 2, SIZE / 2, SIZE * 0.72);
  rim.addColorStop(0, "rgba(0,0,0,0)");
  rim.addColorStop(1, "rgba(20,40,20,0.20)");
  ctx.fillStyle = rim; ctx.fillRect(0, 0, SIZE, SIZE);
  return cv;
}
// 島身側面：垂直漸變＋垂落草痕
function paintGroundSide(base, rng) {
  const [cv, ctx] = mkCanvas();
  vGrad(ctx, shade(base, 0.18), base, shade(base, -0.45));
  for (let i = 0; i < 12; i++) {
    const x = rng() * SIZE;
    ctx.globalAlpha = 0.10 + rng() * 0.10;
    ctx.strokeStyle = shade(base, -(0.2 + rng() * 0.2));
    ctx.lineWidth = 4 + rng() * 8;
    ctx.beginPath(); ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rng() - 0.5) * 24, SIZE * 0.4, x + (rng() - 0.5) * 24, SIZE * 0.7, x, SIZE);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return cv;
}
// 通用：垂直漸變＋柔和色斑（葉／櫻花／牆／石用）
function paintBlotch(base, rng, light = 0.25, dark = -0.18, n = 10) {
  const [cv, ctx] = mkCanvas();
  vGrad(ctx, shade(base, light), base, shade(base, dark));
  for (let i = 0; i < n; i++) {
    blob(ctx, rng() * SIZE, rng() * SIZE, 22 + rng() * 48,
      rng() > 0.5 ? shade(base, light + rng() * 0.15) : shade(base, dark - rng() * 0.12),
      0.10 + rng() * 0.08);
  }
  return cv;
}
// 櫻花：粉漸變＋深粉色斑＋白色花瓣碎點
function paintSakura(base, rng) {
  const cv = paintLeaf(base, rng); // Phase2：櫻花同樣用葉簇畫法（粉色版）
  const ctx = cv.getContext("2d");
  for (let i = 0; i < 46; i++) {
    ctx.globalAlpha = 0.35 + rng() * 0.35;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(rng() * SIZE, rng() * SIZE, 1 + rng() * 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return cv;
}
// 屋頂：垂直漸變＋橫向瓦片紋（深線＋亮線一對）＋簷底陰影＋頂脊亮邊
function paintRoof(base, rng) {
  const [cv, ctx] = mkCanvas();
  vGrad(ctx, shade(base, 0.42), shade(base, 0.18), shade(base, -0.10));
  // 頂脊亮邊
  ctx.globalAlpha = 0.25; ctx.fillStyle = shade(base, 0.45);
  ctx.fillRect(0, 0, SIZE, 10); ctx.globalAlpha = 1;
  // 瓦片橫紋：每行深線＋下面一條亮線，營造手繪瓦片感
  for (let y = 30; y < SIZE; y += 30) {
    ctx.globalAlpha = 0.66; ctx.fillStyle = "#40283e"; // Phase3 瓦線墨線
    ctx.fillRect(0, y, SIZE, 4);
    // 瓦片弧線：一排半圓墨弧，畫出嚟嘅瓦
    ctx.globalAlpha = 0.55; ctx.strokeStyle = "#40283e"; ctx.lineWidth = 3;
    const aoff = (y / 30) % 2 ? 16 : 0;
    for (let x = aoff - 16; x < SIZE + 16; x += 32) {
      ctx.beginPath(); ctx.arc(x + 16, y + 2, 15, 0, Math.PI); ctx.stroke();
    }
    ctx.globalAlpha = 0.16; ctx.fillStyle = shade(base, 0.4);
    ctx.fillRect(0, y + 4, SIZE, 3);
    // 每行錯開嘅直向接縫
    ctx.globalAlpha = 0.12; ctx.fillStyle = shade(base, -0.35);
    const off = (y / 30) % 2 ? 16 : 0;
    for (let x = off; x < SIZE; x += 32) ctx.fillRect(x, y, 3, 26);
  }
  ctx.globalAlpha = 1;
  // 簷底陰影
  const g = ctx.createLinearGradient(0, SIZE - 44, 0, SIZE);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(58,44,96,0.34)"); // Phase3 藍紫簷影
  ctx.fillStyle = g; ctx.fillRect(0, SIZE - 44, SIZE, 44);
  return cv;
}
// 樹幹：垂直漸變＋深色樹皮直紋＋淺色高光紋
function paintTrunk(base, rng) {
  const [cv, ctx] = mkCanvas();
  vGrad(ctx, shade(base, 0.15), base, shade(base, -0.3));
  for (let i = 0; i < 11; i++) {
    const x = rng() * SIZE;
    ctx.globalAlpha = 0.18 + rng() * 0.12;
    ctx.strokeStyle = shade(base, -(0.25 + rng() * 0.2));
    ctx.lineWidth = 2 + rng() * 4;
    ctx.beginPath(); ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + (rng() - 0.5) * 14, SIZE * 0.33, x + (rng() - 0.5) * 14, SIZE * 0.66, x + (rng() - 0.5) * 10, SIZE);
    ctx.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const x = rng() * SIZE;
    ctx.globalAlpha = 0.12 + rng() * 0.08;
    ctx.strokeStyle = shade(base, 0.35);
    ctx.lineWidth = 2 + rng() * 3;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (rng() - 0.5) * 12, SIZE); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return cv;
}
// 岩石：垂直漸變＋深色斑＋短裂紋
function paintRock(base, rng) {
  const cv = paintBlotch(base, rng, 0.18, -0.25, 8);
  const ctx = cv.getContext("2d");
  for (let i = 0; i < 5; i++) {
    ctx.globalAlpha = 0.22 + rng() * 0.1;
    ctx.strokeStyle = shade(base, -0.5);
    ctx.lineWidth = 2 + rng() * 2;
    const x = rng() * SIZE, y = rng() * SIZE;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + (rng() - 0.5) * 60, y + (rng() - 0.5) * 60); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return cv;
}
// 新第 3 步：積雲 puff 貼圖——透明底，成簇 radial-gradient blob 拼成花椰菜狀雲團
// （唔係一舊軟身白 blob；v23 舊版係實色底＋藍灰碟底，成舊實色圓碟，今輪換走）
// 三色調按高度分層：暖奶油頂（#fff6dc）／淡藍綠中（#a8d8cc，只做過渡）／暖淡紫底（#d5c6e8）；
// 雲身主體係近白（#ffffff／#f6fbf8），唔係綠色——中層綠太多會成片薄荷色，似星雲多過似雲
// 雲團輪廓由大細唔同嘅 blob 疊出嚟，底部一排大 blob 微扁，頂部細 blob 拱起。
const CLOUD_W = 1024, CLOUD_H = 512; // 1024×512：plane 闊 26–52 單位，512 貼圖放大後 puff 邊緣太糊，睇落似星雲
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
// 一粒扁 blob：徑向漸變，中心實色、邊緣化開（水彩／手繪感）；
// 核心硬啲（0→0.7 幾乎實色，0.88 先急跌），每粒 puff 先讀得出輪廓，唔會溶埋一舊糊
function puffBlob(ctx, x, y, rx, ry, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.7, rgba(color, alpha * 0.95));
  g.addColorStop(0.88, rgba(color, alpha * 0.3));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function paintCloudPuff(rng) {
  const cv = document.createElement("canvas");
  cv.width = CLOUD_W; cv.height = CLOUD_H;
  const ctx = cv.getContext("2d");
  ctx.clearRect(0, 0, CLOUD_W, CLOUD_H);
  const px = f => f * CLOUD_W, py = f => f * CLOUD_H;
  // 每排 puff 半徑要大過間距，雲身先係實心一團（之前半徑 ≈ 間距，puff 之間透天，成朵雲變一堆波點）
  // 底部一排：大粒微扁、暖淡紫（雲底有色，唔係死白）
  const bottom = ["#d5c6e8", "#cfbce2", "#ddd2ee"];
  for (let i = 0; i < 10; i++) {
    puffBlob(ctx, px(0.05 + i * 0.10 + (rng() - 0.5) * 0.02), py(0.77 + (rng() - 0.5) * 0.04),
      px(0.065 + rng() * 0.025), py(0.15 + rng() * 0.04), bottom[i % 3], 0.9);
  }
  // 中層：淡藍綠過渡（細粒、少啲——只係雲身中間嘅冷色，唔好成片薄荷綠）
  const mid = ["#a8d8cc", "#b5ded2", "#9ccfc2"];
  for (let i = 0; i < 8; i++) {
    puffBlob(ctx, px(0.07 + i * 0.12 + (rng() - 0.5) * 0.025), py(0.62 + (rng() - 0.5) * 0.05),
      px(0.055 + rng() * 0.02), py(0.13 + rng() * 0.04), mid[i % 3], 0.9);
  }
  // 中上層：近白大粒，遮住大部份中層——雲身主體係白色，唔係綠色
  for (let i = 0; i < 11; i++) {
    puffBlob(ctx, px(0.04 + i * 0.09 + (rng() - 0.5) * 0.02), py(0.50 + (rng() - 0.5) * 0.06),
      px(0.06 + rng() * 0.02), py(0.15 + rng() * 0.05), i % 2 ? "#f6fbf8" : "#ffffff", 0.95);
  }
  // 頂層：細粒拱起、暖奶油（太陽照住嘅雲頂）
  const top = ["#fff6dc", "#ffefc4", "#fffaf0"];
  for (let i = 0; i < 10; i++) {
    puffBlob(ctx, px(0.07 + i * 0.09 + (rng() - 0.5) * 0.02), py(0.36 + (rng() - 0.5) * 0.05),
      px(0.045 + rng() * 0.02), py(0.11 + rng() * 0.04), top[i % 3], 0.97);
  }
  // 頂部高光：幾粒細白 blob，雲頂再亮啲
  for (let i = 0; i < 6; i++) {
    puffBlob(ctx, px(0.10 + i * 0.16 + (rng() - 0.5) * 0.025), py(0.25 + (rng() - 0.5) * 0.04),
      px(0.028 + rng() * 0.012), py(0.07 + rng() * 0.025), "#ffffff", 0.9);
  }
  // 谷底暗紋：puff 接縫處細粒淡紫灰，低 alpha，做出花椰菜坑紋（Sakuragaoka 做法：puff 之間嘅深色谷畫入顏色）
  for (let i = 0; i < 10; i++) {
    puffBlob(ctx, px(0.06 + rng() * 0.88), py(0.43 + rng() * 0.35),
      px(0.012 + rng() * 0.01), py(0.03 + rng() * 0.025), "#b9a8cc", 0.10 + rng() * 0.08);
  }
  // 邊緣散 puff：輪廓唔規則，唔係一個長方形
  puffBlob(ctx, px(0.028), py(0.66), px(0.023), py(0.06), "#d5c6e8", 0.85);
  puffBlob(ctx, px(0.975), py(0.68), px(0.025), py(0.07), "#d5c6e8", 0.85);
  puffBlob(ctx, px(0.88), py(0.42), px(0.021), py(0.06), "#ffefc4", 0.9);
  return cv;
}

let _cloudPuffTex = null;
// 新第 3 步：積雲 puff 貼圖（單例，一張貼圖全場雲共用；Lambert 材質用，唔經 painted() 嘅 toon 材質）
export function cloudPuffTexture() {
  if (_cloudPuffTex) return _cloudPuffTex;
  const rng = rngFrom("cloudPuff:v1");
  const tex = new THREE.CanvasTexture(paintCloudPuff(rng));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  _cloudPuffTex = tex;
  return tex;
}

// Phase2 動漫葉團：重疊圓形葉簇＋深色簇邊弧＋左上高光月牙——
// 唔再係柔和色斑，遠睇讀得出「一團團畫出嚟嘅葉」
function paintLeaf(base, rng) {
  const [cv, ctx] = mkCanvas();
  vGrad(ctx, shade(base, 0.30), base, shade(base, -0.38));
  for (let i = 0; i < 42; i++) {
    const x = rng() * SIZE, y = rng() * SIZE, r = 16 + rng() * 30;
    const tone = rng();
    ctx.globalAlpha = 0.55 + rng() * 0.4;
    ctx.fillStyle = tone > 0.66 ? shade(base, 0.28 + rng() * 0.18)
      : tone > 0.33 ? shade(base, 0.05) : shade(base, -(0.22 + rng() * 0.18));
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    // 簇邊深弧（下半圈）：手繪描邊感
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = shade(base, -0.55);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, r - 2, Math.PI * 0.15, Math.PI * 0.95); ctx.stroke();
    // 左上高光月牙
    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = shade(base, 0.5);
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, r - 5, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
  }
  // 葉尖碎點
  for (let i = 0; i < 130; i++) {
    ctx.globalAlpha = 0.25 + rng() * 0.4;
    ctx.fillStyle = rng() > 0.5 ? shade(base, 0.45) : shade(base, -0.4);
    ctx.beginPath(); ctx.arc(rng() * SIZE, rng() * SIZE, 1.5 + rng() * 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // 底暗頂光：葉團下半截沉落陰影
  const g = ctx.createLinearGradient(0, SIZE * 0.45, 0, SIZE);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(10,30,20,0.35)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, SIZE, SIZE);
  return cv;
}
// Phase2 動漫牆身：橫向木板紋＋板縫深線＋底部石基＋簷下陰影帶
function paintWall(base, rng) {
  const [cv, ctx] = mkCanvas();
  vGrad(ctx, shade(base, 0.10), base, shade(base, -0.16));
  for (let y = 0; y < SIZE; y += 32) {
    ctx.globalAlpha = 0.62; ctx.fillStyle = "#4a3348"; // Phase3 墨線：深紫啡，唔用灰
    ctx.fillRect(0, y + 28, SIZE, 4); // 板縫墨線
    ctx.globalAlpha = 0.35; ctx.fillStyle = shade(base, 0.35);
    ctx.fillRect(0, y, SIZE, 3); // 板頂受光邊
    // 木紋短筆觸
    for (let i = 0; i < 5; i++) {
      ctx.globalAlpha = 0.10 + rng() * 0.10;
      ctx.strokeStyle = shade(base, -0.35);
      ctx.lineWidth = 2;
      const x = rng() * SIZE, yy = y + 8 + rng() * 16;
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + 24 + rng() * 40, yy + (rng() - 0.5) * 4); ctx.stroke();
    }
  }
  // Phase3 直向板縫墨線（錯縫）＋平塗色塊，牆身讀得出係畫出嚟
  for (let y = 0; y < SIZE; y += 32) {
    const off = (y / 32) % 2 ? 42 : 0;
    ctx.globalAlpha = 0.5; ctx.fillStyle = "#4a3348";
    for (let x = off; x < SIZE; x += 84) ctx.fillRect(x, y + 2, 3, 27);
  }
  ctx.globalAlpha = 1;
  // 簷下陰影帶（頂部）
  const gt = ctx.createLinearGradient(0, 0, 0, 40);
  gt.addColorStop(0, "rgba(40,25,40,0.38)"); gt.addColorStop(1, "rgba(40,25,40,0)");
  ctx.fillStyle = gt; ctx.fillRect(0, 0, SIZE, 40);
  // Phase3 底部柔和暗帶（石基上面，藍紫有色陰影唔死黑）
  const gb = ctx.createLinearGradient(0, SIZE - 86, 0, SIZE - 40);
  gb.addColorStop(0, "rgba(70,60,110,0)"); gb.addColorStop(1, "rgba(70,60,110,0.34)");
  ctx.fillStyle = gb; ctx.fillRect(0, SIZE - 86, SIZE, 46);
  // 底部石基：灰紫石塊錯縫
  ctx.fillStyle = "#8d8296"; ctx.fillRect(0, SIZE - 42, SIZE, 42);
  for (let x = -20; x < SIZE; x += 52) {
    ctx.globalAlpha = 0.5; ctx.strokeStyle = "#5d5468"; ctx.lineWidth = 3;
    ctx.strokeRect(x + ((SIZE / 52) % 2) * 10, SIZE - 42, 52, 21);
    ctx.strokeRect(x + 26, SIZE - 21, 52, 21);
    ctx.globalAlpha = 0.25; ctx.fillStyle = "#cfc4d8";
    ctx.fillRect(x + 3, SIZE - 39, 46, 5);
  }
  ctx.globalAlpha = 1;
  return cv;
}


// ===== Phase3 葉團貼片 / 草叢貼片 / 遠景剪影（canvas 程式生成，授權乾淨）=====
// 真動漫做法：形狀、亮暗、輪廓線全部畫入透明貼圖，唔受即時打光影響，
// 永遠係乾淨 2D 色塊（唔再係橢圓球果凍團＋迷彩斑）。
const _cardCache = new Map();
function cardTexture(key, w, h, painter) {
  if (_cardCache.has(key)) return _cardCache.get(key);
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  painter(cv.getContext("2d"), w, h, rngFrom(key));
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.needsUpdate = true;
  _cardCache.set(key, tex); return tex;
}
// 鋸齒葉團輪廓：半徑正弦調變＋平滑曲線，邊緣一瓣瓣
function leafPath(ctx, cx, cy, rx, ry, rng, phase) {
  const pts = []; const N = 42;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const bump = 1 + 0.10 * Math.sin(a * 7 + phase) + 0.07 * Math.sin(a * 13 + phase * 2) + (rng() - 0.5) * 0.05;
    pts.push([cx + Math.cos(a) * rx * bump, cy + Math.sin(a) * ry * bump]);
  }
  ctx.beginPath();
  for (let i = 0; i < N; i++) {
    const [x, y] = pts[i], [nx, ny] = pts[(i + 1) % N];
    const mx = (x + nx) / 2, my = (y + ny) / 2;
    if (i === 0) ctx.moveTo(mx, my); else ctx.quadraticCurveTo(x, y, mx, my);
  }
  ctx.closePath();
}
export function leafCardTexture(color, variant = 0) {
  const base = hexOf(color), key = `leafCard:${base}:${variant}`;
  return cardTexture(key, 512, 512, (ctx, W, H, rng) => {
    const ink = shade(base, -0.62);
    leafPath(ctx, 256, 262, 196, 172, rngFrom(key), variant * 1.7); // 同種子重播，輪廓線同填色邊完全重合
    ctx.fillStyle = base; ctx.fill();
    ctx.save(); ctx.clip();
    // 暗部形狀：右下大色塊（畫師嘅陰影形，唔跟圓球走）
    ctx.fillStyle = shade(base, -0.34);
    ctx.beginPath();
    ctx.moveTo(150, 512); ctx.quadraticCurveTo(210, 330, 360, 300);
    ctx.quadraticCurveTo(500, 285, 512, 380); ctx.lineTo(512, 512); ctx.closePath(); ctx.fill();
    // 亮部形狀：左上大色塊＋高光月牙
    ctx.fillStyle = shade(base, 0.34);
    ctx.beginPath();
    ctx.moveTo(0, 210); ctx.quadraticCurveTo(70, 60, 250, 45);
    ctx.quadraticCurveTo(390, 40, 420, 130); ctx.quadraticCurveTo(300, 190, 150, 215);
    ctx.quadraticCurveTo(50, 235, 0, 210); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = shade(base, 0.55); ctx.lineWidth = 13; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(205, 190, 118, Math.PI * 1.02, Math.PI * 1.52); ctx.stroke();
    // 內部葉簇弧線（墨線，深色唔純黑）
    ctx.strokeStyle = ink; ctx.globalAlpha = 0.5; ctx.lineWidth = 6;
    for (let i = 0; i < 9; i++) {
      const x = 90 + rng() * 330, y = 110 + rng() * 300, r = 34 + rng() * 52;
      ctx.beginPath(); ctx.arc(x, y, r, Math.PI * (0.1 + rng() * 0.3), Math.PI * (0.75 + rng() * 0.3)); ctx.stroke();
    }
    ctx.globalAlpha = 1; ctx.restore();
    // 深色輪廓線（鋸齒邊）
    leafPath(ctx, 256, 262, 196, 172, rngFrom(key), variant * 1.7);
    ctx.strokeStyle = ink; ctx.lineWidth = 15; ctx.lineJoin = "round"; ctx.stroke();
  });
}
export function grassCardTexture() {
  return cardTexture("grassCard:v3", 256, 256, (ctx, W, H, rng) => {
    for (let i = 0; i < 15; i++) {
      const x = 22 + i * 15 + (rng() - 0.5) * 8;
      const hgt = 95 + rng() * 95, lean = (rng() - 0.5) * 56, wdt = 8 + rng() * 5;
      const tone = rng();
      ctx.fillStyle = tone > 0.6 ? "#8fe07a" : tone > 0.3 ? "#57c46a" : "#3fae5a";
      ctx.strokeStyle = "#2c6e3e"; ctx.lineWidth = 3; ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(x - wdt / 2, H);
      ctx.quadraticCurveTo(x - wdt / 2 + lean * 0.4, H - hgt * 0.6, x + lean, H - hgt);
      ctx.quadraticCurveTo(x + wdt / 2 + lean * 0.4, H - hgt * 0.6, x + wdt / 2, H);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  });
}
// 遠景剪影環帶：鋸齒樹線＋山丘，越遠越淡偏藍紫（大氣透視）
export function treelineTexture(color, variant = 0) {
  const base = hexOf(color), key = `treeline:${base}:${variant}`;
  const tex = cardTexture(key, 1024, 256, (ctx, W, H, rng) => {
    ctx.fillStyle = base; ctx.strokeStyle = base;
    // 山丘底帶
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 32) {
      const y = H * 0.52 + Math.sin(x * 0.008 + variant * 2.1) * 26 + Math.sin(x * 0.021 + variant) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    // 鋸齒松樹剪影沿山丘企
    for (let x = -10; x < W + 10; x += 14 + rng() * 16) {
      const gy = H * 0.52 + Math.sin(x * 0.008 + variant * 2.1) * 26 + Math.sin(x * 0.021 + variant) * 12;
      const th = 46 + rng() * 74, tw = 15 + rng() * 17;
      ctx.beginPath();
      ctx.moveTo(x - tw / 2, gy + 8);
      ctx.lineTo(x - tw * 0.30, gy - th * 0.38); ctx.lineTo(x - tw * 0.42, gy - th * 0.40);
      ctx.lineTo(x, gy - th);
      ctx.lineTo(x + tw * 0.42, gy - th * 0.40); ctx.lineTo(x + tw * 0.30, gy - th * 0.38);
      ctx.lineTo(x + tw / 2, gy + 8); ctx.closePath(); ctx.fill();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}


// v125 狩獵獸手繪毛紋貼圖：身體唔再淨色波波，毛紋/斑點/肚皮/羽紋畫入貼圖，零下載
export function beastFurTexture(kind, color, variant = 0) {
  const base = hexOf(color), key = `beastFur125:${kind}:${base}:${variant}`;
  return cardTexture(key, 512, 512, (ctx, W, H, rng) => {
    const ink = shade(base, -0.55);
    ctx.fillStyle = base; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = shade(base, 0.28); ctx.fillRect(0, 0, W, 150); // 背部亮面
    ctx.fillStyle = shade(base, -0.30); ctx.fillRect(0, 360, W, 152); // 腹部暗面
    ctx.fillStyle = "#f2e3c8"; ctx.beginPath(); ctx.ellipse(256, 470, 230, 90, 0, 0, 7); ctx.fill(); // 肚皮
    ctx.strokeStyle = ink; ctx.lineCap = "round";
    if (kind === "bird") { // 羽紋：一排排弧線
      for (let row = 0; row < 7; row++) for (let i = 0; i < 8; i++) {
        ctx.globalAlpha = 0.35 + (row % 2) * 0.2; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(40 + i * 64 + (row % 2) * 30, 70 + row * 58, 34, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      }
    } else if (kind === "sea") { // 鱗紋
      for (let row = 0; row < 8; row++) for (let i = 0; i < 9; i++) {
        ctx.globalAlpha = 0.4; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.arc(30 + i * 58 + (row % 2) * 28, 50 + row * 56, 30, Math.PI * 0.1, Math.PI * 0.9); ctx.stroke();
      }
      ctx.globalAlpha = 0.5; ctx.fillStyle = "#ffffff";
      for (let i = 0; i < 26; i++) { ctx.beginPath(); ctx.arc(rng() * W, rng() * 300, 4 + rng() * 7, 0, 7); ctx.fill(); }
    } else { // 陸獸毛紋：短斜線＋斑點
      for (let i = 0; i < 170; i++) {
        ctx.globalAlpha = 0.22 + rng() * 0.3; ctx.lineWidth = 4 + rng() * 4;
        const x = rng() * W, y = rng() * 380;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 14 + rng() * 22, y + 18 + rng() * 26); ctx.stroke();
      }
      ctx.fillStyle = ink;
      for (let i = 0; i < 22; i++) { ctx.globalAlpha = 0.28 + rng() * 0.25;
        ctx.beginPath(); ctx.ellipse(rng() * W, 60 + rng() * 280, 12 + rng() * 26, 8 + rng() * 15, rng() * 3, 0, 7); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
  });
}
export function beastFurMaterial(kind, color, variant = 0) {
  return new THREE.MeshToonMaterial({ color: 0xffffff, map: beastFurTexture(kind, color, variant), gradientMap: TOON_RAMP });
}

const PAINTERS = {
  ground: paintGround, groundSide: paintGroundSide, leaf: paintLeaf,
  sakura: paintSakura, wall: paintWall, roof: paintRoof,
  trunk: paintTrunk, rock: paintRock
};
// （舊 "cloud" 畫法已刪：v23 實色底＋藍灰碟底雲由新第 3 步嘅 cloudPuffTexture() 取代，
// 積雲貼圖唔經 painted() 嘅 toon 材質，改用 MeshLambertMaterial。）

// 主入口：攞一件手繪貼圖材質。color 係底色（貼圖畫滿實色，材質色設白，
// 唔用 color×map 雙重上色）；kind 係畫法；seedKey 令同色同畫法畫出嚟一樣。
// MeshToonMaterial＋TOON_RAMP 不變（第 2 步嘅統一色階繼續生效）。
export function painted(color, kind) {
  const hex = hexOf(color);
  const key = kind + ":" + hex;
  const hit = _cache.get(key);
  if (hit) return hit;
  const painter = PAINTERS[kind] || paintBlotch;
  const rng = rngFrom(key);
  const cv = painter(hex, rng);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; // albedo 貼圖：sRGB（main.js renderer 係 SRGB＋ACES）
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  const mat = new THREE.MeshToonMaterial({ color: 0xffffff, map: tex, gradientMap: TOON_RAMP });
  _cache.set(key, mat);
  return mat;
}
