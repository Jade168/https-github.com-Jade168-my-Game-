# v52 雪凛載入修復
根因：Three.js/three-vrm 全靠 jsdelivr CDN，雲電腦實測 CDN 連接失敗，遊戲卡啟動；雪凛 16 份 base64 共 8.6MB，失敗靜默退全白 GLB 機械人。
修：vendor 本地化 three 0.158 + three-vrm 2.0.6 + 需要 addons（約1MB）；雪凛16分檔同源並行載入顯示百分比、重試；後備 GLB 改深紅/深藍彩色唔再全白；SW 快取升版、失敗回應唔入快取防毒化。
驗證：雲電腦 Chromium 直屏 390x844 實玩，登入後 __aenoPlayerKind=xuelin-vrm、表情14個、pageerror 0（軟件渲染解析較慢，真機 GPU 較快）。
