# v83 Bob模型批量入遊戲（基線 v82 2759e3e，還原點 2759e3e）

Peter批准處理倉庫clone，Bob十款模型一次過入，唔分段推。唔取代雪凛，唔改玩法/經濟/存檔/AENO比例。

## 簡化管線（tools/simplify_bob83.py，離線）
剝燈光/相機/transmission/clearcoat/sheen等擴展，材質（含發光窗/招牌）烘vertex color，
每款合併1個mesh=1 draw call，共用一隻MeshLambertMaterial(vertexColors)，
網格聚類decimate（格+顏色+法線鍵，植物去法線鍵保形狀），法線/顏色/權重定點量化。
GLB二進制入唔到倉（connector只收UTF-8），跟雪凛做法轉b64文字檔
assets/models/bob83/*.glb.b64，總量約1.17MB，懶載入唔入sw precache
（sw只加models83.js入程式碼清單，b64行runtime cache-first），
等雪凛主角載完先開始下載，唔搶頻寬。?models=off全關用返舊外觀，
載入失敗/未載完自動fallback舊程序外觀，載完先換上。

| 模型 | 原面數 | 簡化後 | 用途 |
|---|---:|---:|---|
| cottage小屋 | 7,640 | 2,824 | 低層房屋（高樓保留向高發展）+裝飾屋instanced×4 |
| warehouse倉庫 | 7,176 | 2,833 | 倉庫建築 |
| lab_workshop研究所 | 8,892 | 2,900 | 研究所建築 |
| pine_tree雪松 | 7,094 | 1,092 | 裝飾instanced + 射擊場52棵instanced |
| shrub灌木 | 5,394 | 974 | 裝飾instanced |
| crop_wheat小麥 | 12,182 | 1,339 | 農田instanced |
| crop_pumpkin南瓜 | 9,672 | 1,266 | 農田instanced |
| wolf狼（骨骼idle/walk/run） | 14,032 | 2,533 | 射擊獸（角色tint+配件分工種）+狼助手 |
| fox狐（骨骼idle/walk/run） | 12,182 | 3,056 | 狐助手 |
| worker工人（骨骼idle/walk/work） | 12,898 | 3,773 | 工人（行walk、做嘢work鎚擊、工種色腳圈） |

## 替換位
- js/models83.js（新）：載入層，靜態/骨骼/instanced三種實例，
  雙WebGL context唔共用THREE物件（射擊場ctx:"arena"自己一份幾何快取+材質）。
- core34.js makeBuildingMesh/rebuildPlaced：小屋/倉庫/研究所Bob建築，
  農田小麥+南瓜全場各一個InstancedMesh；makeWorkerFig60工人骨骼；
  buildAnimal78射擊狼骨骼（配件/血條/亮圈照舊）；射擊雪松instanced。
- world3d.js decorateIsland：裝飾屋/雪松/灌木instanced，種子RNG順序保留
  （照食返舊RNG次數，佈置唔移位）；main.js模型載完rebuildIsland換上。
- pet3d.js：狼助手用真Bob狼、狐助手用Bob狐，失敗退回舊fox.glb路。

## Peter試玩v82五項一齊修
1. 建築標籤/前景工人遮雪凛：標籤改depthTest真深度+縮細，
   標籤喺鏡頭同雪凛之間/貼近雪凛自動收起（updateLabels68）；
   工人企喺鏡頭同雪凛之間暫時隱藏，走開即刻返嚟。
2. 獸頂迷宮牆唔繞路：BFS flow-field（主角格向外距離場，0.5秒更新全獸共用，
   8方向唔斜穿牆角），視線俾牆擋就跟距離場繞牆；防停滯切線推。
   獸潮係2D上牆射擊冇迷宮，唔受影響。
3. 總控未領獎勵[object Object]：pendingClaims73()回傳物件，改顯示.n份+項目名。
4. 結算0.0015顯示0.002：HUD本局約改4位小數（0.0015/0.0090），
   結算今日數改4位；AENO率唔改（普通0.0015/精英0.015/獸王0.075）。
5. 手機睇唔到版本號：buildTag手機唔再display:none，細字v83常駐頂欄。

## 驗收（Playwright直屏390x844，本地server，?test=1，種子存檔6座建築）
- 載入pageerror 0、console error 0，buildTag v83手機可見。
- 十款模型全部ready、0 failed；主場景bob節點：裝飾小屋inst×4、雪松inst×11、
  灌木inst×12、工人×5、建築小屋×2/倉庫/研究所、小麥inst×4、南瓜inst×2、狼助手。
- 射擊場實玩：狼骨骼全場（wolf83=場上獸數）、擊倒1 HUD顯示0.0015、
  擊倒6顯示0.0090（比例唔變）；獸跟flow-field繞牆埋身，唔再頂牆停滯。
- ?models=off：0個bob節點，舊外觀照行，射擊照打。
- FPS/draw：swiftshader軟件渲染唔代表真機；射擊場draw call約81-110
  （舊外觀約121-132），三角面約70-90k（雪松instanced 52×1,092為主）。
- AENO總量/四路/上限冇改；真AENO仍0。
