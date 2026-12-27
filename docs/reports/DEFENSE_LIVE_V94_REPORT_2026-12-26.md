# v94 城防遠征正式啟用 2026-12-26
Peter:唔使影子啟用,倉庫可還原,直接推上去睇bug。還原點 v93 fc8596d。
- js/defense/live94.js 入主迴圈:左下「城防·遠征」掣(登入後先顯示),面板含城防4方位預警/派守軍集火CP6/內置指揮官/開打結算、遠征山河雪林節點撤退結算、採集小遊戲、DNA精石256位異變/鑲嵌武器。
- flags 全開;buildTag v94;sw cache v94 同步新模組。
- 存檔 additive 獨立 key aeno_defense94,舊 S 存檔零改結構;材料共用每日上限120,唔改AENO上限,真AENO0,材料唔兌換AENO。
- BYOK金鑰欄/城頭環走/版圖chunk/海空科技未入(審核延後項,唔冒認)。
驗收:node test 14/14;Playwright直屏實玩 pageerror0,城防勝材料+12、遠征得精石、採集+3、DNA異變第1代鑲嵌power57.42。FPS雲電腦軟件渲染唔係手機實測。
