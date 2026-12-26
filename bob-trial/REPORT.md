# 任務C：Bob 離線試驗報告

日期：2026-12-26（雲電腦 Linux x86_64）
範圍：只做離線試驗。冇塞入遊戲、冇取代主角雪凛、冇改遊戲主程式、冇 push 任何倉庫。

## 結論

Bob 成功下載、安裝（單一 binary，唔使依賴）同運行，成功生成一間屋同一隻狼嘅 GLB，兩個模型全部部件 watertight、零警告。屋好輕（632 三角面）；狼 5,502 三角面，單隻入 WebGL 毫無壓力，但如果大量複製，瓶頸會係 draw call 同材質數量，唔係三角面。狼係靜態模型（冇骨骼、冇動畫），屋係實心牆（冇可入室內）。

## Bob 本身

- 來源：https://github.com/Bndrwe/bob （MIT，README 標示；repo 頁面 License: MIT License）
- 下載方式：GitHub releases latest 嘅 `bob-linux-x86_64` + `SHA256SUMS`，手動下載，冇用 curl|sh installer
- 版本：`bob 1.3.1`
- binary 大小：1,273,785 bytes（約 1.3 MB）；SHA256 `194acbf78ad2765b30da6ff67eefb4c1f3aa0c3e109a03acf673591685595896`，同官方 SHA256SUMS 核對 OK
- 位置：`bin/bob`（同 `bin/bob-linux-x86_64` 係同一檔案副本）
- 語言：`bob spec` 一頁睇晒核心；script 係 `.pipe` 文字檔，Z-up、米、角度制

## 生成物

| 檔案 | 大小 | 內容 |
|---|---|---|
| `out/house.glb` | 38,236 B（37.3 KiB） | 屋，16 個命名部件 |
| `out/house.png` | 82,125 B | Bob `--fast` 預覽圖（非光線追蹤） |
| `out/wolf.glb` | 125,232 B（122.3 KiB） | 狼，13 個命名部件 |
| `out/wolf.png` | 55,608 B | Bob `--fast` 預覽圖 |
| `scripts/house.pipe` / `scripts/wolf.pipe` | 2.5 KB / 3.0 KB | Bob 原始 script，可重跑 |
| `logs/*-eval.json`、`logs/*-inspect.json` | — | Bob 檢查輸出 |
| `logs/measurements.json`、`measure.py` | — | 獨立 GLB 解析量度同工具 |

重跑指令（喺本目錄）：
`./bin/bob eval --json --full --scene --out out/house.glb --render out/house.png --fast scripts/house.pipe`（狼同理）

## 量度數字

量度方法：(1) Bob 自己 `--json --full` 檢查 + `bob inspect --json` 對 GLB 再驗；(2) 用 `measure.py` 獨立解析 GLB（glTF JSON chunk + accessor 計數），唔靠 Bob 自報；(3) 載入時間用 Python 重複讀檔+解析 200 次取中位數；(4) 生成時間重複跑 10 次取中位數。FPS 冇做 GPU 實測（今次離線試驗冇起 three.js/GPU bench），用三角面+draw call 估算，方法寫明喺下面。

### 屋 house.glb
- GLB 三角面 632、POSITION 頂點 906（GLB 因法線/UV 分裂頂點，比 Bob 內部頂點 370 多，正常）
- Bob 內部：320 faces / 638 tris、16 部件、11 材質、16 primitives（≈16 draw calls）、18 nodes
- 尺寸（GLB Y-up）：闊 5.5 m、高 4.85 m、深 4.72 m（含屋簷同門前梯級；牆身 4.8×3.6 m、牆高 2.6 m）
- Watertight：16/16 部件全部 WT=ok；boundary edges 0、non-manifold edges 0、genus 合計 0、警告 []
- Components 合計 27：因為窗、窗框十字、梯級等用 `join()`/多位置複製合併成一個部件入面多個獨立閉合件，逐件都係閉合，唔係破洞
- 生成時間：只出 GLB 中位數 7.4 ms（10 次，含 process 啟動）；連 `--fast` PNG 約 567 ms
- 解析載入：中位數 0.31 ms、p95 0.44 ms（200 次；唔含 GPU 上載，冇貼圖所以冇解碼成本）
- SHA256 `4361bbbd0de2c0e00d1c5a39642c4626fa3a817e910f238530c0733560041bf7`

