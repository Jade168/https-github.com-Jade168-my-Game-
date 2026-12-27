# v93 城防邏輯層（交叉審核後最小批）2026-12-26
基線遠端 v92 86e77d6，還原點同。A/B/C三審+挑剔王再審：全包唔准推，修訂後有條件可推。
更正統一：schema以碼CURRENT=2為真相（舊方案schema3作廢）；4顯示=4數據（4顯示/8數據已殺）；城頭環走/BYOK實呼叫/版圖chunk/海空科技延後。
## 檔案白名單
新增死碼（flag全關，live index/main/core34/sw零改動，零import）：js/defense/{economy,commander,waves,expedition,minigame}.js、tests/defense.test.mjs、本報告。
修改地基（全回歸）：js/foundation/genome.js（decoder freeze/delta驗證/親本驗證）、js/foundation/sim.js（NaN/id型別/重複驗證，冷卻11tick語意文件化向量不變）。
## 數字表
每日材料共用上限120、助手普通礦20、入場糧10、最低進度30%先保留70%、鑲嵌費15拆10、乘算封頂1.35、克制1.15/0.9、CP上限6（deploy/repair2 gate/focus/retreat1 trap3）、單槽鑲嵌power100→1.25倍。
## 持久化（講明）
純邏輯唔存檔；呼叫方將ecoState存入存檔additive欄defenseEco，reload傳返先防重放。flags唔入存檔。未接主迴圈前唔冒認已防刷。
## BYOK規格（延後，唔出輸入欄）
逐供應商核實CORS/條款先准；只寫死官方HTTPS origin禁自訂endpoint/代理；金鑰遮掩只防偷睇、localStorage明文風險披露、預設只記憶體、一鍵清除、模型白名單+token/呼叫上限、唔入榜無獨佔獎勵。
## 驗收
node --test foundation+defense 14/14 pass：數字assert、reload重放、改鐘回撥、即入即退、30日刷上限、驗證器CP原子、波次確定性、小遊戲重刷、decoder freeze/delta/sim驗證、舊向量不變。
唔改AENO上限，真AENO0，材料永不兌換AENO。下一批Stage0 ?test=1影子啟用要改index/sw同步另審。
