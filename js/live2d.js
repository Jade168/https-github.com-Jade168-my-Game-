// js/live2d.js — v45-live2d-blackhole-workers
// 乾淨室自研「Live2D 式」半身分層表情：只借拆層/物理概念，
// 全部圖形由本檔 canvas 向量繪製（原創雪凛造型參數：銀白長髮/冰藍眼/酒紅長褸），
// 無搬任何外部程式碼、無用任何外部角色素材。唔掂存檔、唔開相機、唔做面捕。
// 3D 雪凛繼續做世界主角；呢度只做登入門面＋助手對話半身表情。

const MOODS = ["neutral", "happy", "talk", "surprised", "sleepy", "battle"];
let mood = "neutral", moodUntil = 0, talkUntil = 0;
let assistant = { name: "Lupus", species: "wolf", color: "#9aa7b8", color2: "#e6edf5", ears: "pointed", emoji: "🐺" };
const instances = [];
const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function setExpression(name, ms = 2600) {
  if (!MOODS.includes(name)) name = "neutral";
  mood = name; moodUntil = Date.now() + ms;
  if (name === "talk" || name === "happy") talkUntil = Date.now() + Math.min(ms, 2200);
  instances.forEach(i => i.kick());
}
export function setAssistantInfo(a) {
  if (a && typeof a === "object") assistant = { ...assistant, ...a };
  instances.forEach(i => i.kick());
}

// ---- 分層繪製工具（每一層獨立位移，模擬拆件：後髮/身體/面/眼/口/前髮/髮飾）----
function ell(x, cx, cy, rx, ry, fill, rot = 0) {
  x.beginPath(); x.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2); x.fillStyle = fill; x.fill();
}
function path(x, pts, fill) {
  x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]);
  x.closePath(); x.fillStyle = fill; x.fill();
}
function strand(x, cx, cy, len, wid, sway, fill) {
  // 一束頭髮：二次曲線，尾端跟物理擺動
  x.beginPath(); x.moveTo(cx - wid, cy);
  x.quadraticCurveTo(cx - wid * 0.85 + sway * 0.4, cy + len * 0.55, cx + sway, cy + len);
  x.quadraticCurveTo(cx + wid * 0.85 + sway * 0.4, cy + len * 0.55, cx + wid, cy);
  x.closePath(); x.fillStyle = fill; x.fill();
}

