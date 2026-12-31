// sw.js — AENO V3 離線快取
// 策略（v7 起修正）：程式碼/頁面用 network-first，永遠攞最新版（有網就唔會食舊版）；
// 大模型檔（.glb/.vrm）同圖片先用 cache-first（大檔唔使次次重下載）。
// v33：大檔唔入 precache——舊版 install 預載 16 份雪凛分檔＋GLB 約 11MB，
// 同主角載入搶頻寬，舊手機主角遲遲唔出；runtime cache-first 用過先存。
// 舊版 cache-first 曾經令玩家長期停留喺舊版本（公仔/掣/動物更新睇唔到），所以改咗。
const CACHE = "aeno-v3-151-hintsrc";
const SW_REV = "v156-20261231b";
const META_CACHE = "aeno-sw-meta";
const IS_PREVIEW_HOST = /(^localhost$|^127\.0\.0\.1$|\.run\.app$)/i.test(self.location.hostname || "");
const ASSETS = [
  "./", "./index.html", "./style.css",
  "./manifest.json", "./planets.json",
  "./vendor/three.module.min.js", "./vendor/three-vrm.module.min.js", "./vendor/gsap.min.js", "./js/fx121.js",
  "./js/main.js", "./js/env.js", "./js/data.js", "./js/state.js",
  "./js/ui.js", "./js/game.js", "./js/world3d.js", "./js/characters3d.js",
  "./js/player3d.js",  "./js/pet3d.js", "./js/models83.js", "./js/toon.js", "./js/paint.js", "./js/terrain.js", "./js/clouds.js", "./js/seasons.js", "./js/core34.js", "./js/defense/live94.js", "./js/world/wild.js", "./js/defense/adventure101.js", "./js/defense/shared98.js", "./js/defense/waves.js", "./js/defense/commander.js", "./js/defense/economy.js", "./js/defense/expedition.js", "./js/defense/minigame.js", "./js/foundation/genome.js", "./js/foundation/rng.js", "./js/workers.js", "./js/live2d.js", "./js/postfx.js", "./js/cinematic.js"
];
const BIG_FILE = /(\.(glb|vrm|png|jpe?g|webp|mp3|ogg|wav)|\.b64(\.\d+)?)(\?|$)/i;

self.addEventListener("install", e => {
  if (!IS_PREVIEW_HOST) {
    e.waitUntil(caches.open(CACHE)
      .then(c => Promise.allSettled(ASSETS.map(a =>
        fetch(new Request(a, { cache: "no-cache" })).then(r => (r.ok ? c.put(a, r) : null))
      )))
      .catch(() => {}));
  }
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    await Promise.all(ks.map(k => (k !== CACHE && k !== META_CACHE) ? caches.delete(k) : null));
    const mc = await caches.open(META_CACHE);
    const prev = await mc.match("./__sw_rev").then(r => (r ? r.text() : "")).catch(() => "");
    if (prev !== SW_REV) {
      await caches.delete(CACHE);
      await mc.put("./__sw_rev", new Response(SW_REV));
      if (!IS_PREVIEW_HOST) {
        const c = await caches.open(CACHE);
        await Promise.allSettled(ASSETS.map(a =>
          fetch(new Request(a, { cache: "no-cache" })).then(r => (r.ok ? c.put(a, r) : null))
        ));
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = e.request.url;
  if (BIG_FILE.test(url)) {
    e.respondWith(
      caches.match(e.request).then(r => r || fetch(e.request).then(resp => {
        if (resp.ok && resp.status === 200) { const copy = resp.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {}); }
        return resp;
      }))
    );
  } else {
    e.respondWith((async () => {
      const sameOrigin = url.startsWith(self.location.origin);
      const cached = await caches.match(e.request, { ignoreSearch: true }).catch(() => null);
      const network = fetch(sameOrigin ? new Request(url, { cache: "no-cache" }) : e.request).then(resp => {
        if (resp.ok && resp.status === 200) {
          const copy = resp.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        }
        return resp;
      });
      network.catch(() => {});
      if (!cached) {
        try { return await network; }
        catch { return (await caches.match("./index.html", { ignoreSearch: true })) || Response.error(); }
      }
      return Promise.race([
        network.then(resp => (resp.ok ? resp : cached)).catch(() => cached),
        new Promise(resolve => setTimeout(() => resolve(cached), 8000))
      ]);
    })());
  }
});
