# v33 主角唔見修復（2026-12-22）

Peter 手機更新 v32 後主角唔見。查證：v32 本身冇改主角載入（只改天空光照/地形/花田）；問題喺 v31 雪凛載入路徑喺舊手機爆發：
1. Service Worker install 預載 16 份雪凛 base64 分檔＋player.glb＋fox.glb 約 11MB，同主角載入搶頻寬。
2. 分檔 fetch 無逾時無重試，一份 hang 住主角永遠唔出（只剩寵物）。
3. 雪凛失敗退回 10.8MB player.vrm，比雪凛更大更慢。

修復：
- sw.js：大檔移出 precache，runtime cache-first 用過先存；cache 升 aeno-v3-33。
- js/player3d.js：分檔 fetch 20 秒逾時＋最多 3 次重試（重試加 cache-bust）；失敗直接 throw 退 GLB 後備，主角一定出到。
- js/main.js：主角載入期間畫面顯示「主角載入中…」，window.__aenoPlayerState 診斷。
- index.html buildTag v33-player-fix。
只改載入/快取，唔改玩法/經濟/存檔/畫面內容。還原：revert 本 commit 或返 v32 commit 594f1a84。