function drawXuelin(x, cx, baseY, s, t, blink, mouthOpen, sway) {
  const bob = Math.sin(t * 1.6) * 1.6 * s;            // 呼吸
  const headTilt = Math.sin(t * 0.7) * 0.03 + (mood === "surprised" ? -0.05 : 0);
  const hy = baseY - 86 * s + bob;                     // 頭中心
  // 後髮層（最底，擺幅最大）
  strand(x, cx - 26 * s, hy - 6 * s, 92 * s, 13 * s, sway * 1.6, "#dfe7f2");
  strand(x, cx + 26 * s, hy - 6 * s, 92 * s, 13 * s, sway * 1.6, "#d3deee");
  strand(x, cx, hy - 14 * s, 100 * s, 24 * s, sway * 1.2, "#e9eff8");
  // 身體層：酒紅長褸半身
  path(x, [[cx - 30 * s, baseY], [cx - 20 * s, hy + 34 * s], [cx + 20 * s, hy + 34 * s], [cx + 30 * s, baseY]], "#6e1f2e");
  path(x, [[cx - 9 * s, baseY], [cx - 5 * s, hy + 36 * s], [cx + 5 * s, hy + 36 * s], [cx + 9 * s, baseY]], "#f3e9dc"); // 內搭
  ell(x, cx, hy + 40 * s, 4.5 * s, 4.5 * s, "#7ef0ff"); // 量子飾品
  // 頸＋面層
  ell(x, cx, hy + 30 * s, 7 * s, 10 * s, "#ffd9c4");
  x.save(); x.translate(cx, hy); x.rotate(headTilt); x.translate(-cx, -hy);
  ell(x, cx, hy, 25 * s, 28 * s, "#ffe3d0");
  // 眼層：眼白/虹膜/瞳孔/高光/睫毛，眨眼時壓扁；開心變彎月眼；戰鬥瞇眼
  const eyeY = hy + 1 * s, eyeDX = 10.5 * s;
  for (const dir of [-1, 1]) {
    const ex = cx + dir * eyeDX;
    if (mood === "happy") {
      x.beginPath(); x.arc(ex, eyeY + 2 * s, 5.5 * s, Math.PI * 1.08, Math.PI * 1.92);
      x.strokeStyle = "#3a2b33"; x.lineWidth = 2.2 * s; x.stroke();
    } else {
      const open = blink ? 0.08 : mood === "sleepy" ? 0.35 : mood === "battle" ? 0.55 : mood === "surprised" ? 1.25 : 1;
      ell(x, ex, eyeY, 5.6 * s, 7 * s * open, "#ffffff");
      if (open > 0.2) {
        ell(x, ex, eyeY + 0.5 * s, 4.2 * s, 5.6 * s * open, "#57b6e8");       // 冰藍虹膜
        ell(x, ex, eyeY + 0.8 * s, 2 * s, 3 * s * open, "#173a5e");           // 瞳孔
        ell(x, ex - 1.4 * s, eyeY - 2 * s, 1.3 * s, 1.3 * s, "#ffffff");      // 高光
      }
      x.beginPath(); x.arc(ex, eyeY - 1 * s, 6 * s, Math.PI * 1.12, Math.PI * 1.88);
      x.strokeStyle = "#3a2b33"; x.lineWidth = 2 * s; x.stroke();             // 睫毛線
    }
    // 眉層
    const browY = eyeY - 11 * s + (mood === "battle" ? 2.5 * s : mood === "surprised" ? -2.5 * s : 0);
    x.beginPath(); x.moveTo(ex - 6 * s, browY + (mood === "battle" ? -dir * 2 * s : 0));
    x.lineTo(ex + 6 * s, browY + (mood === "battle" ? dir * 2 * s : 0));
    x.strokeStyle = "#8a97ad"; x.lineWidth = 1.8 * s; x.stroke();
  }
  // 鼻＋口層：講嘢口型開合
  ell(x, cx, hy + 8 * s, 1.4 * s, 2 * s, "#e8b498");
  const my = hy + 15 * s;
  if (mouthOpen > 0.15) ell(x, cx, my, 4.4 * s, (2 + 4.4 * mouthOpen) * s, "#a34a5e");
  else {
    x.beginPath(); x.arc(cx, my - 2.5 * s, mood === "happy" ? 6 * s : 4.5 * s, Math.PI * 0.15, Math.PI * 0.85);
    x.strokeStyle = "#a34a5e"; x.lineWidth = 2 * s; x.stroke();
  }
  // 腮紅層
  const blush = mood === "happy" || mood === "talk" ? 0.55 : 0.3;
  x.globalAlpha = blush;
  ell(x, cx - 16 * s, hy + 10 * s, 6 * s, 3.4 * s, "#ffb3c2");
  ell(x, cx + 16 * s, hy + 10 * s, 6 * s, 3.4 * s, "#ffb3c2");
  x.globalAlpha = 1;
  // 前髮/劉海層（擺幅細，蓋額頭）＋側髮
  strand(x, cx - 24 * s, hy - 16 * s, 52 * s, 8 * s, sway * 0.9, "#eef3fb");
  strand(x, cx + 24 * s, hy - 16 * s, 52 * s, 8 * s, sway * 0.9, "#e6edf8");
  for (let i = -2; i <= 2; i++)
    strand(x, cx + i * 10 * s, hy - 27 * s, (20 - Math.abs(i) * 2.5) * s, 6.5 * s, sway * 0.35, i % 2 ? "#f2f6fc" : "#e9eff8");
  ell(x, cx, hy - 28 * s, 25 * s, 12 * s, "#f4f8fd"); // 頭頂髮
  // 髮飾層：雪花髮夾
  x.save(); x.translate(cx + 19 * s, hy - 22 * s); x.rotate(sway * 0.02);
  x.strokeStyle = "#57b6e8"; x.lineWidth = 1.8 * s;
  for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3;
    x.beginPath(); x.moveTo(-Math.cos(a) * 6 * s, -Math.sin(a) * 6 * s);
    x.lineTo(Math.cos(a) * 6 * s, Math.sin(a) * 6 * s); x.stroke(); }
  x.restore();
  x.restore();
}

