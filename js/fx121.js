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
  // v159 小遊戲特效分檔：唔經 composer（真機全黑P0），只用光暈/粒子/暗角；off/low/high，預設low
  const FX_TIERS159 = ["off", "low", "high"];
  function fxTier159() {
    try {
      const q = new URLSearchParams(location.search).get("minifx");
      if (FX_TIERS159.includes(q)) return q;
      const saved = localStorage.getItem("aeno.minifx");
      if (FX_TIERS159.includes(saved)) return saved;
    } catch (e) {}
    return "low";
  }
  let hurtEl159 = null, hurtTimer159 = 0;
  window.AenoMiniFX = {
    tier: fxTier159,
    label: () => ({ off: "關", low: "低", high: "高" })[fxTier159()],
    cycle() {
      const next = FX_TIERS159[(FX_TIERS159.indexOf(fxTier159()) + 1) % FX_TIERS159.length];
      try { localStorage.setItem("aeno.minifx", next); } catch (e) {}
      return next;
    },
    particleCount: (n) => fxTier159() === "off" ? 0 : fxTier159() === "high" ? Math.ceil(n * 1.6) : Math.ceil(n * 0.85), // v160特技加大
    successFlash() {
      if (fxTier159() === "off" || reduced()) return;
      let el = document.getElementById("miniFxSuccess159");
      if (!el) { el = document.createElement("div"); el.id = "miniFxSuccess159";
        el.style.cssText = "position:fixed;inset:0;z-index:90;pointer-events:none;opacity:0;transition:opacity .15s;background:radial-gradient(ellipse at 50% 45%,rgba(255,220,120,.42) 0%,transparent 52%,rgba(255,180,60,.68) 100%)";
        document.body.appendChild(el); }
      el.style.opacity = "1"; setTimeout(() => { el.style.opacity = "0"; }, 380);
    },
    hurtFlash() {
      const tier = fxTier159();
      if (tier === "off" || reduced()) return;
      if (!hurtEl159) {
        hurtEl159 = document.createElement("div");
        hurtEl159.id = "miniFxHurt159";
        hurtEl159.style.cssText = "position:fixed;inset:0;z-index:90;pointer-events:none;opacity:0;transition:opacity .12s;background:radial-gradient(ellipse at 50% 45%,transparent 44%,rgba(200,20,40,.72) 100%)";
        document.body.appendChild(hurtEl159);
      }
      hurtEl159.style.opacity = tier === "high" ? "1" : ".65";
      clearTimeout(hurtTimer159);
      hurtTimer159 = setTimeout(() => { if (hurtEl159) hurtEl159.style.opacity = "0"; }, 180);
    }
  };
  // 登入卡入場：卡通 overshoot，唔遮掣、唔改版面
  requestAnimationFrame(() => celebrate(document.querySelector(".login-card")));
})();
