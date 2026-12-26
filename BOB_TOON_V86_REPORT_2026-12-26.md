# v86 Bob十款源頭控面+卡通化（基線 v85 4492c1c，還原點 4492c1c）

Peter糾正：一次批量跟好原意就得，唔逐件來回。十款一次做齊，唔取代雪凛，
唔改玩法/經濟/存檔/AENO比例，建築唔放大，工人保持v85比例（屋高約三分一）。

## 1. 源頭控面（唔靠事後聚類壓）
查過：v83十款.pipe冇subsurf；面數主因係remesh voxel、sphere/torus/tube嘅
segs/rings、重複件數（瓦片/麥粒/漿果）。v86腳本源頭降呢三樣：
segs/rings約打五五折再八折、狼狐工人remesh voxel放大2.2-2.6倍+loft環22→12、
瓦片加大減排、麥粒部件刪除（穗加大代替）、漿果/花減數、松樹7層7枝→5層5枝。
十款.pipe入倉 assets/models/bob83/scripts/（可重生成）。
離線工具 tools/simplify_bob83.py 只做合併1mesh/烘vertex color/剝燈光擴展/
生成box投影UV；decimate只作輕微保底壓到預算，壓幅逐款講明：

| 模型 | v83源頭 | v86源頭 | 保底壓幅 | 最終 | 預算 |
|---|---:|---:|---:|---:|---:|
| cottage小屋 | 7,640 | 3,668 | 22% | 2,852 | ≤2.9k |
| warehouse倉庫 | 7,176 | 3,694 | 23% | 2,862 | ≤2.9k |
| lab研究所 | 8,892 | 3,972 | 27% | 2,882 | ≤2.9k |
| pine雪松 | 7,094 | 1,428 | 8% | 1,312 | ≤1.3k |
| shrub灌木 | 5,394 | 1,212 | 0% | 1,212 | ≤1.3k |
| wheat小麥 | 12,182 | 1,552 | 15% | 1,316 | ≤1.3k |
| pumpkin南瓜 | 9,672 | 1,578 | 18% | 1,292 | ≤1.3k |
| wolf狼 | 14,032 | 2,642 | 7% | 2,468 | ~2.5k |
| fox狐 | 12,182 | 2,480 | 0% | 2,480 | ~3k |
| worker工人 | 12,898 | 3,192 | 0% | 3,192 | ≤3.8k |

源頭總面數 98,162→25,418（-74%）；v83事後壓幅62-67%，v86保底0-27%。
有機物（狼狐工人樹）風格化簡單造型，骨骼clip保留（狼狐idle/walk/run、工人idle/walk/work）。

## 2. UV+貼圖+卡通（js/models83.js）
MeshLambertMaterial→MeshToonMaterial+全場共用TOON_RAMP（js/toon.js，
同雪凛場景同一條ramp，冷色光統一，唔另開4階）+手繪程序貼圖
（canvas定種子紙紋筆觸，乘vertex color）；box投影UV離線生成入GLB（TEXCOORD_0）。
外框：BackSide深啡+頂點法線外擴shader；靜態/instanced/骨骼全部有，
骨骼外框共用同一副骨骼跟動畫郁。唯一例外：射擊場52棵雪松instanced唔加外框
（嗰度三角面會翻倍），Toon+貼圖分層。角色tint/受傷flash照舊（Toon有color/emissive）。
sw.js cache名升aeno-v3-86-bob-toon（b64 cache-first換新），版本號v86。

## 3. 驗收（Playwright直屏390x844本地serve，?test=1種子存檔）
- 載入pageerror 0、console error 0、buildTag v86手機可見、十款ready 0 failed、主角ready。
- 主場景外框節點15、Toon vertexColors mesh 16、工人5（比例不變）。
- 射擊場實玩：擊倒4、HUD本局0.0060=4×0.0015（AENO比例唔變，總控四路上限/總量照舊）；
  狼骨骼全場（wolf83=場上獸數）；drawCalls 87-104（v85約110），
  tris約160-199k含外框層（射擊松樹已跳外框）；雲電腦swiftshader，FPS唔係手機實測，唔冒認。
- 改前改後對比圖：本地 bob-v86/compare/before-after-v86.png（小屋/狼/雪松，
  舊狼俾聚類壓到變形，新版源頭低面+Toon外框完整企理）。
