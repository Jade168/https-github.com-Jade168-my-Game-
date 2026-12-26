# Bob 一屋一狼離線試驗（v81 之後，唔入遊戲）

Peter 指示：Bob 後台離線生成一屋一狼，量度檔案/面數/FPS，過關先批量建築動物，唔塞入遊戲、唔取代主角雪凛。

- REPORT.md：量度報告
- scripts/：Bob 原始 script（house.pipe / wolf.pipe）
- house.glb.b64 / wolf.glb.b64：GLB 以 base64 文字存放（推倉工具只收 UTF-8），解碼：base64 -d house.glb.b64 > house.glb
- logs/：量度原始數據

遠端基線：v81 commit 55964cf。遊戲主程式冇改。
