// sw.js — AENO V3 離線快取
// 策略（v7 起修正）：程式碼/頁面用 network-first，永遠攞最新版（有網就唔會食舊版）；
// 大模型檔（.glb/.vrm）同圖片先用 cache-first（大檔唔使次次重下載）。
// 舊版 cache-first 曾經令玩家長期停留喺舊版本（公仔/掣/動物更新睇唔到），所以改咗。
const CACHE = "aeno-v3-31";
const ASSETS = [
  "./", "./index.html", "./style.css",
  "./manifest.json", "./planets.json",
  "./js/main.js", "./js/data.js", "./js/state.js",
  "./js/ui.js", "./js/game.js", "./js/world3d.js", "./js/characters3d.js",
  "./js/player3d.js", "./assets/models/player.glb", "./assets/models/xuelin.vrm.b64.00","./assets/models/xuelin.vrm.b64.01","./assets/models/xuelin.vrm.b64.02","./assets/models/xuelin.vrm.b64.03","./assets/models/xuelin.vrm.b64.04","./assets/models/xuelin.vrm.b64.05","./assets/models/xuelin.vrm.b64.06","./assets/models/xuelin.vrm.b64.07","./assets/models/xuelin.vrm.b64.08","./assets/models/xuelin.vrm.b64.09","./assets/models/xuelin.vrm.b64.10","./assets/models/xuelin.vrm.b64.11","./assets/models/xuelin.vrm.b64.12","./assets/models/xuelin.vrm.b64.13","./assets/models/xuelin.vrm.b64.14","./assets/models/xuelin.vrm.b64.15", "./assets/models/fox.glb", "./js/pet3d.js", "./js/toon.js", "./js/paint.js", "./js/terrain.js", "./js/clouds.js", "./js/seasons.js"
];
const BIG_FILE = /(\.(glb|vrm|png|jpe?g|webp|mp3|ogg|wav)|\.b64\.\d+)(\?|$)/i;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.map(k => k !== CACHE ? caches.delete(k) : null)))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = e.request.url;
  if (BIG_FILE.test(url)) {
    // 大檔：cache-first
    e.respondWith(
      caches.match(e.request).then(r => r || fetch(e.request).then(resp => {
        const copy = resp.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return resp;
      }))
    );
  } else {
    // 程式碼/頁面/資料：network-first，冇網先用快取
    e.respondWith(
      fetch(e.request).then(resp => {
        const copy = resp.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return resp;
      }).catch(() => caches.match(e.request).then(r => r || caches.match("./index.html")))
    );
  }
});