### 狼 wolf.glb
- GLB 三角面 5,502、POSITION 頂點 3,274（Bob 內部頂點 2,795）
- Bob 內部：2,897 faces / 5,502 tris、13 部件、13 材質、13 primitives（≈13 draw calls）、15 nodes
- 尺寸（GLB Y-up，面向 +X）：長 1.78 m（鼻至尾）、高 1.01 m（至耳尖）、闊 0.46 m；腳掌底離地約 0.009 m，入遊戲要貼地修正約 1 cm
- Watertight：13/13 部件全部 WT=ok；boundary edges 0、non-manifold edges 0、genus 合計 0、警告 []
- Components 合計 22：耳、眼、腿、掌係多件合併部件，逐件閉合
- 動畫 0、骨骼（skins）0、貼圖 0
- 生成時間：只出 GLB 中位數 11.9 ms（10 次）；連 `--fast` PNG 約 340 ms
- 解析載入：中位數 0.47 ms、p95 0.69 ms（200 次）
- SHA256 `187d9216a30c6a9da6d1b50b0fc5e410dca599a21c64b57985b4c3d9c12373c8`

### FPS 估算（估算，唔係實測）
- 單間屋（632 tris / 16 draw calls）+ 單隻狼（5,502 tris / 13 draw calls）合計約 6.1k tris、29 draw calls：對任何現代 WebGL 裝置都係零頭，預期輕鬆 60 FPS，前提係 shader 簡單
- 複製場景先見瓶頸：50 隻狼 = 275,100 tris 但 650 draw calls；100 間屋 = 63,200 tris 但 1,600 draw calls。三角面唔多，draw call 同材質切換先係上限；大量用要合併材質/部件或者 instancing
- 注意 GLB 帶擴展：屋有 `KHR_materials_transmission`（玻璃）、`KHR_materials_ior`、`KHR_lights_punctual`；狼有 `KHR_materials_sheen`、`KHR_materials_clearcoat`、`KHR_lights_punctual`。three.js 對 transmission 要額外 render target，成本遠高過模型本身；入遊戲前應簡化材質、移除內置燈光節點，唔好原封不動塞入去

## 質素觀察（睇預覽圖）
- 屋：外觀完整，門、窗十字框、煙囪、梯級、屋脊齊全，比例正常。牆身係實心盒切出門窗凹位再塞門板/玻璃，冇室內空間，玩家入唔到屋入面；要做可入建築要另寫空心牆版本
- 狼：剪影一眼認得出係狼（尖耳、長吻、垂尾白尾尖、四腿）。部件係相交拼接（身體三球有做 boolean union，頸/頭/腿/尾係獨立部件相交），頸同頭交界見到接縫線；冇毛髮（Bob `fur()` 只入渲染圖，唔入 GLB）、冇骨骼冇動畫，行走要另外做 rig/動畫或者用 Bob 嘅 rig 功能再試
- 兩個模型都係純色材質、冇貼圖，風格係低多邊形卡通，同現有遊戲風格夾唔夾要另外判斷

## 卡點/限制
- 下載同運行冇卡點，一次成功；AVX2 版 binary 喺呢部雲電腦行到，唔使 noavx 版
- 試驗途中修正過兩個自己 script 嘅錯（屋頂斜向符號反轉、狼腳掌 scale 連位置一齊縮放走位），Bob 嘅 watertight 檢查冇報呢啲視覺錯，要靠預覽圖人眼睇——即係 Bob 檢查保證幾何閉合，唔保證擺位啱
- sphere 細分要用 `segs=`+`rings=` 一齊降，淨降 segs 面數降唔落（眼/鼻初版每粒 352 tris，降到 12/8 後大幅減少）
