# v76 語音誤報網絡修復（2026-12-26）

Peter真機：遊戲玩到、網絡冇問題，語音卻話「網絡唔通」。

根源：瀏覽器SpeechRecognition報`network`唔等於玩家斷網，多數係瀏覽器語音服務（Edge常見）連唔到，或唔支援該語言碼（舊版行先yue-Hant-HK）。舊碼直接譯做「網絡唔通」係誤報。

修法：
- 語言次序改zh-HK行先（兼容性最好），再yue-Hant-HK、zh-TW、zh-CN。
- `network`/`language-not-supported`/`service-not-allowed`自動換下一個語言真重試，畫面顯示換緊邊個。
- 四個都唔得先講明：玩家網絡冇問題（navigator.onLine檢查），係瀏覽器語音服務連唔到，建議Chrome開或打字；真離線先講離線。
- 咪高峰權限錯誤訊息不變。

實測：390×844模擬語音服務全部報network，自動試晒zh-HK→yue-Hant-HK→zh-TW→zh-CN，最後訊息正確唔誤報，零pageerror。真機語音服務可用性視乎瀏覽器，Chrome支援最好。
