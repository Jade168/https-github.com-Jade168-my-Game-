# AENO V3 動畫特效選型試接 v121（2026-12-28）

還原點：v120 `a74e728`（遠端 toast/補給版）。Peter 唔使下載，後台已下載試用並量度。

## 結論
20 個清單唔使裝晒。遊戲已有 Three.js r158、UnrealBloom 後製、Points 粒子、hit-stop。
今版只接 **GSAP core 3.15.1** 做事件級彈跳；其餘唔入主遊戲，避免流量、FPS 同授權風險。

## 已接：GSAP core
- 檔案：`vendor/gsap.min.js` 73,357 bytes，gzip 約 28,415 bytes。
- SHA256：`3d1bea374ab1b703cc5c4105358eec63c4465efdc573931dc116e34a0a190c1b`
- 授權：Standard "no charge" license，商用免費但**唔係 MIT/開源**：
  https://gsap.com/standard-license
- 用薄封裝 `js/fx121.js` 包住：登入卡、一鍵領取、射擊升級三選一、結算卡/評級彈入。
- 只動 transform/opacity，唔逐隻獸/工人開 tween；reduced-motion 或 GSAP 載入失敗自動 no-op。
- 後台 390×844 軟件渲染試場（30 物件＋900 雪粒子，6 秒）：
  基準 30.9 FPS，GSAP 30 個 tween 31.5 FPS，draw call 同為 19。
  軟件渲染唔等於手機真機 FPS，只證明 GSAP 本身冇明顯拖慢。

## 試咗但暫緩：three.quarks
- MIT，粒子拖尾/爆發好，但最新版要 Three.js >=0.182，遊戲係 r158，唔可以直接入。
- 相容版 0.12.1：ESM 354,319 bytes（gzip 約 61,598）；min 版接 ESM 會報錯，
  未壓版先入到。試場 240 粒子 27.4 FPS、draw call +1（batch 好），
  但體積大過現有 Points 粒子好多。
- 決定：唔入主畫面。日後升級 Three.js 後，先考慮狩獵/射擊場懶載入，
  只做獸王/精英爆發同武器拖尾，唔取代普通粒子。

## 唔入
- Motion：MIT 好，但同 GSAP 重疊，二選一；全包 209,702 bytes（gzip 約 72,036）。
- Lottie：只幫 2D UI，player 加 JSON 重，SVG 逐幀更新食主線程；有現成素材先諗。
- react-postprocessing / react-three-rapier：要引入 React/R3F，架構級改動；
  遊戲已有 bloom，物理亦唔需要 Rapier WASM。
- Tweakpane：只適合後台除錯，唔入玩家版。
- Remotion / Manim / hairline / anatomy：做片/圖解，唔係遊戲 runtime；片交免費 AI。
- Blender：離線整模型有用，唔入手機版；同 Bob 試驗一樣要量體積/FPS 先批量。
- Openverse：素材逐項授權要查；librosa / WhisperX / FFmpeg：離線音訊/字幕工具，唔入遊戲。
- motion-design-skill：MIT 設計守則，借 timing/easing/overshoot 原則，0 runtime。

## 唔改
AENO 率/上限、狩獵一撳直入、面板拖拉、功能表常駐、自動卸貨、返程停戰、舊存檔。
真 AENO 仍 0。
