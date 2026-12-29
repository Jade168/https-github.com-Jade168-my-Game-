// cinematic.js — 電影鏡頭導演（Three.js r158 ESM）
//
// 用法：
//   import { createDirector } from './cinematic.js';
//   const director = createDirector({ camera, controls, getAvatar });
//   // 每幀（順序唔好調轉）：
//   director.beforeControls();   // 先剔走上一幀呼吸偏移，controls 先唔會累積漂移
//   controls.update();
//   director.update(dt, t);      // 之後先套用鏡頭位置＋微呼吸
//
// 觸發：window.dispatchEvent(new CustomEvent('aeno:shot', { detail: 'greet' }))
//       detail 亦可係 { shot: 'levelUp' } / { type: 'planetArrive' }。
// 時序：入鏡 0.55s → 保持（視乎鏡頭）→ 出鏡 0.8s，期間 controls 停用，
//       結束後還原入鏡前嘅相機位置、controls.target 同 controls.enabled。

import * as THREE from 'three';

export const ENTER_DURATION = 0.55;
export const EXIT_DURATION = 0.8;

const SHOTS = {
  // 中近鏡，輕微推近
  greet:        { hold: 2.0, distance: 4.4,  height: 1.8, lookHeight: 1.35, side: 0.5, push: 0.92, arc: 0.04 },
  // 低角度近鏡，慢慢升起
  levelUp:      { hold: 2.4, distance: 3.6,  height: 0.9, lookHeight: 1.5,  side: 0.35, push: 0.95, arc: -0.05, rise: 0.7 },
  // 大遠景，緩慢橫移弧線
  planetArrive: { hold: 3.4, distance: 11.0, height: 4.6, lookHeight: 1.6,  side: 1.6, push: 0.94, arc: 0.18 },
};

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeInOutCubic = (v) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);

