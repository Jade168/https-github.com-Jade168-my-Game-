// v121 GSAP core 試接（薄封裝）：只做事件級彈跳，唔逐隻獸/工人開 tween。
// GSAP 3.15.1，Standard "no charge" license（唔係 MIT）：https://gsap.com/standard-license
// 冇 GSAP / 用家開 reduced-motion 時全部 no-op，遊戲照玩，方便日後換走。
(function () {
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ok = () => typeof window.gsap !== "undefined" && !reduced();
  function pop(el, scale = 1.15) {
    if (!el || !ok()) return false;
    window.gsap.killTweensOf(el);
    const prevTransform130 = el.style.transform || ""; // v130 pop唔可以清走置中translate(HUD移出畫面實測)
    window.gsap.fromTo(el, { scale: 0.82, opacity: 0.35 },
      { scale: 1, opacity: 1, duration: 0.34, ease: "back.out(2.2)", overwrite: "auto",
        onComplete: () => { window.gsap.set(el, { clearProps: "transform,opacity" }); if (prevTransform130) el.style.transform = prevTransform130; } });
    return true;
  }
  function celebrate(el) {
    if (!el || !ok()) return false;
    const tl = window.gsap.timeline({ defaults: { overwrite: "auto" } });
    tl.fromTo(el, { scale: 0.8, y: 18, opacity: 0 },
        { scale: 1.04, y: 0, opacity: 1, duration: 0.32, ease: "back.out(2)" })
      .to(el, { scale: 1, duration: 0.18, ease: "sine.out",
        onComplete: () => window.gsap.set(el, { clearProps: "transform,opacity" }) });
    return true;
  }
  window.AenoFX121 = { pop, celebrate, hasGsap: () => typeof window.gsap !== "undefined" };
  // 登入卡入場：卡通 overshoot，唔遮掣、唔改版面
  requestAnimationFrame(() => celebrate(document.querySelector(".login-card")));
})();
