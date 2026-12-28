# v122 載入卡死修復 2026-12-28

Peter 手機停喺「AENO 量子核心啟動中…」一分鐘入唔到遊戲。

## 根因（唔係 Peter 網絡）
v120 兩處 `//` 註解吞咗同一行後面嘅收尾括號，程式語法錯誤、啟動即死：
- `js/ui.js` toast：`...))); // v120大字停耐啲 };`——`};` 被註解吞，showNext 未收尾。
- `js/defense/live94.js` huntToast116：`...)); // v120停5-12秒睇得切 }`——函數收尾 `}` 被註解吞。
後台 headless 真開 v121 複現：loading 永不消失，pageerror「Unexpected token 'export'」×2＋「Unexpected end of input」。v121 本身冇引入，係繼承 v120 壞檔；之前測試全係字串斷言，冇真開過機先漏咗。

## 修法
1. 兩處括號移返註解之前，語法恢復。
2. 新增語法迴歸測試：`node --check` 主入口檔（ui/live94/main/core34/sw/fx121），同類錯誤以後測試即紅。
3. Boot watchdog（index inline classic script）：12 秒 loading 仲喺度、或者 boot error，顯示 19px 大字＋20px「重新載入」掣，講明唔好清網站資料（存檔喺 localStorage）。
4. GSAP/fx121 加 `defer`，唔再 parser-blocking 拖住 module 啟動。
5. SW：network-first 加 4.5 秒 timeout，有快取就用快取（網絡 stall 唔再卡死）；precache 逐份 allSettled；補 postfx/cinematic 入清單；SW 註冊唔等 window load。

## 驗證
- 全套測試 99 項全過（新增 v122 測試 5 項）。
- 後台 390×844 headless 真開：loading 消失、buildTag v122、GSAP/fx 存在、零 pageerror/console error。軟件渲染慢（約 70 秒，CPU 爭用），唔代表手機速度，手機 FPS/手感未驗。
- AENO 率/上限冇改，真 AENO 仍 0；唔刪功能，舊存檔相容。
- Peter 部機：刷新即攞 v122；唔使清快取/網站資料，存檔保留。
