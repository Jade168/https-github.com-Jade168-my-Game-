# 首批地基（死碼）報告 2026-12-26
基線遠端 main v91 5c22f96（推前核 head，變咗停低唔覆蓋）。還原點 v91 5c22f96。
方案：MASTER-PLAN-REVISED-2026-12-26（交叉審核有條件放行：死碼、flag 預設關、唔入主迴圈）。

## 新增（只加新檔，live 檔零改動）
- `js/foundation/flags.js` — 四個 flag 預設全 false，Object.freeze。
- `js/foundation/rng.js` — counter-based RNG hash(seed,stream,entity,tick)，rngVersion=1 凍結解讀；唔用 Math.random/Date，唔靠呼叫次序。
- `js/foundation/sim.js` — pure sim 固定 10Hz tick、整數座標/傷害、唔改輸入 state、唔 import DOM/THREE；ticksForElapsed 封頂防爆跑。
- `js/foundation/genome.js` — 統一 DNA 基因引擎：動物/植物/科技/建築/精石共用 128/256/1024 位 hex 位串（64 位拒絕），八分段（形態/元素/行為/生長/科技親和/代價/共鳴/隱性儲備），每域解碼器介面 registerDecoder，突變/分段重組 counter-RNG 可重放，delta 差異存儲往返無損，genomeVersion=1；power 統一 budget 封頂 100，代價段強制折扣取捨；解碼只出傾向，唔繞研發時間/資源成本，冇貨幣欄位唔出真 AENO。
- `js/foundation/save-validator.js` — validator（aeno_v3_save schema2 + core34 寬鬆形狀）+ migration dry-run：只讀傳入物件，唔掂 localStorage，唔真遷移；additive foundation 欄、schemaVersion 唔升、未知欄保留、冪等；未來版存檔拒絕降版。
- `tests/foundation.test.mjs` — 確定性向量 + 舊檔 roundtrip 證明。

## 冇做（按條件）
唔入主迴圈：index.html/main.js/core34.js/sw.js 零改動、零 import，buildTag 維持 v91，live 存檔零寫入。唔改 AENO 上限、真 AENO 0；唔出 BYOK 金鑰欄；唔真遷移。

## 驗收
`node --test tests/foundation.test.mjs` 6/6 pass：
- RNG 向量 rngU32(12345,"sim-dmg","wolf-1",0..3)=[1667339390,1008378951,847034058,3930628379]
- sim 100 tick 向量 a hp=7 / b hp=0，重放一致，輸入唔變
- 基因組向量 createGenome(777,"animal-1",256) hex 凍結；Monte Carlo 2000 基因組×五域 power 永不超 100
- 突變向量 flips=17；delta 往返無損
- 舊檔（schema2+未知欄）JSON roundtrip 無損；dry-run 原物件唔變、冪等、schema 唔升
- grep：foundation 冇 Math.random/Date/localStorage/DOM/fetch/金鑰（只有註解提及唔用）

## 下一批先准
啟用任何 flag / 入主迴圈 / 真遷移 / sw ASSETS 加地基檔，要另批交叉審核+驗收，唔准順手開。
