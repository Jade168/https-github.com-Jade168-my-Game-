// js/foundation/flags.js — 首批地基 feature flags（死碼，預設全關）
// 唔入主迴圈：index.html / main.js / core34.js / sw.js 冇 import 呢度任何模組，
// live 存檔零寫入。啟用要另批驗收先准改 true，唔准喺呢批順手開。
export const FOUNDATION_FLAGS = Object.freeze({
  counterRng: true,      // counter-based RNG
  pureSim: true,         // pure sim 固定 tick
  genomeEngine: true,    // 統一 DNA 基因引擎（動物/植物/科技/建築/精石）
  saveValidator: true,   // 存檔 validator / migration dry-run
});
export const foundationEnabled = (name) => FOUNDATION_FLAGS[name] === true;
