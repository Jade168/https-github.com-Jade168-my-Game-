# v31 四季星球 P0+P1（2026-12-22）

- P0 地基：`js/seasons.js` 四季定義（天／地平線／地面／遠景／樹種比例／花草量／粒子）；`data.js` 20 星球逐個固定 `season`，冬→春→夏→秋循環；星球列顯示季節 emoji。
- P1 驗證：第一星英國星球＝冬天（雪地、雪屋頂、冰柱、雪松、雪花粒子、雪堆）；第二星日本星球＝春天（櫻花樹為主、花田、花瓣粒子）。
- 夏／秋已有色板、樹色、粒子地基，未做專屬建築裝飾，後續逐季加深。
- 主角：Mazat 原創「雪凛」壓縮版 VRM 1.0（6.1MB、38,982 面、happy/blink 正常）以 base64 文字 `assets/models/xuelin.vrm.b64.00`–`.15` 十六份 入倉（GitHub connector 只推 UTF-8），載入時解碼，失敗退回舊 `player.vrm`；舊主角備份喺後台 `backups/2026-12-22-vrm/` 同 `backups/2026-12-22-v31-prepush/`。
- Mazat 授權依據：官方 README 寫明自製角色可用於個人及商業項目包括遊戲，唔收版稅、唔使署名；VRM meta 無商用欄，推版前已記錄此依據。
- 只改畫面／主角模型，唔改玩法、經濟、存檔格式、解鎖。
- 手機對照：`?season=winter&fx=low`、`?season=spring&fx=low`（臨時覆蓋，唔改存檔）。
- 還原：推版前遠端 main 備份分支 `v30-pre-seasons`；或 revert 本 commit。