function drawAnimal(x, cx, baseY, s, t, blink, mouthOpen, sway) {
  const bob = Math.sin(t * 2.1 + 1.2) * 2 * s;
  const hy = baseY - 52 * s + bob;
  const c1 = assistant.color || "#9aa7b8", c2 = assistant.color2 || "#e6edf5";
  // 尾層（擺動）
  x.save(); x.translate(cx + 26 * s, baseY - 14 * s); x.rotate(Math.sin(t * 3.2) * 0.35);
  strand(x, 0, 0, -34 * s, 8 * s, sway, c1); x.restore();
  // 身體層
  ell(x, cx, baseY - 16 * s, 27 * s, 20 * s, c1);
  ell(x, cx, baseY - 10 * s, 17 * s, 13 * s, c2);
  // 耳層：跟物種耳型，講嘢/開心時彈
  const earBounce = (mood === "happy" || mood === "talk") ? Math.abs(Math.sin(t * 6)) * 3 * s : 0;
  for (const dir of [-1, 1]) {
    const ex = cx + dir * 17 * s, ey = hy - 20 * s - earBounce;
    if (assistant.ears === "long") { ell(x, ex, ey - 16 * s, 6 * s, 22 * s, c1, dir * 0.18); ell(x, ex, ey - 15 * s, 3 * s, 15 * s, "#ffb3c2", dir * 0.18); }
    else if (assistant.ears === "round" || assistant.ears === "small") { ell(x, ex, ey, 9 * s, 9 * s, c1); ell(x, ex, ey, 4.5 * s, 4.5 * s, c2); }
    else if (assistant.ears === "horn") path(x, [[ex - 5 * s, ey + 6 * s], [ex + dir * 4 * s, ey - 16 * s], [ex + 7 * s, ey + 6 * s]], "#ffd76a");
    else if (assistant.ears !== "none") { path(x, [[ex - 9 * s, ey + 8 * s], [ex + dir * 2 * s, ey - 15 * s], [ex + 10 * s, ey + 8 * s]], c1);
      path(x, [[ex - 4 * s, ey + 5 * s], [ex + dir * 2 * s, ey - 8 * s], [ex + 6 * s, ey + 5 * s]], "#ffb3c2"); }
  }
  // 頭＋面層
  ell(x, cx, hy, 27 * s, 24 * s, c1);
  ell(x, cx, hy + 9 * s, 16 * s, 12 * s, c2); // 口鼻
  const eyeY = hy - 3 * s;
  for (const dir of [-1, 1]) {
    const ex = cx + dir * 11 * s;
    if (mood === "happy") {
      x.beginPath(); x.arc(ex, eyeY + 2 * s, 5 * s, Math.PI * 1.08, Math.PI * 1.92);
      x.strokeStyle = "#26303c"; x.lineWidth = 2.4 * s; x.stroke();
    } else {
      const open = blink ? 0.1 : mood === "sleepy" ? 0.3 : mood === "surprised" ? 1.3 : 1;
      ell(x, ex, eyeY, 4.6 * s, 5.8 * s * open, "#26303c");
      if (open > 0.25) ell(x, ex - 1.4 * s, eyeY - 1.8 * s, 1.5 * s, 1.5 * s, "#fff");
    }
  }
  ell(x, cx, hy + 5 * s, 4.6 * s, 3.4 * s, "#26303c"); // 鼻
  const my = hy + 13 * s;
  if (mouthOpen > 0.15) { ell(x, cx, my, 5 * s, (2 + 4 * mouthOpen) * s, "#7a3444"); ell(x, cx, my + 2.5 * s, 3.4 * s, 2 * s, "#ff8fa3"); }
  else { x.beginPath(); x.arc(cx, my - 3 * s, 6 * s, Math.PI * 0.15, Math.PI * 0.85);
    x.strokeStyle = "#26303c"; x.lineWidth = 2 * s; x.stroke(); }
  x.globalAlpha = mood === "happy" ? 0.5 : 0.25;
  ell(x, cx - 19 * s, hy + 8 * s, 6 * s, 3.4 * s, "#ffb3c2");
  ell(x, cx + 19 * s, hy + 8 * s, 6 * s, 3.4 * s, "#ffb3c2");
  x.globalAlpha = 1;
  // 頭頂呆毛層
  strand(x, cx, hy - 24 * s, -14 * s, 4 * s, sway * 0.8, c1);
}

