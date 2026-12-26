# v87 地面天空外框主角批量（2026-12-26）

還原點：v86 `a06ec9f`。唔取代雪凛，唔改玩法、經濟、存檔、AENO 率，建築唔放大，工人保持 v85 比例。

## 改動
- 地面：手繪 canvas 貼圖乘頂點色（藍紫雪影、積雪厚薄、路徑、腳印、筆觸碎點）；冬天雪影頂點色偏藍紫，壓實雪路偏藍。
- 天空：冬天天空/地平線壓暗、曝光 0.74→0.70、天頂加深；天空 shader 加兩層遠山剪影＋雪帽，白髮唔再撞白天空。
- 格線：領土黑影格線只喺建造/放置模式顯示，平時只留黑影明暗（`__aenoGridMode87` normal/build）。
- 外框：Bob 靜態 0.006→0.014、instanced 0.008→0.016、骨骼 0.01→0.02；程式幾何外框 scale 加粗；postfx 深度描邊加寬。
- 主角：實測頭髮材質 outline=none、衫/皮膚 outlineWidth=0.0008。頭髮/衫/身體開 worldCoordinates 外框 0.007（面/眼唔加），頭髮另加 BackSide skinned 外框跟骨骼；alphaTest 材質強制 depthWrite；MToon 陰影階/邊緣光加強；待機呼吸、重心、手臂微擺加大；金圈收細。
- 清怪物件：DNA 浮動光球移除（變異色仍喺屋頂/面板）；水晶錐收細三支一簇、避開出生點；研究所/兵工廠光球收細。
- 構圖：主路石板 16 塊、圍欄柱/橫木、燈柱 4 支（暖光球＋地面光暈，唔加點光源，唔擺開場鏡頭前景）。

## 驗收（Playwright 直屏 390×844，本地 server，雲電腦軟件渲染）
- v86 對照同 v87 同鏡頭截圖：`~/workspace/game-dev/playtest-2026-12-26-v87/v86-before-main.png`、`v87-main.png`、`before-after-v87.png`。
- 載入 pageerror 0、console error 0；十款 Bob 模型齊；雪凛 VRM ready；頂欄 v87。
- 格線模式：平時 normal、開建造 build。
- 射擊場短測正常，HUD AENO 0.0015/擊倒（比例冇改）。
- FPS 係雲電腦軟件渲染，唔係手機實測，冇冒認；手機手感等 Peter 真機確認。
