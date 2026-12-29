# v136 狩獵場光影第一階段 (2026-12-29)

Peter批准:借爆款Three.js光影手法,唔搬場景。病根:狩獵場第二個renderer冇接主城光影。

## 改動(js/defense/live94.js wildScene104 + js/world3d.js makeSkyColors136)
- ACES電影色調+SRGB+曝光1.02(主城同款;初版0.78截圖偏暗已調高)
- 太陽:主城PALETTE暖色3.2,16度低角度斜陽(SUN_DIR),唔再高空正午白光(30,45,20)/1.6
- 半球光:粉藍天光PALETTE.hemiSky+地形地面反光1.55;粉紅rim補光PALETTE.rim
- 霧:58-150(唔生效)->25-85真生效;霧色=地平線色(地形霧混暖奶油0xffe7bd 45%)
- 天空:純色背景->主城makeSky同一套漸變shader穹頂(太陽光暈/雲帶/遠山剪影),天頂地形天色混深藍,底部地平線色
- CSS暗角radial-gradient,pointer-events none唔擋掣
- 核實:狩獵開住主城渲染有停(main.js:426 wildWrap104檢查),唔雙燒GPU

## 唔做(第二/三階段)
鏡頭lerp延遲/傾斜/FOV呼吸、粒子、地面色斑、真陰影1024(要真機FPS)、Bloom後製(v114全黑P0)、外來素材。

## 驗證
390x844手撳真入口:森林/海邊入場截圖親眼睇(海邊暖沙+漸變天),返程返城再入冇事。
手機真機FPS/手感未驗。AENO率/上限冇改,真AENO仍0,舊存檔相容。還原點v135 4defa21。