function makeInstance(canvas) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  let raf = 0, last = 0, sway = 0, swayV = 0, nextBlink = Date.now() + 1600, blinkUntil = 0, frames = 0;
  function resize() {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(80, Math.round(r.width * dpr));
    canvas.height = Math.max(60, Math.round(r.height * dpr));
  }
  function frame(now) {
    raf = 0;
    if (document.hidden || !canvas.isConnected) return;
    if (now - last < 33 && !reduced) { raf = requestAnimationFrame(frame); return; } // 30fps 節流
    last = now; frames++;
    const W = canvas.width, H = canvas.height, t = now / 1000;
    if (Date.now() > moodUntil && mood !== "neutral") mood = "neutral";
    if (Date.now() > nextBlink) { blinkUntil = Date.now() + 130; nextBlink = Date.now() + 1800 + Math.random() * 2600; }
    const blink = Date.now() < blinkUntil;
    const talking = Date.now() < talkUntil;
    const mouthOpen = talking ? (0.35 + 0.65 * Math.abs(Math.sin(t * 11))) : 0;
    // 頭髮物理：彈簧擺錘（耦合擺錘概念自研簡化版），頭部微動帶動髮尾滯後
    const target = Math.sin(t * 0.9) * 5 + (mood === "happy" ? Math.sin(t * 5) * 3 : 0);
    swayV += ((target - sway) * 0.045 - swayV * 0.12); sway += swayV;
    ctx.clearRect(0, 0, W, H);
    const s = H / 150;
    drawXuelin(ctx, W * 0.30, H * 0.99, s, reduced ? 0 : t, blink, mouthOpen, sway * s);
    drawAnimal(ctx, W * 0.74, H * 0.99, s * 0.92, reduced ? 0 : t, blink, mouthOpen, sway * s);
    if (!reduced) raf = requestAnimationFrame(frame);
  }
  const inst = {
    kick() { if (!raf) raf = requestAnimationFrame(frame); },
    dispose() { if (raf) cancelAnimationFrame(raf); raf = 0; },
    stats: () => ({ frames, mood })
  };
  resize(); addEventListener("resize", resize);
  inst.kick();
  return inst;
}

export function initLive2D() {
  document.querySelectorAll("canvas.live2d-canvas").forEach(cv => {
    if (cv.dataset.live2d) return; cv.dataset.live2d = "1";
    const inst = makeInstance(cv); if (inst) instances.push(inst);
  });
  // 對話變化 → 講嘢口型；關鍵字 → 情緒
  const dialog = document.getElementById("assistantDialog");
  if (dialog && !dialog.dataset.live2dWatch) {
    dialog.dataset.live2dWatch = "1";
    new MutationObserver(() => {
      const txt = dialog.textContent || "";
      if (/獸潮|戰|警告|⚠️/.test(txt)) setExpression("battle");
      else if (/開心|成功|🎉|🏆|食飽/.test(txt)) setExpression("happy");
      else if (txt.trim()) setExpression("talk", 1800);
    }).observe(dialog, { childList: true, characterData: true, subtree: true });
  }
  window.__aenoLive2D = () => ({ mood, assistant: assistant.name, instances: instances.map(i => i.stats()) });
  return { setExpression, setAssistantInfo };
}

// 外部事件驅動（ui.js / core34.js 唔使 import 本檔）
addEventListener("aeno:expression", e => setExpression(e.detail && e.detail.name, e.detail && e.detail.ms));
addEventListener("aeno:assistant", e => setAssistantInfo(e.detail));
document.addEventListener("visibilitychange", () => { if (!document.hidden) instances.forEach(i => i.kick()); });
