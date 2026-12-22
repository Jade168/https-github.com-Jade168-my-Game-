# AENO anime-fx 本地測試 2026-12-22
分支 feature/anime-fx，唔推 main，唔推倉庫。
已做：js/postfx.js（Bloom/深度描邊/景深/分級/暗角/顆粒，四檔 off/low/mid/high，失敗退回）、js/cinematic.js（黑邊、三事件鏡頭、微呼吸）、main.js/game.js 整合（levelUp 事件）。
驗證：node --check 四檔全過；本地 server index/main/style 200；CDN three r158 同 addons/VRM 200。
未驗：?fx 四檔截圖、FPS、console 錯誤、事件鏡頭實跑。卡位：headless Chromium 被平台政策擋（Hatch WebGL domain policy required），Playwright 未裝。需平台 live browser 開本地頁或批准裝 Playwright 先做到真實測。
驗收清單：A1-A3/B1-B2/C1-C3/D1/E1-E2 全部待實測，唔當通過。
修復 low feedback loop：low檔 edge/dof 關但 FXPass 仍綁真 depthTexture，samples=0 時深度貼圖掛 framebuffer 又殘留綁定，Bloom 寫入 readBuffer 觸發 GL_INVALID_OPERATION feedback loop。改綁 1x1 dummy 深度、shader 只喺 edge/dof 開先計 dC。Playwright（雲電腦 SwiftShader）重測：修前 low 多次 feedback 警告；修後 low/mid 均零 feedback、零 pageerror（剩 ReadPixels stall 係截圖軟件渲染假象）。未推 main、未推倉庫。