export function createDirector({ camera, controls, getAvatar } = {}) {
  if (!camera || !controls) {
    throw new TypeError('createDirector 需要 { camera, controls, getAvatar }');
  }

  // ---- 寬銀幕黑邊 DOM（z-index 30，唔擋操作）----
  let bars = null;
  if (typeof document !== 'undefined') {
    const wrap = document.createElement('div');
    wrap.setAttribute('aria-hidden', 'true');
    wrap.style.cssText =
      'position:fixed;inset:0;z-index:30;pointer-events:none;overflow:hidden;';
    const makeBar = (edge) => {
      const bar = document.createElement('div');
      bar.style.cssText =
        `position:absolute;left:0;right:0;${edge}:0;height:0;background:#000;`;
      wrap.appendChild(bar);
      return bar;
    };
    bars = { wrap, top: makeBar('top'), bottom: makeBar('bottom') };
    (document.body || document.documentElement).appendChild(wrap);
  }

  const setLetterbox = (amount) => {
    if (!bars) return;
    const h = `${(clamp01(amount) * 9).toFixed(3)}vh`;
    bars.top.style.height = h;
    bars.bottom.style.height = h;
  };

  // ---- 狀態 ----
  let phase = 'idle'; // idle | entering | holding | exiting
  let shot = null;    // 目前 SHOTS 設定
  let shotName = null;
  let phaseTime = 0;
  let elapsed = 0;

  const restorePos = new THREE.Vector3();
  const restoreTarget = new THREE.Vector3();
  let restoreEnabled = true;

  const startPos = new THREE.Vector3();    // 入鏡起點
  const startTarget = new THREE.Vector3();
  const exitPos = new THREE.Vector3();     // 出鏡起點
  const exitTarget = new THREE.Vector3();

  const camDir = new THREE.Vector3(0, 0, 1); // 由角色指向相機（水平）
  const breathOffset = new THREE.Vector3();  // 上一幀已套用嘅呼吸偏移

  const _avatarPos = new THREE.Vector3();
  const _posePos = new THREE.Vector3();
  const _poseTarget = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _side = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);

  function avatarPosition(out) {
    let avatar = null;
    try { avatar = typeof getAvatar === 'function' ? getAvatar() : null; } catch { avatar = null; }
    if (avatar) {
      if (avatar.isVector3) return out.copy(avatar);
      if (typeof avatar.getWorldPosition === 'function') return avatar.getWorldPosition(out);
      if (avatar.position) return out.copy(avatar.position);
    }
    return out.copy(controls.target);
  }

  // 呼吸偏移係絕對量，唔係逐幀疊加：套用前先剔走舊嘅，永遠唔累積。
  function removeBreath() {
    if (breathOffset.lengthSq() > 0) {
      camera.position.sub(breathOffset);
      breathOffset.set(0, 0, 0);
    }
  }

  function computePose(holdProgress) {
    avatarPosition(_avatarPos);
    const angle = (shot.arc || 0) * holdProgress;
    _dir.copy(camDir).applyAxisAngle(UP, angle);
    _side.crossVectors(UP, _dir).normalize();
    const dist = shot.distance * (1 + ((shot.push ?? 1) - 1) * holdProgress);
    const height = shot.height + (shot.rise || 0) * holdProgress;
    _posePos.copy(_avatarPos)
      .addScaledVector(_dir, dist)
      .addScaledVector(_side, shot.side || 0);
    _posePos.y = _avatarPos.y + height;
    _poseTarget.copy(_avatarPos);
    _poseTarget.y += shot.lookHeight;
  }

  function applyBreath(t, amount) {
    // 微呼吸：左右＋上下細幅正弦，amount 跟黑邊同步淡入淡出
    _side.crossVectors(UP, _dir).normalize();
    breathOffset.copy(_side).multiplyScalar(Math.sin(t * 0.9) * 0.035 * amount);
    breathOffset.y += Math.sin(t * 1.27 + 1.3) * 0.025 * amount;
    camera.position.add(breathOffset);
  }

  function finish() {
    removeBreath();
    camera.position.copy(restorePos);
    controls.target.copy(restoreTarget);
    camera.lookAt(restoreTarget);
    controls.enabled = restoreEnabled;
    phase = 'idle';
    shot = null;
    shotName = null;
    phaseTime = 0;
    setLetterbox(0);
  }

  function play(name) {
    const next = SHOTS[name];
    if (!next) return false;
    removeBreath();
    if (phase === 'idle') {
      // 只喺由閒置開始嗰陣記還原點；中途換鏡唔好覆寫，否則出鏡會返去半路。
      restorePos.copy(camera.position);
      restoreTarget.copy(controls.target);
      restoreEnabled = controls.enabled;
    }
    shot = next;
    shotName = name;
    startPos.copy(camera.position);
    startTarget.copy(controls.target);
    avatarPosition(_avatarPos);
    camDir.subVectors(camera.position, _avatarPos);
    camDir.y = 0;
    if (camDir.lengthSq() < 1e-6) camDir.set(0, 0, 1);
    camDir.normalize();
    controls.enabled = false;
    phase = 'entering';
    phaseTime = 0;
    return true;
  }

  function onShotEvent(event) {
    const detail = event && event.detail;
    const name = typeof detail === 'string'
      ? detail
      : detail && (detail.shot || detail.type || detail.name || detail.id);
    if (name) play(name);
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('aeno:shot', onShotEvent);
  }

  // 喺 controls.update() 之前呼叫：剔走呼吸偏移，等 controls 睇到乾淨嘅
  // 基礎位置，阻尼運算唔會將呼吸量食入去逐幀累積。回傳係咪拍攝中，
  // 方便主迴圈決定跳唔跳過跟隨邏輯。
  function beforeControls() {
    removeBreath();
    if (phase !== 'idle') controls.enabled = false;
    return phase !== 'idle';
  }

  function update(dt, t) {
    const step = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    elapsed += step;
    const time = Number.isFinite(t) ? t : elapsed;
    if (phase === 'idle') return false;

    removeBreath();
    phaseTime += step;
    let letterbox = 1;
    let breathAmount = 1;

    if (phase === 'entering') {
      const p = clamp01(phaseTime / ENTER_DURATION);
      const e = easeInOutCubic(p);
      letterbox = e;
      breathAmount = e;
      computePose(0);
      camera.position.lerpVectors(startPos, _posePos, e);
      controls.target.lerpVectors(startTarget, _poseTarget, e);
      if (p >= 1) { phase = 'holding'; phaseTime = 0; }
    } else if (phase === 'holding') {
      const p = clamp01(phaseTime / shot.hold);
      computePose(p);
      camera.position.copy(_posePos);
      controls.target.copy(_poseTarget);
      if (p >= 1) {
        phase = 'exiting';
        phaseTime = 0;
        exitPos.copy(camera.position);
        exitTarget.copy(controls.target);
      }
    } else { // exiting
      const p = clamp01(phaseTime / EXIT_DURATION);
      const e = easeInOutCubic(p);
      letterbox = 1 - e;
      breathAmount = 1 - e;
      camera.position.lerpVectors(exitPos, restorePos, e);
      controls.target.lerpVectors(exitTarget, restoreTarget, e);
      if (p >= 1) { finish(); return false; }
    }

    setLetterbox(letterbox);
    camera.lookAt(controls.target);
    applyBreath(time, breathAmount);
    return true;
  }

  function dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('aeno:shot', onShotEvent);
    }
    if (phase !== 'idle') finish();
    if (bars) bars.wrap.remove();
    bars = null;
  }

  return {
    play,
    trigger: play,
    beforeControls,
    update,
    dispose,
    get active() { return phase !== 'idle'; },
    get phase() { return phase; },
    get shot() { return shotName; },
  };
}

export default createDirector;
