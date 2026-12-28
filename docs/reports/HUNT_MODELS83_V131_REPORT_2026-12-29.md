# v131 狩獵用返主城 Bob 模型（2026-12-29）

基線 v130 `ed24c77`。轉發檢查基於 v111：其中「wild.js 未接線、無 outlined、無劇情」
已在 v112–v130 落實，唔重做；真正未做係狩獵場未用主城 `models83.js` 現成資產。

## 討論（六條＋三專家，總指揮拍板）

- 手遊動漫設計專家：而家係「3D 幾何加描邊」，欠統一美術指導；長遠繪本 2.5D／微縮模型。
- 專抓缺點專家：wild 係獨立 WebGL context，兩處 dispose 無條件全殺，
  會誤殺 `shared83` 共用幾何／材質；唔修守衛唔准入模型。
- Three.js 結構專家：方向 A 最小侵入 hybrid——陸獸換 wolf/fox、樹換 pine/shrub
  instanced、海獸飛禽保留程序獸，fallback 天然保留。
- 反駁自己：真狼同程序海獸並排落差可能更顯假；5 隻骨骼獸低階手機 FPS 未量。
- Quaternius 2026-08-28 起唔再係 CC0，GLB 原檔絕對唔入公開倉，本版零新資產。
  Kenney 授權未核實，唔假設可用，唔下載。

## 改咗乜

1. `live94.js` import `models83.js`。陸獸（城外 adv＋狩獵 wild 兩處）先試
   `makeSkinned83`：forest/mountain/snow/volcano 用 wolf，其餘 fox；
   wild 用 `{ctx:"wild"}` 自己幾何＋每隻材質地形 tint，adv 主場景共用材質唔 tint。
   未載完／失敗／`?models=off` 回 null 即行返程序獸，唔黑屏唔卡死。
2. 海獸／飛禽冇現成模型，保留程序獸＋名牌，唔染色扮、唔下載新資產。
3. Dispose 守衛 `dispose131`：跳過 `shared83` 幾何／材質同共用 OUTLINE112，
   InstancedMesh 釋放 instance buffer，ctl 停 mixer。wild 退出／殺獸／adv 清獸全用。
4. Mixer 逐幀 update：wild loop 遊走 walk、守護獸章／戰鬥 run、企定 idle；
   adv 專屬 rAF，清除時 cancel。模型獸唔再上下浮動，腳貼地。
5. 狩獵遠景樹改 pine instanced（grass/sea 一半 shrub），保留種子 rnd 抽取次序，
   岩石／採集點位置唔移位；desert 仙人掌、volcano 枯樹保留程序版。
6. 城外森林地標改 pine＋shrub instanced；模型未載完先出葉團貼片，
   `whenModels83` 載完自動換上，唔再一次過定型。

唔改：AENO 率／上限／配額（真 AENO 仍 0）、劇情、補給 100、四卡揀目的地、
返程停戰、功能表常駐、面板拖拉、舊存檔。

## 驗證

- 全套測試 135 項全過（新增 v131 8 項）。
- 手撳試玩結果見推版報告；手機真機 FPS／手感 headless 量唔準，未驗唔冒認。
