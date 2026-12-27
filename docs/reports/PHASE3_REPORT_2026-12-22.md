# Phase 3 真動漫畫面（2026-12-22，本地未推，等 Peter 批准推 main）

## 改咗乜（只畫面，4 檔：index.html 版本、sw.js 快取、js/paint.js、js/world3d.js；玩法／經濟／存檔冇掂）
- 葉團貼片 leaf card：canvas 512 鋸齒透明輪廓，亮部／暗部形狀＋深色輪廓線＋內部葉簇墨弧全部畫入貼圖，唔受打光影響。每棵樹 9 簇（底深 3＋中 4＋頂高光 2），每簇兩張交叉平面；松樹四層寬扁貼片；櫻花粉版＋垂簇；灌木三簇。全部 InstancedMesh（每種色一個 draw call）。
- 屋貼圖墨線：牆身板縫墨線加粗深紫啡＋直向錯縫墨線＋底部藍紫柔暗帶；屋頂瓦線墨線＋瓦片半圓墨弧＋藍紫簷影。平塗色塊。
- 草叢貼片：墨線輪廓草葉貼圖交叉兩張 instanced 300 叢，取代小圓錐。
- 遠景：灰三角形圓錐換 3 層森林／山丘剪影環帶（canvas 鋸齒樹線，r54 深綠／r68 藍／r86 淡藍紫，大氣透視，fog 關閉免沖走）。
- 陰影藍紫：半球光改藍紫天光 #d9ddff＋紫灰地光 #77648c、強度 1.1→1.5，太陽 4.0→3.4，rim 改藍。陰影唔再近乎黑色（地面影仍偏深綠，屬部分改善）。
- 版本 v30-phase3，快取 aeno-v3-30。全部 canvas 程式生成，零外部素材、零授權問題。

## 實測（Playwright 雲電腦，本地鏡像 three@0.158.0，412×915，?fx=low／mid）
- 入場正常，零 pageerror；console 只有測試環境問題（VRM 模組本地鏡像缺檔改 GLB 後備、sw 404、SwiftShader ReadPixels 警告），唔係 Phase 3 問題。
- 後台睇圖：葉團係乾淨平塗色塊＋墨線輪廓（綠／櫻花粉都讀得出），唔再係果凍橢圓球；草叢貼片有墨線；遠景藍色剪影層次喺地平線讀得出（中途捉到並修好剪影上下反轉變冰柱、草叢過大過暗、遠景俾霧沖走）。
- Draw call（WebGL draw* 計數，含陰影 pass，同場景同鏡頭）：Phase 2 每幀 ~871 → Phase 3 ~563，減約 35%。
- 截圖：fx-test-shots/phase2before-low.png（改前）、phase3-low.png、phase3-mid.png、phase3-wide.png（改後）。
- 雲電腦 SwiftShader 無 GPU，FPS 唔代表手機；手機幀率要推咗之後 Peter 實測 ?fx=low／mid。

## 狀態
本地 commit，未推 main、未推倉庫。Peter 批准先推；唔行還原 Phase 2（本地 8f5c43c／遠端 main 現行版）。
